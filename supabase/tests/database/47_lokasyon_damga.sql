begin;
create extension if not exists pgtap with schema extensions;
select plan(26); -- 30 → 28: import_teachers_to_staff (S3) iki iddiası (eski 29–30) Y4-7'de düşen işlevle çıktı · Y5-3: 28→28 — "teacher47 MEB etkinligini yine de GORUR" (27) "GOREMEZ"e çevrildi (events_select yönetici kapısına indi) · Y5-4: 28→28 — user_locations fikstürü kalktı; (15-21) "L2 → yetkisiz" iddiaları "başka okulun kampüsü → yetkisiz"e, (25) "admin L2 ödemesini kaydedemez" olumluya çevrildi · Y5-4b: 28→26 — rol dışı üyelik süpürmesi: teacher47 hesabı ve üyeliği, onunla koşan (27) ve (28) ile yalnız (28) için kurulan L1 okul etkinliği silindi

-- G20 Faz 3a — 10 SECURITY DEFINER RPC'sinin lokasyon damgası + damga
-- yetki kapısı + geriye uyumluluk (lokasyonsuz çağrı → S2 fill trigger'ı) +
-- MEB takviminin kurum-geneli görünürlüğü (S4). Kaynak: G20 Faz 3a görev
-- kartı (Opus). İskelet: 46_lokasyon_izolasyon.sql (iki-lokasyon kurulumu) +
-- 40_expenses.sql/18_kura_islem.sql/13_fee_rpc.sql (RPC çağrı + throws_ok
-- kalıbı + `create temporary table … as select rpc(...) as id` ile dönen
-- uuid'yi yakalama kalıbı, 13_fee_rpc.sql:80-88).
--
-- UUID kalıbı (dosya numarası önek — 45/46 AYNEN): kullanıcılar aaaaaa47,
-- bbbbbb47, dddddd47 (Y5-4b: teacher47 cccccc47 kalktı), org'lar
-- 47101010-…-101011/12, lokasyonlar 47201010-…-0001/2.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- Org A47 (İKİ lokasyon): otomatik "Merkez" SİLİNİR, L1/L2 kendisi kurulur.
-- Org B47 (TEK lokasyon): otomatik "Merkez" BIRAKILIR (geriye uyumluluk
-- testi — S2 fill trigger'ının hâlâ çalıştığının kanıtı).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa47-0000-0000-0000-000000000001','authenticated','authenticated','owner-a47@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb47-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-47@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd47-0000-0000-0000-000000000001','authenticated','authenticated','owner-b47@test.local', now());

insert into organizations (id, name, slug) values
  ('47101010-1010-1010-1010-101010101011','Okul A47','okul-a47-test'),
  ('47101010-1010-1010-1010-101010101012','Okul B47','okul-b47-test');

-- A47: otomatik Merkez silinir, kendi L1/L2'si kurulur.
delete from locations where organization_id = '47101010-1010-1010-1010-101010101011';
insert into locations (id, organization_id, name) values
  ('47201010-0000-0000-0000-000000000001','47101010-1010-1010-1010-101010101011','Kampus 1 A47'),
  ('47201010-0000-0000-0000-000000000002','47101010-1010-1010-1010-101010101011','Kampus 2 A47');

-- B47: otomatik Merkez'e DOKUNULMAZ (tek lokasyonlu okul senaryosu).

insert into organization_members (organization_id, user_id, role, status) values
  ('47101010-1010-1010-1010-101010101011','aaaaaa47-0000-0000-0000-000000000001','owner','active'),
  ('47101010-1010-1010-1010-101010101011','bbbbbb47-0000-0000-0000-000000000001','admin','active'),
  ('47101010-1010-1010-1010-101010101012','dddddd47-0000-0000-0000-000000000001','owner','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). admin47 okulun bütün
-- kampüslerini görür. (15-21) için B47'nin
-- otomatik Merkez'inin kimliği postgres rolünde saklanır (admin47 RLS'i
-- başka okulun kampüsünü göstermez).
select set_config('pgtap.b47_merkez',
  (select id::text from locations where organization_id='47101010-1010-1010-1010-101010101012' and name='Merkez'), false);

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('47301010-0000-0000-0000-000000000001','47101010-1010-1010-1010-101010101011','Sinif L1 A47','2026-2027','47201010-0000-0000-0000-000000000001'),
  ('47301010-0000-0000-0000-000000000002','47101010-1010-1010-1010-101010101011','Sinif L2 A47','2026-2027','47201010-0000-0000-0000-000000000002');


insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('47311010-0000-0000-0000-000000000001','47101010-1010-1010-1010-101010101011','47301010-0000-0000-0000-000000000001','Cocuk','L1A47','2021-01-01','47201010-0000-0000-0000-000000000001'),
  ('47311010-0000-0000-0000-000000000002','47101010-1010-1010-1010-101010101011','47301010-0000-0000-0000-000000000002','Cocuk','L2A47','2021-01-01','47201010-0000-0000-0000-000000000002');

-- fee_plans L2 + invoices L2 — record_payment türetme testi (madde 4).
insert into fee_plans (id, organization_id, name, amount, period, location_id) values
  ('47321010-0000-0000-0000-000000000001','47101010-1010-1010-1010-101010101011','Plan L2 A47',1000.00,'monthly','47201010-0000-0000-0000-000000000002');
insert into invoices (id, organization_id, child_id, fee_plan_id, due_date, amount, location_id) values
  ('47331010-0000-0000-0000-000000000001','47101010-1010-1010-1010-101010101011','47311010-0000-0000-0000-000000000002',
   '47321010-0000-0000-0000-000000000001','2026-10-01',1000.00,'47201010-0000-0000-0000-000000000002');

-- Y5-4b: yalnız (28) için kurulan L1 okul etkinliği fikstürü (47341010-…-0001)
-- iddiasıyla birlikte kalktı.

-- ════════════════════════════════════════════════════════════════════
-- (1-14) Açık damga — admin47 (yalnız L1) 7 RPC'ye L1 vererek çağırır:
-- pozitif (lives_ok) + satır kanıtı (location_id=L1) interleaved.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb47-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (açık damga L1) değişmedi.
-- G99: kalem eklendi (diger-gider; category diger ile aynı grup) — kalem kapısını geçer; testin AMACI (açık damga L1) değişmedi.
select lives_ok(
  $$create temporary table g47_exp as select public.save_expense(
      '47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('description','G20-47 Gider L1','category','diger','kalem','diger-gider','amount',100,
        'expenseDate','2026-08-01','locationId','47201010-0000-0000-0000-000000000001',
        'documentType','fatura','documentNo','D47-001')
    ) as id$$,
  'admin47(L1) save_expense L1 ile basarili'); -- 1
select results_eq(
  $$select location_id from expenses where id=(select id from g47_exp)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_expense: uretilen satir L1 damgali'); -- 2

select lives_ok(
  $$create temporary table g47_fee as select public.save_fee_plan(
      jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
        'name','G20-47 Plan L1','amount',500,'period','monthly','is_active',true,
        'location_id','47201010-0000-0000-0000-000000000001')
    ) as id$$,
  'admin47(L1) save_fee_plan L1 ile basarili'); -- 3
select results_eq(
  $$select location_id from fee_plans where id=(select id from g47_fee)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_fee_plan: uretilen satir L1 damgali'); -- 4

-- G41 Görev 7 — save_lottery artık v2-yalnız (ceremony_at + criteria v2
-- zorunlu); bu dosyanın AMACI location_id damgasını doğrulamak olduğundan
-- payload'a asgari geçerli v2 alanları eklendi (davranış/iddia DEĞİŞMEDİ).
select lives_ok(
  $$create temporary table g47_lot as select public.save_lottery(
      jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
        'title','G20-47 Kura L1','period','2027-2028',
        'ceremony_at', (now() + interval '30 days')::text,
        'criteria', jsonb_build_object(
          'version', 2, 'template', 'resmi', 'reference_date', '2027-09-30',
          'age_groups', jsonb_build_array(jsonb_build_object(
            'key', 'grp', 'label', 'Grup', 'min_months', 36, 'max_months', 71,
            'quota', 10, 'reserve_count', 1, 'class_ids', jsonb_build_array(gen_random_uuid()::text))),
          'priority_tiers', '[]'::jsonb, 'family_unit', true,
          'balance', jsonb_build_object('gender', false, 'age', false)),
        'location_id','47201010-0000-0000-0000-000000000001')
    ) as id$$,
  'admin47(L1) save_lottery L1 ile basarili'); -- 5
select results_eq(
  $$select location_id from lotteries where id=(select id from g47_lot)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_lottery: uretilen satir L1 damgali'); -- 6

select lives_ok(
  $$create temporary table g47_app as select public.save_application(
      jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
        'period','2029-2030','child_first_name','G20-47App','child_last_name','L1Test',
        'birth_date','2022-01-01','guardian_name','Veli App L1','guardian_phone','+905551110001',
        'location_id','47201010-0000-0000-0000-000000000001')
    ) as id$$,
  'admin47(L1) save_application L1 ile basarili'); -- 7
select results_eq(
  $$select location_id from applications where id=(select id from g47_app)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_application: uretilen satir L1 damgali'); -- 8

select lives_ok(
  $$create temporary table g47_staff as select public.save_staff_member(
      '47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('name','G20-47 Personel L1','role','ogretmen','defaultShift','tam-gun',
        'active',true,'locationId','47201010-0000-0000-0000-000000000001')
    ) as id$$,
  'admin47(L1) save_staff_member L1 ile basarili'); -- 9
select results_eq(
  $$select location_id from staff_members where id=(select id from g47_staff)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_staff_member: uretilen satir L1 damgali'); -- 10

select lives_ok(
  $$create temporary table g47_route as select public.save_service_route(
      '47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('name','G20-47 Servis L1','active',true,
        'locationId','47201010-0000-0000-0000-000000000001')
    ) as id$$,
  'admin47(L1) save_service_route L1 ile basarili'); -- 11
select results_eq(
  $$select location_id from service_routes where id=(select id from g47_route)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'save_service_route: uretilen satir L1 damgali'); -- 12

select lives_ok(
  $$create temporary table g47_log as select public.log_communication(
      '47101010-1010-1010-1010-101010101011','tebligat','kopyalandi','G20-47 Log L1','1 veli — Test',1,
      '47201010-0000-0000-0000-000000000001'
    ) as id$$,
  'admin47(L1) log_communication L1 ile basarili'); -- 13
select results_eq(
  $$select location_id from communication_logs where id=(select id from g47_log)$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'log_communication: uretilen satir L1 damgali'); -- 14

-- ════════════════════════════════════════════════════════════════════
-- (15-21) Açık damga — negatif. Y5-4: admin47 artık okulun bütün
-- kampüslerini görür; "L2 vererek çağırır → yetkisiz" iddiaları "BAŞKA
-- OKULUN (B47) kampüsünü vererek çağırır → reddedilir" olumsuzuna çevrildi
-- (F7 c, ikinci yol: damga kapısı ölçülmeye devam eder; olumlu yol 1-14 ile
-- aynı kanıtı tekrarlardı). 4 argümanlı throws_ok — SQLSTATE 'P0001'.
-- ════════════════════════════════════════════════════════════════════

-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (yetkisiz damga) değişmedi.
-- G99: kalem eklendi (diger-gider) — kalem kapısı lokasyon kapısından ÖNCE; geçerli kalemle çağrı lokasyon kapısında yetkisiz düşer.
select throws_ok(
  $$select public.save_expense('47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('description','G20-47 Gider B47 Deneme','category','diger','kalem','diger-gider','amount',100,
        'expenseDate','2026-08-01','locationId',current_setting('pgtap.b47_merkez'),
        'documentType','fatura','documentNo','D47-015'))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_expense BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 15

select throws_ok(
  $$select public.save_fee_plan(jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
      'name','G20-47 Plan B47 Deneme','amount',500,'period','monthly','is_active',true,
      'location_id',current_setting('pgtap.b47_merkez')))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_fee_plan BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 16

-- G41 Görev 7 — v2 payload (bkz. #5 yorumu); yetkisiz kapısı title/period'dan
-- ÖNCE tetiklendiğinden asgari v2 alanları GEREKMEZ (kapsam AYNI kalır, yine
-- de tutarlılık için eklendi).
select throws_ok(
  $$select public.save_lottery(jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
      'title','G20-47 Kura B47 Deneme','period','2028-2029',
      'ceremony_at', (now() + interval '30 days')::text,
      'location_id',current_setting('pgtap.b47_merkez')))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_lottery BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 17

select throws_ok(
  $$select public.save_application(jsonb_build_object('organization_id','47101010-1010-1010-1010-101010101011',
      'period','2030-2031','child_first_name','G20-47App','child_last_name','B47Deneme',
      'birth_date','2022-01-01','guardian_name','Veli App B47','guardian_phone','+905551110002',
      'location_id',current_setting('pgtap.b47_merkez')))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_application BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 18

select throws_ok(
  $$select public.save_staff_member('47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('name','G20-47 Personel B47 Deneme','role','ogretmen','defaultShift','tam-gun',
        'active',true,'locationId',current_setting('pgtap.b47_merkez')))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_staff_member BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 19

select throws_ok(
  $$select public.save_service_route('47101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('name','G20-47 Servis B47 Deneme','active',true,
        'locationId',current_setting('pgtap.b47_merkez')))$$,
  'P0001','yetkisiz','Y5-4 admin47 save_service_route BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 20

select throws_ok(
  $$select public.log_communication('47101010-1010-1010-1010-101010101011','tebligat','kopyalandi',
      'G20-47 Log B47 Deneme','1 veli — Test',1,current_setting('pgtap.b47_merkez')::uuid)$$,
  'P0001','yetkisiz','Y5-4 admin47 log_communication BASKA OKULUN kampusuyle cagirinca yetkisiz'); -- 21

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (22-23) Geriye uyumluluk — ownerB47 (TEK lokasyonlu org) lokasyon
-- VERMEDEN save_expense çağırır: S2 fill trigger'ı devreye girer, satır
-- org B47'nin otomatik "Merkez"iyle damgalanır.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd47-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- G30 5/A: belge kapısı (K-A2) için documentType/documentNo eklendi — testin AMACI (geriye uyumluluk/S2 trigger) değişmedi.
-- G99: kalem eklendi (diger-gider; org B47 katalog satırını org insert trigger ile alır) — kalem kapısını geçer; S2 trigger davranışı değişmedi.
select lives_ok(
  $$create temporary table g47_expb as select public.save_expense(
      '47101010-1010-1010-1010-101010101012', null,
      jsonb_build_object('description','G20-47 Gider B47 Lokasyonsuz','category','diger','kalem','diger-gider','amount',50,
        'expenseDate','2026-08-01','documentType','fatura','documentNo','D47-022')
    ) as id$$,
  'ownerB47 lokasyon vermeden save_expense cagirir, basarili (S2 devrede)'); -- 22
select results_eq(
  $$select location_id from expenses where id=(select id from g47_expb)$$,
  $$select id from locations where organization_id='47101010-1010-1010-1010-101010101012' and name='Merkez'$$,
  'geriye uyumluluk: lokasyonsuz cagrida satir org B47''nin otomatik Merkez''iyle damgali'); -- 23

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (24-25) record_payment — damga faturadan türetilir (madde 4).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa47-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Bare çağrı (yan etki — owner47 org genelini gördüğü için L2 faturasını
-- BAŞARIYLA öder; tek assertion hem başarıyı HEM damgayı kanıtlıyor).
select public.record_payment(jsonb_build_object(
  'organization_id','47101010-1010-1010-1010-101010101011','invoice_id','47331010-0000-0000-0000-000000000001',
  'amount',100.00,'paid_at','2026-08-12','method','cash'));

reset role;

-- G26 kolon-grant sigortasi (20260818120000_g26_kolon_sigortalari.sql)
-- payments.received_by'i authenticated rolunden kapatti; bu assert veri
-- dogrulamasi oldugu icin rol gerektirmez -- postgres rolune (reset role
-- sonrasi) tasindi. WHERE'deki received_by filtresi ve assert'in DAMGA gucu
-- korunur; RLS-gorunurluk boyutu 46_lokasyon_izolasyon.sql:257'de kapali
-- (Opus incelemesi, G26 Gorev 3 duzeltme turu).
select results_eq(
  $$select location_id from payments
     where invoice_id='47331010-0000-0000-0000-000000000001' and received_by='aaaaaa47-0000-0000-0000-000000000001'$$,
  array['47201010-0000-0000-0000-000000000002'::uuid],
  'record_payment: owner47 L2 faturasini oder, odeme faturadan L2 damgali'); -- 24

-- (25) Y5-4: admin47 artık L2 faturasının ödemesini de kaydeder (F7 c,
-- olumlu yol). Çağrı fikstür satırında (hata verirse dosya kesilir); iddia
-- admin47'nin ödeme satırını ve faturadan türeyen L2 damgasını ölçer. Ödeme
-- received_by=admin47 taşır; (24)'ün owner47 süzgecini etkilemez.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb47-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.record_payment(jsonb_build_object(
  'organization_id','47101010-1010-1010-1010-101010101011','invoice_id','47331010-0000-0000-0000-000000000001',
  'amount',100.00,'paid_at','2026-08-12','method','cash'));
reset role;
select results_eq(
  $$select location_id from payments
     where invoice_id='47331010-0000-0000-0000-000000000001' and received_by='bbbbbb47-0000-0000-0000-000000000001'$$,
  array['47201010-0000-0000-0000-000000000002'::uuid],
  'Y5-4 record_payment: admin47 L2 faturasinin odemesini kaydeder, odeme faturadan L2 damgali'); -- 25

-- ════════════════════════════════════════════════════════════════════
-- (26-28) import_meb_event (S4) — deterministik ilk lokasyon (L1) + MEB
-- takviminin kurum-geneli muafiyeti.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa47-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Bare çağrı (yan etki — owner47 ice aktarir).
select public.import_meb_event('47101010-1010-1010-1010-101010101011','g20-47-meb-anahtari',
  'G20-47 MEB Etkinligi','2027-03-01','resmi_tatil');

select results_eq(
  $$select location_id from events where organization_id='47101010-1010-1010-1010-101010101011' and meb_key='g20-47-meb-anahtari'$$,
  array['47201010-0000-0000-0000-000000000001'::uuid],
  'import_meb_event: deterministik ilk lokasyon (L1) ile damgali'); -- 26

reset role;

-- Y5-4b: teacher47 ile koşan (27) MEB etkinliği ve (28) okul etkinliği
-- "GOREMEZ" iddiaları silindi (rol dışı üyelik yalnız 147 duman dosyasında).

-- Y4-7 (20261123100000_y4_sinif_ogretmen_personel.sql, F5): eski (29-30)
-- import_teachers_to_staff (S3) iddiaları işlevle birlikte çıktı; yokluğunu
-- 146_y4_sinif_ogretmen_personel.sql ölçer.

select * from finish();
rollback;
