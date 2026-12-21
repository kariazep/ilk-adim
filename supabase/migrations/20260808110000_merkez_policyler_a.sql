-- G03 Faz 1 Görev 2 — policy merkezileştirme A (davranış-koruyucu; spec §2):
-- platform/domain_core/operations/fees katmanlarındaki literal rol-listesi
-- ('owner','admin' vb.) policy gövdelerini public.role_can() çağrısına
-- taşır. Rol kümeleri DEĞİŞMEDİ — yalnız R1 kalıbına (public.role_can(
-- public.current_role(...), '<ANAHTAR>')) geçti.
--
-- GERİ ALMA: her DROP/CREATE çifti için orijinal tanımı kaynağından geri
-- yükle (kaynaklar: platform.sql:179-213, domain_core.sql:132-195,
-- operations.sql:98-174, fees.sql:73-89). Örnek:
--   drop policy "organizations_update" on organizations;
--   create policy "organizations_update" on organizations
--     for update using ( public.current_role(id) in ('owner','admin') );
--
-- NOT — subscriptions_select KASITLI OLARAK bu migration'da YOK: brief
-- Adım 1'in ⚠ satırı gereği güncel gövde 20260804140000_subscriptions_
-- select_genisletme.sql'de okundu — o migration rol koşulunu TAMAMEN
-- KALDIRDI (organizations_select ile aynı kalıba hizalandı, yalnız
-- `organization_id in (select public.current_org_ids())`). Dönüştürülecek
-- literal rol-listesi YOK; bu satır için R1 uygulanamaz, policy dokunulmadan
-- bırakıldı (25_subscriptions_select_genisletme.sql testi #6 bu güncel
-- davranışı ["politika artık rol KOŞULU TAŞIMIYOR"] doğrular).

-- ════════════════════════════════════════════════════════════════════
-- platform.sql
-- ════════════════════════════════════════════════════════════════════

drop policy "organizations_update" on organizations;
create policy "organizations_update" on organizations
  for update using ( public.role_can(public.current_role(id), 'org.settings') );

drop policy "invitations_select" on invitations;
create policy "invitations_select" on invitations
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'member.invite')
  );

-- ════════════════════════════════════════════════════════════════════
-- domain_core.sql
-- ════════════════════════════════════════════════════════════════════

drop policy "classes_write" on classes;
create policy "classes_write" on classes
  for insert with check ( public.role_can(public.current_role(organization_id), 'class.manage') );

drop policy "classes_update" on classes;
create policy "classes_update" on classes
  for update using ( public.role_can(public.current_role(organization_id), 'class.manage') );

drop policy "classes_delete" on classes;
create policy "classes_delete" on classes
  for delete using ( public.role_can(public.current_role(organization_id), 'class.manage') );

drop policy "class_teachers_insert" on class_teachers;
create policy "class_teachers_insert" on class_teachers
  for insert with check ( public.role_can(public.current_role(organization_id), 'class.manage') );

drop policy "class_teachers_delete" on class_teachers;
create policy "class_teachers_delete" on class_teachers
  for delete using ( public.role_can(public.current_role(organization_id), 'class.manage') );

drop policy "children_select" on children;
create policy "children_select" on children
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or id in (select public.current_teacher_child_ids())
          or id in (select public.current_guardian_child_ids()) )
  );

drop policy "children_insert" on children;
create policy "children_insert" on children
  for insert with check ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "children_update" on children;
create policy "children_update" on children
  for update using ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "children_delete" on children;
create policy "children_delete" on children
  for delete using ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "guardians_select" on guardians;
create policy "guardians_select" on guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or user_id = auth.uid()
          or id in (select cg.guardian_id from child_guardians cg
                    where cg.child_id in (select public.current_teacher_child_ids())) )
  );

drop policy "guardians_insert" on guardians;
create policy "guardians_insert" on guardians
  for insert with check ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "guardians_update" on guardians;
create policy "guardians_update" on guardians
  for update using ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "guardians_delete" on guardians;
create policy "guardians_delete" on guardians
  for delete using ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "child_guardians_select" on child_guardians;
create policy "child_guardians_select" on child_guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );

drop policy "child_guardians_insert" on child_guardians;
create policy "child_guardians_insert" on child_guardians
  for insert with check ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "child_guardians_update" on child_guardians;
create policy "child_guardians_update" on child_guardians
  for update using ( public.role_can(public.current_role(organization_id), 'child.create') );

drop policy "child_guardians_delete" on child_guardians;
create policy "child_guardians_delete" on child_guardians
  for delete using ( public.role_can(public.current_role(organization_id), 'child.create') );

-- ════════════════════════════════════════════════════════════════════
-- operations.sql
-- ════════════════════════════════════════════════════════════════════

drop policy "attendance_select" on attendance;
create policy "attendance_select" on attendance
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or class_id in (select public.current_teacher_class_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );

drop policy "attendance_insert" on attendance;
create policy "attendance_insert" on attendance
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or class_id in (select public.current_teacher_class_ids()) )
    and recorded_by = auth.uid()
  );

drop policy "attendance_update" on attendance;
create policy "attendance_update" on attendance
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or class_id in (select public.current_teacher_class_ids()) )
  );

drop policy "attendance_delete" on attendance;
create policy "attendance_delete" on attendance
  for delete using ( public.role_can(public.current_role(organization_id), 'org.admin') );

drop policy "daily_reports_select" on daily_reports;
create policy "daily_reports_select" on daily_reports
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids())
          or ( child_id in (select public.current_guardian_child_ids())
               and published_at is not null ) )       -- TASLAK VELİYE ASLA (spec §11.2 #14)
  );

drop policy "daily_reports_insert" on daily_reports;
create policy "daily_reports_insert" on daily_reports
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids()) )
    and created_by = auth.uid()
  );

drop policy "daily_reports_update" on daily_reports;
create policy "daily_reports_update" on daily_reports
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids()) )
  );

drop policy "daily_reports_delete" on daily_reports;
create policy "daily_reports_delete" on daily_reports
  for delete using ( public.role_can(public.current_role(organization_id), 'org.admin') );

drop policy "announcements_select" on announcements;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or published_at is not null )
  );

drop policy "announcements_insert" on announcements;
create policy "announcements_insert" on announcements
  for insert with check (
    public.role_can(public.current_role(organization_id), 'announcement.publish')
    and created_by = auth.uid()
  );

drop policy "announcements_update" on announcements;
create policy "announcements_update" on announcements
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin') or created_by = auth.uid() )
  );

drop policy "announcements_delete" on announcements;
create policy "announcements_delete" on announcements
  for delete using ( public.role_can(public.current_role(organization_id), 'org.admin') );

drop policy "audit_log_select" on audit_log;
create policy "audit_log_select" on audit_log
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- fees.sql
-- ════════════════════════════════════════════════════════════════════

drop policy "fee_plans_select" on fee_plans;
create policy "fee_plans_select" on fee_plans
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage') );

drop policy "invoices_select" on invoices;
create policy "invoices_select" on invoices
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage') );

drop policy "payments_select" on payments;
create policy "payments_select" on payments
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage') );
