begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-3: 28→28 — öğretmenin altı "daralmış ama görür" iddiası (active_children, class_count, staff_count, today_present, today_absent, today_reports) yeni beklentiye çevrildi: öğretmen yalnız kendi üyeliğini görür · Y5-4: 28→28 — iki staff_count iddiası personel kaydı fikstürüyle yeniden kuruldu · Y5-4b: 28→17 — teacher T1'in on bir "daralmış sayı" iddiası T1 hesabının fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında; duman (r) bloğu öğretmen / veli / muhasebe için aynı view toplamını 0 kilitler)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A12: owner A. (Y5-4b: teacher T1 fikstürü çıktı.)
-- S1 (Org A12): C1 (present), C2 (absent) — ikisi de aktif.
--   + C3 (aktif ama soft-deleted) + C4 (status='left') — active_children'dan
--   düşmesi gereken satırlar (S1 içinde bile).
-- S2 (Org A12): C5 (aktif, present).
-- C1 için bugün rapor var (S2/C5 için YOK) → classes_without_report_today
--   owner'da S2'yi sayar (1).
-- Org B12: owner B — Org A12'yle HİÇBİR ilişkisi yok (cross-tenant);
--   kendi org'unda 1 aktif çocuk (C_B) — view'in org B için de çalıştığını
--   kanıtlamak için.
-- Aidat (v2): Org A12'de 3 overdue fatura (INV1,INV2 aktif + INV3 soft-deleted
--   → SAYILMAZ) + 1 paid + 1 pending (overdue DIŞI) → overdue_invoices=2.
--   INV6'ya 4 ödeme: bu ayın başı (150) + bu ayın 10. günü (50) → TOPLANIR;
--   önceki ayın SON günü (999) + sonraki ayın İLK günü (888) → ay sınırı
--   dışı, TOPLANMAZ → month_collected=200.00. Owner A görür.
-- Org C12: A10 devir kenar-düzeltmesi kilidi — S_del sınıfının TEK bugünkü
--   raporu soft-deleted bir çocuğa (Y) ait; aktif çocuk (X) hiç rapor almamış.
--   Düzeltmeden ÖNCE: classes_without_report_today'in not exists dalındaki
--   c3 join'i deleted_at/status filtresizdi → Y'nin "hayalet" raporu S_del'i
--   raporlu SAYIP düşürürdü (yanlış). Düzeltmeden SONRA c3.deleted_at is null
--   and c3.status='active' filtresiyle bu rapor geçersiz → S_del yine
--   raporsuz SAYILIR.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa12-0000-0000-0000-000000000001','authenticated','authenticated','owner-a12@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb12-0000-0000-0000-000000000001','authenticated','authenticated','owner-b12@test.local', now());

insert into organizations (id, name, slug) values
  ('12101010-1010-1010-1010-101010101011','Okul A12','okul-a12-test'),
  ('12101010-1010-1010-1010-101010101012','Okul B12','okul-b12-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('12101010-1010-1010-1010-101010101011','aaaaaa12-0000-0000-0000-000000000001','owner','active'),
  ('12101010-1010-1010-1010-101010101012','bbbbbb12-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('c1200000-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101011','S1','2026-2027'),
  ('c1200000-0000-0000-0000-000000000002','12101010-1010-1010-1010-101010101011','S2','2026-2027'),
  ('c1200000-0000-0000-0000-000000000003','12101010-1010-1010-1010-101010101012','SB','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c4200000-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101011','c1200000-0000-0000-0000-000000000001','Cocuk','Bir','2022-01-01','active'),
  ('c4200000-0000-0000-0000-000000000002','12101010-1010-1010-1010-101010101011','c1200000-0000-0000-0000-000000000001','Cocuk','Iki','2022-02-01','active'),
  ('c4200000-0000-0000-0000-000000000003','12101010-1010-1010-1010-101010101011','c1200000-0000-0000-0000-000000000001','Cocuk','Silinmis','2022-03-01','active'),
  ('c4200000-0000-0000-0000-000000000004','12101010-1010-1010-1010-101010101011','c1200000-0000-0000-0000-000000000001','Cocuk','Ayrilmis','2022-05-01','left'),
  ('c4200000-0000-0000-0000-000000000005','12101010-1010-1010-1010-101010101011','c1200000-0000-0000-0000-000000000002','Cocuk','S2deki','2022-04-01','active');

update children set deleted_at = now() where id = 'c4200000-0000-0000-0000-000000000003';

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c42000b0-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101012','c1200000-0000-0000-0000-000000000003','Cocuk','OrgB','2022-01-01','active');

-- Yoklama: bugün (İstanbul günü — view'le AYNI ifade).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000001','c1200000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 'present', 'aaaaaa12-0000-0000-0000-000000000001'),
  ('12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000002','c1200000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 'absent', 'aaaaaa12-0000-0000-0000-000000000001'),
  ('12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000005','c1200000-0000-0000-0000-000000000002',
   (now() at time zone 'Europe/Istanbul')::date, 'present', 'aaaaaa12-0000-0000-0000-000000000001');

-- Günlük rapor: yalnız C1 (S1) için bugün var; C5 (S2) için YOK
-- (classes_without_report_today ayrımı için — doğrudan INSERT, postgres
-- rolüyle koşuyoruz, RLS'e takılmaz).
insert into daily_reports (organization_id, child_id, date, created_by) values
  ('12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000001',
   (now() at time zone 'Europe/Istanbul')::date, 'aaaaaa12-0000-0000-0000-000000000001');

-- Aidat (v2 kolonları): 2 aktif overdue + 1 soft-deleted overdue (SAYILMAZ) +
-- 1 paid + 1 pending (overdue dışı) + 1 partial (yalnız ödeme taşıyıcı).
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('f1200000-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000001',current_date - 10,1000.00,'overdue'),
  ('f1200000-0000-0000-0000-000000000002','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000002',current_date - 5,500.00,'overdue'),
  ('f1200000-0000-0000-0000-000000000003','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000005',current_date - 3,700.00,'overdue'),
  ('f1200000-0000-0000-0000-000000000004','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000001',current_date + 30,300.00,'paid'),
  ('f1200000-0000-0000-0000-000000000005','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000002',current_date + 30,200.00,'pending'),
  ('f1200000-0000-0000-0000-000000000006','12101010-1010-1010-1010-101010101011','c4200000-0000-0000-0000-000000000001',current_date + 30,1000.00,'partial');

-- INV3 SOFT-DELETED: overdue_invoices sayımından (deleted_at is null şartı) düşmeli.
update invoices set deleted_at = now() where id = 'f1200000-0000-0000-0000-000000000003';

-- Tahsilat: AY SINIRI testi (ay başı DAHİL, sonraki ay HARİÇ) — İstanbul-bugünün
-- ayıyla AYNI ifade (view'le birebir: date_trunc('month', İstanbul-bugün)).
insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by) values
  ('e1200000-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101011','f1200000-0000-0000-0000-000000000006',
   150.00, (date_trunc('month', (now() at time zone 'Europe/Istanbul')))::date, 'aaaaaa12-0000-0000-0000-000000000001'),
  ('e1200000-0000-0000-0000-000000000002','12101010-1010-1010-1010-101010101011','f1200000-0000-0000-0000-000000000006',
   50.00, (date_trunc('month', (now() at time zone 'Europe/Istanbul')) + interval '10 days')::date, 'aaaaaa12-0000-0000-0000-000000000001'),
  ('e1200000-0000-0000-0000-000000000003','12101010-1010-1010-1010-101010101011','f1200000-0000-0000-0000-000000000006',
   999.00, (date_trunc('month', (now() at time zone 'Europe/Istanbul')) - interval '1 day')::date, 'aaaaaa12-0000-0000-0000-000000000001'),
  ('e1200000-0000-0000-0000-000000000004','12101010-1010-1010-1010-101010101011','f1200000-0000-0000-0000-000000000006',
   888.00, (date_trunc('month', (now() at time zone 'Europe/Istanbul')) + interval '1 month')::date, 'aaaaaa12-0000-0000-0000-000000000001');

-- Personel kaydı (Y5-4, K-Y5-13 (a)): staff_count artık etkin staff_members satırı sayar.
-- Org A12 Merkez'de 2 etkin + 1 pasif (pasif SAYILMAZ) → owner A staff_count=2.
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('51200000-0000-0000-0000-000000000001','12101010-1010-1010-1010-101010101011','Personel Bir12','ogretmen','sabah', true,
     (select id from locations where organization_id='12101010-1010-1010-1010-101010101011' and name='Merkez')),
  ('51200000-0000-0000-0000-000000000002','12101010-1010-1010-1010-101010101011','Personel Iki12','asci','sabah', true,
     (select id from locations where organization_id='12101010-1010-1010-1010-101010101011' and name='Merkez')),
  ('51200000-0000-0000-0000-000000000003','12101010-1010-1010-1010-101010101011','Personel Pasif12','ogretmen','sabah', false,
     (select id from locations where organization_id='12101010-1010-1010-1010-101010101011' and name='Merkez'));

-- Org C12: A10 devir kenar-düzeltmesi kilidi (bkz. üstteki blok yorumu).
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','dddddd12-0000-0000-0000-000000000001','authenticated','authenticated','owner-c12@test.local', now());

insert into organizations (id, name, slug) values
  ('12101010-1010-1010-1010-101010101013','Okul C12','okul-c12-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('12101010-1010-1010-1010-101010101013','dddddd12-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('c1200000-0000-0000-0000-000000000004','12101010-1010-1010-1010-101010101013','S_del','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c4200000-0000-0000-0000-000000000006','12101010-1010-1010-1010-101010101013','c1200000-0000-0000-0000-000000000004','Cocuk','Aktif','2022-01-01','active'),
  ('c4200000-0000-0000-0000-000000000007','12101010-1010-1010-1010-101010101013','c1200000-0000-0000-0000-000000000004','Cocuk','SilinmisRaporlu','2022-01-01','active');

update children set deleted_at = now() where id = 'c4200000-0000-0000-0000-000000000007';

-- TEK bugünkü rapor S_del için: soft-deleted çocuk Y'ye ait (aktif çocuk X'in raporu YOK).
insert into daily_reports (organization_id, child_id, date, created_by) values
  ('12101010-1010-1010-1010-101010101013','c4200000-0000-0000-0000-000000000007',
   (now() at time zone 'Europe/Istanbul')::date, 'dddddd12-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- Yapı: view var + security_invoker=true reloption'u
-- ════════════════════════════════════════════════════════════════════
select has_view('public','v_dashboard_stats','v_dashboard_stats view olarak var');

select results_eq(
  $$select ('security_invoker=true' = any(reloptions)) from pg_class
    where relname = 'v_dashboard_stats' and relnamespace = 'public'::regnamespace$$,
  array[true],
  'v_dashboard_stats security_invoker=true reloption''uyla oluşturulmuş');

-- ════════════════════════════════════════════════════════════════════
-- Owner A: org-geneli sayılar (RLS daralmaz — owner/admin bypass)
-- Beklenen: active_children=3 (C1,C2,C5; C3 silinmiş+C4 status=left düşer),
--   class_count=2, staff_count=2 (Y5-4: etkin personel kaydı), today_present=2 (C1+C5), today_absent=1 (C2),
--   today_late=0, today_excused=0, today_reports=1 (yalnız C1),
--   classes_without_report_today=1 (yalnız S2 — S1'in raporu var).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa12-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select active_children::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[3], 'owner A: active_children = 3 (C1,C2,C5)');
select results_eq(
  $$select class_count::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[2], 'owner A: class_count = 2 (S1,S2)');
select results_eq(
  $$select staff_count::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[2], 'owner A: staff_count = 2 (Y5-4: etkin personel kaydı 2; pasif kayıt SAYILMAZ)');
select results_eq(
  $$select today_present::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[2], 'owner A: today_present = 2 (C1 S1 + C5 S2)');
select results_eq(
  $$select today_absent::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[1], 'owner A: today_absent = 1 (C2)');
select results_eq(
  $$select today_late::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[0], 'owner A: today_late = 0');
select results_eq(
  $$select today_excused::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[0], 'owner A: today_excused = 0');
select results_eq(
  $$select today_reports::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[1], 'owner A: today_reports = 1 (yalnız C1)');
select results_eq(
  $$select classes_without_report_today::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[1], 'owner A: classes_without_report_today = 1 (S2''nin raporu yok)');
select results_eq(
  $$select overdue_invoices::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[2], 'owner A: overdue_invoices = 2 (INV1+INV2 aktif; INV3 soft-deleted SAYILMAZ)');
select is(
  (select month_collected from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'),
  200.00::numeric(12,2),
  'owner A: month_collected = 200.00 (150+50 bu ay; 999 önceki ay sonu + 888 sonraki ay başı ay sınırı dışı hariç)');

-- ════════════════════════════════════════════════════════════════════
-- Cross-tenant: org B12 üyesi org A12'nin satırını GÖREMEZ; kendi
-- org'unun satırını görür (view org B için de çalışır — sanity).
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"bbbbbb12-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select count(*)::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101011'$$,
  array[0], 'org B12 üyesi: org A12''nin satırını GÖREMEZ');
select results_eq(
  $$select active_children::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101012'$$,
  array[1], 'org B12 üyesi: kendi org''unun satırını görür (active_children=1)');

-- ════════════════════════════════════════════════════════════════════
-- A10 devir kenar-düzeltmesi kilidi: Org C12 owner (bkz. Kurulum yorumu).
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"dddddd12-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select classes_without_report_today::int from public.v_dashboard_stats
    where organization_id = '12101010-1010-1010-1010-101010101013'$$,
  array[1], 'owner C: classes_without_report_today = 1 (S_del''in TEK raporu soft-deleted çocuğa ait → SAYILMAZ, A10 düzeltme kilidi)');

reset role;

-- ════════════════════════════════════════════════════════════════════
-- anon: SELECT yok (yalnız authenticated/service_role'e grant edildi).
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select * from public.v_dashboard_stats$$,
  '42501',
  'permission denied for view v_dashboard_stats',
  'anon: v_dashboard_stats''a SELECT edemez');
reset role;

select * from finish();
rollback;
