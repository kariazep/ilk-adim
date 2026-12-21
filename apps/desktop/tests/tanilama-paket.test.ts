// Tanılama paketi (Y7-5 kartı A3, G3, P1-2): geçici günlük dizinine dönmüş dosyalarla birlikte zehirli satırlar
// yazılır; üretilen metinde hiçbir zehir değeri, bilgisayar adı, Windows kullanıcı adı ve günlük dizininin yolu
// bulunmaz. Zehir değerler uydurmadır. Değerler test çıktısına düşmesin diye karşılaştırmalar `includes` ile yapılır.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';
import { tanilamaDosyaAdi, tanilamaMetni, type TanilamaOrtami } from '../src/cekirdek/tanilama/paket.ts';

const SIRLAR = {
  postgresParolasi: 'pgOrnekParola_0123456789abcd',
  authenticatorParolasi: 'auOrnekParola_0123456789abcd',
  jwtGizlisi: 'jwtOrnekGizli_0123456789abcdefghijkl',
};
const OKUL = 'Gunes Isigi Ornek Anaokulu';
const KISI = 'Ayse Ornekoglu';
const EPOSTA = 'veli.ornek@ornek-posta.test';
const ON_BIR = '12345678901';
const BELIRTEC = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJvcm5layJ9.c2lnbmF0dXJlb3JuZWs';

const ORTAM: TanilamaOrtami = {
  olusturulma: new Date('2026-12-15T07:00:00.000Z'),
  uygulamaSurumu: '0.7.5',
  paketli: false,
  electron: '39.2.3',
  chrome: '142.0.7444.59',
  node: '22.20.0',
  windows: '10.0.26300',
  mimari: 'x64',
  bellekBayt: 16 * 1024 ** 3,
  diskSifreleme: 'kilitli:kapali',
};

let kok: string;
let gunlukDizini: string;
let dosyalarDizini: string;

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-tanilama-'));
  gunlukDizini = path.join(kok, 'gunluk');
  dosyalarDizini = path.join(kok, 'dosyalar');
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

function zehirler(): Array<[string, string]> {
  return [
    ['okul adı', OKUL],
    ['kişi adı', KISI],
    ['e-posta', EPOSTA],
    ['11 haneli sayı', ON_BIR],
    ['belirteç', BELIRTEC],
    ['postgres parolası', SIRLAR.postgresParolasi],
    ['authenticator parolası', SIRLAR.authenticatorParolasi],
    ['jwt gizlisi', SIRLAR.jwtGizlisi],
    ['bilgisayar adı', os.hostname()],
    ['Windows kullanıcı adı', os.userInfo().username],
    ['günlük dizini', gunlukDizini],
    ['geçici kök', kok],
  ];
}

function zehirYok(metin: string): void {
  for (const [ad, deger] of zehirler()) expect(metin.includes(deger), ad).toBe(false);
}

/** Gerçek günlükle döndürülmüş dosyalar ve araya karışmış zehirli satırlar. */
function zehirliGunlukYaz(): void {
  let an = Date.parse('2026-12-15T05:00:00.000Z');
  const gunluk = gunlukAc({ dizin: gunlukDizini, azamiBayt: 4_000, azamiDosya: 5, simdi: () => new Date((an += 1000)) });
  for (let i = 0; i < 30; i++) {
    gunluk.bilgi('pdf-kaydet', { durum: 'kaydedildi', bayt: 1000 + i });
    gunluk.hata('beklenmeyen-hata', Object.assign(new Error(`${KISI} ${EPOSTA} ${OKUL}`), { stack: `Error: x\n    at f (${gunlukDizini}\\${os.hostname()}\\a.js:1:1)` }));
    gunluk.uyari('ef-cikti', { program: 'lottery-report', satir: `${OKUL} ${ON_BIR} ${SIRLAR.jwtGizlisi}` });
    gunluk.uyari('ag-engellendi', { koken: `http://${os.hostname()}.test` });
    gunluk.bilgi('dosya-ac', { durum: 'acildi', yol: gunlukDizini, kok: os.userInfo().username, kod: SIRLAR.postgresParolasi });
    gunluk.bilgi('gecit-hata', { neden: BELIRTEC, onek: '/rest/v1', durum: Number(ON_BIR) });
  }
  // Günlük dışından düşmüş bozuk ve serbest satırlar.
  fs.appendFileSync(path.join(gunlukDizini, 'ilkadim.log'), `${KISI} ${SIRLAR.authenticatorParolasi}\n{"z":"bozuk\n`);
}

/** Başlık ve günlük bölümü; dönen `satir` sayısı günlük bölümündeki satır sayısıyla aynı olmalı. */
function bolumler(sonuc: { metin: string; satir: number }): { baslik: string[]; satirlar: string[] } {
  const tum = sonuc.metin.split('\n');
  const ayrac = tum.indexOf('--- günlük ---');
  expect(ayrac).toBeGreaterThan(0);
  const satirlar = tum.slice(ayrac + 1).filter((s) => s !== '');
  expect(sonuc.satir).toBe(satirlar.length);
  return { baslik: tum.slice(0, ayrac), satirlar };
}

describe('tanilamaMetni', () => {
  it('TP-1: dönmüş dosyalar ve zehirli satırlar — hiçbir zehir, sır, bilgisayar adı, kullanıcı adı ya da yol yok', () => {
    zehirliGunlukYaz();
    expect(fs.readdirSync(gunlukDizini).length).toBeGreaterThan(1);
    const sonuc = tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM, sirlar: SIRLAR });
    zehirYok(sonuc.metin);
    const { satirlar } = bolumler(sonuc);
    expect(satirlar.length).toBeGreaterThan(0);
    expect(satirlar.some((s) => s.includes('pdf-kaydet durum=kaydedildi'))).toBe(true);
  });

  it('TP-1b: aynı zehirli kök, sırlar VERİLMEDEN (canlı köprünün yolu) — üç sır dahil hiçbir zehir yok', () => {
    zehirliGunlukYaz();
    const sonuc = tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM });
    zehirYok(sonuc.metin);
    expect(bolumler(sonuc).satirlar.length).toBeGreaterThan(0);
  });

  it('TP-2: A3 başlığının sekiz satırı birebir sırada', () => {
    fs.mkdirSync(path.join(dosyalarDizini, 'documents', 'alt'), { recursive: true });
    fs.writeFileSync(path.join(dosyalarDizini, 'documents', 'a.bin'), Buffer.alloc(100));
    fs.writeFileSync(path.join(dosyalarDizini, 'documents', 'alt', 'b.bin'), Buffer.alloc(23));
    zehirliGunlukYaz();
    const okunanDosya = fs.readdirSync(gunlukDizini).length;
    const { baslik, satirlar } = bolumler(tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM, sirlar: SIRLAR }));
    expect(baslik).toHaveLength(8);
    expect(baslik[0]).toBe('İLK ADIM tanılama dosyası');
    expect(baslik[1]).toBe('Oluşturulma: 2026-12-15T07:00:00.000Z');
    expect(baslik[2]).toBe('Uygulama sürümü: 0.7.5 (paketli: hayır)');
    expect(baslik[3]).toBe('Electron 39.2.3 · Chrome 142.0.7444.59 · Node 22.20.0');
    expect(baslik[4]).toBe('Windows 10.0.26300 (x64) · bellek 16.0 GB');
    expect(baslik[5]).toBe('Disk şifrelemesi: kilitli:kapali');
    expect(baslik[6]).toBe('Dosya klasörü: 2 dosya, 123 bayt');
    expect(baslik[7]).toMatch(new RegExp(`^Günlük: ${okunanDosya} dosya, son ${satirlar.length} satır, atılan [1-9]\\d* satır$`));
  });

  it('TP-3: günlük satırları en çok 1 000 ve zaman sırasında; en yeni satır sonda', () => {
    fs.mkdirSync(gunlukDizini, { recursive: true });
    const satir = (saniye: number): string =>
      `${JSON.stringify({ z: new Date(Date.UTC(2026, 11, 15, 0, 0, saniye)).toISOString(), d: 'bilgi', o: 'zamanlayici', a: { sn: saniye } })}\n`;
    // ilkadim.log.2 en eski, ilkadim.log en yeni (gunluk.ts döndürme sırası).
    const parcalar: Array<[string, number, number]> = [
      ['ilkadim.log.2', 0, 500],
      ['ilkadim.log.1', 500, 1000],
      ['ilkadim.log', 1000, 1200],
    ];
    for (const [ad, bas, son] of parcalar) {
      let icerik = '';
      for (let s = bas; s < son; s++) icerik += satir(s);
      fs.writeFileSync(path.join(gunlukDizini, ad), icerik);
    }
    const { baslik, satirlar } = bolumler(tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM }));
    expect(satirlar).toHaveLength(1000);
    const zamanlar = satirlar.map((s) => s.split(' ')[0]);
    expect([...zamanlar].sort()).toEqual(zamanlar);
    expect(satirlar.at(-1)).toContain('sn=1199');
    expect(satirlar[0]).toContain('sn=200');
    expect(baslik[7]).toBe('Günlük: 3 dosya, son 1000 satır, atılan 0 satır');
  });

  it('TP-4: beş dosya × ~1 MB günlükte de paket üretilir ve 1 000 satırı aşmaz', () => {
    fs.mkdirSync(gunlukDizini, { recursive: true });
    const ad = ['ilkadim.log.4', 'ilkadim.log.3', 'ilkadim.log.2', 'ilkadim.log.1', 'ilkadim.log'];
    let sn = 0;
    for (const dosya of ad) {
      const satirlar: string[] = [];
      let bayt = 0;
      while (bayt < 1_000_000) {
        const s = JSON.stringify({ z: new Date(Date.UTC(2026, 11, 1) + sn++ * 1000).toISOString(), d: 'uyari', o: 'ef-cikti', a: { program: 'p', satir: `${KISI} ${'x'.repeat(120)}` } });
        satirlar.push(s);
        bayt += s.length + 1;
      }
      fs.writeFileSync(path.join(gunlukDizini, dosya), `${satirlar.join('\n')}\n`);
    }
    const sonuc = tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM });
    const { baslik, satirlar } = bolumler(sonuc);
    expect(satirlar).toHaveLength(1000);
    expect(sonuc.metin.includes(KISI)).toBe(false);
    expect(baslik[7]).toMatch(/^Günlük: 5 dosya, son 1000 satır, atılan 0 satır$/);
  });

  it('TP-5: günlük dizini yokken, dosya klasörü henüz yokken (0 dosya) ve disk okunamazken paket yine üretilir', () => {
    const { baslik, satirlar } = bolumler(
      tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: { ...ORTAM, diskSifreleme: null } }),
    );
    expect(baslik).toHaveLength(8);
    expect(baslik[5]).toBe('Disk şifrelemesi: okunamadı');
    expect(baslik[6]).toBe('Dosya klasörü: 0 dosya, 0 bayt');
    expect(baslik[7]).toBe('Günlük: 0 dosya, son 0 satır, atılan 0 satır');
    expect(satirlar).toEqual([]);
  });

  it('TP-5b: dosya klasörünün yerinde klasör değil dosya varsa satır "okunamadı" olur, paket yine üretilir', () => {
    fs.writeFileSync(path.join(kok, 'dosyalar'), 'klasor degil');
    const { baslik } = bolumler(tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM }));
    expect(baslik).toHaveLength(8);
    expect(baslik[6]).toBe('Dosya klasörü: okunamadı');
  });

  it('TP-6: günlük dizini boşken paket yine üretilir; başka adlı dosyalar okunmaz', () => {
    fs.mkdirSync(gunlukDizini, { recursive: true });
    fs.writeFileSync(path.join(gunlukDizini, 'baska.txt'), `${JSON.stringify({ z: '2026-12-15T00:00:00.000Z', d: 'bilgi', o: 'baska' })}\n`);
    const { baslik, satirlar } = bolumler(tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: ORTAM }));
    expect(baslik[7]).toBe('Günlük: 0 dosya, son 0 satır, atılan 0 satır');
    expect(satirlar).toEqual([]);
  });

  it('TP-7: paketli kipte başlık "paketli: evet"; metin LF ile biter, BOM yok', () => {
    const { metin } = tanilamaMetni({ gunlukDizini, dosyalarDizini, ortam: { ...ORTAM, paketli: true } });
    expect(metin.split('\n')[2]).toBe('Uygulama sürümü: 0.7.5 (paketli: evet)');
    expect(metin.charCodeAt(0)).not.toBe(0xfeff);
    expect(metin.endsWith('\n')).toBe(true);
  });
});

describe('tanilamaDosyaAdi', () => {
  it('TP-8: yerel tarihle IlkAdim-Tanilama-YYYY-AA-GG.txt', () => {
    expect(tanilamaDosyaAdi(new Date(2026, 0, 5, 23, 59))).toBe('IlkAdim-Tanilama-2026-01-05.txt');
    expect(tanilamaDosyaAdi(new Date(2026, 11, 15, 0, 1))).toBe('IlkAdim-Tanilama-2026-12-15.txt');
  });
});
