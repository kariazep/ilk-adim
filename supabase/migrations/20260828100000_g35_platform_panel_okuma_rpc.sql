-- G35 AP1 (docs/plans/35-platform-panel-ap1.md Görev 1) — platform paneli
-- OKUMA katmanı: 4 SECURITY DEFINER RPC. Kalıp: 20260804130000_platform_admin_
-- rpc.sql AYNEN (koşulsuz ilk-satır is_platform_admin kapısı, ÜÇ KAPI'sız —
-- başlık yorumundaki gerekçe aynen geçerli). RLS DEĞİŞMEDİ; platform admin'in
-- kiracı tablolarına doğrudan SELECT'i hâlâ YOK.
--
-- KVKK sınırı (spec K1): çocuk/veli KİŞİSEL verisi bu RPC'lerin HİÇBİRİNDEN
-- dönmez — yalnız SAYILAR. Personel listesi ad/rol/e-posta/katılım ile sınırlı.
-- admin_list_org_audit yalnız PLATFORM aksiyon kataloğunu döner (okul-içi
-- olay kayıtları sızmaz).
--
-- Rollback:
--   drop function if exists public.admin_dashboard_stats();
--   drop function if exists public.admin_get_organization(uuid);
--   drop function if exists public.admin_list_org_staff(uuid);
--   drop function if exists public.admin_list_org_audit(uuid, int);

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_dashboard_stats — Genel Bakış tek çağrısı. "Güncel abonelik"
--    semantiği admin_list_organizations İLE AYNI: durumdan bağımsız
--    order by created_at desc limit 1 (fetchSubscription ikizi).
--    MRR = YALNIZ status='active' satırların plan fiyat toplamı (spec §5 —
--    trialing/past_due dahil DEĞİL; TAHMİNİ gelir, tahsilat kaydı değil).
--    talep_30g = audit_log türevi (AP2'ye kadar dürüst geçici model,
--    spec §5 "bekleyen kuyruk DENMEZ").
--    donusum = ücretli plana geçmiş okul ÷ deneme başlatmış okul (all-time,
--    distinct org — spec §5'in netleştirilmiş tanımı).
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
    'talep_30g', (
      select count(*) from audit_log al
      where al.action = 'subscription.upgrade_requested'
        and al.created_at > now() - interval '30 days'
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
-- 2. admin_get_organization — okul detayı: künye + kurucu + sayılar +
--    abonelik geçmişi (note DAHİL — platform admin note'u zaten kendi DEFINER
--    yolundan okur, kolon-grant daraltması istemci rollerini bağlıyordu).
--    Kurucu: en eski katılımlı aktif owner (birden çok owner olabilir);
--    hiç aktif owner yoksa null.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_get_organization(p_organization_id uuid)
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

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  select jsonb_build_object(
    'kunye', (
      select jsonb_build_object('id', o.id, 'name', o.name, 'status', o.status, 'created_at', o.created_at)
      from organizations o where o.id = p_organization_id
    ),
    'kurucu', (
      select jsonb_build_object('full_name', pr.full_name, 'email', u.email)
      from organization_members m
      join profiles pr on pr.id = m.user_id
      join auth.users u on u.id = m.user_id
      where m.organization_id = p_organization_id and m.role = 'owner' and m.status = 'active'
      order by m.joined_at asc
      limit 1
    ),
    'sayilar', jsonb_build_object(
      'cocuk', (
        select count(*) from children c
        where c.organization_id = p_organization_id and c.status = 'active' and c.deleted_at is null
      ),
      'personel', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active'
          and m.role in ('owner','admin','teacher','accounting')
      ),
      'veli', (
        select count(*) from organization_members m
        where m.organization_id = p_organization_id and m.status = 'active' and m.role = 'parent'
      ),
      'sinif', (
        select count(*) from classes cl
        where cl.organization_id = p_organization_id and cl.deleted_at is null
      )
    ),
    'abonelik_gecmisi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'plan_code', s.plan_code, 'plan_name', pl.name, 'status', s.status,
        'current_period_end', s.current_period_end, 'created_at', s.created_at,
        'note', s.note, 'feature_overrides', coalesce(s.feature_overrides, '{}'::jsonb)
      ) order by s.created_at desc)
      from subscriptions s join plans pl on pl.code = s.plan_code
      where s.organization_id = p_organization_id
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_get_organization(uuid) from public;
grant execute on function public.admin_get_organization(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_list_org_staff — personel listesi (K1: ad/rol/e-posta/katılım,
--    BU KADAR). parent bilinçli DIŞARIDA. Rol sırası: owner→admin→teacher→
--    accounting, sonra ada göre.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_org_staff(p_organization_id uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select m.user_id, pr.full_name, u.email::text, m.role, m.joined_at
  from organization_members m
  join profiles pr on pr.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and m.status = 'active'
    and m.role in ('owner','admin','teacher','accounting')
  order by array_position(array['owner','admin','teacher','accounting'], m.role), pr.full_name;
end;
$$;

revoke execute on function public.admin_list_org_staff(uuid) from public;
grant execute on function public.admin_list_org_staff(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_list_org_audit — o okula yapılmış PLATFORM işlemleri. Kapalı
--    aksiyon listesi (kiracı-içi olaylar SIZMAZ — K1); upgrade_requested
--    DAHİL (okulun talep geçmişi platform bağlamıdır). audit_log.id
--    bigserial → bigint döner.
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
                      'org.reactivated','feature.override_changed','subscription.upgrade_requested')
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_org_audit(uuid, int) from public;
grant execute on function public.admin_list_org_audit(uuid, int) to authenticated, service_role;
