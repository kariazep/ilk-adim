-- G45 Faz 3 Görev 3 — özel eğitim bayrağının rıza kapısı (K-G45-13). Dosyayı açan
-- Görev 2'nin iddiaları (get_guardian_documents'ın not_metni alanı, K-G45-12)
-- işlevle birlikte Y4-10'da kalktı (aşağıdaki Y4-10 notu).
--
-- Görev 2'nin taban migration'ı: 20260905100000_g45_veli_duzeltme_notu.sql (taban aldığı
-- 20260903200000_g45_faz1_final_duzeltmeler.sql'in EN GÜNCEL tanımı —
-- grep doğrulaması ve `diff` kanıtı gorev-2-report.md'de).
--
-- Kontrolör düzeltmesi (bu dosyanın açılış planı): brief taslağı
-- "select plan(6);" diyordu — YANLIŞ. İlk üç assert bu göreve ait (aşağıda);
-- assert 4-6 Görev 3'ün KAPSAMINDA ve bu görevde henüz YAZILMADI. Kırmızı
-- testle commit atmamak için bu dosya `select plan(3);` ile açılır — Görev 3
-- kendi üç assert'ini ekleyip plan(3) → plan(10)'a çıkaracaktır (mevcut
-- 1-3 numaraları KAYDIRILMAZ, 101_g45_uyum.sql'in kendi ilkesiyle AYNI).
--
-- Fikstür 101_g45_uyum.sql'in kalıbını izler (iskelet: 34_child_documents.sql)
-- ama TAMAMEN YALITILMIŞ yeni bir org kurar (id öneki '103...') — bu dosyanın
-- hiçbir assert'i başka bir test dosyasının fikstürüne bağımlı DEĞİLDİR.
--
-- Görev 3 KONTROLÖR DÜZELTMESİ (görev üstündeki orkestra notu — brief'in
-- "plan(6) → plan(10), assert 7-10" talimatı YANLIŞ sayıldı): Görev 2 bu
-- dosyayı `plan(3)` ile açtı (yukarıdaki not), bu yüzden Görev 3 `plan(3)` →
-- `plan(7)`'ye çıkarır ve YENİ asserler 4-7 numaralarını taşır — mevcut 1-3
-- numaraları (yukarıdaki not'un kendi ilkesiyle AYNI) KAYDIRILMAZ.
--
-- Düzeltme turu 2 (kontrolör kararı — Critical #1 + Important #2 bulguları):
-- rıza kapısı YAZMAYA değil GEÇİŞE bağlandı + CREATE dalına AYRI bir kapı
-- eklendi (bkz. 20260905110000_g45_ozel_egitim_riza_kapisi.sql başlığı).
-- `plan(7)` → `plan(10)`'a çıkar, YENİ asserler 8-10 eklenir — mevcut 1-7
-- numaraları (dosyanın kendi ilkesiyle AYNI) KAYDIRILMAZ. Assert 6'nın
-- fikstürü de bu turda güçlendirildi (Minor #3 — aşağıda kendi yorumunda).
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): get_guardian_documents
-- düştü → (1)-(3) ve yalnız onların fikstürü (veli hesabı, Çocuk1, velisi ve
-- asi-karti belgesi) kalktı: plan(10) → plan(7). Yukarıdaki notlar tarihçedir;
-- numaralar yeniden yazılmaz.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa103-0000-0000-0000-000000000001','authenticated','authenticated','owner-a103@test.local', now());

insert into organizations (id, name, slug) values
  ('10310103-0000-0000-0000-000000000001','Okul A103','okul-a103-test');

insert into organization_members (organization_id, user_id, role) values
  ('10310103-0000-0000-0000-000000000001','aaaaa103-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('10310203-0000-0000-0000-000000000001','10310103-0000-0000-0000-000000000001','Sinif103','2026-2027');

-- ════════════════════════════════════════════════════════════════════
-- Görev 3 (K-G45-13) — özel eğitim işareti sağlık verisi rızasına bağlı.
-- Üç YALITILMIŞ çocuk, her biri TEK bir davranışı ölçer (101_g45_uyum.sql'in
-- "her assert kendi kurgusunu getirir" üslubu): Çocuk2 (rıza VAR), Çocuk3
-- (rıza YOK), Çocuk4 (special_education zaten true, hiçbir rıza YOK —
-- anahtar-yokluğu muafiyetinin rızadan TAMAMEN bağımsız çalıştığını kanıtlar).
--
-- Fikstür INSERT'leri (özellikle `consents`: "Yazma policy'si YOK: tek
-- yazma yolu set_consent SECURITY DEFINER RPC'si", 20260804110000_
-- consents.sql) RLS'siz bir rol GEREKTİRİR, dosya başındaki AYNI ilke
-- (fikstür kurulumu hep `reset role`/varsayılan rolle yapılır).
reset role;
insert into children (id, organization_id, class_id, first_name, last_name, birth_date,
                      enrollment_date, special_education) values
  ('10310303-0000-0000-0000-000000000002','10310103-0000-0000-0000-000000000001',
   '10310203-0000-0000-0000-000000000001','Cocuk103','Iki','2023-03-03', current_date, false),
  ('10310303-0000-0000-0000-000000000003','10310103-0000-0000-0000-000000000001',
   '10310203-0000-0000-0000-000000000001','Cocuk103','Uc','2023-04-04', current_date, false),
  ('10310303-0000-0000-0000-000000000004','10310103-0000-0000-0000-000000000001',
   '10310203-0000-0000-0000-000000000001','Cocuk103','Dort','2023-05-05', current_date, true);

insert into guardians (id, organization_id, full_name, phone) values
  ('10310403-0000-0000-0000-000000000002','10310103-0000-0000-0000-000000000001','Veli103 Iki','05551030002'),
  ('10310403-0000-0000-0000-000000000003','10310103-0000-0000-0000-000000000001','Veli103 Uc','05551030003'),
  ('10310403-0000-0000-0000-000000000004','10310103-0000-0000-0000-000000000001','Veli103 Dort','05551030004');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary,
                             is_legal_representative) values
  ('10310103-0000-0000-0000-000000000001','10310303-0000-0000-0000-000000000002',
   '10310403-0000-0000-0000-000000000002','anne',true,true),
  ('10310103-0000-0000-0000-000000000001','10310303-0000-0000-0000-000000000003',
   '10310403-0000-0000-0000-000000000003','anne',true,true),
  ('10310103-0000-0000-0000-000000000001','10310303-0000-0000-0000-000000000004',
   '10310403-0000-0000-0000-000000000004','anne',true,true);

-- Çocuk2 İÇİN health_data rızası AÇIK (assert 4'ün ön koşulu).
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version,
                      granted, granted_by, channel) values
  ('10310103-0000-0000-0000-000000000001','child','10310303-0000-0000-0000-000000000002',
   'health_data','v1.0-test',true,'aaaaa103-0000-0000-0000-000000000001','panel');

-- upsert_child_with_guardians YALNIZ owner/admin'e açık ('child.create') —
-- 101_g45_uyum.sql:370'in "reset role" kalıbı AYNEN: DEFINER fonksiyon
-- kendi auth.uid()/current_role kontrolünü YAPAR, `reset role` yalnız
-- aşağıdaki `select is(...)` doğrulamalarının RLS'siz okuma yapabilmesi
-- içindir.
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';

-- (4) RIZA VARKEN: special_education:true yazılabilir.
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10310103-0000-0000-0000-000000000001',
  'child_id','10310303-0000-0000-0000-000000000002',
  'child', jsonb_build_object(
    'first_name','Cocuk103','last_name','Iki','birth_date','2023-03-03',
    'class_id','10310203-0000-0000-0000-000000000001','status','active',
    'special_education', true),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','Veli103 Iki','phone','05551030002','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

reset role;
select is(
  (select special_education from children where id = '10310303-0000-0000-0000-000000000002'),
  true,
  'K-G45-13: sağlık verisi rızası OLAN çocukta special_education:true yazılabilir'); -- 4

-- (5) RIZA YOKKEN: special_education:true → riza_yok (403 eşleniği,
-- saglik_rpc.sql'in riza kapısıyla AYNI fail-closed desen).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','10310103-0000-0000-0000-000000000001',
    'child_id','10310303-0000-0000-0000-000000000003',
    'child', jsonb_build_object(
      'first_name','Cocuk103','last_name','Uc','birth_date','2023-04-04',
      'class_id','10310203-0000-0000-0000-000000000001','status','active',
      'special_education', true),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name','Veli103 Uc','phone','05551030003','relation','anne',
      'is_primary',true,'is_legal_representative',true))))$$,
  'P0001', 'riza_yok',
  'K-G45-13: sağlık verisi rızası OLMAYAN çocukta special_education:true riza_yok ile reddedilir'); -- 5

-- Minor #3 düzeltmesi (kontrolör bulgusu) — assert 6'nın ARRANGE adımı:
-- Çocuk3 burada RAW SQL ile true'ya alınır (RPC BAYPAS edilir — bu dosyanın
-- kendi Çocuk4 kurulumuyla, 101_g45_uyum.sql'in fikstür INSERT'leriyle AYNI
-- "doğrudan tabloya yaz" deseni). Bu adım assert 5'TEN SONRA çalışır — assert
-- 5 Çocuk3'ü HÂLÂ false İKEN ölçtüğünden (üstteki throws_ok istisna fırlatıp
-- HİÇBİR satır yazmadan iptal olur) etkilenmez, gerçek senaryosunu (false→true,
-- rıza yok, geçiş kapısı ENGELLER) ölçmeye devam eder. Bu adım OLMASAYDI
-- assert 6 hâlâ false olan bir satıra false yazardı — no-op, yalnız "istisna
-- fırlatılmadı"nı ölçen zayıf bir assert (kontrolör bulgusu).
reset role;
update children set special_education = true
where id = '10310303-0000-0000-0000-000000000003';

-- (6) RIZA YOKKEN: special_education:false yazılabilir — kapı YALNIZ
-- `true` için (geri alma her zaman serbest kalmalı). Çocuk3 yukarıdaki
-- ARRANGE adımıyla true'ya alındı — bu çağrı GERÇEK bir true→false GERİ
-- ALMA'dır (no-op DEĞİL, aşağıdaki assert DB'de değerin GERÇEKTEN false'a
-- döndüğünü doğrular).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10310103-0000-0000-0000-000000000001',
  'child_id','10310303-0000-0000-0000-000000000003',
  'child', jsonb_build_object(
    'first_name','Cocuk103','last_name','Uc','birth_date','2023-04-04',
    'class_id','10310203-0000-0000-0000-000000000001','status','active',
    'special_education', false),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','Veli103 Uc','phone','05551030003','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

reset role;
select is(
  (select special_education from children where id = '10310303-0000-0000-0000-000000000003'),
  false,
  'K-G45-13: sağlık verisi rızası OLMAYAN çocukta special_education:false yazılabilir (gerçek true→false geri alma, kapı yalnız true için)'); -- 6

-- (7) FAZ 1 REGRESYON KAPISI (C1'in ASIL kilidi — bu görevin EN ÖNEMLİ
-- assert'i): anahtar HİÇ gönderilmediğinde mevcut değer KORUNUR. Çocuk4
-- special_education=true İLE kuruldu (yukarıda) ve hiçbir consents satırı
-- YOK — bu assert'in yeşil olması RIZA KAPISINA DEĞİL, "anahtar yoksa KORU"
-- dalına bağlı olduğunu KANITLAR (rıza olsaydı da olmasaydı da SONUÇ AYNI
-- olmalı, çünkü anahtar hiç gönderilmiyor).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10310103-0000-0000-0000-000000000001',
  'child_id','10310303-0000-0000-0000-000000000004',
  'child', jsonb_build_object(
    'first_name','Cocuk103','last_name','Dort','birth_date','2023-05-05',
    'class_id','10310203-0000-0000-0000-000000000001','status','active'),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','Veli103 Dort','phone','05551030004','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

reset role;
select is(
  (select special_education from children where id = '10310303-0000-0000-0000-000000000004'),
  true,
  'Faz 1 regresyon kapısı: special_education anahtarı hiç gönderilmeyince mevcut true bayrağı KORUNUR (rızadan bağımsız)'); -- 7

-- ════════════════════════════════════════════════════════════════════
-- Düzeltme turu 2 (kontrolör kararı — Critical #1 + Important #2)
-- ════════════════════════════════════════════════════════════════════

-- (8) CRITICAL #1 DÜZELTMESİ — CREATE DALI KAPISI: child_id GÖNDERİLMEDEN
-- (CREATE) special_education:true → riza_yok, RIZADAN BAĞIMSIZ KOŞULSUZ
-- reddedilir (yeni bir children.id'ye bağlı consents satırı bu
-- transaction'dan ÖNCE var OLAMAZ — kapı bir `exists` sorgusuna bile
-- ihtiyaç duymaz, migration başlığındaki "KAPININ TAM TANIMI" ile AYNI).
-- Bu, düzeltme turu 1'in kapattığı deliğin AYNISI: eskiden bu tek çağrı
-- hiçbir rıza olmadan KVKK m.6 kapsamındaki işareti KAYDEDERDİ.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','10310103-0000-0000-0000-000000000001',
    'child_id', null,
    'child', jsonb_build_object(
      'first_name','Cocuk103','last_name','Alti','birth_date','2023-07-07',
      'class_id','10310203-0000-0000-0000-000000000001','status','active',
      'special_education', true),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name','Veli103 Alti','phone','05551030006','relation','anne',
      'is_primary',true,'is_legal_representative',true))))$$,
  'P0001', 'riza_yok',
  'Critical #1: CREATE + special_education:true KOŞULSUZ riza_yok ile reddedilir (rıza var olamaz)'); -- 8

-- (9) IMPORTANT #2 DÜZELTMESİ — KİLİTLENME YOK: Çocuk4 (yukarıdan, HÂLÂ
-- true, hiçbir consents satırı YOK) için anahtar bu kez AÇIKÇA `true`
-- gönderiliyor (anahtar-yokluğu muafiyeti DEĞİL — assert 7'den FARKLI bir
-- dal: burada `v_child ? 'special_education'` TRUE). true→true bir GEÇİŞ
-- SAYILMAZ, rıza ARANMAZ. Bu, enroll_application'ın rızasız taşıdığı
-- (20260903180000:613-621) bir çocuğun kaydının — istemci anahtarı HER
-- ZAMAN gönderdiğinden — HERHANGİ bir alan düzenlemesinde artık
-- KİLİTLENMEDİĞİNİ kanıtlar (eskiden bu çağrı riza_yok ile REDDEDİLİRDİ).
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10310103-0000-0000-0000-000000000001',
  'child_id','10310303-0000-0000-0000-000000000004',
  'child', jsonb_build_object(
    'first_name','Cocuk103','last_name','Dort','birth_date','2023-05-05',
    'class_id','10310203-0000-0000-0000-000000000001','status','active',
    'special_education', true),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','Veli103 Dort','phone','05551030004','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

reset role;
select is(
  (select special_education from children where id = '10310303-0000-0000-0000-000000000004'),
  true,
  'Important #2: mevcut değer ZATEN true iken rıza YOKKEN true göndermek BAŞARILI olur (kilitlenme yok)'); -- 9

-- (10) GEÇİŞ KAPISI — BAĞIMSIZ İKİNCİ KİLİT (101_g45_uyum.sql'in "ikinci ve
-- daha güçlü bir kilit" felsefesiyle AYNI): TAZE bir çocuk (Çocuk5), mevcut
-- değeri false, hiçbir consents satırı YOK, anahtar AÇIKÇA true gönderiliyor
-- → riza_yok. Assert 5'ten (Çocuk3, AYNI kuralı ölçer) BAĞIMSIZ bir
-- fikstürle geçiş kapısının false→true dalını AYRICA kilitler.
reset role;
insert into children (id, organization_id, class_id, first_name, last_name, birth_date,
                      enrollment_date, special_education) values
  ('10310303-0000-0000-0000-000000000005','10310103-0000-0000-0000-000000000001',
   '10310203-0000-0000-0000-000000000001','Cocuk103','Bes','2023-06-06', current_date, false);

insert into guardians (id, organization_id, full_name, phone) values
  ('10310403-0000-0000-0000-000000000005','10310103-0000-0000-0000-000000000001','Veli103 Bes','05551030005');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary,
                             is_legal_representative) values
  ('10310103-0000-0000-0000-000000000001','10310303-0000-0000-0000-000000000005',
   '10310403-0000-0000-0000-000000000005','anne',true,true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa103-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','10310103-0000-0000-0000-000000000001',
    'child_id','10310303-0000-0000-0000-000000000005',
    'child', jsonb_build_object(
      'first_name','Cocuk103','last_name','Bes','birth_date','2023-06-06',
      'class_id','10310203-0000-0000-0000-000000000001','status','active',
      'special_education', true),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name','Veli103 Bes','phone','05551030005','relation','anne',
      'is_primary',true,'is_legal_representative',true))))$$,
  'P0001', 'riza_yok',
  'Geçiş kapısı (bağımsız kilit): mevcut false, rıza YOK, true göndermek riza_yok ile reddedilir'); -- 10

select * from finish();
rollback;
