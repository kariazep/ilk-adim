-- G20 Faz 5 (Blok B) — Kampüs kırılımı: (a) yeni salt-okunur view
-- v_dashboard_stats_by_location (mevcut v_dashboard_stats'a HİÇ dokunulmadı —
-- K1 kararı, tamamen katmalı) (b) get_finance_summary/get_org_health_roster'a
-- opsiyonel p_location parametresi. get_development_stats'a DOKUNULMADI (K4
-- kararı — tek çocuk bazlı, kampüs kavramı YOK).
--
-- Kaynak: G20 Faz 5 görev kartı (Opus) Blok B; K1-K4 kararları Fable onaylı
-- (kurye commit 1d7a89f).
--
-- GERİ ALMA (ters sırada):
--   drop view if exists public.v_dashboard_stats_by_location;
--   drop function if exists public.get_finance_summary(uuid, date, date, uuid);
--   -- 3-parametreli hale geri dön (önceki tanım):
--   --   20260812130000_g20_lokasyon_okuma.sql:80-206
--   grant execute on function public.get_finance_summary(uuid, date, date)
--     to authenticated, service_role;
--   drop function if exists public.get_org_health_roster(uuid, uuid);
--   -- 1-parametreli hale geri dön (önceki tanım):
--   --   20260812130000_g20_lokasyon_okuma.sql:377-435
--   grant execute on function public.get_org_health_roster(uuid)
--     to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- B1a. v_dashboard_stats_by_location — v_dashboard_stats'ın (20260808180000_
-- muhasebe_davet.sql:179) AYNI 11 istatistik alanı, `group by organization_id,
-- location_id` yerine ANKORU `locations` tablosuna değiştirilmiş hâli (org
-- tek anahtarlı korelasyonlu alt sorgular yerine location tek anahtarlı).
-- security_invoker=true KORUNUR — 12_dashboard.sql'in ispatladığı "RLS ikinci
-- kapı" ilkesi burada da geçerli: teacher'ın erişemediği bir kampüsün satırı
-- `locations_select` (org-geneli, current_location_ids'e BAĞLI DEĞİL) ile
-- GÖRÜNÜR ama alt sorguların HEPSİ o teacher'ın kendi RLS'inden geçtiğinden
-- 0'a düşer (fail-closed — 12_dashboard.sql'deki teacher/owner daralması
-- İLE AYNI "DAVRANIŞTIR, bulgu değil" ilkesi, bkz. o dosyanın başlık yorumu).
--
-- staff_count (SAPMA — rapora işlendi): organization_members tablosu Katman A
-- listesinde DEĞİL (location_id kolonu YOK, plan §Faz 0 Katman B) — bu üç
-- kalem (view + 2 RPC parametresi) DIŞINDA şema değişikliği YASAK olduğundan
-- (kart "YAPMA" listesi) organization_members'a location_id EKLENEMEZ. Bunun
-- yerine current_location_ids(p_org)'un KENDİ ilkesi (owner=TÜM lokasyonlar,
-- admin/teacher/accounting=user_locations ataması) personel sayımına
-- yeniden uygulanır: owner HER kampüs satırında sayılır, diğer roller YALNIZ
-- atandıkları kampüs(lar)da (çoklu-atamalı kullanıcı BİRDEN FAZLA satırda
-- sayılabilir — current_location_ids'in "çoklu-atamalı" ilkesiyle simetrik).
-- ════════════════════════════════════════════════════════════════════

create view public.v_dashboard_stats_by_location
with (security_invoker = true) as
with bugun as (select (now() at time zone 'Europe/Istanbul')::date as d)
select
  l.organization_id,
  l.id as location_id,
  (select count(*) from children c
    where c.location_id = l.id and c.deleted_at is null and c.status = 'active') as active_children,
  (select count(*) from classes cl
    where cl.location_id = l.id and cl.deleted_at is null) as class_count,
  (select count(distinct m.user_id) from organization_members m
    where m.organization_id = l.organization_id and m.status = 'active'
      and m.role in ('owner','admin','teacher','accounting')
      and (
        m.role = 'owner'
        or exists (
          select 1 from user_locations ul
          where ul.user_id = m.user_id and ul.location_id = l.id and ul.organization_id = l.organization_id
        )
      )
  ) as staff_count,
  (select count(*) from attendance a where a.location_id = l.id
    and a.date = (select d from bugun) and a.status = 'present') as today_present,
  (select count(*) from attendance a where a.location_id = l.id
    and a.date = (select d from bugun) and a.status = 'absent') as today_absent,
  (select count(*) from attendance a where a.location_id = l.id
    and a.date = (select d from bugun) and a.status = 'late') as today_late,
  (select count(*) from attendance a where a.location_id = l.id
    and a.date = (select d from bugun) and a.status = 'excused') as today_excused,
  (select count(*) from daily_reports r where r.location_id = l.id
    and r.date = (select d from bugun)) as today_reports,
  (select count(*) from classes cl
    where cl.location_id = l.id and cl.deleted_at is null
      and exists (select 1 from children c2 where c2.class_id = cl.id
                  and c2.deleted_at is null and c2.status = 'active')
      and not exists (select 1 from daily_reports r2
                      join children c3 on c3.id = r2.child_id
                      where c3.class_id = cl.id and r2.date = (select d from bugun)
                        and c3.deleted_at is null and c3.status = 'active')
  ) as classes_without_report_today,
  (select count(*) from invoices i
    where i.location_id = l.id and i.status = 'overdue' and i.deleted_at is null
  ) as overdue_invoices,
  (select coalesce(sum(p.amount), 0)::numeric(12,2) from payments p
    where p.location_id = l.id
      and p.paid_at >= date_trunc('month', (select d from bugun))
      and p.paid_at < date_trunc('month', (select d from bugun)) + interval '1 month'
  ) as month_collected
from locations l;

grant select on public.v_dashboard_stats_by_location to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- B1b. get_finance_summary — opsiyonel p_location (default null). DROP+CREATE
-- (create or replace parametre listesi/imza DEĞİŞTİREMEZ — imza farkı YENİ
-- bir overload yaratır, eski 3-parametreli sürüm YAŞAMAYA devam eder ve
-- PostgREST/Supabase RPC çözümlemesinde belirsizlik yaratır; bu yüzden ÖNCE
-- drop). Gövde: mevcut `current_location_ids` filtresi (Faz 3b, S5) HİÇ
-- DEĞİŞMEDİ — p_location İKİNCİ, DAHA DAR bir süzgeç olarak AYRICA eklenir.
-- p_location null → mevcut hâl AYNEN (görünürlük kümesinin TAMAMI). Doluysa
-- ÖNCE yetki kapısı (current_location_ids üyeliği), SONRA 6 sorgu noktasının
-- HEPSİNE `and (p_location is null or X.location_id = p_location)` eklenir.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.get_finance_summary(uuid, date, date);

create function public.get_finance_summary(
  p_org uuid,
  p_start date,
  p_end date,
  p_location uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_toplam_gelir numeric(12,2);
  v_toplam_gider numeric(12,2);
  v_due_toplam numeric(12,2);
  v_collected_toplam numeric(12,2);
  v_tahsilat_orani numeric(5,2);
  v_aylik jsonb;
  v_kategori jsonb;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if p_start is null or p_end is null or p_start > p_end then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 5 (Blok B) — p_location kapısı: çağıranın ZATEN erişemediği bir
  -- kampüs istenirse erken 'yetkisiz' (current_location_ids üyeliği).
  if p_location is not null and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Gelir (TASARIM KARARI 8): payments.paid_at aralıkta; invoices JOIN'i
  -- org-guard + deleted_at filtresi için (payments'ta deleted_at YOK).
  -- Faz 3b (S5): payments.location_id current_location_ids'e filtrelenir
  -- (1/6). Faz 5 (Blok B): p_location İKİNCİ, DAHA DAR süzgeç.
  select coalesce(sum(p.amount), 0)::numeric(12,2) into v_toplam_gelir
  from payments p
  join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
  where p.organization_id = p_org
    and p.paid_at between p_start and p_end
    and p.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or p.location_id = p_location);

  -- Gider: expenses.expense_date aralıkta, silik hariç.
  -- Faz 3b (S5) + Faz 5 (Blok B) (2/6).
  select coalesce(sum(e.amount), 0)::numeric(12,2) into v_toplam_gider
  from expenses e
  where e.organization_id = p_org
    and e.deleted_at is null
    and e.expense_date between p_start and p_end
    and e.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or e.location_id = p_location);

  -- Aylık seri: p_start-p_end arasındaki HER ay (veri yoksa 0/0) —
  -- generate_series ay-kesin sınırları kapsar (TASARIM KARARI 8).
  -- Faz 3b (S5) + Faz 5 (Blok B): iki alt sorgu (payments/expenses) (3-4/6).
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ay', to_char(mo.ay, 'YYYY-MM'),
        'gelir', coalesce(g.gelir, 0)::numeric(12,2),
        'gider', coalesce(gd.gider, 0)::numeric(12,2)
      )
      order by mo.ay
    ),
    '[]'::jsonb
  ) into v_aylik
  from generate_series(date_trunc('month', p_start::timestamp), date_trunc('month', p_end::timestamp), interval '1 month') as mo(ay)
  left join (
    select date_trunc('month', p.paid_at::timestamp) as ay, sum(p.amount)::numeric(12,2) as gelir
    from payments p
    join invoices i on i.id = p.invoice_id and i.organization_id = p_org and i.deleted_at is null
    where p.organization_id = p_org and p.paid_at between p_start and p_end
      and p.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or p.location_id = p_location)
    group by date_trunc('month', p.paid_at::timestamp)
  ) g on g.ay = mo.ay
  left join (
    select date_trunc('month', e.expense_date::timestamp) as ay, sum(e.amount)::numeric(12,2) as gider
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or e.location_id = p_location)
    group by date_trunc('month', e.expense_date::timestamp)
  ) gd on gd.ay = mo.ay;

  -- Kategori dağılımı: yalnız o aralıkta gideri OLAN kategoriler (TASARIM
  -- KARARI 8) — tutara göre azalan sıra. Faz 3b (S5) + Faz 5 (Blok B) (5/6).
  select coalesce(
    jsonb_agg(jsonb_build_object('category', category, 'toplam', toplam) order by toplam desc),
    '[]'::jsonb
  ) into v_kategori
  from (
    select e.category as category, sum(e.amount)::numeric(12,2) as toplam
    from expenses e
    where e.organization_id = p_org and e.deleted_at is null and e.expense_date between p_start and p_end
      and e.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or e.location_id = p_location)
    group by e.category
  ) k;

  -- Tahsilat oranı (TASARIM KARARI 8 — KAYNAKTAN SAPMA belgeli): aralıktaki
  -- (due_date ile), cancelled HARİÇ invoices'ta paid+partial olanların amount
  -- toplamı / TÜMÜNÜN amount toplamı. Faz 3b (S5) + Faz 5 (Blok B) (6/6).
  select coalesce(sum(i.amount) filter (where i.status in ('paid', 'partial')), 0)::numeric(12,2),
         coalesce(sum(i.amount), 0)::numeric(12,2)
    into v_collected_toplam, v_due_toplam
  from invoices i
  where i.organization_id = p_org
    and i.deleted_at is null
    and i.status <> 'cancelled'
    and i.due_date between p_start and p_end
    and i.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or i.location_id = p_location);

  if v_due_toplam > 0 then
    -- v1.1 G2 — ORAN KURALI (teknik-mimari §19): RPC oran alanları 0-100
    -- YÜZDE PUANIDIR (attendance_rate emsali). 0-1 kesir dönemi kapandı.
    v_tahsilat_orani := round(v_collected_toplam * 100.0 / v_due_toplam, 2);
  else
    v_tahsilat_orani := 0;
  end if;

  return jsonb_build_object(
    'aylik', v_aylik,
    'kategori_dagilimi', v_kategori,
    'toplam_gelir', v_toplam_gelir,
    'toplam_gider', v_toplam_gider,
    'net', v_toplam_gelir - v_toplam_gider,
    'tahsilat_orani', v_tahsilat_orani
  );
end;
$$;

grant execute on function public.get_finance_summary(uuid, date, date, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- B1b (devam). get_org_health_roster — opsiyonel p_location (default null).
-- AYNI DROP+CREATE gerekçesi. get_development_stats'a (tek-çocuk bazlı RPC)
-- p_location EKLENMEDİ (K4 kararı — kampüs kavramı bu RPC için anlamsız,
-- p_child zaten TEK bir kampüse ait).
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.get_org_health_roster(uuid);

create function public.get_org_health_roster(p_org uuid, p_location uuid default null)
returns table (
  child_id uuid,
  first_name text,
  last_name text,
  class_id uuid,
  class_name text,
  class_color text,
  class_shift text,
  blood_type text,
  allergies text[],
  allergy_notes text,
  illnesses text[],
  diet_notes text,
  medication_notes text,
  emergency_notes text,
  special_condition text,
  riza_var boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: get_org_health_consent_status İLE AYNI üçlü (owner/admin/teacher —
  -- teacher aşağıda kendi sınıfına daraltılır).
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 5 (Blok B) — p_location kapısı: çağıranın ZATEN erişemediği bir
  -- kampüs istenirse erken 'yetkisiz'.
  if p_location is not null and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  return query
  select c.id, c.first_name, c.last_name, c.class_id,
         cl.name, cl.color, cl.shift,
         p.blood_type, p.allergies, p.allergy_notes, p.illnesses, p.diet_notes,
         p.medication_notes, p.emergency_notes, p.special_condition,
         exists (
           select 1 from consents co
           where co.organization_id = p_org
             and co.subject_type = 'child'
             and co.subject_id = c.id
             and co.consent_type = 'health_data'
             and co.granted
             and co.revoked_at is null
         )
  from children c
  left join classes cl on cl.id = c.class_id and cl.deleted_at is null
  left join child_health_profiles p on p.child_id = c.id
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and (public.role_can(v_role, 'org.admin') or c.id in (select public.current_teacher_child_ids()))
    -- Faz 3b (S5) — lokasyon filtresi (current_location_ids üyeliği).
    and c.location_id in (select public.current_location_ids(p_org))
    -- Faz 5 (Blok B) — p_location İKİNCİ, DAHA DAR süzgeç.
    and (p_location is null or c.location_id = p_location)
  order by c.first_name, c.last_name;
end;
$$;

grant execute on function public.get_org_health_roster(uuid, uuid) to authenticated, service_role;
