-- G20 Faz 1 — çok kampüslü okul yapısının veritabanı temeli: `locations` +
-- `user_locations` tabloları (RLS açık, default deny) + rol-farkındalıklı
-- `current_location_ids(p_org)` erişim kümesi yardımcısı + org başına
-- "Merkez" seed'i + tek aktif lokasyonda yeni personel üyeliğini otomatik
-- bağlayan trigger. Bu migration HİÇBİR mevcut tabloya kolon eklemez ve
-- HİÇBİR mevcut policy'yi değiştirmez — yalnız yeni yapı. Kaynak: G20 Faz 1
-- görev kartı. İskelet: 20260806180000_gider_sema.sql (organization_id İLK
-- kolon + dar grant + updated_at trigger'ı), 20260805130000_takvim_sema.sql
-- (coalesce'lu role_can policy stili), 20260727214711_platform.sql
-- (current_org_ids/current_role kalıbı), 20260730100000_children.sql
-- (AFTER INSERT trigger + security definer plpgsql).
--
-- role_can('…','locations.manage') anahtarı BİR SONRAKİ migration'da
-- (20260811110000_g20_lokasyon_matris.sql) tanımlanır — role_can zaten var
-- (20260808160000_muhasebe_matris.sql) ve bilinmeyen anahtar için fail-closed
-- `false` döner, bu yüzden migration sırası GÜVENLİDİR: bu migration
-- uygulandıktan sonra, matris migration'ı uygulanana kadar kimse locations/
-- user_locations'a yazamaz (yalnız SELECT çalışır).
--
-- GERİ ALMA:
--   drop trigger if exists org_member_default_location on public.organization_members;
--   drop function if exists public.assign_default_location();
--   drop function if exists public.current_location_ids(uuid);
--   drop table if exists public.user_locations;
--   drop table if exists public.locations;
--   (seed satırları tablolarla birlikte gider; başka hiçbir tabloya dokunulmadı)

-- ════════════════════════════════════════════════════════════════════
-- 1. locations tablosu — organization_id İLK kolon.
-- ════════════════════════════════════════════════════════════════════

create table locations (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  city text,
  district text,
  address text,
  phone text,
  email text,
  manager_id uuid references profiles(id) on delete set null,
  capacity int,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  -- user_locations'ın bileşik FK hedefi (Aşama 8'in çapraz-kiracı dersi —
  -- bkz. bölüm 2 yorumu): kolon eklemez, yalnız (organization_id, id)
  -- çiftinin tekilliğini garanti eder.
  unique (organization_id, id),
  constraint locations_name_check check (length(trim(name)) between 1 and 100),
  constraint locations_capacity_check check (capacity is null or capacity > 0)
);
create index on locations (organization_id);

create trigger set_updated_at before update on public.locations
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. user_locations tablosu — hangi kullanıcı hangi lokasyona atanmış.
-- ════════════════════════════════════════════════════════════════════

create table user_locations (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  location_id uuid not null references locations(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, location_id),
  -- Bileşik FK (Aşama 8'in çapraz-kiracı dersi AYNEN): denormalize
  -- organization_id ile location_id'nin AYNI org'a ait olduğunu veritabanı
  -- düzeyinde garantiler. Bu FK olmadan org A'nın bir satırı org B'nin
  -- lokasyonunu işaret edebilirdi (yalnız uygulama kodu güvenirdi, DB
  -- garanti etmezdi) — locations(organization_id, id) unique kısıtı bu FK'nin
  -- hedefidir.
  foreign key (organization_id, location_id) references locations (organization_id, id) on delete cascade
);
-- updated_at kolonu YOK → set_updated_at trigger'ı da YOK (bağlantı tablosu,
-- değiştirme değil sil+ekle deseni).
create index on user_locations (organization_id);
create index on user_locations (user_id);
create index on user_locations (location_id);

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS + policy'ler (default deny — CLAUDE.md §Çok kiracılılık).
-- ════════════════════════════════════════════════════════════════════

alter table locations enable row level security;

create policy "locations_select" on locations
  for select using ( organization_id in (select public.current_org_ids()) );

create policy "locations_insert" on locations
  for insert with check (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'locations.manage')
  );

create policy "locations_update" on locations
  for update using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'locations.manage')
  );

-- DELETE policy YAZILMAZ — plan: lokasyon silinmez, yalnız is_active=false
-- ile pasife alınır (UPDATE policy'si yeterli). Grant da DELETE İÇERMEZ
-- (bölüm 4).

alter table user_locations enable row level security;

create policy "user_locations_select" on user_locations
  for select using (
    user_id = auth.uid()
    or public.role_can(coalesce(public.current_role(organization_id), ''), 'locations.manage')
  );

create policy "user_locations_insert" on user_locations
  for insert with check (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'locations.manage')
  );

create policy "user_locations_delete" on user_locations
  for delete using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'locations.manage')
  );
-- UPDATE policy YOK — bağlantı tablosu, değiştirme değil sil+ekle deseni.

-- ════════════════════════════════════════════════════════════════════
-- 4. Grant'lar (dar grant — 20260806180000_gider_sema.sql kalıbı).
--    20260727214711_platform.sql'deki "grant all on all tables" YALNIZ o an
--    var olan tabloları kapsar; yeni tablo kendi grant'ını taşımak zorunda.
--    anon'a HİÇBİR grant verilmez (G09'un kritik bulgusu: anon'a açılan
--    yazma yolu RLS'i atlıyordu). DELETE on locations da VERİLMEZ.
-- ════════════════════════════════════════════════════════════════════

grant select, insert, update on table public.locations to authenticated, service_role;
grant select, insert, delete on table public.user_locations to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. current_location_ids(p_org uuid) — rol-farkındalıklı erişim kümesi.
--    Kalıp: 20260727214711_platform.sql current_org_ids (language sql,
--    stable, security definer, set search_path).
--
--    Davranış:
--    • owner  → org'un TÜM lokasyonları.
--    • admin | teacher | accounting → yalnız o kullanıcının user_locations
--      satırlarındaki lokasyonlar.
--    • parent → BOŞ küme.
--    • üye olmayan / bilinmeyen rol → boş küme (fail-closed).
--
--    NOT 1 (Veli kilidi — anti-pattern uyarısı): `parent` BU FONKSİYONA
--    GİRMEZ. Velinin policy'leri Faz 2'de de çocuk-türevli kalacak
--    (current_guardian_child_ids(), 20260727221226_domain_core.sql:120-125).
--    Parent dalına ileride lokasyon koşulu eklenirse veli hiçbir şey
--    GÖREMEZ hale gelir — bu fonksiyon o daralmayı YAPMAMALI.
--
--    NOT 2 (is_active filtresi YOK — bilinçli): pasife alınmış bir
--    lokasyonun GEÇMİŞ verisi erişilebilir kalmalı; is_active yalnız UI'da
--    yeni kayıt açmayı engeller (Faz 4'ün işi, burada değil).
--
--    NOT 3 (fail-closed kalıp): `not in` KULLANILMADI; `in (select …)` +
--    coalesce fail-closed kalıbı (Aşama 7 dersi — NOT IN NULL tuzağından
--    kaçınmak için).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_location_ids(p_org uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.current_role(p_org), '') = 'owner'
  union
  select ul.location_id
  from user_locations ul
  where ul.user_id = auth.uid()
    and ul.organization_id = p_org
    and coalesce(public.current_role(p_org), '') in ('admin','teacher','accounting');
$$;

grant execute on function public.current_location_ids(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. Seed — her mevcut org için "Merkez" lokasyonu + admin/teacher/
--    accounting üyelerinin otomatik ataması. 'Merkez' bir VERİ değeridir,
--    arayüz metni DEĞİLDİR (kullanıcı Faz 4'te Ayarlar'dan yeniden
--    adlandırabilir) — CLAUDE.md'nin hardcoded-arayüz-metni yasağını ihlal
--    etmez.
--
--    owner'a satır AÇILMAZ (owner zaten current_location_ids'te TÜM
--    lokasyonları görür — bölüm 5). parent'a satır AÇILMAZ (parent bu
--    fonksiyona hiç girmez).
--
--    `join profiles p`: user_locations.user_id FK'si profiles'a bakıyor;
--    profili olmayan bir organization_members satırı (teorik olarak
--    olmamalı ama savunma amaçlı) seed'i patlatmasın.
-- ════════════════════════════════════════════════════════════════════

insert into locations (organization_id, name)
select o.id, 'Merkez'
from organizations o
where not exists (select 1 from locations l where l.organization_id = o.id);

insert into user_locations (organization_id, user_id, location_id)
select m.organization_id, m.user_id, l.id
from organization_members m
join locations l on l.organization_id = m.organization_id and l.name = 'Merkez'
join profiles p on p.id = m.user_id
where m.status = 'active'
  and m.role in ('admin','teacher','accounting')
on conflict (user_id, location_id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- 7. Tek-lokasyon otomatik atama trigger'ı — org'un TEK aktif lokasyonu
--    varsa, yeni bir admin/teacher/accounting üyeliği açıldığında o
--    kullanıcı otomatik olarak o lokasyona atanır. Kalıp: 20260730100000_
--    children.sql on_class_soft_delete (AFTER trigger + security definer
--    plpgsql).
--
--    NOT (min(uuid) tuzağı): Postgres'te min()/max() uuid tipi için TANIMLI
--    DEĞİL — bu yüzden önce count() ile "gerçekten tek mi" doğrulanır, sonra
--    ayrı bir sorguyla limit 1 ile o tek satır çekilir. "select … into"
--    çoklu satırda sessizce İLKİNİ alır, bu yüzden sayım ZORUNLU (aksi halde
--    org'da 2+ aktif lokasyon varken rastgele birine atama yapılırdı).
--
--    NOT (yalnız INSERT): UPDATE (rol/durum değişimi) BİLEREK kapsam dışı —
--    atama yönetimi Faz 4 UI'ının işi, bu trigger yalnız İLK üyelik anını
--    kapsar.
--
--    NOT (profiles FK riski YOK): user_id'nin profiles satırı organization_
--    members yazılmadan ÇOK önce on_auth_user_created trigger'ı ile açılır
--    (20260727214711_platform.sql:169-171) — bu yüzden insert burada asla
--    FK ihlaliyle patlamaz.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.assign_default_location()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_location uuid;
begin
  if new.status <> 'active' or new.role not in ('admin','teacher','accounting') then
    return new;
  end if;

  select count(*) into v_count
  from locations
  where organization_id = new.organization_id and is_active;

  if v_count <> 1 then
    return new;
  end if;

  select id into v_location
  from locations
  where organization_id = new.organization_id and is_active
  limit 1;

  insert into user_locations (organization_id, user_id, location_id)
  values (new.organization_id, new.user_id, v_location)
  on conflict (user_id, location_id) do nothing;

  return new;
end; $$;

create trigger org_member_default_location after insert on public.organization_members
  for each row execute function public.assign_default_location();
