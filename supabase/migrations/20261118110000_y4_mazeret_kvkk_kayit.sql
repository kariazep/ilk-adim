-- 20261118110000_y4_mazeret_kvkk_kayit.sql — Y4-3 (Mazeret ve KVKK kayıtları): yöneticinin mazeret kaydı, rıza
-- kaydının kağıt kanalı ve yöneticinin KVKK talebi kaydı
--
-- Amaç: yerel Windows geçişinde velinin portaldan yaptığı üç iş yöneticinin kaydına dönüşür (Y4). Velinin kendi
-- yolları bu koşuda AYNEN kalır (veli portalı Y4-9 / Y4-10'da kalkar):
--   (1) create_absence_notice — yönetici dalı (F1): çağıran `org.admin` sahibiyse (owner / admin) velilik bağı
--       aranmaz. Girdi kuralları (tarih aralığı, geçmişe 30 gün, neden, açıklama uzunluğu) AYNEN; yönetici kaydında
--       p_document_path dolu gelirse `gecersiz_girdi`; çocuk bu okula ait + silinmemiş + kampüsü
--       current_location_ids(p_org) içinde değilse `yetkisiz`. Satır eklenir (audit `absence_notice.created` aynen)
--       ve AYNI işlemde resolve_absence_notice(p_org, <id>, true, null) çağrılır: durum `approved`, yoklama
--       `excused` (`present` gün değişmez). Sınıfsız çocukta `sube_atanmadi` yukarı fırlar ve hiçbir satır kalmaz.
--       Veli dalı davranışı aynen; öğretmen ve muhasebe `yetkisiz`. Velilik daraltmasındaki
--       `p_child not in (select public.current_guardian_child_ids())` ifadesi `not exists` biçimine çevrildi
--       (migration-not-in-guard bekçisi; işlev NULL döndürmediğinden davranış aynı, NULL gelseydi `not exists`
--       fail-closed kalır).
--   (2) record_kvkk_request — YENİ (F6): `org.privacy` sahibi yönetici, velinin KVKK talebini (silme / düzeltme)
--       velinin adına kaydeder. Kapılar sırasıyla: rol → `yetkisiz`; veli bu okulda ve silinmemiş değilse
--       `bulunamadi`; p_child doluysa bu okulda, silinmemiş ve child_guardians ile o veliye bağlı olmalı (değilse
--       `gecersiz_girdi`); p_type ('silme','duzeltme'), p_topic (boş ya da dört değerden biri), not en çok 1 000
--       karakter (aksi `gecersiz_girdi`); aynı veli + çocuk + tür için `bekliyor` talep varsa `zaten_var`. Talep
--       `bekliyor` doğar; audit `kvkk_request.created`, diff = {request_type, topic, child_id, kayit: 'yonetici'}
--       (not serbest metin olduğundan audit'e YAZILMAZ — create_kvkk_request ile aynı ilke).
--   (3) set_consent — kanal (F3): `insert into consents` satırında 'panel' → 'paper' (yöneticinin kaydettiği rıza
--       ıslak imzalı kağıt formdan girilir). Başka hiçbir satır değişmez; eski kayıtlar değişmez. Not: gövdedeki
--       "ELLE SENKRON İKİLİ" yorumunun ikizi upsert_child_with_guardians bu koşuda DEĞİŞMEZ ve 'panel' yazmaya
--       devam eder (kanal artık iki yolda farklıdır; pgTAP 22 / 71 bunu ölçer).
-- Kaynak: docs/superpowers/plans/y4-kartlar/y4-3-mazeret-kvkk-kayitlari.md (P1; lider kararları F1 / F3 / F6,
-- "Paketler arası arayüz").
--
-- YÖNTEM: create_absence_notice ve set_consent gövdeleri koşu başındaki yerel katalogdan (pg_get_functiondef) alındı,
-- yalnız kartın tarif ettiği bloklar değişti; imzalar, dönüş tipleri, SECURITY DEFINER, search_path, sahiplik ve ACL
-- değişmez (create or replace mevcut ACL'yi korur, bu iki işlev için grant / revoke YAZILMAZ). record_kvkk_request
-- YENİ işlevdir: G40 kuralı gereği üçlü revoke + `grant execute … to authenticated` yazılır. Yeni tablo, politika,
-- tetikleyici ya da indeks yoktur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — yeni işlev düşürülür; iki işlevin bu migration'dan önceki katalog gövdesi (birebir; içindeki
-- dosya:satır atıfları o tarihte yazılmıştır) yorum işaretleri kaldırılıp çalıştırılır; ACL create or replace ile
-- korunur.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- drop function if exists public.record_kvkk_request(uuid, uuid, uuid, text, text, text);
--
-- CREATE OR REPLACE FUNCTION public.create_absence_notice(p_org uuid, p_child uuid, p_from date, p_to date, p_reason text, p_description text, p_document_path text DEFAULT NULL::text)
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text := coalesce(public.current_role(p_org), '');
--   v_description text := trim(coalesce(p_description, ''));
--   v_notice_id uuid;
-- begin
--   -- ÜÇ KAPI 1: Rol — yalnız parent açabilir (kendi çocuğu, rol-özel daraltma
--   -- org-korelasyon guard'ından SONRA); owner/admin/teacher DAHİL başka
--   -- hiçbir rol bu kapıdan geçemez (brief: "parent ÜÇ KAPI (kendi çocuğu)").
--   if v_role <> 'parent' then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
--   -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
--   -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
--   -- reason_type 4-slug'dan biri, document_path yol-öneki (TASARIM KARARI 2).
--   if p_from is null or p_to is null or p_to < p_from then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if (p_to - p_from) > 29 then
--     raise exception 'gecersiz_girdi';
--   end if;
--   -- v1.1 G4 — İstanbul gün-sınırı (D3-G19 takip): current_date UTC'dir,
--   -- TR 00:00-03:00 penceresinde bir gün geride kalır. Yerleşik kalıp
--   -- (payments_overdue/consents/kura emsalleri) AYNEN:
--   if p_from < (now() at time zone 'Europe/Istanbul')::date - 30 then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if p_reason is null or p_reason not in ('hastalik', 'aile', 'seyahat', 'diger') then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if length(v_description) > 1000 then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if p_document_path is not null
--      and p_document_path not like (p_org::text || '/absence-notices/' || p_child::text || '/%')
--   then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
--   -- org-korelasyon deseni AYNEN — current_guardian_child_ids() org-agnostik
--   -- olduğundan TEK BAŞINA yetmez).
--   if not exists (
--     select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
--   ) then
--     raise exception 'yetkisiz';
--   end if;
--
--   -- Rol-özel daraltma: parent yalnız KENDİ çocuğu için talep açabilir.
--   if p_child not in (select public.current_guardian_child_ids()) then
--     raise exception 'yetkisiz';
--   end if;
--
--   insert into absence_notices (
--     organization_id, child_id, date_from, date_to, reason_type, description,
--     document_path, status, requested_by
--   ) values (
--     p_org, p_child, p_from, p_to, p_reason, v_description,
--     p_document_path, 'pending', auth.uid()
--   )
--   returning id into v_notice_id;
--
--   -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
--   -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
--   -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
--   insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--   values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
--           jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
--                               'date_from', p_from, 'date_to', p_to));
--
--   return v_notice_id;
-- end;
-- $function$;
--
-- set_consent: aşağıdaki yeni gövdenin BİREBİR aynısı, tek fark `insert into consents … values (…)` satırındaki
-- kanal değeri: `true, auth.uid(), 'paper', v_now, v_ip` yerine `true, auth.uid(), 'panel', v_now, v_ip`. Geri alma
-- için aşağıdaki create or replace bloğu bu tek değer 'panel' yapılarak çalıştırılır.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- (1) create_absence_notice — yönetici dalı (F1)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.create_absence_notice(p_org uuid, p_child uuid, p_from date, p_to date, p_reason text, p_description text, p_document_path text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_description, ''));
  v_notice_id uuid;
  v_yonetici boolean := false;
begin
  -- ÜÇ KAPI 1: Rol — iki dal. Y4-3 F1: `org.admin` sahibi (owner / admin)
  -- velilik bağı aranmadan kayıt açar; kayıt aşağıda AYNI işlemde onaylanır.
  -- Veli (parent) yalnız KENDİ çocuğu için talep açar (rol-özel daraltma
  -- org-korelasyon guard'ından SONRA). Öğretmen, muhasebe ve başka hiçbir rol
  -- bu kapıdan geçemez.
  if public.role_can(v_role, 'org.admin') then
    v_yonetici := true;
  elsif v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
  -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
  -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
  -- reason_type 4-slug'dan biri, document_path yol-öneki (TASARIM KARARI 2).
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if (p_to - p_from) > 29 then
    raise exception 'gecersiz_girdi';
  end if;
  -- v1.1 G4 — İstanbul gün-sınırı (D3-G19 takip): current_date UTC'dir,
  -- TR 00:00-03:00 penceresinde bir gün geride kalır. Yerleşik kalıp
  -- (payments_overdue/consents/kura emsalleri) AYNEN:
  if p_from < (now() at time zone 'Europe/Istanbul')::date - 30 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_reason is null or p_reason not in ('hastalik', 'aile', 'seyahat', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_description) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;
  -- Y4-3 F1: yönetici kaydında belge yükleme YOK.
  if v_yonetici and p_document_path is not null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_document_path is not null
     and p_document_path not like (p_org::text || '/absence-notices/' || p_child::text || '/%')
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_guardian_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_yonetici then
    -- Yönetici dalı: kampüs kapısı (set_consent child dalındaki lokasyon
    -- kapısıyla aynı kalıp).
    if not exists (
      select 1 from children where id = p_child and organization_id = p_org
        and location_id in (select public.current_location_ids(p_org))
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    -- Rol-özel daraltma: parent yalnız KENDİ çocuğu için talep açabilir.
    if not exists (
      select 1 from public.current_guardian_child_ids() as g(child_id) where g.child_id = p_child
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  insert into absence_notices (
    organization_id, child_id, date_from, date_to, reason_type, description,
    document_path, status, requested_by
  ) values (
    p_org, p_child, p_from, p_to, p_reason, v_description,
    p_document_path, 'pending', auth.uid()
  )
  returning id into v_notice_id;

  -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
  -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
  -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
          jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
                              'date_from', p_from, 'date_to', p_to));

  -- Y4-3 F1: yönetici kaydı tek adımda onaylı — AYNI işlemde resolve (durum
  -- approved, yoklama excused, present gün değişmez). Sınıfsız çocukta
  -- 'sube_atanmadi' yukarı fırlar ve yukarıdaki satırlar geri alınır.
  if v_yonetici then
    perform public.resolve_absence_notice(p_org, v_notice_id, true, null);
  end if;

  return v_notice_id;
end;
$function$;

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- (2) record_kvkk_request — YENİ (F6). Emsal: create_kvkk_request (kimlik kapısı yerine rol + veli kapısı).
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
create or replace function public.record_kvkk_request(
  p_org uuid,
  p_guardian uuid,
  p_child uuid,
  p_type text,
  p_note text,
  p_topic text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_request_id uuid;
begin
  -- Rol kapısı: KVKK yönetimi (rıza / hukuki metin / talep) `org.privacy`.
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;

  -- Veli kapısı: bu okulda ve silinmemiş (başka okulun velisi de aynı yola
  -- düşer — bilgi sızdırmaz).
  if not exists (
    select 1 from guardians where id = p_guardian and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'bulunamadi';
  end if;

  -- Çocuk kapısı — YALNIZ p_child doluysa: bu okulda, silinmemiş ve o veliye
  -- bağlı (p_child NULL ise talep velinin KENDİSİ hakkındadır).
  if p_child is not null and not exists (
    select 1 from children c
      join child_guardians cg on cg.child_id = c.id and cg.organization_id = p_org
     where c.id = p_child and c.organization_id = p_org and c.deleted_at is null
       and cg.guardian_id = p_guardian
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Girdi kapısı.
  if p_type is null or p_type not in ('silme','duzeltme') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_topic is not null and p_topic not in ('iletisim','kimlik','saglik','diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if length(coalesce(p_note, '')) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Mükerrer kilidi — create_kvkk_request ile aynı özne anahtarı (veli + çocuk
  -- + tür); `is not distinct from` p_child NULL iken kilidin çalışması için
  -- ZORUNLU.
  if exists (
    select 1 from kvkk_requests
     where organization_id = p_org
       and guardian_id = p_guardian
       and child_id is not distinct from p_child
       and request_type = p_type
       and status = 'bekliyor'
  ) then
    raise exception 'zaten_var';
  end if;

  insert into kvkk_requests (organization_id, guardian_id, child_id, request_type, note, topic)
  values (p_org, p_guardian, p_child, p_type, p_note, p_topic)
  returning id into v_request_id;

  -- Audit — `p_note` (serbest metin) YAZILMAZ; `kayit: 'yonetici'` talebin
  -- yönetici tarafından velinin adına kaydedildiğini ayırır.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'kvkk_request.created', 'kvkk_request', v_request_id,
          jsonb_build_object('request_type', p_type, 'topic', p_topic, 'child_id', p_child,
                             'kayit', 'yonetici'));

  return v_request_id;
end;
$function$;

revoke all on function public.record_kvkk_request(uuid, uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_kvkk_request(uuid, uuid, uuid, text, text, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- (3) set_consent — kanal 'panel' → 'paper' (F3); başka hiçbir satır değişmez.
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.set_consent(p_organization_id uuid, p_subject_type text, p_subject_id uuid, p_consent_type text, p_granted boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        true, auth.uid(), 'paper', v_now, v_ip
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
$function$;
