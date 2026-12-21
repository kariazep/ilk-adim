// features/privacy/reveal-messages.ts — G26 Bölüm 2 Görev S5: MaskeliDeger
// bileşeninin göster/gizle aksiyonlarına ait TÜM Türkçe metinler burada
// yaşar (§Kod: arayüzde görünen hiçbir metin bileşene gömülmez). Bilinçli
// olarak `features/privacy/messages.ts`teki PRIVACY_METIN'DEN AYRI bir
// dosya: o sözlük features/privacy dışında da tüketilir (ölçüm 2026-10-06: giriş paketinde değil, ayrı messages chunk'ında);
// MaskeliDeger ise children/staff gibi ekranlarda kullanılır ve o sözlüğü sürüklememelidir
// — reveal-api.ts başlığındaki AYNI bundle gerekçesi burada da geçerli.
//
// gosterAria/gizleAria SATIR-BAZLIDIR (S5 Ö3): bir listede birden çok satır
// aynı `alan` ("Telefon" gibi) için maskeli değer taşıyorsa, ekran okuyucu
// kullanıcısı yalnız "Telefon bilgisini göster" etiketiyle HANGİ satırda
// olduğunu ayırt edemez — `kayit` (ad/soyad gibi satırı ayırt eden bir
// alan) etikete ÖN EK olarak eklenir.
export const MASKELEME_METIN = {
  goster: 'Göster',
  gizle: 'Gizle',
  gosterAria: (alan: string, kayit: string) => `${kayit} — ${alan} bilgisini göster`,
  gizleAria: (alan: string, kayit: string) => `${kayit} — ${alan} bilgisini gizle`,
  hata: 'Bilgi gösterilemedi. Tekrar deneyin.',
} as const;
