-- G78 Dalga B (Sonnet-B) — `admin_list_audit_actors` 90 gün penceresi dışında
-- kalan `?aktor=` eski aktörünü Select'te göstermek için yeni imza:
-- `p_dahil uuid default null` — pencere içi aktörler ∪ (p_dahil platform
-- admin ise o profil, pencere dışında olsa da). Kaynak: docs/superpowers/
-- plans/2026-09-22-g78-urun-devirleri.md K13 + "Dalga B" Sonnet-B kartı BB1.
--
-- ⚠ DÜZELTME (Opus keşfi — plan taslağının `select p.id, p.email from
-- profiles p` satırı YANLIŞ): `profiles` tablosunda `email` KOLONU YOKTUR
-- (20260727214711_platform.sql:25-33) — e-posta yalnız `auth.users`tan
-- gelir (mevcut gövdenin `join auth.users u on u.id = p.id` deseniyle
-- AYNI, 20260920100000_g70_platform_sertlestirme_crud.sql:522-526). Yeni
-- gövde bu yüzden CTE ile yazılır; CTE kolonu `returns table`ın OUT
-- değişkeniyle (`id`,`email`) ad çakışmasını önlemek için `eposta`
-- adlandırılır.
--
-- İmza değişti (`()` -> `(uuid)`) — `create or replace` farklı imzalı bir
-- fonksiyonu DEĞİŞTİRMEZ, YENİ bir fonksiyon yaratır ve eskisi veritabanında
-- ACL'siz/artık olarak kalırdı (95_g40_grant_paritesi.sql bunu yakalar) —
-- bu yüzden eski imza AÇIKÇA düşürülür (20260917150000_g67_yil_devri.sql:
-- 125-129 emsali, `cari_egitim_yili` imza değişimi).
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.admin_list_audit_actors(uuid);
--
--   create function public.admin_list_audit_actors()
--   returns table (id uuid, email text)
--   language plpgsql
--   stable
--   security definer
--   set search_path = public
--   as $$
--   begin
--     if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
--       raise exception 'yetkisiz';
--     end if;
--
--     return query
--     select distinct p.id, u.email::text
--       from audit_log al
--       join profiles p on p.id = al.actor_id
--       join auth.users u on u.id = p.id
--      where p.is_platform_admin
--        and al.created_at > now() - interval '90 days'
--        and al.action = any(public.admin_audit_actions())
--      order by u.email::text;
--   end;
--   $$;
--
--   revoke all on function public.admin_list_audit_actors() from public, anon, authenticated;
--   grant execute on function public.admin_list_audit_actors() to authenticated;

drop function if exists public.admin_list_audit_actors();

-- admin_list_audit_actors(p_dahil) — Son 90 gün, YALNIZ platform yetkilisi
-- aktörler (okul kullanıcıları HİÇBİR KOŞULDA dönmez) ∪ `p_dahil` verilmişse
-- ve platform admin ise o profil (pencere dışında bile, `?aktor=` eski
-- aktörünü göstermek için — K13).
create function public.admin_list_audit_actors(p_dahil uuid default null)
returns table (id uuid, email text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  return query
  with kapsam as (
    select distinct p.id as aktor_id, u.email::text as eposta
      from audit_log al
      join profiles p on p.id = al.actor_id
      join auth.users u on u.id = p.id
     where p.is_platform_admin
       and al.created_at > now() - interval '90 days'
       and al.action = any(public.admin_audit_actions())
    union
    select p.id, u.email::text
      from profiles p
      join auth.users u on u.id = p.id
     where p_dahil is not null
       and p.id = p_dahil
       and p.is_platform_admin
  )
  select k.aktor_id, k.eposta
    from kapsam k
   order by k.eposta;
end;
$$;

revoke all on function public.admin_list_audit_actors(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_audit_actors(uuid) to authenticated;
