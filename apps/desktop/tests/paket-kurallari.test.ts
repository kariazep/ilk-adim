// Paket kuralları (Y6-8 kartı P1, G4, G5; kabul 1): PostgreSQL kırpma kuralı, paket yerleşim tablosu, PE içe aktarma
// okuyucusu, Windows kutu içi DLL ayrımı, PostgREST DLL kapanışı ve klasör bazlı dış bağımlılık çözümü.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DENEME_GOCLERI,
  DENEME_TURLERI,
  PG_SILINEN_GRUPLAR,
  denemeAyari,
  denemeSurumu,
  denemeYollari,
  disBagimliliklar,
  dllKapanisi,
  peIceAktarmalari,
  pgDosyaGrubu,
  pgKorunurMu,
  sonrakiSurum,
  vcRedistSec,
  windowsKutuIciMi,
  yerlesimTablosu,
} from '../arac/paket-kurallari.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');

// En küçük PE32+ dosyası: tek bölüm, içe aktarma (veri dizini 1) ve gecikmeli içe aktarma (veri dizini 13) tabloları.
function sahtePe(girdi: { iceAktarma: string[]; gecikmeli: string[] }): Buffer {
  const BOLUM_RVA = 0x1000;
  const BOLUM_DOSYA = 0x200;
  const tampon = Buffer.alloc(0x200 + 0x400);
  tampon.write('MZ', 0, 'latin1');
  tampon.writeUInt32LE(0x40, 0x3c);
  tampon.writeUInt32LE(0x00004550, 0x40);
  tampon.writeUInt16LE(0x8664, 0x44);
  tampon.writeUInt16LE(1, 0x46);
  tampon.writeUInt16LE(240, 0x54);
  const secenek = 0x58;
  tampon.writeUInt16LE(0x20b, secenek);
  tampon.writeUInt32LE(16, secenek + 108);
  const bolum = secenek + 240;
  tampon.writeUInt32LE(0x400, bolum + 8);
  tampon.writeUInt32LE(BOLUM_RVA, bolum + 12);
  tampon.writeUInt32LE(0x400, bolum + 16);
  tampon.writeUInt32LE(BOLUM_DOSYA, bolum + 20);
  // Bölüm içi yerleşim: 0x000 içe aktarma tanımlayıcıları, 0x100 gecikmeli tanımlayıcılar, 0x200 adlar.
  let adKonumu = 0x200;
  const adYaz = (ad: string): number => {
    const rva = BOLUM_RVA + adKonumu;
    tampon.write(`${ad}\0`, BOLUM_DOSYA + adKonumu, 'latin1');
    adKonumu += ad.length + 1;
    return rva;
  };
  girdi.iceAktarma.forEach((ad, i) => tampon.writeUInt32LE(adYaz(ad), BOLUM_DOSYA + i * 20 + 12));
  girdi.gecikmeli.forEach((ad, i) => tampon.writeUInt32LE(adYaz(ad), BOLUM_DOSYA + 0x100 + i * 32 + 4));
  const dizin = secenek + 112;
  tampon.writeUInt32LE(BOLUM_RVA, dizin + 1 * 8);
  tampon.writeUInt32LE((girdi.iceAktarma.length + 1) * 20, dizin + 1 * 8 + 4);
  if (girdi.gecikmeli.length > 0) {
    tampon.writeUInt32LE(BOLUM_RVA + 0x100, dizin + 13 * 8);
    tampon.writeUInt32LE((girdi.gecikmeli.length + 1) * 32, dizin + 13 * 8 + 4);
  }
  return tampon;
}

describe('pgDosyaGrubu ve pgKorunurMu (G5: denemenin kırpma kuralı)', () => {
  it('P-1: include ve lib altındaki geliştirme dosyaları kırpılır', () => {
    for (const yol of ['include/postgres_ext.h', 'include/server/pg_config.h', 'lib/libpq.lib', 'lib/libpgport.a', 'lib/pgxs/src/Makefile.global', 'lib/pkgconfig/libpq.pc', '.surum']) {
      expect(pgDosyaGrubu(yol), yol).toBe('gelistirme');
      expect(pgKorunurMu(yol), yol).toBe(false);
    }
  });

  it('P-2: bin\\postgres.exe, bin\\initdb.exe, bin\\pg_ctl.exe, share\\ ve lisans dosyası korunur', () => {
    for (const yol of ['bin/postgres.exe', 'bin/initdb.exe', 'bin/pg_ctl.exe', 'bin/libpq.dll', 'bin/psql.exe', 'bin/pg_dump.exe']) {
      expect(pgDosyaGrubu(yol), yol).toBe('cekirdek');
      expect(pgKorunurMu(yol), yol).toBe(true);
    }
    for (const yol of ['share/timezone/Europe/Istanbul', 'share/postgres.bki', 'share/tsearch_data/turkish.stop']) {
      expect(pgDosyaGrubu(yol), yol).toBe('share');
      expect(pgKorunurMu(yol), yol).toBe(true);
    }
    for (const yol of ['LICENSE', 'COPYRIGHT', 'dependency-notices/icu.txt']) {
      expect(pgDosyaGrubu(yol), yol).toBe('lisans');
      expect(pgKorunurMu(yol), yol).toBe(true);
    }
  });

  it('P-3: kullanılan uzantılar korunur; python ve istemci araçları kırpılır', () => {
    for (const yol of ['lib/pgcrypto.dll', 'lib/plpgsql.dll', 'share/extension/pgcrypto.control', 'share/extension/pg_cron.control']) {
      expect(pgKorunurMu(yol), yol).toBe(true);
    }
    for (const yol of ['bin/python.exe', 'bin/python3.dll', 'bin/Lib/os.py', 'lib/plpython3.dll', 'share/extension/plpython3u.control']) {
      expect(pgDosyaGrubu(yol), yol).toBe('python');
      expect(pgKorunurMu(yol), yol).toBe(false);
    }
    for (const yol of ['bin/pgbench.exe', 'bin/createdb.exe', 'bin/pg_upgrade.exe']) {
      expect(pgDosyaGrubu(yol), yol).toBe('istemci-araclari');
      expect(pgKorunurMu(yol), yol).toBe(false);
    }
  });

  it('P-4: pgTAP uzantı dosyaları pakete girmez (G4)', () => {
    for (const yol of ['share/extension/pgtap.control', 'share/extension/pgtap--1.3.3.sql', 'share/extension/pgtap--1.3.2--1.3.3.sql']) {
      expect(pgDosyaGrubu(yol), yol).toBe('pgtap');
      expect(pgKorunurMu(yol), yol).toBe(false);
    }
    expect(PG_SILINEN_GRUPLAR).toContain('pgtap');
  });

  it('P-5: hiçbir kurala uymayan dosya null döner (bölümleme eksiği araçta hatadır)', () => {
    expect(pgDosyaGrubu('bilinmeyen/dosya.txt')).toBeNull();
    expect(pgKorunurMu('bilinmeyen/dosya.txt')).toBeNull();
  });
});

describe('yerlesimTablosu (G4; yollariCoz paketli dalından)', () => {
  it('L-1: altı klasör ve paketsiz kaynakları', () => {
    const tablo = yerlesimTablosu(MASAUSTU);
    expect(tablo.map((s) => s.ad)).toEqual(['goc', 'nobetci', 'postgresql', 'postgrest', 'taklit', 'web']);
    const kaynak = Object.fromEntries(tablo.map((s) => [s.ad, path.relative(MASAUSTU, s.kaynak).split(path.sep).join('/')]));
    expect(kaynak).toEqual({
      goc: '../../supabase/migrations',
      nobetci: '.bin/nobetci',
      postgresql: '.bin/postgresql',
      postgrest: '.bin/postgrest',
      taklit: 'taklit',
      web: '../web/dist',
    });
  });
});

describe('peIceAktarmalari', () => {
  it('E-1: sahte PE32+ dosyasının içe aktarma ve gecikmeli içe aktarma adları', () => {
    const tampon = sahtePe({ iceAktarma: ['KERNEL32.dll', 'libpq.dll'], gecikmeli: ['VERSION.dll'] });
    expect(peIceAktarmalari(tampon, 'sahte.exe')).toEqual(['KERNEL32.dll', 'libpq.dll', 'VERSION.dll']);
  });

  it('E-2: bozuk dosya adıyla hata verir', () => {
    expect(() => peIceAktarmalari(Buffer.from('MZ-yalnizca'), 'bozuk.dll')).toThrow(/bozuk\.dll/);
    expect(() => peIceAktarmalari(Buffer.alloc(200), 'sifir.dll')).toThrow(/sifir\.dll/);
  });

  const PSQL = path.join(MASAUSTU, '.bin', 'postgresql', 'bin', 'psql.exe');
  it.skipIf(!fs.existsSync(PSQL))('E-3: bilinen bir .exe (psql.exe) libpq.dll ve Windows DLL içe aktarır', () => {
    const adlar = peIceAktarmalari(fs.readFileSync(PSQL), 'psql.exe').map((ad) => ad.toLowerCase());
    expect(adlar).toContain('libpq.dll');
    expect(adlar).toContain('kernel32.dll');
  });
});

describe('windowsKutuIciMi', () => {
  it('D-1: Windows DLL dış bağımlılık sayılmaz; paket DLL ve bilinmeyen DLL sayılır', () => {
    for (const ad of ['KERNEL32.dll', 'ws2_32.dll', 'api-ms-win-crt-runtime-l1-1-0.dll', 'api-ms-win-core-synch-l1-2-0.dll', 'WINSPOOL.DRV']) {
      expect(windowsKutuIciMi(ad), ad).toBe(true);
    }
    for (const ad of ['vcruntime140.dll', 'msvcp140.dll', 'libpq.dll', 'bilinmeyen.dll']) {
      expect(windowsKutuIciMi(ad), ad).toBe(false);
    }
  });
});

describe('dllKapanisi (PostgREST klasörü)', () => {
  it('K-1: başlangıcın klasördeki DLL bağımlılıkları geçişli toplanır; klasörde olmayan ve kullanılmayan alınmaz', () => {
    const grafik: Record<string, string[]> = {
      'postgrest.exe': ['KERNEL32.dll', 'LIBPQ.dll'],
      'libpq.dll': ['libssl-3-x64.dll', 'libcrypto-3-x64.dll', 'VCRUNTIME140.dll'],
      'libssl-3-x64.dll': ['libcrypto-3-x64.dll'],
      'libcrypto-3-x64.dll': ['KERNEL32.dll'],
      'python3.dll': ['python315.dll'],
    };
    const klasordekiler = new Set(['postgrest.exe', 'libpq.dll', 'libssl-3-x64.dll', 'libcrypto-3-x64.dll', 'python3.dll', 'python315.dll']);
    expect(dllKapanisi({ baslangic: 'postgrest.exe', klasordekiler, iceAktarmalar: (ad) => grafik[ad] ?? [] })).toEqual([
      'libcrypto-3-x64.dll',
      'libpq.dll',
      'libssl-3-x64.dll',
      'postgrest.exe',
    ]);
  });
});

describe('disBagimliliklar (G5: klasör bazlı çözüm)', () => {
  it('B-1: kendi klasöründe ya da Windows\'ta olan çözülür; olmayan isteyenleriyle döner', () => {
    const sonuc = disBagimliliklar([
      { dosya: 'postgresql/bin/postgres.exe', adlar: ['KERNEL32.dll', 'VCRUNTIME140.dll', 'libssl-3-x64.dll'], cozum: new Set(['vcruntime140.dll', 'libssl-3-x64.dll']) },
      { dosya: 'postgrest/libpq.dll', adlar: ['VCRUNTIME140.dll'], cozum: new Set(['libpq.dll']) },
      { dosya: 'postgrest/postgrest.exe', adlar: ['vcruntime140.dll', 'eksik.dll'], cozum: new Set(['libpq.dll']) },
    ]);
    expect(sonuc).toEqual({ 'eksik.dll': ['postgrest/postgrest.exe'], 'vcruntime140.dll': ['postgrest/libpq.dll', 'postgrest/postgrest.exe'] });
  });

  it('B-2: hepsi çözülürse boş nesne', () => {
    expect(disBagimliliklar([{ dosya: 'a/b.exe', adlar: ['user32.dll', 'B.DLL'], cozum: new Set(['b.dll']) }])).toEqual({});
  });
});

describe('sonrakiSurum (Y8-6 kartı KU-2, L8)', () => {
  it('KU-2a: yama sayısı bir artar', () => {
    expect(sonrakiSurum('0.9.0')).toBe('0.9.1');
    expect(sonrakiSurum('0.9.9')).toBe('0.9.10');
    expect(sonrakiSurum('1.0.41')).toBe('1.0.42');
  });

  it('KU-2b: üç sayılı olmayan sürüm `surum-gecersiz` ile düşer', () => {
    for (const bozuk of ['0.9', 'a.b.c', '0.9.0-beta', '', ' 0.9.0', '0.9.0.1']) {
      expect(() => sonrakiSurum(bozuk), bozuk).toThrow(/^surum-gecersiz$/);
    }
  });
});

describe('deneme kurucuları (Y8-10 kartı P1, K1-6)', () => {
  it('DS-1: denemeSurumu yama sayısına goclu 3, bozuk 2, yavas 1 ekler', () => {
    expect(denemeSurumu('0.9.1', 'goclu')).toBe('0.9.4');
    expect(denemeSurumu('0.9.1', 'bozuk')).toBe('0.9.3');
    expect(denemeSurumu('0.9.1', 'yavas')).toBe('0.9.2');
    expect(denemeSurumu('1.0.9', 'goclu')).toBe('1.0.12');
  });

  it('DS-2: üç sayılı olmayan sürüm sonrakiSurum ile aynı hatayı verir (`surum-gecersiz`)', () => {
    for (const bozuk of ['0.9', 'a.b.c', '0.9.0-beta', '', ' 0.9.0', '0.9.0.1']) {
      for (const tur of DENEME_TURLERI) expect(() => denemeSurumu(bozuk, tur), bozuk).toThrow(/^surum-gecersiz$/);
    }
  });

  it('DS-3: türlerin migration listeleri kartın A2 tablosuyla aynı', () => {
    expect(DENEME_GOCLERI).toEqual({
      goclu: ['99990101000001_deneme_bir.sql', '99990101000002_deneme_iki.sql', '99990101000003_deneme_uc.sql'],
      bozuk: ['99990101000001_deneme_bir.sql', '99990101000004_deneme_bozuk.sql'],
      yavas: ['99990101000005_deneme_yavas.sql'],
    });
    expect(DENEME_TURLERI).toEqual(['goclu', 'bozuk', 'yavas']);
  });

  it('DS-4: hiçbir türün hedef yolu `.bin/kaynak/` ile başlamaz; türlerin yolları birbirinden ayrıdır', () => {
    const yollar = DENEME_TURLERI.flatMap((tur) => Object.values(denemeYollari(tur)));
    for (const yol of yollar) expect(yol.startsWith('.bin/kaynak/'), yol).toBe(false);
    expect(new Set(yollar).size).toBe(yollar.length);
    expect(denemeYollari('goclu')).toEqual({
      goc: '.bin/kaynak-deneme/goclu/goc',
      ayar: '.bin/kaynak-deneme/goclu/electron-builder.yml',
      cikti: '.bin/paket-goclu',
    });
  });

  it('DS-5: göç klasörü satırı ayarda tam bir kez geçmiyorsa `ayar-goc-satiri` ile düşer', () => {
    const satir = '  - from: .bin/kaynak/goc\n    to: goc\n';
    expect(denemeAyari(`extraResources:\n${satir}`, 'yavas')).toBe('extraResources:\n  - from: .bin/kaynak-deneme/yavas/goc\n    to: goc\n');
    expect(() => denemeAyari('extraResources:\n', 'yavas')).toThrow(/^ayar-goc-satiri$/);
    expect(() => denemeAyari(`${satir}${satir}`, 'yavas')).toThrow(/^ayar-goc-satiri$/);
  });
});

describe('vcRedistSec (Y8-6 kartı KU-2, L7)', () => {
  const X86 = 'C:\\Program Files (x86)\\Microsoft Visual Studio';
  const X64 = 'C:\\Program Files\\Microsoft Visual Studio';
  const aday = (kok: string, surum: string, crt = 'Microsoft.VC145.CRT'): string =>
    `${kok}\\18\\BuildTools\\VC\\Redist\\MSVC\\${surum}\\x64\\${crt}`;

  it('KU-2c: tek aday 14.51.36231 seçilir', () => {
    const dizin = aday(X86, '14.51.36231');
    expect(vcRedistSec([dizin])).toEqual({ surum: '14.51.36231', dizin });
  });

  it('KU-2d: 14.44.x ile 14.51.x arasında 14.51.x seçilir', () => {
    const yeni = aday(X86, '14.51.36231');
    expect(vcRedistSec([yeni, aday(X86, '14.44.35112', 'Microsoft.VC143.CRT')])).toEqual({ surum: '14.51.36231', dizin: yeni });
    expect(vcRedistSec([aday(X86, '14.44.35112', 'Microsoft.VC143.CRT'), yeni]).dizin).toBe(yeni);
  });

  it('KU-2e: karşılaştırma sayısaldır (14.9.x, 14.51.x sürümünden eskidir)', () => {
    const yeni = aday(X86, '14.51.36231');
    expect(vcRedistSec([aday(X86, '14.9.99999'), yeni]).dizin).toBe(yeni);
    expect(vcRedistSec([aday(X86, '14.51.36231'), aday(X86, '14.51.4')]).surum).toBe('14.51.36231');
  });

  it('KU-2f: yalnız 14.44.x varsa `vcredist-eski <sürüm>` ile düşer', () => {
    expect(() => vcRedistSec([aday(X86, '14.44.35112', 'Microsoft.VC143.CRT')])).toThrow(/^vcredist-eski 14\.44\.35112$/);
  });

  it('KU-2g: aday yoksa `vcredist-yok` ile düşer', () => {
    expect(() => vcRedistSec([])).toThrow(/^vcredist-yok$/);
  });

  it('KU-2h: sürüm adı üç sayılı olmayan klasör (v145) ve kalıba uymayan yol aday sayılmaz', () => {
    expect(() => vcRedistSec([aday(X86, 'v145')])).toThrow(/^vcredist-yok$/);
    expect(() => vcRedistSec([`${X86}\\18\\BuildTools\\VC\\Redist\\MSVC\\14.51.36231\\x86\\Microsoft.VC145.CRT`])).toThrow(/^vcredist-yok$/);
    expect(() => vcRedistSec([`${X86}\\18\\BuildTools\\VC\\Redist\\MSVC\\14.51.36231\\x64\\Microsoft.VC145.OpenMP`])).toThrow(/^vcredist-yok$/);
    const dizin = aday(X86, '14.51.36231');
    expect(vcRedistSec([aday(X86, 'v145'), dizin]).dizin).toBe(dizin);
  });

  it('KU-2i: Program Files ve Program Files (x86) kökleri birlikte karşılaştırılır', () => {
    const x64Yeni = aday(X64, '14.52.10000');
    expect(vcRedistSec([aday(X86, '14.51.36231'), x64Yeni])).toEqual({ surum: '14.52.10000', dizin: x64Yeni });
    const x86Yeni = aday(X86, '14.51.36231');
    expect(vcRedistSec([aday(X64, '14.50.1', 'Microsoft.VC143.CRT'), x86Yeni]).dizin).toBe(x86Yeni);
  });
});
