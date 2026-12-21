import { istanbulBugun } from '@shared/date-utils';
import type { Workbook } from 'exceljs';
import { blobIndir } from './indir';

// G19 Görev 14 — exceljs xlsx indirme yardımcısı. exceljs YALNIZ dinamik import
// ile yüklenir (ana bundle büyümesin, sayfa açılışında maliyeti olmasın); statik
// `import ... from 'exceljs'` burada YASAK, yalnız tip importu (`import type`)
// serbest — yukarıdaki satır derleme zamanında silinir, çalışma zamanı etkisi yok.
//
// G99-H — tarih hücresi her zaman İSTANBUL takvim gününün UTC gece yarısıdır:
// exceljs seri tarihi UTC'den hesaplar (25569 + getTime / 86400000), bu yüzden
// zaman damgalı (`timestamptz`) bir Date'te İstanbul 00:00-03:00 arası an Excel'de
// BİR GÜN ÖNCE görünürdü. Zaman damgası Date'lerini çağıran dönüştürmez, burada
// (`hucreDegeri`) dönüşür; UTC gece yarısı (saf tarih) girdisi DEĞİŞMEZ.
//
// G109 K-G109-7 — sayı ve para biçimi. `tip: 'sayi'` hücresi, değer tam sayıysa `#,##0`
// (4.500), ondalıklıysa `#,##0.00` (3.200,50) numFmt alır: eski tek sayı biçimi iki isteğe
// bağlı ondalık taşıyordu ve tam sayılarda sonda ondalık ayracı kalıyordu (4.500,). Para
// tutarı için ayrı `tip: 'para'` vardır: değer tam sayı olsa da sabit iki ondalık (`#,##0.00`);
// CSV'de 1234,50, PDF raporunda 1.234,50 ₺ basılır. Hücre tipi ve değer değişmez, yalnız numFmt.
export interface ExcelKolon<T> {
  baslik: string;
  deger: (satir: T) => string | number | Date | null;
  // 'para': para tutarı — Excel'de sabit iki ondalık, CSV'de 1234,50, PDF raporunda 1.234,50 ₺.
  tip: 'metin' | 'sayi' | 'tarih' | 'para';
  genislik?: number; // karakter; verilmezse içerikten (min 10, max 60)
}

export interface XlsxIndirOpts<T> {
  dosyaAdiGovdesi: string; // "evrak-raporu" → evrak-raporu_2026-08-11.xlsx
  sayfaAdi: string;
  baslikSatirlari: string[]; // rapor adı + org adı + filtre özeti + tarih — tablo ÜSTÜNE yazılır
  kolonlar: ExcelKolon<T>[];
  satirlar: T[];
}

// G69 Dalga B Görev 1 (Sonnet-A) — `sayfaEkle`in girdisi: `XlsxIndirOpts`'un
// dosya-adı DIŞI kalan kısmı. Çok sayfalı bir workbook'a (data-export/uret.ts)
// tek bir sayfa eklerken `dosyaAdiGovdesi` anlamsız (dosya adı workbook
// düzeyinde bir kez belirlenir, sayfa düzeyinde DEĞİL) — bu yüzden `Omit` ile
// çıkarılır.
export type SayfaOpts<T> = Omit<XlsxIndirOpts<T>, 'dosyaAdiGovdesi'>;

const GENISLIK_MIN = 10;
const GENISLIK_MAX = 60;
const TARIH_NUM_FMT = 'dd.mm.yyyy';
const SAYI_TAM_NUM_FMT = '#,##0';
const SAYI_ONDALIK_NUM_FMT = '#,##0.00';
const PARA_NUM_FMT = '#,##0.00';

// G99-H — hücreye yazılacak değerin TEK dönüşüm noktası: `tip: 'tarih'` kolonundaki
// her Date, anın İstanbul takvim gününün UTC gece yarısına çevrilir (`istanbulBugun`:
// sabit +03:00, Türkiye'de yaz saati yok). UTC gece yarısı bir Date (saf tarih)
// aynı günde kalır — 00:00 UTC = 03:00 İstanbul. null, metin ve sayı aynen geçer;
// genişlik ölçümü de bu değeri kullanır, iki yol ayrışmaz.
function hucreDegeri<T>(kolon: ExcelKolon<T>, satir: T): string | number | Date | null {
  const deger = kolon.deger(satir);
  return kolon.tip === 'tarih' && deger instanceof Date ? istanbulBugun(deger) : deger;
}

// `tarih` hücreye yazılan (İstanbul gününe çevrilmiş) Date'tir: UTC bileşenleri
// İstanbul takvim gününü verir; yerel getter'lar makinenin saat dilimine göre kayardı.
function tarihFormatla(tarih: Date): string {
  const gun = String(tarih.getUTCDate()).padStart(2, '0');
  const ay = String(tarih.getUTCMonth() + 1).padStart(2, '0');
  const yil = tarih.getUTCFullYear();
  return `${gun}.${ay}.${yil}`;
}

// Sütun genişliği, hücrenin numFmt ile EKRANDA GÖSTERDİĞİ metne göre ölçülür (ham sayının
// String'ine göre değil): 1250000 para tutarı Excel'de "1.250.000,00" (12 karakter) görünür,
// String(1250000) ise 7 karakterdir ve dar kalan sütun hücreyi "####" gösterir. Biçim, hücre
// numFmt'leriyle paraleldir: para her zaman iki ondalık; sayı tam ise ondalıksız, değilse iki
// ondalık (`sayfaEkle` içindeki hücre numFmt dalıyla aynı koşul).
function degerUzunlugu(deger: string | number | Date | null, tip: ExcelKolon<unknown>['tip']): number {
  if (deger === null) return 0;
  // numFmt 'dd.mm.yyyy' ile aynı görüntülenen metin — genişlik hesaplaması
  // Date.toString() yerine bunu kullanır (aksi halde çok uzun ölçer).
  if (deger instanceof Date) return tarihFormatla(deger).length;
  if (typeof deger === 'number') {
    if (tip === 'para') {
      return deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).length;
    }
    if (tip === 'sayi') {
      return Number.isInteger(deger)
        ? deger.toLocaleString('tr-TR').length
        : deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).length;
    }
  }
  return String(deger).length;
}

function genislikHesapla<T>(kolon: ExcelKolon<T>, satirlar: T[]): number {
  if (kolon.genislik !== undefined) {
    return Math.min(GENISLIK_MAX, Math.max(GENISLIK_MIN, kolon.genislik));
  }
  let enUzun = kolon.baslik.length;
  for (const satir of satirlar) {
    const uzunluk = degerUzunlugu(hucreDegeri(kolon, satir), kolon.tip);
    if (uzunluk > enUzun) enUzun = uzunluk;
  }
  return Math.min(GENISLIK_MAX, Math.max(GENISLIK_MIN, enUzun));
}

// exceljs'i dinamik yükler; paket CommonJS olduğundan derleme/çalışma zamanı
// ortamına göre isimli export (`mod.Workbook`) ya da `default` sarmalayıcısı
// (`mod.default.Workbook`) altında gelebilir — ikisini de dener.
async function workbookOlusturucuYukle() {
  const mod = await import('exceljs');
  const kok = (mod as unknown as { default?: typeof mod }).default ?? mod;
  return kok.Workbook;
}

// G69 Dalga B Görev 1 (Sonnet-A) — exceljs'i dinamik yükleyip BOŞ bir
// Workbook döner (sayfasız). `xlsxWorkbookOlustur`ün eski gövdesinin `new
// WorkbookCtor()` parçası AYNEN buraya taşındı; data-export/uret.ts çok
// sayfalı workbook'u `bosWorkbook()` + ardışık `sayfaEkle(...)` çağrılarıyla
// kurar.
export async function bosWorkbook(): Promise<Workbook> {
  const WorkbookCtor = await workbookOlusturucuYukle();
  return new WorkbookCtor();
}

// G69 Dalga B Görev 1 (Sonnet-A) — SALT ÇIKARIM: `xlsxWorkbookOlustur`ün eski
// gövdesinin `addWorksheet`ten `worksheet.views = [...]`e kadarki parçası
// AYNEN (başlık satırları, boş satır, kalın başlık satırı, numFmt, genişlik,
// frozen ySplit) — davranış NÖTR, yalnız var olan bir Workbook'a TEK bir
// sayfa ekler (çok sayfalı bir workbook'a ardışık çağrılabilir).
export function sayfaEkle<T>(workbook: Workbook, opts: SayfaOpts<T>): void {
  const worksheet = workbook.addWorksheet(opts.sayfaAdi);

  opts.baslikSatirlari.forEach((satir) => {
    worksheet.addRow([satir]);
  });
  worksheet.addRow([]); // baslik satirlari ile tablo arasi bos satir

  const tabloBaslikSatirNo = opts.baslikSatirlari.length + 2; // 1-indeksli
  const baslikRow = worksheet.addRow(opts.kolonlar.map((kolon) => kolon.baslik));
  baslikRow.font = { bold: true };

  for (const satir of opts.satirlar) {
    const row = worksheet.addRow(opts.kolonlar.map((kolon) => hucreDegeri(kolon, satir)));
    opts.kolonlar.forEach((kolon, i) => {
      const hucre = row.getCell(i + 1);
      if (kolon.tip === 'para') {
        hucre.numFmt = PARA_NUM_FMT;
      } else if (kolon.tip === 'sayi') {
        const deger = hucre.value;
        if (typeof deger === 'number') {
          hucre.numFmt = Number.isInteger(deger) ? SAYI_TAM_NUM_FMT : SAYI_ONDALIK_NUM_FMT;
        }
      } else if (kolon.tip === 'tarih') {
        hucre.numFmt = TARIH_NUM_FMT;
      }
      // 'metin': exceljs string hücreyi hiçbir zaman formüle çevirmez —
      // formül yalnız cell.formula ile yazılabilir, burada asla kullanılmaz.
    });
  }

  opts.kolonlar.forEach((kolon, i) => {
    worksheet.getColumn(i + 1).width = genislikHesapla(kolon, opts.satirlar);
  });

  worksheet.views = [{ state: 'frozen', ySplit: tabloBaslikSatirNo }];
}

// Blob/URL.createObjectURL jsdom'da kısıtlı olduğundan üretim (workbook
// oluşturma) indirmeden ayrıldı — testler workbook'u doğrudan doğrular.
// G69 Dalga B Görev 1 — `bosWorkbook()` + `sayfaEkle(...)` bileşimi;
// davranış (tek sayfalı workbook üretimi) ÖNCEKİYLE AYNEN NÖTR.
export async function xlsxWorkbookOlustur<T>(opts: XlsxIndirOpts<T>): Promise<Workbook> {
  const workbook = await bosWorkbook();
  sayfaEkle(workbook, opts);
  return workbook;
}

// G64 Dalga B — indirme bloğu `xlsxIndir`den çıkarıldı: şablon üretimi
// (`features/children/import/sablon.ts`) HAZIR bir Workbook'u (satırsız,
// yalnız başlık/doğrulama) doğrudan indirir, rapor akışı gibi
// `xlsxWorkbookOlustur`den geçmez — davranış (dosya adı/blob/link) AYNI.
// G109 T1 — indirme ucu (Blob → <a download> → serbest bırakma) lib/indir.ts
// `blobIndir`e devredildi; dosya adı ve İstanbul tarih türetimi burada kalır.
export async function workbookIndir(workbook: Workbook, dosyaAdiGovdesi: string): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  // G99-I — indirme günü İstanbul takvimi: `istanbulBugun()` İstanbul gününün UTC gece
  // yarısını verir, UTC bileşenleri (ISO dizgesinin tarih kısmı) bu günü taşır; İstanbul
  // 00:00-03:00 arası indirme bir önceki UTC gününü almaz.
  const tarih = istanbulBugun().toISOString().split('T')[0]; // "YYYY-MM-DD"
  blobIndir(blob, `${dosyaAdiGovdesi}_${tarih}.xlsx`);
}

export async function xlsxIndir<T>(opts: XlsxIndirOpts<T>): Promise<void> {
  const workbook = await xlsxWorkbookOlustur(opts);
  await workbookIndir(workbook, opts.dosyaAdiGovdesi);
}
