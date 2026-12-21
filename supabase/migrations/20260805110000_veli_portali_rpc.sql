-- Dalga 1 (veli portalı) Görev 2: RPC'ler — veli daveti, kabul köprüsü, KVKK
-- talepleri. Kaynak: .superpowers/sdd/2026-08-05-dalga-1-veli-portali/task-2-brief.md
-- (Adım 1 iskeleti + KONTROLÖR EKİ AYNEN).

-- ════════════════════════════════════════════════════════════════════
-- 1. create_parent_invitation — token üretimi + expires + jsonb dönüş
--    biçimi 20260730150000_staff_invitation_abonelik.sql'deki
--    create_staff_invitation gövdesinden BİREBİR alındı (abonelik kapısı
--    AYNEN, max_staff sayımı OLMADAN — veli personel kotasına girmez).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_parent_invitation(p_org uuid, p_guardian_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_g guardians%rowtype;
  v_email text;
  v_token text;
  v_invitation_id uuid;
begin
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  -- Abonelik kapısı: create_staff_invitation'daki abonelik_yok bloğunun
  -- yalnız VARLIK kontrolü (max_staff sayımı YOK — veli personel kotasına
  -- girmez; düzeltme turu 1 Minor: v_max_staff hiç kullanılmayan ölü kod
  -- olduğundan çıkarıldı, orijinal "birebir kopyala" talimatının kazara
  -- yan etkisiydi).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_g from guardians
   where id = p_guardian_id and organization_id = p_org and deleted_at is null;
  if not found then raise exception 'gecersiz_girdi'; end if;
  if v_g.user_id is not null then raise exception 'zaten_bagli'; end if;

  v_email := lower(trim(coalesce(v_g.email, '')));
  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from invitations
             where organization_id = p_org and guardian_id = p_guardian_id
               and accepted_at is null and expires_at > now()) then
    raise exception 'davet_zaten_var';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into invitations (organization_id, email, role, guardian_id, token, invited_by, expires_at)
  values (p_org, v_email, 'parent', p_guardian_id, v_token, auth.uid(), now() + interval '7 days')
  returning id into v_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'guardian.invited', 'invitation', v_invitation_id,
          jsonb_build_object('email', v_email, 'guardian_id', p_guardian_id));

  return jsonb_build_object('invitation_id', v_invitation_id, 'token', v_token, 'email', v_email, 'role', 'parent');
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. accept_invitation — YENİDEN TANIMLANIR. Gövde 20260728100000_
--    invite_accept.sql'den AYNEN taşındı; tek ek: üyelik upsert'inden
--    SONRA parent-köprü bloğu (guardian_id doluysa guardians.user_id'yi
--    kabul eden hesaba bağlar — brief'teki blok AYNEN).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_user uuid := auth.uid();
  v_email text;
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  select * into v_inv from invitations where token = p_token;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;
  if v_inv.expires_at < now() then
    raise exception 'davet_suresi_dolmus';
  end if;

  select email into v_email from auth.users where id = v_user;
  if v_email is null or lower(v_email) <> lower(v_inv.email) then
    raise exception 'eposta_eslesmiyor';
  end if;

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_inv.organization_id, v_user, v_inv.role, 'active', v_inv.invited_by)
  on conflict (organization_id, user_id)
  do update set role = excluded.role, status = 'active';

  if v_inv.role = 'parent' and v_inv.guardian_id is not null then
    update guardians set user_id = v_user
     where id = v_inv.guardian_id
       and organization_id = v_inv.organization_id
       and deleted_at is null
       and (user_id is null or user_id = v_user);
    if not found then
      raise exception 'gecersiz_girdi';   -- guardian silinmiş ya da başka hesaba bağlı
    end if;
  end if;

  update invitations set accepted_at = now() where id = v_inv.id;

  return v_inv.organization_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. create_kvkk_request — guardian çağırır; kendi çocuğu için silme/
--    düzeltme talebi açar (yazma yolu yalnız RPC — kvkk_requests'e
--    doğrudan insert RLS'çe kapalı, bkz. Görev 1).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_kvkk_request(p_org uuid, p_child uuid, p_type text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
  v_request_id uuid;
begin
  select id into v_guardian_id from guardians
   where organization_id = p_org and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'yetkisiz'; end if;

  -- Org-korelasyonu (düzeltme turu 1 Important 1): current_guardian_child_ids()
  -- org-agnostik — aynı kullanıcı iki org'da guardian ise p_child TEK
  -- BAŞINA yetmez, GERÇEKTEN p_org'a ait olduğu da doğrulanmalı; aksi
  -- halde org-B üzerinden org-A'nın çocuğu için org-B'ye talep yazılabilir
  -- (org-B admin'i işler, gerçek org-A hiç görmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if p_type not in ('silme','duzeltme') then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from kvkk_requests
    where organization_id = p_org and child_id = p_child
      and request_type = p_type and status = 'bekliyor'
  ) then
    raise exception 'zaten_var';
  end if;

  insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, note)
  values (p_org, v_guardian_id, p_child, p_type, p_note)
  returning id into v_request_id;

  return v_request_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. resolve_kvkk_request — owner/admin bekleyen talebi işler/reddeder.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.resolve_kvkk_request(p_org uuid, p_request uuid, p_status text, p_resolution_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req kvkk_requests%rowtype;
begin
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  -- FOR UPDATE: satır kilidi (Aşama 11 deseni — payments_overdue/
  -- effective_features/kura_islem_rpc/borc_turu AYNI sınıf TOCTOU riski:
  -- kilit olmadan iki eşzamanlı resolve çağrısı aynı 'bekliyor' satırı
  -- görüp ikisi de status kontrolünü geçebilir; ikinci COMMIT birinciyi
  -- SESSİZCE ezer). `for update` ikinci bağlantıyı BİRİNCİ COMMIT/ROLLBACK
  -- edene dek bekletir (düzeltme turu 1 Important 2).
  select * into v_req from kvkk_requests
   where id = p_request and organization_id = p_org and status = 'bekliyor'
   for update;
  if not found then raise exception 'gecersiz_girdi'; end if;

  if p_status not in ('islendi','reddedildi') then
    raise exception 'gecersiz_girdi';
  end if;

  if coalesce(trim(p_resolution_note), '') = '' then
    raise exception 'gecersiz_girdi';
  end if;

  update kvkk_requests
     set status = p_status,
         resolution_note = p_resolution_note,
         resolved_at = now(),
         resolved_by = auth.uid()
   where id = p_request and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'kvkk_request.resolved', 'kvkk_request', p_request,
          jsonb_build_object('status', p_status, 'resolution_note', p_resolution_note,
                              'request_type', v_req.request_type, 'child_id', v_req.child_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- accept_invitation: imza (text) DEĞİŞMEDİ — create or replace mevcut
-- grant'ları SIFIRLAMAZ; 20260728100000_invite_accept.sql'deki grant
-- (anon dahil — bilinçli, dosyadaki not gereği) AYNEN yürürlükte kalır,
-- burada tekrar edilmedi.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.create_parent_invitation(uuid, uuid) from public;
grant execute on function public.create_parent_invitation(uuid, uuid) to authenticated, service_role;

revoke execute on function public.create_kvkk_request(uuid, uuid, text, text) from public;
grant execute on function public.create_kvkk_request(uuid, uuid, text, text) to authenticated, service_role;

revoke execute on function public.resolve_kvkk_request(uuid, uuid, text, text) from public;
grant execute on function public.resolve_kvkk_request(uuid, uuid, text, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- KONTROLÖR EKİ (Görev 1 incelemesi hükmü): current_guardian_child_ids()
-- sağlamlaştırması — guardians alt sorgusuna deleted_at is null eklendi.
-- Davranışı YALNIZ daraltır (fail-closed): invoices/payments/consents
-- veli-okuma politikaları bu fonksiyona yaslanıyor; bugün guardian-silme
-- yolu yok ama ileri dalga eklerse RLS hazır olsun diye. İmza (parametre
-- yok, returns setof uuid) DEĞİŞMEDİ — mevcut (varsayılan PUBLIC) EXECUTE
-- izni create or replace ile korunur, yeniden grant gerekmez.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_guardian_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  where g.user_id = auth.uid() and g.deleted_at is null;
$$;
