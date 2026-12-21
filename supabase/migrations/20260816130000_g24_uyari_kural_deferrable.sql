-- G24 Faz 4 (Görev 4) — Ö-2 düzeltmesi: attendance_alert_rules'ın mükerrer-
-- kural kısıtı hemen (immediate) denetlenen bir expression UNIQUE INDEX'ten
-- DEFERRABLE bir UNIQUE CONSTRAINT'e taşınır + save_alert_rules RPC'si, o
-- kısıtı yalnız KENDİ işlemi (transaction) içinde erteleyecek biçimde
-- yeniden tanımlanır. Kaynak: G24 Görev 4 görev kartı (Opus) §3 A Bölümü +
-- Oturum 2 Opus inceleme devri Ö-2. İskelet: 20260816100000_g24_uyari_sema.
-- sql:1-62 (başlık/GERİ ALMA biçimi), 20260814120000_g22_vasi_kurallar.sql
-- (repo'nun İLK deferred kısıtı — emsal), 20260814100000_g22_vasi_sema.sql:
-- 131-144 (ön-uçuş assert biçimi).
--
-- SORUN: `attendance_alert_rules_tekil_idx` (20260816100000:160-164)
-- (organization_id, coalesce(location_id, sıfır-uuid), bildirim_tipi,
-- esik_gun_sayisi, sayim_tipi) üzerinde HEMEN denetlenen bir unique
-- index'tir. `save_alert_rules` kuralları SATIR SATIR günceller; kullanıcı
-- iki kuralın eşiklerini TAKAS ederse (ör. sms/5 <-> sms/10) ilk `update`
-- anında geçici bir çakışma doğar ve işlem ham `23505` ile patlar — hâlbuki
-- işlem SONUNDAKİ durum geçerlidir. Bu sıra-bağımlı davranış kullanıcıya
-- "aynı kural zaten var" gibi görünen, aslında var olmayan bir hata üretir.
--
-- ÇÖZÜM (3 parça, kart §3.A.2):
--   1) `location_key` generated stored kolonu — kısıt bir EXPRESSION üzerine
--      kurulamaz, UNIQUE CONSTRAINT yalnız GERÇEK kolonlar üzerinde
--      tanımlanabilir (`sablon_tip`, 20260816120000:127-130, ile birlikte
--      tabloda artık iki generated kolon var).
--   2) index -> `deferrable initially immediate` unique constraint. INITIALLY
--      IMMEDIATE ZORUNLU: kısıt varsayılan olarak her ifadenin (statement)
--      sonunda denetlenir — düz bir `insert` mükerrer kural için hâlâ
--      `23505` verir (`62_uyari_sema.sql:403-408` negatifi KORUNUR). Yalnız
--      `save_alert_rules` işlemi içinde açıkça ERTELENİR.
--   3) `save_alert_rules` gövdesi ÜÇ kapı (rol/abonelik/girdi doğrulama)
--      geçildikten SONRA, ilk `insert`/`update` ifadesinden ÖNCE
--      `set constraints … deferred` çalıştıracak biçimde yeniden tanımlanır.
--
-- ⚠ KALICI UYARI: DEFERRABLE bir unique kısıt `ON CONFLICT` hedefi olarak
-- KULLANILAMAZ. Bu tabloda `on conflict` kullanan yol YOKTUR
-- (`create_default_alert_config` 20260816100000:395-411 ve backfill:
-- 445-464 `where not exists` guard'ı kullanır) — gelecekte biri `on conflict`
-- yazmak isterse bu kısıt yüzünden yazamayacağını bilmelidir.
--
-- `save_alert_rules`'ın payload-içi mükerrer kontrolü (v_seen_keys, 1. TUR)
-- KALDIRILMADI — o kapı ham `23505` yerine kapalı sözlük literali
-- (`gecersiz_girdi`) üretir. AMA bu kapı yalnız PAYLOAD-İÇİ çakışmayı görür
-- (aynı çağrıdaki iki satır aynı dörtlüyü taşırsa). DB kısıtı bunun DIŞINDA
-- kalan PAYLOAD-DIŞI çakışmaların (aşağıdaki Ö3-1) TEK sigortasıdır.
--
-- ⚠ Ö3-1 (Oturum 3 Opus inceleme devri) — "1. TUR zaten yakalıyor" iddiası
-- EKSİKTİ: "Kaldır" (payload'dan çıkarılan bir kural SİLİNMEZ, `SİLME YOK`
-- adımıyla `aktif=false`'a çekilir — dosya sonu RPC gövdesi) + AYNI çağrıda
-- aynı dörtlüyle YENİ bir kural eklenmesi payload-İÇİ bir çakışma DEĞİLDİR
-- (v_seen_keys yalnız TEK bir satır görür) — kaldırılan satır pasifleşse
-- BİLE tekil anahtarını (organization_id, location_key, bildirim_tipi,
-- esik_gun_sayisi, sayim_tipi) KORUR (`aktif` kolonu kısıtın PARÇASI
-- DEĞİLDİR). Erteleme (deferred) yüzünden bu COMMIT'e kadar sessiz kalır ve
-- ham `23505` doğrudan istemciye sızar. ÇÖZÜM: Adım 3'ün SONUNDA (pasif-
-- leştirme update'inden HEMEN SONRA), kısıt fonksiyon İÇİNDE elle immediate'e
-- alınıp `unique_violation` yakalanır — COMMIT'e kadar BEKLENMEZ. pgTAP
-- negatifi: 64_uyari_rpc.sql Bölüm D3 ("kaldır + aynı dörtlüyle yeniden
-- ekle" → `gecersiz_girdi`, ham 23505 DEĞİL).
--
-- GERİ ALMA (ters sırada):
--   save_alert_rules: önceki tanım (`set constraints … deferred` satırı YOK) şu
--     dosya:satırdadır — oradan `create or replace function` ile geri yükle:
--     save_alert_rules   20260816120000_g24_uyari_rpc.sql:266-514
--   alter table public.attendance_alert_rules drop constraint attendance_alert_rules_tekil_key;
--   create unique index attendance_alert_rules_tekil_idx on attendance_alert_rules (
--     organization_id, coalesce(location_id,'00000000-0000-0000-0000-000000000000'::uuid),
--     bildirim_tipi, esik_gun_sayisi, sayim_tipi);
--   alter table public.attendance_alert_rules drop column location_key;

-- ════════════════════════════════════════════════════════════════════
-- Adım 1 — location_key generated stored kolonu. `coalesce` + sabit ->
--    immutable ✓ (aynı gerekçe `sablon_tip`'in ürettiği ifadeyle, 20260816
--    120000:120-125).
-- ════════════════════════════════════════════════════════════════════

alter table attendance_alert_rules
  add column location_key uuid generated always as (
    coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) stored;

-- ════════════════════════════════════════════════════════════════════
-- Adım 2 — index'i deferrable kısıta çevir. Ön-uçuş assert'i YAPISAL
--    OLARAK gereksizdir (eski index zaten aynı beşliyi engelliyordu) ama
--    "sessiz varsayım YOK" ilkesi gereği yine de yazılır (20260814100000:
--    131-144 AYNEN).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from (
    select organization_id, location_key, bildirim_tipi, esik_gun_sayisi, sayim_tipi
    from attendance_alert_rules
    group by organization_id, location_key, bildirim_tipi, esik_gun_sayisi, sayim_tipi
    having count(*) > 1
  ) t;

  if v_bozuk > 0 then
    raise exception 'G24 on-ucusu (O-2): % adet mukerrer (organization_id, location_key, bildirim_tipi, esik_gun_sayisi, sayim_tipi) besli kombinasyonu var - eski index zaten sifir bulmaliydi', v_bozuk;
  end if;
end $$;

drop index attendance_alert_rules_tekil_idx;

alter table attendance_alert_rules
  add constraint attendance_alert_rules_tekil_key
  unique (organization_id, location_key, bildirim_tipi, esik_gun_sayisi, sayim_tipi)
  deferrable initially immediate;

-- ════════════════════════════════════════════════════════════════════
-- Adım 3 — save_alert_rules yeniden tanımı. Gövde 20260816120000_g24_
--    uyari_rpc.sql:266-514'ten SATIR SATIR AYNI kopyalanır; İKİ fark eklenir
--    (Ö3-1, Oturum 3 Opus inceleme devri — ilk sürümde TEK fark vardı, bu dal
--    yerel olduğundan yeni bulgu YENİ bir migration AÇMADAN burada işlenir):
--      a) KAPI 4'ten (rules dizi kapısı) sonra, 1. TUR (doğrulama)
--         TAMAMLANDIKTAN sonra, 2. TUR'un (uygulama) ilk `insert`/`update`'
--         inden ÖNCE: `set constraints public.attendance_alert_rules_tekil_
--         key deferred;` — takas (swap) senaryosunun ara-adım çakışmasını
--         ERTELER (Ö-2, Görev 4).
--      b) 2. TUR'un SONUNDA, "SİLME YOK" pasifleştirme update'inden HEMEN
--         SONRA: kısıt elle `immediate`'e alınıp `unique_violation`
--         yakalanır, `gecersiz_girdi`ye çevrilir — pasifleşen (aktif=false)
--         AMA anahtarını KORUYAN bir satırla payload'daki YENİ bir satırın
--         çakışmasını fonksiyon İÇİNDE yakalar, COMMIT'e (PostgREST'in kendi
--         yeniden-denetimine) BIRAKMAZ (Ö3-1, dosya başı notu).
--    Erteleme yalnız GEÇERLİ işlem (transaction) için geçerlidir; PostgREST
--    her RPC çağrısını kendi işleminde koşturur — (b) fonksiyon dönmeden
--    ÖNCE zaten immediate'e çektiğinden, commit anındaki OTOMATİK yeniden-
--    denetim artık yalnız TEORİK bir son-sigortadır (b bunu fiilen ÖNE
--    ÇEKER). İmza değişmediği için `drop function` GEREKMEZ; fonksiyonun
--    ardından 20260816120000'deki revoke/grant satırları BİREBİR tekrar
--    yazılır (duruşu belgeler).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_alert_rules(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_rules jsonb := p->'rules';
  v_count int;
  v_rule jsonb;
  v_id_text text;
  v_id uuid;
  v_esik_raw jsonb;
  v_esik int;
  v_sayim_tipi text;
  v_bildirim_tipi text;
  v_location_id_text text;
  v_location_id uuid;
  v_sablon_id_text text;
  v_sablon_id uuid;
  v_sablon_tip text;
  v_aktif_raw jsonb;
  v_aktif boolean;
  v_seen_keys text[] := '{}';
  v_key text;
  v_seen_rule_ids uuid[] := '{}'; -- K-3 (Oturum 2 Opus): 1. TUR mukerrer-id kontrolu.
  v_seen_ids uuid[] := '{}';
  v_eklenen int := 0;
  v_guncellenen int := 0;
  v_pasiflesen int := 0;
  v_row_count int;
begin
  -- KAPI 1: biçim.
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  -- KAPI 2: rol (`org.settings` — ayar ekranı).
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: rules dizi kapısı. Üst sınır 50 (kaba-kuvvet koruması).
  if v_rules is null or jsonb_typeof(v_rules) <> 'array' then
    raise exception 'gecersiz_girdi';
  end if;
  v_count := jsonb_array_length(v_rules);
  if v_count > 50 then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── 1. TUR: alan-alan fail-closed doğrulama (TÜM dizi, hiçbir yazma YOK). ──
  for v_rule in select * from jsonb_array_elements(v_rules) loop
    -- id (opsiyonel — key yoksa/JSON null ise YENİ kural).
    if (v_rule ? 'id') and jsonb_typeof(v_rule->'id') <> 'null' then
      v_id_text := v_rule->>'id';
      if v_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'gecersiz_girdi';
      end if;
      v_id := v_id_text::uuid;
      -- Çapraz-kiracı sızdırma yok: başka org'un id'si -> gecersiz_girdi.
      if not exists (select 1 from attendance_alert_rules where id = v_id and organization_id = v_org) then
        raise exception 'gecersiz_girdi';
      end if;
      -- K-3 (Oturum 2 Opus): payload icinde AYNI id iki kez GECEMEZ — 2. TUR
      -- "son yazan kazanir" ile SESSIZCE bir kaydi yok sayardi (istemcinin
      -- gonderdigi iki farkli alan seti CELISTIGINDE hangisinin uygulandigi
      -- BELIRSIZDI). 1. TUR'da (hicbir yazma olmadan) erkenden reddedilir.
      if v_id = any(v_seen_rule_ids) then
        raise exception 'gecersiz_girdi';
      end if;
      v_seen_rule_ids := array_append(v_seen_rule_ids, v_id);
    else
      v_id := null;
    end if;

    -- esikGunSayisi: number + 1..365 tamsayı.
    v_esik_raw := v_rule->'esikGunSayisi';
    if v_esik_raw is null or jsonb_typeof(v_esik_raw) <> 'number' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      v_esik := (v_rule->>'esikGunSayisi')::int;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_esik < 1 or v_esik > 365 then
      raise exception 'gecersiz_girdi';
    end if;

    -- sayimTipi.
    v_sayim_tipi := v_rule->>'sayimTipi';
    if v_sayim_tipi is null or v_sayim_tipi not in ('ardisik', 'toplam') then
      raise exception 'gecersiz_girdi';
    end if;

    -- bildirimTipi.
    v_bildirim_tipi := v_rule->>'bildirimTipi';
    if v_bildirim_tipi is null or v_bildirim_tipi not in ('sms', 'eposta', 'resmi_yazi', 'uygulama_ici') then
      raise exception 'gecersiz_girdi';
    end if;

    -- locationId: ZORUNLU anahtar (anahtar-yok ≠ null), null YA DA UUID +
    -- o org'un locations satırı.
    if not (v_rule ? 'locationId') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_rule->'locationId') = 'null' then
      v_location_id := null;
    elsif jsonb_typeof(v_rule->'locationId') = 'string' then
      v_location_id_text := v_rule->>'locationId';
      if v_location_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'gecersiz_girdi';
      end if;
      v_location_id := v_location_id_text::uuid;
      if not exists (select 1 from locations where id = v_location_id and organization_id = v_org) then
        raise exception 'gecersiz_girdi';
      end if;
    else
      raise exception 'gecersiz_girdi';
    end if;

    -- sablonId: UUID + o org'un attendance_alert_templates satırı.
    v_sablon_id_text := v_rule->>'sablonId';
    if v_sablon_id_text is null or v_sablon_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_sablon_id := v_sablon_id_text::uuid;

    select tip into v_sablon_tip from attendance_alert_templates
     where id = v_sablon_id and organization_id = v_org;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- Ö-3 RPC kapısı (DB FK'nin ikinci katmanı): sms/resmi_yazi kanalı
    -- şablon tipiyle eşleşmeli. eposta/uygulama_ici: tip serbest (kolon
    -- NOT NULL olduğundan şablon YİNE taşınır, bu iki kanalda anlamsız
    -- olsa da şema bütünlüğü için gereklidir).
    if v_bildirim_tipi in ('sms', 'resmi_yazi') and v_sablon_tip <> v_bildirim_tipi then
      raise exception 'gecersiz_girdi';
    end if;

    -- aktif.
    v_aktif_raw := v_rule->'aktif';
    if v_aktif_raw is null or jsonb_typeof(v_aktif_raw) <> 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;

    -- Payload-içi mükerrer dörtlü: coalesce(locationId, sıfır-uuid) +
    -- bildirimTipi + esikGunSayisi + sayimTipi.
    v_key := coalesce(v_location_id::text, '00000000-0000-0000-0000-000000000000') || '|' || v_bildirim_tipi || '|' || v_esik::text || '|' || v_sayim_tipi;
    if v_key = any(v_seen_keys) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_keys := array_append(v_seen_keys, v_key);
  end loop;

  -- Ö-2 (Görev 4): iki KAPI/TUR tamamlandı, uygulama (2. TUR) HENÜZ
  -- başlamadı — bu kısıt yalnız BU işlem (transaction) için ertelenir.
  -- İşlem SONUNDA (PostgREST commit anında) yeniden denetlenir.
  set constraints public.attendance_alert_rules_tekil_key deferred;

  -- ── 2. TUR: uygulama (doğrulama TAMAMLANDIKTAN sonra). ──
  for v_rule in select * from jsonb_array_elements(v_rules) loop
    if (v_rule ? 'id') and jsonb_typeof(v_rule->'id') <> 'null' then
      v_id := (v_rule->>'id')::uuid;
    else
      v_id := null;
    end if;
    v_esik := (v_rule->>'esikGunSayisi')::int;
    v_sayim_tipi := v_rule->>'sayimTipi';
    v_bildirim_tipi := v_rule->>'bildirimTipi';
    if jsonb_typeof(v_rule->'locationId') = 'null' then
      v_location_id := null;
    else
      v_location_id := (v_rule->>'locationId')::uuid;
    end if;
    v_sablon_id := (v_rule->>'sablonId')::uuid;
    v_aktif := (v_rule->>'aktif')::boolean;

    if v_id is null then
      -- EKLE. `attendance_alert_rules_tekil_key` son sigortadır — ham 23505
      -- yerine kapalı sözlük literali üretmek için yakalanır.
      begin
        insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
        values (v_org, v_location_id, v_esik, v_sayim_tipi, v_bildirim_tipi, v_sablon_id, v_aktif)
        returning id into v_id;
      exception when unique_violation then
        raise exception 'gecersiz_girdi';
      end;
      v_eklenen := v_eklenen + 1;
    else
      -- GÜNCELLE — yalnız GERÇEK değişiklikte satır etkilenir (is distinct
      -- from guard'ı, G23 M-3 dersi: no-op yollar sayaç şişirmez).
      begin
        update attendance_alert_rules set
          location_id = v_location_id,
          esik_gun_sayisi = v_esik,
          sayim_tipi = v_sayim_tipi,
          bildirim_tipi = v_bildirim_tipi,
          sablon_id = v_sablon_id,
          aktif = v_aktif
        where id = v_id and organization_id = v_org
          and (
            location_id is distinct from v_location_id
            or esik_gun_sayisi is distinct from v_esik
            or sayim_tipi is distinct from v_sayim_tipi
            or bildirim_tipi is distinct from v_bildirim_tipi
            or sablon_id is distinct from v_sablon_id
            or aktif is distinct from v_aktif
          );
      exception when unique_violation then
        raise exception 'gecersiz_girdi';
      end;
      get diagnostics v_row_count = row_count;
      v_guncellenen := v_guncellenen + v_row_count;
    end if;

    v_seen_ids := array_append(v_seen_ids, v_id);
  end loop;

  -- SİLME YOK: listede olmayan mevcut AKTİF kurallar pasifleştirilir (silme
  -- DEĞİL — dosya başı gerekçesi). Yalnız GERÇEK geçişler (aktif=true ->
  -- false) sayılır — zaten pasif olan bir kural ikinci kez "pasiflendi"
  -- sayılmaz (no-op ikinci çağrı disiplini).
  update attendance_alert_rules
     set aktif = false
   where organization_id = v_org
     and aktif = true
     and not (id = any(v_seen_ids));
  get diagnostics v_pasiflesen = row_count;

  -- Ö3-1 (Oturum 3 Opus inceleme devri) — pasifleştirmeden HEMEN SONRA kısıt
  -- elle immediate'e alınır. Yukarıdaki pasifleştirme yalnız `aktif` kolonunu
  -- değiştirir; az önce aktif=false'a çekilen bir satır (organization_id,
  -- location_key, bildirim_tipi, esik_gun_sayisi, sayim_tipi) anahtarını
  -- HÂLÂ TAŞIR. Bu döngüde (2. TUR) eklenen/güncellenen bir satır AYNI
  -- anahtarı taşıyorsa (örn. "Kaldır" + aynı dörtlüyle yeniden ekleme — TEK
  -- çağrıda), payload-içi v_seen_keys kontrolü bunu YAKALAYAMAZ (o kural
  -- payload'da yalnız BİR kez geçer) — yakalayan TEK sigorta budur. Erken
  -- immediate ÇEKİLMESEYDİ bu çakışma yalnız PostgREST'in COMMIT'teki
  -- otomatik yeniden-denetiminde patlardı ve ham 23505 doğrudan istemciye
  -- sızardı; burada yakalanıp kapalı sözlük literaline çevrilir.
  begin
    set constraints public.attendance_alert_rules_tekil_key immediate;
  exception when unique_violation then
    raise exception 'gecersiz_girdi';
  end;

  -- Tam no-op (üç sayaç da sıfır) -> audit YAZILMAZ (G23 M-3 dersi).
  if v_eklenen > 0 or v_guncellenen > 0 or v_pasiflesen > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'attendance_alert_rules.updated', 'organization', v_org,
            jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'pasiflesen', v_pasiflesen));
  end if;
end;
$$;

revoke execute on function public.save_alert_rules(jsonb) from public;
revoke execute on function public.save_alert_rules(jsonb) from anon;
revoke execute on function public.save_alert_rules(jsonb) from authenticated;
grant  execute on function public.save_alert_rules(jsonb) to authenticated;
