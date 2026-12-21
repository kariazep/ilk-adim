begin;
create extension if not exists pgtap with schema extensions;
select plan(46); -- Y4-10: 59→57 — development_reports düştü, iki iddiası (20, 39) kalktı; yapı sayımları (1–4) 19 → 18 · Y5-2: 57→49 — veli bağımsızlığı bölümünün sekiz "veli görür" iddiası (48-55) kalktı (guardian politikaları düştü); sondaki numara yorumları eski numaraları korur · Y5-3b: 49→49 — K6 pozitif (58) "kendi satırını GÖREMEZ"e çevrildi (staff_members_kendi_select ve staff_members.user_id düştü); teacher46'yı sınıfa hesabıyla bağlayan class_teachers fikstürü çıktı · Y5-4: 49→48 — user_locations fikstürü kalktı; (5-23) admin46 negatifleri "öbür kampüsü GÖRÜR" olumlusuna çevrildi; (56) yokluk iddiası, (57) silindi · Y5-4b: 48→46 — rol dışı üyelik süpürmesi: teacher46 / veli46 / personel46 üyelikleri ve personel46 ile koşan K6 bölümü (58, 59) fikstürüyle silindi; veli46 hesabı üyeliksiz kalır (absence_notices.requested_by)

-- G20 Faz 2 — çapraz-lokasyon izolasyonu. Tarihçe: o tarihte Katman A'daki 18
-- tablonun HER BİRİNDE (a) tek-lokasyona atanmış personel diğer lokasyonun
-- satırını GÖREMEZ, (b) owner org genelini görür, (c) çoklu-atamalı personel
-- ikisini de görür, (d) veli çocuğunu lokasyondan BAĞIMSIZ görürdü; kampüs–
-- hesap eşlemesi Y5-4'te, guardian dalları Y5-2'de kalktı — bugün yönetici
-- 18 tablonun hepsinde öbür kampüsün satırını görür (5-23). Faz 1'in
-- user_locations DELETE policy kanıtı tabloyla birlikte Y5-4'te yokluk
-- iddiasına (56) indi.
-- Kaynak: G20 Faz 2 görev kartı (Opus) C bölümü. İskelet: 45_locations.sql
-- (iki-lokasyon kurulumu + set local role authenticated kalıbı) + 29_events.sql
-- (throws_ok 4-argümanlı biçim — bu dosyada kullanılmıyor ama aynı kalıp
-- ailesi). Kendi org+user fikstürünü kendisi kurar.
--
-- UUID kalıbı (dosya numarası önek — 44/45 AYNEN): kullanıcılar aaaaaa46…
-- eeeeee46, org 46101010-…-101011, lokasyonlar 46201010-…-0001/0002, geri
-- kalan 18 tablo türü kendi 4 haneli blok önekini taşır (46301010=classes …
-- 46431010=media_items — tam harita fikstür bölümünde).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). SIRA: users → org → (S1'in ürettiği
-- otomatik "Merkez" SİLİNİR) → L1/L2 → organization_members (user_locations
-- adımı Y5-4'te kalktı) → classes → children → guardians/child_guardians → 18
-- tablonun L1/L2 satırları (location_id AÇIKÇA verilir — S2 fill trigger'ına
-- GÜVENİLMEZ).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa46-0000-0000-0000-000000000001','authenticated','authenticated','owner-46@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb46-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-46@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd46-0000-0000-0000-000000000001','authenticated','authenticated','coklu-46@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee46-0000-0000-0000-000000000001','authenticated','authenticated','veli-46@test.local', now());

insert into organizations (id, name, slug) values
  ('46101010-1010-1010-1010-101010101011','Okul A46','okul-a46-test');

-- S1 (Faz 2, 20260812100000) her yeni org'a otomatik "Merkez" açıyor; bu
-- dosyanın sayım assertion'ları KESİN iki-lokasyon sayımına dayandığı için
-- (45_locations.sql'in S3 fixture uyarlamasıyla AYNI ilke) silinip kendi
-- L1/L2'si kuruluyor.
delete from locations where organization_id = '46101010-1010-1010-1010-101010101011';

insert into locations (id, organization_id, name) values
  ('46201010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Kampus 1 A46'),
  ('46201010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Kampus 2 A46');

insert into organization_members (organization_id, user_id, role, status) values
  ('46101010-1010-1010-1010-101010101011','aaaaaa46-0000-0000-0000-000000000001','owner','active'),
  ('46101010-1010-1010-1010-101010101011','bbbbbb46-0000-0000-0000-000000000001','admin','active'),
  ('46101010-1010-1010-1010-101010101011','dddddd46-0000-0000-0000-000000000001','admin','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). owner46 / admin46 /
-- coklu46 (admin) okulun bütün kampüslerini görür. Y5-4b: teacher46 hesabı
-- ve üyeliği, veli46 üyeliği kalktı; veli46 hesabı yalnız absence_notices
-- L2 satırının requested_by değeri olarak üyeliksiz durur.

-- classes (L1/L2) — media_items/attendance'ın class_id'si + children.class_id.
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('46301010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Sinif L1','2026-2027','46201010-0000-0000-0000-000000000001'),
  ('46301010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Sinif L2','2026-2027','46201010-0000-0000-0000-000000000002');

-- children (L1/L2) — child_L2 veli46'nın çocuğu (aşağıda child_guardians).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('46311010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46301010-0000-0000-0000-000000000001','Cocuk','L1A46','2021-01-01','46201010-0000-0000-0000-000000000001'),
  ('46311010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46301010-0000-0000-0000-000000000002','Cocuk','L2A46','2021-01-01','46201010-0000-0000-0000-000000000002');

insert into guardians (id, organization_id, full_name, phone) values
  ('46321010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Veli A46','+905551110046');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','46321010-0000-0000-0000-000000000001','anne', true);


-- ── 18 Katman A tablosunun L1/L2 satırları — location_id AÇIKÇA verilir. ──

insert into staff_members (id, organization_id, name, role, default_shift, location_id) values
  ('46331010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Personel L1','ogretmen','tam-gun','46201010-0000-0000-0000-000000000001'),
  ('46331010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Personel L2','ogretmen','tam-gun','46201010-0000-0000-0000-000000000002');

insert into service_routes (id, organization_id, name, location_id) values
  ('46341010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Servis L1','46201010-0000-0000-0000-000000000001'),
  ('46341010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Servis L2','46201010-0000-0000-0000-000000000002');

insert into fee_plans (id, organization_id, name, amount, period, location_id) values
  ('46351010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Plan L1',1000.00,'monthly','46201010-0000-0000-0000-000000000001'),
  ('46351010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Plan L2',1000.00,'monthly','46201010-0000-0000-0000-000000000002');

insert into events (id, organization_id, title, event_date, type, created_by, location_id) values
  ('46361010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Etkinlik L1','2026-10-01','diger','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('46361010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Etkinlik L2','2026-10-01','diger','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into announcements (id, organization_id, title, body, created_by, published_at, location_id) values
  ('46371010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Duyuru L1','Govde L1','aaaaaa46-0000-0000-0000-000000000001', now(), '46201010-0000-0000-0000-000000000001'),
  ('46371010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Duyuru L2','Govde L2','aaaaaa46-0000-0000-0000-000000000001', now(), '46201010-0000-0000-0000-000000000002');

insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, location_id) values
  ('46381010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','2027-2028','Basvuru','L1A46','2022-01-01','Veli Basvuru L1','+905550000001','46201010-0000-0000-0000-000000000001'),
  ('46381010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','2027-2028','Basvuru','L2A46','2022-01-01','Veli Basvuru L2','+905550000002','46201010-0000-0000-0000-000000000002');

-- İKİ FARKLI dönem ZORUNLU: lotteries_org_period_active_uq
-- (20260803140000_kura_islem_rpc.sql:43-45) aynı org+period'da ikinci bir
-- draft/drawn kurayı DB seviyesinde imkânsız kılıyor ("dönem-başına-tek-kura",
-- Aşama 12 dersi). Assertion'lar id/organization_id üzerinden çalıştığı için
-- dönem farkı test 13 ve 32'yi ETKİLEMEZ.
insert into lotteries (id, organization_id, period, title, quota, created_by, location_id) values
  ('46391010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','2027-2028','Kura L1',10,'aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('46391010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','2028-2029','Kura L2',10,'aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into expenses (id, organization_id, description, amount, category, expense_date, location_id) values
  ('463a1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','Gider L1',100.00,'diger','2026-09-01','46201010-0000-0000-0000-000000000001'),
  ('463a1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','Gider L2',100.00,'diger','2026-09-01','46201010-0000-0000-0000-000000000002');

insert into attendance (id, organization_id, child_id, class_id, date, status, recorded_by, location_id) values
  ('463b1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000001','46301010-0000-0000-0000-000000000001','2026-09-01','present','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('463b1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','46301010-0000-0000-0000-000000000002','2026-09-01','present','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into daily_reports (id, organization_id, child_id, date, created_by, published_at, location_id) values
  ('463c1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000001','2026-09-01','aaaaaa46-0000-0000-0000-000000000001', now(), '46201010-0000-0000-0000-000000000001'),
  ('463c1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','2026-09-01','aaaaaa46-0000-0000-0000-000000000001', now(), '46201010-0000-0000-0000-000000000002');

insert into invoices (id, organization_id, child_id, due_date, amount, location_id) values
  ('463d1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000001','2026-10-01',1000.00,'46201010-0000-0000-0000-000000000001'),
  ('463d1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','2026-10-01',1000.00,'46201010-0000-0000-0000-000000000002');

insert into payments (id, organization_id, invoice_id, amount, paid_at, received_by, location_id) values
  ('463e1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','463d1010-0000-0000-0000-000000000001',1000.00,'2026-09-15','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('463e1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','463d1010-0000-0000-0000-000000000002',1000.00,'2026-09-15','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into medication_logs (id, organization_id, child_id, medication, given_by, location_id) values
  ('463f1010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000001','Ilac L1','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('463f1010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','Ilac L2','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, requested_by, location_id) values
  ('46411010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000001','2026-09-05','2026-09-06','hastalik','aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('46411010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46311010-0000-0000-0000-000000000002','2026-09-05','2026-09-06','hastalik','eeeeee46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into communication_logs (id, organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id) values
  ('46421010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','tebligat','uretildi','Tebligat L1','Ozet L1',1,'aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000001'),
  ('46421010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','tebligat','uretildi','Tebligat L2','Ozet L2',1,'aaaaaa46-0000-0000-0000-000000000001','46201010-0000-0000-0000-000000000002');

insert into media_items (id, organization_id, class_id, uploaded_by, title, storage_path, content_type, location_id) values
  ('46431010-0000-0000-0000-000000000001','46101010-1010-1010-1010-101010101011','46301010-0000-0000-0000-000000000001','aaaaaa46-0000-0000-0000-000000000001','Medya L1','46101010-1010-1010-1010-101010101011/46301010-0000-0000-0000-000000000001/foto1.jpg','image','46201010-0000-0000-0000-000000000001'),
  ('46431010-0000-0000-0000-000000000002','46101010-1010-1010-1010-101010101011','46301010-0000-0000-0000-000000000002','aaaaaa46-0000-0000-0000-000000000001','Medya L2','46101010-1010-1010-1010-101010101011/46301010-0000-0000-0000-000000000002/foto2.jpg','image','46201010-0000-0000-0000-000000000002');

-- ════════════════════════════════════════════════════════════════════
-- (1-4) Yapı (toplu) — 18 tabloda location_id kolonu/NOT NULL/FK/indeks.
-- Tek tek 72 assertion yazmak yerine COUNT = 18 eşitliğiyle doğrulanır.
-- ════════════════════════════════════════════════════════════════════

select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and column_name='location_id'
       and table_name in ('classes','children','staff_members','service_routes',
         'fee_plans','events','announcements','applications','lotteries','expenses',
         'attendance','daily_reports','invoices','payments','medication_logs',
         'absence_notices','communication_logs','media_items')$$,
  array[18],'Yapi: 18Katman A tablosunda location_id kolonu var'); -- 1

select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and column_name='location_id' and is_nullable='NO'
       and table_name in ('classes','children','staff_members','service_routes',
         'fee_plans','events','announcements','applications','lotteries','expenses',
         'attendance','daily_reports','invoices','payments','medication_logs',
         'absence_notices','communication_logs','media_items')$$,
  array[18],'Yapi: 18tabloda location_id NOT NULL'); -- 2

select results_eq(
  $$select count(*)::int from pg_constraint c
     join pg_class t on t.oid = c.conrelid
     join pg_namespace n on n.oid = t.relnamespace
     where n.nspname='public' and c.contype='f' and c.conname like '%_location_id_fkey'
       and t.relname in ('classes','children','staff_members','service_routes',
         'fee_plans','events','announcements','applications','lotteries','expenses',
         'attendance','daily_reports','invoices','payments','medication_logs',
         'absence_notices','communication_logs','media_items')$$,
  array[18],'Yapi: 18tabloda location_id FK''si var'); -- 3

select results_eq(
  $$select count(*)::int from pg_indexes
     where schemaname='public' and indexname like '%_organization_id_location_id_idx'
       and tablename in ('classes','children','staff_members','service_routes',
         'fee_plans','events','announcements','applications','lotteries','expenses',
         'attendance','daily_reports','invoices','payments','medication_logs',
         'absence_notices','communication_logs','media_items')$$,
  array[18],'Yapi: 18tabloda (organization_id, location_id) indeksi var'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- (5-23) Y5-4: kampüs–hesap eşlemesi düştü; yönetici okulun bütün
-- kampüslerini görür. Önceki "admin46 (yalnız L1) L2 satırını GÖREMEZ"
-- negatifleri "admin46 L2 satırını GÖRÜR" olumlusuna çevrildi (F7 b).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb46-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from classes where id='46301010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 classes obur kampus (L2) satirini GORUR'); -- 5
select results_eq($$select count(*)::int from children where id='46311010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 children obur kampus (L2) satirini GORUR'); -- 6
select results_eq($$select count(*)::int from staff_members where id='46331010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 staff_members obur kampus (L2) satirini GORUR'); -- 7
select results_eq($$select count(*)::int from service_routes where id='46341010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 service_routes obur kampus (L2) satirini GORUR'); -- 8
select results_eq($$select count(*)::int from fee_plans where id='46351010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 fee_plans obur kampus (L2) satirini GORUR'); -- 9
select results_eq($$select count(*)::int from events where id='46361010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 events obur kampus (L2) satirini GORUR'); -- 10
select results_eq($$select count(*)::int from announcements where id='46371010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 announcements obur kampus (L2) satirini GORUR'); -- 11
select results_eq($$select count(*)::int from applications where id='46381010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 applications obur kampus (L2) satirini GORUR'); -- 12
select results_eq($$select count(*)::int from lotteries where id='46391010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 lotteries obur kampus (L2) satirini GORUR'); -- 13
select results_eq($$select count(*)::int from expenses where id='463a1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 expenses obur kampus (L2) satirini GORUR'); -- 14
select results_eq($$select count(*)::int from attendance where id='463b1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 attendance obur kampus (L2) satirini GORUR'); -- 15
select results_eq($$select count(*)::int from daily_reports where id='463c1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 daily_reports obur kampus (L2) satirini GORUR'); -- 16
select results_eq($$select count(*)::int from invoices where id='463d1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 invoices obur kampus (L2) satirini GORUR'); -- 17
select results_eq($$select count(*)::int from payments where id='463e1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 payments obur kampus (L2) satirini GORUR'); -- 18
select results_eq($$select count(*)::int from medication_logs where id='463f1010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 medication_logs obur kampus (L2) satirini GORUR'); -- 19
select results_eq($$select count(*)::int from absence_notices where id='46411010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 absence_notices obur kampus (L2) satirini GORUR'); -- 21
select results_eq($$select count(*)::int from communication_logs where id='46421010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 communication_logs obur kampus (L2) satirini GORUR'); -- 22
select results_eq($$select count(*)::int from media_items where id='46431010-0000-0000-0000-000000000002'$$, array[1], 'Y5-4 kampus: admin46 media_items obur kampus (L2) satirini GORUR'); -- 23

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (24-42) Owner tümü — owner46 org genelinde HER tabloda İKİ satırı da
-- görür (owner branch: current_location_ids org'un TÜM lokasyonlarını
-- döner).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa46-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from classes where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: classes'); -- 24
select results_eq($$select count(*)::int from children where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: children'); -- 25
select results_eq($$select count(*)::int from staff_members where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: staff_members'); -- 26
select results_eq($$select count(*)::int from service_routes where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: service_routes'); -- 27
select results_eq($$select count(*)::int from fee_plans where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: fee_plans'); -- 28
select results_eq($$select count(*)::int from events where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: events'); -- 29
select results_eq($$select count(*)::int from announcements where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: announcements'); -- 30
select results_eq($$select count(*)::int from applications where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: applications'); -- 31
select results_eq($$select count(*)::int from lotteries where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: lotteries'); -- 32
select results_eq($$select count(*)::int from expenses where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: expenses'); -- 33
select results_eq($$select count(*)::int from attendance where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: attendance'); -- 34
select results_eq($$select count(*)::int from daily_reports where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: daily_reports'); -- 35
select results_eq($$select count(*)::int from invoices where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: invoices'); -- 36
select results_eq($$select count(*)::int from payments where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: payments'); -- 37
select results_eq($$select count(*)::int from medication_logs where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: medication_logs'); -- 38
select results_eq($$select count(*)::int from absence_notices where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: absence_notices'); -- 40
select results_eq($$select count(*)::int from communication_logs where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: communication_logs'); -- 41
select results_eq($$select count(*)::int from media_items where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'owner-tumu: media_items'); -- 42

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (43-47) Çoklu atama — coklu46 (L1+L2) temsilci 5 tabloda ikisini de
-- görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd46-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from children where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'coklu-atama: children'); -- 43
select results_eq($$select count(*)::int from attendance where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'coklu-atama: attendance'); -- 44
select results_eq($$select count(*)::int from invoices where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'coklu-atama: invoices'); -- 45
select results_eq($$select count(*)::int from expenses where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'coklu-atama: expenses'); -- 46
select results_eq($$select count(*)::int from media_items where organization_id='46101010-1010-1010-1010-101010101011'$$, array[2], 'coklu-atama: media_items'); -- 47

reset role;

-- Y5-2: (48-55) "veli bağımsızlığı" bölümü (veli46 kendi çocuğunun L2
-- satırlarını görür, sekiz tablo) kalktı — guardian dalları düştü.

-- ════════════════════════════════════════════════════════════════════
-- (56-57) Faz 1 devri — user_locations DELETE policy'si. Y5-4: tablo
-- politikalarıyla birlikte düştü; (56) yokluk iddiasına çevrildi, (57)
-- (silinen atamanın yokluğu) silindi — karşılığı (56).
-- ════════════════════════════════════════════════════════════════════
select hasnt_table('public','user_locations',
  'Y5-4: user_locations tablosu (ve DELETE politikasi) YOK'); -- 56

-- ════════════════════════════════════════════════════════════════════
-- (58-59) K6 — staff_members_kendi_select (Y5-3b'de düştü). Y5-4b: öğretmen
-- üyelikli personel46 ile koşan iki iddia, fikstürüyle (hesap, üyelik, L2
-- personel satırı) birlikte silindi (rol dışı üyelik yalnız 147 duman
-- dosyasında).
-- ════════════════════════════════════════════════════════════════════

select * from finish();
rollback;
