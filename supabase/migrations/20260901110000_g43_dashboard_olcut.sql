-- G43 Paket 1 (Güvenlik/Doğruluk) — Task 3 (Y2): `admin_dashboard_stats`
-- ölçüt düzeltmesi. Kaynak: task-3-brief.md, gövde 20260828170000:319-389.
--
-- BULGU: 'aktif_abonelik' ve 'mrr' YALNIZ subscription_status='active'
-- bakıyordu — current_period_end GEÇMİŞTE olsa bile (elle uzatılmamış/
-- yenilenmemiş abonelik) sayılmaya devam ediyordu (aboneliği fiilen bitmiş
-- bir okul hâlâ "aktif" ve MRR'ye dahil görünüyordu). 'yaklasan' penceresi
-- [now(), now()+7 gün] idi — süresi ZATEN geçmiş kayıtlar admin panelinde
-- HİÇ görünmüyordu; oysa asıl acil müdahale gereken kayıtlar tam da bunlar.
--
-- DÜZELTME (dört değişiklik, gövdenin geri kalanı BİREBİR):
--   1. 'aktif_abonelik' → `and current_period_end > now()` eklendi.
--   2. 'mrr' → aynı `and g.current_period_end > now()` eklendi.
--   3. 'suresi_gecmis' (yeni alan) → TOPLAM sayaç, PENCERESİZ: durum
--      trialing/active/past_due VE current_period_end <= now() olan TÜM
--      kayıtlar (90 günlük pencereden eskiler dahil — admin geçmiş
--      istatistiği için tam sayıyı görür).
--   4. 'yaklasan' penceresinin ALT sınırı now() → now()-90 gün'e çekildi.
--      Alt sınır TAMAMEN KALDIRILMADI (bilinçli karar) — sınırsız pencere
--      yıllar içinde ölü/iptal satır biriktirir, admin panelini şişirir.
--      90 günden eski geçmişler yalnız 'suresi_gecmis' sayacında görünür.
--
-- 'durum_dagilimi' ve 'donusum' DEĞİŞMEDİ. ACL satırı yazılmaz — bu migration
-- `create or replace function` kullanır, 20260828170000:391-392'deki
-- revoke/grant çifti (authenticated, service_role) AYNEN geçerli kalır.
--
-- Rollback:
--   20260828170000_g37_destek_admin_rpc.sql:319-389 gövdesini `create or
--   replace function public.admin_dashboard_stats()` ile AYNEN geri yükle
--   (yukarıdaki dört değişikliği geri al — 'suresi_gecmis' anahtarını
--   jsonb_build_object'ten çıkar, 'aktif_abonelik'/'mrr'deki
--   `current_period_end > now()` koşullarını kaldır, 'yaklasan' penceresinin
--   alt sınırını now()-90 gün'den now()'a geri çevir). ACL satırı gerekmez.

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
      select count(*) from support_tickets t where t.status in ('open','answered')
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
