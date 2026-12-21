-- GERİ ALMA: önceki tanım (class_id kolonu YOK) 20260808190000_muhasebe_cocuk_
-- listesi.sql'deki gövdedir — şu iki adımla geri yükle:
--   drop function if exists public.accounting_children_list(uuid);
--   create function public.accounting_children_list(p_org uuid)
--   returns table (
--     child_id uuid, full_name text, class_name text,
--     guardian_name text, guardian_phone text, guardian_email text
--   ) ... (bkz. 20260808190000_muhasebe_cocuk_listesi.sql, satır 4-33 — gövde
--   AYNEN, yalnız `c.class_id` select listesinden ve RETURNS TABLE'dan çıkar)
--   grant execute on function public.accounting_children_list(uuid) to authenticated;

-- G03 Görev 13 düzeltme turu 1 (kontrolör incelemesi, Important-1b) —
-- /fees'in sınıf filtresi (features/fees/api.ts) accounting için child_id
-- kümesini class_id EŞLEŞMESİYLE kurmalı (gerçek FK karşılaştırması, isim
-- çakışması riski yok) — ama `classes` tablosu accounting için RLS'te
-- KAPALI (classes_select yalnız 'class.manage' ya da kendi-sınıfı-öğretmeni,
-- merkez_policyler_b.sql:155-163, curl ile canlı doğrulandı: accounting
-- tokenıyla GET /classes → []) — yani accounting, sınıf filtresinin verdiği
-- classId'yi class_name'e KENDİ BAŞINA çeviremez. Bu RPC zaten SECURITY
-- DEFINER (classes tablosuna sınırsız erişimi var, KAPI 1/2/3 aynen kalır)
-- — dönüşe yalnız `class_id` EKLENİR (`class_name` KALDIRILMAZ, geriye
-- dönük tüketiciler — features/children/muhasebe-api.ts'in useMuhasebeOgrencileri
-- hook'u / muhasebe-liste.tsx — ETKİLENMEZ, `data as MuhasebeOgrenciSatiri[]`
-- tip iddiası ekstra kolonu YOK SAYAR). KVKK dar kapsamı BOZULMAZ: class_id
-- ekstra hassas bir veri DEĞİL (class_name zaten dönüyordu, id ondan daha
-- az açıklayıcı — spec §4 "yalnız ad-soyad+sınıf" sınırının İÇİNDE kalır).
--
-- `create or replace function` RETURNS TABLE kolon kümesini DEĞİŞTİREMEZ
-- (Postgres "cannot change return type of existing function" hatası verir)
-- — bu yüzden DROP + CREATE (or replace DEĞİL).
drop function if exists public.accounting_children_list(uuid);

create function public.accounting_children_list(p_org uuid)
returns table (
  child_id uuid, full_name text, class_id uuid, class_name text,
  guardian_name text, guardian_phone text, guardian_email text
)
language plpgsql stable security definer set search_path = public as $$
begin
  -- KAPI 1: org üyeliği
  if p_org not in (select public.current_org_ids()) then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 2: rol/izin (merkezî matris)
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'children.finance') then
    raise exception 'yetkisiz';
  end if;
  -- KAPI 3: org izolasyonu sorgunun kendisinde (where organization_id = p_org)
  return query
    select c.id,
           (c.first_name || ' ' || c.last_name),
           c.class_id,
           cl.name,
           g.full_name, g.phone, g.email
    from children c
    left join classes cl on cl.id = c.class_id
    left join child_guardians cg on cg.child_id = c.id and cg.is_primary
    left join guardians g on g.id = cg.guardian_id
    where c.organization_id = p_org
      and c.deleted_at is null
      and c.status = 'active'
    order by c.first_name, c.last_name;
end; $$;

grant execute on function public.accounting_children_list(uuid) to authenticated;
