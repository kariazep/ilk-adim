-- Devir düzeltmesi (Aşama 9 Görev 1): create_staff_invitation'daki abonelik
-- limit sorgusu fail-open ikizini kapatır. Kaynak: teknik-mimari.md §6.3,
-- Aşama 8'de upsert_child_with_guardians'a uygulanan aynı FOUND-guard deseni
-- (bkz. 20260730100000_children.sql) — aktif/trialing abonelik satırı HİÇ
-- YOKSA (cancelled/past_due/hiç abonelik) sorgu 0 satır döner ve v_max_staff
-- NULL kalırdı; bu "plan.max_staff NULL = sınırsız" durumuyla AYNI görünüp
-- limit kontrolünü tamamen ATLATIYORDU (fail-open). Tek değişiklik: limit
-- sorgusundan hemen sonra FOUND ile "satır hiç yok" / "satır var ama
-- max_staff NULL" ayrıştırılıyor — yalnız İKİNCİSİ sınırsız sayılıyor.
-- Gövdenin geri kalanı 20260729200000_staff_classes.sql'den DEĞİŞTİRİLMEDEN
-- kopyalandı; grant'lar orada verildiği için burada tekrar edilmedi.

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
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  if p_role not in ('admin','teacher') then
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
       where organization_id = p_org and status = 'active' and role in ('owner','admin','teacher'))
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
