-- G21 Faz 2-A — şoför yönetimi RPC katmanı: `get_drivers` (liste + maskeli
-- TC kimlik no + türetilmiş rota/evrak alanları), `reveal_driver_national_id`
-- (denetimli açığa çıkarma), `save_driver` (oluştur/güncelle), `set_driver_
-- status` (durum değişimi), `set_driver_document` (evrak toggle). Kaynak:
-- G21 Faz 2-A görev kartı (Opus). İskelet: 20260812170000_g20_kampus_
-- kirilim.sql:260-297 (`get_org_health_roster` — p_location kapısı),
-- 20260812120000_g20_lokasyon_rpc_damga.sql:980-1122 (`save_service_route` —
-- ÜÇ KAPI + FOR UPDATE + lokasyon damgası + telefon regex + uuid-cast guard),
-- 20260805210000_evrak_sema.sql:97-174 (`set_child_document` — upsert +
-- `file_path`'e dokunmama), 20260806190000_iletisim_logu_sema.sql:111-186
-- (`log_communication` — dar RPC + audit + grant bloğu), 20260805170000_
-- saglik_rpc.sql:245-312 (`get_child_health_summary` — maskeli/rol-dallı
-- dönüş).
--
-- Bu migration HİÇBİR tabloya/kısıta/policy'ye/grant'a dokunmaz — yalnız BEŞ
-- YENİ fonksiyon + grant'ları kurar. `service_routes`/`staff_members`/
-- `drivers` şeması (20260813100000) ve backfill'i (20260813110000) AYNEN
-- kalır. Atama/rota RPC'leri (`assign_route_driver`/`unassign_route_driver`/
-- `save_service_route` güncellemesi/`get_child_route_info`) BU KARTTA YOK —
-- sonraki kartın işi.
--
-- ORTAK SÖZLEŞMELER (beş fonksiyonun HEPSİNDE): `language plpgsql security
-- definer set search_path = public`; hata literalleri yalnız `yetkisiz` /
-- `gecersiz_girdi` / `gecersiz_durum` / `abonelik_yok` (→ P0001); rol kapısı
-- `role_can(v_role, 'transport.manage')` — YENİ izin anahtarı AÇILMAZ,
-- Faz 1'in RLS'inde zaten kullanılan anahtar yeniden kullanılır (tek dal:
-- owner/admin, teacher'a şoför erişimi hiç yok). Abonelik kapısı yalnız YAZAN
-- üç fonksiyonda (`save_driver`/`set_driver_status`/`set_driver_document`) —
-- OKUYAN ikisinde (`get_drivers`/`reveal_driver_national_id`) YOKTUR:
-- `get_org_health_roster`/`get_finance_summary`/`get_child_health_summary`
-- emsali (salt-okuma kota tüketmez); `reveal_driver_national_id` audit
-- YAZSA da özünde bir okumadır — aboneliği bitmiş bir okulun KVKK kaydını
-- (kendi verisini) görememesi yanlış olurdu, bu yüzden bilinçli olarak
-- abonelik kapısından MUAF tutuldu.
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.set_driver_document(uuid, uuid, text, boolean);
--   drop function if exists public.set_driver_status(uuid, uuid, text);
--   drop function if exists public.save_driver(uuid, uuid, jsonb);
--   drop function if exists public.reveal_driver_national_id(uuid, uuid);
--   drop function if exists public.get_drivers(uuid, uuid);

-- ════════════════════════════════════════════════════════════════════
-- 1. get_drivers(p_org, p_location default null) — liste okuma. TC kimlik
--    no'nun HAM hâli dönüş listesinde YOKTUR, yalnız maskeli
--    `national_id_masked` sütunu — DEFINER sahibi (fonksiyon sahibi) kolon-
--    seviyesi grant'ı (`drivers`'ın `national_id` grant listesinde
--    OLMAMASI, 20260813100000 bölüm 5) aşar, bu yüzden maskeleme SQL'de
--    yapılır, istemciye ham veri hiç gönderilmeden — istemcide maskeleme
--    YANLIŞ olurdu (ham veri ağa çıkardı).
-- ════════════════════════════════════════════════════════════════════

create function public.get_drivers(p_org uuid, p_location uuid default null)
returns table (
  id uuid, location_id uuid, staff_id uuid, name text,
  national_id_masked text, birth_date date, phone text, address text,
  photo_path text, license_class text, license_no text, license_expires_at date,
  src_no text, src_expires_at date, psycho_expires_at date,
  health_report_date date, criminal_record_date date, company text,
  contract_start date, contract_end date, status text, notes text,
  route_names text[], submitted_doc_types text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- p_location kapısı (kirilim.sql:294-297 AYNEN): çağıranın ZATEN
  -- erişemediği bir kampüs istenirse erken 'yetkisiz'.
  if p_location is not null and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    d.id, d.location_id, d.staff_id, d.name,
    case when d.national_id is null then null
         else substr(d.national_id, 1, 3) || '*****' || right(d.national_id, 2) end,
    d.birth_date, d.phone, d.address,
    d.photo_path, d.license_class, d.license_no, d.license_expires_at,
    d.src_no, d.src_expires_at, d.psycho_expires_at,
    d.health_report_date, d.criminal_record_date, d.company,
    d.contract_start, d.contract_end, d.status, d.notes,
    -- route_names: yalnız AÇIK atamalar (unassigned_at is null) — kapatılmış
    -- geçmiş atamalar listede görünmez.
    (select coalesce(array_agg(r.name order by r.name), '{}'::text[])
       from driver_route_assignments a
       join service_routes r on r.id = a.route_id
      where a.driver_id = d.id and a.unassigned_at is null),
    -- submitted_doc_types: yalnız is_submitted=true olan evrak türleri.
    (select coalesce(array_agg(dd.doc_type order by dd.doc_type), '{}'::text[])
       from driver_documents dd
      where dd.driver_id = d.id and dd.is_submitted)
  from drivers d
  where d.organization_id = p_org
    and d.location_id in (select public.current_location_ids(p_org))
    and (p_location is null or d.location_id = p_location)
  order by d.name;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. reveal_driver_national_id(p_org, p_driver) — denetimli açığa çıkarma.
--    `stable` İŞARETLENMEZ (audit_log'a YAZIYOR — salt-okuma değil). Önce
--    audit, sonra dönüş: AYNI transaction'da — çağıran rollback ederse
--    ikisi BİRLİKTE döner (atomik "her görüntüleme iz bırakır" garantisi).
--    Bu, kod tabanındaki İLK okuma-olayı (view-event) kaydıdır (G08
--    raporunun 2b önerisi). Diff'te YALNIZ `driver_id` — okunan DEĞER, ad,
--    maske, hiçbir şey daha YAZILMAZ.
-- ════════════════════════════════════════════════════════════════════

create function public.reveal_driver_national_id(p_org uuid, p_driver uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_national_id text;
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Şoför satırı erişim guard'ı: org-korelasyon + lokasyon TEK kontrolde.
  if not exists (
    select 1 from drivers d
    where d.id = p_driver and d.organization_id = p_org
      and d.location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.national_id_viewed', 'driver', p_driver,
          jsonb_build_object('driver_id', p_driver));

  select d.national_id into v_national_id from drivers d
   where d.id = p_driver and d.organization_id = p_org;

  return v_national_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_driver(p_org, p_driver, p_data jsonb) returns uuid — oluştur/
--    güncelle. Kapı sırası KESİN: rol → abonelik → girdi → FK-guard'lar
--    (staffId/locationId) → yazma → audit. `p_data` anahtarları (camelCase):
--    name/nationalId/birthDate/phone/address/licenseClass/licenseNo/
--    licenseExpiresAt/srcNo/srcExpiresAt/psychoExpiresAt/healthReportDate/
--    criminalRecordDate/company/contractStart/contractEnd/status/notes/
--    staffId/locationId. `photo_path` BU RPC'DE YOK (Faz 3 EF'inin işi).
-- ════════════════════════════════════════════════════════════════════

create function public.save_driver(
  p_org uuid,
  p_driver uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_data->>'name', ''));
  v_national_id_text text := nullif(trim(coalesce(p_data->>'nationalId', '')), '');
  v_phone_text text := nullif(trim(coalesce(p_data->>'phone', '')), '');
  v_address_text text := nullif(trim(coalesce(p_data->>'address', '')), '');
  v_license_class_text text := nullif(trim(coalesce(p_data->>'licenseClass', '')), '');
  v_license_no_text text := nullif(trim(coalesce(p_data->>'licenseNo', '')), '');
  v_src_no_text text := nullif(trim(coalesce(p_data->>'srcNo', '')), '');
  v_company_text text := nullif(trim(coalesce(p_data->>'company', '')), '');
  v_notes_text text := nullif(trim(coalesce(p_data->>'notes', '')), '');
  v_status_text text := nullif(trim(coalesce(p_data->>'status', '')), '');
  v_status text;
  v_birth_date_text text := nullif(trim(coalesce(p_data->>'birthDate', '')), '');
  v_birth_date date;
  v_license_expires_at_text text := nullif(trim(coalesce(p_data->>'licenseExpiresAt', '')), '');
  v_license_expires_at date;
  v_src_expires_at_text text := nullif(trim(coalesce(p_data->>'srcExpiresAt', '')), '');
  v_src_expires_at date;
  v_psycho_expires_at_text text := nullif(trim(coalesce(p_data->>'psychoExpiresAt', '')), '');
  v_psycho_expires_at date;
  v_health_report_date_text text := nullif(trim(coalesce(p_data->>'healthReportDate', '')), '');
  v_health_report_date date;
  v_criminal_record_date_text text := nullif(trim(coalesce(p_data->>'criminalRecordDate', '')), '');
  v_criminal_record_date date;
  v_contract_start_text text := nullif(trim(coalesce(p_data->>'contractStart', '')), '');
  v_contract_start date;
  v_contract_end_text text := nullif(trim(coalesce(p_data->>'contractEnd', '')), '');
  v_contract_end date;
  v_staff_id_text text := nullif(trim(coalesce(p_data->>'staffId', '')), '');
  v_staff_id uuid;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  v_active_location_count int;
  v_existing drivers%rowtype;
  v_driver_id uuid;
begin
  -- ÜÇ KAPI 1: Rol.
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_service_route'daki abonelik_yok bloğunun
  -- BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_national_id_text is not null and v_national_id_text !~ '^[0-9]{11}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone_text is not null and v_phone_text !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- status ZORUNLU (save_service_route'un `active` alanı AYNEN,
  -- damga.sql:1042-1046): bu bir tam-değiştirme (PUT) sözleşmesidir —
  -- gönderilmeyen bir durum sessizce 'active'e DÜŞEMEZ, çünkü bu
  -- set_driver_status'ın YAZDIĞI durumu (örn. 'inactive') EZER (sadece
  -- telefon güncellemek isteyen bir çağrı pasif şoförü SESSİZCE yeniden
  -- aktifleştirirdi — Opus incelemesi D1).
  if v_status_text is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_status_text not in ('active', 'inactive', 'on_leave') then
    raise exception 'gecersiz_girdi';
  end if;
  v_status := v_status_text;
  if v_notes_text is not null and length(v_notes_text) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_license_class_text is not null and length(v_license_class_text) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_license_no_text is not null and length(v_license_no_text) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_src_no_text is not null and length(v_src_no_text) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_company_text is not null and length(v_company_text) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_address_text is not null and length(v_address_text) > 300 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Tarih alanları — HEPSİ AYNI kalıp (ham 22007/22008 sızdırmadan önce
  -- yakalama, save_service_route'un lokasyon damgası kalıbı AYNEN).
  if v_birth_date_text is not null then
    begin
      v_birth_date := v_birth_date_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_license_expires_at_text is not null then
    begin
      v_license_expires_at := v_license_expires_at_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_src_expires_at_text is not null then
    begin
      v_src_expires_at := v_src_expires_at_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_psycho_expires_at_text is not null then
    begin
      v_psycho_expires_at := v_psycho_expires_at_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_health_report_date_text is not null then
    begin
      v_health_report_date := v_health_report_date_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_criminal_record_date_text is not null then
    begin
      v_criminal_record_date := v_criminal_record_date_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_contract_start_text is not null then
    begin
      v_contract_start := v_contract_start_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_contract_end_text is not null then
    begin
      v_contract_end := v_contract_end_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;
  if v_contract_start is not null and v_contract_end is not null and v_contract_end < v_contract_start then
    raise exception 'gecersiz_girdi';
  end if;

  -- FK-guard: staffId org-korelasyonu (Faz 1 devir notu — ZORUNLU:
  -- `drivers.staff_id`'de çapraz-org bileşik FK YOKTUR, çünkü `staff_
  -- members`'ta `unique(organization_id, id)` bulunmuyor ve mevcut migration
  -- ALTER edilerek eklenemezdi — org sınırını bu RPC kapısı korur).
  if v_staff_id_text is not null then
    if v_staff_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_staff_id := v_staff_id_text::uuid;
    if not exists (select 1 from staff_members
                    where id = v_staff_id and organization_id = p_org) then
      raise exception 'gecersiz_girdi';
    end if;
    -- Kısmi unique (drivers_staff_id_unique_idx) ham 23505 sızdırmadan ÖNCE.
    if exists (select 1 from drivers d where d.staff_id = v_staff_id
                and (p_driver is null or d.id <> p_driver)) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_staff_id := null;
  end if;

  -- FK-guard: locationId damgası (lokasyon damgası ortak bloğu AYNEN,
  -- damga.sql:1069-1082).
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_location_id := null;
  end if;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Çok kampüslü org'da çağıran `locationId` vermek ZORUNDADIR: set_location_
  -- default trigger'ının 3. dalı (kolonlar.sql:124-131) çözemez ve NOT NULL
  -- kısıtı HAM 23502 ile düşerdi — bu, RPC'lerin düz kod sözleşmesini
  -- (yetkisiz|gecersiz_girdi|gecersiz_durum|abonelik_yok) İHLAL eder ve
  -- istemciye şema iç adlarını sızdırırdı. Koşul trigger'ın koşuluyla
  -- BİREBİR aynı tutulur (is_active, count = 1).
  if p_driver is null and v_location_id is null then
    select count(*) into v_active_location_count from locations
     where organization_id = p_org and is_active;
    if v_active_location_count <> 1 then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  if p_driver is null then
    insert into drivers (
      organization_id, location_id, staff_id, name, national_id, birth_date, phone, address,
      license_class, license_no, license_expires_at, src_no, src_expires_at, psycho_expires_at,
      health_report_date, criminal_record_date, company, contract_start, contract_end,
      status, notes, created_by, updated_by
    ) values (
      p_org, v_location_id, v_staff_id, v_name, v_national_id_text, v_birth_date, v_phone_text, v_address_text,
      v_license_class_text, v_license_no_text, v_license_expires_at, v_src_no_text, v_src_expires_at, v_psycho_expires_at,
      v_health_report_date, v_criminal_record_date, v_company_text, v_contract_start, v_contract_end,
      v_status, v_notes_text, auth.uid(), auth.uid()
    )
    returning id into v_driver_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi — FOR UPDATE ile
    -- satır kilidi (save_service_route emsali AYNEN).
    select * into v_existing from drivers
     where id = p_driver and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- MEVCUT satırın lokasyonu da çağıranın kümesinde olmalı (L1 admini
    -- L2'nin şoförünü düzenleyemez) — assign_child_route'un çift kapı ilkesi
    -- AYNEN.
    if v_existing.location_id not in (select public.current_location_ids(p_org)) then
      raise exception 'yetkisiz';
    end if;

    update drivers set
      staff_id = v_staff_id,
      name = v_name,
      national_id = v_national_id_text,
      birth_date = v_birth_date,
      phone = v_phone_text,
      address = v_address_text,
      license_class = v_license_class_text,
      license_no = v_license_no_text,
      license_expires_at = v_license_expires_at,
      src_no = v_src_no_text,
      src_expires_at = v_src_expires_at,
      psycho_expires_at = v_psycho_expires_at,
      health_report_date = v_health_report_date,
      criminal_record_date = v_criminal_record_date,
      company = v_company_text,
      contract_start = v_contract_start,
      contract_end = v_contract_end,
      status = v_status,
      notes = v_notes_text,
      location_id = coalesce(v_location_id, location_id),
      updated_by = auth.uid()
    where id = p_driver and organization_id = p_org;

    v_driver_id := p_driver;
  end if;

  -- Audit: TC kimlik no ASLA diff'e girmez — yalnız driver_id+status
  -- (service_route.saved İLE AYNI veri-minimizasyonu ilkesi).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.saved', 'driver', v_driver_id,
          jsonb_build_object('driver_id', v_driver_id, 'status', v_status));

  return v_driver_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. set_driver_status(p_org, p_driver, p_status) returns void — durum
--    değişimi (hızlı toggle, save_driver'ın tam formunu gerektirmez). Hard
--    delete RPC'si YAZILMAZ — şoför yalnız status='inactive' ile pasife
--    alınır.
-- ════════════════════════════════════════════════════════════════════

create function public.set_driver_status(
  p_org uuid,
  p_driver uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if p_status is null or p_status not in ('active', 'inactive', 'on_leave') then
    raise exception 'gecersiz_girdi';
  end if;

  -- Şoför satırı erişim guard'ı (2.1 ortak kalıp).
  if not exists (
    select 1 from drivers d
    where d.id = p_driver and d.organization_id = p_org
      and d.location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  update drivers set status = p_status, updated_by = auth.uid()
   where id = p_driver and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.status_changed', 'driver', p_driver,
          jsonb_build_object('driver_id', p_driver, 'status', p_status));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. set_driver_document(p_org, p_driver, p_doc_type, p_submitted) returns
--    void — `set_child_document` (evrak_sema.sql:97-174) klonu. `file_path`
--    upsert'in `do update set` listesinde YOK (evrak TASARIM KARARI 3
--    AYNEN — Faz 3 EF'inin alanı).
-- ════════════════════════════════════════════════════════════════════

create function public.set_driver_document(
  p_org uuid,
  p_driver uuid,
  p_doc_type text,
  p_submitted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if p_doc_type is null or p_doc_type not in (
    'ehliyet', 'src-belgesi', 'psikoteknik', 'saglik-raporu', 'adli-sicil', 'sozlesme'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Şoför satırı erişim guard'ı (2.1 ortak kalıp).
  if not exists (
    select 1 from drivers d
    where d.id = p_driver and d.organization_id = p_org
      and d.location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into driver_documents (organization_id, driver_id, doc_type, is_submitted, updated_by)
  values (p_org, p_driver, p_doc_type, p_submitted, auth.uid())
  on conflict (organization_id, driver_id, doc_type) do update set
    is_submitted = excluded.is_submitted,
    updated_by = excluded.updated_by;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver_document.updated', 'driver_document', p_driver,
          jsonb_build_object('doc_type', p_doc_type, 'is_submitted', p_submitted));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. Yetkiler — beş fonksiyonun HER BİRİ için dörtlü blok (G09 dersi:
--    `PUBLIC` ile `anon` AYRI grantee'dir, biri revoke edilince diğeri
--    silinmez — üçü de açıkça revoke edilir, sonra yalnız authenticated/
--    service_role'e grant edilir).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.get_drivers(uuid, uuid) from public;
revoke execute on function public.get_drivers(uuid, uuid) from anon;
revoke execute on function public.get_drivers(uuid, uuid) from authenticated;
grant  execute on function public.get_drivers(uuid, uuid) to authenticated, service_role;

revoke execute on function public.reveal_driver_national_id(uuid, uuid) from public;
revoke execute on function public.reveal_driver_national_id(uuid, uuid) from anon;
revoke execute on function public.reveal_driver_national_id(uuid, uuid) from authenticated;
grant  execute on function public.reveal_driver_national_id(uuid, uuid) to authenticated, service_role;

revoke execute on function public.save_driver(uuid, uuid, jsonb) from public;
revoke execute on function public.save_driver(uuid, uuid, jsonb) from anon;
revoke execute on function public.save_driver(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.save_driver(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.set_driver_status(uuid, uuid, text) from public;
revoke execute on function public.set_driver_status(uuid, uuid, text) from anon;
revoke execute on function public.set_driver_status(uuid, uuid, text) from authenticated;
grant  execute on function public.set_driver_status(uuid, uuid, text) to authenticated, service_role;

revoke execute on function public.set_driver_document(uuid, uuid, text, boolean) from public;
revoke execute on function public.set_driver_document(uuid, uuid, text, boolean) from anon;
revoke execute on function public.set_driver_document(uuid, uuid, text, boolean) from authenticated;
grant  execute on function public.set_driver_document(uuid, uuid, text, boolean) to authenticated, service_role;
