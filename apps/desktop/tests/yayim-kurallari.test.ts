// Yayım hattının saf kuralları (Y8-8 kartı A2, L-1, L-2): hedef sürüm ve tür, sürüm notu bölümü, aynı sürümün varlığı,
// `latest.yml` çözümü, varlık adları ve gizli değerin gizlenmesi. Hata `Error`dır ve iletisi neden adıdır.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { gizle, hedefSurum, latestYmlCoz, surumNotu, surumVarMi, varlikAdlari } from '../arac/yayim-kurallari.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const PAKET_SURUMU = (JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')) as { version: string }).version;
const SURUM_NOTLARI = fs.readFileSync(path.join(KOK, 'surum-notlari.md'), 'utf8');

const SHA512 = 'C0vXQgI5LlLppT5t8EtvzDYN8QcN0WPcb6zLpw7TaJHdmwWEpj7XkD6VRS17Z39LMtTeOxYxVKe7OIyDACHXcQ==';
// electron-builder 26 çıktısının biçimi (yerel paketleme, 2026-12-21).
const LATEST = [
  'version: 0.9.0',
  'files:',
  '  - url: IlkAdim-Kurulum-0.9.0.exe',
  `    sha512: ${SHA512}`,
  '    size: 159916142',
  'path: IlkAdim-Kurulum-0.9.0.exe',
  `sha512: ${SHA512}`,
  "releaseDate: '2026-12-21T14:55:53.231Z'",
  '',
].join('\n');

describe('YH-2 hedefSurum', () => {
  it('deneme etiketi ve sayı ekli hâli deneme türüdür', () => {
    expect(hedefSurum('refs/tags/deneme-0.9.0', '0.9.0')).toEqual({ surum: '0.9.0', tur: 'deneme' });
    expect(hedefSurum('refs/tags/deneme-0.9.0-2', '0.9.0')).toEqual({ surum: '0.9.0', tur: 'deneme' });
    expect(hedefSurum('refs/tags/deneme-0.9.0-12', '0.9.0')).toEqual({ surum: '0.9.0', tur: 'deneme' });
  });

  it('main dalı ana türdür ve sürümü paketten alır', () => {
    expect(hedefSurum('refs/heads/main', '0.9.0')).toEqual({ surum: '0.9.0', tur: 'ana' });
  });

  it.each([
    ['refs/heads/dev', 'ref-izinsiz'],
    ['refs/tags/v0.9.0', 'ref-izinsiz'],
    ['refs/heads/deneme-0.9.0', 'ref-izinsiz'],
    ['refs/pull/3/merge', 'ref-izinsiz'],
    ['', 'ref-izinsiz'],
    ['refs/tags/deneme-0.9', 'surum-gecersiz'],
    ['refs/tags/deneme-0.9.0-', 'surum-gecersiz'],
    ['refs/tags/deneme-0.9.0-x', 'surum-gecersiz'],
    ['refs/tags/deneme-0.9.0-beta', 'surum-gecersiz'],
    ['refs/tags/deneme-v0.9.0', 'surum-gecersiz'],
  ])('izinsiz ya da biçimsiz başvuru reddedilir: %s → %s', (ref, neden) => {
    expect(() => hedefSurum(ref, '0.9.0')).toThrow(new Error(neden));
  });

  it('etiketteki sürüm paket sürümünden farklıysa etiket-surum-uyusmuyor', () => {
    expect(() => hedefSurum('refs/tags/deneme-0.9.1', '0.9.0')).toThrow(new Error('etiket-surum-uyusmuyor'));
    expect(() => hedefSurum('refs/tags/deneme-0.9.1-2', '0.9.0')).toThrow(new Error('etiket-surum-uyusmuyor'));
  });

  it('paket sürümü a.b.c değilse surum-gecersiz', () => {
    expect(() => hedefSurum('refs/heads/main', '0.9.0-beta.1')).toThrow(new Error('surum-gecersiz'));
    expect(() => hedefSurum('refs/tags/deneme-0.9.0', '0.9')).toThrow(new Error('surum-gecersiz'));
  });
});

describe('YH-2 surumNotu', () => {
  const METIN = ['# Notlar', '', '## 0.9.1', '', 'Yeni sürüm.', '', '## 0.9.0', '', '  Deneme sürümü.  ', '', ''].join('\n');

  it('başlıktan sonraki başlığa dek olan bölümü kırpılmış verir', () => {
    expect(surumNotu(METIN, '0.9.1')).toBe('Yeni sürüm.');
    expect(surumNotu(METIN, '0.9.0')).toBe('Deneme sürümü.');
    expect(surumNotu(METIN.replace(/\n/g, '\r\n'), '0.9.1')).toBe('Yeni sürüm.');
  });

  it('bölüm yoksa ya da boşsa not-yok', () => {
    expect(() => surumNotu(METIN, '0.9.2')).toThrow(new Error('not-yok'));
    expect(() => surumNotu('## 0.9.0\n\n   \n## 0.8.0\nEski.\n', '0.9.0')).toThrow(new Error('not-yok'));
    expect(() => surumNotu('## 0.9.0\n', '0.9.0')).toThrow(new Error('not-yok'));
    // Başlık tam eşleşir: `## 0.9.00` ya da `### 0.9.0` 0.9.0'ın bölümü değildir.
    expect(() => surumNotu('## 0.9.00\nBaşka.\n', '0.9.0')).toThrow(new Error('not-yok'));
    expect(() => surumNotu('### 0.9.0\nBaşka.\n', '0.9.0')).toThrow(new Error('not-yok'));
  });

  it('4 000 karakter geçer, 4 001 karakter not-uzun', () => {
    expect(surumNotu(`## 0.9.0\n${'a'.repeat(4000)}\n`, '0.9.0')).toHaveLength(4000);
    expect(() => surumNotu(`## 0.9.0\n${'a'.repeat(4001)}\n`, '0.9.0')).toThrow(new Error('not-uzun'));
  });

  it('gerçek surum-notlari.md package.json sürümü için not verir (K-Y8-33 metni)', () => {
    const not = surumNotu(SURUM_NOTLARI, PAKET_SURUMU);
    expect(not.length).toBeGreaterThan(0);
    expect(surumNotu(SURUM_NOTLARI, '0.9.0')).toBe(
      'Deneme sürümü. Kurulum ve güncelleme denemeleri için hazırlandı; okullara dağıtılmaz.',
    );
  });
});

describe('YH-2 surumVarMi', () => {
  it('yalnız v<sürüm> adlı kayıt sayılır', () => {
    expect(surumVarMi([{ tag_name: 'v0.9.0' }], '0.9.0')).toBe(true);
    expect(surumVarMi([{ tag_name: 'v0.8.0' }, { tag_name: 'v0.9.0' }], '0.9.0')).toBe(true);
    expect(surumVarMi([], '0.9.0')).toBe(false);
    expect(surumVarMi([{ tag_name: '0.9.0' }, { tag_name: 'deneme-0.9.0' }, { tag_name: 'v0.9.01' }], '0.9.0')).toBe(false);
  });
});

describe('YH-2 latestYmlCoz', () => {
  it('gerçek biçimli örneği çözer', () => {
    expect(latestYmlCoz(LATEST)).toEqual({
      surum: '0.9.0',
      dosya: 'IlkAdim-Kurulum-0.9.0.exe',
      sha512: SHA512,
      boyut: 159916142,
    });
    expect(latestYmlCoz(LATEST.replace(/\n/g, '\r\n')).boyut).toBe(159916142);
  });

  it.each([
    ['version satırı yok', LATEST.replace('version: 0.9.0\n', '')],
    ['path satırı yok', LATEST.replace('path: IlkAdim-Kurulum-0.9.0.exe\n', '')],
    ['üst düzey sha512 yok', LATEST.replace(`\nsha512: ${SHA512}`, '')],
    ['files altında size yok', LATEST.replace('    size: 159916142\n', '')],
    ['files bloğu yok', LATEST.replace(/files:\n(?: {2,}.*\n)+/, '')],
    ['size sayı değil', LATEST.replace('size: 159916142', 'size: cok')],
    ['size sıfır', LATEST.replace('size: 159916142', 'size: 0')],
    ['sürüm biçimsiz', LATEST.replace('version: 0.9.0', 'version: 0.9')],
    ['sha512 biçimsiz', LATEST.replace(`\nsha512: ${SHA512}`, '\nsha512: xyz')],
  ])('alanı eksik ya da biçimsiz örnek latest-bozuk: %s', (_ad, metin) => {
    expect(metin).not.toBe(LATEST);
    expect(() => latestYmlCoz(metin)).toThrow(new Error('latest-bozuk'));
  });
});

describe('YH-2 varlikAdlari ve gizle', () => {
  it('üç varlık adı kurucu, blockmap, latest.yml', () => {
    expect(varlikAdlari('0.9.0')).toEqual([
      'IlkAdim-Kurulum-0.9.0.exe',
      'IlkAdim-Kurulum-0.9.0.exe.blockmap',
      'latest.yml',
    ]);
  });

  it('gizle her geçişi *** yapar; boş gizli metni değiştirmez', () => {
    expect(gizle('a SAHTE-DEGER b SAHTE-DEGER', 'SAHTE-DEGER')).toBe('a *** b ***');
    expect(gizle('a b', '')).toBe('a b');
    expect(gizle('a b', undefined)).toBe('a b');
    expect(gizle('', 'SAHTE-DEGER')).toBe('');
  });
});
