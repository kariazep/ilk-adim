-- G114 Koşu C (T6) — 143_g114_saglik_cikti_kaydi.sql. Mutfak çıktısının (yazdırma ve Excel) erişim
-- kaydı: public.log_health_export (E1). Kaynak: tasarım belgesi
-- docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.2 E1 ve §2.3.5
-- madde 4; plan docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 6.
-- Migration: supabase/migrations/20261020110000_g114_saglik_cikti_kaydi.sql (yeni işlev ve onun
-- revoke / grant satırları; başka hiçbir nesne değişmez). Bu dosya onun VAR olduğunu varsayar;
-- migration YOKKEN ilk çağrı "function ... does not exist" ile düşer ve dosyanın tamamı KIRMIZIDIR.
-- İskelet: 127_g87_analytics_a.sql (fikstür, pg_temp JWT geçişi, 4 argümanlı throws_ok, `reset role`
-- + claims temizliği, guardians / child_guardians bloğu) ve 74_g26_erisim_logu.sql (audit_log'u
-- postgres rolüyle sayma).
--
-- Fikstür (org O, otomatik "Merkez" kampüsü; email_confirmed_at dolu):
--   Kullanıcı: W kurucu (owner). T öğretmen, P veli, M muhasebe hesapları, üyelikleri ve veli
--     P'nin çocuk / veli / bağ fikstürü Y5-4b'de kalktı.
--   UUID kalıbı (dosya numarası önek): kullanıcı aaaa1430-…-000000000001; org 14300000-…-000001.
--
-- İddialar (pgTAP numarası = açıklamadaki numara):
--   (1) W 'excel', 12 → audit_log'da TEK satır: health.exported, entity_type organization,
--       entity_id O, actor W, diff kaynak excel, satir 12
--   (2) T, (3) P, (4) M → yetkisiz iddiaları Y5-4b'de kalktı (numaralar boş kalır)
--   (5) W 'pdf' → gecersiz_girdi · (6) W negatif satır sayısı → gecersiz_girdi
--   (7) anon EXECUTE yok · (8) authenticated EXECUTE var
begin;
create extension if not exists pgtap with schema extensions;
select plan(5); -- Y5-4b: 8→5 — (2) öğretmen, (3) veli, (4) muhasebe iddiaları ile üç rol dışı üyelik kalktı · Y5-3: 8→8 — öğretmen olumlusu (2) olumsuza çevrildi

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass; set local role'dan ÖNCE).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1430-0000-0000-0000-000000000001','authenticated','authenticated','kurucu-143@test.local', now());

insert into organizations (id, name, slug) values
  ('14300000-0000-0000-0000-000000000001','Okul 143','okul-143-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14300000-0000-0000-0000-000000000001','aaaa1430-0000-0000-0000-000000000001','owner','active');

-- Geçici JWT yardımcısı — kalıp: 127_g87_analytics_a.sql.
create function pg_temp.g143_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- (1) W — kurucu 'excel' çıktısı kaydeder.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated; select pg_temp.g143_jwt('aaaa1430-0000-0000-0000-000000000001');
select public.log_health_export('14300000-0000-0000-0000-000000000001', 'excel', 12);
reset role;
select set_config('request.jwt.claims', '', true);

select is(
  (select count(*)::int from audit_log
    where organization_id = '14300000-0000-0000-0000-000000000001'
      and action = 'health.exported'
      and entity_type = 'organization'
      and entity_id = '14300000-0000-0000-0000-000000000001'
      and actor_id = 'aaaa1430-0000-0000-0000-000000000001'
      and diff->>'kaynak' = 'excel'
      and diff->>'satir' = '12'),
  1, '1: kurucu excel cikti kaydi yazar (health.exported, entity organization, kaynak excel, satir 12)');

-- ════════════════════════════════════════════════════════════════════
-- (2) öğretmen, (3) veli, (4) muhasebe → yetkisiz: Y5-4b'de rol dışı üyeliklerle birlikte
-- kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (5)-(6) Girdi doğrulaması: kapalı kaynak listesi ve negatif olmayan satır sayısı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated; select pg_temp.g143_jwt('aaaa1430-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.log_health_export('14300000-0000-0000-0000-000000000001', 'pdf', 1)$$,
  'P0001', 'gecersiz_girdi', '5: kaynak pdf (listede yok) -> gecersiz_girdi');
select throws_ok(
  $$select public.log_health_export('14300000-0000-0000-0000-000000000001', 'excel', -1)$$,
  'P0001', 'gecersiz_girdi', '6: negatif satir sayisi -> gecersiz_girdi');
reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- (7)-(8) ACL: anon çağıramaz, authenticated çağırabilir (G40 üçlü revoke + açık grant).
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon', 'public.log_health_export(uuid,text,int)', 'execute'), false,
  '7: anon log_health_export EXECUTE edemez');
select is(has_function_privilege('authenticated', 'public.log_health_export(uuid,text,int)', 'execute'), true,
  '8: authenticated log_health_export EXECUTE edebilir');

select * from finish();
rollback;
