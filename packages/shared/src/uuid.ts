// packages/shared/src/uuid.ts — Dalga 4 Görev 15 Fix Turu 1: tek-kaynak UUID
// biçim doğrulayıcısı (incelemeci bulgusu — bkz. gorev-15-report.md "Fix
// Turu 1"). zod'un yerleşik `.uuid()` doğrulayıcısı RFC4122'yi KATI uygular
// (3. grup ilk hex hanesi versiyon `[1-8]`, 4. grup ilk hex hanesi varyant
// `[89ab]` olmalı). `supabase/seed.sql`'in ELLE kurulmuş demo id'leri
// (organizations/classes/staff_members/guardians — ör. Papatya sınıfı
// `90000000-9999-0000-0000-000000000101`, Hasan Koç
// `90000000-9999-0000-0000-000000000e03`) bu KATI kalıba UYMAZ (3. grup
// "0000" — versiyon nibble'ı `0`, `[1-8]` dışında) — üretimde id'ler
// `gen_random_uuid()` ile HER ZAMAN gerçek v4 olduğundan bu YALNIZ demo/seed
// ortamında görülür, ama bir owner'ın demo ortamında bir sınıf/personel/
// güzergah/şoför SEÇMESİ gerçek bir kullanıcı akışı, biçim-katılığı YÜZÜNDEN
// SESSİZCE bloklanamaz.
//
// SQL tarafındaki ilgili RPC'lerin (save_service_route/create_staff_leave/
// save_attendance/save_daily_reports/announce_*/enroll_application vb.)
// KENDİ girdi kapıları zaten bu gevşek 8-4-4-4-12 hex biçimini kullanıyor
// (Postgres'in yerleşik `uuid` sütun tipi de versiyon/varyant DENETLEMEZ,
// yalnız biçimi) — istemci doğrulaması burada SQL kapısıyla BİREBİR
// hizalanır. Güvenlik sınırı DEĞİŞMEZ: gerçek kapı HER ZAMAN RPC'dedir (rol +
// org-korelasyon guard'ları), bu yalnız İSTEMCİ TARAFI bir biçim
// ön-kontrolüdür (kaynak: `@shared/contacts:CHILD_CONTACT_PHONE_REGEX`
// İLE AYNI "tek-kaynak, formda paylaşılan regex" ilkesi).
export const UUID_BICIM_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
