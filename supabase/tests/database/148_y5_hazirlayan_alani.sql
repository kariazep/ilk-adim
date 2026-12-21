-- Y5-6 "Hazırlayan" alanı: ilacı veren, tahsil eden ve okul müdürü adları elle yazılan, isteğe bağlı
-- serbest metin kolonlarından gelir; hesabın profil adı makbuz verisine hiçbir yolla dönmez.
-- Kaynak: koşu kartı docs/superpowers/plans/y5-kartlar/y5-6-hazirlayan-alani.md (P1; F7).
-- Migration: 20261212100000_y5_hazirlayan_alani.sql. İskelet / üslup emsali: 147_y5_yonetici_duman.sql.
--
-- Fikstür kendi içindedir (seed'e dayanmaz) ve sonunda rollback edilir. İki okul (A, B), her birinde
-- tek `owner` üyeliği (rol dışı üyelik YOK — K-Y5-11). A'da sağlık rızası olan bir çocuk ve iki açık
-- fatura. A kurucusunun profil adı ayırt edici bir değerdir ('Kurucu Hesap Adı'). Fikstür yeni
-- kolonlara doğrudan YAZMAZ; yeni kolonlar yalnız sınanan yollardan (işlev ya da kolon hakkı) dolar.
--
-- UUID öneki (dosya no 148): okul A 14800000-…-00000000000a, okul B …00000000000b.
-- Kullanıcılar: a1480000… owner A · f1480000… owner B.
--
-- İddialar: (a) yapı ve hak — 14 · (b) ilaç (log_medication) — 7 · (c) tahsilat (record_payment) — 5 ·
-- (d) makbuz verisi (get_receipt_data) — 3 · (e) okul müdürü (organizations.principal_name) — 5. Toplam 34.

begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres olarak)
-- ════════════════════════════════════════════════════════════════════

-- profiles satırı auth.users tetikleyicisiyle (handle_new_user) açılır.
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','a1480000-0000-0000-0000-000000000001','authenticated','authenticated','owner-a148@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','f1480000-0000-0000-0000-000000000001','authenticated','authenticated','owner-b148@test.local', now());

update profiles set full_name = 'Kurucu Hesap Adı' where id = 'a1480000-0000-0000-0000-000000000001';

insert into organizations (id, name, slug) values
  ('14800000-0000-0000-0000-00000000000a','Okul A148','okul-a148-test'),
  ('14800000-0000-0000-0000-00000000000b','Okul B148','okul-b148-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('14800000-0000-0000-0000-00000000000a','a1480000-0000-0000-0000-000000000001','owner','active'),
  ('14800000-0000-0000-0000-00000000000b','f1480000-0000-0000-0000-000000000001','owner','active');

-- Tek kampüslü okul: çocuk ve faturanın location_id değeri tetikleyiciyle "Merkez"e düşer.
insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('14802000-0000-0000-0000-000000000001','14800000-0000-0000-0000-00000000000a','Cocuk148','Bir','2022-03-01');

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel) values
  ('14800000-0000-0000-0000-00000000000a','child','14802000-0000-0000-0000-000000000001','health_data','v1.0-test',true,
     'a1480000-0000-0000-0000-000000000001','panel');

insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('14805000-0000-0000-0000-000000000001','14800000-0000-0000-0000-00000000000a','14802000-0000-0000-0000-000000000001',
     ((now() at time zone 'Europe/Istanbul')::date + 30), 1000.00, 'pending'),
  ('14805000-0000-0000-0000-000000000002','14800000-0000-0000-0000-00000000000a','14802000-0000-0000-0000-000000000001',
     ((now() at time zone 'Europe/Istanbul')::date + 60), 1000.00, 'pending');

-- İşlevlerin döndürdüğü kimlikler (çağrı bir kez yapılır, iddialar bu tablodan okur).
create temp table y148_kimlik (ad text primary key, id uuid not null) on commit drop;
grant select, insert on y148_kimlik to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- Yardımcılar (SECURITY INVOKER: çağıranın rolü ve RLS geçerli)
-- ════════════════════════════════════════════════════════════════════

create function pg_temp.y148_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

create function pg_temp.y148_tahsilat(fatura uuid, ek jsonb default '{}'::jsonb,
                                      okul uuid default '14800000-0000-0000-0000-00000000000a') returns jsonb
language sql as $$
  select public.record_payment(jsonb_build_object(
    'organization_id', okul, 'invoice_id', fatura, 'amount', 100,
    'paid_at', (now() at time zone 'Europe/Istanbul')::date, 'method', 'cash') || ek) $$;

-- Okul müdürü adını çağıranın haklarıyla günceller; "<etkilenen satır>|<okunan değer>" döner.
-- Okuma ayrı bir komuttur, güncellemeyi görür.
create function pg_temp.y148_mudur(okul uuid, ad text) returns text language plpgsql as $$
declare n int; v text;
begin
  update public.organizations set principal_name = ad where id = okul;
  get diagnostics n = row_count;
  select o.principal_name into v from public.organizations o where o.id = okul;
  return n || '|' || coalesce(v, '(null)');
end $$;

-- ════════════════════════════════════════════════════════════════════
-- (a) Yapı ve hak — 14
-- ════════════════════════════════════════════════════════════════════

select has_column('public', 'medication_logs', 'given_by_name', 'medication_logs.given_by_name var');      -- 1
select has_column('public', 'payments', 'received_by_name', 'payments.received_by_name var');             -- 2
select has_column('public', 'organizations', 'principal_name', 'organizations.principal_name var');       -- 3

select ok(exists(select 1 from pg_constraint where conname = 'medication_logs_given_by_name_check'
                   and contype = 'c' and conrelid = 'public.medication_logs'::regclass),
  'medication_logs_given_by_name_check CHECK kısıtı var');                                                 -- 4
select ok(exists(select 1 from pg_constraint where conname = 'payments_received_by_name_check'
                   and contype = 'c' and conrelid = 'public.payments'::regclass),
  'payments_received_by_name_check CHECK kısıtı var');                                                     -- 5
select ok(exists(select 1 from pg_constraint where conname = 'organizations_principal_name_check'
                   and contype = 'c' and conrelid = 'public.organizations'::regclass),
  'organizations_principal_name_check CHECK kısıtı var');                                                  -- 6

select ok(has_column_privilege('authenticated', 'public.medication_logs', 'given_by_name', 'SELECT'),
  'authenticated medication_logs.given_by_name okur');                                                      -- 7
select ok(has_column_privilege('authenticated', 'public.payments', 'received_by_name', 'SELECT'),
  'authenticated payments.received_by_name okur (kolon hakkı)');                                            -- 8
select ok(not has_column_privilege('authenticated', 'public.payments', 'received_by', 'SELECT'),
  'authenticated payments.received_by okuyamaz (maskeli kalır)');                                           -- 9
select ok(has_column_privilege('authenticated', 'public.organizations', 'principal_name', 'UPDATE'),
  'authenticated organizations.principal_name yazar (kolon hakkı)');                                        -- 10
select ok(not has_column_privilege('anon', 'public.payments', 'received_by_name', 'SELECT'),
  'anon payments.received_by_name okuyamaz');                                                               -- 11
select ok(not has_column_privilege('anon', 'public.organizations', 'principal_name', 'UPDATE'),
  'anon organizations.principal_name yazamaz');                                                             -- 12

select ok(to_regprocedure('public.log_medication(uuid, uuid, text, text, text)') is not null,
  'log_medication beş parametreli imzayla var');                                                            -- 13
select ok(to_regprocedure('public.log_medication(uuid, uuid, text, text)') is null,
  'log_medication dört parametreli imzası yok (çift imza kalmadı)');                                        -- 14

-- ════════════════════════════════════════════════════════════════════
-- (b) İlaç — log_medication (A kurucusu) — 7
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select pg_temp.y148_jwt('a1480000-0000-0000-0000-000000000001');

insert into y148_kimlik values
  ('ilac_adli', public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
     'Ilac148 1', null, 'Ayşe Öğretmen')),
  ('ilac_dort', public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
     'Ilac148 2', 'Not148')),
  ('ilac_bosluk', public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
     'Ilac148 3', null, '   ')),
  ('ilac_kirp', public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
     'Ilac148 4', null, '  Ali Veli  ')),
  ('ilac_120', public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
     'Ilac148 5', null, repeat('a', 120)));

select is((select m.given_by_name from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_adli'),
  'Ayşe Öğretmen', 'log_medication beş argümanla given_by_name yazar');                                    -- 15
select is((select m.given_by_name from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_dort'),
  null, 'log_medication dört argümanla çalışır, given_by_name boş');                                        -- 16
select is((select m.given_by_name from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_bosluk'),
  null, 'log_medication yalnız boşluk adı boşa çevirir');                                                   -- 17
select is((select m.given_by_name from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_kirp'),
  'Ali Veli', 'log_medication baştaki ve sondaki boşluğu kırpar');                                          -- 18
select is((select length(m.given_by_name) from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_120'),
  120, 'log_medication 120 karakterlik adı kabul eder');                                                    -- 19
select throws_ok(
  $$select public.log_medication('14800000-0000-0000-0000-00000000000a', '14802000-0000-0000-0000-000000000001',
      'Ilac148 6', null, repeat('a', 121))$$,
  'P0001', 'gecersiz_girdi', 'log_medication 121 karakterlik adı gecersiz_girdi ile reddeder');           -- 20
select is((select m.given_by from medication_logs m join y148_kimlik k on k.id = m.id where k.ad = 'ilac_adli'),
  'a1480000-0000-0000-0000-000000000001'::uuid, 'log_medication given_by çağıranın hesabıdır (hesap izi durur)'); -- 21

-- ════════════════════════════════════════════════════════════════════
-- (c) Tahsilat — record_payment (A kurucusu; son iddia B kurucusu) — 5
-- ════════════════════════════════════════════════════════════════════

insert into y148_kimlik values
  ('odeme_adli', (pg_temp.y148_tahsilat('14805000-0000-0000-0000-000000000001',
                    '{"received_by_name": "Ayşe Yılmaz"}'::jsonb) ->> 'payment_id')::uuid),
  ('odeme_adsiz', (pg_temp.y148_tahsilat('14805000-0000-0000-0000-000000000001') ->> 'payment_id')::uuid),
  ('odeme_bosluk', (pg_temp.y148_tahsilat('14805000-0000-0000-0000-000000000001',
                    '{"received_by_name": "   "}'::jsonb) ->> 'payment_id')::uuid);

select is((select p.received_by_name from payments p join y148_kimlik k on k.id = p.id where k.ad = 'odeme_adli'),
  'Ayşe Yılmaz', 'record_payment received_by_name anahtarıyla kolonu doldurur');                           -- 22
select is((select p.received_by_name from payments p join y148_kimlik k on k.id = p.id where k.ad = 'odeme_adsiz'),
  null, 'record_payment anahtar yokken received_by_name boş');                                              -- 23
select is((select p.received_by_name from payments p join y148_kimlik k on k.id = p.id where k.ad = 'odeme_bosluk'),
  null, 'record_payment yalnız boşluk adı boşa çevirir');                                                   -- 24
select throws_ok(
  $$select pg_temp.y148_tahsilat('14805000-0000-0000-0000-000000000001',
      jsonb_build_object('received_by_name', repeat('a', 121)))$$,
  'P0001', 'gecersiz_girdi', 'record_payment 121 karakterlik adı gecersiz_girdi ile reddeder');           -- 25

-- B kurucusu kendi okuluyla (rol kapısını geçer) A'nın faturasını ister: fatura okul kapsamında
-- aranır, bulunamaz. Kapı sırası: rol kapısı → fatura araması (fatura_bulunamadi) → … → kampüs kapısı.
select pg_temp.y148_jwt('f1480000-0000-0000-0000-000000000001');
select throws_ok(
  $$select pg_temp.y148_tahsilat('14805000-0000-0000-0000-000000000002',
      '{"received_by_name": "Sizma"}'::jsonb, '14800000-0000-0000-0000-00000000000b')$$,
  'P0001', 'fatura_bulunamadi', 'B kurucusu A''nın faturasına tahsilat yazamaz (fatura_bulunamadi)');     -- 26

-- ════════════════════════════════════════════════════════════════════
-- (d) Makbuz verisi — get_receipt_data (A kurucusu) — 3
-- ════════════════════════════════════════════════════════════════════

select pg_temp.y148_jwt('a1480000-0000-0000-0000-000000000001');

select is((select public.get_receipt_data(jsonb_build_object(
             'organization_id', '14800000-0000-0000-0000-00000000000a', 'payment_id', k.id)) -> 'odeme' ->> 'alan_kisi'
           from y148_kimlik k where k.ad = 'odeme_adli'),
  'Ayşe Yılmaz', 'get_receipt_data adlı ödemede alan_kisi = yazılan ad');                                  -- 27
select is((select public.get_receipt_data(jsonb_build_object(
             'organization_id', '14800000-0000-0000-0000-00000000000a', 'payment_id', k.id)) -> 'odeme' ->> 'alan_kisi'
           from y148_kimlik k where k.ad = 'odeme_adsiz'),
  '', 'get_receipt_data adsız ödemede alan_kisi boş metin');                                                 -- 28
select is((select strpos(public.get_receipt_data(jsonb_build_object(
             'organization_id', '14800000-0000-0000-0000-00000000000a', 'payment_id', k.id))::text, 'Kurucu Hesap Adı')
           from y148_kimlik k where k.ad = 'odeme_adsiz'),
  0, 'get_receipt_data adsız ödemede hesabın profil adını döndürmez');                                       -- 29

-- ════════════════════════════════════════════════════════════════════
-- (e) Okul müdürü — organizations.principal_name (A kurucusu; son iddia B kurucusu) — 5
-- ════════════════════════════════════════════════════════════════════

select is(pg_temp.y148_mudur('14800000-0000-0000-0000-00000000000a', 'Müdür Ayşe'),
  '1|Müdür Ayşe', 'A kurucusu okul müdürü adını yazar (1 satır, değer okunur)');                           -- 30
select is(pg_temp.y148_mudur('14800000-0000-0000-0000-00000000000a', null),
  '1|(null)', 'A kurucusu okul müdürü adını boşaltır');                                                     -- 31
select throws_ok(
  $$update public.organizations set principal_name = '   ' where id = '14800000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'yalnız boşluk okul müdürü adı CHECK kısıtına takılır');                                   -- 32
select throws_ok(
  $$update public.organizations set principal_name = repeat('a', 121) where id = '14800000-0000-0000-0000-00000000000a'$$,
  '23514', null, '121 karakterlik okul müdürü adı CHECK kısıtına takılır');                                 -- 33

-- B'nin denemesinden önce A kurucusu adı yeniden yazar (iddia değil, kurulum): "değer değişmez" anlamlı olsun.
select pg_temp.y148_mudur('14800000-0000-0000-0000-00000000000a', 'Müdür Ayşe');

select pg_temp.y148_jwt('f1480000-0000-0000-0000-000000000001');
insert into y148_kimlik
  select 'b_mudur_' || pg_temp.y148_mudur('14800000-0000-0000-0000-00000000000a', 'Sizma'), gen_random_uuid();
reset role;
select is((select ad from y148_kimlik where ad like 'b\_mudur\_%')
            || '|' || (select principal_name from organizations where id = '14800000-0000-0000-0000-00000000000a'),
  'b_mudur_0|(null)|Müdür Ayşe', 'B kurucusu A''nın okul müdürü adını güncelleyemez (0 satır, değer değişmez)'); -- 34

select * from finish();
rollback;
