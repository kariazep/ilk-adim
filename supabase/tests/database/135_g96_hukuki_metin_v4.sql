begin;
create extension if not exists pgtap with schema extensions;
select plan(18);   -- Y3-1: 19→18 — ürün sahibi paneli okul açma işlevinin kaynak kodu iddiası (#17) kalktı (işlev düştü)

-- G96 Koşu E — Hukuki metin paketi v4.0-2026-09: `upgrade_legal_texts_v4(uuid,uuid)`
-- DEFINER yardımcısının yapısı/ACL'i, davranışı (yalnız AKTİF sürümü hâlâ
-- v1.0-2026-08/v2.0-2026-08/v3.0-2026-09 olan (org,tip) çiftine v4.0 ekler;
-- panelden yayımlanmış FARKLI sürümlü tipe DOKUNMAZ), idempotens, taze org
-- kurulumu (create_organization_with_setup, JWT ile) ve v4 metninin Gemma/
-- Yardım Merkezi geçişini yansıttığının kanıtı — bkz.
-- 20260928100000_g96_hukuki_metin_v4.sql. İskelet: 102_g45_hukuki_metin_v3.sql
-- (başlık/fikstür/yorum biçimi AYNEN, iş bu görevin brief'indeki 17 assert
-- listesine göre yazıldı; G97 Koşu C1 ile iddia sayısı 19'a çıktı — 18-19
-- eklendi, bkz. H bölümü; Y3-1'de G bölümündeki ikinci kaynak kodu iddiası kalktı,
-- iddia sayısı 18, H bölümü 17-18).
--
-- NEDEN (plan §8 E1/E3, kullanıcı kararı 2026-09-28): Yardım Merkezi (G96)
-- ve Gemma modeline geçiş, okulun KVKK aydınlatma metnine (kvkk_aydinlatma)
-- işlenir — sağlayıcı adı (Google Gemini → Google/Gemma) güncellenir ve
-- Yardım Merkezi'nin ikinci kullanım amacı olarak eklenir. `health_data` ve
-- `photo` dalları BİREBİR korunur (metin DEĞİŞMEDİ).
--
-- UUID öneki (dosya no 135): aaaaa135…=owner X135 (v3.0 taşıyan mevcut org
-- — geri-dolum yolu), bbbbb135…=owner Y135 (panelden kendi metnini
-- yayımlamış org, aktif sürüm 'v9.9-okul' — ATLANIR), ccccc135…=owner Z135
-- (henüz hiçbir org'a üye DEĞİL — create_organization_with_setup ile taze
-- org kuracak). Org X135 13510101-…-101011, org Y135 …-101012.
-- Bölüm sırası: fikstür → A. Yapı/ACL → B. Geri-dolum (org X135, v3.0→v4.0)
-- → C. İdempotens → D. Panelden yayımlanmış org atlanır (Y135) →
-- E. Taze org kurulumu (Z135) → F. v4.0 metni Gemma/Yardım Merkezi
-- geçişini yansıtıyor → G. create_organization_with_setup kaynak kodu
-- v4'ü çağırıyor →
-- H. v4 metninde Sentry etkin, eski birleşik madde yok (G97 bulgu 12).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa135-0000-0000-0000-000000000001','authenticated','authenticated','owner-x135@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbb135-0000-0000-0000-000000000001','authenticated','authenticated','owner-y135@test.local', now()),
  -- E bölümü (taze org): henüz hiçbir org'a üye DEĞİL, kendi
  -- organizasyonunu create_organization_with_setup ile kuracak.
  ('00000000-0000-0000-0000-000000000000','ccccc135-0000-0000-0000-000000000001','authenticated','authenticated','owner-z135@test.local', now());

insert into organizations (id, name, slug) values
  ('13510101-1010-1010-1010-101010101011','Okul X135 Test','okul-x135-test'),
  ('13510101-1010-1010-1010-101010101012','Okul Y135 Test','okul-y135-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('13510101-1010-1010-1010-101010101011','aaaaa135-0000-0000-0000-000000000001','owner','active'),
  ('13510101-1010-1010-1010-101010101012','bbbbb135-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı/ACL.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','upgrade_legal_texts_v4', array['uuid','uuid'],
  'upgrade_legal_texts_v4(uuid,uuid) fonksiyonu var'); -- 1
select is(
  (select prosecdef from pg_proc where proname='upgrade_legal_texts_v4' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v4: SECURITY DEFINER (prosecdef=true)'); -- 2
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='upgrade_legal_texts_v4' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v4: proconfig search_path=public iceriyor'); -- 3
select is(has_function_privilege('anon','public.upgrade_legal_texts_v4(uuid,uuid)','EXECUTE'), false,
  'ACL: anon upgrade_legal_texts_v4 u cagiramaz'); -- 4
select is(has_function_privilege('authenticated','public.upgrade_legal_texts_v4(uuid,uuid)','EXECUTE'), false,
  'ACL: authenticated upgrade_legal_texts_v4 u cagiramaz'); -- 5
select is(has_function_privilege('service_role','public.upgrade_legal_texts_v4(uuid,uuid)','EXECUTE'), true,
  'ACL (K4 pozitif esi): service_role upgrade_legal_texts_v4 u cagirabilir'); -- 6

-- ════════════════════════════════════════════════════════════════════
-- B. Geri-dolum (org X135) — v3.0 taşıyan mevcut org durumunu taklit eder.
--    G97 B5 (rapor 96 bulgu 7): bu fikstür artık `upgrade_legal_texts_v3`
--    ÇAĞIRMAZ — o fonksiyonun bugün ürettiği üç satırla (kvkk_aydinlatma
--    v3.0-2026-09, health_data v3.0-2026-09, photo v2.0-2026-08) AYNI
--    sonucu doğrudan `insert` ile kurar. Neden: bu fikstür v3
--    fonksiyonunun gövdesine (satır sayısı, guard davranışı) BAĞIMLI
--    olmamalı — v3 ileride değişse/kaldırılsa bile bu dosyanın amacı
--    (v4'ü ölçmek) sabit kalır. Sonrasında upgrade_legal_texts_v4:
--    kvkk_aydinlatma v4.0-2026-09 alır; health_data guard'ı (BİREBİR
--    v3'ten, yalnız null/v1.0/v2.0 kabul eder) aktif v3.0-2026-09'u
--    KAPSAMADIĞINDAN health_data satır sayısı DEĞİŞMEZ (bilerek —
--    health_data metni bu sürümde değişmedi).
-- ⚠ Aynı gerekçe (85/102) — pgTAP dosyası TEK transaction'da koşar, `now()`
-- transaction BOYUNCA SABİTTİR. Üç satır BİLEREK geçmişe (`now() - interval
-- '1 day'`) damgalanır ki v4.0 (aşağıda varsayılan `now()` ile eklenen)
-- kesin olarak DAHA YENİ (aktif) olsun — aktif-sürüm sıralaması
-- (yayinlandi_at desc, id desc) rastgele uuid tiebreak'ine düşmesin.
-- ════════════════════════════════════════════════════════════════════
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by, yayinlandi_at) values
  ('13510101-1010-1010-1010-101010101011','kvkk_aydinlatma','v3.0-2026-09',
   'G97 B5 fikstürü — v3.0 aydınlatma metni (kısa yer tutucu; hiçbir iddia bu satırın icerik metnine bakmaz).',
   'aaaaa135-0000-0000-0000-000000000001'::uuid, now() - interval '1 day'),
  ('13510101-1010-1010-1010-101010101011','health_data','v3.0-2026-09',
   'G97 B5 fikstürü — v3.0 sağlık rızası metni (kısa yer tutucu).',
   'aaaaa135-0000-0000-0000-000000000001'::uuid, now() - interval '1 day'),
  ('13510101-1010-1010-1010-101010101011','photo','v2.0-2026-08',
   'G97 B5 fikstürü — v2.0 fotoğraf rızası metni (kısa yer tutucu).',
   'aaaaa135-0000-0000-0000-000000000001'::uuid, now() - interval '1 day');

create temporary table g96_health_before_135 as
select count(*)::int as n from legal_texts
 where organization_id = '13510101-1010-1010-1010-101010101011' and consent_type = 'health_data';

select public.upgrade_legal_texts_v4('13510101-1010-1010-1010-101010101011','aaaaa135-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from legal_texts where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v4.0-2026-09'),
  1, 'geri-dolum: v3.0 tasiyan org X135 de kvkk_aydinlatma icin v4.0-2026-09 satiri 1 tanedir'); -- 7
select is(
  (select surum from legal_texts
     where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma'
     order by yayinlandi_at desc, id desc limit 1),
  'v4.0-2026-09', 'org X135 de kvkk_aydinlatma aktif surumu artik v4.0-2026-09'); -- 8
select is(
  (select count(*)::int from legal_texts where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='health_data'),
  (select n from g96_health_before_135),
  'health_data satir sayisi cagri oncesiyle AYNI (guard v3.0-2026-09 u kapsamiyor, metin degismedi)'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- C. İdempotens: ikinci çağrı 0 satır ekler VE org X135 toplam legal_texts
--    satır sayısı değişmez.
-- ════════════════════════════════════════════════════════════════════
create temporary table g96_total_after_first_135 as
select count(*)::int as n from legal_texts where organization_id = '13510101-1010-1010-1010-101010101011';

select ok(
  (select public.upgrade_legal_texts_v4('13510101-1010-1010-1010-101010101011','aaaaa135-0000-0000-0000-000000000001')) = 0
  and (select count(*)::int from legal_texts where organization_id='13510101-1010-1010-1010-101010101011') = (select n from g96_total_after_first_135),
  'idempotens: ikinci cagri fonksiyon 0 doner ve org X135 toplam satir sayisi degismez'); -- 10

-- ════════════════════════════════════════════════════════════════════
-- D. Panelden kendi metnini yayımlamış org (Y135) — aktif sürüm 'v9.9-okul'
--    — upgrade_legal_texts_v4 bu tipi ATLAR, v4.0 satırı doğmaz (guard:
--    aktif sürüm ne null NE v1.0/v2.0/v3.0'dır).
-- ════════════════════════════════════════════════════════════════════
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('13510101-1010-1010-1010-101010101012','kvkk_aydinlatma','v9.9-okul','Panelden yayimlanmis, ozel bir aydinlatma metni.','bbbbb135-0000-0000-0000-000000000001'::uuid);

select public.upgrade_legal_texts_v4('13510101-1010-1010-1010-101010101012','bbbbb135-0000-0000-0000-000000000001');

select ok(
  (select count(*)::int from legal_texts where organization_id='13510101-1010-1010-1010-101010101012' and consent_type='kvkk_aydinlatma' and surum='v4.0-2026-09') = 0
  and
  (select surum from legal_texts
     where organization_id='13510101-1010-1010-1010-101010101012' and consent_type='kvkk_aydinlatma'
     order by yayinlandi_at desc, id desc limit 1) = 'v9.9-okul',
  'panelden kendi metnini yayimlamis org Y135 ATLANIR: v4.0 satiri dogmadi, aktif surum hala v9.9-okul'); -- 11

-- ════════════════════════════════════════════════════════════════════
-- E. Taze org kurulumu (owner Z135) — create_organization_with_setup
--    artık upgrade_legal_texts_v4 çağırıyor (Bölüm 3): kvkk_aydinlatma
--    DOĞRUDAN v4.0-2026-09 alır, health_data v3.0-2026-09'da KALIR (metni
--    DEĞİŞMEDİ), photo E14 dalıyla 'v2.0-2026-08' alır (aktif sürüm NULL idi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ccccc135-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table g96_yeni_org_v4 as
select public.create_organization_with_setup('{"name":"G96 V4 Test Okulu","city":"Bursa"}'::jsonb) as r;

reset role;

select is(
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g96_yeni_org_v4)
       and consent_type='kvkk_aydinlatma'
     order by yayinlandi_at desc, id desc limit 1),
  'v4.0-2026-09', 'taze org (Z135): kvkk_aydinlatma aktif surumu v4.0-2026-09'); -- 12
select is(
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g96_yeni_org_v4)
       and consent_type='health_data'),
  'v3.0-2026-09', 'taze org (Z135): health_data surumu v3.0-2026-09 (metin degismedi)'); -- 13
select is(
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g96_yeni_org_v4)
       and consent_type='photo'),
  'v2.0-2026-08', 'taze org (Z135): photo surumu v2.0-2026-08 dir (E14, degismedi)'); -- 14

-- ════════════════════════════════════════════════════════════════════
-- F. v4.0 kvkk_aydinlatma metni Gemma/Yardım Merkezi geçişini yansıtıyor,
--    eski "Google Gemini (yapay zekâ asistanı)" ifadesi ARTIK YOK
--    (K-G96 — bu görevin var oluş nedeni, plan §8 E1).
-- ════════════════════════════════════════════════════════════════════
select ok(
  (select icerik ilike '%Gemma%' and icerik ilike '%Yardım Merkezi%'
     and icerik not ilike '%Google Gemini (yapay zekâ asistanı)%'
     from legal_texts
    where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v4.0-2026-09'),
  'v4.0 kvkk_aydinlatma metni Gemma ve Yardim Merkezi iceriyor, eski Google Gemini (yapay zeka asistani) ifadesi YOK'); -- 15

-- ════════════════════════════════════════════════════════════════════
-- G. Okul kurulumunu yapan fonksiyonun kaynak kodu artık v4'ü
--    çağırıyor, v3'ü ARTIK çağırmıyor (plan §8 E1 madde 6). Y3-1: ürün sahibi
--    panelinin okul açma işlevi düştü; onun kaynak kodu iddiası (#17) kalktı.
-- ════════════════════════════════════════════════════════════════════
select ok(
  (select prosrc from pg_proc where proname='create_organization_with_setup' and pronamespace='public'::regnamespace) like '%upgrade_legal_texts_v4%'
  and
  (select prosrc from pg_proc where proname='create_organization_with_setup' and pronamespace='public'::regnamespace) not like '%upgrade_legal_texts_v3%',
  'create_organization_with_setup kaynagi upgrade_legal_texts_v4 cagiriyor, upgrade_legal_texts_v3 YOK'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- H. G97 bulgu 12 — Sentry etkin maddesi: v4.0 kvkk_aydinlatma metninde
--    eski birleşik Sentry/Netgsm maddesi ("bu iki altyapı") YOK, yerine
--    Sentry'nin etkin olduğunu anlatan yeni madde VAR.
-- ════════════════════════════════════════════════════════════════════
select ok(
  (select icerik like '%Sentry (hata izleme) — uygulama hatalarının teşhisi%'
     from legal_texts
    where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v4.0-2026-09'),
  'v4.0 kvkk_aydinlatma metni Sentry etkin maddesini iceriyor'); -- 17
select ok(
  (select icerik not like '%bu iki altyapı%'
     from legal_texts
    where organization_id='13510101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v4.0-2026-09'),
  'v4.0 kvkk_aydinlatma metni eski birlesik Sentry/Netgsm maddesini (bu iki altyapi) ICERMIYOR'); -- 18

select * from finish();
rollback;
