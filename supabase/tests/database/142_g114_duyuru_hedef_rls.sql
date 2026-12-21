-- G114 Koşu B (T3) — 142_g114_duyuru_hedef_rls.sql. Duyuru hedefi erişim katmanında: veli
-- yalnız hedeflendiği duyuruyu görür (C02 / E5 / Y1; veli dalı Y5-2'de kalktı, aşağıdaki notlar). Kaynak: tasarım belgesi
-- docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.1 C02 ve
-- §2.3.5 madde 2; plan docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 3.
-- Migration: supabase/migrations/20261020100000_g114_duyuru_hedef_rls.sql (announcements_select
-- politikasının yeni tanımı; başka hiçbir nesne değişmez).
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): mark_announcements_read düştü → okundu
-- işareti iddiaları (10), (11), (13), (14) kalktı: plan(14) → plan(10). Politikanın sınıf ve kampüs
-- eksenini (1)-(7) ölçmeye devam eder; numaralar yeniden yazılmaz.
-- Y5-2 (20261208100000_y5_veli_tarafi.sql): announcements_select veli dalı ve
-- current_guardian_child_ids düştü → olumlu küme iddiaları (1), (7) ve kör-tarama sigortası (12)
-- kalktı: plan(10) → plan(7). Veli olumsuzları (2)-(6), öğretmen (8) ve kurucu (9) durur.
-- İskelet: 46_lokasyon_izolasyon.sql (iki kampüslü fikstürün SIRASI: users → org → otomatik
-- "Merkez" silinir → L1/L2 → üyelikler → classes → children → guardians; Y5-4'ten beri
-- kampüs-hesap eşlemesi yok) ve
-- 03_operations.sql (set local role authenticated + request.jwt.claims ile kullanıcı geçişi).
--
-- Eski tanım (G20) veliye yalnız "yayınlanmış" şartı koyuyordu: audience, class_ids, deleted_at ve
-- kampüs hiçbir katmanda süzülmüyordu. Bu yüzden ilk migration (20261020100000) YOKKEN (1)-(4),
-- (6), (7) ve (12) KIRMIZI; (5), (8), (9) iki durumda da yeşildir — onlar değişmeyen davranışın
-- (taslak, personel dalı) sigortasıdır.
--
-- Y5-4b: veli olumsuzları (2)-(6) ve öğretmen (8) rol dışı üyeliklerle birlikte kalktı; T, P1, P2
-- hesapları ile yalnız veli iddiaları için kurulan çocuk / veli / bağ fikstürü de kalktı:
-- plan(7) → plan(1). Yalnız kurucu (9) durur; numaralar yeniden yazılmaz.
--
-- Fikstür (org O, iki aktif kampüs L1 ve L2; email_confirmed_at dolu):
--   Kullanıcı: W kurucu (owner).
--   Sınıflar: K1 (L1) · K2 (L1) · K3 (L2) (A_K1 / A_K2 duyurularının class_ids hedefi).
--   Duyurular (id sırası = aşağıdaki sıra; hepsinde created_by = W ve location_id AÇIK):
--     A_all      audience all,            L1, yayınlanmış
--     A_K1       audience classes [K1],   L1, yayınlanmış
--     A_K2       audience classes [K2],   L1, yayınlanmış
--     A_staff    audience staff,          L1, yayınlanmış
--     A_L2       audience all,            L2, yayınlanmış
--     A_taslak   audience all,            L1, published_at boş (taslak)
--     A_silinmis audience all,            L1, yayınlanmış, deleted_at dolu (A_silinmis YAYINLANMIŞ
--                olmalı; yoksa (6) deleted_at süzgecini ölçmez)
--
-- UUID kalıbı (dosya numarası önek): kullanıcı aaaaa142-…-000000000001; org 14200000-…-000001;
-- kampüsler …-000101 / …-000102; sınıflar …-000201 / …-000202 / …-000203; duyurular …-000701 …
-- …-000707 (order by id sırası A_all < A_K1 < A_K2 < A_staff < A_L2 < A_taslak < A_silinmis).
--
-- İddialar (pgTAP numarası = parantezli numara):
--   W:  (9) taslağı görür
begin;
create extension if not exists pgtap with schema extensions;
select plan(1); -- Y5-4b: 7→1 — veli olumsuzları (2)-(6) ve öğretmen (8) ile üç rol dışı üyelik kalktı · Y5-3: 7→7 — öğretmen olumlusu (8) olumsuza çevrildi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass; set local role'dan ÖNCE). SIRA 46'daki gibi. İki aktif
-- kampüs varken varsayılan doldurma tetikleyicisine güvenilmez (otomatik kampüs ataması
-- Y5-4'te kalktı): location_id her kayıtta AÇIKÇA verilir.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa142-0000-0000-0000-000000000001','authenticated','authenticated','kurucu-142@test.local', now());

insert into organizations (id, name, slug) values
  ('14200000-0000-0000-0000-000000000001','Okul 142','okul-142-test');

-- Org tetikleyicisinin açtığı otomatik "Merkez" silinir; sonra kendi L1/L2'miz kurulur.
delete from locations where organization_id = '14200000-0000-0000-0000-000000000001';

insert into locations (id, organization_id, name) values
  ('14200000-0000-0000-0000-000000000101','14200000-0000-0000-0000-000000000001','Kampus 1 142'),
  ('14200000-0000-0000-0000-000000000102','14200000-0000-0000-0000-000000000001','Kampus 2 142');

insert into organization_members (organization_id, user_id, role, status) values
  ('14200000-0000-0000-0000-000000000001','aaaaa142-0000-0000-0000-000000000001','owner','active');

-- Y5-4: kampüs-hesap eşlemesi (user_locations) kalktı. Owner current_location_ids içinde tüm
-- kampüsleri görür.

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('14200000-0000-0000-0000-000000000201','14200000-0000-0000-0000-000000000001','Sinif K1 142','2026-2027','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000202','14200000-0000-0000-0000-000000000001','Sinif K2 142','2026-2027','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000203','14200000-0000-0000-0000-000000000001','Sinif K3 142','2026-2027','14200000-0000-0000-0000-000000000102');

insert into announcements (id, organization_id, title, body, audience, class_ids, published_at, deleted_at, created_by, location_id) values
  ('14200000-0000-0000-0000-000000000701','14200000-0000-0000-0000-000000000001','Duyuru A_all 142','Govde A_all','all','{}', now(), null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000702','14200000-0000-0000-0000-000000000001','Duyuru A_K1 142','Govde A_K1','classes',
     array['14200000-0000-0000-0000-000000000201']::uuid[], now(), null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000703','14200000-0000-0000-0000-000000000001','Duyuru A_K2 142','Govde A_K2','classes',
     array['14200000-0000-0000-0000-000000000202']::uuid[], now(), null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000704','14200000-0000-0000-0000-000000000001','Duyuru A_staff 142','Govde A_staff','staff','{}', now(), null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000705','14200000-0000-0000-0000-000000000001','Duyuru A_L2 142','Govde A_L2','all','{}', now(), null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000102'),
  ('14200000-0000-0000-0000-000000000706','14200000-0000-0000-0000-000000000001','Duyuru A_taslak 142','Govde A_taslak','all','{}', null, null,
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101'),
  ('14200000-0000-0000-0000-000000000707','14200000-0000-0000-0000-000000000001','Duyuru A_silinmis 142','Govde A_silinmis','all','{}', now(), now(),
     'aaaaa142-0000-0000-0000-000000000001','14200000-0000-0000-0000-000000000101');

-- ════════════════════════════════════════════════════════════════════
-- (1)-(7) veli ve (8) öğretmen iddiaları: (1), (7) Y5-2'de; (2)-(6) ve (8) Y5-4b'de rol dışı
-- üyeliklerle birlikte kalktı (numaralar boş kalır).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (9) W — kurucu taslağı görür (org.admin dalı değişmedi).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaa142-0000-0000-0000-000000000001","role":"authenticated"}', true);

select isnt_empty(
  $$select id from announcements where id = '14200000-0000-0000-0000-000000000706'$$,
  '(9) kurucu W: taslak A_taslak duyurusunu GORUR');

-- Y5-2: (12) kör-tarama sigortası (politika metninde current_guardian_child_ids)
-- işlev ve veli dalıyla birlikte kalktı.
reset role;
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;
