// Sürüm karşılaştırması (Y8-5 kartı GN-6; G4, L9): yalnız `x.y.z` biçimindeki ve kuruludan büyük sürüm "büyük"tür.
import { describe, expect, it } from 'vitest';
import { surumBuyukMu } from '../src/cekirdek/guncelleme/surum.ts';

describe('surumBuyukMu (GN-6)', () => {
  it('GN-6 — sayısal karşılaştırma: 0.9.10 > 0.9.9, 1.0.0 > 0.99.99, 0.10.0 > 0.9.99', () => {
    expect(surumBuyukMu('0.9.10', '0.9.9')).toBe(true);
    expect(surumBuyukMu('1.0.0', '0.99.99')).toBe(true);
    expect(surumBuyukMu('0.10.0', '0.9.99')).toBe(true);
    expect(surumBuyukMu('0.9.1', '0.9.0')).toBe(true);
  });

  it('GN-6 — eşit ve küçük sürüm büyük değildir', () => {
    expect(surumBuyukMu('0.9.0', '0.9.0')).toBe(false);
    expect(surumBuyukMu('0.8.0', '0.9.0')).toBe(false);
    expect(surumBuyukMu('0.9.9', '0.9.10')).toBe(false);
    expect(surumBuyukMu('0.99.99', '1.0.0')).toBe(false);
  });

  it('GN-6 — ön sürüm ya da yapı eki taşıyan sürüm büyük değildir', () => {
    expect(surumBuyukMu('1.0.0-beta.1', '0.9.0')).toBe(false);
    expect(surumBuyukMu('1.0.0+derleme.5', '0.9.0')).toBe(false);
  });

  it('GN-6 — boş, bozuk ve dize olmayan değer büyük değildir (aday da kurulu da)', () => {
    for (const bozuk of ['', ' ', '1', '1.0', '1.0.0.0', 'v1.0.0', '01.0.0', '1.0.x', ' 1.0.0', '1.0.0 ', '-1.0.0']) {
      expect(surumBuyukMu(bozuk, '0.9.0')).toBe(false);
    }
    expect(surumBuyukMu('1.0.0', '')).toBe(false);
    expect(surumBuyukMu('1.0.0', 'bozuk')).toBe(false);
    expect(surumBuyukMu(null as unknown as string, '0.9.0')).toBe(false);
    expect(surumBuyukMu(100 as unknown as string, '0.9.0')).toBe(false);
  });
});
