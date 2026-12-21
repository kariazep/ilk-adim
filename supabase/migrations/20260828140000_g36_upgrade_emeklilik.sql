-- G36 Task 5 (docs/plans/36-talep-merkezi.md) — request_subscription_upgrade
-- emekliliği (spec §4 md.4): tek tüketicisi /settings/subscription UI'siydi,
-- Task 4'te create_subscription_request'e geçti. 'subscription.upgrade_requested'
-- audit aksiyonu KATALOGDA KALIR (tarihî satırlar okunabilir kalmalı;
-- admin_list_org_audit da listelemeye devam eder).
--
-- Rollback: 20260827140000_g34_upgrade_matrise_baglandi.sql'deki
-- create or replace function + revoke/grant bloğunu AYNEN çalıştır.

drop function if exists public.request_subscription_upgrade(uuid);
