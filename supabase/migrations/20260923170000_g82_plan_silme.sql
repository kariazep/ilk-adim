-- G82-A — C10 Operatör Sınırları: T1 plan silme (admin_delete_plan) + denetim
-- kataloğu (admin_audit_actions 28 → 29, 'plan.deleted'). Kaynak: docs/
-- superpowers/plans/2026-09-22-g82-operator-sinirlari.md §0 K1/K6, "Dalga A —
-- Sonnet-A" Adım 1-2. Kalıp: admin_set_plan_active / admin_create_plan
-- (20260920100000_g70_platform_sertlestirme_crud.sql:547-677) — platform
-- yetkilisi + aal2 kapısı, entity_id NULL (plans.code METİN PK, uuid değil).
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK (ters sırada)
-- ════════════════════════════════════════════════════════════════════
--   drop function if exists public.admin_delete_plan(text);
--   -- admin_audit_actions() ÖNCEKİ gövdesini (28 anahtar, 'plan.deleted'
--   -- OLMADAN) AYNEN geri yükle:
--   --   20260920100000_g70_platform_sertlestirme_crud.sql:1023-1058

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_delete_plan(p_code text) — YENİ. Kapı sırası: yetkisiz →
--    mfa_gerekli → gecersiz_girdi (boş/trim kod) → bulunamadi → plan_yayinda
--    (is_active) → plan_kullanimda (subscriptions.plan_code VEYA
--    subscription_requests.target_plan_code referansı — İKİ tablo da AÇIKÇA
--    kontrol edilir, FK'ya GÜVENİLMEZ) → delete → audit 'plan.deleted' (g70
--    plan.deactivated satır şekli AYNEN, kolon adı `diff`).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_delete_plan(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_active boolean;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_code is null or btrim(p_code) = '' then
    raise exception 'gecersiz_girdi';
  end if;

  select pl.name, pl.is_active into v_name, v_active from plans pl where pl.code = p_code;
  if not found then
    raise exception 'bulunamadi';
  end if;

  if v_active then
    raise exception 'plan_yayinda';
  end if;

  -- FK'ya GÜVENİLMEZ — iki tablo da AÇIKÇA kontrol edilir (fail-closed).
  if exists (select 1 from subscriptions s where s.plan_code = p_code)
     or exists (select 1 from subscription_requests sr where sr.target_plan_code = p_code)
  then
    raise exception 'plan_kullanimda';
  end if;

  delete from plans where code = p_code;

  -- entity_id NULL (plan.deactivated emsali — plans.code METİN PK, uuid değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.deleted', 'plan', null, jsonb_build_object('code', p_code, 'name', v_name));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_audit_actions() — create or replace, 28 → 29 anahtar. Taban
--    20260920100000_g70_platform_sertlestirme_crud.sql:1023-1058'in BİREBİR
--    kopyası + sona 'plan.deleted' (SIRA BAĞLAYICI). `set search_path`
--    YAZILMAZ, IMMUTABLE KORUNUR (91_g39 bekçileri).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'plan.created',
    'plan.activated',
    'plan.deactivated',
    'org.created',
    'plan.deleted'
  ]::text[];
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. ACL — G40 üçlü revoke + authenticated'e grant. `create or replace`
--    edilen admin_audit_actions() için bu blok İDEMPOTENT olarak mevcut
--    ACL'i yeniden yazar (sonuç değişmez).
-- ════════════════════════════════════════════════════════════════════

revoke all on function public.admin_delete_plan(text) from public, anon, authenticated;
grant execute on function public.admin_delete_plan(text) to authenticated;

revoke all on function public.admin_audit_actions() from public, anon, authenticated;
grant execute on function public.admin_audit_actions() to authenticated;
