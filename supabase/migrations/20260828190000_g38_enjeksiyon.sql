-- G38 Task 2 (docs/plans/38-destek-oturumu.md) — okuma enjeksiyonu + oturum
-- okuma yardımcıları. Spec §3.2 + §4 (get_my_support_session, ef_rol_baglami).
--
-- SİNYAL: aktif support_sessions satırı varken platform admin'in HER isteği o
-- okulun bağlamındadır. Enjeksiyon iki YARDIMCI fonksiyonun gövdesine yazılır;
-- 134 policy metninin TEK KARAKTERİ değişmez — PostgREST, Realtime ve Storage
-- aynı iki fonksiyondan geçtiği için üçü birden esner.
--
-- is_platform_admin koşulu ZORUNLUDUR: bayrağı geri alınan operatörün erişimi
-- o anda kesilir. Koşul `exists` yerine SKALER alt sorgu olarak yazılır —
-- planlayıcı InitPlan'a çıkarır; current_role'daki coalesce kısa devresi
-- sayesinde üyelikli okul kullanıcısında ikinci dal HİÇ değerlendirilmez.
--
-- Aktiflik koşulu (`ended_at is null and expires_at > now()`) ayrı yardımcı
-- fonksiyona ÇIKARILMAZ — her kullanım noktasında aynı iki koşul yazılır
-- (ayrı `stable` fonksiyon initplan zincirini gereksiz uzatır).
--
-- ⚠ İki fonksiyonun `revoke`/`grant` durumu DEĞİŞMEZ (varsayılan PUBLIC EXECUTE);
--   `create or replace` ACL'i korur, bu dosyada onlar için ACL satırı YAZILMAZ —
--   134 policy bu fonksiyonlara bağlıdır, dar grant politikayı çökertir
--   (role_can dersi, 20260817110000:69-74).
--
-- Rollback:
--   -- current_org_ids / current_role: 20260727214711_platform.sql:95-122
--   -- gövdelerini AYNEN geri yükle (union / coalesce dalları OLMADAN).
--   drop function if exists public.get_my_support_session();
--   drop function if exists public.ef_rol_baglami(uuid);

-- ════════════════════════════════════════════════════════════════════
-- 1. current_org_ids() — üyelik ∪ aktif destek oturumu (bayrak ŞART).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from organization_members
  where user_id = auth.uid()
    and status = 'active'
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid());
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. current_role(org) — üyelik varsa o; yoksa aktif oturum (+bayrak) 'owner'.
--    coalesce KISA DEVRE: üyelikli kullanıcıda ikinci alt sorgu koşmaz.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_role(org uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role
       from organization_members
      where user_id = auth.uid()
        and organization_id = org
        and status = 'active'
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

-- ════════════════════════════════════════════════════════════════════
-- 3. get_my_support_session() — admin'in KENDİ aktif oturumu (şerit + panel).
--    Aktif oturum yoksa SQL NULL döner (hata DEĞİL). Platform kapısı koşulsuz
--    ilk satırdır: bayraksız çağıran 'yetkisiz' alır.
--    `salt_okuma` NULL-güvenli: karar bekleyen oturum SALT-OKUMADIR.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_my_support_session()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  select jsonb_build_object(
           'id', s.id,
           'organization_id', s.organization_id,
           'okul_ad', o.name,
           'logo_url', o.logo_url,
           'started_at', s.started_at,
           'expires_at', s.expires_at,
           'salt_okuma', (s.write_decision is distinct from 'approved'),
           'write_requested', s.write_requested,
           'write_decision', s.write_decision,
           'reason', s.reason)
    into v_sonuc
  from support_sessions s
  join organizations o on o.id = s.organization_id
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
  order by s.started_at desc
  limit 1;

  return v_sonuc;
end;
$$;

revoke execute on function public.get_my_support_session() from public;
revoke execute on function public.get_my_support_session() from anon;
revoke execute on function public.get_my_support_session() from authenticated;
grant  execute on function public.get_my_support_session() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. ef_rol_baglami(p_org) — Edge Function'ların TEK round-trip'i (§5).
--    ROL KAPISI YOK: kimlik auth.uid()'dir, boş bağlam sızıntı değildir
--    ({role:null, kaynak:null, salt_okuma:false}). Üyelik dalı destek dalını
--    EZER (gerçek üye olan platform admin kendi rolüyle çalışır).
--
--    ⚠ SPEC SAPMASI (mimar kararı, G38 — spec §4 tablosu "Kapı: yok" der):
--    gövde İKİ ek davranış taşır ve ikisi de Task 11'de §7.2p'ye yazılır:
--      (a) `p_org is null` → `gecersiz_girdi` (çağıran EF'in hatası sessizce
--          "rol yok"a dönüşmesin — programlama hatası gürültülü olsun);
--      (b) AÇIK aal2 kapısı: DEFINER gövde `mfa_aal2_kapisi` RESTRICTIVE
--          politikasını BYPASS ettiği için, EF'lerin userClient+RLS yolundan
--          gelen DOLAYLI aal2 kapısı kaybolurdu; koşul burada birebir tekrarlanır
--          ve sağlanmazsa rol YOK döner (fail-closed).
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

revoke execute on function public.ef_rol_baglami(uuid) from public;
revoke execute on function public.ef_rol_baglami(uuid) from anon;
revoke execute on function public.ef_rol_baglami(uuid) from authenticated;
grant  execute on function public.ef_rol_baglami(uuid) to authenticated;
