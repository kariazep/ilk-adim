-- G21 Faz 1 — şoför yönetimi şeması: `drivers` (Katman A, `location_id`
-- taşır) + `driver_route_assignments`/`driver_documents` (Katman B, bağlam
-- şoförden miras alınır — `location_id` kolonu YOK) + `service_routes.
-- driver_id` köprü kolonu. Kaynak: docs/plans/21-sofor-yonetimi.md §2 + §3
-- Faz 1 (G21 Faz 1 görev kartı, Opus). İskelet: 20260806160000_servis_sema.sql
-- (organization_id İLK kolon + set_updated_at + dar grant), 20260811100000_
-- g20_lokasyon_temel.sql (GERİ ALMA yorum biçimi + bileşik FK kalıbı),
-- 20260812100000_g20_lokasyon_kolonlar.sql (set_location_id_default trigger'ı,
-- AYNEN bağlanır), 20260812110000_g20_lokasyon_rls.sql (lokasyon-farkındalıklı
-- SELECT policy), 20260805210000_evrak_sema.sql (child_documents klonu —
-- driver_documents), 20260804150000_borc_turu.sql (kolon-seviyesi grant
-- sözdizimi), 20260806100000_evrak_grant_duzeltme.sql (service_role tablo
-- grant'ından muaf DEĞİLDİR dersi).
--
-- Bu migration HİÇBİR mevcut tabloya/kısıta/policy'ye/grant'a DOKUNMAZ.
-- Özellikle: `staff_members` şeması DEĞİŞMEZ (yalnız backfill'in kaynağı —
-- 20260813110000'de OKUNUR, yazılmaz); `service_routes`'a yalnız YENİ bir
-- `driver_id` kolonu + indeksi EKLENİR, mevcut kolon/kısıt/policy/grant aynen
-- kalır (`driver_staff_id` köprüsü de dahil — geri uyum).
--
-- Yazma policy'si HİÇBİR yeni tabloda YOKTUR (tek yol Faz 2'nin SECURITY
-- DEFINER RPC'leri) — bu migration yalnız şema + SELECT RLS + grant kurar.
--
-- GERİ ALMA (ters sırada):
--   alter table public.service_routes drop column driver_id;
--   drop trigger if exists set_location_default on public.drivers;
--   drop table if exists public.driver_documents;
--   drop table if exists public.driver_route_assignments;
--   drop table if exists public.drivers;
--   (indeksler/policy'ler/grant'lar/set_updated_at trigger'ları tablolarla birlikte gider)

-- ════════════════════════════════════════════════════════════════════
-- 1. drivers tablosu (Katman A) — organization_id İLK kolon, 27 kolon.
--
-- BİLEŞİK FK GEREKÇESİ (`drivers_organization_id_location_id_fkey`):
-- mevcut 19 Katman A tablosu (20260812100000_g20_lokasyon_kolonlar.sql A4.5)
-- yalnız BASİT bir FK kullanır (`location_id references locations(id)`) —
-- backfill'in kendisi org-lokasyon eşleşmesini garanti ettiği için, ve bu
-- tablolar backfill SONRASI hiç manuel çapraz-org yazımına açık olmadı.
-- `drivers` BİLİNÇLİ olarak DAHA SIKI: Aşama 8'in çapraz-kiracı dersi AYNEN
-- (`user_locations`'ın bileşik FK'si, temel.sql:71-76) — org A'nın bir
-- şoförü org B'nin lokasyonunu işaret EDEMEZ, bu DB düzeyinde garanti
-- edilir (yalnız uygulama kodu/RPC girdi kapısına güvenilmez).
--
-- `on delete cascade` YOK (lokasyon silinmiyor, `is_active=false` ile
-- pasife alınıyor — kolonlar.sql:264-266 kararı AYNEN).
--
-- `phone`/`plate` benzeri BİÇİM CHECK'i YOK (servis_sema.sql TASARIM KARARI
-- 2 AYNEN): biçim doğrulaması Faz 2'nin RPC girdi kapısında + @shared'ın
-- istemci kapısında yapılır — tablo CHECK'i yalnız YAPISAL invaryantlar alır
-- (uzunluk sınırı, enum-benzeri durum, tarih aralığı, TC kimlik no'nun
-- 11-hane biçimi — bu bir iş kuralı değil, TC kimlik no'nun DEĞİŞMEZ yapısal
-- tanımı).
-- ════════════════════════════════════════════════════════════════════

create table drivers (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null,
  staff_id uuid references staff_members(id) on delete set null,
  name text not null,
  national_id text,
  birth_date date,
  phone text,
  address text,
  photo_path text,
  license_class text,
  license_no text,
  license_expires_at date,
  src_no text,
  src_expires_at date,
  psycho_expires_at date,
  health_report_date date,
  criminal_record_date date,
  company text,
  contract_start date,
  contract_end date,
  status text not null default 'active' check (status in ('active','inactive','on_leave')),
  notes text,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint drivers_name_check check (length(trim(name)) between 1 and 120),
  constraint drivers_national_id_check check (national_id is null or national_id ~ '^[0-9]{11}$'),
  constraint drivers_contract_range_check
    check (contract_start is null or contract_end is null or contract_end >= contract_start),
  constraint drivers_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id)
);

create index on drivers (organization_id);
create index drivers_org_status_idx on drivers (organization_id, status);
create index drivers_organization_id_location_id_idx on drivers (organization_id, location_id);
-- Kısmi unique `(staff_id)` üzerinde — `(organization_id, staff_id)` üzerinde
-- DEĞİL: staff_members.id GLOBAL tekildir ve tek bir org'a aittir, bu yüzden
-- tek kolonlu kısmi unique yeterli VE daha sıkı — backfill'in `not exists`
-- guard'ını (20260813110000) veritabanı düzeyinde de garantiler (iki farklı
-- org'un backfill'i aynı staff_id'yi iki kez şoförleştiremez, ki zaten
-- staff_id tek bir org'a ait olduğundan bu senaryo teorik).
create unique index drivers_staff_id_unique_idx on drivers (staff_id) where staff_id is not null;

create trigger set_updated_at before update on public.drivers
  for each row execute function public.set_updated_at();

-- `set_location_default` AYNEN kolonlar.sql:149-150 biçimi. `drivers`'ta
-- `child_id`/`class_id` yok → fonksiyonun 1. ve 2. dalı hiç eşleşmez, doğrudan
-- 3. dala (org'un TEK aktif lokasyonu, kolonlar.sql:124-131) düşer: tek
-- kampüslü bir org'da yeni şoför otomatik o lokasyona bağlanır; çok kampüslü
-- bir org'da 3. dal da null döner ve NOT NULL kısıtı fail-closed reddeder —
-- çağıran (Faz 2'nin RPC'si) `location_id`'yi AÇIKÇA vermek ZORUNDADIR.
create trigger set_location_default before insert on public.drivers
  for each row execute function public.set_location_id_default();

-- ════════════════════════════════════════════════════════════════════
-- 2. driver_route_assignments (Katman B — `location_id` kolonu YOK, bağlam
--    `driver_id` üzerinden `drivers`den miras alınır, RLS'te EXISTS ile).
--    Geçmiş satır SİLİNMEZ — `unassigned_at` doldurularak KAPATILIR (sil+ekle
--    değil, tarihçe korunur).
-- ════════════════════════════════════════════════════════════════════

create table driver_route_assignments (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references service_routes(id) on delete cascade,
  driver_id uuid not null references drivers(id) on delete cascade,
  role text not null check (role in ('asil','yedek')),
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz,
  assigned_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on driver_route_assignments (organization_id);
create index driver_route_assignments_route_idx on driver_route_assignments (route_id);
create index driver_route_assignments_driver_idx on driver_route_assignments (driver_id);
-- Bir (rota, şoför) çifti aynı anda en fazla BİR açık atamaya sahip olabilir.
create unique index driver_route_assignments_acik_idx
  on driver_route_assignments (route_id, driver_id) where unassigned_at is null;
-- Bir rotanın aynı anda en fazla BİR açık "asil" şoförü olabilir (yedek
-- sayısı sınırsız).
create unique index driver_route_assignments_asil_idx
  on driver_route_assignments (route_id) where role = 'asil' and unassigned_at is null;
-- `updated_at` kolonu YOK → `set_updated_at` trigger'ı da YOK (bağlantı
-- tablosu — temel.sql:79-80'in `user_locations` kararı AYNEN: değiştirme
-- değil, kapat+ekle deseni). `set_location_default` trigger'ı BAĞLANMAZ
-- (Katman B'de `location_id` kolonu yok).

-- ════════════════════════════════════════════════════════════════════
-- 3. driver_documents (Katman B — `child_documents` klonu, evrak_sema.sql:
--    39-61 AYNEN). `is_submitted`/`file_path` BAĞIMSIZ kolonlar (evrak_sema.
--    sql TASARIM KARARI 3 AYNEN) — Faz 1 yalnız şemayı tanımlar, hiçbir
--    yazma yolu (RPC/policy) bu kolonları doldurmaz (Faz 3'ün işi).
-- ════════════════════════════════════════════════════════════════════

create table driver_documents (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references drivers(id) on delete cascade,
  doc_type text not null check (doc_type in (
    'ehliyet', 'src-belgesi', 'psikoteknik', 'saglik-raporu', 'adli-sicil', 'sozlesme'
  )),
  is_submitted boolean not null default false,
  file_path text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, driver_id, doc_type)
);
create index on driver_documents (organization_id);
create index driver_documents_driver_idx on driver_documents (driver_id);

create trigger set_updated_at before update on public.driver_documents
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 4. RLS + policy'ler (üç tabloda da; default deny — CLAUDE.md §Çok
--    kiracılılık). TEK DAL — teacher/guardian policy'si YAZILMAZ (ürün
--    kararı: şoför görünürlüğü yalnız yönetici, İK/kişisel-veri niteliği
--    ağır bir kayıt — TC kimlik no vb.). `transport.manage` YENİDEN
--    KULLANILIR (role_can.sql:34 → owner/admin) — yeni izin anahtarı
--    AÇILMAZ. Yazma policy'si HİÇBİRİNDE YOK (tek yol Faz 2'nin SECURITY
--    DEFINER RPC'leri).
-- ════════════════════════════════════════════════════════════════════

alter table drivers enable row level security;

create policy "drivers_admin_select" on drivers
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'transport.manage')
    and location_id in (select public.current_location_ids(organization_id))
  );

alter table driver_route_assignments enable row level security;

create policy "driver_route_assignments_admin_select" on driver_route_assignments
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'transport.manage')
    and exists (
      select 1 from drivers d
      where d.id = driver_route_assignments.driver_id
        and d.organization_id = driver_route_assignments.organization_id
        and d.location_id in (select public.current_location_ids(d.organization_id))
    )
  );

alter table driver_documents enable row level security;

create policy "driver_documents_admin_select" on driver_documents
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'transport.manage')
    and exists (
      select 1 from drivers d
      where d.id = driver_documents.driver_id
        and d.organization_id = driver_documents.organization_id
        and d.location_id in (select public.current_location_ids(d.organization_id))
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- 5. Grant'lar — `drivers`'ta KOLON LİSTELİ (TC kimlik no istemciye
--    FİZİKSEL olarak kapalı — borc_turu.sql:551-564 sözdizimi + gerekçesi
--    AYNEN). `national_id` bilerek listede YOK: Postgres kolon-seviyesi
--    SELECT grant'ı `revoke all` sonrası yalnız listelenen kolonları AÇAR —
--    listelenmeyen kolon `authenticated` için (owner DAHİL) ham
--    `permission denied for table drivers` (42501) verir; maskeli/kısmi TC
--    kimlik no değeri Faz 2'nin `get_drivers` DEFINER RPC'sinden gelecek
--    (fonksiyon sahibi olarak RLS/grant'ı atlar, istediği şekilde maskeler).
--
--    `anon`'a HİÇBİR grant verilmez (G09'un kritik bulgusu — anon'a açılan
--    yazma yolu RLS'i atlıyordu; burada anon'a select bile YOK).
-- ════════════════════════════════════════════════════════════════════

revoke all on table public.drivers from public;
revoke all on table public.drivers from anon;
revoke all on table public.drivers from authenticated;

grant select (
  organization_id, id, location_id, staff_id, name, birth_date, phone, address,
  photo_path, license_class, license_no, license_expires_at, src_no, src_expires_at,
  psycho_expires_at, health_report_date, criminal_record_date, company,
  contract_start, contract_end, status, notes, created_by, updated_by,
  created_at, updated_at
) on table public.drivers to authenticated;

grant select on table public.drivers to service_role;
-- Faz 3 EF'i (manage-driver-documents) fotoğraf finalize'ında service_role
-- client'la yalnız bu kolonu yazar (evrak_grant_duzeltme.sql:27 dersi —
-- service_role RLS'i bypass eder ama TABLO GRANT'ından muaf DEĞİLDİR).
grant update (photo_path) on table public.drivers to service_role;

revoke all on table public.driver_route_assignments from public;
revoke all on table public.driver_route_assignments from anon;
grant select on table public.driver_route_assignments to authenticated, service_role;

revoke all on table public.driver_documents from public;
revoke all on table public.driver_documents from anon;
grant select on table public.driver_documents to authenticated, service_role;
-- Faz 3 EF'i belge finalize'ında satır yazar (evrak_grant_duzeltme.sql:27 AYNEN).
grant insert, update on table public.driver_documents to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. service_routes.driver_id ek kolonu — mevcut hiçbir kolon/kısıt/policy/
--    grant DEĞİŞMEZ. `service_routes`'ta zaten tablo-seviyesi `grant select`
--    var (servis_sema.sql:139) → yeni kolon otomatik okunabilir, ek grant
--    GEREKMEZ. `driver_staff_id` kolonu ve tüm mevcut davranış AYNEN yerinde
--    kalır (geri uyum — Faz 1 yalnız YENİ bir köprü ekler, ESKİ köprüyü
--    SÖKMEZ; iki köprünün birbirine senkronizasyonu 20260813110000'in işi).
-- ════════════════════════════════════════════════════════════════════

alter table service_routes
  add column driver_id uuid references drivers(id) on delete set null;

create index service_routes_driver_idx on service_routes (driver_id);
