-- G21 Devir kapanışı A — `get_org_route_child_counts`e opsiyonel `p_location`
-- kampüs süzgeci. Kaynak: G21 Devir kapanışı A görev kartı (Opus) ADIM 2.
-- Taban: 20260812130000_g20_lokasyon_okuma.sql:485-517 (mevcut gövde) +
-- p_location kapısı deseni 20260812170000_g20_kampus_kirilim.sql:295-297
-- (`get_child_health_summary`).
--
-- İMZA DEĞİŞİYOR (`(uuid)` → `(uuid, uuid default null)`) → `create or
-- replace` YAZILMAZ, `drop` + `create` ZORUNLU: `create or replace` yalnız
-- AYNI imzalı bir fonksiyonun gövdesini değiştirir, farklı imzalı bir
-- çağrı YENİ BİR OVERLOAD yaratır — PostgREST'in fonksiyon adına göre RPC
-- çözümlemesi iki overload'da BELİRSİZLEŞİR (20260812170000_g20_kampus_
-- kirilim.sql:99-107 dersi AYNEN, o migration da bu yüzden `drop` kullandı).
--
-- ⚠ `drop` fonksiyonun ACL'ini (grant/revoke geçmişini) SİLER — yeni CREATE
-- edilen fonksiyon Postgres'in VARSAYILANIYLA (PUBLIC'e EXECUTE açık)
-- başlar. Grant bloğu bu yüzden YENİ imzayla YENİDEN yazılır (dörtlü kalıp,
-- 20260813120000_g21_sofor_rpc.sql:567-570 `get_drivers` AYNEN): revoke
-- public + revoke anon + revoke authenticated + grant authenticated,
-- service_role. Rol kapısı (`role_can(..., 'org.staff')`) ve mevcut
-- `current_location_ids` süzgeci (rota-öğrenci sayımının org-dar hâli)
-- DEĞİŞMEDİ — yalnız EKLENEN opsiyonel `p_location` parametresi çağıranın
-- ZATEN erişebildiği kampüsler kümesini daha da DARALTABİLİR (owner/admin/
-- teacher — abonelik kapısı hâlâ YOK, salt-okunur agrega).
--
-- Süzgeç HANGİ tablonun `location_id`'sine uygulanır? Sayım ÇOCUK bazlı
-- (`group by c.service_route_id`) — bu yüzden `children.location_id`
-- (takma ad `c`) süzülür, `service_routes`in KENDİ `location_id`'si DEĞİL
-- (bir rota L1'de tanımlı olsa da L2'deki bir çocuğa atanmış olabilir —
-- kaydın "doğru" kampüsü ÇOCUĞUNKİ, servis-öğrenci ilişkisi org-tüm bir
-- köprü, kampüs-yerel değil).
--
-- GERİ ALMA — önceki gövde (BİREBİR) 20260812130000_g20_lokasyon_okuma.sql:
-- 488-517 (`create or replace function public.get_org_route_child_counts(
-- p_org uuid) ...`) `drop function if exists public.get_org_route_child_
-- counts(uuid, uuid);` SONRASI yeniden uygulanmalı, ardından ORİJİNAL
-- grant bloğu (20260807100000_rota_sayim_rpc.sql:55-56) yeniden yazılmalı:
--   drop function if exists public.get_org_route_child_counts(uuid, uuid);
--   create or replace function public.get_org_route_child_counts(p_org uuid) ... (eski gövde)
--   revoke execute on function public.get_org_route_child_counts(uuid) from public;
--   grant execute on function public.get_org_route_child_counts(uuid) to authenticated, service_role;

drop function if exists public.get_org_route_child_counts(uuid);

create function public.get_org_route_child_counts(p_org uuid, p_location uuid default null)
returns table (route_id uuid, cocuk_sayisi integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: owner/admin/teacher — veli tarafının kendi dar RPC'si var
  -- (get_child_route_info). Abonelik kapısı YOK (salt-okunur agrega,
  -- get_org_health_consent_status emsali). PII DÖNMEZ — yalnız sayım:
  -- teacher'ın children_select RLS'i kendi sınıfına daraltır, bu RPC
  -- DEFINER olarak org-tüm SAYIMI döner (D4-G7 asimetri kapanışı).
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- G21 Devir kapanışı A — p_location kapısı: çağıranın ZATEN erişemediği
  -- bir kampüs istenirse erken 'yetkisiz' (get_child_health_summary İLE
  -- AYNI desen).
  if p_location is not null and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  return query
  select c.service_route_id, count(*)::integer
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and c.service_route_id is not null
    -- G20 Faz 3b (S5) — lokasyon filtresi (çağıranın erişebildiği kampüsler).
    and c.location_id in (select public.current_location_ids(p_org))
    -- G21 Devir kapanışı A — opsiyonel tek-kampüs daraltması.
    and (p_location is null or c.location_id = p_location)
  group by c.service_route_id;
end;
$$;

revoke execute on function public.get_org_route_child_counts(uuid, uuid) from public;
revoke execute on function public.get_org_route_child_counts(uuid, uuid) from anon;
revoke execute on function public.get_org_route_child_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_org_route_child_counts(uuid, uuid) to authenticated, service_role;
