// Sigorta bekçisi (Y6-3 kartı P2, G13): electron-builder.yml'deki `electronFuses` bloğu yedi sigortayı onaylı
// değerleriyle taşır. YAML paketi yok: dosya satır satır okunur. Paketlenmiş çıktının gerçek okuması lider adımıdır.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const YML = path.resolve(import.meta.dirname, '..', 'electron-builder.yml');

export const BEKLENEN_SIGORTALAR: Readonly<Record<string, 'true' | 'false'>> = {
  runAsNode: 'false',
  enableCookieEncryption: 'true',
  enableNodeOptionsEnvironmentVariable: 'false',
  enableNodeCliInspectArguments: 'false',
  enableEmbeddedAsarIntegrityValidation: 'true',
  onlyLoadAppFromAsar: 'true',
  grantFileProtocolExtraPrivileges: 'false',
};

/** `electronFuses:` başlığının altındaki girintili `ad: değer` satırlarını döndürür; blok yoksa boş nesne. */
export function sigortalariOku(metin: string): Record<string, string> {
  const sonuc: Record<string, string> = {};
  let blokGirintisi: number | null = null;
  for (const hamSatir of metin.split(/\r?\n/)) {
    const satir = hamSatir.replace(/\s+#.*$/, '');
    if (satir.trim() === '' || satir.trim().startsWith('#')) continue;
    const girinti = satir.length - satir.trimStart().length;
    if (blokGirintisi === null) {
      if (/^electronFuses:\s*$/.test(satir)) blokGirintisi = -1;
      continue;
    }
    if (blokGirintisi === -1) {
      if (girinti === 0) break;
      blokGirintisi = girinti;
    }
    if (girinti < blokGirintisi) break;
    if (girinti > blokGirintisi) continue;
    const m = /^\s*([A-Za-z0-9]+):\s*(\S+)\s*$/.exec(satir);
    if (m) sonuc[m[1]] = m[2];
  }
  return sonuc;
}

/** Beklenen değerden sapan ya da eksik her sigortanın adı. */
export function sigortaFarklari(okunan: Record<string, string>): string[] {
  return Object.entries(BEKLENEN_SIGORTALAR)
    .filter(([ad, deger]) => okunan[ad] !== deger)
    .map(([ad]) => ad);
}

const DOGRU_ORNEK = [
  'appId: x',
  'electronFuses:',
  ...Object.entries(BEKLENEN_SIGORTALAR).map(([ad, deger]) => `  ${ad}: ${deger}`),
  'asar: true',
].join('\n');

describe('sigorta-bekcisi (kural örnekleri)', () => {
  it('doğru örnekte fark yok', () => {
    expect(sigortaFarklari(sigortalariOku(DOGRU_ORNEK))).toEqual([]);
  });

  it('KIRMIZI: bir sigorta farklı değerde', () => {
    const metin = DOGRU_ORNEK.replace('runAsNode: false', 'runAsNode: true');
    expect(sigortaFarklari(sigortalariOku(metin))).toEqual(['runAsNode']);
  });

  it('KIRMIZI: bir sigorta eksik', () => {
    const metin = DOGRU_ORNEK.replace('  onlyLoadAppFromAsar: true\n', '');
    expect(sigortaFarklari(sigortalariOku(metin))).toEqual(['onlyLoadAppFromAsar']);
  });

  it('KIRMIZI: blok yok ya da sigorta blok dışında', () => {
    expect(sigortaFarklari(sigortalariOku('appId: x\nrunAsNode: false\n'))).toHaveLength(7);
    const disarida = DOGRU_ORNEK.replace('  grantFileProtocolExtraPrivileges: false', 'grantFileProtocolExtraPrivileges: false');
    expect(sigortaFarklari(sigortalariOku(disarida))).toEqual(['grantFileProtocolExtraPrivileges']);
  });

  it('KIRMIZI: daha derin girintideki satır blok değeri sayılmaz', () => {
    const metin = DOGRU_ORNEK.replace('  runAsNode: false', '  ic:\n    runAsNode: false');
    expect(sigortaFarklari(sigortalariOku(metin))).toEqual(['runAsNode']);
  });
});

describe('sigorta-bekcisi (electron-builder.yml)', () => {
  it('dosya var ve yedi sigortanın her biri onaylı değerde', () => {
    expect(fs.existsSync(YML), 'electron-builder.yml yok').toBe(true);
    const okunan = sigortalariOku(fs.readFileSync(YML, 'utf8'));
    for (const [ad, deger] of Object.entries(BEKLENEN_SIGORTALAR)) {
      expect(okunan[ad], ad).toBe(deger);
    }
  });
});
