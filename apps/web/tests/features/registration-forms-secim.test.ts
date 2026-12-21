// apps/web/tests/features/registration-forms-secim.test.ts
// G46 Dalga B (Görev B2) — `features/registration-forms/secim.ts` (saf seçim
// yardımcıları: anneBabaSec, ucuncuSahisSec, imzaSahibiSec) ve
// `features/registration-forms/sozlesme-metin.ts` (saf metin yardımcıları:
// sozlesmeMaddeleri, maddeSayisi, ekMaddeler, tutarGecerliMi,
// elleAlanSatirlari) için birim testleri. Kaynak: docs/superpowers/plans/
// 2026-09-12-g46-belge-uretimi.md, Görev B2 Adım 3 + spec
// EK-1 eşlemesi (docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md
// "EK-1 alan eşlemesi (sistem → form)" başlığı altındaki yakınlık notu).
import { describe, it, expect } from 'vitest';
import type { KayitFormuCocuk, KayitFormuTeslimYetkilisi, KayitFormuVeli } from '../../src/features/registration-forms/api';
import { anneBabaSec, imzaSahibiSec, ucuncuSahisSec } from '../../src/features/registration-forms/secim';
import { BOS_ALAN, REGISTRATION_FORMS_METIN, yakinlikEtiketi } from '../../src/features/registration-forms/messages';
import {
  BOS_ELLE_ALANLAR,
  ekMaddeler,
  elleAlanSatirlari,
  maddeSayisi,
  sozlesmeMaddeleri,
  tutarGecerliMi,
  type SozlesmeElleAlanlar,
} from '../../src/features/registration-forms/sozlesme-metin';

function veli(overrides: Partial<KayitFormuVeli> = {}): KayitFormuVeli {
  return {
    id: 'v-1',
    adSoyad: 'Ayşe Demir',
    yakinlik: 'anne',
    birincil: false,
    yasalTemsilci: false,
    acilSira: null,
    telefon: '0555',
    eposta: null,
    adres: null,
    meslek: null,
    ...overrides,
  };
}

function cocukFixture(veliler: KayitFormuVeli[], teslimYetkilileri: KayitFormuTeslimYetkilisi[] = []): KayitFormuCocuk {
  return {
    id: 'c-1',
    ad: 'Elif',
    soyad: 'Demir',
    dogumTarihi: '2022-04-12',
    cinsiyet: null,
    sinif: null,
    kayitTarihi: '2026-09-01',
    gelisDonus: 'aile',
    servisGuzergahi: null,
    ozelEgitim: false,
    veliler,
    teslimYetkilileri,
    kardesler: [],
  };
}

describe('anneBabaSec', () => {
  it('anne ve babayı yakinlik alanına göre bulur', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne' });
    const baba = veli({ id: 'v-baba', yakinlik: 'baba' });
    expect(anneBabaSec([anne, baba])).toEqual({ anne, baba });
  });

  it('vasi anne sayılmaz — anne ve baba null döner', () => {
    const vasi = veli({ id: 'v-vasi', yakinlik: 'vasi' });
    expect(anneBabaSec([vasi])).toEqual({ anne: null, baba: null });
  });
});

describe('ucuncuSahisSec', () => {
  it('anne/baba dışı yasal temsilci varsa onu döner', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne' });
    const baba = veli({ id: 'v-baba', yakinlik: 'baba' });
    const vasi = veli({ id: 'v-vasi', yakinlik: 'vasi', yasalTemsilci: true, telefon: '0533', adres: 'Adres X' });
    const cocuk = cocukFixture([anne, baba, vasi]);

    expect(ucuncuSahisSec(cocuk)).toEqual({
      ad: vasi.adSoyad,
      yakinlik: yakinlikEtiketi('vasi'),
      telefon: '0533',
      adres: 'Adres X',
    });
  });

  it('yasal temsilci yoksa, yalnız acil kişiler arasından en küçük acilSira seçilir', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne' });
    const baba = veli({ id: 'v-baba', yakinlik: 'baba' });
    const dede = veli({ id: 'v-dede', yakinlik: 'dede', acilSira: 2, telefon: '0511' });
    const anneanne = veli({ id: 'v-anneanne', yakinlik: 'anneanne', acilSira: 1, telefon: '0512', adres: 'Adres Y' });
    const cocuk = cocukFixture([anne, baba, dede, anneanne]);

    expect(ucuncuSahisSec(cocuk)).toEqual({
      ad: anneanne.adSoyad,
      yakinlik: yakinlikEtiketi('anneanne'),
      telefon: '0512',
      adres: 'Adres Y',
    });
  });

  it('anne/baba dışında veli yoksa ilk onaylı teslim yetkilisi döner', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne' });
    const teslim1 = { ad: 'Komşu Ayşe', yakinlik: 'komsu', telefon: '0599' };
    const teslim2 = { ad: 'Komşu Ali', yakinlik: 'komsu', telefon: '0598' };
    const cocuk = cocukFixture([anne], [teslim1, teslim2]);

    expect(ucuncuSahisSec(cocuk)).toEqual({ ad: teslim1.ad, yakinlik: teslim1.yakinlik, telefon: teslim1.telefon, adres: null });
  });

  it('hiçbir aday yoksa null döner', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne' });
    const cocuk = cocukFixture([anne], []);

    expect(ucuncuSahisSec(cocuk)).toBeNull();
  });

  it('anne/baba acilSira taşısa bile ÜÇÜNCÜ ŞAHIS OLMAZ', () => {
    const anne = veli({ id: 'v-anne', yakinlik: 'anne', acilSira: 1 });
    const baba = veli({ id: 'v-baba', yakinlik: 'baba', acilSira: 2 });
    const cocuk = cocukFixture([anne, baba], []);

    expect(ucuncuSahisSec(cocuk)).toBeNull();
  });
});

describe('imzaSahibiSec', () => {
  it('birincil veliyi önceliklendirir', () => {
    const a = veli({ id: 'v-a', birincil: false });
    const b = veli({ id: 'v-b', birincil: true });
    expect(imzaSahibiSec([a, b])).toBe(b);
  });

  it('birincil yoksa yasal temsilciyi seçer', () => {
    const a = veli({ id: 'v-a' });
    const b = veli({ id: 'v-b', yasalTemsilci: true });
    expect(imzaSahibiSec([a, b])).toBe(b);
  });

  it('birincil ve yasal temsilci yoksa ilk veliyi seçer', () => {
    const a = veli({ id: 'v-a' });
    const b = veli({ id: 'v-b' });
    expect(imzaSahibiSec([a, b])).toBe(a);
  });

  it('veli yoksa null döner', () => {
    expect(imzaSahibiSec([])).toBeNull();
  });
});

describe('sozlesmeMaddeleri', () => {
  it('21 madde üretir; ilk madde il/eğitim yılı/aylık katkı payını içerir; ek maddeler 20/21 numaralanır', () => {
    const sonuc = sozlesmeMaddeleri({ il: 'Ankara', egitimYili: '2026-2027', aylik: '5000.00', ekMaddeler: ['A', 'B'] });

    expect(sonuc).toHaveLength(21);
    expect(sonuc[0]).toContain('Ankara');
    expect(sonuc[0]).toContain('2026/2027');
    expect(sonuc[0]).toContain('5.000,00');
    expect(sonuc[19]).toBe('20-A');
    expect(sonuc[20]).toBe('21-B');
  });

  it('il boşsa (null) BOS_ALAN kullanılır', () => {
    const sonuc = sozlesmeMaddeleri({ il: null, egitimYili: '2026-2027', aylik: null, ekMaddeler: [] });

    expect(sonuc[0]).toContain(BOS_ALAN);
  });
});

describe('maddeSayisi', () => {
  it('19 resmî madde + ek madde sayısını toplar', () => {
    expect(maddeSayisi(2)).toBe(21);
  });
});

describe('ekMaddeler', () => {
  it('boş satırları eler, kırpar, CRLF/LF karışık girdiyi böler', () => {
    expect(ekMaddeler('a\n\n b \r\n')).toEqual(['a', 'b']);
  });
});

describe('tutarGecerliMi', () => {
  it('boş, tam sayı ve tek/çift ondalıklı tutarları kabul eder; harf içeren ve nokta-binlik ayraçlı tutarı reddeder', () => {
    expect(tutarGecerliMi('')).toBe(true);
    expect(tutarGecerliMi('1500')).toBe(true);
    expect(tutarGecerliMi('1500,5')).toBe(true);
    expect(tutarGecerliMi('15a')).toBe(false);
    expect(tutarGecerliMi('1.234.567')).toBe(false);
  });
});

describe('elleAlanSatirlari', () => {
  // Düzeltme Turu 1 (Bulgu 2) — G89-A K5: "Ödeme planı" artık MODELDEN
  // gelir (plan satırı + `ucret.duzeltmeler`), eski elle indirim/yemek/
  // servis alanları KALKTI. `SozlesmeElleAlanlar` tek alana (`ekNot`) indi
  // — fikstür ve beklenen çıktı yeni şekle taşındı (sozlesme-metin.ts
  // dosya başı yorumu, `elleAlanSatirlari` yalnız ek not satırı döner).
  it('ek not doluysa kırpılmış metinle tek satır döner', () => {
    const E = REGISTRATION_FORMS_METIN.sozlesme.elle;
    const alanlar: SozlesmeElleAlanlar = { ...BOS_ELLE_ALANLAR, ekNot: 'Kardeş indirimi' };

    expect(elleAlanSatirlari(alanlar)).toEqual([{ etiket: E.ekNot, deger: 'Kardeş indirimi' }]);
  });

  it('ek not boş/yalnız boşluksa hiç satır dönmez', () => {
    expect(elleAlanSatirlari(BOS_ELLE_ALANLAR)).toEqual([]);
    expect(elleAlanSatirlari({ ekNot: '   ' })).toEqual([]);
  });
});
