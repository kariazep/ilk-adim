-- G20 Faz 4B — son-aktif-kampüs koruması. `locations` tablosu client'a
-- doğrudan UPDATE'e açık (RPC yok, 20260811100000_g20_lokasyon_temel.sql:99-
-- 102 policy'si); UI (routes/settings/locations.tsx) son aktif kampüste
-- pasife-alma butonunu disabled bırakır — bu BİRİNCİ sigorta, tarayıcıda
-- atlanabilir (devtools/doğrudan PostgREST çağrısı). Bu migration'ın
-- trigger'ı İKİNCİ (gerçek) sigorta: bir org'un TÜM kampüsleri pasife
-- alınırsa Faz 2'nin `set_location_id_default()` trigger'ı (20260812100000_
-- g20_lokasyon_kolonlar.sql) "tam 1 aktif kampüs" arayacağından o okulda
-- HER YENİ YAZMA (children/attendance/invoices/... 19 Layer-A tablosu)
-- location_id NOT NULL ihlaliyle düşer — okul kendi kendini yazmaya kapatır.
-- Bu trigger böyle bir duruma girişi baştan engeller.
--
-- Kaynak: G20 Faz 4B görev kartı B4 (Fable onaylı).
--
-- GERİ ALMA:
--   drop trigger if exists son_aktif_kampus_koruma on public.locations;
--   drop function if exists public.protect_last_active_location();

create or replace function public.protect_last_active_location()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.is_active and not new.is_active
     and not exists (
       select 1 from locations
       where organization_id = new.organization_id and id <> new.id and is_active
     ) then
    raise exception 'son_aktif_kampus';
  end if;
  return new;
end; $$;

create trigger son_aktif_kampus_koruma before update on public.locations
  for each row execute function public.protect_last_active_location();
