// Veritabanı sırlarının kurtarma anahtarıyla emaneti (Y6-6 kartı A1, A2, K-Y6-17 (a)).
import { describe, expect, it } from 'vitest';
import { emanetCoz, emanetSar } from '../src/cekirdek/kilit/emanet.ts';
import { kurtarmaAnahtariniDuzle, kurtarmaAnahtariUret } from '../src/cekirdek/kilit/kurtarma-anahtari.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';

function sirlar(): VeritabaniSirlari {
  return {
    postgresParolasi: 'pgEmanetDeneme_0123456789abcdef',
    authenticatorParolasi: 'auEmanetDeneme_0123456789abcdef',
    jwtGizlisi: 'jwtEmanetDeneme_0123456789abcdef0123456789abcdef',
  };
}

function yeniAnahtar(): { tireli: string; duz: string } {
  const tireli = kurtarmaAnahtariUret();
  const duz = kurtarmaAnahtariniDuzle(tireli);
  if (duz === null) throw new Error('anahtar düzlenemedi');
  return { tireli, duz };
}

function bitCevir(base64: string): string {
  const veri = Buffer.from(base64, 'base64');
  veri[0] ^= 0x01;
  return veri.toString('base64');
}

describe('emanetSar / emanetCoz', () => {
  it('sarılan sırlar doğru anahtarla birebir çözülür; kayıt AES-256-GCM ve scrypt alanlarını taşır', async () => {
    const { duz } = yeniAnahtar();
    const kayit = await emanetSar({ sirlar: sirlar(), anahtar: duz });
    expect(kayit.N).toBe(65_536);
    expect(kayit.r).toBe(8);
    expect(kayit.p).toBe(1);
    expect(Buffer.from(kayit.tuz, 'base64')).toHaveLength(16);
    expect(Buffer.from(kayit.iv, 'base64')).toHaveLength(12);
    expect(Buffer.from(kayit.etiket, 'base64')).toHaveLength(16);
    expect(Object.keys(kayit).sort()).toEqual(['N', 'etiket', 'iv', 'p', 'r', 'tuz', 'veri']);
    expect(await emanetCoz(kayit, duz)).toEqual(sirlar());
  });

  it('yanlış anahtar → null (hata fırlatmaz)', async () => {
    const kayit = await emanetSar({ sirlar: sirlar(), anahtar: yeniAnahtar().duz });
    expect(await emanetCoz(kayit, yeniAnahtar().duz)).toBeNull();
  });

  it('değiştirilmiş veri, etiket ve iv → null', async () => {
    const { duz } = yeniAnahtar();
    const kayit = await emanetSar({ sirlar: sirlar(), anahtar: duz });
    expect(await emanetCoz({ ...kayit, veri: bitCevir(kayit.veri) }, duz)).toBeNull();
    expect(await emanetCoz({ ...kayit, etiket: bitCevir(kayit.etiket) }, duz)).toBeNull();
    expect(await emanetCoz({ ...kayit, iv: bitCevir(kayit.iv) }, duz)).toBeNull();
    expect(await emanetCoz({ ...kayit, tuz: bitCevir(kayit.tuz) }, duz)).toBeNull();
    expect(await emanetCoz({ ...kayit, etiket: '' }, duz)).toBeNull();
  });

  it('aynı sırlar iki kez sarılınca tuz, iv ve veri farklı', async () => {
    const { duz } = yeniAnahtar();
    const a = await emanetSar({ sirlar: sirlar(), anahtar: duz });
    const b = await emanetSar({ sirlar: sirlar(), anahtar: duz });
    expect(a.tuz).not.toBe(b.tuz);
    expect(a.iv).not.toBe(b.iv);
    expect(a.veri).not.toBe(b.veri);
  });

  it('emanet kaydının JSON metninde üç sırrın hiçbiri ve anahtar (tireli, tiresiz) geçmez', async () => {
    const { tireli, duz } = yeniAnahtar();
    const metin = JSON.stringify(await emanetSar({ sirlar: sirlar(), anahtar: duz }));
    const s = sirlar();
    for (const deger of [s.postgresParolasi, s.authenticatorParolasi, s.jwtGizlisi, tireli, duz, 'postgresParolasi']) {
      expect(metin.includes(deger)).toBe(false);
    }
  });
});
