-- G66 Dalga A — 113_g66_sube_dagitimi.sql. Spec §3; plan Dalga A.
-- Kalıp: 112_g64_import_children.sql (fikstür + JWT rol geçişi, pg_temp
-- yardımcıları, throws_ok 4-argümanlı). has_index YOK. Her negatifin
-- pozitif eşi aynı dosyada (K4). UUID öneki '1130' (112'nin '1120'siyle
-- ÇAKIŞMAZ).
--
-- Dağıtım (`distributions`) satırları RPC'ler ÜZERİNDEN değil DOĞRUDAN
-- insert edilir (apply_distribution'ın test ettiği asıl RPC bu değil —
-- yalnız hazır bir taslak üstünde çalışır); save_distribution'ın KENDİSİ
-- yalnız SAVE bölümünde RPC olarak çağrılır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38); -- Y5-4b: 41→38 — 1, 10, 21 (teacher yetkisiz) iddiaları ve teacher üyeliği kalktı · Y2-2: 42→41 — "5: aktif abonelik yok -> abonelik_yok" iddiası kalktı (abonelik kapısı söküldü)

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1130-0000-0000-0000-000000000001','authenticated','authenticated','o-113@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbb1130-0000-0000-0000-000000000001','authenticated','authenticated','a-113@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1130-0000-0000-0000-000000000001','authenticated','authenticated','o2-113@test.local', now());

insert into organizations (id, name, slug) values
  ('11300000-0000-0000-0000-000000000001','Okul 113','okul-113-1-test'),
  ('11300000-0000-0000-0000-000000000002','Okul 113B','okul-113-2-test'),
  ('11300000-0000-0000-0000-000000000003','Okul 113C','okul-113-3-test');

insert into organization_members (organization_id, user_id, role) values
  ('11300000-0000-0000-0000-000000000001','aaaa1130-0000-0000-0000-000000000001','owner'),
  ('11300000-0000-0000-0000-000000000001','bbbb1130-0000-0000-0000-000000000001','admin'),
  ('11300000-0000-0000-0000-000000000002','dddd1130-0000-0000-0000-000000000001','owner'),
  ('11300000-0000-0000-0000-000000000003','aaaa1130-0000-0000-0000-000000000001','owner');

-- Org1 ikinci kampüs (Merkez trigger'dan gelir → org1 ÇOK KAMPÜSLÜ).
-- Y5-4: kampüs–hesap eşlemesi ve otomatik atama tetikleyicisi kalktı —
-- admin1 okulun BÜTÜN kampüslerini görür; R7/A4 iddiaları (8, 24) olumluya
-- çevrildi.
insert into locations (id, organization_id, name) values
  ('11300000-0000-0000-0000-000000000102','11300000-0000-0000-0000-000000000001','Sube');

insert into classes (id, organization_id, name, academic_year, capacity, age_group, location_id) values
  ('11300000-0000-0000-0000-000000000201','11300000-0000-0000-0000-000000000001','Lale','2026-2027', 5, '3-4 yaş',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000202','11300000-0000-0000-0000-000000000001','Papatya','2026-2027', 5, '3 - 4 YAŞ',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000203','11300000-0000-0000-0000-000000000001','Kelebek','2026-2027', 1, null,
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000204','11300000-0000-0000-0000-000000000001','Karisik','2026-2027', null, 'karışık',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000205','11300000-0000-0000-0000-000000000001','PapatyaSube','2026-2027', 5, null,
     '11300000-0000-0000-0000-000000000102');

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('11300000-0000-0000-0000-000000000206','11300000-0000-0000-0000-000000000002','Org2Sinif','2026-2027',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000002' and name = 'Merkez'));

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('11300000-0000-0000-0000-000000000401','11300000-0000-0000-0000-000000000001', null, 'Ali','Free1','2023-01-15','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000402','11300000-0000-0000-0000-000000000001', null, 'Ayse','Free2','2023-02-20','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000403','11300000-0000-0000-0000-000000000001', null, 'Deniz','Old','2019-03-10','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000404','11300000-0000-0000-0000-000000000001', null, 'Efe','Capa','2022-04-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000405','11300000-0000-0000-0000-000000000001', null, 'Ege','Capb','2022-05-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000406','11300000-0000-0000-0000-000000000001', null, 'Can','Cross','2022-01-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000407','11300000-0000-0000-0000-000000000001', null, 'Su','Sube1','2022-01-01','active',
     '11300000-0000-0000-0000-000000000102'),
  ('11300000-0000-0000-0000-000000000408','11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000202', 'Zeynep','Exist','2022-06-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000409','11300000-0000-0000-0000-000000000001', null, 'Mert','Main','2022-07-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000410','11300000-0000-0000-0000-000000000001', null, 'Su','Family','2022-08-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000411','11300000-0000-0000-0000-000000000001', null, 'Silik','Deleted','2022-01-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('11300000-0000-0000-0000-000000000412','11300000-0000-0000-0000-000000000001', null, 'Ayrik','Left','2022-01-01','left',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez'));

update children set deleted_at = now() where id = '11300000-0000-0000-0000-000000000411';

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('11300000-0000-0000-0000-000000000420','11300000-0000-0000-0000-000000000002', null, 'Yabanci','Cocuk','2022-01-01','active',
     (select id from locations where organization_id = '11300000-0000-0000-0000-000000000002' and name = 'Merkez'));

insert into guardians (id, organization_id, full_name, phone) values
  ('11300000-0000-0000-0000-000000000601','11300000-0000-0000-0000-000000000001','Kucuk Guardian','+905000001130'),
  ('11300000-0000-0000-0000-000000000602','11300000-0000-0000-0000-000000000001','Buyuk Guardian','+905000001131');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('11300000-0000-0000-0000-000000000001','11300000-0000-0000-0000-000000000410','11300000-0000-0000-0000-000000000602','baba', false),
  ('11300000-0000-0000-0000-000000000001','11300000-0000-0000-0000-000000000410','11300000-0000-0000-0000-000000000601','anne', true);

-- Uygulama (apply_distribution) fikstürü — hazır taslaklar DOĞRUDAN insert
-- edilir (save_distribution'ın kendisi değil, apply_distribution test edilir).
insert into distributions (id, organization_id, period, title, criteria, status, result, created_by) values
  ('11300000-0000-0000-0000-000000000501','11300000-0000-0000-0000-000000000001','2026-2027','D-A2 baska okulun cocugu',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000420","class_id":"11300000-0000-0000-0000-000000000201"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000502','11300000-0000-0000-0000-000000000001','2026-2027','D-A3 baska okulun sinifi',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000406","class_id":"11300000-0000-0000-0000-000000000206"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000503','11300000-0000-0000-0000-000000000001','2026-2027','D-A4 erisilemeyen kampus',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000407","class_id":"11300000-0000-0000-0000-000000000205"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000504','11300000-0000-0000-0000-000000000001','2026-2027','D-A5 kapasite asimi',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000404","class_id":"11300000-0000-0000-0000-000000000203"},{"child_id":"11300000-0000-0000-0000-000000000405","class_id":"11300000-0000-0000-0000-000000000203"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000505','11300000-0000-0000-0000-000000000001','2026-2027','D-A6 yas disi',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000403","class_id":"11300000-0000-0000-0000-000000000201"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000506','11300000-0000-0000-0000-000000000001','2026-2027','D-A7 3-4 yas gecer',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000401","class_id":"11300000-0000-0000-0000-000000000201"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000507','11300000-0000-0000-0000-000000000001','2026-2027','D-A8 3 - 4 YAS gecer',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000402","class_id":"11300000-0000-0000-0000-000000000202"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000508','11300000-0000-0000-0000-000000000001','2026-2027','D-A9 karisik kisit yok',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000403","class_id":"11300000-0000-0000-0000-000000000204"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000509','11300000-0000-0000-0000-000000000001','2026-2027','D-SUCCESS basarili uygulama',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000409","class_id":"11300000-0000-0000-0000-000000000204"},{"child_id":"11300000-0000-0000-0000-000000000408","class_id":"11300000-0000-0000-0000-000000000202"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000510','11300000-0000-0000-0000-000000000002','2026-2027','D-ORG2 yabanci taslak',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft', '{"yerlesen":[],"yerlesemeyen":[]}'::jsonb,
     'dddd1130-0000-0000-0000-000000000001'),
  ('11300000-0000-0000-0000-000000000511','11300000-0000-0000-0000-000000000001','2026-2027','D-S7 org1 taslak (sabit id)',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft', '{"yerlesen":[],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  -- B0-d (plan Dalga B): ayni child_id (401) iki kez, apply_distribution'in
  -- erisim/kapasite/yas dogrulamasindan ONCE, en erken noktada reddetmesi
  -- icin. Sinif/cocuk erisilebilir olsa BILE (401 org1'in Merkez cocugu,
  -- 201/202 org1'in Merkez siniflari) mukerrer kontrolu ilk sirada calisir.
  ('11300000-0000-0000-0000-000000000512','11300000-0000-0000-0000-000000000001','2026-2027','D-B0 mukerrer child_id',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000401","class_id":"11300000-0000-0000-0000-000000000201"},{"child_id":"11300000-0000-0000-0000-000000000401","class_id":"11300000-0000-0000-0000-000000000202"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001'),
  -- D-1 (plan Dalga D-1, T-3): onceden siniflI cocuk (408, Papatya/202) yas+
  -- kapasite uyan BASKA bir sinifa (Lale/201) tasinir -> degisen=1, yerlesen=0
  -- (asagida test 42'de kullanilir; 42'ye kadarki testler Papatya/Lale/Karisik
  -- doluluklarini degistirir, bu fikstur o NIHAI durumu varsayar).
  ('11300000-0000-0000-0000-000000000513','11300000-0000-0000-0000-000000000001','2026-2027','D-D1 mevcut cocuk baska sinifa',
     '{"mod":"sinifsizlar"}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"11300000-0000-0000-0000-000000000408","class_id":"11300000-0000-0000-0000-000000000201"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1130-0000-0000-0000-000000000001');

-- Geçici yardımcılar (yalnız bu transaction) — kalıp: 112_g64_import_children.sql.
create function pg_temp.g66_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.g66_hex(seed text) returns text
language sql immutable as $$ select md5(seed) || md5(seed || 'x') $$;
create function pg_temp.g66_criteria(p_mod text, p_seed text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('mod', p_mod, 'class_ids', '[]'::jsonb, 'location_id', null,
    'kurallar', jsonb_build_object('cinsiyet', false, 'yas', false, 'kardes', false, 'ozel_egitim_tavan', null),
    'seed', p_seed, 'referans_tarihi', '2026-09-01') $$;
create function pg_temp.g66_result(p_yerlesen jsonb) returns jsonb
language sql immutable as $$ select jsonb_build_object('yerlesen', p_yerlesen, 'yerlesemeyen', '[]'::jsonb) $$;
create function pg_temp.g66_save_p(org uuid, id uuid, title text, period text, criteria jsonb, result jsonb, hash text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'id', id, 'title', title, 'period', period,
    'criteria', criteria, 'result', result, 'result_hash', hash) $$;
create function pg_temp.g66_apply_p(org uuid, id uuid) returns jsonb
language sql immutable as $$ select jsonb_build_object('organization_id', org, 'id', id) $$;
create function pg_temp.g66_roster_p(org uuid, year text, loc uuid) returns jsonb
language sql immutable as $$
  select jsonb_build_object('organization_id', org, 'academic_year', year, 'location_id', loc) $$;
-- pg_temp fonksiyonları `authenticated` rolünde de çağrılır; 'permission denied for
-- function g66_*' görülürse burada açık `grant execute … to authenticated;` eklenir
-- (G40 toptan revoke `public` şemasına özgüdür, `pg_temp`'e dokunmaz — 112 dersi).

-- ════════════════════════════════════════════════════════════════════
-- ROSTER — get_distribution_roster
-- ════════════════════════════════════════════════════════════════════

-- 1) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- 2) owner: cocuk/sinif sayisi dogru (10 aktif cocuk, 5 sinif 2026-2027)
set local role authenticated; select pg_temp.g66_jwt('aaaa1130-0000-0000-0000-000000000001');
select is((
  select jsonb_array_length(r->'cocuklar')::text || ':' || jsonb_array_length(r->'siniflar')::text
  from public.get_distribution_roster(pg_temp.g66_roster_p(
    '11300000-0000-0000-0000-000000000001', '2026-2027', null)) r),
  '10:5', '2: owner roster -> 10 cocuk, 5 sinif'); -- 2

-- 3) family_key = min guardian_id (kucuk guardian ...601)
select is((
  select elem->>'family_key'
  from public.get_distribution_roster(pg_temp.g66_roster_p(
    '11300000-0000-0000-0000-000000000001', '2026-2027', null)) r,
    jsonb_array_elements(r->'cocuklar') elem
  where (elem->>'child_id')::uuid = '11300000-0000-0000-0000-000000000410'),
  '11300000-0000-0000-0000-000000000601', '3: family_key en kucuk guardian_id'); -- 3

-- 4) Papatya sinifinin 'mevcut'u dogru (yalniz CH_EXIST)
select is((
  select (elem->>'mevcut')::int
  from public.get_distribution_roster(pg_temp.g66_roster_p(
    '11300000-0000-0000-0000-000000000001', '2026-2027', null)) r,
    jsonb_array_elements(r->'siniflar') elem
  where (elem->>'class_id')::uuid = '11300000-0000-0000-0000-000000000202'),
  1, '4: Papatya mevcut = 1'); -- 4

-- 5) Y2-2: aboneliksiz org (org3) -> abonelik_yok iddiası kalktı (abonelik kapısı söküldü); numaralar yeniden yazılmaz.

-- 6) academic_year '2026' -> gecersiz_girdi (7'nin negatifi)
select throws_ok($$select public.get_distribution_roster(pg_temp.g66_roster_p(
  '11300000-0000-0000-0000-000000000001', '2026', null))$$,
  'P0001', 'gecersiz_girdi', '6: gecersiz academic_year -> gecersiz_girdi'); -- 6
-- 7) academic_year '2026-2027' gecer (6'nin pozitif esi)
select lives_ok($$select public.get_distribution_roster(pg_temp.g66_roster_p(
  '11300000-0000-0000-0000-000000000001', '2026-2027', null))$$,
  '7: gecerli academic_year -> lives_ok'); -- 7
reset role;

-- 8) Y5-4: admin1 okulun BÜTÜN kampüslerini görür — Sube roster'ı gelir
-- (fikstür: Sube'de 1 sınıfsız çocuk Su Sube1, 1 sınıf PapatyaSube)
set local role authenticated; select pg_temp.g66_jwt('bbbb1130-0000-0000-0000-000000000001');
select is((
  select jsonb_array_length(r->'cocuklar')::text || ':' || jsonb_array_length(r->'siniflar')::text
  from public.get_distribution_roster(pg_temp.g66_roster_p(
    '11300000-0000-0000-0000-000000000001', '2026-2027', '11300000-0000-0000-0000-000000000102')) r),
  '1:1', '8: Y5-4 kampus admin1 okulun obur kampusu (Sube) roster i -> 1 cocuk, 1 sinif'); -- 8
-- 9) admin1: erisilebilir kampus (Merkez) gecer (8'in pozitif esi)
select lives_ok($$select public.get_distribution_roster(pg_temp.g66_roster_p(
  '11300000-0000-0000-0000-000000000001', '2026-2027',
  (select id from locations where organization_id = '11300000-0000-0000-0000-000000000001' and name = 'Merkez')))$$,
  '9: erisilebilir kampus (Merkez) -> lives_ok'); -- 9
reset role;

-- ════════════════════════════════════════════════════════════════════
-- SAVE — save_distribution
-- ════════════════════════════════════════════════════════════════════

-- 10) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g66_jwt('aaaa1130-0000-0000-0000-000000000001');
-- 11) owner insert basarili (lives_ok — donus degeri AYRI bir statement'ta
--     okunur: ayni statement icinde fonksiyonun kendi INSERT'ini bir JOIN'la
--     geri okumak MVCC anlik-goruntusu yuzunden NULL doner — Dalga A dersi).
select lives_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, 'G66-113-S1-Taslak', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('s1')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('h1')))$$,
  '11: owner insert -> lives_ok'); -- 11
-- 12) 11'in yazdigi satir (sabit 's1' tohumuyla bulunur) status='draft'
select is((
  select status from distributions
  where organization_id = '11300000-0000-0000-0000-000000000001' and seed = pg_temp.g66_hex('s1')),
  'draft', '12: owner insert -> status draft'); -- 12

-- 13) draft update basarili (ayni id, sabit 's1' tohumuyla bulunur)
select lives_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001',
  (select id from distributions where organization_id = '11300000-0000-0000-0000-000000000001' and seed = pg_temp.g66_hex('s1')),
  'G66-113-S1-Guncellendi', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('s1')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('h1')))$$,
  '13: draft guncelleme -> lives_ok'); -- 13
-- 14) 13'un guncelledigi satirin title'i degisti
select is((
  select title from distributions
  where organization_id = '11300000-0000-0000-0000-000000000001' and seed = pg_temp.g66_hex('s1')),
  'G66-113-S1-Guncellendi', '14: draft guncelleme basarili (title guncellendi)'); -- 14

-- 15) baslik 121 karakter -> gecersiz_girdi (16'nin negatifi)
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, repeat('a', 121), '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('u1')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('u1h')))$$,
  'P0001', 'gecersiz_girdi', '15: baslik 121 karakter -> gecersiz_girdi'); -- 15
-- 16) baslik 120 karakter gecer (15'in pozitif esi)
select lives_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, repeat('a', 120), '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('u2')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('u2h')))$$,
  '16: baslik 120 karakter -> lives_ok'); -- 16

-- 17) result_hash 63 hex -> gecersiz_girdi (19'un negatifi)
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, 'Hash Kisa', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('u3')), pg_temp.g66_result('[]'::jsonb),
  repeat('a', 63)))$$,
  'P0001', 'gecersiz_girdi', '17: result_hash 63 hex -> gecersiz_girdi'); -- 17
-- 18) result_hash buyuk harfli 64 -> gecersiz_girdi (19'un negatifi)
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, 'Hash Buyuk Harf', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('u4')), pg_temp.g66_result('[]'::jsonb),
  upper(pg_temp.g66_hex('u4h'))))$$,
  'P0001', 'gecersiz_girdi', '18: result_hash buyuk harf -> gecersiz_girdi'); -- 18
-- 19) result_hash gecerli 64 hex gecer (17/18'in pozitif esi)
select lives_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, 'Hash Gecerli', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('u5')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('u5h')))$$,
  '19: result_hash 64 hex -> lives_ok'); -- 19
reset role;

-- 20) org2 kullanicisi org1 taslagini update -> gecersiz_girdi (izolasyon).
--     Sabit id (D-S7, ...0511) kullanilir: dinamik seed-lokatoru RLS altinda
--     org2 kullanicisina NULL donerdi (org1'in satirini goremez), bu da id
--     NULL'a cokup yanlislikla INSERT dalina duserdi — Dalga A dersi.
set local role authenticated; select pg_temp.g66_jwt('dddd1130-0000-0000-0000-000000000001');
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000002', '11300000-0000-0000-0000-000000000511',
  'Yabanci Guncelleme', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('s20')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('s20h')))$$,
  'P0001', 'gecersiz_girdi', '20: org2 kullanicisi org1 taslagini update -> gecersiz_girdi'); -- 20
reset role;

-- ════════════════════════════════════════════════════════════════════
-- APPLY — apply_distribution
-- ════════════════════════════════════════════════════════════════════

-- 21) teacher -> yetkisiz: Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

set local role authenticated; select pg_temp.g66_jwt('aaaa1130-0000-0000-0000-000000000001');

-- 22) baska okulun cocugu -> gecersiz_girdi
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000501'))$$,
  'P0001', 'gecersiz_girdi', '22: baska okulun cocugu -> gecersiz_girdi'); -- 22

-- 23) baska okulun sinifi -> gecersiz_girdi
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000502'))$$,
  'P0001', 'gecersiz_girdi', '23: baska okulun sinifi -> gecersiz_girdi'); -- 23
reset role;

-- 24) Y5-4: admin1 okulun öbür kampüsünün (Sube) sınıfına dağıtımı uygular —
-- çıplak çağrı, etki ayrı komutla ölçülür (503 ve çocuk 407 dosyada başka
-- iddiada geçmez).
set local role authenticated; select pg_temp.g66_jwt('bbbb1130-0000-0000-0000-000000000001');
select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000503'));
reset role;
select results_eq($$select count(*)::int from children
  where id = '11300000-0000-0000-0000-000000000407' and class_id = '11300000-0000-0000-0000-000000000205'$$,
  array[1], '24: Y5-4 kampus admin1 Sube sinifina (PapatyaSube) dagitimi uygular, cocuk sinifa yerlesti'); -- 24

set local role authenticated; select pg_temp.g66_jwt('aaaa1130-0000-0000-0000-000000000001');

-- 25) kapasite asimi -> kapasite_asimi
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000504'))$$,
  'P0001', 'kapasite_asimi', '25: kapasite asimi -> kapasite_asimi'); -- 25
-- 26) atomiklik: kapasite asiminda 0 yazim (her iki cocuk hala class_id null)
select is((
  select bool_and(class_id is null)
  from children where id in ('11300000-0000-0000-0000-000000000404','11300000-0000-0000-0000-000000000405')),
  true, '26: kapasite asiminda 0 yazim (atomiklik)'); -- 26

-- 27) yas grubu disi cocuk -> yas_grubu_uyumsuz
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000505'))$$,
  'P0001', 'yas_grubu_uyumsuz', '27: yas grubu disi cocuk -> yas_grubu_uyumsuz'); -- 27

-- 28) '3-4 yaş' sinifina uyan cocuk gecer
select lives_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000506'))$$,
  '28: 3-4 yas deseni gecer'); -- 28

-- 29) '3 - 4 YAŞ' sinifina uyan cocuk gecer
select lives_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000507'))$$,
  '29: 3 - 4 YAS (bosluklu, buyuk harf) deseni gecer'); -- 29

-- 30) 'karışık' age_group -> yas kisiti yok (27'nin ayni cocugu, ama simdi karisik sinifina)
select lives_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000508'))$$,
  '30: karisik age_group -> yas kisiti yok'); -- 30

-- 31) basarili uygulama donusu {yerlesen, degisen} dogru (D-1/T-3: yerlesen =
--     sinifsizdan sinifa (409, onceden null), degisen = siniftan siniFa (408
--     zaten 202'deydi ve 202'de KALDI -> degisen 0, hareket yok sayilir))
select is((
  select (r->>'yerlesen') || ':' || (r->>'degisen')
  from public.apply_distribution(pg_temp.g66_apply_p(
    '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000509')) r),
  '1:0', '31: donus {yerlesen:1, degisen:0}'); -- 31

-- 32) class_id yalniz degisen cocukta yazildi (CH_MAIN -> Karisik; CH_EXIST hala Papatya)
--     31'in ayri (SONRAKI) statement'i — 31'in ayni statement'inda okunsaydi
--     MVCC anlik-goruntusu yuzunden guncelleme-oncesi degeri gorurdu.
select is((
  select
    (select class_id from children where id = '11300000-0000-0000-0000-000000000409')::text || ':' ||
    (select class_id from children where id = '11300000-0000-0000-0000-000000000408')::text),
  '11300000-0000-0000-0000-000000000204:11300000-0000-0000-0000-000000000202',
  '32: class_id yalniz degisende yazildi'); -- 32

-- 33) distributions status='applied' + applied_at not null
select is((
  select status || ':' || (applied_at is not null)::text
  from distributions where id = '11300000-0000-0000-0000-000000000509'),
  'applied:true', '33: distributions status applied + applied_at dolu'); -- 33

-- 34) audit 'distribution.applied' TAM 1 satir
select is((
  select count(*)::int from audit_log
  where action = 'distribution.applied' and entity_id = '11300000-0000-0000-0000-000000000509'),
  1, '34: distribution.applied tam 1 satir'); -- 34

-- 35) o satirin diff'inde cocuk adi/soyadi GECMEZ (CH_MAIN'in adi 'Mert')
select is((
  select diff::text not ilike '%Mert%' and not (diff ? 'first_name') and not (diff ? 'last_name')
  from audit_log
  where action = 'distribution.applied' and entity_id = '11300000-0000-0000-0000-000000000509'),
  true, '35: diff ad/soyad tasimaz'); -- 35

-- 36) 'child.class_assigned' satir sayisi = yazilan satir (yerlesen+degisen, 1)
select is((
  select count(*)::int from audit_log
  where action = 'child.class_assigned'
    and diff->>'distribution_id' = '11300000-0000-0000-0000-000000000509'),
  1, '36: child.class_assigned sayisi = yazilan satir (yerlesen+degisen)'); -- 36

-- 37) ikinci apply -> gecersiz_durum
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000509'))$$,
  'P0001', 'gecersiz_durum', '37: ikinci apply -> gecersiz_durum'); -- 37

-- 38) applied taslaga save_distribution ile update -> gecersiz_durum
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000509',
  'Uygulanmis Guncelleme', '2026-2027',
  pg_temp.g66_criteria('sinifsizlar', pg_temp.g66_hex('s38')), pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('s38h')))$$,
  'P0001', 'gecersiz_durum', '38: applied taslaga update -> gecersiz_durum'); -- 38

-- 39) org2 taslagini org1 kullanicisi apply -> gecersiz_girdi (izolasyon)
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000510'))$$,
  'P0001', 'gecersiz_girdi', '39: org2 taslagini org1 kullanicisi apply -> gecersiz_girdi'); -- 39

-- ════════════════════════════════════════════════════════════════════
-- B0 (plan Dalga B) — Opus bulgulari: mukerrer child_id + eksik referans_tarihi
-- ════════════════════════════════════════════════════════════════════

-- 40) result.yerlesen icinde ayni child_id iki kez -> gecersiz_girdi (hicbir
--     yazma olmadan, erisim/kapasite/yas dogrulamasindan ONCE reddedilir).
select throws_ok($$select public.apply_distribution(pg_temp.g66_apply_p(
  '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000512'))$$,
  'P0001', 'gecersiz_girdi', '40: yerlesen icinde mukerrer child_id -> gecersiz_girdi'); -- 40

-- 41) criteria'da 'referans_tarihi' anahtari YOKKEN save_distribution ->
--     gecersiz_girdi (B0-b: location_id/referans_tarihi sekil dogrulamasi).
select throws_ok($$select public.save_distribution(pg_temp.g66_save_p(
  '11300000-0000-0000-0000-000000000001', null, 'Referans Eksik', '2026-2027',
  jsonb_build_object(
    'mod', 'sinifsizlar', 'class_ids', '[]'::jsonb, 'location_id', null,
    'kurallar', jsonb_build_object('cinsiyet', false, 'yas', false, 'kardes', false, 'ozel_egitim_tavan', null),
    'seed', pg_temp.g66_hex('nr1')),
  pg_temp.g66_result('[]'::jsonb),
  pg_temp.g66_hex('nr1h')))$$,
  'P0001', 'gecersiz_girdi', '41: criteria referans_tarihi anahtari eksik -> gecersiz_girdi'); -- 41
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D-1 (plan Dalga D-1, T-3) — apply_distribution sayaç tanımı: yerlesen =
-- sınıfsızdan sınıfa, degisen = sınıftan BAŞKA bir sınıfa (onay metniyle
-- aynı tanım — bkz. 20260917130000_g66_d1_sayac_tanimi.sql).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated; select pg_temp.g66_jwt('aaaa1130-0000-0000-0000-000000000001');

-- 42) onceden siniflI cocuk (408, Papatya/202) yas+kapasite uyan BASKA
--     sinifa (Lale/201) tasinir -> {yerlesen:0, degisen:1}
select is((
  select (r->>'yerlesen') || ':' || (r->>'degisen')
  from public.apply_distribution(pg_temp.g66_apply_p(
    '11300000-0000-0000-0000-000000000001', '11300000-0000-0000-0000-000000000513')) r),
  '0:1', '42: mevcut cocuk baska sinifa -> {yerlesen:0, degisen:1}'); -- 42
reset role;

select * from finish();
rollback;
