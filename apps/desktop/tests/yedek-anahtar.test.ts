// Yedek anahtarı ve üç sarımı (Y8-2 kartı A3, G1, G2). Kimlikler: YA-1 … YA-4, YA-10.
import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { kurtarmaAnahtariUret } from '../src/cekirdek/kilit/kurtarma-anahtari.ts';
import { SCRYPT_PARAMETRELERI } from '../src/cekirdek/kilit/parola.ts';
import {
  YEDEK_SCRYPT,
  bilgisayaraSar,
  bilgisayardanAc,
  sarimGecerliMi,
  yedekAnahtariniSar,
  yedekAnahtariUret,
  yedekSariminiAc,
  type AnahtarDeposu,
  type SarimKaydi,
} from '../src/cekirdek/yedek/anahtar.ts';

const PAROLA = 'Yedek-Deneme-Parolasi-1';

function bitCevir(base64: string): string {
  const veri = Buffer.from(base64, 'base64');
  veri[0] ^= 0x01;
  return veri.toString('base64');
}

// Windows korumasının sahtesi: içeriği anahtarlı XOR ile "şifreler"; başka anahtarlı depo çözemez.
function sahteDepo(tuz: number): AnahtarDeposu {
  const isaret = Buffer.from([0x44, 0x50, tuz]);
  return {
    async sifrele(metin) {
      const veri = Buffer.from(metin, 'utf8').map((b) => b ^ tuz);
      return Buffer.concat([isaret, veri]);
    },
    async coz(veri) {
      if (!veri.subarray(0, 3).equals(isaret)) throw new Error('çözülemedi');
      return { metin: Buffer.from(veri.subarray(3).map((b) => b ^ tuz)).toString('utf8'), yenidenSifrele: false };
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('YA-1 sar → aç', () => {
  it('YA-1 parola ve kurtarma sarımı birebir açılır; kayıt yalnız scrypt + AES-256-GCM alanlarını taşır', async () => {
    const anahtar = yedekAnahtariUret();
    expect(anahtar).toHaveLength(32);
    const kurtarma = kurtarmaAnahtariUret();
    const parolaSarimi = await yedekAnahtariniSar({ anahtar, tur: 'parola', sir: PAROLA });
    const kurtarmaSarimi = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir: kurtarma });
    expect(Object.keys(parolaSarimi).sort()).toEqual(['N', 'etiket', 'iv', 'p', 'r', 'tuz', 'veri']);
    expect({ N: parolaSarimi.N, r: parolaSarimi.r, p: parolaSarimi.p }).toEqual(YEDEK_SCRYPT);
    expect({ N: kurtarmaSarimi.N, r: kurtarmaSarimi.r, p: kurtarmaSarimi.p }).toEqual(SCRYPT_PARAMETRELERI);
    expect(await yedekSariminiAc({ kayit: parolaSarimi, tur: 'parola', sir: PAROLA })).toEqual(anahtar);
    expect(await yedekSariminiAc({ kayit: kurtarmaSarimi, tur: 'kurtarma', sir: kurtarma })).toEqual(anahtar);
  });

  it('YA-1 yanlış sır ve yanlış tür → null (hata fırlatmaz)', async () => {
    const anahtar = yedekAnahtariUret();
    const kurtarma = kurtarmaAnahtariUret();
    const parolaSarimi = await yedekAnahtariniSar({ anahtar, tur: 'parola', sir: PAROLA });
    const kurtarmaSarimi = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir: kurtarma });
    expect(await yedekSariminiAc({ kayit: parolaSarimi, tur: 'parola', sir: `${PAROLA}x` })).toBeNull();
    expect(await yedekSariminiAc({ kayit: kurtarmaSarimi, tur: 'kurtarma', sir: kurtarmaAnahtariUret() })).toBeNull();
    expect(await yedekSariminiAc({ kayit: kurtarmaSarimi, tur: 'kurtarma', sir: 'gecersiz' })).toBeNull();
    expect(await yedekSariminiAc({ kayit: parolaSarimi, tur: 'kurtarma', sir: PAROLA })).toBeNull();
    expect(await yedekSariminiAc({ kayit: kurtarmaSarimi, tur: 'parola', sir: kurtarma })).toBeNull();
  });

  it('YA-1 değişmiş her alan → null', async () => {
    const anahtar = yedekAnahtariUret();
    const sir = kurtarmaAnahtariUret();
    const kayit = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir });
    const degismisler: SarimKaydi[] = [
      { ...kayit, tuz: bitCevir(kayit.tuz) },
      { ...kayit, iv: bitCevir(kayit.iv) },
      { ...kayit, etiket: bitCevir(kayit.etiket) },
      { ...kayit, veri: bitCevir(kayit.veri) },
      { ...kayit, N: kayit.N * 2 },
      { ...kayit, r: kayit.r + 1 },
      { ...kayit, p: kayit.p + 1 },
      { ...kayit, veri: Buffer.concat([Buffer.from(kayit.veri, 'base64'), Buffer.alloc(1)]).toString('base64') },
      { ...kayit, etiket: '' },
    ];
    for (const degismis of degismisler) {
      expect(await yedekSariminiAc({ kayit: degismis, tur: 'kurtarma', sir })).toBeNull();
    }
    expect(await yedekSariminiAc({ kayit, tur: 'kurtarma', sir })).toEqual(anahtar);
  });

  it('YA-1 aynı anahtar iki kez sarılınca iki farklı kayıt (tuz, iv ve veri farklı)', async () => {
    const anahtar = yedekAnahtariUret();
    const sir = kurtarmaAnahtariUret();
    const a = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir });
    const b = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir });
    expect(a.tuz).not.toBe(b.tuz);
    expect(a.iv).not.toBe(b.iv);
    expect(a.veri).not.toBe(b.veri);
    expect(yedekAnahtariUret()).not.toEqual(yedekAnahtariUret());
  });

  it('YA-1 rastgelelik dışarıdan verilebilir', async () => {
    const sabit = (bayt: number) => Buffer.alloc(bayt, 7);
    expect(yedekAnahtariUret(sabit)).toEqual(Buffer.alloc(32, 7));
    const sir = kurtarmaAnahtariUret();
    const a = await yedekAnahtariniSar({ anahtar: Buffer.alloc(32, 1), tur: 'kurtarma', sir, rastgele: sabit });
    const b = await yedekAnahtariniSar({ anahtar: Buffer.alloc(32, 1), tur: 'kurtarma', sir, rastgele: sabit });
    expect(a).toEqual(b);
  });

  it('YA-1 32 bayttan farklı anahtar sarılmaz; geçersiz kurtarma anahtarıyla sarım hata verir ve sırrı taşımaz', async () => {
    const sir = kurtarmaAnahtariUret();
    await expect(yedekAnahtariniSar({ anahtar: Buffer.alloc(31), tur: 'kurtarma', sir })).rejects.toThrow();
    const hata = await yedekAnahtariniSar({ anahtar: yedekAnahtariUret(), tur: 'kurtarma', sir: 'gizli-deger' }).catch(
      (e: unknown) => e,
    );
    expect(hata).toBeInstanceOf(Error);
    expect(JSON.stringify({ ileti: (hata as Error).message, ...(hata as object) })).not.toContain('gizli-deger');
  });
});

describe('YA-2 sarimGecerliMi', () => {
  it('YA-2 doğru sarımlar geçerli; N, r, p sabitten farklıysa (büyük ya da küçük) false ve scrypt hiç çağrılmaz', async () => {
    const anahtar = yedekAnahtariUret();
    const sir = kurtarmaAnahtariUret();
    const kurtarmaSarimi = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir });
    const parolaSarimi: SarimKaydi = { ...kurtarmaSarimi, ...YEDEK_SCRYPT };
    expect(sarimGecerliMi(kurtarmaSarimi, 'kurtarma')).toBe(true);
    expect(sarimGecerliMi(parolaSarimi, 'parola')).toBe(true);
    expect(sarimGecerliMi(kurtarmaSarimi, 'parola')).toBe(false);
    expect(sarimGecerliMi(parolaSarimi, 'kurtarma')).toBe(false);

    const scrypt = vi.spyOn(crypto, 'scrypt');
    for (const [tur, temel] of [
      ['parola', parolaSarimi],
      ['kurtarma', kurtarmaSarimi],
    ] as const) {
      const degisenler: SarimKaydi[] = [
        { ...temel, N: temel.N * 2 },
        { ...temel, N: temel.N / 2 },
        { ...temel, N: 2 ** 31 },
        { ...temel, r: temel.r + 1 },
        { ...temel, r: temel.r - 1 },
        { ...temel, p: temel.p + 1 },
        { ...temel, p: temel.p - 1 },
      ];
      for (const degisen of degisenler) {
        expect(sarimGecerliMi(degisen, tur)).toBe(false);
        expect(await yedekSariminiAc({ kayit: degisen, tur, sir })).toBeNull();
      }
    }
    expect(scrypt).not.toHaveBeenCalled();
  });

  it('YA-2 biçimi bozuk kayıt false: eksik / fazla alan, yanlış tür, yanlış uzunluk', async () => {
    const kayit = await yedekAnahtariniSar({ anahtar: yedekAnahtariUret(), tur: 'kurtarma', sir: kurtarmaAnahtariUret() });
    const eksik: Partial<SarimKaydi> = { ...kayit };
    delete eksik.veri;
    const bozuklar: unknown[] = [
      null,
      undefined,
      'metin',
      [],
      eksik,
      { ...kayit, fazla: 1 },
      { ...kayit, N: String(kayit.N) },
      { ...kayit, tuz: Buffer.alloc(15).toString('base64') },
      { ...kayit, iv: Buffer.alloc(16).toString('base64') },
      { ...kayit, etiket: Buffer.alloc(12).toString('base64') },
      { ...kayit, veri: Buffer.alloc(33).toString('base64') },
      { ...kayit, veri: `${kayit.veri} ` },
    ];
    for (const bozuk of bozuklar) expect(sarimGecerliMi(bozuk, 'kurtarma')).toBe(false);
    expect(sarimGecerliMi(kayit, 'kurtarma')).toBe(true);
  });
});

describe('YA-3 kurtarma anahtarının yazımı', () => {
  it('YA-3 küçük harf, boşluk ve tire farkı sonucu değiştirmez', async () => {
    const anahtar = yedekAnahtariUret();
    const tireli = kurtarmaAnahtariUret();
    const duz = tireli.replaceAll('-', '');
    const kayit = await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir: tireli.toLowerCase() });
    for (const yazim of [tireli, duz, duz.toLowerCase(), ` ${tireli.replaceAll('-', ' ')} `, tireli.replaceAll('-', '--')]) {
      expect(await yedekSariminiAc({ kayit, tur: 'kurtarma', sir: yazim })).toEqual(anahtar);
    }
  });
});

describe('YA-4 parola sarımının süresi', () => {
  it('YA-4 parola sarımı en az 500 ms sürer (üç ölçümün ortancası)', async () => {
    const anahtar = yedekAnahtariUret();
    const sureler: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const bas = performance.now();
      await yedekAnahtariniSar({ anahtar, tur: 'parola', sir: PAROLA });
      sureler.push(performance.now() - bas);
    }
    sureler.sort((a, b) => a - b);
    console.info(`YA-4 parola sarımı ortanca ${Math.round(sureler[1])} ms`);
    expect(sureler[1]).toBeGreaterThanOrEqual(500);
  });
});

describe('bilgisayar kopyası (Windows koruması)', () => {
  it('YA-1 bilgisayara sarılan anahtar aynı depoyla açılır; başka depo, bozuk metin ve hata veren depo → null', async () => {
    const anahtar = yedekAnahtariUret();
    const depo = sahteDepo(0x5a);
    const sarili = await bilgisayaraSar(depo, anahtar);
    expect(Buffer.from(sarili, 'base64').toString('base64')).toBe(sarili);
    expect(await bilgisayardanAc(depo, sarili)).toEqual(anahtar);
    expect(await bilgisayardanAc(sahteDepo(0x33), sarili)).toBeNull();
    expect(await bilgisayardanAc(depo, 'base64-degil!')).toBeNull();
    expect(await bilgisayardanAc(depo, '')).toBeNull();
    const kisa = await depo.sifrele(Buffer.alloc(31, 1).toString('base64'));
    expect(await bilgisayardanAc(depo, kisa.toString('base64'))).toBeNull();
    const metin = await depo.sifrele('anahtar degil');
    expect(await bilgisayardanAc(depo, metin.toString('base64'))).toBeNull();
    const hatali: AnahtarDeposu = {
      sifrele: depo.sifrele,
      coz: async () => {
        throw new Error('kullanılamıyor');
      },
    };
    expect(await bilgisayardanAc(hatali, sarili)).toBeNull();
  });
});

describe('YA-10 sızıntı', () => {
  it('YA-10 sarımların JSON metninde parola, kurtarma anahtarı ve yedek anahtarı (utf8, utf16, base64, hex) geçmez', async () => {
    const anahtar = yedekAnahtariUret();
    const kurtarma = kurtarmaAnahtariUret();
    const depo = sahteDepo(0x21);
    const metin = JSON.stringify({
      parola: await yedekAnahtariniSar({ anahtar, tur: 'parola', sir: PAROLA }),
      kurtarma: await yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir: kurtarma }),
      bilgisayar: await bilgisayaraSar(depo, anahtar),
    });
    const bayt = Buffer.from(metin, 'utf8');
    const arananlar = [PAROLA, kurtarma, kurtarma.replaceAll('-', ''), anahtar.toString('base64'), anahtar.toString('hex')];
    for (const aranan of arananlar) {
      expect(bayt.includes(Buffer.from(aranan, 'utf8'))).toBe(false);
      expect(bayt.includes(Buffer.from(aranan, 'utf16le'))).toBe(false);
    }
    expect(bayt.includes(anahtar)).toBe(false);
  });
});
