// Yedek köprüsü (Y8-3 kartı A1, P2; YÇ-2, YÇ-3, YÇ-5): altı `invoke` kanalı, gönderen denetimi, kapalı devre, klasör
// penceresi ve kapanış çifti; ayrıca kilit köprüsündeki kurtarma anahtarını yenileme çifti. `electron`ın `ipcMain`i
// ve `dialog`u taklit edilir; işleyiciler kaydedildikleri kanal adıyla doğrudan çağrılır.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AcilisDurumu,
  YedekAlmaSonucu,
  YedekDurumu,
  YedekKlasoruSonucu,
} from '../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import type { KilitDurumu } from '../src/cekirdek/kilit/yonetici.ts';

type Isleyici = (olay: unknown, ham?: unknown) => Promise<unknown>;
const isleyiciler = new Map<string, Isleyici>();
const pencereSecimi = vi.fn<(...a: unknown[]) => Promise<{ canceled: boolean; filePaths: string[] }>>();

vi.mock('electron', () => ({
  ipcMain: {
    handle: (kanal: string, isleyici: Isleyici) => {
      isleyiciler.set(kanal, isleyici);
    },
    on: () => undefined,
  },
  dialog: { showOpenDialog: (...a: unknown[]) => pencereSecimi(...a) },
  BrowserWindow: { fromWebContents: () => null },
}));

const { KANALLAR } = await import('../src/ana/kopru-kanallari.ts');
const { yedekKoprusunuBagla } = await import('../src/ana/kopruler/yedek.ts');
const { kilitKoprusunuBagla } = await import('../src/ana/kopruler/kilit.ts');
const { ANA_MESAJLAR } = await import('../src/mesajlar/ana.ts');

// Test yolları: gerçek bir klasöre işaret etmez; yalnız günlükte ve yanıtta aranır.
const SECILEN = 'C:\\GizliKlasor\\Okul Yedekleri';
const SAYFA_YOLU = 'D:\\SayfaninYolu';
const DURUM: YedekDurumu = {
  hedef: SECILEN,
  sonYedek: { tarih: '2026-12-17T10:00:00.000Z', bayt: 1234 },
  sonKopya: '2026-12-17T10:00:05.000Z',
  kopyaBekliyor: false,
  suren: null,
  uyari: null,
  sonHata: null,
};
const ALINDI: YedekAlmaSonucu = { tamam: true, kopya: 'tamam' };

function olay(url: string, anaCerceve = true): unknown {
  const cerceve = { url };
  return { senderFrame: cerceve, sender: { mainFrame: anaCerceve ? cerceve : { url } } };
}
const UYGUN = olay('app://ilkadim/index.html');
const YABANCILAR = [
  olay('https://ornek.com/'),
  olay('app://baska/index.html'),
  olay('app://ilkadim/index.html', false),
  { senderFrame: null, sender: { mainFrame: null } },
];

function sahteGunluk(): Gunluk & { satirlar: Array<[string, string, unknown, unknown]> } {
  const satirlar: Array<[string, string, unknown, unknown]> = [];
  return {
    satirlar,
    bilgi: (o, a) => void satirlar.push(['bilgi', o, undefined, a]),
    uyari: (o, a) => void satirlar.push(['uyari', o, undefined, a]),
    hata: (o, h, a) => void satirlar.push(['hata', o, h, a]),
  };
}

function sahteArkaUc(kilit: KilitDurumu) {
  return {
    kilit: { durum: vi.fn(() => kilit) },
    yedek: {
      durum: vi.fn((): YedekDurumu => DURUM),
      al: vi.fn<(neden: string) => Promise<YedekAlmaSonucu>>(async () => ALINDI),
      klasorSec: vi.fn<(yol: string) => Promise<YedekKlasoruSonucu>>(async () => ({ durum: 'secildi' })),
      ertele: vi.fn(() => true),
    },
  };
}

let gunluk: ReturnType<typeof sahteGunluk>;
let arkaUc: ReturnType<typeof sahteArkaUc> | null;
let acilis: AcilisDurumu;
let kapat: ReturnType<typeof vi.fn<() => void>>;
let yenile: ReturnType<typeof vi.fn<() => void>>;

function cagir(kanal: string, ham?: unknown, o: unknown = UYGUN): Promise<unknown> {
  const isleyici = isleyiciler.get(kanal);
  if (isleyici === undefined) throw new Error(`${kanal} bağlanmadı`);
  return isleyici(o, ham);
}

const YEDEK_KANALLARI = [
  'yedekDurumu',
  'yedekAl',
  'yedekKlasoruSec',
  'yedekKlasorunuErtele',
  'yedeklemedenKapat',
  'kapanisYedeginiYenile',
] as const;

/** Kilit isteyen dört kanal da kapalı devre yanıtı verir. */
async function kapaliDevre(o: unknown = UYGUN, ham?: unknown): Promise<void> {
  expect(await cagir(KANALLAR.yedekDurumu, ham, o)).toBeNull();
  expect(await cagir(KANALLAR.yedekAl, ham, o)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
  expect(await cagir(KANALLAR.yedekKlasoruSec, ham, o)).toStrictEqual({ durum: 'hata', neden: 'bilinmeyen' });
  expect(await cagir(KANALLAR.yedekKlasorunuErtele, ham, o)).toBe(false);
}

function yoneticiCagrilmadi(): void {
  expect(arkaUc?.yedek.durum).not.toHaveBeenCalled();
  expect(arkaUc?.yedek.al).not.toHaveBeenCalled();
  expect(arkaUc?.yedek.klasorSec).not.toHaveBeenCalled();
  expect(arkaUc?.yedek.ertele).not.toHaveBeenCalled();
  expect(pencereSecimi).not.toHaveBeenCalled();
}

function gunlukteYolYok(): void {
  const metin = JSON.stringify(gunluk.satirlar, (_a, d: unknown) => (d instanceof Error ? `${d.name}:${d.message}` : d));
  for (const parca of ['GizliKlasor', 'Okul Yedekleri', 'SayfaninYolu']) expect(metin).not.toContain(parca);
}

beforeEach(() => {
  isleyiciler.clear();
  pencereSecimi.mockReset();
  pencereSecimi.mockResolvedValue({ canceled: false, filePaths: [SECILEN] });
  gunluk = sahteGunluk();
  arkaUc = null;
  acilis = { asama: 'hazir', donus: null };
  kapat = vi.fn<() => void>();
  yenile = vi.fn<() => void>();
  yedekKoprusunuBagla({
    gunluk,
    arkaUcAl: () => arkaUc,
    acilisDurumu: () => acilis,
    yedeklemedenKapat: kapat,
    kapanisYedeginiYenile: yenile,
  });
});

describe('yedek köprüsü', () => {
  it('YÇ-1: kanal adları kartla birebir, altısı bağlanır, kanal kümesi 41', () => {
    expect(KANALLAR.yedekDurumu).toBe('ilkadim:yedek-durumu');
    expect(KANALLAR.yedekAl).toBe('ilkadim:yedek-al');
    expect(KANALLAR.yedekKlasoruSec).toBe('ilkadim:yedek-klasoru-sec');
    expect(KANALLAR.yedekKlasorunuErtele).toBe('ilkadim:yedek-klasorunu-ertele');
    expect(KANALLAR.yedeklemedenKapat).toBe('ilkadim:yedeklemeden-kapat');
    expect(KANALLAR.kapanisYedeginiYenile).toBe('ilkadim:kapanis-yedegini-yenile');
    expect(KANALLAR.kurtarmaYenilemeHazirla).toBe('ilkadim:kurtarma-yenileme-hazirla');
    expect(KANALLAR.kurtarmaYenilemeOnayla).toBe('ilkadim:kurtarma-yenileme-onayla');
    expect(Object.keys(KANALLAR)).toHaveLength(41);
    expect([...isleyiciler.keys()].sort()).toEqual(YEDEK_KANALLARI.map((k) => KANALLAR[k]).sort());
  });

  it('kilit açıkken: durum, elle yedek ve erteleme yalnız kendi işini çağırır', async () => {
    arkaUc = sahteArkaUc('acik');
    expect(await cagir(KANALLAR.yedekDurumu)).toStrictEqual(DURUM);
    expect(await cagir(KANALLAR.yedekAl, 'gunluk')).toStrictEqual(ALINDI);
    expect(arkaUc.yedek.al.mock.calls).toEqual([['elle']]);
    expect(await cagir(KANALLAR.yedekKlasorunuErtele)).toBe(true);
    expect(arkaUc.yedek.ertele).toHaveBeenCalledTimes(1);
    expect(arkaUc.yedek.klasorSec).not.toHaveBeenCalled();
    expect(pencereSecimi).not.toHaveBeenCalled();
    expect(gunluk.satirlar).toEqual([]);
  });

  it('yanıt yalnız sözleşmedeki alanları taşır', async () => {
    arkaUc = sahteArkaUc('acik');
    arkaUc.yedek.durum.mockReturnValueOnce({
      ...DURUM,
      sonYedek: { ...DURUM.sonYedek, dosya: 'x.ilkyedek' },
      anahtar: 'gizli',
    } as unknown as YedekDurumu);
    expect(await cagir(KANALLAR.yedekDurumu)).toStrictEqual(DURUM);
    const bos: YedekDurumu = { ...DURUM, hedef: null, sonYedek: null, sonKopya: null, kopyaBekliyor: true, suren: 'kopya', uyari: 'klasor-yok', sonHata: 'yer-yok' };
    arkaUc.yedek.durum.mockReturnValueOnce({ ...bos, fazla: 1 } as unknown as YedekDurumu);
    expect(await cagir(KANALLAR.yedekDurumu)).toStrictEqual(bos);
    for (const kopya of ['tamam', 'olmadi', 'klasor-secilmedi'] as const) {
      arkaUc.yedek.al.mockResolvedValueOnce({ tamam: true, kopya, dosya: 'x' } as unknown as YedekAlmaSonucu);
      expect(await cagir(KANALLAR.yedekAl)).toStrictEqual({ tamam: true, kopya });
    }
    for (const hata of ['yer-yok', 'klasor-yok', 'dogrulama', 'iptal', 'bilinmeyen'] as const) {
      arkaUc.yedek.al.mockResolvedValueOnce({ tamam: false, hata, ayrinti: 'x' } as unknown as YedekAlmaSonucu);
      expect(await cagir(KANALLAR.yedekAl)).toStrictEqual({ tamam: false, hata });
    }
    for (const sonuc of [
      { durum: 'secildi' },
      { durum: 'hata', neden: 'yazilamiyor' },
      { durum: 'hata', neden: 'uygun-degil' },
      { durum: 'hata', neden: 'bilinmeyen' },
    ] as const) {
      arkaUc.yedek.klasorSec.mockResolvedValueOnce({ ...sonuc, yol: SECILEN } as unknown as YedekKlasoruSonucu);
      expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual(sonuc);
    }
  });

  it('YÇ-2: arka uç yokken dört kanal kapalı devre', async () => {
    await kapaliDevre();
    expect(pencereSecimi).not.toHaveBeenCalled();
  });

  for (const kilit of ['kilitli', 'parola-yok', 'bozuk'] as const) {
    it(`YÇ-2: uygulama kilidi ${kilit} iken dört kanal kapalı devre, yönetici ve klasör penceresi hiç çağrılmaz`, async () => {
      arkaUc = sahteArkaUc(kilit);
      await kapaliDevre();
      yoneticiCagrilmadi();
    });
  }

  it('YÇ-2: yabancı gönderen (başka köken, alt çerçeve, çerçevesiz) reddedilir: kapalı devre, günlükte reddedildi', async () => {
    arkaUc = sahteArkaUc('acik');
    for (const o of YABANCILAR) await kapaliDevre(o);
    yoneticiCagrilmadi();
    expect(gunluk.satirlar).toEqual(
      YABANCILAR.flatMap(() =>
        ['yedek-durumu-kopru', 'yedek-al-kopru', 'yedek-klasoru-sec-kopru', 'yedek-ertele-kopru'].map((o) => [
          'uyari', o, undefined, { durum: 'reddedildi' },
        ]),
      ),
    );
  });

  it('yönetici hata fırlatırsa kapalı devre; günlüğe yalnız olay adı ve durum', async () => {
    arkaUc = sahteArkaUc('acik');
    const patla = (): never => {
      throw new Error(SECILEN);
    };
    arkaUc.yedek.durum.mockImplementation(patla);
    arkaUc.yedek.al.mockImplementation(async () => patla());
    arkaUc.yedek.klasorSec.mockImplementation(async () => patla());
    arkaUc.yedek.ertele.mockImplementation(patla);
    await kapaliDevre();
    expect(gunluk.satirlar).toEqual(
      ['yedek-durumu-kopru', 'yedek-al-kopru', 'yedek-klasoru-sec-kopru', 'yedek-ertele-kopru'].map((o) => [
        'hata', o, undefined, { durum: 'hata' },
      ]),
    );
    gunlukteYolYok();
  });
});

describe('klasör penceresi', () => {
  it('yalnız klasör seçilir, yeni klasör açılabilir; başlık ve düğme ana süreç metinlerinden', async () => {
    arkaUc = sahteArkaUc('acik');
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'secildi' });
    expect(pencereSecimi).toHaveBeenCalledTimes(1);
    const secenekler = pencereSecimi.mock.calls[0]?.at(-1) as { properties: string[]; title: string; buttonLabel: string };
    expect([...secenekler.properties].sort()).toEqual(['createDirectory', 'openDirectory']);
    expect(secenekler.title).toBe(ANA_MESAJLAR.yedek.klasorBaslik);
    expect(secenekler.buttonLabel).toBe(ANA_MESAJLAR.yedek.klasorDugme);
    expect(arkaUc.yedek.klasorSec.mock.calls).toEqual([[SECILEN]]);
  });

  it('YÇ-3: arayüzden gelen yol yok sayılır; yöneticiye yalnız pencerede seçilen yol gider', async () => {
    arkaUc = sahteArkaUc('acik');
    for (const ham of [SAYFA_YOLU, { yol: SAYFA_YOLU }, [SAYFA_YOLU]]) {
      expect(await cagir(KANALLAR.yedekKlasoruSec, ham)).toStrictEqual({ durum: 'secildi' });
    }
    expect(arkaUc.yedek.klasorSec.mock.calls).toEqual([[SECILEN], [SECILEN], [SECILEN]]);
    // Pencereye de sayfanın yolu verilmez.
    expect(JSON.stringify(pencereSecimi.mock.calls)).not.toContain('SayfaninYolu');
  });

  it('YÇ-3: vazgeçilen ya da boş seçim yöneticiye gitmez', async () => {
    arkaUc = sahteArkaUc('acik');
    pencereSecimi.mockResolvedValueOnce({ canceled: true, filePaths: [] });
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'vazgecildi' });
    pencereSecimi.mockResolvedValueOnce({ canceled: false, filePaths: [] });
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'vazgecildi' });
    pencereSecimi.mockResolvedValueOnce({ canceled: false, filePaths: [''] });
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'vazgecildi' });
    expect(arkaUc.yedek.klasorSec).not.toHaveBeenCalled();
  });

  it('aynı anda tek pencere: pencere açıkken ikinci istek pencere açmaz, vazgeçilmiş sayılır', async () => {
    arkaUc = sahteArkaUc('acik');
    let bitir: (d: { canceled: boolean; filePaths: string[] }) => void = () => undefined;
    pencereSecimi.mockReturnValueOnce(new Promise((coz) => (bitir = coz)));
    const ilk = cagir(KANALLAR.yedekKlasoruSec);
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'vazgecildi' });
    bitir({ canceled: false, filePaths: [SECILEN] });
    expect(await ilk).toStrictEqual({ durum: 'secildi' });
    expect(pencereSecimi).toHaveBeenCalledTimes(1);
    // Pencere kapandıktan sonra yeni istek yeniden açar.
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'secildi' });
    expect(pencereSecimi).toHaveBeenCalledTimes(2);
  });

  it('YÇ-2: pencere açıkken program kilitlenirse ya da arka uç kapanırsa seçim uygulanmaz, kapalı devre', async () => {
    for (const degis of ['kilitli', 'bozuk', 'arka-uc-yok'] as const) {
      const kaynak = sahteArkaUc('acik');
      arkaUc = kaynak;
      let bitir: (d: { canceled: boolean; filePaths: string[] }) => void = () => undefined;
      pencereSecimi.mockReturnValueOnce(new Promise((coz) => (bitir = coz)));
      const istek = cagir(KANALLAR.yedekKlasoruSec);
      if (degis === 'arka-uc-yok') arkaUc = null;
      else kaynak.kilit.durum.mockReturnValue(degis);
      bitir({ canceled: false, filePaths: [SECILEN] });
      expect(await istek).toStrictEqual({ durum: 'hata', neden: 'bilinmeyen' });
      expect(kaynak.yedek.klasorSec).not.toHaveBeenCalled();
    }
    gunlukteYolYok();
  });

  it('YÇ-3: pencere ya da yönetici hata verirse yol günlüğe yazılmaz; sonraki istek yine pencere açar', async () => {
    arkaUc = sahteArkaUc('acik');
    pencereSecimi.mockRejectedValueOnce(new Error(SECILEN));
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'hata', neden: 'bilinmeyen' });
    arkaUc.yedek.klasorSec.mockRejectedValueOnce(Object.assign(new Error(SECILEN), { path: SECILEN }));
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'hata', neden: 'bilinmeyen' });
    expect(await cagir(KANALLAR.yedekKlasoruSec)).toStrictEqual({ durum: 'secildi' });
    expect(pencereSecimi).toHaveBeenCalledTimes(3);
    expect(gunluk.satirlar).toHaveLength(2);
    gunlukteYolYok();
  });

  it('YÇ-3: klasör yolu yalnız durumun hedef alanında sayfaya gider', async () => {
    arkaUc = sahteArkaUc('acik');
    const yanitlar = [
      await cagir(KANALLAR.yedekAl),
      await cagir(KANALLAR.yedekKlasoruSec),
      await cagir(KANALLAR.yedekKlasorunuErtele),
    ];
    expect(JSON.stringify(yanitlar)).not.toContain('GizliKlasor');
    expect(((await cagir(KANALLAR.yedekDurumu)) as YedekDurumu).hedef).toBe(SECILEN);
    gunlukteYolYok();
  });
});

describe('kapanış çifti', () => {
  const KAPANIS_DISI: AcilisDurumu[] = [
    { asama: 'aciliyor', ilkKurulum: false, yuzde: 50 },
    { asama: 'sir-kurtarma', beklemeSn: 0 },
    { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: false },
    { asama: 'kurulum-gerekli' },
    { asama: 'parola-belirle' },
    { asama: 'yedek-klasoru' },
    { asama: 'kilitli', beklemeSn: 0 },
    { asama: 'kilit-bozuk' },
    { asama: 'hazir', donus: null },
    { asama: 'geri-yukleme', giris: 'ayar' },
    { asama: 'geri-yukleniyor', adim: 'guvenlik-yedegi' },
    { asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'guvenlik-yedegi' } },
    { asama: 'kopya-kapatiliyor', adim: null, hata: 'klasor-yok' },
    { asama: 'kopya-kapali', tarih: null },
  ];

  it('YÇ-5: kapaniyor dışındaki her aşamada iki kanal da hiçbir şey yapmaz', async () => {
    arkaUc = sahteArkaUc('acik');
    for (const d of KAPANIS_DISI) {
      acilis = d;
      expect(await cagir(KANALLAR.yedeklemedenKapat)).toBeUndefined();
      expect(await cagir(KANALLAR.kapanisYedeginiYenile)).toBeUndefined();
    }
    expect(kapat).not.toHaveBeenCalled();
    expect(yenile).not.toHaveBeenCalled();
    yoneticiCagrilmadi();
  });

  it('YÇ-5: kapaniyor aşamasında "Yedeklemeden kapat" her zaman, "Yeniden dene" yalnız hata varken çalışır', async () => {
    arkaUc = sahteArkaUc('kilitli');
    acilis = { asama: 'kapaniyor', adim: 'dokum', hata: null };
    expect(await cagir(KANALLAR.kapanisYedeginiYenile)).toBeUndefined();
    expect(yenile).not.toHaveBeenCalled();
    expect(await cagir(KANALLAR.yedeklemedenKapat)).toBeUndefined();
    expect(kapat).toHaveBeenCalledTimes(1);
    acilis = { asama: 'kapaniyor', adim: null, hata: 'yer-yok' };
    expect(await cagir(KANALLAR.kapanisYedeginiYenile)).toBeUndefined();
    expect(yenile).toHaveBeenCalledTimes(1);
    expect(await cagir(KANALLAR.yedeklemedenKapat)).toBeUndefined();
    expect(kapat).toHaveBeenCalledTimes(2);
  });

  it('YÇ-5: kapaniyor aşamasında arka uç yokken ya da kilit açık değilken de "Yedeklemeden kapat" çalışır', async () => {
    acilis = { asama: 'kapaniyor', adim: null, hata: 'bilinmeyen' };
    expect(await cagir(KANALLAR.yedeklemedenKapat)).toBeUndefined();
    arkaUc = sahteArkaUc('bozuk');
    expect(await cagir(KANALLAR.yedeklemedenKapat)).toBeUndefined();
    expect(kapat).toHaveBeenCalledTimes(2);
  });

  it('YÇ-5: yabancı gönderen kapaniyor aşamasında da reddedilir', async () => {
    acilis = { asama: 'kapaniyor', adim: null, hata: 'yer-yok' };
    for (const o of YABANCILAR) {
      expect(await cagir(KANALLAR.yedeklemedenKapat, undefined, o)).toBeUndefined();
      expect(await cagir(KANALLAR.kapanisYedeginiYenile, undefined, o)).toBeUndefined();
    }
    expect(kapat).not.toHaveBeenCalled();
    expect(yenile).not.toHaveBeenCalled();
    expect(gunluk.satirlar).toEqual(
      YABANCILAR.flatMap(() =>
        ['yedeklemeden-kapat-kopru', 'kapanis-yedegi-yenile-kopru'].map((o) => ['uyari', o, undefined, { durum: 'reddedildi' }]),
      ),
    );
  });
});

describe('kurtarma anahtarını yenileme (kilit köprüsü)', () => {
  const ANAHTAR = 'ABCD-EFGH-JKLM-NPQR-STUV-WXYZ';
  const PAROLA = 'ParolaGizli-123';

  function sahteKilit() {
    return {
      kurtarmaYenilemeHazirla: vi.fn<(p: unknown) => Promise<{ tamam: true; kurtarmaAnahtari: string }>>(async () => ({
        tamam: true,
        kurtarmaAnahtari: ANAHTAR,
      })),
      kurtarmaYenilemeOnayla: vi.fn(async () => true),
    };
  }
  let kilit: ReturnType<typeof sahteKilit> | null;
  let yenilendi: ReturnType<typeof vi.fn<() => Promise<void>>>;

  beforeEach(() => {
    isleyiciler.clear();
    kilit = null;
    yenilendi = vi.fn(async () => undefined);
    kilitKoprusunuBagla({
      gunluk,
      kilitAl: () => kilit as never,
      kilitle: async () => undefined,
      sirlariKurtar: async () => ({ tamam: true }),
      kilitAcildi: () => undefined,
      etkinlik: () => undefined,
      kurtarmaYenilendi: yenilendi,
    });
  });

  it('hazırlık anahtarı bir kez verir; onay başarılıysa yedek yöneticisine haber verilir', async () => {
    kilit = sahteKilit();
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA)).toStrictEqual({ tamam: true, kurtarmaAnahtari: ANAHTAR });
    expect(kilit.kurtarmaYenilemeHazirla.mock.calls).toEqual([[PAROLA]]);
    expect(yenilendi).not.toHaveBeenCalled();
    expect(await cagir(KANALLAR.kurtarmaYenilemeOnayla)).toBe(true);
    expect(yenilendi).toHaveBeenCalledTimes(1);
    const metin = JSON.stringify(gunluk.satirlar);
    expect(metin).not.toContain(PAROLA);
    expect(metin).not.toContain(ANAHTAR);
  });

  it('onay başarısızsa yedek yöneticisine haber verilmez', async () => {
    kilit = sahteKilit();
    kilit.kurtarmaYenilemeOnayla.mockResolvedValueOnce(false);
    expect(await cagir(KANALLAR.kurtarmaYenilemeOnayla)).toBe(false);
    expect(yenilendi).not.toHaveBeenCalled();
  });

  it('yanlış parola ve bekleme kilit kuralıyla döner; anahtar, parola günlüğe yazılmaz', async () => {
    kilit = sahteKilit();
    kilit.kurtarmaYenilemeHazirla.mockResolvedValueOnce({ tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 } as never);
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA)).toStrictEqual({
      tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0,
    });
    kilit.kurtarmaYenilemeHazirla.mockResolvedValueOnce({ tamam: false, hata: 'bekle', beklemeSn: 30 } as never);
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA)).toStrictEqual({ tamam: false, hata: 'bekle', beklemeSn: 30 });
    kilit.kurtarmaYenilemeHazirla.mockResolvedValueOnce({ tamam: false, hata: 'durum' } as never);
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(JSON.stringify(gunluk.satirlar)).not.toContain(PAROLA);
  });

  it('kapalı devre: arka uç yok, dize olmayan parola ya da yabancı gönderen', async () => {
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(await cagir(KANALLAR.kurtarmaYenilemeOnayla)).toBe(false);
    kilit = sahteKilit();
    expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, { parola: PAROLA })).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
    for (const o of YABANCILAR) {
      expect(await cagir(KANALLAR.kurtarmaYenilemeHazirla, PAROLA, o)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
      expect(await cagir(KANALLAR.kurtarmaYenilemeOnayla, undefined, o)).toBe(false);
    }
    expect(kilit.kurtarmaYenilemeHazirla).not.toHaveBeenCalled();
    expect(kilit.kurtarmaYenilemeOnayla).not.toHaveBeenCalled();
    expect(yenilendi).not.toHaveBeenCalled();
  });
});
