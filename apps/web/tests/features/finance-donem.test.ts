// apps/web/tests/features/finance-donem.test.ts
// G99 Koşu B (B4) — features/finance/donem.ts SAF dönem yardımcılarının birim
// testleri. Tüm durumlar SABİT bir `bugun` ile ölçülür (yerel takvim
// bileşenleriyle kurulan `new Date(y, m, d)` — saat dilimi kayması YOK, sistem
// saati hiçbir iddiaya girmez). Modül yalnız dize üretir: tarihler 'YYYY-MM-DD'
// (api.ts ve get_finance_summary'nin p_start/p_end biçimi), özet metni
// 'GG.AA.YYYY – GG.AA.YYYY' (Excel başlığı ve ekran).
import { describe, it, expect } from 'vitest';
import {
  DONEM_SECENEKLERI,
  VARSAYILAN_DONEM,
  donemAraligi,
  donemOzeti,
  egitimYiliAraligi,
  sonOnIkiAyAraligi,
} from '../../src/features/finance/donem';
import { FINANCE_METIN } from '../../src/features/finance/messages';

const BUGUN = new Date(2026, 9, 15); // 15 Ekim 2026
const CARI_YIL = '2026-2027';

describe('DONEM_SECENEKLERI / VARSAYILAN_DONEM', () => {
  it('altı seçenek, sırası ekrandaki seçici sırasıyla AYNI', () => {
    expect(DONEM_SECENEKLERI).toHaveLength(6);
    expect(DONEM_SECENEKLERI).toEqual(['bu-ay', 'gecen-ay', 'son-3-ay', 'son-12-ay', 'egitim-yili', 'ozel']);
  });

  it("varsayılan dönem 'son-12-ay' (bugünkü ekran davranışı korunur) ve seçenekler arasında", () => {
    expect(VARSAYILAN_DONEM).toBe('son-12-ay');
    expect(DONEM_SECENEKLERI).toContain(VARSAYILAN_DONEM);
  });
});

describe('donemAraligi — sabit bugün 15 Ekim 2026', () => {
  it("'bu-ay' ayın 1'inden bugüne", () => {
    expect(donemAraligi('bu-ay', BUGUN, CARI_YIL)).toEqual({ start: '2026-10-01', end: '2026-10-15' });
  });

  it("'gecen-ay' önceki ayın 1'inden son gününe", () => {
    expect(donemAraligi('gecen-ay', BUGUN, CARI_YIL)).toEqual({ start: '2026-09-01', end: '2026-09-30' });
  });

  it("'son-3-ay' iki ay önceki ayın 1'inden bugüne (cari ay dahil üç takvim ayı)", () => {
    expect(donemAraligi('son-3-ay', BUGUN, CARI_YIL)).toEqual({ start: '2026-08-01', end: '2026-10-15' });
  });

  it("'son-12-ay' 11 ay önceki ayın 1'inden bugüne (sonOnIkiAyAraligi ile AYNI)", () => {
    expect(donemAraligi('son-12-ay', BUGUN, CARI_YIL)).toEqual({ start: '2025-11-01', end: '2026-10-15' });
    expect(donemAraligi('son-12-ay', BUGUN, CARI_YIL)).toEqual(sonOnIkiAyAraligi(BUGUN));
  });

  it("'egitim-yili' cari yıl '2026-2027' için 1 Ağustos 2026 .. 31 Temmuz 2027 (bugünden bağımsız)", () => {
    expect(donemAraligi('egitim-yili', BUGUN, CARI_YIL)).toEqual({ start: '2026-08-01', end: '2027-07-31' });
    expect(donemAraligi('egitim-yili', new Date(2027, 4, 2), CARI_YIL)).toEqual({
      start: '2026-08-01',
      end: '2027-07-31',
    });
  });

  it("'ozel' ters aralık (başlangıç > bitiş) YER DEĞİŞTİRİR", () => {
    expect(donemAraligi('ozel', BUGUN, CARI_YIL, { start: '2026-10-10', end: '2026-10-01' })).toEqual({
      start: '2026-10-01',
      end: '2026-10-10',
    });
  });

  it("'ozel' düzgün aralık aynen döner; tek günlük aralık (başlangıç = bitiş) da aynen", () => {
    expect(donemAraligi('ozel', BUGUN, CARI_YIL, { start: '2026-03-01', end: '2026-05-31' })).toEqual({
      start: '2026-03-01',
      end: '2026-05-31',
    });
    expect(donemAraligi('ozel', BUGUN, CARI_YIL, { start: '2026-04-10', end: '2026-04-10' })).toEqual({
      start: '2026-04-10',
      end: '2026-04-10',
    });
  });

  it("'ozel' aralık verilmeden son-12-ay sonucunu verir", () => {
    expect(donemAraligi('ozel', BUGUN, CARI_YIL)).toEqual({ start: '2025-11-01', end: '2026-10-15' });
  });

  it('girdi nesnelerini DEĞİŞTİRMEZ (bugun ve ozel aynı kalır)', () => {
    const bugun = new Date(2026, 9, 15);
    const ozel = { start: '2026-10-10', end: '2026-10-01' };
    donemAraligi('gecen-ay', bugun, CARI_YIL);
    donemAraligi('son-3-ay', bugun, CARI_YIL);
    donemAraligi('ozel', bugun, CARI_YIL, ozel);
    expect(bugun.getTime()).toBe(new Date(2026, 9, 15).getTime());
    expect(ozel).toEqual({ start: '2026-10-10', end: '2026-10-01' });
  });
});

describe('donemAraligi — takvim kenarları', () => {
  it("Ocak kenarı (3 Ocak 2026): 'gecen-ay' önceki yılın Aralık ayı", () => {
    expect(donemAraligi('gecen-ay', new Date(2026, 0, 3), CARI_YIL)).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });

  it("Ocak kenarı (3 Ocak 2026): 'son-3-ay' yıl sınırını aşar (Kasım 2025'in 1'i .. bugün)", () => {
    expect(donemAraligi('son-3-ay', new Date(2026, 0, 3), CARI_YIL)).toEqual({
      start: '2025-11-01',
      end: '2026-01-03',
    });
  });

  it("'gecen-ay' artık yılın Şubat'ını 29 gün sayar (10 Mart 2028)", () => {
    expect(donemAraligi('gecen-ay', new Date(2028, 2, 10), CARI_YIL)).toEqual({
      start: '2028-02-01',
      end: '2028-02-29',
    });
  });

  it("'gecen-ay' artık olmayan yılın Şubat'ını 28 gün sayar (10 Mart 2026)", () => {
    expect(donemAraligi('gecen-ay', new Date(2026, 2, 10), CARI_YIL)).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
    });
  });

  it("'bu-ay' ayın 1'inde tek günlük aralık verir (1 Ekim 2026)", () => {
    expect(donemAraligi('bu-ay', new Date(2026, 9, 1), CARI_YIL)).toEqual({ start: '2026-10-01', end: '2026-10-01' });
  });

  it("ayın 31'inde taşma YOK: 'son-3-ay' 31 Mayıs 2026 → 2026-03-01..2026-05-31", () => {
    expect(donemAraligi('son-3-ay', new Date(2026, 4, 31), CARI_YIL)).toEqual({
      start: '2026-03-01',
      end: '2026-05-31',
    });
  });
});

describe('egitimYiliAraligi', () => {
  it("'2026-2027' → 1 Ağustos 2026 .. 31 Temmuz 2027", () => {
    expect(egitimYiliAraligi('2026-2027')).toEqual({ start: '2026-08-01', end: '2027-07-31' });
  });

  it('biçim dışı cari yıl, Ağustos ÖNCESİ bugünden türetilir (1 Mart 2026 → 2025-2026)', () => {
    expect(egitimYiliAraligi('bozuk', new Date(2026, 2, 1))).toEqual({ start: '2025-08-01', end: '2026-07-31' });
  });

  it('biçim dışı cari yıl, Ağustos ve SONRASI bugünden türetilir (1 Ağustos 2026 → 2026-2027)', () => {
    expect(egitimYiliAraligi('bozuk', new Date(2026, 7, 1))).toEqual({ start: '2026-08-01', end: '2027-07-31' });
  });

  it('Temmuz sonu hâlâ önceki eğitim yılındadır (31 Temmuz 2026 → 2025-2026)', () => {
    expect(egitimYiliAraligi('', new Date(2026, 6, 31))).toEqual({ start: '2025-08-01', end: '2026-07-31' });
  });

  it("ikinci yıl birincinin ardılı değilse ('2026-2028') biçim dışı sayılır ve bugünden türetilir", () => {
    expect(egitimYiliAraligi('2026-2028', new Date(2026, 2, 1))).toEqual({ start: '2025-08-01', end: '2026-07-31' });
  });

  it("yıl biçimi dört rakam-tire-dört rakam değilse ('26-27', '2026/2027') bugünden türetilir", () => {
    expect(egitimYiliAraligi('26-27', new Date(2026, 9, 15))).toEqual({ start: '2026-08-01', end: '2027-07-31' });
    expect(egitimYiliAraligi('2026/2027', new Date(2026, 2, 1))).toEqual({ start: '2025-08-01', end: '2026-07-31' });
  });
});

describe("sonOnIkiAyAraligi — api.ts'ten taşındı, davranış AYNI", () => {
  it('15 Ekim 2026 → 2025-11-01 .. 2026-10-15', () => {
    expect(sonOnIkiAyAraligi(new Date(2026, 9, 15))).toEqual({ start: '2025-11-01', end: '2026-10-15' });
  });

  it('yıl başında (15 Ocak 2026) 11 ay geri önceki yılın Şubat ayına düşer', () => {
    expect(sonOnIkiAyAraligi(new Date(2026, 0, 15))).toEqual({ start: '2025-02-01', end: '2026-01-15' });
  });
});

describe('donemOzeti', () => {
  it("'YYYY-MM-DD' aralığı 'GG.AA.YYYY – GG.AA.YYYY' olur (U+2013, iki yanında boşluk)", () => {
    expect(donemOzeti({ start: '2026-10-01', end: '2026-10-15' })).toBe('01.10.2026 – 15.10.2026');
  });

  it('yıl sınırını aşan aralıkta gün ve ay iki haneli kalır', () => {
    expect(donemOzeti({ start: '2025-11-01', end: '2026-01-03' })).toBe('01.11.2025 – 03.01.2026');
  });
});

describe('FINANCE_METIN.donem — dönem seçici metinleri', () => {
  it('etiket sözlüğü DONEM_SECENEKLERI ile AYNI anahtar kümesidir ve her etiket dolu', () => {
    expect(Object.keys(FINANCE_METIN.donem.secenekler).sort()).toEqual([...DONEM_SECENEKLERI].sort());
    for (const secim of DONEM_SECENEKLERI) {
      expect(FINANCE_METIN.donem.secenekler[secim].length).toBeGreaterThan(0);
    }
  });
});
