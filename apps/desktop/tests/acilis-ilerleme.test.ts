// Açılış ilerlemesi (Y6-5 kartı A3, G10): göç olayından ekrandaki yüzdeye. Saf; sunucu başlatılmaz.
import { describe, expect, it } from 'vitest';
import { ilerlemeYuzdesi } from '../src/cekirdek/acilis-ilerleme.ts';
import type { GocOlayi } from '../src/cekirdek/goc.ts';

const olay = (adim: GocOlayi['adim'], tamamlanan = 0, toplam = 1): GocOlayi => ({ adim, tamamlanan, toplam });

describe('ilerlemeYuzdesi — G10 tablosu', () => {
  it('kume 5, sunucu 20, taklit 22, tohum 95, bitti 97', () => {
    expect(ilerlemeYuzdesi(0, olay('kume'))).toBe(5);
    expect(ilerlemeYuzdesi(0, olay('sunucu'))).toBe(20);
    expect(ilerlemeYuzdesi(0, olay('taklit', 0, 6))).toBe(22);
    expect(ilerlemeYuzdesi(0, olay('taklit', 6, 6))).toBe(22);
    expect(ilerlemeYuzdesi(0, olay('tohum'))).toBe(95);
    expect(ilerlemeYuzdesi(0, olay('bitti', 1, 1))).toBe(97);
  });

  it('goc: 25 + 70 × tamamlanan / toplam', () => {
    expect(ilerlemeYuzdesi(0, olay('goc', 0, 291))).toBe(25);
    expect(ilerlemeYuzdesi(0, olay('goc', 146, 291))).toBe(60);
    expect(ilerlemeYuzdesi(0, olay('goc', 291, 291))).toBe(95);
  });

  it('goc toplamı 0 ise 95 (kurulu kök)', () => {
    expect(ilerlemeYuzdesi(20, olay('goc', 0, 0))).toBe(95);
  });

  it('sonuç tam sayıdır', () => {
    for (let t = 0; t <= 291; t++) expect(Number.isInteger(ilerlemeYuzdesi(0, olay('goc', t, 291)))).toBe(true);
  });
});

describe('ilerlemeYuzdesi — yalnız artar', () => {
  it('önceki 60 iken gelen kume olayı 60 döndürür', () => {
    expect(ilerlemeYuzdesi(60, olay('kume'))).toBe(60);
  });

  it('K3 yeni kurulum dizisi baştan sona işlenince değerler hiç azalmaz ve son değer 97', () => {
    const dizi: GocOlayi[] = [olay('kume', 0, 1), olay('sunucu', 0, 1)];
    for (let i = 0; i <= 6; i++) dizi.push(olay('taklit', i, 6));
    for (let i = 0; i <= 291; i++) dizi.push(olay('goc', i, 291));
    dizi.push(olay('bitti', 1, 1));

    let yuzde = 0;
    const gorulen: number[] = [];
    for (const o of dizi) {
      const yeni = ilerlemeYuzdesi(yuzde, o);
      expect(yeni).toBeGreaterThanOrEqual(yuzde);
      expect(yeni).toBeLessThanOrEqual(97);
      yuzde = yeni;
      gorulen.push(yeni);
    }
    expect(yuzde).toBe(97);
    expect(new Set(gorulen).size).toBeGreaterThan(3);
  });

  it('kurulu kök dizisi (sunucu → goc 0 / 0 → bitti) 20 → 95 → 97', () => {
    let yuzde = 0;
    const gorulen = [olay('sunucu'), olay('goc', 0, 0), olay('bitti', 1, 1)].map((o) => (yuzde = ilerlemeYuzdesi(yuzde, o)));
    expect(gorulen).toEqual([20, 95, 97]);
  });
});
