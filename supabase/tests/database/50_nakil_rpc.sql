begin;
create extension if not exists pgtap with schema extensions;
select plan(20); -- Y5-3b: 22→22 — (19)-(22) class_teachers iddiaları user_id yerine staff_member_id ile yeniden kuruldu; (20) ve (21) lokasyon dalı yerine kalan politika dallarını sınar · Y5-4: 22→21 — user_locations fikstürü kalktı; (1)/(2) olumluya, (17) yokluk iddiasına çevrildi, (18) silindi · Y5-4b: 21→20 — rol dışı üyelik süpürmesi: teacher50 hesabı ve üyeliği ile onunla koşan (3) silindi

-- G20 Faz 3c — transfer_child nakil RPC'si + class_teachers atamasında
-- lokasyon iş kuralı. Kaynak: G20 Faz 3c görev kartı (Opus). İskelet:
-- 49_lokasyon_yetki.sql (RPC çağrı + throws_ok kalıbı) + 46_lokasyon_
-- izolasyon.sql (çok-lokasyonlu kurulum).
--
-- UUID kalıbı (dosya numarası önek — 45-49 AYNEN): kullanıcılar aaaaaa50…
-- dddddd50 ve ffffff50 (Y5-4b: teacher50 eeeeee50 kalktı), org A50 46101010→50101010-…-101011, org B50 (çapraz-kiracı
-- hedef testi) …-101012, lokasyonlar 50201010-…-0001/2/3 (L3 PASİF).
--
-- Düzeltme turu 1 (Opus D1/D2): `user_can_access_location`'a (Y5-4'te silindi) çağıran kapısı
-- eklendi (bkz. migration'daki B1 yorumu) — bu kapıyı kanıtlamak için org
-- B50'nin owner'ı ffffff50 eklendi (A50'ye ÜYE DEĞİL).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). Org A50 ÜÇ lokasyonlu (L3 pasif).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa50-0000-0000-0000-000000000001','authenticated','authenticated','owner-a50@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb50-0000-0000-0000-000000000001','authenticated','authenticated','admin-both-a50@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc50-0000-0000-0000-000000000001','authenticated','authenticated','admin-src-a50@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd50-0000-0000-0000-000000000001','authenticated','authenticated','admin-dst-a50@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffffff50-0000-0000-0000-000000000001','authenticated','authenticated','owner-b50@test.local', now());

insert into organizations (id, name, slug) values
  ('50101010-1010-1010-1010-101010101011','Okul A50','okul-a50-test'),
  ('50101010-1010-1010-1010-101010101012','Okul B50','okul-b50-test');

delete from locations where organization_id in ('50101010-1010-1010-1010-101010101011','50101010-1010-1010-1010-101010101012');
insert into locations (id, organization_id, name, is_active) values
  ('50201010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','Kampus 1 A50', true),
  ('50201010-0000-0000-0000-000000000002','50101010-1010-1010-1010-101010101011','Kampus 2 A50', true),
  ('50201010-0000-0000-0000-000000000003','50101010-1010-1010-1010-101010101011','Kampus 3 A50 (pasif)', false),
  ('50201010-0000-0000-0000-0000000000b1','50101010-1010-1010-1010-101010101012','Lokasyon B50', true);

insert into organization_members (organization_id, user_id, role, status) values
  ('50101010-1010-1010-1010-101010101011','aaaaaa50-0000-0000-0000-000000000001','owner','active'),
  ('50101010-1010-1010-1010-101010101011','bbbbbb50-0000-0000-0000-000000000001','admin','active'),
  ('50101010-1010-1010-1010-101010101011','cccccc50-0000-0000-0000-000000000001','admin','active'),
  ('50101010-1010-1010-1010-101010101011','dddddd50-0000-0000-0000-000000000001','admin','active'),
  ('50101010-1010-1010-1010-101010101012','ffffff50-0000-0000-0000-000000000001','owner','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). Üç admin (adminBoth /
-- adminSrc / adminDst) okulun bütün kampüslerini görür. Y5-4b: teacher50
-- kalktı.

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('50301010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','Sinif L1 A50','2026-2027','50201010-0000-0000-0000-000000000001'),
  ('50301010-0000-0000-0000-000000000002','50101010-1010-1010-1010-101010101011','Sinif L2 A50','2026-2027','50201010-0000-0000-0000-000000000002');

insert into service_routes (id, organization_id, name, active, location_id) values
  ('50341010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','Servis L1 A50', true,'50201010-0000-0000-0000-000000000001');

-- Çocuklar: A(negatif testler, tekrar kullanılır) · B(adminBoth pozitif +
-- etki/geçmiş/idempotency/gelecek) · C(owner pozitif) · D(pasif hedef) ·
-- E(çapraz-kiracı hedef).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id, service_route_id) values
  ('50311010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','Cocuk','A_A50','2021-01-01','50201010-0000-0000-0000-000000000001', null),
  ('50311010-0000-0000-0000-000000000002','50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','Cocuk','B_A50','2021-01-01','50201010-0000-0000-0000-000000000001','50341010-0000-0000-0000-000000000001'),
  ('50311010-0000-0000-0000-000000000003','50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','Cocuk','C_A50','2021-01-01','50201010-0000-0000-0000-000000000001', null),
  ('50311010-0000-0000-0000-000000000004','50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','Cocuk','D_A50','2021-01-01','50201010-0000-0000-0000-000000000001', null),
  ('50311010-0000-0000-0000-000000000005','50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','Cocuk','E_A50','2021-01-01','50201010-0000-0000-0000-000000000001', null);

-- Geçmiş kanıtı — child_B'nin L1'de attendance + invoice satırı.
insert into attendance (id, organization_id, child_id, class_id, date, status, recorded_by, location_id) values
  ('50351010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','50311010-0000-0000-0000-000000000002','50301010-0000-0000-0000-000000000001','2026-09-01','present','aaaaaa50-0000-0000-0000-000000000001','50201010-0000-0000-0000-000000000001');
insert into invoices (id, organization_id, child_id, due_date, amount, location_id) values
  ('50361010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','50311010-0000-0000-0000-000000000002','2026-10-01',500.00,'50201010-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1-5) Yetki matrisi.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4: (1) ve (2) "admin atanmadığı kampüse erişemez" iddiaları olumluya
-- çevrildi (F7 c, olumlu yol, ayrı fikstür satırı): adminSrc çocuk A'yı
-- L1→L2, ardından adminDst L2→L1 taşır; çağrı çıplak `select` satırıdır,
-- iddia çocuğun kampüsünü ölçer. Çocuk A'yı yalnız (1)-(2) kullanır ((3)
-- Y5-4b'de kalktı); (15) yalnız çocuk B'nin audit satırını sayar.
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"cccccc50-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.transfer_child('50311010-0000-0000-0000-000000000001','50201010-0000-0000-0000-000000000002');
select results_eq(
  $$select location_id from children where id='50311010-0000-0000-0000-000000000001'$$,
  array['50201010-0000-0000-0000-000000000002'::uuid],
  'Y5-4 transfer_child: adminSrc cocuk A''yi L1''den L2''ye nakleder'); -- 1

select set_config('request.jwt.claims','{"sub":"dddddd50-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.transfer_child('50311010-0000-0000-0000-000000000001','50201010-0000-0000-0000-000000000001');
select results_eq(
  $$select location_id from children where id='50311010-0000-0000-0000-000000000001'$$,
  array['50201010-0000-0000-0000-000000000001'::uuid],
  'Y5-4 transfer_child: adminDst cocuk A''yi L2''den L1''e geri nakleder'); -- 2

-- Y5-4b: (3) teacher50 rol kapısı olumsuzu silindi.

select set_config('request.jwt.claims','{"sub":"bbbbbb50-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000002','50201010-0000-0000-0000-000000000002')$$,
  'transfer_child: adminBoth (L1+L2) cocuk B''yi basariyla nakleder'); -- 4

select set_config('request.jwt.claims','{"sub":"aaaaaa50-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000003','50201010-0000-0000-0000-000000000002')$$,
  'transfer_child: owner50 cocuk C''yi basariyla nakleder'); -- 5

-- ════════════════════════════════════════════════════════════════════
-- (6-8) Girdi kapıları — owner50 bağlamında (erişim değil, girdi hatası).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000004','50201010-0000-0000-0000-000000000003')$$,
  'P0001','gecersiz_girdi','transfer_child: pasif L3''e nakil reddedilir'); -- 6

select throws_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000005','50201010-0000-0000-0000-0000000000b1')$$,
  'P0001','gecersiz_girdi','transfer_child: org B50''nin lokasyonuna nakil reddedilir (capraz-kiraci)'); -- 7

select throws_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000099','50201010-0000-0000-0000-000000000002')$$,
  'P0001','gecersiz_girdi','transfer_child: olmayan cocuk gecersiz_girdi ile reddedilir'); -- 8

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (9-11) Nakil etkisi — çocuk B (test 4'te L1→L2 taşındı).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select location_id from children where id='50311010-0000-0000-0000-000000000002'$$,
  array['50201010-0000-0000-0000-000000000002'::uuid],
  'nakil etkisi: children.location_id L2 oldu'); -- 9
select is_empty(
  $$select 1 from children where id='50311010-0000-0000-0000-000000000002' and class_id is not null$$,
  'nakil etkisi: class_id null''landi'); -- 10
select is_empty(
  $$select 1 from children where id='50311010-0000-0000-0000-000000000002' and service_route_id is not null$$,
  'nakil etkisi: service_route_id null''landi (D1 onayli)'); -- 11

-- ════════════════════════════════════════════════════════════════════
-- (12-13) Geçmiş dondurulur — çocuk B'nin ESKİ (L1 damgalı) kayıtları.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select location_id from attendance where id='50351010-0000-0000-0000-000000000001'$$,
  array['50201010-0000-0000-0000-000000000001'::uuid],
  'gecmis dondurulur: attendance satiri hala L1 damgali'); -- 12
select results_eq(
  $$select location_id from invoices where id='50361010-0000-0000-0000-000000000001'$$,
  array['50201010-0000-0000-0000-000000000001'::uuid],
  'gecmis dondurulur: invoice satiri hala L1 damgali'); -- 13

-- ════════════════════════════════════════════════════════════════════
-- (14-15) İdempotency — aynı hedefe (L2) ikinci çağrı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb50-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.transfer_child('50311010-0000-0000-0000-000000000002','50201010-0000-0000-0000-000000000002')$$,
  'transfer_child: ayni hedefe ikinci cagri no-op, basarili'); -- 14
reset role;

select results_eq(
  $$select count(*)::int from audit_log where action='child.transferred' and entity_id='50311010-0000-0000-0000-000000000002'$$,
  array[1],
  'idempotency: audit_log''da child.transferred TEK satir (idempotent tekrar audit yazmadi)'); -- 15

-- ════════════════════════════════════════════════════════════════════
-- (16) Gelecek damgası — nakilden SONRA çocuk B için açılan yeni bir
-- attendance satırı, location_id VERİLMEDEN, S2 trigger'ı ile L2 damgalı.
-- ════════════════════════════════════════════════════════════════════
insert into attendance (id, organization_id, child_id, class_id, date, status, recorded_by) values
  ('50351010-0000-0000-0000-000000000002','50101010-1010-1010-1010-101010101011','50311010-0000-0000-0000-000000000002','50301010-0000-0000-0000-000000000002','2026-10-01','present','aaaaaa50-0000-0000-0000-000000000001');
select results_eq(
  $$select location_id from attendance where id='50351010-0000-0000-0000-000000000002'$$,
  array['50201010-0000-0000-0000-000000000002'::uuid],
  'gelecek damgasi: nakil sonrasi yeni attendance satiri L2 ile damgalandi (S2 turetmesi)'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- (17-18) user_can_access_location çağıran kapısı (Düzeltme turu 1, D2).
-- Y5-4 (20261211100000): işlev düştü (yaşayan çağıranı yoktu). (17) yokluk
-- iddiasına çevrildi; (18) (meşru sorgu → true) silindi — karşılığı (17).
-- ════════════════════════════════════════════════════════════════════
select hasnt_function('public','user_can_access_location', array['uuid','uuid','uuid'],
  'Y5-4: user_can_access_location(uuid, uuid, uuid) islevi YOK'); -- 17

-- ════════════════════════════════════════════════════════════════════
-- (19-22) class_teachers ataması — actor owner50 (role_can class.manage geçer).
-- Y5-3b (20261210100000): class_teachers.user_id düştü; atama yalnız personel
-- kaydına (staff_member_id) bağlanır ve class_teachers_insert'in "atanan
-- kullanıcının lokasyon erişimi" dalı (user_can_access_location) kalktı. Dört
-- iddia personel kaydıyla yeniden kuruldu: (20) lokasyon reddi yerine kalan
-- olumsuz dalı (sınıf başka okulun → 42501), (21) lokasyon muafiyeti yerine
-- "personel başka kampüsün sınıfına da atanır" sınar.
-- ════════════════════════════════════════════════════════════════════
insert into staff_members (id, organization_id, name, role, default_shift, location_id) values
  ('50371010-0000-0000-0000-000000000001','50101010-1010-1010-1010-101010101011','Ogretmen L1 A50','ogretmen','sabah','50201010-0000-0000-0000-000000000001');
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('50301010-0000-0000-0000-0000000000b1','50101010-1010-1010-1010-101010101012','Sinif B50','2026-2027','50201010-0000-0000-0000-0000000000b1');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa50-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$insert into class_teachers (organization_id, class_id, staff_member_id, is_lead)
    values ('50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000001','50371010-0000-0000-0000-000000000001', true)$$,
  'class_teachers: owner50 L1 personelini L1 sinifina atar (Y5-3b: staff_member_id)'); -- 19

select throws_ok(
  $$insert into class_teachers (organization_id, class_id, staff_member_id, is_lead)
    values ('50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-0000000000b1','50371010-0000-0000-0000-000000000001', false)$$,
  '42501','new row violates row-level security policy for table "class_teachers"',
  'class_teachers: owner50 personeli BASKA okulun (B50) sinifina ATAYAMAZ (Y5-3b)'); -- 20

select lives_ok(
  $$insert into class_teachers (organization_id, class_id, staff_member_id, is_lead)
    values ('50101010-1010-1010-1010-101010101011','50301010-0000-0000-0000-000000000002','50371010-0000-0000-0000-000000000001', false)$$,
  'class_teachers: L1 personeli L2 sinifina da atanir — hesap tabanli lokasyon kurali kalkti (Y5-3b)'); -- 21

select lives_ok(
  $$delete from class_teachers where organization_id='50101010-1010-1010-1010-101010101011'
      and class_id='50301010-0000-0000-0000-000000000001' and staff_member_id='50371010-0000-0000-0000-000000000001'$$,
  'class_teachers: atama silme her durumda serbest'); -- 22

reset role;

select * from finish();
rollback;
