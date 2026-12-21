// Yetim temizliği (Y7-1 kartı A3, G6; kabul P2-7). Gerçek depo os.tmpdir() altında; kayıt listesi ve kayıt silme
// sahte işlevlerdir.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dosyaDeposu, type DosyaDeposu, type Kova } from '../src/cekirdek/dosyalar/depo.ts';
import { yetimleriTemizle } from '../src/cekirdek/dosyalar/temizlik.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

type Kayit = { kova: string; kimlik: string; boyut: number | null };
type GunlukKaydi = { duzey: 'bilgi' | 'uyari' | 'hata'; olay: string; ayrinti?: unknown };

let kok: string;
let depo: DosyaDeposu;
let kayitlar: GunlukKaydi[];
let gunluk: Gunluk;

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-temizlik-'));
  depo = dosyaDeposu({ dosyalarDizini: kok });
  kayitlar = [];
  gunluk = {
    bilgi: (olay, ayrinti) => kayitlar.push({ duzey: 'bilgi', olay, ayrinti }),
    uyari: (olay, ayrinti) => kayitlar.push({ duzey: 'uyari', olay, ayrinti }),
    hata: (olay, hata, ayrinti) => kayitlar.push({ duzey: 'hata', olay, ayrinti: { hata, ...ayrinti } }),
  };
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

function yol(kova: string, kimlik: string): string {
  return path.join(kok, kova, kimlik.slice(0, 2), kimlik);
}

async function koy(kova: Kova, kimlik: string, metin: string): Promise<void> {
  const gecici = await depo.geciciYaz(new TextEncoder().encode(metin));
  await gecici.tasi(kova, kimlik);
}

/** Önceki açılıştan kalmış geçici dosya (başka depo örneğiyle yazılır). */
async function yetimGecici(): Promise<void> {
  await dosyaDeposu({ dosyalarDizini: kok }).geciciYaz(new Uint8Array([1, 2, 3]));
}

function geciciSayisi(): number {
  const d = path.join(kok, '.gecici');
  return fs.existsSync(d) ? fs.readdirSync(d).length : 0;
}

interface Kurgu {
  cift: string; // kayıtlı ve dosyalı
  farkli: string; // kayıtlı, dosyalı, boyutu farklı
  dosyasiz: string; // kayıtlı, dosyası yok
  kayitsiz: string; // dosyası var, kaydı yok
  liste: Kayit[];
}

async function kur(): Promise<Kurgu> {
  const k: Kurgu = {
    cift: randomUUID(),
    farkli: randomUUID(),
    dosyasiz: randomUUID(),
    kayitsiz: randomUUID(),
    liste: [],
  };
  await koy('documents', k.cift, 'dört');
  await koy('child-photos', k.farkli, 'on bayt!!!');
  await koy('documents', k.kayitsiz, 'yetim');
  await yetimGecici();
  await yetimGecici();
  k.liste = [
    { kova: 'documents', kimlik: k.cift, boyut: 5 }, // 'dört' UTF-8'de 5 bayt
    { kova: 'child-photos', kimlik: k.farkli, boyut: 3 },
    { kova: 'documents', kimlik: k.dosyasiz, boyut: 10 },
  ];
  return k;
}

describe('yetimleriTemizle (G6)', () => {
  it('dosyasız kayıt kayitSil ile silinir; kayıtsız dosya silinir; çift dokunulmaz; boyut farkı sayılır', async () => {
    const k = await kur();
    const silinen: Array<{ kova: string; kimlikler: string[] }> = [];
    const sonuc = await yetimleriTemizle({
      depo,
      kayitlar: async () => k.liste,
      kayitSil: async (kova, kimlikler) => {
        silinen.push({ kova, kimlikler: [...kimlikler] });
        return kimlikler.length;
      },
      gunluk,
    });
    expect(sonuc).toEqual({ dosyasizKayit: 1, kayitsizDosya: 1, gecici: 2, boyutFarki: 1 });
    expect(silinen).toEqual([{ kova: 'documents', kimlikler: [k.dosyasiz] }]);
    expect(fs.existsSync(yol('documents', k.kayitsiz))).toBe(false);
    expect(fs.readFileSync(yol('documents', k.cift), 'utf8')).toBe('dört');
    expect(fs.readFileSync(yol('child-photos', k.farkli), 'utf8')).toBe('on bayt!!!');
    expect(geciciSayisi()).toBe(0);
  });

  it('dosyasız kayıtlar kova başına tek kayitSil çağrısında toplanır; sonuç kayitSil dönüşlerinin toplamıdır', async () => {
    const a = randomUUID();
    const b = randomUUID();
    const c = randomUUID();
    const cagrilar: Array<{ kova: string; kimlikler: string[] }> = [];
    const sonuc = await yetimleriTemizle({
      depo,
      kayitlar: async () => [
        { kova: 'documents', kimlik: a, boyut: null },
        { kova: 'org-logos', kimlik: b, boyut: 1 },
        { kova: 'documents', kimlik: c, boyut: 1 },
      ],
      kayitSil: async (kova, kimlikler) => {
        cagrilar.push({ kova, kimlikler: [...kimlikler].sort() });
        return kova === 'documents' ? 1 : kimlikler.length; // veritabanı birini bulamadı
      },
      gunluk,
    });
    expect(cagrilar.sort((x, y) => x.kova.localeCompare(y.kova))).toEqual([
      { kova: 'documents', kimlikler: [a, c].sort() },
      { kova: 'org-logos', kimlikler: [b] },
    ]);
    expect(sonuc.dosyasizKayit).toBe(2);
  });

  it('bilinmeyen kovadaki kayıt yok sayılır (silinmez, hata çıkmaz)', async () => {
    const cagrilar: string[] = [];
    const sonuc = await yetimleriTemizle({
      depo,
      kayitlar: async () => [{ kova: 'avatars', kimlik: randomUUID(), boyut: 1 }],
      kayitSil: async (kova) => (cagrilar.push(kova), 0),
      gunluk,
    });
    expect(cagrilar).toEqual([]);
    expect(sonuc).toEqual({ dosyasizKayit: 0, kayitsizDosya: 0, gecici: 0, boyutFarki: 0 });
    expect(kayitlar.filter((g) => g.duzey === 'uyari')).toEqual([]);
  });

  it('kalıba uymayan kimlikli kayıt temizliği durdurur: fırlatmaz, hiçbir şey silinmez, uyarı yazılır', async () => {
    const k = await kur();
    let silCagrildi = false;
    await yetimleriTemizle({
      depo,
      kayitlar: async () => [...k.liste, { kova: 'documents', kimlik: '..\\x', boyut: 1 }],
      kayitSil: async () => ((silCagrildi = true), 0),
      gunluk,
    });
    expect(silCagrildi).toBe(false);
    expect(fs.existsSync(yol('documents', k.kayitsiz))).toBe(true);
    expect(geciciSayisi()).toBe(2);
    expect(kayitlar.filter((g) => g.duzey === 'uyari').map((g) => g.olay)).toEqual(['dosya-temizlik-atlandi']);
  });

  it('kayıt listesi okunurken gelen yükleme dosyasız sayılmaz (dosya yeniden denetlenir)', async () => {
    const yeni = randomUUID();
    const cagrilar: string[][] = [];
    await yetimleriTemizle({
      depo,
      kayitlar: async () => {
        await koy('documents', yeni, 'yeni'); // kayıt yazıldı, dosya taşındı: dosya listesinden SONRA
        return [{ kova: 'documents', kimlik: yeni, boyut: 4 }];
      },
      kayitSil: async (_kova, kimlikler) => (cagrilar.push([...kimlikler]), kimlikler.length),
      gunluk,
    });
    expect(cagrilar).toEqual([]);
    expect(fs.readFileSync(yol('documents', yeni), 'utf8')).toBe('yeni');
  });

  it('kayitlar hata fırlatırsa işlev fırlatmaz, HİÇBİR dosya silinmez, günlüğe uyarı yazılır', async () => {
    const k = await kur();
    let silCagrildi = false;
    const sonuc = await yetimleriTemizle({
      depo,
      kayitlar: async () => {
        throw new Error('veritabanı yanıt vermiyor');
      },
      kayitSil: async () => ((silCagrildi = true), 0),
      gunluk,
    });
    expect(sonuc).toEqual({ dosyasizKayit: 0, kayitsizDosya: 0, gecici: 0, boyutFarki: 0 });
    expect(silCagrildi).toBe(false);
    expect(fs.existsSync(yol('documents', k.kayitsiz))).toBe(true);
    expect(fs.existsSync(yol('documents', k.cift))).toBe(true);
    expect(geciciSayisi()).toBe(2);
    expect(kayitlar.filter((g) => g.duzey === 'uyari').map((g) => g.olay)).toEqual(['dosya-temizlik-atlandi']);
    expect(kayitlar.some((g) => g.olay === 'dosya-temizlik')).toBe(false);
  });

  it('kayitSil hata fırlatırsa işlev fırlatmaz, HİÇBİR dosya silinmez, günlüğe uyarı yazılır', async () => {
    const k = await kur();
    const sonuc = await yetimleriTemizle({
      depo,
      kayitlar: async () => k.liste,
      kayitSil: async () => {
        throw new Error('psql düştü');
      },
      gunluk,
    });
    expect(sonuc).toEqual({ dosyasizKayit: 0, kayitsizDosya: 0, gecici: 0, boyutFarki: 0 });
    expect(fs.existsSync(yol('documents', k.kayitsiz))).toBe(true);
    expect(geciciSayisi()).toBe(2);
    expect(kayitlar.filter((g) => g.duzey === 'uyari').map((g) => g.olay)).toEqual(['dosya-temizlik-atlandi']);
  });

  it('depo dosya listesini okuyamazsa işlev fırlatmaz, kayıt da dosya da silinmez', async () => {
    const k = await kur();
    let silCagrildi = false;
    const bozukDepo: DosyaDeposu = {
      ...depo,
      kimlikler: async () => {
        throw new Error('EACCES');
      },
    };
    await yetimleriTemizle({
      depo: bozukDepo,
      kayitlar: async () => k.liste,
      kayitSil: async () => ((silCagrildi = true), 0),
      gunluk,
    });
    expect(silCagrildi).toBe(false);
    expect(fs.existsSync(yol('documents', k.kayitsiz))).toBe(true);
    expect(geciciSayisi()).toBe(2);
  });

  it('günlükte tek dosya-temizlik satırı: yalnız sayılar; kimlik ve yol hiçbir kayıtta geçmez', async () => {
    const k = await kur();
    await yetimleriTemizle({ depo, kayitlar: async () => k.liste, kayitSil: async (_k, ids) => ids.length, gunluk });
    const satirlar = kayitlar.filter((g) => g.olay === 'dosya-temizlik');
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0].duzey).toBe('bilgi');
    const ayrinti = satirlar[0].ayrinti as Record<string, unknown>;
    expect(Object.keys(ayrinti).sort()).toEqual(['boyutFarki', 'dosyasizKayit', 'gecici', 'kayitsizDosya']);
    for (const deger of Object.values(ayrinti)) expect(typeof deger).toBe('number');
    const metin = JSON.stringify(kayitlar);
    for (const kimlik of [k.cift, k.farkli, k.dosyasiz, k.kayitsiz]) expect(metin).not.toContain(kimlik);
    expect(metin).not.toContain(kok.split(path.sep).join('\\\\'));
  });

  it('hata yolunda da günlükte kimlik, yol ve hata metni geçmez', async () => {
    const k = await kur();
    await yetimleriTemizle({
      depo,
      kayitlar: async () => k.liste,
      kayitSil: async () => {
        throw new Error(`silinemedi ${k.dosyasiz} ${kok}`);
      },
      gunluk,
    });
    const metin = JSON.stringify(kayitlar);
    expect(metin).not.toContain(k.dosyasiz);
    expect(metin).not.toContain('silinemedi');
  });
});
