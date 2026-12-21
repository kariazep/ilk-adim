-- Dalga 2 (iletişim) Görev 2: mesajlaşma yazma yolları — send_message /
-- mark_thread_read / unread_summary RPC'leri + message.sent audit anahtarı.
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-2-brief.md
-- (Adım 1 AYNEN). Şema: 20260805103000_mesajlasma_sema.sql (Görev 1) —
-- message_threads/messages'a yalnız SELECT grant'i verildi, INSERT grant'ı
-- YOK; bu yüzden yazma yolu SECURITY DEFINER RPC'lerden geçmek ZORUNDA
-- (RLS'i atlamak için değil, GRANT'ı hiç almadığı için).

-- ════════════════════════════════════════════════════════════════════
-- 1. send_message — ÜÇ KAPI (rol + abonelik + girdi) + fail-closed
--    şube-atanmamış guard'ı. Rol: teacher (kendi sınıfı) | parent (kendi
--    çocuğu); owner/admin YAZAMAZ (Mesaj Merkezi salt-okunur, spec kararı).
--    Abonelik kapısı: create_kvkk_request/create_staff_invitation'daki
--    abonelik_yok bloğunun BİREBİR aynısı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.send_message(p_org uuid, p_child uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_body text := trim(p_body);
  v_class_id uuid;
  v_thread_id uuid;
  v_message_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız teacher/parent yazabilir; owner/admin dahil
  -- İKİSİ DE DEĞİLSE yetkisiz.
  if v_role not in ('teacher', 'parent') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — create_staff_invitation'daki abonelik_yok bloğunun
  -- BİREBİR aynısı (yalnız VARLIK kontrolü, sayaç yok — mesajlaşma personel/
  -- veli kotasına girmez).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_body is null or length(v_body) < 1 or length(v_body) > 2000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk silinmemiş + org'a ait (create_kvkk_request'teki
  -- org-korelasyon deseni — current_guardian_child_ids()/current_teacher_
  -- class_ids() org-agnostik olduğundan TEK BAŞINA yetmez).
  select class_id into v_class_id from children
   where id = p_child and organization_id = p_org and deleted_at is null;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma (Görev 1'deki ifadeler BİREBİR).
  if v_role = 'teacher' then
    if v_class_id is null or v_class_id not in (select public.current_teacher_class_ids()) then
      raise exception 'yetkisiz';
    end if;
  else -- parent
    if p_child not in (select public.current_guardian_child_ids()) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Guard: şube atanmamış YA DA şubede hiç öğretmen yok — fail-closed
  -- (okuyucusuz konuşma açılmaz; herhangi bir öğretmen, çağıranın kendisi
  -- değil — class_teachers'a doğrudan bakılır).
  if v_class_id is null or not exists (
    select 1 from class_teachers ct where ct.class_id = v_class_id
  ) then
    raise exception 'sube_atanmadi';
  end if;

  insert into message_threads (organization_id, child_id, class_id)
  values (p_org, p_child, v_class_id)
  on conflict (organization_id, child_id) do update set last_message_at = now()
  returning id into v_thread_id;

  insert into messages (organization_id, thread_id, sender_user_id, sender_role, body)
  values (p_org, v_thread_id, auth.uid(), v_role, v_body)
  returning id into v_message_id;

  -- Gönderenin KENDİ *_last_read_at'i = now() (kendi mesajını zaten okumuş sayılır).
  if v_role = 'teacher' then
    update message_threads set teacher_last_read_at = now() where id = v_thread_id;
  else
    update message_threads set parent_last_read_at = now() where id = v_thread_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'message.sent', 'message', v_message_id,
          jsonb_build_object('thread_id', v_thread_id, 'child_id', p_child, 'sender_role', v_role));

  return jsonb_build_object('thread_id', v_thread_id, 'message_id', v_message_id);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. mark_thread_read — çağıranın tarafındaki okundu işaretini günceller.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mark_thread_read(p_org uuid, p_thread uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread message_threads%rowtype;
begin
  select * into v_thread from message_threads
   where id = p_thread and organization_id = p_org;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_thread.class_id in (select public.current_teacher_class_ids()) then
    update message_threads set teacher_last_read_at = now() where id = p_thread;
  elsif v_thread.child_id in (select public.current_guardian_child_ids()) then
    update message_threads set parent_last_read_at = now() where id = p_thread;
  else
    raise exception 'yetkisiz';
  end if;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. unread_summary — SECURITY DEFINER AMA çağıran-rol daraltmalı; tablonun
--    RLS mantığıyla AYNI ifadeler (owner/admin/diğer → 0 satır, rozet yok).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.unread_summary(p_org uuid)
returns table(thread_id uuid, child_id uuid, okunmamis bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  if v_role = 'teacher' then
    return query
      select t.id, t.child_id,
             count(m.id) filter (
               where m.sender_role = 'parent'
                 and m.created_at > coalesce(t.teacher_last_read_at, '-infinity')
             )
        from message_threads t
        join messages m on m.thread_id = t.id
       where t.organization_id = p_org
         and t.class_id in (select public.current_teacher_class_ids())
       group by t.id, t.child_id;
  elsif v_role = 'parent' then
    return query
      select t.id, t.child_id,
             count(m.id) filter (
               where m.sender_role = 'teacher'
                 and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
             )
        from message_threads t
        join messages m on m.thread_id = t.id
       where t.organization_id = p_org
         and t.child_id in (select public.current_guardian_child_ids())
       group by t.id, t.child_id;
  end if;
  -- owner/admin/diğer: hiçbir satır dönmez (rozet yok — spec kararı).
  return;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.send_message(uuid, uuid, text) from public;
grant execute on function public.send_message(uuid, uuid, text) to authenticated, service_role;

revoke execute on function public.mark_thread_read(uuid, uuid) from public;
grant execute on function public.mark_thread_read(uuid, uuid) to authenticated, service_role;

revoke execute on function public.unread_summary(uuid) from public;
grant execute on function public.unread_summary(uuid) to authenticated, service_role;
