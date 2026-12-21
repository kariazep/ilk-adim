-- G36 Task 3 (docs/plans/36-talep-merkezi.md) — panel talep RPC'leri + AP1
-- okuma katmanının gerçek pending verisine geçişi. Spec §4 madde 2-3-5-6.
-- Kalıp: 20260804130000 (koşulsuz ilk-satır bayrak kapısı, ÜÇ KAPI'sız).
--
-- Rollback:
--   drop function if exists public.admin_list_subscription_requests(text);
--   drop function if exists public.admin_resolve_subscription_request(uuid, text, text);
--   -- admin_dashboard_stats: 20260828100000_g35_platform_panel_okuma_rpc.sql'deki
--   -- gövdeyi AYNEN geri yükle (talep_30g'li sürüm).
--   -- admin_list_organizations: 20260804130000_platform_admin_rpc.sql'deki
--   -- gövdeyi AYNEN geri yükle (audit-türevi upgrade_requested'lı sürüm).
--   -- admin_list_org_audit: 20260828100000'deki gövdeyi AYNEN geri yükle.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_subscription_requests — kuyruk listesi. p_status null = tümü.
--    order by created_at ASC (kuyruk FIFO — en eski talep önce işlenir).
--    Talep içeriği (okul adı/tür/hedef paket/okul notu) kişisel veri değil.
--    returns-table alias dersi (G35): TÜM kolon referansları alias'lı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_subscription_requests(p_status text default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  type text,
  target_plan_code text,
  target_plan_name text,
  note text,
  status text,
  resolution_note text,
  created_at timestamptz,
  resolved_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_status is not null and p_status not in ('pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select sr.id, sr.organization_id, o.name, sr.type, sr.target_plan_code, pl.name,
         sr.note, sr.status, sr.resolution_note, sr.created_at, sr.resolved_at
  from subscription_requests sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  where p_status is null or sr.status = p_status
  order by sr.created_at asc;
end;
$$;

revoke execute on function public.admin_list_subscription_requests(text) from public;
grant execute on function public.admin_list_subscription_requests(text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_resolve_subscription_request — yalnız pending satır
--    resolved|rejected yapılabilir. Tek-atımlık UPDATE ... RETURNING pending
--    kontrolü yarışta da güvenlidir (eşzamanlı iki resolve: ikincisi 0 satır
--    etkiler → gecersiz_girdi). Diff'e resolution_note YAZILMAZ.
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
      raise exception 'gecersiz_girdi';  -- satır var ama pending değil (zaten sonuçlanmış)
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

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_dashboard_stats — Genel Bakış tek çağrısı. 20260828100000'deki
--    gövde BİREBİR, YALNIZ talep_30g → bekleyen_talep (gerçek pending count,
--    spec §4 md.5; AP1'in "audit türevi geçici model" ipucu bu satırla
--    emekli olur). "Güncel abonelik" semantiği admin_list_organizations İLE
--    AYNI: durumdan bağımsız order by created_at desc limit 1 (fetchSubscription
--    ikizi). MRR = YALNIZ status='active' satırların plan fiyat toplamı.
--    donusum = ücretli plana geçmiş okul ÷ deneme başlatmış okul (all-time).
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
-- 4. admin_list_organizations — 20260804130000'deki gövde BİREBİR, YALNIZ
--    `ur` lateral'i audit_log türevi yerine subscription_requests pending
--    kontrolüne bağlanır. Dönüş kolonu adı `upgrade_requested` KORUNUR —
--    istemci sözleşmesi kırılmaz.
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
    where m.organization_id = o.id and m.status = 'active' and m.role in ('owner','admin','teacher')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
  order by o.created_at desc;
end;
$$;

revoke execute on function public.admin_list_organizations() from public;
grant execute on function public.admin_list_organizations() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_list_org_audit — 20260828100000'deki gövde BİREBİR, YALNIZ kapalı
--    aksiyon listesine subscription_request.created + subscription_request.
--    resolved eklenir (Ruling: upgrade_requested'ın "okulun talep geçmişi
--    platform bağlamıdır" gerekçesi yeni aksiyonlar için de birebir geçerli).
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
                      'subscription_request.created','subscription_request.resolved')
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_org_audit(uuid, int) from public;
grant execute on function public.admin_list_org_audit(uuid, int) to authenticated, service_role;
