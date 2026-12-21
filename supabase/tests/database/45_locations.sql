begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-4: 32→23 — user_locations tablosu, otomatik atama tetikleyicisi ve işlevi düştü (20261211100000): (2) ve (30)/(31) yokluk iddiasına çevrildi; (4), (7), (10), (11), (26)-(29), (32) silindi; (14) admin iki kampüsü görür, (15) öğretmen boş küme · Y5-4b: 23→17 — rol dışı üyelik süpürmesi: öğretmen / veli / muhasebe fikstürleri ve onlarla koşan (15), (16), (17), (21), (23), (24) silindi (rol dışı üyelik yalnız 147 duman dosyasında)

-- G20 Faz 1 — locations şeması: yapı + CHECK/unique/bileşik-FK kısıtları +
-- current_location_ids(p_org) erişim kümesi + locations RLS
-- (SELECT/INSERT/UPDATE/DELETE). user_locations tablosu, onun RLS'i ve
-- tek-lokasyonda otomatik atama trigger'ı Y5-4'te kalktı (yokluk iddiaları
-- (2), (30), (31)). Kaynak: G20 Faz 1 görev kartı. İskelet:
-- 29_events.sql (iki-org kurulumu + set local role authenticated + set_config
-- kalıbı + throws_ok 4-argümanlı biçim), 44_muhasebe_rol.sql (Y5-4b'de kalktı) (dosya-numarası
-- önekli UUID konvansiyonu). Kendi org+user fikstürünü kendisi kurar.
--
-- Not (A1/A2 kalıcı ders — bkz. 15_saglamlastirma.sql başlık yorumu): pgTAP'ın
-- text,text,text throws_ok overload'u 2. argüman 5 karakter olduğunda
-- (42501/23505/23503 hepsi 5 karakter) 3. argümanı description DEĞİL
-- beklenen hata metni sayıyor — bu yüzden HER throws_ok çağrısı 4 argümanlı
-- form kullanır (errmsg null bırakılabilir, description HER ZAMAN 4. argüman).
--
-- UUID kalıbı (dosya numarası önek — 44_muhasebe_rol.sql (Y5-4b'de kalktı) AYNEN): kullanıcılar
-- aaaaaa45 (owner A) / bbbbbb45 (admin A) / eeeeee45 (owner B), org id'leri
-- 45101010-...-101011/12/13, lokasyonlar 45201010-...-0000000000NN.
-- Y5-4b: öğretmen / veli / muhasebe hesapları ve üyelikleri (cccccc45,
-- dddddd45, ffffff45, 77777745, 88888845, 99999945) kalktı.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). SIRA ÖNEMLİ: önce A'nın İKİ
-- lokasyonu + B'nin bir lokasyonu + C'nin TEK lokasyonu, SONRA
-- organization_members satırları. Tarihçe: bu sıra, A'da 2 aktif lokasyon
-- olduğu için otomatik atama trigger'ının A'nın ilk üyelerinde
-- tetiklenmemesi içindi (test 32 bunu doğruluyordu); trigger Y5-4'te kalktı,
-- test 32 silindi.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa45-0000-0000-0000-000000000001','authenticated','authenticated','owner-a45@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb45-0000-0000-0000-000000000001','authenticated','authenticated','admin-a45@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee45-0000-0000-0000-000000000001','authenticated','authenticated','owner-b45@test.local', now());

insert into organizations (id, name, slug) values
  ('45101010-1010-1010-1010-101010101011','Okul A45','okul-a45-test'),
  ('45101010-1010-1010-1010-101010101012','Okul B45','okul-b45-test'),
  ('45101010-1010-1010-1010-101010101013','Okul C45','okul-c45-test');

-- Faz 2'nin org_default_location trigger'ı (S1) her yeni org'a otomatik
-- "Merkez" açıyor. Bu dosyanın sayım assertion'ları (13/18/21/30) org başına
-- KESİN lokasyon sayısına dayandığı için otomatik satırlar temizlenip
-- fixture kendi lokasyonlarını kuruyor.
delete from locations where organization_id in (
  '45101010-1010-1010-1010-101010101011',
  '45101010-1010-1010-1010-101010101012',
  '45101010-1010-1010-1010-101010101013');

-- Lokasyonlar (üyeliklerden ÖNCE): A'nın İKİ'si (L1/L2), B'nin biri (L3),
-- C'nin TEK'i (L4 — trigger testi test 30'un ön koşulu).
insert into locations (id, organization_id, name) values
  ('45201010-0000-0000-0000-000000000001','45101010-1010-1010-1010-101010101011','Kampüs 1'),
  ('45201010-0000-0000-0000-000000000002','45101010-1010-1010-1010-101010101011','Kampüs 2'),
  ('45201010-0000-0000-0000-000000000003','45101010-1010-1010-1010-101010101012','Lokasyon B45'),
  ('45201010-0000-0000-0000-000000000004','45101010-1010-1010-1010-101010101013','Lokasyon C45');

insert into organization_members (organization_id, user_id, role, status) values
  ('45101010-1010-1010-1010-101010101011','aaaaaa45-0000-0000-0000-000000000001','owner','active'),
  ('45101010-1010-1010-1010-101010101011','bbbbbb45-0000-0000-0000-000000000001','admin','active'),
  ('45101010-1010-1010-1010-101010101012','eeeeee45-0000-0000-0000-000000000001','owner','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü). Kampüs kümesi rolden
-- türer: owner / admin okulun bütün kampüsleri, öbür roller boş küme.

-- ════════════════════════════════════════════════════════════════════
-- (1-8) Yapı: tablolar + RLS + PK + indeksler + fonksiyon.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','locations','locations tablosu var'); -- 1
select hasnt_table('public','user_locations','Y5-4: user_locations tablosu YOK'); -- 2
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='locations'),
  true, 'locations RLS açık'); -- 3
select col_is_pk('public','locations','id','locations.id PK'); -- 5
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='locations'
    and indexname='locations_organization_id_name_key'$$,
  'locations (organization_id, name) unique index''i var'); -- 6
select has_function('public','current_location_ids', array['uuid'], 'current_location_ids(uuid) var'); -- 8

-- ════════════════════════════════════════════════════════════════════
-- (9-11) Kısıtlar: unique(org,name). Y5-4: user_locations'ın unique(user,
-- location) ve bileşik FK iddiaları (10, 11) tabloyla birlikte silindi.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into locations (organization_id, name)
    values ('45101010-1010-1010-1010-101010101011','Kampüs 1')$$,
  '23505', null,
  'unique: ayni org+name ile ikinci lokasyon reddedilir'); -- 9

-- (12) updated_at trigger'ı.
-- NOT (transaction saati tuzağı): now() = transaction_timestamp(), yani bir
-- transaction boyunca SABİTTİR. Bu pgTAP dosyası tek bir begin;…rollback;
-- içinde koştuğu için fixture'ın created_at'i ile trigger'ın yazdığı
-- updated_at AYNI T anını taşır — "updated_at > created_at" ASLA doğru
-- olamaz. Trigger'ın çalıştığının transaction-zamanından BAĞIMSIZ kanıtı:
-- updated_at'i elle geçmişe yazmayı dene, trigger onu now()'a geri çeksin.
update locations set updated_at = '2020-01-01T00:00:00Z'
  where id = '45201010-0000-0000-0000-000000000001';
select is(
  (select updated_at from locations where id = '45201010-0000-0000-0000-000000000001'),
  now(),
  'set_updated_at trigger: elle geçmişe yazılan updated_at now()''a geri çekildi'); -- 12

-- ════════════════════════════════════════════════════════════════════
-- (13-17) current_location_ids(p_org) rol-farkındalıklı davranışı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"aaaaaa45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select * from public.current_location_ids('45101010-1010-1010-1010-101010101011') order by 1$$,
  array['45201010-0000-0000-0000-000000000001'::uuid,'45201010-0000-0000-0000-000000000002'::uuid],
  'current_location_ids: owner A org''un İKİ lokasyonunu da görür (L1+L2)'); -- 13

select set_config('request.jwt.claims','{"sub":"bbbbbb45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select * from public.current_location_ids('45101010-1010-1010-1010-101010101011') order by 1$$,
  array['45201010-0000-0000-0000-000000000001'::uuid,'45201010-0000-0000-0000-000000000002'::uuid],
  'current_location_ids: Y5-4 admin A org''un İKİ lokasyonunu da görür (L1+L2)'); -- 14

-- Y5-4b: (15) öğretmen, (16) muhasebe, (17) veli boş küme iddiaları silindi
-- (karşılığı 147 duman dosyası (q) ve (r) blokları).

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (18-21) locations SELECT RLS — org üyeliği bazlı, atama SELECT'i
-- daraltmaz (current_location_ids yalnız yazma-yüzeyi kapısı, SELECT DEĞİL).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"bbbbbb45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from locations where organization_id='45101010-1010-1010-1010-101010101011'$$,
  array[2], 'locations SELECT RLS: admin A org A''nın İKİ lokasyonunu da görür'); -- 18

select set_config('request.jwt.claims','{"sub":"eeeeee45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from locations where organization_id='45101010-1010-1010-1010-101010101011'$$,
  array[0], 'locations SELECT RLS: owner B org A''nın lokasyonlarını GÖREMEZ (izolasyon)'); -- 19

select set_config('request.jwt.claims','{"sub":"aaaaaa45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from locations where organization_id='45101010-1010-1010-1010-101010101012'$$,
  array[0], 'locations SELECT RLS: owner A org B''nin lokasyonunu GÖREMEZ (simetri)'); -- 20

-- Y5-4b: (21) veli olumlusu silindi (locations_select rol kapısız açık
-- politika; listesi 147 duman dosyası (r) bloğunda kilitli).

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (22-25) locations yazma RLS. EN SONDA (sayım testlerini bozmasın diye).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"bbbbbb45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$insert into locations (organization_id, name) values ('45101010-1010-1010-1010-101010101011','Kampüs 3')$$,
  'locations yazma RLS: admin A insert EDER (Kampüs 3)'); -- 22

-- Y5-4b: (23) öğretmen insert ve (24) öğretmen update olumsuzları silindi.

reset role;

-- owner A delete: locations tablosuna authenticated'e HİÇ DELETE grant'ı
-- verilmedi (bölüm A4) — bu yüzden RLS'in "sessiz 0 satır" davranışından
-- FARKLI olarak Postgres ACL katmanında "permission denied for table
-- locations" (42501) hatası RLS değerlendirmesinden ÖNCE fırlar (grant
-- eksikliği ile RLS-policy eksikliği FARKLI katmanlar — bkz. rapor "plandan
-- sapma" notu).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa45-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$delete from locations where id = '45201010-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table locations',
  'locations yazma RLS: owner A delete EDEMEZ (DELETE grant hiç yok)'); -- 25
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (26-29) user_locations RLS — Y5-4: tabloyla birlikte silindi (yokluğu (2)).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (30-32) Tek-lokasyon otomatik atama trigger'ı — Y5-4: tetikleyici ve
-- işlevi düştü; (30) ve (31) yokluk iddiasına çevrildi, (32) silindi
-- (tetikleyicinin çoklu kampüs dalını sınıyordu; karşılığı (30)). Y5-4b:
-- bu bölümün üç rol dışı üyelik fikstürü kalktı.
-- ════════════════════════════════════════════════════════════════════

select hasnt_trigger('public','organization_members','org_member_default_location',
  'Y5-4: organization_members üzerinde org_member_default_location tetikleyicisi YOK'); -- 30

select hasnt_function('public','assign_default_location',
  'Y5-4: assign_default_location işlevi YOK'); -- 31

select * from finish();
rollback;
