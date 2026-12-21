-- G91 (2026-09-23) — Platform MFA zorlaması sunucuya taşınır (spec
-- docs/superpowers/specs/2026-09-23-g91-platform-mfa-sunucu-zorlamasi-design.md
-- §4; kullanıcı kararları K-G91-1/K-G91-2).
--
-- Bug: 48 admin_* DEFINER RPC'nin 28'i aal kontrolsüzdü; sahip postgres
-- bypassrls=true olduğundan mfa_aal2_kapisi RESTRICTIVE politikası bu
-- fonksiyonların İÇİNDE uygulanmıyordu — bayraklı hesabın parolasını bilen
-- biri kod ekranını hiç görmeden /rpc ile kiracılar arası veri okuyabiliyor,
-- platform kimliğinde destek yanıtı yazabiliyordu. Faktörsüz hesaba bayrak
-- verilirse parolayı bilen kendi TOTP'sini kurup aal2 alabiliyordu.
--
-- Düzeltme (E1-E4): (1) bayrak yalnız doğrulanmış faktörü olan hesaba
-- (tetikleyici + hesap_dogrulanmis_faktor_var); (2) 26 fonksiyona G43 K2
-- STRICT aal2 bloğu (bayrak kapısından HEMEN SONRA, girdi kontrolünden ÖNCE);
-- muaf: admin_end_all_support_sessions (kill-switch — MFA cihazı kayıp
-- senaryosunda acil kapatma), admin_audit_actions (INVOKER sabit dizi);
-- (3) ef_rol_baglami destek oturumu dalı STRICT.
--
-- GERİ ALMA:
--   drop trigger if exists protect_platform_admin on public.profiles;
--   create trigger protect_platform_admin before update on public.profiles
--     for each row execute function public.protect_platform_admin_flag();
--   -- protect_platform_admin_flag gövdesi: 20260901120000_g43_bayrak_oturum.sql (create or replace bloğu) AYNEN
--   drop function if exists public.hesap_dogrulanmis_faktor_var(uuid);
--   -- ef_rol_baglami gövdesi: 20260901100000_g43_askiya_alma.sql (create or replace bloğu) AYNEN
--   -- 26 fonksiyon: aşağıdaki "KAYNAK" tablosundaki dosya:satır gövdeleri AYNEN (blok eklenmeden önceki hâl)

-- ════════════════════════════════════════════════════════════════════
-- 1. hesap_dogrulanmis_faktor_var(uuid) — tetikleyici-içi DEFINER yardımcı.
--    mfa_dogrulanmis_faktor_var() (20260817110000:56-67) emsali; farkı
--    parametreli olması: tetikleyici ÇAĞIRANI değil HEDEF hesabı denetler.
--    ACL: üçlü revoke + service_role EXECUTE (tetikleyici INVOKER'dır; e2e ve
--    operatör yolu service_role altında koşar — G40 "dar duruş" istisnası,
--    bekçi 133 grup E kilitler). authenticated'a KAPALI.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.hesap_dogrulanmis_faktor_var(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = auth, public
as $$
  select exists (
    select 1 from auth.mfa_factors
     where user_id = p_user and status = 'verified'
  );
$$;

revoke all on function public.hesap_dogrulanmis_faktor_var(uuid) from public, anon, authenticated;
grant execute on function public.hesap_dogrulanmis_faktor_var(uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. protect_platform_admin_flag() — gövde 20260901120000_g43_bayrak_oturum.sql
--    BİREBİR + yeni orta dal (E1). Sıra: allowlist (UPDATE) → mfa_faktoru_yok
--    (INSERT/UPDATE) → Y5 incident (UPDATE, AYNEN). Tetikleyici artık INSERT'i
--    de dinler.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  -- Rol allowlist (20260727214711:147-155 AYNEN; INSERT'te old yok → yalnız UPDATE).
  if tg_op = 'UPDATE'
     and new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;

  -- G91 E1 — bayrak yalnız doğrulanmış MFA faktörü olan hesaba: INSERT'te
  -- true yazılması ya da UPDATE'te false→true geçişi faktör ister. true→false
  -- SERBEST (Y5 dalı aşağıda). Prosedür: önce TOTP kur, SONRA bayrak.
  if new.is_platform_admin
     and (tg_op = 'INSERT' or not coalesce(old.is_platform_admin, false))
     and not public.hesap_dogrulanmis_faktor_var(new.id) then
    raise exception 'mfa_faktoru_yok';
  end if;

  -- G43 Y5: bayrak GERİ ALINIRKEN açık oturumlar 'incident' ile kapanır (AYNEN).
  if tg_op = 'UPDATE' and old.is_platform_admin = true and new.is_platform_admin = false then
    for r in
      update support_sessions s
         set ended_at = now(), ended_by = 'incident'
       where s.admin_id = new.id and s.ended_at is null
      returning s.id as sid, s.organization_id as org_id,
                (s.write_decision = 'approved') as write_enabled
    loop
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
              jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    end loop;
  end if;
  return new;
end; $$;

drop trigger if exists protect_platform_admin on public.profiles;
create trigger protect_platform_admin
  before insert or update on public.profiles
  for each row execute function public.protect_platform_admin_flag();

-- ════════════════════════════════════════════════════════════════════
-- 3. 26 admin_* DEFINER RPC'sine STRICT aal2 (E2). Her fonksiyonun gövdesi
--    KAYNAK dosyadaki yerel SON tanımın BİREBİR kopyasıdır; bayrak kapısının
--    `end if;`inden HEMEN SONRA, her türlü girdi/varlık kontrolünden ÖNCE G91
--    E2 bloğu eklenir (grep ile doğrulandı — hiçbir fonksiyonda bayrak
--    kapısından önce girdi kontrolü yok, bu yüzden yer değiştirme GEREKMEDİ).
--    `create or replace` mevcut ACL'i korur; grant/revoke/drop KOPYALANMAZ.
--
--    KAYNAK tablosu (yerel son tanım; satır = `create or replace` başlangıcı):
--      admin_close_support_ticket        20260828170000_g37_destek_admin_rpc.sql:189
--      admin_dashboard_stats             20260901170000_g43_p4_destek_olcut.sql:14
--      admin_get_org_usage               20260828250000_g39_kullanim_tz.sql:27
--      admin_get_organization             20260828100000_g35_platform_panel_okuma_rpc.sql:112
--      admin_get_support_cooldown        20260920100000_g70_platform_sertlestirme_crud.sql:258
--      admin_get_support_ticket          20260828170000_g37_destek_admin_rpc.sql:81
--      admin_list_audit                  20260920100000_g70_platform_sertlestirme_crud.sql:333
--      admin_list_audit_actors           20260923100000_g78_aktor_dahil.sql:58
--      admin_list_org_invitations        20260901160000_g43_davet_aksiyonlari.sql:55
--      admin_list_org_staff              20260828100000_g35_platform_panel_okuma_rpc.sql:191
--      admin_list_organizations          20260828130000_g36_talep_admin_rpc.sql:208
--      admin_list_platform_announcements 20260914100000_g60b_platform_duyuru.sql:131
--      admin_list_subscription_requests  20260901140000_g43_liste_rpc.sql:141
--      admin_list_support_sessions       20260901150000_g43_oturum_kasasi.sql:250
--      admin_list_support_tickets        20260901180000_g43_p4_liste_imlec.sql:117
--      admin_list_trial_notifications    20260923200000_g83_eposta_kuyrugu.sql:28
--      admin_log_export                  20260924120000_g87_analytics_b.sql:645
--      admin_log_password_reset          20260901160000_g43_davet_aksiyonlari.sql:164
--      admin_mark_support_ticket_read    20260828170000_g37_destek_admin_rpc.sql:266
--      admin_reply_support_ticket        20260828170000_g37_destek_admin_rpc.sql:139
--      admin_search_organizations        20260914110000_g60b_plan_ai_limit_siralama.sql:114
--      admin_search_subscription_requests 20260901180000_g43_p4_liste_imlec.sql:26
--      admin_set_support_priority        20260828170000_g37_destek_admin_rpc.sql:227
--      admin_system_overview             20260921100000_g71_egilim_sistem.sql:73
--      admin_trend_series                20260921100000_g71_egilim_sistem.sql:26
--      admin_trial_notification_summary  20260922100000_g72_deneme_bitis_epostasi.sql:232
--    Muaf (bloksuz kalır): admin_end_all_support_sessions (kill-switch),
--    admin_audit_actions (INVOKER, sabit dizi). admin_list_org_audit (G39'da
--    DROP edildi, prod'da yok) LİSTEDE DEĞİL, dokunulmaz.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 3.1 admin_close_support_ticket — 20260828170000:189-220 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_close_support_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  update support_tickets t
  set status = 'closed', closed_at = now(), closed_by = auth.uid(), closed_by_side = 'platform'
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.closed', 'support_ticket', p_ticket_id,
          jsonb_build_object('closed_by_side', 'platform'));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.2 admin_dashboard_stats — 20260901170000:14-89 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  with guncel as (
    select o.id as organization_id, o.name as organization_name,
           s.plan_code, s.status as subscription_status, s.current_period_end
    from organizations o
    left join lateral (
      select sub.plan_code, sub.status, sub.current_period_end
      from subscriptions sub
      where sub.organization_id = o.id
      order by sub.created_at desc
      limit 1
    ) s on true
  )
  select jsonb_build_object(
    'okul_sayisi', (select count(*) from organizations),
    'aktif_abonelik', (select count(*) from guncel
       where subscription_status = 'active' and current_period_end > now()),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active' and g.current_period_end > now()
    ), 0),
    'bekleyen_talep', (
      select count(*) from subscription_requests sr where sr.status = 'pending'
    ),
    'acik_destek', (
      select count(*) from support_tickets t where t.status = 'open'
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days'),
    'suresi_gecmis', (select count(*) from guncel
       where subscription_status in ('trialing','active','past_due')
         and current_period_end <= now()),
    'durum_dagilimi', (
      select jsonb_build_object(
        'trialing',  count(*) filter (where subscription_status = 'trialing'),
        'active',    count(*) filter (where subscription_status = 'active'),
        'past_due',  count(*) filter (where subscription_status = 'past_due'),
        'cancelled', count(*) filter (where subscription_status = 'cancelled'),
        'yok',       count(*) filter (where subscription_status is null)
      ) from guncel
    ),
    'donusum', jsonb_build_object(
      'deneme_baslatan', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code = 'trial'),
      'ucretliye_gecen', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code <> 'trial')
    ),
    'yaklasan', coalesce((
      select jsonb_agg(jsonb_build_object(
        'organization_id', g.organization_id,
        'organization_name', g.organization_name,
        'plan_code', g.plan_code,
        'subscription_status', g.subscription_status,
        'current_period_end', g.current_period_end
      ) order by g.current_period_end asc)
      from guncel g
      where g.subscription_status in ('trialing','active','past_due')
        and g.current_period_end between now() - interval '90 days'
                                     and now() + interval '7 days'
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.3 admin_get_org_usage — 20260828250000:27-138 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_get_org_usage(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
  v_plan_kodu text;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: girdi.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3: varlık.
  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- Güncel abonelik: YALNIZ 'trialing' | 'active' (spec §7.3). 'past_due'
  -- kapsam DIŞIDIR — orada "planı var" demek yanıltıcı olurdu ve cocuk_limit
  -- de anlamsızlaşırdı. subscriptions üzerindeki partial unique
  -- (organization_id) where status in ('trialing','active','past_due')
  -- en fazla TEK satır bırakır; `limit 1` yalnız sigortadır.
  select s.plan_code into v_plan_kodu
    from subscriptions s
   where s.organization_id = p_org
     and s.status in ('trialing','active')
   limit 1;

  select jsonb_build_object(
    -- Son giriş: okulun AKTİF üyelerinin en yenisi. auth.users.last_sign_in_at
    -- repoda ilk kez BURADA okunur; hiç giriş yapılmamışsa null döner.
    'son_giris', (
      select max(u.last_sign_in_at)
        from organization_members m
        join auth.users u on u.id = m.user_id
       where m.organization_id = p_org and m.status = 'active'
    ),
    -- Son işlem: audit_log (organization_id, created_at desc) indeksi.
    'son_islem', (
      select max(al.created_at) from audit_log al where al.organization_id = p_org
    ),
    'aktif_personel', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active'
         and m.role in ('owner','admin','teacher','accounting')
    ),
    'aktif_veli', (
      select count(*) from organization_members m
       where m.organization_id = p_org and m.status = 'active' and m.role = 'parent'
    ),
    'cocuk', (
      select count(*) from children c
       where c.organization_id = p_org and c.status = 'active' and c.deleted_at is null
    ),
    'plan_var', v_plan_kodu is not null,
    -- cocuk_limit YALNIZ plan_var true iken anlamlıdır; plansız okulda alt
    -- sorgu satır bulamaz → null (ekran "Sınırsız" YAZMAZ, düz sayı gösterir).
    'cocuk_limit', (
      select pl.max_children from plans pl where pl.code = v_plan_kodu
    ),
    'son_30g', jsonb_build_object(
      -- Yoklama: GÜN sayısı (satır değil) — 20 çocuklu bir gün 1 sayılır.
      -- G39 final fix A1: İstanbul günü sınırı (mazeret_tz emsali AYNEN).
      'yoklama_gunu', (
        select count(distinct a.date) from attendance a
         where a.organization_id = p_org
           and a.date >= (now() at time zone 'Europe/Istanbul')::date - 30
      ),
      -- G39 final fix A1: İstanbul günü sınırı (mazeret_tz emsali AYNEN).
      'gunluk_rapor', (
        select count(*) from daily_reports dr
         where dr.organization_id = p_org
           and dr.date >= (now() at time zone 'Europe/Istanbul')::date - 30
      ),
      -- Duyuru: YAYIMLANMIŞ ve SİLİNMEMİŞ olanlar — okulun kendi listesiyle aynı
      -- filtre (apps/web/src/features/announcements/api.ts:78 `.is('deleted_at',
      -- null)`); taslak (published_at null) karşılaştırmada zaten elenir.
      'duyuru', (
        select count(*) from announcements an
         where an.organization_id = p_org
           and an.published_at >= now() - interval '30 days'
           and an.deleted_at is null
      ),
      -- Fatura: OLUŞTURMA tarihi (due_date DEĞİL — "okul ne kadar kullanıyor"
      -- sorusunun cevabı kesilen fatura sayısıdır) ve SİLİNMEMİŞ — okulun üç
      -- okuma yoluyla aynı filtre (apps/web/src/features/fees/api.ts:346,425,651
      -- `.is('deleted_at', null)`).
      'fatura', (
        select count(*) from invoices inv
         where inv.organization_id = p_org
           and inv.created_at >= now() - interval '30 days'
           and inv.deleted_at is null
      ),
      'destek_talebi', (
        select count(*) from support_tickets t
         where t.organization_id = p_org
           and t.created_at >= now() - interval '30 days'
      )
    )
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.4 admin_get_organization — 20260828100000:112-179 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_get_organization(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  select jsonb_build_object(
    'kunye', (
      select jsonb_build_object('id', o.id, 'name', o.name, 'status', o.status, 'created_at', o.created_at)
      from organizations o where o.id = p_organization_id
    ),
    'kurucu', (
      select jsonb_build_object('full_name', pr.full_name, 'email', u.email)
      from organization_members m
      join profiles pr on pr.id = m.user_id
      join auth.users u on u.id = m.user_id
      where m.organization_id = p_organization_id and m.role = 'owner' and m.status = 'active'
      order by m.joined_at asc
      limit 1
    ),
    'sayilar', jsonb_build_object(
      'cocuk', (
        select count(*) from children c
        where c.organization_id = p_organization_id and c.status = 'active' and c.deleted_at is null
      ),
      'personel', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active'
          and m.role in ('owner','admin','teacher','accounting')
      ),
      'veli', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active' and m.role = 'parent'
      ),
      'sinif', (
        select count(*) from classes cl
        where cl.organization_id = p_organization_id and cl.deleted_at is null
      )
    ),
    'abonelik_gecmisi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'plan_code', s.plan_code, 'plan_name', pl.name, 'status', s.status,
        'current_period_end', s.current_period_end, 'created_at', s.created_at,
        'note', s.note, 'feature_overrides', coalesce(s.feature_overrides, '{}'::jsonb)
      ) order by s.created_at desc)
      from subscriptions s join plans pl on pl.code = s.plan_code
      where s.organization_id = p_organization_id
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.5 admin_get_support_cooldown — 20260920100000:258-276 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_get_support_cooldown(p_organization_id uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  return (
    select nullif(greatest(max(s.ended_at) + interval '30 minutes', now()), now())
    from support_sessions s
    where s.organization_id = p_organization_id
      and s.ended_by in ('admin', 'school', 'incident')
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.6 admin_get_support_ticket — 20260828170000:81-130 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_get_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
    'id', t.id,
    'organization_id', t.organization_id,
    'organization_name', o.name,
    'category', t.category,
    'priority', t.priority,
    'title', t.title,
    'status', t.status,
    'last_message_at', t.last_message_at,
    'created_at', t.created_at,
    'closed_at', t.closed_at,
    'closed_by_side', t.closed_by_side,
    'has_attachment', (t.attachment_path is not null),
    'attachment_content_type', t.attachment_content_type,
    'attachment_size', t.attachment_size,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'sender_side', m.sender_side, 'body', m.body, 'created_at', m.created_at
      ) order by m.created_at asc)
      from support_messages m where m.ticket_id = t.id
    ), '[]'::jsonb)
  )
  into v_sonuc
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where t.id = p_ticket_id;

  if v_sonuc is null then
    raise exception 'bulunamadi';
  end if;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.7 admin_list_audit — 20260920100000:333-505 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_audit(p jsonb)
returns table (
  id bigint,
  created_at timestamptz,
  organization_id uuid,
  okul_ad text,
  action text,
  entity_type text,
  entity_id uuid,
  aktor_email text,
  destek_oturumu_id uuid,
  ip inet,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kapsam text;
  v_org uuid;
  v_islem text;
  v_baslangic date;
  v_bitis date;
  v_imlec bigint;
  v_aktor uuid;
  v_bas_ts timestamptz;
  v_bit_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  -- NOT: buradaki `p` TABLO ALIAS'ıdır, fonksiyonun `p jsonb` parametresi
  -- DEĞİL. plpgsql iki parçalı `p.is_platform_admin` adını yalnız `p` bir
  -- RECORD/ROW değişkeniyse kendi değişkenine bağlar; `p` skaler jsonb
  -- olduğundan ad SQL'e olduğu gibi geçer ve FROM alias'ına çözülür.
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: kapsam — kapalı üçlü, sessiz varsayılan YOK.
  v_kapsam := p->>'kapsam';
  if v_kapsam is null or v_kapsam not in ('tumu','platform','okul') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id — cast-sarma dörtlüsü (20260822120000:66-83 AYNEN).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- 'okul' kapsamında org ZORUNLU; 'tumu'/'platform' kapsamlarında verilen org
  -- YOK SAYILIR (iki kapsamın anlamı org'dan bağımsızdır — sessizce daraltmak
  -- ekranla sözleşmeyi bozardı).
  if v_kapsam = 'okul' and v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kapsam <> 'okul' then
    v_org := null;
  end if;

  -- KAPI 5: islem + tarihler + imleç + aktör (G70 K4 eki) — AYNI cast-sarma
  -- dörtlüsü (hepsi OPSİYONEL).
  v_islem := nullif(p->>'islem','');
  begin
    v_baslangic := nullif(p->>'baslangic','')::date;
    v_bitis     := nullif(p->>'bitis','')::date;
    v_imlec     := nullif(p->>'imlec','')::bigint;
    v_aktor     := nullif(p->>'aktor','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_baslangic is not null and v_bitis is not null and v_baslangic > v_bitis then
    raise exception 'gecersiz_girdi';
  end if;

  -- `islem` için SQL'de kapalı-liste AYNASI YAZILMAZ: değer yalnız parametreli
  -- eşitlik süzgecidir, izin listesi DIŞI bir değer boş küme döndürür (bilgi
  -- sızdırmaz). İzin listesinin kendisi admin_audit_actions()'tadır.

  -- Tarih sınırları — İstanbul günü (20260822120000:100-107 kalıbı).
  v_bas_ts := case when v_baslangic is null then null
                   else (v_baslangic::timestamp) at time zone 'Europe/Istanbul' end;
  -- bitis GÜNÜN TAMAMINI kapsar → ertesi günün başlangıcından KÜÇÜK.
  v_bit_ts := case when v_bitis is null then null
                   else ((v_bitis + 1)::timestamp) at time zone 'Europe/Istanbul' end;

  return query
  with kapsam_idler as (
    -- (a) KAPALI İZİN LİSTESİ DALI — audit_log_action_id_idx.
    select al.id
      from audit_log al
     where al.action = any(public.admin_audit_actions())
       and (v_kapsam <> 'platform' or al.organization_id is null)
       and (v_org is null or al.organization_id = v_org)
       and (v_islem is null or al.action = v_islem)
       and (v_bas_ts is null or al.created_at >= v_bas_ts)
       and (v_bit_ts is null or al.created_at <  v_bit_ts)
       and (v_imlec is null or al.id < v_imlec)
       and (v_aktor is null or al.actor_id = v_aktor)
    union
    -- (b) DESTEK OTURUMU KORELASYON DALI — platform operatörünün oturum
    --     penceresinde o okulda yaptığı HER eylem (okulun operasyonel
    --     anahtarları dahil) görünür. K6 korunur: okulun KENDİ kullanıcılarının
    --     eylemleri bu dala GİRMEZ (join admin_id üzerinden kurulur).
    --     `OR` DEĞİL `UNION`: korelasyonlu `exists … or …` biçimi semi-join'e
    --     çevrilemez ve HER İKİ indeksi de kullanılamaz kılardı.
    select al2.id
      from audit_log al2
      join support_sessions ss
        on ss.admin_id = al2.actor_id
       and ss.organization_id = al2.organization_id
     where al2.created_at between ss.started_at and coalesce(ss.ended_at, ss.expires_at)
       and (v_kapsam <> 'platform' or al2.organization_id is null)
       and (v_org is null or al2.organization_id = v_org)
       and (v_islem is null or al2.action = v_islem)
       and (v_bas_ts is null or al2.created_at >= v_bas_ts)
       and (v_bit_ts is null or al2.created_at <  v_bit_ts)
       and (v_imlec is null or al2.id < v_imlec)
       and (v_aktor is null or al2.actor_id = v_aktor)
  ),
  sayfa as (
    select al3.id, al3.created_at, al3.organization_id, al3.action,
           al3.entity_type, al3.entity_id, al3.actor_id, al3.ip
      from audit_log al3
     where al3.id in (select k.id from kapsam_idler k)
     order by al3.id desc
     limit 51                       -- 50 sayfa + 1 "daha var mı" sondası
  )
  -- `left join` — `join` DEĞİL: NULL-org (platform) satırları, silinmiş okullar
  -- ve profili olmayan aktörler inner join ile SESSİZCE YUTULURDU (kanıt kaybı).
  -- `COUNT(*)` toplamı YOK: (select count(*) from sayfa) en fazla 51 satır sayar.
  select s.id,
         s.created_at,
         s.organization_id,
         o.name,
         s.action,
         s.entity_type,
         s.entity_id,
         u.email::text,                       -- auth.users.email varchar → text ZORUNLU
         ds.oturum_id,
         -- ip YALNIZ korelasyonlu satırlarda ya da AKTÖRÜ PLATFORM OPERATÖRÜ
         -- olan satırlarda açılır. `organization_id is null` ÖLÇÜT DEĞİLDİR:
         -- audit_log.organization_id FK'si `on delete set null`, okul silinince
         -- o okulun personelinin yazdığı izin-listesi satırları org-NULL'a düşer
         -- ve eski ölçütle IP'leri platforma AÇILIRDI (§7.1 ihlali).
         case when ds.oturum_id is not null
                or exists (select 1 from profiles pr
                            where pr.id = s.actor_id and pr.is_platform_admin)
              then s.ip else null::inet end,
         (select count(*) from sayfa) > 50
    from sayfa s
    left join organizations o on o.id = s.organization_id
    left join auth.users u on u.id = s.actor_id
    -- Satır birden çok oturum penceresine düşerse EN YENİ oturum kazanır
    -- (lateral + limit 1 → satır çoğaltma YOK).
    left join lateral (
      select ss2.id as oturum_id
        from support_sessions ss2
       where ss2.admin_id = s.actor_id
         and ss2.organization_id = s.organization_id
         and s.created_at between ss2.started_at and coalesce(ss2.ended_at, ss2.expires_at)
       order by ss2.started_at desc
       limit 1
    ) ds on true
   order by s.id desc
   limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.8 admin_list_audit_actors — 20260923100000:58-91 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_audit_actors(p_dahil uuid default null)
returns table (id uuid, email text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  return query
  with kapsam as (
    select distinct p.id as aktor_id, u.email::text as eposta
      from audit_log al
      join profiles p on p.id = al.actor_id
      join auth.users u on u.id = p.id
     where p.is_platform_admin
       and al.created_at > now() - interval '90 days'
       and al.action = any(public.admin_audit_actions())
    union
    select p.id, u.email::text
      from profiles p
      join auth.users u on u.id = p.id
     where p_dahil is not null
       and p.id = p_dahil
       and p.is_platform_admin
  )
  select k.aktor_id, k.eposta
    from kapsam k
   order by k.eposta;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.9 admin_list_org_invitations — 20260901160000:55-89 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_org_invitations(p_org uuid)
returns table (
  id uuid,
  email text,
  role text,
  created_at timestamptz,
  expires_at timestamptz,
  suresi_dolmus boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  return query
  select i.id, i.email, i.role, i.created_at, i.expires_at,
         (i.expires_at < now()) as suresi_dolmus
  from invitations i
  where i.organization_id = p_org
    and i.accepted_at is null
    and i.role in ('owner','admin','teacher','accounting')
  order by i.created_at desc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.10 admin_list_org_staff — 20260828100000:191-219 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_org_staff(p_organization_id uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select m.user_id, pr.full_name, u.email::text, m.role, m.joined_at
  from organization_members m
  join profiles pr on pr.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and m.status = 'active'
    and m.role in ('owner','admin','teacher','accounting')
  order by array_position(array['owner','admin','teacher','accounting'], m.role), pr.full_name;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.11 admin_list_organizations — 20260828130000:208-273 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_organizations()
returns table (
  organization_id uuid,
  organization_name text,
  organization_slug text,
  organization_status text,
  plan_code text,
  plan_name text,
  subscription_status text,
  current_period_end timestamptz,
  feature_overrides jsonb,
  child_count int,
  staff_count int,
  upgrade_requested boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  return query
  select
    o.id,
    o.name,
    o.slug,
    o.status,
    s.plan_code,
    pl.name,
    s.status,
    s.current_period_end,
    coalesce(s.feature_overrides, '{}'::jsonb),
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0),
    coalesce(ur.upgrade_requested, false)
  from organizations o
  left join lateral (
    select sub.plan_code, sub.status, sub.current_period_end, sub.feature_overrides
    from subscriptions sub
    where sub.organization_id = o.id
    order by sub.created_at desc
    limit 1
  ) s on true
  left join plans pl on pl.code = s.plan_code
  left join lateral (
    select count(*)::int as child_count
    from children c
    where c.organization_id = o.id and c.status = 'active' and c.deleted_at is null
  ) cc on true
  left join lateral (
    select count(*)::int as staff_count
    from organization_members m
    where m.organization_id = o.id and m.status = 'active' and m.role in ('owner','admin','teacher')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
  order by o.created_at desc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.12 admin_list_platform_announcements — 20260914100000:131-202 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_platform_announcements(p jsonb)
returns table (
  id               uuid,
  baslik           text,
  metin            text,
  tur              text,
  hedef            text,
  baslangic        timestamptz,
  bitis            timestamptz,
  yayinda          boolean,
  created_at       timestamptz,
  updated_at       timestamptz,
  created_by_email text,
  daha_var         boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı.
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, varsayılan 'aktif'.
  v_durum := coalesce(p->>'durum', 'aktif');
  if v_durum not in ('aktif','planli','gecmis','tumu') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — cast-sarma dörtlüsü (20260901180000 kalıbı AYNEN).
  begin
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    a.id, a.baslik, a.metin, a.tur, a.hedef, a.baslangic, a.bitis, a.yayinda,
    a.created_at, a.updated_at, u.email::text,   -- auth.users.email varchar(255) -> text (42804 cast-sarma)
    (count(*) over ()) > 50            -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    select a2.*
    from platform_announcements a2
    where (
        v_durum = 'tumu'
        or (v_durum = 'aktif'  and a2.yayinda and a2.baslangic <= now() and (a2.bitis is null or a2.bitis > now()))
        or (v_durum = 'planli' and a2.yayinda and a2.baslangic > now())
        or (v_durum = 'gecmis' and (not a2.yayinda or (a2.bitis is not null and a2.bitis <= now())))
      )
      and (v_imlec_ts is null or (a2.baslangic, a2.id) < (v_imlec_ts, v_imlec_id))
    order by a2.baslangic desc, a2.id desc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) a
  left join auth.users u on u.id = a.created_by
  order by a.baslangic desc, a.id desc
  limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.13 admin_list_subscription_requests — 20260901140000:141-177 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_subscription_requests(p_status text default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  type text,
  target_plan_code text,
  target_plan_name text,
  note text,
  status text,
  resolution_note text,
  created_at timestamptz,
  resolved_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_status is not null and p_status not in ('pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select sr.id, sr.organization_id, o.name, sr.type, sr.target_plan_code, pl.name,
         sr.note, sr.status, sr.resolution_note, sr.created_at, sr.resolved_at
  from subscription_requests sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  where p_status is null or sr.status = p_status
  order by sr.created_at asc
  limit 200;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.14 admin_list_support_sessions — 20260901150000:250-333 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_support_sessions(p jsonb)
returns table (
  id uuid, organization_id uuid, okul_ad text, admin_id uuid, admin_email text,
  admin_ad text, started_at timestamptz, expires_at timestamptz, ended_at timestamptz,
  ended_by text, write_requested boolean, write_decision text, salt_okuma boolean,
  reason text, ticket_id uuid, daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (admin_list_audit literali AYNEN).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı üçlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('aktif','gecmis','tumu') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83 kalıbı AYNEN).
  begin
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  -- İmleç ya HİÇ ya ÇİFT — tek kanadı gelmişse girdi bozuk.
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    s.id,
    s.organization_id,
    o.name,
    s.admin_id,
    u.email::text,                       -- auth.users.email varchar → text ZORUNLU
    pr.full_name,
    s.started_at,
    s.expires_at,
    s.ended_at,
    s.ended_by,
    s.write_requested,
    s.write_decision,
    (s.write_decision is distinct from 'approved'),
    s.reason,
    s.ticket_id,
    (count(*) over ()) > 50              -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    select ss.*
    from support_sessions ss
    where (
      case v_durum
        when 'aktif' then ss.ended_at is null and ss.expires_at > now()
        when 'gecmis' then not (ss.ended_at is null and ss.expires_at > now())
                        and ss.started_at > now() - interval '30 days'
        else  -- 'tumu': aktif KOŞULU OR 30-gün penceresi (R1/I-1)
          (ss.ended_at is null and ss.expires_at > now())
          or ss.started_at > now() - interval '30 days'
      end
    )
    and (v_imlec_ts is null or (ss.started_at, ss.id) < (v_imlec_ts, v_imlec_id))
    order by ss.started_at desc, ss.id desc
    limit 51                             -- 50 sayfa + 1 "daha var mı" sondası
  ) s
  join organizations o on o.id = s.organization_id
  left join auth.users u on u.id = s.admin_id
  left join profiles pr on pr.id = s.admin_id
  order by s.started_at desc, s.id desc
  limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.15 admin_list_support_tickets — 20260901180000:117-158 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_support_tickets(p_status text default null, p_organization_id uuid default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  category text,
  priority text,
  title text,
  status text,
  last_message_at timestamptz,
  created_at timestamptz,
  has_attachment boolean,
  okunmamis boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_status is not null and p_status not in ('acik','closed') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select t.id, t.organization_id, o.name, t.category, t.priority, t.title, t.status,
         t.last_message_at, t.created_at,
         (t.attachment_path is not null),
         (t.last_message_at > coalesce(t.platform_last_read_at, '-infinity'::timestamptz))
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where (p_status is null
     or (p_status = 'acik' and t.status in ('open','answered'))
     or (p_status = 'closed' and t.status = 'closed'))
    and (p_organization_id is null or t.organization_id = p_organization_id)
  order by case t.priority when 'high' then 0 when 'normal' then 1 else 2 end,
           t.last_message_at asc
  limit 200;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.16 admin_list_trial_notifications — 20260923200000:28-69 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_list_trial_notifications(p_durum text default null, p_limit int default 200)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  asama text,
  durum text,
  deneme_sayisi int,
  period_end timestamptz,
  claimed_at timestamptz,
  sent_at timestamptz,
  saglayici_id text,
  hata_mesaji text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  if p_durum is not null and p_durum not in ('bekliyor','gonderildi','hata') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
    select t.id, t.organization_id, o.name, t.asama, t.durum, t.deneme_sayisi,
           t.period_end, t.claimed_at, t.sent_at, t.saglayici_id, t.hata_mesaji, t.created_at
      from trial_notifications t
      join organizations o on o.id = t.organization_id
     where p_durum is null or t.durum = p_durum
     order by t.created_at desc
     limit p_limit;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.17 admin_log_export — 20260924120000:645-685 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_log_export(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liste text;
  v_satir int;
  v_filtre jsonb;
begin
  if coalesce((select p2.is_platform_admin from profiles p2 where p2.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null then raise exception 'gecersiz_girdi'; end if;

  v_liste := p->>'liste';
  if v_liste is null or v_liste not in ('okullar','talepler','denetim') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_satir := nullif(p->>'satir_sayisi','')::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_satir is null or v_satir < 0 or v_satir > 50000 then
    raise exception 'gecersiz_girdi';
  end if;

  v_filtre := coalesce(p->'filtre', '{}'::jsonb);
  if jsonb_typeof(v_filtre) <> 'object' or pg_column_size(v_filtre) > 1024 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'platform.export', v_liste, null,
          jsonb_build_object('filtre', v_filtre, 'satir_sayisi', v_satir));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.18 admin_log_password_reset — 20260901160000:164-193 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_log_password_reset(p_org uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_org is null or p_email is null or btrim(p_email) = '' then
    raise exception 'gecersiz_girdi';
  end if;

  -- R1/M-2: org VARLIK kapısı — yoksa `audit_log.organization_id` FK'sinden ham
  -- 23503 dönerdi (UI hata haritasına düşmez). Çağıran platform paneli gerçek
  -- org id'si geçirir; kapı yine de diğer RPC'lerle (list/resend) TUTARLI olsun
  -- diye eklendi.
  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- entity_type='user' (etiketler.ts:200 'Kullanıcı hesabı') — entity_id NULL:
  -- bu RPC bir profil/auth.users satırı ARAMAZ, yalnız operatörün BU e-postaya
  -- sıfırlama TETİKLEDİĞİNİN izidir (KK8 — eylemle atomik değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'security.password_reset_requested', 'user', null,
          jsonb_build_object('email', p_email));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.19 admin_mark_support_ticket_read — 20260828170000:266-281 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_mark_support_ticket_read(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  update support_tickets t set platform_last_read_at = now() where t.id = p_ticket_id;
  if not found then
    raise exception 'bulunamadi';
  end if;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.20 admin_reply_support_ticket — 20260828170000:139-181 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_reply_support_ticket(p_ticket_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_msg_id uuid;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ticket_id is null or v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, p_ticket_id, auth.uid(), 'platform', v_body)
  returning support_messages.id into v_msg_id;

  update support_tickets t
  set status = 'answered', last_message_at = now(), platform_last_read_at = now()
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.replied', 'support_message', v_msg_id,
          jsonb_build_object('ticket_id', p_ticket_id, 'sender_side', 'platform'));

  return v_msg_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.21 admin_search_organizations — 20260914110000:114-292 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_search_organizations(p jsonb)
returns table (
  organization_id uuid,
  organization_name text,
  organization_slug text,
  organization_status text,
  plan_code text,
  plan_name text,
  subscription_status text,
  current_period_end timestamptz,
  feature_overrides jsonb,
  child_count int,
  staff_count int,
  upgrade_requested boolean,
  created_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_arama text;
  v_durum text;
  v_sirala text;
  v_yon text;
  v_imlec_deger text;
  v_imlec_id uuid;
  v_imlec_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (`p` burada profiles
  -- alias'ıdır, jsonb parametresi değil — 20260828230000:133-141 kalıbı).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','active','suspended','cancelled') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3b: sirala/yon (YENİ — K4). Bilinmeyen değer gecersiz_girdi.
  v_sirala := coalesce(p->>'sirala', 'olusturulma');
  if v_sirala not in ('ad','olusturulma','abonelik_bitis') then
    raise exception 'gecersiz_girdi';
  end if;

  v_yon := coalesce(p->>'yon', 'desc');
  if v_yon not in ('asc','desc') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — YENİ `imlec_deger`+`imlec_id`; GERİYE UYUMLULUK:
  -- `imlec_deger` yoksa VE sirala='olusturulma' ise eski `imlec_ts` okunur.
  -- Tüm cast'lar mevcut cast-sarma dörtlüsünün İÇİNDE (20260822120000 kalıbı).
  v_imlec_deger := nullif(p->>'imlec_deger','');
  if v_imlec_deger is null and v_sirala = 'olusturulma' then
    v_imlec_deger := nullif(p->>'imlec_ts','');
  end if;

  begin
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
    if v_sirala <> 'ad' then
      v_imlec_ts := v_imlec_deger::timestamptz;
    end if;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  -- İmleç ya HİÇ ya ÇİFT — tek kanadı gelmişse girdi bozuk.
  if (v_imlec_deger is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: arama — opsiyonel; Türkçe 'İ'/'ı' duyarsızlığı (KK6-A, AYNEN).
  v_arama := nullif(trim(p->>'arama'),'');
  if v_arama is not null then
    v_arama := '%' || replace(replace(replace(translate(v_arama,'İIı','iIi'),'\','\\'),'%','\%'),'_','\_') || '%';
  end if;

  return query
  select
    o.id,
    o.name,
    o.slug,
    o.status,
    s.plan_code,
    pl.name,
    s.status,
    s.current_period_end,
    coalesce(s.feature_overrides, '{}'::jsonb),
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0),
    coalesce(ur.upgrade_requested, false),
    o.created_at,
    (count(*) over ()) > 50            -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    -- İki AŞAMALI: içteki `oa` sira_ad/sira_ts'i hesaplar (arama/durum süzgeci
    -- burada); dıştaki seviye keyset WHERE + ORDER BY + LIMIT 51 uygular
    -- (WHERE, `oa`'nın ÇIKTI kolonlarını görebilir — SELECT-alias'ı DEĞİL).
    select oa.*
    from (
      select o2.*,
             translate(o2.name,'İIı','iIi') as sira_ad,
             case v_sirala
               when 'olusturulma' then o2.created_at
               when 'abonelik_bitis' then coalesce(sub2.current_period_end,
                 (case when v_yon = 'asc' then 'infinity' else '-infinity' end)::timestamptz)
             end as sira_ts
      from organizations o2
      left join lateral (
        select sub2i.current_period_end
        from subscriptions sub2i
        where sub2i.organization_id = o2.id
        order by sub2i.created_at desc
        limit 1
      ) sub2 on true
      where (v_arama is null or translate(o2.name,'İIı','iIi') ilike v_arama escape '\')
        and (v_durum = 'tumu' or o2.status = v_durum)
    ) oa
    where (
      v_imlec_deger is null
      or (v_sirala = 'ad' and (
            (v_yon = 'asc'  and (oa.sira_ad, oa.id) > (v_imlec_deger, v_imlec_id))
         or (v_yon = 'desc' and (oa.sira_ad, oa.id) < (v_imlec_deger, v_imlec_id))
      ))
      or (v_sirala <> 'ad' and (
            (v_yon = 'asc'  and (oa.sira_ts, oa.id) > (v_imlec_ts, v_imlec_id))
         or (v_yon = 'desc' and (oa.sira_ts, oa.id) < (v_imlec_ts, v_imlec_id))
      ))
    )
    order by
      case when v_sirala = 'ad'  and v_yon = 'asc'  then oa.sira_ad end asc,
      case when v_sirala = 'ad'  and v_yon = 'desc' then oa.sira_ad end desc,
      case when v_sirala <> 'ad' and v_yon = 'asc'  then oa.sira_ts end asc,
      case when v_sirala <> 'ad' and v_yon = 'desc' then oa.sira_ts end desc,
      case when v_yon = 'asc' then oa.id end asc,
      oa.id desc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) o
  left join lateral (
    select sub.plan_code, sub.status, sub.current_period_end, sub.feature_overrides
    from subscriptions sub
    where sub.organization_id = o.id
    order by sub.created_at desc
    limit 1
  ) s on true
  left join plans pl on pl.code = s.plan_code
  left join lateral (
    select count(*)::int as child_count
    from children c
    where c.organization_id = o.id and c.status = 'active' and c.deleted_at is null
  ) cc on true
  left join lateral (
    -- 'accounting' DAHİL (G43 P2 Kilit karar 13, AYNEN).
    select count(*)::int as staff_count
    from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher','accounting')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
  order by
    case when v_sirala = 'ad'  and v_yon = 'asc'  then o.sira_ad end asc,
    case when v_sirala = 'ad'  and v_yon = 'desc' then o.sira_ad end desc,
    case when v_sirala <> 'ad' and v_yon = 'asc'  then o.sira_ts end asc,
    case when v_sirala <> 'ad' and v_yon = 'desc' then o.sira_ts end desc,
    case when v_yon = 'asc' then o.id end asc,
    o.id desc
  limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.22 admin_search_subscription_requests — 20260901180000:26-105 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_search_subscription_requests(p jsonb)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  type text,
  target_plan_code text,
  target_plan_name text,
  note text,
  status text,
  resolution_note text,
  created_at timestamptz,
  resolved_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_org uuid;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı (admin_list_audit literali AYNEN; `p` = profiles alias'ı).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id + imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    sr.id,
    sr.organization_id,
    o.name,
    sr.type,
    sr.target_plan_code,
    pl.name,
    sr.note,
    sr.status,
    sr.resolution_note,
    sr.created_at,
    sr.resolved_at,
    (count(*) over ()) > 50            -- pencere dış LIMIT'ten ÖNCE 51'lik ara kümeyi sayar
  from (
    select sr2.*
    from subscription_requests sr2
    where (v_durum = 'tumu' or sr2.status = v_durum)
      and (v_org is null or sr2.organization_id = v_org)
      and (v_imlec_ts is null or (sr2.created_at, sr2.id) > (v_imlec_ts, v_imlec_id))
    order by sr2.created_at asc, sr2.id asc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  order by sr.created_at asc, sr.id asc
  limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.23 admin_set_support_priority — 20260828170000:227-259 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_set_support_priority(p_ticket_id uuid, p_priority text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_eski text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ticket_id is null or p_priority is null or p_priority not in ('low','normal','high') then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.priority into v_org, v_eski
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_eski = p_priority then
    return;
  end if;

  update support_tickets t set priority = p_priority where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.priority_changed', 'support_ticket', p_ticket_id,
          jsonb_build_object('eski', v_eski, 'yeni', p_priority));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.24 admin_system_overview — 20260921100000:73-126 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_system_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_cron  jsonb;
  v_hacim jsonb;
  v_oran  jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- cron: son koşu cron.job_run_details'ten (DEFINER sahibi postgres ile
  -- okunur — yerel db reset + pgTAP ilk kanıt, teknik-mimari §7.2q).
  select coalesce(jsonb_agg(jsonb_build_object(
           'jobname', j.jobname, 'schedule', j.schedule, 'active', j.active,
           'son_kosu', case when r.runid is null then null else jsonb_build_object(
             'start_time', r.start_time, 'end_time', r.end_time, 'status', r.status,
             'return_message', left(r.return_message, 200)) end) order by j.jobname), '[]'::jsonb)
    into v_cron
    from cron.job j
    left join lateral (select d.runid, d.start_time, d.end_time, d.status, d.return_message
                         from cron.job_run_details d where d.jobid = j.jobid
                        order by d.start_time desc nulls last limit 1) r on true;

  -- hacim: okul/kullanıcı/çocuk (silinmemiş) + depolama bucket kırılımı.
  select jsonb_build_object(
           'okul', (select count(*) from organizations),
           'kullanici', (select count(*) from profiles),
           'cocuk', (select count(*) from children c where c.deleted_at is null),
           'toplam_bayt', coalesce((select sum(coalesce((o.metadata->>'size')::bigint, 0)) from storage.objects o), 0),
           'depolama', coalesce((select jsonb_agg(jsonb_build_object('bucket', b.bucket_id, 'adet', b.adet, 'bayt', b.bayt) order by b.bucket_id)
                                   from (select o.bucket_id, count(*) as adet, sum(coalesce((o.metadata->>'size')::bigint, 0)) as bayt
                                           from storage.objects o group by o.bucket_id) b), '[]'::jsonb))
    into v_hacim;

  -- oran: aile başına son 24 s / son 48 s sayılan istek (saklama zaten
  -- 48 s — cleanup_rate_limits, 20260803100000_saglamlastirma.sql:175).
  select coalesce(jsonb_agg(jsonb_build_object('aile', x.aile, 'istek_24s', x.istek_24s, 'istek_48s', x.istek_48s)
                            order by x.istek_48s desc, x.aile), '[]'::jsonb)
    into v_oran
    from (select split_part(r.key, ':', 1) as aile,
                 coalesce(sum(r.count) filter (where r.window_start >= now() - interval '24 hours'), 0) as istek_24s,
                 coalesce(sum(r.count), 0) as istek_48s
            from rate_limits r
           where r.window_start >= now() - interval '48 hours'
           group by 1 order by 3 desc, 1 limit 20) x;

  return jsonb_build_object('cron', v_cron, 'hacim', v_hacim, 'oran', v_oran);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.25 admin_trend_series — 20260921100000:26-68 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_trend_series(p_ay int default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_simdi  timestamptz := now();
  v_ay_bas timestamp;          -- İstanbul duvar saati, ay başı
  v_sonuc  jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ay is null or p_ay not in (6, 12) then
    raise exception 'gecersiz_girdi';
  end if;

  v_ay_bas := date_trunc('month', timezone('Europe/Istanbul', v_simdi)) - make_interval(months => p_ay - 1);

  select coalesce(jsonb_agg(jsonb_build_object(
           'ay', to_char(a.ay, 'YYYY-MM'),
           'yeni_okul', (select count(*) from organizations o
                          where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay),
           'kohort_ucretli', (select count(*) from organizations o
                          where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay
                            and exists (select 1 from subscriptions s
                                        where s.organization_id = o.id and s.plan_code <> 'trial')),
           'aktif_ucretli', (select count(distinct s.organization_id) from subscriptions s
                          where s.plan_code <> 'trial'
                            and s.created_at < a.ay_sonu
                            and s.current_period_end >= a.ay_sonu
                            and (s.status <> 'cancelled' or s.updated_at >= a.ay_sonu))
         ) order by a.ay), '[]'::jsonb)
    into v_sonuc
    from (select g.ay,
                 least(timezone('Europe/Istanbul', g.ay + interval '1 month'), v_simdi) as ay_sonu
            from generate_series(v_ay_bas, v_ay_bas + make_interval(months => p_ay - 1), interval '1 month') as g(ay)) a;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3.26 admin_trial_notification_summary — 20260922100000:232-256 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_trial_notification_summary()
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

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  select jsonb_build_object(
           'bekleyen', count(*) filter (where durum = 'bekliyor'),
           'hatali', count(*) filter (where durum = 'hata' and deneme_sayisi >= 3),
           'yeniden_denenecek', count(*) filter (where durum = 'hata' and deneme_sayisi < 3),
           'son_gonderim', max(sent_at)
         )
    into v_sonuc
    from trial_notifications;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. ef_rol_baglami(p_org uuid) — 20260901100000_g43_askiya_alma.sql:81-136
--    BİREBİR + destek oturumu dalı STRICT (E4). Üyelik dalının mevcut gevşek
--    kapısı (aal2 VEYA faktörsüz-muaf) AYNEN kalır — okul kullanıcısına MFA
--    dayatılmaz (G32).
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
