-- Okul kurulum sihirbazı (teknik-mimari.md §11.2 #5): TEK transaction —
-- org + owner üyeliği + trial aboneliği + ilk sınıflar + öğretmen davetleri.
-- İş kuralı burada (pgTAP'lı); create-organization EF'i ince katman.

-- Türkçe karakterleri sadeleştirip URL-güvenli slug üretir; çakışmada -2, -3…
create or replace function public.generate_org_slug(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text;
  v_slug text;
  v_i int := 1;
begin
  v_base := lower(translate(trim(p_name),
    'çÇğĞıİöÖşŞüÜâÂîÎûÛ',
    'cCgGiIoOsSuUaAiIuU'));
  v_base := regexp_replace(v_base, '[^a-z0-9]+', '-', 'g');
  v_base := trim(both '-' from v_base);
  if v_base = '' then v_base := 'okul'; end if;
  v_slug := v_base;
  while exists (select 1 from organizations where slug = v_slug) loop
    v_i := v_i + 1;
    v_slug := v_base || '-' || v_i;
  end loop;
  return v_slug;
end;
$$;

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

  -- §5.3/§6.1 — 14 gün deneme, tüm özellikler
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

-- ═══════════════════════════════════════════════════════════════════
-- org-logos bucket'ı (§8.5 — TEK public bucket) + storage policy'leri.
-- Yol sözleşmesi: {organization_id}/... ; yazma yalnız o org'un owner/admin'i.
-- ═══════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('org-logos', 'org-logos', true)
on conflict (id) do nothing;

create policy "org_logos_select" on storage.objects
  for select using ( bucket_id = 'org-logos' );
create policy "org_logos_insert" on storage.objects
  for insert with check (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );
create policy "org_logos_update" on storage.objects
  for update using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );
create policy "org_logos_delete" on storage.objects
  for delete using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );

-- ═══════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı)
-- ═══════════════════════════════════════════════════════════════════
revoke execute on function public.generate_org_slug(text) from public, anon, authenticated;
grant execute on function public.generate_org_slug(text) to service_role;

revoke execute on function public.create_organization_with_setup(jsonb) from public;
grant execute on function public.create_organization_with_setup(jsonb) to anon, authenticated, service_role;
-- NOT: anon'a EXECUTE, accept_invitation emsalidir — fonksiyon-içi auth.uid()
-- null kontrolü tekil 'yetkisiz' hatası verir (42501 yerine iş-kuralı hatası).
