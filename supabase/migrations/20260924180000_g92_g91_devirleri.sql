-- G92 Dalga A Görev A1 — Rapor 91 §7'deki kapsam dışı bulguların üçünü kapatır:
-- (1) platform ekibinin kişisel veri döndüren 4 okuması `audit_log`'a iz
-- bırakır (kullanıcı kararı A — yalnız bu dört RPC, liste ekranları hariç);
-- (3) `search_path`'siz 6 fonksiyon pinlenir + küresel bekçi; (2)
-- `admin_log_password_reset` e-postayı hedef okulun aktif üyesine bağlar.
-- Kaynak: docs/superpowers/plans/2026-09-23-g92-g91-devirleri.md §0 + Görev A1.
--
-- KAPSAM DIŞI (bu migration'a DAHİL DEĞİL — Dalga B/C): teardown kök nedeni
-- (apps/web/e2e/global-teardown.ts), decodeJwtAal tekilleştirme (Edge
-- Functions), kurulum sihirbazı e2e'si, TS katalog/etiket paritesi.
--
-- ────────────────────────────────────────────────────────────────────
-- GERİ ALMA (bu turun etkisini geri alır — sırayla, en sona kadar):
--   alter function public.aktif_egitim_yili() reset search_path;
--   alter function public.role_can(text, text) reset search_path;
--   alter function public.egitim_yili(date) reset search_path;
--   alter function public.kura_komisyon_uyeleri_gecerli(text[]) reset search_path;
--   alter function public.audit_log_degistirilemez() reset search_path;
--   -- admin_audit_actions() için geri alma: 20260924160000_g89_uretilen_
--   -- belgeler.sql:489-535'teki gövde (36 anahtar, search_path SET'siz)
--   -- YENİDEN UYGULANIR — bu da fonksiyonun search_path pinini sıfırlar.
--   -- 4 okuma RPC'sinin ve admin_log_password_reset'in ÖNCEKİ gövdeleri
--   -- (iz bloğu/üye doğrulaması OLMADAN) 20260924170000_g91_platform_mfa_
--   -- zorlamasi.sql:397-472 (admin_get_organization), :508-565
--   -- (admin_get_support_ticket), :800-842 (admin_list_org_invitations),
--   -- :847-883 (admin_list_org_staff), :1354-1391 (admin_log_password_reset)
--   -- satırlarındaki tanımlarla YENİDEN UYGULANIR (create or replace).
--   -- `audit_log` satırları GERİ ALINMAZ (imha meşru — audit_log_
--   -- degistirilemez tetikleyicisi zaten UPDATE/DELETE'i engeller).
-- ────────────────────────────────────────────────────────────────────

-- ════════════════════════════════════════════════════════════════════
-- 1. search_path pini (5 fonksiyon) — G27 kalıbı (20260823120000_g27_
--    search_path.sql): `alter function … set search_path` YALNIZ; `create or
--    replace` YOK, gövde/ACL değişmez. Altısı da tablo/uzantı okumayan saf
--    ifadeler (gövdeler okundu; `extensions` bağımlılığı yok). Altıncı
--    fonksiyon (admin_audit_actions) §3'te `create or replace` ile yeniden
--    tanımlanacağı için `set search_path = public` DOĞRUDAN o tanıma
--    eklendi — burada ayrı bir `alter` satırı YOK (create or replace
--    proconfig'i sıfırlar; sıra karışıklığını önlemek için TEK yol seçildi).
-- ════════════════════════════════════════════════════════════════════

alter function public.aktif_egitim_yili() set search_path = public;
alter function public.role_can(text, text) set search_path = public;
alter function public.egitim_yili(date) set search_path = public;
alter function public.kura_komisyon_uyeleri_gecerli(text[]) set search_path = public;
alter function public.audit_log_degistirilemez() set search_path = public;

-- ════════════════════════════════════════════════════════════════════
-- 2. Platform okuma izi — 4 RPC `create or replace`. Gövdeler 20260924170000_
--    g91_platform_mfa_zorlamasi.sql'deki SON tanımlarla BİREBİR (imza,
--    returns, language plpgsql, security definer, search_path, bayrak
--    kapısı, G91 STRICT aal2 bloğu, gecersiz_girdi/bulunamadi sırası
--    AYNEN); tek fark: varlık kontrolünden SONRA, dönüşten ÖNCE eklenen iz
--    bloğu. `create or replace` ACL'i SIFIRLAMAZ — grant/revoke YAZILMADI.
-- ════════════════════════════════════════════════════════════════════

-- G91 20260924170000:397-472 BİREBİR + G92 okuma izi.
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
        'current_period_end', s.current_period_end, 'created_at', s.created_at,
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

-- G91 20260924170000:508-565 BİREBİR + G92 okuma izi.
create or replace function public.admin_get_support_ticket(p_ticket_id uuid)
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

  if p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
    'id', t.id,
    'organization_id', t.organization_id,
    'organization_name', o.name,
    'category', t.category,
    'priority', t.priority,
    'title', t.title,
    'status', t.status,
    'last_message_at', t.last_message_at,
    'created_at', t.created_at,
    'closed_at', t.closed_at,
    'closed_by_side', t.closed_by_side,
    'has_attachment', (t.attachment_path is not null),
    'attachment_content_type', t.attachment_content_type,
    'attachment_size', t.attachment_size,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'sender_side', m.sender_side, 'body', m.body, 'created_at', m.created_at
      ) order by m.created_at asc)
      from support_messages m where m.ticket_id = t.id
    ), '[]'::jsonb)
  )
  into v_sonuc
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where t.id = p_ticket_id;

  if v_sonuc is null then
    raise exception 'bulunamadi';
  end if;

  -- G92 (kullanıcı kararı A) — platform okuma izi: kişisel veri döndüren okuma
  -- okulun audit_log'una yazılır; diff NULL (id'ler yeter). Yetkisiz/bulunamadı
  -- yolunda BU satıra ulaşılmaz. organization_id ticket'ın kendi okulu
  -- (v_sonuc zaten select ile okundu — ek değişken/ek select GEREKMEZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values ((v_sonuc->>'organization_id')::uuid, auth.uid(), 'platform.ticket_viewed', 'support_ticket', p_ticket_id, null);

  return v_sonuc;
end;
$$;

-- G91 20260924170000:800-842 BİREBİR + G92 okuma izi.
create or replace function public.admin_list_org_invitations(p_org uuid)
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

  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = p_org) then
    raise exception 'bulunamadi';
  end if;

  -- G92 (kullanıcı kararı A) — platform okuma izi: kişisel veri döndüren okuma
  -- okulun audit_log'una yazılır; diff NULL (id'ler yeter). Yetkisiz/bulunamadı
  -- yolunda BU satıra ulaşılmaz.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'platform.invitations_viewed', 'organization', p_org, null);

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

-- G91 20260924170000:847-883 BİREBİR + G92 okuma izi.
create or replace function public.admin_list_org_staff(p_organization_id uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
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
  values (p_organization_id, auth.uid(), 'platform.staff_viewed', 'organization', p_organization_id, null);

  return query
  select m.user_id, pr.full_name, u.email::text, m.role, m.joined_at
  from organization_members m
  join profiles pr on pr.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and m.status = 'active'
    and m.role in ('owner','admin','teacher','accounting')
  order by array_position(array['owner','admin','teacher','accounting'], m.role), pr.full_name;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_log_password_reset — e-posta hedef okulun AKTİF üyesine bağlı
--    olmalı (rapor 91 §7 #2). Gövde 20260924170000_g91_platform_mfa_
--    zorlamasi.sql:1354-1391 ile BİREBİR (BU migration'ın BİREBİR kaynağı —
--    G91'de STRICT aal2 bloğu eklenmiş SON tanım) + `bulunamadi`dan SONRA,
--    insert'ten ÖNCE eklenen üye doğrulaması. Plan metnindeki (§0)
--    20260901160000_g43_davet_aksiyonlari.sql:164-197 aynı fonksiyonun G91
--    ÖNCESİ (STRICT aal2 bloğu OLMAYAN) sürümüdür — kaynak olarak
--    KULLANILMADI, yalnız iz için anılıyor. Hata kodu mevcut
--    ('gecersiz_girdi') — yeni kod YOK.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_log_password_reset(p_org uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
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

  -- G92 — e-posta hedef okulun AKTİF üyesine ait olmalı (rapor 91 §7 #2).
  if not exists (
    select 1 from organization_members m join auth.users u on u.id = m.user_id
     where m.organization_id = p_org and m.status = 'active'
       and lower(u.email) = lower(btrim(p_email))
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- entity_type='user' (etiketler.ts:200 'Kullanıcı hesabı') — entity_id NULL:
  -- bu RPC bir profil/auth.users satırı ARAMAZ, yalnız operatörün BU e-postaya
  -- sıfırlama TETİKLEDİĞİNİN izidir (KK8 — eylemle atomik değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'security.password_reset_requested', 'user', null,
          jsonb_build_object('email', p_email));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_audit_actions gövdesi: 36 → 40 anahtar. Taban 20260924160000_g89_
--    uretilen_belgeler.sql:489-535'in BİREBİR kopyası — önceki 36 anahtarın
--    sırası/yazımı AYNEN, sona G92'nin dört okuma izi eylemi eklendi.
--    `set search_path = public` bu tanıma DOĞRUDAN eklendi (§1 notu — ayrı
--    `alter` satırı YOK). `security definer` EKLENMEDİ (INVOKER kalır —
--    133 C-muaf-2 bunu bekliyor). `create or replace` ACL'i SIFIRLAMAZ —
--    mevcut hak (authenticated) KORUNUR, yeniden revoke/grant YAZILMAZ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
set search_path = public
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
    'trial_email.retried',
    'staff_member.imported',
    'parent.invited_bulk',
    'fee_adjustment.saved',
    'fee_adjustment.deleted',
    'invoice.items_updated',
    'document.generated',
    'platform.org_viewed',
    'platform.staff_viewed',
    'platform.ticket_viewed',
    'platform.invitations_viewed'
  ]::text[];
$$;
