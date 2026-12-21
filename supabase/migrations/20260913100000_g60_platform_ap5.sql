-- G60-A Dalga A — Platform Paneli AP5, SQL katmanı (D2 (a′) + D3 (a) onaylı
-- kararlar, kullanıcı onayı 2026-09-14). Kaynak: docs/superpowers/plans/
-- 2026-09-14-g60-platform-paneli-ap5.md · Dalga A.
--
-- (1) admin_start_support_session — kapatma döngüsü D2 (a′) olur: HEDEF org'un
--     SÜRESİ DOLMUŞ tüm açık satırları (admin-bağımsız) VE ÇAĞIRANIN KENDİ
--     süresi dolmuş açık satırı (org'dan BAĞIMSIZ — self-heal, 20260901150000
--     davranışının bu köşede korunması) birlikte kapanır. Kendi satırı
--     kapanırsa audit bugünkü biçimde (actor_id = auth.uid()); BAŞKA adminin
--     satırı kapanırsa cron biçiminde (actor_id null — expire_support_sessions
--     emsali 20260828210000:309-330). Gövdenin geri kalanı
--     20260901150000_g43_oturum_kasasi.sql:50-160'tan BİREBİR (imza AYNEN
--     4-param; overload YOK, `create or replace`).
-- (2) subscription_requests_durum_keyset_idx — admin_search_subscription_requests
--     (20260901180000:56-91) keyset sorgusunun (status süzgeci + created_at
--     asc, id asc sırası) destekleyici indeksi.
-- (3) D3 (a) — 6 destek RPC'sinden service_role EXECUTE geri alınır. ÖN KOŞUL
--     (Opus kanıtladı, bu görev kartının ÖN BİLGİ'sinde tekrarlanmıştır):
--     `grep -rn "admin_list_support_tickets|admin_get_support_ticket|
--     admin_reply_support_ticket|admin_close_support_ticket|
--     admin_set_support_priority|admin_mark_support_ticket_read"
--     supabase/functions` → 6 satır, HEPSİ platform-admin/index.ts içinde ve
--     HEPSİ `userClient.rpc` (serviceClient çağrısı YOK). Bugünkü ACL kaynağı:
--     admin_list_support_tickets(text, uuid) → 20260901180000:117-119
--     (authenticated, service_role); diğer 5 → 20260828170000:284-307 (hepsi
--     authenticated, service_role). `support_tickets` TABLOSUNUN service_role
--     SELECT grant'ine (20260828170000:312) DOKUNULMAZ (G37 ruling; pgTAP
--     89_g37_destek.sql:486-489 bunu assert eder).
--
-- ROLLBACK (ters sırada):
--   grant execute on function public.admin_list_support_tickets(text, uuid) to service_role;
--   grant execute on function public.admin_get_support_ticket(uuid) to service_role;
--   grant execute on function public.admin_reply_support_ticket(uuid, text) to service_role;
--   grant execute on function public.admin_close_support_ticket(uuid) to service_role;
--   grant execute on function public.admin_set_support_priority(uuid, text) to service_role;
--   grant execute on function public.admin_mark_support_ticket_read(uuid) to service_role;
--   drop index if exists public.subscription_requests_durum_keyset_idx;
--   -- admin_start_support_session: 20260901150000_g43_oturum_kasasi.sql:50-160
--   --   gövdesini (kapatma döngüsü ADMIN-BAĞIMLI hâliyle, `s.admin_id = auth.uid()`
--   --   koşuluyla) AYNEN geri yükle; ACL zaten aynı (bu migration değiştirmedi).

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_start_support_session — create or replace, imza AYNEN 4-param.
--    Kapı sırası (DEĞİŞMEDİ): platform → aal2 (STRICT) → gecersiz_girdi →
--    bulunamadi (org) → ticket-org tutarlılığı → gecersiz_durum (gerçek
--    üyelik) → cakisma (KENDİ açık oturumu) → limit_asildi (20/gün) →
--    [DEĞİŞTİ] hedef org'un süresi dolmuş TÜM açık satırları + çağıranın
--    kendi süresi dolmuş açık satırı (org'dan bağımsız) kapatılır → insert.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_start_support_session(
  p_org uuid,
  p_write_requested boolean,
  p_reason text,
  p_ticket_id uuid default null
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
  v_ticket uuid := p_ticket_id;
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

  -- KK2: ticket İSTEĞE BAĞLI; verilirse AYNI org'un talebi olmalı (durum
  -- kısıtı YOK — kapalı/yanıtlanmış talebe de bağlanılabilir).
  if v_ticket is not null and not exists (
    select 1 from support_tickets t where t.id = v_ticket and t.organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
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

  -- D2 (a′): kapatma kümesi İKİ parçadan oluşur — (i) HEDEF org'un süresi
  -- dolmuş TÜM açık satırları (admin-bağımsız; org kartının "açık oturum"
  -- bakışı tek bir adminin unuttuğu satırla süresiz kilitli KALMASIN — org
  -- başına partial unique index [support_sessions_aktif_org_uidx] zaten TEK
  -- açık satıra izin veriyor, süresi dolmuş o satır kapanmadan yenisi
  -- açılamazdı) VE (ii) ÇAĞIRANIN KENDİ süresi dolmuş açık satırı, HANGİ
  -- org'da olursa olsun (admin başına partial unique index
  -- [support_sessions_aktif_admin_idx] self-heal yolu — 20260901150000'in
  -- ADMIN-BAĞIMLI davranışının bu köşede KORUNMASI: aksi hâlde başka org'da
  -- unutulmuş kendi satırı olan admin, insert'teki `unique_violation`
  -- sarmalı yüzünden yanıltıcı bir `cakisma` alırdı). Kendi satırı kapanırsa
  -- audit BUGÜNKÜ biçimde (actor_id = auth.uid()); BAŞKA adminin satırı
  -- kapanırsa CRON biçiminde (actor_id null — expire_support_sessions
  -- emsali 20260828210000:309-330). Kapanan satır kümesi UPDATE'in
  -- RETURNING'inden gelir (niyet kümesinden DEĞİL) — cron ile yarışta çift
  -- `session_ended` yazılmaz.
  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'expired'
     where (s.organization_id = v_org or s.admin_id = auth.uid())
       and s.ended_at is null
       and s.expires_at <= now()
    returning s.id as sid, s.organization_id as org_id, s.admin_id as sadmin,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, case when r.sadmin = auth.uid() then auth.uid() else null end,
            'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'expired', 'write_enabled', coalesce(r.write_enabled, false)));
  end loop;

  v_expires := now() + interval '2 hours';

  begin
    insert into support_sessions (organization_id, admin_id, expires_at, write_requested, reason, ticket_id)
    values (v_org, auth.uid(), v_expires, v_write, v_reason, v_ticket)
    returning support_sessions.id into v_id;
  exception when unique_violation then
    raise exception 'cakisma';
  end;

  -- `reason` diff'e ASLA girmez (§3.6). `ticket_id` YALNIZ verilmişse diff'e
  -- girer (90_g38:816-822'nin ticket'sız senaryoda diff anahtar kümesini TAM
  -- {write_requested,expires_at} bekleyen mevcut assert'i korunur). ip
  -- PostgREST'ten doğal gelir.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (v_org, auth.uid(), 'support.session_started', 'support_session', v_id,
          jsonb_build_object('write_requested', v_write, 'expires_at', v_expires)
            || case when v_ticket is not null then jsonb_build_object('ticket_id', v_ticket) else '{}'::jsonb end,
          public.request_ip());

  return jsonb_build_object('id', v_id, 'expires_at', v_expires);
end;
$$;

-- ACL — bugünkü hâliyle AYNEN (20260901150000 sonu): service_role'e grant YOK.
revoke all on function public.admin_start_support_session(uuid, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_start_support_session(uuid, boolean, text, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. subscription_requests_durum_keyset_idx — talep kuyruğu keyset sorgusu
--    (admin_search_subscription_requests, 20260901180000:56-91) `status`
--    eşitliği + `created_at asc, id asc` sırasını destekler. Grant modeli
--    (G40) indeks için GEREKMEZ.
-- ════════════════════════════════════════════════════════════════════

create index if not exists subscription_requests_durum_keyset_idx
  on public.subscription_requests (status, created_at, id);

-- ════════════════════════════════════════════════════════════════════
-- 3. D3 (a) — 6 destek RPC'sinden service_role EXECUTE geri alınır (ön koşul
--    yukarıda kanıtlandı: tüm çağrılar platform-admin EF'inde userClient
--    ile yapılıyor, serviceClient çağrısı YOK). `admin_list_support_tickets`
--    ESKİ (text) imzası zaten DROP edilmiştir (20260901180000) — ona revoke
--    YAZILMAZ (42883 hatası verirdi). `support_tickets` tablosunun
--    service_role SELECT grant'i DOKUNULMAZ.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.admin_list_support_tickets(text, uuid) from service_role;
revoke execute on function public.admin_get_support_ticket(uuid) from service_role;
revoke execute on function public.admin_reply_support_ticket(uuid, text) from service_role;
revoke execute on function public.admin_close_support_ticket(uuid) from service_role;
revoke execute on function public.admin_set_support_priority(uuid, text) from service_role;
revoke execute on function public.admin_mark_support_ticket_read(uuid) from service_role;
