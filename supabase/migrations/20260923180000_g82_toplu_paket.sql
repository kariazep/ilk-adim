-- G82-A — C10 Operatör Sınırları: T2 toplu paket değiştirme
-- (admin_bulk_change_plan). Kaynak: docs/superpowers/plans/2026-09-22-g82-
-- operator-sinirlari.md §0 K2, "Dalga A — Sonnet-A" Adım 2. Kalıp:
-- admin_bulk_extend_subscription (20260920100000_g70_platform_sertlestirme_
-- crud.sql:809-865) — kapılar + tavan 50 + dedup + hepsi-ya-hiç; okul başına
-- admin_change_plan (20260901130000_g43_aal2_kapisi.sql:86-144) çağrılır —
-- kendi is_platform_admin/aal2/gecersiz_girdi kapıları VE kendi denetim
-- satırı ('subscription.plan_changed') ZATEN var, burada TEKRAR EDİLMEZ.
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK
-- ════════════════════════════════════════════════════════════════════
--   drop function if exists public.admin_bulk_change_plan(uuid[], text, timestamptz, text);

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_bulk_change_plan(p_ids uuid[], p_plan_code text, p_period_end
--    timestamptz, p_note text) — YENİ. Kapı sırası: yetkisiz → mfa_gerekli →
--    gecersiz_girdi (boş/null dizi) → gecersiz_girdi (boş plan kodu) →
--    gecersiz_girdi (p_period_end null/geçmiş) → gecersiz_girdi (hedef plan
--    pasif) → limit_asildi (>50) → döngüde admin_change_plan, satır hatası
--    '%:%' (sqlerrm, id) ile yeniden fırlatılır — TEK işlem, hepsi-ya-hiç
--    (PostgREST her RPC çağrısını tek transaction'da yürütür).
-- ════════════════════════════════════════════════════════════════════

create function public.admin_bulk_change_plan(
  p_ids uuid[],
  p_plan_code text,
  p_period_end timestamptz,
  p_note text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sayi int := 0;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- G43 K2 (STRICT aal2 — ef_rol_baglami'deki kapının [20260828190000:170-173]
  -- 'faktörsüz muaf' dalı BİLEREK YOK: amaç platform hesabında kurulumu zorlamak):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  if p_plan_code is null or btrim(p_plan_code) = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if p_period_end is null or p_period_end <= now() then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from plans pl where pl.code = p_plan_code and pl.is_active) then
    raise exception 'gecersiz_girdi';
  end if;

  if array_length(p_ids, 1) > 50 then
    raise exception 'limit_asildi';
  end if;

  for v_id in select distinct unnest(p_ids) loop
    begin
      perform public.admin_change_plan(v_id, p_plan_code, p_period_end, p_note);
      v_sayi := v_sayi + 1;
    exception when others then
      raise exception '%:%', sqlerrm, v_id;
    end;
  end loop;

  return v_sayi;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. ACL — G40 üçlü revoke + authenticated'e grant.
-- ════════════════════════════════════════════════════════════════════

revoke all on function public.admin_bulk_change_plan(uuid[], text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.admin_bulk_change_plan(uuid[], text, timestamptz, text) to authenticated;
