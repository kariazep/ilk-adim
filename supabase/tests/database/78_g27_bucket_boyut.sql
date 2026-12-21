begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

-- G27 DÜŞÜK turu — Faz 2: depolama kovalarının file_size_limit bekçisi
-- (bulgu #11, docs/audit/09-guvenlik-denetimi.md §1). Emsaller:
-- 28_media_items.sql:213 (class-media), 60_bulletins_sema.sql
-- ("Bucket: bulletin-photos file_size_limit" iddiası). Altı kovanın TAMAMI için assert edilir — bu turda
-- DEĞİŞTİRİLMEYEN class-media/bulletin-photos DAHİL (tam envanter bekçisi:
-- gelecekte biri bu iki kovanın limitini yanlışlıkla düşürürse/kaldırırsa
-- da yakalanır).

select is(
  (select file_size_limit from storage.buckets where id = 'org-logos'), 2097152::bigint,
  'org-logos file_size_limit=2097152 (2 MB)'); -- 1
select is(
  (select file_size_limit from storage.buckets where id = 'child-photos'), 2097152::bigint,
  'child-photos file_size_limit=2097152 (2 MB)'); -- 2
select is(
  (select file_size_limit from storage.buckets where id = 'report-photos'), 2097152::bigint,
  'report-photos file_size_limit=2097152 (2 MB)'); -- 3
select is(
  (select file_size_limit from storage.buckets where id = 'class-media'), 10485760::bigint,
  'class-media file_size_limit=10485760 (10 MB, bu turda DEĞİŞMEDİ)'); -- 4
select is(
  (select file_size_limit from storage.buckets where id = 'documents'), 10485760::bigint,
  'documents file_size_limit=10485760 (10 MB, yedi yazan yolun birlesim ustu siniri)'); -- 5
select is(
  (select file_size_limit from storage.buckets where id = 'bulletin-photos'), 10485760::bigint,
  'bulletin-photos file_size_limit=10485760 (10 MB, bu turda DEĞİŞMEDİ)'); -- 6

select * from finish();
rollback;
