// apps/web/tests/lib/disa-aktarim.test.ts — G109 T3: lib/disa-aktarim.ts (imleç zinciri okuyucu + biçimleyiciler).
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DISA_AKTARIM_SATIR_TAVANI,
  bugunGgAaYyyy,
  dosyaAdiSlug,
  parayiBicimle,
  sayfaAdiTemizle,
  sayiyiBicimle,
  tarihiBicimle,
  tumSayfalariOku,
} from '../../src/lib/disa-aktarim';

describe('tumSayfalariOku', () => {
  it('imleç zincirini sırayla okur ve satırları birleştirir', async () => {
    const sayfaGetir = vi.fn(async (imlec: number | null) => {
      if (imlec === null) return { rows: [1, 2], nextCursor: 2 };
      if (imlec === 2) return { rows: [3], nextCursor: 3 };
      return { rows: [4], nextCursor: null };
    });
    await expect(tumSayfalariOku(sayfaGetir)).resolves.toEqual({ satirlar: [1, 2, 3, 4], kirpildi: false });
    expect(sayfaGetir.mock.calls.map(([c]) => c)).toEqual([null, 2, 3]);
  });

  it('tavana ulaşınca durur, fazlasını kırpar ve kirpildi=true döner', async () => {
    const sayfaGetir = vi.fn(async (imlec: number | null) => ({ rows: [1, 2, 3], nextCursor: (imlec ?? 0) + 1 }));
    const sonuc = await tumSayfalariOku(sayfaGetir, 4);
    expect(sonuc).toEqual({ satirlar: [1, 2, 3, 1], kirpildi: true });
    expect(sayfaGetir).toHaveBeenCalledTimes(2);
  });

  it('tam tavan + nextCursor null → kirpildi false', async () => {
    const sayfaGetir = vi.fn(async () => ({ rows: [1, 2, 3, 4], nextCursor: null }));
    await expect(tumSayfalariOku(sayfaGetir, 4)).resolves.toEqual({ satirlar: [1, 2, 3, 4], kirpildi: false });
    expect(sayfaGetir).toHaveBeenCalledTimes(1);
  });

  it('boş sayfa + imleç dönen kaynakta sonsuz döngüye girmez', async () => {
    const sayfaGetir = vi.fn(async () => ({ rows: [], nextCursor: 'x' }));
    await expect(tumSayfalariOku(sayfaGetir)).resolves.toEqual({ satirlar: [], kirpildi: false });
    expect(sayfaGetir).toHaveBeenCalledTimes(1);
  });

  it('varsayılan tavan 10 000', () => expect(DISA_AKTARIM_SATIR_TAVANI).toBe(10_000));
});

describe('biçimleyiciler', () => {
  it('sayfaAdiTemizle yasak karakterleri siler ve 31 karaktere kırpar', () => {
    expect(sayfaAdiTemizle('Aidat Listesi')).toBe('Aidat Listesi');
    expect(sayfaAdiTemizle('Sınıf Listesi — Papatya/Sabah: [2026]')).toBe('Sınıf Listesi — Papatya Sabah 2');
    expect(sayfaAdiTemizle('***')).toBe('Rapor');
  });

  it('sayfaAdiTemizle baş/son tek tırnağı atar (exceljs reddeder), ortadakini korur', () => {
    expect(sayfaAdiTemizle("'Papatya'")).toBe('Papatya');
    expect(sayfaAdiTemizle("Ali'nin Sınıfı")).toBe("Ali'nin Sınıfı");
    // Tırnağı atınca açığa çıkan boşluk da atılır; yalnız tırnak/boşluk kalırsa varsayılan ad.
    expect(sayfaAdiTemizle("' 'x")).toBe('x');
    expect(sayfaAdiTemizle("' '")).toBe('Rapor');
  });

  it('dosyaAdiSlug Türkçe harfleri sadeleştirir', () => {
    expect(dosyaAdiSlug('Papatya Sınıfı (Öğle) İş')).toBe('papatya-sinifi-ogle-is');
    expect(dosyaAdiSlug('Kâğıt Atölyesi — Öğle')).toBe('kagit-atolyesi-ogle');
    expect(dosyaAdiSlug('KÂĞIT İĞNE ÇİÇEK')).toBe('kagit-igne-cicek');
  });

  it('dosyaAdiSlug en çok 40 karakter verir ve kırpma sonrası sonda tire bırakmaz', () => {
    expect(dosyaAdiSlug('a'.repeat(39) + ' b')).toBe('a'.repeat(39));
  });

  it('sayı ve para tr-TR', () => {
    expect(sayiyiBicimle(1234.5)).toBe('1.234,5');
    expect(sayiyiBicimle(1250.5)).toBe('1.250,5');
    expect(parayiBicimle(1234)).toBe('1.234,00 ₺');
    expect(parayiBicimle(0)).toBe('0,00 ₺');
  });

  it('tarih İstanbul günü', () => {
    expect(tarihiBicimle(new Date('2026-10-13T22:30:00Z'))).toBe('14.10.2026');
    expect(tarihiBicimle(new Date('2026-10-05T00:00:00Z'))).toBe('05.10.2026');
  });
});

describe('bugunGgAaYyyy', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('İstanbul gün sınırını aşan an ertesi İstanbul gününü verir', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-14T21:30:00Z'));
    expect(bugunGgAaYyyy()).toBe('15.10.2026');
  });
});
