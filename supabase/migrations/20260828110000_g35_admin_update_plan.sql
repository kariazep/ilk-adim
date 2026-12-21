-- G35 AP1 Görev 2 — plan kataloğu güncelleme RPC'si (spec K3: fiyat + limit +
-- özellik; plan EKLEME/SİLME YOK, ai_daily_limit bu kapsamda DEĞİL).
-- Kalıp: 20260804130000_platform_admin_rpc.sql (koşulsuz bayrak kapısı).
-- features doğrulaması: kapalı katalog (packages/shared/src/features.ts
-- FEATURE_KEYS ile birebir — admin_set_feature_override'daki AYNI elle-senkron
-- literal disiplin) + her değer boolean.
--
-- DÜZELTME TURU 1 (inceleme — Önemli, K1): `plans.price_monthly` şemada
-- `numeric(12,2)` (20260727214711_platform.sql:68) ama RPC parametresi
-- sınırsız `numeric` idi — iki delik: (a) 13+ haneli fiyat `update` sırasında
-- 22003 numeric field overflow üretir (sözleşme dışı ham Postgres hatası,
-- ilan edilen `yetkisiz|gecersiz_girdi|bulunamadi` üçlüsünü deler), (b)
-- `299.999` gibi 2 hane ötesi değer kolona SESSİZCE 300.00'e yuvarlanır ama
-- audit diff'ine HAM değer yazılır → audit ile DB ayrışır. KONTROLÖR KARARI:
-- REDDET (yuvarlama DEĞİL — audit=DB tutarlılığı ilkesi), doğrulama bloğuna
-- üst-sınır (`numeric(12,2)`'nin taşımayacağı en büyük değer) + ölçek
-- (`scale(...) > 2`) kontrolü eklendi.
--
-- Rollback:
--   drop function if exists public.admin_update_plan(text, numeric, int, int, jsonb);

create or replace function public.admin_update_plan(
  p_code text,
  p_price_monthly numeric,
  p_max_children int,
  p_max_staff int,
  p_features jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_val jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_code is null or trim(p_code) = ''
     or p_price_monthly is null or p_price_monthly < 0
     or p_price_monthly > 9999999999.99 or scale(p_price_monthly) > 2
     or (p_max_children is not null and p_max_children < 1)
     or (p_max_staff is not null and p_max_staff < 1)
     or p_features is null or jsonb_typeof(p_features) <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapalı katalog: packages/shared/src/features.ts → FEATURE_KEYS AYNEN.
  for v_key, v_val in select key, value from jsonb_each(p_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if not exists (select 1 from plans where code = p_code) then
    raise exception 'bulunamadi';
  end if;

  update plans
  set price_monthly = p_price_monthly,
      max_children = p_max_children,
      max_staff = p_max_staff,
      features = p_features
  where code = p_code;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.catalog_updated', 'plan', null,
          jsonb_build_object('code', p_code, 'price_monthly', p_price_monthly,
                             'max_children', p_max_children, 'max_staff', p_max_staff,
                             'features', p_features));
end;
$$;

revoke execute on function public.admin_update_plan(text, numeric, int, int, jsonb) from public;
grant execute on function public.admin_update_plan(text, numeric, int, int, jsonb) to authenticated, service_role;
