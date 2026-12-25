// Oturum sonu yardımcısının sarmalayıcısı nobetciBaslat (Y7-6 kartı A7, P4-1, G10).
//
// Gerçek yardımcı .bin\nobetci\ilkadim-nobetci.exe ile koşar (ön koşul: npm run nobetci-derle; yoksa test ATLANMAZ,
// açık mesajla düşer). Veri kökü os.tmpdir() altında tek kullanımlıktır; küme kurulmaz (yardımcı yalnız oturum sonu
// sorusunda kümeye bakar). Testin başlattığı her yardımcı sarmalayıcının durdur() çağrısıyla (süreç tanıtıcısı
// üzerinden) sonlandırılır; çıplak numara kullanılmaz, çünkü çıkmış sürecin numarasını Windows başka bir sürece
// verebilir. Kök silinir. `spawn` gerçektir; yalnız argümanları kaydeden bir sarmalayıcıdan geçer (Y9-1c kartı P2-4).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { nobetciBaslat, type Nobetci } from '../src/cekirdek/surec/nobetci.ts';
import { postgrestPidDosyasi } from '../src/cekirdek/surec/postgrest.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { kimlikCanliMi, MASAUSTU_KOKU, surecKimligi } from './yardimci/gecici-kok.ts';

const UZUN = 60_000;

const baslatmalar = vi.hoisted((): Array<{ exe: string; argumanlar: readonly string[] }> => []);

vi.mock('node:child_process', async (asliniAl) => {
  const asil = await asliniAl<typeof import('node:child_process')>();
  return {
    ...asil,
    spawn: (exe: string, argumanlar: readonly string[], secenek: Parameters<typeof asil.spawn>[2]) => {
      baslatmalar.push({ exe, argumanlar });
      return asil.spawn(exe, argumanlar, secenek);
    },
  };
});

type Kayit = { d: 'bilgi' | 'uyari' | 'hata'; o: string; a?: Record<string, unknown> };

// Bellekte tutan günlük.
function bellekGunlugu(): { gunluk: Gunluk; kayitlar: Kayit[] } {
  const kayitlar: Kayit[] = [];
  return {
    kayitlar,
    gunluk: {
      bilgi: (o, a) => void kayitlar.push({ d: 'bilgi', o, a }),
      uyari: (o, a) => void kayitlar.push({ d: 'uyari', o, a }),
      hata: (o, _h, a) => void kayitlar.push({ d: 'hata', o, a }),
    },
  };
}

let kok: string;
let yollar: Yollar;
const baslatilanlar: Nobetci[] = [];

async function bekle(kosul: () => boolean | Promise<boolean>, sureMs: number): Promise<boolean> {
  const son = Date.now() + sureMs;
  while (Date.now() < son) {
    if (await kosul()) return true;
    await new Promise((coz) => setTimeout(coz, 50));
  }
  return kosul();
}

function nobetciGunlugu(): string {
  const dosya = path.join(yollar.gunlukDizini, 'nobetci.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

beforeAll(() => {
  const tmp = os.tmpdir();
  if (!/^[\x20-\x7e]*$/.test(tmp)) throw new Error(`Geçici klasör ASCII değil (${tmp})`);
  kok = fs.mkdtempSync(path.join(tmp, 'ilkadim-surec-nobetci-'));
  yollar = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } });
  if (!fs.existsSync(yollar.nobetciExe)) {
    throw new Error(`${yollar.nobetciExe} yok; önce "npm run nobetci-derle" koşulmalı (test atlanmaz)`);
  }
});

afterAll(async () => {
  for (const n of baslatilanlar) await n.durdur();
  if (kok !== undefined) await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}, UZUN);

describe('nobetciBaslat', () => {
  it('dosya yoksa nobetci-yok uyarısı, pid null; durdur() hatasız', async () => {
    const { gunluk, kayitlar } = bellekGunlugu();
    const n = nobetciBaslat({ yollar: { ...yollar, nobetciExe: path.join(kok, 'olmayan', 'ilkadim-nobetci.exe') }, gunluk });
    expect(n.pid).toBeNull();
    expect(kayitlar).toEqual([{ d: 'uyari', o: 'nobetci-yok', a: undefined }]);
    await expect(n.durdur()).resolves.toBeUndefined();
  });

  it('yol çalıştırılamıyorsa (klasör) nobetci-baslatilamadi uyarısı, pid null; durdur() hatasız', async () => {
    const { gunluk, kayitlar } = bellekGunlugu();
    const klasor = path.join(kok, 'klasor.exe');
    fs.mkdirSync(klasor, { recursive: true });
    const n = nobetciBaslat({ yollar: { ...yollar, nobetciExe: klasor }, gunluk });
    expect(n.pid).toBeNull();
    expect(kayitlar.map((k) => [k.d, k.o])).toEqual([['uyari', 'nobetci-baslatilamadi']]);
    await expect(n.durdur()).resolves.toBeUndefined();
  });

  it('dosya varken nobetci-basladi; yardımcı bu süreci üst süreç bilir; durdur() sonrası yok, ikinci durdur() hatasız', async () => {
    const { gunluk, kayitlar } = bellekGunlugu();
    const n = nobetciBaslat({ yollar, gunluk });
    if (n.pid !== null) baslatilanlar.push(n);
    expect(n.pid).not.toBeNull();
    expect(kayitlar).toEqual([{ d: 'bilgi', o: 'nobetci-basladi', a: { pid: n.pid } }]);
    try {
      // Günlük klasörü yoktu: sarmalayıcı açar, yardımcı ilk satırını yazar.
      expect(await bekle(() => nobetciGunlugu().includes(` basladi ust=${process.pid} `), 15_000)).toBe(true);
      const kimlik = await surecKimligi(n.pid as number);
      expect(await kimlikCanliMi(kimlik)).toBe(true);

      await n.durdur();
      expect(await kimlikCanliMi(kimlik)).toBe(false);
      await expect(n.durdur()).resolves.toBeUndefined();
      // durdur ile çıkış uyarı değildir.
      expect(kayitlar.map((k) => k.o)).toEqual(['nobetci-basladi']);
    } finally {
      await n.durdur();
    }
  }, UZUN);

  it('yardımcı dört argümanla başlar; dördüncüsü PostgREST sarmalayıcısının numara dosyasının yoludur', async () => {
    const { gunluk } = bellekGunlugu();
    baslatmalar.length = 0;
    const n = nobetciBaslat({ yollar, gunluk });
    if (n.pid !== null) baslatilanlar.push(n);
    try {
      expect(baslatmalar).toEqual([
        {
          exe: yollar.nobetciExe,
          argumanlar: [
            String(process.pid),
            yollar.pgKumesi,
            path.join(yollar.gunlukDizini, 'nobetci.log'),
            path.join(yollar.calismaDizini, 'postgrest.pid'),
          ],
        },
      ]);
      expect(baslatmalar[0].argumanlar[3]).toBe(postgrestPidDosyasi(yollar));
    } finally {
      await n.durdur();
    }
  }, UZUN);

  it('yardımcı dışarıdan sonlandırılınca nobetci-cikti uyarısı, yeniden başlatılmaz; sonraki durdur() hatasız', async () => {
    const { gunluk, kayitlar } = bellekGunlugu();
    const n = nobetciBaslat({ yollar, gunluk });
    if (n.pid !== null) baslatilanlar.push(n);
    expect(n.pid).not.toBeNull();
    try {
      const kimlik = await surecKimligi(n.pid as number);
      process.kill(n.pid as number);
      expect(await bekle(() => kayitlar.some((k) => k.o === 'nobetci-cikti'), 5_000)).toBe(true);
      expect(await kimlikCanliMi(kimlik)).toBe(false);
      const cikti = kayitlar.find((k) => k.o === 'nobetci-cikti');
      expect(cikti?.d).toBe('uyari');
      expect(Object.keys(cikti?.a ?? {})).toEqual(['kod']);

      await expect(n.durdur()).resolves.toBeUndefined();
      await new Promise((coz) => setTimeout(coz, 500));
      expect(kayitlar.map((k) => k.o)).toEqual(['nobetci-basladi', 'nobetci-cikti']);
    } finally {
      await n.durdur();
    }
  }, UZUN);
});
