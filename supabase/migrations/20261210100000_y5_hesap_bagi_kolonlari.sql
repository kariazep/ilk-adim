-- 20261210100000_y5_hesap_bagi_kolonlari.sql — Y5-3b: hesap bağı kolonları kalkar
--
-- Amaç: yerel tek yöneticili uygulamada bir personel kaydını ya da sınıf–öğretmen atamasını bir kullanıcı HESABINA
-- bağlayan kolon kalmaz (K-Y5-9). Sınıf öğretmeni Y4-7'den beri personel kaydıdır (staff_member_id). Yönetici
-- (owner / admin) için atama, personel, izin ve veri paketi akışlarında davranış değişmez.
--   (1) F2 — iki "kendi kaydım" politikası DÜŞER: staff_members_kendi_select, staff_leaves_kendi_select.
--   (2) F2 — class_teachers_insert hesap dalı olmadan yeniden yazılır (drop + create; `to` yan tümcesi yazılmaz,
--       roller {public}): class.manage + sınıf aynı okulda. user_can_access_location artık politikada çağrılmaz
--       (işlev DURUR — save_daily_bulletin çağırıyor; Y5-4).
--   (3) F4 — 4 işlev hesap bağı okuması olmadan yeniden yazılır:
--       save_staff_member: userId girdisi, biçim + üyelik / rol listesi denetimi, insert / update'teki user_id çıktı;
--         profildeki userId anahtarı artık OKUNMAZ (gönderilirse yok sayılır, hata üretmez).
--       import_staff: save_staff_member çağrısındaki `'userId', ''` satırı ve yorumu çıktı.
--       log_staff_export: personelin "kendi" yolu çıktı; yalnız owner / admin (işlem kaydında yol = 'yonetici').
--       apply_academic_year_rollover: class_teachers kopyasında user_id kolonu ve ct.user_id çıktı.
--   (4) F3 — class_teachers.user_id düşer (bağlı yabancı anahtar, tekil kısıt, dizin ve CHECK kısıtı kendiliğinden
--       düşer); class_teachers.staff_member_id NOT NULL olur ("atama bir kişiye bağlıdır" kuralını sürdürür);
--       staff_members.user_id düşer (bağlı yabancı anahtar kendiliğinden düşer).
-- `not in (select …)`: save_staff_member kampüs kapısındaki tek yer boş değerde reddeden `not exists` biçimine
-- çevrildi (`v_location_id is not null and` koşulu durur).
-- DEĞİŞMEYENLER (F9): user_can_access_location, user_locations, kampüs çözücüleri · get_rollover_roster ·
-- class_teachers_select, class_teachers_delete, staff_members_admin_select, staff_leaves_admin_select.
-- Kaynak: docs/superpowers/plans/y5-kartlar/y5-3b-hesap-bagi-kolonlari.md (P1; lider kararları F2 … F5).
--
-- YÖNTEM: 4 işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD f6ca1f3f) alındı;
-- yalnız yukarıda sayılan satırlar, onları anlatan yorumlar ve `not in` → `not exists` çevirisi değişti. İmza, dönüş
-- tipi, dil, oynaklık, SECURITY DEFINER, search_path, sahiplik ve ACL değişmez (create or replace mevcut ACL'yi
-- korur; hak verme / hak alma deyimi YAZILMAZ). Yeni işlev, tablo, kolon, kısıt ya da dizin yoktur (G40 üçlüsü
-- gerekmez).
-- Zincirleme silme yazılmaz: beklenmeyen bir bağlılık varsa migration durur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla: kolonlar → 4 önceki gövde → 3 önceki politika.
-- Kesin önceki metin için HEAD f6ca1f3f üzerinde `db reset` sonrası pg_get_functiondef / pg_policies esastır.
-- NOT: kolonlar geri eklenir ama İÇERİKLERİ geri gelmez (yerelde veri göçü yok, K-YW-2); geri alınan şemada
-- class_teachers.user_id ve staff_members.user_id her satırda boştur.
--
-- 1) Kolonlar ve bağlı nesneler:
--   alter table public.staff_members add column user_id uuid;
--   alter table public.staff_members add constraint staff_members_user_id_fkey
--     foreign key (user_id) references public.profiles(id) on delete set null;
--   alter table public.class_teachers alter column staff_member_id drop not null;
--   alter table public.class_teachers add column user_id uuid;
--   class_teachers_user_id_fkey: auth.users(id)'ye yabancı anahtar, silmede zincirleme — birebir metin
--     20260727221226_domain_core.sql içindeki class_teachers tablo tanımında.
--   alter table public.class_teachers add constraint class_teachers_class_id_user_id_key unique (class_id, user_id);
--   create index class_teachers_user_id_idx on public.class_teachers (user_id);
--   alter table public.class_teachers add constraint class_teachers_user_or_staff_check
--     check (user_id is not null or staff_member_id is not null);
--
-- 2) Yeniden yazılan 4 işlevin önceki gövdesi (son create migration'ı):
--    save_staff_member(uuid, uuid, jsonb)        → 20260827150000_g34_kopru_accounting.sql
--    import_staff(jsonb)                         → 20261112100000_y2_abonelik_kapilari_sokumu.sql
--    log_staff_export(jsonb)                     → 20260919100000_g69_f_kapanis.sql
--    apply_academic_year_rollover(jsonb)         → 20261123100000_y4_sinif_ogretmen_personel.sql
--
-- 3) Politikalar (önceki tanım):
--   drop policy class_teachers_insert on public.class_teachers;
--   create policy class_teachers_insert on public.class_teachers for insert with check (
--     public.role_can(public.current_role(organization_id), 'class.manage')
--     and exists (
--       select 1 from public.classes c
--       where c.id = class_teachers.class_id
--         and c.organization_id = class_teachers.organization_id
--         and (
--           class_teachers.user_id is null
--           or public.user_can_access_location(class_teachers.user_id, class_teachers.organization_id, c.location_id)
--         )
--     )
--   );
--   (son metin 20261123100000_y4_sinif_ogretmen_personel.sql içindeki alter policy)
--   create policy "staff_members_kendi_select" on staff_members
--     for select using ( user_id = auth.uid() );
--   create policy "staff_leaves_kendi_select" on staff_leaves
--     for select using (
--       staff_id in (
--         select id from staff_members
--          where user_id = auth.uid() and organization_id = staff_leaves.organization_id
--       )
--     );
--   (kaynak 20260821130000_g26_haklar_personel.sql)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- (1) F2 — iki "kendi kaydım" politikası düşer
-- ════════════════════════════════════════════════════════════════════

drop policy staff_members_kendi_select on public.staff_members;
drop policy staff_leaves_kendi_select on public.staff_leaves;

-- ════════════════════════════════════════════════════════════════════
-- (2) F2 — class_teachers_insert hesap dalı olmadan
-- ════════════════════════════════════════════════════════════════════

drop policy class_teachers_insert on public.class_teachers;
create policy class_teachers_insert on public.class_teachers
  for insert with check (
    public.role_can(public.current_role(organization_id), 'class.manage')
    and exists (
      select 1 from public.classes c
      where c.id = class_teachers.class_id
        and c.organization_id = class_teachers.organization_id
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- (3) F4 — 4 işlev (gövdeler katalogdan; yalnız F4 satırları değişti)
-- ════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.save_staff_member(p_org uuid, p_staff uuid, p_profile jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_profile->>'name', ''));
  v_role_slug text := p_profile->>'role';
  v_phone text := trim(coalesce(p_profile->>'phone', ''));
  v_email text := trim(coalesce(p_profile->>'email', ''));
  v_default_shift text := p_profile->>'defaultShift';
  v_weekly_shifts jsonb := coalesce(p_profile->'weeklyShifts', '{}'::jsonb);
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
     and not exists (
       select 1 from public.current_location_ids(p_org) as cl(id)
        where cl.id = v_location_id
     ) then
    raise exception 'yetkisiz';
  end if;

  if p_staff is null then
    insert into staff_members (
      organization_id, name, role, phone, email, default_shift, weekly_shifts, active, location_id
    ) values (
      p_org, v_name, v_role_slug, nullif(v_phone, ''), nullif(v_email, ''), v_default_shift,
      v_weekly_shifts, v_active, v_location_id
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
$function$
;

CREATE OR REPLACE FUNCTION public.import_staff(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  v_n int;
  v_row jsonb;
  v_idx int;
  v_ad text; v_ad_norm text;
  v_rol_raw text; v_rol text;
  v_vardiya_raw text; v_vardiya text;
  v_telefon text; v_eposta text;
  v_durum text; v_kod text;
  v_ad_norm_arr text[] := '{}';
  v_ad_arr text[] := '{}';
  v_telefon_arr text[] := '{}';
  v_eposta_arr text[] := '{}';
  v_rol_arr text[] := '{}';
  v_vardiya_arr text[] := '{}';
  v_durum_arr text[] := '{}';
  v_sonuc jsonb[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_location_id_text text := nullif(trim(coalesce(p->>'location_id', '')), '');
  v_location_id uuid;
begin
  -- Kapı 1: girdi (organization_id).
  if v_org is null then raise exception 'gecersiz_girdi'; end if;

  -- Kapı 2: yetki (yalnız owner/admin — save_staff_member'ın ÜÇ KAPI 1'i
  -- İLE AYNI 'staff.manage' izni).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2b: kampüs (G114 C15 / KK17; isteğe bağlı p.location_id). Yok ya da boş → damga
  -- tetikleyiciye kalır (tek aktif kampüste otomatik; çok kampüslü okulda NOT NULL reddeder —
  -- istemci seçimi zorunlu kılar). Dolu → önce biçim (bozuk uuid ham 22P02 sızdırmaz:
  -- gecersiz_girdi), sonra çağıranın kampüs kümesi (yetkisiz). dry_run=true çağrıda da çalışır.
  if v_location_id_text is not null then
    begin
      v_location_id := v_location_id_text::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if not exists (select 1 from public.current_location_ids(v_org) l where l = v_location_id) then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Kapı 4: şekil/tavan.
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    -- Kapı 5: her satır jsonb 'object' olmalı (import_children'ın (a)
    -- bloğundaki AYNI coalesce/typeof deseni — fail-closed).
    if coalesce(jsonb_typeof(v_row), '') <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_durum := 'yeni'; v_kod := null;

    -- (a) ad.
    v_ad := regexp_replace(trim(coalesce(v_row->>'ad', '')), '\s+', ' ', 'g');
    if v_ad = '' or length(v_ad) > 120 then
      v_durum := 'hata'; v_kod := 'ad_bos';
    end if;
    v_ad_norm := lower(v_ad);

    -- (b) rol — SABİT case ile slug'a çevrilir: slug'lar + Türkçe etiketler
    -- (küçük hâl) + ASCII sade karşılıklar (@shared/staff-members
    -- STAFF_MEMBER_ROLE_SLUGS/etiketleri İLE AYNI altı rol).
    v_rol_raw := lower(trim(coalesce(v_row->>'rol', '')));
    v_rol := case
      when v_rol_raw in ('ogretmen', 'öğretmen') then 'ogretmen'
      when v_rol_raw in ('yardimci', 'yardımcı personel', 'yardimci personel') then 'yardimci'
      when v_rol_raw in ('asci', 'aşçı') then 'asci'
      when v_rol_raw = 'temizlik' then 'temizlik'
      when v_rol_raw = 'servis' then 'servis'
      when v_rol_raw = 'idari' then 'idari'
      else null
    end;
    if v_durum <> 'hata' and v_rol is null then
      v_durum := 'hata'; v_kod := 'gecersiz_rol';
    end if;

    -- (c) vardiya — boş/eksik → 'sabah'; aksi hâlde slug/etiket eşlemesi.
    v_vardiya_raw := lower(trim(coalesce(v_row->>'vardiya', '')));
    if v_vardiya_raw = '' then
      v_vardiya := 'sabah';
    else
      v_vardiya := case
        when v_vardiya_raw = 'sabah' then 'sabah'
        when v_vardiya_raw in ('ogle', 'öğle') then 'ogle'
        when v_vardiya_raw in ('tam-gun', 'tam gun', 'tam gün') then 'tam-gun'
        when v_vardiya_raw in ('kapali', 'kapalı') then 'kapali'
        else null
      end;
    end if;
    if v_durum <> 'hata' and v_vardiya is null then
      v_durum := 'hata'; v_kod := 'gecersiz_vardiya';
    end if;

    -- (d) telefon — yalnız rakam normalize (save_staff_member'ın
    -- `^\+?[0-9 ]{10,17}$` regex'i yalnız-rakam dizeyi KABUL EDER).
    v_telefon := regexp_replace(coalesce(v_row->>'telefon', ''), '\D', '', 'g');
    if v_durum <> 'hata' and v_telefon <> '' and (length(v_telefon) < 10 or length(v_telefon) > 17) then
      v_durum := 'hata'; v_kod := 'gecersiz_telefon';
    end if;

    -- (e) eposta — save_staff_member'ın KENDİ regex'i İLE AYNI.
    v_eposta := lower(trim(coalesce(v_row->>'eposta', '')));
    if v_durum <> 'hata' and v_eposta <> '' and v_eposta !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      v_durum := 'hata'; v_kod := 'gecersiz_eposta';
    end if;

    -- (f) zaten kayıtlı — mevcut staff_members'ın TAMAMI (active true VE
    -- false) taranır: normalize ad EŞİT VE (normalize telefon [son 10
    -- rakam, her iki taraf da boş değil] YA DA lower e-posta [her iki
    -- taraf da boş değil] eşit).
    if v_durum <> 'hata' and exists (
      select 1 from staff_members sm
      where sm.organization_id = v_org
        and lower(regexp_replace(trim(sm.name), '\s+', ' ', 'g')) = v_ad_norm
        and (
          (v_telefon <> '' and coalesce(sm.phone, '') <> ''
             and right(regexp_replace(sm.phone, '\D', '', 'g'), 10) = right(v_telefon, 10))
          or (v_eposta <> '' and coalesce(sm.email, '') <> '' and lower(sm.email) = v_eposta)
        )
    ) then
      v_durum := 'zaten_kayitli';
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    else v_hatali := v_hatali + 1;
    end if;

    v_ad_arr := v_ad_arr || v_ad;
    v_ad_norm_arr := v_ad_norm_arr || v_ad_norm;
    v_telefon_arr := v_telefon_arr || v_telefon;
    v_eposta_arr := v_eposta_arr || v_eposta;
    v_rol_arr := v_rol_arr || v_rol;
    v_vardiya_arr := v_vardiya_arr || v_vardiya;
    v_durum_arr := v_durum_arr || v_durum;
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object('satir', v_idx, 'durum', v_durum, 'kod', v_kod));
  end loop;

  -- Kapı 6: dosya-içi mükerrer — iki FARKLI satırda aynı normalize ad VE
  -- (aynı normalize telefon YA DA aynı lower e-posta). Bütün çağrıyı
  -- düşürür (dry_run dahil) — hepsi-ya-hiç'in erken hâli.
  for v_idx in 1..v_n loop
    if exists (
      select 1 from generate_series(1, v_n) as g(j)
      where g.j <> v_idx
        and v_ad_norm_arr[g.j] = v_ad_norm_arr[v_idx]
        and (
          (v_telefon_arr[v_idx] <> '' and v_telefon_arr[g.j] <> '' and v_telefon_arr[g.j] = v_telefon_arr[v_idx])
          or (v_eposta_arr[v_idx] <> '' and v_eposta_arr[g.j] <> '' and v_eposta_arr[g.j] = v_eposta_arr[v_idx])
        )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- ── Kota (FOUND ile fail-closed; create_staff_invitation'ın 20260730150000:
  -- 54-62 kalıbı AYNEN) ────────────────────────────────────────────────

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('kalan', null),
      'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;

  for v_idx in 1..v_n loop
    if v_durum_arr[v_idx] <> 'yeni' then continue; end if;
    perform public.save_staff_member(v_org, null, jsonb_build_object(
      'name', v_ad_arr[v_idx],
      'role', v_rol_arr[v_idx],
      'phone', v_telefon_arr[v_idx],
      'email', v_eposta_arr[v_idx],
      'defaultShift', v_vardiya_arr[v_idx],
      'weeklyShifts', '{}'::jsonb,
      'locationId', coalesce(v_location_id_text, ''),
      'active', true));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'staff_member.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.log_staff_export(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_staff uuid;
  v_yol text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_staff := nullif(p->>'staff_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_staff is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- G69-F-1 (rapor 70 §5 #3, kullanıcı kararı 2026-09-19) — üyelik ön kapısı:
  -- org dışı çağıran için varlık oracle'ı KAPANDI (üyeliği olmayan çağıran
  -- artık `bulunamadi` DEĞİL `yetkisiz` alır); org ÜYESİ olan çağıran
  -- (zaten personel listesini görebilen) olmayan bir id için `bulunamadi`
  -- almaya DEVAM eder.
  if public.current_role(v_org) is null then
    raise exception 'yetkisiz';
  end if;

  -- `staff_members`ta `deleted_at` YOKTUR ve `active = false` satır
  -- BULUNAMADI SAYILMAZ (arşivli personelin de verisi verilir) — süzgeç
  -- yalnız id + organization_id (dosya başı yorumu, Şema Gerçekleri).
  perform 1
  from staff_members
  where id = v_staff and organization_id = v_org;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- Yalnız yönetici (owner/admin); değilse yetkisiz. Personelin "kendi"
  -- yolu Y5-3b'de kalktı (staff_members.user_id düştü).
  if public.current_role(v_org) in ('owner', 'admin') then
    v_yol := 'yonetici';
  else
    raise exception 'yetkisiz';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'data.exported', 'staff', v_staff,
    jsonb_build_object('yol', v_yol));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.apply_academic_year_rollover(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_id uuid;
  v_row_id uuid;
  v_from_year text;
  v_to_year text;
  v_status text;
  v_criteria jsonb;
  v_result jsonb;
  v_plan jsonb;
  v_kararlar jsonb;
  v_entry jsonb;
  v_kentry jsonb;
  v_referans date;
  v_bounds text[];
  v_min_age int;
  v_max_age int;
  v_child_birth date;
  v_child_age int;
  v_child_id uuid;
  v_new_class_id uuid;
  v_old_class_id uuid;
  v_old_status text;
  v_new_status text;
  v_key_to_class jsonb := '{}'::jsonb;
  v_yeni_sinif int := 0;
  v_terfi int := 0;
  v_sinifsiz int := 0;
  v_mezun int := 0;
  v_ayrildi int := 0;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_id := nullif(p->>'id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  if v_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Aynı org için eşzamanlı uygulama koşusu kilitlenir.
  perform pg_advisory_xact_lock(hashtext(v_org::text));

  select id, from_year, to_year, status, criteria, result
    into v_row_id, v_from_year, v_to_year, v_status, v_criteria, v_result
  from public.academic_year_rollovers
  where id = v_id and organization_id = v_org;

  if v_row_id is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;
  if v_from_year <> public.cari_egitim_yili(v_org) then
    raise exception 'yil_uyumsuz';
  end if;
  if exists (
    select 1 from public.academic_year_rollovers
    where organization_id = v_org and from_year = v_from_year and status = 'applied'
  ) then
    raise exception 'zaten_devredildi';
  end if;

  v_plan := v_criteria->'plan';
  v_kararlar := v_result->'kararlar';

  -- ── Ad çakışması: mevcut to_year sınıfları + plan İÇİNDE (büyük/küçük
  --    harf ve boşluk duyarsız) ──────────────────────────────────────────
  if exists (
    select 1 from jsonb_array_elements(v_plan) e
    where exists (
      select 1 from classes c
      where c.organization_id = v_org and c.academic_year = v_to_year and c.deleted_at is null
        and lower(btrim(c.name)) = lower(btrim(e->>'name'))
    )
  ) then
    raise exception 'sinif_adi_cakisiyor';
  end if;
  if (select count(distinct lower(btrim(e->>'name'))) from jsonb_array_elements(v_plan) e)
     <> jsonb_array_length(v_plan)
  then
    raise exception 'sinif_adi_cakisiyor';
  end if;

  -- ── Kampüs: her plan satırının DOLU location_id'si erişilebilir olmalı;
  --    null GEÇERLİDİR YALNIZ org'un aktif kampüs sayısı TAM 1 İSE (G67-D1
  --    B1 düzeltmesi — save'de zaten null kabul ediliyordu, apply burada da
  --    AYNI kuralı uygular). `classes.location_id` NOT NULL kolon olsa da bu
  --    durumda null geçen plan satırı reddedilmez: aşağıdaki (a) yazma
  --    döngüsündeki `insert into classes` BEFORE INSERT `set_location_
  --    default` trigger'ını (20260812100000_g20_lokasyon_kolonlar.sql:143)
  --    tetikler — org'un TEK aktif kampüsü varsa o otomatik atanır. Org ÇOK
  --    kampüslüyse (aktif kampüs sayısı <> 1) trigger null'ı DOLDURAMAZ —
  --    eskiden bu durumda NOT NULL kısıtı ham bir Postgres hatasıyla
  --    sızardı, artık SIZMAZ: aşağıdaki (dolu location_id doğrulamalarından
  --    SONRAKİ) açık kontrol böyle bir satırı YAZMADAN ÖNCE kontrollü
  --    `gecersiz_girdi` ile reddeder ve kampüs seçimini zorunlu kılar
  --    (G67-D2 düzeltmesi; pgTAP 42/43 tek-kampüslü org5 pozitifinin,
  --    78 çok-kampüslü org negatifidir — K4 kuralı). ─────────────────────
  -- Önden TOPLU biçim denetimi (G67-B A1 düzeltmesi) — ucuz erken eleme;
  -- GEREKLİ ama TEK BAŞINA YETERLİ DEĞİL: 36 karakter uzunluğunda, yalnız
  -- onaltılık basamak ve tireden oluşan AMA geçerli bir uuid OLMAYAN bir
  -- metin (ör. 36 tire, ya da tire konumları kaymış bir dizi) bu regex'i
  -- geçebilir (G67-B A1 düzeltme turu 2 bulgusu). Asıl güvenlik altındaki
  -- gerçek doğrulama sorgusundadır (begin/exception ile sarılı) — bu regex
  -- yalnız onun ÜZERİNE erken/ucuz bir katman, YERİNE GEÇMEZ.
  if exists (
    select 1 from jsonb_array_elements(v_plan) e
    where e->>'location_id' is not null and (e->>'location_id') !~* '^[0-9a-f-]{36}$'
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  -- Gerçek doğrulama: regex'i geçen ama geçerli uuid OLMAYAN bir metin
  -- burada `(e->>'location_id')::uuid` cast'i sırasında ham
  -- `invalid_text_representation` (22P02) fırlatır — begin/exception bunu
  -- yakalayıp `gecersiz_girdi`ye çevirir (kontrolsüz Postgres hatası dışarı
  -- SIZMAZ). Bu alan (`v_plan`ın DOLU location_id'si) BAŞKA HİÇBİR yerde
  -- YENİDEN doğrulanmaz — aşağıdaki (a) yazma döngüsündeki AYNI alanın
  -- cast'i (`insert into classes ... (v_entry->>'location_id')::uuid`) bu
  -- ön denetimin (artık BAŞARILI CAST garantili, yalnız biçim değil)
  -- ARDINDAN çalıştığı için TRANSİTİF olarak korunur: `is not null and`
  -- kısa-devresi sayesinde EXISTS yalnız DOLU location_id'leri cast eder —
  -- null satırlar hiç cast edilmez (zaten geçerlidir, bkz. üstteki kampüs
  -- yorumu). EXISTS burada ancak HER dolu satırın cast'i başarıyla
  -- tamamlanıp eşleşme bulunduğunda `false` döner (eşleşmeyen ilk dolu
  -- satırda kısa devre `true`ya düşer AMA o zaten 'gecersiz_girdi' fırlatır)
  -- — yani IF'in ötesine geçildiyse tüm DOLU location_id'ler geçerli
  -- biçimde cast edilmiştir.
  begin
    if exists (
      select 1 from jsonb_array_elements(v_plan) e
      where e->>'location_id' is not null
        and not exists (
          select 1 from public.current_location_ids(v_org) x where x = (e->>'location_id')::uuid
        )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  -- Çok kampüslü org'da location_id null plan satırı kampüs seçimini
  -- ZORUNLU kılar (gerekçe: yukarıdaki "── Kampüs:" yorumu) — bilerek
  -- BURADA duruyor: dolu location_id doğrulamalarından SONRA, ama
  -- (a)/(b) yazma döngülerinden ÖNCE — bu noktaya kadar HİÇBİR YAZMA
  -- YAPILMADI.
  if exists (select 1 from jsonb_array_elements(v_plan) e where e->>'location_id' is null)
     and (select count(*)::int from public.locations where organization_id = v_org and is_active) <> 1
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Çocuk geçerliliği: kararlardaki her child_id org'a ait + erişilebilir
  --    kampüste aktif/izinli olmalı ─────────────────────────────────────
  -- Önden TOPLU biçim denetimi (G67-B A1 düzeltmesi, aynı gerekçe/aynı
  -- sınırlama — yukarıdaki location_id yorumuna bkz.).
  if exists (
    select 1 from jsonb_array_elements(v_kararlar) k
    where (k->>'child_id') !~* '^[0-9a-f-]{36}$'
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  -- Gerçek doğrulama, begin/exception ile sarılı (G67-B A1 düzeltme turu 2
  -- bulgusu). Bu alan (`v_kararlar`ın `child_id`'si) aşağıdaki yaş grubu
  -- döngüsünde (~line "select birth_date...") ve (b) yazma döngüsündeki
  -- `v_child_id := (v_kentry->>'child_id')::uuid` atamasında YENİDEN
  -- kullanılır — EXISTS'in `false` dönmesi (yani IF'in ötesine geçilmesi)
  -- HER child_id'nin başarıyla cast edildiğini garanti ettiği için (bkz.
  -- yukarıdaki location_id yorumundaki kısa-devre analizi) ikisi de bu ön
  -- denetimin ARDINDAN çalıştığı için TRANSİTİF olarak korunur.
  begin
    if exists (
      select 1 from jsonb_array_elements(v_kararlar) k
      where not exists (
        select 1 from children ch
        where ch.id = (k->>'child_id')::uuid
          and ch.organization_id = v_org
          and ch.status in ('active', 'on_leave')
          and ch.deleted_at is null
          and ch.location_id in (select public.current_location_ids(v_org))
      )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  -- ── Kapasite: hedef sınıf başına terfi eden sayısı ────────────────────
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    if v_entry->>'capacity' is not null then
      if (
        select count(*) from jsonb_array_elements(v_kararlar) k
        where k->>'karar' = 'terfi' and k->>'class_key' = v_entry->>'key'
      ) > (v_entry->>'capacity')::int then
        raise exception 'kapasite_asimi';
      end if;
    end if;
  end loop;

  -- ── Yaş grubu (K2 sert kural; F2 deseni AYNEN — TEK literal) ─────────
  v_referans := to_date(split_part(v_to_year, '-', 1) || '-09-01', 'YYYY-MM-DD');

  for v_entry in select * from jsonb_array_elements(v_plan) loop
    select regexp_match(v_entry->>'age_group', E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$')
      into v_bounds;
    if v_bounds is not null then
      v_min_age := v_bounds[1]::int;
      v_max_age := v_bounds[2]::int;
      for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
        if v_kentry->>'karar' = 'terfi' and v_kentry->>'class_key' = v_entry->>'key' then
          select birth_date into v_child_birth from children where id = (v_kentry->>'child_id')::uuid;
          v_child_age := extract(year from age(v_referans, v_child_birth))::int;
          if v_child_age < v_min_age or v_child_age > v_max_age then
            raise exception 'yas_grubu_uyumsuz';
          end if;
        end if;
      end loop;
    end if;
    -- age_group null (ya da desenle eşleşmiyorsa) YAŞ KISITI YOK — save
    -- zaten desen-dışı serbest metni reddettiği için burada yalnız null
    -- kalır (spec F2).
  end loop;

  -- ════════════════════════════════════════════════════════════════════
  -- BU NOKTAYA KADAR HİÇBİR YAZMA YAPILMADI. Yazma bölümü:
  -- ════════════════════════════════════════════════════════════════════

  -- (a) plan satırlarını classes'a yaz + key ↔ yeni class_id eşlemesi +
  --     kaynak sınıfı olan satırlarda class_teachers kopyası (F4).
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    insert into classes (organization_id, name, academic_year, capacity, age_group, location_id, shift, color)
    values (
      v_org,
      v_entry->>'name',
      v_to_year,
      (v_entry->>'capacity')::int,
      v_entry->>'age_group',
      (v_entry->>'location_id')::uuid,
      v_entry->>'shift',
      v_entry->>'color'
    )
    returning id into v_new_class_id;

    v_key_to_class := v_key_to_class || jsonb_build_object(v_entry->>'key', v_new_class_id::text);
    v_yeni_sinif := v_yeni_sinif + 1;

    if coalesce(v_entry->>'source_class_id', '') <> '' then
      -- `source_class_id` başka hiçbir yerde biçim doğrulanmadı (save'de
      -- doğrulanır AMA apply criteria'yı KENDİ okuduğu satırdan alır — bkz.
      -- dosya başı yorumu; doğrudan insert eden pgTAP fikstürleri save'i
      -- ATLAYABİLİR) — G67-B A1 düzeltmesi: tek satırlık cast, begin/
      -- exception ile korunur.
      begin
        insert into class_teachers (organization_id, class_id, staff_member_id, is_lead)
        select v_org, v_new_class_id, ct.staff_member_id, ct.is_lead
        from class_teachers ct
        where ct.class_id = (v_entry->>'source_class_id')::uuid and ct.organization_id = v_org;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  -- (b) çocuk kararları — class_id/status güncellemesi + çocuk başına
  --     denetim kaydı (ad/soyad HİÇBİR diff'e YAZILMAZ).
  for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
    v_child_id := (v_kentry->>'child_id')::uuid;

    if v_kentry->>'karar' in ('terfi', 'sinifsiz') then
      select class_id into v_old_class_id from children where id = v_child_id;
      if v_kentry->>'karar' = 'terfi' then
        -- `v_key_to_class`ın değerleri BİZİM (a) döngüsünde yazdığımız
        -- gerçek `v_new_class_id::text`lerdir (kullanıcı girdisi DEĞİL) —
        -- normal koşulda asla bozuk olmaz; yine de G67-B A1 düzeltmesi
        -- gereği tutarlılık için begin/exception ile korunur.
        begin
          v_new_class_id := (v_key_to_class ->> (v_kentry->>'class_key'))::uuid;
        exception when invalid_text_representation then
          raise exception 'gecersiz_girdi';
        end;
        v_terfi := v_terfi + 1;
      else
        v_new_class_id := null;
        v_sinifsiz := v_sinifsiz + 1;
      end if;
      update children set class_id = v_new_class_id where id = v_child_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'child.class_assigned', 'child', v_child_id,
        jsonb_build_object('rollover_id', v_id, 'class_id_eski', v_old_class_id, 'class_id_yeni', v_new_class_id));

    elsif v_kentry->>'karar' in ('mezun', 'ayrildi') then
      select status into v_old_status from children where id = v_child_id;
      if v_kentry->>'karar' = 'mezun' then
        v_new_status := 'graduated';
        v_mezun := v_mezun + 1;
      else
        v_new_status := 'left';
        v_ayrildi := v_ayrildi + 1;
      end if;
      -- class_id KORUNUR (F6) — yalnız status değişir.
      update children set status = v_new_status where id = v_child_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'child.status_changed', 'child', v_child_id,
        jsonb_build_object('rollover_id', v_id, 'status_eski', v_old_status, 'status_yeni', v_new_status));
    end if;
  end loop;

  -- (c) org-düzeyi cari yıl otoritesi → to_year (arayüz sözleşmesi BİREBİR —
  --     Sonnet-A'nın organization_settings tablosuna upsert).
  insert into public.organization_settings (organization_id, current_academic_year, updated_by)
  values (v_org, v_to_year, auth.uid())
  on conflict (organization_id) do update set
    current_academic_year = excluded.current_academic_year,
    updated_by = excluded.updated_by,
    updated_at = now();

  -- (d) devir satırı uygulanmış işaretlenir.
  update public.academic_year_rollovers
  set status = 'applied', applied_at = now()
  where id = v_id;

  -- (d2) bayat kardeş taslaklar silinir (G67-D1 B6 düzeltmesi) — aynı org +
  -- aynı from_year için kalan 'draft' satırlar artık UYGULANAMAZ (org'un
  -- cari yılı yukarıdaki (c) adımıyla to_year'a ilerledi; bu satırların
  -- `from_year <> cari_egitim_yili(v_org)` hâline gelmesi bir sonraki apply
  -- denemesinde 'yil_uyumsuz' fırlatır) — ölü veridir, kalıcı devir
  -- geçmişini KİRLETMEMEK için silinir. `id <> v_id` uygulanan satırı
  -- (zaten 'applied') dışlar. Silme İÇİN ayrı bir denetim kaydı ÜRETİLMEZ —
  -- aşağıdaki (e) özet kaydı yeterlidir.
  delete from public.academic_year_rollovers
  where organization_id = v_org and from_year = v_from_year and status = 'draft' and id <> v_id;

  -- (e) özet denetim kaydı — sayılar; ad/soyad/PII YOK (veri minimizasyonu).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'academic_year.rolled_over', 'academic_year_rollover', v_id,
    jsonb_build_object(
      'from_year', v_from_year, 'to_year', v_to_year,
      'yeni_sinif', v_yeni_sinif, 'terfi', v_terfi, 'sinifsiz', v_sinifsiz,
      'mezun', v_mezun, 'ayrildi', v_ayrildi));

  return jsonb_build_object(
    'yeni_sinif', v_yeni_sinif, 'terfi', v_terfi, 'sinifsiz', v_sinifsiz,
    'mezun', v_mezun, 'ayrildi', v_ayrildi);
end;
$function$
;

-- ════════════════════════════════════════════════════════════════════
-- (4) F3 — kolonlar (bağlı kısıt / dizinler kendiliğinden düşer; zincirleme silme yok)
-- ════════════════════════════════════════════════════════════════════

alter table public.class_teachers drop column user_id;
alter table public.class_teachers alter column staff_member_id set not null;
alter table public.staff_members drop column user_id;
