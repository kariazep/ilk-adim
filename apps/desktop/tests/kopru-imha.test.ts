// Bekleyen imha köprüsü (Y7-3 kartı A3, P2-7): üç `invoke` kanalı, gönderen denetimi, kapalı devre. `electron`ın
// `ipcMain`i taklit edilir; işleyiciler kaydedildikleri kanal adıyla doğrudan çağrılır.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImhaDurumu, ImhaOnaySonucu } from '../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import type { KilitDurumu } from '../src/cekirdek/kilit/yonetici.ts';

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
const { imhaKoprusunuBagla } = await import('../src/ana/kopruler/imha.ts');

const SAYILAR = { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 };
const DURUM: ImhaDurumu = { tamam: true, sayilar: SAYILAR, hatirlat: true };
const ONAY: ImhaOnaySonucu = { tamam: true, silinen: SAYILAR };

/** Uygulama kökeninden yüklenmiş ana çerçeve (ya da `anaCerceve: false` ile alt çerçeve). */
function olay(url: string, anaCerceve = true): unknown {
  const cerceve = { url };
  return { senderFrame: cerceve, sender: { mainFrame: anaCerceve ? cerceve : { url } } };
}
const UYGUN = olay('app://ilkadim/index.html');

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
    imha: {
      durum: vi.fn(async (): Promise<ImhaDurumu> => DURUM),
      onayla: vi.fn<(beklenen: unknown) => Promise<ImhaOnaySonucu>>(async () => ONAY),
      ertele: vi.fn(async () => true),
    },
  };
}

let gunluk: ReturnType<typeof sahteGunluk>;
let arkaUc: ReturnType<typeof sahteArkaUc> | null;

function cagir(kanal: string, ham?: unknown, o: unknown = UYGUN): Promise<unknown> {
  const isleyici = isleyiciler.get(kanal);
  if (isleyici === undefined) throw new Error(`${kanal} bağlanmadı`);
  return isleyici(o, ham);
}

/** Üç kanal da kapalı devre yanıtı verir. */
async function kapaliDevre(o: unknown = UYGUN): Promise<void> {
  expect(await cagir(KANALLAR.imhaDurumu, undefined, o)).toStrictEqual({ tamam: false });
  expect(await cagir(KANALLAR.imhaOnayla, SAYILAR, o)).toStrictEqual({ tamam: false, hata: 'bilinmeyen' });
  expect(await cagir(KANALLAR.imhaErtele, undefined, o)).toBe(false);
}

function kaynakCagrilmadi(): void {
  expect(arkaUc?.imha.durum).not.toHaveBeenCalled();
  expect(arkaUc?.imha.onayla).not.toHaveBeenCalled();
  expect(arkaUc?.imha.ertele).not.toHaveBeenCalled();
}

beforeEach(() => {
  isleyiciler.clear();
  gunluk = sahteGunluk();
  arkaUc = null;
  imhaKoprusunuBagla({ gunluk, arkaUcAl: () => arkaUc });
});

describe('bekleyen imha köprüsü', () => {
  it('kanal adları kartla birebir ve üçü de bağlanır', () => {
    expect(KANALLAR.imhaDurumu).toBe('ilkadim:imha-durumu');
    expect(KANALLAR.imhaOnayla).toBe('ilkadim:imha-onayla');
    expect(KANALLAR.imhaErtele).toBe('ilkadim:imha-ertele');
    expect(Object.keys(KANALLAR)).toHaveLength(41);
    expect([...isleyiciler.keys()].sort()).toEqual(
      [KANALLAR.imhaDurumu, KANALLAR.imhaOnayla, KANALLAR.imhaErtele].sort(),
    );
  });

  it('kilit açık ve arka uç varken: her kanal yalnız kendi işini çağırır, beklenen sayılar olduğu gibi iletilir', async () => {
    arkaUc = sahteArkaUc('acik');
    expect(await cagir(KANALLAR.imhaDurumu)).toStrictEqual(DURUM);
    expect(arkaUc.imha.onayla).not.toHaveBeenCalled();
    expect(arkaUc.imha.ertele).not.toHaveBeenCalled();
    expect(await cagir(KANALLAR.imhaErtele)).toBe(true);
    expect(arkaUc.imha.onayla).not.toHaveBeenCalled();
    expect(await cagir(KANALLAR.imhaOnayla, SAYILAR)).toStrictEqual(ONAY);
    expect(arkaUc.imha.onayla.mock.calls).toEqual([[SAYILAR]]);
    expect(arkaUc.imha.durum).toHaveBeenCalledTimes(1);
    expect(arkaUc.imha.ertele).toHaveBeenCalledTimes(1);
    expect(gunluk.satirlar).toEqual([]);
  });

  it('yanıt yalnız sözleşmedeki alanları taşır', async () => {
    arkaUc = sahteArkaUc('acik');
    const fazlaSayilar = { ...SAYILAR, yol: 'C:\\gizli' };
    arkaUc.imha.durum.mockResolvedValueOnce({ ...DURUM, sayilar: fazlaSayilar, ham: 1 } as unknown as ImhaDurumu);
    expect(await cagir(KANALLAR.imhaDurumu)).toStrictEqual(DURUM);
    arkaUc.imha.durum.mockResolvedValueOnce({ tamam: false, ham: 1 } as unknown as ImhaDurumu);
    expect(await cagir(KANALLAR.imhaDurumu)).toStrictEqual({ tamam: false });
    arkaUc.imha.onayla.mockResolvedValueOnce({ ...ONAY, silinen: fazlaSayilar, ham: 1 } as unknown as ImhaOnaySonucu);
    expect(await cagir(KANALLAR.imhaOnayla, SAYILAR)).toStrictEqual(ONAY);
    // Y8-3 kartı G10: imha öncesi yedek alınamazsa `yedek-alinamadi` sayfaya olduğu gibi gider.
    for (const hata of ['degisti', 'yedek-alinamadi', 'bilinmeyen'] as const) {
      arkaUc.imha.onayla.mockResolvedValueOnce({ tamam: false, hata, ham: 1 } as unknown as ImhaOnaySonucu);
      expect(await cagir(KANALLAR.imhaOnayla, SAYILAR)).toStrictEqual({ tamam: false, hata });
    }
    arkaUc.imha.ertele.mockResolvedValueOnce(false);
    expect(await cagir(KANALLAR.imhaErtele)).toBe(false);
  });

  it('arka uç yokken üçü de kapalı devre', async () => {
    await kapaliDevre();
  });

  for (const kilit of ['kilitli', 'parola-yok', 'bozuk'] as const) {
    it(`uygulama kilidi ${kilit} iken üçü de kapalı devre ve kaynak çağrılmaz`, async () => {
      arkaUc = sahteArkaUc(kilit);
      await kapaliDevre();
      kaynakCagrilmadi();
    });
  }

  it('yabancı gönderen (başka köken, alt çerçeve, çerçevesiz) reddedilir: kapalı devre ve günlükte reddedildi', async () => {
    arkaUc = sahteArkaUc('acik');
    const yabancilar = [
      olay('https://ornek.com/'),
      olay('app://baska/index.html'),
      olay('app://ilkadim/index.html', false),
      { senderFrame: null, sender: { mainFrame: null } },
    ];
    for (const o of yabancilar) await kapaliDevre(o);
    kaynakCagrilmadi();
    expect(gunluk.satirlar).toEqual(
      yabancilar.flatMap(() =>
        ['imha-durumu-kopru', 'imha-onayla-kopru', 'imha-ertele-kopru'].map((o) => [
          'uyari', o, undefined, { durum: 'reddedildi' },
        ]),
      ),
    );
  });

  it('kaynak hata fırlatırsa kapalı devre; günlüğe yalnız olay adı ve durum', async () => {
    arkaUc = sahteArkaUc('acik');
    const patla = async (): Promise<never> => {
      throw new Error('C:\\gizli\\yol');
    };
    arkaUc.imha.durum.mockImplementation(patla);
    arkaUc.imha.onayla.mockImplementation(patla);
    arkaUc.imha.ertele.mockImplementation(patla);
    await kapaliDevre();
    expect(gunluk.satirlar).toEqual(
      ['imha-durumu-kopru', 'imha-onayla-kopru', 'imha-ertele-kopru'].map((o) => [
        'hata', o, undefined, { durum: 'hata' },
      ]),
    );
  });
});
