begin;
create extension if not exists pgtap with schema extensions;
select plan(109); -- Y5-4b: 114→109 — rol dışı üyelik süpürmesi: öğretmen / veli / muhasebe üyelikleri ile (24), (31), (59), (60), (61) silindi; sigorta#0 (1) beklenen değeri 5→3 · Y3-2a: 121→119 — Z bölümünün iki önek muafiyeti iddiası (#118, #119) çıktı · Y3-4a: 119→118 — mfa_aal2_kapisi varlık iddiası (#13) düştü · Y5-2: 118→114 — get_child_health_summary veli dalı düştü, F bölümünün dört iddiası (32-35) kalktı; health.viewed sayımları (39, 43, 46, 48) birer eksik; (51)-(52) log_data_export çağıranı veli yerine owner · Y5-3: 114→114 — öğretmen-of-child health.viewed olumlusu (31) yetkisiz'e çevrildi; health.viewed sayımları (39, 43, 46, 48) birer eksik

-- G26 Bölüm 7 Görev 1 — audit_log değiştirilemezlik sigortasının (D1)
-- pgTAP bekçisi. Kaynak: G26 Bölüm 7 Görev 1 görev kartı (Opus) §2.2.
-- Kaynak migration: 20260822100000_g26_erisim_log_sigorta.sql.
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA org kapsamlı
-- organization_members satır-sayısı sigortası var (sigorta #0).
--
-- ⚠ Policy envanteri DİKKAT: audit_log'da BUGÜN TEK policy var —
-- `audit_log_select` (PERMISSIVE, SELECT, 20260808110000_merkez_policyler_a.sql).
-- Eskiden ikinci bir RESTRICTIVE policy daha vardı (`for all`; G25'in kör DO döngüsü
-- RLS'li HER tabloya ekliyordu): `mfa_aal2_kapisi`, politika katmanı silindi (Y3-4a).
--
-- Fikstür: org A74 (owner+admin+teacher+veli, hepsi status='active') + org
-- B74 (owner, çapraz-kiracı hedefi). `profiles` satırları BU GÖREVDE dolu
-- kurulur (G3'ün aktör-adı çözümü için gerekecek; full_name not null) —
-- `handle_new_user()` trigger'ı (20260727214711_platform.sql:161-171)
-- `auth.users` insert'inde OTOMATİK profil satırı açar, bu yüzden ayrı bir
-- `insert into profiles` YAZILMAZ (duplicate key olurdu); full_name
-- `raw_user_meta_data->>'full_name'` üzerinden verilir (kalıp:
-- 37_staff_members.sql:370-372). Fikstür G2/G3/G4 tarafından AYNI önekle
-- genişletilecek şekilde kurulur. Üç ham audit_log satırı: org A74'te 2
-- (owner'ın child.created'ı + admin'in member.role_changed'ı), org B74'te 1
-- (owner'ın child.created'ı).
--
-- UUID öneki (dosya no 74): org A74 74101010-…-101011, org B74 …-101012;
-- owner A74 aaaaaa74…, admin A74 bbbbbb74…, owner B74 dddddd74… (Y5-4b:
-- teacher A74 cccccc74… ve veli A74 eeeeee74… kalktı).
--
-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 7 Görev 2 (bu dosyayı genişletti) — okuma loglama
-- (`health.viewed`) + IP dar dolumu (D2/D3) bekçileri. Kaynak: G26 Bölüm 7
-- Görev 2 görev kartı (Opus) §2.3 + §0 (Görev 1 inceleme devri). Bu görev
-- İKİ Görev 1 devir bulgusunu da kapattı (assert 16-19 + GUC temizliği,
-- aşağıda ilgili yerlerde işaretli) VE fikstürü sınıf/iki çocuk/sağlık
-- profili/veli ile genişletti (Bölüm E-K).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa74-0000-0000-0000-000000000001','authenticated','authenticated','owner-a74@test.local','{"full_name":"Owner A74"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb74-0000-0000-0000-000000000001','authenticated','authenticated','admin-a74@test.local','{"full_name":"Admin A74"}'::jsonb, now()),
  ('00000000-0000-0000-0000-000000000000','dddddd74-0000-0000-0000-000000000001','authenticated','authenticated','owner-b74@test.local','{"full_name":"Owner B74"}'::jsonb, now());

insert into organizations (id, name, slug) values
  ('74101010-1010-1010-1010-101010101011','Okul A74','okul-a74-test'),
  ('74101010-1010-1010-1010-101010101012','Okul B74','okul-b74-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','owner','active'),
  ('74101010-1010-1010-1010-101010101011','bbbbbb74-0000-0000-0000-000000000001','admin','active'),
  ('74101010-1010-1010-1010-101010101012','dddddd74-0000-0000-0000-000000000001','owner','active');

-- Ham audit_log satırları — org A74'te 2, org B74'te 1.
insert into audit_log (organization_id, actor_id, action, entity_type, diff) values
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','child.created','child','{}'::jsonb),
  ('74101010-1010-1010-1010-101010101011','bbbbbb74-0000-0000-0000-000000000001','member.role_changed','member','{}'::jsonb),
  ('74101010-1010-1010-1010-101010101012','dddddd74-0000-0000-0000-000000000001','child.created','child','{}'::jsonb);

-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği).
select results_eq(
  $$select count(*)::int from organization_members
     where organization_id in ('74101010-1010-1010-1010-101010101011','74101010-1010-1010-1010-101010101012')$$,
  array[3], 'sigorta#0: fikstur sonrasi organization_members satir sayisi 3 (Y5-4b: 5->3, teacher ve veli uyelikleri kalkti)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. ACL negatifleri + K4 pozitifleri (postgres rolü, has_table_privilege
--    rol-bağımsız katalog sorgusu).
-- ════════════════════════════════════════════════════════════════════

select is(has_table_privilege('anon','public.audit_log','INSERT'), false,
  'ACL: anon audit_log a INSERT edemez'); -- 2

select is(has_table_privilege('anon','public.audit_log','UPDATE'), false,
  'ACL: anon audit_log u UPDATE edemez'); -- 3

select is(has_table_privilege('anon','public.audit_log','DELETE'), false,
  'ACL: anon audit_log dan DELETE edemez'); -- 4

select is(has_table_privilege('authenticated','public.audit_log','INSERT'), false,
  'ACL: authenticated audit_log a INSERT edemez'); -- 5

select is(has_table_privilege('authenticated','public.audit_log','UPDATE'), false,
  'ACL: authenticated audit_log u UPDATE edemez'); -- 6

select is(has_table_privilege('authenticated','public.audit_log','DELETE'), false,
  'ACL: authenticated audit_log dan DELETE edemez'); -- 7

-- K4 pozitif eşi (assert 2-7'nin) — SELECT KALDI, revoke yazma
-- komutlarını hedefledi.
select is(has_table_privilege('authenticated','public.audit_log','SELECT'), true,
  'K4 pozitif esi: authenticated audit_log i HALA SELECT edebilir (SELECT KALDI)'); -- 8

-- K4 pozitif eşi — service_role MUAFIYETI, revoke yalniz public/anon/
-- authenticated i hedefledi.
select is(has_table_privilege('service_role','public.audit_log','INSERT'), true,
  'K4 pozitif esi: service_role audit_log a HALA INSERT edebilir (revoke service_role u hedeflemedi)'); -- 9

-- ════════════════════════════════════════════════════════════════════
-- B. Policy envanteri — TEK policy var (audit_log_select), yazma komutlu
--    PERMISSIVE policy YOK. (İkinci policy mfa_aal2_kapisi silindi (Y3-4a).)
-- ════════════════════════════════════════════════════════════════════

select is(
  (select array_agg(policyname::text order by policyname) from pg_policies
     where schemaname='public' and tablename='audit_log'),
  array['audit_log_select']::text[],
  'policy envanteri: audit_log uzerinde TAM OLARAK bir policy var (audit_log_select)'); -- 10

select is(
  (select count(*)::int from pg_policies
     where schemaname='public' and tablename='audit_log'
       and permissive='PERMISSIVE' and cmd in ('INSERT','UPDATE','DELETE')),
  0,
  'policy envanteri: audit_log uzerinde yazma komutlu (INSERT/UPDATE/DELETE) PERMISSIVE policy sayisi 0'); -- 11

-- K4 pozitif esi — audit_log_select hala dogru sekilde tanimli.
select ok(
  exists(select 1 from pg_policies where schemaname='public' and tablename='audit_log'
           and policyname='audit_log_select' and cmd='SELECT' and permissive='PERMISSIVE'),
  'K4 pozitif esi: audit_log_select cmd=SELECT permissive=PERMISSIVE'); -- 12

-- (13) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- C. Trigger kanıtı (postgres rolünde — superuser'da BİLE geçmez).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$update audit_log set action='x'
     where id = (select id from audit_log
                  where organization_id='74101010-1010-1010-1010-101010101011'
                    and action='child.created' limit 1)$$,
  'P0001', 'audit_log_degistirilemez',
  'trigger: postgres rolu bile audit_log satirinin action ini degistiremez'); -- 14

select throws_ok(
  $$update audit_log set diff = '{}'::jsonb
     where organization_id='74101010-1010-1010-1010-101010101011'$$,
  'P0001', 'audit_log_degistirilemez',
  'trigger: kolon fark etmez, satir-bazli BEFORE UPDATE ayni hatayla reddeder'); -- 15

-- K4 pozitif esi — trigger yalniz UPDATE e dokunuyor, INSERT serbest.
-- (Görev 1 devri (c) — katalog-dışı 'g26.test.trigger_gecici' yerine gerçek
-- katalog anahtarı 'child.created'; entity_type='test' eşsiz işaretleyici
-- olarak kalır, aşağıdaki DELETE bu satırı hedefler.)
select lives_ok(
  $$insert into audit_log (organization_id, actor_id, action, entity_type, diff)
     values ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001',
             'child.created','test','{}'::jsonb)$$,
  'K4 pozitif esi: postgres rolu audit_log a INSERT yapabilir (trigger INSERT e dokunmuyor)'); -- 16

-- K4 pozitif esi — DELETE trigger'i YOK, imha (purge) meşru silmedir,
-- değiştirme değildir (D1/D6 ayrımı) — G4'ün purge_audit_log yolu bu
-- assert'e dayanır. (Görev 1 devri (c) — sertleştirildi: `lives_ok` yerine
-- silinen satır sayısını doğrudan sayan `results_eq` — `lives_ok` 0 satır
-- eşleşmesinde de geçerdi.)
select results_eq(
  $$with removed as (
      delete from audit_log
       where action='child.created' and entity_type='test'
      returning id)
    select count(*)::int from removed$$,
  array[1],
  'K4 pozitif esi: postgres rolu az once eklenen satiri SILEBILIR (DELETE trigger i YOK -- imha != degistirme; silinen satir sayisi=1)'); -- 17

-- ════════════════════════════════════════════════════════════════════
-- D. PostgREST rolüyle reddediliş (RLS/ACL üstü, gerçek istemci yolu).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$update audit_log set action='x' where organization_id='74101010-1010-1010-1010-101010101011'$$,
  '42501', 'permission denied for table audit_log',
  'postgREST: owner A74 audit_log u UPDATE edemez (ACL revoke)'); -- 18

select throws_ok(
  $$delete from audit_log where organization_id='74101010-1010-1010-1010-101010101011'$$,
  '42501', 'permission denied for table audit_log',
  'postgREST: owner A74 audit_log dan DELETE edemez (ACL revoke)'); -- 19

-- Görev 1 devri (c) — katalog-dışı 'test.insert.reddedilir' yerine gerçek
-- katalog anahtarı 'child.created' (bu çağrı zaten 42501 ile ACL seviyesinde
-- düşer, action katalog kontrolüne hiç varmaz — literal değişimi yalnız
-- fikstür hijyeni).
select throws_ok(
  $$insert into audit_log (organization_id, actor_id, action)
     values ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','child.created')$$,
  '42501', 'permission denied for table audit_log',
  'postgREST: owner A74 audit_log a INSERT edemez (ACL revoke)'); -- 20

-- K4 pozitif esi — owner A74 kendi org unun audit_log satirlarini GORUR.
select results_eq(
  $$select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011'$$,
  array[2],
  'postgREST K4 pozitif esi: owner A74 org A74 audit_log inda 2 satir gorur'); -- 21

-- admin de gorur (audit_log_select org.admin -> owner+admin) — reset role
-- ile ayni oturumda rol degistir.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011'$$,
  array[2],
  'postgREST K4 pozitif esi: admin A74 org A74 audit_log inda AYNI 2 satiri gorur'); -- 22

-- Org izolasyonu (negatif) — owner B74 JWT siyle org A74 satirlarinin
-- sayisi 0.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011'$$,
  array[0],
  'postgREST org izolasyonu: owner B74 org A74 audit_log unu GOREMEZ (0 satir)'); -- 23

-- Y5-4b: (24) teacher A74 yetkisiz rol negatifi silindi.
reset role;

-- ⚠ Görev 1 inceleme devri (b) — D1'in "service_role DAHİL" iddiasının
-- ampirik kanıtı. Bloğun BURAYA (D bloğunun TÜM assert'lerinden SONRA)
-- konması BİLİNÇLİDİR: aşağıdaki INSERT fikstüre KALICI bir satır ekler
-- (org A74 audit_log sayısı 2 → 3) — D bloğundaki `results_eq(...
-- array[2] ...)` assert'leri (-- 21, -- 22) BU BLOKTAN ÖNCE koştuğu için
-- etkilenmiyor. service_role'ün audit_log'da UPDATE yetkisi VAR
-- (20260727223254:186 `grant all on all tables`; Görev 1'in revoke'u onu
-- hedeflemedi) ve RLS'i baypas eder — yani trigger'a GERÇEKTEN varır.
-- Trigger fonksiyonuna EXECUTE grant'i OLMAMASINA rağmen tetikleyici
-- ateşlenir (Postgres trigger çalıştırırken EXECUTE ACL'ini yeniden
-- denetlemez) — bu assert o varsayımı kanıta çevirir.
set local role service_role;

select throws_ok(
  $$update audit_log set action='x'
     where organization_id='74101010-1010-1010-1010-101010101011'$$,
  'P0001', 'audit_log_degistirilemez',
  'trigger: service_role BILE audit_log satirini degistiremez (D1 -- ACL ustu tetikleyici)'); -- 25

-- K4 pozitif eşi — service_role'ün yazma yolu KAPANMADI, yalnız DEĞİŞTİRME kapandı.
select lives_ok(
  $$insert into audit_log (organization_id, actor_id, action, entity_type, diff)
     values ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001',
             'child.created','child','{}'::jsonb)$$,
  'K4 pozitif esi: service_role audit_log a HALA INSERT edebilir (trigger yalniz UPDATE i kesiyor)'); -- 26

reset role;

-- ⚠ GUC temizliği (Görev 1 inceleme devri (a)): `set_config(..., true)`
-- transaction-yereldir ve SONRAKİ bloklara SIZAR. Bu satır olmadan aşağıdaki
-- Görev 2 assert'leri postgres rolünde teacher A74'ün uid'iyle koşardı.
-- Yazılı ders: 22_consents.sql Bölüm B (IP — request.headers GUC'u).
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 7 Görev 2 — fikstür genişlemesi: sınıf + iki çocuk (hedef
-- ...0001, kontrol ...0002) + hedef için child_health_profiles
-- (special_condition DOLU) + veli A74 (Y5-2'ye dek guardians.user_id=eeeeee74) +
-- child_guardians bağı (veli↔hedef). Kontrol çocuğun child_health_profiles
-- satırı YOK (boş-profil dalı testi için, Bölüm G). health_data rızası
-- hedef çocukta BAŞTA YOK (Bölüm F'de verilecek). Emsal: 31_child_health_
-- profiles.sql (sağlık fikstürü) + 73_g26_haklar.sql (kullanıcı/org kalıbı).
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year) values
  ('74201000-0000-0000-0000-000000000001','74101010-1010-1010-1010-101010101011','SinifA74','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('74401000-0000-0000-0000-000000000001','74101010-1010-1010-1010-101010101011','74201000-0000-0000-0000-000000000001','Cocuk74','Hedef','2023-01-01'),
  ('74401000-0000-0000-0000-000000000002','74101010-1010-1010-1010-101010101011',null,'Cocuk74','Kontrol','2023-02-02');

insert into child_health_profiles (id, organization_id, child_id, special_condition, updated_by) values
  ('74601000-0000-0000-0000-000000000001','74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001',
   'Astim var, nobetci ogretmen bilgilendirildi.','aaaaaa74-0000-0000-0000-000000000001');

insert into guardians (id, organization_id, full_name, phone) values
  ('74501000-0000-0000-0000-000000000001','74101010-1010-1010-1010-101010101011','Veli74 Bir','05557400001');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001','74501000-0000-0000-0000-000000000001','anne',true);

-- ════════════════════════════════════════════════════════════════════
-- E. health.viewed — staff dalı (owner + teacher-of-child).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'),
  1, 'health.viewed: owner A74 hedef cocugu okudu, audit satiri 1'); -- 27

select results_eq(
  $$select entity_type, entity_id, actor_id from audit_log
     where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'$$,
  $$values ('child'::text, '74401000-0000-0000-0000-000000000001'::uuid, 'aaaaaa74-0000-0000-0000-000000000001'::uuid)$$,
  'health.viewed: satirin entity_type=child, entity_id=hedef cocuk, actor_id=owner A74'); -- 28

select ok(
  (select diff = jsonb_build_object('kaynak','ozet') from audit_log
     where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
       and actor_id='aaaaaa74-0000-0000-0000-000000000001'),
  'health.viewed: diff KAPALI anahtar kumesi -- yalniz {"kaynak":"ozet"} (deger/ad/riza_var SIZMAZ)'); -- 29

select ok(
  (select diff::text not like '%Astim var%' from audit_log
     where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
       and actor_id='aaaaaa74-0000-0000-0000-000000000001'),
  'health.viewed: PII yoklugu -- okunan special_condition METNI diff e SIZMADI'); -- 30

-- Y5-3: get_child_health_summary öğretmen dalı düştü — sınıfına bağlı öğretmen de yetkisiz
-- düşer ve satır yazılmaz; sonraki health.viewed sayımları (39, 43, 46, 48) birer eksik.
-- Y5-4b: (31) teacher-of-child iddiası silindi.

-- ════════════════════════════════════════════════════════════════════
-- F. health.viewed — veli dalı. Y5-2: get_child_health_summary veli dalı
-- düştü; veli çağrılarını ve onların log etkisini ölçen (32)-(35) iddiaları
-- kalktı. Rıza satırı sonraki bölümlerin fikstürü olarak durur. Veli satırı
-- artık yazılmadığı için sonraki health.viewed sayımları birer eksik.
-- ════════════════════════════════════════════════════════════════════

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel) values
  ('74101010-1010-1010-1010-101010101011','child','74401000-0000-0000-0000-000000000001','health_data','v0-taslak',true,'aaaaaa74-0000-0000-0000-000000000001','panel');

-- ════════════════════════════════════════════════════════════════════
-- G. Boş profil dalı (KRİTİK — dal-tabanlı log kanıtı, DEĞERE göre DEĞİL).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000002')),
  '{"special_condition": null, "riza_var": false}'::jsonb,
  'health.viewed: owner, child_health_profiles satiri OLMAYAN kontrol cocugu icin special_condition NULL doner'); -- 36
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     and entity_id='74401000-0000-0000-0000-000000000002'),
  1, 'health.viewed: bos-profilli cocuga erisim YINE LOGLANDI (log DALA gore, DEGERE gore DEGIL)'); -- 37

-- ════════════════════════════════════════════════════════════════════
-- H. Yetkisiz dallarda satır yok.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_child_health_summary('74101010-1010-1010-1010-101010101012','74401000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz',
  'health.viewed: owner B74 kendi org unu (B74) vererek org A74 nin cocugunu hedeflerse yetkisiz (capraz-kiraci guard)'); -- 38
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'),
  2, 'health.viewed: yetkisiz deneme sonrasi toplam satir sayisi DEGISMEDI (hala 2)'); -- 39

-- ════════════════════════════════════════════════════════════════════
-- I. IP dolumu (request_ip) — dört tuzak + tek değer + zincir.
-- ⚠ ZORUNLU: her IP blogunun SONUNDA request.headers GUC u temizlenir
--   (transaction-yerel, SONRAKİ assert'lere SIZAR — 22_consents.sql Bölüm B
--   dersi). Emsal blok: 22_consents.sql Bölüm B.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Tek değer.
select set_config('request.headers','{"x-forwarded-for":"203.0.113.74"}', true);
select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     order by id desc limit 1),
  '203.0.113.74'::inet,
  'request_ip: tek degerli x-forwarded-for en yeni health.viewed satirina yazildi'); -- 40
select set_config('request.headers','',true);

-- Zincir — İLK değer alınır.
select set_config('request.headers','{"x-forwarded-for":"203.0.113.74, 10.0.0.1"}', true);
select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     order by id desc limit 1),
  '203.0.113.74'::inet,
  'request_ip: zincirli x-forwarded-for -- ILK deger alinir (ikincisi DEGIL)'); -- 41
select set_config('request.headers','',true);

-- Başlık yok (boş) — fail-open, çağrı düşmez, satır yine yazılır, ip null.
select set_config('request.headers','',true);
select lives_ok(
  $$select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001')$$,
  'request_ip: baslik YOKKEN cagri hata FIRLATMAZ (fail-open)'); -- 42
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'),
  5, 'request_ip: baslik YOKKEN de health.viewed satiri YINE yazildi (4 -> 5)'); -- 43
select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     order by id desc limit 1),
  null::inet, 'request_ip: baslik YOKKEN ip null yazildi'); -- 44

-- Geçersiz inet.
select set_config('request.headers','{"x-forwarded-for":"not-an-ip"}', true);
select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     order by id desc limit 1),
  null::inet, 'request_ip: gecersiz IP degeri -> ip null yazildi'); -- 45
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'),
  6, 'request_ip: gecersiz IP degeriyle de health.viewed satiri var (5 -> 6)'); -- 46
select set_config('request.headers','',true);

-- Bozuk JSON.
select set_config('request.headers','bozuk', true);
select public.get_child_health_summary('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'
     order by id desc limit 1),
  null::inet, 'request_ip: bozuk JSON basligi -> ip null yazildi'); -- 47
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='health.viewed'),
  7, 'request_ip: bozuk JSON basligiyla da health.viewed satiri var (6 -> 7)'); -- 48

select set_config('request.headers','',true);
reset role;

-- ════════════════════════════════════════════════════════════════════
-- J. log_pii_view / log_data_export IP regresyonu + kapı sırası kanıtı.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('request.headers','{"x-forwarded-for":"198.51.100.74"}', true);
select public.log_pii_view('74101010-1010-1010-1010-101010101011','child','74401000-0000-0000-0000-000000000001','guardian_phone');
reset role;

select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='pii.viewed'
     order by id desc limit 1),
  '198.51.100.74'::inet, 'request_ip regresyonu: log_pii_view (owner ile) satirinin ip si dolu'); -- 49

select results_eq(
  $$select array(select jsonb_object_keys(diff) order by 1)
      from audit_log
     where organization_id='74101010-1010-1010-1010-101010101011' and action='pii.viewed'
     order by id desc limit 1$$,
  $$values (array['entity_type','field']::text[])$$,
  'K4 pozitif esi: log_pii_view diff anahtar kumesi DEGISMEDI (entity_type+field)'); -- 50

-- Y5-2: log_data_export veli zinciri düştü; çağıran veli yerine owner A74
-- (yönetici dalı, p_child_id dolu) — ölçülen IP ve diff anahtarı aynı.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.log_data_export('74101010-1010-1010-1010-101010101011','74401000-0000-0000-0000-000000000001');
reset role;

select is(
  (select ip from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='data.exported'
     order by id desc limit 1),
  '198.51.100.74'::inet, 'request_ip regresyonu: log_data_export (owner ile) satirinin ip si dolu (ayni GUC hala aktif)'); -- 51

select results_eq(
  $$select array(select jsonb_object_keys(diff) order by 1)
      from audit_log
     where organization_id='74101010-1010-1010-1010-101010101011' and action='data.exported'
     order by id desc limit 1$$,
  $$values (array['kapsam']::text[])$$,
  'K4 pozitif esi: log_data_export diff anahtar kumesi DEGISMEDI (kapsam)'); -- 52

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.log_pii_view('74101010-1010-1010-1010-101010101011','child','74401000-0000-0000-0000-000000000001','telefon-gecersiz')$$,
  'P0001', 'gecersiz_girdi',
  'kapi sirasi regresyonu: log_pii_view gecersiz p_field ile hala gecersiz_girdi firlatiyor (kapi sirasina DOKUNULMADI)'); -- 53
select set_config('request.headers','',true);
reset role;

-- ════════════════════════════════════════════════════════════════════
-- K. request_ip ACL.
-- ════════════════════════════════════════════════════════════════════

select is(has_function_privilege('anon','public.request_ip()','execute'),
  false, 'ACL: anon request_ip cagiramaz'); -- 54
select is(has_function_privilege('authenticated','public.request_ip()','execute'),
  true, 'K4 pozitif esi: authenticated request_ip cagirabilir'); -- 55

-- ⚠ GUC temizliği (Görev 2 inceleme devri): J bloğu request.jwt.claims'i SET
-- bırakıyor. Yazılı ders: 22_consents.sql Bölüm B. Bu disiplin artık
-- dosyanın KALICI kuralıdır: her blok kendi GUC'unu temizler.
select set_config('request.jwt.claims','',true);
select set_config('request.headers','',true);

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 7 Görev 3 (bu dosyayı genişletti) — get_audit_entries DEFINER
-- listeleme RPC'sinin bekçisi ("İşlem ve Erişim Kayıtları" ekranı). Kaynak:
-- G26 Bölüm 7 Görev 3 görev kartı (Opus) §3. Fikstür genişlemesi: accounting
-- A74 (org.audit'in YALNIZ owner'a açık olduğunu sınamak için — G55 Dalga 4) + profilsiz
-- bir aktör (22222274… — auth.users insert + `delete from profiles` yoluyla;
-- doğrudan-insert yolu on_auth_user_created trigger'ı yüzünden imkânsız, G1
-- incelemesi devri — kart §3 UYARI) + 60 satırlık bir sayfalama kümesi
-- (action='staff.saved', üç aktör dalına bölünmüş) + dört sabit-tarihli
-- sınır satırı (Ocak 2026, tarih filtresi testleri için — diğer TÜM fikstür
-- satırları `now()`-bağıl yani Ağustos 2026'da, bu dördü onlardan doğal
-- olarak İZOLEDİR).
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: L bloğunun accounting negatifi için açılan ffffff74 kullanıcısı ve üyeliği silindi.

-- Profilsiz aktör — R bloğunun "profili OLMAYAN"
-- dalı. `handle_new_user()` trigger'ı (20260727214711_platform.sql:161-171)
-- HER `auth.users` insert'inde OTOMATİK bir `profiles` satırı açtığından bu
-- dal doğrudan-insert ile KURULAMAZ — önce normal ekle, ARDINDAN açıkça sil;
-- silme sonrası bir sigorta assert'i (aksi halde bu dal sessizce "profil var"
-- durumunu test eder).
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','22222274-0000-0000-0000-000000000001','authenticated','authenticated','profilsiz-a74@test.local','{"full_name":"Profilsiz A74"}'::jsonb, now());
delete from profiles where id = '22222274-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from profiles where id='22222274-0000-0000-0000-000000000001'),
  0, 'sigorta: profilsiz aktorun profiles satiri gercekten YOK (silme basarili)'); -- 56

-- Dört sabit-tarihli sınır satırı (Ocak 2026) — tarih filtresi testleri.
insert into audit_log (organization_id, actor_id, action, entity_type, diff, created_at) values
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','expense.saved','expense','{}'::jsonb, '2026-01-10 12:00:00+03'),
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','expense.saved','expense','{}'::jsonb, '2026-01-15 12:00:00+03'),
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','expense.saved','expense','{}'::jsonb, '2026-01-18 23:00:00+03'),
  ('74101010-1010-1010-1010-101010101011','aaaaaa74-0000-0000-0000-000000000001','expense.saved','expense','{}'::jsonb, '2026-01-20 12:00:00+03');

-- 60 satırlık sayfalama kümesi — org A74, action='staff.saved' (bu dosyada
-- daha önce KULLANILMAMIŞ, sayfalama testini diğer aksiyonlardan izole eder).
-- created_at AÇIKÇA farklılaştırılır (now() transaction içinde SABİTTİR —
-- 72_g26_saklama.sql'in backdate fikstürleri dersi); i=1 EN YENİ (now()-1s),
-- i=60 EN ESKİ (now()-60s). Aktör dağılımı: 1-40 owner A74 (profili VAR),
-- 41-50 profilsiz aktör (profili YOK), 51-60 actor_id NULL (cron benzeri).
insert into audit_log (organization_id, actor_id, action, entity_type, diff, created_at)
select '74101010-1010-1010-1010-101010101011',
       case
         when i <= 40 then 'aaaaaa74-0000-0000-0000-000000000001'::uuid
         when i <= 50 then '22222274-0000-0000-0000-000000000001'::uuid
         else null
       end,
       'staff.saved', 'staff_member', '{}'::jsonb,
       now() - (i || ' hours')::interval
  from generate_series(1, 60) as i;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011' and action='staff.saved'),
  60, 'sigorta: sayfalama kumesi org A74 icin TAM 60 satir'); -- 57

-- ════════════════════════════════════════════════════════════════════
-- L. Exec kapısı (negatifler + K4 pozitifi).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011'))$$,
  'P0001', 'yetkisiz',
  'get_audit_entries: admin A74 -> yetkisiz (org.audit YALNIZ owner - G55)'); -- 58
reset role;

-- Y5-4b: (59) teacher, (60) accounting, (61) veli iddiaları silindi.

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011'))$$,
  'K4 pozitif esi: owner A74 -> lives_ok'); -- 62
reset role;

select is(has_function_privilege('anon','public.get_audit_entries(jsonb)','execute'),
  false, 'ACL: anon get_audit_entries cagiramaz'); -- 63
select is(has_function_privilege('authenticated','public.get_audit_entries(jsonb)','execute'),
  true, 'K4 pozitif esi: authenticated get_audit_entries cagirabilir'); -- 64

-- ════════════════════════════════════════════════════════════════════
-- M. Org izolasyonu.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select ok(
  not exists (
    select 1 from public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011')) g
     where g.id in (select id from audit_log where organization_id='74101010-1010-1010-1010-101010101012')
  ),
  'M: owner A74 cagrisinda donen satirlarin hicbiri org B74e ait DEGIL'); -- 65
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd74-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011'))$$,
  'P0001', 'yetkisiz',
  'M: owner B74, organization_id=A74 vererek cagirirsa yetkisiz (capraz-kiraci guard)'); -- 66
reset role;

-- ════════════════════════════════════════════════════════════════════
-- N. `diff` DÖNMÜYOR — kolon listesi assert'i.
-- ════════════════════════════════════════════════════════════════════

select ok(
  pg_get_function_result('public.get_audit_entries(jsonb)'::regprocedure) not like '%diff%',
  'N: get_audit_entries donus tipinde diff GECMIYOR'); -- 67

select ok(
  pg_get_function_result('public.get_audit_entries(jsonb)'::regprocedure) like '%aktor_ad%'
  and pg_get_function_result('public.get_audit_entries(jsonb)'::regprocedure) like '%aktor_var%'
  and pg_get_function_result('public.get_audit_entries(jsonb)'::regprocedure) like '%ip%',
  'K4 pozitif esi: ayni metin aktor_ad, aktor_var VE ip iceriyor'); -- 68

-- ════════════════════════════════════════════════════════════════════
-- O. Filtre doğruluğu.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select bool_and(g.action = 'health.viewed')
     from public.get_audit_entries(jsonb_build_object(
       'organization_id','74101010-1010-1010-1010-101010101011','islem','health.viewed')) g),
  'O: islem=health.viewed filtresi yalniz o aksiyonu dondurur'); -- 69

select lives_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011','islem','bilinmeyen.aksiyon'))$$,
  'O: katalog-disi islem degeri hata FIRLATMAZ'); -- 70
select is(
  (select count(*)::int from public.get_audit_entries(jsonb_build_object(
     'organization_id','74101010-1010-1010-1010-101010101011','islem','bilinmeyen.aksiyon'))),
  0, 'O: katalog-disi islem degeri 0 satir dondurur'); -- 71

-- baslangic/bitis araligi: esik-ici DONER, esik-disi DONMEZ + bitis GUNUN
-- TAMAMINI kapsar (23:00 damgali satir DAHIL).
select results_eq(
  $$select g.created_at::text from public.get_audit_entries(jsonb_build_object(
      'organization_id','74101010-1010-1010-1010-101010101011','baslangic','2026-01-12','bitis','2026-01-18')) g
    order by g.created_at$$,
  $$values ('2026-01-15 12:00:00+03'::timestamptz::text), ('2026-01-18 23:00:00+03'::timestamptz::text)$$,
  'O: tarih araligi -- esik-ici (01-15, 01-18 23:00) doner, esik-disi (01-10, 01-20) DONMEZ; bitis gunun tamamini kapsar'); -- 72

select throws_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011','baslangic','2026-01-20','bitis','2026-01-10'))$$,
  'P0001', 'gecersiz_girdi',
  'O: baslangic > bitis -> gecersiz_girdi'); -- 73

select throws_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011','imlec','abc'))$$,
  'P0001', 'gecersiz_girdi',
  'O: bozuk imlec (abc) -> gecersiz_girdi'); -- 74

select throws_ok(
  $$select public.get_audit_entries(jsonb_build_object('organization_id','abc'))$$,
  'P0001', 'gecersiz_girdi',
  'O: bozuk organization_id -> gecersiz_girdi'); -- 75

select throws_ok(
  $$select public.get_audit_entries(null)$$,
  'P0001', 'gecersiz_girdi',
  'O: p null -> gecersiz_girdi'); -- 76

reset role;

-- ════════════════════════════════════════════════════════════════════
-- P. Keyset sayfalama.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temp table t74_sayfa1 as
  select row_number() over () as rn, g.*
    from public.get_audit_entries(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101011')) g;

select is((select count(*)::int from t74_sayfa1), 50, 'P: ilk cagri (imlecsiz) TAM 50 satir doner'); -- 77
select is((select bool_and(daha_var) from t74_sayfa1), true, 'P: ilk sayfada daha_var=true'); -- 78
select is(
  (select id from t74_sayfa1 where rn=1) > (select id from t74_sayfa1 where rn=50),
  true, 'P: donen ilk satirin id si en buyuk, son satirinki en kucuk (azalan sira)'); -- 79

create temp table t74_sayfa2 as
  select g.*
    from public.get_audit_entries(jsonb_build_object(
      'organization_id','74101010-1010-1010-1010-101010101011',
      'imlec', (select min(id) from t74_sayfa1))) g;

select is(
  (select count(*)::int from t74_sayfa2 s2 where s2.id in (select id from t74_sayfa1)),
  0, 'P: ikinci sayfa ilk sayfayla HICBIR id de CAKISMIYOR'); -- 80
select is((select bool_and(daha_var) from t74_sayfa2), false, 'P: son sayfada daha_var=false'); -- 81
select is(
  (select count(*)::int from t74_sayfa1) + (select count(*)::int from t74_sayfa2),
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101011'),
  'K4 pozitif esi: iki sayfanin toplam satir sayisi org A74un GERCEK satir sayisina esit'); -- 82

drop table t74_sayfa1;
drop table t74_sayfa2;
reset role;

-- ════════════════════════════════════════════════════════════════════
-- R. Aktör adı çözümü — ÜÇ dal.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa74-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  exists(select 1 from public.get_audit_entries(jsonb_build_object(
     'organization_id','74101010-1010-1010-1010-101010101011','islem','staff.saved'))
   where aktor_ad = 'Owner A74' and aktor_var = true),
  'R: profili OLAN aktor -- aktor_var=true, aktor_ad = full_name (Owner A74)'); -- 83

select ok(
  exists(select 1 from public.get_audit_entries(jsonb_build_object(
     'organization_id','74101010-1010-1010-1010-101010101011','islem','staff.saved'))
   where aktor_ad is null and aktor_var = true),
  'R: profili OLMAYAN aktor -- aktor_var=true, aktor_ad is null'); -- 84

select ok(
  exists(select 1 from public.get_audit_entries(jsonb_build_object(
     'organization_id','74101010-1010-1010-1010-101010101011','islem','staff.saved'))
   where aktor_ad is null and aktor_var = false),
  'R: actor_id null (cron benzeri) -- aktor_var=false, aktor_ad is null'); -- 85

select is(
  (select count(*)::int from public.get_audit_entries(jsonb_build_object(
     'organization_id','74101010-1010-1010-1010-101010101011','islem','staff.saved'))
   where aktor_var = false and aktor_ad is not null),
  0, 'R: aktor_var=false iken aktor_ad HER ZAMAN null (uc dalin karismadigi sigortasi)'); -- 86

reset role;

-- ⚠ GUC temizliği (Görev 3 kuyruğu, dosyanın kalıcı kuralı — bloklar aşağıda
-- da tekrarlar).
select set_config('request.jwt.claims','',true);
select set_config('request.headers','',true);

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 7 Görev 4 (bu dosyayı genişletti) — `audit_log` saklama
-- altyapısının bekçisi (D6): `retention_policies.data_category` CHECK'i
-- 'islem_kaydi' ile genişledi, `purge_audit_log()` DEFINER + cron, `get_
-- retention_summary` dört yeni `islem_kaydi_*` kolonuyla genişledi. Kaynak:
-- G26 Bölüm 7 Görev 4 görev kartı (Opus) §4. Kaynak migration:
-- 20260822130000_g26_erisim_log_saklama.sql.
--
-- ⚠ DÜZELTME TURU 1 (İnceleme — Önemli) — org C74 İZOLASYONU. `purge_audit_
-- log()` `entity_type` süzgeci TAŞIMAZ (org'un TÜM eski `audit_log` satırlarını
-- siler, migration §2.4). İlk sürümde S/T/U/V blokları org A74'ü "aktör" org
-- olarak kullanıyordu — ama A74'ün Bölüm L fikstürü (yukarıda, ~satır 587-591)
-- DÖRT MUTLAK tarihli satır taşır ('2026-01-10'…'2026-01-20', `expense.saved`).
-- Bu satırlar BUGÜN 12 aylık eşiğin altında kalıyor (~7 ay eski) ama bu ilişki
-- SABİT DEĞİL — takvim ilerledikçe (bu satırlar 12 aydan eski sayılacağı ana
-- gelindiğinde) A74 için `purge_audit_log()`'un dönüş değeri 2'den 6'ya
-- SESSİZCE çıkar, KOD DEĞİŞMEDEN #93/#100 gibi sabit-sayı assert'leri kırardı
-- (72_g26_saklama.sql'in İstanbul-günü/`now()` fikstür dersiyle AYNI sınıf
-- tarihe-bağlı saatli bomba). Çözüm: eşik senaryosu KENDİ, TAMAMEN İZOLE bir
-- org'da (C74) kurulur — bu org'un audit_log'unda YALNIZ bu bloğun açtığı,
-- hepsi `now()`'a GÖRECELİ damgalı satırlar bulunur; dönüş değeri artık HİÇBİR
-- başka fikstürün (ne A74'ün ne de gelecekte eklenecek başka bir görevin)
-- yaşından etkilenmez. Org B74 (politikasız, izolasyon hedefi) DEĞİŞMEDEN
-- kalır — B74'ün audit_log'unda hiç mutlak tarihli satır YOK (Bölüm L'nin
-- dört satırı YALNIZ A74'e açıldı), bu yüzden B74 zaten güvenliydi.
--
-- Fikstür: YENİ org C74 (owner-only, minimal) + `retention_policies`
-- 'islem_kaydi' satırı (başta `retention_months` NULL — S bloğunun İNERT
-- kanıtı) + üç AÇIK backdate damgalı `audit_log` satırı (`entity_type=
-- 'islem_kaydi_test'` işaretleyici — Bölüm C'nin 'test' işaretleyici kalıbı
-- AYNEN): iki eşik-ÖNCESİ (`now()-400/395 gün`, 12 aylık eşikten ESKİ), bir
-- eşik-SONRASI (`now()-30 gün`, eşikten YENİ). Org B74'e de eşik-öncesi
-- damgalı bir satır açılır ama `islem_kaydi` POLİTİKA satırı HİÇ AÇILMAZ (U
-- bloğunun izolasyon hedefi — join'in `data_category='islem_kaydi'` şartı
-- B74'ü baştan dışarıda bırakır). `now()` transaction-sabit — damgalar
-- INSERT'te AÇIKÇA yazılır (72_g26_saklama.sql R5 backdate fikstürleri dersi).
--
-- UUID öneki: org C74 `74101010-…-101013`, owner C74 `99999974-0000-0000-
-- 0000-000000000001` (dosyanın a/b/c/d/e/f/2222 önek ailesiyle AYNI aile —
-- `g` GEÇERSİZ hex hane olduğundan [UUID yalnız 0-9/a-f alır] bir sonraki
-- boş HEX basamağı `9` kullanıldı).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','99999974-0000-0000-0000-000000000001','authenticated','authenticated','owner-c74@test.local','{"full_name":"Owner C74"}'::jsonb, now());

insert into organizations (id, name, slug) values
  ('74101010-1010-1010-1010-101010101013','Okul C74','okul-c74-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','owner','active');

select is(
  (select count(*)::int from organization_members where organization_id='74101010-1010-1010-1010-101010101013'),
  1, 'sigorta: org C74 fikstürü (izole purge_audit_log org''u) 1 üye ile kuruldu'); -- 87

insert into retention_policies (organization_id, data_category, retention_months) values
  ('74101010-1010-1010-1010-101010101013','islem_kaydi', null);

insert into audit_log (organization_id, actor_id, action, entity_type, diff, created_at) values
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','communication.logged','islem_kaydi_test','{}'::jsonb, now() - interval '400 days'),
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','communication.logged','islem_kaydi_test','{}'::jsonb, now() - interval '395 days'),
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','communication.logged','islem_kaydi_test','{}'::jsonb, now() - interval '30 days'),
  ('74101010-1010-1010-1010-101010101012','dddddd74-0000-0000-0000-000000000001','communication.logged','islem_kaydi_test','{}'::jsonb, now() - interval '400 days');

select is(
  (select count(*)::int from audit_log where entity_type='islem_kaydi_test'
     and organization_id in ('74101010-1010-1010-1010-101010101013','74101010-1010-1010-1010-101010101012')),
  4, 'sigorta: islem_kaydi_test fikstürü toplam 4 satır (3 C74 backdate + 1 B74 backdate)'); -- 88

-- ════════════════════════════════════════════════════════════════════
-- S. NULL = İNERT (retention_policies.islem_kaydi satırı VAR ama
--    retention_months NULL — fail-safe kapalı duruş).
-- ════════════════════════════════════════════════════════════════════

set local role service_role;
select is(public.purge_audit_log(), 0,
  'S: retention_months NULL iken purge_audit_log() -> 0 (INERT)'); -- 89
reset role;

select is(
  (select count(*)::int from audit_log where entity_type='islem_kaydi_test'
     and organization_id in ('74101010-1010-1010-1010-101010101013','74101010-1010-1010-1010-101010101012')),
  4, 'S: NULL politikayla fikstür satır sayısı DEĞİŞMEDİ (hala 4)'); -- 90
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013'
     and action='data.deleted' and entity_type='audit_log'),
  0, 'S: NULL politikayla hiç data.deleted/entity_type=audit_log satırı YAZILMADI'); -- 91

-- ════════════════════════════════════════════════════════════════════
-- T. Süre dolu → eşik davranışı. Org C74 İZOLE (yukarıdaki DÜZELTME TURU 1
--    notu) — dönüş değeri (2) BAŞKA hiçbir fikstürün yaşından etkilenmez.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99999974-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','74101010-1010-1010-1010-101010101013','data_category','islem_kaydi','retention_months',12))$$,
  'T: save_retention_policy islem_kaydi retention_months=12 -> lives_ok (owner C74)'); -- 92
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select retention_months from retention_policies where organization_id='74101010-1010-1010-1010-101010101013' and data_category='islem_kaydi'),
  12, 'T: islem_kaydi retention_months=12 yazıldı'); -- 93

set local role service_role;
select is(public.purge_audit_log(), 2,
  'T: eşik dolduktan sonra purge_audit_log() -> 2 (iki eski C74 satırı silindi — org izole, baska fikstürün yasindan bagimsiz)'); -- 94
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013'
     and entity_type='islem_kaydi_test' and created_at < now() - interval '12 months'),
  0, 'T (esik 1/2): eşik-ÖNCESİ (backdate) satırlar GİTTİ'); -- 95
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013'
     and entity_type='islem_kaydi_test' and created_at >= now() - interval '12 months'),
  1, 'T (esik 2/2): eşik-SONRASI satır KALDI'); -- 96

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  1, 'T: imha kendi data.deleted satırını yazdı (entity_type=audit_log)'); -- 97
select is(
  (select actor_id is null from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  true, 'T: actor_id NULL (cron, aktör yok)'); -- 98
select ok(
  (select diff ?& array['kategori','silinen'] and diff - 'kategori' - 'silinen' = '{}'::jsonb
     from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  'T: diff anahtar kümesi TAM OLARAK kategori+silinen (başka alan yok)'); -- 99
select is(
  (select diff->>'kategori' from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  'islem_kaydi', 'T: diff.kategori=islem_kaydi'); -- 100
select is(
  (select (diff->>'silinen')::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  2, 'T: diff.silinen=2 (iki eski satır)'); -- 101

set local role service_role;
select is(public.purge_audit_log(), 0,
  'T idempotans: ikinci çağrı 0 döner (silinecek satır kalmadı)'); -- 102
reset role;

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101013' and action='data.deleted' and entity_type='audit_log'),
  1, 'T idempotans sigortası: data.deleted/entity_type=audit_log TEKRAR YAZILMADI (hala 1)'); -- 103

-- ════════════════════════════════════════════════════════════════════
-- U. Org izolasyonu (B74, politikasız — DEĞİŞMEDİ).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101012' and entity_type='islem_kaydi_test'),
  1, 'U K4 ÇAPRAZ-ORG: B74nin (islem_kaydi politikası YOK) eski satırı HİÇ SİLİNMEDİ (hala 1 — C74 imhasından ETKİLENMEDİ)'); -- 104
select is(
  (select count(*)::int from audit_log where organization_id='74101010-1010-1010-1010-101010101012' and action='data.deleted' and entity_type='audit_log'),
  0, 'U: B74 için hiç data.deleted/entity_type=audit_log satırı YAZILMADI (politikasız org İNERT kaldı)'); -- 105

-- ════════════════════════════════════════════════════════════════════
-- V. get_retention_summary yeni sözleşmesi (org C74).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99999974-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select islem_kaydi_ay from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  12, 'V: owner C74 -> islem_kaydi_ay=12'); -- 106
select ok(
  (select islem_kaydi_satir > 0 from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  'V: islem_kaydi_satir > 0'); -- 107
select is(
  (select islem_kaydi_imha_bekleyen from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  0, 'V: T bloğu eski satırları zaten sildiğinden islem_kaydi_imha_bekleyen 0'); -- 108
select is(
  (select son_imha_at from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  null::timestamptz, 'V T10 kanıtı (1/2): son_imha_at (çocuk, entity_type=children) NULL kaldı — C74''de hiç çocuk (ve çocuk imhası) yok, audit imhasından ETKİLENMEDİ'); -- 109
select isnt(
  (select islem_kaydi_son_imha_at from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  null, 'V T10 kanıtı (2/2): islem_kaydi_son_imha_at DOLU (T bloğunun audit imhasından)'); -- 110
select is(
  (select count(*)::int from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  1, 'V: TEK satır kanıtı — get_retention_summary count(*)=1'); -- 111

reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- Y. ACL.
-- ════════════════════════════════════════════════════════════════════

select is(has_function_privilege('authenticated','public.purge_audit_log()','execute'), false,
  'Y: authenticated purge_audit_log ı çağıramaz'); -- 112
select is(has_function_privilege('anon','public.purge_audit_log()','execute'), false,
  'Y: anon purge_audit_log ı çağıramaz'); -- 113
select is(has_function_privilege('service_role','public.purge_audit_log()','execute'), true,
  'Y K4: service_role purge_audit_log ı çağırabilir'); -- 114
select is(has_function_privilege('authenticated','public.get_retention_summary(uuid)','execute'), true,
  'Y K4 (drop-sonrası grant kanıtı): authenticated get_retention_summary ı HALA çağırabilir'); -- 115

-- ════════════════════════════════════════════════════════════════════
-- Z. purge — süresi dolan her audit satırı okulun islem_kaydi politikasıyla silinir;
--    hiçbir eylem öneki muaf DEĞİLDİR (önek muafiyeti kalktı (Y3-2a, 2026-11-14):
--    üreticisi kalmadı). 400 günlük bir 'child.created' satırı silinir ve özetin
--    imha-bekleyen sayacı sıfırlanır. Org C74'ün islem_kaydi süresi T bloğunda
--    12 aya çekilmişti.
-- ════════════════════════════════════════════════════════════════════

reset role;
select set_config('request.jwt.claims','',true);

insert into audit_log (organization_id, actor_id, action, entity_type, diff, created_at) values
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','child.created','z_purge','{}'::jsonb, now() - interval '400 days');

select is(
  (select count(*)::int from audit_log where entity_type = 'z_purge'),
  1, 'Z sigorta: fikstür 1 satır (400 günlük child.created)'); -- 116

set local role service_role;
select is(public.purge_audit_log(), 1,
  'Z: purge_audit_log() -> 1 (child.created satırı silindi)'); -- 117
reset role;

select is(
  (select count(*)::int from audit_log where entity_type = 'z_purge' and action = 'child.created'),
  0, 'Z: child.created GİTTİ'); -- 120

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99999974-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select islem_kaydi_imha_bekleyen from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  0, 'Z: purge sonrası islem_kaydi_imha_bekleyen = 0 (eşik ifadesi purge ile BİREBİR aynı)'); -- 121
reset role;
select set_config('request.jwt.claims','',true);

-- ⚠ GUC temizliği (Görev 4 kuyruğu, dosyanın kalıcı kuralı).
select set_config('request.jwt.claims','',true);
select set_config('request.headers','',true);

select * from finish();
rollback;
