-- 20261112185000_y3_sms.sql — Y3-5b: devamsızlık uyarı işlevlerinden kısa mesaj (SMS) kanalının çıkarılması
--
-- Amaç: yerel Windows geçişinde (tek yöneticili, internetsiz uygulama) kısa mesaj sağlayıcısı tümüyle kalktı
-- (K-YW-50). Y3-5b sunucu programındaki SMS eylemini, ekrandaki "Onayla ve gönder" düğmesini ve SMS şablonunu
-- söktü; ekranda kullanılabilen tek kanal resmî yazıdır. Bu migration dört uyarı işlevini create or replace ile
-- yeniden kurar:
--   1. create_default_alert_config() — yeni okul YALNIZ resmî yazı şablonu ve tek varsayılan kuralla doğar
--      (10 gün / toplam / resmî yazı); eski varsayılan SMS şablonunu ve 5 günlük SMS kuralını da açıyordu.
--   2. save_alert_rules(jsonb) — bildirimTipi değerleri eposta / resmi_yazi / uygulama_ici; şablon tipi eşleşmesi
--      yalnız resmi_yazi kanalında aranır (eski: sms ve resmi_yazi).
--   3. save_alert_template(jsonb) — tip yalnız resmi_yazi (üst sınır 5000 karakter); sms değeri gecersiz_girdi ile
--      reddedilir; kapalı belirteç listesi tek listedir (dokuz belirteç).
--   4. scan_attendance_alerts(date) — kural süzgeci yalnız resmi_yazi ve uygulama_ici kanallarını tarar (eski:
--      eposta dışındaki her kanal, yani doğrudan yazılmış bir SMS kuralı da uyarı üretirdi); uygulama_ici kanalında
--      alıcı seçimi receives_notifications alanına bakar.
-- Kaynak: docs/superpowers/plans/2026-11-12-y3-platform-ve-web-yuzeyleri-plani.md (Koşu Y3-5).
--
-- Bu migration YALNIZ `db reset` ile uygulanır: eski tetikleyiciyle açılmış okulu olan dolu bir veritabanında
-- SON DENETİM (b) / (c) durur — veri dönüşümü bilinçli olarak yazılmadı (K-YW-2: veri göçü yok). `db reset`te
-- migration'lar boş tablolarda koşar, tohum verisi sonra gelir ve yeni tetikleyiciyle tek şablon + tek kural açar.
--
-- DEĞİŞMEYENLER: tablo, kolon, kısıt (CHECK değer listeleri dahil: şablon tipi iki, kural kanalı dört, uyarı kanalı
-- dört değer), indeks, politika ve tetikleyici tanımı; cancel_attendance_alert; erişim hakkı (yetki verme ya da alma)
-- ifadesi yazılmaz — işlevlerin ACL'si ve sahipliği create or replace ile korunur. attendance_alerts tablosunun
-- test_modu ve saglayici_yanit kolonları şemada KALIR (şema sadeleştirmesi sonraki aşamanın işidir). Bu migration
-- audit_log'a satır yazmaz.
--
-- GÖVDE KAYNAĞI: dört işlevin gövdesi KATALOGDAN alındı (yerel pg_get_functiondef, Y3-5b başında) — başka bir
-- migration dosyasından KOPYALANMAZ. Kataloğa göre yalnız şu değişiklikler uygulandı:
--   save_alert_rules          — kanal listesi, şablon tipi eşleşme koşulu ve onun üstündeki yorum;
--   save_alert_template       — tip koşulu, üst sınır, belirteç listesi atamasının tek satıra inmesi ve iki yorum;
--   scan_attendance_alerts    — kural süzgeci, alıcı seçimi ve iki yorumdan satır numaralı atıf çıkarılması;
--   create_default_alert_config — SMS şablonu bloğu ile bildirimi, 5 günlük kural bloğu ve kalan kural bloğunun yorumu.
-- Kalan satırlar, yorumları ve hizalamasıyla katalogdaki gibidir; nitelikler (security definer, search_path)
-- aynen kalır.
--
-- SON DENETİM (do-block, aşağıda): (a) gövdesinde küçük harfli `sms` geçen public işlev 0; (b) şablon tablosunda
-- tip sms satırı 0; (c) kural tablosunda bildirim_tipi sms satırı 0; (d) uyarı tablosunda kanal sms satırı 0;
-- (e) dört işlev security definer ve search_path=public; (f) public işlev sayısı 217. Tutmayan her madde
-- migration'ı düşürür.
--
-- Ölçüm notları (yerel katalog, db reset sonrası, son damga 20261112180000 durumuna göre): gövdesinde küçük harfli
-- `sms` geçen public işlev 4 → 0; tohum okulunda şablon tipleri (resmi_yazi, sms) → (resmi_yazi), kural kümesi
-- (10 gün toplam resmî yazı, 5 gün toplam sms) → (10 gün toplam resmî yazı); dört işlevin ACL'si ve nitelikleri
-- DEĞİŞMEZ; public işlev sayısı (217) DEĞİŞMEZ.
--
-- GERİ ALMA: bu migration canlıya GİTMEZ (canlı ortam Y0'da kapandı); yalnız yerelde uygulanır. Geri dönüş bu
-- dosyanın supabase/migrations/ altından çıkarılıp `npx -y supabase@2.122.0 db reset` ile yapılmasıdır; dört işlev
-- bu migration'dan önceki katalog gövdelerine döner (geri alma SQL'i yazılmadı: eski gövdeler migration zincirinden
-- yeniden üretilir).

-- ════════════════════════════════════════════════════════════════════
-- 1. create_default_alert_config — yeni okul yalnız resmî yazı şablonu + 10 günlük kuralla doğar
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_default_alert_config()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_resmi_id uuid;
begin
  insert into attendance_alert_templates (organization_id, tip, icerik)
  values (
    new.id, 'resmi_yazi',
    E'Sayın [Veli Adı],\n\nVelisi bulunduğunuz [Sınıf] sınıfı öğrencimiz [Öğrenci Adı], [Kampüs Adı] kampüsümüzde [Devamsızlık Tarihleri] tarihlerinde okula devam etmemiştir. Toplam devamsızlık gün sayısı [Gün Sayısı] gündür.\n\nOkul öncesi eğitimin sürekliliği çocuğunuzun gelişimi açısından önem taşımaktadır. Devamsızlığın geçerli bir mazereti varsa okul yönetimine yazılı olarak bildirmenizi rica ederiz.\n\nBilgilerinizi ve gereğini rica ederim.\n\n[Tarih]\n[Müdür Adı]\nOkul Müdürü\n[Okul Adı]'
  )
  on conflict (organization_id, tip) do nothing
  returning id into v_resmi_id;

  if v_resmi_id is null then
    select id into v_resmi_id from attendance_alert_templates
     where organization_id = new.id and tip = 'resmi_yazi';
  end if;

  -- `where not exists` koruması eşzamanlı yarışta tek başına yeterli değildir;
  -- son savunma kuralların tekillik kısıtıdır (23505) — sessiz mükerrer kayıt oluşmaz.
  insert into attendance_alert_rules (organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
  select new.id, null, 10, 'toplam', 'resmi_yazi', v_resmi_id, true
  where not exists (
    select 1 from attendance_alert_rules r
    where r.organization_id = new.id and r.location_id is null
      and r.bildirim_tipi = 'resmi_yazi' and r.esik_gun_sayisi = 10 and r.sayim_tipi = 'toplam'
  );

  return new;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_alert_rules — kanal listesi eposta / resmi_yazi / uygulama_ici; şablon tipi eşleşmesi yalnız resmi_yazi
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_alert_rules(p jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
    if v_bildirim_tipi is null or v_bildirim_tipi not in ('eposta', 'resmi_yazi', 'uygulama_ici') then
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

    -- Ö-3 RPC kapısı (DB FK'nin ikinci katmanı): resmi_yazi kanalı
    -- şablon tipiyle eşleşmeli. eposta/uygulama_ici: tip serbest (kolon
    -- NOT NULL olduğundan şablon YİNE taşınır, bu iki kanalda anlamsız
    -- olsa da şema bütünlüğü için gereklidir).
    if v_bildirim_tipi = 'resmi_yazi' and v_sablon_tip <> v_bildirim_tipi then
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
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_alert_template — tip yalnız resmi_yazi (5000 karakter); kapalı belirteç listesi tek liste
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_alert_template(p jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_tip text := p->>'tip';
  v_icerik_raw jsonb := p->'icerik';
  v_icerik text;
  v_max_len int;
  v_allowed text[];
  v_match text[];
  v_existing attendance_alert_templates%rowtype;
  v_id uuid;
  v_content_changed boolean;
begin
  -- KAPI 1: biçim.
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 4: girdi — tip.
  if v_tip is null or v_tip <> 'resmi_yazi' then
    raise exception 'gecersiz_girdi';
  end if;

  -- icerik: string + trim sonrası boş değil + uzunluk (DB CHECK'in aynası,
  -- kırpma YOK — reddet). Üst sınır 5000 karakter.
  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := trim(p->>'icerik');
  if v_icerik = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_max_len := 5000;
  if length(v_icerik) > v_max_len then
    raise exception 'gecersiz_girdi';
  end if;

  -- [D6] Bilinmeyen belirteç reddi — KAPALI liste.
  v_allowed := array['[Öğrenci Adı]', '[Gün Sayısı]', '[Okul Adı]', '[Sınıf]', '[Veli Adı]', '[Devamsızlık Tarihleri]', '[Tarih]', '[Kampüs Adı]', '[Müdür Adı]'];
  for v_match in select regexp_matches(v_icerik, '\[[^\]\[]*\]', 'g') loop
    if not (v_match[1] = any(v_allowed)) then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- Satır kilidi (save_bulletin_settings emsali AYNEN).
  select * into v_existing from attendance_alert_templates
   where organization_id = v_org and tip = v_tip
   for update;
  v_content_changed := (not found) or (v_existing.icerik is distinct from v_icerik);

  -- Upsert — `attendance_alert_templates_tip_unique` gerçek kolon-bazlı
  -- kısıttır, meşru ON CONFLICT hedefi. WHERE guard'ı gereksiz updated_at
  -- churn'ünü önler (no-op ikinci çağrıda satır GERÇEKTEN UPDATE edilmez).
  insert into attendance_alert_templates (organization_id, tip, icerik)
  values (v_org, v_tip, v_icerik)
  on conflict (organization_id, tip) do update
    set icerik = excluded.icerik
    where attendance_alert_templates.icerik is distinct from excluded.icerik
  returning id into v_id;

  if v_id is null then
    -- ON CONFLICT DO UPDATE'in WHERE guard'ı false döndü (içerik AYNI) ->
    -- RETURNING boş kaldı; gerçek id'yi ayrıca oku (audit YAZILMAYACAK,
    -- yalnız iç tutarlılık için).
    select id into v_id from attendance_alert_templates
     where organization_id = v_org and tip = v_tip;
  end if;

  -- İçerik METNİ audit'e YAZILMAZ (veri minimizasyonu + audit şişmesi).
  -- İçerik değişmediyse audit da YAZILMAZ.
  if v_content_changed then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'attendance_alert_template.updated', 'attendance_alert_template', v_id,
            jsonb_build_object('tip', v_tip, 'icerik_uzunluk', char_length(v_icerik)));
  end if;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 4. scan_attendance_alerts — kural süzgeci yalnız resmi_yazi ve uygulama_ici
-- ════════════════════════════════════════════════════════════════════

create or replace function public.scan_attendance_alerts(p_bugun date default null)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_bugun date := coalesce(p_bugun, (now() at time zone 'Europe/Istanbul')::date);
  v_count integer;
begin
  insert into attendance_alerts (
    organization_id, child_id, rule_id, donem, tetiklenme_tarihi,
    devamsizlik_gun_sayisi, alici_guardian_id, kanal, durum
  )
  select
    aday.organization_id, aday.child_id, aday.rule_id, public.egitim_yili(v_bugun), v_bugun,
    aday.gun, rcp.guardian_id, aday.bildirim_tipi, 'bekliyor'
  from (
    -- Aday küme: aktif kural × aktif öğrenci × lokasyon eşleşmesi, eşiği
    -- aşanlar. Eşik değeri KODA GÖMÜLMEZ (YAPMA-1) — yalnız `attendance_
    -- alert_rules`'tan okunur.
    select
      r.organization_id, c.id as child_id, r.id as rule_id, r.bildirim_tipi,
      d.gun
    from attendance_alert_rules r
    join children c
      on c.organization_id = r.organization_id
     and c.deleted_at is null
     and c.status in ('active','on_leave')                       -- aktif öğrenci süzgeci
     and (r.location_id is null or c.location_id = r.location_id) -- kural org-genelse herkes
    cross join lateral (
      select public.devamsizlik_sayisi(c.id, r.sayim_tipi, v_bugun) as gun
    ) d
    where r.aktif
      and r.bildirim_tipi in ('resmi_yazi','uygulama_ici')        -- [D5] yalnız bu iki kanal taranır
      and d.gun >= r.esik_gun_sayisi
  ) aday
  left join lateral (
    -- [D4] Alıcı seçimi — kanal'a göre iki ayrı süzgeç, AYNI sıralama.
    select cg.guardian_id
    from child_guardians cg
    join guardians g on g.id = cg.guardian_id and g.deleted_at is null
    where cg.child_id = aday.child_id and cg.organization_id = aday.organization_id
      and (
        (aday.bildirim_tipi = 'uygulama_ici' and cg.receives_notifications)
        or (aday.bildirim_tipi = 'resmi_yazi' and cg.is_legal_representative)
      )
    order by cg.is_primary desc, cg.emergency_priority asc nulls last, cg.guardian_id
    limit 1
  ) rcp on true
  -- İdempotans + D9 kalıcı-iptal garantisi: (org, child, rule, donem)
  -- üzerinde TAM unique zaten var (Görev 1) — DO UPDATE KULLANILMAZ, mevcut
  -- kaydın (özellikle iptal edilmiş bir kaydın) durumunu ezmemek için.
  on conflict (organization_id, child_id, rule_id, donem) do nothing;

  get diagnostics v_count = row_count;

  -- Saf bakım/cron işi — audit_log'a YAZILMAZ (cleanup_* ve
  -- anonimize_lottery_applications emsali).
  raise notice 'scan_attendance_alerts: % uyari eklendi (tarama gunu %)', v_count, v_bugun;

  return v_count;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════
-- 5. Son denetim — tutmazsa migration düşer
-- ════════════════════════════════════════════════════════════════════

do $y35b$
declare
  v_sayi int;
begin
  -- (a) gövdesinde küçük harfli sms geçen public işlev yok
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prosrc ~ 'sms';
  if v_sayi <> 0 then
    raise exception 'Y3-5b son denetim (a): govdesinde sms gecen public islev sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (b) şablon tablosunda sms tipli satır yok
  select count(*)::int into v_sayi
    from public.attendance_alert_templates t
   where t.tip = 'sms';
  if v_sayi <> 0 then
    raise exception 'Y3-5b son denetim (b): sms tipli sablon satiri sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (c) kural tablosunda sms bildirim tipli satır yok
  select count(*)::int into v_sayi
    from public.attendance_alert_rules r
   where r.bildirim_tipi = 'sms';
  if v_sayi <> 0 then
    raise exception 'Y3-5b son denetim (c): sms bildirim tipli kural satiri sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (d) uyarı tablosunda sms kanallı satır yok
  select count(*)::int into v_sayi
    from public.attendance_alerts a
   where a.kanal = 'sms';
  if v_sayi <> 0 then
    raise exception 'Y3-5b son denetim (d): sms kanalli uyari satiri sayisi 0 olmali, bulunan %', v_sayi;
  end if;

  -- (e) dört işlevin nitelikleri korundu: security definer + search_path=public
  select count(*)::int into v_sayi
    from pg_proc p
   where p.oid in (
           'public.create_default_alert_config()'::regprocedure,
           'public.save_alert_rules(jsonb)'::regprocedure,
           'public.save_alert_template(jsonb)'::regprocedure,
           'public.scan_attendance_alerts(date)'::regprocedure
         )
     and p.prosecdef = true
     and p.proconfig = array['search_path=public']::text[];
  if v_sayi <> 4 then
    raise exception 'Y3-5b son denetim (e): dort islevin security definer / search_path=public nitelikleri korunmadi, bulunan %', v_sayi;
  end if;

  -- (f) public işlev sayısı değişmedi (işlev yaratılmadı, düşürülmedi)
  select count(*)::int into v_sayi
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace;
  if v_sayi <> 217 then
    raise exception 'Y3-5b son denetim (f): public islev sayisi 217 olmali, bulunan %', v_sayi;
  end if;

  raise notice 'Y3-5b son denetim: dort uyari islevinde sms kalmadi, sms tipli sablon / kural / uyari satiri 0, nitelikler korundu, public islev sayisi 217';
end
$y35b$;
