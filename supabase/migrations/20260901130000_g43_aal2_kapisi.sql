-- G43 Paket 1 (Güvenlik/Doğruluk) — Task 6 (K2): 7 platform yazma RPC'sine
-- STRICT aal2 (MFA — çok faktörlü doğrulama) kapısı. Kaynak: task-6-brief.md.
--
-- Bug: platform admin panelindeki 7 YAZMA RPC'si yalnız `is_platform_admin`
-- bayrağını kontrol ediyordu — çalınmış/ele geçirilmiş bir platform admin
-- oturumu (MFA doğrulaması OLMADAN, aal1) org askıya alma/plan değiştirme/
-- destek oturumu açma gibi geri dönüşü zor işlemleri yapabiliyordu.
-- `ef_rol_baglami`'nin (20260828190000:170-173) AÇIK aal2 kapısı bilinçli
-- olarak "faktörsüz muaf" bir dal taşır (MFA'sı hiç kurulmamış kullanıcı
-- engellenmez) — o gevşeklik OKUL rolleri için kabul edilebilir ama platform
-- hesabı için DEĞİL: bu migration platform hesabında MFA kurulumunu FİİLEN
-- ZORUNLU kılan, istisnasız STRICT bir kapı ekler (her 7 RPC'de AYNI blok).
--
-- Kapsam DIŞI (bilinçli): okuma RPC'leri (list/get/dashboard/audit/usage),
-- `admin_end_all_support_sessions` (kill-switch — olay anında MFA engeli
-- İSTENMEZ), okul tarafı RPC'leri, `ef_rol_baglami`'nin mevcut gevşek kapısı.
--
-- Rollback (7 fonksiyonun gövdesini blok EKLENMEDEN ÖNCEki hâline AYNEN
-- geri yükle — ACL değişmedi, ayrıca yazılmaz):
--   admin_extend_subscription:        20260804130000_platform_admin_rpc.sql:125-167
--   admin_change_plan:                20260804130000_platform_admin_rpc.sql:197-249
--   admin_set_feature_override:       20260804130000_platform_admin_rpc.sql:311-357
--   admin_set_org_status:             20260828210000_g38_oturum_rpc.sql:369-407
--   admin_start_support_session:      20260828210000_g38_oturum_rpc.sql:53-143
--   admin_update_plan:                20260828110000_g35_admin_update_plan.sql:22-78
--   admin_resolve_subscription_request: 20260828170000_g37_destek_admin_rpc.sql:451-496

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_extend_subscription — gövde 20260804130000:125-167 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_extend_subscription(
  p_organization_id uuid,
  p_new_period_end timestamptz,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_sub_id uuid;
  v_old_period_end timestamptz;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if v_org is null or p_new_period_end is null then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.id, sub.current_period_end into v_sub_id, v_old_period_end
  from subscriptions sub
  where sub.organization_id = v_org
    and sub.status in ('trialing','active','past_due')
  limit 1;

  if v_sub_id is null then
    raise exception 'bulunamadi';
  end if;

  update subscriptions
  set current_period_end = p_new_period_end,
      note = coalesce(p_note, note)
  where id = v_sub_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.extended', 'subscription', v_sub_id,
          jsonb_build_object('old_period_end', v_old_period_end, 'new_period_end', p_new_period_end, 'note', p_note));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_change_plan — gövde 20260804130000:197-249 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_change_plan(
  p_organization_id uuid,
  p_plan_code text,
  p_period_end timestamptz,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if v_org is null or p_plan_code is null or trim(p_plan_code) = '' or p_period_end is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = v_org) then
    raise exception 'bulunamadi';
  end if;

  if not exists (select 1 from plans where code = p_plan_code and is_active) then
    raise exception 'gecersiz_girdi';
  end if;

  update subscriptions
  set status = 'cancelled'
  where organization_id = v_org
    and status in ('trialing','active','past_due');

  -- DÜZELTME TURU 1 (I1) — yukarıdaki UPDATE bir eşzamanlı ikiz çağrının
  -- ARDINDAN çalışırsa 0 satır etkiler (rakip zaten cancelled'a çevirmiştir)
  -- ama bu INSERT yine de kısmi unique index'e çarpabilir (rakibin YENİ
  -- 'active' satırı zaten orada) — fee_rpc.sql generate_invoices'taki AYNI
  -- sarmalama, dar bir exception bloğu.
  begin
    insert into subscriptions (organization_id, plan_code, status, current_period_end, note)
    values (v_org, p_plan_code, 'active', p_period_end, p_note);
  exception
    when unique_violation then
      raise exception 'cakisma';
  end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.plan_changed', 'organization', v_org,
          jsonb_build_object('plan_code', p_plan_code, 'period_end', p_period_end));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_set_feature_override — gövde 20260804130000:311-357 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_set_feature_override(
  p_organization_id uuid,
  p_feature_key text,
  p_value boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_sub_id uuid;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  -- Kapalı katalog: packages/shared/src/features.ts → FEATURE_KEYS AYNEN.
  if v_org is null or p_feature_key is null
     or p_feature_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
  then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.id into v_sub_id
  from subscriptions sub
  where sub.organization_id = v_org
    and sub.status in ('trialing','active','past_due')
  limit 1;

  if v_sub_id is null then
    raise exception 'bulunamadi';
  end if;

  update subscriptions
  set feature_overrides = case
    when p_value is null then feature_overrides - p_feature_key
    else jsonb_set(feature_overrides, array[p_feature_key], to_jsonb(p_value), true)
  end
  where id = v_sub_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'feature.override_changed', 'subscription', v_sub_id,
          jsonb_build_object('feature_key', p_feature_key, 'value', p_value));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_set_org_status — gövde 20260828210000:369-407 BİREBİR + blok.
--    ⚠ EN SON tanım budur (G38 destek_oturumu_yasak kapısı DAHİL) —
--    20260804130000'deki ESKİ tanım KULLANILMAZ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_set_org_status(
  p_organization_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_action text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if v_org is null or p_status is null or p_status not in ('active','suspended') then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = v_org) then
    raise exception 'bulunamadi';
  end if;

  -- G38 Task 4 — destek oturumundayken abonelik/rol/askı işlemleri YASAK
  -- (§5.4 md.5). Oturum HANGİ okulda olursa olsun kapı kapalıdır.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  update organizations set status = p_status where id = v_org;

  v_action := case when p_status = 'suspended' then 'org.suspended' else 'org.reactivated' end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'organization', v_org, jsonb_build_object('status', p_status));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_start_support_session — gövde 20260828210000:53-143 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_start_support_session(
  p_org uuid,
  p_write_requested boolean,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_org;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_write boolean := coalesce(p_write_requested, false);
  v_sayi int;
  v_id uuid;
  v_expires timestamptz;
  r record;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if v_org is null or char_length(v_reason) < 1 or char_length(v_reason) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = v_org) then
    raise exception 'bulunamadi';
  end if;

  -- Hedef okulda GERÇEK aktif üyelik varsa destek oturumu gereksizdir (ve
  -- denetim izini bulandırır): operatör kendi rolüyle girsin.
  if exists (
    select 1 from organization_members m
    where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active'
  ) then
    raise exception 'gecersiz_durum';
  end if;

  if exists (
    select 1 from support_sessions s
    where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at > now()
  ) then
    raise exception 'cakisma';
  end if;

  select count(*) into v_sayi
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.started_at > now() - interval '24 hours';
  if v_sayi >= 20 then
    raise exception 'limit_asildi';
  end if;

  -- Süresi dolmuş KENDİ açık satırlarını kapat: partial unique index ham 23505
  -- üretmesin. cron ile yarışta çift `session_ended` yazılmaz — kapanan satır
  -- kümesi UPDATE'in RETURNING'inden gelir (niyet kümesinden DEĞİL).
  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'expired'
     where s.admin_id = auth.uid()
       and s.ended_at is null
       and s.expires_at <= now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, auth.uid(), 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'expired', 'write_enabled', coalesce(r.write_enabled, false)));
  end loop;

  v_expires := now() + interval '2 hours';

  begin
    insert into support_sessions (organization_id, admin_id, expires_at, write_requested, reason)
    values (v_org, auth.uid(), v_expires, v_write, v_reason)
    returning support_sessions.id into v_id;
  exception when unique_violation then
    raise exception 'cakisma';
  end;

  -- `reason` diff'e ASLA girmez (§3.6). ip PostgREST'ten doğal gelir.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (v_org, auth.uid(), 'support.session_started', 'support_session', v_id,
          jsonb_build_object('write_requested', v_write, 'expires_at', v_expires),
          public.request_ip());

  return jsonb_build_object('id', v_id, 'expires_at', v_expires);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. admin_update_plan — gövde 20260828110000:22-78 BİREBİR + blok.
-- ════════════════════════════════════════════════════════════════════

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

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_resolve_subscription_request — gövde 20260828170000:451-496
--    BİREBİR + blok.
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

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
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
