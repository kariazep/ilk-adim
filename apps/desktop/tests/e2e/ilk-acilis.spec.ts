// İlk açılış testleri (Y6-5 kartı P4, E1 – E10): kapı sayfası (`acilis.html`), ilerleme, ilk açılış sihirbazı,
// açılış ve ilk kurulum köprüleri, kurulum sürerken kapatma (G8), veri kökü izinleri (G11, G17) ve `--duman` (G9).
// Gerçek boş kökten (kurulumsuz) açılış yalnız E1, E5 ve E10'da koşar (her biri ≈ 35 sn); ötekiler `bos` (kurulu,
// sahipsiz) ya da `tohumlu` şablonun kopyasıyla açılır (G14). Her kök `os.tmpdir()` altında `ilkadim-e2e-` önekiyle
// açılır ve test sonunda silinir. Ekrandaki metinler web arayüzünün ileti dosyalarından birebir alınmıştır.
import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sddlCoz } from '../../src/cekirdek/veri-koku.ts';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { turuKos } from './yardimci/tur.ts';
import {
  MASAUSTU_KOKU,
  SIHIRBAZ_BASLIGI,
  VARSAYILAN_SIHIRBAZ,
  izinHedefBicimdeMi,
  klasorAdiminiGec,
  kokIzinleri,
  kokSurecleri,
  kokuTemizle,
  kosVeBekle,
  kumeSurecleri,
  parolaBelirle,
  sablonuKopyala,
  sihirbaziDoldur,
  tasklistteVarMi,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

const KAPI_ADRESI = 'app://ilkadim/acilis.html';
const KOK_ONEKI = 'ilkadim-e2e-ilk-';
const SISTEM = process.env.SystemRoot ?? 'C:\\Windows';
const YONETICILER = 'S-1-5-32-544';
const SISTEM_HESABI = 'S-1-5-18';
const KULLANICILAR = 'S-1-5-32-545';

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type AcilisDurumu = { asama: string; ilkKurulum?: boolean; yuzde?: number };
type KurulumSonucu = { tamam: boolean; hata?: string };
type KopruluPencere = {
  ilkadim?: {
    baglanti: { adres: string; anonAnahtar: string } | null;
    oturumAl(): Promise<{ access_token: string } | null>;
    acilisDurumu(): Promise<AcilisDurumu>;
    ilkKurulum(girdi: unknown): Promise<KurulumSonucu>;
  };
};

// Köprüye doğrudan verilen geçerli ilk kurulum girdisi (A4 biçimi).
const GECERLI_GIRDI = {
  organization: { name: 'Çift Gönderim Okulu', city: 'İzmir' },
  academicYear: '2026-2027',
  classes: [{ name: 'Papatyalar' }],
};

let acik: AcikUygulama | undefined;
const kokler: string[] = [];

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
  for (const kok of kokler.splice(0)) await kokuSil(kok);
});

async function kokuSil(kok: string): Promise<void> {
  kokuTemizle(kok);
  await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

/** Boş (kurulumsuz) geçici kök. */
async function bosKok(): Promise<string> {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  kokler.push(kok);
  return kok;
}

/** Şablonun kopyası olan geçici kök. */
async function sablonKoku(sablon: SablonAdi): Promise<string> {
  const kok = await bosKok();
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, sablon);
  return kok;
}

function gunlukMetni(veriKoku: string): string {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  return gunlukMetni(veriKoku)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

function kurulumIsareti(veriKoku: string): string {
  return path.join(veriKoku, 'pg', 'ilkadim-kurulum.json');
}

function sihirbazBasligi(sayfa: Page) {
  return sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI });
}

async function panelHazir(sayfa: Page): Promise<void> {
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 30_000 });
  const yol = new URL(sayfa.url()).pathname;
  expect(yol).not.toBe('/acilis.html');
}

async function acilisDurumu(sayfa: Page): Promise<AcilisDurumu> {
  return sayfa.evaluate(() => {
    const kopru = (window as unknown as KopruluPencere).ilkadim;
    if (kopru === undefined) throw new Error('köprü yok');
    return kopru.acilisDurumu();
  });
}

async function ilkKurulumCagir(sayfa: Page, girdi: unknown): Promise<KurulumSonucu> {
  return sayfa.evaluate((g) => {
    const kopru = (window as unknown as KopruluPencere).ilkadim;
    if (kopru === undefined) throw new Error('köprü yok');
    return kopru.ilkKurulum(g);
  }, girdi);
}

/** Ağ geçidi üzerinden köprünün oturumuyla PostgREST sorgusu (panel sayfasında; yanıt JSON). */
async function sorgula<T>(sayfa: Page, yol: string): Promise<T> {
  return sayfa.evaluate(async (y) => {
    const kopru = (window as unknown as KopruluPencere).ilkadim;
    const baglanti = kopru?.baglanti ?? null;
    const oturum = (await kopru?.oturumAl()) ?? null;
    if (baglanti === null || oturum === null) throw new Error('köprü bağlantı ya da oturum vermedi');
    const yanit = await fetch(`${baglanti.adres}/rest/v1/${y}`, {
      headers: { apikey: baglanti.anonAnahtar, Authorization: `Bearer ${oturum.access_token}` },
    });
    if (!yanit.ok) throw new Error(`durum ${yanit.status}`);
    return (await yanit.json()) as T;
  }, yol);
}

function hatalariTopla(sayfa: Page): { konsol: string[]; sayfa: string[] } {
  const hatalar = { konsol: [] as string[], sayfa: [] as string[] };
  sayfa.on('console', (ileti) => {
    if (ileti.type() === 'error') hatalar.konsol.push(`${new URL(sayfa.url()).pathname}: ${ileti.text()}`);
  });
  sayfa.on('pageerror', (hata) => hatalar.sayfa.push(`${new URL(sayfa.url()).pathname}: ${hata.name}`));
  return hatalar;
}

/** Kökteki her dosyanın göreli yolu ve boyutu (sıralı). */
function dosyaListesi(kok: string): string[] {
  return fs
    .readdirSync(kok, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile())
    .map((g) => {
      const yol = path.join(g.parentPath, g.name);
      return `${path.relative(kok, yol)} ${fs.statSync(yol).size}`;
    })
    .sort();
}

function cikisiBekle(surec: { exitCode: number | null; once(olay: 'exit', dinleyici: () => void): unknown }, ms: number): Promise<boolean> {
  if (surec.exitCode !== null) return Promise.resolve(true);
  return Promise.race([
    new Promise<boolean>((coz) => surec.once('exit', () => coz(true))),
    new Promise<boolean>((coz) => setTimeout(() => coz(false), ms)),
  ]);
}

test.describe.serial('E1 – E3: boş kökten ilk açılış, veritabanı sonucu, ikinci açılış', () => {
  let kok = '';
  let ilk: AcikUygulama | undefined;
  let okulAdi = '';

  test.afterAll(async () => {
    await ilk?.kapat();
    ilk = undefined;
    if (kok !== '') await kokuSil(kok);
  });

  test('E1 — boş kökten ilk açılış: kapı sayfası, ilerleme, sihirbaz ve panel', async () => {
    test.setTimeout(300_000);
    kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
    const baslangic = Date.now();
    ilk = await uygulamayiAc({ veriKoku: kok });
    const pencereMs = Date.now() - baslangic;
    const { sayfa } = ilk;
    const hatalar = hatalariTopla(sayfa);

    await expect(sayfa).toHaveURL(KAPI_ADRESI);
    const cubuk = sayfa.getByRole('progressbar');
    await expect(cubuk).toBeVisible({ timeout: 30_000 });
    const cubukMs = Date.now() - baslangic;
    // Pencere arka uçtan önce açıldı: çubuk görünürken kurulum işareti henüz yok.
    expect(fs.existsSync(kurulumIsareti(kok))).toBe(false);

    // Kapı sayfasının içerik güvenlik başlığı arka uç hazır olmadan kurulur: API kökeni (127.0.0.1) yok.
    const baslik = await sayfa.evaluate(async () => (await fetch(location.href)).headers.get('content-security-policy'));
    expect(fs.existsSync(kurulumIsareti(kok))).toBe(false);
    expect(baslik).not.toBeNull();
    expect(baslik).not.toContain('127.0.0.1');

    // Yüzde örneklenir: hiç azalmaz ve en az üç farklı değer görülür.
    const degerler: number[] = [];
    const bitis = Date.now() + 120_000;
    while (Date.now() < bitis && !(await sihirbazBasligi(sayfa).isVisible())) {
      const deger = await cubuk.getAttribute('aria-valuenow', { timeout: 500 }).catch(() => null);
      if (deger !== null) degerler.push(Number(deger));
      await sayfa.waitForTimeout(200);
    }
    await expect(sihirbazBasligi(sayfa)).toBeVisible({ timeout: 1000 });
    const sihirbazMs = Date.now() - baslangic;
    expect(degerler.length).toBeGreaterThan(0);
    for (let i = 1; i < degerler.length; i++) expect(degerler[i], `örnek ${i}`).toBeGreaterThanOrEqual(degerler[i - 1]);
    expect(new Set(degerler).size).toBeGreaterThanOrEqual(3);

    const gonderim = Date.now();
    const girdi = await sihirbaziDoldur(sayfa);
    okulAdi = girdi.okulAdi;
    await panelHazir(sayfa);
    const panelMs = Date.now() - baslangic;

    console.info(
      `E1_OLCUM ${JSON.stringify({
        pencereMs,
        cubukMs,
        sihirbazMs,
        panelMs,
        gonderimdenPanele: Date.now() - gonderim,
        ornek: degerler.length,
        farkliYuzde: [...new Set(degerler)].length,
        ilkYuzde: degerler[0],
        sonYuzde: degerler.at(-1),
      })}`,
    );
    expect(hatalar.konsol).toEqual([]);
    expect(hatalar.sayfa).toEqual([]);
  });

  test('E2 — veritabanı sonucu: tek okul, tek owner, sınıflar, Yönetici profili ve üst çubuk', async () => {
    if (ilk === undefined) throw new Error('E1 açık uygulama bırakmadı');
    const { sayfa } = ilk;
    const okullar = await sorgula<Array<{ name: string }>>(sayfa, 'organizations?select=name');
    expect(okullar).toEqual([{ name: VARSAYILAN_SIHIRBAZ.okulAdi }]);
    const uyeler = await sorgula<Array<{ role: string }>>(sayfa, 'organization_members?select=role');
    expect(uyeler).toEqual([{ role: 'owner' }]);
    expect(uyeler.filter((u) => u.role === 'admin')).toHaveLength(0);
    const siniflar = await sorgula<Array<{ name: string }>>(sayfa, 'classes?select=name&deleted_at=is.null');
    expect(siniflar.map((s) => s.name).sort()).toEqual([...VARSAYILAN_SIHIRBAZ.siniflar].sort());
    const profiller = await sorgula<Array<{ full_name: string }>>(sayfa, 'profiles?select=full_name');
    expect(profiller).toEqual([{ full_name: ANA_MESAJLAR.yoneticiAdi }]);
    await expect(sayfa.locator('header').getByRole('button', { name: ANA_MESAJLAR.yoneticiAdi, exact: true })).toBeVisible();
  });

  test('E3 — ikinci açılış: sihirbaz çıkmaz, panel 30 sn içinde, okul adı aynı, kurulum mevcut', async () => {
    test.setTimeout(180_000);
    if (ilk === undefined) throw new Error('E1 açık uygulama bırakmadı');
    await ilk.kapat();
    ilk = undefined;

    ilk = await uygulamayiAc({ veriKoku: kok });
    const { sayfa } = ilk;
    await panelHazir(sayfa);
    await expect(sihirbazBasligi(sayfa)).toHaveCount(0);
    expect(await sorgula<Array<{ name: string }>>(sayfa, 'organizations?select=name')).toEqual([{ name: okulAdi }]);
    expect(olaySatirlari(kok, 'arka-uc-hazir').map((s) => s.a?.kurulum)).toEqual(['yeni', 'mevcut']);
    // Sahipsiz açılış yalnız ilk çalıştırmada oldu (ikincide sahip okundu).
    expect(olaySatirlari(kok, 'oturum-yok')).toHaveLength(1);
    expect(olaySatirlari(kok, 'ilk-kurulum-tamam')).toHaveLength(1);
    const metin = gunlukMetni(kok);
    for (const yasak of ['eyJ', '@', KOK_ONEKI, okulAdi, VARSAYILAN_SIHIRBAZ.sehir, ...VARSAYILAN_SIHIRBAZ.siniflar]) {
      expect(metin.includes(yasak), yasak).toBe(false);
    }
  });
});

test('E4 — K-Y6-10 turu sihirbazla yeni kurulmuş kökte', async () => {
  test.setTimeout(600_000);
  const kok = await sablonKoku('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  await sihirbaziDoldur(acik.sayfa);
  await panelHazir(acik.sayfa);
  await turuKos(acik.sayfa, kok);
});

test('E5 — kurulum sürerken kapatma: süreç düzgün çıkar, sunucu kalmaz, yeniden açılış sihirbaza varır', async () => {
  test.setTimeout(400_000);
  const kok = await bosKok();
  acik = await uygulamayiAc({ veriKoku: kok });
  const surec = acik.uygulama.process();
  await expect(acik.sayfa.getByRole('progressbar')).toBeVisible({ timeout: 30_000 });
  expect(fs.existsSync(kurulumIsareti(kok))).toBe(false);

  const baslangic = Date.now();
  await acik.uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => undefined);
  expect(await cikisiBekle(surec, 100_000)).toBe(true);
  const kapanisMs = Date.now() - baslangic;
  expect(surec.exitCode).toBe(0);
  // Kurulum iptal edilmedi (G8): işaret yazıldı; küme ve PostgREST durdu.
  expect(fs.existsSync(kurulumIsareti(kok))).toBe(true);
  expect(kumeSurecleri(kok)).toEqual([]);
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid'))).toBe(false);
  const postgrest = kokSurecleri(kok).postgrest;
  if (postgrest !== null) expect(tasklistteVarMi(postgrest, 'postgrest.exe')).toBe(false);
  expect(olaySatirlari(kok, 'kapanis-acilis-bekleniyor')).toHaveLength(1);
  expect(olaySatirlari(kok, 'arka-uc-durdu')).toHaveLength(1);
  console.info(`E5_OLCUM ${JSON.stringify({ kapanisMs })}`);
  await acik.kapat();
  acik = undefined;

  acik = await uygulamayiAc({ veriKoku: kok });
  const hatalar = hatalariTopla(acik.sayfa);
  await expect(sihirbazBasligi(acik.sayfa)).toBeVisible({ timeout: 120_000 });
  expect(olaySatirlari(kok, 'arka-uc-hatasi')).toEqual([]);
  // İlk açılış kapatmada kesilmedi (G8: açılış bitince durduruldu), ikinci açılış kurulu kümeyi buldu.
  expect(olaySatirlari(kok, 'arka-uc-hazir').map((s) => s.a?.kurulum)).toEqual(['yeni', 'mevcut']);
  expect(hatalar.konsol).toEqual([]);
  expect(hatalar.sayfa).toEqual([]);
});

test('E6 — çift gönderim: biri tamam, öbürü zaten-kurulu; durum hazır, tek okul', async () => {
  const kok = await sablonKoku('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  const { sayfa } = acik;
  await expect(sihirbazBasligi(sayfa)).toBeVisible({ timeout: 60_000 });

  const sonuclar = await sayfa.evaluate((g) => {
    const kopru = (window as unknown as KopruluPencere).ilkadim;
    if (kopru === undefined) throw new Error('köprü yok');
    return Promise.all([kopru.ilkKurulum(g), kopru.ilkKurulum(g)]);
  }, GECERLI_GIRDI);
  const sirali = [...sonuclar].sort((a, b) => Number(b.tamam) - Number(a.tamam));
  expect(sirali).toEqual([{ tamam: true }, { tamam: false, hata: 'zaten-kurulu' }]);
  // Y6-6: kurulumdan sonraki aşama parola belirlemedir; Y8-3: parola onaylanınca yedek klasörü sorulur, o geçilince
  // `hazir` olur.
  expect(await acilisDurumu(sayfa)).toEqual({ asama: 'parola-belirle' });
  await sayfa.goto(KAPI_ADRESI);
  await parolaBelirle(sayfa);
  await expect.poll(() => acilisDurumu(sayfa), { timeout: 30_000 }).toEqual({ asama: 'yedek-klasoru' });
  await klasorAdiminiGec(sayfa);
  await sayfa.waitForURL((u) => !u.pathname.endsWith('/acilis.html'), { timeout: 30_000 });
  expect(await acilisDurumu(sayfa)).toEqual({ asama: 'hazir', donus: null });

  await sayfa.goto('app://ilkadim/');
  await panelHazir(sayfa);
  expect(await sorgula<Array<{ name: string }>>(sayfa, 'organizations?select=name')).toEqual([
    { name: GECERLI_GIRDI.organization.name },
  ]);
});

test('E7 — köprü sınırları: kurulu kökte zaten-kurulu, bozuk girdi geçersiz, yabancı gönderen reddedilir', async () => {
  test.setTimeout(240_000);

  await test.step('tohumlu kökte ilk kurulum zaten-kurulu, okul sayısı değişmez', async () => {
    const kok = await sablonKoku('tohumlu');
    acik = await uygulamayiAc({ veriKoku: kok });
    await panelHazir(acik.sayfa);
    const once = await sorgula<Array<{ id: string }>>(acik.sayfa, 'organizations?select=id');
    expect(once.length).toBeGreaterThanOrEqual(1);
    expect(await ilkKurulumCagir(acik.sayfa, GECERLI_GIRDI)).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(await sorgula<Array<{ id: string }>>(acik.sayfa, 'organizations?select=id')).toHaveLength(once.length);
    await acik.kapat();
    acik = undefined;
  });

  const kok = await sablonKoku('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  const { sayfa, uygulama } = acik;
  await expect(sihirbazBasligi(sayfa)).toBeVisible({ timeout: 60_000 });

  await test.step('boş kökte bozuk girdi gecersiz-girdi, sihirbaz açık kalır', async () => {
    expect(await ilkKurulumCagir(sayfa, {})).toEqual({ tamam: false, hata: 'gecersiz-girdi' });
    await expect(sihirbazBasligi(sayfa)).toBeVisible();
    expect(await acilisDurumu(sayfa)).toEqual({ asama: 'kurulum-gerekli' });
  });

  await test.step('uygulama kökeni dışındaki sayfadan iki köprü de çalışmaz, günlükte reddedildi', async () => {
    const onyukleme = path.join(MASAUSTU_KOKU, 'dist', 'onyukleme', 'onyukleme.cjs');
    const sonuc = await uygulama.evaluate(
      async ({ BrowserWindow }, a) => {
        const yabanci = new BrowserWindow({
          show: false,
          webPreferences: { preload: a.onyukleme, sandbox: true, contextIsolation: true, nodeIntegration: false },
        });
        try {
          await yabanci.loadURL('data:text/html,<p>yabanci</p>');
          return (await yabanci.webContents.executeJavaScript(
            `(async () => ({
              kopru: typeof window.ilkadim,
              durum: await window.ilkadim.acilisDurumu().then(() => 'cozuldu', () => 'reddedildi'),
              kurulum: await window.ilkadim.ilkKurulum(${JSON.stringify(a.girdi)}),
            }))()`,
          )) as { kopru: string; durum: string; kurulum: unknown };
        } finally {
          yabanci.destroy();
        }
      },
      { onyukleme, girdi: GECERLI_GIRDI },
    );
    expect(sonuc).toEqual({ kopru: 'object', durum: 'reddedildi', kurulum: { tamam: false, hata: 'bilinmeyen' } });
    expect(olaySatirlari(kok, 'acilis-durumu').map((s) => s.a)).toEqual([{ durum: 'reddedildi' }]);
    expect(olaySatirlari(kok, 'ilk-kurulum').map((s) => s.a)).toEqual([{ durum: 'reddedildi' }]);
    // Reddedilen çağrı okul kurmadı.
    expect(await acilisDurumu(sayfa)).toEqual({ asama: 'kurulum-gerekli' });
    expect(olaySatirlari(kok, 'ilk-kurulum-basladi')).toHaveLength(1);
  });
});

test('E8 — güvenilmeyen veri kökü: duman çıkış 6, PostgreSQL başlamaz, köke hiçbir şey yazılmaz', async () => {
  const kok = await sablonKoku('bos');
  // Users grubuna okuma izni (yalnız testin kendi geçici kökünde).
  execFileSync(path.join(SISTEM, 'System32', 'icacls.exe'), [kok, '/grant', `*${KULLANICILAR}:(OI)(CI)(RX)`], {
    stdio: 'ignore',
    windowsHide: true,
  });
  const izinlerOnce = kokIzinleri(kok);
  expect(sddlCoz(izinlerOnce).satirlar.some((s) => s.kimlik === KULLANICILAR)).toBe(true);
  const dosyalarOnce = dosyaListesi(kok);
  const gunlukOnce = gunlukMetni(kok).length;

  const sonuc = await kosVeBekle(kok, ['--duman']);
  expect(sonuc.cikisKodu, sonuc.stderr).toBe(6);
  expect(sonuc.stderr).toContain('DUMAN_VERI_KOKU_HATASI guvenilmez');
  expect(sonuc.stdout.includes('DUMAN_OK')).toBe(false);
  expect(kumeSurecleri(kok)).toEqual([]);
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid'))).toBe(false);
  expect(dosyaListesi(kok)).toEqual(dosyalarOnce);
  expect(gunlukMetni(kok).length).toBe(gunlukOnce);
  expect(kokIzinleri(kok)).toBe(izinlerOnce);
});

test('E9 — izinler: kök hedef biçimde, alt klasörlerde yalnız devralınmış üç güvenilir satır', async () => {
  const kok = await sablonKoku('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  await expect(sihirbazBasligi(acik.sayfa)).toBeVisible({ timeout: 60_000 });
  await acik.kapat();
  acik = undefined;

  expect(izinHedefBicimdeMi(kokIzinleri(kok))).toBe(true);
  const kullanici = sddlCoz(kokIzinleri(kok)).satirlar.map((s) => s.kimlik);
  for (const alt of ['pg', 'calisma', 'electron', 'gunluk']) {
    const tanim = sddlCoz(kokIzinleri(path.join(kok, alt)));
    expect(tanim.devralmaKapali, alt).toBe(false);
    expect(tanim.satirlar, alt).toHaveLength(3);
    for (const satir of tanim.satirlar) {
      expect(satir.tur, alt).toBe('A');
      expect(satir.bayraklar.includes('ID'), `${alt} devralınmış`).toBe(true);
    }
    expect(new Set(tanim.satirlar.map((s) => s.kimlik)), alt).toEqual(new Set(kullanici));
  }
  expect(kullanici).toEqual(expect.arrayContaining([YONETICILER, SISTEM_HESABI]));
});

test('E10 — duman boş kökte: DUMAN_OK, kurulum işareti var, süreç kalmaz', async () => {
  test.setTimeout(400_000);
  const kok = await bosKok();
  const sonuc = await kosVeBekle(kok, ['--duman']);
  expect(sonuc.cikisKodu, sonuc.stderr).toBe(0);
  expect(sonuc.stdout).toContain('DUMAN_OK');
  expect(fs.existsSync(kurulumIsareti(kok))).toBe(true);
  expect(kumeSurecleri(kok)).toEqual([]);
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid'))).toBe(false);
  const postgrest = kokSurecleri(kok).postgrest;
  if (postgrest !== null) expect(tasklistteVarMi(postgrest, 'postgrest.exe')).toBe(false);
  expect(olaySatirlari(kok, 'arka-uc-hazir').map((s) => s.a?.kurulum)).toEqual(['yeni']);
  expect(olaySatirlari(kok, 'arka-uc-durdu')).toHaveLength(1);
});
