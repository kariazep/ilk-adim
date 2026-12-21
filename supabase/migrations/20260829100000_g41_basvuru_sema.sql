-- G41 Görev 1 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §4, §4.2,
-- §4.3) — Kura v2'nin başvuru tarafı şeması: `applications`a konum
-- (havuz/doğrudan/havuz dışı) + aile grubu + sınıf tercihi kolonları, iki
-- yeni tablo (`application_family_groups`, `application_class_requests`) +
-- `anonimize_lottery_applications`'ın kapsam genişlemesi.
--
-- Bu migration YALNIZ şema + RLS + grant kurar; RPC'ler (save_family_group,
-- save_class_request, save_application'ın konum dalı, …) SONRAKİ görevlerin
-- kapsamıdır — brief §4.6 tablosundaki RPC envanteri burada YOKTUR.
--
-- G40 grant modeli (CLAUDE.md, teknik-mimari.md §4.6) — iki yeni tablo
-- "kimse erişemez" DOĞAR (20260828260000:123-125 default privileges revoke
-- zaten bunu sağlıyor); yine de depo kalıbı gereği açık üçlü revoke +
-- yalnız gereken `grant select … to authenticated` yazılır. Yeni fonksiyon
-- YOK (yalnız `create or replace` — mevcut `anonimize_lottery_applications`
-- zaten üçlü revoke'unu 20260804110000:322-323'te taşıyor, burada
-- TEKRARLANIR — create or replace tanımı DEĞİŞTİRSE de ACL'i DEĞİŞTİRMEZ,
-- ama açık yazım disiplinine uyulur).
--
-- Her yeni tabloya G38 `destek_yazma_bekci` trigger'ı (66_mfa_aal_politika
-- + 90_g38 kör-taramaları BUNU zorunlu kılar — yeni tablo eklenip trigger
-- unutulursa o bekçiler kırmızıya döner) ve G25 `mfa_aal2_kapisi`
-- restrictive policy AÇIKÇA eklenir (66_mfa_aal_politika.sql:141-148 kör
-- taraması aynı şekilde zorunlu kılar).
--
-- GERİ ALMA (ters sırada):
--   create or replace function public.anonimize_lottery_applications()
--     -- 20260804110000_consents.sql:294-320 gövdesini AYNEN geri yükle
--     -- (status='waitlisted' TEK koşulu, position_note=null SATIRI OLMADAN).
--   drop trigger if exists destek_yazma_bekci on public.application_class_requests;
--   drop trigger if exists destek_yazma_bekci on public.application_family_groups;
--   drop policy if exists mfa_aal2_kapisi on public.application_class_requests;
--   drop policy if exists mfa_aal2_kapisi on public.application_family_groups;
--   drop policy if exists "application_class_requests_select" on public.application_class_requests;
--   drop policy if exists "application_family_groups_select" on public.application_family_groups;
--   drop table if exists public.application_class_requests;
--   alter table public.applications drop constraint if exists applications_family_group_id_fk;
--   drop table if exists public.application_family_groups;
--   alter table public.applications
--     drop constraint if exists applications_special_education_reason_check,
--     drop constraint if exists applications_special_education_consent_check,
--     drop constraint if exists applications_age_group_override_check,
--     drop constraint if exists applications_position_note_required_check,
--     drop constraint if exists applications_position_note_length_check,
--     drop constraint if exists applications_position_reason_code_check,
--     drop constraint if exists applications_lottery_position_check,
--     drop column if exists withdrawn_after_lock,
--     drop column if exists preferred_class_ids,
--     drop column if exists family_group_id,
--     drop column if exists special_education,
--     drop column if exists age_group_key_override,
--     drop column if exists position_note,
--     drop column if exists position_reason_code,
--     drop column if exists lottery_position,
--     drop constraint if exists applications_org_id_unique;

-- ════════════════════════════════════════════════════════════════════
-- 1. `applications` — bileşik FK'ler için `unique (organization_id, id)`
--    (§4 girişi — İSTİSNASIZ kuralı).
-- ════════════════════════════════════════════════════════════════════

alter table applications
  add constraint applications_org_id_unique unique (organization_id, id);

-- ════════════════════════════════════════════════════════════════════
-- 2. `applications` — konum/aile/talep kolonları (§4.2 AYNEN).
-- ════════════════════════════════════════════════════════════════════

alter table applications
  add column lottery_position       text not null default 'havuz',
  add column position_reason_code   text,
  add column position_note          text,
  add column age_group_key_override text,
  add column special_education      boolean not null default false,
  add column family_group_id        uuid,
  add column preferred_class_ids    uuid[] not null default '{}',
  add column withdrawn_after_lock   boolean not null default false;

-- Konum CHECK'i.
alter table applications
  add constraint applications_lottery_position_check
    check (lottery_position in ('havuz', 'dogrudan', 'havuz_disi'));

-- Konum × gerekçe kodu eşlemesi (§4.2 tablosu AYNEN) — 'havuz' → NULL,
-- 'dogrudan' → yedi kapalı kod, 'havuz_disi' → dört kapalı kod. ⚠
-- `position_reason_code is not null` KOŞULU KASITLI: salt `in (liste)`
-- NULL operandla FALSE değil NULL döner (SQL üçlü mantık) ve CHECK NULL'ı
-- İHLAL SAYMAZ — bu koşul olmadan 'dogrudan'/'havuz_disi' NULL gerekçeyle
-- sessizce KAYARDI, K5'in "ikisi de gerekçeli" kararını BOŞALTIRDI.
alter table applications
  add constraint applications_position_reason_code_check
    check (
      (lottery_position = 'havuz' and position_reason_code is null)
      or (lottery_position = 'dogrudan' and position_reason_code is not null and position_reason_code in (
            'sehit_gazi', 'ozel_egitim', 'personel_cocugu', 'koruma_altinda',
            'milli_sporcu', 'okul_karari', 'diger'))
      or (lottery_position = 'havuz_disi' and position_reason_code is not null and position_reason_code in (
            'yas_disi', 'belge_eksik', 'okul_karari', 'diger'))
    );

-- position_note ≤500; 'okul_karari'/'diger' gerekçesinde ZORUNLU (§4.2).
alter table applications
  add constraint applications_position_note_length_check
    check (position_note is null or char_length(position_note) <= 500);

alter table applications
  add constraint applications_position_note_required_check
    check (
      (position_reason_code is distinct from 'okul_karari'
       and position_reason_code is distinct from 'diger')
      or (position_note is not null and char_length(btrim(position_note)) > 0)
    );

-- age_group_key_override yalnız 'dogrudan' konumda dolabilir ("kilitte grup
-- listesinde olmalı" denetimi RPC/kilit anında yapılır — bu tablo seviyesi
-- CHECK'in kapsamı DEĞİL, criteria.age_groups'a bağımlı bir kural).
alter table applications
  add constraint applications_age_group_override_check
    check (age_group_key_override is null or lottery_position = 'dogrudan');

-- Özel eğitim — rıza zinciri (§4.2 AYNEN, iki CHECK):
--   1) special_education=true iken consent_health_data ZORUNLU rıza.
--   2) position_reason_code='ozel_egitim' iken hem special_education hem
--      consent_health_data true OLMAK ZORUNDA (consent_health_data kolonu
--      20260819120000_g26_basvuru_riza.sql:90-94'te zaten var).
alter table applications
  add constraint applications_special_education_consent_check
    check (not special_education or consent_health_data);

alter table applications
  add constraint applications_special_education_reason_check
    check (position_reason_code <> 'ozel_egitim' or (special_education and consent_health_data));

-- ════════════════════════════════════════════════════════════════════
-- 3. `application_family_groups` — §4.3 DDL AYNEN.
-- ════════════════════════════════════════════════════════════════════

create table application_family_groups (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  period text not null,
  draw_together boolean not null default true,      -- K4
  class_preference text not null default 'ayni'
    check (class_preference in ('ayni', 'ayri', 'farketmez')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create index on application_family_groups (organization_id);

create trigger set_updated_at before update on public.application_family_groups
  for each row execute function public.set_updated_at();

-- `applications.family_group_id` bileşik FK — tablo VAR OLDUKTAN sonra
-- bağlanır (§4 girişi: "İSTİSNASIZ" bileşik FK kuralı). ⚠ DÜZELTME (inceleme
-- turu 1, kontrolör ruling): `on delete set null` YAZILMAZ — kolon listesi
-- verilmeden bir bileşik FK'de `on delete set null`, TÜM referans
-- kolonlarını (organization_id DAHİL) null'lamaya çalışır ve applications.
-- organization_id `not null` olduğundan aile grubu silindiğinde ham 23502
-- ile çöker. Belgeli tuzak: 20260813150000_g21_sofor_staff_bilesik_fk.sql:
-- 22-33, 20260814100000_g22_vasi_sema.sql:154-170 (PG-sürüm riskli `set
-- null (kolon)` biçimi de KULLANILMAZ — G21/G22 emsali NO ACTION'dır).
-- Varsayılan NO ACTION bırakılır: bağlı bir applications satırı varken aile
-- grubu SİLİNEMEZ (23503); bağ temizliği Görev 7'nin `save_family_group`
-- RPC'sinin (leave/delete dalı) işidir — o dal `applications.family_group_id`'yi
-- AÇIKÇA null'lar, sonra grup satırını siler.
alter table applications
  add constraint applications_family_group_id_fk
    foreign key (organization_id, family_group_id)
    references application_family_groups(organization_id, id);

create index on applications (family_group_id) where family_group_id is not null;

-- ════════════════════════════════════════════════════════════════════
-- 4. `application_class_requests` — §4.3 DDL AYNEN (kanonik çift sırası
--    `application_id < other_application_id`; RPC girişte sıralar).
-- ════════════════════════════════════════════════════════════════════

create table application_class_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  period text not null,
  application_id uuid not null,
  other_application_id uuid not null,
  kind text not null check (kind in ('ayni', 'ayri')),
  source text not null default 'veli' check (source in ('veli', 'okul')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (application_id < other_application_id),   -- kanonik sıra; RPC girişte sıralar
  unique (application_id, other_application_id),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade,
  foreign key (organization_id, other_application_id) references applications(organization_id, id) on delete cascade
);

create index on application_class_requests (organization_id);

-- ════════════════════════════════════════════════════════════════════
-- 5. RLS — `applications` üzerinden `exists` kalıbı (org + `role_can
--    ('lottery.manage')` + lokasyon, `applications_select` policy'sinin
--    İKİZİ — 20260812110000_g20_lokasyon_rls.sql:235-240). Yazma policy'si
--    YOK (kart §3, spec §4.3) — yazma SONRAKİ görevlerin DEFINER RPC'leri.
-- ════════════════════════════════════════════════════════════════════

alter table application_family_groups enable row level security;

create policy "application_family_groups_select" on application_family_groups
  for select using (
    exists (
      select 1 from applications a
      where a.organization_id = application_family_groups.organization_id
        and a.family_group_id = application_family_groups.id
        and public.role_can(coalesce(public.current_role(a.organization_id), ''), 'lottery.manage')
        and a.location_id in (select public.current_location_ids(a.organization_id))
    )
  );

alter table application_class_requests enable row level security;

create policy "application_class_requests_select" on application_class_requests
  for select using (
    exists (
      select 1 from applications a
      where a.organization_id = application_class_requests.organization_id
        and a.id = application_class_requests.application_id
        and public.role_can(coalesce(public.current_role(a.organization_id), ''), 'lottery.manage')
        and a.location_id in (select public.current_location_ids(a.organization_id))
    )
  );

-- G25 aal2 kapısı (66_mfa_aal_politika.sql kör-taraması ZORUNLU kılar).
create policy mfa_aal2_kapisi on public.application_family_groups
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.application_class_requests
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar — DO döngüsü yalnız BU migration'dan ÖNCEki tabloları kapsadı).
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.application_family_groups
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.application_class_requests
  for each statement execute function public.destek_yazma_bekci();

-- ════════════════════════════════════════════════════════════════════
-- 6. Grant bloğu — G40 modeli (CLAUDE.md): yeni tablo "kimse erişemez"
--    doğar (20260828260000:123-125 default privileges bunu zaten sağlar);
--    açık üçlü revoke + yalnız gereken `select` grant'ı YİNE DE yazılır
--    (depo kalıbı — açık yazım sözleşmesi). Sequence YOK (id `gen_random_
--    uuid()` ile üretilir, `bigserial`/`serial` kullanılmadı).
-- ════════════════════════════════════════════════════════════════════

revoke all on table public.application_family_groups   from public, anon, authenticated;
revoke all on table public.application_class_requests   from public, anon, authenticated;
grant select on table public.application_family_groups  to authenticated;
grant select on table public.application_class_requests to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 7. `anonimize_lottery_applications` — kapsam genişlemesi (§4.2 AYNEN).
--    TABAN: 20260804110000_consents.sql:294-320 BİREBİR (idempotent koruma
--    `child_first_name <> 'ANONİM'`, 6 aylık dönem-sonu eşiği, SET listesi
--    — HİÇBİRİ değişmedi). Eklenen: WHERE'in durum koşulu `status=
--    'waitlisted'` TEKİNDEN `status='waitlisted' OR (status='pending' AND
--    lottery_position='havuz_disi')`'e genişler; SET listesine `position_
--    note = null` eklenir (havuz dışı başvurunun serbest-metin gerekçesi
--    de kişisel veri taşıyabilir — aynı anonimleştirme sözleşmesine tabi).
--    Grant/cron/audit-yok kararı DEĞİŞMEDİ (create or replace ACL'i
--    ETKİLEMEZ; 20260804110000:322-323'teki üçlü revoke + service_role
--    grant'ı GEÇERLİLİĞİNİ KORUR, burada tekrar yazılır — açık sözleşme).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.anonimize_lottery_applications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  update applications
  set
    child_first_name = 'ANONİM',
    child_last_name = 'ANONİM',
    guardian_name = 'ANONİM',
    guardian_phone = 'ANONİM',
    guardian_email = null,
    priority_flags = '{}'::jsonb,
    position_note = null
  where (status = 'waitlisted' or (status = 'pending' and lottery_position = 'havuz_disi'))
    and child_first_name <> 'ANONİM'
    and period ~ '^\d{4}-\d{4}$'
    and ((substring(period from 6 for 4))::int || '-08-31')::date <= (v_today - interval '6 months')::date;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.anonimize_lottery_applications() from public, anon, authenticated;
grant execute on function public.anonimize_lottery_applications() to service_role;
