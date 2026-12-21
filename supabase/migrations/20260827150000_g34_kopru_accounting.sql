-- G34 (F15) — save_staff_member içindeki user_id köprü guard'ı accounting'i
-- de kapsar. Bugüne kadar guard yalnız role in ('teacher','admin','owner')
-- üyelerin user_id'sini bir staff kartına köprülemeye izin veriyordu —
-- accounting gerekçesiz dışlanmıştı: 20260821130000_g26_haklar_personel.sql
-- zaten accounting'in KENDİ staff satırını OKUMASINI açmıştı (staff_members_
-- kendi_select, user_id = auth.uid()) ama YAZMA tarafında (bu köprü) hâlâ
-- kapalıydı — okuma açık / yazma-köprüsü kapalı çelişkisi. Bu migration
-- yalnız rol listesine 'accounting' ekler; parent köprüsü KAPALI kalır
-- (FİX TURU 1'in özgün gerekçesi aynen geçerli — aşağıdaki yorumda korunur).
-- Kaynak: doküman dökümü docs/audit/34-rol-sistemi.md F15, plan
-- .superpowers/sdd/34-rol-sistemi/gorev-D2-brief.md.
--
-- Fonksiyonun SON tanımı (kaynak, AYNEN kopyalandı — yalnız köprü guard'ının
-- rol listesi + üstündeki yoruma bir cümle eklendi): 20260812120000_g20_
-- lokasyon_rpc_damga.sql:807-968.
--
-- GERİ ALMA: aşağıdaki `create or replace function` bloğunu 20260812120000_
-- g20_lokasyon_rpc_damga.sql:807-968'deki tanımla (köprü guard satırı
-- `and role in ('teacher', 'admin', 'owner')`) değiştirerek çalıştırın.

create or replace function public.save_staff_member(
  p_org uuid,
  p_staff uuid,
  p_profile jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_profile->>'name', ''));
  v_role_slug text := p_profile->>'role';
  v_phone text := trim(coalesce(p_profile->>'phone', ''));
  v_email text := trim(coalesce(p_profile->>'email', ''));
  v_default_shift text := p_profile->>'defaultShift';
  v_weekly_shifts jsonb := coalesce(p_profile->'weeklyShifts', '{}'::jsonb);
  v_user_id_text text := nullif(trim(coalesce(p_profile->>'userId', '')), '');
  v_user_id uuid;
  v_active_raw jsonb := p_profile->'active';
  v_active boolean;
  v_location_id_text text := nullif(trim(coalesce(p_profile->>'locationId', '')), '');
  v_location_id uuid;
  v_key text;
  v_val text;
  v_existing staff_members%rowtype;
  v_staff_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin personel kaydedebilir (brief AYNEN).
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — personelSchema sınırlarının SQL seviyesi aynası (TEK
  -- savunma hattı, TASARIM KARARI 1).
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_role_slug is null or v_role_slug not in ('ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_default_shift is null or v_default_shift not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
    raise exception 'gecersiz_girdi';
  end if;
  -- active: jsonb_typeof ile GERÇEK boolean'a zorlanır (ham 22P02 sızdırmadan
  -- önce tip kontrolü — "yes"/"1" gibi zorlama-kabul eden metinler REDDEDİLİR).
  if v_active_raw is null or jsonb_typeof(v_active_raw) <> 'boolean' then
    raise exception 'gecersiz_girdi';
  end if;
  v_active := (p_profile->>'active')::boolean;
  -- weekly_shifts: yalnız "1".."5" anahtarları + shift-enum değerleri (bilinmeyen
  -- anahtar/değer gecersiz_girdi — brief AYNEN).
  if jsonb_typeof(v_weekly_shifts) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_weekly_shifts) loop
    if v_key not in ('1', '2', '3', '4', '5') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_val not in ('sabah', 'ogle', 'tam-gun', 'kapali') then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- Girdi kapısından SONRA: user_id korelasyon guard'ı (TASARIM KARARI 2) —
  -- ham uuid cast hatası sızdırmadan ÖNCE biçim regex'i.
  if v_user_id_text is not null then
    if v_user_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_user_id := v_user_id_text::uuid;
    -- FİX TURU 1 (G4 incelemesi bulgusu — Important): rol kısıtı EKLENDİ —
    -- yalnız status='active' kontrolü bir owner/admin'in bir PARENT'ın
    -- user_id'sini staff kaydına köprülemesine izin veriyordu; bugün sızıntı
    -- YOK (mevcut kapılar current_role'ü AYRICA doğruluyor) ama gelecekteki
    -- rol-duyarlı bir yüzey yalnız staff_members.user_id=auth.uid() köprüsüne
    -- güvenirse risk gerçekleşir — parent'a köprü artık kapalı.
    -- G34 (F15): accounting EKLENDİ — muhasebeci de bir personel kartına
    -- ('idari') köprülenebilmeli; 20260821130000 zaten accounting'in KENDİ
    -- staff satırını okumasını açmıştı (okuma açık / yazma-köprüsü kapalı
    -- çelişkisi kapandı). parent köprüsü KAPALI kalır (özgün gerekçe aynen
    -- geçerli).
    if not exists (
      select 1 from organization_members
      where organization_id = p_org and user_id = v_user_id and status = 'active'
        and role in ('teacher', 'admin', 'owner', 'accounting')
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_user_id := null;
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

  if p_staff is null then
    insert into staff_members (
      organization_id, name, role, phone, email, default_shift, weekly_shifts, user_id, active, location_id
    ) values (
      p_org, v_name, v_role_slug, nullif(v_phone, ''), nullif(v_email, ''), v_default_shift,
      v_weekly_shifts, v_user_id, v_active, v_location_id
    )
    returning id into v_staff_id;
  else
    -- Update modunda satır org'a ait değilse gecersiz_girdi (brief AYNEN) —
    -- FOR UPDATE ile satır kilidi (child_contacts/absence_notices emsali AYNEN).
    select * into v_existing from staff_members
     where id = p_staff and organization_id = p_org
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    update staff_members
       set name = v_name,
           role = v_role_slug,
           phone = nullif(v_phone, ''),
           email = nullif(v_email, ''),
           default_shift = v_default_shift,
           weekly_shifts = v_weekly_shifts,
           user_id = v_user_id,
           active = v_active,
           location_id = coalesce(v_location_id, location_id)
     where id = p_staff and organization_id = p_org;

    v_staff_id := p_staff;
  end if;

  -- Audit (TASARIM KARARI 3): AD/TELEFON/E-POSTA YAZILMAZ — yalnız staff_id/
  -- role/active.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
          jsonb_build_object('staff_id', v_staff_id, 'role', v_role_slug, 'active', v_active));

  return v_staff_id;
end;
$$;

revoke execute on function public.save_staff_member(uuid, uuid, jsonb) from public;
grant execute on function public.save_staff_member(uuid, uuid, jsonb) to authenticated, service_role;
