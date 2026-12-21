// Geri yükleme köprüsü (Y8-4 kartı A1, P2 iş 4; GK-3, GK-4): dokuz `invoke` kanalı, gönderen denetimi, aşama kapısı,
// girdi denetimi ve dosya penceresi. `electron`ın `ipcMain`i ve `dialog`u taklit edilir; işleyiciler kaydedildikleri
// kanal adıyla doğrudan çağrılır. Akış (durum makinesi) taklittir.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcilisDurumu, GeriYuklemeOzeti, GeriYuklemeSinamasi } from '../../../packages/shared/src/masaustu-kopru.js';
import type { GeriYuklemeAkisi } from '../src/ana/geri-yukleme-akisi.ts';

type Isleyici = (olay: unknown, ham?: unknown) => Promise<unknown>;
const isleyiciler = new Map<string, Isleyici>();
const pencereSecimi = vi.fn<(...a: unknown[]) => Promise<{ canceled: boolean; filePaths: string[] }>>();

vi.mock('electron', () => ({
  ipcMain: {
    handle: (kanal: string, isleyici: Isleyici) => {
      isleyiciler.set(kanal, isleyici);
    },
  },
  dialog: { showOpenDialog: (...a: unknown[]) => pencereSecimi(...a) },
  BrowserWindow: { fromWebContents: () => null },
}));

const { KANALLAR } = await import('../src/ana/kopru-kanallari.ts');
const { geriYuklemeKoprusunuBagla } = await import('../src/ana/kopruler/geri-yukleme.ts');
const { ANA_MESAJLAR } = await import('../src/mesajlar/ana.ts');

// Test yolu: gerçek bir dosyaya işaret etmez; yalnız günlükte ve yanıtta aranır.
const SECILEN = 'C:\\GizliKlasor\\Okul Yedekleri\\ILKADIM-2026-12-16-210000-elle.ilkyedek';
const SIR = 'uydurma-parola-1';
const KIMLIK = '3f0c1d52-6a7b-4c8d-9e0f-112233445566';
const YEDEK = { kimlik: KIMLIK, tarih: '2026-12-16T18:00:00.000Z', neden: 'elle', bayt: 42, yer: 'secilen' } as const;
const OZET: GeriYuklemeOzeti = {
  yedekTarihi: '2026-12-16T18:00:00.000Z',
  sonDegisiklik: null,
  sonYedek: null,
  okulVar: true,
  baskaKurulum: false,
  parolaDegisir: true,
  guvenlikYedegi: true,
};

function olay(url: string, anaCerceve = true): unknown {
  const cerceve = { url };
  return { senderFrame: cerceve, sender: { mainFrame: anaCerceve ? cerceve : { url } } };
}
const UYGUN = olay('app://ilkadim/acilis.html');
const YABANCILAR = [
  olay('https://ornek.com/'),
  olay('app://baska/acilis.html'),
  olay('app://ilkadim/acilis.html', false),
  { senderFrame: null, sender: { mainFrame: null } },
];

const KANAL_ADLARI = [
  'geriYuklemeyeGec',
  'geriYuklemeListesi',
  'geriYuklemeDosyasiSec',
  'geriYuklemeSina',
  'geriYuklemeBaslat',
  'geriYuklemedenCik',
  'oncekiVeriyeDon',
  'kopyayiKapat',
  'kopyaKapatmaYaniti',
] as const;
type KanalAdi = (typeof KANAL_ADLARI)[number];

const GECERLI_GIRDI: Partial<Record<KanalAdi, unknown>> = {
  geriYuklemeSina: { kimlik: KIMLIK, anahtar: { tur: 'parola', sir: SIR } },
  kopyaKapatmaYaniti: 'yinele',
};
const KAPALI: Record<KanalAdi, unknown> = {
  geriYuklemeyeGec: false,
  geriYuklemeListesi: null,
  geriYuklemeDosyasiSec: { durum: 'hata', neden: 'okunamadi' },
  geriYuklemeSina: { tamam: false, hata: 'okunamadi' },
  geriYuklemeBaslat: false,
  geriYuklemedenCik: undefined,
  oncekiVeriyeDon: false,
  kopyayiKapat: { basladi: false, neden: 'bilinmeyen' },
  kopyaKapatmaYaniti: undefined,
};

function sahteAkis() {
  return {
    gec: vi.fn(async () => true),
    listele: vi.fn<GeriYuklemeAkisi['listele']>(async () => ({ yedekler: [YEDEK], klasorOkunamadi: false })),
    dosyaEkle: vi.fn<GeriYuklemeAkisi['dosyaEkle']>(async () => ({ durum: 'secildi', yedek: YEDEK })),
    sina: vi.fn<GeriYuklemeAkisi['sina']>(async () => ({ tamam: true, ozet: OZET })),
    baslat: vi.fn(() => true),
    cik: vi.fn<() => void>(),
    oncekiVeriyeDon: vi.fn(async () => true),
    kopyayiKapat: vi.fn<GeriYuklemeAkisi['kopyayiKapat']>(async () => ({ basladi: true })),
    kapatmaYaniti: vi.fn<(y: 'yinele' | 'vazgec') => void>(),
  };
}

let akis: ReturnType<typeof sahteAkis>;
let acilis: AcilisDurumu;
let kilitAcik: boolean;
let satirlar: unknown[][];

function cagir(ad: KanalAdi, ham: unknown = GECERLI_GIRDI[ad], o: unknown = UYGUN): Promise<unknown> {
  const isleyici = isleyiciler.get(KANALLAR[ad]);
  if (isleyici === undefined) throw new Error(`${ad} bağlanmadı`);
  return isleyici(o, ham);
}

function hicCagrilmadi(): void {
  for (const [ad, islev] of Object.entries(akis)) expect(islev, ad).not.toHaveBeenCalled();
  expect(pencereSecimi).not.toHaveBeenCalled();
}

beforeEach(() => {
  isleyiciler.clear();
  pencereSecimi.mockReset();
  pencereSecimi.mockResolvedValue({ canceled: false, filePaths: [SECILEN] });
  akis = sahteAkis();
  acilis = { asama: 'geri-yukleme', giris: 'ayar' };
  kilitAcik = true;
  satirlar = [];
  const yaz = (...a: unknown[]): void => void satirlar.push(a);
  geriYuklemeKoprusunuBagla({
    gunluk: { bilgi: yaz, uyari: yaz, hata: yaz },
    akis,
    acilisDurumu: () => acilis,
    kilitAcikMi: () => kilitAcik,
  });
});

const HAZIR: AcilisDurumu = { asama: 'hazir', donus: null };
const HATA: AcilisDurumu = { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: true };
const BITTI: AcilisDurumu = { asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'bozuk' } };
const DURDU: AcilisDurumu = { asama: 'kopya-kapatiliyor', adim: null, hata: 'klasor-yok' };

/** Her aşamada çalışan kanallar; tabloda olmayan her kanal o aşamada kapalıdır. */
const ASAMALAR: Array<[string, AcilisDurumu, boolean, KanalAdi[]]> = [
  ['Ayarlar, kilit açık', HAZIR, true, ['geriYuklemeyeGec', 'kopyayiKapat']],
  ['Ayarlar, kilit açık değil', HAZIR, false, []],
  ['kilitli', { asama: 'kilitli', beklemeSn: 0 }, false, []],
  ['okul yok', { asama: 'kurulum-gerekli' }, false, ['geriYuklemeyeGec']],
  ['açılış hatası, önceki veri var', HATA, false, ['geriYuklemeyeGec', 'oncekiVeriyeDon']],
  ['açılış hatası, önceki veri yok', { ...HATA, oncekiVeri: false }, false, ['geriYuklemeyeGec']],
  ['göç yedeği alınamadı', { ...HATA, neden: 'yedek', oncekiVeri: false }, false, []],
  ['kilit bozuk', { asama: 'kilit-bozuk' }, false, ['geriYuklemeyeGec']],
  ['sır kurtarma', { asama: 'sir-kurtarma', beklemeSn: 0 }, false, ['geriYuklemeyeGec']],
  ['kopya kapalı', { asama: 'kopya-kapali', tarih: null }, false, ['geriYuklemeyeGec']],
  [
    'sihirbaz',
    { asama: 'geri-yukleme', giris: 'hata' },
    false,
    ['geriYuklemeListesi', 'geriYuklemeDosyasiSec', 'geriYuklemeSina', 'geriYuklemeBaslat', 'geriYuklemedenCik'],
  ],
  ['geri yükleme sürüyor', { asama: 'geri-yukleniyor', adim: 'kurulum' }, false, []],
  ['sonuç ekranı', BITTI, false, ['geriYuklemedenCik']],
  ['kopya kapatılıyor', { asama: 'kopya-kapatiliyor', adim: 'kopya', hata: null }, false, []],
  ['kopya kapatma durdu', DURDU, false, ['kopyaKapatmaYaniti']],
  ['program kapanıyor', { asama: 'kapaniyor', adim: null, hata: null }, false, []],
  ['açılıyor', { asama: 'aciliyor', ilkKurulum: false, yuzde: 5 }, false, []],
];

describe('geri yükleme köprüsü', () => {
  it('dokuz kanal bağlanır', () => {
    expect([...isleyiciler.keys()].sort()).toEqual(KANAL_ADLARI.map((k) => KANALLAR[k]).sort());
  });

  it.each(ASAMALAR)('GK-3: %s: yalnız yazılı kanallar çalışır', async (_ad, durum, acik, calisanlar) => {
    acilis = durum;
    kilitAcik = acik;
    for (const kanal of KANAL_ADLARI) {
      if (!calisanlar.includes(kanal)) expect(await cagir(kanal), kanal).toStrictEqual(KAPALI[kanal]);
    }
    hicCagrilmadi();
    for (const kanal of calisanlar) {
      const yanit = await cagir(kanal);
      if (KAPALI[kanal] !== undefined) expect(yanit, kanal).not.toStrictEqual(KAPALI[kanal]);
    }
    const sayi = Object.values(akis).reduce((n, islev) => n + islev.mock.calls.length, 0);
    expect(sayi).toBe(calisanlar.length);
    expect(satirlar).toEqual([]);
  });

  it('GK-3: yabancı köken, alt çerçeve ve çerçevesiz gönderen reddedilir; akış hiç çağrılmaz', async () => {
    for (const [durum, kanallar] of [
      [HAZIR, ['geriYuklemeyeGec', 'kopyayiKapat']],
      [{ asama: 'geri-yukleme', giris: 'ayar' }, KANAL_ADLARI.slice(1, 6)],
      [HATA, ['oncekiVeriyeDon']],
      [DURDU, ['kopyaKapatmaYaniti']],
    ] as Array<[AcilisDurumu, KanalAdi[]]>) {
      acilis = durum;
      for (const kanal of kanallar) {
        for (const o of YABANCILAR) expect(await cagir(kanal, undefined, o), kanal).toStrictEqual(KAPALI[kanal]);
      }
    }
    hicCagrilmadi();
    expect(satirlar).toHaveLength(9 * YABANCILAR.length);
    for (const s of satirlar) expect(s[1]).toStrictEqual({ durum: 'reddedildi' });
  });

  it('GK-3: geçersiz kimlik ve anahtar biçimi reddedilir', async () => {
    const anahtar = { tur: 'parola', sir: SIR };
    for (const ham of [
      undefined,
      null,
      'x',
      [],
      {},
      { kimlik: KIMLIK },
      { kimlik: 5, anahtar: null },
      { kimlik: '', anahtar: null },
      { kimlik: SECILEN, anahtar: null },
      { kimlik: `${KIMLIK}\n`, anahtar: null },
      { kimlik: KIMLIK, anahtar: SIR },
      { kimlik: KIMLIK, anahtar: [] },
      { kimlik: KIMLIK, anahtar: { ...anahtar, tur: 'bu-bilgisayar' } },
      { kimlik: KIMLIK, anahtar: { ...anahtar, sir: 5 } },
      { kimlik: KIMLIK, anahtar: { ...anahtar, sir: '' } },
      { kimlik: KIMLIK, anahtar: { ...anahtar, sir: 'a'.repeat(1025) } },
    ]) {
      expect(await isleyiciler.get(KANALLAR.geriYuklemeSina)?.(UYGUN, ham)).toStrictEqual(KAPALI.geriYuklemeSina);
    }
    acilis = DURDU;
    for (const ham of [null, 'kapat', 5, { yanit: 'yinele' }]) expect(await cagir('kopyaKapatmaYaniti', ham)).toBeUndefined();
    hicCagrilmadi();
  });

  it('geçerli girdi akışa yalnız bilinen alanlarla gider', async () => {
    await cagir('geriYuklemeSina', { kimlik: KIMLIK, anahtar: null, yol: SECILEN });
    await cagir('geriYuklemeSina', { kimlik: KIMLIK, anahtar: { tur: 'kurtarma', sir: SIR, yol: SECILEN } });
    expect(akis.sina.mock.calls).toStrictEqual([[KIMLIK, null], [KIMLIK, { tur: 'kurtarma', sir: SIR }]]);
    acilis = DURDU;
    await cagir('kopyaKapatmaYaniti', 'vazgec');
    expect(akis.kapatmaYaniti.mock.calls).toStrictEqual([['vazgec']]);
  });

  it('GK-4: hiçbir yanıtta yol ve dosya adı yok; akış fazladan alan verse de kopyalanmaz', async () => {
    const fazla = { yol: SECILEN, dosya: SECILEN, ad: 'x.ilkyedek' };
    akis.listele.mockResolvedValueOnce({ yedekler: [{ ...YEDEK, ...fazla }], klasorOkunamadi: true, ...fazla });
    expect(await cagir('geriYuklemeListesi')).toStrictEqual({ yedekler: [YEDEK], klasorOkunamadi: true });
    akis.dosyaEkle.mockResolvedValueOnce({ durum: 'secildi', yedek: { ...YEDEK, ...fazla }, ...fazla } as never);
    expect(await cagir('geriYuklemeDosyasiSec', SECILEN)).toStrictEqual({ durum: 'secildi', yedek: YEDEK });
    akis.dosyaEkle.mockResolvedValueOnce({ durum: 'hata', neden: 'bozuk', ...fazla });
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'hata', neden: 'bozuk' });
    akis.sina.mockResolvedValueOnce({ tamam: true, ozet: { ...OZET, ...fazla }, ...fazla } as GeriYuklemeSinamasi);
    expect(await cagir('geriYuklemeSina')).toStrictEqual({ tamam: true, ozet: OZET });
    akis.sina.mockResolvedValueOnce({ tamam: false, hata: 'anahtar-gerekli', ...fazla } as GeriYuklemeSinamasi);
    expect(await cagir('geriYuklemeSina')).toStrictEqual({ tamam: false, hata: 'anahtar-gerekli' });
    acilis = HAZIR;
    akis.kopyayiKapat.mockResolvedValueOnce({ basladi: false, neden: 'klasor-yok', ...fazla } as never);
    expect(await cagir('kopyayiKapat')).toStrictEqual({ basladi: false, neden: 'klasor-yok' });
    expect(satirlar).toEqual([]);
  });

  it('GK-4: akış hata fırlatırsa kapalı devre; günlüğe yalnız olay adı ve durum', async () => {
    const patla = (): never => {
      throw new Error(`${SECILEN} ${SIR}`);
    };
    for (const islev of Object.values(akis)) (islev as ReturnType<typeof vi.fn>).mockImplementation(patla);
    for (const [durum, kanallar] of [
      [HAZIR, ['geriYuklemeyeGec', 'kopyayiKapat']],
      [{ asama: 'geri-yukleme', giris: 'ayar' }, KANAL_ADLARI.slice(1, 6)],
      [HATA, ['oncekiVeriyeDon']],
      [DURDU, ['kopyaKapatmaYaniti']],
    ] as Array<[AcilisDurumu, KanalAdi[]]>) {
      acilis = durum;
      for (const kanal of kanallar) expect(await cagir(kanal), kanal).toStrictEqual(KAPALI[kanal]);
    }
    expect(satirlar).toHaveLength(9);
    for (const s of satirlar) expect(s.slice(1)).toStrictEqual([undefined, { durum: 'hata' }]);
    for (const parca of ['GizliKlasor', 'ilkyedek', SIR]) expect(JSON.stringify(satirlar)).not.toContain(parca);
  });
});

describe('dosya penceresi', () => {
  it('yalnız .ilkyedek, tek dosya; metinler katalogdan; arayüzden gelen yol yok sayılır', async () => {
    await cagir('geriYuklemeDosyasiSec', 'D:\\SayfaninYolu\\x.ilkyedek');
    expect(pencereSecimi.mock.calls).toStrictEqual([
      [
        {
          title: ANA_MESAJLAR.geriYukleme.dosyaBaslik,
          buttonLabel: ANA_MESAJLAR.geriYukleme.dosyaDugme,
          filters: [{ name: ANA_MESAJLAR.geriYukleme.dosyaSuzgeci, extensions: ['ilkyedek'] }],
          properties: ['openFile'],
        },
      ],
    ]);
    expect(akis.dosyaEkle.mock.calls).toStrictEqual([[SECILEN]]);
  });

  it('vazgeçilince ve hiç dosya gelmeyince `vazgecildi`; akışa gidilmez', async () => {
    pencereSecimi.mockResolvedValueOnce({ canceled: true, filePaths: [] });
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'vazgecildi' });
    pencereSecimi.mockResolvedValueOnce({ canceled: false, filePaths: [] });
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'vazgecildi' });
    expect(akis.dosyaEkle).not.toHaveBeenCalled();
  });

  it('aynı anda tek pencere; pencere açıkken aşama değişirse seçim uygulanmaz; sonra yeniden açılabilir', async () => {
    let sec: (y: { canceled: boolean; filePaths: string[] }) => void = () => undefined;
    pencereSecimi.mockReturnValueOnce(
      new Promise((coz) => {
        sec = coz;
      }),
    );
    const ilk = cagir('geriYuklemeDosyasiSec');
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'vazgecildi' });
    expect(pencereSecimi).toHaveBeenCalledTimes(1);
    acilis = { asama: 'kilitli', beklemeSn: 0 };
    sec({ canceled: false, filePaths: [SECILEN] });
    expect(await ilk).toStrictEqual({ durum: 'vazgecildi' });
    expect(akis.dosyaEkle).not.toHaveBeenCalled();
    acilis = { asama: 'geri-yukleme', giris: 'ayar' };
    pencereSecimi.mockRejectedValueOnce(new Error('pencere'));
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'hata', neden: 'okunamadi' });
    expect(await cagir('geriYuklemeDosyasiSec')).toStrictEqual({ durum: 'secildi', yedek: YEDEK });
  });
});
