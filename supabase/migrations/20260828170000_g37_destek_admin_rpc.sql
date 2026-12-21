-- G37 Task 3 (docs/plans/37-destek-modulu.md) — panel destek RPC'leri (6) +
-- admin_dashboard_stats acik_destek + admin_list_org_audit 5 yeni aksiyon +
-- AP2 borcu: admin_resolve_subscription_request pending-değil → cakisma.
-- Spec §4.2-§4.3, §9. Kalıp: 20260828130000 (koşulsuz ilk-satır bayrak kapısı).
--
-- Kontrolör ruling 1: service_role'e support_tickets SELECT (G37 Task 4
-- manage-support EF sign-view platform-admin dalı ticket satırını service
-- client ile okur; Task 1 yalnız authenticated'a SELECT vermişti — bulletin_
-- photos "grant … to service_role" emsali). authenticated platform admin'in
-- doğrudan SELECT'i YOK sözleşmesi DEĞİŞMEZ.
-- Kontrolör ruling 2: admin_reply_support_ticket / admin_close_support_ticket /
-- admin_set_support_priority'nin ticket-lookup SELECT'lerine `for update`
-- eklendi (check-then-act yarışına karşı satır kilidi).
--
-- Rollback:
--   drop function if exists public.admin_list_support_tickets(text);
--   drop function if exists public.admin_get_support_ticket(uuid);
--   drop function if exists public.admin_reply_support_ticket(uuid, text);
--   drop function if exists public.admin_close_support_ticket(uuid);
--   drop function if exists public.admin_set_support_priority(uuid, text);
--   drop function if exists public.admin_mark_support_ticket_read(uuid);
--   revoke select on table public.support_tickets from service_role;
--   -- admin_dashboard_stats / admin_list_org_audit / admin_resolve_subscription_request:
--   -- 20260828130000_g36_talep_admin_rpc.sql'deki gövdeleri AYNEN geri yükle.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_support_tickets — kuyruk. p_status: null=tümü · 'acik'=open+
--    answered · 'closed'. Sıra: high→normal→low, sonra en eski last_message_at.
--    Limit 200 (AP2 "sayfalama" borcu üst sınırla karşılanır). okunmamis =
--    okul yazdı, platform okumadı. returns-table alias dersi: TÜM referanslar alias'lı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_support_tickets(p_status text default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  category text,
  priority text,
  title text,
  status text,
  last_message_at timestamptz,
  created_at timestamptz,
  has_attachment boolean,
  okunmamis boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_status is not null and p_status not in ('acik','closed') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select t.id, t.organization_id, o.name, t.category, t.priority, t.title, t.status,
         t.last_message_at, t.created_at,
         (t.attachment_path is not null),
         (t.last_message_at > coalesce(t.platform_last_read_at, '-infinity'::timestamptz))
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where p_status is null
     or (p_status = 'acik' and t.status in ('open','answered'))
     or (p_status = 'closed' and t.status = 'closed')
  order by case t.priority when 'high' then 0 when 'normal' then 1 else 2 end,
           t.last_message_at asc
  limit 200;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_get_support_ticket — detay jsonb: meta + mesajlar. attachment_path
--    DÖNMEZ (imzalı URL yalnız manage-support EF sign-view'dan).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_get_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
    'id', t.id,
    'organization_id', t.organization_id,
    'organization_name', o.name,
    'category', t.category,
    'priority', t.priority,
    'title', t.title,
    'status', t.status,
    'last_message_at', t.last_message_at,
    'created_at', t.created_at,
    'closed_at', t.closed_at,
    'closed_by_side', t.closed_by_side,
    'has_attachment', (t.attachment_path is not null),
    'attachment_content_type', t.attachment_content_type,
    'attachment_size', t.attachment_size,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'sender_side', m.sender_side, 'body', m.body, 'created_at', m.created_at
      ) order by m.created_at asc)
      from support_messages m where m.ticket_id = t.id
    ), '[]'::jsonb)
  )
  into v_sonuc
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where t.id = p_ticket_id;

  if v_sonuc is null then
    raise exception 'bulunamadi';
  end if;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_reply_support_ticket — status → answered; platform_last_read_at =
--    last_message_at = now() (okunmamis=false). Ticket-lookup `for update`
--    (Kontrolör ruling 2 — check-then-act yarışına karşı satır kilidi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_reply_support_ticket(p_ticket_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_msg_id uuid;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null or v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, p_ticket_id, auth.uid(), 'platform', v_body)
  returning support_messages.id into v_msg_id;

  update support_tickets t
  set status = 'answered', last_message_at = now(), platform_last_read_at = now()
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.replied', 'support_message', v_msg_id,
          jsonb_build_object('ticket_id', p_ticket_id, 'sender_side', 'platform'));

  return v_msg_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_close_support_ticket — closed_by_side='platform'. Ticket-lookup
--    `for update` (Kontrolör ruling 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_close_support_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  update support_tickets t
  set status = 'closed', closed_at = now(), closed_by = auth.uid(), closed_by_side = 'platform'
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.closed', 'support_ticket', p_ticket_id,
          jsonb_build_object('closed_by_side', 'platform'));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_set_support_priority — aynı değer no-op (audit yok). Ticket-lookup
--    `for update` (Kontrolör ruling 2).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_set_support_priority(p_ticket_id uuid, p_priority text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_eski text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null or p_priority is null or p_priority not in ('low','normal','high') then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.priority into v_org, v_eski
  from support_tickets t where t.id = p_ticket_id for update;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_eski = p_priority then
    return;
  end if;

  update support_tickets t set priority = p_priority where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.priority_changed', 'support_ticket', p_ticket_id,
          jsonb_build_object('eski', v_eski, 'yeni', p_priority));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. admin_mark_support_ticket_read — platform okuma damgası; audit YOK.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_mark_support_ticket_read(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  update support_tickets t set platform_last_read_at = now() where t.id = p_ticket_id;
  if not found then
    raise exception 'bulunamadi';
  end if;
end;
$$;

-- Yetkiler — G36 kalıbı (authenticated + service_role; EF service client'la da çağırabilir).
revoke execute on function public.admin_list_support_tickets(text) from public;
revoke execute on function public.admin_list_support_tickets(text) from anon;
grant execute on function public.admin_list_support_tickets(text) to authenticated, service_role;

revoke execute on function public.admin_get_support_ticket(uuid) from public;
revoke execute on function public.admin_get_support_ticket(uuid) from anon;
grant execute on function public.admin_get_support_ticket(uuid) to authenticated, service_role;

revoke execute on function public.admin_reply_support_ticket(uuid, text) from public;
revoke execute on function public.admin_reply_support_ticket(uuid, text) from anon;
grant execute on function public.admin_reply_support_ticket(uuid, text) to authenticated, service_role;

revoke execute on function public.admin_close_support_ticket(uuid) from public;
revoke execute on function public.admin_close_support_ticket(uuid) from anon;
grant execute on function public.admin_close_support_ticket(uuid) to authenticated, service_role;

revoke execute on function public.admin_set_support_priority(uuid, text) from public;
revoke execute on function public.admin_set_support_priority(uuid, text) from anon;
grant execute on function public.admin_set_support_priority(uuid, text) to authenticated, service_role;

revoke execute on function public.admin_mark_support_ticket_read(uuid) from public;
revoke execute on function public.admin_mark_support_ticket_read(uuid) from anon;
grant execute on function public.admin_mark_support_ticket_read(uuid) to authenticated, service_role;

-- Kontrolör ruling 1 — manage-support EF sign-view platform-admin dalı ticket
-- satırını service client ile okur; authenticated platform admin'in doğrudan
-- SELECT'i YOK sözleşmesi DEĞİŞMEZ (bulletin_photos "grant … to service_role" emsali).
grant select on table public.support_tickets to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_dashboard_stats — 20260828130000:129-199 gövdesi BİREBİR, YALNIZ
--    'bekleyen_talep' anahtarından SONRA 'acik_destek' eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  with guncel as (
    select o.id as organization_id, o.name as organization_name,
           s.plan_code, s.status as subscription_status, s.current_period_end
    from organizations o
    left join lateral (
      select sub.plan_code, sub.status, sub.current_period_end
      from subscriptions sub
      where sub.organization_id = o.id
      order by sub.created_at desc
      limit 1
    ) s on true
  )
  select jsonb_build_object(
    'okul_sayisi', (select count(*) from organizations),
    'aktif_abonelik', (select count(*) from guncel where subscription_status = 'active'),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active'
    ), 0),
    'bekleyen_talep', (
      select count(*) from subscription_requests sr where sr.status = 'pending'
    ),
    'acik_destek', (
      select count(*) from support_tickets t where t.status in ('open','answered')
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days'),
    'durum_dagilimi', (
      select jsonb_build_object(
        'trialing',  count(*) filter (where subscription_status = 'trialing'),
        'active',    count(*) filter (where subscription_status = 'active'),
        'past_due',  count(*) filter (where subscription_status = 'past_due'),
        'cancelled', count(*) filter (where subscription_status = 'cancelled'),
        'yok',       count(*) filter (where subscription_status is null)
      ) from guncel
    ),
    'donusum', jsonb_build_object(
      'deneme_baslatan', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code = 'trial'),
      'ucretliye_gecen', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code <> 'trial')
    ),
    'yaklasan', coalesce((
      select jsonb_agg(jsonb_build_object(
        'organization_id', g.organization_id,
        'organization_name', g.organization_name,
        'plan_code', g.plan_code,
        'subscription_status', g.subscription_status,
        'current_period_end', g.current_period_end
      ) order by g.current_period_end asc)
      from guncel g
      where g.subscription_status in ('trialing','active','past_due')
        and g.current_period_end between now() and now() + interval '7 days'
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 8. admin_list_org_audit — 20260828130000:285-322 gövdesi BİREBİR, YALNIZ
--    aksiyon listesine 5 support_ticket.* eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_org_audit(p_organization_id uuid, p_limit int default 50)
returns table (id bigint, action text, created_at timestamptz, diff jsonb, actor_email text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- MEKANİK DÜZELTME (Görev 1 rapor — brief SQL'inden sapma): bare "id"
  -- burada RETURNS TABLE'ın "id bigint" OUT parametresiyle ÇAKIŞIYOR
  -- (plpgsql "column reference is ambiguous" — canlı testte yakalandı,
  -- diğer 3 fonksiyonda YOK çünkü hiçbiri OUT parametresi "id" adında
  -- DEĞİL). Tek satırlık alias eklemesi — davranış/tasarım DEĞİŞMEDİ.
  if not exists (select 1 from organizations o where o.id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select al.id, al.action, al.created_at, al.diff, u.email::text
  from audit_log al
  left join auth.users u on u.id = al.actor_id
  where al.organization_id = p_organization_id
    and al.action in ('subscription.extended','subscription.plan_changed','org.suspended',
                      'org.reactivated','feature.override_changed','subscription.upgrade_requested',
                      'subscription_request.created','subscription_request.resolved',
                      'support_ticket.opened','support_ticket.replied','support_ticket.closed',
                      'support_ticket.priority_changed','support_ticket.attachment_uploaded')
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_org_audit(uuid, int) from public;
grant execute on function public.admin_list_org_audit(uuid, int) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 9. admin_resolve_subscription_request — AP2 borcu (spec §9): satır var ama
--    pending değil → 'cakisma' (eskiden gecersiz_girdi; EF haritası 409, istemci
--    `PLATFORM_ADMIN_METIN.hatalar.cakisma` gösterir: "Aynı anda başka bir
--    işlem yapıldı. Yenileyip tekrar dene."). 20260828130000:69-117 gövdesi
--    BİREBİR, tek literal.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_resolve_subscription_request(
  p_request_id uuid,
  p_status text,
  p_resolution_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_note text := nullif(btrim(coalesce(p_resolution_note, '')), '');
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_request_id is null or p_status is null or p_status not in ('resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  update subscription_requests sr
  set status = p_status,
      resolution_note = v_note,
      resolved_by = auth.uid(),
      resolved_at = now()
  where sr.id = p_request_id and sr.status = 'pending'
  returning sr.organization_id into v_org;

  if v_org is null then
    if exists (select 1 from subscription_requests sr2 where sr2.id = p_request_id) then
      raise exception 'cakisma';  -- satır var ama pending değil (zaten sonuçlanmış)
    end if;
    raise exception 'bulunamadi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription_request.resolved', 'subscription_request', p_request_id,
          jsonb_build_object('status', p_status));
end;
$$;

revoke execute on function public.admin_resolve_subscription_request(uuid, text, text) from public;
grant execute on function public.admin_resolve_subscription_request(uuid, text, text) to authenticated, service_role;
