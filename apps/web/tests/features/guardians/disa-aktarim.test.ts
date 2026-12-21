// apps/web/tests/features/guardians/disa-aktarim.test.ts
// G109 T16 — veli listesinin "Dışa aktar" tanımı (features/guardians/disa-aktarim.ts): her çıktıdan
// önce yazılan denetim kaydı (kayıt reddedilirse tanım da reddeder), hata metinleri,
// sütunlar (telefon, e-posta ve adres bilinçli olarak dosyada), süzgeç özeti ve tüm
// sayfaları okuyan satır kaynağı (süzülüp boşalan sayfa zinciri bitirmez). Yalnız
// `logOrganizationExport` ve sayfalayıcı (`fetchGuardiansPage`) taklit edilir; sütunlar ve tanım
// gerçektir. Saf `.test.ts` olduğundan `node` ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/api')>()),
  logOrganizationExport: vi.fn(),
}));
vi.mock('../../../src/features/guardians/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/guardians/api')>()),
  fetchGuardiansPage: vi.fn(),
}));

import { logOrganizationExport } from '../../../src/features/data-export/api';
import { mapDataExportError } from '../../../src/features/data-export/messages';
import { fetchGuardiansPage } from '../../../src/features/guardians/api';
import type {
  GuardianChildLink,
  GuardianCursor,
  GuardianFilters,
  GuardianRow,
} from '../../../src/features/guardians/api';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import {
  veliFiltreOzeti,
  veliHataMetni,
  veliKolonlari,
  veliTanimiOlustur,
  type VeliTanimArgs,
} from '../../../src/features/guardians/disa-aktarim';

const mockedLogOrganizationExport = vi.mocked(logOrganizationExport);
const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);

function veli(ek: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'guardian-1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551112233',
    email: 'ayse@test.com',
    address: 'Gül Sokak No 3',
    cocuklar: [],
    createdAt: '2026-01-01T09:30:00.000Z',
    ...ek,
  };
}

function bag(ad: string): GuardianChildLink {
  return {
    childId: `child-${ad}`,
    ad,
    sinifAd: null,
    status: 'active',
    relation: 'anne',
    isPrimary: false,
    isLegal: false,
    canPickup: true,
    isEmergency: false,
    receivesNotifications: true,
  };
}

const BOS_SUZGEC: GuardianFilters = { search: '', classId: null, cokCocuk: false };
const sinifAdi = (id: string | null) => (id === 'c1' ? 'Papatya' : null);

function tanimArgs(ek: Partial<VeliTanimArgs> = {}): VeliTanimArgs {
  return {
    orgId: 'org-1',
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    suzgecler: BOS_SUZGEC,
    sinifAdi,
    ...ek,
  };
}

const IMLEC: GuardianCursor = { createdAt: '2026-01-01T00:00:00.000Z', id: 'guardian-1' };

beforeEach(() => {
  mockedLogOrganizationExport.mockReset();
  mockedFetchGuardiansPage.mockReset();
});

describe('veliTanimiOlustur — oncesi (denetim kaydı)', () => {
  it('oncesi() denetim kaydını paketler ["veliler"] ve hassas {tckn: false, saglik: false} ile TAM bir kez yazar; satır okumaz', async () => {
    mockedLogOrganizationExport.mockResolvedValueOnce(undefined);
    const tanim = veliTanimiOlustur(tanimArgs());

    await tanim.oncesi!();

    expect(mockedLogOrganizationExport).toHaveBeenCalledTimes(1);
    expect(mockedLogOrganizationExport).toHaveBeenCalledWith({
      organizationId: 'org-1',
      paketler: ['veliler'],
      hassas: { tckn: false, saglik: false },
    });
    expect(mockedFetchGuardiansPage).not.toHaveBeenCalled();
  });

  it('kayıt reddedilirse oncesi() aynı hatayla reddedilir (fail-closed: menü dosya üretmez)', async () => {
    const hata = new Error('ornek_hata');
    mockedLogOrganizationExport.mockRejectedValueOnce(hata);
    const tanim = veliTanimiOlustur(tanimArgs());

    await expect(tanim.oncesi!()).rejects.toBe(hata);
    expect(mockedLogOrganizationExport).toHaveBeenCalledTimes(1);
  });
});

describe('veliHataMetni', () => {
  it('başka hata kodu ve Error olmayan değer mapDataExportError sonucuna düşer', () => {
    expect(veliHataMetni(new Error('yetkisiz'))).toBe(mapDataExportError(new Error('yetkisiz')));
    expect(veliHataMetni(new Error('bilinmeyen_kod'))).toBe(mapDataExportError(new Error('bilinmeyen_kod')));
    expect(veliHataMetni('metin')).toBe(mapDataExportError('metin'));
    expect(veliHataMetni(undefined)).toBe(mapDataExportError(undefined));
  });
});

describe('veliKolonlari', () => {
  it('başlıklar GUARDIANS_METIN.disaAktar.kolonlar sırasıyla (portal sütunu yok); tipler beş metin ve bir tarih', () => {
    const kolonlar = veliKolonlari();

    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(GUARDIANS_METIN.disaAktar.kolonlar));
    expect(kolonlar.map((k) => k.baslik)).toEqual([
      'Ad Soyad',
      'Telefon',
      'E-posta',
      'Adres',
      'Çocuklar',
      'Kayıt Tarihi',
    ]);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'metin', 'metin', 'metin', 'metin', 'tarih']);
  });

  it('hücre değerleri: ad, telefon (metin, baştaki sıfır korunur), e-posta, adres, çocuk adları, kayıt tarihi (Date)', () => {
    const [ad, telefon, eposta, adres, cocuklar, kayit] = veliKolonlari();
    const satir = veli({ cocuklar: [bag('Elif Yılmaz'), bag('Can Yılmaz')] });

    expect(ad.deger(satir)).toBe('Ayşe Yılmaz');
    expect(telefon.deger(satir)).toBe('05551112233');
    expect(typeof telefon.deger(satir)).toBe('string');
    expect(eposta.deger(satir)).toBe('ayse@test.com');
    expect(adres.deger(satir)).toBe('Gül Sokak No 3');
    expect(cocuklar.deger(satir)).toBe('Elif Yılmaz, Can Yılmaz');
    const kayitDegeri = kayit.deger(satir);
    expect(kayitDegeri instanceof Date).toBe(true);
    expect((kayitDegeri as Date).getTime()).toBe(new Date('2026-01-01T09:30:00.000Z').getTime());
  });

  it('boş değerler: e-posta ve adres null iken boş dize; çocuğu olmayan velide çocuk sütunu boş dize', () => {
    const [, , eposta, adres, cocuklar] = veliKolonlari();
    const bos = veli({ email: null, address: null, cocuklar: [] });

    expect(eposta.deger(bos)).toBe('');
    expect(adres.deger(bos)).toBe('');
    expect(cocuklar.deger(bos)).toBe('');
  });
});

describe('veliFiltreOzeti', () => {
  it('üç süzgeç doluyken sıralı ve birebir dize (arama kırpılır, tek tırnaklı)', () => {
    const ozet = veliFiltreOzeti({
      suzgecler: { search: '  ayşe ', classId: 'c1', cokCocuk: true },
      sinifAdi,
    });

    expect(ozet).toBe("Arama: 'ayşe' · Sınıf: Papatya · Çok çocuklu: Evet");
  });

  it('süzgeç yokken null', () => {
    expect(veliFiltreOzeti({ suzgecler: BOS_SUZGEC, sinifAdi })).toBeNull();
    expect(
      veliFiltreOzeti({ suzgecler: { search: '   ', classId: null, cokCocuk: false }, sinifAdi }),
    ).toBeNull();
  });

  it('yalnız seçili parçalar yazılır; sınıf adı çözülemezse ham sınıf kimliği ASLA basılmaz', () => {
    expect(
      veliFiltreOzeti({
        suzgecler: { search: '', classId: 'c1', cokCocuk: false },
        sinifAdi,
      }),
    ).toBe('Sınıf: Papatya');
    expect(
      veliFiltreOzeti({
        suzgecler: { search: '', classId: 'c-bilinmeyen', cokCocuk: false },
        sinifAdi,
      }),
    ).toBeNull();
    expect(
      veliFiltreOzeti({
        suzgecler: { search: 'ali', classId: 'c-bilinmeyen', cokCocuk: true },
        sinifAdi,
      }),
    ).toBe("Arama: 'ali' · Çok çocuklu: Evet");
    // Sınıf kimliği dolu ama ad çözücü null dönüyor: ham kimlik ('c1') çıktıya girmez.
    expect(veliFiltreOzeti({ suzgecler: { ...BOS_SUZGEC, classId: 'c1' }, sinifAdi: () => null })).toBeNull();
  });
});

describe('veliTanimiOlustur — satırlar', () => {
  it('satirlariGetir iki sayfa okur: ilk çağrı imleçsiz, ikincisi ilk sayfanın imleciyle; satırlar birleşir, kirpildi false', async () => {
    const a = veli({ id: 'guardian-1' });
    const b = veli({ id: 'guardian-2', fullName: 'Fatma Kaya' });
    const suzgec: GuardianFilters = { search: 'ay', classId: 'c1', cokCocuk: true };
    mockedFetchGuardiansPage
      .mockResolvedValueOnce({ rows: [a], nextCursor: IMLEC })
      .mockResolvedValueOnce({ rows: [b], nextCursor: null });
    const tanim = veliTanimiOlustur(tanimArgs({ suzgecler: suzgec }));

    const sonuc = await tanim.satirlariGetir();

    expect(mockedFetchGuardiansPage).toHaveBeenCalledTimes(2);
    expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(1, 'org-1', suzgec, null);
    expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(2, 'org-1', suzgec, IMLEC);
    expect(sonuc).toEqual({ satirlar: [a, b], kirpildi: false });
  });

  it('süzülüp boşalan sayfa zinciri BİTİRMEZ: boş sayfa + dolu imleç → aynı süzgeçle yeni imleçten devam edilir', async () => {
    const a = veli({ id: 'guardian-2' });
    mockedFetchGuardiansPage
      .mockResolvedValueOnce({ rows: [], nextCursor: IMLEC })
      .mockResolvedValueOnce({ rows: [a], nextCursor: null });
    const suzgec: GuardianFilters = { search: '', classId: null, cokCocuk: true };
    const tanim = veliTanimiOlustur(tanimArgs({ suzgecler: suzgec }));

    const sonuc = await tanim.satirlariGetir();

    expect(mockedFetchGuardiansPage).toHaveBeenCalledTimes(2);
    expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(1, 'org-1', suzgec, null);
    expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(2, 'org-1', suzgec, IMLEC);
    expect(sonuc).toEqual({ satirlar: [a], kirpildi: false });
  });

  it('imleç ilerlemezse döngü kırılır: her çağrıda aynı imleçle boş sayfa dönen kaynakta tam iki çağrı, boş sonuç', async () => {
    mockedFetchGuardiansPage.mockResolvedValue({ rows: [], nextCursor: IMLEC });
    const tanim = veliTanimiOlustur(tanimArgs());

    const sonuc = await tanim.satirlariGetir();

    expect(mockedFetchGuardiansPage).toHaveBeenCalledTimes(2);
    expect(sonuc).toEqual({ satirlar: [], kirpildi: false });
  });
});

describe('veliTanimiOlustur — tanım alanları', () => {
  it('belge adı, dosya adı gövdesi, okul, logo ve süzgeç özeti tanıma geçer; kampüs etiketi yok; altı sütun', () => {
    const suzgec: GuardianFilters = { search: '', classId: 'c1', cokCocuk: false };
    const tanim = veliTanimiOlustur(
      tanimArgs({ logoUrl: 'https://ornek.test/logo.png', suzgecler: suzgec }),
    );

    expect(tanim.belgeAdi).toBe('Veli Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('veli-listesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBe('https://ornek.test/logo.png');
    expect(tanim.kampusEtiketi).toBeUndefined();
    expect(tanim.filtreOzeti).toBe(veliFiltreOzeti({ suzgecler: suzgec, sinifAdi }));
    expect(tanim.filtreOzeti).toBe('Sınıf: Papatya');
    expect(tanim.kolonlar).toHaveLength(6);
    expect(veliTanimiOlustur(tanimArgs()).filtreOzeti).toBeNull();
  });

  it('ozetOlustur: toplam veli sayısı', () => {
    const tanim = veliTanimiOlustur(tanimArgs());

    expect(tanim.ozetOlustur?.([veli(), veli({ id: 'guardian-2' })])).toEqual([{ etiket: 'Toplam veli', deger: '2' }]);
    expect(tanim.ozetOlustur?.([])).toEqual([{ etiket: GUARDIANS_METIN.disaAktar.ozet.toplam, deger: '0' }]);
  });
});
