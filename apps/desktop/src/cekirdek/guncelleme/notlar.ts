// Sürüm notlarının düz metne çevrilmesi (Y8-5 kartı A2, G5, L5). Kütüphane notu ham HTML olarak verir (içindeki
// `<script>` dahil); ekran onu HTML olarak yorumlamaz ama metin yine de burada temizlenir: `<script>` / `<style>`
// blokları içerikleriyle, yorumlar ve öbür etiketler atılır; satır kıran etiketler satır sonu olur; HTML varlıkları
// etiketler atıldıktan SONRA tek geçişte çözülür (çözülen `<` etiket sayılmaz, `&amp;lt;` → `&lt;`); denetim karakterleri
// atılır, fazla boş satır teke iner; en çok 4 000 karakter. Kütüphane dizi verirse (sürüm başına not) yalnız en yeni
// sürümün notu alınır. Sonuç boşsa null.
import { surumBuyukMu, surumuCoz } from './surum.ts';

const AZAMI = 4000;
const BETIK_BICEM = /<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
const YORUM = /<!--[\s\S]*?(?:-->|$)/g;
const SATIR_KIRAN = /<br\s*\/?>|<\/(?:p|div|li|ul|ol|h[1-6]|tr|table|blockquote|pre)\s*>/gi;
const ETIKET = /<[^>]*>/g;
const VARLIK = /&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z]{2,6});/g;
const ADLI_VARLIKLAR: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};
// Satır sonu ve sekme dışındaki denetim karakterleri.
// eslint-disable-next-line no-control-regex
const DENETIM = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function varligiCoz(tam: string, govde: string): string {
  if (govde.startsWith('#')) {
    const kod = govde[1] === 'x' || govde[1] === 'X' ? Number.parseInt(govde.slice(2), 16) : Number(govde.slice(1));
    if (!Number.isInteger(kod) || kod <= 0 || kod > 0x10ffff || (kod >= 0xd800 && kod <= 0xdfff)) return tam;
    return String.fromCodePoint(kod);
  }
  return ADLI_VARLIKLAR[govde.toLowerCase()] ?? tam;
}

function temizle(html: string): string | null {
  const metin = html
    .replace(/\r\n?/g, '\n')
    .replace(BETIK_BICEM, '')
    .replace(YORUM, '')
    .replace(SATIR_KIRAN, '\n')
    .replace(ETIKET, '')
    .replace(VARLIK, varligiCoz)
    .replace(DENETIM, '')
    .split('\n')
    .map((satir) => satir.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (metin === '') return null;
  const karakterler = Array.from(metin);
  return karakterler.length > AZAMI ? karakterler.slice(0, AZAMI).join('') : metin;
}

// Dizi öğesi: `{ version, note }` (kütüphanenin `ReleaseNoteInfo` biçimi). Geçerli sürümlüler arasından en büyüğü;
// hiçbirinin sürümü geçerli değilse ilk öğe.
function enYeniNot(dizi: readonly unknown[]): unknown {
  let secilen: { surum: string | null; not: unknown } | null = null;
  for (const oge of dizi) {
    if (oge === null || typeof oge !== 'object') continue;
    const { version, note } = oge as { version?: unknown; note?: unknown };
    const surum = surumuCoz(version) === null ? null : (version as string);
    if (secilen === null || (surum !== null && (secilen.surum === null || surumBuyukMu(surum, secilen.surum)))) {
      secilen = { surum, not: note };
    }
  }
  return secilen?.not ?? null;
}

export function notlariDuzMetneCevir(ham: unknown): string | null {
  const not = Array.isArray(ham) ? enYeniNot(ham) : ham;
  return typeof not === 'string' ? temizle(not) : null;
}
