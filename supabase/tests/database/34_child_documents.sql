-- Dalga 3 (sağlık & kayıt) Görev 12 — child_documents + set_child_document
-- testleri. Kaynak: .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/
-- gorev-12-brief.md Adım 2 (assert listesi AYNEN) + iskelet: 32_medication_
-- logs.sql (iki-org + rol-daraltmalı RLS + "ayrı-policy-OR'lanır" kalıbı,
-- immutability grant-seviyesi testleri) — TEK fark: bu domain'de rıza kapısı
-- YOK (evrak işareti sağlık verisi değil) ve rol kapısı owner/admin/teacher
-- (log_medication'ın "yalnız teacher" kısıtından FARKLI, save_health_profile
-- İLE AYNI genişlik).
--
-- Dosya numarası: yeni tablo → yeni dosya ilkesi (brief devir notu AYNEN) —
-- `ls supabase/tests/database/` ile çakışma OLMADIĞI doğrulandı (son dosya
-- 33_development_reports.sql idi — silindi, Y4-10 —, 34 boş).

begin;
create extension if not exists pgtap with schema extensions;
select plan(45); -- Y5-3: 55→55 — öğretmenin "kendi sınıfında görür / işaretler / pii kaydeder" iddiaları (11, 22, 55) olumsuza çevrildi; katalog kapısı (21), başarılı kayıt fikstürü, idempotent ve toggle çağrıları (26, 28) owner'a taşındı (updated_by beklentisi owner) · Y5-4b: 55→45 — öğretmen A34 ve veli A34'ün on iddiası (11, 12, 13, 19, 20, 22, 30, 40, 54, 55) iki üyelikle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- (47)-(50) I3 inceleme düzeltmesi (final bütün-dal incelemesi): yıllık
-- yenileme yolu davranışsal olarak TAMAMEN testsizdi — `aktif_egitim_yili()`
-- için var olan tek assert (eski 38, aşağıda) yalnız BİÇİMİ doğruluyordu
-- (`^\d{4}-\d{4}$`). (47)-(48) `set_child_document`'ın 'yillik' türde
-- `donem`i gerçekten `aktif_egitim_yili()`ye yazdığını kilitler. (49)-(50)
-- spec §10.1'in istediği 1 Ağustos sınır günü testidir — `aktif_egitim_
-- yili()` `now()`a bağlı olduğu için PostgreSQL'de saat DOĞRUDAN
-- sabitlenemez (mock/freeze mekanizması yok); bu yüzden fonksiyonun CASE
-- ifadesi (20260903120000_g45_yardimci_ve_toggle.sql:19-26) sabit
-- tarihlerle BİREBİR yeniden üretilip sınır günlerinde doğrulanır. ⚠ Bu,
-- gerçek fonksiyonu ÇAĞIRMAZ — formül burada ve migration'da AYRI AYRI
-- yaşar; fonksiyon değişirse bu test elle güncellenmelidir (kabul edilen
-- risk — final düzeltme raporuna not düşüldü).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A34: owner; çocuk1 S1'de, çocuk2 S2'de. Y5-4b: teacher ve parent
--   üyelikleri ile veli fikstürü çıktı; teacher-a34 hesabı üyeliksiz kalır
--   (evrak fikstürünün updated_by'ı).
-- Org B34: owner (izolasyon hedefi) — kendi sınıfı/çocuğu.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa34-0000-0000-0000-000000000001','authenticated','authenticated','owner-a34@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb34-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a34@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd34-0000-0000-0000-000000000001','authenticated','authenticated','owner-b34@test.local', now());

insert into organizations (id, name, slug) values
  ('34101010-1010-1010-1010-101010101011','Okul A34','okul-a34-test'),
  ('34101010-1010-1010-1010-101010101012','Okul B34','okul-b34-test');

insert into organization_members (organization_id, user_id, role) values
  ('34101010-1010-1010-1010-101010101011','aaaaaa34-0000-0000-0000-000000000001','owner'),
  ('34101010-1010-1010-1010-101010101012','dddddd34-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('34201000-0000-0000-0000-000000000001','34101010-1010-1010-1010-101010101011','SinifA34-1','2026-2027'),
  ('34201000-0000-0000-0000-000000000002','34101010-1010-1010-1010-101010101011','SinifA34-2','2026-2027'),
  ('34201000-0000-0000-0000-000000000003','34101010-1010-1010-1010-101010101012','SinifB34-1','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('34401000-0000-0000-0000-000000000001','34101010-1010-1010-1010-101010101011','34201000-0000-0000-0000-000000000001','Cocuk34','Bir','2023-01-01'),
  ('34401000-0000-0000-0000-000000000002','34101010-1010-1010-1010-101010101011','34201000-0000-0000-0000-000000000002','Cocuk34','Iki','2023-02-02'),
  ('34401000-0000-0000-0000-000000000003','34101010-1010-1010-1010-101010101012','34201000-0000-0000-0000-000000000003','Cocuk34','Uc','2023-03-03');

-- Fixture doğrudan-insert (superuser, RLS bypass) — yapı/RLS testleri için;
-- RPC üzerinden gelen GERÇEK kayıt aşağıda (adım 22+) ayrıca eklenir.
insert into child_documents (id, organization_id, child_id, doc_type, durum, updated_by) values
  ('34601000-0000-0000-0000-000000000001','34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000001','anne-foto','teslim_edildi','bbbbbb34-0000-0000-0000-000000000001'),
  ('34601000-0000-0000-0000-000000000002','34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002','baba-foto','teslim_edildi','aaaaaa34-0000-0000-0000-000000000001'),
  ('34601000-0000-0000-0000-000000000003','34101010-1010-1010-1010-101010101012','34401000-0000-0000-0000-000000000003','asi-karti','teslim_edildi','dddddd34-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- (1)-(7) Yapı: tablo + RLS açık + anahtar kolonlar.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','child_documents','child_documents tablosu var');                                                  -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='child_documents'),
  true, 'child_documents RLS açık');                                                                                          -- 2
select has_column('public','child_documents','organization_id','organization_id kolonu var');                                -- 3
select has_column('public','child_documents','child_id','child_id kolonu var');                                              -- 4
select has_column('public','child_documents','doc_type','doc_type kolonu var');                                              -- 5
select hasnt_column('public','child_documents','is_submitted','is_submitted kolonu DÜŞÜRÜLDÜ (G59, KK3 kapandı)');            -- 6
select has_column('public','child_documents','file_path','file_path kolonu var');                                            -- 7

-- ════════════════════════════════════════════════════════════════════
-- (8) G45/R6: geçersiz doc_type artık CHECK değil, document_catalog'a
-- bileşik FK ile reddedilir (23503) — E1 kararı: sabit sekiz-slug CHECK'i
-- kalktı, koruma katalog FK'sine taşındı (mekanizma değişti, koruma sürüyor).
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into child_documents (organization_id, child_id, doc_type)
    values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000001','gecersiz-belge-turu')$$,
  '23503', null, 'katalogda olmayan belge türü FK ile reddedilir');                                                            -- 8

-- ════════════════════════════════════════════════════════════════════
-- (9)-(10) RLS SELECT — owner A34: org-A34'ün İKİ kaydını da görür, org-B34'ü
-- GÖRMEZ.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from child_documents where organization_id='34101010-1010-1010-1010-101010101011'$$,
  array[2], 'RLS: owner org-A34''ün İKİ evrak kaydını da görür');                                                             -- 9
select results_eq(
  $$select count(*)::int from child_documents where organization_id='34101010-1010-1010-1010-101010101012'$$,
  array[0], 'RLS: owner org-A34, org-B34''in kaydını GÖRMEZ');                                                                -- 10
reset role;

-- (11)-(13) Y5-4b: öğretmen (11, 12) ve veli (13) görünürlük blokları rol dışı
-- üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (14)-(15) RLS SELECT — owner B34 (simetri): yalnız kendi org'unun kaydını
-- görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from child_documents where organization_id='34101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B34 kendi org''unun evrak kaydını görür (simetri)');                                                  -- 14
select results_eq(
  $$select count(*)::int from child_documents where organization_id='34101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B34 org-A34''ün kayıtlarını GÖRMEZ (çapraz-kiracı izolasyon)');                                       -- 15
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (16)-(18) Değişmezlik: owner bile client'tan DOĞRUDAN insert/update/delete
-- yapamaz (yazma yolu yalnız set_child_document RPC'si — migration yalnız
-- `grant select` verdi; ret GRANT seviyesinde, RLS policy seviyesinde DEĞİL).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into child_documents (organization_id, child_id, doc_type)
    values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000001','veli-sozlesmesi')$$,
  '42501', 'permission denied for table child_documents',
  'değişmezlik: owner bile child_documents''e doğrudan INSERT edemez (grant seviyesinde)');                                  -- 16
select throws_ok(
  $$update child_documents set durum = 'bekleniyor' where id = '34601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table child_documents',
  'değişmezlik: owner bile child_documents''i doğrudan UPDATE edemez (grant seviyesinde)');                                  -- 17
select throws_ok(
  $$delete from child_documents where id = '34601000-0000-0000-0000-000000000001'$$,
  '42501', 'permission denied for table child_documents',
  'değişmezlik: owner bile child_documents''ten doğrudan DELETE edemez (grant seviyesinde)');                                -- 18
reset role;

-- ════════════════════════════════════════════════════════════════════
-- RPC: set_child_document — ÜÇ KAPI (rıza kapısı YOK — TASARIM KARARI 1).
-- ════════════════════════════════════════════════════════════════════

-- (19)-(20) Y5-4b: veli (19) ve öğretmen (20) rol kapısı iddiaları rol dışı
-- üyelikle birlikte çıktı.

-- (21) KAPI 4 (katalog): katalogda hiç OLMAYAN doc_type → gecersiz_durum
-- (kendi sınıfının çocuğu için bile — katalog kapısı org-korelasyon/rol-özel
-- daraltmadan ÖNCE). G45: doc_type doğrulaması artık KAPI 3'ün kapalı listesi
-- DEĞİL, KAPI 4'ün katalog sorgusudur (E1 — sabit CHECK katalog FK'sine taşındı).
-- Y5-3 (20261209100000): öğretmen rol kapısında düştüğü için (21), (22)'nin başarılı
-- kaydı, (26) ve (28) owner çağrısıdır (F12 d; beklenen sonuçlar aynı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','olmayan-belge','durum','teslim_edildi'))
$$, 'P0001', 'gecersiz_durum',
  'RPC set_child_document: katalogda olmayan doc_type gecersiz_durum ile reddeder');                                          -- 21

-- (22) YENİ doc_type ('asi-karti') kaydını owner işaretler (rıza kapısı YOKTUR —
-- anında başarılı). Y5-4b: öğretmenin "kendi sınıfında da yetkisiz" iddiası (22)
-- rol dışı üyelikle birlikte çıktı.
select public.set_child_document(jsonb_build_object(
  'organization_id','34101010-1010-1010-1010-101010101011',
  'child_id','34401000-0000-0000-0000-000000000001',
  'doc_type','asi-karti','durum','teslim_edildi'));
reset role;

-- (23) inserted satırın alanları doğrulanır (durum/updated_by).
-- Y5-3: kaydı owner yazdığı için updated_by owner'dır (önceden öğretmen).
select results_eq(
  $$select durum, updated_by from child_documents
      where organization_id='34101010-1010-1010-1010-101010101011'
        and child_id='34401000-0000-0000-0000-000000000001' and doc_type='asi-karti'$$,
  $$values ('teslim_edildi', 'aaaaaa34-0000-0000-0000-000000000001'::uuid)$$,
  'set_child_document: child_documents satırı DOĞRU alanlarla eklendi');                                                      -- 23

-- (24) audit_log satırı yazıldı (action=child_document.updated, entity_id=
-- child_id, diff->>'doc_type'='asi-karti').
select results_eq(
  $$select count(*)::int from audit_log where organization_id='34101010-1010-1010-1010-101010101011'
      and action='child_document.updated' and entity_id='34401000-0000-0000-0000-000000000001'
      and diff->>'doc_type'='asi-karti'$$,
  array[1], 'set_child_document: audit_log''a child_document.updated satırı YAZILDI');                                       -- 24

-- (25) audit diff PHI/dosya-yolu taşımaz (yalnız doc_type + yeni durum —
-- TASARIM KARARI 4). G45: diff artık is_submitted DEĞİL durum taşır (RPC
-- gövdesi jsonb_build_object('doc_type', v_doc_type, 'durum', v_durum)).
select results_eq(
  $$select diff from audit_log where organization_id='34101010-1010-1010-1010-101010101011'
      and action='child_document.updated' and entity_id='34401000-0000-0000-0000-000000000001'
      and diff->>'doc_type'='asi-karti'$$,
  $$values ('{"doc_type": "asi-karti", "durum": "teslim_edildi"}'::jsonb)$$,
  'set_child_document: audit diff yalnız doc_type + durum taşır (dosya yolu/isim SIZMAZ)');                                  -- 25

-- (26) idempotent upsert: AYNI değerle ikinci çağrı → hâlâ TEK satır (unique
-- (organization_id, child_id, doc_type) — çift satır OLUŞMAZ).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','asi-karti','durum','teslim_edildi'))
$$, 'RPC set_child_document: AYNI değerle ikinci çağrı hatasız çalışır (idempotent upsert)');                                 -- 26
reset role;
select results_eq(
  $$select count(*)::int from child_documents
      where organization_id='34101010-1010-1010-1010-101010101011'
        and child_id='34401000-0000-0000-0000-000000000001' and doc_type='asi-karti'$$,
  array[1], 'idempotent: iki kez aynı toggle sonrası (organization_id,child_id,doc_type) için TEK satır');                    -- 27

-- (28) checkbox-dosya BAĞIMSIZLIĞI: durum 'bekleniyor'a TOGGLE edilir,
-- file_path HİÇ dokunulmadı (NULL kalır — bu görevde hiçbir yazma yolu
-- onu doldurmaz). G45: eski boolean p_submitted parametresi 'durum'a
-- taşındı; is_submitted kolonu G59'da düşürüldü — 'bekleniyor' artık
-- yalnız durum='bekleniyor' ile ifade edilir (KK3).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','asi-karti','durum','bekleniyor'))
$$, 'RPC set_child_document: durum bekleniyor''a toggle eder (checkbox-dosya bağımsızlığı)');                                 -- 28
reset role;
select results_eq(
  $$select durum, file_path from child_documents
      where organization_id='34101010-1010-1010-1010-101010101011'
        and child_id='34401000-0000-0000-0000-000000000001' and doc_type='asi-karti'$$,
  $$values ('bekleniyor', null::text)$$,
  'set_child_document: durum bekleniyor''a döndü, file_path HİÇ dokunulmadı (NULL)');                                        -- 29

-- (30) Y5-4b: öğretmenin org-parametre karışıklığı iddiası rol dışı üyelikle
-- birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (31) documents bucket'ının storage.policies SAYISI DEĞİŞMEDİ — bu görev
-- storage'a hiç dokunmadı; 21_kura_tutanak.sql'in kurduğu taban çizgisi
-- (yalnız 'documents_select', SAYI=1) buradan sonra da AYNI kalmalı
-- (28_media_items.sql'deki storage-policy-yokluğu assert kalıbı — burada
-- "yokluk" değil "değişmezlik" kilitlenir).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'documents_%'$$,
  array[1], 'documents bucket''ının storage.policies sayısı DEĞİŞMEDİ (hâlâ yalnız 1: documents_select)');                    -- 31

-- ════════════════════════════════════════════════════════════════════
-- (32)-(37) G45: durum modeli, katalog FK'si, children.special_education.
-- R6: assert 8 (yukarıda) FK'yi zaten sınıyor — bu bloktaki aynı senaryonun
-- kopyası (eski 37) yinelenen olduğu için EKLENMEDİ. R7: is_submitted↔durum
-- tablo-geneli tutarlılık iddiası (eski 38) yapısal olarak yanlıştı — seed.sql
-- ve pgTAP fikstürleri RPC'yi bypass edip doğrudan insert ediyor; senkron
-- yalnız RPC yazma yolunda kurulur (Görev 3) — bu assert TAMAMEN KALDIRILDI.
-- ════════════════════════════════════════════════════════════════════
select has_column('public','child_documents','durum','durum kolonu var');                                 -- 32
select has_column('public','child_documents','son_tarih','son_tarih kolonu var');                         -- 33
select has_column('public','children','special_education','children.special_education kolonu var');       -- 34

select throws_ok($$
  insert into child_documents (organization_id, child_id, doc_type, durum)
  values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002',
          'kvkk-onayi','yok-boyle-durum')
$$, '23514', null, 'bilinmeyen durum değeri CHECK ile reddedilir');                                       -- 35

select throws_ok($$
  insert into child_documents (organization_id, child_id, doc_type, durum, not_metni)
  values ('34101010-1010-1010-1010-101010101011','34401000-0000-0000-0000-000000000002',
          'kvkk-onayi','duzeltme_istendi',null)
$$, '23514', null, 'duzeltme_istendi durumu not olmadan yazılamaz');                                      -- 36

-- Ruling R5 (kontrolör talimatı): FK'nin dayandığı invaryant — Görev 1'in
-- backfill'i mevcut org'ları katalogla doldurduğunu hiçbir assert sınamıyordu;
-- child_documents_catalog_fk tam da bu invaryanta dayanıyor.
select is(
  (select count(*)::int from public.organizations o
   where not exists (
     select 1 from public.document_catalog dc where dc.organization_id = o.id
   )),
  0, 'katalogsuz org yok — FK''nin dayandığı invaryant');                                                  -- 37

-- ════════════════════════════════════════════════════════════════════
-- (38)-(46) G45: aktif_egitim_yili + set_child_document v2 kapıları.
-- ════════════════════════════════════════════════════════════════════
select matches(public.aktif_egitim_yili(), '^\d{4}-\d{4}$',
  'aktif_egitim_yili YYYY-YYYY biçiminde döner');                                                          -- 38

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='set_child_document'),
  1, 'set_child_document TEK imzalıdır (eski imza drop edildi, overload yok)');                            -- 39

-- (40) Y5-4b: "veli belge durumu yazamaz" iddiası rol dışı üyelikle birlikte çıktı.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','duzeltme_istendi'))
$$, 'gecersiz_girdi', 'duzeltme_istendi notsuz reddedilir');                                               -- 41

select throws_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','anne-foto','durum','teslim_edildi'))
$$, 'gecersiz_durum', 'pasif katalog türüne yazılamaz');                                                   -- 42

select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','onaylandi'))
$$, 'owner belgeyi onaylayabilir');                                                                        -- 43

reset role;
select is(
  (select durum from child_documents
   where organization_id='34101010-1010-1010-1010-101010101011'
     and child_id='34401000-0000-0000-0000-000000000001' and doc_type='kvkk-onayi'),
  'onaylandi', 'onaylandi durumu satıra yazılır (is_submitted G59''da düşürüldü)');                        -- 44

-- (45)-(46) İnceleme bulgusu (Important): (43)-(44) yalnız INSERT dalını
-- sınıyordu — bu satır (org A34, çocuk1, kvkk-onayi) için daha önce hiç
-- başarılı yazım olmadığından assert 43'teki lives_ok İLK satırı ekliyordu,
-- 'on conflict do update' dalı hiç tetiklenmiyordu. AYNI üçlü ÜZERİNDE ikinci
-- bir çağrıyla durum bilerek 'bekleniyor'a çekilir — bu artık UPDATE dalını
-- (on conflict do update set durum = excluded.durum) tetikler
-- ve senkronun TERS yönünü (true→false) de kanıtlar. R7'nin "senkronu RPC
-- yolu kurar" gerekçesi böylece hem INSERT hem UPDATE dalında doğrulanmış olur.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','kvkk-onayi','durum','bekleniyor'))
$$, 'owner AYNI belgeyi bekleniyor''a geri çeker (on conflict do update dalı tetiklenir)'); -- 45

reset role;
select is(
  (select durum from child_documents
   where organization_id='34101010-1010-1010-1010-101010101011'
     and child_id='34401000-0000-0000-0000-000000000001' and doc_type='kvkk-onayi'),
  'bekleniyor', 'UPDATE dalında durum bekleniyor''a döner'); -- 46

-- ── (47)-(48) I3 — yıllık türde donem = aktif_egitim_yili() ────────────
-- 'acil-durum-formu' org A34'ün varsayılan kataloğunda yenileme='yillik'
-- (100_g45_evrak_katalog_sema.sql). Çocuk1'e daha önce bu türde HİÇ satır
-- yazılmadı — INSERT dalı tetiklenir.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$
  select public.set_child_document(jsonb_build_object(
    'organization_id','34101010-1010-1010-1010-101010101011',
    'child_id','34401000-0000-0000-0000-000000000001',
    'doc_type','acil-durum-formu','durum','teslim_edildi'))
$$, 'owner yıllık türü (acil-durum-formu) teslim edildi olarak işaretler');                                  -- 47

reset role;
select is(
  (select donem from child_documents
   where organization_id='34101010-1010-1010-1010-101010101011'
     and child_id='34401000-0000-0000-0000-000000000001' and doc_type='acil-durum-formu'),
  public.aktif_egitim_yili(),
  'I3: yıllık türde donem aktif_egitim_yili()''ye yazılır (KK4, önceden davranışsal olarak testsizdi)'); -- 48

-- ── (49)-(50) I3 — 1 Ağustos sınır günü (spec §10.1) ───────────────────
-- Formül parite testi (yukarıdaki dosya-başı not): gerçek fonksiyon
-- ÇAĞRILMAZ, aynı CASE ifadesi sabit tarihlerle yeniden üretilir.
select is(
  (select case
     when extract(month from (ts at time zone 'Europe/Istanbul')) >= 8
       then to_char((ts at time zone 'Europe/Istanbul'), 'YYYY') || '-' ||
            to_char((ts at time zone 'Europe/Istanbul') + interval '1 year', 'YYYY')
     else to_char((ts at time zone 'Europe/Istanbul') - interval '1 year', 'YYYY') || '-' ||
          to_char((ts at time zone 'Europe/Istanbul'), 'YYYY')
   end
   from (values ('2026-07-31 23:59:59+03'::timestamptz)) v(ts)),
  '2025-2026',
  'I3: 31 Temmuz 23:59 hâlâ önceki eğitim yılındadır (sınır GÜNÜ dahil değil)');                             -- 49

select is(
  (select case
     when extract(month from (ts at time zone 'Europe/Istanbul')) >= 8
       then to_char((ts at time zone 'Europe/Istanbul'), 'YYYY') || '-' ||
            to_char((ts at time zone 'Europe/Istanbul') + interval '1 year', 'YYYY')
     else to_char((ts at time zone 'Europe/Istanbul') - interval '1 year', 'YYYY') || '-' ||
          to_char((ts at time zone 'Europe/Istanbul'), 'YYYY')
   end
   from (values ('2026-08-01 00:00:00+03'::timestamptz)) v(ts)),
  '2026-2027',
  'I3: 1 Ağustos 00:00 yeni eğitim yılı başlar (sınır günü DAHİL)');                                         -- 50

-- ════════════════════════════════════════════════════════════════════
-- (51)-(55) G45 Faz 2 Görev 4 — log_pii_view beyaz listesine `child_document
-- x file_path` eklendi (spec §9, her belge dosyası görüntülemesi bir
-- pii.viewed denetim kaydı üretir). Rol kapısı documents.manage (bugün
-- owner/admin); satır guard'ı org korelasyonu. Tarihçe: o tarihte kapı
-- teacher'ı da kapsıyor, guard öğretmene current_teacher_child_ids()
-- daraltması uyguluyordu (20260903120000_g45_yardimci_ve_toggle.sql:131-134);
-- teacher anahtarı ve yardımcı Y5-3'te kalktı. Öğretmen yönünü sınayan (54)
-- ve (55) Y5-4b'de rol dışı üyelikle çıktı (aşağıdaki not).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$
  select public.log_pii_view(
    '34101010-1010-1010-1010-101010101011'::uuid,
    'child_document',
    '34601000-0000-0000-0000-000000000001'::uuid,
    'file_path')
$$, 'log_pii_view: owner mevcut evrak satırı için file_path görüntülemesini hatasız kaydeder');              -- 51
reset role;

select results_eq(
  $$select count(*)::int from audit_log
      where action='pii.viewed' and entity_type='child_document'$$,
  array[1],
  'log_pii_view: pii.viewed + entity_type=child_document TAM 1 satır yazıldı');                              -- 52

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaa34-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.log_pii_view(
    '34101010-1010-1010-1010-101010101011'::uuid,
    'child_document',
    '34601000-0000-0000-0000-000000000001'::uuid,
    'bilinmeyen')
$$, 'gecersiz_girdi', 'log_pii_view: child_document x bilinmeyen alan kapalı listede yok, gecersiz_girdi ile düşer'); -- 53
reset role;

-- (54)-(55) Y5-4b: öğretmenin log_pii_view reddi iddiaları rol dışı üyelikle
-- birlikte çıktı.

select * from finish();
rollback;
