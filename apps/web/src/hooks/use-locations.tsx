import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchLocations, locationKeys, type LocationRow } from '../features/locations/api';
import { useOrganization } from './use-organization';

// hooks/use-locations.tsx — G20 Faz 4A: use-organization.tsx'in (1-114)
// YAPISAL klonu — Kampüs bağlamı. Üç fark (görev kartı tablosu):
// (1) localStorage anahtarı ORG BAŞINA dinamiktir (`active_location:${orgId}`)
//     — use-organization'ın tek sabit anahtarının (ACTIVE_ORG_KEY) aksine, org
//     değişince YENİDEN okunmalı (aşağıdaki useEffect).
// (2) aktif değer `activeLocationId: string | 'all'` — tek kampüslü okulda
//     DAİMA o kampüsün id'si (seçici zaten gizli, kullanıcı hiç seçim
//     yapamaz), 2+ kampüste localStorage değeri, yoksa 'all'.
// (3) query key `['org', orgId, 'locations']` (§10.2 ana kuralı — org'lu
//     sorgular İLK org'u taşır) — use-organization'ın istisnai `['user',
//     userId, 'memberships']`inden FARKLI (o sorgu org'u ÇÖZEN sorgudur).
//
// Mount: providers.tsx'te OrganizationProvider'ın İÇİNE (aktif org'a bağımlı).
//
// `is_active` filtresi BİLEREK YOK — pasif kampüsün geçmişi erişilebilir
// kalmalı (Faz 1 kararı, features/locations/api.ts:fetchLocations üzerinden
// gelir). Sıralama `name.localeCompare('tr')` — kullanıcıya alfabetik liste.
export interface LocationContextValue {
  status: 'loading' | 'ready' | 'error';
  locations: LocationRow[];
  activeLocationId: string | 'all';
  canSelectAll: boolean;
  setActiveLocation: (locationId: string | 'all') => void;
  refetch: () => void;
}

// G38 Task 8 fix round 1 (I1a) — dışa açıldı: anahtar üreticisi burada TEK KAYNAK
// kalır, başka bir modülde elle kopya AÇILMAZ (oturum kapanışı temizliği gibi
// tüketiciler buradan import eder); bugün yalnız bu dosya kullanıyor (sanal üyelik
// kapanışı Y3-2b'de söküldü).
export function activeLocationStorageKey(orgId: string): string {
  return `active_location:${orgId}`;
}

// Dışa açık (use-organization.tsx'ten TEK sapma): showcase'in kampüs
// seçicisinin üç halini (tek/2+/"Tüm kampüsler") GERÇEK bileşenle
// göstermesi için (routes/dev/showcase/kampus-section.tsx) sahte bir
// `<LocationContext.Provider value={...}>` sarmalayıcısı gerekir — org/
// session'a bağlı gerçek sorguyu tetiklemeden üç durumu yan yana sergiler.
export const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const { status: orgStatus, organization } = useOrganization();
  const orgId = organization?.organizationId;

  const [storedLocationId, setStoredLocationId] = useState<string | null>(() =>
    orgId ? window.localStorage.getItem(activeLocationStorageKey(orgId)) : null,
  );

  // Org değişince (ör. kullanıcı başka bir okula geçer) localStorage'ı
  // YENİDEN oku — anahtar org başına farklı olduğundan bir önceki org'un
  // tercihi yeni org'a SIZMAMALI.
  useEffect(() => {
    setStoredLocationId(orgId ? window.localStorage.getItem(activeLocationStorageKey(orgId)) : null);
  }, [orgId]);

  const query = useQuery({
    queryKey: locationKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchLocations(orgId as string),
    enabled: Boolean(orgId),
  });

  const locations = useMemo(() => {
    const rows = query.data ?? [];
    return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [query.data]);

  const canSelectAll = locations.length > 1;

  const activeLocationId = useMemo<string | 'all'>(() => {
    if (locations.length === 1) return locations[0]!.id;
    if (storedLocationId && locations.some((l) => l.id === storedLocationId)) return storedLocationId;
    return 'all';
  }, [locations, storedLocationId]);

  // use-organization.tsx `setActiveOrganization` kalıbı: ÖNCE doğrula, sonra localStorage,
  // sonra state.
  const setActiveLocation = useCallback(
    (locationId: string | 'all') => {
      if (!orgId) return;
      if (locationId === 'all') {
        if (!canSelectAll) return;
      } else if (!locations.some((l) => l.id === locationId)) {
        return;
      }
      window.localStorage.setItem(activeLocationStorageKey(orgId), locationId);
      setStoredLocationId(locationId);
    },
    [orgId, locations, canSelectAll],
  );

  // use-organization.tsx `status` (OrganizationContextValue) türetim kalıbı — yalnız üst akım sinyali
  // sessionStatus yerine ORGANİZASYON bağlamının kendi status'üdür (bu
  // context org'a bağımlı, session'a değil).
  const status: LocationContextValue['status'] =
    orgStatus === 'loading' || (Boolean(orgId) && query.isPending)
      ? 'loading'
      : orgStatus === 'error' || query.isError
        ? 'error'
        : 'ready';

  const value = useMemo<LocationContextValue>(
    () => ({
      status,
      locations,
      activeLocationId,
      canSelectAll,
      setActiveLocation,
      refetch: () => void query.refetch(),
    }),
    [status, locations, activeLocationId, canSelectAll, setActiveLocation, query],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocations(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocations yalnız <LocationProvider> içinde kullanılabilir');
  return ctx;
}
