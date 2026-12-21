-- G09 KRİTİK düzeltmesi — finalize_media_row/delete_media_row'dan anon
-- execute yetkisinin kaldırılması. Sınıf: "eksik grant düzeltmesi" migration'ı
-- (20260806100000_evrak_grant_duzeltme.sql emsali).
--
-- SORUN: bu iki fonksiyon security definer'dır ve KENDİ İÇİNDE rol/abonelik
-- kapısı taşımaz (20260807140000_media_db_cifti.sql başlık notu — kapı
-- sorumluluğu bilinçli olarak EF'te bırakılmıştı, bu iki RPC yalnız EF'in
-- ZATEN yetkilendirdiği yazmayı atomikleştirir). Prod'da `anon`'a EXECUTE açık
-- olduğu için kimliksiz bir istemci EF'i hiç çağırmadan bu iki fonksiyonu
-- doğrudan çağırıp medya satırı oluşturabiliyor/silebiliyordu.
--
-- KÖK NEDEN: hosted Supabase'de default privileges, yeni bir fonksiyon
-- oluşturulurken `anon`'a DOĞRUDAN bir `execute` grant'ı basar. `create or
-- replace function` mevcut ACL'i KORUR — sonraki tanımlar (bu ikisi dahil,
-- `media_db_cifti.sql`'daki `create or replace`) bu grant'ı SİLMEZ.
-- `20260807140000_media_db_cifti.sql:91-93` ve `:126-128`'deki
-- `revoke ... from public` + `revoke ... from authenticated` satırları
-- `anon`'un DOĞRUDAN grant'ına dokunmaz — `PUBLIC` sözde-rolü ile `anon`
-- AYRI birer grantee'dir, biri revoke edilince diğeri silinmez.
--
-- Yerel imajda bu default-priv mekanizması YOK — bu yüzden açık yerel şemada
-- sorun GÖSTERİLEMEZ (aşağıdaki `revoke`'lar yerelde zaten no-op'tur). Tek
-- kanıt canlı `pg_proc.proacl` katalog sorgusudur (2026-08-12'de doğrulandı).
-- Prod durumu hakkında yerel dosya okumasıyla hüküm verilmez (G09/G20 dersi).
--
-- İDEMPOTENT: grant zaten yoksa `revoke` no-op'tur — bu migration yerel/dev/
-- prod her ortamda güvenle koşar, hiçbir ortamda hata FIRLATMAZ.
--
-- Fonksiyon gövdelerine DOKUNULMADI — `create or replace` YOK, yalnız revoke.
--
-- GERİ ALMA (UYARI: bu komutlar GÜVENLİK AÇIĞINI YENİDEN AÇAR — yalnız
-- bilinçli bir geri alma senaryosunda çalıştırın):
--   grant execute on function public.finalize_media_row(
--     uuid, uuid, uuid, text, text, uuid, text, text, boolean, boolean) to anon;
--   grant execute on function public.delete_media_row(uuid, uuid, uuid) to anon;
--
-- G27 NOTU: bu dosya `fix/g09-medya-anon@676052e` hotfix'inin g27 zinciri
-- ikizidir; idempotent olduğundan hotfix prod'a ayrıca uygulanmış olsa bile
-- güvenle koşar.

revoke execute on function public.finalize_media_row(
  uuid, uuid, uuid, text, text, uuid, text, text, boolean, boolean
) from anon;

revoke execute on function public.delete_media_row(uuid, uuid, uuid) from anon;

-- ════════════════════════════════════════════════════════════════════
-- G27 KULLANICI KARARI K2 — aynı migration'a eklendi (docs/plans/27-guvenlik-
-- kritik.md, 2026-08-18). Kaynak rapor: docs/audit/09-guvenlik-denetimi.md
-- §1 bulgu #5, ORTA. Kök neden #1 ile AYNIDIR: `revoke ... from public`
-- `anon`'un doğrudan grant'ına dokunmaz — `PUBLIC` sözde-rolü ile `anon` ayrı
-- grantee'dir.
--
-- KAYNAK KONUM: 20260801110000_payments_overdue.sql:65-66 — yalnız
-- `from public` revoke edilmiş, `anon`/`authenticated`'a doğrudan grant hiç
-- revoke edilmemiş, ikisi de açık kalmış.
--
-- ETKİLENMEYEN ÇAĞIRANLAR: depoda `invoice_status_recompute`'u çağıran TEK
-- yer `record_payment`'ın gövdesidir (son tanım: 20260812120000_g20_lokasyon_
-- rpc_damga.sql:1271) ve o da `security definer`'dır — fonksiyon sahibi kendi
-- fonksiyonunu her zaman çağırabildiğinden bu revoke ödeme kaydı yolunu
-- ETKİLEMEZ. (Rapor #5 `cancel_invoice`'ı da çağıran olarak anar; depoda
-- `cancel_invoice` bu fonksiyonu ÇAĞIRMIYOR — doğrulandı, G27 Faz 2 incelemesi.)
--
-- GERİ ALMA (bu ifadenin birebir tersi — prod'un önceki ACL durumu hakkında
-- bir iddia DEĞİLDİR, yalnız bu dosyanın etkisini geri alır; UYARI: bu komut
-- GÜVENLİK AÇIĞINI YENİDEN AÇAR — yalnız bilinçli bir geri alma senaryosunda
-- çalıştırın):
--   grant execute on function public.invoice_status_recompute(uuid) to anon, authenticated;

revoke execute on function public.invoice_status_recompute(uuid) from anon, authenticated;
