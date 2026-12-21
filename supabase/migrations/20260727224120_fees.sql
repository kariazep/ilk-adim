-- Aidat katmanı: fee_plans, invoices, payments + set_updated_at trigger'ları
-- (fee_plans + invoices) + RLS (yalnız SELECT — yazma Edge Function işi).
-- Kaynak: teknik-mimari.md §7.2a (3 tablo bloğu AYNEN), Görev 8 brief'i.

-- ════════════════════════════════════════════════════════════════════
-- 1. Tablolar (teknik-mimari.md §7.2a AYNEN)
-- ════════════════════════════════════════════════════════════════════

-- Aidat planları ("2026-2027 Tam Gün", aylık 5.000 TL gibi)
create table fee_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  amount numeric(12,2) not null,
  currency text not null default 'TRY',
  period text not null,                    -- monthly | term | yearly
  academic_year text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on fee_plans (organization_id);

-- Faturalar (çocuk başına dönemlik borç kaydı)
create table invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  fee_plan_id uuid references fee_plans(id) on delete set null,
  due_date date not null,
  amount numeric(12,2) not null,
  status text not null default 'pending',  -- pending | partial | paid | overdue | cancelled
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on invoices (organization_id, due_date);
create index on invoices (child_id);

-- Tahsilatlar (bir faturaya birden çok kısmi ödeme olabilir)
create table payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  invoice_id uuid not null references invoices(id) on delete cascade,
  amount numeric(12,2) not null,
  paid_at date not null,
  method text not null default 'cash',     -- cash | transfer | card
  received_by uuid not null references auth.users(id),
  note text,
  created_at timestamptz not null default now()
);
create index on payments (organization_id);
create index on payments (invoice_id);

-- ════════════════════════════════════════════════════════════════════
-- 2. updated_at trigger'ları (Görev 5'teki public.set_updated_at() —
--    yeniden tanımlanmaz, doğrudan kullanılır). payments'ta updated_at
--    kolonu yok (yalnız created_at) — trigger uygulanmaz.
-- ════════════════════════════════════════════════════════════════════

create trigger set_updated_at before update on public.fee_plans
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 3. RLS + policy'ler (brief Step 3 AYNEN) — yalnız SELECT; fatura üretimi
--    + tahsilat + durum geçişi Edge Function (spec §3.1, §7.2a). Yetki
--    matrisi kararı: aidat YAZMALARI client'a KAPALI (Global Constraints).
-- ════════════════════════════════════════════════════════════════════

alter table fee_plans enable row level security;
create policy "fee_plans_select" on fee_plans
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table invoices enable row level security;
create policy "invoices_select" on invoices
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table payments enable row level security;
create policy "payments_select" on payments
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );
-- Yazma policy'si YOK: fatura üretimi + tahsilat + durum geçişi Edge Function (spec §3.1, §7.2a).

-- ════════════════════════════════════════════════════════════════════
-- 4. Şema/tablo yetkileri — önceki üç migration'daki kabul edilmiş kalıp:
--    migration'ları çalıştıran postgres rolünün varsayılan ACL'i anon/
--    authenticated'e SELECT/INSERT/UPDATE/DELETE VERMEZ; bu grant olmadan
--    PostgREST rolleri tabloya hiç erişemiyor ("permission denied"). RLS
--    zaten erişimi satır bazında kısıtlıyor.
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
