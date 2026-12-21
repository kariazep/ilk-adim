// Boşta kilit kararı: saf işlev (Y6-6 kartı A2, G12).
import { describe, expect, it } from 'vitest';
import { BOSTA_SECENEKLERI, VARSAYILAN_BOSTA, bostaKarari } from '../src/cekirdek/kilit/bosta.ts';

const T0 = 1_800_000_000_000;

describe('bostaKarari', () => {
  it('seçenekler 5 / 10 / 15 / 30, varsayılan 10', () => {
    expect([...BOSTA_SECENEKLERI]).toEqual([5, 10, 15, 30]);
    expect(VARSAYILAN_BOSTA).toBe(10);
  });

  it.each(BOSTA_SECENEKLERI.map((d) => [d]))('%i dakika: eşik tam dakikada true, 1 ms eksiğinde false', (bostaDakika) => {
    const esik = bostaDakika * 60_000;
    expect(bostaKarari({ simdi: T0 + esik, sonEtkinlik: T0, bostaDakika })).toBe(true);
    expect(bostaKarari({ simdi: T0 + esik - 1, sonEtkinlik: T0, bostaDakika })).toBe(false);
    expect(bostaKarari({ simdi: T0, sonEtkinlik: T0, bostaDakika })).toBe(false);
  });

  it('sonEtkinlik gelecekte 60 sn’den çok ileride → true; 59 sn ileride → false', () => {
    expect(bostaKarari({ simdi: T0, sonEtkinlik: T0 + 60_001, bostaDakika: 10 })).toBe(true);
    expect(bostaKarari({ simdi: T0, sonEtkinlik: T0 + 61_000, bostaDakika: 10 })).toBe(true);
    expect(bostaKarari({ simdi: T0, sonEtkinlik: T0 + 59_000, bostaDakika: 10 })).toBe(false);
  });
});
