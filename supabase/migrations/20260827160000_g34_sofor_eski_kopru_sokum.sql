-- G34 Görev D3 (F16) — şoför eski köprüsünün sökümü:
-- `service_routes.driver_staff_id` (→ staff_members) kalıcı olarak silinir.
-- Aynı şoför G21'den beri İKİ satırda yaşıyordu: `staff_members
-- role='servis'` + `drivers` (backfill kopyaladı, silmedi — 20260813110000_
-- g21_sofor_backfill.sql). `service_routes` de İKİ köprü taşıyordu: eski
-- `driver_staff_id` (→staff_members) + yeni `driver_id` (→drivers). Rol
-- değişiklikleri eski köprüyü NULL'lamıyordu — kalıcı ayrışma riski. Bu
-- migration eski köprüyü TAMAMEN kaldırır; davranış artık `driver_id`
-- ÜZERİNDEN AYNEN sürer (G21 Faz 2-B'nin YENİ yol mantığı zaten vardı).
--
-- Kaynak: .superpowers/sdd/34-rol-sistemi/gorev-D3-brief.md + docs/plans/
-- 34-rol-sistemi.md Görev D3. Envanter (grep -rn driver_staff_id, docs/
-- hariç) Görev D3 raporunda TAM tablo halinde — SON TANIM RPC'ler:
-- `save_service_route`/`get_child_route_info` (ikisi de SON kez
-- 20260813130000_g21_sofor_rota_entegrasyon.sql'de tanımlı, o dosya İKİSİNİ
-- de `create or replace` ile SON KEZ üzerine yazdı — aradaki 20260806160000/
-- 20260807150000/20260808150000/20260812120000 tanımları SÜPÜRÜLMÜŞ, bu
-- yüzden BURADA redefine EDİLMEZ). `get_org_route_child_counts`
-- (20260813160000/20260807100000) driver_staff_id'ye HİÇ dokunmaz —
-- envanterde YOKTUR, redefine gerekmez.
--
-- İskelet: iki fonksiyonun gövdesi 20260813130000_g21_sofor_rota_
-- entegrasyon.sql:234-447 (save_service_route) ve :460-519
-- (get_child_route_info) VERBATIM kopyalanıp yalnız driver_staff_id
-- okuyan/yazan satırlar çıkarıldı (mekanik diff kanıtı Görev D3 raporunda).
--
-- GERİ ALMA (ters sırada):
--   alter table public.service_routes add column driver_staff_id uuid
--     references public.staff_members(id) on delete set null;
--   update public.service_routes sr set driver_staff_id = (
--     select d.staff_id from public.drivers d where d.id = sr.driver_id
--   ) where sr.driver_id is not null;
--   -- `drivers.staff_id` NULLABLE'DIR (staff_members'a köprüsüz, doğrudan
--   -- `save_driver` ile açılmış bir şoför satırı olabilir) — bu durumda
--   -- yukarıdaki backfill `driver_staff_id`'yi NULL BIRAKIR (subquery boş
--   -- döner); ESKİ köprü zaten bu satırları hiç temsil EDEMİYORDU (yalnız
--   -- staff_members'a bağlı şoförleri taşırdı), bu yüzden veri kaybı DEĞİL.
--   -- save_service_route/get_child_route_info `create or replace` ile
--   -- üzerine yazıldı, `drop` EDİLEMEZ — eski gövdeler AYNEN yeniden
--   -- uygulanmalı: 20260813130000_g21_sofor_rota_entegrasyon.sql:234-447
--   -- (save_service_route) ve :460-519 (get_child_route_info).

-- ════════════════════════════════════════════════════════════════════
-- 0. Ön koşul — iki köprü AYRIŞMIŞSA dur (brief AYNEN). `drivers.staff_id`
--    kolon adı 20260813100000_g21_sofor_sema.sql:60'dan doğrulandı (aynen
--    kullanılıyor, uyarlama gerekmedi).
-- ════════════════════════════════════════════════════════════════════
do $$
begin
  if exists (
    select 1 from service_routes sr
    where sr.driver_staff_id is not null
      and (sr.driver_id is null
           -- is distinct from — NULL staff_id'li şoför ayrışması da yakalanır (final inceleme I2)
           or sr.driver_staff_id is distinct from (select d.staff_id from drivers d where d.id = sr.driver_id))
  ) then
    raise exception 'g34_on_kosul: driver_staff_id/driver_id ayrismis satir var — elle incele';
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 1. save_service_route — YENİDEN TANIM (create or replace, İMZA AYNI).
--    20260813130000:234-447 gövdesi VERBATIM; ÇIKARILAN dört parça: (a)
--    `v_driver_id_text`/`v_driver_id` değişken bildirimleri, (b) "Şoför-rol
--    guard'ı (ESKİ köprü)" bloğu (staff_members üzerinden), (c) INSERT/
--    UPDATE'te `driver_staff_id` kolonu, (d) audit diff'in temel
--    `driver_staff_id` anahtarı. `driverId`/`drivers` YENİ yolu (G21 Faz
--    2-B) HİÇ DOKUNULMADI — davranış AYNEN sürer.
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

  -- G21 Faz 2-B eki — YENİ köprü guard'ı (`drivers` tablosu üzerinden):
  -- driverId doluysa AYNI org + status='active' + lokasyonu çağıranın
  -- kümesinde olmalı — değilse gecersiz_girdi (G34 F16 sökümünden ÖNCE
  -- burada AYRICA bir "ESKİ köprü" guard'ı vardı, staff_members üzerinden —
  -- SÖKÜLDÜ, tek guard bu kaldı).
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
      organization_id, name, plate, phone, capacity, active, location_id, driver_id
    ) values (
      p_org, v_name, nullif(v_plate, ''), nullif(v_phone, ''), v_capacity, v_active, v_location_id, v_driver_id_new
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
  -- route_id/active. G34 F16 sökümü: eski `driver_staff_id` anahtarı diff'ten
  -- KALDIRILDI (kolonun kendisi silindi — 39_service_routes.sql'in eşitlik
  -- assert'leri buna göre güncellendi). `driver_id` diff'e YALNIZ `driverId`
  -- anahtarı p_data'da VARSA girer (G21 Faz 2-B eki KOŞULLUDUR, DEĞİŞMEDİ).
  v_diff := jsonb_build_object('route_id', v_route_id, 'active', v_active);
  if v_has_driver_key then
    v_diff := v_diff || jsonb_build_object('driver_id', v_driver_id_new);
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.saved', 'service_route', v_route_id, v_diff);

  return v_route_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_child_route_info — YENİDEN TANIM (create or replace, İMZA AYNI).
--    20260813130000:460-519 gövdesi VERBATIM; ÇIKARILAN TEK parça: eski
--    `driver_staff_id` GERİ UYUM yedek dalı (staff_members üzerinden ikinci
--    SELECT). `drivers` köprüsü üzerinden okuma HİÇ DOKUNULMADI.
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

  -- G34 F16 sökümü: eski `driver_staff_id` GERİ UYUM yedek dalı (staff_
  -- members üzerinden ikinci SELECT) KALDIRILDI — kolonun kendisi silindi.
  -- driver_name ARTIK YALNIZ `drivers` köprüsünden okunur.
  if v_route.driver_id is not null then
    select name into v_driver_name from drivers where id = v_route.driver_id;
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

revoke execute on function public.save_service_route(uuid, uuid, jsonb) from anon;
revoke execute on function public.get_child_route_info(uuid, uuid) from anon;

-- ════════════════════════════════════════════════════════════════════
-- 3. Eski köprü kolonunun kendisi — RPC'ler artık okumuyor/yazmıyor,
--    fiziksel olarak da kaldırılır (yukarıdaki ön koşul zaten iki köprünün
--    tutarlı olduğunu kanıtladı — veri kaybı YOK, `driver_id` zaten AYNI
--    bilgiyi taşıyor).
-- ════════════════════════════════════════════════════════════════════
alter table service_routes drop column driver_staff_id;
