-- Operasyon katmanı: attendance, daily_reports, announcements, audit_log + RLS.
-- Kaynak: teknik-mimari.md §7.2 (son 4 tablo bloğu AYNEN), Görev 7 brief'i.

begin;
create extension if not exists pgtap with schema extensions;
select plan(5); -- Y5-2: 11→10 — "parent yalnız kendi çocuğunun YAYINLANMIŞ raporunu görür" çıktı (veli dalı düştü) · Y5-3: 10→10 — üç öğretmen "görür / yazabilir" iddiası "GÖREMEZ / YAZAMAZ"a çevrildi · Y5-4b: 10→5 — üç öğretmen ve iki veli iddiası, iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ── Kurulum: Görev 6 Step 1'dekiyle BİREBİR AYNI ────────────────────
-- 2 okul; A'da owner, B'de owner (Y5-4b: teacher + parent fikstürü kalktı)
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa1-0000-0000-0000-000000000001','authenticated','authenticated','owner-a@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbbb1-0000-0000-0000-000000000001','authenticated','authenticated','owner-b@test.local', now());
insert into organizations (id, name, slug) values
  ('11111111-1111-1111-1111-111111111111','Okul A','okul-a-test'),
  ('22222222-2222-2222-2222-222222222222','Okul B','okul-b-test');
insert into organization_members (organization_id, user_id, role) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaa1-0000-0000-0000-000000000001','owner'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbb1-0000-0000-0000-000000000001','owner');
-- A'da 2 sınıf: Papatya (öğretmenli), Lale (öğretmensiz); B'de 1 sınıf
insert into classes (id, organization_id, name, academic_year) values
  ('33333333-3333-3333-3333-333333333331','11111111-1111-1111-1111-111111111111','Papatya','2026-2027'),
  ('33333333-3333-3333-3333-333333333332','11111111-1111-1111-1111-111111111111','Lale','2026-2027'),
  ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','Menekşe','2026-2027');
-- Çocuklar: Papatya'da 1 (velili), Lale'de 1, B'de 1
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('44444444-4444-4444-4444-444444444441','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333331','Ali','Papatya','2022-01-01'),
  ('44444444-4444-4444-4444-444444444442','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333332','Ayşe','Lale','2022-02-02'),
  ('44444444-4444-4444-4444-444444444443','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','Bora','Bekul','2022-03-03');
insert into guardians (id, organization_id, full_name, phone) values
  ('55555555-5555-5555-5555-555555555551','11111111-1111-1111-1111-111111111111','Veli A','05550000001');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','55555555-5555-5555-5555-555555555551','anne');

-- ── Görev 7 seed verisi (brief Step 1) ──────────────────────────────
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','33333333-3333-3333-3333-333333333331',current_date,'present','aaaaaaa1-0000-0000-0000-000000000001'),
  ('22222222-2222-2222-2222-222222222222','44444444-4444-4444-4444-444444444443','33333333-3333-3333-3333-333333333333',current_date,'present','bbbbbbb1-0000-0000-0000-000000000001');
insert into daily_reports (organization_id, child_id, date, mood, created_by, published_at) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441',current_date,'happy','aaaaaaa1-0000-0000-0000-000000000001', now()),
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444442',current_date,'normal','aaaaaaa1-0000-0000-0000-000000000001', null);
insert into announcements (organization_id, title, body, created_by, published_at) values
  ('11111111-1111-1111-1111-111111111111','Yayında','g','aaaaaaa1-0000-0000-0000-000000000001', now()),
  ('11111111-1111-1111-1111-111111111111','Taslak','g','aaaaaaa1-0000-0000-0000-000000000001', null);
insert into audit_log (organization_id, actor_id, action) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaa1-0000-0000-0000-000000000001','test.seed'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbb1-0000-0000-0000-000000000001','test.seed');

-- ── Yapı ─────────────────────────────────────────────────────────────
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='attendance'), true, 'attendance RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='audit_log'), true, 'audit_log RLS açık');

set local role authenticated;
-- Owner A
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from attendance$$, array[1], 'owner A yalnız kendi okul yoklamasını görür');
select results_eq($$select count(*)::int from daily_reports$$, array[2], 'owner A taslak dahil raporları görür');
select results_eq($$select count(*)::int from audit_log$$, array[1], 'owner A yalnız kendi okul denetim kaydını görür');

select * from finish();
rollback;
