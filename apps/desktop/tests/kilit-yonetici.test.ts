// Kilit yöneticisi: dört durum, iki adımlı parola bağlama, yanlış sayacı, değiştirme, kurtarma, boşta süresi
// (Y6-6 kartı A1, A2, G2, G7, G8, G17). Saat sahtedir; parolalar ve sırlar bu teste özgü atılabilir değerlerdir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kilitDosyasiniOku, kilitDosyasiniYaz, type KilitKaydi } from '../src/cekirdek/kilit/depo.ts';
import { emanetCoz } from '../src/cekirdek/kilit/emanet.ts';
import { kilitYoneticisi, type KilitYoneticisi } from '../src/cekirdek/kilit/yonetici.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import {
  bilgisayardanAc,
  buBilgisayarinAnahtari,
  yedekSariminiAc,
  type AnahtarDeposu,
} from '../src/cekirdek/yedek/anahtar.ts';

// Parola türetme (scrypt) yavaştır: GitHub'ın Windows koşucusunda 11 test 5 sn'lik varsayılan sınıra takıldı
// (Y8-7b bulgu 2). Bu dosyanın tüm testleri için sınır tek yerden 30 sn.
vi.setConfig({ testTimeout: 30_000 });

const PAROLA = 'deneme-parolasi-1';
const YENI_PAROLA = 'yeni-deneme-parolasi-2';
const KALIP = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/;
const T0 = 1_800_000_000_000;

const SIRLAR: VeritabaniSirlari = {
  postgresParolasi: 'pgYoneticiDeneme_0123456789abcd',
  authenticatorParolasi: 'auYoneticiDeneme_0123456789abcd',
  jwtGizlisi: 'jwtYoneticiDeneme_0123456789abcdef0123456789abcd',
};

let kok: string;
let dosya: string;
let saat: number;
let isaretCagrisi: number;
let isaretHatasi: boolean;
let depo: AnahtarDeposu;
const gorulenAnahtarlar: string[] = [];
const gorulenYedekAnahtarlari: Buffer[] = [];

// Windows korumasının sahtesi: içeriği anahtarlı XOR ile "şifreler"; başka anahtarlı depo (koruması değişmiş Windows)
// çözemez.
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

function yonetici(kilitKuruldu = false): KilitYoneticisi {
  return kilitYoneticisi({
    dosya,
    sirlar: SIRLAR,
    depo,
    kilitKuruldu,
    isaretiYaz: async () => {
      isaretCagrisi += 1;
      if (isaretHatasi) throw new Error('işaret yazılamadı');
    },
    simdi: () => saat,
  });
}

function kayitOku(): KilitKaydi {
  const okuma = kilitDosyasiniOku(dosya);
  if (okuma.tur !== 'tamam') throw new Error(`kilit dosyası okunamadı: ${okuma.tur}`);
  return okuma.kayit;
}

// Parolası belirlenmiş, kilitli bir yönetici kurar; kurtarma anahtarını döndürür.
async function kuruluKilitli(): Promise<{ y: KilitYoneticisi; anahtar: string }> {
  const y = yonetici();
  const hazir = await y.parolaHazirla(PAROLA);
  if (!hazir.tamam) throw new Error('hazırlanamadı');
  gorulenAnahtarlar.push(hazir.kurtarmaAnahtari);
  expect(await y.parolaOnayla()).toBe(true);
  expect(y.kilitle()).toBe(true);
  return { y, anahtar: hazir.kurtarmaAnahtari };
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-kilit-yonetici-'));
  dosya = path.join(kok, 'kilit.json');
  saat = T0;
  isaretCagrisi = 0;
  isaretHatasi = false;
  depo = sahteDepo(0x5a);
});

// Yedek verisinin anahtarı; yoksa test düşer.
async function yedekAnahtari(y: KilitYoneticisi): Promise<Buffer> {
  const veri = await y.yedekVerisi();
  if (veri === null) throw new Error('yedek verisi yok');
  gorulenYedekAnahtarlari.push(veri.anahtar);
  return veri.anahtar;
}

function kayitSayacsiz(): Omit<KilitKaydi, 'sayac'> {
  const { sayac: _sayac, ...kalan } = kayitOku();
  void _sayac;
  return kalan;
}

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

describe('başlangıç durumu (G2)', () => {
  it('dosya yok + işaret yok → parola-yok', () => {
    expect(yonetici(false).durum()).toBe('parola-yok');
  });

  it('geçerli dosya → kilitli (işaretten bağımsız)', async () => {
    await kuruluKilitli();
    expect(yonetici(true).durum()).toBe('kilitli');
    expect(yonetici(false).durum()).toBe('kilitli');
  });

  it('dosya yok + işaret var → bozuk', () => {
    expect(yonetici(true).durum()).toBe('bozuk');
  });

  it('okunamayan dosya → bozuk (işaret olsun olmasın)', () => {
    fs.writeFileSync(dosya, 'bozuk{');
    expect(yonetici(false).durum()).toBe('bozuk');
    expect(yonetici(true).durum()).toBe('bozuk');
  });

  it('varsayılan boşta süresi 10 dakika', () => {
    expect(yonetici().bostaDakika()).toBe(10);
  });
});

describe('parola belirleme (G7)', () => {
  it('parolaHazirla anahtar döndürür ve diske HİÇBİR ŞEY yazmaz; durum parola-yok kalır', async () => {
    const y = yonetici();
    const sonuc = await y.parolaHazirla(PAROLA);
    expect(sonuc.tamam).toBe(true);
    if (!sonuc.tamam) return;
    gorulenAnahtarlar.push(sonuc.kurtarmaAnahtari);
    expect(sonuc.kurtarmaAnahtari).toMatch(KALIP);
    expect(Object.keys(sonuc).sort()).toEqual(['kurtarmaAnahtari', 'tamam']);
    expect(fs.readdirSync(kok)).toEqual([]);
    expect(isaretCagrisi).toBe(0);
    expect(y.durum()).toBe('parola-yok');
  });

  it('parolaOnayla dosyayı yazar, isaretiYaz’ı bir kez çağırır, durum acik', async () => {
    const y = yonetici();
    await y.parolaHazirla(PAROLA);
    expect(await y.parolaOnayla()).toBe(true);
    expect(fs.readdirSync(kok)).toEqual(['kilit.json']);
    expect(isaretCagrisi).toBe(1);
    expect(y.durum()).toBe('acik');
    const kayit = kayitOku();
    expect(kayit.sayac.yanlis).toBe(0);
    expect(kayit.bostaDakika).toBe(10);
    expect(await y.parolaOnayla()).toBe(false);
    expect(isaretCagrisi).toBe(1);
  });

  it('hazırlamadan onay false; dosya yazılmaz', async () => {
    const y = yonetici();
    expect(await y.parolaOnayla()).toBe(false);
    expect(fs.existsSync(dosya)).toBe(false);
    expect(y.durum()).toBe('parola-yok');
  });

  it('iki parolaHazirla iki farklı anahtar verir ve yalnız SONUNCUSU bağlanır', async () => {
    const y = yonetici();
    const ilk = await y.parolaHazirla(PAROLA);
    const ikinci = await y.parolaHazirla(YENI_PAROLA);
    if (!ilk.tamam || !ikinci.tamam) throw new Error('hazırlanamadı');
    gorulenAnahtarlar.push(ilk.kurtarmaAnahtari, ikinci.kurtarmaAnahtari);
    expect(ilk.kurtarmaAnahtari).not.toBe(ikinci.kurtarmaAnahtari);
    expect(await y.parolaOnayla()).toBe(true);
    const { emanet } = kayitOku();
    expect(await emanetCoz(emanet, ikinci.kurtarmaAnahtari.replaceAll('-', ''))).toEqual(SIRLAR);
    expect(await emanetCoz(emanet, ilk.kurtarmaAnahtari.replaceAll('-', ''))).toBeNull();
    y.kilitle();
    expect(await y.ac(PAROLA)).toMatchObject({ tamam: false, hata: 'yanlis' });
    expect(await y.ac(YENI_PAROLA)).toEqual({ tamam: true });
  });

  it('eşzamanlı iki hazırlıkta eskisi durum döner, yalnız sonuncusu bağlanır', async () => {
    const y = yonetici();
    const [ilk, ikinci] = await Promise.all([y.parolaHazirla(PAROLA), y.parolaHazirla(YENI_PAROLA)]);
    expect(ilk).toEqual({ tamam: false, hata: 'durum' });
    expect(ikinci.tamam).toBe(true);
    expect(await y.parolaOnayla()).toBe(true);
    y.kilitle();
    expect(await y.ac(YENI_PAROLA)).toEqual({ tamam: true });
  });

  it('geçersiz parola → gecersiz-parola; kilitli durumda parolaHazirla → durum', async () => {
    const y = yonetici();
    expect(await y.parolaHazirla('kisa')).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(await y.parolaHazirla(12345678)).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    const { y: kilitli } = await kuruluKilitli();
    expect(await kilitli.parolaHazirla(PAROLA)).toEqual({ tamam: false, hata: 'durum' });
    expect(await kilitli.parolaOnayla()).toBe(false);
  });

  it('işaret yazılamazsa durum yine acik; işaret sonraki başarılı ac’ta onarılır', async () => {
    isaretHatasi = true;
    const y = yonetici();
    await y.parolaHazirla(PAROLA);
    expect(await y.parolaOnayla()).toBe(true);
    expect(y.durum()).toBe('acik');
    expect(isaretCagrisi).toBe(1);
    isaretHatasi = false;
    y.kilitle();
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
    expect(isaretCagrisi).toBe(2);
    y.kilitle();
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
    expect(isaretCagrisi).toBe(2);
  });
});

describe('kilitle', () => {
  it('acik → kilitli true; ikinci kez false; parola-yok durumda false', async () => {
    expect(yonetici().kilitle()).toBe(false);
    const y = yonetici();
    await y.parolaHazirla(PAROLA);
    await y.parolaOnayla();
    expect(y.kilitle()).toBe(true);
    expect(y.durum()).toBe('kilitli');
    expect(y.kilitle()).toBe(false);
  });
});

describe('açma ve yanlış sayacı (G8)', () => {
  it('doğru parola acik; açıkken ac → durum', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
    expect(y.durum()).toBe('acik');
    expect(await y.ac(PAROLA)).toEqual({ tamam: false, hata: 'durum' });
  });

  it('yanlış → kalanDeneme 4, 3, 2, 1, 0; beşinciden sonra beklemeSn 60 ve doğru parola bile bekle; 61 sn sonra açar, sayaç 0', async () => {
    const { y } = await kuruluKilitli();
    const sonuclar = [];
    for (let i = 0; i < 5; i += 1) sonuclar.push(await y.ac(`yanlis-parola-${i}`));
    expect(sonuclar).toEqual([
      { tamam: false, hata: 'yanlis', kalanDeneme: 4, beklemeSn: 0 },
      { tamam: false, hata: 'yanlis', kalanDeneme: 3, beklemeSn: 0 },
      { tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 },
      { tamam: false, hata: 'yanlis', kalanDeneme: 1, beklemeSn: 0 },
      { tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 },
    ]);
    expect(y.beklemeSn()).toBe(60);
    expect(await y.ac(PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    expect(kayitOku().sayac.yanlis).toBe(5);
    saat += 30_000;
    expect(y.beklemeSn()).toBe(30);
    expect(await y.ac(PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 30 });
    saat += 31_000;
    expect(y.beklemeSn()).toBe(0);
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
    expect(kayitOku().sayac.yanlis).toBe(0);
    y.kilitle();
    expect(await y.ac('yine-yanlis-parola')).toMatchObject({ hata: 'yanlis', kalanDeneme: 4 });
  });

  it('beklemeden sonraki yanlış bir sonraki basamağa geçer (6. → 120 sn)', async () => {
    const { y } = await kuruluKilitli();
    for (let i = 0; i < 5; i += 1) await y.ac(`yanlis-parola-${i}`);
    saat += 61_000;
    expect(await y.ac('altinci-yanlis')).toEqual({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 120 });
  });

  it('saat bekleme sırasında geri alınırsa bekleme o andan yeniden başlar', async () => {
    const { y } = await kuruluKilitli();
    for (let i = 0; i < 5; i += 1) await y.ac(`yanlis-parola-${i}`);
    saat += 50_000;
    expect(y.beklemeSn()).toBe(10);
    saat -= 3_600_000;
    expect(await y.ac(PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    expect(yonetici(true).beklemeSn()).toBe(60);
  });

  it('dize olmayan parola gecersiz-parola; sayılmaz', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.ac(undefined)).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(await y.ac({ parola: PAROLA })).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(kayitOku().sayac.yanlis).toBe(0);
  });

  it('kural dışı uzunlukta dize yanlış sayılır', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.ac('kisa')).toMatchObject({ hata: 'yanlis', kalanDeneme: 4 });
    expect(await y.ac('x'.repeat(10_000))).toMatchObject({ hata: 'yanlis', kalanDeneme: 3 });
  });

  it('sayım önce yazılır: ac sürerken (özet hesaplanmadan) dosyadaki yanlis artmıştır', async () => {
    const { y } = await kuruluKilitli();
    const yanlisVaat = y.ac('yanlis-parola-x');
    expect(kayitOku().sayac.yanlis).toBe(1);
    await yanlisVaat;
    expect(kayitOku().sayac.yanlis).toBe(1);
    const dogruVaat = y.ac(PAROLA);
    expect(kayitOku().sayac.yanlis).toBe(2);
    expect(await dogruVaat).toEqual({ tamam: true });
    expect(kayitOku().sayac.yanlis).toBe(0);
  });

  it('sayım diske yazılamazsa parola doğrulanmaz (kapalı devre)', async () => {
    const { y } = await kuruluKilitli();
    fs.chmodSync(dosya, 0o444);
    try {
      expect(await y.ac(PAROLA)).toEqual({ tamam: false, hata: 'durum' });
      expect(y.durum()).toBe('kilitli');
    } finally {
      fs.chmodSync(dosya, 0o644);
    }
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
  });

  it('yeniden başlatma: aynı dosyayla kurulan YENİ yönetici bekleme ve sayacı sürdürür', async () => {
    const { y } = await kuruluKilitli();
    for (let i = 0; i < 3; i += 1) await y.ac(`yanlis-parola-${i}`);
    const ikinci = yonetici(true);
    expect(ikinci.durum()).toBe('kilitli');
    expect(await ikinci.ac('yanlis-parola-3')).toMatchObject({ hata: 'yanlis', kalanDeneme: 1 });
    expect(await ikinci.ac('yanlis-parola-4')).toEqual({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 });
    const ucuncu = yonetici(true);
    expect(ucuncu.beklemeSn()).toBe(60);
    expect(await ucuncu.ac(PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
  });
});

describe('parola değiştirme (G17)', () => {
  it('eski yanlışsa yanlis ve sayaç işler; doğruysa yeni parola açar, ESKİ açmaz, emanet değişmez, sayaç 0', async () => {
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    const emanetOnce = kayitOku().emanet;
    expect(await y.parolaDegistir('yanlis-eski-parola', YENI_PAROLA)).toEqual({
      tamam: false,
      hata: 'yanlis',
      kalanDeneme: 4,
      beklemeSn: 0,
    });
    expect(kayitOku().sayac.yanlis).toBe(1);
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: true });
    expect(y.durum()).toBe('acik');
    expect(kayitOku().emanet).toEqual(emanetOnce);
    expect(kayitOku().sayac.yanlis).toBe(0);
    y.kilitle();
    expect(await y.ac(PAROLA)).toMatchObject({ hata: 'yanlis' });
    expect(await y.ac(YENI_PAROLA)).toEqual({ tamam: true });
  });

  it('geçersiz yeni parola → gecersiz-parola, deneme sayılmaz; kilitliyken → durum', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: false, hata: 'durum' });
    await y.ac(PAROLA);
    expect(await y.parolaDegistir('yanlis-eski-parola', 'kisa')).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(await y.parolaDegistir('yanlis-eski-parola', 'x'.repeat(129))).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(kayitOku().sayac.yanlis).toBe(0);
  });

  it('Ayarlar denemeleri aynı sayacı kullanır: beş yanlıştan sonra doğru eski parola bile bekle', async () => {
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    for (let i = 0; i < 5; i += 1) await y.parolaDegistir(`yanlis-eski-${i}-x`, YENI_PAROLA);
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    expect(y.beklemeSn()).toBe(60);
  });
});

describe('kurtarma anahtarıyla yenileme (G17)', () => {
  it('doğru anahtar + yeni parola → acik; yeni parola açar, eski açmaz; sayaç 0; emanet değişmez', async () => {
    const { y, anahtar } = await kuruluKilitli();
    const emanetOnce = kayitOku().emanet;
    await y.ac('yanlis-parola-x');
    expect(await y.kurtarmaIleYenile(anahtar.replaceAll('-', '').toLowerCase(), YENI_PAROLA)).toEqual({ tamam: true });
    expect(y.durum()).toBe('acik');
    expect(kayitOku().sayac.yanlis).toBe(0);
    expect(kayitOku().emanet).toEqual(emanetOnce);
    y.kilitle();
    expect(await y.ac(PAROLA)).toMatchObject({ hata: 'yanlis' });
    expect(await y.ac(YENI_PAROLA)).toEqual({ tamam: true });
  });

  it('yanlış anahtar sayacı işletir; biçimsiz anahtar da yanlış sayılır', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.kurtarmaIleYenile('0000-0000-0000-0000-0000-0000', YENI_PAROLA)).toEqual({
      tamam: false,
      hata: 'yanlis',
      kalanDeneme: 4,
      beklemeSn: 0,
    });
    expect(await y.kurtarmaIleYenile('kisa', YENI_PAROLA)).toMatchObject({ hata: 'yanlis', kalanDeneme: 3 });
    expect(await y.kurtarmaIleYenile(undefined, YENI_PAROLA)).toMatchObject({ hata: 'yanlis', kalanDeneme: 2 });
    expect(kayitOku().sayac.yanlis).toBe(3);
    expect(y.durum()).toBe('kilitli');
  });

  it('geçersiz yeni parola → gecersiz-parola ve anahtar denemesi SAYILMAZ', async () => {
    const { y, anahtar } = await kuruluKilitli();
    expect(await y.kurtarmaIleYenile(anahtar, 'kisa')).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(await y.kurtarmaIleYenile('0000-0000-0000-0000-0000-0000', 'kisa')).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(kayitOku().sayac.yanlis).toBe(0);
    expect(y.durum()).toBe('kilitli');
  });

  it('parola ve anahtar denemeleri aynı sayaçta; bekleme sürerken doğru anahtar bile bekle; açıkken → durum', async () => {
    const { y, anahtar } = await kuruluKilitli();
    for (let i = 0; i < 4; i += 1) await y.ac(`yanlis-parola-${i}`);
    expect(await y.kurtarmaIleYenile('0000-0000-0000-0000-0000-0000', YENI_PAROLA)).toMatchObject({ kalanDeneme: 0, beklemeSn: 60 });
    expect(await y.kurtarmaIleYenile(anahtar, YENI_PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    saat += 60_000;
    expect(await y.kurtarmaIleYenile(anahtar, YENI_PAROLA)).toEqual({ tamam: true });
    expect(await y.kurtarmaIleYenile(anahtar, YENI_PAROLA)).toEqual({ tamam: false, hata: 'durum' });
  });
});

describe('boşta süresi', () => {
  it('bostaDakikaYaz(15) kalıcı; 7 ve "15" ret; kilitliyken ret', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.bostaDakikaYaz(15)).toBe(false);
    await y.ac(PAROLA);
    expect(await y.bostaDakikaYaz(15)).toBe(true);
    expect(y.bostaDakika()).toBe(15);
    expect(await y.bostaDakikaYaz(7)).toBe(false);
    expect(await y.bostaDakikaYaz('15')).toBe(false);
    expect(y.bostaDakika()).toBe(15);
    expect(yonetici(true).bostaDakika()).toBe(15);
    expect(kayitOku().bostaDakika).toBe(15);
  });
});

describe('bozuk durum', () => {
  it('her çağrı durum; kilitle ve yazımlar false; bekleme 0', async () => {
    const y = yonetici(true);
    expect(y.durum()).toBe('bozuk');
    const DURUM = { tamam: false, hata: 'durum' };
    expect(await y.parolaHazirla(PAROLA)).toEqual(DURUM);
    expect(await y.parolaOnayla()).toBe(false);
    expect(await y.ac(PAROLA)).toEqual(DURUM);
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual(DURUM);
    expect(await y.kurtarmaIleYenile('0000-0000-0000-0000-0000-0000', YENI_PAROLA)).toEqual(DURUM);
    expect(await y.bostaDakikaYaz(15)).toBe(false);
    expect(y.kilitle()).toBe(false);
    expect(y.beklemeSn()).toBe(0);
    expect(y.durum()).toBe('bozuk');
    expect(fs.existsSync(dosya)).toBe(false);
  });
});

describe('YA-5 yedek anahtarının üç kopyası', () => {
  it('YA-5 parola belirlenince s 2 ve üç kopya; üçü aynı 32 baytlık anahtarı açar; hazırlıkta diske bir şey yazılmaz', async () => {
    const y = yonetici();
    const hazir = await y.parolaHazirla(PAROLA);
    if (!hazir.tamam) throw new Error('hazırlanamadı');
    expect(fs.readdirSync(kok)).toEqual([]);
    expect(await y.parolaOnayla()).toBe(true);
    const kayit = kayitOku();
    expect(kayit.s).toBe(2);
    expect(Object.keys(kayit.yedek).sort()).toEqual(['bilgisayar', 'kurtarma', 'parola']);
    const bilgisayar = await bilgisayardanAc(depo, kayit.yedek.bilgisayar);
    const parola = await yedekSariminiAc({ kayit: kayit.yedek.parola, tur: 'parola', sir: PAROLA });
    const kurtarma = await yedekSariminiAc({ kayit: kayit.yedek.kurtarma, tur: 'kurtarma', sir: hazir.kurtarmaAnahtari });
    expect(bilgisayar).toHaveLength(32);
    expect(parola).toEqual(bilgisayar);
    expect(kurtarma).toEqual(bilgisayar);
    expect(await buBilgisayarinAnahtari({ kilitDosyasi: dosya, depo })).toEqual(bilgisayar);
    expect(await buBilgisayarinAnahtari({ kilitDosyasi: dosya, depo: sahteDepo(0x33) })).toBeNull();
    expect(await buBilgisayarinAnahtari({ kilitDosyasi: path.join(kok, 'yok.json'), depo })).toBeNull();
  });

  it('YA-5 iki kurulumun yedek anahtarları farklı', async () => {
    const { y } = await kuruluKilitli();
    const ilk = await yedekAnahtari(y);
    fs.rmSync(dosya);
    const { y: ikinci } = await kuruluKilitli();
    expect(await yedekAnahtari(ikinci)).not.toEqual(ilk);
  });

  it('YA-5 Windows koruması kullanılamıyorsa parolaHazirla durum döner ve diske bir şey yazılmaz', async () => {
    depo = {
      sifrele: async () => {
        throw new Error('kullanılamıyor');
      },
      coz: async () => {
        throw new Error('kullanılamıyor');
      },
    };
    const y = yonetici();
    expect(await y.parolaHazirla(PAROLA)).toEqual({ tamam: false, hata: 'durum' });
    expect(await y.parolaOnayla()).toBe(false);
    expect(fs.readdirSync(kok)).toEqual([]);
    expect(y.durum()).toBe('parola-yok');
  });
});

describe('YA-6 parola değişince yedek anahtarı aynı kalır', () => {
  it('YA-6 parolaDegistir: anahtar AYNI; yeni parola kopyayı açar, eski açmaz; kurtarma kopyası ve emanet aynı', async () => {
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    const anahtar = await yedekAnahtari(y);
    const once = kayitOku();
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: true });
    const sonra = kayitOku();
    expect(await yedekAnahtari(y)).toEqual(anahtar);
    expect(sonra.yedek.kurtarma).toEqual(once.yedek.kurtarma);
    expect(sonra.emanet).toEqual(once.emanet);
    expect(sonra.yedek.parola).not.toEqual(once.yedek.parola);
    expect(await yedekSariminiAc({ kayit: sonra.yedek.parola, tur: 'parola', sir: YENI_PAROLA })).toEqual(anahtar);
    expect(await yedekSariminiAc({ kayit: sonra.yedek.parola, tur: 'parola', sir: PAROLA })).toBeNull();
  });

  it('YA-6 kurtarmaIleYenile: anahtar AYNI; yeni parola kopyayı açar, eski açmaz; kurtarma kopyası aynı', async () => {
    const { y, anahtar: kagit } = await kuruluKilitli();
    const anahtar = await yedekAnahtari(y);
    const once = kayitOku();
    expect(await y.kurtarmaIleYenile(kagit, YENI_PAROLA)).toEqual({ tamam: true });
    const sonra = kayitOku();
    expect(await yedekAnahtari(y)).toEqual(anahtar);
    expect(sonra.yedek.kurtarma).toEqual(once.yedek.kurtarma);
    expect(await yedekSariminiAc({ kayit: sonra.yedek.parola, tur: 'parola', sir: YENI_PAROLA })).toEqual(anahtar);
    expect(await yedekSariminiAc({ kayit: sonra.yedek.parola, tur: 'parola', sir: PAROLA })).toBeNull();
    expect(await yedekSariminiAc({ kayit: sonra.yedek.kurtarma, tur: 'kurtarma', sir: kagit })).toEqual(anahtar);
  });

  it('YA-6 Windows kopyası çözülemezse anahtar doğrulanan parolanın kopyasından alınır ve Windows kopyası yenilenir', async () => {
    const { y } = await kuruluKilitli();
    const anahtar = await yedekAnahtari(y);
    depo = sahteDepo(0x33); // Windows koruması değişti
    const yeni = yonetici(true);
    expect(await yeni.yedekVerisi()).toBeNull();
    expect(await yeni.ac(PAROLA)).toEqual({ tamam: true });
    expect(await yeni.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: true });
    expect(await yedekAnahtari(yeni)).toEqual(anahtar);
    expect(await bilgisayardanAc(depo, kayitOku().yedek.bilgisayar)).toEqual(anahtar);
  });

  it('YA-6 Windows kopyası çözülemezse kurtarmaIleYenile anahtarı kurtarma kopyasından alır ve Windows kopyasını yeniler', async () => {
    const { y, anahtar: kagit } = await kuruluKilitli();
    const anahtar = await yedekAnahtari(y);
    depo = sahteDepo(0x33);
    const yeni = yonetici(true);
    expect(await yeni.kurtarmaIleYenile(kagit, YENI_PAROLA)).toEqual({ tamam: true });
    expect(await yedekAnahtari(yeni)).toEqual(anahtar);
    expect(await yedekSariminiAc({ kayit: kayitOku().yedek.parola, tur: 'parola', sir: YENI_PAROLA })).toEqual(anahtar);
  });
});

describe('YA-7 kurtarma anahtarını yenileme (G3)', () => {
  // Parolası belirlenmiş, açık yönetici + onaylanmış yenileme; eski ve yeni kâğıdı, eski ve yeni anahtarı döndürür.
  async function yenilenmis(): Promise<{ y: KilitYoneticisi; eskiKagit: string; yeniKagit: string; eskiAnahtar: Buffer }> {
    const { y, anahtar: eskiKagit } = await kuruluKilitli();
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
    const eskiAnahtar = await yedekAnahtari(y);
    const once = kayitSayacsiz();
    const hazir = await y.kurtarmaYenilemeHazirla(PAROLA);
    if (!hazir.tamam) throw new Error('hazırlanamadı');
    gorulenAnahtarlar.push(hazir.kurtarmaAnahtari);
    expect(Object.keys(hazir).sort()).toEqual(['kurtarmaAnahtari', 'tamam']);
    expect(hazir.kurtarmaAnahtari).toMatch(KALIP);
    expect(hazir.kurtarmaAnahtari).not.toBe(eskiKagit);
    expect(kayitSayacsiz()).toEqual(once); // onaydan önce kayıt değişmez
    expect(await y.kurtarmaYenilemeOnayla()).toBe(true);
    expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    expect(kayitOku().parola).toEqual(once.parola);
    return { y, eskiKagit, yeniKagit: hazir.kurtarmaAnahtari, eskiAnahtar };
  }

  it('YA-7 hazırla → onayla: anahtar FARKLI; yeni kâğıt emaneti ve kurtarma kopyasını açar, eski kâğıt ikisini de açmaz', async () => {
    const { y, eskiKagit, yeniKagit, eskiAnahtar } = await yenilenmis();
    const sonra = kayitOku();
    const yeniAnahtar = await yedekAnahtari(y);
    expect(yeniAnahtar).not.toEqual(eskiAnahtar);
    expect(await emanetCoz(sonra.emanet, yeniKagit.replaceAll('-', ''))).toEqual(SIRLAR);
    expect(await emanetCoz(sonra.emanet, eskiKagit.replaceAll('-', ''))).toBeNull();
    expect(await yedekSariminiAc({ kayit: sonra.yedek.kurtarma, tur: 'kurtarma', sir: yeniKagit })).toEqual(yeniAnahtar);
    expect(await yedekSariminiAc({ kayit: sonra.yedek.kurtarma, tur: 'kurtarma', sir: eskiKagit })).toBeNull();
    expect(await bilgisayardanAc(depo, sonra.yedek.bilgisayar)).toEqual(yeniAnahtar);
  });

  it('YA-7 yenilemeden sonra parola çalışır ve parola kopyası yeni anahtarı açar', async () => {
    const { y } = await yenilenmis();
    const yeniAnahtar = await yedekAnahtari(y);
    expect(await yedekSariminiAc({ kayit: kayitOku().yedek.parola, tur: 'parola', sir: PAROLA })).toEqual(yeniAnahtar);
    y.kilitle();
    expect(await y.ac(PAROLA)).toEqual({ tamam: true });
  });

  it('YA-7 yenilemeden sonra eski kâğıtla parola yenilenemez, yenisiyle yenilenir', async () => {
    const { y, eskiKagit, yeniKagit } = await yenilenmis();
    y.kilitle();
    expect(await y.kurtarmaIleYenile(eskiKagit, YENI_PAROLA)).toMatchObject({ hata: 'yanlis' });
    expect(await y.kurtarmaIleYenile(yeniKagit, YENI_PAROLA)).toEqual({ tamam: true });
  });

  it('YA-7 yalnız acik durumda; yanlış parola ortak sayaçtan geçer; geçersiz tür sayılmaz', async () => {
    const { y } = await kuruluKilitli();
    expect(await y.kurtarmaYenilemeHazirla(PAROLA)).toEqual({ tamam: false, hata: 'durum' });
    expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    await y.ac(PAROLA);
    expect(await y.kurtarmaYenilemeHazirla(undefined)).toEqual({ tamam: false, hata: 'gecersiz-parola' });
    expect(kayitOku().sayac.yanlis).toBe(0);
    expect(await y.kurtarmaYenilemeHazirla('yanlis-parola-x')).toEqual({
      tamam: false,
      hata: 'yanlis',
      kalanDeneme: 4,
      beklemeSn: 0,
    });
    expect(kayitOku().sayac.yanlis).toBe(1);
    for (let i = 0; i < 4; i += 1) await y.kurtarmaYenilemeHazirla(`yanlis-parola-${i}`);
    expect(await y.kurtarmaYenilemeHazirla(PAROLA)).toEqual({ tamam: false, hata: 'bekle', beklemeSn: 60 });
    expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    expect(yonetici(true).beklemeSn()).toBe(60);
  });

  it('YA-7 kilitlenince hazırlık düşer; kayıt değişmez', async () => {
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    const once = kayitSayacsiz();
    expect((await y.kurtarmaYenilemeHazirla(PAROLA)).tamam).toBe(true);
    y.kilitle();
    await y.ac(PAROLA);
    expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    expect(kayitSayacsiz()).toEqual(once);
  });

  it('YA-7 parola değişince hazırlık düşer; emanet ve eski kâğıt geçerli kalır', async () => {
    const { y, anahtar: kagit } = await kuruluKilitli();
    await y.ac(PAROLA);
    const once = kayitSayacsiz();
    expect((await y.kurtarmaYenilemeHazirla(PAROLA)).tamam).toBe(true);
    expect(await y.parolaDegistir(PAROLA, YENI_PAROLA)).toEqual({ tamam: true });
    expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    expect(kayitOku().emanet).toEqual(once.emanet);
    expect(await emanetCoz(kayitOku().emanet, kagit.replaceAll('-', ''))).toEqual(SIRLAR);
  });

  // Yenileme onayı parola değişiminin ortasında gelir; sonunda üç kopya ve emanet aynı kâğıda / anahtara bağlıdır.
  async function cakismaSonuTutarli(g: { y: KilitYoneticisi; yeniKagit: string; sonuc: { tamam: boolean } }): Promise<void> {
    const kayit = kayitOku();
    const parola = g.sonuc.tamam ? YENI_PAROLA : PAROLA;
    const anahtar = await bilgisayardanAc(depo, kayit.yedek.bilgisayar);
    expect(anahtar).toHaveLength(32);
    expect(await emanetCoz(kayit.emanet, g.yeniKagit.replaceAll('-', ''))).toEqual(SIRLAR);
    expect(await yedekSariminiAc({ kayit: kayit.yedek.kurtarma, tur: 'kurtarma', sir: g.yeniKagit })).toEqual(anahtar);
    expect(await yedekSariminiAc({ kayit: kayit.yedek.parola, tur: 'parola', sir: parola })).toEqual(anahtar);
    g.y.kilitle();
    expect(await g.y.ac(parola)).toEqual({ tamam: true });
  }

  it('YA-7 yenileme onayı parola değişimi deneme doğrulanırken gelirse kayıt tutarlı kalır', async () => {
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    const hazir = await y.kurtarmaYenilemeHazirla(PAROLA);
    if (!hazir.tamam) throw new Error('hazırlanamadı');
    const degisim = y.parolaDegistir(PAROLA, YENI_PAROLA); // sayım yazıldı, özet doğrulanıyor
    expect(await y.kurtarmaYenilemeOnayla()).toBe(true);
    const sonuc = await degisim;
    expect([{ tamam: true }, { tamam: false, hata: 'durum' }]).toContainEqual(sonuc);
    await cakismaSonuTutarli({ y, yeniKagit: hazir.kurtarmaAnahtari, sonuc });
  });

  it('YA-7 yenileme onayı parola değişiminin sarımı sürerken gelirse eski yedek geri yazılmaz', async () => {
    let kanca: (() => Promise<void>) | null = null;
    const temel = depo;
    depo = {
      sifrele: (metin) => temel.sifrele(metin),
      async coz(veri) {
        const k = kanca;
        kanca = null;
        if (k !== null) await k(); // parola kopyasının yenilenmesi başladı: yedek okundu, sarım sürüyor
        return temel.coz(veri);
      },
    };
    const { y } = await kuruluKilitli();
    await y.ac(PAROLA);
    const hazir = await y.kurtarmaYenilemeHazirla(PAROLA);
    if (!hazir.tamam) throw new Error('hazırlanamadı');
    let onay: boolean | null = null;
    kanca = async () => {
      onay = await y.kurtarmaYenilemeOnayla();
    };
    const sonuc = await y.parolaDegistir(PAROLA, YENI_PAROLA);
    expect(onay).toBe(true);
    expect([{ tamam: true }, { tamam: false, hata: 'durum' }]).toContainEqual(sonuc);
    await cakismaSonuTutarli({ y, yeniKagit: hazir.kurtarmaAnahtari, sonuc });
  });

  it('YA-7 onay yazımı düşerse eski kayıt bütün kalır: eski kâğıt ve eski anahtar geçerli', async () => {
    const { y, anahtar: kagit } = await kuruluKilitli();
    await y.ac(PAROLA);
    const anahtar = await yedekAnahtari(y);
    expect((await y.kurtarmaYenilemeHazirla(PAROLA)).tamam).toBe(true);
    const metin = fs.readFileSync(dosya);
    fs.chmodSync(dosya, 0o444); // salt okunur: yazım düşer
    try {
      expect(await y.kurtarmaYenilemeOnayla()).toBe(false);
    } finally {
      fs.chmodSync(dosya, 0o644);
    }
    expect(fs.readdirSync(kok)).toEqual(['kilit.json']);
    expect(fs.readFileSync(dosya).equals(metin)).toBe(true);
    expect(await yedekAnahtari(y)).toEqual(anahtar);
    expect(await yedekAnahtari(yonetici(true))).toEqual(anahtar);
    expect(await emanetCoz(kayitOku().emanet, kagit.replaceAll('-', ''))).toEqual(SIRLAR);
  });
});

describe('YA-8 yedekVerisi', () => {
  it('YA-8 kilitliyken de çalışır; anahtar, iki sarım ve kilit alanları aynı kayıttan gelir', async () => {
    const { y } = await kuruluKilitli();
    expect(y.durum()).toBe('kilitli');
    const veri = await y.yedekVerisi();
    if (veri === null) throw new Error('yedek verisi yok');
    const kayit = kayitOku();
    expect(Object.keys(veri).sort()).toEqual(['anahtar', 'kilit', 'sarimlar']);
    expect(veri.sarimlar).toEqual({ parola: kayit.yedek.parola, kurtarma: kayit.yedek.kurtarma });
    expect(veri.kilit).toEqual({ parola: kayit.parola, emanet: kayit.emanet, bostaDakika: kayit.bostaDakika });
    expect(veri.anahtar).toEqual(await bilgisayardanAc(depo, kayit.yedek.bilgisayar));
    expect(await yonetici(true).yedekVerisi()).toEqual(veri);
  });

  it('YA-8 parola-yok, bozuk ve çözülemeyen Windows kopyasında null', async () => {
    expect(await yonetici(false).yedekVerisi()).toBeNull();
    expect(await yonetici(true).yedekVerisi()).toBeNull(); // dosya yok + işaret var → bozuk
    await kuruluKilitli();
    const kayit = kayitOku();
    kilitDosyasiniYaz(dosya, { ...kayit, yedek: { ...kayit.yedek, bilgisayar: Buffer.from('bozuk').toString('base64') } });
    expect(await yonetici(true).yedekVerisi()).toBeNull();
    depo = sahteDepo(0x33);
    kilitDosyasiniYaz(dosya, kayit);
    expect(await yonetici(true).yedekVerisi()).toBeNull();
  });
});

describe('sızıntı', () => {
  it('YA-10 kilit dosyasının metninde parola, kurtarma anahtarı (tireli, tiresiz), yedek anahtarı (ham, base64, hex) ve üç sır geçmez (utf8 + utf16le)', async () => {
    const { y, anahtar } = await kuruluKilitli();
    await yedekAnahtari(y);
    const sonuclar: unknown[] = [];
    sonuclar.push(await y.ac('yanlis-parola-x'));
    sonuclar.push(await y.kurtarmaIleYenile(anahtar, YENI_PAROLA));
    sonuclar.push(await y.parolaDegistir(YENI_PAROLA, PAROLA));
    y.kilitle();
    sonuclar.push(await y.ac('yanlis-parola-y'));
    const disk = fs.readFileSync(dosya);
    const yasakli = [
      PAROLA,
      YENI_PAROLA,
      'yanlis-parola-x',
      ...gorulenAnahtarlar,
      ...gorulenAnahtarlar.map((a) => a.replaceAll('-', '')),
      SIRLAR.postgresParolasi,
      SIRLAR.authenticatorParolasi,
      SIRLAR.jwtGizlisi,
      ...gorulenYedekAnahtarlari.map((a) => a.toString('base64')),
      ...gorulenYedekAnahtarlari.map((a) => a.toString('hex')),
    ];
    expect(gorulenAnahtarlar.length).toBeGreaterThan(0);
    expect(gorulenYedekAnahtarlari.length).toBeGreaterThan(0);
    for (const ham of gorulenYedekAnahtarlari) expect(disk.includes(ham), 'ham').toBe(false);
    for (const deger of yasakli) {
      expect(disk.includes(Buffer.from(deger, 'utf8')), 'utf8').toBe(false);
      expect(disk.includes(Buffer.from(deger, 'utf16le')), 'utf16le').toBe(false);
    }
    const sonucMetni = JSON.stringify(sonuclar);
    for (const deger of [...yasakli, dosya, 'kilit.json']) expect(sonucMetni.includes(deger)).toBe(false);
  });
});
