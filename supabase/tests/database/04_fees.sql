-- Aidat katmanı: fee_plans, invoices, payments + RLS (yalnız SELECT — yazma EF'e ayrıldı).
-- Kaynak: teknik-mimari.md §7.2a (3 tablo bloğu AYNEN), Görev 8 brief'i.

begin;
create extension if not exists pgtap with schema extensions;
select plan(6); -- Y5-2: 8→7 — "parent kendi çocuğunun faturasını GÖRÜR" çıktı (invoices_guardian_select düştü) · Y5-4b: 7→6 — "teacher fatura GÖREMEZ" iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ── Kurulum: Görev 6 Step 1'in kurulum bloğu (Y5-4b: teacher + parent hesabı kalktı) ──
-- 2 kullanıcı (A ve B kurucusu), 2 okul, üyelikler, sınıflar, çocuklar, veli bağı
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

-- ── Görev 8 seed verisi (brief Step 1) ──────────────────────────────
insert into fee_plans (id, organization_id, name, amount, period) values
  ('66666666-6666-6666-6666-666666666661','11111111-1111-1111-1111-111111111111','A Tam Gün', 5000.00,'monthly'),
  ('66666666-6666-6666-6666-666666666662','22222222-2222-2222-2222-222222222222','B Tam Gün', 6000.00,'monthly');
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','66666666-6666-6666-6666-666666666661', current_date + 10, 5000.00),
  ('22222222-2222-2222-2222-222222222222','44444444-4444-4444-4444-444444444443','66666666-6666-6666-6666-666666666662', current_date + 10, 6000.00);
insert into payments (organization_id, invoice_id, amount, paid_at, received_by)
select organization_id, id, 1000.00, current_date, 'aaaaaaa1-0000-0000-0000-000000000001'
from invoices where organization_id='11111111-1111-1111-1111-111111111111';

-- ── Yapı ─────────────────────────────────────────────────────────────
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='invoices'), true, 'invoices RLS açık');

-- G40 (20260828260000): gerçek ACL'de authenticated'in invoices INSERT'i YOKTUR
-- (fatura yazma Edge Function işi). Assert 6'nın RLS iddiasını korumak için TEST-İÇİ
-- grant; transaction geri alınır, kalıcı ACL'ye sızmaz.
grant insert on table public.invoices to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from fee_plans$$, array[1], 'owner A yalnız kendi planını görür');
select results_eq($$select count(*)::int from invoices$$,  array[1], 'owner A yalnız kendi faturasını görür');
select results_eq($$select count(*)::int from payments$$,  array[1], 'owner A yalnız kendi tahsilatını görür');
select is_empty($$select id from invoices where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B faturasını GÖREMEZ');
-- Not (brief'teki sapma kararı — bkz. rapor): brief'teki 3 argümanlı
-- throws_ok(sql,'42501',description) yerine 4 argümanlı form kullanılıyor.
-- pgTAP'ın text,text,text overload'u octet_length($2)=5 olduğunda 3. argümanı
-- description değil BEKLENEN HATA METNİ sayıyor (extensions.throws_ok(text,text,text)
-- gövdesi: IF octet_length($2)=5 THEN RETURN throws_ok($1,$2::char(5),$3,NULL) ),
-- bu da Görev 5/6'nın 02_domain_core.sql'de zaten uyguladığı
-- kalıpla birebir aynı sapma. invoices'ta INSERT policy'si HİÇ tanımlı olmadığından
-- (yazma Edge Function işi) RLS ihlalini 42501 "new row violates row-level security
-- policy for table \"invoices\"" hatasıyla reddediyor.
select throws_ok(
  $$insert into invoices (organization_id, child_id, due_date, amount)
    values ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441', current_date, 100.00)$$,
  '42501', 'new row violates row-level security policy for table "invoices"',
  'owner bile client''tan fatura YAZAMAZ (Edge Function işi)');

-- Y5-2: "parent kendi çocuğunun faturasını GÖRÜR" iddiası invoices_guardian_select
-- politikası ve guardians.user_id ile birlikte kalktı.

select * from finish();
rollback;
