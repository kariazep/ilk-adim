-- Dalga 3 (sağlık & kayıt) Görev 1 — child_health_profiles izolasyon testleri.
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-1-brief.md
-- Adım 4 (assert listesi AYNEN) + iskelet: 27_messages.sql (silindi,
-- Y4-10; iki-org + rol-daraltmalı RLS + "ayrı-policy-OR'lanır" kalıbı).
--
-- Bu görevde RPC YOK — yazma yalnız G2'de gelecek, bu yüzden fixture'lar
-- superuser/table-sahibi olarak doğrudan insert edilir.

begin;
create extension if not exists pgtap with schema extensions;
select plan(32); -- Y5-2: 43→41 — iki "veli get_child_health_summary ile özet görür" iddiası (eski 23, 31) çıktı (işlevin veli dalı düştü); sondaki sıra numarası yorumları eski numarayı taşır · Y5-3: 41→41 — üç öğretmen "görür / kaydeder" iddiası (profil sayımı, save_health_profile, get_org_health_roster) olumsuza çevrildi · Y5-4b: 41→32 — öğretmen A31 ve veli A31'in dokuz iddiası (14, 15, 16, 17, 32, 33, 34, 40, 42) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A31: owner; çocuk1 (S1) ve çocuk2 (S2). Y5-4b: teacher ve parent
--   fikstürü (veli fikstürü guardians / child_guardians dahil) çıktı.
-- Org B31: owner (izolasyon hedefi) — kendi sınıfı/çocuğu/profili.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa31-0000-0000-0000-000000000001','authenticated','authenticated','owner-a31@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd31-0000-0000-0000-000000000001','authenticated','authenticated','owner-b31@test.local', now());

insert into organizations (id, name, slug) values
  ('31101010-1010-1010-1010-101010101011','Okul A31','okul-a31-test'),
  ('31101010-1010-1010-1010-101010101012','Okul B31','okul-b31-test');

insert into organization_members (organization_id, user_id, role) values
  ('31101010-1010-1010-1010-101010101011','aaaaaa31-0000-0000-0000-000000000001','owner'),
  ('31101010-1010-1010-1010-101010101012','dddddd31-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('31201000-0000-0000-0000-000000000001','31101010-1010-1010-1010-101010101011','SinifA31-1','2026-2027'),
  ('31201000-0000-0000-0000-000000000002','31101010-1010-1010-1010-101010101011','SinifA31-2','2026-2027'),
  ('31201000-0000-0000-0000-000000000003','31101010-1010-1010-1010-101010101012','SinifB31-1','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('31401000-0000-0000-0000-000000000001','31101010-1010-1010-1010-101010101011','31201000-0000-0000-0000-000000000001','Cocuk31','Bir','2023-01-01'),
  ('31401000-0000-0000-0000-000000000002','31101010-1010-1010-1010-101010101011','31201000-0000-0000-0000-000000000002','Cocuk31','Iki','2023-02-02'),
  ('31401000-0000-0000-0000-000000000003','31101010-1010-1010-1010-101010101012','31201000-0000-0000-0000-000000000003','Cocuk31','Uc','2023-03-03');

insert into child_health_profiles (id, organization_id, child_id, allergies, illnesses, special_condition, updated_by) values
  ('31601000-0000-0000-0000-000000000001','31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000001',
   array['fistik']::text[], array['astim']::text[], 'Nöbetçi öğretmen bilgilendirildi.','aaaaaa31-0000-0000-0000-000000000001'),
  ('31601000-0000-0000-0000-000000000002','31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000002',
   array['sut']::text[], null, null, 'aaaaaa31-0000-0000-0000-000000000001'),
  ('31601000-0000-0000-0000-000000000003','31101010-1010-1010-1010-101010101012','31401000-0000-0000-0000-000000000003',
   array['bal']::text[], null, null, 'dddddd31-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','child_health_profiles','child_health_profiles tablosu var');                                    -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='child_health_profiles'),
  true, 'child_health_profiles RLS açık');                                                                                  -- 2
select has_column('public','child_health_profiles','organization_id','organization_id kolonu var');                         -- 3
select has_column('public','child_health_profiles','child_id','child_id kolonu var');                                       -- 4
select has_column('public','child_health_profiles','allergies','allergies kolonu var');                                     -- 5
select has_column('public','child_health_profiles','illnesses','illnesses kolonu var');                                     -- 6
select has_column('public','child_health_profiles','updated_by','updated_by kolonu var');                                   -- 7
select has_column('public','child_health_profiles','updated_at','updated_at kolonu var');                                   -- 8

-- ════════════════════════════════════════════════════════════════════
-- (2) Yapı: unique(child_id) + CHECK kısıtları (slug listesi dışı reddedilir).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into child_health_profiles (organization_id, child_id)
    values ('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000001')$$,
  '23505', 'duplicate key value violates unique constraint "child_health_profiles_child_id_key"',
  'unique(child_id): aynı çocuk için ikinci profil reddedilir');                                                            -- 9
select throws_ok(
  $$insert into child_health_profiles (organization_id, child_id, allergies)
    values ('31101010-1010-1010-1010-101010101012','31401000-0000-0000-0000-000000000003','{findik-gecersiz}'::text[])$$,
  '23514', null,
  'check: allergies slug listesi DIŞI değer reddedilir');                                                                   -- 10
select throws_ok(
  $$insert into child_health_profiles (organization_id, child_id, illnesses)
    values ('31101010-1010-1010-1010-101010101012','31401000-0000-0000-0000-000000000003','{gecersiz-hastalik}'::text[])$$,
  '23514', null,
  'check: illnesses slug listesi DIŞI değer reddedilir');                                                                   -- 11

-- ════════════════════════════════════════════════════════════════════
-- (3) Owner (org A31): org-tümünü (2 profil) görür, org-B31'inkini GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select count(*)::int from child_health_profiles where organization_id='31101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A31''nın İKİ sağlık profilini de görür');                                                       -- 12
select is_empty(
  $$select id from child_health_profiles where organization_id='31101010-1010-1010-1010-101010101012'$$,
  'RLS: owner org-A31, org-B31''in profilini GÖRMEZ');                                                                      -- 13
reset role;

-- (4)-(5) Y5-4b: öğretmen (14–16) ve veli (17) görünürlük blokları rol dışı
-- üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (6) Owner B31 (simetri): yalnız kendi org''unun profilini görür, org-A31
-- izolasyonu çapraz-kiracı olarak da doğrulanır.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from child_health_profiles where organization_id='31101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B31 kendi org''unun profilini görür (simetri)');                                                    -- 18
select results_eq(
  $$select count(*)::int from child_health_profiles where organization_id='31101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B31 org-A31''in profillerini GÖRMEZ (çapraz-kiracı izolasyon)');                                    -- 19
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (7) Yazma: owner bile client'tan DOĞRUDAN insert/update yapamaz (yazma
-- yolu yalnız G2'nin RPC'si — migration yalnız `grant select` verdi, INSERT/
-- UPDATE grant'ı hiç yok; bu yüzden ret RLS policy seviyesinde değil GRANT
-- seviyesinde oluşuyor).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into child_health_profiles (organization_id, child_id)
    values ('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000003')$$,
  '42501', 'permission denied for table child_health_profiles',
  'RLS: owner bile child_health_profiles''e doğrudan INSERT edemez (yazma yolu yalnız RPC — grant seviyesinde)');           -- 20
select throws_ok(
  $$update child_health_profiles set special_condition = 'elle degistirilmis' where id = '31601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table child_health_profiles',
  'RLS: owner bile child_health_profiles''e doğrudan UPDATE edemez (grant seviyesinde)');                                   -- 21
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Görev 2 (RPC): save_health_profile / get_child_health_summary + health_data
-- rıza kapısı. Kaynak: gorev-2-brief.md Adım 4 (assert listesi).
-- ════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────
-- (8) RIZA KAPISI: health_data rızası YOKKEN save_health_profile fail-closed
-- reddeder (child2, org A31 — henüz hiç consents satırı yok).
-- ────────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_health_profile('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000002','{"blood_type":"A+"}'::jsonb)$$,
  'P0001', 'riza_yok',
  'RPC save_health_profile: health_data rızası YOKKEN riza_yok ile reddeder (fail-closed)');                                -- 22
reset role;

-- (9) Y5-2: "get_child_health_summary — veli, rıza YOKKEN maskeli özet görür" iddiası
-- (eski 23) işlevin veli dalı ve guardians.user_id ile birlikte kalktı (veli artık
-- yetkisiz alır; 147_y5_yonetici_duman.sql sınar).

-- (10) get_child_health_summary — owner (staff): rıza yok olsa da TAM veri döner
-- (yalnız veli maskelenir, staff için riza_var yalnız bilgi amaçlı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select public.get_child_health_summary('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000001')),
  '{"special_condition": "Nöbetçi öğretmen bilgilendirildi.", "riza_var": false}'::jsonb,
  'RPC get_child_health_summary: owner (staff) rıza YOKKEN de TAM veri görür (yalnız veli maskelenir)');                   -- 24
reset role;

-- (11) set_consent GERÇEK RPC'siyle child2 için health_data rızası VERİLİR —
-- uçtan uca zincir kanıtı (devir notu: en az bir assert gerçek set_consent
-- çağrısı kullanmalı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  (select public.set_consent('31101010-1010-1010-1010-101010101011','child','31401000-0000-0000-0000-000000000002','health_data',true)),
  null,
  'RPC set_consent: owner child2 için health_data rızasını GERÇEK RPC ile verir (uçtan uca zincir)');                      -- 25
reset role;

-- (12) save_health_profile artık BAŞARILI (rıza var) + upsert + audit doğrulanır.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_health_profile('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000002',
    '{"blood_type":"A Rh+","allergies":["fistik","sut"],"illnesses":["astim"],"special_condition":"Test guncelleme"}'::jsonb)$$,
  'RPC save_health_profile: geçerli rıza VARKEN başarıyla kaydeder');                                                       -- 26
select results_eq(
  $$select blood_type, special_condition from child_health_profiles where child_id='31401000-0000-0000-0000-000000000002'$$,
  $$values ('A Rh+'::text, 'Test guncelleme'::text)$$,
  'save_health_profile: upsert child_health_profiles satırını GÜNCELLEDİ (blood_type/special_condition)');                 -- 27
select results_eq(
  $$select count(*)::int from audit_log where organization_id='31101010-1010-1010-1010-101010101011'
      and action='health_profile.updated'
      and entity_id=(select id from child_health_profiles where child_id='31401000-0000-0000-0000-000000000002')$$,
  array[1], 'save_health_profile: audit_log''a health_profile.updated satırı YAZILDI');                                    -- 28
reset role;

-- (13) rıza GERİ ÇEKİLİR (set_consent revoke, GERÇEK RPC) + tekrar kaydetme
-- riza_yok (revoked_at kuralı kanıtı — granted kolonundan DEĞİL).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select isnt(
  (select public.set_consent('31101010-1010-1010-1010-101010101011','child','31401000-0000-0000-0000-000000000002','health_data',false)),
  null,
  'RPC set_consent: owner child2''nin health_data rızasını GERÇEK RPC ile geri çeker');                                    -- 29
select throws_ok(
  $$select public.save_health_profile('31101010-1010-1010-1010-101010101011','31401000-0000-0000-0000-000000000002','{"blood_type":"B+"}'::jsonb)$$,
  'P0001', 'riza_yok',
  'RPC save_health_profile: rıza GERİ ÇEKİLDİKTEN sonra tekrar riza_yok (revoked_at kuralı)');                             -- 30
reset role;

-- (14) child1 için health_data rızası — fixture-doğrudan insert (devir notu:
-- uçtan uca set_consent zinciri (11)/(13)'te ZATEN kanıtlandı; burada fixture
-- basitliği tercih edilir).
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel) values
  ('31101010-1010-1010-1010-101010101011','child','31401000-0000-0000-0000-000000000001','health_data','v1.0-test',true,'aaaaaa31-0000-0000-0000-000000000001','panel');

-- (15) Y5-2: "get_child_health_summary — veli, rıza VERİLİNCE special_condition metnini
-- görür" iddiası (eski 31) işlevin veli dalıyla birlikte kalktı. (14)'teki rıza
-- fikstürü yönetici verisi olarak durur.

-- (16)-(18) Y5-4b: öğretmen (32, 33) ve veli (34) save_health_profile reddi
-- iddiaları rol dışı üyelikle birlikte çıktı.

-- (19) çapraz-kiracı izolasyon: owner-B31 KENDİ org'unu (org-B) vererek org-A31'in
-- çocuğunu (child1) hedeflerse HER İKİ RPC'de de yetkisiz düşer (org-korelasyon guard'ı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_health_profile('31101010-1010-1010-1010-101010101012','31401000-0000-0000-0000-000000000001','{"diet_notes":"x"}'::jsonb)$$,
  'P0001', 'yetkisiz',
  'RPC save_health_profile: org-B''nin owner''ı org-A''nın çocuğunu hedeflerse yetkisiz (çapraz-kiracı guard)');            -- 35
select throws_ok(
  $$select public.get_child_health_summary('31101010-1010-1010-1010-101010101012','31401000-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz',
  'RPC get_child_health_summary: org-B''nin owner''ı org-A''nın çocuğunu hedeflerse yetkisiz (çapraz-kiracı guard)');       -- 36
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Görev 11 (v1.1 sertleştirme paketi): get_org_health_roster(p_org) — eski
-- get_org_health_consent_status'un (Görev 4) YERİNİ ALAN TEK-RPC roster
-- (children + child_health_profiles + rıza EXISTS TEK sorguda — /health
-- listesinin ÜÇ paralel isteğini bire indirir). Kaynak: task-11-brief.md +
-- 20260807160000_saglik_roster_rpc.sql başlık yorumu. Fixture'lar YUKARIDAKİ
-- (11)/(12)/(13)/(14) adımlarının SONUÇ durumuna dayanır: child1 (A31/S1)
-- allergies=[fistik]/illnesses=[astim]/special_condition dolu, blood_type
-- HİÇ yazılmadı (NULL), AÇIK rızalı (adım 14, doğrudan insert); child2
-- (A31/S2) save_health_profile ile blood_type='A Rh+' YAZILDI (adım 12) ama
-- rızası SONRADAN GERİ ÇEKİLDİ (adım 13) — roster STAFF için veriyi
-- MASKELEMEZ (riza_var yalnız bilgi amaçlı, get_child_health_summary'nin
-- staff dalıyla AYNI ilke), bu yüzden child2'nin riza_var'ı false ama
-- health verisi YİNE TAM döner; child3 (B31) hiç rıza satırı YOK.
-- ════════════════════════════════════════════════════════════════════

-- (21a) status daraltması kanıtı: org-A31'e 1 mezun-statülü çocuk (S1'e
-- atanmış — öğretmenin sınıfında OLSA BİLE) eklenir. attendance/api.ts:
-- fetchDailySheet ve get_org_route_child_counts emsaliyle AYNI "aktif
-- roster" kararı (status in ('active','on_leave')) artık RPC'nin kendisinde.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('31401000-0000-0000-0000-000000000004','31101010-1010-1010-1010-101010101011','31201000-0000-0000-0000-000000000001','Cocuk31','Dort','2021-01-01','graduated');

-- (21b) Owner A31: org-A31'in İKİ AKTİF öğrencisini de görür (mezun Cocuk31-
-- Dört HARİÇ) — child1 rızalı (true), child2 rızası geri çekilmiş (false).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select child_id, riza_var from public.get_org_health_roster('31101010-1010-1010-1010-101010101011') order by child_id$$,
  $$values
    ('31401000-0000-0000-0000-000000000001'::uuid, true),
    ('31401000-0000-0000-0000-000000000002'::uuid, false)$$,
  'RPC get_org_health_roster: owner A31 İKİ AKTİF öğrenciyi de görür (child1 rızalı, child2 rızası geri çekilmiş, mezun HARİÇ)'); -- 37
reset role;

-- (21c) status daraltması — mezun Cocuk31-Dört roster'da doğrudan aranınca
-- da YOK (21b'nin 2-satır sonucunun örtük kanıtını AÇIKÇA doğrular).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is_empty(
  $$select child_id from public.get_org_health_roster('31101010-1010-1010-1010-101010101011') where child_id='31401000-0000-0000-0000-000000000004'$$,
  'RPC get_org_health_roster: mezun-statülü çocuk status daraltmasıyla listede YOK');                                          -- 38
reset role;

-- (21d) Alan-düzeyi: child1'in blood_type'ı (hiç kaydedilmedi → NULL) VE
-- class_name'i (forward FK, LEFT JOIN classes → 'SinifA31-1') TEK satırda
-- doğru geliyor — iki LEFT JOIN'ün (classes ileri, child_health_profiles
-- geri yönlü) BİRLİKTE doğru satıra bağlandığının kanıtı.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select blood_type, class_name from public.get_org_health_roster('31101010-1010-1010-1010-101010101011') where child_id='31401000-0000-0000-0000-000000000001'$$,
  $$values (null::text, 'SinifA31-1'::text)$$,
  'RPC get_org_health_roster: child1 alan-düzeyi — blood_type NULL (hiç yazılmadı) + class_name ''SinifA31-1'' (forward FK LEFT JOIN)'); -- 39
reset role;

-- (21e) Y5-4b: öğretmen get_org_health_roster reddi (40) rol dışı üyelikle birlikte çıktı.

-- (21f) Owner B31: yalnız child3'ü (rızasız) görür — org-A31 hiç karışmaz.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select child_id, riza_var from public.get_org_health_roster('31101010-1010-1010-1010-101010101012') order by child_id$$,
  $$values ('31401000-0000-0000-0000-000000000003'::uuid, false)$$,
  'RPC get_org_health_roster: owner B31 yalnız kendi org''unun (child3, rızasız) satırını görür');                             -- 41
reset role;

-- (21g) Y5-4b: veli get_org_health_roster reddi (42) rol dışı üyelikle birlikte çıktı.

-- (21h) Çapraz-kiracı: owner B31, org-A31'in id'sini vererek çağırırsa
-- yetkisiz (current_role(org-A31) dddddd31 için NULL döner — üye değil).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd31-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_org_health_roster('31101010-1010-1010-1010-101010101011')$$,
  'P0001', 'yetkisiz',
  'RPC get_org_health_roster: owner B31, org-A31''i hedeflerse yetkisiz (çapraz-kiracı guard)');                               -- 43
reset role;

select * from finish();
rollback;
