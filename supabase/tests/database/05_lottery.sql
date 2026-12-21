-- Kura katmanı (commit-reveal şeması): applications, lotteries,
-- lottery_snapshots, lottery_results, distributions + RLS (yalnız SELECT —
-- tüm yazma SECURITY DEFINER RPC işi, Görev 6/7). Eski basit-seed testi
-- (lottery_draws/tek-alanlı applications/lottery_results) YENİ ŞEMAYA
-- TAŞINDI — eski migration (20260727225357_lottery.sql) tarihçe olarak
-- kalıyor ama bu test dosyası artık ona bakmıyor.
-- Kaynak: teknik-mimari.md §7.2b (5 tablo bloğu AYNEN), 20260803110000_kura_sema.sql,
-- Aşama 12 Görev 4 brief'i. Seed kalıbı: 04_fees.sql'in kurulum bloğu (iki-org
-- + roller) BİREBİR.
--
-- Not (throws_ok 4-argümanlı form — A1/A2 kalıcı ders): pgTAP'ın
-- text,text,text throws_ok overload'u octet_length($2)=5 olduğunda 3. argümanı
-- description DEĞİL beklenen hata metni sayıyor ('42501','23505','23514' üçü
-- de 5 karakter) — bu yüzden HER throws_ok çağrısı 4 argümanlı form kullanıyor.
--
-- Not (kısıt adları — auto-generate): bu migration'daki TÜM CHECK/UNIQUE
-- kısıtları isimsiz (inline) yazıldığından Postgres'in varsayılan adlandırma
-- kuralına göre adlandırılır: tek-kolon CHECK → "{tablo}_{kolon}_check",
-- çok-kolonlu UNIQUE tablo kısıtı → "{tablo}_{kolon1}_{kolon2}_key". Aşağıdaki
-- throws_ok mesajları bu türetilmiş adları kullanır (ör. "lottery_results_
-- lottery_id_rank_key") — 15_saglamlastirma.sql'deki AÇIKÇA isimlendirilmiş
-- kısıtlardan (ör. "fee_plans_period_check") farklı olarak burada isim migration
-- metninde YAZILI DEĞİL, standart Postgres türetmesine güveniliyor.
--
-- Not (G41 Görev 2 güncellemesi, 20260829110000): `lottery_results` üç yeni
-- NOT NULL kolon aldı (age_group_key, candidate_no, placement_kind) — bu
-- dosyadaki HER `insert into lottery_results` bu üç alanı AÇIKÇA vermek
-- ZORUNDA (aksi halde NOT NULL ihlali, hedeflenen RLS/CHECK/unique hatasından
-- ÖNCE tetiklenir — ExecInsert sırası NOT NULL/CHECK → RLS → unique). Aynı
-- şekilde `unique(lottery_id,rank)` → `unique(lottery_id,age_group_key,rank)`
-- oldu (adı "lottery_results_lottery_id_age_group_key_rank_key") ve
-- `lottery_snapshots`ın `unique(lottery_id)`si → `unique(lottery_id,lock_no)`
-- oldu (adı "lottery_snapshots_lottery_id_lock_no_key" — `lock_no` her iki
-- test satırında da varsayılan 0'da kaldığından çakışma davranışı DEĞİŞMEDİ,
-- yalnız kısıt adı değişti).
--
-- Not (RLS, uniqueness'ten ÖNCE değerlendirilir): "yazma reddi" bloğundaki
-- bazı INSERT'ler bilerek MEVCUT satırlarla aynı (lottery_id, application_id)/
-- (lottery_id, rank) kombinasyonunu kullanıyor. Bu GÜVENLİDİR: Postgres'in
-- ExecInsert sırası NOT NULL/CHECK → RLS WITH CHECK → heap/unique-index
-- insertion'dır; policy'siz bir tabloda varsayılan-red RLS kontrolü uniqueness
-- kontrolünden ÖNCE devreye girdiğinden hata her zaman 42501 olur (23505
-- DEĞİL) — bu, "yapı doğrulamaları" bölümündeki GERÇEK uniqueness testlerinin
-- neden `reset role` İLE (RLS bypass eden tablo sahibi/superuser) çalıştığını
-- açıklar.

begin;
create extension if not exists pgtap with schema extensions;
select plan(26); -- Y5-4b: 28→26 — teacher ve parent "kura beş tablosunu göremez" iddiaları (19, 20) iki hesabın fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ── Kurulum: 04_fees.sql'in kurulum bloğu BİREBİR AYNI ──────────────────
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

-- ── Görev 4 seed verisi ──────────────────────────────────────────────────
-- applications: A'da 2 (biri Ali'ye bağlı — FK on-delete-set-null testinde
-- kullanılır), B'de 1.
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('77777777-7777-7777-7777-777777777771','11111111-1111-1111-1111-111111111111','2027-2028','Aday','Bir','2023-01-01','Veli Aday','05551111111'),
  ('77777777-7777-7777-7777-777777777773','11111111-1111-1111-1111-111111111111','2027-2028','Aday','Üç','2023-03-03','Veli Aday A2','05553333333'),
  ('77777777-7777-7777-7777-777777777772','22222222-2222-2222-2222-222222222222','2027-2028','Aday','İki','2023-02-02','Veli Aday B','05552222222');
update applications set child_id = '44444444-4444-4444-4444-444444444441'
  where id = '77777777-7777-7777-7777-777777777773';

insert into lotteries (id, organization_id, period, title, quota, created_by) values
  ('88888888-8888-8888-8888-888888888881','11111111-1111-1111-1111-111111111111','2027-2028','A Asıl Kura', 30, 'aaaaaaa1-0000-0000-0000-000000000001'),
  ('88888888-8888-8888-8888-888888888882','22222222-2222-2222-2222-222222222222','2027-2028','B Asıl Kura', 30, 'bbbbbbb1-0000-0000-0000-000000000001');

insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash) values
  ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','[]'::jsonb,'hash-a-snapshot'),
  ('22222222-2222-2222-2222-222222222222','88888888-8888-8888-8888-888888888882','[]'::jsonb,'hash-b-snapshot');

insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777771','placed',1,'buyuk',1,'kura'),
  ('22222222-2222-2222-2222-222222222222','88888888-8888-8888-8888-888888888882','77777777-7777-7777-7777-777777777772','placed',1,'buyuk',1,'kura');

insert into distributions (organization_id, period, title, created_by) values
  ('11111111-1111-1111-1111-111111111111','2027-2028','A Şube Dağıtımı','aaaaaaa1-0000-0000-0000-000000000001'),
  ('22222222-2222-2222-2222-222222222222','2027-2028','B Şube Dağıtımı','bbbbbbb1-0000-0000-0000-000000000001');

-- ── Yapı ─────────────────────────────────────────────────────────────
select results_eq(
  $$select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('applications','distributions','lotteries','lottery_results','lottery_snapshots')
    order by c.relname$$,
  array[true,true,true,true,true],
  'kura beş tablosunda RLS açık (applications,distributions,lotteries,lottery_results,lottery_snapshots)');                -- 1
select has_table('public','lotteries','lotteries tablosu var (yeni — commit-reveal şeması)');                              -- 2
select has_table('public','lottery_snapshots','lottery_snapshots tablosu var (itiraz kanıtı — kilitli havuz kopyası)');    -- 3
select has_table('public','distributions','distributions tablosu var (şube dağıtımı — şema hazır, ekran v1.1)');           -- 4
select hasnt_table('public','lottery_draws','eski lottery_draws tablosu DÜŞÜRÜLDÜ (drop table cascade — commit-reveal modeline geçiş)'); -- 5
select has_column('public','applications','child_id','applications.child_id kolonu var (kesin kayıt sonrası children bağı, on delete set null)'); -- 6

-- ── İzolasyon (owner A) ──────────────────────────────────────────────
-- G40 (20260828260000): gerçek ACL'de authenticated'in kura beş tablosunda yazma
-- hakkı YOKTUR (tüm yazma SECURITY DEFINER RPC işi). Assert 14-18'in RLS iddialarını
-- korumak için TEST-İÇİ grant; transaction geri alınır, kalıcı ACL'ye sızmaz.
grant insert on table public.applications, public.lotteries, public.lottery_snapshots,
                    public.lottery_results, public.distributions to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from applications$$,      array[2], 'owner A yalnız kendi org''unun 2 başvurusunu görür');         -- 7
select results_eq($$select count(*)::int from lotteries$$,         array[1], 'owner A yalnız kendi org''unun kurasını görür');               -- 8
select results_eq($$select count(*)::int from lottery_snapshots$$, array[1], 'owner A yalnız kendi org''unun snapshot''ını görür');           -- 9
select results_eq($$select count(*)::int from lottery_results$$,   array[1], 'owner A yalnız kendi org''unun kura sonucunu görür');           -- 10
select results_eq($$select count(*)::int from distributions$$,     array[1], 'owner A yalnız kendi org''unun dağıtım koşusunu görür');        -- 11
select is_empty($$select id from applications where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B''nin başvurusunu GÖREMEZ'); -- 12
select is_empty($$select id from lotteries where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B''nin kurasını GÖREMEZ');       -- 13

-- ── Yazma reddi (owner bile client'tan YAZAMAZ — tüm yazma DEFINER RPC) ──
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone)
    values ('11111111-1111-1111-1111-111111111111','2027-2028','Yazma','Testi','2023-01-01','Veli Yazma','05559999999')$$,
  '42501', 'new row violates row-level security policy for table "applications"',
  'owner bile client''tan başvuru YAZAMAZ (DEFINER RPC işi)');                                                              -- 14
select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by)
    values ('11111111-1111-1111-1111-111111111111','2027-2028','Yazma Testi Kurası', 10, 'aaaaaaa1-0000-0000-0000-000000000001')$$,
  '42501', 'new row violates row-level security policy for table "lotteries"',
  'owner bile client''tan kura YAZAMAZ (DEFINER RPC işi)');                                                                 -- 15
select throws_ok(
  $$insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','{}'::jsonb,'hash-yazma-testi')$$,
  '42501', 'new row violates row-level security policy for table "lottery_snapshots"',
  'owner bile client''tan snapshot YAZAMAZ (DEFINER RPC işi)');                                                             -- 16
select throws_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777771','placed',1,'buyuk',1,'kura')$$,
  '42501', 'new row violates row-level security policy for table "lottery_results"',
  'owner bile client''tan kura sonucu YAZAMAZ (DEFINER RPC işi)');                                                          -- 17
select throws_ok(
  $$insert into distributions (organization_id, period, title, created_by)
    values ('11111111-1111-1111-1111-111111111111','2027-2028','Yazma Testi Dağıtımı','aaaaaaa1-0000-0000-0000-000000000001')$$,
  '42501', 'new row violates row-level security policy for table "distributions"',
  'owner bile client''tan dağıtım YAZAMAZ (DEFINER RPC işi)');                                                              -- 18

-- ── Yapı doğrulamaları (CHECK/UNIQUE/FK) — tablo sahibi bağlamı ─────────
reset role;

select throws_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777771','reserve',2,'kucuk',2,'kura')$$,
  '23505', 'duplicate key value violates unique constraint "lottery_results_lottery_id_application_id_key"',
  'lottery_results unique(lottery_id,application_id): aynı çekim+başvuru ikinci kez YAZILAMAZ');                           -- 21
select throws_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777773','placed',1,'buyuk',1,'kura')$$,
  '23505', 'duplicate key value violates unique constraint "lottery_results_lottery_id_age_group_key_rank_key"',
  'lottery_results unique(lottery_id,age_group_key,rank): aynı yaş grubunda aynı sıraya iki başvuru DB seviyesinde İMKANSIZ (G41 v2: unique artık yaş grubu bazlı)'); -- 22
select throws_ok(
  $$insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','{}'::jsonb,'hash-duplicate')$$,
  '23505', 'duplicate key value violates unique constraint "lottery_snapshots_lottery_id_lock_no_key"',
  'lottery_snapshots unique(lottery_id,lock_no): aynı kilit turunda (lock_no varsayılan 0) İKİNCİ snapshot YAZILAMAZ (G41 v2: unique artık lock_no bazlı)'); -- 23
-- G41 Görev 2 (20260829110000): 'locked' ARTIK GEÇERLİ (K2 kilit/çekim
-- ayrımı — §3 durum makinesi genişledi). YENİ dönem kullanılır ('2029-2030')
-- ki `lotteries_org_period_active_uq` (draft/locked/drawn) seed'in aynı
-- org+'2027-2028' dönemindeki mevcut 'draft' satırıyla ÇAKIŞMASIN — bu test
-- artık CHECK'i değil, CHECK'in YENİ durumu KABUL ettiğini kanıtlıyor.
select lives_ok(
  $$insert into lotteries (organization_id, period, title, quota, status, created_by)
    values ('11111111-1111-1111-1111-111111111111','2029-2030','Kilitli Durum Kurası', 10, 'locked', 'aaaaaaa1-0000-0000-0000-000000000001')$$,
  'lotteries.status CHECK: YENİ durum ''locked'' ARTIK GEÇERLİ (draft/locked/drawn/approved)');                             -- 24
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status)
    values ('11111111-1111-1111-1111-111111111111','2027-2028','Gecersiz','Durum','2023-01-01','Veli Gecersiz','05550000000','gecersiz_durum')$$,
  '23514', 'new row for relation "applications" violates check constraint "applications_status_check"',
  'applications.status CHECK: geçersiz değer reddedilir');                                                                  -- 25
select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by)
    values ('11111111-1111-1111-1111-111111111111','2027-2028','Sifir Kontenjan Kurasi', 0, 'aaaaaaa1-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_quota_check"',
  'lotteries.quota CHECK: 0 veya negatif kontenjan reddedilir');                                                            -- 26
select throws_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777773','gecersiz_sonuc',5,'buyuk',5,'kura')$$,
  '23514', 'new row for relation "lottery_results" violates check constraint "lottery_results_outcome_check"',
  'lottery_results.outcome CHECK: geçersiz değer reddedilir (yalnız placed/reserve)');                                     -- 27

delete from children where id = '44444444-4444-4444-4444-444444444441';
select ok(
  (select child_id from applications where id = '77777777-7777-7777-7777-777777777773') is null,
  'applications.child_id FK ON DELETE SET NULL: çocuk silinince başvuru bağı NULL''a düşer, başvuru DURMAZ');              -- 28

select * from finish();
rollback;
