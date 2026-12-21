-- G43 Paket 4 Görev 1 (B1) — admin_dashboard_stats: 'acik_destek' ölçütü
-- YALNIZ status='open' (yanıt bekleyen). 'answered' = platform yanıtladı, sıra
-- okulda (20260828170000:173 admin_reply_support_ticket answered'a çeker) —
-- KPI kartı ve nav rozeti bunları "acil" gibi sayıyordu (denetim §6).
-- ROLLBACK:
--   20260901110000_g43_dashboard_olcut.sql'deki admin_dashboard_stats tanımını
--   ('acik_destek' … where t.status in ('open','answered')) AYNEN geri uygula.
--
-- Gövde 20260901110000'den AYNEN kopyalanır; TEK FARK 'acik_destek' satırı.
-- ACL: yeni ACL satırı GEREKMEZ — ACL kaynağı 20260828170000_g37_destek_admin_rpc.sql
-- :391-392 (revoke execute … from public + grant execute … to authenticated,
-- service_role); `create or replace` mevcut ACL'i KORUR. [Ö12]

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
    'aktif_abonelik', (select count(*) from guncel
       where subscription_status = 'active' and current_period_end > now()),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active' and g.current_period_end > now()
    ), 0),
    'bekleyen_talep', (
      select count(*) from subscription_requests sr where sr.status = 'pending'
    ),
    'acik_destek', (
      select count(*) from support_tickets t where t.status = 'open'
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days'),
    'suresi_gecmis', (select count(*) from guncel
       where subscription_status in ('trialing','active','past_due')
         and current_period_end <= now()),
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
        and g.current_period_end between now() - interval '90 days'
                                     and now() + interval '7 days'
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;
