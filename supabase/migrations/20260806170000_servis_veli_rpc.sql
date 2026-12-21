-- Dalga 4 (operasyon) Görev 8 — Veli "Servis" kartı: dar salt-okunur RPC
-- `get_child_route_info(p_org, p_child)`. Kaynak: .superpowers/sdd/
-- 2026-08-06-dalga-4-operasyon/gorev-8-brief.md (Görev 8 Adım 1) + orkestratör
-- devir notu (BAĞLAYICI çözüm AYNEN) + git show 4ff0a4c:src/components/
-- service/ParentServiceCard.tsx (alanlar :58-88 — rota adı/plaka/şoför adı/
-- telefon; kaynak veliye service_routes'u TENANT-GENELİ okutuyordu, bkz.
-- 20260806160000_servis_sema.sql TASARIM KARARI 3 DARALTMA gerekçesi).
--
-- NEDEN AYRI BİR RPC (tabloya veli-SELECT açmak yerine) — G6'nın
-- `service_routes_guardian_select` policy'si zaten veliye KENDİ çocuğunun
-- rotasını (name/plate/phone/active/driver_staff_id) doğrudan SELECT ile
-- açıyor. Ama `driver_staff_id`nin GÜNCEL adı `staff_members` tablosunda —
-- o tabloya veli-SELECT policy'si HİÇ YOK (G2/G3 personel şeması, yalnız
-- owner/admin+teacher). Veli client'ta `staff_members`i AYRICA sorgulayamaz.
-- Çözüm: consents-teacher §19 "dar-RPC" deseni AYNEN (get_child_health_summary
-- kalıbı, 20260805170000_saglik_rpc.sql) — SECURITY DEFINER bir fonksiyon
-- guardian-of-child'ı doğrular, staff_members JOIN'ini KENDİSİ (RLS'i atlayarak)
-- yapar, yalnız şoförün ADINI (rol/vardiya/telefon gibi diğer personel
-- alanlarını DEĞİL) dışarı sızdırır. Bu RPC service_routes tablosunun DOĞRUDAN
-- SELECT'ine bir ALTERNATİF değil, ONUN ÜZERİNE ek bir alan (driver_name)
-- taşıyan bir GÜÇLENDİRME — servis-karti.tsx tabloyu DEĞİL, YALNIZ bu RPC'yi
-- çağırır (tek kaynak, iki ayrı sorgu/iki ayrı tutarsızlık riski YOK).
--
-- TASARIM KARARI 1 (abonelik kapısı YOK — get_child_health_summary/unread_
-- summary emsali AYNEN): bu bir OKUMA, kota tüketen bir yazma değil; ÜÇ KAPI
-- yalnız RPC'nin YAZDIĞI/mutasyon uyguladığı yollarda bağlayıcı (save_service_
-- route/delete_service_route/assign_child_route zaten G6'da ÜÇ KAPI'lı).
--
-- TASARIM KARARI 2 (rota atanmamışsa/rota bulunamazsa NULL — hata DEĞİL):
-- brief AYNEN "rota yoksa null döner (hata değil — boş durum)". İki durum
-- AYNI NULL'a düşer: (a) children.service_route_id hiç dolu değil, (b)
-- dolu ama işaret ettiği satır artık yok (on delete set null zaten bunu
-- önler, ama savunma amaçlı — delete_service_route'un kendisi zaten atomik
-- NULL'lıyor, bu dal pratikte ölü ama fail-soft ilkesi gereği bırakılır).
-- servis-karti.tsx bu NULL'ı ParentServiceCard.tsx:90-100'ün kaynak-sadık
-- boş durumuna çevirir.
--
-- TASARIM KARARI 3 (NULL-ŞOFÖR — orkestratör devir notu AYNEN): driver_
-- staff_id NULL olabilir (G6 şeması, "atanmadı" durumu normal) — bu durumda
-- `driver_name` de jsonb'de NULL döner, ham SQL NULL asla sızmaz (jsonb_
-- build_object bir SQL NULL'ı JSON null'a çevirir, bu GÜVENLİ — servis-
-- karti.tsx "Şoför atanmadı" metnini bu null'a göre basar).
--
-- TASARIM KARARI 4 (org-korelasyon guard'ı — get_child_health_summary'nin
-- AYNI ikinci guard'ı BİREBİR): `current_guardian_child_ids()` org-agnostik
-- (yalnız `auth.uid()`e göre TÜM org'lardaki guardian bağlarını döner) — bu
-- yüzden TEK BAŞINA yetmez; çocuğun GERÇEKTEN p_org'a ait + silinmemiş
-- olduğu AYRICA doğrulanır. Bir veli kendi gerçek çocuğunun id'sini BAŞKA
-- bir org id'siyle (ör. org-B) göndererek bu RPC'yi çağırırsa (çocuk org-A'ya
-- ait, p_org=org-B) bu ikinci guard'da 'yetkisiz' ile düşer — pgTAP'teki
-- "org-B" assert'i bunu hedefler.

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
  -- ÇAĞIRANIN KENDİ çocuğu (owner/admin/teacher BU RPC'yi kullanmaz, onlar
  -- zaten service_routes'a doğrudan SELECT erişimine sahip — G6 TASARIM
  -- KARARI 3 org-geneli policy'ler).
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Org-korelasyon guard'ı (TASARIM KARARI 4) — çocuk GERÇEKTEN p_org'a ait
  -- + silinmemiş; AYNI zamanda service_route_id'yi de bu tek sorguda okur.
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

  -- Köprü yetim kaldıysa (pratikte on delete set null/delete_service_route
  -- atomik-null'u önler, savunma amaçlı) — YİNE boş durum, hata değil.
  if not found then
    return null;
  end if;

  -- Şoför adı — driver_staff_id NULL olabilir (TASARIM KARARI 3), bu durumda
  -- v_driver_name NULL kalır (SELECT INTO satır bulamazsa değişkeni
  -- DOKUNMADAN bırakır, bu yüzden başlangıç NULL'u AYNEN korunur).
  if v_route.driver_staff_id is not null then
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
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.get_child_route_info(uuid, uuid) from public;
grant execute on function public.get_child_route_info(uuid, uuid) to authenticated, service_role;
