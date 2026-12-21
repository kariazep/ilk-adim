-- G24 Faz 3 (yarı 1) — devamsızlık uyarı YAZMA katmanı: şema sertleştirmesi
-- (Ö-3) + 3 SECURITY DEFINER RPC (`cancel_attendance_alert`/`save_alert_rules`/
-- `save_alert_template`) + audit kataloğu + pgTAP 64. Kaynak: docs/plans/
-- 24-devamsizlik-uyari.md Faz 3 madde 1 + karar defteri D6/D9/D13 + Oturum 1
-- Opus inceleme devri (Ö-3/Ö-1/NOT-2), G24 Görev 3a görev kartı (Opus).
-- İskelet: 20260815130000_g23_bulten_rpc.sql:711-833 (save_bulletin_settings —
-- ÜÇ KAPI + jsonb_typeof fail-closed + audit diff ana emsali), :912-968
-- (fonksiyon ÜÇLÜ revoke + dar grant house-style), 20260806110000_mazeret_
-- sema.sql:243-373 (resolve_absence_notice — FOR UPDATE + durum-makinesi +
-- zorunlu red-notu), 20260815120000_g23_bulten_sema.sql:1-52 (migration
-- başlık/GERİ ALMA biçimi), 20260814100000_g22_vasi_sema.sql:121-147 ((org,
-- id) unique ön-koşul + ön-uçuş assert biçimi), :149-158 (bileşik FK tuzağı —
-- `on delete` YAZILMAZ, NO ACTION).
--
-- ÖN KOŞUL: G24 Görev 1 (20260816100000) ve Görev 2 (20260816110000)
-- commit'lenmiş — bu migration onların tablolarını/fonksiyonlarını KULLANIR,
-- HİÇBİRİNE DOKUNMAZ (append-only). Edge Function/istemci katmanı Görev 3b'nin
-- işidir — burada YAZILMAZ.
--
-- Ö-3 (Oturum 1 incelemesi — bu migration'ın KAPANIŞI): `attendance_alert_
-- rules.bildirim_tipi` 4 değer alır (sms|eposta|resmi_yazi|uygulama_ici),
-- `attendance_alert_templates.tip` 2 değer alır (sms|resmi_yazi) — eskiden
-- `sablon_id` FK'leri yalnız VARLIK+ORG korelasyonu garanti ediyordu, bir sms
-- kuralı bir resmi_yazi şablonuna işaret edebiliyordu. Çözüm üç parça
-- (derinlemesine savunma): (1) templates'e ÜÇLÜ unique (organization_id, id,
-- tip) — FK hedefi; (2) rules'a ÜRETİLMİŞ (generated stored) `sablon_tip`
-- kolonu — yalnız sms/resmi_yazi kanallarında dolu, eposta/uygulama_ici'de
-- NULL; (3) rules -> templates ÜÇLÜ bileşik FK (organization_id, sablon_id,
-- sablon_tip) -> (organization_id, id, tip) — MATCH SIMPLE gereği NULL
-- sablon_tip'te FK hiç denetlenmez (eposta/uygulama_ici'nin şablon tipi
-- kavramı YOKTUR, istenen davranış budur). İkinci katman: save_alert_rules
-- RPC kapısı AYNI kuralı uygulama seviyesinde de zorlar (ham 23503 yerine
-- kapalı sözlük 'gecersiz_girdi').
--
-- ⚠ KİMLİK UZUNLUĞU SAPMASI (kart metninden BİLİNÇLİ, DOĞRULANMIŞ sapma):
-- kartın §3.1 Adım 3'te verdiği bileşik FK adı `attendance_alert_rules_
-- organization_id_sablon_id_sablon_tip_fkey` TAM 64 bayt — PostgreSQL'in
-- NAMEDATALEN-1 (63 bayt) tanımlayıcı sınırını AŞIYOR. Bu bir "ALTER reddi"
-- DEĞİL (aşağıdaki DURMA KURALI'nın kapsamı dışı — empirik olarak `docker
-- exec … psql` ile doğrulandı: Postgres yalnız bir NOTICE basıp adı sessizce
-- 63 bayta kısaltıyor: "…sablon_tip_fke", son 'y' harfi düşüyor). Sessiz
-- kısaltmaya güvenmek yerine (kırılgan, GERİ ALMA/pgTAP metniyle uyumsuz
-- olurdu) kısıt adı BİLİNÇLİ olarak `attendance_alert_rules_org_id_sablon_
-- id_sablon_tip_fkey` (55 bayt) yapıldı — bu kısaltma, AYNI tablo setinde
-- Oturum 1'in ZATEN kullandığı `org_id` kısaltma konvansiyonuyla
-- (attendance_alert_templates_org_id_unique / attendance_alert_rules_org_id_
-- unique / attendance_alerts_org_id_unique) TUTARLIDIR, yeni bir konvansiyon
-- İCAT ETMEZ. FK'NİN MEKANİZMASI (üretilmiş kolon + bileşik FK) kartın
-- YAZDIĞI GİBİ AYNEN çalışıyor — empirik testte hem eşleşen-tip INSERT
-- (lives_ok) hem yanlış-tip INSERT (23503) doğrulandı: aşağıdaki DURMA
-- KURALI TETİKLENMEDİ, alternatif tasarıma GEREK KALMADI. Ayrıntı görev
-- raporunda.
--
-- Ö-1 NOTU (Oturum 1 devri): `cancel_attendance_alert` gün sayısını YENİDEN
-- HESAPLAMAZ — `attendance_alerts.devamsizlik_gun_sayisi` kolonundan (tarama
-- anında `devamsizlik_sayisi()` ile zaten hesaplanıp KAYDEDİLMİŞ) okur. Bu,
-- Oturum 1'in Ö-1 bulgusunun (`devamsizlik_sayisi`'nin 'ardisik' dalının
-- çağıranın RLS bağlamına duyarlı olması) bu RPC için hiç GÜNDEME GELMEDİĞİNİN
-- kanıtıdır — fonksiyon `devamsizlik_sayisi()`'yi HİÇ ÇAĞIRMAZ.
--
-- ARA-DURUM YOK: `attendance_alerts.durum` CHECK listesi ('bekliyor',
-- 'gonderildi','hata','iptal') bu migration'da GENİŞLETİLMEZ — "gönderiliyor"
-- gibi bir ara-durum YOKTUR (Oturum 1 tasarım kararı, Görev 3b'nin CAS'ı buna
-- göre kurulacak).
--
-- save_alert_rules SEMANTİĞİ (Opus kararı — plan tanımsızdı, gerekçe burada
-- ZORUNLU): payload org'un TAM kural listesidir (PUT). `id` taşıyan öğe
-- GÜNCELLENİR, `id` taşımayan öğe EKLENİR, listede OLMAYAN mevcut kural
-- `aktif=false`'a ÇEKİLİR — SİLİNMEZ. Gerekçe: `attendance_alerts.rule_id`
-- FK'si NO ACTION'dır; gerçek silme, o kurala bağlı arşiv uyarısı varsa ham
-- 23503 ile patlardı (kapalı hata sözlüğünü kırardı) ve arşiv bütünlüğünü
-- bozardı. Pasifleştirme hem taramayı durdurur hem arşivi korur.
--
-- K-3 (Oturum 2 Opus inceleme devri — bu migration'ın SONRADAN eklenen tek
-- düzeltmesi): `save_alert_rules`'un 1. TUR'u eskiden payload İÇİNDE aynı
-- `id`'nin İKİ KEZ geçmesini reddetmiyordu — 2. TUR (uygulama) bu durumda
-- "son yazan kazanır" davranırdı (istemcinin gönderdiği iki farklı alan seti
-- çelişince hangisinin uygulanacağı sessizce belirsizleşirdi). Artık 1.
-- TUR'da (hiçbir yazma olmadan) `v_seen_rule_ids` ile erkenden reddedilir.
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.save_alert_template(jsonb);
--   drop function if exists public.save_alert_rules(jsonb);
--   drop function if exists public.cancel_attendance_alert(jsonb);
--   alter table public.attendance_alert_rules
--     drop constraint attendance_alert_rules_org_id_sablon_id_sablon_tip_fkey;
--   alter table public.attendance_alert_rules drop column sablon_tip;
--   alter table public.attendance_alert_templates
--     drop constraint attendance_alert_templates_org_id_tip_unique;

-- ════════════════════════════════════════════════════════════════════
-- 1. Ö-3 şema sertleştirmesi — Adım 1: templates'e ÜÇLÜ unique (FK hedefi).
--    Mevcut `attendance_alert_templates_org_id_unique` ve `_tip_unique`
--    KALDIRILMAZ — üçü de kalır; bu yeni kısıt yalnız aşağıdaki FK'ye hedef
--    olmak için var. Ön-uçuş assert'i YAPISAL OLARAK gereksizdir (id zaten
--    PRIMARY KEY — üçlü kombinasyon asla tekrar edemez) ama "sessiz varsayım
--    YOK" ilkesi gereği emsal biçiminde yine de yazılır (20260814100000:
--    131-144 AYNEN).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from (
    select organization_id, id, tip from attendance_alert_templates
    group by organization_id, id, tip having count(*) > 1
  ) t;

  if v_bozuk > 0 then
    raise exception 'G24 on-ucusu: % adet (organization_id, id, tip) uclu tekrar satiri var - id PK oldugundan beklenmiyordu', v_bozuk;
  end if;
end $$;

alter table attendance_alert_templates
  add constraint attendance_alert_templates_org_id_tip_unique unique (organization_id, id, tip);

-- ════════════════════════════════════════════════════════════════════
-- 2. Ö-3 Adım 2 — rules'a ÜRETİLMİŞ (generated stored) `sablon_tip` kolonu.
--    Üretim ifadesi immutable'dır (yalnız kendi satırının `bildirim_tipi`
--    kolonuna bakar). eposta/uygulama_ici kurallarında değer NULL olur — bu,
--    aşağıdaki FK'nin MATCH SIMPLE gereği bu iki kanalda HİÇ DENETLENMEMESİNİ
--    sağlar (istenen davranış: bu iki kanalın şablon-tipi kavramı YOKTUR).
-- ════════════════════════════════════════════════════════════════════

alter table attendance_alert_rules
  add column sablon_tip text generated always as (
    case when bildirim_tipi in ('sms', 'resmi_yazi') then bildirim_tipi else null end
  ) stored;

-- ════════════════════════════════════════════════════════════════════
-- 3. Ö-3 Adım 3 — üçlü bileşik FK. `on delete`/`on update` KESİNLİKLE
--    YAZILMAZ (NO ACTION): (a) ev kuralı — iki/üç kolonlu FK'de `set null`/
--    `cascade` `organization_id`'yi de hedefler ve NOT NULL'da ham 23502 ile
--    patlar (20260814100000:153-158); (b) PostgreSQL üretilmiş bir kolona
--    SET NULL/SET DEFAULT referans eylemi UYGULAYAMAZ. Mevcut iki FK
--    (`_sablon_id_fkey` basit + `_organization_id_sablon_id_fkey` ikili)
--    KALDIRILMAZ — üçü birlikte durur (varlık + org + tip). Ön-uçuş assert'i
--    D7 tohumlamasının zaten doğru tipli şablonlara işaret ettiğini
--    doğrular (ALTER'ın temiz geçeceğinin kanıtı — "sessiz varsayım YOK").
--
--    ⚠ Kısıt adının 55 baytlık kısaltılmış biçimi kullanılıyor — gerekçe
--    dosya başındaki "KİMLİK UZUNLUĞU SAPMASI" notunda.
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from attendance_alert_rules r
  join attendance_alert_templates t
    on t.organization_id = r.organization_id and t.id = r.sablon_id
  where r.bildirim_tipi in ('sms', 'resmi_yazi')
    and t.tip <> r.bildirim_tipi;

  if v_bozuk > 0 then
    raise exception 'G24 on-ucusu (O-3): % adet kuralin kanali sablon tipiyle UYUSMUYOR - FK eklenmeden once veri duzeltilmeli', v_bozuk;
  end if;
end $$;

alter table attendance_alert_rules
  add constraint attendance_alert_rules_org_id_sablon_id_sablon_tip_fkey
  foreign key (organization_id, sablon_id, sablon_tip)
  references attendance_alert_templates (organization_id, id, tip);

-- ════════════════════════════════════════════════════════════════════
-- 4. cancel_attendance_alert(p jsonb) returns void — owner/admin
--    (`attendance.alerts`), FOR UPDATE + durum-makinesi + zorunlu iptal
--    notu. Kapı sırası `save_bulletin_settings`'in GERÇEK gövde sırası
--    AYNEN (20260815130000:750-777; G23 Task-3 hükmü: somut emsal gövdesi
--    bağlayıcıdır). `devamsizlik_sayisi()` HİÇ ÇAĞRILMAZ — gün sayısı
--    `v_alert.devamsizlik_gun_sayisi` kolonundan okunur (Ö-1 notu, dosya
--    başı). `gonderildi`/`hata`/`iptal` durumlarından iptale geçiş YOKTUR —
--    gönderilmiş bir SMS geri alınamaz, üretilmiş bir resmî yazı arşivdedir
--    (D10). Veri minimizasyonu: çocuk adı/soyadı audit'e YAZILMAZ (yalnız
--    id — `child.transferred` emsali, audit-actions.ts:22-27).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cancel_attendance_alert(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_alert_id_text text := p->>'alertId';
  v_alert_id uuid;
  v_role text;
  v_not text := trim(coalesce(p->>'iptalNotu', ''));
  v_alert attendance_alerts%rowtype;
begin
  -- KAPI 1: biçim (org + alert, AYNI kapı).
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  if v_alert_id_text is null or v_alert_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_alert_id := v_alert_id_text::uuid;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'attendance.alerts') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — iptal notu zorunlu, üst sınır 500 (kırpma YOK — reddet).
  if v_not = '' or length(v_not) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Satır kilidi (resolve_absence_notice emsali). `not found` -> bilgi
  -- sızdırmayan doğal literal (20260806110000:283-288 AYNEN).
  select * into v_alert from attendance_alerts
   where id = v_alert_id and organization_id = v_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'bekliyor' -> 'iptal'. gonderildi/hata/iptal'den
  -- geçiş YOKTUR — gönderilmiş bir SMS geri alınamaz, üretilmiş bir resmî
  -- yazı arşivdedir (D10).
  if v_alert.durum <> 'bekliyor' then
    raise exception 'gecersiz_durum';
  end if;

  update attendance_alerts
     set durum = 'iptal', iptal_notu = v_not
   where id = v_alert_id and organization_id = v_org;

  -- Veri minimizasyonu: çocuk adı/soyadı YAZILMAZ (yalnız id).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'attendance_alert.cancelled', 'attendance_alert', v_alert_id,
          jsonb_build_object('iptal_notu', v_not, 'child_id', v_alert.child_id, 'kanal', v_alert.kanal));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. save_alert_rules(p jsonb) returns void — owner/admin (`org.settings`,
--    save_bulletin_settings İLE AYNI ilke — ayar ekranı, `attendance.alerts`
--    DEĞİL). Payload org'un TAM kural listesidir (PUT semantiği, gerekçe
--    dosya başında). Alan-alan fail-closed doğrulama TÜM dizi üzerinde
--    ÖNCE tamamlanır, uygulama (insert/update/pasifleştirme) SONRA tek
--    turda yapılır — kısmi yazma YOK (herhangi bir öğe reddedilirse
--    fonksiyon hiçbir iz bırakmadan geri sarılır). `guncellenen`/
--    `pasiflesen` sayaçları YALNIZ GERÇEK değişiklikleri sayar (`is distinct
--    from` guard'ı, G23 M-3 dersi) — no-op ikinci çağrıda üç sayaç da 0
--    kalır, audit YAZILMAZ.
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
      -- EKLE. `attendance_alert_rules_tekil_idx` son sigortadır — ham 23505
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

  -- Tam no-op (üç sayaç da sıfır) -> audit YAZILMAZ (G23 M-3 dersi).
  if v_eklenen > 0 or v_guncellenen > 0 or v_pasiflesen > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'attendance_alert_rules.updated', 'organization', v_org,
            jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'pasiflesen', v_pasiflesen));
  end if;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. save_alert_template(p jsonb) returns void — owner/admin
--    (`org.settings`), org × tip tekil upsert. [D6] Bilinmeyen belirteç
--    reddi bu RPC'nin çekirdeğidir: resmî yazının öngörülebilirliği —
--    yönetici imzalayacağı metnin hangi alanlarla dolacağını bilmelidir,
--    serbest belirteç render'da boş/kırık metin üretirdi. ⚠ İzinli belirteç
--    listesi `packages/shared/src/attendance-alerts.ts` ve EF-yerel
--    `render-sablon.ts` (Görev 3b) ile ELLE SENKRON İKİLİDİR — bu iki dosya
--    burada henüz YOKTUR (Görev 3b'nin işi); üç adres birlikte değişmelidir.
--    İçerik METNİ audit'e YAZILMAZ (veri minimizasyonu); içerik değişmediyse
--    audit da YAZILMAZ.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_alert_template(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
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

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — tip.
  if v_tip is null or v_tip not in ('sms', 'resmi_yazi') then
    raise exception 'gecersiz_girdi';
  end if;

  -- icerik: string + trim sonrası boş değil + uzunluk (DB CHECK'in aynası,
  -- kırpma YOK — reddet). tip'e göre üst sınır sms=500 / resmi_yazi=5000.
  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := trim(p->>'icerik');
  if v_icerik = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_max_len := case when v_tip = 'sms' then 500 else 5000 end;
  if length(v_icerik) > v_max_len then
    raise exception 'gecersiz_girdi';
  end if;

  -- [D6] Bilinmeyen belirteç reddi — KAPALI liste, tip'e göre.
  v_allowed := case when v_tip = 'sms'
    then array['[Öğrenci Adı]', '[Gün Sayısı]', '[Okul Adı]', '[Sınıf]']
    else array['[Öğrenci Adı]', '[Gün Sayısı]', '[Okul Adı]', '[Sınıf]', '[Veli Adı]', '[Devamsızlık Tarihleri]', '[Tarih]', '[Kampüs Adı]', '[Müdür Adı]']
  end;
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
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (üç RPC) — 20260815130000:923-926 biçimi AYNEN. `service_role`
-- EKLENMEZ: üç RPC'yi de Edge Function ÇAĞIRMAZ (Görev 3b'nin EF'i
-- `attendance_alerts`'a service_role ile DOĞRUDAN yazar; iptal/ayar yolları
-- istemciden RPC ile gider — 20260815130000:916-920 AYNI gerekçe).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.cancel_attendance_alert(jsonb) from public;
revoke execute on function public.cancel_attendance_alert(jsonb) from anon;
revoke execute on function public.cancel_attendance_alert(jsonb) from authenticated;
grant  execute on function public.cancel_attendance_alert(jsonb) to authenticated;

revoke execute on function public.save_alert_rules(jsonb) from public;
revoke execute on function public.save_alert_rules(jsonb) from anon;
revoke execute on function public.save_alert_rules(jsonb) from authenticated;
grant  execute on function public.save_alert_rules(jsonb) to authenticated;

revoke execute on function public.save_alert_template(jsonb) from public;
revoke execute on function public.save_alert_template(jsonb) from anon;
revoke execute on function public.save_alert_template(jsonb) from authenticated;
grant  execute on function public.save_alert_template(jsonb) to authenticated;
