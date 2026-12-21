-- Dalga 2 (iletişim) Görev 12: duyuru şablonları omurgası — `announcement_templates`
-- tablosu (okul personelinin KAYDETTİĞİ özel şablonlar; İlkadım'ın eski
-- localStorage tabanlı "Kullanıcı Şablon Yönetimi"nin DB karşılığı). 8 hazır
-- (statik) şablon BURADA DEĞİL — @shared/announcement-templates.ts'te sabit
-- (DB'ye ikinci bir kopya YOK, meb-calendar/import_meb_event ayrımıyla AYNI
-- gerekçe). Kaynak: .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-12-
-- brief.md; iskelet: 20260805130000_takvim_sema.sql (events — doğrudan-RLS-
-- CRUD tablosu, dar `grant all on table` kalıbı) + 20260727223254_operations.sql
-- satır 147-168 (announcements RLS rol ifadeleri emsali).

-- ════════════════════════════════════════════════════════════════════
-- 1. announcement_templates tablosu.
-- SELECT: org staff (owner/admin/teacher) — parent GÖRMEZ (announcements'ın
-- taslak/yayın ayrımı burada YOK, tamamen personel-içi araç). INSERT: staff +
-- created_by=auth.uid() (with check). DELETE: owner/admin HERKESİNKİNİ,
-- teacher/diğer personel YALNIZ KENDİNİNKİNİ (brief Interfaces AYNEN). UPDATE
-- policy'si YOK (brief kapsamı yalnız SELECT/INSERT/DELETE — şablon
-- düzenlenmez, silinip yeniden oluşturulur; RLS varsayılan kapalı olduğundan
-- UPDATE her koşulda reddedilir).
-- ════════════════════════════════════════════════════════════════════

create table announcement_templates (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  category text not null check (length(trim(category)) between 1 and 80),
  title text not null check (length(trim(title)) between 1 and 120),
  body text not null check (length(trim(body)) between 1 and 5000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);
create index on announcement_templates (organization_id, created_at desc);
alter table announcement_templates enable row level security;

create policy "announcement_templates_select" on announcement_templates
  for select using (
    coalesce(public.current_role(organization_id), '') in ('owner','admin','teacher')
  );
create policy "announcement_templates_insert" on announcement_templates
  for insert with check (
    coalesce(public.current_role(organization_id), '') in ('owner','admin','teacher')
    and created_by = auth.uid()
  );
create policy "announcement_templates_delete" on announcement_templates
  for delete using (
    coalesce(public.current_role(organization_id), '') in ('owner','admin')
    or created_by = auth.uid()
  );

-- ════════════════════════════════════════════════════════════════════
-- 2. Yetkiler (§7 kuralı: her yeni tabloya dar grant — "grant all on ALL
-- TABLES IN SCHEMA public" YASAK; events'in doğrudan-RLS-CRUD kalıbı AYNEN).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.announcement_templates to anon, authenticated, service_role;
