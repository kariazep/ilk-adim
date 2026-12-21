-- G21 Faz 2-B — rota entegrasyonu testleri: assign_route_driver/
-- unassign_route_driver (YENİ) + save_service_route (driverId eki) +
-- get_child_route_info (drivers köprüsü; Y5-2'de işlevle birlikte kalktı). Kaynak: G21 Faz 2-B görev kartı
-- (Opus) ADIM 2 + Opus incelemesi (D1/D2/MİNÖR-1/MİNÖR-2/MİNÖR-3
-- düzeltmeleri). İskelet: 55_driver_rpc.sql (iki-org fikstürü + ACL kalıbı),
-- 39_service_routes.sql (ÜÇ KAPI negatif assert biçimi — bu pgTAP dosyası
-- onun YERİNE geçmez, ONU TAMAMLAR).
--
-- G34 Görev D3 (F16) — eski `driver_staff_id` köprüsü SÖKÜLDÜ (kolonun
-- kendisi silindi, 20260827160000_g34_sofor_eski_kopru_sokum.sql): eski D
-- bölümünün "GERİ UYUM (driverStaffId yolu)" testleri (3 assert) ve F
-- bölümünün "driver_id NULL + driver_staff_id dolu → GERİ UYUM" testi (1
-- assert) KALDIRILDI — o davranışın kendisi artık YOK. D bölümünün
-- "driverId GÖNDERİLMEDİĞİNDE mevcut driver_id KORUNUR" testleri (2 assert,
-- driver_staff_id'den BAĞIMSIZ) KORUNDU. plan() 63'ten 59'a düştü.
--
-- Dosya numarası: 56 (son dosya bu daldaki 55_driver_rpc.sql idi).

begin;
create extension if not exists pgtap with schema extensions;
select plan(50); -- Y2-2: 59→58 — "assign_route_driver: aktif abonelik yoksa abonelik_yok" iddiası kalktı (abonelik kapısı söküldü) · Y5-2: 58→52 — get_child_route_info düştü; F bölümü (48-51) ve iki ACL iddiası (58, 59) kalktı · Y5-4b: 52→50 — rol dışı üyelik süpürmesi: teacher56 ve veli56 hesapları ile üyelikleri, teacher56 ile koşan (1) ve (20) silindi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- Org A56 (iki lokasyonlu L1/L2): owner56(owner) + adminL1-56(admin; Y5-4'ten
--   beri iki kampüsü de görür). Y5-4b: teacher56(teacher) ve veli56(parent)
--   kalktı; child56 ve velisi (guardians satırı) fikstürde durur.
-- Org B56 (tek lokasyonlu LB): ownerB56(owner) — çapraz-kiracı hedefi.
-- Şoförler: driverL1a/driverL1b (A56,L1,active) — B bölümünün kapat-aç
--   hedefi; driverL2 (A56,L2,active) — ikinci-kapı hedefi; driverL1Pasif
--   (A56,L1,status=inactive); driverL1Expired (A56,L1,active,
--   license_expires_at GEÇMİŞ — "belge engel değil" kanıtı); driverB
--   (B56,LB,active) — çapraz-org hedefi.
-- Rotalar: rotaL1/rotaL2 (A56,aktif), rotaL1Pasif (A56,L1,pasif), rotaB56
--   (B56,aktif — B56'nın ÖNCEDEN kurulu bir asil ataması var, C2'nin hedefi),
--   rotaDExisting (A56,L1,aktif, driver_id ÖNCEDEN driverL1b'ye kurulu —
--   D4/D5'in "korunur" hedefi), rotaF56 (A56,L1,aktif,phone dolu,
--   driver_id=driverL1a — F bölümünün hedefi, child56'ya atanmış). rotaD1Fix/
--   rotaMinor1: Opus incelemesi düzeltme testlerinin özel rotaları (mevcut
--   akışlarla karışmasın diye AYRI).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa56-0000-0000-0000-000000000001','authenticated','authenticated','owner-a56@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb56-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-56@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd56-0000-0000-0000-000000000001','authenticated','authenticated','owner-b56@test.local', now());

insert into organizations (id, name, slug) values
  ('56101010-1010-1010-1010-101010101011','Okul A56','okul-a56-test'),
  ('56101010-1010-1010-1010-101010101012','Okul B56','okul-b56-test');

delete from locations where organization_id in (
  '56101010-1010-1010-1010-101010101011','56101010-1010-1010-1010-101010101012'
);

insert into locations (id, organization_id, name) values
  ('56201010-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','Kampus 1 A56'),
  ('56201010-0000-0000-0000-000000000002','56101010-1010-1010-1010-101010101011','Kampus 2 A56'),
  ('56201010-0000-0000-0000-000000000003','56101010-1010-1010-1010-101010101012','Kampus B56');

insert into organization_members (organization_id, user_id, role, status) values
  ('56101010-1010-1010-1010-101010101011','aaaaaa56-0000-0000-0000-000000000001','owner','active'),
  ('56101010-1010-1010-1010-101010101011','bbbbbb56-0000-0000-0000-000000000001','admin','active'),
  ('56101010-1010-1010-1010-101010101012','dddddd56-0000-0000-0000-000000000001','owner','active');

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok; adminL1-56
-- adı tarihseldir — kurucu ve yönetici okulun BÜTÜN kampüslerini görür.

insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('56901000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','Personel Servis 56','servis','tam-gun',true,'56201010-0000-0000-0000-000000000001');

insert into drivers (id, organization_id, location_id, name, status) values
  ('56601000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','56201010-0000-0000-0000-000000000001','Sofor56 L1A','active'),
  ('56601000-0000-0000-0000-000000000002','56101010-1010-1010-1010-101010101011','56201010-0000-0000-0000-000000000001','Sofor56 L1B','active'),
  ('56601000-0000-0000-0000-000000000003','56101010-1010-1010-1010-101010101011','56201010-0000-0000-0000-000000000002','Sofor56 L2','active'),
  ('56601000-0000-0000-0000-000000000004','56101010-1010-1010-1010-101010101011','56201010-0000-0000-0000-000000000001','Sofor56 Pasif','inactive'),
  ('56601000-0000-0000-0000-000000000006','56101010-1010-1010-1010-101010101012','56201010-0000-0000-0000-000000000003','Sofor56 B','active');
insert into drivers (id, organization_id, location_id, name, status, license_expires_at) values
  ('56601000-0000-0000-0000-000000000005','56101010-1010-1010-1010-101010101011','56201010-0000-0000-0000-000000000001','Sofor56 Suresi Dolmus','active','2020-01-01');

insert into service_routes (id, organization_id, name, active, location_id) values
  ('56801000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','RotaL1',true,'56201010-0000-0000-0000-000000000001'),
  ('56801000-0000-0000-0000-000000000002','56101010-1010-1010-1010-101010101011','RotaL2',true,'56201010-0000-0000-0000-000000000002'),
  ('56801000-0000-0000-0000-000000000003','56101010-1010-1010-1010-101010101011','RotaL1Pasif',false,'56201010-0000-0000-0000-000000000001'),
  ('56801000-0000-0000-0000-000000000004','56101010-1010-1010-1010-101010101012','RotaB56',true,'56201010-0000-0000-0000-000000000003');
insert into service_routes (id, organization_id, name, active, location_id, driver_id) values
  ('56801000-0000-0000-0000-000000000005','56101010-1010-1010-1010-101010101011','RotaDExisting',true,'56201010-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000002');
insert into service_routes (id, organization_id, name, active, location_id, driver_id, phone) values
  ('56801000-0000-0000-0000-000000000006','56101010-1010-1010-1010-101010101011','RotaF56',true,'56201010-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000001','05559998877');
insert into service_routes (id, organization_id, name, active, location_id) values
  ('56801000-0000-0000-0000-000000000007','56101010-1010-1010-1010-101010101011','RotaD1Fix',true,'56201010-0000-0000-0000-000000000001'),
  ('56801000-0000-0000-0000-000000000008','56101010-1010-1010-1010-101010101011','RotaMinor1',true,'56201010-0000-0000-0000-000000000001');

insert into driver_route_assignments (id, organization_id, route_id, driver_id, role, assigned_by) values
  ('56701000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101012','56801000-0000-0000-0000-000000000004','56601000-0000-0000-0000-000000000006','asil','dddddd56-0000-0000-0000-000000000001');

insert into children (id, organization_id, first_name, last_name, birth_date, service_route_id, location_id) values
  ('56311000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','Cocuk','Elliati','2021-01-01','56801000-0000-0000-0000-000000000006','56201010-0000-0000-0000-000000000001');

insert into guardians (id, organization_id, full_name, phone) values
  ('56321000-0000-0000-0000-000000000001','56101010-1010-1010-1010-101010101011','Veli Elliati','+905550005656');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('56101010-1010-1010-1010-101010101011','56311000-0000-0000-0000-000000000001','56321000-0000-0000-0000-000000000001','anne', true);

-- ════════════════════════════════════════════════════════════════════
-- A. assign_route_driver kapıları.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (1) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- Y2-2: "assign_route_driver: aktif abonelik yoksa abonelik_yok" (2) iddiası kalktı — abonelik kapısı söküldü; Y2-4: abonelik fikstürü
-- (satırın silinip yeniden eklenmesi) tablolarla birlikte kalktı.
select throws_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000001','gecersiz')$$,
  'P0001', 'gecersiz_girdi', 'assign_route_driver: gecersiz rol gecersiz_girdi ile reddedilir');                                    -- 3
select throws_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000004','56601000-0000-0000-0000-000000000001','asil')$$,
  'P0001', 'gecersiz_girdi', 'assign_route_driver: baska orgun rotasi (rotaB56) gecersiz_girdi ile reddedilir');                    -- 4
select throws_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000003','56601000-0000-0000-0000-000000000001','asil')$$,
  'P0001', 'gecersiz_durum', 'assign_route_driver: pasif rotaya atama gecersiz_durum ile reddedilir');                              -- 5
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb56-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- Y5-4: rotaL2 + driverL2 bu dosyada baska hicbir assert'te kullanilmaz —
-- pozitif cagrinin yan etkisi sonraki sayimlara dokunmaz.
select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000002','56601000-0000-0000-0000-000000000003','asil');
select results_eq(
  $$select count(*)::int from driver_route_assignments
     where route_id = '56801000-0000-0000-0000-000000000002' and driver_id = '56601000-0000-0000-0000-000000000003'
       and role = 'asil' and unassigned_at is null$$,
  array[1], 'Y5-4 kampus: assign_route_driver adminL1-56 obur kampusteki rotaL2 ye driverL2 yi atar');                             -- 6
-- Y5-4: ikinci kapi (sofor) artik BASKA OKULUN soforuyle sinanir; rotaL1'e
-- pozitif atama, B bolumunun rotaL1 uzerine kurdugu atama zincirine
-- (driver_id, acik asil satir, audit) fazladan bir adim eklerdi.
select throws_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000006','asil')$$,
  'P0001', 'gecersiz_girdi', 'Y5-4 kampus: assign_route_driver adminL1-56 BASKA OKULUN soforunu (driverB) atayamaz (ikinci kapi)');  -- 7
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000004','asil')$$,
  'P0001', 'gecersiz_durum', 'assign_route_driver: pasif (inactive) sofor atanamaz gecersiz_durum');                                -- 8
select lives_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000005','yedek')$$,
  'assign_route_driver: suresi dolmus belgeli (license_expires_at gecmis) sofor ATANABILIR (belge engel degil)');                  -- 9
reset role;

-- ════════════════════════════════════════════════════════════════════
-- B. Kapat-aç davranışı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  select public.assign_route_driver(
    '56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001',
    '56601000-0000-0000-0000-000000000001','asil'
  ) into v_id;
  perform set_config('pgtap.assign_l1a_id', v_id::text, false);
end;
$$;
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000001'$$,
  $$values ('56601000-0000-0000-0000-000000000001'::uuid)$$,
  'assign_route_driver: driverL1a asil atanir, service_routes.driver_id senkronlanir');                                            -- 10

do $$
declare v_id uuid;
begin
  select public.assign_route_driver(
    '56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001',
    '56601000-0000-0000-0000-000000000002','asil'
  ) into v_id;
  perform set_config('pgtap.assign_l1b_id', v_id::text, false);
end;
$$;
select ok(
  (select unassigned_at is not null from driver_route_assignments where id = current_setting('pgtap.assign_l1a_id')::uuid),
  'assign_route_driver: yeni asil atandiginda ESKI asil satiri (driverL1a) KAPATILIR');                                             -- 11
select ok(
  (select unassigned_at is null from driver_route_assignments where id = current_setting('pgtap.assign_l1b_id')::uuid),
  'assign_route_driver: YENI asil satiri (driverL1b) ACIK kalir');                                                                  -- 12
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000001'$$,
  $$values ('56601000-0000-0000-0000-000000000002'::uuid)$$,
  'assign_route_driver: service_routes.driver_id YENI asil (driverL1b) ile guncellendi');                                          -- 13
select results_eq(
  $$select count(*)::int from driver_route_assignments
     where route_id = '56801000-0000-0000-0000-000000000001' and role='asil' and unassigned_at is null$$,
  array[1], 'assign_route_driver: rotada ACIK asil satir sayisi tam 1');                                                            -- 14
select lives_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001','56601000-0000-0000-0000-000000000001','yedek')$$,
  'assign_route_driver: kapali asil sonrasi ayni sofor (driverL1a) yedek olarak ATANABILIR');                                       -- 15
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000001'$$,
  $$values ('56601000-0000-0000-0000-000000000002'::uuid)$$,
  'assign_route_driver: yedek atama service_routes.driver_id yi DEGISTIRMEZ (hala driverL1b)');                                     -- 16

do $$
declare v_id uuid;
begin
  select public.assign_route_driver(
    '56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000001',
    '56601000-0000-0000-0000-000000000002','asil'
  ) into v_id;
  perform set_config('pgtap.assign_l1b_id_2', v_id::text, false);
end;
$$;
select is(
  current_setting('pgtap.assign_l1b_id_2'), current_setting('pgtap.assign_l1b_id'),
  'assign_route_driver: ayni (rota,sofor,rol) ikinci cagri idempotent - AYNI id doner');                                            -- 17
select results_eq(
  $$select count(*)::int from driver_route_assignments
     where route_id = '56801000-0000-0000-0000-000000000001' and driver_id = '56601000-0000-0000-0000-000000000002' and role='asil'$$,
  array[1], 'assign_route_driver: idempotent cagri YENI satir OLUSTURMAZ (toplam hala 1)');                                         -- 18
select ok(
  (select diff = jsonb_build_object('route_id', '56801000-0000-0000-0000-000000000001'::uuid,
                                     'driver_id', '56601000-0000-0000-0000-000000000002'::uuid, 'role', 'asil')
   from audit_log where organization_id='56101010-1010-1010-1010-101010101011'
     and action='driver.route_assigned' and entity_id='56601000-0000-0000-0000-000000000002'),
  'assign_route_driver: audit_log driver.route_assigned diff TAM {route_id,driver_id,role} tasir');                                 -- 19
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C. unassign_route_driver.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (20) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.unassign_route_driver('56101010-1010-1010-1010-101010101011', '56701000-0000-0000-0000-000000000001')$$,
  'P0001', 'gecersiz_girdi', 'unassign_route_driver: baska orgun (B56) atama satiri gecersiz_girdi ile reddedilir');                -- 21
select throws_ok(
  format($$select public.unassign_route_driver('56101010-1010-1010-1010-101010101011', %L)$$,
    current_setting('pgtap.assign_l1a_id')),
  'P0001', 'gecersiz_durum', 'unassign_route_driver: zaten kapali satir tekrar kapatilamaz gecersiz_durum');                        -- 22
select lives_ok(
  $$select public.unassign_route_driver('56101010-1010-1010-1010-101010101011',
    (select id from driver_route_assignments where route_id='56801000-0000-0000-0000-000000000001'
       and driver_id='56601000-0000-0000-0000-000000000001' and role='yedek' and unassigned_at is null))$$,
  'unassign_route_driver: acik yedek atama basariyla kapatilir');                                                                   -- 23
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000001'$$,
  $$values ('56601000-0000-0000-0000-000000000002'::uuid)$$,
  'unassign_route_driver: yedek kapatildiginda service_routes.driver_id DOKUNULMAZ (hala driverL1b)');                              -- 24
select lives_ok(
  format($$select public.unassign_route_driver('56101010-1010-1010-1010-101010101011', %L)$$,
    current_setting('pgtap.assign_l1b_id')),
  'unassign_route_driver: acik asil (driverL1b) basariyla kapatilir');                                                              -- 25
select ok(
  (select unassigned_at is not null from driver_route_assignments where id = current_setting('pgtap.assign_l1b_id')::uuid),
  'unassign_route_driver: kapatilan asil satirin unassigned_at i DOLU');                                                            -- 26
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000001'$$,
  $$values (null::uuid)$$,
  'unassign_route_driver: acik asil kapatilinca service_routes.driver_id NULL olur');                                               -- 27
select ok(
  (select diff = jsonb_build_object('route_id', '56801000-0000-0000-0000-000000000001'::uuid,
                                     'driver_id', '56601000-0000-0000-0000-000000000002'::uuid, 'role', 'asil')
   from audit_log where organization_id='56101010-1010-1010-1010-101010101011'
     and action='driver.route_unassigned' and entity_id='56601000-0000-0000-0000-000000000002'),
  'unassign_route_driver: audit_log driver.route_unassigned diff TAM {route_id,driver_id,role} tasir');                             -- 28
reset role;

-- MİNÖR-1 (Opus incelemesi) — "yalnizca hala o soforse NULL'la" dalinin
-- pozitif kaniti: asil kapatilmadan ONCE service_routes.driver_id BASKA bir
-- sofore cevrilirse (senkron-disi durum), unassign bu alani DEGISTIRMEMELI.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  select public.assign_route_driver(
    '56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000008',
    '56601000-0000-0000-0000-000000000001','asil'
  ) into v_id;
  perform set_config('pgtap.minor1_assign_id', v_id::text, false);
end;
$$;
reset role;

update service_routes set driver_id = '56601000-0000-0000-0000-000000000002'
 where id = '56801000-0000-0000-0000-000000000008';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.unassign_route_driver('56101010-1010-1010-1010-101010101011', %L)$$,
    current_setting('pgtap.minor1_assign_id')),
  'unassign_route_driver: MINOR-1 - artik service_routes.driver_id ile eslesmeyen asil satiri yine de basariyla kapatilir');        -- 29
reset role;
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000008'$$,
  $$values ('56601000-0000-0000-0000-000000000002'::uuid)$$,
  'unassign_route_driver: MINOR-1 - service_routes.driver_id ARTIK O SOFOR OLMADIGINDAN DEGISMEDEN kalir (yalniz-o-soforse guard kaniti)'); -- 30

-- ════════════════════════════════════════════════════════════════════
-- D. save_service_route — driverId anahtarı GÖNDERİLMEDİĞİNDE mevcut
--    driver_id KORUNUR (kısmi güncelleme sözleşmesi, driver_staff_id'den
--    BAĞIMSIZ — G34 Görev D3 sökümünden ETKİLENMEDİ).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_service_route('56101010-1010-1010-1010-101010101011', '56801000-0000-0000-0000-000000000005',
    '{"name":"RotaDExisting Guncel","active":true}'::jsonb)$$,
  'save_service_route: mevcut rotayi driverId GONDERMEDEN guncelleme basarili');                                                    -- 31
select results_eq(
  $$select driver_id from service_routes where id = '56801000-0000-0000-0000-000000000005'$$,
  $$values ('56601000-0000-0000-0000-000000000002'::uuid)$$,
  'save_service_route: driverId GONDERILMEYEN guncellemede mevcut driver_id KORUNUR (silinmez)');                                   -- 32
reset role;

-- ════════════════════════════════════════════════════════════════════
-- E. save_service_route YENİ yol (driverId).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  select public.save_service_route(
    '56101010-1010-1010-1010-101010101011', null,
    '{"name":"RotaE56","active":true,"driverId":"56601000-0000-0000-0000-000000000001","locationId":"56201010-0000-0000-0000-000000000001"}'::jsonb
  ) into v_id;
  perform set_config('pgtap.route_e1_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.route_e1_id', true) is not null,
  'save_service_route: driverId ile YENI kayit basarili');                                                                          -- 33
select results_eq(
  format($$select driver_id from service_routes where id = %L$$, current_setting('pgtap.route_e1_id')::uuid),
  $$values ('56601000-0000-0000-0000-000000000001'::uuid)$$,
  'save_service_route: driverId ile kayitta service_routes.driver_id dolar');                                                       -- 34
select results_eq(
  format($$select count(*)::int from driver_route_assignments
     where route_id = %L and driver_id = '56601000-0000-0000-0000-000000000001' and role='asil' and unassigned_at is null$$,
    current_setting('pgtap.route_e1_id')::uuid),
  array[1], 'save_service_route: driverId ile kayitta BIR asil atama satiri OLUSUR');                                               -- 35
select ok(
  -- G34 Görev D3 (F16) sonrası diff'in temel anahtarları YALNIZ route_id/
  -- active — eski `driver_staff_id` anahtarı KALKTI (kolonun kendisi
  -- silindi). `driver_id` KOŞULLUDUR (driverId anahtarı p_data'da VARSA).
  (select diff = jsonb_build_object('route_id', current_setting('pgtap.route_e1_id')::uuid, 'active', true,
                                     'driver_id', '56601000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='56101010-1010-1010-1010-101010101011'
     and action='service_route.saved' and entity_id=current_setting('pgtap.route_e1_id')::uuid),
  'save_service_route: driverId gonderilen kayitta audit diff driver_id anahtarini TASIR');                                         -- 36
select throws_ok(
  $$select public.save_service_route('56101010-1010-1010-1010-101010101011', null,
    '{"name":"RotaEHata1","active":true,"driverId":"56601000-0000-0000-0000-000000000006","locationId":"56201010-0000-0000-0000-000000000001"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_service_route: baska orgun soforu (driverB) gecersiz_girdi ile reddedilir');                     -- 37
select throws_ok(
  $$select public.save_service_route('56101010-1010-1010-1010-101010101011', null,
    '{"name":"RotaEHata2","active":true,"driverId":"56601000-0000-0000-0000-000000000004","locationId":"56201010-0000-0000-0000-000000000001"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_service_route: pasif (inactive) sofor gecersiz_girdi ile reddedilir');                           -- 38
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.save_service_route('56101010-1010-1010-1010-101010101011', null,
    '{"name":"RotaEHata3","active":true,"driverId":"56601000-0000-0000-0000-000000000003","locationId":"56201010-0000-0000-0000-000000000001"}'::jsonb);
reset role;
select results_eq(
  $$select count(*)::int from service_routes
     where organization_id = '56101010-1010-1010-1010-101010101011' and name = 'RotaEHata3'
       and driver_id = '56601000-0000-0000-0000-000000000003'$$,
  array[1], 'Y5-4 kampus: save_service_route adminL1-56 obur kampusteki driverL2 yi soforu olarak kaydeder');                       -- 39

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa56-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($$select public.save_service_route('56101010-1010-1010-1010-101010101011', %L,
    '{"name":"RotaE56","active":true,"driverId":null}'::jsonb)$$, current_setting('pgtap.route_e1_id')::uuid),
  'save_service_route: driverId:null gonderilerek sofor KALDIRILIR (basarili)');                                                    -- 40
select results_eq(
  format($$select count(*)::int from driver_route_assignments
     where route_id = %L and driver_id = '56601000-0000-0000-0000-000000000001' and role='asil' and unassigned_at is null$$,
    current_setting('pgtap.route_e1_id')::uuid),
  array[0], 'save_service_route: driverId:null sonrasi ACIK asil satir KAPANIR');                                                   -- 41
-- MİNÖR-3 (Opus incelemesi) — driverId:null sonrasi service_routes.driver_id
-- ANLASI NULL oldugunun DOGRUDAN kaniti (yukaridaki 41 yalnizca atama
-- satirini kontrol ediyordu, koprunun kendisini degil).
select results_eq(
  format($$select driver_id from service_routes where id = %L$$, current_setting('pgtap.route_e1_id')::uuid),
  $$values (null::uuid)$$,
  'save_service_route: driverId:null sonrasi service_routes.driver_id DOGRUDAN NULL olur (MINOR-3)');                              -- 42
select ok(
  (select diff = jsonb_build_object('route_id', current_setting('pgtap.route_e1_id')::uuid, 'active', true,
                                     'driver_id', null::uuid)
   from audit_log where organization_id='56101010-1010-1010-1010-101010101011'
     and action='service_route.saved' and entity_id=current_setting('pgtap.route_e1_id')::uuid
     and diff->>'active' = 'true' and (diff->'driver_id') = 'null'::jsonb),
  'save_service_route: driverId:null sonrasi audit diffte driver_id:null GORUNUR (anahtar var, deger null)');                      -- 43

-- D1 (Opus incelemesi) — onceden YEDEK atanmis bir soforun save_service_
-- route ile driverId (asil) yapilmasi, ACIK yedek satirini da kapatmali —
-- yoksa iki acik satir (driver_route_assignments_acik_idx) ham 23505 atardi.
select lives_ok(
  $$select public.assign_route_driver('56101010-1010-1010-1010-101010101011','56801000-0000-0000-0000-000000000007','56601000-0000-0000-0000-000000000001','yedek')$$,
  'D1 fixture: driverL1a rotaD1Fix e yedek olarak atanir (on kosul)');                                                              -- 44
select lives_ok(
  $$select public.save_service_route('56101010-1010-1010-1010-101010101011', '56801000-0000-0000-0000-000000000007',
    '{"name":"RotaD1Fix","active":true,"driverId":"56601000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'save_service_route: onceden YEDEK atanmis sofor driverId ile asil yapilinca ham 23505 ATMAZ (D1 duzeltmesi)');                   -- 45
select results_eq(
  $$select count(*)::int from driver_route_assignments
     where route_id = '56801000-0000-0000-0000-000000000007' and driver_id = '56601000-0000-0000-0000-000000000001' and unassigned_at is null$$,
  array[1], 'save_service_route: D1 sonrasi (rota,sofor) icin ACIK satir sayisi TAM 1 (rolden bagimsiz)');                          -- 46
select is(
  (select role from driver_route_assignments
     where route_id = '56801000-0000-0000-0000-000000000007' and driver_id = '56601000-0000-0000-0000-000000000001' and unassigned_at is null),
  'asil', 'save_service_route: D1 sonrasi acik satirin rolu asil');                                                                 -- 47
reset role;

-- Y5-2: F bölümü (get_child_route_info, 48-51) işlevle birlikte kalktı.

-- ════════════════════════════════════════════════════════════════════
-- G. ACL kilidi (55_driver_rpc.sql F bölümü kalıbı AYNEN).
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon','public.assign_route_driver(uuid,uuid,uuid,text)','execute'),
  false, 'ACL: anon assign_route_driver cagiramaz');                                                                                -- 52
select is(has_function_privilege('service_role','public.assign_route_driver(uuid,uuid,uuid,text)','execute'),
  true, 'ACL: service_role assign_route_driver cagirabilir');                                                                       -- 53
select is(has_function_privilege('anon','public.unassign_route_driver(uuid,uuid)','execute'),
  false, 'ACL: anon unassign_route_driver cagiramaz');                                                                              -- 54
select is(has_function_privilege('service_role','public.unassign_route_driver(uuid,uuid)','execute'),
  true, 'ACL: service_role unassign_route_driver cagirabilir');                                                                     -- 55
select is(has_function_privilege('anon','public.save_service_route(uuid,uuid,jsonb)','execute'),
  false, 'ACL: anon save_service_route cagiramaz');                                                                                 -- 56
select is(has_function_privilege('service_role','public.save_service_route(uuid,uuid,jsonb)','execute'),
  true, 'ACL: service_role save_service_route cagirabilir');                                                                        -- 57
-- Y5-2: get_child_route_info ACL iddiaları (58, 59) işlevle birlikte kalktı.

select * from finish();
rollback;
