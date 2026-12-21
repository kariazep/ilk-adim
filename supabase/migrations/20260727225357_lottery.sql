-- Kura tabloları: applications, lottery_draws, lottery_results + set_updated_at
-- trigger'ları (applications + lottery_draws) + RLS (yalnız SELECT — başvuru/
-- çekim/kayda dönüştürme Edge Function işi).
-- Kaynak: teknik-mimari.md §7.2b (3 tablo bloğu AYNEN), Görev 9 brief'i.

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablolar (teknik-mimari.md §7.2b AYNEN)
-- ════════════════════════════════════════════════════════════════════

-- Kayıt başvuruları (MVP'de okul personeli girer; halka açık başvuru portalı v1.1+)
create table applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  period text not null,                    -- "2027-2028" kayıt dönemi
  child_first_name text not null,
  child_last_name text not null,
  birth_date date not null,
  gender text,                             -- female | male | unspecified
  guardian_name text not null,
  guardian_phone text not null,
  guardian_email text,
  priority_flags jsonb not null default '{}',  -- örn. {"sibling":true,"staff_child":false}
  status text not null default 'pending',  -- pending | placed | waitlisted | withdrawn | enrolled
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on applications (organization_id, period);

-- Kura çekimleri (dönem başına bir veya birden çok tur)
create table lottery_draws (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  period text not null,
  title text not null,                     -- "2027-2028 Asıl Kura"
  seed text not null,                      -- şeffaflık: aynı seed → aynı sonuç (tekrar üretilebilir)
  status text not null default 'draft',    -- draft | completed | cancelled
  drawn_at timestamptz,
  minutes_url text,                        -- imzalı tutanak PDF'i (Storage: documents)
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on lottery_draws (organization_id, period);

-- Kura sonuçları (çekim × başvuru)
create table lottery_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  draw_id uuid not null references lottery_draws(id) on delete cascade,
  application_id uuid not null references applications(id) on delete cascade,
  outcome text not null,                   -- placed | waitlist
  rank int not null,                       -- yerleşme/yedek sırası
  class_id uuid references classes(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (draw_id, application_id)
);
create index on lottery_results (organization_id);
create index on lottery_results (draw_id);

-- ════════════════════════════════════════════════════════════════════
-- 2. updated_at trigger'ları (Görev 5'teki public.set_updated_at() —
--    yeniden tanımlanmaz, doğrudan kullanılır). lottery_results'ta
--    updated_at kolonu yok (yalnız created_at) — trigger uygulanmaz.
-- ════════════════════════════════════════════════════════════════════

create trigger set_updated_at before update on public.applications
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.lottery_draws
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS + policy'ler (brief Step 3 AYNEN) — yalnız SELECT; başvuru CRUD +
--    çekim + kayda dönüştürme Edge Function (spec §7.2b, §11.2 #26-28).
--    Yetki matrisi kararı: kura YAZMALARI client'a KAPALI (Global Constraints).
-- ════════════════════════════════════════════════════════════════════

alter table applications enable row level security;
create policy "applications_select" on applications
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_draws enable row level security;
create policy "lottery_draws_select" on lottery_draws
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_results enable row level security;
create policy "lottery_results_select" on lottery_results
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );
-- Yazma policy'si YOK: başvuru CRUD + çekim + kayda dönüştürme Edge Function (spec §7.2b, §11.2 #26-28).

-- ════════════════════════════════════════════════════════════════════
-- 4. Şema/tablo yetkileri — önceki dört migration'daki kabul edilmiş kalıp:
--    migration'ları çalıştıran postgres rolünün varsayılan ACL'i anon/
--    authenticated'e SELECT/INSERT/UPDATE/DELETE VERMEZ; bu grant olmadan
--    PostgREST rolleri tabloya hiç erişemiyor ("permission denied"). RLS
--    zaten erişimi satır bazında kısıtlıyor.
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
