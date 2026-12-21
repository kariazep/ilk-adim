-- G26 Bölüm 4 Görev 4 — Veli self-servis rıza: `set_own_consent` RPC. Kaynak:
-- docs/plans/26-kvkk-riza.md Görev 4 + D2 (veli kendi çocuğunun rızasını
-- KENDİSİ verebilsin/geri çekebilsin — dar kapsam) + G08 bulgu #7 (Orta —
-- "veli rızayı portaldan kendisi veremiyor/geri çekemiyor, set_consent
-- owner/admin kilitli"). Ön koşul: Görev 1 (legal_texts), Görev 2 (set_consent
-- 5-parametre + IP/GUC + aktif sürüm + yeniden-onay ikizi), Görev 3 dalda.
--
-- NE YAPTIĞI: veli (guardian) kendi çocuğunun `photo`/`health_data`/
-- `kvkk_aydinlatma` rızasını KENDİSİ verir/geri çeker — dar kapsam,
-- set_consent'in KOPYASI DEĞİL, ayrı bir kapı zincirine sahip KARDEŞİ.
--
-- NE YAPMADIĞI (bağlayıcı sınır):
--   * `set_consent`e DOKUNULMAZ — imza/gövde/grant BİREBİR korunur, ayrı
--     dosyada (20260819110000) tanımlı, burada yalnız OKUNUR/kopyalanır.
--   * `consents` tablosunun şeması/RLS'i DEĞİŞMEZ — yazma yolu YALNIZ bu
--     DEFINER RPC (owner/admin yolu set_consent'te KALIR, ayrı kapı).
--   * teacher/accounting'e yazma yolu AÇILMAZ (aşağıdaki VELİ KİMLİĞİ
--     kapısı guardians satırı olmayan HERKESİ doğal olarak dışlar).
--   * `legal_texts`/`applications` DEĞİŞMEZ.
--
-- K1 (Opus kararı — AYRI RPC, set_consent'e veli dalı EKLENMEDİ) — üç kanıt:
--   1. `current_location_ids(p_org)` bir veli için HER ZAMAN BOŞ döner
--      (20260811100000_g20_lokasyon_temel.sql:150-154, "Veli kilidi" notu:
--      "parent BU FONKSİYONA GİRMEZ... ileride lokasyon koşulu eklenirse
--      veli hiçbir şey GÖREMEZ hale gelir"). set_consent'in child dalı bu
--      kapıyı KOŞULSUZ çalıştırır — veli dalı eklemek bu kapıyı role göre
--      koşullu yapmayı (Görev 2'nin en kritik satırını gevşetmeyi) gerektirirdi.
--   2. set_consent'in üst kapısı `role_can(current_role,'org.admin')`'dir;
--      veli için OR-dalı eklemek Görev 2 incelemesinde tek tek doğrulanan
--      7 değişmezin yeniden kanıtlanmasını gerektirirdi — sıfır kazanç,
--      yüksek regresyon riski.
--   3. Depo emsali birebir bu durum içindir: `create_kvkk_request` (veli) /
--      `resolve_kvkk_request` (owner/admin) RPC ÇİFTİ, aynı alan iki farklı
--      hedef kitle, aynı migration (20260805110000_veli_portali_rpc.sql:
--      135-232) — bu RPC AYNI kalıbı izler (kapı sırası aşağıda o dosyanın
--      143-161 satırlarından AYNEN alınmıştır).
--
-- K2 (Opus kararı — SAPMA, Fable onayına sunuldu) — üç rıza tipi de
-- `subject_type='child'` yazılır (guardian ÖZNESİNE DEĞİL):
--   1. Veli ekranı guardian-özneli satırları HİÇ okumuyor (fetchVeliRizalar,
--      apps/web/src/features/parent-portal/api.ts:488-496 —
--      `.eq('subject_type','child')`). Guardian öznesine yazsak veli
--      "Onayla"ya basar, ekranda hiçbir şey DEĞİŞMEZDİ.
--   2. Split-brain riski: personel ekranı /settings/privacy `kvkk_aydinlatma`'yı
--      child öznesine yazıyor (features/privacy/api.ts:6-9 — "Bu ekran
--      YALNIZ subject_type='child'"), Görev 3'ün enroll_application taşıması
--      da child öznesine yazıyor.
--   3. Guardian öznesine geçiş üç yazarın (fetchVeliRizalar + personel ekranı
--      + Görev 3 taşıması) birden değişmesini gerektirirdi — dar kapsamın
--      dışında. Karar kaydı: "aydınlatma öznesi child mı guardian mı" sorusu
--      ayrı bir normalizasyon kartına (Görev 7) devredildi. Bu görev MEVCUT
--      modele uyar, yeni bölünme yaratmaz.
--
-- K5 (aal2/G25 etkisi — keşfedildi, karta yazıldı): `mfa_aal2_kapisi`
-- RESTRICTIVE politikası `consents` dahil TÜM RLS'li tablolarda
-- `to authenticated` var (20260817110000:100-124). Bu RPC ETKİLENMEZ
-- (`security definer`, `postgres` olarak BYPASSRLS ile koşar — INSERT/UPDATE
-- politikaya takılmaz). Velinin OKUMASI (fetchVeliRizalar, doğrudan PostgREST
-- SELECT) — `parent` zorunlu-2FA rolü DEĞİLDİR; MFA kurmamış velide
-- `mfa_dogrulanmis_faktor_var()=false` → `not false`=true → politika geçer.
-- ⚠ BİLİNEN ASİMETRİ (yeni değil, bu görevde DÜZELTİLMEZ): MFA'yı gönüllü
-- kuran ve aal1 oturumunda olan bir veli RPC ile rıza YAZABİLİR ama
-- `consents`'i OKUYAMAZ (tüm veli-portalı okumaları için geçerli, G25'ten
-- beri var) — Görev 7 raporuna not düşülür.
--
-- GERİ ALMA:
--   drop function if exists public.set_own_consent(uuid, uuid, text, boolean);
--   (set_consent'e DOKUNULMADI — geri alınacak bir şey yok)
--   frontend: apps/web/src/features/parent-portal/api.ts (grantOwnConsent/
--     revokeOwnConsent) + messages.ts (rizalar.onaylaButonu/geriCekButonu/
--     onayBasarili/geriCekBasarili/geriCekOnay + mapRizaError) +
--     components/kvkk-karti.tsx değişikliklerini geri al.

create or replace function public.set_own_consent(
  p_org uuid, p_child uuid, p_consent_type text, p_granted boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
  v_text_version text;
  v_ip inet;
  v_acik_id uuid;
  v_acik_surum text;
  v_consent_id uuid;
  v_now timestamptz := now();
  v_is_duplicate boolean := false;
begin
  -- ── 1. Biçim ──────────────────────────────────────────────────────────
  if p_org is null or p_child is null or p_granted is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── 2. VELİ KİMLİĞİ (create_kvkk_request:143-147 kalıbı AYNEN) ─────────
  --    owner/admin/teacher/accounting BURAYA DÜŞER ve reddedilir (guardians
  --    satırları yok) — "teacher'a yazma yolu açılmaz" şartının DOĞAL
  --    karşılığı; ayrı bir rol kontrolü GEREKMEZ.
  select id into v_guardian_id from guardians
   where organization_id = p_org and user_id = auth.uid() and deleted_at is null;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- ── 3. ORG KORELASYONU (create_kvkk_request:147-158 Important-1 dersi
  --    AYNEN): current_guardian_child_ids() org-agnostiktir; aynı kullanıcı
  --    iki org'da veliyse p_child TEK BAŞINA yetmez — GERÇEKTEN p_org'a ait
  --    olduğu da doğrulanmalı (aksi halde org-B üzerinden org-A'nın çocuğu
  --    için org-B'ye rıza yazılabilirdi).
  --
  --    G26 Bölüm 4 Görev 7 (M8) — BİLİNÇLİ SÖZLEŞME FARKI: `set_consent`
  --    (owner/admin) var olmayan/başka org'un çocuğu için `bulunamadi`
  --    fırlatır; bu kapı AYNI durumda `yetkisiz` fırlatır. Davranış FARKLI
  --    ama DAHA GÜVENLİ — veliye "bu çocuk hiç yok" (bulunamadi) ile "bu
  --    çocuk var ama SENİN DEĞİL" (yetkisiz) ayrımını SIZDIRMAZ (aynı
  --    duruş create_kvkk_request'te de vardır). Bu, personel için doğru
  --    olan bir hata-kodu ayrımının veli için BİLEREK yassıltılmasıdır —
  --    SQL mantığı DEĞİŞMEZ, yalnızca bu yorum eklendi.
  if not exists (
    select 1 from children
    where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- ── 4. VELİLİK BAĞI ─────────────────────────────────────────────────
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- ── 5. TİP KISITI (dar kapsam) ─────────────────────────────────────
  --    ⚠ Üç tip de subject_type='child' öznesine yazılır (K2).
  if p_consent_type not in ('photo','health_data','kvkk_aydinlatma') then
    raise exception 'gecersiz_girdi';
  end if;

  -- ⚠ G20 LOKASYON KAPISI KOYULMAZ — current_location_ids(p_org) veli için
  --   HER ZAMAN BOŞ döner (Veli kilidi, 20260811100000:150-154); koymak bu
  --   fonksiyonu velinin ASLA geçemeyeceği bir kapıya çevirirdi (K1/madde 1).
  -- ⚠ ÜÇ KAPI KOYULMAZ — KVKK yükümlülüğü çekirdek yasal zorunluluktur,
  --   set_consent İLE AYNI gerekçe (20260804110000_consents.sql:7-12).

  -- ⚠ ELLE SENKRON DÖRTLÜ (BAĞLAYICI): aşağıdaki "aktif sürüm + IP + tek-
  --   açık-satır" bloğu 20260819110000_g26_riza_rpc.sql'deki set_consent
  --   gövdesinden (IP okuma ~124-140, aktif sürüm okuma ~177-195, GRANT
  --   dalı ~197-279, REVOKE dalı ~280-310) BİREBİR kopyalanmıştır — yalnız
  --   subject_type→'child', subject_id→p_child, organization_id→p_org
  --   sabitlemeleri ve subject_type her zaman 'child' olduğundan
  --   "p_subject_type='child' and p_consent_type='photo'" koşulunun
  --   "p_consent_type='photo'"ya sadeleşmesi DIŞINDA hiçbir satır değişmedi
  --   (task-4-report.md'de satır satır kanıtlanır). Dörtlünün diğer ikizleri:
  --   set_consent (aynı dosya), upsert_child_with_guardians (20260819110000)
  --   ve enroll_application (20260819120000). Biri değişirse DİĞER ÜÇÜ DE
  --   değişmelidir.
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
  where lt.organization_id = p_org
    and lt.consent_type = p_consent_type
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  v_text_version := coalesce(v_text_version, 'v0-taslak');

  if p_granted then
    -- Mevcut AÇIK satırı ve sürümünü oku (tek-açık-satır değişmezi gereği
    -- en fazla 1).
    select c.id, c.text_version into v_acik_id, v_acik_surum
    from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = p_consent_type
      and c.granted = true
      and c.revoked_at is null;

    -- ⚠ SIRA ŞARTI (BAĞLAYICI): açık satır VAR ve sürümü AKTİF sürümden
    --    FARKLIYSA, AYNI transaction içinde ÖNCE eski satır KAPATILIR, SONRA
    --    yenisi eklenir. `consents_tek_acik_uq` IMMEDIATE'tir (deferrable
    --    DEĞİL) — ters sırada iki açık satır anlık olarak var olur ve 23505
    --    patlar.
    if v_acik_id is not null and v_acik_surum is distinct from v_text_version then
      update consents set revoked_at = v_now where id = v_acik_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (p_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type', p_consent_type,
                                 'text_version', v_acik_surum,
                                 'sebep', 'surum_degisikligi'));
      v_acik_id := null;   -- artık açık satır yok; aşağıdaki INSERT temiz yola girer
    end if;

    -- ══ GRANT: yeni satır — tarihçe korunur. AYNI dörtlü için zaten AÇIK
    --    bir satır varsa (consents_tek_acik_uq ihlali — çift tıklama/ağ
    --    tekrarı) İDEMPOTENT: yeni satır EKLENMEZ, audit YAZILMAZ, MEVCUT
    --    açık satırın id'si döner. ═══════════════════════════════════════
    begin
      insert into consents (
        organization_id, subject_type, subject_id, consent_type, text_version,
        granted, granted_by, channel, granted_at, ip
      ) values (
        p_org, 'child', p_child, p_consent_type, v_text_version,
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
        where organization_id = p_org
          and subject_type = 'child'
          and subject_id = p_child
          and consent_type = p_consent_type
          and granted = true
          and revoked_at is null;
    end;

    if v_consent_id is null then
      -- Savunmacı: unique_violation yakalandı ama açık satır artık yok
      -- (kuramsal — son derece nadir bir sıralama). Sessizce NULL dönmek
      -- yerine görünür bir hata.
      raise exception 'gecersiz_durum';
    end if;

    -- children.photo_consent AYNI transaction'da senkron (yalnız
    -- consent_type='photo' — subject_type bu RPC'de HER ZAMAN 'child'
    -- olduğundan set_consent'teki "p_subject_type='child' and" koşulu
    -- BURADA sadeleşir). BİLİNÇLİ OLARAK `v_is_duplicate` KOŞULUNUN
    -- DIŞINA taşındı (audit insert'in AKSİNE): idempotent yolda da
    -- KOŞULSUZ çalışır — SELF-HEALING'dir (bkz. 20260804110000/Devir Notu 1).
    if p_consent_type = 'photo' then
      update children set photo_consent = true where id = p_child and organization_id = p_org;
    end if;

    if not v_is_duplicate then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (p_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
              jsonb_build_object('consent_type', p_consent_type, 'text_version', v_text_version,
                                 'kaynak', 'veli_self'));
    end if;
  else
    -- ══ REVOKE — ⚠ SÖZLEŞME FARKI (bilinçli, set_consent İLE AYNI davranış
    --    — açık satır yoksa gecersiz_durum): enroll_application/upsert'teki
    --    "no-op güvenli revoke" gerekçesi (toplu/otomatik yol) BURADA YOKTUR
    --    — veli ekranında "Geri Çek" butonu YALNIZ verilmiş bir rıza varken
    --    görünür (kvkk-karti.tsx), açık satır yokken bu RPC'ye revoke
    --    gelmesi ya bir istemci hatasıdır ya da eşzamanlı bir yarış;
    --    ikisinde de sessiz no-op YERİNE görünür bir hata tercih edilir.
    --    `ip` YAZILMAZ (revoke, grant anındaki ip'yi DEĞİŞTİRMEZ). ════════
    update consents
    set revoked_at = v_now
    where organization_id = p_org
      and subject_type = 'child'
      and subject_id = p_child
      and consent_type = p_consent_type
      and granted = true
      and revoked_at is null
    returning id into v_consent_id;

    if not found then
      raise exception 'gecersiz_durum';
    end if;

    if p_consent_type = 'photo' then
      update children set photo_consent = false where id = p_child and organization_id = p_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, auth.uid(), 'consent.revoked', 'consent', v_consent_id,
            jsonb_build_object('consent_type', p_consent_type, 'text_version', v_text_version,
                               'kaynak', 'veli_self'));
  end if;

  return v_consent_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Grant'lar — G09 üçlü-revoke dersi (20260813120000_g21_sofor_rpc.sql:
-- 561-580 kalıbı AYNEN) + 20260805110000 veli RPC biçimi. ⚠ service_role
-- EKLENMEZ — hiçbir Edge Function set_own_consent'i çağırmaz.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.set_own_consent(uuid, uuid, text, boolean) from public;
revoke execute on function public.set_own_consent(uuid, uuid, text, boolean) from anon;
revoke execute on function public.set_own_consent(uuid, uuid, text, boolean) from authenticated;
grant  execute on function public.set_own_consent(uuid, uuid, text, boolean) to authenticated;
