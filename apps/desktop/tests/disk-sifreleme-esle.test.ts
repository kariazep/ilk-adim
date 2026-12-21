// Disk şifrelemesi eşlemesi (Y6-7 kartı A1, G2): kapalı devre — yalnız tam olarak 1 "açık"tır.
import { describe, expect, it } from 'vitest';
import { diskDurumu } from '../src/cekirdek/disk-sifreleme/esle.ts';

describe('diskDurumu (G2)', () => {
  it('1 → açık', () => {
    expect(diskDurumu(1)).toEqual({ durum: 'acik' });
  });

  it('2 → kilitli / kapali', () => {
    expect(diskDurumu(2)).toEqual({ durum: 'kilitli', neden: 'kapali' });
  });

  it('3 → kilitli / sifreleniyor', () => {
    expect(diskDurumu(3)).toEqual({ durum: 'kilitli', neden: 'sifreleniyor' });
  });

  it('4 → kilitli / cozuluyor', () => {
    expect(diskDurumu(4)).toEqual({ durum: 'kilitli', neden: 'cozuluyor' });
  });

  it('5 → kilitli / askida', () => {
    expect(diskDurumu(5)).toEqual({ durum: 'kilitli', neden: 'askida' });
  });

  it('8 → kilitli / etkin-degil', () => {
    expect(diskDurumu(8)).toEqual({ durum: 'kilitli', neden: 'etkin-degil' });
  });

  it('0 → kilitli / okunamadi', () => {
    expect(diskDurumu(0)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });

  it('7 → kilitli / okunamadi', () => {
    expect(diskDurumu(7)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });

  it('-1 → kilitli / okunamadi', () => {
    expect(diskDurumu(-1)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });

  it('null → kilitli / okunamadi', () => {
    expect(diskDurumu(null)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });

  it('tam sayı olmayan ve sonlu olmayan değerler açmaz (1.5, NaN, Infinity)', () => {
    for (const ham of [1.5, 0.9999999, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(diskDurumu(ham), String(ham)).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    }
  });
});
