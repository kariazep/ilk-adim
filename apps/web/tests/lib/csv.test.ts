// apps/web/tests/lib/csv.test.ts — G109 T2: lib/csv.ts (CSV üretimi + indirme).
// İndirme ucu (`blobIndir`) MOCK'lanır — tests/excel.test.tsx kalıbı: üretim assert edilir,
// jsdom'da kısıtlı Blob/URL.createObjectURL tıklaması çağrılmaz.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/indir', () => ({ blobIndir: vi.fn() }));

import { blobIndir } from '../../src/lib/indir';
import type { ExcelKolon } from '../../src/lib/excel';
import { CSV_AYRAC, csvHucre, csvIndir, csvMetniOlustur } from '../../src/lib/csv';

interface Satir {
  ad: string;
  tutar: number;
  tarih: Date | null;
  not: string | null;
}

const KOLONLAR: ExcelKolon<Satir>[] = [
  { baslik: 'Ad Soyad', deger: (s) => s.ad, tip: 'metin' },
  { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' },
  { baslik: 'Tarih', deger: (s) => s.tarih, tip: 'tarih' },
  { baslik: 'Not', deger: (s) => s.not, tip: 'metin' },
];

describe('csvHucre', () => {
  it('metni olduğu gibi, ayraç/tırnak/satır sonu içereni tırnaklar ve tırnağı ikiler', () => {
    expect(csvHucre('Şğı İıĞüÖçŞ')).toBe('Şğı İıĞüÖçŞ');
    expect(csvHucre('a;b')).toBe('"a;b"');
    expect(csvHucre('de"di')).toBe('"de""di"');
    expect(csvHucre('iki\nsatır')).toBe('"iki\nsatır"');
  });

  it('formül enjeksiyonunu metinde keser (= + - @ sekme CR), sayıda KESMEZ', () => {
    expect(csvHucre('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvHucre('-tire ile')).toBe("'-tire ile");
    expect(csvHucre('@x')).toBe("'@x");
    expect(csvHucre(-12.5)).toBe('-12,5');
    // Telefon biçimi (+90 …) de formül önekidir: kesilir (artı işareti metinde korunur).
    expect(csvHucre('+90 555')).toBe("'+90 555");
    // Sekme önekli metin: önek eklenir, sekme korunur.
    expect(csvHucre('\tx')).toBe("'\tx");
    // CR önekli metin: önek eklenir, sonra CR içerdiği için tırnaklanır.
    expect(csvHucre('\rx')).toBe('"\'\rx"');
  });

  it('sayıyı ondalık virgülle, binlik ayraçsız yazar; tarihi İstanbul gününe göre gg.aa.yyyy; null/undefined boş', () => {
    expect(csvHucre(1234.56)).toBe('1234,56');
    expect(csvHucre(7)).toBe('7');
    expect(csvHucre(new Date('2026-10-13T22:30:00Z'))).toBe('14.10.2026');
    expect(csvHucre(new Date('2026-10-14T00:00:00Z'))).toBe('14.10.2026');
    expect(csvHucre(null)).toBe('');
    expect(csvHucre(undefined)).toBe('');
  });

  it("'para' tipi iki ondalığı ondalık virgülle yazar", () => {
    expect(csvHucre(1234.5, 'para')).toBe('1234,50');
    expect(csvHucre(7, 'para')).toBe('7,00');
    expect(csvHucre(-12.5, 'para')).toBe('-12,50');
    expect(csvHucre(1234.5)).toBe('1234,5');
  });
});

describe('csvMetniOlustur', () => {
  it('BOM + başlık satırı + veri, noktalı virgül ayraç, CRLF satır sonu, son satırdan sonra CRLF', () => {
    const metin = csvMetniOlustur(KOLONLAR, [
      { ad: 'Ayşe Çelik', tutar: 1500, tarih: new Date('2026-09-05T00:00:00Z'), not: null },
      { ad: 'Ömer; Şahin', tutar: 99.9, tarih: null, not: 'de"di' },
    ]);
    expect(metin.charCodeAt(0)).toBe(0xfeff);
    const satirlar = metin.slice(1).split('\r\n');
    expect(satirlar).toEqual([
      ['Ad Soyad', 'Tutar', 'Tarih', 'Not'].join(CSV_AYRAC),
      ['Ayşe Çelik', '1500', '05.09.2026', ''].join(CSV_AYRAC),
      ['"Ömer; Şahin"', '99,9', '', '"de""di"'].join(CSV_AYRAC),
      '',
    ]);
    expect(metin.match(/\n/g)?.length).toBe(metin.match(/\r\n/g)?.length);
  });

  it('satır yoksa yalnız başlık satırını verir', () => {
    expect(csvMetniOlustur(KOLONLAR, []).slice(1)).toBe('Ad Soyad;Tutar;Tarih;Not\r\n');
  });

  it("csvMetniOlustur 'para' kolonunu iki ondalıkla, 'sayi' kolonunu olduğu gibi yazar", () => {
    interface ParaSatiri {
      tutar: number;
      adet: number;
    }
    const kolonlar: ExcelKolon<ParaSatiri>[] = [
      { baslik: 'Tutar', tip: 'para', deger: (s) => s.tutar },
      { baslik: 'Adet', tip: 'sayi', deger: (s) => s.adet },
    ];
    const metin = csvMetniOlustur(kolonlar, [{ tutar: 99.9, adet: 3 }]);
    expect(metin.slice(1).split('\r\n')[1]).toBe('99,90;3');
  });
});

describe('csvIndir', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(blobIndir).mockClear();
  });

  it('text/csv;charset=utf-8 Blob üretir ve dosya adını govde_YYYY-MM-DD.csv olarak verir', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-14T21:30:00Z'));
    csvIndir({ dosyaAdiGovdesi: 'aidat-listesi', kolonlar: KOLONLAR, satirlar: [] });
    expect(blobIndir).toHaveBeenCalledTimes(1);
    const [blob, ad] = vi.mocked(blobIndir).mock.calls[0];
    expect(blob.type).toBe('text/csv;charset=utf-8');
    expect(ad).toBe('aidat-listesi_2026-10-15.csv');
  });
});
