-- G43 Paket 3 (destek oturumu kasası) — Task 1: oturum kasası DB katmanı.
-- Kaynak: task-1-brief.md, docs/superpowers/plans/2026-09-01-g43-paket3-oturum-kasasi.md
-- 'Kilit tasarım kararları' (KK1-KK4).
--
-- (1) support_sessions.ticket_id — isteğe bağlı bağlı destek talebi (KK2).
-- (2) admin_start_support_session — DROP + 4-param CREATE (KK1): gövde
--     20260901130000_g43_aal2_kapisi.sql:260-356'dan (SON tanım, aal2 bloğu
--     DAHİL) BİREBİR + ticket ekleri. DROP ŞART: `create or replace` farklı
--     argüman SAYISIYLA yeni bir OVERLOAD yaratır, eski 3-param gövde
--     (ticket kontrolü/kolonu OLMADAN) hâlâ doğrudan 3-pozisyonel çağrıyla
--     erişilebilir kalırdı — DROP bu eski gövdeyi tamamen kaldırır, 3-named-arg
--     (apps/web startSupportSession) ve 3-pozisyonel pgTAP çağrıları (92:462)
--     varsayılan p_ticket_id=null ile TEK (yeni) fonksiyona çözülür.
-- (3) end_support_session — CREATE OR REPLACE (imza DEĞİŞMEDİ, DROP GEREKMEZ):
--     KK3 üçüncü dal — bayraklı platform admin + hedef okulun GERÇEK
--     owner/admin'i DEĞİL → `ended_by='incident'`. Kaynak 20260828210000_
--     g38_oturum_rpc.sql:156-202 (grep'le SON/tek tanım teyit edildi).
-- (4) admin_list_support_sessions(p jsonb) — YENİ okuma RPC'si (KK4): 16
--     kolonlu envanter, aal2 KAPISIZ (yalnız bayrak). admin_list_audit
--     (20260828230000:106-278) ve admin_search_organizations (20260901140000)
--     kalıbı: KAPI sırası + cast-sarma dörtlüsü + 50+1 imleçli sayfalama.
--
-- Rollback (ters sırada):
--   drop function if exists public.admin_list_support_sessions(jsonb);
--   -- end_support_session: 20260828210000_g38_oturum_rpc.sql:156-202
--   --   gövdesini (KK3 üçüncü dal OLMADAN) AYNEN geri yükle + ACL :199-202.
--   drop function if exists public.admin_start_support_session(uuid, boolean, text, uuid);
--   -- admin_start_support_session (3-param): 20260901130000_g43_aal2_kapisi.sql
--   --   :260-356 gövdesini AYNEN geri yükle + ACL 20260828210000:145-148.
--   alter table support_sessions drop column ticket_id;

-- ════════════════════════════════════════════════════════════════════
-- 1. support_sessions.ticket_id — isteğe bağlı, DURUM KISITI YOK (KK2).
-- ════════════════════════════════════════════════════════════════════

alter table support_sessions
  add column ticket_id uuid references support_tickets(id);
comment on column support_sessions.ticket_id is
  'İsteğe bağlı bağlı destek talebi. RPC seviyesinde aynı organization_id''ye ait olması zorlanır (gecersiz_girdi); talebin durumu (open/answered/closed) kısıtlanmaz.';

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_start_support_session — DROP eski (3-param) + 4-param CREATE.
--    Kapı sırası (DEĞİŞMEDİ, yalnız ticket kontrolü eklendi): platform →
--    aal2 (STRICT) → gecersiz_girdi (girdi biçimi) → bulunamadi (org) →
--    [YENİ] ticket-org tutarlılığı → gecersiz_durum (gerçek üyelik) →
--    cakisma (açık oturum) → limit_asildi (20/gün) → süresi dolmuşları
--    kapat → insert.
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.admin_start_support_session(uuid, boolean, text);

create function public.admin_start_support_session(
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
    insert into support_sessions (organization_id, admin_id, expires_at, write_requested, reason, ticket_id)
    values (v_org, auth.uid(), v_expires, v_write, v_reason, v_ticket)
    returning support_sessions.id into v_id;
  exception when unique_violation then
    raise exception 'cakisma';
  end;

  -- `reason` diff'e ASLA girmez (§3.6). `ticket_id` KK2 ile eklendi — YALNIZ
  -- verilmişse anahtar diff'e girer (90_g38:816-822'nin ticket'sız senaryoda
  -- diff anahtar kümesini TAM {write_requested,expires_at} bekleyen mevcut
  -- assert'i korunur; null anahtar eklemek o testi bozardı). ip PostgREST'ten
  -- doğal gelir.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (v_org, auth.uid(), 'support.session_started', 'support_session', v_id,
          jsonb_build_object('write_requested', v_write, 'expires_at', v_expires)
            || case when v_ticket is not null then jsonb_build_object('ticket_id', v_ticket) else '{}'::jsonb end,
          public.request_ip());

  return jsonb_build_object('id', v_id, 'expires_at', v_expires);
end;
$$;

-- G40: yeni imza = yeni fonksiyon (tek-satır kalıp).
revoke all on function public.admin_start_support_session(uuid, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_start_support_session(uuid, boolean, text, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. end_support_session — CREATE OR REPLACE (imza DEĞİŞMEDİ). Kapı sırası:
--    bulunamadi → yetki dalları (admin/school/[YENİ] incident) → gecersiz_durum.
--    KK3: ÜÇÜNCÜ dal — bayraklı platform admin (oturumun sahibi DEĞİL, hedef
--    okulun GERÇEK owner/admin'i de DEĞİL) → `ended_by='incident'`. Bugün
--    fiilen ölü dal (tek operatör var) — ikinci-operatör günü için altyapı
--    (denetim §3b/2 "satır başına Kapat" taahhüdü); pgTAP Bölüm C kanıtlar.
--    Bilinen davranış değişimi: bayraklı-VE-okul-owner'ı melez kullanıcı
--    eskiden `yetkisiz` alırdı, artık `incident` (bugün böyle kullanıcı
--    OLAMAZ — start'ın gerçek-üyelik kapısı engelliyor — kabul edilir).
--    ACL: create-or-replace mevcut grant'ları KORUR (20260828210000:199-202
--    AYNEN geçerli kalır) — yeni revoke/grant satırı GEREKMEZ.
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
  elsif coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then
    -- KK3: bayraklı platform admin, oturumun sahibi DEĞİL, hedef okulun
    -- GERÇEK owner/admin'i de DEĞİL — olay müdahalesi (ikinci operatör).
    v_ended_by := 'incident';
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

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_list_support_sessions(p jsonb) — YENİ okuma RPC'si (KK4). aal2
--    KAPISIZ (yalnız bayrak). Kapı sırası: 1) platform bayrağı 2) p null
--    3) durum — kapalı üçlü ('aktif'|'gecmis'|'tumu') 4) imleç çifti (cast-
--    sarma + ya-hiç-ya-çift). Pencere: 'aktif' → ended_at is null and
--    expires_at > now() (penceresiz); 'gecmis' → NOT aktif (kapanmış VEYA
--    süresi dolmuş ama cron'un `expire_support_sessions`'ı (20260828210000:
--    358-359, */5 dk) HENÜZ kapatmadığı satır DAHİL) ve started_at 30 gün
--    içinde (R1/I-1 düzeltmesi — kartın bağlayıcı formülü; ilk taslak yalnız
--    `ended_at is not null` kullanıyordu, süresi-dolmuş-kapanmamış satırı
--    HİÇBİR filtrede göstermiyordu); 'tumu' → aktif KOŞULU OR 30-gün
--    penceresi (KK4: "'tumu'da OR aktifler" — `aktif OR (not aktif AND 30g)`
--    absorpsiyon yasasıyla `aktif OR 30g`'a sadeleşir). salt_okuma =
--    write_decision IS DISTINCT FROM 'approved' (karar bekleyen de
--    salt-okuma — support_sessions_sema başlık yorumu). Yeni indeks YOK (KK4).
--    Güvenlik etkisi YOK: erişim kapıları ayrıca `ended_at is null and
--    expires_at > now()` ister (20260828210000:396/447/516/564/602) — süresi
--    dolmuş satır zaten hiçbir hak vermiyor, bu yalnız ENVANTER görünürlüğü.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_list_support_sessions(p jsonb)
returns table (
  id uuid, organization_id uuid, okul_ad text, admin_id uuid, admin_email text,
  admin_ad text, started_at timestamptz, expires_at timestamptz, ended_at timestamptz,
  ended_by text, write_requested boolean, write_decision text, salt_okuma boolean,
  reason text, ticket_id uuid, daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (admin_list_audit literali AYNEN).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı üçlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('aktif','gecmis','tumu') then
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

  return query
  select
    s.id,
    s.organization_id,
    o.name,
    s.admin_id,
    u.email::text,                       -- auth.users.email varchar → text ZORUNLU
    pr.full_name,
    s.started_at,
    s.expires_at,
    s.ended_at,
    s.ended_by,
    s.write_requested,
    s.write_decision,
    (s.write_decision is distinct from 'approved'),
    s.reason,
    s.ticket_id,
    (count(*) over ()) > 50              -- pencere, dış LIMIT'ten ÖNCE 51 satırlık ara kümeyi sayar
  from (
    select ss.*
    from support_sessions ss
    where (
      case v_durum
        when 'aktif' then ss.ended_at is null and ss.expires_at > now()
        when 'gecmis' then not (ss.ended_at is null and ss.expires_at > now())
                        and ss.started_at > now() - interval '30 days'
        else  -- 'tumu': aktif KOŞULU OR 30-gün penceresi (R1/I-1)
          (ss.ended_at is null and ss.expires_at > now())
          or ss.started_at > now() - interval '30 days'
      end
    )
    and (v_imlec_ts is null or (ss.started_at, ss.id) < (v_imlec_ts, v_imlec_id))
    order by ss.started_at desc, ss.id desc
    limit 51                             -- 50 sayfa + 1 "daha var mı" sondası
  ) s
  join organizations o on o.id = s.organization_id
  left join auth.users u on u.id = s.admin_id
  left join profiles pr on pr.id = s.admin_id
  order by s.started_at desc, s.id desc
  limit 50;
end;
$$;

revoke all on function public.admin_list_support_sessions(jsonb) from public, anon, authenticated;
grant execute on function public.admin_list_support_sessions(jsonb) to authenticated;
