-- Yoklama yazma yolu: attendance.status CHECK kısıtı + save_attendance RPC.
-- Kaynak: teknik-mimari.md §11.2 #12 ("anında upsert"), Aşama 9 Görev 2 brief'i.

-- Aşama 9 (Hafta-10): yoklama yazma yolu — §11.2 #12 "anında upsert".
alter table attendance
  add constraint attendance_status_check
  check (status in ('present','absent','late','excused'));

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
