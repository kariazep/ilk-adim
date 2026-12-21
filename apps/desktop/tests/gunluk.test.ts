import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';

const ANAHTAR_ADLARI = [
  'parola',
  'sifre',
  'şifre',
  'gizli',
  'jeton',
  'anahtar',
  'secret',
  'token',
  'password',
  'apikey',
  'authorization',
  'cookie',
] as const;

const SABIT_AN = new Date('2026-12-08T10:00:00.000Z');
const acilanlar: string[] = [];

function geciciDizin(): string {
  const dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-gunluk-'));
  acilanlar.push(dizin);
  return dizin;
}

function satirlar(dizin: string, ad = 'ilkadim.log'): string[] {
  return fs.readFileSync(path.join(dizin, ad), 'utf8').split('\n').filter((s) => s !== '');
}

function tekKayit(dizin: string): Record<string, unknown> {
  const hepsi = satirlar(dizin);
  expect(hepsi).toHaveLength(1);
  return JSON.parse(hepsi[0]) as Record<string, unknown>;
}

afterEach(() => {
  for (const dizin of acilanlar.splice(0)) fs.rmSync(dizin, { recursive: true, force: true });
});

describe('gunlukAc — satır biçimi', () => {
  it('her kayıt tek satır JSON + LF: z, d, o, a sırasıyla', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, simdi: () => SABIT_AN });
    g.bilgi('acilis', { surum: '0.0.1' });
    g.uyari('engel', { sema: 'http:' });
    const ham = fs.readFileSync(path.join(dizin, 'ilkadim.log'), 'utf8');
    expect(ham).toBe(
      '{"z":"2026-12-08T10:00:00.000Z","d":"bilgi","o":"acilis","a":{"surum":"0.0.1"}}\n' +
        '{"z":"2026-12-08T10:00:00.000Z","d":"uyari","o":"engel","a":{"sema":"http:"}}\n',
    );
    expect(ham.includes('\r')).toBe(false);
  });

  it('ayrıntı yoksa ya da boşsa "a" yazılmaz', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, simdi: () => SABIT_AN });
    g.bilgi('bir');
    g.bilgi('iki', {});
    expect(satirlar(dizin)).toEqual([
      '{"z":"2026-12-08T10:00:00.000Z","d":"bilgi","o":"bir"}',
      '{"z":"2026-12-08T10:00:00.000Z","d":"bilgi","o":"iki"}',
    ]);
  });

  it('klasör yoksa yaratılır', () => {
    const dizin = path.join(geciciDizin(), 'alt', 'gunluk');
    gunlukAc({ dizin }).bilgi('acilis');
    expect(fs.existsSync(path.join(dizin, 'ilkadim.log'))).toBe(true);
  });

  it('simdi verilmezse z geçerli bir ISO 8601 UTC zamanıdır', () => {
    const dizin = geciciDizin();
    gunlukAc({ dizin }).bilgi('acilis');
    const kayit = tekKayit(dizin);
    expect(kayit.z).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});

describe('gunlukAc — döndürme', () => {
  it('küçük azamiBayt ile en çok 5 dosya kalır, en eski kayıtlar silinir, hiçbir dosya sınırı aşmaz', () => {
    const dizin = geciciDizin();
    const azamiBayt = 300;
    const g = gunlukAc({ dizin, azamiBayt, simdi: () => SABIT_AN });
    for (let i = 0; i < 60; i++) g.bilgi('kayit', { sira: i });

    const dosyalar = fs.readdirSync(dizin).sort();
    expect(dosyalar).toEqual(['ilkadim.log', 'ilkadim.log.1', 'ilkadim.log.2', 'ilkadim.log.3', 'ilkadim.log.4']);
    for (const ad of dosyalar) expect(fs.statSync(path.join(dizin, ad)).size).toBeLessThanOrEqual(azamiBayt);

    const sira = (ad: string): number[] => satirlar(dizin, ad).map((s) => (JSON.parse(s) as { a: { sira: number } }).a.sira);
    const sirali = ['ilkadim.log.4', 'ilkadim.log.3', 'ilkadim.log.2', 'ilkadim.log.1', 'ilkadim.log'].flatMap(sira);
    // Dosyalar eskiden yeniye kesintisiz bir dizi oluşturur ve son kayıtla biter.
    expect(sirali.at(-1)).toBe(59);
    for (let i = 1; i < sirali.length; i++) expect(sirali[i]).toBe(sirali[i - 1] + 1);
    // En eski kayıtlar silindi.
    expect(sirali[0]).toBeGreaterThan(0);
  });

  it('azamiDosya verilince o kadar dosya kalır', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, azamiBayt: 200, azamiDosya: 2, simdi: () => SABIT_AN });
    for (let i = 0; i < 30; i++) g.bilgi('kayit', { sira: i });
    expect(fs.readdirSync(dizin).sort()).toEqual(['ilkadim.log', 'ilkadim.log.1']);
  });

  it('boş dosya, tek satırı sınırdan uzun olsa da döndürülmez', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, azamiBayt: 10, simdi: () => SABIT_AN });
    g.bilgi('uzun-bir-olay-adi');
    expect(fs.readdirSync(dizin)).toEqual(['ilkadim.log']);
  });
});

describe('gunlukAc — gizleme', () => {
  for (const ad of ANAHTAR_ADLARI) {
    it(`"${ad}" adlı anahtar iç içe nesnede ve dizide gizlenir`, () => {
      const dizin = geciciDizin();
      gunlukAc({ dizin, simdi: () => SABIT_AN }).bilgi('deneme', {
        ust: { [ad]: 'acik-deger-1', kalan: 'gorunur' },
        liste: [{ ic: { [ad]: 'acik-deger-2' } }],
        [ad]: { derin: 'acik-deger-3' },
      });
      const ham = fs.readFileSync(path.join(dizin, 'ilkadim.log'), 'utf8');
      expect(ham).not.toContain('acik-deger');
      expect(ham).toContain('gorunur');
      const kayit = tekKayit(dizin) as { a: Record<string, unknown> };
      expect(kayit.a).toEqual({
        ust: { [ad]: '[gizli]', kalan: 'gorunur' },
        liste: [{ ic: { [ad]: '[gizli]' } }],
        [ad]: '[gizli]',
      });
    });
  }

  it('büyük / küçük harf ayırmaz ve adın içinde geçen sözcüğü de yakalar', () => {
    const dizin = geciciDizin();
    gunlukAc({ dizin, simdi: () => SABIT_AN }).bilgi('deneme', {
      ŞİFRE: 'acik-1',
      AUTHORIZATION: 'acik-2',
      ApiKey: 'acik-3',
      erisimJetonu: 'acik-4',
      SetCookie: 'acik-5',
      PAROLA_TEKRAR: 'acik-6',
      dosyaUzantisi: 'pdf',
    });
    const ham = fs.readFileSync(path.join(dizin, 'ilkadim.log'), 'utf8');
    expect(ham).not.toContain('acik-');
    expect((tekKayit(dizin) as { a: Record<string, unknown> }).a.dosyaUzantisi).toBe('pdf');
  });
});

describe('gunlukAc — hata kaydı', () => {
  it('Error ad, mesaj ve yığınla a.hata altına yazılır; ayrıntı korunur', () => {
    const dizin = geciciDizin();
    const hata = new TypeError('bir şey bozuldu');
    gunlukAc({ dizin, simdi: () => SABIT_AN }).hata('cokme', hata, { pencere: 'ana' });
    const kayit = tekKayit(dizin) as { d: string; o: string; a: { pencere: string; hata: Record<string, string> } };
    expect(kayit.d).toBe('hata');
    expect(kayit.o).toBe('cokme');
    expect(kayit.a.pencere).toBe('ana');
    expect(kayit.a.hata.ad).toBe('TypeError');
    expect(kayit.a.hata.mesaj).toBe('bir şey bozuldu');
    expect(kayit.a.hata.yigin).toContain('TypeError: bir şey bozuldu');
  });

  it('hata verilmezse a.hata yazılmaz; Error olmayan değer metne çevrilir', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, simdi: () => SABIT_AN });
    g.hata('bir');
    g.hata('iki', 'duz metin');
    const [bir, iki] = satirlar(dizin).map((s) => JSON.parse(s) as { a?: { hata: Record<string, string> } });
    expect(bir.a).toBeUndefined();
    expect(iki.a?.hata).toEqual({ ad: 'string', mesaj: 'duz metin' });
  });

  it('ayrıntının içindeki Error da serileştirilir', () => {
    const dizin = geciciDizin();
    gunlukAc({ dizin, simdi: () => SABIT_AN }).uyari('deneme', { neden: new RangeError('sinir') });
    const kayit = tekKayit(dizin) as { a: { neden: Record<string, string> } };
    expect(kayit.a.neden.ad).toBe('RangeError');
    expect(kayit.a.neden.mesaj).toBe('sinir');
  });
});

describe('gunlukAc — dayanıklılık', () => {
  it('döngüsel başvuru hata vermez ve işaretlenir; paylaşılan (döngüsüz) nesne iki kez yazılır', () => {
    const dizin = geciciDizin();
    const dongu: Record<string, unknown> = { ad: 'kok' };
    dongu.kendisi = dongu;
    const ortak = { x: 1 };
    expect(() => gunlukAc({ dizin, simdi: () => SABIT_AN }).bilgi('deneme', { dongu, a: ortak, b: ortak })).not.toThrow();
    const kayit = tekKayit(dizin) as { a: Record<string, unknown> };
    expect(kayit.a.dongu).toEqual({ ad: 'kok', kendisi: '[döngü]' });
    expect(kayit.a.a).toEqual({ x: 1 });
    expect(kayit.a.b).toEqual({ x: 1 });
  });

  it('2 000 karakterden uzun dize kesilir', () => {
    const dizin = geciciDizin();
    gunlukAc({ dizin, simdi: () => SABIT_AN }).bilgi('deneme', { uzun: 'x'.repeat(5000), kisa: 'y'.repeat(2000) });
    const kayit = tekKayit(dizin) as { a: { uzun: string; kisa: string } };
    expect(kayit.a.uzun.startsWith('x'.repeat(2000))).toBe(true);
    expect(kayit.a.uzun.length).toBeLessThanOrEqual(2001);
    expect(kayit.a.kisa).toBe('y'.repeat(2000));
  });

  it('yazılamayan klasörde (dizin yolu bir dosya) hata fırlatmaz', () => {
    const dosya = path.join(geciciDizin(), 'dosya.txt');
    fs.writeFileSync(dosya, 'x');
    const g = gunlukAc({ dizin: dosya });
    expect(() => {
      g.bilgi('a', { b: 1 });
      g.uyari('a');
      g.hata('a', new Error('x'));
    }).not.toThrow();
  });

  it('metne çevrilemeyen hata değeri ve okunurken firlatan ayrıntı günlüğü düşürmez', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({ dizin, simdi: () => SABIT_AN });
    const firlatan = Object.defineProperty({}, 'x', {
      enumerable: true,
      get() {
        throw new Error('okunamaz');
      },
    });
    expect(() => g.hata('a', Object.create(null))).not.toThrow();
    expect(() => g.bilgi('b', firlatan)).not.toThrow();
    expect(() => g.hata('c', undefined, firlatan)).not.toThrow();
  });

  it('simdi hata fırlatsa da günlük fırlatmaz', () => {
    const dizin = geciciDizin();
    const g = gunlukAc({
      dizin,
      simdi: () => {
        throw new Error('saat yok');
      },
    });
    expect(() => g.bilgi('a')).not.toThrow();
  });
});
