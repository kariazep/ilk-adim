-- Dalga 2 (iletişim) şema: veli↔öğretmen mesajlaşması.
-- Spec: docs/superpowers/specs/2026-08-05-dalga-2-iletisim-design.md
-- Okundu modeli: thread-seviyesi işaret (İlkadım'ın mesaj-başına boolean'ından belgeli sapma).
--
-- teacher_select alt-sorgusu (`class_id in (select public.current_teacher_class_ids())`)
-- attendance_select politikasının (20260727223254_operations.sql) teacher
-- daraltma ifadesiyle BİREBİR aynı — current_teacher_class_ids() zaten
-- `class_teachers where user_id = auth.uid()` sorgusunu SECURITY DEFINER
-- olarak sarmalıyor (20260727221226_domain_core.sql).

create table message_threads (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  class_id uuid not null references classes(id),
  last_message_at timestamptz not null default now(),
  teacher_last_read_at timestamptz,
  parent_last_read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, child_id)
);
create index on message_threads (organization_id, last_message_at desc);
alter table message_threads enable row level security;

create table messages (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references message_threads(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id),
  sender_role text not null check (sender_role in ('teacher','parent')),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on messages (thread_id, created_at);
alter table messages enable row level security;

-- SELECT: owner/admin org-tümü; teacher kendi sınıfı; parent kendi çocuğu.
create policy message_threads_staff_select on message_threads for select
  using (coalesce(public.current_role(organization_id), '') in ('owner','admin'));
create policy message_threads_teacher_select on message_threads for select
  using (coalesce(public.current_role(organization_id), '') = 'teacher'
         and class_id in (select public.current_teacher_class_ids()));
create policy message_threads_guardian_select on message_threads for select
  using (child_id in (select public.current_guardian_child_ids()));

-- messages: thread görünürlüğünün aynası (exists ile; threads politikaları döngüsüz uygulanır).
create policy messages_select on messages for select
  using (exists (select 1 from message_threads t where t.id = thread_id));

-- Realtime (STACK KARARI — spec karar 4): yalnız messages yayına girer.
alter publication supabase_realtime add table public.messages;

grant select on message_threads, messages to authenticated;
