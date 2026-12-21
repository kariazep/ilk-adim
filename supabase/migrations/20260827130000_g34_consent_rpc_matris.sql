-- G34 (F22) — get_org_health_consent_status kapısını literal üçlü
-- karşılaştırmadan role_can merkezine bağlar. Davranış BİREBİR AYNI:
-- org.staff = owner/admin/teacher (20260816100000_g24_uyari_sema.sql:309),
-- aynı dosyanın kardeş RPC'leri (get_org_health_roster, get_org_route_child_
-- counts) zaten role_can(v_role, 'org.staff') kullanıyordu — bu RPC tek istisnaydı.
--
-- GERİ ALMA: aşağıdaki `create or replace function` bloğunu
-- 20260812130000_g20_lokasyon_okuma.sql:441-479'daki tanımla (kapı satırı
-- `if v_role not in ('owner', 'admin', 'teacher') then`) değiştirerek çalıştırın.

create or replace function public.get_org_health_consent_status(p_org uuid)
returns table (child_id uuid, riza_var boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: G34 (F22) — literal üçlü role_can'a bağlandı (org.staff =
  -- owner/admin/teacher, davranış BİREBİR aynı; aynı dosyanın kardeş
  -- RPC'leri zaten role_can kullanıyordu).
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    c.id,
    exists (
      select 1 from consents co
      where co.organization_id = p_org
        and co.subject_type = 'child'
        and co.subject_id = c.id
        and co.consent_type = 'health_data'
        and co.granted
        and co.revoked_at is null
    )
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and (
      -- Satır süzgeci (row-filter) — G34 (F22) kapsamı DIŞINDA: yalnız üstteki
      -- KAPI (gate) merkezileştirildi, bu `v_role in ('owner','admin')`
      -- BİLİNÇLİ olarak AYNEN korundu (verbatim-copy kısıtı, kaynak:
      -- 20260812130000_g20_lokasyon_okuma.sql:441-479).
      v_role in ('owner', 'admin')
      or c.id in (select public.current_teacher_child_ids())
    )
    -- G20 Faz 3b (S5) — lokasyon filtresi.
    and c.location_id in (select public.current_location_ids(p_org));
end;
$$;

revoke execute on function public.get_org_health_consent_status(uuid) from public;
grant execute on function public.get_org_health_consent_status(uuid) to authenticated, service_role;
