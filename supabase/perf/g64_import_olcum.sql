-- supabase/perf/g64_import_olcum.sql — G64 Dalga A / A4 (plan Dalga A, A4).
-- public.import_children'ın 500 satırlık toplu içe aktarmada ölçümü. pgTAP
-- DEĞİLDİR; `supabase test db` bu dizini koşmaz. Koşum (yerel yığın açıkken,
-- PowerShell, repo kökünden):
--   Get-Content supabase/perf/g64_import_olcum.sql -Raw |
--     docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1
-- Betik BEGIN … ROLLBACK arasındadır: fikstür/yazma KALICI OLMAZ. `db reset`
-- sonrası koşulur. Hedef (plan A4): dry run < 1 s, yazma < 5 s (yerel).
-- Ölçüm: 1 ısınma + 3 × dry_run=true + 1 × dry_run=false (eklenen 500 beklenir).

\timing on
begin;

-- ── 0) Tohum org kampüs sayısı (betik başında yazdırılır — tek/çok kampüs kararı).
select count(*) as aktif_kampus_sayisi
from locations where organization_id = '90000000-9999-0000-0000-000000000000' and is_active;

-- ── 1) Y2-4: kota adımı kalktı (plan sınırı Y2-2'de söküldü, abonelik tabloları düştü).
-- ── 2) Owner bağlamı (pgTAP kalıbı 104_g57_sql_borc_a.sql).
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── 3) 500 satırlık `rows` jsonb'si (bir kez üretilip geçici tabloda tutulur).
--    class_ref: tohum org 2+ kampüslüyse 101 numaralı sınıfın ADI, tek
--    kampüsse NULL (alt sorgu — betik hangi durumda koştuğuna göre kendini ayarlar).
create temporary table perf_rows as
select jsonb_agg(jsonb_build_object(
    'index', g,
    'child', jsonb_build_object(
      'first_name', 'Perf' || g,
      'last_name', 'Toplu' || lpad(g::text, 3, '0'),
      'birth_date', (date '2022-01-01' + (g % 365))::text,
      'gender', null,
      'class_ref', case when (select count(*) from locations
                               where organization_id = '90000000-9999-0000-0000-000000000000' and is_active) >= 2
                        then (select name from classes where id = '90000000-9999-0000-0000-000000000101')
                        else null end),
    'guardians', jsonb_build_array(jsonb_build_object(
      'full_name', 'Perf Veli' || g,
      'phone', '+9050000' || lpad(g::text, 5, '0'),
      'email', null,
      'relation', 'anne',
      'is_primary', true,
      'is_legal_representative', true)))) as rows_json
from generate_series(1, 500) as g;

-- ── 4) Isınma (ölçülmez).
select (public.import_children(jsonb_build_object(
  'organization_id', '90000000-9999-0000-0000-000000000000',
  'dry_run', true,
  'rows', (select rows_json from perf_rows))))->>'yeni' as isinma_yeni;

-- ── 5) 3 × dry_run=true ölçümü.
select (public.import_children(jsonb_build_object(
  'organization_id', '90000000-9999-0000-0000-000000000000',
  'dry_run', true,
  'rows', (select rows_json from perf_rows))))->>'yeni' as dry_1_yeni;
select (public.import_children(jsonb_build_object(
  'organization_id', '90000000-9999-0000-0000-000000000000',
  'dry_run', true,
  'rows', (select rows_json from perf_rows))))->>'yeni' as dry_2_yeni;
select (public.import_children(jsonb_build_object(
  'organization_id', '90000000-9999-0000-0000-000000000000',
  'dry_run', true,
  'rows', (select rows_json from perf_rows))))->>'yeni' as dry_3_yeni;

-- ── 6) 1 × dry_run=false (gerçek yazma) ölçümü — 'eklenen' 500 beklenir.
select (public.import_children(jsonb_build_object(
  'organization_id', '90000000-9999-0000-0000-000000000000',
  'dry_run', false,
  'rows', (select rows_json from perf_rows))))->>'eklenen' as yazma_eklenen;

reset role;
rollback;
\timing off
