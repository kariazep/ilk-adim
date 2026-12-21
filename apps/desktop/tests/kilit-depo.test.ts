// Kilit dosyası deposu: atomik yazım ve katı okuma (Y6-6 kartı A1, G3).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { kilitDosyasiniOku, kilitDosyasiniYaz, type KilitKaydi } from '../src/cekirdek/kilit/depo.ts';

const T0 = 1_800_000_000_000;

function b64(bayt: number, dolgu: number): string {
  return Buffer.alloc(bayt, dolgu).toString('base64');
}

function ornekKayit(): KilitKaydi {
  return {
    s: 2,
    parola: { tuz: b64(16, 1), N: 65_536, r: 8, p: 1, ozet: b64(32, 2) },
    emanet: { tuz: b64(16, 3), N: 65_536, r: 8, p: 1, iv: b64(12, 4), etiket: b64(16, 5), veri: b64(70, 6) },
    yedek: {
      bilgisayar: b64(230, 7),
      parola: { tuz: b64(16, 8), N: 262_144, r: 8, p: 2, iv: b64(12, 9), etiket: b64(16, 10), veri: b64(32, 11) },
      kurtarma: { tuz: b64(16, 12), N: 65_536, r: 8, p: 1, iv: b64(12, 13), etiket: b64(16, 14), veri: b64(32, 15) },
    },
    sayac: { yanlis: 2, beklemeMs: 0, baslangic: T0, sonGorulen: T0 + 5 },
    bostaDakika: 15,
  };
}

let kok: string;
let dosya: string;

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-kilit-depo-'));
  dosya = path.join(kok, 'kilit.json');
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

function hamYaz(icerik: unknown): void {
  fs.writeFileSync(dosya, typeof icerik === 'string' ? icerik : JSON.stringify(icerik));
}

describe('kilitDosyasiniYaz / kilitDosyasiniOku', () => {
  it('yazılan kayıt aynen okunur; dosya düz JSON', () => {
    kilitDosyasiniYaz(dosya, ornekKayit());
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'tamam', kayit: ornekKayit() });
    expect(JSON.parse(fs.readFileSync(dosya, 'utf8'))).toEqual(ornekKayit());
  });

  it('yazım atomik: .tmp kalmaz; var olan kaydın yerine geçer', () => {
    kilitDosyasiniYaz(dosya, ornekKayit());
    kilitDosyasiniYaz(dosya, { ...ornekKayit(), bostaDakika: 30 });
    expect(fs.readdirSync(kok)).toEqual(['kilit.json']);
    const okuma = kilitDosyasiniOku(dosya);
    expect(okuma.tur === 'tamam' && okuma.kayit.bostaDakika).toBe(30);
  });

  it('yarım .tmp varken okuma eski kaydı verir; sonraki yazım .tmp artığını ezer', () => {
    kilitDosyasiniYaz(dosya, ornekKayit());
    fs.writeFileSync(`${dosya}.tmp`, '{"s":1,"parola":{"tuz"');
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'tamam', kayit: ornekKayit() });
    kilitDosyasiniYaz(dosya, { ...ornekKayit(), bostaDakika: 5 });
    expect(fs.readdirSync(kok)).toEqual(['kilit.json']);
  });

  it('veri kökü klasörü yoksa yaratılır', () => {
    const ic = path.join(kok, 'alt', 'kilit.json');
    kilitDosyasiniYaz(ic, ornekKayit());
    expect(kilitDosyasiniOku(ic).tur).toBe('tamam');
  });

  it('dosya yok → yok', () => {
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'yok' });
  });

  it('dosya yerine klasör → okunamiyor', () => {
    fs.mkdirSync(dosya);
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'okunamiyor' });
  });

  it('YA-5 JSON değil, boş, dizi, s 1 (yedek alanıyla ya da alanı olmadan), s 3 → okunamiyor', () => {
    const { yedek: _yedek, ...yedeksiz } = ornekKayit();
    void _yedek;
    for (const icerik of ['bozuk{', '', '[]', 'null', { ...ornekKayit(), s: 1 }, { ...yedeksiz, s: 1 }, { ...ornekKayit(), s: 3 }]) {
      hamYaz(icerik);
      expect(kilitDosyasiniOku(dosya), JSON.stringify(icerik)).toEqual({ tur: 'okunamiyor' });
    }
  });

  it('YA-5 yedek alanı eksik ya da bozuk → okunamiyor', () => {
    const k = ornekKayit();
    const bozukYedekler: unknown[] = [
      undefined,
      null,
      'metin',
      { parola: k.yedek.parola, kurtarma: k.yedek.kurtarma },
      { bilgisayar: k.yedek.bilgisayar, kurtarma: k.yedek.kurtarma },
      { bilgisayar: k.yedek.bilgisayar, parola: k.yedek.parola },
      { ...k.yedek, bilgisayar: '' },
      { ...k.yedek, bilgisayar: 'base64 değil!' },
      { ...k.yedek, bilgisayar: 42 },
      { ...k.yedek, parola: { ...k.yedek.parola, iv: b64(16, 1) } },
      { ...k.yedek, kurtarma: { ...k.yedek.kurtarma, etiket: undefined } },
      { ...k.yedek, kurtarma: { ...k.yedek.kurtarma, N: 65_537 } },
    ];
    for (const yedek of bozukYedekler) {
      hamYaz({ ...k, yedek });
      expect(kilitDosyasiniOku(dosya), JSON.stringify(yedek)).toEqual({ tur: 'okunamiyor' });
    }
    hamYaz({ ...k, yedek: { ...k.yedek, fazla: 1, parola: { ...k.yedek.parola, fazla: 2 } } });
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'tamam', kayit: ornekKayit() });
  });

  it('eksik alan → okunamiyor', () => {
    for (const alan of ['parola', 'emanet', 'yedek', 'sayac', 'bostaDakika', 's'] as const) {
      const kayit: Record<string, unknown> = { ...ornekKayit() };
      delete kayit[alan];
      hamYaz(kayit);
      expect(kilitDosyasiniOku(dosya), alan).toEqual({ tur: 'okunamiyor' });
    }
    const k = ornekKayit();
    const { ozet: _ozet, ...ozetsiz } = k.parola;
    void _ozet;
    hamYaz({ ...k, parola: ozetsiz });
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'okunamiyor' });
    const { etiket: _etiket, ...etiketsiz } = k.emanet;
    void _etiket;
    hamYaz({ ...k, emanet: etiketsiz });
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'okunamiyor' });
    hamYaz({ ...k, sayac: { yanlis: 0, beklemeMs: 0, baslangic: T0 } });
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'okunamiyor' });
  });

  it('scrypt sınırları: N > 1 048 576, N ikinin kuvveti değil, r > 16, p > 4 → okunamiyor; sınırın kendisi kabul', () => {
    const k = ornekKayit();
    const bozuklar: Array<Partial<KilitKaydi['parola']>> = [
      { N: 2_097_152 },
      { N: 65_537 },
      { N: 1 },
      { N: 0 },
      { r: 17 },
      { r: 0 },
      { p: 5 },
      { p: 0 },
      { N: 65_536.5 },
    ];
    for (const bozuk of bozuklar) {
      hamYaz({ ...k, parola: { ...k.parola, ...bozuk } });
      expect(kilitDosyasiniOku(dosya), `parola ${JSON.stringify(bozuk)}`).toEqual({ tur: 'okunamiyor' });
      hamYaz({ ...k, emanet: { ...k.emanet, ...bozuk } });
      expect(kilitDosyasiniOku(dosya), `emanet ${JSON.stringify(bozuk)}`).toEqual({ tur: 'okunamiyor' });
    }
    hamYaz({ ...k, parola: { ...k.parola, N: 1_048_576, r: 16, p: 4 } });
    expect(kilitDosyasiniOku(dosya).tur).toBe('tamam');
  });

  it('bayt uzunlukları ve base64 biçimi denetlenir', () => {
    const k = ornekKayit();
    const bozukParola = [{ tuz: b64(15, 1) }, { ozet: b64(31, 2) }, { ozet: 'base64 değil!' }, { tuz: 123 }];
    for (const bozuk of bozukParola) {
      hamYaz({ ...k, parola: { ...k.parola, ...bozuk } });
      expect(kilitDosyasiniOku(dosya), JSON.stringify(bozuk)).toEqual({ tur: 'okunamiyor' });
    }
    const bozukEmanet = [{ iv: b64(16, 4) }, { etiket: b64(12, 5) }, { veri: '' }, { veri: 'a' }];
    for (const bozuk of bozukEmanet) {
      hamYaz({ ...k, emanet: { ...k.emanet, ...bozuk } });
      expect(kilitDosyasiniOku(dosya), JSON.stringify(bozuk)).toEqual({ tur: 'okunamiyor' });
    }
  });

  it('sayaç alanları negatif olmayan tam sayılar; bostaDakika dört değerden biri', () => {
    const k = ornekKayit();
    for (const sayac of [
      { ...k.sayac, yanlis: -1 },
      { ...k.sayac, yanlis: 1.5 },
      { ...k.sayac, beklemeMs: '0' },
      { ...k.sayac, baslangic: null },
      { ...k.sayac, sonGorulen: Number.MAX_VALUE },
    ]) {
      hamYaz({ ...k, sayac });
      expect(kilitDosyasiniOku(dosya), JSON.stringify(sayac)).toEqual({ tur: 'okunamiyor' });
    }
    for (const bostaDakika of [7, '15', 0, null]) {
      hamYaz({ ...k, bostaDakika });
      expect(kilitDosyasiniOku(dosya), String(bostaDakika)).toEqual({ tur: 'okunamiyor' });
    }
    for (const bostaDakika of [5, 10, 15, 30]) {
      hamYaz({ ...k, bostaDakika });
      expect(kilitDosyasiniOku(dosya).tur).toBe('tamam');
    }
  });

  it('bilinmeyen ek alanlar okunan kayda taşınmaz', () => {
    hamYaz({ ...ornekKayit(), fazla: 'x', parola: { ...ornekKayit().parola, fazla: 1 } });
    expect(kilitDosyasiniOku(dosya)).toEqual({ tur: 'tamam', kayit: ornekKayit() });
  });

  it('yazım hatasında mesajda dosya yolu ya da adı geçmez; .tmp kalmaz', () => {
    fs.mkdirSync(dosya); // hedef bir klasör: rename düşer
    let hata: unknown;
    try {
      kilitDosyasiniYaz(dosya, ornekKayit());
    } catch (e) {
      hata = e;
    }
    expect(hata).toBeInstanceOf(Error);
    const mesaj = `${String((hata as Error).message)} ${String((hata as Error).stack)}`;
    expect(mesaj).not.toContain(kok);
    expect(mesaj).not.toContain('kilit.json');
    expect(mesaj).not.toContain('ilkadim-kilit-depo-');
    expect(fs.existsSync(`${dosya}.tmp`)).toBe(false);
    expect((hata as { cause?: unknown }).cause).toBeUndefined();
  });
});
