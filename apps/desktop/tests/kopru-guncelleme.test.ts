// Güncelleme köprüsü (Y8-5 kartı P2, G11): üç `invoke` kanalı, gönderen denetimi, kapalı devre ve köprüde hesaplanan
// `engel`. `electron`ın `ipcMain`i taklit edilir; işleyiciler kaydedildikleri kanal adıyla doğrudan çağrılır.
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type {
  GuncellemeEngeli,
  GuncellemeKurSonucu,
} from '../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import type { YoneticiDurumu } from '../src/cekirdek/guncelleme/yonetici.ts';

type Isleyici = (olay: unknown, ham?: unknown) => Promise<unknown>;
const isleyiciler = new Map<string, Isleyici>();

vi.mock('electron', () => ({
  ipcMain: {
    handle: (kanal: string, isleyici: Isleyici) => {
      isleyiciler.set(kanal, isleyici);
    },
  },
}));

const { KANALLAR } = await import('../src/ana/kopru-kanallari.ts');
const { guncellemeKoprusunuBagla } = await import('../src/ana/kopruler/guncelleme.ts');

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

const HAZIR: YoneticiDurumu = {
  surum: '0.9.0',
  etkin: true,
  asama: 'hazir',
  yeniSurum: '0.9.1',
  notlar: 'Düzeltmeler',
  yuzde: null,
  sonDenetim: '2026-12-18T08:00:00.000Z',
  sonHata: null,
};

function sahteGunluk(): Gunluk & { satirlar: Array<[string, string, unknown]> } {
  const satirlar: Array<[string, string, unknown]> = [];
  return {
    satirlar,
    bilgi: (o, a) => void satirlar.push(['bilgi', o, a]),
    uyari: (o, a) => void satirlar.push(['uyari', o, a]),
    hata: (o, _h, a) => void satirlar.push(['hata', o, a]),
  };
}

let gunluk: ReturnType<typeof sahteGunluk>;
let kilitAcik: boolean;
let durum: YoneticiDurumu & { fazla?: string };
let engel: GuncellemeEngeli | null;
let yonetici: { durum: Mock<() => YoneticiDurumu>; denetle: Mock<() => Promise<void>> };
let akis: { engel: Mock<() => GuncellemeEngeli | null>; kur: Mock<() => Promise<GuncellemeKurSonucu>> };

function cagir(kanal: string, o: unknown = UYGUN, ham?: unknown): Promise<unknown> {
  const isleyici = isleyiciler.get(kanal);
  if (isleyici === undefined) throw new Error(`${kanal} bağlanmadı`);
  return isleyici(o, ham);
}

beforeEach(() => {
  isleyiciler.clear();
  gunluk = sahteGunluk();
  kilitAcik = true;
  durum = { ...HAZIR };
  engel = null;
  yonetici = {
    durum: vi.fn(() => durum),
    denetle: vi.fn(async () => {
      durum = { ...durum, sonDenetim: '2026-12-18T09:00:00.000Z' };
    }),
  };
  akis = {
    engel: vi.fn(() => engel),
    kur: vi.fn(async (): Promise<GuncellemeKurSonucu> => ({ durum: 'kurulamadi' })),
  };
  guncellemeKoprusunuBagla({ gunluk, kilitAcikMi: () => kilitAcik, yonetici, akis });
});

describe('güncelleme köprüsü (GN-27)', () => {
  it('GN-27: kanal adları kartla birebir, üçü bağlanır', () => {
    expect(KANALLAR.guncellemeDurumu).toBe('ilkadim:guncelleme-durumu');
    expect(KANALLAR.guncellemeDenetle).toBe('ilkadim:guncelleme-denetle');
    expect(KANALLAR.guncellemeKur).toBe('ilkadim:guncelleme-kur');
    expect([...isleyiciler.keys()].sort()).toEqual(
      [KANALLAR.guncellemeDurumu, KANALLAR.guncellemeDenetle, KANALLAR.guncellemeKur].sort(),
    );
  });

  it('GN-27: kilit açık değilken durum ve denetim null, kurulum hazir-degil; yönetici ve akış çağrılmaz', async () => {
    kilitAcik = false;
    expect(await cagir(KANALLAR.guncellemeDurumu)).toBeNull();
    expect(await cagir(KANALLAR.guncellemeDenetle)).toBeNull();
    expect(await cagir(KANALLAR.guncellemeKur)).toEqual({ durum: 'hazir-degil' });
    expect(yonetici.durum).not.toHaveBeenCalled();
    expect(yonetici.denetle).not.toHaveBeenCalled();
    expect(akis.kur).not.toHaveBeenCalled();
  });

  it('GN-27: kilit açıkken durum yöneticinin durumu + engel; yalnız sözleşmedeki alanlar', async () => {
    durum = { ...HAZIR, fazla: 'sızmamalı' };
    engel = 'toren';
    expect(await cagir(KANALLAR.guncellemeDurumu)).toStrictEqual({ ...HAZIR, engel: 'toren' });
    engel = 'yedek-suruyor';
    expect(await cagir(KANALLAR.guncellemeDurumu)).toStrictEqual({ ...HAZIR, engel: 'yedek-suruyor' });
    engel = null;
    expect(await cagir(KANALLAR.guncellemeDurumu)).toStrictEqual({ ...HAZIR, engel: null });
  });

  it('GN-27: aşama hazır değilken engel her zaman null (akışa sorulmaz)', async () => {
    engel = 'toren';
    for (const asama of ['bos', 'denetleniyor', 'indiriliyor'] as const) {
      durum = { ...HAZIR, asama, yeniSurum: null };
      expect(await cagir(KANALLAR.guncellemeDurumu)).toMatchObject({ asama, engel: null });
    }
    expect(akis.engel).not.toHaveBeenCalled();
  });

  it('GN-27: denetim yöneticinin denetimini bir kez çağırır ve sonraki durumu döner', async () => {
    expect(await cagir(KANALLAR.guncellemeDenetle)).toMatchObject({ sonDenetim: '2026-12-18T09:00:00.000Z', engel: null });
    expect(yonetici.denetle).toHaveBeenCalledTimes(1);
  });

  it('GN-27: kurulum akışın sonucunu iletir (yükü yok sayar); fırlatırsa kurulamadi', async () => {
    const fazlali = { durum: 'yedek-alinamadi', hata: 'yer-yok', fazla: 1 } as const;
    akis.kur.mockResolvedValueOnce(fazlali);
    expect(await cagir(KANALLAR.guncellemeKur, UYGUN, { zorla: true })).toStrictEqual({
      durum: 'yedek-alinamadi',
      hata: 'yer-yok',
    });
    expect(akis.kur.mock.calls).toEqual([[]]);
    akis.kur.mockResolvedValueOnce({ durum: 'engelli', neden: 'toren' });
    expect(await cagir(KANALLAR.guncellemeKur)).toStrictEqual({ durum: 'engelli', neden: 'toren' });
    akis.kur.mockRejectedValueOnce(new Error('beklenmeyen'));
    expect(await cagir(KANALLAR.guncellemeKur)).toStrictEqual({ durum: 'kurulamadi' });
  });

  it('GN-27: yönetici hata verirse durum ve denetim null', async () => {
    yonetici.durum.mockImplementationOnce(() => {
      throw new Error('x');
    });
    expect(await cagir(KANALLAR.guncellemeDurumu)).toBeNull();
    yonetici.denetle.mockRejectedValueOnce(new Error('x'));
    expect(await cagir(KANALLAR.guncellemeDenetle)).toBeNull();
  });

  it('GN-27: yabancı çerçeveden gelen çağrı reddedilir ve günlüğe yazılır; yönetici ve akış çağrılmaz', async () => {
    for (const yabanci of YABANCILAR) {
      expect(await cagir(KANALLAR.guncellemeDurumu, yabanci)).toBeNull();
      expect(await cagir(KANALLAR.guncellemeDenetle, yabanci)).toBeNull();
      expect(await cagir(KANALLAR.guncellemeKur, yabanci)).toEqual({ durum: 'hazir-degil' });
    }
    expect(yonetici.durum).not.toHaveBeenCalled();
    expect(yonetici.denetle).not.toHaveBeenCalled();
    expect(akis.kur).not.toHaveBeenCalled();
    expect(gunluk.satirlar.filter(([, , a]) => (a as { durum?: string }).durum === 'reddedildi')).toHaveLength(12);
  });
});
