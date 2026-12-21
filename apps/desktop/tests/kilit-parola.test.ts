// Uygulama parolasının kuralı ve scrypt özeti (Y6-6 kartı A2, G4, G5).
import { describe, expect, it } from 'vitest';
import {
  PAROLA_EN_AZ,
  PAROLA_EN_COK,
  parolaDogrula,
  parolaGecerliMi,
  parolaOzetle,
} from '../src/cekirdek/kilit/parola.ts';

describe('parolaGecerliMi', () => {
  it('sınırlar 8 ve 128', () => {
    expect(PAROLA_EN_AZ).toBe(8);
    expect(PAROLA_EN_COK).toBe(128);
  });

  it('7 karakter ret, 8 kabul, 128 kabul, 129 ret', () => {
    expect(parolaGecerliMi('a'.repeat(7))).toBe(false);
    expect(parolaGecerliMi('a'.repeat(8))).toBe(true);
    expect(parolaGecerliMi('a'.repeat(128))).toBe(true);
    expect(parolaGecerliMi('a'.repeat(129))).toBe(false);
  });

  it('dize olmayan girdi ret', () => {
    for (const girdi of [undefined, null, 12345678, ['a'.repeat(8)], { length: 8 }, true]) {
      expect(parolaGecerliMi(girdi)).toBe(false);
    }
  });

  it('boşluk kırpılmaz: yedi harf + boşluk sekiz karakterdir; Türkçe harfler sayılır', () => {
    expect(parolaGecerliMi('abcdefg ')).toBe(true);
    expect(parolaGecerliMi('        ')).toBe(true);
    expect(parolaGecerliMi('şğüıöçİ')).toBe(false);
    expect(parolaGecerliMi('şğüıöçİŞ')).toBe(true);
  });
});

describe('parolaOzetle ve parolaDogrula', () => {
  it('özet kaydı: N 65 536, r 8, p 1, tuz 16 bayt, özet 32 bayt', async () => {
    const kayit = await parolaOzetle('dogru-parola-1');
    expect(kayit.N).toBe(65_536);
    expect(kayit.r).toBe(8);
    expect(kayit.p).toBe(1);
    expect(Buffer.from(kayit.tuz, 'base64')).toHaveLength(16);
    expect(Buffer.from(kayit.ozet, 'base64')).toHaveLength(32);
    expect(Object.keys(kayit).sort()).toEqual(['N', 'ozet', 'p', 'r', 'tuz']);
  });

  it('aynı parola iki kez özetlenince tuz ve özet farklı', async () => {
    const a = await parolaOzetle('ayni-parola-1');
    const b = await parolaOzetle('ayni-parola-1');
    expect(a.tuz).not.toBe(b.tuz);
    expect(a.ozet).not.toBe(b.ozet);
  });

  it('doğru parola doğrulanır, bir karakter farklısı doğrulanmaz', async () => {
    const kayit = await parolaOzetle('dogru-parola-1');
    expect(await parolaDogrula('dogru-parola-1', kayit)).toBe(true);
    expect(await parolaDogrula('dogru-parola-2', kayit)).toBe(false);
    expect(await parolaDogrula('Dogru-parola-1', kayit)).toBe(false);
  });

  it('Türkçe harfli ve boşluklu parola birebir (kırpılmadan) doğrulanır', async () => {
    const parola = ' Çiğdem öğretmen şu ı İ ';
    const kayit = await parolaOzetle(parola);
    expect(await parolaDogrula(parola, kayit)).toBe(true);
    expect(await parolaDogrula(parola.trim(), kayit)).toBe(false);
    expect(await parolaDogrula(parola.normalize('NFD'), kayit)).toBe(false);
  });

  it('rastgelelik dışarıdan verilince tuz ondan gelir', async () => {
    const istenen: number[] = [];
    const kayit = await parolaOzetle('dogru-parola-1', (bayt) => {
      istenen.push(bayt);
      return Buffer.alloc(bayt, 7);
    });
    expect(istenen).toEqual([16]);
    expect(kayit.tuz).toBe(Buffer.alloc(16, 7).toString('base64'));
  });

  it('kayıt özeti 32 bayt değilse doğrulama false (hata fırlatmaz)', async () => {
    const kayit = await parolaOzetle('dogru-parola-1');
    const kisa = { ...kayit, ozet: Buffer.alloc(16).toString('base64') };
    expect(await parolaDogrula('dogru-parola-1', kisa)).toBe(false);
  });
});
