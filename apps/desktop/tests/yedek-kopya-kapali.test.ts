// Kapatılmış kopya işareti `kopya-kapali.json` (Y8-4 kartı A2, G13; kabul GY-19). Geçici ASCII klasörde, gerçek dosya
// sistemiyle; küme açılmaz. Geri yüklemenin bitişi `hazir.json` işaretli küçük bir klasör ağacıyla denenir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { yarimKalaniTamamla } from '../src/cekirdek/yedek/geri-yukle.ts';
import { kopyaKapaliMi, kopyayiKapaliYaz } from '../src/cekirdek/yedek/kopya-kapali.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';

const kokler: string[] = [];
afterAll(() => {
  for (const kok of kokler) fs.rmSync(kok, { recursive: true, force: true });
});

function yollarAl(): Yollar {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-kopya-kapali-'));
  kokler.push(kok);
  return yollariCoz({ paketli: false, kaynakKoku: path.resolve(import.meta.dirname, '..'), ortam: { ILKADIM_VERI: kok } });
}

const gunluk: Gunluk = { bilgi: () => undefined, uyari: () => undefined, hata: () => undefined };
const TARIH = new Date('2026-12-17T18:30:00.000Z');

function hazirIsareti(yollar: Yollar): string {
  const klasor = path.join(yollar.veriKoku, 'geri-yukleme');
  fs.mkdirSync(klasor, { recursive: true });
  const isaret = path.join(klasor, 'hazir.json');
  fs.writeFileSync(
    isaret,
    JSON.stringify({ s: 2, ogeler: ['dosyalar'], eskiyiSakla: false, yedekTarihi: TARIH.toISOString(), donus: false }),
  );
  return isaret;
}

describe('kapatılmış kopya işareti (GY-19)', () => {
  it('işaret yoksa kopya açıktır', () => {
    expect(kopyaKapaliMi(yollarAl())).toBeNull();
  });

  it('yazılan işaret tarihiyle okunur; geçici dosya kalmaz; yeniden yazma son tarihi bırakır', () => {
    const yollar = yollarAl();
    kopyayiKapaliYaz(yollar, TARIH);
    expect(kopyaKapaliMi(yollar)).toEqual({ tarih: TARIH.toISOString() });
    expect(fs.readdirSync(yollar.veriKoku)).toEqual(['kopya-kapali.json']);
    const sonra = new Date(TARIH.getTime() + 60_000);
    kopyayiKapaliYaz(yollar, sonra);
    expect(kopyaKapaliMi(yollar)).toEqual({ tarih: sonra.toISOString() });
  });

  it('bozuk işaret de kapalı sayılır; tarih null', () => {
    for (const icerik of ['', '{bozuk', 'null', '[]', '{"s":2}', '{"s":1,"tarih":"dün"}', '{"s":1,"tarih":5}']) {
      const yollar = yollarAl();
      fs.writeFileSync(yollar.kopyaKapaliIsareti, icerik);
      expect(kopyaKapaliMi(yollar), icerik).toEqual({ tarih: null });
    }
    // Okunamayan işaret (yerinde klasör var) da kapalıdır.
    const yollar = yollarAl();
    fs.mkdirSync(yollar.kopyaKapaliIsareti);
    expect(kopyaKapaliMi(yollar)).toEqual({ tarih: null });
  });

  it('yanında hazir.json varken kapalı sayılmaz (bozuk olsa da); yalnız geri-yukleme klasörü varken kapalıdır', () => {
    const yollar = yollarAl();
    kopyayiKapaliYaz(yollar, TARIH);
    const isaret = hazirIsareti(yollar);
    expect(kopyaKapaliMi(yollar)).toBeNull();
    fs.writeFileSync(isaret, '{bozuk');
    expect(kopyaKapaliMi(yollar)).toBeNull();
    fs.rmSync(isaret);
    expect(kopyaKapaliMi(yollar)).toEqual({ tarih: TARIH.toISOString() });
  });

  it('geri yükleme bitince işaret silinir; yarım kurulum artığı işareti silmez', async () => {
    const yollar = yollarAl();
    kopyayiKapaliYaz(yollar, TARIH);
    const yeni = path.join(yollar.veriKoku, 'geri-yukleme', 'yeni', 'dosyalar');
    fs.mkdirSync(yeni, { recursive: true });
    await yarimKalaniTamamla({ yollar, gunluk });
    expect(kopyaKapaliMi(yollar)).toEqual({ tarih: TARIH.toISOString() });

    fs.mkdirSync(yeni, { recursive: true });
    fs.writeFileSync(path.join(yeni, 'deneme'), 'yeni');
    hazirIsareti(yollar);
    await yarimKalaniTamamla({ yollar, gunluk });
    expect(fs.readFileSync(path.join(yollar.dosyalarDizini, 'deneme'), 'utf8')).toBe('yeni');
    expect(fs.existsSync(yollar.kopyaKapaliIsareti)).toBe(false);
  });

  it('yazılamazsa hata fırlatır; geçici dosya kalmaz', () => {
    const yollar = yollarAl();
    fs.mkdirSync(yollar.kopyaKapaliIsareti);
    expect(() => kopyayiKapaliYaz(yollar, TARIH)).toThrow();
    expect(fs.readdirSync(yollar.veriKoku)).toEqual(['kopya-kapali.json']);
  });
});
