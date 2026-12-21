-- G86 Dalga A — 125_g86_komut_arama.sql. Görev kartı G86-A adım 2. Kalıp:
-- 124_g85_import_staff.sql (fikstür + JWT rol geçişi, pg_temp yardımcıları),
-- 112_g64_import_children.sql (locations kalıbı; kalıbın user_locations adımı Y5-4'te kalktı).
-- throws_ok kullanılmaz (bu RPC exception ATMAZ — hata sözleşmesi BOŞ
-- sonuçtur). UUID öneki '1250'.
--
-- Y5-4b: teacher ve parent üyelikleri ile 17–20 numaralı iddiaları kalktı
-- (numaralar boş kalır); yalnız kurucu kimliği kalır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17); -- Y5-4b: 21→17 — 17–19 (teacher) ve 20 (parent) iddiaları ile iki rol dışı üyelik kalktı

reset role;
select set_config('request.jwt.claims', '', true);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1250-0000-0000-0000-000000000001','authenticated','authenticated','o-125@test.local', now());

insert into organizations (id, name, slug) values
  ('12500000-0000-0000-0000-000000000001','Okul 125','okul-125-test'),
  ('12500000-0000-0000-0000-000000000002','Okul 125B','okul-125b-test');
-- org_default_location trigger'ı her iki org'a da otomatik "Merkez" açtı.

insert into organization_members (organization_id, user_id, role) values
  ('12500000-0000-0000-0000-000000000001','aaaa1250-0000-0000-0000-000000000001','owner');

-- İkinci kampüs.
insert into locations (id, organization_id, name) values
  ('12500000-0000-0000-0000-000000000102','12500000-0000-0000-0000-000000000001','Sube');

-- Sınıflar: 'Deniz Sınıfı' (Merkez), 'SubeOzelSinifi' (Sube).
insert into classes (id, organization_id, name, age_group, academic_year, location_id) values
  ('12500000-0000-0000-0000-000000000201','12500000-0000-0000-0000-000000000001','Deniz Sinifi','3-4 yas','2026-2027',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000202','12500000-0000-0000-0000-000000000001','SubeOzelSinifi',null,'2026-2027',
     '12500000-0000-0000-0000-000000000102');

-- Çocuklar: 'Deniz Kaya' (Deniz Sinifi), 6x 'AltiTestN Deneme' (tavan testi).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('12500000-0000-0000-0000-000000000401','12500000-0000-0000-0000-000000000001','12500000-0000-0000-0000-000000000201',
     'Deniz','Kaya','2022-01-01','active',(select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez'));
insert into children (id, organization_id, first_name, last_name, birth_date, status, location_id) values
  ('12500000-0000-0000-0000-000000000410','12500000-0000-0000-0000-000000000001','AltiTest1','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000411','12500000-0000-0000-0000-000000000001','AltiTest2','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000412','12500000-0000-0000-0000-000000000001','AltiTest3','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000413','12500000-0000-0000-0000-000000000001','AltiTest4','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000414','12500000-0000-0000-0000-000000000001','AltiTest5','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000415','12500000-0000-0000-0000-000000000001','AltiTest6','Deneme','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez'));

-- Veli: 'Deniz Annesi' (5 bölüm dolu testi için; child_guardians ile Deniz
-- Kaya'ya (401) bağlı), 'Sayim Velisi' -> 2 çocuk (biri silinmiş),
-- cocuk_sayisi 1 olmalı.
insert into guardians (id, organization_id, full_name, phone) values
  ('12500000-0000-0000-0000-000000000300','12500000-0000-0000-0000-000000000001','Deniz Annesi','+905001112500'),
  ('12500000-0000-0000-0000-000000000301','12500000-0000-0000-0000-000000000001','Sayim Velisi','+905009990000');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('12500000-0000-0000-0000-000000000001','12500000-0000-0000-0000-000000000401','12500000-0000-0000-0000-000000000300','anne', true, true);
insert into children (id, organization_id, first_name, last_name, birth_date, status, location_id) values
  ('12500000-0000-0000-0000-000000000430','12500000-0000-0000-0000-000000000001','Sayim1','Cocuk','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('12500000-0000-0000-0000-000000000431','12500000-0000-0000-0000-000000000001','Sayim2','Cocuk','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez'));
update children set deleted_at = now() where id = '12500000-0000-0000-0000-000000000431';
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('12500000-0000-0000-0000-000000000001','12500000-0000-0000-0000-000000000430','12500000-0000-0000-0000-000000000301','anne', true, true),
  ('12500000-0000-0000-0000-000000000001','12500000-0000-0000-0000-000000000431','12500000-0000-0000-0000-000000000301','anne', false, true);

-- Personel: 'Deniz Usta'.
insert into staff_members (id, organization_id, name, role, default_shift, location_id) values
  ('12500000-0000-0000-0000-000000000501','12500000-0000-0000-0000-000000000001','Deniz Usta','asci','sabah',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez'));

-- Duyuru: 'Deniz Duyurusu' (yayinlanmis).
insert into announcements (id, organization_id, title, body, published_at, created_by, location_id) values
  ('12500000-0000-0000-0000-000000000601','12500000-0000-0000-0000-000000000001','Deniz Duyurusu','icerik', now(),
     'aaaa1250-0000-0000-0000-000000000001',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez'));

-- Org B: izolasyon testi için 'Ayse' adli cocuk (org A'da YOK).
insert into children (id, organization_id, first_name, last_name, birth_date, status, location_id) values
  ('12500000-0000-0000-0000-000000000420','12500000-0000-0000-0000-000000000002','Ayse','Yilmaz','2022-01-01','active',
     (select id from locations where organization_id = '12500000-0000-0000-0000-000000000002' and name = 'Merkez'));

-- Geçici yardımcı (yalnız bu transaction).
create function pg_temp.g125_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

set local role authenticated; select pg_temp.g125_jwt('aaaa1250-0000-0000-0000-000000000001');

-- 1) has_function
select has_function('public', 'search_komut_kutusu', array['uuid','text[]','uuid','text[]'], 'search_komut_kutusu var'); -- 1

-- 2) prosecdef = false (INVOKER, security definer YOK)
select is(
  (select prosecdef from pg_proc where proname = 'search_komut_kutusu' and pronamespace = 'public'::regnamespace),
  false, '2: search_komut_kutusu SECURITY INVOKER (prosecdef=false)'); -- 2

-- 3) ACL: anon EXECUTE YOK
select is(
  has_function_privilege('anon', 'public.search_komut_kutusu(uuid,text[],uuid,text[])', 'execute'),
  false, '3: ACL anon search_komut_kutusu CALISTIRAMAZ'); -- 3

-- 4) org izolasyonu: org A kurucusu org B'deki 'Ayse'yi aramaz -> ogrenciler bos
select is(
  (select r->'ogrenciler' from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Ayse']) as r),
  '[]'::jsonb, '4: org A kurucusu org B cocugunu (Ayse) bulamaz'); -- 4

-- 5-9) kurucu 'Deniz' arar -> BES bolumde de en az 1 eslesme.
select ok(
  (select jsonb_array_length(r->'ogrenciler') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz']) as r),
  '5: kurucu Deniz aramasi -> ogrenciler dolu'); -- 5
select ok(
  (select jsonb_array_length(r->'veliler') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz']) as r),
  '6: kurucu Deniz aramasi -> veliler dolu'); -- 6
select ok(
  (select jsonb_array_length(r->'personel') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz']) as r),
  '7: kurucu Deniz aramasi -> personel dolu'); -- 7
select ok(
  (select jsonb_array_length(r->'siniflar') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz']) as r),
  '8: kurucu Deniz aramasi -> siniflar dolu'); -- 8
select ok(
  (select jsonb_array_length(r->'duyurular') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz']) as r),
  '9: kurucu Deniz aramasi -> duyurular dolu'); -- 9

-- 10) 6 eslesen cocukta ogrenciler uzunlugu tavan 5'e iner.
select is(
  (select jsonb_array_length(r->'ogrenciler')
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['AltiTest']) as r),
  5, '10: 6 eslesen cocuk -> ogrenciler tavan 5'); -- 10

-- 11) p_location_id (Merkez) verildiginde Sube kampusundeki sinif GELMEZ.
select is(
  (select r->'siniflar' from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['SubeOzel'],
    (select id from locations where organization_id = '12500000-0000-0000-0000-000000000001' and name = 'Merkez')) as r),
  '[]'::jsonb, '11: Merkez kampus filtresiyle Sube sinifi gelmez'); -- 11

-- 12) tek karakterli varyant (['a']) -> BES bolum de bos.
select is(
  (select r from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['a']) as r),
  jsonb_build_object('ogrenciler','[]'::jsonb,'veliler','[]'::jsonb,'personel','[]'::jsonb,'siniflar','[]'::jsonb,'duyurular','[]'::jsonb),
  '12: tek karakterli varyant -> BOS'); -- 12

-- 13) ['%'] -> BOS (kacis kaniti / kisa varyant kapisi).
select is(
  (select r from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['%']) as r),
  jsonb_build_object('ogrenciler','[]'::jsonb,'veliler','[]'::jsonb,'personel','[]'::jsonb,'siniflar','[]'::jsonb,'duyurular','[]'::jsonb),
  '13: [%] varyanti -> BOS'); -- 13

-- 14) cocuk_sayisi: silinmis cocugu SAYMAZ (2 baglantidan yalniz 1'i aktif).
select is(
  (select (jsonb_array_elements(r->'veliler')->>'cocuk_sayisi')::int
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Sayim']) as r),
  1, '14: cocuk_sayisi silinmis cocugu saymaz'); -- 14

-- 15-16) p_bolumler=['sinif'] -> yalniz siniflar dolu, diger DORT anahtar VAR ve bos.
select ok(
  (select jsonb_array_length(r->'siniflar') > 0
     from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz'], null, array['sinif']) as r),
  '15: p_bolumler=[sinif] -> siniflar dolu'); -- 15
select is(
  (select r - 'siniflar' from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['Deniz'], null, array['sinif']) as r),
  jsonb_build_object('ogrenciler','[]'::jsonb,'veliler','[]'::jsonb,'personel','[]'::jsonb,'duyurular','[]'::jsonb),
  '16: p_bolumler=[sinif] -> diger dort anahtar VAR ve bos'); -- 16
reset role;

-- 17-19) ogretmen ve 20) veli (parent) iddialari Y5-4b'de rol disi uyeliklerle
-- birlikte kalkti (numaralar bos kalir).

-- 21) DUZELTME TURU 1 (mutasyon c): ['%e'] -- 2 karakter, '%' ICEREN bir
-- varyant -- Kapi 3'un '>=2 karakter' suzgecine TAKILMADAN kacis kod yoluna
-- girer. Hicbir fikstur degeri literal "%e" alt dizesini ICERMEZ (kacisli
-- arama boyle arar), bu yuzden dogru kacisla sonuc BOS olmalidir. Kacis
-- kaldirilirsa (mutasyon c, s.raw ciplak kullanilirsa) '%'||'%e'||'%'
-- deseni '%' ile ayni etkiye sahip olur (ardisik % katlanir) ve pattern
-- fiilen "iceriginde 'e' olan HERSEY" haline gelir -- 'Deniz' (children/
-- guardians/announcements adlarinin cogunda gecer) eslesir, assert kirmiziya
-- doner.
set local role authenticated; select pg_temp.g125_jwt('aaaa1250-0000-0000-0000-000000000001');
select is(
  (select r from public.search_komut_kutusu('12500000-0000-0000-0000-000000000001', array['%e']) as r),
  jsonb_build_object('ogrenciler','[]'::jsonb,'veliler','[]'::jsonb,'personel','[]'::jsonb,'siniflar','[]'::jsonb,'duyurular','[]'::jsonb),
  '21: [%e] varyanti (2 karakter, % iceren) -> hicbir kayit literal "%e" icermiyor -> BOS (gercek kacis kaniti)'); -- 21
reset role;

select * from finish();
rollback;
