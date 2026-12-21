// Aralık çözümleme (Y7-1 kartı G10, P1-1): saf işlev; tek aralık desteklenir, çoklu aralık ve bozuk metin yok sayılır
// (tam içerik), karşılanamayan aralık 416.
import { describe, expect, it } from 'vitest';
import { araligiCoz } from '../src/cekirdek/gecit/dosya-aralik.ts';

describe('araligiCoz', () => {
  it('başlık yoksa ya da boşsa tam içerik', () => {
    expect(araligiCoz(undefined, 100)).toEqual({ tur: 'tam' });
    expect(araligiCoz('', 100)).toEqual({ tur: 'tam' });
  });

  it('bytes=0-31 → ilk 32 bayt', () => {
    expect(araligiCoz('bytes=0-31', 100)).toEqual({ tur: 'parca', bas: 0, son: 31 });
  });

  it('bytes=5- → beşinci bayttan sona', () => {
    expect(araligiCoz('bytes=5-', 100)).toEqual({ tur: 'parca', bas: 5, son: 99 });
  });

  it('bytes=-5 → son beş bayt; boyuttan uzun sonek tüm dosya', () => {
    expect(araligiCoz('bytes=-5', 100)).toEqual({ tur: 'parca', bas: 95, son: 99 });
    expect(araligiCoz('bytes=-500', 100)).toEqual({ tur: 'parca', bas: 0, son: 99 });
  });

  it('boyuttan büyük son kırpılır', () => {
    expect(araligiCoz('bytes=10-1000', 100)).toEqual({ tur: 'parca', bas: 10, son: 99 });
  });

  it('bas > son geçersizdir ve yok sayılır (tam içerik)', () => {
    expect(araligiCoz('bytes=50-10', 100)).toEqual({ tur: 'tam' });
  });

  it('boyut dışı baş ve sıfır sonek karşılanamaz (416)', () => {
    expect(araligiCoz('bytes=100-', 100)).toEqual({ tur: 'karsilanamaz' });
    expect(araligiCoz('bytes=200-300', 100)).toEqual({ tur: 'karsilanamaz' });
    expect(araligiCoz('bytes=-0', 100)).toEqual({ tur: 'karsilanamaz' });
    expect(araligiCoz('bytes=0-31', 0)).toEqual({ tur: 'karsilanamaz' });
  });

  it('çoklu aralık yok sayılır (tam içerik)', () => {
    expect(araligiCoz('bytes=0-1, 5-6', 100)).toEqual({ tur: 'tam' });
    expect(araligiCoz('bytes=0-1,5-6', 100)).toEqual({ tur: 'tam' });
  });

  it('bozuk metin yok sayılır (tam içerik)', () => {
    for (const bozuk of ['bytes=', 'bytes=-', 'bytes=a-b', 'items=0-1', 'bytes 0-1', 'bytes=0x1-2', 'bytes=1.5-2', 'bytes=-1-2']) {
      expect(araligiCoz(bozuk, 100), bozuk).toEqual({ tur: 'tam' });
    }
  });

  it('büyük / küçük harf ve boşluk serbest', () => {
    expect(araligiCoz(' Bytes = 0-3 ', 100)).toEqual({ tur: 'parca', bas: 0, son: 3 });
  });
});
