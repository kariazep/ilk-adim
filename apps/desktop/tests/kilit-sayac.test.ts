// Yanlış deneme sayacı: saf işlevler (Y6-6 kartı A2, G8).
import { describe, expect, it } from 'vitest';
import { kalanBekleme, sayaciSifirla, yanlisIsle, type SayacKaydi } from '../src/cekirdek/kilit/sayac.ts';

const T0 = 1_800_000_000_000;

function yanlislar(adet: number, simdi = T0): SayacKaydi {
  let kayit = sayaciSifirla(simdi);
  for (let i = 0; i < adet; i += 1) kayit = yanlisIsle(kayit, simdi);
  return kayit;
}

describe('yanlisIsle — G8 tablosu', () => {
  it.each([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 60_000],
    [6, 120_000],
    [7, 240_000],
    [8, 480_000],
    [9, 900_000],
    [20, 900_000],
  ])('%i. yanlış → %i ms bekleme', (adet, beklemeMs) => {
    const kayit = yanlislar(adet);
    expect(kayit.yanlis).toBe(adet);
    expect(kayit.beklemeMs).toBe(beklemeMs);
  });

  it('bekleme yanlışın işlendiği andan başlar', () => {
    const kayit = yanlisIsle(yanlislar(4, T0), T0 + 5_000);
    expect(kayit).toEqual({ yanlis: 5, beklemeMs: 60_000, baslangic: T0 + 5_000, sonGorulen: T0 + 5_000 });
  });

  it('girdi kaydı değişmez (saf)', () => {
    const once = yanlislar(4);
    const kopya = { ...once };
    yanlisIsle(once, T0 + 1);
    expect(once).toEqual(kopya);
  });
});

describe('kalanBekleme', () => {
  it('bekleme yokken 0', () => {
    expect(kalanBekleme(yanlislar(3), T0 + 10).kalanMs).toBe(0);
    expect(kalanBekleme(sayaciSifirla(T0), T0).kalanMs).toBe(0);
  });

  it('bekleme sürerken kalanMs azalır, bitince 0', () => {
    const kayit = yanlislar(5);
    expect(kalanBekleme(kayit, T0).kalanMs).toBe(60_000);
    expect(kalanBekleme(kayit, T0 + 1_000).kalanMs).toBe(59_000);
    expect(kalanBekleme(kayit, T0 + 59_999).kalanMs).toBe(1);
    expect(kalanBekleme(kayit, T0 + 60_000).kalanMs).toBe(0);
    expect(kalanBekleme(kayit, T0 + 600_000).kalanMs).toBe(0);
  });

  it('sonGorulen ileri taşınır', () => {
    expect(kalanBekleme(yanlislar(5), T0 + 1_000).kayit.sonGorulen).toBe(T0 + 1_000);
  });

  it('saat geri alınınca (simdi < sonGorulen) kalanMs tam beklemeMs’e döner ve baslangic güncellenir', () => {
    const ilk = kalanBekleme(yanlislar(6), T0 + 100_000); // 120 sn beklemenin 20 sn'si kaldı
    expect(ilk.kalanMs).toBe(20_000);
    const geri = kalanBekleme(ilk.kayit, T0 + 50_000);
    expect(geri.kalanMs).toBe(120_000);
    expect(geri.kayit.baslangic).toBe(T0 + 50_000);
    expect(geri.kayit.sonGorulen).toBe(T0 + 50_000);
    expect(geri.kayit.yanlis).toBe(6);
    expect(kalanBekleme(geri.kayit, T0 + 60_000).kalanMs).toBe(110_000);
  });

  it('saat bekleme başlangıcından da öncesine alınırsa bekleme yine o andan yeniden başlar', () => {
    const geri = kalanBekleme(yanlislar(5), T0 - 3_600_000);
    expect(geri.kalanMs).toBe(60_000);
    expect(geri.kayit.baslangic).toBe(T0 - 3_600_000);
  });

  it('bitmiş bekleme saat geri alınınca yeniden başlamaz', () => {
    const bitti = kalanBekleme(yanlislar(5), T0 + 120_000);
    expect(bitti.kalanMs).toBe(0);
    expect(kalanBekleme(bitti.kayit, T0 + 90_000).kalanMs).toBe(0);
  });

  it('saat ileri alınınca bekleme biter (belgelenmiş davranış: kart "açık kalanlar")', () => {
    expect(kalanBekleme(yanlislar(9), T0 + 900_000).kalanMs).toBe(0);
    expect(kalanBekleme(yanlislar(9), T0 + 24 * 3_600_000).kalanMs).toBe(0);
  });
});

describe('sayaciSifirla', () => {
  it('yanlis 0, bekleme 0, zamanlar şimdi', () => {
    expect(sayaciSifirla(T0)).toEqual({ yanlis: 0, beklemeMs: 0, baslangic: T0, sonGorulen: T0 });
  });
});
