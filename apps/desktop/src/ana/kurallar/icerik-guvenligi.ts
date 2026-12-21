// app:// HTML yanıtlarının içerik güvenlik başlığı (Y6-3 kartı A4, G8). Yayındaki kuraldan türetilir: dış adresler
// ve `upgrade-insecure-requests` çıkar (ağ geçidi http://127.0.0.1 olacak), `frame-src 'none'` olur. API kökenleri
// (Y6-3'te boş; Y6-4 ağ geçidinin kökenini verir) img-src, media-src ve connect-src sonuna eklenir.

const KOKEN_ALAN_YONERGELER = new Set(['img-src', 'media-src', 'connect-src']);

const YONERGELER: ReadonlyArray<readonly [string, string]> = [
  ['default-src', "'self'"],
  ['base-uri', "'self'"],
  ['object-src', "'none'"],
  ['frame-ancestors', "'none'"],
  ['img-src', "'self' data: blob:"],
  ['media-src', "'self'"],
  ['connect-src', "'self'"],
  ['script-src', "'self'"],
  ['style-src', "'self' 'unsafe-inline'"],
  ['font-src', "'self' data:"],
  ['frame-src', "'none'"],
];

// Yalnız `http(s)://sunucu[:port]` biçiminde, ayrıştırıcının kendi kökeniyle BİREBİR aynı olan metin geçer: yol,
// sorgu, parça, kullanıcı bilgisi, büyük harf, boşluk, `;` ve tırnak bu yüzden düşer.
function kokenDenetle(koken: string): void {
  const bicim = /^https?:\/\/([a-z0-9.-]+|\[[0-9a-f:.]+\])(:\d{1,5})?$/;
  let ayrik: URL | null;
  try {
    ayrik = new URL(koken);
  } catch {
    ayrik = null;
  }
  if (!bicim.test(koken) || ayrik === null || ayrik.origin !== koken) {
    throw new Error(`Geçersiz API kökeni: ${JSON.stringify(koken)}`);
  }
}

export function icerikGuvenligiBasligi(girdi: { apiKokenleri: readonly string[] }): string {
  for (const koken of girdi.apiKokenleri) kokenDenetle(koken);
  return YONERGELER.map(([ad, deger]) => {
    const ekler = KOKEN_ALAN_YONERGELER.has(ad) ? girdi.apiKokenleri : [];
    return [ad, deger, ...ekler].join(' ');
  }).join('; ');
}
