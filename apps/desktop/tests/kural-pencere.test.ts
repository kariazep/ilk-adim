import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import {
  EN_AZ_ICERIK,
  konsolKaydi,
  pencereSecenekleri,
  SAHNE_YOLU_ONEKI,
  sahneAdresiMi,
  tamEkranKarari,
} from '../src/ana/kurallar/pencere.ts';

// `src/ana/pencere.ts` için `electron`ın `app`, `shell` ve `BrowserWindow` nesneleri taklit edilir (saf
// `kurallar/pencere.ts` electron ithal etmez; taklit onu etkilemez).
type IcerikOlusturuldu = (olay: unknown, icerik: unknown) => void;
const uygulamaOlaylari = new Map<string, IcerikOlusturuldu>();
const openExternal = vi.fn<(url: string) => Promise<void>>();
const SAHTE_PENCERE = { sahte: 'pencere' };

vi.mock('electron', () => ({
  app: { on: (olay: string, isleyici: IcerikOlusturuldu) => void uygulamaOlaylari.set(olay, isleyici) },
  shell: { openExternal: (url: string) => openExternal(url) },
  BrowserWindow: { fromWebContents: () => SAHTE_PENCERE },
}));

const { pencereKurallariniKur } = await import('../src/ana/pencere.ts');

const GIRDI = { onyuklemeYolu: 'C:\\uygulama\\dist\\onyukleme\\onyukleme.cjs', surum: '0.0.1', baslik: 'İLK ADIM' };

describe('pencereSecenekleri', () => {
  it('paketsiz kip: geliştirici araçları açık, A4 seçenekleri birebir', () => {
    expect(pencereSecenekleri({ ...GIRDI, paketli: false })).toStrictEqual({
      width: 1280,
      height: 800,
      useContentSize: true,
      show: false,
      title: 'İLK ADIM',
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webviewTag: false,
        devTools: true,
        preload: GIRDI.onyuklemeYolu,
        additionalArguments: ['--ilkadim-surum=0.0.1'],
      },
    });
  });

  it('paketli kip: devTools false', () => {
    expect(pencereSecenekleri({ ...GIRDI, paketli: true }).webPreferences?.devTools).toBe(false);
  });

  for (const paketli of [false, true]) {
    it(`${paketli ? 'paketli' : 'paketsiz'} kipte yalıtım ayarları`, () => {
      const tercihler = pencereSecenekleri({ ...GIRDI, paketli }).webPreferences;
      expect(tercihler?.sandbox).toBe(true);
      expect(tercihler?.contextIsolation).toBe(true);
      expect(tercihler?.nodeIntegration).toBe(false);
      expect(tercihler?.webviewTag).toBe(false);
    });
  }

  it('her çağrı yeni nesne verir (çağıranın değişikliği sonrakine sızmaz)', () => {
    const bir = pencereSecenekleri({ ...GIRDI, paketli: false });
    bir.webPreferences?.additionalArguments?.push('--baska');
    expect(pencereSecenekleri({ ...GIRDI, paketli: false }).webPreferences?.additionalArguments).toEqual([
      '--ilkadim-surum=0.0.1',
    ]);
  });
});

// Y6-8 kartı A4, K-Y6-25 (a): konsol hatası günlüğe metinsiz, yalnız dosya adı ve satırla yazılır.
describe('konsolKaydi', () => {
  it('C-1: hata düzeyi → { kaynak: dosya adı, satir }; sorgu ve yol düşer', () => {
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/assets/index-abc.js?v=1', satir: 12 })).toStrictEqual({
      kaynak: 'index-abc.js',
      satir: 12,
    });
  });

  it('C-2: uyarı ve bilgi düzeyleri → null', () => {
    for (const duzey of ['uyari', 'warning', 'info', 'debug', 'bilgi', '']) {
      expect(konsolKaydi({ duzey, kaynak: 'app://ilkadim/assets/a.js', satir: 1 }), duzey).toBeNull();
    }
  });

  it('C-3: Electron düzey adı "error" da hata sayılır', () => {
    expect(konsolKaydi({ duzey: 'error', kaynak: 'app://ilkadim/assets/b.js', satir: 3 })).toStrictEqual({
      kaynak: 'b.js',
      satir: 3,
    });
  });

  it('C-4: parça, Windows yolu, boş ve bozuk kaynak; satır tamsayıya iner', () => {
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/assets/c.js#x?y', satir: 5 })?.kaynak).toBe('c.js');
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'C:\\Users\\Ali Veli\\x\\d.js', satir: 1 })?.kaynak).toBe('d.js');
    expect(konsolKaydi({ duzey: 'hata', kaynak: '', satir: 0 })).toStrictEqual({ kaynak: '', satir: 0 });
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/', satir: 2 })?.kaynak).toBe('');
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/e.js', satir: Number.NaN })?.satir).toBe(0);
    expect(konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/e.js', satir: 7.9 })?.satir).toBe(7);
  });

  it('C-5: dönüşte ileti metni alanı yok (yalnız kaynak ve satir)', () => {
    const kayit = konsolKaydi({ duzey: 'hata', kaynak: 'app://ilkadim/assets/f.js', satir: 9 });
    expect(Object.keys(kayit ?? {}).sort()).toEqual(['kaynak', 'satir']);
  });
});

// Y7-1 kartı A5, G15: yeni pencere isteğinde önce `dosyaAdresiKarari` sorulur.
describe('pencereKurallariniKur yeni pencere isteği', () => {
  const KOK = 'http://127.0.0.1:54491';
  const IMZALI = `${KOK}/storage/v1/object/sign/documents/a.pdf?token=x`;

  type Yanit = { action: 'allow' | 'deny'; outlivesOpener?: boolean; overrideBrowserWindowOptions?: unknown };
  let acIsleyici: (ayrinti: { url: string }) => Yanit;
  let icerik: { downloadURL: ReturnType<typeof vi.fn>; on: () => void; setWindowOpenHandler: (i: typeof acIsleyici) => void };
  let dosyaAc: ReturnType<typeof vi.fn<(url: string, pencere: unknown) => void>>;
  let kokenler: string[];
  let satirlar: string[];

  beforeEach(() => {
    uygulamaOlaylari.clear();
    openExternal.mockReset().mockResolvedValue(undefined);
    dosyaAc = vi.fn<(url: string, pencere: unknown) => void>();
    kokenler = [KOK];
    satirlar = [];
    const yaz = (d: string, o: string, a?: unknown): void => void satirlar.push(JSON.stringify([d, o, a]));
    const gunluk: Gunluk = { bilgi: (o, a) => yaz('bilgi', o, a), uyari: (o, a) => yaz('uyari', o, a), hata: (o) => yaz('hata', o) };
    pencereKurallariniKur({
      gunluk,
      paketli: true,
      onyuklemeYolu: 'C:\\uygulama\\onyukleme.cjs',
      surum: '0.0.1',
      apiKokenleri: () => kokenler,
      dosyaAc,
    });
    icerik = {
      downloadURL: vi.fn(),
      on: () => undefined,
      setWindowOpenHandler: (i) => {
        acIsleyici = i;
      },
    };
    uygulamaOlaylari.get('web-contents-created')?.({}, icerik);
  });

  it('W-1: karar ac → dosyaAc adresle ve pencereyle çağrılır, pencere açılmaz', () => {
    expect(acIsleyici({ url: IMZALI })).toEqual({ action: 'deny' });
    expect(dosyaAc).toHaveBeenCalledTimes(1);
    expect(dosyaAc).toHaveBeenCalledWith(IMZALI, SAHTE_PENCERE);
    expect(icerik.downloadURL).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('W-2: karar indir → içeriğin indirme çağrısı yapılır, pencere açılmaz', () => {
    const url = `${IMZALI}&download=a.pdf`;
    expect(acIsleyici({ url })).toEqual({ action: 'deny' });
    expect(icerik.downloadURL).toHaveBeenCalledWith(url);
    expect(dosyaAc).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('W-3: köken listesi her istekte yeniden okunur (arka uç hazır olmadan boş → engel)', () => {
    kokenler = [];
    expect(acIsleyici({ url: IMZALI })).toEqual({ action: 'deny' });
    expect(dosyaAc).not.toHaveBeenCalled();
    expect(satirlar).toEqual([JSON.stringify(['uyari', 'baglanti-engellendi', { sema: 'http:' }])]);
  });

  it('W-4: karar null → bugünkü akış: uygulama adresi pencere açar, https dışarı gider, öbürü engellenir', () => {
    const uygulama = acIsleyici({ url: 'app://ilkadim/children/1' });
    expect(uygulama.action).toBe('allow');
    expect(uygulama.overrideBrowserWindowOptions).toEqual(
      pencereSecenekleri({ paketli: true, onyuklemeYolu: 'C:\\uygulama\\onyukleme.cjs', surum: '0.0.1', baslik: 'İLK ADIM' }),
    );
    expect(acIsleyici({ url: 'https://ornek.test/a' })).toEqual({ action: 'deny' });
    expect(openExternal).toHaveBeenCalledWith('https://ornek.test/a');
    expect(acIsleyici({ url: `${KOK}/rest/v1/children` })).toEqual({ action: 'deny' });
    expect(dosyaAc).not.toHaveBeenCalled();
    expect(icerik.downloadURL).not.toHaveBeenCalled();
  });

  it('W-6 (Y7-4 G6): sayfadan açılan pencere açandan uzun yaşamaz', () => {
    expect(acIsleyici({ url: 'app://ilkadim/classes' }).outlivesOpener).toBe(false);
  });

  it('W-5: günlüğe adres yazılmaz', () => {
    acIsleyici({ url: IMZALI });
    acIsleyici({ url: `${IMZALI}&download=a.pdf` });
    for (const satir of satirlar) {
      expect(satir).not.toContain('token');
      expect(satir).not.toContain('a.pdf');
    }
  });
});

// Y7-4 kartı P2, K-Y7-21 (a): tam ekran yalnız Sahne penceresinde, F11 ile açılır / kapanır, Esc ile kapanır.
const SAHNE_ADRESI = `app://ilkadim${SAHNE_YOLU_ONEKI}3f0c9a52-0000-4000-8000-000000000001`;
const SAHNE_DISI_ADRESLER = [
  'app://ilkadim/classes',
  'app://ilkadim/lottery',
  'app://ilkadim/lottery/draw',
  'app://ilkadim/lottery/sahnesi/1',
  'app://ilkadim/lottery/sahne/../draw',
  'app://ilkadim/children?donus=/lottery/sahne/1',
  'app://ilkadim/children#/lottery/sahne/1',
  'app://baska/lottery/sahne/1',
  'https://ilkadim/lottery/sahne/1',
  'https://ornek.test/lottery/sahne/1',
  '/lottery/sahne/1',
  '',
];

describe('sahneAdresiMi', () => {
  it('S-1: önek /lottery/sahne/; uygulama kökenindeki Sahne adresi (sorgu ve parçayla da) kabul edilir', () => {
    expect(SAHNE_YOLU_ONEKI).toBe('/lottery/sahne/');
    for (const adres of [SAHNE_ADRESI, `${SAHNE_ADRESI}?a=1`, `${SAHNE_ADRESI}#b`]) {
      expect(sahneAdresiMi(adres), adres).toBe(true);
    }
  });

  it('S-2: başka uygulama adresi, başka köken, dış adres ve bozuk metin reddedilir', () => {
    for (const adres of SAHNE_DISI_ADRESLER) expect(sahneAdresiMi(adres), adres).toBe(false);
  });
});

describe('tamEkranKarari', () => {
  const F11 = { tus: 'F11', tur: 'keyDown', adres: SAHNE_ADRESI, tamEkran: false };

  it('T-1: Sahne adresinde F11 tam ekranı açar, tam ekrandayken kapatır', () => {
    expect(tamEkranKarari(F11)).toBe('ac');
    expect(tamEkranKarari({ ...F11, tamEkran: true })).toBe('kapat');
  });

  it('T-2: Esc yalnız tam ekrandayken kapatır', () => {
    expect(tamEkranKarari({ ...F11, tus: 'Escape', tamEkran: true })).toBe('kapat');
    expect(tamEkranKarari({ ...F11, tus: 'Escape' })).toBe('yok');
  });

  it('T-3: tuşun bırakılması ve başka tuşlar → yok', () => {
    for (const tamEkran of [false, true]) {
      for (const tus of ['F11', 'Escape']) expect(tamEkranKarari({ ...F11, tus, tur: 'keyUp', tamEkran })).toBe('yok');
      for (const tus of ['F5', 'F10', 'Enter', ' ', 'f']) expect(tamEkranKarari({ ...F11, tus, tamEkran }), tus).toBe('yok');
    }
  });

  it('T-4: Sahne dışındaki adreslerde F11 ve Esc → yok', () => {
    for (const adres of SAHNE_DISI_ADRESLER) {
      for (const tamEkran of [false, true]) {
        for (const tus of ['F11', 'Escape']) expect(tamEkranKarari({ ...F11, tus, adres, tamEkran }), adres).toBe('yok');
      }
    }
  });
});

// Y7-4 kartı K-Y7-21 (a): tuş, sayfadan açılan pencerenin `before-input-event` olayında yakalanır.
describe('sayfadan açılan pencerede tam ekran tuşları', () => {
  type Isleyici = (...girdi: never[]) => void;

  class SahteIcerik {
    isleyiciler = new Map<string, Isleyici[]>();
    adres = '';
    on(olay: string, isleyici: Isleyici): void {
      this.isleyiciler.set(olay, [...(this.isleyiciler.get(olay) ?? []), isleyici]);
    }
    yay(olay: string, ...girdi: unknown[]): void {
      for (const isleyici of this.isleyiciler.get(olay) ?? []) (isleyici as (...g: unknown[]) => void)(...girdi);
    }
    setWindowOpenHandler(): void {}
    getURL(): string {
      return this.adres;
    }
  }

  class SahtePencere {
    webContents = new SahteIcerik();
    tamEkranCagrilari: boolean[] = [];
    once(): void {}
    getSize(): number[] {
      return [1280, 800];
    }
    getContentSize(): number[] {
      return [1264, 761];
    }
    setMinimumSize(): void {}
    isFullScreen(): boolean {
      return this.tamEkranCagrilari.at(-1) ?? false;
    }
    setFullScreen(acik: boolean): void {
      this.tamEkranCagrilari.push(acik);
    }
  }

  let anaIcerik: SahteIcerik;

  function icerikDogdu(icerik: SahteIcerik): void {
    uygulamaOlaylari.get('web-contents-created')?.({}, icerik);
  }
  function sayfadanAc(acan: SahteIcerik, adres = 'app://ilkadim/classes'): SahtePencere {
    const pencere = new SahtePencere();
    pencere.webContents.adres = adres;
    icerikDogdu(pencere.webContents);
    acan.yay('did-create-window', pencere, {});
    return pencere;
  }
  function tusaBas(pencere: SahtePencere, tus: { key: string; type?: string; isAutoRepeat?: boolean }): boolean {
    let engellendi = false;
    const olay = { preventDefault: () => void (engellendi = true) };
    pencere.webContents.yay('before-input-event', olay, { type: 'keyDown', isAutoRepeat: false, ...tus });
    return engellendi;
  }

  beforeEach(() => {
    uygulamaOlaylari.clear();
    const bos = (): void => undefined;
    pencereKurallariniKur({
      gunluk: { bilgi: bos, uyari: bos, hata: bos },
      paketli: true,
      onyuklemeYolu: 'C:\\uygulama\\onyukleme.cjs',
      surum: '0.0.1',
      apiKokenleri: () => [],
      dosyaAc: bos,
    });
    anaIcerik = new SahteIcerik();
    icerikDogdu(anaIcerik);
  });

  it('P-1: Sahne penceresinde F11 açar ve kapatır, Esc kapatır; olay sayfaya geçmez', () => {
    const sahne = sayfadanAc(anaIcerik, SAHNE_ADRESI);
    expect(tusaBas(sahne, { key: 'F11' })).toBe(true);
    expect(tusaBas(sahne, { key: 'F11' })).toBe(true);
    expect(tusaBas(sahne, { key: 'F11' })).toBe(true);
    expect(tusaBas(sahne, { key: 'Escape' })).toBe(true);
    expect(sahne.tamEkranCagrilari).toEqual([true, false, true, false]);
  });

  it('P-2: karar yok ise olay sayfaya geçer, tam ekran değişmez', () => {
    const sahne = sayfadanAc(anaIcerik, SAHNE_ADRESI);
    expect(tusaBas(sahne, { key: 'Escape' })).toBe(false);
    expect(tusaBas(sahne, { key: 'F11', type: 'keyUp' })).toBe(false);
    const baska = sayfadanAc(anaIcerik);
    expect(tusaBas(baska, { key: 'F11' })).toBe(false);
    expect([...sahne.tamEkranCagrilari, ...baska.tamEkranCagrilari]).toEqual([]);
  });

  it('P-3: basılı tutulan F11 tam ekranı bir kez değiştirir', () => {
    const sahne = sayfadanAc(anaIcerik, SAHNE_ADRESI);
    tusaBas(sahne, { key: 'F11' });
    expect(tusaBas(sahne, { key: 'F11', isAutoRepeat: true })).toBe(true);
    expect(sahne.tamEkranCagrilari).toEqual([true]);
  });

  it('P-4: sayfadan açılmamış içerikte (ana pencere) tuş dinleyicisi yok', () => {
    expect(anaIcerik.isleyiciler.has('did-create-window')).toBe(true);
    expect(anaIcerik.isleyiciler.has('before-input-event')).toBe(false);
  });
});

describe('EN_AZ_ICERIK', () => {
  it('1024 × 640', () => {
    expect(EN_AZ_ICERIK).toEqual({ genislik: 1024, yukseklik: 640 });
  });
});
