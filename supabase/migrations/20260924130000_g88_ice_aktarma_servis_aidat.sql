-- G88 Dalga A — içe aktarma servis/aidat ekleri + zincir kardeş roster
-- hazırlığı + veli toplu davet bağlantısı + denetim kataloğu.
-- Spec: docs/superpowers/specs/2026-09-23-g88-orta-kalemler-design.md §0 K1-K5,
-- §1.1, §1.3. Plan: docs/superpowers/plans/2026-09-23-g88-orta-kalemler.md
-- "Dalga A". Kullanıcı kararları 2026-09-23 (AskUserQuestion): aidat sütunu
-- eşleşince fatura ÜRETİLİR (K3); veli toplu davet bağlantısı üretilir,
-- e-posta GÖNDERİLMEZ (K4).
--
-- GERİ ALMA (rollback): dört fonksiyon da bu migration'da `create or replace`
-- edilir (DROP YOK, mevcut migration dosyaları DÜZENLENMEZ) — geri almak için
-- ÖNCEKİ tanımları AYNEN `create or replace` ile yeniden çalıştır:
--   public.import_children(jsonb) ←
--     supabase/migrations/20260923210000_g85_import_children_guncelle_kampus.sql:608-925
--     (üçlü revoke/grant dahil, satır 921-925)
--   public.get_distribution_roster(jsonb) ←
--     supabase/migrations/20260917120000_g66_sube_dagitimi.sql:41-133
--     (üçlü revoke/grant dahil, satır 130-133)
--   public.get_rollover_roster(jsonb) ←
--     supabase/migrations/20260917150000_g67_yil_devri.sql:179-266
--     (üçlü revoke/grant dahil, satır 263-266)
--   public.admin_audit_actions() ←
--     supabase/migrations/20260923220000_g85_import_staff.sql:272-313
--     (31 anahtar, revoke/grant dahil, satır 312-313)
-- ardından:
--   drop function if exists public.create_parent_invitations_bulk(uuid, uuid[]);
--
-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 1 — public.import_children(jsonb): K1 servis ataması + K3 aidat/
-- fatura üretimi + K4 veli toplu davet listesi.
-- ════════════════════════════════════════════════════════════════════════
-- Kaynak (BİREBİR kopya + G88 yorumlarıyla işaretli eklemeler):
--   supabase/migrations/20260923210000_g85_import_children_guncelle_kampus.sql:608-925.
--
-- K1/K2 (spec §1.1-1/2) — satır `child.servis_ref` / `child.aidat_plani_ref`
-- (text|null; anahtar yoksa/boşsa atama YOK, hata DEĞİL; anahtar varsa tipi
-- string/null DEĞİLSE gecersiz_girdi — jsonb_typeof + coalesce fail-closed
-- kalıbı AYNEN mevcut (a) adımı). Eşleşme YALNIZ 'yeni' (yeni çocuk)
-- satırlarda çözülür — 'guncellenecek'/'zaten_kayitli' satırlarda İKİ ALAN
-- DA YOK SAYILIR (mevcut çocuğun servis/aidatı bu akışla DEĞİŞTİRİLMEZ,
-- G85 K1'in "yalnız sınıf+cinsiyet+eksik veli bağı" ilkesinin devamı).
-- Servis: org içinde `lower(translate(name,'İIı','iii'))` karşılaştırması +
-- `service_routes.active` + KAMPÜS = satırın çözülen `location_id`'si
-- (NULL-güvenli: `is not distinct from` DEĞİL, `v_row_loc is not null and
-- sr.location_id = v_row_loc` — eşitlik + açık null kontrolü). 0 ya da >1
-- eşleşme → `gecersiz_servis`. Aidat: `fee_plans.is_active` + `academic_year
-- = cari_egitim_yili(v_org)` (academic_year NULL olan plan BİLİNÇLİ olarak
-- ASLA eşleşmez — NULL = metin karşılaştırması Postgres'te NULL'a çöker,
-- ek bir `is not null` kontrolü GEREKMEZ). 0/>1 eşleşme → `gecersiz_aidat_plani`.
--
-- K3 (spec §1.1-1) — `p.aidat_vade` (date, 'YYYY-MM-DD'): biçim hatası HER
-- ZAMAN gecersiz_girdi (dry_run'da da); plan eşleşen (aidat_fatura>0) EN AZ
-- BİR satır varsa ZORUNLU (yoksa gecersiz_girdi) — bu kontrol satır
-- çözümlerinden VE (e) mükerrer temizliğinden SONRA, final v_durumlar'a göre
-- yapılır (mükerrer nedeniyle 'hata'ya dönen bir satır aidat_fatura'ya
-- SAYILMAZ). `aidat_ozellik_kapali` = `not public.effective_feature(v_org,
-- 'fees')` — generate_invoices'ın Kapı 3 İFADESİ AYNEN (20260827110000_g34_
-- fatura_muhasebe.sql:78). Yazmada, özellik AÇIKSA plan başına gruplanmış
-- YENİ çocuk id'leriyle `public.generate_invoices(...)` İÇ ÇAĞRI (DEFINER
-- içinden DEFINER — `auth.uid()`/`current_role` oturum GUC'undan okunur,
-- nesting'ten ETKİLENMEZ — mark_bulletin_read emsali); ÖZELLİK KAPALIYSA
-- ÇAĞRI HİÇ YAPILMAZ (atlanır, hata DEĞİL, fatura_uretilen 0). Yetki notu
-- (doğrulandı, EK KAPI YAZILMAZ): import_children kapısı role_can(...,
-- 'child.create') = owner|admin (20260808100000_role_can.sql:16),
-- generate_invoices kapısı fees.manage = owner|admin (aynı dosya:23) — AYNI
-- küme, iç çağrı 'yetkisiz' atamaz.
--
-- K4 (spec §1.1-1) — yazma dönüşüne `veliler: [{guardian_id, ad, email,
-- portal}]` (bu yazmada EKLENEN ve MEVCUT çocuğa BAĞLANAN tüm veliler,
-- guardians.full_name sırayla); `portal` create_parent_invitation'ın (SON
-- tanım 20260808130000_merkez_rpc_uyelik.sql:1119-1174) kurallarıyla AYNI
-- sırayla türetilir: user_id dolu → 'bagli'; açık davet (accepted_at null,
-- expires_at > now()) → 'davet_var'; e-posta boş/regex'e uymuyor →
-- 'eposta_yok'; aksi 'davet_edilebilir'.

create or replace function public.import_children(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  -- G85 K1 — mevcut kaydı güncelleme anahtarı (varsayılan false: davranış
  -- 20260917100000 ile AYNEN aynı).
  v_guncelle boolean := coalesce((p->>'guncelle')::boolean, false);
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız çok kampüslü
  -- okulda uygulanır — aşağıda doğrulamadan sonra normalize edilir).
  v_loc uuid := nullif(p->>'location_id', '')::uuid;
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  -- G85 K1 — güncelle dalında hedef children.id (satır başına; NULL öğe de
  -- eklenir ki dizi uzunluğu = satır sayısı kalsın) + veli eşleştirme.
  v_mevcut_id uuid; v_g_id uuid;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_mevcut_ids uuid[] := '{}';
  v_keys text[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_guncellenecek int := 0; v_guncellenen int := 0;
  v_limit int; v_aktif int; v_kalan int;
  -- G88 K1/K2 — servis/aidat çözümü (yalnız 'yeni' satırlarda dolar).
  v_row_loc uuid;
  v_servis_ref text; v_aidat_ref text;
  v_servis_id uuid; v_servis_count int;
  v_aidat_plan_id uuid; v_aidat_count int;
  v_servis_ids uuid[] := '{}';
  v_aidat_plan_ids uuid[] := '{}';
  -- G88 K3 — cari yıl + aidat_vade + özellik durumu + fatura sayaçları.
  v_cari_yil text;
  v_aidat_vade_text text := nullif(trim(coalesce(p->>'aidat_vade', '')), '');
  v_aidat_vade date;
  v_aidat_fatura int := 0;
  v_aidat_ozellik_kapali boolean;
  v_new_child_id uuid;
  v_write_new_child_ids uuid[] := '{}';
  v_write_new_plan_ids uuid[] := '{}';
  v_write_touched_child_ids uuid[] := '{}';
  v_fatura_uretilen int := 0;
  v_servis_atanan int := 0;
  v_plan_group uuid;
  v_group_child_ids uuid[];
  v_gen_result jsonb;
  -- G88 K4 — veli davet listesi (yazma dönüşü).
  v_veliler jsonb;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- G88 K3 — aidat_vade BİÇİMİ (zorunluluk kontrolü satır çözümlerinden
  -- SONRA, aşağıda): tarih 22007/22008 sızdırmaz (G21 üslubu AYNEN).
  if v_aidat_vade_text is not null then
    begin
      v_aidat_vade := v_aidat_vade_text::date;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
  end if;

  -- G88 K3 — cari yıl (aidat eşleşmesi TEK kaynak: cari_egitim_yili) +
  -- özellik durumu (generate_invoices Kapı 3'ün İFADESİ AYNEN).
  v_cari_yil := public.cari_egitim_yili(v_org);
  v_aidat_ozellik_kapali := not public.effective_feature(v_org, 'fees');

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- G85 K4 — sınıfsız satırlar için kampüs seçimi: v_loc doğrulaması
  -- v_cok_kampuslu hesaplandıktan hemen SONRA, satır döngüsünden ÖNCE
  -- (döngü v_loc'u okur). Fail-closed: hem org'a ait+aktif hem ERİŞİLEBİLİR
  -- (current_location_ids) olmalı — aksi hâlde erişilemeyen kampüs
  -- sınıfsız satırlara SIZDIRILMAZ (import_children'ın (b) sınıf
  -- çözümündeki AYNI current_location_ids kısıtıyla tutarlı). Doğrulamadan
  -- SONRA tek kampüslü okulda YOK SAYILIR (K4 kararı — sessiz normalize).
  if v_loc is not null and (
    not exists (select 1 from locations where id = v_loc and organization_id = v_org and is_active)
    or not exists (select 1 from public.current_location_ids(v_org) as l(id) where l.id = v_loc)
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  if not v_cok_kampuslu then
    v_loc := null;
  end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null; v_mevcut_id := null;
    v_servis_id := null; v_aidat_plan_id := null; v_row_loc := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan TÜRER ya da
    -- G85 K4 — v_loc ile VERİLİR (children.location_id NOT NULL). v_loc
    -- yalnız çok kampüslü okulda dolu kalır (yukarıdaki normalize).
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu and v_loc is null then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- G88 K2 — satırın çözülen kampüsü: servis eşleşmesinin NULL-güvenli
    -- karşılaştırması için önceden hesaplanır. Sınıf çözüldüyse sınıfın
    -- kampüsü; çözülmediyse (kampus_gerekli hata VERMEDİYSE) çok kampüslü
    -- okulda v_loc, tek kampüslü okulda org'un tek aktif lokasyonu — aşağıdaki
    -- INSERT'in 'location_id' türetimiyle (set_location_id_default trigger'ı
    -- devralır) AYNI mantık, yalnız burada servis sorgusu İÇİN önceden okunur.
    if v_durum <> 'hata' then
      if v_class_id is not null then
        select location_id into v_row_loc from classes where id = v_class_id;
      elsif v_cok_kampuslu then
        v_row_loc := v_loc;
      else
        select id into v_row_loc from locations
        where organization_id = v_org and is_active
        limit 1;
      end if;
    end if;

    -- (d) zaten kayıtlı (K2) / G85 K1 mevcut kaydı güncelleme: ad + soyad +
    -- doğum tarihi, harf duyarsız, silinmemiş — İLK eşleşen satır
    -- (created_at, id sırasıyla tekil; min(uuid) Postgres'te TANIMLI DEĞİL).
    if v_durum <> 'hata' then
      select c.id into v_mevcut_id from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth
      order by c.created_at, c.id
      limit 1;

      if v_mevcut_id is not null then
        -- G85 K1 — erişilemeyen kampüsteki çocuk ASLA güncellenmez: aksi
        -- hâlde upsert_child_with_guardians'ın kendi lokasyon kapısı
        -- 'yetkisiz' fırlatıp hepsi-ya-hiç yazmanın TAMAMINI düşürür — bu
        -- yüzden erişilemeyen kampüsteki mevcut kayıt sessizce
        -- 'zaten_kayitli'ya düşer (K1 istenmese de etkisi YOK; K1 istense
        -- bile erişim kontrolü satırı ATLAR, hata FIRLATMAZ).
        if v_guncelle and exists (
          select 1 from children c2
          where c2.id = v_mevcut_id
            and c2.location_id in (select public.current_location_ids(v_org))
        ) then
          v_durum := 'guncellenecek';
        else
          v_durum := 'zaten_kayitli';
        end if;
      end if;
    end if;

    -- G88 K1/K2/K3 — servis/aidat ataması: YALNIZ 'yeni' (yeni çocuk)
    -- satırlarda çözülür; 'guncellenecek'/'zaten_kayitli' satırlarda İKİ
    -- ALAN DA YOK SAYILIR (K1/K2 — mevcut çocuğun servis/aidatı DEĞİŞMEZ).
    if v_durum = 'yeni' then
      if v_row->'child' ? 'servis_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'servis_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      elsif v_row->'child' ? 'aidat_plani_ref'
         and coalesce(jsonb_typeof(v_row->'child'->'aidat_plani_ref'), '') not in ('string', 'null') then
        v_durum := 'hata'; v_kod := 'gecersiz_girdi';
      else
        v_servis_ref := nullif(trim(coalesce(v_row->'child'->>'servis_ref', '')), '');
        v_aidat_ref := nullif(trim(coalesce(v_row->'child'->>'aidat_plani_ref', '')), '');

        if v_servis_ref is not null then
          select count(*), (array_agg(sr.id))[1] into v_servis_count, v_servis_id
          from service_routes sr
          where sr.organization_id = v_org and sr.active
            and lower(translate(sr.name, 'İIı', 'iii')) = lower(translate(v_servis_ref, 'İIı', 'iii'))
            and v_row_loc is not null and sr.location_id = v_row_loc;
          if v_servis_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_servis'; v_servis_id := null;
          end if;
        end if;

        if v_durum = 'yeni' and v_aidat_ref is not null then
          select count(*), (array_agg(fp.id))[1] into v_aidat_count, v_aidat_plan_id
          from fee_plans fp
          where fp.organization_id = v_org and fp.is_active
            and fp.academic_year = v_cari_yil
            and lower(translate(fp.name, 'İIı', 'iii')) = lower(translate(v_aidat_ref, 'İIı', 'iii'));
          if v_aidat_count <> 1 then
            v_durum := 'hata'; v_kod := 'gecersiz_aidat_plani'; v_aidat_plan_id := null;
          end if;
        end if;
      end if;
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli';
          v_mevcut_ad := case when v_mevcut_ad is null then v_gname else v_mevcut_ad || ' / ' || v_gname end;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    elsif v_durum = 'guncellenecek' then v_guncellenecek := v_guncellenecek + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_mevcut_ids := v_mevcut_ids || v_mevcut_id;   -- G85 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_servis_ids := v_servis_ids || v_servis_id;   -- G88 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_aidat_plan_ids := v_aidat_plan_ids || v_aidat_plan_id;   -- G88 K3 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_keys := v_keys || (case when v_durum = 'hata' then null
      else lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1;
      elsif v_durumlar[v_idx] = 'guncellenecek' then v_guncellenecek := v_guncellenecek - 1;
      else v_atlanan := v_atlanan - 1;
      end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;

  -- G88 K3 — aidat_fatura: (e)'den SONRA, FİNAL v_durumlar'a göre sayılır
  -- (mükerrer nedeniyle 'hata'ya dönen bir satır aidat_fatura'ya SAYILMAZ).
  -- 'guncellenecek'/'zaten_kayitli' zaten yukarıda v_aidat_plan_ids[idx]
  -- NULL bırakıldığından ek bir filtre GEREKMEZ.
  for v_idx in 1..v_n loop
    if v_durumlar[v_idx] = 'yeni' and v_aidat_plan_ids[v_idx] is not null then
      v_aidat_fatura := v_aidat_fatura + 1;
    end if;
  end loop;
  if v_aidat_fatura > 0 and v_aidat_vade is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select pl.max_children into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing')
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'guncellenecek', v_guncellenecek, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', v_limit, 'aktif', v_aktif, 'kalan', v_kalan),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc),
      'aidat_fatura', v_aidat_fatura, 'aidat_ozellik_kapali', v_aidat_ozellik_kapali);
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or (v_yeni = 0 and v_guncellenecek = 0) then raise exception 'gecersiz_girdi'; end if;
  if v_kalan is not null and v_yeni > v_kalan then raise exception 'cocuk_limiti'; end if;   -- güncellenen kota TÜKETMEZ

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] = 'yeni' then
      v_new_child_id := public.upsert_child_with_guardians(jsonb_build_object(
        'organization_id', v_org,
        'child', jsonb_build_object(
          'first_name', trim(v_row->'child'->>'first_name'),
          'last_name', trim(v_row->'child'->>'last_name'),
          'birth_date', trim(v_row->'child'->>'birth_date'),
          'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
          'class_id', v_class_ids[v_idx],
          -- G85 K4 — sınıfı çözülmemiş satırda (v_class_ids[v_idx] NULL)
          -- kampüs v_loc'tan; sınıfı çözülmüşse GÖNDERİLMEZ (kampüs
          -- sınıftan türer — upsert_child_with_guardians'ın CREATE dalı
          -- kuralı, burada EZİLMEZ).
          'location_id', case when v_class_ids[v_idx] is null then v_loc else null end,
          'status', 'active',
          'photo_consent', false),
        'guardians', (
          select jsonb_agg(jsonb_build_object(
            'full_name', trim(g->>'full_name'),
            'phone', trim(g->>'phone'),
            'email', nullif(trim(coalesce(g->>'email', '')), ''),
            'relation', g->>'relation',
            'is_primary', coalesce((g->>'is_primary')::boolean, false),
            'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
            'can_pickup', true,
            'is_emergency_contact', false,
            'receives_notifications', true))
          from jsonb_array_elements(v_row->'guardians') as g)));

      -- G88 K2 — servis ataması: YALNIZ yeni çocuk, satırın çözdüğü rota varsa.
      if v_servis_ids[v_idx] is not null then
        update children set service_route_id = v_servis_ids[v_idx] where id = v_new_child_id;
        v_servis_atanan := v_servis_atanan + 1;
      end if;

      v_write_new_child_ids := v_write_new_child_ids || v_new_child_id;
      v_write_new_plan_ids := v_write_new_plan_ids || v_aidat_plan_ids[v_idx];   -- NULL olabilir (K3 grupları aşağıda filtreler)
      v_write_touched_child_ids := v_write_touched_child_ids || v_new_child_id;

      v_eklenen := v_eklenen + 1;
    elsif v_durumlar[v_idx] = 'guncellenecek' then
      -- G85 K1 — mevcut çocuğu upsert_child_with_guardians İLE DEĞİL
      -- doğrudan güncelleriz: o RPC'nin UPDATE dalı status/photo_consent'i
      -- KOŞULSUZ ezer ve gönderilmeyen veli bağlarını SİLER
      -- (20260909110000:357-372, :564-568) — içe aktarmanın "güncelle"
      -- niyeti YALNIZ sınıf + cinsiyet + eksik veli bağı; first_name/
      -- last_name/birth_date/status/photo_consent/special_education'a
      -- DOKUNULMAZ. G88 — servis_route_id/aidat de AYNI ilkeyle DOKUNULMAZ.
      update children set
        class_id = coalesce(v_class_ids[v_idx], class_id),
        gender = coalesce(nullif(nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''), 'unspecified'), gender)
      where id = v_mevcut_ids[v_idx] and organization_id = v_org;

      for v_g in select * from jsonb_array_elements(v_row->'guardians') loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_g_id := null;
        select id into v_g_id from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_g_id is null then
          insert into guardians (organization_id, full_name, phone, email)
          values (v_org, trim(v_g->>'full_name'), trim(v_g->>'phone'), nullif(trim(coalesce(v_g->>'email', '')), ''))
          returning id into v_g_id;
        end if;
        -- is_primary MUTLAKA false: child_guardians_tek_birincil_idx
        -- tek-birincil unique index'i — mevcut birincil KORUNUR; mevcut
        -- bağlar SİLİNMEZ (on conflict do nothing: eksik bağ EKLENİR, var
        -- olan bağ DEĞİŞTİRİLMEZ).
        insert into child_guardians (
          organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
          is_emergency_contact, is_legal_representative, receives_notifications
        ) values (
          v_org, v_mevcut_ids[v_idx], v_g_id, v_g->>'relation', false, true,
          false, coalesce((v_g->>'is_legal_representative')::boolean, false), true
        )
        on conflict (child_id, guardian_id) do nothing;
      end loop;

      v_write_touched_child_ids := v_write_touched_child_ids || v_mevcut_ids[v_idx];
      v_guncellenen := v_guncellenen + 1;
    end if;
  end loop;

  -- G88 K3 — aidat: plan başına GRUPLA, generate_invoices İÇ ÇAĞRI (özellik
  -- KAPALIYSA tamamen atlanır — hata DEĞİL, dry_run'da ÖNCEDEN bildirilmiş
  -- bir durum). `due_date` biçimi yukarıda ZATEN doğrulandı (v_aidat_vade).
  if not v_aidat_ozellik_kapali then
    for v_plan_group in
      select distinct pid from unnest(v_write_new_plan_ids) as pid where pid is not null
    loop
      select array_agg(v_write_new_child_ids[i] order by i) into v_group_child_ids
      from generate_subscripts(v_write_new_plan_ids, 1) as i
      where v_write_new_plan_ids[i] = v_plan_group;

      v_gen_result := public.generate_invoices(jsonb_build_object(
        'organization_id', v_org,
        'fee_plan_id', v_plan_group,
        'due_date', v_aidat_vade_text,
        'child_ids', to_jsonb(v_group_child_ids)));

      v_fatura_uretilen := v_fatura_uretilen + coalesce((v_gen_result->>'created')::int, 0);
    end loop;
  end if;

  -- G88 K4 — veliler: bu yazmada EKLENEN ve MEVCUT çocuğa BAĞLANAN tüm
  -- veliler (portal durumu create_parent_invitation'ın kurallarıyla AYNI
  -- sırayla — 20260808130000_merkez_rpc_uyelik.sql:1150-1155).
  select coalesce(jsonb_agg(jsonb_build_object(
      'guardian_id', g.id, 'ad', g.full_name, 'email', g.email,
      'portal', case
        when g.user_id is not null then 'bagli'
        when exists (
          select 1 from invitations i
          where i.organization_id = v_org and i.guardian_id = g.id
            and i.accepted_at is null and i.expires_at > now()
        ) then 'davet_var'
        when coalesce(g.email, '') = ''
          or g.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then 'eposta_yok'
        else 'davet_edilebilir'
      end
    ) order by g.full_name), '[]'::jsonb)
  into v_veliler
  from (select distinct cg.guardian_id from child_guardians cg
        where cg.child_id = any(v_write_touched_child_ids)) dg
  join guardians g on g.id = dg.guardian_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan, 'satir', v_n,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan,
                              'fatura_uretilen', v_fatura_uretilen, 'servis_atanan', v_servis_atanan, 'veliler', v_veliler);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6) — kaynak (20260923210000:922-925)
-- AYNEN korunur, yeniden yazılır (create or replace ACL'i zaten korur — bu
-- yalnız açık netlik).
revoke execute on function public.import_children(jsonb) from public;
revoke execute on function public.import_children(jsonb) from anon;
revoke execute on function public.import_children(jsonb) from authenticated;
grant  execute on function public.import_children(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 2 — public.get_distribution_roster(jsonb) / public.get_rollover_
-- roster(jsonb): K5 zincir kardeş hazırlığı — 'guardian_ids' uuid[] eklenir,
-- 'family_key' GERİYE UYUM için AYNEN kalır (türetilmiş — @shared/class-
-- distribution ve @shared/yil-devri Dalga C'de guardian_ids'i tercih eder).
-- ════════════════════════════════════════════════════════════════════════
-- Kaynaklar (BİREBİR kopya + tek ekleme — G88 yorumuyla işaretli):
--   supabase/migrations/20260917120000_g66_sube_dagitimi.sql:41-133.
--   supabase/migrations/20260917150000_g67_yil_devri.sql:179-266.

create or replace function public.get_distribution_roster(p jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_loc uuid;
  v_year text := nullif(trim(coalesce(p->>'academic_year', '')), '');
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_loc := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'class.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
  if v_year is null or v_year !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  -- Erişilemeyen kampüs: fail-closed `not exists` (Aşama 7 dersi — `not in
  -- (select` KULLANILMAZ).
  if v_loc is not null and not exists (
    select 1 from public.current_location_ids(v_org) x where x = v_loc
  ) then
    raise exception 'yetkisiz';
  end if;

  return jsonb_build_object(
    'cocuklar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'child_id', ch.id,
        'first_name', ch.first_name,
        'last_name', ch.last_name,
        'birth_date', ch.birth_date,
        'gender', ch.gender,
        'class_id', ch.class_id,
        'special_education', ch.special_education,
        'family_key', (
          -- PostgreSQL'de min(uuid) YOK (G64 dersi) → sıralı array'in ilki.
          select (array_agg(cg.guardian_id order by cg.guardian_id))[1]
          from child_guardians cg
          where cg.child_id = ch.id),
        -- G88 K5 — zincir kardeş: family_key'in dayandığı TÜM veli id'leri
        -- (sıralı) — family_key GERİYE UYUM için AYNEN kalır, türetilmiş.
        'guardian_ids', coalesce((
          select array_agg(cg2.guardian_id order by cg2.guardian_id)
          from child_guardians cg2
          where cg2.child_id = ch.id), array[]::uuid[])
      ) order by ch.last_name, ch.first_name)
      from children ch
      where ch.organization_id = v_org
        and ch.status = 'active'
        and ch.deleted_at is null
        and ch.location_id in (select public.current_location_ids(v_org))
        and (v_loc is null or ch.location_id = v_loc)
    ), '[]'::jsonb),
    'siniflar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id,
        'name', c.name,
        'capacity', c.capacity,
        'age_group', c.age_group,
        'academic_year', c.academic_year,
        'location_id', c.location_id,
        'shift', c.shift,
        'mevcut', (
          select count(*) from children c2
          where c2.class_id = c.id and c2.status = 'active' and c2.deleted_at is null)
      ) order by c.name)
      from classes c
      where c.organization_id = v_org
        and c.deleted_at is null
        and c.academic_year = v_year
        and c.location_id in (select public.current_location_ids(v_org))
        and (v_loc is null or c.location_id = v_loc)
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_distribution_roster(jsonb) from public;
revoke execute on function public.get_distribution_roster(jsonb) from anon;
revoke execute on function public.get_distribution_roster(jsonb) from authenticated;
grant  execute on function public.get_distribution_roster(jsonb) to authenticated;

create or replace function public.get_rollover_roster(p jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_cari_yil text;
  v_to_year text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  v_cari_yil := public.cari_egitim_yili(v_org);
  v_to_year := (split_part(v_cari_yil, '-', 1)::int + 1)::text
    || '-' || (split_part(v_cari_yil, '-', 1)::int + 2)::text;

  return jsonb_build_object(
    'cari_yil', v_cari_yil,
    'to_year', v_to_year,
    'cocuklar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'child_id', ch.id,
        'first_name', ch.first_name,
        'last_name', ch.last_name,
        'birth_date', ch.birth_date,
        'gender', ch.gender,
        'special_education', ch.special_education,
        'status', ch.status,
        'class_id', ch.class_id,
        'family_key', (
          -- PostgreSQL'de min(uuid) YOK (G64 dersi) → sıralı array'in ilki.
          select (array_agg(cg.guardian_id order by cg.guardian_id))[1]
          from child_guardians cg
          where cg.child_id = ch.id),
        -- G88 K5 — zincir kardeş: family_key'in dayandığı TÜM veli id'leri
        -- (sıralı) — family_key GERİYE UYUM için AYNEN kalır, türetilmiş.
        'guardian_ids', coalesce((
          select array_agg(cg2.guardian_id order by cg2.guardian_id)
          from child_guardians cg2
          where cg2.child_id = ch.id), array[]::uuid[])
      ) order by ch.last_name, ch.first_name)
      from children ch
      where ch.organization_id = v_org
        and ch.status in ('active', 'on_leave')
        and ch.deleted_at is null
        and ch.location_id in (select public.current_location_ids(v_org))
    ), '[]'::jsonb),
    'siniflar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id,
        'name', c.name,
        'capacity', c.capacity,
        'age_group', c.age_group,
        'academic_year', c.academic_year,
        'location_id', c.location_id,
        'shift', c.shift,
        'color', c.color,
        'ogretmen_sayisi', (
          select count(*) from class_teachers ct where ct.class_id = c.id),
        'cocuk_sayisi', (
          select count(*) from children c2
          where c2.class_id = c.id and c2.status in ('active', 'on_leave') and c2.deleted_at is null)
      ) order by c.name)
      from classes c
      where c.organization_id = v_org
        and c.deleted_at is null
        and c.academic_year = v_cari_yil
        and c.location_id in (select public.current_location_ids(v_org))
    ), '[]'::jsonb),
    'uygulanmis_devir_var', exists (
      select 1 from public.academic_year_rollovers
      where organization_id = v_org and from_year = v_cari_yil and status = 'applied'
    )
  );
end;
$$;

revoke execute on function public.get_rollover_roster(jsonb) from public;
revoke execute on function public.get_rollover_roster(jsonb) from anon;
revoke execute on function public.get_rollover_roster(jsonb) from authenticated;
grant  execute on function public.get_rollover_roster(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 3 — public.create_parent_invitations_bulk(uuid, uuid[]): K4 veli
-- toplu davet bağlantısı. YENİ fonksiyon.
-- ════════════════════════════════════════════════════════════════════════
-- Kapı sırası create_parent_invitation'ın (SON tanım 20260808130000_merkez_
-- rpc_uyelik.sql:1119-1174) kapılarıyla AYNI (org.admin yerine member.invite
-- — AYNI rol kümesi owner/admin, spec K4 açık tercihi); ≤ 200 id; her id
-- İÇİN create_parent_invitation'ın KURALLARI SATIR HATASI olarak döner
-- (İSTİSNA ATMAZ — toplu akışta bir satırın hatası diğerlerini DÜŞÜRMEZ).
-- Başarılı ≥ 1 ise TEK denetim satırı 'parent.invited_bulk' (entity
-- organization, diff {adet, hatali} — veri minimizasyonu, guardian_id/e-posta
-- diff'e GİRMEZ, service_route.saved emsali AYNEN).

create or replace function public.create_parent_invitations_bulk(p_org uuid, p_guardian_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_g guardians%rowtype;
  v_email text;
  v_token text;
  v_hata text;
  v_ok int := 0;
  v_hata_sayisi int := 0;
  v_satirlar jsonb := '[]'::jsonb;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;

  -- Abonelik kapısı: create_parent_invitation'daki AYNI VARLIK kontrolü.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if p_guardian_ids is null or cardinality(p_guardian_ids) = 0 or cardinality(p_guardian_ids) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  foreach v_id in array p_guardian_ids loop
    v_hata := null;
    v_email := null;
    v_token := null;

    select * into v_g from guardians
     where id = v_id and organization_id = p_org and deleted_at is null;

    if not found then
      v_hata := 'gecersiz_girdi';
    else
      v_email := lower(trim(coalesce(v_g.email, '')));
      if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        v_hata := 'gecersiz_girdi';
      elsif v_g.user_id is not null then
        v_hata := 'zaten_bagli';
      elsif exists (
        select 1 from invitations
        where organization_id = p_org and guardian_id = v_id
          and accepted_at is null and expires_at > now()
      ) then
        v_hata := 'davet_zaten_var';
      end if;
      if v_email = '' then v_email := null; end if;
    end if;

    if v_hata is not null then
      v_hata_sayisi := v_hata_sayisi + 1;
      v_satirlar := v_satirlar || jsonb_build_object(
        'guardian_id', v_id, 'email', v_email, 'token', null, 'hata', v_hata);
    else
      v_token := replace(gen_random_uuid()::text, '-', '');
      -- Kolon listesi create_parent_invitation'ın (20260808130000:1164)
      -- AYNEN kopyası.
      insert into invitations (organization_id, email, role, guardian_id, token, invited_by, expires_at)
      values (p_org, v_email, 'parent', v_id, v_token, auth.uid(), now() + interval '7 days');

      v_ok := v_ok + 1;
      v_satirlar := v_satirlar || jsonb_build_object(
        'guardian_id', v_id, 'email', v_email, 'token', v_token, 'hata', null);
    end if;
  end loop;

  if v_ok > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'parent.invited_bulk', 'organization', p_org,
            jsonb_build_object('adet', v_ok, 'hatali', v_hata_sayisi));
  end if;

  return v_satirlar;
end;
$$;

revoke execute on function public.create_parent_invitations_bulk(uuid, uuid[]) from public;
revoke execute on function public.create_parent_invitations_bulk(uuid, uuid[]) from anon;
revoke execute on function public.create_parent_invitations_bulk(uuid, uuid[]) from authenticated;
grant  execute on function public.create_parent_invitations_bulk(uuid, uuid[]) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 4 — public.admin_audit_actions(): 31 → 32 anahtar ('parent.
-- invited_bulk' SONA eklendi — Sonnet-B'nin PLATFORM_AUDIT_ACTIONS'ıyla
-- SIRALI eşitlik denetleniyor, önceki 31 anahtarın sırası/yazımı AYNEN).
-- Taban 20260923220000_g85_import_staff.sql:272-311'in BİREBİR kopyası.
-- `set search_path` YAZILMAZ, IMMUTABLE KORUNUR (91_g39 assert #8/#9
-- provolatile='i' + proconfig null ölçer).
--
-- GEREKÇE (bu anahtar neden platform izin listesine EKLENDİ): toplu veli
-- daveti okul-içi bir eylem değil, platform panelinin `/admin/audit`
-- süzgecinde de görünmesi istenen bir "toplu üretim" eylemi (staff_member.
-- imported emsali AYNEN — G85 gerekçesiyle aynı sınıf: tekil değil, toplu
-- işlem, operatörün görmesi istendi).
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'plan.created',
    'plan.activated',
    'plan.deactivated',
    'org.created',
    'plan.deleted',
    'trial_email.retried',
    'staff_member.imported',
    'parent.invited_bulk'
  ]::text[];
$$;

revoke all on function public.admin_audit_actions() from public, anon, authenticated;
grant execute on function public.admin_audit_actions() to authenticated;
