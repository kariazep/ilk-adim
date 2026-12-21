-- G43 Paket 2 Görev 2 — okul listesi arama/filtre/imleç RPC'si (admin_list_audit
-- 20260828230000:106-278 kalıbı: KAPI sırası + cast-sarma [20260822120000:66-83
-- dörtlüsü, 20260828230000:152-158'de tekrarlanan] + 50+1 imleç) + talepler tavanı.
-- ROLLBACK:
--   drop function if exists public.admin_search_organizations(jsonb);
--   -- admin_list_subscription_requests: 20260828130000_g36_talep_admin_rpc.sql:21-57
--   -- tanımını (limit'siz) aynen geri uygula.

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
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (admin_list_audit literali AYNEN;
  -- `p` burada profiles alias'ıdır, jsonb parametresi değil — 20260828230000:133-141).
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

  -- KAPI 4: imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83 kalıbı AYNEN).
  begin
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  -- İmleç ya HİÇ ya ÇİFT — tek kanadı gelmişse girdi bozuk.
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 5: arama — opsiyonel; ilike joker karakterleri ESCAPE edilir (girdi düz
  -- metindir; `\` önce kaçırılır ki sonraki replace'ler kendi kaçışını bozmasın).
  v_arama := nullif(trim(p->>'arama'),'');
  if v_arama is not null then
    v_arama := '%' || replace(replace(replace(v_arama,'\','\\'),'%','\%'),'_','\_') || '%';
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
    select o2.*
    from organizations o2
    where (v_arama is null or o2.name ilike v_arama escape '\')
      and (v_durum = 'tumu' or o2.status = v_durum)
      and (v_imlec_ts is null or (o2.created_at, o2.id) < (v_imlec_ts, v_imlec_id))
    order by o2.created_at desc, o2.id desc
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
    -- G43 P2 Kilit karar 13: 'accounting' DAHİL (20260808180000:278 bilinçli eklemişti;
    -- 20260828130000 eski gövdeden kopyalarken düşürdü — o regresyon eski RPC'de duruyor,
    -- bilinçli dokunulmadı, devir kartı var).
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
  order by o.created_at desc, o.id desc
  limit 50;
end;
$$;

revoke all on function public.admin_search_organizations(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_organizations(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- admin_list_subscription_requests — G43 P2 güvenlik tavanı. Kaynak (tek/son
-- tanım, grep ile doğrulandı): 20260828130000_g36_talep_admin_rpc.sql:21-57.
-- Gövde AYNEN kopyalanır, TEK FARK: sona `limit 200` eklenir (FIFO ilk 200 —
-- imleçli sayfalama bilinçli devir, spec kapsamı dışı). ACL: create-or-replace
-- mevcut grant'ları KORUR (20260828130000:59-60 — revoke from public + grant
-- to authenticated, service_role) — yeni grant satırı GEREKMEZ.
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
  order by sr.created_at asc
  limit 200;
end;
$$;
