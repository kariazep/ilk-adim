-- G103 — abonelik modeli: on işlevin yeniden tanımı ve erişim hakları
-- (spec §4.3, §4.4). Şema, politika ve katalog 20261005100000_g103_abonelik_sema.sql
-- dosyasındadır; bu dosya ONDAN SONRA uygulanır (billing_period, price_yearly,
-- sort_order ve price_on_request kolonlarını kullanır).
--
-- ⚠ Dört işlevin imzası değişiyor: create_subscription_request,
-- admin_change_plan ve admin_extend_subscription yeni varsayılanlı parametre
-- alır; admin_update_plan altı konumsal parametreden tek jsonb parametreye
-- geçer. admin_search_subscription_requests dönüş tipi genişler. `create or
-- replace` aşırı yükleme (overload) üretir ve PostgREST 42725 belirsizliği
-- verir → drop + create ZORUNLU; eski imza gerçekten düşer.
--
-- ROLLBACK (önce BU dosya, sonra 20261005100000_g103_abonelik_sema.sql geri
-- alınır; eski gövdeler BURAYA KOPYALANMAZ — taban dosya:satır başvurusuyla
-- yeniden uygulanır):
--   1) Yeni imzalar düşürülür:
--        drop function public.create_subscription_request(uuid, text, text, text, text);
--        drop function public.admin_change_plan(uuid, text, timestamptz, text, text);
--        drop function public.admin_extend_subscription(uuid, timestamptz, text, text);
--        drop function public.admin_update_plan(jsonb);
--        drop function public.admin_search_subscription_requests(jsonb);
--   2) Eski gövdeler yeniden uygulanır (satır aralığı, taban dosyadaki
--      create … bloğunun tamamıdır; deneme süresi 14 gündür):
--        create_organization_with_setup(jsonb):
--          20260928100000_g96_hukuki_metin_v4.sql:381-488
--        admin_create_organization(jsonb):
--          20260928100000_g96_hukuki_metin_v4.sql:500-604
--        create_subscription_request(uuid, text, text, text):
--          20260828120000_g36_talep_sema.sql:73-133
--        admin_change_plan(uuid, text, timestamptz, text):
--          20260901130000_g43_aal2_kapisi.sql:86-144
--        admin_extend_subscription(uuid, timestamptz, text):
--          20260901130000_g43_aal2_kapisi.sql:32-80
--        admin_update_plan(text, numeric, int, int, jsonb, int):
--          20260914110000_g60b_plan_ai_limit_siralama.sql:30-95
--        admin_create_plan(jsonb):
--          20260920100000_g70_platform_sertlestirme_crud.sql:547-630
--          (Bu aralık `create function` ile başlar; admin_create_plan(jsonb) imzası
--          1. adımda düşürülmediği için create or replace function olarak uygulanır.)
--        admin_search_subscription_requests(jsonb):
--          20260924170000_g91_platform_mfa_zorlamasi.sql:1670-1757
--        admin_dashboard_stats():
--          20260924170000_g91_platform_mfa_zorlamasi.sql:186-268
--        admin_get_organization(uuid):
--          20260924180000_g92_g91_devirleri.sql:59-140
--   3) Eski erişim hakları yeniden uygulanır (create or replace ile yeniden
--      tanımlanan beş işlevin hakları değişmez; yalnız düşürülen eski imzalar):
--        revoke execute on function public.create_subscription_request(uuid, text, text, text) from public;
--        revoke execute on function public.create_subscription_request(uuid, text, text, text) from anon;
--        grant execute on function public.create_subscription_request(uuid, text, text, text) to authenticated, service_role;
--          (kaynak: 20260828120000_g36_talep_sema.sql:135-137)
--        revoke execute on function public.admin_change_plan(uuid, text, timestamptz, text) from public;
--        grant execute on function public.admin_change_plan(uuid, text, timestamptz, text) to authenticated, service_role;
--          (kaynak: 20260804130000_platform_admin_rpc.sql:251-252)
--        revoke execute on function public.admin_extend_subscription(uuid, timestamptz, text) from public;
--        grant execute on function public.admin_extend_subscription(uuid, timestamptz, text) to authenticated, service_role;
--          (kaynak: 20260804130000_platform_admin_rpc.sql:169-170)
--        revoke all on function public.admin_update_plan(text, numeric, int, int, jsonb, int) from public, anon, authenticated;
--        grant execute on function public.admin_update_plan(text, numeric, int, int, jsonb, int) to authenticated, service_role;
--          (kaynak: 20260914110000_g60b_plan_ai_limit_siralama.sql:97-98)
--        revoke all on function public.admin_search_subscription_requests(jsonb) from public, anon, authenticated;
--        grant execute on function public.admin_search_subscription_requests(jsonb) to authenticated;
--          (kaynak: 20260901180000_g43_p4_liste_imlec.sql:108-109)
--      Diğer beş işlevin hakları (create_organization_with_setup, admin_create_organization,
--      admin_create_plan, admin_dashboard_stats, admin_get_organization) bu dosyadakiyle AYNIDIR.

-- ════════════════════════════════════════════════════════════════════
-- 1. create_organization_with_setup — gövde 20260928100000_g96_hukuki_metin_v4.sql:381-488
--    BİREBİR; TEK fark deneme süresi 14 günden 30 güne çıkar (K-G103-4).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G78 K18 — organization_settings satırı, üyelik insert'inin HEMEN
  -- ardında (cari_egitim_yili(v_org_id) çağrısı current_role(v_org_id) şartı
  -- taşır — üyelik olmadan 'yetkisiz' fırlatırdı, dosya başı yorumuna bkz.).
  -- v_year biçim-korumalıdır: desen + ardışıklık uymuyorsa (boş ya da
  -- geçersiz) cari_egitim_yili()nin Ağustos türetimine düşülür.
  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (
    v_org_id,
    coalesce(
      case
        when v_year ~ '^\d{4}-\d{4}$'
         and split_part(v_year, '-', 2)::int = split_part(v_year, '-', 1)::int + 1
        then v_year
      end,
      public.cari_egitim_yili(v_org_id)
    ),
    v_user
  );

  perform public.upgrade_legal_texts_v4(v_org_id, v_user);

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '30 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_create_organization — gövde 20260928100000_g96_hukuki_metin_v4.sql:500-604
--    BİREBİR (STRICT aal2 `mfa_gerekli` bloğu AYNEN); farklar: deneme süresi
--    30 gün; ücretli dalda isteğe bağlı `billing_period` (deneme dalında yok
--    sayılır); aboneliğe dönem yazılır. Denetim satırı (org.created) DEĞİŞMEZ.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_create_organization(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_city text;
  v_phone text;
  v_address text;
  v_plan text;
  v_period_end timestamptz;
  v_status text;
  v_owner_email text;
  v_org_id uuid;
  v_slug text;
  v_user uuid;
  v_donem text;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_name := trim(coalesce(p->>'name', ''));
  v_city := trim(coalesce(p->>'city', ''));
  v_phone := nullif(trim(coalesce(p->>'phone', '')), '');
  v_address := nullif(trim(coalesce(p->>'address', '')), '');
  v_plan := p->>'plan_code';
  v_owner_email := lower(trim(coalesce(p->>'owner_email', '')));

  if char_length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_owner_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_plan is null or not exists (select 1 from plans where code = v_plan and is_active) then
    raise exception 'gecersiz_girdi';
  end if;

  if v_plan = 'trial' then
    -- `trial`'da period_end YOK SAYILIR — sabit 30 gün (G48 onboarding kalıbı).
    v_period_end := now() + interval '30 days';
    v_status := 'trialing';
    -- G103: deneme aboneliği dönem taşımaz (subscriptions_trial_donem_check);
    -- `billing_period` anahtarı bu dalda yok sayılır.
    v_donem := null;
  else
    begin
      v_period_end := nullif(p->>'period_end', '')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_period_end is null or v_period_end <= now() then
      raise exception 'gecersiz_girdi';
    end if;
    -- G103: isteğe bağlı fatura dönemi (yalnız ücretli dalda okunur); kurucu
    -- aranmadan ÖNCE doğrulanır.
    v_donem := nullif(btrim(coalesce(p->>'billing_period', '')), '');
    if v_donem is not null and v_donem <> all (array['monthly','yearly']) then
      raise exception 'gecersiz_girdi';
    end if;
    v_status := 'active';
  end if;

  -- G70 K6 Rev. 2 (kullanıcı kararı 2026-09-19, Dalga A yükseltmesi): kurucu
  -- ÖNCE çözülür, okul satırı YAZILMADAN. Kayıtsız e-posta → bulunamadi;
  -- invitations tablosuna YAZILMAZ ("davet" yolu KALKTI —
  -- invitations_role_check / K-G34-3 kalıcı kararı korunur).
  select id into v_user from auth.users where lower(email) = v_owner_email limit 1;

  if v_user is null then
    raise exception 'bulunamadi';
  end if;

  -- Kayıtlı e-posta zaten başka bir okulun AKTİF üyesiyse yeni okula
  -- doğrudan bağlanamaz (tek-okul kuralı — G48 emsali).
  if exists (select 1 from organization_members where user_id = v_user and status = 'active') then
    raise exception 'zaten_uye';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, v_phone, v_address)
  returning id into v_org_id;

  perform public.upgrade_legal_texts_v4(v_org_id, auth.uid());

  insert into subscriptions (organization_id, plan_code, status, current_period_end, billing_period)
  values (v_org_id, v_plan, v_status, v_period_end, v_donem);

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_org_id, v_user, 'owner', 'active', auth.uid());

  -- e-posta ASLA diff'e girmez (§5 K6); 'yol' anahtarı KALKTI (Rev. 2 — tek yol).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org_id, auth.uid(), 'org.created', 'organization', v_org_id,
          jsonb_build_object('plan_code', v_plan));

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
end;
$$;
revoke all on function public.admin_create_organization(jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_organization(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. create_subscription_request — gövde 20260828120000_g36_talep_sema.sql:73-133
--    BİREBİR + beşinci parametre `p_billing_period` (§4.3 doğrulamaları, talep
--    satırına ve denetim diff alanına dönem). Eski dört parametreli imza DÜŞER.
-- ════════════════════════════════════════════════════════════════════

drop function public.create_subscription_request(uuid, text, text, text);

create function public.create_subscription_request(
  p_organization_id uuid,
  p_type text,
  p_target_plan_code text default null,
  p_note text default null,
  p_billing_period text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_type text := p_type;
  v_target text := nullif(btrim(coalesce(p_target_plan_code, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_donem text := nullif(btrim(coalesce(p_billing_period, '')), '');
  v_mevcut_plan text;
  v_id uuid;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then
    raise exception 'yetkisiz';
  end if;

  if v_type is null or v_type not in ('upgrade','extend','downgrade','cancel') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_type in ('upgrade','downgrade') then
    if v_target is null or not exists (select 1 from plans where code = v_target and is_active) then
      raise exception 'gecersiz_girdi';
    end if;
  elsif v_target is not null then
    raise exception 'gecersiz_girdi';
  end if;

  -- G103 — fatura dönemi denetimleri (§4.3): tür/hedef denetimlerinden SONRA,
  -- not uzunluğu denetiminden ÖNCE.
  if v_donem is not null and v_donem <> all (array['monthly','yearly']) then
    raise exception 'gecersiz_girdi';
  end if;
  if v_type = 'cancel' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = 'trial' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.plan_code into v_mevcut_plan
  from subscriptions sub
  where sub.organization_id = v_org and sub.status in ('trialing','active','past_due')
  limit 1;

  -- denemedeki okulun uzatma talebi dönem taşımaz
  if v_type = 'extend' and v_mevcut_plan = 'trial' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;

  -- yıllık talep: ilgili paketin yıllık fiyatı olmalı
  if v_donem = 'yearly' then
    if v_type in ('upgrade','downgrade')
       and not exists (select 1 from plans pl where pl.code = v_target and pl.price_yearly is not null) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_type = 'extend' and v_mevcut_plan is not null
       and not exists (select 1 from plans pl where pl.code = v_mevcut_plan and pl.price_yearly is not null) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- K4 — kısmi unique index'e çarpan insert 'zaten_var' olur (yarışta da
  -- aynı sonuç; admin_change_plan'ın unique_violation sarmalaması emsali).
  begin
    insert into subscription_requests (organization_id, requested_by, type, target_plan_code, note, billing_period)
    values (v_org, auth.uid(), v_type, v_target, v_note, v_donem)
    returning subscription_requests.id into v_id;
  exception
    when unique_violation then
      raise exception 'zaten_var';
  end;

  -- Diff'e not YAZILMAZ (veri minimizasyonu — Global Kısıtlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription_request.created', 'subscription_request', v_id,
          jsonb_build_object('type', v_type, 'target_plan_code', v_target, 'billing_period', v_donem));

  return v_id;
end;
$$;
revoke all on function public.create_subscription_request(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_subscription_request(uuid, text, text, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_change_plan — gövde 20260901130000_g43_aal2_kapisi.sql:86-144 BİREBİR
--    (G43 K2 aal2 bloğu AYNEN) + beşinci parametre `p_billing_period`: dönem
--    verilmezse önceki açık satırın dönemi devralınır (deneme hariç), hedef
--    deneme ise dönem yoktur. admin_bulk_change_plan (değişmez) konumsal dört
--    argümanla çağırır ve bu devralmayı kullanır. Eski dört parametreli imza DÜŞER.
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_change_plan(uuid, text, timestamptz, text);

create function public.admin_change_plan(
  p_organization_id uuid,
  p_plan_code text,
  p_period_end timestamptz,
  p_note text,
  p_billing_period text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_donem text := nullif(btrim(coalesce(p_billing_period, '')), '');
  v_eski_plan text;
  v_eski_donem text;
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

  -- G103 — fatura dönemi: liste dışı reddedilir; deneme hedefine dönem verilemez.
  if v_donem is not null and v_donem <> all (array['monthly','yearly']) then
    raise exception 'gecersiz_girdi';
  end if;
  if p_plan_code = 'trial' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = v_org) then
    raise exception 'bulunamadi';
  end if;

  if not exists (select 1 from plans where code = p_plan_code and is_active) then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.plan_code, sub.billing_period into v_eski_plan, v_eski_donem
  from subscriptions sub
  where sub.organization_id = v_org and sub.status in ('trialing','active','past_due')
  limit 1;

  -- dönem verilmediyse önceki açık satırdan devralınır (deneme hariç);
  -- hedef denemeyse dönem yoktur
  if p_plan_code = 'trial' then
    v_donem := null;
  elsif v_donem is null and v_eski_plan is not null and v_eski_plan <> 'trial' then
    v_donem := v_eski_donem;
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
    insert into subscriptions (organization_id, plan_code, status, current_period_end, note, billing_period)
    values (v_org, p_plan_code, 'active', p_period_end, p_note, v_donem);
  exception
    when unique_violation then
      raise exception 'cakisma';
  end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.plan_changed', 'organization', v_org,
          jsonb_build_object('plan_code', p_plan_code, 'period_end', p_period_end, 'billing_period', v_donem));
end;
$$;
revoke all on function public.admin_change_plan(uuid, text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.admin_change_plan(uuid, text, timestamptz, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_extend_subscription — gövde 20260901130000_g43_aal2_kapisi.sql:32-80
--    BİREBİR (G43 K2 aal2 bloğu AYNEN) + dördüncü parametre `p_billing_period`:
--    verilmezse mevcut dönem korunur, verilirse güncellenir; deneme satırına
--    dönem verilemez. admin_bulk_extend_subscription (değişmez) üç konumsal
--    argümanla çağırır, dönem korunur. Eski üç parametreli imza DÜŞER.
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_extend_subscription(uuid, timestamptz, text);

create function public.admin_extend_subscription(
  p_organization_id uuid,
  p_new_period_end timestamptz,
  p_note text,
  p_billing_period text default null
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
  v_donem text := nullif(btrim(coalesce(p_billing_period, '')), '');
  v_plan text;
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

  -- G103 — fatura dönemi: liste dışı reddedilir.
  if v_donem is not null and v_donem <> all (array['monthly','yearly']) then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.id, sub.current_period_end, sub.plan_code into v_sub_id, v_old_period_end, v_plan
  from subscriptions sub
  where sub.organization_id = v_org
    and sub.status in ('trialing','active','past_due')
  limit 1;

  if v_sub_id is null then
    raise exception 'bulunamadi';
  end if;

  -- G103 — deneme aboneliği dönem taşımaz.
  if v_donem is not null and v_plan = 'trial' then
    raise exception 'gecersiz_girdi';
  end if;

  update subscriptions
  set current_period_end = p_new_period_end,
      note = coalesce(p_note, note),
      billing_period = coalesce(v_donem, billing_period)
  where id = v_sub_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription.extended', 'subscription', v_sub_id,
          jsonb_build_object('old_period_end', v_old_period_end, 'new_period_end', p_new_period_end, 'note', p_note,
                             'billing_period', v_donem));
end;
$$;
revoke all on function public.admin_extend_subscription(uuid, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.admin_extend_subscription(uuid, timestamptz, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. admin_update_plan — altı konumsal parametre → tek `p jsonb`. Taban:
--    20260914110000_g60b_plan_ai_limit_siralama.sql:30-95; gövde YENİDEN
--    YAZILDI (kapı sırası ve denetim satırı korunur): `name` isteğe bağlı,
--    diğer dokuz anahtarın hepsi her çağrıda bulunmalı; eksik ya da bilinmeyen
--    üst düzey anahtar gecersiz_girdi. Gövdede TEK `not in` literal listesi
--    bulunur (parite bekçisi: platform-sabit-sql-paritesi.test.ts).
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_update_plan(text, numeric, int, int, jsonb, int);

create function public.admin_update_plan(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_name text;
  v_price numeric;
  v_price_yearly numeric;
  v_max_children int;
  v_max_staff int;
  v_features jsonb;
  v_ai_limit int;
  v_sort int;
  v_key text;
  v_val jsonb;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  -- bilinmeyen üst düzey anahtar reddedilir (bu denetim BİLEREK `not in` ile
  -- yazılmaz: parite bekçisi gövdede tek `not in` literal listesi bekler)
  if exists (
    select 1 from jsonb_object_keys(p) as k(anahtar)
    where k.anahtar <> all (array['code','name','price_monthly','price_yearly','max_children',
                                  'max_staff','features','ai_daily_limit','sort_order','price_on_request'])
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- name dışındaki anahtarların hepsi her çağrıda bulunmalı (değer null olabilir)
  if not (p ?& array['code','price_monthly','price_yearly','max_children','max_staff',
                     'features','ai_daily_limit','sort_order','price_on_request']) then
    raise exception 'gecersiz_girdi';
  end if;

  v_code := nullif(btrim(coalesce(p->>'code', '')), '');
  v_features := p->'features';
  begin
    v_price := nullif(p->>'price_monthly', '')::numeric;
    v_price_yearly := nullif(p->>'price_yearly', '')::numeric;
    v_max_children := nullif(p->>'max_children', '')::int;
    v_max_staff := nullif(p->>'max_staff', '')::int;
    v_ai_limit := nullif(p->>'ai_daily_limit', '')::int;
    v_sort := nullif(p->>'sort_order', '')::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_code is null
     or v_price is null or v_price < 0 or v_price > 9999999999.99 or scale(v_price) > 2
     or (v_price_yearly is not null and (v_price_yearly < 0 or v_price_yearly > 9999999999.99 or scale(v_price_yearly) > 2))
     or (v_max_children is not null and v_max_children < 1)
     or (v_max_staff is not null and v_max_staff < 1)
     or v_features is null or jsonb_typeof(v_features) <> 'object'
     or (v_ai_limit is not null and (v_ai_limit < 0 or v_ai_limit > 10000))
     or v_sort is null or v_sort < 0 or v_sort > 10000
     or jsonb_typeof(p->'price_on_request') is distinct from 'boolean'
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p ? 'name' then
    v_name := btrim(coalesce(p->>'name', ''));
    if char_length(v_name) < 1 or char_length(v_name) > 60 then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- Kapalı katalog: packages/shared/src/features.ts → FEATURE_KEYS AYNEN.
  for v_key, v_val in select key, value from jsonb_each(v_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if not exists (select 1 from plans where code = v_code) then
    raise exception 'bulunamadi';
  end if;

  update plans
  set price_monthly = v_price,
      price_yearly = v_price_yearly,
      max_children = v_max_children,
      max_staff = v_max_staff,
      features = v_features,
      ai_daily_limit = v_ai_limit,
      sort_order = v_sort,
      price_on_request = (p->>'price_on_request')::boolean,
      name = coalesce(v_name, name)
  where code = v_code;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.catalog_updated', 'plan', null,
          jsonb_build_object('code', v_code, 'price_monthly', v_price, 'price_yearly', v_price_yearly,
                             'max_children', v_max_children, 'max_staff', v_max_staff,
                             'features', v_features, 'ai_daily_limit', v_ai_limit,
                             'sort_order', v_sort, 'price_on_request', (p->>'price_on_request')::boolean));
end;
$$;
revoke all on function public.admin_update_plan(jsonb) from public, anon, authenticated;
grant execute on function public.admin_update_plan(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_create_plan — gövde 20260920100000_g70_platform_sertlestirme_crud.sql:547-630
--    BİREBİR + üç yeni isteğe bağlı anahtar (price_yearly, sort_order,
--    price_on_request) + özellik anahtarı denetimi (K-G103-7: kapalı katalog,
--    admin_update_plan ile aynı liste; gövdede TEK `not in` literal listesi).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_create_plan(p jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_name text;
  v_price numeric;
  v_max_children int;
  v_max_staff int;
  v_features jsonb;
  v_ai_limit int;
  v_price_yearly numeric;
  v_sort int;
  v_key text;
  v_val jsonb;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Doğrulama sırası: kod deseni → ad → aylık ücret → çocuk/personel
  -- tavanları → özellikler → AI günlük limiti (hepsi tek 'gecersiz_girdi').
  v_code := lower(trim(coalesce(p->>'code', '')));
  if v_code !~ '^[a-z0-9_]{2,32}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_name := trim(coalesce(p->>'name', ''));
  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_price := nullif(p->>'price_monthly', '')::numeric;
    v_max_children := nullif(p->>'max_children', '')::int;
    v_max_staff := nullif(p->>'max_staff', '')::int;
    v_ai_limit := nullif(p->>'ai_daily_limit', '')::int;
    v_price_yearly := nullif(p->>'price_yearly', '')::numeric;
    v_sort := coalesce(nullif(p->>'sort_order', '')::int, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_price is null or v_price < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if (v_max_children is not null and v_max_children < 1)
     or (v_max_staff is not null and v_max_staff < 1) then
    raise exception 'gecersiz_girdi';
  end if;

  v_features := coalesce(p->'features', '{}'::jsonb);
  if jsonb_typeof(v_features) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  -- G103 K-G103-7 — Kapalı katalog: packages/shared/src/features.ts →
  -- FEATURE_KEYS AYNEN (admin_update_plan ile aynı liste).
  for v_key, v_val in select key, value from jsonb_each(v_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- ai_daily_limit sınırı admin_update_plan ile AYNI (0..10000 — bkz.
  -- 20260914110000_g60b_plan_ai_limit_siralama.sql:63).
  if v_ai_limit is not null and (v_ai_limit < 0 or v_ai_limit > 10000) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G103 — üç yeni isteğe bağlı anahtar: price_yearly (NULL ya da 0..9999999999.99,
  -- en çok 2 ondalık), sort_order (yoksa 0; 0..10000), price_on_request (varsa
  -- JSON boolean olmalı, yoksa false).
  if v_price_yearly is not null
     and (v_price_yearly < 0 or v_price_yearly > 9999999999.99 or scale(v_price_yearly) > 2) then
    raise exception 'gecersiz_girdi';
  end if;
  if v_sort < 0 or v_sort > 10000 then
    raise exception 'gecersiz_girdi';
  end if;
  if p ? 'price_on_request' and jsonb_typeof(p->'price_on_request') <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from plans where code = v_code) then
    raise exception 'cakisma';
  end if;

  insert into plans (code, name, price_monthly, price_yearly, max_children, max_staff, features, is_active,
                     ai_daily_limit, sort_order, price_on_request)
  values (v_code, v_name, v_price, v_price_yearly, v_max_children, v_max_staff, v_features, true,
          v_ai_limit, v_sort, coalesce((p->>'price_on_request')::boolean, false));

  -- entity_id NULL (plan.catalog_updated emsali — plans.code METİN PK, uuid değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.created', 'plan', null, jsonb_build_object('code', v_code));

  return v_code;
end;
$$;
revoke all on function public.admin_create_plan(jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_plan(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 8. admin_search_subscription_requests — gövde 20260924170000_g91_platform_mfa_zorlamasi.sql:1670-1757
--    BİREBİR (G91 E2 aal2 bloğu AYNEN) + dönüşe `billing_period` ve
--    `mevcut_bitis` (okulun açık aboneliğinin bitişi). Dönüş tipi değiştiği
--    için drop + create. Yeni çıkış kolonları plpgsql değişkeni olur: sorgudaki
--    her kolon başvurusu tablo takma adıyla nitelenir.
-- ════════════════════════════════════════════════════════════════════

drop function public.admin_search_subscription_requests(jsonb);

create function public.admin_search_subscription_requests(p jsonb)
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
  billing_period text,
  mevcut_bitis timestamptz,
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

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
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
    sr.billing_period,
    ms.mevcut_bitis,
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
  left join lateral (
    select sub.current_period_end as mevcut_bitis
    from subscriptions sub
    where sub.organization_id = sr.organization_id
      and sub.status in ('trialing','active','past_due')
    limit 1
  ) ms on true
  order by sr.created_at asc, sr.id asc
  limit 50;
end;
$$;
revoke all on function public.admin_search_subscription_requests(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_subscription_requests(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 9. admin_dashboard_stats — gövde 20260924170000_g91_platform_mfa_zorlamasi.sql:186-268
--    BİREBİR (G91 E2 aal2 bloğu AYNEN) + MRR dönemi dikkate alır (§4.3):
--    yıllık dönemde yıllık fiyat / 12, teklif usulü paketler 0 sayılır.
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

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  with guncel as (
    select o.id as organization_id, o.name as organization_name,
           s.plan_code, s.status as subscription_status, s.current_period_end, s.billing_period
    from organizations o
    left join lateral (
      select sub.plan_code, sub.status, sub.current_period_end, sub.billing_period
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
      select sum(case when pl.price_on_request then 0
                      when g.billing_period = 'yearly'
                      then coalesce(round(pl.price_yearly / 12, 2), pl.price_monthly)
                      else pl.price_monthly end)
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
revoke all on function public.admin_dashboard_stats() from public, anon, authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 10. admin_get_organization — gövde 20260924180000_g92_g91_devirleri.sql:59-140
--     BİREBİR (G91 E2 aal2 bloğu ve G92 okuma izi AYNEN) + abonelik geçmişi
--     satırlarına `billing_period`.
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

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  -- G92 (kullanıcı kararı A) — platform okuma izi: kişisel veri döndüren okuma
  -- okulun audit_log'una yazılır; diff NULL (id'ler yeter). Yetkisiz/bulunamadı
  -- yolunda BU satıra ulaşılmaz.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, auth.uid(), 'platform.org_viewed', 'organization', p_organization_id, null);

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
        'current_period_end', s.current_period_end, 'billing_period', s.billing_period,
        'created_at', s.created_at,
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
revoke all on function public.admin_get_organization(uuid) from public, anon, authenticated;
grant execute on function public.admin_get_organization(uuid) to authenticated, service_role;
