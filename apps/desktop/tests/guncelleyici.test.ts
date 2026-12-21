// Güncelleyici (Y8-5 kartı P2, G8, G9, L1, L4, L7, L-13): `electron-updater` ve `electron` taklit edilir; kütüphanenin
// kurma işlevleri yalnız taklitte sayılır, hiçbir dosya çalıştırılmaz, hiçbir ağ isteği atılmaz.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

type Dinleyici = (ayrinti: { url: string }, geriBildir: (yanit: { cancel?: boolean }) => void) => void;

const izler = vi.hoisted(() => ({
  ithal: 0,
  bolumler: [] as Array<{ ad: string; secenek: unknown }>,
  dinleyiciler: [] as Array<(ayrinti: { url: string }, geriBildir: (yanit: { cancel?: boolean }) => void) => void>,
  baslikDinleyicileri: [] as Array<
    (
      ayrinti: { requestHeaders: Record<string, string> },
      geriBildir: (yanit: { requestHeaders?: Record<string, string> }) => void,
    ) => void
  >,
  userData: '',
  kutuphane: null as unknown,
}));

vi.mock('electron', () => ({
  app: { getPath: (ad: string) => (ad === 'userData' ? izler.userData : '') },
  session: {
    fromPartition: (ad: string, secenek: unknown) => {
      izler.bolumler.push({ ad, secenek });
      return {
        webRequest: {
          onBeforeRequest: (...a: unknown[]) => {
            izler.dinleyiciler.push(a[a.length - 1] as Dinleyici);
          },
          onBeforeSendHeaders: (...a: unknown[]) => {
            izler.baslikDinleyicileri.push(a[a.length - 1] as (typeof izler.baslikDinleyicileri)[number]);
          },
        },
      };
    },
  },
}));

// Taklit modülü önbellekte kalabilir; her test kendi kütüphanesini alsın diye nesne okunurken verilir ve sayılır.
vi.mock('electron-updater', () => ({
  default: {
    get autoUpdater() {
      izler.ithal++;
      return izler.kutuphane;
    },
  },
}));

class SahteKutuphane extends EventEmitter {
  autoDownload = true;
  autoInstallOnAppQuit = true;
  allowDowngrade = true;
  allowPrerelease = true;
  disableWebInstaller = false;
  fullChangelog = true;
  logger: unknown = console;
  forceDevUpdateConfig = false;
  updateConfigPath: string | null = null;
  checkForUpdates = vi.fn<() => Promise<unknown>>(async () => ({
    isUpdateAvailable: true,
    updateInfo: { version: '0.9.1', releaseNotes: '<p>Yeni</p>' },
  }));
  downloadUpdate = vi.fn<() => Promise<string[]>>(async () => []);
  install = vi.fn<(sessiz?: boolean, sonraAc?: boolean) => boolean>(() => true);
  quitAndInstall = vi.fn<(sessiz?: boolean, sonraAc?: boolean) => void>();
}

function sahteGunluk(): Gunluk & { satirlar: Array<[string, string, unknown]> } {
  const satirlar: Array<[string, string, unknown]> = [];
  return {
    satirlar,
    bilgi: (o, a) => void satirlar.push(['bilgi', o, a]),
    uyari: (o, a) => void satirlar.push(['uyari', o, a]),
    hata: (o, _h, a) => void satirlar.push(['hata', o, a]),
  };
}

const TEST_ADRESI = 'http://127.0.0.1:54490/besleme';
let kutuphane: SahteKutuphane;
let gunluk: ReturnType<typeof sahteGunluk>;

async function modul() {
  return import('../src/ana/guncelleyici.ts');
}

beforeEach(() => {
  vi.resetModules();
  kutuphane = new SahteKutuphane();
  izler.kutuphane = kutuphane;
  izler.ithal = 0;
  izler.bolumler.length = 0;
  izler.dinleyiciler.length = 0;
  izler.baslikDinleyicileri.length = 0;
  izler.userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-guncelleyici-'));
  gunluk = sahteGunluk();
});

afterEach(() => {
  fs.rmSync(izler.userData, { recursive: true, force: true });
});

describe('guncelleyiciKur — etkinlik ve tembel yükleme (G8, L-13)', () => {
  it('GN-22: paketsiz ve test adresi yokken etkin değil; kütüphane hiç ithal edilmez, oturum bölümü açılmaz', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: false, testAdresi: null, gunluk });
    expect(g.etkin).toBe(false);
    expect(await g.guncelleyici.denetle()).toBeNull();
    expect(g.kurucuyuBaslat()).toBe('paketsiz');
    expect(izler.ithal).toBe(0);
    expect(izler.bolumler).toEqual([]);
    expect(fs.readdirSync(izler.userData)).toEqual([]);
  });

  it('GN-22: etkinken kütüphane kurulumda değil ilk denetimden hemen önce ithal edilir, bir kez', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    expect(g.etkin).toBe(true);
    expect(izler.ithal).toBe(0);
    await g.guncelleyici.denetle();
    await g.guncelleyici.denetle();
    expect(izler.ithal).toBe(1);
    expect(kutuphane.checkForUpdates).toHaveBeenCalledTimes(2);
  });

  it('GN-22: L1 ayarının yedisi kurulur', async () => {
    const { guncelleyiciKur } = await modul();
    await guncelleyiciKur({ paketli: true, testAdresi: null, gunluk }).guncelleyici.denetle();
    expect({
      autoDownload: kutuphane.autoDownload,
      autoInstallOnAppQuit: kutuphane.autoInstallOnAppQuit,
      allowDowngrade: kutuphane.allowDowngrade,
      allowPrerelease: kutuphane.allowPrerelease,
      disableWebInstaller: kutuphane.disableWebInstaller,
      fullChangelog: kutuphane.fullChangelog,
      logger: kutuphane.logger,
    }).toEqual({
      autoDownload: false,
      autoInstallOnAppQuit: false,
      allowDowngrade: false,
      allowPrerelease: false,
      disableWebInstaller: true,
      fullChangelog: false,
      logger: null,
    });
  });

  it('GN-22: paketli programda ayar dosyası yazılmaz, geliştirme ayarı zorlanmaz', async () => {
    const { guncelleyiciKur } = await modul();
    await guncelleyiciKur({ paketli: true, testAdresi: null, gunluk }).guncelleyici.denetle();
    expect(kutuphane.forceDevUpdateConfig).toBe(false);
    expect(kutuphane.updateConfigPath).toBeNull();
    expect(fs.readdirSync(izler.userData)).toEqual([]);
  });

  it('GN-22: test kipinde ayar dosyası userData altına yazılır (generic, verilen adres, ayrı önbellek adı) ve verilir', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: false, testAdresi: TEST_ADRESI, gunluk });
    expect(g.etkin).toBe(true);
    await g.guncelleyici.denetle();
    expect(kutuphane.forceDevUpdateConfig).toBe(true);
    expect(kutuphane.updateConfigPath).not.toBeNull();
    const yol = kutuphane.updateConfigPath as string;
    expect(path.dirname(yol)).toBe(izler.userData);
    const metin = fs.readFileSync(yol, 'utf8');
    expect(metin).toBe(
      ['provider: generic', `url: ${JSON.stringify(TEST_ADRESI)}`, 'updaterCacheDirName: ilkadim-guncelleme-test', ''].join(
        '\n',
      ),
    );
    expect(metin).not.toContain('ilkadim-updater');
  });
});

describe('guncelleyiciKur — oturum bölümü ve süzgeç (G9, L4)', () => {
  it('GN-22: bölümün adı kütüphanenin dosyasındaki adla aynı; seçeneği kütüphaneyle aynı', async () => {
    const kaynak = fs.readFileSync(
      path.resolve(import.meta.dirname, '..', 'node_modules', 'electron-updater', 'out', 'electronHttpExecutor.js'),
      'utf8',
    );
    const ad = /exports\.NET_SESSION_NAME\s*=\s*"([^"]+)"/.exec(kaynak)?.[1];
    expect(ad).toBeDefined();
    const { GUNCELLEME_OTURUM_BOLUMU } = await import('../src/ana/oturum-kurallari.ts');
    expect(GUNCELLEME_OTURUM_BOLUMU).toBe(ad);
    const { guncelleyiciKur } = await modul();
    guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    expect(izler.bolumler).toEqual([{ ad, secenek: { cache: false } }]);
    expect(izler.dinleyiciler).toHaveLength(1);
  });

  it('GN-22: süzgeç izinli isteği geçirir, engellenen isteği iptal eder ve kökenini bir kez yazar', async () => {
    const { guncelleyiciKur } = await modul();
    guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    const suzgec = izler.dinleyiciler[0];
    const yanit = (url: string): { cancel?: boolean } => {
      let sonuc: { cancel?: boolean } | undefined;
      suzgec({ url }, (y) => {
        sonuc = y;
      });
      return sonuc as { cancel?: boolean };
    };
    expect(yanit('https://github.com/kariazep/ilk-adim-kurulum/releases/latest')).toEqual({});
    expect(yanit('https://release-assets.githubusercontent.com/a/b?sig=x')).toEqual({});
    expect(yanit('https://ornek.com/a/gizli-yol?x=1')).toEqual({ cancel: true });
    expect(yanit('https://ornek.com/baska')).toEqual({ cancel: true });
    expect(yanit('https://api.github.com/repos/x')).toEqual({ cancel: true });
    expect(gunluk.satirlar).toEqual([
      ['uyari', 'ag-engellendi', { koken: 'https://ornek.com' }],
      ['uyari', 'ag-engellendi', { koken: 'https://api.github.com' }],
    ]);
    expect(JSON.stringify(gunluk.satirlar)).not.toContain('gizli-yol');
  });

  it('GN-22: test kipinde yalnız verilen köken geçer, GitHub engellenir', async () => {
    const { guncelleyiciKur } = await modul();
    guncelleyiciKur({ paketli: false, testAdresi: TEST_ADRESI, gunluk });
    const suzgec = izler.dinleyiciler[0];
    const sonuclar: Array<{ cancel?: boolean }> = [];
    suzgec({ url: `${TEST_ADRESI}/latest.yml` }, (y) => void sonuclar.push(y));
    suzgec({ url: 'https://github.com/kariazep/ilk-adim-kurulum/releases/latest' }, (y) => void sonuclar.push(y));
    expect(sonuclar).toEqual([{}, { cancel: true }]);
  });

  it('GN-22: aynı bölümde giden isteğin kurulum kimliği başlığı silinir, öbür başlıklar kalır', async () => {
    const { guncelleyiciKur } = await modul();
    guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    expect(izler.baslikDinleyicileri).toHaveLength(1);
    const sonuclar: Array<{ requestHeaders?: Record<string, string> }> = [];
    izler.baslikDinleyicileri[0](
      { requestHeaders: { 'X-User-Staging-Id': 'kimlik', Accept: '*/*' } },
      (y) => void sonuclar.push(y),
    );
    expect(sonuclar).toEqual([{ requestHeaders: { Accept: '*/*' } }]);
  });
});

describe('guncelleyici — denetim ve indirme', () => {
  it('GN-22: yeni sürüm yoksa ya da kütüphane etkin değilse null; varsa sürüm ve ham notlar', async () => {
    const { guncelleyiciKur } = await modul();
    const { guncelleyici } = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    expect(await guncelleyici.denetle()).toEqual({ surum: '0.9.1', notlar: '<p>Yeni</p>' });
    kutuphane.checkForUpdates.mockResolvedValueOnce({ isUpdateAvailable: false, updateInfo: { version: '0.9.0' } });
    expect(await guncelleyici.denetle()).toBeNull();
    kutuphane.checkForUpdates.mockResolvedValueOnce(null);
    expect(await guncelleyici.denetle()).toBeNull();
    kutuphane.checkForUpdates.mockResolvedValueOnce({ isUpdateAvailable: true, updateInfo: { version: '1.0.0' } });
    expect(await guncelleyici.denetle()).toEqual({ surum: '1.0.0', notlar: null });
  });

  it('GN-22: denetimin hatası olduğu gibi fırlatılır; kütüphanenin hata olayı uygulamayı düşürmez', async () => {
    const { guncelleyiciKur } = await modul();
    const { guncelleyici } = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    const hata = Object.assign(new Error('net::ERR_CONNECTION_REFUSED'), { code: 'ERR_CONNECTION_REFUSED' });
    kutuphane.checkForUpdates.mockImplementationOnce(async () => {
      kutuphane.emit('error', hata);
      throw hata;
    });
    await expect(guncelleyici.denetle()).rejects.toBe(hata);
  });

  it('GN-22: indirme yüzdeyi iletir; bitince dinleyici bırakılır', async () => {
    const { guncelleyiciKur } = await modul();
    const { guncelleyici } = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    await guncelleyici.denetle();
    kutuphane.downloadUpdate.mockImplementationOnce(async () => {
      kutuphane.emit('download-progress', { percent: 12.5 });
      kutuphane.emit('download-progress', { percent: 100 });
      return [];
    });
    const yuzdeler: number[] = [];
    await guncelleyici.indir((y) => yuzdeler.push(y));
    expect(yuzdeler).toEqual([12.5, 100]);
    expect(kutuphane.listenerCount('download-progress')).toBe(0);
  });

  it('GN-22: kütüphanenin özet hatası GuncellemeDogrulamaHatasi olur; başka hata olduğu gibi', async () => {
    const { GuncellemeDogrulamaHatasi } = await import('../src/cekirdek/guncelleme/yonetici.ts');
    const { guncelleyiciKur } = await modul();
    const { guncelleyici } = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    await guncelleyici.denetle();
    const ozet = Object.assign(new Error('sha512 checksum mismatch'), { code: 'ERR_CHECKSUM_MISMATCH' });
    kutuphane.downloadUpdate.mockRejectedValueOnce(ozet);
    await expect(guncelleyici.indir(() => undefined)).rejects.toBeInstanceOf(GuncellemeDogrulamaHatasi);
    const baska = Object.assign(new Error('net::ERR_INTERNET_DISCONNECTED'), { code: 'ERR_INTERNET_DISCONNECTED' });
    kutuphane.downloadUpdate.mockRejectedValueOnce(baska);
    await expect(guncelleyici.indir(() => undefined)).rejects.toBe(baska);
    expect(kutuphane.listenerCount('download-progress')).toBe(0);
  });
});

describe('kurucuyuBaslat (L7, GN-23)', () => {
  it('GN-23: paketsiz (test kipi, indirme bitmiş) kurma işlevleri 0 kez çağrılır, sonuç paketsiz', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: false, testAdresi: TEST_ADRESI, gunluk });
    await g.guncelleyici.denetle();
    await g.guncelleyici.indir(() => undefined);
    expect(g.kurucuyuBaslat()).toBe('paketsiz');
    expect(kutuphane.install).not.toHaveBeenCalled();
    expect(kutuphane.quitAndInstall).not.toHaveBeenCalled();
  });

  it('GN-23: paketli: sessiz ve "bitince aç" ile bir kez çağrılır, başlarsa basladi', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    await g.guncelleyici.denetle();
    expect(g.kurucuyuBaslat()).toBe('basladi');
    expect(kutuphane.install.mock.calls).toEqual([[true, true]]);
    expect(kutuphane.quitAndInstall).not.toHaveBeenCalled();
  });

  it('GN-23: paketli: işlev başaramazsa ya da fırlatırsa baslamadi', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    await g.guncelleyici.denetle();
    kutuphane.install.mockReturnValueOnce(false);
    expect(g.kurucuyuBaslat()).toBe('baslamadi');
    kutuphane.install.mockImplementationOnce(() => {
      throw new Error('spawn EACCES');
    });
    expect(g.kurucuyuBaslat()).toBe('baslamadi');
    expect(kutuphane.install).toHaveBeenCalledTimes(2);
  });

  it('GN-23: paketli ama kütüphane henüz yüklenmemişse baslamadi; kütüphane ithal edilmez', async () => {
    const { guncelleyiciKur } = await modul();
    const g = guncelleyiciKur({ paketli: true, testAdresi: null, gunluk });
    expect(g.kurucuyuBaslat()).toBe('baslamadi');
    expect(izler.ithal).toBe(0);
    expect(kutuphane.install).not.toHaveBeenCalled();
  });
});
