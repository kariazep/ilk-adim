-- G03 Faz 2 Görev 10 — davet/rol-değişim/koltuk-sayımı: 'accounting' beyaz
-- listelere ve koltuk sayımlarına eklenir (spec §3). Gövdeler kaynaktan
-- AYNEN kopyalandı — YALNIZ aşağıda listelenen kapı/sayım satırları değişti
-- (R2 kalıbı). create_staff_invitation/change_member_role'ün canlı tanımı
-- 20260808130000_merkez_rpc_uyelik.sql'dir (create_staff_invitation kendisi
-- de 20260730150000_staff_invitation_abonelik.sql'in SON tanımının merkezi-
-- leştirilmiş kopyasıdır); v_dashboard_stats'ın canlısı
-- 20260801120000_dashboard_view_v2.sql, admin_list_organizations'ın canlısı
-- 20260804130000_platform_admin_rpc.sql'dir (grep ile doğrulandı — hiçbiri
-- sonraki bir migration'da override edilmemiş).
--
-- GERİ ALMA: her nesne için önceki tanım aşağıdaki kaynak dosya/satırdaki
-- gövdedir — oradan AYNEN geri yüklenir:
--   create_staff_invitation ← 20260808130000_merkez_rpc_uyelik.sql:53-129
--     (:70 `p_role not in ('admin','teacher')`, :107 `role in ('owner','admin','teacher')`)
--   change_member_role      ← 20260808130000_merkez_rpc_uyelik.sql:202-257
--     (:221 `p_new_role not in ('owner','admin','teacher')`)
--   v_dashboard_stats        ← 20260801120000_dashboard_view_v2.sql:23-62
--     (:34 `m.role in ('owner','admin','teacher')`)
--   admin_list_organizations ← 20260804130000_platform_admin_rpc.sql:45-112
--     (:100 `m.role in ('owner','admin','teacher')`)
-- Örnek (create_staff_invitation kapı satırı):
--   if p_role not in ('admin','teacher') then
--     raise exception 'gecersiz_girdi';
--   end if;
-- `create or replace function/view` mevcut grant'ları SIFIRLAMAZ, bu yüzden
-- grant/revoke blokları burada TEKRARLANMADI (merkez_rpc_uyelik.sql emsaliyle
-- AYNI gerekçe).

-- ════════════════════════════════════════════════════════════════════
-- create_staff_invitation — davet-edilebilir rol beyaz listesi + koltuk
-- sayımına 'accounting' eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_staff_invitation(p_org uuid, p_email text, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_max_staff int;
  v_staff_count int;
  v_invitation_id uuid;
  v_token text;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if p_role not in ('admin','teacher','accounting') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from organization_members om
    join auth.users u on u.id = om.user_id
    where om.organization_id = p_org and om.status = 'active' and lower(u.email) = v_email
  ) then
    raise exception 'zaten_uye';
  end if;

  if exists (
    select 1 from invitations
    where organization_id = p_org and lower(email) = v_email
      and accepted_at is null and expires_at > now()
  ) then
    raise exception 'davet_zaten_var';
  end if;

  select p.max_staff into v_max_staff
  from subscriptions s
  join plans p on p.code = s.plan_code
  where s.organization_id = p_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';          -- A9-1: fail-open ikizi kapandı (A8 deseni)
  end if;

  if v_max_staff is not null then            -- abonelik VAR + max_staff NULL = sınırsız paket
    select
      (select count(*) from organization_members
       where organization_id = p_org and status = 'active' and role in ('owner','admin','teacher','accounting'))
      +
      (select count(*) from invitations
       where organization_id = p_org and accepted_at is null and expires_at > now())
    into v_staff_count;

    if v_staff_count >= v_max_staff then
      raise exception 'personel_limiti';
    end if;
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into invitations (organization_id, email, role, token, invited_by, expires_at)
  values (p_org, v_email, p_role, v_token, auth.uid(), now() + interval '7 days')
  returning id into v_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'member.invited', 'invitation', v_invitation_id,
          jsonb_build_object('email', v_email, 'role', p_role));

  return jsonb_build_object('invitation_id', v_invitation_id, 'token', v_token, 'email', v_email, 'role', p_role);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- change_member_role — hedef-rol beyaz listesine 'accounting' eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.change_member_role(p_member_id uuid, p_new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mem organization_members%rowtype;
  v_owner_count int;
begin
  select * into v_mem from organization_members where id = p_member_id;
  if not found then
    raise exception 'uye_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_mem.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if p_new_role not in ('owner','admin','teacher','accounting') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'parent' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'owner' and public.current_role(v_mem.organization_id) = 'admin' then
    raise exception 'yetkisiz';
  end if;

  if p_new_role = 'owner' and public.current_role(v_mem.organization_id) <> 'owner' then
    raise exception 'yetkisiz';
  end if;

  -- bkz. yukarıdaki NOT: son_owner, kendi_rolu'ndan ÖNCE değerlendirilir.
  if v_mem.role = 'owner' and v_mem.status = 'active' and p_new_role <> 'owner' then
    select count(*) into v_owner_count
    from organization_members
    where organization_id = v_mem.organization_id and role = 'owner' and status = 'active';
    if v_owner_count = 1 then
      raise exception 'son_owner';
    end if;
  end if;

  if v_mem.user_id = auth.uid() then
    raise exception 'kendi_rolu';
  end if;

  update organization_members set role = p_new_role where id = p_member_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_mem.organization_id, auth.uid(), 'member.role_changed', 'member', p_member_id,
          jsonb_build_object('old', v_mem.role, 'new', p_new_role));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- v_dashboard_stats — staff_count sayımına 'accounting' eklendi (10 mevcut
-- kolon AYNI ad/sırayla korunur — create or replace view kısıtı).
-- ════════════════════════════════════════════════════════════════════

create or replace view public.v_dashboard_stats
with (security_invoker = true) as
with bugun as (select (now() at time zone 'Europe/Istanbul')::date as d)
select
  o.id as organization_id,
  (select count(*) from children c
    where c.organization_id = o.id and c.deleted_at is null and c.status = 'active') as active_children,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null) as class_count,
  (select count(*) from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher','accounting')) as staff_count,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'present') as today_present,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'absent') as today_absent,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'late') as today_late,
  (select count(*) from attendance a where a.organization_id = o.id
    and a.date = (select d from bugun) and a.status = 'excused') as today_excused,
  (select count(*) from daily_reports r where r.organization_id = o.id
    and r.date = (select d from bugun)) as today_reports,
  (select count(*) from classes cl
    where cl.organization_id = o.id and cl.deleted_at is null
      and exists (select 1 from children c2 where c2.class_id = cl.id
                  and c2.deleted_at is null and c2.status = 'active')
      and not exists (select 1 from daily_reports r2
                      join children c3 on c3.id = r2.child_id
                      where c3.class_id = cl.id and r2.date = (select d from bugun)
                        and c3.deleted_at is null and c3.status = 'active')
  ) as classes_without_report_today,
  (select count(*) from invoices i
    where i.organization_id = o.id and i.status = 'overdue' and i.deleted_at is null
  ) as overdue_invoices,
  (select coalesce(sum(p.amount), 0)::numeric(12,2) from payments p
    where p.organization_id = o.id
      and p.paid_at >= date_trunc('month', (select d from bugun))
      and p.paid_at < date_trunc('month', (select d from bugun)) + interval '1 month'
  ) as month_collected
from organizations o;

-- ════════════════════════════════════════════════════════════════════
-- admin_list_organizations — staff_count sayımına 'accounting' eklendi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_organizations()
returns table (
  organization_id uuid,
  organization_name text,
  organization_slug text,
  organization_status text,
  plan_code text,
  plan_name text,
  subscription_status text,
  current_period_end timestamptz,
  feature_overrides jsonb,
  child_count int,
  staff_count int,
  upgrade_requested boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    o.id,
    o.name,
    o.slug,
    o.status,
    s.plan_code,
    pl.name,
    s.status,
    s.current_period_end,
    coalesce(s.feature_overrides, '{}'::jsonb),
    coalesce(cc.child_count, 0),
    coalesce(sc.staff_count, 0),
    coalesce(ur.upgrade_requested, false)
  from organizations o
  left join lateral (
    select sub.plan_code, sub.status, sub.current_period_end, sub.feature_overrides
    from subscriptions sub
    where sub.organization_id = o.id
    order by sub.created_at desc
    limit 1
  ) s on true
  left join plans pl on pl.code = s.plan_code
  left join lateral (
    select count(*)::int as child_count
    from children c
    where c.organization_id = o.id and c.status = 'active' and c.deleted_at is null
  ) cc on true
  left join lateral (
    select count(*)::int as staff_count
    from organization_members m
    where m.organization_id = o.id and m.status = 'active' and m.role in ('owner','admin','teacher','accounting')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from audit_log al
      where al.organization_id = o.id
        and al.action = 'subscription.upgrade_requested'
        and al.created_at > now() - interval '30 days'
    ) as upgrade_requested
  ) ur on true
  order by o.created_at desc;
end;
$$;
