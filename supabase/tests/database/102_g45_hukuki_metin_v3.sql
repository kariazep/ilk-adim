begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- G45 Faz 2 Görev 2 — Hukuki metin paketi v3.0: `upgrade_legal_texts_v3(uuid,uuid)`
-- DEFINER yardımcısının yapısı/ACL'i, davranışı (yalnız AKTİF sürümü hâlâ
-- v1.0-2026-08/v2.0-2026-08 olan (org,tip) çiftine v3.0 ekler; panelden
-- yayımlanmış FARKLI sürümlü tipe DOKUNMAZ) ve E14 gereği `photo` dalının
-- YALNIZ taze org'da (aktif sürüm NULL) çalıştığı — bkz.
-- 20260904100000_g45_hukuki_metin_v3.sql. İskelet: 85_g31_hukuki_metin_v2.sql
-- (başlık/fikstür/yorum biçimi AYNEN, iş bu görevin brief'indeki 14 assert
-- listesine daraltıldı).
--
-- NEDEN (K-G45-10, kullanıcı kararı 2026-09-04): Faz 1 Görev 9, `asi-karti`
-- ve `ram-heyet-raporu` TARAMALARININ yüklenmesini health_data açık rızasına
-- bağladı. v2.0 metni belge taramasını KAPSAMIYORDU — bu test v3.0
-- metninin `RAM` ve `aşı kartı` dizgelerini gerçekten içerdiğini
-- (assert 14) ve v3.0'ın yalnız kvkk_aydinlatma + health_data'yı kapsadığını
-- (photo bilerek bayatlatılmaz — E14) doğrular.
--
-- UUID öneki (dosya no 102): aaaaa102…=owner X102 (mevcut org, v2.0 taşıyan
-- — geri-dolum yolu), bbbbb102…=owner Y102 (panelden kendi metnini
-- yayımlamış org, aktif sürüm 'v9.9-okul' — ATLANIR), ccccc102…=owner Z102
-- (henüz hiçbir org'a üye DEĞİL — create_organization_with_setup ile taze
-- org kuracak). Org X102 10210101-…-101011, org Y102 …-101012.
-- Bölüm sırası: fikstür → A. Yapı/ACL → B. Geri-dolum (org X102) →
-- C. İdempotens → D. Panelden yayımlanmış org atlanır (Y102) →
-- E. Taze org kurulumu (Z102, E14 photo dalı) → F. v3.0 health_data metni
-- RAM/aşı kartı dizgelerini içeriyor.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa102-0000-0000-0000-000000000001','authenticated','authenticated','owner-x102@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbb102-0000-0000-0000-000000000001','authenticated','authenticated','owner-y102@test.local', now()),
  -- E bölümü (taze org): henüz hiçbir org'a üye DEĞİL, kendi
  -- organizasyonunu create_organization_with_setup ile kuracak.
  ('00000000-0000-0000-0000-000000000000','ccccc102-0000-0000-0000-000000000001','authenticated','authenticated','owner-z102@test.local', now());

insert into organizations (id, name, slug) values
  ('10210101-1010-1010-1010-101010101011','Okul X102 Test','okul-x102-test'),
  ('10210101-1010-1010-1010-101010101012','Okul Y102 Test','okul-y102-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('10210101-1010-1010-1010-101010101011','aaaaa102-0000-0000-0000-000000000001','owner','active'),
  ('10210101-1010-1010-1010-101010101012','bbbbb102-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı/ACL.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','upgrade_legal_texts_v3', array['uuid','uuid'],
  'upgrade_legal_texts_v3(uuid,uuid) fonksiyonu var'); -- 1
select is(
  (select prosecdef from pg_proc where proname='upgrade_legal_texts_v3' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v3: SECURITY DEFINER (prosecdef=true)'); -- 2
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='upgrade_legal_texts_v3' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v3: proconfig search_path=public iceriyor'); -- 3
select is(has_function_privilege('anon','public.upgrade_legal_texts_v3(uuid,uuid)','EXECUTE'), false,
  'ACL: anon upgrade_legal_texts_v3 u cagiramaz'); -- 4
select is(has_function_privilege('authenticated','public.upgrade_legal_texts_v3(uuid,uuid)','EXECUTE'), false,
  'ACL: authenticated upgrade_legal_texts_v3 u cagiramaz'); -- 5
select is(has_function_privilege('service_role','public.upgrade_legal_texts_v3(uuid,uuid)','EXECUTE'), true,
  'ACL (K4 pozitif esi): service_role upgrade_legal_texts_v3 u cagirabilir'); -- 6

-- ════════════════════════════════════════════════════════════════════
-- B. Geri-dolum (org X102) — önce v1.0 (ensure_default_legal_texts, G29),
--    sonra v2.0 (upgrade_legal_texts_v2, G31) — "v2.0 taşıyan mevcut org"
--    durumunu taklit eder — sonra upgrade_legal_texts_v3: kvkk_aydinlatma
--    ve health_data v3.0-2026-09 alır. `photo`'ya PANELDEN yayımlanmış
--    ayrı bir sürüm (v1.5-panel-ozel — 85:174-175'in B85 kalıbı) eklenir ki
--    assert 9 E14 guard'ının `v_aktif_surum is null` koşulunu GERÇEKTEN
--    ölçsün (guard kaldırılsa org X102'nin photo'suna v2.0-2026-08 satırı
--    YANLIŞLIKLA eklenirdi — panelden yayımlanmış rızanın üstüne yazardı).
-- ════════════════════════════════════════════════════════════════════
select public.ensure_default_legal_texts('10210101-1010-1010-1010-101010101011','aaaaa102-0000-0000-0000-000000000001');

-- ⚠ Aynı gerekçe (85_g31_hukuki_metin_v2.sql) — pgTAP dosyası TEK
-- transaction'da koşar, `now()` transaction BOYUNCA SABİTTİR. v1.0 satırları
-- BİLEREK geçmişe damgalanır ki v2.0 (varsayılan `now()` ile eklenen)
-- kesin olarak DAHA YENİ (aktif) olsun.
update legal_texts set yayinlandi_at = now() - interval '1 hour'
 where organization_id = '10210101-1010-1010-1010-101010101011';

-- photo için panelden yayımlanmış, v1.0/v2.0'dan FARKLI bir sürüm (85'teki
-- B85/photo kalıbı) — varsayılan `now()` damgasıyla eklenir, yukarıda
-- geçmişe damgalanmış v1.0 photo satırından DAHA YENİ (aktif) olur.
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('10210101-1010-1010-1010-101010101011','photo','v1.5-panel-ozel','Panelden yayimlanmis, ozel bir fotograf rizasi metni.','aaaaa102-0000-0000-0000-000000000001'::uuid);

select public.upgrade_legal_texts_v2('10210101-1010-1010-1010-101010101011','aaaaa102-0000-0000-0000-000000000001');

select public.upgrade_legal_texts_v3('10210101-1010-1010-1010-101010101011','aaaaa102-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from legal_texts where organization_id='10210101-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v3.0-2026-09'),
  1, 'geri-dolum: v2.0 tasiyan org X102 de kvkk_aydinlatma icin v3.0-2026-09 satiri 1 tanedir'); -- 7
select is(
  (select count(*)::int from legal_texts where organization_id='10210101-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v3.0-2026-09'),
  1, 'ayni org da health_data icin de v3.0-2026-09 satiri 1 tanedir'); -- 8
-- E14 guard'ının GERÇEK ölçümü: photo'nun aktif sürümü panelden yayımlanmış
-- 'v1.5-panel-ozel' idi (NULL değildi) — guard bu yüzden v2.0-2026-08
-- satırını YAZMAMALI. `surum='v3.0-2026-09'` sorgusu YANLIŞ olurdu (photo
-- dalı hiçbir koşulda bu etiketi yazmaz, o kontrol guard'dan BAĞIMSIZ hep
-- doğru çıkardı) — bunun yerine guard kaldırılsaydı GERÇEKTEN yazılacak
-- etiket (v2.0-2026-08) sorgulanır.
select is(
  (select count(*)::int from legal_texts where organization_id='10210101-1010-1010-1010-101010101011' and consent_type='photo' and surum='v2.0-2026-08'),
  0, 'E14: photo icin v2.0-2026-08 satiri DOGMADI (aktif surum panelden yayimlanmis v1.5-panel-ozel idi, NULL degildi)'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- C. İdempotens: ikinci çağrı 0 satır ekler VE toplam satır sayısı
--    değişmez (3 v1.0 + 1 panel-photo + 2 v2.0 [kvkk/health, photo E14
--    guard'ından ATLANIR] + 2 v3.0 [kvkk/health] = 8).
-- ════════════════════════════════════════════════════════════════════
select ok(
  (select public.upgrade_legal_texts_v3('10210101-1010-1010-1010-101010101011','aaaaa102-0000-0000-0000-000000000001')) = 0
  and (select count(*)::int from legal_texts where organization_id='10210101-1010-1010-1010-101010101011') = 8,
  'idempotens: ikinci cagri fonksiyon 0 doner ve org X102 satir sayisi 8 de degismez'); -- 10

-- ════════════════════════════════════════════════════════════════════
-- D. Panelden kendi metnini yayımlamış org (Y102) — aktif sürüm
--    'v9.9-okul' — upgrade_legal_texts_v3 bu tipi ATLAR, v3.0 satırı
--    doğmaz (guard: aktif sürüm ne null NE v1.0/v2.0'dır).
-- ════════════════════════════════════════════════════════════════════
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('10210101-1010-1010-1010-101010101012','kvkk_aydinlatma','v9.9-okul','Panelden yayimlanmis, ozel bir aydinlatma metni.','bbbbb102-0000-0000-0000-000000000001'::uuid);

-- ⚠ Fonksiyon org Y102 icin BURADA GERCEKTEN cagirilir — bu cagri
-- OLMADAN assert 11 hicbir sey olcmezdi (guard tamamen silinse bile gecerdi,
-- cunku fonksiyon hic calismamis olurdu).
select public.upgrade_legal_texts_v3('10210101-1010-1010-1010-101010101012','bbbbb102-0000-0000-0000-000000000001');

select is(
  (select count(*)::int from legal_texts where organization_id='10210101-1010-1010-1010-101010101012' and consent_type='kvkk_aydinlatma' and surum='v3.0-2026-09'),
  0, 'panelden kendi metnini yayimlamis org Y102 ATLANIR: kvkk_aydinlatma icin v3.0 satiri dogmaz'); -- 11

-- ════════════════════════════════════════════════════════════════════
-- E. Taze org kurulumu (owner Z102) — create_organization_with_setup
--    artık upgrade_legal_texts_v4 çağırıyor (20260928100000_g96_hukuki_
--    metin_v4.sql Bölüm 3, G96 Koşu E): kvkk_aydinlatma DOĞRUDAN
--    v4.0-2026-09 alır (Yardım Merkezi + Gemma geçişi), health_data
--    v3.0-2026-09'da KALIR (metni DEĞİŞMEDİ), photo E14 dalıyla
--    'v2.0-2026-08' alır (aktif sürüm NULL idi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ccccc102-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table g45_yeni_org_v3 as
select public.create_organization_with_setup('{"name":"G45 V3 Test Okulu","city":"Izmir"}'::jsonb) as r;

reset role;

select is(
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g45_yeni_org_v3)
       and consent_type='kvkk_aydinlatma'
     order by yayinlandi_at desc, id desc limit 1),
  'v4.0-2026-09', 'taze org (Z102): kvkk_aydinlatma aktif surumu v4.0-2026-09 (G96 Kosu E, upgrade_legal_texts_v4)'); -- 12
select is(
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g45_yeni_org_v3)
       and consent_type='photo'),
  'v2.0-2026-08', 'taze org (Z102): photo satiri VARDIR ve surumu v2.0-2026-08 dir (E14)'); -- 13

-- ════════════════════════════════════════════════════════════════════
-- F. v3.0 health_data metni RAM ve aşı kartı dizgelerini içeriyor
--    (K-G45-10 — bu görevin var oluş nedeni).
-- ════════════════════════════════════════════════════════════════════
select ok(
  (select icerik ilike '%RAM%' and icerik ilike '%aşı kartı%'
     from legal_texts
    where organization_id='10210101-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v3.0-2026-09'),
  'v3.0 health_data metni RAM ve asi karti dizgelerini iceriyor'); -- 14

select * from finish();
rollback;
