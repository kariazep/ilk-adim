-- Platform katmanı: organizations, profiles, organization_members, invitations,
-- plans, subscriptions + yardımcı fonksiyonlar + RLS + trigger'lar + başlangıç verisi.
-- Kaynak: teknik-mimari.md §7.1 (tablolar), §4.3 (current_org_ids/current_role).

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablolar (teknik-mimari.md §7.1 AYNEN)
-- ════════════════════════════════════════════════════════════════════

-- Anaokulları (kiracılar)
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,              -- URL için: "gunes-anaokulu"
  phone text,
  address text,
  city text,
  logo_url text,
  timezone text not null default 'Europe/Istanbul',
  status text not null default 'active',   -- active | suspended | cancelled
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kullanıcı profili (auth.users'ın uzantısı)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  avatar_url text,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kim, hangi okulda, hangi rolde
create table organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,                      -- owner | admin | teacher | parent
  status text not null default 'active',   -- active | suspended
  invited_by uuid references auth.users(id),
  joined_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index on organization_members (user_id);
create index on organization_members (organization_id);

-- Davetler (tek kullanımlık, süreli)
create table invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  email text not null,
  role text not null,
  child_id uuid,                           -- veli daveti ise hangi çocuk için
  token text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on invitations (organization_id);

-- Paketler (fiyat ve limitler kodda değil burada)
create table plans (
  code text primary key,                   -- trial | starter | pro | enterprise
  name text not null,
  price_monthly numeric(12,2) not null,
  currency text not null default 'TRY',
  max_children int,                        -- null = sınırsız
  max_staff int,
  features jsonb not null default '{}',
  is_active boolean not null default true
);

-- Okulun aboneliği
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  plan_code text not null references plans(code),
  status text not null,                    -- trialing | active | past_due | cancelled
  current_period_end timestamptz not null,
  seats int,
  note text,                               -- elle yönetimde: "3 Mart havale, 6 ay"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index on subscriptions (organization_id) where status in ('trialing','active','past_due');

-- ════════════════════════════════════════════════════════════════════
-- 2. Yardımcı fonksiyonlar (teknik-mimari.md §4.3 AYNEN)
-- ════════════════════════════════════════════════════════════════════

-- Kullanıcının aktif üyesi olduğu okulların id'leri
create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from organization_members
  where user_id = auth.uid()
    and status = 'active';
$$;

-- Kullanıcının bir okuldaki rolü
create or replace function public.current_role(org uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from organization_members
  where user_id = auth.uid()
    and organization_id = org
    and status = 'active'
  limit 1;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. Ortak trigger + koruma + auth trigger
-- ════════════════════════════════════════════════════════════════════

-- updated_at otomatiği
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger set_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- is_platform_admin yükseltme koruması
-- NOT (brief'ten sapma — bkz. rapor): brief'teki "security definer" burada KALDIRILDI.
-- Bu fonksiyon NEW/OLD dışında hiçbir şeye erişmiyor, yükseltilmiş yetkiye ihtiyacı yok;
-- "security definer" varken current_user fonksiyon SAHİBİNE (postgres) sabitleniyor
-- (Postgres'in bilinen davranışı), bu da korumayı HER çağıran için devre dışı bırakıyor
-- (doğrulandı: pgTAP testi 13 "no exception" ile başarısız oldu). "security definer"
-- kaldırılınca current_user gerçek çağıranı (SET ROLE ile) doğru yansıtıyor.
create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;
  return new;
end; $$;

create trigger protect_platform_admin before update on public.profiles
  for each row execute function public.protect_platform_admin_flag();

-- yeni auth kullanıcısına profil (teknik-mimari.md §8.6 AYNEN)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end; $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ════════════════════════════════════════════════════════════════════
-- 4. RLS + policy'ler (yazma policy'si verilmeyen tabloya client YAZAMAZ;
--    Edge Function'lar service_role ile bypass eder)
-- ════════════════════════════════════════════════════════════════════

alter table organizations enable row level security;
create policy "organizations_select" on organizations
  for select using ( id in (select public.current_org_ids()) );
create policy "organizations_update" on organizations
  for update using ( public.current_role(id) in ('owner','admin') );

alter table profiles enable row level security;
create policy "profiles_select" on profiles
  for select using (
    id = auth.uid()
    or id in (select user_id from organization_members
              where organization_id in (select public.current_org_ids()))
  );
create policy "profiles_update_own" on profiles
  for update using ( id = auth.uid() );

alter table organization_members enable row level security;
create policy "org_members_select" on organization_members
  for select using ( organization_id in (select public.current_org_ids()) );

alter table invitations enable row level security;
create policy "invitations_select" on invitations
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );

alter table plans enable row level security;
create policy "plans_select" on plans for select using ( is_active );

alter table subscriptions enable row level security;
create policy "subscriptions_select" on subscriptions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );

-- ════════════════════════════════════════════════════════════════════
-- 5. plans başlangıç verisi (fiyatlar 0.00 — 🔒 kullanıcı platform panelinden
--    belirleyecek; limitler §6.1)
-- ════════════════════════════════════════════════════════════════════

insert into plans (code, name, price_monthly, max_children, max_staff, features) values
  ('trial','Deneme',0.00,30,5,'{"fees":true,"lottery":true,"ai":true}'),
  ('starter','Başlangıç',0.00,50,8,'{"fees":false,"lottery":false,"ai":false}'),
  ('pro','Pro',0.00,150,25,'{"fees":true,"lottery":true,"ai":true}'),
  ('enterprise','Kurumsal',0.00,null,null,'{"fees":true,"lottery":true,"ai":true}')
on conflict (code) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- 6. Şema/tablo yetkileri — RLS zaten erişimi satır bazında kısıtlıyor;
--    bu grant'lar olmadan PostgREST rolleri (anon/authenticated) tabloya
--    hiç erişemiyor ("permission denied") (brief Adım 4 notu).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
