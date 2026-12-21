// Kurtarma anahtarının üretimi ve düzlemesi (Y6-6 kartı A2, G6).
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kurtarmaAnahtariniDuzle, kurtarmaAnahtariUret } from '../src/cekirdek/kilit/kurtarma-anahtari.ts';

const KALIP = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/;

describe('kurtarmaAnahtariUret', () => {
  it('kalıba uyar (tireli 29 karakter; I, L, O, U yok)', () => {
    for (let i = 0; i < 200; i += 1) {
      const anahtar = kurtarmaAnahtariUret();
      expect(anahtar).toMatch(KALIP);
      expect(anahtar).toHaveLength(29);
    }
  });

  it('15 bayt (120 bit) rastgelelik kullanır', () => {
    const istenen: number[] = [];
    kurtarmaAnahtariUret((bayt) => {
      istenen.push(bayt);
      return crypto.randomBytes(bayt);
    });
    expect(istenen).toEqual([15]);
  });

  it('aynı rastgelelik aynı anahtarı, farklısı farklı anahtarı verir; uçlar alfabenin uçlarına iner', () => {
    const sifir = kurtarmaAnahtariUret((bayt) => Buffer.alloc(bayt, 0));
    const dolu = kurtarmaAnahtariUret((bayt) => Buffer.alloc(bayt, 0xff));
    expect(sifir).toBe('0000-0000-0000-0000-0000-0000');
    expect(dolu).toBe('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    expect(kurtarmaAnahtariUret()).not.toBe(kurtarmaAnahtariUret());
  });

  it('120 bitin her biri anahtara yansır (tek bit farkı farklı anahtar)', () => {
    const anahtarlar = new Set<string>();
    for (let bit = 0; bit < 120; bit += 1) {
      const veri = Buffer.alloc(15, 0);
      veri[Math.floor(bit / 8)] = 1 << (bit % 8);
      anahtarlar.add(kurtarmaAnahtariUret(() => veri));
    }
    expect(anahtarlar.size).toBe(120);
  });
});

describe('kurtarmaAnahtariniDuzle', () => {
  it('tireli, tiresiz, küçük harfli ve boşluklu yazım aynı 24 karaktere iner', () => {
    const anahtar = kurtarmaAnahtariUret();
    const duz = anahtar.replaceAll('-', '');
    expect(duz).toHaveLength(24);
    expect(kurtarmaAnahtariniDuzle(anahtar)).toBe(duz);
    expect(kurtarmaAnahtariniDuzle(duz)).toBe(duz);
    expect(kurtarmaAnahtariniDuzle(anahtar.toLowerCase())).toBe(duz);
    expect(kurtarmaAnahtariniDuzle(` ${anahtar.replaceAll('-', ' ')} `)).toBe(duz);
    expect(kurtarmaAnahtariniDuzle(duz.toLowerCase().replace(/(.{4})/g, '$1 - '))).toBe(duz);
  });

  it('O → 0, I ve L → 1 (büyük ve küçük harf)', () => {
    expect(kurtarmaAnahtariniDuzle('OOOO-IIII-LLLL-oooo-iiii-llll')).toBe('000011111111000011111111');
  });

  it('23 ve 25 karakter, U içeren ve dize olmayan girdi null', () => {
    expect(kurtarmaAnahtariniDuzle('0'.repeat(23))).toBeNull();
    expect(kurtarmaAnahtariniDuzle('0'.repeat(25))).toBeNull();
    expect(kurtarmaAnahtariniDuzle(`U${'0'.repeat(23)}`)).toBeNull();
    expect(kurtarmaAnahtariniDuzle(`u${'0'.repeat(23)}`)).toBeNull();
    expect(kurtarmaAnahtariniDuzle(`Ş${'0'.repeat(23)}`)).toBeNull();
    expect(kurtarmaAnahtariniDuzle('')).toBeNull();
    for (const girdi of [undefined, null, 123, ['0'.repeat(24)], {}]) {
      expect(kurtarmaAnahtariniDuzle(girdi)).toBeNull();
    }
  });
});
