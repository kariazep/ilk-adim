-- Dalga 3 (sağlık & kayıt) Görev 5 — medication_logs + log_medication testleri.
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-5-brief.md
-- Adım 3 (assert listesi AYNEN) + iskelet: 31_child_health_profiles.sql
-- (iki-org + rol-daraltmalı RLS + "ayrı-policy-OR'lanır" kalıbı) ve
-- 20260805170000_saglik_rpc.sql'in pgTAP akışı (riza_yok → grant → başarı).
--
-- Dosya numarası: orkestratör devir notu — G1/G2/G4 hep 31_child_health_
-- profiles.sql'i genişletti (bkz. gorev-4-report.md Sapma #2), ANCAK
-- medication_logs GERÇEKTEN YENİ bir tablo (child_health_profiles'ın
-- devamı değil) — orkestratörün açık talimatı bu görevin YENİ bir "32_..."
-- dosyası açmasıydı; `ls supabase/tests/database/` ile çakışma OLMADIĞI
-- doğrulandı (son dosya 31_child_health_profiles.sql idi).

--
-- Y4-1 (2026-11-17, 20261117100000_y4_tasinanlar_kapilar.sql): log_medication'ın
-- rol kapısı `health.manage` iznine bağlandı — owner / admin artık ilaç kaydı
-- yazar; öğretmenin "yalnız kendi sınıfı" daraltması aynen kalır. plan(30) →
-- plan(34): eski (8) "owner rol kapısında yetkisiz" iddiası "owner rızasız
-- çocukta riza_yok" iddiasına döndü (sayı değişmedi); (8b) owner başka okulun
-- çocuğunda yetkisiz (+1); (14b) owner rızalı çocukta kaydeder + satır + audit
-- (+3).

begin;
create extension if not exists pgtap with schema extensions;
select plan(26); -- Y5-2: 34→33 — "veli KENDİ çocuğunun ilaç kaydını GÖRÜR" çıktı (medication_logs_guardian_select düştü); sondaki sıra numarası yorumları eski numarayı taşır · Y5-3: 33→33 — "öğretmen KENDİ sınıfının kaydını görür" ve "rıza VARKEN başarıyla kaydeder" (öğretmen) iddiaları olumsuza çevrildi; girdi / rıza kapısı iddialarını (eski 25, 26) ve başarılı kayıt fikstürünü owner çağırır (given_by beklentisi owner) · Y5-4b: 33→26 — öğretmen A32 ve veli A32'nin yedi iddiası (12, 13, 15, 23, 24, 27, 31) iki üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A32: owner (Y5-4b: teacher ve parent üyelikleri ile veli fikstürü
--   çıktı; teacher-a32 hesabı üyeliksiz kalır — fikstür kaydının given_by'ı).
-- Org B32: owner (izolasyon hedefi) — kendi sınıfı/çocuğu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa32-0000-0000-0000-000000000001','authenticated','authenticated','owner-a32@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb32-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a32@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd32-0000-0000-0000-000000000001','authenticated','authenticated','owner-b32@test.local', now());

insert into organizations (id, name, slug) values
  ('32101010-1010-1010-1010-101010101011','Okul A32','okul-a32-test'),
  ('32101010-1010-1010-1010-101010101012','Okul B32','okul-b32-test');

insert into organization_members (organization_id, user_id, role) values
  ('32101010-1010-1010-1010-101010101011','aaaaaa32-0000-0000-0000-000000000001','owner'),
  ('32101010-1010-1010-1010-101010101012','dddddd32-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('32201000-0000-0000-0000-000000000001','32101010-1010-1010-1010-101010101011','SinifA32-1','2026-2027'),
  ('32201000-0000-0000-0000-000000000002','32101010-1010-1010-1010-101010101011','SinifA32-2','2026-2027'),
  ('32201000-0000-0000-0000-000000000003','32101010-1010-1010-1010-101010101012','SinifB32-1','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('32401000-0000-0000-0000-000000000001','32101010-1010-1010-1010-101010101011','32201000-0000-0000-0000-000000000001','Cocuk32','Bir','2023-01-01'),
  ('32401000-0000-0000-0000-000000000002','32101010-1010-1010-1010-101010101011','32201000-0000-0000-0000-000000000002','Cocuk32','Iki','2023-02-02'),
  ('32401000-0000-0000-0000-000000000003','32101010-1010-1010-1010-101010101012','32201000-0000-0000-0000-000000000003','Cocuk32','Uc','2023-03-03');

-- Fixture doğrudan-insert (superuser, RLS bypass) — yapı/RLS testleri için;
-- RPC üzerinden gelen GERÇEK kayıt aşağıda (adım 20+) ayrıca eklenir.
insert into medication_logs (id, organization_id, child_id, medication, note, given_by, given_at) values
  ('32601000-0000-0000-0000-000000000001','32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001',
   'Ates Surubu','Fixture kaydi.','bbbbbb32-0000-0000-0000-000000000001', now() - interval '2 hours'),
  ('32601000-0000-0000-0000-000000000002','32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000002',
   'Oksuruk Surubu',null,'aaaaaa32-0000-0000-0000-000000000001', now() - interval '1 day'),
  ('32601000-0000-0000-0000-000000000003','32101010-1010-1010-1010-101010101012','32401000-0000-0000-0000-000000000003',
   'Alerji Ilaci',null,'dddddd32-0000-0000-0000-000000000001', now() - interval '5 hours');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','medication_logs','medication_logs tablosu var');                                                -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='medication_logs'),
  true, 'medication_logs RLS açık');                                                                                        -- 2
select has_column('public','medication_logs','organization_id','organization_id kolonu var');                               -- 3
select has_column('public','medication_logs','child_id','child_id kolonu var');                                             -- 4
select has_column('public','medication_logs','medication','medication kolonu var');                                         -- 5
select has_column('public','medication_logs','given_by','given_by kolonu var');                                             -- 6
select has_column('public','medication_logs','given_at','given_at kolonu var');                                             -- 7

-- ════════════════════════════════════════════════════════════════════
-- (2) Yapı: CHECK kısıtları (medication boş/aşırı uzun, note aşırı uzun
-- doğrudan tabloya reddedilir — savunma derinliği, RPC girdi kapısının
-- SQL-seviyesi aynası).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into medication_logs (organization_id, child_id, medication, given_by)
    values ('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001','   ','bbbbbb32-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: boş (yalnız boşluk) medication reddedilir');                                                       -- 8
select throws_ok(
  $$insert into medication_logs (organization_id, child_id, medication, note, given_by)
    values ('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001','Ilac',
            repeat('x', 501),'bbbbbb32-0000-0000-0000-000000000001')$$,
  '23514', null, 'check: 501 karakterlik note reddedilir');                                                                 -- 9

-- ════════════════════════════════════════════════════════════════════
-- (3) RLS SELECT — owner A32: org-A32'nin İKİ kaydını da görür, org-B32'yi
-- GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from medication_logs where organization_id='32101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A32''nın İKİ ilaç kaydını da görür');                                                           -- 10
select results_eq(
  $$select count(*)::int from medication_logs where organization_id='32101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A32, org-B32''in kaydını GÖRMEZ');                                                              -- 11
reset role;

-- (4)-(5) Y5-4b: öğretmen (12, 13) ve veli (15) görünürlük blokları rol dışı
-- üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (6) RLS SELECT — owner B32 (simetri): yalnız kendi org''unun kaydını görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from medication_logs where organization_id='32101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B32 kendi org''unun ilaç kaydını görür (simetri)');                                                 -- 16
select results_eq(
  $$select count(*)::int from medication_logs where organization_id='32101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B32 org-A32''in kayıtlarını GÖRMEZ (çapraz-kiracı izolasyon)');                                     -- 17
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (7) Değişmezlik: owner bile client'tan DOĞRUDAN insert/update/delete
-- yapamaz (yazma yolu yalnız log_medication RPC'si — migration yalnız
-- `grant select` verdi; UPDATE/DELETE için HİÇBİR policy/RPC yok — ret RLS
-- policy seviyesinde değil GRANT seviyesinde oluşuyor, child_
-- health_profiles İLE AYNI kalıp).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into medication_logs (organization_id, child_id, medication, given_by)
    values ('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001','Elle eklenen','aaaaaa32-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table medication_logs',
  'değişmezlik: owner bile medication_logs''e doğrudan INSERT edemez (grant seviyesinde)');                                -- 18
select throws_ok(
  $$update medication_logs set medication = 'elle degistirilmis' where id = '32601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table medication_logs',
  'değişmezlik: owner bile medication_logs''e doğrudan UPDATE edemez (grant seviyesinde)');                                -- 19
select throws_ok(
  $$delete from medication_logs where id = '32601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table medication_logs',
  'değişmezlik: owner bile medication_logs''ten doğrudan DELETE edemez (grant seviyesinde)');                              -- 20
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC: log_medication — ÜÇ KAPI + health_data rıza kapısı.
-- ════════════════════════════════════════════════════════════════════

-- (8) KAPI 1 (rol, Y4-1): owner `health.manage` ile rol kapısını GEÇER ve
-- sınıf daraltmasına takılmaz — rızasız çocuk2 (owner'ın sınıfı yok) için
-- hata rıza kapısından gelir: riza_yok.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000002','Parasetamol')$$,
  'P0001', 'riza_yok',
  'RPC log_medication: owner rol kapısını geçer, rızasız çocukta riza_yok');                                               -- 21

-- (8b) org-korelasyon: owner A32, kendi org'unu vererek B32'nin çocuğu
-- (çocuk3) için çağırırsa yetkisiz.
select throws_ok(
  $$select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000003','Parasetamol')$$,
  'P0001', 'yetkisiz',
  'RPC log_medication: owner başka okulun çocuğu için yetkisiz');                                                          -- 22
reset role;

-- (9)-(10) Y5-4b: veli (23) ve öğretmen (24) rol kapısı iddiaları rol dışı
-- üyelikle birlikte çıktı.

-- (11) KAPI 3 (girdi): 201 karakterlik ilaç adı → gecersiz_girdi. Çocuk1'in
-- HENÜZ health_data rızası YOK — bu test girdi kapısının rıza kapısından
-- ÖNCE geldiğini kanıtlar (aksi halde riza_yok görülürdü).
-- Y5-3 (20261209100000): öğretmen rol kapısında düştüğü için (11) ve (12)'yi
-- owner çağırır (F12 d; owner rol kapısını geçer, beklenen hatalar aynı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001', repeat('a', 201))$$,
  'P0001', 'gecersiz_girdi',
  'RPC log_medication: 201 karakterlik ilaç adı gecersiz_girdi (girdi kapısı rızadan ÖNCE)');                               -- 25

-- (12) RIZA KAPISI: geçerli girdi ama health_data rızası YOK → riza_yok.
select throws_ok(
  $$select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001','Parasetamol 500mg')$$,
  'P0001', 'riza_yok',
  'RPC log_medication: health_data rızası YOKKEN riza_yok ile reddeder (fail-closed)');                                    -- 26
reset role;

-- (13) health_data rızası VERİLİR (fixture-doğrudan insert — uçtan uca
-- set_consent zinciri 31_child_health_profiles.sql'de ZATEN kanıtlandı;
-- burada fixture basitliği tercih edilir, aynı devir notu).
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel) values
  ('32101010-1010-1010-1010-101010101011','child','32401000-0000-0000-0000-000000000001','health_data','v1.0-test',true,'aaaaaa32-0000-0000-0000-000000000001','panel');

-- (14) Başarılı kayıt (F12 d) owner çağrısıyla kurulur; uuid döner ve (15)-(17)
-- o satırı sınar. Y5-4b: öğretmenin "rıza VARKEN de yetkisiz" iddiası (27) rol
-- dışı üyelikle birlikte çıktı.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);

do $$
declare
  v_id uuid;
begin
  select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001',
    'Parasetamol 500mg', 'Ateşi 38 idi.') into v_id;
  if v_id is null then
    raise exception 'log_medication uuid dönmedi';
  end if;
  perform set_config('pgtap.medication_log_id', v_id::text, false);
end;
$$;
reset role;

-- (15) inserted satırın alanları doğrulanır (medication/note/child_id/given_by).
-- Y5-3: kaydı owner yazdığı için given_by owner'dır (önceden öğretmen).
select results_eq(
  format($$select medication, note, child_id, given_by from medication_logs where id = %L$$,
    current_setting('pgtap.medication_log_id')::uuid),
  $$values ('Parasetamol 500mg'::text, 'Ateşi 38 idi.'::text,
            '32401000-0000-0000-0000-000000000001'::uuid, 'aaaaaa32-0000-0000-0000-000000000001'::uuid)$$,
  'log_medication: medication_logs satırı DOĞRU alanlarla eklendi');                                                       -- 28

-- (16) audit_log satırı yazıldı (action=medication.given, entity_id=dönen id).
select results_eq(
  format($$select count(*)::int from audit_log where organization_id='32101010-1010-1010-1010-101010101011'
      and action='medication.given' and entity_id=%L$$,
    current_setting('pgtap.medication_log_id')::uuid),
  array[1], 'log_medication: audit_log''a medication.given satırı YAZILDI');                                               -- 29

-- (17) audit diff PHI taşımaz (yalnız child_id — TASARIM KARARI 4).
select results_eq(
  format($$select diff from audit_log where organization_id='32101010-1010-1010-1010-101010101011'
      and action='medication.given' and entity_id=%L$$,
    current_setting('pgtap.medication_log_id')::uuid),
  $$values ('{"child_id": "32401000-0000-0000-0000-000000000001"}'::jsonb)$$,
  'log_medication: audit diff yalnız child_id taşır (ilaç adı/notu SIZMAZ)');                                              -- 30

-- (18) Y5-4b: öğretmenin org-parametre karışıklığı iddiası (31) rol dışı
-- üyelikle birlikte çıktı; org-korelasyon karşılığı (8b) owner ile ölçülür.

-- (19) Y4-1: owner rızalı çocuk1 için ilaç kaydı yazar (sınıf daraltması
-- owner'a uygulanmaz); satır given_by=owner ile eklenir ve medication.given
-- audit satırı yazılır.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.log_medication('32101010-1010-1010-1010-101010101011','32401000-0000-0000-0000-000000000001','Ibuprofen 100mg')$$,
  'RPC log_medication: owner rızalı çocukta ilaç kaydı yazar');                                                             -- 32
reset role;

select results_eq(
  $$select count(*)::int from medication_logs
     where child_id='32401000-0000-0000-0000-000000000001' and medication='Ibuprofen 100mg'
       and given_by='aaaaaa32-0000-0000-0000-000000000001'$$,
  array[1], 'log_medication: owner kaydı given_by=owner ile eklendi');                                                     -- 33

select results_eq(
  $$select count(*)::int from audit_log
     where organization_id='32101010-1010-1010-1010-101010101011' and action='medication.given'
       and actor_id='aaaaaa32-0000-0000-0000-000000000001'
       and entity_id in (select id from medication_logs
                          where medication='Ibuprofen 100mg' and given_by='aaaaaa32-0000-0000-0000-000000000001')$$,
  array[1], 'log_medication: owner kaydı için audit_log''a medication.given satırı YAZILDI');                              -- 34

select * from finish();
rollback;
