// G03 Faz 1 Görev 7 — EF rol kapılarının TEK kaynağı (spec §2 adım 5).
// permissions-bekci.test.ts / 43_role_can.sql fikstürleriyle KAVRAMSAL senkron
// (G34 F1: roller-bekci.test.ts bu senkronun YALNIZ permissions.ts yarısını
// TEST EDER — 43_role_can.sql senkronu ayrı bir pgTAP fikstüründedir, buradan
// TEST ALTINDA DEĞİL): adminler = org.admin kümesi, personel = org.staff
// kümesi, aidatYonetimi = fees.manage kümesi (gelir / gider belgesi
// programının kapısı). Y5-3 (2026-12-07): öğretmen ve muhasebe erişimi kalktı —
// üç küme de yalnız kurucu ve yöneticiyi taşır. Y5-7 (2026-12-08): muhasebe
// adını taşıyan küme `aidatYonetimi` oldu (içerik aynı); `adminler` ve
// `personel` veritabanındaki `org.admin` / `org.staff` anahtarlarının aynasıdır.
export const ROL_KUMELERI = {
  adminler: ['owner', 'admin'],
  personel: ['owner', 'admin'],
  aidatYonetimi: ['owner', 'admin'],
} as const;

// G38 — dönüş tipi `rol is string` TİP KORUYUCUSUDUR (gövde DEĞİŞMEDİ):
// `RolBaglami.role` `Role | null` olduğundan, çağıranların reddi geçtikten
// SONRA `baglam.role`'ü `Role` olarak daraltabilmesi gerekir; aksi hâlde
// `role as string` cast'leri geri gelir (manage-bulletin-photos'un üç çağrısı).
export function rolGecerli(rol: string | null | undefined, kume: readonly string[]): rol is string {
  return typeof rol === 'string' && kume.includes(rol);
}
