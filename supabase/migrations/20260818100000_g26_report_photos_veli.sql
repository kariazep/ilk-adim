-- G26 Bölüm 1 Görev 1 — report-photos SELECT policy'sine veli (guardian)
-- dalı eklendi. Bulgu: G08 KVKK denetimi #13 (docs/audit/08-kvkk-envanteri.md)
-- — eksik RLS politikası: yürürlükteki 4 report-photos storage policy'sinin
-- (select/insert/update/delete) hiçbirinde veli dalı yoktu. Sonuç: veli
-- yayınlanmış (published) karneyi görüyor ama fotoğrafın signed URL isteği
-- 403 dönüyordu; istemci 403'ü sessizce yutuyordu
-- (apps/web/src/features/reports/api.ts:320-328). Kaynak:
-- docs/plans/26-kvkk-erisim-kontrolu.md Görev 1 + karar D1.
--
-- GERİ ALMA:
--   drop policy "report_photos_select" on storage.objects;
--   -- önceki (veli dalı OLMAYAN) tanım şu dosya:satırdadır — oradan AYNEN geri yükle:
--   --   20260808150000_merkez_rpc_operasyon.sql:2640-2648
--   (insert/update/delete policy'lerine DOKUNULMADI — geri almada da dokunulmaz.)
--
-- ════════════════════════════════════════════════════════════════════
-- Karar D1 (BAĞLAYICI) — basit veli dalı + yol gizliliği. Yeni `or` dalı
-- YALNIZ (storage.foldername(name))[2]::uuid in (select public.current_
-- guardian_child_ids()) ifadesidir. `exists (select ... from daily_reports
-- where published_at is not null ...)` dalı BİLEREK AÇILMAZ. Üç gerekçe:
--
-- 1. Doktrin: bu depoda storage policy'sinden domain tablosuna exists/JOIN
--    yapan tek bir emsal yoktur — doktrin
--    20260805120000_medya_sema.sql:79-83'te yazılıdır (class-media bucket'ı
--    için: görüntüleme kararı storage seviyesinde ASLA verilmez).
-- 2. Yayın koşulu yoldan türetilemez. Yol {org}/{child}/{uuid} biçimindedir
--    — içinde rapor kimliği veya yayın durumu yok.
-- 3. Taslak riski fiilen yoktur. Taslak fotoğrafın dosya adı yalnız
--    daily_reports.photo_urls kolonundan öğrenilebilir; o kolon veliye
--    ancak published_at is not null iken görünür
--    (20260812110000_g20_lokasyon_rls.sql:419-430). Dosya adı rastgele
--    UUID'dir — tahmin edilemez.
--
-- Yeni dal org korelasyonu doğrulamıyor — bu, teacher dalıyla (bir satır
-- yukarıda) AYNI şekildir ve yeterlidir: child_id global tekildir, dosyalar
-- gerçek org yolunun altında durur, dolayısıyla uydurma
-- {başkaOrg}/{kendiÇocuğum}/… yolu hiçbir satırla eşleşmez (o yolda hiç
-- storage.objects satırı yoktur — path, gerçek yükleme yoluyla üretilir).
--
-- INSERT/UPDATE/DELETE policy'lerine DOKUNULMADI — veli yazamaz, mevcut
-- negatif testler (11_daily_reports.sql:563-568) korunur.
--
-- Policy adı report_photos_select olarak AYNEN kalır (drop+create) — ayrı
-- bir policy açılsaydı 11_daily_reports.sql:67-69'daki array[4] policy-sayısı
-- assert'i kırılırdı.
--
-- current_guardian_child_ids() zaten stable/security definer ve
-- authenticated'a çalıştırılabilir (20260805110000_veli_portali_rpc.sql:
-- 261-266) — yeni grant/revoke satırı YAZILMAZ.
--
-- Bu migration hiçbir tablo yaratmaz → G25'in mfa_aal2_kapisi RESTRICTIVE
-- politikasını ekleme yükümlülüğü doğmaz (o katman yalnız public şemasındaki
-- tablolar için; storage.objects kapsam dışı). 66_mfa_aal_politika.sql
-- bekçi assert'i etkilenmez.
-- ════════════════════════════════════════════════════════════════════

drop policy "report_photos_select" on storage.objects;
create policy "report_photos_select" on storage.objects
  for select using (
    bucket_id = 'report-photos'
    and (
      public.role_can(coalesce(public.current_role((storage.foldername(name))[1]::uuid), ''), 'org.admin')
      or (storage.foldername(name))[2]::uuid in (select public.current_teacher_child_ids())
      or (storage.foldername(name))[2]::uuid in (select public.current_guardian_child_ids())
    )
  );
