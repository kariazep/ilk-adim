begin;
create extension if not exists pgtap with schema extensions;
select plan(33); -- Y3-3: 37 - 4 (ön kayıt formu iddiaları 30-33) = 33

-- G31 — Hukuki metin paketi v2.0: `upgrade_legal_texts_v2(uuid,uuid)`
-- DEFINER yardımcısının yapısı/ACL'i, davranışı (yalnız AKTİF sürümü hâlâ
-- v1.0-2026-08 olan (org,tip) çiftine v2.0 ekler; panelden yayımlanmış
-- FARKLI sürümlü tipe DOKUNMAZ), idempotens, eski v1.0 satırının SİLİNMEDİĞİ
-- (legal_texts değiştirilemez) ve yeni org kurulumunun v1.0'a uğramadan
-- yükseltilmiş sürümleri aldığı. İskelet: 79_g29_varsayilan_hukuki_
-- metinler.sql (başlık/fikstür/K4 biçimi AYNEN). Ön kayıt formu bölümü
-- (eski F, #30-#33) silindi (Y3-3); kuyruk numaraları yeniden verilmedi.
--
-- ⚠ K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in AYNI dosyada
-- eşleşen pozitifi + fikstür sonrası ve bölüm sonlarında org-kapsamlı
-- satır-sayısı sigorta assert'leri.
--
-- UUID öneki (dosya no 85): aaaaaa85…=owner A85, bbbbbb85…=owner B85. Org
-- A85 85101010-…-101011 (mutlu yol — üç tip de yükseltilir), org B85
-- …101012 (karışık yol — 'photo' panelden yayımlanmış, DİĞER İKİ TİP
-- yükseltilir — K4 pozitif ikizi AYNI ORG İÇİNDE).
-- Bölüm sırası: fikstür → sigorta#0 → A. Yapı → B. Mutlu yol (A85, üç tip) →
-- C. Aktif sürüm + eski satır duruyor → D. İdempotens → E. Karışık yol (B85,
-- pozitif+negatif aynı org) → H. Yeni org kurulumu (G31 İŞ 2 — cccccc85…=owner
-- C85, taze org, v1.0'a HİÇ UĞRAMADAN doğrudan v2.0 alır).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa85-0000-0000-0000-000000000001','authenticated','authenticated','owner-a85@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb85-0000-0000-0000-000000000001','authenticated','authenticated','owner-b85@test.local', now()),
  -- H bölümü (taze org — İŞ 2): henüz hiçbir org'a üye DEĞİL, kendi
  -- organizasyonunu create_organization_with_setup ile kuracak.
  ('00000000-0000-0000-0000-000000000000','cccccc85-0000-0000-0000-000000000001','authenticated','authenticated','owner-c85@test.local', now());

insert into organizations (id, name, slug, phone, address, status) values
  ('85101010-1010-1010-1010-101010101011','Okul A85 Test','okul-a85-test','05551112233','A85 Test Adresi',default),
  ('85101010-1010-1010-1010-101010101012','Okul B85 Test','okul-b85-test',null,null,default);

insert into organization_members (organization_id, user_id, role, status) values
  ('85101010-1010-1010-1010-101010101011','aaaaaa85-0000-0000-0000-000000000001','owner','active'),
  ('85101010-1010-1010-1010-101010101012','bbbbbb85-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA: A85/B85 için hiçbir
-- legal_texts satırı henüz doğmadı.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from legal_texts
     where organization_id in ('85101010-1010-1010-1010-101010101011','85101010-1010-1010-1010-101010101012')$$,
  array[0], 'sigorta#0: fikstur sonrasi A85/B85 icin legal_texts satir sayisi 0'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','upgrade_legal_texts_v2', array['uuid','uuid'],
  'upgrade_legal_texts_v2(uuid,uuid) fonksiyonu var'); -- 2
select is(
  (select prosecdef from pg_proc where proname='upgrade_legal_texts_v2' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v2: SECURITY DEFINER (prosecdef=true)'); -- 3
select is(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname='upgrade_legal_texts_v2' and pronamespace='public'::regnamespace),
  true, 'upgrade_legal_texts_v2: proconfig search_path=public iceriyor'); -- 4
select is(has_function_privilege('anon','public.upgrade_legal_texts_v2(uuid,uuid)','EXECUTE'), false,
  'ACL: anon upgrade_legal_texts_v2 yi cagiramaz'); -- 5
select is(has_function_privilege('authenticated','public.upgrade_legal_texts_v2(uuid,uuid)','EXECUTE'), false,
  'ACL: authenticated upgrade_legal_texts_v2 yi cagiramaz'); -- 6
select is(has_function_privilege('service_role','public.upgrade_legal_texts_v2(uuid,uuid)','EXECUTE'), true,
  'ACL (K4 pozitif esi): service_role upgrade_legal_texts_v2 yi cagirabilir'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- B. Mutlu yol (org A85) — önce v1.0 (ensure_default_legal_texts, G29),
--    sonra upgrade_legal_texts_v2: üç tip de v2.0-2026-08 alır.
-- ════════════════════════════════════════════════════════════════════
select is(
  public.ensure_default_legal_texts('85101010-1010-1010-1010-101010101011','aaaaaa85-0000-0000-0000-000000000001'),
  3, 'on-kosul: org A85 e v1.0 varsayilanlari eklendi (3 satir)'); -- 8

-- ⚠ pgTAP dosyası TEK transaction'da koşar; `now()` (transaction_timestamp)
-- transaction BOYUNCA SABİTTİR. Gerçek üretimde v1.0 (G29, HAFTALAR önce,
-- AYRI bir transaction) ve v2.0 (G31, BUGÜN, AYRI bir transaction) doğal
-- olarak FARKLI `yayinlandi_at` alır — ama BU testte ikisi de AYNI transaction
-- içinde olduğundan `yayinlandi_at` TIE olur ve "aktif = max(yayinlandi_at)"
-- sıralaması id (rastgele UUID) tiebreak'ine düşüp KARARSIZLAŞIR. Gerçekçi
-- sırayı GARANTİ etmek için v1.0 satırları BİLEREK geçmişe damgalanır
-- (üretimdeki "haftalar önce yayımlandı" durumunun test-fikstüründeki
-- karşılığı) — `ensure_default_legal_texts`'in KENDİSİ değiştirilmedi,
-- yalnız bu test fikstüründe SONRADAN `update` edilir.
update legal_texts set yayinlandi_at = now() - interval '1 hour'
 where organization_id = '85101010-1010-1010-1010-101010101011';

select is(
  public.upgrade_legal_texts_v2('85101010-1010-1010-1010-101010101011','aaaaaa85-0000-0000-0000-000000000001'),
  3, 'mutlu yol: org A85 de uc tip de yukseltildi (donus degeri 3)'); -- 9
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011'$$,
  array[6], 'sigorta (B): org A85 toplam legal_texts satiri 6 (3 v1.0 + 3 v2.0)'); -- 10
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and surum='v2.0-2026-08'),
  3, 'uc consent_type de v2.0-2026-08 aldi'); -- 11
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and created_by <> 'aaaaaa85-0000-0000-0000-000000000001'::uuid),
  0, 'created_by=verilen owner (aaaaaa85) - farkli created_by tasiyan satir yok'); -- 12
select ok(
  (select char_length(icerik) > 1000 from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v2.0-2026-08'),
  'v2.0 kvkk_aydinlatma icerigi > 1000 karakter (surec-bazli bolumler)'); -- 13
select ok(
  (select char_length(icerik) > 300 from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v2.0-2026-08'),
  'v2.0 health_data icerigi > 300 karakter'); -- 14
select ok(
  (select char_length(icerik) > 300 from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v2.0-2026-08'),
  'v2.0 photo icerigi > 300 karakter'); -- 15
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and surum='v2.0-2026-08' and icerik ilike '%Okul A85 Test%'),
  0, 'jenerik dil kaniti: org adi ("Okul A85 Test") v2.0 iceriklerin HICBIRINDE GECMIYOR'); -- 16
select is(
  (select icerik from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v2.0-2026-08') ilike '%m.6/3-c%',
  false, 'health_data v2.0 metninde m.6/3-c atfi YOK (kart cercevesi: bugun sadece acik riza)'); -- 17
select ok(
  (select icerik ilike '%m.6/3-(a)%' or icerik ilike '%m.6/3-a%' from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v2.0-2026-08'),
  'health_data v2.0 metninde m.6/3-a acik riza atfi VAR'); -- 18
select ok(
  (select icerik ilike '%gayri kabili rucu%' or icerik ilike '%gayri kabili rücu%' from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='health_data' and surum='v2.0-2026-08') = false,
  'health_data v2.0 metninde "gayri kabili rucu" YASAKLI ifadesi YOK (K6)'); -- 19

-- ════════════════════════════════════════════════════════════════════
-- C. Aktif sürüm artık v2.0 (en büyük yayinlandi_at) + eski v1.0 satırı
--    DEĞİŞTİRİLEMEZLİK gereği hâlâ duruyor (silinmedi).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select surum from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' order by yayinlandi_at desc, id desc limit 1),
  'v2.0-2026-08', 'aktif surum (en buyuk yayinlandi_at) artik v2.0-2026-08'); -- 20
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011' and consent_type='kvkk_aydinlatma' and surum='v1.0-2026-08'),
  1, 'eski v1.0-2026-08 satiri SILINMEDI (legal_texts degistirilemez)'); -- 21

-- ════════════════════════════════════════════════════════════════════
-- D. İdempotens: ikinci çağrı 0 satır ekler (aktif sürüm artık v1.0
--    DEĞİL, guard tetiklenmez).
-- ════════════════════════════════════════════════════════════════════
select is(
  public.upgrade_legal_texts_v2('85101010-1010-1010-1010-101010101011','aaaaaa85-0000-0000-0000-000000000001'),
  0, 'idempotens: ikinci cagri 0 satir ekler (aktif surum zaten v2.0)'); -- 22
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101011'$$,
  array[6], 'sigorta (D): ikinci cagri sonrasi org A85 hala 6 satir'); -- 23

-- ════════════════════════════════════════════════════════════════════
-- E. Karışık yol (org B85) — v1.0 + PANELDEN yayımlanmış farklı sürümlü
--    'photo' satırı (owner /settings/privacy'den kendi metnini yayımlamış
--    gibi) → upgrade çağrısı 'photo'yu ATLAR (negatif), diğer İKİ tipi
--    (kvkk_aydinlatma/health_data) yükseltir (K4 pozitif ikizi, AYNI org).
-- ════════════════════════════════════════════════════════════════════
select is(
  public.ensure_default_legal_texts('85101010-1010-1010-1010-101010101012','bbbbbb85-0000-0000-0000-000000000001'),
  3, 'on-kosul: org B85 e v1.0 varsayilanlari eklendi (3 satir)'); -- 24

-- Aynı gerekçe (yukarıdaki A85 bloğu) — v1.0 satırları geçmişe damgalanır,
-- panel satırı KASITLI OLARAK varsayılan `now()` ile (v1.0'dan SONRA,
-- gerçek "sonradan panelden yayımlandı" sırasını taklit eder).
update legal_texts set yayinlandi_at = now() - interval '1 hour'
 where organization_id = '85101010-1010-1010-1010-101010101012';

insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('85101010-1010-1010-1010-101010101012','photo','v1.5-panel-ozel','Panelden yayimlanmis, ozel bir fotograf rizasi metni.','bbbbbb85-0000-0000-0000-000000000001');

select is(
  public.upgrade_legal_texts_v2('85101010-1010-1010-1010-101010101012','bbbbbb85-0000-0000-0000-000000000001'),
  2, 'karisik yol: org B85 de SADECE 2 tip yukseltildi (photo atlandi)'); -- 25
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101012' and consent_type='photo' and surum='v2.0-2026-08'),
  0, 'NEGATIF: photo icin v2.0-2026-08 satiri DOGMADI (aktif surum v1.5-panel-ozel idi)'); -- 26
select ok(
  (select surum='v1.5-panel-ozel' and icerik='Panelden yayimlanmis, ozel bir fotograf rizasi metni.'
     from legal_texts where organization_id='85101010-1010-1010-1010-101010101012' and consent_type='photo' and surum='v1.5-panel-ozel'),
  'panel satirinin surum/icerik DEGISMEDI (K4 pozitif: satir-bazli esitlik)'); -- 27
select is(
  (select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101012' and consent_type in ('kvkk_aydinlatma','health_data') and surum='v2.0-2026-08'),
  2, 'K4 pozitif ikizi (AYNI org): kvkk_aydinlatma VE health_data GERCEKTEN v2.0 aldi'); -- 28
select results_eq(
  $$select count(*)::int from legal_texts where organization_id='85101010-1010-1010-1010-101010101012'$$,
  array[6], 'sigorta (E): org B85 toplam 6 satir (3 v1.0 + 1 panel + 2 v2.0)'); -- 29

-- ════════════════════════════════════════════════════════════════════
-- H. Yeni org kurulumu (G31 İŞ 2 — koordinatör kartı) — uçtan uca kanıt:
--    create_organization_with_setup taze org'u kurar. Taze org (owner C85,
--    henüz hiçbir legal_texts satırı YOK) → 3 tip de aktif-sürüm-NULL
--    guard'ından geçip DOĞRUDAN yükseltilmiş sürümleri alır — v1.0 satırı
--    HİÇ DOĞMAZ (ensure_default_legal_texts bu yolda hiç çağrılmadı).
--    G45 Faz 2 Görev 2: create_organization_with_setup artık
--    upgrade_legal_texts_v2 YERİNE upgrade_legal_texts_v3 çağırıyor
--    (20260904100000_g45_hukuki_metin_v3.sql Bölüm 3) — kvkk_aydinlatma ve
--    health_data DOĞRUDAN v3.0-2026-09 alır, photo E14 dalıyla (metin
--    DEĞİŞMEDİ) hâlâ v2.0-2026-08 alır.
--    G96 Koşu E: create_organization_with_setup artık upgrade_legal_texts_v3
--    YERİNE upgrade_legal_texts_v4 çağırıyor (20260928100000_g96_hukuki_
--    metin_v4.sql Bölüm 3) — kvkk_aydinlatma DOĞRUDAN v4.0-2026-09 alır
--    (Yardım Merkezi + Gemma geçişi), health_data v3.0-2026-09'da KALIR
--    (metin DEĞİŞMEDİ), photo E14 dalıyla hâlâ v2.0-2026-08 alır. Aşağıdaki
--    iki assert bu kaymayı ölçer; `upgrade_legal_texts_v2`'yi DOĞRUDAN
--    çağıran A-G bölümleri ETKİLENMEDİ (o fonksiyon düşürülmedi, davranışı
--    DEĞİŞMEDİ).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"cccccc85-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table g31_yeni_org as
select public.create_organization_with_setup('{"name":"G31 Test Okulu","city":"Ankara"}'::jsonb) as r;

reset role;

select results_eq(
  $$select count(*)::int from legal_texts where organization_id=(select (r->>'organization_id')::uuid from g31_yeni_org)$$,
  array[3], 'H: taze org (C85) toplam 3 legal_texts satiri (v1.0 UGRAMADAN)'); -- 34
-- G96 Koşu E: create_organization_with_setup artık v4 çağırıyor — eskiden
-- kvkk_aydinlatma'nin (taze org'daki TEK ve dolayisiyla aktif) surumu
-- v3.0-2026-09 bekleniyordu; artik v4.0-2026-09'dur (Yardim Merkezi + Gemma
-- gecisi). photo hala SADECE v2.0-2026-08 etiketini tasir (satır sayısı 1,
-- E14, degismedi).
select ok(
  (select count(*)::int from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g31_yeni_org)
       and surum = 'v2.0-2026-08') = 1
  and
  (select surum from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g31_yeni_org)
       and consent_type = 'kvkk_aydinlatma') = 'v4.0-2026-09',
  'H POZITIF: taze org da SADECE photo v2.0-2026-08 aldi, kvkk_aydinlatma dogrudan v4.0-2026-09 aldi'); -- 35
select is(
  (select count(*)::int from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g31_yeni_org)
       and surum = 'v1.0-2026-08'),
  0, 'H NEGATIF: v1.0-2026-08 satiri HIC DOGMADI (ensure_default_legal_texts bu yolda cagrilmadi)'); -- 36
select is(
  (select count(*)::int from legal_texts
     where organization_id=(select (r->>'organization_id')::uuid from g31_yeni_org)
       and created_by <> 'cccccc85-0000-0000-0000-000000000001'::uuid),
  0, 'H: created_by=kurucu owner (cccccc85) - farkli created_by tasiyan satir yok'); -- 37

select * from finish();
rollback;
