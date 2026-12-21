// Supabase taklit katmanının dosya listesi ve yer tutucu doldurma (Y6-2 kartı Arayüz A6).
//
// Taklit dosyaları `taklitDizini` altındadır. Hepsi elle bakılır; `03-auth-storage.sql` artık
// üretilmez (ilk hâli geliştirme yığınının dökümünden alındı, Y8-7). Yer tutucular yalnız
// BELLEKTE doldurulur: doldurulmuş metin diske ve hiçbir çıktıya yazılmaz.

/** Kümeye uygulama sırası (taklitDizini'ne göreli). */
export const TAKLIT_DOSYALARI: readonly string[] = Object.freeze([
  '00-roller.sql',
  '01-semalar.sql',
  '03-auth-storage.sql',
  '04-sahiplik.sql',
  '05-acl.sql',
]);

/** PostgreSQL'in `share\extension` klasörüne kopyalanan pg_cron taklidi (taklitDizini'ne göreli). */
export const UZANTI_DOSYALARI: readonly string[] = Object.freeze([
  '02-pg_cron/pg_cron.control',
  '02-pg_cron/pg_cron--1.6.4.sql',
]);

// SQL metnine kaçışsız girebilen karakterler (kart G3); değer bunun dışına çıkarsa doldurulmaz.
const GUVENLI_DEGER = /^[A-Za-z0-9_-]+$/;
const KALAN_YER_TUTUCU = /\$\{([A-Z_]+)\}/;

/**
 * Metindeki yer tutucuyu verilen değerle doldurur. Değer güvenli karakter kümesinin
 * dışındaysa ya da doldurmadan sonra başka bir yer tutucu kalmışsa hata fırlatır; hata
 * mesajı yalnız alanın ya da yer tutucunun ADINI taşır, değeri taşımaz.
 */
export function yerTutuculariDoldur(
  metin: string,
  degerler: { AUTHENTICATOR_PAROLA: string },
): string {
  let sonuc = metin;
  for (const ad of ['AUTHENTICATOR_PAROLA'] as const) {
    const deger = degerler[ad];
    if (!GUVENLI_DEGER.test(deger)) {
      throw new Error(`Yer tutucu değeri geçersiz: ${ad} yalnız [A-Za-z0-9_-] karakterlerinden oluşmalı`);
    }
    sonuc = sonuc.split('${' + ad + '}').join(deger);
  }
  const kalan = KALAN_YER_TUTUCU.exec(sonuc);
  if (kalan) throw new Error(`Doldurulmamış yer tutucu kaldı: ${kalan[1]}`);
  return sonuc;
}
