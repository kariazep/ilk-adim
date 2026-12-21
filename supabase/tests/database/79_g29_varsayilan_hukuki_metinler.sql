begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- G29 — Varsayılan hukuki metinler: `ensure_default_legal_texts(uuid, uuid)`
-- DEFINER yardımcısının yapısı/ACL'i, davranışı (yoksa-ekle + idempotens +
-- panelden girilmiş farklı sürümlü metne dokunmama) ve
-- `create_organization_with_setup`'ın yeni org kurulumunda bu yardımcıyı
-- çağırdığının kanıtı + org izolasyonu. İskelet: 70_g26_riza_sema.sql
-- (başlık/K4/fikstür biçimi), 07_onboarding.sql:20,36 (rol/claim kalıbı).
--
-- ⚠ Geri-dolum `do $$ ... $$` bloğu (20260824100000 migration'ının Bölüm 2'si)
-- BURADA doğrudan test EDİLEMEZ — migration DB reset sırasında zaten koşmuş
-- ve o anda `organizations` tablosu boştu (pgTAP fikstürleri kendi
-- transaction'ında sonradan doğar). Geri-dolumun iş mantığının TAMAMI
-- `ensure_default_legal_texts` içindedir; bu dosyanın B/C bölümleri o
-- mantığı doğrudan çağırarak kanıtlar (geri-dolum yalnız "hangi org+owner
-- ile çağrılır" sarmalayıcısıdır, migration dosyasında ayrıca okunabilir).
--
-- ⚠ K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in aynı dosyada
-- eşleşen pozitifi + fikstür sonrası ve bölüm sonlarında org-kapsamlı
-- satır-sayısı sigorta assert'leri.
--
-- UUID öneki (dosya no 79): kullanıcılar aaaaaa79…/bbbbbb79…/cccccc79…
-- (aaaaaa79=owner A79, bbbbbb79=owner B79, cccccc79=A79 admin — Bölüm C'nin
-- "panelden girilmiş" satırının created_by'ı, farklı bir aktör olduğunu
-- göstermek için). Org A79 79101010-…-101011, org B79 …101012.
-- Bölüm sırası: fikstür → sigorta#0 → A. Yapı → B. Yardımcı davranışı
-- (yoksa-ekle) → C. İdempotens + panel-satırına dokunmama → D. Yeni org
-- kurulumu (create_organization_with_setup) → E. Org izolasyonu.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa79-0000-0000-0000-000000000001','authenticated','authenticated','owner-a79@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb79-0000-0000-0000-000000000001','authenticated','authenticated','owner-b79@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc79-0000-0000-0000-000000000001','authenticated','authenticated','admin-a79@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd79-0000-0000-0000-000000000001','authenticated','authenticated','yeni-d79@test.local', now());

insert into organizations (id, name, slug) values
  ('79101010-1010-1010-1010-101010101011','Okul A79 Test','okul-a79-test'),
  ('79101010-1010-1010-1010-101010101012','Okul B79 Test','okul-b79-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('79101010-1010-1010-1010-101010101011','aaaaaa79-0000-0000-0000-000000000001','owner','active'),
  ('79101010-1010-1010-1010-101010101011','cccccc79-0000-0000-0000-000000000001','admin','active'),
  ('79101010-1010-1010-1010-101010101012','bbbbbb79-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği): hiçbir
-- legal_texts satırı henüz doğmadı (migration'ın geri-dolumu bu fikstürden
-- ÖNCE, farklı bir transaction'da koştu — org A79/B79 o zaman yoktu).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from legal_texts
     where organization_id in ('79101010-1010-1010-1010-101010101011','79101010-1010-1010-1010-101010101012')$$,
  array[0], 'sigorta#0: fikstur sonrasi A79/B79 icin legal_texts satir sayisi 0'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','ensure_default_legal_texts', array['uuid','uuid'],
  'ensure_default_legal_texts(uuid,uuid) fonksiyonu var'); -- 2
select is(
  (select prosecdef from pg_proc where proname='ensure_default_legal_texts' and pronamespace='public'::regnamespace),
  true, 'ensure_default_legal_texts: SECURITY DEFINER (prosecdef=true)'); -- 3
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='ensure_default_legal_texts' and pronamespace='public'::regnamespace),
  true, 'ensure_default_legal_texts: proconfig search_path=public iceriyor'); -- 4
select is(has_function_privilege('anon','public.ensure_default_legal_texts(uuid,uuid)','EXECUTE'), false,
  'ACL: anon ensure_default_legal_texts i cagiramaz'); -- 5
select is(has_function_privilege('authenticated','public.ensure_default_legal_texts(uuid,uuid)','EXECUTE'), false,
  'ACL: authenticated ensure_default_legal_texts i cagiramaz (dogrudan cagri yok - RPC iceriden kullanir)'); -- 6
select is(has_function_privilege('service_role','public.ensure_default_legal_texts(uuid,uuid)','EXECUTE'), true,
  'ACL (K4 pozitif esi): service_role ensure_default_legal_texts i cagirabilir'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- B. Yardımcı davranışı (org A79, owner aaaaaa79 ile) — metinsiz org'da
--    çağrı 3 satır ekler.
-- ════════════════════════════════════════════════════════════════════
select is(
  public.ensure_default_legal_texts('79101010-1010-1010-1010-101010101011','aaaaaa79-0000-0000-0000-000000000001'),
  3, 'mutlu yol: metinsiz org A79 da cagri -> 3 satir eklendi (donus degeri)'); -- 8
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011'$$,
  array[3], 'sigorta (B): org A79 toplam legal_texts satiri 3'); -- 9
select results_eq(
  $$select consent_type from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' order by consent_type$$,
  array['health_data','kvkk_aydinlatma','photo'], 'uc consent_type de dogdu (health_data/kvkk_aydinlatma/photo)'); -- 10
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and surum <> 'v1.0-2026-08'),
  0, 'hepsi surum=v1.0-2026-08 (v1.0-2026-08 DISINDA satir yok)'); -- 11
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and created_by <> 'aaaaaa79-0000-0000-0000-000000000001'::uuid),
  0, 'created_by=verilen owner (aaaaaa79) - farkli created_by tasiyan satir yok'); -- 12
select ok(
  (select char_length(icerik) > 300 from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma'),
  'icerik uzunlugu (kvkk_aydinlatma) > 300 karakter'); -- 13
select ok(
  (select char_length(icerik) > 100 from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and consent_type='health_data'),
  'icerik uzunlugu (health_data) > 100 karakter'); -- 14
select ok(
  (select char_length(icerik) > 100 from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and consent_type='photo'),
  'icerik uzunlugu (photo) > 100 karakter'); -- 15
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and icerik ilike '%okulumuz%'),
  3, 'jenerik dil kaniti: uc icerik de "okulumuz" iceriyor'); -- 16
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and icerik ilike '%Okul A79 Test%'),
  0, 'jenerik dil kaniti: org adi ("Okul A79 Test") HICBIR icerikte GECMIYOR'); -- 17

-- ════════════════════════════════════════════════════════════════════
-- C. İdempotens + panelden girilmiş farklı sürümlü metne dokunmama.
-- ════════════════════════════════════════════════════════════════════
select is(
  public.ensure_default_legal_texts('79101010-1010-1010-1010-101010101011','aaaaaa79-0000-0000-0000-000000000001'),
  0, 'idempotens: ikinci cagri 0 satir ekler (uc tip de zaten var)'); -- 18
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011'$$,
  array[3], 'sigorta (C1): ikinci cagri sonrasi org A79 hala 3 satir'); -- 19

-- Panelden girilmis "farkli surumlu" photo satiri (owner /settings/privacy
-- den yeni bir surum yayimlamis gibi) - created_by BILEREK farkli bir
-- aktor (cccccc79, A79 admin) ki "degismedi" iddiasi anlamli olsun.
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('79101010-1010-1010-1010-101010101011','photo','v1.1-panel-test','Panelden yayimlanmis farkli surumlu ornek metin.','cccccc79-0000-0000-0000-000000000001');
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011'$$,
  array[4], 'sigorta (C2): panel satiri eklendikten sonra org A79 4 satir'); -- 20

select is(
  public.ensure_default_legal_texts('79101010-1010-1010-1010-101010101011','aaaaaa79-0000-0000-0000-000000000001'),
  0, 'guard (org,consent_type) uzerinde: photo tipi ZATEN var (surumden bagimsiz) -> ucuncu cagri 0 satir ekler'); -- 21
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011'$$,
  array[4], 'sigorta (C3): ucuncu cagri sonrasi org A79 hala 4 satir (yeni v1.0-2026-08 photo satiri DOGMADI)'); -- 22
select ok(
  (select surum='v1.1-panel-test' and icerik='Panelden yayimlanmis farkli surumlu ornek metin.' and created_by='cccccc79-0000-0000-0000-000000000001'::uuid
     from legal_texts where organization_id='79101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.1-panel-test'),
  'panel satirinin surum/icerik/created_by DEGISMEDI (K4 pozitif: satir-bazli esitlik)'); -- 23

-- ════════════════════════════════════════════════════════════════════
-- D. Yeni org kurulumu — create_organization_with_setup owner uyeliginden
--    hemen sonra bir upgrade_legal_texts_vN yardimcisini cagirir (A79 sahibi
--    aaaaaa79 ikinci bir okul kuruyor). G31 IS 2 MEKANIK GUNCELLEMESI: bu
--    fonksiyon 20260826100000_g31_hukuki_metin_v2.sql'de `create or replace`
--    ile YENIDEN TANIMLANDI (cagri artik ensure_default_legal_texts DEGIL) --
--    taze org'da her 3 tip icin de aktif surum NULL bulunur, satirlar
--    DOGRUDAN eklenir, v1.0 satiri hic dogmaz.
--    G45 FAZ 2 GOREV 2 IKINCI MEKANIK GUNCELLEME: 20260904100000_g45_
--    hukuki_metin_v3.sql'de fonksiyon TEKRAR `create or replace` edildi,
--    cagri artik upgrade_legal_texts_v3'tur -- kvkk_aydinlatma/health_data
--    DOGRUDAN v3.0-2026-09 alir, photo E14 daliyla (metni DEGISMEDI) hala
--    v2.0-2026-08 alir.
--    G96 KOSU E UCUNCU MEKANIK GUNCELLEME: 20260928100000_g96_hukuki_metin_
--    v4.sql'de fonksiyon TEKRAR `create or replace` edildi, cagri artik
--    upgrade_legal_texts_v4'tur -- kvkk_aydinlatma DOGRUDAN v4.0-2026-09
--    alir (Yardim Merkezi + Gemma gecisi), health_data v3.0-2026-09'da
--    KALIR (metni DEGISMEDI), photo E14 daliyla hala v2.0-2026-08 alir.
--    Assert #26 bu kaymayi olcecek sekilde guncellendi (plan(29) SABIT
--    kaldi). A-C bolumleri (ensure_default_legal_texts'i DOGRUDAN cagirir,
--    o fonksiyon hic degismedi) v1.0-2026-08 BEKLEMEYE devam eder,
--    DOKUNULMADI.
-- G48: kurucu artık ÜYELİKSİZ dddddd79 — aktif üyeliği olan aaaaaa79 zaten_uye ile reddedilir.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd79-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table g29_yeni_org as
select public.create_organization_with_setup('{"name":"G29 Test Okulu","city":"İzmir"}'::jsonb) as r;

reset role;

select results_eq(
  $$select count(*)::int from legal_texts where organization_id=(select (r->>'organization_id')::uuid from g29_yeni_org)$$,
  array[3], 'yeni org kurulumu: create_organization_with_setup 3 varsayilan hukuki metin dogurdu'); -- 24
select is(
  (select count(*)::int from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g29_yeni_org)
       and created_by <> 'dddddd79-0000-0000-0000-000000000001'::uuid),
  0, 'yeni org kurulumu: created_by=kurucu (dddddd79) - farkli created_by tasiyan satir yok'); -- 25
-- G96 Koşu E: create_organization_with_setup artık v4 çağırıyor — eskiden
-- kvkk_aydinlatma'nin (taze org'daki TEK ve dolayisiyla aktif) surumu
-- v3.0-2026-09 bekleniyordu; artik v4.0-2026-09'dur (Yardim Merkezi + Gemma
-- gecisi). photo hala SADECE v2.0-2026-08 etiketini tasir (E14, degismedi).
select ok(
  (select count(*)::int from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g29_yeni_org)
       and surum = 'v2.0-2026-08') = 1
  and
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g29_yeni_org)
       and consent_type = 'kvkk_aydinlatma') = 'v4.0-2026-09',
  'yeni org kurulumu: SADECE photo v2.0-2026-08 aldi, kvkk_aydinlatma dogrudan v4.0-2026-09 aldi'); -- 26

-- ════════════════════════════════════════════════════════════════════
-- E. Org izolasyonu. Once org B79 e de kendi varsayilan 3 metni eklenir
--    (postgres rolu, izolasyon fiksturu).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select public.ensure_default_legal_texts('79101010-1010-1010-1010-101010101012','bbbbbb79-0000-0000-0000-000000000001')$$,
  array[3], 'E fikstürü: org B79 e de 3 varsayilan metin eklendi'); -- 27

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb79-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101011'),
  0, 'izolasyon (negatif): owner B79 org A79 un legal_texts ini GOREMEZ'); -- 28
select is(
  (select count(*)::int from legal_texts where organization_id='79101010-1010-1010-1010-101010101012'),
  3, 'izolasyon (K4 pozitif esi): owner B79 KENDI org unun 3 varsayilan metnini GORUR'); -- 29
reset role;

select * from finish();
rollback;
