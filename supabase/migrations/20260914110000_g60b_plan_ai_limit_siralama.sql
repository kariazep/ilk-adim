-- G60b Dalga A Görev A2 — plans.ai_daily_limit RPC parametresi (admin_update_plan
-- 5→6 param, drop+create) + admin_search_organizations sıralama/keyset (K4).
-- Spec: docs/superpowers/specs/2026-09-15-g60b-operator-araclari-design.md
-- §2.6, §2.7. Plan: docs/superpowers/plans/2026-09-15-g60b-operator-araclari.md
-- "Dalga A".
--
-- ⚠ `admin_update_plan` imzası DEĞİŞİYOR (5→6 param) — `create or replace`
-- overload üretir ve PostgREST 42725 belirsizliği verir (P3 dersi,
-- 20260901180000 başlık notu) → DROP + CREATE zorunlu.
-- `admin_search_organizations` imzası AYNI kalıyor — create or replace.
--
-- ROLLBACK:
--   drop function if exists public.admin_update_plan(text, numeric, int, int, jsonb, int);
--   -- admin_update_plan: 20260901130000_g43_aal2_kapisi.sql:362-425 gövdesini
--   -- (p_ai_daily_limit OLMADAN, 5-param) AYNEN geri uygula; ACL
--   -- 20260828110000_g35_admin_update_plan.sql:80-81 satırlarını AYNEN geri uygula:
--   --   revoke execute on function public.admin_update_plan(text, numeric, int, int, jsonb) from public;
--   --   grant execute on function public.admin_update_plan(text, numeric, int, int, jsonb) to authenticated, service_role;
--   -- admin_search_organizations: 20260901180000_g43_p4_liste_imlec.sql:172-298
--   -- gövdesini (sirala/yon OLMADAN) AYNEN geri uygula.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_update_plan — drop (5-param) + create (6-param). Gövde
--    20260901130000_g43_aal2_kapisi.sql:372-425 BİREBİR + p_ai_daily_limit
--    doğrulaması (null serbest, aksi 0..10000) + set + audit diff eki.
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_update_plan(text, numeric, int, int, jsonb);

create function public.admin_update_plan(
  p_code text,
  p_price_monthly numeric,
  p_max_children int,
  p_max_staff int,
  p_features jsonb,
  p_ai_daily_limit int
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

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_code is null or trim(p_code) = ''
     or p_price_monthly is null or p_price_monthly < 0
     or p_price_monthly > 9999999999.99 or scale(p_price_monthly) > 2
     or (p_max_children is not null and p_max_children < 1)
     or (p_max_staff is not null and p_max_staff < 1)
     or p_features is null or jsonb_typeof(p_features) <> 'object'
     or (p_ai_daily_limit is not null and (p_ai_daily_limit < 0 or p_ai_daily_limit > 10000))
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
      features = p_features,
      ai_daily_limit = p_ai_daily_limit
  where code = p_code;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.catalog_updated', 'plan', null,
          jsonb_build_object('code', p_code, 'price_monthly', p_price_monthly,
                             'max_children', p_max_children, 'max_staff', p_max_staff,
                             'features', p_features, 'ai_daily_limit', p_ai_daily_limit));
end;
$$;

revoke all on function public.admin_update_plan(text, numeric, int, int, jsonb, int) from public, anon, authenticated;
grant execute on function public.admin_update_plan(text, numeric, int, int, jsonb, int) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_search_organizations — create or replace (imza + returns table
--    BİREBİR AYNI). Taban: 20260901180000_g43_p4_liste_imlec.sql:172-298.
--    Ekler (K4): `sirala` (ad|olusturulma|abonelik_bitis, varsayılan
--    olusturulma), `yon` (asc|desc, varsayılan desc), yeni imleç çifti
--    `imlec_deger`+`imlec_id` (eski `imlec_ts` yalnız sirala='olusturulma'
--    için geriye uyumlu okunur). Sıralama anahtarı iki AŞAMALI iç sorguda
--    hesaplanır (`sira_ad`/`sira_ts`) — WHERE, SELECT-alias'ı yalnız BİR
--    ÜST seviyede görebildiği için (Postgres mantıksal işlem sırası).
--    `current_period_end` sıralama anahtarı LIMIT 51'den ÖNCE gerektiği
--    için iç alt sorgunun KENDİ `left join lateral` kopyası eklenir; DIŞ
--    lateral'lar (tam projeksiyon: s/pl/cc/sc/ur) AYNEN kalır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_search_organizations(p jsonb)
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
  upgrade_requested boolean,
  created_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_arama text;
  v_durum text;
  v_sirala text;
  v_yon text;
  v_imlec_deger text;
  v_imlec_id uuid;
  v_imlec_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (`p` burada profiles
  -- alias'ıdır, jsonb parametresi değil — 20260828230000:133-141 kalıbı).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','active','suspended','cancelled') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 3b: sirala/yon (YENİ — K4). Bilinmeyen değer gecersiz_girdi.
  v_sirala := coalesce(p->>'sirala', 'olusturulma');
  if v_sirala not in ('ad','olusturulma','abonelik_bitis') then
    raise exception 'gecersiz_girdi';
  end if;

  v_yon := coalesce(p->>'yon', 'desc');
  if v_yon not in ('asc','desc') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: imleç çifti — YENİ `imlec_deger`+`imlec_id`; GERİYE UYUMLULUK:
  -- `imlec_deger` yoksa VE sirala='olusturulma' ise eski `imlec_ts` okunur.
  -- Tüm cast'lar mevcut cast-sarma dörtlüsünün İÇİNDE (20260822120000 kalıbı).
  v_imlec_deger := nullif(p->>'imlec_deger','');
  if v_imlec_deger is null and v_sirala = 'olusturulma' then
    v_imlec_deger := nullif(p->>'imlec_ts','');
  end if;

  begin
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
    if v_sirala <> 'ad' then
      v_imlec_ts := v_imlec_deger::timestamptz;
    end if;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  -- İmleç ya HİÇ ya ÇİFT — tek kanadı gelmişse girdi bozuk.
  if (v_imlec_deger is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: arama — opsiyonel; Türkçe 'İ'/'ı' duyarsızlığı (KK6-A, AYNEN).
  v_arama := nullif(trim(p->>'arama'),'');
  if v_arama is not null then
    v_arama := '%' || replace(replace(replace(translate(v_arama,'İIı','iIi'),'\','\\'),'%','\%'),'_','\_') || '%';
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
    coalesce(ur.upgrade_requested, false),
    o.created_at,
    (count(*) over ()) > 50            -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    -- İki AŞAMALI: içteki `oa` sira_ad/sira_ts'i hesaplar (arama/durum süzgeci
    -- burada); dıştaki seviye keyset WHERE + ORDER BY + LIMIT 51 uygular
    -- (WHERE, `oa`'nın ÇIKTI kolonlarını görebilir — SELECT-alias'ı DEĞİL).
    select oa.*
    from (
      select o2.*,
             translate(o2.name,'İIı','iIi') as sira_ad,
             case v_sirala
               when 'olusturulma' then o2.created_at
               when 'abonelik_bitis' then coalesce(sub2.current_period_end,
                 (case when v_yon = 'asc' then 'infinity' else '-infinity' end)::timestamptz)
             end as sira_ts
      from organizations o2
      left join lateral (
        select sub2i.current_period_end
        from subscriptions sub2i
        where sub2i.organization_id = o2.id
        order by sub2i.created_at desc
        limit 1
      ) sub2 on true
      where (v_arama is null or translate(o2.name,'İIı','iIi') ilike v_arama escape '\')
        and (v_durum = 'tumu' or o2.status = v_durum)
    ) oa
    where (
      v_imlec_deger is null
      or (v_sirala = 'ad' and (
            (v_yon = 'asc'  and (oa.sira_ad, oa.id) > (v_imlec_deger, v_imlec_id))
         or (v_yon = 'desc' and (oa.sira_ad, oa.id) < (v_imlec_deger, v_imlec_id))
      ))
      or (v_sirala <> 'ad' and (
            (v_yon = 'asc'  and (oa.sira_ts, oa.id) > (v_imlec_ts, v_imlec_id))
         or (v_yon = 'desc' and (oa.sira_ts, oa.id) < (v_imlec_ts, v_imlec_id))
      ))
    )
    order by
      case when v_sirala = 'ad'  and v_yon = 'asc'  then oa.sira_ad end asc,
      case when v_sirala = 'ad'  and v_yon = 'desc' then oa.sira_ad end desc,
      case when v_sirala <> 'ad' and v_yon = 'asc'  then oa.sira_ts end asc,
      case when v_sirala <> 'ad' and v_yon = 'desc' then oa.sira_ts end desc,
      case when v_yon = 'asc' then oa.id end asc,
      oa.id desc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) o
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
    -- 'accounting' DAHİL (G43 P2 Kilit karar 13, AYNEN).
    select count(*)::int as staff_count
    from organization_members m
    where m.organization_id = o.id and m.status = 'active'
      and m.role in ('owner','admin','teacher','accounting')
  ) sc on true
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
  order by
    case when v_sirala = 'ad'  and v_yon = 'asc'  then o.sira_ad end asc,
    case when v_sirala = 'ad'  and v_yon = 'desc' then o.sira_ad end desc,
    case when v_sirala <> 'ad' and v_yon = 'asc'  then o.sira_ts end asc,
    case when v_sirala <> 'ad' and v_yon = 'desc' then o.sira_ts end desc,
    case when v_yon = 'asc' then o.id end asc,
    o.id desc
  limit 50;
end;
$$;

-- ACL: create-or-replace mevcut ACL'i korur (20260901180000 sonundaki not);
-- yeni grant satırı GEREKMEZ.
