// G64 Dalga C (görev kartı C1) — apps/web/src/features/children/import/sablon.ts
// testleri. `sablonWorkbookOlustur` GERÇEK exceljs ile çalışır (jsdom
// kısıtlaması yok — Blob/URL yalnız `sablonIndir` → `workbookIndir` ucunda,
// o da burada mock'lanır; excel.test.tsx İLE AYNI kalıp).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IMPORT_ALANLAR } from '@shared/children-import';

vi.mock('../../../../src/lib/excel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../src/lib/excel')>();
  return { ...actual, workbookIndir: vi.fn() };
});

import { sablonIndir, sablonWorkbookOlustur, sinifReferansMetni } from '../../../../src/features/children/import/sablon';
import { CHILDREN_METIN } from '../../../../src/features/children/messages';
import { workbookIndir } from '../../../../src/lib/excel';
import type { SinifSecenegi } from '../../../../src/features/children/import/tipler';

const mockedWorkbookIndir = vi.mocked(workbookIndir);

beforeEach(() => {
  mockedWorkbookIndir.mockClear();
});

const SINIFLAR: SinifSecenegi[] = [
  { id: '1', ad: 'Papatya', academicYear: '2026-2027' },
  { id: '2', ad: 'Papatya', academicYear: '2025-2026' },
  { id: '3', ad: 'Lale', academicYear: '2026-2027' },
];

describe('sablonWorkbookOlustur', () => {
  it('3 sayfa CHILDREN_METIN.iceAktar.sablon.sayfa adlarıyla, bu sırayla oluşur', async () => {
    const wb = await sablonWorkbookOlustur([]);
    expect(wb.worksheets.map((s) => s.name)).toEqual([
      CHILDREN_METIN.iceAktar.sablon.sayfa.ogrenciler,
      CHILDREN_METIN.iceAktar.sablon.sayfa.siniflar,
      CHILDREN_METIN.iceAktar.sablon.sayfa.kurallar,
    ]);
  });

  // Mutasyon kanıtı — BİLEREK sabit (hardcoded) beklenen metinler: hem
  // sablon.ts hem bu test CHILDREN_METIN'i okusaydı, sutunlar'daki bir
  // başlık metnini değiştiren bir mutasyon HİÇBİR ZAMAN yakalanmazdı (iki
  // taraf da AYNI (mutasyona uğramış) sözlüğü okur, tautoloji). Bu yüzden
  // beklenen 16 başlık burada LİTERAL yazılır (messages.ts'teki 16
  // sutunlar değeriyle BİREBİR — güncellenirse ikisi birlikte güncellenir;
  // sözlük anahtarlarının VARLIĞI zaten ice-aktar-metin-paritesi.test.ts'te
  // ayrıca ölçülür, burada yalnız SIRA + METİN doğrulanır).
  // G88-B — iki yeni sütun SONDA (Servis, Aidat Planı).
  const BEKLENEN_BASLIKLAR = [
    'Ad', 'Soyad', 'Doğum tarihi', 'Cinsiyet', 'Sınıf',
    'Veli 1 Ad Soyad', 'Veli 1 Telefon', 'Veli 1 E-posta', 'Veli 1 Yakınlık', 'Veli 1 Yasal temsilci',
    'Veli 2 Ad Soyad', 'Veli 2 Telefon', 'Veli 2 E-posta', 'Veli 2 Yakınlık', 'Veli 2 Yasal temsilci',
    'Birincil veli', 'Servis', 'Aidat Planı',
  ];
  const BEKLENEN_ORNEK_SATIR = [
    'Ayşe', 'Yılmaz', '15.03.2021', 'Kız', 'Lale',
    'Elif Yılmaz', '0500 000 00 01', 'veli1@ornek.test', 'Anne', 'Evet',
    'Mehmet Yılmaz', '0500 000 00 02', 'veli2@ornek.test', 'Baba', 'Evet',
    '1', 'Sabah Servisi', 'Aylık Aidat',
  ];

  it('Öğrenciler sayfası 1. satırı 18 sütun başlığını IMPORT_ALANLAR sırasıyla içerir (mutasyon kanıtı)', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.ogrenciler)!;
    expect(IMPORT_ALANLAR).toHaveLength(BEKLENEN_BASLIKLAR.length);
    const baslıklar = IMPORT_ALANLAR.map((_, i) => sayfa.getRow(1).getCell(i + 1).value);
    expect(baslıklar).toEqual(BEKLENEN_BASLIKLAR);
    expect(sayfa.getRow(1).getCell(1).font?.bold).toBe(true);
  });

  it('Öğrenciler sayfası 2. satırı örnek satırı IMPORT_ALANLAR sırasıyla içerir (mutasyon kanıtı)', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.ogrenciler)!;
    const degerler = IMPORT_ALANLAR.map((_, i) => sayfa.getRow(2).getCell(i + 1).value);
    expect(degerler).toEqual(BEKLENEN_ORNEK_SATIR);
  });

  it('dogumTarihi örnek hücresi METİN\'dir (Date DEĞİL)', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.ogrenciler)!;
    const dogumTarihiKolonu = IMPORT_ALANLAR.indexOf('dogumTarihi') + 1;
    const deger = sayfa.getRow(2).getCell(dogumTarihiKolonu).value;
    expect(typeof deger).toBe('string');
    expect(deger).not.toBeInstanceOf(Date);
  });

  it('başlık satırı dondurulur (frozen view, ySplit 1)', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.ogrenciler)!;
    expect(sayfa.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('Sınıflar sayfası her satırda sinifReferansMetni sonucunu içerir', async () => {
    const wb = await sablonWorkbookOlustur(SINIFLAR);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.siniflar)!;
    const satirlar: unknown[] = [];
    sayfa.eachRow((row) => satirlar.push(row.getCell(1).value));
    expect(satirlar).toEqual(['Papatya [2026-2027]', 'Papatya [2025-2026]', 'Lale']);
  });

  it('Kurallar sayfası satır sayısı kurallar.length ile eşit', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.kurallar)!;
    expect(sayfa.rowCount).toBe(CHILDREN_METIN.iceAktar.sablon.kurallar.length);
  });

  // G88-B (K1) — servis/aidatPlani sütunlarını anlatan iki yeni kural satırı.
  it('Kurallar sayfası Servis/Aidat Planı sütunlarını açıklayan iki satır içerir', async () => {
    const wb = await sablonWorkbookOlustur([]);
    const sayfa = wb.getWorksheet(CHILDREN_METIN.iceAktar.sablon.sayfa.kurallar)!;
    const satirlar: unknown[] = [];
    sayfa.eachRow((row) => satirlar.push(row.getCell(1).value));
    const eslesenSayisi = satirlar.filter(
      (s) => typeof s === 'string' && (s.includes('Servis') || s.includes('Aidat Planı')),
    ).length;
    expect(eslesenSayisi).toBeGreaterThanOrEqual(2);
  });
});

describe('sinifReferansMetni', () => {
  it('ad tekilse yalnız adı döner', () => {
    expect(sinifReferansMetni(SINIFLAR[2], SINIFLAR)).toBe('Lale');
  });

  it('aynı adlı birden fazla sınıf varsa "ad [dönem]" döner', () => {
    expect(sinifReferansMetni(SINIFLAR[0], SINIFLAR)).toBe('Papatya [2026-2027]');
    expect(sinifReferansMetni(SINIFLAR[1], SINIFLAR)).toBe('Papatya [2025-2026]');
  });

  it('tekillik Türkçe harf duyarsız + boşluk toleranslıdır', () => {
    const tumu: SinifSecenegi[] = [
      { id: '1', ad: 'Kelebekler', academicYear: '2026-2027' },
      { id: '2', ad: '  kelebekler ', academicYear: '2025-2026' },
    ];
    expect(sinifReferansMetni(tumu[0], tumu)).toBe('Kelebekler [2026-2027]');
  });
});

describe('sablonIndir', () => {
  it('workbookIndir\'i CHILDREN_METIN.iceAktar.sablon.dosyaAdi ile çağırır', async () => {
    await sablonIndir(SINIFLAR);
    expect(mockedWorkbookIndir).toHaveBeenCalledTimes(1);
    expect(mockedWorkbookIndir.mock.calls[0][1]).toBe(CHILDREN_METIN.iceAktar.sablon.dosyaAdi);
  });
});
