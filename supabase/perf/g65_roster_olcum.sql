-- supabase/perf/g65_roster_olcum.sql — G65 Görev T4 (plan Dalga A, A2).
-- get_document_compliance'ın `roster` CTE'sini tek referansa indiren migrasyondan
-- ÖNCE ve SONRA 2000 çocuklu bir okulda ölçümü. pgTAP DEĞİLDİR; `supabase test db`
-- bu dizini koşmaz. Koşum (yerel yığın açıkken, PowerShell, repo kökünden):
--   Get-Content supabase/perf/g65_roster_olcum.sql -Raw |
--     docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1
-- Betik BEGIN … ROLLBACK arasındadır: fikstür kalıcı OLMAZ. `db reset` sonrası koşulur.
--
-- Koşum sırası (görev kartı G65-A T4 — BAĞLAYICI):
--   1) `db reset` (migration `20260917110000_g65_uyum_roster_tek_referans.sql` HENÜZ YOK)
--      → bu betiği koş → "ÖNCE" ölçümü (HEAD'deki roster-iki-referans self-join'li fonksiyon).
--   2) migration'ı ekle → `db reset` → bu betiği TEKRAR koş → "SONRA" ölçümü (roster tek referans).
--
-- ANALYZE ÇALIŞTIRILMAZ (bilinçli): senaryo bayat istatistikli bir veritabanını simüler —
-- `db reset` sonrası hiçbir ANALYZE koşulmamış tablolarda planlayıcı varsayılan/boş istatistiklerle
-- çalışır; rapor 59 §3'teki O(n²) self-join riski tam olarak bu durumda ortaya çıkıyordu.
-- Hedef (görev kartı kabul ölçütü): SONRA ölçümü < 300 ms (2000 çocuk, ANALYZE'siz).
--
-- Not: çocuk insert'i doğrudan `insert into children` ile yapılır (RPC/`create_child` ÇAĞRILMAZ) —
-- `cocuk_limiti` kontrolü yalnız RPC fonksiyonlarının gövdesinde (plpgsql `raise exception`) yaşıyor,
-- `children` tablosunda bunu uygulayan bir INSERT trigger'ı YOK (bkz. 20260812100000_g20_lokasyon_
-- kolonlar.sql:145 yalnız `location_id` dolduruyor) — g59'un 520 çocukluk betiği de aynı nedenle plan
-- yükseltmesine ihtiyaç duymamıştı. Bu yüzden abonelik planı burada DEĞİŞTİRİLMEZ.

\timing on
begin;

-- ── 1) Fikstür: tohum okuluna 2000 çocuk (iki sınıfa dönüşümlü), location_id trigger'la dolar.
--    Toplam roster 2003 beklenir (seed.sql'deki 3 tohum çocuk + bu 2000).
insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender, enrollment_date)
select '90000000-9999-0000-0000-000000000000',
       case when g % 2 = 0 then '90000000-9999-0000-0000-000000000101'::uuid
            else '90000000-9999-0000-0000-000000000102'::uuid end,
       'Perf' || g, 'Cocuk' || lpad(g::text, 4, '0'),
       date '2022-01-01' + (g % 365), case when g % 2 = 0 then 'female' else 'male' end,
       current_date - 400 - (g % 200)          -- bir kısmı 30 günlük son tarihi geçmiş (geciken dalı)
from generate_series(1, 2000) g;

-- ── 2) Belge satırları: aktif türlerin ~%60'ı teslim_edildi/onaylandi (RPC'nin left join dalı dolu).
insert into public.child_documents (organization_id, child_id, doc_type, durum, updated_by)
select c.organization_id, c.id, dc.doc_type,
       case when (row_number() over (partition by c.id)) % 2 = 0 then 'onaylandi' else 'teslim_edildi' end,
       '90000000-0000-0000-0000-000000000001'
from public.children c
join public.document_catalog dc on dc.organization_id = c.organization_id and dc.aktif
where c.organization_id = '90000000-9999-0000-0000-000000000000' and c.first_name like 'Perf%'
  and (abs(hashtext(c.id::text || dc.doc_type)) % 10) < 6;   -- hashtext negatif dönebilir → abs

-- ── 3) Owner bağlamı (pgTAP kalıbı 34_child_documents.sql:165-166; g59 aynısı).
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── 4) 1 ısınma + 3 ölçüm. Satır sayısı 2003 beklenir.
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as isinma;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as olcum_1;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as olcum_2;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as olcum_3;

reset role;
rollback;
\timing off
