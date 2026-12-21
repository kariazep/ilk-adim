-- G20 Faz 1 — locations.manage izni role_can matrisine eklendi.
-- packages/shared/src/permissions.ts ile SENKRON: owner/admin kapsamlı
-- 'locations.manage' anahtarı — locations/user_locations tablolarının
-- INSERT/UPDATE(/DELETE) RLS policy'leri (20260811100000_g20_lokasyon_
-- temel.sql) bu anahtarı doğrudan çağırır (görsel kapı + DB kapısı AYNI
-- anahtar). organization_members.role CHECK'ine DOKUNULMADI, enum/rol
-- listesi DEĞİŞMEDİ.
-- GERİ ALMA:
--   Önceki tanım supabase/migrations/20260808160000_muhasebe_matris.sql'deki
--   gövdedir (locations.manage anahtarı yok) — oradan CREATE OR REPLACE ile
--   geri yükle:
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
--       when 'fees.manage'          then p_role in ('owner','admin','accounting')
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
--       when 'expense.manage'       then p_role in ('owner','admin','accounting')
--       when 'reminders.use'        then p_role in ('owner','admin','accounting')
--       when 'org.admin'            then p_role in ('owner','admin')
--       when 'org.staff'            then p_role in ('owner','admin','teacher')
--       when 'children.finance'     then p_role in ('owner','admin','accounting')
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
    when 'locations.manage'     then p_role in ('owner','admin')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;
