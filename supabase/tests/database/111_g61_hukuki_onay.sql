-- G61 Dalga A Görev A4 — 111_g61_hukuki_onay.sql. Spec §2.4-§2.5:
-- user_legal_acceptances tablosu + genişleyen handle_new_user tetikleyicisi.
-- Kaynak: docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md §2.4-§2.5;
-- docs/superpowers/plans/2026-09-16-g61-giris-deneyimi.md "Dalga A / A4".
--
-- Kalıp: fikstür `insert into auth.users (…, raw_user_meta_data)` 74_g26_erisim_logu.sql Kurulum bölümü;
-- JWT bağlamı + rol geçişi 62_uyari_sema.sql Bölüm E;
-- `has_index(...)` KULLANILMAZ — bu dosyada indeks assert'i YOK. ID öneki '63'.
--
-- Fikstür kimlikleri (auth.users, postgres rolü — RLS bypass):
--   A63 (aaaaaa63-…0001) — tam meta veri, kanal=register (pozitif temel).
--   B63 (bbbbbb63-…0001) — tam meta veri, kanal=invite (izolasyon negatifi).
--   C63 (cccccc63-…0001) — meta verisiz (hesap yine açılır, onay YOK).
--   D63 (dddddd63-…0001) — platform_aydinlatma sürümü bozuk ('1.0'), kanal=register
--     (o tür ATLANIR, kullanim_kosullari yazılır — dalların BAĞIMSIZ atlandığının kanıtı).
--   E63 (eeeeee63-…0001) — kanal YOK (ikisi de ATLANIR).
--
-- Negatiflerin (13-16) pozitif eşi #11'dir (K4 sahte-yeşil kuralı); her negatif
-- rol geçişinden sonra `reset role`.
--
-- ⚠ throws_ok(sql, errcode, description) 3-ARGÜMANLI YOKTUR — yerel pgTAP
-- kaynağı doğrulandı: 2. argüman 5 bayt uzunluğundaysa `throws_ok(sql, code,
-- $3, NULL)` çağrılır, yani 3. argüman MESAJ (errmsg) olarak yorumlanır,
-- açıklama DEĞİL (SQLERRM = errmsg eşleşmesi arar, 42501/23505 mesaj metni
-- sabit olmadığından yanlışlıkla kırmızı döner). Bu yüzden 4-argümanlı
-- `throws_ok(sql, errcode, null, description)` kullanılır — 06_invite_accept.sql (Y5-1'de silindi) /
-- 104_g57_sql_borc_b.sql / 22_consents.sql kalıbı AYNEN.

begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass) — auth.users INSERT, handle_new_user
-- tetikleyicisini her satır için AFTER INSERT tetikler.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa63-0000-0000-0000-000000000001','authenticated','authenticated','a63@test.local',
   '{"full_name":"A63","legal_aydinlatma_surum":"v0.1-2026-09","legal_kosullar_surum":"v0.1-2026-09","legal_kanal":"register"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb63-0000-0000-0000-000000000001','authenticated','authenticated','b63@test.local',
   '{"full_name":"B63","legal_aydinlatma_surum":"v0.1-2026-09","legal_kosullar_surum":"v0.1-2026-09","legal_kanal":"invite"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','cccccc63-0000-0000-0000-000000000001','authenticated','authenticated','c63@test.local',
   '{"full_name":"C63"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','dddddd63-0000-0000-0000-000000000001','authenticated','authenticated','d63@test.local',
   '{"full_name":"D63","legal_aydinlatma_surum":"1.0","legal_kosullar_surum":"v0.1-2026-09","legal_kanal":"register"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee63-0000-0000-0000-000000000001','authenticated','authenticated','e63@test.local',
   '{"full_name":"E63","legal_aydinlatma_surum":"v0.1-2026-09","legal_kosullar_surum":"v0.1-2026-09"}'::jsonb, now());

-- ════════════════════════════════════════════════════════════════════
-- A63 — tam meta veri, kanal=register (1-4).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from profiles where id = 'aaaaaa63-0000-0000-0000-000000000001'),
  1, 'A63: profiles 1 satir (tetikleyici profil actı)'); -- 1

select is(
  (select coalesce(string_agg(metin_turu, ',' order by metin_turu), '(bos)')
     from user_legal_acceptances where user_id = 'aaaaaa63-0000-0000-0000-000000000001'),
  'kullanim_kosullari,platform_aydinlatma',
  'A63: onay tur kumesi TAM OLARAK {kullanim_kosullari, platform_aydinlatma}'); -- 2

select is(
  (select coalesce(array_agg(distinct kanal), array[]::text[])
     from user_legal_acceptances where user_id = 'aaaaaa63-0000-0000-0000-000000000001'),
  array['register']::text[],
  'A63: iki satirda da kanal=register'); -- 3

select is(
  (select bool_and(abs(extract(epoch from (now() - accepted_at))) < 5)
     from user_legal_acceptances where user_id = 'aaaaaa63-0000-0000-0000-000000000001'),
  true,
  'A63: accepted_at sunucu saati (now() - accepted_at < 5 sn)'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- B63 — tam meta veri, kanal=invite (5).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int || ':' || coalesce(string_agg(distinct kanal, ','), '(bos)')
     from user_legal_acceptances where user_id = 'bbbbbb63-0000-0000-0000-000000000001'),
  '2:invite',
  'B63: 2 satir, ikisi de kanal=invite'); -- 5

-- ════════════════════════════════════════════════════════════════════
-- C63 — meta verisiz (6-7).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from profiles where id = 'cccccc63-0000-0000-0000-000000000001'),
  1, 'C63: profiles 1 satir (meta verisiz hesap yine acildi)'); -- 6

select is(
  (select count(*)::int from user_legal_acceptances where user_id = 'cccccc63-0000-0000-0000-000000000001'),
  0, 'C63: onay 0 satir'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- D63 — bozuk ilk surum (8): dallar BAGIMSIZ atlanir.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*) filter (where metin_turu = 'kullanim_kosullari')::text || ':' ||
          count(*) filter (where metin_turu = 'platform_aydinlatma')::text
     from user_legal_acceptances where user_id = 'dddddd63-0000-0000-0000-000000000001'),
  '1:0',
  'D63: bozuk platform_aydinlatma surumu (1.0) o turu ATLAR; gecerli kullanim_kosullari YAZILIR'); -- 8

-- ════════════════════════════════════════════════════════════════════
-- E63 — kanal yok (9-10): ikisi de atlanir.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from profiles where id = 'eeeeee63-0000-0000-0000-000000000001'),
  1, 'E63: profiles 1 satir'); -- 9

select is(
  (select count(*)::int from user_legal_acceptances where user_id = 'eeeeee63-0000-0000-0000-000000000001'),
  0, 'E63: onay 0 satir (kanal eksik -> ikisi de atlandi)'); -- 10

-- ════════════════════════════════════════════════════════════════════
-- İzolasyon pozitif/negatif (11-12).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa63-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from user_legal_acceptances),
  2, 'izolasyon (pozitif): A63 (authenticated JWT) kendi 2 onay satirini gorur'); -- 11

select set_config('request.jwt.claims','{"sub":"bbbbbb63-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from user_legal_acceptances where user_id = 'aaaaaa63-0000-0000-0000-000000000001'),
  0, 'izolasyon (negatif): B63 (authenticated JWT) A63 satirlarini GOREMEZ'); -- 12

reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- authenticated: yazma yolu YOK — INSERT/UPDATE/DELETE hepsi 42501 (13-15).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa63-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- #13 DOĞRUDAN ACL'i ölçer (throws_ok/42501 DEĞİL — denetim bulgusu K4):
-- "grant yok" ile "grant var + RLS'te INSERT politikası yok" durumları AYNI
-- 42501 SQLSTATE'ini üretir (ikincisi "new row violates row-level security
-- policy" mesajıyla), bu yüzden throws_ok(...,'42501',...) mutasyona
-- DUYARSIZDI (grant açılsa bile yeşil kalıyordu). has_table_privilege
-- katalogdaki ACL'i doğrudan okur: INSERT grant sonradan açılırsa bu assert
-- KIRMIZI döner. RLS ayrı olarak #11/#12'de (pozitif/negatif izolasyon) ve
-- #16'da (anon) zaten ölçülüyor.
select is(
  has_table_privilege('authenticated', 'public.user_legal_acceptances', 'INSERT'),
  false,
  'authenticated: user_legal_acceptances INSERT ACL seviyesinde KAPALI (yazma grant yok)'); -- 13
reset role;
select set_config('request.jwt.claims','',true);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa63-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$update user_legal_acceptances set surum = 'v9.9-2099-01'
     where user_id = 'aaaaaa63-0000-0000-0000-000000000001'$q$,
  '42501', null,
  'authenticated: user_legal_acceptances UPDATE ACL seviyesinde KAPALI (yazma grant yok)'); -- 14
reset role;
select set_config('request.jwt.claims','',true);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa63-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$delete from user_legal_acceptances where user_id = 'aaaaaa63-0000-0000-0000-000000000001'$q$,
  '42501', null,
  'authenticated: user_legal_acceptances DELETE ACL seviyesinde KAPALI (yazma grant yok)'); -- 15
reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- anon: SELECT bile yok (16).
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select set_config('request.jwt.claims','',true);
select throws_ok(
  $q$select count(*) from user_legal_acceptances$q$,
  '42501', null,
  'anon: user_legal_acceptances SELECT ACL seviyesinde KAPALI (grant yok)'); -- 16
reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- Tekil kısıt (17) — postgres rolü (DEFINER tetikleyicinin yaptığını
-- doğrudan tekrarlamaya çalışırsa dahi unique constraint engeller.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $q$insert into user_legal_acceptances (user_id, metin_turu, surum, kanal)
     values ('aaaaaa63-0000-0000-0000-000000000001','platform_aydinlatma','v0.1-2026-09','register')$q$,
  '23505', null,
  'user_legal_acceptances_tekil: A63 icin ayni (metin_turu,surum) ikinci kez YAZILAMAZ'); -- 17

select * from finish();
rollback;
