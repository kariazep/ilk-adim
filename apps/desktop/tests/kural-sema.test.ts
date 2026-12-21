import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { UYGULAMA_KOKENI, baslangicDenetimi, semaYolunuCoz } from '../src/ana/kurallar/sema.ts';

const WEB = 'C:\\kaynak\\apps\\web\\dist';
const VAR_OLANLAR = new Set(
  ['index.html', 'package.json', 'favicon.ico', 'assets\\x.js', 'assets\\stil.css']
    .map((ad) => path.join(WEB, ad).toLowerCase()),
);
// Windows dosya sistemi büyük / küçük harf ayırmaz; sahte de öyle davranır.
const dosyaVarMi = (yol: string): boolean => VAR_OLANLAR.has(yol.toLowerCase());

function coz(url: string) {
  return semaYolunuCoz({ webDizini: WEB, url: url.startsWith('/') ? `${UYGULAMA_KOKENI}${url}` : url, dosyaVarMi });
}

describe('semaYolunuCoz — kaçış ve reddedilen girdiler', () => {
  const KACISLAR = [
    'app://ilkadim/../package.json',
    '/..%2f..%2fpackage.json',
    '/%2e%2e/%2e%2e/x',
    '/%2E%2E/package.json',
    '/assets/../../package.json',
    '/..%5c..%5cx',
    '/assets%5cx.js',
    '/C:/Windows/win.ini',
    '/C%3a/Windows/win.ini',
    '/index.html::$DATA',
    '/a%00b',
    '/%E0%A4%A',
    '/%',
    'app://baska/index.html',
    'app://ilkadim:8080/index.html',
    'app://kullanici@ilkadim/index.html',
    'https://ilkadim/index.html',
    'http://ilkadim/index.html',
    'file:///C:/Windows/win.ini',
    'bozuk adres',
    '',
    '/favicon.ico.',
    '/favicon.ico%20',
    '/favicon.ico...%20.',
    '/index.html.',
    '/INDEX~1.HTM',
    '/assets/STIL~1.CSS',
    '/CON',
    '/nul.txt',
    '/assets/aux.js',
    '/assets/yok.js',
    '/olmayan.png',
  ];
  for (const girdi of KACISLAR) {
    it(`${JSON.stringify(girdi)} → yok`, () => {
      expect(coz(girdi)).toEqual({ tur: 'yok' });
    });
  }

  it('hiçbir sonuç webDizini dışında bir dosya göstermez (her şeyi "var" sayan sahteyle)', () => {
    for (const girdi of KACISLAR) {
      const sonuc = semaYolunuCoz({
        webDizini: WEB,
        url: girdi.startsWith('/') ? `${UYGULAMA_KOKENI}${girdi}` : girdi,
        dosyaVarMi: () => true,
      });
      if (sonuc.tur === 'dosya') {
        const goreli = path.relative(WEB, sonuc.yol);
        expect(goreli.startsWith('..') || path.isAbsolute(goreli), `${girdi} → ${sonuc.yol}`).toBe(false);
      }
    }
  });
});

describe('semaYolunuCoz — sunulan dosyalar', () => {
  it('/ → index.html', () => {
    expect(coz('/')).toEqual({
      tur: 'dosya',
      yol: path.join(WEB, 'index.html'),
      icerikTuru: 'text/html; charset=utf-8',
      html: true,
    });
  });

  it('kök adresi bölü olmadan da index.html verir', () => {
    expect(coz('app://ilkadim')).toEqual(coz('/'));
  });

  it('var olan /assets/x.js → text/javascript; charset=utf-8', () => {
    expect(coz('/assets/x.js')).toEqual({
      tur: 'dosya',
      yol: path.join(WEB, 'assets', 'x.js'),
      icerikTuru: 'text/javascript; charset=utf-8',
      html: false,
    });
  });

  it('sorgu ve parça yok sayılır', () => {
    expect(coz('/assets/x.js?v=1#a')).toEqual(coz('/assets/x.js'));
  });

  it('uzantısız uygulama yolu (/children/123) → index.html, html: true', () => {
    expect(coz('/children/123')).toEqual({
      tur: 'dosya',
      yol: path.join(WEB, 'index.html'),
      icerikTuru: 'text/html; charset=utf-8',
      html: true,
    });
  });

  it('Türkçe karakterli, kaçışlı uygulama yolu → index.html', () => {
    expect(coz('/%C3%B6%C4%9Frenciler/ekle')).toMatchObject({ tur: 'dosya', html: true });
  });

  it('içerik türü tablosu; tabloda olmayan uzantı application/octet-stream', () => {
    const tablo: Record<string, string> = {
      'a.html': 'text/html; charset=utf-8',
      'a.js': 'text/javascript; charset=utf-8',
      'a.css': 'text/css; charset=utf-8',
      'a.json': 'application/json; charset=utf-8',
      'a.svg': 'image/svg+xml',
      'a.png': 'image/png',
      'a.ico': 'image/x-icon',
      'a.woff2': 'font/woff2',
      'a.jpg': 'image/jpeg',
      'a.jpeg': 'image/jpeg',
      'a.webp': 'image/webp',
      'a.txt': 'text/plain; charset=utf-8',
      'a.map': 'application/octet-stream',
      'A.PNG': 'image/png',
    };
    for (const [ad, tur] of Object.entries(tablo)) {
      const sonuc = semaYolunuCoz({ webDizini: WEB, url: `${UYGULAMA_KOKENI}/${ad}`, dosyaVarMi: () => true });
      expect(sonuc, ad).toEqual({ tur: 'dosya', yol: path.join(WEB, ad), icerikTuru: tur, html: ad === 'a.html' });
    }
  });

  it('index.html yoksa uzantısız yol da yok verir', () => {
    expect(semaYolunuCoz({ webDizini: WEB, url: `${UYGULAMA_KOKENI}/children`, dosyaVarMi: () => false })).toEqual({
      tur: 'yok',
    });
  });
});

describe('baslangicDenetimi', () => {
  it('index.html varsa tamam', () => {
    expect(baslangicDenetimi({ webDizini: WEB, dosyaVarMi })).toBe('tamam');
  });

  it('index.html yoksa arayuz-yok', () => {
    expect(baslangicDenetimi({ webDizini: WEB, dosyaVarMi: () => false })).toBe('arayuz-yok');
  });

  it('yalnız webDizini\\index.html sorulur', () => {
    const sorulanlar: string[] = [];
    baslangicDenetimi({
      webDizini: WEB,
      dosyaVarMi: (yol) => {
        sorulanlar.push(yol);
        return true;
      },
    });
    expect(sorulanlar).toEqual([path.join(WEB, 'index.html')]);
  });
});

describe('UYGULAMA_KOKENI', () => {
  it('app://ilkadim', () => {
    expect(UYGULAMA_KOKENI).toBe('app://ilkadim');
  });
});
