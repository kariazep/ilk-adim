-- v1.1 sertleştirme paketi Görev 7b — save_service_route'un jsonb ikinci-okuma
-- asimetrisini simetrikleştirir. Kaynak: .superpowers/sdd/2026-08-06-v1-1-
-- sertlestirme-paketi/task-7-brief.md (Adım 2).
--
-- SORUN (D4-G7 tek-okuma notu): 20260806160000_servis_sema.sql'deki
-- save_service_route, `capacity`/`active` alanlarını jsonb_typeof ile tip
-- doğruladıktan SONRA gerçek değeri `p_data->>'capacity'`/`p_data->>'active'`
-- ile p_data'dan İKİNCİ KEZ okuyordu (ilk okuma yalnız tip kontrolü için
-- `v_capacity_raw`/`v_active_raw` değişkenlerine alınmıştı). Bu, doğrulanan
-- değer (`v_*_raw`) ile GERÇEKTEN kullanılan değerin (`p_data->>'...'`) İKİ
-- AYRI okuma OLMASI anlamına gelir — davranışsal bir hata değil (aynı jsonb
-- girdisinden okunuyor, sonuç aynı), ama gereksiz bir asimetri: fonksiyonun
-- geri kalanı (name/plate/phone/driverStaffId) hep TEK bir değişkene okuyup
-- onu kullanırken, capacity/active hem doğrulama hem kullanım için p_data'ya
-- iki kez gider.
--
-- ÇÖZÜM: `v_capacity := (p_data->>'capacity')::integer;` → `v_capacity :=
-- (v_capacity_raw)::text::integer;`, `v_active := (p_data->>'active')::
-- boolean;` → `v_active := (v_active_raw)::text::boolean;`. Zaten okunmuş
-- `v_capacity_raw`/`v_active_raw` jsonb değişkenleri `::text` ile metne
-- çevrilir (jsonb sayı/boolean değerleri `::text`'te TIRNAKSIZ döker, ör.
-- `'5'::jsonb::text` = `5`, `'true'::jsonb::text` = `true`) — bu metin
-- doğrudan hedef tipe cast edilir. `(v_capacity_raw)::text !~ '^-?\d+$'`
-- regex kontrolü zaten AYNI `::text` dönüşümünü kullanıyordu (satır 205,
-- kaynak dosya) — bu değişiklik yalnız o kalıbı ATAMA satırlarına da
-- GENİŞLETİR, p_data'dan İKİNCİ okumayı kaldırır. Davranış BİREBİR aynı
-- (kanıt: 39_service_routes.sql'in mevcut 55 assert'i değişmeden yeşil kalır).
--
-- Fonksiyon gövdesi 20260806160000_servis_sema.sql'den (grant dahil) AYNEN
-- kopyalandı — kaynak dosya DÜZENLENMEDİ (migration'lar geçmişe dönük
-- değiştirilmez, `create or replace` ile üzerine yazılır). YALNIZ yukarıda
-- açıklanan iki atama satırı değişti; diğer HER SATIR birebir aynı.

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
  v_existing service_routes%rowtype;
  v_route_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin güzergah kaydedebilir (brief AYNEN).
  if v_role not in ('owner', 'admin') then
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

  -- Şoför-rol guard'ı (TASARIM KARARI, brief AYNEN): driver_staff_id doluysa
  -- AYNI org + role='servis' + aktif olmalı — değilse gecersiz_girdi (ham
  -- FK-cast hatası sızdırmadan ÖNCE biçim regex'i, save_staff_member'ın
  -- user_id korelasyon guard'ı kalıbı AYNEN).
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

  if p_route is null then
    insert into service_routes (
      organization_id, name, plate, driver_staff_id, phone, capacity, active
    ) values (
      p_org, v_name, nullif(v_plate, ''), v_driver_id, nullif(v_phone, ''), v_capacity, v_active
    )
    returning id into v_route_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi — FOR UPDATE ile
    -- satır kilidi (save_staff_member emsali AYNEN).
    select * into v_existing from service_routes
     where id = p_route and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update service_routes
       set name = v_name,
           plate = nullif(v_plate, ''),
           driver_staff_id = v_driver_id,
           phone = nullif(v_phone, ''),
           capacity = v_capacity,
           active = v_active
     where id = p_route and organization_id = p_org;

    v_route_id := p_route;
  end if;

  -- Audit (TASARIM KARARI 4): ad/plaka/telefon YAZILMAZ — yalnız route_id/
  -- active/driver_staff_id (yapısal alanlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.saved', 'service_route', v_route_id,
          jsonb_build_object('route_id', v_route_id, 'active', v_active, 'driver_staff_id', v_driver_id));

  return v_route_id;
end;
$$;
revoke execute on function public.save_service_route(uuid, uuid, jsonb) from public;
grant execute on function public.save_service_route(uuid, uuid, jsonb) to authenticated, service_role;
