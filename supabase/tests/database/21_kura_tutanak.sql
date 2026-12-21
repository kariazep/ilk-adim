-- Aşama 12 Görev 12 — `documents` storage bucket'ı + policy'si
-- (20260804100000_kura_tutanak_bucket.sql). Kalıp: 09_children.sql'in
-- child-photos depolama negatif-izolasyon bloğu AYNEN (coalesce fail-closed,
-- A7 dersi) — TEK fark: documents'ın yazma policy'si HİÇ YOK (yalnız
-- lottery-report EF'inin service_role client'ı yazar), bu yüzden AYRICA
-- "authenticated hiç kimse INSERT edemez" throws_ok'u eklendi.
--
-- Kurulum: Org A21 (owner+admin) — tutanak yoluna owner/admin SELECT edebilir
-- (Y5-4b: teacher fikstürü ve "teacher EDEMEZ" iddiası çıktı — rol dışı üyelik
-- yalnız duman dosyasında). Org B21 (owner) — çapraz-kiracı negatif izolasyon.

begin;
create extension if not exists pgtap with schema extensions;
select plan(6); -- Y5-4b: 7→6 — "org A21 teacher'ı tutanak yolunu SELECT EDEMEZ" (5) teacher hesabının fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa21-0000-0000-0000-000000000001','authenticated','authenticated','owner-a21@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb21-0000-0000-0000-000000000001','authenticated','authenticated','admin-a21@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd21-0000-0000-0000-000000000001','authenticated','authenticated','owner-b21@test.local', now());

insert into organizations (id, name, slug) values
  ('21101010-1010-1010-1010-101010101011','Okul A21','okul-a21-test'),
  ('21101010-1010-1010-1010-101010101012','Okul B21','okul-b21-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('21101010-1010-1010-1010-101010101011','aaaaaa21-0000-0000-0000-000000000001','owner','active'),
  ('21101010-1010-1010-1010-101010101011','bbbbbb21-0000-0000-0000-000000000001','admin','active'),
  ('21101010-1010-1010-1010-101010101012','dddddd21-0000-0000-0000-000000000001','owner','active');

-- ── Yapı ────────────────────────────────────────────────────────────
select results_eq(
  $$select count(*)::int from storage.buckets where id='documents' and not public$$,
  array[1], 'documents PRIVATE bucket var'); -- 1
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'documents_%'$$,
  array[1], 'documents için yalnız 1 storage policy var (select) — yazma service_role''dendir'); -- 2

-- service_role bağlamı: lottery-report EF'inin service client'ı simüle
-- edilir (RLS bypass) — 09_children.sql'deki `reset role` kalıbı AYNEN.
reset role;
insert into storage.objects (bucket_id, name) values
  ('documents', '21101010-1010-1010-1010-101010101011/kura-tutanaklari/lottery-21.pdf');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa21-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='documents' and name='21101010-1010-1010-1010-101010101011/kura-tutanaklari/lottery-21.pdf'$$,
  array[1], 'storage: org A21 owner''ı KENDİ org''unun tutanak yolunu SELECT edebilir'); -- 3

select set_config('request.jwt.claims','{"sub":"bbbbbb21-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='documents' and name='21101010-1010-1010-1010-101010101011/kura-tutanaklari/lottery-21.pdf'$$,
  array[1], 'storage: org A21 admin''ı da AYNI tutanak yolunu SELECT edebilir'); -- 4

select set_config('request.jwt.claims','{"sub":"dddddd21-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='documents' and name='21101010-1010-1010-1010-101010101011/kura-tutanaklari/lottery-21.pdf'$$,
  array[0], 'storage: B21-org owner''ı A21-org''un tutanağını SELECT EDEMEZ (çapraz-kiracı izolasyon)'); -- 6

select set_config('request.jwt.claims','{"sub":"aaaaaa21-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('documents', '21101010-1010-1010-1010-101010101011/kura-tutanaklari/baska.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'storage: authenticated hiç kimse (kendi org owner''ı dahil) documents''e İSTEMCİDEN INSERT EDEMEZ — yalnız service_role yazar'); -- 7

select * from finish();
rollback;
