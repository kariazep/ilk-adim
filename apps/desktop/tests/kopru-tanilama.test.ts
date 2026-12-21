// Tanılama köprüsü (Y7-5 kartı A1, P1-3): tek `invoke` kanalı, gönderen denetimi, kayıt penceresi ve dosya yazımı.
// `electron` taklit edilir; işleyici kaydedildiği kanal adıyla doğrudan çağrılır. Yazılan her dosya bu testin
// `os.tmpdir()` altında yarattığı geçici klasöre düşer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KaydetSonucu } from '../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

type Isleyici = (olay: unknown, ham?: unknown) => Promise<unknown>;
const isleyiciler = new Map<string, Isleyici>();
const showSaveDialogSync = vi.fn<(...argumanlar: unknown[]) => string | undefined>();
let indirilenler = '';

vi.mock('electron', () => ({
  ipcMain: {
    handle: (kanal: string, isleyici: Isleyici) => {
      isleyiciler.set(kanal, isleyici);
    },
  },
  dialog: { showSaveDialogSync: (...argumanlar: unknown[]) => showSaveDialogSync(...argumanlar) },
  BrowserWindow: { fromWebContents: () => null },
  app: { getPath: () => indirilenler },
}));

const { KANALLAR } = await import('../src/ana/kopru-kanallari.ts');
const { tanilamaKoprusunuBagla } = await import('../src/ana/kopruler/tanilama.ts');
const { ANA_MESAJLAR } = await import('../src/mesajlar/ana.ts');

function olay(url: string, anaCerceve = true): unknown {
  const cerceve = { url };
  return { senderFrame: cerceve, sender: { mainFrame: anaCerceve ? cerceve : { url } } };
}
const UYGUN = olay('app://ilkadim/index.html');

function sahteGunluk(): Gunluk & { satirlar: string[] } {
  const satirlar: string[] = [];
  const yaz = (duzey: string, o: string, h: unknown, a: unknown): void => void satirlar.push(JSON.stringify([duzey, o, h ?? null, a ?? null]));
  return {
    satirlar,
    bilgi: (o, a) => yaz('bilgi', o, undefined, a),
    uyari: (o, a) => yaz('uyari', o, undefined, a),
    hata: (o, h, a) => yaz('hata', o, h, a),
  };
}

let kok: string;
let gunlukDizini: string;
let gunluk: ReturnType<typeof sahteGunluk>;
let disk: { diskSifreleme: () => { durum: 'acik' } } | null;

beforeEach(() => {
  isleyiciler.clear();
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-kopru-tanilama-'));
  indirilenler = path.join(kok, 'indirilenler');
  gunlukDizini = path.join(kok, 'gunluk');
  fs.mkdirSync(gunlukDizini, { recursive: true });
  fs.writeFileSync(
    path.join(gunlukDizini, 'ilkadim.log'),
    `${JSON.stringify({ z: '2026-12-15T06:00:00.000Z', d: 'bilgi', o: 'acilis', a: { surum: '0.7.5', paketli: false } })}\n`,
  );
  gunluk = sahteGunluk();
  disk = { diskSifreleme: () => ({ durum: 'acik' }) };
  showSaveDialogSync.mockReset();
  tanilamaKoprusunuBagla({
    gunluk,
    tanilama: { gunlukDizini, dosyalarDizini: path.join(kok, 'dosyalar'), surum: '0.7.5', paketli: false },
    arkaUcAl: () => disk,
  });
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

function cagir(o: unknown = UYGUN): Promise<KaydetSonucu> {
  const isleyici = isleyiciler.get(KANALLAR.tanilamaKaydet);
  if (isleyici === undefined) throw new Error('tanilamaKaydet bağlanmadı');
  return isleyici(o) as Promise<KaydetSonucu>;
}

/** Günlükte ne seçilen yol, ne geçici kök, ne de dosya adı geçer. */
function gunlukteYolYok(yol: string): void {
  for (const satir of gunluk.satirlar) {
    expect(satir.includes(kok), 'geçici kök').toBe(false);
    expect(satir.includes(path.basename(yol)), 'dosya adı').toBe(false);
  }
}

describe('tanılama köprüsü', () => {
  it('TK-1: kanal adı A1 ile birebir ve bağlanır', () => {
    expect(KANALLAR.tanilamaKaydet).toBe('ilkadim:tanilama-kaydet');
    expect([...isleyiciler.keys()]).toEqual([KANALLAR.tanilamaKaydet]);
  });

  it('TK-2: kayıt penceresi Türkçe başlık, metin süzgeci ve desene uyan varsayılan adla açılır', async () => {
    showSaveDialogSync.mockReturnValue(undefined);
    await cagir();
    expect(showSaveDialogSync).toHaveBeenCalledTimes(1);
    const secenekler = showSaveDialogSync.mock.calls[0].at(-1) as {
      title: string;
      defaultPath: string;
      filters: Array<{ name: string; extensions: string[] }>;
    };
    expect(secenekler.title).toBe(ANA_MESAJLAR.tanilama.baslik);
    expect(secenekler.filters).toEqual([{ name: ANA_MESAJLAR.tanilama.suzgec, extensions: ['txt'] }]);
    expect(path.dirname(secenekler.defaultPath)).toBe(indirilenler);
    expect(path.basename(secenekler.defaultPath)).toMatch(/^IlkAdim-Tanilama-\d{4}-\d{2}-\d{2}\.txt$/);
  });

  it('TK-3: pencere boş dönerse vazgecildi, dosya yazılmaz', async () => {
    showSaveDialogSync.mockReturnValue(undefined);
    expect(await cagir()).toStrictEqual({ durum: 'vazgecildi' });
    showSaveDialogSync.mockReturnValue('');
    expect(await cagir()).toStrictEqual({ durum: 'vazgecildi' });
    expect(fs.existsSync(indirilenler)).toBe(false);
    expect(fs.readdirSync(kok).sort()).toEqual(['gunluk']);
    expect(gunluk.satirlar.every((s) => s.includes('"tanilama-kaydet"') && s.includes('vazgecildi'))).toBe(true);
  });

  it('TK-4: yol dönerse dosya UTF-8 (BOM yok) yazılır, ilk satır A3 başlığı; kaydedildi; günlükte yol yok', async () => {
    const yol = path.join(kok, 'secilen', 'tanilama-ornek.txt');
    fs.mkdirSync(path.dirname(yol));
    showSaveDialogSync.mockReturnValue(yol);
    expect(await cagir()).toStrictEqual({ durum: 'kaydedildi' });
    const bayt = fs.readFileSync(yol);
    expect(bayt[0]).not.toBe(0xef);
    const metin = bayt.toString('utf8');
    expect(metin.split('\n')[0]).toBe('İLK ADIM tanılama dosyası');
    expect(metin).toContain('Disk şifrelemesi: acik');
    expect(metin).toContain('acilis surum=0.7.5 paketli=false');
    expect(metin.includes(kok)).toBe(false);
    expect(gunluk.satirlar).toHaveLength(1);
    const [duzey, olayAdi, , ayrinti] = JSON.parse(gunluk.satirlar[0]) as [string, string, unknown, Record<string, unknown>];
    expect([duzey, olayAdi]).toEqual(['bilgi', 'tanilama-kaydet']);
    expect(ayrinti).toStrictEqual({ durum: 'kaydedildi', bayt: bayt.length, satir: 1 });
    gunlukteYolYok(yol);
  });

  it('TK-5: arka uç yokken disk satırı "okunamadı" yazılır, dosya yine kaydedilir', async () => {
    disk = null;
    const yol = path.join(kok, 'tanilama-ornek.txt');
    showSaveDialogSync.mockReturnValue(yol);
    expect(await cagir()).toStrictEqual({ durum: 'kaydedildi' });
    expect(fs.readFileSync(yol, 'utf8')).toContain('Disk şifrelemesi: okunamadı');
  });

  it('TK-6: yazma hatasında hata döner, işleyici fırlatmaz; günlükte yalnız durum ve kod', async () => {
    const yol = path.join(kok, 'olmayan-klasor', 'alt', 'tanilama-ornek.txt');
    showSaveDialogSync.mockReturnValue(yol);
    await expect(cagir()).resolves.toStrictEqual({ durum: 'hata' });
    expect(fs.existsSync(yol)).toBe(false);
    expect(gunluk.satirlar).toHaveLength(1);
    const [duzey, olayAdi, hata, ayrinti] = JSON.parse(gunluk.satirlar[0]) as [string, string, unknown, unknown];
    expect([duzey, olayAdi, hata]).toEqual(['hata', 'tanilama-kaydet', null]);
    expect(ayrinti).toStrictEqual({ durum: 'hata', kod: 'ENOENT' });
    gunlukteYolYok(yol);
  });

  it('TK-7: pencere açılırken fırlatırsa da hata döner', async () => {
    showSaveDialogSync.mockImplementation(() => {
      throw new Error('pencere');
    });
    await expect(cagir()).resolves.toStrictEqual({ durum: 'hata' });
  });

  it('TK-8: yabancı gönderen ve alt çerçeve reddedilir; pencere açılmaz, dosya yazılmaz', async () => {
    showSaveDialogSync.mockReturnValue(path.join(kok, 'x.txt'));
    expect(await cagir(olay('https://ornek.test/'))).toStrictEqual({ durum: 'hata' });
    expect(await cagir(olay('app://ilkadim/index.html', false))).toStrictEqual({ durum: 'hata' });
    expect(await cagir({ senderFrame: null, sender: { mainFrame: null } })).toStrictEqual({ durum: 'hata' });
    expect(showSaveDialogSync).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(kok, 'x.txt'))).toBe(false);
    expect(gunluk.satirlar).toHaveLength(3);
    for (const satir of gunluk.satirlar) expect(JSON.parse(satir)).toEqual(['uyari', 'tanilama-kaydet', null, { durum: 'reddedildi' }]);
  });
});
