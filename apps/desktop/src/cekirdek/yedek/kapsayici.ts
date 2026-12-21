// Yedeğin şifreli tek dosya biçimi (Y8-2 kartı A4, G6, G7). Electron ithal ETMEZ; şifreleme yalnız Node `crypto`.
//
// Yerleşim: imza `ILKYEDEK` (8 bayt) · başlık uzunluğu (4 bayt, büyük sonlu, en çok 64 KB) · başlık (JSON) · başlık
// baytlarının SHA-256 özeti (32 bayt) · şifreli parçalar. İmza, uzunluk, başlık ve özet sırası biçim sürümleri arasında
// DEĞİŞMEZ: daha yeni biçimli dosya `bicim-yeni` diye tanınabilsin.
//
// Başlık (kapalı alan listesi, G7): `bicim`, `program`, `goc`, `tarih` (UTC), `kurulum`, `neden` ve `sarimlar`:
// - `parola`, `kurtarma`: yedek anahtarının parola ve kurtarma anahtarıyla sarımları (anahtar.ts, G2 hesap değerleri);
// - `veri`: bu yedeğe özgü rastgele veri anahtarının yedek anahtarıyla AES-256-GCM sarımı (ek doğrulama verisi sabit).
// Okul adı, kişi bilgisi, parola özeti ve açık anahtar başlıkta YOKTUR.
//
// Parçalar: veri anahtarıyla AES-256-GCM. Her parça 1 MB açık metin + 16 bayt etikettir; yalnız son parça kısa olabilir
// (boş olamaz). Sıra değeri (12 bayt) = parça numarası (8 bayt, büyük sonlu) · 3 bayt sıfır · "son parça" işareti (1 bayt);
// ek doğrulama verisi başlığın özetidir. Böylece değişen, eksilen, yer değiştiren, yinelenen, eklenen ya da başka yedekten
// gelen her parça ve başlığın her değişikliği etiket denetiminde yakalanır.
//
// Açık metin çerçevelerden oluşur: tür (1 bayt) · uzunluk (4 bayt, büyük sonlu) · içerik. Türler: girdi başı (ad: 1 – 200
// görünür ASCII karakter), parça (1 bayt – 1 MB), girdi sonu (boş), "bitti" (boş; son parçanın tam sonunda, ZORUNLU).
// Dizilim: (başla parça* bitir)* bitti.
//
// Okuma ilkesi: etiketi doğrulanmamış hiçbir bayt dışarı verilmez. `yedegiAc` başlığı katı okur, anahtarı açar ve ilk
// parçayı doğrular (sarımlar dahil başlığın tamamı veri anahtarıyla doğrulanmış olur); `oku()` her parçayı doğruladıktan
// sonra çerçevelerini verir. Uzunluk alanları ayırma yapılmadan sınırlanır; scrypt hesap değerleri türün sabitine birebir
// uymayan sarım scrypt çağrılmadan reddedilir (`sarimGecerliMi`). Hata iletileri yol, ad ya da içerik TAŞIMAZ.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { varsayilanRastgele, type Rastgele } from '../kilit/parola.ts';
import { sarimGecerliMi, yedekSariminiAc, type SarimKaydi } from './anahtar.ts';

export type YedekNedeni = 'gunluk' | 'kapanis' | 'elle' | 'guncelleme' | 'goc' | 'imha' | 'geri-yukleme' | 'kopya-kapat';
export interface YedekBasligi {
  program: string;
  goc: string;
  tarih: string;
  kurulum: string;
  neden: YedekNedeni;
}
export interface Sarimlar {
  parola: SarimKaydi;
  kurtarma: SarimKaydi;
}

type HataTuru = 'bozuk' | 'bicim-yeni' | 'okunamadi';
const ILETILER: Record<HataTuru, string> = {
  bozuk: 'Yedek dosyası bozuk',
  'bicim-yeni': 'Yedek dosyası bu programdan yeni bir biçimde',
  okunamadi: 'Yedek dosyası okunamadı',
};

export class YedekDosyasiHatasi extends Error {
  readonly tur: HataTuru;
  constructor(tur: HataTuru, kod?: string) {
    super(kod === undefined ? ILETILER[tur] : `${ILETILER[tur]} (${kod})`);
    this.name = 'YedekDosyasiHatasi';
    this.tur = tur;
  }
}

export interface IcerikYazici {
  basla(ad: string): Promise<void>;
  parca(veri: Uint8Array): Promise<void>;
  bitir(): Promise<void>;
}
export type YedekAcma = { tur: 'parola' | 'kurtarma'; sir: string } | { tur: 'bu-bilgisayar'; anahtar: Buffer };
export type OkumaOlayi = { tur: 'basla'; ad: string } | { tur: 'parca'; veri: Buffer } | { tur: 'bitir' };
export interface YedekOkuyucu {
  readonly baslik: YedekBasligi;
  readonly sarimlar: Sarimlar;
  readonly yedekAnahtari: Buffer;
  oku(): AsyncGenerator<OkumaOlayi>; // her çağrı dosyayı baştan okur
}

const IMZA = Buffer.from('ILKYEDEK', 'ascii');
const BICIM = 1;
const UZUNLUK_BAYT = 4;
const BASLIK_EN_COK = 65_536;
const OZET_BAYT = 32;
const PARCA = 1_048_576; // parça başına açık metin
const ETIKET = 16;
const TAM_PARCA = PARCA + ETIKET;
const IV_BAYT = 12;
const ANAHTAR_BAYT = 32;
const SIFRE = 'aes-256-gcm';
const VERI_EK = Buffer.from('ilkadim-yedek/veri-anahtari', 'utf8');

const CERCEVE_BASI = 5;
const BASLA = 1;
const PARCA_CERCEVESI = 2;
const BITIR = 3;
const BITTI = 4;
const AD_EN_COK = 200;
const AD = /^[\x21-\x7e]{1,200}$/;

const NEDENLER: readonly string[] = [
  'gunluk', 'kapanis', 'elle', 'guncelleme', 'goc', 'imha', 'geri-yukleme', 'kopya-kapat',
] satisfies readonly YedekNedeni[];
const PROGRAM = /^[0-9A-Za-z.+-]{1,64}$/;
const GOC = /^\d{14}$/;
const TARIH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const KURULUM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BASLIK_ALANLARI = ['bicim', 'goc', 'kurulum', 'neden', 'program', 'sarimlar', 'tarih'];
const SARIM_ALANLARI = ['kurtarma', 'parola', 'veri'];
const VERI_SARIMI_ALANLARI = ['etiket', 'iv', 'veri'];

interface VeriSarimi {
  iv: string;
  etiket: string;
  veri: string;
}
interface TamBaslik {
  baslik: YedekBasligi;
  sarimlar: Sarimlar;
  veri: VeriSarimi;
}
interface OnEk {
  bayt: Buffer; // imzadan özetin sonuna dek
  ozet: Buffer;
  tam: TamBaslik;
}

// ---- Başlık ----

function bozuk(): YedekDosyasiHatasi {
  return new YedekDosyasiHatasi('bozuk');
}

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger);
}

function alanlarTam(nesne: Record<string, unknown>, alanlar: readonly string[]): boolean {
  return Object.keys(nesne).sort().join(',') === alanlar.join(',');
}

function base64Mu(deger: unknown, bayt: number): deger is string {
  if (typeof deger !== 'string' || deger === '') return false;
  const veri = Buffer.from(deger, 'base64');
  return veri.length === bayt && veri.toString('base64') === deger;
}

function eslesir(deger: unknown, kalip: RegExp): deger is string {
  return typeof deger === 'string' && kalip.test(deger);
}

function baslikGecerliMi(b: Record<string, unknown>): boolean {
  const { program, goc, tarih, kurulum, neden } = b;
  if (!eslesir(program, PROGRAM) || !eslesir(goc, GOC) || !eslesir(kurulum, KURULUM)) return false;
  if (typeof neden !== 'string' || !NEDENLER.includes(neden)) return false;
  if (!eslesir(tarih, TARIH)) return false;
  const zaman = Date.parse(tarih);
  return Number.isFinite(zaman) && new Date(zaman).toISOString() === tarih;
}

function veriSarimiMi(deger: unknown): deger is VeriSarimi {
  if (!nesneMi(deger) || !alanlarTam(deger, VERI_SARIMI_ALANLARI)) return false;
  return base64Mu(deger.iv, IV_BAYT) && base64Mu(deger.etiket, ETIKET) && base64Mu(deger.veri, ANAHTAR_BAYT);
}

function sarimYaz(s: SarimKaydi): SarimKaydi {
  return { tuz: s.tuz, N: s.N, r: s.r, p: s.p, iv: s.iv, etiket: s.etiket, veri: s.veri };
}

function baslikMetni(t: TamBaslik): Buffer {
  const { program, goc, tarih, kurulum, neden } = t.baslik;
  const sarimlar = {
    parola: sarimYaz(t.sarimlar.parola),
    kurtarma: sarimYaz(t.sarimlar.kurtarma),
    veri: { iv: t.veri.iv, etiket: t.veri.etiket, veri: t.veri.veri },
  };
  return Buffer.from(JSON.stringify({ bicim: BICIM, program, goc, tarih, kurulum, neden, sarimlar }), 'utf8');
}

function baslikCoz(json: Buffer): TamBaslik {
  let ham: unknown;
  try {
    ham = JSON.parse(json.toString('utf8'));
  } catch {
    throw bozuk();
  }
  if (!nesneMi(ham)) throw bozuk();
  const { bicim } = ham;
  if (typeof bicim === 'number' && Number.isSafeInteger(bicim) && bicim > BICIM) {
    throw new YedekDosyasiHatasi('bicim-yeni');
  }
  if (bicim !== BICIM || !alanlarTam(ham, BASLIK_ALANLARI) || !baslikGecerliMi(ham)) throw bozuk();
  const s = ham.sarimlar;
  if (!nesneMi(s) || !alanlarTam(s, SARIM_ALANLARI)) throw bozuk();
  const { parola, kurtarma, veri } = s;
  if (!sarimGecerliMi(parola, 'parola') || !sarimGecerliMi(kurtarma, 'kurtarma') || !veriSarimiMi(veri)) throw bozuk();
  const baslik = {
    program: ham.program,
    goc: ham.goc,
    tarih: ham.tarih,
    kurulum: ham.kurulum,
    neden: ham.neden,
  } as YedekBasligi;
  return { baslik, sarimlar: { parola: sarimYaz(parola), kurtarma: sarimYaz(kurtarma) }, veri };
}

// ---- Dosya erişimi ----

function hataKodu(hata: unknown): string {
  const kod = (hata as NodeJS.ErrnoException | null)?.code;
  return typeof kod === 'string' && /^[A-Z0-9_]{1,32}$/.test(kod) ? kod : 'bilinmiyor';
}

// fs hatasının iletisi yolu taşır: yalnız kodu aktarılır.
async function okumaSar<T>(is: Promise<T>): Promise<T> {
  try {
    return await is;
  } catch (hata) {
    if (hata instanceof YedekDosyasiHatasi) throw hata;
    throw new YedekDosyasiHatasi('okunamadi', hataKodu(hata));
  }
}

async function tamOku(dosya: fs.FileHandle, konum: number, uzunluk: number): Promise<Buffer> {
  const tampon = Buffer.allocUnsafe(uzunluk);
  let okunan = 0;
  while (okunan < uzunluk) {
    const { bytesRead } = await okumaSar(dosya.read(tampon, okunan, uzunluk - okunan, konum + okunan));
    if (bytesRead === 0) throw bozuk(); // dosya okunurken kısaldı
    okunan += bytesRead;
  }
  return tampon;
}

async function onEkOku(dosya: fs.FileHandle, boyut: number): Promise<OnEk> {
  const sabit = IMZA.length + UZUNLUK_BAYT;
  if (boyut < sabit) throw bozuk();
  const bas = await tamOku(dosya, 0, sabit);
  if (!bas.subarray(0, IMZA.length).equals(IMZA)) throw bozuk();
  const uzunluk = bas.readUInt32BE(IMZA.length);
  if (uzunluk === 0 || uzunluk > BASLIK_EN_COK || boyut < sabit + uzunluk + OZET_BAYT) throw bozuk();
  const govde = await tamOku(dosya, sabit, uzunluk + OZET_BAYT);
  const json = govde.subarray(0, uzunluk);
  const ozet = govde.subarray(uzunluk);
  if (!crypto.createHash('sha256').update(json).digest().equals(ozet)) throw bozuk();
  return { bayt: Buffer.concat([bas, govde]), ozet, tam: baslikCoz(json) };
}

function parcaDuzeni(govde: number): { sayi: number; sonBoy: number } {
  if (govde <= ETIKET) throw bozuk();
  const sayi = Math.ceil(govde / TAM_PARCA);
  const sonBoy = govde - (sayi - 1) * TAM_PARCA;
  if (sonBoy <= ETIKET) throw bozuk();
  return { sayi, sonBoy };
}

// ---- Şifreleme ----

function siraDegeri(no: number, son: boolean): Buffer {
  const iv = Buffer.alloc(IV_BAYT);
  iv.writeBigUInt64BE(BigInt(no), 0);
  iv[IV_BAYT - 1] = son ? 1 : 0;
  return iv;
}

function parcaSifrele(anahtar: Buffer, ozet: Buffer, no: number, son: boolean, acik: Buffer): Buffer {
  const sifreleyici = crypto.createCipheriv(SIFRE, anahtar, siraDegeri(no, son), { authTagLength: ETIKET });
  sifreleyici.setAAD(ozet);
  return Buffer.concat([sifreleyici.update(acik), sifreleyici.final(), sifreleyici.getAuthTag()]);
}

// Açık metin, etiket doğrulanmadan (final başarılı olmadan) dışarı verilmez.
function parcaCoz(anahtar: Buffer, ozet: Buffer, no: number, son: boolean, sifreli: Buffer): Buffer {
  try {
    const cozucu = crypto.createDecipheriv(SIFRE, anahtar, siraDegeri(no, son), { authTagLength: ETIKET });
    cozucu.setAAD(ozet);
    cozucu.setAuthTag(sifreli.subarray(sifreli.length - ETIKET));
    const acik = cozucu.update(sifreli.subarray(0, sifreli.length - ETIKET));
    cozucu.final();
    return acik;
  } catch {
    throw bozuk();
  }
}

function veriAnahtariniSar(yedekAnahtari: Buffer, veriAnahtari: Buffer, rastgele: Rastgele): VeriSarimi {
  const iv = rastgele(IV_BAYT);
  if (iv.length !== IV_BAYT) throw new Error('Rastgele bayt üretilemedi');
  const sifreleyici = crypto.createCipheriv(SIFRE, yedekAnahtari, iv, { authTagLength: ETIKET });
  sifreleyici.setAAD(VERI_EK);
  const veri = Buffer.concat([sifreleyici.update(veriAnahtari), sifreleyici.final()]);
  return { iv: iv.toString('base64'), etiket: sifreleyici.getAuthTag().toString('base64'), veri: veri.toString('base64') };
}

function veriAnahtariniAc(yedekAnahtari: Buffer, s: VeriSarimi): Buffer | null {
  try {
    const cozucu = crypto.createDecipheriv(SIFRE, yedekAnahtari, Buffer.from(s.iv, 'base64'), { authTagLength: ETIKET });
    cozucu.setAAD(VERI_EK);
    cozucu.setAuthTag(Buffer.from(s.etiket, 'base64'));
    const anahtar = Buffer.concat([cozucu.update(Buffer.from(s.veri, 'base64')), cozucu.final()]);
    return anahtar.length === ANAHTAR_BAYT ? anahtar : null;
  } catch {
    return null;
  }
}

function anahtarMi(deger: unknown): deger is Buffer {
  return Buffer.isBuffer(deger) && deger.length === ANAHTAR_BAYT;
}

// ---- Yazma ----

function yazimHatasi(hata: unknown): Error {
  const code = hataKodu(hata);
  return Object.assign(new Error(`Yedek dosyası yazılamadı (${code})`), { code });
}

function cerceveBasi(tur: number, uzunluk: number): Buffer {
  const bas = Buffer.alloc(CERCEVE_BASI);
  bas[0] = tur;
  bas.writeUInt32BE(uzunluk, 1);
  return bas;
}

export async function kapsayiciYaz(g: {
  yol: string;
  baslik: YedekBasligi;
  sarimlar: Sarimlar;
  yedekAnahtari: Buffer;
  rastgele?: Rastgele;
  icerik: (yaz: IcerikYazici) => Promise<void>;
}): Promise<{ bayt: number }> {
  const rastgele = g.rastgele ?? varsayilanRastgele;
  if (!nesneMi(g.baslik) || !baslikGecerliMi(g.baslik as unknown as Record<string, unknown>)) {
    throw new Error('Yedek başlığı geçersiz');
  }
  if (!sarimGecerliMi(g.sarimlar?.parola, 'parola') || !sarimGecerliMi(g.sarimlar?.kurtarma, 'kurtarma')) {
    throw new Error('Yedek anahtarı sarımları geçersiz');
  }
  if (!anahtarMi(g.yedekAnahtari)) throw new Error('Yedek anahtarı 32 bayt olmalı');
  const veriAnahtari = rastgele(ANAHTAR_BAYT);
  if (!anahtarMi(veriAnahtari)) throw new Error('Rastgele bayt üretilemedi');
  const json = baslikMetni({
    baslik: g.baslik,
    sarimlar: g.sarimlar,
    veri: veriAnahtariniSar(g.yedekAnahtari, veriAnahtari, rastgele),
  });
  if (json.length > BASLIK_EN_COK) throw new Error('Yedek başlığı çok uzun');
  const ozet = crypto.createHash('sha256').update(json).digest();
  const uzunluk = Buffer.alloc(UZUNLUK_BAYT);
  uzunluk.writeUInt32BE(json.length);

  let dosya: fs.FileHandle;
  try {
    dosya = await fs.open(g.yol, 'wx'); // var olan dosyanın üstüne yazılmaz; hata durumunda silinen dosya bizimdir
  } catch (hata) {
    throw yazimHatasi(hata);
  }

  let bayt = 0;
  let parcaNo = 0;
  let bekleyen: Buffer[] = [];
  let bekleyenBoy = 0;
  let durum: 'disari' | 'iceride' | 'kapali' = 'disari';
  let mesgul = false;

  const diskeYaz = async (veri: Buffer): Promise<void> => {
    let yazilan = 0;
    while (yazilan < veri.length) {
      try {
        yazilan += (await dosya.write(veri, yazilan, veri.length - yazilan)).bytesWritten;
      } catch (hata) {
        throw yazimHatasi(hata);
      }
    }
    bayt += veri.length;
  };

  // Biriken açık metin 1 MB'ı AŞTIĞINDA ilk 1 MB "son değil" diye şifrelenir: son parça ancak "bitti" eklenince bilinir.
  const ekle = async (veri: Buffer): Promise<void> => {
    bekleyen.push(veri);
    bekleyenBoy += veri.length;
    while (bekleyenBoy > PARCA) {
      const hepsi = Buffer.concat(bekleyen, bekleyenBoy);
      await diskeYaz(parcaSifrele(veriAnahtari, ozet, parcaNo, false, hepsi.subarray(0, PARCA)));
      parcaNo += 1;
      bekleyen = [hepsi.subarray(PARCA)];
      bekleyenBoy -= PARCA;
    }
  };

  const sirayla = async (beklenen: 'disari' | 'iceride', is: () => Promise<void>): Promise<void> => {
    if (mesgul || durum !== beklenen) throw new Error('Yedek içeriği sıra dışı yazıldı');
    mesgul = true;
    try {
      await is();
    } finally {
      mesgul = false;
    }
  };

  const yazici: IcerikYazici = {
    basla: (ad) =>
      sirayla('disari', async () => {
        if (typeof ad !== 'string' || !AD.test(ad)) throw new Error('Yedek girdi adı geçersiz');
        await ekle(cerceveBasi(BASLA, ad.length));
        await ekle(Buffer.from(ad, 'ascii'));
        durum = 'iceride';
      }),
    parca: (veri) =>
      sirayla('iceride', async () => {
        for (let i = 0; i < veri.length; i += PARCA) {
          const dilim = Buffer.from(veri.subarray(i, i + PARCA)); // kopya: çağıran tamponunu yeniden kullanabilir
          await ekle(cerceveBasi(PARCA_CERCEVESI, dilim.length));
          await ekle(dilim);
        }
      }),
    bitir: () =>
      sirayla('iceride', async () => {
        await ekle(cerceveBasi(BITIR, 0));
        durum = 'disari';
      }),
  };

  try {
    await diskeYaz(Buffer.concat([IMZA, uzunluk, json, ozet]));
    await g.icerik(yazici);
    if (mesgul || durum !== 'disari') throw new Error('Yedek içeriği tamamlanmadı');
    durum = 'kapali';
    await ekle(cerceveBasi(BITTI, 0));
    await diskeYaz(parcaSifrele(veriAnahtari, ozet, parcaNo, true, Buffer.concat(bekleyen, bekleyenBoy)));
    try {
      await dosya.sync();
      await dosya.close();
    } catch (hata) {
      throw yazimHatasi(hata);
    }
    return { bayt };
  } catch (hata) {
    durum = 'kapali';
    await dosya.close().catch(() => undefined);
    await fs.rm(g.yol, { force: true }).catch(() => undefined);
    throw hata;
  }
}

// ---- Okuma ----

export async function yedekBasligiOku(yol: string): Promise<YedekBasligi & { bicim: 1; bayt: number }> {
  const dosya = await okumaSar(fs.open(yol, 'r'));
  try {
    const boyut = (await okumaSar(dosya.stat())).size;
    const { tam } = await onEkOku(dosya, boyut);
    return { ...tam.baslik, bicim: BICIM, bayt: boyut };
  } finally {
    await dosya.close().catch(() => undefined);
  }
}

export async function yedegiAc(yol: string, acma: YedekAcma): Promise<YedekOkuyucu | null> {
  const dosya = await okumaSar(fs.open(yol, 'r'));
  try {
    const boyut = (await okumaSar(dosya.stat())).size;
    const onEk = await onEkOku(dosya, boyut);
    const { sayi, sonBoy } = parcaDuzeni(boyut - onEk.bayt.length);
    const { tam } = onEk;

    let yedekAnahtari: Buffer | null;
    if (acma.tur === 'bu-bilgisayar') {
      yedekAnahtari = anahtarMi(acma.anahtar) ? Buffer.from(acma.anahtar) : null;
    } else {
      yedekAnahtari = await yedekSariminiAc({ kayit: tam.sarimlar[acma.tur], tur: acma.tur, sir: acma.sir });
    }
    if (yedekAnahtari === null) return null;
    const veriAnahtari = veriAnahtariniAc(yedekAnahtari, tam.veri);
    if (veriAnahtari === null) {
      // Sarım bu sırla açıldıysa anahtar doğrudur; veri anahtarı açılmıyorsa dosya bozuktur. "Bu bilgisayarın anahtarı"
      // ise yanlış bilgisayarın anahtarı olabilir.
      if (acma.tur === 'bu-bilgisayar') return null;
      throw bozuk();
    }
    // İlk parça burada doğrulanır: başlık (sarımlar dahil) veri anahtarıyla doğrulanmadan okuyucu verilmez.
    parcaCoz(veriAnahtari, onEk.ozet, 0, sayi === 1, await tamOku(dosya, onEk.bayt.length, sayi === 1 ? sonBoy : TAM_PARCA));

    return {
      baslik: tam.baslik,
      sarimlar: tam.sarimlar,
      yedekAnahtari,
      oku: () => icerigiOku(yol, onEk, boyut, veriAnahtari),
    };
  } finally {
    await dosya.close().catch(() => undefined);
  }
}

async function* icerigiOku(yol: string, beklenen: OnEk, beklenenBoyut: number, veriAnahtari: Buffer): AsyncGenerator<OkumaOlayi> {
  const dosya = await okumaSar(fs.open(yol, 'r'));
  try {
    const boyut = (await okumaSar(dosya.stat())).size;
    if (boyut !== beklenenBoyut) throw bozuk();
    const onEk = await tamOku(dosya, 0, beklenen.bayt.length);
    if (!onEk.equals(beklenen.bayt)) throw bozuk();
    const { sayi, sonBoy } = parcaDuzeni(boyut - onEk.length);
    const cozumle = cerceveCozucu();
    let konum = onEk.length;
    for (let no = 0; no < sayi; no++) {
      const son = no === sayi - 1;
      const boy = son ? sonBoy : TAM_PARCA;
      const acik = parcaCoz(veriAnahtari, beklenen.ozet, no, son, await tamOku(dosya, konum, boy));
      konum += boy;
      yield* cozumle(acik, son);
    }
  } finally {
    await dosya.close().catch(() => undefined);
  }
}

// Doğrulanmış açık metni çerçevelere ayırır. Çerçeve başı, içeriği beklenmeden denetlenir: sınır dışı uzunluk anında
// reddedilir (ayırma yapılmaz).
function cerceveCozucu(): (acik: Buffer, son: boolean) => Generator<OkumaOlayi> {
  let bekleyen: Buffer = Buffer.alloc(0);
  let iceride = false;
  let bitti = false;

  return function* (acik, son) {
    bekleyen = bekleyen.length === 0 ? acik : Buffer.concat([bekleyen, acik]);
    let i = 0;
    while (bekleyen.length - i >= CERCEVE_BASI) {
      const tur = bekleyen[i];
      const uzunluk = bekleyen.readUInt32BE(i + 1);
      if (bitti) throw bozuk();
      if (tur === BASLA) {
        if (iceride || uzunluk < 1 || uzunluk > AD_EN_COK) throw bozuk();
      } else if (tur === PARCA_CERCEVESI) {
        if (!iceride || uzunluk < 1 || uzunluk > PARCA) throw bozuk();
      } else if (tur === BITIR) {
        if (!iceride || uzunluk !== 0) throw bozuk();
      } else if (tur === BITTI) {
        if (iceride || uzunluk !== 0) throw bozuk();
      } else {
        throw bozuk();
      }
      if (bekleyen.length - i - CERCEVE_BASI < uzunluk) break;
      const icerik = bekleyen.subarray(i + CERCEVE_BASI, i + CERCEVE_BASI + uzunluk);
      i += CERCEVE_BASI + uzunluk;
      if (tur === BASLA) {
        const ad = icerik.toString('latin1');
        if (!AD.test(ad)) throw bozuk();
        iceride = true;
        yield { tur: 'basla', ad };
      } else if (tur === PARCA_CERCEVESI) {
        yield { tur: 'parca', veri: icerik };
      } else if (tur === BITIR) {
        iceride = false;
        yield { tur: 'bitir' };
      } else {
        bitti = true;
      }
    }
    bekleyen = bekleyen.subarray(i);
    // "Bitti" son parçanın tam sonundadır: ondan sonra bayt da parça da gelmez; son parça onsuz bitmez.
    if (bitti && (!son || bekleyen.length > 0)) throw bozuk();
    if (son && !bitti) throw bozuk();
  };
}
