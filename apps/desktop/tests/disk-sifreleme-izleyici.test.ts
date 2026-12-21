// Disk şifrelemesi izleyicisi (Y6-7 kartı A1, G3, G11). Sahte saat ve sahte okuyucuyla.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { diskIzleyici, type DiskIzleyici } from '../src/cekirdek/disk-sifreleme/izleyici.ts';
import type { DiskOkuma } from '../src/cekirdek/disk-sifreleme/oku.ts';

interface Satir {
  duzey: string;
  olay: string;
  ayrinti?: Record<string, unknown>;
}

function sahteGunluk(): { gunluk: Gunluk; satirlar: Satir[] } {
  const satirlar: Satir[] = [];
  return {
    satirlar,
    gunluk: {
      bilgi: (olay, ayrinti) => satirlar.push({ duzey: 'bilgi', olay, ayrinti }),
      uyari: (olay, ayrinti) => satirlar.push({ duzey: 'uyari', olay, ayrinti }),
      hata: (olay, _hata, ayrinti) => satirlar.push({ duzey: 'hata', olay, ayrinti }),
    },
  };
}

// Sıradaki okumanın sonucu `ham` ile değiştirilir; her çağrı sayılır.
function sahteOkuyucu(ilk: number | null): { oku: () => Promise<DiskOkuma>; sayi: () => number; ayarla: (h: number | null) => void } {
  let ham = ilk;
  let sayi = 0;
  return {
    oku: () => {
      sayi += 1;
      return Promise.resolve({ ham, sureMs: 7, hata: null });
    },
    sayi: () => sayi,
    ayarla: (h) => {
      ham = h;
    },
  };
}

const acik: DiskIzleyici[] = [];
function kur(oku: () => Promise<DiskOkuma>, gunluk: Gunluk, kaynak: 'okuma' | 'test-kipi' = 'okuma'): DiskIzleyici {
  const izleyici = diskIzleyici({ oku, kaynak, gunluk });
  acik.push(izleyici);
  return izleyici;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  while (acik.length > 0) acik.pop()?.durdur();
  vi.useRealTimers();
});

describe('diskIzleyici (G3)', () => {
  it('ilk okumadan önce durum kilitli / okunamadi; ilk okuma kendiliğinden başlar', async () => {
    const { gunluk } = sahteGunluk();
    let cozulmemis: (d: DiskOkuma) => void = () => undefined;
    const bekleyen = vi.fn(() => new Promise<DiskOkuma>((coz) => (cozulmemis = coz)));
    const izleyici = kur(bekleyen, gunluk);
    expect(izleyici.durum()).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    expect(bekleyen).toHaveBeenCalledTimes(1);
    cozulmemis({ ham: 1, sureMs: 3, hata: null });
    await vi.advanceTimersByTimeAsync(0);
    expect(izleyici.durum()).toEqual({ durum: 'acik' });
  });

  it('yenile ilk okumayla birleşir (tek uçuş) ve sonucu döner', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    const sonuc = await izleyici.yenile();
    expect(sonuc).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(o.sayi()).toBe(1);
    expect(izleyici.durum()).toEqual(sonuc);
  });

  it('kilitliyken 60 sn aralıkla okur', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    expect(o.sayi()).toBe(1);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(o.sayi()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(o.sayi()).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(o.sayi()).toBe(3);
  });

  it('açıkken 10 dk aralıkla okur', async () => {
    const o = sahteOkuyucu(1);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    await vi.advanceTimersByTimeAsync(599_999);
    expect(o.sayi()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(o.sayi()).toBe(2);
  });

  it('kilitli → açık geçişinde aralık 10 dk olur; açık → kilitli geçişinde 60 sn', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    o.ayarla(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(izleyici.durum()).toEqual({ durum: 'acik' });
    expect(o.sayi()).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(o.sayi()).toBe(2);
    o.ayarla(2);
    await vi.advanceTimersByTimeAsync(540_000);
    expect(o.sayi()).toBe(3);
    expect(izleyici.durum()).toEqual({ durum: 'kilitli', neden: 'kapali' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(o.sayi()).toBe(4);
  });

  it('yenile hemen okur ve sayacı baştan kurar', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    await vi.advanceTimersByTimeAsync(30_000);
    o.ayarla(1);
    expect(await izleyici.yenile()).toEqual({ durum: 'acik' });
    expect(o.sayi()).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(o.sayi()).toBe(2);
  });

  it('yenile tek uçuş: süren okuma varken çağrılan yenileler aynı okumaya bağlanır', async () => {
    const { gunluk } = sahteGunluk();
    const cozuculer: Array<(d: DiskOkuma) => void> = [];
    const oku = vi.fn(() => new Promise<DiskOkuma>((coz) => cozuculer.push(coz)));
    const izleyici = kur(oku, gunluk);
    const a = izleyici.yenile();
    const b = izleyici.yenile();
    const c = izleyici.yenile();
    expect(oku).toHaveBeenCalledTimes(1);
    cozuculer[0]({ ham: 1, sureMs: 1, hata: null });
    expect(await Promise.all([a, b, c])).toEqual([{ durum: 'acik' }, { durum: 'acik' }, { durum: 'acik' }]);
    const d = izleyici.yenile();
    expect(oku).toHaveBeenCalledTimes(2);
    cozuculer[1]({ ham: 2, sureMs: 1, hata: null });
    expect(await d).toEqual({ durum: 'kilitli', neden: 'kapali' });
  });

  it('okuyucu hata fırlatırsa ya da reddederse durum kilitli / okunamadi; izleme sürer', async () => {
    const { gunluk } = sahteGunluk();
    let kip: 'acik' | 'firlat' | 'reddet' = 'acik';
    const oku = vi.fn((): Promise<DiskOkuma> => {
      if (kip === 'firlat') throw new Error('patladı');
      if (kip === 'reddet') return Promise.reject(new Error('reddedildi'));
      return Promise.resolve({ ham: 1, sureMs: 1, hata: null });
    });
    const izleyici = kur(oku, gunluk);
    expect(await izleyici.yenile()).toEqual({ durum: 'acik' });
    kip = 'firlat';
    expect(await izleyici.yenile()).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    kip = 'acik';
    expect(await izleyici.yenile()).toEqual({ durum: 'acik' });
    kip = 'reddet';
    expect(await izleyici.yenile()).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(oku).toHaveBeenCalledTimes(5);
  });

  it('okuma hata bildirirse ham sayı olsa bile kilitli / okunamadi', async () => {
    const { gunluk } = sahteGunluk();
    const izleyici = kur(() => Promise.resolve({ ham: 1, sureMs: 1, hata: 'zaman-asimi' }), gunluk);
    expect(await izleyici.yenile()).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
  });

  it('durdur sonrası okuma yok: zamanlayıcı temizlenir, yenile okumaz', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    izleyici.durdur();
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(o.sayi()).toBe(1);
    expect(await izleyici.yenile()).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(o.sayi()).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('süren okuma varken durdur: okuma bitince yeni zamanlayıcı kurulmaz', async () => {
    const { gunluk } = sahteGunluk();
    let coz: (d: DiskOkuma) => void = () => undefined;
    const oku = vi.fn(() => new Promise<DiskOkuma>((c) => (coz = c)));
    const izleyici = kur(oku, gunluk);
    izleyici.durdur();
    coz({ ham: 2, sureMs: 1, hata: null });
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(oku).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('aralıklar girdiyle değiştirilebilir', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk } = sahteGunluk();
    const izleyici = diskIzleyici({ oku: o.oku, kaynak: 'okuma', gunluk, kilitliAralikMs: 1_000, acikAralikMs: 5_000 });
    acik.push(izleyici);
    await izleyici.yenile();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(o.sayi()).toBe(2);
    o.ayarla(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(o.sayi()).toBe(3);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(o.sayi()).toBe(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(o.sayi()).toBe(4);
  });
});

describe('diskIzleyici günlüğü (G11)', () => {
  it('ilk okumada TEK satır: olay disk-sifreleme, alanlar durum / neden / ham / sureMs / kaynak', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk, satirlar } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    expect(satirlar).toEqual([
      { duzey: 'bilgi', olay: 'disk-sifreleme', ayrinti: { durum: 'kilitli', neden: 'kapali', ham: 2, sureMs: 7, kaynak: 'okuma' } },
    ]);
  });

  it('durum değişmeyince satır yok; değişince TEK satır; açıkken neden null', async () => {
    const o = sahteOkuyucu(2);
    const { gunluk, satirlar } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk, 'test-kipi');
    await izleyici.yenile();
    await izleyici.yenile();
    await vi.advanceTimersByTimeAsync(180_000);
    expect(satirlar).toHaveLength(1);
    o.ayarla(1);
    await izleyici.yenile();
    await izleyici.yenile();
    expect(satirlar).toHaveLength(2);
    expect(satirlar[1]).toEqual({
      duzey: 'bilgi',
      olay: 'disk-sifreleme',
      ayrinti: { durum: 'acik', neden: null, ham: 1, sureMs: 7, kaynak: 'test-kipi' },
    });
    o.ayarla(8);
    await izleyici.yenile();
    expect(satirlar).toHaveLength(3);
    expect(satirlar[2].ayrinti).toMatchObject({ durum: 'kilitli', neden: 'etkin-degil', ham: 8 });
  });

  it('aynı kilitli durumun farklı nedeni değişiklik sayılır; aynı neden farklı ham değeriyle sayılmaz', async () => {
    const o = sahteOkuyucu(0);
    const { gunluk, satirlar } = sahteGunluk();
    const izleyici = kur(o.oku, gunluk);
    await izleyici.yenile();
    o.ayarla(7);
    await izleyici.yenile();
    o.ayarla(null);
    await izleyici.yenile();
    expect(satirlar).toHaveLength(1);
    o.ayarla(5);
    await izleyici.yenile();
    expect(satirlar.map((s) => s.ayrinti?.neden)).toEqual(['okunamadi', 'askida']);
  });

  it('okuyucu fırlatırsa satırda ham null, sureMs sayı', async () => {
    const { gunluk, satirlar } = sahteGunluk();
    const izleyici = kur(() => Promise.reject(new Error('x')), gunluk);
    await izleyici.yenile();
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].ayrinti).toMatchObject({ durum: 'kilitli', neden: 'okunamadi', ham: null, kaynak: 'okuma' });
    expect(typeof satirlar[0].ayrinti?.sureMs).toBe('number');
    expect(Object.keys(satirlar[0].ayrinti ?? {}).sort()).toEqual(['durum', 'ham', 'kaynak', 'neden', 'sureMs']);
  });
});
