-- G83-A — T2 e-posta kuyruğu ekranı: admin_list_trial_notifications +
-- admin_retry_trial_notification + trial_notifications org-select
-- politikası + admin_audit_actions() 29→30 ('trial_email.retried'). Kaynak:
-- docs/superpowers/plans/2026-09-22-g83-eposta-kanal-bagimsiz.md §0 K2/K4/K5,
-- "Dalga A — Sonnet-A" Adım 2. Liste kapısı admin_trial_notification_summary
-- (20260922100000_g72_deneme_bitis_epostasi.sql:232-260) İLE AYNI (yalnız
-- is_platform_admin, salt-okuma — aal2 GEREKMEZ); retry ise G70/G82 admin
-- yazma RPC kalıbı (is_platform_admin + aal2 mfa_gerekli, admin_delete_plan
-- [20260923170000_g82_plan_silme.sql:25-71] İLE AYNI).
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK (ters sırada)
-- ════════════════════════════════════════════════════════════════════
--   drop function if exists public.admin_retry_trial_notification(uuid);
--   drop function if exists public.admin_list_trial_notifications(text, int);
--   drop policy if exists trial_notifications_org_select on public.trial_notifications;
--   revoke select on public.trial_notifications from authenticated;
--   -- admin_audit_actions() ÖNCEKİ gövdesini (29 anahtar, 'trial_email.retried'
--   -- OLMADAN) AYNEN geri yükle: 20260923170000_g82_plan_silme.sql:80-116

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_trial_notifications(p_durum text default null, p_limit int
--    default 200) — YENİ. Kapı: is_platform_admin (özetle AYNI, aal2 YOK).
--    p_limit 1..500 dışı → gecersiz_girdi; p_durum yalnız üç değer ya da
--    null → aksi gecersiz_girdi. Sıralama created_at desc.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_list_trial_notifications(p_durum text default null, p_limit int default 200)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  asama text,
  durum text,
  deneme_sayisi int,
  period_end timestamptz,
  claimed_at timestamptz,
  sent_at timestamptz,
  saglayici_id text,
  hata_mesaji text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  if p_durum is not null and p_durum not in ('bekliyor','gonderildi','hata') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
    select t.id, t.organization_id, o.name, t.asama, t.durum, t.deneme_sayisi,
           t.period_end, t.claimed_at, t.sent_at, t.saglayici_id, t.hata_mesaji, t.created_at
      from trial_notifications t
      join organizations o on o.id = t.organization_id
     where p_durum is null or t.durum = p_durum
     order by t.created_at desc
     limit p_limit;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_retry_trial_notification(p_id uuid) returns void — YENİ. Kapı:
--    is_platform_admin + aal2 (mfa_gerekli, admin_delete_plan İLE AYNI).
--    Yalnız durum='hata' satırı 'bekliyor'a döner (deneme_sayisi KORUNUR —
--    finalize_trial_notification'ın sayaç mantığı deneme_sayisi'ni ARTIRIR,
--    retry SIFIRLAMAZ, sonraki gerçek denemenin sayacı doğru kalsın).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_retry_trial_notification(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row trial_notifications%rowtype;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — admin_delete_plan İLE AYNI gerekçe: platform
  -- hesabında MFA kurulumu zorlamak, 'faktörsüz muaf' dalı BİLEREK YOK).
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  select * into v_row from trial_notifications where id = p_id;
  if not found then
    raise exception 'bulunamadi';
  end if;

  if v_row.durum <> 'hata' then
    raise exception 'gecersiz_girdi';
  end if;

  update trial_notifications
     set durum = 'bekliyor', hata_mesaji = null, claimed_at = null
   where id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_row.organization_id, auth.uid(), 'trial_email.retried', 'trial_notification', p_id,
          jsonb_build_object('asama', v_row.asama, 'deneme_sayisi', v_row.deneme_sayisi));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. trial_notifications org-select politikası + açık grant — okul
--    tarafının (T4, Sonnet-B) kendi deneme hatırlatmalarını PostgREST
--    üzerinden okuyabilmesi için (K4, G40 açık grant modeli). mfa_aal2_kapisi
--    restrictive politikası (20260922100000_g72_deneme_bitis_epostasi.sql
--    :68-71) AYNEN kalır — bu YENİ politika PERMISSIVE'tir, ikisi BİRLİKTE
--    değerlendirilir (restrictive AND permissive). Yazma (insert/update/
--    delete) hâlâ YALNIZ DEFINER RPC/service_role üzerinden — burada yalnız
--    SELECT açılır.
-- ════════════════════════════════════════════════════════════════════

create policy trial_notifications_org_select on public.trial_notifications
  for select
  using (public.role_can(coalesce(public.current_role(organization_id), ''), 'org.admin'));

grant select on public.trial_notifications to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_audit_actions() — create or replace, 29 → 30 anahtar
--    ('trial_email.retried' sona eklendi, admin_retry_trial_notification'ın
--    ürettiği aksiyon). Taban 20260923170000_g82_plan_silme.sql:80-116'nın
--    BİREBİR kopyası. `set search_path` YAZILMAZ, IMMUTABLE KORUNUR (91_g39
--    bekçileri).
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
    'plan.deleted',
    'trial_email.retried'
  ]::text[];
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. ACL — G40 üçlü revoke + authenticated'e grant.
-- ════════════════════════════════════════════════════════════════════

revoke all on function public.admin_list_trial_notifications(text, int) from public, anon, authenticated;
grant execute on function public.admin_list_trial_notifications(text, int) to authenticated;

revoke all on function public.admin_retry_trial_notification(uuid) from public, anon, authenticated;
grant execute on function public.admin_retry_trial_notification(uuid) to authenticated;

revoke all on function public.admin_audit_actions() from public, anon, authenticated;
grant execute on function public.admin_audit_actions() to authenticated;
