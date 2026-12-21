-- G70 Dalga A — Platform Paneli Sertleştirme + Operatör CRUD, SQL katmanı
-- (K1-K7 + admin_audit_actions). Kaynak: docs/superpowers/plans/2026-09-19-
-- g70-platform-sertlestirme-crud.md "Dalga A" + docs/superpowers/specs/
-- 2026-09-19-g70-platform-sertlestirme-crud-design.md §2 (K0-K7). Kullanıcı
-- kararları (brainstorm 2026-09-19): K1 soğuma 30 dakika okul bazında · K2
-- geçmiş oturumlar 90 gün + yetkili e-postası · K4 aktör filtresi · K6
-- kurucu bağlama YALNIZ kayıtlı kurucu (Rev. 2, 2026-09-19 — davet yolu
-- KALKTI; kayıtsız e-posta → bulunamadi; invitations'a YAZILMAZ —
-- invitations_role_check / K-G34-3 kalıcı kararı korunur) · K7 dört toplu
-- eylem.
--
-- K0 (mimari): yeni iş kuralları doğrudan DEFINER RPC (G60b
-- admin_save_platform_announcement emsali); platform-admin Edge Function'a
-- DOKUNULMAZ. Yeni tablo YOK; NOT IN (select …) YASAK, istisnasız
-- (current_org_ids() üyelik kapısı, K2, `not exists` ile yazılır).
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK (ters sırada)
-- ════════════════════════════════════════════════════════════════════
--   -- Bu migration'ın yarattığı 10 YENİ fonksiyon + 1 yeni policy:
--   drop function if exists public.admin_bulk_close_support_tickets(uuid[]);
--   drop function if exists public.admin_bulk_reject_subscription_requests(uuid[], text);
--   drop function if exists public.admin_bulk_set_org_status(uuid[], text);
--   drop function if exists public.admin_bulk_extend_subscription(uuid[], int, text);
--   drop function if exists public.admin_create_organization(jsonb);
--   drop function if exists public.admin_set_plan_active(text, boolean);
--   drop function if exists public.admin_create_plan(jsonb);
--   drop policy if exists plans_admin_select on public.plans;
--   drop function if exists public.admin_list_audit_actors();
--   drop function if exists public.list_my_support_sessions(uuid);
--   drop function if exists public.admin_get_support_cooldown(uuid);
--
--   -- `create or replace` edilen 6 nesnenin ÖNCEKİ gövdelerini AYNEN geri
--   -- yükle (ACL'leri create-or-replace ile zaten KORUNUR — bu migration'ın
--   -- sondaki ACL bloğu idempotent aynı sonucu yazdığı için ayrıca
--   -- geri alınmaz):
--   --   current_guardian_child_ids(): 20260805110000_veli_portali_rpc.sql:261-266
--   --   current_teacher_class_ids():  20260727221226_domain_core.sql:109-113
--   --   current_teacher_child_ids():  20260727221226_domain_core.sql:115-119
--   --   admin_start_support_session(uuid,boolean,text,uuid) (soğuma bloğu
--   --     OLMADAN): 20260913100000_g60_platform_ap5.sql:51-175
--   --   admin_list_audit(jsonb) (aktör filtresi OLMADAN):
--   --     20260828230000_g39_denetim_rpc.sql:106-274
--   --   admin_audit_actions() (24 anahtar, +4 OLMADAN):
--   --     20260914100000_g60b_platform_duyuru.sql:512-543

-- ════════════════════════════════════════════════════════════════════
-- 1. K3 — org-agnostik yardımcılar (create or replace, imza AYNI). Askıdaki
--    (status <> 'active') okulun veli/öğretmen yolları artık FAIL-CLOSED
--    kapanır (Paket L — teknik-mimari.md §4.3 "KAPSAM DIŞI" notunun kapanışı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_guardian_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  join children c on c.id = cg.child_id
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where g.user_id = auth.uid() and g.deleted_at is null;
$$;

create or replace function public.current_teacher_class_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select ct.class_id from class_teachers ct
  join classes k on k.id = ct.class_id
  join organizations o on o.id = k.organization_id and o.status = 'active'
  where ct.user_id = auth.uid();
$$;

create or replace function public.current_teacher_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id from children c
  join organizations o on o.id = c.organization_id and o.status = 'active'
  where c.class_id in (select ct.class_id from class_teachers ct where ct.user_id = auth.uid());
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. K1 — admin_start_support_session (create or replace, imza AYNEN
--    4-param) + admin_get_support_cooldown (YENİ). Gövde
--    20260913100000_g60_platform_ap5.sql:51-175'ten BİREBİR; TEK ek: D2 (a′)
--    kapatma döngüsünden SONRA, insert'in `cakisma` istisnasından ÖNCE
--    eklenen "G70 K1" soğuma bloğu. Başka hiçbir satır değişmedi.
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

  -- G70 K1 (düzeltme turu 2): okul bazında 30 dakikalık soğuma (admin-
  -- bağımsız). Hedef okulun son KASITLI kapanmış oturumunun ended_at değeri
  -- son 30 dakika içindeyse yeni oturum açılamaz (bkz.
  -- admin_get_support_cooldown — istemci düğmeyi bu bilgiyle kapatır). Süzgeç
  -- `s.ended_by in ('admin','school','incident')`: (a) AKTİF bir oturumu
  -- (ended_by null) DIŞLAR — aksi hâlde aynı okulda aktif oturum varken
  -- `cakisma` yerine yanlışlıkla bu istisna fırlar ve alttaki
  -- unique_violation dalı ULAŞILAMAZ olurdu; (b) az önce YUKARIDAKİ D2 (a′)
  -- döngüsünün `ended_by = 'expired'` ile kapattığı satırı da DIŞLAR — G60'ın
  -- belgelediği "operatör süresi dolmuş satırı kapatıp aynı okulda hemen
  -- yeni oturum açabilir" davranışı (20260913100000_g60_platform_ap5.sql)
  -- yalnız KASITLI kapanışlarda (admin elle bitirmiş, okul sonlandırmış ya da
  -- olay/incident nedeniyle kapatılmış) soğumaya girer; kendiliğinden
  -- süresi dolma soğuma BAŞLATMAZ.
  if exists (
    select 1 from support_sessions s
    where s.organization_id = v_org
      and s.ended_by in ('admin', 'school', 'incident')
      and s.ended_at > now() - interval '30 minutes'
  ) then
    raise exception 'sogum_suresi';
  end if;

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

-- admin_get_support_cooldown — Rev. 2 (düzeltme turu 2: K1'in soğuma
-- süzgeciyle AYNI `ended_by in ('admin','school','incident')` koşulu —
-- kendiliğinden süresi dolan ('expired') oturumlar soğuma BAŞLATMAZ, bkz. K1
-- yorumu). Soğuma bitişi admin_get_organization'a DEĞİL bu dar RPC'ye; K0
-- "EF'e dokunulmaz" gereği. Salt okuma, aal2 YOK. Okulun son KASITLI
-- kapanmış oturumu yoksa ya da bitişinden 30 dakika geçtiyse null (=
-- açılabilir). Rev. 2 — yalnız KASITLI kapanış soğuma başlatır (kullanıcı
-- kararı 2026-09-19); süresi dolan (expired) satır soğuma BAŞLATMAZ — G60 D2
-- a′ sözleşmesi ve 109_g60_platform_ap5.sql korunur.
create function public.admin_get_support_cooldown(p_organization_id uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  return (
    select nullif(greatest(max(s.ended_at) + interval '30 minutes', now()), now())
    from support_sessions s
    where s.organization_id = p_organization_id
      and s.ended_by in ('admin', 'school', 'incident')
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. K2 — list_my_support_sessions (YENİ). Kapı ÖNCE üyelik (varlık
--    oracle'ı yok — G69 log_staff_export dersi): org üyeliği yoksa ya da
--    org.settings hakkı yoksa `yetkisiz`. Son 90 gün, en fazla 50 satır,
--    açık oturum listede YOK.
-- ════════════════════════════════════════════════════════════════════

create function public.list_my_support_sessions(p_organization_id uuid)
returns table (
  id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  ended_by text,
  reason text,
  write_requested boolean,
  write_decision text,
  admin_email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Üyelik kapısı `not exists` ile yazılır (CLAUDE.md "NOT IN (select …)
  -- YASAK" kuralına istisnasız uyum) — current_org_ids() bir SET döner.
  if p_organization_id is null
     or not exists (select 1 from public.current_org_ids() c where c = p_organization_id)
     or not coalesce(public.role_can(coalesce(public.current_role(p_organization_id), ''), 'org.settings'), false)
  then
    raise exception 'yetkisiz';
  end if;

  return query
  select s.id, s.started_at, s.ended_at, s.ended_by, s.reason, s.write_requested, s.write_decision,
         u.email::text
    from support_sessions s
    join auth.users u on u.id = s.admin_id
   where s.organization_id = p_organization_id
     and s.started_at > now() - interval '90 days'
     and (s.ended_at is not null or s.expires_at <= now())
   order by s.started_at desc
   limit 50;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. K4 — admin_list_audit (create or replace, imza/dönüş AYNI) + YENİ
--    admin_list_audit_actors(). Gövde 20260828230000_g39_denetim_rpc.sql:
--    106-274'ten BİREBİR; TEK ek: `v_aktor` cast (mevcut cast-sarma
--    dörtlüsünün İÇİNDE) + her iki `kapsam_idler` dalına
--    `and (v_aktor is null or al*.actor_id = v_aktor)` süzgeci.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_audit(p jsonb)
returns table (
  id bigint,
  created_at timestamptz,
  organization_id uuid,
  okul_ad text,
  action text,
  entity_type text,
  entity_id uuid,
  aktor_email text,
  destek_oturumu_id uuid,
  ip inet,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kapsam text;
  v_org uuid;
  v_islem text;
  v_baslangic date;
  v_bitis date;
  v_imlec bigint;
  v_aktor uuid;
  v_bas_ts timestamptz;
  v_bit_ts timestamptz;
begin
  -- KAPI 1: platform bayrağı — koşulsuz ilk satır (literal AYNEN).
  -- NOT: buradaki `p` TABLO ALIAS'ıdır, fonksiyonun `p jsonb` parametresi
  -- DEĞİL. plpgsql iki parçalı `p.is_platform_admin` adını yalnız `p` bir
  -- RECORD/ROW değişkeniyse kendi değişkenine bağlar; `p` skaler jsonb
  -- olduğundan ad SQL'e olduğu gibi geçer ve FROM alias'ına çözülür.
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: kapsam — kapalı üçlü, sessiz varsayılan YOK.
  v_kapsam := p->>'kapsam';
  if v_kapsam is null or v_kapsam not in ('tumu','platform','okul') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id — cast-sarma dörtlüsü (20260822120000:66-83 AYNEN).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- 'okul' kapsamında org ZORUNLU; 'tumu'/'platform' kapsamlarında verilen org
  -- YOK SAYILIR (iki kapsamın anlamı org'dan bağımsızdır — sessizce daraltmak
  -- ekranla sözleşmeyi bozardı).
  if v_kapsam = 'okul' and v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_kapsam <> 'okul' then
    v_org := null;
  end if;

  -- KAPI 5: islem + tarihler + imleç + aktör (G70 K4 eki) — AYNI cast-sarma
  -- dörtlüsü (hepsi OPSİYONEL).
  v_islem := nullif(p->>'islem','');
  begin
    v_baslangic := nullif(p->>'baslangic','')::date;
    v_bitis     := nullif(p->>'bitis','')::date;
    v_imlec     := nullif(p->>'imlec','')::bigint;
    v_aktor     := nullif(p->>'aktor','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_baslangic is not null and v_bitis is not null and v_baslangic > v_bitis then
    raise exception 'gecersiz_girdi';
  end if;

  -- `islem` için SQL'de kapalı-liste AYNASI YAZILMAZ: değer yalnız parametreli
  -- eşitlik süzgecidir, izin listesi DIŞI bir değer boş küme döndürür (bilgi
  -- sızdırmaz). İzin listesinin kendisi admin_audit_actions()'tadır.

  -- Tarih sınırları — İstanbul günü (20260822120000:100-107 kalıbı).
  v_bas_ts := case when v_baslangic is null then null
                   else (v_baslangic::timestamp) at time zone 'Europe/Istanbul' end;
  -- bitis GÜNÜN TAMAMINI kapsar → ertesi günün başlangıcından KÜÇÜK.
  v_bit_ts := case when v_bitis is null then null
                   else ((v_bitis + 1)::timestamp) at time zone 'Europe/Istanbul' end;

  return query
  with kapsam_idler as (
    -- (a) KAPALI İZİN LİSTESİ DALI — audit_log_action_id_idx.
    select al.id
      from audit_log al
     where al.action = any(public.admin_audit_actions())
       and (v_kapsam <> 'platform' or al.organization_id is null)
       and (v_org is null or al.organization_id = v_org)
       and (v_islem is null or al.action = v_islem)
       and (v_bas_ts is null or al.created_at >= v_bas_ts)
       and (v_bit_ts is null or al.created_at <  v_bit_ts)
       and (v_imlec is null or al.id < v_imlec)
       and (v_aktor is null or al.actor_id = v_aktor)
    union
    -- (b) DESTEK OTURUMU KORELASYON DALI — platform operatörünün oturum
    --     penceresinde o okulda yaptığı HER eylem (okulun operasyonel
    --     anahtarları dahil) görünür. K6 korunur: okulun KENDİ kullanıcılarının
    --     eylemleri bu dala GİRMEZ (join admin_id üzerinden kurulur).
    --     `OR` DEĞİL `UNION`: korelasyonlu `exists … or …` biçimi semi-join'e
    --     çevrilemez ve HER İKİ indeksi de kullanılamaz kılardı.
    select al2.id
      from audit_log al2
      join support_sessions ss
        on ss.admin_id = al2.actor_id
       and ss.organization_id = al2.organization_id
     where al2.created_at between ss.started_at and coalesce(ss.ended_at, ss.expires_at)
       and (v_kapsam <> 'platform' or al2.organization_id is null)
       and (v_org is null or al2.organization_id = v_org)
       and (v_islem is null or al2.action = v_islem)
       and (v_bas_ts is null or al2.created_at >= v_bas_ts)
       and (v_bit_ts is null or al2.created_at <  v_bit_ts)
       and (v_imlec is null or al2.id < v_imlec)
       and (v_aktor is null or al2.actor_id = v_aktor)
  ),
  sayfa as (
    select al3.id, al3.created_at, al3.organization_id, al3.action,
           al3.entity_type, al3.entity_id, al3.actor_id, al3.ip
      from audit_log al3
     where al3.id in (select k.id from kapsam_idler k)
     order by al3.id desc
     limit 51                       -- 50 sayfa + 1 "daha var mı" sondası
  )
  -- `left join` — `join` DEĞİL: NULL-org (platform) satırları, silinmiş okullar
  -- ve profili olmayan aktörler inner join ile SESSİZCE YUTULURDU (kanıt kaybı).
  -- `COUNT(*)` toplamı YOK: (select count(*) from sayfa) en fazla 51 satır sayar.
  select s.id,
         s.created_at,
         s.organization_id,
         o.name,
         s.action,
         s.entity_type,
         s.entity_id,
         u.email::text,                       -- auth.users.email varchar → text ZORUNLU
         ds.oturum_id,
         -- ip YALNIZ korelasyonlu satırlarda ya da AKTÖRÜ PLATFORM OPERATÖRÜ
         -- olan satırlarda açılır. `organization_id is null` ÖLÇÜT DEĞİLDİR:
         -- audit_log.organization_id FK'si `on delete set null`, okul silinince
         -- o okulun personelinin yazdığı izin-listesi satırları org-NULL'a düşer
         -- ve eski ölçütle IP'leri platforma AÇILIRDI (§7.1 ihlali).
         case when ds.oturum_id is not null
                or exists (select 1 from profiles pr
                            where pr.id = s.actor_id and pr.is_platform_admin)
              then s.ip else null::inet end,
         (select count(*) from sayfa) > 50
    from sayfa s
    left join organizations o on o.id = s.organization_id
    left join auth.users u on u.id = s.actor_id
    -- Satır birden çok oturum penceresine düşerse EN YENİ oturum kazanır
    -- (lateral + limit 1 → satır çoğaltma YOK).
    left join lateral (
      select ss2.id as oturum_id
        from support_sessions ss2
       where ss2.admin_id = s.actor_id
         and ss2.organization_id = s.organization_id
         and s.created_at between ss2.started_at and coalesce(ss2.ended_at, ss2.expires_at)
       order by ss2.started_at desc
       limit 1
    ) ds on true
   order by s.id desc
   limit 50;
end;
$$;

-- admin_list_audit_actors — YENİ. Son 90 gün, YALNIZ platform yetkilisi
-- aktörler (okul kullanıcıları HİÇBİR KOŞULDA dönmez).
create function public.admin_list_audit_actors()
returns table (id uuid, email text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  return query
  select distinct p.id, u.email::text
    from audit_log al
    join profiles p on p.id = al.actor_id
    join auth.users u on u.id = p.id
   where p.is_platform_admin
     and al.created_at > now() - interval '90 days'
     and al.action = any(public.admin_audit_actions())
   order by u.email::text;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. K5 — plan CRUD: plans_admin_select policy (YENİ, mevcut plans_select'e
--    DOKUNULMAZ) + admin_create_plan (YENİ) + admin_set_plan_active (YENİ).
--    Doğrulama sınırları admin_update_plan (20260914100000_g60b_plan_ai_
--    limit_siralama.sql:57-75) ile AYNI; ortak kontrol KOPYALANMAZ, burada
--    yeniden yazılır (yardımcı fonksiyon yaratılmaz — plan gereği).
-- ════════════════════════════════════════════════════════════════════

create policy plans_admin_select on public.plans
  for select to authenticated using (
    coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)
  );

create function public.admin_create_plan(p jsonb)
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

  -- ai_daily_limit sınırı admin_update_plan ile AYNI (0..10000 — bkz.
  -- 20260914110000_g60b_plan_ai_limit_siralama.sql:63).
  if v_ai_limit is not null and (v_ai_limit < 0 or v_ai_limit > 10000) then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from plans where code = v_code) then
    raise exception 'cakisma';
  end if;

  insert into plans (code, name, price_monthly, max_children, max_staff, features, is_active, ai_daily_limit)
  values (v_code, v_name, v_price, v_max_children, v_max_staff, v_features, true, v_ai_limit);

  -- entity_id NULL (plan.catalog_updated emsali — plans.code METİN PK, uuid değil).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.created', 'plan', null, jsonb_build_object('code', v_code));

  return v_code;
end;
$$;

create function public.admin_set_plan_active(p_code text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eski boolean;
  v_action text;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  select is_active into v_eski from plans where code = p_code;
  if not found then
    raise exception 'bulunamadi';
  end if;

  -- `trial` paketi pasifleştirilemez (her okulun düşebileceği taban paket).
  if p_code = 'trial' and p_active = false then
    raise exception 'gecersiz_durum';
  end if;

  -- Zaten aynı durumdaysa sessiz no-op — audit YAZILMAZ.
  if v_eski = p_active then
    return;
  end if;

  update plans set is_active = p_active where code = p_code;

  if p_active then
    v_action := 'plan.activated';
  else
    v_action := 'plan.deactivated';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), v_action,
          'plan', null, jsonb_build_object('code', p_code));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. K6 — admin_create_organization (YENİ). Rev. 2 (2026-09-19, Dalga A
--    yükseltmesi — kullanıcı kararı): kurucu bağlama YALNIZ KAYITLI kullanıcı
--    yoluyla; "davet" yolu KALKTI — invitations_role_check
--    (20260827120000_g34_davet_check_daraltma.sql, kalıcı karar K-G34-3
--    "owner hiçbir akışta davet edilmez") owner davetini reddeder ve karar
--    KORUNUR. Adım sırası (tek işlem, hepsi-ya-hiç): KURUCU ÖNCE ÇÖZÜLÜR
--    (okul satırı yazılmadan) — kayıtsız e-posta → bulunamadi; zaten aktif
--    üye → zaten_uye — ANCAK BUNDAN SONRA slug → insert organizations →
--    upgrade_legal_texts_v3 → insert subscriptions → insert
--    organization_members. invitations tablosuna YAZILMAZ. Audit diff'inde
--    e-posta YOK.
-- ════════════════════════════════════════════════════════════════════

create function public.admin_create_organization(p jsonb)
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
    -- `trial`'da period_end YOK SAYILIR — sabit 14 gün (G48 onboarding kalıbı).
    v_period_end := now() + interval '14 days';
    v_status := 'trialing';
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

  perform public.upgrade_legal_texts_v3(v_org_id, auth.uid());

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, v_plan, v_status, v_period_end);

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_org_id, v_user, 'owner', 'active', auth.uid());

  -- e-posta ASLA diff'e girmez (§5 K6); 'yol' anahtarı KALKTI (Rev. 2 — tek yol).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org_id, auth.uid(), 'org.created', 'organization', v_org_id,
          jsonb_build_object('plan_code', v_plan));

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 7. K7 — dört toplu RPC (YENİ, hepsi returns int). Ortak iskelet HER
--    BİRİNDE tekrar yazılır (yardımcı fonksiyon YOK — plan gereği): kapılar
--    → gecersiz_girdi (boş/null dizi ya da parametre) → limit_asildi (>50) →
--    `select distinct unnest(p_ids)` döngüsü, satır hatası
--    '<sqlerrm>:<id>' biçiminde yeniden fırlatılır → TEK işlem, hepsi-ya-hiç
--    (herhangi bir satır hata verirse tüm çağrı geri alınır — PostgREST her
--    RPC çağrısını tek transaction'da yürütür).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_bulk_extend_subscription(
  p_ids uuid[],
  p_days int,
  p_note text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sayi int := 0;
  v_period timestamptz;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception 'gecersiz_girdi';
  end if;

  if array_length(p_ids, 1) > 50 then
    raise exception 'limit_asildi';
  end if;

  for v_id in select distinct unnest(p_ids) loop
    begin
      -- admin_extend_subscription'ın okuduğu kaynakla AYNI sorgu
      -- (20260901130000_g43_aal2_kapisi.sql:48-52).
      select sub.current_period_end into v_period
      from subscriptions sub
      where sub.organization_id = v_id
        and sub.status in ('trialing','active','past_due')
      limit 1;

      perform public.admin_extend_subscription(
        v_id, greatest(v_period, now()) + make_interval(days => p_days), p_note
      );
      v_sayi := v_sayi + 1;
    exception when others then
      raise exception '%:%', sqlerrm, v_id;
    end;
  end loop;

  return v_sayi;
end;
$$;

create function public.admin_bulk_set_org_status(
  p_ids uuid[],
  p_status text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sayi int := 0;
  v_durum text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if p_status is null or p_status not in ('active','suspended') then
    raise exception 'gecersiz_girdi';
  end if;

  if array_length(p_ids, 1) > 50 then
    raise exception 'limit_asildi';
  end if;

  for v_id in select distinct unnest(p_ids) loop
    select o.status into v_durum from organizations o where o.id = v_id;

    -- Hedef durumda olan satır ATLANIR (sayılmaz, hata verilmez — idempotent).
    if v_durum is not distinct from p_status then
      continue;
    end if;

    begin
      perform public.admin_set_org_status(v_id, p_status);
      v_sayi := v_sayi + 1;
    exception when others then
      raise exception '%:%', sqlerrm, v_id;
    end;
  end loop;

  return v_sayi;
end;
$$;

create function public.admin_bulk_reject_subscription_requests(
  p_ids uuid[],
  p_note text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sayi int := 0;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if array_length(p_ids, 1) > 50 then
    raise exception 'limit_asildi';
  end if;

  for v_id in select distinct unnest(p_ids) loop
    -- YALNIZ 'pending' satırlar uygundur; değilse (yok/zaten sonuçlanmış)
    -- doğrudan hata (begin/exception SARMALANMADAN — mesaj TEK id taşır).
    if not exists (select 1 from subscription_requests sr where sr.id = v_id and sr.status = 'pending') then
      raise exception 'gecersiz_durum:%', v_id;
    end if;

    begin
      perform public.admin_resolve_subscription_request(v_id, 'rejected', p_note);
      v_sayi := v_sayi + 1;
    exception when others then
      raise exception '%:%', sqlerrm, v_id;
    end;
  end loop;

  return v_sayi;
end;
$$;

create function public.admin_bulk_close_support_tickets(
  p_ids uuid[]
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sayi int := 0;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if array_length(p_ids, 1) > 50 then
    raise exception 'limit_asildi';
  end if;

  for v_id in select distinct unnest(p_ids) loop
    -- YALNIZ 'open' satırlar uygundur ('answered' ve 'closed' hariç).
    if not exists (select 1 from support_tickets t where t.id = v_id and t.status = 'open') then
      raise exception 'gecersiz_durum:%', v_id;
    end if;

    begin
      perform public.admin_close_support_ticket(v_id);
      v_sayi := v_sayi + 1;
    exception when others then
      raise exception '%:%', sqlerrm, v_id;
    end;
  end loop;

  return v_sayi;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 8. admin_audit_actions() — create or replace, 24 → 28 anahtar. Taban
--    20260914100000_g60b_platform_duyuru.sql:512-543'in BİREBİR kopyası +
--    sona 4 anahtar (SIRA BAĞLAYICI — TS aynası packages/shared/src/audit-
--    actions.ts PLATFORM_AUDIT_ACTIONS bu sırayla BİREBİR aynı olacak).
--    `set search_path` YAZILMAZ, IMMUTABLE KORUNUR (91_g39 bekçileri).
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
    'org.created'
  ]::text[];
$$;

-- ════════════════════════════════════════════════════════════════════
-- 9. ACL — G40 üçlü revoke + authenticated'e grant, 16 fonksiyonun TAMAMI
--    için (3 yardımcı + admin_start_support_session + admin_get_support_
--    cooldown + list_my_support_sessions + admin_list_audit +
--    admin_list_audit_actors + admin_create_plan + admin_set_plan_active +
--    admin_create_organization + 4 toplu RPC + admin_audit_actions).
--    `create or replace` edilenlerde bu blok İDEMPOTENT olarak mevcut
--    ACL'i yeniden yazar (sonuç değişmez). Sunucu tarafı ayrıcalıklı
--    anahtara (Supabase'in gizli tuttuğu tam yetkili rol) grant YOK.
-- ════════════════════════════════════════════════════════════════════

revoke all on function public.current_guardian_child_ids() from public, anon, authenticated;
grant execute on function public.current_guardian_child_ids() to authenticated;

revoke all on function public.current_teacher_class_ids() from public, anon, authenticated;
grant execute on function public.current_teacher_class_ids() to authenticated;

revoke all on function public.current_teacher_child_ids() from public, anon, authenticated;
grant execute on function public.current_teacher_child_ids() to authenticated;

revoke all on function public.admin_start_support_session(uuid, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_start_support_session(uuid, boolean, text, uuid) to authenticated;

revoke all on function public.admin_get_support_cooldown(uuid) from public, anon, authenticated;
grant execute on function public.admin_get_support_cooldown(uuid) to authenticated;

revoke all on function public.list_my_support_sessions(uuid) from public, anon, authenticated;
grant execute on function public.list_my_support_sessions(uuid) to authenticated;

revoke all on function public.admin_list_audit(jsonb) from public, anon, authenticated;
grant execute on function public.admin_list_audit(jsonb) to authenticated;

revoke all on function public.admin_list_audit_actors() from public, anon, authenticated;
grant execute on function public.admin_list_audit_actors() to authenticated;

revoke all on function public.admin_create_plan(jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_plan(jsonb) to authenticated;

revoke all on function public.admin_set_plan_active(text, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_plan_active(text, boolean) to authenticated;

revoke all on function public.admin_create_organization(jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_organization(jsonb) to authenticated;

revoke all on function public.admin_bulk_extend_subscription(uuid[], int, text) from public, anon, authenticated;
grant execute on function public.admin_bulk_extend_subscription(uuid[], int, text) to authenticated;

revoke all on function public.admin_bulk_set_org_status(uuid[], text) from public, anon, authenticated;
grant execute on function public.admin_bulk_set_org_status(uuid[], text) to authenticated;

revoke all on function public.admin_bulk_reject_subscription_requests(uuid[], text) from public, anon, authenticated;
grant execute on function public.admin_bulk_reject_subscription_requests(uuid[], text) to authenticated;

revoke all on function public.admin_bulk_close_support_tickets(uuid[]) from public, anon, authenticated;
grant execute on function public.admin_bulk_close_support_tickets(uuid[]) to authenticated;

revoke all on function public.admin_audit_actions() from public, anon, authenticated;
grant execute on function public.admin_audit_actions() to authenticated;
