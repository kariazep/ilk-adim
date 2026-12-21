// apps/web/tests/features/academic-year/use-devir.test.tsx — G67-C Görev 2
// (Sonnet-B). `useDevir`in durum makinesi: sınıf planı varsayılanı + elle
// düzenleme, plan doğrulaması, öneri üretimi (`devirOner` TAKLİT — diğer saf
// yardımcılar `@shared/yil-devri`dan GERÇEK kalır, `devirKarariUygunMu`
// kapasite kilidi burada DOĞRULANIR), taslak kaydet, uygula (başarı + hata).
//
// G67-D1 (Sonnet-B) — B2/B3/B4/B6/B8 düzeltmelerinin testleri EKLENDİ:
// `useLocations` KANONİK importOriginal mock kalıbı (use-locations-mock-
// bekcisi.test.ts çıplak fabrikayı yasaklar).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../../src/lib/query';
import type {
  RolloverChild,
  RolloverClass,
  RolloverRoster,
  RolloverSummary,
  SaveRolloverCriteria,
} from '../../../src/features/academic-year/api';
import type { DevirSonucu } from '@shared/yil-devri';
import type { LocationRow } from '../../../src/features/locations/api';
import type { LocationContextValue } from '../../../src/hooks/use-locations';

vi.mock('../../../src/features/academic-year/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/academic-year/api')>();
  return {
    ...actual,
    fetchRolloverRoster: vi.fn(),
    saveRollover: vi.fn(),
    applyRollover: vi.fn(),
    fetchRollovers: vi.fn(),
  };
});

// `devirOner` TAKLİT, kalan tüm saf yardımcılar (`devirKarariUygunMu`,
// `devirOzetle`, `devirHash`, `devirReferansTarihi`) GERÇEK —
// use-dagitim.test.tsx'teki AYNI kısmi-mock ilkesi.
vi.mock('@shared/yil-devri', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared/yil-devri')>();
  return { ...actual, devirOner: vi.fn() };
});

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// use-dagitim.test.tsx'teki KANONİK kalıp — varsayılan 'turetilmis' döner,
// bu hook'un hiçbir davranışı `cariYil.kaynak`a bağlı OLMADIĞINDAN (yalnız
// dışa aktarılır) yarış senaryosu burada test EDİLMEZ.
vi.mock('../../../src/features/academic-year/use-cari-yil', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/academic-year/use-cari-yil')>()),
  useCariYil: vi.fn(() => ({ yil: '2026-2027', kaynak: 'turetilmis', isPending: false })),
}));

// G67-D1 (Sonnet-B; B8) — `useDevir` artık `useLocations()` çağırıyor
// (`planSatiriEkle`nin tek-kampüs varsayılanı). KANONİK importOriginal
// kalıbı (settings-egitim-yili.test.tsx İLE AYNI) — ÇIPLAK fabrika YASAK
// (tests/shared/use-locations-mock-bekcisi.test.ts).
vi.mock('../../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));

import {
  fetchRolloverRoster,
  saveRollover,
  applyRollover,
  fetchRollovers,
  academicYearKeys,
} from '../../../src/features/academic-year/api';
import { devirOner, devirReferansTarihi } from '@shared/yil-devri';
import { ACADEMIC_YEAR_METIN, mapRolloverError } from '../../../src/features/academic-year/messages';
import { toast } from '../../../src/components/ui/toast';
import { classKeys } from '../../../src/features/classes/api';
import { childrenKeys } from '../../../src/features/children/api';
import { useLocations } from '../../../src/hooks/use-locations';
import { useDevir } from '../../../src/features/academic-year/use-devir';

const mockedFetchRoster = vi.mocked(fetchRolloverRoster);
const mockedSaveRollover = vi.mocked(saveRollover);
const mockedApplyRollover = vi.mocked(applyRollover);
const mockedFetchRollovers = vi.mocked(fetchRollovers);
const mockedDevirOner = vi.mocked(devirOner);
const mockedToastError = vi.mocked(toast.error);
const mockedToastSuccess = vi.mocked(toast.success);
const mockedUseLocations = vi.mocked(useLocations);

function konumSatiri(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: 'loc-tek',
    organizationId: 'org-1',
    name: 'Merkez Kampüs',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    isActive: true,
    ...overrides,
  };
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function rolloverChild(overrides: Partial<RolloverChild> = {}): RolloverChild {
  return {
    childId: 'child-1',
    firstName: 'Ayşe',
    lastName: 'Yılmaz',
    birthDate: '2021-03-15',
    gender: 'female',
    specialEducation: false,
    status: 'active',
    classId: 'class-1',
    familyKey: null,
    ...overrides,
  };
}

function rolloverClass(overrides: Partial<RolloverClass> = {}): RolloverClass {
  return {
    classId: 'class-1',
    name: 'Kelebekler',
    capacity: 1,
    // Yaş grubu kısıtı YOK (null) — bu dosyadaki senaryoların çoğu
    // `devirKarariUygunMu`nun KAPASİTE koluna odaklanır; yaş grubunu ayrıca
    // sınayan bir test yazılmadı (`@shared/yil-devri` kendi test dosyasında
    // zaten kapsanıyor — bu hook yalnız GİRDİYİ doğru ilettiğini kanıtlar).
    ageGroup: null,
    academicYear: '2026-2027',
    locationId: 'loc-1',
    shift: 'sabah',
    color: null,
    ogretmenSayisi: 1,
    cocukSayisi: 1,
    ...overrides,
  };
}

function rosterVerisi(overrides: Partial<RolloverRoster> = {}): RolloverRoster {
  return {
    cariYil: '2026-2027',
    toYear: '2027-2028',
    uygulanmisDevirVar: false,
    cocuklar: [rolloverChild()],
    siniflar: [rolloverClass()],
    ...overrides,
  };
}

function bosOneri(): DevirSonucu {
  return { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } };
}

// G78 K4 (Sonnet-B) — `taslaktanDevam` testleri için `RolloverSummary.criteria`
// fikstürü.
function saveRolloverCriteria(overrides: Partial<SaveRolloverCriteria> = {}): SaveRolloverCriteria {
  return {
    plan: [
      {
        key: 'k-taslak-1',
        name: 'Taslak Kelebekler',
        capacity: 18,
        ageGroup: null,
        locationId: 'loc-1',
        shift: 'sabah',
        color: null,
        sourceClassId: 'class-1',
      },
    ],
    kurallar: { cinsiyet: false, yas: true, kardes: true, ozelEgitimTavan: 3 },
    seed: 'b'.repeat(64),
    referansTarihi: '2027-06-01',
    ...overrides,
  };
}

function rolloverOzeti(overrides: Partial<RolloverSummary> = {}): RolloverSummary {
  return {
    id: 'rollover-taslak-1',
    fromYear: '2026-2027',
    toYear: '2027-2028',
    status: 'draft',
    ozet: null,
    criteria: saveRolloverCriteria(),
    resultHash: 'h1',
    appliedAt: null,
    updatedAt: '2026-09-01T00:00:00Z',
    ...overrides,
  };
}

function buildWrapper() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

async function hazirla() {
  const { client, wrapper } = buildWrapper();
  const { result } = renderHook(() => useDevir('org-1'), { wrapper });
  await waitFor(() => expect(result.current.roster.isPending).toBe(false));
  return { client, result };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchRoster.mockResolvedValue(rosterVerisi());
  mockedFetchRollovers.mockResolvedValue([]);
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('useDevir — plan varsayılanı', () => {
  it('roster gelince plan cari yılın sınıflarından doldurulur (key k-<classId>, kaynakAd)', async () => {
    const { result } = await hazirla();

    expect(result.current.durum.plan).toEqual([
      {
        key: 'k-class-1',
        name: 'Kelebekler',
        capacity: 1,
        ageGroup: null,
        locationId: 'loc-1',
        shift: 'sabah',
        color: null,
        sourceClassId: 'class-1',
        kaynakAd: 'Kelebekler',
      },
    ]);
  });
});

describe('useDevir — plan satırı ekle/sil/güncelle', () => {
  it('planSatiriEkle yeni satır ekler, key sırayla y-1, y-2 artar', async () => {
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle();
    });
    expect(result.current.durum.plan.at(-1)?.key).toBe('y-1');
    expect(result.current.durum.kirli).toBe(true);

    act(() => {
      result.current.planSatiriEkle();
    });
    expect(result.current.durum.plan.at(-1)?.key).toBe('y-2');
    expect(result.current.durum.plan).toHaveLength(3);
  });

  it('planSatiriGuncelle satırı değiştirir, planSatiriSil satırı kaldırır', async () => {
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriGuncelle('k-class-1', { name: 'Papatyalar', capacity: 20 });
    });
    expect(result.current.durum.plan[0]).toMatchObject({ name: 'Papatyalar', capacity: 20 });

    act(() => {
      result.current.planSatiriSil('k-class-1');
    });
    expect(result.current.durum.plan).toEqual([]);
  });
});

describe('useDevir — plan doğrulaması', () => {
  it('ad boş, ad tekrarı, kapasite aralığı ve yaş grubu biçimi hataları türetilir; ileriKilitli true olur', async () => {
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle(); // y-1
    });
    act(() => {
      result.current.planSatiriGuncelle('y-1', { name: 'Kelebekler', capacity: 999, ageGroup: 'yanlış-biçim' });
    });

    const hatalar = result.current.planHatalari;
    expect(hatalar['y-1']).toContain(ACADEMIC_YEAR_METIN.plan.dogrulama.adTekrar);
    expect(hatalar['y-1']).toContain(ACADEMIC_YEAR_METIN.plan.dogrulama.kapasiteAralik);
    expect(hatalar['y-1']).toContain(ACADEMIC_YEAR_METIN.plan.dogrulama.yasGrubuBicim);
    expect(result.current.ileriKilitli).toBe(true);

    act(() => {
      // Diğer alanları da geçerli değerlere çekerek YALNIZ ad-boş hatasını izole eder.
      result.current.planSatiriGuncelle('y-1', { name: '', capacity: 10, ageGroup: null });
    });
    expect(result.current.planHatalari['y-1']).toEqual([ACADEMIC_YEAR_METIN.plan.dogrulama.adBos]);
  });

  it('hatasız planda ileriKilitli false', async () => {
    const { result } = await hazirla();
    expect(result.current.planHatalari).toEqual({});
    expect(result.current.ileriKilitli).toBe(false);
  });
});

describe('useDevir — oneriUret / yenidenUret', () => {
  it('devirOner verilen tohum ve referans tarihiyle çağrılır, adim 2 olur', async () => {
    mockedDevirOner.mockResolvedValue(bosOneri());
    const { result } = await hazirla();

    await act(async () => {
      await result.current.oneriUret();
    });

    expect(mockedDevirOner).toHaveBeenCalledTimes(1);
    const cagri = mockedDevirOner.mock.calls[0][0];
    expect(cagri.seedHex).toMatch(/^[0-9a-f]{64}$/);
    expect(cagri.referansTarihi).toBe(devirReferansTarihi('2027-2028'));
    expect(result.current.durum.adim).toBe(2);
    expect(result.current.durum.kirli).toBe(false);
  });

  it('yenidenUret ilk koşudan FARKLI seedHex ile devirOner çağırır', async () => {
    mockedDevirOner.mockResolvedValue(bosOneri());
    const { result } = await hazirla();

    await act(async () => {
      await result.current.oneriUret();
    });
    const ilkSeed = mockedDevirOner.mock.calls[0][0].seedHex;

    await act(async () => {
      await result.current.yenidenUret();
    });
    const ikinciSeed = mockedDevirOner.mock.calls[1][0].seedHex;

    expect(ikinciSeed).not.toBe(ilkSeed);
  });
});

describe('useDevir — karariDegistir (kapasite kilidi)', () => {
  it('kilitli hedefte durumu DEĞİŞTİRMEZ, uygun hedefte değiştirir ve kirli true olur', async () => {
    // class-1 kapasite 1. child-1 önce class-1'e terfi ettirilir (kapasite dolar).
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [rolloverChild({ childId: 'child-1' }), rolloverChild({ childId: 'child-2' })],
        siniflar: [rolloverClass({ classId: 'class-1', capacity: 1 })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    expect(result.current.durum.kararlar['child-1']).toEqual({
      childId: 'child-1',
      karar: 'terfi',
      classKey: 'k-class-1',
    });
    expect(result.current.durum.kirli).toBe(true);

    // Kapasite artık dolu (1/1) — child-2'nin AYNI sınıfa terfi kararı reddedilir.
    act(() => {
      result.current.karariDegistir('child-2', 'terfi', 'k-class-1');
    });
    expect(result.current.durum.kararlar['child-2']).toBeUndefined();

    // Mezun/ayrıldı/sınıfsız kararları kapasite taşımaz — HER ZAMAN kabul edilir.
    act(() => {
      result.current.karariDegistir('child-2', 'mezun', null);
    });
    expect(result.current.durum.kararlar['child-2']).toEqual({ childId: 'child-2', karar: 'mezun', classKey: null });
  });
});

describe('useDevir — türetimler (sinifOzetleri/mezunlar/ayrilanlar/sinifsizlar)', () => {
  it('kararlara göre doğru bölümlere ve sınıf özetine dağılır', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [
          rolloverChild({ childId: 'child-1', gender: 'female' }),
          rolloverChild({ childId: 'child-2', gender: 'male' }),
          rolloverChild({ childId: 'child-3' }),
          rolloverChild({ childId: 'child-4' }),
        ],
        siniflar: [rolloverClass({ classId: 'class-1', capacity: 10 })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    act(() => {
      result.current.karariDegistir('child-2', 'mezun', null);
    });
    act(() => {
      result.current.karariDegistir('child-3', 'ayrildi', null);
    });
    // child-4 için hiç karar verilmez — varsayılan 'sinifsiz'.

    expect(result.current.sinifOzetleri).toHaveLength(1);
    expect(result.current.sinifOzetleri[0]?.satirlar.map((s) => s.cocuk.childId)).toEqual(['child-1']);
    expect(result.current.sinifOzetleri[0]?.ozet).toEqual({ sayi: 1, kiz: 1, erkek: 0, ozelEgitim: 0 });
    expect(result.current.mezunlar.map((g) => g.cocuk.childId)).toEqual(['child-2']);
    expect(result.current.ayrilanlar.map((g) => g.cocuk.childId)).toEqual(['child-3']);
    expect(result.current.sinifsizlar.map((g) => g.cocuk.childId)).toEqual(['child-4']);
  });
});

// G88-D (Sonnet-B) — mezun/ayrılış kararlı VE açık faturası olan çocukların
// özeti (onizleme-adimi.tsx'in uyarı kutusu). `terfi` kararlı açık faturalı
// çocuk HARİÇ TUTULUR (NEGATİF — mutasyon b'nin kapısı).
describe('useDevir — acikBorc (G88-D)', () => {
  it('mezun + ayrıldı kararlı, açık faturalı çocuklar satırlara girer; cocukSayisi/toplam doğru', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [
          rolloverChild({
            childId: 'child-1',
            firstName: 'Ayşe',
            lastName: 'Yılmaz',
            acikFaturaSayi: 1,
            acikFaturaTutar: 500,
          }),
          rolloverChild({
            childId: 'child-2',
            firstName: 'Mehmet',
            lastName: 'Demir',
            acikFaturaSayi: 2,
            acikFaturaTutar: 300,
          }),
        ],
        siniflar: [rolloverClass({ classId: 'class-1', capacity: 10 })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'mezun', null);
    });
    act(() => {
      result.current.karariDegistir('child-2', 'ayrildi', null);
    });

    expect(result.current.acikBorc).toEqual({
      cocukSayisi: 2,
      toplam: 800,
      satirlar: [
        { childId: 'child-1', ad: 'Ayşe Yılmaz', tutar: 500 },
        { childId: 'child-2', ad: 'Mehmet Demir', tutar: 300 },
      ],
    });
  });

  it('NEGATİF: terfi kararlı açık faturalı çocuk acikBorc satırlarına GİRMEZ', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [
          rolloverChild({ childId: 'child-1', acikFaturaSayi: 1, acikFaturaTutar: 500 }),
        ],
        siniflar: [rolloverClass({ classId: 'class-1', capacity: 10 })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });

    expect(result.current.acikBorc).toBeUndefined();
  });

  it('hiç açık fatura yokken acikBorc undefined kalır', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [rolloverChild({ childId: 'child-1', acikFaturaSayi: 0, acikFaturaTutar: 0 })],
        siniflar: [rolloverClass({ classId: 'class-1', capacity: 10 })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'mezun', null);
    });

    expect(result.current.acikBorc).toBeUndefined();
  });
});

describe('useDevir — taslagiKaydet', () => {
  it('saveRollover criteria.plan içinde kaynakAd OLMADAN çağrılır + başarı toast\'ı', async () => {
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-1' });
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });

    expect(mockedSaveRollover).toHaveBeenCalledTimes(1);
    const cagri = mockedSaveRollover.mock.calls[0][0];
    expect(cagri.organizationId).toBe('org-1');
    expect(cagri.id).toBeUndefined();
    expect(cagri.criteria.plan).toEqual([
      {
        key: 'k-class-1',
        name: 'Kelebekler',
        capacity: 1,
        ageGroup: null,
        locationId: 'loc-1',
        shift: 'sabah',
        color: null,
        sourceClassId: 'class-1',
      },
    ]);
    expect(cagri.criteria.plan[0]).not.toHaveProperty('kaynakAd');
    expect(cagri.result.kararlar).toEqual([{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }]);
    expect(result.current.durum.taslakId).toBe('rollover-1');
    expect(result.current.durum.kirli).toBe(false);
    expect(mockedToastSuccess).toHaveBeenCalledWith(ACADEMIC_YEAR_METIN.karar.kaydedildi);
  });
});

describe('useDevir — uygula', () => {
  it('taslak yokken ÖNCE saveRollover SONRA applyRollover çağırır, dört anahtarı invalidate eder, adim 4 ve sonuc dolu', async () => {
    const sira: string[] = [];
    mockedSaveRollover.mockImplementation(async () => {
      sira.push('save');
      return { id: 'rollover-9' };
    });
    mockedApplyRollover.mockImplementation(async () => {
      sira.push('apply');
      return { yeniSinif: 1, terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 };
    });
    const { client, result } = await hazirla();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    expect(result.current.durum.taslakId).toBeNull();

    await act(async () => {
      await result.current.uygula();
    });

    expect(sira).toEqual(['save', 'apply']);
    expect(mockedApplyRollover).toHaveBeenCalledWith({ organizationId: 'org-1', id: 'rollover-9' });
    expect(result.current.durum.adim).toBe(4);
    // B3 — sonuc artık apply öncesi roster'dan yakalanan fromYear/toYear TAŞIR.
    expect(result.current.durum.sonuc).toEqual({
      yeniSinif: 1,
      terfi: 1,
      sinifsiz: 0,
      mezun: 0,
      ayrildi: 0,
      fromYear: '2026-2027',
      toYear: '2027-2028',
    });

    const invalidatedKeys = invalidateSpy.mock.calls.map((c) => c[0]?.queryKey);
    expect(invalidatedKeys).toContainEqual(classKeys.list('org-1'));
    expect(invalidatedKeys).toContainEqual(childrenKeys.all('org-1'));
    expect(invalidatedKeys).toContainEqual(['org', 'org-1', 'distribution']);
    expect(invalidatedKeys).toContainEqual(academicYearKeys.all('org-1'));
  });

  it('applyRollover hatasında toast.error(mapRolloverError) çağrılır', async () => {
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-1' });
    mockedApplyRollover.mockRejectedValue(new Error('kapasite_asimi'));
    const { result } = await hazirla();

    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    await act(async () => {
      await result.current.uygula();
    });

    expect(mockedToastError).toHaveBeenCalledWith(mapRolloverError(new Error('kapasite_asimi')));
    expect(result.current.durum.adim).toBe(1);
  });
});

describe('useDevir — planaDon', () => {
  // B2 düzeltmesi — `kirli` ARTIK SIFIRLANMAZ (eskiden burada `false`
  // bekleniyordu; bkz. use-devir.ts planaDon yorumu).
  it('adımı 1e alır, oneri/kararları temizler, tohumu korur, kirli DEĞİŞMEDEN kalır (B2)', async () => {
    mockedDevirOner.mockResolvedValue(bosOneri());
    const { result } = await hazirla();

    await act(async () => {
      await result.current.oneriUret();
    });
    act(() => {
      result.current.karariDegistir('child-1', 'terfi', 'k-class-1');
    });
    const oncekiSeed = result.current.durum.seedHex;
    expect(result.current.durum.kirli).toBe(true);

    act(() => {
      result.current.planaDon();
    });

    expect(result.current.durum.adim).toBe(1);
    expect(result.current.durum.oneri).toBeNull();
    expect(result.current.durum.kararlar).toEqual({});
    expect(result.current.durum.kirli).toBe(true);
    expect(result.current.durum.seedHex).toBe(oncekiSeed);
  });

  it('kirli=false iken planaDon sonrası da kirli false kalır (sıfırlamaz ama true\'ya da ÇEVİRMEZ)', async () => {
    mockedDevirOner.mockResolvedValue(bosOneri());
    const { result } = await hazirla();

    await act(async () => {
      await result.current.oneriUret();
    });
    expect(result.current.durum.kirli).toBe(false);

    act(() => {
      result.current.planaDon();
    });

    expect(result.current.durum.kirli).toBe(false);
  });
});

describe('useDevir — uygula ÖNCE kaydet kararı GÜNCEL içerik hash\'ine göre (B2)', () => {
  it('taslak varken plana dönüp yeniden öneri üretilince (kirli false ama içerik FARKLI) uygula ÖNCE saveRollover (AYNI id) SONRA applyRollover çağırır', async () => {
    mockedDevirOner
      .mockResolvedValueOnce({
        kararlar: [{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }],
        ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
      })
      .mockResolvedValueOnce({
        kararlar: [{ childId: 'child-1', karar: 'mezun', classKey: null }],
        ozet: { terfi: 0, sinifsiz: 0, mezun: 1, ayrildi: 0 },
      });
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-1' });
    mockedApplyRollover.mockResolvedValue({ yeniSinif: 1, terfi: 0, sinifsiz: 0, mezun: 1, ayrildi: 0 });
    const { result } = await hazirla();

    // İlk öneri + kaydet — taslakId dolar, hash kaydedilir.
    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });
    expect(result.current.durum.taslakId).toBe('rollover-1');
    expect(mockedSaveRollover).toHaveBeenCalledTimes(1);

    // Plana dön → yeniden öneri üret: içerik DEĞİŞTİ (terfi → mezun), ama
    // `calistirOneri` `kirli: false` yazar — BU B2'nin tam kök sebebi.
    act(() => {
      result.current.planaDon();
    });
    await act(async () => {
      await result.current.oneriUret();
    });
    expect(result.current.durum.kirli).toBe(false);

    await act(async () => {
      await result.current.uygula();
    });

    // İçerik farklı olduğundan İKİNCİ bir saveRollover AYNI id ile koşmalı,
    // apply'DAN ÖNCE (çağrı sırası kanıtı).
    expect(mockedSaveRollover).toHaveBeenCalledTimes(2);
    const ikinciCagri = mockedSaveRollover.mock.calls[1][0];
    expect(ikinciCagri.id).toBe('rollover-1');
    expect(ikinciCagri.result.kararlar).toEqual([{ childId: 'child-1', karar: 'mezun', classKey: null }]);
    expect(mockedSaveRollover.mock.invocationCallOrder[1]).toBeLessThan(
      mockedApplyRollover.mock.invocationCallOrder[0],
    );
    expect(mockedApplyRollover).toHaveBeenCalledWith({ organizationId: 'org-1', id: 'rollover-1' });
  });

  it('taslak kaydedilip hiçbir şey değişmeden uygula çağrılırsa saveRollover İKİNCİ KEZ ÇAĞRILMAZ', async () => {
    mockedDevirOner.mockResolvedValue({
      kararlar: [{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }],
      ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
    });
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-1' });
    mockedApplyRollover.mockResolvedValue({ yeniSinif: 1, terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 });
    const { result } = await hazirla();

    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });
    expect(mockedSaveRollover).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.uygula();
    });

    expect(mockedSaveRollover).toHaveBeenCalledTimes(1); // İKİNCİ KEZ ÇAĞRILMADI
    expect(mockedApplyRollover).toHaveBeenCalledWith({ organizationId: 'org-1', id: 'rollover-1' });
  });
});

describe('useDevir — sonuc.toYear apply öncesi roster\'dan yakalanır (B3)', () => {
  it('apply sonrası academicYearKeys.all invalidasyonu roster\'ı ilerletse bile durum.sonuc DEĞİŞMEZ', async () => {
    mockedFetchRoster
      .mockResolvedValueOnce(rosterVerisi())
      .mockResolvedValue(rosterVerisi({ cariYil: '2027-2028', toYear: '2028-2029' }));
    mockedDevirOner.mockResolvedValue(bosOneri());
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-1' });
    mockedApplyRollover.mockResolvedValue({ yeniSinif: 1, terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 });
    const { result } = await hazirla();

    await act(async () => {
      await result.current.uygula();
    });

    expect(result.current.durum.sonuc).toMatchObject({ fromYear: '2026-2027', toYear: '2027-2028' });

    // roster refetch'i tamamlanmasını bekle — roster ilerlemiş olsa bile
    // sonuç ekranının yılları DEĞİŞMEDİ.
    await waitFor(() => expect(result.current.roster.veri?.toYear).toBe('2028-2029'));
    expect(result.current.durum.sonuc).toMatchObject({ fromYear: '2026-2027', toYear: '2027-2028' });
  });
});

describe('useDevir — plan yeni cari yılla yeniden dolar (B4)', () => {
  it('sifirla() sonrası roster YENİ cariYil ile döndüğünde plan yeni yılın sınıflarıyla YENİDEN dolar', async () => {
    mockedFetchRoster
      .mockResolvedValueOnce(rosterVerisi())
      .mockResolvedValue(
        rosterVerisi({
          cariYil: '2027-2028',
          toYear: '2028-2029',
          siniflar: [rolloverClass({ classId: 'class-2', name: 'Papatyalar' })],
        }),
      );
    const { result, client } = await hazirla();

    expect(result.current.durum.plan[0]?.name).toBe('Kelebekler');

    act(() => {
      result.current.sifirla();
    });
    // `sifirla()` yalnız yerel durumu/ref'i sıfırlar — GERÇEK akışta roster
    // refetch'i `uygula()`nın `academicYearKeys.all` invalidasyonundan gelir
    // (bu test yalnız B4'ü, o invalidasyonun SONRASINI, izole eder).
    await act(async () => {
      await client.invalidateQueries({ queryKey: academicYearKeys.roster('org-1') });
    });

    await waitFor(() => expect(result.current.roster.veri?.cariYil).toBe('2027-2028'));
    await waitFor(() => expect(result.current.durum.plan).toHaveLength(1));
    expect(result.current.durum.plan[0]).toMatchObject({ key: 'k-class-2', name: 'Papatyalar' });
  });

  it('aynı cari yıl içinde bir roster yeniden-sorgusu kullanıcının plan düzenlemesini EZMEZ', async () => {
    const { result, client } = await hazirla();

    act(() => {
      result.current.planSatiriGuncelle('k-class-1', { name: 'Elle değiştirildi' });
    });
    expect(result.current.durum.plan[0]?.name).toBe('Elle değiştirildi');

    // AYNI cariYil ile bir refetch (ör. başka bir invalidate) — plan EZİLMEZ.
    await act(async () => {
      await client.invalidateQueries({ queryKey: academicYearKeys.roster('org-1') });
    });

    expect(result.current.durum.plan[0]?.name).toBe('Elle değiştirildi');
  });
});

describe('useDevir — her kaydet yolu rollovers geçmişini invalidate eder (B6)', () => {
  it('taslagiKaydet VE uygula içindeki kaydet yolu academicYearKeys.rollovers invalidate eder', async () => {
    mockedDevirOner.mockResolvedValue({
      kararlar: [{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }],
      ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
    });
    mockedSaveRollover.mockResolvedValueOnce({ id: 'rollover-1' }).mockResolvedValueOnce({ id: 'rollover-2' });
    mockedApplyRollover.mockResolvedValue({ yeniSinif: 1, terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 });
    const { result, client } = await hazirla();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    await act(async () => {
      await result.current.taslagiKaydet();
    });
    expect(invalidateSpy.mock.calls.map((c) => c[0]?.queryKey)).toContainEqual(academicYearKeys.rollovers('org-1'));

    invalidateSpy.mockClear();

    await act(async () => {
      await result.current.oneriUret();
    });
    act(() => {
      result.current.karariDegistir('child-1', 'mezun', null);
    });
    await act(async () => {
      await result.current.uygula();
    });

    expect(invalidateSpy.mock.calls.map((c) => c[0]?.queryKey)).toContainEqual(academicYearKeys.rollovers('org-1'));
  });
});

describe('useDevir — planSatiriEkle kampüs varsayılanı (B8)', () => {
  it('tek kampüslü okulda yeni satırın locationId\'sini o kampüse ayarlar', async () => {
    mockedUseLocations.mockReturnValue(locationValue({ locations: [konumSatiri({ id: 'loc-tek' })] }));
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle();
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBe('loc-tek');
  });

  it('çok kampüslü okulda locationId null kalır', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({ locations: [konumSatiri({ id: 'loc-1' }), konumSatiri({ id: 'loc-2' })] }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle();
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBeNull();
  });

  it('kampüssüz okulda (boş liste) locationId null kalır', async () => {
    mockedUseLocations.mockReturnValue(locationValue({ locations: [] }));
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle();
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBeNull();
  });
});

// G67-D2 (Sonnet-B) — B8'in tamamladığı varsayılan, planHatalari tarafında da
// bir kural gerektiriyor: çok kampüslü okulda kampüssüz (locationId=null) bir
// plan satırı sunucu tarafında (apply RPC'si, Sonnet-A) `gecersiz_girdi` ile
// reddedilir — bu iki test o hatayı kullanıcıya ÖNCEDEN (form doğrulamasında)
// gösterdiğimizi kanıtlar. `hazirla()` çağrısından ÖNCE `useLocations` mock'u
// kurulur (B8 testleri İLE AYNI kalıp) — mevcut 'hatasız planda ileriKilitli
// false' testinin (varsayılan 0-kampüs mock'u) mock'u KIRILMAZ,
// bu describe kendi mock'unu kurar.
describe('useDevir — plan doğrulaması: çok kampüslü okulda kampüs zorunlu (D-2)', () => {
  it('çok kampüslü okulda locationId=null plan satırı kampusGerekli hatası üretir, ileriKilitli true olur', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({ locations: [konumSatiri({ id: 'loc-1' }), konumSatiri({ id: 'loc-2' })] }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle(); // çok kampüslü → locationId null (B8).
    });
    const key = result.current.durum.plan.at(-1)!.key;
    // Ad alanı DOLDURULUR: adBos hatası kampusGerekli iddiasına KARIŞMASIN —
    // ileriKilitli true'nun TEK sebebi kampüs eksikliği olsun diye izole edilir.
    act(() => {
      result.current.planSatiriGuncelle(key, { name: 'Yeni Sınıf' });
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBeNull();
    expect(result.current.planHatalari[key]).toEqual([ACADEMIC_YEAR_METIN.plan.dogrulama.kampusGerekli]);
    expect(result.current.ileriKilitli).toBe(true);
  });

  it('tek kampüslü okulda AYNI senaryoda hata OLUŞMAZ (varsayılan kampüsle dolduğu için)', async () => {
    mockedUseLocations.mockReturnValue(locationValue({ locations: [konumSatiri({ id: 'loc-tek' })] }));
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle(); // tek kampüslü → locationId otomatik dolar (B8).
    });
    const key = result.current.durum.plan.at(-1)!.key;
    act(() => {
      result.current.planSatiriGuncelle(key, { name: 'Yeni Sınıf' });
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBe('loc-tek');
    expect(result.current.planHatalari[key]).toBeUndefined();
    expect(result.current.ileriKilitli).toBe(false);
  });
});

// G78 K4 (Sonnet-B, kart B1/B2) — "Taslaktan devam et": `RolloverSummary`
// artık `criteria`/`resultHash` taşıyor (api.ts G78 K4), `taslaktanDevam()`
// planı/kuralları/tohumu/taslakId'yi taslaktan geri yükler.
describe('useDevir — taslaktanDevam (G78 K4)', () => {
  it('criteria dolu taslakta plan/kurallar/tohum/taslakId geri yüklenir, kaynakAd roster sınıf adından türetilir, kirli false, adim 1', async () => {
    const criteria = saveRolloverCriteria();
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({ id: 'rollover-taslak-1', fromYear: '2026-2027', criteria, resultHash: 'h1' }),
    ]);
    const { result } = await hazirla();
    await waitFor(() => expect(result.current.taslakVar).toBe(true));

    act(() => {
      result.current.taslaktanDevam();
    });

    expect(result.current.durum.plan).toHaveLength(criteria.plan.length);
    expect(result.current.durum.plan[0]?.name).toBe(criteria.plan[0]?.name);
    // roster'daki class-1 sınıfının adı 'Kelebekler' (rosterVerisi varsayılanı).
    expect(result.current.durum.plan[0]?.kaynakAd).toBe('Kelebekler');
    expect(result.current.durum.kurallar).toEqual(criteria.kurallar);
    expect(result.current.durum.seedHex).toBe(criteria.seed);
    expect(result.current.durum.taslakId).toBe('rollover-taslak-1');
    expect(result.current.durum.kirli).toBe(false);
    expect(result.current.durum.adim).toBe(1);
  });

  it('criteria null olan taslakta durumu BOZMAZ (plan roster türetilmiş hâlinde kalır, kirli false, taslakId null)', async () => {
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({ id: 'rollover-taslak-2', fromYear: '2026-2027', criteria: null, resultHash: null }),
    ]);
    const { result } = await hazirla();
    await waitFor(() => expect(result.current.taslakVar).toBe(true));
    const oncekiPlan = result.current.durum.plan;

    act(() => {
      result.current.taslaktanDevam();
    });

    expect(result.current.durum.plan).toEqual(oncekiPlan);
    expect(result.current.durum.kirli).toBe(false);
    expect(result.current.durum.taslakId).toBeNull();
  });
});

// G78 K5 (Sonnet-B, kart B3) — kampüs eşiği artık `locations.length` DEĞİL,
// AKTİF kampüs sayısıdır (`useLocations()` pasif kampüsleri de döndürür —
// bilinçli, sunucu apply RPC'si yalnız erişilebilir/aktif kampüsleri sayar).
describe('useDevir — planSatiriEkle aktif kampüs eşiği (G78 K5)', () => {
  it('1 aktif + 1 pasif kampüste yeni satırın locationId AKTİF kampüsün id\'sidir, kampusGerekli hatası ÜRETİLMEZ', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [konumSatiri({ id: 'loc-aktif', isActive: true }), konumSatiri({ id: 'loc-pasif', isActive: false })],
      }),
    );
    const { result } = await hazirla();

    act(() => {
      result.current.planSatiriEkle();
    });
    const key = result.current.durum.plan.at(-1)!.key;
    act(() => {
      result.current.planSatiriGuncelle(key, { name: 'Yeni Sınıf' });
    });

    expect(result.current.durum.plan.at(-1)?.locationId).toBe('loc-aktif');
    expect(result.current.planHatalari[key]).toBeUndefined();
    expect(result.current.ileriKilitli).toBe(false);
  });
});

// G80 K7 (Sonnet-B) — "son devirden 30 gün" uyarısı: `sonDevir` uygulanmış
// (`status: 'applied'`) kayıtlar arasından EN YENİ `appliedAt`'ı taşıyanı
// seçer; taslak-yalnız veya boş listede `null` kalır.
describe('useDevir — sonDevir (G80 K7)', () => {
  it('birden çok uygulanmış kayıt arasından EN YENİ appliedAt seçilir (gunOnce + toYear)', async () => {
    const onGunOnce = new Date(Date.now() - 10 * 86_400_000).toISOString();
    const cokEskiAppliedAt = new Date(Date.now() - 400 * 86_400_000).toISOString();
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({
        id: 'r-eski',
        status: 'applied',
        fromYear: '2024-2025',
        toYear: '2025-2026',
        appliedAt: cokEskiAppliedAt,
      }),
      rolloverOzeti({
        id: 'r-yeni',
        status: 'applied',
        fromYear: '2026-2027',
        toYear: '2027-2028',
        appliedAt: onGunOnce,
      }),
    ]);
    const { result } = await hazirla();

    expect(result.current.sonDevir).not.toBeNull();
    expect(result.current.sonDevir?.gunOnce).toBe(10);
    expect(result.current.sonDevir?.toYear).toBe('2027-2028');
  });

  it('yalnız taslak kayıtlar ya da boş liste varken sonDevir null kalır', async () => {
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({ id: 'r-taslak', status: 'draft', appliedAt: null }),
    ]);
    const { result: sonucTaslak } = await hazirla();
    expect(sonucTaslak.current.sonDevir).toBeNull();

    mockedFetchRollovers.mockResolvedValue([]);
    const { result: sonucBos } = await hazirla();
    expect(sonucBos.current.sonDevir).toBeNull();
  });
});
