// apps/web/tests/lib/excel-sayfa.test.ts — G69 Dalga B Görev 1 (Sonnet-A;
// görev kartı adım (e)). `lib/excel.ts`ten çıkarılan `bosWorkbook`/
// `sayfaEkle`i doğrudan test eder — `tests/excel.test.tsx` (mevcut,
// `xlsxWorkbookOlustur` üzerinden dolaylı) İLE AYNI `geriOku` kalıbı
// (exceljs GERÇEK, `workbook.xlsx.writeBuffer()` → `Workbook.xlsx.load()`
// ile geri okunur, jsdom Blob/URL kısıtı `workbookIndir`i burada devreye
// SOKMAZ).
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { bosWorkbook, sayfaEkle, xlsxWorkbookOlustur, type SayfaOpts, type XlsxIndirOpts } from '../../src/lib/excel';

async function geriOku(workbook: ExcelJS.Workbook, sayfaAdi: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const okunan = new ExcelJS.Workbook();
  await okunan.xlsx.load(buffer as unknown as ArrayBuffer);
  const worksheet = okunan.getWorksheet(sayfaAdi);
  if (!worksheet) throw new Error('sayfa bulunamadı');
  return worksheet;
}

interface Satir {
  ad: string;
}

const BASLIK_SATIRLARI = ['Test Raporu', 'Test Anaokulu', '11.09.2026'];

function sayfaOpts(sayfaAdi: string, satirlar: Satir[] = [{ ad: 'x' }]): SayfaOpts<Satir> {
  return {
    sayfaAdi,
    baslikSatirlari: BASLIK_SATIRLARI,
    kolonlar: [{ baslik: 'Ad', tip: 'metin', deger: (s) => s.ad }],
    satirlar,
  };
}

describe('bosWorkbook + sayfaEkle', () => {
  it('iki sayfa AYNI workbook a eklenir — ikisi de okunabilir, birbirinden bağımsız', async () => {
    const workbook = await bosWorkbook();
    sayfaEkle(workbook, sayfaOpts('Sayfa1', [{ ad: 'Ada' }]));
    sayfaEkle(workbook, sayfaOpts('Sayfa2', [{ ad: 'Deniz' }]));

    const s1 = await geriOku(workbook, 'Sayfa1');
    const s2 = await geriOku(workbook, 'Sayfa2');

    const dataSatirNo = BASLIK_SATIRLARI.length + 3;
    expect(s1.getRow(dataSatirNo).getCell(1).value).toBe('Ada');
    expect(s2.getRow(dataSatirNo).getCell(1).value).toBe('Deniz');
    expect(workbook.worksheets).toHaveLength(2);
  });

  it('başlık satırları + kalın başlık satırı + frozen ySplit doğru üretilir', async () => {
    const workbook = await bosWorkbook();
    sayfaEkle(workbook, sayfaOpts('Sayfa1'));

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const headerSatirNo = BASLIK_SATIRLARI.length + 2;

    expect(worksheet.getRow(1).getCell(1).value).toBe('Test Raporu');
    expect(worksheet.getRow(2).getCell(1).value).toBe('Test Anaokulu');
    expect(worksheet.getRow(3).getCell(1).value).toBe('11.09.2026');
    expect(worksheet.getRow(headerSatirNo).getCell(1).value).toBe('Ad');
    expect(worksheet.getRow(headerSatirNo).getCell(1).font?.bold).toBe(true);
    expect(worksheet.views[0]).toMatchObject({ state: 'frozen', ySplit: headerSatirNo });
  });

  it('xlsxWorkbookOlustur çıktısının yapısı ÖNCEKİYLE AYNI (bosWorkbook+sayfaEkle bileşimi davranış-nötr)', async () => {
    const opts: XlsxIndirOpts<Satir> = { dosyaAdiGovdesi: 'test-rapor', ...sayfaOpts('Sayfa1', [{ ad: 'Ada' }]) };

    const dogrudan = await xlsxWorkbookOlustur(opts);
    const elle = await bosWorkbook();
    sayfaEkle(elle, opts);

    const s1 = await geriOku(dogrudan, 'Sayfa1');
    const s2 = await geriOku(elle, 'Sayfa1');

    const dataSatirNo = BASLIK_SATIRLARI.length + 3;
    expect(s1.getRow(dataSatirNo).getCell(1).value).toBe(s2.getRow(dataSatirNo).getCell(1).value);
    expect(s1.views[0]).toEqual(s2.views[0]);
    expect(dogrudan.worksheets).toHaveLength(1);
  });
});
