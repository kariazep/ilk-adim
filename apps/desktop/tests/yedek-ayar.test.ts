// Yedeğin ayar dosyası `yedek.json` (Y8-3 kartı A2, G11; P1 iş 2). Geçici ASCII klasörde, gerçek dosya sistemiyle.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { ayarGecerliMi, ayarOku, ayarYaz, bosAyar, geriYuklemeSonrasi, kurulumuEkle, type YedekAyari } from '../src/cekirdek/yedek/ayar.ts';

const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-yedek-ayar-'));
afterAll(() => fs.rmSync(kok, { recursive: true, force: true }));

function gunlukKaydi(): { gunluk: Gunluk; satirlar: Array<{ d: string; o: string; a?: Record<string, unknown> }> } {
  const satirlar: Array<{ d: string; o: string; a?: Record<string, unknown> }> = [];
  return {
    satirlar,
    gunluk: {
      bilgi: (o, a) => void satirlar.push({ d: 'bilgi', o, a }),
      uyari: (o, a) => void satirlar.push({ d: 'uyari', o, a }),
      hata: (o, _h, a) => void satirlar.push({ d: 'hata', o, a }),
    },
  };
}

function yeniDosya(): string {
  return path.join(kok, `${crypto.randomUUID()}.json`);
}

const KIMLIK = '0b7c5c1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f';
const DOLU: YedekAyari = {
  s: 1,
  hedef: path.join(kok, 'Google Drive', 'Okul Yedekleri'),
  secim: '2026-12-01T08:00:00.000Z',
  erteleme: null,
  kurulumlar: [KIMLIK],
  sonYedek: {
    ad: 'ILKADIM-2026-12-17-180000-kapanis.ilkyedek',
    tarih: '2026-12-17T15:00:00.000Z',
    bayt: 123_456,
    iz: { islem: '1069', anahtar: 'a'.repeat(64) },
  },
  sonKopya: { ad: 'ILKADIM-2026-12-17-180000-kapanis.ilkyedek', tarih: '2026-12-17T15:00:05.000Z' },
  kopyaDenemesi: { tarih: '2026-12-17T15:00:05.000Z', tamam: true },
  sonHata: null,
  goc: { ad: 'ILKADIM-2026-12-16-090000-goc.ilkyedek', surum: '20261214100000', bayt: 99 },
};

describe('yedek.json', () => {
  it('YG-2 — dosya yoksa boş ayar; günlüğe satır düşmez', () => {
    const { gunluk, satirlar } = gunlukKaydi();
    expect(ayarOku(yeniDosya(), gunluk)).toEqual(bosAyar());
    expect(bosAyar()).toEqual({
      s: 1,
      hedef: null,
      secim: null,
      erteleme: null,
      kurulumlar: [],
      sonYedek: null,
      sonKopya: null,
      kopyaDenemesi: null,
      sonHata: null,
      goc: null,
    });
    expect(satirlar).toEqual([]);
  });

  it('YG-2 — yazılan ayar birebir okunur (Türkçe harfli ve boşluklu klasör yolu dahil); geçici dosya kalmaz', () => {
    const dosya = yeniDosya();
    const { gunluk, satirlar } = gunlukKaydi();
    expect(ayarYaz(dosya, DOLU)).toBe(true);
    expect(ayarOku(dosya, gunluk)).toEqual(DOLU);
    const ikinci: YedekAyari = { ...DOLU, hedef: path.join(kok, 'Öğretmen Odası'), sonHata: 'yer-yok' };
    expect(ayarYaz(dosya, ikinci)).toBe(true);
    expect(ayarOku(dosya, gunluk)).toEqual(ikinci);
    expect(fs.readdirSync(kok).filter((ad) => ad.startsWith(path.basename(dosya)))).toEqual([path.basename(dosya)]);
    expect(satirlar).toEqual([]);
  });

  it('YG-2 — boş iz (bitmemiş işlem) yazılıp okunur', () => {
    const dosya = yeniDosya();
    const ayar: YedekAyari = { ...DOLU, sonYedek: { ...DOLU.sonYedek!, iz: { islem: null, anahtar: 'b'.repeat(64) } } };
    expect(ayarYaz(dosya, ayar)).toBe(true);
    expect(ayarOku(dosya, gunlukKaydi().gunluk)).toEqual(ayar);
  });

  it('YG-2 — bozuk, eksik ya da yabancı alanlı dosya boş ayar sayılır; günlükte yalnız yedek-ayari-bozuk, yol yok', () => {
    const bozuklar: unknown[] = [
      '{bozuk',
      '[]',
      JSON.stringify({ ...DOLU, s: 2 }),
      JSON.stringify({ ...DOLU, fazla: 1 }),
      JSON.stringify({ ...DOLU, hedef: 'goreli\\yol' }),
      JSON.stringify({ ...DOLU, kurulumlar: ['kimlik-degil'] }),
      JSON.stringify({ ...DOLU, sonHata: 'parola-yok' }),
      JSON.stringify({ ...DOLU, secim: 'dün' }),
      JSON.stringify({ ...DOLU, sonYedek: { ...DOLU.sonYedek, ad: '..\\..\\baska.ilkyedek' } }),
      JSON.stringify({ ...DOLU, sonYedek: { ...DOLU.sonYedek, bayt: -1 } }),
      JSON.stringify({ ...DOLU, sonYedek: { ...DOLU.sonYedek, iz: { islem: '12a', anahtar: 'a'.repeat(64) } } }),
      JSON.stringify({ ...DOLU, goc: { ...DOLU.goc, surum: '2026' } }),
      JSON.stringify({ ...DOLU, kopyaDenemesi: { tarih: DOLU.secim, tamam: 'evet' } }),
    ];
    for (const icerik of bozuklar) {
      const dosya = yeniDosya();
      fs.writeFileSync(dosya, String(icerik));
      const { gunluk, satirlar } = gunlukKaydi();
      expect(ayarOku(dosya, gunluk), String(icerik)).toEqual(bosAyar());
      expect(satirlar).toEqual([{ d: 'uyari', o: 'yedek-ayari-bozuk', a: undefined }]);
    }
    const klasor = yeniDosya();
    fs.mkdirSync(klasor);
    const { gunluk, satirlar } = gunlukKaydi();
    expect(ayarOku(klasor, gunluk)).toEqual(bosAyar());
    expect(satirlar.map((s) => s.o)).toEqual(['yedek-ayari-bozuk']);
  });

  it('YG-2 — yazılamayan yerde false; var olan dosya bozulmaz', () => {
    expect(ayarYaz(path.join(kok, 'olmayan-klasor', 'yedek.json'), DOLU)).toBe(false);
    const dosya = yeniDosya();
    expect(ayarYaz(dosya, DOLU)).toBe(true);
    const once = fs.readFileSync(dosya);
    expect(ayarYaz(dosya, { ...DOLU, hedef: 'goreli' })).toBe(false);
    expect(fs.readFileSync(dosya).equals(once)).toBe(true);
  });

  it('YG-2 — kurulumuEkle: yeni kimlik eklenir, var olan yinelenmez, geçersiz kimlik eklenmez', () => {
    const yeni = '1b7c5c1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f';
    expect(kurulumuEkle(DOLU, yeni).kurulumlar).toEqual([KIMLIK, yeni]);
    expect(kurulumuEkle(DOLU, KIMLIK)).toBe(DOLU);
    expect(kurulumuEkle(DOLU, null)).toBe(DOLU);
    expect(kurulumuEkle(DOLU, 'kimlik-degil')).toBe(DOLU);
  });

  // Y8-4 kartı G11: geri yüklemeden sonra ilk tur yedek alsın, yedeğin kurulumu tanınsın; seçimler değişmesin.
  it('GY-15 — geriYuklemeSonrasi: yedeğin kurulumu eklenir, son yedeğin izi boşalır, goc düşer; öbür alanlar aynı', () => {
    const yeni = '1b7c5c1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f';
    const once = structuredClone(DOLU);
    const sonra = geriYuklemeSonrasi(DOLU, yeni);
    expect(DOLU).toEqual(once);
    expect(ayarGecerliMi(sonra)).toBe(true);
    expect(sonra).toEqual({
      ...DOLU,
      kurulumlar: [KIMLIK, yeni],
      sonYedek: { ...DOLU.sonYedek, iz: { ...DOLU.sonYedek?.iz, islem: null } },
      goc: null,
    });
    expect(geriYuklemeSonrasi(DOLU, KIMLIK).kurulumlar).toEqual([KIMLIK]);
  });

  it('GY-15 — geriYuklemeSonrasi boş ayarda klasör ve erteleme üretmez', () => {
    expect(geriYuklemeSonrasi(bosAyar(), KIMLIK)).toEqual({ ...bosAyar(), kurulumlar: [KIMLIK] });
  });
});
