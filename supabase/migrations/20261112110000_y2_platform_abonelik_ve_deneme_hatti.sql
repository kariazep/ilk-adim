-- 20261112110000_y2_platform_abonelik_ve_deneme_hatti.sql — Y2-3: platform abonelik yüzeyi ve deneme e-postası hattının sökümü
--
-- Amaç: yerel Windows geçişinde (tek yöneticili, aboneliksiz uygulama) ürün sahibi panelinin abonelik
-- yüzeyi ve deneme-bitiş e-postası hattı kalkar. Plan / dönem uzatma / özellik geçersiz kılma / talep
-- çözümleme işlevleri, deneme bildirimi kuyruğu işlevleri ve okul tarafındaki yükseltme talebi işlevi
-- düşer; günlük tarama (pg_cron) işi zamanlamadan çıkar; ürün sahibi panelinin yedi okuyucusu abonelik
-- alanları çıkarılarak yeniden yazılır. Bu dosyadan sonra hiçbir public işlev abonelik tablolarına
-- (subscriptions, subscription_requests, plans, trial_notifications) başvurmaz.
-- Kaynak: docs/superpowers/plans/2026-11-11-y2-abonelik-sokumu-plani.md (Koşu Y2-3) ve
-- docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md (§10).
--
-- DEĞİŞMEYENLER (Y2-4 / Y3 / Y2-5): dört abonelik tablosu, on RLS politikası, beş tetikleyici
-- (destek_yazma_bekci x4 + subscriptions.set_updated_at), yabancı anahtarlar ve kolon hakları (Y2-4
-- tabloları düşürür); admin_audit_actions ve admin_log_export (içindeki 'talepler' dizgesiyle birlikte)
-- ile kalan admin_* işlevleri (Y3 tüm platform panelini siler). Bu migration tablo yaratmaz, tablo
-- düşürmez, politika ya da tetikleyiciye dokunmaz.
--
-- YÖNTEM — gövde kaynağı KATALOGDUR (Y0 dökümü: docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/
-- fonksiyonlar.sql ya da yerel pg_get_functiondef; ikisi aynıdır). Gövde başka bir migration
-- dosyasından KOPYALANMAZ. Yedi okuyucunun yeni gövdesi katalog tanımının abonelik satırları çıkarılmış
-- hâlidir (başlık, dil, nitelikler, arama yolu, girinti ve yorumlar birebir; fark yalnız çıkan
-- satırlar, sondaki virgülü silinen son öğeler, iki RETURNS TABLE başlığı, bir sınırlı küme
-- (not in ('ad','olusturulma')) ve admin_create_organization'ın audit diff'inin NULL olması):
--   1) pg_cron: scan-trial-notifications işi zamanlamadan çıkar (idempotent, varsa).
--   2) 19 işlev düşer: scan_trial_notifications, claim_trial_notifications, finalize_trial_notification,
--      create_subscription_request ve 15 abonelik admin_* işlevi (bulk_change_plan, bulk_extend_subscription,
--      bulk_reject_subscription_requests, change_plan, create_plan, delete_plan, extend_subscription,
--      list_trial_notifications, resolve_subscription_request, retry_trial_notification,
--      search_subscription_requests, set_feature_override, set_plan_active, trial_notification_summary,
--      update_plan). `if exists` YOK: imza katalogla tutmazsa migration düşer.
--   3) create or replace (ACL, sahiplik ve açıklama korunur; grant/revoke YAZILMAZ): admin_dashboard_stats
--      (yalnız okul_sayisi, acik_destek, yeni_okul_30g), admin_get_organization (abonelik_gecmisi
--      kalkar), admin_get_org_usage (paket / çocuk sınırı alanları kalkar), admin_trend_series (yalnız
--      yeni_okul), admin_create_organization (abonelik satırı yazmaz; girdideki fazladan anahtarlar yok
--      sayılır).
--   4) drop + create (RETURNS TABLE değiştiği için create or replace çalışmaz): admin_list_organizations
--      ve admin_search_organizations; erişim hakları ölçülen değerle (authenticated, service_role)
--      yeniden verilir. admin_search_organizations'ta sirala yalnız ad | olusturulma kabul eder;
--      abonelik bitişine göre sıralama gecersiz_girdi döner.
--   5) Son denetim: abonelik tablosuna başvuran işlev 0; 19 işlev yok; admin_* SECURITY DEFINER (kill-switch
--      admin_end_all_support_sessions hariç) 30 ve hepsinde mfa_gerekli; zamanlanmış iş yok; yedi okuyucuda
--      authenticated ve service_role yürütebilir, anon yürütemez.
-- Ölçümler ve denetimler YORUMSUZ gövdede yapılır.
--
-- Ölçüm notları (yerel katalog, db reset sonrası, son damga 20261112100000 durumuna göre):
-- public işlev 299 -> 280; admin_* SECURITY DEFINER (kill-switch hariç) 45 -> 30; cron.job 10 -> 9;
-- abonelik tablolarına başvuran işlev 26 -> 0. Bu sayılardan yalnız son denetim do-block'unun
-- (5. bölüm) kilitlediği değerler migration'ı düşürür: abonelik tablosuna başvuran işlev 0, 19 işlevin
-- yokluğu, admin_* SECURITY DEFINER 30 (hepsinde mfa_gerekli), scan-trial-notifications işinin yokluğu ve
-- yedi okuyucunun erişim hakları. public işlev toplamı (280) ve cron.job toplamı (9) KİLİTLENMEZ;
-- yalnız ölçüm notudur, tutmazsa migration düşmez.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş
-- bu dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır;
-- tüm işlevler ve zamanlanmış iş 20261112100000 damgasındaki durumuna döner. Düşen 19 işlevin ve yeniden
-- yazılan 7 okuyucunun önceki gövdeleri Y0 dökümündedir (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/
-- fonksiyonlar.sql). Günlük tarama işi, 20260922100000_g72_deneme_bitis_epostasi.sql dosyasındaki
-- zamanlama bloğuyla yeniden kurulur.

-- ════════════════════════════════════════════════════════════════════
-- 1. pg_cron — scan-trial-notifications işi zamanlamadan çıkar (varsa)
-- ════════════════════════════════════════════════════════════════════

do $y23cron$
begin
  if exists (select 1 from cron.job where jobname = 'scan-trial-notifications') then
    perform cron.unschedule('scan-trial-notifications');
  end if;
end;
$y23cron$;

-- ════════════════════════════════════════════════════════════════════
-- 2. Düşen 19 işlev (imzalar katalogdan; `if exists` yok)
-- ════════════════════════════════════════════════════════════════════

drop function public.scan_trial_notifications(date);
drop function public.claim_trial_notifications(integer);
drop function public.finalize_trial_notification(uuid, text, text, text);
drop function public.create_subscription_request(uuid, text, text, text, text);
drop function public.admin_bulk_change_plan(uuid[], text, timestamp with time zone, text);
drop function public.admin_bulk_extend_subscription(uuid[], integer, text);
drop function public.admin_bulk_reject_subscription_requests(uuid[], text);
drop function public.admin_change_plan(uuid, text, timestamp with time zone, text, text);
drop function public.admin_create_plan(jsonb);
drop function public.admin_delete_plan(text);
drop function public.admin_extend_subscription(uuid, timestamp with time zone, text, text);
drop function public.admin_list_trial_notifications(text, integer);
drop function public.admin_resolve_subscription_request(uuid, text, text);
drop function public.admin_retry_trial_notification(uuid);
drop function public.admin_search_subscription_requests(jsonb);
drop function public.admin_set_feature_override(uuid, text, boolean);
drop function public.admin_set_plan_active(text, boolean);
drop function public.admin_trial_notification_summary();
drop function public.admin_update_plan(jsonb);

-- ════════════════════════════════════════════════════════════════════
-- 3. Yeniden yazılan beş okuyucu — create or replace (ACL korunur; grant/revoke YOK)
-- ════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.admin_dashboard_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'okul_sayisi', (select count(*) from organizations),
    'acik_destek', (
      select count(*) from support_tickets t where t.status = 'open'
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days')
  )
  into v_sonuc;

  return v_sonuc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_organization(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  -- G92 (kullanıcı kararı A) — platform okuma izi: kişisel veri döndüren okuma
  -- okulun audit_log'una yazılır; diff NULL (id'ler yeter). Yetkisiz/bulunamadı
  -- yolunda BU satıra ulaşılmaz.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, auth.uid(), 'platform.org_viewed', 'organization', p_organization_id, null);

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
    )
  )
  into v_sonuc;

  return v_sonuc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_org_usage(p_org uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_sonuc jsonb;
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
$function$;

CREATE OR REPLACE FUNCTION public.admin_trend_series(p_ay integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
                          where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay)
         ) order by a.ay), '[]'::jsonb)
    into v_sonuc
    from (select g.ay
            from generate_series(v_ay_bas, v_ay_bas + make_interval(months => p_ay - 1), interval '1 month') as g(ay)) a;

  return v_sonuc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_create_organization(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_name text;
  v_city text;
  v_phone text;
  v_address text;
  v_owner_email text;
  v_org_id uuid;
  v_slug text;
  v_user uuid;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_name := trim(coalesce(p->>'name', ''));
  v_city := trim(coalesce(p->>'city', ''));
  v_phone := nullif(trim(coalesce(p->>'phone', '')), '');
  v_address := nullif(trim(coalesce(p->>'address', '')), '');
  v_owner_email := lower(trim(coalesce(p->>'owner_email', '')));

  if char_length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_owner_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  -- G70 K6 Rev. 2 (kullanıcı kararı 2026-09-19, Dalga A yükseltmesi): kurucu
  -- ÖNCE çözülür, okul satırı YAZILMADAN. Kayıtsız e-posta → bulunamadi;
  -- invitations tablosuna YAZILMAZ ("davet" yolu KALKTI —
  -- invitations_role_check / K-G34-3 kalıcı kararı korunur).
  select id into v_user from auth.users where lower(email) = v_owner_email limit 1;

  if v_user is null then
    raise exception 'bulunamadi';
  end if;

  -- Kayıtlı e-posta zaten başka bir okulun AKTİF üyesiyse yeni okula
  -- doğrudan bağlanamaz (tek-okul kuralı — G48 emsali).
  if exists (select 1 from organization_members where user_id = v_user and status = 'active') then
    raise exception 'zaten_uye';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, v_phone, v_address)
  returning id into v_org_id;

  perform public.upgrade_legal_texts_v4(v_org_id, auth.uid());

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_org_id, v_user, 'owner', 'active', auth.uid());

  -- e-posta ASLA diff'e girmez (§5 K6); 'yol' anahtarı KALKTI (Rev. 2 — tek yol).
  -- Y2-3: abonelik satırı yazılmadığından diff NULL (platform.org_viewed emsali).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org_id, auth.uid(), 'org.created', 'organization', v_org_id,
          null);

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 4. Yeniden yazılan iki okuyucu — RETURNS TABLE değişti: drop + create + ACL yeniden
--    (ölçülen değer: authenticated + service_role; anon ve PUBLIC YOK)
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_list_organizations();

CREATE FUNCTION public.admin_list_organizations()
 RETURNS TABLE(organization_id uuid, organization_name text, organization_slug text, organization_status text, child_count integer, staff_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0)
  from organizations o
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
  order by o.created_at desc;
end;
$function$;

revoke all on function public.admin_list_organizations() from public, anon, authenticated;
grant execute on function public.admin_list_organizations() to authenticated, service_role;

drop function public.admin_search_organizations(jsonb);

CREATE FUNCTION public.admin_search_organizations(p jsonb)
 RETURNS TABLE(organization_id uuid, organization_name text, organization_slug text, organization_status text, child_count integer, staff_count integer, created_at timestamp with time zone, daha_var boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if v_sirala not in ('ad','olusturulma') then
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
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0),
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
             end as sira_ts
      from organizations o2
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
  order by
    case when v_sirala = 'ad'  and v_yon = 'asc'  then o.sira_ad end asc,
    case when v_sirala = 'ad'  and v_yon = 'desc' then o.sira_ad end desc,
    case when v_sirala <> 'ad' and v_yon = 'asc'  then o.sira_ts end asc,
    case when v_sirala <> 'ad' and v_yon = 'desc' then o.sira_ts end desc,
    case when v_yon = 'asc' then o.id end asc,
    o.id desc
  limit 50;
end;
$function$;

revoke all on function public.admin_search_organizations(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_organizations(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. Son denetim — kilitler ölçülen değerlerle; tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y23son$
declare
  v_adlar    text;
  v_sayi     int;
  v_imza     text;
  v_dusen    constant text[] := array[
    'admin_bulk_change_plan', 'admin_bulk_extend_subscription', 'admin_bulk_reject_subscription_requests',
    'admin_change_plan', 'admin_create_plan', 'admin_delete_plan', 'admin_extend_subscription',
    'admin_list_trial_notifications', 'admin_resolve_subscription_request', 'admin_retry_trial_notification',
    'admin_search_subscription_requests', 'admin_set_feature_override', 'admin_set_plan_active',
    'admin_trial_notification_summary', 'admin_update_plan', 'claim_trial_notifications',
    'create_subscription_request', 'finalize_trial_notification', 'scan_trial_notifications'];
  v_okuyucu  constant text[] := array[
    'public.admin_create_organization(jsonb)', 'public.admin_dashboard_stats()',
    'public.admin_get_org_usage(uuid)', 'public.admin_get_organization(uuid)',
    'public.admin_list_organizations()', 'public.admin_search_organizations(jsonb)',
    'public.admin_trend_series(integer)'];
begin
  -- (a) abonelik tablolarına başvuran işlev kalmadı (yorumsuz gövde)
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prokind = 'f'
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g')
         ~ $r$\m(subscriptions|subscription_requests|plans|trial_notifications)\M$r$;
  if v_adlar is not null then
    raise exception 'Y2-3 son denetim (a): abonelik tablolarina basvuran islev kaldi: %', v_adlar;
  end if;

  -- (b) 19 işlevin hiçbiri katalogda yok
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text = any (v_dusen);
  if v_sayi <> 0 then
    raise exception 'Y2-3 son denetim (b): dusmesi gereken % islev duruyor', v_sayi;
  end if;

  -- (c) admin_* SECURITY DEFINER (kill-switch admin_end_all_support_sessions hariç) = 30 ve hepsi mfa_gerekli taşır
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosecdef
     and p.proname::text like 'admin\_%'
     and p.proname::text <> 'admin_end_all_support_sessions';
  if v_sayi <> 30 then
    raise exception 'Y2-3 son denetim (c): admin_* SECURITY DEFINER sayisi 30 olmali, bulunan %', v_sayi;
  end if;
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosecdef
     and p.proname::text like 'admin\_%'
     and p.proname::text <> 'admin_end_all_support_sessions'
     and p.prosrc not like '%mfa_gerekli%';
  if v_adlar is not null then
    raise exception 'Y2-3 son denetim (c): mfa_gerekli tasimayan admin_* islevleri: %', v_adlar;
  end if;

  -- (d) zamanlanmış iş yok
  select count(*)::int into v_sayi from cron.job where jobname = 'scan-trial-notifications';
  if v_sayi <> 0 then
    raise exception 'Y2-3 son denetim (d): scan-trial-notifications isi hala zamanlanmis';
  end if;

  -- (e) yedi okuyucuda erişim: authenticated + service_role evet, anon hayır
  foreach v_imza in array v_okuyucu loop
    if not has_function_privilege('authenticated', v_imza, 'execute')
       or not has_function_privilege('service_role', v_imza, 'execute')
       or has_function_privilege('anon', v_imza, 'execute') then
      raise exception 'Y2-3 son denetim (e): % icin erisim haklari beklenenden farkli', v_imza;
    end if;
  end loop;

  raise notice 'Y2-3 son denetim: abonelik tablosu basvuran islev 0, 19 islev dustu, admin_* SECURITY DEFINER 30, zamanlanmis is yok, 7 okuyucu erisimi tamam';
end
$y23son$;
