-- G64 Dalga A — 112_g64_import_children.sql. Spec §3/§7; plan Dalga A / A2.
-- Kalıp: 104_g57_sql_borc_a.sql (fikstür + JWT rol geçişi), 09_children.sql
-- (classes + generate_series dolgu), 45_locations.sql:60 (locations insert).
-- throws_ok 4-argümanlı (sql, 'P0001', mesaj, açıklama). has_index YOK.
-- Her negatifin pozitif eşi aynı dosyada (K4). UUID öneki '1120'.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36); -- Y5-4b: 37→36 — 1 (teacher yetkisiz) iddiası ve teacher üyeliği kalktı · Y2-2: 41→37 — 28 (kota kalanı), 29 (cocuk_limiti), 30 (kota aşımında yazılmadı), 31 (abonelik_yok) iddiaları kalktı; 3'ten yalnız limit parçası çıktı (iddia kaldı)

reset role;
select set_config('request.jwt.claims', '', true);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1120-0000-0000-0000-000000000001','authenticated','authenticated','o-112@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbb1120-0000-0000-0000-000000000001','authenticated','authenticated','a2-112@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1120-0000-0000-0000-000000000001','authenticated','authenticated','o2-112@test.local', now());

insert into organizations (id, name, slug) values
  ('11200000-0000-0000-0000-000000000001','Okul 112','okul-112-test'),
  ('11200000-0000-0000-0000-000000000002','Okul 112B','okul-112b-test'),
  ('11200000-0000-0000-0000-000000000003','Okul 112C','okul-112c-test'),
  ('11200000-0000-0000-0000-000000000004','Okul 112D','okul-112d-test');

insert into organization_members (organization_id, user_id, role) values
  ('11200000-0000-0000-0000-000000000001','aaaa1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000001','bbbb1120-0000-0000-0000-000000000001','admin'),
  ('11200000-0000-0000-0000-000000000002','dddd1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000003','aaaa1120-0000-0000-0000-000000000001','owner'),
  ('11200000-0000-0000-0000-000000000004','aaaa1120-0000-0000-0000-000000000001','owner');

-- Org1 ikinci kampüs (Merkez trigger'dan gelir → org1 ÇOK KAMPÜSLÜ). Y5-4:
-- kampüs–hesap eşlemesi ve otomatik atama tetikleyicisi kalktı; A2 (admin)
-- okulun BÜTÜN kampüslerini görür (atama satırı yazılmaz).
insert into locations (id, organization_id, name) values
  ('11200000-0000-0000-0000-000000000102','11200000-0000-0000-0000-000000000001','Sube');

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('11200000-0000-0000-0000-000000000201','11200000-0000-0000-0000-000000000001','Papatya','2026-2027',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000202','11200000-0000-0000-0000-000000000001','Papatya','2025-2026',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000203','11200000-0000-0000-0000-000000000001','Lale','2026-2027',
     (select id from locations where organization_id = '11200000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11200000-0000-0000-0000-000000000204','11200000-0000-0000-0000-000000000001','Menekse','2026-2027',
     '11200000-0000-0000-0000-000000000102');

insert into guardians (id, organization_id, full_name, phone) values
  ('11200000-0000-0000-0000-000000000301','11200000-0000-0000-0000-000000000001','Fatma Yilmaz','+905000001120'),
  -- B5 (Dalga A düşük bulgu d) — ikinci veli hiçbir çocuğa BAĞLANMAZ (child_guardians
  -- satırı YOK); yalnız #33'ün çoklu-eşleşme birleştirmesi için telefon kaydı.
  ('11200000-0000-0000-0000-000000000302','11200000-0000-0000-0000-000000000001','Hasan Yilmaz','+905000001127');
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('11200000-0000-0000-0000-000000000401','11200000-0000-0000-0000-000000000001','11200000-0000-0000-0000-000000000203','Ayse','Yilmaz','2022-03-04'),
  ('11200000-0000-0000-0000-000000000402','11200000-0000-0000-0000-000000000002',null,'Mehmet','Kaya','2021-01-01');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('11200000-0000-0000-0000-000000000001','11200000-0000-0000-0000-000000000401','11200000-0000-0000-0000-000000000301','anne', true, true);
-- Org3: trial (30) − 29 aktif = kalan 1.
insert into children (organization_id, first_name, last_name, birth_date, status)
select '11200000-0000-0000-0000-000000000003', 'Dolgu'||i, 'Cocuk', '2022-01-01', 'active' from generate_series(1,29) as i;

-- Geçici yardımcılar (yalnız bu transaction).
create function pg_temp.g64_veli(ad text, tel text, yakinlik text, birincil boolean, yasal boolean) returns jsonb
language sql immutable as $$
  select jsonb_build_object('full_name', ad, 'phone', tel, 'email', null, 'relation', yakinlik,
                            'is_primary', birincil, 'is_legal_representative', yasal) $$;
create function pg_temp.g64_satir(idx int, ad text, soyad text, dogum text, sinif text, veliler jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('index', idx,
           'child', jsonb_build_object('first_name', ad, 'last_name', soyad, 'birth_date', dogum, 'gender', null, 'class_ref', sinif),
           'guardians', veliler) $$;
create function pg_temp.g64_p(org uuid, dry boolean, satirlar jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'dry_run', dry, 'rows', satirlar) $$;
create function pg_temp.g64_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
-- pg_temp fonksiyonları `authenticated` rolünde de çağrılır; 'permission denied for function g64_*' görülürse
-- burada `grant execute on function pg_temp.g64_veli(text,text,text,boolean,boolean), pg_temp.g64_satir(int,text,text,text,text,jsonb),
-- pg_temp.g64_p(uuid,boolean,jsonb), pg_temp.g64_jwt(uuid) to authenticated;` eklenir (G40 toptan revoke public şemasına özgü, pg_temp'e dokunmaz).

-- Sık kullanılan satırlar
-- S_LALE: Ali Kaya 2022-05-06, sınıf 'Lale', veli Zeynep Demir +905000001121 (anne, birincil, yasal)
-- S_MEVCUT: Ayse Yilmaz 2022-03-04 (org1'de VAR) → zaten_kayitli
-- S_ORG2: Mehmet Kaya 2021-01-01 sınıf 'Lale' (org2'de var, org1'de YOK) → yeni

-- 1) teacher → yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- 2) owner dry_run lives_ok (pozitif temel)
set local role authenticated; select pg_temp.g64_jwt('aaaa1120-0000-0000-0000-000000000001');
select lives_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))))))$$,
  '2: owner dry_run -> lives_ok'); -- 2
-- 3) dry_run dönüşü: durum yeni + class_id Lale (Y2-2: kota.limit artık null — plan kotası söküldü; limit parçası kalktı)
select is((select r->'satirlar'->0->>'durum' || ':' || (r->'satirlar'->0->>'class_id')
  from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
    jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
      jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni:11200000-0000-0000-0000-000000000203', '3: dry_run satir yeni, class_id Lale'); -- 3
-- 4-6) dry_run hiçbir şey yazmaz: children / guardians / audit_log sayıları (org1) değişmez
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001'), 1, '4: dry_run children yazmadi'); -- 4
select is((select count(*)::int from guardians where organization_id = '11200000-0000-0000-0000-000000000001'), 2, '5: dry_run guardians yazmadi'); -- 5
select is((select count(*)::int from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action in ('child.created','child.imported')), 0, '6: dry_run audit yazmadi'); -- 6
-- 7) S_MEVCUT → zaten_kayitli (harf duyarsız: 'AYSE','yilmaz')
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'AYSE','yilmaz','2022-03-04','Lale',
    jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true)))))) as r),
  'zaten_kayitli', '7: mevcut cocuk (harf duyarsiz) -> zaten_kayitli'); -- 7
-- 8) 'Papatya' iki dönemde → sinif_belirsiz
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Papatya',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'sinif_belirsiz', '8: iki donemde ayni ad -> sinif_belirsiz'); -- 8
-- 9) 'papatya [2026-2027]' → yeni + class_id 0201 (harf duyarsız + yıl biçimi)
select is((select r->'satirlar'->0->>'durum' || ':' || (r->'satirlar'->0->>'class_id') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','papatya [2026-2027]',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni:11200000-0000-0000-0000-000000000201', '9: Ad [yil] bicimi donemi ayirir'); -- 9
-- 10) bilinmeyen sınıf → sinif_bulunamadi
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Yok Sinif',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'sinif_bulunamadi', '10: bilinmeyen sinif -> sinif_bulunamadi'); -- 10
-- 11) çok kampüslü org1 + sınıfsız → kampus_gerekli
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06',null,
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'kampus_gerekli', '11: cok kampuslu okulda sinifsiz -> kampus_gerekli'); -- 11
-- 12) S_ORG2 org1'e → yeni (org izolasyonu: başka okulun çocuğu mükerrer sayılmaz)
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Mehmet','Kaya','2021-01-01','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r),
  'yeni', '12: baska okuldaki ayni cocuk -> yeni (izolasyon)'); -- 12
-- 13) veli uyarısı: Fatma'nın telefonu + farklı ad → veli_adi_farkli + mevcut_veli_adi
select is((select (r->'satirlar'->0->>'uyari') || ':' || (r->'satirlar'->0->>'mevcut_veli_adi') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('F. Yilmaz','+905000001120','anne',true,true)))))) as r),
  'veli_adi_farkli:Fatma Yilmaz', '13: ayni telefon farkli ad -> veli_adi_farkli uyarisi'); -- 13
-- 14) payload içi mükerrer → iki satır da hata/gecersiz_girdi
select is((select string_agg(s->>'kod', ',' order by (s->>'index')::int) from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(3,'ali','kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r,
  jsonb_array_elements(r->'satirlar') s),
  'gecersiz_girdi,gecersiz_girdi', '14: payload ici mukerrer -> iki satir gecersiz_girdi'); -- 14
-- 15) biçim hatası (yakınlık 'vasi', birincil yok) → hata/gecersiz_girdi
select is((select r->'satirlar'->0->>'kod' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale',
    jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','vasi',false,true)))))) as r),
  'gecersiz_girdi', '15: vasi + birincilsiz -> gecersiz_girdi'); -- 15
-- 16) yazma: hatalı satır varken (Yok Sinif) → gecersiz_girdi, (17) hiç yazılmadı (atomiklik)
select throws_ok($$select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(3,'Veli','Can','2022-06-07','Yok Sinif', jsonb_build_array(pg_temp.g64_veli('Can Baba','+905000001122','baba',true,true))))))$$,
  'P0001', 'gecersiz_girdi', '16: yazma modunda hatali satir -> gecersiz_girdi'); -- 16
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001'), 1, '17: atomiklik — hicbir satir yazilmadi'); -- 17
-- 18) yazma: 3 satır (2 yeni kardeş — aynı veli telefonu; 1 zaten kayıtlı) → eklenen 2, atlanan 1
select is((select (r->>'eklenen') || ':' || (r->>'atlanan') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(
      pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true), pg_temp.g64_veli('Hasan Demir','+905000001123','baba',false,true))),
    pg_temp.g64_satir(3,'Ece','Kaya','2024-02-03','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(4,'Ayse','Yilmaz','2022-03-04','Lale', jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true)))))) as r),
  '2:1', '18: yazma -> eklenen 2, atlanan 1'); -- 18
select is((select count(*)::int from children where organization_id = '11200000-0000-0000-0000-000000000001' and deleted_at is null), 3, '19: children 1 -> 3'); -- 19
select is((select count(*)::int from guardians where organization_id = '11200000-0000-0000-0000-000000000001' and regexp_replace(phone,'\D','','g') = '905000001121'), 1, '20: kardes tekillestirme — ayni telefon TEK guardian'); -- 20
select is((select count(*)::int from child_guardians cg join children c on c.id = cg.child_id where c.organization_id = '11200000-0000-0000-0000-000000000001' and c.first_name in ('Ali','Ece')), 3, '21: child_guardians +3 (2 + 1)'); -- 21
select is((select count(*)::int from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.created'), 2, '22: child.created = eklenen (2)'); -- 22
select is((select count(*)::int || ':' || (diff->>'eklenen') || ':' || (diff->>'atlanan') from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.imported' group by diff), '1:2:1', '23: child.imported TEK satir, diff eklenen 2 atlanan 1'); -- 23
select is((select bool_and(not (diff ? 'first_name') and not (diff ? 'full_name') and not (diff ? 'phone')) from audit_log where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.imported'), true, '24: ozet diff kisisel veri tasimaz'); -- 24
select is((select status || ':' || photo_consent::text || ':' || (location_id = (select location_id from classes where id = '11200000-0000-0000-0000-000000000203'))::text from children where organization_id = '11200000-0000-0000-0000-000000000001' and first_name = 'Ali'), 'active:false:true', '25: yeni cocuk active, photo_consent false, kampus siniftan'); -- 25
-- 26) Y5-4: admin A2 okulun BÜTÜN kampüslerini görür — Sube'deki 'Menekse' de
-- bulunur → yeni (dry_run, yan etkisiz); (27) Merkez'deki 'Lale' → yeni
reset role;
set local role authenticated; select pg_temp.g64_jwt('bbbb1120-0000-0000-0000-000000000001');
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Deniz','Ak','2022-07-08','Menekse',
    jsonb_build_array(pg_temp.g64_veli('Ak Anne','+905000001124','anne',true,true)))))) as r),
  'yeni', '26: Y5-4 kampus admin okulun obur kampusunun (Sube) sinifi -> yeni'); -- 26
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Deniz','Ak','2022-07-08','Lale',
    jsonb_build_array(pg_temp.g64_veli('Ak Anne','+905000001124','anne',true,true)))))) as r),
  'yeni', '27: admin kendi kampusunun sinifi -> yeni (26 pozitif esi)'); -- 27
reset role;
-- 28-31) Y2-2: plan kaynaklı çocuk kotası (kalan / cocuk_limiti) ve abonelik kapısı (abonelik_yok) söküldü —
-- bu dört iddia (28: kota kalanı, 29: kota aşımı reddi, 30: kota aşımında yazılmadı, 31: abonelik yok reddi)
-- kalktı; numaralar yeniden yazılmaz. Org3 (29 dolgu çocuk) ve org4 (abonelik yok) fikstürleri Y2-4'e kadar yerinde durur.

-- B5 (Dalga A düşük bulguları c/d) — (e) mükerrer kontrolü parse edilmiş
-- tarihle + (f) veli uyarısı çoklu-eşleşme birleştirmesi.
set local role authenticated; select pg_temp.g64_jwt('aaaa1120-0000-0000-0000-000000000001');
-- 32) payload içi mükerrer — FARKLI yazımlı AYNI tarih ('2022-05-06' vs '2022-5-6', parse edilince eşit) → iki satır da hata/gecersiz_girdi (14'ün parse-farkındalı hâli)
select is((select string_agg(s->>'kod', ',' order by (s->>'index')::int) from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(
    pg_temp.g64_satir(2,'Ali','Kaya','2022-05-06','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true))),
    pg_temp.g64_satir(3,'Ali','Kaya','2022-5-6','Lale', jsonb_build_array(pg_temp.g64_veli('Zeynep Demir','+905000001121','anne',true,true)))))) as r,
  jsonb_array_elements(r->'satirlar') s),
  'gecersiz_girdi,gecersiz_girdi', '32: farkli yazimli (parse edilince esit) ayni tarih -> iki satir gecersiz_girdi'); -- 32
-- 33) iki veli de mevcut telefonlarla (Fatma ...1120, Hasan ...1127) ama FARKLI adlarla → mevcut_veli_adi iki adı da taşır
select is((select (r->'satirlar'->0->>'uyari') || ':' || (r->'satirlar'->0->>'mevcut_veli_adi') from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
  jsonb_build_array(pg_temp.g64_satir(2,'Cem','Ozturk','2022-08-09','Lale',
    jsonb_build_array(pg_temp.g64_veli('F. Yilmaz','+905000001120','anne',true,true), pg_temp.g64_veli('H. Yilmaz','+905000001127','baba',false,true)))))) as r),
  'veli_adi_farkli:Fatma Yilmaz / Hasan Yilmaz', '33: iki veli de mevcut telefonla farkli adla -> mevcut_veli_adi birlesik'); -- 33
reset role;

-- G85 K1 (mevcut kaydı güncelleme) + K4 (çok kampüslü okulda sınıfsız satır
-- kampüs seçimi). `guncelle`/`location_id` mevcut `pg_temp.g64_p` sonucuna
-- `||` (jsonb birleştirme) ile eklenir — yardımcı fonksiyonlar DEĞİŞTİRİLMEDİ.
set local role authenticated; select pg_temp.g64_jwt('aaaa1120-0000-0000-0000-000000000001');
-- 34) K1 dry_run guncelle=true: mevcut Ayse Yilmaz (2022-03-04) + sınıf
-- 'Papatya [2026-2027]' + veliler (mevcut Fatma ...1120 + bağlanmamış Hasan
-- ...1127) -> satır durumu 'guncellenecek' VE özet guncellenecek=1
select is((select (r->'satirlar'->0->>'durum') || ':' || (r->>'guncellenecek')
  from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
    jsonb_build_array(pg_temp.g64_satir(2,'Ayse','Yilmaz','2022-03-04','Papatya [2026-2027]',
      jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true),
                         pg_temp.g64_veli('Hasan Yilmaz','+905000001127','baba',false,false)))))
    || jsonb_build_object('guncelle', true)) as r),
  'guncellenecek:1', '34: K1 dry_run guncelle=true -> satir guncellenecek + ozet guncellenecek 1'); -- 34
-- 35) AYNI çağrı guncelle ANAHTARI OLMADAN -> zaten_kayitli (34'ün pozitif eşi — eski davranış AYNEN)
select is((select r->'satirlar'->0->>'durum' from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', true,
    jsonb_build_array(pg_temp.g64_satir(2,'Ayse','Yilmaz','2022-03-04','Papatya [2026-2027]',
      jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true),
                         pg_temp.g64_veli('Hasan Yilmaz','+905000001127','baba',false,false)))))) as r),
  'zaten_kayitli', '35: ayni satir guncelle anahtari olmadan -> zaten_kayitli (34 pozitif esi)'); -- 35
-- 36) AYNI satır dry_run=false + guncelle=true -> eklenen 0, guncellenen 1
select is((select (r->>'eklenen') || ':' || (r->>'guncellenen')
  from public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
    jsonb_build_array(pg_temp.g64_satir(2,'Ayse','Yilmaz','2022-03-04','Papatya [2026-2027]',
      jsonb_build_array(pg_temp.g64_veli('Fatma Yilmaz','+905000001120','anne',true,true),
                         pg_temp.g64_veli('Hasan Yilmaz','+905000001127','baba',false,false)))))
    || jsonb_build_object('guncelle', true)) as r),
  '0:1', '36: yazma guncelle=true -> eklenen 0 guncellenen 1'); -- 36
-- 37) children satırı: class_id artık Papatya[2026-2027] (201) VE first_name hâlâ 'Ayse' (birleşik is())
select is((select (class_id::text) || ':' || first_name from children where id = '11200000-0000-0000-0000-000000000401'),
  '11200000-0000-0000-0000-000000000201:Ayse', '37: guncelle sonrasi class_id yeni sinif, first_name AYNEN'); -- 37
-- 38) child_guardians sayısı çocuk 401 için 2 (eksik veli Hasan bağlandı, mevcut Fatma KORUNDU)
select is((select count(*)::int from child_guardians where child_id = '11200000-0000-0000-0000-000000000401'),
  2, '38: guncelle sonrasi child_guardians +1 (eksik veli baglandi)'); -- 38
-- 39) audit_log'da org1'in EN SON 'child.imported' satırının diff->>'guncellenen' = '1'
select is((select diff->>'guncellenen' from audit_log
  where organization_id = '11200000-0000-0000-0000-000000000001' and action = 'child.imported'
  order by created_at desc, id desc limit 1),
  '1', '39: en son child.imported diff guncellenen 1'); -- 39
-- 40) K4 pozitif: owner + çok kampüslü + SINIFSIZ yeni satır + location_id
-- Sube (102), dry_run=false -> yazıldıktan sonra çocuğun location_id'si Sube.
-- Yazma önce AYRI bir komut olarak çalıştırılır (pgTAP test SAYILMAZ) —
-- AYNI SQL komutu içinde hem yazıp hem okumak (tek `is()` içinde birleşik)
-- PostgreSQL'in komut-başı MVCC anlık görüntüsü yüzünden kendi INSERT'ini
-- GÖRMEZ (bu dosyanın #18/#19 kalıbı da aynı nedenle yazma+doğrulamayı AYRI
-- komutlara böler).
select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
    jsonb_build_array(pg_temp.g64_satir(2,'Kaan','Demirtas','2023-01-01',null,
      jsonb_build_array(pg_temp.g64_veli('Kaan Annesi','+905000001199','anne',true,true)))))
    || jsonb_build_object('location_id', '11200000-0000-0000-0000-000000000102'));
select is((select (location_id = '11200000-0000-0000-0000-000000000102')::text from children
  where organization_id = '11200000-0000-0000-0000-000000000001' and first_name = 'Kaan' and last_name = 'Demirtas'),
  'true', '40: K4 pozitif yazma sonrasi cocugun location_id Sube'); -- 40
reset role;
-- 41) Y5-4: admin de okulun BÜTÜN kampüslerini görür — AYNI location_id (Sube)
-- ile yazar (dosyanın son iddiası; yan etki sonraki iddiaya dokunmaz). Yazma
-- AYRI komut, doğrulama ayrı (#40 ile aynı MVCC gerekçesi).
set local role authenticated; select pg_temp.g64_jwt('bbbb1120-0000-0000-0000-000000000001');
select public.import_children(pg_temp.g64_p('11200000-0000-0000-0000-000000000001', false,
    jsonb_build_array(pg_temp.g64_satir(2,'Mert','Yildiz','2023-02-02',null,
      jsonb_build_array(pg_temp.g64_veli('Mert Annesi','+905000001198','anne',true,true))))) || jsonb_build_object('location_id', '11200000-0000-0000-0000-000000000102'));
reset role;
select results_eq($$select count(*)::int from children
  where organization_id = '11200000-0000-0000-0000-000000000001' and first_name = 'Mert' and last_name = 'Yildiz'
    and location_id = '11200000-0000-0000-0000-000000000102'$$,
  array[1], '41: Y5-4 kampus admin okulun obur kampusu (Sube) location_id ile cocuk yazar'); -- 41

select * from finish();
rollback;
