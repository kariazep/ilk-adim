-- G26 Bölüm 4 Görev 7 (M1 — R9, ana madde) — DÖRTLÜ NORMATİF BEKÇİ
-- (Y4-10'dan beri ÜÇLÜ).
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): dördüncü yazma yolu
-- `set_own_consent` (veli) düştü. Yalnız onu sınayan 7 iddia (4, 14, 15, 25,
-- 29, 30, 32) ile veli hesabı, c2 çocuğu, velisi ve bağı kalktı: plan(43) →
-- plan(36). Ortak değişmezler (18-23) ve istisnalar (35, 37, 39) kalan üç yolu
-- ölçmeye devam eder; beklenen sayılar birer azaldı. Aşağıdaki "dört" anlatımı
-- dosyanın gerekçe tarihçesidir; numaralar yeniden yazılmaz.
--
-- GEREKÇE: `consents`'e yazan DÖRT yol vardı (`set_consent`, `upsert_child_
-- with_guardians`, `enroll_application` ve Y4-10'da düşen `set_own_consent`);
-- her yol "aktif sürüm + IP + tek-açık-satır" bloğunun ELLE SENKRON kopyasını taşır
-- (20260819110000_g26_riza_rpc.sql + 20260819120000_g26_basvuru_riza.sql +
-- 20260819130000_g26_veli_riza.sql — üçü de birbirini "ELLE SENKRON
-- İKİLİ/ÜÇLÜ/DÖRTLÜ" diye anar). Bugüne kadar HER kopyanın kendi dosyasında,
-- KENDİ fikstürüyle, FARKLI bir alan kümesine bakan bir assert'i vardı
-- (22_consents.sql'in "dogan satirin sekli" iddiası `ip`'ye BAKMIYORDU [M3'te düzeltildi], 18_kura_
-- islem.sql veli zincirsiz, veli_portali kura zincirsiz) — dördünün AYNI
-- şekli ürettiğini söyleyen TEK bir invariant YOKTU.
--
-- Bu dosya o bekçidir: TEK fikstür, ÜÇ yol. "Ortak yardımcı yok" ruling'i
-- (Görev 2 kararı — set_consent RPC'si çağrılmaz, mantık her yolda INLINE
-- yazılır, gerekçeler o migration'ların başlığında) REVİZE EDİLMEZ; bu
-- dosya yalnız üçünün ÜRETTİĞİ SATIRIN AYNI ŞEKİLDE olduğunu DOĞRULAR.
--
-- ⚠ ÜÇ İKİZDEN BİRİ DEĞİŞİRSE İKİSİ DE DEĞİŞMELİDİR; BU DOSYA O DEĞİŞMEZİN
-- TEK NORMATİF KANITIDIR.
--
-- Dosya kararı (rapora taşınır): mevcut hiçbir dosyada dördü birden yok —
-- `22_consents.sql` kura zincirsiz, `18_kura_islem.sql` veli zincirsiz,
-- veli_portali kura zincirsiz. `22_consents.sql`'e kura fikstürü graft etmek
-- o dosyanın 103 assert'ini riske atardı — bu yüzden YENİ dosya.
--
-- ⚠ `Files` sayısı 70 → 71 OLUR (Görev 1-6 kartları "Files=70 sabit" diyordu;
-- Görev 7 kartı bunu değiştirmeye AÇIKÇA YETKİLİ tek görevdir).
--
-- UUID öneki (dosya no 71): kullanıcılar aaaaaa71…/cccccc71…; org
-- A71 71101010-…-101011 (owner), org B71 …101012 (çapraz-kiracı, tek
-- owner — yalnız izolasyon sigortası hedefi, hiçbir RPC B71'e karşı
-- ÇAĞRILMAZ).
--
-- Fikstür — TEK `legal_texts` satırı (photo, v71-aktif): üç yol da AYNI
-- aktif sürümü okumalı. Çocuklar: her yol için AYRI çocuk
-- (`consents_tek_acik_uq` çakışmasın) — `set_consent` için ÖNCEDEN açılmış
-- çocuk (c1); `upsert_child_with_guardians`/
-- `enroll_application` KENDİ çocuklarını RPC İÇİNDE yaratır (isimden
-- yakalanır — id RPC dönüşünden gelir).
--
-- Koşu sırası — üçü de `photo` tipi, AYNI GUC (`x-forwarded-for`) ile:
--   1. set_consent          — owner rolünde (c1)
--   2. upsert_child_with_guardians — owner rolünde (CREATE dalı, kendi çocuğu)
--   3. enroll_application   — owner rolünde (kura zinciri, kendi çocuğu)
--
-- `lives_ok` HER üç yol için de mutasyonu KENDİSİ çalıştırır (dinamik SQL
-- metni bir `insert into t_dortlu/t_dortlu_child values (...)` ifadesidir —
-- RPC'nin gerçek yan etkisi GERÇEKLEŞİR, `lives_ok` yalnız istisna
-- FIRLAMADIĞINI kanıtlar) — bu hem "consents_tek_acik_uq ihlal YOK" kanıtı
-- (üç `lives_ok`, kart §M1) hem id yakalama TEK adımda birleşir; RPC'yi
-- İKİNCİ KEZ çağırmak (özellikle upsert/enroll — HER çağrıda YENİ bir çocuk
-- yaratırlar) GÜVENSİZ olurdu, bu yüzden çift-çağrı YAPILMADI.
--
-- K4 (BAĞLAYICI) — pozitif eş: kendi bölümünde (K4 pozitif eş) `legal_
-- texts`'i OLMAYAN bir tür (`health_data`) için DÖRDÜNCÜ bir yazma yapılır;
-- `text_version` bekçisinin GERÇEKTEN sürüme duyarlı olduğunu (hardcode/
-- tesadüfi eşitlik DEĞİL) kanıtlar.

begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa71-0000-0000-0000-000000000001','authenticated','authenticated','owner-a71@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc71-0000-0000-0000-000000000001','authenticated','authenticated','owner-b71@test.local', now());

insert into organizations (id, name, slug) values
  ('71101010-1010-1010-1010-101010101011','Okul A71','okul-a71-test'),
  ('71101010-1010-1010-1010-101010101012','Okul B71','okul-b71-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('71101010-1010-1010-1010-101010101011','aaaaaa71-0000-0000-0000-000000000001','owner','active'),
  ('71101010-1010-1010-1010-101010101012','cccccc71-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('71601000-0000-0000-0000-000000000001','71101010-1010-1010-1010-101010101011','Papatya71','2071-2072');

-- TEK legal_texts satırı (photo) — üç yol da AYNI aktif sürümü okumalı.
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('71101010-1010-1010-1010-101010101011','photo','v71-aktif','R9 dortlu bekci fikstur icerigi.','aaaaaa71-0000-0000-0000-000000000001');

-- c1 (set_consent hedefi) — ÖNCEDEN açılmış çocuk.
insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('71401000-0000-0000-0000-000000000001','71101010-1010-1010-1010-101010101011','Cocuk71','SetConsent','2023-01-01');

-- Kura zinciri (`enroll_application` hedefi) — applications + lotteries
-- (status='approved') + lottery_results (outcome='placed'). consent_channel
-- BİLEREK 'paper' (BELGELİ İSTİSNA'nın kanıtı), consent_at BİLEREK SABİT bir
-- damga (transaction'ın `now()`'ından KESİN farklı — belirlenirlik).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, gender,
  guardian_name, guardian_phone, guardian_email, status,
  consent_kvkk_aydinlatma, consent_photo, consent_health_data, consent_channel, consent_at
) values (
  '71701000-0000-0000-0000-000000000001','71101010-1010-1010-1010-101010101011','2071-2072',
  'Cocuk71Enroll','Basvuru','2023-04-04','unspecified',
  'Veli Basvuru71','05557100003', null, 'placed',
  false, true, false, 'paper', '2025-03-10 08:45:00+03'
);
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('71801000-0000-0000-0000-000000000001','71101010-1010-1010-1010-101010101011','2071-2072','R9 Dortlu Kura',5,'approved','aaaaaa71-0000-0000-0000-000000000001');
-- G41 Görev 2 (20260829110000): lottery_results üç yeni NOT NULL kolon aldı
-- (age_group_key/candidate_no/placement_kind) — v1 backfill sabitleriyle
-- (age_group_key='v1', candidate_no=rank, placement_kind='kura') dolduruldu;
-- bu dosyanın kendi davranışı DEĞİŞMEDİ.
insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('71101010-1010-1010-1010-101010101011','71801000-0000-0000-0000-000000000001','71701000-0000-0000-0000-000000000001','placed',1,'v1',1,'kura');

-- ════════════════════════════════════════════════════════════════════
-- Sanity — üç RPC'nin üçü de var mı.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','set_consent',
  array['uuid','text','uuid','text','boolean'], 'set_consent fonksiyonu var (5 parametre)');                                 -- 1
select has_function('public','upsert_child_with_guardians',
  array['jsonb'], 'upsert_child_with_guardians fonksiyonu var');                                                              -- 2
select has_function('public','enroll_application',
  array['jsonb'], 'enroll_application fonksiyonu var');                                                                       -- 3

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA, hiçbir RPC çağrılmadan ÖNCE.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101011'),
  0, 'sigorta#0: fikstur sonrasi, RPC cagrisi ONCESI org A71 consents satir sayisi 0');                                       -- 5
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101012'),
  0, 'sigorta#0: org B71 consents satir sayisi 0 (cagri ONCESI de SONRA da hep 0 olmali)');                                   -- 6
select is(
  (select count(*)::int from legal_texts where organization_id='71101010-1010-1010-1010-101010101011' and consent_type='photo'),
  1, 'fikstur sanity: org A71 icin photo turunde TEK legal_texts satiri var (ucunun okuyacagi TEK aktif surum)');             -- 7

-- ════════════════════════════════════════════════════════════════════
-- Koşu — üçü de `photo`, AYNI GUC.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa71-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('request.headers','{"x-forwarded-for":"203.0.113.71"}', true);

-- Yolların id'lerini (consent satırları) ve iki RPC-içi-yaratılan çocuğun id'sini
-- toplayan geçici tablolar. ⚠ BURADA, `authenticated` rolüne GEÇTİKTEN
-- SONRA yaratılır (rol geçişinden ÖNCE yaratılsaydı sahibi DEFAULT/superuser
-- rolü olurdu — `lives_ok`'un dinamik `EXECUTE`'u SECURITY INVOKER
-- çalıştığından çağıran rolün [authenticated] KENDİ yarattığı geçici
-- tabloya yazması gerekir, aksi hâlde "permission denied" — bu bekçinin
-- ilk taslağında ampirik olarak BULUNDU VE DÜZELTİLDİ, rapora not düşülür).
create temporary table t_dortlu (yol text primary key, id uuid);
create temporary table t_dortlu_child (yol text primary key, child_id uuid);

-- ── 1/3 — set_consent (owner, c1) ──────────────────────────────────────
select lives_ok(
  $$insert into t_dortlu values ('set_consent', (select public.set_consent(
    '71101010-1010-1010-1010-101010101011','child','71401000-0000-0000-0000-000000000001','photo', true)))$$,
  'R9 lives_ok 1/3: set_consent consents_tek_acik_uq ihlali OLMADAN aciyor');                                                 -- 8
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101011'),
  1, 'sigorta: 1/3 sonrasi org A71 consents satir sayisi 1');                                                                 -- 9

-- ── 2/3 — upsert_child_with_guardians (owner, CREATE dalı, KENDİ çocuğu) ──
select lives_ok(
  $$insert into t_dortlu_child values ('upsert', (select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','71101010-1010-1010-1010-101010101011',
    'child', jsonb_build_object(
      'first_name','Cocuk71Upsert','last_name','Guardian','birth_date','2023-03-03',
      'status','active','photo_consent',true
    ),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name','Veli71Upsert','phone','05557100002','relation','anne',
      'is_primary',true,'is_legal_representative',true
    ))
  ))))$$,
  'R9 lives_ok 2/3: upsert_child_with_guardians (CREATE dali) consents_tek_acik_uq ihlali OLMADAN aciyor');                   -- 10
insert into t_dortlu values ('upsert', (
  select c.id from consents c
  where c.organization_id = '71101010-1010-1010-1010-101010101011'
    and c.subject_type = 'child' and c.consent_type = 'photo'
    and c.granted = true and c.revoked_at is null
    and c.subject_id = (select child_id from t_dortlu_child where yol = 'upsert')
));
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101011'),
  2, 'sigorta: 2/3 sonrasi org A71 consents satir sayisi 2');                                                                 -- 11

-- ── 3/3 — enroll_application (owner, kura zinciri, KENDİ çocuğu) ────────
select lives_ok(
  $$insert into t_dortlu_child values ('enroll', (select public.enroll_application(jsonb_build_object(
    'organization_id','71101010-1010-1010-1010-101010101011',
    'application_id','71701000-0000-0000-0000-000000000001',
    'class_id','71601000-0000-0000-0000-000000000001'
  ))))$$,
  'R9 lives_ok 3/3: enroll_application consents_tek_acik_uq ihlali OLMADAN aciyor');                                          -- 12
insert into t_dortlu values ('enroll', (
  select c.id from consents c
  where c.organization_id = '71101010-1010-1010-1010-101010101011'
    and c.subject_type = 'child' and c.consent_type = 'photo'
    and c.granted = true and c.revoked_at is null
    and c.subject_id = (select child_id from t_dortlu_child where yol = 'enroll')
));
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101011'),
  3, 'sigorta: 3/3 sonrasi org A71 consents satir sayisi 3');                                                                 -- 13

-- ════════════════════════════════════════════════════════════════════
-- K4 pozitif eş (BAĞLAYICI) — legal_texts YOKKEN (health_data) açılan
-- DÖRDÜNCÜ bir satır: text_version bekçisinin GERÇEKTEN sürüme duyarlı
-- olduğunu (hardcode/tesadüf DEĞİL) kanıtlar. c1'e health_data açmak
-- consents_tek_acik_uq'yu İHLAL ETMEZ (farklı consent_type).
-- ════════════════════════════════════════════════════════════════════
select lives_ok(
  $$insert into t_dortlu values ('k4_health_fallback', (select public.set_consent(
    '71101010-1010-1010-1010-101010101011','child','71401000-0000-0000-0000-000000000001','health_data', true)))$$,
  'K4 pozitif es: legal_texts YOKKEN (health_data) DORDUNCU satir hata firlatmadan aciyor');                                  -- 16
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101011'),
  4, 'sigorta: K4 pozitif es sonrasi org A71 consents satir sayisi 4');                                                       -- 17

-- ════════════════════════════════════════════════════════════════════
-- ORTAK DEĞİŞMEZLER — üç satırda da AYNI (değer + eşitlik TEK assert'te
-- pinlenir: `count(*) filter (where alan=beklenen)` üç satırın TAMAMINI
-- kapsıyorsa üçü de o değeri taşıyor demektir).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select (count(*) filter (where organization_id = '71101010-1010-1010-1010-101010101011'))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de organization_id = org A71');                                                                  -- 18
select is(
  (select (count(*) filter (where subject_type = 'child'))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de subject_type = child');                                                                       -- 19
select is(
  (select (count(*) filter (where consent_type = 'photo'))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de consent_type = photo');                                                                       -- 20
select is(
  (select (count(*) filter (where granted = true))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de granted = true');                                                                             -- 21
select is(
  (select (count(*) filter (where revoked_at is null))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de revoked_at NULL (hicbiri geri cekilmemis)');                                                  -- 22
select is(
  (select (count(*) filter (where text_version = 'v71-aktif'))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'ORTAK: uc yolun UCUNDE de text_version = v71-aktif (AYNI legal_texts satirindan okunur)');                              -- 23

-- ── consents_tek_acik_uq ihlal YOK — her çocuk için TAM 1 açık satır ────
select is(
  (select count(*)::int from consents where subject_id='71401000-0000-0000-0000-000000000001' and consent_type='photo' and granted=true and revoked_at is null),
  1, 'tek-acik: c1 (set_consent hedefi) icin TAM 1 acik photo satiri var');                                                   -- 24
select is(
  (select count(*)::int from consents where subject_id=(select child_id from t_dortlu_child where yol='upsert') and consent_type='photo' and granted=true and revoked_at is null),
  1, 'tek-acik: upsert cocugu icin TAM 1 acik photo satiri var');                                                             -- 26
select is(
  (select count(*)::int from consents where subject_id=(select child_id from t_dortlu_child where yol='enroll') and consent_type='photo' and granted=true and revoked_at is null),
  1, 'tek-acik: enroll cocugu icin TAM 1 acik photo satiri var');                                                             -- 27

-- ── granted_by — çağıranın auth.uid()'i (üç yol da OWNER tarafından çağrıldı). ──
select is(
  (select (count(*) filter (where granted_by = 'aaaaaa71-0000-0000-0000-000000000001'::uuid))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert','enroll'))),
  3, 'granted_by: personel-cagirdigi UC yolun (set_consent/upsert/enroll) UCUNDE de granted_by = owner auth.uid()');          -- 28

-- ── children.photo_consent senkron kopya — üç çocuğun ÜÇÜNDE de true ──
select is(
  (select photo_consent from children where id='71401000-0000-0000-0000-000000000001'),
  true, 'senkron: c1.photo_consent = true');                                                                                  -- 31
select is(
  (select photo_consent from children where id=(select child_id from t_dortlu_child where yol='upsert')),
  true, 'senkron: upsert cocugunun photo_consent = true');                                                                    -- 33
select is(
  (select photo_consent from children where id=(select child_id from t_dortlu_child where yol='enroll')),
  true, 'senkron: enroll cocugunun photo_consent = true');                                                                    -- 34

-- ════════════════════════════════════════════════════════════════════
-- BELGELİ İSTİSNALAR — üç alan, YALNIZ enroll_application yolunda FARKLI.
-- "2 yol" grubu = set_consent + upsert (enroll HARİÇ). Assert'ler POZİTİF yazılır ("olmalı"), "farklı
-- olabilir" diye geçiştirilmez — biri enroll'ü panel/GUC-ip/now() yazar
-- hâle getirirse bu bekçi KIRILMALI.
-- ════════════════════════════════════════════════════════════════════

-- ── ip: 2 yol = GUC'un ilk değeri; enroll = null (formu personel doldurur) ──
select is(
  (select (count(*) filter (where ip = '203.0.113.71'::inet))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert'))),
  2, 'ISTISNA ip: 2 yolun (set_consent/upsert) IKISINDE de ip = GUC''un ilk degeri (203.0.113.71)');                          -- 35
select is(
  (select ip from consents where id = (select id from t_dortlu where yol = 'enroll')),
  null::inet, 'ISTISNA ip: enroll_application yolunda ip NULL OLMALI (personelin IP''si veri sahibinin degil)');              -- 36

-- ── channel: set_consent = 'paper' (Y4-3 F3 — yöneticinin kaydı ıslak imzalı
--    kağıt formdan girilir, 20261118110000_y4_mazeret_kvkk_kayit.sql);
--    upsert = 'panel'; enroll = applications.consent_channel
--    ('paper'). İki yol tek sayımda ölçülür (her biri KENDİ beklenen değeriyle). ──
select is(
  (select count(*) filter (where (t.yol = 'set_consent' and c.channel = 'paper')
                              or (t.yol = 'upsert' and c.channel = 'panel'))::int
   from consents c join t_dortlu t on t.id = c.id
   where t.yol in ('set_consent','upsert')),
  2, 'ISTISNA channel: set_consent = paper (Y4-3 F3), upsert = panel');                                                     -- 37
select is(
  (select channel from consents where id = (select id from t_dortlu where yol = 'enroll')),
  'paper', 'ISTISNA channel: enroll_application yolunda channel = paper OLMALI (applications.consent_channel, kagit kanit ayrimi)');  -- 38

-- ── granted_at: 2 yol = now()(transaction boyunca SABIT — 22_consents.sql
--    dersi AYNEN); enroll = applications.consent_at (SABIT damga, RIZANIN
--    GERCEK verildigi an). ──────────────────────────────────────────────
select is(
  (select (count(*) filter (where granted_at = now()))::int
   from consents where id in (select id from t_dortlu where yol in ('set_consent','upsert'))),
  2, 'ISTISNA granted_at: 2 yolun IKISINDE de granted_at = now() (transaction boyunca sabit)');                               -- 39
select is(
  (select granted_at from consents where id = (select id from t_dortlu where yol = 'enroll')),
  '2025-03-10 08:45:00+03'::timestamptz,
  'ISTISNA granted_at: enroll_application yolunda granted_at = applications.consent_at (SABIT damga) OLMALI, now() DEGIL');   -- 40
select isnt(
  (select granted_at from consents where id = (select id from t_dortlu where yol = 'enroll')),
  (select now()),
  'ISTISNA granted_at: enroll''un granted_at''i transaction''in now()''undan GERCEKTEN farkli (tesadufi esitlik degil)');     -- 41

-- ── K4 pozitif eşin değeri — text_version gerçekten 'v0-taslak' fallback'i
--    aldı mı (legal_texts health_data icin YOK). ──────────────────────────
select is(
  (select text_version from consents where id = (select id from t_dortlu where yol = 'k4_health_fallback')),
  'v0-taslak',
  'K4 pozitif es: legal_texts YOKKEN (health_data) acilan dorduncu satirin text_version''i v0-taslak (fallback GERCEKTEN calisiyor)'); -- 42

-- ════════════════════════════════════════════════════════════════════
-- Çapraz-kiracı sigortası (final) — superuser/RLS-bypass ile GERÇEK sayım
-- (owner A71 zaten RLS ile B71'i GOREMEZ; bu assert "gorunmuyor" ile
-- "gercekten yok" ayrimini superuser sayimiyla KANITLAR).
-- ════════════════════════════════════════════════════════════════════
reset role;
select is(
  (select count(*)::int from consents where organization_id='71101010-1010-1010-1010-101010101012'),
  0, 'capraz-kiracı: org B71''in (superuser sayimiyla) HİÇ consents satırı yok');                                             -- 43

select * from finish();
rollback;
