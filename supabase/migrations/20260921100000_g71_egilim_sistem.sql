-- G71 Dalga A — Eğilimler + Sistem Durumu ekranları (Paket 3), SQL katmanı.
-- Kaynak: docs/superpowers/plans/2026-09-20-g71-egilim-sistem-ekranlari.md
-- ("Küresel kısıtlar" + "Dalga A"), docs/superpowers/specs/2026-09-20-g71-
-- egilim-sistem-ekranlari-design.md §2 (K0-K6). K0 (mimari): iki yeni
-- ekranın verisi doğrudan DEFINER RPC ile (G70 K0 emsali — admin_dashboard_
-- stats), `platform-admin` Edge Function'a DOKUNULMAZ. Kapı yalnız
-- `is_platform_admin` (salt okuma, PII yok — aal2 GEREKMEZ, admin_dashboard_
-- stats kalıbı). Yeni tablo/policy/audit anahtarı YOK.
--
-- admin_trend_series(p_ay): aylık üç seri (yeni okul · kohort dönüşümü ·
-- ay sonu aktif ücretli), İstanbul duvar saatiyle, artan tarih sıralı jsonb
-- dizisi. Seri 3 YAKLAŞIKTIR (abonelik geçmişi tablosu yok — K2).
-- admin_system_overview(): pg_cron son koşuları + hacim (okul/kullanıcı/
-- çocuk/depolama) + oran-sınırı yoğunluğu (aile başına son 24 s / 48 s).
--
-- ════════════════════════════════════════════════════════════════════
-- ROLLBACK (ters sırada)
-- ════════════════════════════════════════════════════════════════════
--   drop function if exists public.admin_system_overview();
--   drop function if exists public.admin_trend_series(int);
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_trend_series — aylık üç seri.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_trend_series(p_ay int default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_simdi  timestamptz := now();
  v_ay_bas timestamp;          -- İstanbul duvar saati, ay başı
  v_sonuc  jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;
  if p_ay is null or p_ay not in (6, 12) then
    raise exception 'gecersiz_girdi';
  end if;

  v_ay_bas := date_trunc('month', timezone('Europe/Istanbul', v_simdi)) - make_interval(months => p_ay - 1);

  select coalesce(jsonb_agg(jsonb_build_object(
           'ay', to_char(a.ay, 'YYYY-MM'),
           'yeni_okul', (select count(*) from organizations o
                          where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay),
           'kohort_ucretli', (select count(*) from organizations o
                          where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay
                            and exists (select 1 from subscriptions s
                                        where s.organization_id = o.id and s.plan_code <> 'trial')),
           'aktif_ucretli', (select count(distinct s.organization_id) from subscriptions s
                          where s.plan_code <> 'trial'
                            and s.created_at < a.ay_sonu
                            and s.current_period_end >= a.ay_sonu
                            and (s.status <> 'cancelled' or s.updated_at >= a.ay_sonu))
         ) order by a.ay), '[]'::jsonb)
    into v_sonuc
    from (select g.ay,
                 least(timezone('Europe/Istanbul', g.ay + interval '1 month'), v_simdi) as ay_sonu
            from generate_series(v_ay_bas, v_ay_bas + make_interval(months => p_ay - 1), interval '1 month') as g(ay)) a;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_system_overview — cron + hacim + oran-sınırı yoğunluğu.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_system_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_cron  jsonb;
  v_hacim jsonb;
  v_oran  jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- cron: son koşu cron.job_run_details'ten (DEFINER sahibi postgres ile
  -- okunur — yerel db reset + pgTAP ilk kanıt, teknik-mimari §7.2q).
  select coalesce(jsonb_agg(jsonb_build_object(
           'jobname', j.jobname, 'schedule', j.schedule, 'active', j.active,
           'son_kosu', case when r.runid is null then null else jsonb_build_object(
             'start_time', r.start_time, 'end_time', r.end_time, 'status', r.status,
             'return_message', left(r.return_message, 200)) end) order by j.jobname), '[]'::jsonb)
    into v_cron
    from cron.job j
    left join lateral (select d.runid, d.start_time, d.end_time, d.status, d.return_message
                         from cron.job_run_details d where d.jobid = j.jobid
                        order by d.start_time desc nulls last limit 1) r on true;

  -- hacim: okul/kullanıcı/çocuk (silinmemiş) + depolama bucket kırılımı.
  select jsonb_build_object(
           'okul', (select count(*) from organizations),
           'kullanici', (select count(*) from profiles),
           'cocuk', (select count(*) from children c where c.deleted_at is null),
           'toplam_bayt', coalesce((select sum(coalesce((o.metadata->>'size')::bigint, 0)) from storage.objects o), 0),
           'depolama', coalesce((select jsonb_agg(jsonb_build_object('bucket', b.bucket_id, 'adet', b.adet, 'bayt', b.bayt) order by b.bucket_id)
                                   from (select o.bucket_id, count(*) as adet, sum(coalesce((o.metadata->>'size')::bigint, 0)) as bayt
                                           from storage.objects o group by o.bucket_id) b), '[]'::jsonb))
    into v_hacim;

  -- oran: aile başına son 24 s / son 48 s sayılan istek (saklama zaten
  -- 48 s — cleanup_rate_limits, 20260803100000_saglamlastirma.sql:175).
  select coalesce(jsonb_agg(jsonb_build_object('aile', x.aile, 'istek_24s', x.istek_24s, 'istek_48s', x.istek_48s)
                            order by x.istek_48s desc, x.aile), '[]'::jsonb)
    into v_oran
    from (select split_part(r.key, ':', 1) as aile,
                 coalesce(sum(r.count) filter (where r.window_start >= now() - interval '24 hours'), 0) as istek_24s,
                 coalesce(sum(r.count), 0) as istek_48s
            from rate_limits r
           where r.window_start >= now() - interval '48 hours'
           group by 1 order by 3 desc, 1 limit 20) x;

  return jsonb_build_object('cron', v_cron, 'hacim', v_hacim, 'oran', v_oran);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. ACL — G40 üçlü revoke + authenticated'e açık EXECUTE. service_role'e
--    grant YAZILMAZ (RPC'ler yalnız kullanıcı bağlamında çağrılır).
-- ════════════════════════════════════════════════════════════════════
revoke all on function public.admin_trend_series(int) from public, anon, authenticated;
revoke all on function public.admin_system_overview() from public, anon, authenticated;

grant execute on function public.admin_trend_series(int) to authenticated;
grant execute on function public.admin_system_overview() to authenticated;
