import { describe, it, expect, beforeEach } from 'vitest';
import { okuTema, uygulaTema, TEMA_ANAHTARI } from '../../src/lib/theme';

// jsdom'da window.matchMedia varsayılan olarak TANIMSIZDIR — mock'lanmadan
// "sistem koyu tercihi" dallarını hiçbir test GERÇEKTEN egzersiz etmez (Düzeltme
// turu 1, CRITICAL bulgu: theme.ts ile public/theme-init.js'in fail-safe
// davranışı ayrışmıştı ama testler bunu yakalamıyordu çünkü matchMedia
// tanımsızken `window.matchMedia?.(...)` her zaman undefined'a düşüyordu).
function matchMediaKur(koyuMu: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (q: string) => ({
      matches: koyuMu,
      media: q,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('kayıt yoksa açık temaya düşer', () => {
    expect(okuTema()).toBe('acik');
  });

  it('kayıtlı tercihi okur', () => {
    localStorage.setItem(TEMA_ANAHTARI, 'koyu');
    expect(okuTema()).toBe('koyu');
  });

  it('bozuk kayıt açık temaya düşer (fail-safe)', () => {
    localStorage.setItem(TEMA_ANAHTARI, 'mor');
    expect(okuTema()).toBe('acik');
  });

  it('kayıt YOKken sistem koyu tercihini izler', () => {
    matchMediaKur(true);
    expect(okuTema()).toBe('koyu');
  });

  it('BOZUK kayıtta sistem koyu olsa bile açık temaya düşer (public/theme-init.js ile aynı karar)', () => {
    matchMediaKur(true);
    localStorage.setItem(TEMA_ANAHTARI, 'mor');
    expect(okuTema()).toBe('acik');
  });

  it('uygulaTema koyu için dark sınıfını ekler ve kaydeder', () => {
    uygulaTema('koyu');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(TEMA_ANAHTARI)).toBe('koyu');
  });

  it('uygulaTema açık için dark sınıfını kaldırır', () => {
    uygulaTema('koyu');
    uygulaTema('acik');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(TEMA_ANAHTARI)).toBe('acik');
  });
});
