-- G21 Faz 2-A — şoför RPC katmanı testleri: get_drivers/reveal_driver_
-- national_id/save_driver/set_driver_status/set_driver_document. Kaynak:
-- G21 Faz 2-A görev kartı (Opus) ADIM 3. İskelet: 54_drivers.sql:30-88
-- (iki-org + iki-lokasyon fikstürü, `55` önekiyle uyarlandı), 39_service_
-- routes.sql:174-248 (ÜÇ KAPI negatif assert biçimi), fix/g09-medya-anon:
-- 53_medya_acl.sql (ACL kilidi kalıbı — has_function_privilege).
--
-- Dosya numarası: 55 (son dosya bu daldaki 54_drivers.sql idi).

begin;
create extension if not exists pgtap with schema extensions;
select plan(58); -- Y2-2: 64→63 — "save_driver: aktif abonelik yoksa abonelik_yok" iddiası kalktı (abonelik kapısı söküldü) · Y5-4b: 63→58 — rol dışı üyelik süpürmesi: teacher55 hesabı ve üyeliği ile onunla koşan beş "rol kapısında yetkisiz" iddiası (1, 11, 16, 42, 48) silindi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- Org A55: owner55(owner) + adminL1-55(admin; Y5-4'ten beri iki kampüsü de
-- görür). Y5-4b: teacher55(teacher) kalktı.
-- Org B55: ownerB55(owner) — çapraz-kiracı hedefi.
-- staffA55Linked: driverL1'e BAĞLI personel (C12'nin "zaten kullanılan
-- staffId" hedefi). staffB55: B55'e ait personel (C11'in çapraz-org hedefi).
-- driverL1: national_id='12345678901', rotaA55'e AÇIK 'asil' atanmış,
-- 'ehliyet' (is_submitted=true) + 'src-belgesi' (is_submitted=false,
-- file_path DOLU — E5'in "file_path korunur" hedefi) belgeleri var.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa55-0000-0000-0000-000000000001','authenticated','authenticated','owner-a55@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb55-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-55@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd55-0000-0000-0000-000000000001','authenticated','authenticated','owner-b55@test.local', now());

insert into organizations (id, name, slug) values
  ('55101010-1010-1010-1010-101010101011','Okul A55','okul-a55-test'),
  ('55101010-1010-1010-1010-101010101012','Okul B55','okul-b55-test');

delete from locations where organization_id in (
  '55101010-1010-1010-1010-101010101011','55101010-1010-1010-1010-101010101012'
);

insert into locations (id, organization_id, name) values
  ('55201010-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','Kampus 1 A55'),
  ('55201010-0000-0000-0000-000000000002','55101010-1010-1010-1010-101010101011','Kampus 2 A55'),
  ('55201010-0000-0000-0000-000000000003','55101010-1010-1010-1010-101010101012','Kampus B55');

insert into organization_members (organization_id, user_id, role, status) values
  ('55101010-1010-1010-1010-101010101011','aaaaaa55-0000-0000-0000-000000000001','owner','active'),
  ('55101010-1010-1010-1010-101010101011','bbbbbb55-0000-0000-0000-000000000001','admin','active'),
  ('55101010-1010-1010-1010-101010101012','dddddd55-0000-0000-0000-000000000001','owner','active');

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok; adminL1-55
-- adı tarihseldir — kurucu ve yönetici okulun BÜTÜN kampüslerini görür.

insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('55901000-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','Baglantili Personel 55','servis','tam-gun',true,'55201010-0000-0000-0000-000000000001'),
  ('55901000-0000-0000-0000-000000000002','55101010-1010-1010-1010-101010101012','Personel B55','idari','tam-gun',true,'55201010-0000-0000-0000-000000000003');

insert into drivers (id, organization_id, location_id, staff_id, name, national_id, status) values
  ('55601000-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','55201010-0000-0000-0000-000000000001','55901000-0000-0000-0000-000000000001','Sofor55 L1','12345678901','active');
insert into drivers (id, organization_id, location_id, name, status) values
  ('55601000-0000-0000-0000-000000000002','55101010-1010-1010-1010-101010101011','55201010-0000-0000-0000-000000000002','Sofor55 L2','active'),
  ('55601000-0000-0000-0000-000000000003','55101010-1010-1010-1010-101010101012','55201010-0000-0000-0000-000000000003','Sofor55 B','active');

insert into service_routes (id, organization_id, name, location_id) values
  ('55801000-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','RotaA55','55201010-0000-0000-0000-000000000001');

insert into driver_route_assignments (id, organization_id, route_id, driver_id, role) values
  ('55701000-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','55801000-0000-0000-0000-000000000001','55601000-0000-0000-0000-000000000001','asil');

insert into driver_documents (id, organization_id, driver_id, doc_type, is_submitted, file_path) values
  ('55711000-0000-0000-0000-000000000001','55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','ehliyet', true, null),
  ('55711000-0000-0000-0000-000000000002','55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','src-belgesi', false, 'gizli/path/dosya.pdf');

-- ════════════════════════════════════════════════════════════════════
-- A. get_drivers.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (1) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_drivers('55101010-1010-1010-1010-101010101011')$$,
  array[2], 'get_drivers: owner55 A55 un IKI soforunu de gorur');                                                                   -- 2
select results_eq(
  $$select count(*)::int from public.get_drivers('55101010-1010-1010-1010-101010101011', '55201010-0000-0000-0000-000000000001')$$,
  array[1], 'get_drivers: owner55 p_location=L1 ile 1 satir alir');                                                                 -- 3
select results_eq(
  $$select national_id_masked from public.get_drivers('55101010-1010-1010-1010-101010101011') where id = '55601000-0000-0000-0000-000000000001'$$,
  array['123*****01'::text], 'get_drivers: maske bicimi TAM eslesir (123*****01)');                                                 -- 4
select is(
  (select national_id_masked from public.get_drivers('55101010-1010-1010-1010-101010101011') where id = '55601000-0000-0000-0000-000000000002'),
  null, 'get_drivers: TC si olmayan driverL2 nin maskesi null');                                                                    -- 5
select results_eq(
  $$select route_names from public.get_drivers('55101010-1010-1010-1010-101010101011') where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values (array['RotaA55']::text[])$$,
  'get_drivers: route_names driverL1 icin {RotaA55} (yalniz ACIK atama)');                                                          -- 6
select results_eq(
  $$select submitted_doc_types from public.get_drivers('55101010-1010-1010-1010-101010101011') where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values (array['ehliyet']::text[])$$,
  'get_drivers: submitted_doc_types driverL1 icin {ehliyet} (yalniz is_submitted=true)');                                           -- 7
select throws_ok(
  $$select national_id from public.get_drivers('55101010-1010-1010-1010-101010101011')$$,
  '42703', null, 'get_drivers: donus kumesinde ham national_id sutunu YOK (kolon-yok hatasi)');                                     -- 8
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from public.get_drivers('55101010-1010-1010-1010-101010101011')$$,
  array[2], 'Y5-4 kampus: get_drivers adminL1-55 okulun IKI soforunu de alir (L1 + L2)');                                           -- 9
select results_eq(
  $$select count(*)::int from public.get_drivers('55101010-1010-1010-1010-101010101011', '55201010-0000-0000-0000-000000000002')$$,
  array[1], 'Y5-4 kampus: get_drivers adminL1-55 p_location=L2 ile driverL2 yi alir');                                              -- 10
reset role;

-- ════════════════════════════════════════════════════════════════════
-- B. reveal_driver_national_id.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (11) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.reveal_driver_national_id('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz', 'reveal: ownerB55, A55 in soforu icin yetkisiz duser (capraz-kiraci)');                                      -- 12
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- Y5-4: driverL2'nin TC'si yok (null doner) — pozitif kanit audit satiridir.
select public.reveal_driver_national_id('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000002');
reset role;
select is(
  (select count(*)::int from audit_log
    where organization_id='55101010-1010-1010-1010-101010101011' and action='driver.national_id_viewed'
      and entity_id='55601000-0000-0000-0000-000000000002' and actor_id='bbbbbb55-0000-0000-0000-000000000001'),
  1, 'Y5-4 kampus: reveal adminL1-55 okulun obur kampusundeki driverL2 icin calisir (audit satiri 1)');                            -- 13

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select public.reveal_driver_national_id('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001')),
  '12345678901', 'reveal: owner55 driverL1 icin gercek TC kimlik no dondurur');                                                     -- 14
reset role;

select ok(
  (select diff = jsonb_build_object('driver_id', '55601000-0000-0000-0000-000000000001'::uuid)
   from audit_log where organization_id='55101010-1010-1010-1010-101010101011'
     and action='driver.national_id_viewed' and entity_id='55601000-0000-0000-0000-000000000001'),
  'reveal: audit_log driver.national_id_viewed diff YALNIZ driver_id tasir (okunan deger SIZMAZ)');                                 -- 15

-- ════════════════════════════════════════════════════════════════════
-- C. save_driver — ÜÇ KAPI negatifleri + pozitif.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (16) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- Y2-2: "save_driver: aktif abonelik yoksa abonelik_yok" (17) iddiası kalktı — abonelik kapısı söküldü; Y2-4: abonelik fikstürü
-- (satırın silinip yeniden eklenmesi) tablolarla birlikte kalktı.
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":""}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: bos ad gecersiz_girdi ile reddedilir');                                                  -- 18
-- Opus incelemesi D1: status ZORUNLU (tam-degistirme sozlesmesi) — status
-- gonderilmeyen bir cagri artik varsayilan 'active'e DUSMEZ, gecersiz_girdi
-- ile reddedilir (aksi halde pasif bir soforu sessizce yeniden aktiflestirirdi).
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: status gonderilmeden gecersiz_girdi (zorunlu alan, D1 duzeltmesi)');                     -- 19
select throws_ok(
  format($$select public.save_driver('55101010-1010-1010-1010-101010101011', null, jsonb_build_object('name', %L, 'status', 'active'))$$,
    repeat('a', 121)),
  'P0001', 'gecersiz_girdi', 'save_driver: 121 karakterlik ad gecersiz_girdi ile reddedilir');                                      -- 20
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","nationalId":"1234567890","status":"active"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: 10 haneli nationalId gecersiz_girdi ile reddedilir');                                    -- 21
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","nationalId":"1234567890a","status":"active"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: harfli nationalId gecersiz_girdi ile reddedilir');                                       -- 22
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","phone":"abc-gecersiz","status":"active"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: bozuk telefon gecersiz_girdi ile reddedilir');                                           -- 23
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","status":"gecersiz"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: gecersiz status gecersiz_girdi ile reddedilir');                                         -- 24
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","status":"active","contractStart":"2026-02-10","contractEnd":"2026-01-01"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: contractEnd < contractStart gecersiz_girdi ile reddedilir');                             -- 25
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor","status":"active","birthDate":"2026-13-45"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: gecersiz tarih metni gecersiz_girdi ile reddedilir (ham 22008 sizdirmaz)');              -- 26
select throws_ok(
  format($$select public.save_driver('55101010-1010-1010-1010-101010101011', null, jsonb_build_object('name','Test Sofor','status','active','staffId',%L))$$,
    '55901000-0000-0000-0000-000000000002'),
  'P0001', 'gecersiz_girdi', 'save_driver: staffId capraz-org (B55 personeli A55 baglaminda) gecersiz_girdi');                      -- 27
select throws_ok(
  format($$select public.save_driver('55101010-1010-1010-1010-101010101011', null, jsonb_build_object('name','Test Sofor','status','active','staffId',%L))$$,
    '55901000-0000-0000-0000-000000000001'),
  'P0001', 'gecersiz_girdi', 'save_driver: staffId zaten baska sofore bagli (kismi unique) gecersiz_girdi');                        -- 28
select throws_ok(
  format($$select public.save_driver('55101010-1010-1010-1010-101010101011', null, jsonb_build_object('name','Test Sofor','status','active','locationId',%L))$$,
    '55201010-0000-0000-0000-000000000003'),
  'P0001', 'yetkisiz', 'save_driver: erisilemeyen locationId (B55 nin kampusu) yetkisiz');                                          -- 29
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.save_driver('55101010-1010-1010-1010-101010101011', '55601000-0000-0000-0000-000000000002', '{"name":"Guncelleme","status":"active"}'::jsonb);
reset role;
select is(
  (select name from drivers where id = '55601000-0000-0000-0000-000000000002'),
  'Guncelleme', 'Y5-4 kampus: save_driver adminL1-55 okulun obur kampusundeki driverL2 yi gunceller');                             -- 30

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- locationId ACIKCA verilir: A55 IKI aktif lokasyonlu oldugu icin set_
-- location_default trigger'inin tek-lokasyon dali (kolonlar.sql:124-131)
-- burada COZULEMEZ (null doner) — cok kampuslu bir orgda cagiran location_id
-- yi ACIKCA vermek ZORUNDADIR (Faz 1 devir notu, Faz 2 nin isi).
do $$
declare v_id uuid;
begin
  select public.save_driver(
    '55101010-1010-1010-1010-101010101011', null,
    '{"name":"Yeni Sofor Ellibes","nationalId":"98765432109","phone":"05551239999","status":"active","locationId":"55201010-0000-0000-0000-000000000001"}'::jsonb
  ) into v_id;
  if v_id is null then
    raise exception 'save_driver uuid donmedi';
  end if;
  perform set_config('pgtap.new_driver_id', v_id::text, false);
end;
$$;
select ok(current_setting('pgtap.new_driver_id', true) is not null,
  'save_driver: owner55 basariyla YENI sofor kaydeder, uuid doner');                                                                -- 31
reset role;

select results_eq(
  format($$select name, national_id, phone, status from drivers where id = %L$$,
    current_setting('pgtap.new_driver_id')::uuid),
  $$values ('Yeni Sofor Ellibes'::text, '98765432109'::text, '05551239999'::text, 'active'::text)$$,
  'save_driver: yeni satir DOGRU alanlarla eklendi');                                                                               -- 32
select ok(
  (select diff = jsonb_build_object('driver_id', current_setting('pgtap.new_driver_id')::uuid, 'status', 'active')
   from audit_log where organization_id='55101010-1010-1010-1010-101010101011'
     and action='driver.saved' and entity_id=current_setting('pgtap.new_driver_id')::uuid),
  'save_driver: audit_log driver.saved diff YALNIZ driver_id/status tasir (TC kimlik no SIZMADI)');                                -- 33

-- ════════════════════════════════════════════════════════════════════
-- Opus incelemesi D2 — coklu-kampusteki create locationId olmadan HAM
-- 23502 sizdirmaz (migration bolum 3 eki); tek-kampusteki create yine
-- set_location_default trigger yoluyla calisir (regresyon yok).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', null, '{"name":"Test Sofor Coklu","status":"active"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'save_driver: coklu-kampuslu A55 de locationId olmadan create gecersiz_girdi (ham 23502 DEGIL)');       -- 34
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- NOT: `where d.id = public.save_driver(...)` KALIBI KULLANILMAZ — aynı
-- ifadenin FROM'unun taradığı `drivers` tablosu, İÇİNDE çağrılan save_driver'ın
-- YENİ INSERT'ini kendi anlık görüntüsünde GÖREMEZ (Postgres'in "bir komut
-- kendi etkisini görmez" MVCC kuralı) — sonuç her zaman BOŞ döner (yanlış-
-- kırmızı). Bu yüzden çağrı + doğrulama İKİ AYRI ifadeye bölünür (do bloğu
-- içinde), tek bir pgTAP assert'e (ok/boolean) indirgenir.
do $$
declare
  v_id uuid;
  v_location uuid;
begin
  v_id := public.save_driver(
    '55101010-1010-1010-1010-101010101012', null,
    '{"name":"Test Sofor TekKampus","status":"active"}'::jsonb
  );
  select location_id into v_location from drivers where id = v_id;
  perform set_config('pgtap.b55_create_ok',
    (v_id is not null and v_location = '55201010-0000-0000-0000-000000000003'::uuid)::text,
    false);
end;
$$;
reset role;

select ok(coalesce(current_setting('pgtap.b55_create_ok', true)::boolean, false),
  'save_driver: tek-kampuslu B55 de locationId olmadan create BASARILI ve location_id trigger ile LB ye baglandi (tek assert: lives_ok + location kaniti)'); -- 35

-- ════════════════════════════════════════════════════════════════════
-- C2. save_driver — G21 Faz 5-B EK (Opus TC KORUMA KARARI): nationalId icin
-- anahtar-yoklugu semantigi (20260813140000_g21_sofor_tc_koruma.sql).
-- driverL1 (55601000-...001) su an HALA status='active' + national_id=
-- '12345678901' tasiyor (D bolumu HENUZ calismadi, driverL1'i asagida
-- 'inactive'a dusurecek olan blok bundan SONRA gelir).
--
-- `authenticated` rolunun `drivers` tablosunda DOGRUDAN SELECT grant'i YOK
-- (Faz 1 TASARIM KARARI — tablo yalniz SECURITY DEFINER RPC'ler uzerinden
-- okunur, bkz. 20260813100000_g21_sofor_sema.sql). Bu yuzden RPC CAGRISI
-- (`authenticated` altinda, rol/abonelik kapilarini GERCEKTEN test etmek
-- icin) ile SONUC DOGRULAMASI (`drivers`i DOGRUDAN okuyan bir select, rol
-- kisitlamasi OLMAYAN postgres/superuser baglaminda) AYRI ifadelere
-- bolunur — assert 31→32 cifti (`reset role;` sonrasi ayri bir results_eq)
-- ile AYNI kalip. Ayni transaction icindeki ARDISIK komutlar (bir do-blogu
-- veya select ICINDE DEGIL) birbirinin etkisini GORUR (MVCC "bir komut
-- kendi etkisini gormez" kurali yalniz TEK bir ifade icin gecerlidir, assert
-- 30'un ustundeki yorum bu ayrimi ACIKLAR).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (a) nationalId anahtari OLMADAN guncelleme.
select lives_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', '55601000-0000-0000-0000-000000000001', '{"name":"Sofor55 L1 Guncellendi A","status":"active"}'::jsonb)$$,
  'save_driver TC koruma (a): nationalId anahtari OLMADAN guncelleme hata firlatmaz');                                               -- 36
reset role;
select results_eq(
  $$select national_id from drivers where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values ('12345678901'::text)$$,
  'save_driver TC koruma (a): TC KORUNUR (degismedi)');                                                                              -- 37

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- (b) nationalId anahtari + YENI deger.
select lives_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', '55601000-0000-0000-0000-000000000001', '{"name":"Sofor55 L1 Guncellendi B","status":"active","nationalId":"11122233344"}'::jsonb)$$,
  'save_driver TC koruma (b): nationalId anahtari + deger ile guncelleme hata firlatmaz');                                           -- 38
reset role;
select results_eq(
  $$select national_id from drivers where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values ('11122233344'::text)$$,
  'save_driver TC koruma (b): TC yi DEGISTIRIR');                                                                                    -- 39

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- (c) nationalId anahtari + null (acik temizleme yolu).
select lives_ok(
  $$select public.save_driver('55101010-1010-1010-1010-101010101011', '55601000-0000-0000-0000-000000000001', jsonb_build_object('name','Sofor55 L1 Guncellendi C','status','active','nationalId',null::text))$$,
  'save_driver TC koruma (c): nationalId anahtari + null ile guncelleme hata firlatmaz');                                            -- 40
reset role;
select results_eq(
  $$select national_id from drivers where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values (null::text)$$,
  'save_driver TC koruma (c): TC yi SILER (acik temizleme yolu korunur)');                                                           -- 41

-- ════════════════════════════════════════════════════════════════════
-- D. set_driver_status.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (42) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.set_driver_status('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','gecersiz')$$,
  'P0001', 'gecersiz_girdi', 'set_driver_status: gecersiz durum gecersiz_girdi ile reddedilir');                                    -- 43
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.set_driver_status('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','inactive')$$,
  'P0001', 'yetkisiz', 'set_driver_status: ownerB55 capraz-org (A55 uyesi degil) yetkisiz duser');                                  -- 44
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.set_driver_status('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','inactive')$$,
  'set_driver_status: owner55 basariyla inactive yapar (hata firlatmadi)');                                                         -- 45
reset role;

select results_eq(
  $$select status from drivers where id = '55601000-0000-0000-0000-000000000001'$$,
  $$values ('inactive'::text)$$,
  'set_driver_status: driverL1 in status u GERCEKTEN inactive oldu');                                                               -- 46
select ok(
  (select diff = jsonb_build_object('driver_id', '55601000-0000-0000-0000-000000000001'::uuid, 'status', 'inactive')
   from audit_log where organization_id='55101010-1010-1010-1010-101010101011'
     and action='driver.status_changed' and entity_id='55601000-0000-0000-0000-000000000001'),
  'set_driver_status: audit_log driver.status_changed diff YALNIZ driver_id/status tasir');                                         -- 47

-- ════════════════════════════════════════════════════════════════════
-- E. set_driver_document.
-- ════════════════════════════════════════════════════════════════════
-- Y5-4b: (48) teacher rol kapisi olumsuzu silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa55-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.set_driver_document('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','gecersiz-slug',true)$$,
  'P0001', 'gecersiz_girdi', 'set_driver_document: gecersiz slug gecersiz_girdi ile reddedilir');                                   -- 49
select lives_ok(
  $$select public.set_driver_document('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','psikoteknik',true)$$,
  'set_driver_document: owner55 basariyla psikoteknik isaretler (hata firlatmadi)');                                                -- 50
-- file_path KORUNUR hedefi: src-belgesi zaten dolu file_path ile kuruldu
-- (Kurulum) — RPC yalniz is_submitted i degistirir.
select lives_ok(
  $$select public.set_driver_document('55101010-1010-1010-1010-101010101011','55601000-0000-0000-0000-000000000001','src-belgesi',true)$$,
  'set_driver_document: owner55 mevcut src-belgesi satirini gunceller (hata firlatmadi)');                                          -- 51
reset role;

select results_eq(
  $$select is_submitted from driver_documents where organization_id='55101010-1010-1010-1010-101010101011'
     and driver_id='55601000-0000-0000-0000-000000000001' and doc_type='psikoteknik'$$,
  $$values (true)$$,
  'set_driver_document: psikoteknik satiri is_submitted=true ile olustu');                                                          -- 52
select results_eq(
  $$select file_path from driver_documents where organization_id='55101010-1010-1010-1010-101010101011'
     and driver_id='55601000-0000-0000-0000-000000000001' and doc_type='src-belgesi'$$,
  $$values ('gizli/path/dosya.pdf'::text)$$,
  'set_driver_document: file_path KORUNDU (RPC yalniz is_submitted i degistirdi)');                                                 -- 53
select ok(
  (select diff = jsonb_build_object('doc_type','src-belgesi','is_submitted', true)
   from audit_log where organization_id='55101010-1010-1010-1010-101010101011'
     and action='driver_document.updated' and entity_id='55601000-0000-0000-0000-000000000001'
     and diff->>'doc_type' = 'src-belgesi'),
  'set_driver_document: audit_log driver_document.updated diff YALNIZ doc_type/is_submitted tasir');                                -- 54

-- ════════════════════════════════════════════════════════════════════
-- F. ACL kilidi — bes fonksiyonun HER BIRI icin anon=false, service_role=true
--    (fix/g09-medya-anon:53_medya_acl.sql kalibi AYNEN).
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('anon','public.get_drivers(uuid,uuid)','execute'),
  false, 'ACL: anon get_drivers cagiramaz');                                                                                        -- 55
select is(has_function_privilege('service_role','public.get_drivers(uuid,uuid)','execute'),
  true, 'ACL: service_role get_drivers cagirabilir');                                                                               -- 56
select is(has_function_privilege('anon','public.reveal_driver_national_id(uuid,uuid)','execute'),
  false, 'ACL: anon reveal_driver_national_id cagiramaz');                                                                          -- 57
select is(has_function_privilege('service_role','public.reveal_driver_national_id(uuid,uuid)','execute'),
  true, 'ACL: service_role reveal_driver_national_id cagirabilir');                                                                 -- 58
select is(has_function_privilege('anon','public.save_driver(uuid,uuid,jsonb)','execute'),
  false, 'ACL: anon save_driver cagiramaz');                                                                                        -- 59
select is(has_function_privilege('service_role','public.save_driver(uuid,uuid,jsonb)','execute'),
  true, 'ACL: service_role save_driver cagirabilir');                                                                               -- 60
select is(has_function_privilege('anon','public.set_driver_status(uuid,uuid,text)','execute'),
  false, 'ACL: anon set_driver_status cagiramaz');                                                                                  -- 61
select is(has_function_privilege('service_role','public.set_driver_status(uuid,uuid,text)','execute'),
  true, 'ACL: service_role set_driver_status cagirabilir');                                                                         -- 62
select is(has_function_privilege('anon','public.set_driver_document(uuid,uuid,text,boolean)','execute'),
  false, 'ACL: anon set_driver_document cagiramaz');                                                                                -- 63
select is(has_function_privilege('service_role','public.set_driver_document(uuid,uuid,text,boolean)','execute'),
  true, 'ACL: service_role set_driver_document cagirabilir');                                                                       -- 64

-- ════════════════════════════════════════════════════════════════════
-- G. [SÖKÜLDÜ — G34 Görev D3 (F16)] Bu bölüm Faz 1'in `distinct on (s.id)`
--    backfill regresyon kilidini, service_routes.driver_staff_id'ye YAZARAK
--    (o kolonun tarihsel gövdesini BURADA VERBATIM tekrar çalıştırarak)
--    doğruluyordu. `driver_staff_id` kolonu 20260827160000_g34_sofor_eski_
--    kopru_sokum.sql ile SİLİNDİ — bu dosya TÜM migration'lardan SONRA
--    koştuğu için artık o kolona yazılamaz (sema hatası verirdi). Backfill
--    migration'ı tarihsel/değişmez (ONA DOKUNULMADI); `distinct on`
--    kanıtının kendisi G21 döneminde bu dosyanın git tarihinde korunur —
--    coverage burada YENİDEN KURULMADI (silinen kolonla anlamsız).
-- ════════════════════════════════════════════════════════════════════

select * from finish();
rollback;
