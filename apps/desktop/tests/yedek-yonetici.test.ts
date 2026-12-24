// Yedek yöneticisi (Y8-3 kartı A2, G1 – G4, G7, G8, G12 – G14, G18; kabul YG-2 … YG-6, YG-10, YG-11'in yönetici
// tarafı). Gerçek ikililer, geçici ASCII kök, sahte güvenli depo, tohum supabase/seed.sql. Arka uç bir kez açılır, parola
// belirlenir; her test kendi yedek klasörü ve `yedek.json`uyla ayrı bir yönetici kurar (aynı kümeye, aynı dosya
// deposuna gider). Saat girdisi (`simdi`) günü ilerletir. Yer yok ve doğrulama hatası çekirdeğin sonucu taklit edilerek
// üretilir (kanca yalnız bir çağrı için açılır). Parola, sır, yol ve öğrenci adı test çıktısına yazılmaz.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { arkaUcuBaslat, type ArkaUc } from '../src/cekirdek/arka-uc.ts';
import type { DiskOkuma } from '../src/cekirdek/disk-sifreleme/oku.ts';
import { dosyaDeposu } from '../src/cekirdek/dosyalar/depo.ts';
import { gunlukAc, type Gunluk } from '../src/cekirdek/gunluk.ts';
import type { KilitYoneticisi } from '../src/cekirdek/kilit/yonetici.ts';
import { sirlariYukleVeyaUret } from '../src/cekirdek/sirlar.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import { yedekAl, yedekDosyaAdi, type YedekHatasi } from '../src/cekirdek/yedek/al.ts';
import { yedekYoneticisi, type YedekYoneticisiIc } from '../src/cekirdek/yedek/yonetici.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';

// Çekirdeğin sonucunu bir çağrı için taklit eder (YG-6); kapalıyken asıl işlev koşar.
const alKancasi = vi.hoisted(() => ({ sonraki: null as null | YedekHatasi }));
vi.mock('../src/cekirdek/yedek/al.ts', async (asliniAl) => {
  const asil = await asliniAl<typeof import('../src/cekirdek/yedek/al.ts')>();
  return {
    ...asil,
    yedekAl: async (g: Parameters<typeof asil.yedekAl>[0]) => {
      const hata = alKancasi.sonraki;
      alKancasi.sonraki = null;
      return hata === null ? asil.yedekAl(g) : { tamam: false as const, hata };
    },
  };
});

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const DEPO_KOKU = path.resolve(MASAUSTU_KOKU, '..', '..');
const TOHUM = path.join(DEPO_KOKU, 'supabase', 'seed.sql');
const SURE = 600_000;
const PROGRAM = '0.0.0-deneme';
const GUN_MS = 86_400_000;
const AD_KALIBI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]+\.ilkyedek$/;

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
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), `ilkadim-yedek-yon-${onek}-`));
  kokler.push(kok);
  return kok;
}

function kokSil(kok: string): void {
  fs.rmSync(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

const efDizini = kokAc('ef');
fs.mkdirSync(path.join(efDizini, 'deneme'));
fs.writeFileSync(path.join(efDizini, 'deneme', 'index.js'), "Deno.serve(() => new Response('ok'));\n");

const depo = sahteDepo();
const PAROLA = crypto.randomBytes(12).toString('base64url');
const PAROLA_IKI = crypto.randomBytes(12).toString('base64url');
const diskOkuyucu = {
  kaynak: 'test-kipi' as const,
  oku: async (): Promise<DiskOkuma> => ({ ham: 1, sureMs: 0, hata: null }),
};

let kok = '';
let yollar: Yollar;
let a: ArkaUc;
let sirlar: VeritabaniSirlari;
let pg: PostgresDenetcisi;
let gunluk: Gunluk;
let sahip = '';
const yoneticiler: YedekYoneticisiIc[] = [];

function baslat(): Promise<ArkaUc> {
  return arkaUcuBaslat({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    efDizini,
    izinliKoken: 'app://ilkadim',
    yoneticiAdi: 'Yönetici',
    tohumDosyasi: TOHUM,
    diskOkuyucu,
    surum: PROGRAM,
  });
}

function gunlukOlaylari(): Array<{ o: string; a?: Record<string, unknown> }> {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  if (!fs.existsSync(dosya)) return [];
  return fs
    .readFileSync(dosya, 'utf8')
    .split('\n')
    .filter((s) => s !== '')
    .map((s) => JSON.parse(s) as { o: string; a?: Record<string, unknown> });
}

const olaySayisi = (ad: string): number => gunlukOlaylari().filter((s) => s.o === ad).length;

async function bekleKadar(kosul: () => boolean | Promise<boolean>, ms = 60_000, aralik = 100): Promise<void> {
  const son = Date.now() + ms;
  while (!(await kosul())) {
    if (Date.now() > son) throw new Error('koşul zamanında sağlanmadı');
    await new Promise((c) => setTimeout(c, aralik));
  }
}

async function sql(metin: string): Promise<string> {
  const sonuc = await pg.psql(metin);
  expect(sonuc.cikisKodu).toBe(0);
  return sonuc.stdout.trim();
}

// Tek satırlık yazma: veritabanının işlem numarası bir artar.
const yaz = (): Promise<string> => sql('update public.organizations set name = name;');
const kayitSayisi = async (): Promise<number> =>
  Number(await sql("select count(*) from public.audit_log where action like 'backup.%';"));

function yerAc(ad: string): { dizin: string; ayar: string } {
  const k = kokAc(ad);
  return { dizin: path.join(k, 'yedekler'), ayar: path.join(k, 'yedek.json') };
}

function yoneticiAc(
  yer: { dizin: string; ayar: string },
  ek: { simdi?: () => Date; kilit?: Pick<KilitYoneticisi, 'durum' | 'yedekVerisi'> } = {},
): YedekYoneticisiIc {
  const y = yedekYoneticisi({
    yollar: { ...yollar, yedeklerDizini: yer.dizin, yedekAyari: yer.ayar },
    program: PROGRAM,
    postgres: pg,
    dosyalar: dosyaDeposu({ dosyalarDizini: yollar.dosyalarDizini }),
    kilit: ek.kilit ?? a.kilit,
    sirlar,
    gunluk,
    aktor: () => sahip,
    simdi: ek.simdi,
  });
  yoneticiler.push(y);
  return y;
}

function yedekler(dizin: string): string[] {
  try {
    return fs.readdirSync(dizin).filter((ad) => AD_KALIBI.test(ad)).sort();
  } catch {
    return [];
  }
}

beforeAll(async () => {
  kok = kokAc('kok');
  yollar = await yollarAl(kok);
  a = await baslat();
  // Gece işlerinin ilk turu (cron kaydı yazar) bitmeden ölçüm başlamaz.
  await bekleKadar(() => olaySayisi('zamanlayici') === SESSIZ_ISLER.length);
  const hazirlama = await a.kilit.parolaHazirla(PAROLA);
  expect(hazirlama.tamam).toBe(true);
  expect(await a.kilit.parolaOnayla()).toBe(true);
  ({ sirlar } = await sirlariYukleVeyaUret({
    dosya: yollar.sirDosyasi,
    depo,
    kurulumTamamMi: true,
    anahtarKaliciMi: () => true,
  }));
  pg = postgresDenetcisi({ yollar, sirlar });
  // Ürünün değişiklik izi veritabanının işlem numarasıdır; PostgreSQL'in bakım işi (autovacuum) de numara harcar. Bu dosya
  // "yazma yokken yedek gerekmez" kuralını ölçer, bu yüzden kendi kümesinde bakım işini kapatır; bakım işinin üründeki
  // etkisi (veri değişmeden de yedek gerekebilir) K-Y9-15 kaydındadır.
  await sql('alter system set autovacuum = off;');
  await sql('select pg_reload_conf();');
  await bekleKadar(async () => (await sql('show autovacuum;')) === 'off');
  gunluk = gunlukAc({ dizin: yollar.gunlukDizini });
  sahip = await sql("select user_id::text from public.organization_members where role = 'owner' limit 1;");
  expect(sahip).toMatch(/^[0-9a-f-]{36}$/);
}, SURE);

afterAll(async () => {
  for (const y of yoneticiler) await y.durdur();
  await a?.durdur();
  for (const k of kokler) kokSil(k);
}, SURE);

describe('yedek yöneticisi — ne zaman (G1 – G4)', () => {
  it('YG-4 — açılışta ilk yedek turu yetim temizliğinden sonra, gece işlerinin ilk kaydından önce koşar', () => {
    const sira = gunlukOlaylari()
      .map((s) => s.o)
      .filter((o) => ['arka-uc-hazir', 'dosya-temizlik', 'yedek-turu', 'zamanlayici'].includes(o));
    expect(sira).toEqual([
      'arka-uc-hazir',
      'dosya-temizlik',
      'yedek-turu',
      ...SESSIZ_ISLER.map(() => 'zamanlayici'),
    ]);
    // Parola henüz yokken tur hiçbir şey yapmadı.
    expect(gunlukOlaylari().find((s) => s.o === 'yedek-turu')?.a).toEqual({ ilk: true, durum: 'atlandi' });
  });

  it('YG-3 — okuma ve yedek sonrası false; tek satır yazılınca true; parola ya da kurtarma anahtarı değişince true', async () => {
    const y = yoneticiAc(yerAc('yg3'));
    expect(await y.kapanistaGerekliMi()).toBe(true); // hiç yedek yok
    expect(await y.al('elle')).toEqual({ tamam: true, kopya: 'klasor-secilmedi' });
    await sql('select count(*) from public.children;');
    expect(await y.kapanistaGerekliMi()).toBe(false);

    await yaz();
    expect(await y.kapanistaGerekliMi()).toBe(true);
    expect((await y.al('elle')).tamam).toBe(true);
    expect(await y.kapanistaGerekliMi()).toBe(false);

    expect(await a.kilit.parolaDegistir(PAROLA, PAROLA_IKI)).toEqual({ tamam: true });
    expect(await y.kapanistaGerekliMi()).toBe(true);
    expect((await y.al('elle')).tamam).toBe(true);
    expect(await y.kapanistaGerekliMi()).toBe(false);

    const hazirlik = await a.kilit.kurtarmaYenilemeHazirla(PAROLA_IKI);
    expect(hazirlik.tamam).toBe(true);
    expect(await a.kilit.kurtarmaYenilemeOnayla()).toBe(true);
    expect(await y.kapanistaGerekliMi()).toBe(true);
    expect((await y.al('elle')).tamam).toBe(true);
    expect(await y.kapanistaGerekliMi()).toBe(false);
    expect(await a.kilit.parolaDegistir(PAROLA_IKI, PAROLA)).toEqual({ tamam: true });
    await y.durdur();
  }, SURE);

  it('YG-3 — yedek sürerken yazılan satırdan sonra true', async () => {
    // Büyük bir dosya yedeği birkaç saniye sürdürür (kayıtsız dosya; yalnız depoda).
    const kimlik = crypto.randomUUID();
    const dizin = path.join(yollar.dosyalarDizini, 'documents', kimlik.slice(0, 2));
    fs.mkdirSync(dizin, { recursive: true });
    const buyuk = path.join(dizin, kimlik);
    fs.writeFileSync(buyuk, crypto.randomBytes(96 * 1024 * 1024));
    try {
      const y = yoneticiAc(yerAc('yg3-sure'));
      expect((await y.al('elle')).tamam).toBe(true);
      expect(await y.kapanistaGerekliMi()).toBe(false);
      const is = y.al('elle');
      // Ürün `suren`i değişiklik izini (`izOku`) okumadan önce doldurur; yazma, döküm bitip dosya adımı başlayınca
      // yapılır ki satır yedeğin dışında kalsın.
      await bekleKadar(() => y.durum().suren === 'dosyalar', 60_000, 5);
      await yaz();
      expect((await is).tamam).toBe(true);
      expect(await y.kapanistaGerekliMi()).toBe(true);
      await y.durdur();
    } finally {
      fs.rmSync(buyuk, { force: true });
    }
  }, SURE);

  it('YG-4 — ilk tur değişiklikte yedek alır, yoksa almaz; sonraki tur aynı gün almaz, ertesi gün alır; kilitliyken alır', async () => {
    const yer = yerAc('yg4');
    let an = new Date();
    const simdi = (): Date => an;
    const ilk = yoneticiAc(yer, { simdi });
    await ilk.baslat();
    expect(yedekler(yer.dizin)).toHaveLength(1);
    await ilk.durdur();

    const y = yoneticiAc(yer, { simdi });
    await y.baslat(); // değişiklik yok
    expect(yedekler(yer.dizin)).toHaveLength(1);
    await y.tur(); // değişiklik yok
    expect(yedekler(yer.dizin)).toHaveLength(1);
    await yaz();
    await y.tur(); // değişiklik var, bugün yedek var
    expect(yedekler(yer.dizin)).toHaveLength(1);
    an = new Date(an.getTime() + GUN_MS);
    await y.tur(); // ertesi gün
    expect(yedekler(yer.dizin)).toHaveLength(2);
    expect(yedekler(yer.dizin)[1]).toBe(yedekDosyaAdi(an, 'gunluk'));

    await yaz();
    an = new Date(an.getTime() + GUN_MS);
    expect(a.kilitle()).toBe(true);
    try {
      await y.tur();
      expect(yedekler(yer.dizin)).toHaveLength(3);
    } finally {
      expect(await a.kilit.ac(PAROLA)).toEqual({ tamam: true });
    }
    await y.durdur();
  }, SURE);

  it('YG-4 — parola yokken ve kilit bozukken tur, yedek ve kapanış hiçbir şey yazmaz', async () => {
    for (const durum of ['parola-yok', 'bozuk'] as const) {
      const yer = yerAc(`yg4-${durum}`);
      const once = await kayitSayisi();
      const y = yoneticiAc(yer, { kilit: { durum: () => durum, yedekVerisi: async () => null } });
      await y.baslat();
      await yaz();
      await y.tur();
      expect(await y.kapanistaGerekliMi()).toBe(false);
      expect(await y.al('elle')).toEqual({ tamam: false, hata: 'bilinmeyen' });
      expect(y.durum().uyari).toBeNull();
      expect(fs.existsSync(yer.dizin)).toBe(false);
      expect(fs.existsSync(yer.ayar)).toBe(false);
      expect(await kayitSayisi()).toBe(once);
      await y.durdur();
    }
  }, SURE);

  it('YG-3 — durdur → aç sonrası kapanışta yedek gerekmez', async () => {
    expect((await a.yedek.al('elle')).tamam).toBe(true);
    expect(await a.yedek.kapanistaGerekliMi()).toBe(false);
    await a.durdur();
    a = await baslat();
    // Yeniden açılan arka ucun ilk yedek turu: son "arka-uc-hazir" satırından sonra gelen ilk tur satırı.
    await bekleKadar(() => {
      const satirlar = gunlukOlaylari();
      const hazir = satirlar.map((s) => s.o).lastIndexOf('arka-uc-hazir');
      return satirlar.slice(hazir + 1).some((s) => s.o === 'yedek-turu' && s.a?.ilk === true);
    });
    expect(a.kilit.durum()).toBe('kilitli');
    expect(await sql('show autovacuum;')).toBe('off');
    expect(await a.yedek.kapanistaGerekliMi()).toBe(false);
    expect(await a.kilit.ac(PAROLA)).toEqual({ tamam: true });
  }, SURE);
});

describe('yedek yöneticisi — klasör ve hata (G8, G12 – G14)', () => {
  it('YG-5 — klasör yokken yerel yedek alınır; klasör gelince yalnız kopyalanır; 3 gün sonra uyarı, kopya tutunca kalkar', async () => {
    const yer = yerAc('yg5');
    let an = new Date();
    const simdi = (): Date => an;
    const klasor = path.join(kokAc('yg5-klasor'), 'Drive');
    fs.mkdirSync(klasor);
    const y = yoneticiAc(yer, { simdi });
    expect(await y.klasorSec(klasor)).toEqual({ durum: 'secildi' });
    fs.rmSync(klasor, { recursive: true });

    await yaz();
    await y.baslat();
    expect(yedekler(yer.dizin)).toHaveLength(1);
    expect(y.durum()).toMatchObject({ kopyaBekliyor: true, uyari: null, sonKopya: null });

    fs.mkdirSync(klasor);
    await y.tur();
    expect(yedekler(yer.dizin)).toHaveLength(1); // yeni yerel yedek yok
    expect(yedekler(klasor)).toEqual(yedekler(yer.dizin));
    const ad = yedekler(klasor)[0];
    expect(fs.readFileSync(path.join(klasor, ad)).equals(fs.readFileSync(path.join(yer.dizin, ad)))).toBe(true);
    expect(y.durum()).toMatchObject({ kopyaBekliyor: false, uyari: null });
    expect(y.durum().sonKopya).not.toBeNull();

    fs.rmSync(klasor, { recursive: true });
    await yaz();
    an = new Date(an.getTime() + GUN_MS);
    await y.tur();
    expect(yedekler(yer.dizin)).toHaveLength(2);
    expect(y.durum()).toMatchObject({ kopyaBekliyor: true, uyari: null });
    an = new Date(an.getTime() + 3 * GUN_MS);
    await y.tur();
    expect(yedekler(yer.dizin)).toHaveLength(2);
    expect(y.durum().uyari).toBe('klasore-yazilamiyor');

    fs.mkdirSync(klasor);
    await y.tur();
    expect(y.durum()).toMatchObject({ kopyaBekliyor: false, uyari: null });
    expect(yedekler(klasor)).toEqual([yedekler(yer.dizin)[1]]);
    await y.durdur();
  }, SURE);

  it('YG-6 — yer yok ve doğrulama hatası: yedek-alinamadi uyarısı, eski yedek silinmez; sonraki başarılı yedek uyarıyı kaldırır', async () => {
    const yer = yerAc('yg6');
    const y = yoneticiAc(yer);
    expect((await y.al('elle')).tamam).toBe(true);
    // Saklamanın sileceği eski yedekler (bu kurulumun, 40 ve 50 gün önce).
    const kaynak = path.join(yer.dizin, yedekler(yer.dizin)[0]);
    const eskiler = [40, 50].map((gun) => yedekDosyaAdi(new Date(Date.now() - gun * GUN_MS), 'gunluk'));
    for (const ad of eskiler) fs.copyFileSync(kaynak, path.join(yer.dizin, ad));
    const once = yedekler(yer.dizin);

    for (const hata of ['yer-yok', 'dogrulama'] as const) {
      await yaz();
      alKancasi.sonraki = hata;
      expect(await y.al('elle')).toEqual({ tamam: false, hata });
      expect(y.durum()).toMatchObject({ uyari: 'yedek-alinamadi', sonHata: hata });
      expect(yedekler(yer.dizin)).toEqual(once);
    }

    expect((await y.al('elle')).tamam).toBe(true);
    expect(y.durum()).toMatchObject({ uyari: null, sonHata: null });
    for (const ad of eskiler) expect(fs.existsSync(path.join(yer.dizin, ad))).toBe(false);
    await y.durdur();
  }, SURE);

  it('YG-2 — yabancı dosya, başka kurulumun yedeği, başlığı okunamayan dosya ve alt klasör silinmez', async () => {
    const yer = yerAc('yg2');
    const y = yoneticiAc(yer);
    expect((await y.al('elle')).tamam).toBe(true);
    const eskiAd = (gun: number, neden: 'gunluk' | 'elle' | 'kapanis'): string =>
      yedekDosyaAdi(new Date(Date.now() - gun * GUN_MS), neden);

    // Denetim: bu kurulumun eski yedeği silinir.
    const bizim = eskiAd(40, 'gunluk');
    fs.copyFileSync(path.join(yer.dizin, yedekler(yer.dizin)[0]), path.join(yer.dizin, bizim));

    // Başka kurulumun yedeği: kurulum işareti başka kimlik taşıyan yollarla çekirdekten alınır.
    const baskaKok = kokAc('yg2-baska');
    const isaret = path.join(baskaKok, 'isaret.json');
    const asilIsaret = JSON.parse(fs.readFileSync(yollar.kurulumIsareti, 'utf8')) as Record<string, unknown>;
    fs.writeFileSync(isaret, JSON.stringify({ ...asilIsaret, kimlik: crypto.randomUUID() }));
    const baska = await yedekAl({
      yollar: { ...yollar, kurulumIsareti: isaret },
      program: PROGRAM,
      postgres: pg,
      dosyalar: dosyaDeposu({ dosyalarDizini: yollar.dosyalarDizini }),
      kilit: a.kilit,
      sirlar,
      gunluk,
      neden: 'elle',
      hedefler: [baskaKok],
    });
    expect(baska.tamam).toBe(true);
    const baskaAd = eskiAd(45, 'elle');
    if (baska.tamam) fs.renameSync(baska.dosya, path.join(yer.dizin, baskaAd));

    const okunamayan = eskiAd(50, 'kapanis');
    fs.writeFileSync(path.join(yer.dizin, okunamayan), 'bozuk');
    const altKlasor = eskiAd(55, 'gunluk');
    fs.mkdirSync(path.join(yer.dizin, altKlasor));
    fs.writeFileSync(path.join(yer.dizin, altKlasor, 'icerik'), 'x');
    const yabanci = 'okul-notlari.txt';
    fs.writeFileSync(path.join(yer.dizin, yabanci), 'x');

    await yaz();
    expect((await y.al('elle')).tamam).toBe(true);
    expect(fs.existsSync(path.join(yer.dizin, bizim))).toBe(false);
    for (const ad of [baskaAd, okunamayan, yabanci]) expect(fs.statSync(path.join(yer.dizin, ad)).isFile()).toBe(true);
    expect(fs.statSync(path.join(yer.dizin, altKlasor)).isDirectory()).toBe(true);
    expect(fs.existsSync(path.join(yer.dizin, altKlasor, 'icerik'))).toBe(true);
    await y.durdur();
  }, SURE);

  it('YG-10 — klasorSec veri kökünün içini, üstünü, dosya yolunu, olmayan yolu ve yazılamayan klasörü reddeder; kabulde deneme dosyası kalmaz', async () => {
    const yer = yerAc('yg10');
    const y = yoneticiAc(yer);
    expect((await y.al('elle')).tamam).toBe(true);
    const onceKayit = Number(await sql("select count(*) from public.audit_log where action = 'backup.folder_changed';"));

    const ic = path.join(yollar.veriKoku, 'yedek-klasoru');
    fs.mkdirSync(ic);
    expect(await y.klasorSec(ic)).toEqual({ durum: 'hata', neden: 'uygun-degil' });
    expect(await y.klasorSec(yollar.veriKoku)).toEqual({ durum: 'hata', neden: 'uygun-degil' });
    expect(await y.klasorSec(path.dirname(yollar.veriKoku))).toEqual({ durum: 'hata', neden: 'uygun-degil' });
    const dosya = path.join(kokAc('yg10-dosya'), 'dosya.txt');
    fs.writeFileSync(dosya, 'x');
    expect(await y.klasorSec(dosya)).toEqual({ durum: 'hata', neden: 'bilinmeyen' });
    expect(await y.klasorSec(path.join(kokAc('yg10-yok'), 'yok'))).toEqual({ durum: 'hata', neden: 'bilinmeyen' });
    expect(await y.klasorSec('goreli\\klasor')).toEqual({ durum: 'hata', neden: 'bilinmeyen' });

    const kilitli = path.join(kokAc('yg10-kilitli'), 'Drive');
    fs.mkdirSync(kilitli);
    const kullanici = os.userInfo().username;
    execFileSync('icacls', [kilitli, '/deny', `${kullanici}:(W)`], { windowsHide: true, stdio: 'ignore' });
    try {
      expect(await y.klasorSec(kilitli)).toEqual({ durum: 'hata', neden: 'yazilamiyor' });
    } finally {
      execFileSync('icacls', [kilitli, '/remove:d', kullanici], { windowsHide: true, stdio: 'ignore' });
    }
    expect(fs.readdirSync(kilitli)).toEqual([]);
    expect(y.durum().hedef).toBeNull();
    expect(Number(await sql("select count(*) from public.audit_log where action = 'backup.folder_changed';"))).toBe(
      onceKayit,
    );

    const klasor = path.join(kokAc('yg10-klasor'), 'Drive');
    fs.mkdirSync(klasor);
    expect(await y.klasorSec(klasor)).toEqual({ durum: 'secildi' });
    expect(y.durum().hedef).toBe(klasor);
    await bekleKadar(() => !y.durum().kopyaBekliyor);
    expect(fs.readdirSync(klasor)).toEqual(yedekler(yer.dizin)); // deneme dosyası kalmadı; son yedek kopyalandı
    expect(Number(await sql("select count(*) from public.audit_log where action = 'backup.folder_changed';"))).toBe(
      onceKayit + 1,
    );
    await y.durdur();
  }, SURE);

  it('YG-10 — yerel yedek klasörü yazılamazsa sonuç ve son hata bilinmeyen olur (klasor-yok seçilen klasörün adıdır)', async () => {
    const yer = yerAc('yg10-yerel');
    fs.mkdirSync(path.dirname(yer.dizin), { recursive: true });
    fs.writeFileSync(yer.dizin, 'x'); // `yedekler` yerine dosya
    const y = yoneticiAc(yer);
    expect(await y.al('elle')).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(y.durum().sonHata).toBe('bilinmeyen');
    expect(await y.al('imha')).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(y.durum().sonHata).toBe('bilinmeyen');
    expect(await y.kapanis()).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(y.durum().sonHata).toBe('bilinmeyen');
    expect(fs.statSync(yer.dizin).isFile()).toBe(true);
    await y.durdur();
  }, SURE);

  it('YG-5 — kopya sürerken klasör değişirse eski klasörün kopyası yeni klasöre sayılmaz; yeni klasöre yazılamazsa kopya bekler', async () => {
    // Büyük kayıtsız dosya yedeği ve kopyasını birkaç saniye sürdürür.
    const kimlik = crypto.randomUUID();
    const dizin = path.join(yollar.dosyalarDizini, 'documents', kimlik.slice(0, 2));
    fs.mkdirSync(dizin, { recursive: true });
    const buyuk = path.join(dizin, kimlik);
    fs.writeFileSync(buyuk, crypto.randomBytes(160 * 1024 * 1024));
    const eski = path.join(kokAc('yg5-eski'), 'Drive');
    const yeni = path.join(kokAc('yg5-yeni'), 'Drive');
    fs.mkdirSync(eski);
    fs.mkdirSync(yeni);
    const kullanici = os.userInfo().username;
    let kilitli = false;
    try {
      const y = yoneticiAc(yerAc('yg5-degisim'));
      expect(await y.klasorSec(eski)).toEqual({ durum: 'secildi' });
      const is = y.al('elle');
      await bekleKadar(() => y.durum().suren === 'kopya', 120_000, 5);
      expect(await y.klasorSec(yeni)).toEqual({ durum: 'secildi' });
      execFileSync('icacls', [yeni, '/deny', `${kullanici}:(W)`], { windowsHide: true, stdio: 'ignore' });
      kilitli = true;
      expect(y.durum().suren).toBe('kopya'); // klasör, eski klasöre kopya sürerken değişti
      expect(await is).toEqual({ tamam: true, kopya: 'olmadi' });
      await y.tur(); // sıradaki yeni klasör kopyası bitene dek bekler
      expect(y.durum()).toMatchObject({ hedef: path.resolve(yeni), kopyaBekliyor: true, sonKopya: null });
      expect(yedekler(yeni)).toEqual([]);
      await y.durdur();
    } finally {
      if (kilitli) execFileSync('icacls', [yeni, '/remove:d', kullanici], { windowsHide: true, stdio: 'ignore' });
      fs.rmSync(buyuk, { force: true });
    }
  }, SURE);

  it('YG-3 — son yerel yedek dosyası silinirse yeni yedek gerekir; kapanış yenisini alır', async () => {
    const yer = yerAc('yg3-silinen');
    const y = yoneticiAc(yer);
    expect((await y.al('elle')).tamam).toBe(true);
    expect(await y.kapanistaGerekliMi()).toBe(false);
    const [ad] = yedekler(yer.dizin);
    fs.rmSync(path.join(yer.dizin, ad));
    expect(await y.kapanistaGerekliMi()).toBe(true);
    expect(await y.kapanis()).toEqual({ tamam: true, kopya: 'klasor-secilmedi' });
    expect(yedekler(yer.dizin)).toHaveLength(1);
    expect(await y.kapanistaGerekliMi()).toBe(false);
    await y.durdur();
  }, SURE);

  // Y8-4 kartı G5: geri yüklenecek yedek, ondan önce alınan güvenlik yedeğinin saklamasına kurban gitmez.
  it('GY-16 — işlem öncesi havuzda 3 dosya varken koru ile verilen en eskisi kalır; korusuz silinir', async () => {
    for (const korunur of [true, false]) {
      const yer = yerAc(`gy16-${korunur ? 'koru' : 'korusuz'}`);
      const y = yoneticiAc(yer);
      expect((await y.al('geri-yukleme')).tamam).toBe(true);
      const [ilk] = yedekler(yer.dizin);
      const eskiler = [1, 2, 3].map((saat) => yedekDosyaAdi(new Date(Date.now() - saat * 3_600_000), 'geri-yukleme'));
      for (const ad of eskiler) fs.copyFileSync(path.join(yer.dizin, ilk), path.join(yer.dizin, ad));
      fs.rmSync(path.join(yer.dizin, ilk));
      const enEski = eskiler[2];
      const sonuc = korunur ? await y.al('geri-yukleme', { koru: enEski }) : await y.al('geri-yukleme');
      expect(sonuc.tamam).toBe(true);
      expect(fs.existsSync(path.join(yer.dizin, enEski))).toBe(korunur);
      expect(yedekler(yer.dizin)).toHaveLength(korunur ? 4 : 3);
      for (const ad of eskiler.slice(0, 2)) expect(fs.existsSync(path.join(yer.dizin, ad))).toBe(true);
      await y.durdur();
    }
  }, SURE);

  // Y8-4 kartı G15: özet ekranı yedeğin tarihini bu anla karşılaştırır.
  it('GY-17 — sonDegisiklik yeni satır, güncelleme ve işlevle silmede ilerler; yedek almak ilerletmez; veritabanı yokken null', async () => {
    const y = yoneticiAc(yerAc('gy17'));
    const oku = async (): Promise<number> => {
      const an = await y.sonDegisiklik();
      expect(an).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      return Date.parse(an ?? '');
    };
    const simdiyeYakin = (an: number): void => expect(Math.abs(Date.now() - an)).toBeLessThan(60_000);
    const okul = await sql('select id::text from public.organizations;');
    const cocuk = await sql('select id::text from public.children where deleted_at is null order by id limit 1;');
    const sahipOlarak = `set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${sahip}","role":"authenticated"}', true);`;

    const bas = await oku();
    const not = (
      await sql(
        `begin; ${sahipOlarak} select 'not=' || public.save_guardian_meeting_note('${okul}', jsonb_build_object(` +
          `'child_id', '${cocuk}', 'meeting_date', '2026-12-01', 'channel', 'telefon', 'summary', 'deneme')); commit;`,
      )
    ).match(/not=([0-9a-f-]{36})/)?.[1];
    expect(not).toBeDefined();
    const yeniSatir = await oku();
    expect(yeniSatir).toBeGreaterThan(bas);
    simdiyeYakin(yeniSatir);

    await sql(`update public.children set first_name = first_name where id = '${cocuk}';`);
    const guncelleme = await oku();
    expect(guncelleme).toBeGreaterThan(yeniSatir);

    await sql(`begin; ${sahipOlarak} select public.delete_guardian_meeting_note('${okul}', '${not}'); commit;`);
    const silme = await oku();
    expect(silme).toBeGreaterThan(guncelleme);
    simdiyeYakin(silme);

    expect((await y.al('elle')).tamam).toBe(true);
    expect(await oku()).toBe(silme);
    await y.durdur();

    const yok = yedekYoneticisi({
      yollar,
      program: PROGRAM,
      postgres: {
        dokumAl: () => Promise.reject(new Error('kapalı')),
        psql: () => Promise.reject(new Error('kapalı')),
      },
      dosyalar: dosyaDeposu({ dosyalarDizini: yollar.dosyalarDizini }),
      kilit: a.kilit,
      sirlar,
      gunluk,
      aktor: () => sahip,
    });
    yoneticiler.push(yok);
    expect(await yok.sonDegisiklik()).toBeNull();
  }, SURE);

  it('YG-11 — işlem kayıtlarında ve günlükte yol yok; otomatik yedekte aktör boş, elle yedekte sahip', async () => {
    const satirlar = (
      await sql(
        "select action || '|' || coalesce(actor_id::text, '') || '|' || coalesce(diff::text, '') from public.audit_log where action like 'backup.%';",
      )
    )
      .split('\n')
      .filter((s) => s !== '');
    expect(satirlar.length).toBeGreaterThan(0);
    const yollarKucuk = kokler.flatMap((k) => [k.toLowerCase(), JSON.stringify(k).slice(1, -1).toLowerCase()]);
    for (const satir of satirlar) for (const k of yollarKucuk) expect(satir.toLowerCase().includes(k)).toBe(false);
    const olusturma = satirlar.filter((s) => s.startsWith('backup.created|'));
    for (const s of olusturma) {
      const [, aktor, diff] = s.split('|');
      const fark = JSON.parse(diff) as { neden: string };
      expect(Object.keys(fark).sort()).toEqual(['bayt', 'kopya', 'neden']);
      expect(aktor).toBe(fark.neden === 'elle' ? sahip : '');
    }
    expect(olusturma.some((s) => s.includes('"neden": "gunluk"'))).toBe(true);
    const gunlukMetni = fs.readFileSync(path.join(kok, 'gunluk', 'ilkadim.log'), 'utf8').toLowerCase();
    for (const k of yollarKucuk) expect(gunlukMetni.includes(k)).toBe(false);
  });
});
