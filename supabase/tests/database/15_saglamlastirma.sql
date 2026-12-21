-- Aşama 12 Görev 1 — Sağlamlaştırma: eksik enum CHECK'leri (11 tablo) +
-- guardians_org_phone_idx +
-- idempotency_keys erişim reddi + pg_cron temizlik zamanlaması.
-- Y3-6: hız sınırlayıcı (sayaç tablosu, üç işlevi ve temizlik işi) söküldü; bu dosya artık YOKLUĞUNU ölçer (2, 2b, 7).
-- Kaynak: 20260803100000_saglamlastirma.sql, Aşama 12 Görev 1 brief'i.
-- Seed kalıbı: 04_fees.sql'in kurulum bloğu (iki-org + roller) BİREBİR.
--
-- Not (A1/A2 kalıcı ders — bkz. 02_domain_core.sql/
-- 10_attendance.sql): pgTAP'ın text,text,text throws_ok overload'u
-- octet_length($2)=5 olduğunda 3. argümanı description DEĞİL beklenen hata
-- metni sayıyor ('42501' ve '23514' ikisi de 5 karakter) — bu yüzden HER
-- throws_ok çağrısı 4 argümanlı form kullanıyor.
--
-- Not (policy'siz RLS): idempotency_keys'te HİÇ policy yok.
-- SELECT bu durumda hata FIRLATMAZ, sadece satırları görünmez kılar — bu
-- yüzden SELECT için is_empty(), INSERT için throws_ok(...,'42501',...)
-- kullanılıyor (ikisi FARKLI doğrulama biçimi gerektiriyor).

begin;
create extension if not exists pgtap with schema extensions;
select plan(19); -- Y3-6: 22→20 — hız sınırlayıcı söküldü: üç iddia düştü (4, 22, 24), ikisi yokluk iddiasına döndü (2, 7), biri eklendi (2b) · Y5-1: 20→19 — davet rolü CHECK iddiası (15) düştü (invitations tablosu düştü) · Y5-4b: 19→19 — yalnız fikstür: durum kısıtı iddiasının (11) eklemesindeki rol `teacher` yerine `owner` (F9; hata kodu ve kısıt adı aynı)

-- ── Kurulum: iki okul, roller, 1 çocuk, 1 aidat planı, 1 fatura ─────────
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa15-0000-0000-0000-000000000001','authenticated','authenticated','owner-a15@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','aaaaaa15-0000-0000-0000-000000000002','authenticated','authenticated','extra-a15@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb15-0000-0000-0000-000000000001','authenticated','authenticated','owner-b15@test.local', now());

insert into organizations (id, name, slug) values
  ('15101010-1010-1010-1010-101010101011','Okul A15','okul-a15-test'),
  ('15101010-1010-1010-1010-101010101012','Okul B15','okul-b15-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('15101010-1010-1010-1010-101010101011','aaaaaa15-0000-0000-0000-000000000001','owner','active'),
  ('15101010-1010-1010-1010-101010101012','bbbbbb15-0000-0000-0000-000000000001','owner','active');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('15401000-0000-0000-0000-000000000001','15101010-1010-1010-1010-101010101011','Cocuk','Bir','2022-01-01','active');

insert into fee_plans (id, organization_id, name, amount, period) values
  ('15601000-0000-0000-0000-000000000001','15101010-1010-1010-1010-101010101011','A15 Tam Gün', 5000.00,'monthly');

insert into invoices (id, organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('15501000-0000-0000-0000-000000000001','15101010-1010-1010-1010-101010101011','15401000-0000-0000-0000-000000000001',
   '15601000-0000-0000-0000-000000000001', current_date + 10, 5000.00, 'pending');

-- ── Yapı ─────────────────────────────────────────────────────────────
select has_table('public','idempotency_keys','idempotency_keys tablosu var');                                         -- 1
select hasnt_table('public','rate_limits','rate_limits tablosu DÜŞÜRÜLDÜ (hız sınırlayıcı söküldü)');                  -- 2
select is_empty(
  $$select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('rate_limit_hit','rate_limit_peek','cleanup_rate_limits')$$,
  'hız sınırlayıcının üç işlevi DÜŞÜRÜLDÜ');                                                                             -- 2b
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='idempotency_keys'), true, 'idempotency_keys RLS açık');             -- 3
-- 4) Y3-6: sayaç tablosunun RLS iddiası kalktı (tablo düştü); numaralar yeniden yazılmaz.
select has_extension('pg_cron', 'pg_cron uzantısı etkin');                                                              -- 5
select results_eq(
  $$select jobname from cron.job where jobname='cleanup-idempotency-keys'$$,
  array['cleanup-idempotency-keys'::text],
  'pg_cron: cleanup-idempotency-keys zamanlanmış');                                                                     -- 6
select is_empty(
  $$select jobname from cron.job where jobname='cleanup-rate-limits'$$,
  'pg_cron: cleanup-rate-limits işi KALDIRILDI');                                                                       -- 7
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='guardians' and indexname='guardians_org_phone_idx'$$,
  'guardians_org_phone_idx (organization_id, phone) var');                                                              -- 8
-- 9) Y2-4: abonelik satırı varsayılan iddiası kalktı (tablo düştü); numaralar yeniden yazılmaz.

-- ── CHECK kısıtları: doğrudan INSERT'te geçersiz değerler reddedilir ────
select throws_ok(
  $$insert into organization_members (organization_id, user_id, role)
    values ('15101010-1010-1010-1010-101010101011','aaaaaa15-0000-0000-0000-000000000002','gecersiz_rol')$$,
  '23514', 'new row for relation "organization_members" violates check constraint "organization_members_role_check"',
  'organization_members.role CHECK: geçersiz değer reddedilir');                                                        -- 10

select throws_ok(
  $$insert into organization_members (organization_id, user_id, role, status)
    values ('15101010-1010-1010-1010-101010101011','aaaaaa15-0000-0000-0000-000000000002','owner','gecersiz_durum')$$,
  '23514', 'new row for relation "organization_members" violates check constraint "organization_members_status_check"',
  'organization_members.status CHECK: geçersiz değer reddedilir');                                                      -- 11

select throws_ok(
  $$insert into organizations (id, name, slug, status)
    values ('15101010-1010-1010-1010-101010101099','Okul Gecersiz','okul-gecersiz-15-test','gecersiz_durum')$$,
  '23514', 'new row for relation "organizations" violates check constraint "organizations_status_check"',
  'organizations.status CHECK: geçersiz değer reddedilir');                                                             -- 12

select throws_ok(
  $$insert into children (organization_id, first_name, last_name, birth_date, status)
    values ('15101010-1010-1010-1010-101010101011','Test','Cocuk15a','2022-01-01','gecersiz_durum')$$,
  '23514', 'new row for relation "children" violates check constraint "children_status_check"',
  'children.status CHECK: geçersiz değer reddedilir');                                                                  -- 13

select throws_ok(
  $$insert into children (organization_id, first_name, last_name, birth_date, gender)
    values ('15101010-1010-1010-1010-101010101011','Test','Cocuk15b','2022-01-01','gecersiz_cinsiyet')$$,
  '23514', 'new row for relation "children" violates check constraint "children_gender_check"',
  'children.gender CHECK: geçersiz değer reddedilir');                                                                  -- 14

-- 15) Y5-1: davet rolü CHECK iddiası kalktı (invitations tablosu düştü); numaralar yeniden yazılmaz.

-- 16) Y2-4: abonelik durumu CHECK iddiası kalktı (tablo düştü); numaralar yeniden yazılmaz.

select throws_ok(
  $$insert into fee_plans (organization_id, name, amount, period)
    values ('15101010-1010-1010-1010-101010101011','Gecersiz Plan', 1000.00, 'gecersiz_donem')$$,
  '23514', 'new row for relation "fee_plans" violates check constraint "fee_plans_period_check"',
  'fee_plans.period CHECK: geçersiz değer reddedilir');                                                                 -- 17

select throws_ok(
  $$insert into invoices (organization_id, child_id, due_date, amount, status)
    values ('15101010-1010-1010-1010-101010101011','15401000-0000-0000-0000-000000000001', current_date + 10, 1000.00, 'gecersiz_durum')$$,
  '23514', 'new row for relation "invoices" violates check constraint "invoices_status_check"',
  'invoices.status CHECK: geçersiz değer reddedilir');                                                                  -- 18

select throws_ok(
  $$insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by)
    values ('15101010-1010-1010-1010-101010101011','15501000-0000-0000-0000-000000000001', 100.00, current_date,
            'gecersiz_yontem', 'aaaaaa15-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "payments" violates check constraint "payments_method_check"',
  'payments.method CHECK: geçersiz değer reddedilir');                                                                  -- 19

select throws_ok(
  $$insert into announcements (organization_id, title, body, created_by, audience)
    values ('15101010-1010-1010-1010-101010101011','Test Duyuru','Gövde metni',
            'aaaaaa15-0000-0000-0000-000000000001', 'gecersiz_kitle')$$,
  '23514', 'new row for relation "announcements" violates check constraint "announcements_audience_check"',
  'announcements.audience CHECK: geçersiz değer reddedilir');                                                           -- 20

-- ── idempotency_keys: client erişimi TAM KAPALI ───────────────────────
-- (superuser olarak bir satır ekleniyor — RLS'i sahip rolü olarak bypass
-- eder; authenticated'in bu satırı GÖREMEDİĞİNİ kanıtlamak için gerekli.)
insert into idempotency_keys (key, organization_id, response) values
  ('idem-test-15-001','15101010-1010-1010-1010-101010101011','{"ok":true}'::jsonb);

-- G40 (20260828260000): gerçek ACL'de authenticated'in idempotency_keys
-- INSERT'i YOKTUR (yalnız service_role yazar). Assert 23'ün "policy yok → RLS
-- reddi" iddiasını korumak için TEST-İÇİ grant; transaction geri alınır, kalıcı
-- ACL'ye sızmaz. Assert 21 (SELECT prob'u) ETKİLENMEZ.
grant insert on table public.idempotency_keys to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa15-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is_empty($$select key from idempotency_keys$$,
  'authenticated idempotency_keys GÖREMEZ (policy yok)');                                                               -- 21
-- 22) Y3-6: sayaç tablosunun görünmezlik iddiası kalktı (tablo düştü).

select throws_ok(
  $$insert into idempotency_keys (key) values ('idem-test-15-002')$$,
  '42501', 'new row violates row-level security policy for table "idempotency_keys"',
  'authenticated idempotency_keys''e INSERT EDEMEZ (policy yok)');                                                      -- 23
-- 24) Y3-6: sayaç tablosunun INSERT reddi iddiası kalktı (tablo düştü).

select * from finish();
rollback;
