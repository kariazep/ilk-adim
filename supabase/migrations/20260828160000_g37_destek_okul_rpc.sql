-- G37 Task 2 (docs/plans/37-destek-modulu.md) — okul tarafı destek RPC'leri +
-- service_role-only ek satırı RPC'si + get_pending_counts 4. genişlemesi
-- (destek_yaniti). Spec §4.1 + §4.3.
--
-- Kapı sırası (ticket-id alan RPC'ler): ticket yok VEYA çağıran org'a üye değil
-- → bulunamadi (varlık sızıntısı yok); üye ama rol org.settings değil →
-- yetkisiz; durum → gecersiz_durum. Abonelik kapısı YOK (süresi bitmiş okul
-- destek açabilir — create_subscription_request emsali).
--
-- Rollback:
--   drop function if exists public.open_support_ticket(uuid, text, text, text, text);
--   drop function if exists public.reply_support_ticket(uuid, text);
--   drop function if exists public.close_support_ticket(uuid);
--   drop function if exists public.mark_support_ticket_read(uuid);
--   drop function if exists public.finalize_support_attachment_row(uuid, uuid, text, text, integer);
--   -- get_pending_counts: 20260825170000_g30_on_kayit_sayaci.sql:20-238 gövdesini
--   -- AYNEN geri yükle (destek_yaniti ekinden ÖNCEki hâli) ve ACL bloğunu tekrar bas.

-- ════════════════════════════════════════════════════════════════════
-- 1. open_support_ticket — ticket + ilk mesaj aynı transaction. Org başına en
--    fazla 20 açık (status <> 'closed') talep; organizations satırı FOR UPDATE
--    ile kilitlenir ki eşzamanlı iki açılış sınırı aşamasın.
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

-- ════════════════════════════════════════════════════════════════════
-- 2. reply_support_ticket — kapalıysa gecersiz_durum; status → open (platform
--    yeniden bakmalı), last_message_at + school_last_read_at = now().
-- ════════════════════════════════════════════════════════════════════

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

-- ════════════════════════════════════════════════════════════════════
-- 3. close_support_ticket — closed_* üçlüsü, closed_by_side='school'.
-- ════════════════════════════════════════════════════════════════════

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

-- ════════════════════════════════════════════════════════════════════
-- 4. mark_support_ticket_read — okul okuma damgası; audit YOK.
-- ════════════════════════════════════════════════════════════════════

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

  update support_tickets t set school_last_read_at = now() where t.id = p_ticket_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. finalize_support_attachment_row — YALNIZ service_role (manage-support EF
--    `finalize`). Kapı sorumluluğu EF'te (rol/açık/eksiz/magic-byte/boyut);
--    bu RPC yalnız ZATEN yetkilendirilmiş yazmayı atomikleştirir ve tutarlılık
--    kapılarını (kapalı/ikinci ek/yol şeması) TEKRAR uygular. p_actor = EF'in
--    JWT'den doğruladığı kullanıcı (finalize_bulletin_photo_row emsali).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.finalize_support_attachment_row(
  p_actor uuid,
  p_ticket_id uuid,
  p_path text,
  p_content_type text,
  p_size integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_path text;
begin
  if p_actor is null or p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_content_type is null or p_content_type not in ('image/png','image/jpeg') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_size is null or p_size < 1 or p_size > 2097152 then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.status, t.attachment_path into v_org, v_status, v_path
  from support_tickets t where t.id = p_ticket_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' or v_path is not null then
    raise exception 'gecersiz_durum';
  end if;
  -- Yol şeması {organization_id}/{ticket_id}.{png|jpg} — EF ile aynı sözleşme.
  if p_path is null or p_path not in (v_org::text || '/' || p_ticket_id::text || '.png',
                                      v_org::text || '/' || p_ticket_id::text || '.jpg') then
    raise exception 'gecersiz_girdi';
  end if;

  update support_tickets t
  set attachment_path = p_path, attachment_content_type = p_content_type, attachment_size = p_size
  where t.id = p_ticket_id;

  -- Diff dosya YOLU TAŞIMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, p_actor, 'support_ticket.attachment_uploaded', 'support_ticket', p_ticket_id,
          jsonb_build_object('content_type', p_content_type, 'size', p_size));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler — üçlü revoke. Okul RPC'leri yalnız authenticated (hiçbir EF
-- çağırmaz); finalize_support_attachment_row YALNIZ service_role.
-- ════════════════════════════════════════════════════════════════════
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

revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from public;
revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from anon;
revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from authenticated;
grant  execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_pending_counts — 4. genişleme (G30 5/A→B→C zinciri): owner/admin
--    dalına destek_yaniti. İmza DEĞİŞMEZ. TABAN gövde
--    20260825170000_g30_on_kayit_sayaci.sql:20-231 BİREBİR kopyalanır; yalnız
--    aşağıdaki ÜÇ ekleme yapılır (teacher/accounting/parent dalları DEĞİŞMEZ):
--      (a) declare bloğuna `v_destek_yaniti int;`
--      (b) owner/admin dalında v_on_kayit hesabından SONRA:
--            select count(*) into v_destek_yaniti
--            from support_tickets t
--            where t.organization_id = p_org and t.status = 'answered'
--              and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');
--      (c) owner/admin dalının jsonb_build_object'ine `'destek_yaniti', v_destek_yaniti`
--          ('on_kayit' anahtarından SONRA).
--    p_location süzgeci UYGULANMAZ (support_tickets'ta location_id yok — on_kayit
--    ile aynı ilke). ACL bloğu (satır 233-238) BİREBİR tekrar basılır.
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

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'on_kayit', v_on_kayit, 'destek_yaniti', v_destek_yaniti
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
