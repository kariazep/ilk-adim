-- G41 Görev 1 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §4, §4.2,
-- §4.3) — başvuru tarafı şeması: `applications`ın konum (havuz/doğrudan/
-- havuz dışı) + aile grubu + sınıf talebi kolonları, `application_family_
-- groups` + `application_class_requests` tabloları, ve `anonimize_lottery_
-- applications`'ın yeni kapsamı. Kaynak migration: 20260829100000_g41_
-- basvuru_sema.sql.
--
-- Kalıp/stil emsali: 117_g69_veri_disa_aktarma.sql (K4 sahte-yeşil disiplini, rol/JWT
-- geçiş kalıbı, fikstür kuralı — superuser yazımından önce `reset role` +
-- boş jwt claims), 95_g40_grant_paritesi.sql (ACL nokta atışı kalıbı).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in aynı dosyada
-- POZİTİF ikizi var.
--
-- UUID öneki (dosya no 96): org A96 96101010-…-101011 (ana fikstür), org
-- B96 …-101012 (izolasyon hedefi). Kullanıcılar aaaaaa96…(owner A96)/
-- 999999-96…(owner B96) (Y5-4b: teacher A96 fikstürü kalktı). Başvurular 96601000…
-- (yapısal/RLS fikstürü), 96602000…(anonimleştirme fikstürü), aile grubu
-- 96701000…, sınıf talebi 96801000….

begin;
create extension if not exists pgtap with schema extensions;
select plan(52); -- Y3-2a: 58→56 — BÖLÜM E'nin iki tetikleyici varlık iddiası (#50, #51) çıktı (tetikleyici 82 tablodan söküldü) · Y3-4a: 56→54 — BÖLÜM E'nin iki mfa_aal2_kapisi varlık iddiası (#52, #53) düştü · Y5-4b: 54→52 — teacher A96 rol negatifleri (#38, #39) ve teacher üyeliği kalktı (rol dışı üyelik yalnız 147 duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (superuser). Org A96 (owner, 1 lokasyon) · Org B96
-- (owner, 1 lokasyon) — applications için gerekli minimum "Merkez"
-- lokasyonu her org için otomatik var (create_default_location trigger'ı,
-- 20260812100000).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa96-0000-0000-0000-000000000001','authenticated','authenticated','owner-a96@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','99999996-0000-0000-0000-000000000001','authenticated','authenticated','owner-b96@test.local', now());

insert into organizations (id, name, slug) values
  ('96101010-1010-1010-1010-101010101011','Okul A96','okul-a96-test'),
  ('96101010-1010-1010-1010-101010101012','Okul B96','okul-b96-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','owner','active'),
  ('96101010-1010-1010-1010-101010101012','99999996-0000-0000-0000-000000000001','owner','active');

-- Yapısal/RLS fikstürü — app1/app2 org A96'da (sınıf talebi çifti); app_b1
-- org B96'da (bileşik FK çapraz-org negatifi). app_b1'in id'si BİLEREK
-- app1'den küçük (kanonik sıra CHECK'ini app_b1<app1 ile TATMİN eder, FK
-- ihlalini SAF haliyle test eder).
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status)
values
  ('96601000-0000-0000-0000-000000000000','96101010-1010-1010-1010-101010101012','2027-2028','Fixture96','B1','2023-02-01','Veli96 B1','05550009000','pending'),
  ('96601000-0000-0000-0000-000000000001','96101010-1010-1010-1010-101010101011','2027-2028','Fixture96','App1','2023-02-02','Veli96 A1','05550009001','pending'),
  ('96601000-0000-0000-0000-000000000002','96101010-1010-1010-1010-101010101011','2027-2028','Fixture96','App2','2023-02-03','Veli96 A2','05550009002','pending');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — `applications` CHECK'leri: konum×gerekçe kodu eşlemesi (§4.2),
-- gerekçe-notu zorunluluğu, özel eğitim rıza zinciri, doğrudan-yalnız
-- yaş-grubu-geçersiz-kılma.
-- ════════════════════════════════════════════════════════════════════

-- A1-A9: konum × gerekçe kodu matrisi (en az 6 negatif vaka + üç kovanın
-- pozitif ikizleri).
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Havuz1','2023-01-01','Veli96 A','05550000101','havuz','diger')$$,
  '23514', null,
  'CHECK negatif: lottery_position=havuz + position_reason_code dolu -> eslesme ihlali'); -- 1
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Havuz2','2023-01-02','Veli96 A','05550000102','havuz')$$,
  'CHECK pozitif (K4 esi): lottery_position=havuz + position_reason_code NULL -> basarili'); -- 2
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Dogrudan1','2023-01-03','Veli96 A','05550000103','dogrudan')$$,
  '23514', null,
  'CHECK negatif: lottery_position=dogrudan + position_reason_code NULL -> ihlal (IN NULL bosluk kapatildi)'); -- 3
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Dogrudan2','2023-01-04','Veli96 A','05550000104','dogrudan','yas_disi')$$,
  '23514', null,
  'CHECK negatif: lottery_position=dogrudan + havuz_disi kodu (yas_disi) -> capraz-kova ihlali'); -- 4
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Dogrudan3','2023-01-05','Veli96 A','05550000105','dogrudan','sehit_gazi')$$,
  'CHECK pozitif (K4 esi): lottery_position=dogrudan + gecerli kod (sehit_gazi) -> basarili'); -- 5
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','HavuzDisi1','2023-01-06','Veli96 A','05550000106','havuz_disi')$$,
  '23514', null,
  'CHECK negatif: lottery_position=havuz_disi + position_reason_code NULL -> ihlal'); -- 6
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','HavuzDisi2','2023-01-07','Veli96 A','05550000107','havuz_disi','sehit_gazi')$$,
  '23514', null,
  'CHECK negatif: lottery_position=havuz_disi + dogrudan kodu (sehit_gazi) -> capraz-kova ihlali'); -- 7
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','HavuzDisi3','2023-01-08','Veli96 A','05550000108','havuz_disi','yas_disi')$$,
  'CHECK pozitif (K4 esi): lottery_position=havuz_disi + gecerli kod (yas_disi) -> basarili'); -- 8
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Yanlis','2023-01-09','Veli96 A','05550000109','yanlis_deger')$$,
  '23514', null,
  'CHECK negatif: lottery_position gecersiz deger -> applications_lottery_position_check ihlali'); -- 9

-- A10-A13: position_note zorunlulugu (okul_karari/diger) + uzunluk siniri.
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','OkulKarari1','2023-01-10','Veli96 A','05550000110','dogrudan','okul_karari')$$,
  '23514', null,
  'CHECK negatif: position_reason_code=okul_karari + position_note NULL -> zorunlu not ihlali'); -- 10
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, position_note)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Diger1','2023-01-11','Veli96 A','05550000111','havuz_disi','diger','   ')$$,
  '23514', null,
  'CHECK negatif: position_reason_code=diger + position_note yalniz bosluk -> zorunlu not ihlali (btrim)'); -- 11
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, position_note)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','OkulKarari2','2023-01-12','Veli96 A','05550000112','dogrudan','okul_karari','Yonetim kurulu karari 12.08.2027')$$,
  'CHECK pozitif (K4 esi): okul_karari + dolu not -> basarili'); -- 12
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, position_note)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','UzunNot','2023-01-13','Veli96 A','05550000113','dogrudan','diger', repeat('x', 501))$$,
  '23514', null,
  'CHECK negatif: position_note 500 karakteri asiyor -> uzunluk ihlali'); -- 13

-- A14-A18: ozel egitim -- riza zinciri (iki CHECK, §4.2 AYNEN).
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, special_education)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Se1','2023-01-14','Veli96 A','05550000114', true)$$,
  '23514', null,
  'CHECK negatif: special_education=true + consent_health_data=false -> riza zinciri ihlali'); -- 14
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, special_education, consent_health_data)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Se2','2023-01-15','Veli96 A','05550000115', true, true)$$,
  'CHECK pozitif (K4 esi): special_education=true + consent_health_data=true -> basarili'); -- 15
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, special_education, consent_health_data)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Se3','2023-01-16','Veli96 A','05550000116', 'dogrudan','ozel_egitim', false, true)$$,
  '23514', null,
  'CHECK negatif: position_reason_code=ozel_egitim + special_education=false -> gerekce-riza zinciri ihlali'); -- 16
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, special_education, consent_health_data)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Se4','2023-01-17','Veli96 A','05550000117', 'dogrudan','ozel_egitim', true, false)$$,
  '23514', null,
  'CHECK negatif: position_reason_code=ozel_egitim + consent_health_data=false -> ihlal (SE true olsa da riza sart)'); -- 17
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, special_education, consent_health_data)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Se5','2023-01-18','Veli96 A','05550000118', 'dogrudan','ozel_egitim', true, true)$$,
  'CHECK pozitif (K4 esi): ozel_egitim + special_education=true + consent_health_data=true -> basarili'); -- 18

-- A19-A20: age_group_key_override yalnız 'dogrudan'.
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, age_group_key_override)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Age1','2023-01-19','Veli96 A','05550000119', 'havuz','buyuk')$$,
  '23514', null,
  'CHECK negatif: lottery_position=havuz + age_group_key_override dolu -> yalniz-dogrudan ihlali'); -- 19
select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, lottery_position, position_reason_code, age_group_key_override)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','Chk','Age2','2023-01-20','Veli96 A','05550000120', 'dogrudan','sehit_gazi','buyuk')$$,
  'CHECK pozitif (K4 esi): lottery_position=dogrudan + age_group_key_override dolu -> basarili'); -- 20

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — `application_family_groups` + `application_class_requests`
-- CHECK'leri, kanonik sıra CHECK'i, kanonik-çift unique'i, bileşik FK.
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$insert into application_family_groups (organization_id, period, class_preference, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','yanlis','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_family_groups.class_preference gecersiz deger'); -- 21
select throws_ok(
  $$insert into application_family_groups (organization_id, period, note, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028', repeat('y', 501), 'aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_family_groups.note 500 karakteri asiyor'); -- 22
select lives_ok(
  $$insert into application_family_groups (id, organization_id, period, class_preference, note, created_by)
    values ('96701000-0000-0000-0000-000000000001','96101010-1010-1010-1010-101010101011','2027-2028','ayni','Ikiz kardesler', 'aaaaaa96-0000-0000-0000-000000000001')$$,
  'CHECK pozitif (K4 esi + RLS fikstürü): gecerli aile grubu basariyla olusturuldu'); -- 23

-- app1'i az önce oluşan aile grubuna bağla (RLS'in "applications üzerinden
-- exists" kalıbının bulacağı satır).
update applications set family_group_id = '96701000-0000-0000-0000-000000000001'
 where id = '96601000-0000-0000-0000-000000000001';

-- Düzeltme turu 1 eki — `applications_family_group_id_fk`nin bileşik-FK +
-- NO ACTION davranışının testi (kontrolör bulgusu IMPORTANT). Fikstür: org
-- B96'da bir aile grubu (çapraz-org negatifinin hedefi) + org A96'da HİÇBİR
-- başvuru tarafından referans edilmeyen bir aile grubu (NO ACTION'ın
-- yalnız referanslı satırda engellediğinin pozitif kanıtı).
insert into application_family_groups (id, organization_id, period, created_by) values
  ('96701000-0000-0000-0000-000000000002','96101010-1010-1010-1010-101010101012','2027-2028','99999996-0000-0000-0000-000000000001'),
  ('96701000-0000-0000-0000-000000000003','96101010-1010-1010-1010-101010101011','2027-2028','aaaaaa96-0000-0000-0000-000000000001');

select throws_ok(
  $$update applications set family_group_id = '96701000-0000-0000-0000-000000000002'
     where id = '96601000-0000-0000-0000-000000000002'$$,
  '23503', null,
  'CHECK negatif: bilesik FK -- family_group_id org B96 grubuna ait, applications.organization_id A96 -> FK ihlali'); -- 24
select throws_ok(
  $$delete from application_family_groups where id = '96701000-0000-0000-0000-000000000001'$$,
  '23503', null,
  'CHECK negatif: FK NO ACTION -- app1 tarafindan referans edilen aile grubu SILINEMEZ (bag temizligi RPC nin isi)'); -- 25
select lives_ok(
  $$delete from application_family_groups where id = '96701000-0000-0000-0000-000000000003'$$,
  'CHECK pozitif (K4 esi): referans edilmeyen aile grubu SILINEBILIR (NO ACTION yalniz referansli satirda engeller)'); -- 26

select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','yanlis','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_class_requests.kind gecersiz deger'); -- 27
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, source, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','ayni','yanlis','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_class_requests.source gecersiz deger'); -- 28
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, note, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','ayni', repeat('z', 501), 'aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_class_requests.note 500 karakteri asiyor'); -- 29
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000002','96601000-0000-0000-0000-000000000001','ayni','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23514', null,
  'CHECK negatif: application_id > other_application_id -> kanonik sira ihlali'); -- 30
select lives_ok(
  $$insert into application_class_requests (id, organization_id, period, application_id, other_application_id, kind, source, created_by)
    values ('96801000-0000-0000-0000-000000000001','96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','ayni','veli','aaaaaa96-0000-0000-0000-000000000001')$$,
  'CHECK pozitif (K4 esi + RLS fikstürü): gecerli sinif talebi basariyla olusturuldu'); -- 31
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','ayri','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23505', null,
  'CHECK negatif: (application_id, other_application_id) cifti tekrar -> kanonik-cift unique ihlali'); -- 32
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000000','96601000-0000-0000-0000-000000000001','ayni','aaaaaa96-0000-0000-0000-000000000001')$$,
  '23503', null,
  'CHECK negatif: bilesik FK -- application_id (96601000…0000) org B96ya ait, organization_id A96 -> FK ihlali'); -- 33

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — kiracı izolasyonu (Y5-4b: teacher rol negatifi #38-#39 kalktı).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa96-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from application_family_groups where id = '96701000-0000-0000-0000-000000000001'),
  1, 'izolasyon (K4 pozitif): owner A96 KENDI aile grubunu GORUR'); -- 34
select is(
  (select count(*)::int from application_class_requests where id = '96801000-0000-0000-0000-000000000001'),
  1, 'izolasyon (K4 pozitif): owner A96 KENDI sinif talebini GORUR'); -- 35
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999996-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from application_family_groups where organization_id = '96101010-1010-1010-1010-101010101011'),
  0, 'izolasyon: owner B96 org A96 nin aile grubunu GOREMEZ'); -- 36
select is(
  (select count(*)::int from application_class_requests where organization_id = '96101010-1010-1010-1010-101010101011'),
  0, 'izolasyon: owner B96 org A96 nin sinif talebini GOREMEZ'); -- 37
reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — authenticated DOGRUDAN INSERT edemez (42501) + grant sıfırlığı.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa96-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into application_family_groups (organization_id, period, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','aaaaaa96-0000-0000-0000-000000000001')$$,
  '42501', null,
  'grant: authenticated application_family_groups a DOGRUDAN INSERT edemez (yol yalniz gelecek DEFINER RPC)'); -- 40
select throws_ok(
  $$insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, created_by)
    values ('96101010-1010-1010-1010-101010101011','2027-2028','96601000-0000-0000-0000-000000000001','96601000-0000-0000-0000-000000000002','ayni','aaaaaa96-0000-0000-0000-000000000001')$$,
  '42501', null,
  'grant: authenticated application_class_requests e DOGRUDAN INSERT edemez'); -- 41
reset role;
select set_config('request.jwt.claims', '', true);

select is(has_table_privilege('anon', 'public.application_family_groups', 'SELECT'), false,
  'grant: anon application_family_groups i SELECT edemez'); -- 42
select is(has_table_privilege('anon', 'public.application_family_groups', 'INSERT'), false,
  'grant: anon application_family_groups a INSERT edemez'); -- 43
select is(has_table_privilege('anon', 'public.application_class_requests', 'SELECT'), false,
  'grant: anon application_class_requests i SELECT edemez'); -- 44
select is(has_table_privilege('anon', 'public.application_class_requests', 'INSERT'), false,
  'grant: anon application_class_requests e INSERT edemez'); -- 45
select is(has_table_privilege('authenticated', 'public.application_family_groups', 'SELECT'), true,
  'K4: authenticated application_family_groups i SELECT edebilir'); -- 46
select is(has_table_privilege('authenticated', 'public.application_family_groups', 'INSERT'), false,
  'grant: authenticated application_family_groups a tablo-seviyesi INSERT hakki YOK'); -- 47
select is(has_table_privilege('authenticated', 'public.application_class_requests', 'SELECT'), true,
  'K4: authenticated application_class_requests i SELECT edebilir'); -- 48
select is(has_table_privilege('authenticated', 'public.application_class_requests', 'INSERT'), false,
  'grant: authenticated application_class_requests e tablo-seviyesi INSERT hakki YOK'); -- 49

-- (52), (53) iki mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü,
-- numaralar boş kalır. Yazma bekçisi tetikleyicisi iddiaları tetikleyiciyle birlikte kalktı (Y3-2a, 2026-11-14).

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — `anonimize_lottery_applications` yeni kapsamı: status=
-- 'waitlisted' (mevcut, regresyon) OR (status='pending' AND lottery_
-- position='havuz_disi') (YENİ); anonimleşmede position_note=null da
-- yazılır.
-- ════════════════════════════════════════════════════════════════════

insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status, lottery_position, position_reason_code, position_note)
values
  ('96602000-0000-0000-0000-000000000001','96101010-1010-1010-1010-101010101011','2020-2021','AnonEski1','Testi','2019-01-01','Veli96 Anon1','05550008001','waitlisted','havuz', null, null),
  ('96602000-0000-0000-0000-000000000002','96101010-1010-1010-1010-101010101011','2020-2021','AnonEski2','Testi','2019-01-02','Veli96 Anon2','05550008002','pending','havuz_disi','yas_disi','Yas siniri disi not'),
  ('96602000-0000-0000-0000-000000000003','96101010-1010-1010-1010-101010101011','2020-2021','AnonHavuzEski','Testi','2019-01-03','Veli96 Anon3','05550008003','pending','havuz', null, null),
  ('96602000-0000-0000-0000-000000000004','96101010-1010-1010-1010-101010101011','2027-2028','AnonYeniHavuzDisi','Testi','2023-01-04','Veli96 Anon4','05550008004','pending','havuz_disi','belge_eksik', null);

set local role service_role;
select is(
  public.anonimize_lottery_applications(), 2,
  'anonimize_lottery_applications: YENI kapsamla TAM 2 satir anonimlesti (waitlisted eski + pending+havuz_disi eski)'); -- 54
reset role;

select is(
  (select child_first_name from applications where id = '96602000-0000-0000-0000-000000000001'),
  'ANONİM',
  'anonimize (regresyon): eski waitlisted satir GERCEKTEN anonimlesti (mevcut kapsam korundu)'); -- 55
select is(
  (select jsonb_build_object('first', child_first_name, 'note', position_note) from applications where id = '96602000-0000-0000-0000-000000000002'),
  jsonb_build_object('first', 'ANONİM', 'note', null),
  'anonimize (YENI kapsam): pending+havuz_disi eski satir anonimlesti VE position_note null yazildi'); -- 56
select is(
  (select child_first_name from applications where id = '96602000-0000-0000-0000-000000000003'),
  'AnonHavuzEski',
  'anonimize (K4 negatif ikiz): pending+havuz (havuz DISI degil) eski satir anonimlesMEDI -- kapsam asiri genislemedi'); -- 57
select is(
  (select child_first_name from applications where id = '96602000-0000-0000-0000-000000000004'),
  'AnonYeniHavuzDisi',
  'anonimize (K4 negatif ikiz): pending+havuz_disi GUNCEL donem esik dolmadigi icin anonimlesMEDI'); -- 58

select * from finish();
rollback;
