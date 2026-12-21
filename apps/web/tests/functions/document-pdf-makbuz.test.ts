import { describe, expect, it } from 'vitest';
// EF aynası — apps/web dışından relative import (`document-pdf-sekil.test.ts`
// ve `document-pdf-metin-paritesi.test.ts` kalıbı). `makbuz.ts` yalnız tip
// ithal eder (`PdfYazici`, `PDFImage`) ve değer olarak `./metin.ts`yi alır;
// tip ithalleri çalışma anında silinir, bu yüzden vitest ithal edebilir.
// Yol değişkenle verilir: statik ithal `tsc --noEmit`i `_shared/pdf-yazici.ts`
// üzerinden Deno'ya özgü `npm:` belirteçlerine götürüp kırar.
import { EF_METIN } from '../../../../supabase/functions/document-pdf/metin';

type Cagri = { yontem: string; args: unknown[] };
type Yazici = Record<string, (...args: unknown[]) => void>;
// `makbuz.ts` `MakbuzVerisi` tipinin testte kullanılan alanları.
type MakbuzVerisi = {
  okul: { ad: string; adres: string | null; sehir: string | null; telefon: string | null; logo_yolu: string | null };
  cocuk: { id: string; ad_soyad: string; sinif: string | null };
  fatura: {
    id: string;
    plan_adi: string | null;
    vade: string;
    tutar: number;
    kalemler: { tur: 'aidat' | 'indirim' | 'ek_kalem'; ad: string; tutar: number }[];
  };
  odeme: { id: string; tutar: number; tarih: string; yontem: 'cash' | 'transfer' | 'card'; alan_kisi: string; not: string | null };
  kalan: number;
};
type CizMakbuz = (yazici: Yazici, veri: MakbuzVerisi, logo: null) => Promise<void>;

const MAKBUZ_YOLU = new URL('../../../../supabase/functions/document-pdf/makbuz.ts', import.meta.url).href;
const { cizMakbuz } = (await import(/* @vite-ignore */ MAKBUZ_YOLU)) as { cizMakbuz: CizMakbuz };

// Kör-tarama sigortası — yol kayarsa testler hiçbir şeyi ölçmeden "geçmesin".
if (typeof cizMakbuz !== 'function') {
  throw new Error('document-pdf/makbuz.ts cizMakbuz dışa vermiyor — yol kaymış olabilir');
}

// Her yöntem çağrısını sırasıyla kaydeden sahte yazıcı.
function sahteYazici(): { yazici: Yazici; cagrilar: Cagri[] } {
  const cagrilar: Cagri[] = [];
  const yazici = new Proxy(
    {},
    {
      get: (_hedef, ad) => (...args: unknown[]) => {
        cagrilar.push({ yontem: String(ad), args });
      },
    },
  ) as Yazici;
  return { yazici, cagrilar };
}

function veri(alanKisi: string): MakbuzVerisi {
  return {
    okul: { ad: 'Deneme Anaokulu', adres: null, sehir: null, telefon: null, logo_yolu: null },
    cocuk: { id: '22222222-2222-2222-2222-222222222222', ad_soyad: 'Ali Veli', sinif: null },
    fatura: {
      id: '44444444-4444-4444-4444-444444444444',
      plan_adi: null,
      vade: '2026-12-01',
      tutar: 1000,
      kalemler: [{ tur: 'aidat', ad: 'Aralık', tutar: 1000 }],
    },
    odeme: {
      id: '33333333-3333-3333-3333-333333333333',
      tutar: 400,
      tarih: '2026-12-08',
      yontem: 'cash',
      alan_kisi: alanKisi,
      not: null,
    },
    kalan: 600,
  };
}

const M = EF_METIN.makbuz;

function keyValueEtiketli(cagrilar: Cagri[], etiket: string): Cagri[] {
  return cagrilar.filter((c) => c.yontem === 'keyValue' && c.args[0] === etiket);
}

describe('document-pdf/makbuz.ts — cizMakbuz "Tahsil eden" satırı', () => {
  it('ad doluyken "Tahsil eden" satırı bu adla bir kez çizilir', async () => {
    const { yazici, cagrilar } = sahteYazici();
    await cizMakbuz(yazici, veri('Ayşe Yılmaz'), null);
    const satirlar = keyValueEtiketli(cagrilar, M.alanKisi);
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].args[1]).toBe('Ayşe Yılmaz');
  });

  it('ad boşken "Tahsil eden" satırı çizilmez, "Kalan" satırı çizilir', async () => {
    const { yazici, cagrilar } = sahteYazici();
    await cizMakbuz(yazici, veri(''), null);
    expect(keyValueEtiketli(cagrilar, M.alanKisi)).toHaveLength(0);
    expect(keyValueEtiketli(cagrilar, M.kalan)).toHaveLength(1);
  });

  it('ad yalnız boşluksa "Tahsil eden" satırı çizilmez, "Kalan" satırı çizilir', async () => {
    const { yazici, cagrilar } = sahteYazici();
    await cizMakbuz(yazici, veri('   '), null);
    expect(keyValueEtiketli(cagrilar, M.alanKisi)).toHaveLength(0);
    expect(keyValueEtiketli(cagrilar, M.kalan)).toHaveLength(1);
  });
});
