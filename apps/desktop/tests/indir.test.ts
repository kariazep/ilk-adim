import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  dogrulamaSorunlari,
  hedefGuvenliMi,
  ozetDosyasiniOku,
  sha256Hesapla,
  surumleriDogrula,
  type IndirmeKaydi,
} from '../arac/indir.ts';

const SURUMLER_DOSYASI = path.resolve(import.meta.dirname, '../arac/surumler.json');
const OZET = 'e45909100dd4d7309981054d5625e70612150999d106741d1c01a5443be918bf';
const BASKA_OZET = '17f595b0d8dd37473d0231417dea07c5ac9f791282ff5b017fae51ff29e5de2f';

function depodakiVeri(): { indirmeler: Array<Record<string, unknown>> } {
  return JSON.parse(fs.readFileSync(SURUMLER_DOSYASI, 'utf8')) as { indirmeler: Array<Record<string, unknown>> };
}

/** Depodaki veriyi kopyalar, ilk kaydın bir alanını değiştirir. */
function bozuk(alan: string, deger: unknown): unknown {
  const veri = depodakiVeri();
  veri.indirmeler[0][alan] = deger;
  return veri;
}

const KAYIT: IndirmeKaydi = {
  ad: 'theseus-postgresql',
  surum: '17.12.0',
  url: 'https://github.com/ornek/dosya.zip',
  ozetUrl: null,
  beklenenSha256: OZET,
  boyutBayt: 100,
  hedef: '.bin/postgresql',
};

describe('surumleriDogrula', () => {
  it('depodaki surumler.json geçer ve iki kayıt döner', () => {
    const kayitlar = surumleriDogrula(depodakiVeri());
    expect(kayitlar.map((k) => k.ad)).toEqual(['theseus-postgresql', 'postgrest']);
  });

  it('beklenenSha256 null ise hata', () => {
    expect(() => surumleriDogrula(bozuk('beklenenSha256', null))).toThrow(/beklenenSha256/);
  });

  it('63 haneli ya da büyük harfli özet hata', () => {
    expect(() => surumleriDogrula(bozuk('beklenenSha256', OZET.slice(1)))).toThrow(/beklenenSha256/);
    expect(() => surumleriDogrula(bozuk('beklenenSha256', OZET.toUpperCase()))).toThrow(/beklenenSha256/);
  });

  it('http ile başlayan ya da github dışı url hata', () => {
    expect(() => surumleriDogrula(bozuk('url', 'http://github.com/a.zip'))).toThrow(/url/);
    expect(() => surumleriDogrula(bozuk('url', 'https://ornek.com/a.zip'))).toThrow(/url/);
  });

  it('boyutBayt sıfır ya da kesirli ise hata', () => {
    expect(() => surumleriDogrula(bozuk('boyutBayt', 0))).toThrow(/boyutBayt/);
    expect(() => surumleriDogrula(bozuk('boyutBayt', 1.5))).toThrow(/boyutBayt/);
  });

  it('hedef izinli iki klasör dışında ise hata', () => {
    expect(() => surumleriDogrula(bozuk('hedef', '.bin/indirme'))).toThrow(/hedef/);
    expect(() => surumleriDogrula(bozuk('hedef', '../disari'))).toThrow(/hedef/);
  });

  it('iki addan biri eksik ya da yinelenmiş ise hata', () => {
    const eksik = depodakiVeri();
    eksik.indirmeler.pop();
    expect(() => surumleriDogrula(eksik)).toThrow(/ad/);
    const yinelenmis = depodakiVeri();
    yinelenmis.indirmeler[1] = { ...yinelenmis.indirmeler[0] };
    expect(() => surumleriDogrula(yinelenmis)).toThrow(/ad/);
  });
});

describe('ozetDosyasiniOku', () => {
  it('özet ve dosya adı satırından küçük harfli özet döner', () => {
    expect(ozetDosyasiniOku(`${OZET.toUpperCase()}  dosya.zip\n`, 'dosya.zip')).toBe(OZET);
  });

  it('baştaki BOM atlanır', () => {
    expect(ozetDosyasiniOku(`${String.fromCharCode(0xfeff)}${OZET}  dosya.zip`, 'dosya.zip')).toBe(OZET);
  });

  it('ikili işaretli ad kabul edilir', () => {
    expect(ozetDosyasiniOku(`${OZET} *dosya.zip`, 'dosya.zip')).toBe(OZET);
  });

  it('başka dosya adı hata', () => {
    expect(() => ozetDosyasiniOku(`${OZET}  baska.zip`, 'dosya.zip')).toThrow(/baska\.zip/);
  });

  it('boş metin hata', () => {
    expect(() => ozetDosyasiniOku('\n\n', 'dosya.zip')).toThrow(/boş/);
  });

  it('ilk sütun 64 haneli onaltılık değilse hata', () => {
    expect(() => ozetDosyasiniOku(`${OZET.slice(1)}x  dosya.zip`, 'dosya.zip')).toThrow(/64 haneli/);
  });
});

describe('dogrulamaSorunlari', () => {
  it('hepsi eşitse sorun yok', () => {
    expect(dogrulamaSorunlari(KAYIT, { sha256: OZET, boyut: 100 }, OZET)).toEqual([]);
  });

  it('ölçülen beklenenden farklıysa bir sorun', () => {
    expect(dogrulamaSorunlari(KAYIT, { sha256: BASKA_OZET, boyut: 100 }, BASKA_OZET)).toHaveLength(1);
  });

  it('resmî özet ölçülenden farklıysa bir sorun', () => {
    expect(dogrulamaSorunlari(KAYIT, { sha256: OZET, boyut: 100 }, BASKA_OZET)).toHaveLength(1);
  });

  it('boyut farklıysa bir sorun', () => {
    expect(dogrulamaSorunlari(KAYIT, { sha256: OZET, boyut: 99 }, OZET)).toHaveLength(1);
  });

  it('üçü birden farklıysa üç sorun', () => {
    const resmi = 'a'.repeat(64);
    expect(dogrulamaSorunlari(KAYIT, { sha256: BASKA_OZET, boyut: 99 }, resmi)).toHaveLength(3);
  });

  it('resmî özet null ise resmî karşılaştırma yapılmaz', () => {
    expect(dogrulamaSorunlari(KAYIT, { sha256: OZET, boyut: 100 }, null)).toEqual([]);
  });
});

describe('hedefGuvenliMi', () => {
  const bin = path.resolve('kok', '.bin');

  it('.bin/postgresql geçer', () => {
    expect(() => hedefGuvenliMi(bin, path.join(bin, 'postgresql'))).not.toThrow();
  });

  it('.bin kendisi, korunan klasörler ve .bin dışı hata', () => {
    expect(() => hedefGuvenliMi(bin, bin)).toThrow();
    expect(() => hedefGuvenliMi(bin, path.join(bin, 'indirme'))).toThrow();
    expect(() => hedefGuvenliMi(bin, path.join(bin, 'electron-onbellek', 'x'))).toThrow();
    expect(() => hedefGuvenliMi(bin, path.resolve(bin, '..', 'baska'))).toThrow();
  });
});

describe('sha256Hesapla', () => {
  it('abc içeriğinin özetini hesaplar', async () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'indir-test-'));
    try {
      const dosya = path.join(klasor, 'abc.txt');
      fs.writeFileSync(dosya, 'abc');
      expect(await sha256Hesapla(dosya)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    } finally {
      fs.rmSync(klasor, { recursive: true, force: true });
    }
  });
});
