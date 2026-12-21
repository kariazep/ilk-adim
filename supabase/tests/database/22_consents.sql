-- Aşama 13 Görev 1 — consents tablosu + set_consent RPC + yerleşmeyen kura
-- başvuruları anonimleştirme cron'u (anonimize_lottery_applications).
-- Kaynak: 20260804110000_consents.sql, teknik-mimari.md §7.2c/§16, Aşama 13
-- Görev 1 brief'i. Seed kalıbı: 04_fees.sql'in kurulum bloğu (iki-org + roller)
-- BİREBİR ilhamla, '22...' önekli BAĞIMSIZ kimlikler.
--
-- Not (throws_ok 4-argümanlı form — A1/A2 kalıcı ders): '42501' ve 'P0001'
-- İKİSİ DE 5 karakter olduğundan HER throws_ok çağrısı 4 argümanlı
-- (sorgu, sqlstate, beklenen mesaj, açıklama) biçimde yazılıyor.
--
-- Not (client UPDATE reddi — RLS semantiği): consents'te YALNIZ SELECT
-- policy'si var. INSERT'te WITH CHECK karşılığı olmayan bir komut Postgres'i
-- "new row violates row-level security policy" hatasını FIRLATMAYA zorlar
-- (satır yaratılıyor, ya var ya yok — sessiz "hiçbir şey yapma" seçeneği yok).
-- UPDATE/DELETE'te ise policy yoksa hedef satır USING tarafında GÖRÜNMEZ
-- OLUR — hata FIRLAMAZ, yalnızca 0 satır etkilenir (tıpkı policy'siz SELECT'in
-- hata değil boş sonuç dönmesi gibi — 15_saglamlastirma.sql'in idempotency_
-- keys yorumuyla AYNI ilke). Bu yüzden aşağıdaki "client UPDATE
-- reddi" testi throws_ok DEĞİL, lives_ok + "satır değişmedi" doğrulamasıdır
-- (lives_ok bilerek kullanılıyor — varsayım yanlış çıksa bile testin kendisi
-- transaction'ı ABORT ETMEDEN görünür şekilde FAIL eder).
--
-- Not (DÜZELTME TURU 1 — CRITICAL, kontrolör CANLI deneyle doğruladı):
-- İlk taslakta revoke, AÇIK KALMIŞ (granted=true, revoked_at is null) TÜM
-- satırları tek `update ... returning id into v_consent_id` ile kapatmaya
-- çalışıyordu. Bu, skaler bir INTO hedefine BİRDEN FAZLA satır dönerse
-- PL/pgSQL'de `P0003 query returned more than one row` fırlatır (ampirik
-- doğrulandı — bkz. görev raporu) — ham/lokalize-edilmemiş bir hata. Grant'ı
-- AYNI (subject,consent_type) için iki kez çağırmak (çift tıklama/ağ tekrarı)
-- bunu KOLAYCA tetikliyordu, HİÇBİR kısıt engellemiyordu. Çözüm: kısmi unique
-- index `consents_tek_acik_uq` (aynı dörtlü için EN FAZLA TEK açık satır) +
-- İDEMPOTENT grant (unique_violation yakalanır, yeni satır/audit YAZILMAZ,
-- mevcut açık satırın id'si döner). Aşağıdaki "DÜZELTME TURU 1" bölümü bu
-- regresyonu doğrudan kanıtlar (çift grant + grant-grant-revoke zinciri).

begin;
create extension if not exists pgtap with schema extensions;
select plan(100); -- Y5-4b: 103→100 — teacher A22 ve teacher C22'nin üç iddiası (10, 36, 81) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A22: owner A. Org B22: owner B (izolasyon hedefi). (Y5-4b: teacher A fikstürü çıktı.)
-- child A22 (org A) — photo/health_data hedefi; child B22 (org B) — yanlış
-- org negatifinin hedefi. guardian A22 (org A) — guardian subject testi.
-- consents: A22/B22'ye birer SEED satırı (superuser bypass, RLS'siz).
-- applications: anonimleştirme cron'u için 3 satır (eligible/ineligible-
-- tarih/ineligible-status) — period'lar current_date'e GÖRECELİ hesaplanır
-- (test hangi takvim gününde koşarsa koşsun sağlam kalsın diye).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa22-0000-0000-0000-000000000001','authenticated','authenticated','owner-a22@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc22-0000-0000-0000-000000000001','authenticated','authenticated','owner-b22@test.local', now());

insert into organizations (id, name, slug) values
  ('22101010-1010-1010-1010-101010101011','Okul A22','okul-a22-test'),
  ('22101010-1010-1010-1010-101010101012','Okul B22','okul-b22-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('22101010-1010-1010-1010-101010101011','aaaaaa22-0000-0000-0000-000000000001','owner','active'),
  ('22101010-1010-1010-1010-101010101012','cccccc22-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('22401000-0000-0000-0000-000000000001','22101010-1010-1010-1010-101010101011','Cocuk22','Bir','2023-01-01'),
  ('22401000-0000-0000-0000-000000000002','22101010-1010-1010-1010-101010101012','Cocuk22','Iki','2023-02-02');

insert into guardians (id, organization_id, full_name, phone) values
  ('22501000-0000-0000-0000-000000000001','22101010-1010-1010-1010-101010101011','Veli22 Bir','05552200001');

-- Seed consents (superuser/table sahibi olarak — RLS'i bypass eder, izolasyon
-- ve rol-negatifi testleri İÇİN gerekli).
insert into consents (id, organization_id, subject_type, subject_id, consent_type, text_version, granted, channel) values
  ('22301000-0000-0000-0000-000000000001','22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001','kvkk_aydinlatma','v1.0-seed', true, 'panel'),
  ('22301000-0000-0000-0000-000000000002','22101010-1010-1010-1010-101010101012','child','22401000-0000-0000-0000-000000000002','kvkk_aydinlatma','v1.0-seed', true, 'panel');

-- applications: anonimleştirme hedefleri (period current_date'e GÖRECELİ).
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, guardian_email, priority_flags, status) values
  ('22601000-0000-0000-0000-000000000001','22101010-1010-1010-1010-101010101011',
   (extract(year from current_date)::int - 3) || '-' || (extract(year from current_date)::int - 2),
   'Eski22','Basvuru01','2020-01-01','Eski Veli22','05552200011','eski22-1@test.local','{"sibling":true}'::jsonb,'waitlisted'),
  ('22601000-0000-0000-0000-000000000002','22101010-1010-1010-1010-101010101011',
   (extract(year from current_date)::int + 4) || '-' || (extract(year from current_date)::int + 5),
   'Yeni22','Basvuru02','2020-01-01','Yeni Veli22','05552200012','yeni22-2@test.local','{}'::jsonb,'waitlisted'),
  ('22601000-0000-0000-0000-000000000003','22101010-1010-1010-1010-101010101011',
   (extract(year from current_date)::int - 3) || '-' || (extract(year from current_date)::int - 2),
   'Eski22','Yerlesti03','2020-03-03','Eski Veli22 Yerlesti','05552200013','eski22-3@test.local','{}'::jsonb,'placed');

-- ════════════════════════════════════════════════════════════════════
-- Yapı
-- ════════════════════════════════════════════════════════════════════
select has_table('public','consents','consents tablosu var');                                                             -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='consents'),
  true, 'consents RLS açık');                                                                                              -- 2
select has_function('public','set_consent',
  array['uuid','text','uuid','text','boolean'], 'set_consent fonksiyonu var (5 parametre — p_text_version kalkti)');       -- 3
select has_function('public','anonimize_lottery_applications', array[]::name[],
  'anonimize_lottery_applications fonksiyonu var');                                                                        -- 4
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='consents'
    and indexname='consents_organization_id_subject_type_subject_id_idx'$$,
  'consents (organization_id, subject_type, subject_id) index''i var');                                                     -- 5

-- ── DÜZELTME TURU 1: tek-açık-satır kısmi unique index'i (yapı + ihlal) ──
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='consents'
    and indexname='consents_tek_acik_uq'$$,
  'consents_tek_acik_uq (tek-açık-satır) index''i var');                                                                    -- 6
select throws_ok(
  $$insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel)
    values ('22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001','kvkk_aydinlatma','v1.0-cakisma', true, 'panel')$$,
  '23505', 'duplicate key value violates unique constraint "consents_tek_acik_uq"',
  'ayni (org,subject_type,subject_id,consent_type) icin ikinci ACIK satir -> unique_violation (DB seviyesinde engellenir)'); -- 7

-- G40: gercek ACL'de authenticated'in consents INSERT/UPDATE'i YOK; RLS/sessiz-davranis
-- iddialarini (#12, #13) korumak icin test-ici grant (transaction sonunda geri alinir).
grant insert, update on table public.consents to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- İzolasyon (owner A22) + anon SELECT reddi (Y5-4b: teacher SELECT reddi (10) çıktı)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from consents$$, array[1],
  'owner A22 yalnız kendi org''unun 1 rıza kaydını görür');                                                                 -- 8
select is_empty(
  $$select id from consents where organization_id='22101010-1010-1010-1010-101010101012'$$,
  'owner A22, B22''nin rıza kaydını GÖREMEZ');                                                                              -- 9
reset role;

-- MINOR düzeltme (kontrolör): anon rolü consents'e doğrudan SELECT ile
-- HİÇBİR satır göremez (current_org_ids() anon için boş küme döner → RLS
-- USING ifadesi hiçbir satırla eşleşmez, hata değil boş sonuç).
set local role anon;
-- G40: anon'un tablo-seviyesi SELECT'i alindi; iddia ACL reddine cevrildi (docs/plans/40-grant-paritesi.md, ledger ruling).
select throws_ok($$select id from consents$$, '42501', null, 'anon: consents SELECT grant seviyesinde KAPALI — G40 (RLS bos-kume yerine ACL reddi)');       -- 11
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Client INSERT/UPDATE reddi (owner bile client'tan YAZAMAZ)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted)
    values ('22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001','photo','v1.0-yazma', true)$$,
  '42501', 'new row violates row-level security policy for table "consents"',
  'owner bile client''tan rıza YAZAMAZ (DEFINER RPC işi)');                                                                 -- 12

select lives_ok(
  $$update consents set revoked_at = now() where id = '22301000-0000-0000-0000-000000000001'$$,
  'owner client''tan UPDATE dener: policy yok → hata FIRLAMAZ (RLS satırı gizler)');                                       -- 13
select is(
  (select revoked_at from consents where id = '22301000-0000-0000-0000-000000000001'),
  null::timestamptz,
  'seed satırı DEĞİŞMEDİ (0 satır etkilendi, gerçek revoke DEFINER RPC işi)');                                             -- 14

-- ════════════════════════════════════════════════════════════════════
-- set_consent — mutlu yol (child, photo) + photo_consent senkron TRUE
-- ════════════════════════════════════════════════════════════════════
create temporary table t_consent (name text primary key, id uuid);

insert into t_consent values ('photo22', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', true)
));

select ok((select id is not null from t_consent where name='photo22'), 'set_consent grant: uuid dondu');                   -- 15
-- Y4-3 F3 (20261118110000_y4_mazeret_kvkk_kayit.sql): yöneticinin set_consent
-- ile kaydettiği rıza ıslak imzalı kağıt formdan girilir — kanal 'panel'
-- yerine 'paper'.
select ok(
  (select granted=true and channel='paper' and text_version='v0-taslak'
     and subject_type='child' and consent_type='photo'
     and granted_by='aaaaaa22-0000-0000-0000-000000000001' and revoked_at is null
   from consents where id=(select id from t_consent where name='photo22')),
  'photo22 satırı: granted=true, channel=paper (Y4-3 F3), text_version, granted_by dogru');                                -- 16
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  true, 'children.photo_consent senkron TRUE oldu (AYNI transaction)');                                                    -- 17
select isnt_empty(
  $$select 1 from audit_log where action='consent.granted' and entity_type='consent'
    and entity_id=(select id from t_consent where name='photo22')
    and (diff->>'consent_type')='photo' and (diff->>'text_version')='v0-taslak'$$,
  'audit_log''a consent.granted dogru diff''le yazildi');                                                                  -- 18

-- ════════════════════════════════════════════════════════════════════
-- set_consent — mutlu yol (guardian, health_data)
-- ════════════════════════════════════════════════════════════════════
insert into t_consent values ('guardian22', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101011','guardian','22501000-0000-0000-0000-000000000001',
    'health_data', true)
));

select ok((select id is not null from t_consent where name='guardian22'), 'set_consent grant (guardian): uuid dondu');     -- 19
select ok(
  (select granted=true and subject_type='guardian' and consent_type='health_data'
     and subject_id='22501000-0000-0000-0000-000000000001'
   from consents where id=(select id from t_consent where name='guardian22')),
  'guardian22 satırı: subject_type=guardian, consent_type=health_data dogru');                                             -- 20

-- ════════════════════════════════════════════════════════════════════
-- set_consent — revoke (photo22'yi geri çek) + photo_consent senkron FALSE
-- ════════════════════════════════════════════════════════════════════
select is(
  (select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', false)),
  (select id from t_consent where name='photo22'),
  'set_consent revoke: kapatilan (photo22) satirin id''si dondu');                                                         -- 21
select ok(
  (select revoked_at is not null from consents where id=(select id from t_consent where name='photo22')),
  'photo22 satirinda revoked_at dolduruldu (yeni granted=false satiri YAZILMADI)');                                        -- 22
select is(
  (select count(*)::int from consents where subject_id='22401000-0000-0000-0000-000000000001' and consent_type='photo'),
  1, 'photo consent icin hala TEK satir var (revoke yeni satir eklemedi)');                                                -- 23
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  false, 'children.photo_consent senkron FALSE oldu');                                                                     -- 24
select isnt_empty(
  $$select 1 from audit_log where action='consent.revoked' and entity_type='consent'
    and entity_id=(select id from t_consent where name='photo22')$$,
  'audit_log''a consent.revoked yazildi');                                                                                 -- 25

-- ── ikinci revoke: açık satır YOK → gecersiz_durum ─────────────────────
select throws_ok(
  $$select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', false)$$,
  'P0001','gecersiz_durum','acik riza yokken tekrar geri cekme -> gecersiz_durum');                                        -- 26

-- ════════════════════════════════════════════════════════════════════
-- DÜZELTME TURU 1 — çift grant İDEMPOTENT + grant-grant-revoke ÇÖKMEZ
-- (consents_tek_acik_uq + unique_violation yakalama regresyon kanıtı)
-- ════════════════════════════════════════════════════════════════════

-- ── health_data (childA22): HENÜZ hiç açılmamış YENİ bir kombinasyon —
--    çift grant'ın id/satır-sayısı/audit-sayısı üzerindeki etkisini izole
--    test eder (photo22'nin geçmişiyle karışmaz). ──────────────────────
insert into t_consent values ('health22a', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'health_data', true)
));

select is(
  (select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'health_data', true)),
  (select id from t_consent where name='health22a'),
  'ikinci (cift) grant AYNI id''yi dondurur (idempotent — unique_violation yutuldu)');                                     -- 27
select is(
  (select count(*)::int from consents where subject_id='22401000-0000-0000-0000-000000000001' and consent_type='health_data'),
  1, 'cift grant sonrasi hala TEK acik satir var (ikinci insert eklenmedi)');                                              -- 28
select is(
  (select count(*)::int from audit_log where action='consent.granted' and entity_type='consent'
    and entity_id=(select id from t_consent where name='health22a')),
  1, 'cift grant sonrasi audit_log''da TEK consent.granted kaydi var (ikincisi yazilmadi)');                               -- 29

-- ── photo (childA22, İKİNCİ tur — photo22 zaten revoke edilmişti): çift
--    grant + revoke zinciri ÇÖKMEDEN tamamlanır (asıl regresyon kanıtı) ──
insert into t_consent values ('photo22b', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', true)
));
select is(
  (select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', true)),
  (select id from t_consent where name='photo22b'),
  'photo icin de cift grant idempotent (ikinci tur, AYNI id)');                                                            -- 30
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  true, 'cift grant sonrasi photo_consent hala TRUE (idempotent no-op zarar vermedi)');                                    -- 31
select lives_ok(
  $$select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', false)$$,
  'grant-grant-revoke ZINCIRI COKMEZ (DUZELTME TURU 1 oncesi P0003 firlatirdi)');                                          -- 32
select ok(
  (select revoked_at is not null from consents where id=(select id from t_consent where name='photo22b')),
  'photo22b satirinda revoked_at dolduruldu (grant-grant-revoke sonrasi)');                                                -- 33
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  false, 'grant-grant-revoke sonrasi photo_consent FALSE senkronlandi (cokmedi)');                                         -- 34

-- ════════════════════════════════════════════════════════════════════
-- Negatifler: yanlış org subject / gecersiz alan (Y5-4b: teacher negatifi (36) çıktı)
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000002',
    'photo', true)$$,
  'P0001','bulunamadi','B22''nin cocugu A22 kimligiyle -> bulunamadi (bilgi sizdirmaz)');                                  -- 35

select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'gecersiz_tur', true)$$,
  'P0001','gecersiz_girdi','gecersiz consent_type -> gecersiz_girdi (CHECK ihlali cast-sarmayla)');                        -- 37

select throws_ok(
  $$select public.set_consent(
    '22101010-1010-1010-1010-101010101011','ogretmen','22401000-0000-0000-0000-000000000001',
    'photo', true)$$,
  'P0001','gecersiz_girdi','gecersiz subject_type -> gecersiz_girdi');                                                     -- 38

select throws_ok(
  $$select public.set_consent(
    null,'child','22401000-0000-0000-0000-000000000001','photo', true)$$,
  'P0001','gecersiz_girdi','organization_id null -> gecersiz_girdi');                                                      -- 39

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (grant düzeyi) — set_consent
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select public.set_consent(gen_random_uuid(),'child',gen_random_uuid(),'photo',true)$$,
  '42501','permission denied for function set_consent',
  'anon rolune set_consent icin EXECUTE yok');                                                                             -- 40
reset role;

select function_privs_are('public','set_consent', array['uuid','text','uuid','text','boolean'],
  'anon', array[]::name[], 'anon rolune set_consent icin EXECUTE yok (grant duzeyinde)');                                  -- 41
select function_privs_are('public','set_consent', array['uuid','text','uuid','text','boolean'],
  'authenticated', array['EXECUTE']::name[], 'authenticated rolune set_consent icin EXECUTE VAR');                        -- 42

-- ════════════════════════════════════════════════════════════════════
-- anonimize_lottery_applications — zamanlama + yetki + işlev
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select jobname from cron.job where jobname='anonimize-lottery-applications'$$,
  array['anonimize-lottery-applications'::text],
  'pg_cron: anonimize-lottery-applications zamanlanmis');                                                                  -- 43

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.anonimize_lottery_applications()$$,
  '42501','permission denied for function anonimize_lottery_applications',
  'authenticated rolüyle anonimize_lottery_applications() çağrılamaz (client''e kapalı)');                                 -- 44
reset role;

set local role service_role;
create temporary table t_anon (name text primary key, cnt int);
insert into t_anon values ('run1', (select public.anonimize_lottery_applications()));
select is((select cnt from t_anon where name='run1'), 1,
  'anonimize_lottery_applications(): tam 1 basvuru anonimlestirildi (eligible-by-date+status)');                          -- 45
reset role;

select ok(
  (select child_first_name='ANONİM' and child_last_name='ANONİM' and guardian_name='ANONİM'
     and guardian_phone='ANONİM' and guardian_email is null and priority_flags='{}'::jsonb
   from applications where id='22601000-0000-0000-0000-000000000001'),
  'eligible basvuru (waitlisted + eski donem): tum alanlar anonimlestirildi');                                             -- 46
select ok(
  (select child_first_name='Yeni22' and guardian_name='Yeni Veli22' and priority_flags='{}'::jsonb
   from applications where id='22601000-0000-0000-0000-000000000002'),
  'donemi HENUZ bitmemis waitlisted basvuru DOKUNULMADI (tarih filtresi)');                                                -- 47
select ok(
  (select child_first_name='Eski22' and guardian_name='Eski Veli22 Yerlesti'
   from applications where id='22601000-0000-0000-0000-000000000003'),
  'eski donemli ama status=placed basvuru DOKUNULMADI (status filtresi)');                                                 -- 48

set local role service_role;
create temporary table t_anon2 (name text primary key, cnt int);
insert into t_anon2 values ('run2', (select public.anonimize_lottery_applications()));
select is((select cnt from t_anon2 where name='run2'), 0,
  'anonimize_lottery_applications(): ikinci kosuda idempotent (0 -- zaten ANONIM olanlar bir daha sayilmaz)');            -- 49
reset role;

select function_privs_are('public','anonimize_lottery_applications', array[]::name[],
  'service_role', array['EXECUTE']::name[], 'service_role rolune anonimize_lottery_applications icin EXECUTE VAR');       -- 50

-- ════════════════════════════════════════════════════════════════════
-- DEVİR NOTU 1 (Görev 8 incelemesinden) — idempotent grant yolunda
-- children.photo_consent senkronu artık `v_is_duplicate`'DEN BAĞIMSIZ
-- KOŞULSUZ çalışır (yalnız audit_log INSERT'i hâlâ `if not v_is_duplicate`
-- içinde kalır). Self-healing senaryosu: consents'te AÇIK (granted=true,
-- revoked_at is null) bir satır varken children.photo_consent bir şekilde
-- (elle müdahale/veri tutarsızlığı) false'a düşerse, sonraki idempotent
-- grant çağrısı (aynı subject/consent_type/text_version) unique_violation
-- yakalar (v_is_duplicate=true) AMA photo_consent senkronu YİNE DE çalışıp
-- true'ya GERİ DÖNER — audit_log'a YENİ bir satır YAZILMAZ (idempotent
-- ilke korunur).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_consent values ('photo22c', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', true)
));
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  true, 'photo22c grant sonrasi photo_consent TRUE');                                                                       -- 51
reset role;

-- Desenkron simülasyonu: consents açık kalırken children.photo_consent
-- ELLE false yapılır (tablo sahibi/superuser UPDATE — RLS'i bypass eder,
-- gerçek dünyada bir veri tutarsızlığı/manuel müdahale senaryosunu taklit
-- eder; owner client'tan zaten UPDATE yapamıyor — bkz. yukarıdaki "Client
-- INSERT/UPDATE reddi" bloğu).
update children set photo_consent = false where id = '22401000-0000-0000-0000-000000000001';
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  false, 'desenkron simulasyonu: photo_consent elle FALSE yapildi (consents hala ACIK)');                                   -- 52

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select public.set_consent(
    '22101010-1010-1010-1010-101010101011','child','22401000-0000-0000-0000-000000000001',
    'photo', true)),
  (select id from t_consent where name='photo22c'),
  'idempotent tekrar-grant (photo22c ile AYNI id) — desenkron ONARIMI tetikler');                                          -- 53
select is(
  (select photo_consent from children where id='22401000-0000-0000-0000-000000000001'),
  true, 'idempotent grant SONRASI photo_consent TEKRAR TRUE (self-healing calisti)');                                       -- 54
select is(
  (select count(*)::int from audit_log where action='consent.granted' and entity_type='consent'
    and entity_id=(select id from t_consent where name='photo22c')),
  1, 'desenkron onarim TEKRAR audit yazmadi (idempotent yol audit''i hala ATLAR)');                                         -- 55
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 1 eki — consents.ip kolonu (20260819100000_g26_riza_sema.sql)
-- Kolon Görev 1'de AÇILIR, Görev 2'de DOLDURULUR; burada yalnız varlık+tip.
-- ════════════════════════════════════════════════════════════════════
select has_column('public','consents','ip','consents.ip kolonu var');                                                      -- 56
select col_type_is('public','consents','ip','inet','consents.ip tipi inet (metin degil)');                                  -- 57

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 2 — set_consent yeni tanımı (IP + aktif sürüm) +
-- upsert_child_with_guardians çift-kaynak kapatma + get_stale_consents.
-- Kaynak: 20260819110000_g26_riza_rpc.sql. Yeni bir org (C22) kullanılır —
-- yukarıdaki bölümlerin org A22/B22'de biriktirdiği açık rıza satırlarıyla
-- KARIŞMASIN (get_stale_consents org-geneli tarar, paylaşılan org yanlış-
-- pozitif riski taşırdı).
-- ════════════════════════════════════════════════════════════════════
select has_function('public','get_stale_consents', array['uuid'], 'get_stale_consents fonksiyonu var');                    -- 58

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','dddddd22-0000-0000-0000-000000000001','authenticated','authenticated','owner-c22@test.local', now());

insert into organizations (id, name, slug) values
  ('22101010-1010-1010-1010-101010101013','Okul C22','okul-c22-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('22101010-1010-1010-1010-101010101013','dddddd22-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('22401000-0000-0000-0000-000000000010','22101010-1010-1010-1010-101010101013','Cocuk22','IpZincir','2023-05-05'),
  ('22401000-0000-0000-0000-000000000011','22101010-1010-1010-1010-101010101013','Cocuk22','IpYok','2023-05-06'),
  ('22401000-0000-0000-0000-000000000012','22101010-1010-1010-1010-101010101013','Cocuk22','IpBozuk','2023-05-07'),
  ('22401000-0000-0000-0000-000000000013','22101010-1010-1010-1010-101010101013','Cocuk22','JsonBozuk','2023-05-08'),
  ('22401000-0000-0000-0000-000000000020','22101010-1010-1010-1010-101010101013','Cocuk22','SurumFallback','2023-06-06'),
  ('22401000-0000-0000-0000-000000000021','22101010-1010-1010-1010-101010101013','Cocuk22','SurumGecis','2023-06-07'),
  ('22401000-0000-0000-0000-000000000022','22101010-1010-1010-1010-101010101013','Cocuk22','SurumEski','2023-06-08');

-- ════════════════════════════════════════════════════════════════════
-- B. IP (request.headers GUC'u) — 4 ayrı çocuk, her senaryo bağımsız
--    (aynı consent_type'ı aynı transaction'da tekrar grant etmek — legal_
--    texts henüz yok, hep 'v0-taslak' — idempotent yola düşüp ip'yi bir
--    daha YAZMAZDI; bu yüzden her senaryo kendi çocuğunu kullanır).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- zincirli x-forwarded-for → İLK değer alınır (ikincisi DEĞİL).
select set_config('request.headers','{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', true);
insert into t_consent values ('ipZincir', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000010','photo', true)
));
select is(
  (select ip from consents where id=(select id from t_consent where name='ipZincir')),
  '203.0.113.7'::inet,
  'set_consent: ip x-forwarded-for zincirinin İLK değeri yazılır (ikincisi DEĞİL)');                                        -- 59

-- revoke: FARKLI bir IP başlığıyla çağrılsa bile satırın ip'si DEĞİŞMEZ
-- (Adım 1(c) kararı — grant kanıtı üzerine yazılmaz).
select set_config('request.headers','{"x-forwarded-for":"198.51.100.9"}', true);
select public.set_consent(
  '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000010','photo', false);
select is(
  (select ip from consents where id=(select id from t_consent where name='ipZincir')),
  '203.0.113.7'::inet,
  'set_consent revoke: ip DEĞİŞMEDİ (grant anındaki ip korunur, revoke üzerine yazmaz)');                                   -- 60

-- başlık YOK (boş) → ip null + çağrı BAŞARILI (fail-open, K4 pozitif eşi).
select set_config('request.headers','',true);
select lives_ok(
  $$select public.set_consent('22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000011','photo', true)$$,
  'set_consent: baslik YOKKEN (bos) cagri hata FIRLATMAZ (fail-open)');                                                     -- 61
select is(
  (select ip from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000011' and consent_type='photo'
     and granted=true and revoked_at is null),
  null::inet, 'set_consent: baslik YOKKEN ip null yazildi');                                                                -- 62

-- bozuk IP değeri → ip null + çağrı BAŞARILI.
select set_config('request.headers','{"x-forwarded-for":"not-an-ip"}',true);
select lives_ok(
  $$select public.set_consent('22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000012','photo', true)$$,
  'set_consent: bozuk IP degeriyle cagri hata FIRLATMAZ (fail-open)');                                                      -- 63
select is(
  (select ip from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000012' and consent_type='photo'
     and granted=true and revoked_at is null),
  null::inet, 'set_consent: bozuk IP -> ip null yazildi');                                                                  -- 64

-- bozuk JSON (`request.headers` GECERLI JSON DEGIL) → ip null + çağrı BAŞARILI.
select set_config('request.headers','bozuk',true);
select lives_ok(
  $$select public.set_consent('22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000013','photo', true)$$,
  'set_consent: bozuk JSON basligiyla cagri hata FIRLATMAZ (fail-open)');                                                   -- 65
select is(
  (select ip from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000013' and consent_type='photo'
     and granted=true and revoked_at is null),
  null::inet, 'set_consent: bozuk JSON -> ip null yazildi');                                                                -- 66

select set_config('request.headers','',true);
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C. Aktif sürüm + yeniden onay — child SurumFallback (...020, legal_texts
--    hiç yokken), child SurumGecis (...021, ana geçiş senaryosu), child
--    SurumEski (...022, "stale" hedefi — get_stale_consents kanıtı).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- legal_texts YOKken grant → fallback 'v0-taslak'.
insert into t_consent values ('surumFallback', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000020','photo', true)
));
select is(
  (select text_version from consents where id=(select id from t_consent where name='surumFallback')),
  'v0-taslak', 'set_consent: legal_texts YOKken text_version fallback v0-taslak');                                          -- 67
reset role;

-- legal_texts'e ('photo','v1.0-test') yayımla (superuser bypass).
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('22101010-1010-1010-1010-101010101013','photo','v1.0-test','Test icerik v1.0','dddddd22-0000-0000-0000-000000000001');
-- Görev 1 dersi AYNEN: tüm dosya TEK transaction'da koşar, Postgres'te
-- now() transaction boyunca SABİTTİR — v1.1-test AŞAĞIDA eklenince ikisinin
-- yayinlandi_at'i eşit olurdu (id-tie-break rastgele UUID'lere dayanır,
-- "en yeni" garantisi vermez). v1.0-test'i geriye çekerek v1.1-test'in
-- gerçekten "daha yeni" sayılmasını garanti ederiz (üretimde ayrı
-- transaction'lar gerçek farklı now() alır — yalnız test fixture'ı).
update legal_texts set yayinlandi_at = now() - interval '1 hour'
  where organization_id='22101010-1010-1010-1010-101010101013' and consent_type='photo' and surum='v1.0-test';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- child SurumGecis: İLK grant — legal_texts artık var → doğrudan v1.0-test.
insert into t_consent values ('surumGecis1', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000021','photo', true)
));
select is(
  (select text_version from consents where id=(select id from t_consent where name='surumGecis1')),
  'v1.0-test', 'set_consent: legal_texts VARKEN ilk grant aktif surumu (v1.0-test) alir');                                  -- 68

-- child SurumEski: aynı v1.0-test ile açılır, BİLEREK bir daha grant
-- edilmeyecek — v1.1-test yayımlandığında "stale" (yeniden onay bekleyen)
-- olacak.
insert into t_consent values ('surumEski1', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000022','photo', true)
));
select is(
  (select text_version from consents where id=(select id from t_consent where name='surumEski1')),
  'v1.0-test', 'set_consent: SurumEski cocugu da v1.0-test ile acildi (stale hedefi)');                                     -- 69

-- AYNI sürümle (v1.0-test) tekrar grant → idempotent: satır sayısı ARTMAZ,
-- consent.granted audit sayısı ARTMAZ (K4 pozitif/negatif çifti).
select is(
  (select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000021','photo', true)),
  (select id from t_consent where name='surumGecis1'),
  'set_consent: AYNI surumle tekrar grant idempotent (AYNI id doner)');                                                     -- 70
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000021' and consent_type='photo'),
  1, 'set_consent: idempotent grant sonrasi hala TEK satir var (2. eklenmedi)');                                            -- 71
select is(
  (select count(*)::int from audit_log where action='consent.granted' and entity_type='consent'
     and entity_id=(select id from t_consent where name='surumGecis1')),
  1, 'set_consent: idempotent grant sonrasi consent.granted audit hala TEK');                                               -- 72

-- FARKLI sürüm (v1.1-test) yayımla → tekrar grant → yeniden-onay tetiklenir.
reset role;
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('22101010-1010-1010-1010-101010101013','photo','v1.1-test','Test icerik v1.1','dddddd22-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$select public.set_consent('22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000021','photo', true)$$,
  'set_consent: surum degisikligi consents_tek_acik_uq ihlali OLMADAN tamamlanir (sira sartinin kaniti)');                  -- 73
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000021' and consent_type='photo'),
  2, 'set_consent: surum degisikligi sonrasi TOPLAM 2 satir (tarihce korundu)');                                            -- 74
select is(
  (select text_version from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000021' and consent_type='photo'
     and granted=true and revoked_at is null),
  'v1.1-test', 'set_consent: acik satirin surumu artik v1.1-test');                                                        -- 75
select ok(
  (select revoked_at is not null and granted=true from consents
   where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_id='22401000-0000-0000-0000-000000000021' and consent_type='photo'
     and id=(select id from t_consent where name='surumGecis1')),
  'set_consent: eski satir (surumGecis1) revoked_at DOLU ama granted hala true (semantik korundu)');                       -- 76
select isnt_empty(
  $$select 1 from audit_log where action='consent.revoked' and entity_type='consent'
    and entity_id=(select id from t_consent where name='surumGecis1')
    and (diff->>'sebep')='surum_degisikligi'$$,
  'set_consent: surum degisikligi revoke audit''inde sebep=surum_degisikligi');                                             -- 77
reset role;

-- get_stale_consents: SurumEski (v1.0-test, aktif=v1.1-test) STALE
-- görünür; SurumGecis (zaten v1.1-test'e yeniden onaylandı) görünmez.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000022' and consent_type='photo'),
  1, 'get_stale_consents: SurumEski (v1.0-test) listede VAR (aktif surum v1.1-test)');                                      -- 78
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000021' and consent_type='photo'),
  0, 'get_stale_consents: SurumGecis (zaten v1.1-test) listede YOK');                                                       -- 79

-- SurumEski'yi de aktif sürüme (v1.1-test) yeniden onayla → listeden düşer.
select public.set_consent(
  '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000022','photo', true);
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000022' and consent_type='photo'),
  0, 'get_stale_consents: yeniden onay sonrasi SurumEski de listeden DUSTU');                                               -- 80

-- Y5-4b: "teacher çağırırsa → yetkisiz" (81) çıktı (rol dışı üyelik yalnız duman dosyasında).

-- başka org'un owner'ı (org A22, org C22'ye üye DEĞİL) → yetkisiz.
select set_config('request.jwt.claims','{"sub":"aaaaaa22-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_stale_consents('22101010-1010-1010-1010-101010101013')$$,
  'P0001','yetkisiz','get_stale_consents: baska org''un owner''i cagiramaz');                                               -- 82

-- legal_texts hiç yayımlanmamış bir org (A22 — bu görevde HİÇBİR consent_
-- type için legal_texts yayımlanmadı, ama açık consents satırları VAR)
-- → boş liste (a.surum is not null dalı tüm satırları eler).
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101011')),
  0, 'get_stale_consents: legal_texts hic yayimlanmamis org icin bos liste (acik satirlar VAR ama surum karsilastirilamiyor)'); -- 83
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D. Çift-kaynak kapandı — upsert_child_with_guardians artık consents'e
--    de yazar (ELLE SENKRON İKİLİ'nin bekçisi).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- D1: photo_consent:true ile YENİ çocuk → consents'te açık photo satırı
-- doğar + children.photo_consent senkron + consent.granted audit'i
-- (kaynak=upsert_child).
create temporary table d1_res as
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','22101010-1010-1010-1010-101010101013',
  'child', jsonb_build_object(
    'first_name','CocukD1','last_name','Riza','birth_date','2023-01-01',
    'status','active','photo_consent',true
  ),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','VeliD1','phone','05553300001','relation','anne',
    'is_primary',true,'is_legal_representative',true
  ))
)) as id;

select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child' and subject_id=(select id from d1_res)
     and consent_type='photo' and granted=true and revoked_at is null),
  1, 'upsert_child_with_guardians: photo_consent:true ile YENİ cocuk -> consents''te acik photo satiri dogdu');             -- 84
select is(
  (select photo_consent from children where id=(select id from d1_res)),
  true, 'upsert_child_with_guardians: children.photo_consent senkron TRUE');                                                -- 85
select isnt_empty(
  $$select 1 from audit_log where action='consent.granted' and entity_type='consent'
    and entity_id=(select id from consents where organization_id='22101010-1010-1010-1010-101010101013'
      and subject_type='child' and subject_id=(select id from d1_res) and consent_type='photo')
    and (diff->>'kaynak')='upsert_child'$$,
  'upsert_child_with_guardians: consent.granted audit''inde kaynak=upsert_child');                                          -- 86
-- text_version='v1.1-test' (v0-taslak DEĞİL): Bölüm C bu noktaya kadar org
-- C22/photo için legal_texts'i ZATEN v1.1-test'e yayımladı (aktif sürüm) —
-- D1 bu aktif sürümü okur.
-- G26 Bölüm 4 Görev 7 (M3) — `ip` şekil assert'ine EKLENDİ (önceki hâli 5
-- alana bakıyordu, ikizlerin en sürüklenmeye açık alanı olan ip'ye BAKMIYORDU).
-- Beklenen `null`: bu noktaya kadar en son ayarlanan `request.headers` GUC'u
-- satır 540'ta BOŞ STRING'e çekildi (Bölüm C hiç request.headers set_config'i
-- ÇAĞIRMADI) — boş string geçerli JSON DEĞİLDİR, `::jsonb` cast'i 22P02
-- fırlatır, `when others` yakalar → v_ip=null (fail-open, set_consent'in AYNI
-- ikiz bloğundaki davranışla BİREBİR).
-- Y4-3 F3: set_consent artık channel='paper' yazar; upsert_child_with_guardians
-- yolu bu koşuda değişmedi ve 'panel' yazmaya devam eder — channel bu iddiada
-- upsert yolunun KENDİ değeri olarak ölçülür (ikiz eşitliği yalnız öbür beş alan).
select ok(
  (select granted=true and channel='panel' and granted_by='dddddd22-0000-0000-0000-000000000001'
     and text_version='v1.1-test' and revoked_at is null and ip is null
   from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child' and subject_id=(select id from d1_res) and consent_type='photo'),
  'upsert_child_with_guardians: dogan satirin sekli set_consent yoluyla doganla AYNI (granted/granted_by/text_version/revoked_at/ip); channel=panel (Y4-3 F3: set_consent paper)'); -- 87

-- D4: AYNI (photo_consent:true) ile İKİNCİ kez güncelle → idempotent,
-- satır sayısı ARTMAZ.
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','22101010-1010-1010-1010-101010101013',
  'child_id',(select id from d1_res),
  'child', jsonb_build_object(
    'first_name','CocukD1','last_name','Riza','birth_date','2023-01-01',
    'status','active','photo_consent',true
  ),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','VeliD1','phone','05553300001','relation','anne',
    'is_primary',true,'is_legal_representative',true
  ))
));
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child' and subject_id=(select id from d1_res) and consent_type='photo'),
  1, 'upsert_child_with_guardians: photo_consent:true ile IKINCI guncelleme idempotent (satir sayisi ARTMADI)');            -- 88

-- D2: photo_consent:false ile GÜNCELLE → satır KAPANIR + children.photo_consent=false.
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','22101010-1010-1010-1010-101010101013',
  'child_id',(select id from d1_res),
  'child', jsonb_build_object(
    'first_name','CocukD1','last_name','Riza','birth_date','2023-01-01',
    'status','active','photo_consent',false
  ),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','VeliD1','phone','05553300001','relation','anne',
    'is_primary',true,'is_legal_representative',true
  ))
));
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child' and subject_id=(select id from d1_res)
     and consent_type='photo' and granted=true and revoked_at is null),
  0, 'upsert_child_with_guardians: photo_consent:false ile guncelleme -> acik photo satiri KAPANDI');                       -- 89
select is(
  (select photo_consent from children where id=(select id from d1_res)),
  false, 'upsert_child_with_guardians: children.photo_consent senkron FALSE');                                              -- 90
select isnt_empty(
  $$select 1 from audit_log where action='consent.revoked' and entity_type='consent'
    and (diff->>'kaynak')='upsert_child' and (diff->>'consent_type')='photo'
    and entity_id in (select id from consents where organization_id='22101010-1010-1010-1010-101010101013'
      and subject_type='child' and subject_id=(select id from d1_res))$$,
  'upsert_child_with_guardians: revoke audit''inde kaynak=upsert_child');                                                   -- 91

-- D3: photo_consent:false ile AÇIK SATIR YOKKEN yeni çocuk oluştur →
-- lives_ok (HATA YOK) + consents satır sayısı 0 (no-op güvenli revoke kanıtı).
select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','22101010-1010-1010-1010-101010101013',
    'child', jsonb_build_object(
      'first_name','CocukD3','last_name','Riza','birth_date','2023-01-01',
      'status','active','photo_consent',false
    ),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name','VeliD3','phone','05553300003','relation','anne',
      'is_primary',true,'is_legal_representative',true
    ))
  ))$$,
  'upsert_child_with_guardians: photo_consent:false ile YENİ cocuk olusturma HATA VERMEZ (no-op guvenli revoke)');          -- 92
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child'
     and subject_id=(select id from children where organization_id='22101010-1010-1010-1010-101010101013'
       and first_name='CocukD3')
     and consent_type='photo'),
  0, 'upsert_child_with_guardians: photo_consent:false ile YENİ cocukta consents satiri HIC olusmadi');                    -- 93
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 5 (R7) — get_stale_consents artık silinmiş öznenin
-- (children.deleted_at / guardians.deleted_at dolu) rızasını ÇALIŞMA
-- LİSTESİNDE göstermez (20260819140000_g26_riza_ui_rpc.sql). Gerekçe:
-- set_consent silinmiş özneye yazmayı REDDEDİYOR (yukarıdaki subject
-- doğrulama blokları, 'bulunamadi') — satır listede kalırsa asla
-- temizlenemeyen bir iş üretirdi. Rıza satırının KENDİSİ silinmez/
-- değiştirilmez, yalnızca bu ÇALIŞMA LİSTESİNDEN düşer.
--
-- health_data consent_type KULLANILIR (Bölüm C'nin photo/v1.0-v1.1
-- zincirinden İZOLE — org C22 photo'da hâlâ süren bir "aktif sürüm"
-- senaryosu var, karışmasın). K4 (BAĞLAYICI): her negatifin (silinen
-- child/guardian) pozitif eşi (silinmeyen kardeş) var; her ikisinin de
-- silme SONRASI consents satırı hâlâ DURUYOR sigortası ayrı ayrı kontrol
-- edilir.
-- ════════════════════════════════════════════════════════════════════

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('22401000-0000-0000-0000-000000000030','22101010-1010-1010-1010-101010101013','Cocuk22','R7Sil','2023-07-01'),
  ('22401000-0000-0000-0000-000000000031','22101010-1010-1010-1010-101010101013','Cocuk22','R7Kal','2023-07-02');

insert into guardians (id, organization_id, full_name, phone) values
  ('22501000-0000-0000-0000-000000000030','22101010-1010-1010-1010-101010101013','Veli22 R7Sil','05552200030'),
  ('22501000-0000-0000-0000-000000000031','22101010-1010-1010-1010-101010101013','Veli22 R7Kal','05552200031');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- legal_texts (health_data) henuz yok -> dordu de fallback 'v0-taslak' ile acilir.
insert into t_consent values ('r7Del', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000030','health_data', true)
));
insert into t_consent values ('r7Keep', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','child','22401000-0000-0000-0000-000000000031','health_data', true)
));
insert into t_consent values ('r7DelG', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','guardian','22501000-0000-0000-0000-000000000030','health_data', true)
));
insert into t_consent values ('r7KeepG', (
  select public.set_consent(
    '22101010-1010-1010-1010-101010101013','guardian','22501000-0000-0000-0000-000000000031','health_data', true)
));
reset role;

-- health_data aktif surumunu yayimla -> yukaridaki dort grant simdi "eski"
-- (text_version='v0-taslak' != aktif='v1.0-r7').
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('22101010-1010-1010-1010-101010101013','health_data','v1.0-r7','Test icerik r7.','dddddd22-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── ÖNCESİ (silmeden önce): dört öznenin dördü de stale listede ────────
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000030' and consent_type='health_data'),
  1, 'get_stale_consents (R7 oncesi): silinecek cocuk (R7Sil) stale listede VAR');                                          -- 94
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000031' and consent_type='health_data'),
  1, 'get_stale_consents (R7 oncesi): kalacak cocuk (R7Kal) stale listede VAR');                                            -- 95
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22501000-0000-0000-0000-000000000030' and consent_type='health_data'),
  1, 'get_stale_consents (R7 oncesi): silinecek veli (R7SilG) stale listede VAR');                                          -- 96
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22501000-0000-0000-0000-000000000031' and consent_type='health_data'),
  1, 'get_stale_consents (R7 oncesi): kalacak veli (R7KalG) stale listede VAR');                                            -- 97

reset role;
-- Soft-delete: cocuk R7Sil + veli R7SilG (superuser — RLS bypass; gercek
-- uygulama akisinda silme baska bir yolun/RPC'nin isi, burada yalniz DB
-- durumu simule edilir).
update children set deleted_at = now() where id = '22401000-0000-0000-0000-000000000030';
update guardians set deleted_at = now() where id = '22501000-0000-0000-0000-000000000030';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd22-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── SONRASI: R7 negatifi (silinen ikisi) + K4 pozitif esi (silinmeyen ikisi) ──
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000030' and consent_type='health_data'),
  0, 'get_stale_consents: soft-delete edilen cocuk (R7Sil) listeden DUSTU (R7 negatifi)');                                  -- 98
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22401000-0000-0000-0000-000000000031' and consent_type='health_data'),
  1, 'get_stale_consents: silinmemis kardes (R7Kal) hala listede VAR (K4 pozitif esi)');                                    -- 99
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22501000-0000-0000-0000-000000000030' and consent_type='health_data'),
  0, 'get_stale_consents: soft-delete edilen veli (R7SilG) listeden DUSTU (R7 negatifi, guardian ozne)');                   -- 100
select is(
  (select count(*)::int from public.get_stale_consents('22101010-1010-1010-1010-101010101013')
     where subject_id='22501000-0000-0000-0000-000000000031' and consent_type='health_data'),
  1, 'get_stale_consents: silinmemis diger veli (R7KalG) hala listede VAR (K4 pozitif esi, guardian ozne)');                -- 101

-- ── satır-sayısı sigortası: HER İKİ silinen öznenin rıza satırı da HALA
--    DURUYOR (silinmedi/degismedi, yalnizca calisma listesinden dustu) ──
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='child' and subject_id='22401000-0000-0000-0000-000000000030'
     and consent_type='health_data' and granted=true and revoked_at is null),
  1, 'get_stale_consents R7: cocugun riza satiri HALA DURUYOR (silinmedi, yalniz calisma listesinden dustu)');              -- 102
select is(
  (select count(*)::int from consents where organization_id='22101010-1010-1010-1010-101010101013'
     and subject_type='guardian' and subject_id='22501000-0000-0000-0000-000000000030'
     and consent_type='health_data' and granted=true and revoked_at is null),
  1, 'get_stale_consents R7: velinin riza satiri HALA DURUYOR (silinmedi, yalniz calisma listesinden dustu)');              -- 103
reset role;

select * from finish();
rollback;
