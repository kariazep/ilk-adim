-- G87-A/2 — 128_g87_analytics_b.sql. `analytics_cards` (supabase/migrations/
-- 20260924120000_g87_analytics_b.sql).
-- Y3-1 (2026-11-12): dışa aktarma tavanı bölümü (3 iddia) ve yalnız o bölüm için kurulan
-- platform yetkilisi fikstürü ürün sahibi paneliyle birlikte söküldü: plan(24) → plan(21).
-- Y4-5a (2026-11-22): `analytics_communication` ve `analytics_announcements` düştü
-- (20261122100000_y4_okundu_gostergeleri.sql — yönetici okundu göstergeleri kalktı). İki işlevin
-- 14 iddiası (varlık 2, anon ACL 2, öğretmen yetkisiz 1, iletişim değerleri 6, duyuru değerleri 3)
-- kalktı; yerine her işlev için bir "işlev artık yok" iddiası geldi (2): plan(21) → plan(9).
-- `analytics_cards` iddiaları (7) AYNEN kalır. Bülten, duyuru ve günlük rapor fikstürü artık hiçbir
-- iddiada okunmaz, ama tabloları yaşadığından dosyanın kurulumunda durur.
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): tabloları düşen dört fikstür eklemesi
-- (bulletin_reads, message_threads, messages, announcement_reads) kalktı; iddialar ve plan(9) aynı.
-- Plan: docs/superpowers/plans/2026-09-22-g87-analitik-raporlar.md
-- "Dalga A — Sonnet-B". Spec: docs/superpowers/specs/
-- 2026-09-22-g87-analitik-raporlar-design.md §2.1 (madde 6-9) + §4.
--
-- KENDİ fikstürünü kurar (127_g87_analytics_a.sql'e GÜVENMEZ — dosyalar
-- ayrı transaction'lardır). `role_can(…,'analytics.view')` Sonnet-A'nın
-- 20260924110000_g87_analytics_a.sql'inden gelir (damga sırası: A önce uygulanır).
--
-- Kalıp: 46_lokasyon_izolasyon.sql (iki-org fikstürü, org B izolasyon
-- kanıtı).
--
-- ⚠ FİKSTÜR KURALI (dosyanın tamamı için; eski emsali 90_g38_destek_oturumu.sql silindi (Y3-2a)):
-- superuser fikstür yazmalarından ÖNCE `reset role;` +
-- `select set_config('request.jwt.claims','',true);` — TÜM superuser
-- yazmaları bu bloktan SONRA gelir (araya rol değişimi girmediğinden dosya
-- başında BİR KEZ yeterli).
--
-- UUID öneki '1280'. Dönem [p_from, p_to] = ['2026-01-05','2026-01-18']
-- (2 ISO hafta, Pazartesi→Pazar; 10 hafta içi gün).
--
-- Fikstür kimlikleri:
--   org A (12801010-…011): owner (aaaa1280-…0001). cccc1280-…0001 hesabı
--     günlük rapor ve bülten yazarı olarak durur; teacher üyeliği Y5-4b'de kalktı.
--   org B (12801010-…012): owner (dddd1280-…0001) — İZOLASYON hedefi, VERİSİ YOK.
--   Sınıf1280 (12802000-…0001) — org A, tek sınıf.
--   Çocuk1 (12803000-…0001, portal veli) / Çocuk2 (12803000-…0002, PORTALSIZ veli)
--     — ikisi de aktif, aynı sınıfta (bulten/duyuru hedefinin "portalsız veli
--     paydaya GİRMEZ" kanıtı).
--   Veli1 (12804000-…0001) / Veli2 (12804000-…0002) — Y5-2'den beri ikisi de hesapsız
--     (guardians.user_id kolonu düştü).
--   Bulten1 (12805000-…0001) — Sınıf1280, yayımlanmış, 2026-01-06.
--   Duyuru "all"/"classes"/"staff" (12807000-…0001/2/3).
--   Lotteries: lot1280 (12808000-…0001), period '2026-2027' (cari_egitim_yili
--     org A için organization_settings satırı YOK → tarihten türer: p_to
--     Ocak ayında olduğundan '2025-2026' cari yıl → kura dönemi '2026-2027').
--   Invoices: inv1 paid(1000) / inv2 partial(500, 200 ödendi) / inv3
--     cancelled(300, DIŞARIDA) / inv4 overdue (ANLIK sayım, tarihten bağımsız).

begin;
create extension if not exists pgtap with schema extensions;
select plan(9);    -- Y5-4b: 9→9 — yalnız fikstür (teacher üyeliği kalktı); Y3-1: 24→21 — dışa aktarma tavanı bölümünün 3 iddiası (50 000 kabul, denetim satırı, 50 001 red) kalktı (ürün sahibi paneli söküldü); Y4-5a: 21→9 — iki düşen işlevin 14 iddiası kalktı, 2 "işlev yok" iddiası geldi

reset role;
select set_config('request.jwt.claims','',true);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (superuser; RLS/trigger bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1280-0000-0000-0000-000000000001','authenticated','authenticated','owner-a-1280@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccc1280-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a-1280@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeee1280-0000-0000-0000-000000000001','authenticated','authenticated','veli-portal-1280@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddd1280-0000-0000-0000-000000000001','authenticated','authenticated','owner-b-1280@test.local', now());

insert into organizations (id, name, slug) values
  ('12801010-1010-1010-1010-101010101011','Okul A1280','okul-a-1280-test'),
  ('12801010-1010-1010-1010-101010101012','Okul B1280','okul-b-1280-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('12801010-1010-1010-1010-101010101011','aaaa1280-0000-0000-0000-000000000001','owner','active'),
  ('12801010-1010-1010-1010-101010101012','dddd1280-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('12802000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','Sinif1280','2025-2026');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('12803000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','12802000-0000-0000-0000-000000000001','Ada','Cocuk1280A','2021-01-01','active'),
  ('12803000-0000-0000-0000-000000000002','12801010-1010-1010-1010-101010101011','12802000-0000-0000-0000-000000000001','Deniz','Cocuk1280B','2021-02-02','active');

-- Y5-2: guardians.user_id kolonu düştü; iki veli satırı artık hesaba bağlanmaz.
insert into guardians (id, organization_id, full_name, phone) values
  ('12804000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','Veli Portal 1280','+905551112801'),
  ('12804000-0000-0000-0000-000000000002','12801010-1010-1010-1010-101010101011','Veli Portalsiz 1280','+905551112802');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000001','12804000-0000-0000-0000-000000000001','anne',true),
  ('12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000002','12804000-0000-0000-0000-000000000002','anne',true);

-- Günlük rapor: 2 YAYIMLANMIŞ (Cocuk1) + 1 YAYIMLANMAMIŞ (Cocuk2, published_at
-- NULL) — "yayımlanmamış rapor SAYILMAZ" kanıtı. beklenen = aktif(2) x
-- hafta_ici(10, 2026-01-05..2026-01-18) = 20; yazilan = 2 → oran = 10.00.
insert into daily_reports (organization_id, child_id, date, created_by, published_at) values
  ('12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000001','2026-01-05','cccc1280-0000-0000-0000-000000000001', now()),
  ('12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000001','2026-01-06','cccc1280-0000-0000-0000-000000000001', now()),
  ('12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000002','2026-01-05','cccc1280-0000-0000-0000-000000000001', null);

-- Bülten: Sınıf1280, yayımlanmış.
insert into daily_bulletins (id, organization_id, class_id, created_by, bulletin_date, status, title) values
  ('12805000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','12802000-0000-0000-0000-000000000001','cccc1280-0000-0000-0000-000000000001','2026-01-06','published','Bulten 1280 Ocak');

-- Duyurular: annStaff / annClasses / annAll.
insert into announcements (id, organization_id, title, body, audience, class_ids, published_at, created_by) values
  ('12807000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','Duyuru Personel 1280','Personele ozel metin','staff', array[]::uuid[], '2026-01-06 09:00:00+03','aaaa1280-0000-0000-0000-000000000001'),
  ('12807000-0000-0000-0000-000000000002','12801010-1010-1010-1010-101010101011','Duyuru Sinif 1280','Sinifa ozel metin','classes', array['12802000-0000-0000-0000-000000000001']::uuid[], '2026-01-07 09:00:00+03','aaaa1280-0000-0000-0000-000000000001'),
  ('12807000-0000-0000-0000-000000000003','12801010-1010-1010-1010-101010101011','Duyuru Tum 1280','Tum veliye metin','all', array[]::uuid[], '2026-01-10 09:00:00+03','aaaa1280-0000-0000-0000-000000000001');

-- Faturalar: inv1 paid(1000, tam ödendi) + inv2 partial(500, 200 ödendi) →
-- faturalanan=1500, tahsil=1200, oran=80.00. inv3 cancelled(300) DIŞARIDA
-- (payda ve paydan bağlı ödeme yok). inv4 overdue — ANLIK gecikmis sayımı.
insert into invoices (id, organization_id, child_id, due_date, amount, status) values
  ('12809000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000001','2026-01-06',1000.00,'paid'),
  ('12809000-0000-0000-0000-000000000002','12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000002','2026-01-07',500.00,'partial'),
  ('12809000-0000-0000-0000-000000000003','12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000001','2026-01-08',300.00,'cancelled'),
  ('12809000-0000-0000-0000-000000000004','12801010-1010-1010-1010-101010101011','12803000-0000-0000-0000-000000000002','2025-06-01',200.00,'overdue');

insert into payments (organization_id, invoice_id, amount, paid_at, received_by) values
  ('12801010-1010-1010-1010-101010101011','12809000-0000-0000-0000-000000000001',1000.00,'2026-01-06','aaaa1280-0000-0000-0000-000000000001'),
  ('12801010-1010-1010-1010-101010101011','12809000-0000-0000-0000-000000000002',200.00,'2026-01-07','aaaa1280-0000-0000-0000-000000000001');

-- Kura: p_to='2026-01-18' → cari_egitim_yili(orgA,'2026-01-18') organization_
-- settings satırı yok → Ocak(<Ağustos) → '2025-2026' → kura dönemi (bir yıl
-- ileri, defaultApplicationPeriod formülü) = '2026-2027'.
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('12808000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','2026-2027','Kura 2026-2027 1280',20,'drawn','aaaa1280-0000-0000-0000-000000000001');

insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('1280a000-0000-0000-0000-000000000001','12801010-1010-1010-1010-101010101011','2026-2027','Basvuru','Cocuk1', '2023-01-01','Veli Basvuru 1','+905551113801'),
  ('1280a000-0000-0000-0000-000000000002','12801010-1010-1010-1010-101010101011','2026-2027','Basvuru','Cocuk2', '2023-02-01','Veli Basvuru 2','+905551113802'),
  ('1280a000-0000-0000-0000-000000000003','12801010-1010-1010-1010-101010101011','2026-2027','Basvuru','Cocuk3', '2023-03-01','Veli Basvuru 3','+905551113803');

-- yerlesen = outcome='placed' SAYISI (2) — 'reserve' (app3) SAYILMAZ.
-- age_group_key/candidate_no/placement_kind G41'in NOT NULL kolonları
-- (20260829110000_g41_kura_sema.sql:470-486) — analytics_cards bu üçünü
-- OKUMAZ, yalnız fikstür geçerliliği için doldurulur.
insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('12801010-1010-1010-1010-101010101011','12808000-0000-0000-0000-000000000001','1280a000-0000-0000-0000-000000000001','placed',1,'v1',1,'kura'),
  ('12801010-1010-1010-1010-101010101011','12808000-0000-0000-0000-000000000001','1280a000-0000-0000-0000-000000000002','placed',2,'v1',2,'kura'),
  ('12801010-1010-1010-1010-101010101011','12808000-0000-0000-0000-000000000001','1280a000-0000-0000-0000-000000000003','reserve',3,'v1',3,'kura');

-- ════════════════════════════════════════════════════════════════════
-- Yapı — has_function + anon ACL (postgres rolünde; rol geçişi gerekmez).
-- ════════════════════════════════════════════════════════════════════

-- Y4-5a: analytics_communication / analytics_announcements düştü — eski "var" (2),
-- anon ACL (2) ve öğretmen "yetkisiz" (1) iddiaları kalktı; yerine "işlev artık yok" (2).
select hasnt_function('public', 'analytics_communication', array['uuid','date','date','uuid'],
  'analytics_communication artik yok (Y4-5a)');                                                       -- 1
select has_function('public', 'analytics_cards', array['uuid','date','date','uuid'],
  'analytics_cards var');                                                                              -- 2
select hasnt_function('public', 'analytics_announcements', array['uuid','date','date','uuid'],
  'analytics_announcements artik yok (Y4-5a)');                                                       -- 3

select ok(
  not has_function_privilege('anon','public.analytics_cards(uuid,date,date,uuid)','execute'),
  'analytics_cards: anon EXECUTE yok (G40)');                                                          -- 4

-- ════════════════════════════════════════════════════════════════════
-- org B owner — İZOLASYON (org A'nın verisi GÖRÜNMEZ) + kura satırı
-- YOKKEN null.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddd1280-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (analytics_cards('12801010-1010-1010-1010-101010101012','2026-01-05','2026-01-18', null) -> 'tahsilat' ->> 'faturalanan')::numeric,
  0::numeric, 'org izolasyonu: org B faturalanan=0 (org A verisi sizmadi)');                            -- 5
select is(
  analytics_cards('12801010-1010-1010-1010-101010101012','2026-01-05','2026-01-18', null) -> 'kura',
  'null'::jsonb, 'kura: satir yokken null (org B)');                                                    -- 6

-- ════════════════════════════════════════════════════════════════════
-- org A owner — gerçek değerler.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaa1280-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Y4-5a: analytics_communication değer iddiaları (6: günlük rapor yazılan / oran, bülten hedef /
-- oran, duyuru okunma oranı, mesaj serisi) ve analytics_announcements değer iddiaları (3) kalktı.
select is(
  (analytics_cards('12801010-1010-1010-1010-101010101011','2026-01-05','2026-01-18', null) -> 'tahsilat' ->> 'oran')::numeric,
  80.00::numeric, 'tahsilat.oran=80.00 (partial dahil, cancelled haric)');                              -- 7
select is(
  (analytics_cards('12801010-1010-1010-1010-101010101011','2026-01-05','2026-01-18', null) -> 'tahsilat' ->> 'gecikmis')::int,
  1, 'tahsilat.gecikmis=1 (anlik sayim)');                                                              -- 8
select ok(
  (analytics_cards('12801010-1010-1010-1010-101010101011','2026-01-05','2026-01-18', null) -> 'kura')
    @> '{"period":"2026-2027","basvuru":3,"kontenjan":20,"yerlesen":2}'::jsonb,
  'kura: satir varken basvuru/kontenjan/yerlesen dogru (reserve SAYILMADI)');                           -- 9

reset role;
select * from finish();
rollback;
