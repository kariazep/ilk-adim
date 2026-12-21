import { describe, expect, it } from 'vitest';
import { GuvenliDepoHatasi, guvenliDepoOlustur, type GuvenliDepoAltyapisi } from '../src/ana/guvenli-depo.ts';

const ACIK = 'acik-metin-ornegi-7Hq';

// Sahte altyapı: "şifreleme" metni ters çevirip önek ekler (yalnız gidiş-dönüşü sınamak için).
function sahte(ayar: { kullanilabilir?: boolean; yenidenSifrele?: boolean } = {}) {
  const cagrilar = { sifrele: 0, coz: 0 };
  const altyapi: GuvenliDepoAltyapisi = {
    isAsyncEncryptionAvailable: async () => ayar.kullanilabilir ?? true,
    encryptStringAsync: async (metin) => {
      cagrilar.sifrele++;
      return Buffer.from(`S1:${[...metin].reverse().join('')}`, 'utf8');
    },
    decryptStringAsync: async (veri) => {
      cagrilar.coz++;
      const metin = veri.toString('utf8');
      if (!metin.startsWith('S1:')) throw new Error(`çözülemedi: ${metin}`);
      return { result: [...metin.slice(3)].reverse().join(''), shouldReEncrypt: ayar.yenidenSifrele ?? false };
    },
  };
  return { altyapi, cagrilar };
}

async function hataMesaji(is: Promise<unknown>): Promise<GuvenliDepoHatasi> {
  try {
    await is;
  } catch (hata) {
    expect(hata).toBeInstanceOf(GuvenliDepoHatasi);
    return hata as GuvenliDepoHatasi;
  }
  throw new Error('hata bekleniyordu');
}

describe('guvenliDepoOlustur', () => {
  it('gidiş-dönüş: şifreli veri açık metni içermez, çözülünce aynı metin', async () => {
    const depo = guvenliDepoOlustur(sahte().altyapi);
    const sifreli = await depo.sifrele(ACIK);
    expect(Buffer.isBuffer(sifreli)).toBe(true);
    expect(sifreli.toString('utf8')).not.toContain(ACIK);
    expect(await depo.coz(sifreli)).toEqual({ metin: ACIK, yenidenSifrele: false });
  });

  it('Türkçe metin gidiş-dönüşte korunur', async () => {
    const depo = guvenliDepoOlustur(sahte().altyapi);
    expect((await depo.coz(await depo.sifrele('Şifre: ığüşöç İĞÜŞÖÇ'))).metin).toBe('Şifre: ığüşöç İĞÜŞÖÇ');
  });

  it('yenidenSifrele altyapının shouldReEncrypt değerini aktarır', async () => {
    const depo = guvenliDepoOlustur(sahte({ yenidenSifrele: true }).altyapi);
    expect(await depo.coz(await depo.sifrele(ACIK))).toEqual({ metin: ACIK, yenidenSifrele: true });
  });

  it('kullanilabilirMi altyapıyı yansıtır; altyapı fırlatırsa false', async () => {
    expect(await guvenliDepoOlustur(sahte({ kullanilabilir: true }).altyapi).kullanilabilirMi()).toBe(true);
    expect(await guvenliDepoOlustur(sahte({ kullanilabilir: false }).altyapi).kullanilabilirMi()).toBe(false);
    const { altyapi } = sahte();
    altyapi.isAsyncEncryptionAvailable = async () => {
      throw new Error('erişilemedi');
    };
    expect(await guvenliDepoOlustur(altyapi).kullanilabilirMi()).toBe(false);
  });

  it('kullanılamıyorsa sifrele ve coz GuvenliDepoHatasi verir, altyapıya hiç gidilmez', async () => {
    const { altyapi, cagrilar } = sahte({ kullanilabilir: false });
    const depo = guvenliDepoOlustur(altyapi);
    const h1 = await hataMesaji(depo.sifrele(ACIK));
    const h2 = await hataMesaji(depo.coz(Buffer.from('S1:x')));
    expect(cagrilar).toEqual({ sifrele: 0, coz: 0 });
    expect(h1.message).not.toContain(ACIK);
    expect(h2.name).toBe('GuvenliDepoHatasi');
  });

  it('şifrelemede altyapı hatası: fırlatılan mesaj açık metni içermez', async () => {
    const { altyapi } = sahte();
    altyapi.encryptStringAsync = async (metin) => {
      throw new Error(`şifrelenemedi: ${metin}`);
    };
    const hata = await hataMesaji(guvenliDepoOlustur(altyapi).sifrele(ACIK));
    expect(hata.message).not.toContain(ACIK);
    expect(String(hata.stack)).not.toContain(ACIK);
    expect(hata.cause).toBeUndefined();
  });

  it('çözmede altyapı hatası: fırlatılan mesaj şifreli veriyi ve açık metni içermez', async () => {
    const depo = guvenliDepoOlustur(sahte().altyapi);
    const bozuk = Buffer.from(`X9:${ACIK}`, 'utf8');
    const hata = await hataMesaji(depo.coz(bozuk));
    expect(hata.message).not.toContain(ACIK);
    expect(hata.message).not.toContain('X9:');
    expect(String(hata.stack)).not.toContain(ACIK);
    expect(hata.cause).toBeUndefined();
  });
});
