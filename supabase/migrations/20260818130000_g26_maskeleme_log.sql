-- G26 Bölüm 2 — Reveal (tam değer görüntüleme) log altyapısı: `log_pii_view`
-- DEFINER RPC'si. Kaynak: G26 görev kartı S2 (Opus). İskelet: 20260813120000_
-- g21_sofor_rpc.sql:119-151 (`reveal_driver_national_id` — audit-önce-dönüş
-- atomikliği, KAPALI girdi + rol + satır guard sırası) ve `:566-580` (dörtlü
-- grant bloğu).
--
-- Bu RPC `reveal_driver_national_id`'nin GENELLEŞTİRİLMİŞ hâlidir — G08
-- raporunun 2b önerisinin (okuma-olayı denetim izi) `driver` dışındaki
-- entity'lere (`child`/`staff_member`) yayılması. `returns void` — HİÇBİR
-- veri DÖNDÜRMEZ, tek işi çağıranın "şu alanı gördüm" niyetini
-- denetlenebilir şekilde kaydetmektir; asıl maskeden-tam-değere geçiş
-- istemci tarafında/ayrı bir okuma yolunda kalır (bu kart yalnız log
-- altyapısını kurar). Diff YALNIZ `entity_type` + `field` taşır — okunan
-- DEĞER, ad, telefon, maske hiçbir zaman yazılmaz (`health_profile.updated`
-- İLE AYNI veri-minimizasyonu ilkesi); satırın kendisi zaten `entity_id`
-- kolonuyla BİRLİKTE hangi kayda bakıldığını taşır, bu yüzden toplamda satır
-- yalnız entity_type + entity_id + field bilgisini içerir — başka HİÇBİR
-- şey.
--
-- Kapalı girdi listesi (`gecersiz_girdi`): `child` → `guardian_phone` /
-- `guardian_email`; `staff_member` → `phone` / `email`. Rol kapısı entity_
-- type'a göre dallanır: `child` için `org.staff` (owner/admin/teacher) VEYA
-- `children.finance` (owner/admin/accounting) — `child.view` KULLANILMAZ,
-- o `parent`'ı da içerir ve veli kendi çocuğunun iletişim bilgisini zaten
-- kendi ekranından görür, bu RPC PERSONEL erişimi içindir. `staff_member`
-- için `staff.manage` (yalnız owner/admin) — G08 raporunun #19 bulgusunun
-- ("öğretmen aynı kampüsteki TÜM personelin telefon/e-postasını görüyor")
-- DB seviyesi çapası budur.
--
-- Lokasyon (kampüs) kapısı BİLEREK EKLENMEZ: bu RPC hiçbir veri döndürmez,
-- guard'ının tek işi çapraz-org / çöp log enjeksiyonunu engellemektir;
-- `current_location_ids` daraltması meşru kullanıcıda fail-closed reveal
-- hatası üretir, karşılığında hiçbir ifşa engellemez. `stable` İŞARETLENMEZ
-- (audit_log'a YAZIYOR — salt-okuma değil).
--
-- GERİ ALMA:
--   drop function if exists public.log_pii_view(uuid, text, uuid, text);

-- ════════════════════════════════════════════════════════════════════
-- log_pii_view(p_org, p_entity_type, p_entity_id, p_field) — kapı sırası
-- KESİN: 1) v_role çözümü 2) kapalı girdi listesi 3) rol kapısı 4) satır
-- guard'ı (org korelasyonu) 5) audit insert.
-- ════════════════════════════════════════════════════════════════════

create function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapalı girdi listesi — entity_type × field eşleşmesi KESİN, başka her
  -- kombinasyon (bilinmeyen entity_type VEYA o entity_type'a ait olmayan
  -- field) erken reddedilir.
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol kapısı (entity_type'a göre dallanır).
  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Satır guard'ı (org korelasyonu) — çapraz-org p_entity_id erken
  -- 'yetkisiz' düşürür (audit_log'a HİÇBİR şey yazılmadan).
  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (20260813120000:566-580 birebir kalıbı — `PUBLIC` ile `anon`
-- AYRI grantee'dir, biri revoke edilince diğeri silinmez).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.log_pii_view(uuid, text, uuid, text) from public;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from anon;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from authenticated;
grant  execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;
