-- G03 Faz 1 Görev 4 — RPC merkezileştirme A (davranış-koruyucu; spec §2):
-- üyelik/davet, çocuk, özellik(fatura), rıza, veli-portal, takvim RPC'lerinin
-- literal rol-listesi ('owner','admin' vb.) kapıları public.role_can()
-- çağrısına taşınır. Fonksiyon gövdeleri kaynaktan AYNEN kopyalandı — YALNIZ
-- kapı satırı (R2 kalıbı) değişti. İmzalar DEĞİŞMEDİ; `create or replace`
-- mevcut grant'ları SIFIRLAMAZ, bu yüzden grant/revoke blokları burada
-- TEKRARLANMADI (veli_portali_rpc.sql'deki accept_invitation emsaliyle AYNI
-- gerekçe).
--
-- GERİ ALMA: her fonksiyon için önceki tanım aşağıdaki kaynak dosya/satırdaki
-- gövdedir — oradan `create or replace function` ile AYNEN geri yüklenir:
--   create_staff_invitation   ← 20260730150000_staff_invitation_abonelik.sql:13-89 (SON tanım; :26 kapı)
--   cancel_staff_invitation   ← 20260729200000_staff_classes.sql:139-167 (:153 kapı)
--   resend_staff_invitation   ← 20260729200000_staff_classes.sql:170-204 (:185 kapı)
--   change_member_role        ← 20260729200000_staff_classes.sql:207-262 (:222 kapı)
--   set_member_status         ← 20260729200000_staff_classes.sql:265-314 (:285 kapı)
--   upsert_child_with_guardians ← 20260805160000_saglik_sema.sql:152-356 (SON tanım; :191 kapı)
--   set_child_photo           ← 20260730100000_children.sql:262-289 (:275 kapı)
--   soft_delete_child         ← 20260730100000_children.sql:295-315 (:306 kapı)
--   generate_invoices         ← 20260803105000_effective_features.sql:206-351 (:239 kapı)
--   record_payment            ← 20260803105000_effective_features.sql:354-492 (:386 kapı)
--   cancel_invoice            ← 20260803105000_effective_features.sql:495-575 (:519 kapı)
--   set_consent                ← 20260804110000_consents.sql:99-249 (:123 kapı)
--   create_parent_invitation  ← 20260805110000_veli_portali_rpc.sql:12-67 (:24 kapı)
--   resolve_kvkk_request      ← 20260805110000_veli_portali_rpc.sql:188-232 (:197 kapı)
--   import_meb_event          ← 20260805130000_takvim_sema.sql:70-130 (:82 kapı)
-- Örnek (create_staff_invitation):
--   if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
--     raise exception 'yetkisiz';
--   end if;
--
-- DOKUNULMAYACAKLAR (Step 2 — bilinçli, bu migration'da DEĞİŞTİRİLMEDİ):
--   • staff_classes.sql:77 (create_staff_invitation'ın canlı kopyası olan
--     staff_invitation_abonelik.sql:30) — davet-EDİLEBİLİR rol beyaz listesi
--     `p_role not in ('admin','teacher')`: izin değil, rol-DEĞER doğrulaması
--     (Faz 2 Görev 10 günceller).
--   • staff_classes.sql:226 — change_member_role hedef-rol beyaz listesi
--     `p_new_role not in ('owner','admin','teacher')`: aynı gerekçe.
--   • staff_classes.sql:234-246 — change_member_role/set_member_status
--     owner-hiyerarşi kuralları (`v_mem.role = 'owner' and current_role(...) =
--     'admin'`, `p_new_role = 'owner' and current_role(...) <> 'owner'`,
--     son_owner sayımı): izin anahtarı değil, rol-KIYASI/iş-kuralı.
--   • staff_classes.sql:110 ve staff_invitation_abonelik.sql:67 — personel
--     koltuk sayımları (`role in ('owner','admin','teacher')`): veri tanımı,
--     izin değil (Faz 2 Görev 10 günceller).

-- ════════════════════════════════════════════════════════════════════
-- 20260730150000_staff_invitation_abonelik.sql (create_staff_invitation'ın
-- SON/canlı tanımı — 20260729200000_staff_classes.sql:60'daki ilk tanımı
-- override eder, bkz. brief).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_staff_invitation(p_org uuid, p_email text, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_max_staff int;
  v_staff_count int;
  v_invitation_id uuid;
  v_token text;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if p_role not in ('admin','teacher') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from organization_members om
    join auth.users u on u.id = om.user_id
    where om.organization_id = p_org and om.status = 'active' and lower(u.email) = v_email
  ) then
    raise exception 'zaten_uye';
  end if;

  if exists (
    select 1 from invitations
    where organization_id = p_org and lower(email) = v_email
      and accepted_at is null and expires_at > now()
  ) then
    raise exception 'davet_zaten_var';
  end if;

  select p.max_staff into v_max_staff
  from subscriptions s
  join plans p on p.code = s.plan_code
  where s.organization_id = p_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';          -- A9-1: fail-open ikizi kapandı (A8 deseni)
  end if;

  if v_max_staff is not null then            -- abonelik VAR + max_staff NULL = sınırsız paket
    select
      (select count(*) from organization_members
       where organization_id = p_org and status = 'active' and role in ('owner','admin','teacher'))
      +
      (select count(*) from invitations
       where organization_id = p_org and accepted_at is null and expires_at > now())
    into v_staff_count;

    if v_staff_count >= v_max_staff then
      raise exception 'personel_limiti';
    end if;
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into invitations (organization_id, email, role, token, invited_by, expires_at)
  values (p_org, v_email, p_role, v_token, auth.uid(), now() + interval '7 days')
  returning id into v_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'member.invited', 'invitation', v_invitation_id,
          jsonb_build_object('email', v_email, 'role', p_role));

  return jsonb_build_object('invitation_id', v_invitation_id, 'token', v_token, 'email', v_email, 'role', p_role);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260729200000_staff_classes.sql — cancel/resend/change_member_role/
-- set_member_status (bu dördü override edilmedi — burası SON tanımları).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cancel_staff_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
begin
  select * into v_inv from invitations where id = p_invitation_id;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_inv.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;

  delete from invitations where id = p_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_inv.organization_id, auth.uid(), 'invitation.cancelled', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email, 'role', v_inv.role));
end;
$$;

create or replace function public.resend_staff_invitation(p_invitation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_token text;
begin
  select * into v_inv from invitations where id = p_invitation_id;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_inv.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  update invitations
  set token = v_token, expires_at = now() + interval '7 days'
  where id = p_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_inv.organization_id, auth.uid(), 'invitation.resent', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email));

  return jsonb_build_object('token', v_token);
end;
$$;

create or replace function public.change_member_role(p_member_id uuid, p_new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mem organization_members%rowtype;
  v_owner_count int;
begin
  select * into v_mem from organization_members where id = p_member_id;
  if not found then
    raise exception 'uye_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_mem.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if p_new_role not in ('owner','admin','teacher') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'parent' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'owner' and public.current_role(v_mem.organization_id) = 'admin' then
    raise exception 'yetkisiz';
  end if;

  if p_new_role = 'owner' and public.current_role(v_mem.organization_id) <> 'owner' then
    raise exception 'yetkisiz';
  end if;

  -- bkz. yukarıdaki NOT: son_owner, kendi_rolu'ndan ÖNCE değerlendirilir.
  if v_mem.role = 'owner' and v_mem.status = 'active' and p_new_role <> 'owner' then
    select count(*) into v_owner_count
    from organization_members
    where organization_id = v_mem.organization_id and role = 'owner' and status = 'active';
    if v_owner_count = 1 then
      raise exception 'son_owner';
    end if;
  end if;

  if v_mem.user_id = auth.uid() then
    raise exception 'kendi_rolu';
  end if;

  update organization_members set role = p_new_role where id = p_member_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_mem.organization_id, auth.uid(), 'member.role_changed', 'member', p_member_id,
          jsonb_build_object('old', v_mem.role, 'new', p_new_role));
end;
$$;

create or replace function public.set_member_status(p_member_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mem organization_members%rowtype;
  v_owner_count int;
  v_action text;
begin
  if p_status not in ('active','suspended') then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_mem from organization_members where id = p_member_id;
  if not found then
    raise exception 'uye_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_mem.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  if v_mem.role = 'owner' and public.current_role(v_mem.organization_id) = 'admin' then
    raise exception 'yetkisiz';
  end if;

  -- bkz. yukarıdaki NOT: son_owner, kendi_durumu'ndan ÖNCE değerlendirilir.
  if v_mem.role = 'owner' and v_mem.status = 'active' and p_status = 'suspended' then
    select count(*) into v_owner_count
    from organization_members
    where organization_id = v_mem.organization_id and role = 'owner' and status = 'active';
    if v_owner_count = 1 then
      raise exception 'son_owner';
    end if;
  end if;

  if v_mem.user_id = auth.uid() then
    raise exception 'kendi_durumu';
  end if;

  update organization_members set status = p_status where id = p_member_id;

  v_action := case when p_status = 'suspended' then 'member.suspended' else 'member.reactivated' end;
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_mem.organization_id, auth.uid(), v_action, 'member', p_member_id,
          jsonb_build_object('status', p_status));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260805160000_saglik_sema.sql — upsert_child_with_guardians'ın SON/canlı
-- tanımı (20260730100000_children.sql:39 ve 20260804150000_borc_turu.sql
-- üzerinden gelen ara tanımları override eder, bkz. brief).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.upsert_child_with_guardians(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_child_id uuid := nullif(p->>'child_id', '')::uuid;
  v_child jsonb := coalesce(p->'child', '{}'::jsonb);
  v_guardians jsonb := coalesce(p->'guardians', '[]'::jsonb);
  v_is_create boolean;

  v_first text := trim(coalesce(v_child->>'first_name', ''));
  v_last text := trim(coalesce(v_child->>'last_name', ''));
  v_birth_date_text text := v_child->>'birth_date';
  v_birth_date date;
  v_gender text := nullif(trim(coalesce(v_child->>'gender', '')), '');
  v_class_id uuid := nullif(v_child->>'class_id', '')::uuid;
  v_status text := nullif(trim(coalesce(v_child->>'status', '')), '');
  v_photo_consent boolean := coalesce((v_child->>'photo_consent')::boolean, false);

  v_guardian_count int;
  v_primary_count int;
  v_max_children int;
  v_child_count int;

  v_g jsonb;
  v_g_id uuid;
  v_g_full_name text;
  v_g_phone text;
  v_g_phone_norm text;
  v_g_email text;
  v_g_relation text;
  v_g_is_primary boolean;
  v_g_can_pickup boolean;
  v_g_is_emergency boolean;
  v_seen_guardian_ids uuid[] := '{}';
begin
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  v_is_create := v_child_id is null;

  -- (a) class_id verildiyse aynı org'a ait olmalı.
  if v_class_id is not null and not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- (b) UPDATE modunda hedef çocuk GERÇEKTEN bu org'a ait olmalı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if v_first = '' or v_last = '' or coalesce(v_birth_date_text, '') = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_birth_date := v_birth_date_text::date;

  v_status := coalesce(v_status, 'active');
  if v_status not in ('active','on_leave','graduated','left') then
    raise exception 'gecersiz_girdi';
  end if;

  select count(*),
         count(*) filter (where coalesce((g->>'is_primary')::boolean, false))
  into v_guardian_count, v_primary_count
  from jsonb_array_elements(v_guardians) as g;

  if v_guardian_count = 0 or v_primary_count <> 1 then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_guardians) as g
    where trim(coalesce(g->>'full_name', '')) = ''
       or trim(coalesce(g->>'phone', '')) = ''
       or coalesce(g->>'relation', '') not in ('anne','baba','anneanne','dede','vasi','diger')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- NOT (hakemlik düzeltmesi — bkz. rapor): aktif/trialing abonelik satırı
  -- HİÇ YOKSA (cancelled/past_due/hiç abonelik) sorgu 0 satır döndürür ve
  -- v_max_children NULL kalırdı — bu, "gerçek plan.max_children değeri
  -- NULL (enterprise=sınırsız)" durumuyla AYNI görünüyordu, yani limit
  -- kontrolü tamamen ATLANIYORDU (fail-open, teknik-mimari §6.3'ün "aktif
  -- abonelik var mı? (yok→402)" adımıyla ve kalıcı fail-closed dersiyle
  -- çelişiyordu). Düzeltme: PL/pgSQL'in FOUND özel değişkeni ile "satır
  -- hiç bulunamadı" ile "satır bulundu ama max_children sütunu NULL"
  -- ayrıştırılıyor — yalnız İKİNCİSİ sınırsız sayılıyor.
  if v_is_create then
    -- Aşama 13 Görev 10 — advisory lock (yarış penceresi sigortası, bkz.
    -- migration başlığındaki gerekçe). Limit kontrolünden VE abonelik
    -- sorgusundan ÖNCE alınır: her ikisi de aynı serileştirilmiş bölgenin
    -- parçası (abonelik satırı da teorik olarak eşzamanlı değişebilir).
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

    select pl.max_children into v_max_children
    from subscriptions s
    join plans pl on pl.code = s.plan_code
    where s.organization_id = v_org and s.status in ('active','trialing')
    limit 1;

    if not found then
      raise exception 'abonelik_yok';
    end if;

    if v_max_children is not null then
      select count(*) into v_child_count
      from children
      where organization_id = v_org and deleted_at is null and status = 'active';

      if v_child_count >= v_max_children then
        raise exception 'cocuk_limiti';
      end if;
    end if;

    insert into children (
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent
    )
    returning id into v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.created', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  else
    update children set
      class_id = v_class_id,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent
    where id = v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.updated', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  end if;

  -- ── Veliler: çözüm + bağ upsert ─────────────────────────────────────
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    v_g_id := nullif(v_g->>'guardian_id', '')::uuid;
    v_g_full_name := trim(coalesce(v_g->>'full_name', ''));
    v_g_phone := trim(coalesce(v_g->>'phone', ''));
    v_g_email := nullif(trim(coalesce(v_g->>'email', '')), '');
    v_g_relation := v_g->>'relation';
    v_g_is_primary := coalesce((v_g->>'is_primary')::boolean, false);
    v_g_can_pickup := coalesce((v_g->>'can_pickup')::boolean, true);
    v_g_is_emergency := coalesce((v_g->>'is_emergency_contact')::boolean, false);
    v_g_phone_norm := regexp_replace(v_g_phone, '\D', '', 'g');

    if v_g_id is not null then
      if not exists (
        select 1 from guardians where id = v_g_id and organization_id = v_org and deleted_at is null
      ) then
        raise exception 'gecersiz_girdi';
      end if;
    else
      -- Kardeş tekilleştirme: normalize telefonla ara, varsa YENİDEN KULLAN.
      select id into v_g_id from guardians
      where organization_id = v_org and deleted_at is null
        and regexp_replace(phone, '\D', '', 'g') = v_g_phone_norm
      limit 1;

      if v_g_id is null then
        insert into guardians (organization_id, full_name, phone, email)
        values (v_org, v_g_full_name, v_g_phone, v_g_email)
        returning id into v_g_id;
      end if;
    end if;

    v_seen_guardian_ids := v_seen_guardian_ids || v_g_id;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact
    ) values (
      v_org, v_child_id, v_g_id, v_g_relation, v_g_is_primary, v_g_can_pickup, v_g_is_emergency
    )
    on conflict (child_id, guardian_id) do update set
      relation = excluded.relation,
      is_primary = excluded.is_primary,
      can_pickup = excluded.can_pickup,
      is_emergency_contact = excluded.is_emergency_contact;
  end loop;

  -- UPDATE modunda: gönderilmeyen mevcut bağlar silinir (veli kaydı SİLİNMEZ).
  if not v_is_create then
    delete from child_guardians
    where child_id = v_child_id
      and guardian_id <> all (v_seen_guardian_ids);
  end if;

  return v_child_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260730100000_children.sql — set_child_photo/soft_delete_child (override
-- edilmedi — burası SON tanımları).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_child_photo(p_child_id uuid, p_photo_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_consent boolean;
begin
  select organization_id, photo_consent into v_org, v_consent
  from children where id = p_child_id;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  if p_photo_url is not null and not coalesce(v_consent, false) then
    raise exception 'kvkk_onayi_yok';
  end if;

  update children set photo_url = p_photo_url where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.photo_updated', 'child', p_child_id,
          jsonb_build_object('photo_url', p_photo_url));
end;
$$;

create or replace function public.soft_delete_child(p_child_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from children where id = p_child_id;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  update children set deleted_at = now() where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.deleted', 'child', p_child_id, '{}'::jsonb);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260803105000_effective_features.sql — generate_invoices/record_payment/
-- cancel_invoice (override edilmedi — burası SON tanımları; save_fee_plan
-- BİLİNÇLİ OLARAK bu görevin kapsamı DIŞINDA — brief tablosu 3 fonksiyon
-- listeler, save_fee_plan'ı listelemez).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.generate_invoices(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_plan_id uuid;
  v_due_date date;
  v_today date;
  v_plan fee_plans%rowtype;
  v_features jsonb;
  v_child_ids_raw jsonb;
  v_child_elem jsonb;
  v_child_id uuid;
  v_child_ids uuid[] := '{}';
  v_seen_children uuid[] := '{}';
  v_exists boolean;
  v_created int := 0;
  v_skipped int := 0;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA — plan_bulunamadi/gecersiz_girdi
  --    öncelik sırası: brief §Görev 2 "ÜÇ KAPI her ikisinde") ───────────
  begin
    v_plan_id := (p->>'fee_plan_id')::uuid;
    v_due_date := (p->>'due_date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_plan_id is null or v_due_date is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- "Bugün" İstanbul günü (A10 kalıbı, bkz. 20260731110000_dashboard_view.sql).
  -- due_date GEÇMİŞ OLABİLİR (dönem başı gecikmiş üretim meşru) ama
  -- bugün+2 yıldan İLERİ olamaz (fahiş ileri tarihli fatura üretimi reddi).
  v_today := (now() at time zone 'Europe/Istanbul')::date;
  if v_due_date > (v_today + interval '2 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_plan from fee_plans where id = v_plan_id and organization_id = v_org;
  if not found or not v_plan.is_active then
    raise exception 'plan_bulunamadi';
  end if;

  v_child_ids_raw := coalesce(p->'child_ids', '[]'::jsonb);
  if jsonb_typeof(v_child_ids_raw) is distinct from 'array'
     or jsonb_array_length(v_child_ids_raw) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  for v_child_elem in select * from jsonb_array_elements(v_child_ids_raw) loop
    begin
      v_child_id := (v_child_elem #>> '{}')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_child_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: idempotent toplu üretimin created/skipped sayacı
    -- tutarlılığı için (A9/A10 dersi AYNEN) — aynı çocuk bir çağrıda tekildir.
    if v_child_id = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child_id);

    if not exists (
      select 1 from children where id = v_child_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    v_child_ids := array_append(v_child_ids, v_child_id);
  end loop;

  -- ── Üretim (idempotent: status != 'cancelled' VE deleted_at is null
  --    fatura varsa ATLA) ───────────────────────────────────────────────
  foreach v_child_id in array v_child_ids loop
    v_exists := exists (
      select 1 from invoices
      where child_id = v_child_id and fee_plan_id = v_plan_id and due_date = v_due_date
        and status <> 'cancelled' and deleted_at is null
    );

    if v_exists then
      v_skipped := v_skipped + 1;
    else
      -- exists()-kontrolü TEK BAŞINA yarış koşuluna karşı yetersiz (bkz.
      -- yukarıdaki index NOT'u) — kısmi unique index gerçek sigorta; bu
      -- sarmalı blok index'in ürettiği ham 23505'in sızmasını engelleyip
      -- doğru sayaca (skipped) düşürür.
      begin
        insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status)
        values (v_org, v_child_id, v_plan_id, v_due_date, v_plan.amount, 'pending');
        v_created := v_created + 1;
      exception when unique_violation then
        v_skipped := v_skipped + 1;
      end;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.generated', 'fee_plan', v_plan_id,
          jsonb_build_object('fee_plan_id', v_plan_id, 'due_date', v_due_date,
                              'created', v_created, 'skipped', v_skipped));

  return jsonb_build_object('created', v_created, 'skipped', v_skipped);
end;
$$;

create or replace function public.record_payment(p jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_amount numeric(12,2);
  v_paid_at date;
  v_method text;
  v_note text;
  v_today date;
  v_existing_total numeric(12,2);
  v_new_status text;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (kapıların KENDİSİ
  -- buna ihtiyaç duyar) — 20260801100000_fee_rpc.sql kalıbı AYNEN.
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok (FOUND — A8/A9-1 dersi AYNEN) ──────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok (starter planında fees:false) ───────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_invoice_id := (p->>'invoice_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: satır kilidi — TOCTOU sigortası (Görev 2'nin generate_invoices'taki
  -- unique-index sigortasıyla AYNI sınıf yarış koşulu, ama burada eşzamanlı İKİ
  -- INSERT değil, aynı satırın "oku → hesapla → yaz" döngüsü riskli: kilit
  -- olmadan iki eşzamanlı çağrı aynı v_existing_total'ı (aşağıda) görüp ikisi de
  -- tutar_asimi kontrolünü geçebilir (canlı iki-bağlantı deneyiyle KANITLANDI:
  -- 40 TL'lik faturaya eşzamanlı 40+40=80 TL yazıldı, ikisi de existing_total=0
  -- gördü). `for update` ikinci bağlantıyı BİRİNCİ COMMIT edene dek bekletir;
  -- böylece v_existing_total her zaman GÜNCEL (commit edilmiş) toplamı görür.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  if v_invoice.status = 'cancelled' then
    raise exception 'iptal_edilemez';
  end if;

  -- NOT: 3+ ondalık girişler numeric(12,2) cast'iyle banker's-round ile 2 haneye
  -- yuvarlanır (ör. 99.999 → 100.00) — para 2 hane standarttır (Global Kısıt),
  -- UI zaten 2 hane gönderir; bu sessiz yuvarlama KASITLIDIR, ayrı bir kontrol
  -- EKLENMEZ.
  begin
    v_amount := (p->>'amount')::numeric(12,2);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_amount is null or v_amount <= 0 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_paid_at := (p->>'paid_at')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_paid_at is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_today := (now() at time zone 'Europe/Istanbul')::date;
  if v_paid_at > (v_today + 1) then
    raise exception 'gecersiz_girdi';
  end if;

  v_method := p->>'method';
  if v_method is null or v_method not in ('cash','transfer','card') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');

  -- ── tutar_asimi: fazla tahsilat YOK (MVP) ───────────────────────────
  select coalesce(sum(amount), 0) into v_existing_total
  from payments where invoice_id = v_invoice_id;

  if v_existing_total + v_amount > v_invoice.amount then
    raise exception 'tutar_asimi';
  end if;

  insert into payments (organization_id, invoice_id, amount, paid_at, method, received_by, note)
  values (v_org, v_invoice_id, v_amount, v_paid_at, v_method, auth.uid(), v_note);

  v_new_status := public.invoice_status_recompute(v_invoice_id);

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'payment.recorded', 'invoice', v_invoice_id,
          jsonb_build_object('amount', v_amount, 'paid_at', v_paid_at, 'method', v_method, 'new_status', v_new_status));

  return v_new_status;
end;
$$;

create or replace function public.cancel_invoice(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_has_payment boolean;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_invoice_id := (p->>'invoice_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: AYNI TOCTOU sınıfı (bkz. record_payment'taki gerekçe) — kilit
  -- olmadan has_payment kontrolü ile aşağıdaki UPDATE arasında eşzamanlı bir
  -- record_payment çağrısı araya girip ödeme ekleyebilir; iptal o ödemeyi
  -- görmeden geçebilirdi. Kilit ikinci bağlantıyı BİRİNCİ COMMIT edene dek
  -- bekletir.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  v_has_payment := exists (select 1 from payments where invoice_id = v_invoice_id);

  if v_invoice.status <> 'pending' or v_has_payment then
    raise exception 'iptal_edilemez';
  end if;

  update invoices set status = 'cancelled' where id = v_invoice_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.cancelled', 'invoice', v_invoice_id,
          jsonb_build_object('previous_status', v_invoice.status));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260804110000_consents.sql — set_consent (override edilmedi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_consent(
  p_organization_id uuid,
  p_subject_type text,
  p_subject_id uuid,
  p_consent_type text,
  p_text_version text,
  p_granted boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_consent_id uuid;
  v_now timestamptz := now();
  v_is_duplicate boolean := false;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı: yetkisiz (ÜÇ KAPI'sız — yalnız rol kapısı) ─────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan doğrulama (kapıdan SONRA) ───────────────────────────────────
  if p_subject_id is null or p_consent_type is null or p_granted is null
     or p_text_version is null or trim(p_text_version) = ''
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p_subject_type is null or p_subject_type not in ('child','guardian') then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Subject doğrulama: AYNI org'da var mı (yoksa bulunamadi — yanlış
  --    org'un id'siyle çağrı da AYNI yola düşer, bilgi sızdırmaz) ───────
  if p_subject_type = 'child' then
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  else
    if not exists (
      select 1 from guardians where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  end if;

  if p_granted then
    -- ══ GRANT: yeni satır — tarihçe korunur, mevcut açık satır(lar)
    --    KAPATILMAZ (§7.2c: "ne zaman rıza verildi" izi silinmez). AYNI
    --    dörtlü için zaten AÇIK bir satır varsa (consents_tek_acik_uq
    --    ihlali — çift tıklama/ağ tekrarı) İDEMPOTENT: yeni satır EKLENMEZ,
    --    audit YAZILMAZ, MEVCUT açık satırın id'si döner. ═════════════════
    begin
      insert into consents (
        organization_id, subject_type, subject_id, consent_type, text_version,
        granted, granted_by, channel, granted_at
      ) values (
        v_org, p_subject_type, p_subject_id, p_consent_type, p_text_version,
        true, auth.uid(), 'panel', v_now
      )
      returning id into v_consent_id;
    exception
      when check_violation then
        raise exception 'gecersiz_girdi';
      when unique_violation then
        -- TOCTOU sigortası (Aşama 11 unique-index dersi AYNEN): yukarıdaki
        -- INSERT ile bu SELECT arasında eşzamanlı ikinci bir grant araya
        -- girmiş olabilir; consents_tek_acik_uq gerçek sigorta, biz onu
        -- MEVCUT açık satırın id'sini döndürerek yutuyoruz.
        v_is_duplicate := true;
        select id into v_consent_id
        from consents
        where organization_id = v_org
          and subject_type = p_subject_type
          and subject_id = p_subject_id
          and consent_type = p_consent_type
          and granted = true
          and revoked_at is null;
    end;

    if v_consent_id is null then
      -- Savunmacı: unique_violation yakalandı ama açık satır artık yok
      -- (kuramsal — aynı transaction'da revoke ile yarışan bir ikinci grant
      -- gibi son derece nadir bir sıralama). Sessizce NULL dönmek yerine
      -- görünür bir hata.
      raise exception 'gecersiz_durum';
    end if;

    -- children.photo_consent AYNI transaction'da senkron (§7.2c: iki yazma
    -- yolu YOK — yalnız subject_type='child' + consent_type='photo').
    -- DEVİR NOTU 1 (Görev 8 incelemesi) — BİLİNÇLİ OLARAK `v_is_duplicate`
    -- KOŞULUNUN DIŞINA taşındı (audit insert'in AKSİNE): idempotent (çift
    -- tıklama/yarış) yolda da KOŞULSUZ çalışır — bu SADECE performans
    -- fazlalığı değil, SELF-HEALING'dir: consents'te AÇIK bir satır varken
    -- children.photo_consent bir şekilde (elle müdahale/veri tutarsızlığı)
    -- false'a düşmüşse, bir sonraki idempotent grant çağrısı bunu true'ya
    -- GERİ SENKRONLAR. Audit YAZIMI ise hâlâ `if not v_is_duplicate`
    -- içinde KALIR — idempotent çağrı denetim izinde TEKRAR görünmez.
    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = true where id = p_subject_id and organization_id = v_org;
    end if;

    if not v_is_duplicate then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
              jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
    end if;
  else
    -- ══ REVOKE: (organization_id, subject_type, subject_id, consent_type)
    --    dörtlüsü için AÇIK (granted=true, revoked_at is null) satır
    --    kapatılır — yeni granted=false satırı YAZILMAZ. `returning ...
    --    into v_consent_id` SKALER hedefe birden fazla satır dönerse
    --    PL/pgSQL P0003 fırlatır (DÜZELTME TURU 1 — CANLI doğrulandı); bu
    --    yüzden GÜVENLİ olması consents_tek_acik_uq'nun "en fazla TEK açık
    --    satır" değişmezine (yukarıda) DAYANIR — WHERE'e AYNI ANDA birden
    --    fazla satır asla uymaz. ═══════════════════════════════════════
    update consents
    set revoked_at = v_now
    where organization_id = v_org
      and subject_type = p_subject_type
      and subject_id = p_subject_id
      and consent_type = p_consent_type
      and granted = true
      and revoked_at is null
    returning id into v_consent_id;

    if not found then
      raise exception 'gecersiz_durum';
    end if;

    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = false where id = p_subject_id and organization_id = v_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.revoked', 'consent', v_consent_id,
            jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
  end if;

  return v_consent_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260805110000_veli_portali_rpc.sql — create_parent_invitation/
-- resolve_kvkk_request (override edilmedi — accept_invitation/
-- create_kvkk_request bu görevin kapsamı DIŞINDA, brief tablosunda
-- listelenmedi: accept_invitation'da rol kapısı yok, create_kvkk_request'in
-- kapısı guardian-öz-kimlik/current_guardian_child_ids() daraltması —
-- literal rol-listesi DEĞİL).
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
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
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

create or replace function public.resolve_kvkk_request(p_org uuid, p_request uuid, p_status text, p_resolution_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req kvkk_requests%rowtype;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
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
-- 20260805130000_takvim_sema.sql — import_meb_event (override edilmedi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.import_meb_event(p_org uuid, p_key text, p_title text, p_date date, p_type text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text := trim(p_title);
  v_key text := trim(p_key);
  v_event_id uuid;
begin
  -- ÜÇ KAPI 1: Rol.
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'calendar.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik (create_staff_invitation'daki abonelik_yok bloğunun
  -- BİREBİR aynısı — yalnız VARLIK kontrolü, sayaç yok).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_key = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_type not in ('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger') then
    raise exception 'gecersiz_girdi';
  end if;

  -- İdempotent upsert: meb_key çakışmasında sessiz atlanır (partial unique
  -- index events_organization_id_meb_key_key ile aynı hedef/predicate).
  insert into events (organization_id, title, event_date, type, source, meb_key, created_by)
  values (p_org, v_title, p_date, p_type, 'meb', v_key, auth.uid())
  on conflict (organization_id, meb_key) where meb_key is not null do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- Çakışma: zaten aktarılmış — MEVCUT satırın id'si döner (idempotent),
    -- audit YAZILMAZ (yalnız gerçek insert'te — brief Adım 2 (6)).
    select id into v_event_id from events
     where organization_id = p_org and meb_key = v_key;
    return v_event_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'event.meb_imported', 'event', v_event_id,
          jsonb_build_object('meb_key', v_key, 'title', v_title, 'event_date', p_date, 'type', p_type));

  return v_event_id;
end;
$$;
