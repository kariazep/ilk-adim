-- G03 Faz 2 Görev 8 — accounting (Muhasebe) rolü: role_can matrisine ekleme.
-- packages/shared/src/permissions.ts ile SENKRON (spec §3 pozitif liste):
-- fees.manage/expense.manage/reminders.use'a 'accounting' eklendi; yeni
-- 'children.finance' anahtarı (dar öğrenci listesi RPC kapısı, spec §4).
-- org.admin/org.staff BİLEREK DEĞİŞMEDİ — muhasebe bu genel kapılardan GEÇEMEZ.
-- GERİ ALMA:
--   Önceki tanım supabase/migrations/20260808100000_role_can.sql'deki
--   gövdedir (fees.manage/expense.manage/reminders.use yalnız owner/admin,
--   children.finance anahtarı yok) — oradan CREATE OR REPLACE ile geri yükle:
--   create or replace function public.role_can(p_role text, p_permission text)
--   returns boolean language sql stable as $$
--     select case p_permission
--       when 'org.settings'         then p_role in ('owner','admin')
--       when 'org.subscription'     then p_role = 'owner'
--       when 'org.privacy'          then p_role = 'owner'
--       when 'member.invite'        then p_role in ('owner','admin')
--       when 'child.create'         then p_role in ('owner','admin')
--       when 'child.view'           then p_role in ('owner','admin','teacher','parent')
--       when 'class.manage'         then p_role in ('owner','admin')
--       when 'attendance.take'      then p_role in ('owner','admin','teacher')
--       when 'attendance.history'   then p_role in ('owner','admin')
--       when 'report.write'         then p_role in ('owner','admin','teacher')
--       when 'announcement.publish' then p_role in ('owner','admin','teacher')
--       when 'fees.manage'          then p_role in ('owner','admin')
--       when 'lottery.manage'       then p_role in ('owner','admin')
--       when 'assistant.use'        then p_role in ('owner','admin')
--       when 'messages.center'      then p_role in ('owner','admin')
--       when 'calendar.manage'      then p_role in ('owner','admin')
--       when 'health.manage'        then p_role in ('owner','admin','teacher')
--       when 'documents.manage'     then p_role in ('owner','admin','teacher')
--       when 'absence.resolve'      then p_role in ('owner','admin','teacher')
--       when 'contacts.approve'     then p_role in ('owner','admin')
--       when 'staff.manage'         then p_role in ('owner','admin')
--       when 'leave.manage'         then p_role in ('owner','admin')
--       when 'transport.manage'     then p_role in ('owner','admin')
--       when 'expense.manage'       then p_role in ('owner','admin')
--       when 'reminders.use'        then p_role in ('owner','admin')
--       when 'org.admin'            then p_role in ('owner','admin')
--       when 'org.staff'            then p_role in ('owner','admin','teacher')
--       else false
--     end;
--   $$;
create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role = 'owner'
    when 'member.invite'        then p_role in ('owner','admin')
    when 'child.create'         then p_role in ('owner','admin')
    when 'child.view'           then p_role in ('owner','admin','teacher','parent')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin','teacher')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin','teacher')
    when 'announcement.publish' then p_role in ('owner','admin','teacher')
    when 'fees.manage'          then p_role in ('owner','admin','accounting')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'assistant.use'        then p_role in ('owner','admin')
    when 'messages.center'      then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin','teacher')
    when 'documents.manage'     then p_role in ('owner','admin','teacher')
    when 'absence.resolve'      then p_role in ('owner','admin','teacher')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin','accounting')
    when 'reminders.use'        then p_role in ('owner','admin','accounting')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin','teacher')
    when 'children.finance'     then p_role in ('owner','admin','accounting')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;
