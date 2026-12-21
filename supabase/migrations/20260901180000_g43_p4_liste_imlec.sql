-- G43 Paket 4 Görev 2 (B2 + KK6-A) —
-- (1) admin_search_subscription_requests(p jsonb): talep kuyruğu için
--     admin_search_organizations (20260901140000:9-129) kalıbı — KAPI sırası +
--     cast-sarma dörtlüsü + 50+1 keyset; FARK: sıra `created_at asc, id asc`
--     (G36 FIFO sözleşmesi) → imleç karşılaştırması `>` (KK3).
-- (2) admin_list_support_tickets: opsiyonel p_organization_id (KK4) — DROP +
--     CREATE (create-or-replace parametre sayısı değişince OVERLOAD üretir, eski
--     gövde asılı kalır ve PostgREST 42725 belirsizlik verir — P3 Görev 1 dersi).
--     ACL eski imzadan AYNEN taşınır (20260828170000:285-287).
-- (3) admin_search_organizations: KAPI 5 + where — Türkçe 'İ'/'ı' duyarsızlığı
--     (KK6-A). `lower()` KULLANILMAZ: lower('İ') = 'i' + U+0307 (iki kod noktası),
--     eşleşmez. İki yan da AYNI translate'ten geçer. Yerel ölçüm: 'G İlk Adım'
--     ilike '%ilk adım%' = false; translate(…,'İIı','iIi') ile true; 'Işıl' ~
--     'isil' false kalır (ş≠s, doğru). Bu düzeltme /admin/organizations arama
--     kutusunun canlıdaki aynı hatasını da kapatır.
-- Eski admin_list_subscription_requests(text) + EF list_requests DOKUNULMADAN
-- kalır (KK2 — tek tüketici /admin Genel Bakış talep kartı).
-- ROLLBACK:
--   drop function if exists public.admin_search_subscription_requests(jsonb);
--   drop function if exists public.admin_list_support_tickets(text, uuid);
--   -- admin_list_support_tickets(text): 20260828170000_g37_destek_admin_rpc.sql
--   -- :33-73 tanımını ve :285-287 ACL satırlarını AYNEN geri uygula.
--   -- admin_search_organizations: 20260901140000_g43_liste_rpc.sql:9-129 gövdesini
--   -- AYNEN geri uygula (translate'siz KAPI 5 + where).

create or replace function public.admin_search_subscription_requests(p jsonb)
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
  resolved_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_org uuid;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı (admin_list_audit literali AYNEN; `p` = profiles alias'ı).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id + imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    sr.id,
    sr.organization_id,
    o.name,
    sr.type,
    sr.target_plan_code,
    pl.name,
    sr.note,
    sr.status,
    sr.resolution_note,
    sr.created_at,
    sr.resolved_at,
    (count(*) over ()) > 50            -- pencere dış LIMIT'ten ÖNCE 51'lik ara kümeyi sayar
  from (
    select sr2.*
    from subscription_requests sr2
    where (v_durum = 'tumu' or sr2.status = v_durum)
      and (v_org is null or sr2.organization_id = v_org)
      and (v_imlec_ts is null or (sr2.created_at, sr2.id) > (v_imlec_ts, v_imlec_id))
    order by sr2.created_at asc, sr2.id asc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  order by sr.created_at asc, sr.id asc
  limit 50;
end;
$$;

revoke all on function public.admin_search_subscription_requests(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_subscription_requests(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- admin_list_support_tickets(text, uuid) — 20260828170000:33-73 gövdesi AYNEN
-- + org süzgeci (where'e AND; mevcut OR zinciri PARANTEZE alınır).
-- ════════════════════════════════════════════════════════════════════
drop function if exists public.admin_list_support_tickets(text);

create function public.admin_list_support_tickets(p_status text default null, p_organization_id uuid default null)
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
  where (p_status is null
     or (p_status = 'acik' and t.status in ('open','answered'))
     or (p_status = 'closed' and t.status = 'closed'))
    and (p_organization_id is null or t.organization_id = p_organization_id)
  order by case t.priority when 'high' then 0 when 'normal' then 1 else 2 end,
           t.last_message_at asc
  limit 200;
end;
$$;

-- G40: yeni imza = YENİ fonksiyon → ACL sıfırdan yazılır. ACL eski imzadan
-- AYNEN taşındı (20260828170000:285-287): 6 destek RPC'sinin tamamı
-- `authenticated, service_role` alır; bu pakette ACL DARALTILMAZ. [Ö1]
revoke all on function public.admin_list_support_tickets(text, uuid) from public, anon, authenticated;
grant execute on function public.admin_list_support_tickets(text, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- admin_search_organizations — 20260901140000_g43_liste_rpc.sql:9-129
-- gövdesi AYNEN; YALNIZ KAPI 5 + iç alt sorgunun where satırı değişir
-- (Türkçe 'İ'/'ı' duyarsızlığı — KK6-A).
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

  -- KAPI 5: arama — opsiyonel; G43 P4 (KK6-A): Türkçe 'İ'/'ı' duyarsızlığı —
  -- iki yan da AYNI translate'ten geçer (`lower()` KULLANILMAZ, dosya başı notu).
  -- translate ÖNCE, escape SONRA: hedef küme 'i/I/i' joker karakter ÜRETMEZ.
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
    select o2.*
    from organizations o2
    where (v_arama is null or translate(o2.name,'İIı','iIi') ilike v_arama escape '\')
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

-- ACL: create-or-replace mevcut ACL'i korur (20260901140000:130-131); yeni
-- grant satırı GEREKMEZ.
