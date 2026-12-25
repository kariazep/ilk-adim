// Yayım hattının saf kuralları (Y8-8 kartı A2, L-1, L-2). Araç (`arac/yayim.ts`) bunları ağdan ve diskten bağımsız
// kullanır; testler `tests/yayim-kurallari.test.ts`te. Hata `Error`dır ve iletisi neden adıdır (`ref-izinsiz`,
// `surum-gecersiz`, `etiket-surum-uyusmuyor`, `not-yok`, `not-uzun`, `latest-bozuk`).
//
// Yalnız Node'un kendi modüllerini ve depodaki `.ts` dosyalarını ithal eder: `Ön denetim` adımı `npm ci`dan önce koşar.

const SURUM = /^\d+\.\d+\.\d+$/;
const DENEME_ONEKI = 'refs/tags/deneme-';
const DENEME_GOVDESI = /^(\d+\.\d+\.\d+)(?:-\d+)?$/;
// Programın Güncelleme sayfasının gösterdiği en uzun not (`src/cekirdek/guncelleme/notlar.ts`).
const NOT_AZAMI = 4000;
const SHA512_BASE64 = /^[A-Za-z0-9+/]{86}==$/;

/**
 * Hattı başlatan başvurudan hedef sürüm: `main` dalı paket sürümünü asıl sürüm olarak, `deneme-<a.b.c>` ve
 * `deneme-<a.b.c>-<sayı>` etiketi deneme olarak yayımlar (L-2). Etiketteki sürüm paket sürümüne eşit olmak zorundadır.
 */
export function hedefSurum(ref: string, paketSurumu: string): { surum: string; tur: 'deneme' | 'ana' } {
  let tur: 'deneme' | 'ana';
  let etiketSurumu: string | undefined;
  if (ref === 'refs/heads/main') {
    tur = 'ana';
  } else if (ref.startsWith(DENEME_ONEKI)) {
    tur = 'deneme';
    etiketSurumu = DENEME_GOVDESI.exec(ref.slice(DENEME_ONEKI.length))?.[1];
    if (etiketSurumu === undefined) throw new Error('surum-gecersiz');
  } else {
    throw new Error('ref-izinsiz');
  }
  if (!SURUM.test(paketSurumu)) throw new Error('surum-gecersiz');
  if (etiketSurumu !== undefined && etiketSurumu !== paketSurumu) throw new Error('etiket-surum-uyusmuyor');
  return { surum: paketSurumu, tur };
}

/** `surum-notlari.md` içinde `## <sürüm>` başlığından sonraki başlığa dek olan bölüm (A4). */
export function surumNotu(metin: string, surum: string): string {
  const satirlar = metin.replace(/\r\n?/g, '\n').split('\n');
  const bas = satirlar.findIndex((s) => s.trimEnd() === `## ${surum}`);
  if (bas < 0) throw new Error('not-yok');
  const kalan = satirlar.slice(bas + 1);
  const son = kalan.findIndex((s) => /^#{1,6}\s/.test(s));
  const not = (son < 0 ? kalan : kalan.slice(0, son)).join('\n').trim();
  if (not === '') throw new Error('not-yok');
  if (not.length > NOT_AZAMI) throw new Error('not-uzun');
  return not;
}

/** Okunan sürüm listesinde bu sürümün kaydı (taslak ya da yayımlanmış) var mı (L-1). */
export function surumVarMi(surumler: ReadonlyArray<{ tag_name: string }>, surum: string): boolean {
  return surumler.some((s) => s.tag_name === `v${surum}`);
}

const tirnaksiz = (deger: string | undefined): string | undefined => deger?.replace(/^(['"])(.*)\1$/, '$2');

/** electron-builder'ın `latest.yml` dosyasından sürüm, kurucu adı, SHA-512 (base64) ve boyut. */
export function latestYmlCoz(metin: string): { surum: string; dosya: string; sha512: string; boyut: number } {
  const satirlar = metin.replace(/\r\n?/g, '\n').split('\n');
  const ust = (anahtar: string): string | undefined =>
    tirnaksiz(satirlar.map((s) => new RegExp(`^${anahtar}:\\s*(.*?)\\s*$`).exec(s)?.[1]).find((d) => d !== undefined));
  const filesBasi = satirlar.findIndex((s) => /^files:\s*$/.test(s));
  let boyutMetni: string | undefined;
  if (filesBasi >= 0) {
    for (const satir of satirlar.slice(filesBasi + 1)) {
      if (/^\S/.test(satir)) break;
      boyutMetni ??= /^\s+size:\s*(.*?)\s*$/.exec(satir)?.[1];
    }
  }
  const surum = ust('version');
  const dosya = ust('path');
  const sha512 = ust('sha512');
  const boyut = boyutMetni !== undefined && /^\d+$/.test(boyutMetni) ? Number(boyutMetni) : 0;
  if (surum === undefined || !SURUM.test(surum) || !dosya || sha512 === undefined || !SHA512_BASE64.test(sha512) || boyut <= 0) {
    throw new Error('latest-bozuk');
  }
  return { surum, dosya, sha512, boyut };
}

/** Taslak sürüme yüklenen üç varlık: kurucu, onun blok haritası, güncelleyicinin okuduğu `latest.yml`. */
export function varlikAdlari(surum: string): readonly [string, string, string] {
  const kurucu = `IlkAdim-Kurulum-${surum}.exe`;
  return [kurucu, `${kurucu}.blockmap`, 'latest.yml'];
}

/** Gizli değerin metindeki her geçişini `***` yapar; gizli boşsa metin değişmez. */
export function gizle(metin: string, gizli: string | undefined): string {
  return gizli ? metin.split(gizli).join('***') : metin;
}
