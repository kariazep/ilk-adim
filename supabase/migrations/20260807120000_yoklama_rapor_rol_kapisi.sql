-- v1.1 sertleştirme paketi Görev 3 — save_attendance + save_daily_reports'a
-- açık current_role kapısı (derinlemesine savunma). Kaynak: .superpowers/sdd/
-- 2026-08-06-v1-1-sertlestirme-paketi/task-3-brief.md (Adım 1 AYNEN) +
-- kaynak gövdeler: 20260730200000_attendance.sql (save_attendance),
-- 20260731100000_daily_reports.sql (save_daily_reports) — AYNEN kopyalanıp
-- YALNIZ declare'a `v_role text;` eklendi ve classes-görünürlük guard'ının
-- HEMEN ÖNCESİNE aşağıdaki rol-kapısı bloğu konuldu.
--
-- NEDEN (D2-14b takip görevi): 20260805150000_veli_sinif_rls.sql'den
-- (classes_guardian_select) SONRA parent kendi çocuğunun şubesini classes
-- SELECT altında GÖRÜR hale geldi — save_attendance/save_daily_reports'un
-- "sınıf çağırana görünür mü" ön-kontrolü (bilerek SECURITY INVOKER, classes_
-- select'e yaslanır) artık parent için de GEÇİYOR; RPC bu durumda kendi temiz
-- 'yetkisiz' istisnasını atmak yerine attendance_insert/daily_reports_insert
-- RLS politikasının ham 42501 hatasına düşüyordu (bilgi sızdırmaz ama tek
-- katmanlı savunma — RLS DEVRE DIŞI kalsa/yanlış yazılsa arka planda hiçbir
-- ikinci kontrol yok). Bu migration RLS'in AYNI KALMASINI (hâlâ devrede,
-- teacher-kendi-sınıf iznini RLS verir) sağlarken, rol dışı çağıranı
-- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür — dış
-- sözleşme (literal) DEĞİŞMEZ, yalnız parent artık ham 42501 yerine temiz
-- 'yetkisiz' görür (kabul edilebilir/istenen iyileşme, brief AYNEN).
--
-- Diğer TÜM davranış (doğrulama sırası, upsert, yayın kuralı, grant düzeni)
-- DEĞİŞMEDİ. Kaynak dosyalar (20260730200000/20260731100000) DÜZENLENMEDİ.

-- ════════════════════════════════════════════════════════════════════
-- save_attendance — kaynak: 20260730200000_attendance.sql AYNEN.
-- ════════════════════════════════════════════════════════════════════

-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher yalnız
-- kendi sınıfına yazabilir (03_operations politikaları). Bu fonksiyon İŞ KURALI
-- katmanıdır: doğrulama + tutarlılık + toplu upsert tek transaction (§4 işbölümü).
create or replace function public.save_attendance(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
  v_class uuid;
  v_date date;
  v_role text;
  v_entry jsonb;
  v_child uuid;
  v_status text;
  v_picked_up uuid;
  v_check_in timestamptz;
  v_check_out timestamptz;
  v_seen_children uuid[] := '{}';
  v_count integer := 0;
begin
  -- Bozuk biçimli uuid/tarih (22P02/22007/22008) ham hata olarak sızmasın —
  -- iş kuralı sözleşmesi (Global Kısıtlar: SQL raise exception '<literal>')
  -- her zaman üstündür; hakemlik düzeltmesi (bkz. rapor Görev 2 EK).
  begin
    v_org := (p->>'organization_id')::uuid;
    v_class := (p->>'class_id')::uuid;
    v_date := (p->>'date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    -- Bozuk biçimli child_id/picked_up_by/check_in_at/check_out_at → gecersiz_girdi
    -- (sınıf kontrolünden SONRAKİ yol da dahil — hakemlik düzeltmesi).
    begin
      v_child := (v_entry->>'child_id')::uuid;
      v_status := v_entry->>'status';
      v_picked_up := (v_entry->>'picked_up_by')::uuid;
      v_check_in := (v_entry->>'check_in_at')::timestamptz;
      v_check_out := (v_entry->>'check_out_at')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      raise exception 'gecersiz_girdi';
    end;

    if v_child is null or v_status is null
       or v_status not in ('present','absent','late','excused') then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: iyi biçimli bir yoklama listesinde çocuk tekildir —
    -- aksi halde dönüş değeri ("yazılan satır sayısı" sözleşmesi) yanlış
    -- sayılır (upsert aynı satırı ikinci kez "yazar" gibi sayardı; hakemlik
    -- düzeltmesi).
    if v_child = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child);

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    if v_picked_up is not null and not exists (
      select 1 from child_guardians
      where child_id = v_child and guardian_id = v_picked_up
        and organization_id = v_org and can_pickup = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    insert into attendance (organization_id, child_id, class_id, date, status,
                            check_in_at, check_out_at, picked_up_by, note, recorded_by)
    values (v_org, v_child, v_class, v_date, v_status,
            v_check_in, v_check_out,
            v_picked_up,
            nullif(trim(coalesce(v_entry->>'note','')), ''),
            auth.uid())
    on conflict (child_id, date) do update set
      status = excluded.status,
      class_id = excluded.class_id,
      check_in_at = excluded.check_in_at,
      check_out_at = excluded.check_out_at,
      picked_up_by = excluded.picked_up_by,
      note = excluded.note,
      recorded_by = excluded.recorded_by;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.save_attendance(jsonb) from public;
grant execute on function public.save_attendance(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- save_daily_reports — kaynak: 20260731100000_daily_reports.sql AYNEN.
-- ════════════════════════════════════════════════════════════════════

-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher
-- yalnız kendi sınıfına (current_teacher_child_ids() üzerinden) yazabilir
-- (daily_reports_insert/update politikaları, 03_operations). Bu fonksiyon
-- İŞ KURALI katmanıdır: alan doğrulaması + yayın kuralı + toplu upsert tek
-- transaction (§4 işbölümü) — save_attendance ile aynı işbölümü.
create or replace function public.save_daily_reports(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
  v_class uuid;
  v_date date;
  v_role text;
  v_entry jsonb;
  v_child uuid;
  v_mood text;
  v_meals jsonb;
  v_meal_key text;
  v_meal_val text;
  v_nap_start time;
  v_nap_end time;
  v_toilet jsonb;
  v_toilet_count int;
  v_toilet_notes text;
  v_activities text;
  v_teacher_note text;
  v_photo_urls jsonb;
  v_photo_elem jsonb;
  v_photo_text text;
  v_photo_arr text[];
  v_publish boolean;
  v_seen_children uuid[] := '{}';
  v_count integer := 0;
begin
  -- Bozuk biçimli uuid/tarih (22P02/22007/22008) ham hata olarak sızmasın —
  -- iş kuralı sözleşmesi (Global Kısıtlar: SQL raise exception '<literal>')
  -- her zaman üstündür (A9 dersi AYNEN).
  begin
    v_org := (p->>'organization_id')::uuid;
    v_class := (p->>'class_id')::uuid;
    v_date := (p->>'date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    -- Bozuk biçimli child_id → gecersiz_girdi (sınıf kontrolünden SONRAKİ
    -- yol da dahil — A9 hakemlik düzeltmesiyle aynı ilke).
    begin
      v_child := (v_entry->>'child_id')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_child is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: iyi biçimli bir rapor listesinde çocuk tekildir —
    -- aksi halde dönüş değeri ("yazılan satır sayısı" sözleşmesi) yanlış
    -- sayılır (A9 dersi AYNEN).
    if v_child = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child);

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    -- mood: fonksiyon seviyesinde de doğrulanır (CHECK kısıtı son savunma hattı).
    v_mood := v_entry->>'mood';
    if v_mood is not null and v_mood not in ('happy','normal','sad','sick') then
      raise exception 'gecersiz_girdi';
    end if;

    -- meals: yalnız ('breakfast','lunch','snack') anahtarları OLABİLİR ve
    -- değerleri ('all','some','none') İÇİNDE OLMALI; bilinmeyen anahtar da reddedilir.
    v_meals := coalesce(v_entry->'meals', '{}'::jsonb);
    if jsonb_typeof(v_meals) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    for v_meal_key, v_meal_val in select key, value from jsonb_each_text(v_meals) loop
      if v_meal_key not in ('breakfast','lunch','snack')
         or v_meal_val not in ('all','some','none') then
        raise exception 'gecersiz_girdi';
      end if;
    end loop;

    -- nap_start/nap_end: time cast'i sarmalı blokta; nap_end < nap_start → gecersiz_girdi.
    begin
      v_nap_start := nullif(v_entry->>'nap_start', '')::time;
      v_nap_end := nullif(v_entry->>'nap_end', '')::time;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_nap_start is not null and v_nap_end is not null and v_nap_end < v_nap_start then
      raise exception 'gecersiz_girdi';
    end if;

    -- toilet: 'count' varsa int 0..20; 'notes' varsa ≤200 karakter.
    v_toilet := coalesce(v_entry->'toilet', '{}'::jsonb);
    if jsonb_typeof(v_toilet) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      v_toilet_count := nullif(v_toilet->>'count', '')::int;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_toilet_count is not null and (v_toilet_count < 0 or v_toilet_count > 20) then
      raise exception 'gecersiz_girdi';
    end if;
    v_toilet_notes := nullif(trim(coalesce(v_toilet->>'notes', '')), '');
    if v_toilet_notes is not null and length(v_toilet_notes) > 200 then
      raise exception 'gecersiz_girdi';
    end if;

    -- activities / teacher_note: ≤2000 karakter (trim sonrası; nullif '').
    v_activities := nullif(trim(coalesce(v_entry->>'activities', '')), '');
    if v_activities is not null and length(v_activities) > 2000 then
      raise exception 'gecersiz_girdi';
    end if;
    v_teacher_note := nullif(trim(coalesce(v_entry->>'teacher_note', '')), '');
    if v_teacher_note is not null and length(v_teacher_note) > 2000 then
      raise exception 'gecersiz_girdi';
    end if;

    -- photo_urls: jsonb dizi ≤3; HER eleman text ve
    -- (v_org::text || '/' || v_child::text || '/') ÖNEKİYLE başlamalı
    -- (cross-org/cross-child yol enjeksiyonu reddi).
    v_photo_urls := coalesce(v_entry->'photo_urls', '[]'::jsonb);
    if jsonb_typeof(v_photo_urls) is distinct from 'array'
       or jsonb_array_length(v_photo_urls) > 3 then
      raise exception 'gecersiz_girdi';
    end if;
    v_photo_arr := '{}'::text[];
    for v_photo_elem in select * from jsonb_array_elements(v_photo_urls) loop
      if jsonb_typeof(v_photo_elem) is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_photo_text := v_photo_elem #>> '{}';
      if v_photo_text is null or not starts_with(v_photo_text, v_org::text || '/' || v_child::text || '/') then
        raise exception 'gecersiz_girdi';
      end if;
      v_photo_arr := array_append(v_photo_arr, v_photo_text);
    end loop;

    -- publish: bozuk biçimli değer de sarmalı cast kuralına tabi.
    begin
      v_publish := coalesce((v_entry->>'publish')::boolean, false);
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    insert into daily_reports (
      organization_id, child_id, date, mood, meals, nap_start, nap_end, toilet,
      activities, teacher_note, photo_urls, created_by, published_at
    ) values (
      v_org, v_child, v_date, v_mood, v_meals, v_nap_start, v_nap_end, v_toilet,
      v_activities, v_teacher_note, v_photo_arr, auth.uid(),
      case when v_publish then now() else null end
    )
    on conflict (child_id, date) do update set
      mood = excluded.mood,
      meals = excluded.meals,
      nap_start = excluded.nap_start,
      nap_end = excluded.nap_end,
      toilet = excluded.toilet,
      activities = excluded.activities,
      teacher_note = excluded.teacher_note,
      photo_urls = excluded.photo_urls,
      created_by = excluded.created_by,
      -- YAYIN TEK YÖNLÜ: taslağa geri dönüş YOK. `daily_reports.published_at`
      -- HEDEF TABLOYA (mevcut/eski satır) niteliktir — `excluded.published_at` DEĞİL.
      published_at = case
        when v_publish then coalesce(daily_reports.published_at, now())
        else daily_reports.published_at
      end;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.save_daily_reports(jsonb) from public;
grant execute on function public.save_daily_reports(jsonb) to authenticated, service_role;
