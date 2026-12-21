-- 20261006110000_g105_kapisiz_islevler.sql
-- G105 Koşu B — kapısız 11 işleve abonelik kapısı (spec §5.4; plan T5)
--
-- Sorun: Koşu A (20261006100000) var olan 84 kapılı işleve bitiş tarihi koşulunu ekledi.
-- Ürün verisi yazan 11 işlevde ise abonelik kapısı HİÇ yoktu: süresi dolmuş ya da iptal
-- edilmiş okulun kullanıcısı bu işlevleri arayüzü atlayarak çağırabiliyordu. Bu migration
-- 11 işleve kapı ekler. Kaynak: docs/superpowers/specs/2026-10-06-g105-abonelik-suresi-
-- sunucu-zorlamasi-design.md (§2.2, §5.4) ve docs/superpowers/plans/2026-10-06-g105-
-- abonelik-suresi-sunucu-zorlamasi.md (Koşu B, T5).
--
-- İşlevler (sıra bu dosyadakiyle aynı): apply_academic_year_rollover,
-- save_academic_year_rollover, save_organization_settings, save_contract_terms,
-- share_distribution, set_child_photo, update_guardian, link_guardian_child,
-- change_member_role, resend_staff_invitation, resend_parent_invitation.
-- Bu dosyaya girmeyenler: erişimi ya da veriyi azaltan dört işlem (set_member_status,
-- cancel_staff_invitation, unlink_guardian_child, soft_delete_child; K-G105-4) ve muaf
-- 31 işlev (spec §2.2) kapı almaz.
--
-- KURAL: her işlevde, İLK yetkisiz bloğunun (role_can → raise exception 'yetkisiz') hemen
-- ardına, aynı girintiyle, dört satırlık bir abonelik bloğu girer: 'Kapı 2: abonelik'
-- yorumu + abonelik_gecerli yardımcısı okul için false dönerse 'abonelik_yok' fırlatan
-- if / raise / end if. Okul ifadesi, işlevin kendi current_role çağrısına verdiği
-- ifadedir (v_org, p_org, v_mem.organization_id, v_inv.organization_id). yetkisiz
-- bloğundan ÖNCE çalışan girdi doğrulamaları (boş okul, uuid biçimi, üye / davet / çocuk
-- araması) YERİNDE kalır; kapı onların sırasını değiştirmez. set_child_photo (2 yetkisiz
-- dalı) ve change_member_role (3 dalı) bloğu YALNIZ İLK dalın ardına alır. Özellik
-- (ozellik_yok) kapısı eklenmez — bugün de yoktu. save_organization_settings'teki mevcut
-- 'Kapı 2: girdi' yorumu olduğu gibi kalır (kaynak numaralandırması korunur).
--
-- BİREBİR: her işlevin başlığı ve gövdesi, kaynak dosyadaki SON tanımın satır aralığından
-- (aşağıdaki GERİ ALMA listesi) olduğu gibi kopyalandı: gövde içi yorumlar, boş satırlar,
-- girinti ve $$ etiketi dahil. Kapı bloğu dışında yalnız iki sapma vardır; kapı bloğu ile
-- sapma (ii) geri alınınca her gövde katalogdaki güncel gövdeyle (prosrc) aynıdır:
--   (i) g20_lokasyon_yetki, muhasebe_davet ve merkez_rpc_uyelik kaynak dosyaları çalışma
--       kopyasında CRLF satır sonludur; bu dosya LF yazıldı — gövdelerde satır sonu dışında
--       fark yoktur.
--  (ii) set_child_photo'nun kampüs kapısı satırı `not in` alt sorgu biçiminden `not exists`
--       biçimine çevrildi (G57 kuralı ve migration-not-in-guard bekçisi: yeni migration'da
--       `not in` alt sorgu biçimi yasak). Davranış eşdeğerdir: children.location_id,
--       locations.id ve user_locations.location_id kolonları NOT NULL; çocuk yoksa v_org
--       NULL kalır ve yetkisiz kapısı daha önce düşer. soft_delete_child aynı biçimi taşır
--       ama bu işin kapsamı dışındadır (K-G105-4: açık kalan azaltıcı işlem).
--
-- ACL / search_path: bu dosya grant ya da revoke YAZMAZ. create or replace işlevin
-- sahibini, erişim haklarını (ACL) ve yorumunu korur; search_path = public her başlıkta
-- aynı yazılıdır. G40 üçlü revoke'u kaynak migration'larda uygulandı;
-- supabase/tests/database/95_g40_grant_paritesi.sql ölçer.
--
-- GERİ ALMA — sıra: Koşu C → bu dosya → Koşu A (20261006100000). Koşu A'nın geri alma
-- bloğu, gövdesinde abonelik yardımcısı çağrısı kalan işlev varsa hata verir; bu dosya o
-- işlevlerden ÖNCE geri alınmalıdır. Veri değişikliği yoktur. Her işlevin önceki tanımı
-- kaynak dosyadaki satır aralığından yeniden çalıştırılır; eski gövde buraya KOPYALANMAZ:
--   apply_academic_year_rollover(p jsonb) — 20260917150000_g67_yil_devri.sql:506-869
--   save_academic_year_rollover(p jsonb) — 20260917150000_g67_yil_devri.sql:273-494
--   save_organization_settings(p_org uuid, p jsonb) — 20260917140000_g67_organization_settings.sql:85-130
--   save_contract_terms(p jsonb) — 20260912100000_g46_contract_terms.sql:58-119
--   share_distribution(p_org uuid, p_id uuid, p_paylas boolean) — 20260924140000_g88_taslak_paylasim_devir_borc.sql:45-77
--   set_child_photo(p_child_id uuid, p_photo_url text) — 20260812140000_g20_lokasyon_yetki.sql:1219-1255
--   update_guardian(p jsonb) — 20260918100000_g68_veliler_rpc.sql:52-166
--   link_guardian_child(p jsonb) — 20260918100000_g68_veliler_rpc.sql:180-302
--   change_member_role(p_member_id uuid, p_new_role text) — 20260808180000_muhasebe_davet.sql:117-172
--   resend_staff_invitation(p_invitation_id uuid) — 20260808130000_merkez_rpc_uyelik.sql:166-200
--   resend_parent_invitation(p_org uuid, p_guardian_id uuid) — 20260923190000_g83_veli_davet_yenile.sql:28-72
-- Kaynağı `create function` ile başlayan üç tanım (save_organization_settings,
-- save_contract_terms, resend_parent_invitation) yeniden çalıştırılırken
-- `create or replace function` yazılır (işlev artık var). ACL ve search_path değişmez.

-- 1/11 apply_academic_year_rollover — kaynak: 20260917150000_g67_yil_devri.sql:506-869
create or replace function public.apply_academic_year_rollover(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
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
        insert into class_teachers (organization_id, class_id, user_id, is_lead)
        select v_org, v_new_class_id, ct.user_id, ct.is_lead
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
$$;

-- 2/11 save_academic_year_rollover — kaynak: 20260917150000_g67_yil_devri.sql:273-494
create or replace function public.save_academic_year_rollover(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_criteria jsonb := p->'criteria';
  v_result jsonb := p->'result';
  v_hash text := coalesce(p->>'result_hash', '');
  v_seed text;
  v_plan jsonb;
  v_kararlar jsonb;
  v_entry jsonb;
  v_kentry jsonb;
  v_keys text[];
  v_child_ids text[];
  v_from_year text;
  v_to_year text;
  v_row_org uuid;
  v_row_status text;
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
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
  end if;

  -- ── criteria şekli (fail-closed coalesce(jsonb_typeof(...), '') <> ...,
  --    G66 save_distribution İLE AYNI kalıp) ───────────────────────────
  if coalesce(jsonb_typeof(v_criteria), '') <> 'object'
     or coalesce(jsonb_typeof(v_criteria->'plan'), '') <> 'array'
     or coalesce(jsonb_typeof(v_criteria->'kurallar'), '') <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if coalesce(jsonb_typeof(v_criteria->'referans_tarihi'), '') <> 'string'
     or (v_criteria->>'referans_tarihi') !~ '^\d{4}-\d{2}-\d{2}$'
  then
    raise exception 'gecersiz_girdi';
  end if;
  v_seed := v_criteria->>'seed';
  if coalesce(jsonb_typeof(v_criteria->'seed'), '') <> 'string' or v_seed !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_plan := v_criteria->'plan';

  -- key benzersizliği (plan boşsa v_keys NULL — array_agg boş kümede NULL
  -- döner, aşağıdaki karşılaştırma bu yüzden NULL koruması ile sarılı).
  select array_agg(elem->>'key') into v_keys from jsonb_array_elements(v_plan) elem;
  if v_keys is not null
     and (select count(distinct k) from unnest(v_keys) k) <> array_length(v_keys, 1)
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- plan satır şekli — key/name/capacity/age_group/location_id/shift/color/
  -- source_class_id (görev kartı §3.2 listesi BİREBİR).
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    if coalesce(jsonb_typeof(v_entry->'key'), '') <> 'string'
       or btrim(coalesce(v_entry->>'key', '')) = ''
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'name'), '') <> 'string'
       or char_length(btrim(coalesce(v_entry->>'name', ''))) < 1
       or char_length(btrim(coalesce(v_entry->>'name', ''))) > 60
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'capacity'), 'null') not in ('null', 'number') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'capacity') = 'number'
       and ((v_entry->>'capacity')::numeric <> floor((v_entry->>'capacity')::numeric)
            or (v_entry->>'capacity')::numeric < 0 or (v_entry->>'capacity')::numeric > 200)
    then
      raise exception 'gecersiz_girdi';
    end if;
    -- age_group: null ya da YAŞ GRUBU DESENİNE uyan metin (serbest metin —
    -- ör. 'karışık' — burada REDDEDİLİR; apply_distribution'daki classes.
    -- age_group kısıt-yok okuması İLE KARIŞTIRILMAZ, bu ayrı bir alan).
    if coalesce(jsonb_typeof(v_entry->'age_group'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'age_group') = 'string'
       and (v_entry->>'age_group') !~ E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$'
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'location_id'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'location_id') = 'string' then
      begin
        perform (v_entry->>'location_id')::uuid;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
    if coalesce(jsonb_typeof(v_entry->'shift'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'shift') = 'string' and (v_entry->>'shift') not in ('sabah', 'ogle') then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'color'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'source_class_id'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'source_class_id') = 'string' then
      begin
        perform (v_entry->>'source_class_id')::uuid;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  -- ── result şekli ─────────────────────────────────────────────────────
  if coalesce(jsonb_typeof(v_result), '') <> 'object'
     or coalesce(jsonb_typeof(v_result->'kararlar'), '') <> 'array'
     or coalesce(jsonb_typeof(v_result->'ozet'), '') <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_kararlar := v_result->'kararlar';

  -- Mükerrer child_id kontrolü — AYRI değişken `v_child_ids` (G67-B A1
  -- düzeltmesi). `v_keys` plan key benzersizliği İÇİN doldurulmuş bir
  -- değişkendir (üstte); burada ÜZERİNE yazmak yanlıştır — aşağıdaki
  -- `class_key` doğrulaması (terfi kararlarının class_key'i planda var mı)
  -- `v_plan`ı DOĞRUDAN sorgular, `v_keys`i okumaz, bu yüzden eski kodun
  -- "v_keys şimdi child_id için yeniden kullanılır" davranışı bugüne kadar
  -- gözle görülür bir hataya YOL AÇMADI — ama aynı değişkeni iki farklı
  -- anlamla (plan key listesi / child_id listesi) taşımak kırılgandır; ayrı
  -- isim bu belirsizliği kalıcı olarak kaldırır.
  select array_agg(k->>'child_id') into v_child_ids from jsonb_array_elements(v_kararlar) k;
  if v_child_ids is not null
     and (select count(distinct c) from unnest(v_child_ids) c) <> array_length(v_child_ids, 1)
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- class_key doğrulaması `v_plan`ı doğrudan sorgular (aşağıda) — `v_keys`
  -- burada OKUNMAZ, yalnız plan key benzersizliği için (üstte) kullanıldı.
  for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
    if coalesce(jsonb_typeof(v_kentry->'child_id'), '') <> 'string' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      perform (v_kentry->>'child_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if coalesce(v_kentry->>'karar', '') not in ('terfi', 'sinifsiz', 'mezun', 'ayrildi') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_kentry->>'karar' = 'terfi' then
      if coalesce(jsonb_typeof(v_kentry->'class_key'), '') <> 'string'
         or not exists (
           select 1 from jsonb_array_elements(v_plan) pe
           where pe->>'key' = v_kentry->>'class_key'
         )
      then
        raise exception 'gecersiz_girdi';
      end if;
    end if;
  end loop;

  v_from_year := public.cari_egitim_yili(v_org);
  v_to_year := (split_part(v_from_year, '-', 1)::int + 1)::text
    || '-' || (split_part(v_from_year, '-', 1)::int + 2)::text;

  if v_id is not null then
    select organization_id, status into v_row_org, v_row_status
    from public.academic_year_rollovers where id = v_id;

    if v_row_org is null or v_row_org <> v_org then
      raise exception 'gecersiz_girdi';
    end if;
    if v_row_status = 'applied' then
      raise exception 'gecersiz_durum';
    end if;

    update public.academic_year_rollovers set
      from_year = v_from_year,
      to_year = v_to_year,
      criteria = v_criteria,
      result = v_result,
      result_hash = v_hash,
      seed = v_seed
    where id = v_id;
  else
    insert into public.academic_year_rollovers (
      organization_id, from_year, to_year, status, criteria, result, result_hash, seed, created_by
    ) values (
      v_org, v_from_year, v_to_year, 'draft', v_criteria, v_result, v_hash, v_seed, auth.uid()
    )
    returning id into v_id;
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

-- 3/11 save_organization_settings — kaynak: 20260917140000_g67_organization_settings.sql:85-130
create or replace function public.save_organization_settings(p_org uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_eski text;
  v_yeni text;
begin
  -- Kapı 1: yetkisiz.
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(p_org) then
    raise exception 'abonelik_yok';
  end if;

  -- Kapı 2: girdi — desen + ardışıklık (prereg_settings/save_application'ın
  -- period kapısıyla AYNI biçim, save_prereg_settings:100-106 BİREBİR).
  v_yeni := nullif(trim(coalesce(p->>'current_academic_year', '')), '');
  if v_yeni is null or v_yeni !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_yeni from 6 for 4))::int <> (substring(v_yeni from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  select current_academic_year into v_eski
  from organization_settings
  where organization_id = p_org
  for update;

  insert into organization_settings (organization_id, current_academic_year, updated_by)
  values (p_org, v_yeni, auth.uid())
  on conflict (organization_id) do update set
    current_academic_year = excluded.current_academic_year,
    updated_by = excluded.updated_by,
    updated_at = now();

  -- Audit diff PII TAŞIMAZ — yalnız eski/yeni yıl.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'org.settings_updated', 'organization', p_org,
          jsonb_build_object('current_academic_year_eski', v_eski, 'current_academic_year_yeni', v_yeni));

  return jsonb_build_object('current_academic_year', v_yeni);
end;
$$;

-- 4/11 save_contract_terms — kaynak: 20260912100000_g46_contract_terms.sql:58-119
create or replace function public.save_contract_terms(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_surum_raw jsonb := p->'surum';
  v_icerik_raw jsonb := p->'icerik';
  v_surum text;
  v_icerik text;
  v_id uuid;
begin
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
  end if;

  if v_surum_raw is null or jsonb_typeof(v_surum_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_surum := btrim(p->>'surum');
  if v_surum = '' or char_length(v_surum) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := btrim(p->>'icerik');
  if v_icerik = '' or char_length(v_icerik) > 20000 then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from contract_terms where organization_id = v_org and surum = v_surum) then
    raise exception 'surum_mevcut';
  end if;

  begin
    insert into contract_terms (organization_id, surum, icerik, created_by)
    values (v_org, v_surum, v_icerik, auth.uid())
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'surum_mevcut';
  end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'contract_terms.published', 'contract_terms', v_id,
          jsonb_build_object('surum', v_surum, 'icerik_uzunluk', char_length(v_icerik)));

  return v_id;
end;
$$;

-- 5/11 share_distribution — kaynak: 20260924140000_g88_taslak_paylasim_devir_borc.sql:45-77
create or replace function public.share_distribution(p_org uuid, p_id uuid, p_paylas boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_shared timestamptz;
begin
  if p_org is null or p_id is null or p_paylas is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(p_org) then
    raise exception 'abonelik_yok';
  end if;

  select status into v_status from public.distributions
  where id = p_id and organization_id = p_org;

  if not found or v_status <> 'draft' then
    raise exception 'gecersiz_girdi';
  end if;

  update public.distributions
  set shared_at = case when p_paylas then now() else null end,
      updated_at = now()
  where id = p_id and organization_id = p_org
  returning shared_at into v_shared;

  return jsonb_build_object('id', p_id, 'shared_at', v_shared);
end;
$$;

-- 6/11 set_child_photo — kaynak: 20260812140000_g20_lokasyon_yetki.sql:1219-1255
create or replace function public.set_child_photo(p_child_id uuid, p_photo_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_consent boolean;
  v_location_id uuid;
begin
  select organization_id, photo_consent, location_id into v_org, v_consent, v_location_id
  from children where id = p_child_id;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
  end if;

  if p_photo_url is not null and not coalesce(v_consent, false) then
    raise exception 'kvkk_onayi_yok';
  end if;

  -- G20 Faz 3b (U-B) — lokasyon kapısı: `select ... into v_org` çocuk yoksa
  -- v_org da NULL kalır ve `role_can(current_role(null),...)` zaten yukarıda
  -- 'yetkisiz' ile düşer — buraya yalnız GERÇEKTEN var olan bir çocuk için
  -- ulaşılır.
  if not exists (select 1 from public.current_location_ids(v_org) x where x = v_location_id) then
    raise exception 'yetkisiz';
  end if;

  update children set photo_url = p_photo_url where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.photo_updated', 'child', p_child_id,
          jsonb_build_object('photo_url', p_photo_url));
end;
$$;

-- 7/11 update_guardian — kaynak: 20260918100000_g68_veliler_rpc.sql:52-166
create or replace function public.update_guardian(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_gid uuid;
  v_full_name text;
  v_phone text;
  v_phone_norm text;
  v_email text;
  v_address text;
  v_old_full_name text;
  v_old_phone text;
  v_old_email text;
  v_old_address text;
  v_alanlar text[] := array[]::text[];
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_gid := nullif(p->>'guardian_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_gid is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
  end if;

  select full_name, phone, email, address
    into v_old_full_name, v_old_phone, v_old_email, v_old_address
  from guardians
  where id = v_gid and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- ── Doğrulama (spec §2 / plan RPC sözleşmesi BİREBİR) ────────────────
  v_full_name := trim(coalesce(p->>'full_name', ''));
  if char_length(v_full_name) < 2 or char_length(v_full_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_phone := trim(coalesce(p->>'phone', ''));
  if v_phone = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_phone_norm := regexp_replace(v_phone, '\D', '', 'g');
  if char_length(v_phone_norm) < 10 or char_length(v_phone_norm) > 15 then
    raise exception 'gecersiz_girdi';
  end if;

  v_email := nullif(trim(coalesce(p->>'email', '')), '');
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_address := nullif(trim(coalesce(p->>'address', '')), '');
  if v_address is not null and char_length(v_address) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Telefon tekilliği: aynı org'da BAŞKA (id <> v_gid) silinmemiş velide
  -- aynı normalize telefon varsa reddedilir. `id <> v_gid` sayesinde AYNI
  -- velinin kendi telefonu (biçimi değişse bile) bu kontrole ÇARPMAZ.
  if exists (
    select 1 from guardians g2
    where g2.organization_id = v_org
      and g2.id <> v_gid
      and g2.deleted_at is null
      and regexp_replace(g2.phone, '\D', '', 'g') = v_phone_norm
  ) then
    raise exception 'telefon_kullanimda';
  end if;

  -- Değişen alan adlarını topla (SIRA: full_name, phone, email, address —
  -- spec §2 A→B SÖZLEŞME 3). Değer/ad diff'e YAZILMAZ, yalnız alan adı.
  if v_old_full_name is distinct from v_full_name then
    v_alanlar := array_append(v_alanlar, 'full_name');
  end if;
  if v_old_phone is distinct from v_phone then
    v_alanlar := array_append(v_alanlar, 'phone');
  end if;
  if v_old_email is distinct from v_email then
    v_alanlar := array_append(v_alanlar, 'email');
  end if;
  if v_old_address is distinct from v_address then
    v_alanlar := array_append(v_alanlar, 'address');
  end if;

  update guardians set
    full_name = v_full_name,
    phone = v_phone,
    email = v_email,
    address = v_address,
    updated_at = now()
  where id = v_gid;

  if array_length(v_alanlar, 1) > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'guardian.updated', 'guardian', v_gid,
      jsonb_build_object('alanlar', to_jsonb(v_alanlar)));
  end if;

  return jsonb_build_object('guardian_id', v_gid);
end;
$$;

-- 8/11 link_guardian_child — kaynak: 20260918100000_g68_veliler_rpc.sql:180-302
create or replace function public.link_guardian_child(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_gid uuid;
  v_cid uuid;
  v_relation text;
  v_is_primary boolean;
  v_can_pickup boolean;
  v_is_emergency boolean;
  v_is_legal boolean;
  v_receives_notifications boolean;
  v_cgid uuid;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_gid := nullif(p->>'guardian_id', '')::uuid;
    v_cid := nullif(p->>'child_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_gid is null or v_cid is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_org) then
    raise exception 'abonelik_yok';
  end if;

  if not exists (
    select 1 from guardians where id = v_gid and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'bulunamadi';
  end if;
  if not exists (
    select 1 from children where id = v_cid and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'bulunamadi';
  end if;

  v_relation := trim(coalesce(p->>'relation', ''));
  if char_length(v_relation) < 1 or char_length(v_relation) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Bayraklar: anahtar yoksa varsayılan; anahtar VARSA jsonb tipi boolean
  -- DEĞİLSE fail-closed reddedilir (G67 şekil denetimi kalıbı — spec §2).
  if p ? 'is_primary' then
    if jsonb_typeof(p->'is_primary') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_primary := (p->>'is_primary')::boolean;
  else
    v_is_primary := false;
  end if;

  if p ? 'can_pickup' then
    if jsonb_typeof(p->'can_pickup') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_can_pickup := (p->>'can_pickup')::boolean;
  else
    v_can_pickup := true;
  end if;

  if p ? 'is_emergency_contact' then
    if jsonb_typeof(p->'is_emergency_contact') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_emergency := (p->>'is_emergency_contact')::boolean;
  else
    v_is_emergency := false;
  end if;

  if p ? 'is_legal_representative' then
    if jsonb_typeof(p->'is_legal_representative') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_is_legal := (p->>'is_legal_representative')::boolean;
  else
    v_is_legal := false;
  end if;

  if p ? 'receives_notifications' then
    if jsonb_typeof(p->'receives_notifications') <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_receives_notifications := (p->>'receives_notifications')::boolean;
  else
    v_receives_notifications := true;
  end if;

  if exists (
    select 1 from child_guardians where child_id = v_cid and guardian_id = v_gid
  ) then
    raise exception 'zaten_bagli';
  end if;

  -- `check_guardian_invariants_trg` deferred (dosya başı yorumu) — bu INSERT
  -- trigger'ı tetikler ama denetim COMMIT anında yapılır; ihlal (ör. çocuğun
  -- İLK velisi bayraksız bağlanıyorsa) `gecersiz_durum` olarak AYNEN dışarı
  -- çıkar, burada YAKALANMAZ/ÇEVRİLMEZ.
  insert into child_guardians (
    organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
    is_emergency_contact, is_legal_representative, receives_notifications
  ) values (
    v_org, v_cid, v_gid, v_relation, v_is_primary, v_can_pickup,
    v_is_emergency, v_is_legal, v_receives_notifications
  )
  returning id into v_cgid;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'guardian.linked', 'guardian', v_gid,
    jsonb_build_object('child_id', v_cid, 'relation', v_relation));

  return jsonb_build_object('child_guardian_id', v_cgid);
end;
$$;

-- 9/11 change_member_role — kaynak: 20260808180000_muhasebe_davet.sql:117-172
create or replace function public.change_member_role(p_member_id uuid, p_new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mem organization_members%rowtype;
  v_owner_count int;
begin
  select * into v_mem from organization_members where id = p_member_id;
  if not found then
    raise exception 'uye_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_mem.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_mem.organization_id) then
    raise exception 'abonelik_yok';
  end if;

  if p_new_role not in ('owner','admin','teacher','accounting') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'parent' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_mem.role = 'owner' and public.current_role(v_mem.organization_id) = 'admin' then
    raise exception 'yetkisiz';
  end if;

  if p_new_role = 'owner' and public.current_role(v_mem.organization_id) <> 'owner' then
    raise exception 'yetkisiz';
  end if;

  -- bkz. yukarıdaki NOT: son_owner, kendi_rolu'ndan ÖNCE değerlendirilir.
  if v_mem.role = 'owner' and v_mem.status = 'active' and p_new_role <> 'owner' then
    select count(*) into v_owner_count
    from organization_members
    where organization_id = v_mem.organization_id and role = 'owner' and status = 'active';
    if v_owner_count = 1 then
      raise exception 'son_owner';
    end if;
  end if;

  if v_mem.user_id = auth.uid() then
    raise exception 'kendi_rolu';
  end if;

  update organization_members set role = p_new_role where id = p_member_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_mem.organization_id, auth.uid(), 'member.role_changed', 'member', p_member_id,
          jsonb_build_object('old', v_mem.role, 'new', p_new_role));
end;
$$;

-- 10/11 resend_staff_invitation — kaynak: 20260808130000_merkez_rpc_uyelik.sql:166-200
create or replace function public.resend_staff_invitation(p_invitation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_token text;
begin
  select * into v_inv from invitations where id = p_invitation_id;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_inv.organization_id), ''), 'member.invite') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(v_inv.organization_id) then
    raise exception 'abonelik_yok';
  end if;

  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  update invitations
  set token = v_token, expires_at = now() + interval '7 days'
  where id = p_invitation_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_inv.organization_id, auth.uid(), 'invitation.resent', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email));

  return jsonb_build_object('token', v_token);
end;
$$;

-- 11/11 resend_parent_invitation — kaynak: 20260923190000_g83_veli_davet_yenile.sql:28-72
create or replace function public.resend_parent_invitation(p_org uuid, p_guardian_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_g guardians%rowtype;
  v_inv invitations%rowtype;
  v_token text;
begin
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;
  -- Kapı 2: abonelik (G105)
  if not public.abonelik_gecerli(p_org) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_g from guardians
   where id = p_guardian_id and organization_id = p_org and deleted_at is null;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_g.user_id is not null then
    raise exception 'zaten_bagli';
  end if;

  select * into v_inv from invitations
   where organization_id = p_org and guardian_id = p_guardian_id and accepted_at is null
   order by created_at desc
   limit 1;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  update invitations
     set token = v_token, expires_at = now() + interval '7 days'
   where id = v_inv.id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'invitation.resent', 'invitation', v_inv.id,
          jsonb_build_object('email', v_inv.email, 'guardian_id', p_guardian_id));

  return jsonb_build_object('invitation_id', v_inv.id, 'token', v_token, 'email', v_inv.email);
end;
$$;
