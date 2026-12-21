-- G67-A/2 — 115_g67_yil_devri.sql. Spec §3.2; plan Dalga A.
-- Kalıp: 113_g66_sube_dagitimi.sql (fikstür + JWT rol geçişi, pg_temp
-- yardımcıları, throws_ok 4-argümanlı, "K4: her negatifin pozitif eşi AYNI
-- dosyada"). UUID öneki '1150' (113'ün '1130'uyla ÇAKIŞMAZ).
--
-- APPLY test satırları (D1..D7, D_YIL, izolasyon, zaten_devredildi) DOĞRUDAN
-- insert edilir (apply_academic_year_rollover'ın test ettiği asıl RPC bu
-- değil — yalnız hazır bir taslak üstünde çalışır); save_academic_year_
-- rollover'ın KENDİSİ yalnız SAVE bölümünde RPC olarak çağrılır (113 kalıbı,
-- görev kartı adımı).
--
-- Org1'in cari yılı yalnız BİR kez BAŞARIYLA devredilir (SUCCESS bölümü,
-- dosyanın sonunda) — çünkü başarılı her apply organization_settings'i
-- kalıcı olarak to_year'a taşır; bu yüzden TÜM 'yil_uyumsuz'/'zaten_
-- devredildi'/atomiklik testleri SUCCESS'ten ÖNCE, from_year='2026-2027'
-- hâlâ org1'in cari yılıyken çalışır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(79); -- Y5-4b: 81→79 — 8 ve 26 (teacher yetkisiz) iddiaları ile teacher üyeliği kalktı · Y3-4a: 80→79 — mfa_aal2_kapisi varlık iddiası (#4) düştü: politika katmanı söküldü · Y4-7: 79→81 — öğretmen kopyası staff_member_id birebir + is_lead korunur · Y5-3b: 81→81 — personel ve sınıf öğretmeni fikstürlerinden user_id çıktı (kolonlar düştü); kopya iddiaları (64, 64a, 64b) staff_member_id ile aynen durur

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1150-0000-0000-0000-000000000001','authenticated','authenticated','owner1-115@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbb1150-0000-0000-0000-000000000001','authenticated','authenticated','admin1-115@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1150-0000-0000-0000-000000000001','authenticated','authenticated','owner2-115@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeee1150-0000-0000-0000-000000000001','authenticated','authenticated','owner3-115@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffff1150-0000-0000-0000-000000000001','authenticated','authenticated','owner4-115@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aabb1150-0000-0000-0000-000000000001','authenticated','authenticated','owner5-115@test.local', now());

insert into organizations (id, name, slug) values
  ('11500000-0000-0000-0000-000000000001','Okul 115','okul-115-1-test'),
  ('11500000-0000-0000-0000-000000000002','Okul 115B','okul-115-2-test'),
  ('11500000-0000-0000-0000-000000000003','Okul 115C','okul-115-3-test'),
  ('11500000-0000-0000-0000-000000000004','Okul 115D','okul-115-4-test'),
  ('11500000-0000-0000-0000-000000000005','Okul 115E','okul-115-5-test');

insert into organization_members (organization_id, user_id, role) values
  ('11500000-0000-0000-0000-000000000001','aaaa1150-0000-0000-0000-000000000001','owner'),
  ('11500000-0000-0000-0000-000000000001','bbbb1150-0000-0000-0000-000000000001','admin'),
  ('11500000-0000-0000-0000-000000000002','dddd1150-0000-0000-0000-000000000001','owner'),
  ('11500000-0000-0000-0000-000000000003','eeee1150-0000-0000-0000-000000000001','owner'),
  ('11500000-0000-0000-0000-000000000004','ffff1150-0000-0000-0000-000000000001','owner'),
  ('11500000-0000-0000-0000-000000000005','aabb1150-0000-0000-0000-000000000001','owner');

-- Org1 ikinci kampüs (Y5-4: kampüs-hesap eşlemesi kalktı; admin1 her iki
-- kampüsü de görür).
insert into locations (id, organization_id, name) values
  ('11500000-0000-0000-0000-000000000102','11500000-0000-0000-0000-000000000001','Sube');

-- organization_settings — org1: cari yıl '2026-2027'. org4: AYNI ('zaten_
-- devredildi' senaryosu — kontrol sırası, applied satırın from_year'ıyla
-- eşleşmeli). org3: SATIR YOK (türetim testi). org5: '2026-2027' (B1 pozitif
-- — TEK kampüslü org, G67-D1). Sonnet-A'nın tablosu.
insert into organization_settings (organization_id, current_academic_year, updated_by) values
  ('11500000-0000-0000-0000-000000000001','2026-2027','aaaa1150-0000-0000-0000-000000000001'),
  ('11500000-0000-0000-0000-000000000004','2026-2027','ffff1150-0000-0000-0000-000000000001'),
  ('11500000-0000-0000-0000-000000000005','2026-2027','aabb1150-0000-0000-0000-000000000001');

-- Cari yıl (2026-2027) sınıfları — org1.
insert into classes (id, organization_id, name, academic_year, capacity, age_group, location_id, shift, color) values
  ('11500000-0000-0000-0000-000000000201','11500000-0000-0000-0000-000000000001','Kelebek','2026-2027',5,'3-4 yaş',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'sabah','pembe'),
  ('11500000-0000-0000-0000-000000000202','11500000-0000-0000-0000-000000000001','Papatya','2026-2027',null,null,
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),null,null);

-- to_year (2027-2028) içinde ÖNCEDEN VAR olan bir sınıf — ad çakışması testi.
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('11500000-0000-0000-0000-000000000210','11500000-0000-0000-0000-000000000001','Zaten Var','2027-2028',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'));

-- Y4-7 — Kelebek öğretmenlerinin personel kayıtları (sınıf ataması personel
-- kaydına bağlanır; get_rollover_roster yalnız staff_member_id dolu satırları
-- sayar, apply kopyası staff_member_id'yi taşır — 64a ve 64b iddiaları).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('11500000-0000-0000-0000-000000000701','11500000-0000-0000-0000-000000000001','Bas Ogretmen115','ogretmen','sabah',
     true,
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000702','11500000-0000-0000-0000-000000000001','Yardimci Ogretmen115','ogretmen','sabah',
     true,
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'));

-- Kelebek'in iki öğretmeni — ogretmen_sayisi + F4 (source_class_id kopyası) testi.
-- Y5-3b: user_id kolonu düştü; atama yalnız personel kaydına (staff_member_id) bağlıdır.
insert into class_teachers (organization_id, class_id, staff_member_id, is_lead) values
  ('11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000201',
     '11500000-0000-0000-0000-000000000701', true),
  ('11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000201',
     '11500000-0000-0000-0000-000000000702', false);

-- Çocuklar — org1.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('11500000-0000-0000-0000-000000000401','11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000201','Izinli','Cocuk115','2022-01-01','on_leave',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000402','11500000-0000-0000-0000-000000000001', null,'Ayrilan','Cocuk115','2022-01-01','left',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000403','11500000-0000-0000-0000-000000000001', null,'Mezuniyetli','Cocuk115','2020-01-01','graduated',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000404','11500000-0000-0000-0000-000000000001', null,'Silik','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000405','11500000-0000-0000-0000-000000000001', null,'Sube','Cocuk115','2022-01-01','active',
     '11500000-0000-0000-0000-000000000102'),
  ('11500000-0000-0000-0000-000000000406','11500000-0000-0000-0000-000000000001', null,'Aile','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000407','11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000202','Roster','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000410','11500000-0000-0000-0000-000000000001', null,'YasDisi','Cocuk115','2019-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000412','11500000-0000-0000-0000-000000000001', null,'Kapasite1','Cocuk115','2023-06-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000413','11500000-0000-0000-0000-000000000001', null,'Kapasite2','Cocuk115','2023-07-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000501','11500000-0000-0000-0000-000000000001', null,'BasariliTerfi','Cocuk115','2023-06-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000502','11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000201','BasariliSinifsiz','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000503','11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000201','BasariliMezun','Cocuk115','2020-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez')),
  ('11500000-0000-0000-0000-000000000504','11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000202','BasariliAyrildi','Cocuk115','2020-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'));

update children set deleted_at = now() where id = '11500000-0000-0000-0000-000000000404';

-- Org2'nin çocuğu — çapraz-kiracı karar testi.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('11500000-0000-0000-0000-000000000420','11500000-0000-0000-0000-000000000002', null,'Yabanci','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000002' and name='Merkez'));

-- Org5'in çocuğu — tek kampüslü org fikstürü (B1 pozitif senaryosu, aşağıya
-- bkz.). Kararlarda REFERANS EDİLMEZ (plan satırı 'kararlar':'[]').
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('11500000-0000-0000-0000-000000000430','11500000-0000-0000-0000-000000000005', null,'Org5','Cocuk115','2022-01-01','active',
     (select id from locations where organization_id='11500000-0000-0000-0000-000000000005' and name='Merkez'));

-- family_key testi — iki veli, KÜÇÜK guardian_id (…601) beklenir.
insert into guardians (id, organization_id, full_name, phone) values
  ('11500000-0000-0000-0000-000000000601','11500000-0000-0000-0000-000000000001','Kucuk Veli115','+905000001150'),
  ('11500000-0000-0000-0000-000000000602','11500000-0000-0000-0000-000000000001','Buyuk Veli115','+905000001151');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000406','11500000-0000-0000-0000-000000000602','baba', false),
  ('11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000406','11500000-0000-0000-0000-000000000601','anne', true);

-- APPLY hata-yolu taslakları — DOĞRUDAN insert (113 kalıbı). criteria/result
-- şekli yalnız apply'in OKUDUĞU alanları (plan/kararlar) taşır.
insert into academic_year_rollovers (id, organization_id, from_year, to_year, status, criteria, result, result_hash, seed) values
  ('11500000-0000-0000-0000-000000000801','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d1','name','Zaten Var','capacity',null,'age_group',null,
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000802','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(
       jsonb_build_object('key','d2a','name','Ayni Isim','capacity',null,'age_group',null,
         'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null),
       jsonb_build_object('key','d2b','name','ayni isim','capacity',null,'age_group',null,
         'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000803','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d3','name','Sube Sinifi','capacity',null,'age_group',null,
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000002' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000805','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d5','name','Gecerli','capacity',null,'age_group',null,
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar', jsonb_build_array(jsonb_build_object('child_id','11500000-0000-0000-0000-000000000402','karar','sinifsiz','class_key',null))),
     repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000806','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d5b','name','Gecerli2','capacity',null,'age_group',null,
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar', jsonb_build_array(jsonb_build_object('child_id','11500000-0000-0000-0000-000000000420','karar','sinifsiz','class_key',null))),
     repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000807','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d6','name','Kucuk','capacity',1,'age_group','3-4 yaş',
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar', jsonb_build_array(
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000412','karar','terfi','class_key','d6'),
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000413','karar','terfi','class_key','d6'))),
     repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000808','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d7','name','YasSinifi','capacity',null,'age_group','3-4 yaş',
       'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar', jsonb_build_array(jsonb_build_object('child_id','11500000-0000-0000-0000-000000000410','karar','terfi','class_key','d7'))),
     repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000809','11500000-0000-0000-0000-000000000001','2025-2026','2026-2027','draft',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000811','11500000-0000-0000-0000-000000000001','2020-2021','2021-2022','applied',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000810','11500000-0000-0000-0000-000000000002','2026-2027','2027-2028','draft',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000812','11500000-0000-0000-0000-000000000002','2026-2027','2027-2028','draft',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  -- 813: org5 (TEK kampüslü) — B1 pozitif fikstürü: location_id null plan
  -- satırı artık GEÇERLİ (set_location_default trigger'ı org'un TEK aktif
  -- kampüsünü otomatik atar).
  ('11500000-0000-0000-0000-000000000813','11500000-0000-0000-0000-000000000005','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','e1','name','Konumsuz Basarili','capacity',null,'age_group',null,
       'location_id',null,'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  -- 814: org1 (İKİ kampüslü) — B1 negatif fikstürü: geçerli biçimli AMA
  -- erişilebilir kampüsler arasında OLMAYAN (var olmayan) bir location_id.
  ('11500000-0000-0000-0000-000000000814','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','d8','name','YabanciKampus','capacity',null,'age_group',null,
       'location_id','11500000-0000-0000-0000-000000009999','shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000901','11500000-0000-0000-0000-000000000004','2026-2027','2027-2028','applied',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000902','11500000-0000-0000-0000-000000000004','2026-2027','2027-2028','draft',
     jsonb_build_object('plan','[]'::jsonb), jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64)),
  ('11500000-0000-0000-0000-000000000950','11500000-0000-0000-0000-000000000001','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(
       jsonb_build_object('key','sk1','name','Basarili Sinif','capacity',2,'age_group','3-4 yaş',
         'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),
         'shift','sabah','color','mavi','source_class_id','11500000-0000-0000-0000-000000000201'),
       jsonb_build_object('key','sk2','name','Serbest Sinif','capacity',null,'age_group',null,
         'location_id',(select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez'),
         'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar', jsonb_build_array(
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000501','karar','terfi','class_key','sk1'),
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000410','karar','terfi','class_key','sk2'),
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000502','karar','sinifsiz','class_key',null),
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000503','karar','mezun','class_key',null),
       jsonb_build_object('child_id','11500000-0000-0000-0000-000000000504','karar','ayrildi','class_key',null))),
     repeat('a',64), repeat('a',64));

-- Org6 — AYRI, ÇOK kampüslü bir org (G67-D2 assert 78 fikstürü, çok kampüslü
-- org'da location_id null plan satırı reddi). Org1 de çok kampüslüdür AMA
-- dosya sonunda (E bölümü) cari yılı '2027-2028'e taşınır — assert 78 org1
-- üstünde çalışsaydı bu ÖNCE 'yil_uyumsuz' fırlatırdı; bu yüzden YENİ bir org.
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','bbcc1150-0000-0000-0000-000000000001','authenticated','authenticated','owner6-115@test.local', now());
insert into organizations (id, name, slug) values
  ('11500000-0000-0000-0000-000000000006','Okul 115F','okul-115-6-test');
insert into organization_members (organization_id, user_id, role) values
  ('11500000-0000-0000-0000-000000000006','bbcc1150-0000-0000-0000-000000000001','owner');
-- İkinci kampüs — ÜYELİK insert'inden SONRA (org1'in 'Sube' kalıbı; org'un
-- 'Merkez'i `org_default_location` trigger'ıyla organizations insert'inde
-- otomatik doğar).
insert into locations (id, organization_id, name) values
  ('11500000-0000-0000-0000-000000000620','11500000-0000-0000-0000-000000000006','Sube6');
insert into organization_settings (organization_id, current_academic_year, updated_by) values
  ('11500000-0000-0000-0000-000000000006','2026-2027','bbcc1150-0000-0000-0000-000000000001');
insert into academic_year_rollovers (id, organization_id, from_year, to_year, status, criteria, result, result_hash, seed) values
  ('11500000-0000-0000-0000-000000000815','11500000-0000-0000-0000-000000000006','2026-2027','2027-2028','draft',
     jsonb_build_object('plan', jsonb_build_array(jsonb_build_object('key','f1','name','Konumsuz Org6','capacity',null,'age_group',null,
       'location_id',null,'shift',null,'color',null,'source_class_id',null))),
     jsonb_build_object('kararlar','[]'::jsonb), repeat('a',64), repeat('a',64));

-- Geçici yardımcılar (yalnız bu transaction) — kalıp: 113_g66_sube_dagitimi.sql.
create function pg_temp.g67_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.g67_hex(seed text) returns text
language sql immutable as $$ select md5(seed) || md5(seed || 'x') $$;
create function pg_temp.g67_roster_p(org uuid) returns jsonb
language sql immutable as $$ select jsonb_build_object('organization_id', org) $$;
create function pg_temp.g67_apply_p(org uuid, id uuid) returns jsonb
language sql immutable as $$ select jsonb_build_object('organization_id', org, 'id', id) $$;
create function pg_temp.g67_save_p(org uuid, id uuid, criteria jsonb, result jsonb, hash text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'id', id, 'criteria', criteria, 'result', result, 'result_hash', hash) $$;
create function pg_temp.g67_plan_entry(k text, nm text, cap int, ag text, loc uuid, sh text, col text, src uuid) returns jsonb
language sql immutable as $$
  select jsonb_build_object('key', k, 'name', nm, 'capacity', cap, 'age_group', ag,
    'location_id', loc, 'shift', sh, 'color', col, 'source_class_id', src) $$;
create function pg_temp.g67_karar_entry(cid uuid, kr text, ck text) returns jsonb
language sql immutable as $$ select jsonb_build_object('child_id', cid, 'karar', kr, 'class_key', ck) $$;
create function pg_temp.g67_criteria(pl jsonb, seed text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('plan', pl, 'kurallar', '{}'::jsonb, 'seed', seed, 'referans_tarihi', '2027-09-01') $$;
create function pg_temp.g67_result(kr jsonb) returns jsonb
language sql immutable as $$ select jsonb_build_object('kararlar', kr, 'ozet', '{}'::jsonb) $$;
create function pg_temp.g67_merkez1() returns uuid language sql stable as $$
  select id from locations where organization_id='11500000-0000-0000-0000-000000000001' and name='Merkez' $$;

-- ════════════════════════════════════════════════════════════════════
-- A. ŞEMA/ACL (1-6)
-- ════════════════════════════════════════════════════════════════════

select has_table('public','academic_year_rollovers','academic_year_rollovers tablosu var'); -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='academic_year_rollovers'),
  true, 'academic_year_rollovers RLS açık'); -- 2
select is(
  (select count(*)::int from pg_policies where schemaname='public' and tablename='academic_year_rollovers'
     and policyname='academic_year_rollovers_yonetici_select'),
  1, 'academic_year_rollovers_yonetici_select policy var'); -- 3
-- (4) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.
select is(has_table_privilege('authenticated','public.academic_year_rollovers','select'), true,
  'authenticated select hakkı var'); -- 5
select is(has_table_privilege('authenticated','public.academic_year_rollovers','insert'), false,
  'authenticated insert hakkı YOK (yalnız RPC)'); -- 6
select ok(
  (select i.indpred is not null from pg_index i join pg_class c on c.oid=i.indexrelid
   where c.relname='academic_year_rollovers_applied_once'),
  'academic_year_rollovers_applied_once KISMİ indeks (WHERE status=applied)'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- B. ROSTER — get_rollover_roster (8-24)
-- ════════════════════════════════════════════════════════════════════

-- 8) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- 9) owner lives_ok (9'un pozitif eşi de kendisi — 8'in karşıtı)
set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');
select lives_ok($$select public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001'))$$,
  '9: owner roster -> lives_ok'); -- 9

-- 10) sınıf sayısı = 2 (cari yıl 2026-2027: Kelebek + Papatya)
select is((
  select jsonb_array_length(r->'siniflar') from public.get_rollover_roster(
    pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r),
  2, '10: owner roster -> 2 sınıf'); -- 10

-- 11) on_leave çocuk roster'da VAR
select ok((
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000401')),
  '11: on_leave çocuk roster''da VAR'); -- 11

-- 12/13/14) left/graduated/deleted_at çocuklar roster'da YOK (11'in negatif eşleri)
select ok(not (
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000402')),
  '12: left çocuk roster''da YOK'); -- 12
select ok(not (
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000403')),
  '13: graduated çocuk roster''da YOK'); -- 13
select ok(not (
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000404')),
  '14: deleted_at dolu çocuk roster''da YOK'); -- 14

-- 15) family_key = en küçük guardian_id (Kucuk Veli115, …601)
select is((
  select e->>'family_key' from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000406'),
  '11500000-0000-0000-0000-000000000601', '15: family_key en küçük guardian_id'); -- 15

-- 16) cari_yil = '2026-2027' (settings satırı var)
select is((
  select r->>'cari_yil' from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r),
  '2026-2027', '16: org1 cari_yil = 2026-2027 (settings satırı)'); -- 16
-- 17) to_year = cari + 1
select is((
  select r->>'to_year' from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r),
  '2027-2028', '17: org1 to_year = 2027-2028'); -- 17
-- 18) uygulanmış devir henüz YOK
select is((
  select (r->>'uygulanmis_devir_var')::boolean from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r),
  false, '18: org1 uygulanmis_devir_var = false (henüz devredilmedi)'); -- 18

-- 19) Kelebek: ogretmen_sayisi = 2
select is((
  select (e->>'ogretmen_sayisi')::int from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'siniflar') e where (e->>'class_id')::uuid = '11500000-0000-0000-0000-000000000201'),
  2, '19: Kelebek ogretmen_sayisi = 2'); -- 19
-- 20) Kelebek: cocuk_sayisi = 1 (yalnız on_leave Izinli — active BasariliSinifsiz/BasariliMezun DA orada ama
--     bu değerler roster okunduğu ANDA henüz taşınmadı, dolayısıyla dahil — bu yüzden gerçek sayı 3'tür).
select is((
  select (e->>'cocuk_sayisi')::int from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'siniflar') e where (e->>'class_id')::uuid = '11500000-0000-0000-0000-000000000201'),
  3, '20: Kelebek cocuk_sayisi = 3 (401 on_leave + 502 + 503 aktif)'); -- 20
-- 21) Papatya: cocuk_sayisi = 2 (407 + 504)
select is((
  select (e->>'cocuk_sayisi')::int from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'siniflar') e where (e->>'class_id')::uuid = '11500000-0000-0000-0000-000000000202'),
  2, '21: Papatya cocuk_sayisi = 2 (407 + 504)'); -- 21
reset role;

-- 22) admin1: Sube çocuğu roster'da VAR (Y5-4: admin okulun bütün kampüslerini görür)
set local role authenticated; select pg_temp.g67_jwt('bbbb1150-0000-0000-0000-000000000001');
select ok((
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000405')),
  '22: admin1 Sube çocuğunu GÖRÜR (Y5-4: bütün kampüsler)'); -- 22
-- 23) admin1: Merkez çocuğu (407) roster'da VAR (22'nin pozitif eşi)
select ok((
  select exists (select 1 from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000001')) r,
    jsonb_array_elements(r->'cocuklar') e where (e->>'child_id')::uuid = '11500000-0000-0000-0000-000000000407')),
  '23: admin1 Merkez çocuğunu GÖRÜR'); -- 23
reset role;

-- 24) org3 (settings satırı YOK): cari_yil AYNI SQL ifadesiyle türetilir (sabit
--     yıl yazılmaz — takvim ilerledikçe test kırılmasın diye).
set local role authenticated; select pg_temp.g67_jwt('eeee1150-0000-0000-0000-000000000001');
select is((
  select r->>'cari_yil' from public.get_rollover_roster(pg_temp.g67_roster_p('11500000-0000-0000-0000-000000000003')) r),
  (select case when extract(month from (timezone('Europe/Istanbul', now()))::date)::int >= 8
     then extract(year from (timezone('Europe/Istanbul', now()))::date)::int::text || '-' ||
          (extract(year from (timezone('Europe/Istanbul', now()))::date)::int + 1)::text
     else (extract(year from (timezone('Europe/Istanbul', now()))::date)::int - 1)::text || '-' ||
          extract(year from (timezone('Europe/Istanbul', now()))::date)::int::text
   end),
  '24: org3 (settings yok) cari_yil türetimi doğru'); -- 24
reset role;

-- 25) B9 pin — 1 Ağustos sınır günü AÇIKÇA doğrulanır (34_child_documents.sql
--     I3 kalıbının AYNISI): `p_bugun` sayesinde artık GERÇEK fonksiyon sabit
--     bir tarihle çağrılır (organization_settings satırı OLMAYAN org3 +
--     üyesi owner3 — türetim dalına düşer, G67-D2 düzeltmesi). Eski `>= 9`
--     kuralında bu tarih hâlâ '2025-2026' derdi (Eylül'e kadar); yeni kural
--     (G67-D1 B9) '2026-2027' üretir. Sınır gününün diğer yakası (31
--     Temmuz -> '2025-2026') 77 numaralı assert'tir (F bölümü, dosya sonu).
set local role authenticated; select pg_temp.g67_jwt('eeee1150-0000-0000-0000-000000000001');
select is(
  (select public.cari_egitim_yili('11500000-0000-0000-0000-000000000003', date '2026-08-01')),
  '2026-2027',
  '25: 1 Ağustos AÇIKÇA yeni eğitim yılını başlatır (eski >=9 kuralında 2025-2026 olurdu)'); -- 25
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C. SAVE — save_academic_year_rollover (26-38)
-- ════════════════════════════════════════════════════════════════════

-- 26) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');

-- 27) mükerrer child_id -> gecersiz_girdi
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria('[]'::jsonb, pg_temp.g67_hex('m1')),
  pg_temp.g67_result(jsonb_build_array(
    pg_temp.g67_karar_entry('11500000-0000-0000-0000-000000009991','sinifsiz',null),
    pg_temp.g67_karar_entry('11500000-0000-0000-0000-000000009991','sinifsiz',null))),
  pg_temp.g67_hex('m1h')))$$,
  'P0001', 'gecersiz_girdi', '27: mükerrer child_id -> gecersiz_girdi'); -- 27

-- 28) bilinmeyen class_key (terfi) -> gecersiz_girdi
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria(jsonb_build_array(pg_temp.g67_plan_entry('b1','Sinif B1',null,null,pg_temp.g67_merkez1(),null,null,null)), pg_temp.g67_hex('b1s')),
  pg_temp.g67_result(jsonb_build_array(pg_temp.g67_karar_entry('11500000-0000-0000-0000-000000009992','terfi','BILINMEYEN'))),
  pg_temp.g67_hex('b1h')))$$,
  'P0001', 'gecersiz_girdi', '28: bilinmeyen class_key -> gecersiz_girdi'); -- 28
-- 29) bilinen class_key gecer (28'in pozitif eşi)
select lives_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria(jsonb_build_array(pg_temp.g67_plan_entry('b1','Sinif B1 v2',null,null,pg_temp.g67_merkez1(),null,null,null)), pg_temp.g67_hex('b2s')),
  pg_temp.g67_result(jsonb_build_array(pg_temp.g67_karar_entry('11500000-0000-0000-0000-000000009992','terfi','b1'))),
  pg_temp.g67_hex('b2h')))$$,
  '29: bilinen class_key -> lives_ok'); -- 29

-- 30) desen dışı age_group ('karışık') -> gecersiz_girdi
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria(jsonb_build_array(pg_temp.g67_plan_entry('a1','Sinif A1',null,'karışık',pg_temp.g67_merkez1(),null,null,null)), pg_temp.g67_hex('a1s')),
  pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('a1h')))$$,
  'P0001', 'gecersiz_girdi', '30: desen dışı age_group -> gecersiz_girdi'); -- 30
-- 31) desen içi age_group gecer (30'un pozitif eşi)
select lives_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria(jsonb_build_array(pg_temp.g67_plan_entry('a2','Sinif A2',null,'3-4 yaş',pg_temp.g67_merkez1(),null,null,null)), pg_temp.g67_hex('a2s')),
  pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('a2h')))$$,
  '31: desen içi age_group -> lives_ok'); -- 31

-- 32) seed hex değil -> gecersiz_girdi
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria('[]'::jsonb, 'not-a-hex-seed'), pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('s1h')))$$,
  'P0001', 'gecersiz_girdi', '32: seed hex değil -> gecersiz_girdi'); -- 32

-- 33) başka org'un satır id'si -> gecersiz_girdi (izolasyon)
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000812',
  pg_temp.g67_criteria('[]'::jsonb, pg_temp.g67_hex('x1')), pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('x1h')))$$,
  'P0001', 'gecersiz_girdi', '33: başka org''un satır id''si -> gecersiz_girdi'); -- 33

-- 34) applied satır üstüne save -> gecersiz_durum
select throws_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000811',
  pg_temp.g67_criteria('[]'::jsonb, pg_temp.g67_hex('y1')), pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('y1h')))$$,
  'P0001', 'gecersiz_durum', '34: applied satır üstüne save -> gecersiz_durum'); -- 34

-- 35) GEÇERLİ save -> {id} döner (lives_ok — AYRI statement'ta okunur, MVCC dersi)
select lives_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001', null,
  pg_temp.g67_criteria('[]'::jsonb, pg_temp.g67_hex('save-ok')), pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('save-ok-h')))$$,
  '35: geçerli save -> lives_ok'); -- 35
-- 36) 35'in yazdığı satır (sabit 'save-ok' seed'iyle bulunur): status draft + from_year/to_year doğru
select is((
  select status || ':' || from_year || ':' || to_year from academic_year_rollovers
  where organization_id = '11500000-0000-0000-0000-000000000001' and seed = pg_temp.g67_hex('save-ok')),
  'draft:2026-2027:2027-2028', '36: 35''in satırı draft + from/to_year doğru'); -- 36

-- 37) draft update başarılı (aynı id, 'save-ok' seed'iyle bulunur)
select lives_ok($$select public.save_academic_year_rollover(pg_temp.g67_save_p(
  '11500000-0000-0000-0000-000000000001',
  (select id from academic_year_rollovers where organization_id='11500000-0000-0000-0000-000000000001' and seed=pg_temp.g67_hex('save-ok')),
  pg_temp.g67_criteria(jsonb_build_array(pg_temp.g67_plan_entry('u1','Guncellenmis',null,null,pg_temp.g67_merkez1(),null,null,null)), pg_temp.g67_hex('save-ok-v2')),
  pg_temp.g67_result('[]'::jsonb), pg_temp.g67_hex('save-ok-v2h')))$$,
  '37: draft güncelleme -> lives_ok'); -- 37
-- 38) 37'nin güncellediği satırın seed'i + plan uzunluğu değişti
select is((
  select seed || ':' || jsonb_array_length(criteria->'plan')::text from academic_year_rollovers
  where organization_id='11500000-0000-0000-0000-000000000001' and id =
    (select id from academic_year_rollovers where organization_id='11500000-0000-0000-0000-000000000001' and seed=pg_temp.g67_hex('save-ok-v2'))),
  pg_temp.g67_hex('save-ok-v2') || ':1', '38: güncelleme sonrası seed + plan uzunluğu doğru'); -- 38
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D. APPLY — apply_academic_year_rollover, hata yolu (39-55). Hepsi org1'in
--    cari yılı HÂLÂ '2026-2027' iken çalışır (SUCCESS bölümünden ÖNCE) —
--    başarılı bir apply org1'in cari yılını KALICI olarak değiştirir.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');

-- 39) ad çakışması: mevcut to_year sınıfıyla (Zaten Var) aynı isim
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000801'))$$,
  'P0001', 'sinif_adi_cakisiyor', '39: mevcut sınıfla ad çakışması -> sinif_adi_cakisiyor'); -- 39

-- 40) ad çakışması: plan İÇİNDE mükerrer isim (büyük/küçük harf duyarsız)
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000802'))$$,
  'P0001', 'sinif_adi_cakisiyor', '40: plan içi mükerrer ad -> sinif_adi_cakisiyor'); -- 40
reset role;

-- 41) admin1: BAŞKA OKULUN kampüsü (org2 Merkez) plan satırı -> gecersiz_girdi
--     (Y5-4: admin okulun bütün kampüslerine erişir; eski "atanmamış Sube"
--     negatifi başka okulun kampüsüne çevrildi — pozitif apply org1'in cari
--     yılını değiştirip sonraki adımları bozardı.)
set local role authenticated; select pg_temp.g67_jwt('bbbb1150-0000-0000-0000-000000000001');
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000803'))$$,
  'P0001', 'gecersiz_girdi', '41: başka okulun kampüsü plan satırı -> gecersiz_girdi'); -- 41
reset role;

set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');

-- 42/43) org5 (TEK kampüslü): location_id null plan satırı artık GEÇERLİ —
--    yeni sınıfın location_id'si trigger'ın doldurduğu varsayılan kampüs
--    (G67-D1 B1 düzeltmesi; org1 İKİ kampüslü olduğundan bu pozitif için
--    AYRI bir tek-kampüslü org fikstürü [org5] kullanılır — org1'de aynı
--    senaryo trigger'ın varsayılan belirleyemediği bir NOT NULL ihlaline
--    düşerdi, bkz. migration yorumu — 41'in eski negatifinin pozitif eşi).
reset role;
set local role authenticated; select pg_temp.g67_jwt('aabb1150-0000-0000-0000-000000000001');
select lives_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000005','11500000-0000-0000-0000-000000000813'))$$,
  '42: org5 location_id null plan satırı -> lives_ok'); -- 42
select is((
  select location_id from classes
  where organization_id='11500000-0000-0000-0000-000000000005' and name='Konumsuz Basarili'),
  (select id from locations where organization_id='11500000-0000-0000-0000-000000000005' and name='Merkez'),
  '43: yeni sınıfın location_id''si trigger''ın doldurduğu varsayılan (tek) kampüs'); -- 43
reset role;

-- 44) org1 (İKİ kampüslü): geçerli biçimli AMA erişilebilir kampüsler
--     arasında OLMAYAN (var olmayan) bir location_id -> gecersiz_girdi
--     (41'in "admin1 erişilemeyen kampüs" senaryosundan FARKLI — burada
--     kampüs HİÇ YOK/hiçbir kullanıcı için erişilebilir değil, format
--     geçerli; pozitif eş: başarılı apply'ın [56] geçerli Merkez satırı).
set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000814'))$$,
  'P0001', 'gecersiz_girdi', '44: erişilebilir kampüsler arasında olmayan geçerli-biçimli uuid -> gecersiz_girdi'); -- 44

-- 45) kararda 'left' durumundaki çocuk -> gecersiz_girdi
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000805'))$$,
  'P0001', 'gecersiz_girdi', '45: left çocuk kararda -> gecersiz_girdi'); -- 45

-- 46) kararda başka org'un çocuğu -> gecersiz_girdi
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000806'))$$,
  'P0001', 'gecersiz_girdi', '46: başka org''un çocuğu kararda -> gecersiz_girdi'); -- 46

-- 47) kapasite aşımı (2 terfi, capacity 1) -> kapasite_asimi
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000807'))$$,
  'P0001', 'kapasite_asimi', '47: kapasite aşımı -> kapasite_asimi'); -- 47

-- 48) yaş grubu uyumsuz (8 yaşında çocuk '3-4 yaş' sınıfına terfi) -> yas_grubu_uyumsuz
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000808'))$$,
  'P0001', 'yas_grubu_uyumsuz', '48: yaş grubu uyumsuz -> yas_grubu_uyumsuz'); -- 48

-- 49) ATOMİKLİK: yukarıdaki İHLALLERİN HİÇBİRİ yazmadı — to_year (2027-2028)
--     sınıf sayısı hâlâ 1 (yalnız önceden var olan 'Zaten Var')
select is((
  select count(*)::int from classes
  where organization_id='11500000-0000-0000-0000-000000000001' and academic_year='2027-2028' and deleted_at is null),
  1, '49: atomiklik — to_year sınıf sayısı hâlâ 1 (Zaten Var)'); -- 49
-- 50) ATOMİKLİK: kapasite/yaş testinin çocukları hâlâ sınıfsız
select is((
  select bool_and(class_id is null) from children
  where id in ('11500000-0000-0000-0000-000000000412','11500000-0000-0000-0000-000000000413','11500000-0000-0000-0000-000000000410')),
  true, '50: atomiklik — kapasite/yaş çocukları hâlâ class_id null'); -- 50
-- 51) ATOMİKLİK: D6/D7 satırları hâlâ draft
select is((
  select bool_and(status = 'draft') from academic_year_rollovers
  where id in ('11500000-0000-0000-0000-000000000807','11500000-0000-0000-0000-000000000808')),
  true, '51: atomiklik — D6/D7 hâlâ draft'); -- 51
-- 52) ATOMİKLİK: org1'in cari yılı hâlâ değişmedi
select is((
  select current_academic_year from organization_settings where organization_id='11500000-0000-0000-0000-000000000001'),
  '2026-2027', '52: atomiklik — org1 cari yıl hâlâ 2026-2027'); -- 52

-- 53) yıl uyumsuzluğu (from_year='2025-2026' iken cari yıl '2026-2027') -> yil_uyumsuz
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000809'))$$,
  'P0001', 'yil_uyumsuz', '53: from_year cari yılla uyuşmuyor -> yil_uyumsuz'); -- 53

-- 54) izolasyon: org2'nin taslağı org1 owner'ı için -> gecersiz_girdi
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000810'))$$,
  'P0001', 'gecersiz_girdi', '54: org2''nin taslağı org1 için -> gecersiz_girdi (izolasyon)'); -- 54
reset role;

-- 55) zaten_devredildi: org4'ün AYNI from_year için zaten applied satırı var
set local role authenticated; select pg_temp.g67_jwt('ffff1150-0000-0000-0000-000000000001');
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000004','11500000-0000-0000-0000-000000000902'))$$,
  'P0001', 'zaten_devredildi', '55: org4 aynı from_year için zaten uygulanmış -> zaten_devredildi'); -- 55
reset role;

-- ════════════════════════════════════════════════════════════════════
-- E. APPLY — BAŞARI YOLU (56-74). Org1'in TEK başarılı devri; SONRASINDA
--    cari yıl KALICI olarak '2027-2028' olur.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');

-- 56) başarılı uygulama -> lives_ok
select lives_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000950'))$$,
  '56: geçerli devir -> lives_ok'); -- 56

-- 57) rollover satırı applied + applied_at dolu
select is((
  select status || ':' || (applied_at is not null)::text from academic_year_rollovers
  where id = '11500000-0000-0000-0000-000000000950'),
  'applied:true', '57: rollover satırı applied + applied_at dolu'); -- 57

-- 58) B6: aynı org + aynı from_year için kalan 'draft' taslaklar SİLİNDİ
--     (801,802,803,805,806,807,808 + negatif fikstürü 814 — hepsi
--     from_year='2026-2027'; 809 FARKLI from_year olduğundan ETKİLENMEZ, 950
--     zaten 'applied' olduğundan filtreye girmez — G67-D1 B6 düzeltmesi).
select is((
  select count(*)::int from academic_year_rollovers
  where organization_id='11500000-0000-0000-0000-000000000001' and from_year='2026-2027' and status='draft'),
  0, '58: apply başarısı sonrası aynı org+from_year bayat taslaklar silindi'); -- 58

-- 59) audit özet kaydı 'academic_year.rolled_over' diff sayıları doğru
select is((
  select (diff->>'from_year') || ':' || (diff->>'to_year') || ':' || (diff->>'yeni_sinif') || ':' ||
         (diff->>'terfi') || ':' || (diff->>'sinifsiz') || ':' || (diff->>'mezun') || ':' || (diff->>'ayrildi')
  from audit_log
  where action = 'academic_year.rolled_over' and entity_id = '11500000-0000-0000-0000-000000000950'),
  '2026-2027:2027-2028:2:2:1:1:1', '59: audit özet diff sayıları doğru'); -- 59
-- 60) 59'un satırı TAM 1 tane
select is((
  select count(*)::int from audit_log
  where action = 'academic_year.rolled_over' and entity_id = '11500000-0000-0000-0000-000000000950'),
  1, '60: academic_year.rolled_over tam 1 satır'); -- 60

-- 61) yeni sınıflar doğru academic_year ile yazıldı + isim/kapasite/yaş grubu/
--     konum/shift/renk plandan kopyalandı (Basarili Sinif)
select is((
  select name || ':' || academic_year || ':' || capacity::text || ':' || age_group || ':' || shift || ':' || color
  from classes
  where organization_id='11500000-0000-0000-0000-000000000001' and name='Basarili Sinif' and academic_year='2027-2028'),
  'Basarili Sinif:2027-2028:2:3-4 yaş:sabah:mavi', '61: Basarili Sinif alanları plandan kopyalandı'); -- 61
-- 62) Serbest Sinif de to_year'da yazıldı (age_group/capacity null)
select is((
  select academic_year || ':' || coalesce(capacity::text,'NULL') || ':' || coalesce(age_group,'NULL')
  from classes
  where organization_id='11500000-0000-0000-0000-000000000001' and name='Serbest Sinif'),
  '2027-2028:NULL:NULL', '62: Serbest Sinif to_year''da capacity/age_group null yazıldı'); -- 62
-- 63) to_year sınıf sayısı şimdi 3 (Zaten Var + iki yeni)
select is((
  select count(*)::int from classes
  where organization_id='11500000-0000-0000-0000-000000000001' and academic_year='2027-2028' and deleted_at is null),
  3, '63: to_year sınıf sayısı şimdi 3'); -- 63

-- 64) source_class_id (Kelebek) öğretmenleri Basarili Sinif'a kopyalandı (2 satır)
select is((
  select count(*)::int from class_teachers ct
  join classes c on c.id = ct.class_id
  where c.organization_id='11500000-0000-0000-0000-000000000001' and c.name='Basarili Sinif'),
  2, '64: öğretmen kopyası — Basarili Sinif 2 class_teachers satırı'); -- 64

-- 64a) Y4-7 F4 — yeni yıl sınıfının staff_member_id kümesi kaynak sınıfla
--      (Kelebek) BİREBİR (fazla da eksik de yok)
select set_eq(
  $$select ct.staff_member_id from class_teachers ct join classes c on c.id = ct.class_id
    where c.organization_id='11500000-0000-0000-0000-000000000001' and c.name='Basarili Sinif'$$,
  $$select staff_member_id from class_teachers where class_id='11500000-0000-0000-0000-000000000201'$$,
  '64a: öğretmen kopyası — staff_member_id atamaları kaynak sınıfla birebir'); -- 64a
-- 64b) Y4-7 F4 — is_lead personel başına korunur (701 lider, 702 değil)
select set_eq(
  $$select ct.staff_member_id, ct.is_lead from class_teachers ct join classes c on c.id = ct.class_id
    where c.organization_id='11500000-0000-0000-0000-000000000001' and c.name='Basarili Sinif'$$,
  $$values ('11500000-0000-0000-0000-000000000701'::uuid, true), ('11500000-0000-0000-0000-000000000702'::uuid, false)$$,
  '64b: öğretmen kopyası — is_lead personel başına korunur'); -- 64b

-- 65) CH_S_TERFI(501) yeni Basarili Sinif'a atandı
select is((
  select c.name from children ch join classes c on c.id = ch.class_id
  where ch.id = '11500000-0000-0000-0000-000000000501'),
  'Basarili Sinif', '65: CH_S_TERFI yeni sınıfa atandı'); -- 65
-- 66) CH_YAS_DISI(410, 8 yaşında) yaş-kısıtsız Serbest Sinif'a atandı (POZİTİF
--     eş — 48'in yas_grubu_uyumsuz'unun karşıtı: null age_group kısıt KOYMAZ)
select is((
  select c.name from children ch join classes c on c.id = ch.class_id
  where ch.id = '11500000-0000-0000-0000-000000000410'),
  'Serbest Sinif', '66: yaş kısıtsız sınıfta yaş kısıtı YOK (pozitif eş)'); -- 66
-- 67) CH_S_SINIFSIZ(502) class_id null oldu
select is((
  select class_id from children where id = '11500000-0000-0000-0000-000000000502'),
  null, '67: CH_S_SINIFSIZ class_id null oldu'); -- 67
-- 68) CH_S_MEZUN(503) status graduated + class_id KORUNDU (Kelebek)
select is((
  select status || ':' || class_id::text from children where id = '11500000-0000-0000-0000-000000000503'),
  'graduated:11500000-0000-0000-0000-000000000201', '68: CH_S_MEZUN graduated + class_id korundu'); -- 68
-- 69) CH_S_AYRILDI(504) status left + class_id KORUNDU (Papatya)
select is((
  select status || ':' || class_id::text from children where id = '11500000-0000-0000-0000-000000000504'),
  'left:11500000-0000-0000-0000-000000000202', '69: CH_S_AYRILDI left + class_id korundu'); -- 69

-- 70) organization_settings org1 -> to_year (2027-2028)
select is((
  select current_academic_year from organization_settings where organization_id='11500000-0000-0000-0000-000000000001'),
  '2027-2028', '70: org1 cari yıl artık 2027-2028'); -- 70

-- 71) child.class_assigned sayısı = terfi+sinifsiz (2+1=3), rollover_id ile
select is((
  select count(*)::int from audit_log
  where action = 'child.class_assigned' and diff->>'rollover_id' = '11500000-0000-0000-0000-000000000950'),
  3, '71: child.class_assigned sayısı = terfi+sinifsiz (3)'); -- 71
-- 72) child.status_changed sayısı = mezun+ayrildi (1+1=2)
select is((
  select count(*)::int from audit_log
  where action = 'child.status_changed' and diff->>'rollover_id' = '11500000-0000-0000-0000-000000000950'),
  2, '72: child.status_changed sayısı = mezun+ayrildi (2)'); -- 72
-- 73) audit diff'lerinde çocuk adı/soyadı GEÇMEZ (CH_S_MEZUN'un adı 'BasariliMezun')
select is((
  select bool_and(diff::text not ilike '%BasariliMezun%' and not (diff ? 'first_name') and not (diff ? 'last_name'))
  from audit_log
  where (action = 'child.class_assigned' or action = 'child.status_changed')
    and diff->>'rollover_id' = '11500000-0000-0000-0000-000000000950'),
  true, '73: audit diffleri ad/soyad taşımaz'); -- 73

-- 74) ikinci apply (aynı satır) -> gecersiz_durum
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000001','11500000-0000-0000-0000-000000000950'))$$,
  'P0001', 'gecersiz_durum', '74: ikinci apply -> gecersiz_durum'); -- 74
reset role;

-- ════════════════════════════════════════════════════════════════════
-- F. cari_egitim_yili — ÜYELİK KAPISI + sınır günü (75-77, G67-B A1
--    düzeltmesi: rol kısıtı YOK ama üyelik ŞART — `current_role(p_org) is
--    null` ⇔ üye DEĞİL; 77: G67-D2 düzeltmesi, 25'in sınır gününün diğer
--    yakası).
-- ════════════════════════════════════════════════════════════════════

-- 75) org1'in ÜYESİ OLMAYAN bir çağıran (org2 owner'ı) -> yetkisiz
set local role authenticated; select pg_temp.g67_jwt('dddd1150-0000-0000-0000-000000000001');
select throws_ok($$select public.cari_egitim_yili('11500000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz', '75: üye olmayan çağıran -> yetkisiz'); -- 75
reset role;

-- 76) org1'in üyesi (owner1) -> organization_settings'teki cari yılla AYNI
--     geçerli değeri döner (75'in pozitif eşi; sabit yıl yazılmaz — 56-70
--     bölümü org1'in cari yılını '2027-2028'e taşıdı, testin kendisi bu
--     satıra bağımlı kalmadan kaynakla karşılaştırır).
set local role authenticated; select pg_temp.g67_jwt('aaaa1150-0000-0000-0000-000000000001');
select is((
  select public.cari_egitim_yili('11500000-0000-0000-0000-000000000001')),
  (select current_academic_year from organization_settings where organization_id = '11500000-0000-0000-0000-000000000001'),
  '76: üye çağıran -> organization_settings ile AYNI cari yıl'); -- 76
reset role;

-- 77) sınır gününün DİĞER yakası (25'in ikizi) — organization_settings satırı
--     OLMAYAN org3 + owner3 ile 31 Temmuz (Ağustos'tan ÖNCE) -> hâlâ ÖNCEKİ
--     eğitim yılı ('2025-2026'), 1 Ağustos'ta değil.
set local role authenticated; select pg_temp.g67_jwt('eeee1150-0000-0000-0000-000000000001');
select is(
  (select public.cari_egitim_yili('11500000-0000-0000-0000-000000000003', date '2026-07-31')),
  '2025-2026',
  '77: 31 Temmuz henüz yeni eğitim yılını başlatmaz (25''in sınır ikizi)'); -- 77
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G. apply_academic_year_rollover — ÇOK kampüslü org (78, G67-D2
--    düzeltmesi). 42/43'ün (tek kampüslü org5 pozitifi) POZİTİF EŞİDİR
--    (K4 kuralı): org6 İKİ aktif kampüslü, plan satırında location_id null
--    -> trigger dolduramaz, kontrollü 'gecersiz_girdi' (ham Postgres NOT
--    NULL hatası SIZMAZ).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g67_jwt('bbcc1150-0000-0000-0000-000000000001');
select throws_ok($$select public.apply_academic_year_rollover(pg_temp.g67_apply_p(
  '11500000-0000-0000-0000-000000000006','11500000-0000-0000-0000-000000000815'))$$,
  'P0001', 'gecersiz_girdi', '78: çok kampüslü org''da location_id null plan satırı -> gecersiz_girdi'); -- 78
reset role;

-- ════════════════════════════════════════════════════════════════════
-- H. G80 — egitim_yili(date) ve cari_egitim_yili turetim dali PARITESI (Agustos siniri;
--    org3 organization_settings satiri OLMAYAN/turetim dali org'u — 25/77 emsali AYNEN).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g67_jwt('eeee1150-0000-0000-0000-000000000001');
select is(
  public.egitim_yili(date '2026-08-01'),
  (select public.cari_egitim_yili('11500000-0000-0000-0000-000000000003', date '2026-08-01')),
  'G80: egitim_yili ve cari_egitim_yili turetim dali 1 Agustos ta AYNI'); -- 79
select is(
  public.egitim_yili(date '2026-07-31'),
  (select public.cari_egitim_yili('11500000-0000-0000-0000-000000000003', date '2026-07-31')),
  'G80: egitim_yili ve cari_egitim_yili turetim dali 31 Temmuz da AYNI'); -- 80
reset role;

select * from finish();
rollback;
