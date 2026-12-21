-- G23 Faz 3 — bülten RPC katmanı: `role_can`'e `bulletin.write` anahtarı +
-- 9 SECURITY DEFINER RPC (save/publish/delete_bulletin, mark_bulletin_read,
-- bulletin_unread_summary, get_missing_photo_consents, save_bulletin_
-- settings, finalize/delete_bulletin_photo_row). Kaynak: docs/plans/23-
-- gunluk-bulten.md §3 (`20260815130000_g23_bulten_rpc.sql` bloğu) + §4 Faz 3
-- (kullanıcı onaylı plan), G23 Faz 3 görev kartı (Opus). İskelet:
-- 20260811110000_g20_lokasyon_matris.sql:46-85 (role_can EN SON gövde +
-- İSTİSNA duruşu), 20260805200000_gelisim_sema.sql:119-266 (save/publish_
-- development_report — ÜÇ KAPI + durum makinesi tabanı), 20260805061642_
-- mesajlasma_rpc.sql:108-176 (mark_thread_read/unread_summary), 20260813120000_
-- g21_sofor_rpc.sql:163-446 (save_driver — jsonb girdi kapısı + lokasyon
-- kapısı), 20260807140000_media_db_cifti.sql (finalize/delete_media_row —
-- atomik DB çifti), 20260804110000_consents.sql:180-186,225-231 (açık-rıza
-- sorgu kalıbı), 20260814140000_g22_contact_silme_korumasi.sql:110-117 (ÜÇLÜ
-- revoke grant kilidi).
--
-- BU MİGRATION EDGE FUNCTION/İSTEMCİ KODU/ŞEMA YAZMAZ (Faz 4/5-6'nın işi;
-- tek istisna Faz 2'nin 20260815120000 dosyasındaki bir yorum düzeltmesi —
-- AYRI commit). `packages/shared/src/permissions.ts`'e `bulletin.write`
-- EKLENMEZ (Faz 5'in işi — role_can/permissions.ts elle-senkron ikilisinin
-- SQL yarısı bu migration, TS yarısı sonraki faz).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.delete_bulletin_photo_row(uuid, uuid, uuid);
--   drop function if exists public.finalize_bulletin_photo_row(uuid, uuid, uuid, text);
--   drop function if exists public.save_bulletin_settings(jsonb);
--   drop function if exists public.get_missing_photo_consents(uuid, uuid);
--   drop function if exists public.bulletin_unread_summary(uuid);
--   drop function if exists public.mark_bulletin_read(uuid, uuid);
--   drop function if exists public.delete_bulletin(uuid, uuid);
--   drop function if exists public.publish_bulletin(uuid, uuid);
--   drop function if exists public.save_daily_bulletin(jsonb);
--   role_can: önceki tanım (bulletin.write anahtarı YOK) şu dosya:satırdadır
--     — oradan `create or replace function` ile geri yükle:
--     role_can   20260811110000_g20_lokasyon_matris.sql:46-83

-- ════════════════════════════════════════════════════════════════════
-- 1. role_can yeniden tanımı — plan §3 (Onaylı ürün kararı 3): `bulletin.
--    write` anahtarı eklendi (owner/admin/teacher). TABAN 20260811110000_
--    g20_lokasyon_matris.sql:46-83 gövdesidir — 29 mevcut `when` satırı
--    AYNEN korunur/sırası değişmez, `bulletin.write` satırı `locations.
--    manage`'den SONRA, `else`'ten ÖNCE EKLENİR. `report.write` YENİDEN
--    KULLANILMAZ/DEĞİŞTİRİLMEZ.
--
--    İSTİSNA DURUŞU (Opus K3 — anti-pattern maddesi, BİREBİR korunur): bu
--    saf SQL matris fonksiyonuna revoke YAZILMAZ, `security definer`/`set
--    search_path` EKLENMEZ, grant satırı mevcut tanımın birebir aynısı
--    (`to authenticated, anon`) — ~44 policy doğrudan çağırır; ÜÇLÜ revoke
--    uygulanırsa policy değerlendirmesi `permission denied` ile çöker.
--
--    `permissions.ts` aynası Faz 5'te eklenecek (elle-senkron ikili — plan
--    §1 Onaylı ürün kararı 3; FAZ AYRIMI: bu fazda YALNIZ SQL tarafı, Opus
--    hükmü).
-- ════════════════════════════════════════════════════════════════════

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
    when 'bulletin.write'       then p_role in ('owner','admin','teacher')
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_daily_bulletin(p jsonb) returns uuid — taslak oluştur/güncelle +
--    yayımlı düzenleme. Taban: save_development_report (20260805200000:
--    119-206). İmza AYNEN `(p jsonb)` — organizasyon kimliği `p->>
--    'organizationId'` anahtarından (camelCase, save_driver'ın p_data
--    konvansiyonu) okunur ve uuid biçim kapısından geçirilir (save_driver:
--    333-336 regex kalıbı) — bu, rol/abonelik kapılarını değerlendirebilmek
--    için ZORUNLU bir ön-adımdır (org id doğrudan parametre DEĞİL, jsonb
--    içinde geliyor), "kapı sırası"nın (rol→abonelik→girdi→…) BİR PARÇASI
--    SAYILMAZ — yalnız v_org'u üretir.
--
--    Kapı sırası (plan §3 başlığı, TÜM RPC'ler için bağlayıcı): rol →
--    abonelik → girdi → kilit → org-korelasyon → sınıf-sahipliği → lokasyon
--    → yazma → audit. Kilit/org-korelasyon/sınıf-sahipliği/lokasyon
--    sıralaması save_development_report'un GERÇEK gövdesinden (org-
--    korelasyon + rol-özel daraltma İKİSİ de FOR UPDATE'ten ÖNCE, kilit
--    yalnız güncelleme dalında) AYNEN kopyalanır.
--
--    content jsonb girdi kapısının sınırları (Faz 5'in zod şemasının
--    hedefi — raporda da tekrarlanır): yalnız `etkinlikler`/`beslenme`/
--    `uyku`/`ruh_hali`/`yarin_notlari` anahtarları kabul edilir (hepsi
--    opsiyonel, `fotograflar` bir İÇERİK anahtarı DEĞİLDİR — ayrı tablo).
--    Metin bölümleri (etkinlikler/ruh_hali/yarin_notlari) ≤2000 karakter.
--    `beslenme` nesnesi: anahtarları yalnız kahvalti/ogle/ikindi, değerleri
--    'all'|'some'|'none'. `uyku` nesnesi: `uyudu` boolean (bölüm varsa
--    zorunlu), `sure_dakika` integer 0..600 ve yalnız uyudu=true iken
--    anlamlı (uyudu=false iken gönderilirse gecersiz_girdi).
--
--    "Güncellendi" tutarlılığı (karar b): yayımlı satırda (status=
--    'published') title/content/bulletin_date HİÇBİRİ değişmemiş VE
--    childNotes'ta gerçek bir ekleme/güncelleme/silme YOKSA `daily_
--    bulletins`'e HİÇBİR UPDATE atılmaz (set_updated_at trigger'ı yalnız
--    GERÇEKTEN çalışan bir UPDATE ifadesinde tetiklenir — no-op resubmit
--    UPDATE atmayarak updated_at'i KORUR). childNotes upsert'i `on conflict
--    ... where note is distinct from excluded.note` ile yazılır — bu sayede
--    GET DIAGNOSTICS yalnız GERÇEK değişiklikleri sayar (aynı metinle
--    yeniden gönderim sahte-pozitif üretmez). Taslak satırda bu kısıt YOK
--    (rozet yalnız yayımlı satırda anlamlı) — taslak güncellemesi HER ZAMAN
--    UPDATE atar.
--
--    childNotes tam-liste semantiği: gönderilen çocuklar upsert edilir
--    (`note` trim sonrası boşsa o öğe yok sayılır — silme davranışına
--    düşer), gönderilmeyenler silinir. Sınıf-üyeliği (gecersiz_girdi) YALNIZ
--    yazılacak (boş olmayan notlu) çocuklar için doğrulanır — salt-silme
--    niyetiyle gönderilen (boş notlu) bir childId'nin üyelik durumu
--    denetlenmez (silme zaten üyelik şartı ARAMAZ, absent-yoluyla silmeyle
--    AYNI davranış). Aynı `childId` iki kez (not boş olsa da) →
--    gecersiz_girdi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_daily_bulletin(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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

  -- KAPI 2: Abonelik (save_development_report:146-151 bloğunun BİREBİR aynısı).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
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

  -- Rol-özel daraltma: teacher → kendi sınıfı; owner/admin → lokasyon kapısı
  -- (save_driver:362-365 kalıbı; user_can_access_location KULLANILMAZ).
  if v_role = 'teacher' then
    if v_class_id not in (select public.current_teacher_class_ids()) then
      raise exception 'yetkisiz';
    end if;
  else
    if v_class.location_id not in (select public.current_location_ids(v_org)) then
      raise exception 'yetkisiz';
    end if;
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. publish_bulletin(p_organization_id, p_id) returns void —
--    publish_development_report (20260805200000:215-266) BİREBİR taban.
--    Tek sapma rol kapısı: teacher-only DEĞİL, role_can(v_role,
--    'bulletin.write'). Rol-özel daraltma FOR UPDATE'ten SONRA (:248-252
--    disiplini).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.publish_bulletin(p_organization_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_bulletin daily_bulletins%rowtype;
begin
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_organization_id and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_kvkk_request/publish_development_report emsali).
  select * into v_bulletin from daily_bulletins
   where id = p_id and organization_id = p_organization_id
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol-özel daraltma: teacher → kendi sınıfı; owner/admin → lokasyon kapısı.
  if v_role = 'teacher' then
    if v_bulletin.class_id not in (select public.current_teacher_class_ids()) then
      raise exception 'yetkisiz';
    end if;
  else
    if v_bulletin.location_id not in (select public.current_location_ids(p_organization_id)) then
      raise exception 'yetkisiz';
    end if;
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. delete_bulletin(p_organization_id, p_id) returns void — yalnız
--    taslak; foto varsa foto_var (fotolar önce EF'le silinir, yetim
--    storage nesnesi kalmaz); notes/reads FK cascade (karar o) — elle
--    DELETE YAZILMAZ (kontrolör hükmü iii, pgTAP sayımla kanıtlar).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_bulletin(p_organization_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_bulletin daily_bulletins%rowtype;
begin
  if not public.role_can(v_role, 'bulletin.write') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_organization_id and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_bulletin from daily_bulletins
   where id = p_id and organization_id = p_organization_id
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_role = 'teacher' then
    if v_bulletin.class_id not in (select public.current_teacher_class_ids()) then
      raise exception 'yetkisiz';
    end if;
  else
    if v_bulletin.location_id not in (select public.current_location_ids(p_organization_id)) then
      raise exception 'yetkisiz';
    end if;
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. mark_bulletin_read(p_organization_id, p_bulletin_id) returns void —
--    rol kapısı parent; bülten published + guardian_sees_class_on; insert
--    ... on conflict do nothing; ABONELİK KAPISI YOK (mark_thread_read:
--    108-131 emsali — okundu işareti düşük riskli); AUDITSİZ (karar c).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mark_bulletin_read(p_organization_id uuid, p_bulletin_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_b daily_bulletins%rowtype;
begin
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  select * into v_b from daily_bulletins
   where id = p_bulletin_id and organization_id = p_organization_id;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- auth.uid() DEFINER içinde de ÇAĞIRANIN kimliğidir (request.jwt.claims) —
  -- guardian_sees_class_on doğru veliyi değerlendirir.
  if v_b.status <> 'published' or not public.guardian_sees_class_on(v_b.class_id, v_b.bulletin_date) then
    raise exception 'yetkisiz';
  end if;

  insert into bulletin_reads (organization_id, bulletin_id, guardian_user_id)
  values (p_organization_id, p_bulletin_id, auth.uid())
  on conflict (bulletin_id, guardian_user_id) do nothing;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. bulletin_unread_summary(p_organization_id) returns integer (Opus Ö5)
--    — unread_summary kalıbı (20260805061642:138-176). SECURITY DEFINER
--    olduğu için RLS UYGULANMAZ → görünürlük ifadesi daily_bulletins
--    guardian policy'siyle AYNI yazılır. parent-dışı role HATA
--    FIRLATMAZ, 0 döner (rozet sorgusu her rolde çağrılabilir). Abonelik
--    kapısı YOK (okuma RPC'si).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.bulletin_unread_summary(p_organization_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_organization_id), '');
  v_count integer;
begin
  if v_role <> 'parent' then
    return 0;
  end if;

  select count(*) into v_count
  from daily_bulletins b
  where b.organization_id = p_organization_id
    and b.status = 'published'
    and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
    and not exists (
      select 1 from bulletin_reads r
      where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
    );

  return coalesce(v_count, 0);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. get_missing_photo_consents(p_organization_id, p_class_id) returns
--    setof uuid — DEFINER, consents owner/admin-RLS'ini BİLİNÇLİ aşar (dar
--    amaç: yalnız uuid listesi döner, rıza metni/tarihi SIZMAZ). Kapılar
--    bulletin.write + teacher ise sınıf-sahipliği + lokasyon. Aktif küme
--    (karar g) BİREBİR: status in ('active','on_leave') and deleted_at is
--    null — Faz 4'ün EF'i AYNI ifadeyi tekrarlayacak. children.photo_
--    consent KULLANILMAZ (doğruluk kaynağı consents). Abonelik kapısı YOK
--    (okuma). Hata FIRLATMAZ (parent hariç) — rıza tamsa boş küme döner.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_missing_photo_consents(p_organization_id uuid, p_class_id uuid)
returns setof uuid
language plpgsql
stable
security definer
set search_path = public
as $$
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

  if v_role = 'teacher' then
    if p_class_id not in (select public.current_teacher_class_ids()) then
      raise exception 'yetkisiz';
    end if;
  else
    if v_class.location_id not in (select public.current_location_ids(p_organization_id)) then
      raise exception 'yetkisiz';
    end if;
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- 8. save_bulletin_settings(p jsonb) returns void — owner/admin, tek satır
--    upsert. Rol anahtarı BİLİNÇLİ SEÇİM (Opus Ö2): `org.settings` —
--    Faz 6 ayarlar sekmesinin izniyle AYNI anahtar (bulletin.write DEĞİL —
--    o anahtar teacher'ı da kapsar, ama bülten AYARLARINI değiştirmek
--    yönetim işidir, günlük bülten YAZMAK değil). jsonb anahtarları
--    (camelCase): organizationId + bolumEtkinlikler/bolumBeslenme/
--    bolumUyku/bolumRuhHali/bolumYarinNotlari/bolumFotograflar — ALTISI DA
--    ZORUNLU (tam-değiştirme/PUT sözleşmesi, save_driver'ın status dersi:
--    gönderilmeyen bir bayrak sessizce default'a DÜŞEMEZ). Abonelik kapısı
--    VAR (yazma RPC'si).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_bulletin_settings(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_etkinlikler_raw jsonb := p->'bolumEtkinlikler';
  v_beslenme_raw jsonb := p->'bolumBeslenme';
  v_uyku_raw jsonb := p->'bolumUyku';
  v_ruh_hali_raw jsonb := p->'bolumRuhHali';
  v_yarin_notlari_raw jsonb := p->'bolumYarinNotlari';
  v_fotograflar_raw jsonb := p->'bolumFotograflar';
  v_etkinlikler boolean;
  v_beslenme boolean;
  v_uyku boolean;
  v_ruh_hali boolean;
  v_yarin_notlari boolean;
  v_fotograflar boolean;
  v_existing bulletin_settings%rowtype;
  v_is_new boolean;
  v_diff jsonb := '{}'::jsonb;
begin
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;
  v_role := coalesce(public.current_role(v_org), '');

  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Altı bayrak da ZORUNLU (fail-closed jsonb okuma — anahtar-yok ≠ null,
  -- servis_sema.sql:215-220 kalıbı AYNEN).
  if v_etkinlikler_raw is null or jsonb_typeof(v_etkinlikler_raw) <> 'boolean'
     or v_beslenme_raw is null or jsonb_typeof(v_beslenme_raw) <> 'boolean'
     or v_uyku_raw is null or jsonb_typeof(v_uyku_raw) <> 'boolean'
     or v_ruh_hali_raw is null or jsonb_typeof(v_ruh_hali_raw) <> 'boolean'
     or v_yarin_notlari_raw is null or jsonb_typeof(v_yarin_notlari_raw) <> 'boolean'
     or v_fotograflar_raw is null or jsonb_typeof(v_fotograflar_raw) <> 'boolean'
  then
    raise exception 'gecersiz_girdi';
  end if;

  v_etkinlikler := (p->>'bolumEtkinlikler')::boolean;
  v_beslenme := (p->>'bolumBeslenme')::boolean;
  v_uyku := (p->>'bolumUyku')::boolean;
  v_ruh_hali := (p->>'bolumRuhHali')::boolean;
  v_yarin_notlari := (p->>'bolumYarinNotlari')::boolean;
  v_fotograflar := (p->>'bolumFotograflar')::boolean;

  select * into v_existing from bulletin_settings where organization_id = v_org for update;
  v_is_new := not found;

  insert into bulletin_settings (
    organization_id, bolum_etkinlikler, bolum_beslenme, bolum_uyku,
    bolum_ruh_hali, bolum_yarin_notlari, bolum_fotograflar
  ) values (
    v_org, v_etkinlikler, v_beslenme, v_uyku, v_ruh_hali, v_yarin_notlari, v_fotograflar
  )
  on conflict (organization_id) do update set
    bolum_etkinlikler = excluded.bolum_etkinlikler,
    bolum_beslenme = excluded.bolum_beslenme,
    bolum_uyku = excluded.bolum_uyku,
    bolum_ruh_hali = excluded.bolum_ruh_hali,
    bolum_yarin_notlari = excluded.bolum_yarin_notlari,
    bolum_fotograflar = excluded.bolum_fotograflar;

  -- Audit diff yalnız DEĞİŞEN bayrakları taşır (satır yoksa tümü "yeni" sayılır).
  if v_is_new then
    v_diff := jsonb_build_object(
      'bolum_etkinlikler', v_etkinlikler, 'bolum_beslenme', v_beslenme, 'bolum_uyku', v_uyku,
      'bolum_ruh_hali', v_ruh_hali, 'bolum_yarin_notlari', v_yarin_notlari, 'bolum_fotograflar', v_fotograflar
    );
  else
    if v_existing.bolum_etkinlikler is distinct from v_etkinlikler then
      v_diff := v_diff || jsonb_build_object('bolum_etkinlikler', v_etkinlikler);
    end if;
    if v_existing.bolum_beslenme is distinct from v_beslenme then
      v_diff := v_diff || jsonb_build_object('bolum_beslenme', v_beslenme);
    end if;
    if v_existing.bolum_uyku is distinct from v_uyku then
      v_diff := v_diff || jsonb_build_object('bolum_uyku', v_uyku);
    end if;
    if v_existing.bolum_ruh_hali is distinct from v_ruh_hali then
      v_diff := v_diff || jsonb_build_object('bolum_ruh_hali', v_ruh_hali);
    end if;
    if v_existing.bolum_yarin_notlari is distinct from v_yarin_notlari then
      v_diff := v_diff || jsonb_build_object('bolum_yarin_notlari', v_yarin_notlari);
    end if;
    if v_existing.bolum_fotograflar is distinct from v_fotograflar then
      v_diff := v_diff || jsonb_build_object('bolum_fotograflar', v_fotograflar);
    end if;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'bulletin_settings.updated', 'bulletin_settings', v_org, v_diff);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 9-10. finalize_bulletin_photo_row / delete_bulletin_photo_row —
--    media_db_cifti.sql:51-128 SATIR HİZALI KLON. KAPI SORUMLULUĞU
--    DEĞİŞMEZ (emsalin :21-30 doktrini): rol/abonelik/rıza-beyan/sınıf-
--    sahipliği/upload_sig/magic-byte kapılarının TAMAMI Faz 4'ün EF'inde
--    kalır — bu iki RPC yalnız ZATEN yetkilendirilmiş yazmayı ATOMİKLEŞTİRİR,
--    YENİ bir yetki kararı VERMEZ. İKİSİ DE `daily_bulletins.updated_at`'i
--    günceller (karar b: foto eklemek/silmek de "güncellendi"dir) ve audit
--    yazar. YALNIZ service_role'e grant (authenticated ASLA çağıramaz).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.finalize_bulletin_photo_row(
  p_organization_id uuid,
  p_bulletin_id uuid,
  p_uploaded_by uuid,
  p_storage_path text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into bulletin_photos (organization_id, bulletin_id, storage_path, uploaded_by)
  values (p_organization_id, p_bulletin_id, p_storage_path, p_uploaded_by)
  returning id into v_id;

  update daily_bulletins set updated_at = now()
   where id = p_bulletin_id and organization_id = p_organization_id;

  -- Audit: diff FOTO YOLU TAŞIMAZ — yalnız bulletin_id.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, p_uploaded_by, 'bulletin.photo_uploaded', 'bulletin_photo', v_id,
          jsonb_build_object('bulletin_id', p_bulletin_id));

  return v_id;
end;
$$;

create or replace function public.delete_bulletin_photo_row(
  p_organization_id uuid,
  p_id uuid,
  p_actor_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_storage_path text;
  v_bulletin_id uuid;
begin
  select storage_path, bulletin_id into v_storage_path, v_bulletin_id
  from bulletin_photos
  where id = p_id and organization_id = p_organization_id
  for update;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  delete from bulletin_photos where id = p_id and organization_id = p_organization_id;

  update daily_bulletins set updated_at = now()
   where id = v_bulletin_id and organization_id = p_organization_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, p_actor_id, 'bulletin.photo_deleted', 'bulletin_photo', p_id,
          jsonb_build_object('bulletin_id', v_bulletin_id));

  return v_storage_path;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler — G09 dersi (20260814140000:110-117 kalıbı AYNEN): PUBLIC ile
-- anon/authenticated AYRI grantee'dir, üçü de açıkça revoke edilir.
--
-- Diğer 7 fonksiyon: ÜÇLÜ revoke → yalnız `authenticated`'a grant (DAR
-- DURUŞ, BİLİNÇLİ SEÇİM): `unread_summary` emsali `to authenticated,
-- service_role` verirdi ama bu fazın 7 RPC'sinden HİÇBİRİNİ bir Edge
-- Function çağırmaz (foto çifti zaten ayrı, service_role-yalnız) —
-- service_role eklemek kullanılmayacak bir yetkiyi genişletmek olurdu.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_daily_bulletin(jsonb) from public;
revoke execute on function public.save_daily_bulletin(jsonb) from anon;
revoke execute on function public.save_daily_bulletin(jsonb) from authenticated;
grant  execute on function public.save_daily_bulletin(jsonb) to authenticated;

revoke execute on function public.publish_bulletin(uuid, uuid) from public;
revoke execute on function public.publish_bulletin(uuid, uuid) from anon;
revoke execute on function public.publish_bulletin(uuid, uuid) from authenticated;
grant  execute on function public.publish_bulletin(uuid, uuid) to authenticated;

revoke execute on function public.delete_bulletin(uuid, uuid) from public;
revoke execute on function public.delete_bulletin(uuid, uuid) from anon;
revoke execute on function public.delete_bulletin(uuid, uuid) from authenticated;
grant  execute on function public.delete_bulletin(uuid, uuid) to authenticated;

revoke execute on function public.mark_bulletin_read(uuid, uuid) from public;
revoke execute on function public.mark_bulletin_read(uuid, uuid) from anon;
revoke execute on function public.mark_bulletin_read(uuid, uuid) from authenticated;
grant  execute on function public.mark_bulletin_read(uuid, uuid) to authenticated;

revoke execute on function public.bulletin_unread_summary(uuid) from public;
revoke execute on function public.bulletin_unread_summary(uuid) from anon;
revoke execute on function public.bulletin_unread_summary(uuid) from authenticated;
grant  execute on function public.bulletin_unread_summary(uuid) to authenticated;

revoke execute on function public.get_missing_photo_consents(uuid, uuid) from public;
revoke execute on function public.get_missing_photo_consents(uuid, uuid) from anon;
revoke execute on function public.get_missing_photo_consents(uuid, uuid) from authenticated;
grant  execute on function public.get_missing_photo_consents(uuid, uuid) to authenticated;

revoke execute on function public.save_bulletin_settings(jsonb) from public;
revoke execute on function public.save_bulletin_settings(jsonb) from anon;
revoke execute on function public.save_bulletin_settings(jsonb) from authenticated;
grant  execute on function public.save_bulletin_settings(jsonb) to authenticated;

-- Foto çifti: YALNIZ service_role (authenticated ASLA — emsalin :21-30
-- doktrini AYNEN, G09 dersi gereği burada da ÜÇLÜ revoke tam yazılır).
revoke execute on function public.finalize_bulletin_photo_row(uuid, uuid, uuid, text) from public;
revoke execute on function public.finalize_bulletin_photo_row(uuid, uuid, uuid, text) from anon;
revoke execute on function public.finalize_bulletin_photo_row(uuid, uuid, uuid, text) from authenticated;
grant  execute on function public.finalize_bulletin_photo_row(uuid, uuid, uuid, text) to service_role;

revoke execute on function public.delete_bulletin_photo_row(uuid, uuid, uuid) from public;
revoke execute on function public.delete_bulletin_photo_row(uuid, uuid, uuid) from anon;
revoke execute on function public.delete_bulletin_photo_row(uuid, uuid, uuid) from authenticated;
grant  execute on function public.delete_bulletin_photo_row(uuid, uuid, uuid) to service_role;
