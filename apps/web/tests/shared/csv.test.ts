// apps/web/tests/shared/csv.test.ts — G85-A (İstemci + shared, Sonnet-B).
// packages/shared/src/csv.ts (`csvAyristir`) testleri. Saf `.test.ts` → DOM
// gerekmez, vitest `node` projesine düşer (apps/web/vite.config.ts DOM_TS
// listesine EKLENMEDİ — bekçi yalnız DOM API kullanan `.test.ts`'leri ister).
import { describe, expect, it } from 'vitest';
import { csvAyristir } from '@shared/csv';

describe('csvAyristir — ayraç seçimi', () => {
  it('noktalı virgül ayraçlı satırları böler', () => {
    expect(csvAyristir('ad;soyad\nAli;Kaya\n')).toEqual([
      ['ad', 'soyad'],
      ['Ali', 'Kaya'],
    ]);
  });

  it('virgül ayraçlı satırları böler', () => {
    expect(csvAyristir('ad,soyad\nAli,Kaya\n')).toEqual([
      ['ad', 'soyad'],
      ['Ali', 'Kaya'],
    ]);
  });

  it('sekme ayraçlı satırları böler', () => {
    expect(csvAyristir('ad\tsoyad\nAli\tKaya\n')).toEqual([
      ['ad', 'soyad'],
      ['Ali', 'Kaya'],
    ]);
  });
});

describe('csvAyristir — RFC 4180 tırnak kuralları', () => {
  it('tırnaklı alan içindeki ayraç veri sayılır (bölünmez)', () => {
    expect(csvAyristir('ad;soyad\n"Kaya;Demir";Ali\n')).toEqual([
      ['ad', 'soyad'],
      ['Kaya;Demir', 'Ali'],
    ]);
  });

  // MUTASYON HEDEFİ — `""` kaçışı bozulursa (ör. yalnız BİR `"` tüketilirse
  // ya da literal tırnak eklenmezse) bu test KIRMIZI olur.
  it('çift tırnak (""") kaçışı literal tırnağa çözülür', () => {
    expect(csvAyristir('ad;soyad\n"Ali ""Deli""";Kaya\n')).toEqual([
      ['ad', 'soyad'],
      ['Ali "Deli"', 'Kaya'],
    ]);
  });

  it('tırnak içindeki satır sonu veri sayılır (alan bölünmez)', () => {
    expect(csvAyristir('ad;soyad\n"Sokak\nNo:5";Kaya\n')).toEqual([
      ['ad', 'soyad'],
      ['Sokak\nNo:5', 'Kaya'],
    ]);
  });
});

describe('csvAyristir — BOM/satır sonu/boş satır', () => {
  it('BOM atılır, CRLF satır sonu tanınır', () => {
    expect(csvAyristir('﻿ad;soyad\r\nAli;Kaya\r\n')).toEqual([
      ['ad', 'soyad'],
      ['Ali', 'Kaya'],
    ]);
  });

  it('araya serpiştirilmiş ve sondaki boş satırlar atlanır', () => {
    expect(csvAyristir('ad\nAli\n\nKaya\n')).toEqual([['ad'], ['Ali'], ['Kaya']]);
  });

  it('tek kolonlu dosyada (ayraç YOK) her satır tek elemanlı dizi döner', () => {
    expect(csvAyristir('ad\nAli\nVeli\n')).toEqual([['ad'], ['Ali'], ['Veli']]);
  });
});
