-- 20261020130000_g114_import_staff_kampus.sql
-- G114 Koşu D (T8-sunucu) — personel toplu içe aktarmada kampüs damgası (C15 / KK17).
--
-- Etki: import_staff her yeni personeli save_staff_member'a kampüs bilgisi VERMEDEN yazıyordu.
-- Tek aktif kampüslü okulda set_location_id_default tetikleyicisi damgayı kendisi doldurur; iki ya
-- da daha çok aktif kampüslü okulda damga boş kalır ve staff_members.location_id NOT NULL kısıtı
-- yazmayı reddeder — çok kampüslü okulda içe aktarma hiç çalışmaz. Yeni tanım isteğe bağlı bir
-- location_id girdisi okur ve yazılan her yeni satıra o kampüsü damgalar.
--
-- Sözleşme (p.location_id İSTEĞE BAĞLI uuid metnidir; Kapı 2'den, yani rol denetiminden, hemen
-- sonra ve dry_run=true çağrıda da değerlendirilir):
--   yok ya da boş dize → damga tetikleyiciye kalır (tek aktif kampüste otomatik; çok kampüslü
--                        okulda NOT NULL reddeder — istemci kampüs seçimini zorunlu kılar);
--   bozuk uuid         → gecersiz_girdi (ham 22P02 sızmaz; save_staff_member ile aynı ilke);
--   çağıranın current_location_ids(org) kümesinde olmayan kampüs (başka okulun kampüsü dahil)
--                      → yetkisiz;
--   geçerli kampüs     → her yeni satır save_staff_member'a 'locationId' ile gider.
-- Diğer anahtarlar (organization_id, dry_run, rows) ve dönüş şekli DEĞİŞMEZ.
--
-- Gövde: 20260923220000_g85_import_staff.sql tanımı + 20261006100000_g105_abonelik_suresi.sql'in
-- eklediği iki dönem koşulu (Kapı 3 ve kota sorgusu: durum koşulunun hemen ardına
-- public.abonelik_donemi_gecerli; CLAUDE.md G105 (a) — düşerse abonelik süresi kapısı kalkar ve
-- 139_g105_abonelik_suresi.sql B3 kırılır) + YALNIZ kampüs eklemeleri: declare'da iki değişken,
-- Kapı 2b bloğu ve save_staff_member çağrısındaki 'locationId' anahtarı. Başka hiçbir satır
-- değişmez. save_staff_member, save_application, save_lottery ve promote_prereg_submission bu
-- migration'da DEĞİŞMEZ (kampüs girdisini zaten alırlar ve current_location_ids kapısından
-- geçirirler).
--
-- ACL: G40 üçlü revoke + grant yeniden yazılır; sonuç ACL öncekiyle birebir aynıdır (postgres,
-- service_role, authenticated).
--
-- Kaynak: docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md §2.3.1 C15 ve
-- §2.3.6 KK17; docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md Task 8. Bekçi:
-- supabase/tests/database/124_g85_import_staff.sql (17)-(18).
--
-- GERİ ALMA (rollback): bu migration'dan ÖNCEKİ tanım (G85 gövdesi + G105'in iki dönem koşulu)
-- AYNEN; satır başındaki "-- " kaldırılarak çalıştırılır. ACL değişmez (aynı revoke / grant):
-- create or replace function public.import_staff(p jsonb)
-- returns jsonb
-- language plpgsql
-- security definer
-- set search_path = public
-- as $$
-- declare
--   v_org uuid := nullif(p->>'organization_id', '')::uuid;
--   v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
--   v_rows jsonb := p->'rows';
--   v_n int;
--   v_row jsonb;
--   v_idx int;
--   v_ad text; v_ad_norm text;
--   v_rol_raw text; v_rol text;
--   v_vardiya_raw text; v_vardiya text;
--   v_telefon text; v_eposta text;
--   v_durum text; v_kod text;
--   v_ad_norm_arr text[] := '{}';
--   v_ad_arr text[] := '{}';
--   v_telefon_arr text[] := '{}';
--   v_eposta_arr text[] := '{}';
--   v_rol_arr text[] := '{}';
--   v_vardiya_arr text[] := '{}';
--   v_durum_arr text[] := '{}';
--   v_sonuc jsonb[] := '{}';
--   v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
--   v_limit int; v_aktif int; v_kalan int;
-- begin
--   -- Kapı 1: girdi (organization_id).
--   if v_org is null then raise exception 'gecersiz_girdi'; end if;
--
--   -- Kapı 2: yetki (yalnız owner/admin — save_staff_member'ın ÜÇ KAPI 1'i
--   -- İLE AYNI 'staff.manage' izni).
--   if not public.role_can(coalesce(public.current_role(v_org), ''), 'staff.manage') then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- Kapı 3: abonelik varlığı (create_staff_invitation'ın ÜÇ KAPI 2'si İLE
--   -- AYNI fail-closed EXISTS deseni; kota sayımı AŞAĞIDA ayrıca yapılır).
--   if not exists (
--     select 1 from subscriptions s
--     where s.organization_id = v_org and s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)
--   ) then
--     raise exception 'abonelik_yok';
--   end if;
--
--   -- Kapı 4: şekil/tavan.
--   if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
--   v_n := jsonb_array_length(v_rows);
--   if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;
--
--   -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
--   for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
--     -- Kapı 5: her satır jsonb 'object' olmalı (import_children'ın (a)
--     -- bloğundaki AYNI coalesce/typeof deseni — fail-closed).
--     if coalesce(jsonb_typeof(v_row), '') <> 'object' then
--       raise exception 'gecersiz_girdi';
--     end if;
--
--     v_durum := 'yeni'; v_kod := null;
--
--     -- (a) ad.
--     v_ad := regexp_replace(trim(coalesce(v_row->>'ad', '')), '\s+', ' ', 'g');
--     if v_ad = '' or length(v_ad) > 120 then
--       v_durum := 'hata'; v_kod := 'ad_bos';
--     end if;
--     v_ad_norm := lower(v_ad);
--
--     -- (b) rol — SABİT case ile slug'a çevrilir: slug'lar + Türkçe etiketler
--     -- (küçük hâl) + ASCII sade karşılıklar (@shared/staff-members
--     -- STAFF_MEMBER_ROLE_SLUGS/etiketleri İLE AYNI altı rol).
--     v_rol_raw := lower(trim(coalesce(v_row->>'rol', '')));
--     v_rol := case
--       when v_rol_raw in ('ogretmen', 'öğretmen') then 'ogretmen'
--       when v_rol_raw in ('yardimci', 'yardımcı personel', 'yardimci personel') then 'yardimci'
--       when v_rol_raw in ('asci', 'aşçı') then 'asci'
--       when v_rol_raw = 'temizlik' then 'temizlik'
--       when v_rol_raw = 'servis' then 'servis'
--       when v_rol_raw = 'idari' then 'idari'
--       else null
--     end;
--     if v_durum <> 'hata' and v_rol is null then
--       v_durum := 'hata'; v_kod := 'gecersiz_rol';
--     end if;
--
--     -- (c) vardiya — boş/eksik → 'sabah'; aksi hâlde slug/etiket eşlemesi.
--     v_vardiya_raw := lower(trim(coalesce(v_row->>'vardiya', '')));
--     if v_vardiya_raw = '' then
--       v_vardiya := 'sabah';
--     else
--       v_vardiya := case
--         when v_vardiya_raw = 'sabah' then 'sabah'
--         when v_vardiya_raw in ('ogle', 'öğle') then 'ogle'
--         when v_vardiya_raw in ('tam-gun', 'tam gun', 'tam gün') then 'tam-gun'
--         when v_vardiya_raw in ('kapali', 'kapalı') then 'kapali'
--         else null
--       end;
--     end if;
--     if v_durum <> 'hata' and v_vardiya is null then
--       v_durum := 'hata'; v_kod := 'gecersiz_vardiya';
--     end if;
--
--     -- (d) telefon — yalnız rakam normalize (save_staff_member'ın
--     -- `^\+?[0-9 ]{10,17}$` regex'i yalnız-rakam dizeyi KABUL EDER).
--     v_telefon := regexp_replace(coalesce(v_row->>'telefon', ''), '\D', '', 'g');
--     if v_durum <> 'hata' and v_telefon <> '' and (length(v_telefon) < 10 or length(v_telefon) > 17) then
--       v_durum := 'hata'; v_kod := 'gecersiz_telefon';
--     end if;
--
--     -- (e) eposta — save_staff_member'ın KENDİ regex'i İLE AYNI.
--     v_eposta := lower(trim(coalesce(v_row->>'eposta', '')));
--     if v_durum <> 'hata' and v_eposta <> '' and v_eposta !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
--       v_durum := 'hata'; v_kod := 'gecersiz_eposta';
--     end if;
--
--     -- (f) zaten kayıtlı — mevcut staff_members'ın TAMAMI (active true VE
--     -- false) taranır: normalize ad EŞİT VE (normalize telefon [son 10
--     -- rakam, her iki taraf da boş değil] YA DA lower e-posta [her iki
--     -- taraf da boş değil] eşit).
--     if v_durum <> 'hata' and exists (
--       select 1 from staff_members sm
--       where sm.organization_id = v_org
--         and lower(regexp_replace(trim(sm.name), '\s+', ' ', 'g')) = v_ad_norm
--         and (
--           (v_telefon <> '' and coalesce(sm.phone, '') <> ''
--              and right(regexp_replace(sm.phone, '\D', '', 'g'), 10) = right(v_telefon, 10))
--           or (v_eposta <> '' and coalesce(sm.email, '') <> '' and lower(sm.email) = v_eposta)
--         )
--     ) then
--       v_durum := 'zaten_kayitli';
--     end if;
--
--     if v_durum = 'yeni' then v_yeni := v_yeni + 1;
--     elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
--     else v_hatali := v_hatali + 1;
--     end if;
--
--     v_ad_arr := v_ad_arr || v_ad;
--     v_ad_norm_arr := v_ad_norm_arr || v_ad_norm;
--     v_telefon_arr := v_telefon_arr || v_telefon;
--     v_eposta_arr := v_eposta_arr || v_eposta;
--     v_rol_arr := v_rol_arr || v_rol;
--     v_vardiya_arr := v_vardiya_arr || v_vardiya;
--     v_durum_arr := v_durum_arr || v_durum;
--     v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object('satir', v_idx, 'durum', v_durum, 'kod', v_kod));
--   end loop;
--
--   -- Kapı 6: dosya-içi mükerrer — iki FARKLI satırda aynı normalize ad VE
--   -- (aynı normalize telefon YA DA aynı lower e-posta). Bütün çağrıyı
--   -- düşürür (dry_run dahil) — hepsi-ya-hiç'in erken hâli.
--   for v_idx in 1..v_n loop
--     if exists (
--       select 1 from generate_series(1, v_n) as g(j)
--       where g.j <> v_idx
--         and v_ad_norm_arr[g.j] = v_ad_norm_arr[v_idx]
--         and (
--           (v_telefon_arr[v_idx] <> '' and v_telefon_arr[g.j] <> '' and v_telefon_arr[g.j] = v_telefon_arr[v_idx])
--           or (v_eposta_arr[v_idx] <> '' and v_eposta_arr[g.j] <> '' and v_eposta_arr[g.j] = v_eposta_arr[v_idx])
--         )
--     ) then
--       raise exception 'gecersiz_girdi';
--     end if;
--   end loop;
--
--   -- ── Kota (FOUND ile fail-closed; create_staff_invitation'ın 20260730150000:
--   -- 54-62 kalıbı AYNEN) ────────────────────────────────────────────────
--   select pl.max_staff into v_limit
--   from subscriptions s join plans pl on pl.code = s.plan_code
--   where s.organization_id = v_org and s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)
--   limit 1;
--   if not found then raise exception 'abonelik_yok'; end if;
--   select count(*) into v_aktif from staff_members where organization_id = v_org and active;
--   v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;
--
--   if v_dry then
--     return jsonb_build_object(
--       'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
--       'kota', jsonb_build_object('kalan', v_kalan),
--       'satirlar', to_jsonb(v_sonuc));
--   end if;
--
--   -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
--   if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;
--   if v_limit is not null and (v_aktif + v_yeni) > v_limit then raise exception 'personel_limiti'; end if;
--
--   for v_idx in 1..v_n loop
--     if v_durum_arr[v_idx] <> 'yeni' then continue; end if;
--     -- userId BOŞ DİZE gönderilir: save_staff_member `nullif(trim(coalesce(
--     -- p_profile->>'userId', '')), '')` uygular (20260827150000_g34_kopru_
--     -- accounting.sql:39) — boş dize de null jsonb değeri de AYNI sonucu
--     -- (v_user_id := null) üretir; içe aktarılan personel bir kullanıcı
--     -- hesabına köprülenmez (kullanıcı hesabı köprüsü AYRI bir akıştır).
--     perform public.save_staff_member(v_org, null, jsonb_build_object(
--       'name', v_ad_arr[v_idx],
--       'role', v_rol_arr[v_idx],
--       'phone', v_telefon_arr[v_idx],
--       'email', v_eposta_arr[v_idx],
--       'defaultShift', v_vardiya_arr[v_idx],
--       'weeklyShifts', '{}'::jsonb,
--       'userId', '',
--       'active', true));
--     v_eklenen := v_eklenen + 1;
--   end loop;
--
--   insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   values (v_org, auth.uid(), 'staff_member.imported', 'organization', v_org,
--           jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));
--
--   return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
-- end;
-- $$;
-- revoke all on function public.import_staff(jsonb) from public, anon, authenticated;
-- grant execute on function public.import_staff(jsonb) to authenticated, service_role;

create or replace function public.import_staff(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
  v_limit int; v_aktif int; v_kalan int;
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

  -- Kapı 3: abonelik varlığı (create_staff_invitation'ın ÜÇ KAPI 2'si İLE
  -- AYNI fail-closed EXISTS deseni; kota sayımı AŞAĞIDA ayrıca yapılır).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)
  ) then
    raise exception 'abonelik_yok';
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
  select pl.max_staff into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing') and public.abonelik_donemi_gecerli(s.organization_id, s.current_period_end)
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from staff_members where organization_id = v_org and active;
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('kalan', v_kalan),
      'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;
  if v_limit is not null and (v_aktif + v_yeni) > v_limit then raise exception 'personel_limiti'; end if;

  for v_idx in 1..v_n loop
    if v_durum_arr[v_idx] <> 'yeni' then continue; end if;
    -- userId BOŞ DİZE gönderilir: save_staff_member `nullif(trim(coalesce(
    -- p_profile->>'userId', '')), '')` uygular (20260827150000_g34_kopru_
    -- accounting.sql:39) — boş dize de null jsonb değeri de AYNI sonucu
    -- (v_user_id := null) üretir; içe aktarılan personel bir kullanıcı
    -- hesabına köprülenmez (kullanıcı hesabı köprüsü AYRI bir akıştır).
    perform public.save_staff_member(v_org, null, jsonb_build_object(
      'name', v_ad_arr[v_idx],
      'role', v_rol_arr[v_idx],
      'phone', v_telefon_arr[v_idx],
      'email', v_eposta_arr[v_idx],
      'defaultShift', v_vardiya_arr[v_idx],
      'weeklyShifts', '{}'::jsonb,
      'userId', '',
      'locationId', coalesce(v_location_id_text, ''),
      'active', true));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'staff_member.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke all on function public.import_staff(jsonb) from public, anon, authenticated;
grant execute on function public.import_staff(jsonb) to authenticated, service_role;
