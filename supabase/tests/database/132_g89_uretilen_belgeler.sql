-- G89 Dalga C — 132_g89_uretilen_belgeler.sql. Spec K6-K10, K12, K13; plan
-- Dalga C (Sonnet-B) B7. Kalıp: 131_g89_aidat_kalemler.sql (fikstür + pg_temp
-- JWT yardımcısı), 73_g26_haklar.sql:76-166 (purge_departed_children çağrı
-- kalıbı — `set local role service_role`), 83_g30_dekont.sql (üç kapı
-- throws_ok kalıbı). `has_index` KULLANILMAZ — `pg_indexes` taraması (bu kalıbın
-- eski emsali 90_g38_destek_oturumu.sql silindi (Y3-2a)). Kaynak migration:
-- 20260924160000_g89_uretilen_belgeler.sql. UUID öneki '132'.
--
-- Kapsam: generated_documents yapı+CHECK+RLS+ACL+yazma-reddi ·
-- görünürlük (kurucu / org izolasyonu; öğretmen / veli / muhasebe satırları
-- Y5-4b'de kalktı) · get_receipt_data üç kapı + gecersiz_girdi + kalan + örtük
-- kalem · purge_departed_children documents dalı · get_receipt_data ACL ·
-- document.generated denetim satırı (EF yazma yolu + okul içi görünürlük).
begin;
create extension if not exists pgtap with schema extensions;
select plan(32); -- Y5-4b: 40→32 — B2–B6, B8, B10, C2 (muhasebe / öğretmen / veli) iddiaları ile dört rol dışı üyelik kalktı; F2'nin öğretmen yarısı düştü · Y5-3: 40→40 — muhasebe (B2) ve öğretmen (B4) olumluları olumsuza çevrildi · Y5-2: 42→40 — generated_documents veli politikası düştü; B7 ve B9 olumluları kalktı · Y2-2: 46→44 — C3 (abonelik_yok) ve C4 (ozellik_yok) iddiaları kalktı (abonelik ve özellik kapıları söküldü) · Y3-2a: 44→43 — yazma bekçisi tetikleyici varlık iddiası (#4) çıktı · Y3-4a: 43→42 — mfa_aal2_kapisi varlık iddiası (#3) düştü

reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- Fikstür — dört org: A (çok rollü), B (çapraz-kiracı hedefi),
-- C (eski ozellik_yok hedefi), D (eski abonelik_yok hedefi).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaa1320-0000-0000-0000-000000000001','authenticated','authenticated','owner-a132@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffff1320-0000-0000-0000-000000000001','authenticated','authenticated','owner-b132@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ccca1320-0000-0000-0000-000000000001','authenticated','authenticated','owner-c132@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ddda1320-0000-0000-0000-000000000001','authenticated','authenticated','owner-d132@test.local', now());

insert into organizations (id, name, slug) values
  ('13200000-0000-0000-0000-000000000001','Okul A132','okul-a132-test'),
  ('13200000-0000-0000-0000-000000000002','Okul B132','okul-b132-test'),
  ('13200000-0000-0000-0000-000000000003','Okul C132','okul-c132-test'),
  ('13200000-0000-0000-0000-000000000004','Okul D132','okul-d132-test');

insert into organization_members (organization_id, user_id, role) values
  ('13200000-0000-0000-0000-000000000001','aaaa1320-0000-0000-0000-000000000001','owner'),
  ('13200000-0000-0000-0000-000000000002','ffff1320-0000-0000-0000-000000000001','owner'),
  ('13200000-0000-0000-0000-000000000003','ccca1320-0000-0000-0000-000000000001','owner'),
  ('13200000-0000-0000-0000-000000000004','ddda1320-0000-0000-0000-000000000001','owner');

-- Tek kampüslü dört okul — location_id her yerde trigger'dan (org_default_location).

insert into classes (id, organization_id, name, academic_year) values
  ('13202000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','Papatya132', public.aktif_egitim_yili()),
  ('13202000-0000-0000-0000-000000000002','13200000-0000-0000-0000-000000000001','Menekse132', public.aktif_egitim_yili());


insert into children (id, organization_id, class_id, first_name, last_name, birth_date, deleted_at) values
  ('13203000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','13202000-0000-0000-0000-000000000001','Bir','TestCocuk132','2022-01-01', null),
  ('13203000-0000-0000-0000-000000000002','13200000-0000-0000-0000-000000000001','13202000-0000-0000-0000-000000000002','Iki','TestCocuk132','2022-01-02', null),
  -- child3 — YALNIZ Bölüm D'nin (imha) hedefi; süresi DOLMUŞ (deleted_at 1 yıl
  -- önce, retention_policies 1 ay — 73_g26_haklar.sql:78-86 kalıbı AYNEN).
  ('13203000-0000-0000-0000-000000000003','13200000-0000-0000-0000-000000000001',null,'Uc','TestCocuk132','2022-01-03', now() - interval '1 year');

insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('13203000-0000-0000-0000-000000000101','13200000-0000-0000-0000-000000000002','OrgB','TestCocuk132','2022-01-01');

insert into retention_policies (organization_id, data_category, retention_months) values
  ('13200000-0000-0000-0000-000000000001','ayrilan_cocuk', 1);

insert into guardians (id, organization_id, full_name, phone) values
  ('13204000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','Veli1 A132','+905000013201'),
  ('13204000-0000-0000-0000-000000000002','13200000-0000-0000-0000-000000000001','Veli2 A132','+905000013202');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','13204000-0000-0000-0000-000000000001','anne', true, true),
  ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000002','13204000-0000-0000-0000-000000000002','anne', true, true);

insert into fee_plans (id, organization_id, name, amount, period, academic_year, is_active) values
  ('13205000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','Aylik Aidat132', 5000.00,'monthly', public.aktif_egitim_yili(), true);

insert into invoices (id, organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('13206000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001',
     '13205000-0000-0000-0000-000000000001', current_date, 5000.00, 'partial'),
  ('13206000-0000-0000-0000-000000000101','13200000-0000-0000-0000-000000000002','13203000-0000-0000-0000-000000000101',
     null, current_date, 1000.00, 'pending');

-- payment1 — invoice1'in TEK KISMİ tahsilatı (K9 'kalan' testi: 5000-2000=
-- 3000 — invoice1'e İKİNCİ bir ödeme EKLENMEZ, aksi halde bu sabit bozulur).
-- paymentB (org B) — hem C6'nın "org dışı payment_id" testi HEM Bölüm A'nın
-- "form payment_id'li" CHECK testi için YENİDEN kullanılır (CHECK kısıtı org
-- eşleşmesine bakmaz, yalnız payment_id'nin var/yok olduğuna — payment1
-- ZATEN gd4'ün payment_id'si, aynı id'yi ikinci kez kullanmak 23505'e
-- çarpardı; paymentB henüz generated_documents'ta hiç kullanılmadığından
-- CHECK'i (23514) UNIQUE'e (23505) karıştırmadan izole eder).
insert into payments (id, organization_id, invoice_id, amount, paid_at, method, received_by) values
  ('13207000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','13206000-0000-0000-0000-000000000001',
     2000.00, current_date, 'cash', 'aaaa1320-0000-0000-0000-000000000001'),
  ('13207000-0000-0000-0000-000000000101','13200000-0000-0000-0000-000000000002','13206000-0000-0000-0000-000000000101',
     500.00, current_date, 'cash', 'ffff1320-0000-0000-0000-000000000001');

create function pg_temp.g132_jwt(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

-- ════════════════════════════════════════════════════════════════════
-- Gerçek fikstür satırları (postgres/superuser — RLS bypass) — dört tür,
-- Bir (child1) için TÜMÜ; Iki (child2) için yalnız bir form; Org B için bir
-- form. C3 (child3) Bölüm D'de ayrı eklenir. BİLEREK Section A'dan (CHECK/
-- UNIQUE testleri) ÖNCE eklenir — item 9'un UNIQUE ihlali testi gd4'ün
-- (payment_id=payment1) varlığına dayanır.
-- ════════════════════════════════════════════════════════════════════
insert into generated_documents (id, organization_id, child_id, tur, payment_id, file_path, surum, byte_size, created_by) values
  ('13208000-0000-0000-0000-000000000001','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001',
    'acil-durum-formu', null, 'org132/children/bir/uretilen/acil-durum-formu/1.pdf', 'v1', 1200, 'aaaa1320-0000-0000-0000-000000000001'),
  ('13208000-0000-0000-0000-000000000002','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001',
    'ogrenci-bilgi-formu', null, 'org132/children/bir/uretilen/ogrenci-bilgi-formu/2.pdf', 'v1', 1300, 'aaaa1320-0000-0000-0000-000000000001'),
  ('13208000-0000-0000-0000-000000000003','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001',
    'veli-sozlesmesi', null, 'org132/children/bir/uretilen/veli-sozlesmesi/3.pdf', 'v1', 1400, 'aaaa1320-0000-0000-0000-000000000001'),
  ('13208000-0000-0000-0000-000000000004','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001',
    'tahsilat-makbuzu', '13207000-0000-0000-0000-000000000001', 'org132/children/bir/uretilen/tahsilat-makbuzu/4.pdf', 'v1', 1500, 'aaaa1320-0000-0000-0000-000000000001'),
  ('13208000-0000-0000-0000-000000000005','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000002',
    'acil-durum-formu', null, 'org132/children/iki/uretilen/acil-durum-formu/5.pdf', 'v1', 1100, 'aaaa1320-0000-0000-0000-000000000001'),
  ('13208000-0000-0000-0000-000000000101','13200000-0000-0000-0000-000000000002','13203000-0000-0000-0000-000000000101',
    'acil-durum-formu', null, 'org132/children/orgb/uretilen/acil-durum-formu/101.pdf', 'v1', 1000, 'ffff1320-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- A — Yapı: tablo/CHECK/unique/RLS/index/ACL/yazma-reddi.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','generated_documents','generated_documents var'); -- 1
select is((select relrowsecurity from pg_class where oid='public.generated_documents'::regclass), true,
  'generated_documents RLS acik'); -- 2
-- (3) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.
select ok(
  exists (select 1 from pg_indexes where schemaname='public' and tablename='generated_documents'
          and indexdef ilike '%organization_id%' and indexdef ilike '%child_id%' and indexdef ilike '%created_at%'),
  '(organization_id, child_id, created_at desc) indeksi VAR'); -- 5

select throws_ok(
  $$insert into generated_documents (organization_id, child_id, tur, file_path, surum, byte_size)
    values ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','baska','x','v1',100)$$,
  '23514', null, 'CHECK: bilinmeyen tur reddedilir'); -- 6
select throws_ok(
  $$insert into generated_documents (organization_id, child_id, tur, file_path, surum, byte_size)
    values ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','tahsilat-makbuzu','x','v1',100)$$,
  '23514', null, 'CHECK: makbuz payment_id SIZ reddedilir'); -- 7
select throws_ok(
  format($$insert into generated_documents (organization_id, child_id, tur, payment_id, file_path, surum, byte_size)
    values ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','acil-durum-formu',%L,'x','v1',100)$$,
    '13207000-0000-0000-0000-000000000101'),
  '23514', null, 'CHECK: form payment_id LI reddedilir (paymentB odunc alindi, org eslesmesi CHECK''e girmez)'); -- 8
select throws_ok(
  format($$insert into generated_documents (organization_id, child_id, tur, payment_id, file_path, surum, byte_size)
    values ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','tahsilat-makbuzu',%L,'y','v1',100)$$,
    '13207000-0000-0000-0000-000000000001'),
  '23505', null, 'UNIQUE: ayni payment_id ikinci kez reddedilir (gd4 fikstüründen SONRA calisir)'); -- 9

select ok(not has_table_privilege('anon', 'public.generated_documents', 'SELECT'),
  'anon: SELECT YOK'); -- 10
select ok(has_table_privilege('authenticated', 'public.generated_documents', 'SELECT'),
  'authenticated: SELECT VAR (RLS daraltir)'); -- 11

-- ⚠ Üç yazma reddi de (INSERT/UPDATE/DELETE) `set local role authenticated`
-- ALTINDA çalışır — role switch OLMADAN bu blok postgres/superuser olarak
-- koşar ve grant kontrolünü ATLAR (fikstürü kirleten sessiz bir INSERT'e
-- yol açardı). JWT şart DEĞİL (izin reddi auth.uid()'den ÖNCE, tablo-
-- seviyesi grant kontrolünde patlar) ama tutarlılık için AYNI JWT set edilir.
set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
select throws_ok(
  $$insert into generated_documents (organization_id, child_id, tur, file_path, surum, byte_size)
    values ('13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000001','acil-durum-formu','x','v1',100)$$,
  '42501', null, 'authenticated: DOGRUDAN INSERT reddedilir (yazma yalniz service_role)'); -- 12
select throws_ok(
  $$update generated_documents set surum='v2' where id = gen_random_uuid()$$,
  '42501', null, 'authenticated: DOGRUDAN UPDATE reddedilir'); -- 13
select throws_ok(
  $$delete from generated_documents where id = gen_random_uuid()$$,
  '42501', null, 'authenticated: DOGRUDAN DELETE reddedilir'); -- 14
reset role;

-- ════════════════════════════════════════════════════════════════════
-- B — Görünürlük matrisi (üç SELECT policy) + org izolasyonu.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
select is((select count(distinct tur)::int from generated_documents), 4,
  'B1 (POZITIF): kurucu 4 turu de gorur'); -- 15
reset role;

-- B2–B3 (muhasebe), B4–B6 (öğretmen), B8 ve B10 (veli) Y5-4b'de rol dışı
-- üyeliklerle birlikte kalktı; B7 ve B9 Y5-2'de kalkmıştı (numaralar boş kalır).

set local role authenticated;
select pg_temp.g132_jwt('ffff1320-0000-0000-0000-000000000001');
select is((select count(*)::int from generated_documents), 1,
  'B11: org-B kurucusu YALNIZ kendi org belgesini gorur'); -- 25
select is((select count(*)::int from generated_documents where organization_id = '13200000-0000-0000-0000-000000000001'), 0,
  'B12 (NEGATIF, org izolasyonu): org-B kurucusu org-A belgesini GOREMEZ'); -- 26
reset role;

-- ════════════════════════════════════════════════════════════════════
-- C — get_receipt_data: dört kapı + gecersiz_girdi ayrıştırma + kalan +
--     kalemsiz orgtuk kalem.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.get_receipt_data('{}'::jsonb)$$,
  'P0001','gecersiz_girdi','C1: organization_id eksik -> gecersiz_girdi'); -- 27
reset role;

-- C2 (28) "ogretmen -> yetkisiz": Y5-4b'de teacher üyeliğiyle birlikte kalktı (numara boş kalır).

-- C3 (org-D abonelik YOK -> abonelik_yok) ve C4 (org-C starter -> ozellik_yok) Y2-2'de kalktı:
-- abonelik ve özellik kapıları söküldü; numaralar yeniden yazılmaz. Org C / D fikstürleri Y2-4'e kadar yerinde durur.

set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
select throws_ok(
  $$select public.get_receipt_data(jsonb_build_object('organization_id','13200000-0000-0000-0000-000000000001'))$$,
  'P0001','gecersiz_girdi','C5: uc kapi gecildi, payment_id eksik -> gecersiz_girdi'); -- 31
select throws_ok(
  format($$select public.get_receipt_data(jsonb_build_object(
      'organization_id','13200000-0000-0000-0000-000000000001','payment_id',%L))$$,
    '13207000-0000-0000-0000-000000000101'),
  'P0001','gecersiz_girdi','C6: org disi payment_id (org-B''nin odemesi) -> gecersiz_girdi'); -- 32
reset role;

set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
create temp table g132_receipt1 as
select public.get_receipt_data(jsonb_build_object(
  'organization_id','13200000-0000-0000-0000-000000000001',
  'payment_id','13207000-0000-0000-0000-000000000001')) as r;
reset role;

select is(jsonb_typeof((select r from g132_receipt1)), 'object', 'C7: OK donus jsonb object'); -- 33
select ok(
  (select r ? 'okul' and r ? 'cocuk' and r ? 'fatura' and r ? 'odeme' and r ? 'kalan' from g132_receipt1),
  'C8: OK donus anahtar seti (okul/cocuk/fatura/odeme/kalan) tam'); -- 34
select is(((select r from g132_receipt1)->>'kalan')::numeric, 3000.00,
  'C9: kalan = 5000 - 2000 = 3000.00'); -- 35
select is(jsonb_array_length((select r from g132_receipt1)->'fatura'->'kalemler'), 1,
  'C10: kalemsiz faturada ORTUK tek kalem (uzunluk 1)'); -- 36
select is((select r from g132_receipt1)->'fatura'->'kalemler'->0->>'tur', 'aidat',
  'C11: ortuk kalemin turu aidat'); -- 37

-- ════════════════════════════════════════════════════════════════════
-- D — imha: purge_departed_children() documents dalı.
-- ════════════════════════════════════════════════════════════════════
insert into generated_documents (id, organization_id, child_id, tur, file_path, surum, byte_size, created_by) values
  ('13208000-0000-0000-0000-000000000201','13200000-0000-0000-0000-000000000001','13203000-0000-0000-0000-000000000003',
    'acil-durum-formu', 'org132/children/uc/uretilen/acil-durum-formu/201.pdf', 'v1', 900, 'aaaa1320-0000-0000-0000-000000000001');

select is((select count(*)::int from children where id = '13203000-0000-0000-0000-000000000003'), 1,
  'D0 (sigorta): purge ONCESI Uc (child3) var'); -- 38

set local role service_role;
select is(public.purge_departed_children(), 1, 'D1: sure DOLMUS Uc (child3) imha edilir -> donus 1'); -- 39
reset role;

select is((select count(*)::int from children where id = '13203000-0000-0000-0000-000000000003'), 0,
  'D2: Uc (child3) satiri GITTI'); -- 40
select is((select count(*)::int from generated_documents where child_id = '13203000-0000-0000-0000-000000000003'), 0,
  'D3: generated_documents (Uc''un belgesi) cascade ile GITTI'); -- 41
select is(
  (select count(*)::int from purge_queue where bucket = 'documents'
     and object_path = 'org132/children/uc/uretilen/acil-durum-formu/201.pdf'),
  1, 'D4: purge_queue''da documents + AYNI file_path satiri VAR'); -- 42

-- ════════════════════════════════════════════════════════════════════
-- E — ACL: get_receipt_data authenticated VAR, anon YOK.
-- ════════════════════════════════════════════════════════════════════
select is(has_function_privilege('authenticated','public.get_receipt_data(jsonb)','execute'), true,
  'E1: authenticated get_receipt_data CAGIRABILIR'); -- 43
select is(has_function_privilege('anon','public.get_receipt_data(jsonb)','execute'), false,
  'E2: anon get_receipt_data CAGIRAMAZ'); -- 44

-- ════════════════════════════════════════════════════════════════════
-- F — document.generated denetim satırı (audit_log). Y3-1: ürün sahibi paneli söküldü; eski
-- izin listesi kardinalite ve üyelik iddiaları (F1/F2) aynı sayıda audit_log iddiasına
-- çevrildi (o koşuda plan sayısı değişmedi). Satırı document-pdf Edge Function'ı service_role istemcisiyle
-- yazar (SQL işlevi değil); F1 o yazma yolunu, F2 okul içi görünürlüğü sınar.
-- ════════════════════════════════════════════════════════════════════
set local role service_role;
select lives_ok(
  $$insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values ('13200000-0000-0000-0000-000000000001','aaaa1320-0000-0000-0000-000000000001',
            'document.generated','child','13203000-0000-0000-0000-000000000001',
            jsonb_build_object('tur','acil-durum-formu','byte_size',900))$$,
  'F1: document.generated audit satiri EF yazma yoluyla (service_role) eklenir'); -- 45
reset role;

set local role authenticated;
select pg_temp.g132_jwt('aaaa1320-0000-0000-0000-000000000001');
create temp table g132_audit_owner as
select count(*)::int as n from audit_log
 where action = 'document.generated' and organization_id = '13200000-0000-0000-0000-000000000001';
reset role;

-- Y5-4b: F2'nin öğretmen yarısı (ogretmen goremez = 0) teacher üyeliğiyle birlikte kalktı;
-- kurucu yarısı durur.
select ok(
  (select n from g132_audit_owner) = 1,
  'F2: okul sahibi document.generated satirini audit_log_select ile gorur (1)'); -- 46

select * from finish();
rollback;
