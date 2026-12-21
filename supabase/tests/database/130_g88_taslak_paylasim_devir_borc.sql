-- G88 Dalga C — 130_g88_taslak_paylasim_devir_borc.sql. Spec §1.2, §1.3,
-- §2.2; plan Dalga C.
-- Kalıp: 112_g64_import_children.sql (fikstür + JWT rol geçişi, pg_temp
-- yardımcıları, throws_ok 4-argümanlı), 113_g66_sube_dagitimi.sql (`distributions`
-- DOĞRUDAN insert edilir — apply_distribution/save_distribution'ın kendisi
-- test edilmiyor, hazır bir taslak üstünde çalışılıyor), 99_g41_public.sql
-- (temp table ile çok-alanlı RPC sonucunu YAKALA, sonra çoklu assert). Her
-- negatifin pozitif eşi aynı dosyada. UUID öneki '1300'.
--
-- Kapsam: `get_rollover_roster` açık borç göstergesi (K9 — pending/partial/
-- overdue, paid/cancelled/silinmiş HARİÇ, `guardian_ids` K5 regresyon
-- kontrolü). Kaynak migration: 20260924140000_g88_taslak_paylasim_devir_borc.sql.
--
-- Y4-7 (20261123100000_y4_sinif_ogretmen_personel.sql, F5): `distributions.
-- shared_at`, `share_distribution` ve `get_shared_distributions` DÜŞTÜ —
-- onları ölçen A, B, C, D, E ve G bölümleri çıktı (21 iddia); yokluklarını
-- 146_y4_sinif_ogretmen_personel.sql ölçer. Kalan: F (`get_rollover_roster`
-- açık borç göstergesi). Fikstür (okul, üyelikler, sınıflar, öğretmen ataması,
-- çocuklar, faturalar, taslaklar) AYNEN durur.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5); -- Y5-4b: 5→5 — yalnız fikstür (teacher ve parent hesapları ile üyelikleri kalktı) · 26 → 5: A1 + B1–B4 + C1–C3 + D1–D8 + E1–E3 + G1–G2 (21) düşen kolon / işlevleri ölçüyordu

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1300-0000-0000-0000-000000000001','authenticated','authenticated','o-130@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1300-0000-0000-0000-000000000001','authenticated','authenticated','o2-130@test.local', now());

insert into organizations (id, name, slug) values
  ('13000000-0000-0000-0000-000000000001','Okul 130','okul-130-test'),
  ('13000000-0000-0000-0000-000000000002','Okul 130B','okul-130b-test');

insert into organization_members (organization_id, user_id, role) values
  ('13000000-0000-0000-0000-000000000001','aaaa1300-0000-0000-0000-000000000001','owner'),
  ('13000000-0000-0000-0000-000000000002','dddd1300-0000-0000-0000-000000000001','owner');

-- `cari_egitim_yili` için sabit yıl (129 dosyasının G88 Dalga C dersi —
-- fikstür OLMADAN takvime bağımlı olurdu; bkz. 129_g88_...sql).
insert into organization_settings (organization_id, current_academic_year, updated_by) values
  ('13000000-0000-0000-0000-000000000001','2026-2027','aaaa1300-0000-0000-0000-000000000001');

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('13000000-0000-0000-0000-000000000201','13000000-0000-0000-0000-000000000001','SinifA1300','2026-2027', 20,
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('13000000-0000-0000-0000-000000000202','13000000-0000-0000-0000-000000000001','SinifB1300','2026-2027', 15,
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez'));


insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, location_id) values
  ('13000000-0000-0000-0000-000000000401','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000201','Aylin','CocukBir1300','2022-01-01','active',
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('13000000-0000-0000-0000-000000000402','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000202','Baran','CocukIki1300','2022-02-01','active',
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('13000000-0000-0000-0000-000000000403','13000000-0000-0000-0000-000000000001', null, 'Ceren','CocukUc1300','2022-03-01','active',
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez')),
  ('13000000-0000-0000-0000-000000000404','13000000-0000-0000-0000-000000000001', null, 'Deniz','CocukDort1300','2022-04-01','active',
     (select id from locations where organization_id = '13000000-0000-0000-0000-000000000001' and name = 'Merkez'));
-- 401/402: dağıtım taslağının 'yerlesen'i (D1). 403: açık borç (K9) — altı
-- fatura durumu. 404: faturasız (0/0 negatif).

insert into guardians (id, organization_id, full_name, phone, email) values
  ('13000000-0000-0000-0000-000000000601','13000000-0000-0000-0000-000000000001','Veli CocukUc1300','+905000013001','veli1300@test.local');
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','13000000-0000-0000-0000-000000000601','anne', true, true);

-- Açık borç (K9): pending 100 + partial 150 (payments 50 → kalan 100) +
-- overdue 30 = sayı 3 / tutar 230. paid 500, cancelled 400, silinmiş 900
-- (deleted_at dolu) HİÇ SAYILMAZ.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('13000000-0000-0000-0000-000000000701','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-10-01',100.00,'pending'),
  ('13000000-0000-0000-0000-000000000702','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-10-01',150.00,'partial'),
  ('13000000-0000-0000-0000-000000000703','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-09-01',30.00,'overdue'),
  ('13000000-0000-0000-0000-000000000704','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-08-01',500.00,'paid'),
  ('13000000-0000-0000-0000-000000000705','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-08-01',400.00,'cancelled'),
  ('13000000-0000-0000-0000-000000000706','13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000403','2026-08-01',900.00,'pending');
update invoices set deleted_at = now() where id = '13000000-0000-0000-0000-000000000706';

insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by) values
  ('13000000-0000-0000-0000-000000000001','13000000-0000-0000-0000-000000000702',50.00,'2026-09-15','cash','aaaa1300-0000-0000-0000-000000000001');

-- Taslaklar (RPC ÜZERİNDEN değil DOĞRUDAN insert — 113_g66_sube_dagitimi.sql
-- kalıbı): D1 paylaşılacak (K6/K7 pozitif) · D2 toggle roundtrip (paylaşılmamış
-- negatif) · D3 applied (K6 kilidi + K7 negatif) · D4 org2'ye ait (izolasyon).
insert into distributions (id, organization_id, period, title, criteria, status, result, created_by) values
  ('13000000-0000-0000-0000-000000000501','13000000-0000-0000-0000-000000000001','2026-2027','Paylasilan Taslak 1300',
     '{"class_ids":["13000000-0000-0000-0000-000000000201","13000000-0000-0000-0000-000000000202"]}'::jsonb, 'draft',
     '{"yerlesen":[{"child_id":"13000000-0000-0000-0000-000000000401","class_id":"13000000-0000-0000-0000-000000000201"},{"child_id":"13000000-0000-0000-0000-000000000402","class_id":"13000000-0000-0000-0000-000000000202"}],"yerlesemeyen":[]}'::jsonb,
     'aaaa1300-0000-0000-0000-000000000001'),
  ('13000000-0000-0000-0000-000000000502','13000000-0000-0000-0000-000000000001','2026-2027','Toggle Taslak 1300',
     '{"class_ids":[]}'::jsonb, 'draft', '{"yerlesen":[],"yerlesemeyen":[]}'::jsonb,
     'aaaa1300-0000-0000-0000-000000000001'),
  ('13000000-0000-0000-0000-000000000503','13000000-0000-0000-0000-000000000001','2026-2027','Uygulanmis Taslak 1300',
     '{"class_ids":["13000000-0000-0000-0000-000000000201"]}'::jsonb, 'applied', '{"yerlesen":[],"yerlesemeyen":[]}'::jsonb,
     'aaaa1300-0000-0000-0000-000000000001'),
  ('13000000-0000-0000-0000-000000000504','13000000-0000-0000-0000-000000000002','2026-2027','Org2 Taslak 1300',
     '{"class_ids":[]}'::jsonb, 'draft', '{"yerlesen":[],"yerlesemeyen":[]}'::jsonb,
     'dddd1300-0000-0000-0000-000000000001');

-- Geçici yardımcı (yalnız bu transaction) — 112_g64_import_children.sql kalıbı.
create function pg_temp.g130_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- F — get_rollover_roster: açık borç göstergesi (K9) + guardian_ids
-- regresyonu (K5, Dalga A).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g130_jwt('aaaa1300-0000-0000-0000-000000000001');
create temp table g130_roster as
select public.get_rollover_roster(jsonb_build_object(
  'organization_id','13000000-0000-0000-0000-000000000001')) as r;
reset role;

select is(
  (select (c->>'acik_fatura_sayi')::int from g130_roster, jsonb_array_elements(r->'cocuklar') c
    where c->>'child_id' = '13000000-0000-0000-0000-000000000403'),
  3, 'F1: CocukUc1300 acik_fatura_sayi = 3 (pending+partial+overdue)'); -- 1
select is(
  (select (c->>'acik_fatura_tutar')::numeric from g130_roster, jsonb_array_elements(r->'cocuklar') c
    where c->>'child_id' = '13000000-0000-0000-0000-000000000403'),
  230.00, 'F2: CocukUc1300 acik_fatura_tutar = 230 (100 + (150-50) + 30)'); -- 2
select is(
  (select (c->>'acik_fatura_sayi')::int from g130_roster, jsonb_array_elements(r->'cocuklar') c
    where c->>'child_id' = '13000000-0000-0000-0000-000000000404'),
  0, 'F3: CocukDort1300 (faturasız) acik_fatura_sayi = 0'); -- 3
select is(
  (select (c->>'acik_fatura_tutar')::numeric from g130_roster, jsonb_array_elements(r->'cocuklar') c
    where c->>'child_id' = '13000000-0000-0000-0000-000000000404'),
  0::numeric, 'F4: CocukDort1300 (faturasız) acik_fatura_tutar = 0'); -- 4
select is(
  jsonb_array_length((select c->'guardian_ids' from g130_roster, jsonb_array_elements(r->'cocuklar') c
    where c->>'child_id' = '13000000-0000-0000-0000-000000000403')),
  1, 'F5: guardian_ids alanı HÂLÂ var (Dalga A regresyonu)'); -- 5

select * from finish();
rollback;
