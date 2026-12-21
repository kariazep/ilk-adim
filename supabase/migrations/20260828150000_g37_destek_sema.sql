-- G37 Task 1 (docs/plans/37-destek-modulu.md) — destek modülü şeması:
-- support_tickets + support_messages + support-attachments bucket'ı. Spec:
-- docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md §3.
--
-- Yazma policy'si YOK — tüm yazma Task 2/3 DEFINER RPC'lerinden. Platform
-- admin'in iki tabloya DOĞRUDAN SELECT'i YOK (izolasyon sözleşmesi aynen);
-- panel okuma yolu Task 3'ün bayrak-kapılı DEFINER RPC'leri.
--
-- Açılış açıklaması ayrı kolon DEĞİL — ilk support_messages satırıdır (tek
-- gövde kaynağı, spec §3.1). Ek üçlüsü (path/content_type/size) ve kapanış
-- üçlüsü (closed_at/closed_by/closed_by_side) "hep null ya hep dolu" CHECK ile
-- zorlanır; status='closed' ⇔ closed_at dolu.
--
-- Bucket: 20260815120000:417-419 (insert) + 20260823110000 (MIME) kalıbı TEK
-- satırda — yeni kova kendi MIME listesini KENDİ migration'ında yazar.
-- storage.objects'e HİÇBİR istemci policy'si yazılmaz (SELECT dahil).
--
-- "Mesaj org'u = ticket org'u" (spec §3.3) DB seviyesinde bileşik FK ile
-- zorlanır — repo konvansiyonu (20260825130000_g30_dekont_sema.sql:101-106,
-- 20260815110000_g23_bilesik_fk_ve_nakil.sql:69-86): support_tickets'a
-- `unique (organization_id, id)`, support_messages'ta EK olarak
-- `foreign key (organization_id, ticket_id) references support_tickets
-- (organization_id, id)` (on delete YOK — cascade semantiği tek-kolonlu
-- ticket_id FK'sinde zaten var).
--
-- Rollback:
--   delete from storage.objects where bucket_id = 'support-attachments';
--   delete from storage.buckets where id = 'support-attachments';
--   drop table if exists public.support_messages;
--   drop table if exists public.support_tickets;

create table support_tickets (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references auth.users(id),
  category text not null check (category in ('problem','request','complaint','question')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  title text not null check (char_length(title) between 1 and 120),
  status text not null default 'open' check (status in ('open','answered','closed')),
  last_message_at timestamptz not null default now(),
  school_last_read_at timestamptz,
  platform_last_read_at timestamptz,
  closed_at timestamptz,
  closed_by uuid references auth.users(id),
  closed_by_side text check (closed_by_side in ('school','platform')),
  attachment_path text,
  attachment_content_type text check (attachment_content_type in ('image/png','image/jpeg')),
  attachment_size integer check (attachment_size between 1 and 2097152),
  created_at timestamptz not null default now(),
  -- Kapanış üçlüsü hep null ya hep dolu; status='closed' ⇔ closed_at dolu.
  constraint support_tickets_closed_check check (
    (closed_at is null and closed_by is null and closed_by_side is null)
    or (closed_at is not null and closed_by is not null and closed_by_side is not null)
  ),
  constraint support_tickets_status_closed_check check (
    (status = 'closed') = (closed_at is not null)
  ),
  -- Ek üçlüsü hep null ya hep dolu (K5: talep başına tek görsel).
  constraint support_tickets_attachment_check check (
    (attachment_path is null and attachment_content_type is null and attachment_size is null)
    or (attachment_path is not null and attachment_content_type is not null and attachment_size is not null)
  ),
  -- Bileşik org-FK'nin ebeveyn ucu (support_messages_organization_id_ticket_id_fkey).
  constraint support_tickets_org_id_unique unique (organization_id, id)
);

create index support_tickets_org_idx on support_tickets (organization_id, status, last_message_at desc);
-- Panel kuyruğu: durum + öncelik + en eski mesaj (Task 3 admin_list_support_tickets).
create index support_tickets_kuyruk_idx on support_tickets (status, priority, last_message_at);

create table support_messages (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id),
  sender_side text not null check (sender_side in ('school','platform')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  -- İki-kolonlu FK: `on delete` YAZILMAZ (NO ACTION) — yukarıdaki `ticket_id`
  -- FK'sinin `on delete cascade`'i silme semantiğini zaten karşılıyor; bu
  -- kısıt yalnız "mesaj org'u ticket org'undan farklı olamaz" bütünlüğünü
  -- zorlar (dekont migration'ının :102-104 uyarısı AYNEN — G21/G22 tuzağı).
  constraint support_messages_organization_id_ticket_id_fkey
    foreign key (organization_id, ticket_id) references support_tickets (organization_id, id)
);

create index support_messages_ticket_idx on support_messages (ticket_id, created_at);

alter table support_tickets enable row level security;
alter table support_messages enable row level security;

-- Okuma: yalnız kendi org'unun org.settings yetkilisi (owner + admin — K1).
-- Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden.
create policy "support_tickets_select" on support_tickets
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- Mesaj görünürlüğü = ticket görünürlüğü (aynı org, aynı izin anahtarı; RPC'ler
-- organization_id'yi ticket'tan kopyalar — ayrık org olamaz).
create policy "support_messages_select" on support_messages
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- G25 zorunluluğu (20260817110000:26-31) — bekçi zorlar (subscription_requests emsali AYNEN).
create policy mfa_aal2_kapisi on public.support_tickets
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.support_messages
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

revoke all on table public.support_tickets from public, anon, authenticated;
grant select on table public.support_tickets to authenticated;

revoke all on table public.support_messages from public, anon, authenticated;
grant select on table public.support_messages to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- support-attachments bucket (ÖZEL) — 2 MB + png/jpeg beyaz listesi storage
-- katmanının sert güvenlik ağı; EF (Task 4) aynı sınırları uygulama katmanında
-- TEKRAR uygular (magic-byte + gerçek boyut).
-- ════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-attachments', 'support-attachments', false, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;
