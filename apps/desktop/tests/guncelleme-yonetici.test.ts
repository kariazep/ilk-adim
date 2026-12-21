// Güncelleme yöneticisi (Y8-5 kartı GN-8 … GN-13; G1 – G4, G6, L2, L3, L-11). Sahte güncelleyici ve sahte saatle; gerçek
// kütüphane ve ağ yoktur. Yalnız setTimeout / clearTimeout sahtedir: söz kuyruğu `setImmediate` ile boşaltılır.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GuncellemeDogrulamaHatasi,
  guncellemeYoneticisi,
  type Guncelleyici,
  type GuncellemeYoneticisi,
} from '../src/cekirdek/guncelleme/yonetici.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

const SANIYE = 1000;
const SAAT = 3_600_000;
const GUN = 24 * SAAT;
const KURULU = '0.9.0';
const SIMDI = Date.parse('2026-12-18T07:00:00.000Z');
// Hata iletisi adres ve yol taşır: günlüğe düşmemeli (GN-13).
const ADRESLI_HATA = 'https://github.com/kariazep/ilk-adim-kurulum/releases C:\\Users\\kisi\\AppData';
const NOT_METNI = 'Gizli not metni';

interface Satir {
  duzey: string;
  olay: string;
  hata?: unknown;
  ayrinti?: Record<string, unknown>;
}

function sahteGunluk(): { gunluk: Gunluk; satirlar: Satir[] } {
  const satirlar: Satir[] = [];
  return {
    satirlar,
    gunluk: {
      bilgi: (olay, ayrinti) => satirlar.push({ duzey: 'bilgi', olay, ayrinti }),
      uyari: (olay, ayrinti) => satirlar.push({ duzey: 'uyari', olay, ayrinti }),
      hata: (olay, hata, ayrinti) => satirlar.push({ duzey: 'hata', olay, hata, ayrinti }),
    },
  };
}

type DenetimYaniti = { surum: string; notlar: unknown } | null | Error | Promise<{ surum: string; notlar: unknown } | null>;
type IndirmeYaniti = 'tamam' | Error | Promise<void>;

// Her çağrı kuyruktan bir yanıt alır; kuyruk boşsa denetim "yok", indirme "tamam" döner.
function sahteGuncelleyici(): {
  guncelleyici: Guncelleyici;
  denetimler: DenetimYaniti[];
  indirmeler: IndirmeYaniti[];
  ilerlemeler: number[];
  sayac: { denetle: number; indir: number };
} {
  const denetimler: DenetimYaniti[] = [];
  const indirmeler: IndirmeYaniti[] = [];
  const ilerlemeler: number[] = [];
  const sayac = { denetle: 0, indir: 0 };
  return {
    denetimler,
    indirmeler,
    ilerlemeler,
    sayac,
    guncelleyici: {
      denetle: async () => {
        sayac.denetle += 1;
        const yanit = denetimler.shift() ?? null;
        if (yanit instanceof Error) throw yanit;
        return yanit;
      },
      indir: async (ilerleme) => {
        sayac.indir += 1;
        for (const yuzde of ilerlemeler) ilerleme(yuzde);
        const yanit = indirmeler.shift() ?? 'tamam';
        if (yanit instanceof Error) throw yanit;
        if (yanit !== 'tamam') await yanit;
      },
    },
  };
}

function erteleme<T>(): { soz: Promise<T>; coz: (deger: T) => void; reddet: (hata: unknown) => void } {
  let coz: (deger: T) => void = () => undefined;
  let reddet: (hata: unknown) => void = () => undefined;
  const soz = new Promise<T>((c, r) => {
    coz = c;
    reddet = r;
  });
  return { soz, coz, reddet };
}

// Söz kuyruğunu boşaltır (setImmediate sahte değildir).
async function bosalt(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await new Promise((c) => setImmediate(c));
}

let saat = SIMDI;
let acik: GuncellemeYoneticisi[] = [];

function kur(
  s: ReturnType<typeof sahteGuncelleyici>,
  g: ReturnType<typeof sahteGunluk>,
  etkin = true,
): GuncellemeYoneticisi {
  const y = guncellemeYoneticisi({ surum: KURULU, etkin, guncelleyici: s.guncelleyici, gunluk: g.gunluk, simdi: () => saat });
  acik.push(y);
  return y;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  saat = SIMDI;
});

afterEach(() => {
  for (const y of acik) y.durdur();
  acik = [];
  vi.useRealTimers();
});

describe('güncelleme yöneticisi — zaman (GN-8)', () => {
  it('GN-8 — baslat: 59 sn denetim yok, 60. sn bir denetim, 24 saat sonra ikinci; durdur sonrası hiç', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());
    y.baslat();
    y.baslat(); // ikinci baslat ikinci sayaç kurmaz
    await vi.advanceTimersByTimeAsync(59 * SANIYE);
    expect(s.sayac.denetle).toBe(0);
    await vi.advanceTimersByTimeAsync(1 * SANIYE);
    expect(s.sayac.denetle).toBe(1);
    await vi.advanceTimersByTimeAsync(GUN - SANIYE);
    expect(s.sayac.denetle).toBe(1);
    await vi.advanceTimersByTimeAsync(SANIYE);
    expect(s.sayac.denetle).toBe(2);
    y.durdur();
    await vi.advanceTimersByTimeAsync(3 * GUN);
    expect(s.sayac.denetle).toBe(2);
    await y.denetle();
    expect(s.sayac.denetle).toBe(2);
  });

  it('GN-8 — elle denetim sürerken gelen ikinci istek yeni denetim başlatmaz, ikisi aynı sonucu bekler', async () => {
    const s = sahteGuncelleyici();
    const yanit = erteleme<{ surum: string; notlar: unknown } | null>();
    s.denetimler.push(yanit.soz);
    const y = kur(s, sahteGunluk());
    const birinci = y.denetle();
    const ikinci = y.denetle();
    await bosalt();
    expect(s.sayac.denetle).toBe(1);
    expect(y.durum().asama).toBe('denetleniyor');
    let biten = 0;
    void birinci.then(() => (biten += 1));
    void ikinci.then(() => (biten += 1));
    await bosalt();
    expect(biten).toBe(0);
    yanit.coz(null);
    await Promise.all([birinci, ikinci]);
    expect(s.sayac.denetle).toBe(1);
    expect(y.durum().asama).toBe('bos');
  });

  it('GN-8 — kendiliğinden denetim sürerken elle istek onu bekler; ikinci denetim başlamaz', async () => {
    const s = sahteGuncelleyici();
    const yanit = erteleme<{ surum: string; notlar: unknown } | null>();
    s.denetimler.push(yanit.soz);
    const y = kur(s, sahteGunluk());
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    const elle = y.denetle();
    await bosalt();
    expect(s.sayac.denetle).toBe(1);
    yanit.coz(null);
    await elle;
    expect(s.sayac.denetle).toBe(1);
  });
});

describe('güncelleme yöneticisi — akış (GN-9)', () => {
  it('GN-9 — yeni sürüm: indiriliyor (yüzde ilerler) → hazir (sürüm ve temiz notlar)', async () => {
    const s = sahteGuncelleyici();
    const indirme = erteleme<void>();
    s.denetimler.push({ surum: '0.9.1', notlar: '<p>Yeni <b>ekran</b></p><script>kotu()</script>' });
    s.indirmeler.push(indirme.soz);
    s.ilerlemeler.push(10, 55.6, 140, -3);
    const y = kur(s, sahteGunluk());
    expect(y.durum()).toEqual({
      surum: KURULU,
      etkin: true,
      asama: 'bos',
      yeniSurum: null,
      notlar: null,
      yuzde: null,
      sonDenetim: null,
      sonHata: null,
    });
    await y.denetle();
    await bosalt();
    const indirilirken = y.durum();
    expect(indirilirken.asama).toBe('indiriliyor');
    expect(indirilirken.yeniSurum).toBe('0.9.1');
    // Yüzde 0 – 100 aralığında tamsayıdır; son bildirilen değer (−3) sıfıra çekilir.
    expect(indirilirken.yuzde).toBe(0);
    expect(indirilirken.sonDenetim).toBe(new Date(SIMDI).toISOString());
    indirme.coz();
    await bosalt();
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1', notlar: 'Yeni ekran', yuzde: null });
  });

  it('GN-9 — indirilirken yüzde ilerler ve 0 – 100 aralığında yuvarlanır', async () => {
    const s = sahteGuncelleyici();
    let bildir: (yuzde: number) => void = () => undefined;
    const indirme = erteleme<void>();
    s.guncelleyici.indir = async (ilerleme) => {
      s.sayac.indir += 1;
      bildir = ilerleme;
      await indirme.soz;
    };
    s.denetimler.push({ surum: '0.9.1', notlar: null });
    const y = kur(s, sahteGunluk());
    await y.denetle();
    await bosalt();
    expect(y.durum().yuzde).toBe(0);
    bildir(12.4);
    expect(y.durum().yuzde).toBe(12);
    bildir(55.6);
    expect(y.durum().yuzde).toBe(56);
    bildir(250);
    expect(y.durum().yuzde).toBe(100);
    bildir(Number.NaN);
    expect(y.durum().yuzde).toBe(100);
    indirme.coz();
    await bosalt();
    expect(y.durum()).toMatchObject({ asama: 'hazir', yuzde: null, notlar: null });
  });

  it('GN-9 — kendiliğinden turda ulaşılamama: aşama bos, sonHata null, günlükte olay; sonraki turda yeniden denenir', async () => {
    const s = sahteGuncelleyici();
    const g = sahteGunluk();
    s.denetimler.push(new Error(ADRESLI_HATA), { surum: '0.9.1', notlar: null });
    const y = kur(s, g);
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    expect(y.durum()).toMatchObject({ asama: 'bos', sonHata: null, sonDenetim: null });
    expect(g.satirlar.filter((l) => l.olay === 'guncelleme-denetim').map((l) => l.ayrinti)).toEqual([
      { tur: 'kendiliginden', durum: 'baglanti' },
    ]);
    await vi.advanceTimersByTimeAsync(GUN);
    await bosalt();
    expect(s.sayac.denetle).toBe(2);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1', sonHata: null });
  });

  it('GN-9 — kendiliğinden turda özet hatası: aşama bos, sonHata null, günlükte olay; sonraki turda yeniden indirilir', async () => {
    const s = sahteGuncelleyici();
    const g = sahteGunluk();
    s.denetimler.push({ surum: '0.9.1', notlar: NOT_METNI }, { surum: '0.9.1', notlar: NOT_METNI });
    s.indirmeler.push(new GuncellemeDogrulamaHatasi());
    const y = kur(s, g);
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    await bosalt();
    expect(s.sayac.indir).toBe(1);
    expect(y.durum()).toMatchObject({ asama: 'bos', yeniSurum: null, notlar: null, yuzde: null, sonHata: null });
    expect(g.satirlar.filter((l) => l.olay === 'guncelleme-indirme').map((l) => l.ayrinti)).toEqual([
      { durum: 'basladi', surum: '0.9.1' },
      { durum: 'dogrulama', surum: '0.9.1' },
    ]);
    await vi.advanceTimersByTimeAsync(GUN);
    await bosalt();
    expect(s.sayac.indir).toBe(2);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1', sonHata: null });
  });

  it('GN-9 — hazir iken kendiliğinden denetim ulaşılamazsa hazır güncelleme kaybolmaz', async () => {
    const s = sahteGuncelleyici();
    s.denetimler.push({ surum: '0.9.1', notlar: null }, new Error(ADRESLI_HATA));
    const y = kur(s, sahteGunluk());
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    await bosalt();
    expect(y.durum().asama).toBe('hazir');
    await vi.advanceTimersByTimeAsync(GUN);
    await bosalt();
    expect(s.sayac.denetle).toBe(2);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1', sonHata: null });
  });
});

describe('güncelleme yöneticisi — elle denetimin hataları (GN-10)', () => {
  it('GN-10 — ulaşılamama → baglanti; özet → dogrulama; başka indirme hatası → bilinmeyen; başarılı denetim siler', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());

    s.denetimler.push(new Error(ADRESLI_HATA));
    await y.denetle();
    expect(y.durum()).toMatchObject({ asama: 'bos', sonHata: 'baglanti', sonDenetim: null });

    s.denetimler.push({ surum: '0.9.1', notlar: null });
    s.indirmeler.push(new GuncellemeDogrulamaHatasi());
    saat = SIMDI + SAAT;
    await y.denetle();
    await bosalt();
    expect(y.durum()).toMatchObject({ asama: 'bos', sonHata: 'dogrulama', yeniSurum: null });

    s.denetimler.push({ surum: '0.9.1', notlar: null });
    s.indirmeler.push(new Error(ADRESLI_HATA));
    await y.denetle();
    await bosalt();
    expect(y.durum()).toMatchObject({ asama: 'bos', sonHata: 'bilinmeyen' });

    s.denetimler.push(null);
    saat = SIMDI + 2 * SAAT;
    await y.denetle();
    expect(y.durum()).toMatchObject({
      asama: 'bos',
      sonHata: null,
      sonDenetim: new Date(SIMDI + 2 * SAAT).toISOString(),
    });
  });

  it('GN-10 — kendiliğinden turun hatası önceki elle hatayı değiştirmez', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());
    s.denetimler.push(new Error(ADRESLI_HATA));
    await y.denetle();
    expect(y.durum().sonHata).toBe('baglanti');
    s.denetimler.push({ surum: '0.9.1', notlar: null });
    s.indirmeler.push(new GuncellemeDogrulamaHatasi());
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    await bosalt();
    // Denetim başarılıydı (sonHata silindi); indirmenin hatası kendiliğinden turda yazılmaz.
    expect(y.durum()).toMatchObject({ asama: 'bos', sonHata: null });
  });
});

describe('güncelleme yöneticisi — sürüm kuralları ve kurulamadı (GN-11)', () => {
  it('GN-11 — kuruludan eski, eşit ve ön sürüm ekli sürüm indirilmez', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());
    for (const surum of ['0.8.0', KURULU, '1.0.0-beta.1', 'bozuk', '']) {
      s.denetimler.push({ surum, notlar: NOT_METNI });
      await y.denetle();
      await bosalt();
      expect(y.durum()).toMatchObject({ asama: 'bos', yeniSurum: null, notlar: null, sonHata: null });
    }
    expect(s.sayac.indir).toBe(0);
  });

  it('GN-11 — hazir iken daha yeni sürüm gelince o indirilir ve hazır olur; aynı sürüm yeniden indirilmez', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());
    s.denetimler.push({ surum: '0.9.1', notlar: 'bir' });
    await y.denetle();
    await bosalt();
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1', notlar: 'bir' });
    s.denetimler.push({ surum: '0.9.1', notlar: 'bir' });
    await y.denetle();
    await bosalt();
    expect(s.sayac.indir).toBe(1);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1' });
    s.denetimler.push({ surum: '0.9.2', notlar: 'iki' });
    await y.denetle();
    await bosalt();
    expect(s.sayac.indir).toBe(2);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.2', notlar: 'iki' });
  });

  it('GN-11 — kurulamadi() aşamayı bos yapar; sonraki denetim yeniden indirir', async () => {
    const s = sahteGuncelleyici();
    const y = kur(s, sahteGunluk());
    s.denetimler.push({ surum: '0.9.1', notlar: 'bir' }, { surum: '0.9.1', notlar: 'bir' });
    await y.denetle();
    await bosalt();
    expect(y.durum().asama).toBe('hazir');
    y.kurulamadi();
    expect(y.durum()).toMatchObject({ asama: 'bos', yeniSurum: null, notlar: null, yuzde: null });
    await y.denetle();
    await bosalt();
    expect(s.sayac.indir).toBe(2);
    expect(y.durum()).toMatchObject({ asama: 'hazir', yeniSurum: '0.9.1' });
  });
});

describe('güncelleme yöneticisi — etkin değil (GN-12)', () => {
  it('GN-12 — etkin: false iken baslat ve denetle güncelleyiciyi hiç çağırmaz; durum etkin false, aşama bos', async () => {
    const s = sahteGuncelleyici();
    s.denetimler.push({ surum: '0.9.1', notlar: null });
    const g = sahteGunluk();
    const y = kur(s, g, false);
    y.baslat();
    await vi.advanceTimersByTimeAsync(3 * GUN);
    await y.denetle();
    await bosalt();
    expect(s.sayac).toEqual({ denetle: 0, indir: 0 });
    expect(y.durum()).toEqual({
      surum: KURULU,
      etkin: false,
      asama: 'bos',
      yeniSurum: null,
      notlar: null,
      yuzde: null,
      sonDenetim: null,
      sonHata: null,
    });
    expect(g.satirlar).toEqual([]);
  });
});

describe('güncelleme yöneticisi — günlük (GN-13)', () => {
  it('GN-13 — olaylarda yalnız L-11 alanları; adres, yol, hata iletisi ve not metni yok', async () => {
    const s = sahteGuncelleyici();
    const g = sahteGunluk();
    const y = kur(s, g);
    s.denetimler.push(
      new Error(ADRESLI_HATA),
      { surum: '0.9.1', notlar: NOT_METNI },
      { surum: '0.9.1', notlar: NOT_METNI },
      { surum: '0.9.2', notlar: NOT_METNI },
      null,
    );
    s.indirmeler.push(new GuncellemeDogrulamaHatasi(), new Error(ADRESLI_HATA), 'tamam');
    y.baslat();
    await vi.advanceTimersByTimeAsync(60 * SANIYE);
    for (let i = 0; i < 4; i += 1) {
      await y.denetle();
      await bosalt();
    }
    expect(s.sayac).toEqual({ denetle: 5, indir: 3 });

    const izinli: Record<string, readonly string[]> = {
      'guncelleme-denetim': ['tur', 'durum', 'surum'],
      'guncelleme-indirme': ['durum', 'surum'],
    };
    expect(g.satirlar.length).toBeGreaterThan(0);
    for (const satir of g.satirlar) {
      expect(Object.keys(izinli)).toContain(satir.olay);
      expect(satir.hata).toBeUndefined();
      for (const anahtar of Object.keys(satir.ayrinti ?? {})) expect(izinli[satir.olay]).toContain(anahtar);
    }
    const metin = JSON.stringify(g.satirlar);
    for (const yasak of ['http', 'github', '\\\\', 'Users', NOT_METNI, 'kariazep']) expect(metin).not.toContain(yasak);
    expect(g.satirlar.map((l) => [l.olay, l.ayrinti])).toEqual([
      ['guncelleme-denetim', { tur: 'kendiliginden', durum: 'baglanti' }],
      ['guncelleme-denetim', { tur: 'elle', durum: 'yeni', surum: '0.9.1' }],
      ['guncelleme-indirme', { durum: 'basladi', surum: '0.9.1' }],
      ['guncelleme-indirme', { durum: 'dogrulama', surum: '0.9.1' }],
      ['guncelleme-denetim', { tur: 'elle', durum: 'yeni', surum: '0.9.1' }],
      ['guncelleme-indirme', { durum: 'basladi', surum: '0.9.1' }],
      ['guncelleme-indirme', { durum: 'bilinmeyen', surum: '0.9.1' }],
      ['guncelleme-denetim', { tur: 'elle', durum: 'yeni', surum: '0.9.2' }],
      ['guncelleme-indirme', { durum: 'basladi', surum: '0.9.2' }],
      ['guncelleme-indirme', { durum: 'tamam', surum: '0.9.2' }],
      ['guncelleme-denetim', { tur: 'elle', durum: 'guncel' }],
    ]);
  });

  it('GN-13 — geçersiz sürüm günlüğe yazılmaz', async () => {
    const s = sahteGuncelleyici();
    const g = sahteGunluk();
    const y = kur(s, g);
    s.denetimler.push({ surum: 'https://ornek/C:\\yol', notlar: null });
    await y.denetle();
    expect(g.satirlar.map((l) => l.ayrinti)).toEqual([{ tur: 'elle', durum: 'guncel' }]);
  });
});
