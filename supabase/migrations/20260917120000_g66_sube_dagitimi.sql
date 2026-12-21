-- G66 Dalga A — şube dağıtımı: üç DEFINER RPC.
-- Spec: docs/superpowers/specs/2026-09-17-g66-sube-dagitimi-design.md §3.
-- Plan: docs/superpowers/plans/2026-09-17-g66-sube-dagitimi.md "Dalga A".
-- Geri alma (rollback):
--   drop function if exists public.get_distribution_roster(jsonb);
--   drop function if exists public.save_distribution(jsonb);
--   drop function if exists public.apply_distribution(jsonb);
--
-- Öneri istemcide üretilir (packages/shared, saf modül — Dalga B); burada
-- YALNIZ okuma (roster), taslak yazma (save) ve kesin uygulama (apply) var.
-- `distributions` şeması + RLS (yalnız select, owner/admin) 20260803110000
-- ve 20260808120000'de zaten var — bu migration o tabloya DOKUNMAZ, yalnız
-- SECURITY DEFINER fonksiyonlarla üstünden yazar (RLS'yi atlar, kendi kapı
-- sırasını uygular). Kapı sırası HER ÜÇ fonksiyonda AYNI: organization_id
-- null → 'gecersiz_girdi'; class.manage yok → 'yetkisiz'; aktif abonelik
-- yok → 'abonelik_yok' (fail-closed coalesce(current_role) — Aşama 7 dersi;
-- `not in (select` YOK, yalnız pozitif `in (select` + `not exists`).
--
-- Yaş grubu kısıtı (K2 sert kural, F2): `age_group` sütunu
-- `^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*ya[sş]\s*$` (büyük/küçük harf duyarsız)
-- deseniyle eşleşmiyorsa (ör. 'karışık', null) YAŞ KISITI YOK sayılır —
-- apply_distribution içinde bu desen TEK literal olarak (parite literali,
-- packages/shared/src/yas-grubu.ts ile eşlenir) `regexp_match(age_group,
-- E'…')` çağrısında kullanılır: dönüş `text[]` NULL ise desen eşleşmedi
-- (yaş kısıtı yok), doluysa `[1]`/`[2]` min/maks sınırlarıdır — AYRI bir
-- `substring(... from ...)` varlık kontrolü GEREKMEZ (Dalga A'nın iki çağrılı
-- hâli B0'da tek çağrıya indirildi, plan Dalga B "B0" maddesi).
--
-- apply_distribution atomik: TÜM erişim/kapasite/yaş doğrulaması yazmadan
-- ÖNCE biter (herhangi bir raise transaction'ı geri alır); yalnız GERÇEKTEN
-- değişen çocuklar (`is distinct from`) update edilir. Denetim: TEK özet
-- `distribution.applied` (sayılar; ad/soyad YOK — veri minimizasyonu) +
-- değişen HER çocuk için `child.class_assigned` (diff yalnız class_id
-- eski/yeni, PII YOK).

-- ════════════════════════════════════════════════════════════════════
-- 1. get_distribution_roster(p jsonb) — STABLE DEFINER.
--    p = {organization_id, academic_year, location_id?}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_distribution_roster(p jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_loc uuid;
  v_year text := nullif(trim(coalesce(p->>'academic_year', '')), '');
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_loc := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'class.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
  if v_year is null or v_year !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- Erişilemeyen kampüs: fail-closed `not exists` (Aşama 7 dersi — `not in
  -- (select` KULLANILMAZ).
  if v_loc is not null and not exists (
    select 1 from public.current_location_ids(v_org) x where x = v_loc
  ) then
    raise exception 'yetkisiz';
  end if;

  return jsonb_build_object(
    'cocuklar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'child_id', ch.id,
        'first_name', ch.first_name,
        'last_name', ch.last_name,
        'birth_date', ch.birth_date,
        'gender', ch.gender,
        'class_id', ch.class_id,
        'special_education', ch.special_education,
        'family_key', (
          -- PostgreSQL'de min(uuid) YOK (G64 dersi) → sıralı array'in ilki.
          select (array_agg(cg.guardian_id order by cg.guardian_id))[1]
          from child_guardians cg
          where cg.child_id = ch.id)
      ) order by ch.last_name, ch.first_name)
      from children ch
      where ch.organization_id = v_org
        and ch.status = 'active'
        and ch.deleted_at is null
        and ch.location_id in (select public.current_location_ids(v_org))
        and (v_loc is null or ch.location_id = v_loc)
    ), '[]'::jsonb),
    'siniflar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id,
        'name', c.name,
        'capacity', c.capacity,
        'age_group', c.age_group,
        'academic_year', c.academic_year,
        'location_id', c.location_id,
        'shift', c.shift,
        'mevcut', (
          select count(*) from children c2
          where c2.class_id = c.id and c2.status = 'active' and c2.deleted_at is null)
      ) order by c.name)
      from classes c
      where c.organization_id = v_org
        and c.deleted_at is null
        and c.academic_year = v_year
        and c.location_id in (select public.current_location_ids(v_org))
        and (v_loc is null or c.location_id = v_loc)
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_distribution_roster(jsonb) from public;
revoke execute on function public.get_distribution_roster(jsonb) from anon;
revoke execute on function public.get_distribution_roster(jsonb) from authenticated;
grant  execute on function public.get_distribution_roster(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_distribution(p jsonb) — DEFINER (taslak oluştur/güncelle).
--    p = {organization_id, id?, title, period, criteria, result, result_hash}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_distribution(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_title text := trim(coalesce(p->>'title', ''));
  v_period text := nullif(trim(coalesce(p->>'period', '')), '');
  v_hash text := coalesce(p->>'result_hash', '');
  v_criteria jsonb := p->'criteria';
  v_result jsonb := p->'result';
  v_seed text;
  v_row_org uuid;
  v_row_status text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_id := nullif(p->>'id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'class.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if length(v_title) < 1 or length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- Şekil doğrulaması jsonb_typeof + coalesce: anahtar yoksa jsonb_typeof
  -- NULL döner, NULL <> 'array' de NULL'a çöker → coalesce ile fail-closed
  -- (Aşama 7 dersi, aynen import_children).
  if coalesce(jsonb_typeof(v_criteria), '') <> 'object'
     or coalesce(jsonb_typeof(v_criteria->'class_ids'), '') <> 'array'
     or coalesce(jsonb_typeof(v_criteria->'kurallar'), '') <> 'object'
     or coalesce(jsonb_typeof(v_criteria->'mod'), '') <> 'string'
     or coalesce(jsonb_typeof(v_criteria->'seed'), '') <> 'string'
  then
    raise exception 'gecersiz_girdi';
  end if;
  v_seed := v_criteria->>'seed';
  if v_seed !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- B0-b: `location_id` null ya da uuid metni olmalı (Dalga A "K1"'i
  -- genişletir — Opus bulgusu). Geçersiz metin uuid'e cast edilemezse
  -- `invalid_text_representation` yakalanır (fail-closed, Aşama 7 kalıbı).
  if coalesce(jsonb_typeof(v_criteria->'location_id'), 'null') not in ('null', 'string') then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(v_criteria->'location_id') = 'string' then
    begin
      perform (v_criteria->>'location_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  -- B0-b: `referans_tarihi` (`YYYY-MM-DD`) — apply_distribution kendi
  -- referansını `period`'dan türetir (değişmedi); burada yalnız taslağın
  -- öneri üretiminde kullandığı referansın ŞEKLİ doğrulanır (Opus bulgusu).
  if coalesce(jsonb_typeof(v_criteria->'referans_tarihi'), '') <> 'string'
     or (v_criteria->>'referans_tarihi') !~ '^\d{4}-\d{2}-\d{2}$'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if coalesce(jsonb_typeof(v_result), '') <> 'object'
     or coalesce(jsonb_typeof(v_result->'yerlesen'), '') <> 'array'
     or coalesce(jsonb_typeof(v_result->'yerlesemeyen'), '') <> 'array'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_id is not null then
    select organization_id, status into v_row_org, v_row_status
    from distributions where id = v_id;

    if v_row_org is null or v_row_org <> v_org then
      raise exception 'gecersiz_girdi';
    end if;
    if v_row_status = 'applied' then
      raise exception 'gecersiz_durum';
    end if;

    update distributions set
      title = v_title,
      period = v_period,
      criteria = v_criteria,
      seed = v_seed,
      result = v_result,
      result_hash = v_hash
    where id = v_id;
  else
    insert into distributions (
      organization_id, period, title, criteria, seed, status, result, result_hash, created_by
    ) values (
      v_org, v_period, v_title, v_criteria, v_seed, 'draft', v_result, v_hash, auth.uid()
    )
    returning id into v_id;
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

revoke execute on function public.save_distribution(jsonb) from public;
revoke execute on function public.save_distribution(jsonb) from anon;
revoke execute on function public.save_distribution(jsonb) from authenticated;
grant  execute on function public.save_distribution(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. apply_distribution(p jsonb) — DEFINER (kesin uygulama).
--    p = {organization_id, id}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.apply_distribution(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_dist_id uuid;
  v_dist_org uuid;
  v_dist_status text;
  v_dist_period text;
  v_dist_criteria jsonb;
  v_dist_result jsonb;
  v_yerlesen jsonb;
  v_referans date;
  v_entry jsonb;
  v_child_id uuid;
  v_class_id uuid;
  v_child_loc uuid;
  v_class_loc uuid;
  v_class_year text;
  v_class_cap int;
  v_bounds text[];
  v_min_age int;
  v_max_age int;
  v_child_birth date;
  v_child_age int;
  v_target record;
  v_updated jsonb;
  v_yerlesen_count int;
  v_degisen_count int;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_id := nullif(p->>'id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'class.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
  if v_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Aynı org için eşzamanlı uygulama koşusu kilitlenir (org+':distribution').
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':distribution'));

  select id, organization_id, status, period, criteria, result
    into v_dist_id, v_dist_org, v_dist_status, v_dist_period, v_dist_criteria, v_dist_result
  from distributions where id = v_id;

  if v_dist_id is null or v_dist_org <> v_org then
    raise exception 'gecersiz_girdi';
  end if;
  if v_dist_status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  v_yerlesen := coalesce(v_dist_result->'yerlesen', '[]'::jsonb);
  if jsonb_typeof(v_yerlesen) <> 'array' then
    raise exception 'gecersiz_girdi';
  end if;

  -- B0-c: `yerlesen` içinde aynı child_id iki kez geçemez (hiçbir yazma
  -- olmadan, en erken noktada reddedilir) — mükerrer satır iki hareketin
  -- birbirini geçersiz kılmasına ya da kapasite sayımının çift saymasına
  -- yol açardı.
  if (select count(distinct e->>'child_id') from jsonb_array_elements(v_yerlesen) e)
     <> jsonb_array_length(v_yerlesen)
  then
    raise exception 'gecersiz_girdi';
  end if;

  v_referans := to_date(split_part(v_dist_period, '-', 1) || '-09-01', 'YYYY-MM-DD');

  -- ── (a) Çocuk/sınıf erişim doğrulaması — HİÇBİR yazma bundan önce ───
  for v_entry in select * from jsonb_array_elements(v_yerlesen) loop
    begin
      v_child_id := (v_entry->>'child_id')::uuid;
      v_class_id := (v_entry->>'class_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if v_child_id is null or v_class_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select location_id into v_child_loc from children
    where id = v_child_id and organization_id = v_org
      and status = 'active' and deleted_at is null;
    if not found or not exists (
      select 1 from public.current_location_ids(v_org) x where x = v_child_loc
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    select location_id, academic_year into v_class_loc, v_class_year from classes
    where id = v_class_id and organization_id = v_org and deleted_at is null;
    if not found or v_class_year <> v_dist_period or v_class_loc <> v_child_loc
       or not exists (
         select 1 from public.current_location_ids(v_org) x where x = v_class_loc
       )
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- ── (b) Kapasite doğrulaması — hedef sınıf başına, uygulama SONRASI
  --        projeksiyon: (mevcut aktif, hareket edenler HARİÇ) + (bu sınıfa
  --        yönelen hareketler). `not in (select` YASAK → `not exists`.
  for v_target in
    select tc.class_id,
      (select count(*) from children ch
        where ch.class_id = tc.class_id and ch.status = 'active' and ch.deleted_at is null
          and not exists (
            select 1 from jsonb_array_elements(v_yerlesen) m
            where (m->>'child_id')::uuid = ch.id))
      + (select count(*) from jsonb_array_elements(v_yerlesen) m2
          where (m2->>'class_id')::uuid = tc.class_id) as yeni_sayi
    from (select distinct (e->>'class_id')::uuid as class_id from jsonb_array_elements(v_yerlesen) e) tc
  loop
    select capacity into v_class_cap from classes where id = v_target.class_id;
    if v_class_cap is not null and v_target.yeni_sayi > v_class_cap then
      raise exception 'kapasite_asimi';
    end if;
  end loop;

  -- ── (c) Yaş grubu doğrulaması (K2 sert kural; F2 deseni AYNEN) ──────
  for v_entry in select * from jsonb_array_elements(v_yerlesen) loop
    v_child_id := (v_entry->>'child_id')::uuid;
    v_class_id := (v_entry->>'class_id')::uuid;

    select regexp_match(age_group, E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$')
      into v_bounds
    from classes where id = v_class_id;

    if v_bounds is not null then
      v_min_age := v_bounds[1]::int;
      v_max_age := v_bounds[2]::int;
      select birth_date into v_child_birth from children where id = v_child_id;
      v_child_age := extract(year from age(v_referans, v_child_birth))::int;
      if v_child_age < v_min_age or v_child_age > v_max_age then
        raise exception 'yas_grubu_uyumsuz';
      end if;
    end if;
    -- age_group null ya da desenle eşleşmiyorsa (ör. 'karışık') YAŞ KISITI
    -- YOK — hiçbir kontrol uygulanmaz (spec F2).
  end loop;

  -- ── Yazma — yalnız GERÇEKTEN değişen çocuklar ───────────────────────
  with movements as (
    select
      (e->>'child_id')::uuid as child_id,
      (e->>'class_id')::uuid as new_class_id,
      (select class_id from children c2 where c2.id = (e->>'child_id')::uuid) as old_class_id
    from jsonb_array_elements(v_yerlesen) e
  ),
  to_update as (
    select * from movements where new_class_id is distinct from old_class_id
  ),
  updated as (
    update children ch
    set class_id = tu.new_class_id
    from to_update tu
    where ch.id = tu.child_id
    returning ch.id as child_id, tu.old_class_id, tu.new_class_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'child_id', child_id,
           'class_id_eski', old_class_id,
           'class_id_yeni', new_class_id)), '[]'::jsonb),
         count(*)
    into v_updated, v_degisen_count
  from updated;

  v_yerlesen_count := jsonb_array_length(v_yerlesen);

  update distributions set status = 'applied', applied_at = now() where id = v_id;

  -- Özet kayıt: sayılar + mod. Ad/soyad/PII YAZILMAZ (veri minimizasyonu).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'distribution.applied', 'distribution', v_id,
          jsonb_build_object('yerlesen', v_yerlesen_count, 'degisen', v_degisen_count,
                              'mod', v_dist_criteria->>'mod'));

  -- Değişen HER çocuk için ayrı kayıt: diff yalnız class_id eski/yeni.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  select v_org, auth.uid(), 'child.class_assigned', 'child', (d->>'child_id')::uuid,
         jsonb_build_object('distribution_id', v_id,
                             'class_id_eski', d->'class_id_eski',
                             'class_id_yeni', d->'class_id_yeni')
  from jsonb_array_elements(v_updated) d;

  return jsonb_build_object('yerlesen', v_yerlesen_count, 'degisen', v_degisen_count);
end;
$$;

revoke execute on function public.apply_distribution(jsonb) from public;
revoke execute on function public.apply_distribution(jsonb) from anon;
revoke execute on function public.apply_distribution(jsonb) from authenticated;
grant  execute on function public.apply_distribution(jsonb) to authenticated;
