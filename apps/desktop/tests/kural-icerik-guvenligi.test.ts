import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { icerikGuvenligiBasligi } from '../src/ana/kurallar/icerik-guvenligi.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const WEB = path.resolve(MASAUSTU, '..', 'web');

const BOS_LISTE =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data: blob:; " +
  "media-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; " +
  "frame-src 'none'";

function yonergeler(baslik: string): Map<string, string> {
  return new Map(
    baslik.split('; ').map((yonerge) => {
      const [ad, ...degerler] = yonerge.split(' ');
      return [ad, degerler.join(' ')];
    }),
  );
}

describe('icerikGuvenligiBasligi', () => {
  it('boş listede A4 metni birebir', () => {
    expect(icerikGuvenligiBasligi({ apiKokenleri: [] })).toBe(BOS_LISTE);
  });

  it('bir köken img-src, media-src ve connect-src sonuna eklenir; başka yönerge değişmez', () => {
    const koken = 'http://127.0.0.1:54491';
    const bos = yonergeler(BOS_LISTE);
    const dolu = yonergeler(icerikGuvenligiBasligi({ apiKokenleri: [koken] }));
    expect([...dolu.keys()]).toEqual([...bos.keys()]);
    for (const [ad, deger] of bos) {
      const beklenen = ['img-src', 'media-src', 'connect-src'].includes(ad) ? `${deger} ${koken}` : deger;
      expect(dolu.get(ad), ad).toBe(beklenen);
    }
  });

  it('iki köken sırasıyla eklenir; https ve köşeli ayraçlı IPv6 kabul edilir', () => {
    const baslik = icerikGuvenligiBasligi({ apiKokenleri: ['https://ornek.test', 'http://[::1]:54491'] });
    expect(yonergeler(baslik).get('connect-src')).toBe("'self' https://ornek.test http://[::1]:54491");
  });

  // Y7-1 kartı P3-6 (Y6-3 K2 devri): ağ geçidinin dosyaları <img> ve <video> ile çizilir, betik ve çerçeve olamaz.
  it('G-1: API kökeni img-src ve media-src içinde; script-src ve frame-src içinde yok', () => {
    const koken = 'http://127.0.0.1:54491';
    const dolu = yonergeler(icerikGuvenligiBasligi({ apiKokenleri: [koken] }));
    expect(dolu.get('img-src')?.split(' ')).toContain(koken);
    expect(dolu.get('media-src')?.split(' ')).toContain(koken);
    expect(dolu.get('script-src')).not.toContain(koken);
    expect(dolu.get('frame-src')).not.toContain(koken);
    expect(dolu.get('frame-src')).toBe("'none'");
  });

  it('çıktıda unsafe-eval ve upgrade-insecure-requests yok', () => {
    for (const apiKokenleri of [[], ['http://127.0.0.1:54491']]) {
      const baslik = icerikGuvenligiBasligi({ apiKokenleri });
      expect(baslik).not.toContain('unsafe-eval');
      expect(baslik).not.toContain('upgrade-insecure-requests');
    }
  });

  const GECERSIZLER = [
    'http://127.0.0.1:54491/rest',
    'http://127.0.0.1:54491/',
    'http://127.0.0.1:54491?a=1',
    'http://127.0.0.1:54491#a',
    'http://127.0.0.1:54491; script-src *',
    "http://127.0.0.1:54491'",
    'http://127.0.0.1:54491"',
    'http://127.0.0 .1:54491',
    ' http://127.0.0.1:54491',
    'http://kullanici:parola@127.0.0.1:54491',
    'ws://127.0.0.1:54491',
    'file:///C:/x',
    '127.0.0.1:54491',
    '*',
    "'unsafe-eval'",
    'http://127.0.0.1:99999',
    'http://ÖRNEK.test',
    'HTTP://127.0.0.1:54491',
    '',
  ];
  for (const koken of GECERSIZLER) {
    it(`geçersiz köken ${JSON.stringify(koken)} hata fırlatır`, () => {
      expect(() => icerikGuvenligiBasligi({ apiKokenleri: [koken] })).toThrow();
    });
  }
});

// Y7-8 kartı G4: içerik güvenlik kuralının tek kaynağı app:// şemasının yanıt başlığıdır.
describe('içerik güvenlik kuralının tek kaynağı', () => {
  it('apps/desktop/src içinde content-security-policy başlığını (yorum dışı) yalnız ana/uygulama-semasi.ts yazar', () => {
    const kaynak = path.join(MASAUSTU, 'src');
    const yazanlar = fs
      .readdirSync(kaynak, { recursive: true, encoding: 'utf8' })
      .filter((goreli) => /\.(ts|cts|mts)$/.test(goreli))
      .filter((goreli) =>
        fs
          .readFileSync(path.join(kaynak, goreli), 'utf8')
          .split('\n')
          .filter((satir) => !/^\s*(\/\/|\/\*|\*)/.test(satir))
          .some((satir) => /content-security-policy/i.test(satir)),
      )
      .map((goreli) => goreli.split(path.sep).join('/'));
    expect(yazanlar).toEqual(['ana/uygulama-semasi.ts']);
  });

  it('apps/web/index.html ve apps/web/acilis.html içinde http-equiv yok', () => {
    for (const ad of ['index.html', 'acilis.html']) {
      expect(fs.readFileSync(path.join(WEB, ad), 'utf8'), ad).not.toMatch(/http-equiv/i);
    }
  });
});
