// apps/web/tests/features/reports/rapor-metni.test.ts — Y4-5b P2 (F4).
// raporDuzMetni: dolu alanlar etiketleriyle yazılır, boş alan atlanır; veritabanı
// değerleri (ruh hâli, öğün) etiket eşlemesiyle çıkar, ham değer görünmez.
import { describe, it, expect } from 'vitest';
import { raporDuzMetni, raporAlanlari, type RaporMetniArgs } from '../../../src/features/reports/rapor-metni';
import { REPORTS_METIN } from '../../../src/features/reports/messages';

const A = REPORTS_METIN.alanlar;
const C = REPORTS_METIN.gorutuleme.cikti;

function args(overrides: Partial<RaporMetniArgs['rapor']> = {}, sinif: string | null = 'Kelebekler'): RaporMetniArgs {
  return {
    cocukAdi: 'Zeynep Aydın',
    sinif,
    tarih: '14.07.2026',
    rapor: {
      mood: 'happy',
      meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
      napStart: '13:00',
      napEnd: '15:00',
      activities: 'Blok oyunu',
      teacherNote: 'Harika bir gündü',
      ...overrides,
    },
  };
}

describe('raporDuzMetni', () => {
  it('başlık, öğrenci, sınıf, tarih ve bütün dolu alanları etiketleriyle yazar', () => {
    const metin = raporDuzMetni(args());
    expect(metin).toContain(C.belgeAdi);
    expect(metin).toContain(`${C.cocuk}: Zeynep Aydın`);
    expect(metin).toContain(`${C.sinif}: Kelebekler`);
    expect(metin).toContain(`${C.tarih}: 14.07.2026`);
    expect(metin).toContain(`${A.ruhHali}: ${A.ruhHaliSecenekleri.happy}`);
    expect(metin).toContain(`${A.ogunler.etiketler.breakfast}: ${A.ogunler.seviyeler.all}`);
    expect(metin).toContain(`${A.ogunler.etiketler.lunch}: ${A.ogunler.seviyeler.some}`);
    expect(metin).toContain(`${A.ogunler.etiketler.snack}: ${A.ogunler.seviyeler.none}`);
    expect(metin).toContain(`${A.uyku.baslik}: 13:00 - 15:00`);
    expect(metin).toContain(`${A.etkinlik}: Blok oyunu`);
    expect(metin).toContain(`${A.ogretmenNotu}: Harika bir gündü`);
  });

  it('ham veritabanı değerleri (happy, all, some, none) metinde görünmez', () => {
    const metin = raporDuzMetni(args());
    expect(metin).not.toMatch(/\bhappy\b/);
    expect(metin).not.toMatch(/\ball\b/);
    expect(metin).not.toMatch(/\bsome\b/);
    expect(metin).not.toMatch(/\bnone\b/);
  });

  it('boş alanlar atlanır: etiketleri de metne girmez', () => {
    const metin = raporDuzMetni(
      args({ mood: null, meals: {}, napStart: null, napEnd: null, activities: '  ', teacherNote: null }, null),
    );
    expect(metin).toContain(`${C.cocuk}: Zeynep Aydın`);
    expect(metin).not.toContain(`${C.sinif}:`);
    expect(metin).not.toContain(A.ruhHali);
    expect(metin).not.toContain(A.ogunler.baslik);
    expect(metin).not.toContain(A.uyku.baslik);
    expect(metin).not.toContain(A.etkinlik);
    expect(metin).not.toContain(A.ogretmenNotu);
    expect(metin).not.toContain('—');
  });

  it('yalnız bazı öğünler girilmişse yalnız onlar yazılır', () => {
    const metin = raporDuzMetni(args({ meals: { lunch: 'all' } }));
    expect(metin).toContain(`${A.ogunler.etiketler.lunch}: ${A.ogunler.seviyeler.all}`);
    expect(metin).not.toContain(A.ogunler.etiketler.breakfast);
    expect(metin).not.toContain(A.ogunler.etiketler.snack);
  });

  it('raporAlanlari ekranda ve metinde aynı sırayla döner', () => {
    expect(raporAlanlari(args().rapor).map((a) => a.etiket)).toEqual([
      A.ruhHali,
      A.ogunler.baslik,
      A.uyku.baslik,
      A.etkinlik,
      A.ogretmenNotu,
    ]);
  });
});
