-- G03 Faz 2 Görev 11 — muhasebe dar öğrenci listesi (spec §4, KVKK dar kapsam).
-- children'a doğrudan SELECT VERİLMEZ; yalnız bu projeksiyon.
-- GERİ ALMA: drop function if exists public.accounting_children_list(uuid);
create or replace function public.accounting_children_list(p_org uuid)
returns table (
  child_id uuid, full_name text, class_name text,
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
