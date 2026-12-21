-- G03 Faz 1 Görev 3 — policy merkezileştirme B (davranış-koruyucu; spec §2):
-- kalan şema + storage policy'lerindeki literal rol-listesi ('owner','admin'
-- vb.) policy gövdelerini public.role_can() çağrısına taşır. Rol kümeleri
-- DEĞİŞMEDİ — yalnız R1 kalıbına (public.role_can(public.current_role(...)
-- / coalesce(...), '<ANAHTAR>')) geçti.
--
-- GERİ ALMA: her DROP/CREATE çifti için orijinal tanımı kaynağından geri
-- yükle (kaynaklar: 20260803110000_kura_sema.sql:179-207,
-- 20260804100000_kura_tutanak_bucket.sql:27-31, 20260729100000_
-- onboarding.sql:116-135, 20260730100000_children.sql:330-355,
-- 20260729200000_staff_classes.sql:11-19, 20260804110000_consents.sql:78-82,
-- 20260804220414_veli_portali_sema.sql:35-36, 20260805060341_mesajlasma_
-- sema.sql:38-39, 20260805120000_medya_sema.sql:52-53, 20260805130000_
-- takvim_sema.sql:44-56, 20260805140000_duyuru_sablonlari.sql:36-49,
-- 20260805160000_saglik_sema.sql:69-70, 20260805190000_ilac_sema.sql:67-68,
-- 20260805200000_gelisim_sema.sql:89-90, 20260805210000_evrak_sema.sql:74-75,
-- 20260806110000_mazeret_sema.sql:113-114, 20260806120000_kisiler_sema.sql:
-- 97-98, 20260806130000_personel_sema.sql:76-77, 20260806150000_izin_sema.sql:
-- 92-93, 20260806160000_servis_sema.sql:119-120, 20260806180000_gider_sema.sql:
-- 161-165, 20260806190000_iletisim_logu_sema.sql:93-94). Örnek:
--   drop policy "consents_select" on consents;
--   create policy "consents_select" on consents
--     for select using (
--       organization_id in (select public.current_org_ids())
--       and public.current_role(organization_id) in ('owner','admin')
--     );
--
-- NOT — brief eşleme tablosunun 1. satırı, 20260727225357_lottery.sql:
-- 83,89,95 (applications_select, lottery_draws_select, lottery_results_
-- select) bu migration'da YOK: o üç policy'nin tabloları (applications,
-- lottery_draws, lottery_results) 20260803110000_kura_sema.sql satır 61'de
-- `drop table if exists lottery_results, lottery_draws, applications cascade;`
-- ile SİLİNİP aynı/yeni adlarla YENİDEN yaratıldı (lottery_draws kavramsal
-- olarak lotteries'e taşındı; applications/lottery_results aynı adla ama
-- YENİ tablo nesnesi olarak). cascade, eski üç policy'yi tabloyla BİRLİKTE
-- sildi — bu yüzden DB'de artık MEVCUT DEĞİLLER; `drop policy` denemesi
-- "policy does not exist" ile patlardı (davranış değişikliği değil, ölü
-- kaynak). Güncel (canlı) karşılıkları hemen aşağıdaki kura_sema.sql
-- bölümündeki 5 policy'dir — yalnız onlar dönüştürülür. Emsal:
-- 20260808110000_merkez_policyler_a.sql'deki subscriptions_select NOT'u
-- (aynı "kaynak güncel değil, canlı tanımı dönüştür" ilkesi).

-- ════════════════════════════════════════════════════════════════════
-- 20260803110000_kura_sema.sql — kura tabloları (5 policy) → lottery.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "applications_select" on applications;
create policy "applications_select" on applications
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage') );

drop policy "lotteries_select" on lotteries;
create policy "lotteries_select" on lotteries
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage') );

drop policy "lottery_snapshots_select" on lottery_snapshots;
create policy "lottery_snapshots_select" on lottery_snapshots
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage') );

drop policy "lottery_results_select" on lottery_results;
create policy "lottery_results_select" on lottery_results
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage') );

drop policy "distributions_select" on distributions;
create policy "distributions_select" on distributions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage') );

-- ════════════════════════════════════════════════════════════════════
-- 20260804100000_kura_tutanak_bucket.sql — storage (tutanak) → lottery.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "documents_select" on storage.objects;
create policy "documents_select" on storage.objects
  for select using (
    bucket_id = 'documents'
    and public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'lottery.manage')
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260729100000_onboarding.sql — storage (org-logos, 3 policy) → org.settings
-- ════════════════════════════════════════════════════════════════════

drop policy "org_logos_insert" on storage.objects;
create policy "org_logos_insert" on storage.objects
  for insert with check (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.role_can(public.current_role((storage.foldername(name))[1]::uuid), 'org.settings')
  );

drop policy "org_logos_update" on storage.objects;
create policy "org_logos_update" on storage.objects
  for update using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.role_can(public.current_role((storage.foldername(name))[1]::uuid), 'org.settings')
  );

drop policy "org_logos_delete" on storage.objects;
create policy "org_logos_delete" on storage.objects
  for delete using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.role_can(public.current_role((storage.foldername(name))[1]::uuid), 'org.settings')
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260730100000_children.sql — storage (çocuk fotoğrafı, 4 policy) → child.create
-- ════════════════════════════════════════════════════════════════════

drop policy "child_photos_select" on storage.objects;
create policy "child_photos_select" on storage.objects
  for select using (
    bucket_id = 'child-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );

drop policy "child_photos_insert" on storage.objects;
create policy "child_photos_insert" on storage.objects
  for insert with check (
    bucket_id = 'child-photos'
    and public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
  );

drop policy "child_photos_update" on storage.objects;
create policy "child_photos_update" on storage.objects
  for update using (
    bucket_id = 'child-photos'
    and public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
  );

drop policy "child_photos_delete" on storage.objects;
create policy "child_photos_delete" on storage.objects
  for delete using (
    bucket_id = 'child-photos'
    and public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260729200000_staff_classes.sql — classes ek policy → class.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "classes_select" on classes;
create policy "classes_select" on classes
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.role_can(public.current_role(organization_id), 'class.manage')
      or id in (select public.current_teacher_class_ids())
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260804110000_consents.sql — consents select → org.admin (org.privacy
-- DEĞİL — kaynak satırda küme owner+admin, owner-only DEĞİL)
-- ════════════════════════════════════════════════════════════════════

drop policy "consents_select" on consents;
create policy "consents_select" on consents
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260804220414_veli_portali_sema.sql — veli portal tablosu → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "kvkk_requests_staff_select" on kvkk_requests;
create policy kvkk_requests_staff_select on kvkk_requests for select
  using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805060341_mesajlasma_sema.sql — mesaj tablosu admin-görünümü → messages.center
-- ════════════════════════════════════════════════════════════════════

drop policy "message_threads_staff_select" on message_threads;
create policy message_threads_staff_select on message_threads for select
  using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'messages.center') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805120000_medya_sema.sql — medya → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "media_items_staff_select" on media_items;
create policy media_items_staff_select on media_items for select
  using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805130000_takvim_sema.sql — events yazma → calendar.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "events_insert" on events;
create policy "events_insert" on events
  for insert with check (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
    and created_by = auth.uid()
  );

drop policy "events_update" on events;
create policy "events_update" on events
  for update using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
  );

drop policy "events_delete" on events;
create policy "events_delete" on events
  for delete using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260805140000_duyuru_sablonlari.sql — şablon (üçlü → announcement.publish;
-- ikili → org.admin)
-- ════════════════════════════════════════════════════════════════════

drop policy "announcement_templates_select" on announcement_templates;
create policy "announcement_templates_select" on announcement_templates
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'announcement.publish')
  );

drop policy "announcement_templates_insert" on announcement_templates;
create policy "announcement_templates_insert" on announcement_templates
  for insert with check (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'announcement.publish')
    and created_by = auth.uid()
  );

drop policy "announcement_templates_delete" on announcement_templates;
create policy "announcement_templates_delete" on announcement_templates
  for delete using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    or created_by = auth.uid()
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260805160000_saglik_sema.sql — sağlık select → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "child_health_profiles_staff_select" on child_health_profiles;
create policy "child_health_profiles_staff_select" on child_health_profiles
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805190000_ilac_sema.sql — ilaç select → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "medication_logs_staff_select" on medication_logs;
create policy "medication_logs_staff_select" on medication_logs
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805200000_gelisim_sema.sql — gelişim select → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "development_reports_staff_select" on development_reports;
create policy "development_reports_staff_select" on development_reports
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260805210000_evrak_sema.sql — evrak select → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "child_documents_staff_select" on child_documents;
create policy "child_documents_staff_select" on child_documents
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806110000_mazeret_sema.sql — mazeret select → org.admin
-- ════════════════════════════════════════════════════════════════════

drop policy "absence_notices_staff_select" on absence_notices;
create policy "absence_notices_staff_select" on absence_notices
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806120000_kisiler_sema.sql — kişiler select → contacts.approve
-- ════════════════════════════════════════════════════════════════════

drop policy "child_contacts_staff_select" on child_contacts;
create policy "child_contacts_staff_select" on child_contacts
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'contacts.approve') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806130000_personel_sema.sql — personel select → staff.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "staff_members_admin_select" on staff_members;
create policy "staff_members_admin_select" on staff_members
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'staff.manage') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806150000_izin_sema.sql — izin select → leave.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "staff_leaves_admin_select" on staff_leaves;
create policy "staff_leaves_admin_select" on staff_leaves
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'leave.manage') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806160000_servis_sema.sql — servis select → transport.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "service_routes_admin_select" on service_routes;
create policy "service_routes_admin_select" on service_routes
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'transport.manage') );

-- ════════════════════════════════════════════════════════════════════
-- 20260806180000_gider_sema.sql — expenses_admin_select → expense.manage
-- ════════════════════════════════════════════════════════════════════

drop policy "expenses_admin_select" on expenses;
create policy "expenses_admin_select" on expenses
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'expense.manage')
    and deleted_at is null
  );

-- ════════════════════════════════════════════════════════════════════
-- 20260806190000_iletisim_logu_sema.sql — iletişim logu select → reminders.use
-- ════════════════════════════════════════════════════════════════════

drop policy "communication_logs_admin_select" on communication_logs;
create policy "communication_logs_admin_select" on communication_logs
  for select using ( public.role_can(coalesce(public.current_role(organization_id), ''), 'reminders.use') );
