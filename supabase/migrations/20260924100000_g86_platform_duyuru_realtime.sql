-- Rollback: drop trigger if exists platform_duyuru_yayin on public.platform_announcements; drop function if exists public.platform_duyuru_degisti(); drop policy if exists platform_duyuru_dinle on realtime.messages;

-- G86 Dalga B (T2) — platform duyuru şeridi Realtime **broadcast** yayını.
-- Plan: docs/superpowers/plans/2026-09-22-g86-kucuk-supurme.md §0 K4/K5 +
-- "Dalga B → Sonnet-A". `platform_announcements` RLS açık ve HİÇBİR role
-- SELECT grant'i YOK (G40 duruşu; okuma yalnız DEFINER RPC
-- `get_active_platform_announcements` — 20260914100000_g60b_platform_duyuru.sql).
-- Bu yüzden Postgres `postgres_changes` (tablo publication'ı) bu tabloda
-- OLAY VEREMEZ — tabloyu `supabase_realtime` publication'ına eklemek ya da
-- authenticated'e SELECT açmak G40'ı bozardı. Onun yerine Realtime
-- **broadcast from database**: yazan taraf (DEFINER RPC → bu tetikleyici)
-- `realtime.send` ile `platform-duyuru` kanalına yalnız "değişti" sinyali
-- gönderir (duyuru İÇERİĞİ taşınmaz); istemci sinyali alınca
-- `get_active_platform_announcements`'ı yeniden çeker (invalidateQueries).
--
-- Yerel doğrulanmış gerçekler (Fable keşfi + bu görev kartının kendi
-- kanıtı): `realtime.send(payload jsonb, event text, topic text, private
-- boolean default true)` MEVCUT, hata yerine `RAISE WARNING` üretir (duyuru
-- yazımını GERİ ALMAZ); `realtime.messages` sahibi `supabase_realtime_admin`
-- AMA `postgres` bu tabloda `create policy` YAPABİLİYOR (rollback'li deneme
-- ile kanıtlandı); tablo partisyonlu (RANGE inserted_at), INSERT/SELECT
-- doğrudan ana isimle çalışıyor.

-- ════════════════════════════════════════════════════════════════════
-- 1. platform_duyuru_degisti() — yalnız-tetikleyici saf fonksiyon.
--    `search_path = ''` olduğu için gövdedeki HER ad şema-nitelikli
--    olmalı (`realtime.send`); `jsonb_build_object` pg_catalog'da olduğu
--    için search_path boş olsa da nitelemeye gerek YOK (pg_catalog HER
--    ZAMAN dolaylı aranır). `tg_op` plpgsql trigger özel değişkenidir,
--    fonksiyon çağrısı değildir — niteleme gerekmez.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.platform_duyuru_degisti()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(jsonb_build_object('op', tg_op), 'degisti', 'platform-duyuru', true);
  return null;
end;
$$;

-- G40 dar duruş: bu fonksiyon YALNIZ CREATE TRIGGER üzerinden `postgres`
-- (tablo sahibi) bağlamında çağrılır — hiçbir role (service_role DAHİL)
-- doğrudan EXECUTE hakkı gerekmez (üçlü revoke'un genişletilmiş hâli;
-- CLAUDE.md G40 maddesi "yalnız-DEFINER-içi saf yardımcı fonksiyon" istisnası).
revoke all on function public.platform_duyuru_degisti() from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. platform_duyuru_yayin — STATEMENT seviyesi tetikleyici (satır başına
--    DEĞİL — toplu yazımda bile kanala TEK "değişti" sinyali yeter, içerik
--    zaten taşınmıyor).
-- ════════════════════════════════════════════════════════════════════

drop trigger if exists platform_duyuru_yayin on public.platform_announcements;
create trigger platform_duyuru_yayin
  after insert or update or delete on public.platform_announcements
  for each statement execute function public.platform_duyuru_degisti();

-- ════════════════════════════════════════════════════════════════════
-- 3. realtime.messages — YALNIZ dinleme (select) politikası. İstemci bu
--    kanala YAZAMAZ (INSERT/UPDATE/DELETE politikası BİLEREK YOK); yazan
--    taraf her zaman `postgres` bağlamındaki tetikleyicidir.
-- ════════════════════════════════════════════════════════════════════

drop policy if exists platform_duyuru_dinle on realtime.messages;
create policy platform_duyuru_dinle on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'platform-duyuru' and extension = 'broadcast');
