-- Operasyon katmanı: attendance, daily_reports, announcements, audit_log
-- + set_updated_at trigger'ları + RLS + policy'ler.
-- Kaynak: teknik-mimari.md §7.2 (son 4 tablo bloğu AYNEN), Görev 7 brief'i.

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablolar (teknik-mimari.md §7.2 AYNEN — son 4 tablo bloğu)
-- ════════════════════════════════════════════════════════════════════

-- Yoklama (günlük, çocuk başına tek kayıt)
create table attendance (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  date date not null,
  status text not null,                    -- present | absent | late | excused
  check_in_at timestamptz,
  check_out_at timestamptz,
  picked_up_by uuid references guardians(id),
  note text,
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (child_id, date)
);
create index on attendance (organization_id, date);
create index on attendance (class_id, date);

-- Günlük rapor (velinin en çok baktığı ekran)
create table daily_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  date date not null,
  mood text,                               -- happy | normal | sad | sick
  meals jsonb not null default '{}',       -- {"breakfast":"all","lunch":"some","snack":"none"}
  nap_start time,
  nap_end time,
  toilet jsonb not null default '{}',      -- {"count":2,"notes":""}
  activities text,
  teacher_note text,
  photo_urls text[] not null default '{}',
  created_by uuid not null references auth.users(id),
  published_at timestamptz,                -- null = taslak, veli görmez
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (child_id, date)
);
create index on daily_reports (organization_id, date);

-- Duyurular
create table announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  body text not null,
  audience text not null default 'all',    -- all | classes | staff
  class_ids uuid[] not null default '{}',
  attachment_urls text[] not null default '{}',
  published_at timestamptz,                -- null = taslak
  created_by uuid not null references auth.users(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on announcements (organization_id, published_at desc);

-- Denetim kaydı (B2B güveni ve satış için önemli)
create table audit_log (
  id bigserial primary key,
  organization_id uuid references organizations(id) on delete set null,
  actor_id uuid references auth.users(id),
  action text not null,                    -- child.created | member.role_changed
  entity_type text,
  entity_id uuid,
  diff jsonb,
  ip inet,
  created_at timestamptz not null default now()
);
create index on audit_log (organization_id, created_at desc);

-- ════════════════════════════════════════════════════════════════════
-- 2. updated_at trigger'ları (Görev 5'teki public.set_updated_at() —
--    yeniden tanımlanmaz, doğrudan kullanılır)
-- ════════════════════════════════════════════════════════════════════

create trigger set_updated_at before update on public.attendance
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.daily_reports
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.announcements
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS + policy'ler (brief Step 3 AYNEN)
-- ════════════════════════════════════════════════════════════════════

alter table attendance enable row level security;
create policy "attendance_select" on attendance
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );
create policy "attendance_insert" on attendance
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids()) )
    and recorded_by = auth.uid()
  );
create policy "attendance_update" on attendance
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids()) )
  );
create policy "attendance_delete" on attendance
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table daily_reports enable row level security;
create policy "daily_reports_select" on daily_reports
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids())
          or ( child_id in (select public.current_guardian_child_ids())
               and published_at is not null ) )       -- TASLAK VELİYE ASLA (spec §11.2 #14)
  );
create policy "daily_reports_insert" on daily_reports
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids()) )
    and created_by = auth.uid()
  );
create policy "daily_reports_update" on daily_reports
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids()) )
  );
create policy "daily_reports_delete" on daily_reports
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table announcements enable row level security;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or published_at is not null )
  );
create policy "announcements_insert" on announcements
  for insert with check (
    public.current_role(organization_id) in ('owner','admin','teacher')
    and created_by = auth.uid()
  );
create policy "announcements_update" on announcements
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin') or created_by = auth.uid() )
  );
create policy "announcements_delete" on announcements
  for delete using ( public.current_role(organization_id) in ('owner','admin') );
-- Not: sınıf-hedefli duyuru görünürlük filtresi (class_ids) MVP'de client tarafındadır;
-- RLS kaba filtre (yayınlanmış + org üyesi) — spec §11.2 #16.

alter table audit_log enable row level security;
create policy "audit_log_select" on audit_log
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );
-- audit_log'a client YAZAMAZ (insert policy yok; Edge Function service_role ile yazar).

-- ════════════════════════════════════════════════════════════════════
-- 4. Şema/tablo yetkileri — Görev 5/6'da öğrenilen kalıp: migration'ları
--    çalıştıran postgres rolünün varsayılan ACL'i anon/authenticated'e
--    SELECT/INSERT/UPDATE/DELETE VERMEZ; bu grant olmadan PostgREST
--    rolleri tabloya hiç erişemiyor ("permission denied"). RLS zaten
--    erişimi satır bazında kısıtlıyor (önceki migration'larla aynı kalıp).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
