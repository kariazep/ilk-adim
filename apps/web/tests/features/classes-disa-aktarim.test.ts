// apps/web/tests/features/classes-disa-aktarim.test.ts
// G109 T10 — sınıf listesinin "Dışa aktar" tanımı (features/classes/disa-aktarim.ts): sütun
// başlıkları ve tipleri, hücre değerleri, kişisel veri sınırı (veli telefonu hiçbir sütunda
// yok), süzgeç özeti, belge adı türetimi, PDF özeti ve tüm sayfaları okuyan satır kaynağı.
// Yalnız sayfalayıcı (`fetchChildrenPage`) taklit edilir; sütunlar ve tanım gerçektir. Saf
// `.test.ts` olduğundan `node` ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/features/children/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/children/api')>()),
  fetchChildrenPage: vi.fn(),
}));

import { childAge, fetchChildrenPage } from '../../src/features/children/api';
import type { ChildCursor, ChildRow } from '../../src/features/children/api';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import type { ClassSummary } from '../../src/features/classes/api';
import { CLASSES_METIN } from '../../src/features/classes/messages';
import {
  sinifFiltreOzeti,
  sinifKolonlari,
  sinifTanimiOlustur,
  type SinifTanimArgs,
} from '../../src/features/classes/disa-aktarim';

const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

function sinif(ek: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: '3-4 yaş',
    capacity: 15,
    academicYear: '2026-2027',
    shift: 'sabah',
    colorIndex: 1,
    childCount: 10,
    teachers: [],
    ...ek,
  };
}

function cocuk(ek: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-03-15',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    primaryGuardian: { fullName: 'Ayşe Aydın', phone: '05551234567' },
    createdAt: '2026-01-01T00:00:00.000Z',
    ...ek,
  };
}

function tanimArgs(ek: Partial<SinifTanimArgs> = {}): SinifTanimArgs {
  return {
    orgId: 'org-1',
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    sinif: sinif(),
    ...ek,
  };
}

beforeEach(() => {
  mockedFetchChildrenPage.mockReset();
});

describe('sinifKolonlari', () => {
  it('başlıklar CLASSES_METIN.disaAktar.kolonlar sırasıyla, tipler metin · tarih · sayi · metin · metin', () => {
    const kolonlar = sinifKolonlari();

    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(CLASSES_METIN.disaAktar.kolonlar));
    expect(kolonlar.map((k) => k.baslik)).toEqual(['Ad Soyad', 'Doğum Tarihi', 'Yaş', 'Durum', 'Birincil Veli']);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'tarih', 'sayi', 'metin', 'metin']);
  });

  it('hücre değerleri: ad soyad, doğum tarihi (Date), yaş, durum etiketi, birincil veli adı', () => {
    const [ad, dogum, yas, durum, veli] = sinifKolonlari();
    const satir = cocuk();

    expect(ad.deger(satir)).toBe('Zeynep Aydın');
    const dogumDegeri = dogum.deger(satir);
    expect(dogumDegeri instanceof Date).toBe(true);
    expect((dogumDegeri as Date).getTime()).toBe(new Date('2020-03-15').getTime());
    expect(yas.deger(satir)).toBe(childAge('2020-03-15'));
    expect(durum.deger(satir)).toBe(CHILDREN_METIN.durum.active);
    expect(durum.deger(cocuk({ status: 'on_leave' }))).toBe(CHILDREN_METIN.durum.on_leave);
    expect(veli.deger(satir)).toBe('Ayşe Aydın');
  });

  it('birincil veli yoksa "Veli yok" yazılır', () => {
    const veli = sinifKolonlari()[4];

    expect(veli.deger(cocuk({ primaryGuardian: null }))).toBe(CHILDREN_METIN.liste.veliYok);
    expect(veli.deger(cocuk({ primaryGuardian: null }))).toBe('Veli yok');
  });

  it('kişisel veri sınırı: veli telefonu hiçbir sütunda yer almaz (telefonlu satırda da)', () => {
    const telefonlu = cocuk({ primaryGuardian: { fullName: 'Ayşe Aydın', phone: '05551234567' } });
    const kolonlar = sinifKolonlari();

    expect(kolonlar.every((k) => !String(k.deger(telefonlu)).includes('05551234567'))).toBe(true);
    expect(kolonlar.every((k) => !String(k.deger(telefonlu)).includes('5551234567'))).toBe(true);
    // Başlıkta da telefon / e-posta sütunu yok.
    expect(kolonlar.some((k) => /telefon|e-posta/i.test(k.baslik))).toBe(false);
  });
});

describe('sinifFiltreOzeti', () => {
  it('eğitim yılı ve sabah grubu sınıf formunun sözcükleriyle yazılır: "Eğitim yılı: 2026-2027 · Grup: Sabah Grubu"', () => {
    expect(sinifFiltreOzeti(sinif({ academicYear: '2026-2027', shift: 'sabah' }))).toBe(
      'Eğitim yılı: 2026-2027 · Grup: Sabah Grubu',
    );
  });

  it('öğle grubu "Öğle Grubu" olarak yazılır', () => {
    expect(sinifFiltreOzeti(sinif({ academicYear: '2026-2027', shift: 'ogle' }))).toBe(
      'Eğitim yılı: 2026-2027 · Grup: Öğle Grubu',
    );
  });

  it('grup yoksa yalnız eğitim yılı; ikisi de yoksa null; yalnız grup varsa yalnız o', () => {
    expect(sinifFiltreOzeti(sinif({ academicYear: '2026-2027', shift: null }))).toBe('Eğitim yılı: 2026-2027');
    expect(sinifFiltreOzeti(sinif({ academicYear: '', shift: null }))).toBeNull();
    expect(sinifFiltreOzeti(sinif({ academicYear: '', shift: 'sabah' }))).toBe('Grup: Sabah Grubu');
  });
});

describe('sinifTanimiOlustur', () => {
  it('belge adı ve dosya adı gövdesi sınıf adından türer; okul, logo, kampüs ve süzgeç özeti tanıma geçer', () => {
    const papatya = sinif({ name: 'Papatya', academicYear: '2026-2027', shift: 'ogle' });
    const tanim = sinifTanimiOlustur(
      tanimArgs({ sinif: papatya, logoUrl: 'https://ornek.test/logo.png', kampusEtiketi: 'Merkez' }),
    );

    expect(tanim.belgeAdi).toBe('Sınıf Listesi — Papatya');
    expect(tanim.dosyaAdiGovdesi).toBe('sinif-listesi-papatya');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBe('https://ornek.test/logo.png');
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.filtreOzeti).toBe(sinifFiltreOzeti(papatya));
    expect(tanim.filtreOzeti).toBe('Eğitim yılı: 2026-2027 · Grup: Öğle Grubu');
    expect(tanim.kolonlar).toHaveLength(5);
  });

  it('Türkçe karakterli sınıf adı dosya adı gövdesinde sadeleşir', () => {
    const tanim = sinifTanimiOlustur(tanimArgs({ sinif: sinif({ name: 'Güneş Işığı' }) }));

    expect(tanim.belgeAdi).toBe('Sınıf Listesi — Güneş Işığı');
    expect(tanim.dosyaAdiGovdesi).toBe('sinif-listesi-gunes-isigi');
  });

  it('satirlariGetir iki sayfa okur: ilk çağrı imleçsiz, ikincisi ilk sayfanın imleciyle; satırlar birleşir, kirpildi false', async () => {
    const a = cocuk({ id: 'child-1' });
    const b = cocuk({ id: 'child-2', firstName: 'Elif' });
    const imlec: ChildCursor = { createdAt: '2026-01-01T00:00:00.000Z', id: 'child-1' };
    mockedFetchChildrenPage
      .mockResolvedValueOnce({ rows: [a], nextCursor: imlec })
      .mockResolvedValueOnce({ rows: [b], nextCursor: null });
    const tanim = sinifTanimiOlustur(tanimArgs());

    const sonuc = await tanim.satirlariGetir();

    const suzgec = { search: '', classId: 'class-1', status: null };
    expect(mockedFetchChildrenPage).toHaveBeenCalledTimes(2);
    expect(mockedFetchChildrenPage).toHaveBeenNthCalledWith(1, 'org-1', suzgec, null);
    expect(mockedFetchChildrenPage).toHaveBeenNthCalledWith(2, 'org-1', suzgec, imlec);
    expect(sonuc).toEqual({ satirlar: [a, b], kirpildi: false });
  });

  it('ozetOlustur: mevcut öğrenci sayısı ve kapasite; kapasite yoksa "—"', () => {
    const a = cocuk({ id: 'child-1' });
    const b = cocuk({ id: 'child-2' });

    expect(sinifTanimiOlustur(tanimArgs()).ozetOlustur?.([a, b])).toEqual([
      { etiket: 'Mevcut', deger: '2' },
      { etiket: 'Kapasite', deger: '15' },
    ]);
    expect(sinifTanimiOlustur(tanimArgs({ sinif: sinif({ capacity: null }) })).ozetOlustur?.([a, b])).toEqual([
      { etiket: 'Mevcut', deger: '2' },
      { etiket: 'Kapasite', deger: '—' },
    ]);
    expect(sinifTanimiOlustur(tanimArgs()).ozetOlustur?.([])).toEqual([
      { etiket: CLASSES_METIN.disaAktar.ozet.mevcut, deger: '0' },
      { etiket: CLASSES_METIN.disaAktar.ozet.kapasite, deger: '15' },
    ]);
  });
});
