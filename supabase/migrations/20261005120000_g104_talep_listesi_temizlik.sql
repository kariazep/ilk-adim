-- 20261005120000_g104_talep_listesi_temizlik.sql — G104 (K-G104-1): tüketicisi kalmayan eski talep listesi işlevi kaldırılır
-- ROLLBACK (eski gövde BURAYA KOPYALANMAZ — taban dosya:satır başvurusuyla yeniden
-- uygulanır; sıra: önce işlev, sonra erişim hakları, sonra kod):
-- 1) İşlev yeniden kurulur: 20260924170000_g91_platform_mfa_zorlamasi.sql:1049-1093
--    aralığı olduğu gibi uygulanır (aralık `create or replace function …` ile başlar,
--    `$$;` ile biter; G91 STRICT aal2 bloğunu taşıyan son hâl).
-- 2) Erişim hakları yeniden verilir (kaynak: 20260828130000_g36_talep_admin_rpc.sql:59-60;
--    revoke satırı G40 sonrası üçlü biçimdedir):
--   revoke all on function public.admin_list_subscription_requests(text) from public, anon, authenticated;
--   grant execute on function public.admin_list_subscription_requests(text) to authenticated, service_role;
-- 3) Edge Function `platform-admin`'in talep listesi dalı ve `export-xlsx.ts`'teki ortak
--    yardımcısı, G104 commit'i geri alınarak geri gelir.
--
-- Açıklama: işlevin tüketicisi kalmadı — istemci kartı G60-B1'de
-- `admin_search_subscription_requests`'e geçti, istemci işlevi G103 Koşu D'de silindi,
-- Edge Function dalı bu commit'te kalkıyor. İşleve bağlı başka işlev ya da görünüm
-- yoktur; bağımlı nesne çıkarsa ifade HATA verir ve zincirleme silme yapılmaz.
-- İşlev kurulmadığı için G40 üçlü revoke bloğu gerekmez.

drop function public.admin_list_subscription_requests(text);
