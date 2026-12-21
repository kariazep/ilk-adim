-- 20261209100000_y5_ogretmen_muhasebe_erisimi.sql — Y5-3: öğretmen ve muhasebe erişimi veritabanından kalkar
--
-- Amaç: yerel tek yöneticili uygulamada öğretmen ve muhasebe hesabı yoktur (K-Y5-9). Öğretmen ve muhasebe
-- üyeliğinin veritabanında gördüğü ve yaptığı her şey düşer; yönetici (owner / admin) için hiçbir davranış değişmez.
--   (1) F2 — 15 adlı öğretmen politikası DÜŞER (`…_teacher_select`).
--   (2) F3 — 15 karma politika (public 10 + storage 5) öğretmen `or` dalı olmadan yeniden yazılır (drop + create).
--       Yönetici dalı ve kampüs süzgeci harfi harfine durur (K-Y5-12); `to` yan tümcesi yazılmaz (roller {public}).
--   (3) F4 — her üyeye açık 5 okuma politikası yönetici kapısına iner: class_teachers_select, org_members_select,
--       profiles_select, announcements_select, events_select. Rol dışı üye yalnız kendi üyelik ve profil satırını
--       görür; politikalarda `'parent'` sabiti kalmaz.
--   (4) F5 — 16 işlev öğretmen / muhasebe dalı olmadan yeniden yazılır:
--       delete_bulletin, publish_bulletin, save_daily_bulletin, get_missing_photo_consents: `if v_role = 'teacher'`
--         sınıf denetimi çıktı; kampüs denetimi koşulsuz.
--       log_medication, resolve_absence_notice, save_health_profile, set_child_document: "teacher yalnız kendi
--         sınıfı" bloğu çıktı.
--       get_child_health_summary: `elsif v_role = 'teacher' …` dalı çıktı.
--       get_document_compliance, get_registration_form_data: `and (v_role <> 'teacher' or c.id in (…))` satırı çıktı.
--       get_org_health_consent_status: satır süzgeci yalnız `v_role in ('owner', 'admin')`.
--       get_org_health_roster, log_pii_view (child_document dalı): süzgeç yalnız `role_can(v_role, 'org.admin')`.
--       get_pending_counts: `teacher` ve `accounting` dalları çıktı; yönetici olmayan çağıran `'{}'::jsonb` alır.
--       create_staff_leave: "teacher yalnız kendi köprülü kaydı" bloğu çıktı (staff_members.user_id okuması kalmadı).
--   (5) F6 — role_can: `'teacher'` 8 anahtardan, `'accounting'` 4 anahtardan çıktı; `member.invite` satırı silindi.
--       org.audit (yalnız owner), attendance.history ve öbür satırlar değişmez; `else false` durur.
--   (6) F7 — 3 işlev DÜŞER: current_teacher_class_ids(), current_teacher_child_ids(), accounting_children_list(uuid).
--       Hiçbir drop satırında zincirleme silme yoktur: beklenmeyen bir bağlılık varsa migration durur.
-- `not in (select …)`: yeniden yazılan gövdelerde kalan her yer boş değerde reddeden `not exists` biçimine çevrildi
-- (delete_bulletin, publish_bulletin, save_daily_bulletin, get_missing_photo_consents, resolve_absence_notice,
-- get_org_health_roster, create_staff_leave — birer yer).
-- DEĞİŞMEYENLER (F9): class_teachers.user_id ve staff_members.user_id kolonları (Y5-3b) · class_teachers_insert /
-- class_teachers_delete · staff_members_kendi_select, staff_leaves_kendi_select · kampüs çözücüleri ve user_locations
-- (Y5-4) · organization_members_role_check · locations_select, organizations_select,
-- organization_settings_uye_select, legal_texts_select · tohum.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-3-ogretmen-muhasebe-erisimi.md (P1; lider kararları F2 … F8).
--
-- YÖNTEM: 17 işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD 58851dff) alındı;
-- yalnız yukarıda sayılan satırlar, onları anlatan yorumlar ve `not in` → `not exists` çevirisi değişti. İmza, dönüş
-- tipi, dil, oynaklık, SECURITY DEFINER / INVOKER, search_path, sahiplik ve ACL değişmez (create or replace mevcut
-- ACL'yi korur; grant / revoke YAZILMAZ). Yeni işlev, tablo ya da kolon yoktur (G40 üçlü revoke gerekmez).
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla: düşen üç işlev → 17 önceki gövde → 20 önceki politika → 15 öğretmen politikası.
-- Kesin önceki metin için HEAD 58851dff üzerinde `db reset` sonrası pg_get_functiondef / pg_policies esastır;
-- aşağıdaki dosyalardan yalnız adı geçen nesnenin metni çalıştırılır.
--
-- 1) Düşen üç işlev (son create migration'ı). Hepsi postgres sahipli SECURITY DEFINER STABLE, search_path public;
--    ACL: postgres, authenticated, service_role EXECUTE.
--    current_teacher_class_ids()     → 20261015100000_g110_eposta_dogrulama_kapisi.sql
--    current_teacher_child_ids()     → 20261015100000_g110_eposta_dogrulama_kapisi.sql
--    accounting_children_list(uuid)  → 20260812130000_g20_lokasyon_okuma.sql
--
-- 2) Yeniden yazılan 17 işlevin önceki gövdesi (son create migration'ı):
--    delete_bulletin(uuid, uuid)                               → 20260815130000_g23_bulten_rpc.sql
--    publish_bulletin(uuid, uuid)                              → 20260815130000_g23_bulten_rpc.sql
--    save_daily_bulletin(jsonb)                                → 20260815130000_g23_bulten_rpc.sql
--    get_missing_photo_consents(uuid, uuid)                    → 20260815130000_g23_bulten_rpc.sql
--    get_child_health_summary(uuid, uuid)                      → 20261208100000_y5_veli_tarafi.sql
--    get_document_compliance(jsonb)                            → 20260917110000_g65_uyum_roster_tek_referans.sql
--    get_registration_form_data(jsonb)                         → 20260924150000_g89_aidat_kalemler.sql
--    set_child_document(jsonb)                                 → 20260911100000_g59_is_submitted_dusurme.sql
--    log_medication(uuid, uuid, text, text)                    → 20261117100000_y4_tasinanlar_kapilar.sql
--    resolve_absence_notice(uuid, uuid, boolean, text)         → 20260812140000_g20_lokasyon_yetki.sql
--    save_health_profile(uuid, uuid, jsonb)                    → 20260812140000_g20_lokasyon_yetki.sql
--    get_org_health_consent_status(uuid)                       → 20260827130000_g34_consent_rpc_matris.sql
--    get_org_health_roster(uuid, uuid)                         → 20260812170000_g20_kampus_kirilim.sql
--    log_pii_view(uuid, text, uuid, text)                      → 20260923160000_g80_pii_katalog_veli_kisi.sql
--    get_pending_counts(uuid, uuid)                            → 20261208100000_y5_veli_tarafi.sql
--    create_staff_leave(uuid, uuid, text, date, date, text)    → 20260812140000_g20_lokasyon_yetki.sql
--    role_can(text, text)                                      → 20261129100000_y4_silinenler_veritabani.sql
--
-- 3) Yeniden yazılan 20 politikanın önceki tanımı (drop policy + son create policy metni):
--    attendance_select, child_guardians_select, children_select, daily_reports_select, guardians_select,
--      profiles_select, announcements_select, events_select, storage report_photos_select
--                                                              → 20261208100000_y5_veli_tarafi.sql
--    attendance_insert, attendance_update, classes_select, daily_reports_insert, daily_reports_update
--                                                              → 20260812110000_g20_lokasyon_rls.sql
--    class_teachers_select                                     → 20260727221226_domain_core.sql
--    org_members_select                                        → 20261020120000_g114_profil_uyelik_rls.sql
--    storage child_photos_select, report_photos_delete, report_photos_insert, report_photos_update
--                                                              → 20260923140000_g80_storage_yol_korelasyonu.sql
--
-- 4) Düşen 15 öğretmen politikası (create policy metni):
--    absence_notices_teacher_select, communication_logs_teacher_select, media_items_teacher_select,
--      medication_logs_teacher_select, service_routes_teacher_select, staff_members_teacher_select
--                                                              → 20260812110000_g20_lokasyon_rls.sql
--    bulletin_child_notes_teacher_select, bulletin_photos_teacher_select, daily_bulletins_teacher_select
--                                                              → 20260815120000_g23_bulten_sema.sql
--    child_contacts_teacher_select                             → 20260806120000_kisiler_sema.sql
--    child_documents_teacher_select                            → 20260805210000_evrak_sema.sql
--    child_health_profiles_teacher_select                      → 20260805160000_saglik_sema.sql
--    class_memberships_teacher_select                          → 20260815100000_g23_sinif_uyelik.sql
--    generated_documents_teacher_select                        → 20260924160000_g89_uretilen_belgeler.sql
--    staff_leaves_teacher_select                               → 20260806150000_izin_sema.sql
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (1) F2 — 15 öğretmen politikası düşer
-- ════════════════════════════════════════════════════════════════════

drop policy absence_notices_teacher_select on public.absence_notices;
drop policy bulletin_child_notes_teacher_select on public.bulletin_child_notes;
drop policy bulletin_photos_teacher_select on public.bulletin_photos;
drop policy child_contacts_teacher_select on public.child_contacts;
drop policy child_documents_teacher_select on public.child_documents;
drop policy child_health_profiles_teacher_select on public.child_health_profiles;
drop policy class_memberships_teacher_select on public.class_memberships;
drop policy communication_logs_teacher_select on public.communication_logs;
drop policy daily_bulletins_teacher_select on public.daily_bulletins;
drop policy generated_documents_teacher_select on public.generated_documents;
drop policy media_items_teacher_select on public.media_items;
drop policy medication_logs_teacher_select on public.medication_logs;
drop policy service_routes_teacher_select on public.service_routes;
drop policy staff_leaves_teacher_select on public.staff_leaves;
drop policy staff_members_teacher_select on public.staff_members;

-- ════════════════════════════════════════════════════════════════════
-- (2) F3 — 15 karma politika öğretmen dalı olmadan yeniden yazılır
-- ════════════════════════════════════════════════════════════════════

drop policy attendance_insert on public.attendance;
create policy attendance_insert on public.attendance
  for insert
  with check (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and recorded_by = auth.uid()
    and location_id in (select public.current_location_ids(attendance.organization_id))
  );

drop policy attendance_select on public.attendance;
create policy attendance_select on public.attendance
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(attendance.organization_id))
  );

drop policy attendance_update on public.attendance;
create policy attendance_update on public.attendance
  for update
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(attendance.organization_id))
  );

drop policy child_guardians_select on public.child_guardians;
create policy child_guardians_select on public.child_guardians
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  );

drop policy children_select on public.children;
create policy children_select on public.children
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(children.organization_id))
  );

drop policy classes_select on public.classes;
create policy classes_select on public.classes
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'class.manage')
    and location_id in (select public.current_location_ids(classes.organization_id))
  );

drop policy daily_reports_insert on public.daily_reports;
create policy daily_reports_insert on public.daily_reports
  for insert
  with check (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and created_by = auth.uid()
    and location_id in (select public.current_location_ids(daily_reports.organization_id))
  );

drop policy daily_reports_select on public.daily_reports;
create policy daily_reports_select on public.daily_reports
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(daily_reports.organization_id))
  );

drop policy daily_reports_update on public.daily_reports;
create policy daily_reports_update on public.daily_reports
  for update
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(daily_reports.organization_id))
  );

drop policy guardians_select on public.guardians;
create policy guardians_select on public.guardians
  for select
  using (
    deleted_at is null
    and organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  );

drop policy child_photos_select on storage.objects;
create policy child_photos_select on storage.objects
  for select
  using (
    bucket_id = 'child-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'child.create')
  );

drop policy report_photos_delete on storage.objects;
create policy report_photos_delete on storage.objects
  for delete
  using (
    bucket_id = 'report-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
  );

drop policy report_photos_insert on storage.objects;
create policy report_photos_insert on storage.objects
  for insert
  with check (
    bucket_id = 'report-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
  );

drop policy report_photos_select on storage.objects;
create policy report_photos_select on storage.objects
  for select
  using (
    bucket_id = 'report-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
  );

drop policy report_photos_update on storage.objects;
create policy report_photos_update on storage.objects
  for update
  using (
    bucket_id = 'report-photos'
    and public.role_can(coalesce(public.current_role(((storage.foldername(name))[1])::uuid), ''), 'org.admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- (3) F4 — her üyeye açık 5 okuma politikası yönetici kapısına iner
-- ════════════════════════════════════════════════════════════════════

drop policy class_teachers_select on public.class_teachers;
create policy class_teachers_select on public.class_teachers
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'class.manage')
  );

drop policy org_members_select on public.organization_members;
create policy org_members_select on public.organization_members
  for select
  using (
    organization_id in (select public.current_org_ids())
    and (user_id = auth.uid() or public.role_can(public.current_role(organization_id), 'org.admin'))
  );

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select
  using (
    id = auth.uid() or exists (
      select 1 from public.organization_members m
      where m.user_id = profiles.id
        and m.organization_id in (select public.current_org_ids())
        and public.role_can(public.current_role(m.organization_id), 'org.admin'))
  );

drop policy announcements_select on public.announcements;
create policy announcements_select on public.announcements
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and location_id in (select public.current_location_ids(announcements.organization_id))
  );

drop policy events_select on public.events;
create policy events_select on public.events
  for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
    and (meb_key is not null or location_id in (select public.current_location_ids(events.organization_id)))
  );

-- ════════════════════════════════════════════════════════════════════
-- (4) F5 — 16 işlev öğretmen / muhasebe dalı olmadan yeniden yazılır
-- ════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.delete_bulletin(p_organization_id uuid, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_bulletin daily_bulletins%rowtype;
begin
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  select * into v_bulletin from daily_bulletins
   where id = p_id and organization_id = p_organization_id
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (
    select 1 from public.current_location_ids(p_organization_id) as cl(id)
     where cl.id = v_bulletin.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_bulletin.status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  if exists (select 1 from bulletin_photos where bulletin_id = p_id) then
    raise exception 'foto_var';
  end if;

  delete from daily_bulletins where id = p_id and organization_id = p_organization_id;

  -- Audit: silmeden ÖNCE okunan değerlerle (expense.deleted emsalindeki
  -- "silinmeden önceki değer" disiplini).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, auth.uid(), 'bulletin.deleted', 'bulletin', p_id,
          jsonb_build_object('bulletin_id', p_id, 'class_id', v_bulletin.class_id, 'date', v_bulletin.bulletin_date));
end;
$function$;

CREATE OR REPLACE FUNCTION public.publish_bulletin(p_organization_id uuid, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_bulletin daily_bulletins%rowtype;
begin
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_kvkk_request/publish_development_report emsali).
  select * into v_bulletin from daily_bulletins
   where id = p_id and organization_id = p_organization_id
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Lokasyon kapısı.
  if not exists (
    select 1 from public.current_location_ids(p_organization_id) as cl(id)
     where cl.id = v_bulletin.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_bulletin.status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  update daily_bulletins
     set status = 'published', published_at = coalesce(published_at, now())
   where id = p_id and organization_id = p_organization_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, auth.uid(), 'bulletin.published', 'bulletin', p_id,
          jsonb_build_object('bulletin_id', p_id, 'class_id', v_bulletin.class_id, 'date', v_bulletin.bulletin_date));
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_daily_bulletin(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_id_text text := p->>'id';
  v_id uuid;
  v_class_id_text text := p->>'classId';
  v_class_id uuid;
  v_bulletin_date_text text := p->>'bulletinDate';
  v_bulletin_date date;
  v_title text := trim(coalesce(p->>'title', ''));
  v_content jsonb := coalesce(p->'content', '{}'::jsonb);
  v_content_key text;
  v_beslenme jsonb;
  v_beslenme_key text;
  v_beslenme_val text;
  v_uyku jsonb;
  v_uyudu_raw jsonb;
  v_sure_raw jsonb;
  v_sure_dakika int;
  v_child_notes jsonb := coalesce(p->'childNotes', '[]'::jsonb);
  v_note_item jsonb;
  v_note_child_id_text text;
  v_note_child_id uuid;
  v_note_text text;
  v_all_note_child_ids uuid[] := '{}';
  v_keep_child_ids uuid[] := '{}';
  v_keep_notes text[] := '{}';
  v_class classes%rowtype;
  v_existing daily_bulletins%rowtype;
  v_bulletin_id uuid;
  v_status text;
  v_title_changed boolean := false;
  v_date_changed boolean := false;
  v_content_changed boolean := false;
  v_notes_changed boolean := false;
  v_upsert_count int;
  v_delete_count int;
  v_needs_update boolean;
  i int;
begin
  -- v_org çıkarımı (rol/abonelik kapılarından ÖNCEKİ zorunlu ön-adım).
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;
  v_role := coalesce(public.current_role(v_org), '');

  -- KAPI 1: Rol.
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: Girdi.
  if v_id_text is not null and v_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_id_text is not null then
    v_id := v_id_text::uuid;
  end if;

  if v_class_id_text is null or v_class_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_class_id := v_class_id_text::uuid;

  if v_bulletin_date_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_bulletin_date := v_bulletin_date_text::date;
  exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_title = '' or length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  if jsonb_typeof(v_content) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  for v_content_key in select jsonb_object_keys(v_content) loop
    if v_content_key not in ('etkinlikler', 'beslenme', 'uyku', 'ruh_hali', 'yarin_notlari') then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if v_content ? 'etkinlikler'
     and (jsonb_typeof(v_content->'etkinlikler') <> 'string' or length(v_content->>'etkinlikler') > 2000)
  then
    raise exception 'gecersiz_girdi';
  end if;
  if v_content ? 'ruh_hali'
     and (jsonb_typeof(v_content->'ruh_hali') <> 'string' or length(v_content->>'ruh_hali') > 2000)
  then
    raise exception 'gecersiz_girdi';
  end if;
  if v_content ? 'yarin_notlari'
     and (jsonb_typeof(v_content->'yarin_notlari') <> 'string' or length(v_content->>'yarin_notlari') > 2000)
  then
    raise exception 'gecersiz_girdi';
  end if;

  if v_content ? 'beslenme' then
    v_beslenme := v_content->'beslenme';
    if jsonb_typeof(v_beslenme) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    for v_beslenme_key in select jsonb_object_keys(v_beslenme) loop
      if v_beslenme_key not in ('kahvalti', 'ogle', 'ikindi') then
        raise exception 'gecersiz_girdi';
      end if;
      v_beslenme_val := v_beslenme->>v_beslenme_key;
      if v_beslenme_val is null or v_beslenme_val not in ('all', 'some', 'none') then
        raise exception 'gecersiz_girdi';
      end if;
    end loop;
  end if;

  if v_content ? 'uyku' then
    v_uyku := v_content->'uyku';
    if jsonb_typeof(v_uyku) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    if not (v_uyku ? 'uyudu') then
      raise exception 'gecersiz_girdi';
    end if;
    v_uyudu_raw := v_uyku->'uyudu';
    if jsonb_typeof(v_uyudu_raw) <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_uyku ? 'sure_dakika' then
      if (v_uyku->>'uyudu')::boolean = false then
        raise exception 'gecersiz_girdi';
      end if;
      v_sure_raw := v_uyku->'sure_dakika';
      if jsonb_typeof(v_sure_raw) <> 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_sure_dakika := (v_uyku->>'sure_dakika')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_sure_dakika < 0 or v_sure_dakika > 600 then
        raise exception 'gecersiz_girdi';
      end if;
    end if;
  end if;

  if jsonb_typeof(v_child_notes) <> 'array' then
    raise exception 'gecersiz_girdi';
  end if;

  for v_note_item in select * from jsonb_array_elements(v_child_notes) loop
    v_note_child_id_text := v_note_item->>'childId';
    if v_note_child_id_text is null or v_note_child_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_note_child_id := v_note_child_id_text::uuid;

    if v_note_child_id = any(v_all_note_child_ids) then
      raise exception 'gecersiz_girdi';
    end if;
    v_all_note_child_ids := array_append(v_all_note_child_ids, v_note_child_id);

    v_note_text := trim(coalesce(v_note_item->>'note', ''));
    if length(v_note_text) > 500 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_note_text <> '' then
      v_keep_child_ids := array_append(v_keep_child_ids, v_note_child_id);
      v_keep_notes := array_append(v_keep_notes, v_note_text);
    end if;
  end loop;

  -- Org-korelasyon + sınıf guard'ı (yardımcılar org-agnostik olduğundan ŞART).
  select * into v_class from classes
   where id = v_class_id and organization_id = v_org and deleted_at is null;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Lokasyon kapısı
  -- (save_driver:362-365 kalıbı; user_can_access_location KULLANILMAZ).
  if not exists (
    select 1 from public.current_location_ids(v_org) as cl(id)
     where cl.id = v_class.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  -- childNotes: yazılacak (boş olmayan notlu) her çocuk sınıfın AÇIK üyesi olmalı.
  for i in 1..coalesce(array_length(v_keep_child_ids, 1), 0) loop
    if not exists (
      select 1 from class_memberships m
      where m.child_id = v_keep_child_ids[i] and m.class_id = v_class_id and m.ended_on is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if v_id is null then
    -- Oluştur (karar a: teacher_id = created_by, yalnız INSERT'te).
    begin
      insert into daily_bulletins (organization_id, class_id, created_by, bulletin_date, status, title, content)
      values (v_org, v_class_id, auth.uid(), v_bulletin_date, 'draft', v_title, v_content)
      returning id into v_bulletin_id;
    exception when unique_violation then
      raise exception 'mukerrer_bulten';
    end;
    v_status := 'draft';
  else
    -- Güncelle: FOR UPDATE ile satır kilidi (save_development_report emsali).
    select * into v_existing from daily_bulletins
     where id = v_id and organization_id = v_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- class_id DEĞİŞTİRİLEMEZ (sınıf taşıma bu RPC'nin işi değil).
    if v_existing.class_id <> v_class_id then
      raise exception 'gecersiz_girdi';
    end if;

    v_title_changed := v_existing.title is distinct from v_title;
    v_date_changed := v_existing.bulletin_date is distinct from v_bulletin_date;
    v_content_changed := v_existing.content is distinct from v_content;

    v_bulletin_id := v_id;
    v_status := v_existing.status;
  end if;

  -- childNotes tam-liste semantiği (insert/update HER İKİ dalda ORTAK).
  -- Upsert `where ... is distinct from ...` ile GERÇEK değişiklik dışında
  -- satır etkilenmez — GET DIAGNOSTICS sahte-pozitif üretmez.
  with desired as (
    select unnest(v_keep_child_ids) as child_id, unnest(v_keep_notes) as note
  )
  insert into bulletin_child_notes (organization_id, bulletin_id, child_id, note)
  select v_org, v_bulletin_id, d.child_id, d.note from desired d
  on conflict (bulletin_id, child_id) do update
    set note = excluded.note
    where bulletin_child_notes.note is distinct from excluded.note;
  get diagnostics v_upsert_count = row_count;

  delete from bulletin_child_notes
   where bulletin_id = v_bulletin_id
     and organization_id = v_org
     and not (child_id = any(v_keep_child_ids));
  get diagnostics v_delete_count = row_count;

  v_notes_changed := (v_upsert_count > 0 or v_delete_count > 0);

  if v_id is not null then
    -- Karar b: yayımlı satırda gerçek bir değişiklik YOKSA (title/content/
    -- date/notlar hiçbiri) UPDATE ATILMAZ — set_updated_at trigger'ı
    -- tetiklenmez, updated_at KORUNUR. Taslak satırda bu kısıt yok.
    v_needs_update := (v_status <> 'published') or v_title_changed or v_date_changed or v_content_changed or v_notes_changed;
    if v_needs_update then
      begin
        update daily_bulletins
           set title = v_title, content = v_content, bulletin_date = v_bulletin_date
         where id = v_id and organization_id = v_org;
      exception when unique_violation then
        raise exception 'mukerrer_bulten';
      end;
    end if;
  end if;

  -- Audit: başlık, içerik, not metni, çocuk adı GİRMEZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'bulletin.saved', 'bulletin', v_bulletin_id,
          jsonb_build_object('bulletin_id', v_bulletin_id, 'class_id', v_class_id, 'date', v_bulletin_date, 'status', v_status));

  return v_bulletin_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_missing_photo_consents(p_organization_id uuid, p_class_id uuid)
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_class classes%rowtype;
begin
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  select * into v_class from classes
   where id = p_class_id and organization_id = p_organization_id and deleted_at is null;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (
    select 1 from public.current_location_ids(p_organization_id) as cl(id)
     where cl.id = v_class.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  return query
  select ch.id
  from children ch
  where ch.class_id = p_class_id
    and ch.organization_id = p_organization_id
    and ch.status in ('active', 'on_leave')
    and ch.deleted_at is null
    and not exists (
      select 1 from consents c
      where c.organization_id = p_organization_id
        and c.subject_type = 'child'
        and c.subject_id = ch.id
        and c.consent_type = 'photo'
        and c.granted
        and c.revoked_at is null
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_child_health_summary(p_org uuid, p_child uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_is_staff boolean := false;
  v_riza_var boolean;
  v_special_condition text;
  v_ip inet;
begin
  if public.role_can(v_role, 'org.admin') then
    v_is_staff := true;
  end if;

  if not v_is_staff then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı: çocuğun GERÇEKTEN p_org'a ait olduğu burada
  -- doğrulanır (org-B'nin başka org'un çocuğunu p_org'unu kendi org'u vererek
  -- sorgulaması bu adımda 'yetkisiz' ile düşer).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (S5, K2 CERRAHİ) — lokasyon kapısı.
  if v_is_staff and not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- G26 Bölüm 7 Görev 2 — IP dar dolumu (D3): TÜM kapılar geçildikten SONRA;
  -- yetkisiz denemeler request_ip()'i HİÇ çağırmaz (transaction zaten düşer,
  -- bu satıra hiç varılmaz).
  v_ip := public.request_ip();

  -- Rıza durumu — save_health_profile'daki AYNI ifade (TASARIM KARARI 1).
  v_riza_var := exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  );

  -- owner/admin/teacher-of-child: TAM veri (riza_var yalnız BİLGİ amaçlı).
  select chp.special_condition into v_special_condition
  from child_health_profiles chp
  where chp.child_id = p_child and chp.organization_id = p_org;

  -- G26 Bölüm 7 Görev 2 — okuma-olayı: veri DÖNDÜ (dal-tabanlı — special_
  -- condition NULL olsa BİLE, profili olmayan çocuğa erişim izsiz kalmaz).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'health.viewed', 'child', p_child,
          jsonb_build_object('kaynak', 'ozet'), v_ip);

  return jsonb_build_object('special_condition', v_special_condition, 'riza_var', v_riza_var);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_document_compliance(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org      uuid;
  v_location uuid;
  v_role     text;
  v_bugun    date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil      text := public.aktif_egitim_yili();
  v_sonuc    jsonb;
begin
  begin
    v_org      := nullif(p->>'organization_id','')::uuid;
    v_location := nullif(p->>'location_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;
  with roster as (
    select c.id, c.first_name, c.last_name, c.class_id, c.enrollment_date,
           c.special_education, k.name as sinif, k.color as sinif_renk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    where c.organization_id = v_org
      and c.deleted_at is null
      and c.status in ('active', 'on_leave')
      and c.location_id in (select public.current_location_ids(v_org))
      and (v_location is null or c.location_id = v_location)
  ),
  -- ══ UYUM CTE'si (KK6 — get_pending_counts bunu BİREBİR kopyalar) ══
  -- G65 T4: çocuk kolonları (first_name/last_name/class_id/sinif/sinif_renk/
  -- special_education) burada taşınır ki dış SELECT `roster`'a ikinci kez
  -- gitmesin — `roster` artık yalnız BU CTE'de referanslanır (tek referans).
  hucre as (
    select
      r.id as child_id, r.first_name, r.last_name, r.class_id, r.sinif, r.sinif_renk,
      r.special_education,
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.dosya_izinli, dc.sira,
      -- gerekli(çocuk, katalog) — spec §5.1
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi, cd.not_metni, cd.file_path is not null as dosya_var,
      -- yenilenmeli: yıllık belge önceki eğitim yılından kalmış
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, r.enrollment_date + dc.son_tarih_gun) as son_tarih
    from roster r
    -- dc.aktif: yalnız okulun AÇIK bıraktığı katalog türleri hesaba girer.
    -- İstege_bağlı+pasif üç varsayılan tür (anne-foto/baba-foto/ucuncu-kisi-
    -- teslim) buradan hiç geçmez — kilit: 101_g45_uyum.sql assert 4/5.
    join document_catalog dc
      on dc.organization_id = v_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
  ),
  hesap as (
    select h.*,
      -- eksik(çocuk, belge) — spec §5.2
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hucre h
  ),
  hesap2 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap h
  )
  select jsonb_build_object(
    'satirlar', coalesce(jsonb_agg(satir order by satir->>'soyad', satir->>'ad'), '[]'::jsonb),
    'ozet', jsonb_build_object(
      'toplam',   count(*),
      'eksiksiz', count(*) filter (where (satir->>'eksik_sayisi')::int = 0),
      'eksik',    count(*) filter (where (satir->>'eksik_sayisi')::int > 0),
      'geciken',  count(*) filter (where (satir->>'geciken_sayisi')::int > 0),
      -- CRITICAL düzeltme (20260903140000'den AYNEN): sum(...) boş kümede NULL
      -- döner; `NULL = 0` üç değerli mantıkta NULL'dır (true DEĞİL) ve ELSE
      -- dalına düşülürdü. coalesce(sum(...), 0) NULL'ı 0'a çevirip "gerekli
      -- belge yok ⇒ oran 1" dalını doğru seçtirir. Kilit: 101_g45_uyum.sql
      -- assert 11 (boş roster).
      'oran',     case when coalesce(sum((satir->>'gerekli_sayisi')::int), 0) = 0 then 1
                       else round(sum((satir->>'tamam_sayisi')::numeric)
                                  / sum((satir->>'gerekli_sayisi')::numeric), 4) end
    )
  )
  into v_sonuc
  from (
    select jsonb_build_object(
      'child_id', h.child_id, 'ad', h.first_name, 'soyad', h.last_name,
      'class_id', h.class_id, 'sinif', h.sinif, 'sinif_renk', h.sinif_renk,
      'special_education', h.special_education,
      'gerekli_sayisi', count(*) filter (where h.gerekli),
      'tamam_sayisi',   count(*) filter (where h.gerekli and not h.eksik),
      'eksik_sayisi',   count(*) filter (where h.eksik),
      'geciken_sayisi', count(*) filter (where h.geciken),
      'belgeler', jsonb_agg(jsonb_build_object(
        'doc_type', h.doc_type, 'etiket', h.etiket, 'kisa_etiket', h.kisa_etiket,
        'aciklama', h.aciklama, 'zorunluluk', h.zorunluluk, 'yenileme', h.yenileme,
        'dosya_izinli', h.dosya_izinli, 'sira', h.sira,
        'gerekli', h.gerekli, 'durum', h.durum, 'eksik', h.eksik, 'geciken', h.geciken,
        'yenilenmeli', h.yenilenmeli, 'son_tarih', h.son_tarih,
        'teslim_tarihi', h.teslim_tarihi, 'not_metni', h.not_metni,
        'dosya_var', h.dosya_var
      ) order by h.sira)
    ) as satir
    -- G65 T4: `roster r join hesap2 h on h.child_id = r.id` YERİNE yalnız `hesap2` —
    -- çocuk kolonları artık `hucre`'den (dolayısıyla `hesap2`'den) taşınıyor,
    -- `roster` ikinci kez referanslanmıyor (self-join kalktı — rapor 59 §3).
    from hesap2 h
    group by h.child_id, h.first_name, h.last_name, h.class_id, h.sinif, h.sinif_renk,
             h.special_education
  ) s;

  -- Dead-code temizliği: dış SELECT GROUP BY'sız bir agregat olduğundan `s`
  -- sıfır satır dönse BİLE tam 1 satır üretir; `select … into v_sonuc` bu
  -- yüzden HİÇBİR girdi kombinasyonunda NULL atamaz. `coalesce(v_sonuc, …)`
  -- güvenlik ağı ulaşılamazdı (ve ulaşılabilse dahi Critical'ı YAKALAMIYORDU
  -- — v_sonuc zaten non-null'dı). Kaldırıldı (20260903140000'den AYNEN).
  return v_sonuc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_registration_form_data(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org       uuid;
  v_form      text := nullif(btrim(p->>'form'), '');
  v_ids_raw   jsonb := p->'child_ids';
  v_ids       uuid[];
  v_role      text;
  v_yil       text := public.aktif_egitim_yili();
  v_yil_bas   date;
  v_yil_son   date;
  v_sozlesme  boolean;
  v_saglik    boolean;
  v_aktif_saglik_surum text;
  v_okul      jsonb;
  v_ozel      jsonb;
  v_cocuklar  jsonb;
begin
  -- KAPI 1: biçim
  if v_ids_raw is null or jsonb_typeof(v_ids_raw) <> 'array'
     or jsonb_array_length(v_ids_raw) < 1 or jsonb_array_length(v_ids_raw) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    select array_agg(distinct e.value::uuid) into v_ids
    from jsonb_array_elements_text(v_ids_raw) e;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_form is null
     or v_form not in ('acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi') then
    raise exception 'gecersiz_girdi';
  end if;
  v_sozlesme := (v_form = 'veli-sozlesmesi');
  v_saglik   := (v_form = 'ogrenci-bilgi-formu');

  -- KAPI 2: rol (E3) — sözleşme owner/admin, diğer ikisi documents.manage.
  v_role := coalesce(public.current_role(v_org), '');
  if v_sozlesme then
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- KAPI 4: roster — istenen HER çocuk çağıranın görebildiği kümede olmalı (E9, fail-closed).
  if exists (
    select 1 from unnest(v_ids) as istenen(id)
    where not exists (
      select 1 from children c
      where c.id = istenen.id
        and c.organization_id = v_org
        and c.deleted_at is null
        and c.location_id in (select public.current_location_ids(v_org))
    )
  ) then
    raise exception 'bulunamadi';
  end if;

  -- Eğitim yılı penceresi: aktif_egitim_yili() Ağustos eşiğiyle aynı (1 Ağu – 31 Tem).
  v_yil_bas := make_date(split_part(v_yil, '-', 1)::int, 8, 1);
  v_yil_son := make_date(split_part(v_yil, '-', 2)::int, 7, 31);

  -- Aktif sağlık rıza metni sürümü (EF index.ts:338-346 ile aynı sıralama).
  select lt.surum into v_aktif_saglik_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select jsonb_build_object(
           'ad', o.name, 'telefon', o.phone, 'adres', o.address, 'sehir', o.city, 'logo_url', o.logo_url)
  into v_okul
  from organizations o where o.id = v_org;

  if v_sozlesme then
    select jsonb_build_object('surum', ct.surum, 'icerik', ct.icerik, 'yayinlandi_at', ct.yayinlandi_at)
    into v_ozel
    from contract_terms ct
    where ct.organization_id = v_org
    order by ct.yayinlandi_at desc, ct.id desc
    limit 1;
  end if;

  select coalesce(jsonb_agg(x.cocuk order by x.soyad, x.ad), '[]'::jsonb)
  into v_cocuklar
  from (
    select c.last_name as soyad, c.first_name as ad,
      jsonb_build_object(
        'id', c.id,
        'ad', c.first_name,
        'soyad', c.last_name,
        'dogum_tarihi', c.birth_date,
        'cinsiyet', c.gender,
        'sinif', k.name,
        'kayit_tarihi', c.enrollment_date,
        'gelis_donus', case when c.service_route_id is not null then 'servis' else 'aile' end,
        'servis_guzergahi', sr.name,
        'ozel_egitim', c.special_education,
        'veliler', (
          select coalesce(jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'ad_soyad', g.full_name,
              'yakinlik', cg.relation,
              'birincil', cg.is_primary,
              'yasal_temsilci', cg.is_legal_representative,
              'acil_sira', case when cg.is_emergency_contact then cg.emergency_priority else null end,
              'telefon', g.phone,
              'eposta', g.email,
              'adres', g.address,
              'meslek', g.occupation)
            || case when v_sozlesme then jsonb_build_object('tckn', g.national_id) else '{}'::jsonb end
            order by cg.is_primary desc, cg.emergency_priority nulls last, g.full_name), '[]'::jsonb)
          from child_guardians cg
          join guardians g on g.id = cg.guardian_id and g.deleted_at is null
          where cg.child_id = c.id and cg.organization_id = v_org
        ),
        'teslim_yetkilileri', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', cc.name, 'yakinlik', cc.relationship, 'telefon', cc.phone)
            order by cc.can_pickup desc, cc.created_at), '[]'::jsonb)
          from child_contacts cc
          where cc.child_id = c.id and cc.organization_id = v_org and cc.status = 'approved'
        ),
        'kardesler', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', k2.first_name || ' ' || k2.last_name,
                               'dogum_yili', extract(year from k2.birth_date)::int)
            order by k2.birth_date), '[]'::jsonb)
          from children k2
          where k2.organization_id = v_org and k2.deleted_at is null and k2.status = 'active'
            and k2.id <> c.id
            and exists (
              select 1
              from child_guardians a
              join child_guardians b on b.guardian_id = a.guardian_id
              where a.child_id = c.id and b.child_id = k2.id
                and a.organization_id = v_org and b.organization_id = v_org)
        )
      )
      || saglik.j
      || case
           when not v_sozlesme then '{}'::jsonb
           when fat.adet = 0 and pl.id is null then jsonb_build_object('ucret', null)
           else jsonb_build_object('ucret', jsonb_build_object(
             'plan', case when pl.id is null then null
                          else jsonb_build_object('ad', pl.name, 'tutar', pl.amount,
                                                  'para_birimi', pl.currency, 'donem', pl.period) end,
             'aylik', case when pl.period = 'monthly' then pl.amount else null end,
             'taksitler', fat.taksitler,
             'toplam', fat.toplam,
             -- G89 K5: çocuğun aktif kalıcı tanımları (yıl penceresine uyan).
             'duzeltmeler', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'tur', fa.tur, 'ad', fa.ad, 'hesap', fa.hesap, 'deger', fa.deger)
                        -- K3 sırasıyla tutarlı: ek_kalem önce (bkz. generate_invoices'taki
                        -- aynı düzeltme, ASC — 'ek_kalem' < 'indirim' metin sıralamasında).
                        order by fa.tur asc, fa.created_at)
               from fee_adjustments fa
               where fa.child_id = c.id and fa.organization_id = v_org and fa.is_active
                 and (fa.academic_year is null or fa.academic_year = pl.academic_year)
             ), '[]'::jsonb)))
         end as cocuk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    left join service_routes sr on sr.id = c.service_route_id
    -- Sağlık bloğu (E2): yalnız ÖBF; durum yok/bayat/gecerli; 'gecerli' dışında alanlar NULL.
    cross join lateral (
      select case when not v_saglik then '{}'::jsonb else coalesce(
        (select case
                  when v_aktif_saglik_surum is not null and cs.text_version <> v_aktif_saglik_surum
                    then jsonb_build_object('saglik_riza_durumu', 'bayat', 'saglik', null)
                  else jsonb_build_object('saglik_riza_durumu', 'gecerli', 'saglik',
                    (select jsonb_build_object(
                       'kan_grubu', hp.blood_type,
                       'alerjiler', coalesce(to_jsonb(hp.allergies), '[]'::jsonb),
                       'alerji_notu', hp.allergy_notes,
                       'hastaliklar', coalesce(to_jsonb(hp.illnesses), '[]'::jsonb),
                       'diyet_notu', hp.diet_notes,
                       'ilac_notu', hp.medication_notes,
                       'acil_notu', hp.emergency_notes,
                       'ozel_durum', hp.special_condition)
                     from child_health_profiles hp
                     where hp.child_id = c.id and hp.organization_id = v_org))
                end
           from consents cs
          where cs.organization_id = v_org and cs.subject_type = 'child' and cs.subject_id = c.id
            and cs.consent_type = 'health_data' and cs.revoked_at is null
          order by cs.granted_at desc
          limit 1),
        jsonb_build_object('saglik_riza_durumu', 'yok', 'saglik', null)) end as j
    ) saglik
    -- Ücret planı (E10): eğitim yılı penceresindeki faturaların en çok bağlandığı plan.
    -- G89: fp.academic_year eklendi (duzeltmeler'in yıl penceresi eşlemesi için).
    left join lateral (
      select fp.id, fp.name, fp.amount, fp.currency, fp.period, fp.academic_year
      from fee_plans fp
      where fp.id = (
        select i2.fee_plan_id
        from invoices i2
        where i2.child_id = c.id and i2.organization_id = v_org and i2.deleted_at is null
          and i2.status <> 'cancelled' and i2.due_date between v_yil_bas and v_yil_son
          and i2.fee_plan_id is not null
        group by i2.fee_plan_id
        order by count(*) desc, i2.fee_plan_id
        limit 1)
    ) pl on v_sozlesme
    -- Taksitler (E10): GROUP BY YOK → fatura yoksa da tek satır (adet 0) döner.
    cross join lateral (
      select count(i.id)::int as adet,
             coalesce(jsonb_agg(
               jsonb_build_object('vade', i.due_date, 'tutar', i.amount, 'durum', i.status)
               order by i.due_date), '[]'::jsonb) as taksitler,
             coalesce(sum(i.amount), 0) as toplam
      from invoices i
      where v_sozlesme and i.child_id = c.id and i.organization_id = v_org and i.deleted_at is null
        and i.status <> 'cancelled' and i.due_date between v_yil_bas and v_yil_son
    ) fat
    where c.id = any(v_ids) and c.organization_id = v_org and c.deleted_at is null
  ) x;

  return jsonb_build_object(
           'form', v_form,
           'uretim_tarihi', (now() at time zone 'Europe/Istanbul')::date,
           'egitim_yili', v_yil,
           'okul', v_okul,
           'cocuklar', v_cocuklar)
         || case when v_sozlesme then jsonb_build_object('sozlesme_ozel_hususlar', v_ozel)
                 else '{}'::jsonb end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_child_document(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org      uuid;
  v_child    uuid;
  v_doc_type text;
  v_durum    text;
  v_not      text;
  v_teslim   date;
  v_son      date;
  v_role     text;
  v_katalog  record;
  v_gonderildi boolean;
begin
  -- Cast-sarma dörtlüsü (G43 kalıbı)
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
    v_teslim := nullif(p->>'teslim_tarihi','')::date;
    v_son    := nullif(p->>'son_tarih','')::date;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_doc_type := nullif(btrim(p->>'doc_type'),'');
  v_durum    := nullif(btrim(p->>'durum'),'');
  v_not      := nullif(btrim(p->>'not_metni'),'');

  if v_org is null or v_child is null or v_doc_type is null or v_durum is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');

  -- KAPI 1: rol
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: girdi — kapalı liste, sessiz varsayılan YOK
  if v_durum not in ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_durum = 'duzeltme_istendi' and v_not is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_not is not null and length(v_not) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: katalog — tür bu okulda tanımlı VE aktif olmalı
  select * into v_katalog from document_catalog
  where organization_id = v_org and doc_type = v_doc_type;
  if not found then
    raise exception 'gecersiz_durum';
  end if;
  if not v_katalog.aktif then
    raise exception 'gecersiz_durum';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş
  if not exists (
    select 1 from children
    where id = v_child and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Lokasyon kapısı (20260812140000 sürümünden AYNEN)
  if not exists (
    select 1 from children c
    where c.id = v_child and c.organization_id = v_org
      and c.location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- is_submitted kolonu G59'da düşürüldü — v_gonderildi hâlâ gereklidir,
  -- teslim_tarihi/donem hesabı onu okur (kolona artık YAZILMAZ).
  v_gonderildi := v_durum in ('teslim_edildi', 'onaylandi');

  insert into child_documents (
    organization_id, child_id, doc_type, durum,
    not_metni, teslim_tarihi, son_tarih, donem, updated_by,
    onaylayan, onay_tarihi
  )
  values (
    v_org, v_child, v_doc_type, v_durum,
    case when v_durum = 'duzeltme_istendi' then v_not else null end,
    case when v_gonderildi then coalesce(v_teslim, (now() at time zone 'Europe/Istanbul')::date) else null end,
    v_son,
    case when v_katalog.yenileme = 'yillik' and v_gonderildi then public.aktif_egitim_yili() else null end,
    auth.uid(),
    case when v_durum = 'onaylandi' then auth.uid() else null end,
    case when v_durum = 'onaylandi' then now() else null end
  )
  on conflict (organization_id, child_id, doc_type) do update set
    durum         = excluded.durum,
    not_metni     = excluded.not_metni,
    teslim_tarihi = excluded.teslim_tarihi,
    son_tarih     = coalesce(excluded.son_tarih, child_documents.son_tarih),
    donem         = coalesce(excluded.donem, child_documents.donem),
    updated_by    = excluded.updated_by,
    onaylayan     = excluded.onaylayan,
    onay_tarihi   = excluded.onay_tarihi;
    -- file_path'e HİÇ DOKUNULMAZ (Dalga 3 TASARIM KARARI 3 aynen).

  -- Audit: diff PII taşımaz — not içeriği, dosya yolu YAZILMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child_document.updated', 'child_document', v_child,
          jsonb_build_object('doc_type', v_doc_type, 'durum', v_durum));
end;
$function$;

CREATE OR REPLACE FUNCTION public.log_medication(p_org uuid, p_child uuid, p_medication text, p_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_medication text := nullif(trim(p_medication), '');
  v_note text := nullif(trim(p_note), '');
  v_log_id uuid;
begin
  -- KAPI 1: Rol — `health.manage` izni (owner / admin org geneli; teacher
  -- yalnız kendi sınıfı, rol-özel daraltma aşağıda, org-korelasyondan SONRA).
  -- Y4-1: önceki "yalnız teacher" kapısı (TASARIM KARARI 3) yöneticiye açıldı;
  -- parent ve accounting HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: Girdi — @shared/medication ilacKaydiSchema sınırları SQL'de
  -- (medication zorunlu ≤200, note opsiyonel ≤500). Bu kapı org-korelasyon/
  -- rol-özel daraltma/rıza kapısından ÖNCE gelir (save_health_profile'daki
  -- AYNI sıra) — geçersiz girdi, çocuğun var olup olmadığından veya rıza
  -- durumundan BAĞIMSIZ olarak reddedilir.
  if v_medication is null or length(v_medication) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — TASARIM KARARI 1, save_health_profile'dan
  -- BİREBİR kopya) ══════════════════════════════════════════════════════
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  insert into medication_logs (organization_id, child_id, medication, note, given_by, given_at)
  values (p_org, p_child, v_medication, v_note, auth.uid(), now())
  returning id into v_log_id;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız child_id.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'medication.given', 'medication_log', v_log_id,
          jsonb_build_object('child_id', p_child));

  return v_log_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.resolve_absence_notice(p_org uuid, p_notice uuid, p_approve boolean, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_notice absence_notices%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_class_id uuid;
  v_day date;
  v_affected int;
  v_present_dates date[] := '{}';
  v_resolution_note text;
  v_new_status text;
begin
  -- KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, FOR UPDATE'ten SONRA — publish_development_report kalıbı AYNEN).
  if not public.role_can(v_role, 'absence.resolve') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- publish_development_report emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_notice from absence_notices
   where id = p_notice and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir (resolve_kvkk_request/
  -- publish_development_report İLE AYNI ilke — brief AYNEN "pending değilse
  -- gecersiz_durum").
  if v_notice.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if not exists (
    select 1 from public.current_location_ids(p_org) as cl(id)
     where cl.id = v_notice.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  -- REDDE not ZORUNLU (resolve_kvkk_request'in HER İKİ dalda zorunlu tuttuğu
  -- notundan FARKLI — brief burada yalnız redde zorunlu kılıyor, onayda
  -- opsiyonel: aşağıdaki present-gün çakışması otomatik eklenir).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if p_approve then
    select class_id into v_class_id from children
     where id = v_notice.child_id and organization_id = p_org and deleted_at is null;

    -- FİX TURU 1 (inceleme — Important): şubesi olmayan çocuk (sınıf soft-
    -- delete edilmiş — dosya başı FİX TURU 1 notu) attendance.class_id NOT
    -- NULL kısıtına ÇARPMADAN, kapalı hata sözlüğündeki 'sube_atanmadi' ile
    -- fail-closed reddedilir (send_message'ın AYNI anahtarı — semantik
    -- birebir). Bu kontrol OLMADAN owner/admin (teacher-daraltmasından muaf)
    -- ham bir 23502 ile karşılaşırdı.
    if v_class_id is null then
      raise exception 'sube_atanmadi';
    end if;

    -- TASARIM KARARI 4: hafta sonu/tatil filtresi YOK — aralıktaki HER gün.
    -- Not (G20 Faz 3b): attendance INSERT'i location_id KOLONU TAŞIMAZ (bu
    -- migration'da eklenmedi) — Faz 2'nin set_location_id_default() BEFORE
    -- INSERT trigger'ı child_id üzerinden children.location_id'yi otomatik
    -- türetir, damga ayrıca elle yazılmaya gerek duymaz.
    v_day := v_notice.date_from;
    while v_day <= v_notice.date_to loop
      insert into attendance (organization_id, child_id, class_id, date, status, note, recorded_by)
      values (p_org, v_notice.child_id, v_class_id, v_day, 'excused',
              'Mazeret onayı: ' || v_notice.id::text, auth.uid())
      on conflict (child_id, date) do update set
        status = 'excused',
        note = 'Mazeret onayı: ' || v_notice.id::text,
        recorded_by = auth.uid()
      where attendance.status is distinct from 'present';

      -- WHERE bloklanan (mevcut satır 'present') satırlarda ROW_COUNT=0 —
      -- ON CONFLICT DO UPDATE ... WHERE false ile aynı sonuç (Postgres
      -- belgeleri: koşul sağlanmayan satır "güncellenmemiş" sayılır).
      get diagnostics v_affected = row_count;
      if v_affected = 0 then
        v_present_dates := array_append(v_present_dates, v_day);
      end if;

      v_day := v_day + 1;
    end loop;

    v_resolution_note := v_note;
    if array_length(v_present_dates, 1) > 0 then
      v_resolution_note := trim(
        v_resolution_note ||
        case when v_resolution_note <> '' then ' ' else '' end ||
        '(Zaten mevcut, değişmedi: ' || array_to_string(v_present_dates, ', ') || ')'
      );
    end if;
    v_new_status := 'approved';
  else
    v_resolution_note := v_note;
    v_new_status := 'rejected';
  end if;

  update absence_notices
     set status = v_new_status,
         resolution_note = nullif(v_resolution_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_notice and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.resolved', 'absence_notice', p_notice,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_resolution_note, ''),
                              'child_id', v_notice.child_id));
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_health_profile(p_org uuid, p_child uuid, p_profile jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');

  v_allergies_raw jsonb;
  v_illnesses_raw jsonb;

  v_blood_type text;
  v_allergies text[];
  v_allergy_notes text;
  v_illnesses text[];
  v_diet_notes text;
  v_medication_notes text;
  v_emergency_notes text;
  v_special_condition text;

  v_profile_id uuid;
  v_touched_keys jsonb;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin (org geneli) veya teacher (rol-özel
  -- daraltma aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 3: Girdi — p_profile bir jsonb NESNESİ olmalı; bilinmeyen anahtar
  -- reddedilir (yalnız @shared/health saglikProfiliSchema'daki 8 anahtar).
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_object_keys(p_profile) as k
    where k not in (
      'blood_type', 'allergies', 'allergy_notes', 'illnesses',
      'diet_notes', 'medication_notes', 'emergency_notes', 'special_condition'
    )
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Metin alanları: tip (string|null) + trim + ≤2000 (saglikMetniSchema ile
  -- AYNI sınır). Anahtar hiç yoksa (FULL-REPLACE kararı — yukarıda) NULL.
  if p_profile ? 'blood_type' and jsonb_typeof(p_profile->'blood_type') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'allergy_notes' and jsonb_typeof(p_profile->'allergy_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'diet_notes' and jsonb_typeof(p_profile->'diet_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'medication_notes' and jsonb_typeof(p_profile->'medication_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'emergency_notes' and jsonb_typeof(p_profile->'emergency_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'special_condition' and jsonb_typeof(p_profile->'special_condition') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;

  v_blood_type := nullif(trim(p_profile->>'blood_type'), '');
  v_allergy_notes := nullif(trim(p_profile->>'allergy_notes'), '');
  v_diet_notes := nullif(trim(p_profile->>'diet_notes'), '');
  v_medication_notes := nullif(trim(p_profile->>'medication_notes'), '');
  v_emergency_notes := nullif(trim(p_profile->>'emergency_notes'), '');
  v_special_condition := nullif(trim(p_profile->>'special_condition'), '');

  if length(coalesce(v_blood_type, '')) > 2000
     or length(coalesce(v_allergy_notes, '')) > 2000
     or length(coalesce(v_diet_notes, '')) > 2000
     or length(coalesce(v_medication_notes, '')) > 2000
     or length(coalesce(v_emergency_notes, '')) > 2000
     or length(coalesce(v_special_condition, '')) > 2000
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Slug diziler: allergies/illnesses — child_health_profiles'ın CHECK
  -- kısıtlarındaki (20260805160000_saglik_sema.sql) sabit dizilerle BİREBİR
  -- (@shared/health HEALTH_ALLERGY_SLUGS/HEALTH_ILLNESS_SLUGS'ın SQL yansıması).
  v_allergies_raw := p_profile->'allergies';
  if v_allergies_raw is null or jsonb_typeof(v_allergies_raw) = 'null' then
    v_allergies := null;
  elsif jsonb_typeof(v_allergies_raw) = 'array' then
    select array_agg(value) into v_allergies from jsonb_array_elements_text(v_allergies_raw) as value;
    if v_allergies is not null and not (
      v_allergies <@ array['fistik','gluten','sut','yumurta','kakao','cilek','bal','deniz_urunleri']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  v_illnesses_raw := p_profile->'illnesses';
  if v_illnesses_raw is null or jsonb_typeof(v_illnesses_raw) = 'null' then
    v_illnesses := null;
  elsif jsonb_typeof(v_illnesses_raw) = 'array' then
    select array_agg(value) into v_illnesses from jsonb_array_elements_text(v_illnesses_raw) as value;
    if v_illnesses is not null and not (
      v_illnesses <@ array['astim','diyabet','epilepsi','kalp','g6pd','gelisim']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message'daki org-korelasyon
  -- deseni AYNEN — current_teacher_child_ids() org-agnostik olduğundan TEK
  -- BAŞINA yetmez; cross-org deneme burada 'yetkisiz' ile düşer).
  -- G20 Faz 3b (U-C) — lokasyon kapısı (children.location_id) AYNI kontrole
  -- eklendi.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — spec karar 4, fail-closed) ══════════════
  -- TASARIM KARARI 1 (yukarıdaki başlık yorumu): consents_tek_acik_uq
  -- değişmezine dayanan alt-sorgusuz ifade, manage-media precedent'iyle AYNI.
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  -- Kaç alan gönderildiğini (İÇERİK değil, yalnız anahtar adları) audit'e
  -- taşımak için — TASARIM KARARI 3.
  select coalesce(jsonb_agg(k), '[]'::jsonb) into v_touched_keys
  from jsonb_object_keys(p_profile) as k;

  insert into child_health_profiles (
    organization_id, child_id, blood_type, allergies, allergy_notes, illnesses,
    diet_notes, medication_notes, emergency_notes, special_condition, updated_by
  ) values (
    p_org, p_child, v_blood_type, v_allergies, v_allergy_notes, v_illnesses,
    v_diet_notes, v_medication_notes, v_emergency_notes, v_special_condition, auth.uid()
  )
  on conflict (child_id) do update set
    blood_type = excluded.blood_type,
    allergies = excluded.allergies,
    allergy_notes = excluded.allergy_notes,
    illnesses = excluded.illnesses,
    diet_notes = excluded.diet_notes,
    medication_notes = excluded.medication_notes,
    emergency_notes = excluded.emergency_notes,
    special_condition = excluded.special_condition,
    updated_by = excluded.updated_by
    -- updated_at: set_updated_at trigger'ı (BEFORE UPDATE, Görev 1'de zaten
    -- tabloya bağlandı) otomatik now() yazar — burada elle SET edilmez.
  returning id into v_profile_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'health_profile.updated', 'child_health_profile', v_profile_id,
          jsonb_build_object('child_id', p_child, 'fields_updated', v_touched_keys));
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_org_health_consent_status(p_org uuid)
 RETURNS TABLE(child_id uuid, riza_var boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: G34 (F22) — literal üçlü role_can'a bağlandı (org.staff =
  -- owner/admin/teacher, davranış BİREBİR aynı; aynı dosyanın kardeş
  -- RPC'leri zaten role_can kullanıyordu).
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    c.id,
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
  where c.organization_id = p_org
    and c.deleted_at is null
    and (
      -- Satır süzgeci (row-filter) — G34 (F22) kapsamı DIŞINDA: yalnız üstteki
      -- KAPI (gate) merkezileştirildi, bu `v_role in ('owner','admin')`
      -- BİLİNÇLİ olarak AYNEN korundu (verbatim-copy kısıtı, kaynak:
      -- 20260812130000_g20_lokasyon_okuma.sql:441-479).
      v_role in ('owner', 'admin')
    )
    -- G20 Faz 3b (S5) — lokasyon filtresi.
    and c.location_id in (select public.current_location_ids(p_org));
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_org_health_roster(p_org uuid, p_location uuid DEFAULT NULL::uuid)
 RETURNS TABLE(child_id uuid, first_name text, last_name text, class_id uuid, class_name text, class_color text, class_shift text, blood_type text, allergies text[], allergy_notes text, illnesses text[], diet_notes text, medication_notes text, emergency_notes text, special_condition text, riza_var boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if p_location is not null and not exists (
    select 1 from public.current_location_ids(p_org) as cl(id)
     where cl.id = p_location
  ) then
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
    and public.role_can(v_role, 'org.admin')
    -- Faz 3b (S5) — lokasyon filtresi (current_location_ids üyeliği).
    and c.location_id in (select public.current_location_ids(p_org))
    -- Faz 5 (Blok B) — p_location İKİNCİ, DAHA DAR süzgeç.
    and (p_location is null or c.location_id = p_location)
  order by c.first_name, c.last_name;
end;
$function$;

CREATE OR REPLACE FUNCTION public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email', 'contact_phone'))          -- G80 K8
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'child_document' and p_field = 'file_path')
    or (p_entity_type = 'guardian' and p_field in ('national_id', 'phone', 'email'))                         -- G80 K8
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'guardian' then
    -- G46: veli TCKN yalnız sözleşme çıktısında, sözleşme yalnız owner/admin (E3/E4).
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  end if;

  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    if not exists (
      select 1
        from child_documents cd
        join children c on c.id = cd.child_id
       where cd.id = p_entity_id
         and cd.organization_id = p_org
         and c.organization_id = p_org
         and c.deleted_at is null
         and public.role_can(v_role, 'org.admin')
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'guardian' then
    if not exists (
      select 1 from guardians g
      where g.id = p_entity_id and g.organization_id = p_org and g.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_pending_counts(p_org uuid, p_location uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_eksik_evrak int;
  v_gorusme_takip int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı;
  -- current_location_ids(p_org) üyelik doğrulaması da eklenir.
  -- (Y4-2: üyelik ifadesi `not in (select …)` yerine `not exists` — davranış aynı.)
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if not exists (
      select 1 from public.current_location_ids(p_org) as cl(id) where cl.id = p_location
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    -- eksik_evrak — G45 Görev 7 (KK6): en az bir gerekli belgesi eksik olan
    -- ÇOCUK sayısı (belge sayısı değil). İfade, get_document_compliance'ın
    -- (20260903140000_g45_uyum_duzeltme.sql) "hucre"/"hesap" CTE'lerindeki
    -- gerekli/eksik tanımının BİREBİR mantıksal kopyasıdır — assert 19 bu
    -- pariteyi kilitler. owner/admin: current_location_ids(p_org) + p_location
    -- süzgeci (roster CTE'yle AYNI).
    select count(distinct r.id) into v_eksik_evrak
    from (
      select c.id, c.enrollment_date, c.special_education
      from children c
      where c.organization_id = p_org
        and c.deleted_at is null
        and c.status in ('active','on_leave')
        and c.location_id in (select public.current_location_ids(p_org))
        and (p_location is null or c.location_id = p_location)
    ) r
    join document_catalog dc on dc.organization_id = p_org and dc.aktif
    left join child_documents cd
      on cd.organization_id = p_org and cd.child_id = r.id and cd.doc_type = dc.doc_type
    where (dc.zorunluluk = 'zorunlu'
           or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and r.special_education))
      and (coalesce(cd.durum,'bekleniyor') not in ('teslim_edildi','onaylandi')
           or (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < public.aktif_egitim_yili()));

    -- gorusme_takip — Y4-2: takip günü İstanbul bugününe gelmiş / geçmiş ve "Takip tamamlandı"
    -- işaretlenmemiş görüşme notu sayısı (follow_up_date boşsa sayılmaz). Kampüs süzgeci eksik_evrak
    -- ile AYNI kalıp: current_location_ids(p_org) + p_location.
    select count(*) into v_gorusme_takip
    from guardian_meeting_notes n
    where n.organization_id = p_org
      and n.follow_up_done_at is null
      and n.follow_up_date <= (now() at time zone 'Europe/Istanbul')::date
      and n.location_id in (select public.current_location_ids(p_org))
      and (p_location is null or n.location_id = p_location);

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'eksik_evrak', v_eksik_evrak,
      'gorusme_takip', v_gorusme_takip
    );
  end if;

  return '{}'::jsonb;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_staff_leave(p_org uuid, p_staff uuid, p_type text, p_from date, p_to date, p_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_note text := trim(coalesce(p_note, ''));
  v_staff staff_members%rowtype;
  v_leave_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — owner/admin/teacher DIŞINDAKİ hiçbir rol (parent DAHİL)
  -- bu kapıdan geçemez.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 3: Girdi — izinTalepSchema (@shared/leave) sınırlarının SQL
  -- seviyesi aynası (tablo CHECK'leriyle BİREBİR — savunma derinliği).
  if p_type is null or p_type not in ('yillik', 'hastalik', 'mazeret', 'ucretsiz') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: staff aktif + org'a ait (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — pasif/arşivlenmiş personel için de yeni bir
  -- izin talebi açılamaz).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org and active = true;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: staff_members.location_id (rowtype
  -- zaten okundu).
  if not exists (
    select 1 from public.current_location_ids(p_org) as cl(id)
     where cl.id = v_staff.location_id
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into staff_leaves (
    organization_id, staff_id, type, start_date, end_date, note, status, requested_by
  ) values (
    p_org, p_staff, p_type, p_from, p_to, nullif(v_note, ''), 'pending', auth.uid()
  )
  returning id into v_leave_id;

  -- Audit (TASARIM KARARI 5): NOT (serbest metin, BEYAN) SIZMAZ — yalnız
  -- staff_id+type+tarihler.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.created', 'staff_leave', v_leave_id,
          jsonb_build_object('staff_id', p_staff, 'type', p_type,
                              'start_date', p_from, 'end_date', p_to));

  return v_leave_id;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- (5) F6 — role_can: öğretmen ve muhasebe girdileri ve member.invite çıkar
-- ════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.role_can(p_role text, p_permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.privacy'          then p_role in ('owner','admin') -- G55 KARAR-019: KVKK yönetimi (rıza/hukuki metin/saklama) admin'e açıldı
    when 'org.audit'            then p_role = 'owner'            -- G55 KARAR-022: denetim izi (get_audit_entries + kısıtlı fatura/tahsilat) YALNIZ owner — denetlenen kişi kendi izini okumamalı
    when 'child.create'         then p_role in ('owner','admin')
    when 'class.manage'         then p_role in ('owner','admin')
    when 'attendance.take'      then p_role in ('owner','admin')
    when 'attendance.history'   then p_role in ('owner','admin')
    when 'report.write'         then p_role in ('owner','admin')
    when 'announcement.publish' then p_role in ('owner','admin')
    when 'fees.manage'          then p_role in ('owner','admin')
    when 'lottery.manage'       then p_role in ('owner','admin')
    when 'calendar.manage'      then p_role in ('owner','admin')
    when 'health.manage'        then p_role in ('owner','admin')
    when 'documents.manage'     then p_role in ('owner','admin')
    when 'absence.resolve'      then p_role in ('owner','admin')
    when 'contacts.approve'     then p_role in ('owner','admin')
    when 'staff.manage'         then p_role in ('owner','admin')
    when 'leave.manage'         then p_role in ('owner','admin')
    when 'transport.manage'     then p_role in ('owner','admin')
    when 'expense.manage'       then p_role in ('owner','admin')
    when 'reminders.use'        then p_role in ('owner','admin')
    when 'org.admin'            then p_role in ('owner','admin')
    when 'org.staff'            then p_role in ('owner','admin')
    when 'children.finance'     then p_role in ('owner','admin')
    when 'locations.manage'     then p_role in ('owner','admin')
    when 'bulletin.write'       then p_role in ('owner','admin')
    when 'attendance.alerts'    then p_role in ('owner','admin')
    when 'analytics.view'       then p_role in ('owner','admin') -- G87: /reports/analytics + Duyurular Analitik sekmesi
    else false
  end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- (6) F7 — 3 işlev düşer (zincirleme silme yok)
-- ════════════════════════════════════════════════════════════════════

drop function public.current_teacher_class_ids();
drop function public.current_teacher_child_ids();
drop function public.accounting_children_list(uuid);
