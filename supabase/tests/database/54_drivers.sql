-- G21 Faz 1 — drivers/driver_route_assignments/driver_documents şeması +
-- service_routes.driver_id köprüsü + backfill idempotenliği testleri.
-- Kaynak: G21 Faz 1 görev kartı (Opus) DOĞRULAMA + ADIM 3 + Opus incelemesi
-- (D1/D2/D3 düzeltmeleri). İskelet: 39_service_routes.sql (iki-org fikstürü +
-- değişmezlik üçlüsü kalıbı), 46_lokasyon_izolasyon.sql (iki-lokasyon
-- fikstürü + negatif izolasyon kalıbı, "Merkez" silme deseni),
-- 25_subscriptions_select_genisletme.sql (Y2-4'te silindi) (kolon-grant reddi assert'i,
-- throws_ok 4-argümanlı biçim), 12_dashboard.sql/22_consents.sql (anon
-- kilidi kalıbı — `set local role anon`).
--
-- Dosya numarası: 54 (son dosya bu daldaki 52_kampus_parametre.sql idi; 53
-- fix/g09-medya-anon dalında dolu, çakıştırılmadı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(56); -- Y5-4b: 60→56 — rol dışı üyelik süpürmesi: teacher54 ve veli54 hesapları ile üyelikleri, onlarla koşan (51) ve O bölümü (58-60) silindi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). SIRA: users → org (S1'in ürettiği
-- otomatik "Merkez" SİLİNİR) → L1/L2/LB → organization_members (user_locations
-- adımı Y5-4'te kalktı) → drivers (L1/L2/LB) → service_routes (rotaA) →
-- driver_route_assignments/driver_documents (driverL2 üzerinde).
--
-- Org A54: owner54(owner) + adminL1-54(admin; "yalnız L1" ataması Y5-4'te kalktı).
--   Y5-4b: teacher54 (tek-dal transport.manage kanıtı) kalktı.
-- Org B54: ownerB54(owner) — çapraz-kiracı izolasyon hedefi.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa54-0000-0000-0000-000000000001','authenticated','authenticated','owner-a54@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb54-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-54@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd54-0000-0000-0000-000000000001','authenticated','authenticated','owner-b54@test.local', now());

insert into organizations (id, name, slug) values
  ('54101010-1010-1010-1010-101010101011','Okul A54','okul-a54-test'),
  ('54101010-1010-1010-1010-101010101012','Okul B54','okul-b54-test');

-- S1 (20260812100000) her yeni org'a otomatik "Merkez" açıyor; bu dosyanın
-- sayım assertion'ları (I/J) KESİN lokasyon kurulumuna dayandığı için
-- (46_lokasyon_izolasyon.sql'in AYNI ilkesi) silinip kendi L1/L2/LB'si kuruluyor.
delete from locations where organization_id in (
  '54101010-1010-1010-1010-101010101011','54101010-1010-1010-1010-101010101012'
);

insert into locations (id, organization_id, name) values
  ('54201010-0000-0000-0000-000000000001','54101010-1010-1010-1010-101010101011','Kampus 1 A54'),
  ('54201010-0000-0000-0000-000000000002','54101010-1010-1010-1010-101010101011','Kampus 2 A54'),
  ('54201010-0000-0000-0000-000000000003','54101010-1010-1010-1010-101010101012','Kampus B54');

insert into organization_members (organization_id, user_id, role, status) values
  ('54101010-1010-1010-1010-101010101011','aaaaaa54-0000-0000-0000-000000000001','owner','active'),
  ('54101010-1010-1010-1010-101010101011','bbbbbb54-0000-0000-0000-000000000001','admin','active'),
  ('54101010-1010-1010-1010-101010101012','dddddd54-0000-0000-0000-000000000001','owner','active');

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok; kurucu ve
-- yönetici okulun BÜTÜN kampüslerini görür. adminL1-54 adı tarihseldir —
-- artık L1 ve L2'yi birlikte görür.

-- drivers (doğrudan-insert, postgres rolü — RLS bypass). location_id AÇIKÇA
-- verilir (S2 fill trigger'ına GÜVENİLMEZ — A54 iki aktif lokasyonlu, 3. dal
-- null döner).
insert into drivers (id, organization_id, location_id, name, national_id, status) values
  ('54601000-0000-0000-0000-000000000001','54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Sofor54 L1','12345678901','active');
insert into drivers (id, organization_id, location_id, name, status) values
  ('54601000-0000-0000-0000-000000000002','54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000002','Sofor54 L2','active'),
  ('54601000-0000-0000-0000-000000000003','54101010-1010-1010-1010-101010101012','54201010-0000-0000-0000-000000000003','Sofor54 B','active');

-- service_routes: rotaA (A54, L1) — driver_route_assignments/Bölüm C
-- fikstürünün hedefi. location_id AÇIKÇA verilir (aynı gerekçe).
insert into service_routes (id, organization_id, name, location_id) values
  ('54801000-0000-0000-0000-000000000001','54101010-1010-1010-1010-101010101011','RotaA54','54201010-0000-0000-0000-000000000001');

-- driver_route_assignments: driverL2 → rotaA (Katman B izolasyon hedefi —
-- driverL2'nin lokasyonu L2 olduğu için adminL1-54 bu satırı GÖREMEMELİ).
insert into driver_route_assignments (id, organization_id, route_id, driver_id, role) values
  ('54701000-0000-0000-0000-000000000001','54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000002','asil');

-- driver_documents: driverL2 için bir 'ehliyet' satırı (aynı izolasyon hedefi).
insert into driver_documents (id, organization_id, driver_id, doc_type) values
  ('54711000-0000-0000-0000-000000000001','54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000002','ehliyet');

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı — drivers.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','drivers','drivers tablosu var');                                                                        -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='drivers'),
  true, 'drivers RLS acik');                                                                                                        -- 2
select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and table_name='drivers'
       and column_name in (
         'organization_id','id','location_id','staff_id','name','national_id',
         'birth_date','phone','address','photo_path','license_class','license_no',
         'license_expires_at','src_no','src_expires_at','psycho_expires_at',
         'health_report_date','criminal_record_date','company','contract_start',
         'contract_end','status','notes','created_by','updated_by','created_at','updated_at'
       )$$,
  array[27], 'Yapi: drivers 27 kolonun tamami var');                                                                                -- 3
select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and table_name='drivers' and is_nullable='NO'
       and column_name in ('organization_id','location_id','name','status')$$,
  array[4], 'Yapi: drivers dort NOT NULL kolon (organization_id/location_id/name/status)');                                        -- 4
select ok(
  exists(select 1 from pg_constraint where conname='drivers_organization_id_location_id_fkey' and contype='f'),
  'Yapi: drivers bilesik FK (organization_id, location_id) -> locations var');                                                      -- 5
select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
          where c.relname='drivers' and t.tgname='set_location_default'),
  'Yapi: drivers set_location_default trigger var');                                                                                -- 6
select ok(
  exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
          where c.relname='drivers' and t.tgname='set_updated_at'),
  'Yapi: drivers set_updated_at trigger var');                                                                                      -- 7
select results_eq(
  $$select count(*)::int from pg_indexes
     where schemaname='public' and tablename='drivers'
       and indexname in ('drivers_organization_id_idx','drivers_org_status_idx',
         'drivers_organization_id_location_id_idx','drivers_staff_id_unique_idx')$$,
  array[4], 'Yapi: drivers uc indeks + kismi unique indeks var');                                                                   -- 8

-- ════════════════════════════════════════════════════════════════════
-- B. CHECK negatifleri (postgres rolunde — RLS/grant devre disi, yalniz
--    CHECK kisitlari test edilir).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into drivers (organization_id, location_id, name, status)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Test Sofor','gecersiz')$$,
  '23514', null, 'check: gecersiz status (drivers_status_check) reddedilir');                                                       -- 9
select throws_ok(
  $$insert into drivers (organization_id, location_id, name, national_id)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Test Sofor','123')$$,
  '23514', null, 'check: 3 haneli national_id (drivers_national_id_check) reddedilir');                                             -- 10
select throws_ok(
  $$insert into drivers (organization_id, location_id, name, national_id)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Test Sofor','1234567890a')$$,
  '23514', null, 'check: harfli national_id (drivers_national_id_check) reddedilir');                                               -- 11
select throws_ok(
  $$insert into drivers (organization_id, location_id, name)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','   ')$$,
  '23514', null, 'check: bos/whitespace name (drivers_name_check) reddedilir');                                                     -- 12
select throws_ok(
  format($$insert into drivers (organization_id, location_id, name)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001',%L)$$,
    repeat('a', 121)),
  '23514', null, 'check: 121 karakterlik name (drivers_name_check) reddedilir');                                                    -- 13
select throws_ok(
  $$insert into drivers (organization_id, location_id, name, contract_start, contract_end)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Test Sofor','2026-01-10','2026-01-01')$$,
  '23514', null, 'check: contract_end < contract_start (drivers_contract_range_check) reddedilir');                                 -- 14
select lives_ok(
  $$insert into drivers (organization_id, location_id, name, status)
    values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','Gecici Test Sofor','active')$$,
  'pozitif: national_id null kabul edilir (CHECK reddetmiyor)');                                                                    -- 15
-- Sonraki sayim assertion'larini (J3) etkilememesi icin gecici satir silinir.
delete from drivers where name = 'Gecici Test Sofor';

-- ════════════════════════════════════════════════════════════════════
-- C. driver_route_assignments — yapi + CHECK/unique negatifleri (postgres
--    rolunde).
-- ════════════════════════════════════════════════════════════════════
select has_table('public','driver_route_assignments','driver_route_assignments tablosu var');                                      -- 16
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='driver_route_assignments'),
  true, 'driver_route_assignments RLS acik');                                                                                       -- 17
select is_empty(
  $$select column_name from information_schema.columns
     where table_schema='public' and table_name='driver_route_assignments' and column_name='location_id'$$,
  'Yapi: driver_route_assignments location_id kolonu YOK (Katman B)');                                                              -- 18
select throws_ok(
  $$insert into driver_route_assignments (organization_id, route_id, driver_id, role)
    values ('54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000001','gecersiz')$$,
  '23514', null, 'check: gecersiz role reddedilir');                                                                                -- 19
select throws_ok(
  $$insert into driver_route_assignments (organization_id, route_id, driver_id, role)
    values ('54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000001','asil')$$,
  '23505', null, 'unique: ayni rotaya IKINCI acik asil atama reddedilir (driver_route_assignments_asil_idx)');                      -- 20
select throws_ok(
  $$insert into driver_route_assignments (organization_id, route_id, driver_id, role)
    values ('54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000002','yedek')$$,
  '23505', null, 'unique: ayni (route_id, driver_id) IKINCI acik satir reddedilir (driver_route_assignments_acik_idx)');            -- 21
-- Mevcut (rotaA, driverL2) acik atamasi KAPATILIR (unassigned_at doldurulur)
-- — sonraki assert'in "kapatilmis satir varken yeniden atama SERBEST"
-- iddiasini kanitlamak icin.
update driver_route_assignments set unassigned_at = now()
 where route_id = '54801000-0000-0000-0000-000000000001' and driver_id = '54601000-0000-0000-0000-000000000002';
select lives_ok(
  $$insert into driver_route_assignments (organization_id, route_id, driver_id, role)
    values ('54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000002','asil')$$,
  'kapatilmis satir varken ayni ciftin yeniden atanmasi SERBEST');                                                                  -- 22

-- ════════════════════════════════════════════════════════════════════
-- D. driver_documents — yapi + CHECK/unique negatifleri (postgres rolunde).
-- ════════════════════════════════════════════════════════════════════
select has_table('public','driver_documents','driver_documents tablosu var');                                                      -- 23
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='driver_documents'),
  true, 'driver_documents RLS acik');                                                                                               -- 24
select is_empty(
  $$select column_name from information_schema.columns
     where table_schema='public' and table_name='driver_documents' and column_name='location_id'$$,
  'Yapi: driver_documents location_id kolonu YOK (Katman B)');                                                                      -- 25
select throws_ok(
  $$insert into driver_documents (organization_id, driver_id, doc_type)
    values ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','gecersiz-slug')$$,
  '23514', null, 'check: gecersiz doc_type reddedilir');                                                                            -- 26
select lives_ok(
  $$insert into driver_documents (organization_id, driver_id, doc_type) values
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','ehliyet'),
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','src-belgesi'),
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','psikoteknik'),
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','saglik-raporu'),
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','adli-sicil'),
    ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','sozlesme')$$,
  'alti slugun hepsi kabul edilir');                                                                                                -- 27
select throws_ok(
  $$insert into driver_documents (organization_id, driver_id, doc_type)
    values ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000002','ehliyet')$$,
  '23505', null, 'unique(organization_id, driver_id, doc_type) ihlali reddedilir (driverL2 ehliyet fikstürüyle cakisir)');          -- 28

-- ════════════════════════════════════════════════════════════════════
-- E. service_routes — driver_id koprusu var; digger alanlar dokunulmadi.
--    G34 Görev D3 (F16) — eski `driver_staff_id` kolonu bu paketten SONRA
--    (20260827160000_g34_sofor_eski_kopru_sokum.sql) SİLİNDİ; asagidaki
--    kolon listesi artik ONU ICERMEZ (once alti kolon sayardi, simdi bes).
-- ════════════════════════════════════════════════════════════════════
select has_column('public','service_routes','driver_id','service_routes.driver_id kolonu var');                                    -- 29
select results_eq(
  $$select count(*)::int from information_schema.columns
     where table_schema='public' and table_name='service_routes'
       and column_name in ('name','plate','phone','capacity','active')$$,
  array[5], 'service_routes mevcut bes kolon hala var (driver_id disinda dokunulmadi)');                                            -- 30

-- ════════════════════════════════════════════════════════════════════
-- F. Degismezlik uclusu — uc tablonun her birinde INSERT/UPDATE/DELETE
--    grant seviyesinde reddedilir (owner54, authenticated).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into drivers (organization_id, location_id, name) values ('54101010-1010-1010-1010-101010101011','54201010-0000-0000-0000-000000000001','X')$$,
  '42501', 'permission denied for table drivers',
  'degismezlik: owner drivers e dogrudan INSERT edemez');                                                                           -- 31
select throws_ok(
  $$update drivers set status = 'inactive' where id = '54601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table drivers',
  'degismezlik: owner drivers i dogrudan UPDATE edemez');                                                                           -- 32
select throws_ok(
  $$delete from drivers where id = '54601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table drivers',
  'degismezlik: owner drivers ten dogrudan DELETE edemez');                                                                         -- 33
select throws_ok(
  $$insert into driver_route_assignments (organization_id, route_id, driver_id, role)
    values ('54101010-1010-1010-1010-101010101011','54801000-0000-0000-0000-000000000001','54601000-0000-0000-0000-000000000001','asil')$$,
  '42501', 'permission denied for table driver_route_assignments',
  'degismezlik: owner driver_route_assignments a dogrudan INSERT edemez');                                                          -- 34
select throws_ok(
  $$update driver_route_assignments set unassigned_at = now() where id = '54701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table driver_route_assignments',
  'degismezlik: owner driver_route_assignments i dogrudan UPDATE edemez');                                                          -- 35
select throws_ok(
  $$delete from driver_route_assignments where id = '54701000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table driver_route_assignments',
  'degismezlik: owner driver_route_assignments tan dogrudan DELETE edemez');                                                        -- 36
select throws_ok(
  $$insert into driver_documents (organization_id, driver_id, doc_type)
    values ('54101010-1010-1010-1010-101010101011','54601000-0000-0000-0000-000000000001','ehliyet')$$,
  '42501', 'permission denied for table driver_documents',
  'degismezlik: owner driver_documents a dogrudan INSERT edemez');                                                                  -- 37
select throws_ok(
  $$update driver_documents set is_submitted = true where id = '54711000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table driver_documents',
  'degismezlik: owner driver_documents i dogrudan UPDATE edemez');                                                                  -- 38
select throws_ok(
  $$delete from driver_documents where id = '54711000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table driver_documents',
  'degismezlik: owner driver_documents tan dogrudan DELETE edemez');                                                                -- 39
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G. Anon kilidi (Opus incelemesi D2) — anon rolu uc tablonun HICBIRINE
--    SELECT bile yapamaz (grant seviyesinde; F'nin anon karsiligi — F
--    authenticated'in YAZMA'sini, bu bolum anon'un OKUMA'sini bile
--    reddeder). `anon`'a hicbir grant verilmedigi icin (20260813100000
--    bolum 5, revoke all ... from anon) RLS'e ULASILMADAN grant
--    seviyesinde 42501 doner.
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}', true);
select throws_ok(
  $$select id from drivers$$,
  '42501', 'permission denied for table drivers',
  'anon: drivers e SELECT bile yapamaz');                                                                                           -- 40
select throws_ok(
  $$select id from driver_route_assignments$$,
  '42501', 'permission denied for table driver_route_assignments',
  'anon: driver_route_assignments a SELECT bile yapamaz');                                                                          -- 41
select throws_ok(
  $$select id from driver_documents$$,
  '42501', 'permission denied for table driver_documents',
  'anon: driver_documents a SELECT bile yapamaz');                                                                                  -- 42
reset role;

-- ════════════════════════════════════════════════════════════════════
-- H. Kolon-grant kaniti (owner54, authenticated) — national_id fiziksel
--    olarak kapali, izinli kolonlar regresyonsuz okunur.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select national_id from drivers where id = '54601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table drivers',
  'kolon-grant: owner national_id kolonunu SECEMEZ');                                                                               -- 43
select lives_ok(
  $$select name, status from drivers where organization_id = '54101010-1010-1010-1010-101010101011'$$,
  'kolon-grant: owner izinli kolonlari (name/status) OKUYABILIR (regresyon yok)');                                                  -- 44
reset role;

-- ════════════════════════════════════════════════════════════════════
-- I. Capraz-kiraci izolasyon.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is_empty(
  $$select id from drivers where id = '54601000-0000-0000-0000-000000000003'$$,
  'capraz-kiraci: owner54 org-B54 nin soforunu (driverB) GOREMEZ');                                                                 -- 45
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is_empty(
  $$select id from drivers where organization_id = '54101010-1010-1010-1010-101010101011'$$,
  'capraz-kiraci: ownerB54 org-A54 un soforlerini GOREMEZ');                                                                        -- 46
select results_eq(
  $$select count(*)::int from drivers where organization_id = '54101010-1010-1010-1010-101010101012'$$,
  array[1], 'capraz-kiraci: ownerB54 KENDI soforunu GORUR (simetri)');                                                              -- 47
reset role;

-- ════════════════════════════════════════════════════════════════════
-- J. Capraz-lokasyon izolasyon.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from drivers where id = '54601000-0000-0000-0000-000000000002'$$,
  array[1], 'Y5-4 kampus: adminL1-54 okulun obur kampusundeki driverL2 yi de GORUR');                                                -- 48
select results_eq(
  $$select count(*)::int from drivers where id = '54601000-0000-0000-0000-000000000001'$$,
  array[1], 'capraz-lokasyon: adminL1-54 driverL1 i GORUR');                                                                        -- 49
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from drivers where organization_id = '54101010-1010-1010-1010-101010101011'$$,
  array[2], 'capraz-lokasyon: owner54 A54 un IKI soforunu de GORUR');                                                               -- 50
reset role;

-- Y5-4b: (51) teacher54 "HIC sofor GOREMEZ" iddiasi silindi.

-- ════════════════════════════════════════════════════════════════════
-- K. Katman B turev gorunurluk — Y5-4'ten beri adminL1-54 okulun BUTUN
--    kampuslerini gorur; driverL2 uzerinden EXISTS suzgeci L2'ye bagli
--    satirlari da acar (sayilar fiksturden: atama 2, belge 1).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb54-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from driver_route_assignments where driver_id = '54601000-0000-0000-0000-000000000002'$$,
  array[2], 'Y5-4 kampus: adminL1-54 driverL2 nin IKI driver_route_assignments satirini (kapatilmis + yeniden atanmis) GORUR');     -- 52
select results_eq(
  $$select count(*)::int from driver_documents where driver_id = '54601000-0000-0000-0000-000000000002'$$,
  array[1], 'Y5-4 kampus: adminL1-54 driverL2 nin driver_documents satirini GORUR');                                                 -- 53
reset role;

-- ════════════════════════════════════════════════════════════════════
-- L. [SÖKÜLDÜ — G34 Görev D3 (F16)] Bu bölüm 20260813110000_g21_sofor_
--    backfill.sql'in idempotenlik/rol-degisim davranisini, o migration'in
--    gövdesini BURADA VERBATIM tekrar calistirarak (service_routes.
--    driver_staff_id okuyup/yazarak) test ediyordu. `driver_staff_id`
--    kolonu 20260827160000_g34_sofor_eski_kopru_sokum.sql ile SILINDI —
--    bu pgTAP dosyasi TÜM migration'lardan SONRA kosuyor, yani o kolon
--    artik service_routes'ta YOK; bu bölümün INSERT'leri (service_routes'a
--    driver_staff_id yazan) sema hatasiyla PATLARDI. Backfill'in KENDISI
--    tarihsel/degismez bir migration'dir (ONA DOKUNULMADI) ve idempotenlik
--    kaniti G21 doneminde bu dosyanin git tarihinde KORUNUR — coverage'i
--    BURADA YENIDEN KURMAK (silinen kolonla) anlamsiz oldugundan bölüm
--    KALDIRILDI (renumbered: eski 54-61 SÖKÜLDÜ, M/N asagida 54'ten baslar).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- M. Bilesik FK negatifi — A54'e ait bir sofor satirina B54'un lokasyonu
--    verilemez (capraz-kiraci lokasyon kacagi DB duzeyinde imkansiz).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$update drivers set location_id = '54201010-0000-0000-0000-000000000003' where id = '54601000-0000-0000-0000-000000000001'$$,
  '23503', null, 'bilesik FK: A54 soforune B54 nin lokasyonu (org uyumsuz) verilemez');                                             -- 54

-- ════════════════════════════════════════════════════════════════════
-- N. G21 Devir kapanışı A — `drivers.staff_id` bileşik FK'si
--    (20260813150000_g21_sofor_staff_bilesik_fk.sql). (a)/(b) yapı
--    kanıtları (postgres rolünde, katalog sorgusu); (c) kısıtın GERÇEKTEN
--    iş yaptığının kanıtı — org A54'ün bir şoförüne org B54'ün personelini
--    bağlamayı dener, HAM 23503 ile reddedilmeli.
-- ════════════════════════════════════════════════════════════════════
select ok(
  exists(select 1 from pg_constraint where conname='staff_members_organization_id_id_key' and contype='u'),
  'Yapi: staff_members (organization_id, id) UNIQUE kisiti var');                                                                    -- 55
select ok(
  exists(
    select 1 from pg_constraint
     where conname='drivers_organization_id_staff_id_fkey' and contype='f'
       and array_length(conkey,1) = 2
  ),
  'Yapi: drivers bilesik FK (organization_id, staff_id) -> staff_members var (iki kolonlu)');                                        -- 56

-- Capraz-org hedef icin org B54'e bir personel eklenir (mevcut fiksturde
-- B54'un staff_members satiri yoktu).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('54901000-0000-0000-0000-000000000004','54101010-1010-1010-1010-101010101012','PersonelB54','idari','tam-gun',true,'54201010-0000-0000-0000-000000000003');

select throws_ok(
  $$update drivers set staff_id = '54901000-0000-0000-0000-000000000004' where id = '54601000-0000-0000-0000-000000000001'$$,
  '23503', null, 'bilesik FK: A54 soforune B54 nin personeli (org uyumsuz) baglanamaz');                                             -- 57

-- ════════════════════════════════════════════════════════════════════
-- O. Veli kilidi (58-60) — Y5-4b: veli54 hesabi ve uyeligiyle birlikte
--    silindi (rol disi uyelik yalniz 147 duman dosyasinda).
-- ════════════════════════════════════════════════════════════════════

select * from finish();
rollback;
