// Ortak PDF yazıcısında başlık payı (Y8-1 kartı G7): bölüm başlığı sayfa sonunda tek başına kalmaz; ardından gelen metin
// satırı ya da imza satırı başlıkla aynı sayfaya düşer. `PdfYazici`, çizim çağrılarını sayfasıyla kaydeden sahte belge ve
// yazı tipiyle kurulur; sabitler (`A4_SIZE`, `MARGIN` …) gerçek `pdfYaziciYukle` ile dolar. Programın `npm:` ithalleri
// `vi.mock` ile bu paketin `pdf-lib` ve `@pdf-lib/fontkit` kopyasına bağlanır.
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('npm:pdf-lib@^1.17.1', async () => await import('pdf-lib'));
vi.mock('npm:@pdf-lib/fontkit@^1.1.1', async () => await import('@pdf-lib/fontkit'));

type Cizim = { sayfa: number; tur: 'metin' | 'cizgi'; deger: string };
type Yazici = {
  y: number;
  heading(deger: string, size?: number): void;
  text(deger: string): void;
  signatureLine(etiket: string, adSoyad?: string): void;
};
type YaziciModulu = {
  pdfYaziciYukle(): Promise<unknown>;
  PdfYazici: new (doc: unknown, font: unknown) => Yazici;
  MARGIN: number;
  BASLIK_PAYI: number;
};

// Yol değişkenle verilir: statik ithal `tsc`yi Deno'ya özgü `npm:` belirteçlerine götürür.
const YAZICI_YOLU = new URL('../../../supabase/functions/_shared/pdf-yazici.ts', import.meta.url).href;
let modul: YaziciModulu;

beforeAll(async () => {
  modul = (await import(/* @vite-ignore */ YAZICI_YOLU)) as YaziciModulu;
  await modul.pdfYaziciYukle();
});

function sahteBelge(): { doc: unknown; font: unknown; cizimler: Cizim[]; sayfaSayisi: () => number } {
  const cizimler: Cizim[] = [];
  let sayfaSayisi = 0;
  const doc = {
    addPage: () => {
      sayfaSayisi += 1;
      const sayfa = sayfaSayisi;
      return {
        drawText: (deger: string) => cizimler.push({ sayfa, tur: 'metin', deger }),
        drawLine: () => cizimler.push({ sayfa, tur: 'cizgi', deger: '' }),
      };
    },
  };
  const font = { widthOfTextAtSize: (deger: string, size: number) => deger.length * size * 0.5 };
  return { doc, font, cizimler, sayfaSayisi: () => sayfaSayisi };
}

// Sayfada `kalan` nokta yer bırakan yazıcı; başlık ve ardından gelen öğe çizilir.
function ciz(kalan: number, ardindan: 'metin' | 'imza') {
  const belge = sahteBelge();
  const yazici = new modul.PdfYazici(belge.doc, belge.font);
  yazici.y = modul.MARGIN + kalan;
  yazici.heading('Bolum');
  if (ardindan === 'metin') yazici.text('Ardindan gelen metin');
  else yazici.signatureLine('Imza', 'Ornek');
  const baslik = belge.cizimler.find((c) => c.deger === 'Bolum');
  const sonraki = belge.cizimler.filter((c) => c.deger !== 'Bolum');
  return { baslik, sonraki, sayfaSayisi: belge.sayfaSayisi() };
}

describe('PdfYazici.heading — başlık payı', () => {
  it('PB-1: sayfada 0 – 120 nokta kalırken başlık ile ardından gelen metin satırı ve imza satırı aynı sayfada', () => {
    for (let kalan = 0; kalan <= 120; kalan += 1) {
      for (const ardindan of ['metin', 'imza'] as const) {
        const { baslik, sonraki } = ciz(kalan, ardindan);
        expect(baslik, `kalan=${kalan} ${ardindan}`).toBeDefined();
        expect(sonraki.length, `kalan=${kalan} ${ardindan}`).toBeGreaterThan(0);
        for (const cizim of sonraki) expect(cizim.sayfa, `kalan=${kalan} ${ardindan}`).toBe(baslik?.sayfa);
      }
    }
  });

  it('PB-2: başlık + 40 nokta tam sığınca yeni sayfa açılmaz; bir nokta eksikse başlık yeni sayfaya geçer', () => {
    expect(modul.BASLIK_PAYI).toBe(40);
    const tamYer = 13 * 1.35 + 10 + modul.BASLIK_PAYI;
    for (const ardindan of ['metin', 'imza'] as const) {
      const tam = ciz(tamYer, ardindan);
      expect(tam.sayfaSayisi, ardindan).toBe(1);
      expect(tam.baslik?.sayfa, ardindan).toBe(1);
      const eksik = ciz(tamYer - 1, ardindan);
      expect(eksik.sayfaSayisi, ardindan).toBe(2);
      expect(eksik.baslik?.sayfa, ardindan).toBe(2);
    }
  });
});
