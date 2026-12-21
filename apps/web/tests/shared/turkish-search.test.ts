import { describe, it, expect } from 'vitest';
import { trIcerir, turkishSearchVariants } from '@shared/turkish-search';

// @shared/turkish-search — Aşama 13 Görev 10: children/api.ts + lottery/
// api.ts'teki AYNI kopyaların (Aşama 12 Görev 14a'da eklendi) TEK kaynağa
// taşınması. Bu dosya fonksiyonun KENDİSİNİ doğrudan test eder; iki
// tüketicinin (fetchChildrenPage/fetchApplicationsPage) kendi or()-filtre
// testleri tests/features/children-api.test.ts + tests/features/
// lottery-api.test.ts'te DEĞİŞMEDEN kalır (taşıma davranışı BOZMADI —
// ikisi de bu modülden import ediyor, ayrı ayrı doğrulandı, bkz. task-10
// raporu).
describe('@shared/turkish-search (G10 kurtarması, tek kaynak)', () => {
  it('İ/ı ailesinden hiçbir karakter içermeyen bir terim yalnız kendisini döner (tek varyant)', () => {
    expect(turkishSearchVariants('mehmet')).toEqual(['mehmet']);
  });

  it('küçük noktalı "i" içeren terim hem kendisini hem büyük noktalı "İ" varyantını döner', () => {
    const result = turkishSearchVariants('irem');
    expect(result).toContain('irem');
    expect(result).toContain('İrem');
    expect(result).toHaveLength(2);
  });

  it('büyük noktasız "I" içeren terim hem kendisini hem küçük noktasız "ı" varyantını döner', () => {
    const result = turkishSearchVariants('ALI');
    expect(result).toContain('ALI');
    expect(result).toContain('ALı');
    expect(result).toHaveLength(2);
  });

  it('İKİ farklı i-ailesi çiftini AYNI ANDA içeren terim 2x2 kombinasyon (dört varyant) üretir', () => {
    // 'Isim': 'I' (büyük noktasız) + 'i' (küçük noktalı) ikisi birden —
    // her iki eşdeğerlik çifti de bağımsız olarak devreye girer.
    const result = turkishSearchVariants('Isim');
    expect(new Set(result)).toEqual(new Set(['Isim', 'Isİm', 'ısim', 'ısİm']));
    expect(result).toHaveLength(4);
  });

  it('boş dizeyi bozmadan tek elemanlı dizi olarak döner', () => {
    expect(turkishSearchVariants('')).toEqual(['']);
  });

  it('yalnız ç/ğ/ö/ş/ü gibi i-ailesi DIŞI Türkçe karakter içeren terimde varyant üretilmez (kapsam BİLİNÇLİ dar)', () => {
    expect(turkishSearchVariants('öğüş')).toEqual(['öğüş']);
  });

  it('dönüş dizisinde tekrar YOK (Set tabanlı tekilleştirme)', () => {
    const result = turkishSearchVariants('iIiI');
    expect(new Set(result).size).toBe(result.length);
  });
});

// G113 Dalga 1 · T10 — trIcerir: liste ve pano arama kutularının İSTEMCİ tarafı alt-dize eşleşmesi.
// Düz `toLowerCase` + `includes` Türkçe İ/ı çiftinde yanılır ("İ" küçültülünce birleşik nokta bırakır,
// "ipek" araması "İpek" kaydını bulamaz); trIcerir iki yanı `toLocaleLowerCase('tr')` ile küçültür ve
// turkishSearchVariants varyantlarının HERHANGİ biri hedefte geçiyorsa eşleşir. turkce-yerel-guard
// bekçisi src genelinde düz kalıbı yasaklar; bu dosya fonksiyonun kendisini sınar.
describe('@shared/turkish-search — trIcerir (G113 T10)', () => {
  // [kayıtta yazan ad, kullanıcının yazdığı sorgu]: noktalı İ ↔ i ve noktasız I ↔ ı çiftleri.
  const AD_CIFTLERI = [
    ['İpek', 'ipek'],
    ['Irmak', 'ırmak'],
    ['Işıl', 'ışıl'],
  ] as const;

  it.each(AD_CIFTLERI)('"%s" kaydı "%s" sorgusuyla eşleşir', (ad, sorgu) => {
    expect(trIcerir(ad, sorgu)).toBe(true);
  });

  it.each(AD_CIFTLERI)('ters yön: "%s" sorgusu "%s" kaydını bulur', (ad, sorgu) => {
    expect(trIcerir(sorgu, ad)).toBe(true);
  });

  it('sorgu boşsa true (yalnız boşluk da boş sayılır, hedef boş olsa bile)', () => {
    expect(trIcerir('Ayşe', '')).toBe(true);
    expect(trIcerir('Ayşe', '   ')).toBe(true);
    expect(trIcerir('', '')).toBe(true);
  });

  it('eşleşmeyen ad false; sorgu doluyken boş hedef de false', () => {
    expect(trIcerir('Ayşe Yılmaz', 'Mehmet')).toBe(false);
    expect(trIcerir('', 'ayşe')).toBe(false);
  });

  it('tam ad değil alt dize eşleşir ve sorgunun baş-son boşluğu kırpılır', () => {
    expect(trIcerir('Ayşe Yılmaz', 'yıl')).toBe(true);
    expect(trIcerir('Ayşe Yılmaz', '  ayşe  ')).toBe(true);
  });

  it('büyük-küçük harf farkı yok sayılır (Türkçe küçültme)', () => {
    expect(trIcerir('Mehmet Çelik', 'MEHMET')).toBe(true);
    expect(trIcerir('MEHMET ÇELİK', 'çelik')).toBe(true);
  });
});
