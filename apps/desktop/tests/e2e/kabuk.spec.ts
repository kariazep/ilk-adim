// Kabuk testleri (Y6-3 kartı P3, kabul tablosunun 14 satırı; her satır ayrı test). Gerçek web derlemesi
// `app://ilkadim/` altında açılır; iletişim kutuları ve dış bağlantı açma `taklitKur` ile taklit edilir (G6).
// Y7-7 kartı P1: taşıyıcı sayfa herkese açık hukuki metin sayfasıdır (`/hukuki/aydinlatma`; giriş ekranı sökülüyor);
// hazır ölçütü sayfanın birinci düzey başlığıdır. `mailto:` iddiası testin sayfaya eklediği uydurma adresle ölçülür.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { icerikGuvenligiBasligi } from '../../src/ana/kurallar/icerik-guvenligi.ts';
import {
  MASAUSTU_KOKU,
  SIHIRBAZ_BASLIGI,
  ikinciOrnegiBaslat,
  sablonuKopyala,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
} from './yardimci/uygulama.ts';

const TASIYICI_ADRES = 'app://ilkadim/hukuki/aydinlatma';
const TASIYICI_BASLIK = 'Platform Aydınlatma Metni'; // LEGAL_METIN.baslik.platform_aydinlatma
const IKINCI_ADRES = 'app://ilkadim/hukuki/kosullar';
const KAPI_ADRESI = 'app://ilkadim/acilis.html';

// `webContents.getLastWebPreferences()` çalışma zamanında var, electron.d.ts'te tanımlı değil.
type SonTercihler = {
  getLastWebPreferences(): { sandbox?: boolean; contextIsolation?: boolean; nodeIntegration?: boolean } | null;
};

let acik: AcikUygulama | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
});

async function tasiyiciHazir(sayfa: Page): Promise<void> {
  await expect(sayfa).toHaveURL(TASIYICI_ADRES);
  await expect(sayfa.getByRole('heading', { level: 1, name: TASIYICI_BASLIK })).toBeVisible();
}

/**
 * Y6-5 kartı G14: `bos` kökün ilk ekranı kapı sayfasındaki ilk açılış sihirbazıdır; bu testler taşıyıcı sayfaya
 * dayandığı için oraya AÇIKÇA gidilir.
 */
async function tasiyiciyaGit(sayfa: Page): Promise<void> {
  await expect(sayfa).toHaveURL(KAPI_ADRESI);
  await expect(sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI })).toBeVisible({ timeout: 60_000 });
  await sayfa.goto(TASIYICI_ADRES);
  await tasiyiciHazir(sayfa);
}

function gunlukSatirlari(veriKoku: string): Array<{ z: string; d: string; o: string; a?: Record<string, unknown> }> {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  if (!fs.existsSync(dosya)) return [];
  return fs
    .readFileSync(dosya, 'utf8')
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir));
}

function gunlukOlaylari(veriKoku: string): string[] {
  return gunlukSatirlari(veriKoku).map((s) => s.o);
}

async function pencereSayisi(acikUygulama: AcikUygulama): Promise<number> {
  return acikUygulama.uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
}

test('açılış: app://ilkadim/hukuki/aydinlatma, başlık görünür, konsol ve sayfa hatası 0', async () => {
  acik = await uygulamayiAc();
  const { sayfa } = acik;
  await tasiyiciyaGit(sayfa);

  // İlk yüklemenin iletileri dinleyici bağlanmadan geçmiş olabilir; aynı açılış bir kez daha dinlenerek ölçülür.
  const konsolHatalari: string[] = [];
  const sayfaHatalari: string[] = [];
  sayfa.on('console', (ileti) => {
    if (ileti.type() === 'error') konsolHatalari.push(ileti.text());
  });
  sayfa.on('pageerror', (hata) => sayfaHatalari.push(hata.message));
  await sayfa.reload();
  // Sayfa ve metin gövdesi tembel yüklenir: başlık, içerik güvenlik kuralı altında hatasız gelmiş demektir.
  await tasiyiciHazir(sayfa);
  expect(konsolHatalari).toEqual([]);
  expect(sayfaHatalari).toEqual([]);
});

test('yenileme ve derin yol: adres korunur, bilinmeyen yol index.html, kaçış 404', async () => {
  acik = await uygulamayiAc();
  const { sayfa } = acik;
  await tasiyiciyaGit(sayfa);
  await sayfa.reload();
  await tasiyiciHazir(sayfa);

  await sayfa.goto('app://ilkadim/olmayan/derin/yol');
  await expect(sayfa.locator('#root')).toBeAttached();
  const sonuc = await sayfa.evaluate(async () => {
    const durum = async (adres: string): Promise<number> => (await fetch(adres)).status;
    const derin = await fetch('/olmayan/derin/yol');
    const index = await fetch('/index.html');
    return {
      derinDurum: derin.status,
      derinTur: derin.headers.get('content-type'),
      ayni: (await derin.text()) === (await index.text()),
      yokJs: await durum('/assets/yok.js'),
      kacis: await durum('/..%2f..%2fpackage.json'),
    };
  });
  expect(sonuc).toEqual({
    derinDurum: 200,
    derinTur: 'text/html; charset=utf-8',
    ayni: true,
    yokJs: 404,
    kacis: 404,
  });
});

test('içerik güvenliği: HTML yanıt başlığı ağ geçidi kökeniyle kuralla birebir, eval engellenir', async () => {
  acik = await uygulamayiAc();
  const { sayfa } = acik;
  await tasiyiciyaGit(sayfa);
  const sonuc = await sayfa.evaluate(async () => {
    const yanit = await fetch(location.href);
    let evalHatasi = false;
    // Bilerek çağrılır: içerik güvenlik kuralı (script-src 'unsafe-eval' yok) eval'i engellemeli.
    try {
      eval('1');
    } catch {
      evalHatasi = true;
    }
    const adres = (window as unknown as { ilkadim?: { baglanti: { adres: string } | null } }).ilkadim?.baglanti?.adres;
    return { baslik: yanit.headers.get('content-security-policy'), evalHatasi, adres };
  });
  expect(sonuc.adres).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  expect(sonuc).toEqual({
    baslik: icerikGuvenligiBasligi({ apiKokenleri: [sonuc.adres as string] }),
    evalHatasi: true,
    adres: sonuc.adres,
  });
});

test('köprü ve yalıtım: window.ilkadim.surum paket sürümü, require ve process tanımsız', async () => {
  acik = await uygulamayiAc();
  const { sayfa } = acik;
  await tasiyiciyaGit(sayfa);
  const paket = JSON.parse(fs.readFileSync(path.join(MASAUSTU_KOKU, 'package.json'), 'utf8')) as { version: string };
  const sonuc = await sayfa.evaluate(() => ({
    surum: (window as unknown as { ilkadim?: { surum: string } }).ilkadim?.surum,
    require: typeof (globalThis as Record<string, unknown>).require,
    process: typeof (globalThis as Record<string, unknown>).process,
  }));
  expect(sonuc).toEqual({ surum: paket.version, require: 'undefined', process: 'undefined' });
});

test('pencere: menü yok, içerik en az 1024 × 640, yalıtım ayarları açık', async () => {
  acik = await uygulamayiAc();
  await tasiyiciyaGit(acik.sayfa);
  const sonuc = await acik.uygulama.evaluate(({ BrowserWindow, Menu }) => {
    const pencere = BrowserWindow.getAllWindows()[0];
    pencere.setSize(400, 300);
    const [genislik, yukseklik] = pencere.getContentSize();
    const tercihler = (pencere.webContents as unknown as SonTercihler).getLastWebPreferences();
    return {
      menu: Menu.getApplicationMenu(),
      genislik,
      yukseklik,
      sandbox: tercihler?.sandbox,
      contextIsolation: tercihler?.contextIsolation,
      nodeIntegration: tercihler?.nodeIntegration,
    };
  });
  expect(sonuc.menu).toBeNull();
  expect(sonuc.genislik).toBeGreaterThanOrEqual(1024);
  expect(sonuc.yukseklik).toBeGreaterThanOrEqual(640);
  expect({ sandbox: sonuc.sandbox, contextIsolation: sonuc.contextIsolation, nodeIntegration: sonuc.nodeIntegration }).toEqual({
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
  });
});

test('başlık: document.title pencere başlığına geçer', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama } = acik;
  await tasiyiciyaGit(sayfa);
  await sayfa.evaluate(() => {
    document.title = 'Deneme Başlığı';
  });
  await expect
    .poll(() => uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()))
    .toBe('Deneme Başlığı');
});

test('izinler: yalnız panoya yazma verilir; bildirim ve konum reddedilir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama } = acik;
  await tasiyiciyaGit(sayfa);
  // Pano yazma testi makinenin gerçek panosuna dokunur; önceki metin geri yazılır (içeriği çıktıya yazılmaz).
  const oncekiPano = await uygulama.evaluate(({ clipboard }) => clipboard.readText());
  try {
    await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].focus());
    const sonuc = await sayfa.evaluate(async () => {
      let pano = 'basarili';
      try {
        await navigator.clipboard.writeText('x');
      } catch (hata) {
        pano = String(hata);
      }
      return {
        pano,
        bildirim: await Notification.requestPermission(),
        konum: (await navigator.permissions.query({ name: 'geolocation' })).state,
      };
    });
    expect(sonuc).toEqual({ pano: 'basarili', bildirim: 'denied', konum: 'denied' });
  } finally {
    await uygulama.evaluate(({ clipboard }, metin) => clipboard.writeText(metin), oncekiPano);
  }
});

test('ağ: API dışı istek ERR_BLOCKED_BY_CLIENT ile engellenir ve günlüğe yazılır', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const hata = await uygulama.evaluate(async ({ BrowserWindow }) => {
    const gizli = new BrowserWindow({ show: false });
    try {
      await gizli.loadURL('http://127.0.0.1:1/');
      return 'yuklendi';
    } catch (e) {
      return String(e);
    } finally {
      gizli.destroy();
    }
  });
  expect(hata).toContain('ERR_BLOCKED_BY_CLIENT');
  await expect.poll(() => gunlukOlaylari(veriKoku)).toContain('ag-engellendi');
  const satir = gunlukSatirlari(veriKoku).find((s) => s.o === 'ag-engellendi');
  expect(satir?.a).toEqual({ koken: 'http://127.0.0.1:1' });
});

test('uygulama içi yeni pencere: ikinci uygulama penceresi aynı kurallarla açılır', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama } = acik;
  await tasiyiciyaGit(sayfa);
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = '/hukuki/kosullar';
    baglanti.target = '_blank';
    baglanti.textContent = 'deneme';
    document.body.append(baglanti);
    baglanti.click();
  });
  const ikinci = await yeniPencere;
  await expect(ikinci).toHaveURL(IKINCI_ADRES);
  const sonuc = await uygulama.evaluate(({ BrowserWindow }, adres) => {
    const pencere = BrowserWindow.getAllWindows().find((p) => p.webContents.getURL() === adres);
    if (pencere === undefined) return null;
    pencere.setSize(400, 300);
    const [genislik, yukseklik] = pencere.getContentSize();
    return {
      sayi: BrowserWindow.getAllWindows().length,
      sandbox: (pencere.webContents as unknown as SonTercihler).getLastWebPreferences()?.sandbox,
      genislik,
      yukseklik,
    };
  }, IKINCI_ADRES);
  expect(sonuc).not.toBeNull();
  expect(sonuc?.sayi).toBe(2);
  expect(sonuc?.sandbox).toBe(true);
  expect(sonuc?.genislik).toBeGreaterThanOrEqual(1024);
  expect(sonuc?.yukseklik).toBeGreaterThanOrEqual(640);
  // Çocuk pencere de `ready-to-show` olayında gösterilir.
  await expect
    .poll(() =>
      uygulama.evaluate(
        ({ BrowserWindow }, adres) => BrowserWindow.getAllWindows().some((p) => p.webContents.getURL() === adres && p.isVisible()),
        IKINCI_ADRES,
      ),
    )
    .toBe(true);
});

test('dış bağlantılar: https ve mailto varsayılan programa, http ve file engellenir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });

  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = 'https://ornek.invalid/a';
    baglanti.target = '_blank';
    baglanti.textContent = 'dis';
    document.body.append(baglanti);
    baglanti.click();
  });
  await expect.poll(async () => (await taklitKaydi(uygulama)).disAcilan).toEqual(['https://ornek.invalid/a']);
  expect(await pencereSayisi(acik)).toBe(1);

  await sayfa.evaluate(() => {
    window.open('https://ornek.invalid/b');
  });
  await expect
    .poll(async () => (await taklitKaydi(uygulama)).disAcilan)
    .toEqual(['https://ornek.invalid/a', 'https://ornek.invalid/b']);

  const engellenenler = await sayfa.evaluate(() => [
    window.open('http://127.0.0.1:54321/x'),
    window.open('file:///C:/Windows/win.ini'),
  ].map((p) => p === null));
  expect(engellenenler).toEqual([true, true]);
  await expect.poll(() => gunlukOlaylari(veriKoku)).toContain('baglanti-engellendi');
  expect((await taklitKaydi(uygulama)).disAcilan).toHaveLength(2);
  expect(await pencereSayisi(acik)).toBe(1);

  // Sayfa içi (hedefsiz) e-posta bağlantısı: uydurma adres, gezinti yerine varsayılan programa verilir.
  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = 'mailto:deneme@ornek.invalid';
    baglanti.textContent = 'eposta';
    document.body.append(baglanti);
    baglanti.click();
  });
  await expect
    .poll(async () => (await taklitKaydi(uygulama)).disAcilan)
    .toEqual(['https://ornek.invalid/a', 'https://ornek.invalid/b', 'mailto:deneme@ornek.invalid']);
  expect(sayfa.url()).toBe(TASIYICI_ADRES);
  expect(await pencereSayisi(acik)).toBe(1);
});

test('dış gezinti: sayfa dış adrese gidemez, adres varsayılan programa verilir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama } = acik;
  await tasiyiciyaGit(sayfa);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });
  await sayfa.evaluate(() => {
    location.href = 'https://ornek.invalid/x';
  });
  await expect.poll(async () => (await taklitKaydi(uygulama)).disAcilan).toEqual(['https://ornek.invalid/x']);
  expect(sayfa.url()).toBe(TASIYICI_ADRES);
});

test('tek örnek: ikinci başlatma çıkış 0 verir, ilk pencereyi geri getirir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
  await expect.poll(() => uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized())).toBe(true);

  expect(await ikinciOrnegiBaslat(veriKoku)).toEqual({ cikisKodu: 0 });
  await expect.poll(() => uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized())).toBe(false);
  expect(await pencereSayisi(acik)).toBe(1);
  await expect.poll(() => gunlukOlaylari(veriKoku)).toContain('ikinci-ornek');
});

test('kalıcı depo: localStorage aynı veri köküyle yeniden açılışta durur', async () => {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-kalici-'));
  try {
    await fs.promises.rm(kok, { recursive: true });
    await sablonuKopyala(kok);
    acik = await uygulamayiAc({ veriKoku: kok });
    await tasiyiciyaGit(acik.sayfa);
    await acik.sayfa.evaluate(() => localStorage.setItem('ilkadim-deneme', 'kalici'));
    await acik.kapat();
    acik = undefined;

    acik = await uygulamayiAc({ veriKoku: kok });
    await tasiyiciyaGit(acik.sayfa);
    expect(await acik.sayfa.evaluate(() => localStorage.getItem('ilkadim-deneme'))).toBe('kalici');
    await acik.kapat();
    acik = undefined;
  } finally {
    // Test yarıda düşerse uygulama kökü tutar: önce kapatılır, sonra kök silinir.
    await acik?.kapat();
    acik = undefined;
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

test('günlük: dosya var, her satır JSON, acilis satırı var, @ yok', async () => {
  acik = await uygulamayiAc();
  const { sayfa, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  expect(fs.existsSync(dosya)).toBe(true);
  const metin = fs.readFileSync(dosya, 'utf8');
  const satirlar = metin.split('\n').filter((satir) => satir !== '');
  expect(satirlar.length).toBeGreaterThan(0);
  for (const satir of satirlar) expect(() => JSON.parse(satir)).not.toThrow();
  const acilis = gunlukSatirlari(veriKoku).find((s) => s.o === 'acilis');
  expect(acilis?.a).toMatchObject({ paketli: false });
  expect(typeof acilis?.a?.surum).toBe('string');
  expect(metin.includes('@')).toBe(false);
});
