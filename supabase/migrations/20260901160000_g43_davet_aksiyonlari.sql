-- G43 Paket 3 Görev 4 — davet aksiyonları DB + audit anahtar zinciri.
-- Kaynak: task-4-brief.md, docs/superpowers/plans/2026-09-01-g43-paket3-oturum-kasasi.md
-- 'Kilit tasarım kararları' KK7 (davet aksiyonları — MFA kapılı + link gösterilmez,
-- kullanıcı kararı 2026-09-01), KK8 (şifre sıfırlama izi), KK9 (audit zinciri).
--
-- (1) admin_list_org_invitations(p_org uuid) — YENİ okuma RPC'si, aal2 KAPISIZ.
--     Kapı: bayrak → p_org null (gecersiz_girdi) → org yok (bulunamadi). YALNIZ
--     personel-rollü (owner/admin/teacher/accounting) + accepted_at null davetler
--     döner (veli davetleri DÖNMEZ — KVKK/Ö5 doğrulaması); token KOLONU YOK.
-- (2) admin_resend_invitation(p_invitation_id uuid) — YENİ yazma RPC'si, STRICT
--     aal2 KAPILI (20260901130000_g43_aal2_kapisi.sql:283-287 literali AYNEN —
--     ef_rol_baglami'nin 'faktörsüz muaf' dalı BİLEREK YOK). Token+expires tazeleme
--     mantığı `resend_staff_invitation`'ın SON tanımından (20260808130000_
--     merkez_rpc_uyelik.sql:166-200, grep'le teyit edildi; 20260729200000'deki
--     ESKİ tanım BAYAT) — okul-yetki kapısı (`role_can`) yerine platform kapıları
--     (bayrak+aal2). Dönüş jsonb'de TOKEN YOK (KK7 — UI link göstermez, okul kendi
--     Üyeler ekranından linki kopyalar). Audit: `invitation.platform_resent` +
--     `public.request_ip()` (admin_start_support_session emsali).
-- (3) admin_log_password_reset(p_org uuid, p_email text) — YENİ yazma RPC'si,
--     bayrak kapılı, aal2 YOK (KK8). `sendPasswordReset` panelden BAŞARILI
--     olduktan SONRA best-effort çağrılır (Task 5) — auth ucu anonim olduğundan
--     bu RPC'nin yazdığı satır TETİKLEME ANININ izidir, e-postanın fiilen
--     gönderildiğinin kanıtı DEĞİL (eylemle atomik değil). Kapı: bayrak → p_org/
--     p_email boş (gecersiz_girdi) → org yok (bulunamadi, R1/M-2 sertleştirmesi —
--     olmadan `audit_log.organization_id` FK'sinden ham 23503 dönerdi).
-- (4) admin_audit_actions() — create-or-replace, diziye SONA iki anahtar
--     (`invitation.platform_resent`, `security.password_reset_requested`) →
--     19'dan 21'e. SON tanım 20260828230000_g39_denetim_rpc.sql:49-75 (grep'le
--     teyit edildi, tek/son tanım). ⚠ Global Constraints istisnası: `set
--     search_path` YAZILMAZ ve IMMUTABLE KORUNUR (91_g39_denetim_kullanim.sql:
--     281-288'deki `provolatile='i'` + `proconfig is null` bekçileri — SET yan
--     tümcesi taşıyan bir SQL fonksiyonu planlayıcı tarafından inline edilemez,
--     inline edilmezse `audit_log_action_id_idx` kullanılamaz hâle gelirdi).
--     ACL: create-or-replace mevcut grant'ları KORUR — yeni revoke/grant satırı
--     YAZILMAZ (20260828230000:77-79 AYNEN geçerli kalır).
--
-- Not: `invitation.resent` (okul-içi, `resend_staff_invitation`'ın kendi audit
-- satırı) admin_audit_actions() İZİN LİSTESİNE GİRMEZ — okul-içi satırlar
-- platform denetimine SIZMAZ (KK9). `invitation.platform_resent` AYRI ve YENİ bir
-- anahtardır, yalnız BU RPC yazar.
--
-- Rollback (ters sırada):
--   drop function if exists public.admin_log_password_reset(uuid, text);
--   drop function if exists public.admin_resend_invitation(uuid);
--   drop function if exists public.admin_list_org_invitations(uuid);
--   -- admin_audit_actions(): 20260828230000_g39_denetim_rpc.sql:49-75 gövdesini
--   --   (aşağıdaki son iki anahtar OLMADAN, 19 anahtarlık hâliyle) AYNEN geri
--   --   yükle; ACL create-or-replace ile zaten korunur, ayrıca yazılmaz.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_org_invitations(p_org uuid) — KK7. Kapı: bayrak → p_org null
--    (gecersiz_girdi) → org yok (bulunamadi). Personel-rollü + bekleyen davetler.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_list_org_invitations(p_org uuid)
returns table (
  id uuid,
  email text,
  role text,
  created_at timestamptz,
  expires_at timestamptz,
  suresi_dolmus boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  return query
  select i.id, i.email, i.role, i.created_at, i.expires_at,
         (i.expires_at < now()) as suresi_dolmus
  from invitations i
  where i.organization_id = p_org
    and i.accepted_at is null
    and i.role in ('owner','admin','teacher','accounting')
  order by i.created_at desc;
end;
$$;

-- G40: yeni fonksiyon = "kimse erişemez" doğar, sonra dar grant.
revoke all on function public.admin_list_org_invitations(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_org_invitations(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_resend_invitation(p_invitation_id uuid) — KK7. Kapı: bayrak → aal2
--    STRICT → davet yok (bulunamadi) → kabul edilmiş/personel-dışı (gecersiz_durum).
--    Token/expires tazeleme mantığı resend_staff_invitation SON tanımından
--    (20260808130000:166-200) — dönüşte TOKEN YOK.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_resend_invitation(p_invitation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_token text;
  v_expires timestamptz;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  select * into v_inv from invitations where id = p_invitation_id;
  if not found then
    raise exception 'bulunamadi';
  end if;

  -- Yalnız PERSONEL-rollü ve KABUL EDİLMEMİŞ davetler yenilenebilir (KK7 —
  -- veli davetleri KVKK/Ö5 gerekçesiyle bu platform yolunun dışında tutulur).
  if v_inv.accepted_at is not null
     or v_inv.role not in ('owner','admin','teacher','accounting')
  then
    raise exception 'gecersiz_durum';
  end if;

  -- resend_staff_invitation SON tanımı (20260808130000:189-191) BİREBİR.
  v_token := replace(gen_random_uuid()::text, '-', '');
  v_expires := now() + interval '7 days';

  update invitations
  set token = v_token, expires_at = v_expires
  where id = p_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (v_inv.organization_id, auth.uid(), 'invitation.platform_resent', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email), public.request_ip());

  -- KK7: dönüş jsonb'de TOKEN YOK — UI link GÖSTERMEZ (okul yeni linki kendi
  -- Üyeler ekranından, `staffInviteLink` ile kopyalar).
  return jsonb_build_object('email', v_inv.email, 'expires_at', v_expires);
end;
$$;

revoke all on function public.admin_resend_invitation(uuid) from public, anon, authenticated;
grant execute on function public.admin_resend_invitation(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_log_password_reset(p_org uuid, p_email text) — KK8. Bayrak kapılı,
--    aal2 YOK (tetikleme-anı izi, eylemle atomik değil — auth ucu anon olduğundan
--    tek iz budur). Diff'te YALNIZ email.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_log_password_reset(p_org uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_org is null or p_email is null or btrim(p_email) = '' then
    raise exception 'gecersiz_girdi';
  end if;

  -- R1/M-2: org VARLIK kapısı — yoksa `audit_log.organization_id` FK'sinden ham
  -- 23503 dönerdi (UI hata haritasına düşmez). Çağıran platform paneli gerçek
  -- org id'si geçirir; kapı yine de diğer RPC'lerle (list/resend) TUTARLI olsun
  -- diye eklendi.
  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- entity_type='user' (etiketler.ts:200 'Kullanıcı hesabı') — entity_id NULL:
  -- bu RPC bir profil/auth.users satırı ARAMAZ, yalnız operatörün BU e-postaya
  -- sıfırlama TETİKLEDİĞİNİN izidir (KK8 — eylemle atomik değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'security.password_reset_requested', 'user', null,
          jsonb_build_object('email', p_email));
end;
$$;

revoke all on function public.admin_log_password_reset(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_log_password_reset(uuid, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_audit_actions() — create-or-replace, 19 → 21 anahtar (KK9). SON
--    tanım 20260828230000_g39_denetim_rpc.sql:49-75'in BİREBİR kopyası + sona
--    iki anahtar. ⚠ `set search_path` YAZILMAZ, IMMUTABLE KORUNUR (91_g39:
--    281-288 bekçileri — bkz. dosya başlığı). ACL create-or-replace ile
--    KORUNUR, ayrıca yazılmaz.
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
    'security.password_reset_requested'
  ]::text[];
$$;
