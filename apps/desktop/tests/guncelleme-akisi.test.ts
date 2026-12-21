// Güncelleme akışı (Y8-5 kartı P2, G10, L6, L7, L8, L-11): kurulum sırası. Yönetici, arka uç, pencere ve kurucu
// taklittir ve çağrıldıkları sırayı `olaylar`a yazar; hiçbir kurucu çalışmaz.
import { describe, expect, it, vi } from 'vitest';
import type {
  AcilisDurumu,
  GuncellemeAsamasi,
  GuncellemeKurSonucu,
  YedekAdimi,
  YedekAlmaSonucu,
} from '../../../packages/shared/src/masaustu-kopru.js';
import { guncellemeAkisi } from '../src/ana/guncelleme-akisi.ts';
import type { KurucuSonucu } from '../src/ana/guncelleyici.ts';

const TAMAM: YedekAlmaSonucu = { tamam: true, kopya: 'tamam' };

function kur(secenek: { yedek?: YedekAlmaSonucu | Error; durdu?: boolean; kurucu?: KurucuSonucu | Error } = {}) {
  const olaylar: string[] = [];
  const gunluk: Array<[string, string, unknown]> = [];
  const d = {
    asama: 'hazir' as GuncellemeAsamasi,
    acilis: { asama: 'hazir', donus: null } as AcilisDurumu,
    cikiliyor: false,
    toren: false,
    yedekSuren: null as YedekAdimi | null,
    arkaUc: true,
  };
  const yedek = {
    al: vi.fn<(neden: string) => Promise<YedekAlmaSonucu>>(async (neden) => {
      olaylar.push(`yedek:${neden}`);
      if (secenek.yedek instanceof Error) throw secenek.yedek;
      return secenek.yedek ?? TAMAM;
    }),
    durum: vi.fn(() => ({ suren: d.yedekSuren })),
  };
  const yonetici = {
    durum: vi.fn(() => ({ asama: d.asama })),
    kurulamadi: vi.fn(() => void olaylar.push('kurulamadi')),
  };
  const g = {
    kapiyaGec: vi.fn(async () => {
      olaylar.push('kapi');
      return true;
    }),
    kilitle: vi.fn(() => void olaylar.push('kilitle')),
    durdur: vi.fn(async () => {
      olaylar.push('durdur');
      return secenek.durdu ?? true;
    }),
    ac: vi.fn(async () => {
      olaylar.push('ac');
      return true;
    }),
    kurucuyuBaslat: vi.fn((): KurucuSonucu => {
      olaylar.push('kurucu');
      if (secenek.kurucu instanceof Error) throw secenek.kurucu;
      return secenek.kurucu ?? 'basladi';
    }),
    cik: vi.fn(() => void olaylar.push('cik')),
  };
  const akis = guncellemeAkisi({
    gunluk: {
      bilgi: (o, a) => void gunluk.push(['bilgi', o, a]),
      uyari: (o, a) => void gunluk.push(['uyari', o, a]),
      hata: (o, _h, a) => void gunluk.push(['hata', o, a]),
    },
    yonetici,
    acilisDurumu: () => d.acilis,
    arkaUcAl: () => (d.arkaUc ? { yedek } : null),
    cikiliyorMu: () => d.cikiliyor,
    torenAcikMi: () => d.toren,
    ...g,
  });
  return { akis, d, olaylar, gunluk, yedek, yonetici, g };
}

/** Söz çözülmeyebilir (kurulum başladı): bekleyen işler biter, sonuç varsa döner. */
async function sonuc(soz: Promise<GuncellemeKurSonucu>): Promise<GuncellemeKurSonucu | 'cozulmedi'> {
  const bekleme = new Promise<'cozulmedi'>((coz) => setTimeout(() => coz('cozulmedi'), 20));
  return Promise.race([soz, bekleme]);
}

const kurulumOlaylari = (gunluk: Array<[string, string, unknown]>): unknown[] =>
  gunluk.filter(([, o]) => o === 'guncelleme-kurulum').map(([, , a]) => a);

describe('guncelleme akışı — yedek (GN-24)', () => {
  it('GN-24: yedek alınamazsa yedek-alinamadi; kapıya geçilmez, arka uç durdurulmaz, kurucu 0 kez', async () => {
    const t = kur({ yedek: { tamam: false, hata: 'yer-yok' } });
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'yedek-alinamadi', hata: 'yer-yok' });
    expect(t.yedek.al.mock.calls).toEqual([['guncelleme']]);
    expect(t.olaylar).toEqual(['yedek:guncelleme']);
    expect(t.g.kapiyaGec).not.toHaveBeenCalled();
    expect(t.g.durdur).not.toHaveBeenCalled();
    expect(t.g.kurucuyuBaslat).not.toHaveBeenCalled();
    expect(t.akis.guncelleniyorMu()).toBe(false);
    expect(t.akis.mesgulMu()).toBe(false);
    expect(kurulumOlaylari(t.gunluk)).toEqual([{ adim: 'yedek', durum: 'hata' }]);
  });

  it('GN-24: yedek işi fırlatırsa yedek-alinamadi (bilinmeyen)', async () => {
    const t = kur({ yedek: new Error('beklenmeyen') });
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'yedek-alinamadi', hata: 'bilinmeyen' });
    expect(t.g.kurucuyuBaslat).not.toHaveBeenCalled();
  });
});

describe('guncelleme akışı — ön koşul ve engel (GN-25, L8)', () => {
  const durumlar: Array<[string, (d: ReturnType<typeof kur>['d']) => void, GuncellemeKurSonucu]> = [
    ['aşama bos', (d) => void (d.asama = 'bos'), { durum: 'hazir-degil' }],
    ['aşama indiriliyor', (d) => void (d.asama = 'indiriliyor'), { durum: 'hazir-degil' }],
    ['aşama denetleniyor', (d) => void (d.asama = 'denetleniyor'), { durum: 'hazir-degil' }],
    ['açılış kilitli', (d) => void (d.acilis = { asama: 'kilitli', beklemeSn: 0 }), { durum: 'hazir-degil' }],
    ['açılış geri yükleme', (d) => void (d.acilis = { asama: 'geri-yukleme', giris: 'ayar' }), { durum: 'hazir-degil' }],
    ['açılış ilk kurulum', (d) => void (d.acilis = { asama: 'kurulum-gerekli' }), { durum: 'hazir-degil' }],
    ['açılış sır kurtarma', (d) => void (d.acilis = { asama: 'sir-kurtarma', beklemeSn: 0 }), { durum: 'hazir-degil' }],
    ['açılış kapanıyor', (d) => void (d.acilis = { asama: 'kapaniyor', adim: null, hata: null }), { durum: 'hazir-degil' }],
    ['çıkış sürüyor', (d) => void (d.cikiliyor = true), { durum: 'hazir-degil' }],
    ['arka uç yok', (d) => void (d.arkaUc = false), { durum: 'hazir-degil' }],
    ['tören penceresi açık', (d) => void (d.toren = true), { durum: 'engelli', neden: 'toren' }],
    ['yedek sürüyor', (d) => void (d.yedekSuren = 'dosyalar'), { durum: 'engelli', neden: 'yedek-suruyor' }],
  ];
  for (const [ad, ayarla, beklenen] of durumlar) {
    it(`GN-25: ${ad} → ${beklenen.durum}; yedek alınmaz, hiçbir adım koşmaz`, async () => {
      const t = kur();
      ayarla(t.d);
      expect(await sonuc(t.akis.kur())).toEqual(beklenen);
      expect(t.olaylar).toEqual([]);
      expect(kurulumOlaylari(t.gunluk)).toEqual([]);
    });
  }

  it('GN-25: engel() tören önce, sonra yedek; ikisi yoksa null', () => {
    const t = kur();
    expect(t.akis.engel()).toBeNull();
    t.d.yedekSuren = 'kopya';
    expect(t.akis.engel()).toBe('yedek-suruyor');
    t.d.toren = true;
    expect(t.akis.engel()).toBe('toren');
    t.d.arkaUc = false;
    expect(t.akis.engel()).toBe('toren');
  });

  it('GN-25: akış sürerken gelen ikinci istek hazir-degil döner, ikinci yedek alınmaz', async () => {
    const t = kur();
    let coz: (s: YedekAlmaSonucu) => void = () => undefined;
    t.yedek.al.mockImplementationOnce(
      (neden) =>
        new Promise<YedekAlmaSonucu>((c) => {
          t.olaylar.push(`yedek:${neden}`);
          coz = c;
        }),
    );
    const ilk = t.akis.kur();
    expect(t.akis.mesgulMu()).toBe(true);
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'hazir-degil' });
    coz(TAMAM);
    expect(await sonuc(ilk)).toBe('cozulmedi');
    expect(t.yedek.al).toHaveBeenCalledTimes(1);
  });

  it('GN-25: yedek bitince program kapanıyorsa kapıya geçilmez, kurucu başlamaz', async () => {
    const t = kur();
    t.yedek.al.mockImplementationOnce(async () => {
      t.d.cikiliyor = true;
      return TAMAM;
    });
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'hazir-degil' });
    expect(t.g.kapiyaGec).not.toHaveBeenCalled();
    expect(t.g.kurucuyuBaslat).not.toHaveBeenCalled();
  });
});

describe('guncelleme akışı — sıra (GN-26, L6, L7)', () => {
  it('GN-26: başarılı yolda sıra yedek → kapı → kilitle → durdur → kurucu → çıkış; söz çözülmez', async () => {
    const t = kur();
    const soz = t.akis.kur();
    expect(t.akis.mesgulMu()).toBe(true);
    expect(await sonuc(soz)).toBe('cozulmedi');
    expect(t.olaylar).toEqual(['yedek:guncelleme', 'kapi', 'kilitle', 'durdur', 'kurucu', 'cik']);
    expect(t.akis.guncelleniyorMu()).toBe(true);
    expect(t.yonetici.kurulamadi).not.toHaveBeenCalled();
    expect(kurulumOlaylari(t.gunluk)).toEqual([
      { adim: 'yedek', durum: 'tamam' },
      { adim: 'durdurma', durum: 'tamam' },
      { adim: 'kurucu', durum: 'tamam' },
    ]);
  });

  it('GN-26: kapı sayfasına geçilirken aşama guncelleniyor olur (kapı ilk yoklamada görür)', async () => {
    const t = kur();
    const gorulen: boolean[] = [];
    t.g.kapiyaGec.mockImplementationOnce(async () => {
      gorulen.push(t.akis.guncelleniyorMu());
      t.olaylar.push('kapi');
      return true;
    });
    void t.akis.kur();
    await sonuc(Promise.resolve({ durum: 'hazir-degil' }));
    expect(gorulen).toEqual([true]);
  });

  it('GN-26: paketsiz çalıştırmada kurucu paketsiz döner, program çıkar; günlükte durum paketsiz', async () => {
    const t = kur({ kurucu: 'paketsiz' });
    expect(await sonuc(t.akis.kur())).toBe('cozulmedi');
    expect(t.olaylar).toEqual(['yedek:guncelleme', 'kapi', 'kilitle', 'durdur', 'kurucu', 'cik']);
    expect(kurulumOlaylari(t.gunluk).at(-1)).toEqual({ adim: 'kurucu', durum: 'paketsiz' });
  });

  it('GN-26: arka uç süresinde durmazsa kurucu 0 kez, arka uç yeniden açılır, yönetici kurulamadi', async () => {
    const t = kur({ durdu: false });
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'kurulamadi' });
    expect(t.olaylar).toEqual(['yedek:guncelleme', 'kapi', 'kilitle', 'durdur', 'kurulamadi', 'ac']);
    expect(t.g.kurucuyuBaslat).not.toHaveBeenCalled();
    expect(t.g.cik).not.toHaveBeenCalled();
    expect(t.akis.guncelleniyorMu()).toBe(false);
    expect(t.akis.mesgulMu()).toBe(false);
    expect(kurulumOlaylari(t.gunluk)).toEqual([
      { adim: 'yedek', durum: 'tamam' },
      { adim: 'durdurma', durum: 'hata' },
    ]);
  });

  it('GN-26: kurucu başlamazsa (ya da fırlatırsa) arka uç yeniden açılır, yönetici kurulamadi, çıkılmaz', async () => {
    for (const kurucu of ['baslamadi', new Error('spawn')] as const) {
      const t = kur({ kurucu });
      expect(await sonuc(t.akis.kur())).toEqual({ durum: 'kurulamadi' });
      expect(t.olaylar).toEqual(['yedek:guncelleme', 'kapi', 'kilitle', 'durdur', 'kurucu', 'kurulamadi', 'ac']);
      expect(t.g.cik).not.toHaveBeenCalled();
      expect(t.akis.guncelleniyorMu()).toBe(false);
      expect(kurulumOlaylari(t.gunluk).at(-1)).toEqual({ adim: 'kurucu', durum: 'hata' });
    }
  });

  it('GN-26: kapı sayfasına geçilemezse ("Sayfada kal") hazir-degil; kilitlenmez, durdurulmaz', async () => {
    const t = kur();
    t.g.kapiyaGec.mockImplementationOnce(async () => {
      t.olaylar.push('kapi');
      return false;
    });
    expect(await sonuc(t.akis.kur())).toEqual({ durum: 'hazir-degil' });
    expect(t.olaylar).toEqual(['yedek:guncelleme', 'kapi']);
    expect(t.akis.guncelleniyorMu()).toBe(false);
  });

  it('GN-26: günlük olaylarında yalnız adim ve durum anahtarları', async () => {
    const t = kur({ kurucu: 'baslamadi' });
    await sonuc(t.akis.kur());
    for (const a of kurulumOlaylari(t.gunluk)) expect(Object.keys(a as object).sort()).toEqual(['adim', 'durum']);
  });
});
