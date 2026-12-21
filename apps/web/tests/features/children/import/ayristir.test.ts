// G64 Dalga C (görev kartı C2) — apps/web/src/features/children/import/ayristir.ts
// testleri. GERÇEK exceljs ile workbook üretip `writeBuffer` → `new File([buf],
// 'x.xlsx')` ile jsdom'un File'ına çevrilir (task kartı C2 kanıt kalıbı).
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { IMPORT_ALANLAR, IMPORT_DOSYA_TAVAN_BYTE, IMPORT_SATIR_TAVAN } from '@shared/children-import';
import { dosyayiAyristir, etiketAnahtari } from '../../../../src/features/children/import/ayristir';
import { CHILDREN_METIN } from '../../../../src/features/children/messages';

const SAYFA_ADI = 'Öğrenciler';
const BASLIKLAR = IMPORT_ALANLAR.map((a) => CHILDREN_METIN.iceAktar.sutunlar[a]);
// spec §5 örnek satırıyla AYNI — 18 alanın (G88-B: servis/aidatPlani SONDA)
// TAMAMI dolu, geçerli bir satır.
const TAM_SATIR: (string | number)[] = [
  'Ayşe', 'Yılmaz', '15.03.2021', 'Kız', 'Lale',
  'Elif Yılmaz', '0500 000 00 01', 'veli1@ornek.test', 'Anne', 'Evet',
  'Mehmet Yılmaz', '0500 000 00 02', 'veli2@ornek.test', 'Baba', 'Evet',
  '1', 'Sabah Servisi', 'Aylık Aidat',
];

function workbookOlustur(basliklar: unknown[], satirlar: unknown[][]): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const sayfa = wb.addWorksheet(SAYFA_ADI);
  sayfa.addRow(basliklar);
  satirlar.forEach((s) => sayfa.addRow(s));
  return wb;
}

async function dosyaOlustur(wb: ExcelJS.Workbook, ad = 'x.xlsx'): Promise<File> {
  const buf = await wb.xlsx.writeBuffer();
  return new File([buf as unknown as BlobPart], ad);
}

describe('dosyayiAyristir', () => {
  it('tam şablon 2 satır → ok, index 2 ve 3, hücreler dolu', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR, TAM_SATIR]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar.map((s) => s.index)).toEqual([2, 3]);
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ayşe');
    expect(sonuc.satirlar[0].hucreler.soyad).toBe('Yılmaz');
    expect(sonuc.satirlar[0].hucreler.birincilVeli).toBe('1');
  });

  it('sütun sırası karışık olsa da doğru eşlenir', async () => {
    const basliklar = [...BASLIKLAR].reverse();
    const satir = [...TAM_SATIR].reverse();
    const wb = workbookOlustur(basliklar, [satir]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ayşe');
    expect(sonuc.satirlar[0].hucreler.veli2Yakinlik).toBe('Baba');
  });

  it("'Soyad' başlığı eksikse hata/sutunEksik, eksikBasliklar ['Soyad']", async () => {
    const basliklar = BASLIKLAR.filter((_, i) => IMPORT_ALANLAR[i] !== 'soyad');
    const satir = TAM_SATIR.filter((_, i) => IMPORT_ALANLAR[i] !== 'soyad');
    const wb = workbookOlustur(basliklar, [satir]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc).toEqual({ tur: 'hata', kod: 'sutunEksik', eksikBasliklar: [CHILDREN_METIN.iceAktar.sutunlar.soyad] });
  });

  it('tarih hücresi Date instance olarak okunur', async () => {
    const satir = [...TAM_SATIR];
    const wb = workbookOlustur(BASLIKLAR, [satir]);
    const sayfa = wb.getWorksheet(SAYFA_ADI)!;
    const dogumTarihiKolonu = IMPORT_ALANLAR.indexOf('dogumTarihi') + 1;
    sayfa.getRow(2).getCell(dogumTarihiKolonu).value = new Date(2021, 2, 15);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.dogumTarihi).toBeInstanceOf(Date);
  });

  it('formül hücresi {formula,result} → result değerini alır', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR]);
    const sayfa = wb.getWorksheet(SAYFA_ADI)!;
    const adKolonu = IMPORT_ALANLAR.indexOf('ad') + 1;
    sayfa.getRow(2).getCell(adKolonu).value = { formula: 'A2', result: 'Ali' } as unknown as ExcelJS.CellValue;
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ali');
  });

  it('zengin metin {richText} → birleşik metin', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR]);
    const sayfa = wb.getWorksheet(SAYFA_ADI)!;
    const adKolonu = IMPORT_ALANLAR.indexOf('ad') + 1;
    sayfa.getRow(2).getCell(adKolonu).value = { richText: [{ text: 'A' }, { text: 'li' }] } as unknown as ExcelJS.CellValue;
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ali');
  });

  it('hyperlink hücresi {text,hyperlink} → text değerini alır', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR]);
    const sayfa = wb.getWorksheet(SAYFA_ADI)!;
    const epostaKolonu = IMPORT_ALANLAR.indexOf('veli1Eposta') + 1;
    sayfa.getRow(2).getCell(epostaKolonu).value = { text: 'veli1@ornek.test', hyperlink: 'mailto:veli1@ornek.test' };
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.veli1Eposta).toBe('veli1@ornek.test');
  });

  it('tamamen boş ara satır atlanır (indeksler korunur)', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR, [], TAM_SATIR]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar.map((s) => s.index)).toEqual([2, 4]);
  });

  it('0 veri satırı → hata/bos', async () => {
    const wb = workbookOlustur(BASLIKLAR, []);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc).toEqual({ tur: 'hata', kod: 'bos' });
  });

  it('501 veri satırı → hata/tavanSatir', async () => {
    const satirlar = Array.from({ length: IMPORT_SATIR_TAVAN + 1 }, () => TAM_SATIR);
    const wb = workbookOlustur(BASLIKLAR, satirlar);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc).toEqual({ tur: 'hata', kod: 'tavanSatir' });
  }, 20000);

  it('dosya boyutu tavanı aşarsa hata/tavanBoyut', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR]);
    const dosya = await dosyaOlustur(wb);
    Object.defineProperty(dosya, 'size', { value: IMPORT_DOSYA_TAVAN_BYTE + 1 });
    const sonuc = await dosyayiAyristir(dosya);
    expect(sonuc).toEqual({ tur: 'hata', kod: 'tavanBoyut' });
  });

  it('bozuk bayt dizisi → hata/okunamadi', async () => {
    const dosya = new File([new Uint8Array([1, 2, 3, 4, 5])], 'bozuk.xlsx');
    const sonuc = await dosyayiAyristir(dosya);
    expect(sonuc).toEqual({ tur: 'hata', kod: 'okunamadi' });
  });

  // G88-B (K1) — servis/aidatPlani başlıkları varsa hücreleri dolar.
  it('18 başlıklı dosya → hücreler.servis/aidatPlani dolu', async () => {
    const wb = workbookOlustur(BASLIKLAR, [TAM_SATIR]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.servis).toBe('Sabah Servisi');
    expect(sonuc.satirlar[0].hucreler.aidatPlani).toBe('Aylık Aidat');
  });

  // G88-B (K1, GERİYE UYUM — kabul ölçütü) — eski (16 sütunlu, servis/
  // aidatPlani BAŞLIKSIZ) şablon dosyaları sutunEksik VERMEZ.
  it('NEGATİF — 16 başlıklı ESKİ dosya (servis/aidatPlani yok) → sutunEksik DEĞİL, tur ok, hücreler.servis/aidatPlani undefined', async () => {
    const eskiBasliklar = BASLIKLAR.filter((_, i) => !['servis', 'aidatPlani'].includes(IMPORT_ALANLAR[i]));
    const eskiSatir = TAM_SATIR.filter((_, i) => !['servis', 'aidatPlani'].includes(IMPORT_ALANLAR[i]));
    expect(eskiBasliklar).toHaveLength(16);
    const wb = workbookOlustur(eskiBasliklar, [eskiSatir]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ayşe');
    expect(sonuc.satirlar[0].hucreler.servis).toBeUndefined();
    expect(sonuc.satirlar[0].hucreler.aidatPlani).toBeUndefined();
  });

  // G88-B — hücre boş dize bırakılırsa hücreler.servis boş dize kalır (ham
  // hücre değeri AYNEN taşınır — boş→undefined dönüşümü satirDogrula/dogrula.ts
  // seviyesinde yapılır, ayristir.ts iş kuralı İÇERMEZ, dosya başı yorumu).
  it('servis hücresi boş dize bırakılırsa hücreler.servis boş dize kalır', async () => {
    const satir = [...TAM_SATIR];
    satir[16] = '';
    const wb = workbookOlustur(BASLIKLAR, [satir]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.servis).toBe('');
  });

  it("başlık '  ad ' / 'AD' etiketAnahtari ile eşleşir", async () => {
    const basliklar = BASLIKLAR.map((b, i) => {
      if (IMPORT_ALANLAR[i] === 'ad') return '  ad ';
      if (IMPORT_ALANLAR[i] === 'soyad') return 'SOYAD';
      return b;
    });
    const wb = workbookOlustur(basliklar, [TAM_SATIR]);
    const sonuc = await dosyayiAyristir(await dosyaOlustur(wb));
    expect(sonuc.tur).toBe('ok');
    if (sonuc.tur !== 'ok') return;
    expect(sonuc.satirlar[0].hucreler.ad).toBe('Ayşe');
    expect(sonuc.satirlar[0].hucreler.soyad).toBe('Yılmaz');
  });
});

describe('etiketAnahtari', () => {
  it('trim + Türkçe küçültme + harf sadeleştirme yapar (Ş/Ç/İ/Ğ/Ö/Ü hepsi normalize olur)', () => {
    expect(etiketAnahtari('  Öğüt ÇİĞ  ')).toBe(etiketAnahtari('öğüt çiğ'));
    expect(etiketAnahtari('KIZ')).toBe('kiz');
    expect(etiketAnahtari('Kız')).toBe('kiz');
    expect(etiketAnahtari('kiz')).toBe('kiz');
  });

  it('çoklu boşluğu tek boşluğa indirger', () => {
    expect(etiketAnahtari('Veli   1   Ad')).toBe('veli 1 ad');
  });
});
