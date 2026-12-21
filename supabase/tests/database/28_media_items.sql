-- Dalga 2 (iletişim) Görev 7 — şema izolasyon testleri: media_items (yapı +
-- CHECK/unique kısıtları + rol-daraltmalı RLS, target_child_id gizliliği) +
-- class-media bucket (HİÇBİR istemci storage policy'si yok). Kaynak:
-- .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-7-brief.md Adım 4,
-- iskelet: iki-org kurulumu + throws_ok 4-argümanlı biçim +
-- set local role kalıbı + 21_kura_tutanak.sql (storage bucket/policy blokları).

begin;
create extension if not exists pgtap with schema extensions;
select plan(26); -- Y5-2: 35→34 — "veli sınıf-geneli + kendi çocuğuna özel 2 satır görür" çıktı (media_items_guardian_select düştü); sondaki sıra numarası yorumları eski numarayı taşır · Y5-3: 34→34 — "öğretmen kendi sınıfının TÜM medyasını sayar" iddiası "GÖREMEZ"e çevrildi (media_items_teacher_select düştü) · Y5-4b: 34→26 — veli A28, öğretmen A28 ve veli B28'in sekiz iddiası (8, 9, 10, 11, 12, 17, 18, 19) üç hesabın üyeliğiyle çıktı (rol dışı üyelik yalnız duman dosyasında; çapraz-kiracı karşılığı 16 owner B28 ile ölçülür)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A28: owner (Y5-4b: teacher ve parent üyelikleri çıktı; teacher-a28
--   hesabı üyeliksiz kalır — uploaded_by fikstürü ve RPC argümanı).
--   child1 ve child2 (S1) — m2/m3'ün target_child_id'si.
-- Org B28: owner — izolasyon hedefi.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa28-0000-0000-0000-000000000001','authenticated','authenticated','owner-a28@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb28-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a28@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd28-0000-0000-0000-000000000001','authenticated','authenticated','owner-b28@test.local', now());

insert into organizations (id, name, slug) values
  ('28101010-1010-1010-1010-101010101011','Okul A28','okul-a28-test'),
  ('28101010-1010-1010-1010-101010101012','Okul B28','okul-b28-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('28101010-1010-1010-1010-101010101011','aaaaaa28-0000-0000-0000-000000000001','owner','active'),
  ('28101010-1010-1010-1010-101010101012','dddddd28-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('28201000-0000-0000-0000-000000000001','28101010-1010-1010-1010-101010101011','SinifA28-1','2026-2027'),
  ('28201000-0000-0000-0000-000000000002','28101010-1010-1010-1010-101010101011','SinifA28-2','2026-2027'),
  ('28201000-0000-0000-0000-000000000003','28101010-1010-1010-1010-101010101012','SinifB28-1','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('28401000-0000-0000-0000-000000000001','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001','Cocuk28','Bir','2023-01-01'),
  ('28401000-0000-0000-0000-000000000002','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001','Cocuk28','Iki','2023-02-02'),
  ('28401000-0000-0000-0000-000000000003','28101010-1010-1010-1010-101010101012','28201000-0000-0000-0000-000000000003','Cocuk28','Uc','2023-03-03');

-- media_items: superuser/table sahibi olarak (RLS bypass — Görev 7 kapsamında
-- yazma yolu yalnız EF'in service_role client'ı, pgTAP fixture'ı bu client'ı
-- simüle eder).
-- m1: A28/S1 sınıf-geneli · m2: A28/S1 child1'e özel · m3: A28/S1 child2'ye
-- özel · m4: A28/S2 · m5: B28/S1-B (çapraz-kiracı izolasyon hedefi).
-- (Y5-4b: veli fikstürü — guardians ve child_guardians — yalnız çıkan veli
-- iddialarına hizmet ediyordu, çıktı.)
insert into media_items (id, organization_id, class_id, uploaded_by, title, target_child_id, storage_path, content_type) values
  ('28601000-0000-0000-0000-000000000001','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001','bbbbbb28-0000-0000-0000-000000000001','Sinif Etkinligi',null,'28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/m1.jpg','image'),
  ('28601000-0000-0000-0000-000000000002','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001','bbbbbb28-0000-0000-0000-000000000001','Cocuk28 Bir Foto','28401000-0000-0000-0000-000000000001','28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/m2.jpg','image'),
  ('28601000-0000-0000-0000-000000000003','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001','bbbbbb28-0000-0000-0000-000000000001','Cocuk28 Iki Foto','28401000-0000-0000-0000-000000000002','28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/m3.jpg','image'),
  ('28601000-0000-0000-0000-000000000004','28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000002','aaaaaa28-0000-0000-0000-000000000001','Sinif2 Etkinlik',null,'28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000002/m4.mp4','video'),
  ('28601000-0000-0000-0000-000000000005','28101010-1010-1010-1010-101010101012','28201000-0000-0000-0000-000000000003','dddddd28-0000-0000-0000-000000000001','OrgB Etkinlik',null,'28101010-1010-1010-1010-101010101012/28201000-0000-0000-0000-000000000003/m5.jpg','image');

-- ════════════════════════════════════════════════════════════════════
-- (1) Yapı: tablo + RLS + index + CHECK/unique kısıtları.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','media_items','media_items tablosu var'); -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='media_items'),
  true, 'media_items RLS açık'); -- 2
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='media_items'
    and indexname='media_items_organization_id_class_id_created_at_idx'$$,
  'media_items (organization_id, class_id, created_at) index''i var'); -- 3

select throws_ok(
  $$insert into media_items (organization_id, class_id, uploaded_by, title, storage_path, content_type)
    values ('28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001',
            'bbbbbb28-0000-0000-0000-000000000001','Gecersiz Tur','yeni-yol/x.pdf','belge')$$,
  '23514', null,
  'check: gecersiz content_type (belge) reddedilir'); -- 4
select throws_ok(
  $$insert into media_items (organization_id, class_id, uploaded_by, title, storage_path, content_type)
    values ('28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001',
            'bbbbbb28-0000-0000-0000-000000000001','   ','yeni-yol/bos-baslik.jpg','image')$$,
  '23514', null,
  'check: bos/yalnizca-bosluk title reddedilir'); -- 5
select throws_ok(
  $$insert into media_items (organization_id, class_id, uploaded_by, title, storage_path, content_type)
    values ('28101010-1010-1010-1010-101010101011','28201000-0000-0000-0000-000000000001',
            'bbbbbb28-0000-0000-0000-000000000001','Mukerrer Yol',
            '28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/m1.jpg','image')$$,
  '23505', null,
  'unique: ayni storage_path icin ikinci satir reddedilir (finalize mukerrer cagri sigortasi)'); -- 6

-- (2) ve (3) Y5-4b: veli ve öğretmen görünürlük blokları (8–12) rol dışı
-- üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (4) Owner (org A28): org-tümünü (4 satır) görür, org-B28''ninkini GÖRMEZ.
-- Owner B28 (simetri): yalnız kendi org''unun medyasını (1 satır) görür.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa28-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select count(*)::int from media_items where organization_id='28101010-1010-1010-1010-101010101011'$$,
  array[4], 'RLS: owner org-A28''nın DÖRT medyasını da görür (m1-m4)'); -- 13
select is_empty(
  $$select id from media_items where id='28601000-0000-0000-0000-000000000005'$$,
  'RLS: owner org-B28''nin medyasını GÖRMEZ'); -- 14

select set_config('request.jwt.claims','{"sub":"dddddd28-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from media_items where organization_id='28101010-1010-1010-1010-101010101012'$$,
  array[1], 'RLS: owner B28 kendi org''unun medyasını görür (simetri)'); -- 15
select results_eq(
  $$select count(*)::int from media_items where organization_id='28101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B28 org-A28''nın medyasını GÖRMEZ (çapraz-kiracı izolasyon)'); -- 16

reset role;

-- (5) ve (6) Y5-4b: org-B28 velisinin çapraz-kiracı iddiası (17; karşılığı 16
-- owner B28) ile veli / öğretmen doğrudan insert iddiaları (18, 19) rol dışı
-- üyelikle birlikte çıktı.

-- ════════════════════════════════════════════════════════════════════
-- (7) `class-media` bucket: PRIVATE + HİÇBİR istemci storage policy''si
-- (documents''ten BİR ADIM DAHA sıkı — SELECT policy''si bile yok, brief
-- AYNEN). Yükleme/görüntüleme yalnız manage-media EF''inin service_role
-- client''ından (signed-upload token / signed-view URL).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from storage.buckets where id='class-media' and not public$$,
  array[1], 'class-media PRIVATE bucket var'); -- 20
select results_eq(
  $$select file_size_limit::int from storage.buckets where id='class-media'$$,
  array[10485760], 'class-media file_size_limit=10MB (düzeltme turu 1, storage-katmanı sert sınır)'); -- 21
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'class_media%'$$,
  array[0], 'class-media için istemci storage policy''si HİÇ YOK (documents''ten farklı: SELECT policy''si de yok)'); -- 22

-- service_role bağlamı simülasyonu (manage-media EF''inin request-upload''ı
-- ürettiği bir nesneyi temsilen) — 09_children.sql/21_kura_tutanak.sql''deki
-- `reset role` + doğrudan insert kalıbı AYNEN.
reset role;
insert into storage.objects (bucket_id, name) values
  ('class-media', '28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/gercek-nesne.jpg');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa28-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='class-media' and name='28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/gercek-nesne.jpg'$$,
  array[0], 'storage: org A28 owner''ı bile class-media nesnesini istemciden SELECT EDEMEZ (policy yok, sign-view zorunlu)'); -- 23

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('class-media', '28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/baska.jpg')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'storage: authenticated hiç kimse (kendi org owner''ı dahil) class-media''e İSTEMCİDEN INSERT EDEMEZ — yalnız service_role (signed-upload token''ıyla) yazar'); -- 24
reset role;

-- ════════════════════════════════════════════════════════════════════
-- (8) v1.1 sertleştirme paketi Görev 6 — finalize_media_row/delete_media_row:
-- media_items + audit_log yazımı TEK atomik DEFINER RPC'de (20260807140000_
-- media_db_cifti.sql), yalnız `service_role`'e (EF'in TEK yazma yolu) grant
-- edilmiş — authenticated (owner DAHİL) DOĞRUDAN çağıramaz.
-- ════════════════════════════════════════════════════════════════════
set local role service_role;

select lives_ok(
  $$select public.finalize_media_row(
      '28101010-1010-1010-1010-101010101011'::uuid,
      '28201000-0000-0000-0000-000000000001'::uuid,
      'bbbbbb28-0000-0000-0000-000000000001'::uuid,
      'G6 Finalize Testi', null, null,
      '28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg',
      'image', false, true)$$,
  'service_role: finalize_media_row hata fırlatmadan çalışır (media_items+audit_log TEK transaction)'); -- 25

select results_eq(
  $$select count(*)::int from media_items where organization_id='28101010-1010-1010-1010-101010101011'$$,
  array[5], 'finalize_media_row: media_items sayacı org-A28''da 4''ten 5''e (+1) çıktı'); -- 26

select results_eq(
  $$select title, content_type, kvkk_masked, target_child_id from media_items
    where storage_path='28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg'$$,
  $$values ('G6 Finalize Testi'::text, 'image'::text, false, null::uuid)$$,
  'finalize_media_row: YENİ satır doğru alanlarla yazıldı'); -- 27

select results_eq(
  $$select count(*)::int from audit_log where organization_id='28101010-1010-1010-1010-101010101011' and action='media.uploaded'$$,
  array[1], 'finalize_media_row: audit_log sayacı org-A28''da 0''dan 1''e (+1) çıktı (action=media.uploaded)'); -- 28

select ok(
  (select diff = jsonb_build_object('declaration', true, 'kvkk_masked', false)
     and entity_id = (select id from media_items where storage_path='28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg')
     and entity_type = 'media_item'
   from audit_log where organization_id='28101010-1010-1010-1010-101010101011' and action='media.uploaded'),
  'finalize_media_row: audit_log diff''i {declaration,kvkk_masked} taşır + entity_id/entity_type DOĞRU'); -- 29

-- delete_media_row: aynı satırı sil — dönüş=storage_path, satır GERÇEKTEN
-- silindi, audit +1 (record_payment/pay_overdue_res kalıbı AYNEN: dönüş
-- değeri geçici tabloya alınır, sonra results_eq ile doğrulanır).
create temporary table g6_delete_res as
select public.delete_media_row(
  '28101010-1010-1010-1010-101010101011'::uuid,
  (select id from media_items where storage_path='28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg'),
  'bbbbbb28-0000-0000-0000-000000000001'::uuid
) as storage_path;

select results_eq(
  $$select storage_path from g6_delete_res$$,
  array['28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg'],
  'delete_media_row: dönüş değeri silinen satırın storage_path''i'); -- 30

select results_eq(
  $$select count(*)::int from media_items where storage_path='28101010-1010-1010-1010-101010101011/28201000-0000-0000-0000-000000000001/g6-finalize.jpg'$$,
  array[0], 'delete_media_row: satır GERÇEKTEN silindi'); -- 31

select results_eq(
  $$select count(*)::int from audit_log where organization_id='28101010-1010-1010-1010-101010101011' and action='media.deleted'$$,
  array[1], 'delete_media_row: audit_log sayacı org-A28''da 0''dan 1''e (+1) çıktı (action=media.deleted)'); -- 32

-- var olmayan id → gecersiz_girdi (`for update` kilit + not-found dalı — EF'in
-- senkron ön-okuması ZATEN 'bulunamadi' döner, bu yalnız ön-okuma/RPC arası
-- bir yarış için savunma katmanı, record_payment'ın fatura_bulunamadi
-- kalıbıyla AYNI gerekçe).
select throws_ok(
  $$select public.delete_media_row('28101010-1010-1010-1010-101010101011'::uuid, gen_random_uuid(), 'bbbbbb28-0000-0000-0000-000000000001'::uuid)$$,
  'P0001','gecersiz_girdi',
  'delete_media_row: var olmayan id → gecersiz_girdi'); -- 33

reset role;

-- Grant kanıtı: authenticated (org A28 owner'ı DAHİL) İKİ RPC'yi de DOĞRUDAN
-- çağıramaz (yalnız service_role) — EF'in kapı sırasını (rol/abonelik/rıza-
-- beyan/upload_sig/magic-byte) bypass edip DOĞRUDAN bir media_items
-- yazması/silmesi YAPISAL OLARAK imkansız.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa28-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.finalize_media_row(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'x', null, null, 'x/y/z.jpg', 'image', false, true)$$,
  '42501','permission denied for function finalize_media_row',
  'authenticated: finalize_media_row''a EXECUTE yok (yalnız service_role)'); -- 34

select throws_ok(
  $$select public.delete_media_row(gen_random_uuid(), gen_random_uuid(), gen_random_uuid())$$,
  '42501','permission denied for function delete_media_row',
  'authenticated: delete_media_row''a EXECUTE yok (yalnız service_role)'); -- 35

reset role;

select * from finish();
rollback;
