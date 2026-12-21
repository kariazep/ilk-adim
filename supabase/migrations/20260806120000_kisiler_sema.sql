-- Dalga 3 (sağlık & kayıt) Görev 17 — child_contacts acil-kişi/teslim-yetkisi
-- durum-makinesi: personel doğrudan onaylı kişi ekler, veli kendi çocuğu için
-- kişi ÖNERİR (pending), owner/admin önerilen kişiyi onaylar/reddeder. Kaynak:
-- .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-17-brief.md (Görev
-- 17 Adım 1) + orkestratör devir notu (Görev 16→17 BAĞLAYICI).
--
-- TASARIM KARARI 1 (rıza kapısı YOK — devir notu AYNEN): acil kişi/teslim
-- yetkisi kaydı sağlık verisi (PHI) DEĞİLDİR — child_documents/absence_
-- notices İLE AYNI ilke, yalnız standart ÜÇ KAPI'dan (rol + abonelik + girdi)
-- geçer, dördüncü bir rıza kapısı YOKTUR.
--
-- TASARIM KARARI 2 (durum-makinesi kalıbı — resolve_kvkk_request/resolve_
-- absence_notice emsali AYNEN): FOR UPDATE satır kilidi + redde zorunlu not +
-- yalnız 'pending' işlenebilir (gecersiz_durum). resolve_child_contact'ta da
-- abonelik kapısı VAR (absence_notice_sema.sql TASARIM KARARI 3'teki AYNI
-- gerekçe — Global Kısıtlar'daki "her yazma RPC'sinde ÜÇ KAPI" kuralı BAĞLAYICI,
-- devir notu da resolve dahil tüm yazmalarda ÜÇ KAPI istiyor).
--
-- TASARIM KARARI 3 (audit — kapalı katalog, devir notu AYNEN + FİX TURU 1):
--   - add_child_contact (personel, DOĞRUDAN approved) VE request_child_contact
--     (veli, pending) AYNI anahtarı ('contact.requested') kullanır — ikisi de
--     "çocuğa yeni bir acil-kişi kaydı ÖNERİLDİ" olayıdır, farkı diff'teki
--     `status` alanı taşır ('approved' vs 'pending'). İki AYRI RPC'nin AYNI
--     literal action string'i üretmesi audit-actions.test.ts'in dosya-bazlı
--     taramasını ETKİLEMEZ (her ikisi de katalogda zaten var olan TEK anahtarla
--     eşleşir).
--   - FİX TURU 1 (inceleme — Important): update_child_contact/delete_child_
--     contact İLK yazımda HİÇBİR audit_log satırı YAZMIYORDU — bu izsiz bir
--     yazma yüzeyiydi: can_pickup (çocuğu teslim alma yetkisi) sessizce
--     değiştirilebiliyor, onaylı kayıt hard-delete edilebiliyordu; dalganın
--     HER yazma RPC'si audit'li olmalıyken en hassas yüzey (teslim yetkisi)
--     istisna OLAMAZDI. Düzeltme: iki yeni anahtar eklendi (`contact.updated`,
--     `contact.deleted`, packages/shared/src/audit-actions.ts) — updated diff'i
--     contact_id + can_pickup (YENİ değer) taşır; deleted diff'i contact_id +
--     can_pickup (SİLİNMEDEN ÖNCEKİ değer, satır zaten yok olduğundan silme
--     ÖNCESİ okunur) taşır.
--   - Audit veri-minimizasyonu (health_profile.updated/child_document.updated
--     İLE AYNI ilke): kişinin ADI/TELEFONU audit_log'a asla YAZILMAZ; diff
--     yalnız contact_id/relationship/can_pickup/status gibi alanlar taşır;
--     child_document.updated kalıbıyla AYNEN entity_id = p_child (çocuğun id'si
--     — kişi kaydının kendi id'si DEĞİL), entity_type = 'child_contact'.
--
-- TASARIM KARARI 4 (RLS SELECT — devir notu AYNEN): veli SELECT'i child-bazlı
-- TEK policy (absence_notices'teki "mazeret RLS kalıbı" — requested_by DEĞİL,
-- child_id in current_guardian_child_ids()); bu TEK policy zaten hem kendi
-- çocuğunun approved kayıtlarını HEM pending/rejected taleplerini kapsar
-- (status filtresi YOK — absence_notices guardian policy'siyle BİREBİR aynı
-- yapı). Teacher SELECT'i de aynı şekilde status filtresiz (child_documents/
-- absence_notices'teki teacher policy kalıbı AYNEN — "teslim listesi görme
-- ihtiyacı" personelin approved/pending ayrımını ekranda yapmasını ENGELLEMEZ,
-- RLS katmanında ekstra bir daraltma İSTENMEDİ); resolve/update/delete
-- teacher'a HİÇ açılmaz (rol kapısı owner/admin'e daraltılmış RPC'ler).

-- ════════════════════════════════════════════════════════════════════
-- 1. child_contacts tablosu — organization_id İLK kolon; status/uzunluk/
--    telefon CHECK'leri (@shared/contacts kisiOnerSchema'yla BİREBİR).
-- ════════════════════════════════════════════════════════════════════

create table child_contacts (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  name text not null,
  relationship text not null,
  phone text not null,
  can_pickup boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by uuid references auth.users(id),   -- NULL = personel doğrudan ekledi
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint child_contacts_name_check check (length(name) > 0 and length(name) <= 120),
  constraint child_contacts_relationship_check check (length(relationship) > 0 and length(relationship) <= 60),
  constraint child_contacts_phone_check check (phone ~ '^\+?[0-9 ]{10,17}$')
);
create index on child_contacts (organization_id);
create index child_contacts_child_idx on child_contacts (child_id);
-- G18 "Bekleyen Kişi Talepleri" paneli (absence_notices'teki org_status_idx
-- emsali) için — org+status ile filtrelenecek.
create index child_contacts_org_status_idx on child_contacts (organization_id, status);

create trigger set_updated_at before update on public.child_contacts
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: personel (owner/admin org geneli + teacher-of-child,
--    child_documents/absence_notices'teki "ayrı-policy-OR'lanır" kalıbı
--    AYNEN) + guardian KENDİ ÇOCUĞUNUN kayıtları (TASARIM KARARI 4 — child-
--    bazlı TEK policy, status filtresiz). Yazma policy'si HİÇ YOK — yalnız
--    aşağıdaki SECURITY DEFINER RPC'ler.
-- ════════════════════════════════════════════════════════════════════

alter table child_contacts enable row level security;

create policy "child_contacts_staff_select" on child_contacts
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "child_contacts_teacher_select" on child_contacts
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

create policy "child_contacts_guardian_select" on child_contacts
  for select using ( child_id in (select public.current_guardian_child_ids()) );

-- Yalnız SELECT grant'ı — absence_notices/child_documents İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız aşağıdaki
-- SECURITY DEFINER RPC'lerden geçer (fonksiyon sahibi olarak RLS'i atlar).
grant select on child_contacts to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. add_child_contact(p_org, p_child, p_name, p_relationship, p_phone,
--    p_can_pickup) returns uuid — owner/admin, DOĞRUDAN approved.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.add_child_contact(
  p_org uuid,
  p_child uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_contact_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin doğrudan onaylı kişi ekleyebilir.
  if v_role not in ('owner', 'admin') then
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

  -- ÜÇ KAPI 3: Girdi — kisiOnerSchema sınırlarının SQL seviyesi aynası
  -- (tablo CHECK'leriyle BİREBİR — savunma derinliği, erken 'gecersiz_girdi').
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into child_contacts (
    organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by
  ) values (
    p_org, p_child, v_name, v_relationship, v_phone, p_can_pickup, 'approved', null
  )
  returning id into v_contact_id;

  -- Audit (TASARIM KARARI 3): request_child_contact İLE AYNI anahtar
  -- ('contact.requested') — diff'teki status='approved' iki yolu ayırt eder.
  -- Kişi ADI/TELEFONU audit'e YAZILMAZ; entity_id = p_child (child_document.
  -- updated kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.requested', 'child_contact', p_child,
          jsonb_build_object('contact_id', v_contact_id, 'relationship', v_relationship,
                              'can_pickup', p_can_pickup, 'status', 'approved'));

  return v_contact_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. request_child_contact(aynı imza) returns uuid — parent (kendi çocuğu),
--    pending.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.request_child_contact(
  p_org uuid,
  p_child uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_contact_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız parent önerebilir (kendi çocuğu, rol-özel
  -- daraltma org-korelasyon guard'ından SONRA); owner/admin/teacher bu
  -- kapıdan geçemez (create_absence_notice kalıbı AYNEN).
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — add_child_contact İLE AYNI sınırlar.
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: parent yalnız KENDİ çocuğu için kişi önerebilir.
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  insert into child_contacts (
    organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by
  ) values (
    p_org, p_child, v_name, v_relationship, v_phone, p_can_pickup, 'pending', auth.uid()
  )
  returning id into v_contact_id;

  -- Audit (TASARIM KARARI 3): add_child_contact İLE AYNI anahtar — diff'teki
  -- status='pending' iki yolu ayırt eder.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.requested', 'child_contact', p_child,
          jsonb_build_object('contact_id', v_contact_id, 'relationship', v_relationship,
                              'can_pickup', p_can_pickup, 'status', 'pending'));

  return v_contact_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. resolve_child_contact(p_org, p_contact, p_approve, p_note default null)
--    returns void — owner/admin; FOR UPDATE + redde zorunlu not + pending-
--    değilse gecersiz_durum (resolve_kvkk_request/resolve_absence_notice
--    emsali AYNEN — TASARIM KARARI 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_child_contact(
  p_org uuid,
  p_contact uuid,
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
  v_contact child_contacts%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — brief AYNEN "resolve_child_contact owner/admin").
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 2 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_contact.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- REDDE not ZORUNLU (resolve_absence_notice İLE AYNI ilke — onayda not
  -- opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  update child_contacts
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_contact and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.resolved', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'status', v_new_status,
                              'resolution_note', nullif(v_note, '')));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. update_child_contact(p_org, p_contact, p_name, p_relationship, p_phone,
--    p_can_pickup) returns void — owner/admin, YALNIZ approved üstünde.
--    FİX TURU 1: audit_log'a 'contact.updated' yazar (diff: contact_id +
--    can_pickup YENİ değer — ad/telefon YİNE HARİÇ, veri-minimizasyonu).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.update_child_contact(
  p_org uuid,
  p_contact uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_child_contact İLE AYNI okuma-değiştirme
  -- güvence deseni).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ approved üstünde (brief AYNEN) — pending/rejected kayıt
  -- düzenlenemez (önce resolve edilmeli).
  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  update child_contacts
     set name = v_name,
         relationship = v_relationship,
         phone = v_phone,
         can_pickup = p_can_pickup
   where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): teslim yetkisi (can_pickup) sessizce değişemez —
  -- diff YALNIZ contact_id + can_pickup (YENİ değer) taşır; ad/telefon/
  -- yakınlık İÇERİK olarak audit'e YAZILMAZ (health_profile.updated İLE AYNI
  -- veri-minimizasyonu ilkesi); entity_id = v_contact.child_id (contact.
  -- requested/resolved İLE AYNI kalıp).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.updated', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', p_can_pickup));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. delete_child_contact(p_org, p_contact) returns void — owner/admin,
--    YALNIZ approved üstünde. FİX TURU 1: audit_log'a 'contact.deleted'
--    yazar (diff: contact_id + can_pickup — SİLİNMEDEN ÖNCEKİ değer, satır
--    zaten yok olduğundan silme ÖNCESİ FOR UPDATE ile okunan v_contact'tan).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_child_contact(
  p_org uuid,
  p_contact uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  delete from child_contacts where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): onaylı kayıt hard-delete edilse bile iz kalır — diff
  -- YALNIZ contact_id + can_pickup (silinmeden ÖNCEKİ değer) taşır; ad/
  -- telefon/yakınlık YİNE HARİÇ (veri-minimizasyonu ilkesi AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.deleted', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', v_contact.can_pickup));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.add_child_contact(uuid, uuid, text, text, text, boolean) from public;
grant execute on function public.add_child_contact(uuid, uuid, text, text, text, boolean) to authenticated, service_role;

revoke execute on function public.request_child_contact(uuid, uuid, text, text, text, boolean) from public;
grant execute on function public.request_child_contact(uuid, uuid, text, text, text, boolean) to authenticated, service_role;

revoke execute on function public.resolve_child_contact(uuid, uuid, boolean, text) from public;
grant execute on function public.resolve_child_contact(uuid, uuid, boolean, text) to authenticated, service_role;

revoke execute on function public.update_child_contact(uuid, uuid, text, text, text, boolean) from public;
grant execute on function public.update_child_contact(uuid, uuid, text, text, text, boolean) to authenticated, service_role;

revoke execute on function public.delete_child_contact(uuid, uuid) from public;
grant execute on function public.delete_child_contact(uuid, uuid) to authenticated, service_role;
