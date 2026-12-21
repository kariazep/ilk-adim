-- G66 Dalga D-1 / T-3 — apply_distribution sayaç tanımı düzeltmesi.
-- Spec: docs/superpowers/specs/2026-09-17-g66-sube-dagitimi-design.md §3.
-- Plan: docs/superpowers/plans/2026-09-17-g66-sube-dagitimi.md "Dalga D-1".
-- Geri alma (rollback):
--   20260917120000_g66_sube_dagitimi.sql içindeki apply_distribution
--   tanımını yeniden çalıştır.
--
-- Ne/neden: sunucu sayaçları istemci onay metniyle AYNI tanıma çekiliyor —
-- yerlesen = sınıfsızdan sınıfa (old_class_id NULL), degisen = sınıftan
-- BAŞKA bir sınıfa (old_class_id NOT NULL). Önceki tanım `yerlesen`i
-- `result.yerlesen` dizisinin UZUNLUĞU (yeniden_dengele'de değişmeyenleri de
-- sayar) ve `degisen`i yazılan HER satır (null→sınıf DAHİL) olarak
-- hesaplıyordu — bu yüzden onay diyaloğu ("0 öğrencinin sınıfı değişecek")
-- ile sonuç ekranı ("7 öğrencinin sınıfı değişti") tutarsız görünüyordu
-- (Fable görsel turu T-3). Fonksiyon gövdesi HEAD'den (20260917120000,
-- satır 272-480) BİREBİR kopyalanır; TEK davranış değişikliği aşağıdaki
-- `updated` CTE'sinin ÜZERİNDEN yapılan tek select'te iki `count(*) filter`
-- ile v_yerlesen_count/v_degisen_count hesaplanması ve eski
-- `v_yerlesen_count := jsonb_array_length(v_yerlesen);` atamasının
-- kaldırılmasıdır. Audit diff (`distribution.applied` → {yerlesen, degisen,
-- mod}) ve dönüş `{yerlesen, degisen}` anahtarları AYNEN korunur.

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
  -- D-1/T-3: yerlesen = sınıfsızdan sınıfa (old_class_id NULL), degisen =
  -- sınıftan BAŞKA bir sınıfa (old_class_id NOT NULL) — onay metniyle
  -- (use-dagitim.ts#degisenSayisi) AYNI tanım.
  select coalesce(jsonb_agg(jsonb_build_object(
           'child_id', child_id,
           'class_id_eski', old_class_id,
           'class_id_yeni', new_class_id)), '[]'::jsonb),
         count(*) filter (where old_class_id is null),
         count(*) filter (where old_class_id is not null)
    into v_updated, v_yerlesen_count, v_degisen_count
  from updated;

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
