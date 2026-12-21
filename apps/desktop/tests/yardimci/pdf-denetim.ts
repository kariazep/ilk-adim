// PDF denetim yardımcısı (Y7-2 kartı A2, G8): sayfa sayısı, ilk sayfanın punto ölçüsü ve yazı tipinin karakter
// eşlemesinde (ToUnicode, `beginbfchar`) Türkçe harflerin durumu. Hata iletisi dosya içeriğini taşımaz.
// Ölçtüğü: gömülü yazı tipi harfi bir glife eşliyor mu. Ölçmediği: harfin sayfadaki metinde geçip geçmediği (programlar
// yazı tipini alt kümelemeden gömer; eşleme metinden bağımsız olarak yazı tipinin bütün harflerini taşır).
import { decodePDFRawStream, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';

export const TURKCE_HARFLER = ['ğ', 'ş', 'ı', 'İ', 'ö', 'ü', 'ç'] as const;
export type HarfDurumu = 'var' | 'yok' | 'eksik-glif';
export interface PdfOzeti {
  sayfa: number;
  genislik: number; // ilk sayfa, punto
  yukseklik: number;
  turkce: Record<(typeof TURKCE_HARFLER)[number], HarfDurumu>;
}

// Belgedeki `beginbfchar … endbfchar` bloklarının çiftleri: kod noktası (büyük harfli onaltılık) → glif numaraları.
function karakterEslemesi(belge: PDFDocument): Map<string, number[]> {
  const esleme = new Map<string, number[]>();
  for (const [, nesne] of belge.context.enumerateIndirectObjects()) {
    // Görsel akışları (ör. JPEG) pdf-lib çözemez ve karakter eşlemesi taşımaz.
    if (!(nesne instanceof PDFRawStream) || nesne.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) continue;
    const metin = Buffer.from(decodePDFRawStream(nesne).decode()).toString('latin1');
    for (const [, blok] of metin.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
      for (const [, glif, kod] of blok.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
        const anahtar = kod.toUpperCase();
        esleme.set(anahtar, [...(esleme.get(anahtar) ?? []), Number.parseInt(glif, 16)]);
      }
    }
  }
  return esleme;
}

export async function pdfOzetle(bayt: Uint8Array): Promise<PdfOzeti> {
  if (Buffer.from(bayt.subarray(0, 5)).toString('latin1') !== '%PDF-') throw new Error('PDF değil: %PDF- başlığı yok');
  const belge = await PDFDocument.load(bayt, { updateMetadata: false });
  const esleme = karakterEslemesi(belge);
  const durum = (harf: string): HarfDurumu => {
    const glifler = esleme.get(harf.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase());
    if (glifler === undefined) return 'yok';
    return glifler.includes(0) ? 'eksik-glif' : 'var';
  };
  const { width, height } = belge.getPage(0).getSize();
  return {
    sayfa: belge.getPageCount(),
    genislik: width,
    yukseklik: height,
    turkce: Object.fromEntries(TURKCE_HARFLER.map((harf) => [harf, durum(harf)])) as PdfOzeti['turkce'],
  };
}
