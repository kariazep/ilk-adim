// Kilit olayları (Y6-6 kartı A11, G12, G13): güç izleyicisinin üç olayı ve boşta denetimi kilitlemeyi çağırır.
// Sahte olay yayıcı ve sahte saat kullanılır; gerçek bilgisayar kilitlenmez.
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kilitOlaylariniBagla, type KilitNedeni } from '../src/ana/kilit-olaylari.ts';

const DAKIKA = 60_000;

function kur(ek: { acik?: boolean; bostaDakika?: 5 | 10 | 15 | 30 } = {}) {
  let simdi = 1_000_000;
  let acik = ek.acik ?? true;
  const gucIzleyici = new EventEmitter();
  const nedenler: KilitNedeni[] = [];
  const olaylar = kilitOlaylariniBagla({
    gucIzleyici,
    kilitle: (neden) => {
      nedenler.push(neden);
    },
    acikMi: () => acik,
    bostaDakika: () => ek.bostaDakika ?? 10,
    simdi: () => simdi,
    aralikMs: 5_000,
  });
  return {
    gucIzleyici,
    nedenler,
    olaylar,
    ilerlet(ms: number) {
      simdi += ms;
      vi.advanceTimersByTime(5_000);
    },
    saatAyarla(ms: number) {
      simdi += ms;
    },
    acikYap(deger: boolean) {
      acik = deger;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('kilitOlaylariniBagla — Windows olayları', () => {
  it('lock-screen, suspend ve resume her biri kilitlemeyi çağırır (neden ayrı)', () => {
    const k = kur();
    k.gucIzleyici.emit('lock-screen');
    k.gucIzleyici.emit('suspend');
    k.gucIzleyici.emit('resume');
    expect(k.nedenler).toEqual(['windows-kilidi', 'uyku', 'uyanma']);
    k.olaylar.durdur();
  });

  it('başka olaylar kilitlemez', () => {
    const k = kur();
    k.gucIzleyici.emit('unlock-screen');
    k.gucIzleyici.emit('on-ac');
    expect(k.nedenler).toEqual([]);
    k.olaylar.durdur();
  });
});

describe('kilitOlaylariniBagla — boşta denetimi', () => {
  it('eşik aşılınca bir kez çağırır (sonraki denetimler yeni eşiği bekler)', () => {
    const k = kur({ bostaDakika: 10 });
    for (let i = 0; i < 119; i += 1) k.ilerlet(5_000); // 9 dk 55 sn
    expect(k.nedenler).toEqual([]);
    k.ilerlet(5_000); // 10 dk
    expect(k.nedenler).toEqual(['bosta']);
    for (let i = 0; i < 10; i += 1) k.ilerlet(5_000);
    expect(k.nedenler).toEqual(['bosta']);
    k.olaylar.durdur();
  });

  it('kilit açık değilken (acikMi false) boşta denetimi kilitlemeyi çağırmaz', () => {
    const k = kur({ acik: false });
    k.ilerlet(40 * DAKIKA);
    k.ilerlet(5_000);
    expect(k.nedenler).toEqual([]);
    k.olaylar.durdur();
  });

  it('etkinlik() sayacı sıfırlar', () => {
    const k = kur({ bostaDakika: 5 });
    k.saatAyarla(4 * DAKIKA + 50_000);
    k.olaylar.etkinlik();
    k.ilerlet(5_000);
    k.ilerlet(4 * DAKIKA);
    expect(k.nedenler).toEqual([]);
    k.ilerlet(55_000);
    expect(k.nedenler).toEqual(['bosta']);
    k.olaylar.durdur();
  });

  it('kilit açılınca (etkinlik) sayaç o andan başlar', () => {
    const k = kur({ acik: false, bostaDakika: 5 });
    k.saatAyarla(30 * DAKIKA);
    k.acikYap(true);
    k.olaylar.etkinlik();
    k.ilerlet(5_000);
    expect(k.nedenler).toEqual([]);
    k.olaylar.durdur();
  });

  it('saat 1 dakikadan çok geri alınınca kilitler (neden saat)', () => {
    const k = kur();
    k.ilerlet(-2 * DAKIKA);
    expect(k.nedenler).toEqual(['saat']);
    k.olaylar.durdur();
  });

  it('boşta süresi her denetimde yeniden okunur', () => {
    let dakika: 5 | 10 = 10;
    let simdi = 0;
    const nedenler: KilitNedeni[] = [];
    const olaylar = kilitOlaylariniBagla({
      gucIzleyici: new EventEmitter(),
      kilitle: (neden) => void nedenler.push(neden),
      acikMi: () => true,
      bostaDakika: () => dakika,
      simdi: () => simdi,
      aralikMs: 5_000,
    });
    simdi = 6 * DAKIKA;
    vi.advanceTimersByTime(5_000);
    expect(nedenler).toEqual([]);
    dakika = 5;
    vi.advanceTimersByTime(5_000);
    expect(nedenler).toEqual(['bosta']);
    olaylar.durdur();
  });
});

describe('kilitOlaylariniBagla — durdur', () => {
  it('durdur() zamanlayıcıyı ve dinleyicileri bırakır', () => {
    const k = kur({ bostaDakika: 5 });
    expect(k.gucIzleyici.listenerCount('lock-screen')).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
    k.olaylar.durdur();
    for (const olay of ['lock-screen', 'suspend', 'resume']) expect(k.gucIzleyici.listenerCount(olay)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    k.gucIzleyici.emit('lock-screen');
    k.ilerlet(60 * DAKIKA);
    expect(k.nedenler).toEqual([]);
    k.olaylar.durdur(); // ikinci çağrı hata vermez
  });
});
