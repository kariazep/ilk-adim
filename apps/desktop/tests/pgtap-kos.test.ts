// Gömülü pgTAP koşucusunun saf işlevleri (Y6-2 kartı P4 "Birim testler", G14): TAP ayrıştırma ve kırık dosya
// tanımı, karar işlevi, argüman çözümü, test dosyası listesi. Küme kurulmaz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  argumanlariCoz,
  cikisKodunuBelirle,
  dosyaDegerlendir,
  hataSatirlariniSuz,
  ozetle,
  sonSatir,
  tapAyristir,
  testDosyalariniBul,
} from '../arac/pgtap-kos.ts';

const temiz = (stdout: string, cikisKodu = 0, stderr = '') => ({ cikisKodu, stdout, stderr });

describe('tapAyristir', () => {
  it('plan satırını ve ok sayısını okur; komut etiketleri ve başka satırlar sayılmaz', () => {
    const tap = tapAyristir(['BEGIN', '1..3', 'ok 1 - bir', 'ok 2 - iki', 'INSERT 0 1', 'ok 3', 'ROLLBACK'].join('\n'));
    expect(tap).toEqual({ plan: 3, ok: 3, notOk: 0, basarisizlar: [] });
  });

  it('not ok satırını ve ardından gelen tanı satırlarını toplar; özet tanısı alınmaz', () => {
    const tap = tapAyristir(
      ['1..2', 'ok 1 - a', 'not ok 2 - b', '# Failed test 2: "b"', '#   have: 1', '# Looks like you failed 1 test of 2'].join(
        '\n',
      ),
    );
    expect(tap.plan).toBe(2);
    expect(tap.ok).toBe(1);
    expect(tap.notOk).toBe(1);
    expect(tap.basarisizlar).toEqual([{ no: 2, aciklama: 'b', tani: ['Failed test 2: "b"', '  have: 1'] }]);
  });

  it('CRLF satır sonlu çıktıyı da ayrıştırır', () => {
    expect(tapAyristir('1..1\r\nok 1 - a\r\n')).toEqual({ plan: 1, ok: 1, notOk: 0, basarisizlar: [] });
  });
});

describe('dosyaDegerlendir — kırık dosya tanımı', () => {
  it('plan = koşan, not ok yok, psql 0 → kırık değil', () => {
    const kayit = dosyaDegerlendir('a.sql', temiz('1..2\nok 1\nok 2'));
    expect(kayit.kirik).toBe(false);
    expect(kayit.neden).toBeNull();
  });

  it('en az bir not ok → kırık', () => {
    const kayit = dosyaDegerlendir('a.sql', temiz('1..2\nok 1\nnot ok 2 - b'));
    expect(kayit.kirik).toBe(true);
    expect(kayit.notOk).toBe(1);
  });

  it('plansız çıktı → kırık', () => {
    const kayit = dosyaDegerlendir('a.sql', temiz('ok 1\nok 2'));
    expect(kayit.kirik).toBe(true);
    expect(kayit.neden).toMatch(/plan satırı yok/);
  });

  it('plan ≠ koşan iddia sayısı → kırık', () => {
    const kayit = dosyaDegerlendir('a.sql', temiz('1..3\nok 1\nok 2'));
    expect(kayit.kirik).toBe(true);
    expect(kayit.neden).toMatch(/plan 3.*koşan 2/);
  });

  it('psql çıkışı ≠ 0 → kırık; NOTICE satırları ayıklanmış hata metni saklanır', () => {
    const stderr = [
      'psql:<stdin>:3: NOTICE:  extension "pgtap" already exists, skipping',
      'psql:<stdin>:9: ERROR:  relation "yok" does not exist',
    ].join('\n');
    const kayit = dosyaDegerlendir('a.sql', temiz('1..2\nok 1\nok 2', 3, stderr));
    expect(kayit.kirik).toBe(true);
    expect(kayit.neden).toMatch(/psql çıkış 3/);
    expect(kayit.hata).toContain('relation "yok" does not exist');
    expect(kayit.hata).not.toContain('NOTICE');
  });
});

describe('hataSatirlariniSuz', () => {
  it('NOTICE ve devam satırlarını ve boş satırları atar, kalanı sırasıyla döner', () => {
    const metin = ['NOTICE:  x', 'DETAIL:  y', '', 'ERROR:  z', 'CONTEXT:  w'].join('\n');
    expect(hataSatirlariniSuz(metin)).toBe('ERROR:  z\nCONTEXT:  w');
  });
});

describe('ozetle, sonSatir ve cikisKodunuBelirle', () => {
  const kayitlar = [
    dosyaDegerlendir('a.sql', temiz('1..2\nok 1\nok 2')),
    dosyaDegerlendir('b.sql', temiz('1..3\nok 1\nok 2\nok 3')),
  ];
  const ozet = ozetle(kayitlar);

  it('toplamlar dosyalardan sayılır', () => {
    expect(ozet).toEqual({ dosya: 2, kirilan: 0, toplam: 5, gecen: 5, basarisiz: 0 });
    expect(sonSatir(ozet, false)).toBe('PGTAP dosya=2 kirilan=0 toplam=5 gecen=5 basarisiz=0 veriDegisti=0');
  });

  it('sayılar beklenenle tam tutarsa 0', () => {
    expect(cikisKodunuBelirle(ozet, false, { dosya: 2, iddia: 5 })).toBe(0);
  });

  it('dosya ya da iddia sayısı beklenenle tutmazsa 1', () => {
    expect(cikisKodunuBelirle(ozet, false, { dosya: 3, iddia: 5 })).toBe(1);
    expect(cikisKodunuBelirle(ozet, false, { dosya: 2, iddia: 4 })).toBe(1);
    expect(cikisKodunuBelirle(ozet, false, { dosya: 2, iddia: 6 })).toBe(1);
  });

  it('kırık dosya, başarısız iddia ya da veri değişimi varsa sayılar tutsa da 1', () => {
    const kirikli = ozetle([...kayitlar, dosyaDegerlendir('c.sql', temiz('1..1\nnot ok 1'))]);
    expect(kirikli.kirilan).toBe(1);
    expect(kirikli.basarisiz).toBe(1);
    expect(cikisKodunuBelirle(kirikli, false, { dosya: 3, iddia: 6 })).toBe(1);
    expect(cikisKodunuBelirle(ozet, true, { dosya: 2, iddia: 5 })).toBe(1);
    expect(sonSatir(ozet, true)).toMatch(/veriDegisti=1$/);
  });

  it('tek dosya kipinde (beklenen yok) yalnız kırık / başarısız / veri değişimi belirler', () => {
    expect(cikisKodunuBelirle(ozet, false, null)).toBe(0);
    expect(cikisKodunuBelirle(ozet, true, null)).toBe(1);
  });
});

describe('argumanlariCoz', () => {
  it('argümansız tam koşu reddedilir', () => {
    expect(argumanlariCoz([])).toHaveProperty('hata');
  });

  it('beklenenlerden biri eksikse reddedilir', () => {
    expect(argumanlariCoz(['--beklenen-dosya', '116'])).toHaveProperty('hata');
    expect(argumanlariCoz(['--beklenen-iddia', '4952'])).toHaveProperty('hata');
  });

  it('sayı olmayan, negatif ya da boş beklenen reddedilir', () => {
    expect(argumanlariCoz(['--beklenen-dosya', 'x', '--beklenen-iddia', '4952'])).toHaveProperty('hata');
    expect(argumanlariCoz(['--beklenen-dosya', '-1', '--beklenen-iddia', '4952'])).toHaveProperty('hata');
    expect(argumanlariCoz(['--beklenen-dosya', '116', '--beklenen-iddia'])).toHaveProperty('hata');
  });

  it('bilinmeyen argüman ve --dosya ile beklenenin birlikte verilmesi reddedilir', () => {
    expect(argumanlariCoz(['--hepsi'])).toHaveProperty('hata');
    expect(argumanlariCoz(['--dosya', 'a.sql', '--beklenen-dosya', '1', '--beklenen-iddia', '1'])).toHaveProperty('hata');
  });

  it('iki beklenen verilince tam koşu', () => {
    expect(argumanlariCoz(['--beklenen-iddia', '4952', '--beklenen-dosya', '116'])).toEqual({
      tur: 'tam',
      beklenen: { dosya: 116, iddia: 4952 },
    });
  });

  it('--dosya tek dosya koşar, beklenen istemez', () => {
    expect(argumanlariCoz(['--dosya', '02_domain_core.sql'])).toEqual({ tur: 'tek', dosya: '02_domain_core.sql' });
  });
});

describe('testDosyalariniBul', () => {
  let dizin: string | null = null;
  afterEach(() => {
    if (dizin !== null) fs.rmSync(dizin, { recursive: true, force: true });
    dizin = null;
  });

  it('alt klasörler dahil bütün .sql dosyaları, ada göre sayısal sırayla, / ayraçlı göreli adla', () => {
    dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'pgtap-kos-birim-'));
    fs.mkdirSync(path.join(dizin, 'alt'));
    for (const ad of ['10_b.sql', '2_a.sql', 'not.txt', path.join('alt', '1_c.sql')]) {
      fs.writeFileSync(path.join(dizin, ad), '');
    }
    expect(testDosyalariniBul(dizin)).toEqual(['2_a.sql', '10_b.sql', 'alt/1_c.sql']);
  });

  it('gerçek supabase/tests: database alt klasörü ve kökteki veli_portali.sql birlikte', () => {
    const adlar = testDosyalariniBul();
    expect(adlar).toContain('veli_portali.sql');
    expect(adlar.some((ad) => ad.startsWith('database/'))).toBe(true);
    expect(adlar.every((ad) => ad.endsWith('.sql'))).toBe(true);
  });
});
