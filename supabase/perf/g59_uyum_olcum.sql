-- supabase/perf/g59_uyum_olcum.sql — G59 Görev A1 (yol haritası Faz 4 madde 4.4).
-- get_document_compliance'ın 500+ çocukta ölçümü. pgTAP DEĞİLDİR; `supabase test db`
-- bu dizini koşmaz. Koşum (yerel yığın açıkken, PowerShell, repo kökünden):
--   Get-Content supabase/perf/g59_uyum_olcum.sql -Raw |
--     docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -v ON_ERROR_STOP=1
-- Betik BEGIN … ROLLBACK arasındadır: fikstür kalıcı OLMAZ. `db reset` sonrası koşulur.
-- Eşik (plan D2): toplam süre ≤ 300 ms (6 aktif belge ve 9 belge senaryolarında), planda
-- "external merge" YOK → E19: RPC'ye sayfalama eklenmez.

\timing on
begin;

-- ── 1) Fikstür: tohum okuluna 520 çocuk (iki sınıfa dönüşümlü), location_id trigger'la dolar.
insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender, enrollment_date)
select '90000000-9999-0000-0000-000000000000',
       case when g % 2 = 0 then '90000000-9999-0000-0000-000000000101'::uuid
            else '90000000-9999-0000-0000-000000000102'::uuid end,
       'Perf' || g, 'Cocuk' || lpad(g::text, 3, '0'),
       date '2022-01-01' + (g % 365), case when g % 2 = 0 then 'female' else 'male' end,
       current_date - 400 - (g % 200)          -- yarısı 30 günlük son tarihi geçmiş (geciken dalı)
from generate_series(1, 520) g;

-- ── 2) Belge satırları: aktif türlerin ~%60'ı teslim_edildi/onaylandi (RPC'nin left join dalı dolu).
insert into public.child_documents (organization_id, child_id, doc_type, durum, updated_by)
select c.organization_id, c.id, dc.doc_type,
       case when (row_number() over (partition by c.id)) % 2 = 0 then 'onaylandi' else 'teslim_edildi' end,
       '90000000-0000-0000-0000-000000000001'
from public.children c
join public.document_catalog dc on dc.organization_id = c.organization_id and dc.aktif
where c.organization_id = '90000000-9999-0000-0000-000000000000' and c.first_name like 'Perf%'
  and (abs(hashtext(c.id::text || dc.doc_type)) % 10) < 6;   -- hashtext negatif dönebilir → abs

-- ── 3) Owner bağlamı (pgTAP kalıbı 34_child_documents.sql:165-166).
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── 4) Isınma + 3 ölçüm (6 aktif belge). Satır sayısı 523 beklenir (3 tohum + 520).
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;

-- ── 5) Zil sayacı (KK6 — aynı CTE'nin kopyası) tek ölçüm.
select (public.get_pending_counts('90000000-9999-0000-0000-000000000000'))->>'eksik_evrak' as eksik_evrak;

-- ── 6) Dış plan (Function Scan toplam süresi).
explain (analyze, buffers, timing off)
select public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'));

reset role;

-- ── 7) 9 belge senaryosu: pasif üç tür açılır, 4) tekrarlanır.
update public.document_catalog set aktif = true
 where organization_id = '90000000-9999-0000-0000-000000000000' and not aktif;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
select jsonb_array_length(public.get_document_compliance(
  jsonb_build_object('organization_id','90000000-9999-0000-0000-000000000000'))->'satirlar') as satir;
reset role;

-- ── 8) İç sorgunun planı (fonksiyon OPAK — G39 emsali: sabitlerle çıplak koşum).
--    Gövde 20260903140000_g45_uyum_duzeltme.sql:83-159'dan BİREBİR; v_org sabit,
--    v_role 'owner', v_bugun current_date, v_yil aktif_egitim_yili().
explain (analyze, buffers, timing off)
with roster as (
  select c.id, c.first_name, c.last_name, c.class_id, c.enrollment_date,
         c.special_education, k.name as sinif, k.color as sinif_renk
  from public.children c
  left join public.classes k on k.id = c.class_id and k.deleted_at is null
  where c.organization_id = '90000000-9999-0000-0000-000000000000'
    and c.deleted_at is null and c.status in ('active','on_leave')
    and c.location_id in (select public.current_location_ids('90000000-9999-0000-0000-000000000000'))
),
hucre as (
  select r.id as child_id, dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
         dc.yenileme, dc.dosya_izinli, dc.sira,
         (dc.zorunluluk = 'zorunlu'
          or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education)) as gerekli,
         coalesce(cd.durum,'bekleniyor') as durum, cd.teslim_tarihi, cd.not_metni,
         cd.file_path is not null as dosya_var,
         (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()) as yenilenmeli,
         coalesce(cd.son_tarih, r.enrollment_date + dc.son_tarih_gun) as son_tarih
  from roster r
  join public.document_catalog dc on dc.organization_id = '90000000-9999-0000-0000-000000000000' and dc.aktif
  left join public.child_documents cd
    on cd.organization_id = '90000000-9999-0000-0000-000000000000' and cd.child_id = r.id and cd.doc_type = dc.doc_type
),
hesap as (select h.*, (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik from hucre h),
hesap2 as (select h.*, (h.eksik and h.son_tarih < current_date) as geciken from hesap h)
select r.id, count(*) filter (where h.gerekli), count(*) filter (where h.eksik), count(*) filter (where h.geciken),
       jsonb_agg(jsonb_build_object('doc_type', h.doc_type, 'durum', h.durum) order by h.sira)
from roster r join hesap2 h on h.child_id = r.id
group by r.id, r.first_name, r.last_name
order by r.last_name, r.first_name;

rollback;
\timing off
