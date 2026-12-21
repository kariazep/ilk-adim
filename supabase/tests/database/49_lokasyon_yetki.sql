begin;
create extension if not exists pgtap with schema extensions;
select plan(48); -- Y4-10: 52→48 — save_development_report ve publish_development_report düştü, dört iddiası (43–46) kalktı · Y5-4: 48→48 — user_locations fikstürü kalktı; 21 RPC'nin "(b) admin49 L2 hedefinde yetkisiz" iddiası "L2 hedefinde de başarılı" olumlusuna çevrildi (çağrı fikstür satırında, iddia etkilenen satırı ölçer); (4) için L2 kurasına aday başvurusu eklendi, (24) payload'una yasal temsilci işareti eklendi

-- G20 Faz 3b (Blok B) — 21 SECURITY DEFINER mutasyon RPC'sine hedef-satır
-- lokasyon yetki kapısı. Her RPC için: (a) admin49 (yalnız L1) L1 hedefinde
-- BAŞARILI · (b) admin49 L2 hedefinde `yetkisiz`. 3 temsilci RPC'de (delete_expense,
-- archive_staff_member, set_child_photo) owner49'un HER İKİ lokasyonda da
-- başarılı olduğu ayrıca kanıtlanır.
-- Kaynak: G20 Faz 3b görev kartı (Opus) Blok B. İskelet: 47_lokasyon_
-- damga.sql (RPC çağrı + throws_ok kalıbı) + 48_lokasyon_okuma.sql
-- (iki-lokasyon kurulumu).
--
-- UUID kalıbı (dosya numarası önek — 45-48 AYNEN): kullanıcılar aaaaaa49…
-- bbbbbb49, org 49101010-…-101011, lokasyonlar 49201010-…-0001/2.

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass). Org A49 İKİ lokasyonlu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa49-0000-0000-0000-000000000001','authenticated','authenticated','owner-a49@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb49-0000-0000-0000-000000000001','authenticated','authenticated','admin-l1-49@test.local', now());

insert into organizations (id, name, slug) values
  ('49101010-1010-1010-1010-101010101011','Okul A49','okul-a49-test');

delete from locations where organization_id = '49101010-1010-1010-1010-101010101011';
insert into locations (id, organization_id, name) values
  ('49201010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Kampus 1 A49'),
  ('49201010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Kampus 2 A49');

insert into organization_members (organization_id, user_id, role, status) values
  ('49101010-1010-1010-1010-101010101011','aaaaaa49-0000-0000-0000-000000000001','owner','active'),
  ('49101010-1010-1010-1010-101010101011','bbbbbb49-0000-0000-0000-000000000001','admin','active');

-- Y5-4: user_locations fikstürü kalktı (tablo düştü); admin49 okulun bütün
-- kampüslerini görür.

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('49301010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Sinif L1 A49','2026-2027','49201010-0000-0000-0000-000000000001'),
  ('49301010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Sinif L2 A49','2026-2027','49201010-0000-0000-0000-000000000002');

-- Paylaşılan, tahrip edilmeyen çocuklar (save_health_profile, set_child_
-- document, add_child_contact, upsert_child_with_guardians UPDATE dalı,
-- assign_child_route, set_consent, set_child_photo).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('49311010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49301010-0000-0000-0000-000000000001','Cocuk','L1A49','2021-01-01','49201010-0000-0000-0000-000000000001'),
  ('49311010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49301010-0000-0000-0000-000000000002','Cocuk','L2A49','2021-01-01','49201010-0000-0000-0000-000000000002');

-- Ayrılmış (tüketilen) çocuklar — soft_delete_child.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, location_id) values
  ('49312010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49301010-0000-0000-0000-000000000001','SilinecekL1','A49','2021-01-01','49201010-0000-0000-0000-000000000001'),
  ('49312010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49301010-0000-0000-0000-000000000002','SilinecekL2','A49','2021-01-01','49201010-0000-0000-0000-000000000002');

-- ── Personel fikstürleri ─────────────────────────────────────────────
-- archive_staff_member (admin testi).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('49321010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Arsiv L1 Admin','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000001'),
  ('49321010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Arsiv L2 Admin','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000002');
-- archive_staff_member (owner temsilci testi).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('49322010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Arsiv L1 Owner','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000001'),
  ('49322010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Arsiv L2 Owner','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000002');
-- create_staff_leave.
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('49323010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Izin L1','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000001'),
  ('49323010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Izin L2','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000002');
-- resolve_staff_leave (personel + bekleyen izin talebi).
insert into staff_members (id, organization_id, name, role, default_shift, active, location_id) values
  ('49324010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Cozum L1','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000001'),
  ('49324010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Cozum L2','ogretmen','tam-gun',true,'49201010-0000-0000-0000-000000000002');
insert into staff_leaves (id, organization_id, staff_id, type, start_date, end_date, status, requested_by) values
  ('49325010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49324010-0000-0000-0000-000000000001','yillik','2026-09-01','2026-09-05','pending','aaaaaa49-0000-0000-0000-000000000001'),
  ('49325010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49324010-0000-0000-0000-000000000002','yillik','2026-09-01','2026-09-05','pending','aaaaaa49-0000-0000-0000-000000000001');

-- ── Servis güzergahları ──────────────────────────────────────────────
-- delete_service_route.
insert into service_routes (id, organization_id, name, active, location_id) values
  ('49331010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Silinecek Rota L1',true,'49201010-0000-0000-0000-000000000001'),
  ('49331010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Silinecek Rota L2',true,'49201010-0000-0000-0000-000000000002');
-- assign_child_route.
insert into service_routes (id, organization_id, name, active, location_id) values
  ('49332010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Atama Rota L1',true,'49201010-0000-0000-0000-000000000001'),
  ('49332010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Atama Rota L2',true,'49201010-0000-0000-0000-000000000002');

-- ── Giderler ──────────────────────────────────────────────────────────
-- delete_expense (admin testi).
insert into expenses (id, organization_id, description, amount, category, expense_date, location_id) values
  ('49341010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Gider Admin L1',100.00,'diger','2026-06-01','49201010-0000-0000-0000-000000000001'),
  ('49341010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Gider Admin L2',100.00,'diger','2026-06-01','49201010-0000-0000-0000-000000000002');
-- delete_expense (owner temsilci testi).
insert into expenses (id, organization_id, description, amount, category, expense_date, location_id) values
  ('49342010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','Gider Owner L1',100.00,'diger','2026-06-01','49201010-0000-0000-0000-000000000001'),
  ('49342010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','Gider Owner L2',100.00,'diger','2026-06-01','49201010-0000-0000-0000-000000000002');

-- ── Faturalar ─────────────────────────────────────────────────────────
-- cancel_invoice (admin testi) — status='pending', ödeme yok.
insert into invoices (id, organization_id, child_id, due_date, amount, location_id) values
  ('49351010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','2026-10-01',500.00,'49201010-0000-0000-0000-000000000001'),
  ('49351010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','2026-10-01',500.00,'49201010-0000-0000-0000-000000000002');

-- ── Mazeret bildirimleri ─────────────────────────────────────────────
insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, status, requested_by, location_id) values
  ('49361010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','2026-09-05','2026-09-06','hastalik','pending','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000001'),
  ('49361010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','2026-09-05','2026-09-06','hastalik','pending','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000002');

-- ── Kişi (child_contacts) — resolve/update/delete için AYRI satırlar. ───
insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by) values
  ('49371010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','Kisi Resolve L1','teyze','+905551110001',true,'pending','aaaaaa49-0000-0000-0000-000000000001'),
  ('49371010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','Kisi Resolve L2','teyze','+905551110002',true,'pending','aaaaaa49-0000-0000-0000-000000000001'),
  ('49372010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','Kisi Update L1','teyze','+905551110003',true,'approved','aaaaaa49-0000-0000-0000-000000000001'),
  ('49372010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','Kisi Update L2','teyze','+905551110004',true,'approved','aaaaaa49-0000-0000-0000-000000000001'),
  ('49373010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','Kisi Delete L1','teyze','+905551110005',true,'approved','aaaaaa49-0000-0000-0000-000000000001'),
  ('49373010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','Kisi Delete L2','teyze','+905551110006',true,'approved','aaaaaa49-0000-0000-0000-000000000001');

-- ── Kura fikstürleri ─────────────────────────────────────────────────
-- approve_lottery: status='drawn'.
insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id) values
  ('49391010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','2030-2031','Onay L1',10,'drawn','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000001'),
  ('49391010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','2031-2032','Onay L2',10,'drawn','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000002');

-- G41 Görev 9: `lottery_lock_draw` (v1) sökülünce bu iki kura v2 kriterle
-- kurulur (bkz. U-A madde 2, aşağıda `lottery_lock`+`lottery_draw` çifti).
-- Sınıflar her lokasyonun KENDİSİNDE (class_ids lokasyon uyumu kilit
-- doğrulamasının bir parçası).
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('49301010-0000-0000-0000-000000000003','49101010-1010-1010-1010-101010101011','Cek Sinif L1','2032-2033','49201010-0000-0000-0000-000000000001'),
  ('49301010-0000-0000-0000-000000000004','49101010-1010-1010-1010-101010101011','Cek Sinif L2','2033-2034','49201010-0000-0000-0000-000000000002');

insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id, criteria, ceremony_at) values
  ('493a1010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','2032-2033','Cek L1',1,'draft','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000001',
    jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2032-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('49301010-0000-0000-0000-000000000003'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20),
    now() + interval '20 minutes'),
  ('493a1010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','2033-2034','Cek L2',1,'draft','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000002',
    jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2033-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('49301010-0000-0000-0000-000000000004'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20),
    now() + interval '20 minutes');
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status, location_id) values
  ('493b1010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','2032-2033','Basvuru','CekL1','2029-01-01','Veli Cek L1','+905551110007','pending','49201010-0000-0000-0000-000000000001');
-- Y5-4: (4) olumluya çevrildi — L2 kurasının kilidi de aday ister (adaysız
-- kilit kilit_dogrulama ile düşer).
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status, location_id) values
  ('493b1010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','2033-2034','Basvuru','CekL2','2029-01-01','Veli Cek L2','+905551110010','pending','49201010-0000-0000-0000-000000000002');

-- enroll_application: status='placed' + onaylı kura + lottery_results.
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status, location_id) values
  ('493c1010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','2034-2035','Kayit','L1A49','2022-01-01','Veli Kayit L1','+905551110008','placed','49201010-0000-0000-0000-000000000001'),
  ('493c1010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','2035-2036','Kayit','L2A49','2022-01-01','Veli Kayit L2','+905551110009','placed','49201010-0000-0000-0000-000000000002');
insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id) values
  ('493d1010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','2034-2035','Kayit Onay L1',10,'approved','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000001'),
  ('493d1010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','2035-2036','Kayit Onay L2',10,'approved','aaaaaa49-0000-0000-0000-000000000001','49201010-0000-0000-0000-000000000002');
-- G41 Görev 2 (20260829110000): lottery_results üç yeni NOT NULL kolon aldı
-- (age_group_key/candidate_no/placement_kind) — v1 backfill sabitleriyle
-- (age_group_key='v1', candidate_no=rank, placement_kind='kura') dolduruldu;
-- bu dosyanın kendi davranışı DEĞİŞMEDİ.
insert into lottery_results (id, organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('493e1010-0000-0000-0000-000000000001','49101010-1010-1010-1010-101010101011','493d1010-0000-0000-0000-000000000001','493c1010-0000-0000-0000-000000000001','placed',1,'v1',1,'kura'),
  ('493e1010-0000-0000-0000-000000000002','49101010-1010-1010-1010-101010101011','493d1010-0000-0000-0000-000000000002','493c1010-0000-0000-0000-000000000002','placed',1,'v1',1,'kura');

-- ════════════════════════════════════════════════════════════════════
-- U-A (1-20) — admin49 her RPC'ye L1/L2 hedefiyle çağırır.
-- Y5-4: kampüs–hesap eşlemesi düştü; admin49 okulun bütün kampüslerini
-- görür. Her RPC'nin "(b) admin49 L2 hedefinde yetkisiz" iddiası (2, 4, …,
-- 42) "admin49 L2 hedefinde de BAŞARILI" olumlusuna çevrildi (F7 c, olumlu
-- yol, ayrı fikstür satırı): L2 çağrısı çıplak `select` satırıdır (hata
-- verirse dosya kesilir) ve aynı numaradaki iddia çağrının etkilediği satırı
-- ölçer. Her L2 hedefi kendi fikstür satırıdır; sonraki iddiaları bozmaz.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb49-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 1. approve_lottery
select lives_ok(
  $$select public.approve_lottery(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','lottery_id','49391010-0000-0000-0000-000000000001'))$$,
  'approve_lottery: admin49 L1 kurasini basariyla onaylar'); -- 1
select public.approve_lottery(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','lottery_id','49391010-0000-0000-0000-000000000002'));
select results_eq(
  $$select status from lotteries where id='49391010-0000-0000-0000-000000000002'$$,
  array['approved'::text],
  'Y5-4 approve_lottery: admin49 L2 kurasini da onaylar (status approved)'); -- 2

-- 2. lottery_lock (G41 Görev 9: `lottery_lock_draw` v1 uyumluluk yaması
--    sökülünce bu madde v2'nin `lottery_lock`ına taşındı — AYNI çağrı
--    kalıbı/uniform harness (set local role authenticated + admin49 JWT),
--    AYNI lokasyon kapısı mekanizması (current_location_ids). `lottery_
--    draw`ın (actor_id-parametreli, service_role-only, FARKLI çağrı
--    kalıbı) KENDİ lokasyon kapısı `98_g41_akis_c.sql` BÖLÜM B'de TAM
--    kapsanıyor — burada TEKRARLANMADI.
select lives_ok(
  $$select public.lottery_lock(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','lottery_id','493a1010-0000-0000-0000-000000000001'))$$,
  'lottery_lock: admin49 L1 kurasini basariyla kilitler'); -- 3
select public.lottery_lock(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','lottery_id','493a1010-0000-0000-0000-000000000002'));
select results_eq(
  $$select status from lotteries where id='493a1010-0000-0000-0000-000000000002'$$,
  array['locked'::text],
  'Y5-4 lottery_lock: admin49 L2 kurasini da kilitler (status locked)'); -- 4

-- 3. enroll_application
select lives_ok(
  $$select public.enroll_application(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','application_id','493c1010-0000-0000-0000-000000000001','class_id','49301010-0000-0000-0000-000000000001'))$$,
  'enroll_application: admin49 L1 basvurusunu basariyla kaydeder'); -- 5
select public.enroll_application(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','application_id','493c1010-0000-0000-0000-000000000002','class_id','49301010-0000-0000-0000-000000000002'));
select results_eq(
  $$select status from applications where id='493c1010-0000-0000-0000-000000000002'$$,
  array['enrolled'::text],
  'Y5-4 enroll_application: admin49 L2 basvurusunu da kaydeder (status enrolled)'); -- 6

-- 4. archive_staff_member
select lives_ok(
  $$select public.archive_staff_member('49101010-1010-1010-1010-101010101011','49321010-0000-0000-0000-000000000001')$$,
  'archive_staff_member: admin49 L1 personelini basariyla arsivler'); -- 7
select public.archive_staff_member('49101010-1010-1010-1010-101010101011','49321010-0000-0000-0000-000000000002');
select results_eq(
  $$select active from staff_members where id='49321010-0000-0000-0000-000000000002'$$,
  array[false],
  'Y5-4 archive_staff_member: admin49 L2 personelini de arsivler (active false)'); -- 8

-- 5. delete_expense
select lives_ok(
  $$select public.delete_expense('49101010-1010-1010-1010-101010101011','49341010-0000-0000-0000-000000000001')$$,
  'delete_expense: admin49 L1 giderini basariyla siler'); -- 9
select public.delete_expense('49101010-1010-1010-1010-101010101011','49341010-0000-0000-0000-000000000002');
select ok(
  (select count(*) from expenses where id='49341010-0000-0000-0000-000000000002') = 0
  and (select count(*) from audit_log where action='expense.deleted' and entity_id='49341010-0000-0000-0000-000000000002'
         and actor_id='bbbbbb49-0000-0000-0000-000000000001') = 1,
  'Y5-4 delete_expense: admin49 L2 giderini de siler (silinen satir gorunmez, admin49 expense.deleted audit satiri 1)'); -- 10

-- 6. delete_service_route
select lives_ok(
  $$select public.delete_service_route('49101010-1010-1010-1010-101010101011','49331010-0000-0000-0000-000000000001')$$,
  'delete_service_route: admin49 L1 rotasini basariyla siler'); -- 11
select public.delete_service_route('49101010-1010-1010-1010-101010101011','49331010-0000-0000-0000-000000000002');
select ok(
  (select count(*) from service_routes where id='49331010-0000-0000-0000-000000000002') = 0
  and (select count(*) from audit_log where entity_id='49331010-0000-0000-0000-000000000002'
         and actor_id='bbbbbb49-0000-0000-0000-000000000001') = 1,
  'Y5-4 delete_service_route: admin49 L2 rotasini da siler (satir yok, admin49 audit satiri 1)'); -- 12

-- 7. resolve_absence_notice (p_approve=false — attendance dalindan kacinilir)
select lives_ok(
  $$select public.resolve_absence_notice('49101010-1010-1010-1010-101010101011','49361010-0000-0000-0000-000000000001',false,'red L1')$$,
  'resolve_absence_notice: admin49 L1 mazeretini basariyla cozer'); -- 13
select public.resolve_absence_notice('49101010-1010-1010-1010-101010101011','49361010-0000-0000-0000-000000000002',false,'red L2');
select results_eq(
  $$select status from absence_notices where id='49361010-0000-0000-0000-000000000002'$$,
  array['rejected'::text],
  'Y5-4 resolve_absence_notice: admin49 L2 mazeretini de cozer (status rejected)'); -- 14

-- 8. cancel_invoice
select lives_ok(
  $$select public.cancel_invoice(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','invoice_id','49351010-0000-0000-0000-000000000001'))$$,
  'cancel_invoice: admin49 L1 faturasini basariyla iptal eder'); -- 15
select public.cancel_invoice(jsonb_build_object('organization_id','49101010-1010-1010-1010-101010101011','invoice_id','49351010-0000-0000-0000-000000000002'));
select results_eq(
  $$select status from invoices where id='49351010-0000-0000-0000-000000000002'$$,
  array['cancelled'::text],
  'Y5-4 cancel_invoice: admin49 L2 faturasini da iptal eder (status cancelled)'); -- 16

-- 9. set_child_photo (p_photo_url=null — kvkk_onayi_yok dalindan kacinilir)
select lives_ok(
  $$select public.set_child_photo('49311010-0000-0000-0000-000000000001', null)$$,
  'set_child_photo: admin49 L1 cocugu icin basarili'); -- 17
select public.set_child_photo('49311010-0000-0000-0000-000000000002', null);
select results_eq(
  $$select count(*)::int from audit_log where entity_id='49311010-0000-0000-0000-000000000002'
      and actor_id='bbbbbb49-0000-0000-0000-000000000001'$$,
  array[1],
  'Y5-4 set_child_photo: admin49 L2 cocugu icin de basarili (admin49 audit satiri 1)'); -- 18

-- 10. soft_delete_child
select lives_ok(
  $$select public.soft_delete_child('49312010-0000-0000-0000-000000000001')$$,
  'soft_delete_child: admin49 L1 cocugunu basariyla siler'); -- 19
select public.soft_delete_child('49312010-0000-0000-0000-000000000002');
select results_eq(
  $$select deleted_at is not null from children where id='49312010-0000-0000-0000-000000000002'$$,
  array[true],
  'Y5-4 soft_delete_child: admin49 L2 cocugunu da siler (deleted_at dolu)'); -- 20

reset role;

-- ════════════════════════════════════════════════════════════════════
-- U-A/U-B/U-C devam (21-40) — admin49.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb49-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- 11. set_consent (subject_type='child')
select lives_ok(
  $$select public.set_consent('49101010-1010-1010-1010-101010101011','child','49311010-0000-0000-0000-000000000001','health_data',true)$$,
  'set_consent: admin49 L1 cocugu icin riza kaydeder'); -- 21
select public.set_consent('49101010-1010-1010-1010-101010101011','child','49311010-0000-0000-0000-000000000002','health_data',true);
select results_eq(
  $$select count(*)::int from consents where subject_type='child' and subject_id='49311010-0000-0000-0000-000000000002'
      and consent_type='health_data' and granted and revoked_at is null$$,
  array[1],
  'Y5-4 set_consent: admin49 L2 cocugu icin de riza kaydeder (gecerli riza satiri 1)'); -- 22

-- 12. upsert_child_with_guardians (UPDATE dalı). `class_id` payload'a AÇIKÇA
-- eklendi — RPC'nin UPDATE dalı class_id'yi KOŞULSUZ üzerine yazıyor
-- (gerçek formun her zaman mevcut sınıfı yeniden gönderdiği senaryoyu
-- yansıtır); atlanırsa child_L1/L2'nin class_id'si NULL'a düşer.
select lives_ok(
  $$select public.upsert_child_with_guardians(jsonb_build_object(
      'organization_id','49101010-1010-1010-1010-101010101011',
      'child_id','49311010-0000-0000-0000-000000000001',
      'child', jsonb_build_object('first_name','Cocuk','last_name','L1A49Guncel','birth_date','2021-01-01','class_id','49301010-0000-0000-0000-000000000001'),
      'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli L1','phone','+905551119001','relation','anne','is_primary',true,'is_legal_representative',true))
    ))$$,
  'upsert_child_with_guardians: admin49 L1 cocugunu basariyla gunceller'); -- 23
-- Y5-4: L2 çağrısı olumluya döndüğü için payload'a L1'deki gibi yasal temsilci
-- işareti eklendi (işaretsiz payload gecersiz_girdi ile düşer).
select public.upsert_child_with_guardians(jsonb_build_object(
    'organization_id','49101010-1010-1010-1010-101010101011',
    'child_id','49311010-0000-0000-0000-000000000002',
    'child', jsonb_build_object('first_name','Cocuk','last_name','L2A49Guncel','birth_date','2021-01-01','class_id','49301010-0000-0000-0000-000000000002'),
    'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli L2','phone','+905551119002','relation','anne','is_primary',true,'is_legal_representative',true))
  ));
select results_eq(
  $$select last_name from children where id='49311010-0000-0000-0000-000000000002'$$,
  array['L2A49Guncel'::text],
  'Y5-4 upsert_child_with_guardians: admin49 L2 cocugunu da gunceller (soyadi L2A49Guncel)'); -- 24

-- 13. assign_child_route
select lives_ok(
  $$select public.assign_child_route('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','49332010-0000-0000-0000-000000000001')$$,
  'assign_child_route: admin49 L1 cocugunu L1 rotasina basariyla atar'); -- 25
select public.assign_child_route('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','49332010-0000-0000-0000-000000000002');
select results_eq(
  $$select service_route_id from children where id='49311010-0000-0000-0000-000000000002'$$,
  array['49332010-0000-0000-0000-000000000002'::uuid],
  'Y5-4 assign_child_route: admin49 L2 cocugunu L2 rotasina da atar'); -- 26

-- 14. save_health_profile
select lives_ok(
  $$select public.save_health_profile('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001', jsonb_build_object('blood_type','A+'))$$,
  'save_health_profile: admin49 L1 cocugu icin basarili'); -- 27
select public.save_health_profile('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002', jsonb_build_object('blood_type','A+'));
select results_eq(
  $$select blood_type from child_health_profiles where child_id='49311010-0000-0000-0000-000000000002'$$,
  array['A+'::text],
  'Y5-4 save_health_profile: admin49 L2 cocugu icin de kaydeder (blood_type A+)'); -- 28

-- 15. set_child_document — G45 Görev 3: imza (p jsonb)'ye taşındı.
select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','49101010-1010-1010-1010-101010101011',
    'child_id','49311010-0000-0000-0000-000000000001',
    'doc_type','asi-karti','durum','teslim_edildi'))
$$, 'set_child_document: admin49 L1 cocugu icin basarili'); -- 29
select public.set_child_document(jsonb_build_object(
  'organization_id','49101010-1010-1010-1010-101010101011',
  'child_id','49311010-0000-0000-0000-000000000002',
  'doc_type','asi-karti','durum','teslim_edildi'));
select results_eq(
  $$select durum from child_documents where child_id='49311010-0000-0000-0000-000000000002' and doc_type='asi-karti'$$,
  array['teslim_edildi'::text],
  'Y5-4 set_child_document: admin49 L2 cocugu icin de kaydeder (durum teslim_edildi)'); -- 30

-- 16. add_child_contact
select lives_ok(
  $$select public.add_child_contact('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000001','Yeni Kisi L1','teyze','+905551119003',true)$$,
  'add_child_contact: admin49 L1 cocugu icin basarili'); -- 31
select public.add_child_contact('49101010-1010-1010-1010-101010101011','49311010-0000-0000-0000-000000000002','Yeni Kisi L2','teyze','+905551119004',true);
select results_eq(
  $$select count(*)::int from child_contacts where child_id='49311010-0000-0000-0000-000000000002' and name='Yeni Kisi L2'$$,
  array[1],
  'Y5-4 add_child_contact: admin49 L2 cocugu icin de kisi ekler (satir 1)'); -- 32

-- 17. resolve_child_contact
select lives_ok(
  $$select public.resolve_child_contact('49101010-1010-1010-1010-101010101011','49371010-0000-0000-0000-000000000001',true)$$,
  'resolve_child_contact: admin49 L1 kisisini basariyla cozer'); -- 33
select public.resolve_child_contact('49101010-1010-1010-1010-101010101011','49371010-0000-0000-0000-000000000002',true);
select results_eq(
  $$select status from child_contacts where id='49371010-0000-0000-0000-000000000002'$$,
  array['approved'::text],
  'Y5-4 resolve_child_contact: admin49 L2 kisisini de cozer (status approved)'); -- 34

-- 18. update_child_contact
select lives_ok(
  $$select public.update_child_contact('49101010-1010-1010-1010-101010101011','49372010-0000-0000-0000-000000000001','Kisi Update L1 Guncel','teyze','+905551119005',true)$$,
  'update_child_contact: admin49 L1 kisisini basariyla gunceller'); -- 35
select public.update_child_contact('49101010-1010-1010-1010-101010101011','49372010-0000-0000-0000-000000000002','Kisi Update L2 Guncel','teyze','+905551119006',true);
select results_eq(
  $$select name from child_contacts where id='49372010-0000-0000-0000-000000000002'$$,
  array['Kisi Update L2 Guncel'::text],
  'Y5-4 update_child_contact: admin49 L2 kisisini de gunceller (ad guncel)'); -- 36

-- 19. delete_child_contact
select lives_ok(
  $$select public.delete_child_contact('49101010-1010-1010-1010-101010101011','49373010-0000-0000-0000-000000000001')$$,
  'delete_child_contact: admin49 L1 kisisini basariyla siler'); -- 37
select public.delete_child_contact('49101010-1010-1010-1010-101010101011','49373010-0000-0000-0000-000000000002');
select ok(
  (select count(*) from child_contacts where id='49373010-0000-0000-0000-000000000002') = 0
  and (select count(*) from audit_log where action='contact.deleted'
         and diff->>'contact_id'='49373010-0000-0000-0000-000000000002'
         and actor_id='bbbbbb49-0000-0000-0000-000000000001') = 1,
  'Y5-4 delete_child_contact: admin49 L2 kisisini de siler (satir yok, admin49 contact.deleted audit satiri 1)'); -- 38

-- 20. create_staff_leave
select lives_ok(
  $$select public.create_staff_leave('49101010-1010-1010-1010-101010101011','49323010-0000-0000-0000-000000000001','yillik','2026-09-10','2026-09-12')$$,
  'create_staff_leave: admin49 L1 personeli icin basarili'); -- 39
select public.create_staff_leave('49101010-1010-1010-1010-101010101011','49323010-0000-0000-0000-000000000002','yillik','2026-09-10','2026-09-12');
select results_eq(
  $$select count(*)::int from staff_leaves where staff_id='49323010-0000-0000-0000-000000000002'$$,
  array[1],
  'Y5-4 create_staff_leave: admin49 L2 personeli icin de izin acar (satir 1)'); -- 40

reset role;

-- ════════════════════════════════════════════════════════════════════
-- 21. resolve_staff_leave — admin49 (41-42).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb49-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_staff_leave('49101010-1010-1010-1010-101010101011','49325010-0000-0000-0000-000000000001',true)$$,
  'resolve_staff_leave: admin49 L1 personelinin iznini basariyla cozer'); -- 41
select public.resolve_staff_leave('49101010-1010-1010-1010-101010101011','49325010-0000-0000-0000-000000000002',true);
select results_eq(
  $$select status from staff_leaves where id='49325010-0000-0000-0000-000000000002'$$,
  array['approved'::text],
  'Y5-4 resolve_staff_leave: admin49 L2 personelinin iznini de cozer (status approved)'); -- 42
reset role;

-- ════════════════════════════════════════════════════════════════════
-- owner49 — 3 temsilci RPC'de HER İKİ lokasyonun da başarılı olduğu
-- (47-52): delete_expense, archive_staff_member, set_child_photo.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa49-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$select public.delete_expense('49101010-1010-1010-1010-101010101011','49342010-0000-0000-0000-000000000001')$$,
  'delete_expense: owner49 L1 giderini de basariyla siler'); -- 47
select lives_ok(
  $$select public.delete_expense('49101010-1010-1010-1010-101010101011','49342010-0000-0000-0000-000000000002')$$,
  'delete_expense: owner49 L2 giderini de basariyla siler (konsolide erisim)'); -- 48

select lives_ok(
  $$select public.archive_staff_member('49101010-1010-1010-1010-101010101011','49322010-0000-0000-0000-000000000001')$$,
  'archive_staff_member: owner49 L1 personelini de basariyla arsivler'); -- 49
select lives_ok(
  $$select public.archive_staff_member('49101010-1010-1010-1010-101010101011','49322010-0000-0000-0000-000000000002')$$,
  'archive_staff_member: owner49 L2 personelini de basariyla arsivler (konsolide erisim)'); -- 50

select lives_ok(
  $$select public.set_child_photo('49311010-0000-0000-0000-000000000001', null)$$,
  'set_child_photo: owner49 L1 cocugu icin de basarili'); -- 51
select lives_ok(
  $$select public.set_child_photo('49311010-0000-0000-0000-000000000002', null)$$,
  'set_child_photo: owner49 L2 cocugu icin de basarili (konsolide erisim)'); -- 52

reset role;

select * from finish();
rollback;
