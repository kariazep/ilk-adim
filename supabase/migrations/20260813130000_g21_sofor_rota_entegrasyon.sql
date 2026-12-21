-- G21 Faz 2-B — rota entegrasyonu: `assign_route_driver` + `unassign_route_
-- driver` (YENİ; çift lokasyon kapısı, atama geçmişi kapat-aç,
-- `service_routes.driver_id` senkronu) + `save_service_route` yeniden tanımı
-- (opsiyonel `driverId` + atama geçmişi, `driverStaffId` yolu AYNEN korunur)
-- + `get_child_route_info` yeniden tanımı (`driver_name` önceliği
-- `coalesce(drivers.name, staff_members.name)`). Kaynak: G21 Faz 2-B görev
-- kartı (Opus). ÖN KOŞUL: Faz 2-A (`20260813120000_g21_sofor_rpc.sql`,
-- `driver.route_assigned`/`driver.route_unassigned` katalog anahtarları)
-- tamamlandı.
--
-- İskelet: 20260812120000_g20_lokasyon_rpc_damga.sql:974-1122
-- (`save_service_route` GÜNCEL taban — kopyalanıp genişletildi), 20260812140000_
-- g20_lokasyon_yetki.sql:1673-1744 (`assign_child_route` — çift lokasyon
-- kapısı + pasif hedef `gecersiz_durum` kalıbı), 20260806170000_servis_veli_
-- rpc.sql:53-119 (`get_child_route_info` GÜNCEL taban).
--
-- `save_service_route`/`get_child_route_info` İMZALARI DEĞİŞMEDİ — `create or
-- replace` ile üzerine yazılıyor, `drop` GEREKMEZ (imza değişseydi PostgREST
-- overload çözümlemesi belirsizleşirdi — kirilim.sql:99-107 dersi).
-- `driverStaffId` yolu, telefon otomatiği, kapasite/aktiflik doğrulamaları,
-- lokasyon damgası SÖKÜLMEDİ — yalnız EKLENDİ. `audit-actions.ts`'e
-- DOKUNULMADI (Faz 2-A'da tamamlandı, `driver.route_assigned`/`driver.
-- route_unassigned` anahtarları orada zaten katalogda).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.unassign_route_driver(uuid, uuid);
--   drop function if exists public.assign_route_driver(uuid, uuid, uuid, text);
--   -- ⚠ save_service_route(uuid, uuid, jsonb) ve get_child_route_info(uuid,
--   -- uuid) `create or replace` ile üzerine yazıldı, `drop` EDİLEMEZ —
--   -- geri alınmak istenirse bu iki fonksiyonun ÖNCEKİ gövdeleri AYNEN
--   -- yeniden uygulanmalıdır: save_service_route için 20260812120000_g20_
--   -- lokasyon_rpc_damga.sql:978-1122, get_child_route_info için
--   -- 20260806170000_servis_veli_rpc.sql:53-116.

-- ════════════════════════════════════════════════════════════════════
-- 1. assign_route_driver(p_org, p_route, p_driver, p_role) returns uuid —
--    ÜÇ KAPI + ÇİFT LOKASYON KAPISI (rota + şoför, assign_child_route'un
--    "hem çocuğun hem rotanın lokasyonu" ilkesiyle simetrik).
-- ════════════════════════════════════════════════════════════════════

create function public.assign_route_driver(
  p_org uuid,
  p_route uuid,
  p_driver uuid,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
  v_driver drivers%rowtype;
  v_open driver_route_assignments%rowtype;
  v_assignment_id uuid;
begin
  -- ÜÇ KAPI 1: Rol.
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi.
  if p_role is null or p_role not in ('asil', 'yedek') then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rota kapısı (assign_child_route:1710-1726 kalıbı AYNEN: org-korelasyon →
  -- pasif hedef gecersiz_durum → lokasyon). FOR UPDATE — save_service_route
  -- ile AYNI serileşme noktası (damga tabanı): rota satırı kilitlenir, böylece
  -- iki eşzamanlı atama (ve atama × güzergâh kaydetme) birbirine karşı
  -- serileşir — aksi halde rotada henüz açık asil YOKKEN iki insert yarışır
  -- ve biri ham 23505 alırdı (Aşama 11 FOR UPDATE dersi — Opus incelemesi D2).
  select * into v_route from service_routes
   where id = p_route and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;
  if v_route.active = false then
    raise exception 'gecersiz_durum';
  end if;
  if v_route.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Şoför kapısı — İKİNCİ lokasyon kapısı (çift kapı ilkesi, assign_child_
  -- route'un "hem çocuğun hem rotanın lokasyonu" desenindeki AYNI mantık).
  select * into v_driver from drivers
   where id = p_driver and organization_id = p_org;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;
  if v_driver.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;
  -- status<>'active' → gecersiz_durum: BİLİNÇLİ karar — pasif/izinli bir
  -- şoför rotaya atanamaz (assign_child_route'un "pasif rotaya atama"
  -- kararıyla simetrik: durum kontrolü, kapasite kontrolü değil).
  if v_driver.status <> 'active' then
    raise exception 'gecersiz_durum';
  end if;
  -- Süresi dolmuş belge (license_expires_at/src_expires_at/psycho_expires_at)
  -- ENGEL DEĞİLDİR — bu RPC bu alanları HİÇ okumaz (kapasite emsali: uyarı
  -- UI'ın işi, engel DB'nin işi değil).

  -- (a) Aynı (rota, şoför) için ZATEN açık bir satır varsa: rolü aynıysa
  --     idempotent no-op (mevcut id döner); farklıysa eskisi kapatılır.
  select * into v_open from driver_route_assignments
   where route_id = p_route and driver_id = p_driver and unassigned_at is null
   for update;
  if found then
    if v_open.role = p_role then
      return v_open.id;
    end if;
    update driver_route_assignments set unassigned_at = now() where id = v_open.id;
  end if;

  -- (b) 'asil' isteniyorsa rotanın MEVCUT açık asıl satırı kapatılır
  --     (driver_route_assignments_asil_idx ham 23505 sızdırmadan ÖNCE).
  if p_role = 'asil' then
    update driver_route_assignments set unassigned_at = now()
     where route_id = p_route and role = 'asil' and unassigned_at is null;
  end if;

  insert into driver_route_assignments (organization_id, route_id, driver_id, role, assigned_by)
  values (p_org, p_route, p_driver, p_role, auth.uid())
  returning id into v_assignment_id;

  -- (c) service_routes.driver_id yalnız ASIL atamada senkronlanır.
  if p_role = 'asil' then
    update service_routes set driver_id = p_driver
     where id = p_route and organization_id = p_org;
  end if;

  -- Audit: ad/plaka GİRMEZ — yalnız route_id/driver_id/role.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.route_assigned', 'driver', p_driver,
          jsonb_build_object('route_id', p_route, 'driver_id', p_driver, 'role', p_role));

  return v_assignment_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. unassign_route_driver(p_org, p_assignment) returns void — atamayı
--    KAPATIR (hard delete YOK, unassigned_at ile).
-- ════════════════════════════════════════════════════════════════════

create function public.unassign_route_driver(
  p_org uuid,
  p_assignment uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_row driver_route_assignments%rowtype;
  v_driver drivers%rowtype;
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

  -- Atama satırı org-korelasyonu — FOR UPDATE ile satır kilidi.
  select * into v_row from driver_route_assignments
   where id = p_assignment and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Şoförün lokasyon kapısı (drivers üzerinden). `not found` KONTROLÜ
  -- ZORUNLU (Aşama 7 fail-closed dersi — Opus incelemesi MİNÖR-2): satır
  -- bulunamazsa v_driver.location_id NULL kalır, `NULL not in (…)` da NULL
  -- döner (`if NULL` plpgsql'de SESSİZCE atlanır) — kapı fail-open olurdu.
  -- Bugün `driver_route_assignments.driver_id` cascade FK'si sayesinde
  -- ulaşılamaz bir dal, ama savunma zorunlu.
  select * into v_driver from drivers where id = v_row.driver_id;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;
  if v_driver.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Zaten kapalı bir satır tekrar kapatılamaz.
  if v_row.unassigned_at is not null then
    raise exception 'gecersiz_durum';
  end if;

  update driver_route_assignments set unassigned_at = now() where id = p_assignment;

  -- Kapatılan satır 'asil' VE service_routes.driver_id hâlâ o şoförse
  -- köprü temizlenir ('yedek' kapatılırken driver_id'ye DOKUNULMAZ).
  if v_row.role = 'asil' then
    update service_routes set driver_id = null
     where id = v_row.route_id and organization_id = p_org and driver_id = v_row.driver_id;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'driver.route_unassigned', 'driver', v_row.driver_id,
          jsonb_build_object('route_id', v_row.route_id, 'driver_id', v_row.driver_id, 'role', v_row.role));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_service_route — YENİDEN TANIM (create or replace, İMZA AYNI).
--    damga.sql:978-1122 gövdesi AYNEN korunur; dört ek: (a) yeni
--    değişkenler, (b) driverId guard'ı (driverStaffId guard'ından SONRA,
--    lokasyon damgasından ÖNCE), (c) insert/update'e driver_id + atama
--    geçmişi senkronu, (d) audit diff'ine KOŞULLU driver_id anahtarı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_service_route(
  p_org uuid,
  p_route uuid,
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
  v_plate text := trim(coalesce(p_data->>'plate', ''));
  v_phone text := trim(coalesce(p_data->>'phone', ''));
  v_driver_id_text text := nullif(trim(coalesce(p_data->>'driverStaffId', '')), '');
  v_driver_id uuid;
  v_capacity_raw jsonb := p_data->'capacity';
  v_capacity integer;
  v_active_raw jsonb := p_data->'active';
  v_active boolean;
  v_location_id_text text := nullif(trim(coalesce(p_data->>'locationId', '')), '');
  v_location_id uuid;
  -- G21 Faz 2-B eki: yeni `drivers` köprüsü.
  v_driver_id_new_text text := nullif(trim(coalesce(p_data->>'driverId', '')), '');
  v_driver_id_new uuid;
  v_has_driver_key boolean := (p_data ? 'driverId');
  v_driver_id_old uuid;
  v_diff jsonb;
  v_existing service_routes%rowtype;
  v_route_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin güzergah kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_staff_member'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — guzergahSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, personelSchema/save_staff_member kalıbı AYNEN).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_plate <> '' and length(v_plate) > 20 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- capacity: jsonb_typeof ile GERÇEK number'a zorlanır (ham 22P02
  -- sızdırmadan önce tip kontrolü — save_staff_member'ın active alanı İLE AYNI
  -- kalıp); gönderilmemişse (null) opsiyonel alan atlanır.
  if v_capacity_raw is not null and jsonb_typeof(v_capacity_raw) <> 'number' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_capacity_raw is not null then
    if (v_capacity_raw)::text !~ '^-?\d+$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_capacity := (v_capacity_raw)::text::integer;
    if v_capacity <= 0 then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_capacity := null;
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (save_staff_member İLE
  -- AYNI kalıp).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (v_active_raw)::text::boolean;

  -- Şoför-rol guard'ı (ESKİ köprü, DEĞİŞMEDİ — TASARIM KARARI, brief AYNEN):
  -- driver_staff_id doluysa AYNI org + role='servis' + aktif olmalı — değilse
  -- gecersiz_girdi (ham FK-cast hatası sızdırmadan ÖNCE biçim regex'i,
  -- save_staff_member'ın user_id korelasyon guard'ı kalıbı AYNEN).
  if v_driver_id_text is not null then
    if v_driver_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_driver_id := v_driver_id_text::uuid;
    if not exists (
      select 1 from staff_members
      where id = v_driver_id and organization_id = p_org and role = 'servis' and active = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_driver_id := null;
  end if;

  -- G21 Faz 2-B eki — YENİ köprü guard'ı (`drivers` tablosu üzerinden):
  -- driverId doluysa AYNI org + status='active' + lokasyonu çağıranın
  -- kümesinde olmalı — değilse gecersiz_girdi (ESKİ guard'la AYNI kalıp,
  -- yalnız `staff_members` yerine `drivers` okur).
  if v_driver_id_new_text is not null then
    if v_driver_id_new_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_driver_id_new := v_driver_id_new_text::uuid;
    if not exists (
      select 1 from drivers d
      where d.id = v_driver_id_new and d.organization_id = p_org and d.status = 'active'
        and d.location_id in (select public.current_location_ids(p_org))
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_driver_id_new := null;
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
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

  if p_route is null then
    insert into service_routes (
      organization_id, name, plate, driver_staff_id, phone, capacity, active, location_id, driver_id
    ) values (
      p_org, v_name, nullif(v_plate, ''), v_driver_id, nullif(v_phone, ''), v_capacity, v_active, v_location_id, v_driver_id_new
    )
    returning id into v_route_id;

    -- G21 Faz 2-B eki: create dalında driverId doluysa doğrudan bir 'asil'
    -- atama satırı açılır (atama geçmişinin İLK satırı).
    if v_driver_id_new is not null then
      insert into driver_route_assignments (organization_id, route_id, driver_id, role, assigned_by)
      values (p_org, v_route_id, v_driver_id_new, 'asil', auth.uid());
    end if;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi — FOR UPDATE ile
    -- satır kilidi (save_staff_member emsali AYNEN).
    select * into v_existing from service_routes
     where id = p_route and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;
    v_driver_id_old := v_existing.driver_id;

    update service_routes
       set name = v_name,
           plate = nullif(v_plate, ''),
           driver_staff_id = v_driver_id,
           phone = nullif(v_phone, ''),
           capacity = v_capacity,
           active = v_active,
           location_id = coalesce(v_location_id, location_id),
           -- G21 Faz 2-B eki: driverId anahtarı GÖNDERİLMEDİYSE mevcut
           -- driver_id KORUNUR (kısmi güncelleme sözleşmesi) — anahtar
           -- VARSA (null dahil) yeni değere geçilir.
           driver_id = case when v_has_driver_key then v_driver_id_new else driver_id end
     where id = p_route and organization_id = p_org;

    v_route_id := p_route;

    -- G21 Faz 2-B eki: atama geçmişi senkronu — yalnız driverId anahtarı
    -- GÖNDERİLDİYSE ve DEĞER değiştiyse (idempotent: aynı değer tekrar
    -- gönderilirse geçmişe dokunulmaz).
    if v_has_driver_key and v_driver_id_old is distinct from v_driver_id_new then
      update driver_route_assignments set unassigned_at = now()
       where route_id = p_route and role = 'asil' and unassigned_at is null;
      if v_driver_id_new is not null then
        -- assign_route_driver'ın (a) adımıyla SİMETRİ (Opus incelemesi D1):
        -- aynı (rota, şoför) için açık BAŞKA rolde (yedek) bir satır varsa o
        -- da kapatılır — yoksa driver_route_assignments_acik_idx ham 23505
        -- fırlatırdı (şoför önce yedek atanmış, sonra güzergâh formundan asıl
        -- yapılmışsa: yukarıdaki satır yalnız role='asil' olanı kapatıyordu).
        update driver_route_assignments set unassigned_at = now()
         where route_id = p_route and driver_id = v_driver_id_new and unassigned_at is null;
        insert into driver_route_assignments (organization_id, route_id, driver_id, role, assigned_by)
        values (p_org, p_route, v_driver_id_new, 'asil', auth.uid());
      end if;
    end if;
  end if;

  -- Audit (TASARIM KARARI 4, AYNEN): ad/plaka/telefon YAZILMAZ — yalnız
  -- route_id/active/driver_staff_id. ⚠ G21 Faz 2-B eki KOŞULLUDUR: `driver_id`
  -- diff'e YALNIZ `driverId` anahtarı p_data'da VARSA girer — 39_service_
  -- routes.sql:277-282'nin TAM eşitlik assert'i (driverId hiç göndermeyen
  -- eski çağrılar) bu yüzden KIRILMAZ.
  v_diff := jsonb_build_object('route_id', v_route_id, 'active', v_active,
                               'driver_staff_id', v_driver_id);
  if v_has_driver_key then
    v_diff := v_diff || jsonb_build_object('driver_id', v_driver_id_new);
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.saved', 'service_route', v_route_id, v_diff);

  return v_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. get_child_route_info — YENİDEN TANIM (create or replace, İMZA AYNI).
--    servis_veli_rpc.sql:53-116 gövdesi AYNEN korunur; tek değişiklik:
--    şoför-adı bloğu — YENİ `drivers` köprüsü ÖNCELİKLİ, ESKİ
--    `driver_staff_id` köprüsü GERİ UYUM için yedek dal (39_service_routes.
--    sql'in fikstüründe `drivers` satırı YOKTUR — assert 56 bu yedek dal
--    sayesinde yeşil kalır). `phone`/dönüş anahtarları DEĞİŞMEDİ (rotanın
--    kendi snapshot'ı — servis_sema.sql TASARIM KARARI 1, şoför kaydına
--    canlı bağlı DEĞİL).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_child_route_info(p_org uuid, p_child uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_route_id uuid;
  v_route service_routes%rowtype;
  v_driver_name text;
begin
  -- Guardian-of-child kontrolü (TASARIM KARARI'nın ÖN kapısı) — yalnız
  -- ÇAĞIRANIN KENDİ çocuğu.
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı — çocuk GERÇEKTEN p_org'a ait + silinmemiş; AYNI
  -- zamanda service_route_id'yi de bu tek sorguda okur.
  select service_route_id into v_route_id
  from children
  where id = p_child and organization_id = p_org and deleted_at is null;

  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Rota atanmamış — boş durum, HATA DEĞİL (TASARIM KARARI 2).
  if v_route_id is null then
    return null;
  end if;

  select * into v_route from service_routes
   where id = v_route_id and organization_id = p_org;

  -- Köprü yetim kaldıysa — YİNE boş durum, hata değil.
  if not found then
    return null;
  end if;

  -- G21: yeni `drivers` köprüsü ÖNCELİKLİ, eski `driver_staff_id` köprüsü
  -- GERİ UYUM için yedek (39_service_routes.sql'in fikstüründe drivers satırı
  -- YOKTUR — assert 56 bu yedek dal sayesinde yeşil kalır).
  if v_route.driver_id is not null then
    select name into v_driver_name from drivers where id = v_route.driver_id;
  end if;
  if v_driver_name is null and v_route.driver_staff_id is not null then
    select name into v_driver_name from staff_members where id = v_route.driver_staff_id;
  end if;

  return jsonb_build_object(
    'name', v_route.name,
    'plate', v_route.plate,
    'driver_name', v_driver_name,
    'phone', v_route.phone,
    'active', v_route.active
  );
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. Yetkiler.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.assign_route_driver(uuid, uuid, uuid, text) from public;
revoke execute on function public.assign_route_driver(uuid, uuid, uuid, text) from anon;
revoke execute on function public.assign_route_driver(uuid, uuid, uuid, text) from authenticated;
grant  execute on function public.assign_route_driver(uuid, uuid, uuid, text) to authenticated, service_role;

revoke execute on function public.unassign_route_driver(uuid, uuid) from public;
revoke execute on function public.unassign_route_driver(uuid, uuid) from anon;
revoke execute on function public.unassign_route_driver(uuid, uuid) from authenticated;
grant  execute on function public.unassign_route_driver(uuid, uuid) to authenticated, service_role;

-- G09 dersi: `create or replace` mevcut ACL'i korur (anon zaten kapalıydı),
-- ama anon açıkça (idempotent — zaten kapalıysa no-op) yeniden kapatılır.
revoke execute on function public.save_service_route(uuid, uuid, jsonb) from anon;
revoke execute on function public.get_child_route_info(uuid, uuid) from anon;
