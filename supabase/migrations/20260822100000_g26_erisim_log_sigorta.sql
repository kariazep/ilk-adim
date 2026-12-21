-- G26 Bölüm 7 Görev 1 — `audit_log` değiştirilemezlik sigortası (D1). Kaynak:
-- docs/plans/26-kvkk-erisim-logu.md "Görev 1" (satır 54-65) + karar D1
-- (satır 122), G26 Bölüm 7 Görev 1 görev kartı (Opus). İskelet:
-- 20260818130000_g26_maskeleme_log.sql:104-107 (grant dörtlüsü — `PUBLIC`
-- ile `anon` AYRI grantee, biri revoke edilince diğeri silinmez),
-- 20260817110000_g25_mfa_aal_politika.sql:56-67 (trigger fonksiyonu kalıbı
-- — sade plpgsql, sabit-anahtar hata mesajı).
--
-- İş listesi:
--   1. `audit_log`'dan insert/update/delete revoke — `public`/`anon`/
--      `authenticated` AYRI satırlarda (grant-dörtlüsü dersi). SELECT
--      KALIR (`audit_log_select` policy'si owner/admin'i süzmeye devam
--      eder); `service_role`'a DOKUNULMAZ — bugüne kadarki tüm meşru
--      yazıcılar SECURITY DEFINER RPC'ler (fonksiyon sahibinin yetkisiyle
--      yazarlar, bu revoke onları ETKİLEMEZ) veya `service_role`'ün
--      kendisidir; davranış değişmez, savunma derinliği eklenir. Bugüne
--      kadarki tek koruma "policy yokluğu"ydu (`audit_log`'da hiçbir
--      insert/update/delete policy'si YOKTU — RLS altında policy yokluğu
--      erişimi reddeder ama grant tablosu yine de açık kalıyordu). TRUNCATE
--      zaten G26 Bölüm 1'de (20260818110000_g26_truncate_revoke.sql) global
--      revoke edildi, burada tekrarlanmaz.
--   2. `audit_log_degistirilemez()` BEFORE UPDATE trigger'ı — `service_role`
--      DAHİL hiçbir yol satır değiştiremez (trigger, ACL'in ÜSTÜNDE çalışır
--      — RLS bypass eden roller bile tetikleyiciden kaçamaz). Fonksiyon
--      `security definer` DEĞİL (trigger fonksiyonu doğrudan çağrılmaz,
--      yetkiye ihtiyacı yok); yine de üçlü `revoke execute` yazılır
--      (temizlik/tutarlılık, doğrudan çağrı yolu da kapalı olsun diye).
--   3. DELETE trigger'ı BİLEREK KONMAZ — imha (G4'ün `purge_audit_log`'u)
--      MEŞRU SİLMEDİR, değiştirme değildir (D1/D6 ayrımı). Bu satır karar
--      kaydıdır — gelecekte biri "tutarlılık için" DELETE trigger'ı eklemeye
--      kalkışmasın diye buraya yazılır.
--
-- GERİ ALMA (ters sırada):
--   drop trigger if exists audit_log_degistirilemez on public.audit_log;
--   drop function if exists public.audit_log_degistirilemez();
--   grant insert, update, delete on public.audit_log to anon, authenticated;
--
-- NE YAPMADI: `audit_log_select` policy'sini daraltmadı/değiştirmedi;
-- `mfa_aal2_kapisi`'na dokunmadı; mevcut hiçbir RPC'yi değiştirmedi;
-- `service_role`'ün insert/update/delete yetkisine dokunmadı; DELETE
-- trigger'ı EKLEMEDİ (yukarıda gerekçelendirildi); hukuki metin/saklama
-- süresi yazmadı; `apps/web`'e dokunmadı.

-- ════════════════════════════════════════════════════════════════════
-- 1. Grant sertleştirmesi — üç ayrı revoke satırı (PUBLIC ile anon AYRI
--    grantee'dir, biri revoke edilince diğeri silinmez).
-- ════════════════════════════════════════════════════════════════════

revoke insert, update, delete on table public.audit_log from public;
revoke insert, update, delete on table public.audit_log from anon;
revoke insert, update, delete on table public.audit_log from authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. BEFORE UPDATE trigger'ı — service_role DAHİL hiçbir yol satır
--    değiştiremez. Hata mesajı sabit anahtar (serbest metin DEĞİL) —
--    repo'nun `yetkisiz`/`gecersiz_girdi` sabit-anahtar disiplini.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.audit_log_degistirilemez()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log_degistirilemez';
end;
$$;

-- Trigger fonksiyonları doğrudan çağrılmaz (grant bloğu YAZILMAZ), yine de
-- üç ayrı satırda EXECUTE revoke edilir.
revoke execute on function public.audit_log_degistirilemez() from public;
revoke execute on function public.audit_log_degistirilemez() from anon;
revoke execute on function public.audit_log_degistirilemez() from authenticated;

create trigger audit_log_degistirilemez
  before update on public.audit_log
  for each row execute function public.audit_log_degistirilemez();

-- 3. DELETE trigger'ı BİLEREK KONMAZ — imha (purge) meşru silmedir,
--    değiştirme değildir (D1/D6 ayrımı, başlıkta gerekçelendirildi).
