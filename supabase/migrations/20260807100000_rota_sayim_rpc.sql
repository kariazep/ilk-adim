-- v1.1 sertleştirme paketi Görev 1 — servis-rota öğrenci sayım asimetrisinin
-- kapanışı: get_org_route_child_counts(p_org) SECURITY DEFINER RPC. Kaynak:
-- .superpowers/sdd/2026-08-06-v1-1-sertlestirme-paketi/task-1-brief.md (Adım
-- 1 AYNEN) + emsal: 20260805180000_saglik_liste_rpc.sql (başlık-yorum
-- düzeni + current_role rol-kapısı kalıbı, salt-okunur agrega İÇİN abonelik
-- kapısı YOK ilkesi).
--
-- ASİMETRİ (D4-G7 kapanışı — brief AYNEN): /transport ekranı (guzergah-
-- listesi.tsx) rota-başına öğrenci sayısını İSTEMCİDE
-- `rotayaAtanmisCocuklar(children, routeId).length` ile hesaplıyordu;
-- `children` ise fetchTransportChildren'ın `children` tablosu SELECT'i —
-- `children_select` RLS'i (20260727221226_domain_core.sql) owner/admin'i
-- org-tümüne, teacher'ı İSE YALNIZ `current_teacher_child_ids()`'e (kendi
-- sınıfının çocukları) DARALTIYOR. Sonuç: bir çocuk teacher'ın SINIF-DIŞI bir
-- sınıftaysa ve bir rotaya atanmışsa, teacher'ın gördüğü rota-öğrenci sayısı
-- GERÇEKTEN EKSİK ÇIKAR (hata fırlatmadan, sessizce yanlış bir sayı — servis
-- kapasitesi/doluluk kararları için yanıltıcı). Bu RPC SECURITY DEFINER
-- olarak org-TÜM sayımı döner: PII DÖNMEZ (yalnız route_id + count), veli
-- tarafının zaten dar bir RPC'si var (get_child_route_info,
-- 20260806170000_servis_veli_rpc.sql) — bu RPC'ye veli erişemez.
--
-- Kapı: owner/admin/teacher (get_org_health_consent_status İLE AYNI üçlü).
-- Abonelik kapısı YOK — salt-okunur agrega, get_org_health_consent_status
-- emsali AYNEN (bir görüntüleme sorgusu, kota tüketmez, audit YAZILMAZ).

create or replace function public.get_org_route_child_counts(p_org uuid)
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
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;
  return query
  select c.service_route_id, count(*)::integer
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and c.service_route_id is not null
  group by c.service_route_id;
end;
$$;

revoke execute on function public.get_org_route_child_counts(uuid) from public;
grant execute on function public.get_org_route_child_counts(uuid) to authenticated, service_role;
