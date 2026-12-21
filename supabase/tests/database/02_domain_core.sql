begin;
create extension if not exists pgtap with schema extensions;
select plan(14); -- Y3-1: 12→23 — silinen 01_platform.sql'in okul çekirdeği iddiaları (11) dosya sonundaki Y3-1 bölümüne taşındı · Y3-2a: 23→22 — bayrak iddiası çıktı (bayrak kolonu düştü) · Y5-1: 22→20 — iki davet iddiası ve davet fikstürü çıktı (invitations tablosu düştü) · Y5-2: 20→19 — "parent yalnız kendi çocuğunu görür" çıktı (veli dalı ve guardians.user_id düştü) · Y5-3: 19→19 — iki öğretmen "görür" iddiası "GÖREMEZ"e çevrildi · Y5-4b: 19→14 — dört öğretmen ve bir veli iddiası, iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında); A üyelik sayımı 3→1

-- Kurulum: 2 okul; A'da owner, B'de owner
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

-- Yapı
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='children'), true, 'children RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='guardians'), true, 'guardians RLS açık');

-- G40 (20260828260000): gerçek ACL'de authenticated'in children INSERT'i YOKTUR
-- (yol yalnız DEFINER RPC). Assert 9'un RLS iddiasını korumak için TEST-İÇİ grant;
-- transaction geri alınır, kalıcı ACL'ye sızmaz. `set local role postgres` KULLANILMAZ.
grant insert on table public.children to authenticated;

-- Owner A: okulunun tamamı, B'ninki asla
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from children$$, array[2], 'owner A okulunun 2 çocuğunu görür');
select is_empty($$select id from children where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B çocuklarını GÖREMEZ');
select results_eq($$select count(*)::int from classes$$, array[2], 'owner A okulunun 2 sınıfını görür');

-- Owner B çapraz kontrol
select set_config('request.jwt.claims','{"sub":"bbbbbbb1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from children$$, array[1], 'owner B yalnız kendi çocuğunu görür');

-- ════════════════════════════════════════════════════════════════════
-- Y3-1 — okul çekirdeği (01_platform'dan taşındı)
-- Y3-1'de ürün sahibi paneli söküldü ve ona ait pgTAP dosyaları silindi.
-- Y3-1'de silinen 01_platform.sql'in 11 iddiasının 10'u panel değil okul çok kiracılılık çekirdeğiydi
-- (organizations / organization_members / invitations RLS + A-B izolasyonu, profiles
-- tetikleyicisi, üyelik INSERT reddi) ve kalan dosyalarda eşdeğeri yoktu; 11 iddia
-- burada tutuldu. Bu dosyanın fikstüründe A okulunda 1 üye bulunduğundan üyelik
-- sayımı 1'e uyarlandı (Y5-4b'ye dek 3); negatif iddialar (B okulunu / B davetini göremez, üyelik
-- INSERT 42501) aynen duruyor. Bayrak iddiası ve ilk TEST-İÇİ grant, bayrak kolonuyla
-- birlikte kalktı (Y3-2a, 2026-11-14).
-- ════════════════════════════════════════════════════════════════════
reset role;

-- Yapı
select has_table('public','organizations','organizations tablosu var');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='organizations'), true, 'organizations RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='organization_members'), true, 'organization_members RLS açık');

-- handle_new_user trigger'ı profil açar
select results_eq(
  $$select full_name from profiles where id='aaaaaaa1-0000-0000-0000-000000000001'$$,
  array[''::text], 'auth.users insert → profiles trigger ile açıldı');

-- G40 (20260828260000): gerçek ACL'de authenticated'in organization_members INSERT'i
-- YOKTUR. Aşağıdaki TEST-İÇİ grant, üyelik INSERT iddiasının RLS mesajını korur; dosya
-- `begin; … rollback;` sarmalı olduğu için kalıcı ACL'ye SIZMAZ. `set local role postgres`
-- KULLANILMAZ (postgres tablo sahibi + BYPASSRLS — iddiayı anlamsızlaştırır).
grant insert on table public.organization_members to authenticated;

-- Owner A olarak: yalnız kendi okulunu görür
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from organizations$$, array[1], 'A tek okul görür');
select is_empty($$select id from organizations where id='22222222-2222-2222-2222-222222222222'$$,
  'A, B okulunu GÖREMEZ');
-- A okulunda 1 üye var (owner; Y5-4b'de teacher + parent fikstürü kalktı); B'nin üyeliği sayıma girmez.
select results_eq($$select count(*)::int from organization_members$$, array[1],
  'A yalnız kendi okulunun 1 üyeliğini görür (B üyeliği yok)');

-- Client'tan üyelik yazılamaz (INSERT policy'si yok): Postgres RLS ihlalini
-- sessizce 0 satır olarak değil, sert bir "new row violates row-level security
-- policy" (SQLSTATE 42501) hatasıyla reddeder; bu yüzden results_eq yerine
-- throws_ok('42501') kullanılır.
select throws_ok(
  $$insert into organization_members (organization_id, user_id, role)
    values ('11111111-1111-1111-1111-111111111111','bbbbbbb1-0000-0000-0000-000000000001','admin')$$,
  '42501', 'new row violates row-level security policy for table "organization_members"',
  'authenticated organization_members INSERT edemez');

select * from finish();
rollback;
