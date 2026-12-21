-- 20260912110000_g46_kayit_belgesi_log.sql — G46 Dalga A Görev A1 (spec §4.2, §4.5, E6, E15).
-- (1) communication_logs.log_type CHECK'i dörtlüye genişler ('kayit_belgesi').
-- (2) log_communication yeniden tanımlanır: p_type beyaz listesi dörtlü; imza AYNI
--     (20260827100000_g34_log_communication_muhasebe.sql:17-95 gövdesi); `p_location not in (select …)`
--     satırı `not exists` biçimine çevrildi (migration-not-in-guard, G57 kuralı) — davranış AYNI.
-- (3) log_pii_view yeniden tanımlanır: beşinci çift ('guardian','national_id') — rol org.admin, satır
--     guard'ı guardians (org korelasyonu + deleted_at is null). Gövde
--     20260904110000_g45_pii_evrak_gorunumu.sql:39-142 + üç ekleme.
--
-- ROLLBACK:
--   alter table public.communication_logs drop constraint communication_logs_log_type_check;
--   -- (varsa 'kayit_belgesi' satırları önce silinmeli, aksi hâlde CHECK eklenemez)
--   alter table public.communication_logs add constraint communication_logs_log_type_check
--     check (log_type in ('tebligat', 'hatirlatma', 'resmi_yazi'));
--   -- log_communication: 20260827100000_g34_log_communication_muhasebe.sql:17-95 gövdesini yeniden koş.
--   -- log_pii_view: 20260904110000_g45_pii_evrak_gorunumu.sql:39-142 gövdesini yeniden koş.

alter table public.communication_logs drop constraint communication_logs_log_type_check;
alter table public.communication_logs add constraint communication_logs_log_type_check
  check (log_type in ('tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi'));

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int,
  p_location uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  if not ( public.role_can(v_role, 'org.staff')
        or public.role_can(v_role, 'reminders.use') ) then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G57 kuralı: `not in (select …)` yerine `not exists` (davranış aynı; NULL tuzağı yok).
  if p_location is not null
     and not exists (select 1 from public.current_location_ids(p_org) l where l = p_location) then
    raise exception 'yetkisiz';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid(), p_location)
  returning id into v_log_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;

revoke all on function public.log_communication(uuid, text, text, text, text, int, uuid) from public, anon, authenticated;
grant execute on function public.log_communication(uuid, text, text, text, text, int, uuid) to authenticated, service_role;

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
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
    or (p_entity_type = 'child_document' and p_field = 'file_path')
    or (p_entity_type = 'guardian' and p_field = 'national_id')          -- G46 E4/E15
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
