// apps/web/tests/features/children/disa-aktarim.test.ts
// G109 T8 — öğrenci listesinin "Dışa aktar" tanımı (features/children/disa-aktarim.ts): sütun
// başlıkları ve tipleri, hücre değerleri, kişisel veri sınırı (veli telefonu hiçbir sütunda
// yok), süzgeç özeti ve tüm sayfaları okuyan satır kaynağı. Yalnız sayfalayıcı
// (`fetchChildrenPage`) taklit edilir; sütunlar ve tanım gerçektir. Saf `.test.ts` olduğundan
// `node` ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/features/children/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/children/api')>()),
  fetchChildrenPage: vi.fn(),
}));

import { childAge, fetchChildrenPage } from '../../../src/features/children/api';
import type { ChildCursor, ChildListFilters, ChildRow } from '../../../src/features/children/api';
import { CHILDREN_METIN } from '../../../src/features/children/messages';
import {
  ogrenciFiltreOzeti,
  ogrenciKolonlari,
  ogrenciTanimiOlustur,
  type OgrenciTanimArgs,
} from '../../../src/features/children/disa-aktarim';

const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

function cocuk(overrides: Partial<ChildRow> = {}): ChildRow {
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
    locationId: 'loc-1',
    ...overrides,
  };
}

const KAMPUS_ADLARI: Record<string, string> = { 'loc-1': 'Merkez', 'loc-2': 'Bahçelievler' };
const kampusAdi = (id: string | undefined) => (id ? (KAMPUS_ADLARI[id] ?? '') : '');
const sinifAdi = (id: string | null) => (id === 'class-1' ? 'Papatya' : null);
const BOS_SUZGEC: ChildListFilters = { search: '', classId: null, status: null };

function tanimArgs(ek: Partial<OgrenciTanimArgs> = {}): OgrenciTanimArgs {
  return {
    orgId: 'org-1',
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    filters: BOS_SUZGEC,
    locationId: 'loc-1',
    kampusEtiketi: undefined,
    kampusGorunur: false,
    kampusAdi,
    sinifAdi,
    ...ek,
  };
}

beforeEach(() => {
  mockedFetchChildrenPage.mockReset();
});

describe('ogrenciKolonlari', () => {
  const TEMEL_BASLIKLAR = ['Ad Soyad', 'Doğum Tarihi', 'Yaş', 'Sınıf', 'Birincil Veli', 'Durum', 'Fotoğraf Rızası'];
  const TEMEL_TIPLER = ['metin', 'tarih', 'sayi', 'metin', 'metin', 'metin', 'metin'];

  it('kampüs kapalıyken 7, açıkken 8 sütun; başlıklar CHILDREN_METIN.disaAktar.kolonlar sırasıyla, tipler doğru', () => {
    const K = CHILDREN_METIN.disaAktar.kolonlar;
    const kapali = ogrenciKolonlari({ kampusGorunur: false, kampusAdi });
    expect(kapali.map((k) => k.baslik)).toEqual([
      K.adSoyad,
      K.dogumTarihi,
      K.yas,
      K.sinif,
      K.birincilVeli,
      K.durum,
      K.fotoRizasi,
    ]);
    expect(kapali.map((k) => k.baslik)).toEqual(TEMEL_BASLIKLAR);
    expect(kapali.map((k) => k.tip)).toEqual(TEMEL_TIPLER);

    const acik = ogrenciKolonlari({ kampusGorunur: true, kampusAdi });
    expect(acik.map((k) => k.baslik)).toEqual([...TEMEL_BASLIKLAR, K.kampus]);
    expect(acik.map((k) => k.baslik)[7]).toBe('Kampüs');
    expect(acik.map((k) => k.tip)).toEqual([...TEMEL_TIPLER, 'metin']);
  });

  it('hücre değerleri: ad soyad, doğum tarihi (Date), yaş, sınıf, veli, durum etiketi, rıza Evet/Hayır, kampüs adı', () => {
    const [ad, dogum, yas, sinif, veli, durum, riza, kampus] = ogrenciKolonlari({ kampusGorunur: true, kampusAdi });
    const satir = cocuk({ photoConsent: true, locationId: 'loc-2' });

    expect(ad.deger(satir)).toBe('Zeynep Aydın');
    expect(dogum.deger(satir)).toEqual(new Date('2020-03-15'));
    expect(yas.deger(satir)).toBe(childAge('2020-03-15'));
    expect(sinif.deger(satir)).toBe('Kelebekler');
    expect(veli.deger(satir)).toBe('Ayşe Aydın');
    expect(durum.deger(satir)).toBe('Aktif');
    expect(riza.deger(satir)).toBe('Evet');
    expect(kampus.deger(satir)).toBe('Bahçelievler');
  });

  it('boş değerler: sınıf yoksa "Sınıf yok", veli yoksa "Veli yok"; rıza yoksa Hayır; kampüs bilinmiyorsa boş', () => {
    const [, , , sinif, veli, durum, riza, kampus] = ogrenciKolonlari({ kampusGorunur: true, kampusAdi });
    const bos = cocuk({
      classId: null,
      className: null,
      classColorIndex: null,
      primaryGuardian: null,
      photoConsent: false,
      status: 'on_leave',
      locationId: undefined,
    });

    expect(sinif.deger(bos)).toBe(CHILDREN_METIN.liste.sinifYok);
    expect(sinif.deger(bos)).toBe('Sınıf yok');
    expect(veli.deger(bos)).toBe(CHILDREN_METIN.liste.veliYok);
    expect(veli.deger(bos)).toBe('Veli yok');
    expect(durum.deger(bos)).toBe(CHILDREN_METIN.durum.on_leave);
    expect(riza.deger(bos)).toBe('Hayır');
    expect(kampus.deger(bos)).toBe('');
  });

  it('kişisel veri sınırı: veli telefonu hiçbir sütunda yer almaz (telefonlu satırda da)', () => {
    const telefonlu = cocuk({ primaryGuardian: { fullName: 'Ayşe Aydın', phone: '05551234567' }, locationId: 'loc-2' });
    const kolonlar = ogrenciKolonlari({ kampusGorunur: true, kampusAdi });

    expect(kolonlar.every((k) => !String(k.deger(telefonlu)).includes('05551234567'))).toBe(true);
    expect(kolonlar.every((k) => !String(k.deger(telefonlu)).includes('5551234567'))).toBe(true);
    // Başlıkta da telefon / e-posta sütunu yok.
    expect(kolonlar.some((k) => /telefon|e-posta/i.test(k.baslik))).toBe(false);
  });
});

describe('ogrenciFiltreOzeti', () => {
  it('süzgeç yokken null', () => {
    expect(ogrenciFiltreOzeti({ filters: BOS_SUZGEC, sinifAdi, kampusEtiketi: undefined })).toBeNull();
  });

  it('dört süzgeç doluyken sıralı ve birebir dize', () => {
    const ozet = ogrenciFiltreOzeti({
      filters: { search: 'ali', classId: 'class-1', status: 'active' },
      sinifAdi,
      kampusEtiketi: 'Merkez',
    });
    expect(ozet).toBe("Arama: 'ali' · Sınıf: Papatya · Durum: Aktif · Kampüs: Merkez");
  });

  it('yalnız seçili parçalar yazılır; sınıf adı çözülemezse ham sınıf kimliği basılmaz', () => {
    expect(
      ogrenciFiltreOzeti({
        filters: { search: '', classId: null, status: 'left' },
        sinifAdi,
        kampusEtiketi: undefined,
      }),
    ).toBe('Durum: Ayrıldı');
    expect(
      ogrenciFiltreOzeti({
        filters: { search: '', classId: 'class-bilinmeyen', status: null },
        sinifAdi,
        kampusEtiketi: undefined,
      }),
    ).toBeNull();
    expect(
      ogrenciFiltreOzeti({
        filters: { search: '  ', classId: null, status: null },
        sinifAdi,
        kampusEtiketi: 'Tüm kampüsler',
      }),
    ).toBe('Kampüs: Tüm kampüsler');
  });
});

describe('ogrenciTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, kampüs etiketi, süzgeç özeti ve sütunlar', () => {
    const tanim = ogrenciTanimiOlustur(
      tanimArgs({
        kampusEtiketi: 'Merkez',
        kampusGorunur: true,
        filters: { search: '', classId: null, status: 'active' },
      }),
    );

    expect(tanim.belgeAdi).toBe('Öğrenci Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('ogrenci-listesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.filtreOzeti).toBe('Durum: Aktif · Kampüs: Merkez');
    expect(tanim.kolonlar).toHaveLength(8);
    expect(ogrenciTanimiOlustur(tanimArgs()).kolonlar).toHaveLength(7);
    expect(ogrenciTanimiOlustur(tanimArgs()).filtreOzeti).toBeNull();
  });

  it('ozetOlustur: toplam öğrenci sayısı', () => {
    const tanim = ogrenciTanimiOlustur(tanimArgs());
    expect(tanim.ozetOlustur?.([cocuk(), cocuk({ id: 'child-2' }), cocuk({ id: 'child-3' })])).toEqual([
      { etiket: 'Toplam öğrenci', deger: '3' },
    ]);
    expect(tanim.ozetOlustur?.([])).toEqual([{ etiket: CHILDREN_METIN.disaAktar.ozet.toplam, deger: '0' }]);
  });

  it('satirlariGetir iki sayfa okur: ilk çağrı imleçsiz, ikincisi ilk sayfanın imleciyle; satırlar birleşir, kirpildi false', async () => {
    const suzgec: ChildListFilters = { search: 'zey', classId: 'class-1', status: null };
    const imlec: ChildCursor = { createdAt: '2026-01-01T00:00:00.000Z', id: 'child-1' };
    mockedFetchChildrenPage
      .mockResolvedValueOnce({ rows: [cocuk()], nextCursor: imlec })
      .mockResolvedValueOnce({ rows: [cocuk({ id: 'child-2', firstName: 'Elif' })], nextCursor: null });
    const tanim = ogrenciTanimiOlustur(tanimArgs({ filters: suzgec, locationId: 'loc-1' }));

    const sonuc = await tanim.satirlariGetir();

    expect(mockedFetchChildrenPage).toHaveBeenCalledTimes(2);
    expect(mockedFetchChildrenPage).toHaveBeenNthCalledWith(1, 'org-1', suzgec, null, 'loc-1');
    expect(mockedFetchChildrenPage).toHaveBeenNthCalledWith(2, 'org-1', suzgec, imlec, 'loc-1');
    expect(sonuc.satirlar.map((s) => s.id)).toEqual(['child-1', 'child-2']);
    expect(sonuc.kirpildi).toBe(false);
  });

  it('"Tüm kampüsler" iken kampüs filtresi sayfalayıcıya undefined geçer', async () => {
    mockedFetchChildrenPage.mockResolvedValueOnce({ rows: [cocuk()], nextCursor: null });
    const tanim = ogrenciTanimiOlustur(tanimArgs({ locationId: undefined }));

    await tanim.satirlariGetir();

    expect(mockedFetchChildrenPage).toHaveBeenCalledTimes(1);
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith('org-1', BOS_SUZGEC, null, undefined);
  });
});
