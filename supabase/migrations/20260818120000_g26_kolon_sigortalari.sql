-- G26 Bölüm 1, Görev 3 — kolon-seviyesi SELECT grant sigortaları: `guardians`
-- + `payments` (G08 #15 dar kısmı + #18). Kaynak: docs/plans/
-- 26-kvkk-erisim-kontrolu.md Görev 3 + kararlar D3, D5, D6,
-- docs/audit/08-kvkk-envanteri.md.
--
-- BULGU #15 (dar kısmı): `guardians.national_id` (TCKN — özel nitelikli
-- kişisel veri) ve `guardians.occupation` ÖLÜ kolonlardır — hiçbir form
-- yazmıyor, hiçbir ekran/RPC/Edge Function okumuyor
-- (20260727221226_domain_core.sql:69-70). Ama tablo-seviyesi
-- `grant all on all tables in schema public to anon, authenticated,
-- service_role` (20260727221226_domain_core.sql:206) yüzünden HER
-- `authenticated` istemci bunları ham PostgREST isteğiyle çekebiliyordu.
-- ⚠ `guardians.address` ÖLÜ DEĞİLDİR — G22 yazma+okuma yolu açtı
-- (20260814130000_g22_vasi_rpc.sql:340-372;
-- apps/web/src/features/children/api.ts:326,417) — izinli listede KALIR,
-- G08 raporunun bu maddesi bayattır.
--
-- BULGU #18: `payments.note` ve `payments.received_by` hiçbir istemci
-- SELECT'inde yok (apps/web/src/features/fees/api.ts:424-425 yalnız
-- id,amount,paid_at,method okur; embed'ler yalnız amount okur:
-- fees/api.ts:171-173, reminders/api.ts:63) ama tablo-seviyesi grant'la
-- (20260727224120_fees.sql:101) açıktı.
--
-- ÖN-KONTROL (bu görevin ZORUNLU ilk adımı, task-3-brief.md §1): depo
-- genelinde `guardians(*)`/`payments(*)`/`select('*')` YOK; izinli
-- listede olmayan kolon okuyan TEK satır kod YOK (grep kanıtı raporda) —
-- bu migration hiçbir ekranı kırmaz.
--
-- Mekanik (emsal 20260804150000_borc_turu.sql:560-564,
-- "subscriptions.note/seats" aynı yöntemle kapatıldı): Postgres kolon-
-- seviyesi SELECT grant'ı — `revoke select on <tablo> from authenticated`
-- TÜM kolonları kapatır; ardından `grant select (kolon-listesi) on <tablo>
-- to authenticated` YALNIZ listelenenleri açar. Listelenmeyen kolon o rol
-- için erişilemez kalır — ham `permission denied for table <tablo>`
-- (SQLSTATE 42501).
--
-- Üç davranış notu:
-- 1. owner DAHİL kapanır — kolon grant'ı ROL bazlıdır, uygulama rolü
--    ayırt etmez. Kimse okumadığı için davranış regresyonu YOKTUR.
-- 2. `service_role` ETKİLENMEZ — revoke yalnız `authenticated`'a
--    uygulanır. DEFINER RPC'ler fonksiyon sahibi olarak koşar → MUAF.
--    Edge Function'lar YALNIZ `service_role` istemcisiyle koştukları
--    ÖLÇÜDE muaftır — `userClient` (ANON_KEY + çağıranın Authorization
--    header'ı) kullanan Edge Function'lar `authenticated` rolüyle koşar
--    ve bu kolon listesine TABİDİR. Örn. manage-attendance-alerts/
--    index.ts:332-334,493-495 `guardians`'ı userClient ile okur — dosyanın
--    kendi doktrini "erişim kararı HER ZAMAN userClient ile (RLS devrede)
--    verilir" der (index.ts:188-189); okunan kolonlar (id,full_name,phone)
--    zaten izinli listede olduğu için SONUÇ DEĞİŞMEZ, bu yalnız gerekçe
--    hassasiyetidir (Opus incelemesi, Görev 3 düzeltme turu).
-- 3. `anon` BU MİGRATION'DA ELE ALINMAZ (Görev 2'nin D4 kararı,
--    20260818110000_g26_truncate_revoke.sql:21-29) — `anon`'un satır
--    erişimi zaten RLS ile kapalıdır (guardians/payments politikaları org
--    üyeliği ister); yalnız `plans` kataloğu bilinçli SELECT'e açıktır
--    (fiyatlandırma sayfası).
--
-- KARAR D3 (BAĞLAYICI): kolonlar DROP EDİLMEZ. `national_id`/`occupation`
-- SİLİNMEZ, yalnız erişim kapanır. Fiziksel DROP, G07 şema temizliğiyle
-- birlikte AYRI kullanıcı onayı ister (CLAUDE.md: "Dosya veya kod bloğu
-- silmeden önce bana sor.").
--
-- KARAR D5 (BAĞLAYICI): `invoices`'a kolon-revoke UYGULANMAZ. `invoices.
-- note` veliye ham PostgREST isteğiyle görünüyor ama kolon-grant'la
-- ÇÖZÜLEMEZ — personel de AYNI `authenticated` rolüyle `note`,
-- `fee_plan_id`, `location_id` okuyor (apps/web/src/features/fees/
-- api.ts:171-173); kolon grant'ı ROL bazlıdır, veliyi personelden
-- AYIRAMAZ. Karar kaydı: çözüm ileride veli erişimini bir DEFINER RPC'ye
-- taşımaktır, Görev 5'in raporuna yazılır. `invoices` tablosuna BU
-- GÖREVDE HİÇ DOKUNULMAZ.
--
-- KARAR D6 (BAĞLAYICI): `staff_members`'a DOKUNULMAZ. #19 (öğretmenin
-- aynı kampüsteki tüm personelin telefon/e-postasını görmesi) de AYNI
-- sebeple kolon-grant'la daraltılamaz (admin aynı roldedir, rehber listesi
-- kırılır) → karar kaydı, Görev 5'in raporunda.
--
-- GERİ ALMA (ters sırada):
--   revoke select on public.payments  from authenticated;
--   grant  select on public.payments  to authenticated;    -- tüm kolonlar (eski durum)
--   revoke select on public.guardians from authenticated;
--   grant  select on public.guardians to authenticated;    -- tüm kolonlar (eski durum)
--   -- Eski durumun kaynağı: grant all on all tables in schema public to anon,
--   -- authenticated, service_role → 20260727221226_domain_core.sql:206 (guardians)
--   --                             → 20260727224120_fees.sql:101        (payments)
--   (Kolon DROP EDİLMEDİĞİ için geri almada şema değişikliği YOKTUR — D3.)

-- 1. guardians — national_id (TCKN) ve occupation istemciden tamamen kapanır.
revoke select on table public.guardians from authenticated;
grant select (
  id, organization_id, user_id, full_name, phone, email, address,
  deleted_at, created_at, updated_at
) on table public.guardians to authenticated;

-- 2. payments — note ve received_by istemciden tamamen kapanır.
revoke select on table public.payments from authenticated;
grant select (
  id, organization_id, invoice_id, amount, paid_at, method, location_id, created_at
) on table public.payments to authenticated;
