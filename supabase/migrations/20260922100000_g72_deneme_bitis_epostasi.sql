-- G72 Dalga A — Deneme-Bitiş E-postası, SQL katmanı: `trial_notifications`
-- kuyruk tablosu + 4 RPC (tarama · toplu çekme · sonuçlandırma · platform
-- özeti) + günlük pg_cron taraması. Kaynak: docs/superpowers/specs/
-- 2026-09-20-g72-deneme-bitis-epostasi-design.md §2, docs/superpowers/plans/
-- 2026-09-20-g72-deneme-bitis-epostasi.md ("Küresel kısıtlar" + "Dalga A").
--
-- GRANT DURUŞU (G40, CLAUDE.md): `trial_notifications` tablosuna HİÇBİR
-- grant YAZILMAZ (policy da YOK) — tablo postgres sahipliğinde "kimse
-- erişemez" doğar, tüm erişim DEFINER RPC'ler üzerinden. `scan_trial_
-- notifications`/`claim_trial_notifications`/`finalize_trial_notification`
-- YALNIZ `service_role`'e (cron + Edge Function `trial-emails/index.ts`,
-- Dalga B); `admin_trial_notification_summary` YALNIZ `authenticated`'e
-- (gövdede `is_platform_admin` kapısı, emsal 20260913100000_g60_platform_
-- ap5.sql:72-74 — `admin_start_support_session` AYNEN). Her dördü G40
-- üçlü revoke ile açılır (public/anon/authenticated'e kapalı — bkz.
-- aşağıdaki dört fonksiyon bloğu).
--
-- pg_net YOKTUR / KÖPRÜ KURULMAZ: emsal 20260816110000_g24_uyari_tarama.sql
-- :61-66 AYNEN — bu migration'da DB'den Edge Function'a HTTP köprüsü YOK;
-- `scan_trial_notifications` YALNIZ `durum='bekliyor'` kaydı açar, gönderimi
-- Dalga B'nin `trial-emails` Edge Function'ı (cron-secret/platform-admin
-- ile tetiklenir) `claim_trial_notifications` + `finalize_trial_notification`
-- ile yapar.
--
-- CRON $$-TIRNAKLAMA TUZAĞI: `cron.schedule`'ın komut argümanı `$$...$$` ile
-- dolar-tırnaklanır; bunu bir `do $$ ... $$` bloğunun İÇİNE koymak dış bloğu
-- erken kapatırdı. Emsal 20260816110000_g24_uyari_tarama.sql:266-275 AYNEN:
-- idempotent unschedule/schedule bloğu ile `cron.schedule` çağrısı ayrı,
-- ÜST DÜZEY iki statement'tır — iç içe `$$` YOK.
--
-- GERİ ALMA (ters sırada):
--   select cron.unschedule('scan-trial-notifications');
--   drop function if exists public.admin_trial_notification_summary();
--   drop function if exists public.finalize_trial_notification(uuid, text, text, text);
--   drop function if exists public.claim_trial_notifications(int);
--   drop function if exists public.scan_trial_notifications(date);
--   drop table if exists public.trial_notifications;

-- ════════════════════════════════════════════════════════════════════
-- 1. trial_notifications — kuyruk tablosu. RLS AÇIK, policy YOK, grant YOK.
-- ════════════════════════════════════════════════════════════════════
create table public.trial_notifications (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  asama text not null check (asama in ('7g','1g')),
  period_end timestamptz not null,
  durum text not null default 'bekliyor' check (durum in ('bekliyor','gonderildi','hata')),
  deneme_sayisi int not null default 0 check (deneme_sayisi >= 0),
  claimed_at timestamptz,
  sent_at timestamptz,
  saglayici_id text,
  hata_mesaji text,
  created_at timestamptz not null default now(),
  -- Aynı okul + aynı aşama + aynı dönem sonu için tarama idempotent olsun
  -- diye tekil (organization_id, asama, period_end) — `scan_trial_
  -- notifications`'ın `on conflict on constraint` hedefi.
  constraint trial_notifications_dongu_key unique (organization_id, asama, period_end)
);
create index on trial_notifications (durum, created_at);
alter table trial_notifications enable row level security;

-- ⚠ G25 ZORUNLULUĞU (20260817110000:26-31) — bekçi 66_mfa_aal_politika.sql
-- kör-tarama ile HER RLS-açık tabloda bu RESTRICTIVE policy'yi zorlar.
-- `authenticated`'in bu tabloda zaten HİÇBİR permissive policy'si/grant'i
-- YOK — bu satır ek erişim AÇMAZ, yalnız proje-geneli savunma katmanını
-- tamamlar (aynı desen: purge_queue/prereg_submissions gibi tamamen kapalı
-- tablolar da bu policy'yi taşır).
create policy mfa_aal2_kapisi on public.trial_notifications
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar — DO döngüsü yalnız 20260828200000'den ÖNCEki tabloları kapsadı;
-- SONRAKİ her yeni tablo bu trigger'ı KENDİ migration'ında bağlar, emsal
-- 20260917140000_g67_organization_settings.sql:69-73 AYNEN). Kara liste
-- (destek_yazma_bekci() gövdesi) DEĞİŞTİRİLMEZ — bu tabloya yalnız
-- service_role (auth.uid() null) yazar, bekçi zaten ilk satırda döner.
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.trial_notifications
  for each statement execute function public.destek_yazma_bekci();

-- ════════════════════════════════════════════════════════════════════
-- 2. scan_trial_notifications(p_bugun date default null) returns integer —
--    günlük tarama. `p_bugun` YALNIZ test edilebilirlik içindir; cron
--    parametresiz çağırır (İstanbul-bugünü kullanılır). GÖNDERİM YAPMAZ.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.scan_trial_notifications(p_bugun date default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bugun date := coalesce(p_bugun, (timezone('Europe/Istanbul', now()))::date);
  v_sayi  integer;
begin
  insert into trial_notifications (organization_id, asama, period_end)
  select
    s.organization_id,
    case when (timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun = 7 then '7g' else '1g' end,
    s.current_period_end
  from subscriptions s
  join organizations o on o.id = s.organization_id and o.status = 'active'
  where s.status = 'trialing'
    and s.plan_code = 'trial'
    and (timezone('Europe/Istanbul', s.current_period_end))::date - v_bugun in (7, 1)
  on conflict on constraint trial_notifications_dongu_key do nothing;

  get diagnostics v_sayi = row_count;
  return v_sayi;
end;
$$;

revoke all on function public.scan_trial_notifications(date) from public, anon, authenticated;
grant execute on function public.scan_trial_notifications(date) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. claim_trial_notifications(p_limit int default 50) — bir partiyi
--    kilitleyip claimed_at damgasıyla döner. `for update skip locked`:
--    eşzamanlı iki çağrı aynı satırı asla ikisi de işlemez (emsal
--    claim_purge_queue, 20260909160000_g57_purge_queue_rpc.sql:63-82).
--    Gövdeye auth.role()/auth.uid() kapısı EKLENMEZ — yalnız-service_role
--    EXECUTE duruşu emsalin AYNISI (aynı dosya:84-85).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.claim_trial_notifications(p_limit int default 50)
returns table (
  id uuid,
  organization_id uuid,
  okul_adi text,
  asama text,
  period_end timestamptz,
  alici_epostalar text[]
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'gecersiz_girdi';
  end if;

  return query
    update trial_notifications t
       set claimed_at = now()
     where t.id in (
       select c.id
       from trial_notifications c
       where c.durum in ('bekliyor','hata')
         and c.deneme_sayisi < 3
         and (c.claimed_at is null or c.claimed_at < now() - interval '10 minutes')
       order by c.created_at
       for update skip locked
       limit p_limit
     )
    returning
      t.id, t.organization_id,
      (select o.name from organizations o where o.id = t.organization_id) as okul_adi,
      t.asama, t.period_end,
      array(
        select u.email::text                    -- auth.users.email varchar → text ZORUNLU
        from organization_members m
        join auth.users u on u.id = m.user_id
        where m.organization_id = t.organization_id
          and m.role = 'owner' and m.status = 'active'
        order by u.email
      ) as alici_epostalar;
end;
$$;

revoke all on function public.claim_trial_notifications(int) from public, anon, authenticated;
grant execute on function public.claim_trial_notifications(int) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 4. finalize_trial_notification(p_id, p_durum, p_saglayici_id, p_hata) —
--    Edge Function'ın gönderim sonucunu yazar. `p_hata = 'alici_yok'`
--    (okulun aktif owner alıcısı yok) TEK hamlede deneme_sayisi=3 yapar
--    (yeniden denemenin anlamı yok); diğer hatalarda +1.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.finalize_trial_notification(
  p_id uuid,
  p_durum text,
  p_saglayici_id text default null,
  p_hata text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sayi int;
begin
  if p_durum is null or p_durum not in ('gonderildi','hata') then
    raise exception 'gecersiz_girdi';
  end if;

  if p_durum = 'gonderildi' then
    update trial_notifications
       set durum = 'gonderildi',
           sent_at = now(),
           saglayici_id = p_saglayici_id,
           hata_mesaji = null,
           claimed_at = null
     where id = p_id;
  else
    update trial_notifications
       set durum = 'hata',
           deneme_sayisi = case when p_hata = 'alici_yok' then 3 else deneme_sayisi + 1 end,
           hata_mesaji = left(p_hata, 200),
           claimed_at = null
     where id = p_id;
  end if;

  get diagnostics v_sayi = row_count;
  if v_sayi = 0 then
    raise exception 'bulunamadi';
  end if;
end;
$$;

revoke all on function public.finalize_trial_notification(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.finalize_trial_notification(uuid, text, text, text) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_trial_notification_summary() returns jsonb — platform paneli
--    /admin/system kartı için özet (Dalga B). Kapı: `is_platform_admin`
--    (emsal 20260913100000_g60_platform_ap5.sql:72-74 AYNEN, aal2 GEREKMEZ
--    — salt-okuma, PII yok).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.admin_trial_notification_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  select jsonb_build_object(
           'bekleyen', count(*) filter (where durum = 'bekliyor'),
           'hatali', count(*) filter (where durum = 'hata' and deneme_sayisi >= 3),
           'yeniden_denenecek', count(*) filter (where durum = 'hata' and deneme_sayisi < 3),
           'son_gonderim', max(sent_at)
         )
    into v_sonuc
    from trial_notifications;

  return v_sonuc;
end;
$$;

revoke all on function public.admin_trial_notification_summary() from public, anon, authenticated;
grant execute on function public.admin_trial_notification_summary() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 6. pg_cron — günlük UTC 05:00 (İstanbul 08:00). İdempotent zamanlama:
--    önce jobname varsa unschedule (20260816110000_g24_uyari_tarama.sql
--    :265-275 AYNEN). Cron komutu parametresiz çağırır (default null →
--    İstanbul-bugün).
-- ════════════════════════════════════════════════════════════════════
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'scan-trial-notifications') then
    perform cron.unschedule('scan-trial-notifications');
  end if;
end;
$$;

select cron.schedule('scan-trial-notifications', '0 5 * * *', $$select public.scan_trial_notifications()$$);
