-- 20261020120000_g114_profil_uyelik_rls.sql
-- G114 Koşu D (T7) — profil ve üyelik satırlarında veri minimizasyonu (C30 / KK16).
--
-- Etki: eski tanımlar (20260727214711_platform.sql) okul içindeki HER üyeye — veli dahil —
-- okulun tüm profillerini (ad, avatar, platform bayrağı) ve tüm üyelik satırlarını (kimin hangi
-- rolde olduğunu) açıyordu; API'yi doğrudan çağıran veli öbür velileri, tüm personeli ve
-- muhasebeyi listeleyebiliyordu (profildeki telefon kolonu boştur). Hedef: veli yalnız gerçek
-- ihtiyacını görür; personel okumaları AYNEN kalır.
--   profiles_select    — personel (veli olmayan her üye): okulun tüm üyelerinin profilini görür
--                        (fetchProfileNames, fetchMembers, abonelik sayımı ve sınıf atama
--                        listesi değişmez). Veli: kendisi + çocuğunun sınıf öğretmenleri
--                        (class_teachers) + okul yönetimi (owner / admin).
--   org_members_select — personel: okulun tüm üyelik satırları. Veli: yalnız kendi satırı
--                        (fetchMemberships değişmez).
--
-- Veri minimizasyonu: başka velinin, başka sınıfın öğretmeninin ve muhasebenin adı, avatarı,
-- platform bayrağı ve rolü veliye dönmez.
--
-- Koşu D-2 (yardımcı işlev): veli dalı okul yönetimini current_org_yonetim_ids ile görür.
-- Politika içindeki organization_members alt sorgusu o tablonun KENDİ politikasına
-- (org_members_select) tabidir; veli yalnız kendi üyelik satırını gördüğü için alt sorgudaki
-- satır hep velinin kendisi olurdu ve rol literali politikada ölü kalırdı (Koşu D ölçümü:
-- 144 numaralı pgTAP dosyasında (3) numaralı iddia have 0, want 2). Yardımcı sözleşmesi:
-- SECURITY DEFINER + STABLE, search_path=public; çağıranın current_org_ids() kümesindeki okul
-- için etkin (status active) owner / admin kullanıcı kimliklerini döndürür, aksi hâlde boş
-- küme. anon kapalı, authenticated açık (politika çağırır).
--
-- Özyineleme yok: politikalardaki current_org_ids, current_role, current_guardian_child_ids ve
-- current_org_yonetim_ids SECURITY DEFINER işlevlerdir (RLS'i atlar); profiles_select içindeki
-- organization_members, class_teachers ve children alt sorguları kendi tablolarının
-- politikalarına tabidir ama hiçbiri profiles'a geri dönmez (emsal: announcements_select,
-- 20261020100000_g114_duyuru_hedef_rls.sql).
--
-- Kaynak: docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.1 C30 ve
-- §2.3.6 KK16; docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 7. İki politika
-- yeniden kurulur ve politikanın çağırdığı bir yardımcı işlev eklenir (G40 üçlüsü +
-- authenticated EXECUTE); ek politika yoktur. Bekçi:
-- supabase/tests/database/144_g114_profil_uyelik_rls.sql.
--
-- GERİ ALMA (rollback): iki politikanın önceki tanımı, 20260727214711_platform.sql içindeki
-- profiles_select ve org_members_select, AYNEN; yardımcı işlev de düşürülür. Politikalar işleve
-- bağımlı olduğundan işlev, iki politika eski tanımına döndükten SONRA (en son satır) düşürülür:
-- drop policy "profiles_select" on profiles;
-- create policy "profiles_select" on profiles
--   for select using (
--     id = auth.uid()
--     or id in (select user_id from organization_members
--               where organization_id in (select public.current_org_ids()))
--   );
-- drop policy "org_members_select" on organization_members;
-- create policy "org_members_select" on organization_members
--   for select using ( organization_id in (select public.current_org_ids()) );
-- drop function if exists public.current_org_yonetim_ids(uuid);

-- Yardımcı işlev: çağıranın okulundaki okul yönetiminin (owner / admin) kullanıcı kimlikleri;
-- profiles_select'in veli dalı bunu çağırır. SECURITY DEFINER: veli organization_members'ta
-- yalnız kendi satırını görür (org_members_select), bu yüzden okul yönetimini politika
-- içinden o tabloyu okuyarak bulamaz. İşlev satırları RLS'siz okur ama yalnız çağıranın kendi
-- okulunda (current_org_ids) sonuç verir; başka okul için boş küme döner.
create or replace function public.current_org_yonetim_ids(p_org uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id
  from organization_members m
  where m.organization_id = p_org
    and m.role in ('owner','admin')
    and m.status = 'active'
    and p_org in (select public.current_org_ids());
$$;
revoke all on function public.current_org_yonetim_ids(uuid) from public, anon, authenticated;
grant execute on function public.current_org_yonetim_ids(uuid) to authenticated;

drop policy "profiles_select" on profiles;
create policy "profiles_select" on profiles
  for select using (
    id = auth.uid()                                         -- kendi profili
    or exists (                                             -- personel: okulun tüm üyelerinin profili
      select 1 from organization_members m
      where m.user_id = profiles.id
        and m.organization_id in (select public.current_org_ids())
        and coalesce(public.current_role(m.organization_id), '') <> 'parent')
    or exists (                                             -- veli: okul yönetimi + çocuğunun sınıf öğretmenleri
      select 1 from organization_members m
      where m.organization_id in (select public.current_org_ids())
        and coalesce(public.current_role(m.organization_id), '') = 'parent'
        and ( profiles.id in (select public.current_org_yonetim_ids(m.organization_id))
              or profiles.id in (select ct.user_id from class_teachers ct
                                 join children c on c.class_id = ct.class_id
                                 where c.id in (select public.current_guardian_child_ids())
                                   and c.deleted_at is null
                                   and ct.organization_id = m.organization_id) ))
  );
drop policy "org_members_select" on organization_members;
create policy "org_members_select" on organization_members
  for select using (
    organization_id in (select public.current_org_ids())
    and ( user_id = auth.uid() or coalesce(public.current_role(organization_id), '') <> 'parent' )   -- veli yalnız kendi satırı
  );
