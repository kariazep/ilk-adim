-- G21 Faz 5-B EK — Opus TC KORUMA KARARI: `national_id` için anahtar-yokluğu
-- semantiği (Seçenek 2). Gerekçe: istemci TC kimlik no'nun HAM hâlini HİÇ
-- görmez (get_drivers yalnız maskeli `national_id_masked` döner,
-- reveal_driver_national_id'nin dönüşü de her açılışta audit'lenen, tek
-- kullanımlık bir bileşen state'idir — 5-A/5-B UI'sı bunu kalıcı hiçbir
-- yere yazmaz). save_driver'ın diğer 19 alanı için geçerli "gönderilmeyen
-- alan = temizlendi" (tam-değiştirme/PUT) sözleşmesi bu TEK alan için YANLIŞ
-- bir temsildir: kullanıcı "TC'yi değiştirmek istemiyorum" ile "TC kaydını
-- silmek istiyorum" arasında ayrım YAPAMAZ, çünkü mevcut değeri formda asla
-- göremez — form'un "boş bıraktım" sinyali ile "hiç dokunmadım" sinyali
-- AYNI görünürdü. Emsal: save_service_route'un `driverId` alanı için
-- kurduğu AYNI `v_has_driver_key` koşullu-anahtar deseni (20260813130000_
-- g21_sofor_rota_entegrasyon.sql:260, 406, 414) — burada `nationalId` için
-- BİREBİR aynı ilke uygulanır: p_data'da anahtar YOKSA sütun DOKUNULMAZ,
-- anahtar VARSA (null dahil) yeni değere geçilir (açık temizleme yolu
-- KORUNUR — admin bilinçli olarak "TC'yi değiştir" + boş bırak + kaydet
-- yaparsa kayıt silinebilir, bu ürün kararı).
--
-- Diğer 19 alan (name/phone/address/.../locationId) PUT kalır — YALNIZ
-- `national_id` bu istisnaya girer, çünkü yalnız bu alan için istemci
-- "mevcut değeri koru" ile "boş değere geçir" arasında BİLGİ EKSİKLİĞİYLE
-- ayrım yapmak ZORUNDA kalıyordu (ham değeri hiç görmediği için).
--
-- İmza AYNI (`save_driver(uuid, uuid, jsonb)`) → `create or replace`,
-- `drop` GEREKMEZ (imza değişseydi PostgREST overload çözümlemesi
-- belirsizleşirdi — kirilim.sql:99-107 dersi AYNEN). Doğrulama bloğu
-- (ÜÇ KAPI 3 — 11-hane regex vb.) AYNEN kalır: anahtar VARSA ve boşsa/
-- doluysa aynı kurallarla denetlenir; anahtar YOKSA v_national_id_text
-- zaten null'dır (regex kontrolü null'da atlanır), bu davranış DEĞİŞMEZ.
-- Create dalı DEĞİŞMEZ (yeni kayıtta "mevcut değeri koru" diye bir durum
-- yok — nationalId gönderilmezse yeni satır zaten national_id=null ile
-- açılır, tıpkı önceden olduğu gibi). Update dalında TEK satır değişir.
--
-- GERİ ALMA — önceki gövde (BİREBİR) 20260813120000_g21_sofor_rpc.sql:
-- 163-446 (`create function public.save_driver` tanımının TAMAMI, özellikle
-- update dalındaki `national_id = v_national_id_text,` satırı — 20260813140000
-- öncesi hâliyle) `create or replace function public.save_driver(uuid, uuid,
-- jsonb)` ile yeniden uygulanmalıdır.

create or replace function public.save_driver(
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
  -- EK — koşullu anahtar: nationalId p_data'da HİÇ YOKSA (kullanıcı "TC'yi
  -- değiştir"e hiç basmadı) sütuna DOKUNULMAZ; anahtar VARSA (null dahil,
  -- boş metin dahil) yeni değere geçilir. save_service_route'un
  -- v_has_driver_key'i İLE AYNI `?` (anahtar-var-mı) operatörü.
  v_has_national_id boolean := (p_data ? 'nationalId');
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
    -- Create dalı DEĞİŞMEDİ — yeni kayıtta "mevcut değeri koru" durumu YOK,
    -- nationalId gönderilmezse (v_national_id_text zaten null) yeni satır
    -- national_id=null ile açılır, EK öncesiyle BİREBİR aynı davranış.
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
      -- EK — TEK satır değişikliği: nationalId anahtarı p_data'da YOKSA
      -- mevcut national_id KORUNUR (v_has_national_id=false →
      -- `else national_id` dalı kendi eski değerini okur); anahtar VARSA
      -- (null dahil) v_national_id_text'e geçilir — açık temizleme yolu
      -- KORUNUR (anahtar + null → siler).
      national_id = case when v_has_national_id then v_national_id_text else national_id end,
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
  -- (service_route.saved İLE AYNI veri-minimizasyonu ilkesi). DEĞİŞMEDİ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.saved', 'driver', v_driver_id,
          jsonb_build_object('driver_id', v_driver_id, 'status', v_status));

  return v_driver_id;
end;
$$;

-- G09 dersi: `create or replace` mevcut ACL'i korur (anon zaten kapalıydı),
-- ama anon açıkça (idempotent — zaten kapalıysa no-op) yeniden kapatılır.
revoke execute on function public.save_driver(uuid, uuid, jsonb) from anon;
