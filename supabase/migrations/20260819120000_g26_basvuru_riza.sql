-- G26 Bölüm 4 Görev 3 (D6) — kayıt/başvuru akışına rıza adımı. Kaynak:
-- docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:40 ("Kayıt/başvuru akışına
-- rıza adımı ekle") + docs/plans/26-kvkk-riza.md Görev 3 + karar defteri D6.
-- Ön koşul: Görev 1 (20260819100000_g26_riza_sema.sql — legal_texts + consents.ip)
-- ve Görev 2 (20260819110000_g26_riza_rpc.sql — set_consent yeni tanımı +
-- upsert_child_with_guardians'ın "aktif sürüm + IP + tek-açık-satır" ikizi)
-- dalda olmalı.
--
-- Bu migration ÜÇ işi kapatır:
--   1. `applications` tablosuna beş rıza kolonu eklenir (başvuru anındaki
--      BEYAN — kanıt niteliğinde, kanonik kaynak DEĞİL).
--   2. `save_application` yeni tanımı bu beş alanı yazar (yalnız 'save' dalı;
--      `consent_at` SUNUCUDA hesaplanır, istemciden gelmez).
--   3. `enroll_application` yeni tanımı, kayda dönüştürme anında başvurudaki
--      onayları `consents`e TAŞIR — subject_type='child', aktif sürüm
--      `legal_texts`ten okunur, channel/granted_at başvurudan gelir, ip NULL.
--
-- ⚠ ELLE SENKRON ÜÇLÜ: bu migration'daki `enroll_application` bloğu,
--   20260819110000_g26_riza_rpc.sql içindeki public.set_consent VE
--   public.upsert_child_with_guardians'taki "aktif sürüm + IP + tek-açık-satır"
--   bloklarının ÜÇÜNCÜ elle-senkron kopyasıdır. Biri değişirse ÜÇÜ DE
--   değişmelidir.
--
-- NE YAPMADIĞI (bağlayıcı sınır — bu görevin KAPSAMI DIŞI):
--   * `consents`/`legal_texts` ŞEMASINA dokunulmaz (Görev 1-2 teslim etti).
--   * `set_consent`/`upsert_child_with_guardians`'a dokunulmaz.
--   * Public/halka açık başvuru formu EKLENMEZ — form YALNIZ personel doldurur.
--   * Rıza kayıt ÖNKOŞULU DEĞİLDİR — hiçbir kutu işaretli değilse `consents`
--     satırı yazılmaz, kayıt normal tamamlanır (D6 kararı, kart §0).
--   * `consents.subject_type`'a 'application' EKLENMEZ — rıza her zaman
--     child/guardian öznesine yazılır.
--   * `consents.consent_type`/`channel` CHECK değerleri DEĞİŞMEZ (CLAUDE.md
--     enum kuralı) — `applications.consent_channel` `consents.channel` İLE
--     AYNI iki değeri (panel/paper) taşır, yeni değer EKLENMEZ.
--
-- GERİ ALMA (ters sırada):
--   enroll_application ÖNCEKİ tanımı: 20260814130000_g22_vasi_rpc.sql:458-643
--     (create or replace ile geri yükle; grant'lar :645-648)
--   save_application  ÖNCEKİ tanımı: 20260812120000_g20_lokasyon_rpc_damga.sql:550-801
--     (create or replace ile geri yükle; grant'lar 20260803140000_kura_islem_
--     rpc.sql:796-801)
--   alter table public.applications
--     drop constraint if exists applications_consent_channel_check,
--     drop column if exists consent_kvkk_aydinlatma,
--     drop column if exists consent_photo,
--     drop column if exists consent_health_data,
--     drop column if exists consent_channel,
--     drop column if exists consent_at;
--   frontend: packages/shared/src/lottery.ts (applicationSchema'nın dört
--     alanı) + apps/web/src/features/lottery/api.ts (saveApplication payload'ı
--     + APPLICATION_LIST_SELECT + toApplicationRow) + messages.ts (kvkkBaslik/
--     kvkkAciklama/dört alan/kanalSecenekleri) + application-form-dialog.tsx
--     ("KVKK Onayları" bölümü) + routes/lottery/applications.tsx
--     (dialogDefaultValues'taki dört alan) geri alınır.

-- ════════════════════════════════════════════════════════════════════
-- Adım 1 — applications rıza kolonları (KESİN ŞEMA — Opus kararı).
--
-- Kolon adları `consent_` + `consents.consent_type` değeri — eşleme
-- mekaniktir ('consent_' || tip), enroll_application üç tipi tek döngüde
-- işleyebilir. Bilerek `photo_consent` DEĞİL: `children.photo_consent` ile
-- karışmasın (o, consents'in senkron KOPYASI; bu, başvuru anındaki BEYAN).
--
-- `not null default false` — mevcut satırlar geriye dönük `false` alır; bu,
-- "rıza alınmadı" demektir ve DOĞRUDUR (gerçekten alınmamıştı). Backfill/
-- uydurma YOK.
--
-- `consent_channel` (panel|paper, D6): formu personel doldurur; veli kâğıt
-- form imzaladıysa kanıt niteliği farklıdır. consents.channel İLE AYNI iki
-- değer — consents CHECK'i DEĞİŞMEZ, yeni değer EKLENMEZ (CLAUDE.md enum
-- kuralı).
--
-- `consent_at` (nullable) — rızanın VERİLDİĞİ an. enroll_application bunu
-- consents.granted_at'e taşır; aksi hâlde granted_at KAYIT tarihi olurdu
-- (rıza anından aylar sonra) ve kanıt değeri düşerdi. Hiç onay yoksa null kalır.
--
-- `ip` kolonu EKLENMEZ — formu personel doldurur, personelin IP'si veri
-- sahibinin değildir; taşınan rıza satırlarında ip null kalır (Adım 3'te
-- açık karar).
--
-- location_id/RLS/grant DEĞİŞMEZ: applications grant'ı tablo-seviyesidir
-- (20260803110000_kura_sema.sql:220 `grant all on table public.applications, …`)
-- — kolon-bazlı grant YOKTUR, yeni kolonlar otomatik kapsanır (doğrulandı).
-- Yeni policy GEREKMEZ.
--
-- consents.subject_type'a 'application' EKLENMEZ — rıza her zaman child/
-- guardian öznesine yazılır (plan anti-pattern'i, kart §3.1).
-- ════════════════════════════════════════════════════════════════════

alter table applications
  add column consent_kvkk_aydinlatma boolean not null default false,
  add column consent_photo           boolean not null default false,
  add column consent_health_data     boolean not null default false,
  add column consent_channel         text not null default 'panel',
  add column consent_at              timestamptz;

alter table applications
  add constraint applications_consent_channel_check
    check (consent_channel in ('panel','paper'));

-- ════════════════════════════════════════════════════════════════════
-- Adım 2 — save_application yeni tanımı. TABAN: 20260812120000_g20_
-- lokasyon_rpc_damga.sql:550-801 gövdesi BİREBİR (ÜÇ KAPI, withdraw dalı,
-- kura_kilitli kontrolleri, period doğrulaması, lokasyon damgası — hiçbiri
-- değişmedi). Eklenen: yalnız action='save' dalında, alan doğrulamalarının
-- SONUNDA (lokasyon damgasından SONRA), beş rıza alanı ayrıştırılır ve
-- CREATE/UPDATE ifadelerine eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_action text;
  v_application_id uuid;
  v_application applications%rowtype;
  v_is_create boolean;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;

  v_period text;
  v_first text;
  v_last text;
  v_birth_date_text text;
  v_birth_date date;
  v_gender text;
  v_guardian_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_priority_flags jsonb;
  v_note text;
  v_location_id uuid;

  -- G26 Bölüm 4 Görev 3 (D6) — rıza alanları (yalnız 'save' dalında anlamlı).
  v_c_kvkk boolean;
  v_c_photo boolean;
  v_c_health boolean;
  v_c_channel text;
  v_c_any boolean;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  v_action := coalesce(nullif(trim(coalesce(p->>'action', '')), ''), 'save');
  if v_action not in ('save','withdraw') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_application_id := nullif(p->>'application_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_application_id is null;

  -- ══════════════════════════════════════════════════════════════════
  -- withdraw
  -- ══════════════════════════════════════════════════════════════════
  if v_action = 'withdraw' then
    if v_application_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;

    update applications set status = 'withdrawn' where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('action', 'withdraw'));

    return v_application_id;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- save (create / update) — action='save'
  -- ══════════════════════════════════════════════════════════════════
  if not v_is_create then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;
  end if;

  v_period := p->>'period';
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_is_create then
    -- CREATE'te de kura kilidi: dönemin lottery'si zaten drawn/approved ise
    -- yeni başvuru eklenemez (§7.2b AYNEN).
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  else
    -- period DEĞİŞTİRİLEMEZ — kura bağı (lottery_results.application_id →
    -- applications.period) sonradan tutarsız hale gelmesin.
    if v_period <> v_application.period then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  v_first := trim(coalesce(p->>'child_first_name', ''));
  v_last := trim(coalesce(p->>'child_last_name', ''));
  if v_first = '' or length(v_first) > 80 or v_last = '' or length(v_last) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  v_birth_date_text := p->>'birth_date';
  begin
    v_birth_date := v_birth_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_birth_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_birth_date > v_today or v_birth_date <= (v_today - interval '10 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  v_gender := nullif(trim(coalesce(p->>'gender', '')), '');
  if v_gender is not null and v_gender not in ('female','male','unspecified') then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_name := trim(coalesce(p->>'guardian_name', ''));
  if v_guardian_name = '' or length(v_guardian_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_phone := trim(coalesce(p->>'guardian_phone', ''));
  if length(v_guardian_phone) < 5 or length(v_guardian_phone) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_email := nullif(trim(coalesce(p->>'guardian_email', '')), '');
  if v_guardian_email is not null and v_guardian_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_priority_flags := coalesce(p->'priority_flags', '{}'::jsonb);
  if jsonb_typeof(v_priority_flags) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN;
  -- yalnız 'save' dalında anlamlı — 'withdraw' erken döndüğü için buraya
  -- ulaşmaz).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- G26 Bölüm 4 Görev 3 (D6) — rıza alanları (alan doğrulamalarının SONUNDA,
  -- yalnız 'save' dalında — 'withdraw' erken döndüğü için buraya ulaşmaz).
  -- `::boolean` cast'i bozuk girdide ham 22P02 fırlatır → dosyanın mevcut
  -- begin/exception sarma kalıbı İÇİNE alınır (v_application_id ayrıştırması
  -- AYNEN). consentAt İSTEMCİDEN GELMEZ — burada hiç okunmaz, aşağıda sunucu
  -- damgalar (kayıt tarihi DEĞİL, "bu kaydetmede rıza var mıydı" anıdır).
  begin
    v_c_kvkk   := coalesce((p->>'consent_kvkk_aydinlatma')::boolean, false);
    v_c_photo  := coalesce((p->>'consent_photo')::boolean, false);
    v_c_health := coalesce((p->>'consent_health_data')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_c_channel := coalesce(nullif(trim(coalesce(p->>'consent_channel','')),''), 'panel');
  if v_c_channel not in ('panel','paper') then
    raise exception 'gecersiz_girdi';
  end if;

  v_c_any := v_c_kvkk or v_c_photo or v_c_health;

  if v_is_create then
    -- Karar (yorumda): consent_at her kaydetmede yeniden hesaplanır — son
    -- kaydetme operatif rıza anıdır; tüm kutular boşaltılırsa damga da temizlenir
    -- (tutarlılık). Audit diff'ine rıza alanı EKLENMEZ (kart kararı) — gerçek
    -- rıza denetim izi enroll_application'daki consent.granted'dır.
    insert into applications (
      organization_id, period, child_first_name, child_last_name, birth_date, gender,
      guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id,
      consent_kvkk_aydinlatma, consent_photo, consent_health_data, consent_channel, consent_at
    ) values (
      v_org, v_period, v_first, v_last, v_birth_date, v_gender,
      v_guardian_name, v_guardian_phone, v_guardian_email, v_priority_flags, v_note, 'pending', v_location_id,
      v_c_kvkk, v_c_photo, v_c_health, v_c_channel, case when v_c_any then now() else null end
    )
    returning id into v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.created', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last, 'period', v_period));
  else
    update applications set
      child_first_name = v_first,
      child_last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      guardian_name = v_guardian_name,
      guardian_phone = v_guardian_phone,
      guardian_email = v_guardian_email,
      priority_flags = v_priority_flags,
      note = v_note,
      location_id = coalesce(v_location_id, location_id),
      consent_kvkk_aydinlatma = v_c_kvkk,
      consent_photo = v_c_photo,
      consent_health_data = v_c_health,
      consent_channel = v_c_channel,
      consent_at = case when v_c_any then now() else null end
    where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last));
  end if;

  return v_application_id;
end;
$$;

revoke execute on function public.save_application(jsonb) from public;
grant execute on function public.save_application(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- Adım 3 — enroll_application yeni tanımı. TABAN: 20260814130000_g22_vasi_
-- rpc.sql:458-643 gövdesi BİREBİR (~185 satır). ÜÇ KAPI,
-- basvuru_bulunamadi/zaten_kayitli/gecersiz_durum/kura_onaysiz/
-- sinif_bulunamadi, G20 lokasyon kapısı, advisory lock, çocuk limiti, G22
-- veli çözümleme + kardeş tekilleştirme — hepsi AYNEN korunur. Eklenen: onay
-- taşıma bloğu, `update applications set status='enrolled', child_id=v_child_id
-- where id=v_application_id;` satırından SONRA, `application.enrolled`
-- audit'inden ÖNCE.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.enroll_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_application_id uuid;
  v_class_id uuid;
  v_application applications%rowtype;
  v_lottery_status text;
  v_max_children int;
  v_child_count int;
  v_child_id uuid;
  v_guardian_phone_norm text;
  v_guardian_id uuid;

  -- G26 Bölüm 4 Görev 3 (D6) — onay taşıma döngüsünün yerel değişkenleri.
  v_text_version text;
  v_tip text;
  v_flag boolean;
  v_consent_id uuid;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_application_id := (p->>'application_id')::uuid;
    v_class_id := (p->>'class_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_application_id is null or v_class_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_application from applications
  where id = v_application_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'basvuru_bulunamadi';
  end if;

  if v_application.status <> 'placed' then
    if v_application.status = 'enrolled' then
      raise exception 'zaten_kayitli';
    else
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- Kurası APPROVED mi: bu başvurunun outcome='placed' olduğu turun
  -- lottery_results satırı üzerinden lotteries.status okunur (§7.2b "kayda
  -- dönüştürme" yalnız onaylı kuradan sonra meşru). applications.status
  -- yalnız lottery_lock_draw içinde 'placed'e taşındığından ve o çağrı AYNI
  -- transaction'da lottery_results satırını da yazdığından bu satır HER
  -- ZAMAN mevcuttur (data-bütünlüğü garantisi) — yine de savunmacı olarak
  -- NOT FOUND da fail-closed `kura_onaysiz`'e düşürülür.
  select l.status into v_lottery_status
  from lottery_results lr
  join lotteries l on l.id = lr.lottery_id
  where lr.application_id = v_application_id
    and lr.outcome = 'placed'
    and l.organization_id = v_org
  limit 1;

  if not found or v_lottery_status <> 'approved' then
    raise exception 'kura_onaysiz';
  end if;

  if not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'sinif_bulunamadi';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı: başvurunun lokasyonu çağıranın
  -- kümesinde olmalı (yeni çocuk bu lokasyona kaydedilecek).
  if v_application.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Aşama 13 Görev 10 — advisory lock (§1'deki İLE AYNI anahtar/gerekçe):
  -- limit kontrolünden ÖNCE alınır, upsert_child_with_guardians'ın CREATE
  -- dalıyla AYNI kilit uzayını paylaşır (ortak anahtar iki fonksiyonu da
  -- birbirine karşı serileştirir).
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

  -- ── ÇOCUK LİMİTİ (upsert_child_with_guardians deseni AYNEN — FOUND ile
  --    "abonelik satırı hiç yok" ile "max_children NULL=sınırsız" ayrıştırılır;
  --    Kapı 2 zaten aktif/trialing varlığını doğruladığından buradaki
  --    "not found" dalı pratikte ulaşılmaz ama AYNI savunmacı desen korunur). ──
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
      raise exception 'limit_asildi';
    end if;
  end if;

  insert into children (
    organization_id, class_id, first_name, last_name, birth_date, gender,
    enrollment_date, status
  ) values (
    v_org, v_class_id, v_application.child_first_name, v_application.child_last_name,
    v_application.birth_date, v_application.gender, current_date, 'active'
  )
  returning id into v_child_id;

  -- G22 Faz 2 — başvurudan veli çözümleme: guardian_name/guardian_phone
  -- doluysa (applications NOT NULL kolon ama boş string olabilir) kardeş
  -- tekilleştirme (upsert_child_with_guardians'ın 1632-1644 kalıbı AYNEN) +
  -- bağ kurulumu. guardian_name/guardian_phone boşsa bağ KURULMAZ (çocuk
  -- bağsız doğar — check_guardian_invariants_trg bu child_id için hiçbir
  -- child_guardians DML'i görmediğinden tetiklenmez, engellemez; bilinçli
  -- tasarım kararı — rapora not).
  if trim(coalesce(v_application.guardian_name, '')) <> ''
     and trim(coalesce(v_application.guardian_phone, '')) <> '' then
    v_guardian_phone_norm := regexp_replace(trim(v_application.guardian_phone), '\D', '', 'g');

    select id into v_guardian_id from guardians
    where organization_id = v_org and deleted_at is null
      and regexp_replace(phone, '\D', '', 'g') = v_guardian_phone_norm
    limit 1;

    if v_guardian_id is null then
      insert into guardians (organization_id, full_name, phone, email)
      values (
        v_org, trim(v_application.guardian_name), trim(v_application.guardian_phone),
        nullif(trim(coalesce(v_application.guardian_email, '')), '')
      )
      returning id into v_guardian_id;
    end if;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative
    ) values (
      v_org, v_child_id, v_guardian_id, 'diger', true, true
    )
    on conflict (child_id, guardian_id) do nothing;
  end if;

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  -- ══════════════════════════════════════════════════════════════════════
  -- G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki onaylar `consents`e TAŞINIR.
  -- Kanonik kaynak `consents`; applications.consent_* alanları BAŞVURU ANI
  -- BEYANIDIR (kanıt), kanonik değildir.
  -- ⚠ ELLE SENKRON ÜÇLÜ: aşağıdaki bloğun ikizleri public.set_consent ve
  --    public.upsert_child_with_guardians içindedir (20260819110000_g26_riza_
  --    rpc.sql). Biri değişirse ÜÇÜ DE değişmelidir.
  -- ⚠ set_consent RPC'si ÇAĞRILMAZ — mantık INLINE yazılır. Üç teknik gerekçe:
  --    1) set_consent'in child dalı lokasyon kapısı çalıştırır (children.
  --       location_id in current_location_ids(v_org)); burada çocuk AZ ÖNCE
  --       oluşturuldu ve location_id'si set_location_default trigger'ından
  --       gelir — lokasyon-kısıtlı bir admin için bu kapı kayıt işlemini
  --       KIRABİLİR.
  --    2) set_consent channel'i sabit 'panel' yazar; başvurunun consent_
  --       channel'i 'paper' olabilir — kâğıt kanıt ayrımı KAYBOLURDU.
  --    3) set_consent granted_at=now() yazar; burada RIZANIN VERİLDİĞİ AN
  --       (v_application.consent_at) taşınmalıdır.
  --    Kapı uyumu — teyit edildi, gevşetme YOK: lottery.manage=[owner,admin]
  --    (packages/shared/src/permissions.ts:24) ≡ org.admin=[owner,admin] (:141).
  -- ⚠ RIZA YOKSA KAYIT ENGELLENMEZ: hiçbir kutu işaretli değilse consents
  --    satırı YAZILMAZ ve kayıt normal tamamlanır (kart şartı, D6).
  -- ⚠ ip NULL bırakılır: formu personel doldurur, personelin IP'si veri
  --    sahibinin IP'si DEĞİLDİR; rıza anı ile yazma anı da farklıdır. Sahte
  --    bir IP kanıt zincirini zayıflatır (Görev 1'in aynı ilkesi).
  -- KARAR — subject_type her üç tipte de 'child': kvkk_aydinlatma için
  --    'guardian' seçilmedi çünkü (a) başvuruda veli kaydı oluşmayabilir
  --    (guardian_name/guardian_phone boşsa bağ kurulmaz, yukarıdaki blok),
  --    (b) repo zaten kvkk_aydinlatma'yı child öznesine yazıyor: /settings/
  --    privacy ekranı child-only'dir (apps/web/src/features/privacy/api.ts:
  --    6-9). Tutarlılık korunur.
  -- ══════════════════════════════════════════════════════════════════════
  foreach v_tip in array array['kvkk_aydinlatma','photo','health_data'] loop
    v_flag := case v_tip
                when 'kvkk_aydinlatma' then v_application.consent_kvkk_aydinlatma
                when 'photo'           then v_application.consent_photo
                else                        v_application.consent_health_data
              end;
    continue when not coalesce(v_flag, false);

    -- Aktif sürüm (Görev 2 ikizi AYNEN; metin yoksa geçiş fallback'i).
    select lt.surum into v_text_version
    from legal_texts lt
    where lt.organization_id = v_org and lt.consent_type = v_tip
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1;
    v_text_version := coalesce(v_text_version, 'v0-taslak');

    -- Çocuk AZ ÖNCE bu transaction'da yaratıldı → aynı dörtlü için AÇIK satır
    -- OLAMAZ; consents_tek_acik_uq ihlali imkânsızdır, çakışma yolu YOK.
    insert into consents (
      organization_id, subject_type, subject_id, consent_type, text_version,
      granted, granted_by, channel, granted_at, ip
    ) values (
      v_org, 'child', v_child_id, v_tip, v_text_version,
      true, auth.uid(), v_application.consent_channel,
      coalesce(v_application.consent_at, now()), null
    )
    returning id into v_consent_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
            jsonb_build_object('consent_type', v_tip, 'text_version', v_text_version,
                               'kaynak', 'enroll_application'));

    -- children.photo_consent senkron KOPYASI (set_consent'in duruşu AYNEN).
    if v_tip = 'photo' then
      update children set photo_consent = true
       where id = v_child_id and organization_id = v_org;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_class_id));

  return v_child_id;
end;
$$;

revoke execute on function public.enroll_application(jsonb) from public;
revoke execute on function public.enroll_application(jsonb) from anon;
revoke execute on function public.enroll_application(jsonb) from authenticated;
grant  execute on function public.enroll_application(jsonb) to authenticated, service_role;
