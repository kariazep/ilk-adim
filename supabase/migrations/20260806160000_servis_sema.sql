-- Dalga 4 (operasyon) Görev 6 — service_routes (servis güzergahı) şeması +
-- children.service_route_id köprüsü + 3 RPC (save_service_route/
-- delete_service_route/assign_child_route). Kaynak: .superpowers/sdd/
-- 2026-08-06-dalga-4-operasyon/gorev-6-brief.md (Görev 6 Adım 1) +
-- docs/superpowers/specs/2026-08-06-dalga-4-operasyon-design.md §3 + git show
-- 4ff0a4c:src/types.ts:351-362 (ServiceRoute — İlkadım klonu) + git show
-- 4ff0a4c:src/components/service/ServiceSection.tsx (ekle/liste/kapasite
-- uyarısı/şoför-telefon otomatiği) + ParentServiceCard.tsx (veli salt-okunur
-- kart alanları) + orkestratör devir notu (Görev 1→6 BAĞLAYICI — staff_members
-- şeması/seed şoförü e03).
--
-- TASARIM KARARI 1 (kolon listesi — design spec §3 HARFİYEN, kaynak sayımını
-- YENER): design spec'in service_routes bulleti `name/plate/driver_staff_id/
-- phone/capacity/active/created_at` sayar — kaynağın (ServiceRoute tipi)
-- `driverName` alanı (şoförün adının RUTIN'e "kesit" olarak kopyalanması,
-- şoför kaydı silinse de okunur kalması için) spec'te YOK. Bu BİLİNÇLİ bir
-- sadeleştirme: driver_staff_id zaten staff_members'a FK'lidir (`on delete set
-- null`), şoförün GÜNCEL adı G7/G8 ekranlarında bir JOIN ile okunur —
-- redundant bir driver_name kolonu (senkronizasyon yükü + iki kaynağın
-- birbirinden sapma riski) İSTENMEDİ. Yalnız `phone` snapshot kalır (spec
-- AYNEN: "şoför seçilince UI otomatik doldurur, bağımsız düzenlenebilir" —
-- şoförün telefonundan FARKLI bir rota-özel iletişim numarası olabilir, o
-- yüzden şoför kaydına canlı-bağlı DEĞİL, bir kerelik kopya).
--
-- TASARIM KARARI 2 (CHECK kapsamı — personel/staff_leaves emsali AYNEN):
-- yalnız domain-invariant'lar (business kararıyla DEĞİŞMEYEN yapısal
-- kurallar) tablo CHECK'i alır — `capacity is null or capacity > 0`
-- (staff_leaves'in `end_date >= start_date` kalıbı AYNEN). name/plate/phone
-- uzunluk-biçim doğrulaması personel şemasının TASARIM KARARI 4'ündeki AYNI
-- ilkeyle yalnız RPC'nin girdi kapısında (SQL kapısı) + @shared/transport
-- guzergahSchema'da (istemci kapısı) yapılır — tablo CHECK'i YOK (iş kuralı
-- gelecekte değişebilir bir sınır, capacity>0 gibi yapısal bir invaryant
-- DEĞİL).
--
-- TASARIM KARARI 3 (RLS SELECT — brief Adım 1 HARFİYEN): personel org-geneli
-- staff_members'taki İKİ AYRI policy kalıbı AYNEN kopyalanır (owner/admin +
-- teacher, TASARIM KARARI 3 orada: "vardiya çizelgesi org-geneli görünürlük
-- ihtiyacı" — servis güzergahı da AYNI mantıkla öğretmenin bilmesi gereken bir
-- operasyonel bilgi, örn. "bu çocuk hangi serviste"). Veli DAR bir policy'yle
-- YALNIZ kendi çocuğunun bağlı olduğu rotayı görür (`classes_guardian_select`/
-- `absence_notices_guardian_select` kalıbı — İlkadım (ParentServiceCard.tsx
-- başlık yorumu: "firestore.rules: service_routes okuma tenant-içi TÜM
-- rollere açık") TENANT-GENELİ okutuyordu; DARALTMA belgeli sapma — bir
-- velinin BAŞKA bir çocuğun servis güzergahını/şoförünü/telefonunu görmesi
-- için ürün gereksinimi YOK, veri-minimizasyonu ilkesi bağlayıcı).
--
-- TASARIM KARARI 4 (audit diff — veri-minimizasyonu, brief'in child_assigned
-- için AÇIKÇA istediği "ad/plaka girmez" ilkesi ÜÇ eyleme de GENİŞLETİLDİ):
-- brief yalnız `service_route.child_assigned` için diff şeklini yazar
-- (child_id+route_id), ama Global Kısıtlar'daki genel veri-minimizasyonu
-- ilkesi (staff.saved/contact.updated emsalleri) ışığında `service_route.
-- saved`/`service_route.deleted` diff'leri de YAPISAL alanlarla sınırlı
-- tutuldu: saved → route_id+active+driver_staff_id (şoför değişimi
-- operasyonel olarak izlenmeye değer bir olay — kişinin KENDİSİ değil, bir
-- id-ilişkisi); deleted → route_id. name/plate/phone (tanımlayıcı/iletişim
-- alanları) hiçbir diff'e GİRMEZ.
--
-- TASARIM KARARI 5 (assign_child_route hata kodları — create_absence_notice/
-- add_child_contact'ın org-korelasyon kalıbı AYNEN): çocuk org'a ait
-- değilse/silinmişse `yetkisiz` (yetki sınırı — org-korelasyon guard'ı HER
-- YERDE bu kodu kullanır); rota org'a ait değilse/bulunamazsa `gecersiz_girdi`
-- (save_staff_member'ın update-path org-korelasyonu AYNEN — geçersiz bir id
-- referansı); rota bulunur ama PASİF'se `gecersiz_durum` (brief AYNEN, tek
-- açık durum-kontrolü — kapasite kontrolü YOK, İlkadım birebir).

-- ════════════════════════════════════════════════════════════════════
-- 1. service_routes tablosu — organization_id İLK kolon.
-- ════════════════════════════════════════════════════════════════════

create table service_routes (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plate text,
  -- UI yalnız aktif 'servis' rolünü listeler (ServiceSection.tsx driverStaff
  -- filtresi) — RPC AYRICA rolü/aktifliği doğrular (TASARIM KARARI 5,
  -- save_service_route). Şoför kaydı silinirse köprü NULL'a düşer, rota KALIR
  -- (staff_members.user_id kalıbıyla AYNI "geçmiş bozulmaz" ilkesi).
  driver_staff_id uuid references staff_members(id) on delete set null,
  -- Rota-özel iletişim numarası — şoför seçilince UI otomatik doldurur
  -- (ServiceSection.tsx:83-89 emsali), ama şoför kaydına CANLI bağlı değildir,
  -- bağımsız düzenlenebilir (TASARIM KARARI 1).
  phone text,
  capacity integer,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_routes_capacity_check check (capacity is null or capacity > 0)
);
create index on service_routes (organization_id);
-- G7 (/transport) aktif/pasif filtresi + assign_child_route'un "rota org'a
-- ait + AKTİF" guard sorgusu için — staff_members_org_active_idx emsali.
create index service_routes_org_active_idx on service_routes (organization_id, active);

create trigger set_updated_at before update on public.service_routes
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. children.service_route_id köprüsü — brief AYNEN, on delete set null
--    (delete_service_route AYRICA aynı transaction'da bu kolonu NULL'lar,
--    TASARIM KARARI aşağıda RPC 2'de; FK'nin kendisi de bir güvenlik ağı).
-- ════════════════════════════════════════════════════════════════════

alter table children
  add column service_route_id uuid references service_routes(id) on delete set null;

-- G7 "bu rotada kaç çocuk" sorgusu + G8 veli kartının kendi çocuğunu bulması
-- için.
create index children_service_route_idx on children (service_route_id);

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS — SELECT: personel org-geneli (owner/admin + teacher, staff_members
--    TASARIM KARARI 3 emsali AYNEN) + veli DAR (TASARIM KARARI 3). Yazma
--    policy'si HİÇ YOK — yalnız aşağıdaki SECURITY DEFINER RPC'ler.
-- ════════════════════════════════════════════════════════════════════

alter table service_routes enable row level security;

create policy "service_routes_admin_select" on service_routes
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "service_routes_teacher_select" on service_routes
  for select using ( coalesce(public.current_role(organization_id), '') = 'teacher' );

-- Veli: YALNIZ kendi çocuğunun/çocuklarının bağlı olduğu rota — brief AYNEN
-- (classes_guardian_select kalıbı, TASARIM KARARI 3'te DARALTMA gerekçesi).
create policy "service_routes_guardian_select" on service_routes
  for select using (
    id in (
      select service_route_id from children
      where id in (select public.current_guardian_child_ids())
        and service_route_id is not null
    )
  );

-- Yalnız SELECT grant'ı — staff_members/child_contacts İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız aşağıdaki
-- SECURITY DEFINER RPC'lerden geçer (fonksiyon sahibi olarak RLS'i atlar).
grant select on service_routes to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. save_service_route(p_org, p_route, p_data jsonb) returns uuid —
--    owner/admin; ÜÇ KAPI; p_route null→create, doluysa→update (org-
--    korelasyonlu, FOR UPDATE). p_data anahtarları (camelCase, @shared/
--    transport guzergahSchema İLE BİREBİR): name/plate/driverStaffId/phone/
--    capacity/active.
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
    v_capacity := (p_data->>'capacity')::integer;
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
  v_active := (p_data->>'active')::boolean;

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

-- ════════════════════════════════════════════════════════════════════
-- 5. delete_service_route(p_org, p_route) returns void — owner/admin; ÜÇ
--    KAPI; FOR UPDATE; öğrenci bağlarını AYNI transaction'da NULL'lar
--    (İlkadım çağırana bırakırdı — bizde atomik, belgeli iyileştirme).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.delete_service_route(
  p_org uuid,
  p_route uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (save_service_route/resolve_* emsali AYNEN).
  select * into v_route from service_routes
   where id = p_route and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- BELGELİ İYİLEŞTİRME (İlkadım deleteRoute'u öğrencilerin serviceRouteId'
  -- sini TEMİZLEMEZDİ — ServiceSection.tsx başlık yorumu "bu bileşenin işi"
  -- diyordu, yani UI'ın sorumluluğuna bırakılmıştı, çağıran unutursa yetim
  -- kayıt riski vardı). Burada AYNI transaction'da atomik yapılır — çocuk
  -- bağı FK'nin `on delete set null`ı beklemeden, silme İLE BİRLİKTE temizlenir.
  update children set service_route_id = null
   where service_route_id = p_route and organization_id = p_org;

  delete from service_routes where id = p_route and organization_id = p_org;

  -- Audit (TASARIM KARARI 4): diff yalnız route_id (staff.deleted kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.deleted', 'service_route', p_route,
          jsonb_build_object('route_id', p_route));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. assign_child_route(p_org, p_child, p_route default null) returns void —
--    owner/admin; ÜÇ KAPI; p_route null=çıkar; kapasite kontrolü YOK
--    (İlkadım birebir — UI amber banner, G7'nin kapsamı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.assign_child_route(
  p_org uuid,
  p_child uuid,
  p_route uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if v_role not in ('owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (create_absence_notice/add_child_
  -- contact'taki org-korelasyon deseni AYNEN — TASARIM KARARI 5).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  if p_route is not null then
    -- Rota org'a ait değilse/bulunamazsa gecersiz_girdi (TASARIM KARARI 5).
    select * into v_route from service_routes
     where id = p_route and organization_id = p_org;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- PASİF rotaya atama gecersiz_durum (brief AYNEN) — kapasite kontrolü
    -- BİLEREK YOK (İlkadım birebir davranış, G7 UI'da amber uyarı verir).
    if v_route.active = false then
      raise exception 'gecersiz_durum';
    end if;

    update children set service_route_id = p_route
     where id = p_child and organization_id = p_org;
  else
    -- null = çıkar.
    update children set service_route_id = null
     where id = p_child and organization_id = p_org;
  end if;

  -- Audit (brief AYNEN): diff YALNIZ child_id+route_id — ad/plaka GİRMEZ.
  -- p_route null olduğunda diff.route_id de null (çıkar olayının kaydı).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.child_assigned', 'child', p_child,
          jsonb_build_object('child_id', p_child, 'route_id', p_route));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_service_route(uuid, uuid, jsonb) from public;
grant execute on function public.save_service_route(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.delete_service_route(uuid, uuid) from public;
grant execute on function public.delete_service_route(uuid, uuid) to authenticated, service_role;

revoke execute on function public.assign_child_route(uuid, uuid, uuid) from public;
grant execute on function public.assign_child_route(uuid, uuid, uuid) to authenticated, service_role;
