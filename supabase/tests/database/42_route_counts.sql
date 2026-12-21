-- v1.1 sertleştirme paketi Görev 1 — get_org_route_child_counts testleri.
-- Kaynak: .superpowers/sdd/2026-08-06-v1-1-sertlestirme-paketi/task-1-brief.md
-- (Adım 2, fikstür + assert listesi AYNEN) + emsal: 40_expenses.sql (iki-org +
-- rol-geçiş kalıbı) + 39_service_routes.sql (service_routes fikstürü) +
-- 20260727221226_domain_core.sql (class_teachers/current_teacher_child_ids
-- teacher-sınıf daraltması — asimetrinin KAYNAĞI; yardımcı Y5-3'te silindi).
--
-- Dosya numarası: brief AYNEN "supabase/tests/database/42_route_counts.sql"
-- (son dosya 41_communication_logs.sql idi).
--
-- Fikstür amacı (D4-G7 asimetri kanıtı): Org A42'de İKİ sınıf, teacher YALNIZ
-- sınıf-1'e class_teachers ile bağlı. Dört çocuk AYNI rotaya (routeA42)
-- atanmış: çocuk1 sınıf-1 (teacher'ın KENDİ sınıfı), çocuk2 sınıf-2
-- (teacher'ın SINIF-DIŞI — İSTEMCİ sayımının, `rotayaAtanmisCocuklar` +
-- `children_select` RLS daraltması altında, KAÇIRACAĞI çocuk — asimetri
-- kanıtının öznesi), çocuk3 rotalı ama SİLİK (deleted_at dolu — hiçbir rolün
-- sayımına GİRMEMELİ), çocuk4 rotalı ama `status='left'` (AYRILMIŞ —
-- migration'ın `status in ('active','on_leave')` filtresinin GERÇEKTEN test
-- edilmesi için — fix turu 1, incelemeci Important bulgusu: önceki fikstürde
-- ÜÇ çocuğun da `status` alanı hiç set edilmemişti, yani şema varsayılanı
-- 'active' dışında hiçbir status değeri sayıma HİÇ girmemişti; bu filtre
-- olmasaydı da testler AYNI şekilde geçerdi). Beklenen: owner VE teacher AYNI
-- sayıyı (2) görür — RPC SECURITY DEFINER olarak org-TÜM sayımı döndüğü için
-- teacher'ın children_select RLS daraltması bu RPC'yi ETKİLEMEZ (asimetri
-- BURADA kapanır); çocuk4 (`left`) her iki rolün sayımından da HARİÇ kalır
-- (mevcut (2)/(3) assert'lerinin fikstür genişletmesiyle kanıtlanır — çocuk4
-- filtrelenmeseydi sayı 3'e çıkardı).
--
-- Y5-4b: teacher ve parent fikstürü (ve onların iki rol kapısı iddiası) çıktı;
-- yukarıdaki asimetri anlatısı ve çocuk1/çocuk2 sınıf ayrımı tarihçedir —
-- sayım bugün yalnız owner ile ölçülür.

begin;
create extension if not exists pgtap with schema extensions;
select plan(7); -- Y5-3: 9→9 — "teacher AYNI sayıyı (2) görür" (3) "teacher yetkisiz"e çevrildi (role_can öğretmeni geçirmez) · Y5-4b: 9→7 — teacher A42 ve veli A42'nin iki iddiası (3, 4) iki hesabın fikstürüyle çıktı

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A42: owner (Y5-4b: teacher ve parent fikstürü çıktı).
-- Org B42: owner (izolasyon hedefi) — hiç rotası YOK.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa42-0000-0000-0000-000000000001','authenticated','authenticated','owner-a42@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd42-0000-0000-0000-000000000001','authenticated','authenticated','owner-b42@test.local', now());

insert into organizations (id, name, slug) values
  ('42101010-1010-1010-1010-101010101011','Okul A42','okul-a42-test'),
  ('42101010-1010-1010-1010-101010101012','Okul B42','okul-b42-test');

insert into organization_members (organization_id, user_id, role) values
  ('42101010-1010-1010-1010-101010101011','aaaaaa42-0000-0000-0000-000000000001','owner'),
  ('42101010-1010-1010-1010-101010101012','dddddd42-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('42201000-0000-0000-0000-000000000001','42101010-1010-1010-1010-101010101011','Sinif42 Bir','2026-2027'),
  ('42201000-0000-0000-0000-000000000002','42101010-1010-1010-1010-101010101011','Sinif42 Iki','2026-2027');

insert into service_routes (id, organization_id, name, active) values
  ('42801000-0000-0000-0000-000000000001','42101010-1010-1010-1010-101010101011','RotaA42 Bir',true);

-- çocuk1: sınıf-1 (teacher'ın KENDİ sınıfı), routeA42'e atanmış.
-- çocuk2: sınıf-2 (teacher'ın SINIF-DIŞI — asimetri kanıtının öznesi),
--   routeA42'e atanmış.
-- çocuk3: sınıf-1, routeA42'e atanmış ama SİLİK (deleted_at dolu) — hiçbir
--   rolün sayımına GİRMEMELİ.
-- çocuk4: sınıf-1, routeA42'e atanmış ama status='left' (AYRILMIŞ) — migration
--   filtresinin (`status in ('active','on_leave')`) GERÇEK testi (fix turu 1).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, service_route_id, deleted_at) values
  ('42401000-0000-0000-0000-000000000001','42101010-1010-1010-1010-101010101011','42201000-0000-0000-0000-000000000001','Cocuk42','Bir','2023-01-01','42801000-0000-0000-0000-000000000001',null),
  ('42401000-0000-0000-0000-000000000002','42101010-1010-1010-1010-101010101011','42201000-0000-0000-0000-000000000002','Cocuk42','Iki','2023-02-02','42801000-0000-0000-0000-000000000001',null),
  ('42401000-0000-0000-0000-000000000003','42101010-1010-1010-1010-101010101011','42201000-0000-0000-0000-000000000001','Cocuk42','Uc','2023-03-03','42801000-0000-0000-0000-000000000001',now());
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, service_route_id, status) values
  ('42401000-0000-0000-0000-000000000004','42101010-1010-1010-1010-101010101011','42201000-0000-0000-0000-000000000001','Cocuk42','Dort','2023-04-04','42801000-0000-0000-0000-000000000001','left');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: fonksiyon var. G21 Devir kapanışı A — imza `(uuid)` →
-- `(uuid, uuid default null)` değişti (20260813160000_g21_rota_sayim_
-- kampus.sql, drop+create — p_location eklendi); bu assert'in beklenen
-- argüman dizisi YENİ imzayla GÜNCELLENDİ (yoksa signature uyuşmazlığından
-- FALSE dönerdi — bu, yeni asssert EKLEMEK değil, ADIM 2'nin doğrudan
-- SONUCU olan zorunlu bir düzeltme).
-- ════════════════════════════════════════════════════════════════════
select has_function('public', 'get_org_route_child_counts', array['uuid','uuid'],
  'get_org_route_child_counts fonksiyonu var (YENİ imza: p_org, p_location)');                           -- 1

-- ════════════════════════════════════════════════════════════════════
-- (2) owner → rota sayımı 2 (çocuk1+çocuk2; çocuk3 SİLİK, çocuk4 status='left'
-- HARİÇ — çocuk4 filtrelenmeseydi sayı 3'e çıkardı, migration'ın
-- `status in ('active','on_leave')` koşulunun GERÇEK kanıtı, fix turu 1).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa42-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select route_id, cocuk_sayisi from public.get_org_route_child_counts('42101010-1010-1010-1010-101010101011') order by route_id$$,
  $$values ('42801000-0000-0000-0000-000000000001'::uuid, 2)$$,
  'RPC get_org_route_child_counts: owner rota sayımı 2 (silik çocuk3 + status=left çocuk4 hariç)');       -- 2
reset role;

-- (3), (4) Y5-4b: öğretmen ve veli rol kapısı iddiaları rol dışı üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (5) org-korelasyon: owner B42, org-A42'yi KENDİ kimliğiyle hedefler →
-- yetkisiz (current_role(org-A42) owner-B42 için NULL/'' döner).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd42-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_org_route_child_counts('42101010-1010-1010-1010-101010101011')$$,
  'P0001', 'yetkisiz',
  'RPC get_org_route_child_counts: owner B42, org-A42''yi KENDİ hesabıyla sorgulayamaz (çapraz-kiracı izolasyon)');  -- 5

-- ════════════════════════════════════════════════════════════════════
-- (6) org B42 KENDİ org'unda boş küme (rota YOK — sayım DOĞRU şekilde boş,
-- hata değil).
-- ════════════════════════════════════════════════════════════════════
select is_empty(
  $$select route_id from public.get_org_route_child_counts('42101010-1010-1010-1010-101010101012')$$,
  'RPC get_org_route_child_counts: owner B42 KENDİ org''unda boş küme döner (rota yok)');                 -- 6
reset role;

-- ════════════════════════════════════════════════════════════════════
-- G21 Devir kapanışı A — opsiyonel `p_location` kampüs süzgeci
-- (20260813160000_g21_rota_sayim_kampus.sql). Org C42: owner + İKİ lokasyon
-- (L1/L2), TEK rota (rotaC42), L1/L2'ye AYRI AYRI atanmış iki çocuk — sayım
-- ÇOCUK bazlı (`children.location_id`) süzülür, rotanın KENDİ location_id'si
-- DEĞİL (migration başlık yorumu AYNEN).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','ffffff42-0000-0000-0000-000000000001','authenticated','authenticated','owner-c42@test.local', now());

insert into organizations (id, name, slug) values
  ('42101010-1010-1010-1010-101010101013','Okul C42','okul-c42-test');

-- S1 (20260812100000) her yeni org'a otomatik "Merkez" açıyor; bu bloğun
-- sayım assert'leri KESİN iki-lokasyon kurgusuna dayandığından
-- (46_lokasyon_izolasyon.sql'in AYNI ilkesi) silinip kendi L1/L2'si kuruluyor.
delete from locations where organization_id = '42101010-1010-1010-1010-101010101013';

insert into locations (id, organization_id, name) values
  ('42201010-0000-0000-0000-000000000001','42101010-1010-1010-1010-101010101013','Kampus 1 C42'),
  ('42201010-0000-0000-0000-000000000002','42101010-1010-1010-1010-101010101013','Kampus 2 C42');

insert into organization_members (organization_id, user_id, role, status) values
  ('42101010-1010-1010-1010-101010101013','ffffff42-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year, location_id) values
  ('42301010-0000-0000-0000-000000000001','42101010-1010-1010-1010-101010101013','SinifC42','2026-2027','42201010-0000-0000-0000-000000000001');

insert into service_routes (id, organization_id, name, active, location_id) values
  ('42801000-0000-0000-0000-000000000002','42101010-1010-1010-1010-101010101013','RotaC42',true,'42201010-0000-0000-0000-000000000001');

-- location_id AÇIKÇA verilir (S2 fill trigger'ına GÜVENİLMEZ — 54_drivers.sql
-- İLE AYNI gerekçe, org C42 iki aktif lokasyonlu).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, service_route_id, location_id) values
  ('42401000-0000-0000-0000-000000000005','42101010-1010-1010-1010-101010101013','42301010-0000-0000-0000-000000000001','CocukC42','L1','2023-01-01','42801000-0000-0000-0000-000000000002','42201010-0000-0000-0000-000000000001'),
  ('42401000-0000-0000-0000-000000000006','42101010-1010-1010-1010-101010101013','42301010-0000-0000-0000-000000000001','CocukC42','L2','2023-02-02','42801000-0000-0000-0000-000000000002','42201010-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff42-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- (a) p_location verilmeden — mevcut davranış AYNEN (iki kampüsün çocukları
-- BİRLİKTE sayılır, regresyon kanıtı: opsiyonel 2. parametre atlanınca eski
-- tek-parametreli çağrıyla AYNI sonuç).
select results_eq(
  $$select route_id, cocuk_sayisi from public.get_org_route_child_counts('42101010-1010-1010-1010-101010101013') order by route_id$$,
  $$values ('42801000-0000-0000-0000-000000000002'::uuid, 2)$$,
  'get_org_route_child_counts: p_location verilmeden İKİ kampüsün çocukları BİRLİKTE sayılır (mevcut davranış AYNEN)');               -- 7

-- (b) p_location=L1 → yalnız L1 çocuğu sayılır.
select results_eq(
  $$select route_id, cocuk_sayisi from public.get_org_route_child_counts('42101010-1010-1010-1010-101010101013', '42201010-0000-0000-0000-000000000001') order by route_id$$,
  $$values ('42801000-0000-0000-0000-000000000002'::uuid, 1)$$,
  'get_org_route_child_counts: p_location=L1 verilince YALNIZ L1 kampüsünün çocuğu sayılır');                                        -- 8

-- (c) erişilemeyen (var olmayan/org-dışı) kampüs → yetkisiz.
select throws_ok(
  $$select public.get_org_route_child_counts('42101010-1010-1010-1010-101010101013', '99999999-0000-0000-0000-000000000001')$$,
  'P0001', 'yetkisiz',
  'get_org_route_child_counts: erişilemeyen kampüs istenirse yetkisiz döner');                                                       -- 9
reset role;

select * from finish();
rollback;
