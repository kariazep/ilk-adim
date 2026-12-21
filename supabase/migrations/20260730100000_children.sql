-- Çocuklar: sınıf-silme trigger'ı + upsert_child_with_guardians +
-- set_child_photo + soft_delete_child + child-photos (PRIVATE) bucket.
-- Kaynak: teknik-mimari.md §5.2/§6.3/§11.2/§16, Aşama 8 Görev 1 brief'i.
-- Aşamanın güvenlik+iş-kuralı çekirdeği.

-- ════════════════════════════════════════════════════════════════════
-- 1. Trigger (brief AYNEN): classes.deleted_at NULL→NOT-NULL geçişinde
--    o sınıftaki çocukların class_id'si NULL'lanır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.on_class_soft_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    update children set class_id = null where class_id = new.id;
  end if;
  return new;
end; $$;
create trigger class_soft_delete_children after update on public.classes
  for each row execute function public.on_class_soft_delete();

-- ════════════════════════════════════════════════════════════════════
-- 2. upsert_child_with_guardians(p jsonb) returns uuid
--
-- NOT (brief'i aşan iki proaktif güvenlik eklentisi — bkz. rapor):
-- (a) class_id gönderilirse AYNI ORG'a ait olmalı (yoksa gecersiz_girdi) —
--     fonksiyon SECURITY DEFINER olduğundan RLS'i atlar; bu kontrol
--     olmadan bir org'un owner'ı çocuğu başka bir org'un class_id'sine
--     bağlayabilirdi (veri bütünlüğü/izolasyon sızıntısı).
-- (b) UPDATE modunda (child_id doluysa) hedef çocuğun GERÇEKTEN p'deki
--     organization_id'ye ait olduğu doğrulanır (yoksa gecersiz_girdi) —
--     guard yalnız ÇAĞIRANIN p.organization_id'deki rolüne bakıyor; bu
--     kontrol olmadan org A'nın owner'ı kendi org'unun kimliğiyle org
--     B'nin child_id'sini güncelleyebilirdi (A7/A6 dersiyle aynı sınıf
--     cross-tenant açığı — guardian_id için brief zaten aynı korumayı
--     istiyordu, child_id için de simetrik olarak uygulandı).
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
  v_blood_type text := nullif(trim(coalesce(v_child->>'blood_type', '')), '');
  v_allergies text := nullif(trim(coalesce(v_child->>'allergies', '')), '');
  v_medical_notes text := nullif(trim(coalesce(v_child->>'medical_notes', '')), '');
  v_special_notes text := nullif(trim(coalesce(v_child->>'special_notes', '')), '');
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
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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

  -- ── CREATE modu: §6.3 limiti + insert ──────────────────────────────
  --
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
      organization_id, class_id, first_name, last_name, birth_date, gender,
      blood_type, allergies, medical_notes, special_notes, status, photo_consent
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender,
      v_blood_type, v_allergies, v_medical_notes, v_special_notes, v_status, v_photo_consent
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
      blood_type = v_blood_type,
      allergies = v_allergies,
      medical_notes = v_medical_notes,
      special_notes = v_special_notes,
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
      -- guardian_id doluysa AYNI ORG'daki mevcut (silinmemiş) veli olmalı.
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
-- 3. set_child_photo(p_child_id uuid, p_photo_url text) returns void
--
-- NOT: guard, çocuğun org'unu bir alt-sorguyla alıp current_role'e VERİYOR
-- (rowtype önce çekilip "not found" ayrı kontrol edilmiyor) — böylece
-- bilinmeyen/başka-org'a ait p_child_id de current_role(null/yabancı-org)
-- NULL döndüğü için doğal biçimde coalesce fail-closed guard'a düşüp
-- 'yetkisiz' veriyor (brief'te ayrı bir "bulunamadı" kodu tanımlanmadı).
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

  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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

-- ════════════════════════════════════════════════════════════════════
-- 4. soft_delete_child(p_child_id uuid) returns void — status DEĞİŞMEZ.
-- ════════════════════════════════════════════════════════════════════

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

  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  update children set deleted_at = now() where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.deleted', 'child', p_child_id, '{}'::jsonb);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. child-photos bucket (PRIVATE) + storage policy'leri.
--    Yol: {organization_id}/{child_id}/foto.<ext>.
--    SELECT: owner/admin VEYA çocuğu-görme-yetkili teacher.
--    INSERT/UPDATE/DELETE: yalnız owner/admin (folder1 org'unda).
--    coalesce fail-closed kalıbı (A7 dersi) — current_role NULL dönerse
--    (üye değil/askıda) satır her koşulda reddedilir.
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public)
values ('child-photos', 'child-photos', false)
on conflict (id) do nothing;

create policy "child_photos_select" on storage.objects
  for select using (
    bucket_id = 'child-photos'
    and (
      coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
    )
  );

create policy "child_photos_insert" on storage.objects
  for insert with check (
    bucket_id = 'child-photos'
    and coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
  );

create policy "child_photos_update" on storage.objects
  for update using (
    bucket_id = 'child-photos'
    and coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
  );

create policy "child_photos_delete" on storage.objects
  for delete using (
    bucket_id = 'child-photos'
    and coalesce(public.current_role((storage.foldername(name))[1]::uuid), '') in ('owner','admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- 6. Yetkiler (§7 kuralı): 3 fonksiyon yalnız authenticated + service_role
--    EXECUTE alır (anon YOK). Trigger fonksiyonuna grant gerekmez.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.set_child_photo(uuid, text) from public;
revoke execute on function public.soft_delete_child(uuid) from public;

grant execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;
grant execute on function public.set_child_photo(uuid, text) to authenticated, service_role;
grant execute on function public.soft_delete_child(uuid) to authenticated, service_role;
