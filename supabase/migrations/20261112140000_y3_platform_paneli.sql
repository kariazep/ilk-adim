-- 20261112140000_y3_platform_paneli.sql — Y3-1: ürün sahibi panelinin 18 admin_* işlevinin sökümü
--
-- Amaç: yerel Windows geçişinde (tek okul, tek yönetici; ürün sahibi / platform yetkilisi paneli YOK)
-- ürün sahibi panelinin sunucu yüzeyi kalkar: panel ekranlarının okuyucu ve yazıcı işlevleri düşer. Bu
-- dosyadan sonra public şemada `admin_` ile başlayan YALNIZ destek ve platform duyurusu yüzeyinin 14
-- işlevi kalır (Y3-2 söker).
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-1; kullanıcı
-- kararları K-Y3-8 okul askısı üreticileri, K-Y3-13 denetim izin listesi işlevi) ve
-- docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md.
--
-- DEĞİŞMEYENLER: destek ve platform duyurusu yüzeyinin 14 admin_* işlevi; profiles.is_platform_admin
-- kolonu ve protect_platform_admin tetikleyicisi (Y3-2a); organizations.status kolonu ve
-- organizations_status_check kısıtı ile get_my_suspended_orgs (okul askısı tüketicileri Y3-2'de);
-- audit_log tablosu, kısıtları ve politikaları; tüm görünümler ve RLS politikaları. Bu migration tablo,
-- politika, tetikleyici, görünüm ya da kısıt yaratmaz / düşürmez; yeni işlev yaratmaz; yetki verme ya da
-- alma ifadesi yazmaz.
--
-- YÖNTEM — imzalar yerel katalogdan alındı (pg_get_function_identity_arguments); gövde kopyalanmaz çünkü
-- işlevler yalnızca düşer. `cascade` YOK: önce bağımlılık ölçüldü (18 işleve pg_depend ile bağlı tablo,
-- politika, görünüm, tetikleyici ya da kısıt 0; cron.job komutlarında admin_ 0; public dışı şemadaki
-- işlevlerin gövdesinde 18 adın hiçbiri geçmiyor). Gövde çağıranları yalnız şunlardı ve hepsi bu dosyada
-- düşer: admin_list_audit ile admin_list_audit_actors admin_audit_actions'ı, admin_bulk_set_org_status
-- admin_set_org_status'u çağırırdı. Düşme sırası çağıranlar önce olacak biçimdedir.
--   Düşen 18 işlev:
--     okuyucular (12): admin_audit_actions, admin_dashboard_stats, admin_get_org_usage,
--       admin_get_organization, admin_list_audit, admin_list_audit_actors, admin_list_org_invitations,
--       admin_list_org_staff, admin_list_organizations, admin_search_organizations, admin_system_overview,
--       admin_trend_series;
--     yazıcılar (6): admin_bulk_set_org_status, admin_create_organization, admin_log_export,
--       admin_log_password_reset, admin_resend_invitation, admin_set_org_status.
--   Sigorta (sonda, do-block): 18 adın hiçbiri katalogda yok; public şemada `admin_` ile başlayan işlev
--   sayısı 14 ve ad kümesi beklenen 14 destek / duyuru adıyla özdeş. Tutmazsa migration düşer.
--
-- Ölçüm notları (yerel katalog, db reset sonrası, son damga 20261112130000 durumuna göre): public işlev 280
-- -> 262; admin_ adlı işlev 32 -> 14; gövdesinde rate_limit geçen işlev 7 -> 6 (admin_system_overview
-- düştü); gövdesinde request_ip geçen işlev 7 -> 6 (admin_resend_invitation düştü; request_ip işlevi
-- KALIR). Bu sayılardan yalnız sigortanın kilitlediği değerler migration'ı düşürür (18 adın yokluğu,
-- admin_ adlı işlev 14 ve ad kümesi); diğerleri ölçüm notudur.
-- Denetim izin listesi: artık hiçbir işlev admin_audit_actions()'ı çağırmaz; üreticisi bu dosyada
-- düşen dokuz denetim anahtarı (org.suspended, org.reactivated, org.created, platform.export,
-- platform.org_viewed, platform.staff_viewed, platform.invitations_viewed, invitation.platform_resent,
-- security.password_reset_requested) paylaşılan TS kataloğundan çıkarılır; eski migration dosyalarındaki
-- literaller tarihçedir.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş
-- bu dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır;
-- 18 işlev 20261112130000 damgasındaki durumuna döner. Düşen gövdelerin kaynağı yerel kataloktur
-- (db reset sonrası pg_get_functiondef) ya da Y0 dökümüdür
-- (docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql); gövde başka bir migration
-- dosyasından kopyalanarak geri kurulmaz.

-- ════════════════════════════════════════════════════════════════════
-- 1. Düşen 18 işlev — önce çağıranlar; imzalar katalogdan; `cascade` YOK
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.admin_bulk_set_org_status(uuid[], text);
drop function if exists public.admin_set_org_status(uuid, text);
drop function if exists public.admin_list_audit(jsonb);
drop function if exists public.admin_list_audit_actors(uuid);
drop function if exists public.admin_audit_actions();
drop function if exists public.admin_create_organization(jsonb);
drop function if exists public.admin_dashboard_stats();
drop function if exists public.admin_get_org_usage(uuid);
drop function if exists public.admin_get_organization(uuid);
drop function if exists public.admin_list_org_invitations(uuid);
drop function if exists public.admin_list_org_staff(uuid);
drop function if exists public.admin_list_organizations();
drop function if exists public.admin_log_export(jsonb);
drop function if exists public.admin_log_password_reset(uuid, text);
drop function if exists public.admin_resend_invitation(uuid);
drop function if exists public.admin_search_organizations(jsonb);
drop function if exists public.admin_system_overview();
drop function if exists public.admin_trend_series(integer);

-- ════════════════════════════════════════════════════════════════════
-- 2. Sigorta — kilitler ölçülen değerlerle; tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y31son$
declare
  v_adlar    text;
  v_sayi     int;
  v_dusen    constant text[] := array[
    'admin_audit_actions', 'admin_bulk_set_org_status', 'admin_create_organization',
    'admin_dashboard_stats', 'admin_get_org_usage', 'admin_get_organization', 'admin_list_audit',
    'admin_list_audit_actors', 'admin_list_org_invitations', 'admin_list_org_staff',
    'admin_list_organizations', 'admin_log_export', 'admin_log_password_reset',
    'admin_resend_invitation', 'admin_search_organizations', 'admin_set_org_status',
    'admin_system_overview', 'admin_trend_series'];
  v_kalan    constant text[] := array[
    'admin_bulk_close_support_tickets', 'admin_close_support_ticket', 'admin_end_all_support_sessions',
    'admin_get_support_cooldown', 'admin_get_support_ticket', 'admin_list_platform_announcements',
    'admin_list_support_sessions', 'admin_list_support_tickets', 'admin_mark_support_ticket_read',
    'admin_reply_support_ticket', 'admin_save_platform_announcement', 'admin_set_support_priority',
    'admin_start_support_session', 'admin_unpublish_platform_announcement'];
begin
  -- (a) 18 işlevin hiçbiri katalogda yok
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text = any (v_dusen);
  if v_adlar is not null then
    raise exception 'Y3-1 sigorta (a): dusmesi gereken islev(ler) duruyor: %', v_adlar;
  end if;

  -- (b) public şemada admin_ ile başlayan işlev sayısı 14
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text like 'admin\_%';
  if v_sayi <> 14 then
    raise exception 'Y3-1 sigorta (b): admin_* islev sayisi 14 olmali, bulunan %', v_sayi;
  end if;

  -- (c) kalan 14 ad beklenen destek / duyuru kümesiyle özdeş (yanlışlıkla düşen ya da fazladan kalan yok)
  select string_agg(p.proname::text, ', ' order by p.proname) into v_adlar
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname::text like 'admin\_%'
     and p.proname::text <> all (v_kalan);
  if v_adlar is not null then
    raise exception 'Y3-1 sigorta (c): beklenmeyen admin_* islev(ler) kaldi: %', v_adlar;
  end if;
  select string_agg(a, ', ' order by a) into v_adlar
    from unnest(v_kalan) as a
   where not exists (
     select 1 from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.proname::text = a);
  if v_adlar is not null then
    raise exception 'Y3-1 sigorta (c): kalmasi gereken islev(ler) yok: %', v_adlar;
  end if;

  raise notice 'Y3-1 sigorta: 18 panel islevi dustu, admin_* islev sayisi 14 (destek ve duyuru), ad kumesi beklenenle ozdes';
end
$y31son$;
