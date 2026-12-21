-- G38 Task 4 (docs/plans/38-destek-oturumu.md) — destek oturumu RPC katmanı +
-- mevcut fonksiyon genişlemeleri + pg_cron işi. Spec §4 + §3.6.
--
-- Platform kapısı = KOŞULSUZ İLK SATIR:
--   if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true
--     then raise exception 'yetkisiz'; end if;
--
-- GERÇEK-OKUL KAPISI (enjeksiyon-bağışık): `current_role()` KULLANILMAZ —
-- enjeksiyon oturumdaki admin'e 'owner' verir; onaylayan taraf okulun GERÇEK
-- üyesi olmalı VE platform admin OLMAMALIDIR (hedef okulda gerçek üye olsa bile).
--
-- Aktif oturum koşulu her kullanım noktasında AYNI iki koşulla yazılır:
--   s.ended_at is null and s.expires_at > now()
--
-- ⚠ AUDIT YAZIM KALIBI: audit-actions.test.ts'in tarayıcısı YALNIZ
--   `insert into audit_log (kolonlar) values (…)` biçimini tanır; `insert … select`
--   (CTE) biçimini SESSİZCE ATLAR ya da bir sonraki `values` tuple'ını yanlış okur
--   (ölçülmüş davranış). Bu yüzden çoklu satır kapanışları FOR-döngüsü + satır
--   başına `insert … values (…)` ile yazılır. Aksiyon adının CASE/WHEN ile
--   seçildiği yerde önce `v_action` değişkenine atanır (admin_set_org_status
--   emsali — tarayıcı bu kalıbı çözer).
--
-- Rollback (ters sırada):
--   select cron.unschedule('expire-support-sessions');
--   drop function if exists public.expire_support_sessions();
--   drop function if exists public.admin_end_all_support_sessions();
--   drop function if exists public.decide_support_write(uuid, boolean);
--   drop function if exists public.end_support_session(uuid);
--   drop function if exists public.admin_start_support_session(uuid, boolean, text);
--   -- admin_set_org_status: 20260804130000_platform_admin_rpc.sql:263-298 gövdesini
--   --   AYNEN geri yükle (destek_oturumu_yasak kapısından ÖNCEki hâli) + ACL.
--   -- open/reply/close/mark_read_support_ticket: 20260828160000_g37_destek_okul_rpc.sql
--   --   :25-205 gövdelerini AYNEN geri yükle + ACL bloğu (:272-286).
--   -- get_pending_counts: 20260828160000_g37_destek_okul_rpc.sql:310-530 gövdesini
--   --   AYNEN geri yükle (destek_yazma_onayi ekinden ÖNCEki hâli) + ACL (:532-535).
--   -- purge_audit_log / get_retention_summary: 20260822130000_g26_erisim_log_saklama.sql
--   --   :166-268 ve :279-338 gövdelerini AYNEN geri yükle (muafiyet koşulu OLMADAN) + ACL.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_start_support_session — oturum açar.
--    Kapı sırası: platform → gecersiz_girdi → bulunamadi → hedef okulda GERÇEK
--    üyelik (gecersiz_durum) → aktif oturum (cakisma) → 20/gün KAYAN 24 saat
--    (limit_asildi) → süresi dolmuş KENDİ açık satırlarını kapat → insert.
--
--    20/gün sayımı `rate_limits`in sabit-pencere semantiğinden BİLİNÇLİ sapmadır:
--    ölçülen şey süre tavanı değil AÇILIŞ SAYISIDIR; bitmiş satırlar DAHİL sayılır.
--
--    expires_at = now() + interval '2 hours' — `clock_timestamp()` DEĞİL:
--    started_at default'u da now()'dur, CHECK sınırı (`<= started_at + 2h`) tam
--    sınırda geçer.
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

revoke execute on function public.admin_start_support_session(uuid, boolean, text) from public;
revoke execute on function public.admin_start_support_session(uuid, boolean, text) from anon;
revoke execute on function public.admin_start_support_session(uuid, boolean, text) from authenticated;
grant  execute on function public.admin_start_support_session(uuid, boolean, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. end_support_session — admin KENDİ oturumunu ('admin') ya da hedef okulun
--    GERÇEK owner/admin'i ('school') kapatır. Kapı sırası: bulunamadi → yetki
--    dalları → gecersiz_durum. `for update` satır kilidi (çift kapanış yarışı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.end_support_session(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_admin uuid;
  v_ended timestamptz;
  v_write boolean;
  v_ended_by text;
begin
  select s.organization_id, s.admin_id, s.ended_at, (s.write_decision = 'approved')
    into v_org, v_admin, v_ended, v_write
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if v_admin = auth.uid() then
    v_ended_by := 'admin';
  elsif exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then
    v_ended_by := 'school';
  else
    raise exception 'yetkisiz';
  end if;

  if v_ended is not null then
    raise exception 'gecersiz_durum';
  end if;

  update support_sessions s
     set ended_at = now(), ended_by = v_ended_by
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support.session_ended', 'support_session', p_id,
          jsonb_build_object('ended_by', v_ended_by, 'write_enabled', coalesce(v_write, false)));
end;
$$;

revoke execute on function public.end_support_session(uuid) from public;
revoke execute on function public.end_support_session(uuid) from anon;
revoke execute on function public.end_support_session(uuid) from authenticated;
grant  execute on function public.end_support_session(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. decide_support_write — YAZMA iznini YALNIZ okulun GERÇEK owner/admin'i verir.
--    Aksiyon adı v_action'a CASE/WHEN ile atanır (katalog tarayıcısı bu kalıbı
--    çözer — admin_set_org_status emsali). diff BOŞ; oturum id entity_id'dedir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.decide_support_write(p_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_requested boolean;
  v_decision text;
  v_ended timestamptz;
  v_expires timestamptz;
  v_karar text;
  v_action text;
begin
  select s.organization_id, s.write_requested, s.write_decision, s.ended_at, s.expires_at
    into v_org, v_requested, v_decision, v_ended, v_expires
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if not (exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then
    raise exception 'yetkisiz';
  end if;

  if p_approve is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Bitmiş / süresi dolmuş / yazma istenmemiş / karar zaten verilmiş.
  if v_ended is not null or v_expires <= now() or not v_requested or v_decision is not null then
    raise exception 'gecersiz_durum';
  end if;

  v_karar := case when p_approve then 'approved' else 'rejected' end;
  v_action := case when p_approve then 'support.write_approved' else 'support.write_rejected' end;

  update support_sessions s
     set write_decision = v_karar, write_decided_at = now(), write_decided_by = auth.uid()
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'support_session', p_id, '{}'::jsonb);
end;
$$;

revoke execute on function public.decide_support_write(uuid, boolean) from public;
revoke execute on function public.decide_support_write(uuid, boolean) from anon;
revoke execute on function public.decide_support_write(uuid, boolean) from authenticated;
grant  execute on function public.decide_support_write(uuid, boolean) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_end_all_support_sessions — olay müdahalesi (legal/incident.md Adım 2).
--    Tüm AKTİF oturumları 'incident' ile kapatır, kapatılan sayıyı döner.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_end_all_support_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sayi int := 0;
  r record;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'incident'
     where s.ended_at is null and s.expires_at > now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, auth.uid(), 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    v_sayi := v_sayi + 1;
  end loop;

  return v_sayi;
end;
$$;

revoke execute on function public.admin_end_all_support_sessions() from public;
revoke execute on function public.admin_end_all_support_sessions() from anon;
revoke execute on function public.admin_end_all_support_sessions() from authenticated;
grant  execute on function public.admin_end_all_support_sessions() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 5. expire_support_sessions — cron. actor_id NULL (aktör yok).
--    ⚠ AYRI satırlar. `authenticated`a ASLA verilmez — yalnız service_role/pg_cron.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.expire_support_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sayi int := 0;
  r record;
begin
  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'expired'
     where s.ended_at is null and s.expires_at <= now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'expired', 'write_enabled', coalesce(r.write_enabled, false)));
    v_sayi := v_sayi + 1;
  end loop;

  return v_sayi;
end;
$$;

revoke execute on function public.expire_support_sessions() from public;
revoke execute on function public.expire_support_sessions() from anon;
revoke execute on function public.expire_support_sessions() from authenticated;
grant  execute on function public.expire_support_sessions() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. pg_cron — `*/5 * * * *` slot'u BOŞTUR (mevcut 8 iş saat-bazlı gündeliktir;
--    ölçüm: `grep -rn "cron.schedule(" supabase/migrations/*.sql` → 8. Spec §4
--    "mevcut 7 iş" der — o sayı BAYAT, 20260825160000 ile 8 oldu; plan ölçülen
--    sayıyı taşır).
--    Idempotent unschedule bloğu: 20260822130000:347-356 kalıbı AYNEN.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'expire-support-sessions') then
    perform cron.unschedule('expire-support-sessions');
  end if;
end;
$$;

select cron.schedule('expire-support-sessions', '*/5 * * * *',
                     $$select public.expire_support_sessions()$$);

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_set_org_status — CREATE OR REPLACE. `organizations` kara listede
--    DEĞİLDİR (künye düzeltmesi tipik destek işi); `status`ü yazan TEK DEFINER
--    yol burasıdır, açık-oturum kapısı `bulunamadi`dan SONRA konur.
--    ⚠ Bu dosya ÜÇLÜ revoke KULLANMAZ (20260804130000:297-298 AYNEN tekrarlanır).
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

revoke execute on function public.admin_set_org_status(uuid, text) from public;
grant execute on function public.admin_set_org_status(uuid, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 8. G37 okul RPC'leri — CREATE OR REPLACE. Oturumdaki admin (enjekte owner)
--    okul ADINA talep açamaz/yanıtlayamaz/kapatamaz/okundu işaretleyemez:
--    support_tickets trigger İSTİSNASININ bedeli burada ödenir. Kapı
--    org-KAPSAMLIDIR (`s.organization_id = v_org`).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.open_support_ticket(
  p_organization_id uuid,
  p_category text,
  p_priority text,
  p_title text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_acik int;
  v_id uuid;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okul adına TALEP AÇAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  if p_category is null or p_category not in ('problem','request','complaint','question') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_priority is null or p_priority not in ('low','normal','high') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title is null or char_length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Org-seviyesi kilit: sınır sayımı + insert aynı kilit altında.
  perform 1 from organizations o where o.id = v_org for update;

  select count(*) into v_acik
  from support_tickets t
  where t.organization_id = v_org and t.status <> 'closed';
  if v_acik >= 20 then
    raise exception 'limit_asildi';
  end if;

  insert into support_tickets (organization_id, opened_by, category, priority, title)
  values (v_org, auth.uid(), p_category, p_priority, v_title)
  returning support_tickets.id into v_id;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, v_id, auth.uid(), 'school', v_body);

  -- Diff'e başlık/gövde YAZILMAZ (Global Kısıtlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.opened', 'support_ticket', v_id,
          jsonb_build_object('category', p_category, 'priority', p_priority));

  return v_id;
end;
$$;

create or replace function public.reply_support_ticket(
  p_ticket_id uuid,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_msg_id uuid;
begin
  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okul adına YANITLAYAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;
  if v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, p_ticket_id, auth.uid(), 'school', v_body)
  returning support_messages.id into v_msg_id;

  update support_tickets t
  set status = 'open', last_message_at = now(), school_last_read_at = now()
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.replied', 'support_message', v_msg_id,
          jsonb_build_object('ticket_id', p_ticket_id, 'sender_side', 'school'));

  return v_msg_id;
end;
$$;

create or replace function public.close_support_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
begin
  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id for update;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okul adına KAPATAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  update support_tickets t
  set status = 'closed', closed_at = now(), closed_by = auth.uid(), closed_by_side = 'school'
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.closed', 'support_ticket', p_ticket_id,
          jsonb_build_object('closed_by_side', 'school'));
end;
$$;

create or replace function public.mark_support_ticket_read(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select t.organization_id into v_org
  from support_tickets t where t.id = p_ticket_id;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okulun "okundu" imzasını ATAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  update support_tickets t set school_last_read_at = now() where t.id = p_ticket_id;
end;
$$;

-- ACL — 20260828160000:272-286 AYNEN tekrar (create or replace ACL'i korur; bu
-- blok sözleşmenin açık yazımıdır).
revoke execute on function public.open_support_ticket(uuid, text, text, text, text) from public;
revoke execute on function public.open_support_ticket(uuid, text, text, text, text) from anon;
grant execute on function public.open_support_ticket(uuid, text, text, text, text) to authenticated;

revoke execute on function public.reply_support_ticket(uuid, text) from public;
revoke execute on function public.reply_support_ticket(uuid, text) from anon;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;

revoke execute on function public.close_support_ticket(uuid) from public;
revoke execute on function public.close_support_ticket(uuid) from anon;
grant execute on function public.close_support_ticket(uuid) to authenticated;

revoke execute on function public.mark_support_ticket_read(uuid) from public;
revoke execute on function public.mark_support_ticket_read(uuid) from anon;
grant execute on function public.mark_support_ticket_read(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 9. get_pending_counts — 4. genişleme (spec §1 ve §4 tablosuyla aynı sayı;
--    G30 5/B dekont · G30 5/C on_kayit · G37 destek_yaniti · G38 destek_yazma_onayi):
--    owner/admin dalına destek_yazma_onayi
--    (8 → 9 anahtar). İmza DEĞİŞMEZ. TABAN gövde 20260828160000_g37_destek_okul_
--    rpc.sql:310-530 BİREBİR kopyalanır; yalnız ÜÇ ekleme yapılır (teacher/
--    accounting/parent dalları DEĞİŞMEZ):
--      (a) declare bloğuna `v_destek_yazma_onayi int;`
--      (b) owner/admin dalında v_destek_yaniti hesabından SONRA:
--            select count(*) into v_destek_yazma_onayi
--            from support_sessions s
--            where s.organization_id = p_org and s.write_requested
--              and s.write_decision is null and s.ended_at is null
--              and s.expires_at > now();
--      (c) owner/admin dalının jsonb_build_object'ine `'destek_yazma_onayi',
--          v_destek_yazma_onayi` ('destek_yaniti' anahtarından SONRA).
--    p_location süzgeci UYGULANMAZ (support_sessions'ta location_id yok —
--    on_kayit/destek_yaniti ile aynı ilke). ACL bloğu BİREBİR tekrar basılır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_pending_counts(p_org uuid, p_location uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_okunmamis_mesaj int;
  v_okunmamis_bulten int;
  v_bekleyen_onay int;
  v_dekont int;
  v_on_kayit int;
  v_destek_yaniti int;
  v_destek_yazma_onayi int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and p_location not in (select public.current_location_ids(p_org)) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- on_kayit — G30 Faz 5/C: bekleyen (status='yeni') ön-kayıt başvurusu
    -- sayısı. prereg_submissions'ta location_id YOK (dosya başı yorumu) →
    -- p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_on_kayit
    from prereg_submissions ps
    where ps.organization_id = p_org and ps.status = 'yeni' and ps.deleted_at is null;

    -- destek_yaniti — G37 Task 2: platform yanıtlamış (answered) ve okul henüz
    -- okumamış talep sayısı. support_tickets'ta location_id YOK → p_location
    -- bu sayacı ASLA daraltmaz (on_kayit ile aynı ilke).
    select count(*) into v_destek_yaniti
    from support_tickets t
    where t.organization_id = p_org and t.status = 'answered'
      and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');

    -- destek_yazma_onayi — G38 Task 4: bu okulda KARAR BEKLEYEN destek oturumu
    -- yazma isteği sayısı (write_requested and write_decision is null and AKTİF).
    -- support_sessions'ta location_id YOK → p_location bu sayacı daraltmaz.
    select count(*) into v_destek_yazma_onayi
    from support_sessions s
    where s.organization_id = p_org and s.write_requested
      and s.write_decision is null and s.ended_at is null
      and s.expires_at > now();

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'on_kayit', v_on_kayit, 'destek_yaniti', v_destek_yaniti,
      'destek_yazma_onayi', v_destek_yazma_onayi
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- G30 5/C: on_kayit sayacı teacher dalına EKLENMEZ (kart AYNEN —
    -- lottery.manage owner/admin dışını hiç kapsamıyor).
    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- G30 5/C: on_kayit sayacı accounting dalına EKLENMEZ (kart AYNEN).
    return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);

  elsif v_role = 'parent' then
    select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
    from (
      select count(m.id) filter (
        where m.sender_role = 'teacher'
          and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
      ) as cnt
      from message_threads t
      join messages m on m.thread_id = t.id
      where t.organization_id = p_org
        and t.child_id in (select public.current_guardian_child_ids())
      group by t.id
    ) x;

    select count(*) into v_okunmamis_bulten
    from daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
      and (p_location is null or b.location_id = p_location)
      and not exists (
        select 1 from bulletin_reads r
        where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
      );

    select count(*) into v_bekleyen_onay
    from children ch
    cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
    where ch.organization_id = p_org
      and ch.deleted_at is null
      and ch.id in (select public.current_guardian_child_ids())
      and not exists (
        select 1 from consents c
        where c.organization_id = p_org
          and c.subject_type = 'child'
          and c.subject_id = ch.id
          and c.consent_type = ct.consent_type
          and c.granted
          and c.revoked_at is null
      );

    -- G30 5/C: on_kayit sayacı parent dalına EKLENMEZ (veli kendi başvurusunu
    -- takip-kodu sorgulama yolu OLMADAN görmez — K-C3, ayrı bir konudur).
    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay
    );
  end if;

  return '{}'::jsonb;
end;
$$;

revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 10. G26 saklama muafiyeti (§3.6). purge_audit_log() ve
--     get_retention_summary()'nin islem_kaydi_imha_bekleyen alt sorgusuna AYNI
--     tek koşul girer:
--         and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
--     Destek oturumu kanıtı (legal/incident.md Adım 2 dayanağı) VE platformun
--     kendi destek yazışma kaydı okulun `islem_kaydi` politikasıyla SİLİNMEZ —
--     ikisi de PLATFORMUN kaydıdır, okulun operasyonel verisi değil.
--     ⚠ 20260822130000'in kalıcı sözleşmesi: eşik ifadesi purge ile BİREBİR aynı
--     olmalı; sapma ekranda yalan sayı üretir.
--
--     get_retention_summary: kolon kümesi DEĞİŞMEDİĞİ için `create or replace`
--     yeterlidir (drop/ACL yeniden yazımı GEREKMEZ) — yine de ACL bloğu house-style
--     gereği açıkça tekrarlanır.
--
--     ⚠ GLOBAL KISIT İSTİSNASI (kayda geçirildi): Global Kısıtlar'daki
--     "`audit-actions.test.ts` yalnız `insert into audit_log (...) values (...)`
--     kalıbını tanır — CTE/`insert … select` KULLANILMAZ" kuralı G38'in YENİ
--     yazdığı audit satırları içindir. Aşağıdaki `purge_audit_log` gövdesi G26'nın
--     MEVCUT gövdesinin BİREBİR kopyasıdır (20260822130000:279-326) ve `with silinen
--     as (delete …)` + `insert … select` kalıbını korur; ölçüm, tarayıcının bu satırı
--     `values` bulamadığı için SESSİZCE ATLADIĞINI gösteriyor (test KIRMIZI DÖNMEZ).
--     Kısıtı sağlamak için gövde YENİDEN YAZILMAZ — bire-bir kopya ilkesi (regresyon
--     riski) ağır basar. G38'in kendi yeni audit satırlarının tamamı (bölüm 1-4,
--     7-8) FOR-döngüsü + satır başına `insert … values (…)` kalıbındadır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_audit_log()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_silinen_orgs uuid[];
  v_count int;
begin
  -- Yalnız `islem_kaydi` satırı DOLU (retention_months not null) olan org'lar
  -- işlenir. Prod'da hiçbir org satırı OLMAYACAĞI için bu yol İNERTTİR
  -- (süre 🔒 hukukçu onayından sonra kullanıcı girer). NULL süre = imha KAPALI.
  --
  -- ⚠ G26 Bölüm 7 Görev 1 çaprazı: audit_log'un BEFORE UPDATE trigger'ı
  -- (audit_log_degistirilemez) bu DELETE'i ENGELLEMEZ — DELETE trigger'ı
  -- BİLEREK konulmadı: imha MEŞRU SİLMEDİR, değiştirme değildir (D1/D6).
  --
  -- Silinen satır sayımı `returning`ten türer (NİYET kümesinden DEĞİL) —
  -- "silindi" yalanı yapısal olarak imkansız (20260820110000:180-190 dersi).
  with silinen as (
    delete from audit_log al
     using retention_policies rp
     where rp.organization_id = al.organization_id
       and rp.data_category = 'islem_kaydi'
       and rp.retention_months is not null
       and al.created_at < now() - (rp.retention_months * interval '1 month')
       and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
     returning al.organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, DELETE'ten SONRA, GERÇEK silinen kümeden.
  -- diff YALNIZ SAYI + kategori taşır (PII YOK). actor_id null (cron),
  -- entity_id null. `action` katalogdan: 'data.deleted' (audit-actions.ts:52).
  -- entity_type = 'audit_log' — get_retention_summary'nin iki "son imha"
  -- kolonunu AYIRAN alan budur, DEĞİŞTİRME.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'audit_log', null,
           jsonb_build_object('kategori', 'islem_kaydi', 'silinen', s.n)
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s;
  end if;

  return v_count;
end;
$$;

-- ⚠ AYRI satırlar. `authenticated`'a ASLA verilmez — yalnız service_role/pg_cron.
revoke execute on function public.purge_audit_log() from public;
revoke execute on function public.purge_audit_log() from anon;
revoke execute on function public.purge_audit_log() from authenticated;
grant  execute on function public.purge_audit_log() to service_role;

create or replace function public.get_retention_summary(p_organization_id uuid)
returns table (
  retention_months int,
  politika_guncellendi timestamptz,
  imha_bekleyen int,
  yaklasan int,
  ayrilmis_silinmemis int,
  kuyruk_bekleyen int,
  son_imha_at timestamptz,
  islem_kaydi_ay int,
  islem_kaydi_satir int,
  islem_kaydi_imha_bekleyen int,
  islem_kaydi_son_imha_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_ay int;
  v_guncellendi timestamptz;
  v_islem_ay int;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;
  -- ÜÇ KAPI YOK — save_retention_policy İLE AYNI KVKK istisnası.

  select rp.retention_months, rp.updated_at into v_ay, v_guncellendi
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'ayrilan_cocuk';

  -- G26 Bölüm 7 Görev 4 — ikinci politika okuması, 'islem_kaydi' kategorisi.
  select rp.retention_months into v_islem_ay
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'islem_kaydi';

  return query
  select
    v_ay,
    v_guncellendi,
    -- imha_bekleyen: süresi DOLMUŞ, deleted_at is not null çocuk sayısı.
    -- Eşik `purge_departed_children()` (20260820110000:115,132-134) İLE BİREBİR
    -- AYNI ifade. `retention_months is null` İSE (imha KAPALI) 0 döner.
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') <= v_bugun
    ) end,
    -- yaklasan: deleted_at is not null AMA süresi HENÜZ dolmamış.
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') > v_bugun
    ) end,
    -- ayrilmis_silinmemis: status='left' VE deleted_at is null (bilgi).
    (select count(*)::int from children ch
      where ch.organization_id = v_org and ch.status = 'left' and ch.deleted_at is null),
    -- kuyruk_bekleyen: purge_queue processed_at is null satır sayısı.
    (select count(*)::int from purge_queue pq
      where pq.organization_id = v_org and pq.processed_at is null),
    -- son_imha_at: son ÇOCUK imhası (entity_type='children' DARALTMASI ZORUNLU).
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'children'
      order by al.created_at desc limit 1),
    v_islem_ay,
    -- islem_kaydi_satir: org'un TOPLAM audit_log satır sayısı (bilgi).
    (select count(*)::int from audit_log al where al.organization_id = v_org),
    -- islem_kaydi_imha_bekleyen: eşiği GEÇMİŞ satır sayısı. Eşik ifadesi
    -- `purge_audit_log()` İLE BİREBİR AYNI olmalı — G38 Task 4'ün
    -- 'support'/'support_ticket' MUAFİYETİ de bu yüzden buraya AYNEN girer.
    -- NULL süre → 0 ("bekleyen" kavramı yoktur).
    case when v_islem_ay is null then 0 else (
      select count(*)::int from audit_log al
       where al.organization_id = v_org
         and al.created_at < now() - (v_islem_ay * interval '1 month')
         and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
    ) end,
    -- islem_kaydi_son_imha_at: son AUDIT imhası (entity_type='audit_log').
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'audit_log'
      order by al.created_at desc limit 1);
end;
$$;

revoke execute on function public.get_retention_summary(uuid) from public;
revoke execute on function public.get_retention_summary(uuid) from anon;
revoke execute on function public.get_retention_summary(uuid) from authenticated;
grant  execute on function public.get_retention_summary(uuid) to authenticated;
