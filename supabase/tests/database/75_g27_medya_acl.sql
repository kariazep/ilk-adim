begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- G09 KRİTİK düzeltmesi — finalize_media_row/delete_media_row'un `anon`'a
-- kapalı, `service_role`'e açık kaldığını doğrulayan katalog testi.
--
-- Bu testler YERELDE de yeşildir — yerel imajda `anon` zaten yetkili değil.
-- Amaçları geçmişi kanıtlamak değil, gelecekte bu yetkinin yeniden açılmasını
-- (yeni bir `create or replace` + hosted default-priv, ya da elle grant)
-- YAKALAMAKTIR. Asıl kanıt canlı `pg_proc.proacl` sorgusudur.
--
-- G27 EKİ (5-7): docs/audit/09-guvenlik-denetimi.md §1 bulgu #5 için aynı
-- kalıpta ACL bekçisi — invoice_status_recompute(uuid).

select is(has_function_privilege('anon',
  'public.finalize_media_row(uuid,uuid,uuid,text,text,uuid,text,text,boolean,boolean)', 'execute'),
  false, 'anon finalize_media_row cagiramaz'); -- 1
select is(has_function_privilege('anon',
  'public.delete_media_row(uuid,uuid,uuid)', 'execute'),
  false, 'anon delete_media_row cagiramaz'); -- 2
select is(has_function_privilege('service_role',
  'public.finalize_media_row(uuid,uuid,uuid,text,text,uuid,text,text,boolean,boolean)', 'execute'),
  true, 'service_role finalize_media_row cagirabilir (EF yolu korunuyor)'); -- 3
select is(has_function_privilege('service_role',
  'public.delete_media_row(uuid,uuid,uuid)', 'execute'),
  true, 'service_role delete_media_row cagirabilir (EF yolu korunuyor)'); -- 4
select is(has_function_privilege('anon',
  'public.invoice_status_recompute(uuid)', 'execute'),
  false, 'anon invoice_status_recompute cagiramaz'); -- 5
select is(has_function_privilege('authenticated',
  'public.invoice_status_recompute(uuid)', 'execute'),
  false, 'authenticated invoice_status_recompute cagiramaz'); -- 6
select is(has_function_privilege('service_role',
  'public.invoice_status_recompute(uuid)', 'execute'),
  true, 'service_role invoice_status_recompute cagirabilir (record_payment DEFINER yolu korunuyor)'); -- 7

select * from finish();
rollback;
