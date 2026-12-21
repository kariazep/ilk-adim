-- G67-A/1 — 114_g67_organization_settings.sql. Spec §3.1; plan Dalga A.
-- Kalıp: 113_g66_sube_dagitimi.sql (fikstür + `pg_temp` JWT rol geçişi
-- yardımcısı + throws_ok 4 argümanlı; her negatifin pozitif eşi). UUID
-- öneki '1140' (113'ün '1130'uyla ÇAKIŞMAZ).
begin;
create extension if not exists pgtap with schema extensions;
select plan(18); -- Y5-4b: 20→18 — 8 (teacher yetkisiz) ve 20 (teacher olumlusu, F7: açık organization_settings_uye_select) ile teacher üyeliği kalktı · Y3-4a: 21→20 — mfa_aal2_kapisi varlık iddiası (#4) düştü: politika katmanı söküldü

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür — 2 okul: org1 (owner/admin; Y5-4b: teacher kalktı), org2 (yalnız owner)
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1140-0000-0000-0000-000000000001','authenticated','authenticated','o-114@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbb1140-0000-0000-0000-000000000001','authenticated','authenticated','a-114@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1140-0000-0000-0000-000000000001','authenticated','authenticated','o2-114@test.local', now());

insert into organizations (id, name, slug) values
  ('11400000-0000-0000-0000-000000000001','Okul 114','okul-114-1-test'),
  ('11400000-0000-0000-0000-000000000002','Okul 114B','okul-114-2-test');

insert into organization_members (organization_id, user_id, role) values
  ('11400000-0000-0000-0000-000000000001','aaaa1140-0000-0000-0000-000000000001','owner'),
  ('11400000-0000-0000-0000-000000000001','bbbb1140-0000-0000-0000-000000000001','admin'),
  ('11400000-0000-0000-0000-000000000002','dddd1140-0000-0000-0000-000000000001','owner');

-- Geçici JWT yardımcısı (yalnız bu transaction) — kalıp: 112_g64_import_children.sql.
create function pg_temp.g67_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- Katalog / RLS / trigger / grant bekçileri
-- ════════════════════════════════════════════════════════════════════

select has_table('public', 'organization_settings', '1: organization_settings tablosu var'); -- 1

select is(
  (select relrowsecurity from pg_class where oid = 'public.organization_settings'::regclass),
  true, '2: RLS acik'); -- 2

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'organization_settings'
      and policyname = 'organization_settings_uye_select'),
  1, '3: organization_settings_uye_select policy var'); -- 3

-- (4) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

select is(
  has_table_privilege('authenticated', 'public.organization_settings', 'select'),
  true, '5: authenticated select edebilir'); -- 5

select is(
  has_table_privilege('authenticated', 'public.organization_settings', 'insert'),
  false, '6: authenticated dogrudan insert edemez (yazma yalniz RPC)'); -- 6

select is(
  (select count(*)::int from pg_trigger
    where tgrelid = 'public.organization_settings'::regclass and tgname = 'set_updated_at'),
  1, '7: set_updated_at trigger kurulu'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- save_organization_settings — yetki + girdi doğrulaması
-- ════════════════════════════════════════════════════════════════════

-- 8) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g67_jwt('aaaa1140-0000-0000-0000-000000000001');

-- 9) '2026' (desen disi) -> gecersiz_girdi
select throws_ok($$select public.save_organization_settings(
  '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', '2026'))$$,
  'P0001', 'gecersiz_girdi', '9: 2026 (desen disi) -> gecersiz_girdi'); -- 9

-- 10) '2026-2028' (ardisik degil) -> gecersiz_girdi
select throws_ok($$select public.save_organization_settings(
  '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', '2026-2028'))$$,
  'P0001', 'gecersiz_girdi', '10: 2026-2028 (ardisik degil) -> gecersiz_girdi'); -- 10

-- 11) 'abcd-efgh' -> gecersiz_girdi
select throws_ok($$select public.save_organization_settings(
  '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', 'abcd-efgh'))$$,
  'P0001', 'gecersiz_girdi', '11: abcd-efgh -> gecersiz_girdi'); -- 11

-- ════════════════════════════════════════════════════════════════════
-- save_organization_settings — insert + upsert + audit
-- ════════════════════════════════════════════════════════════════════

-- 12) owner ilk kayit -> donus {'current_academic_year':'2026-2027'}
select is((
  select r->>'current_academic_year'
  from public.save_organization_settings(
    '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', '2026-2027')) r),
  '2026-2027', '12: owner ilk kayit -> donus 2026-2027'); -- 12

-- 13) satir sayisi 1 ve deger 2026-2027 (AYRI statement — 113'un MVCC dersi)
select is((
  select count(*)::text || ':' || string_agg(current_academic_year, ',')
  from organization_settings where organization_id = '11400000-0000-0000-0000-000000000001'),
  '1:2026-2027', '13: ilk kayit -> satir sayisi 1, deger 2026-2027'); -- 13

-- 14) audit: ilk cagrinin satiri (eski null, yeni 2026-2027)
select is((
  select (diff->>'current_academic_year_eski' is null)::text || ':' || (diff->>'current_academic_year_yeni')
  from audit_log
  where action = 'org.settings_updated' and entity_id = '11400000-0000-0000-0000-000000000001'
  order by id asc limit 1),
  'true:2026-2027', '14: audit ilk cagri diff (eski null, yeni 2026-2027)'); -- 14

-- 15) ayni owner ikinci kez 2027-2028 yazar -> donus 2027-2028
select is((
  select r->>'current_academic_year'
  from public.save_organization_settings(
    '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', '2027-2028')) r),
  '2027-2028', '15: owner ikinci kayit -> donus 2027-2028'); -- 15

-- 16) upsert kaniti: satir sayisi HALA 1, deger guncel 2027-2028
select is((
  select count(*)::text || ':' || string_agg(current_academic_year, ',')
  from organization_settings where organization_id = '11400000-0000-0000-0000-000000000001'),
  '1:2027-2028', '16: ikinci kayit (upsert) -> satir sayisi hala 1, deger 2027-2028'); -- 16

-- 17) audit: ikinci cagrinin diff'i (eski 2026-2027, yeni 2027-2028)
select is((
  select (diff->>'current_academic_year_eski') || ':' || (diff->>'current_academic_year_yeni')
  from audit_log
  where action = 'org.settings_updated' and entity_id = '11400000-0000-0000-0000-000000000001'
  order by id desc limit 1),
  '2026-2027:2027-2028', '17: audit ikinci cagri diff (eski 2026-2027, yeni 2027-2028)'); -- 17
reset role;

-- 18) admin de yazabilir (pozitif es; 8'in teacher reddi Y5-4b'de kalktı)
set local role authenticated; select pg_temp.g67_jwt('bbbb1140-0000-0000-0000-000000000001');
select lives_ok($$select public.save_organization_settings(
  '11400000-0000-0000-0000-000000000001', jsonb_build_object('current_academic_year', '2028-2029'))$$,
  '18: admin save_organization_settings -> lives_ok'); -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- İzolasyon (RLS select) + yazma yalniz RPC (RLS insert reddi)
-- ════════════════════════════════════════════════════════════════════

-- 19) org2 sahibi org1 satirini GOREMEZ
set local role authenticated; select pg_temp.g67_jwt('dddd1140-0000-0000-0000-000000000001');
select is((
  select count(*)::int from organization_settings
  where organization_id = '11400000-0000-0000-0000-000000000001'),
  0, '19: org2 sahibi org1 satirini goremez (izolasyon)'); -- 19
reset role;

-- 20) org1 ogretmeni org1 satirini GORUR: Y5-4b'de teacher üyeliğiyle birlikte
--     kalktı (açık organization_settings_uye_select politikasının rol dışı
--     olumlusu; 147 duman dosyası (r) bloğu politikayı listeler). 19'un pozitif
--     eşi 13 / 16: kurucu org1 satırını RLS altında okur.

-- 21) owner dogrudan insert -> tablo yetkisi reddi (42501, yazma yalniz
--     RPC). Insert grant HIC verilmedigi icin tablo-seviyesi yetki denetimi
--     RLS'den ONCE devreye girer ("permission denied", "new row violates
--     row-level security" DEGIL) — grant blogunun ("revoke all … from
--     authenticated") beklenen sonucu. org2'nin satirsiz id'si kullanilir
--     (org1'e insert PK cakismasiyla karisirdi).
set local role authenticated; select pg_temp.g67_jwt('aaaa1140-0000-0000-0000-000000000001');
select throws_ok($$insert into organization_settings (organization_id, current_academic_year)
  values ('11400000-0000-0000-0000-000000000002', '2026-2027')$$,
  '42501', 'permission denied for table organization_settings',
  '21: owner dogrudan insert -> 42501 (yazma yalniz RPC)'); -- 21
reset role;

select * from finish();
rollback;
