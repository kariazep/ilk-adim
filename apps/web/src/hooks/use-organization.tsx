import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Role } from '@shared/roles';
import { supabase } from '../lib/supabase';
import { useSession } from './use-session';
import { toast } from '../components/ui/toast';
import { LAYOUT_METIN } from '../components/layout/messages';

// G16 (07 raporu S1 kararı) — `organizations.slug` SELECT'ten ve tipten
// çıkarıldı: hiçbir ekran/rota tüketmiyordu, iki sorguda boşuna taşınıyordu.
// Kolon DB'de durur (ileride "okul.alanadi" fikri kapanmasın diye).
export interface Membership {
  organizationId: string;
  role: Role;
  organization: { id: string; name: string; logoUrl: string | null };
}

export interface OrganizationContextValue {
  status: 'loading' | 'ready' | 'error';
  memberships: Membership[];
  organization: Membership | null;
  setActiveOrganization: (organizationId: string) => void;
  refetch: () => void;
}

interface MembershipRow {
  organization_id: string;
  role: Role;
  organizations: { id: string; name: string; logo_url: string | null };
}

const ACTIVE_ORG_KEY = 'anaokulu.aktif-org-id';

// §10.2 istisnası (plan Global Constraints): bu sorgu org'u ÇÖZEN sorgudur —
// key kullanıcıyla başlar. Org'lu tüm sonraki sorgular ['org', orgId, ...].
export const membershipKeys = {
  all: (userId: string) => ['user', userId, 'memberships'] as const,
};

async function fetchMemberships(userId: string): Promise<Membership[]> {
  // RLS zaten kendi org'larına daraltır; user_id/status filtresi istemci
  // sözleşmesidir (org'daki DİĞER üyelerin satırları da SELECT'e açık).
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id, role, organizations(id, name, logo_url)')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) throw new Error('bilinmeyen');
  return (data as unknown as MembershipRow[]).map((row) => ({
    organizationId: row.organization_id,
    role: row.role,
    organization: {
      id: row.organizations.id,
      name: row.organizations.name,
      logoUrl: row.organizations.logo_url,
    },
  }));
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { status: sessionStatus, session } = useSession();
  const userId = session?.user.id;
  const [storedOrgId, setStoredOrgId] = useState<string | null>(() =>
    window.localStorage.getItem(ACTIVE_ORG_KEY),
  );

  const query = useQuery({
    queryKey: membershipKeys.all(userId ?? 'anonim'),
    queryFn: () => fetchMemberships(userId as string),
    enabled: sessionStatus === 'authenticated' && Boolean(userId),
  });

  const memberships = useMemo(() => query.data ?? [], [query.data]);

  // G58 C3 (G43 Y4 kalıntısı, D4a) — çok-okullu kullanıcıda aktif okul üyelik
  // listesinden DÜŞERSE (askı/rol kaldırma; zil poll'unun tetiklediği üyelik
  // tazelemesi — notification-bell.tsx `yenileRef` effect'i) sessizce kaymak yerine: bayat
  // localStorage anahtarı temizlenir, ilk okula geçilir, tek seferlik bilgi
  // toast'ı. Tek-okulluda memberships boşalır → RequireOrg "Okul kaydı
  // bulunamadı" ekranını çizer, bu effect'e girilmez. Ad, düşmeden önceki
  // listeden `oncekiUyeliklerRef` ile alınır.
  const oncekiUyeliklerRef = useRef<Membership[]>([]);
  useEffect(() => {
    if (!query.isSuccess) {
      oncekiUyeliklerRef.current = memberships;
      return;
    }
    const onceki = oncekiUyeliklerRef.current;
    oncekiUyeliklerRef.current = memberships;
    if (!storedOrgId || memberships.length === 0) return;
    if (memberships.some((m) => m.organizationId === storedOrgId)) return;
    const dusen = onceki.find((m) => m.organizationId === storedOrgId);
    window.localStorage.removeItem(ACTIVE_ORG_KEY);
    setStoredOrgId(null);
    if (dusen) toast.info(LAYOUT_METIN.okulDegisti(dusen.organization.name, memberships[0].organization.name));
  }, [query.isSuccess, memberships, storedOrgId]);

  const organization = useMemo(() => {
    if (memberships.length === 0) return null;
    return memberships.find((m) => m.organizationId === storedOrgId) ?? memberships[0];
  }, [memberships, storedOrgId]);

  const setActiveOrganization = useCallback(
    (organizationId: string) => {
      if (!memberships.some((m) => m.organizationId === organizationId)) return;
      window.localStorage.setItem(ACTIVE_ORG_KEY, organizationId);
      setStoredOrgId(organizationId);
    },
    [memberships],
  );

  // `status`: oturum çözülene dek ya da üyelik sorgusu sürerken 'loading',
  // üyelik sorgusu hata verdiyse 'error', değilse 'ready' (üyeliksiz kullanıcı:
  // ready + boş liste — RequireOrg "Okul kaydı bulunamadı" ekranını çizer). Hook hiçbir
  // RPC çağırmaz; yalnız `organization_members` okunur.
  const status: OrganizationContextValue['status'] =
    sessionStatus === 'loading' || (sessionStatus === 'authenticated' && query.isPending)
      ? 'loading'
      : query.isError
        ? 'error'
        : 'ready';

  // G78 K6 — `useCallback` ile SARILDI (önceden `value` memo'sunun İÇİNDE
  // düz bir ok fonksiyonuydu): TanStack Query v5'te `query.refetch` referansı
  // RENDER'LAR ARASI SABİTTİR, bu yüzden `refetch` de sabitlenebilir —
  // tüketiciler (zil poll'u hata verince üyeliği tazeleyen `notification-bell.tsx`
  // effect'i gibi) onu bir `useEffect`
  // bağımlılığında `eslint-disable` OLMADAN güvenle kullanabilir. Önce yerel
  // bir değişkene ATANIR (`queryRefetch`): `react-hooks/exhaustive-deps`
  // (v7.1.1) `query.refetch` gibi bir METOD üye erişimini deps'te YETERSİZ
  // görüp taban nesnenin (`query`) TAMAMINI istiyor — bu ise `query`nin HER
  // render'da yeni referans dönmesi yüzünden `refetch`i TEKRAR kararsızlaştırır
  // (asıl düzeltilen sorun); düz bir tanımlayıcı (member expression DEĞİL)
  // kuralı normal şekilde memnun eder, çalışma zamanı davranışı AYNI kalır.
  const queryRefetch = query.refetch;
  const refetch = useCallback(() => {
    void queryRefetch();
  }, [queryRefetch]);

  const value = useMemo<OrganizationContextValue>(
    () => ({
      status,
      memberships,
      organization,
      setActiveOrganization,
      refetch,
    }),
    [status, memberships, organization, setActiveOrganization, refetch],
  );

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error('useOrganization yalnız <OrganizationProvider> içinde kullanılabilir');
  return ctx;
}
