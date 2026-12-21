// Disk yerleşimi çekirdeği (Y7-1 kartı A2, G4; kabul P2-2 … P2-6). Testler yalnız os.tmpdir() altındaki kendi
// klasörlerine yazar; her test kendi kökünü açar ve kapanışta siler.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KOVALAR, dosyaDeposu, kovaMi, type DosyaDeposu } from '../src/cekirdek/dosyalar/depo.ts';

let ust: string; // kökün bir üstü: "kökün dışında dosya oluşmaz" iddiası burayı tarar
let kok: string;
let depo: DosyaDeposu;

beforeEach(() => {
  ust = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-depo-'));
  kok = path.join(ust, 'dosyalar');
  depo = dosyaDeposu({ dosyalarDizini: kok });
});

afterEach(() => {
  fs.rmSync(ust, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

function bayt(metin: string): Uint8Array {
  return new TextEncoder().encode(metin);
}

function kaliciYol(kova: string, kimlik: string): string {
  return path.join(kok, kova, kimlik.slice(0, 2), kimlik);
}

/** `ust` altındaki tüm dosyalar (göreli, `/` ayraçlı). */
function tumDosyalar(): string[] {
  return fs
    .readdirSync(ust, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile())
    .map((g) => path.relative(ust, path.join(g.parentPath, g.name)).split(path.sep).join('/'))
    .sort();
}

function geciciAdlari(): string[] {
  const dizin = path.join(kok, '.gecici');
  return fs.existsSync(dizin) ? fs.readdirSync(dizin) : [];
}

async function akisiOku(akis: NodeJS.ReadableStream): Promise<{ veri: Buffer; parca: number }> {
  const parcalar: Buffer[] = [];
  for await (const p of akis) parcalar.push(Buffer.isBuffer(p) ? p : Buffer.from(p));
  return { veri: Buffer.concat(parcalar), parca: parcalar.length };
}

async function koy(kova: (typeof KOVALAR)[number], kimlik: string, icerik: Uint8Array): Promise<void> {
  const gecici = await depo.geciciYaz(icerik);
  await gecici.tasi(kova, kimlik);
}

describe('kovaMi', () => {
  it('sekiz kova adı doğru; başka her değer yanlış', () => {
    expect(KOVALAR).toHaveLength(8);
    for (const k of KOVALAR) expect(kovaMi(k), k).toBe(true);
    for (const k of ['', 'Documents', 'documents/', '..', '.gecici', 'avatars', 'constructor', 'toString', ' org-logos']) {
      expect(kovaMi(k), k).toBe(false);
    }
  });
});

describe('yerleşim (G4)', () => {
  it('tasi sonrası dosya tam olarak <kök>\\<kova>\\<ilk iki hane>\\<kimlik> yolunda', async () => {
    const kimlik = randomUUID();
    await koy('documents', kimlik, bayt('merhaba'));
    expect(fs.readFileSync(kaliciYol('documents', kimlik), 'utf8')).toBe('merhaba');
    expect(tumDosyalar()).toEqual([`dosyalar/documents/${kimlik.slice(0, 2)}/${kimlik}`]);
  });

  const KOTU_KIMLIKLER = [
    '..\\x',
    '../x',
    'C:\\Windows\\x',
    '/etc/x',
    randomUUID().toUpperCase(),
    `${randomUUID()}.pdf`,
    '',
    `${randomUUID()}\\..\\..\\x`,
  ];

  it('kalıba uymayan kimlikte tasi, boyut, ac, sil hata fırlatır; kökün dışında dosya oluşmaz', async () => {
    for (const kimlik of KOTU_KIMLIKLER) {
      const gecici = await depo.geciciYaz(bayt('x'));
      await expect(gecici.tasi('documents', kimlik)).rejects.toThrow();
      await expect(depo.boyut('documents', kimlik)).rejects.toThrow();
      expect(() => depo.ac('documents', kimlik)).toThrow();
      await expect(depo.sil('documents', kimlik)).rejects.toThrow();
    }
    // Başarısız tasi geçiciyi siler; kökün içinde de dışında da hiçbir dosya kalmaz.
    expect(tumDosyalar()).toEqual([]);
  });

  it('kova sabit sekiz addan biri değilse dört işlev de hata fırlatır', async () => {
    const kimlik = randomUUID();
    const yabanci = '..' as unknown as (typeof KOVALAR)[number];
    const gecici = await depo.geciciYaz(bayt('x'));
    await expect(gecici.tasi(yabanci, kimlik)).rejects.toThrow();
    await expect(depo.boyut(yabanci, kimlik)).rejects.toThrow();
    expect(() => depo.ac(yabanci, kimlik)).toThrow();
    await expect(depo.sil(yabanci, kimlik)).rejects.toThrow();
    await expect(depo.kimlikler(yabanci)).rejects.toThrow();
    expect(tumDosyalar()).toEqual([]);
  });
});

describe('atomik yazma (G4, G5)', () => {
  it('geciciYaz sonrası kalıcı yol yok, dosya .gecici altında; tasi sonrası geçici yok ve baytlar eşit', async () => {
    const kimlik = randomUUID();
    const icerik = bayt('içerik — Türkçe ğüşiöç');
    const gecici = await depo.geciciYaz(icerik);
    expect(fs.existsSync(kaliciYol('child-photos', kimlik))).toBe(false);
    expect(geciciAdlari()).toHaveLength(1);
    await gecici.tasi('child-photos', kimlik);
    expect(geciciAdlari()).toEqual([]);
    expect(new Uint8Array(fs.readFileSync(kaliciYol('child-photos', kimlik)))).toEqual(icerik);
  });

  it('var olan dosyanın üstüne tasi eski içeriği tümüyle değiştirir', async () => {
    const kimlik = randomUUID();
    await koy('org-logos', kimlik, bayt('eski içerik uzun uzun uzun'));
    await koy('org-logos', kimlik, bayt('yeni'));
    expect(fs.readFileSync(kaliciYol('org-logos', kimlik), 'utf8')).toBe('yeni');
    expect(geciciAdlari()).toEqual([]);
  });

  it('tasi bir kez çağrılır: ikinci çağrı hata fırlatır, kalıcı dosya değişmez', async () => {
    const kimlik = randomUUID();
    const gecici = await depo.geciciYaz(bayt('bir'));
    await gecici.tasi('documents', kimlik);
    await expect(gecici.tasi('documents', randomUUID())).rejects.toThrow();
    expect(fs.readFileSync(kaliciYol('documents', kimlik), 'utf8')).toBe('bir');
  });

  it('vazgec geciciyi siler ve iki kez çağrılabilir; sonra tasi hata fırlatır', async () => {
    const gecici = await depo.geciciYaz(bayt('x'));
    await gecici.vazgec();
    await gecici.vazgec();
    expect(geciciAdlari()).toEqual([]);
    await expect(gecici.tasi('documents', randomUUID())).rejects.toThrow();
    expect(tumDosyalar()).toEqual([]);
  });

  it('tasi başarısız olursa (hedef klasörün yerinde dosya var) geçici silinir', async () => {
    const kimlik = randomUUID();
    fs.mkdirSync(path.join(kok, 'documents'), { recursive: true });
    fs.writeFileSync(path.join(kok, 'documents', kimlik.slice(0, 2)), 'engel');
    const gecici = await depo.geciciYaz(bayt('x'));
    await expect(gecici.tasi('documents', kimlik)).rejects.toThrow();
    expect(geciciAdlari()).toEqual([]);
    expect(tumDosyalar()).toEqual([`dosyalar/documents/${kimlik.slice(0, 2)}`]);
  });
});

describe('okuma', () => {
  it('tam içerik, ilk 32 bayt, son bayt; boyut doğru', async () => {
    const kimlik = randomUUID();
    const icerik = new Uint8Array(100).map((_, i) => i);
    await koy('documents', kimlik, icerik);
    expect(await depo.boyut('documents', kimlik)).toBe(100);
    expect(new Uint8Array((await akisiOku(depo.ac('documents', kimlik))).veri)).toEqual(icerik);
    const ilk = (await akisiOku(depo.ac('documents', kimlik, { bas: 0, son: 31 }))).veri;
    expect(ilk.length).toBe(32);
    expect(new Uint8Array(ilk)).toEqual(icerik.slice(0, 32));
    const son = (await akisiOku(depo.ac('documents', kimlik, { bas: 99, son: 99 }))).veri;
    expect([...son]).toEqual([99]);
  });

  it('olmayan dosyada boyut null', async () => {
    expect(await depo.boyut('documents', randomUUID())).toBeNull();
  });

  it('10 MB dosya akışla (birden çok parçada) okunur', async () => {
    const kimlik = randomUUID();
    const icerik = new Uint8Array(10 * 1024 * 1024).map((_, i) => i % 251);
    await koy('class-media', kimlik, icerik);
    expect(await depo.boyut('class-media', kimlik)).toBe(icerik.length);
    const { veri, parca } = await akisiOku(depo.ac('class-media', kimlik));
    expect(parca).toBeGreaterThan(1);
    expect(veri.length).toBe(icerik.length);
    expect(Buffer.compare(veri, Buffer.from(icerik))).toBe(0);
  });
});

describe('silme', () => {
  it('var olan dosya → true ve dosya yok; olmayan → false', async () => {
    const kimlik = randomUUID();
    await koy('payment-receipts', kimlik, bayt('x'));
    expect(await depo.sil('payment-receipts', kimlik)).toBe(true);
    expect(fs.existsSync(kaliciYol('payment-receipts', kimlik))).toBe(false);
    expect(await depo.sil('payment-receipts', kimlik)).toBe(false);
    expect(await depo.sil('payment-receipts', randomUUID())).toBe(false);
  });

  it('boşalan iki haneli klasör KALIR (aynı klasöre eşzamanlı taşımayla yarışmasın diye)', async () => {
    const kimlik = randomUUID();
    await koy('finance-documents', kimlik, bayt('x'));
    expect(await depo.sil('finance-documents', kimlik)).toBe(true);
    const klasor = path.join(kok, 'finance-documents', kimlik.slice(0, 2));
    expect(fs.statSync(klasor).isDirectory()).toBe(true);
    expect(fs.readdirSync(klasor)).toEqual([]);
  });
});

describe('yedek için silme bekletme ve tam okuma (Y8-2 kartı A2, G9, G10)', () => {
  it('YD-6 bekletme açıkken sil true döner ve dosya DURUR; bitince silinir; ikinci silmeyiBeklet hata', async () => {
    const a = randomUUID();
    const b = randomUUID();
    await koy('documents', a, bayt('a'));
    await koy('child-photos', b, bayt('b'));
    const bitir = depo.silmeyiBeklet();
    expect(() => depo.silmeyiBeklet()).toThrow();
    expect(await depo.sil('documents', a)).toBe(true);
    expect(await depo.sil('child-photos', b)).toBe(true);
    expect(await depo.sil('documents', randomUUID())).toBe(false);
    await expect(depo.sil('documents', '../x')).rejects.toThrow();
    expect(fs.readFileSync(kaliciYol('documents', a), 'utf8')).toBe('a');
    expect(fs.readFileSync(kaliciYol('child-photos', b), 'utf8')).toBe('b');
    expect((await depo.oku('documents', a))?.toString('utf8')).toBe('a');
    await bitir();
    expect(fs.existsSync(kaliciYol('documents', a))).toBe(false);
    expect(fs.existsSync(kaliciYol('child-photos', b))).toBe(false);
    // Bekletme bitince sil yeniden hemen siler; yeni bekletme açılabilir.
    const c = randomUUID();
    await koy('documents', c, bayt('c'));
    expect(await depo.sil('documents', c)).toBe(true);
    expect(fs.existsSync(kaliciYol('documents', c))).toBe(false);
    const ikinci = depo.silmeyiBeklet();
    await ikinci();
  });

  it('YD-6 oku tam içeriği verir; dosya yoksa null; kalıba uymayan kimlik hata', async () => {
    const kimlik = randomUUID();
    const icerik = new Uint8Array(3000).map((_, i) => i % 256);
    await koy('finance-documents', kimlik, icerik);
    expect(new Uint8Array((await depo.oku('finance-documents', kimlik))!)).toEqual(icerik);
    expect(await depo.oku('finance-documents', randomUUID())).toBeNull();
    await expect(depo.oku('finance-documents', '../x')).rejects.toThrow();
  });

  it('YD-7 10 MB dosya oku ile okunurken aynı kimliğe 50 kez tasi: hata 0, her okuma tek sürüm', async () => {
    const kimlik = randomUUID();
    const BOYUT = 10 * 1024 * 1024;
    const surum = (n: number): Uint8Array => new Uint8Array(BOYUT).fill(n);
    await koy('class-media', kimlik, surum(0));
    const geciciler = [];
    for (let n = 1; n <= 50; n++) geciciler.push(await depo.geciciYaz(surum(n)));

    let tasimaBitti = false;
    const hatalar: unknown[] = [];
    const okunanSurumler: number[] = [];
    const okuyucu = (async () => {
      while (!tasimaBitti) {
        try {
          const veri = await depo.oku('class-media', kimlik);
          if (veri === null || veri.length !== BOYUT) throw new Error('eksik okuma');
          const ilk = veri[0];
          if (veri.some((b) => b !== ilk)) throw new Error('karışık sürüm');
          okunanSurumler.push(ilk);
        } catch (hata) {
          hatalar.push(hata);
          // Eşzamanlı fırlatan okuma döngüyü kilitlemesin: taşımalara sıra verilir.
          await new Promise((coz) => setImmediate(coz));
        }
      }
    })();
    for (const gecici of geciciler) {
      try {
        await gecici.tasi('class-media', kimlik);
      } catch (hata) {
        hatalar.push(hata);
      }
    }
    tasimaBitti = true;
    await okuyucu;
    expect(hatalar).toEqual([]);
    expect(okunanSurumler.length).toBeGreaterThan(0);
    expect(fs.readFileSync(kaliciYol('class-media', kimlik))[0]).toBe(50);
  }, 120_000);
});

describe('kimlikler ve geciciyiBosalt', () => {
  it('kimlikler yalnız kalıba uyan ve doğru klasördeki adları döner', async () => {
    const a = randomUUID();
    const b = randomUUID();
    await koy('report-photos', a, bayt('a'));
    await koy('report-photos', b, bayt('b'));
    await koy('documents', randomUUID(), bayt('başka kova'));
    const kovaDizini = path.join(kok, 'report-photos');
    fs.writeFileSync(path.join(kovaDizini, randomUUID()), 'kova kökünde dosya'); // iki haneli klasörde değil
    fs.writeFileSync(path.join(kovaDizini, a.slice(0, 2), 'yabanci.txt'), 'yabancı');
    fs.writeFileSync(path.join(kovaDizini, a.slice(0, 2), a.toUpperCase()), 'büyük harf');
    fs.mkdirSync(path.join(kovaDizini, a.slice(0, 2), randomUUID())); // alt klasör
    const baskaOnek = randomUUID();
    const yanlisOnek = baskaOnek.startsWith('ab') ? 'cd' : 'ab'; // onaltılık ama kimliğin önekine uymuyor
    fs.mkdirSync(path.join(kovaDizini, yanlisOnek));
    fs.writeFileSync(path.join(kovaDizini, yanlisOnek, baskaOnek), 'yanlış önekli klasörde');
    fs.mkdirSync(path.join(kovaDizini, '.gecici'));
    fs.writeFileSync(path.join(kovaDizini, '.gecici', randomUUID()), 'x');
    await depo.geciciYaz(bayt('geçici'));
    expect(await depo.kimlikler('report-photos')).toEqual([a, b].sort());
  });

  it('kova klasörü yoksa kimlikler boş dizi', async () => {
    expect(await depo.kimlikler('bulletin-photos')).toEqual([]);
  });

  it('geciciyiBosalt yetim geçicileri siler ve sayıyı döner; klasör yoksa 0', async () => {
    expect(await depo.geciciyiBosalt()).toBe(0);
    const onceki = dosyaDeposu({ dosyalarDizini: kok }); // önceki açılışın deposu
    await onceki.geciciYaz(bayt('1'));
    await onceki.geciciYaz(bayt('2'));
    fs.mkdirSync(path.join(kok, '.gecici', 'alt'));
    expect(await depo.geciciyiBosalt()).toBe(3);
    expect(geciciAdlari()).toEqual([]);
  });

  it('geciciyiBosalt bu deponun süren yazmalarına dokunmaz (yükleme ile temizlik yarışmaz)', async () => {
    const kimlik = randomUUID();
    const suren = await depo.geciciYaz(bayt('süren yükleme'));
    fs.writeFileSync(path.join(kok, '.gecici', 'yetim'), 'x');
    expect(await depo.geciciyiBosalt()).toBe(1);
    await suren.tasi('documents', kimlik);
    expect(fs.readFileSync(kaliciYol('documents', kimlik), 'utf8')).toBe('süren yükleme');
  });
});
