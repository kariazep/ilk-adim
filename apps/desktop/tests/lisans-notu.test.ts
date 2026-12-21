// Üçüncü taraf lisans notu (Y8-6 kartı KU-3, L6). Sahte kilit dosyaları ve sahte node_modules geçici klasörde kurulur;
// gerçek kilitler okunmaz. PostgREST lisans eki depodaki kopyadır (kurucu/lisans-ekleri/postgrest-LICENSE.txt); kopya
// PostgREST deposunun v16.5 etiketindeki LICENSE dosyasıdır:
// https://raw.githubusercontent.com/PostgREST/postgrest/v16.5/LICENSE
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lisansNotuUret } from '../arac/lisans-notu.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const EKLER = path.join(MASAUSTU, 'kurucu', 'lisans-ekleri');

interface SahtePaket {
  yol: string; // kilitteki anahtar, ör. `node_modules/a` ya da `node_modules/a/node_modules/b`
  surum: string;
  lisans?: string;
  dev?: boolean;
  devOptional?: boolean;
  link?: boolean;
  dosyalar?: Record<string, string>; // paket klasörüne yazılacak dosyalar
}

let kok = '';

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-lisans-'));
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

/** `ad` klasöründe kilit dosyası ve paket klasörleri kurar; kilidin yolunu döner. */
function proje(ad: string, paketler: readonly SahtePaket[]): string {
  const dizin = path.join(kok, ad);
  fs.mkdirSync(dizin, { recursive: true });
  const kayitlar: Record<string, Record<string, unknown>> = { '': { name: ad, version: '1.0.0' } };
  for (const p of paketler) {
    const kayit: Record<string, unknown> = { version: p.surum };
    if (p.lisans !== undefined) kayit.license = p.lisans;
    if (p.dev) kayit.dev = true;
    if (p.devOptional) kayit.devOptional = true;
    if (p.link) kayit.link = true;
    kayitlar[p.yol] = kayit;
    const paketDizini = path.join(dizin, ...p.yol.split('/'));
    fs.mkdirSync(paketDizini, { recursive: true });
    for (const [dosya, metin] of Object.entries(p.dosyalar ?? {})) fs.writeFileSync(path.join(paketDizini, dosya), metin);
  }
  const kilit = path.join(dizin, 'package-lock.json');
  fs.writeFileSync(kilit, JSON.stringify({ name: ad, lockfileVersion: 3, packages: kayitlar }, null, 2));
  return kilit;
}

const MIT_METNI = 'MIT License\n\nCopyright (c) sahte\n';

function ikiProje(): string[] {
  return [
    proje('masaustu', [
      { yol: 'node_modules/zeta', surum: '1.0.0', lisans: 'MIT', dosyalar: { LICENSE: 'zeta lisans metni\n' } },
      { yol: 'node_modules/@kapsam/alfa', surum: '2.1.0', lisans: 'ISC', dosyalar: { 'LICENSE.md': 'alfa lisans metni\n' } },
      { yol: 'node_modules/gelistirme-araci', surum: '9.9.9', lisans: 'GPL-3.0-only', dev: true },
      { yol: 'node_modules/gelistirme-secimli', surum: '8.8.8', lisans: 'GPL-3.0-only', devOptional: true },
      { yol: 'node_modules/bagli', surum: '0.0.0', link: true },
      { yol: 'node_modules/ortak', surum: '1.2.3', lisans: 'MIT', dosyalar: { LICENSE: MIT_METNI } },
    ]),
    proje('web', [
      { yol: 'node_modules/ortak', surum: '1.2.3', lisans: 'MIT', dosyalar: { LICENSE: MIT_METNI } },
      { yol: 'node_modules/beta/node_modules/ortak', surum: '1.2.3', lisans: 'MIT', dosyalar: { LICENSE: MIT_METNI } },
      { yol: 'node_modules/beta', surum: '3.0.0', lisans: '(MIT OR GPL-3.0-or-later)', dosyalar: { 'license.txt': 'beta\r\nlisans\r\n' } },
      { yol: 'node_modules/dosyasiz', surum: '0.1.0', lisans: 'BSD-3-Clause' },
      { yol: 'node_modules/beyansiz', surum: '0.1.1', dosyalar: { 'README.md': 'beni oku\n' } },
    ]),
  ];
}

function uret(kilitler: readonly string[]) {
  return lisansNotuUret({ kilitler, vcSurumu: '14.51.36231', ekler: EKLER });
}

/** Metindeki `ad@sürüm` başlık satırları, sırasıyla. */
function paketBasliklari(metin: string): string[] {
  return metin
    .split('\r\n')
    .map((satir) => /^Paket: (\S+)$/.exec(satir)?.[1])
    .filter((ad): ad is string => ad !== undefined);
}

describe('lisansNotuUret (Y8-6 kartı KU-3, L6)', () => {
  it('KU-3a: geliştirme bağımlılığı (dev, devOptional) ve bağlantı kaydı girmez', () => {
    const { metin } = uret(ikiProje());
    expect(metin).not.toContain('gelistirme-araci');
    expect(metin).not.toContain('gelistirme-secimli');
    expect(metin).not.toContain('bagli@');
  });

  it('KU-3b: paketler `ad@sürüm` sırasıyla ve yinelenmeden yazılır', () => {
    const { metin } = uret(ikiProje());
    expect(paketBasliklari(metin)).toEqual([
      '@kapsam/alfa@2.1.0',
      'beta@3.0.0',
      'beyansiz@0.1.1',
      'dosyasiz@0.1.0',
      'ortak@1.2.3',
      'zeta@1.0.0',
    ]);
    expect(metin).toContain('zeta lisans metni');
    expect(metin).toContain('alfa lisans metni');
    expect(metin.split('Copyright (c) sahte')).toHaveLength(2);
  });

  it('KU-3c: lisans dosyası olmayan paket beyan satırıyla girer', () => {
    const { metin } = uret(ikiProje());
    const bolum = metin.slice(metin.indexOf('Paket: dosyasiz@0.1.0'), metin.indexOf('Paket: ortak@1.2.3'));
    expect(bolum).toContain('Lisans: BSD-3-Clause');
    expect(bolum).toContain('Pakette lisans dosyası yok.');
  });

  it('KU-3d: beyansız paket uyarılarda listelenir, durdurmaz', () => {
    const { metin, uyarilar } = uret(ikiProje());
    expect(uyarilar).toEqual(['lisans-beyani-yok beyansiz@0.1.1']);
    const bolum = metin.slice(metin.indexOf('Paket: beyansiz@0.1.1'), metin.indexOf('Paket: dosyasiz@0.1.0'));
    expect(bolum).toContain('Lisans: beyan yok');
  });

  it('KU-3e: izinli listede olmayan lisans `lisans-izinsiz <ad>` ile durur', () => {
    const kilit = proje('izinsiz', [{ yol: 'node_modules/kotu-paket', surum: '1.0.0', lisans: 'GPL-3.0-only' }]);
    expect(() => uret([kilit])).toThrow(/^lisans-izinsiz kotu-paket$/);
    const ve = proje('izinsiz-ve', [{ yol: 'node_modules/ve-paket', surum: '1.0.0', lisans: '(MIT AND GPL-2.0-only)' }]);
    expect(() => uret([ve])).toThrow(/^lisans-izinsiz ve-paket$/);
    const bozuk = proje('izinsiz-bozuk', [{ yol: 'node_modules/bozuk-paket', surum: '1.0.0', lisans: '(MIT OR' }]);
    expect(() => uret([bozuk])).toThrow(/^lisans-izinsiz bozuk-paket$/);
  });

  it('KU-3f: `(MIT OR GPL-3.0-or-later)` ve izinli birleşimler geçer', () => {
    const kilit = proje('birlesim', [
      { yol: 'node_modules/a', surum: '1.0.0', lisans: '(MIT OR GPL-3.0-or-later)' },
      { yol: 'node_modules/b', surum: '1.0.0', lisans: '(MIT AND Zlib)' },
      { yol: 'node_modules/c', surum: '1.0.0', lisans: 'MIT/X11' },
      { yol: 'node_modules/d', surum: '1.0.0', lisans: '(Apache-2.0 OR (MIT AND CC0-1.0))' },
    ]);
    expect(paketBasliklari(uret([kilit]).metin)).toEqual(['a@1.0.0', 'b@1.0.0', 'c@1.0.0', 'd@1.0.0']);
  });

  it('KU-3g: beş sabit bölüm var; Visual C++ bölümü verilen sürümü, PostgREST bölümü ekteki metni taşır', () => {
    const { metin } = lisansNotuUret({ kilitler: ikiProje(), vcSurumu: '14.52.12345', ekler: EKLER });
    for (const baslik of ['Electron ve Chromium', 'PostgreSQL', 'PostgREST', 'Microsoft Visual C++ çalışma dosyaları', 'Inter yazı tipi']) {
      expect(metin.split('\r\n'), baslik).toContain(`Bölüm: ${baslik}`);
    }
    expect(metin).toContain('LICENSE.electron.txt');
    expect(metin).toContain('LICENSES.chromium.html');
    expect(metin).toContain('resources\\postgresql');
    expect(metin).toContain('The PostgREST contributors');
    expect(metin).toContain('14.52.12345');
    for (const dll of ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll']) expect(metin).toContain(dll);
    expect(metin).toContain('SIL Open Font License 1.1');
  });

  it('KU-3h: iki koşu bayt bayt eşittir', () => {
    const kilitler = ikiProje();
    expect(uret(kilitler).metin).toBe(uret(kilitler).metin);
    expect(uret([...kilitler].reverse()).metin).toBe(uret(kilitler).metin);
  });

  it('KU-3i: metinde sürücü harfli mutlak yol yok; satır sonları CRLF', () => {
    const { metin } = uret(ikiProje());
    expect(metin).not.toMatch(/[A-Za-z]:[\\/]/);
    expect(metin.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });
});
