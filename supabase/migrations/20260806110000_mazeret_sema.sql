-- Dalga 3 (sağlık & kayıt) Görev 15 — absence_notices durum-makinesi: veli
-- mazeret bildirimi (tarih aralığı + tür + açıklama + opsiyonel belge) +
-- öğretmen/owner/admin onayında OTOMATİK excused yazımı. Kaynak:
-- .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-15-brief.md (Görev
-- 15 Adım 1) + docs/superpowers/specs/2026-08-05-dalga-3-saglik-kayit-design.md
-- §4 ("Mazeret bildirimleri — YENİ, İlkadım'da yok").
--
-- TASARIM KARARI 1 (rıza kapısı YOK — orkestratör devir notu AYNEN): mazeret
-- sağlık-verisi rıza kapısına (consents.health_data) GİRMEZ — bildirim metni
-- (description) veli BEYANI'dır, reason_type='hastalik' olsa bile ham PHI
-- DEĞİLDİR (child_health_profiles/medication_logs'un rıza-kapılı GERÇEK
-- sağlık kaydından farklı). create_absence_notice/resolve_absence_notice
-- yalnız standart ÜÇ KAPI'dan (rol+abonelik+girdi) geçer.
--
-- TASARIM KARARI 2 (document_path doğrulaması — G13 devir notu AYNEN): bu
-- RPC hiçbir storage nesnesi YAZMAZ/OKUMAZ (manage-child-documents EF'i
-- absence-notice finalize'ında SATIR YAZMAZ, bkz. o EF'in dosya başı notu —
-- "G15'in create_absence_notice RPC'si yazacak"). SQL'den nesne-varlığı
-- TEYİT EDİLEMEZ (storage ayrı bir alt sistem) — bu yüzden doğrulama yalnız
-- YOL BİÇİMİNE bakar: NULL (belgesiz bildirim) YA DA EF'in ürettiği
-- `{organization_id}/absence-notices/{child_id}/{uuid}.{ext}` ÖNEKİYLE
-- eşleşen bir LIKE deseni. Sahte bir path (örn. başka bir çocuğun klasörü)
-- yol-öneki kontrolünden GEÇEMEZ; nesnenin GERÇEKTEN var olup olmadığı bu
-- RPC'nin sorumluluğu DEĞİLDİR (rapora taşınan bilinçli sınır).
--
-- TASARIM KARARI 3 (resolve_absence_notice'ta abonelik kapısı — gelisim_sema.
-- sql TASARIM KARARI 2'nin AYNI gerekçesiyle sapma): durum-makinesi emsali
-- resolve_kvkk_request bir "resolve" adımında abonelik_yok kontrolü TAŞIMIYOR
-- (yalnız create_kvkk_request'te var) — ANCAK Global Kısıtlar'daki "her domain
-- değişikliğinde ÜÇ KAPI" kuralı BAĞLAYICI olduğundan ve publish_development_
-- report (Görev 8, AYNI dalga) bu tutarlılık gerekçesiyle ZATEN aynı sapmayı
-- yapmış olduğundan, resolve_absence_notice de abonelik kapısını taşır
-- (rapora taşınacak sapma).
--
-- TASARIM KARARI 4 (haftasonu/tatil günleri filtrelenmez — orkestratör devir
-- notu AYNEN): resolve_absence_notice, date_from..date_to aralığındaki HER
-- takvim gününü işler — okul-günü/tatil filtresi YOK. attendance zaten
-- personel tarafından elle, gün gün tutulan bir kayıttır (save_attendance
-- RPC'si tek bir günü/sınıfı hedefler); onay akışının hafta sonu için de bir
-- 'excused' satırı yazması ekstra bir zarar üretmez (personel o günleri
-- zaten hiç sorgulamaz/görmez) — filtreleme eklemek okul takvimi bilgisine
-- (MEB tatil günleri) bağımlılık getirir ki bu RPC'nin kapsamı DEĞİLDİR.
--
-- TASARIM KARARI 5 (attendance zorunlu kolonları — devir notu AYNEN): mevcut
-- şema (20260727223254_operations.sql) attendance.class_id/recorded_by NOT
-- NULL'dır. class_id, notice.child_id'nin `children.class_id`sinden (FOR
-- UPDATE satırı okunduktan SONRA, tek seferlik) türetilir; recorded_by =
-- auth.uid() (bu RPC SECURITY DEFINER olsa da auth.uid() ÇAĞIRANIN kimliğini
-- verir — resolved_by/recorded_by AYNI kişi).
--
-- FİX TURU 1 (inceleme — Önemli): children.class_id NULLABLE'dır ve bu RUTİN
-- bir durumdur, "pratikte olmaz" değil — `on_class_soft_delete()` trigger'ı
-- (20260730100000_children.sql:11-20) bir sınıf soft-delete edildiğinde
-- (`classes.deleted_at` NULL→NOT-NULL) o sınıftaki TÜM çocukların class_id'
-- sini NULL'lar; yıl-sonu arşivleme/şube kapatma GÜNLÜK bir operasyondur, "asla
-- olmaz" varsayımı YANLIŞTI. Ayrıca bir çocuk mazeret talebi AÇILDIKTAN SONRA
-- soft-delete edilirse (class_id yine NULL'lanabilir, `deleted_at` filtresi
-- `select class_id into v_class_id ... where deleted_at is null` sorgusunu
-- NULL'a düşürür) aynı yola düşer. Owner/admin resolve'da teacher-özel
-- daraltmadan MUAF olduğundan (rol kapısı geniş) bu satırlara HERHANGİ bir
-- owner/admin çağrısı ile ulaşılabilir — düzeltme öncesi bu durum, attendance.
-- class_id NOT NULL kısıtına çarpıp ham bir 23502 (not_null_violation)
-- fırlatıyordu: kapalı hata sözlüğünün (yetkisiz/abonelik_yok/gecersiz_girdi/
-- gecersiz_durum) DIŞINDA, istemcinin asla haritalayamayacağı bir "sürücü
-- hatası". Düzeltme: attendance yazım döngüsünden ÖNCE v_class_id NULL
-- kontrolü eklendi — `send_message`'ın (20260805104000_mesajlasma_rpc.sql)
-- "şube atanmamış/şubede öğretmen yok" fail-closed guard'ıyla AYNI anahtar
-- (`sube_atanmadi`) yeniden kullanıldı (semantik birebir: "bu çocuğun onaya
-- konu olacağı bir şubesi yok").

-- ════════════════════════════════════════════════════════════════════
-- 1. absence_notices tablosu — organization_id İLK kolon; CHECK'ler: 4-slug
--    reason_type, 3-değer status, date_to >= date_from (brief AYNEN).
-- ════════════════════════════════════════════════════════════════════

create table absence_notices (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  date_from date not null,
  date_to date not null,
  reason_type text not null check (reason_type in ('hastalik', 'aile', 'seyahat', 'diger')),
  description text not null default '',
  document_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by uuid not null references auth.users(id),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint absence_notices_date_check check (date_to >= date_from)
);
create index on absence_notices (organization_id);
create index absence_notices_child_idx on absence_notices (child_id);
-- "Bekleyen Mazeretler" paneli (G16) için — org+status ile filtrelenecek.
create index absence_notices_org_status_idx on absence_notices (organization_id, status);

create trigger set_updated_at before update on public.absence_notices
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: personel (owner/admin org geneli + teacher-of-child,
--    child_health_profiles/development_reports'taki "ayrı-policy-OR'lanır"
--    kalıbı AYNEN) + guardian KENDİ ÇOCUĞUNUN talepleri (brief AYNEN:
--    `requested_by = auth.uid()` DEĞİL — child_id in current_guardian_
--    child_ids(), aynı çocuğun başka bir velisinin açtığı talebi de görür).
--    Yazma policy'si HİÇ YOK — yalnız aşağıdaki SECURITY DEFINER RPC'ler.
-- ════════════════════════════════════════════════════════════════════

alter table absence_notices enable row level security;

create policy "absence_notices_staff_select" on absence_notices
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "absence_notices_teacher_select" on absence_notices
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

create policy "absence_notices_guardian_select" on absence_notices
  for select using ( child_id in (select public.current_guardian_child_ids()) );

-- Yalnız SELECT grant'ı — child_documents/development_reports İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız aşağıdaki
-- SECURITY DEFINER RPC'lerden geçer (fonksiyon sahibi olarak RLS'i atlar).
grant select on absence_notices to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. create_absence_notice(p_org, p_child, p_from, p_to, p_reason,
--    p_description, p_document_path default null) returns uuid — ÜÇ KAPI.
--    Kapı sırası send_message/save_health_profile İLE AYNI: rol(dar, yalnız
--    parent) → abonelik → girdi (mazeretBildirSchema sınırları + document_path
--    LIKE doğrulaması, TASARIM KARARI 2) → org-korelasyon guard'ı → rol-özel
--    daraltma (parent kendi çocuğu) → insert+audit.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_absence_notice(
  p_org uuid,
  p_child uuid,
  p_from date,
  p_to date,
  p_reason text,
  p_description text,
  p_document_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_description, ''));
  v_notice_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız parent açabilir (kendi çocuğu, rol-özel daraltma
  -- org-korelasyon guard'ından SONRA); owner/admin/teacher DAHİL başka
  -- hiçbir rol bu kapıdan geçemez (brief: "parent ÜÇ KAPI (kendi çocuğu)").
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
  -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
  -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
  -- reason_type 4-slug'dan biri, document_path yol-öneki (TASARIM KARARI 2).
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if (p_to - p_from) > 29 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_from < current_date - 30 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_reason is null or p_reason not in ('hastalik', 'aile', 'seyahat', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_description) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_document_path is not null
     and p_document_path not like (p_org::text || '/absence-notices/' || p_child::text || '/%')
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_guardian_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: parent yalnız KENDİ çocuğu için talep açabilir.
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  insert into absence_notices (
    organization_id, child_id, date_from, date_to, reason_type, description,
    document_path, status, requested_by
  ) values (
    p_org, p_child, p_from, p_to, p_reason, v_description,
    p_document_path, 'pending', auth.uid()
  )
  returning id into v_notice_id;

  -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
  -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
  -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
          jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
                              'date_from', p_from, 'date_to', p_to));

  return v_notice_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. resolve_absence_notice(p_org, p_notice, p_approve, p_note default null)
--    returns void — teacher-of-child + owner/admin; FOR UPDATE + redde
--    zorunlu not + pending-değilse gecersiz_durum (resolve_kvkk_request
--    emsali). ONAYDA: date_from..date_to aralığındaki HER gün için attendance
--    upsert — mevcut 'present' satırlar DOKUNULMAZ (present'e denk gelen
--    günler resolution_note'a eklenir).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_absence_notice(
  p_org uuid,
  p_notice uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 3 — resolve_kvkk_request emsalinden
  -- BİLİNÇLİ sapma, gerekçe dosya başı notunda).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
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

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğunun talebini
  -- işleyebilir.
  if v_role = 'teacher' and v_notice.child_id not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir (resolve_kvkk_request/
  -- publish_development_report İLE AYNI ilke — brief AYNEN "pending değilse
  -- gecersiz_durum").
  if v_notice.status <> 'pending' then
    raise exception 'gecersiz_durum';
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) from public;
grant execute on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) to authenticated, service_role;

revoke execute on function public.resolve_absence_notice(uuid, uuid, boolean, text) from public;
grant execute on function public.resolve_absence_notice(uuid, uuid, boolean, text) to authenticated, service_role;
