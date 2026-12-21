import type { Workbook } from 'exceljs';
import { STAFF_IMPORT_ALANLAR } from '@shared/staff-import';
import { workbookIndir } from '../../../lib/excel';
import { STAFF_MEMBERS_METIN } from '../messages';

// features/staff-members/import/sablon.ts — G85-B (Dalga B, görev kartı
// adım 4). Kullanıcının indirip dolduracağı .xlsx şablonu: "Personel"
// (başlık + örnek satır) ve "Kurallar" (rol/vardiya değerleri, zorunlu
// alanlar, tavan cümlesi) sayfaları — children/import/sablon.ts'in "Sınıflar"
// sayfası BURADA YOK (bu sihirbazda kampüs/sınıf seçimi yok, görev kartı
// KAPSAM DIŞI kararı). exceljs YALNIZ dinamik `await import('exceljs')` ile
// yüklenir (children/import/sablon.ts'teki AYNI CJS/ESM gerekçesi).
async function workbookOlusturucuYukle() {
  const mod = await import('exceljs');
  const kok = (mod as unknown as { default?: typeof mod }).default ?? mod;
  return kok.Workbook;
}

const GENISLIK_MIN = 12;

export async function sablonWorkbookOlustur(): Promise<Workbook> {
  const WorkbookCtor = await workbookOlusturucuYukle();
  const workbook = new WorkbookCtor();
  const metin = STAFF_MEMBERS_METIN.iceAktar.sablon;

  // "Personel" — 1. satır 5 sütun başlığı (STAFF_IMPORT_ALANLAR sırasıyla),
  // 2. satır örnek satır (gerçek kişi DEĞİL, e-posta @ornek.test ile biter).
  const personel = workbook.addWorksheet(metin.sayfa.personel);
  const baslikSatiri = personel.addRow(STAFF_IMPORT_ALANLAR.map((alan) => STAFF_MEMBERS_METIN.iceAktar.sutunlar[alan]));
  baslikSatiri.font = { bold: true };
  personel.addRow(STAFF_IMPORT_ALANLAR.map((alan) => metin.ornekSatir[alan]));
  STAFF_IMPORT_ALANLAR.forEach((alan, i) => {
    const baslik = STAFF_MEMBERS_METIN.iceAktar.sutunlar[alan];
    const kolon = personel.getColumn(i + 1);
    kolon.width = Math.max(GENISLIK_MIN, baslik.length + 2);
  });
  personel.views = [{ state: 'frozen', ySplit: 1 }];

  // "Kurallar" — başlıksız, tek sütun; her satır bir doğrulama kuralı/değer listesi.
  const kurallarSayfasi = workbook.addWorksheet(metin.sayfa.kurallar);
  metin.kurallar.forEach((kural) => {
    kurallarSayfasi.addRow([kural]);
  });

  return workbook;
}

export async function sablonIndir(): Promise<void> {
  const workbook = await sablonWorkbookOlustur();
  await workbookIndir(workbook, STAFF_MEMBERS_METIN.iceAktar.sablon.dosyaAdi);
}
