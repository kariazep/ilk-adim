// Göç koşucusunun saf parçaları — birim testleri (Y6-2 kartı A8, G9). Sunucu başlatılmaz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  bekleyenleriHesapla,
  GocHatasi,
  gocDosyalari,
  metniHazirla,
  veritabaniniHazirla,
} from '../src/cekirdek/goc.ts';
import { geciciKok } from './yardimci/gecici-kok.ts';

const temizlenecek: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (temizlenecek.length > 0) await temizlenecek.pop()?.();
});

function geciciKlasor(dosyalar: string[]): string {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-test-'));
  temizlenecek.push(() => fs.promises.rm(klasor, { recursive: true, force: true }));
  for (const ad of dosyalar) fs.writeFileSync(path.join(klasor, ad), 'select 1;\n', 'utf8');
  return klasor;
}

function yakala(is: () => unknown): unknown {
  try {
    is();
  } catch (hata) {
    return hata;
  }
  return null;
}

describe('metniHazirla (G9)', () => {
  it('CRLF satır sonlarını LF yapar', () => {
    expect(metniHazirla('a\r\nb\r\n')).toBe('a\nb\n');
  });

  it('baştaki BOM atılır, ortadaki U+FEFF kalır', () => {
    expect(metniHazirla('﻿select 1;\r\n')).toBe('select 1;\n');
    expect(metniHazirla('a﻿b')).toBe('a﻿b');
  });

  it('LF ile eşleşmeyen tek \\r karakterine dokunmaz', () => {
    expect(metniHazirla('a\rb\r\nc\r')).toBe('a\rb\nc\r');
  });
});

describe('gocDosyalari', () => {
  it('dosyaları damga sırasıyla döner; .sql olmayanlar ve alt klasörler sayılmaz', () => {
    const klasor = geciciKlasor([
      '20990101000003_uc.sql',
      '20990101000001_bir.sql',
      '20990101000002_iki.sql',
      'BENIOKU.md',
    ]);
    fs.mkdirSync(path.join(klasor, 'alt.sql'));
    const liste = gocDosyalari(klasor);
    expect(liste.map((d) => d.ad)).toEqual([
      '20990101000001_bir.sql',
      '20990101000002_iki.sql',
      '20990101000003_uc.sql',
    ]);
    expect(liste[0]).toEqual({ ad: '20990101000001_bir.sql', surum: '20990101000001', isim: 'bir' });
  });

  it.each(['2099010100001_kisa_damga.sql', 'ad_yok.sql', '20990101000004_buyuk.SQL', '20990101000005_.sql'])(
    'kalıba uymayan %s → GocHatasi, dosya adı hatada',
    (ad) => {
      const klasor = geciciKlasor(['20990101000001_bir.sql', ad]);
      const hata = yakala(() => gocDosyalari(klasor));
      expect(hata).toBeInstanceOf(GocHatasi);
      expect((hata as GocHatasi).dosya).toBe(ad);
    },
  );

  it('klasör yoksa GocHatasi', () => {
    const hata = yakala(() => gocDosyalari(path.join(os.tmpdir(), 'ilkadim-olmayan-goc-klasoru')));
    expect(hata).toBeInstanceOf(GocHatasi);
  });
});

describe('bekleyenleriHesapla', () => {
  const dosyalar = [
    { ad: '20990101000001_bir.sql', surum: '20990101000001', isim: 'bir' },
    { ad: '20990101000002_iki.sql', surum: '20990101000002', isim: 'iki' },
    { ad: '20990101000003_uc.sql', surum: '20990101000003', isim: 'uc' },
  ];

  it('kayıtlı sürümler atlanır, kayıtsızlar sırasını koruyarak bekler', () => {
    const { bekleyen, atlanan } = bekleyenleriHesapla(dosyalar, ['20990101000002']);
    expect(bekleyen.map((d) => d.surum)).toEqual(['20990101000001', '20990101000003']);
    expect(atlanan).toBe(1);
  });

  it('hiç kayıt yoksa hepsi bekler; hepsi kayıtlıysa hiçbiri', () => {
    expect(bekleyenleriHesapla(dosyalar, []).bekleyen).toHaveLength(3);
    const hepsi = bekleyenleriHesapla(dosyalar, dosyalar.map((d) => d.surum));
    expect(hepsi.bekleyen).toEqual([]);
    expect(hepsi.atlanan).toBe(3);
  });

  it('kayıtlı sürümün dosyası klasörde yoksa GocHatasi (veritabanı bu uygulamadan yeni)', () => {
    const hata = yakala(() => bekleyenleriHesapla(dosyalar.slice(0, 2), ['20990101000001', '20990101000003']));
    expect(hata).toBeInstanceOf(GocHatasi);
    expect((hata as GocHatasi).dosya).toBe('20990101000003');
  });
});

describe('veritabaniniHazirla — sunucuya varmadan reddedilen girdiler', () => {
  it('kalıba uymayan .sql varsa GocHatasi ve veri kökünde hiçbir şey oluşmaz', async () => {
    const kok = await geciciKok();
    temizlenecek.push(kok.temizle);
    const gocDizini = geciciKlasor(['20990101000001_bir.sql', 'bozuk-ad.sql']);
    const hata = await veritabaniniHazirla({ yollar: { ...kok.yollar, gocDizini }, sirlar: kok.sirlar }).catch(
      (h: unknown) => h,
    );
    expect(hata).toBeInstanceOf(GocHatasi);
    expect((hata as GocHatasi).dosya).toBe('bozuk-ad.sql');
    expect(fs.readdirSync(kok.yollar.veriKoku)).toEqual([]);
  });
});
