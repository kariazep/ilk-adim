-- G43 Paket 1 (Güvenlik/Doğruluk) — Task 1 (K1): askıya alma DB zorlaması.
-- `organizations.status='suspended'` bugüne kadar hiçbir erişim kapısında
-- OKUNMUYORDU: admin_set_org_status askıya alıyordu ama current_org_ids(),
-- current_role() ve ef_rol_baglami()'nin ÜYELİK dalı bunu görmüyordu —
-- askıdaki okulun üyeleri normal erişime devam ediyordu. Bu migration üç
-- yardımcı fonksiyonun üyelik dalına `o.status = 'active'` koşulunu bağlar
-- ve `get_my_suspended_orgs()` RPC'sini ekler (T2'de frontend'den çağrılır).
--
-- Destek dalları (support_sessions) BİLİNÇLİ OLARAK dokunulmadı: platform
-- admin'in askıdaki bir okulda destek oturumu açması/sürdürmesi gerekir
-- (askıya alınan okulun VERİSİNE müdahale edebilmek için) — G38 muafiyeti.
--
-- Rollback:
--   -- current_org_ids / current_role: 20260828190000_g38_enjeksiyon.sql:33-51
--   -- ve :58-80 gövdelerini AYNEN geri yükle (o.status='active' koşulu
--   -- OLMADAN — union/coalesce dalları G38'deki haliyle kalır).
--   -- ef_rol_baglami: 20260828190000_g38_enjeksiyon.sql:148-203 gövdesini
--   -- AYNEN geri yükle (üyelik SELECT'indeki organizations.status exists
--   -- koşulu OLMADAN).
--   drop function if exists public.get_my_suspended_orgs();

-- ════════════════════════════════════════════════════════════════════
-- 1. current_org_ids() — üyelik dalına org-aktif koşulu eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_org_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select m.organization_id
  from organization_members m
  join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.status = 'active'          -- G43 K1: aktif olmayan okul üyelikten düşer
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid());
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. current_role(org) — üyelik dalına org-aktif koşulu eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_role(org uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select m.role
       from organization_members m
      where m.user_id = auth.uid()
        and m.organization_id = org
        and m.status = 'active'
        and exists (select 1 from organizations o
                     where o.id = org and o.status = 'active')  -- G43 K1
      limit 1),
    (select 'owner'
       from support_sessions s
      where s.admin_id = auth.uid()
        and s.organization_id = org
        and s.ended_at is null
        and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = auth.uid())
      limit 1));
$$;

-- ⚠ current_org_ids()/current_role() ACL durumu DEĞİŞMEZ (create or replace
--   ACL'i korur) — 134 policy bu fonksiyonlara bağlıdır, ACL satırı YAZILMAZ
--   (20260828190000_g38_enjeksiyon.sql:18-21 ile aynı gerekçe).

-- ════════════════════════════════════════════════════════════════════
-- 3. ef_rol_baglami(p_org) — üyelik SELECT'ine org-aktif koşulu eklendi.
--    Destek dalı (salt_okuma hesaplı) DEĞİŞMEDİ — G38 muafiyeti korunur.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.ef_rol_baglami(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_salt boolean;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- MFA kapısı (mimar kararı, G38): bu fonksiyon DEFINER olduğu için
  -- mfa_aal2_kapisi RESTRICTIVE politikasına TABİ DEĞİLDİR; EF'ler eskiden rolü
  -- userClient'la RLS üzerinden okuduğundan aal1 + doğrulanmış-faktörlü kullanıcı
  -- "dolaylı" bir aal2 kapısına takılıyordu. Aynı koşul burada AÇIKÇA tekrarlanır
  -- (20260817110000_g25_mfa_aal_politika.sql:113-115 ile BİREBİR — `(select …)`
  -- initplan sarmalayıcısı dahil) — sağlanmazsa rol YOK döner (fail-closed;
  -- EF'ler mevcut yetkisiz dalına düşer).
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;

  select m.role into v_role
  from organization_members m
  where m.user_id = auth.uid()
    and m.organization_id = p_org
    and m.status = 'active'
    and exists (select 1 from organizations o where o.id = p_org and o.status = 'active')  -- G43 K1
  limit 1;

  if v_role is not null then
    return jsonb_build_object('role', v_role, 'kaynak', 'uyelik', 'salt_okuma', false);
  end if;

  select (s.write_decision is distinct from 'approved') into v_salt
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.organization_id = p_org
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid())
  limit 1;

  if found then
    -- coalesce savunma satırı: salt_okuma ASLA null dönmez.
    return jsonb_build_object('role', 'owner', 'kaynak', 'destek',
                              'salt_okuma', coalesce(v_salt, true));
  end if;

  return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
end;
$$;

-- ⚠ ef_rol_baglami ACL durumu DEĞİŞMEZ (create or replace ACL'i korur) —
--   ACL satırı YAZILMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 4. get_my_suspended_orgs() — YENİ fonksiyon. Çağıranın üye olduğu ama
--    aktif OLMAYAN (suspended/cancelled) okulları döner — T2'de frontend'den
--    `supabase.rpc('get_my_suspended_orgs')` ile çağrılır (askıya alma
--    duvarı ekranı). G40 grant modeli: revoke üçlüsü + dar grant ZORUNLU.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_my_suspended_orgs()
returns table (organization_id uuid, organization_name text, organization_status text)
language sql stable security definer set search_path = public
as $$
  select o.id, o.name, o.status
  from organization_members m
  join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.status <> 'active';        -- suspended VE cancelled (CHECK üç değerli)
$$;

revoke all on function public.get_my_suspended_orgs() from public, anon, authenticated;
grant execute on function public.get_my_suspended_orgs() to authenticated;
