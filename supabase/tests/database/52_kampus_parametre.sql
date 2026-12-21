begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-4: 17→17 — user_locations fikstürü kalktı; (8), (13), (16) "admin-L1-52 L2'yi göremez / yetkisiz" iddiaları olumluya çevrildi

-- G20 Faz 5 (Blok B) — v_dashboard_stats_by_location (yeni, katmalı görünüm)
-- + get_finance_summary/get_org_health_roster'ın opsiyonel p_location
-- parametresi. Kaynak: G20 Faz 5 görev kartı (Opus) Blok B; K1-K4 kararları
-- Fable onaylı (kurye commit 1d7a89f). İskelet: 48_lokasyon_okuma.sql (iki-
-- lokasyon kurulumu + get_finance_summary fikstürü) — UUID öneki BURADA 52.
--
-- Kurulum: Org A52 İKİ lokasyonlu (L1/L2). owner52 ve admin-L1-52 →
-- current_location_ids TÜMÜ (L1+L2). admin-L1-52'nin "YALNIZ L1" ataması
-- (user_locations) Y5-4'te tabloyla kalktı; adı o döneminden kalır.
-- L1: 1 aktif çocuk (present bugün) · L2: 1 aktif çocuk (absent bugün).
-- get_finance_summary fikstürü 48_lokasyon_okuma.sql İLE AYNI gelir/gider
-- oranı: L1 gelir=500/gider=100/fatura=1000(status='paid') ·
-- L2 gelir=300/gider=200/fatura=1000(status='pending', varsayılan).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa52-0000-0000-0000-000000000001','authenticated','authenticated','owner-a52@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb52-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-52@test.local', now());

insert into organizations (id, name, slug) values
  ('52101010-1010-1010-1010-101010101011','Okul A52','okul-a52-test');

delete from locations where organization_id = '52101010-1010-1010-1010-101010101011';
insert into locations (id, organization_id, name) values
  ('52201010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','Kampus 1 A52'),
  ('52201010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','Kampus 2 A52');

insert into organization_members (organization_id, user_id, role, status) values
  ('52101010-1010-1010-1010-101010101011','aaaaaa52-0000-0000-0000-000000000001','owner','active'),
  ('52101010-1010-1010-1010-101010101011','bbbbbb52-0000-0000-0000-000000000001','admin','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). admin-L1-52 de owner52
-- gibi okulun bütün kampüslerini görür; (8), (13), (16) olumluya çevrildi.

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('52301010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','Sinif L1 A52','2026-2027','52201010-0000-0000-0000-000000000001'),
  ('52301010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','Sinif L2 A52','2026-2027','52201010-0000-0000-0000-000000000002');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('52311010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','52301010-0000-0000-0000-000000000001','Cocuk','L1A52','2021-01-01','52201010-0000-0000-0000-000000000001'),
  ('52311010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','52301010-0000-0000-0000-000000000002','Cocuk','L2A52','2021-01-01','52201010-0000-0000-0000-000000000002');

-- Bugünkü yoklama: L1 present, L2 absent (v_dashboard_stats_by_location
-- kırılımını kanıtlamak için).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by, location_id) values
  ('52101010-1010-1010-1010-101010101011','52311010-0000-0000-0000-000000000001','52301010-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 'present', 'aaaaaa52-0000-0000-0000-000000000001','52201010-0000-0000-0000-000000000001'),
  ('52101010-1010-1010-1010-101010101011','52311010-0000-0000-0000-000000000002','52301010-0000-0000-0000-000000000002',
   (now() at time zone 'Europe/Istanbul')::date, 'absent', 'aaaaaa52-0000-0000-0000-000000000001','52201010-0000-0000-0000-000000000002');

-- get_finance_summary fikstürü: L1 gelir=500/gider=100 · L2 gelir=300/gider=200
-- (48_lokasyon_okuma.sql İLE AYNI oran, kaynak yorumu AYNEN). tahsilat_orani
-- İNVOICE STATUS'üne bakar (ödeme TUTARINA değil — TASARIM KARARI 8, RPC
-- yorumu AYNEN "kısmi ödemeli fatura TAM sayılır"): L1 status='paid' (tam
-- sayılır) → tahsilat_orani=100 · L2 varsayılan 'pending' (SAYILMAZ) → 0.
insert into invoices (id, organization_id, child_id, due_date, amount, location_id, status) values
  ('52341010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','52311010-0000-0000-0000-000000000001','2026-06-01',1000.00,'52201010-0000-0000-0000-000000000001','paid'),
  ('52341010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','52311010-0000-0000-0000-000000000002','2026-06-01',1000.00,'52201010-0000-0000-0000-000000000002','pending');
insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by, location_id) values
  ('52351010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','52341010-0000-0000-0000-000000000001',500.00,'2026-06-01','aaaaaa52-0000-0000-0000-000000000001','52201010-0000-0000-0000-000000000001'),
  ('52351010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','52341010-0000-0000-0000-000000000002',300.00,'2026-06-01','aaaaaa52-0000-0000-0000-000000000001','52201010-0000-0000-0000-000000000002');
insert into expenses (id, organization_id, description, amount, category, expense_date, location_id) values
  ('52361010-0000-0000-0000-000000000001','52101010-1010-1010-1010-101010101011','Gider L1',100.00,'diger','2026-06-01','52201010-0000-0000-0000-000000000001'),
  ('52361010-0000-0000-0000-000000000002','52101010-1010-1010-1010-101010101011','Gider L2',200.00,'diger','2026-06-01','52201010-0000-0000-0000-000000000002');

-- ════════════════════════════════════════════════════════════════════
-- 1. v_dashboard_stats_by_location — yapı: view var + security_invoker.
-- ════════════════════════════════════════════════════════════════════
select has_view('public','v_dashboard_stats_by_location','v_dashboard_stats_by_location view olarak var'); -- 1

select results_eq(
  $$select ('security_invoker=true' = any(reloptions)) from pg_class
    where relname = 'v_dashboard_stats_by_location' and relnamespace = 'public'::regnamespace$$,
  array[true],
  'v_dashboard_stats_by_location security_invoker=true reloption''uyla oluşturulmuş'); -- 2

-- ════════════════════════════════════════════════════════════════════
-- 2. v_dashboard_stats_by_location — owner52: L1/L2 satırları AYRI AYRI
-- doğru (active_children + bugünkü yoklama kırılımı).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa52-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select active_children::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000001'$$,
  array[1], 'owner52: L1 active_children = 1'); -- 3
select results_eq(
  $$select active_children::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000002'$$,
  array[1], 'owner52: L2 active_children = 1'); -- 4
select results_eq(
  $$select today_present::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000001'$$,
  array[1], 'owner52: L1 today_present = 1 (kendi çocuğu present)'); -- 5
select results_eq(
  $$select today_absent::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000002'$$,
  array[1], 'owner52: L2 today_absent = 1 (kendi çocuğu absent)'); -- 6
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 3. v_dashboard_stats_by_location — admin-L1-52 (yalnız L1'e atanmış):
-- L1 satırı TAM görünür; L2 satırı `locations_select` (org-geneli) ile
-- GÖRÜNÜR ama alt sorgular kendi RLS'inden geçtiğinden 0'a düşer
-- (fail-closed — 12_dashboard.sql'deki teacher daralması İLE AYNI ilke,
-- güvenlik açığı DEĞİL, DAVRANIŞTIR).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb52-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select active_children::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000001'$$,
  array[1], 'admin-L1-52: kendi kampüsünün (L1) satırı TAM görünür'); -- 7
select results_eq(
  $$select active_children::int from public.v_dashboard_stats_by_location
    where location_id = '52201010-0000-0000-0000-000000000002'$$,
  array[1], 'Y5-4 admin-L1-52: öbür kampüsün (L2) satırı da TAM görünür (active_children = 1)'); -- 8
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 4. get_finance_summary — p_location=null REGRESYON kanıtı: eski
-- (3-parametreli) davranışla BİREBİR AYNI konsolide sonuç (800).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa52-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_finance_summary('52101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31')->>'toplam_gelir')::numeric,
  800.00::numeric, 'get_finance_summary: p_location OMIT (3-arg çağrı) → REGRESYON, konsolide 800'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- 5. get_finance_summary — p_location=L1/L2 DAR süzgeç; tahsilat_orani
-- kampüs-bazlı doğru.
-- ════════════════════════════════════════════════════════════════════
select is(
  (public.get_finance_summary('52101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31','52201010-0000-0000-0000-000000000001')->>'toplam_gelir')::numeric,
  500.00::numeric, 'get_finance_summary: p_location=L1 → yalnız L1 geliri (500)'); -- 10
select is(
  (public.get_finance_summary('52101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31','52201010-0000-0000-0000-000000000002')->>'toplam_gelir')::numeric,
  300.00::numeric, 'get_finance_summary: p_location=L2 → yalnız L2 geliri (300)'); -- 11
select is(
  (public.get_finance_summary('52101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31','52201010-0000-0000-0000-000000000001')->>'tahsilat_orani')::numeric,
  100.00::numeric, 'get_finance_summary: p_location=L1 → tahsilat_orani = 100.00 (fatura status=''paid'', TAM sayılır)'); -- 12
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_finance_summary — admin-L1-52 erişemediği kampüsü (L2) İSTERSE
-- 4-argümanlı çağrı 'yetkisiz' fırlatır.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb52-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_finance_summary('52101010-1010-1010-1010-101010101011','2026-01-01','2026-12-31','52201010-0000-0000-0000-000000000002')->>'toplam_gelir')::numeric,
  300.00::numeric, 'Y5-4 get_finance_summary: admin-L1-52 öbür kampüs (L2) için 4-argümanlı çağrıda L2 gelirini görür (300)'); -- 13
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 7. get_org_health_roster — p_location=null REGRESYON (2, eski davranış) +
-- p_location=L1 DAR süzgeç (1) + admin-L1-52 erişemediği kampüs 'yetkisiz'.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa52-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('52101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_org_health_roster: p_location OMIT (2-arg çağrı) → REGRESYON, konsolide 2'); -- 14
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('52101010-1010-1010-1010-101010101011','52201010-0000-0000-0000-000000000001')$$,
  array[1], 'get_org_health_roster: p_location=L1 → yalnız L1 çocuğu (1)'); -- 15
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb52-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_org_health_roster('52101010-1010-1010-1010-101010101011','52201010-0000-0000-0000-000000000002')$$,
  array[1], 'Y5-4 get_org_health_roster: admin-L1-52 öbür kampüs (L2) için yalnız L2 çocuğunu görür (1)'); -- 16
reset role;

-- ════════════════════════════════════════════════════════════════════
-- 8. anon: v_dashboard_stats_by_location'a SELECT yok (yalnız
-- authenticated/service_role'e grant edildi — v_dashboard_stats'ın
-- 12_dashboard.sql'deki AYNI anon-red kilidi).
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select * from public.v_dashboard_stats_by_location$$,
  '42501',
  'permission denied for view v_dashboard_stats_by_location',
  'anon: v_dashboard_stats_by_location''a SELECT edemez'); -- 17
reset role;

select * from finish();
rollback;
