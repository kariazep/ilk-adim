-- Aşama 13 Görev 4 — platform admin: 5 SECURITY DEFINER RPC'si + `platform-admin`
-- EF'in tükettiği tek katman. Kaynak: teknik-mimari.md §5.4 (destek oturumu
-- v1.1'de — bu görev KAPSAM DIŞI bırakır), §6.4 (feature override sıfırlama
-- kararı), §7.2c (audit kataloğu), §11.1 #23 ("Sadece sen: okul listesi,
-- abonelik uzatma/paket değiştirme, askıya alma" + "is_platform_admin kontrolü
-- hem RLS'te hem Edge Function'da; ayrı rota ağacı"), Aşama 13 Görev 4 brief'i.
--
-- ÜÇ KAPI'SIZ TASARIM (brief AYNEN): "platform yönetimi kiracı aboneliğine
-- tabi değil" — bu beş RPC'nin HİÇBİRİNDE abonelik_yok/ozellik_yok kapısı YOK.
-- Tek kapı `yetkisiz`: `coalesce((select is_platform_admin from profiles where
-- id = auth.uid()), false) <> true`. request_subscription_upgrade/set_consent'in
-- AKSİNE (onlar org_id null kontrolünü rol kapısından ÖNCE yapar, çünkü
-- current_role(org) org_id'ye BAĞIMLIDIR) — buradaki yetkisiz kapısı auth.uid()
-- DIŞINDA hiçbir parametreye bağlı DEĞİLDİR, bu yüzden HER fonksiyonda
-- KOŞULSUZ İLK satırdır (ÜÇ KAPI ilkesinin "alan cast'leri kapılardan SONRA"
-- kuralıyla birebir — burada tek kapı olduğundan sıralama tartışmasız).
--
-- RLS DEĞİŞMEDİ (brief madde 2 AYNEN): platform admin'in organizations/
-- subscriptions/profiles/children/organization_members'a DOĞRUDAN client
-- SELECT'i YOK — mevcut policy'ler (20260727214711_platform.sql) `current_org_ids()`
-- ile daraltılmış kalır; is_platform_admin bu policy'lerin HİÇBİRİNDE
-- referanslanmaz. Platform admin'in TEK okuma yolu admin_list_organizations()
-- DEFINER RPC'sidir (24_platform_admin.sql'de "RLS hâlâ engelliyor" testiyle
-- kanıtlanır).
--
-- feature_overrides sıfırlanması (§6.4 AYNEN, Görev 3'ün admin_change_plan'a
-- devrettiği karar): "abonelik satırı değişirse (yeni plan = yeni satır)
-- override'lar TAŞINMAZ ve sıfırlanır" — admin_change_plan eski açık satırı
-- cancelled yapıp feature_overrides'ı table default'u '{}' olan YENİ bir satır
-- açar; eski satırın override'ı hiç KOPYALANMAZ.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_organizations() — okul + güncel abonelik özeti + kullanım
--    sayıları + son 30 günün yükseltme talebi rozeti.
--
-- "Güncel abonelik" seçimi features/subscription/api.ts'teki fetchSubscription
-- İLE AYNI semantik: durumdan BAĞIMSIZ `order by created_at desc limit 1`
-- (cancelled dahil en yeni satır) — bir okulun HİÇBİR aboneliği yoksa (kuramsal,
-- onboarding her zaman trial açar) LEFT JOIN LATERAL null bırakır, satır
-- YİNE de listede kalır (okul kaybolmaz). child_count/staff_count
-- features/subscription/api.ts'teki fetchUsage İLE AYNI filtre (status='active'
-- + deleted_at is null / status='active' + role in owner,admin,teacher).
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
      select 1 from audit_log al
      where al.organization_id = o.id
        and al.action = 'subscription.upgrade_requested'
        and al.created_at > now() - interval '30 days'
    ) as upgrade_requested
  ) ur on true
  order by o.created_at desc;
end;
$$;

revoke execute on function public.admin_list_organizations() from public;
grant execute on function public.admin_list_organizations() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_extend_subscription — mevcut AÇIK (trialing/active/past_due,
--    subscriptions'ın kısmi unique index'i bu kümede en fazla TEK satır
--    garanti eder) satırın current_period_end'ini elle uzatır. Not alanı
--    verilmezse (null) mevcut not KORUNUR (coalesce) — "3 Mart havale, 6 ay"
--    gibi kısa geçmiş notlar üst üste binmez, admin dilerse üzerine yazar.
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

revoke execute on function public.admin_extend_subscription(uuid, timestamptz, text) from public;
grant execute on function public.admin_extend_subscription(uuid, timestamptz, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_change_plan — mevcut AÇIK satırı `cancelled` yapar, YENİ bir
--    'active' satır açar (table default feature_overrides='{}' — §6.4
--    "override'lar TAŞINMAZ ve sıfırlanır" bu yüzden AYRI bir sıfırlama
--    adımı GEREKTİRMEZ, yeni satırın kendisi zaten sıfır override'la doğar).
--    Org'un HİÇ açık satırı yoksa (yeni org / churn sonrası yeniden aktivasyon)
--    UPDATE 0 satır etkiler, INSERT yine de ilk aboneliği açar — bilinçli
--    esneklik, admin_change_plan'ı "ilk abonelik ata" için de kullanılabilir kılar.
--
-- DÜZELTME TURU 1 (kontrolör kararı — I1, canlı ikiz-bağlantı deneyiyle
-- doğrulandı): READ COMMITTED altında aynı org'a eşzamanlı İKİ change_plan
-- çağrısı — TX1 açık satırı `cancelled` yapıp COMMIT etmeden önce TX2 AYNI
-- UPDATE'i çalıştırırsa (TX1'in henüz commitlenmemiş satır kilidini bekler),
-- TX1 commit olunca TX2'nin UPDATE'i de 0 satır etkiler (satır artık
-- 'cancelled') AMA TX2'nin ardından gelen koşulsuz INSERT `subscriptions`
-- üzerindeki kısmi unique index'e (organization_id) where status in
-- ('trialing','active','past_due') — 20260727214711_platform.sql) ÇARPAR:
-- TX1'in YENİ 'active' satırı hâlâ orada. generate_invoices'ın (fee_rpc.sql)
-- AYNI riski taşıyan INSERT'i `exception when unique_violation` ile sarması
-- İLE AYNI çözüm burada da uygulanır — yakalanmamış 23505 EF'e ham/lokalize-
-- edilmemiş bir Postgres hatası (500) olarak sızardı, cast-sarma ilkesinin
-- ihlaliydi. `cakisma` Global Kısıtlar'daki EF hata haritasında ZATEN
-- tanımlı bir literal (→409); admin_change_plan onu YENİ üreten İLK RPC.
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

revoke execute on function public.admin_change_plan(uuid, text, timestamptz, text) from public;
grant execute on function public.admin_change_plan(uuid, text, timestamptz, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_set_org_status — organizations.status'u active<->suspended
--    arasında geçirir (brief AYNEN: "organizations.status active|suspended" —
--    üçüncü değer 'cancelled' bu RPC'nin KAPSAMI DIŞI, kolon CHECK'i hâlâ
--    izin verir ama admin panelinden BURADAN yazılmaz). Audit aksiyonu
--    CASE/WHEN'le seçilir (audit-actions.test.ts'in tarayıcısı bu kalıbı
--    zaten destekliyor — bkz. set_member_status/member.suspended emsali).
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

  if v_org is null or p_status is null or p_status not in ('active','suspended') then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = v_org) then
    raise exception 'bulunamadi';
  end if;

  update organizations set status = p_status where id = v_org;

  v_action := case when p_status = 'suspended' then 'org.suspended' else 'org.reactivated' end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'organization', v_org, jsonb_build_object('status', p_status));
end;
$$;

revoke execute on function public.admin_set_org_status(uuid, text) from public;
grant execute on function public.admin_set_org_status(uuid, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_set_feature_override — mevcut AÇIK abonelik satırının
--    feature_overrides'ını değiştirir. p_value NULL = anahtarı KALDIRIR
--    (jsonb `-` operatörü); değilse jsonb_set ile yazar/üzerine yazar.
--    Kapalı katalog LİTERAL burada tekrarlanır (packages/shared/src/
--    features.ts FEATURE_KEYS ile birebir — TEK KAYNAK o dosyadır, SQL bu
--    listeyi elle senkron tutar; yeni özellik eklenirse İKİ yer birlikte
--    güncellenir, brief AYNEN "SQL'de literal liste, yorumda shared kaynağa
--    işaret").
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

revoke execute on function public.admin_set_feature_override(uuid, text, boolean) from public;
grant execute on function public.admin_set_feature_override(uuid, text, boolean) to authenticated, service_role;
