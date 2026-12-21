import type { Workbook } from 'exceljs';
import { IMPORT_ALANLAR } from '@shared/children-import';
import { workbookIndir } from '../../../lib/excel';
import { CHILDREN_METIN } from '../messages';
import type { SinifSecenegi } from './tipler';

// features/children/import/sablon.ts — G64 Dalga C (görev kartı C1). Kullanıcının
// indirip dolduracağı .xlsx şablonu: "Öğrenciler" (başlık + örnek satır),
// "Sınıflar" (referans metinleri) ve "Kurallar" (doğrulama özeti) sayfaları.
// exceljs YALNIZ dinamik `await import('exceljs')` ile yüklenir — statik
// `import ... from 'exceljs'` burada YASAK (lib/excel.ts'teki AYNI CJS/ESM
// gerekçesi: paket CommonJS olduğundan derleme/çalışma zamanı ortamına göre
// isimli export ya da `default` sarmalayıcısı altında gelebilir).
async function workbookOlusturucuYukle() {
  const mod = await import('exceljs');
  const kok = (mod as unknown as { default?: typeof mod }).default ?? mod;
  return kok.Workbook;
}

const GENISLIK_MIN = 12;
const TARIH_NUM_FMT = 'dd.mm.yyyy';

// Sınıf adı tekilliğini Türkçe harf duyarsız + çoklu boşluk sıkıştırılmış
// karşılaştırır — "Papatya" ve "papatya " AYNI sınıf sayılır.
function sinifAdiAnahtari(ad: string): string {
  return ad.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
}

/**
 * Aynı ada sahip birden fazla sınıf varsa (farklı dönemler) dönemi de ekler
 * (`"Papatya [2026-2027]"`); tekse yalnız adı döner. Şablonun "Sınıflar"
 * sayfası VE önizlemedeki sınıf gösterimi bu tek kaynağı kullanır.
 */
export function sinifReferansMetni(sinif: SinifSecenegi, tumu: SinifSecenegi[]): string {
  const anahtar = sinifAdiAnahtari(sinif.ad);
  const ayniAdSayisi = tumu.filter((s) => sinifAdiAnahtari(s.ad) === anahtar).length;
  return ayniAdSayisi > 1 ? `${sinif.ad} [${sinif.academicYear}]` : sinif.ad;
}

export async function sablonWorkbookOlustur(siniflar: SinifSecenegi[]): Promise<Workbook> {
  const WorkbookCtor = await workbookOlusturucuYukle();
  const workbook = new WorkbookCtor();
  const metin = CHILDREN_METIN.iceAktar.sablon;

  // "Öğrenciler" — 1. satır 18 sütun başlığı (IMPORT_ALANLAR sırasıyla — son
  // ikisi servis/aidatPlani, G88-B), 2. satır örnek satır (dogumTarihi METİN,
  // Date DEĞİL — kullanıcı ikisini de yazabilsin diye "Kurallar" sayfası bunu
  // açıklar).
  const ogrenciler = workbook.addWorksheet(metin.sayfa.ogrenciler);
  const baslikSatiri = ogrenciler.addRow(IMPORT_ALANLAR.map((alan) => CHILDREN_METIN.iceAktar.sutunlar[alan]));
  baslikSatiri.font = { bold: true };
  ogrenciler.addRow(IMPORT_ALANLAR.map((alan) => metin.ornekSatir[alan]));
  IMPORT_ALANLAR.forEach((alan, i) => {
    const baslik = CHILDREN_METIN.iceAktar.sutunlar[alan];
    const kolon = ogrenciler.getColumn(i + 1);
    kolon.width = Math.max(GENISLIK_MIN, baslik.length + 2);
    if (alan === 'dogumTarihi') {
      kolon.numFmt = TARIH_NUM_FMT;
    }
  });
  ogrenciler.views = [{ state: 'frozen', ySplit: 1 }];

  // "Sınıflar" — başlıksız, tek sütun; her satır sinifReferansMetni sonucu.
  const siniflarSayfasi = workbook.addWorksheet(metin.sayfa.siniflar);
  siniflar.forEach((sinif) => {
    siniflarSayfasi.addRow([sinifReferansMetni(sinif, siniflar)]);
  });

  // "Kurallar" — başlıksız, tek sütun; her satır bir doğrulama kuralı.
  const kurallarSayfasi = workbook.addWorksheet(metin.sayfa.kurallar);
  metin.kurallar.forEach((kural) => {
    kurallarSayfasi.addRow([kural]);
  });

  return workbook;
}

export async function sablonIndir(siniflar: SinifSecenegi[]): Promise<void> {
  const workbook = await sablonWorkbookOlustur(siniflar);
  await workbookIndir(workbook, CHILDREN_METIN.iceAktar.sablon.dosyaAdi);
}
