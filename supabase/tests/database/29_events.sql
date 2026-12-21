-- Dalga 2 (iletişim) Görev 10 — şema izolasyon testleri: events (yapı +
-- CHECK/unique kısıtları + okul-geneli RLS: SELECT tüm org üyeleri, INSERT/
-- UPDATE/DELETE yalnız owner/admin) + import_meb_event RPC (ÜÇ KAPI +
-- idempotent upsert + audit). Kaynak: .superpowers/sdd/2026-08-05-dalga-2-
-- iletisim/gorev-10-brief.md Adım 2 (6 kategori AYNEN + yapısal/abonelik-kapısı
-- güçlendirme eki, Görev 1/7 öz-inceleme emsali). İskelet:
-- 28_media_items.sql (iki-org kurulumu + throws_ok 4-argümanlı biçim + set
-- local role kalıbı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(19); -- Y2-2: 26→25 — "import_meb_event: aboneliksiz org (B29) abonelik_yok ile reddedilir" iddiası kalktı (abonelik kapısı söküldü) · Y5-2: 25→24 — "veli okul-geneli İKİ etkinliği de sayar" çıktı (events_select veli dalı düştü); sondaki sıra numarası yorumları eski numarayı taşır · Y5-4b: 24→19 — veli A29 ve öğretmen A29'un beş iddiası (11, 12, 17, 18, 21) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında; çapraz-kiracı karşılığı 14 ve 16 owner ile ölçülür)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A29: owner (Y5-4b: teacher ve parent fikstürü çıktı — events RLS'i
--   child/class daraltması KULLANMAZ, yalnız current_org_ids() + rol).
-- Org B29: owner — izolasyon hedefi (aboneliksiz — abonelik kapısı testi).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa29-0000-0000-0000-000000000001','authenticated','authenticated','owner-a29@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd29-0000-0000-0000-000000000001','authenticated','authenticated','owner-b29@test.local', now());

insert into organizations (id, name, slug) values
  ('29101010-1010-1010-1010-101010101011','Okul A29','okul-a29-test'),
  ('29101010-1010-1010-1010-101010101012','Okul B29','okul-b29-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('29101010-1010-1010-1010-101010101011','aaaaaa29-0000-0000-0000-000000000001','owner','active'),
  ('29101010-1010-1010-1010-101010101012','dddddd29-0000-0000-0000-000000000001','owner','active');

-- events fixture (superuser/table sahibi — RLS bypass):
-- e1: A29/school (meb_key null) · e3: A29/meb (unique-çakışma negatifi için
-- meb_key dolu) · e2: B29/school (izolasyon hedefi). Org A29 kurulum sonrası
-- İKİ satır taşır (e1+e3).
insert into events (id, organization_id, title, event_date, type, source, meb_key, created_by) values
  ('29601000-0000-0000-0000-000000000001','29101010-1010-1010-1010-101010101011','Veli Toplantısı Ekim','2026-10-05','veli_toplantisi','school',null,'aaaaaa29-0000-0000-0000-000000000001'),
  ('29601000-0000-0000-0000-000000000003','29101010-1010-1010-1010-101010101011','Fixture Çakışma','2026-11-11','resmi_tatil','meb','fixture-cakisma-anahtari','aaaaaa29-0000-0000-0000-000000000001'),
  ('29601000-0000-0000-0000-000000000002','29101010-1010-1010-1010-101010101012','Org B29 Etkinlik','2026-10-06','okul_etkinligi','school',null,'dddddd29-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: tablo + RLS + PK + indeksler.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','events','events tablosu var'); -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='events'),
  true, 'events RLS açık'); -- 2
select col_is_pk('public','events','id','events.id PK'); -- 3
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='events'
    and indexname='events_organization_id_event_date_idx'$$,
  'events (organization_id, event_date) index''i var'); -- 4
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='events'
    and indexname='events_organization_id_meb_key_key'$$,
  'events (organization_id, meb_key) PARTIAL unique index''i var'); -- 5

-- ════════════════════════════════════════════════════════════════════
-- (2) Yapı: CHECK/unique kısıtları.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into events (organization_id, title, event_date, type, created_by)
    values ('29101010-1010-1010-1010-101010101011','Gecersiz Tur','2026-12-01','tatil','aaaaaa29-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: gecersiz type (tatil) reddedilir'); -- 6
select throws_ok(
  $$insert into events (organization_id, title, event_date, type, source, created_by)
    values ('29101010-1010-1010-1010-101010101011','Gecersiz Kaynak','2026-12-01','diger','ilkadim','aaaaaa29-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: gecersiz source (ilkadim) reddedilir'); -- 7
select throws_ok(
  $$insert into events (organization_id, title, event_date, type, created_by)
    values ('29101010-1010-1010-1010-101010101011','   ','2026-12-01','diger','aaaaaa29-0000-0000-0000-000000000001')$$,
  '23514', null,
  'check: bos/yalnizca-bosluk title reddedilir'); -- 8
select throws_ok(
  $$insert into events (organization_id, title, event_date, type, source, meb_key, created_by)
    values ('29101010-1010-1010-1010-101010101011','Mukerrer Anahtar','2026-12-02','diger','meb',
            'fixture-cakisma-anahtari','aaaaaa29-0000-0000-0000-000000000001')$$,
  '23505', null,
  'unique: ayni org+meb_key icin ikinci satir reddedilir (import_meb_event idempotency sigortasi)'); -- 9

-- (3) Y5-4b: veli bloğu (11, 12) rol dışı üyelikle birlikte çıktı; çapraz-kiracı
-- karşılığı 14 ve 16 (owner).

-- ════════════════════════════════════════════════════════════════════
-- (4) Owner (org A29): org-tümünü görür, org-B29''ninkini GÖRMEZ. Owner B29
-- (simetri): yalnız kendi org''unun etkinliğini görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa29-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A29''nın İKİ etkinliğini de görür'); -- 13
select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A29''dan org-B29''nin etkinliğini GÖRMEZ'); -- 14

select set_config('request.jwt.claims','{"sub":"dddddd29-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B29 kendi org''unun etkinliğini görür (simetri)'); -- 15
select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B29 org-A29''nın etkinliklerini GÖRMEZ (çapraz-kiracı izolasyon)'); -- 16

reset role;

-- ════════════════════════════════════════════════════════════════════
-- (5) INSERT RLS: owner EDER (brief Adım 2 (3) AYNEN). Y5-4b: veli / öğretmen
-- doğrudan insert reddi iddiaları (17, 18) rol dışı üyelikle birlikte çıktı.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa29-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$insert into events (organization_id, title, event_date, type, created_by)
    values ('29101010-1010-1010-1010-101010101011','Owner Etkinligi','2026-12-04','okul_etkinligi','aaaaaa29-0000-0000-0000-000000000001')$$,
  'RLS: owner events''e doğrudan insert EDER'); -- 19
select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101011'$$,
  array[3], 'owner insert''i sonrası org-A29''da ÜÇ etkinlik'); -- 20
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Görev 10: import_meb_event RPC testleri (brief Adım 2 (4)(5)(6)).
-- ════════════════════════════════════════════════════════════════════

-- (6) Y5-4b: teacher import_meb_event → yetkisiz iddiası (21) rol dışı üyelikle birlikte çıktı.

-- (7) Y2-2: owner-b29 (aboneliksiz org) import_meb_event → abonelik_yok iddiası (22) kalktı — abonelik kapısı söküldü.

-- (8) owner-a29: import_meb_event iki kez → tek satır + AYNI id (idempotent).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa29-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.import_meb_event('29101010-1010-1010-1010-101010101011','test29-rpc-anahtari','RPC Test Etkinligi','2027-03-03','okul_etkinligi')$$,
  'import_meb_event: owner ilk çağrıda gerçek insert yapar'); -- 23
select results_eq(
  $$select (select id from events where organization_id='29101010-1010-1010-1010-101010101011' and meb_key='test29-rpc-anahtari')
      = public.import_meb_event('29101010-1010-1010-1010-101010101011','test29-rpc-anahtari','RPC Test Etkinligi','2027-03-03','okul_etkinligi')$$,
  array[true],
  'import_meb_event: ikinci çağrı MEVCUT satırın id''sini döner (idempotent, results_eq)'); -- 24
select results_eq(
  $$select count(*)::int from events where organization_id='29101010-1010-1010-1010-101010101011' and meb_key='test29-rpc-anahtari'$$,
  array[1], 'import_meb_event: iki çağrı sonrası TEK satır (idempotent insert)'); -- 25
select results_eq(
  $$select count(*)::int from audit_log where organization_id='29101010-1010-1010-1010-101010101011' and action='event.meb_imported'$$,
  array[1], 'audit_log: iki başarılı import_meb_event çağrısı için TEK event.meb_imported satırı (idempotent tekrar audit YAZMAZ)'); -- 26
reset role;

select * from finish();
rollback;
