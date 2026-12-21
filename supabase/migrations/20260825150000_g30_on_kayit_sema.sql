-- G30 Faz 5/C — veli ön-kayıt public akışı (K5). İKİ tablo: prereg_settings
-- (org başına form açık/kapalı + dönem + okul kodu) ve prereg_submissions
-- (public başvuru bekleme alanı). Yazma yolu YALNIZ service_role'a açık
-- DEFINER RPC'lerdir; kimliksiz istemci bunları ÇAĞIRAMAZ — yalnız
-- `public-prereg` Edge Function'ı (service-role) çağırır.
--
-- ⚠⚠ TASARIM KARARI 1 (SIFIR ANON YÜZEYİ — bu dosyanın EN ÖNEMLİ kuralı):
-- Bu migration `anon` rolüne HİÇBİR tablo, kolon ya da fonksiyon yetkisi
-- VERMEZ. Public erişimin ev kalıbı `/dogrula`dır (routes/dogrula.tsx:48):
-- kimliksiz sayfa veriyi `lottery-verify` EF'inden alır, DB'ye hiç dokunmaz.
-- G09 KRİTİK bulgusunun kök nedeni anon'a açılmış DEFINER fonksiyonlarıydı
-- (20260823100000_g27_medya_anon_revoke.sql:12-19).
-- SONRAKİ GÖREVLER: bu dosyaya `to anon` YAZMAYIN.
--
-- TASARIM KARARI 2 (AYRI BEKLEME TABLOSU — `applications`'a DOĞRUDAN
-- YAZILMAZ): `applications` kura havuzudur; kilitlenir, lottery_snapshots'a
-- dondurulur, result_hash/verify_code ile kamuya doğrulatılır. Kimliksiz
-- trafiğin oraya yazması bot/mükerrer kayıtların KURAYA GİRMESİ demektir.
-- Public yazma buraya düşer; personel "Kabul" derse gerçek applications
-- satırı O ANDA yaratılır. `applications` ve kura kodu HİÇ DEĞİŞMEZ.
--
-- TASARIM KARARI 3 (BELGELER — K-C10 = A): belgeler YALNIZ BİLGİLENDİRME
-- listesidir. Bu migration'da belge tablosu, storage kovası, yükleme jetonu
-- ve belge EF eylemi YOKTUR — kasıtlı olarak. Kimliksiz dosya yükleme
-- yüzeyi AÇILMAZ. SONRAKİ GÖREVLER: buraya "eksik kalmış" sanıp belge
-- yükleme EKLEMEYİN; bu bir kullanıcı kararıdır.
--
-- TASARIM KARARI 4 (RIZA SATIR ÜSTÜNDE): çocuk henüz YOK, consents
-- subject_type='child' ve 'application' EKLENMEZ (G26 D6,
-- 20260819120000_g26_basvuru_riza.sql:15-30). Onaylar bu satırda saklanır;
-- kabul → applications, kayıt → consents zinciri MEVCUT enroll_application
-- akışıyla AYNEN devam eder.
--
-- TASARIM KARARI 5 (ÖZEL NİTELİKLİ VERİ — AYRI AÇIK RIZA, K-C11): sağlık ve
-- özel durum verisi KVKK m.6 özel nitelikli veridir; AYRI, açık, aydınlatılmış
-- rıza ister ve genel başvuru rızasıyla BİRLEŞTİRİLMEZ. `consent_sensitive`
-- false ise ilgili kolonlar NULL OLMAK ZORUNDADIR (CHECK ile fail-closed) —
-- form o adımı atlar, sunucu da doldurulmuş gelirse REDDEDER.
--
-- TASARIM KARARI 6 (TCKN — ÜÇLÜ KORUMA, G21 kalıbı AYNEN): TCKN K-C13 ile
-- İSTEĞE BAĞLIDIR (veri minimizasyonu). Dolduğunda: `authenticated` için
-- KOLON-SEVİYESİ grant VERİLMEZ; personel ekranı maskeleTC ile gösterir;
-- açığa çıkarma yalnız reveal_prereg_national_id'den geçer ve log_pii_view
-- ile `pii.viewed` YAZAR (20260813120000:572-575 emsali).
--
-- TASARIM KARARI 7 (BEYAN ≠ BAYRAK — kura adaleti, K-C4): `declared_priority`
-- velinin BEYANIDIR, applications.priority_flags DEĞİLDİR ve ona OTOMATİK
-- DÖNÜŞMEZ. Terfi RPC'si priority_flags'i YALNIZ personelin payload'ından
-- alır (kura_sema.sql:78 — bayraklar criteria.tiers'ı belirler; veli beyanı
-- doğrulanamaz). Beyan ekranda yan yana gösterilir, personel doğrular.
--
-- TASARIM KARARI 8 (NUMARALANDIRMA SIZDIRMAZ): geçersiz slug/kod, kapalı
-- form ve var olmayan org AYNI jenerik yanıtı döner. Hangi okulun kaydı
-- açık olduğu kimliksiz olarak öğrenilemez. Bu ilke `get_prereg_form` VE
-- `submit_prereg`'in "form açık mı" kapısında AYNI şekilde uygulanır: org
-- yok / pasif / abonelik yok / 'lottery' özelliği kapalı / is_open=false —
-- BEŞİ DE tek bir "kapalı" sonucuna katlanır, hiçbiri AYRI bir hata koduyla
-- dışarı sızmaz (aksi halde bir saldırgan hangi okulun aboneliğinin
-- bittiğini/hangi özelliğin kapalı olduğunu deneme-yanılmayla öğrenebilirdi
-- — kartın kendi "form açık mı" tek kapısının GENİŞLETİLMİŞ okuması, keşif
-- düzeltmesi olarak rapora ayrıca işlendi).
--
-- ⚠ KEŞİF DÜZELTMESİ — log_pii_view genişletmesi: kart, reveal_prereg_
-- national_id/log_prereg_health_view'in log_pii_view(p_org,'prereg_
-- submission',...) çağırmasını İSTİYOR ama log_pii_view'in BUGÜNKÜ (3.
-- nesil, 20260822110000_g26_erisim_log_okuma.sql:237-293) gövdesi KAPALI
-- bir allow-list taşıyor (yalnız child×guardian_phone/guardian_email VE
-- staff_member×phone/email) — 'prereg_submission' bu listede YOKTU, kart bu
-- genişletmeyi AÇIKÇA YAZMAMIŞTI. Bu dosyanın SONUNDA log_pii_view 4. NESİL
-- olarak create-or-replace edilir (TABAN BİREBİR, yalnız ÜÇÜNCÜ bir
-- entity_type dalı EKLENİR) — aksi halde kartın kendi RPC sözleşmesi asla
-- ÇALIŞMAZDI. Rapora ayrıca işlendi (§3/§6).
--
-- GERİ ALMA:
--   -- log_pii_view: 20260822110000_g26_erisim_log_okuma.sql:237-293 gövdesini
--   -- AYNEN geri yükle (bu dosyanın prereg_submission dalından ÖNCEki hâli)
--   -- ve dörtlü grant bloğunu tekrar bas.
--   drop function if exists public.reject_prereg_submission(uuid, uuid, jsonb);
--   drop function if exists public.promote_prereg_submission(uuid, uuid, jsonb);
--   drop function if exists public.log_prereg_health_view(uuid, uuid);
--   drop function if exists public.reveal_prereg_national_id(uuid, uuid);
--   drop function if exists public.submit_prereg(jsonb);
--   drop function if exists public.get_prereg_form(text);
--   drop table if exists public.prereg_submissions;
--   drop table if exists public.prereg_settings;

create table prereg_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  is_open boolean not null default false,          -- varsayılan KAPALI (fail-closed)
  period text,                                      -- "2027-2028"; is_open iken ZORUNLU
  notice text,
  prereg_code text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint prereg_settings_code_unique unique (prereg_code),
  constraint prereg_settings_code_check check (
    prereg_code is null or prereg_code ~ '^[A-Z0-9]{6,10}$'
  ),
  constraint prereg_settings_period_check check (
    not is_open or (period is not null and char_length(btrim(period)) between 4 and 20)
  ),
  constraint prereg_settings_notice_check check (
    notice is null or char_length(notice) <= 500
  )
);

create trigger set_updated_at before update on public.prereg_settings
  for each row execute function public.set_updated_at();

create table prereg_submissions (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  period text not null,
  -- ── Çocuk
  child_first_name text not null,
  child_last_name text not null,
  birth_date date not null,
  gender text,
  child_national_id text,                          -- K-C13 OPSİYONEL; kolon-grant YOK (TK 6)
  -- ── Veli
  guardian_name text not null,
  guardian_phone text not null,
  guardian_email text,
  note text,
  -- ── Öncelik BEYANI (TK 7) — priority_flags DEĞİLDİR
  declared_priority jsonb not null default '{}',
  -- ── Özel nitelikli (TK 5) — açık rızaya BAĞLI
  health_allergies text[],
  health_illnesses text[],
  health_medication_notes text,
  health_special_condition text,
  -- ── Rızalar (sürüm/zaman SUNUCUDA yazılır)
  consent_kvkk boolean not null default false,
  consent_kvkk_version text,
  consent_kvkk_at timestamptz,
  consent_sensitive boolean not null default false,
  consent_sensitive_version text,
  consent_sensitive_at timestamptz,
  submitted_ip inet,                               -- dar dolum (G26 kalıbı)
  -- ── Durum
  status text not null default 'yeni',
  tracking_code text not null,
  application_id uuid references applications(id) on delete set null,
  resolution_note text,
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint prereg_submissions_org_id_unique unique (organization_id, id),
  constraint prereg_submissions_tracking_unique unique (organization_id, tracking_code),
  constraint prereg_submissions_status_check check (status in ('yeni', 'kabul', 'red')),
  constraint prereg_submissions_gender_check check (
    gender is null or gender in ('female', 'male', 'unspecified')
  ),
  constraint prereg_submissions_tckn_check check (
    child_national_id is null or child_national_id ~ '^[1-9][0-9]{10}$'
  ),
  constraint prereg_submissions_beyan_check check (jsonb_typeof(declared_priority) = 'object'),
  -- Açık rıza YOKSA özel nitelikli alan DOLU OLAMAZ (TK 5, fail-closed).
  constraint prereg_submissions_hassas_check check (
    consent_sensitive
    or (health_allergies is null and health_illnesses is null
        and health_medication_notes is null and health_special_condition is null)
  ),
  constraint prereg_submissions_hassas_riza_check check (
    not consent_sensitive
    or (consent_sensitive_version is not null and consent_sensitive_at is not null)
  ),
  constraint prereg_submissions_kvkk_riza_check check (
    not consent_kvkk or (consent_kvkk_version is not null and consent_kvkk_at is not null)
  ),
  -- Durum bütünlüğü (dekont kalıbı AYNEN).
  constraint prereg_submissions_resolution_check check (
    (status = 'yeni'     and resolved_by is null and resolved_at is null
                         and application_id is null and resolution_note is null)
    or (status = 'kabul' and resolved_by is not null and resolved_at is not null
                         and application_id is not null)
    or (status = 'red'   and resolved_by is not null and resolved_at is not null
                         and application_id is null
                         and char_length(btrim(coalesce(resolution_note, ''))) > 0)
  ),
  -- ÇİFT-KAYIT KAPISI (5/A-5/B dersi): bir başvuru en fazla BİR application doğurur.
  constraint prereg_submissions_application_unique unique (application_id)
);

create index on prereg_submissions (organization_id);
create index prereg_submissions_kuyruk_idx on prereg_submissions (organization_id, status)
  where deleted_at is null and status = 'yeni';
-- Mükerrer tespiti (K-C5).
create index prereg_submissions_tekil_idx on prereg_submissions
  (organization_id, period, guardian_phone, lower(child_first_name), lower(child_last_name))
  where deleted_at is null;
-- Saklama-imha taraması (K-C12).
create index prereg_submissions_saklama_idx on prereg_submissions (organization_id, created_at)
  where deleted_at is null;

create trigger set_updated_at before update on public.prereg_submissions
  for each row execute function public.set_updated_at();

alter table prereg_settings    enable row level security;
alter table prereg_submissions enable row level security;

create policy "prereg_settings_staff_select" on prereg_settings
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
  );

create policy "prereg_submissions_staff_select" on prereg_submissions
  for select using (
    deleted_at is null
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
  );

-- ⚠ G25 ZORUNLULUĞU (20260817110000:26-31) — bekçi 66 zorlar.
create policy mfa_aal2_kapisi on public.prereg_settings
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.prereg_submissions
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- Yazma policy'si YOK. anon HİÇBİR yetki ALMAZ (TASARIM KARARI 1).
revoke all on table public.prereg_settings    from public, anon, authenticated;
revoke all on table public.prereg_submissions from public, anon, authenticated;
grant select on table public.prereg_settings to authenticated;
-- ⚠ TCKN kolonu BİLEREK listede YOK (TASARIM KARARI 6) — kolon-seviyesi
-- grant; `select *` yapan bir istemci 42501 alır, dar kolon listesi çalışır.
grant select (organization_id, id, period, child_first_name, child_last_name,
              birth_date, gender, guardian_name, guardian_phone, guardian_email,
              note, declared_priority, health_allergies, health_illnesses,
              health_medication_notes, health_special_condition,
              consent_kvkk, consent_kvkk_version, consent_kvkk_at,
              consent_sensitive, consent_sensitive_version, consent_sensitive_at,
              status, tracking_code, application_id, resolution_note,
              resolved_by, resolved_at, deleted_at, created_at, updated_at)
  on table public.prereg_submissions to authenticated;
grant all on table public.prereg_settings    to service_role;
grant all on table public.prereg_submissions to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 1. get_prereg_form(p_kod text) — SERVICE_ROLE ONLY. `p_kod` org.slug
--    VEYA prereg_settings.prereg_code olabilir (kart §2 AYNEN). "Açık mı"
--    kapısı TASARIM KARARI 8'in tek jenerik sonucuna katlanır — org yok,
--    pasif, abonelik yok, 'lottery' özelliği kapalı, is_open=false HEPSİ
--    AYNI `{"acik":false}` döner (numaralandırma sızdırmaz).
-- ════════════════════════════════════════════════════════════════════

create function public.get_prereg_form(p_kod text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
  v_org_id uuid;
  v_org_name text;
  v_org_status text;
  v_is_open boolean;
  v_period text;
  v_notice text;
  v_kvkk_surum text;
  v_kvkk_icerik text;
  v_sensitive_surum text;
  v_sensitive_icerik text;
begin
  if v_kod is null then
    return jsonb_build_object('acik', false);
  end if;

  select o.id, o.name, o.status, ps.is_open, ps.period, ps.notice
    into v_org_id, v_org_name, v_org_status, v_is_open, v_period, v_notice
  from organizations o
  left join prereg_settings ps on ps.organization_id = o.id
  where o.slug = v_kod or ps.prereg_code = v_kod
  limit 1;

  if v_org_id is null
     or v_org_status <> 'active'
     or coalesce(v_is_open, false) = false
     or not exists (
       select 1 from subscriptions s
       where s.organization_id = v_org_id and s.status in ('active', 'trialing')
     )
     or not public.effective_feature(v_org_id, 'lottery')
  then
    return jsonb_build_object('acik', false);
  end if;

  -- İki aktif legal_texts sürümü — kvkk_aydinlatma (genel) + health_data
  -- (özel nitelikli). legal_texts.consent_type CHECK'i AYNEN kullanılır,
  -- YENİ bir değer İCAT EDİLMEZ (YASAK #4).
  select lt.surum, lt.icerik into v_kvkk_surum, v_kvkk_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'kvkk_aydinlatma'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select lt.surum, lt.icerik into v_sensitive_surum, v_sensitive_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  return jsonb_build_object(
    'acik', true,
    'okul_adi', v_org_name,
    'donem', v_period,
    'notice', v_notice,
    'kvkk_metni', case when v_kvkk_surum is null then null
      else jsonb_build_object('surum', v_kvkk_surum, 'icerik', v_kvkk_icerik) end,
    'ozel_nitelikli_metni', case when v_sensitive_surum is null then null
      else jsonb_build_object('surum', v_sensitive_surum, 'icerik', v_sensitive_icerik) end,
    -- K-C10=A — YALNIZ bilgilendirme listesi (sabit 6 slug, org-bazlı
    -- ÖZELLEŞTİRİLEMEZ — böyle bir kolon YOK, TASARIM KARARI 3). Türkçe
    -- etiketler Adım 2'nin işi (apps/web feature-yerel messages.ts,
    -- @shared'e TAŞINMAZ — kapsam bu adımda YALNIZ DB/EF).
    'belgeler', jsonb_build_array(
      'nufus_cuzdani_fotokopisi', 'ikametgah_belgesi', 'saglik_raporu',
      'fotograf', 'asi_karti', 'dogum_belgesi'
    )
  );
end;
$$;

revoke execute on function public.get_prereg_form(text) from public;
revoke execute on function public.get_prereg_form(text) from anon;
revoke execute on function public.get_prereg_form(text) from authenticated;
grant  execute on function public.get_prereg_form(text) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. submit_prereg(p jsonb) — SERVICE_ROLE ONLY. `p->>'organization_id'`
--    zorunlu (EF, get_prereg_form'un çözdüğü org id'sini geçirir). Kapı
--    sırası: 0) organization_id 1) form açık mı (gecersiz_durum, TASARIM
--    KARARI 8) 2) çocuk/veli alanları 3) öncelik beyanı (yalnız 4 anahtar)
--    4) KVKK rızası (zorunlu, sürüm sunucuda) 5) özel nitelikli rıza
--    (fail-closed, TK5) 6) mükerrer (K-C5).
-- ════════════════════════════════════════════════════════════════════

create function public.submit_prereg(p jsonb)
returns jsonb
language plpgsql
security definer
-- ⚠ S1 (5/C güvenlik düzeltmesi) — `gen_random_bytes` pgcrypto'dan gelir ve
-- bu okulda `extensions` şemasında kurulu, `public` DEĞİL (Supabase'in
-- standart yerleşimi — 20260803130000_kura_rpc.sql:70-78'in AYNI dersi,
-- canlı doğrulanmış: `select extname,nspname from pg_extension`). Yalnız
-- `public` bırakmak "function does not exist" ile kırar (yerel scratchpad'de
-- BİZZAT YAKALANDI).
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_org_status text;
  v_is_open boolean;
  v_period text;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;

  v_first text;
  v_last text;
  v_birth_date_text text;
  v_birth_date date;
  v_gender text;
  v_national_id text;
  v_guardian_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_note text;

  v_declared_raw jsonb;
  v_declared jsonb := '{}'::jsonb;

  v_consent_kvkk boolean;
  v_kvkk_surum text;

  v_consent_sensitive boolean;
  v_sensitive_surum text;
  v_health_allergies text[];
  v_health_illnesses text[];
  v_health_medication_notes text;
  v_health_special_condition text;
  v_health_any boolean;

  v_ip inet;
  v_submission_id uuid;
  v_tracking_code text;
  v_attempt int := 0;
  -- ⚠ G30 5/C güvenlik düzeltmesi (S1) — karışabilir karakter (0/O/1/I/L)
  -- HARİÇ 31 karakterlik alfabe, save_prereg_settings'in (20260825180000)
  -- prereg_code üreteciyle AYNI charset disiplini + rejection sampling.
  v_tc_charset text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tc_len int := 6;
  v_bayt int;
  v_i int;
begin
  -- ── Kapı 0: organization_id (cast-sarma dörtlüsü, save_application İLE AYNI). ─
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: form açık mı (TASARIM KARARI 8 — TÜM nedenler AYNI kod). ────
  select o.status, ps.is_open, ps.period into v_org_status, v_is_open, v_period
  from organizations o
  left join prereg_settings ps on ps.organization_id = o.id
  where o.id = v_org;

  if v_org_status is null
     or v_org_status <> 'active'
     or coalesce(v_is_open, false) = false
     or not exists (
       select 1 from subscriptions s
       where s.organization_id = v_org and s.status in ('active', 'trialing')
     )
     or not public.effective_feature(v_org, 'lottery')
  then
    raise exception 'gecersiz_durum';
  end if;

  -- ── Kapı 2: çocuk/veli alanları (save_application'ın alan doğrulamaları
  --    İLE AYNI sınırlar/desenler — period YOK, prereg_settings'ten geldi). ─
  v_first := trim(coalesce(p->>'child_first_name', ''));
  v_last := trim(coalesce(p->>'child_last_name', ''));
  if v_first = '' or length(v_first) > 100 or v_last = '' or length(v_last) > 100 then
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
  if v_gender is not null and v_gender not in ('female', 'male', 'unspecified') then
    raise exception 'gecersiz_girdi';
  end if;

  -- K-C13 — TCKN opsiyonel; doluysa tablo CHECK'inin AYNASI (erken, dostça
  -- gecersiz_girdi — ham 23514 sızdırmaz).
  v_national_id := nullif(trim(coalesce(p->>'child_national_id', '')), '');
  if v_national_id is not null and v_national_id !~ '^[1-9][0-9]{10}$' then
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

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 3: öncelik BEYANI (TK7) — yalnız 4 bilinen anahtar alınır,
  --    fazlası SESSİZCE atılır (kart AYNEN).
  v_declared_raw := p->'declared_priority';
  if v_declared_raw is not null and jsonb_typeof(v_declared_raw) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_declared_raw is not null then
    if v_declared_raw ? 'kardes' then
      v_declared := v_declared || jsonb_build_object('kardes', v_declared_raw->'kardes');
    end if;
    if v_declared_raw ? 'personel_cocugu' then
      v_declared := v_declared || jsonb_build_object('personel_cocugu', v_declared_raw->'personel_cocugu');
    end if;
    if v_declared_raw ? 'sehit_yakini' then
      v_declared := v_declared || jsonb_build_object('sehit_yakini', v_declared_raw->'sehit_yakini');
    end if;
    if v_declared_raw ? 'engel_durumu' then
      v_declared := v_declared || jsonb_build_object('engel_durumu', v_declared_raw->'engel_durumu');
    end if;
  end if;

  -- ── Kapı 4: KVKK rızası — ZORUNLU. Sürüm İSTEMCİDEN GELMEZ, SUNUCUDA
  --    legal_texts'ten okunur (K-C2 AYNEN).
  begin
    v_consent_kvkk := coalesce((p->>'consent_kvkk')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if not v_consent_kvkk then
    raise exception 'gecersiz_girdi';
  end if;

  select lt.surum into v_kvkk_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'kvkk_aydinlatma'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;
  if v_kvkk_surum is null then
    -- Form açık ama hiç KVKK metni YAYIMLANMAMIŞ — yapısal bir "hazır
    -- değil" durumu, girdi hatası DEĞİL.
    raise exception 'gecersiz_durum';
  end if;

  -- ── Kapı 5: özel nitelikli veri — AÇIK RIZA (TK5, K-C11, fail-closed). ──
  begin
    v_consent_sensitive := coalesce((p->>'consent_sensitive')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_health_allergies := case
    when p ? 'health_allergies' and jsonb_typeof(p->'health_allergies') = 'array'
    then array(select jsonb_array_elements_text(p->'health_allergies'))
    else null end;
  v_health_illnesses := case
    when p ? 'health_illnesses' and jsonb_typeof(p->'health_illnesses') = 'array'
    then array(select jsonb_array_elements_text(p->'health_illnesses'))
    else null end;
  v_health_medication_notes := nullif(trim(coalesce(p->>'health_medication_notes', '')), '');
  v_health_special_condition := nullif(trim(coalesce(p->>'health_special_condition', '')), '');

  v_health_any :=
    (v_health_allergies is not null and array_length(v_health_allergies, 1) > 0)
    or (v_health_illnesses is not null and array_length(v_health_illnesses, 1) > 0)
    or v_health_medication_notes is not null
    or v_health_special_condition is not null;

  if not v_consent_sensitive and v_health_any then
    raise exception 'gecersiz_girdi';
  end if;

  if v_consent_sensitive then
    select lt.surum into v_sensitive_surum
    from legal_texts lt
    where lt.organization_id = v_org and lt.consent_type = 'health_data'
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1;
    if v_sensitive_surum is null then
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- ── Kapı 6: mükerrer (K-C5) — aynı org+dönem+telefon+çocuk adı 'yeni'/
  --    'kabul' iken ikinci başvuru. `prereg_submissions_tekil_idx` İLE AYNI
  --    kolon kümesi.
  if exists (
    select 1 from prereg_submissions ps
    where ps.organization_id = v_org
      and ps.period = v_period
      and ps.guardian_phone = v_guardian_phone
      and lower(ps.child_first_name) = lower(v_first)
      and lower(ps.child_last_name) = lower(v_last)
      and ps.status in ('yeni', 'kabul')
      and ps.deleted_at is null
  ) then
    raise exception 'gecersiz_durum';
  end if;

  -- ── Yazma. ────────────────────────────────────────────────────────────
  v_ip := public.request_ip();

  -- ⚠ SQL'in yerleşik rastgele üretecinin çağrı sözdizimi (parantezli hâli)
  -- BİLEREK bu yorumda YAZILMAZ — S3'ün regresyon kapısı pg_get_functiondef'in
  -- KENDİ metnini tarar, o çağrı burada literal geçseydi kapıyı yanlış-pozitife
  -- düşürürdü. O üreteç kriptografik OLMAYAN, seed'lenebilir bir PRNG'dir
  -- (kura_shuffle.sql:4 zaten sıralamada bu üretecin kullanımını YASAKLIYOR).
  -- Bu değer bir erişim kapısıdır (TK 8 — numaralandırma sızdırmazlığı);
  -- gen_random_bytes() pgcrypto'dan gelir ve repo'da kura seed'i de bununla
  -- üretilir (20260803130000:38). Modulo yanlılığı rejection sampling ile
  -- giderilir.
  -- Uzunluk 5→6 (S1): charset 32→31 karaktere daraldığında entropi düşmesin
  -- diye (`ON-` + 6 × ~4.95 bit ≈ 30 bit).
  loop
    v_tracking_code := 'ON-';
    for v_i in 1..v_tc_len loop
      loop
        v_bayt := get_byte(gen_random_bytes(1), 0);
        exit when v_bayt < (256 / length(v_tc_charset))::int * length(v_tc_charset);
      end loop;
      v_tracking_code := v_tracking_code || substr(v_tc_charset, (v_bayt % length(v_tc_charset)) + 1, 1);
    end loop;
    exit when not exists (
      select 1 from prereg_submissions where organization_id = v_org and tracking_code = v_tracking_code
    );
    v_attempt := v_attempt + 1;
    exit when v_attempt > 10;
  end loop;

  insert into prereg_submissions (
    organization_id, period, child_first_name, child_last_name, birth_date, gender,
    child_national_id, guardian_name, guardian_phone, guardian_email, note,
    declared_priority, health_allergies, health_illnesses, health_medication_notes, health_special_condition,
    consent_kvkk, consent_kvkk_version, consent_kvkk_at,
    consent_sensitive, consent_sensitive_version, consent_sensitive_at,
    submitted_ip, tracking_code
  ) values (
    v_org, v_period, v_first, v_last, v_birth_date, v_gender,
    v_national_id, v_guardian_name, v_guardian_phone, v_guardian_email, v_note,
    v_declared, v_health_allergies, v_health_illnesses, v_health_medication_notes, v_health_special_condition,
    true, v_kvkk_surum, now(),
    v_consent_sensitive, v_sensitive_surum, case when v_consent_sensitive then now() else null end,
    v_ip, v_tracking_code
  )
  returning id into v_submission_id;

  -- TASARIM KARARI (diff PII taşımaz): yalnız submission_id + period.
  -- actor_id NULL — kimliksiz eylem.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, null, 'prereg.submitted', 'prereg_submission', v_submission_id,
          jsonb_build_object('submission_id', v_submission_id, 'period', v_period));

  return jsonb_build_object('id', v_submission_id, 'tracking_code', v_tracking_code);
end;
$$;

revoke execute on function public.submit_prereg(jsonb) from public;
revoke execute on function public.submit_prereg(jsonb) from anon;
revoke execute on function public.submit_prereg(jsonb) from authenticated;
grant  execute on function public.submit_prereg(jsonb) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. log_pii_view — 4. nesil (create or replace). TABAN: 20260822110000_
--    g26_erisim_log_okuma.sql:237-293 BİREBİR (kapı sırası: 1) kapalı
--    girdi 2) rol 3) satır guard'ı 4) IP dolumu 5) insert — HİÇBİRİ
--    değişmedi, child/staff_member dalları AYNEN). Yalnız ÜÇÜNCÜ bir
--    entity_type dalı EKLENDİ: `prereg_submission` × (child_national_id |
--    health) — bu dosyanın başlık yorumundaki "KEŞİF DÜZELTMESİ" AYNEN,
--    aşağıdaki reveal_prereg_national_id/log_prereg_health_view'in
--    ÇALIŞABİLMESİ için ZORUNLU. Rol kapısı `lottery.manage`
--    (prereg_submissions_staff_select RLS'iyle AYNI aile).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'lottery.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from prereg_submissions ps
      where ps.id = p_entity_id and ps.organization_id = p_org and ps.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

revoke execute on function public.log_pii_view(uuid, text, uuid, text) from public;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from anon;
revoke execute on function public.log_pii_view(uuid, text, uuid, text) from authenticated;
grant  execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. reveal_prereg_national_id(p_org, p_submission) — denetimli açığa
--    çıkarma (G21 reveal_driver_national_id kalıbı, log_pii_view'e
--    BAĞLANMIŞ hâli — kart §2 AYNEN).
-- ════════════════════════════════════════════════════════════════════

create function public.reveal_prereg_national_id(p_org uuid, p_submission uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_national_id text;
begin
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from prereg_submissions ps
    where ps.id = p_submission and ps.organization_id = p_org and ps.deleted_at is null
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  perform public.log_pii_view(p_org, 'prereg_submission', p_submission, 'child_national_id');

  select ps.child_national_id into v_national_id
  from prereg_submissions ps
  where ps.id = p_submission and ps.organization_id = p_org;

  return v_national_id;
end;
$$;

revoke execute on function public.reveal_prereg_national_id(uuid, uuid) from public;
revoke execute on function public.reveal_prereg_national_id(uuid, uuid) from anon;
revoke execute on function public.reveal_prereg_national_id(uuid, uuid) from authenticated;
grant  execute on function public.reveal_prereg_national_id(uuid, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. log_prereg_health_view(p_org, p_submission) — sağlık alanı
--    görüntüleme erişim logu (değer DÖNMEZ — çağıran zaten kolonu
--    okuyabiliyor, tek iş "gördüm" niyetini kaydetmek, log_pii_view'in
--    KENDİ tasarım amacı AYNEN).
-- ════════════════════════════════════════════════════════════════════

create function public.log_prereg_health_view(p_org uuid, p_submission uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from prereg_submissions ps
    where ps.id = p_submission and ps.organization_id = p_org and ps.deleted_at is null
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  perform public.log_pii_view(p_org, 'prereg_submission', p_submission, 'health');
end;
$$;

revoke execute on function public.log_prereg_health_view(uuid, uuid) from public;
revoke execute on function public.log_prereg_health_view(uuid, uuid) from anon;
revoke execute on function public.log_prereg_health_view(uuid, uuid) from authenticated;
grant  execute on function public.log_prereg_health_view(uuid, uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. promote_prereg_submission(p_org, p_submission, p jsonb) — terfi.
--    Altı kapı: yetkisiz → abonelik_yok → ozellik_yok → girdi (satır
--    bulunamadı) → durum (status<>'yeni') → kura_kilitli. AYNI işlemde
--    applications satırı DOĞRUDAN INSERT edilir (save_application RPC'si
--    ÇAĞRILMAZ — o RPC'nin kendi consent_* "personel şahitliğinde rıza"
--    yan etkisi burada YANLIŞ bir beyan üretirdi; prereg'in KENDİ KVKK/
--    hassas rıza izi zaten prereg_submissions'ta durur, applications.
--    consent_* kolonları dokunulmadan varsayılan false/null kalır — bu
--    DOĞRU/dürüst temsildir, YASAK #3'ün "save_application dokunulmaz"
--    kuralına da uyar).
--    priority_flags YALNIZ p'den (TK7 — declared_priority KULLANILMAZ);
--    location_id de p'den (personel kampüs seçer, current_location_ids
--    üyelik kapısı save_application'ın KENDİ lokasyon damgası kapısıyla
--    AYNI). location_id p'de YOKSA `set_location_id_default` trigger'ı
--    (20260812100000:104-137) devreye girer (tek-kampüslü org'da otomatik,
--    çok-kampüslü org'da NOT NULL fail-closed reddeder — save_application
--    İLE AYNI davranış).
--
--    ⚠ H1 EK (Opus kesin hüküm) — ozellik_yok + kura_kilitli, save_
--    application'ın CREATE dalındaki İKİ kapısının ikizi (20260819140000_
--    g26_riza_ui_rpc.sql:203, :290-296) — aynı iş kuralı iki kapıdan
--    geçiyordu, biri korumasızdı: kurası çekilmiş döneme terfi, havuz-DIŞI
--    application doğururdu. reject_prereg_submission'a EKLENMEZ (red bir
--    application yaratmaz).
-- ════════════════════════════════════════════════════════════════════

create function public.promote_prereg_submission(p_org uuid, p_submission uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_sub prereg_submissions%rowtype;
  v_priority_flags jsonb;
  v_location_id uuid;
  v_application_id uuid;
begin
  -- Kapı 1: yetkisiz.
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2: abonelik_yok.
  if not exists (
    select 1 from subscriptions s where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Kapı 3: ozellik_yok — G30 5/C: save_application'ın CREATE dalındaki
  -- İKİ kapısının ikizi (20260819140000:203, :290-296) — aynı iş kuralı
  -- iki kapıdan geçiyordu, biri korumasızdı: kurası çekilmiş döneme
  -- terfi, havuz-DIŞI application doğururdu.
  if not public.effective_feature(p_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- Kapı 4: girdi — başvuru org-korelasyonlu VAR mı.
  select * into v_sub from prereg_submissions
  where id = p_submission and organization_id = p_org and deleted_at is null
  for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı 5: durum — yalnız 'yeni'.
  if v_sub.status <> 'yeni' then
    raise exception 'gecersiz_durum';
  end if;

  -- Kapı 6: kura_kilitli — G30 5/C: save_application'ın CREATE dalındaki
  -- İKİ kapısının ikizi (20260819140000:203, :290-296) — aynı iş kuralı
  -- iki kapıdan geçiyordu, biri korumasızdı: kurası çekilmiş döneme
  -- terfi, havuz-DIŞI application doğururdu. Emsal gövde (:290-296)
  -- BİREBİR uyarlandı — yalnız v_period yerine v_sub.period okunur.
  if exists (
    select 1 from lotteries
    where organization_id = p_org and period = v_sub.period and status in ('drawn', 'approved')
  ) then
    raise exception 'kura_kilitli';
  end if;

  -- TK7 — priority_flags YALNIZ p'den.
  v_priority_flags := coalesce(p->'priority_flags', '{}'::jsonb);
  if jsonb_typeof(v_priority_flags) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_location_id is not null and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  insert into applications (
    organization_id, period, child_first_name, child_last_name, birth_date, gender,
    guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id
  ) values (
    p_org, v_sub.period, v_sub.child_first_name, v_sub.child_last_name, v_sub.birth_date, v_sub.gender,
    v_sub.guardian_name, v_sub.guardian_phone, v_sub.guardian_email, v_priority_flags, v_sub.note, 'pending', v_location_id
  )
  returning id into v_application_id;

  update prereg_submissions
  set status = 'kabul', application_id = v_application_id, resolved_by = auth.uid(), resolved_at = now()
  where id = p_submission and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'prereg.promoted', 'prereg_submission', p_submission,
          jsonb_build_object('submission_id', p_submission, 'application_id', v_application_id, 'period', v_sub.period));

  return v_application_id;
end;
$$;

revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from public;
revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from anon;
revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.promote_prereg_submission(uuid, uuid, jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. reject_prereg_submission(p_org, p_submission, p jsonb) — red. Dört
--    kapı: yetkisiz → abonelik_yok → girdi (satır + gerekçe) → durum
--    (status<>'yeni').
-- ════════════════════════════════════════════════════════════════════

create function public.reject_prereg_submission(p_org uuid, p_submission uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_sub prereg_submissions%rowtype;
  v_note text;
begin
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_sub from prereg_submissions
  where id = p_submission and organization_id = p_org and deleted_at is null
  for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Gerekçe ZORUNLU (dekont reddet kalıbı AYNEN).
  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is null or length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_sub.status <> 'yeni' then
    raise exception 'gecersiz_durum';
  end if;

  update prereg_submissions
  set status = 'red', resolution_note = v_note, resolved_by = auth.uid(), resolved_at = now()
  where id = p_submission and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'prereg.rejected', 'prereg_submission', p_submission,
          jsonb_build_object('submission_id', p_submission, 'period', v_sub.period));
end;
$$;

revoke execute on function public.reject_prereg_submission(uuid, uuid, jsonb) from public;
revoke execute on function public.reject_prereg_submission(uuid, uuid, jsonb) from anon;
revoke execute on function public.reject_prereg_submission(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.reject_prereg_submission(uuid, uuid, jsonb) to authenticated, service_role;
