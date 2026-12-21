-- G103 — abonelik modeli: yıllık fiyat, sıra, teklif usulü, fatura dönemi,
-- abone görünürlük politikası ve onaylı paket kataloğu (spec §4.1–§4.5).
--
-- ROLLBACK (önce 20261005110000_g103_abonelik_rpc.sql geri alınır):
--   drop policy if exists plans_abone_select on public.plans;
--   -- yeni paketler SİLİNMEZ (subscriptions.plan_code ve
--   -- subscription_requests.target_plan_code yabancı anahtar hedefi):
--   update public.plans set is_active = false where code in ('baslangic','standart','gelismis');
--   update public.plans set name = 'Başlangıç', is_active = true where code = 'starter';
--   update public.plans set price_monthly = 0, max_staff = 25 where code = 'pro';
--   revoke select (billing_period) on public.subscriptions from authenticated;
--   alter table public.subscription_requests
--     drop constraint subscription_requests_iptal_donem_check,
--     drop constraint subscription_requests_billing_period_check,
--     drop column billing_period;
--   alter table public.subscriptions
--     drop constraint subscriptions_trial_donem_check,
--     drop constraint subscriptions_billing_period_check,
--     drop column billing_period;
--   alter table public.plans
--     drop constraint plans_price_yearly_check,
--     drop column price_on_request, drop column sort_order, drop column price_yearly;

alter table public.plans
  add column price_yearly numeric(12,2),
  add column sort_order int not null default 0,
  add column price_on_request boolean not null default false;
alter table public.plans
  add constraint plans_price_yearly_check check (price_yearly is null or price_yearly >= 0);

alter table public.subscriptions add column billing_period text;
alter table public.subscriptions
  add constraint subscriptions_billing_period_check
    check (billing_period is null or billing_period in ('monthly','yearly')),
  add constraint subscriptions_trial_donem_check
    check (plan_code <> 'trial' or billing_period is null);
-- subscriptions kolon düzeyinde açık (20260804150000_borc_turu.sql:560-564);
-- note / seats kapalı kalır.
grant select (billing_period) on public.subscriptions to authenticated;

alter table public.subscription_requests add column billing_period text;
alter table public.subscription_requests
  add constraint subscription_requests_billing_period_check
    check (billing_period is null or billing_period in ('monthly','yearly')),
  add constraint subscription_requests_iptal_donem_check
    check (type <> 'cancel' or billing_period is null);

-- Abonesi olan paket yayından kalksa da okul üyeleri kendi paket satırını
-- okuyabilsin (fetchSubscription / fetchOrgFeatures / ai-assistant gömmesi).
-- Yalnız authenticated: anon current_org_ids() çalıştıramaz.
create policy plans_abone_select on public.plans
  for select to authenticated using (
    code in (
      select s.plan_code from public.subscriptions s
      where s.organization_id in (select public.current_org_ids())
    )
  );

-- Katalog (spec §4.1). trial satırının sınırlarına ve starter satırının
-- özellik / sınır değerlerine DOKUNULMAZ (pgTAP fikstürleri).
update public.plans set sort_order = 0 where code = 'trial';
update public.plans set name = 'Başlangıç (eski)', is_active = false, sort_order = 90 where code = 'starter';
insert into public.plans
  (code, name, price_monthly, price_yearly, max_children, max_staff, features, ai_daily_limit, sort_order, is_active, price_on_request)
values
  ('baslangic', 'Başlangıç',  890,  8900,  25, null, '{"fees": true, "lottery": true, "ai": true}',  30, 10, true, false),
  ('standart',  'Standart',  1590, 15900,  50, null, '{"fees": true, "lottery": true, "ai": true}',  50, 20, true, false),
  ('gelismis',  'Gelişmiş',  2490, 24900, 100, null, '{"fees": true, "lottery": true, "ai": true}', 100, 30, true, false)
on conflict (code) do nothing;
update public.plans
   set price_monthly = 3490, price_yearly = 34900, max_staff = null, sort_order = 40
 where code = 'pro';
update public.plans set price_on_request = true, sort_order = 50 where code = 'enterprise';
