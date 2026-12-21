begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- G27 YÜKSEK turu — Faz 1: depolama kovalarının allowed_mime_types bekçisi
-- (bulgu #2 + #7, docs/audit/09-guvenlik-denetimi.md). Emsaller:
-- 07_onboarding.sql:11 (org-logos public), 09_children.sql:65 (child-photos
-- private), 11_daily_reports.sql:69 (report-photos private),
-- 21_kura_tutanak.sql:35 (documents private), 28_media_items.sql:210-213
-- (class-media), 60_bulletins_sema.sql ("Bucket: bulletin-photos" iddiaları).
--
-- Amaç geçmişi kanıtlamak değil, MIME beyaz listesinin gelecekte
-- daraltılmasını/genişletilmesini/silinmesini YAKALAMAKTIR — tek doğru
-- kaynak uygulama-katmanı doğrulayıcılarıdır (bkz. migration başlık yorumu,
-- 20260823110000_g27_bucket_mime.sql).
--
-- `@>` (dizi içerir mi) operatörü kullanılır — `= any((select ...))` alt-
-- sorgu formuyla ÇAKIŞIR (Postgres bunu satır-karşılaştırmalı ANY sanır,
-- 'text/html'i text[] dizi literaline çevirmeye çalışıp hata verir);
-- `@>` skaler alt-sorgu değeriyle çalışır, belirsizlik YOK.

-- ── org-logos ───────────────────────────────────────────────────────
select is(
  (select allowed_mime_types from storage.buckets where id = 'org-logos'),
  array['image/png', 'image/jpeg']::text[],
  'org-logos allowed_mime_types = png+jpeg (webp G19 kararıyla YOK)'); -- 1
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'org-logos') @> array['text/html']),
  'org-logos: text/html listede DEĞİL'); -- 2
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'org-logos') @> array['image/svg+xml']),
  'org-logos: image/svg+xml listede DEĞİL'); -- 3
select is(
  (select public from storage.buckets where id = 'org-logos'), true,
  'org-logos public=true (mevcut durumun bekçisi, bu turda DEĞİŞMEDİ)'); -- 4

-- ── child-photos ────────────────────────────────────────────────────
select is(
  (select allowed_mime_types from storage.buckets where id = 'child-photos'),
  array['image/png', 'image/jpeg', 'image/webp']::text[],
  'child-photos allowed_mime_types = png+jpeg+webp'); -- 5
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'child-photos') @> array['text/html']),
  'child-photos: text/html listede DEĞİL'); -- 6
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'child-photos') @> array['image/svg+xml']),
  'child-photos: image/svg+xml listede DEĞİL'); -- 7

-- ── report-photos ───────────────────────────────────────────────────
select is(
  (select allowed_mime_types from storage.buckets where id = 'report-photos'),
  array['image/png', 'image/jpeg', 'image/webp']::text[],
  'report-photos allowed_mime_types = png+jpeg+webp'); -- 8
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'report-photos') @> array['text/html']),
  'report-photos: text/html listede DEĞİL'); -- 9
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'report-photos') @> array['image/svg+xml']),
  'report-photos: image/svg+xml listede DEĞİL'); -- 10

-- ── class-media ─────────────────────────────────────────────────────
select is(
  (select allowed_mime_types from storage.buckets where id = 'class-media'),
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']::text[],
  'class-media allowed_mime_types = jpeg+png+webp+mp4+webm'); -- 11
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'class-media') @> array['text/html']),
  'class-media: text/html listede DEĞİL'); -- 12
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'class-media') @> array['image/svg+xml']),
  'class-media: image/svg+xml listede DEĞİL'); -- 13

-- ── documents ───────────────────────────────────────────────────────
-- Altı ayrı yazma yolunun BİRLEŞİMİ (manage-child-documents, manage-guardian-
-- documents, manage-driver-documents, absence [manage-child-documents'ı
-- çağırır], lottery-report, manage-attendance-alerts).
select is(
  (select allowed_mime_types from storage.buckets where id = 'documents'),
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']::text[],
  'documents allowed_mime_types = pdf+jpeg+png+webp'); -- 14
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'documents') @> array['text/html']),
  'documents: text/html listede DEĞİL'); -- 15
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'documents') @> array['image/svg+xml']),
  'documents: image/svg+xml listede DEĞİL'); -- 16

-- ── bulletin-photos ─────────────────────────────────────────────────
-- Prod'da bugün (2026-08-18) bu kova YOK — G23 merge sonrası gelecek; bu
-- beklenen bir durumdur (migration idempotent, 0 satır etkiler). Yerel
-- yığında (bu testin koştuğu ortam) kova mevcuttur (20260815120000
-- migration zincirde), bu yüzden assert BURADA çalışır.
select is(
  (select allowed_mime_types from storage.buckets where id = 'bulletin-photos'),
  array['image/jpeg', 'image/png', 'image/webp']::text[],
  'bulletin-photos allowed_mime_types = jpeg+png+webp'); -- 17
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'bulletin-photos') @> array['text/html']),
  'bulletin-photos: text/html listede DEĞİL'); -- 18
select ok(
  not ((select allowed_mime_types from storage.buckets where id = 'bulletin-photos') @> array['image/svg+xml']),
  'bulletin-photos: image/svg+xml listede DEĞİL'); -- 19

select * from finish();
rollback;
