// apps/web/tests/features/drivers-excel-tarih.test.ts
// G99-G (Sonnet-B) — sürücü özet Excel'indeki `toExcelTarih` bekçisi
// (features/drivers/components/sofor-ozet-kartlari.tsx). Sürücü listesinin
// dört tarih kolonu (ehliyet / SRC / psikoteknik / sözleşme bitişi) 'YYYY-AA-GG'
// metnini bu fonksiyonla Date'e çevirip exceljs'e Date olarak verir; exceljs
// seri tarihi UTC'den hesaplar (25569 + getTime / 86400000). Bu yüzden Excel
// hücresi için UTC gece yarısı gerekir: yerel gece yarısı İstanbul'da (UTC+3)
// önceki günün 21:00 UTC'sidir ve Excel'de BİR GÜN GERİ görünürdü
// (finans-excel.ts takvimGunuUtc ile aynı ilke).
//
// SAAT DİLİMİ PİNİ: CI (GitHub Actions, ubuntu) UTC'de koşar; UTC'de yerel
// gece yarısı ile UTC gece yarısı AYNI andır ve eski kod da yeşil kalırdı
// (dişsiz bekçi). Bu yüzden dosya Europe/Istanbul'a sabitlenir ve ilk test
// pinin gerçekten etkili olduğunu sigortalar. TZ çevre değişkeni beforeAll'da
// atanır, afterAll'da özgün değerine döner (özgün tanımsızsa silinir). Vitest
// her test dosyasını ayrı süreçte koşar; başka dosyaya sızıntı yoktur.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toExcelTarih } from '../../src/features/drivers/components/sofor-ozet-kartlari';

let oncekiTz: string | undefined;

beforeAll(() => {
  oncekiTz = process.env.TZ;
  process.env.TZ = 'Europe/Istanbul';
});

afterAll(() => {
  if (oncekiTz === undefined) delete process.env.TZ;
  else process.env.TZ = oncekiTz;
});

describe('toExcelTarih — Excel tarih hücresi UTC gece yarısı', () => {
  it('sigorta: saat dilimi pini etkili (yerel gece yarısı UTC gece yarısından farklı)', () => {
    expect(new Date(2027, 4, 1).getTime()).not.toBe(Date.UTC(2027, 4, 1));
  });

  it("'2027-05-01' UTC gece yarısına çevrilir", () => {
    expect(toExcelTarih('2027-05-01')?.getTime()).toBe(Date.UTC(2027, 4, 1));
  });

  it("iki haneli ay ve gün: '2027-11-23' UTC gece yarısına çevrilir", () => {
    expect(toExcelTarih('2027-11-23')?.getTime()).toBe(Date.UTC(2027, 10, 23));
  });

  it('yıl sonu ve yıl başı yılı kaydırmaz', () => {
    expect(toExcelTarih('2026-12-31')?.getTime()).toBe(Date.UTC(2026, 11, 31));
    expect(toExcelTarih('2027-01-01')?.getTime()).toBe(Date.UTC(2027, 0, 1));
  });

  it('boş değer (null ve boş metin) null döner', () => {
    expect(toExcelTarih(null)).toBeNull();
    expect(toExcelTarih('')).toBeNull();
  });
});
