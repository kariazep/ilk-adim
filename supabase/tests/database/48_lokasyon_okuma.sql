begin;
create extension if not exists pgtap with schema extensions;
select plan(18); -- Y4-10: 23→20 — get_development_stats düştü, bölüm 3'ün üç iddiası (7–9) kalktı · Y5-2: 20→19 — veli48 sağlık özeti iddiası (23) kalktı (veli dalı düştü) · Y5-3: 19→19 — bölüm 1'in üç iddiası düşen accounting_children_list yerine aynı yöneticilerin children_select görünürlüğünü ölçer (beklenen 1 / 2 / 2 aynı) · Y5-4: 19→19 — user_locations fikstürü kalktı; admin48'in altı "yalnız L1" / "yetkisiz" iddiası (1, 4, 10, 13, 16, 19) "öbür kampüsü de görür" olumlusuna çevrildi (bölüm yorumlarındaki admin48 beklentileri Y5-4 öncesini anlatır) · Y5-4b: 19→18 — rol dışı üyelik süpürmesi: veli48 hesabı ve üyeliği ile onunla koşan K2 (22) silindi

-- G20 Faz 3b (Blok A) — 6 SECURITY DEFINER okuma RPC'sine lokasyon filtresi
-- (S5) + get_child_health_summary'nin K2 veli-kilidi kanıtı. Kaynak: G20
-- Faz 3b görev kartı (Opus) Blok A. İskelet: 46_lokasyon_izolasyon.sql
-- (iki-lokasyon kurulumu) + 44_muhasebe_rol.sql (Y5-4b'de kalktı) (RPC çağrı kalıbı).
--
-- UUID kalıbı (dosya numarası önek — 45/46/47 AYNEN): kullanıcılar aaaaaa48…
-- cccccc48 (Y5-4b: veli48 dddddd48 kalktı), org 48101010-…-101011,
-- lokasyonlar 48201010-…-0001/2.
--
-- Not: bu 6 RPC'nin HİÇBİRİ abonelik (subscriptions) kapısı TAŞIMIYOR
-- (salt-okunur, kota tüketmeyen agregalar/listeler — dosya başlığındaki
-- emsal notları AYNEN) — fikstürde subscriptions satırı BİLEREK YOK.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). Org A48 İKİ lokasyonlu: otomatik
-- "Merkez" SİLİNİR, L1/L2 kendisi kurulur.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa48-0000-0000-0000-000000000001','authenticated','authenticated','owner-a48@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb48-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-48@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc48-0000-0000-0000-000000000001','authenticated','authenticated','coklu-48@test.local', now());

insert into organizations (id, name, slug) values
  ('48101010-1010-1010-1010-101010101011','Okul A48','okul-a48-test');

delete from locations where organization_id = '48101010-1010-1010-1010-101010101011';
insert into locations (id, organization_id, name) values
  ('48201010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','Kampus 1 A48'),
  ('48201010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','Kampus 2 A48');

insert into organization_members (organization_id, user_id, role, status) values
  ('48101010-1010-1010-1010-101010101011','aaaaaa48-0000-0000-0000-000000000001','owner','active'),
  ('48101010-1010-1010-1010-101010101011','bbbbbb48-0000-0000-0000-000000000001','admin','active'),
  ('48101010-1010-1010-1010-101010101011','cccccc48-0000-0000-0000-000000000001','admin','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). admin48 ve coklu48
-- (ikisi de admin) okulun bütün kampüslerini görür. Y5-4b: veli48 kalktı.
-- admin48'in "yalnız L1" iddiaları (1, 4, 10, 13, 16) "iki kampüsü de görür"
-- olumlusuna, (19) yetkisiz iddiası olumluya çevrildi (F7 b / c).

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('48301010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','Sinif L1 A48','2026-2027','48201010-0000-0000-0000-000000000001'),
  ('48301010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','Sinif L2 A48','2026-2027','48201010-0000-0000-0000-000000000002');

-- get_org_route_child_counts fikstürü: tek rota, İKİ çocuk da ona bağlı —
-- admin48(L1) yalnız child_L1'i saymalı (1), owner/coklu ikisini de (2).
insert into service_routes (id, organization_id, name, location_id) values
  ('48331010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','Servis A48','48201010-0000-0000-0000-000000000001');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id, service_route_id) values
  ('48311010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','48301010-0000-0000-0000-000000000001','Cocuk','L1A48','2021-01-01','48201010-0000-0000-0000-000000000001','48331010-0000-0000-0000-000000000001'),
  ('48311010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','48301010-0000-0000-0000-000000000002','Cocuk','L2A48','2021-01-01','48201010-0000-0000-0000-000000000002','48331010-0000-0000-0000-000000000001');

insert into guardians (id, organization_id, full_name, phone) values
  ('48321010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','Veli A48','+905551110048');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000002','48321010-0000-0000-0000-000000000001','anne', true);

-- get_finance_summary fikstürü: L1 gelir=500/gider=100 · L2 gelir=300/gider=200.
insert into invoices (id, organization_id, child_id, due_date, amount, location_id) values
  ('48341010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000001','2026-06-01',1000.00,'48201010-0000-0000-0000-000000000001'),
  ('48341010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000002','2026-06-01',1000.00,'48201010-0000-0000-0000-000000000002');
insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by, location_id) values
  ('48351010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','48341010-0000-0000-0000-000000000001',500.00,'2026-06-01','aaaaaa48-0000-0000-0000-000000000001','48201010-0000-0000-0000-000000000001'),
  ('48351010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','48341010-0000-0000-0000-000000000002',300.00,'2026-06-01','aaaaaa48-0000-0000-0000-000000000001','48201010-0000-0000-0000-000000000002');
insert into expenses (id, organization_id, description, amount, category, expense_date, location_id) values
  ('48361010-0000-0000-0000-000000000001','48101010-1010-1010-1010-101010101011','Gider L1',100.00,'diger','2026-06-01','48201010-0000-0000-0000-000000000001'),
  ('48361010-0000-0000-0000-000000000002','48101010-1010-1010-1010-101010101011','Gider L2',200.00,'diger','2026-06-01','48201010-0000-0000-0000-000000000002');

-- ════════════════════════════════════════════════════════════════════
-- 1. Y5-3 (20261209100000): accounting_children_list DÜŞTÜ. Yöneticinin çocuk
-- listesini artık children_select RLS'i süzer (uygulamada hatırlatma listesinin çocuk
-- gömmesi); aynı kampüs iddiaları o yoldan ölçülür — (a) admin48 count=1(L1) ·
-- (b) owner48 count=2 · (c) coklu48 count=2.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from children where organization_id='48101010-1010-1010-1010-101010101011'$$,
  array[2], 'children (Y5-4): admin48 öbür kampüsün çocuğunu da görür (İKİ çocuk)'); -- 1

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from children where organization_id='48101010-1010-1010-1010-101010101011'$$,
  array[2], 'children (accounting_children_list yerine, Y5-3): owner48 İKİ çocuğu da görür'); -- 2

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from children where organization_id='48101010-1010-1010-1010-101010101011'$$,
  array[2], 'children (accounting_children_list yerine, Y5-3): coklu48(L1+L2) İKİ çocuğu da görür'); -- 3
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_finance_summary — (a) admin48 gelir=500 · (b) owner48 gelir=800 ·
-- (c) coklu48 gelir=800.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_finance_summary('48101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31')->>'toplam_gelir')::numeric,
  800.00::numeric, 'get_finance_summary (Y5-4): admin48 öbür kampüsün gelirini de görür (KONSOLİDE 800)'); -- 4

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_finance_summary('48101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31')->>'toplam_gelir')::numeric,
  800.00::numeric, 'get_finance_summary: owner48 KONSOLİDE gelirini görür (800)'); -- 5

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_finance_summary('48101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31')->>'toplam_gelir')::numeric,
  800.00::numeric, 'get_finance_summary: coklu48(L1+L2) KONSOLİDE gelirini görür (800)'); -- 6
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 4. get_org_health_roster — (a) admin48 count=1 · (b) owner48 count=2 ·
-- (c) coklu48 count=2.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_roster (Y5-4): admin48 öbür kampüsün çocuğunu da görür (İKİ çocuk)'); -- 10

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_roster: owner48 İKİ çocuğu da görür'); -- 11

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_roster: coklu48(L1+L2) İKİ çocuğu da görür'); -- 12
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 5. get_org_health_consent_status — (a) admin48 count=1 · (b) owner48
-- count=2 · (c) coklu48 count=2.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_consent_status('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_consent_status (Y5-4): admin48 öbür kampüsün çocuğunu da görür (İKİ çocuk)'); -- 13

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_consent_status('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_consent_status: owner48 İKİ çocuğu da görür'); -- 14

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_consent_status('48101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_consent_status: coklu48(L1+L2) İKİ çocuğu da görür'); -- 15
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_org_route_child_counts — tek rotaya İKİ çocuk bağlı: (a) admin48
-- yalnız 1 (L1 çocuğu) sayar · (b) owner48 2 sayar · (c) coklu48 2 sayar.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select cocuk_sayisi from public.get_org_route_child_counts('48101010-1010-1010-1010-101010101011')
     where route_id='48331010-0000-0000-0000-000000000001'$$,
  array[2], 'get_org_route_child_counts (Y5-4): admin48 öbür kampüsün çocuğunu da sayar (2)'); -- 16

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select cocuk_sayisi from public.get_org_route_child_counts('48101010-1010-1010-1010-101010101011')
     where route_id='48331010-0000-0000-0000-000000000001'$$,
  array[2], 'get_org_route_child_counts: owner48 İKİ çocuğu da sayar'); -- 17

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select cocuk_sayisi from public.get_org_route_child_counts('48101010-1010-1010-1010-101010101011')
     where route_id='48331010-0000-0000-0000-000000000001'$$,
  array[2], 'get_org_route_child_counts: coklu48(L1+L2) İKİ çocuğu da sayar'); -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 7. get_child_health_summary — sınır durumu child_L2 (staff dalı):
-- (a) admin48 → yetkisiz · (b) owner48 → başarılı · (c) coklu48 → başarılı.
-- Ek K2 (22) Y5-4b'de kalktı (guardian dalı kanıtı Y5-2'de dalla birlikte
-- kalkmıştı).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  public.get_child_health_summary('48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000002'),
  null::jsonb,
  'get_child_health_summary (Y5-4): admin48 öbür kampüsün (L2) çocuğu için özet döner'); -- 19

select set_config('request.jwt.claims','{"sub":"aaaaaa48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.get_child_health_summary('48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000002')$$,
  'get_child_health_summary: owner48 L2 çocuğu için başarılı'); -- 20

select set_config('request.jwt.claims','{"sub":"cccccc48-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.get_child_health_summary('48101010-1010-1010-1010-101010101011','48311010-0000-0000-0000-000000000002')$$,
  'get_child_health_summary: coklu48(L1+L2) L2 çocuğu için başarılı'); -- 21
reset role;

-- Y5-4b: K2 (22) "veli48'in current_location_ids'i BOŞ" iddiası veli48
-- üyeliğiyle birlikte silindi (karşılığı 147 duman dosyası (r) bloğu).
-- Y5-2: (23) "veli48 kendi L2 çocuğunun sağlık özetini görür" iddiası kalktı
-- (get_child_health_summary veli dalı düştü).

select * from finish();
rollback;
