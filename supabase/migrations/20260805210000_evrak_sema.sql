-- Dalga 3 (sağlık & kayıt) Görev 12 — child_documents 8-belge matrisi şeması +
-- set_child_document toggle RPC'si. Kaynak: .superpowers/sdd/2026-08-05-
-- dalga-3-saglik-kayit/gorev-12-brief.md (Görev 12 Adım 1). G13 (EF) bu
-- tablonun `file_path` kolonunu yazacak; G14 (ekran) ikisini kullanacak.
--
-- TASARIM KARARI 1 (rıza kapısı YOK): health_profile/medication'ın aksine
-- evrak işareti (anne fotoğrafı teslim edildi mi vb.) sağlık verisi (PHI)
-- DEĞİLDİR — Global Kısıtlar'daki "Rıza kapısı YOK (evrak işareti sağlık
-- verisi değil); ÜÇ KAPI standart" talimatı AYNEN. set_child_document yalnız
-- standart üç kapıdan (rol + abonelik + girdi) geçer, dördüncü bir rıza
-- kapısı YOKTUR.
--
-- TASARIM KARARI 2 (rol kapısı — save_health_profile emsali): yazma yetkisi
-- owner/admin (org geneli) + teacher (yalnız KENDİ sınıfının çocuğu için,
-- rol-özel daraltma org-korelasyon guard'ından SONRA); parent HİÇ YAZAMAZ
-- (İlkadım'da veli evrak matrisini görmez — brief Adım 1 AYNEN, bu yüzden
-- SELECT policy'si de veliye HİÇ açılmadı, aşağıya bakınız).
--
-- TASARIM KARARI 3 (checkbox-dosya BAĞIMSIZLIĞI): `is_submitted` (toggle) ve
-- `file_path` (G13'ün manage-media benzeri bir EF'inin yazacağı depolama
-- yolu) birbirinden TAMAMEN bağımsız kolonlardır — set_child_document YALNIZ
-- is_submitted'ı değiştirir, file_path'e HİÇ dokunmaz (upsert'in ON CONFLICT
-- DO UPDATE SET listesinde file_path YOK). Bu görevde file_path kolonu
-- yalnız TANIMLANIR, hiçbir yazma yolu (RPC/policy) onu doldurmaz.
--
-- TASARIM KARARI 4 (audit PHI/veri-minimizasyonu — health_profile.updated/
-- medication.given İLE AYNI ilke): diff jsonb'si yalnız doc_type + yeni
-- is_submitted durumunu taşır; dosya yolu/isim asla audit_log'a YAZILMAZ
-- (brief devir notu AYNEN).

-- ════════════════════════════════════════════════════════════════════
-- 1. child_documents tablosu — organization_id İLK kolon; unique(organization_
--    id, child_id, doc_type) (bir çocuğun her belge türü için EN FAZLA BİR
--    satırı olur — set_child_document bu üçlü üzerinde upsert yapar); doc_type
--    CHECK'i @shared/documents DOCUMENT_TYPE_SLUGS'la BİREBİR (8 slug, kaynak:
--    4ff0a4c src/types.ts DocumentChecklist :18-26).
-- ════════════════════════════════════════════════════════════════════

create table child_documents (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  doc_type text not null check (doc_type in (
    'anne-foto', 'baba-foto', 'ucuncu-kisi-teslim', 'asi-karti',
    'veli-sozlesmesi', 'acil-durum-formu', 'ogrenci-bilgi-formu', 'kvkk-onayi'
  )),
  -- TASARIM KARARI 3: is_submitted/file_path BAĞIMSIZ — set_child_document
  -- yalnız is_submitted'ı yazar, file_path bu görevde G13'e ayrılmış (yalnız
  -- tanımlanır).
  is_submitted boolean not null default false,
  file_path text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, child_id, doc_type)
);
create index on child_documents (organization_id);
create index child_documents_child_idx on child_documents (child_id);

create trigger set_updated_at before update on public.child_documents
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin (org) + teacher-of-child (child_health_
--    profiles/medication_logs'taki "ayrı-policy-OR'lanır" kalıbı AYNEN).
--    VELİ POLİCY'Sİ YOK (brief Adım 1: "veli SELECT'i YOK — İlkadım'da veli
--    evrak matrisini görmez"). YAZMA policy'si HİÇ YOK — yazma yalnız G12'nin
--    aşağıdaki SECURITY DEFINER RPC'sinden geçer (fonksiyon sahibi olarak
--    RLS'i zaten atlar, client'a policy AÇILMAZ).
-- ════════════════════════════════════════════════════════════════════

alter table child_documents enable row level security;

create policy "child_documents_staff_select" on child_documents
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner','admin') );

create policy "child_documents_teacher_select" on child_documents
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

-- Yalnız SELECT grant'ı — messages/child_health_profiles/medication_logs İLE
-- AYNI kalıp: INSERT/UPDATE/DELETE için authenticated'e HİÇ grant verilmez,
-- bu yüzden doğrudan yazma denemesi RLS policy'sine bile ulaşmadan GRANT
-- seviyesinde "permission denied for table" (42501) ile reddedilir.
grant select on child_documents to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. set_child_document(p_org, p_child, p_doc_type, p_submitted) returns void
--    — ÜÇ KAPI (rol + abonelik + girdi), rıza kapısı YOK (TASARIM KARARI 1).
--    Kapı sırası save_health_profile/log_medication İLE AYNI: rol(geniş) →
--    abonelik → girdi → org-korelasyon guard'ı → rol-özel daraltma (teacher)
--    → upsert+audit.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_child_document(
  p_org uuid,
  p_child uuid,
  p_doc_type text,
  p_submitted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- ÜÇ KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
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

  -- ÜÇ KAPI 3: Girdi — p_doc_type tablo CHECK'iyle BİREBİR aynı 8 slug'dan
  -- biri olmalı (savunma derinliği: RPC seviyesinde 'gecersiz_girdi' ile
  -- erken reddeder, aksi halde tablo CHECK'i 23514 ile düşerdi). p_submitted
  -- zaten boolean parametre tipiyle güvence altında, ayrı doğrulama gerekmez.
  if p_doc_type is null or p_doc_type not in (
    'anne-foto', 'baba-foto', 'ucuncu-kisi-teslim', 'asi-karti',
    'veli-sozlesmesi', 'acil-durum-formu', 'ogrenci-bilgi-formu', 'kvkk-onayi'
  ) then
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

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir
  -- (save_health_profile'daki AYNI ifade).
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Upsert — TASARIM KARARI 3: file_path'e HİÇ dokunulmaz (ON CONFLICT DO
  -- UPDATE SET listesinde YOK), yalnız is_submitted + updated_by değişir
  -- (updated_at: set_updated_at trigger'ı otomatik now() yazar).
  insert into child_documents (organization_id, child_id, doc_type, is_submitted, updated_by)
  values (p_org, p_child, p_doc_type, p_submitted, auth.uid())
  on conflict (organization_id, child_id, doc_type) do update set
    is_submitted = excluded.is_submitted,
    updated_by = excluded.updated_by;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız doc_type + yeni
  -- durum (dosya yolu/isim asla YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'child_document.updated', 'child_document', p_child,
          jsonb_build_object('doc_type', p_doc_type, 'is_submitted', p_submitted));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.set_child_document(uuid, uuid, text, boolean) from public;
grant execute on function public.set_child_document(uuid, uuid, text, boolean) to authenticated, service_role;
