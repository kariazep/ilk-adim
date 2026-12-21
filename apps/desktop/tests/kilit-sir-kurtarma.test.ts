// Arka uç başlamadan, sırlar bilinmeden emanetten kurtarma (Y6-6 kartı A2, G16, K-Y6-17 (a)).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { kilitDosyasiniOku } from '../src/cekirdek/kilit/depo.ts';
import { emanetBeklemeSn, emanettenKurtar, emanetVarMi } from '../src/cekirdek/kilit/sir-kurtarma.ts';
import { kilitYoneticisi, type KilitYoneticisi } from '../src/cekirdek/kilit/yonetici.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import { bilgisayardanAc, type AnahtarDeposu } from '../src/cekirdek/yedek/anahtar.ts';

const PAROLA = 'kurtarma-deneme-parolasi';
const YANLIS_ANAHTAR = '0000-0000-0000-0000-0000-0000';
const T0 = 1_800_000_000_000;
const SIRLAR: VeritabaniSirlari = {
  postgresParolasi: 'pgKurtarmaDeneme_0123456789abcd',
  authenticatorParolasi: 'auKurtarmaDeneme_0123456789abcd',
  jwtGizlisi: 'jwtKurtarmaDeneme_0123456789abcdef0123456789abcd',
};

let kok: string;
let dosya: string;
let saat: number;
let depo: AnahtarDeposu;
const simdi = (): number => saat;

// Windows korumasının sahtesi: başka anahtarlı depo (koruması değişmiş Windows) çözemez.
function sahteDepo(tuz: number): AnahtarDeposu {
  const isaret = Buffer.from([0x44, 0x50, tuz]);
  return {
    async sifrele(metin) {
      return Buffer.concat([isaret, Buffer.from(metin, 'utf8').map((b) => b ^ tuz)]);
    },
    async coz(veri) {
      if (!veri.subarray(0, 3).equals(isaret)) throw new Error('çözülemedi');
      return { metin: Buffer.from(veri.subarray(3).map((b) => b ^ tuz)).toString('utf8'), yenidenSifrele: false };
    },
  };
}

function sayac(): number {
  const okuma = kilitDosyasiniOku(dosya);
  if (okuma.tur !== 'tamam') throw new Error('kilit dosyası okunamadı');
  return okuma.kayit.sayac.yanlis;
}

function yonetici(kilitKuruldu: boolean): KilitYoneticisi {
  return kilitYoneticisi({ dosya, sirlar: SIRLAR, depo, kilitKuruldu, isaretiYaz: async () => {}, simdi });
}

async function kur(): Promise<string> {
  const y = yonetici(false);
  const hazir = await y.parolaHazirla(PAROLA);
  if (!hazir.tamam) throw new Error('hazırlanamadı');
  expect(await y.parolaOnayla()).toBe(true);
  return hazir.kurtarmaAnahtari;
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-sir-kurtarma-'));
  dosya = path.join(kok, 'kilit.json');
  saat = T0;
  depo = sahteDepo(0x5a);
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

describe('emanetVarMi', () => {
  it('geçerli dosya true; yok ve okunamayan false', async () => {
    expect(emanetVarMi(dosya)).toBe(false);
    fs.writeFileSync(dosya, '{"s":1}');
    expect(emanetVarMi(dosya)).toBe(false);
    fs.rmSync(dosya);
    await kur();
    expect(emanetVarMi(dosya)).toBe(true);
  });
});

describe('emanettenKurtar', () => {
  it('doğru anahtar üç sırrı birebir verir (tireli ya da küçük harfli tiresiz)', async () => {
    const anahtar = await kur();
    expect(await emanettenKurtar({ dosya, depo, anahtar, simdi })).toEqual({ tamam: true, sirlar: SIRLAR });
    expect(await emanettenKurtar({ dosya, depo, anahtar: anahtar.replaceAll('-', '').toLowerCase(), simdi })).toEqual({
      tamam: true,
      sirlar: SIRLAR,
    });
  });

  it('yanlış anahtar yanlis ve dosyadaki sayaç artmış; biçimsiz ve dize olmayan anahtar da yanlış sayılır', async () => {
    await kur();
    expect(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi })).toEqual({ tamam: false, hata: 'yanlis', beklemeSn: 0 });
    expect(sayac()).toBe(1);
    expect(await emanettenKurtar({ dosya, depo, anahtar: 'kisa', simdi })).toMatchObject({ hata: 'yanlis' });
    expect(await emanettenKurtar({ dosya, depo, anahtar: 42, simdi })).toMatchObject({ hata: 'yanlis' });
    expect(sayac()).toBe(3);
  });

  it('sayım doğrulamadan önce yazılır', async () => {
    await kur();
    const vaat = emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi });
    expect(sayac()).toBe(1);
    await vaat;
  });

  it('beş yanlıştan sonra doğru anahtar bekle; emanetBeklemeSn bekleme süresini verir; bitince açar ve sayaç 0', async () => {
    const anahtar = await kur();
    for (let i = 0; i < 4; i += 1) await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi });
    expect(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi })).toEqual({ tamam: false, hata: 'yanlis', beklemeSn: 60 });
    expect(emanetBeklemeSn(dosya, simdi)).toBe(60);
    expect(await emanettenKurtar({ dosya, depo, anahtar, simdi })).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    expect(sayac()).toBe(5);
    saat += 61_000;
    expect(emanetBeklemeSn(dosya, simdi)).toBe(0);
    expect(await emanettenKurtar({ dosya, depo, anahtar, simdi })).toEqual({ tamam: true, sirlar: SIRLAR });
    expect(sayac()).toBe(0);
  });

  it('kilit yöneticisinin parola denemeleriyle aynı sayaç', async () => {
    const anahtar = await kur();
    const y = yonetici(true);
    for (let i = 0; i < 5; i += 1) await y.ac(`yanlis-parola-${i}`);
    expect(emanetBeklemeSn(dosya, simdi)).toBe(60);
    expect(await emanettenKurtar({ dosya, depo, anahtar, simdi })).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
  });

  it('dosya yok ya da okunamıyor → emanet-yok; emanetBeklemeSn 0', async () => {
    expect(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi })).toEqual({ tamam: false, hata: 'emanet-yok', beklemeSn: 0 });
    expect(emanetBeklemeSn(dosya, simdi)).toBe(0);
    fs.writeFileSync(dosya, 'bozuk{');
    expect(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi })).toEqual({ tamam: false, hata: 'emanet-yok', beklemeSn: 0 });
    expect(fs.readFileSync(dosya, 'utf8')).toBe('bozuk{');
  });

  it('YA-9 Windows koruması değişmiş kökte sırlar kurtarılınca Windows kopyası yeni depoyla yazılır; yedekVerisi yeniden çalışır, anahtar aynı', async () => {
    const kagit = await kur();
    const ilkVeri = await yonetici(true).yedekVerisi();
    if (ilkVeri === null) throw new Error('yedek verisi yok');
    depo = sahteDepo(0x33); // Windows koruması değişti
    expect(await yonetici(true).yedekVerisi()).toBeNull();
    expect(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi })).toMatchObject({ hata: 'yanlis' });
    expect(await yonetici(true).yedekVerisi()).toBeNull();
    expect(await emanettenKurtar({ dosya, depo, anahtar: kagit.toLowerCase(), simdi })).toEqual({ tamam: true, sirlar: SIRLAR });
    const okuma = kilitDosyasiniOku(dosya);
    if (okuma.tur !== 'tamam') throw new Error('kilit dosyası okunamadı');
    expect(okuma.kayit.sayac.yanlis).toBe(0);
    expect(await bilgisayardanAc(depo, okuma.kayit.yedek.bilgisayar)).toEqual(ilkVeri.anahtar);
    const veri = await yonetici(true).yedekVerisi();
    expect(veri?.anahtar).toEqual(ilkVeri.anahtar);
    expect(veri?.sarimlar).toEqual(ilkVeri.sarimlar);
  });

  it('YA-9 Windows koruması kullanılamıyorsa sırlar yine kurtarılır; kopya değişmez', async () => {
    const kagit = await kur();
    const once = kilitDosyasiniOku(dosya);
    depo = {
      sifrele: async () => {
        throw new Error('kullanılamıyor');
      },
      coz: async () => {
        throw new Error('kullanılamıyor');
      },
    };
    expect(await emanettenKurtar({ dosya, depo, anahtar: kagit, simdi })).toEqual({ tamam: true, sirlar: SIRLAR });
    const sonra = kilitDosyasiniOku(dosya);
    expect(once.tur === 'tamam' && sonra.tur === 'tamam' && sonra.kayit.yedek).toEqual(once.tur === 'tamam' && once.kayit.yedek);
  });

  it('dönen nesne yanlış denemede anahtar, parola ya da dosya yolu taşımaz', async () => {
    await kur();
    const sonuc = JSON.stringify(await emanettenKurtar({ dosya, depo, anahtar: YANLIS_ANAHTAR, simdi }));
    for (const deger of [YANLIS_ANAHTAR, PAROLA, dosya, 'kilit.json', SIRLAR.jwtGizlisi]) expect(sonuc.includes(deger)).toBe(false);
  });
});
