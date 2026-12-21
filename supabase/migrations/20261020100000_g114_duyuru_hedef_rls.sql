-- 20261020100000_g114_duyuru_hedef_rls.sql
-- G114 Koşu B (T3) — duyuru hedefi erişim katmanında (C02 / E5 / Y1).
--
-- Etki: eski tanım veli dalında yalnız org üyeliğini ve yayınlanmış olmayı arıyordu; audience,
-- class_ids, deleted_at ve kampüs veritabanı katmanında süzülmüyordu (istemci yalnız personel
-- duyurusunu gizliyordu) — API'yi doğrudan çağıran veli başka sınıfın ve personel duyurularını da
-- okuyabiliyordu. Yeni tanım veli dalında hedefi (herkese ya da çocuğunun sınıfına),
-- yayınlanmışlığı, silinmemişliği ve çocuğunun kampüsünü politikada zorlar.
--
-- Kaynak: docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.1 C02 ve
-- §2.3.5 madde 2; docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 3.
--
-- Not: veli dalı kampüsü çocuğun kampüsünden türetir — `current_location_ids` personel tabanlıdır
-- (`user_locations` / owner); `current_guardian_child_ids()` G110 gereği e-posta doğrulanmamış
-- veliye boş küme döndürür.
--
-- Ek not: personel dalı bugünküyle aynıdır (G20 lokasyon koşulu); yeni işlev yoktur, yalnız bu
-- politika yeniden kurulur.
--
-- GERİ ALMA (rollback): önceki tanım, 20260812110000_g20_lokasyon_rls.sql içindeki
-- announcements_select (drop + create), AYNEN:
-- drop policy "announcements_select" on announcements;
-- create policy "announcements_select" on announcements
--   for select using (
--     organization_id in (select public.current_org_ids())
--     and ( public.role_can(public.current_role(organization_id), 'org.admin')
--           or published_at is not null )
--     and ( coalesce(public.current_role(organization_id), '') = 'parent'
--           or location_id in (select public.current_location_ids(organization_id)) )
--   );

drop policy "announcements_select" on announcements;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      ( coalesce(public.current_role(organization_id), '') <> 'parent'
        and ( public.role_can(public.current_role(organization_id), 'org.admin') or published_at is not null )
        and location_id in (select public.current_location_ids(organization_id)) )
      or
      ( coalesce(public.current_role(organization_id), '') = 'parent'
        and published_at is not null and deleted_at is null
        and ( audience = 'all'
              or ( audience = 'classes'
                   and exists (select 1 from children c
                               where c.id in (select public.current_guardian_child_ids())
                                 and c.organization_id = announcements.organization_id
                                 and c.deleted_at is null
                                 and c.class_id = any(announcements.class_ids)) ) )
        and location_id in (select c.location_id from children c
                             where c.id in (select public.current_guardian_child_ids())
                               and c.organization_id = announcements.organization_id
                               and c.deleted_at is null) )
    )
  );
