-- G78 Dalga B (Sonnet-B) — onboarding (`create_organization_with_setup`)
-- artık `organization_settings` satırını da açar; K18'den ÖNCE yeni kurulan
-- bir okulun cari akademik yılı YALNIZ `cari_egitim_yili()`nin türetimine
-- (Ağustos kuralı) bağlıydı — sahibi hiç ayar sayfasına uğramadan sınıf
-- formu/kura dönemi varsayılanı gibi ekranlar organization_settings satırı
-- YOKKEN de doğru çalışıyordu (cari_egitim_yili satır yoksa türetime düşer),
-- ama satırın kendisi hiç doğmuyordu. Kaynak: docs/superpowers/plans/
-- 2026-09-22-g78-urun-devirleri.md K18 (kullanıcı kararı 2026-09-22: KAPSAMA
-- GİRDİ) + "Dalga B" Sonnet-B kartı BB6.
--
-- Gövde 20260905120000_g48_onboarding_tek_okul.sql'den AYNEN (TEK ekleme:
-- `organization_members` insert'inin HEMEN ardında `organization_settings`
-- insert'i). `v_year` (`p->>'academic_year'`, sınıflarla PAYLAŞILAN aynı
-- girdi) BİÇİM-KORUMALI yazılır: `organization_settings_year_check`
-- (20260917140000_g67_organization_settings.sql:45-48 — `^\d{4}-\d{4}$` VE
-- ikinci yıl = birinci+1) yalnız `classes.length > 0` iken doğrulanan bir
-- istemci alanıdır (packages/shared/src/onboarding.ts:30) — düz
-- `coalesce(nullif(v_year,''), …)` sınıfsız bir onboarding'te boş/keyfi bir
-- dizeyi doğrudan check constraint'e çarpardı (23514). Bu yüzden `case…when`
-- ile ÖNCE desen+ardışıklık doğrulanır, uymuyorsa (boş ya da geçersiz)
-- `cari_egitim_yili(v_org_id)`nin türetimine düşülür — `save_organization_
-- settings` RPC'sinin KENDİ doğrulamasıyla (20260917140000:88-94) AYNI iki
-- şart, farklı sonuç: burada reddetmek YERİNE en güvenli varsayılana düşülür
-- (onboarding'i BOZMAMAK için — spec'in hata kodu listesi genişletilmez).
-- `cari_egitim_yili(v_org_id)` çağrısı `organization_members` insert'i
-- HEMEN ÖNCESİNDE yapıldığından `current_role(v_org_id)` dolu döner
-- (20260917150000_g67_yil_devri.sql:143-145 — üyelik şartı) — `yetkisiz`
-- FIRLATMAZ.
--
-- GERİ ALMA — 20260905120000_g48_onboarding_tek_okul.sql gövdesini
-- (`organization_settings` insert'i OLMADAN) `create or replace` ile geri
-- yükle, ardından AYNI ACL çifti yeniden bas:
--
--   create or replace function public.create_organization_with_setup(p jsonb)
--   returns jsonb
--   language plpgsql
--   security definer
--   set search_path = public
--   as $$
--   declare
--     v_user uuid := auth.uid();
--     v_name text := trim(coalesce(p->>'name', ''));
--     v_city text := trim(coalesce(p->>'city', ''));
--     v_year text := trim(coalesce(p->>'academic_year', ''));
--     v_org_id uuid;
--     v_slug text;
--     v_cls jsonb;
--     v_inv jsonb;
--     v_email text;
--     v_token text;
--     v_out_inv jsonb := '[]'::jsonb;
--     v_seen_emails text[] := '{}';
--   begin
--     if v_user is null then
--       raise exception 'yetkisiz';
--     end if;
--
--     if exists (
--       select 1
--         from organization_members m
--         join organizations o on o.id = m.organization_id
--        where m.user_id = v_user
--          and m.status = 'active'
--          and o.status <> 'cancelled'
--     ) then
--       raise exception 'zaten_uye';
--     end if;
--
--     if length(v_name) < 3 or v_city = '' then
--       raise exception 'gecersiz_girdi';
--     end if;
--     if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     v_slug := public.generate_org_slug(v_name);
--
--     insert into organizations (name, slug, city, phone, address)
--     values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
--     returning id into v_org_id;
--
--     insert into organization_members (organization_id, user_id, role, status)
--     values (v_org_id, v_user, 'owner', 'active');
--
--     perform public.upgrade_legal_texts_v3(v_org_id, v_user);
--
--     insert into subscriptions (organization_id, plan_code, status, current_period_end)
--     values (v_org_id, 'trial', 'trialing', now() + interval '14 days');
--
--     for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
--       if trim(coalesce(v_cls->>'name','')) = '' then
--         raise exception 'gecersiz_girdi';
--       end if;
--       insert into classes (organization_id, name, age_group, capacity, academic_year)
--       values (
--         v_org_id,
--         trim(v_cls->>'name'),
--         nullif(trim(coalesce(v_cls->>'age_group','')), ''),
--         nullif(v_cls->>'capacity','')::int,
--         v_year
--       );
--     end loop;
--
--     for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
--       v_email := lower(trim(coalesce(v_inv->>'email','')));
--       if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
--         raise exception 'gecersiz_girdi';
--       end if;
--       if v_email = any(v_seen_emails) then
--         continue;
--       end if;
--       v_seen_emails := v_seen_emails || v_email;
--       v_token := replace(gen_random_uuid()::text, '-', '');
--       insert into invitations (organization_id, email, role, token, invited_by, expires_at)
--       values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
--       v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
--     end loop;
--
--     return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
--   end;
--   $$;
--
--   revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
--   grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;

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

  -- G78 K18 — organization_settings satırı, üyelik insert'inin HEMEN
  -- ardında (cari_egitim_yili(v_org_id) çağrısı current_role(v_org_id) şartı
  -- taşır — üyelik olmadan 'yetkisiz' fırlatırdı, dosya başı yorumuna bkz.).
  -- v_year biçim-korumalıdır: desen + ardışıklık uymuyorsa (boş ya da
  -- geçersiz) cari_egitim_yili()nin Ağustos türetimine düşülür.
  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (
    v_org_id,
    coalesce(
      case
        when v_year ~ '^\d{4}-\d{4}$'
         and split_part(v_year, '-', 2)::int = split_part(v_year, '-', 1)::int + 1
        then v_year
      end,
      public.cari_egitim_yili(v_org_id)
    ),
    v_user
  );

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

-- G40 ACL çifti AYNEN (20260905120000_g48_onboarding_tek_okul.sql:112-113
-- BİREBİR — service_role grant listesinden DÜŞÜRÜLMEZ, mevcut ACL korunur).
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;
