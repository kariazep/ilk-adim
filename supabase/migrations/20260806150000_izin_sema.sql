-- Dalga 4 (operasyon) Görev 4 — staff_leaves izin durum-makinesi: rol-duyarlı
-- talep (owner/admin HERKES adına, teacher YALNIZ kendi köprülü kaydı için)
-- + owner/admin onay/red. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-
-- operasyon/gorev-4-brief.md (Görev 4 Adım 1) + orkestratör devir notu
-- (Görev 1→4 BAĞLAYICI — staff_members şeması/seed fixture'ları).
--
-- TASARIM KARARI 1 (rıza kapısı YOK — mazeret_sema.sql TASARIM KARARI 1 İLE
-- AYNI ilke, devir notu AYNEN): "Hastalık" izin türünde bile `note` alanı
-- personelin/talebi açanın BEYANI'dır, ham PHI DEĞİLDİR (child_health_
-- profiles/medication_logs'un rıza-kapılı GERÇEK sağlık kaydından farklı).
-- create_staff_leave/resolve_staff_leave yalnız standart ÜÇ KAPI'dan
-- (rol + abonelik + girdi) geçer, dördüncü bir rıza kapısı YOKTUR.
--
-- TASARIM KARARI 2 (çakışma ENGELLENMEZ — İlkadım bilinçli kararı, devir notu
-- AYNEN + kaynak LeaveSection.tsx:17-19,262-270): aynı personelin çakışan
-- tarih aralıklı iki izin talebi açması SQL seviyesinde ENGELLENMEZ — ne
-- tablo kısıtı ne RPC kontrolü bir "unique/exclude" kapısı taşır. Karar
-- İlkadım kaynağının kendi tasarımı ("örtüşme kontrolü UI uyarısı, admin
-- inisiyatifi") — G5 UI bu çakışmayı SORGULAYIP kullanıcıya sarı bir uyarı
-- gösterebilir, ama RPC hiçbir koşulda reddetmez.
--
-- TASARIM KARARI 3 (rol kapısı + teacher-özel daraltma — brief Adım 1 AYNEN):
-- create_staff_leave'de owner/admin HERKES adına (org'daki herhangi bir
-- staff_members satırı için) talep açabilir; teacher YALNIZ KENDİ user_id-
-- köprülü staff_members kaydı için açabilir (`staff_members.user_id =
-- auth.uid()`) — köprü yoksa (hesapsız personel — aşçı/temizlik/servis/idari
-- tipik örnek) veya başka bir personel için denerse `yetkisiz`. resolve_
-- staff_leave'de teacher HİÇ yetkili DEĞİLDİR (kendi talebini bile resolve
-- edemez — resolve_child_contact'ın "veli, talebin sahibi olsa bile
-- resolve edemez" kalıbı AYNEN, yalnız owner/admin).
--
-- TASARIM KARARI 4 (durum-makinesi kalıbı — resolve_child_contact/resolve_
-- absence_notice emsali AYNEN): FOR UPDATE satır kilidi + redde zorunlu not +
-- yalnız 'pending' işlenebilir (`gecersiz_durum`). resolve_staff_leave'de de
-- abonelik kapısı VAR (Global Kısıtlar'daki "her yazma RPC'sinde ÜÇ KAPI"
-- kuralı BAĞLAYICI — resolve dahil istisna YOK).
--
-- TASARIM KARARI 5 (audit — veri-minimizasyonu, health_profile.updated/
-- absence_notice.created İLE AYNI ilke): staff_leave.created diff'i YALNIZ
-- staff_id+type+tarihler (start_date/end_date) taşır — `note` (serbest metin,
-- "Hastalık" türünde bile BEYAN) audit_log'a ASLA yazılmaz. staff_leave.
-- resolved diff'i absence_notice.resolved/contact.resolved İLE AYNI biçimde
-- status+resolution_note+staff_id taşır. entity_type='staff_leave',
-- entity_id=izin kaydının KENDİ id'si (absence_notice.created/resolved
-- kalıbı AYNEN — child_contacts'ın "entity_id=çocuğun id'si" kalıbından
-- FARKLI, çünkü staff_leaves'in "Bugün İzinli" (G3) sorgusu zaten staff_id
-- üzerinden filtrelenecek, entity_id'nin ayrıca staff_id olması gerekmiyor).

-- ════════════════════════════════════════════════════════════════════
-- 1. staff_leaves tablosu — organization_id İLK kolon; type/status CHECK'ler;
--    end_date >= start_date CHECK (brief AYNEN).
-- ════════════════════════════════════════════════════════════════════

create table staff_leaves (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff_members(id) on delete cascade,
  type text not null check (type in ('yillik', 'hastalik', 'mazeret', 'ucretsiz')),
  start_date date not null,
  end_date date not null,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by uuid not null references auth.users(id),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_leaves_date_check check (end_date >= start_date)
);
create index on staff_leaves (organization_id);
create index staff_leaves_staff_idx on staff_leaves (staff_id);
-- G3 "Bugün İzinli" rozeti (approved + tarih-kapsayan sorgu, brief AYNEN) +
-- G5 "Bekleyen İzin Talepleri" paneli için — absence_notices/child_contacts'
-- taki org_status_idx emsali.
create index staff_leaves_org_status_idx on staff_leaves (organization_id, status);

create trigger set_updated_at before update on public.staff_leaves
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin (org geneli) + teacher (YALNIZ kendi user_id-
--    köprülü staff kaydının talepleri, brief AYNEN — child_contacts/absence_
--    notices'teki "teacher-of-child" daraltmasının staff-bridge sürümü).
--    Guardian/parent policy'si HİÇ YOK (personel izin verisi veliyi
--    ilgilendirmez). Yazma policy'si HİÇ YOK — yalnız aşağıdaki SECURITY
--    DEFINER RPC'ler.
-- ════════════════════════════════════════════════════════════════════

alter table staff_leaves enable row level security;

create policy "staff_leaves_admin_select" on staff_leaves
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "staff_leaves_teacher_select" on staff_leaves
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and staff_id in (
      select id from staff_members
       where user_id = auth.uid() and organization_id = staff_leaves.organization_id
    )
  );

-- Yalnız SELECT grant'ı — staff_members/child_contacts İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız aşağıdaki
-- SECURITY DEFINER RPC'lerden geçer (fonksiyon sahibi olarak RLS'i atlar).
grant select on staff_leaves to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. create_staff_leave(p_org, p_staff, p_type, p_from, p_to, p_note default
--    null) returns uuid — ÜÇ KAPI (TASARIM KARARI 3): rol (owner/admin
--    HERKES adına VEYA teacher) → abonelik → girdi (tür-slug, tarih sırası,
--    note ≤500) → staff aktif+org'a ait guard'ı → teacher-özel daraltma
--    (kendi köprülü kaydı) → pending insert + audit. Çakışma ENGELLENMEZ
--    (TASARIM KARARI 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_staff_leave(
  p_org uuid,
  p_staff uuid,
  p_type text,
  p_from date,
  p_to date,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_note text := trim(coalesce(p_note, ''));
  v_staff staff_members%rowtype;
  v_leave_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — owner/admin/teacher DIŞINDAKİ hiçbir rol (parent DAHİL)
  -- bu kapıdan geçemez.
  if v_role not in ('owner', 'admin', 'teacher') then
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

  -- Rol-özel daraltma (TASARIM KARARI 3): teacher yalnız KENDİ köprülü
  -- kaydı için talep açabilir — köprü yoksa (hesapsız personel) veya başka
  -- bir personel için denerse yetkisiz. owner/admin bu daraltmadan MUAF.
  if v_role = 'teacher' and (v_staff.user_id is null or v_staff.user_id <> auth.uid()) then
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. resolve_staff_leave(p_org, p_leave, p_approve, p_note default null)
--    returns void — owner/admin (teacher HİÇ yetkili DEĞİL, kendi talebini
--    bile resolve edemez); FOR UPDATE + redde zorunlu not + pending-değilse
--    gecersiz_durum (TASARIM KARARI 4).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_staff_leave(
  p_org uuid,
  p_leave uuid,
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
  v_leave staff_leaves%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — kendi talebi olsa bile, resolve_child_contact kalıbı AYNEN).
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 4 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_child_contact/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_leave from staff_leaves
   where id = p_leave and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_leave.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- REDDE not ZORUNLU (resolve_child_contact/resolve_absence_notice İLE AYNI
  -- ilke — onayda not opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  -- Çekirdek alanlar (staff_id/type/start_date/end_date) DEĞİŞMEZ — yalnız
  -- durum-makinesi alanları güncellenir.
  update staff_leaves
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_leave and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.resolved', 'staff_leave', p_leave,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_note, ''),
                              'staff_id', v_leave.staff_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.create_staff_leave(uuid, uuid, text, date, date, text) from public;
grant execute on function public.create_staff_leave(uuid, uuid, text, date, date, text) to authenticated, service_role;

revoke execute on function public.resolve_staff_leave(uuid, uuid, boolean, text) from public;
grant execute on function public.resolve_staff_leave(uuid, uuid, boolean, text) to authenticated, service_role;
