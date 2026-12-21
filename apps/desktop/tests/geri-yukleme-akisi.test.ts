// Geri yükleme akışı (Y8-4 kartı G1 – G6, G8, G13, G15; GK-5, GK-6, GK-7, GK-9): ana sürecin durum makinesi. Arka uç
// işlemleri ve çekirdek işlevleri taklittir ve çağrıldıkları sırayı `olaylar`a yazar; yedek klasörleri gerçek geçici
// klasörlerdir (dosyalar uydurma, içleri hiç okunmaz).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcilisDurumu, YedekAlmaSonucu } from '../../../packages/shared/src/masaustu-kopru.js';
import { geriYuklemeAkisi, type AkisGirdisi, type GeriYuklemeAkisi } from '../src/ana/geri-yukleme-akisi.ts';
import type { GeriYukleAnahtari, GeriYuklemeHatasi } from '../src/cekirdek/yedek/geri-yukle.ts';
import { YedekDosyasiHatasi } from '../src/cekirdek/yedek/kapsayici.ts';

const TARIH = '2026-12-16T18:00:00.000Z';
const KURULUM = '11111111-1111-4111-8111-111111111111';
const BASKA = '22222222-2222-4222-8222-222222222222';
const AD = 'ILKADIM-2026-12-16-210000-kapanis.ilkyedek';

type Kilit = 'acik' | 'kilitli' | 'parola-yok' | 'bozuk';

/** Elle çözülen söz: akış o adımda bekletilir. */
function kapi<T>(): { soz: Promise<T>; coz: (d: T) => void } {
  let coz: (d: T) => void = () => undefined;
  const soz = new Promise<T>((c) => {
    coz = c;
  });
  return { soz, coz };
}

const bekle = (kosul: () => boolean): Promise<void> => vi.waitFor(() => expect(kosul()).toBe(true));
const TAMAM: YedekAlmaSonucu = { tamam: true, kopya: 'tamam' };

let kok: string;
let hedef: string;
let yedekler: string;

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-akis-'));
  yedekler = path.join(kok, 'yedekler');
  hedef = path.join(kok, 'secilen');
  fs.mkdirSync(yedekler);
  fs.mkdirSync(hedef);
  fs.writeFileSync(path.join(yedekler, AD), 'x'.repeat(7));
});
afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

/** Ana sürecin (giris.ts) küçük taklidi: `temel` akış dışındaki aşamayı verir. */
function kur(secenek: { durum?: AcilisDurumu; kilit?: Kilit; arkaUc?: boolean; hedefYok?: boolean } = {}) {
  const olaylar: string[] = [];
  const gunluk: string[] = [];
  const yaz = (o: string, ...a: unknown[]): void => void gunluk.push(JSON.stringify([o, ...a]));
  const d = {
    temel: (secenek.durum ?? { asama: 'hazir', donus: '/ayarlar' }) as AcilisDurumu,
    kilit: (secenek.kilit ?? 'acik') as Kilit,
    acikMi: secenek.arkaUc ?? true,
    cikiliyor: false,
    baskaIs: false,
    isaret: null as { tarih: string | null } | null,
  };
  const yedek = {
    durum: vi.fn(() => ({
      hedef: secenek.hedefYok === true ? null : hedef,
      sonYedek: null,
      sonKopya: null,
      kopyaBekliyor: false,
      suren: 'dosyalar' as const,
      uyari: null,
      sonHata: null,
    })),
    al: vi.fn<(neden: string, secenek?: { koru?: string }) => Promise<YedekAlmaSonucu>>(async (neden) => {
      olaylar.push(`yedek:${neden}`);
      return TAMAM;
    }),
    sonDegisiklik: vi.fn(async (): Promise<string | null> => '2026-12-17T08:00:00.000Z'),
  };
  const arkaUc = { kilit: { durum: () => d.kilit }, yedek };
  const g = {
    kapiyaGec: vi.fn(async () => {
      olaylar.push('kapi');
      return true;
    }),
    kilitle: vi.fn(() => {
      olaylar.push('kilit');
      if (d.kilit === 'acik') d.kilit = 'kilitli';
    }),
    durdur: vi.fn(async () => {
      olaylar.push('durdur');
      d.acikMi = false;
      return true;
    }),
    ac: vi.fn(async () => {
      olaylar.push('ac');
      if (akis.kopyaKapaliMi()) return false;
      d.acikMi = true;
      d.kilit = 'kilitli';
      d.temel = { asama: 'kilitli', beklemeSn: 0 };
      return true;
    }),
  };
  const c = {
    baslikOku: vi.fn<AkisGirdisi['cekirdek']['baslikOku']>(async () => ({ tarih: TARIH, neden: 'elle', bayt: 42 })),
    sina: vi.fn<
      (
        dosya: string,
        anahtar: GeriYukleAnahtari,
      ) => Promise<
        | { tamam: true; baslik: { tarih: string; kurulum: string } }
        | { tamam: false; hata: 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' }
      >
    >(async () => ({ tamam: true, baslik: { tarih: TARIH, kurulum: KURULUM } })),
    geriYukle: vi.fn(
      async (is: {
        dosya: string;
        anahtar: GeriYukleAnahtari;
        eskiyiSakla: boolean;
        ilerleme: (asama: string) => void;
      }): Promise<{ tamam: true } | { tamam: false; hata: GeriYuklemeHatasi }> => {
        olaylar.push('geri-yukle');
        is.ilerleme('kume');
        return { tamam: true };
      },
    ),
    oncekiVeriVarMi: vi.fn(async () => false),
    oncekiVeriyeDon: vi.fn(async () => {
      olaylar.push('don');
      return true;
    }),
    kopyaKapaliMi: vi.fn(() => d.isaret),
    kopyayiKapaliYaz: vi.fn((tarih: Date) => {
      olaylar.push('isaret');
      d.isaret = { tarih: tarih.toISOString() };
    }),
    ayar: vi.fn(() => ({
      hedef: secenek.hedefYok === true ? null : hedef,
      kurulumlar: [KURULUM],
      sonYedek: { ad: AD, tarih: TARIH, bayt: 7, iz: { islem: null, anahtar: '' } },
    })),
  };
  // giris.ts'teki öncelik: akışın aşamaları, sonra olağan durum.
  const durum = (): AcilisDurumu => akis.durum() ?? d.temel;
  const akis: GeriYuklemeAkisi = geriYuklemeAkisi({
    gunluk: { bilgi: yaz, uyari: yaz, hata: yaz },
    acilisDurumu: durum,
    arkaUcAl: () => (d.acikMi ? arkaUc : null),
    cikiliyorMu: () => d.cikiliyor,
    baskaIsSuruyorMu: () => d.baskaIs,
    yedeklerDizini: yedekler,
    simdi: () => new Date('2026-12-17T12:00:00.000Z'),
    cekirdek: c,
    ...g,
  });
  return { akis, durum, d, g, c, yedek, olaylar, gunluk };
}
type Duzen = ReturnType<typeof kur>;

/** Sihirbazı açar, listedeki ilk yedeği sınar; `geriYuklemeBaslat` çağrılmaya hazırdır. */
async function sinanmis(t: Duzen, anahtar: { tur: 'parola' | 'kurtarma'; sir: string } | null = null): Promise<string> {
  expect(await t.akis.gec()).toBe(true);
  const liste = await t.akis.listele();
  const kimlik = liste?.yedekler[0]?.kimlik ?? '';
  expect((await t.akis.sina(kimlik, anahtar)).tamam).toBe(true);
  t.olaylar.length = 0;
  return kimlik;
}
const bittiMi = (t: Duzen) => (): boolean => t.durum().asama === 'geri-yukleme-bitti';

describe('sihirbaza giriş ve çıkış', () => {
  it("Ayarlar'dan: kapı sayfasına geçilir, aşama sihirbazdır; Vazgeç olağan duruma döner", async () => {
    const t = kur();
    expect(await t.akis.gec()).toBe(true);
    expect(t.olaylar).toEqual(['kapi']);
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme', giris: 'ayar' });
    expect(await t.akis.gec()).toBe(false);
    t.akis.cik();
    expect(t.durum()).toStrictEqual({ asama: 'hazir', donus: '/ayarlar' });
    expect(t.g.ac).not.toHaveBeenCalled();
    expect(t.g.kilitle).not.toHaveBeenCalled();
  });

  it('"Sayfada kal" ya da geçiş hatası girişi iptal eder', async () => {
    const t = kur();
    t.g.kapiyaGec.mockResolvedValueOnce(false);
    expect(await t.akis.gec()).toBe(false);
    expect(t.akis.durum()).toBeNull();
    t.g.kapiyaGec.mockRejectedValueOnce(new Error('gezinti'));
    expect(await t.akis.gec()).toBe(false);
    expect(t.akis.durum()).toBeNull();
  });

  it('öbür girişler zaten kapı sayfasındadır: gezinti yok; girişi kurala uymayan aşama açmaz', async () => {
    const kurulum = kur({ durum: { asama: 'kurulum-gerekli' }, kilit: 'parola-yok' });
    expect(await kurulum.akis.gec()).toBe(true);
    expect(kurulum.durum()).toStrictEqual({ asama: 'geri-yukleme', giris: 'kurulum' });
    expect(kurulum.olaylar).toEqual([]);
    const kilitli = kur({ durum: { asama: 'kilitli', beklemeSn: 0 }, kilit: 'kilitli' });
    expect(await kilitli.akis.gec()).toBe(false);
    expect(kilitli.akis.durum()).toBeNull();
    const tutarsiz = kur({ kilit: 'kilitli' }); // aşama `hazir` görünse de kilit açık değil
    expect(await tutarsiz.akis.gec()).toBe(false);
  });
});

describe('kapı sayfasının başka işi sürerken giriş (G1, G2)', () => {
  it.each<AcilisDurumu>([{ asama: 'sir-kurtarma', beklemeSn: 0 }, { asama: 'kurulum-gerekli' }])(
    '$asama: kurtarma ya da kurulum sürerken sihirbaz açılmaz; iş bitince aşama hâlâ uygunsa açılır',
    async (durum) => {
      const t = kur({ durum, arkaUc: false });
      t.d.baskaIs = true;
      expect(await t.akis.gec()).toBe(false);
      expect(t.durum()).toEqual(durum);
      t.d.baskaIs = false;
      expect(await t.akis.gec()).toBe(true);
    },
  );
});

describe('yedek listesi (G3)', () => {
  it('iki yerden, yeniden eskiye; aynı ad bir kez ve bilgisayardaki; kalıba uymayan ve klasör listelenmez', async () => {
    fs.writeFileSync(path.join(hedef, AD), 'y');
    fs.writeFileSync(path.join(hedef, 'ILKADIM-2026-12-17-090000-kopya-kapat.ilkyedek'), 'yy');
    fs.writeFileSync(path.join(hedef, 'notlar.txt'), 'n');
    fs.mkdirSync(path.join(yedekler, 'ILKADIM-2026-12-15-090000-elle.ilkyedek'));
    const t = kur();
    expect(await t.akis.listele()).toBeNull();
    await t.akis.gec();
    const liste = await t.akis.listele();
    expect(liste?.klasorOkunamadi).toBe(false);
    for (const y of liste?.yedekler ?? []) expect(Object.keys(y).sort()).toEqual(['bayt', 'kimlik', 'neden', 'tarih', 'yer']);
    const kimliksiz = liste?.yedekler.map(({ tarih, neden, bayt, yer }) => ({ tarih, neden, bayt, yer }));
    expect(kimliksiz).toStrictEqual([
      { tarih: new Date(2026, 11, 17, 9, 0, 0).toISOString(), neden: 'kopya-kapat', bayt: 2, yer: 'klasor' },
      { tarih: new Date(2026, 11, 16, 21, 0, 0).toISOString(), neden: 'kapanis', bayt: 7, yer: 'bilgisayar' },
    ]);
    expect(t.c.baslikOku).not.toHaveBeenCalled();
    // Yeniden listelemek kimlikleri değiştirmez (seçilmiş satır geçerli kalır).
    expect(await t.akis.listele()).toStrictEqual(liste);
  });

  it('seçili klasör yoksa `klasorOkunamadi`; bilgisayardakiler yine listelenir', async () => {
    fs.rmSync(hedef, { recursive: true });
    const t = kur();
    await t.akis.gec();
    const liste = await t.akis.listele();
    expect(liste?.klasorOkunamadi).toBe(true);
    expect(liste?.yedekler).toHaveLength(1);
  });

  it('seçili klasör yanıt vermezse beş saniye sonra `klasorOkunamadi`', async () => {
    const okuma = vi
      .spyOn(fs.promises, 'readdir')
      .mockImplementation(((d: fs.PathLike) => (d === hedef ? new Promise(() => undefined) : Promise.resolve([AD]))) as never);
    const bilgi = vi.spyOn(fs.promises, 'stat').mockResolvedValue({ isFile: () => true, size: 7 } as fs.Stats);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const t = kur();
      await t.akis.gec();
      const istek = t.akis.listele();
      await vi.advanceTimersByTimeAsync(5_000);
      expect(await istek).toMatchObject({ klasorOkunamadi: true, yedekler: [{ yer: 'bilgisayar' }] });
    } finally {
      vi.useRealTimers();
      okuma.mockRestore();
      bilgi.mockRestore();
    }
  });

  it('klasör seçili değilse ve yedek klasörü hiç yoksa boş liste, hata yok', async () => {
    fs.rmSync(yedekler, { recursive: true });
    const t = kur({ hedefYok: true });
    await t.akis.gec();
    expect(await t.akis.listele()).toStrictEqual({ yedekler: [], klasorOkunamadi: false });
  });

  it('pencereyle seçilen dosya başlığından tanınır; okunamayan dosyanın nedeni ayrıdır', async () => {
    const t = kur();
    expect(await t.akis.dosyaEkle('C:\\x\\a.ilkyedek')).toStrictEqual({ durum: 'hata', neden: 'okunamadi' });
    expect(t.c.baslikOku).not.toHaveBeenCalled();
    await t.akis.gec();
    const secim = await t.akis.dosyaEkle('C:\\x\\a.ilkyedek');
    expect(secim).toMatchObject({ durum: 'secildi', yedek: { tarih: TARIH, neden: 'elle', bayt: 42, yer: 'secilen' } });
    if (secim.durum !== 'secildi') throw new Error('seçilmedi');
    expect((await t.akis.sina(secim.yedek.kimlik, null)).tamam).toBe(true);
    expect(t.c.sina.mock.calls[0]?.[0]).toBe('C:\\x\\a.ilkyedek');
    for (const [tur, neden] of [['bozuk', 'bozuk'], ['bicim-yeni', 'surum-yeni'], ['okunamadi', 'okunamadi']] as const) {
      t.c.baslikOku.mockRejectedValueOnce(new YedekDosyasiHatasi(tur));
      expect(await t.akis.dosyaEkle('C:\\x\\b.ilkyedek')).toStrictEqual({ durum: 'hata', neden });
    }
  });
});

describe('sınama ve özet (G4, G15, G16)', () => {
  it('anahtarsız sınama bu bilgisayarı dener; uymazsa `anahtar-gerekli`, yazılan anahtar uymazsa `anahtar-yanlis`', async () => {
    const t = kur();
    await t.akis.gec();
    const kimlik = (await t.akis.listele())?.yedekler[0]?.kimlik ?? '';
    t.c.sina.mockResolvedValue({ tamam: false, hata: 'anahtar-yanlis' });
    expect(await t.akis.sina(kimlik, null)).toStrictEqual({ tamam: false, hata: 'anahtar-gerekli' });
    expect(await t.akis.sina(kimlik, { tur: 'parola', sir: 'uydurma' })).toStrictEqual({ tamam: false, hata: 'anahtar-yanlis' });
    expect(t.c.sina.mock.calls.map((a) => a[1])).toStrictEqual([{ tur: 'bu-bilgisayar' }, { tur: 'parola', sir: 'uydurma' }]);
    for (const hata of ['bozuk', 'surum-yeni', 'okunamadi'] as const) {
      t.c.sina.mockResolvedValueOnce({ tamam: false, hata });
      expect(await t.akis.sina(kimlik, null)).toStrictEqual({ tamam: false, hata });
    }
    expect(t.akis.baslat()).toBe(false);
  });

  it('özet: bu bilgisayarın yedeği, sonra parolayla açılan başka kurulumun yedeği', async () => {
    const t = kur();
    await t.akis.gec();
    const kimlik = (await t.akis.listele())?.yedekler[0]?.kimlik ?? '';
    const ozet = {
      yedekTarihi: TARIH,
      sonDegisiklik: '2026-12-17T08:00:00.000Z',
      sonYedek: TARIH,
      okulVar: true,
      baskaKurulum: false,
      parolaDegisir: false,
      guvenlikYedegi: true,
    };
    expect(await t.akis.sina(kimlik, null)).toStrictEqual({ tamam: true, ozet });
    t.c.sina.mockResolvedValueOnce({ tamam: true, baslik: { tarih: TARIH, kurulum: BASKA } });
    t.yedek.sonDegisiklik.mockRejectedValueOnce(new Error('psql'));
    expect(await t.akis.sina(kimlik, { tur: 'kurtarma', sir: 'uydurma' })).toStrictEqual({
      tamam: true,
      ozet: { ...ozet, sonDegisiklik: null, baskaKurulum: true, parolaDegisir: true },
    });
  });

  it('okul yokken ve arka uç kapalıyken özet', async () => {
    const kurulum = kur({ durum: { asama: 'kurulum-gerekli' }, kilit: 'parola-yok' });
    await kurulum.akis.gec();
    const k1 = (await kurulum.akis.listele())?.yedekler[0]?.kimlik ?? '';
    expect(await kurulum.akis.sina(k1, null)).toMatchObject({ ozet: { okulVar: false, sonDegisiklik: null, guvenlikYedegi: false } });
    expect(kurulum.yedek.sonDegisiklik).not.toHaveBeenCalled();
    const hata = kur({ durum: { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: false }, arkaUc: false });
    await hata.akis.gec();
    const k2 = (await hata.akis.listele())?.yedekler[0]?.kimlik ?? '';
    expect(await hata.akis.sina(k2, null)).toMatchObject({ ozet: { okulVar: true, sonDegisiklik: null, guvenlikYedegi: false } });
  });

  it('bilinmeyen kimlik çekirdeğe gitmez; başarısız ve bayat sınama öncekinin sonucunu geçersiz kılar', async () => {
    const t = kur();
    const kimlik = await sinanmis(t);
    const sayi = t.c.sina.mock.calls.length;
    expect(await t.akis.sina('yok', null)).toStrictEqual({ tamam: false, hata: 'okunamadi' });
    expect(t.c.sina).toHaveBeenCalledTimes(sayi);
    expect(t.akis.baslat()).toBe(false);
    // İlk sınama sürerken ikincisi gelir: ilkinin geç gelen başarısı sayılmaz.
    const gec = kapi<{ tamam: true; baslik: { tarih: string; kurulum: string } }>();
    t.c.sina.mockReturnValueOnce(gec.soz).mockResolvedValueOnce({ tamam: false, hata: 'bozuk' });
    const ilk = t.akis.sina(kimlik, null);
    expect(await t.akis.sina(kimlik, null)).toStrictEqual({ tamam: false, hata: 'bozuk' });
    gec.coz({ tamam: true, baslik: { tarih: TARIH, kurulum: KURULUM } });
    expect((await ilk).tamam).toBe(false);
    expect(t.akis.baslat()).toBe(false);
  });
});

describe('geri yükleme sırası (G5, G6)', () => {
  it('GK-5: kilit → güvenlik yedeği → durdur → geri yükle → aç; seçilen dosyanın adı korunur', async () => {
    const t = kur();
    await sinanmis(t, { tur: 'parola', sir: 'uydurma' });
    expect(t.akis.baslat()).toBe(true);
    await bekle(bittiMi(t));
    expect(t.olaylar).toEqual(['kilit', 'yedek:geri-yukleme', 'durdur', 'geri-yukle', 'ac']);
    expect(t.yedek.al.mock.calls).toEqual([['geri-yukleme', { koru: AD }]]);
    expect(t.c.geriYukle.mock.calls[0]?.[0]).toMatchObject({
      dosya: path.join(yedekler, AD),
      anahtar: { tur: 'parola', sir: 'uydurma' },
      eskiyiSakla: false,
    });
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme-bitti', sonuc: { tamam: true, yedekTarihi: TARIH, parolaDegisti: true } });
    t.akis.cik();
    expect(t.durum()).toStrictEqual({ asama: 'kilitli', beklemeSn: 0 });
    expect(t.g.ac).toHaveBeenCalledTimes(1);
  });

  it('GK-5: adımlar ekrana yansır; sürerken ikinci başlatma, giriş ve çıkış işlemez, program meşguldür', async () => {
    const t = kur();
    await sinanmis(t);
    const yedek = kapi<YedekAlmaSonucu>();
    const yukle = kapi<{ tamam: true }>();
    const ac = kapi<boolean>();
    let ilerle: (a: string) => void = () => undefined;
    t.yedek.al.mockReturnValueOnce(yedek.soz);
    t.c.geriYukle.mockImplementationOnce((is) => {
      ilerle = is.ilerleme;
      return yukle.soz;
    });
    t.g.ac.mockReturnValueOnce(ac.soz);
    expect(t.akis.baslat()).toBe(true);
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleniyor', adim: 'guvenlik-yedegi' });
    expect(t.akis.mesgulMu()).toBe(true);
    expect(t.akis.baslat()).toBe(false);
    expect(await t.akis.gec()).toBe(false);
    t.akis.cik();
    expect(t.durum().asama).toBe('geri-yukleniyor');
    yedek.coz(TAMAM);
    await bekle(() => t.c.geriYukle.mock.calls.length === 1);
    for (const [a, adim] of [['acma', 'denetim'], ['kume', 'kurulum'], ['dosyalar', 'dosyalar'], ['takas', 'tamamlama']] as const) {
      ilerle(a);
      expect(t.durum()).toStrictEqual({ asama: 'geri-yukleniyor', adim });
    }
    yukle.coz({ tamam: true });
    await bekle(() => t.g.ac.mock.calls.length === 1);
    // GK-6: arka uç açılana dek sonuç gösterilmez.
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleniyor', adim: 'tamamlama' });
    expect(t.akis.mesgulMu()).toBe(true);
    ac.coz(true);
    await bekle(bittiMi(t));
    expect(t.akis.mesgulMu()).toBe(false);
  });

  for (const [ad, sonuc] of [
    ['alınamadı', async () => ({ tamam: false, hata: 'yer-yok' }) as YedekAlmaSonucu],
    ['hata fırlattı', async (): Promise<YedekAlmaSonucu> => Promise.reject(new Error('x'))],
  ] as const) {
    it(`GK-5: güvenlik yedeği ${ad}: durdur ve geri yükle HİÇ çağrılmaz, sonuç güvenlik yedeği; Devam arka ucu yeniden açmaz`, async () => {
      const t = kur();
      await sinanmis(t);
      t.yedek.al.mockImplementationOnce(sonuc);
      expect(t.akis.baslat()).toBe(true);
      await bekle(bittiMi(t));
      expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'guvenlik-yedegi' } });
      expect(t.g.durdur).not.toHaveBeenCalled();
      expect(t.c.geriYukle).not.toHaveBeenCalled();
      t.akis.cik();
      expect(t.akis.durum()).toBeNull();
      expect(t.g.ac).not.toHaveBeenCalled();
    });
  }

  it('GK-6: geri yükleme düşerse sonuç ekranı arka uç açılmadan ÖNCE; Devam bir kez açar', async () => {
    for (const hata of ['anahtar-yanlis', 'bozuk', 'surum-yeni', 'okunamadi', 'yer-yok', 'kurulamadi'] as const) {
      const t = kur();
      await sinanmis(t);
      t.c.geriYukle.mockResolvedValueOnce({ tamam: false, hata });
      t.akis.baslat();
      await bekle(bittiMi(t));
      expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata } });
      expect(t.g.ac).not.toHaveBeenCalled();
      expect(t.akis.mesgulMu()).toBe(false);
      t.akis.cik();
      t.akis.cik();
      expect(t.g.ac).toHaveBeenCalledTimes(1);
      await bekle(() => t.durum().asama === 'kilitli');
    }
  });

  it('GK-6: çekirdek hata fırlatırsa ya da arka uç durmazsa sonuç `kurulamadi`; ekran sürüyor hâlinde kalmaz', async () => {
    const t = kur();
    await sinanmis(t);
    t.c.geriYukle.mockRejectedValueOnce(new Error('x'));
    t.akis.baslat();
    await bekle(bittiMi(t));
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'kurulamadi' } });
    const durmayan = kur();
    await sinanmis(durmayan);
    durmayan.g.durdur.mockImplementationOnce(async () => {
      durmayan.d.acikMi = false;
      return false;
    });
    durmayan.akis.baslat();
    await bekle(bittiMi(durmayan));
    expect(durmayan.c.geriYukle).not.toHaveBeenCalled();
    expect(durmayan.durum()).toStrictEqual({ asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'kurulamadi' } });
  });

  it('GK-6: geri yüklenen veri açılmazsa sonuç ekranı değil açılış hatası gelir, `oncekiVeri: true`', async () => {
    const t = kur();
    await sinanmis(t);
    t.g.ac.mockImplementationOnce(async () => {
      t.c.oncekiVeriVarMi.mockResolvedValue(true);
      t.d.temel = await t.akis.hataDurumu('sirlar');
      return false;
    });
    t.akis.baslat();
    await bekle(() => t.durum().asama === 'hata');
    expect(t.durum()).toStrictEqual({ asama: 'hata', neden: 'sirlar', geriYuklenebilir: true, oncekiVeri: true });
    expect(t.akis.mesgulMu()).toBe(false);
  });

  it('açılmayan programda güvenlik yedeği alınmaz, eski veri kenara alınır', async () => {
    const t = kur({ durum: { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: false }, arkaUc: false });
    await sinanmis(t);
    t.akis.baslat();
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleniyor', adim: 'denetim' });
    await bekle(bittiMi(t));
    expect(t.olaylar).toEqual(['kilit', 'durdur', 'geri-yukle', 'ac']);
    expect(t.c.geriYukle.mock.calls[0]?.[0].eskiyiSakla).toBe(true);
  });

  it('güvenlik yedeği sırasında program kapanıyorsa geri yükleme başlamaz', async () => {
    const t = kur();
    await sinanmis(t);
    t.yedek.al.mockImplementationOnce(async () => {
      t.d.cikiliyor = true;
      return TAMAM;
    });
    t.akis.baslat();
    await new Promise((coz) => setTimeout(coz, 20));
    expect(t.g.durdur).not.toHaveBeenCalled();
    expect(t.c.geriYukle).not.toHaveBeenCalled();
  });
});

describe('program kapanırken arka uç yeniden açılmaz', () => {
  it('geri yükleme bittiği anda kapanış başlamışsa `ac` çağrılmaz; sonraki açılış yeni veriyle sürer', async () => {
    const t = kur();
    await sinanmis(t);
    t.c.geriYukle.mockImplementationOnce(async () => {
      t.d.cikiliyor = true;
      return { tamam: true };
    });
    expect(t.akis.baslat()).toBe(true);
    await bekle(() => t.c.geriYukle.mock.calls.length === 1);
    await new Promise((coz) => setImmediate(coz));
    expect(t.g.ac).not.toHaveBeenCalled();
    expect(t.durum()).toEqual({ asama: 'geri-yukleniyor', adim: 'tamamlama' });
  });

  it('düşen geri yüklemeden sonra "Devam" kapanış sürerken arka ucu açmaz', async () => {
    const t = kur();
    await sinanmis(t);
    t.c.geriYukle.mockResolvedValueOnce({ tamam: false, hata: 'kurulamadi' });
    t.akis.baslat();
    await bekle(() => t.durum().asama === 'geri-yukleme-bitti');
    t.d.cikiliyor = true;
    t.akis.cik();
    await new Promise((coz) => setImmediate(coz));
    expect(t.g.ac).not.toHaveBeenCalled();
  });

  it('önceki veriye dönüş biterken kapanış başlamışsa dönüş geçerlidir, `ac` çağrılmaz', async () => {
    const t = kur({ durum: { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: true }, arkaUc: false });
    t.c.oncekiVeriyeDon.mockImplementationOnce(async () => {
      t.d.cikiliyor = true;
      return true;
    });
    expect(await t.akis.oncekiVeriyeDon()).toBe(true);
    expect(t.g.ac).not.toHaveBeenCalled();
  });
});

describe('kilitlenince kapanma (G2)', () => {
  it("GK-9: Ayarlar'dan açılan sihirbaz kilitlenince kapanır; sınanan anahtar ve kimlik listesi boşalır", async () => {
    const t = kur();
    const kimlik = await sinanmis(t, { tur: 'parola', sir: 'uydurma' });
    const sayi = t.c.sina.mock.calls.length;
    t.d.kilit = 'kilitli';
    t.d.temel = { asama: 'kilitli', beklemeSn: 0 };
    t.akis.kilitlendi();
    expect(t.durum()).toStrictEqual({ asama: 'kilitli', beklemeSn: 0 });
    expect(t.akis.baslat()).toBe(false);
    expect(await t.akis.listele()).toBeNull();
    // Kilit açılıp sihirbaza yeniden girilince eski sınama ve eski kimlik geçersizdir.
    t.d.kilit = 'acik';
    t.d.temel = { asama: 'hazir', donus: null };
    expect(await t.akis.gec()).toBe(true);
    expect(t.akis.baslat()).toBe(false);
    expect(await t.akis.sina(kimlik, null)).toStrictEqual({ tamam: false, hata: 'okunamadi' });
    expect(t.c.sina).toHaveBeenCalledTimes(sayi);
    expect(t.yedek.al).not.toHaveBeenCalled();
  });

  it('GK-9: haber gelmese de kilit açık değilken hiçbir adım işlemez', async () => {
    const t = kur();
    await sinanmis(t);
    t.d.kilit = 'kilitli';
    expect(t.akis.baslat()).toBe(false);
    expect(t.akis.durum()).toBeNull();
    expect(t.olaylar).toEqual([]);
  });

  it('GK-9: sınama ya da kapıya geçiş sürerken kilitlenince geç gelen sonuç sayılmaz', async () => {
    const t = kur();
    await t.akis.gec();
    const kimlik = (await t.akis.listele())?.yedekler[0]?.kimlik ?? '';
    const gec = kapi<{ tamam: true; baslik: { tarih: string; kurulum: string } }>();
    t.c.sina.mockReturnValueOnce(gec.soz);
    const sinama = t.akis.sina(kimlik, null);
    t.d.kilit = 'kilitli';
    t.akis.kilitlendi();
    gec.coz({ tamam: true, baslik: { tarih: TARIH, kurulum: KURULUM } });
    expect(await sinama).toStrictEqual({ tamam: false, hata: 'okunamadi' });
    expect(t.akis.baslat()).toBe(false);

    const t2 = kur();
    const gecis = kapi<boolean>();
    t2.g.kapiyaGec.mockReturnValueOnce(gecis.soz);
    const giris = t2.akis.gec();
    t2.d.kilit = 'kilitli';
    t2.akis.kilitlendi();
    gecis.coz(true);
    expect(await giris).toBe(false);
    expect(t2.akis.durum()).toBeNull();
  });

  it('GK-9: öbür girişlerde kilit aranmaz; kilit haberi sihirbazı kapatmaz', async () => {
    const t = kur({ durum: { asama: 'kilit-bozuk' }, kilit: 'bozuk' });
    await sinanmis(t);
    t.akis.kilitlendi();
    expect(t.durum()).toStrictEqual({ asama: 'geri-yukleme', giris: 'hata' });
    expect(t.akis.baslat()).toBe(true);
    await bekle(bittiMi(t));
  });
});

describe('önceki verilere dönüş (G8)', () => {
  const HATA: AcilisDurumu = { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: true };

  it('yalnız hata ekranında ve önceki veri varken; döner, sonra arka ucu açar', async () => {
    const t = kur({ durum: HATA, arkaUc: false });
    expect(await t.akis.oncekiVeriyeDon()).toBe(true);
    expect(t.olaylar).toEqual(['don', 'ac']);
    for (const durum of [{ ...HATA, oncekiVeri: false }, { asama: 'hazir', donus: null }] as AcilisDurumu[]) {
      const y = kur({ durum });
      expect(await y.akis.oncekiVeriyeDon()).toBe(false);
      expect(y.olaylar).toEqual([]);
    }
  });

  it('dönüş olmazsa ekran olduğu gibi kalır ve yeniden denenebilir; sürerken ikinci istek ve sihirbaz işlemez', async () => {
    const t = kur({ durum: HATA, arkaUc: false });
    const don = kapi<boolean>();
    t.c.oncekiVeriyeDon.mockReturnValueOnce(don.soz);
    const ilk = t.akis.oncekiVeriyeDon();
    expect(t.akis.mesgulMu()).toBe(true);
    expect(await t.akis.oncekiVeriyeDon()).toBe(false);
    expect(await t.akis.gec()).toBe(false);
    don.coz(false);
    expect(await ilk).toBe(false);
    expect(t.g.ac).not.toHaveBeenCalled();
    expect(t.akis.mesgulMu()).toBe(false);
    t.c.oncekiVeriyeDon.mockRejectedValueOnce(new Error('x'));
    expect(await t.akis.oncekiVeriyeDon()).toBe(false);
    expect(await t.akis.oncekiVeriyeDon()).toBe(true);
  });

  it('hata ekranının bayrakları: geri yüklenebilirlik G1 kuralından, önceki veri çekirdekten', async () => {
    const t = kur({ arkaUc: false });
    expect(await t.akis.hataDurumu('yedek')).toStrictEqual({ asama: 'hata', neden: 'yedek', geriYuklenebilir: false, oncekiVeri: false });
    t.c.oncekiVeriVarMi.mockResolvedValue(true);
    expect(await t.akis.hataDurumu('veritabani')).toMatchObject({ geriYuklenebilir: true, oncekiVeri: true });
    // Veri kökünü başka bir program kullanırken klasörlerin yeri değiştirilmez.
    expect(await t.akis.hataDurumu('veri-koku-kullanimda')).toMatchObject({ geriYuklenebilir: false, oncekiVeri: false });
    t.c.oncekiVeriVarMi.mockRejectedValue(new Error('x'));
    expect(await t.akis.hataDurumu('veritabani')).toMatchObject({ oncekiVeri: false });
  });
});

describe('kopyayı kapatma (G13)', () => {
  const kapali = (t: Duzen) => (): boolean => t.durum().asama === 'kopya-kapali';
  const durdu = (t: Duzen) => (): boolean => {
    const d = t.durum();
    return d.asama === 'kopya-kapatiliyor' && d.hata !== null;
  };

  it('GK-7: kapı → kilit → yedek → işaret → durdur; sonra yalnız kapalı ekranı, arka uç açılmaz', async () => {
    const t = kur();
    expect(await t.akis.kopyayiKapat()).toStrictEqual({ basladi: true });
    await bekle(kapali(t));
    expect(t.olaylar).toEqual(['kapi', 'kilit', 'yedek:kopya-kapat', 'isaret', 'durdur']);
    expect(t.durum()).toStrictEqual({ asama: 'kopya-kapali', tarih: '2026-12-17T12:00:00.000Z' });
    expect(t.akis.kopyaKapaliMi()).toBe(true);
    expect(t.g.ac).not.toHaveBeenCalled();
    expect(t.akis.mesgulMu()).toBe(false);
  });

  it('GK-7: klasör seçili değilken başlamaz; yedek alınmaz, sayfa değişmez', async () => {
    const t = kur({ hedefYok: true });
    expect(await t.akis.kopyayiKapat()).toStrictEqual({ basladi: false, neden: 'klasor-yok' });
    expect(t.olaylar).toEqual([]);
    expect(t.akis.durum()).toBeNull();
  });

  it('GK-7: kaydedilmemiş değişiklikte "Sayfada kal" ve yanlış aşama', async () => {
    const t = kur();
    t.g.kapiyaGec.mockResolvedValueOnce(false);
    expect(await t.akis.kopyayiKapat()).toStrictEqual({ basladi: false, neden: 'vazgecildi' });
    expect(t.akis.durum()).toBeNull();
    const kilitli = kur({ durum: { asama: 'kilitli', beklemeSn: 0 }, kilit: 'kilitli' });
    expect(await kilitli.akis.kopyayiKapat()).toStrictEqual({ basladi: false, neden: 'bilinmeyen' });
    expect([...t.olaylar, ...kilitli.olaylar]).toEqual([]);
  });

  it('GK-7: sürerken adım yöneticiden okunur, program meşguldür, hata yokken yanıt işlemez', async () => {
    const t = kur();
    const yedek = kapi<YedekAlmaSonucu>();
    t.yedek.al.mockReturnValueOnce(yedek.soz);
    await t.akis.kopyayiKapat();
    expect(t.durum()).toStrictEqual({ asama: 'kopya-kapatiliyor', adim: 'dosyalar', hata: null });
    expect(t.akis.mesgulMu()).toBe(true);
    t.akis.kapatmaYaniti('yinele');
    t.akis.kapatmaYaniti('vazgec');
    expect(t.yedek.al).toHaveBeenCalledTimes(1);
    yedek.coz(TAMAM);
    await bekle(kapali(t));
  });

  it('GK-7: klasör kopyası olmadı: işaret yazılmaz, hata `klasor-yok`; "Yeniden dene" sürdürür, "Vazgeç" kilitli bırakır', async () => {
    for (const kopya of ['olmadi', 'klasor-secilmedi'] as const) {
      const t = kur();
      t.yedek.al.mockResolvedValue({ tamam: true, kopya });
      await t.akis.kopyayiKapat();
      await bekle(durdu(t));
      expect(t.durum()).toStrictEqual({ asama: 'kopya-kapatiliyor', adim: null, hata: 'klasor-yok' });
      expect(t.akis.mesgulMu()).toBe(false);
      t.akis.kapatmaYaniti('yinele');
      expect(t.durum()).toMatchObject({ hata: null });
      await bekle(durdu(t));
      expect(t.yedek.al).toHaveBeenCalledTimes(2);
      t.d.temel = { asama: 'kilitli', beklemeSn: 0 };
      t.akis.kapatmaYaniti('vazgec');
      expect(t.durum().asama).toBe('kilitli');
      expect(t.c.kopyayiKapaliYaz).not.toHaveBeenCalled();
      expect(t.g.durdur).not.toHaveBeenCalled();
      expect(t.d.isaret).toBeNull();
    }
  });

  it('GK-7: yedek alınamazsa nedeni, yedek ya da işaret hata fırlatırsa `bilinmeyen`; kopya kapanmaz', async () => {
    const t = kur();
    t.yedek.al.mockResolvedValueOnce({ tamam: false, hata: 'yer-yok' });
    await t.akis.kopyayiKapat();
    await bekle(durdu(t));
    expect(t.durum()).toMatchObject({ hata: 'yer-yok' });
    t.yedek.al.mockRejectedValueOnce(new Error('x'));
    t.akis.kapatmaYaniti('yinele');
    await bekle(durdu(t));
    expect(t.durum()).toMatchObject({ hata: 'bilinmeyen' });
    t.c.kopyayiKapaliYaz.mockImplementationOnce(() => {
      throw new Error('x');
    });
    t.akis.kapatmaYaniti('yinele');
    await bekle(durdu(t));
    expect(t.durum()).toMatchObject({ hata: 'bilinmeyen' });
    expect(t.g.durdur).not.toHaveBeenCalled();
  });

  it('GK-7: yedek sırasında program kapanıyorsa işaret yazılmaz', async () => {
    const t = kur();
    t.yedek.al.mockImplementationOnce(async () => {
      t.d.cikiliyor = true;
      return TAMAM;
    });
    await t.akis.kopyayiKapat();
    await new Promise((coz) => setTimeout(coz, 20));
    expect(t.c.kopyayiKapaliYaz).not.toHaveBeenCalled();
  });

  it('kapalı kopyadan geri yükleme: güvenlik yedeği yok; düşerse "Devam" kapalı ekrana döner, başarırsa program açılır', async () => {
    const t = kur({ arkaUc: false });
    t.d.isaret = { tarih: TARIH };
    expect(t.akis.kopyaKapaliMi()).toBe(true);
    expect(t.durum()).toStrictEqual({ asama: 'kopya-kapali', tarih: TARIH });
    await sinanmis(t);
    t.c.geriYukle.mockResolvedValueOnce({ tamam: false, hata: 'yer-yok' });
    t.akis.baslat();
    await bekle(bittiMi(t));
    t.akis.cik();
    await bekle(kapali(t));
    await sinanmis(t);
    t.c.geriYukle.mockImplementationOnce(async (is) => {
      expect(is.eskiyiSakla).toBe(false);
      t.d.isaret = null; // çekirdek işareti takastan sonra siler
      return { tamam: true };
    });
    t.akis.baslat();
    await bekle(bittiMi(t));
    expect(t.yedek.al).not.toHaveBeenCalled();
    t.akis.cik();
    expect(t.durum().asama).toBe('kilitli');
  });
});

it('GK-4: günlüğe yol, dosya adı ve anahtar yazılmaz', async () => {
  const t = kur();
  await sinanmis(t, { tur: 'parola', sir: 'GizliUydurma' });
  t.c.geriYukle.mockRejectedValueOnce(new Error(path.join(yedekler, AD)));
  t.akis.baslat();
  await bekle(bittiMi(t));
  t.akis.cik();
  expect(t.gunluk.length).toBeGreaterThan(0);
  for (const parca of ['GizliUydurma', 'ilkyedek', 'yedekler', 'ilkadim-akis']) expect(t.gunluk.join('\n')).not.toContain(parca);
});
