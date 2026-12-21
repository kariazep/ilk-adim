-- Y4-7 (Sınıf–öğretmen ataması personel kaydına) — class_teachers.staff_member_id, ekleme politikasının
-- personel dalı, get_rollover_roster öğretmen sayımı ve düşen paylaşım / aktarma izleri pgTAP.
-- Kaynak: koşu kartı docs/superpowers/plans/y4-kartlar/y4-7-sinif-ogretmen-atamasi.md (P1; F1, F2, F4, F5).
-- Migration: 20261123100000_y4_sinif_ogretmen_personel.sql.
-- İskelet / üslup emsali: 145_y4_gorusme_notlari.sql (iki okul + rol negatifleri), 08_staff_classes.sql.
--
-- UUID öneki (dosya no 146): okul A 14600000-…-00000000000a, okul B …00000000000b.
-- Kullanıcılar: a1460000… owner A · f1460000… owner B (izolasyon hedefi). c1460000… teacher A
-- hesabı, üyeliği ve rol negatifi C1 Y5-4b'de kalktı.
-- Personel: S1 (okul A, ogretmen) · SB (okul B, ogretmen — başka okul negatifi).
-- Kampüs: organizations tetikleyicisinin açtığı varsayılan "Merkez" kullanılır.
--
-- K4 (sahte-yeşil) kuralı: her negatifin aynı dosyada pozitif ikizi vardır (başka okulun personeli 23503 ↔ kendi okulun personeli eklenir; ikinci kez 23505 ↔
-- ilk ekleme; owner B 0 satır ↔ owner A 1 satır; silme sonrası 0 ↔ silme öncesi 1).
--
-- Y5-3b (20261210100000_y5_hesap_bagi_kolonlari.sql): class_teachers.user_id ve
-- class_teachers_user_or_staff_check düştü; staff_member_id NOT NULL oldu. Yalnız-hesap
-- ataması fikstürü çıktı (bu biçim artık kurulamaz). A2 yokluk iddiasına, A3 col_not_null'a,
-- A7 "kısıt YOK"a, B4 (ikisi de boş → 23514) "staff_member_id boş → 23502"ye çevrildi; B2'nin
-- sorgusundan user_id koşulu çıktı.

begin;
create extension if not exists pgtap with schema extensions;
select plan(22); -- Y5-4b: 23→22 — C1 (öğretmen 42501) iddiası ile teacher üyeliği kalktı · Y5-3b: 23→23 — A2, A3, A7, B4 çevrildi (dosya başı notu)

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','a1460000-0000-0000-0000-000000000001','authenticated','authenticated','owner-a146@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','f1460000-0000-0000-0000-000000000001','authenticated','authenticated','owner-b146@test.local', now());

insert into organizations (id, name, slug) values
  ('14600000-0000-0000-0000-00000000000a','Okul A146','okul-a146-test'),
  ('14600000-0000-0000-0000-00000000000b','Okul B146','okul-b146-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14600000-0000-0000-0000-00000000000a','a1460000-0000-0000-0000-000000000001','owner','active'),
  ('14600000-0000-0000-0000-00000000000b','f1460000-0000-0000-0000-000000000001','owner','active');

-- get_rollover_roster cari yılı bu satırdan okur (takvime bağımlı olmasın — 130 emsali).
insert into organization_settings (organization_id, current_academic_year, updated_by) values
  ('14600000-0000-0000-0000-00000000000a','2026-2027','a1460000-0000-0000-0000-000000000001');

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('14601000-0000-0000-0000-000000000001','14600000-0000-0000-0000-00000000000a','Sinif146','2026-2027',
     (select id from locations where organization_id='14600000-0000-0000-0000-00000000000a' and name='Merkez'));

insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('14602000-0000-0000-0000-000000000001','14600000-0000-0000-0000-00000000000a','Ogretmen146 A','ogretmen','sabah', true,
     (select id from locations where organization_id='14600000-0000-0000-0000-00000000000a' and name='Merkez')),
  ('14602000-0000-0000-0000-000000000002','14600000-0000-0000-0000-00000000000b','Ogretmen146 B','ogretmen','sabah', true,
     (select id from locations where organization_id='14600000-0000-0000-0000-00000000000b' and name='Merkez'));

create function pg_temp.g146_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- A — Şema (F1)
-- ════════════════════════════════════════════════════════════════════

select has_column('public', 'class_teachers', 'staff_member_id', 'A1: class_teachers.staff_member_id var'); -- 1
select hasnt_column('public', 'class_teachers', 'user_id', 'A2: class_teachers.user_id YOK (Y5-3b)'); -- 2
select col_not_null('public', 'class_teachers', 'staff_member_id', 'A3: class_teachers.staff_member_id boş olamaz (Y5-3b)'); -- 3
select fk_ok('public', 'class_teachers', array['organization_id', 'staff_member_id'],
             'public', 'staff_members', array['organization_id', 'id'],
  'A4: (organization_id, staff_member_id) → staff_members (organization_id, id) bileşik yabancı anahtar'); -- 4
select ok(exists (
  select 1 from pg_constraint
  where conrelid = 'public.class_teachers'::regclass and conname = 'class_teachers_staff_member_fkey'
    and contype = 'f' and confdeltype = 'c'),
  'A5: personel yabancı anahtarı on delete cascade'); -- 5
select col_is_unique('public', 'class_teachers', array['class_id', 'staff_member_id'],
  'A6: (class_id, staff_member_id) tekil'); -- 6
select ok(not exists (
  select 1 from pg_constraint
  where conrelid = 'public.class_teachers'::regclass and conname = 'class_teachers_user_or_staff_check'),
  'A7: user_id / staff_member_id CHECK kısıtı YOK (Y5-3b: kolonla düştü)'); -- 7
select has_index('public', 'class_teachers', 'class_teachers_staff_member_id_idx',
  'A8: staff_member_id dizini var'); -- 8

-- ════════════════════════════════════════════════════════════════════
-- B — owner A personel atar (F2 personel dalı) + kısıt negatifleri
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.g146_jwt('a1460000-0000-0000-0000-000000000001');

select lives_ok(
  $$insert into public.class_teachers (organization_id, class_id, staff_member_id, is_lead)
    values ('14600000-0000-0000-0000-00000000000a','14601000-0000-0000-0000-000000000001',
            '14602000-0000-0000-0000-000000000001', true)$$,
  'B1: owner A sınıfa kendi okulunun personelini atar'); -- 9
select results_eq(
  $$select count(*)::int from public.class_teachers
    where class_id = '14601000-0000-0000-0000-000000000001'
      and staff_member_id = '14602000-0000-0000-0000-000000000001' and is_lead$$,
  array[1], 'B2: owner A personel atamasını görür (1 satır)'); -- 10
select throws_ok(
  $$insert into public.class_teachers (organization_id, class_id, staff_member_id)
    values ('14600000-0000-0000-0000-00000000000a','14601000-0000-0000-0000-000000000001',
            '14602000-0000-0000-0000-000000000001')$$,
  '23505', null, 'B3: aynı personel aynı sınıfa ikinci kez → 23505'); -- 11
select throws_ok(
  $$insert into public.class_teachers (organization_id, class_id)
    values ('14600000-0000-0000-0000-00000000000a','14601000-0000-0000-0000-000000000001')$$,
  '23502', null, 'B4: staff_member_id boş → 23502 (Y5-3b: not null)'); -- 12
select throws_ok(
  $$insert into public.class_teachers (organization_id, class_id, staff_member_id)
    values ('14600000-0000-0000-0000-00000000000a','14601000-0000-0000-0000-000000000001',
            '14602000-0000-0000-0000-000000000002')$$,
  '23503', null, 'B5: başka okulun personeli bağlanamaz → 23503'); -- 13

reset role;

-- ════════════════════════════════════════════════════════════════════
-- C — rol ve okul izolasyonu
-- ════════════════════════════════════════════════════════════════════

-- C1 (14) "öğretmen rolü personel ataması ekleyemez → 42501": Y5-4b'de teacher üyeliğiyle
-- birlikte kalktı (numara boş kalır).
set local role authenticated;
select pg_temp.g146_jwt('f1460000-0000-0000-0000-000000000001');
select is_empty(
  $$select id from public.class_teachers where organization_id = '14600000-0000-0000-0000-00000000000a'$$,
  'C2: owner B, okul A''nın sınıf atamalarını GÖREMEZ'); -- 15
reset role;

-- ════════════════════════════════════════════════════════════════════
-- D — get_rollover_roster (F4): personel atamaları sayılır (sınıfta bir personel satırı → 1;
--     Y5-3b: yalnız-hesap satırı artık kurulamaz)
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.g146_jwt('a1460000-0000-0000-0000-000000000001');
select is((
  select (e->>'ogretmen_sayisi')::int
  from jsonb_array_elements(public.get_rollover_roster(
    jsonb_build_object('organization_id', '14600000-0000-0000-0000-00000000000a'))->'siniflar') e
  where (e->>'class_id')::uuid = '14601000-0000-0000-0000-000000000001'),
  1, 'D1: ogretmen_sayisi yalnız staff_member_id dolu satırı sayar (1)'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- E — owner A personel atamasını siler
-- ════════════════════════════════════════════════════════════════════

select lives_ok(
  $$delete from public.class_teachers
    where class_id = '14601000-0000-0000-0000-000000000001'
      and staff_member_id = '14602000-0000-0000-0000-000000000001'$$,
  'E1: owner A personel atamasını siler'); -- 17
reset role;

select is((
  select count(*)::int from public.class_teachers
  where staff_member_id = '14602000-0000-0000-0000-000000000001'),
  0, 'E2: silme sonrası personel ataması kalmadı'); -- 18

-- ════════════════════════════════════════════════════════════════════
-- F — düşen paylaşım / aktarma izleri (F5)
-- ════════════════════════════════════════════════════════════════════

select hasnt_function('public', 'get_shared_distributions', array['uuid'],
  'F1: get_shared_distributions(uuid) yok'); -- 19
select hasnt_function('public', 'share_distribution', array['uuid', 'uuid', 'boolean'],
  'F2: share_distribution(uuid, uuid, boolean) yok'); -- 20
select hasnt_function('public', 'import_teachers_to_staff', array['uuid'],
  'F3: import_teachers_to_staff(uuid) yok'); -- 21
select hasnt_column('public', 'distributions', 'shared_at', 'F4: distributions.shared_at yok'); -- 22
select is((
  select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and (p.prosrc ilike '%shared_at%' or p.prosrc ilike '%get_shared_distributions%'
      or p.prosrc ilike '%share_distribution%' or p.prosrc ilike '%import_teachers_to_staff%')),
  0, 'F5: son-gövde taraması — hiçbir public işlev düşen ad / kolonu anmaz'); -- 23

select * from finish();
rollback;
