-- G27 YÜKSEK turu — Faz 1: altı depolama kovasına (storage bucket) MIME beyaz
-- listesi. Kaynak: docs/audit/09-guvenlik-denetimi.md §1 bulgu #2 (YÜKSEK) +
-- #7 (ORTA, aynı iş — org-logos public varyantı). §4 madde 2: "kalıcı XSS
-- yolunu depolama katmanında kapatır; org-logos public olduğu için #7 aynı
-- işin parçası sayılmalıdır."
--
-- KÖK NEDEN (§5 son paragraf): "iş mantığı doğru, platform varsayılanı
-- denetlenmemiş." Uygulama katmanında dört ayrı kapı (beyaz liste, uzantı
-- türetme, magic-byte, HMAC upload_sig) titizlikle kurulmuş, ama depolama
-- katmanının KENDİ kapısı (`storage.buckets.allowed_mime_types`) tüm
-- kovalarda boş (`null`) bırakılmış. Content-Type denetimsiz bir yükleme
-- (tarayıcının doğrudan yorumlayıp ÇALIŞTIRACAĞI bir belge türü beyanıyla,
-- `<script>` gövdeli bir dosya), imzalı adres `download` seçeneği olmadan
-- açıldığında tarayıcıda kalıcı XSS'e yol açar.
--
-- BU MİGRATION UYGULAMA KATMANININ ÜZERİNE YENİ BİR KURAL KOYMAZ — yalnız
-- uygulamanın ZATEN kabul ettiği türleri depolama katmanına da YAZAR
-- (depolama ⊆ uygulama). Rapor org-logos için webp önerir ama G19 kararı
-- webp logo tipini KALDIRDI (settings/api.ts:84-88 yorum notu) — bu yüzden
-- org-logos listesinde webp YOK; tek doğru kaynak uygulama doğrulayıcısıdır,
-- rapor metni değil.
--
-- ENVANTERİN TÜRETİLDİĞİ KAYNAKLAR (G27 Faz 1 envanteri, 2026-08-18):
--   Üst sınır — supabase/functions/_shared/magic-bytes.ts:16-25 MAGIC_IMZALAR
--   (image/jpeg, image/png, image/webp, video/mp4, video/webm,
--   application/pdf — kovaların birleşimi bu altı türün ÖTESİNE GEÇMEZ).
--
--   org-logos      — apps/web/src/features/settings/api.ts:90 LOGO_TYPES
--                     (image/png, image/jpeg; webp G19 kararıyla YOK)
--   child-photos   — apps/web/src/features/children/api.ts:623
--                     CHILD_PHOTO_TYPES (image/png, image/jpeg, image/webp)
--   report-photos  — apps/web/src/features/reports/api.ts:285
--                     REPORT_PHOTO_TYPES (image/png, image/jpeg, image/webp)
--   class-media    — supabase/functions/manage-media/index.ts:92-97
--                     CONTENT_TYPE_MAP (image/jpeg, image/png, image/webp,
--                     video/mp4, video/webm); istemci aynası
--                     apps/web/src/features/media/api.ts:186-191
--   documents      — ALTI ayrı yazma yolunun BİRLEŞİMİ (tek yolun listesi
--                     YETMEZ):
--                       1) manage-child-documents/index.ts:114-119
--                          CONTENT_TYPE_TO_EXT (pdf, jpeg, png, webp)
--                       2) manage-guardian-documents/index.ts:107-112
--                          aynı harita (pdf, jpeg, png, webp)
--                       3) manage-driver-documents/index.ts:112-123
--                          DOC_+PHOTO_CONTENT_TYPE_TO_EXT birleşimi
--                          (pdf, jpeg, png, webp)
--                       4) absence/api.ts:196-229 — manage-child-documents'ı
--                          ÇAĞIRIR, aynı harita (mükerrer tür getirmez)
--                       5) lottery-report/index.ts:608-609 — sunucu üretimli
--                          kura tutanağı, sabit `contentType: 'application/pdf'`
--                       6) manage-attendance-alerts/index.ts:1018 — sunucu
--                          üretimli devamsızlık mektubu, aynı sabit
--                     BİRLEŞİM = application/pdf, image/jpeg, image/png,
--                     image/webp
--   bulletin-photos — apps/web/src/features/bulletins/api.ts:530
--                     BULLETIN_PHOTO_ACCEPT_TYPES (image/jpeg, image/png,
--                     image/webp); EF aynası
--                     manage-bulletin-photos/index.ts (request-upload
--                     CONTENT_TYPE_MAP)
--
-- Betik çalıştırabilen vektör-görsel biçimi ve tarayıcı-yorumlu belge
-- biçimi HİÇBİR kovaya girmez (uygulama beyaz listelerinde de yok;
-- MAGIC_IMZALAR'daki altı türün dışına hiçbir kova çıkmaz).
--
-- İDEMPOTENT: `update` kova mevcut değilse 0 satır etkiler, hata FIRLATMAZ.
-- `bulletin-photos` prod'da BUGÜN (2026-08-18) YOKTUR — bu beklenen bir
-- durumdur; zincir sırası doğrudur (kova insert'i
-- `20260815120000_g23_bulten_sema.sql:417` bu migration'dan ÖNCE gelir,
-- merge sonrası prod'a bu migration'la BİRLİKTE ulaşacaktır).
--
-- KAPSAM DIŞI (bilinçli): kova tanımlarına, RLS politikalarına,
-- `file_size_limit`'e (rapor #11, DÜŞÜK turu) DOKUNULMAZ — yalnız
-- `allowed_mime_types` yazılır. `create` ifadesi YOK.
--
-- GERİ ALMA (bu turun etkisini geri alır — MIME beyaz listesini kaldırır,
-- kalıcı XSS yolunu YENİDEN AÇAR; yalnız bilinçli bir geri alma
-- senaryosunda çalıştırın):
--   update storage.buckets set allowed_mime_types = null where id = 'org-logos';
--   update storage.buckets set allowed_mime_types = null where id = 'child-photos';
--   update storage.buckets set allowed_mime_types = null where id = 'report-photos';
--   update storage.buckets set allowed_mime_types = null where id = 'class-media';
--   update storage.buckets set allowed_mime_types = null where id = 'documents';
--   update storage.buckets set allowed_mime_types = null where id = 'bulletin-photos';

update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg']
  where id = 'org-logos';

update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
  where id = 'child-photos';

update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
  where id = 'report-photos';

update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
  where id = 'class-media';

update storage.buckets set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  where id = 'documents';

update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'bulletin-photos';
