-- 20261020103000_g114_okundu_kampus.sql
-- G114 Koşu B-2 (T-A) — okundu işareti işlevi velinin kampüsüne bağlanır.
--
-- Etki: işlev kampüse bakmıyordu — veli, politikanın artık göstermediği başka kampüs duyurusunu
-- (yayınlanmış, herkese) doğrudan RPC çağrısıyla okundu işaretleyebiliyordu (içerik sızmaz,
-- yalnız okunma sayacı şişer). Yeni tanım duyurunun kampüsünü velinin silinmemiş çocuklarının
-- kampüslerinden biriyle sınar; işlev böylece yalnız velinin GÖREBİLDİĞİ duyuruyu işaretler.
--
-- Kaynak: Koşu B denetim bulgusu — plan docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md
-- 'Koşu B' kaydı; tasarım belgesi
-- docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.1 C02.
--
-- Not: koşul 20261020100000_g114_duyuru_hedef_rls.sql içindeki announcements_select
-- politikasının veli dalındaki kampüs koşulunun aynasıdır; `current_guardian_child_ids()` G110
-- gereği e-postası doğrulanmamış veliye boş küme döndürür. Sınıf dalındaki aktif-çocuk süzgeci
-- (status = 'active') G87 kararıyla KALIR: izinli / on_leave çocuğun velisi duyuruyu görür ama
-- işaretleyemez (küçük eksik sayım, G115 notu). G105: işlev 139_g105_abonelik_suresi.sql
-- istisna listesinde ('Okundu işaretleri') — liste ve 139 plan() değişmez. G40: üçlü revoke +
-- grant yeniden yazılır. Ölçen test: 142_g114_duyuru_hedef_rls.sql (13)-(14).
--
-- GERİ ALMA (rollback): önceki tanım, 20260924110000_g87_analytics_a.sql içindeki
-- mark_announcements_read (create or replace + revoke + grant), AYNEN:
-- create or replace function public.mark_announcements_read(p_organization_id uuid, p_ids uuid[])
-- returns int
-- language plpgsql
-- security definer
-- set search_path = public
-- as $$
-- declare
--   v_n int;
-- begin
--   if coalesce(public.current_role(p_organization_id), '') <> 'parent' then
--     raise exception 'yetkisiz';
--   end if;
--
--   if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 200 then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   insert into announcement_reads (organization_id, announcement_id, guardian_user_id)
--   select p_organization_id, a.id, auth.uid()
--   from announcements a
--   where a.id = any(p_ids)
--     and a.organization_id = p_organization_id
--     and a.published_at is not null
--     and a.deleted_at is null
--     and (a.audience = 'all'
--          or (a.audience = 'classes' and exists (
--                select 1 from children c
--                join child_guardians cg on cg.child_id = c.id
--                join guardians g on g.id = cg.guardian_id
--                where g.user_id = auth.uid()
--                  and c.organization_id = p_organization_id
--                  and c.deleted_at is null
--                  and c.status = 'active'
--                  and c.class_id = any(a.class_ids)
--              )))
--   on conflict (announcement_id, guardian_user_id) do nothing;
--
--   get diagnostics v_n = row_count;
--   return v_n;
-- end;
-- $$;
--
-- revoke all on function public.mark_announcements_read(uuid, uuid[]) from public, anon, authenticated;
-- grant execute on function public.mark_announcements_read(uuid, uuid[]) to authenticated;

create or replace function public.mark_announcements_read(p_organization_id uuid, p_ids uuid[])
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n int;
begin
  if coalesce(public.current_role(p_organization_id), '') <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into announcement_reads (organization_id, announcement_id, guardian_user_id)
  select p_organization_id, a.id, auth.uid()
  from announcements a
  where a.id = any(p_ids)
    and a.organization_id = p_organization_id
    and a.published_at is not null
    and a.deleted_at is null
    and (a.audience = 'all'
         or (a.audience = 'classes' and exists (
               select 1 from children c
               join child_guardians cg on cg.child_id = c.id
               join guardians g on g.id = cg.guardian_id
               where g.user_id = auth.uid()
                 and c.organization_id = p_organization_id
                 and c.deleted_at is null
                 and c.status = 'active'
                 and c.class_id = any(a.class_ids)
             )))
    and a.location_id in (select c.location_id from children c
                           where c.id in (select public.current_guardian_child_ids())
                             and c.organization_id = p_organization_id
                             and c.deleted_at is null)
  on conflict (announcement_id, guardian_user_id) do nothing;

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.mark_announcements_read(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.mark_announcements_read(uuid, uuid[]) to authenticated;
