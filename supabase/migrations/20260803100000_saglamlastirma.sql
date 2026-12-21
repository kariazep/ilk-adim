-- Aşama 12 Görev 1 — Sağlamlaştırma: eksik enum CHECK'leri + guardians telefon
-- index'i + subscriptions.feature_overrides + dayanıklılık/istismar-koruma
-- tabloları (idempotency_keys, rate_limits) + pg_cron temizlik işleri.
-- Kaynak: teknik-mimari.md §7.1a (tablolar AYNEN), §8.9 (rate_limits), §8.10
-- (idempotency_keys), Aşama 12 Görev 1 brief'i.
--
-- Bu migration kuradan (§7.2b) ÖNCE gelir: kura kilitleme "tek seferlik, geri
-- dönüşsüz" bir işlem olduğundan idempotency-key altyapısı önce kurulmak
-- zorunda. Ayrıca mevcut tablolardaki enum kolonlar bugüne kadar yalnız kod
-- seviyesinde (RPC guard'ları, zod) doğrulanıyordu — DB seviyesinde hiçbir
-- CHECK yoktu (attendance.status ve daily_reports.mood hariç). Mevcut satırlar
-- üzerinde kısa süreli tablo kilidi istemediğimizden `not valid` + ardından
-- `validate constraint` kalıbı kullanılıyor (validate adımı ayrı, daha hafif
-- bir kilitle satırları tarar).

-- ════════════════════════════════════════════════════════════════════
-- 1. Eksik enum CHECK'leri (brief listesi AYNEN, attendance.status ve
--    daily_reports.mood'a DOKUNULMADI — zaten var).
-- ════════════════════════════════════════════════════════════════════

alter table organization_members
  add constraint organization_members_role_check
  check (role in ('owner','admin','teacher','parent'))
  not valid;
alter table organization_members
  validate constraint organization_members_role_check;

alter table organization_members
  add constraint organization_members_status_check
  check (status in ('active','suspended'))
  not valid;
alter table organization_members
  validate constraint organization_members_status_check;

alter table organizations
  add constraint organizations_status_check
  check (status in ('active','suspended','cancelled'))
  not valid;
alter table organizations
  validate constraint organizations_status_check;

alter table children
  add constraint children_status_check
  check (status in ('active','on_leave','graduated','left'))
  not valid;
alter table children
  validate constraint children_status_check;

alter table children
  add constraint children_gender_check
  check (gender is null or gender in ('female','male','unspecified'))
  not valid;
alter table children
  validate constraint children_gender_check;

-- invitations.role: brief'te değer listesi verilmedi — organization_members.role
-- ile AYNI alan anlamı (davet edilen kişinin üstleneceği rol), bu yüzden AYNI
-- domain kullanılıyor. Mevcut kod (create_staff_invitation RPC) zaten yalnız
-- admin|teacher üretiyor; 'owner' hiç yazılmıyor ama alan anlamı gereği
-- domain'den çıkarılmadı (organization_members.role ile tutarlılık).
alter table invitations
  add constraint invitations_role_check
  check (role in ('owner','admin','teacher','parent'))
  not valid;
alter table invitations
  validate constraint invitations_role_check;

alter table subscriptions
  add constraint subscriptions_status_check
  check (status in ('trialing','active','past_due','cancelled'))
  not valid;
alter table subscriptions
  validate constraint subscriptions_status_check;

alter table fee_plans
  add constraint fee_plans_period_check
  check (period in ('monthly','term','yearly'))
  not valid;
alter table fee_plans
  validate constraint fee_plans_period_check;

alter table invoices
  add constraint invoices_status_check
  check (status in ('pending','partial','paid','overdue','cancelled'))
  not valid;
alter table invoices
  validate constraint invoices_status_check;

alter table payments
  add constraint payments_method_check
  check (method in ('cash','transfer','card'))
  not valid;
alter table payments
  validate constraint payments_method_check;

alter table announcements
  add constraint announcements_audience_check
  check (audience in ('all','classes','staff'))
  not valid;
alter table announcements
  validate constraint announcements_audience_check;

-- ════════════════════════════════════════════════════════════════════
-- 2. guardians telefon index'i (veli telefonuna göre arama/tekilleştirme).
-- ════════════════════════════════════════════════════════════════════

create index if not exists guardians_org_phone_idx on guardians (organization_id, phone);

-- ════════════════════════════════════════════════════════════════════
-- 3. subscriptions.feature_overrides — okul bazlı özellik geçersiz kılma
--    (§6.4). Varsayılan '{}' = override yok, plan.features aynen geçerli.
-- ════════════════════════════════════════════════════════════════════

alter table subscriptions add column if not exists feature_overrides jsonb not null default '{}';

-- ════════════════════════════════════════════════════════════════════
-- 4. Dayanıklılık ve istismar-koruma tabloları (teknik-mimari.md §7.1a
--    AYNEN). Client erişimi YOK: RLS açık, HİÇ policy tanımlanmıyor —
--    yalnız service_role/DEFINER-RPC içinden kullanılır (service_role RLS'i
--    bypass eder; anon/authenticated policy'siz her komutta reddedilir).
-- ════════════════════════════════════════════════════════════════════

-- Kritik Edge yazmalarında "aynı istek = aynı yanıt" güvencesi (§8.10)
create table idempotency_keys (
  key text primary key,                    -- istemci UUID'si
  organization_id uuid references organizations(id) on delete cascade,
  response jsonb,                          -- saklanan başarılı yanıt
  created_at timestamptz not null default now()
);
create index on idempotency_keys (created_at);   -- 24 saat TTL temizliği pg_cron (§8.10)

alter table idempotency_keys enable row level security;
-- Policy YOK (bilerek) — client tam kapalı.

-- Uygulama-seviyesi oran sınırlama sayaçları (§8.9)
create table rate_limits (
  key text not null,                       -- "invite:{org_id}" | "lottery_verify:{ip}"
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

alter table rate_limits enable row level security;
-- Policy YOK (bilerek) — client tam kapalı.

-- ════════════════════════════════════════════════════════════════════
-- 5. pg_cron temizlik işleri — günlük. Fonksiyonlar client'a TAMAMEN kapalı
--    (mark_overdue_invoices kalıbı AYNEN): yalnız service_role EXECUTE alır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cleanup_idempotency_keys()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from idempotency_keys where created_at < now() - interval '24 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.cleanup_rate_limits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from rate_limits where window_start < now() - interval '48 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.cleanup_idempotency_keys() from public, anon, authenticated;
revoke execute on function public.cleanup_rate_limits() from public, anon, authenticated;

grant execute on function public.cleanup_idempotency_keys() to service_role;
grant execute on function public.cleanup_rate_limits() to service_role;

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'cleanup-idempotency-keys') then
    perform cron.unschedule('cleanup-idempotency-keys');
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'cleanup-rate-limits') then
    perform cron.unschedule('cleanup-rate-limits');
  end if;
end;
$$;

select cron.schedule('cleanup-idempotency-keys', '0 1 * * *', $$select public.cleanup_idempotency_keys()$$);
select cron.schedule('cleanup-rate-limits', '15 1 * * *', $$select public.cleanup_rate_limits()$$);

-- ════════════════════════════════════════════════════════════════════
-- 6. Şema/tablo yetkileri (§7 kuralı) — yeni tablolar (idempotency_keys,
--    rate_limits) için grant; migration'ları çalıştıran postgres rolünün
--    varsayılan ACL'i olmadan PostgREST rolleri (anon/authenticated) hiç
--    erişemez. RLS zaten policy'siz her iki tabloda da TÜM komutları
--    reddediyor (lottery_results/invoices/payments kalıbı AYNEN — grant
--    geniş, RLS dar).
--
--    BİLİNÇLİ SAPMA (§7 standart kalıbından): platform/domain_core/
--    operations/fees/lottery migration'larındaki "grant all on ALL TABLES
--    IN SCHEMA public" kalıbı BURADA KULLANILMIYOR — o kalıp şema'daki HER
--    tabloyu (görünümler dahil) yeniden kapsar ve 20260731110000/
--    20260801120000_dashboard_view*.sql'in v_dashboard_stats'ı BİLEREK
--    yalnız authenticated+service_role'e açık tutan dar grant'ini (anon
--    KASITLI OLARAK dışarıda) geriye dönük ezerdi — bu regresyon canlı
--    testte YAKALANDI (12_dashboard.sql "anon: v_dashboard_stats'a SELECT
--    edemez" kırıldı). Bu yüzden grant yalnız BU migration'ın yeni iki
--    tablosuna (idempotency_keys, rate_limits) SINIRLANDIRILDI.
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to anon, authenticated, service_role;
grant all on table public.idempotency_keys, public.rate_limits to anon, authenticated, service_role;
