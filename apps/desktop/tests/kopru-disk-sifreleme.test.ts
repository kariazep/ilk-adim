// Disk şifrelemesi köprüsü (Y6-7 kartı A4, P3-2): iki `invoke` kanalı, gönderen denetimi, kapalı devre. `electron`ın
// `ipcMain`i taklit edilir; işleyiciler kaydedildikleri kanal adıyla doğrudan çağrılır.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiskSifrelemeDurumu } from '../../../packages/shared/src/masaustu-kopru.js';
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
const { diskSifrelemeKoprusunuBagla } = await import('../src/ana/kopruler/disk-sifreleme.ts');

const OKUNAMADI: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'okunamadi' };

/** Uygulama kökeninden yüklenmiş ana çerçeve (ya da `anaCerceve: false` ile alt çerçeve). */
function olay(url: string, anaCerceve = true): unknown {
  const cerceve = { url };
  return { senderFrame: cerceve, sender: { mainFrame: anaCerceve ? cerceve : { url } } };
}
const UYGUN = olay('app://ilkadim/index.html');

function sahteGunluk(): Gunluk & { satirlar: Array<[string, string, unknown]> } {
  const satirlar: Array<[string, string, unknown]> = [];
  return {
    satirlar,
    bilgi: (o, a) => void satirlar.push(['bilgi', o, a]),
    uyari: (o, a) => void satirlar.push(['uyari', o, a]),
    hata: (o, _h, a) => void satirlar.push(['hata', o, a]),
  };
}

function sahteArkaUc(kilit: KilitDurumu, durum: DiskSifrelemeDurumu, yenilenen: DiskSifrelemeDurumu = durum) {
  return {
    kilit: { durum: vi.fn(() => kilit) },
    diskSifreleme: vi.fn(() => durum),
    diskSifrelemeYenile: vi.fn(async () => yenilenen),
  };
}

let gunluk: ReturnType<typeof sahteGunluk>;
let arkaUc: ReturnType<typeof sahteArkaUc> | null;

function cagir(kanal: string, o: unknown = UYGUN): Promise<unknown> {
  const isleyici = isleyiciler.get(kanal);
  if (isleyici === undefined) throw new Error(`${kanal} bağlanmadı`);
  return isleyici(o);
}

beforeEach(() => {
  isleyiciler.clear();
  gunluk = sahteGunluk();
  arkaUc = null;
  diskSifrelemeKoprusunuBagla({ gunluk, arkaUcAl: () => arkaUc });
});

describe('disk şifrelemesi köprüsü', () => {
  it('kanal adları kartla birebir ve ikisi de bağlanır', () => {
    expect(KANALLAR.diskSifreleme).toBe('ilkadim:disk-sifreleme');
    expect(KANALLAR.diskSifrelemeYenile).toBe('ilkadim:disk-sifreleme-yenile');
    expect([...isleyiciler.keys()].sort()).toEqual([KANALLAR.diskSifreleme, KANALLAR.diskSifrelemeYenile].sort());
  });

  it('kilit açık ve arka uç varken: diskSifreleme son durumu, diskSifrelemeYenile şimdi okunan durumu verir', async () => {
    arkaUc = sahteArkaUc('acik', { durum: 'kilitli', neden: 'kapali' }, { durum: 'acik' });
    expect(await cagir(KANALLAR.diskSifreleme)).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(arkaUc.diskSifrelemeYenile).not.toHaveBeenCalled();
    expect(await cagir(KANALLAR.diskSifrelemeYenile)).toEqual({ durum: 'acik' });
    expect(arkaUc.diskSifrelemeYenile).toHaveBeenCalledTimes(1);
  });

  it('yanıt yalnız izinli alanları taşır (arka uç nesnesi sayfaya geçmez)', async () => {
    const fazla = { durum: 'kilitli', neden: 'askida', ham: 5, yol: 'C:\\gizli' } as unknown as DiskSifrelemeDurumu;
    arkaUc = sahteArkaUc('acik', fazla, { durum: 'acik', ham: 1 } as unknown as DiskSifrelemeDurumu);
    expect(await cagir(KANALLAR.diskSifreleme)).toStrictEqual({ durum: 'kilitli', neden: 'askida' });
    expect(await cagir(KANALLAR.diskSifrelemeYenile)).toStrictEqual({ durum: 'acik' });
  });

  it('arka uç yokken ikisi de kilitli / okunamadi', async () => {
    expect(await cagir(KANALLAR.diskSifreleme)).toEqual(OKUNAMADI);
    expect(await cagir(KANALLAR.diskSifrelemeYenile)).toEqual(OKUNAMADI);
  });

  for (const kilit of ['kilitli', 'parola-yok', 'bozuk'] as const) {
    it(`uygulama kilidi ${kilit} iken ikisi de kilitli / okunamadi ve disk durumu sorulmaz`, async () => {
      arkaUc = sahteArkaUc(kilit, { durum: 'acik' });
      expect(await cagir(KANALLAR.diskSifreleme)).toEqual(OKUNAMADI);
      expect(await cagir(KANALLAR.diskSifrelemeYenile)).toEqual(OKUNAMADI);
      expect(arkaUc.diskSifreleme).not.toHaveBeenCalled();
      expect(arkaUc.diskSifrelemeYenile).not.toHaveBeenCalled();
    });
  }

  it('yabancı gönderen (başka köken, alt çerçeve, çerçevesiz) reddedilir: kilitli / okunamadi ve günlükte reddedildi', async () => {
    arkaUc = sahteArkaUc('acik', { durum: 'acik' });
    const yabancilar = [
      olay('https://ornek.com/'),
      olay('app://baska/index.html'),
      olay('app://ilkadim/index.html', false),
      { senderFrame: null, sender: { mainFrame: null } },
    ];
    for (const kanal of [KANALLAR.diskSifreleme, KANALLAR.diskSifrelemeYenile]) {
      for (const o of yabancilar) expect(await cagir(kanal, o)).toEqual(OKUNAMADI);
    }
    expect(arkaUc.diskSifreleme).not.toHaveBeenCalled();
    expect(arkaUc.diskSifrelemeYenile).not.toHaveBeenCalled();
    expect(gunluk.satirlar.filter(([d]) => d === 'uyari').map(([, o, a]) => [o, a])).toEqual([
      ...Array.from({ length: 4 }, () => ['disk-sifreleme-kopru', { durum: 'reddedildi' }]),
      ...Array.from({ length: 4 }, () => ['disk-sifreleme-yenile', { durum: 'reddedildi' }]),
    ]);
  });

  it('arka uç hata fırlatırsa kilitli / okunamadi; günlüğe yalnız olay adı ve durum', async () => {
    arkaUc = sahteArkaUc('acik', { durum: 'acik' });
    arkaUc.diskSifreleme.mockImplementation(() => {
      throw new Error('C:\\gizli\\yol');
    });
    arkaUc.diskSifrelemeYenile.mockRejectedValue(new Error('C:\\gizli\\yol'));
    expect(await cagir(KANALLAR.diskSifreleme)).toEqual(OKUNAMADI);
    expect(await cagir(KANALLAR.diskSifrelemeYenile)).toEqual(OKUNAMADI);
    expect(JSON.stringify(gunluk.satirlar)).not.toContain('gizli');
    expect(gunluk.satirlar.map(([d, o]) => [d, o])).toEqual([
      ['hata', 'disk-sifreleme-kopru'],
      ['hata', 'disk-sifreleme-yenile'],
    ]);
  });
});
