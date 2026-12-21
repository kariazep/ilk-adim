-- 20260923150000_g80_egitim_yili_agustos.sql — G80 T2/SQL (Karar K6, envanter Rev. 2 §A6, plan
-- docs/superpowers/plans/2026-09-22-g80-karar-kalemleri.md §0 K6). `egitim_yili(date)` Eylül
-- eşiğini (`>= 9`) G67'nin tek eğitim-yılı kuralı olan Ağustos eşiğine (`>= 8`) hizalar —
-- `public.cari_egitim_yili` türetim dalı (20260917150000_g67_yil_devri.sql) ve istemcideki
-- `@shared/onboarding.defaultAcademicYear` ile AYNI kural artık tek kaynaktan gelir. Geçmiş
-- `attendance_alerts`/`donem` satırlarına VERİ TAŞIMA YOK — yalnız fonksiyonun ileri-dönük
-- hesaplaması değişir (fonksiyon tablo okumaz, yalnız girdi tarihine göre hesaplar).
--
-- Kök nesne: egitim_yili(date) 20260816100000_g24_uyari_sema.sql:75-90.
--
-- GERİ ALMA:
--   create or replace function public.egitim_yili(p_tarih date)
--   returns text
--   language sql
--   immutable
--   as $$
--     select case
--       when extract(month from p_tarih) >= 9
--         then extract(year from p_tarih)::text || '-' || (extract(year from p_tarih)::int + 1)::text
--       else (extract(year from p_tarih)::int - 1)::text || '-' || extract(year from p_tarih)::text
--     end;
--   $$;
--   revoke execute on function public.egitim_yili(date) from public;
--   revoke execute on function public.egitim_yili(date) from anon;
--   revoke execute on function public.egitim_yili(date) from authenticated;
--   grant  execute on function public.egitim_yili(date) to authenticated, service_role;

create or replace function public.egitim_yili(p_tarih date)
returns text
language sql
immutable
as $$
  select case
    when extract(month from p_tarih) >= 8
      then extract(year from p_tarih)::text || '-' || (extract(year from p_tarih)::int + 1)::text
    else (extract(year from p_tarih)::int - 1)::text || '-' || extract(year from p_tarih)::text
  end;
$$;

revoke all on function public.egitim_yili(date) from public, anon, authenticated;
grant execute on function public.egitim_yili(date) to authenticated, service_role;
