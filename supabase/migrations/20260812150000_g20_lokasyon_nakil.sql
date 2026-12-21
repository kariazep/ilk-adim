-- G20 Faz 3c (Faz 3'ün son kartı) — `transfer_child` nakil RPC'si +
-- `class_teachers` atamasında lokasyon iş kuralı.
--
-- Bölüm 1 (transfer_child): bir çocuğu bir lokasyondan diğerine taşır.
-- Kapı sırası: hedef satır (FOR UPDATE) → rol (org.admin) → abonelik →
-- kaynak lokasyon erişimi → hedef lokasyon geçerliliği (aynı org + aktif) →
-- hedef lokasyon erişimi → idempotency (no-op, audit YOK) → güncelleme →
-- audit. Geçmiş kayıtlar (attendance/invoices/payments/daily_reports/
-- medication_logs/development_reports/absence_notices/media_items/
-- communication_logs) DONDURULUR — nakilde DOKUNULMAZ, oluştukları
-- lokasyonun damgasını korurlar (plan §0 karar 4, kasıtlı tasarım). Nakilden
-- SONRA bu çocuk için üretilecek yeni kayıtlar Faz 2'nin
-- `set_location_id_default()` trigger'ı sayesinde `child_id` →
-- `children.location_id` üzerinden YENİ lokasyona otomatik damgalanır — ek
-- kod GEREKMEZ.
--
-- Bölüm 2 (class_teachers kuralı): `class_teachers`'a yazan hiçbir RPC yok
-- (frontend doğrudan RLS üzerinden yazıyor, `apps/web/src/features/
-- classes/api.ts:197,204`) — bu yüzden kural RPC'ye değil,
-- `class_teachers_insert` policy'sinin WITH CHECK'ine girer: atanan
-- öğretmenin (`class_teachers.user_id`) sınıfın lokasyonuna erişimi olmalı.
-- Yardımcı `user_can_access_location()` ÇAĞIRANI değil ATANAN kullanıcıyı
-- baz alır (owner dalı zorunlu — owner'ın `user_locations` satırı yoktur,
-- Faz 1 kararı; bu dal olmadan küçük bir okulda kendi sınıfına öğretmen
-- olarak atanan owner bloklanırdı). `class_teachers_delete` policy'sine
-- DOKUNULMADI — atama kaldırmak her zaman serbest kalır.
--
-- Kaynak: G20 Faz 3c görev kartı (Opus), D1 kararı (Fable onaylı,
-- docs/plans/20-lokasyon.md commit 10a5528): nakilde `service_route_id` de
-- null'lanır (rota da kampüse bağlı bir atama).
--
-- Düzeltme turu 1 (Opus incelemesi, ÖNEMLİ): `user_can_access_location()`
-- çağıran kapısı olmadan yayınlanmıştı — herhangi bir authenticated
-- kullanıcı rastgele (user, org, location) üçlüsünü yoklayabiliyordu
-- (user_locations_select RLS'inin atlanması). Fonksiyon artık yalnız
-- çağıranın üye olduğu org hakkında yanıt veriyor (bkz. B1 yorumu).
-- Migration YEREL — hiçbir ortama uygulanmadı, bu yüzden ayrı bir düzeltme
-- migration'ı yerine bu dosya yeni commit'le güncellendi (Faz 2 düzeltme
-- turundaki emsalle aynı).
--
-- GERİ ALMA:
--   drop function if exists public.transfer_child(uuid, uuid);
--   drop function if exists public.user_can_access_location(uuid, uuid, uuid);
--   class_teachers_insert için Faz öncesi gövdeye dönüş
--   (20260808110000_merkez_policyler_a.sql:55-56 birebir):
--     drop policy "class_teachers_insert" on class_teachers;
--     create policy "class_teachers_insert" on class_teachers
--       for insert with check ( public.role_can(public.current_role(organization_id), 'class.manage') );

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — transfer_child(p_child uuid, p_target_location uuid).
-- Org parametresi YOK — çocuktan türetilir (emsal: soft_delete_child,
-- 20260808130000_merkez_rpc_uyelik.sql:556).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.transfer_child(p_child uuid, p_target_location uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_child children%rowtype;
  v_org uuid;
begin
  -- 1) Çocuk satırını FOR UPDATE ile oku (delete_expense'in FOR UPDATE
  -- kalıbı AYNEN, 20260808150000_merkez_rpc_operasyon.sql:2012).
  select * into v_child from children where id = p_child and deleted_at is null for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  v_org := v_child.organization_id;

  -- 3) Rol.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- 4) Abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- 5) Kaynak lokasyon erişimi.
  if v_child.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- 6) Hedef lokasyon geçerliliği: aynı org'a ait VE aktif olmalı (pasif
  -- lokasyona nakil reddi — kartın açık gereği). Yanlış org da AYNI kodla
  -- (gecersiz_girdi) düşer, bilgi sızdırmaz.
  if not exists (
    select 1 from locations where id = p_target_location and organization_id = v_org and is_active
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- 7) Hedef lokasyon erişimi. Owner için AYRI muafiyet YAZILMADI —
  -- current_location_ids owner'a org'un TÜM lokasyonlarını döndürdüğü için
  -- hem 5 hem 7 owner için doğal olarak geçer.
  if p_target_location not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- 8) İdempotency: aynı hedefe ikinci çağrı no-op — audit YAZILMAZ
  -- (import_meb_event'in idempotent tekrarında audit yazmaması emsali,
  -- 29_events.sql:206-208 testiyle kanıtlı).
  if v_child.location_id = p_target_location then
    return;
  end if;

  -- 9) Güncelleme.
  update children
     set location_id = p_target_location,
         class_id = null,
         service_route_id = null      -- D1 ONAYLI: rota da kampuse bagli atama
   where id = p_child;

  -- 10) Audit — KVKK: çocuk adı/soyadı diff'e GİRMEZ (veri-minimizasyonu,
  -- D4 ilkesi) — yalnız id'ler.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.transferred', 'child', p_child,
          jsonb_build_object('child_id', p_child,
                              'from_location', v_child.location_id,
                              'to_location', p_target_location));
end;
$$;

revoke execute on function public.transfer_child(uuid, uuid) from public;
grant execute on function public.transfer_child(uuid, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 2 — class_teachers atamasında lokasyon iş kuralı.
-- ════════════════════════════════════════════════════════════════════

-- B1 — Yardımcı fonksiyon: ATANAN kullanıcının (çağıranın DEĞİL) lokasyon
-- erişimini sorgular. Owner dalı ZORUNLU (Faz 1 kararı: owner'ın
-- user_locations satırı yoktur).
--
-- Düzeltme turu 1 (Opus D1, ÖNEMLİ): fonksiyon security definer +
-- authenticated grant'lı olduğundan, çağıran kapısı OLMADAN herhangi bir
-- authenticated kullanıcı (başka org'un üyesi, veli dahil) rastgele
-- (user, org, location) üçlüsünü yoklayıp user_locations_select RLS'ini
-- ATLAYABİLİRDİ. Artık yalnız ÇAĞIRANIN ÜYE OLDUĞU org hakkında yanıt
-- verir. Yanlış-negatif YOK: class_teachers_insert policy'si zaten yalnız
-- çağıranın üye olduğu org için sorar (üye değilse role_can kapısı satırı
-- reddeder).
create or replace function public.user_can_access_location(p_user uuid, p_org uuid, p_location uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_org in (select public.current_org_ids())
     and ( exists (
             select 1 from organization_members m
             where m.organization_id = p_org and m.user_id = p_user
               and m.status = 'active' and m.role = 'owner'
           )
        or exists (
             select 1 from user_locations ul
             where ul.organization_id = p_org and ul.user_id = p_user and ul.location_id = p_location
           ) );
$$;
grant execute on function public.user_can_access_location(uuid, uuid, uuid) to authenticated, service_role;

-- B2 — class_teachers_insert: mevcut gövde (20260808110000_merkez_
-- policyler_a.sql:55-56) AYNEN + tek koşul (atanan öğretmenin sınıfın
-- lokasyonuna erişimi). class_teachers_delete policy'sine DOKUNULMADI.
drop policy "class_teachers_insert" on class_teachers;
create policy "class_teachers_insert" on class_teachers
  for insert with check (
    public.role_can(public.current_role(organization_id), 'class.manage')
    and exists (
      select 1 from classes c
      where c.id = class_teachers.class_id
        and c.organization_id = class_teachers.organization_id
        and public.user_can_access_location(class_teachers.user_id, class_teachers.organization_id, c.location_id)
    )
  );
