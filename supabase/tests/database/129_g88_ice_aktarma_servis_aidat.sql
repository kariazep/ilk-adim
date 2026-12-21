-- G88 Dalga A — 129_g88_ice_aktarma_servis_aidat.sql. Spec §1.3; plan Dalga A.
-- Kalıp: 112_g64_import_children.sql (fikstür + JWT rol geçişi, pg_temp
-- yardımcıları, throws_ok 4-argümanlı), 86_g34_roller.sql (fee_plans/
-- invoices fikstürü + davranış kanıtı), 99_g41_public.sql (temp table ile
-- çok-alanlı RPC sonucunu YAKALA, sonra çoklu assert). has_index YOK. Her
-- negatifin pozitif eşi aynı dosyada. UUID öneki '1290'.
--
-- Kapsam: import_children servis/aidat ataması (K1/K2/K3) + get_distribution_
-- roster/get_rollover_roster guardian_ids (K5) + ACL. Veli davet listesi,
-- create_parent_invitations_bulk ve parent.invited_bulk denetim satırı (K4)
-- Y5-1'de kalktı. Kaynak migration: 20260924130000_g88_ice_aktarma_servis_aidat.sql.
--
-- G88 Dalga C devri (plan Dalga C): M bloğu — tek kampüslü okulda (org2)
-- sınıfsız satırın servis ataması (129'da hiç koşulmamış dal); ayrıca org1
-- fikstürüne `organization_settings` satırı eklendi (takvim bağımsızlığı —
-- bkz. aşağıdaki "TAKVİM BOMBASI" yorumu).
begin;
create extension if not exists pgtap with schema extensions;
select plan(39); -- Y5-4b: 39→39 — yalnız fikstür (teacher hesabı ve üyeliği kalktı) · Y2-2: 59→56 — E1 (aidat_ozellik_kapali = true), E4 (fatura_uretilen = 0) ve E5 (org2 invoices boş) iddiaları kalktı (aidat özelliği her okulda açık) · Y5-1: 56→39 — veliler listesi C13–C15 (3), toplu davet F1–F11 (11), parent.invited_bulk H1–H2 (2), ACL I4 (1) kalktı; C12 "yazma dönüşü anahtarları" iddiasına çevrildi

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1290-0000-0000-0000-000000000001','authenticated','authenticated','o-129@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1290-0000-0000-0000-000000000001','authenticated','authenticated','o2-129@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeee1290-0000-0000-0000-000000000001','authenticated','authenticated','link1-129@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffff1290-0000-0000-0000-000000000001','authenticated','authenticated','link2-129@test.local', now());

insert into organizations (id, name, slug) values
  ('12900000-0000-0000-0000-000000000001','Okul 129','okul-129-test'),
  ('12900000-0000-0000-0000-000000000002','Okul 129B','okul-129b-test');

insert into organization_members (organization_id, user_id, role) values
  ('12900000-0000-0000-0000-000000000001','aaaa1290-0000-0000-0000-000000000001','owner'),
  ('12900000-0000-0000-0000-000000000002','dddd1290-0000-0000-0000-000000000001','owner');

-- G88 Dalga C devri — TAKVİM BOMBASI düzeltmesi: aşağıdaki `fee_plans.
-- academic_year` fikstürü '2026-2027' SABİTTİR; org1 için `organization_
-- settings` satırı OLMADAN `cari_egitim_yili(v_org)` bugünün tarihinden
-- türer (20260917150000_g67_yil_devri.sql:145-158) ve 2027-08-01'den SONRA
-- '2027-2028' döner — bu durumda A5/A6/A7/A8/C1-C4/D1 gibi aidat eşleşme
-- assert'leri KIRMIZIYA düşerdi. Bu satır cari yılı SABİTLER, testi
-- TAKVİMDEN BAĞIMSIZ kılar (kolonlar: 20260917140000_g67_organization_
-- settings.sql:40-48).
insert into organization_settings (organization_id, current_academic_year, updated_by) values
  ('12900000-0000-0000-0000-000000000001','2026-2027','aaaa1290-0000-0000-0000-000000000001');

-- Org1 ikinci kampüs (Merkez trigger'dan gelir → org1 ÇOK KAMPÜSLÜ).
insert into locations (id, organization_id, name) values
  ('12900000-0000-0000-0000-000000000102','12900000-0000-0000-0000-000000000001','Sube129');

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('12900000-0000-0000-0000-000000000201','12900000-0000-0000-0000-000000000001','Papatya129','2026-2027',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'));

-- Servis güzergahları (K1/K2): Sabah (başarı) · Ikindi ×2 aynı ad (belirsiz)
-- · Yayla (Sube — başka kampüs) · Baslangic (guncelle-dokunmaz testi).
insert into service_routes (id, organization_id, name, location_id, active) values
  ('12900000-0000-0000-0000-000000000301','12900000-0000-0000-0000-000000000001','Sabah Servisi',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'), true),
  ('12900000-0000-0000-0000-000000000302','12900000-0000-0000-0000-000000000001','Ikindi Servisi',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'), true),
  ('12900000-0000-0000-0000-000000000303','12900000-0000-0000-0000-000000000001','Ikindi Servisi',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'), true),
  ('12900000-0000-0000-0000-000000000304','12900000-0000-0000-0000-000000000001','Yayla Servisi',
     '12900000-0000-0000-0000-000000000102', true),
  ('12900000-0000-0000-0000-000000000305','12900000-0000-0000-0000-000000000001','Baslangic Servisi',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'), true);

-- G88 Dalga C devri — TEK KAMPÜSLÜ DAL: org2'nin TEK lokasyonu var (Merkez,
-- trigger'dan gelir), 129'da bu dal hiç koşulmamıştı (yalnız çok kampüslü
-- org1'in servis dalları test edilmişti). Sınıfsız bir satırın
-- `v_row_loc`si tek kampüslü okulda org'un tek aktif lokasyonundan türer
-- (20260924130000_g88_ice_aktarma_servis_aidat.sql satır ~256-265) —
-- aşağıdaki M ve N blokları bu dalı kanıtlar.
insert into service_routes (id, organization_id, name, location_id, active) values
  ('12900000-0000-0000-0000-000000000306','12900000-0000-0000-0000-000000000002','Merkez Servisi',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000002' and name = 'Merkez'), true);

-- Aidat planları (K3): Aylik (aktif+cari yıl, başarı) · Pasif (pasif) ·
-- YilYok (aktif ama academic_year NULL — cari yılla ASLA eşleşmez, K3).
-- location_id NOT NULL (G20) — org1 ÇOK KAMPÜSLÜ olduğundan set_location_id_default
-- trigger'ı tek-lokasyon geri düşüşünü UYGULAYAMAZ, Merkez AÇIKÇA verilir.
insert into fee_plans (id, organization_id, name, amount, period, academic_year, is_active, location_id) values
  ('12900000-0000-0000-0000-000000000401','12900000-0000-0000-0000-000000000001','Aylik Aidat',750.00,'monthly','2026-2027', true,
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12900000-0000-0000-0000-000000000402','12900000-0000-0000-0000-000000000001','Pasif Aidat',500.00,'monthly','2026-2027', false,
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12900000-0000-0000-0000-000000000403','12900000-0000-0000-0000-000000000001','Yil Yok Aidat',500.00,'monthly', null, true,
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12900000-0000-0000-0000-000000000410','12900000-0000-0000-0000-000000000002','Kapali Aidat',300.00,'monthly','2026-2027', true,
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000002' and name = 'Merkez'));

-- Veliler — K4 dört portal durumu: bagli (Y5-2'ye dek user_id dolu; kolon
-- düştü) · davet_var (açık davet) · davet_edilebilir/eposta_yok yazma
-- sırasında BRAND-NEW olarak üretilir (import satırında).
insert into guardians (id, organization_id, full_name, phone, email) values
  ('12900000-0000-0000-0000-000000000501','12900000-0000-0000-0000-000000000001','Bagli Veli129','+905000012901','bagli129@test.local'),
  ('12900000-0000-0000-0000-000000000502','12900000-0000-0000-0000-000000000001','Davetli Veli129','+905000012902','davetli129@test.local'),
  ('12900000-0000-0000-0000-000000000511','12900000-0000-0000-0000-000000000001','Bulk Ok1 129','+905000012921','bulkok1-129@test.local'),
  ('12900000-0000-0000-0000-000000000512','12900000-0000-0000-0000-000000000001','Bulk Ok2 129','+905000012922','bulkok2-129@test.local'),
  ('12900000-0000-0000-0000-000000000513','12900000-0000-0000-0000-000000000001','Bulk Bagli 129','+905000012923','bulkbagli-129@test.local'),
  ('12900000-0000-0000-0000-000000000514','12900000-0000-0000-0000-000000000001','Bulk NoEmail 129','+905000012924', null),
  ('12900000-0000-0000-0000-000000000515','12900000-0000-0000-0000-000000000001','Bulk DavetVar 129','+905000012925','bulkdavetvar-129@test.local'),
  ('12900000-0000-0000-0000-000000000601','12900000-0000-0000-0000-000000000001','Kucuk Veli129','+905000012931','kucuk129@test.local'),
  ('12900000-0000-0000-0000-000000000602','12900000-0000-0000-0000-000000000001','Buyuk Veli129','+905000012932','buyuk129@test.local');

-- Y5-1: iki açık davet satırı (davet_var / davet_zaten_var fikstürü) invitations tablosuyla kalktı.

-- Mevcut çocuk (guncelle-dokunmaz testi): servis_route_id ÖNCEDEN Baslangic
-- Servisi'ne atanmış — guncellenecek satırında BAŞKA bir servis/aidat
-- verilse bile DEĞİŞMEMELİ.
insert into children (id, organization_id, first_name, last_name, birth_date, location_id, service_route_id) values
  ('12900000-0000-0000-0000-000000000801','12900000-0000-0000-0000-000000000001','Var129','Cocuk','2021-05-05',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'),
     '12900000-0000-0000-0000-000000000305');

-- Roster çocukları (K5 — guardian_ids): iki velili + velisiz.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('12900000-0000-0000-0000-000000000701','12900000-0000-0000-0000-000000000001','12900000-0000-0000-0000-000000000201','Roster129','IkiVeli','2022-05-01',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12900000-0000-0000-0000-000000000702','12900000-0000-0000-0000-000000000001','12900000-0000-0000-0000-000000000201','Roster129','VelisizCocuk','2022-05-02',
     (select id from locations where organization_id = '12900000-0000-0000-0000-000000000001' and name = 'Merkez'));

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('12900000-0000-0000-0000-000000000001','12900000-0000-0000-0000-000000000701','12900000-0000-0000-0000-000000000601','anne', true, true),
  ('12900000-0000-0000-0000-000000000001','12900000-0000-0000-0000-000000000701','12900000-0000-0000-0000-000000000602','baba', false, true);
-- 0702: bilerek velisiz (guardian_ids '{}' / family_key null testi).

-- Geçici yardımcılar (yalnız bu transaction) — 112_g64_import_children.sql kalıbı.
create function pg_temp.g129_veli(ad text, tel text, yakinlik text, birincil boolean, yasal boolean, eposta text default null) returns jsonb
language sql immutable as $$
  select jsonb_build_object('full_name', ad, 'phone', tel, 'email', eposta, 'relation', yakinlik,
                            'is_primary', birincil, 'is_legal_representative', yasal) $$;
create function pg_temp.g129_satir(idx int, ad text, soyad text, dogum text, sinif text, servis text, aidat text, veliler jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('index', idx,
           'child', jsonb_build_object('first_name', ad, 'last_name', soyad, 'birth_date', dogum, 'gender', null,
                                        'class_ref', sinif, 'servis_ref', servis, 'aidat_plani_ref', aidat),
           'guardians', veliler) $$;
create function pg_temp.g129_p(org uuid, dry boolean, satirlar jsonb, vade text default null, guncelle boolean default false) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'dry_run', dry, 'rows', satirlar, 'aidat_vade', vade, 'guncelle', guncelle) $$;
create function pg_temp.g129_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- A — servis/aidat dry-run: 4 servis + 4 aidat vakası, tek çağrı (owner1).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('aaaa1290-0000-0000-0000-000000000001');

create temp table g129_r1 as
select public.import_children(pg_temp.g129_p(
  '12900000-0000-0000-0000-000000000001'::uuid, true,
  jsonb_build_array(
    pg_temp.g129_satir(1,'ServisS1','TestCocuk129','2022-01-01','Papatya129','Sabah Servisi', null,
      jsonb_build_array(pg_temp.g129_veli('Veli S1 129','+905000019001','anne', true, true))),
    pg_temp.g129_satir(2,'ServisS2','TestCocuk129','2022-01-02','Papatya129','Olmayan Servis', null,
      jsonb_build_array(pg_temp.g129_veli('Veli S2 129','+905000019002','anne', true, true))),
    pg_temp.g129_satir(3,'ServisS3','TestCocuk129','2022-01-03','Papatya129','Ikindi Servisi', null,
      jsonb_build_array(pg_temp.g129_veli('Veli S3 129','+905000019003','anne', true, true))),
    pg_temp.g129_satir(4,'ServisS4','TestCocuk129','2022-01-04','Papatya129','Yayla Servisi', null,
      jsonb_build_array(pg_temp.g129_veli('Veli S4 129','+905000019004','anne', true, true))),
    pg_temp.g129_satir(5,'AidatA1','TestCocuk129','2022-02-01','Papatya129', null, 'Aylik Aidat',
      jsonb_build_array(pg_temp.g129_veli('Veli A1 129','+905000019005','anne', true, true))),
    pg_temp.g129_satir(6,'AidatA2','TestCocuk129','2022-02-02','Papatya129', null, 'Olmayan Plan',
      jsonb_build_array(pg_temp.g129_veli('Veli A2 129','+905000019006','anne', true, true))),
    pg_temp.g129_satir(7,'AidatA3','TestCocuk129','2022-02-03','Papatya129', null, 'Pasif Aidat',
      jsonb_build_array(pg_temp.g129_veli('Veli A3 129','+905000019007','anne', true, true))),
    pg_temp.g129_satir(8,'AidatA4','TestCocuk129','2022-02-04','Papatya129', null, 'Yil Yok Aidat',
      jsonb_build_array(pg_temp.g129_veli('Veli A4 129','+905000019008','anne', true, true)))
  ), '2026-10-01')) as r;
reset role;

select is(jsonb_array_length((select r from g129_r1)->'satirlar'), 8, 'A: 8 satır döndü'); -- 1
select is((select r from g129_r1)->'satirlar'->0->>'kod', null, 'A1: Sabah Servisi eşleşince kod NULL'); -- 2
select is((select r from g129_r1)->'satirlar'->1->>'kod', 'gecersiz_servis', 'A2: Olmayan Servis → gecersiz_servis'); -- 3
select is((select r from g129_r1)->'satirlar'->2->>'kod', 'gecersiz_servis', 'A3: iki aktif aynı ad → gecersiz_servis'); -- 4
select is((select r from g129_r1)->'satirlar'->3->>'kod', 'gecersiz_servis', 'A4: başka kampüsteki rota → gecersiz_servis'); -- 5
select is((select r from g129_r1)->'satirlar'->4->>'kod', null, 'A5: Aylik Aidat eşleşince kod NULL'); -- 6
select is((select r from g129_r1)->'satirlar'->5->>'kod', 'gecersiz_aidat_plani', 'A6: Olmayan Plan → gecersiz_aidat_plani'); -- 7
select is((select r from g129_r1)->'satirlar'->6->>'kod', 'gecersiz_aidat_plani', 'A7: pasif plan → gecersiz_aidat_plani'); -- 8
select is((select r from g129_r1)->'satirlar'->7->>'kod', 'gecersiz_aidat_plani', 'A8: academic_year NULL plan → gecersiz_aidat_plani'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- B — aidat_vade doğrulaması (K3): yok + planlı satır / bozuk biçim.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.import_children(jsonb_build_object('organization_id','12900000-0000-0000-0000-000000000001',
    'dry_run', true, 'guncelle', false,
    'rows', jsonb_build_array(jsonb_build_object('index',1,
      'child', jsonb_build_object('first_name','NoVade129','last_name','TestCocuk129','birth_date','2022-06-01',
        'class_ref','Papatya129','aidat_plani_ref','Aylik Aidat'),
      'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli NoVade129','phone','+905000019009',
        'relation','anne','is_primary',true,'is_legal_representative',true))))))$$,
  'P0001','gecersiz_girdi','B1: aidat_vade yok + planlı satır → gecersiz_girdi'); -- 10

select throws_ok(
  $$select public.import_children(jsonb_build_object('organization_id','12900000-0000-0000-0000-000000000001',
    'dry_run', true, 'guncelle', false, 'aidat_vade', 'not-a-date',
    'rows', jsonb_build_array(jsonb_build_object('index',1,
      'child', jsonb_build_object('first_name','BadVade129','last_name','TestCocuk129','birth_date','2022-06-02',
        'class_ref','Papatya129'),
      'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli BadVade129','phone','+905000019010',
        'relation','anne','is_primary',true,'is_legal_representative',true))))))$$,
  'P0001','gecersiz_girdi','B2: bozuk aidat_vade biçimi → gecersiz_girdi'); -- 11

-- ════════════════════════════════════════════════════════════════════
-- C — yazma: iki YENİ çocuk (servis+aidat eşleşir) → fatura + servis +
-- veliler (dört portal durumu).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('aaaa1290-0000-0000-0000-000000000001');

create temp table g129_c2_rows as
select jsonb_build_array(
    pg_temp.g129_satir(1,'ImportX','Yeni129','2022-03-01','Papatya129','Sabah Servisi','Aylik Aidat',
      jsonb_build_array(
        pg_temp.g129_veli('Bagli Veli129','+905000012901','baba', false, true),
        pg_temp.g129_veli('Davetli Veli129','+905000012902','anne', true, true))),
    pg_temp.g129_satir(2,'ImportY','Yeni129','2022-03-02','Papatya129','Sabah Servisi','Aylik Aidat',
      jsonb_build_array(
        pg_temp.g129_veli('Yeni Anne129','+905000012903','anne', true, true, 'veliyeni129@test.local'),
        pg_temp.g129_veli('Yeni Baba129','+905000012904','baba', false, true, null)))
  ) as v;

create temp table g129_r2d as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000001'::uuid, true,
  (select v from g129_c2_rows), '2026-10-01')) as r;

select is(((select r from g129_r2d)->>'aidat_fatura')::int, 2, 'C1: dry-run aidat_fatura = 2'); -- 12
select is(((select r from g129_r2d)->>'aidat_ozellik_kapali')::boolean, false, 'C2: org1 (pro) aidat_ozellik_kapali = false'); -- 13
select is((select r from g129_r2d)->'satirlar'->0->>'kod', null, 'C3: ImportX satırı hatasız'); -- 14
select is((select r from g129_r2d)->'satirlar'->1->>'kod', null, 'C4: ImportY satırı hatasız'); -- 15

create temp table g129_r2w as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000001'::uuid, false,
  (select v from g129_c2_rows), '2026-10-01')) as r;
reset role;

select is(((select r from g129_r2w)->>'fatura_uretilen')::int, 2, 'C5: yazma fatura_uretilen = 2'); -- 16
select is(((select r from g129_r2w)->>'servis_atanan')::int, 2, 'C6: yazma servis_atanan = 2'); -- 17
select is(((select r from g129_r2w)->>'eklenen')::int, 2, 'C7: yazma eklenen = 2'); -- 18
select is(
  (select service_route_id from children where organization_id = '12900000-0000-0000-0000-000000000001'
     and first_name = 'ImportX' and last_name = 'Yeni129'),
  '12900000-0000-0000-0000-000000000301'::uuid, 'C8: ImportX service_route_id = Sabah Servisi'); -- 19
select is(
  (select service_route_id from children where organization_id = '12900000-0000-0000-0000-000000000001'
     and first_name = 'ImportY' and last_name = 'Yeni129'),
  '12900000-0000-0000-0000-000000000301'::uuid, 'C9: ImportY service_route_id = Sabah Servisi'); -- 20
select is(
  (select count(*)::int from invoices where organization_id = '12900000-0000-0000-0000-000000000001'
     and fee_plan_id = '12900000-0000-0000-0000-000000000401' and due_date = '2026-10-01' and status = 'pending'),
  2, 'C10: invoices +2 (Aylik Aidat, vade 2026-10-01, pending)'); -- 21
select is(
  (select amount from invoices where organization_id = '12900000-0000-0000-0000-000000000001'
     and fee_plan_id = '12900000-0000-0000-0000-000000000401' and due_date = '2026-10-01' limit 1),
  750.00, 'C11: fatura tutarı plan tutarı (750.00)'); -- 22
-- Y5-1: veliler listesi (C12–C15, dört portal durumu) import_children'dan kalktı; C12 yerine yazma
-- dönüşünün anahtar kümesi kilitlenir (veliler YOK, öbür anahtarlar birebir), C13–C15 kalktı.
select is(
  (select array_agg(k order by k) from g129_r2w, jsonb_object_keys(r) as k),
  array['atlanan','dry_run','eklenen','fatura_uretilen','guncellenen','servis_atanan']::text[],
  'C12: Y5-1 — yazma dönüşü anahtarları (veliler YOK)'); -- 23

-- ════════════════════════════════════════════════════════════════════
-- D — guncelle: mevcut çocuğun servis/aidatı DEĞİŞMEZ, fatura ÜRETİLMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('aaaa1290-0000-0000-0000-000000000001');

create temp table g129_r3w as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000001'::uuid, false,
  jsonb_build_array(
    pg_temp.g129_satir(1,'Var129','Cocuk','2021-05-05','Papatya129','Sabah Servisi','Aylik Aidat',
      jsonb_build_array(pg_temp.g129_veli('Var129 Veli','+905000019011','anne', true, true)))
  ), '2026-10-01', true)) as r;
reset role;

select is(((select r from g129_r3w)->>'guncellenen')::int, 1, 'D1: yazma guncellenen = 1'); -- 27
select is(
  (select service_route_id from children where id = '12900000-0000-0000-0000-000000000801'),
  '12900000-0000-0000-0000-000000000305'::uuid, 'D2: Var129 Cocuk service_route_id DEĞİŞMEDİ (Baslangic Servisi)'); -- 28
select is(
  (select count(*)::int from invoices where organization_id = '12900000-0000-0000-0000-000000000001'
     and child_id = '12900000-0000-0000-0000-000000000801'),
  0, 'D3: Var129 Cocuk için fatura ÜRETİLMEDİ'); -- 29

-- ════════════════════════════════════════════════════════════════════
-- E — org2 (starter planlı fikstür): eşleşme HATA vermez. Y2-2: özellik kapısı (paket özelliği) söküldü —
-- aidat her okulda açıktır; "özellik kapalı" iddiaları (E1, E4, E5) kalktı, E2/E3 kaldı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('dddd1290-0000-0000-0000-000000000001');

create temp table g129_e_rows as
select jsonb_build_array(
    pg_temp.g129_satir(1,'Kapali129','TestCocuk129','2022-04-01', null, null, 'Kapali Aidat',
      jsonb_build_array(pg_temp.g129_veli('Kapali Veli129','+905000019012','anne', true, true, 'kapaliveli129@test.local')))
  ) as v;

create temp table g129_r4d as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000002'::uuid, true,
  (select v from g129_e_rows), '2026-10-01')) as r;

-- E1 (aidat_ozellik_kapali = true) Y2-2'de kalktı — aidat özelliği artık her okulda açık; numaralar yeniden yazılmaz.
select is((select r from g129_r4d)->'satirlar'->0->>'kod', null, 'E2: özellik kapalıyken plan eşleşmesi HATA VERMEZ'); -- 31
select is(((select r from g129_r4d)->>'aidat_fatura')::int, 1, 'E3: dry-run aidat_fatura = 1 (özellikten BAĞIMSIZ sayılır)'); -- 32

create temp table g129_r5w as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000002'::uuid, false,
  (select v from g129_e_rows), '2026-10-01')) as r;
reset role;

-- E4 (yazmada fatura_uretilen = 0) ve E5 (org2 invoices boş) Y2-2'de kalktı — aidat özelliği her okulda açık olduğundan
-- yazma artık fatura üretir; yukarıdaki yazma çağrısı sonraki bölümlerin fikstürü olarak yerinde kalır.

-- ════════════════════════════════════════════════════════════════════
-- M — G88 Dalga C devri: TEK KAMPÜSLÜ okulda (org2) SINIFSIZ bir satırın
-- servisi çözer (varsayılan lokasyon = org'un tek aktif lokasyonu) ve
-- yazmada service_route_id o güzergaha YAZILIR. org2 = starter (fees
-- KAPALI) → aidat_plani_ref sütunu BİLİNÇLİ olarak KULLANILMAZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('dddd1290-0000-0000-0000-000000000001');

create temp table g129_m_rows as
select jsonb_build_array(
    pg_temp.g129_satir(1,'TekKampus129','TestCocuk129','2022-05-01', null, 'Merkez Servisi', null,
      jsonb_build_array(pg_temp.g129_veli('Veli TekKampus129','+905000019013','anne', true, true)))
  ) as v;

create temp table g129_md as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000002'::uuid, true,
  (select v from g129_m_rows), '2026-10-01')) as r;

select is((select r from g129_md)->'satirlar'->0->>'kod', null,
  'M1: tek kampüslü okulda sınıfsız satır — Merkez Servisi varsayılan lokasyonda ÇÖZÜLDÜ'); -- 35

create temp table g129_mw as
select public.import_children(pg_temp.g129_p('12900000-0000-0000-0000-000000000002'::uuid, false,
  (select v from g129_m_rows), '2026-10-01')) as r;
reset role;

select is(
  (select service_route_id from children where organization_id = '12900000-0000-0000-0000-000000000002'
     and first_name = 'TekKampus129' and last_name = 'TestCocuk129'),
  '12900000-0000-0000-0000-000000000306'::uuid,
  'M2: yazmada service_route_id = Merkez Servisi (tek kampüslü varsayılan lokasyon)'); -- 36

-- ════════════════════════════════════════════════════════════════════
-- F — create_parent_invitations_bulk (F1–F11): Y5-1'de işlev ve invitations
-- tablosu düştüğü için on bir iddia kalktı; numaralar yeniden yazılmaz.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- G — K5 hazırlığı: get_distribution_roster/get_rollover_roster
-- 'guardian_ids' (iki velili çocuk uzunluk 2 sıralı, velisiz '{}') ve
-- 'family_key' ESKİ değerini (en küçük guardian_id) koruyor.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g129_jwt('aaaa1290-0000-0000-0000-000000000001');

create temp table g129_droster as
select public.get_distribution_roster(jsonb_build_object(
  'organization_id','12900000-0000-0000-0000-000000000001','academic_year','2026-2027')) as r;
create temp table g129_rroster as
select public.get_rollover_roster(jsonb_build_object(
  'organization_id','12900000-0000-0000-0000-000000000001')) as r;
reset role;

select is(
  (select c->'guardian_ids' from g129_droster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000701'),
  jsonb_build_array('12900000-0000-0000-0000-000000000601','12900000-0000-0000-0000-000000000602'),
  'G1: get_distribution_roster guardian_ids (iki velili, sıralı)'); -- 48
select is(
  (select c->>'family_key' from g129_droster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000701'),
  '12900000-0000-0000-0000-000000000601', 'G2: get_distribution_roster family_key ESKİ değer (en küçük guardian_id)'); -- 49
select is(
  (select c->'guardian_ids' from g129_droster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000702'),
  jsonb_build_array()::jsonb, 'G3: get_distribution_roster guardian_ids velisiz çocukta boş dizi'); -- 50
select is(
  (select c->'guardian_ids' from g129_rroster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000701'),
  jsonb_build_array('12900000-0000-0000-0000-000000000601','12900000-0000-0000-0000-000000000602'),
  'G4: get_rollover_roster guardian_ids (iki velili, sıralı)'); -- 51
select is(
  (select c->>'family_key' from g129_rroster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000701'),
  '12900000-0000-0000-0000-000000000601', 'G5: get_rollover_roster family_key ESKİ değer (en küçük guardian_id)'); -- 52
select is(
  (select c->'guardian_ids' from g129_rroster, jsonb_array_elements(r->'cocuklar') as c where c->>'child_id' = '12900000-0000-0000-0000-000000000702'),
  jsonb_build_array()::jsonb, 'G6: get_rollover_roster guardian_ids velisiz çocukta boş dizi'); -- 53

-- ════════════════════════════════════════════════════════════════════
-- H — parent.invited_bulk denetim satırı (H1/H2): Y5-1'de üreticisi
-- create_parent_invitations_bulk düştüğü için iki iddia kalktı.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- I — ACL: anon rolüyle yeni/değişen fonksiyonlara execute YOK.
-- (I4 — create_parent_invitations_bulk — Y5-1'de işlevle birlikte kalktı.)
-- ════════════════════════════════════════════════════════════════════
select ok(not has_function_privilege('anon','public.import_children(jsonb)','execute'),
  'I1: anon import_children execute YOK'); -- 56
select ok(not has_function_privilege('anon','public.get_distribution_roster(jsonb)','execute'),
  'I2: anon get_distribution_roster execute YOK'); -- 57
select ok(not has_function_privilege('anon','public.get_rollover_roster(jsonb)','execute'),
  'I3: anon get_rollover_roster execute YOK'); -- 58

select * from finish();
rollback;
