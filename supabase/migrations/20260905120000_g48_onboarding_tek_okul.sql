-- G48 (2026-09-05) — Onboarding × MFA yarışı düzeltmesi, sunucu tarafı kilit.
-- Kullanıcı kararı K1 (TEK OKUL): iptal edilmemiş (`organizations.status <>
-- 'cancelled'`) bir okulda `status='active'` üyeliği olan hesap yeni okul
-- KURAMAZ — rol fark etmez. Canlı vaka: aal1 JWT ile boş dönen üyelik listesi
-- (mfa_aal2_kapisi) istemciyi "okul yok"a düşürdü, aynı hesap 4 okul kurdu;
-- istemci katmanları (dogrulama.tsx reset, RequireOrg fail-closed, onboarding
-- kapısı) yarışları KAPATMAZ — iki sekme / bayat önbellek / doğrudan URL için
-- tek gerçek kilit burasıdır. RPC SECURITY DEFINER olduğundan aal1 altında
-- bile mevcut üyeliği görür.
--
-- Gövde 20260904100000_g45_hukuki_metin_v3.sql Bölüm 3 İLE BİREBİR; TEK fark
-- `zaten_uye` bloğu. ACL çifti G40 kalıbıyla AYNEN tekrar basılır (anon YOK).
--
-- GERİ ALMA:
--   -- 20260904100000_g45_hukuki_metin_v3.sql Bölüm 3 gövdesi (`zaten_uye`
--   -- bloğu OLMADAN) `create or replace` ile geri yüklenir; ardından AYNI ACL
--   -- çifti yeniden basılır (anon GRANT LİSTESİNE ALINMAZ — G40).
--   -- supabase/tests/database/07_onboarding.sql plan(17)→plan(15), G48 assert'leri
--   -- ve ikinci kullanıcı kaldırılır; 79_g29 D bölümü aaaaaa79'a döner.

create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  perform public.upgrade_legal_texts_v3(v_org_id, v_user);

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;

-- G40 ACL çifti AYNEN (20260904100000:364-365 emsali) — anon GRANT LİSTESİNDE YOK.
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;
