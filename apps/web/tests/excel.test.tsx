import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import ExcelJS from 'exceljs';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// G19 Görev 15/16 — evrak-ozet.tsx/saglik-istatistik.tsx "Excel İndir"
// butonlarının ekran senaryoları da bu dosyaya eklenir (brief AYNEN).
// `xlsxIndir` yalnız İNDİRME UCUNU (Blob/URL.createObjectURL, jsdom'da
// kısıtlı) çağırır — burada MOCK'lanır, çağrı argümanları (kolon/satır
// üretimi) assert edilir. `xlsxWorkbookOlustur` yukarıdaki testler için
// GERÇEK kalır (importOriginal).
vi.mock('../src/lib/excel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/excel')>();
  return { ...actual, xlsxIndir: vi.fn() };
});

// G114 T6 (E1) — saglik-istatistik.tsx Excel çıktısından ÖNCE erişim kaydı RPC'sini
// (logHealthExport) çağırır; mock'lanmazsa gerçek supabase.rpc yerel API'ye gider ve çıktı hiç
// verilmez. Yalnız bu işlev mock'lanır; yemekhaneSatiri ve öbürleri GERÇEK kalır (importOriginal).
vi.mock('../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/features/health/api')>();
  return { ...actual, logHealthExport: vi.fn() };
});

import { xlsxWorkbookOlustur, xlsxIndir, workbookIndir, type XlsxIndirOpts } from '../src/lib/excel';
import { Toaster } from '../src/components/ui/toast';
import { EvrakOzet } from '../src/features/documents/components/evrak-ozet';
import { DOCUMENTS_METIN } from '../src/features/documents/messages';
import { enBuyukGecikmeGun, enYakinSonTarih, istanbulBugun } from '../src/features/documents/gecikme';
import type { DocumentMatrixRow, DocumentComplianceOzet, DocumentBelgeHucresi } from '../src/features/documents/api';
import { DOCUMENT_TYPE_SLUGS } from '@shared/documents';
import { SaglikIstatistik } from '../src/features/health/components/saglik-istatistik';
import { HEALTH_METIN } from '../src/features/health/messages';
import { logHealthExport, type HealthProfileListRow } from '../src/features/health/api';

const mockedXlsxIndir = vi.mocked(xlsxIndir);
const mockedLogHealthExport = vi.mocked(logHealthExport);

// Ekran senaryoları (aşağıda) her testte `mock.calls[0]`ı KENDİ tıklamasına
// bakar — testler arası birikmiş çağrıları temizler (xlsxWorkbookOlustur
// testleri bu mock'u hiç kullanmadığından etkilenmez). Erişim kaydı mock'u her
// testte BAŞARILI sıfırlanır; reddedilme senaryoları kendi `mockRejectedValueOnce`ını kurar.
beforeEach(() => {
  mockedXlsxIndir.mockClear();
  mockedLogHealthExport.mockReset();
  mockedLogHealthExport.mockResolvedValue(undefined);
});

// G19 Görev 14 — exceljs xlsx indirme yardımcısı testleri. lib/excel.ts exceljs'i
// yalnız dinamik import ile yükler; bu testler workbook'u writeBuffer → exceljs
// ile GERİ OKUYARAK doğrular (Blob/URL.createObjectURL jsdom'da kısıtlı olduğundan
// xlsxIndir'in kendisi burada test edilmez — Görev 15/16'nın entegrasyonunda ele
// alınır).

const BASLIK_SATIRLARI = ['Test Raporu', 'Test Anaokulu', 'Filtre: hepsi', '11.08.2026'];

async function geriOku(workbook: ExcelJS.Workbook, sayfaAdi: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const okunan = new ExcelJS.Workbook();
  await okunan.xlsx.load(buffer as unknown as ArrayBuffer);
  const worksheet = okunan.getWorksheet(sayfaAdi);
  if (!worksheet) throw new Error('sayfa bulunamadı');
  return worksheet;
}

describe('xlsxWorkbookOlustur', () => {
  it('sayı hücresi number tipinde ve Excel içinde toplanabilir', async () => {
    interface Satir {
      tutar: number;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tutar', tip: 'sayi', deger: (s) => s.tutar }],
      satirlar: [{ tutar: 12345.67 }, { tutar: 1000 }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const basliktanSonrakiSatir = BASLIK_SATIRLARI.length + 2; // 1 boş + 1 header
    const v1 = worksheet.getRow(basliktanSonrakiSatir + 1).getCell(1).value;
    const v2 = worksheet.getRow(basliktanSonrakiSatir + 2).getCell(1).value;

    expect(typeof v1).toBe('number');
    expect(typeof v2).toBe('number');
    expect((v1 as number) + (v2 as number)).toBeCloseTo(13345.67, 2);
  });

  it('tarih hücresi Date instance olarak yazılır, numFmt dd.mm.yyyy', async () => {
    interface Satir {
      tarih: Date;
    }
    const tarih = new Date(2026, 7, 11); // 11 Ağustos 2026
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tarih', tip: 'tarih', deger: (s) => s.tarih }],
      satirlar: [{ tarih }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const dataSatirNo = BASLIK_SATIRLARI.length + 3; // baslik(N)+bos(1)+header(1)+1
    const hucre = worksheet.getRow(dataSatirNo).getCell(1);

    expect(hucre.value).toBeInstanceOf(Date);
    expect(hucre.numFmt).toBe('dd.mm.yyyy');
  });

  it('"=1+1" metin değeri formüle çevrilmez (formül-enjeksiyon koruması)', async () => {
    interface Satir {
      not: string;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Not', tip: 'metin', deger: (s) => s.not }],
      satirlar: [{ not: '=1+1' }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const dataSatirNo = BASLIK_SATIRLARI.length + 3;
    const hucre = worksheet.getRow(dataSatirNo).getCell(1);

    expect(hucre.value).toBe('=1+1');
    expect(hucre.formula).toBeFalsy();
    expect(
      typeof hucre.value === 'object' && hucre.value !== null
        ? (hucre.value as { formula?: string }).formula
        : undefined,
    ).toBeUndefined();
  });

  it('Türkçe karakterler bozulmadan geri okunur', async () => {
    interface Satir {
      ad: string;
    }
    const metin = 'Şişli İlkokulu — Çağrı Öğüt, Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü';
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Ad', tip: 'metin', deger: (s) => s.ad }],
      satirlar: [{ ad: metin }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const dataSatirNo = BASLIK_SATIRLARI.length + 3;
    const hucre = worksheet.getRow(dataSatirNo).getCell(1);

    expect(hucre.value).toBe(metin);
  });

  it('tablo başlık satırı dondurulur (frozen view, doğru ySplit)', async () => {
    interface Satir {
      ad: string;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Ad', tip: 'metin', deger: (s) => s.ad }],
      satirlar: [{ ad: 'x' }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const beklenenYSplit = BASLIK_SATIRLARI.length + 2; // N başlık + 1 boş + header = header satır no

    expect(worksheet.views[0]).toMatchObject({ state: 'frozen', ySplit: beklenenYSplit });
  });

  it('genişlik: uzun içerikli kolon kısa içerikliden büyük; 60 üstü kısıtlanır', async () => {
    interface Satir {
      uzun: string;
      kisa: string;
    }
    const uzunMetin = 'a'.repeat(80);
    const kisaMetin = 'ab';
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [
        { baslik: 'Uzun', tip: 'metin', deger: (s) => s.uzun },
        { baslik: 'Kısa', tip: 'metin', deger: (s) => s.kisa },
      ],
      satirlar: [{ uzun: uzunMetin, kisa: kisaMetin }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const uzunGenislik = worksheet.getColumn(1).width ?? 0;
    const kisaGenislik = worksheet.getColumn(2).width ?? 0;

    expect(uzunGenislik).toBeGreaterThan(kisaGenislik);
    expect(uzunGenislik).toBe(60);
    expect(kisaGenislik).toBe(10);
  });

  it('sabit genislik verilmişse 10-60 aralığına kıstırılır', async () => {
    interface Satir {
      ad: string;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [
        { baslik: 'Çok Dar', tip: 'metin', deger: (s) => s.ad, genislik: 2 },
        { baslik: 'Çok Geniş', tip: 'metin', deger: (s) => s.ad, genislik: 200 },
      ],
      satirlar: [{ ad: 'x' }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    expect(worksheet.getColumn(1).width).toBe(10);
    expect(worksheet.getColumn(2).width).toBe(60);
  });

  it('null değer boş hücre üretir', async () => {
    interface Satir {
      ad: string | null;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Ad', tip: 'metin', deger: (s) => s.ad }],
      satirlar: [{ ad: null }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const dataSatirNo = BASLIK_SATIRLARI.length + 3;
    expect(worksheet.getRow(dataSatirNo).getCell(1).value).toBeNull();
  });

  it('tablo başlık hücreleri kalın yazılır', async () => {
    interface Satir {
      ad: string;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Ad', tip: 'metin', deger: (s) => s.ad }],
      satirlar: [{ ad: 'x' }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const headerSatirNo = BASLIK_SATIRLARI.length + 2;
    expect(worksheet.getRow(headerSatirNo).getCell(1).font?.bold).toBe(true);
  });

  it('sayı hücresi tam sayıda #,##0, ondalıkta #,##0.00 numFmt alır (K-G109-7)', async () => {
    interface Satir {
      n: number;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Sayı', tip: 'sayi', deger: (s) => s.n }],
      satirlar: [{ n: 4500 }, { n: 3200.5 }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const ilk = BASLIK_SATIRLARI.length + 3; // baslik(N)+bos(1)+header(1)+1
    expect(worksheet.getRow(ilk).getCell(1).numFmt).toBe('#,##0');
    expect(worksheet.getRow(ilk + 1).getCell(1).numFmt).toBe('#,##0.00');
  });

  it("'para' hücresi number tipinde ve numFmt #,##0.00 (K-G109-7)", async () => {
    interface Satir {
      tutar: number;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tutar', tip: 'para', deger: (s) => s.tutar }],
      satirlar: [{ tutar: 1250 }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const hucre = worksheet.getRow(BASLIK_SATIRLARI.length + 3).getCell(1);
    expect(typeof hucre.value).toBe('number');
    expect(hucre.numFmt).toBe('#,##0.00');
  });

  it("'para' kolonunda null değer boş hücre kalır", async () => {
    interface Satir {
      tutar: number | null;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tutar', tip: 'para', deger: (s) => s.tutar }],
      satirlar: [{ tutar: null }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const hucre = worksheet.getRow(BASLIK_SATIRLARI.length + 3).getCell(1);
    expect(hucre.value === null || hucre.value === undefined).toBe(true);
  });

  it("'para' kolonunun genişliği biçimlenmiş uzunluğa göre ölçülür (1.250.000,00 sığar)", async () => {
    interface Satir {
      tutar: number;
    }
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tutar', tip: 'para', deger: (s) => s.tutar }],
      satirlar: [{ tutar: 1250000 }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    expect(worksheet.getColumn(1).width ?? 0).toBeGreaterThanOrEqual(12);
  });
});

// G99-H H1 — tarih hücresi İSTANBUL takvim günü. exceljs seri tarihi UTC'den
// hesaplar (25569 + getTime / 86400000); `timestamptz` kolonları zaman damgalı
// Date verir ve İstanbul'da 00:00-03:00 arasındaki an dönüşümsüz yazılırsa Excel'de
// BİR GÜN ÖNCE görünür. `lib/excel.ts` her tarih hücresini İstanbul takvim
// gününün UTC gece yarısına çevirir; saf tarih (UTC gece yarısı) girdisi
// DEĞİŞMEZ. Beklenen değerler yalnız `Date.UTC(...)` sabitidir, girdiler yalnız
// Z sonekli ya da yalnız-tarihli ISO dizgesidir: yerel kurucu ve yerel getter
// YOK, test makinenin saat diliminden bağımsızdır.
describe('xlsxWorkbookOlustur — tarih hücresi İstanbul takvim günü (G99-H)', () => {
  interface Satir {
    tarih: Date | null;
  }

  async function tarihHucreDegeri(tarih: Date | null) {
    const workbook = await xlsxWorkbookOlustur<Satir>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tarih', tip: 'tarih', deger: (s) => s.tarih }],
      satirlar: [{ tarih }],
    });

    const worksheet = await geriOku(workbook, 'Sayfa1');
    const dataSatirNo = BASLIK_SATIRLARI.length + 3; // baslik(N)+bos(1)+header(1)+1
    return worksheet.getRow(dataSatirNo).getCell(1).value;
  }

  it('İstanbul gece yarısından sonraki an (22:30Z) İstanbul gününe yazılır: 02.10.2026', async () => {
    const deger = await tarihHucreDegeri(new Date('2026-10-01T22:30:00Z')); // İstanbul 02.10.2026 01:30

    expect(deger).toBeInstanceOf(Date);
    expect((deger as Date).getTime()).toBe(Date.UTC(2026, 9, 2));
  });

  it('İstanbul gün sonu (20:59:59.999Z) aynı İstanbul gününde kalır: 01.10.2026', async () => {
    const deger = await tarihHucreDegeri(new Date('2026-10-01T20:59:59.999Z')); // İstanbul 01.10.2026 23:59:59.999

    expect(deger).toBeInstanceOf(Date);
    expect((deger as Date).getTime()).toBe(Date.UTC(2026, 9, 1));
  });

  it('saf tarih (UTC gece yarısı) DEĞİŞMEDEN yazılır: 01.10.2026', async () => {
    const deger = await tarihHucreDegeri(new Date('2026-10-01'));

    expect(deger).toBeInstanceOf(Date);
    expect((deger as Date).getTime()).toBe(Date.UTC(2026, 9, 1));
  });

  it('null tarih boş hücre üretir', async () => {
    const deger = await tarihHucreDegeri(null);

    expect(deger).toBeNull();
  });
});

// G99-I I2 — `workbookIndir` dosya adının tarihi İSTANBUL takvim günüdür: indirme anı
// İstanbul'da 00:00-03:00 arasındaysa UTC günü bir geride kalırdı. jsdom'da Blob/
// URL.createObjectURL ve bağlantı tıklaması kısıtlıdır; indirme ucu spy'larla aşılır.
// `workbookIndir` yukarıdaki vi.mock'ta
// `...actual` ile yayıldığı için GERÇEK fonksiyondur. Sahte saat YALNIZ `Date`i sahteler
// (`toFake: ['Date']`): varsayılan `vi.useFakeTimers()` setImmediate dahil TÜM
// zamanlayıcıları sahteler; exceljs writeBuffer → JSZip generateAsync ise setImmediate'e
// dayanır ve test zaman aşımına kadar asılı kalırdı. Beklenen dosya adları SABİT dizgedir,
// girdiler yalnız Z sonekli ISO dizgesidir: test makinenin saat diliminden bağımsızdır.
describe('workbookIndir — dosya adı İstanbul takvim günü (G99-I)', () => {
  function indirmeUclariniTaklitEt() {
    return {
      createUrlSpy: vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sahte-url'),
      revokeUrlSpy: vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {}),
      clickSpy: vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {}),
    };
  }

  let spylar: ReturnType<typeof indirmeUclariniTaklitEt>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    spylar = indirmeUclariniTaklitEt();
  });

  afterEach(() => {
    vi.useRealTimers();
    spylar.createUrlSpy.mockRestore();
    spylar.revokeUrlSpy.mockRestore();
    spylar.clickSpy.mockRestore();
  });

  // Saati `an`a kurar, gerçek exceljs workbook'unu GERÇEK `workbookIndir` ile "indirir" ve
  // tıklanan bağlantıyı döner (`download` özniteliği dosya adıdır).
  async function indirilenBaglanti(an: Date): Promise<HTMLAnchorElement> {
    vi.setSystemTime(an);
    const workbook = await xlsxWorkbookOlustur<{ tutar: number }>({
      dosyaAdiGovdesi: 'test-rapor',
      sayfaAdi: 'Sayfa1',
      baslikSatirlari: BASLIK_SATIRLARI,
      kolonlar: [{ baslik: 'Tutar', tip: 'sayi', deger: (s) => s.tutar }],
      satirlar: [{ tutar: 1 }],
    });
    await workbookIndir(workbook, 'test-rapor');
    return spylar.clickSpy.mock.contexts[0] as HTMLAnchorElement;
  }

  it('İstanbul gece yarısından sonraki an (22:30Z) İstanbul gününü adlandırır: _2026-10-02', async () => {
    const link = await indirilenBaglanti(new Date('2026-10-01T22:30:00Z')); // İstanbul 02.10.2026 01:30

    expect(link.download).toBe('test-rapor_2026-10-02.xlsx');
    expect(spylar.clickSpy).toHaveBeenCalledTimes(1);
    expect(spylar.createUrlSpy).toHaveBeenCalledTimes(1);
    expect(spylar.revokeUrlSpy).toHaveBeenCalledWith('blob:sahte-url');
  });

  it('yıl geçişi: 31.12.2026 21:30Z (İstanbul 01.01.2027) yeni yılın gününü adlandırır: _2027-01-01', async () => {
    const link = await indirilenBaglanti(new Date('2026-12-31T21:30:00Z')); // İstanbul 01.01.2027 00:30

    expect(link.download).toBe('test-rapor_2027-01-01.xlsx');
  });

  // DEĞİŞİKLİKTEN ÖNCE DE YEŞİL — kırmızı-önce iddiası DEĞİL; aşırı kaydırmaya karşı
  // regresyon bekçisi: İstanbul gün sonu (20:59:59.999Z) aynı İstanbul gününde kalır.
  it('İstanbul gün sonu (20:59:59.999Z) aynı İstanbul gününde kalır: _2026-10-01', async () => {
    const link = await indirilenBaglanti(new Date('2026-10-01T20:59:59.999Z')); // İstanbul 01.10.2026 23:59:59.999

    expect(link.download).toBe('test-rapor_2026-10-01.xlsx');
  });
});

// ════════════════════════════════════════════════════════════════════
// G19 Görev 15/16 — ekran senaryoları: EvrakOzet ("Excel İndir") ve
// SaglikIstatistik ("Excel İndir"). `xlsxIndir` yukarıda MOCK'landı; burada
// bileşen render edilip buton tıklanır, mock'a geçen argümanlar (kolon
// başlıkları/tipleri, satır kümesi, dosya adı, başlık satırlarındaki filtre
// özeti) assert edilir — indirme UCU (Blob/URL) test edilMEZ (Görev 14'ün
// notu AYNEN, jsdom kısıtı).
// ════════════════════════════════════════════════════════════════════

// G45 E13 (Görev 10) — belge etiketleri artık VERİDEN gelir; DOCUMENT_TYPE_
// SLUGS (9 slug) yalnız fikstür ÜRETİMİ için kullanılır (brief'in "beş test
// dosyası fikstür olarak kullanmaya devam edecek" listesi AYNEN). `ozet`
// artık RPC'de hazır hesaplanır (Görev 4 sözleşmesi) — EvrakOzet bir daha
// `rows`'tan istemcide hesap YAPMAZ, doğrudan `ozet` prop'u alır.
function belgeFixture(docType: string, sira: number, tamam: boolean): DocumentBelgeHucresi {
  return {
    docType,
    etiket: docType,
    kisaEtiket: docType,
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira,
    gerekli: true,
    durum: tamam ? 'teslim_edildi' : 'bekleniyor',
    eksik: !tamam,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: tamam ? '2025-09-01' : null,
    notMetni: null,
    dosyaVar: tamam,
  };
}

function belgelerFixture(tamamSlugs: string[] = []): DocumentBelgeHucresi[] {
  return DOCUMENT_TYPE_SLUGS.map((slug, i) => belgeFixture(slug, i, tamamSlugs.includes(slug)));
}

function evrakSatir(overrides: Partial<DocumentMatrixRow> = {}): DocumentMatrixRow {
  const belgeler = overrides.belgeler ?? belgelerFixture();
  const eksikSayisi = belgeler.filter((b) => b.eksik).length;
  return {
    childId: 'child-1',
    ad: 'Ada',
    soyad: 'Yılmaz',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: null,
    specialEducation: false,
    gerekliSayisi: belgeler.length,
    tamamSayisi: belgeler.length - eksikSayisi,
    eksikSayisi,
    gecikenSayisi: 0,
    belgeler,
    guardianName: 'Ayşe Yılmaz',
    guardianPhone: '5551234567',
    ...overrides,
  };
}

const OZET_FIXTURE: DocumentComplianceOzet = { toplam: 2, eksiksiz: 1, eksik: 1, geciken: 0, oran: 0.5 };

describe('EvrakOzet — "Excel İndir" butonu', () => {
  it('kolon başlıkları/tipleri doğru; yalnız FİLTRELİ+eksik-belgeli satırlar; dosya adı + filtre özeti', async () => {
    const eksik = evrakSatir({ childId: 'c2', ad: 'Eksik', belgeler: belgelerFixture(['anne-foto']) });
    const user = userEvent.setup();
    render(
      <EvrakOzet
        ozet={OZET_FIXTURE}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[eksik]}
        filtreOzeti="Filtreler: Durum=Eksik"
      />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    expect(mockedXlsxIndir).toHaveBeenCalledTimes(1);
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;

    expect(opts.dosyaAdiGovdesi).toBe('evrak-raporu');
    expect(opts.sayfaAdi).toBe(DOCUMENTS_METIN.excelRapor.sayfaAdi);
    expect(opts.baslikSatirlari).toContain('Filtreler: Durum=Eksik');
    // G45 E13 — "Grup" kolonu KALDIRILDI (veri kaynağı yok). G45 Faz 2
    // Görev 6 — durum/son tarih/gecikme günü kolonları eklendi (spec §6.1).
    expect(opts.kolonlar.map((k) => k.baslik)).toEqual([
      DOCUMENTS_METIN.raporYazdir.thAd,
      DOCUMENTS_METIN.excelRapor.kolonEksikSayisi,
      DOCUMENTS_METIN.excelRapor.kolonEksikListesi,
      DOCUMENTS_METIN.excelRapor.kolonDurum,
      DOCUMENTS_METIN.excelRapor.kolonSonTarih,
      DOCUMENTS_METIN.excelRapor.kolonGecikmeGun,
    ]);
    expect(opts.satirlar).toHaveLength(1);

    const [ad, eksikSayisi, eksikListesi, durum, sonTarih, gecikmeGun] = opts.kolonlar;
    expect(ad.tip).toBe('metin');
    expect(ad.deger(opts.satirlar[0])).toBe('Eksik Yılmaz');
    expect(eksikSayisi.tip).toBe('sayi');
    expect(eksikSayisi.deger(opts.satirlar[0])).toBe(8); // 9 belgeden yalnız anne-foto teslim
    expect(eksikListesi.tip).toBe('metin');
    expect(typeof eksikListesi.deger(opts.satirlar[0])).toBe('string');

    // G45 Faz 2 Görev 6 — üç yeni kolon. Fikstürdeki 8 eksik belgenin
    // TAMAMI 'bekleniyor' (yalnız anne-foto teslim edilmiş); hepsinin
    // sonTarih'i AYNI sabit '2026-01-01' (belgeFixture), hiçbiri `geciken`
    // DEĞİL — bu yüzden gecikme günü 0 beklenir (SQL'in `geciken` bayrağı
    // TEK doğru kaynak, tarih burada YENİDEN yorumlanmaz).
    expect(durum.tip).toBe('metin');
    expect(durum.deger(opts.satirlar[0])).toBe(Array(8).fill(DOCUMENTS_METIN.durumEtiketi.bekleniyor).join(', '));
    // K-G109-13 (Koşu 0 F2) — "son tarih" sütunu gerçek bir TARİH hücresidir (eski I-2
    // çözümü dd.MM.yyyy METNİ yazıyordu): Excel'de sıralama ve süzme tarih gibi çalışır.
    // Fikstürdeki '2026-01-01' için değer UTC gece yarısı bir Date'tir; kurucu `Z`li
    // olduğundan her saat diliminde aynı anı verir, bu dosyada saat dilimi pini gerekmez
    // (saat dilimi pinli bekçi: tests/features/documents/evrak-excel-kolonlari.test.ts).
    expect(sonTarih.tip).toBe('tarih');
    const sonTarihDegeri = sonTarih.deger(opts.satirlar[0]);
    expect(sonTarihDegeri).toBeInstanceOf(Date);
    expect((sonTarihDegeri as Date).getTime()).toBe(Date.UTC(2026, 0, 1));
    expect(gecikmeGun.tip).toBe('sayi');
    expect(gecikmeGun.deger(opts.satirlar[0])).toBe(0);
  });

  // K-G109-13 (Koşu 0 F2) — enYakinSonTarih null dönerse (hiçbir eksik belgenin son
  // tarihi yoksa) "son tarih" sütunu BOŞ hücre verir: deger null döner. Eski P4
  // kararındaki raporYazdir.belirtilmemis metni tarih sütununa karışık metin katıp Excel
  // sıralamasını ve süzmesini bozardı; "null" dizesi de hiçbir zaman yazılmaz. Hücrenin
  // gerçekten boş olduğu, yakalanan opts'u GERÇEK workbook'a verip geri okuyarak da
  // ölçülür (M3 kalıbı); ölçülen satır ve sütunun doğruluğu önce kanıtlanır, yoksa
  // yanlış hücrede boşluk ölçmek her zaman geçerdi.
  it('K-G109-13: hiç son tarihi olmayan öğrencide "son tarih" kolonu boş hücre (null) verir', async () => {
    const sonTarihsizBelgeler = belgelerFixture().map((b) => ({ ...b, sonTarih: null }));
    const eksik = evrakSatir({ childId: 'c4', ad: 'Tarihsiz', belgeler: sonTarihsizBelgeler });
    const user = userEvent.setup();
    render(
      <EvrakOzet ozet={OZET_FIXTURE} orgAdi="Demo Anaokulu" filtreliSatirlar={[eksik]} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    const sonTarihKolonNo = opts.kolonlar.findIndex((k) => k.baslik === DOCUMENTS_METIN.excelRapor.kolonSonTarih) + 1;
    expect(sonTarihKolonNo).toBeGreaterThan(0);
    expect(opts.kolonlar[sonTarihKolonNo - 1].deger(opts.satirlar[0])).toBeNull();

    const workbook = await xlsxWorkbookOlustur(opts);
    const worksheet = await geriOku(workbook, opts.sayfaAdi);
    const baslikSatirNo = opts.baslikSatirlari.length + 2; // başlık satırları + 1 boş satır + tablo başlığı
    const veriSatirNo = baslikSatirNo + 1;
    const sonTarihHucresi = (satirNo: number) => worksheet.getRow(satirNo).getCell(sonTarihKolonNo).value;
    expect(sonTarihHucresi(baslikSatirNo)).toBe(DOCUMENTS_METIN.excelRapor.kolonSonTarih);
    expect(worksheet.getRow(veriSatirNo).getCell(1).value).toBe('Tarihsiz Yılmaz');
    expect(sonTarihHucresi(veriSatirNo)).toBeNull();
  });

  it('filtre yoksa (filtreOzeti null) başlık satırlarında "Filtre yok — tam liste" olur', async () => {
    const eksik = evrakSatir();
    const user = userEvent.setup();
    render(<EvrakOzet ozet={OZET_FIXTURE} orgAdi="Demo Anaokulu" filtreliSatirlar={[eksik]} filtreOzeti={null} />);

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect(opts.baslikSatirlari).toContain(DOCUMENTS_METIN.filtreOzeti.yok);
  });

  // Düzeltme turu 1 (M3) — mock'tan yakalanan opts'u GERÇEK
  // `xlsxWorkbookOlustur`a verip `geriOku()` ile uçtan uca doğrular: sayfa
  // adı geçerli mi (exceljs kendisi de 31 karakter/yasak karakter kısıtını
  // `addWorksheet` sırasında fırlatarak doğrular) + başlık satırları (rapor
  // adı/orgAdi/filtre özeti/tarih) beklenen sırada mı.
  it('yakalanan opts GERÇEK workbook üretir; sayfa adı + başlık satırları doğru (M3)', async () => {
    const eksik = evrakSatir();
    const user = userEvent.setup();
    render(
      <EvrakOzet
        ozet={OZET_FIXTURE}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[eksik]}
        filtreOzeti="Filtreler: Durum=Eksik"
      />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect(opts.sayfaAdi.length).toBeLessThanOrEqual(31);

    const workbook = await xlsxWorkbookOlustur(opts);
    const worksheet = await geriOku(workbook, opts.sayfaAdi);

    expect(worksheet.getRow(1).getCell(1).value).toBe(DOCUMENTS_METIN.raporYazdir.baslik);
    expect(worksheet.getRow(2).getCell(1).value).toBe('Demo Anaokulu');
    expect(worksheet.getRow(3).getCell(1).value).toBe('Filtreler: Durum=Eksik');
    expect(String(worksheet.getRow(4).getCell(1).value)).toContain('Oluşturulma Tarihi:');
  });

  // G20 Faz 5C — çok kampüslü okulda kampusEtiketi prop'u verilirse
  // baslikSatirlari'na orgAdi'dan HEMEN SONRA, filtreOzeti'nden ÖNCE tek bir
  // satır eklenir (satır bazlı Excel KOLONU YOK — kart açık gereği, yalnız
  // ÜST BİLGİ satırı).
  it('kampusEtiketi verilirse başlık satırlarına orgAdi ile filtreOzeti ARASINA tek satır eklenir (G20 Faz 5C)', async () => {
    const eksik = evrakSatir();
    const user = userEvent.setup();
    render(
      <EvrakOzet
        ozet={OZET_FIXTURE}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[eksik]}
        filtreOzeti="Filtreler: Durum=Eksik"
        kampusEtiketi="Bahçelievler"
      />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    const workbook = await xlsxWorkbookOlustur(opts);
    const worksheet = await geriOku(workbook, opts.sayfaAdi);

    expect(worksheet.getRow(1).getCell(1).value).toBe(DOCUMENTS_METIN.raporYazdir.baslik);
    expect(worksheet.getRow(2).getCell(1).value).toBe('Demo Anaokulu');
    expect(worksheet.getRow(3).getCell(1).value).toBe('Bahçelievler');
    expect(worksheet.getRow(4).getCell(1).value).toBe('Filtreler: Durum=Eksik');
    expect(String(worksheet.getRow(5).getCell(1).value)).toContain('Oluşturulma Tarihi:');
  });

  // Düzeltme turu 1 (I1) — önceden `void xlsxIndir(...)` hatayı SESSİZCE
  // yutuyordu; artık catch bloğu hata toast'ı gösteriyor.
  it('xlsxIndir başarısız olursa hata toast\'ı gösterir (I1)', async () => {
    const eksik = evrakSatir();
    mockedXlsxIndir.mockRejectedValueOnce(new Error('network'));
    const user = userEvent.setup();
    render(
      <>
        <Toaster />
        <EvrakOzet ozet={OZET_FIXTURE} orgAdi="Demo Anaokulu" filtreliSatirlar={[eksik]} filtreOzeti={null} />
      </>,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.excelButon }));

    expect(await screen.findByText(DOCUMENTS_METIN.ozet.excelHata)).toBeInTheDocument();
  });
});

// G45 Faz 2 Görev 6 — features/documents/gecikme.ts'in kendisi (Excel/
// tebligat/matris rozetinin TEK kaynağı). Tarihler `istanbulBugun()`'ün
// KENDİSİNDEN türetilir (Date.now() + sabit gün ofseti yerine) — böylece
// test her çalıştığında GERÇEK "bugün" ile birebir aynı referans noktasını
// kullanır, gün sınırı (Europe/Istanbul UTC+3 / test makinesinin saat
// dilimi farkı) kaynaklı kırılganlık YOK.
describe('features/documents/gecikme.ts', () => {
  function gunOnce(gun: number): string {
    const tarih = new Date(istanbulBugun().getTime() - gun * 86_400_000);
    return tarih.toISOString().slice(0, 10);
  }

  it('enYakinSonTarih — birden fazla eksik belgeden EN YAKIN (en küçük) tarihi seçer', () => {
    const eksikler = [
      { ...belgeFixture('a', 0, false), sonTarih: gunOnce(-30) }, // 30 gün sonra
      { ...belgeFixture('b', 1, false), sonTarih: gunOnce(-5) }, // 5 gün sonra — en yakın
      { ...belgeFixture('c', 2, false), sonTarih: null }, // sonTarihsiz — elenir
    ];
    expect(enYakinSonTarih(eksikler)).toBe(gunOnce(-5));
  });

  it('enYakinSonTarih — hiçbir eksik belgenin sonTarih\'i yoksa null döner', () => {
    const eksikler = [{ ...belgeFixture('a', 0, false), sonTarih: null }];
    expect(enYakinSonTarih(eksikler)).toBeNull();
  });

  // Mutasyon kanıtı (brief Adım 4) — `enBuyukGecikmeGun` içindeki
  // `if (!d.geciken || !d.sonTarih) return enBuyuk;` satırı `if (!d.sonTarih)
  // return enBuyuk;` olarak mutasyona uğratılırsa (Görev raporunda ampirik
  // olarak doğrulandı), `geciken=false` ama sonTarih'i GEÇMİŞTE olan belge de
  // (aslında SQL'in "henüz gecikmedi" dediği bir belge) sayıma girer ve daha
  // BÜYÜK bir gün sayısı döner — bu test TAM O senaryoyu kurar: iki belge,
  // biri gerçekten geciken (10 gün) biri geciken=false ama sonTarih'i daha
  // eski (25 gün). Doğru davranış SADECE gerçekten geciken olanı sayar (10).
  it('enBuyukGecikmeGun — YALNIZ geciken=true belgeleri sayar (SQL bayrağı yeniden yorumlanmaz)', () => {
    const gercektenGeciken = { ...belgeFixture('a', 0, false), geciken: true, sonTarih: gunOnce(10) };
    const gecikenDegilAmaTarihiEski = { ...belgeFixture('b', 1, false), geciken: false, sonTarih: gunOnce(25) };
    expect(enBuyukGecikmeGun([gercektenGeciken, gecikenDegilAmaTarihiEski])).toBe(10);
  });

  it('enBuyukGecikmeGun — hiç geciken yoksa 0 döner', () => {
    const eksikler = [{ ...belgeFixture('a', 0, false), geciken: false, sonTarih: gunOnce(10) }];
    expect(enBuyukGecikmeGun(eksikler)).toBe(0);
  });

  it('enBuyukGecikmeGun — geciken belgeler arasından EN BÜYÜK gün sayısını döner', () => {
    const eksikler = [
      { ...belgeFixture('a', 0, false), geciken: true, sonTarih: gunOnce(3) },
      { ...belgeFixture('b', 1, false), geciken: true, sonTarih: gunOnce(15) },
    ];
    expect(enBuyukGecikmeGun(eksikler)).toBe(15);
  });
});

function saglikSatir(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
  return {
    childId: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    shift: 'sabah',
    bloodType: null,
    allergies: null,
    allergyNotes: null,
    illnesses: null,
    dietNotes: null,
    medicationNotes: null,
    emergencyNotes: null,
    specialCondition: null,
    rizaVar: true,
    ...overrides,
  };
}

describe('SaglikIstatistik — "Excel İndir" butonu', () => {
  it('kolon başlıkları/tipleri doğru; yalnız FİLTRELİ+sorunlu satırlar; dosya adı + filtre özeti', async () => {
    const alerjili = saglikSatir({ childId: 'c1', firstName: 'Alerjili', allergies: ['sut'] });
    const saglikli = saglikSatir({ childId: 'c2', firstName: 'Saglikli' });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[alerjili, saglikli]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[alerjili, saglikli]}
        filtreOzeti="Filtreler: Arama=ali"
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    // Erişim kaydı (await) xlsxIndir'i bir mikro-görev geciktirir: çağrı beklenir, iddia gevşetilmez.
    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;

    expect(opts.dosyaAdiGovdesi).toBe('saglik-listesi');
    expect(opts.sayfaAdi).toBe(HEALTH_METIN.istatistik.belgeAdi);
    expect(opts.baslikSatirlari).toContain('Filtreler: Arama=ali');
    // Düzeltme turu 1 (M2) — Ad/Grup/Alerji/Diyet başlıkları artık
    // YemekhaneRaporu'nun `yazdirRapor.th*` anahtarlarının TEK KAYNAK
    // kullanımı (ayrı excelRapor.kolon* anahtarları SİLİNDİ — etiket
    // ikiziydi). G19 Karar 3 (2026-08-11) — Şube İSTİSNASI da ORTADAN
    // KALKTI: `thSube` "Şube Sorumlusu"dan "Şube"ye düzeltildi, eski
    // `excelRapor.kolonSube` (gereksiz ikiz) SİLİNDİ — Şube de artık
    // doğrudan `thSube`yi kullanır (bkz. saglik-istatistik.tsx). G114 T6 (E1) —
    // mutfak çıktısı YALNIZ alerji + diyet taşır: kronik rahatsızlık ve diğer
    // özel koşul sütunları KALKTI (beş sütun).
    expect(opts.kolonlar.map((k) => k.baslik)).toEqual([
      HEALTH_METIN.yazdirRapor.thAd,
      HEALTH_METIN.yazdirRapor.thGrup,
      HEALTH_METIN.yazdirRapor.thSube,
      HEALTH_METIN.yazdirRapor.thAlerji,
      HEALTH_METIN.yazdirRapor.thDiyet,
    ]);
    opts.kolonlar.forEach((k) => expect(k.tip).toBe('metin'));
    // "Saglikli" (alerji ve diyet notu yok) filtreliSatirlar'da var ama mutfak çıktısına girmez.
    expect(opts.satirlar).toHaveLength(1);

    const adKolonu = opts.kolonlar.find((k) => k.baslik === HEALTH_METIN.yazdirRapor.thAd)!;
    expect(adKolonu.deger(opts.satirlar[0])).toBe('Alerjili Yılmaz');
    const alerjiKolonu = opts.kolonlar.find((k) => k.baslik === HEALTH_METIN.yazdirRapor.thAlerji)!;
    expect(alerjiKolonu.deger(opts.satirlar[0])).toBe('Süt / Laktoz');
  });

  it('filtre yoksa (filtreOzeti null) başlık satırlarında "Filtre yok — tam liste" olur', async () => {
    const alerjili = saglikSatir({ allergies: ['sut'] });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[alerjili]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[alerjili]}
        filtreOzeti={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect(opts.baslikSatirlari).toContain(HEALTH_METIN.filtreOzeti.yok);
  });

  // G20 Faz 5C — kampusEtiketi prop'u verilirse başlık satırlarına eklenir;
  // verilmezse (yukarıdaki iki test) hiç EKLENMEZ (tek kampüslü okul kilidi).
  it('kampusEtiketi verilirse başlık satırlarına eklenir; verilmezse EKLENMEZ (G20 Faz 5C)', async () => {
    const alerjili = saglikSatir({ allergies: ['sut'] });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[alerjili]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[alerjili]}
        filtreOzeti={null}
        kampusEtiketi="Tüm kampüsler"
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect(opts.baslikSatirlari).toContain('Tüm kampüsler');
  });

  // Düzeltme turu 1 (M3) — mock'tan yakalanan opts'u GERÇEK
  // `xlsxWorkbookOlustur`a verip `geriOku()` ile uçtan uca doğrular.
  it('yakalanan opts GERÇEK workbook üretir; sayfa adı + başlık satırları doğru (M3)', async () => {
    const alerjili = saglikSatir({ allergies: ['sut'] });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[alerjili]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[alerjili]}
        filtreOzeti="Filtreler: Arama=ali"
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect(opts.sayfaAdi.length).toBeLessThanOrEqual(31);

    const workbook = await xlsxWorkbookOlustur(opts);
    const worksheet = await geriOku(workbook, opts.sayfaAdi);

    expect(worksheet.getRow(1).getCell(1).value).toBe(HEALTH_METIN.yazdirRapor.baslik);
    expect(worksheet.getRow(2).getCell(1).value).toBe('Demo Anaokulu');
    expect(worksheet.getRow(3).getCell(1).value).toBe('Filtreler: Arama=ali');
    expect(String(worksheet.getRow(4).getCell(1).value)).toContain('Rapor Tarihi:');
  });

  // Düzeltme turu 1 (I1) — önceden `void xlsxIndir(...)` hatayı SESSİZCE
  // yutuyordu; artık catch bloğu hata toast'ı gösteriyor.
  it('xlsxIndir başarısız olursa hata toast\'ı gösterir (I1)', async () => {
    const alerjili = saglikSatir({ allergies: ['sut'] });
    mockedXlsxIndir.mockRejectedValueOnce(new Error('network'));
    const user = userEvent.setup();
    render(
      <>
        <Toaster />
        <SaglikIstatistik
          orgId="org-1"
          rows={[alerjili]}
          orgAdi="Demo Anaokulu"
          filtreliSatirlar={[alerjili]}
          filtreOzeti={null}
        />
      </>,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    expect(await screen.findByText(HEALTH_METIN.istatistik.excelHata)).toBeInTheDocument();
  });

  // G114 T6 (E1) — mutfak çıktısının satır kümesi `yemekhaneSatiri` ile belirlenir: rızası olmayan
  // çocuk (alerjisi olsa bile) ve yalnız kronik hastalığı olan çocuk Excel'e GİRMEZ; yalnız diyet
  // notu olan ve rızalı alerjili çocuk GİRER. Satır kimlikleri sırayla okunur.
  it('Excel satırları: rızasız alerjili ve yalnız hastalıklı GİRMEZ; yalnız diyet notlu ve rızalı alerjili GİRER (E1)', async () => {
    const rizasizAlerjili = saglikSatir({ childId: 'c1', firstName: 'Rizasiz', allergies: ['sut'], rizaVar: false });
    const yalnizHastalik = saglikSatir({ childId: 'c2', firstName: 'Hastalikli', illnesses: ['astim'] });
    const yalnizDiyet = saglikSatir({ childId: 'c3', firstName: 'Diyetli', dietNotes: 'Glutensiz' });
    const rizaliAlerjili = saglikSatir({ childId: 'c4', firstName: 'Alerjili', allergies: ['sut'] });
    const satirlar = [rizasizAlerjili, yalnizHastalik, yalnizDiyet, rizaliAlerjili];
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={satirlar}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={satirlar}
        filtreOzeti={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    const opts = mockedXlsxIndir.mock.calls[0][0] as XlsxIndirOpts<unknown>;
    expect((opts.satirlar as HealthProfileListRow[]).map((s) => s.childId)).toEqual(['c3', 'c4']);
  });

  // G114 T6 (E1) — erişim kaydı çıktıdan ÖNCE yazılır: kayıt (orgId, 'excel', çıktıya giren satır
  // sayısı) ile çağrılır ve çağrı sırası xlsxIndir'den önce gelir.
  it('erişim kaydı xlsxIndir\'den ÖNCE (orgId, excel, satır sayısı) ile yazılır (E1)', async () => {
    const alerjili = saglikSatir({ childId: 'c1', allergies: ['sut'] });
    const diyetli = saglikSatir({ childId: 'c2', dietNotes: 'Glutensiz' });
    const sorunsuz = saglikSatir({ childId: 'c3' });
    const satirlar = [alerjili, diyetli, sorunsuz];
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={satirlar}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={satirlar}
        filtreOzeti={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    await waitFor(() => expect(mockedXlsxIndir).toHaveBeenCalledTimes(1));
    expect(mockedLogHealthExport).toHaveBeenCalledTimes(1);
    expect(mockedLogHealthExport).toHaveBeenCalledWith('org-1', 'excel', 2);
    expect(mockedLogHealthExport.mock.invocationCallOrder[0]).toBeLessThan(mockedXlsxIndir.mock.invocationCallOrder[0]);
  });

  // G114 T6 (E1) — erişim kaydı yazılamazsa çıktı VERİLMEZ: xlsxIndir çağrılmaz, kullanıcıya
  // erişim kaydı hata toast'ı gösterilir (genel "Excel indirilemedi" metni DEĞİL).
  it('erişim kaydı reddedilirse xlsxIndir çağrılmaz ve erişim kaydı hata toast\'ı gösterilir (E1)', async () => {
    const alerjili = saglikSatir({ allergies: ['sut'] });
    mockedLogHealthExport.mockRejectedValueOnce(new Error('yetkisiz'));
    const user = userEvent.setup();
    render(
      <>
        <Toaster />
        <SaglikIstatistik
          orgId="org-1"
          rows={[alerjili]}
          orgAdi="Demo Anaokulu"
          filtreliSatirlar={[alerjili]}
          filtreOzeti={null}
        />
      </>,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.excelButon }));

    expect(await screen.findByText(HEALTH_METIN.istatistik.erisimKaydiHata)).toBeInTheDocument();
    expect(mockedXlsxIndir).not.toHaveBeenCalled();
    expect(screen.queryByText(HEALTH_METIN.istatistik.excelHata)).not.toBeInTheDocument();
  });
});
