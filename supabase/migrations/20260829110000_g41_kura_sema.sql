-- G41 Görev 2 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4,
-- §4.1, §4.3, §4.4) — Kura v2'nin kura tarafı şeması: `locked` durumu (K2
-- kilit/çekim ayrımı), `lotteries`a tören/beacon/salon/komisyon kolonları,
-- ALTI yeni tablo (`lottery_entries`, `lottery_entry_secrets`,
-- `lottery_secrets`, `lottery_events`, `lottery_unmet_requests`,
-- `lottery_placement_events`), ve `lottery_results`/`lottery_snapshots`ın
-- yaş-grubu-bazlı/kilit-bazlı yeniden şekillenmesi (v1→v2 geçişi).
--
-- Bu migration YALNIZ şema + RLS + grant kurar; YENİ RPC'ler (lottery_lock,
-- lottery_draw, lottery_unlock, lottery_reschedule, lottery_set_stage, …)
-- SONRAKİ görevlerin kapsamıdır — spec §4.6 RPC envanteri burada YOKTUR.
--
-- TEK İSTİSNA (kapsam DEĞİL, uyumluluk yaması): `lottery_lock_draw` (v1'in
-- TEK çekiliş yolu, 20260812140000_g20_lokasyon_yetki.sql:158) `lottery_
-- results`a `age_group_key/candidate_no/placement_kind` OLMADAN insert
-- ediyordu — bu üç kolon şimdi NOT NULL + DEFAULT'suz olduğundan (§4.4
-- backfill sözleşmesi) fonksiyon HİÇ DEĞİŞTİRİLMEZSE her v1 çekilişi ham
-- 23502 (not-null ihlali) ile ÇÖKER (ampirik: `db reset` sonrası 17/18/49/
-- 58/71 numaralı pgTAP dosyaları — G41 ile İLGİSİZ modüllerin fikstürleri —
-- bu yüzden kırmızıya döndü). Bu davranış BOZULMASI (stale bir test iddiası
-- DEĞİL) — SÜREÇ kuralı gereği ("davranış bozulduysa migration'ı düzelt")
-- fonksiyon `create or replace` İLE, TEK satır (INSERT'e üç sabit v1 değeri
-- eklenir: 'v1'/rank/'kura' — TAM OLARAK backfill'in kullandığı üçlü)
-- dışında BİREBİR KORUNARAK yeniden yazılır (aşağıda §8). Yeni iş kuralı
-- YOK, yalnız v2 şemasıyla uyumlu kalması sağlanıyor; v1 kuraların gerçek
-- çekiliş DAVRANIŞI (kimlik/sıra/kova/hash) TAMAMEN AYNI kalır.
--
-- G40 grant modeli (CLAUDE.md, teknik-mimari.md §4.6) — yeni tablo/sequence
-- "kimse erişemez" DOĞAR (20260828260000:123-138 default privileges revoke
-- zaten bunu anon/authenticated için sağlıyor); açık üçlü revoke + yalnız
-- gereken `grant select … to authenticated` YİNE DE yazılır (depo kalıbı —
-- açık yazım disiplini, 20260829100000_g41_basvuru_sema.sql emsali). İKİ
-- GİZLİ tablo (`lottery_secrets`, `lottery_entry_secrets`) için EK olarak
-- `service_role`den de revoke edilir — G40'ın default-priv revoke'u
-- YALNIZ anon/authenticated'i kapsar (20260828260000:116-121), `service_role`
-- default ACL ile tam erişim ALIR; gizli tablolarda bu varsayılan AÇIKÇA
-- kapatılır (spec §4.3 RLS paragrafı).
--
-- Yeni fonksiyon `kura_komisyon_uyeleri_gecerli` — G40 "yeni fonksiyon
-- 'kimse erişemez' DOĞAMAZ" kuralı (CLAUDE.md) gereği üçlü revoke taşır;
-- fonksiyon yalnız `lotteries_commission_members_check` CHECK'inden çağrılır
-- (CHECK içinde alt sorgu YASAK — `unnest()` bu yüzden fonksiyon gövdesine
-- taşındı, ampirik: PostgreSQL "cannot use subquery in check constraint").
--
-- Her yeni tabloya G38 `destek_yazma_bekci` trigger'ı (90_g38 kör-taraması
-- BUNU zorunlu kılar) ve G25 `mfa_aal2_kapisi` restrictive policy AÇIKÇA
-- eklenir (66_mfa_aal_politika.sql kör-taraması aynı şekilde zorunlu kılar)
-- — İKİ GİZLİ TABLO DAHİL (spec §4.3: "RLS açık, YALNIZ mfa restrictive
-- policy" — permissive policy YOK, dolayısıyla mfa restrictive policy'nin
-- SELECT'i FİİLEN etkilemez, ama G25 kör-taraması tabloyu istisnasız arar).
--
-- GERİ ALMA (ters sırada):
--   -- lottery_lock_draw uyumluluk yaması geri alınır (20260812140000_g20_
--   -- lokasyon_yetki.sql:158-507 gövdesini AYNEN, ÜÇ YENİ ALAN OLMADAN geri
--   -- yükle — o dosyayı BİREBİR kopyala/yapıştır, bu migration'da DEĞİŞTİRME):
--   create or replace function public.lottery_lock_draw(p jsonb) ...
--   -- lottery_snapshots
--   alter table public.lottery_snapshots drop constraint if exists lottery_snapshots_lottery_id_lock_no_key;
--   alter table public.lottery_snapshots add constraint lottery_snapshots_lottery_id_key unique (lottery_id);
--   alter table public.lottery_snapshots drop column if exists lock_no;
--   -- lottery_results
--   alter table public.lottery_results drop constraint if exists lottery_results_lottery_id_age_group_key_rank_key;
--   alter table public.lottery_results add constraint lottery_results_lottery_id_rank_key unique (lottery_id, rank);
--   alter table public.lottery_results drop constraint if exists lottery_results_placement_kind_check;
--   alter table public.lottery_results
--     drop column if exists class_id,
--     drop column if exists placement_kind,
--     drop column if exists candidate_no,
--     drop column if exists age_group_key;
--   -- yeni altı tablo (FK bağımlıları önce)
--   drop table if exists public.lottery_placement_events;
--   drop table if exists public.lottery_unmet_requests;
--   drop table if exists public.lottery_events;
--   drop table if exists public.lottery_secrets;
--   drop table if exists public.lottery_entry_secrets;
--   drop table if exists public.lottery_entries;
--   -- lotteries — yeni kolonlar
--   alter table public.lotteries
--     drop column if exists draw_failed_at,
--     drop column if exists public_until,
--     drop column if exists ceremony_notes,
--     drop column if exists commission_members,
--     drop column if exists assignment_hash,
--     drop column if exists rules_hash,
--     drop column if exists mix_seed,
--     drop column if exists salon_entropy_method,
--     drop column if exists salon_entropy,
--     drop column if exists beacon_mode,
--     drop column if exists beacon_randomness,
--     drop column if exists beacon_signature,
--     drop column if exists beacon_round,
--     drop column if exists beacon_chain,
--     drop column if exists unlock_count,
--     drop column if exists lock_no,
--     drop column if exists ceremony_stage,
--     drop column if exists ceremony_at;
--   -- lotteries — durum makinesi + partial unique eski hâline döner
--   drop index if exists public.lotteries_org_period_active_uq;
--   create unique index lotteries_org_period_active_uq on public.lotteries (organization_id, period)
--     where status in ('draft', 'drawn');
--   alter table public.lotteries drop constraint lotteries_status_check;
--   alter table public.lotteries add constraint lotteries_status_check
--     check (status in ('draft', 'drawn', 'approved'));
--   -- yardımcı fonksiyon
--   drop function if exists public.kura_komisyon_uyeleri_gecerli(text[]);


-- ════════════════════════════════════════════════════════════════════
-- 0. Yardımcı fonksiyon — commission_members (≤5 üye × ≤80 karakter) CHECK
--    içinde çağrılır. `cardinality()` boş dizide 0 döner (array_length()'in
--    NULL tuzağının aksine); tek üyeli/boş dizi güvenle 0/1 ile ölçülür.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.kura_komisyon_uyeleri_gecerli(p_uyeler text[])
returns boolean
language sql
immutable
as $$
  select coalesce(cardinality(p_uyeler), 0) <= 5
    and coalesce((select max(char_length(uye)) from unnest(p_uyeler) as uye), 0) <= 80;
$$;

revoke all on function public.kura_komisyon_uyeleri_gecerli(text[]) from public, anon, authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 1. `lotteries.status` — 'locked' eklenir (§3 durum makinesi); mevcut
--    değerler (draft/drawn/approved) DEĞİŞMEZ. `lotteries_org_period_
--    active_uq` (20260803140000:43-45) yeniden kurulur: draft/locked/drawn
--    (approved HARİÇ — save_lottery'nin kendi exists() ön-kontrolüyle
--    aynı ilke, o kontrol approved'ı da kapsar).
-- ════════════════════════════════════════════════════════════════════

alter table lotteries drop constraint lotteries_status_check;
alter table lotteries add constraint lotteries_status_check
  check (status in ('draft', 'locked', 'drawn', 'approved'));

drop index if exists lotteries_org_period_active_uq;
create unique index lotteries_org_period_active_uq
  on lotteries (organization_id, period)
  where status in ('draft', 'locked', 'drawn');


-- ════════════════════════════════════════════════════════════════════
-- 2. `lotteries` — yeni kolonlar (§4.1 tablosu AYNEN). `quota`/`reserve_
--    count`/`seed`/`seed_hash`/`payload_hash`/`result_hash`/`verify_code`/
--    `locked_at`/`drawn_at` KORUNUR — bu migration onlara DOKUNMAZ.
-- ════════════════════════════════════════════════════════════════════

alter table lotteries
  add column ceremony_at         timestamptz,
  add column ceremony_stage      text not null default 'bekliyor',
  add column lock_no             int not null default 0,
  add column unlock_count        int not null default 0,
  add column beacon_chain        text,
  add column beacon_round        bigint,
  add column beacon_signature    text,
  add column beacon_randomness   text,
  add column beacon_mode         text,
  add column salon_entropy       text,
  add column salon_entropy_method text,
  add column mix_seed            text,
  add column rules_hash          text,
  add column assignment_hash     text,
  add column commission_members  text[],
  add column ceremony_notes      jsonb,
  add column public_until        timestamptz,
  add column draw_failed_at      timestamptz;

alter table lotteries
  add constraint lotteries_ceremony_stage_check
    check (ceremony_stage in ('bekliyor', 'baslatildi', 'beacon_bekleniyor', 'salon_girisi', 'cekildi'));

alter table lotteries
  add constraint lotteries_beacon_signature_check
    check (beacon_signature is null or beacon_signature ~ '^[0-9a-f]{96}$');

alter table lotteries
  add constraint lotteries_beacon_mode_check
    check (beacon_mode is null or beacon_mode in ('drand', 'salon'));

alter table lotteries
  add constraint lotteries_salon_entropy_check
    check (salon_entropy is null or salon_entropy ~ '^[0-9]{6}$');

alter table lotteries
  add constraint lotteries_salon_entropy_method_check
    check (salon_entropy_method is null or salon_entropy_method in ('veli_secimi', 'zar', 'diger'));

alter table lotteries
  add constraint lotteries_commission_members_check
    check (commission_members is null or public.kura_komisyon_uyeleri_gecerli(commission_members));


-- ════════════════════════════════════════════════════════════════════
-- 3. Yeni altı tablo — §4.3 DDL AYNEN. Bileşik FK'ler (`lottery_entries.
--    application_id`, `lottery_placement_events.application_id`)
--    `applications(organization_id, id)`e `on delete cascade` taşır —
--    Görev 1'in `application_family_groups` bağının aksine (orada NO
--    ACTION, çünkü kolon NULLABLE bir "bağ" idi) burada `application_id`
--    NOT NULL bir "aday-sahiplik" ilişkisi: cascade satırı SİLER, HİÇBİR
--    kolonu null'lamaya ÇALIŞMAZ, bu yüzden applications.organization_id
--    not null olsa da 23502 riski YOKTUR (Görev 1 yorumundaki tuzak
--    yalnız `on delete set null`de oluşur). `lottery_placement_events.
--    class_id` TEK kolonlu FK — `on delete set null` GÜVENLİDİR.
-- ════════════════════════════════════════════════════════════════════

create table lottery_entries (                 -- kilit artefaktı; kamuya açık kısım
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  application_id uuid not null,
  candidate_no int not null,                   -- 1..N; kilit açılsa da KALICI (E6)
  age_group_key text not null,
  position text not null check (position in ('havuz', 'dogrudan')),
  tier_index int not null,                     -- §5.4 adım 5c; kilitte hesaplanır
  family_group_no int,                         -- candidate_no ASC ilk görülme sırası, 1'den
  draw_together boolean not null default false,
  class_preference text not null default 'farketmez',
  gender text not null default 'unspecified',
  age_months int not null,
  age_bucket text not null check (age_bucket in ('buyuk', 'kucuk')),
  preferred_class_ids uuid[] not null default '{}',  -- grubun class_ids'iyle kesişim, class_ids sırasında
  name_commitment text not null,               -- §5.0
  se_commitment text not null,                 -- §5.0; aday bazlı SE kamuya çıkmaz (E2)
  initials text not null,                      -- yalnız show_initials açıkken EF döndürür
  created_at timestamptz not null default now(),
  unique (lottery_id, candidate_no),
  unique (lottery_id, application_id),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade
);

create index on lottery_entries (organization_id);

create table lottery_entry_secrets (           -- GİZLİ: dört rolden revoke; yalnız mfa restrictive policy
  organization_id uuid not null references organizations(id) on delete cascade,
  entry_id uuid primary key references lottery_entries(id) on delete cascade,
  nonce text not null,                         -- 16 hex; KALICI (E6)
  access_code text not null,                   -- 8 karakter, charset ABCDEFGHJKMNPQRSTUVWXYZ23456789
  special_education boolean not null
);
create unique index on lottery_entry_secrets (organization_id, access_code);
create index on lottery_entry_secrets (organization_id);

create table lottery_secrets (                 -- GİZLİ (aynı kalıp)
  organization_id uuid not null references organizations(id) on delete cascade,
  lottery_id uuid primary key references lotteries(id) on delete cascade,
  school_seed bytea not null
);
create index on lottery_secrets (organization_id);

create table lottery_events (                  -- PII'siz; kamuya açık
  organization_id uuid not null references organizations(id) on delete cascade,
  id bigserial primary key,
  lottery_id uuid not null references lotteries(id) on delete cascade,
  seq int not null,
  kind text not null check (kind in ('locked', 'beacon_pinned', 'unlocked', 'rescheduled',
    'ceremony_started', 'beacon_fetched', 'beacon_fallback', 'seed_revealed', 'group_drawn',
    'assigned', 'constraint_relaxed', 'unmet_summary', 'drawn', 'approved', 'reserve_called')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (lottery_id, seq)
);
-- PII kapısı (pgTAP): payload string alanlarında TCKN/telefon deseni yalnız hex-olmayan alanlarda
-- ve sınır kontrollü ((^|[^0-9a-f])\d{11}([^0-9a-f]|$)); tarih taşıyan alanlar sabit allowlist
-- (ceremony_at, old_ceremony_at, new_ceremony_at); isim alanı hiç yok.

create index on lottery_events (organization_id);

create table lottery_unmet_requests (          -- personel; tutanak eki
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  age_group_key text not null,
  candidate_no int not null,
  other_candidate_no int,
  kind text not null check (kind in ('ayni', 'ayri', 'aile_ayri', 'aile_gruplar_arasi',
    'aile_bolundu', 'tercih_sinif', 'kaynastirma_tavani', 'kapasite_bolme')),
  created_at timestamptz not null default now()
);

create index on lottery_unmet_requests (organization_id);
create index on lottery_unmet_requests (lottery_id);

create table lottery_placement_events (        -- onay sonrası hareketler (E8)
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  kind text not null check (kind in ('vacated', 'reserve_promoted')),
  application_id uuid not null,
  from_candidate_no int, to_candidate_no int,
  class_id uuid references classes(id) on delete set null,
  split boolean not null default false,        -- aile bileti gerekçeli bölündü
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade
);

create index on lottery_placement_events (organization_id);
create index on lottery_placement_events (lottery_id);


-- ════════════════════════════════════════════════════════════════════
-- 4. RLS — `lottery_entries`, `lottery_events`, `lottery_unmet_requests`,
--    `lottery_placement_events` → `lottery_results_select` kalıbı (organization_id
--    doğrudan bu tablolarda da var — 20260808120000_merkez_policyler_b.sql:
--    66-69 emsali; coalesce fail-closed ile) + LOKASYON süzgeci (düzeltme
--    turu 1, B4, kontrolör kararı): dört tablonun HİÇBİRİNDE `location_id`
--    kolonu YOK (spec §4.3 DDL AYNEN, madde 3 yorumu) — bu yüzden
--    `lottery_results_select`in KENDİSİNİN sahip OLMADIĞI lokasyon filtresi
--    burada `lotteries` tablosuna `exists` ile JOIN edilerek eklenir
--    (`applications_select`/`lotteries_select`in 20260812110000_g20_
--    lokasyon_rls.sql:234-247'deki deseni — `location_id in (select
--    current_location_ids(org))` — AYNEN, yalnız dolaylı: kilit anındaki
--    `lotteries.location_id` üzerinden). Yazma policy'si YOK (yazma DEFINER
--    RPC işi, Görev 3+). `lottery_secrets`/`lottery_entry_secrets`: RLS
--    açık, HİÇBİR permissive policy YOK (spec §4.3) — SELECT her zaman
--    reddedilir; mfa restrictive policy YİNE DE eklenir (G25 kör-tarama
--    zorunluluğu).
-- ════════════════════════════════════════════════════════════════════

alter table lottery_entries enable row level security;
create policy "lottery_entries_select" on lottery_entries
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
    and exists (
      select 1 from lotteries l
      where l.id = lottery_entries.lottery_id
        and l.organization_id = lottery_entries.organization_id
        and l.location_id in (select public.current_location_ids(lottery_entries.organization_id))
    )
  );

alter table lottery_events enable row level security;
create policy "lottery_events_select" on lottery_events
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
    and exists (
      select 1 from lotteries l
      where l.id = lottery_events.lottery_id
        and l.organization_id = lottery_events.organization_id
        and l.location_id in (select public.current_location_ids(lottery_events.organization_id))
    )
  );

alter table lottery_unmet_requests enable row level security;
create policy "lottery_unmet_requests_select" on lottery_unmet_requests
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
    and exists (
      select 1 from lotteries l
      where l.id = lottery_unmet_requests.lottery_id
        and l.organization_id = lottery_unmet_requests.organization_id
        and l.location_id in (select public.current_location_ids(lottery_unmet_requests.organization_id))
    )
  );

alter table lottery_placement_events enable row level security;
create policy "lottery_placement_events_select" on lottery_placement_events
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'lottery.manage')
    and exists (
      select 1 from lotteries l
      where l.id = lottery_placement_events.lottery_id
        and l.organization_id = lottery_placement_events.organization_id
        and l.location_id in (select public.current_location_ids(lottery_placement_events.organization_id))
    )
  );

alter table lottery_entry_secrets enable row level security;
alter table lottery_secrets enable row level security;
-- Permissive policy KASITLI OLARAK YAZILMAZ (spec §4.3) — RLS açık +
-- permissive policy sıfır = her rol için (postgres/superuser hariç) daima
-- red; mfa restrictive policy aşağıda G25 zorunluluğu için eklenir.

-- G25 aal2 kapısı (66_mfa_aal_politika.sql kör-taraması ZORUNLU kılar) —
-- altı tablonun TAMAMINDA (gizli ikisi dahil).
create policy mfa_aal2_kapisi on public.lottery_entries
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.lottery_events
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.lottery_unmet_requests
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.lottery_placement_events
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.lottery_entry_secrets
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.lottery_secrets
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar) — altı tablonun TAMAMINDA.
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_entries
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_events
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_unmet_requests
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_placement_events
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_entry_secrets
  for each statement execute function public.destek_yazma_bekci();

create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.lottery_secrets
  for each statement execute function public.destek_yazma_bekci();


-- ════════════════════════════════════════════════════════════════════
-- 5. Grant bloğu — G40 modeli. Dört "normal" tablo: üçlü revoke (public,
--    anon, authenticated) + authenticated'a SELECT (RLS satır bazında
--    kısıtlar). İki GİZLİ tablo: dörtlü revoke (+ service_role) — G40'ın
--    default-priv revoke'u service_role'ü KAPSAMAZ (20260828260000:116-121
--    "service_role BİLİNÇLİ OLARAK DIŞARIDA"), bu yüzden AÇIKÇA alınır; HİÇ
--    grant verilmez (spec §4.3 — kimse, service_role DAHİL, tablo-ACL'iyle
--    erişemez; yazma DEFINER RPC'nin sahibi `postgres` bypass'ıyla olur).
-- ════════════════════════════════════════════════════════════════════

revoke all on table public.lottery_entries, public.lottery_events,
  public.lottery_unmet_requests, public.lottery_placement_events
  from public, anon, authenticated;
grant select on table public.lottery_entries, public.lottery_events,
  public.lottery_unmet_requests, public.lottery_placement_events
  to authenticated;

revoke all on table public.lottery_entry_secrets, public.lottery_secrets
  from public, anon, authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 6. `lottery_results` — §4.4 AYNEN. Üç yeni kolon ÖNCE NULLABLE eklenir
--    (candidate_no `rank`ten TÜRETİLİR — sabit bir `default` ifadesiyle
--    ifade edilemez, her satırın KENDİ rank'ine bağlıdır), TEK bir UPDATE
--    ile geriye dönük doldurulur, SONRA NOT NULL yapılır (hiçbir zaman
--    `default` almadılar — "default'suz" testi bu yüzden trivial doğru).
--    `class_id` NULLABLE kalır ("placed" için RPC garantisi NOT NULL,
--    Görev 3+ kapsamı).
-- ════════════════════════════════════════════════════════════════════

alter table lottery_results
  add column age_group_key text,
  add column candidate_no  int,
  add column placement_kind text,
  add column class_id uuid references classes(id) on delete set null;

-- Geçiş (v1): eski satırlar (age_group_key IS NULL) 'v1' grubuna, candidate_no
-- = rank, placement_kind = 'kura' alır. Boş DB'de (fikstürsüz `db reset`) bu
-- UPDATE 0 satır etkiler — no-op, DAVRANIŞ DEĞİŞTİRMEZ.
update lottery_results
  set age_group_key = 'v1', candidate_no = rank, placement_kind = 'kura'
  where age_group_key is null;

alter table lottery_results
  alter column age_group_key set not null,
  alter column candidate_no set not null,
  alter column placement_kind set not null;

alter table lottery_results
  add constraint lottery_results_placement_kind_check
    check (placement_kind in ('kura', 'dogrudan'));

alter table lottery_results drop constraint lottery_results_lottery_id_rank_key;
alter table lottery_results
  add constraint lottery_results_lottery_id_age_group_key_rank_key
    unique (lottery_id, age_group_key, rank);


-- ════════════════════════════════════════════════════════════════════
-- 7. `lottery_snapshots` — §4.4 AYNEN. Satırlar TARİHÇEDİR (unlock
--    SİLMEZ); `lock_no` kilit sayısını taşır, `unique(lottery_id)` →
--    `unique(lottery_id, lock_no)`.
-- ════════════════════════════════════════════════════════════════════

alter table lottery_snapshots add column lock_no int not null default 0;

alter table lottery_snapshots drop constraint lottery_snapshots_lottery_id_key;
alter table lottery_snapshots
  add constraint lottery_snapshots_lottery_id_lock_no_key
    unique (lottery_id, lock_no);


-- ════════════════════════════════════════════════════════════════════
-- 8. `lottery_lock_draw` uyumluluk yaması — TEK istisna (üstteki başlık
--    yorumu). Kaynak: 20260812140000_g20_lokasyon_yetki.sql:158-507
--    BİREBİR; İKİ fark: (a) INSERT satırı (üç yeni NOT NULL kolona
--    backfill'le AYNI v1 sabitleri: 'v1'/rank/'kura'); (b) düzeltme turu 1
--    (B3, kontrolör kararı) — status dalına `locked` reddi eklendi
--    (`gecersiz_durum`, kaynak fonksiyon `locked`'ı hiç TANIMIYORDU çünkü
--    o zaman bu durum yoktu). ACL `create or replace`te KORUNUR (Görev 1'in
--    `anonimize_lottery_applications` emsali) — yine de açık yazım
--    disiplini gereği revoke/grant AŞAĞIDA TEKRARLANIR (orijinal:
--    20260803130000_kura_rpc.sql:439-440).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_lock_draw(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;

  v_pool_ids uuid[];
  v_pool_first_names text[];
  v_pool_last_names text[];
  v_pool_birth_dates date[];
  v_pool_flags jsonb[];
  v_total_pool int;

  v_payload jsonb;
  v_payload_text text;
  v_payload_hash text;

  v_seed bytea;
  v_seed_hex text;
  v_seed_hash text;
  v_now timestamptz := now();

  v_tiers jsonb;
  v_tier jsonb;
  v_tier_index int;
  v_tier_keys text[];
  v_tier_ids uuid[];
  v_assigned boolean[];
  v_shuffled uuid[];
  v_global_order uuid[] := '{}';
  v_i int;
  v_key text;
  v_matches boolean;

  v_quota int;
  v_reserve_count int;
  v_placed_count int;
  v_reserve_result_count int;
  v_waitlisted_count int;

  v_rank int;
  v_app_id uuid;
  v_outcome text;
  v_new_status text;

  v_result_hash_text text;
  v_result_hash text;

  v_verify_code text;
  v_verify_set boolean := false;
  v_attempt int;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (fee_rpc kalıbı
  -- AYNEN — kapıların KENDİSİ buna ihtiyaç duyar; lottery_id ve sonrası
  -- BİLEREK kapılardan SONRAYA taşındı, üye OLMAYAN çağıranın bozuk biçimli
  -- lottery_id ile `yetkisiz` yerine `gecersiz_girdi` alması engellenir).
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
    v_lottery_id := (p->>'lottery_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_lottery_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Aşama 13 Görev 10 — advisory lock: aynı kuranın iki eşzamanlı draw
  -- çağrısını serileştirir (§7.2b) — ikinci bağlantı burada BİRİNCİ commit/
  -- rollback edene dek bloke olur, sonra aşağıdaki status kontrolünde
  -- kura_kilitli ile reddedilir (ikiz-bağlantı canlı deneyi: task-6-report.md).
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':lottery:' || v_lottery_id::text)::bigint);

  -- ── Kura satırını kilitle-oku. id+organization_id TEK sorguda filtrelenir
  --    (record_payment/cancel_invoice deseni AYNEN) — yanlış org da "bulunamadı"
  --    ile aynı yola düşer, bilgi sızdırmaz (ayrı bir "org uyuşmazsa" dalı
  --    GEREKMEZ, sorgu zaten ikisini TEK koşulda birleştiriyor). ──────────
  select * into v_lottery from lotteries
  where id = v_lottery_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  -- G41 Görev 2 düzeltme turu 1 (B3, kontrolör kararı): `lotteries.status`
  -- artık DÖRT değerli (draft/locked/drawn/approved — §1). v1'in TEK
  -- çekiliş yolu `locked`'ı TANIMIYOR (kilit/çekim ayrımı v2'nin K2 kararı,
  -- `lottery_lock`/`lottery_draw` RPC'leri SONRAKİ görevlerin kapsamı) —
  -- bu yüzden `locked` durumundaki bir kurada v1 `lottery_lock_draw`
  -- çağrısı durum makinesi dışı bir geçiş sayılır: `gecersiz_durum` (§4.7
  -- tablosu). `drawn`/`approved` dalları DEĞİŞMEDİ.
  if v_lottery.status = 'locked' then
    raise exception 'gecersiz_durum';
  elsif v_lottery.status = 'drawn' then
    raise exception 'kura_kilitli';
  elsif v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  end if;
  -- Buraya ulaşıldıysa status='draft' (CHECK kısıtı artık dört değerli;
  -- locked/drawn/approved üç dalda yukarıda elendi).

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ── Havuz: dönemin uygun başvuruları, kanonik id::text ASC sırayla.
  --    FOR UPDATE (CTE içinde) — bu satırları transaction sonuna kadar
  --    kilitler; snapshot'ın "itiraz kanıtı" vaadi başvuru verisinin commit
  --    anında GERÇEKTEN donduğunu garanti eder (yukarıdaki başlık notu). ──
  -- Görev 7 devir düzeltmesi (kontrolör eki #2): `for update` öncesine
  -- `order by id` eklendi — satır kilitleri artık DETERMİNİSTİK id sırasıyla
  -- alınır. Gerekçe: bu CTE org+period+status filtresine uyan TÜM başvuru
  -- satırlarını kilitler; filtre farklı olsa da aynı havuza denk gelebilecek
  -- iki eşzamanlı transaction (ör. ileride eklenecek bir başvuru-düzenleme
  -- akışı çoklu satır güncellerse) kilitleri HER ZAMAN aynı (id ASC) sırayla
  -- isteyeceğinden klasik "ters sıralı çift kilit" deadlock deseni (A:1→2
  -- beklerken B:2→1 bekler) yapısal olarak imkansız hale gelir. Postgres'te
  -- FOR UPDATE, ORDER BY'dan SONRAKİ (sıralanmış) çıktı satırları üzerinde
  -- yürüdüğünden kilit isteme sırası bu ORDER BY'ı izler. Davranış/sonuç
  -- AYNI kalır (yalnız kilit alma SIRASI değişir) — 17_kura_rpc.sql'in tüm
  -- assertion'ları etkilenmez.
  with pool as (
    select id, child_first_name, child_last_name, birth_date, priority_flags
    from applications
    where organization_id = v_org
      and period = v_lottery.period
      and status = 'pending'
      and deleted_at is null
    order by id
    for update
  )
  select
    array_agg(id order by id::text asc),
    array_agg(child_first_name order by id::text asc),
    array_agg(child_last_name order by id::text asc),
    array_agg(birth_date order by id::text asc),
    array_agg(priority_flags order by id::text asc)
  into v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags
  from pool;

  v_total_pool := coalesce(array_length(v_pool_ids, 1), 0);

  if v_total_pool = 0 then
    raise exception 'havuz_bos';
  end if;

  v_quota := v_lottery.quota;
  v_reserve_count := v_lottery.reserve_count;

  -- ── Kanonik JSON snapshot + payload_hash (mühür #2/#3) ───────────────
  select jsonb_agg(jsonb_build_object(
      'id', t.id, 'first_name', t.first_name, 'last_name', t.last_name,
      'birth_date', t.birth_date, 'priority_flags', t.priority_flags
    ) order by t.ord)
  into v_payload
  from unnest(v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags)
    with ordinality as t(id, first_name, last_name, birth_date, priority_flags, ord);

  select string_agg(
      t.id::text || '|' || t.first_name || '|' || t.last_name || '|' ||
      to_char(t.birth_date, 'YYYY-MM-DD') || '|' ||
      coalesce((select string_agg(kv.key || '=' || kv.value, ',' order by kv.key)
                from jsonb_each_text(t.priority_flags) kv), ''),
      E'\n' order by t.ord
    )
  into v_payload_text
  from unnest(v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags)
    with ordinality as t(id, first_name, last_name, birth_date, priority_flags, ord);

  v_payload_hash := encode(digest(v_payload_text, 'sha256'), 'hex');

  insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash)
  values (v_org, v_lottery_id, v_payload, v_payload_hash);

  -- ── COMMIT: seed üret, yalnız hash'ini yaz (seed KENDİSİ henüz açılmadı —
  --    mühür #7, reveal aşağıda) ──────────────────────────────────────────
  v_seed := gen_random_bytes(32);
  v_seed_hex := encode(v_seed, 'hex');
  v_seed_hash := encode(digest(v_seed, 'sha256'), 'hex');

  update lotteries set
    seed_hash = v_seed_hash,
    locked_at = v_now
  where id = v_lottery_id;

  -- ── Katmanlama (mühür #4): criteria.tiers sırayla işlenir; her katman
  --    kanonik id-ASC alt-kümesini kendi lottery_shuffle çağrısına verir. ──
  v_tiers := coalesce(v_lottery.criteria->'tiers', '[]'::jsonb);
  if jsonb_typeof(v_tiers) is distinct from 'array' then
    v_tiers := '[]'::jsonb;
  end if;

  v_assigned := array_fill(false, array[v_total_pool]);

  for v_tier_index in 0 .. jsonb_array_length(v_tiers) - 1 loop
    v_tier := v_tiers -> v_tier_index;

    if jsonb_typeof(v_tier) is distinct from 'array' then
      v_tier_keys := '{}';
    else
      select coalesce(array_agg(x), '{}') into v_tier_keys from jsonb_array_elements_text(v_tier) x;
    end if;

    v_tier_ids := '{}';

    for v_i in 1 .. v_total_pool loop
      if v_assigned[v_i] then
        continue;
      end if;

      -- Boş katman ([]) = "kalan herkes" — v_tier_keys boşsa koşulsuz eşleşir.
      v_matches := true;
      if array_length(v_tier_keys, 1) is not null then
        foreach v_key in array v_tier_keys loop
          if coalesce(v_pool_flags[v_i] ->> v_key, 'false') <> 'true' then
            v_matches := false;
            exit;
          end if;
        end loop;
      end if;

      if v_matches then
        v_tier_ids := array_append(v_tier_ids, v_pool_ids[v_i]);
        v_assigned[v_i] := true;
      end if;
    end loop;

    v_shuffled := public.lottery_shuffle(v_tier_ids, v_seed);
    v_global_order := v_global_order || v_shuffled;
  end loop;

  -- ── Örtük SON katman: hiçbir tanımlı katmana girmeyen kalanlar (yalnız
  --    tanımlı katmanların HİÇBİRİ boş [] DEĞİLSE elde kalan olur). ────────
  v_tier_ids := '{}';
  for v_i in 1 .. v_total_pool loop
    if not v_assigned[v_i] then
      v_tier_ids := array_append(v_tier_ids, v_pool_ids[v_i]);
      v_assigned[v_i] := true;
    end if;
  end loop;

  if array_length(v_tier_ids, 1) is not null then
    v_shuffled := public.lottery_shuffle(v_tier_ids, v_seed);
    v_global_order := v_global_order || v_shuffled;
  end if;

  -- ── Sıralama/kova (mühür #5): ilk quota=placed, sonraki reserve_count=
  --    reserve (rank sürekli), kalanlar rank'siz waitlisted. ────────────
  for v_rank in 1 .. v_total_pool loop
    v_app_id := v_global_order[v_rank];

    if v_rank <= v_quota then
      v_outcome := 'placed';
      v_new_status := 'placed';
    elsif v_rank <= v_quota + v_reserve_count then
      v_outcome := 'reserve';
      v_new_status := 'waitlisted';
    else
      v_outcome := null;
      v_new_status := 'waitlisted';
    end if;

    if v_outcome is not null then
      -- G41 Görev 2 UYUMLULUK YAMASI (TEK değişiklik, üstteki başlık
      -- yorumu): üç yeni NOT NULL kolon backfill'in AYNI v1 sabitleriyle
      -- dolduruluyor — age_group_key='v1', candidate_no=rank, placement_
      -- kind='kura'. rank/outcome/application_id MANTIĞI DEĞİŞMEDİ.
      insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
      values (v_org, v_lottery_id, v_app_id, v_outcome, v_rank, 'v1', v_rank, 'kura');
    end if;

    update applications set status = v_new_status where id = v_app_id;
  end loop;

  -- Sayaçlar YAZILAN satırlardan türetilir (tek doğruluk kaynağı — least/
  -- greatest ile ÖNCEDEN hesaplamak yerine gerçek insert sonucunu say).
  select count(*) filter (where outcome = 'placed'), count(*) filter (where outcome = 'reserve')
  into v_placed_count, v_reserve_result_count
  from lottery_results where lottery_id = v_lottery_id;

  v_waitlisted_count := v_total_pool - v_placed_count - v_reserve_result_count;

  -- ── result_hash (mühür #6) ────────────────────────────────────────────
  select string_agg(rank::text || '|' || application_id::text || '|' || outcome, E'\n' order by rank asc)
  into v_result_hash_text
  from lottery_results
  where lottery_id = v_lottery_id;

  v_result_hash := encode(digest(v_result_hash_text, 'sha256'), 'hex');

  -- ── REVEAL: seed açık yazılır + result_hash + drawn_at + status='drawn' ─
  update lotteries set
    seed = v_seed_hex,
    result_hash = v_result_hash,
    drawn_at = v_now,
    status = 'drawn'
  where id = v_lottery_id;

  -- ── verify_code: 16 hex hane, unique_violation'da yeniden üret (mühür #7,
  --    max 5 deneme — 8 rastgele bayt = 64 bit uzayda çakışma pratikte
  --    imkansız, bu döngü yalnız savunma amaçlı). ───────────────────────
  for v_attempt in 1 .. 5 loop
    v_verify_code := encode(gen_random_bytes(8), 'hex');
    begin
      update lotteries set verify_code = v_verify_code where id = v_lottery_id;
      v_verify_set := true;
      exit;
    exception when unique_violation then
      v_verify_set := false;
    end;
  end loop;

  if not v_verify_set then
    raise exception 'kod_uretilemedi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.drawn', 'lottery', v_lottery_id,
          jsonb_build_object('placed', v_placed_count, 'reserve', v_reserve_result_count,
                              'waitlisted', v_waitlisted_count));

  return jsonb_build_object(
    'placed', v_placed_count,
    'reserve', v_reserve_result_count,
    'waitlisted', v_waitlisted_count,
    'verify_code', v_verify_code
  );
end;
$$;

revoke execute on function public.lottery_lock_draw(jsonb) from public;
grant execute on function public.lottery_lock_draw(jsonb) to authenticated, service_role;
