-- Domain çekirdeği: classes, class_teachers, children, guardians, child_guardians
-- + kapsam yardımcıları (current_teacher_class_ids/current_teacher_child_ids/
--   current_guardian_child_ids) + RLS + policy'ler.
-- Kaynak: teknik-mimari.md §7.2 (ilk 5 tablo bloğu AYNEN), Görev 6 brief'i.

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablolar (teknik-mimari.md §7.2 AYNEN — yalnız ilk 5 tablo bloğu)
-- ════════════════════════════════════════════════════════════════════

-- Sınıflar
create table classes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,                      -- "Papatya Grubu"
  age_group text,                          -- "3-4 yaş"
  capacity int,
  academic_year text not null,             -- "2026-2027"
  color text,                              -- takvim/liste renk kodu (token adı)
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on classes (organization_id);

-- Sınıf–öğretmen ataması (öğretmenin yetki sınırı buradan gelir)
create table class_teachers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_lead boolean not null default false,
  unique (class_id, user_id)
);
create index on class_teachers (organization_id);
create index on class_teachers (user_id);

-- Çocuklar
create table children (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  first_name text not null,
  last_name text not null,
  birth_date date not null,
  gender text,                             -- female | male | unspecified
  photo_url text,
  photo_consent boolean not null default false,  -- KVKK: §16
  blood_type text,
  allergies text,
  medical_notes text,                      -- hassas veri, erişim kısıtlı
  special_notes text,
  enrollment_date date not null default current_date,
  status text not null default 'active',   -- active | on_leave | graduated | left
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on children (organization_id, status);
create index on children (class_id);

-- Veliler
create table guardians (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,  -- portala girdiyse dolu
  full_name text not null,
  phone text not null,
  email text,
  national_id text,                        -- TCKN, hassas veri, opsiyonel
  occupation text,
  address text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on guardians (organization_id);

-- Çocuk–veli ilişkisi (bir çocuğun birden fazla velisi olabilir)
create table child_guardians (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  guardian_id uuid not null references guardians(id) on delete cascade,
  relation text not null,                  -- anne | baba | anneanne | vasi | diğer
  is_primary boolean not null default false,
  can_pickup boolean not null default true,
  is_emergency_contact boolean not null default false,
  unique (child_id, guardian_id)
);
create index on child_guardians (organization_id);
create index on child_guardians (child_id);

-- ════════════════════════════════════════════════════════════════════
-- 2. updated_at trigger'ları (Görev 5'teki public.set_updated_at() — yeniden
--    tanımlanmaz, doğrudan kullanılır)
-- ════════════════════════════════════════════════════════════════════

create trigger set_updated_at before update on public.classes
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.children
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.guardians
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 3. Kapsam yardımcıları (Görev 7 policy'leri de kullanacak)
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_teacher_class_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select class_id from class_teachers where user_id = auth.uid();
$$;

create or replace function public.current_teacher_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select c.id from children c
  where c.class_id in (select class_id from class_teachers where user_id = auth.uid());
$$;

create or replace function public.current_guardian_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  where g.user_id = auth.uid();
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. RLS + policy'ler (§5.2 matrisi bağlayıcı: children yazma yalnız
--    owner/admin — teacher değil; Global Constraints kararı)
-- ════════════════════════════════════════════════════════════════════

alter table classes enable row level security;
create policy "classes_select" on classes
  for select using ( organization_id in (select public.current_org_ids()) );
create policy "classes_write" on classes
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "classes_update" on classes
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "classes_delete" on classes
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table class_teachers enable row level security;
create policy "class_teachers_select" on class_teachers
  for select using ( organization_id in (select public.current_org_ids()) );
create policy "class_teachers_insert" on class_teachers
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "class_teachers_delete" on class_teachers
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table children enable row level security;
create policy "children_select" on children
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or id in (select public.current_teacher_child_ids())
          or id in (select public.current_guardian_child_ids()) )
  );
-- §5.2: çocuk yazma YALNIZ owner/admin (teacher değil — Global Constraints kararı)
create policy "children_insert" on children
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "children_update" on children
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "children_delete" on children
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table guardians enable row level security;
create policy "guardians_select" on guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or user_id = auth.uid()
          or id in (select cg.guardian_id from child_guardians cg
                    where cg.child_id in (select public.current_teacher_child_ids())) )
  );
create policy "guardians_insert" on guardians
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "guardians_update" on guardians
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "guardians_delete" on guardians
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table child_guardians enable row level security;
create policy "child_guardians_select" on child_guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );
create policy "child_guardians_insert" on child_guardians
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "child_guardians_update" on child_guardians
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "child_guardians_delete" on child_guardians
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

-- ════════════════════════════════════════════════════════════════════
-- 5. Şema/tablo yetkileri — Görev 5'te öğrenildi: migration'ları çalıştıran
--    postgres rolünün varsayılan ACL'i anon/authenticated'e SELECT/INSERT/
--    UPDATE/DELETE VERMEZ; bu grant olmadan PostgREST rolleri tabloya hiç
--    erişemiyor ("permission denied"). RLS zaten erişimi satır bazında
--    kısıtlıyor (platform migration'ın sonundaki grant bloğu ile aynı kalıp).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
