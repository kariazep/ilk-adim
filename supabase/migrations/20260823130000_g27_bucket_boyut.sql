-- G27 DÜŞÜK turu — Faz 2: dört depolama kovasına (storage bucket)
-- `file_size_limit` (depolama-katmanı sert boyut sınırı). Kaynak:
-- docs/audit/09-guvenlik-denetimi.md §1 bulgu #11, DÜŞÜK.
--
-- KÖK NEDEN: boyut kontrolü yalnız uygulama katmanında (istemci +
-- Edge Function) yapılıyordu, YÜKLEME SONRASI çalışıyordu — depolama
-- katmanında ön-engelleme yoktu. `class-media` ve `bulletin-photos`
-- kovaları zaten `file_size_limit = 10485760` taşıyor (G23 düzeltme turu 1);
-- kalan dört kova (`org-logos`, `child-photos`, `report-photos`,
-- `documents`) hiç sınırsızdı.
--
-- BU MİGRATION UYGULAMA KATMANININ ÜZERİNE YENİ BİR KURAL KOYMAZ — yalnız
-- uygulamanın ZATEN dayattığı üst sınırları depolama katmanına da YAZAR
-- (depolama ⊆ uygulama; MIME beyaz listesi turunun — 20260823110000_g27_
-- bucket_mime.sql — BİREBİR aynı ilkesi). Kovanın limiti = o kovaya yazan
-- TÜM yolların izin verdiği türlerin arasındaki EN BÜYÜK değerdir (birleşim
-- mantığı — dar yazmak işlev kırar).
--
-- ENVANTERİN TÜRETİLDİĞİ KAYNAKLAR (G27 Faz 2 envanteri, 2026-08-18):
--   org-logos      — TEK yazan yol: apps/web/src/features/settings/api.ts:89
--                     LOGO_MAX_BYTES = 2 MB.
--   child-photos   — TEK yazan yol: apps/web/src/features/children/api.ts:622
--                     CHILD_PHOTO_MAX_BYTES = 2 MB.
--   report-photos  — TEK yazan yol: apps/web/src/features/reports/api.ts:284
--                     REPORT_PHOTO_MAX_BYTES = 2 MB.
--   documents      — YEDİ yazan yolun BİRLEŞİMİ (tek yolun limiti YETMEZ):
--                       1) manage-child-documents/index.ts:87
--                          MAX_UPLOAD_BYTES = 10 MB
--                       2) manage-guardian-documents/index.ts:95
--                          MAX_UPLOAD_BYTES = 10 MB
--                       3) manage-driver-documents/index.ts:83-84
--                          MAX_DOC_BYTES = 10 MB (belge) /
--                          MAX_PHOTO_BYTES = 2 MB (foto) — İKİSİ DE AYNI
--                          kovaya (`documents`) yazıyor
--                       4) apps/web/src/features/children/api.ts:829
--                          GUARDIAN_DOCUMENT_MAX_BYTES = 10 MB (istemci
--                          aynası, EF #2'yi çağırır)
--                       5) apps/web/src/features/absence/api.ts:200
--                          ABSENCE_DOCUMENT_MAX_BYTES = 10 MB (istemci
--                          aynası, EF #1'i çağırır)
--                       6) apps/web/src/features/documents/api.ts:270
--                          DOCUMENT_MAX_BYTES = 10 MB (istemci aynası,
--                          EF #1'i çağırır)
--                       7) lottery-report/index.ts + manage-attendance-
--                          alerts/index.ts — sunucu üretimli PDF yazıcıları
--                          (kura tutanağı / devamsızlık mektubu), istemci
--                          beyanına dayanmadıkları için AYRI bir üst sınır
--                          taşımazlar; mevcut yedi değerin dışına ÇIKMAZLAR
--                     EN BÜYÜK = 10 MB (10485760 bayt).
--
-- `class-media` (10485760, 20260805120000_medya_sema.sql) ve
-- `bulletin-photos` (10485760, 20260815120000_g23_bulten_sema.sql:417) BU
-- MİGRASYONDA DEĞİŞTİRİLMEZ — zaten uygulama üst sınırlarıyla (10 MB)
-- örtüşüyorlar.
--
-- İDEMPOTENT: `update` kova mevcut değilse 0 satır etkiler, hata FIRLATMAZ.
--
-- GERİ ALMA (bu turun etkisini geri alır — depolama katmanı sert sınırını
-- KALDIRIR, yalnız bilinçli bir geri alma senaryosunda çalıştırın; yalnız
-- BU migration'ın değiştirdiği dört kova için — class-media/bulletin-photos
-- bu migration'a AİT DEĞİL):
--   update storage.buckets set file_size_limit = null where id = 'org-logos';
--   update storage.buckets set file_size_limit = null where id = 'child-photos';
--   update storage.buckets set file_size_limit = null where id = 'report-photos';
--   update storage.buckets set file_size_limit = null where id = 'documents';

update storage.buckets set file_size_limit = 2097152
  where id = 'org-logos';

update storage.buckets set file_size_limit = 2097152
  where id = 'child-photos';

update storage.buckets set file_size_limit = 2097152
  where id = 'report-photos';

update storage.buckets set file_size_limit = 10485760
  where id = 'documents';
