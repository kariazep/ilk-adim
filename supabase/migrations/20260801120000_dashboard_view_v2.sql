-- v_dashboard_stats v2: aidat kartı kolonları (overdue_invoices + month_collected)
-- + A10 devir kenar-düzeltmesi (classes_without_report_today). Kaynak:
-- teknik-mimari.md §11.2 (dashboard kartları — aidat özeti), Aşama 11 Görev 5
-- brief'i. `create or replace view`: 20260731110000_dashboard_view.sql'deki
-- TÜM mevcut 10 kolon (organization_id + 9) AYNI ad/sırayla korunur; yeni 2
-- kolon SONA eklenir (create or replace view kısıtı: mevcut kolon adı/sırası
-- değişirse Postgres reddeder).
--
-- security_invoker=true KORUNUR (Görev 3 SQL yorumu AYNEN, üst dosyada):
-- fee_plans/invoices/payments SELECT-RLS'i owner/admin-only (20260727224120_
-- fees.sql §3) — bu yüzden overdue_invoices/month_collected teacher/parent
-- JWT'siyle sorgulandığında RLS'ten 0 satır geçer, ikisi de 0 görünür. Bu
-- view'in iş kuralı DEĞİL, RLS erişim kontrolünün doğal sonucudur (Görev 3
-- işbölümüyle AYNI ilke) — pgTAP'te DAVRANIŞ olarak test edilir, bulgu değil.
--
-- A10 devir kenar-düzeltmesi: classes_without_report_today'in `not exists`
-- dalındaki c3 (children) join'ine `and c3.deleted_at is null and c3.status =
-- 'active'` eklendi. Öncesinde bu join filtresizdi: soft-deleted (veya
-- status='left') bir çocuğa ait bugünkü bir rapor, sınıfı "raporlu" SAYIP
-- classes_without_report_today'den yanlışlıkla düşürüyordu — silinmiş
-- çocuğun raporu artık sınıfı raporlu SAYMAZ (pgTAP: Org C12 kilidi).

create or replace view public.v_dashboard_stats
with (security_invoker = true) as
with bugun as (select (now() at time zone 'Europe/Istanbul')::date as d)
select
  o.id as organization_id,
  (select count(*) from children c
    where c.organization_id = o.id and c.deleted_at is null and c.status = 'active') as active_children,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null) as class_count,
  (select count(*) from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher')) as staff_count,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'present') as today_present,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'absent') as today_absent,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'late') as today_late,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'excused') as today_excused,
  (select count(*) from daily_reports r where r.organization_id = o.id
    and r.date = (select d from bugun)) as today_reports,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null
      and exists (select 1 from children c2 where c2.class_id = cl.id
                  and c2.deleted_at is null and c2.status = 'active')
      and not exists (select 1 from daily_reports r2
                      join children c3 on c3.id = r2.child_id
                      where c3.class_id = cl.id and r2.date = (select d from bugun)
                        and c3.deleted_at is null and c3.status = 'active')
  ) as classes_without_report_today,
  (select count(*) from invoices i
    where i.organization_id = o.id and i.status = 'overdue' and i.deleted_at is null
  ) as overdue_invoices,
  (select coalesce(sum(p.amount), 0)::numeric(12,2) from payments p
    where p.organization_id = o.id
      and p.paid_at >= date_trunc('month', (select d from bugun))
      and p.paid_at < date_trunc('month', (select d from bugun)) + interval '1 month'
  ) as month_collected
from organizations o;

grant select on public.v_dashboard_stats to authenticated, service_role;
