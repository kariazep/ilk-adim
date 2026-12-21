-- v_dashboard_stats: org başına 1 satır özet sayaç görünümü (yönetim paneli
-- dashboard'u). Kaynak: teknik-mimari.md §11.2 (dashboard kartları), Aşama 10
-- Görev 3 brief'i. security_invoker=true — RLS erişim kontrolü olarak DEVREDE:
-- teacher JWT'siyle sorgulandığında alt sorgular (children/attendance/
-- daily_reports) kendi RLS politikalarından geçer, bu yüzden sayılar teacher'ın
-- görebildiği sınıf(lar)a otomatik daralır (A9/A10 save_* fonksiyonlarındaki
-- SECURITY INVOKER ilkesiyle AYNI işbölümü — view iş kuralı içermez, yalnız
-- erişilebilir satırları toplar).

-- MVP tek pazar Türkiye: "bugün" İstanbul günüdür (org-bazlı TZ v1.1 — §6 notu).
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
                      where c3.class_id = cl.id and r2.date = (select d from bugun))
  ) as classes_without_report_today
from organizations o;

grant select on public.v_dashboard_stats to authenticated, service_role;
