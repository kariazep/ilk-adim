import { describe, expect, it } from 'vitest';
import {
  agIstegiKarari,
  baglantiKarari,
  dosyaAdresiKarari,
  gonderenUygunMu,
  guncellemeBasliklari,
  guncellemeIstegiKarari,
  indirmeKaynagiUygunMu,
  izinKarari,
  pdfAdiniTemizle,
} from '../src/ana/kurallar/erisim.ts';

describe('baglantiKarari', () => {
  it('app://ilkadim/x → uygulama', () => {
    expect(baglantiKarari('app://ilkadim/x')).toEqual({ tur: 'uygulama' });
    expect(baglantiKarari('app://ilkadim/children/1?sekme=a')).toEqual({ tur: 'uygulama' });
  });

  it('https:// → dis (adres korunur)', () => {
    expect(baglantiKarari('https://ornek.test/a')).toEqual({ tur: 'dis', url: 'https://ornek.test/a' });
  });

  it('mailto: → dis', () => {
    expect(baglantiKarari('mailto:a@ornek.test')).toEqual({ tur: 'dis', url: 'mailto:a@ornek.test' });
  });

  const ENGELLER: Array<[string, string]> = [
    ['http://127.0.0.1:54321/x', 'http:'],
    ['file:///C:/x', 'file:'],
    ['javascript:alert(1)', 'javascript:'],
    ['data:text/html,x', 'data:'],
    ['blob:app://ilkadim/1', 'blob:'],
    ['app://baska/x', 'app:'],
    ['app://ilkadim:1/x', 'app:'],
    ['app://kullanici@ilkadim/x', 'app:'],
    ['\\\\sunucu\\pay', ''],
    ['//sunucu/pay', ''],
    ['ms-msdt:x', 'ms-msdt:'],
    ['ftp://ornek.test/x', 'ftp:'],
    ['https://kullanici@ornek.test/a', 'https:'],
    ['https://kullanici:deger@ornek.test/a', 'https:'],
    ['mailto://kullanici:deger@ornek.test', 'mailto:'],
    [`https://ornek.test/${'a'.repeat(2049 - 'https://ornek.test/'.length)}`, 'https:'],
    ['', ''],
    ['bozuk', ''],
  ];
  for (const [url, sema] of ENGELLER) {
    it(`${JSON.stringify(url.length > 60 ? `${url.slice(0, 40)}… (${url.length} karakter)` : url)} → engel`, () => {
      expect(baglantiKarari(url)).toEqual({ tur: 'engel', sema });
    });
  }

  it('2 048 karakterlik https adresi geçer, 2 049 karakterlik engellenir', () => {
    const onek = 'https://ornek.test/';
    const sinirda = `${onek}${'a'.repeat(2048 - onek.length)}`;
    expect(sinirda.length).toBe(2048);
    expect(baglantiKarari(sinirda)).toEqual({ tur: 'dis', url: sinirda });
    expect(baglantiKarari(`${sinirda}a`).tur).toBe('engel');
  });

  it('kaçışlandığında 2 048 karakteri aşan adres engellenir', () => {
    const url = `https://ornek.test/${'ş'.repeat(1000)}`;
    expect(url.length).toBeLessThan(2048);
    expect(baglantiKarari(url)).toEqual({ tur: 'engel', sema: 'https:' });
  });

  it('dize olmayan girdi engel', () => {
    expect(baglantiKarari(undefined as unknown as string)).toEqual({ tur: 'engel', sema: '' });
  });
});

describe('izinKarari', () => {
  it('yalnız clipboard-sanitized-write true', () => {
    expect(izinKarari('clipboard-sanitized-write')).toBe(true);
  });

  for (const izin of [
    'clipboard-read',
    'media',
    'geolocation',
    'notifications',
    'midi',
    'midiSysex',
    'pointerLock',
    'fullscreen',
    'openExternal',
    'display-capture',
    'idle-detection',
    'hid',
    'serial',
    'usb',
    'window-management',
    'storage-access',
    'unknown',
    '',
  ]) {
    it(`${JSON.stringify(izin)} reddedilir`, () => {
      expect(izinKarari(izin)).toBe(false);
    });
  }
});

describe('agIstegiKarari', () => {
  const API = ['http://127.0.0.1:54491'];

  it('API kökenine http isteği izin', () => {
    expect(agIstegiKarari({ url: 'http://127.0.0.1:54491/rest/v1/x?a=1', apiKokenleri: API })).toBe('izin');
  });

  it('köken birebir değilse engel (port, sunucu adı, şema farkı)', () => {
    for (const url of [
      'http://127.0.0.1:54492/rest',
      'http://localhost:54491/rest',
      'https://127.0.0.1:54491/rest',
      'ws://127.0.0.1:54491/realtime',
      'https://ornek.test/',
    ]) {
      expect(agIstegiKarari({ url, apiKokenleri: API }), url).toBe('engel');
    }
  });

  it('ws ve wss kökeni listedeyse izin', () => {
    expect(agIstegiKarari({ url: 'ws://127.0.0.1:54491/x', apiKokenleri: ['ws://127.0.0.1:54491'] })).toBe('izin');
    expect(agIstegiKarari({ url: 'wss://ornek.test/x', apiKokenleri: ['wss://ornek.test'] })).toBe('izin');
  });

  it('boş listede (Y6-3) hiçbir ağ isteği geçmez', () => {
    for (const url of ['http://127.0.0.1:54491/', 'https://ornek.test/', 'ws://127.0.0.1:1/', 'wss://ornek.test/']) {
      expect(agIstegiKarari({ url, apiKokenleri: [] }), url).toBe('engel');
    }
  });

  it('bozuk adres, kullanıcı bilgisi taşıyan adres ve başka şema engel', () => {
    expect(agIstegiKarari({ url: 'bozuk', apiKokenleri: API })).toBe('engel');
    expect(agIstegiKarari({ url: '', apiKokenleri: API })).toBe('engel');
    expect(agIstegiKarari({ url: 'http://a:b@127.0.0.1:54491/x', apiKokenleri: API })).toBe('engel');
    expect(agIstegiKarari({ url: 'ftp://127.0.0.1:54491/x', apiKokenleri: ['ftp://127.0.0.1:54491'] })).toBe('engel');
  });
});

// Y8-5 kartı L4, G9: güncelleme kütüphanesinin oturum bölümündeki istekler. Yalnız dağıtım deposunun github.com
// adresleri ve sunucu adı .githubusercontent.com ile biten HTTPS adresleri; test kipinde yalnız verilen yerel köken.
describe('guncellemeIstegiKarari', () => {
  const DEPO = 'https://github.com/kariazep/ilk-adim-kurulum';

  it('GN-21: deponun releases.atom, releases/latest ve releases/download adresleri izin', () => {
    for (const url of [
      `${DEPO}/releases.atom`,
      `${DEPO}/releases/latest`,
      `${DEPO}/releases/download/v0.9.1/latest.yml`,
      `${DEPO}/releases/download/v0.9.1/IlkAdim-Kurulum-0.9.1.exe`,
      `${DEPO}/releases/download/v0.9.1/IlkAdim-Kurulum-0.9.1.exe.blockmap`,
    ]) {
      expect(guncellemeIstegiKarari({ url, testAdresi: null }), url).toBe('izin');
    }
  });

  it('GN-21: indirme sunucusu (githubusercontent.com alt alanları) HTTPS ile izin', () => {
    for (const url of [
      'https://release-assets.githubusercontent.com/github-production-release-asset/1/2?sp=r&sig=x',
      'https://objects.githubusercontent.com/github-production-release-asset-2e65be/1/2',
    ]) {
      expect(guncellemeIstegiKarari({ url, testAdresi: null }), url).toBe('izin');
    }
  });

  it('GN-21: başka depo, http, benzer ad, api.github.com, port, kullanıcı bilgisi ve bozuk adres engel', () => {
    for (const url of [
      'https://github.com/kariazep/baska-depo/releases/latest',
      'https://github.com/baska/ilk-adim-kurulum/releases/latest',
      'https://github.com/kariazep/ilk-adim-kurulum-sahte/releases/latest',
      'https://github.com/kariazep/ilk-adim-kurulum',
      'https://github.com/kariazep/ilk-adim-kurulum/../baska-depo/releases/latest',
      'https://github.com/kariazep/ilk-adim-kurulum/%2e%2e/baska-depo/releases/latest',
      'https://github.com/',
      'http://github.com/kariazep/ilk-adim-kurulum/releases/latest',
      'https://github.com.ornek.com/kariazep/ilk-adim-kurulum/releases/latest',
      'https://githubusercontent.com.ornek.com/x',
      'https://githubusercontent.com/x',
      'http://release-assets.githubusercontent.com/x',
      'https://release-assets.githubusercontent.com:8443/x',
      'https://api.github.com/repos/kariazep/ilk-adim-kurulum/releases',
      'https://www.github.com/kariazep/ilk-adim-kurulum/releases/latest',
      'https://kullanici@github.com/kariazep/ilk-adim-kurulum/releases/latest',
      'https://github.com:444/kariazep/ilk-adim-kurulum/releases/latest',
      'wss://github.com/kariazep/ilk-adim-kurulum/',
      'http://127.0.0.1:54490/besleme/latest.yml',
      'https://ornek.com/',
      'bozuk',
      '',
    ]) {
      expect(guncellemeIstegiKarari({ url, testAdresi: null }), url).toBe('engel');
    }
    expect(guncellemeIstegiKarari({ url: undefined as unknown as string, testAdresi: null })).toBe('engel');
  });

  it('GN-21: test adresi verilince yalnız o köken izinli, GitHub engelli', () => {
    const testAdresi = 'http://127.0.0.1:54490/besleme';
    for (const url of [
      'http://127.0.0.1:54490/besleme/latest.yml',
      'http://127.0.0.1:54490/besleme/IlkAdim-Kurulum-0.9.1.exe',
      'http://127.0.0.1:54490/baska-yol',
    ]) {
      expect(guncellemeIstegiKarari({ url, testAdresi }), url).toBe('izin');
    }
    for (const url of [
      `${DEPO}/releases/latest`,
      'https://release-assets.githubusercontent.com/x',
      'http://127.0.0.1:54491/besleme/latest.yml',
      'https://127.0.0.1:54490/besleme/latest.yml',
      'http://localhost:54490/besleme/latest.yml',
      'http://kullanici@127.0.0.1:54490/besleme/latest.yml',
      'bozuk',
    ]) {
      expect(guncellemeIstegiKarari({ url, testAdresi }), url).toBe('engel');
    }
  });
});

describe('guncellemeBasliklari', () => {
  it('kurulum kimliği başlığı silinir', () => {
    const sonuc = guncellemeBasliklari({ 'x-user-staging-id': 'kimlik', Accept: '*/*' });
    expect(sonuc).toEqual({ Accept: '*/*' });
    expect(Object.keys(sonuc)).not.toContain('x-user-staging-id');
  });

  it('farklı harf biçimindeki başlık da silinir', () => {
    for (const ad of ['X-User-Staging-Id', 'X-USER-STAGING-ID', 'x-User-staging-ID']) {
      expect(guncellemeBasliklari({ [ad]: 'kimlik', Accept: '*/*' }), ad).toEqual({ Accept: '*/*' });
    }
  });

  it('öbür başlıklar aynen kalır', () => {
    const basliklar = {
      Accept: 'application/octet-stream',
      'User-Agent': 'electron-builder',
      'Cache-Control': 'no-cache',
      'x-user-staging': 'kimlik-degil',
    };
    expect(guncellemeBasliklari(basliklar)).toEqual(basliklar);
  });

  it('girdi nesnesi değişmez', () => {
    const basliklar: Record<string, string> = { 'x-user-staging-id': 'kimlik', Accept: '*/*' };
    const sonuc = guncellemeBasliklari(basliklar);
    expect(basliklar).toEqual({ 'x-user-staging-id': 'kimlik', Accept: '*/*' });
    expect(sonuc).not.toBe(basliklar);
  });
});

describe('indirmeKaynagiUygunMu', () => {
  it('blob:app://ilkadim/… ve app://ilkadim/… uygun', () => {
    expect(indirmeKaynagiUygunMu('blob:app://ilkadim/6f1c7a3e-0000-4000-8000-000000000000')).toBe(true);
    expect(indirmeKaynagiUygunMu('app://ilkadim/assets/ornek.txt')).toBe(true);
  });

  for (const url of [
    'blob:app://baska/1',
    'blob:https://ornek.test/1',
    'blob:null/1',
    'app://baska/x',
    'app://ilkadim:1/x',
    'https://ornek.test/dosya.pdf',
    'http://127.0.0.1:54491/storage/x',
    'data:text/plain,x',
    'file:///C:/x',
    'blob:',
    '',
    'bozuk',
  ]) {
    it(`${JSON.stringify(url)} uygun değil`, () => {
      expect(indirmeKaynagiUygunMu(url)).toBe(false);
    });
  }

  // Y7-1 kartı A5, G15: ağ geçidinin dosya adresi de uygun; ağ geçidinin dosya dışı adresi ve yabancı adres değil.
  const API = ['http://127.0.0.1:54491'];

  it('I-1: ağ geçidi kökenindeki imzalı ve herkese açık dosya adresi uygun', () => {
    expect(indirmeKaynagiUygunMu('http://127.0.0.1:54491/storage/v1/object/sign/documents/a.pdf?token=x&download=a.pdf', API)).toBe(true);
    expect(indirmeKaynagiUygunMu('http://127.0.0.1:54491/storage/v1/object/sign/documents/a.pdf?token=x', API)).toBe(true);
    expect(indirmeKaynagiUygunMu('http://127.0.0.1:54491/storage/v1/object/public/org-logos/l.png', API)).toBe(true);
  });

  it('I-2: ağ geçidinin dosya dışı adresi, başka köken ve liste verilmemişken dosya adresi uygun değil', () => {
    for (const url of [
      'http://127.0.0.1:54491/rest/v1/children',
      'http://127.0.0.1:54491/storage/v1/object/list/documents',
      'http://127.0.0.1:54491/storage/x',
      'http://127.0.0.1:54492/storage/v1/object/sign/documents/a.pdf?token=x',
      'https://ornek.test/storage/v1/object/sign/documents/a.pdf?token=x',
    ]) {
      expect(indirmeKaynagiUygunMu(url, API), url).toBe(false);
    }
    expect(indirmeKaynagiUygunMu('http://127.0.0.1:54491/storage/v1/object/sign/documents/a.pdf?token=x')).toBe(false);
  });

  it('I-3: köken listesi verildiğinde uygulama kökeni ve blob davranışı değişmez', () => {
    expect(indirmeKaynagiUygunMu('blob:app://ilkadim/6f1c7a3e-0000-4000-8000-000000000000', API)).toBe(true);
    expect(indirmeKaynagiUygunMu('app://ilkadim/assets/ornek.txt', API)).toBe(true);
    expect(indirmeKaynagiUygunMu('blob:http://127.0.0.1:54491/1', API)).toBe(false);
    expect(indirmeKaynagiUygunMu('blob:https://ornek.test/1', API)).toBe(false);
  });
});

// Y7-1 kartı A5, G15: ağ geçidinin dosya adresi yeni pencerede açılmaz; ya varsayılan programda açılır ya indirilir.
describe('dosyaAdresiKarari', () => {
  const API = ['http://127.0.0.1:54491'];
  const KOK = 'http://127.0.0.1:54491';

  it('F-1: imzalı okuma adresi → ac', () => {
    expect(dosyaAdresiKarari({ url: `${KOK}/storage/v1/object/sign/documents/okul/a.pdf?token=x`, apiKokenleri: API })).toBe('ac');
  });

  it('F-2: download parametresi → indir (değerli, değersiz, ilk ya da sonraki parametre)', () => {
    for (const sorgu of ['?token=x&download=a.pdf', '?token=x&download=', '?token=x&download', '?download=a&token=x']) {
      expect(dosyaAdresiKarari({ url: `${KOK}/storage/v1/object/sign/documents/a.pdf${sorgu}`, apiKokenleri: API }), sorgu).toBe(
        'indir',
      );
    }
  });

  it('F-3: herkese açık okuma adresi → ac; download ile → indir', () => {
    expect(dosyaAdresiKarari({ url: `${KOK}/storage/v1/object/public/org-logos/okul/l.png`, apiKokenleri: API })).toBe('ac');
    expect(dosyaAdresiKarari({ url: `${KOK}/storage/v1/object/public/org-logos/l.png?download=l.png`, apiKokenleri: API })).toBe(
      'indir',
    );
  });

  it('F-4: aynı kökende dosya adresi olmayan yollar → null', () => {
    for (const yol of [
      '/rest/v1/children',
      '/storage/v1/object/list/documents',
      '/storage/v1/object/documents/a.pdf',
      '/storage/v1/object/upload/sign/documents/a.pdf?token=x',
      '/storage/v1/object/sign',
      '/storage/v1/object/signx/documents/a.pdf',
      '/storage/v1/object/publicx/org-logos/l.png',
      '/storage/v1/bucket',
      '/',
    ]) {
      expect(dosyaAdresiKarari({ url: `${KOK}${yol}`, apiKokenleri: API }), yol).toBeNull();
    }
  });

  it('F-5: başka port, başka ana makine, https aynı port, kullanıcı bilgili adres → null', () => {
    const yol = '/storage/v1/object/sign/documents/a.pdf?token=x';
    for (const url of [
      `http://127.0.0.1:54492${yol}`,
      `http://localhost:54491${yol}`,
      `https://127.0.0.1:54491${yol}`,
      `http://kullanici@127.0.0.1:54491${yol}`,
      `http://kullanici:deger@127.0.0.1:54491${yol}`,
      `app://ilkadim${yol}`,
      `blob:${KOK}${yol}`,
    ]) {
      expect(dosyaAdresiKarari({ url, apiKokenleri: API }), url).toBeNull();
    }
  });

  it('F-6: API kökeni listesi boşken → null', () => {
    expect(dosyaAdresiKarari({ url: `${KOK}/storage/v1/object/sign/documents/a.pdf?token=x`, apiKokenleri: [] })).toBeNull();
  });

  it('F-7: bozuk, boş ve dize olmayan adres → null', () => {
    for (const url of ['', 'bozuk', undefined as unknown as string]) {
      expect(dosyaAdresiKarari({ url, apiKokenleri: API })).toBeNull();
    }
  });
});

describe('gonderenUygunMu', () => {
  it('app://ilkadim ana çerçevesi uygun', () => {
    expect(gonderenUygunMu({ url: 'app://ilkadim/children', anaCerceve: true })).toBe(true);
  });

  it('alt çerçeve uygun değil', () => {
    expect(gonderenUygunMu({ url: 'app://ilkadim/children', anaCerceve: false })).toBe(false);
  });

  for (const url of ['https://ornek.test/', 'app://baska/', 'app://ilkadim:1/', 'file:///C:/x', 'about:blank', '', 'bozuk']) {
    it(`${JSON.stringify(url)} ana çerçevede de uygun değil`, () => {
      expect(gonderenUygunMu({ url, anaCerceve: true })).toBe(false);
    });
  }
});

describe('pdfAdiniTemizle', () => {
  const V = 'belge';

  it('dize olmayan girdi varsayılanı verir', () => {
    for (const girdi of [undefined, null, 42, {}, ['a'], true]) expect(pdfAdiniTemizle(girdi, V)).toBe(V);
  });

  it('temizlenince boş kalan girdi varsayılanı verir', () => {
    for (const girdi of ['', '   ', '...', ' . . ', '.pdf']) expect(pdfAdiniTemizle(girdi, V), girdi).toBe(V);
  });

  it('Türkçe harfler korunur', () => {
    expect(pdfAdiniTemizle('Öğrenci Listesi — Şube Ç (İlkbahar)', V)).toBe('Öğrenci Listesi — Şube Ç (İlkbahar)');
  });

  it('yasak karakterler tire olur', () => {
    expect(pdfAdiniTemizle('a<b>c:d"e/f\\g|h?i*j', V)).toBe('a-b-c-d-e-f-g-h-i-j');
  });

  it('denetim karakterleri tire olur', () => {
    expect(pdfAdiniTemizle('zil\u0007ses\u0000son\u001f\u007f', V)).toBe('zil-ses-son--');
    expect(pdfAdiniTemizle('rapor\u202Efdp', V)).toBe('rapor-fdp');
  });

  it('baştaki / sondaki boşluk ve nokta atılır; .pdf uzantısı düşer', () => {
    expect(pdfAdiniTemizle('  ..Rapor 2026.12..  ', V)).toBe('Rapor 2026.12');
    expect(pdfAdiniTemizle('Makbuz.PDF', V)).toBe('Makbuz');
    expect(pdfAdiniTemizle('Makbuz.pdf.  ', V)).toBe('Makbuz');
  });

  it('en çok 100 karakter; kesimden sonra sonda nokta / boşluk kalmaz', () => {
    expect(pdfAdiniTemizle('ş'.repeat(150), V)).toBe('ş'.repeat(100));
    expect(pdfAdiniTemizle(`${'a'.repeat(99)} b`, V)).toBe('a'.repeat(99));
    expect(Array.from(pdfAdiniTemizle('😀'.repeat(150), V))).toHaveLength(100);
  });

  it('Windows ayrılmış adları _ önekini alır', () => {
    const tablo: Record<string, string> = {
      CON: '_CON',
      prn: '_prn',
      Aux: '_Aux',
      NUL: '_NUL',
      COM1: '_COM1',
      com9: '_com9',
      LPT1: '_LPT1',
      lpt9: '_lpt9',
      'CON.rapor': '_CON.rapor',
      'nul.pdf': '_nul',
      CONSOLE: 'CONSOLE',
      COM10: 'COM10',
      COM0: 'COM0',
      'Rapor CON': 'Rapor CON',
    };
    for (const [girdi, beklenen] of Object.entries(tablo)) expect(pdfAdiniTemizle(girdi, V), girdi).toBe(beklenen);
  });
});
