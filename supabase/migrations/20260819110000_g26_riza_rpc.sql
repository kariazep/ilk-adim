-- G26 Bölüm 4 Görev 2 — `set_consent` yeni tanımı: IP + aktif sürüm + çift-
-- kaynak kapatma. Kaynak: docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:34-40
-- ("onay tarihi, IP" + "metin sürümü tutulsun; metin değişirse yeni rıza
-- gerekir") + docs/plans/26-kvkk-riza.md:131 (Görev 2). Ön koşul: Görev 1
-- commit'i (20260819100000_g26_riza_sema.sql — `legal_texts` tablosu +
-- `consents.ip` kolonu) dalda.
--
-- Bu migration ÜÇ işi kapatır:
--   1. IP kaydedilmiyordu — artık PostgREST `request.headers` GUC'undan
--      `x-forwarded-for` ilk değeriyle GRANT anında yazılır.
--   2. Metin sürümü değişince yeniden onay YOKTU (istemciden sabit
--      `ACTIVE_TEXT_VERSION='v0-taslak'` geliyordu, açık satır varken farklı
--      sürümle grant gelirse hiçbir şey olmuyordu) — artık sürüm sunucuda
--      `legal_texts`'ten okunur; açık satırın sürümü aktif sürümden farklıysa
--      AYNI transaction'da önce eski satır kapatılır, sonra yenisi açılır.
--   3. Çift kaynak (G08'in "EN KRİTİK"i) — `children.photo_consent` iki
--      yerden yazılıyordu: `set_consent` (consents ile senkron) VE
--      `upsert_child_with_guardians` (consents'e HİÇ dokunmadan). İkincisi
--      artık `consents`'e de yazar.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `legal_texts` şemasına DOKUNULMAZ (Görev 1).
--   * `consents` tablosuna kolon EKLENMEZ.
--   * `children.photo_consent` kolonu KALDIRILMAZ — senkron kopya olarak
--     kalır (kanonik kaynak `consents`).
--   * `applications`a DOKUNULMAZ (Görev 3 — enroll_application'ın rıza
--     taşıması ayrı görev).
--   * Veli dalı (parent-portal rıza akışı) EKLENMEZ (Görev 4).
--   * ÜÇ KAPI (abonelik/özellik) `set_consent`/`get_stale_consents`'e
--     EKLENMEZ — KVKK yükümlülüğü çekirdek yasal zorunluluktur
--     (20260804110000_consents.sql:7-12 gerekçesi AYNEN).
--
-- ⚠ İMZA DEĞİŞİYOR: `p_text_version` parametresi kalkıyor → argüman listesi
-- değişiyor → `create or replace` ESKİ 6-parametreli fonksiyonu SİLMEZ,
-- yanına ikinci bir aşırı-yükleme (overload) koyar (PostgREST'te belirsizlik
-- + "ölü kapı"). Bu yüzden İLK adım açık `drop function`.
--
-- GERİ ALMA (ters sırada):
--   drop function if exists public.get_stale_consents(uuid);
--   drop function if exists public.set_consent(uuid, text, uuid, text, boolean);
--   set_consent ÖNCEKİ (6 parametreli) tanımı:
--     20260812140000_g20_lokasyon_yetki.sql:1291-1450 — oradan `create or
--     replace` ile geri yükle; ardından 20260804110000_consents.sql:251-252
--     grant satırlarını tekrarla.
--   upsert_child_with_guardians ÖNCEKİ tanımı:
--     20260814130000_g22_vasi_rpc.sql:63-440 — oradan `create or replace`
--     ile geri yükle (grant'lar 20260814130000:441-444).
--   frontend: apps/web/src/features/privacy/api.ts'te ACTIVE_TEXT_VERSION
--     sabitini ve iki rpc çağrısındaki p_text_version alanını geri koy.

drop function if exists public.set_consent(uuid, text, uuid, text, text, boolean);

-- ════════════════════════════════════════════════════════════════════
-- 1. set_consent — TABAN: 20260812140000_g20_lokasyon_yetki.sql:1291-1450
--    BİREBİR. Kapılar (org.admin rol kapısı, subject doğrulama, G20 lokasyon
--    kapısı, ÜÇ KAPI'sızlık, consents_tek_acik_uq TOCTOU sigortası,
--    children.photo_consent self-healing senkronu, v_is_duplicate audit
--    koşulu) AYNEN KORUNUR.
--
--    Değişiklikler (yalnız bunlar):
--    D1) p_text_version parametresi kalkar; alan-doğrulamadaki
--        "or p_text_version is null or trim(p_text_version) = ''" koşulu
--        silinir.
--    D2) IP okuma (rol kapısından SONRA, alan doğrulamadan/subject
--        doğrulamadan ÖNCE — kapıdan geçmeyen çağrı GUC bile okumasın) +
--        aktif sürüm okuma (subject doğrulamasından SONRA, grant/revoke
--        dallanmasından ÖNCE).
--    D3) GRANT dalının başına, mevcut insert'ten ÖNCE: açık satır VE sürümü
--        aktif sürümden farklıysa, AYNI transaction'da önce eski satır
--        revoke edilir (audit: consent.revoked, sebep=surum_degisikligi),
--        sonra normal grant akışı (temiz yoldan) devam eder.
--    D4) INSERT'e text_version (artık v_text_version) yanında ip=v_ip.
--    D5) Audit diff'lerinde p_text_version → v_text_version (grant ve revoke
--        dallarının ikisinde de).
--    D6) REVOKE dalı: yalnız p_text_version → v_text_version. update
--        consents set revoked_at satırına ip YAZILMAZ (GRANT anındaki ip
--        korunur — revoke kanıt üzerine yazmaz). `if not found then raise
--        exception 'gecersiz_durum'` AYNEN kalır.
--
--    IP semantiği — KARAR: consents.ip GRANT anındaki IP'dir. Revoke,
--    mevcut satırın ip'sini DEĞİŞTİRMEZ (grant kanıtı üzerine yazmak kanıtı
--    yok eder). Geri çekme izi audit_log'ta consent.revoked + actor_id
--    olarak durur. Kâğıt (channel='paper') kanalı bu RPC'den YAZILMAZ (RPC
--    hep 'panel').
-- ════════════════════════════════════════════════════════════════════

create or replace function public.set_consent(
  p_organization_id uuid,
  p_subject_type text,
  p_subject_id uuid,
  p_consent_type text,
  p_granted boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_consent_id uuid;
  v_now timestamptz := now();
  v_is_duplicate boolean := false;
  v_text_version text;
  v_ip inet;
  v_acik_id uuid;
  v_acik_surum text;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı: yetkisiz (ÜÇ KAPI'sız — yalnız rol kapısı) ─────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ⚠ ELLE SENKRON İKİLİ: aşağıdaki "aktif sürüm + IP + tek-açık-satır"
  --    bloğunun ikizi public.upsert_child_with_guardians içindedir (AYNI
  --    migration). Biri değişirse DİĞERİ DE değişmelidir; pgTAP
  --    22_consents.sql iki yolun ürettiği satır şeklinin AYNI olduğunu
  --    doğrular.
  --
  -- IP: PostgREST'in `request.headers` GUC'undan okunur. RPC PARAMETRESİ
  -- DEĞİLDİR (istemci parametreyle IP sahteleyebilirdi — kanıt değeri
  -- sıfırlanırdı). `x-forwarded-for` VİRGÜLLE ayrılmış zincirdir; İLK değer
  -- istemcidir (lottery-verify/index.ts:53-54 AYNEN).
  -- FAIL-OPEN: başlık yoksa/bozuksa/IP değilse `null` yazılır ve işlem
  -- DEVAM EDER. Gerekçe: IP bir kanıt zenginleştirmesidir; bir KVKK rıza
  -- yazımı, saldırganın kontrolündeki bir HTTP başlığı yüzünden ASLA
  -- başarısız olamaz. `when others` bilerek geniştir (bozuk JSON 22P02,
  -- bozuk inet 22P02, beklenmedik GUC biçimi …).
  begin
    v_ip := nullif(btrim(split_part(
              (current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'),
              ',', 1)), '')::inet;
  exception
    when others then
      v_ip := null;
  end;

  -- ── Alan doğrulama (kapıdan SONRA) ───────────────────────────────────
  if p_subject_id is null or p_consent_type is null or p_granted is null
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p_subject_type is null or p_subject_type not in ('child','guardian') then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Subject doğrulama: AYNI org'da var mı (yoksa bulunamadi — yanlış
  --    org'un id'siyle çağrı da AYNI yola düşer, bilgi sızdırmaz) ───────
  if p_subject_type = 'child' then
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;

    -- G20 Faz 3b (U-B) — lokasyon kapısı: yalnız child dalı (guardian dalında
    -- lokasyon YOK).
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org
        and location_id in (select public.current_location_ids(v_org))
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from guardians where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  end if;

  -- Aktif sürüm okuma (subject doğrulamasından SONRA, grant/revoke
  -- dallanmasından ÖNCE). legal_texts.consent_type consents.consent_type
  -- ile AYNI 3 değerli CHECK'i taşır (Görev 1) — doğrudan eşleşir, eşleme
  -- tablosu GEREKMEZ. İkinci anahtar `lt.id desc`'tir, `created_at` DEĞİL
  -- (Görev 1 incelemesi bulgusu): `yayinlandi_at` ve `created_at` ikisi de
  -- `default now()` taşır ve Postgres'te `now()` transaction boyunca
  -- SABİTTİR — aynı transaction'da doğan iki satırda `created_at` de eşit
  -- olur, tie-break etmez. `id` keyfi ama kararlıdır.
  select lt.surum into v_text_version
  from legal_texts lt
  where lt.organization_id = v_org
    and lt.consent_type = p_consent_type
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  -- Geçiş dönemi fallback: org henüz metin yayımlamadıysa eski istemci
  -- sabitiyle AYNI değer yazılır (kanıt zinciri kopmasın). Karar:
  -- docs/plans/26-kvkk-riza.md D3.
  v_text_version := coalesce(v_text_version, 'v0-taslak');

  if p_granted then
    -- Mevcut AÇIK satırı ve sürümünü oku (tek-açık-satır değişmezi gereği
    -- en fazla 1).
    select c.id, c.text_version into v_acik_id, v_acik_surum
    from consents c
    where c.organization_id = v_org
      and c.subject_type = p_subject_type
      and c.subject_id = p_subject_id
      and c.consent_type = p_consent_type
      and c.granted = true
      and c.revoked_at is null;

    -- ⚠ SIRA ŞARTI (BAĞLAYICI): açık satır VAR ve sürümü AKTİF sürümden
    --    FARKLIYSA, AYNI transaction içinde ÖNCE eski satır KAPATILIR, SONRA
    --    yenisi eklenir. `consents_tek_acik_uq` kısmi unique index'i
    --    IMMEDIATE'tir (deferrable DEĞİL) — ters sırada (önce insert) iki
    --    açık satır anlık olarak var olur ve 23505 patlar.
    if v_acik_id is not null and v_acik_surum is distinct from v_text_version then
      update consents set revoked_at = v_now where id = v_acik_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type', p_consent_type,
                                 'text_version', v_acik_surum,
                                 'sebep', 'surum_degisikligi'));
      v_acik_id := null;   -- artık açık satır yok; aşağıdaki INSERT temiz yola girer
    end if;

    -- ══ GRANT: yeni satır — tarihçe korunur, mevcut açık satır(lar)
    --    KAPATILMAZ (§7.2c: "ne zaman rıza verildi" izi silinmez). AYNI
    --    dörtlü için zaten AÇIK bir satır varsa (consents_tek_acik_uq
    --    ihlali — çift tıklama/ağ tekrarı) İDEMPOTENT: yeni satır EKLENMEZ,
    --    audit YAZILMAZ, MEVCUT açık satırın id'si döner. ═════════════════
    begin
      insert into consents (
        organization_id, subject_type, subject_id, consent_type, text_version,
        granted, granted_by, channel, granted_at, ip
      ) values (
        v_org, p_subject_type, p_subject_id, p_consent_type, v_text_version,
        true, auth.uid(), 'panel', v_now, v_ip
      )
      returning id into v_consent_id;
    exception
      when check_violation then
        raise exception 'gecersiz_girdi';
      when unique_violation then
        -- TOCTOU sigortası (Aşama 11 unique-index dersi AYNEN): yukarıdaki
        -- INSERT ile bu SELECT arasında eşzamanlı ikinci bir grant araya
        -- girmiş olabilir; consents_tek_acik_uq gerçek sigorta, biz onu
        -- MEVCUT açık satırın id'sini döndürerek yutuyoruz.
        v_is_duplicate := true;
        select id into v_consent_id
        from consents
        where organization_id = v_org
          and subject_type = p_subject_type
          and subject_id = p_subject_id
          and consent_type = p_consent_type
          and granted = true
          and revoked_at is null;
    end;

    if v_consent_id is null then
      -- Savunmacı: unique_violation yakalandı ama açık satır artık yok
      -- (kuramsal — aynı transaction'da revoke ile yarışan bir ikinci grant
      -- gibi son derece nadir bir sıralama). Sessizce NULL dönmek yerine
      -- görünür bir hata.
      raise exception 'gecersiz_durum';
    end if;

    -- children.photo_consent AYNI transaction'da senkron (§7.2c: iki yazma
    -- yolu YOK — yalnız subject_type='child' + consent_type='photo').
    -- BİLİNÇLİ OLARAK `v_is_duplicate` KOŞULUNUN DIŞINA taşındı (audit
    -- insert'in AKSİNE): idempotent (çift tıklama/yarış) yolda da
    -- KOŞULSUZ çalışır — SELF-HEALING'dir (bkz. 20260804110000/Devir Notu 1).
    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = true where id = p_subject_id and organization_id = v_org;
    end if;

    if not v_is_duplicate then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
              jsonb_build_object('consent_type', p_consent_type, 'text_version', v_text_version));
    end if;
  else
    -- ══ REVOKE: (organization_id, subject_type, subject_id, consent_type)
    --    dörtlüsü için AÇIK (granted=true, revoked_at is null) satır
    --    kapatılır — yeni granted=false satırı YAZILMAZ. `returning ...
    --    into v_consent_id` SKALER hedefe birden fazla satır dönerse
    --    PL/pgSQL P0003 fırlatır; bu yüzden GÜVENLİ olması
    --    consents_tek_acik_uq'nun "en fazla TEK açık satır" değişmezine
    --    DAYANIR. `ip` YAZILMAZ (revoke, grant anındaki ip'yi
    --    DEĞİŞTİRMEZ). ═══════════════════════════════════════
    update consents
    set revoked_at = v_now
    where organization_id = v_org
      and subject_type = p_subject_type
      and subject_id = p_subject_id
      and consent_type = p_consent_type
      and granted = true
      and revoked_at is null
    returning id into v_consent_id;

    if not found then
      raise exception 'gecersiz_durum';
    end if;

    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = false where id = p_subject_id and organization_id = v_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.revoked', 'consent', v_consent_id,
            jsonb_build_object('consent_type', p_consent_type, 'text_version', v_text_version));
  end if;

  return v_consent_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. upsert_child_with_guardians — TABAN: 20260814130000_g22_vasi_rpc.sql:
--    63-440 BİREBİR (tek karakter değişmedi — yalnız aşağıya yeni bir blok
--    EKLENDİ). Eklenen blok: children INSERT/UPDATE + child.created/
--    child.updated audit'lerinden SONRA, guardian döngüsünden ÖNCE.
--
--    ⚠ `set_consent` RPC'si ÇAĞRILMAZ — mantık INLINE yazılır. İki teknik
--    gerekçe:
--    1) set_consent'in child dalı G20 lokasyon kapısı çalıştırır; upsert'in
--       CREATE dalında lokasyon kapısı BİLİNÇLİ olarak yoktur (yeni satırın
--       lokasyonu set_location_default trigger'ından gelir) — çağırmak
--       yeni çocuk oluşturmayı kırardı.
--    2) set_consent'in revoke yolu açık satır yoksa gecersiz_durum FIRLATIR;
--       photo_consent=false ile çocuk oluşturmak (yaygın durum) her
--       seferinde patlardı.
--
--    Kapı uyumu — teyit edildi, gevşetme YOK: upsert kapısı child.create =
--    [owner, admin] (packages/shared/src/permissions.ts:16), set_consent
--    kapısı org.admin = [owner, admin] (:141) — birebir aynı küme. Rıza
--    yazma yetkisi genişlemiyor.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.upsert_child_with_guardians(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_child_id uuid := nullif(p->>'child_id', '')::uuid;
  v_child jsonb := coalesce(p->'child', '{}'::jsonb);
  v_guardians jsonb := coalesce(p->'guardians', '[]'::jsonb);
  v_is_create boolean;

  v_first text := trim(coalesce(v_child->>'first_name', ''));
  v_last text := trim(coalesce(v_child->>'last_name', ''));
  v_birth_date_text text := v_child->>'birth_date';
  v_birth_date date;
  v_gender text := nullif(trim(coalesce(v_child->>'gender', '')), '');
  v_class_id uuid := nullif(v_child->>'class_id', '')::uuid;
  v_status text := nullif(trim(coalesce(v_child->>'status', '')), '');
  v_photo_consent boolean := coalesce((v_child->>'photo_consent')::boolean, false);

  v_guardian_count int;
  v_primary_count int;
  v_legal_count int;
  v_max_children int;
  v_child_count int;

  v_g jsonb;
  v_g_id uuid;
  v_g_full_name text;
  v_g_phone text;
  v_g_phone_norm text;
  v_g_email text;
  v_g_relation text;
  v_g_is_primary boolean;
  v_g_can_pickup boolean;
  v_g_is_emergency boolean;
  v_g_is_legal boolean;
  v_g_receives_notifications boolean;
  v_g_emergency_priority int;
  v_g_notes text;
  v_g_address text;
  v_g_court_date date;
  v_g_court_no text;
  v_g_court_name text;
  v_child_guardian_id uuid;
  v_seen_guardian_ids uuid[] := '{}';

  -- G26 Bölüm 4 Görev 2 — çift-kaynak kapatma bloğunun yerel değişkenleri
  -- (bkz. gövde içindeki blok, ELLE SENKRON İKİLİ: public.set_consent).
  v_text_version text;
  v_ip inet;
  v_acik_id uuid;
  v_acik_surum text;
  v_yeni_consent_id uuid;
begin
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  v_is_create := v_child_id is null;

  -- (a) class_id verildiyse aynı org'a ait olmalı.
  if v_class_id is not null and not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- (b) UPDATE modunda hedef çocuk GERÇEKTEN bu org'a ait olmalı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3b (U-B) — lokasyon kapısı: YALNIZ UPDATE dalı (mevcut çocuğun
  -- lokasyonu); CREATE dalına dokunulmadı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
      and location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_first = '' or v_last = '' or coalesce(v_birth_date_text, '') = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_birth_date := v_birth_date_text::date;

  v_status := coalesce(v_status, 'active');
  if v_status not in ('active','on_leave','graduated','left') then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (d) — küme doğrulaması genişledi: mevcut "tam 1 birincil" +
  -- YENİ "en az 1 yasal temsilci". check_guardian_invariants_trg'in commit
  -- anında ZATEN zorunlu kılacağı kuralın RPC girdi kapısındaki ERKEN
  -- yansıması — yazmadan ÖNCE reddeder, deferred trigger'a bel bağlamaz
  -- (KIRMIZI ÖNCELİK, bkz. migration başlığı).
  select count(*),
         count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
         count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
  into v_guardian_count, v_primary_count, v_legal_count
  from jsonb_array_elements(v_guardians) as g;

  if v_guardian_count = 0 or v_primary_count <> 1 or v_legal_count = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 fix turu 1 (Opus Minor 3 — kontrolör: KIRMIZI ÖNCELİK'i
  -- yeniden açma riski): payload içinde AYNI guardian_id VEYA AYNI
  -- normalize telefonla iki öğe varsa, aşağıdaki yazma döngüsü ikinciyi
  -- BİRİNCİNİN ÜZERİNE yazar (`on conflict (child_id, guardian_id)`) —
  -- yukarıdaki öğe-sayısı kapısı bunu YAKALAYAMAZ (2 "farklı" öğe sanıp
  -- primary/legal saymışken, gerçekte yazılan satır sayısı daha AZ olabilir;
  -- döngüde SON işlenen öğe kazanır, ilk öğenin primary/legal biti
  -- kaybolabilir — tam da KIRMIZI ÖNCELİK'in commit-anı çökme türü). Yazmadan
  -- ÖNCE, iki ayrı mükerrer sınaması (guardian_id / normalize telefon).
  if exists (
    select 1 from (
      select nullif(g->>'guardian_id', '')::uuid as gid
      from jsonb_array_elements(v_guardians) as g
      where nullif(g->>'guardian_id', '') is not null
      group by nullif(g->>'guardian_id', '')::uuid
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from (
      select regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g') as norm_phone
      from jsonb_array_elements(v_guardians) as g
      group by regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g')
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (a) — relation beyaz-listesine 'babaanne' eklendi.
  if exists (
    select 1 from jsonb_array_elements(v_guardians) as g
    where trim(coalesce(g->>'full_name', '')) = ''
       or trim(coalesce(g->>'phone', '')) = ''
       or coalesce(g->>'relation', '') not in ('anne','baba','anneanne','babaanne','dede','vasi','diger')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (b+c) — yeni alan doğrulaması, YAZMADAN ÖNCE (ÜÇ KAPI/save_
  -- driver girdi-doğrulama üslubu AYNEN — 20260813120000_g21_sofor_rpc.sql:
  -- 266-323: tarih HAM 22007/22008 sızdırmadan begin/exception ile yakalanır).
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    if v_g->>'emergency_priority' is not null and trim(v_g->>'emergency_priority') <> '' then
      begin
        v_g_emergency_priority := trim(v_g->>'emergency_priority')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_g_emergency_priority <= 0 then
        raise exception 'gecersiz_girdi';
      end if;
    end if;

    if v_g->>'notes' is not null and length(v_g->>'notes') > 500 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_g->>'address' is not null and length(v_g->>'address') > 300 then
      raise exception 'gecersiz_girdi';
    end if;

    -- (c) Vasi kapısı: relation='vasi' olan öğede mahkeme üçlüsü ZORUNLU.
    if coalesce(v_g->>'relation', '') = 'vasi' then
      v_g_court_no := nullif(trim(coalesce(v_g->>'court_decision_no', '')), '');
      v_g_court_name := nullif(trim(coalesce(v_g->>'court_name', '')), '');
      if nullif(trim(coalesce(v_g->>'court_decision_date', '')), '') is null
         or v_g_court_no is null or v_g_court_name is null then
        raise exception 'gecersiz_girdi';
      end if;
      if length(v_g_court_no) > 60 or length(v_g_court_name) > 120 then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_g_court_date := (v_g->>'court_decision_date')::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  -- NOT (hakemlik düzeltmesi — bkz. rapor): aktif/trialing abonelik satırı
  -- HİÇ YOKSA (cancelled/past_due/hiç abonelik) sorgu 0 satır döndürür ve
  -- v_max_children NULL kalırdı — bu, "gerçek plan.max_children değeri
  -- NULL (enterprise=sınırsız)" durumuyla AYNI görünüyordu, yani limit
  -- kontrolü tamamen ATLANIYORDU (fail-open, teknik-mimari §6.3'ün "aktif
  -- abonelik var mı? (yok→402)" adımıyla ve kalıcı fail-closed dersiyle
  -- çelişiyordu). Düzeltme: PL/pgSQL'in FOUND özel değişkeni ile "satır
  -- hiç bulunamadı" ile "satır bulundu ama max_children sütunu NULL"
  -- ayrıştırılıyor — yalnız İKİNCİSİ sınırsız sayılıyor.
  if v_is_create then
    -- Aşama 13 Görev 10 — advisory lock (yarış penceresi sigortası, bkz.
    -- migration başlığındaki gerekçe). Limit kontrolünden VE abonelik
    -- sorgusundan ÖNCE alınır: her ikisi de aynı serileştirilmiş bölgenin
    -- parçası (abonelik satırı da teorik olarak eşzamanlı değişebilir).
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

    select pl.max_children into v_max_children
    from subscriptions s
    join plans pl on pl.code = s.plan_code
    where s.organization_id = v_org and s.status in ('active','trialing')
    limit 1;

    if not found then
      raise exception 'abonelik_yok';
    end if;

    if v_max_children is not null then
      select count(*) into v_child_count
      from children
      where organization_id = v_org and deleted_at is null and status = 'active';

      if v_child_count >= v_max_children then
        raise exception 'cocuk_limiti';
      end if;
    end if;

    insert into children (
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent
    )
    returning id into v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.created', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  else
    update children set
      class_id = v_class_id,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent
    where id = v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.updated', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  end if;

  -- ══════════════════════════════════════════════════════════════════════
  -- G26 Bölüm 4 Görev 2 — ÇİFT KAYNAK KAPANDI. Bu noktaya kadar
  -- children.photo_consent yazıldı (senkron KOPYA — kanonik kaynak DEĞİL).
  -- Kanonik kaynak `consents`; buradan sonra o da yazılır.
  -- ⚠ ELLE SENKRON İKİLİ: ikizi public.set_consent'tedir (AYNI migration).
  --    Biri değişirse DİĞERİ DE değişmelidir; pgTAP 22_consents.sql iki
  --    yolun ürettiği satır şeklinin AYNI olduğunu doğrular.
  -- ⚠ set_consent RPC'si ÇAĞRILMAZ — gerekçe migration başlığındaki iki
  --    madde (lokasyon kapısı + no-op güvenli revoke gereksinimi).
  -- ══════════════════════════════════════════════════════════════════════
  begin
    v_ip := nullif(btrim(split_part(
              (current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'),
              ',', 1)), '')::inet;
  exception
    when others then
      v_ip := null;
  end;

  select lt.surum into v_text_version
  from legal_texts lt
  where lt.organization_id = v_org
    and lt.consent_type = 'photo'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  v_text_version := coalesce(v_text_version, 'v0-taslak');

  select c.id, c.text_version into v_acik_id, v_acik_surum
  from consents c
  where c.organization_id = v_org and c.subject_type = 'child'
    and c.subject_id = v_child_id and c.consent_type = 'photo'
    and c.granted = true and c.revoked_at is null;

  if v_photo_consent then
    -- Sürüm değiştiyse: ÖNCE kapat, SONRA aç (consents_tek_acik_uq IMMEDIATE).
    if v_acik_id is not null and v_acik_surum is distinct from v_text_version then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'sebep','surum_degisikligi'));
      v_acik_id := null;
    end if;

    if v_acik_id is null then
      insert into consents (organization_id, subject_type, subject_id, consent_type,
                            text_version, granted, granted_by, channel, granted_at, ip)
      values (v_org,'child',v_child_id,'photo',v_text_version,true,auth.uid(),'panel',now(),v_ip)
      returning id into v_yeni_consent_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_yeni_consent_id,
              jsonb_build_object('consent_type','photo','text_version',v_text_version,
                                 'kaynak','upsert_child'));
    end if;
    -- v_acik_id doluysa (aynı sürüm, zaten açık): İDEMPOTENT — satır/audit YAZILMAZ.
  else
    -- ⚠ NO-OP GÜVENLİ REVOKE: açık satır yoksa HATA YOK (set_consent'in
    --    'gecersiz_durum' sözleşmesinden BİLİNÇLİ FARK — çocuk oluşturma
    --    photo_consent=false ile normal ve sık bir durumdur).
    if v_acik_id is not null then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'kaynak','upsert_child'));
    end if;
  end if;

  -- G22 Faz 2 (e) — İKİ GEÇİŞ yazma sırası: UPDATE modunda bağ upsert
  -- döngüsünden ÖNCE TÜM mevcut bağlar is_primary=false'a çekilir —
  -- child_guardians_tek_birincil_idx IMMEDIATE (deferred DEĞİL) olduğundan,
  -- "eski birincili kapat, yeni birincili aç" ara adımlarında iki true satır
  -- ASLA aynı anda var olmaz (aşağıdaki döngü payload'daki TEK birincili
  -- kurar — yukarıdaki v_primary_count=1 doğrulaması bunu garantiler).
  -- G22 Faz 2 fix turu 1 (Opus Minor 6): `and is_primary` eklendi — zaten
  -- false olan satırları gereksiz yere UPDATE etmemek için (aksi halde her
  -- çağrıda TÜM bağlar için gereksiz yeni satır sürümü + trigger olayı
  -- üretilirdi; davranış AYNI, yalnız verimlilik).
  if not v_is_create then
    update child_guardians set is_primary = false where child_id = v_child_id and is_primary;
  end if;

  -- ── Veliler: çözüm + bağ upsert ─────────────────────────────────────
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    v_g_id := nullif(v_g->>'guardian_id', '')::uuid;
    v_g_full_name := trim(coalesce(v_g->>'full_name', ''));
    v_g_phone := trim(coalesce(v_g->>'phone', ''));
    v_g_email := nullif(trim(coalesce(v_g->>'email', '')), '');
    v_g_relation := v_g->>'relation';
    v_g_is_primary := coalesce((v_g->>'is_primary')::boolean, false);
    v_g_can_pickup := coalesce((v_g->>'can_pickup')::boolean, true);
    v_g_is_emergency := coalesce((v_g->>'is_emergency_contact')::boolean, false);
    v_g_is_legal := coalesce((v_g->>'is_legal_representative')::boolean, false);
    v_g_receives_notifications := coalesce((v_g->>'receives_notifications')::boolean, true);
    v_g_emergency_priority := nullif(trim(coalesce(v_g->>'emergency_priority', '')), '')::int;
    v_g_notes := nullif(trim(coalesce(v_g->>'notes', '')), '');
    v_g_address := nullif(trim(coalesce(v_g->>'address', '')), '');
    v_g_phone_norm := regexp_replace(v_g_phone, '\D', '', 'g');

    if v_g_id is not null then
      if not exists (
        select 1 from guardians where id = v_g_id and organization_id = v_org and deleted_at is null
      ) then
        raise exception 'gecersiz_girdi';
      end if;
      -- G22 Faz 2 fix turu 1 (Opus Kritik/Important 1 — kontrolör ruling'i):
      -- guardians PAYLAŞILAN kişi kaydıdır (kardeşler arası aynı veli aynı
      -- satırı kullanır) — öğe 'address' ANAHTARINI TAŞIYORSA güncellenir
      -- (anahtar YOKSA mevcut değer KORUNUR, kısmi patch semantiği — tam-
      -- değiştirme DEĞİL; bir kardeşin formunda adres alanı hiç gönderilmezse
      -- diğer kardeşin girdiği adresi SESSİZCE SİLMEZ).
      if v_g ? 'address' then
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    else
      -- Kardeş tekilleştirme: normalize telefonla ara, varsa YENİDEN KULLAN.
      select id into v_g_id from guardians
      where organization_id = v_org and deleted_at is null
        and regexp_replace(phone, '\D', '', 'g') = v_g_phone_norm
      limit 1;

      if v_g_id is null then
        insert into guardians (organization_id, full_name, phone, email, address)
        values (v_org, v_g_full_name, v_g_phone, v_g_email, v_g_address)
        returning id into v_g_id;
      elsif v_g ? 'address' then
        -- Telefonla YENİDEN KULLANILAN guardian için de AYNI kısmi-patch
        -- kuralı (yukarıdaki dal İLE AYNI gerekçe).
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    end if;

    v_seen_guardian_ids := v_seen_guardian_ids || v_g_id;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact,
      is_legal_representative, receives_notifications, emergency_priority, notes
    ) values (
      v_org, v_child_id, v_g_id, v_g_relation, v_g_is_primary, v_g_can_pickup, v_g_is_emergency,
      v_g_is_legal, v_g_receives_notifications, v_g_emergency_priority, v_g_notes
    )
    on conflict (child_id, guardian_id) do update set
      relation = excluded.relation,
      is_primary = excluded.is_primary,
      can_pickup = excluded.can_pickup,
      is_emergency_contact = excluded.is_emergency_contact,
      is_legal_representative = excluded.is_legal_representative,
      receives_notifications = excluded.receives_notifications,
      emergency_priority = excluded.emergency_priority,
      notes = excluded.notes
    returning id into v_child_guardian_id;

    -- G22 Faz 2 (h) — mahkeme üçlüsü: vasi öğede yazılır/güncellenir
    -- (document_path do-update listesine ALINMAZ — EF'in Faz 3'te finalize
    -- ettiği dosya yolu upsert'le EZİLMEZ); relation vasi DEĞİLSE ve bağın
    -- ESKİ bir court_orders satırı varsa SİLİNİR (tek kaynak tutarlılık —
    -- bir bağ vasi olmaktan çıkınca mahkeme kaydı YETİM KALMAZ).
    if v_g_relation = 'vasi' then
      v_g_court_date := (v_g->>'court_decision_date')::date;
      v_g_court_no := trim(v_g->>'court_decision_no');
      v_g_court_name := trim(v_g->>'court_name');

      insert into guardian_court_orders (
        organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name
      ) values (
        v_org, v_child_guardian_id, v_g_court_date, v_g_court_no, v_g_court_name
      )
      on conflict (child_guardian_id) do update set
        court_decision_date = excluded.court_decision_date,
        court_decision_no = excluded.court_decision_no,
        court_name = excluded.court_name;
    else
      -- G22 Faz 2 fix turu 1 (Opus Minor 7): organization_id yüklemi
      -- komşu ifadelerle (INSERT/upsert'in v_org kullanımı) TUTARLILIK
      -- için eklendi (child_guardian_id zaten PK-tekil olduğundan pratik
      -- davranışı DEĞİŞTİRMEZ, savunmacı netlik).
      delete from guardian_court_orders where child_guardian_id = v_child_guardian_id and organization_id = v_org;
    end if;
  end loop;

  -- UPDATE modunda: gönderilmeyen mevcut bağlar silinir (veli kaydı SİLİNMEZ).
  -- guardian_court_orders'ın bileşik FK'si `on delete cascade` olduğundan
  -- silinen bağın mahkeme kaydı da otomatik gider (Faz 1 şeması).
  if not v_is_create then
    delete from child_guardians
    where child_id = v_child_id
      and guardian_id <> all (v_seen_guardian_ids);
  end if;

  return v_child_id;
end;
$$;

-- G22 Faz 2 (i) — G09 dersi: PUBLIC ile anon/authenticated AYRI grantee'dir,
-- biri revoke edilince diğeri silinmez — üçü de açıkça revoke edilir, sonra
-- yalnız authenticated/service_role'e grant edilir (20260813120000_g21_
-- sofor_rpc.sql:561-580 kalıbı AYNEN). Yeniden tanım grant'ları düşürmez
-- ama house-style açık yazımdır — mevcut satırlar AYNEN kopyalanır.
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. get_stale_consents(p_organization_id uuid) — yeniden onay bekleyen
--    (açık ama sürümü artık aktif sürümden ESKİ) rızaların ÇALIŞMA LİSTESİ.
--    Ad/soyad DÖNDÜRMEZ — yalnız id'ler (veri minimizasyonu; Bölüm 2
--    maskeleme disiplini). Ekran (Görev 5) adları ayrı sorguyla çözer.
--    Bu yalnız bir ÇALIŞMA LİSTESİDİR — eski sürümlü rızalar GEÇERLİ kalır,
--    hiçbir kapı kilitlenmez. ÜÇ KAPI YOK — set_consent ile AYNI gerekçe
--    (20260804110000:7-12).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_stale_consents(p_organization_id uuid)
returns table (
  consent_id uuid,
  subject_type text,
  subject_id uuid,
  consent_type text,
  text_version text,
  aktif_surum text,
  granted_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;
  -- ÜÇ KAPI YOK — set_consent ile AYNI gerekçe (20260804110000:7-12).

  return query
  select c.id, c.subject_type, c.subject_id, c.consent_type, c.text_version,
         a.surum, c.granted_at
  from consents c
  left join lateral (
    select lt.surum from legal_texts lt
    where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1
  ) a on true
  where c.organization_id = v_org
    and c.granted = true
    and c.revoked_at is null
    and a.surum is not null                       -- metin hiç yayımlanmadıysa "eski" denemez
    and c.text_version is distinct from a.surum
  order by c.granted_at asc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. Grant'lar — `drop` grant'ları da götürdüğü için set_consent'in
--    grant bloğu ZORUNLU tekrar yazılır (20260804110000:251-252).
--    service_role set_consent'te KORUNUR (eski grant böyleydi — daraltma
--    bu görevin işi değil). get_stale_consents'te service_role YOK (hiçbir
--    EF çağırmaz).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.set_consent(uuid, text, uuid, text, boolean) from public;
revoke execute on function public.set_consent(uuid, text, uuid, text, boolean) from anon;
revoke execute on function public.set_consent(uuid, text, uuid, text, boolean) from authenticated;
grant  execute on function public.set_consent(uuid, text, uuid, text, boolean) to authenticated, service_role;

revoke execute on function public.get_stale_consents(uuid) from public;
revoke execute on function public.get_stale_consents(uuid) from anon;
revoke execute on function public.get_stale_consents(uuid) from authenticated;
grant  execute on function public.get_stale_consents(uuid) to authenticated;
