// Tanılama ayıklaması (Y7-5 kartı A2, G1, P1-1): günlük satırından yalnız izin listesindeki kısa ve desenli değerler
// geçer; serbest metin, hata iletisi ve klasör yolu atılır. Aşağıdaki "zehir" değerlerin hepsi uydurmadır.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DIZE_IZINLI_ANAHTARLAR, satiriAyikla, sonSuzgec, UZUN_PROGRAM_ADLARI } from '../src/cekirdek/tanilama/ayikla.ts';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';

const PROGRAM_KOKU = path.resolve(import.meta.dirname, '..', '..', '..', 'supabase', 'functions');

const Z = '2026-12-15T06:30:00.000Z';
const ZEHIR = {
  kisi: 'Ayse Ornekoglu',
  okul: 'Gunes Isigi Ornek Anaokulu',
  eposta: 'veli.ornek@ornek-posta.test',
  onBirHane: '12345678901',
  belirtec: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJvcm5layJ9.c2lnbmF0dXJlb3JuZWs',
  kimlik: '3f2b9c1e-7a4d-4e8b-9c0f-1a2b3c4d5e6f',
  parola: 'Xk9pQ2mZ7rT4vW8yB3nL6hJ1',
  klasor: 'C:\\Users\\OrnekKullanici\\AppData\\Local',
};

function satir(o: string, a?: Record<string, unknown>, d = 'bilgi', z = Z): string {
  return JSON.stringify(a === undefined ? { z, d, o } : { z, d, o, a });
}

function hepsiYok(metin: string | null): void {
  expect(metin).not.toBeNull();
  for (const [ad, deger] of Object.entries(ZEHIR)) expect(metin, ad).not.toContain(deger);
}

describe('satiriAyikla', () => {
  it('TA-1: izinli kısa değerler (durum, süre, bayt) korunur; biçim "<z> <d> <o> anahtar=değer"', () => {
    const sonuc = satiriAyikla(satir('pdf-kaydet', { durum: 'kaydedildi', bayt: 2048, sureMs: 35, paketli: true, neden: null }));
    expect(sonuc).toBe(`${Z} bilgi pdf-kaydet durum=kaydedildi bayt=2048 sureMs=35 paketli=true neden=null`);
    expect(satiriAyikla(satir('acilis'))).toBe(`${Z} bilgi acilis`);
  });

  it('TA-2: serbest metin taşıyan anahtar (satir, koken, mesaj, yol) [çıkarıldı] olur', () => {
    const sonuc = satiriAyikla(
      satir(
        'ef-cikti',
        { program: 'lottery-report', satir: `${ZEHIR.kisi} kaydı okunamadı`, koken: 'http://ornek.test', mesaj: ZEHIR.okul, yol: ZEHIR.klasor },
        'uyari',
      ),
    );
    expect(sonuc).toBe(
      `${Z} uyari ef-cikti program=lottery-report satir=[çıkarıldı] koken=[çıkarıldı] mesaj=[çıkarıldı] yol=[çıkarıldı]`,
    );
    hepsiYok(sonuc);
  });

  it('TA-3: izinli anahtarda bile boşluklu, uzun ya da desen dışı dize [çıkarıldı] olur', () => {
    const sonuc = satiriAyikla(
      satir('kilitlendi', { neden: ZEHIR.okul, durum: 'a'.repeat(65), tur: 'ş', kod: 'EACCES' }),
    );
    expect(sonuc).toBe(`${Z} bilgi kilitlendi neden=[çıkarıldı] durum=[çıkarıldı] tur=[çıkarıldı] kod=EACCES`);
  });

  it('TA-4: hata nesnesinde mesaj yok, ad ve kod var; yığında klasör yolu yok, yalnız dosya adı ve satır (en çok 5)', () => {
    const yigin = [
      `Error: ${ZEHIR.kisi} ${ZEHIR.eposta}`,
      `    at kaydet (${ZEHIR.klasor}\\Programs\\IlkAdim\\resources\\app.asar\\dist\\ana\\giris.js:12:5)`,
      '    at async Promise.all (index 0)',
      // Adres önekleri `/`.repeat ile kurulur: satır atıf aracı kaynakta çift bölüden sonrasını yorum sayar.
      `    at file:${'/'.repeat(3)}${ZEHIR.klasor.replaceAll('\\', '/')}/dist/cekirdek/arka-uc.js:40:11`,
      `    at app:${'/'.repeat(2)}ilkadim/assets/index-Bx12abcd.js:1:2345`,
      `    at ${ZEHIR.klasor}\\pencere.ts:7:1`,
      '    at bir (C:\\x\\bir.mjs:1:1)',
      '    at iki (C:\\x\\iki.cjs:2:1)',
    ].join('\n');
    const sonuc = satiriAyikla(
      satir('beklenmeyen-hata', { hata: { ad: 'TypeError', kod: 'ERR_X', mesaj: ZEHIR.okul, yigin } }, 'hata'),
    );
    expect(sonuc).toBe(
      `${Z} hata beklenmeyen-hata hata.ad=TypeError hata.kod=ERR_X hata.yigin=giris.js:12,arka-uc.js:40,index-Bx12abcd.js:1,pencere.ts:7,bir.mjs:1`,
    );
    expect(sonuc).not.toContain('mesaj');
    expect(sonuc).not.toContain('OrnekKullanici');
    hepsiYok(sonuc);
  });

  it('TA-5: hata nesnesinde desen dışı ad ve kod [çıkarıldı]; yığın yoksa yalnız ad', () => {
    expect(satiriAyikla(satir('kilitle', { hata: { ad: 'Bad Name 1', kod: 'kucuk', mesaj: 'x' } }, 'hata'))).toBe(
      `${Z} hata kilitle hata.ad=[çıkarıldı] hata.kod=[çıkarıldı]`,
    );
    expect(satiriAyikla(satir('kilitle', { hata: { ad: 'string', mesaj: ZEHIR.kisi } }, 'hata'))).toBe(
      `${Z} hata kilitle hata.ad=string`,
    );
  });

  it('TA-6: e-posta, 11 haneli sayı (sayı ve dize), eyJ belirteci, 36 karakterlik kimlik, 24 karakterlik parola benzeri dize atılır', () => {
    const sonuc = satiriAyikla(
      satir('gecit-hata', {
        kod: ZEHIR.eposta,
        durum: ZEHIR.onBirHane,
        neden: ZEHIR.belirtec,
        tur: ZEHIR.kimlik,
        kova: ZEHIR.parola,
        sayi: 12345678901,
        eksi: -10000000000,
        sinir: 9999999999,
      }),
    );
    expect(sonuc).toBe(
      `${Z} bilgi gecit-hata kod=[çıkarıldı] durum=[çıkarıldı] neden=[çıkarıldı] tur=[çıkarıldı] kova=[çıkarıldı] sayi=[sayı] eksi=[sayı] sinir=9999999999`,
    );
    hepsiYok(sonuc);
  });

  it('TA-7: izin listesinde olmayan anahtarın dizesi, iç içe nesne ve dizi [çıkarıldı]; desen dışı anahtar adı atılır', () => {
    const sonuc = satiriAyikla(
      satir('oturum-sonu', { olay: 'sorgu', nedenler: ['close'], ayrinti: { a: 1 }, ad_soyad: 'x', okulAdi: ZEHIR.okul, 'kötü anahtar': 1 }),
    );
    expect(sonuc).toBe(`${Z} bilgi oturum-sonu olay=sorgu nedenler=[çıkarıldı] ayrinti=[çıkarıldı] okulAdi=[çıkarıldı]`);
    hepsiYok(sonuc);
  });

  it('TA-8: bozuk JSON, desen dışı olay adı, bilinmeyen düzey ve geçersiz zaman → null', () => {
    expect(satiriAyikla('{"z":')).toBeNull();
    expect(satiriAyikla('')).toBeNull();
    expect(satiriAyikla('[1,2]')).toBeNull();
    expect(satiriAyikla(`${ZEHIR.kisi} burada`)).toBeNull();
    expect(satiriAyikla(satir(ZEHIR.okul))).toBeNull();
    expect(satiriAyikla(satir('Buyuk-Harf'))).toBeNull();
    expect(satiriAyikla(satir('a'.repeat(41)))).toBeNull();
    expect(satiriAyikla(satir('acilis', undefined, 'bilgi', 'dun'))).toBeNull();
    expect(satiriAyikla(satir('acilis', undefined, 'bilgi', '2026-13-45T99:00:00.000Z'))).toBeNull();
    expect(satiriAyikla(satir('acilis', undefined, 'ayrinti'))).toBeNull();
  });

  it('TA-9: izin kümesi kişi, yol ve serbest metin anahtarı taşımaz', () => {
    for (const yasak of ['mesaj', 'satir', 'yigin', 'yol', 'dosya', 'kok', 'dizin', 'koken', 'ad_soyad', 'okul', 'isim', 'eposta']) {
      expect(DIZE_IZINLI_ANAHTARLAR.has(yasak), yasak).toBe(false);
    }
    expect(DIZE_IZINLI_ANAHTARLAR.has('durum')).toBe(true);
  });

  it('TA-12: üç gece işinin adı yalnız "is" anahtarında geçer; aynı değer "tur" anahtarında [çıkarıldı]', () => {
    expect(SESSIZ_ISLER).toHaveLength(3);
    for (const { ad } of SESSIZ_ISLER) {
      expect(satiriAyikla(satir('zamanlayici', { is: ad, sonuc: 'tamam' }))).toBe(
        `${Z} bilgi zamanlayici is=${ad} sonuc=[çıkarıldı]`,
      );
      expect(satiriAyikla(satir('zamanlayici-hata', { tur: ad }, 'hata'))).toBe(
        `${Z} hata zamanlayici-hata tur=[çıkarıldı]`,
      );
    }
  });

  it('TA-13: uzun program listesi, supabase/functions altındaki adı 20+ karakterlik klasörlerle birebir; hepsi "program" anahtarında geçer', () => {
    const klasorler = fs
      .readdirSync(PROGRAM_KOKU, { withFileTypes: true })
      .filter((girdi) => girdi.isDirectory() && !girdi.name.startsWith('_') && girdi.name.length >= 20)
      .map((girdi) => girdi.name)
      .sort();
    expect(klasorler).toHaveLength(7);
    expect([...UZUN_PROGRAM_ADLARI].sort()).toEqual(klasorler);
    for (const ad of klasorler) {
      expect(satiriAyikla(satir('ef-hata', { program: ad, hata: 'yanit-degil' }, 'hata'))).toBe(
        `${Z} hata ef-hata program=${ad} hata=yanit-degil`,
      );
      expect(satiriAyikla(satir('ef-hata', { kova: ad }, 'hata'))).toBe(`${Z} hata ef-hata kova=[çıkarıldı]`);
    }
  });

  it('TA-14: "ad" anahtarında yalnız …Hatasi / …Error biçimli hata türü geçer; "ad" izinli anahtar kümesinde yok', () => {
    for (const tur of ['SurecHatasi', 'VeriKokuKullanimdaHatasi', 'TypeError']) {
      expect(satiriAyikla(satir('arka-uc-hatasi', { ad: tur }, 'hata'))).toBe(`${Z} hata arka-uc-hatasi ad=${tur}`);
    }
    for (const zehir of ['Zehir Ornek', 'ZehirOrnekVeli', 'Qm7xT2pLk9VwZr4NbY8cHs3J', ZEHIR.kisi, ZEHIR.parola]) {
      expect(satiriAyikla(satir('arka-uc-hatasi', { ad: zehir }, 'hata'))).toBe(`${Z} hata arka-uc-hatasi ad=[çıkarıldı]`);
    }
    expect('Qm7xT2pLk9VwZr4NbY8cHs3J').toHaveLength(24);
    expect(DIZE_IZINLI_ANAHTARLAR.has('ad')).toBe(false);
  });

  it('TA-15: "is" ve "program" anahtarında listede olmayan 20+ karakterlik değer [çıkarıldı]', () => {
    for (const deger of ['olmayan-gece-isi-ornek-ad', 'manage-ornek-uzun-program', 'a'.repeat(20), ZEHIR.parola]) {
      expect(satiriAyikla(satir('zamanlayici', { is: deger, program: deger }))).toBe(
        `${Z} bilgi zamanlayici is=[çıkarıldı] program=[çıkarıldı]`,
      );
    }
    expect(satiriAyikla(satir('zamanlayici', { is: 'kisa-is', program: 'lottery-report' }))).toBe(
      `${Z} bilgi zamanlayici is=kisa-is program=lottery-report`,
    );
  });
});

describe('sonSuzgec', () => {
  const SIRLAR = {
    postgresParolasi: 'pgOrnekParola_0123456789abcd',
    authenticatorParolasi: 'auOrnekParola_0123456789abcd',
    jwtGizlisi: 'jwtOrnekGizli_0123456789abcdefghijkl',
  };

  it('TA-10: veritabanı sırları, e-posta, eyJ belirteci ve 11+ rakam dizisi bütün metinde temizlenir', () => {
    const metin = [
      `bir ${SIRLAR.postgresParolasi} iki ${SIRLAR.jwtGizlisi}`,
      `uc ${SIRLAR.authenticatorParolasi} ${ZEHIR.eposta}`,
      `dort ${ZEHIR.belirtec} bes ${ZEHIR.onBirHane}0 alti 2026-12-15`,
    ].join('\n');
    const sonuc = sonSuzgec(metin, SIRLAR);
    for (const deger of [...Object.values(SIRLAR), ZEHIR.eposta, ZEHIR.belirtec, ZEHIR.onBirHane]) {
      expect(sonuc).not.toContain(deger);
    }
    expect(sonuc).toContain('2026-12-15');
    expect(sonuc.split('\n')).toHaveLength(3);
  });

  it('TA-11: sırlar verilmezse de öbür desenler temizlenir; zararsız metin değişmez', () => {
    expect(sonSuzgec(`a ${ZEHIR.eposta} b`)).toBe('a [çıkarıldı] b');
    expect(sonSuzgec('Electron 39.2.3 · bellek 15.9 GB')).toBe('Electron 39.2.3 · bellek 15.9 GB');
    expect(sonSuzgec(`x ${ZEHIR.onBirHane} y`)).toBe('x [çıkarıldı] y');
    expect(sonSuzgec(`t ${ZEHIR.belirtec} u`)).toBe('t [çıkarıldı] u');
  });
});
