-- G20 Faz 2 (B bloğu) — Katman A'daki 19 tablonun owner/admin/teacher/
-- accounting RLS dallarına `location_id in (select public.current_location_
-- ids(organization_id))` koşulu AND'lenir. Mekanik dönüşüm: her policy için
-- `drop policy; create policy` — GÖVDE AYNEN korunur, tek ekleme lokasyon
-- koşulu. Davranış değişikliği YOK: rol kümesi, `role_can` anahtarı,
-- `deleted_at`/`published_at`/`status`/`created_by = auth.uid()` koşulları
-- hiçbiri değişmiyor.
--
-- 44 policy dönüşür (grep kanıtı: bu dosyada `current_location_ids` geçen
-- `create policy` sayısı = 44):
--   • 39 policy DÜZ AND (Grup 1 — veli/parent dalı YOK, tüm gövdeye AND).
--   • 5 policy CERRAHİ (Grup 2 — gövdede veli/parent dalı GÖMÜLÜ:
--     children_select/attendance_select/daily_reports_select/events_select/
--     announcements_select). Lokasyon koşulu YALNIZ personel dallarına
--     girer — tüm gövdeye AND'lenirse veli hiçbir şey göremez (plan §Faz 0
--     "Veli kilidi" anti-pattern'i, docs/plans/20-lokasyon.md).
-- 8 policy'ye (Grup 3 — yalnız guardian/veli erişimini taşıyan, kendi ayrı
-- policy nesnesi olan SELECT'ler; classes/invoices/payments/medication_logs/
-- development_reports/absence_notices/media_items/service_routes tablolarının
-- her birinde birer tane) HİÇ DOKUNULMAZ — adları bu dosyada hiç GEÇMEZ (grep
-- kanıtı: 0; isim listesi için plan §Faz 0 / görev kartı Grup 3 bölümüne bkz.).
--
-- Not (dead-code çakışması — B4, çözülmüş): 20260727225357_lottery.sql'in
-- applications_select/lottery_draws_select/lottery_results_select policy'leri
-- ÖLÜ — o tablolar 20260803110000_kura_sema.sql:61
-- `drop table if exists lottery_results, lottery_draws, applications cascade;`
-- ile yıkılıp yeniden kurulmuş; lottery_draws artık HİÇ YOK. Geçerli
-- applications_select/lotteries_select tanımları merkez_policyler_b.sql'den
-- alınır (20260808120000_merkez_policyler_b.sql:1-41'deki AYNI "kaynak
-- güncel değil, canlı tanımı dönüştür" ilkesi).
--
-- Kaynak: G20 Faz 2 görev kartı (Opus) B bölümü + docs/plans/20-lokasyon.md
-- Faz 2 madde 5. GERİ ALMA: her DROP/CREATE çifti için orijinal (lokasyon
-- koşulsuz) tanım aşağıdaki dosya:satır kaynağından geri yüklenir (kalıp:
-- 20260808110000_merkez_policyler_a.sql:7-12). Kaynak haritası:
--   classes_select                        20260808120000_merkez_policyler_b.sql:155-163
--   classes_write/update/delete           20260808110000_merkez_policyler_a.sql:43-52
--   children_insert/update/delete         merkez_policyler_a.sql:72-81
--   children_select (cerrahi)             merkez_policyler_a.sql:63-69
--   attendance_insert/update/delete       merkez_policyler_a.sql:140-158
--   attendance_select (cerrahi)           merkez_policyler_a.sql:131-137
--   daily_reports_insert/update/delete    merkez_policyler_a.sql:171-189
--   daily_reports_select (cerrahi)        merkez_policyler_a.sql:161-168
--   announcements_insert/update/delete    merkez_policyler_a.sql:200-215
--   announcements_select (cerrahi)        merkez_policyler_a.sql:191-197
--   fee_plans_select/invoices_select/
--     payments_select                     merkez_policyler_a.sql:229-244
--   applications_select/lotteries_select  20260808120000_merkez_policyler_b.sql:47-57
--   events_insert/update/delete           merkez_policyler_b.sql:206-222
--   events_select (cerrahi)               20260805130000_takvim_sema.sql:40-43
--   media_items_staff_select              merkez_policyler_b.sql:198-199
--   media_items_teacher_select            20260805120000_medya_sema.sql:55-57
--   medication_logs_staff_select          merkez_policyler_b.sql:262-263
--   medication_logs_teacher_select        20260805190000_ilac_sema.sql:70-74
--   development_reports_staff_select      merkez_policyler_b.sql:270-271
--   development_reports_teacher_select    20260805200000_gelisim_sema.sql:92-96
--   absence_notices_staff_select          merkez_policyler_b.sql:286-287
--   absence_notices_teacher_select        20260806110000_mazeret_sema.sql:116-120
--   staff_members_admin_select            merkez_policyler_b.sql:302-303
--   staff_members_teacher_select          20260806130000_personel_sema.sql:79-80
--   service_routes_admin_select           merkez_policyler_b.sql:318-319
--   service_routes_teacher_select         20260806160000_servis_sema.sql:122-123
--   expenses_admin_select                 merkez_policyler_b.sql:326-330
--   communication_logs_admin_select       merkez_policyler_b.sql:337-338
--   communication_logs_teacher_select     20260806190000_iletisim_logu_sema.sql:96-97
-- Örnek (aynı kalıp — geri almak için lokasyon koşulunu çıkar):
--   drop policy "classes_select" on classes;
--   create policy "classes_select" on classes
--     for select using (
--       organization_id in (select public.current_org_ids())
--       and ( public.role_can(public.current_role(organization_id), 'class.manage')
--             or id in (select public.current_teacher_class_ids()) )
--     );

-- ════════════════════════════════════════════════════════════════════
-- Grup 1 — DÜZ AND (39 policy, veli dalı yok).
-- ════════════════════════════════════════════════════════════════════

-- classes (kaynak: 20260808120000_merkez_policyler_b.sql:155-163 + 20260808110000_merkez_policyler_a.sql:43-52)
drop policy "classes_select" on classes;
create policy "classes_select" on classes
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.role_can(public.current_role(organization_id), 'class.manage')
      or id in (select public.current_teacher_class_ids())
    )
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "classes_write" on classes;
create policy "classes_write" on classes
  for insert with check (
    public.role_can(public.current_role(organization_id), 'class.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "classes_update" on classes;
create policy "classes_update" on classes
  for update using (
    public.role_can(public.current_role(organization_id), 'class.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "classes_delete" on classes;
create policy "classes_delete" on classes
  for delete using (
    public.role_can(public.current_role(organization_id), 'class.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- children (kaynak: 20260808110000_merkez_policyler_a.sql:72-81; children_select cerrahi, Grup 2'de)
drop policy "children_insert" on children;
create policy "children_insert" on children
  for insert with check (
    public.role_can(public.current_role(organization_id), 'child.create')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "children_update" on children;
create policy "children_update" on children
  for update using (
    public.role_can(public.current_role(organization_id), 'child.create')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "children_delete" on children;
create policy "children_delete" on children
  for delete using (
    public.role_can(public.current_role(organization_id), 'child.create')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- attendance (kaynak: 20260808110000_merkez_policyler_a.sql:140-158; attendance_select cerrahi, Grup 2'de)
drop policy "attendance_insert" on attendance;
create policy "attendance_insert" on attendance
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or class_id in (select public.current_teacher_class_ids()) )
    and recorded_by = auth.uid()
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "attendance_update" on attendance;
create policy "attendance_update" on attendance
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or class_id in (select public.current_teacher_class_ids()) )
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "attendance_delete" on attendance;
create policy "attendance_delete" on attendance
  for delete using (
    public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- daily_reports (kaynak: 20260808110000_merkez_policyler_a.sql:171-189; daily_reports_select cerrahi, Grup 2'de)
drop policy "daily_reports_insert" on daily_reports;
create policy "daily_reports_insert" on daily_reports
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids()) )
    and created_by = auth.uid()
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "daily_reports_update" on daily_reports;
create policy "daily_reports_update" on daily_reports
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or child_id in (select public.current_teacher_child_ids()) )
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "daily_reports_delete" on daily_reports;
create policy "daily_reports_delete" on daily_reports
  for delete using (
    public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- announcements (kaynak: 20260808110000_merkez_policyler_a.sql:200-215; announcements_select cerrahi, Grup 2'de)
drop policy "announcements_insert" on announcements;
create policy "announcements_insert" on announcements
  for insert with check (
    public.role_can(public.current_role(organization_id), 'announcement.publish')
    and created_by = auth.uid()
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "announcements_update" on announcements;
create policy "announcements_update" on announcements
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin') or created_by = auth.uid() )
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "announcements_delete" on announcements;
create policy "announcements_delete" on announcements
  for delete using (
    public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- fee_plans / invoices / payments (kaynak: 20260808110000_merkez_policyler_a.sql:229-244)
drop policy "fee_plans_select" on fee_plans;
create policy "fee_plans_select" on fee_plans
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage')
    and location_id in (select public.current_location_ids(organization_id)) );

drop policy "invoices_select" on invoices;
create policy "invoices_select" on invoices
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage')
    and location_id in (select public.current_location_ids(organization_id)) );

drop policy "payments_select" on payments;
create policy "payments_select" on payments
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'fees.manage')
    and location_id in (select public.current_location_ids(organization_id)) );

-- applications / lotteries (kaynak: 20260808120000_merkez_policyler_b.sql:47-57)
drop policy "applications_select" on applications;
create policy "applications_select" on applications
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage')
    and location_id in (select public.current_location_ids(organization_id)) );

drop policy "lotteries_select" on lotteries;
create policy "lotteries_select" on lotteries
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'lottery.manage')
    and location_id in (select public.current_location_ids(organization_id)) );

-- events (kaynak: 20260808120000_merkez_policyler_b.sql:206-222; events_select cerrahi, Grup 2'de)
drop policy "events_insert" on events;
create policy "events_insert" on events
  for insert with check (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
    and created_by = auth.uid()
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "events_update" on events;
create policy "events_update" on events
  for update using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "events_delete" on events;
create policy "events_delete" on events
  for delete using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'calendar.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

-- media_items (kaynak: merkez_policyler_b.sql:198-199 + 20260805120000_medya_sema.sql:55-57)
drop policy "media_items_staff_select" on media_items;
create policy media_items_staff_select on media_items for select
  using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "media_items_teacher_select" on media_items;
create policy media_items_teacher_select on media_items for select
  using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and class_id in (select public.current_teacher_class_ids())
    and location_id in (select public.current_location_ids(organization_id))
  );

-- medication_logs (kaynak: merkez_policyler_b.sql:262-263 + 20260805190000_ilac_sema.sql:70-74)
drop policy "medication_logs_staff_select" on medication_logs;
create policy "medication_logs_staff_select" on medication_logs
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "medication_logs_teacher_select" on medication_logs;
create policy "medication_logs_teacher_select" on medication_logs
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
    and location_id in (select public.current_location_ids(organization_id))
  );

-- development_reports (kaynak: merkez_policyler_b.sql:270-271 + 20260805200000_gelisim_sema.sql:92-96)
drop policy "development_reports_staff_select" on development_reports;
create policy "development_reports_staff_select" on development_reports
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "development_reports_teacher_select" on development_reports;
create policy "development_reports_teacher_select" on development_reports
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
    and location_id in (select public.current_location_ids(organization_id))
  );

-- absence_notices (kaynak: merkez_policyler_b.sql:286-287 + 20260806110000_mazeret_sema.sql:116-120)
drop policy "absence_notices_staff_select" on absence_notices;
create policy "absence_notices_staff_select" on absence_notices
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "absence_notices_teacher_select" on absence_notices;
create policy "absence_notices_teacher_select" on absence_notices
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
    and location_id in (select public.current_location_ids(organization_id))
  );

-- staff_members (kaynak: merkez_policyler_b.sql:302-303 + 20260806130000_personel_sema.sql:79-80)
drop policy "staff_members_admin_select" on staff_members;
create policy "staff_members_admin_select" on staff_members
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'staff.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "staff_members_teacher_select" on staff_members;
create policy "staff_members_teacher_select" on staff_members
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and location_id in (select public.current_location_ids(organization_id))
  );

-- service_routes (kaynak: merkez_policyler_b.sql:318-319 + 20260806160000_servis_sema.sql:122-123)
drop policy "service_routes_admin_select" on service_routes;
create policy "service_routes_admin_select" on service_routes
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'transport.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "service_routes_teacher_select" on service_routes;
create policy "service_routes_teacher_select" on service_routes
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and location_id in (select public.current_location_ids(organization_id))
  );

-- expenses (kaynak: merkez_policyler_b.sql:326-330 — `and deleted_at is null` KORUNUR)
drop policy "expenses_admin_select" on expenses;
create policy "expenses_admin_select" on expenses
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'expense.manage')
    and deleted_at is null
    and location_id in (select public.current_location_ids(organization_id))
  );

-- communication_logs (kaynak: merkez_policyler_b.sql:337-338 + 20260806190000_iletisim_logu_sema.sql:96-97)
drop policy "communication_logs_admin_select" on communication_logs;
create policy "communication_logs_admin_select" on communication_logs
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'reminders.use')
    and location_id in (select public.current_location_ids(organization_id))
  );

drop policy "communication_logs_teacher_select" on communication_logs;
create policy "communication_logs_teacher_select" on communication_logs
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and location_id in (select public.current_location_ids(organization_id))
  );

-- ════════════════════════════════════════════════════════════════════
-- Grup 2 — CERRAHİ (5 policy). Gövdede veli/parent dalı GÖMÜLÜ; lokasyon
-- koşulu YALNIZ personel dallarına girer (plan §Faz 0 "Veli kilidi").
-- ════════════════════════════════════════════════════════════════════

-- children_select (eski: merkez_policyler_a.sql:63-69)
drop policy "children_select" on children;
create policy "children_select" on children
  for select using (
    organization_id in (select public.current_org_ids())
    and ( ( public.role_can(public.current_role(organization_id), 'org.admin')
            and location_id in (select public.current_location_ids(organization_id)) )
          or ( id in (select public.current_teacher_child_ids())
               and location_id in (select public.current_location_ids(organization_id)) )
          or id in (select public.current_guardian_child_ids()) )   -- VELİ DALI: lokasyon koşulu YOK
  );

-- attendance_select (eski: merkez_policyler_a.sql:131-137)
drop policy "attendance_select" on attendance;
create policy "attendance_select" on attendance
  for select using (
    organization_id in (select public.current_org_ids())
    and ( ( public.role_can(public.current_role(organization_id), 'org.admin')
            and location_id in (select public.current_location_ids(organization_id)) )
          or ( class_id in (select public.current_teacher_class_ids())
               and location_id in (select public.current_location_ids(organization_id)) )
          or child_id in (select public.current_guardian_child_ids()) )   -- VELİ DALI: dokunulmadı
  );

-- daily_reports_select (eski: merkez_policyler_a.sql:161-168)
drop policy "daily_reports_select" on daily_reports;
create policy "daily_reports_select" on daily_reports
  for select using (
    organization_id in (select public.current_org_ids())
    and ( ( public.role_can(public.current_role(organization_id), 'org.admin')
            and location_id in (select public.current_location_ids(organization_id)) )
          or ( child_id in (select public.current_teacher_child_ids())
               and location_id in (select public.current_location_ids(organization_id)) )
          or ( child_id in (select public.current_guardian_child_ids())
               and published_at is not null ) )   -- VELİ DALI: TASLAK VELİYE ASLA kuralı AYNEN
  );

-- events_select (eski: 20260805130000_takvim_sema.sql:40-43)
-- Bu policy rol AYRIMI YAPMIYOR (tüm org üyeleri, veli DAHİL). Veliyi açıkça
-- muaf tutuyoruz; velinin lokasyon bazlı takvim daraltması ÇOCUK-TÜREVLİ
-- olacağı için Faz 2 kapsamı DIŞINDA (sonraki faza devir notu).
drop policy "events_select" on events;
create policy "events_select" on events
  for select using (
    organization_id in (select public.current_org_ids())
    and ( coalesce(public.current_role(organization_id), '') = 'parent'
          or location_id in (select public.current_location_ids(organization_id)) )
  );

-- announcements_select (eski: merkez_policyler_a.sql:192-197)
-- İkinci dal (published_at is not null) veliyi VE öğretmeni kapsıyor; veli
-- muafiyeti events_select ile AYNI kalıpla veriliyor.
drop policy "announcements_select" on announcements;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.role_can(public.current_role(organization_id), 'org.admin')
          or published_at is not null )
    and ( coalesce(public.current_role(organization_id), '') = 'parent'
          or location_id in (select public.current_location_ids(organization_id)) )
  );

-- ════════════════════════════════════════════════════════════════════
-- Grup 3 — HİÇ DOKUNULMAZ (8 guardian/veli SELECT policy'si — classes,
-- invoices, payments, medication_logs, development_reports, absence_notices,
-- media_items, service_routes tablolarının her birinde birer tane). Bu
-- dosyada hiçbir DROP/CREATE POLICY ifadesi taşımazlar; isimleri de bu
-- dosyada hiç GEÇMEZ (görev kartının Grup 3 listesine bkz.).
-- ════════════════════════════════════════════════════════════════════
