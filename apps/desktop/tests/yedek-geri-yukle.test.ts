// Geri yükleme (Y8-2 kartı A5, G13 – G16; kabul GY-1 … GY-9). Gerçek ikililer, geçici ASCII kökler, sahte güvenli
// depo. Kaynak kök A tohumsuz açılır, ilk kurulum yapılır, parola ve kurtarma anahtarı belirlenir, bir dosya yüklenir ve
// iki yedek alınır (ikincisi kurtarma anahtarı yenilendikten sonra). Geri yüklemeler boş köke, A'nın kendisine ve
// başka verili kök B'ye yapılır. Kesilme denemesi (GY-6) çocuk süreçte koşar (tests/fikstur/yedek) ve her adım
// kancasında öldürülür; sonra kök arka uçla olağan açılır. Parola, anahtar, sır, okul adı ve yol test çıktısına yazılmaz.
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { arkaUcuBaslat, type ArkaUc } from '../src/cekirdek/arka-uc.ts';
import type { DiskOkuma } from '../src/cekirdek/disk-sifreleme/oku.ts';
import { KOVALAR } from '../src/cekirdek/dosyalar/depo.ts';
import { anahtarlariUret } from '../src/cekirdek/gecit/jwt.ts';
import { gocDosyalari, sonGocSurumu, veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';
import { emanettenKurtar } from '../src/cekirdek/kilit/sir-kurtarma.ts';
import { sirlariYukleVeyaUret } from '../src/cekirdek/sirlar.ts';
import { postgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { satiriAyikla } from '../src/cekirdek/tanilama/ayikla.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import { ayarOku } from '../src/cekirdek/yedek/ayar.ts';
import {
  eskiVeriyiSil,
  geriYukle,
  geriYuklenenTarih,
  oncekiVeriVarMi,
  oncekiVeriyeDon,
  yarimKalaniTamamla,
  yedegiSina,
  type GeriYukleAnahtari,
  type GeriYuklemeHatasi,
} from '../src/cekirdek/yedek/geri-yukle.ts';
import {
  kapsayiciYaz,
  yedegiAc,
  yedekBasligiOku,
  type YedekBasligi,
  type YedekOkuyucu,
} from '../src/cekirdek/yedek/kapsayici.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const KESILEN = path.join(MASAUSTU_KOKU, 'tests', 'fikstur', 'yedek', 'kesilen-geri-yukleme.ts');
const KOKEN = 'app://ilkadim';
const OTURUM_ANAHTARI = 'ilkadim-oturum';
const SURE = 600_000;
const OKUL_ADI = 'Gökkuşağı Yedek Deneme Anaokulu';
const SEHIR = 'Eskişehir';

// Adım kancaları (G15): kesilme denemesi her birinde öldürür. Tam koşu bu listeyi birebir üretmelidir.
const OGELER = ['pg', 'dosyalar', 'sirlar.bin', 'kilit.json'] as const;
const ADIMLAR = [
  ...['hazirlik', 'kume', 'dosyalar', 'sirlar', 'kilit'].flatMap((a) => [`once:${a}`, `sonra:${a}`]),
  'once:acilis',
  'acilis:acik',
  'sonra:acilis',
  ...['indir', 'hazir'].flatMap((a) => [`once:${a}`, `sonra:${a}`]),
  ...OGELER.flatMap((o) => [`takas:${o}:eski`, `takas:${o}:yeni`, `takas:${o}:bitti`]),
  'bitti',
];

function sahteDepo(): GuvenliDepo {
  return {
    kullanilabilirMi: async () => true,
    sifrele: async (metin) => Buffer.from(Buffer.from(metin, 'utf8').toString('base64').split('').reverse().join('')),
    coz: async (veri) => ({
      metin: Buffer.from(veri.toString().split('').reverse().join(''), 'base64').toString('utf8'),
      yenidenSifrele: false,
    }),
  };
}

function bosPort(): Promise<number> {
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer();
    sunucu.once('error', reddet);
    sunucu.listen({ host: '127.0.0.1', port: 0 }, () => {
      const { port } = sunucu.address() as net.AddressInfo;
      sunucu.close(() => coz(port));
    });
  });
}

async function yollarAl(kok: string): Promise<Yollar> {
  const yollar = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } });
  yollar.portlar = { pg: await bosPort(), postgrest: await bosPort() };
  yollar.gecitPortu = await bosPort();
  return yollar;
}

const kokler: string[] = [];
function kokAc(onek: string): string {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), `ilkadim-yedek-gy-${onek}-`));
  kokler.push(kok);
  return kok;
}

// Y8-3: arka uç yedeği yöneticiden alır ve yerel yedek klasörüne yazar. Bilgisayardaki saklama (G8) gün başına en yeni
// yedeği tuttuğu için bulunan dosya, Y8-2'deki hedef klasörü gibi, testin kendi klasörüne kopyalanır.
const YEDEK_ADI = /^ILKADIM-(\d{4}-\d{2}-\d{2}-\d{6})-[a-z-]+\.ilkyedek$/;

// Dosya adındaki tarihe göre (değişme zamanına göre değil) en yeni yedek. Yönetici aynı saniyeye düşen ikinci yedeği
// bir saniye kaydırır; yine de iki ad aynı ana düşerse seçim belirsizdir ve yanlış dosya seçilmez, hata fırlatılır.
function enYeniYedek(adlar: readonly string[]): string | null {
  const zamanli = adlar
    .flatMap((ad) => {
      const es = YEDEK_ADI.exec(ad);
      return es === null ? [] : [{ ad, an: es[1] }];
    })
    .sort((x, y) => x.an.localeCompare(y.an));
  const son = zamanli.at(-1);
  if (son === undefined) return null;
  if (zamanli.filter((z) => z.an === son.an).length > 1) throw new Error('aynı ana düşen iki yedek');
  return son.ad;
}

async function elleYedek(
  a: ArkaUc,
  yollar: Yollar,
  hedef: string,
): Promise<{ tamam: true; dosya: string } | { tamam: false; hata: string }> {
  const sonuc = await a.yedek.al('elle');
  if (!sonuc.tamam) return sonuc;
  const ad = enYeniYedek(fs.readdirSync(yollar.yedeklerDizini));
  if (ad === null) return { tamam: false, hata: 'dosya-yok' };
  const dosya = path.join(hedef, ad);
  fs.copyFileSync(path.join(yollar.yedeklerDizini, ad), dosya);
  return { tamam: true, dosya };
}

function gunlukMetni(kok: string): string {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

// Yeniden kurulan köklerin (B) silinmeden önceki günlükleri; GY-9 bunları da tarar.
const silinenGunlukler: string[] = [];

function gunlukOlaylari(kok: string): Array<{ o: string; a?: Record<string, unknown> }> {
  return gunlukMetni(kok)
    .split('\n')
    .filter((s) => s !== '')
    .map((s) => JSON.parse(s) as { o: string; a?: Record<string, unknown> });
}

const efDizini = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-yedek-gy-ef-'));
fs.mkdirSync(path.join(efDizini, 'deneme'));
fs.writeFileSync(path.join(efDizini, 'deneme', 'index.js'), "Deno.serve(() => new Response('ok'));\n");

const depo = sahteDepo();
const sifre = (): string => crypto.randomBytes(12).toString('base64url');
const P1 = sifre();
const P2 = sifre();
const P3 = sifre();
const diskOkuyucu = {
  kaynak: 'test-kipi' as const,
  oku: async (): Promise<DiskOkuma> => ({ ham: 1, sureMs: 0, hata: null }),
};

function baslat(yollar: Yollar): Promise<ArkaUc> {
  return arkaUcuBaslat({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    efDizini,
    izinliKoken: KOKEN,
    yoneticiAdi: 'Yönetici',
    diskOkuyucu,
  });
}

async function sirlariOku(yollar: Yollar): Promise<VeritabaniSirlari> {
  const { sirlar } = await sirlariYukleVeyaUret({
    dosya: yollar.sirDosyasi,
    depo,
    kurulumTamamMi: true,
    anahtarKaliciMi: () => true,
  });
  return sirlar;
}

// Çalışan kümede sorgu (arka uç açıkken).
async function sorgula(yollar: Yollar, sql: string): Promise<string> {
  const pg = postgresDenetcisi({ yollar, sirlar: await sirlariOku(yollar) });
  const sonuc = await pg.psql(sql);
  if (sonuc.cikisKodu !== 0) throw new Error(`sorgu düştü (${sonuc.cikisKodu})`);
  return sonuc.stdout.trim();
}

const isaretYaz = (yollar: Yollar, deger: string): Promise<string> =>
  sorgula(
    yollar,
    `create table if not exists public.yedek_deneme (deger text); delete from public.yedek_deneme; ` +
      `insert into public.yedek_deneme values ('${deger}');`,
  );
const isaretOku = (yollar: Yollar): Promise<string> => sorgula(yollar, 'select deger from public.yedek_deneme');

function istemciAl(a: ArkaUc) {
  const bellek = new Map<string, string>();
  const oturum = a.oturumAl();
  if (oturum !== null) bellek.set(OTURUM_ANAHTARI, JSON.stringify(oturum));
  return createClient(a.baglanti.adres, a.baglanti.anonAnahtar, {
    auth: {
      storageKey: OTURUM_ANAHTARI,
      detectSessionInUrl: false,
      autoRefreshToken: false,
      storage: {
        getItem: async (k: string) => bellek.get(k) ?? null,
        setItem: async (k: string, d: string) => void bellek.set(k, d),
        removeItem: async (k: string) => void bellek.delete(k),
      },
    },
  });
}

// Servis anahtarıyla imzalı yükleme (documents kovası); kimlik PostgREST'ten okunur.
async function dosyaYukle(yollar: Yollar, a: ArkaUc, icerik: Buffer): Promise<void> {
  const sirlar = await sirlariOku(yollar);
  const anonYuk = JSON.parse(Buffer.from(a.baglanti.anonAnahtar.split('.')[1], 'base64url').toString('utf8')) as {
    iat: number;
  };
  const servis = anahtarlariUret({ jwtGizlisi: sirlar.jwtGizlisi, simdi: () => anonYuk.iat * 1000 }).servis;
  const { data } = await istemciAl(a).from('organizations').select('id');
  const okul = String(data?.[0]?.id ?? '');
  const istemci = createClient(a.baglanti.adres, servis, { auth: { persistSession: false, autoRefreshToken: false } });
  const ad = `${okul}/gy-${crypto.randomUUID()}`;
  const adres = await istemci.storage.from('documents').createSignedUploadUrl(ad);
  expect(adres.error).toBeNull();
  const yukleme = await istemci.storage
    .from('documents')
    .uploadToSignedUrl(ad, adres.data?.token ?? '', icerik, { contentType: 'application/pdf' });
  expect(yukleme.error).toBeNull();
}

function diskDosyalari(yollar: Yollar): Map<string, Buffer> {
  const sonuc = new Map<string, Buffer>();
  for (const kova of KOVALAR) {
    const dizin = path.join(yollar.dosyalarDizini, kova);
    if (!fs.existsSync(dizin)) continue;
    for (const g of fs.readdirSync(dizin, { recursive: true, withFileTypes: true })) {
      if (g.isFile()) sonuc.set(`${kova}/${g.name}`, fs.readFileSync(path.join(g.parentPath, g.name)));
    }
  }
  return sonuc;
}

function dosyaKumesi(yollar: Yollar): string[] {
  return [...diskDosyalari(yollar).keys()].sort();
}

// Kökün dosya listesi, boyutları ve değişiklik zamanları (`gunluk` klasörü dışında).
function kokResmi(kok: string): string[] {
  const satirlar: string[] = [];
  for (const g of fs.readdirSync(kok, { recursive: true, withFileTypes: true })) {
    const yol = path.join(g.parentPath, g.name);
    const goreli = path.relative(kok, yol);
    if (goreli === 'gunluk' || goreli.startsWith(`gunluk${path.sep}`)) continue;
    const bilgi = fs.statSync(yol);
    satirlar.push(g.isDirectory() ? `${goreli}|d` : `${goreli}|${bilgi.size}|${bilgi.mtimeMs}`);
  }
  return satirlar.sort();
}

function geriYukleCagir(
  yollar: Yollar,
  dosya: string,
  anahtar: GeriYukleAnahtari,
  adimda?: (ad: string) => Promise<void>,
  ek: { eskiyiSakla?: boolean; bosYer?: () => Promise<number | null> } = {},
) {
  return geriYukle({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    dosya,
    anahtar,
    eskiyiSakla: false,
    adimda,
    ...ek,
  });
}

// Yedeğin bütün girdileri bellekte (yeniden paketleme için).
async function girdileriOku(dosya: string, acma: { tur: 'parola'; sir: string }): Promise<{
  okuyucu: YedekOkuyucu;
  girdiler: Array<{ ad: string; veri: Buffer }>;
}> {
  const okuyucu = await yedegiAc(dosya, acma);
  if (okuyucu === null) throw new Error('yedek açılamadı');
  const girdiler: Array<{ ad: string; veri: Buffer }> = [];
  let ad = '';
  let parcalar: Buffer[] = [];
  for await (const olay of okuyucu.oku()) {
    if (olay.tur === 'basla') {
      ad = olay.ad;
      parcalar = [];
    } else if (olay.tur === 'parca') {
      parcalar.push(Buffer.from(olay.veri));
    } else {
      girdiler.push({ ad, veri: Buffer.concat(parcalar) });
    }
  }
  return { okuyucu, girdiler };
}

async function paketle(
  yol: string,
  kaynak: { okuyucu: YedekOkuyucu; girdiler: Array<{ ad: string; veri: Buffer }> },
  degisiklik: { baslik?: Partial<YedekBasligi>; girdiler?: Array<{ ad: string; veri: Buffer }> },
): Promise<string> {
  await kapsayiciYaz({
    yol,
    baslik: { ...kaynak.okuyucu.baslik, ...degisiklik.baslik },
    sarimlar: kaynak.okuyucu.sarimlar,
    yedekAnahtari: kaynak.okuyucu.yedekAnahtari,
    icerik: async (yaz) => {
      for (const g of degisiklik.girdiler ?? kaynak.girdiler) {
        await yaz.basla(g.ad);
        if (g.veri.length > 0) await yaz.parca(g.veri);
        await yaz.bitir();
      }
    },
  });
  return yol;
}

function bizimSurecler(): Promise<string[]> {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  const komut =
    "Get-CimInstance Win32_Process -Filter \"Name='postgres.exe' OR Name='postgrest.exe' OR Name='pg_dump.exe' OR Name='pg_restore.exe' OR Name='pg_ctl.exe' OR Name='node.exe'\" | " +
    'ForEach-Object { "$($_.ParentProcessId)|$($_.Name)|$($_.CommandLine)" }';
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistem, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: 60000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          reddet(new Error('süreç listesi okunamadı'));
          return;
        }
        coz(
          String(cikti)
            .split(/\r?\n/)
            .filter((s) => s.trim() !== '')
            .filter((s) => {
              const [ebeveyn, ad, komutSatiri = ''] = s.split('|');
              const kucuk = komutSatiri.toLowerCase();
              if (ad === 'node.exe') return kucuk.includes('kesilen-geri-yukleme');
              return Number(ebeveyn) === process.pid || kokler.some((k) => kucuk.includes(k.toLowerCase()));
            })
            .map((s) => s.split('|')[1]),
        );
      },
    );
  });
}

// Kaynak kök A.
let yA: Yollar;
let sirlarA: VeritabaniSirlari;
let K1 = '';
let K2 = '';
let dosya1 = '';
let dosya2 = '';
let dosyalarA1: string[] = [];

beforeAll(async () => {
  yA = await yollarAl(kokAc('a'));
  const a = await baslat(yA);
  try {
    expect(await a.ilkKurulum({
      organization: { name: OKUL_ADI, city: SEHIR },
      academicYear: '2026-2027',
      classes: [{ name: 'Minikler', ageGroup: '3 yaş', capacity: 15 }],
    })).toEqual({ tamam: true });
    const hazirlama = await a.kilit.parolaHazirla(P1);
    if (!hazirlama.tamam) throw new Error('parola hazırlanamadı');
    K1 = hazirlama.kurtarmaAnahtari;
    expect(await a.kilit.parolaOnayla()).toBe(true);
    await isaretYaz(yA, 'A1');
    await dosyaYukle(yA, a, crypto.randomBytes(2000));
    dosyalarA1 = dosyaKumesi(yA);
    expect(dosyalarA1).toHaveLength(1);
    const b1 = await elleYedek(a, yA, kokAc('hedef1'));
    if (!b1.tamam) throw new Error(`yedek 1 alınamadı (${b1.hata})`);
    dosya1 = b1.dosya;

    const yenileme = await a.kilit.kurtarmaYenilemeHazirla(P1);
    if (!yenileme.tamam) throw new Error('kurtarma anahtarı yenilenemedi');
    K2 = yenileme.kurtarmaAnahtari;
    expect(await a.kilit.kurtarmaYenilemeOnayla()).toBe(true);
    await isaretYaz(yA, 'A2');
    const b2 = await elleYedek(a, yA, kokAc('hedef2'));
    if (!b2.tamam) throw new Error(`yedek 2 alınamadı (${b2.hata})`);
    dosya2 = b2.dosya;
  } finally {
    await a.durdur();
  }
  sirlarA = await sirlariOku(yA);
}, SURE);

afterAll(async () => {
  for (const kok of kokler) fs.rmSync(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  fs.rmSync(efDizini, { recursive: true, force: true });
  expect(await bizimSurecler()).toEqual([]);
}, SURE);

// Kökü açar, verilen parolayla kilidi açar, işi koşar, kapatır.
async function acikKokte<T>(yollar: Yollar, parola: string, is: (a: ArkaUc) => Promise<T>): Promise<T> {
  const a = await baslat(yollar);
  try {
    expect(await a.kilit.ac(parola)).toEqual({ tamam: true });
    return await is(a);
  } finally {
    await a.durdur();
  }
}

describe('geri yükleme — anahtarlar (GY-1, GY-3)', () => {
  it('GY-3 — kurtarma anahtarı yenilendikten sonraki yedek eski anahtarla açılmaz, yenisiyle açılır; kopyada parola ve yeni kurtarma anahtarı geçer', async () => {
    const yR = await yollarAl(kokAc('gy3'));
    const once = kokResmi(yR.veriKoku);
    expect(await geriYukleCagir(yR, dosya2, { tur: 'kurtarma', sir: K1 })).toEqual({ tamam: false, hata: 'anahtar-yanlis' });
    expect(kokResmi(yR.veriKoku)).toEqual(once);
    expect(await geriYukleCagir(yR, dosya2, { tur: 'kurtarma', sir: K2 })).toEqual({ tamam: true });
    await acikKokte(yR, P1, async () => {
      expect(await isaretOku(yR)).toBe('A2');
    });
    const kurtarma = await emanettenKurtar({ dosya: yR.kilitDosyasi, anahtar: K2, depo });
    expect(kurtarma.tamam).toBe(true);
    if (kurtarma.tamam) expect(kurtarma.sirlar).toEqual(sirlarA);
  }, SURE);

  it('GY-1 — parolayla geri yüklenen kopyada yedeğin parolası ve kurtarma anahtarı geçer; kopyadan yeni yedek alınır ve o da geri yüklenir', async () => {
    const yR = await yollarAl(kokAc('gy1'));
    expect(await geriYukleCagir(yR, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    expect(dosyaKumesi(yR)).toEqual(dosyalarA1);
    const yeni = await acikKokte(yR, P1, async (a) => {
      expect(await isaretOku(yR)).toBe('A1');
      const { data } = await istemciAl(a).from('organizations').select('name');
      expect(data?.map((s) => s.name)).toEqual([OKUL_ADI]);
      return elleYedek(a, yR, kokAc('hedef-gy1'));
    });
    const kurtarma = await emanettenKurtar({ dosya: yR.kilitDosyasi, anahtar: K1, depo });
    expect(kurtarma.tamam).toBe(true);
    if (kurtarma.tamam) expect(kurtarma.sirlar).toEqual(sirlarA);
    expect(yeni.tamam).toBe(true);
    if (!yeni.tamam) return;

    const yR2 = await yollarAl(kokAc('gy1-yine'));
    expect(await geriYukleCagir(yR2, yeni.dosya, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    await acikKokte(yR2, P1, async () => {
      expect(await isaretOku(yR2)).toBe('A1');
    });
    expect(dosyaKumesi(yR2)).toEqual(dosyalarA1);
  }, SURE);
});

describe('geri yükleme — reddedilen dosyalar kökü değiştirmez (GY-4, GY-5)', () => {
  let kaynak: Awaited<ReturnType<typeof girdileriOku>>;
  let kokA = '';
  let resim: string[] = [];
  const kotu = (ad: string): string => path.join(kokAc(`kotu-${ad}`), `${ad}.ilkyedek`);

  beforeAll(async () => {
    kaynak = await girdileriOku(dosya1, { tur: 'parola', sir: P1 });
    kokA = yA.veriKoku;
    resim = kokResmi(kokA);
  }, SURE);

  async function reddedilir(dosya: string, anahtar: GeriYukleAnahtari, hata: GeriYuklemeHatasi): Promise<void> {
    expect(await geriYukleCagir(yA, dosya, anahtar)).toEqual({ tamam: false, hata });
    expect(kokResmi(kokA)).toEqual(resim);
  }

  it('GY-4 — bozuk, kesik, yanlış anahtar, olmayan dosya', async () => {
    const bozuk = kotu('bozuk');
    const veri = fs.readFileSync(dosya1);
    veri[Math.floor(veri.length / 2)] ^= 0xff;
    fs.writeFileSync(bozuk, veri);
    await reddedilir(bozuk, { tur: 'parola', sir: P1 }, 'bozuk');

    const kesik = kotu('kesik');
    fs.writeFileSync(kesik, fs.readFileSync(dosya1).subarray(0, Math.floor(veri.length / 2)));
    await reddedilir(kesik, { tur: 'parola', sir: P1 }, 'bozuk');

    await reddedilir(dosya1, { tur: 'parola', sir: P2 }, 'anahtar-yanlis');
    await reddedilir(dosya1, { tur: 'kurtarma', sir: K2 }, 'anahtar-yanlis');
    await reddedilir(path.join(kokAc('yok'), 'olmayan.ilkyedek'), { tur: 'parola', sir: P1 }, 'okunamadi');
  }, SURE);

  it('GY-4 — kötü girdi adı (yukarı çıkan yol, bilinmeyen kova, büyük harfli kimlik) ve dökümsüz dosya bozuk', async () => {
    const [bilgi, dokum, ...dosyalar] = kaynak.girdiler;
    expect([bilgi.ad, dokum.ad]).toEqual(['bilgi', 'dokum']);
    const kimlik = crypto.randomUUID();
    for (const [ad, girdiler] of [
      ['yukari', [bilgi, dokum, ...dosyalar, { ad: 'dosya/../pg', veri: Buffer.from('x') }]],
      ['kova', [bilgi, dokum, { ad: `dosya/bilinmeyen/${kimlik}`, veri: Buffer.from('x') }]],
      ['buyuk', [bilgi, dokum, { ad: `dosya/documents/${kimlik.toUpperCase()}`, veri: Buffer.from('x') }]],
      ['ikiz', [bilgi, dokum, ...dosyalar, ...dosyalar]],
      ['dokumsuz', [bilgi, ...dosyalar]],
      ['bos-dokum', [bilgi, { ad: 'dokum', veri: Buffer.alloc(0) }, ...dosyalar]],
      ['bilgisiz', [dokum, ...dosyalar]],
      ['bozuk-bilgi', [{ ad: 'bilgi', veri: Buffer.from('{"s":1}') }, dokum, ...dosyalar]],
    ] as const) {
      await reddedilir(await paketle(kotu(ad), kaynak, { girdiler: [...girdiler] }), { tur: 'parola', sir: P1 }, 'bozuk');
    }
  }, SURE);

  it('GY-5 — son migration programınkinden yeni yedek surum-yeni; kök değişmez', async () => {
    await reddedilir(
      await paketle(kotu('yeni'), kaynak, { baslik: { goc: '99991231235959' } }),
      { tur: 'parola', sir: P1 },
      'surum-yeni',
    );
  }, SURE);

  it('GY-5 — son iki migration eksik programın yedeği yüklenir, iki migration uygulanır', async () => {
    const eskiGoc = kokAc('eski-goc');
    const gocler = gocDosyalari(yA.gocDizini);
    expect(gocler.length).toBeGreaterThan(2);
    for (const g of gocler.slice(0, -2)) fs.copyFileSync(path.join(yA.gocDizini, g.ad), path.join(eskiGoc, g.ad));
    const yEski = { ...(await yollarAl(kokAc('eski-kume'))), gocDizini: eskiGoc };
    const { sirlar: eskiSirlar } = await sirlariYukleVeyaUret({
      dosya: yEski.sirDosyasi,
      depo,
      kurulumTamamMi: false,
      anahtarKaliciMi: () => true,
    });
    const { postgres } = await veritabaniniHazirla({ yollar: yEski, sirlar: eskiSirlar });
    const dokum: Buffer[] = [];
    try {
      await postgres.dokumAl(async (p) => void dokum.push(Buffer.from(p)));
    } finally {
      await postgres.durdur();
    }
    expect(sonGocSurumu(yEski) < sonGocSurumu(yA)).toBe(true);
    const [bilgi, , ...dosyalar] = kaynak.girdiler;
    const eski = await paketle(kotu('eski-surum'), kaynak, {
      baslik: { goc: sonGocSurumu(yEski) },
      girdiler: [bilgi, { ad: 'dokum', veri: Buffer.concat(dokum) }, ...dosyalar],
    });
    const yR = await yollarAl(kokAc('gy5'));
    expect(await geriYukleCagir(yR, eski, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    const tamam = gunlukOlaylari(yR.veriKoku).filter((s) => s.o === 'geri-yukleme-tamam');
    expect(tamam.map((s) => s.a?.uygulanan)).toEqual([2]);
    await acikKokte(yR, P1, async () => undefined);
  }, SURE);
});

describe('geri yükleme — bu bilgisayarın anahtarı (GY-2)', () => {
  it('GY-2 — parola sonradan değişmiş kökte bu bilgisayarın anahtarıyla geri yükleme: veri geri döner, bugünkü parola geçer, kilit ve sır dosyası aynı', async () => {
    await acikKokte(yA, P1, async (a) => {
      expect(await a.kilit.parolaDegistir(P1, P3)).toEqual({ tamam: true });
      await isaretYaz(yA, 'A3');
    });
    const kilitOnce = fs.readFileSync(yA.kilitDosyasi);
    const sirOnce = fs.readFileSync(yA.sirDosyasi);
    expect(await geriYukleCagir(yA, dosya2, { tur: 'bu-bilgisayar' })).toEqual({ tamam: true });
    expect(fs.readFileSync(yA.kilitDosyasi).equals(kilitOnce)).toBe(true);
    expect(fs.readFileSync(yA.sirDosyasi).equals(sirOnce)).toBe(true);
    await acikKokte(yA, P3, async () => {
      expect(await isaretOku(yA)).toBe('A2');
    });
    expect(fs.existsSync(path.join(yA.veriKoku, 'geri-yukleme'))).toBe(false);
  }, SURE);
});

describe('geri yükleme — kesilme ve yarım kalan (GY-6, GY-7, GY-8)', () => {
  // Kök B: kendi sırları, parolası (P2), işareti ('B') ve dosyası olan ikinci kök. B0 dokunulmamış kopyasıdır.
  let kokB = '';
  let kokB0 = '';
  let yB: Yollar;
  let sirlarB: VeritabaniSirlari;
  let dosyalarB: string[] = [];
  const denenen: string[] = [];

  beforeAll(async () => {
    kokB = kokAc('b');
    yB = await yollarAl(kokB);
    const b = await baslat(yB);
    try {
      expect(await b.ilkKurulum({
        organization: { name: OKUL_ADI, city: SEHIR },
        academicYear: '2026-2027',
        classes: [{ name: 'Minikler', ageGroup: '3 yaş', capacity: 15 }],
      })).toEqual({ tamam: true });
      const hazirlama = await b.kilit.parolaHazirla(P2);
      expect(hazirlama.tamam).toBe(true);
      expect(await b.kilit.parolaOnayla()).toBe(true);
      await isaretYaz(yB, 'B');
      await dosyaYukle(yB, b, crypto.randomBytes(3000));
      await dosyaYukle(yB, b, crypto.randomBytes(100));
    } finally {
      await b.durdur();
    }
    sirlarB = await sirlariOku(yB);
    dosyalarB = dosyaKumesi(yB);
    expect(dosyalarB).toHaveLength(2);
    kokB0 = kokAc('b0');
    fs.cpSync(kokB, kokB0, { recursive: true });
  }, SURE);

  function bTazele(): void {
    silinenGunlukler.push(gunlukMetni(kokB));
    fs.rmSync(kokB, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    fs.cpSync(kokB0, kokB, { recursive: true });
  }

  // Çocuk süreçte geri yükleme; `oldur` sıradaki kancada öldürülür. Görülen adımlar ve (öldürülmediyse) sonuç döner.
  function cocuktaGeriYukle(oldur: number): Promise<{ adimlar: string[]; sonuc?: unknown }> {
    return new Promise((coz, reddet) => {
      const cocuk = spawn(process.execPath, [KESILEN], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      const adimlar: string[] = [];
      let sonuc: unknown;
      let tampon = '';
      let hataMetni = '';
      cocuk.stderr.on('data', (p: Buffer) => {
        hataMetni += p.toString('utf8');
      });
      cocuk.stdout.on('data', (p: Buffer) => {
        tampon += p.toString('utf8');
        let i = tampon.indexOf('\n');
        while (i >= 0) {
          const satir = JSON.parse(tampon.slice(0, i)) as { n?: number; ad?: string; sonuc?: unknown };
          tampon = tampon.slice(i + 1);
          if (satir.ad !== undefined) adimlar.push(satir.ad);
          if ('sonuc' in satir) sonuc = satir.sonuc;
          if (satir.n === oldur) cocuk.kill();
          i = tampon.indexOf('\n');
        }
      });
      cocuk.once('error', reddet);
      cocuk.once('exit', (kod) => {
        if (sonuc === undefined && adimlar.length !== oldur) {
          reddet(new Error(`çocuk süreç beklenmedik çıktı (${kod}): ${hataMetni.slice(0, 2000)}`));
          return;
        }
        coz({ adimlar, sonuc });
      });
      cocuk.stdin.end(JSON.stringify({ yollar: yB, dosya: dosya1, anahtar: { tur: 'parola', sir: P1 }, oldur }));
    });
  }

  // Açılan kökün verisi bütünüyle eski (B) ya da bütünüyle yeni (A1'in yedeği) olmalı. Sırlar açılıştan SONRA okunur:
  // yarım kalan yer değiştirmeyi açılışın ilk adımı tamamlar.
  async function butunMu(): Promise<'eski' | 'yeni'> {
    const a = await baslat(yB);
    let yeniMi: boolean;
    try {
      const sirlar = await sirlariOku(yB);
      yeniMi = sirlar.jwtGizlisi === sirlarA.jwtGizlisi;
      if (!yeniMi) expect(sirlar).toEqual(sirlarB);
      else expect(sirlar).toEqual(sirlarA);
      expect(await a.kilit.ac(yeniMi ? P1 : P2)).toEqual({ tamam: true });
      expect(await isaretOku(yB)).toBe(yeniMi ? 'A1' : 'B');
    } finally {
      await a.durdur();
    }
    expect(dosyaKumesi(yB)).toEqual(yeniMi ? dosyalarA1 : dosyalarB);
    expect(fs.existsSync(path.join(kokB, 'geri-yukleme'))).toBe(false);
    expect(await bizimSurecler()).toEqual([]);
    return yeniMi ? 'yeni' : 'eski';
  }

  it('GY-6 — tam koşu adım listesini birebir üretir', async () => {
    bTazele();
    const { adimlar, sonuc } = await cocuktaGeriYukle(0);
    expect(sonuc).toEqual({ tamam: true });
    expect(adimlar).toEqual(ADIMLAR);
    expect(await butunMu()).toBe('yeni');
  }, SURE);

  it.each(ADIMLAR.map((ad, i) => [i + 1, ad] as const))(
    'GY-6 — %i. adımda (%s) öldürülür; açılış olağan, veri bütünüyle eski ya da yeni',
    async (n, ad) => {
      bTazele();
      const { adimlar } = await cocuktaGeriYukle(n);
      expect(adimlar.at(-1)).toBe(ad);
      const durum = await butunMu();
      denenen.push(`${ad}=${durum}`);
      // Hazır işareti yazılmadan öldürülen geri yükleme eski veride kalır; yazıldıktan sonra yeni veriye tamamlanır.
      expect(durum).toBe(ADIMLAR.indexOf(ad) >= ADIMLAR.indexOf('sonra:hazir') ? 'yeni' : 'eski');
    },
    SURE,
  );

  it('GY-6 — denenen adım sayısı', () => {
    expect(denenen).toHaveLength(ADIMLAR.length);
  });

  // Hata fırlatan kanca: işaret yazıldıktan sonraki hata geri yüklemeyi geri almaz (açılış tamamlar).
  const firlat = (hedef: string) => async (ad: string) => {
    if (ad === hedef) throw new Error('kesildi');
  };

  it.each(['takas:pg:yeni', 'bitti'])(
    'GY-6 — işaret yazıldıktan sonra %s adımında hata: sonuç tamam, günlükte ertelendi, açılış yeni veriyi tamamlar',
    async (ad) => {
      bTazele();
      expect(await geriYukleCagir(yB, dosya1, { tur: 'parola', sir: P1 }, firlat(ad))).toEqual({ tamam: true });
      const olaylar = gunlukOlaylari(kokB).filter((s) => s.o.startsWith('geri-yukleme-'));
      expect(olaylar.map((s) => s.o)).toEqual(['geri-yukleme-basliyor', 'geri-yukleme-ertelendi']);
      expect(olaylar[1].a).toMatchObject({ tur: 'parola', asama: 'takas', kod: 'bilinmeyen' });
      expect(typeof olaylar[1].a?.sureMs).toBe('number');
      expect(await butunMu()).toBe('yeni');
    },
    SURE,
  );

  it('GY-6 — işaret yazılmadan once:hazir adımında hata: kurulamadi, veri eski', async () => {
    bTazele();
    expect(await geriYukleCagir(yB, dosya1, { tur: 'parola', sir: P1 }, firlat('once:hazir'))).toEqual({
      tamam: false,
      hata: 'kurulamadi',
    });
    expect(await butunMu()).toBe('eski');
  }, SURE);

  it('GY-7 — yeni veriyle açılış düşerse eski klasörü kalır; ikinci geri yükleme onu korur ve tamamlanır', async () => {
    bTazele();
    const kilitB = fs.readFileSync(yB.kilitDosyasi);
    const sirB = fs.readFileSync(yB.sirDosyasi);
    expect(await geriYukleCagir(yB, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    // Yeni sır dosyası bozulur: açılış sırlar adımında düşer.
    fs.writeFileSync(yB.sirDosyasi, 'bozuk');
    await expect(baslat(yB)).rejects.toThrow();
    const eski = path.join(kokB, 'geri-yukleme', 'eski');
    expect(fs.readFileSync(path.join(eski, 'kilit.json')).equals(kilitB)).toBe(true);
    expect(fs.readFileSync(path.join(eski, 'sirlar.bin')).equals(sirB)).toBe(true);

    expect(await geriYukleCagir(yB, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    expect(fs.readFileSync(path.join(eski, 'kilit.json')).equals(kilitB)).toBe(true);
    expect(fs.readFileSync(path.join(eski, 'sirlar.bin')).equals(sirB)).toBe(true);
    expect(fs.existsSync(path.join(eski, 'pg', 'PG_VERSION'))).toBe(true);
    expect(await butunMu()).toBe('yeni');
  }, SURE);

  it('GY-8 — pg_control dosyası bozuk kökte geri yükleme çalışır', async () => {
    bTazele();
    const kontrol = path.join(yB.pgKumesi, 'global', 'pg_control');
    fs.writeFileSync(kontrol, Buffer.alloc(fs.statSync(kontrol).size));
    expect(await geriYukleCagir(yB, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    expect(await butunMu()).toBe('yeni');
  }, SURE);
});

describe('geri yükleme — günlük (GY-9)', () => {
  it('GY-9 — günlükte yol, parola, anahtar, sır, okul adı yok; satırlar tanılama ayıklamasından anlamlı geçer', () => {
    const yasak = [
      P1,
      P2,
      P3,
      K1,
      K2,
      ...Object.values(sirlarA),
      OKUL_ADI,
      SEHIR,
      os.tmpdir(),
      os.tmpdir().replaceAll('\\', '\\\\'),
      path.basename(dosya1),
      path.basename(dosya2),
    ];
    const satirlar = [...kokler.map((k) => gunlukMetni(k)), ...silinenGunlukler].flatMap((m) =>
      m.split('\n').filter((s) => s !== ''),
    );
    const geriYukleme = satirlar.filter((s) => (JSON.parse(s) as { o: string }).o.startsWith('geri-yukleme-'));
    expect(geriYukleme.length).toBeGreaterThan(0);
    for (const s of satirlar) for (const m of yasak) expect(s.includes(m)).toBe(false);
    const olaylar = new Set<string>();
    for (const s of geriYukleme) {
      const kayit = JSON.parse(s) as { o: string; a?: Record<string, unknown> };
      olaylar.add(kayit.o);
      const ayiklanan = satiriAyikla(s);
      expect(ayiklanan).not.toBeNull();
      for (const alan of ['neden', 'hata', 'asama', 'tur'] as const) {
        const deger = kayit.a?.[alan];
        if (deger !== undefined) expect(ayiklanan).toContain(`${alan}=${String(deger)}`);
      }
    }
    expect(olaylar).toEqual(
      new Set([
        'geri-yukleme-basliyor',
        'geri-yukleme-tamam',
        'geri-yukleme-olmadi',
        'geri-yukleme-artigi-silindi',
        'geri-yukleme-tamamlandi',
        'geri-yukleme-eski-silindi',
        'geri-yukleme-ertelendi',
      ]),
    );
    const olmadi = geriYukleme.map((s) => JSON.parse(s) as { o: string; a?: Record<string, unknown> }).filter((k) => k.o === 'geri-yukleme-olmadi');
    expect(new Set(olmadi.map((k) => k.a?.hata))).toEqual(
      new Set(['anahtar-yanlis', 'bozuk', 'kurulamadi', 'okunamadi', 'surum-yeni']),
    );
  });
});

// ---- Y8-4 kartı P1 (GY-10 … GY-14). GY-9'un tam olay kümesi bozulmasın diye ondan SONRA dururlar; kendi günlüklerini
// son `describe` tarar. ----

const GB = 1024 ** 3;
const Y84_KOKLERI: string[] = [];
const y84GunlukleriEski: string[] = [];

function y84Kok(onek: string): string {
  const kok = kokAc(onek);
  Y84_KOKLERI.push(kok);
  return kok;
}

// Klasördeki dosyaların göreli yolu ve içerik özeti (zaman damgası yok: taşınan klasör bayt bayt karşılaştırılır).
function icerikResmi(dizin: string): string[] {
  if (!fs.existsSync(dizin)) return ['yok'];
  if (!fs.statSync(dizin).isDirectory()) {
    return [crypto.createHash('sha256').update(fs.readFileSync(dizin)).digest('hex')];
  }
  return fs
    .readdirSync(dizin, { recursive: true, withFileTypes: true })
    .map((g) => {
      const yol = path.join(g.parentPath, g.name);
      const ad = path.relative(dizin, yol);
      return g.isDirectory() ? `${ad}|d` : `${ad}|${crypto.createHash('sha256').update(fs.readFileSync(yol)).digest('hex')}`;
    })
    .sort();
}

const kesen = (hedef: string) => async (ad: string) => {
  if (ad === hedef) throw new Error('kesildi');
};

describe('geri yükleme — sınama (GY-10)', () => {
  let kok = '';
  let yS: Yollar;
  let resim: string[] = [];

  // Yalnız kilit ve sır dosyası olan küçük kök: "bu bilgisayar" anahtarı A'nınkidir.
  beforeAll(async () => {
    kok = y84Kok('sinama');
    yS = await yollarAl(kok);
    fs.copyFileSync(yA.kilitDosyasi, yS.kilitDosyasi);
    fs.copyFileSync(yA.sirDosyasi, yS.sirDosyasi);
    resim = kokResmi(kok);
  }, SURE);

  async function sina(dosya: string, anahtar: GeriYukleAnahtari) {
    const sonuc = await yedegiSina({ yollar: yS, depo, anahtarKaliciMi: () => true, dosya, anahtar });
    expect(kokResmi(kok)).toEqual(resim);
    return sonuc;
  }

  it('doğru parola, küçük harfli ve boşluklu ya da tiresiz kurtarma anahtarı ve bu bilgisayar kabul edilir', async () => {
    const { tarih, kurulum } = await yedekBasligiOku(dosya1);
    const beklenen = { tamam: true, baslik: { tarih, kurulum } };
    expect(await sina(dosya1, { tur: 'parola', sir: P1 })).toEqual(beklenen);
    expect(await sina(dosya1, { tur: 'kurtarma', sir: K1 })).toEqual(beklenen);
    expect(await sina(dosya1, { tur: 'kurtarma', sir: ` ${K1.toLowerCase().replaceAll('-', ' ')} ` })).toEqual(beklenen);
    expect(await sina(dosya1, { tur: 'kurtarma', sir: K1.replaceAll('-', '') })).toEqual(beklenen);
    expect(await sina(dosya2, { tur: 'bu-bilgisayar' })).toMatchObject({ tamam: true });
  }, SURE);

  it('yanlış anahtar, ilk parçası bozuk dosya, yeni sürüm ve olmayan dosya dört ayrı hatadır', async () => {
    expect(await sina(dosya1, { tur: 'parola', sir: P2 })).toEqual({ tamam: false, hata: 'anahtar-yanlis' });
    expect(await sina(dosya1, { tur: 'kurtarma', sir: K2 })).toEqual({ tamam: false, hata: 'anahtar-yanlis' });

    const bozuk = path.join(kokAc('sinama-bozuk'), 'bozuk.ilkyedek');
    const veri = fs.readFileSync(dosya1);
    // Başlık: 8 bayt imza, 4 bayt uzunluk, başlık, 32 bayt özet; hemen sonrası ilk parçadır.
    veri[8 + 4 + veri.readUInt32BE(8) + 32] ^= 0xff;
    fs.writeFileSync(bozuk, veri);
    expect(await sina(bozuk, { tur: 'parola', sir: P1 })).toEqual({ tamam: false, hata: 'bozuk' });
    const yedekDegil = path.join(kokAc('sinama-yabanci'), 'yabanci.ilkyedek');
    fs.writeFileSync(yedekDegil, 'yedek değil');
    expect(await sina(yedekDegil, { tur: 'bu-bilgisayar' })).toEqual({ tamam: false, hata: 'bozuk' });

    const kaynak = await girdileriOku(dosya1, { tur: 'parola', sir: P1 });
    const yeni = await paketle(path.join(kokAc('sinama-yeni'), 'yeni.ilkyedek'), kaynak, { baslik: { goc: '99991231235959' } });
    expect(await sina(yeni, { tur: 'parola', sir: P1 })).toEqual({ tamam: false, hata: 'surum-yeni' });

    const yok = path.join(kokAc('sinama-yok'), 'olmayan.ilkyedek');
    for (const anahtar of [{ tur: 'parola', sir: P1 }, { tur: 'bu-bilgisayar' }] as const) {
      expect(await sina(yok, anahtar)).toEqual({ tamam: false, hata: 'okunamadi' });
    }
  }, SURE);

  it('sirlar.bin bozuk ya da yokken bu bilgisayarın anahtarı anahtar-yanlis verir; parola yine geçer', async () => {
    const asil = fs.readFileSync(yS.sirDosyasi);
    try {
      fs.writeFileSync(yS.sirDosyasi, 'bozuk');
      resim = kokResmi(kok);
      expect(await sina(dosya2, { tur: 'bu-bilgisayar' })).toEqual({ tamam: false, hata: 'anahtar-yanlis' });
      expect(await sina(dosya2, { tur: 'parola', sir: P1 })).toMatchObject({ tamam: true });
      fs.rmSync(yS.sirDosyasi);
      resim = kokResmi(kok);
      expect(await sina(dosya2, { tur: 'bu-bilgisayar' })).toEqual({ tamam: false, hata: 'anahtar-yanlis' });
    } finally {
      fs.writeFileSync(yS.sirDosyasi, asil);
      resim = kokResmi(kok);
    }
  }, SURE);
});

describe('geri yükleme — boş yer (GY-11)', () => {
  it('1 bayt eksikken yer-yok, kök aynı, klasör yok; tam yetince ve okunamayınca denetimi geçer', async () => {
    const { girdiler } = await girdileriOku(dosya1, { tur: 'parola', sir: P1 });
    const boy = (secim: (ad: string) => boolean): number =>
      girdiler.filter((g) => secim(g.ad)).reduce((t, g) => t + g.veri.length, 0);
    const gereken = boy((ad) => ad.startsWith('dosya/')) + boy((ad) => ad === 'dokum') * 40 + GB;

    const yR = await yollarAl(y84Kok('yer'));
    fs.copyFileSync(yA.kilitDosyasi, yR.kilitDosyasi);
    fs.mkdirSync(yR.dosyalarDizini);
    const resim = kokResmi(yR.veriKoku);
    const parola = { tur: 'parola', sir: P1 } as const;
    const adimlar: string[] = [];
    const izle = async (ad: string): Promise<void> => {
      adimlar.push(ad);
      await kesen('once:hazirlik')(ad);
    };
    expect(await geriYukleCagir(yR, dosya1, parola, izle, { bosYer: async () => gereken - 1 })).toEqual({
      tamam: false,
      hata: 'yer-yok',
    });
    expect(adimlar).toEqual([]);
    expect(kokResmi(yR.veriKoku)).toEqual(resim);
    expect(fs.existsSync(path.join(yR.veriKoku, 'geri-yukleme'))).toBe(false);

    // Denetimi geçen koşu hazırlık adımına ulaşır (orada kesilir).
    const okunamaz = async (): Promise<number | null> => {
      throw new Error('okunamadı');
    };
    for (const bosYer of [async () => gereken, async () => null, okunamaz]) {
      adimlar.length = 0;
      expect(await geriYukleCagir(yR, dosya1, parola, izle, { bosYer })).toEqual({ tamam: false, hata: 'kurulamadi' });
      expect(adimlar).toEqual(['once:hazirlik']);
    }
    const son = gunlukOlaylari(yR.veriKoku).find((s) => s.o === 'geri-yukleme-olmadi');
    expect(son?.a).toMatchObject({ hata: 'yer-yok', asama: 'yer' });
  }, SURE);
});

// Yarıda öldürülmüş kurulumun artığı: yetim `initdb`nin tek kullanıcılı sunucusu `postmaster.pid`e eksi işaretli kendi
// numarasını yazar. pg_ctl bir süreci ancak PostgreSQL'in sinyal borusunu dinliyorsa canlı sayar (bekleyen bir node
// süreci yetmez); canlı süreç bu yüzden A kökünün sunucusudur. `bitir` onu durdurur.
async function yetimBirak(yollar: Yollar): Promise<{ bitir: () => Promise<void> }> {
  const sunucu = postgresDenetcisi({ yollar: yA, sirlar: sirlarA });
  await sunucu.baslat();
  const pid = fs.readFileSync(path.join(yA.pgKumesi, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0].trim();
  const pg = path.join(yollar.veriKoku, 'geri-yukleme', 'yeni', 'pg');
  fs.mkdirSync(pg, { recursive: true });
  fs.writeFileSync(path.join(pg, 'PG_VERSION'), '17\n');
  fs.writeFileSync(path.join(pg, 'postmaster.pid'), `-${pid}\n`);
  return { bitir: () => sunucu.durdur() };
}

describe('geri yükleme — eski veri kuralları, küçük klasörlerle (GY-13, GY-14)', () => {
  const sessiz = { bilgi: () => undefined, uyari: () => undefined, hata: () => undefined };
  const TARIH = '2026-12-10T15:00:00.000Z';
  const isaret = (ek: Record<string, unknown> = {}): string =>
    JSON.stringify({ s: 2, ogeler: OGELER, eskiyiSakla: false, yedekTarihi: TARIH, donus: false, ...ek });

  // Kökte `ogeler` (her biri `icerik` yazılı), istenirse geri-yukleme altında yeni / eski / hazir.json.
  async function agac(g: {
    kokte?: readonly string[];
    yeni?: readonly string[];
    eski?: readonly string[];
    hazir?: string;
  }): Promise<Yollar> {
    const yollar = await yollarAl(y84Kok('agac'));
    const yaz = (dizin: string, ogeler: readonly string[], icerik: string): void => {
      fs.mkdirSync(dizin, { recursive: true });
      for (const oge of ogeler) {
        const klasorMu = oge === 'pg' || oge === 'dosyalar';
        if (klasorMu) fs.mkdirSync(path.join(dizin, oge));
        fs.writeFileSync(klasorMu ? path.join(dizin, oge, 'icerik') : path.join(dizin, oge), icerik);
      }
    };
    const klasor = path.join(yollar.veriKoku, 'geri-yukleme');
    if (g.kokte) yaz(yollar.veriKoku, g.kokte, 'kök');
    if (g.yeni) yaz(path.join(klasor, 'yeni'), g.yeni, 'yeni');
    if (g.eski) yaz(path.join(klasor, 'eski'), g.eski, 'eski');
    if (g.hazir !== undefined) {
      fs.mkdirSync(klasor, { recursive: true });
      fs.writeFileSync(path.join(klasor, 'hazir.json'), g.hazir);
    }
    return yollar;
  }

  function kokHali(yollar: Yollar): Record<string, string | null> {
    return Object.fromEntries(
      OGELER.map((oge) => {
        const yol = path.join(yollar.veriKoku, oge);
        if (!fs.existsSync(yol)) return [oge, null];
        return [oge, fs.readFileSync(fs.statSync(yol).isDirectory() ? path.join(yol, 'icerik') : yol, 'utf8')];
      }),
    );
  }
  const hepsi = (icerik: string): Record<string, string> => Object.fromEntries(OGELER.map((o) => [o, icerik]));
  const kenar = (yollar: Yollar): string[] =>
    fs.existsSync(yollar.kenaraAlinanDizini) ? fs.readdirSync(yollar.kenaraAlinanDizini).sort() : [];
  const klasorVarMi = (yollar: Yollar): boolean => fs.existsSync(path.join(yollar.veriKoku, 'geri-yukleme'));

  it('GY-13 — oncekiVeriVarMi: eski\\pg varken ve dönüş işareti yokken true', async () => {
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER }))).toBe(false);
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER, eski: ['kilit.json'], hazir: isaret() }))).toBe(false);
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER, eski: OGELER, hazir: isaret() }))).toBe(true);
    // İkinci geri yükleme işareti silmiş, sonra yarıda kalmış: asıl eski veri hâlâ durur.
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER, eski: OGELER }))).toBe(true);
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER, eski: OGELER, hazir: '{bozuk' }))).toBe(true);
    expect(await oncekiVeriVarMi(await agac({ kokte: OGELER, eski: OGELER, hazir: isaret({ donus: true }) }))).toBe(false);
  });

  it('GY-18 — geriYuklenenTarih yalnız okunan, dönüş olmayan işaretten okunur', async () => {
    expect(await geriYuklenenTarih(await agac({ hazir: isaret() }))).toBe(TARIH);
    for (const hazir of [isaret({ donus: true }), '{bozuk', isaret({ yedekTarihi: 'dün' }), '{"s":1,"ogeler":["pg"]}']) {
      expect(await geriYuklenenTarih(await agac({ hazir }))).toBeNull();
    }
    expect(await geriYuklenenTarih(await agac({ kokte: OGELER }))).toBeNull();
  });

  it('GY-13 — önceki veri yokken oncekiVeriyeDon false döner ve hiçbir şeyi değiştirmez', async () => {
    const yollar = await agac({ kokte: OGELER });
    const resim = kokResmi(yollar.veriKoku);
    expect(await oncekiVeriyeDon({ yollar, gunluk: sessiz })).toBe(false);
    expect(kokResmi(yollar.veriKoku)).toEqual(resim);
  });

  it('GY-13 — takası yarıda kalmış geri yüklemeden dönüş: kök bütünüyle eski, klasör ve kenara alınan yok', async () => {
    // pg ve dosyalar yer değiştirmiş, sirlar.bin ve kilit.json değiştirmemiş.
    const yollar = await agac({ kokte: OGELER, yeni: ['sirlar.bin', 'kilit.json'], eski: ['pg', 'dosyalar'], hazir: isaret() });
    for (const oge of ['sirlar.bin', 'kilit.json']) fs.writeFileSync(path.join(yollar.veriKoku, oge), 'eski');
    expect(await oncekiVeriyeDon({ yollar, gunluk: sessiz })).toBe(true);
    expect(kokHali(yollar)).toEqual(hepsi('eski'));
    expect(klasorVarMi(yollar)).toBe(false);
    expect(kenar(yollar)).toEqual([]);
  });

  it('GY-13 — geri yüklemeden önce kökte olmayan öğe dönüşten sonra da yoktur', async () => {
    for (const eksik of [['kilit.json'], ['sirlar.bin', 'kilit.json'], ['dosyalar']]) {
      const onceki = OGELER.filter((o) => !eksik.includes(o));
      const yollar = await agac({ kokte: onceki, yeni: OGELER, hazir: isaret() });
      await yarimKalaniTamamla({ yollar, gunluk: sessiz });
      expect(kokHali(yollar)).toEqual(hepsi('yeni'));
      expect(await oncekiVeriyeDon({ yollar, gunluk: sessiz })).toBe(true);
      expect(kokHali(yollar)).toEqual(Object.fromEntries(OGELER.map((o) => [o, eksik.includes(o) ? null : 'kök'])));
      expect(klasorVarMi(yollar)).toBe(false);
    }
  });

  it('GY-14 — eskiVeriyiSil yalnız okunan ve eskiyiSakla false diyen işarette siler; öbürlerinde kenara alır', async () => {
    const silinen = await agac({ kokte: OGELER, eski: OGELER, hazir: isaret() });
    await eskiVeriyiSil({ yollar: silinen, gunluk: sessiz });
    expect(klasorVarMi(silinen)).toBe(false);
    expect(kenar(silinen)).toEqual([]);

    for (const hazir of [isaret({ eskiyiSakla: true }), '{bozuk', '{"s":1,"ogeler":["pg"]}', undefined]) {
      const yollar = await agac({ kokte: OGELER, eski: OGELER, hazir });
      const once = icerikResmi(path.join(yollar.veriKoku, 'geri-yukleme', 'eski'));
      await eskiVeriyiSil({ yollar, gunluk: sessiz, simdi: () => new Date(2026, 11, 17, 9, 5, 7) });
      expect(klasorVarMi(yollar)).toBe(false);
      expect(kenar(yollar)).toEqual(['2026-12-17-090507']);
      expect(icerikResmi(path.join(yollar.kenaraAlinanDizini, '2026-12-17-090507'))).toEqual(once);
      expect(kokHali(yollar)).toEqual(hepsi('kök'));
    }
  });

  it('GY-14 — aynı anda kenara alınmış klasör varken ikincisi onu ezmez', async () => {
    const yollar = await agac({ eski: OGELER, hazir: isaret({ eskiyiSakla: true }) });
    const var1 = path.join(yollar.kenaraAlinanDizini, '2026-12-17-090507');
    fs.mkdirSync(var1, { recursive: true });
    fs.writeFileSync(path.join(var1, 'ilk'), 'ilk');
    await eskiVeriyiSil({ yollar, gunluk: sessiz, simdi: () => new Date(2026, 11, 17, 9, 5, 7) });
    expect(kenar(yollar)).toHaveLength(2);
    expect(fs.readFileSync(path.join(var1, 'ilk'), 'utf8')).toBe('ilk');
  });

  it('GY-14 — kenara alınan 29 günlük klasör kalır, 31 günlük silinir; adı kalıba uymayana dokunulmaz', async () => {
    const yollar = await agac({ kokte: OGELER }); // geri-yukleme klasörü olmayan olağan açılış
    for (const ad of ['2026-11-18-120000', '2026-11-16-120000', '2026-13-01-120000', '2020-01-01', 'notlar']) {
      fs.mkdirSync(path.join(yollar.kenaraAlinanDizini, ad), { recursive: true });
      fs.writeFileSync(path.join(yollar.kenaraAlinanDizini, ad, 'icerik'), 'x');
    }
    fs.writeFileSync(path.join(yollar.kenaraAlinanDizini, '2020-01-01-000000'), 'klasör değil');
    await eskiVeriyiSil({ yollar, gunluk: sessiz, simdi: () => new Date(2026, 11, 17, 12, 0, 0) });
    expect(kenar(yollar)).toEqual(['2020-01-01', '2020-01-01-000000', '2026-11-18-120000', '2026-13-01-120000', 'notlar']);
    expect(kokHali(yollar)).toEqual(hepsi('kök'));
  });

  const olayYazan = () => {
    const olaylar: string[] = [];
    const yaz = (olay: string): void => void olaylar.push(olay);
    return { olaylar, gunluk: { bilgi: yaz, uyari: yaz, hata: yaz } };
  };

  it('GY-12 — işaretsiz artık durdurulamazken açılış düşmez: uyarı yazılır, artık kalır; süreç bitince sonraki açılış siler', async () => {
    const yollar = await agac({ kokte: OGELER });
    const yetim = await yetimBirak(yollar);
    try {
      const ilk = olayYazan();
      expect(await yarimKalaniTamamla({ yollar, gunluk: ilk.gunluk, beklemeMs: 1000 })).toBe(false);
      expect(ilk.olaylar).toEqual(['geri-yukleme-artigi-silinemedi']);
      expect(klasorVarMi(yollar)).toBe(true);
      expect(kokHali(yollar)).toEqual(hepsi('kök'));
    } finally {
      await yetim.bitir();
    }
    const ikinci = olayYazan();
    expect(await yarimKalaniTamamla({ yollar, gunluk: ikinci.gunluk, beklemeMs: 1000 })).toBe(true);
    expect(ikinci.olaylar).toEqual(['geri-yukleme-artigi-silindi']);
    expect(klasorVarMi(yollar)).toBe(false);
    expect(kokHali(yollar)).toEqual(hepsi('kök'));
  }, SURE);

  it('GY-12 — işaretsiz artığın klasörünü başka süreç tutarken açılış düşmez; bırakınca sonraki açılış siler', async () => {
    const yollar = await agac({ kokte: OGELER, yeni: ['dosyalar'] });
    const tutan = spawn(process.execPath, ['-e', "console.log('hazir'); setInterval(() => {}, 1000)"], {
      cwd: path.join(yollar.veriKoku, 'geri-yukleme', 'yeni', 'dosyalar'),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const bitti = new Promise<void>((coz) => tutan.once('exit', () => coz()));
    try {
      await new Promise<void>((coz) => tutan.stdout.once('data', () => coz()));
      const ilk = olayYazan();
      expect(await yarimKalaniTamamla({ yollar, gunluk: ilk.gunluk, beklemeMs: 1000 })).toBe(false);
      expect(ilk.olaylar).toEqual(['geri-yukleme-artigi-silinemedi']);
      expect(kokHali(yollar)).toEqual(hepsi('kök'));
    } finally {
      tutan.kill();
      await bitti;
    }
    expect(await yarimKalaniTamamla({ yollar, gunluk: sessiz })).toBe(true);
    expect(klasorVarMi(yollar)).toBe(false);
    expect(kokHali(yollar)).toEqual(hepsi('kök'));
  }, SURE);

  it('GY-12 — işaret varken durdurulamayan yan kök: süre dolunca hata, hiçbir öğe taşınmaz; süreç beklerken biterse tamamlanır', async () => {
    const yollar = await agac({ kokte: OGELER, yeni: OGELER, hazir: isaret() });
    const yetim = await yetimBirak(yollar);
    let bitis: Promise<void> | undefined;
    try {
      await expect(yarimKalaniTamamla({ yollar, gunluk: sessiz, beklemeMs: 1000 })).rejects.toThrow();
      expect(kokHali(yollar)).toEqual(hepsi('kök'));
      setTimeout(() => (bitis = yetim.bitir()), 2000);
      expect(await yarimKalaniTamamla({ yollar, gunluk: sessiz })).toBe(true);
      expect(kokHali(yollar)).toEqual(hepsi('yeni'));
    } finally {
      await (bitis ?? yetim.bitir());
    }
  }, SURE);

  it('GY-13 — işaretsiz artık durdurulamazken önceki veriye dönüş başlamaz: kök ve eski aynı, dönüş işareti yok', async () => {
    const yollar = await agac({ kokte: OGELER, eski: OGELER });
    const eski = path.join(yollar.veriKoku, 'geri-yukleme', 'eski');
    const once = icerikResmi(eski);
    const yetim = await yetimBirak(yollar);
    try {
      await expect(oncekiVeriyeDon({ yollar, gunluk: sessiz })).rejects.toThrow();
    } finally {
      await yetim.bitir();
    }
    expect(kokHali(yollar)).toEqual(hepsi('kök'));
    expect(icerikResmi(eski)).toEqual(once);
    expect(fs.existsSync(path.join(yollar.veriKoku, 'geri-yukleme', 'hazir.json'))).toBe(false);
  }, SURE);
});

describe('geri yükleme — önceki veriye dönüş ve kenara alma, gerçek kök (GY-12 … GY-14)', () => {
  // Kök C: kendi sırları, parolası (P2), işareti ('C') ve dosyası olan kök. C0 dokunulmamış, CR geri yüklemesi bitmiş
  // (yeni veriyle henüz açılmamış) kopyasıdır.
  let kokC = '';
  let kokC0 = '';
  let kokCR = '';
  let yC: Yollar;
  let sirlarC: VeritabaniSirlari;
  let dosyalarC: string[] = [];

  function tazele(kaynak: string): void {
    y84GunlukleriEski.push(gunlukMetni(kokC));
    fs.rmSync(kokC, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    fs.cpSync(kaynak, kokC, { recursive: true });
  }

  beforeAll(async () => {
    kokC = y84Kok('c');
    yC = await yollarAl(kokC);
    const c = await baslat(yC);
    try {
      expect(await c.ilkKurulum({
        organization: { name: OKUL_ADI, city: SEHIR },
        academicYear: '2026-2027',
        classes: [{ name: 'Minikler', ageGroup: '3 yaş', capacity: 15 }],
      })).toEqual({ tamam: true });
      expect((await c.kilit.parolaHazirla(P2)).tamam).toBe(true);
      expect(await c.kilit.parolaOnayla()).toBe(true);
      await isaretYaz(yC, 'C');
      await dosyaYukle(yC, c, crypto.randomBytes(3000));
    } finally {
      await c.durdur();
    }
    sirlarC = await sirlariOku(yC);
    dosyalarC = dosyaKumesi(yC);
    expect(dosyalarC).toHaveLength(1);
    kokC0 = kokAc('c0');
    fs.cpSync(kokC, kokC0, { recursive: true });
    expect(await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    kokCR = kokAc('cr');
    fs.cpSync(kokC, kokCR, { recursive: true });
  }, SURE);

  const restoredSayisi = (): Promise<string> =>
    sorgula(yC, "select count(*) from public.audit_log where action = 'backup.restored'");

  // Olağan açılış; kök bütünüyle önceki (C) ya da bütünüyle geri yüklenen (A1) veri olmalı.
  async function acilinca(beklenen: 'onceki' | 'yeni'): Promise<void> {
    const a = await baslat(yC);
    try {
      const yeni = beklenen === 'yeni';
      expect(await sirlariOku(yC)).toEqual(yeni ? sirlarA : sirlarC);
      expect(await a.kilit.ac(yeni ? P1 : P2)).toEqual({ tamam: true });
      expect(await isaretOku(yC)).toBe(yeni ? 'A1' : 'C');
      if (!yeni) expect(await restoredSayisi()).toBe('0');
    } finally {
      await a.durdur();
    }
    expect(dosyaKumesi(yC)).toEqual(beklenen === 'yeni' ? dosyalarA1 : dosyalarC);
    expect(fs.existsSync(path.join(kokC, 'geri-yukleme'))).toBe(false);
  }
  const kenar = (): string[] => (fs.existsSync(yC.kenaraAlinanDizini) ? fs.readdirSync(yC.kenaraAlinanDizini) : []);
  // Kenara alınan klasörün dört öğesi C0'ınkilerle bayt bayt aynı.
  function kenarAsilEskiMi(): void {
    const adlar = kenar();
    expect(adlar).toHaveLength(1);
    expect(adlar[0]).toMatch(/^\d{4}-\d{2}-\d{2}-\d{6}$/);
    for (const oge of OGELER) {
      const ayni =
        JSON.stringify(icerikResmi(path.join(yC.kenaraAlinanDizini, adlar[0], oge))) ===
        JSON.stringify(icerikResmi(path.join(kokC0, oge)));
      expect(ayni, oge).toBe(true);
    }
  }

  it('GY-12 — takas yarıdayken okunamaz olan işaretle açılış tamamlanır: kök yeni veri, eski kenara alınır', async () => {
    tazele(kokC0);
    expect(await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 }, kesen('takas:dosyalar:yeni'))).toEqual({ tamam: true });
    fs.writeFileSync(path.join(kokC, 'geri-yukleme', 'hazir.json'), '{bozuk');
    await acilinca('yeni');
    kenarAsilEskiMi();
    expect(gunlukOlaylari(kokC).map((s) => s.o)).toContain('geri-yukleme-isareti-okunamadi');
  }, SURE);

  it('GY-12 — s: 1 biçimli işaretle açılış tamamlanır: kök yeni veri, eski kenara alınır', async () => {
    tazele(kokC0);
    expect(await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 }, kesen('takas:pg:eski'))).toEqual({ tamam: true });
    fs.writeFileSync(path.join(kokC, 'geri-yukleme', 'hazir.json'), JSON.stringify({ s: 1, ogeler: OGELER }));
    await acilinca('yeni');
    kenarAsilEskiMi();
  }, SURE);

  it('GY-12 — kurulumu yarıda öldürülmüş geri yüklemenin yetim süreci açılış beklerken biter: veri önceki, artık silinmiş', async () => {
    tazele(kokC0);
    const yetim = await yetimBirak(yC);
    let bitis: Promise<void> | undefined;
    setTimeout(() => (bitis = yetim.bitir()), 3000);
    try {
      await acilinca('onceki');
    } finally {
      await (bitis ?? yetim.bitir());
    }
    const olaylar = gunlukOlaylari(kokC).map((s) => s.o);
    expect(olaylar).toContain('geri-yukleme-artigi-silindi');
    expect(olaylar).not.toContain('geri-yukleme-artigi-silinemedi');
  }, SURE);

  it('GY-12 — yetim süreç hiç bitmez: açılış önceki veriyle tamamlanır, uyarı günlükte; sonraki açılıştan sonra artık yok', async () => {
    tazele(kokC0);
    const yetim = await yetimBirak(yC);
    try {
      const a = await baslat(yC);
      try {
        expect(await a.kilit.ac(P2)).toEqual({ tamam: true });
        expect(await isaretOku(yC)).toBe('C');
      } finally {
        await a.durdur();
      }
      const uyari = gunlukOlaylari(kokC).filter((s) => s.o === 'geri-yukleme-artigi-silinemedi');
      expect(uyari).toHaveLength(1);
      expect(uyari[0].a).toEqual({ kod: 'bilinmeyen' });
    } finally {
      await yetim.bitir();
    }
    await acilinca('onceki');
  }, SURE);

  it('GY-12 — işaretsiz artık durdurulamazken yeni geri yükleme başlamaz: kurulamadi, kök ve asıl eski aynı', async () => {
    tazele(kokCR);
    fs.rmSync(path.join(kokC, 'geri-yukleme', 'hazir.json'));
    const eski = path.join(kokC, 'geri-yukleme', 'eski');
    const resim = (): string[][] => [icerikResmi(eski), ...OGELER.map((o) => icerikResmi(path.join(kokC, o)))];
    const once = resim();
    const adimlar: string[] = [];
    const yetim = await yetimBirak(yC);
    try {
      const izle = async (ad: string): Promise<void> => void adimlar.push(ad);
      expect(await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 }, izle)).toEqual({ tamam: false, hata: 'kurulamadi' });
    } finally {
      await yetim.bitir();
    }
    expect(adimlar).toEqual(['once:hazirlik']);
    expect(JSON.stringify(resim()) === JSON.stringify(once)).toBe(true);
  }, SURE);

  // G8'in beş adımı; her adımdan sonra ve takasın içinde kesilir. Adım adları oncekiVeriyeDon'un kancalarıdır.
  const KESME = [
    'sonra:isaret',
    'sonra:adlandir',
    'takas:pg:yeni',
    'takas:sirlar.bin:bitti',
    'sonra:takas',
    'sonra:eski',
    'sonra:isaret-sil',
  ];
  it.each(KESME)('GY-13 — önceki veriye dönüş %s adımında kesilince açılış bütünüyle önceki veriyle açılır', async (ad) => {
    tazele(kokCR);
    expect(await oncekiVeriVarMi(yC)).toBe(true);
    const gunluk = gunlukAc({ dizin: yC.gunlukDizini });
    await expect(oncekiVeriyeDon({ yollar: yC, gunluk, adimda: kesen(ad) })).rejects.toThrow('kesildi');
    expect(await oncekiVeriVarMi(yC)).toBe(false);
    await acilinca('onceki');
    expect(kenar()).toEqual([]);
  }, SURE);

  it('GY-13 — yarıda kesilmiş dönüşün ardından ikinci geri yükleme önceki veriyi ezmez; yeniden dönülür', async () => {
    tazele(kokCR);
    const gunluk = gunlukAc({ dizin: yC.gunlukDizini });
    await expect(oncekiVeriyeDon({ yollar: yC, gunluk, adimda: kesen('takas:pg:yeni') })).rejects.toThrow('kesildi');
    expect(await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 })).toEqual({ tamam: true });
    expect(await sirlariOku(yC)).toEqual(sirlarA);
    for (const oge of ['sirlar.bin', 'kilit.json']) {
      expect(fs.readFileSync(path.join(kokC, 'geri-yukleme', 'eski', oge)).equals(fs.readFileSync(path.join(kokC0, oge)))).toBe(true);
    }
    expect(await oncekiVeriyeDon({ yollar: yC, gunluk })).toBe(true);
    await acilinca('onceki');
  }, SURE);

  it('GY-14 — eskiyiSakla true: başarılı açılıştan sonra asıl eski klasör kenara alınmış, bayt bayt aynı', async () => {
    tazele(kokC0);
    expect(
      await geriYukleCagir(yC, dosya1, { tur: 'parola', sir: P1 }, undefined, { eskiyiSakla: true }),
    ).toEqual({ tamam: true });
    await acilinca('yeni');
    kenarAsilEskiMi();
  }, SURE);

  it('GY-14 — eskiyiSakla true olan geri yüklemeden sonra false ile yinelenen geri yükleme eski veriyi yine saklar', async () => {
    tazele(kokC0);
    const parola = { tur: 'parola', sir: P1 } as const;
    expect(await geriYukleCagir(yC, dosya1, parola, undefined, { eskiyiSakla: true })).toEqual({ tamam: true });
    expect(await geriYukleCagir(yC, dosya1, parola)).toEqual({ tamam: true });
    await acilinca('yeni');
    kenarAsilEskiMi();
  }, SURE);

  it('GY-15 — işaret yazılmadan hemen önce yedek.json güncellenir; kesilen kurulum dosyaya dokunmaz', async () => {
    tazele(kokC0);
    const gunluk = gunlukAc({ dizin: yC.gunlukDizini });
    const { kurulum } = await yedekBasligiOku(dosya1);
    const once = fs.existsSync(yC.yedekAyari) ? fs.readFileSync(yC.yedekAyari, 'utf8') : null;
    const parola = { tur: 'parola', sir: P1 } as const;
    expect((await geriYukleCagir(yC, dosya1, parola, kesen('once:hazir'))).tamam).toBe(false);
    expect(fs.existsSync(yC.yedekAyari) ? fs.readFileSync(yC.yedekAyari, 'utf8') : null).toBe(once);
    expect(await geriYukleCagir(yC, dosya1, parola, kesen('sonra:hazir'))).toEqual({ tamam: true });
    const ayar = ayarOku(yC.yedekAyari, gunluk);
    expect(ayar.kurulumlar).toContain(kurulum);
    expect(ayar.hedef).toBeNull();
  }, SURE);
});

describe('geri yükleme — günlük (Y8-4)', () => {
  it('GY-10 … GY-14 — yeni satırlarda yol, parola, anahtar, sır ve dosya adı yok', () => {
    const yasak = [P1, P2, P3, K1, K2, ...Object.values(sirlarA), OKUL_ADI, SEHIR, os.tmpdir(), path.basename(dosya1)];
    yasak.push(os.tmpdir().replaceAll('\\', '\\\\'), path.basename(dosya2));
    const satirlar = [...Y84_KOKLERI.map((k) => gunlukMetni(k)), ...y84GunlukleriEski].flatMap((m) =>
      m.split('\n').filter((s) => s !== ''),
    );
    expect(satirlar.length).toBeGreaterThan(0);
    for (const s of satirlar) for (const m of yasak) expect(s.includes(m)).toBe(false);
  });
});
