-- G57 Görev A1 + A3 (Sonnet-A) — SQL borcu pgTAP:
--   A1 (2.2) log_data_export `not exists` fail-closed davranışı DEĞİŞMEDİ.
--   A3 (2.9) children.status CHECK kısıtı.
--
-- Fikstür kalıbı 103_g45_faz3.sql:30-80 (auth.users + organizations +
-- organization_members + `set local role authenticated` +
-- `set_config('request.jwt.claims', …, true)`). UUID öneki '104a' bu dosyanın
-- kendi ayrık alanı — başka pgTAP dosyasının fikstürüne bağımlı DEĞİL.
-- `104_g57_sql_borc_b.sql` (Sonnet-B, Görev A2 + A4) AYRI bir begin/rollback
-- işlemidir, buradan tamamen izole.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7); -- Y5-4b: 8→7 — A3 (V2 veli negatifi) iki veli üyeliği ve yalnız onun için kurulmuş fikstürle kalktı · Y5-2: 11→8 — log_data_export veli zinciri düştü; A2, A4 ve A5 kalktı (sondaki numara yorumları eski numaraları korur)

-- ════════════════════════════════════════════════════════════════════
-- Fikstür — org 104a, owner (Y5-4b: iki veli üyeliği, veli satırları, çocuk
-- C1 ve child_guardians bağı kalktı — yalnız A3 içindi).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa10a-0000-0000-0000-000000000001','authenticated','authenticated','owner-104a@test.local', now());

insert into organizations (id, name, slug) values
  ('104a1010-0000-0000-0000-000000000001','Okul 104a','okul-104a-test');

insert into organization_members (organization_id, user_id, role) values
  ('104a1010-0000-0000-0000-000000000001','aaaaa10a-0000-0000-0000-000000000001','owner');

-- ════════════════════════════════════════════════════════════════════
-- Görev A1 (2.2) — log_data_export `not exists`, fail-closed.
-- ════════════════════════════════════════════════════════════════════

-- A1: yapısal bekçi — gövdede 'not in (select' YOK.
select ok(
  pg_get_functiondef('public.log_data_export(uuid,uuid)'::regprocedure) !~* 'not in \(select',
  'A1: log_data_export govdesinde not in (select) kalmadi'); -- 1

-- Y5-2: log_data_export veli zinciri düştü; V1 olumluları (A2, A4) ve
-- A2'nin veli_paketi audit sayımı (A5) kalktı. Y5-4b: olumsuz A3 (V2 veli
-- kimliğiyle) veli üyelikleri ve onun için kurulmuş veli / çocuk fikstürüyle
-- birlikte kalktı.


-- ════════════════════════════════════════════════════════════════════
-- Görev A3 (2.9) — children.status CHECK kısıtı.
-- ════════════════════════════════════════════════════════════════════

select col_has_check('public','children','status',
  'A3: children.status kolonunda CHECK kisiti var (children_status_check)'); -- 6

select throws_ok(
  $$insert into children (organization_id, first_name, last_name, birth_date, enrollment_date, special_education, status)
    values ('104a1010-0000-0000-0000-000000000001','Gecersiz','Durum','2022-01-01', current_date, false, 'bilinmeyen')$$,
  '23514', 'new row for relation "children" violates check constraint "children_status_check"',
  'A3 (negatif): gecersiz status (bilinmeyen) -> 23514 (CHECK ihlali)'); -- 7

select lives_ok(
  $$insert into children (id, organization_id, first_name, last_name, birth_date, enrollment_date, special_education, status)
    values ('104a1090-0000-0000-0000-000000000001','104a1010-0000-0000-0000-000000000001','Durum','Active','2022-01-01', current_date, false, 'active')$$,
  'A3 (K4 pozitif esi): status=active izinli -> lives_ok'); -- 8

select lives_ok(
  $$insert into children (id, organization_id, first_name, last_name, birth_date, enrollment_date, special_education, status)
    values ('104a1090-0000-0000-0000-000000000002','104a1010-0000-0000-0000-000000000001','Durum','OnLeave','2022-01-01', current_date, false, 'on_leave')$$,
  'A3 (K4 pozitif esi): status=on_leave izinli -> lives_ok'); -- 9

select lives_ok(
  $$insert into children (id, organization_id, first_name, last_name, birth_date, enrollment_date, special_education, status)
    values ('104a1090-0000-0000-0000-000000000003','104a1010-0000-0000-0000-000000000001','Durum','Graduated','2022-01-01', current_date, false, 'graduated')$$,
  'A3 (K4 pozitif esi): status=graduated izinli -> lives_ok'); -- 10

select lives_ok(
  $$insert into children (id, organization_id, first_name, last_name, birth_date, enrollment_date, special_education, status)
    values ('104a1090-0000-0000-0000-000000000004','104a1010-0000-0000-0000-000000000001','Durum','Left','2022-01-01', current_date, false, 'left')$$,
  'A3 (K4 pozitif esi): status=left izinli -> lives_ok'); -- 11

select * from finish();
rollback;
