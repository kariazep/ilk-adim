-- Personel yönetimi: classes_select öğretmen daraltması + 5 SECURITY DEFINER
-- fonksiyon (davet oluştur/iptal/yenile, rol değiştir, durum değiştir).
-- Kaynak: teknik-mimari.md §5.1-5.2/§6.3/§7, Aşama 7 Görev 1 brief'i.
-- Aşamanın güvenlik çekirdeği: "öğretmen yalnız kendi sınıfını görüyor".

-- ════════════════════════════════════════════════════════════════════
-- 1. classes_select daraltması (brief AYNEN) — owner/admin org-geneli,
--    teacher yalnız current_teacher_class_ids(), parent hiçbiri (MVP).
-- ════════════════════════════════════════════════════════════════════

drop policy "classes_select" on classes;
create policy "classes_select" on classes
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.current_role(organization_id) in ('owner','admin')
      or id in (select public.current_teacher_class_ids())
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- 2. Beş SECURITY DEFINER fonksiyon.
--
-- NOT (kritik düzeltme — bkz. rapor, hakemlik bulgusu): beş fonksiyonun da
-- ilk yetki kapısı `current_role(org) NOT IN ('owner','admin')` kalıbındaydı.
-- current_role() çağıranın o org'da AKTİF ÜYELİĞİ yoksa (hiç üye değil YA DA
-- askıya alınmış) NULL döner; SQL'de `NULL NOT IN (...)` → NULL → PL/pgSQL
-- IF'i NULL'u FALSE sayar → guard SESSİZCE ÇALIŞMAZ (fail-open). Sonuç: başka
-- bir org'un owner'ı bu org'a hiç üye olmadan fonksiyonları çağırabiliyordu
-- (kiracı izolasyonu kırık) ve askıya alınmış bir admin kendi org'unda
-- işlem yapabiliyordu. Kod tabanının geri kalanı hep fail-closed IN kalıbı
-- kullanıyor (bkz. classes_select yukarıda: `current_role(...) IN (...)`,
-- NULL → satır elenir); NOT IN burada tek istisnaydı. Düzeltme: her guard
-- `coalesce(public.current_role(org), '') NOT IN ('owner','admin')` —
-- NULL artık '' olur, '' hiçbir zaman ('owner','admin') içinde değildir,
-- guard NULL durumunda da (fail-closed) çalışır. pgTAP'e cross-tenant +
-- üyeliksiz kullanıcı + askıdaki-admin regresyon testleri eklendi.
--
-- NOT (brief'ten sapma — bkz. rapor): change_member_role ve set_member_status
-- için brief'te "kendi_rolu"/"kendi_durumu" kontrolü "son_owner" kontrolünden
-- ÖNCE listelenmişti. Literal sırayla yazıldığında TEK owner kendi rolünü/
-- durumunu değiştirmeye çalıştığında (hedef=çağıran) her zaman "kendi_rolu"/
-- "kendi_durumu" ile karşılanır ve "son_owner" dalına ASLA ulaşılamaz —
-- çünkü tek owner'ı SELF DIŞINDA biri düşürmeye çalıştığında da ya "admin
-- owner'a dokunamaz" (yetkisiz) ya da (iki owner varsa) aktif owner sayısı
-- zaten 1 değildir. Yani "son_owner" hatası, brief'in literal sırasıyla
-- yazılan hiçbir çağıran/hedef kombinasyonuyla asla üretilemeyen ölü kod
-- olurdu (doğrulandı: pgTAP ile tüm olası yol denendi). Davranış amacını
-- koruyarak (son owner'ın ASLA düşürülememesi/askıya alınamaması — daha
-- kritik/özel bir koruma) bu iki kontrolün sırası değiştirildi: "son_owner"
-- kontrolü artık "kendi_rolu"/"kendi_durumu" kontrolünden ÖNCE çalışıyor.
-- Sonuç: tek owner kendi rolünü/durumunu değiştirmeye çalıştığında artık
-- daha bilgilendirici "son_owner" hatasını alıyor; diğer TÜM durumlarda
-- (birden fazla owner varken self-değişim, ya da owner olmayan self-değişim)
-- davranış brief'teki gibi "kendi_rolu"/"kendi_durumu" olarak AYNI kalıyor
-- (son_owner koşulu bu durumlarda zaten yanlış/false).
-- ════════════════════════════════════════════════════════════════════

-- ── create_staff_invitation ──────────────────────────────────────────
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
  if coalesce(public.current_role(p_org), '') not in ('owner','admin') then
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

  if v_max_staff is not null then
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

-- ── cancel_staff_invitation ──────────────────────────────────────────
-- Not: brief metni "owner/admin değilse yetkisiz; yoksa davet_bulunamadi"
-- sırasıyla yazılmış olsa da, rol kontrolü davetin organization_id'sine
-- ihtiyaç duyduğundan (davet bulunmadan bilinemez), satır önce aranıyor —
-- yapısal olarak zorunlu, accept_invitation/resend ile aynı kalıp.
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

  if coalesce(public.current_role(v_inv.organization_id), '') not in ('owner','admin') then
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

-- ── resend_staff_invitation ──────────────────────────────────────────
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

  if coalesce(public.current_role(v_inv.organization_id), '') not in ('owner','admin') then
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

-- ── change_member_role ───────────────────────────────────────────────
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

  if coalesce(public.current_role(v_mem.organization_id), '') not in ('owner','admin') then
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

-- ── set_member_status ────────────────────────────────────────────────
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

  if coalesce(public.current_role(v_mem.organization_id), '') not in ('owner','admin') then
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
-- 3. Yetkiler (§7 kuralı): beş fonksiyon yalnız authenticated + service_role
--    EXECUTE alır (anon'a YOK — bu işlemler oturum ister).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.create_staff_invitation(uuid, text, text) from public;
revoke execute on function public.cancel_staff_invitation(uuid) from public;
revoke execute on function public.resend_staff_invitation(uuid) from public;
revoke execute on function public.change_member_role(uuid, text) from public;
revoke execute on function public.set_member_status(uuid, text) from public;

grant execute on function public.create_staff_invitation(uuid, text, text) to authenticated, service_role;
grant execute on function public.cancel_staff_invitation(uuid) to authenticated, service_role;
grant execute on function public.resend_staff_invitation(uuid) to authenticated, service_role;
grant execute on function public.change_member_role(uuid, text) to authenticated, service_role;
grant execute on function public.set_member_status(uuid, text) to authenticated, service_role;
