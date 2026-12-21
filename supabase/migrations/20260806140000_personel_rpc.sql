-- Dalga 4 (operasyon) Görev 2 — personel yazma yolu: save_staff_member (kaydet
-- + aktif/pasif toggle) / archive_staff_member (yalnız pasifleştir, HARD-DELETE
-- YOK) / import_teachers_to_staff (öğretmenleri toplu personel kaydına köprüler)
-- RPC'leri + staff.saved/staff.deleted audit anahtarları. Kaynak:
-- .superpowers/sdd/2026-08-06-dalga-4-operasyon/gorev-2-brief.md (Görev 2
-- Adım 1-3) + orkestratör devir notu (Görev 1→2 BAĞLAYICI — modül adı
-- `@shared/staff-members`, `@shared/staff` FARKLI modül, DOKUNULMADI).
--
-- TASARIM KARARI 1 (girdi kapısı — jsonb, tek savunma hattı SQL'de): G1 tablo-
-- CHECK'i bilerek yalın bırakıldı (yalnız role/default_shift enum-benzeri
-- kolonlar) — name/phone/email/weekly_shifts doğrulaması @shared/staff-members
-- personelSchema'da (istemci kapısı) VE burada (SQL kapısı, devir notu AYNEN
-- "TEK savunma hattı sensin") ayrı ayrı yapılır. p_profile jsonb anahtarları
-- personelSchema alan adlarıyla BİREBİR (camelCase: name/role/phone/email/
-- defaultShift/weeklyShifts/userId/active) — save_staff_member bunları
-- `->>'alanAdi'` ile okur, tip/biçim/slug doğrulamasını YAPMADAN ASLA insert/
-- update etmez (ham 22P02/23502 sızdırmaz — active jsonb_typeof='boolean'
-- kontrolünden SONRA cast edilir, userId regex'ten SONRA uuid'e cast edilir).
--
-- TASARIM KARARI 2 (user_id korelasyon guard'ı — brief Adım 1 AYNEN): personel
-- kaydı bir hesaba (profiles/auth.users) köprülenirken o hesabın AYNI org'un
-- AKTİF (status='active') üyesi olması ZORUNLU — başka org'un üyesini ya da
-- pasifleştirilmiş bir üyeyi köprülemek personelin yetkisini yanlış hesaba
-- bağlar (sessiz bir yetki sızıntısı riski). create_absence_notice/send_
-- message'daki "org-korelasyon guard'ı" kalıbının user_id sürümü — kapalı
-- sözlükte özel bir anahtar YOK, 'gecersiz_girdi' (girdi kapısının bir parçası,
-- rol/abonelik kapılarından SONRA ama insert/update'ten ÖNCE kontrol edilir).
--
-- TASARIM KARARI 3 (audit veri-minimizasyonu — health_profile.updated/contact.
-- requested İLE AYNI ilke): staff.saved diff'i YALNIZ staff_id+role+active
-- taşır — AD/TELEFON/E-POSTA audit_log'a ASLA yazılmaz (kişisel veri). staff.
-- deleted diff'i YALNIZ staff_id taşır. import_teachers_to_staff her eklediği
-- kayıt için AYNI 'staff.saved' anahtarını (kapalı katalog — iki farklı RPC'nin
-- AYNI anahtarı üretmesi contact.requested/add_child_contact emsali AYNEN,
-- audit-actions.test.ts'in dosya-bazlı taramasını ETKİLEMEZ) kullanır.
--
-- TASARIM KARARI 4 (ÜÇ KAPI — archive/import da dahil, Global Kısıtlar
-- bağlayıcı): brief'in Adım 2/3 metni archive/import için abonelik kapısını
-- açıkça YAZMASA da resolve_child_contact/resolve_absence_notice'ın (her ikisi
-- de "resolve" adımında dahi ÜÇ KAPI taşır — TASARIM KARARLARI o dosyalarda)
-- kurduğu emsal AYNEN bu iki RPC'ye de uygulanır: her yazma RPC'si rol+
-- abonelik+girdi kapılarının HEPSİNDEN geçer, savunma derinliğinde istisna
-- YOKTUR.
--
-- TASARIM KARARI 5 (import_teachers_to_staff sınıf-vardiya türetmesi — devir
-- notu AYNEN): organization_members role='teacher' status='active' döngüsünde
-- her öğretmen için class_teachers → classes.shift zinciri izlenir; is_lead
-- ÖNCE (bir öğretmen birden fazla sınıfa atanmışsa "baş öğretmen" olduğu sınıf
-- öncelikli), is_lead eşitse `ctid` (fiziksel/insert sırası — class_teachers'ta
-- created_at kolonu YOK, en yakın deterministik yaklaşık) ile İLK satır seçilir;
-- soft-delete edilmiş sınıflar (classes.deleted_at) hariç tutulur (children.
-- deleted_at is null kalıbı AYNEN — arşivlenmiş bir şubenin vardiyası
-- türetmeye KATILMAZ). shift='sabah'/'ogle' AYNEN kopyalanır, null/sınıfsız/
-- yalnız-arşivli-sınıf → 'tam-gun' (İlkadım klonu üst-panel varsayımı AYNEN).
-- İDEMPOTENT: organization_id+user_id ile ZATEN köprülü bir staff_members
-- satırı varsa o öğretmen ATLANIR (tekrar çağrıda yeni satır oluşmaz).

-- ════════════════════════════════════════════════════════════════════
-- 1. save_staff_member(p_org, p_staff, p_profile) returns uuid — owner/admin;
--    ÜÇ KAPI; p_staff null→create, doluysa→update (org-korelasyonlu); active
--    toggle de p_profile.active üzerinden buradan geçer (ayrı bir RPC YOK).
-- ════════════════════════════════════════════════════════════════════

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
  v_key text;
  v_val text;
  v_existing staff_members%rowtype;
  v_staff_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin personel kaydedebilir (brief AYNEN).
  if v_role not in ('owner', 'admin') then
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
    if not exists (
      select 1 from organization_members
      where organization_id = p_org and user_id = v_user_id and status = 'active'
        and role in ('teacher', 'admin', 'owner')
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    v_user_id := null;
  end if;

  if p_staff is null then
    insert into staff_members (
      organization_id, name, role, phone, email, default_shift, weekly_shifts, user_id, active
    ) values (
      p_org, v_name, v_role_slug, nullif(v_phone, ''), nullif(v_email, ''), v_default_shift,
      v_weekly_shifts, v_user_id, v_active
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
           active = v_active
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

-- ════════════════════════════════════════════════════════════════════
-- 2. archive_staff_member(p_org, p_staff) returns void — owner/admin; ÜÇ KAPI
--    (TASARIM KARARI 4); FOR UPDATE; zaten pasifse gecersiz_durum; active=
--    false (HARD-DELETE YOLU YOK — brief AYNEN).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.archive_staff_member(
  p_org uuid,
  p_staff uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_staff staff_members%rowtype;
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

  -- FOR UPDATE: satır kilidi (resolve_child_contact/resolve_absence_notice
  -- emsali AYNEN — kilit olmadan iki eşzamanlı arşivleme çağrısı ikisi de
  -- active=true görüp durum kontrolünü geçebilir).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: zaten pasifse gecersiz_durum (çift-arşivleme reddedilir).
  if v_staff.active = false then
    raise exception 'gecersiz_durum';
  end if;

  update staff_members set active = false where id = p_staff and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.deleted', 'staff_member', p_staff,
          jsonb_build_object('staff_id', p_staff));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. import_teachers_to_staff(p_org) returns int — owner/admin; ÜÇ KAPI
--    (TASARIM KARARI 4); organization_members role='teacher' status='active'
--    döngüsü, user_id-köprülü satır ZATEN varsa atlanır (İDEMPOTENT); yeni
--    kayıt role='ogretmen', default_shift TASARIM KARARI 5'teki türetme;
--    dönüş: eklenen sayısı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.import_teachers_to_staff(p_org uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_member record;
  v_shift_source text;
  v_default_shift text;
  v_staff_id uuid;
  v_count int := 0;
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

  for v_member in
    select om.user_id, p.full_name
      from organization_members om
      join profiles p on p.id = om.user_id
     where om.organization_id = p_org and om.role = 'teacher' and om.status = 'active'
  loop
    -- İDEMPOTENT: user_id-köprülü kayıt ZATEN varsa atla (brief AYNEN).
    if exists (
      select 1 from staff_members where organization_id = p_org and user_id = v_member.user_id
    ) then
      continue;
    end if;

    -- TASARIM KARARI 5: class_teachers → classes.shift, is_lead ÖNCE, soft-
    -- delete edilmiş sınıflar hariç, eşitlikte fiziksel/insert sırası (ctid).
    select c.shift into v_shift_source
      from class_teachers ct
      join classes c on c.id = ct.class_id
     where ct.organization_id = p_org and ct.user_id = v_member.user_id and c.deleted_at is null
     order by ct.is_lead desc, ct.ctid
     limit 1;

    v_default_shift := case
      when v_shift_source in ('sabah', 'ogle') then v_shift_source
      else 'tam-gun'
    end;

    insert into staff_members (organization_id, name, role, default_shift, user_id, active)
    values (p_org, v_member.full_name, 'ogretmen', v_default_shift, v_member.user_id, true)
    returning id into v_staff_id;

    v_count := v_count + 1;

    -- Audit (TASARIM KARARI 3): save_staff_member İLE AYNI anahtar/diff biçimi.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
            jsonb_build_object('staff_id', v_staff_id, 'role', 'ogretmen', 'active', true));
  end loop;

  return v_count;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_staff_member(uuid, uuid, jsonb) from public;
grant execute on function public.save_staff_member(uuid, uuid, jsonb) to authenticated, service_role;

revoke execute on function public.archive_staff_member(uuid, uuid) from public;
grant execute on function public.archive_staff_member(uuid, uuid) to authenticated, service_role;

revoke execute on function public.import_teachers_to_staff(uuid) from public;
grant execute on function public.import_teachers_to_staff(uuid) to authenticated, service_role;
