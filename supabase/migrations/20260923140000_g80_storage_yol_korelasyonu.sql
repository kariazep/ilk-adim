-- 20260923140000_g80_storage_yol_korelasyonu.sql — G80 T1 (Karar K5, envanter Rev. 2 §A6, plan
-- docs/superpowers/plans/2026-09-22-g80-karar-kalemleri.md §0 K5). `storage.objects` üzerindeki
-- `child_photos_select` ve `report_photos_select/insert/update/delete` politikalarının öğretmen
-- (ve `report_photos_select`'te ayrıca veli) dalları yalnız yolun [2] segmentine (çocuk id) bakıyordu
-- — [1] segmentini (okul/organization id) ÇOCUĞUN GERÇEK organization_id'siyle hiç bağlamıyordu.
-- Sonuç: bir öğretmen (ya da veli) kendi (gerçek) çocuğunun id'sini BAŞKA bir okul segmentinin
-- altına yapıştırarak o yola SELECT/INSERT edebiliyordu — okuma sızıntısı fiilen yoktu (yol önceden
-- var olmalıydı) ama kirletme/yerleştirme riski açıktı.
--
-- Kök nesneler:
--   child_photos_select                20260808120000_merkez_policyler_b.sql:120-129
--   report_photos_insert/update/delete 20260808150000_merkez_rpc_operasyon.sql:2650-2680
--   report_photos_select (YÜRÜRLÜKTEKİ, veli dallı) 20260818100000_g26_report_photos_veli.sql:57-66
--
-- GERİ ALMA (ters sırada):
--   drop policy "report_photos_delete" on storage.objects;
--   create policy "report_photos_delete" on storage.objects
--     for delete using (
--       bucket_id = 'report-photos'
--       and (
--         public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--       )
--     );
--   drop policy "report_photos_update" on storage.objects;
--   create policy "report_photos_update" on storage.objects
--     for update using (
--       bucket_id = 'report-photos'
--       and (
--         public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--       )
--     );
--   drop policy "report_photos_insert" on storage.objects;
--   create policy "report_photos_insert" on storage.objects
--     for insert with check (
--       bucket_id = 'report-photos'
--       and (
--         public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--       )
--     );
--   drop policy "report_photos_select" on storage.objects;
--   create policy "report_photos_select" on storage.objects
--     for select using (
--       bucket_id = 'report-photos'
--       and (
--         public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--         or (storage.foldername(name))[2]::uuid in (select public.current_guardian_child_ids())
--       )
--     );
--   drop policy "child_photos_select" on storage.objects;
--   create policy "child_photos_select" on storage.objects
--     for select using (
--       bucket_id = 'child-photos'
--       and (
--         public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
--         or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
--       )
--     );
--   drop function public.yol_cocuk_org_uyumlu(text);

-- ════════════════════════════════════════════════════════════════════
-- Yardımcı: yolun [1] (okul) segmenti ile [2] (çocuk id) segmentinin GERÇEKTEN aynı
-- organizasyona ait olduğunu doğrular. İSTİSNA ATMAZ (policy gövdesinde kullanılır — bir
-- istisna policy değerlendirmesini çökertir): segment sayısı < 2 ya da segmentlerden biri
-- UUID biçiminde DEĞİLSE false döner. children soft-delete (deleted_at) SÜZÜLMEZ — mevcut
-- politikalar da süzmüyor, davranış genişletilmiyor.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.yol_cocuk_org_uyumlu(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when coalesce(array_length(storage.foldername(p_name), 1), 0) < 2 then false
    when (storage.foldername(p_name))[1] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then false
    when (storage.foldername(p_name))[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then false
    else exists (
      select 1 from public.children c
      where c.id = (storage.foldername(p_name))[2]::uuid
        and c.organization_id = (storage.foldername(p_name))[1]::uuid
    )
  end;
$$;

-- Dar duruş: yalnız authenticated — policy'ler yalnız authenticated bağlamında koşar,
-- service_role'e grant YOK.
revoke all on function public.yol_cocuk_org_uyumlu(text) from public, anon, authenticated;
grant execute on function public.yol_cocuk_org_uyumlu(text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- child_photos_select — öğretmen dalına korelasyon eklendi; owner/admin dalı HİÇ DEĞİŞMEDİ.
-- ════════════════════════════════════════════════════════════════════

drop policy "child_photos_select" on storage.objects;
create policy "child_photos_select" on storage.objects
  for select using (
    bucket_id = 'child-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'child.create')
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- report_photos_select — öğretmen VE veli dallarına korelasyon eklendi; owner/admin dalı
-- HİÇ DEĞİŞMEDİ; veli dalı (G26 #13) KAYBOLMADI.
-- ════════════════════════════════════════════════════════════════════

drop policy "report_photos_select" on storage.objects;
create policy "report_photos_select" on storage.objects
  for select using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_guardian_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
    )
  );

-- ════════════════════════════════════════════════════════════════════
-- report_photos_insert/update/delete — öğretmen dalına korelasyon eklendi; owner/admin dalı
-- HİÇ DEĞİŞMEDİ.
-- ════════════════════════════════════════════════════════════════════

drop policy "report_photos_insert" on storage.objects;
create policy "report_photos_insert" on storage.objects
  for insert with check (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
    )
  );

drop policy "report_photos_update" on storage.objects;
create policy "report_photos_update" on storage.objects
  for update using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
    )
  );

drop policy "report_photos_delete" on storage.objects;
create policy "report_photos_delete" on storage.objects
  for delete using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (
        (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
        and public.yol_cocuk_org_uyumlu(name)
      )
    )
  );
