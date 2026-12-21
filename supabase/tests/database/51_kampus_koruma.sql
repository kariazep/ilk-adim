begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- G20 Faz 4B — `protect_last_active_location()` trigger'ı (20260812160000_
-- g20_son_aktif_kampus.sql). Kaynak: G20 Faz 4B görev kartı B4.
--
-- Trigger BEFORE UPDATE olduğundan RLS'ten TAMAMEN BAĞIMSIZ çalışır (RLS
-- bypass trigger'ı ATLAMAZ) — bu yüzden rol/JWT kurulumu GEREKMEZ, testler
-- doğrudan postgres rolüyle çalışır (45-50 dosyalarındaki set_config/
-- set local role kalıbı burada YOK).
--
-- UUID kalıbı (dosya numarası önek — 45-51 AYNEN): org A51 (TEK aktif
-- kampüs, temel senaryo), org B51 (İKİ aktif kampüs, sırayla pasife alma +
-- kolon-değişimi senaryoları), org D51 (TEK aktif kampüs, B51 ile AYNI ANDA
-- var olarak izolasyon kanıtı — trigger organization_id'YE GÖRE SÜZMEZSE
-- B51'in aktif satırları D51'in tek kampüsünü "alternatif" sanıp YANLIŞLIKLA
-- İZİN VERİRDİ).

insert into organizations (id, name, slug) values
  ('51101010-1010-1010-1010-101010101011','Okul A51','okul-a51-test'),
  ('51101010-1010-1010-1010-101010101012','Okul B51','okul-b51-test'),
  ('51101010-1010-1010-1010-101010101013','Okul D51','okul-d51-test');

delete from locations where organization_id in (
  '51101010-1010-1010-1010-101010101011','51101010-1010-1010-1010-101010101012','51101010-1010-1010-1010-101010101013'
);
insert into locations (id, organization_id, name, is_active) values
  ('51201010-0000-0000-0000-000000000001','51101010-1010-1010-1010-101010101011','Kampüs A51', true),
  ('51201010-0000-0000-0000-000000000002','51101010-1010-1010-1010-101010101012','Kampüs B51-1', true),
  ('51201010-0000-0000-0000-000000000003','51101010-1010-1010-1010-101010101012','Kampüs B51-2', true),
  ('51201010-0000-0000-0000-000000000004','51101010-1010-1010-1010-101010101013','Kampüs D51', true);

-- (1) Tek aktif kampüsü pasife alma (org A51) → reddedilir.
select throws_ok(
  $$update locations set is_active = false where id = '51201010-0000-0000-0000-000000000001'$$,
  'P0001', 'son_aktif_kampus',
  'son aktif kampus: org A51''in tek aktif kampusu pasife alinamaz'
); -- 1

-- (2-3) İki kampüslü org B51 — birini pasife alma serbest.
select lives_ok(
  $$update locations set is_active = false where id = '51201010-0000-0000-0000-000000000002'$$,
  'son aktif kampus: org B51 iki aktif kampusten birini pasife alabilir'
); -- 2
select results_eq(
  $$select is_active from locations where id = '51201010-0000-0000-0000-000000000002'$$,
  array[false],
  'son aktif kampus: pasife alinan satir gercekten pasif'
); -- 3

-- (4) Şimdi org B51'de TEK aktif kalan kampüsü pasife alma → reddedilir.
select throws_ok(
  $$update locations set is_active = false where id = '51201010-0000-0000-0000-000000000003'$$,
  'P0001', 'son_aktif_kampus',
  'son aktif kampus: org B51''in kalan tek aktif kampusu da pasife alinamaz'
); -- 4

-- (5) Pasif kampüsü YENİDEN aktifleştirme her zaman serbest (false→true
-- trigger'ın koşuluna (old.is_active AND NOT new.is_active) hiç GİRMEZ).
select lives_ok(
  $$update locations set is_active = true where id = '51201010-0000-0000-0000-000000000002'$$,
  'son aktif kampus: pasif kampusu yeniden aktiflestirme (false->true) serbest'
); -- 5

-- (6) Durum-dışı kolon güncellemesi (ad değişimi) trigger'ı hiç TETİKLEMEZ.
select lives_ok(
  $$update locations set name = 'Kampüs B51-2 (Yeni Ad)' where id = '51201010-0000-0000-0000-000000000003'$$,
  'son aktif kampus: ad degisimi (is_active dokunulmuyor) trigger tetiklemez'
); -- 6

-- (7) İzolasyon: org D51'in TEK aktif kampüsü — org B51'in (bu noktada
-- İKİ aktif satırı olan, adım 5 sonrası) varlığı org D51'in kendi
-- sayımını ETKİLEMEZ; trigger organization_id'YE GÖRE doğru süzülüyorsa
-- yine reddeder.
select throws_ok(
  $$update locations set is_active = false where id = '51201010-0000-0000-0000-000000000004'$$,
  'P0001', 'son_aktif_kampus',
  'son aktif kampus: org D51 baska orgun aktif kampuslerinden ETKILENMEZ (izolasyon)'
); -- 7

select * from finish();
rollback;
