-- Dalga 1 (veli portalı) şema: davet↔guardian bağı + KVKK talepleri + veli-okuma RLS.
-- Spec: docs/superpowers/specs/2026-08-05-dalga-1-veli-portali-design.md
-- Kaynak: .superpowers/sdd/2026-08-05-dalga-1-veli-portali/task-1-brief.md (SQL bloğu AYNEN).
--
-- current_role(organization_id) / current_guardian_child_ids() imzaları
-- 20260727221226_domain_core.sql'deki tanımlarla birebir aynı — adaptasyon
-- gerekmedi.

alter table invitations
  add column guardian_id uuid references guardians(id) on delete set null;
comment on column invitations.guardian_id is
  'Veli daveti: kabulde guardians.user_id bu davetin sahibine bağlanır (accept_invitation). Personel davetlerinde null.';

create table kvkk_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references guardians(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  request_type text not null check (request_type in ('silme','duzeltme')),
  note text,
  status text not null default 'bekliyor' check (status in ('bekliyor','islendi','reddedildi')),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id)
);
create index on kvkk_requests (organization_id, status);
create index on kvkk_requests (guardian_id);
alter table kvkk_requests enable row level security;

-- Veli: yalnız kendi taleplerini görür (yazma YOK — yalnız RPC).
create policy kvkk_requests_guardian_select on kvkk_requests for select
  using (guardian_id in (select id from guardians where user_id = auth.uid() and deleted_at is null));
-- Personel: owner/admin org taleplerini görür (işleme RPC'yle).
create policy kvkk_requests_staff_select on kvkk_requests for select
  using (coalesce(public.current_role(organization_id), '') in ('owner','admin'));

-- Veli-okuma: aidat (salt-okunur durum; yazma politikası AÇILMAZ).
create policy invoices_guardian_select on invoices for select
  using (deleted_at is null and child_id in (select public.current_guardian_child_ids()));
create policy payments_guardian_select on payments for select
  using (invoice_id in (
    select i.id from invoices i
    where i.deleted_at is null and i.child_id in (select public.current_guardian_child_ids())
  ));

-- Veli-okuma: rızalar (kendi çocuğu + kendi guardian kaydı; set_consent DEĞİŞMEZ).
create policy consents_guardian_select on consents for select
  using (
    (subject_type = 'child' and subject_id in (select public.current_guardian_child_ids()))
    or (subject_type = 'guardian' and subject_id in (
      select id from guardians where user_id = auth.uid() and deleted_at is null))
  );

-- ════════════════════════════════════════════════════════════════════
-- Şema/tablo yetkileri — dar grant, YALNIZ bu migration'ın yeni tablosuna
-- (kvkk_requests) sınırlı (Görev 1/kura_sema/consents deseni AYNEN —
-- "grant all on ALL TABLES IN SCHEMA public" YASAK). invitations/invoices/
-- payments/consents zaten kendi migration'larında grant'lı; yeni policy
-- eklemek grant gerektirmez (RLS erişimi satır bazında süzer).
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.kvkk_requests to anon, authenticated, service_role;
