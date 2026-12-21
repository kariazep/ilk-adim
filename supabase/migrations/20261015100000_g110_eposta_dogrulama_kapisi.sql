-- G110 — E-posta doğrulama kapısı (veritabanı ikinci güvencesi). Kaynak: spec
-- docs/superpowers/specs/2026-10-15-g110-eposta-dogrulama-zorunlulugu-design.md §5.2 (D3, D4),
-- plan docs/superpowers/plans/2026-10-15-g110-eposta-dogrulama-zorunlulugu.md §3 T1.
--
-- Oturumu veren tek kapı GoTrue'dur (enable_confirmations); bu migration panel ayarından
-- bağımsız İKİNCİ güvencedir: yeni DEFINER yardımcı eposta_dogrulanmis() ve altı üyelik
-- yardımcısında aynı koşul — tek nokta, fail-closed (G43 K1 / G70 K3 kalıbı).
--
-- Kapı DIŞI yollar (D4, bilinçli): kullanıcının kendi profiles / user_legal_acceptances
-- satırı, get_my_suspended_orgs(), mfa_oturumlarim(), admin_* RPC'leri (bayrak elle ve
-- yalnız MFA faktörlü hesaba verilir — G91).
--
-- K-G110-9 (Koşu C): decide_support_write ve end_support_session OKUL sahibi/yönetici
-- dalı da G110 koşulunu taşır; operatör dalları D4 kapsamında kalır.
--
-- ACL: altı yardımcı yeniden kurulurken ACL'leri korunur; bu migration onlara ACL satırı
-- YAZMAZ (politikadan çağrılan fonksiyonda authenticated EXECUTE şart — G25 K2 dersi;
-- G91'deki ef_rol_baglami yeniden kuruşu emsal). İki destek RPC'si de aynı biçimde
-- yeniden kurulur, authenticated EXECUTE'ları korunur, ACL satırı yazılmaz. Yeni
-- yardımcının EXECUTE'u hiçbir API rolünde yok (dörtlü revoke — yalnız DEFINER içi
-- yardımcı, G40 dar duruş).
--
-- ════════════════════════════════════════════════════════════════════
-- GERİ ALMA (ters sırada)
-- ════════════════════════════════════════════════════════════════════
--   -- (1) Altı yardımcının ve iki destek RPC'sinin ÖNCEKİ gövdelerini AYNEN yeniden kur (G110 koşulu OLMADAN):
--   --   current_org_ids():            20260901100000_g43_askiya_alma.sql:26-43
--   --   current_role(uuid):           20260901100000_g43_askiya_alma.sql:49-70
--   --   ef_rol_baglami(uuid):         20260924170000_g91_platform_mfa_zorlamasi.sql:1968-2032
--   --   current_guardian_child_ids(): 20260920100000_g70_platform_sertlestirme_crud.sql:53-65
--   --   current_teacher_class_ids():  20260920100000_g70_platform_sertlestirme_crud.sql:67-78
--   --   current_teacher_child_ids():  20260920100000_g70_platform_sertlestirme_crud.sql:80-90
--   --   decide_support_write(uuid, boolean): 20260828210000_g38_oturum_rpc.sql:210-256
--   --   end_support_session(uuid):           20260901150000_g43_oturum_kasasi.sql:183-228
--   -- (2) drop function if exists public.eposta_dogrulanmis();

-- ════════════════════════════════════════════════════════════════════
-- 1. eposta_dogrulanmis() — çağıranın (auth.uid()) e-postası doğrulanmış mı.
--    `authenticated` rolünün auth.users SELECT'i YOKTUR (G25 K2 dersi) → DEFINER;
--    `(select auth.uid())` initplan sarmalayıcısı. Yalnız altı DEFINER üyelik yardımcısı ve
--    iki destek RPC'si (decide_support_write, end_support_session — K-G110-9) çağırır
--    (sahip postgres → EXECUTE örtük); API rollerine EXECUTE verilmez.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.eposta_dogrulanmis()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from auth.users u
     where u.id = (select auth.uid())
       and u.email_confirmed_at is not null
  );
$$;
comment on function public.eposta_dogrulanmis() is 'G110 — cagiranin e-postasi dogrulanmis mi (auth.users.email_confirmed_at). Yalniz uyelik yardimcilari ile decide_support_write ve end_support_session icinden cagrilir; API rollerine EXECUTE yok.';
revoke all on function public.eposta_dogrulanmis() from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. current_org_ids() — G43 gövdesi + G110 koşulu (üyelik ve destek dalı).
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
    and (select public.eposta_dogrulanmis())   -- G110: doğrulanmamış e-posta üyelikten düşer
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid())
    and (select public.eposta_dogrulanmis());  -- G110: destek dalı da kapıyı taşır
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. current_role(org) — G43 gövdesi + G110 koşulu (üyelik ve destek alt sorgusu).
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
        and (select public.eposta_dogrulanmis())                 -- G110
      limit 1),
    (select 'owner'
       from support_sessions s
      where s.admin_id = auth.uid()
        and s.organization_id = org
        and s.ended_at is null
        and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = auth.uid())
        and (select public.eposta_dogrulanmis())                 -- G110
      limit 1));
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. ef_rol_baglami(p_org) — G91 gövdesi BİREBİR; G110 koşulu MFA kapısından sonra,
--    üyelik sorgusundan önce (erken dönüş, fail-closed).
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

  -- G110 — e-posta doğrulama kapısı (tek nokta, fail-closed): doğrulanmamış
  -- hesaba ne üyelik ne destek rolü verilir; EF'ler mevcut yetkisiz dalına düşer.
  if not (select public.eposta_dogrulanmis()) then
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

  -- G91 E4 — destek oturumu dalı STRICT: bayraklı hesap aal1'de destek rolü
  -- ALMAZ (yukarıdaki gevşek kapı üyelik dalı için aynen kalır — okul
  -- kullanıcısına MFA dayatılmaz, G32). E1 sonrası bayraklı hesap her zaman
  -- faktörlü olduğundan davranış bugünkü gevşek kapıyla özdeştir; derinlemesine savunma.
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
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

-- ════════════════════════════════════════════════════════════════════
-- 5. Org-agnostik üç yardımcı — G70 gövdeleri BİREBİR + G110 koşulu.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.current_guardian_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  join children c on c.id = cg.child_id
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where g.user_id = auth.uid() and g.deleted_at is null
    and (select public.eposta_dogrulanmis());  -- G110
$$;

create or replace function public.current_teacher_class_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select ct.class_id from class_teachers ct
  join classes k on k.id = ct.class_id
  join organizations o on o.id = k.organization_id and o.status = 'active'
  where ct.user_id = auth.uid()
    and (select public.eposta_dogrulanmis());  -- G110
$$;

create or replace function public.current_teacher_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id from children c
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where c.class_id in (select ct.class_id from class_teachers ct where ct.user_id = auth.uid())
    and (select public.eposta_dogrulanmis());  -- G110
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. decide_support_write(p_id, p_approve) — G38 gövdesi + okul dalında G110 koşulu (K-G110-9).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.decide_support_write(p_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_requested boolean;
  v_decision text;
  v_ended timestamptz;
  v_expires timestamptz;
  v_karar text;
  v_action text;
begin
  select s.organization_id, s.write_requested, s.write_decision, s.ended_at, s.expires_at
    into v_org, v_requested, v_decision, v_ended, v_expires
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if not (exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and (select public.eposta_dogrulanmis()) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then  -- G110
    raise exception 'yetkisiz';
  end if;

  if p_approve is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Bitmiş / süresi dolmuş / yazma istenmemiş / karar zaten verilmiş.
  if v_ended is not null or v_expires <= now() or not v_requested or v_decision is not null then
    raise exception 'gecersiz_durum';
  end if;

  v_karar := case when p_approve then 'approved' else 'rejected' end;
  v_action := case when p_approve then 'support.write_approved' else 'support.write_rejected' end;

  update support_sessions s
     set write_decision = v_karar, write_decided_at = now(), write_decided_by = auth.uid()
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'support_session', p_id, '{}'::jsonb);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. end_support_session(p_id) — G43 gövdesi + okul dalında G110 koşulu (K-G110-9).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.end_support_session(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_admin uuid;
  v_ended timestamptz;
  v_write boolean;
  v_ended_by text;
begin
  select s.organization_id, s.admin_id, s.ended_at, (s.write_decision = 'approved')
    into v_org, v_admin, v_ended, v_write
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if v_admin = auth.uid() then
    v_ended_by := 'admin';
  elsif exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and (select public.eposta_dogrulanmis()) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then  -- G110
    v_ended_by := 'school';
  elsif coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then
    -- KK3: bayraklı platform admin, oturumun sahibi DEĞİL, hedef okulun
    -- GERÇEK owner/admin'i de DEĞİL — olay müdahalesi (ikinci operatör).
    v_ended_by := 'incident';
  else
    raise exception 'yetkisiz';
  end if;

  if v_ended is not null then
    raise exception 'gecersiz_durum';
  end if;

  update support_sessions s
     set ended_at = now(), ended_by = v_ended_by
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support.session_ended', 'support_session', p_id,
          jsonb_build_object('ended_by', v_ended_by, 'write_enabled', coalesce(v_write, false)));
end;
$$;
