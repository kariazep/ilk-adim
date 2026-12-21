-- G23 Faz 2 — bülten VERİ KATMANI: `daily_bulletins` (Katman A) +
-- `bulletin_child_notes`/`bulletin_reads`/`bulletin_photos` (Katman B) +
-- `bulletin_settings` (org-düzeyi tek satır) + `guardian_sees_class_on`
-- DEFINER yardımcısı + 3-dallı RLS'ler + özel `bulletin-photos` bucket'ı.
-- Kaynak: docs/plans/23-gunluk-bulten.md §3 + §4 Faz 2 (kullanıcı onaylı
-- plan), G23 Faz 2 görev kartı (Opus). İskelet: 20260805200000_gelisim_sema.
-- sql:87-106 (3 dallı SELECT RLS ana taban), 20260812110000_g20_lokasyon_rls.
-- sql:280-286 (sınıf-bazlı teacher dalı + lokasyon), :419-430 (veli kilidi —
-- taslak-veliye-asla + lokasyonsuz), 20260813100000_g21_sofor_sema.sql:56-94
-- (Katman A iskeleti) ve :195-217 (Katman B RLS'te exists ile lokasyon
-- mirası), 20260805120000_medya_sema.sql:72-98 (özel bucket + storage-
-- policy'siz duruş), 20260814100000_g22_vasi_sema.sql:114-119 (dar grant
-- üçlüsü), 20260814140000_g22_contact_silme_korumasi.sql:110-117 (fonksiyon
-- ÜÇLÜ revoke + dar grant), 20260811110000_g20_lokasyon_matris.sql (role_can
-- — SALT OKUNUR referans, DOKUNULMADI).
--
-- Bu migration Faz 1'in class_memberships/sync_class_membership_trg/backfill
-- nesnelerine DOKUNMAZ (20260815100000/20260815110000 uygulanmış migration'lar
-- DÜZENLENMEZ). HİÇBİR RPC yazılmaz (Faz 3'ün işi) — `guardian_sees_class_on`
-- DIŞINDA hiçbir fonksiyon tanımlanmaz. Edge Function/UI/shared'e DOKUNULMAZ.
--
-- KATMAN A / KATMAN B (plan §3 — bağlayıcı): `daily_bulletins` Katman A —
-- `location_id` kolonu VAR, (organization_id, location_id) bileşik FK VAR,
-- `set_location_default` trigger'ı BAĞLANIR. `bulletin_child_notes`/
-- `bulletin_reads`/`bulletin_photos` Katman B — `location_id` kolonu YOK,
-- `set_location_default` BAĞLANMAZ, lokasyon bağlamı RLS'te `daily_bulletins`
-- üzerinden `exists` ile miras alınır. `bulletin_settings` org-düzeyi tek
-- satırdır (organization_id = PK); `location_id` YOK, trigger BAĞLANMAZ.
--
-- GÜNCELLENDİ İŞARETİ (uygulama kararı b — bu fazın payı YALNIZ şema
-- etkisi): `daily_bulletins`'te `updated_at` + `set_updated_at` trigger'ı VE
-- `bulletin_settings`'te de `updated_at` + trigger VAR. `is distinct from`
-- karşılaştırması + foto-çiftinin updated_at sıçratması Faz 3/4'ün işi.
--
-- GÜVENLİK DURUŞU: `guardian_sees_class_on` DEFINER + `stable` +
-- `set search_path = public`, grant YALNIZ authenticated (service_role RLS'i
-- zaten atlar). Beş tabloda da yazma policy'si YOK (tek yazma yolu Faz 3/4'ün
-- DEFINER RPC'leri + service_role EF'i) — dar grant üçlüsü: revoke all …
-- from public, anon; + grant select … to authenticated; + grant all … to
-- service_role. `bulletin-photos` bucket'ı ÖZEL (public=false); storage.
-- objects'e HİÇBİR istemci policy'si yazılmaz (medya emsali AYNEN — Faz 4'ün
-- `manage-bulletin-photos` EF'i imzalı URL üretecek).
--
-- GERİ ALMA (ters sırada):
--   delete from storage.buckets where id = 'bulletin-photos';
--   drop function if exists public.guardian_sees_class_on(uuid, date);
--   drop table if exists public.bulletin_photos;
--   drop table if exists public.bulletin_settings;
--   drop table if exists public.bulletin_reads;
--   drop table if exists public.bulletin_child_notes;
--   drop table if exists public.daily_bulletins;
--   (RLS policy'leri/index'leri/trigger'ları/grant'ları tablolarla birlikte gider)

-- ════════════════════════════════════════════════════════════════════
-- 1. daily_bulletins tablosu (Katman A) — plan §3'ten BİREBİR. `content`
--    jsonb'ye DB CHECK YAZILMAZ (doğrulama RPC girdi kapısı + packages/
--    shared zod'unda, Faz 3). Bileşik FK'lerde `on delete` YAZILMAZ (NO
--    ACTION — Postgres varsayılanı; G21/G22 tuzağı: iki kolonlu FK'de `set
--    null`/`cascade` organization_id'yi de hedefler ve NOT NULL'da 23502
--    ile patlar, 20260813150000:22-34 + 20260814100000:153-158). `deleted_at`
--    yok — `delete_bulletin` gerçek DELETE'tir (Faz 3), taslak silinip aynı
--    gün yeniden oluşturulabilir (unique serbest kalır).
-- ════════════════════════════════════════════════════════════════════

create table daily_bulletins (          -- Katman A
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null,
  class_id uuid not null references classes(id) on delete restrict,
  created_by uuid not null references auth.users(id),
  bulletin_date date not null,
  status text not null default 'draft' check (status in ('draft','published')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  content jsonb not null default '{}',
  -- {"etkinlikler":"...","beslenme":{"kahvalti":"all|some|none","ogle":…,"ikindi":…},
  --  "uyku":{"uyudu":true,"sure_dakika":90},"ruh_hali":"...","yarin_notlari":"..."}
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_bulletins_org_id_unique unique (organization_id, id),
  constraint daily_bulletins_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id),
  constraint daily_bulletins_organization_id_class_id_fkey
    foreign key (organization_id, class_id) references classes (organization_id, id),
  unique (class_id, bulletin_date)      -- aynı sınıf+tarih tek bülten (DB'de; kart kriteri)
);

create index on daily_bulletins (organization_id, location_id);
create index on daily_bulletins (class_id, bulletin_date desc);

create trigger set_updated_at before update on public.daily_bulletins
  for each row execute function public.set_updated_at();

-- `set_location_default` AYNEN 20260813100000:112-113 biçimi. `daily_
-- bulletins`'te `class_id` dolu olduğundan set_location_id_default()'ın 2.
-- dalı (classes.location_id) her zaman eşleşir — INSERT'te location_id
-- açıkça verilmese de sınıfın lokasyonundan otomatik türer.
create trigger set_location_default before insert on public.daily_bulletins
  for each row execute function public.set_location_id_default();

revoke all on table public.daily_bulletins from public, anon;
grant select on table public.daily_bulletins to authenticated;
grant all on table public.daily_bulletins to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. guardian_sees_class_on(p_class_id uuid, p_on date) returns boolean
--    (karar n) — çağıran velinin çocuklarından biri p_on tarihinde
--    p_class_id'ye üye mi. class_memberships RLS'ini TEK katmanda aşar (üç
--    katmanlı ham RLS alt-sorgu zinciri kurulmaz — G20 SubPlan dersi);
--    kapsamı dardır: yalnız boolean döner, satır sızdırmaz. `stable` ŞART
--    (policy içinde çağrılıyor). `(class_id, started_on)` indeksi
--    (20260815100000:67) bunun içindir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.guardian_sees_class_on(p_class_id uuid, p_on date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from class_memberships m
    where m.class_id = p_class_id
      and m.child_id in (select public.current_guardian_child_ids())
      and m.started_on <= p_on
      and (m.ended_on is null or m.ended_on >= p_on)
  );
$$;

-- G09 dersi (20260814140000:110-117 kalıbı AYNEN): PUBLIC ile anon/
-- authenticated AYRI grantee'dir, üçü de açıkça revoke edilir. Grant YALNIZ
-- authenticated — service_role EKLENMEZ: service_role zaten RLS'i (BYPASSRLS)
-- atlar, bu fonksiyonu hiç çağırmaz (yalnız RLS policy değerlendirmesinde
-- authenticated bağlamında kullanılır).
revoke execute on function public.guardian_sees_class_on(uuid, date) from public;
revoke execute on function public.guardian_sees_class_on(uuid, date) from anon;
revoke execute on function public.guardian_sees_class_on(uuid, date) from authenticated;
grant  execute on function public.guardian_sees_class_on(uuid, date) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. daily_bulletins RLS — 3 dal: staff (owner/admin + lokasyon), teacher
--    (kendi sınıfları + lokasyon — 20260812110000:280-286 kalıbı), guardian
--    (LOKASYONSUZ — VELİ KİLİDİ, teknik-mimari.md:320-326; status='published'
--    + guardian_sees_class_on — taslak-veliye-asla, :419-430 kalıbı AYNEN).
--    INSERT/UPDATE/DELETE policy'si YAZILMAZ (tek yazma yolu Faz 3'ün
--    DEFINER RPC'leri).
-- ════════════════════════════════════════════════════════════════════

alter table daily_bulletins enable row level security;

create policy "daily_bulletins_staff_select" on daily_bulletins
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner', 'admin')
    and location_id in (select public.current_location_ids(organization_id))
  );

create policy "daily_bulletins_teacher_select" on daily_bulletins
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and class_id in (select public.current_teacher_class_ids())
    and location_id in (select public.current_location_ids(organization_id))
  );

create policy "daily_bulletins_guardian_select" on daily_bulletins
  for select using (
    status = 'published'
    and public.guardian_sees_class_on(class_id, bulletin_date)
  );

-- ════════════════════════════════════════════════════════════════════
-- 4. bulletin_child_notes (Katman B) — plan §3'ten BİREBİR: öğrenciye özel
--    not AYRI tabloda (karar j — jsonb'ye GÖMÜLMEZ, veli RLS'i satır-bazlı
--    ayrım ister). Bileşik org-FK YALNIZ (organization_id, bulletin_id) —
--    child_id için bileşik FK İSTENMİYOR (plan dışı genişletme yasak).
--    `on delete` bileşik FK'de yazılmaz (basit bulletin_id FK'si zaten
--    cascade; cascade önce koşar, NO ACTION kontrolü ifade sonunda referans
--    bulamayıp geçer — Faz 1'deki AYNI muhakeme, 20260815110000:16-24).
--
--    DÜZELTME (kontrolör incelemesi, Important-1): `created_at` eklendi —
--    çocuk hakkında personel yazısı tutan bir tabloda zaman damgası YOKTU;
--    KVKK "bu not ne zaman yazıldı" sorusu damgasız yanıtlanamazdı. Kartın
--    ilk literal alan listesi bu kolonu saymıyordu, plan güncellendi
--    (docs/plans/23-gunluk-bulten.md §3).
--
--    DÜZELTME 2 (Faz 3 kontrolör hükmü ii — 20260815130000'de uygulandı,
--    burada YALNIZ yorum düzeltildi, SQL DEĞİŞMEDİ): aşağıdaki cümle Faz 3
--    sözleşmesiyle çelişiyordu — `save_daily_bulletin` notu GÜNCELLEYEBİLİR
--    (tam-liste semantiği: gönderilen not upsert'lenir, gönderilmeyen
--    silinir). Buna rağmen not-düzeyi ayrı damga AÇILMAZ (`updated_at`/
--    trigger EKLENMEZ) — "güncellendi" göstergesini **bülten-düzeyi**
--    `daily_bulletins.updated_at` taşır (uygulama kararı b); not-düzeyi
--    ayrı bir gösterge ürün kararı DEĞİLDİR. `created_at` KVKK "ne zaman
--    yazıldı" sorusunu yanıtlar ve kalır.
-- ════════════════════════════════════════════════════════════════════

create table bulletin_child_notes (          -- Katman B
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  bulletin_id uuid not null references daily_bulletins(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  note text not null check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  constraint bulletin_child_notes_organization_id_bulletin_id_fkey
    foreign key (organization_id, bulletin_id) references daily_bulletins (organization_id, id),
  unique (bulletin_id, child_id)
);
create index on bulletin_child_notes (organization_id);

alter table bulletin_child_notes enable row level security;

-- staff/teacher: lokasyon/sınıf bağlamı `daily_bulletins`'ten `exists` ile
-- miras alınır (20260813100000:195-217 kalıbı AYNEN).
create policy "bulletin_child_notes_staff_select" on bulletin_child_notes
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner', 'admin')
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_child_notes.bulletin_id
        and b.organization_id = bulletin_child_notes.organization_id
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

create policy "bulletin_child_notes_teacher_select" on bulletin_child_notes
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_child_notes.bulletin_id
        and b.organization_id = bulletin_child_notes.organization_id
        and b.class_id in (select public.current_teacher_class_ids())
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

-- guardian: child_id in current_guardian_child_ids() VE bülteni published —
-- exists (plan §3 AYNEN). Karşıt-çocuk notu kapalı: child_id daraltması
-- BAŞKA çocuğun notunu zaten dışlar.
create policy "bulletin_child_notes_guardian_select" on bulletin_child_notes
  for select using (
    child_id in (select public.current_guardian_child_ids())
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_child_notes.bulletin_id
        and b.organization_id = bulletin_child_notes.organization_id
        and b.status = 'published'
    )
  );

revoke all on table public.bulletin_child_notes from public, anon;
grant select on table public.bulletin_child_notes to authenticated;
grant all on table public.bulletin_child_notes to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. bulletin_reads (Katman B) — plan §3'ten BİREBİR: veli "okundu" izi.
-- ════════════════════════════════════════════════════════════════════

create table bulletin_reads (          -- Katman B
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  bulletin_id uuid not null references daily_bulletins(id) on delete cascade,
  guardian_user_id uuid not null references auth.users(id),
  read_at timestamptz not null default now(),
  constraint bulletin_reads_organization_id_bulletin_id_fkey
    foreign key (organization_id, bulletin_id) references daily_bulletins (organization_id, id),
  unique (bulletin_id, guardian_user_id)
);
create index on bulletin_reads (organization_id);

alter table bulletin_reads enable row level security;

create policy "bulletin_reads_staff_select" on bulletin_reads
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner', 'admin')
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_reads.bulletin_id
        and b.organization_id = bulletin_reads.organization_id
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

-- teacher: kendi sınıfının bültenleri — sayaç (tüm veli okundu satırlarını
-- görür, kendi satırıyla sınırlı DEĞİL).
create policy "bulletin_reads_teacher_select" on bulletin_reads
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_reads.bulletin_id
        and b.organization_id = bulletin_reads.organization_id
        and b.class_id in (select public.current_teacher_class_ids())
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

-- guardian: yalnız KENDİ satırları.
create policy "bulletin_reads_guardian_select" on bulletin_reads
  for select using ( guardian_user_id = auth.uid() );

revoke all on table public.bulletin_reads from public, anon;
grant select on table public.bulletin_reads to authenticated;
grant all on table public.bulletin_reads to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. bulletin_settings — org-düzeyi tek satır (organization_id = PK);
--    `location_id` YOK, `set_location_default` BAĞLANMAZ. Altı bölüm
--    boolean'ı (karar l) `not null default true`. SELECT: role_can(...,
--    'org.staff') (karar k — owner/admin/teacher; veli ayara BAKMAZ,
--    yayımlanmış içerikte ne varsa onu basar). `coalesce(...,'')` sarmalı
--    (20260813100000:189 biçimi) — current_role null dönerse fail-closed.
--    Yazma yalnız Faz 3'ün owner/admin RPC'si.
-- ════════════════════════════════════════════════════════════════════

create table bulletin_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  bolum_etkinlikler boolean not null default true,
  bolum_beslenme boolean not null default true,
  bolum_uyku boolean not null default true,
  bolum_ruh_hali boolean not null default true,
  bolum_yarin_notlari boolean not null default true,
  bolum_fotograflar boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.bulletin_settings
  for each row execute function public.set_updated_at();

alter table bulletin_settings enable row level security;

create policy "bulletin_settings_staff_select" on bulletin_settings
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.staff')
  );

revoke all on table public.bulletin_settings from public, anon;
grant select on table public.bulletin_settings to authenticated;
grant all on table public.bulletin_settings to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. bulletin_photos (Katman B) — plan §3'ten BİREBİR: fotoğraf zinciri
--    AYRI (karar f) — galeri (media_items) YENİDEN KULLANILMAZ, taslakken
--    veli galerisine SIZDIRILAMAZ. guardian dalı "bülteni görme koşuluyla
--    AYNI ifade" (status='published' + guardian_sees_class_on).
-- ════════════════════════════════════════════════════════════════════

create table bulletin_photos (          -- Katman B
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  bulletin_id uuid not null references daily_bulletins(id) on delete cascade,
  storage_path text not null unique,
  -- KONTROLÖR HÜKMÜ (Faz 4, §6.1): not null. Bu tablonun TEK yazma yolu
  -- finalize_bulletin_photo_row'dur ve onu YALNIZ manage-bulletin-photos
  -- EF'i service_role ile çağırır; EF p_uploaded_by'a HER ZAMAN doğrulanmış
  -- çağıranın user.id'sini geçer (manage-media:441 emsali). Ayrıca RPC audit
  -- satırının actor_id'si de p_uploaded_by'dır (20260815130000:870) — null
  -- bir uploaded_by aktörsüz bir audit kaydı üretirdi. Kolon nullable
  -- kalırsa şema asla oluşamayacak bir durumu mümkün gösterirdi; not null
  -- bunu DB katmanında kapatır.
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint bulletin_photos_organization_id_bulletin_id_fkey
    foreign key (organization_id, bulletin_id) references daily_bulletins (organization_id, id)
);
create index on bulletin_photos (organization_id);

alter table bulletin_photos enable row level security;

create policy "bulletin_photos_staff_select" on bulletin_photos
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner', 'admin')
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_photos.bulletin_id
        and b.organization_id = bulletin_photos.organization_id
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

create policy "bulletin_photos_teacher_select" on bulletin_photos
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_photos.bulletin_id
        and b.organization_id = bulletin_photos.organization_id
        and b.class_id in (select public.current_teacher_class_ids())
        and b.location_id in (select public.current_location_ids(b.organization_id))
    )
  );

create policy "bulletin_photos_guardian_select" on bulletin_photos
  for select using (
    exists (
      select 1 from daily_bulletins b
      where b.id = bulletin_photos.bulletin_id
        and b.status = 'published'
        and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
    )
  );

revoke all on table public.bulletin_photos from public, anon;
grant select on table public.bulletin_photos to authenticated;
grant all on table public.bulletin_photos to service_role;

-- ════════════════════════════════════════════════════════════════════
-- `bulletin-photos` bucket (ÖZEL) — medya emsali AYNEN (20260805120000:
-- 72-94). Yol öneki bülten görünürlüğünü (taslak/yayım + üyelik aralığı)
-- İFADE EDEMEZ → görüntüleme kararı her zaman `bulletin_photos` meta-
-- RLS'inden geçmiş bir id listesine karşı Faz 4'ün `manage-bulletin-photos`
-- EF'inde üretilir, storage seviyesinde ASLA — storage.objects'e HİÇBİR
-- istemci policy'si (SELECT DAHİL) yazılmaz. `file_size_limit` (10 MB)
-- EF'in yükleme sınırının storage katmanındaki sert güvenlik ağıdır.
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit)
values ('bulletin-photos', 'bulletin-photos', false, 10485760)
on conflict (id) do nothing;
