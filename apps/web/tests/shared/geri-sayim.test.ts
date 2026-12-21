import { describe, it, expect } from 'vitest';
import { geriSayimBicimle } from '@shared/lottery-ceremony';

// G41 Kura v2 (Görev 3) — @shared/lottery-ceremony:geriSayimBicimle. Spec
// docs/superpowers/specs/2026-08-27-kura-v2-design.md §6.1 son madde (biçim
// eşiği: >48 saat "N gün M saat" / 1-48 saat "HH:MM" / <1 saat "MM:SS").
// 4 dilim + iki sınır değeri (48 saat, 1 saat) + negatif kapsanır.

const SAAT_MS = 60 * 60 * 1000;
const DAKIKA_MS = 60 * 1000;

describe('@shared/lottery-ceremony — geriSayimBicimle (4 dilim)', () => {
  it('>48 saat → "N gün M saat" (77 saat = 3 gün 5 saat)', () => {
    expect(geriSayimBicimle(77 * SAAT_MS)).toBe('3 gün 5 saat');
  });

  it('1-48 saat aralığı → "HH:MM" (25 saat 30 dakika)', () => {
    expect(geriSayimBicimle(25 * SAAT_MS + 30 * DAKIKA_MS)).toBe('25:30');
  });

  it('<1 saat → "MM:SS" (5 dakika 20 saniye)', () => {
    expect(geriSayimBicimle(5 * DAKIKA_MS + 20 * 1000)).toBe('05:20');
  });

  it('çok küçük kalan süre → "MM:SS" (1.5 saniye, saniyeye AŞAĞI yuvarlanır)', () => {
    expect(geriSayimBicimle(1500)).toBe('00:01');
  });
});

describe('@shared/lottery-ceremony — geriSayimBicimle (sınır değerleri)', () => {
  it('TAM 48 saat → "N gün M saat" DEĞİL, "HH:MM" bucket\'ına düşer (48:00 — ">48" KATI eşitsizlik)', () => {
    expect(geriSayimBicimle(48 * SAAT_MS)).toBe('48:00');
  });

  it('48 saat + 1 dakika → "N gün M saat" bucket\'ına geçer (2 gün 0 saat — dakika bu dilimde GÖSTERİLMEZ)', () => {
    expect(geriSayimBicimle(48 * SAAT_MS + DAKIKA_MS)).toBe('2 gün 0 saat');
  });

  it('TAM 1 saat → "MM:SS" DEĞİL, "HH:MM" bucket\'ına düşer (01:00 — alt sınır DAHİL)', () => {
    expect(geriSayimBicimle(SAAT_MS)).toBe('01:00');
  });

  it('1 saatten 1 milisaniye az → "MM:SS" bucket\'ında kalır (59:59)', () => {
    expect(geriSayimBicimle(SAAT_MS - 1)).toBe('59:59');
  });
});

describe('@shared/lottery-ceremony — geriSayimBicimle (negatif / sıfır)', () => {
  it('negatif kalan süre (tarih geçti) → "00:00"', () => {
    expect(geriSayimBicimle(-1000)).toBe('00:00');
  });

  it('kalan süre tam sıfır → "00:00"', () => {
    expect(geriSayimBicimle(0)).toBe('00:00');
  });

  it('büyük negatif değer de "00:00" verir (taşma/tekrar hesaplama YOK)', () => {
    expect(geriSayimBicimle(-1000 * 60 * 60 * 100)).toBe('00:00');
  });
});

describe('@shared/lottery-ceremony — geriSayimBicimle (tr-TR sayı biçimi)', () => {
  it('gün/saat sayıları tr-TR biçiminde yazılır (binlik ayraç nokta) — 1234 gün örneği', () => {
    const kalanMs = (1234 * 24 + 3) * SAAT_MS + SAAT_MS; // 1234 gün 4 saat
    expect(geriSayimBicimle(kalanMs)).toBe('1.234 gün 4 saat');
  });
});
