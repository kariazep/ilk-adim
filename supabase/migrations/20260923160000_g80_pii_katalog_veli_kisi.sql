-- 20260923160000_g80_pii_katalog_veli_kisi.sql — G80 T4/SQL (Karar K8, envanter Rev. 2 §A6, plan
-- docs/superpowers/plans/2026-09-22-g80-karar-kalemleri.md §0 K8). `log_pii_view` kapalı katalog
-- listesi genişler: `guardian` artık `national_id` yanında `phone`/`email`'i de kabul eder (kapı
-- AYNEN `org.admin` — `/guardians` zaten owner/admin'e kapılı, K8 gerekçesi); `child` artık
-- `guardian_phone`/`guardian_email` yanında `contact_phone`'u da kabul eder (kapı AYNEN `org.staff`
-- veya `children.finance`). Diğer varlık tipleri (`staff_member`/`prereg_submission`/
-- `child_document`) ve TÜM rol kapıları/varlık kontrolleri/kapı SIRASI DEĞİŞMEDİ. Gövde
-- 20260912110000_g46_kayit_belgesi_log.sql:91-176 ile BİREBİR, yalnız katalog if-bloğundaki iki
-- satır değişti.
--
-- GERİ ALMA:
--   create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
--   returns void
--   language plpgsql
--   security definer
--   set search_path = public
--   as $$
--   declare
--     v_role text := coalesce(public.current_role(p_org), '');
--     v_ip inet;
--   begin
--     if not (
--       (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
--       or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
--       or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
--       or (p_entity_type = 'child_document' and p_field = 'file_path')
--       or (p_entity_type = 'guardian' and p_field = 'national_id')          -- G46 E4/E15
--     ) then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     if p_entity_type = 'child' then
--       if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'staff_member' then
--       if not public.role_can(v_role, 'staff.manage') then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'child_document' then
--       if not public.role_can(v_role, 'documents.manage') then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'guardian' then
--       -- G46: veli TCKN yalnız sözleşme çıktısında, sözleşme yalnız owner/admin (E3/E4).
--       if not public.role_can(v_role, 'org.admin') then
--         raise exception 'yetkisiz';
--       end if;
--     else
--       if not public.role_can(v_role, 'lottery.manage') then
--         raise exception 'yetkisiz';
--       end if;
--     end if;
--
--     if p_entity_type = 'child' then
--       if not exists (
--         select 1 from children c
--         where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
--       ) then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'staff_member' then
--       if not exists (
--         select 1 from staff_members s
--         where s.id = p_entity_id and s.organization_id = p_org
--       ) then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'child_document' then
--       if not exists (
--         select 1
--           from child_documents cd
--           join children c on c.id = cd.child_id
--          where cd.id = p_entity_id
--            and cd.organization_id = p_org
--            and c.organization_id = p_org
--            and c.deleted_at is null
--            and (
--              public.role_can(v_role, 'org.admin')
--              or c.id in (select public.current_teacher_child_ids())
--            )
--       ) then
--         raise exception 'yetkisiz';
--       end if;
--     elsif p_entity_type = 'guardian' then
--       if not exists (
--         select 1 from guardians g
--         where g.id = p_entity_id and g.organization_id = p_org and g.deleted_at is null
--       ) then
--         raise exception 'yetkisiz';
--       end if;
--     else
--       if not exists (
--         select 1 from prereg_submissions ps
--         where ps.id = p_entity_id and ps.organization_id = p_org and ps.deleted_at is null
--       ) then
--         raise exception 'yetkisiz';
--       end if;
--     end if;
--
--     v_ip := public.request_ip();
--
--     insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
--     values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
--             jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
--   end;
--   $$;
--   revoke all on function public.log_pii_view(uuid, text, uuid, text) from public, anon, authenticated;
--   grant execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email', 'contact_phone'))          -- G80 K8
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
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
  else
    if not public.role_can(v_role, 'lottery.manage') then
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
         and (
           public.role_can(v_role, 'org.admin')
           or c.id in (select public.current_teacher_child_ids())
         )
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
  else
    if not exists (
      select 1 from prereg_submissions ps
      where ps.id = p_entity_id and ps.organization_id = p_org and ps.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

revoke all on function public.log_pii_view(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;
