// apps/web/tests/features/distribution/use-dagitim.test.tsx — G66 Dalga C
// (Sonnet-B; görev kartı adım 9-10). `useDagitim`in durum makinesi: öneri
// üretimi (`dagitimOner` TAKLİT — diğer saf yardımcılar `@shared/
// class-distribution`dan GERÇEK kalır, kırmızı-önce ölçütü), elle taşıma
// (`tasimaUygunMu` GERÇEK — kapasite kilidi burada DOĞRULANIR), taslak
// kaydet/aç, uygula (başarı + hata) senaryoları.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../../src/lib/query';
import type {
  DistributionChild,
  DistributionClass,
  DistributionRoster,
  DistributionDraft,
  DistributionDraftCriteria,
} from '../../../src/features/distribution/api';
import type { DagitimSonucu } from '@shared/class-distribution';

vi.mock('../../../src/features/distribution/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/distribution/api')>();
  return {
    ...actual,
    fetchDistributionRoster: vi.fn(),
    saveDistribution: vi.fn(),
    applyDistribution: vi.fn(),
    fetchDistributionDrafts: vi.fn(),
  };
});

// `dagitimOner` TAKLİT, kalan tüm saf yardımcılar (`tasimaUygunMu`,
// `referansTarihi`, `yasHesapla`, `yasKovasi`, `sonucHash`, `seedUret`)
// GERÇEK — görev kartı adım 9 AYNEN.
vi.mock('@shared/class-distribution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared/class-distribution')>();
  return { ...actual, dagitimOner: vi.fn() };
});

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// DÜZELTME TURU 1 (Opus denetimi, yüksek bulgu) — `useCariYil` KANONİK
// kalıpla (görev kartı adım 11) taklit edilir: varsayılan 'turetilmis' döner
// (bu yüzden mevcut testlerin HİÇBİRİ etkilenmez — ayar-senkron efekti
// yalnız `kaynak === 'ayar'` iken koşar), aşağıdaki yeni describe bloğu
// `kaynak`ı bilerek 'ayar'a çevirip yarışı doğrudan doğrular.
vi.mock('../../../src/features/academic-year/use-cari-yil', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/academic-year/use-cari-yil')>()),
  useCariYil: vi.fn(() => ({ yil: '2026-2027', kaynak: 'turetilmis', isPending: false })),
}));

import {
  fetchDistributionRoster,
  saveDistribution,
  applyDistribution,
  fetchDistributionDrafts,
} from '../../../src/features/distribution/api';
import { dagitimOner, sonucHash } from '@shared/class-distribution';
import { DISTRIBUTION_METIN, mapDistributionError } from '../../../src/features/distribution/messages';
import { toast } from '../../../src/components/ui/toast';
import { childrenKeys } from '../../../src/features/children/api';
import { useDagitim } from '../../../src/features/distribution/use-dagitim';
import { useCariYil } from '../../../src/features/academic-year/use-cari-yil';

const mockedFetchRoster = vi.mocked(fetchDistributionRoster);
const mockedSaveDistribution = vi.mocked(saveDistribution);
const mockedApplyDistribution = vi.mocked(applyDistribution);
const mockedFetchDrafts = vi.mocked(fetchDistributionDrafts);
const mockedDagitimOner = vi.mocked(dagitimOner);
const mockedToastError = vi.mocked(toast.error);
const mockedToastSuccess = vi.mocked(toast.success);
const mockedUseCariYil = vi.mocked(useCariYil);

function distChild(overrides: Partial<DistributionChild> = {}): DistributionChild {
  return {
    childId: 'child-1',
    firstName: 'Ayşe',
    lastName: 'Yılmaz',
    birthDate: '2021-03-15',
    gender: 'female',
    classId: null,
    specialEducation: false,
    familyKey: null,
    ...overrides,
  };
}

function distClass(overrides: Partial<DistributionClass> = {}): DistributionClass {
  return {
    classId: 'class-1',
    name: 'Kelebekler',
    capacity: 2,
    ageGroup: null,
    academicYear: '2026-2027',
    locationId: 'loc-1',
    shift: 'sabah',
    mevcut: 0,
    ...overrides,
  };
}

function rosterVerisi(overrides: Partial<DistributionRoster> = {}): DistributionRoster {
  return { cocuklar: [distChild()], siniflar: [distClass()], ...overrides };
}

function bosOneri(): DagitimSonucu {
  return { yerlesen: [], yerlesemeyen: [], sinifOzet: {} };
}

function buildWrapper() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

async function hazirlaVeSecimYap(classIds: string[] = ['class-1']) {
  const { client, wrapper } = buildWrapper();
  const { result } = renderHook(() => useDagitim('org-1'), { wrapper });
  await waitFor(() => expect(result.current.roster.isPending).toBe(false));
  act(() => {
    result.current.secimiGuncelle({ classIds });
  });
  return { client, result };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchRoster.mockResolvedValue(rosterVerisi());
  mockedFetchDrafts.mockResolvedValue([]);
  // Varsayılan: 'turetilmis' — ayar-senkron efekti (`kaynak === 'ayar'`
  // şartı) koşmaz, mevcut testlerin `durum.secim.academicYear`ı yerel
  // `varsayilanAkademikYil()`den GELMEYE devam eder (davranış DEĞİŞMEDİ).
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: false });
});

describe('useDagitim — oneriUret', () => {
  // G78 K2 (rapor 67 #2) — otomatik/yeniden üretim `kirli` DEĞİL; yalnız
  // elle taşıma (`tasi`) kirli true yapar.
  it('dagitimOner çağrılır, adim 2 olur, atamalar oneriden doldurulur ve kirli FALSE olur; ardından elle taşıma kirli TRUE yapar', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });

    expect(mockedDagitimOner).toHaveBeenCalledTimes(1);
    expect(result.current.durum.adim).toBe(2);
    expect(result.current.durum.atamalar['child-1']).toBe('class-1');
    // (a) G78 K2 — üretim kirli DEĞİL.
    expect(result.current.durum.kirli).toBe(false);

    // (b) G78 K2 — elle taşıma (child-1'i class-1'den çıkarma, `tasi`nin `classId === null` dalı —
    // her zaman uygun, engel kontrolü YOK) kirli'yi true yapar.
    act(() => {
      result.current.tasi('child-1', null);
    });
    expect(result.current.durum.kirli).toBe(true);
  });

  it('yenidenUret ilk koşudan FARKLI seedHex ile dagitimOner çağırır', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    const ilkSeed = mockedDagitimOner.mock.calls[0][0].seedHex;

    await act(async () => {
      await result.current.yenidenUret();
    });
    const ikinciSeed = mockedDagitimOner.mock.calls[1][0].seedHex;

    expect(ilkSeed).toMatch(/^[0-9a-f]{64}$/);
    expect(ikinciSeed).toMatch(/^[0-9a-f]{64}$/);
    expect(ikinciSeed).not.toBe(ilkSeed);
  });
});

describe('useDagitim — tasi (K2 sert kısıt)', () => {
  it('kapasite ihlal eden taşımayı sessizce reddeder (atamalar DEĞİŞMEZ)', async () => {
    // class-1 kapasite 1, child-1 zaten class-1'de (sabit) — child-2 boşta.
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [distChild({ childId: 'child-1', classId: 'class-1' }), distChild({ childId: 'child-2', classId: null })],
        siniflar: [distClass({ classId: 'class-1', capacity: 1 })],
      }),
    );
    const { result } = await hazirlaVeSecimYap(['class-1']);

    act(() => {
      result.current.tasi('child-2', 'class-1');
    });

    expect(result.current.durum.atamalar['child-2']).toBeUndefined();
    expect(result.current.durum.kirli).toBe(false);
  });

  it('uygun hedefte atamayı değiştirir ve kirli true olur', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [distChild({ childId: 'child-1', classId: 'class-1' }), distChild({ childId: 'child-2', classId: null })],
        siniflar: [distClass({ classId: 'class-1', capacity: 2 })],
      }),
    );
    const { result } = await hazirlaVeSecimYap(['class-1']);

    act(() => {
      result.current.tasi('child-2', 'class-1');
    });

    expect(result.current.durum.atamalar['child-2']).toBe('class-1');
    expect(result.current.durum.kirli).toBe(true);
  });
});

describe('useDagitim — taslagiKaydet', () => {
  it('saveDistribution doğru criteria/result/resultHash ile çağrılır, taslakId set edilir', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockResolvedValue('draft-99');
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });

    expect(mockedSaveDistribution).toHaveBeenCalledTimes(1);
    const cagri = mockedSaveDistribution.mock.calls[0][0];
    expect(cagri.organizationId).toBe('org-1');
    expect(cagri.id).toBeUndefined();
    expect(cagri.period).toBe(result.current.durum.secim.academicYear);
    expect(cagri.criteria.mod).toBe('sinifsizlar');
    expect(cagri.criteria.classIds).toEqual(['class-1']);
    expect(cagri.criteria.locationId).toBeNull();
    expect(cagri.result).toEqual({ yerlesen: [{ childId: 'child-1', classId: 'class-1' }], yerlesemeyen: [] });
    const beklenenHash = await sonucHash({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
    });
    expect(cagri.resultHash).toBe(beklenenHash);
    expect(result.current.durum.taslakId).toBe('draft-99');
    expect(result.current.durum.kirli).toBe(false);
  });

  // G66 Dalga D-1 (T-1) — kaydet başarısında geri bildirim.
  it('başarıda toast.success taslakAlani.kaydedildi metniyle çağrılır', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockResolvedValue('draft-100');
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });

    expect(mockedToastSuccess).toHaveBeenCalledWith(DISTRIBUTION_METIN.taslakAlani.kaydedildi);
  });
});

describe('useDagitim — uygula', () => {
  it('başarı: applyDistribution çağrılır, adim 3 olur, childrenKeys.all(orgId) invalidate edilir', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockResolvedValue('draft-1');
    mockedApplyDistribution.mockResolvedValue({ yerlesen: 1, degisen: 0 });
    const { client, result } = await hazirlaVeSecimYap();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });
    await act(async () => {
      await result.current.uygula();
    });

    expect(mockedApplyDistribution).toHaveBeenCalledWith('org-1', 'draft-1');
    expect(result.current.durum.adim).toBe(3);
    expect(result.current.durum.sonuc).toEqual({ yerlesen: 1, degisen: 0 });
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: childrenKeys.all('org-1') }),
    );
  });

  it('kapasite_asimi hatasında toast.error mapDistributionError metniyle eşleşir ve roster yeniden çekilir', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockResolvedValue('draft-1');
    mockedApplyDistribution.mockRejectedValue(new Error('kapasite_asimi'));
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });
    const cagriSayisiOnce = mockedFetchRoster.mock.calls.length;

    await act(async () => {
      await result.current.uygula();
    });

    expect(mockedToastError).toHaveBeenCalledWith(mapDistributionError(new Error('kapasite_asimi')));
    expect(mockedFetchRoster.mock.calls.length).toBeGreaterThan(cagriSayisiOnce);
  });

  it('taslakId null iken ÖNCE saveDistribution SONRA applyDistribution çağırır (sıra doğrulanır)', async () => {
    const sira: string[] = [];
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockImplementation(async () => {
      sira.push('save');
      return 'draft-siralama';
    });
    mockedApplyDistribution.mockImplementation(async () => {
      sira.push('apply');
      return { yerlesen: 1, degisen: 0 };
    });
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    expect(result.current.durum.taslakId).toBeNull();

    await act(async () => {
      await result.current.uygula();
    });

    expect(sira).toEqual(['save', 'apply']);
    expect(mockedApplyDistribution).toHaveBeenCalledWith('org-1', 'draft-siralama');
  });
});

// G66 Dalga D-1 (T-2) — adım 2'den kapsama (adım 1) dönüş.
describe('useDagitim — kapsamaDon', () => {
  it('adim 1e döner, oneri/atamalar/sonuc sıfırlanır, kirli false olur; seedHex/taslakId/taslakBaslik/secim/kurallar KORUNUR', async () => {
    mockedDagitimOner.mockResolvedValue({
      yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
      yerlesemeyen: [],
      sinifOzet: {},
    });
    mockedSaveDistribution.mockResolvedValue('draft-55');
    const { result } = await hazirlaVeSecimYap();

    await act(async () => {
      await result.current.oneriUret();
    });
    act(() => {
      result.current.baslikGuncelle('Kapsama dön testi');
    });
    await act(async () => {
      await result.current.taslagiKaydet();
    });
    // Kaydettikten SONRA elle bir taşıma yap — kirli TEKRAR true olsun.
    act(() => {
      result.current.tasi('child-1', null);
    });
    expect(result.current.durum.kirli).toBe(true);
    expect(result.current.durum.oneri).not.toBeNull();

    const oncekiSecim = result.current.durum.secim;
    const oncekiKurallar = result.current.durum.kurallar;
    const oncekiSeed = result.current.durum.seedHex;

    act(() => {
      result.current.kapsamaDon();
    });

    expect(result.current.durum.adim).toBe(1);
    expect(result.current.durum.oneri).toBeNull();
    expect(result.current.durum.atamalar).toEqual({});
    expect(result.current.durum.kirli).toBe(false);
    expect(result.current.durum.sonuc).toBeNull();
    expect(result.current.durum.secim).toEqual(oncekiSecim);
    expect(result.current.durum.kurallar).toEqual(oncekiKurallar);
    expect(result.current.durum.seedHex).toBe(oncekiSeed);
    expect(result.current.durum.taslakId).toBe('draft-55');
    expect(result.current.durum.taslakBaslik).toBe('Kapsama dön testi');
  });
});

describe('useDagitim — taslakAc', () => {
  it('period/title/id/seed yüklenir; sonraki oneriUret SAKLI tohumu kullanır', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const taslak: DistributionDraft = {
      id: 'draft-77',
      title: 'Eylül Yerleşimi',
      period: varsayilanYil,
      status: 'draft',
      seed: 'a'.repeat(64),
      resultHash: 'b'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: null,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    expect(result.current.durum.secim.academicYear).toBe(varsayilanYil);
    expect(result.current.durum.taslakId).toBe('draft-77');
    expect(result.current.durum.taslakBaslik).toBe('Eylül Yerleşimi');
    expect(result.current.durum.seedHex).toBe('a'.repeat(64));
    expect(result.current.durum.kirli).toBe(false);

    await act(async () => {
      await result.current.oneriUret();
    });

    expect(mockedDagitimOner).toHaveBeenCalledWith(expect.objectContaining({ seedHex: 'a'.repeat(64) }));
  });

  it('criteria DOLU taslak açılınca secim.mod/classIds/locationId ve kurallar TASLAKTAN gelir, academicYear = period', async () => {
    const { result } = await hazirlaVeSecimYap([]);

    const kriter: DistributionDraftCriteria = {
      mod: 'yeniden_dengele',
      classIds: ['class-9', 'class-10'],
      locationId: 'loc-9',
      kurallar: { cinsiyet: false, yas: true, kardes: false, ozelEgitimTavan: 3 },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-88',
      title: 'Kriterli Taslak',
      period: '2027-2028',
      status: 'draft',
      seed: 'c'.repeat(64),
      resultHash: 'd'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    expect(result.current.durum.secim).toEqual({
      academicYear: '2027-2028',
      locationId: 'loc-9',
      mod: 'yeniden_dengele',
      classIds: ['class-9', 'class-10'],
    });
    expect(result.current.durum.kurallar).toEqual({
      cinsiyet: false,
      yas: true,
      kardes: false,
      ozelEgitimTavan: 3,
    });
    expect(result.current.durum.taslakId).toBe('draft-88');
  });

  it('criteria NULL taslak açılınca yalnız period/id/title/seed yüklenir, mevcut kapsam/kurallar korunur', async () => {
    const { result } = await hazirlaVeSecimYap(['class-1']);
    act(() => {
      result.current.kurallariGuncelle({ cinsiyet: false });
    });
    const oncekiSecim = result.current.durum.secim;
    const oncekiKurallar = result.current.durum.kurallar;

    const taslak: DistributionDraft = {
      id: 'draft-99',
      title: 'Kriterisiz Taslak',
      period: '2029-2030',
      status: 'draft',
      seed: 'e'.repeat(64),
      resultHash: 'f'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: null,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    expect(result.current.durum.secim).toEqual({ ...oncekiSecim, academicYear: '2029-2030' });
    expect(result.current.durum.kurallar).toEqual(oncekiKurallar);
    expect(result.current.durum.taslakId).toBe('draft-99');
    expect(result.current.durum.taslakBaslik).toBe('Kriterisiz Taslak');
    expect(result.current.durum.seedHex).toBe('e'.repeat(64));
  });

  // G66 Dalga D-1 (T-5) — uygulanmış taslak KOPYA olarak açılır.
  it('status="applied" taslak KOPYA olarak açılır: taslakId null, başlık " (kopya)" ekli, seed KORUNUR', async () => {
    const { result } = await hazirlaVeSecimYap(['class-1']);

    const taslak: DistributionDraft = {
      id: 'draft-applied-1',
      title: 'Eylül Yerleşimi',
      period: result.current.durum.secim.academicYear,
      status: 'applied',
      seed: 'f'.repeat(64),
      resultHash: 'a'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: '2026-01-02T00:00:00Z',
      criteria: null,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    expect(result.current.durum.taslakId).toBeNull();
    expect(result.current.durum.taslakBaslik).toBe(`Eylül Yerleşimi${DISTRIBUTION_METIN.taslakListesi.kopyaEki}`);
    expect(result.current.durum.seedHex).toBe('f'.repeat(64));
    expect(result.current.durum.kirli).toBe(false);
    expect(result.current.durum.adim).toBe(1);
  });
});

// G66 Dalga D-1 (T-4) — taslak açınca criteria doluysa roster hazır olur
// olmaz KAYITLI tohumla otomatik öneri üretilir ve adım 2'ye geçilir.
describe('useDagitim — taslakAc otomatik öneri (T-4)', () => {
  it('criteria DOLU + classIds doluyken roster hazır olunca dagitimOner KAYITLI tohumla çağrılır ve adim 2 olur', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const kriter: DistributionDraftCriteria = {
      mod: 'sinifsizlar',
      classIds: ['class-1'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-otomatik',
      title: 'Otomatik Öneri Taslağı',
      period: varsayilanYil,
      status: 'draft',
      seed: '9'.repeat(64),
      resultHash: '8'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(2));
    expect(mockedDagitimOner).toHaveBeenCalledWith(expect.objectContaining({ seedHex: '9'.repeat(64) }));
    expect(result.current.durum.taslakId).toBe('draft-otomatik');
  });

  it('criteria NULL iken adim 1de kalır, dagitimOner ÇAĞRILMAZ (bugünkü davranış korunur)', async () => {
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const taslak: DistributionDraft = {
      id: 'draft-kriterisiz-2',
      title: 'Kriterisiz',
      period: varsayilanYil,
      status: 'draft',
      seed: '7'.repeat(64),
      resultHash: '6'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: null,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    // Efekt (varsa) mikro görevleri boşaltmak için bir tık beklenir; bayrak
    // hiç kurulmadığından adim 1'de kalmalı.
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.durum.adim).toBe(1);
    expect(mockedDagitimOner).not.toHaveBeenCalled();
  });

  // rapor 67 #3 — status='applied' + criteria DOLU (kesişim): taslak KOPYA
  // olarak açılır (taslakId null, başlık kopya ekli, seed KORUNUR) VE
  // kapsam/kurallar criteria'dan gelir VE otomatik öneri tetiklenir.
  it('status="applied" + criteria DOLU: KOPYA açılır, secim criteria\'dan gelir, otomatik öneri tetiklenir', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const kriter: DistributionDraftCriteria = {
      mod: 'sinifsizlar',
      classIds: ['class-1'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-applied-kesisim',
      title: 'Uygulanmış Kriterli',
      period: varsayilanYil,
      status: 'applied',
      seed: '3'.repeat(64),
      resultHash: 'x'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: '2026-01-02T00:00:00Z',
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    expect(result.current.durum.taslakId).toBeNull();
    expect(result.current.durum.taslakBaslik).toBe(`${taslak.title}${DISTRIBUTION_METIN.taslakListesi.kopyaEki}`);
    expect(result.current.durum.seedHex).toBe('3'.repeat(64));
    expect(result.current.durum.secim.classIds).toEqual(kriter.classIds);

    await waitFor(() => expect(result.current.durum.adim).toBe(2));
    expect(mockedDagitimOner).toHaveBeenCalledWith(expect.objectContaining({ seedHex: '3'.repeat(64) }));
  });
});

// G78 K3 (rapor 67 #4) — taslak KAYITLI tohumla otomatik yeniden üretildiğinde
// üretilen sonucun hash'i taslağın kayıtlı `resultHash`'i ile karşılaştırılır.
describe('useDagitim — kayitliSonuctanFarkli (G78 K3)', () => {
  it('otomatik öneri KAYITLI hash\'ten FARKLI sonuç üretirse kayitliSonuctanFarkli true olur', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const kriter: DistributionDraftCriteria = {
      mod: 'sinifsizlar',
      classIds: ['class-1'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-kadro-degisti',
      title: 'Kadro Değişmiş',
      period: varsayilanYil,
      status: 'draft',
      seed: '5'.repeat(64),
      // Gerçek bir hash DEĞİL — bosOneri()'nin ({ yerlesen: [], yerlesemeyen: [] })
      // gerçek hash'inden KESİNLİKLE farklı (sonucHash SHA-256 hex döner).
      resultHash: 'eski-kayitli-hash-bu-asla-gercek-sha256-olamaz',
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(2));
    expect(result.current.durum.kayitliSonuctanFarkli).toBe(true);
  });

  it('otomatik öneri KAYITLI hash İLE AYNI sonucu üretirse kayitliSonuctanFarkli false olur', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;
    // bosOneri()'nin ({ yerlesen: [], yerlesemeyen: [] }) GERÇEK hash'i.
    const kayitliHash = await sonucHash({ yerlesen: [], yerlesemeyen: [] });

    const kriter: DistributionDraftCriteria = {
      mod: 'sinifsizlar',
      classIds: ['class-1'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-kadro-ayni',
      title: 'Kadro Aynı',
      period: varsayilanYil,
      status: 'draft',
      seed: '4'.repeat(64),
      resultHash: kayitliHash,
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(2));
    expect(result.current.durum.kayitliSonuctanFarkli).toBe(false);
  });
});

// G78 K19-c (Sonnet-A, BA7) — `kapsamaDon` `acilanHash`i SIFIRLIYORDU: adım
// 1'e dönüp yeniden üretince "Kadro değişmiş" uyarısı bir daha ÇIKMAZDI.
// `kapsamaDon` artık yalnız `kayitliSonuctanFarkli: false` yazar, `acilanHash`
// KORUNUR — yeniden üretimde bayrak yine true olmalı.
describe('useDagitim — kapsamaDon uyarı kalıcılığı (G78 K19-c)', () => {
  it('taslak açılıp otomatik öneri KAYITLI hashten farklı üretilince true olur; kapsamaDon SONRASI yeniden üretimde de true KALIR', async () => {
    mockedDagitimOner.mockResolvedValue(bosOneri());
    const { result } = await hazirlaVeSecimYap([]);
    const varsayilanYil = result.current.durum.secim.academicYear;

    const kriter: DistributionDraftCriteria = {
      mod: 'sinifsizlar',
      classIds: ['class-1'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
      referansTarihi: '2026-09-01',
    };
    const taslak: DistributionDraft = {
      id: 'draft-kapsama-don',
      title: 'Kapsama Dön Testi',
      period: varsayilanYil,
      status: 'draft',
      seed: '3'.repeat(64),
      // Gerçek bir hash DEĞİL — bosOneri()'nin GERÇEK hash'inden farklı.
      resultHash: 'eski-hash',
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: kriter,
    };

    act(() => {
      result.current.taslakAc(taslak);
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(2));
    expect(result.current.durum.kayitliSonuctanFarkli).toBe(true);

    act(() => {
      result.current.kapsamaDon();
    });
    expect(result.current.durum.adim).toBe(1);

    await act(async () => {
      await result.current.oneriUret();
    });

    expect(result.current.durum.kayitliSonuctanFarkli).toBe(true);
  });
});

// DÜZELTME TURU 1 (Opus denetimi, yüksek bulgu) — `cariYilUygulandiRef`in
// yalnız efekt koştuğunda değil, KULLANICI KAYNAKLI eylemlerde de (`secimiGuncelle`
// gövdesi + `taslakAc`) true'ya çekildiğini doğrudan doğrular: hem "ayar baştan
// hazırsa senkronlanır" (pozitif yol) hem de "kullanıcı önce davranırsa ayarın
// GEÇ gelen değeri onu EZMEZ" (bulgudaki iki senaryo — geniş yol `secimiGuncelle`,
// dar yol `taslakAc`).
describe('useDagitim — cariYil senkronu (DÜZELTME TURU 1)', () => {
  it('kaynak baştan "ayar" ise secim.academicYear ayar değerine senkronlanır', async () => {
    mockedUseCariYil.mockReturnValue({ yil: '2031-2032', kaynak: 'ayar', isPending: false });
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useDagitim('org-1'), { wrapper });

    await waitFor(() => expect(result.current.roster.isPending).toBe(false));
    await waitFor(() => expect(result.current.durum.secim.academicYear).toBe('2031-2032'));
  });

  it('kullanıcı secimiGuncelle ile yıl seçtikten SONRA ayar "ayar"a dönerse kullanıcının seçimi EZİLMEZ (geniş yol)', async () => {
    // Ayar sorgusu henüz beklemede (`isPending: true`, `kaynak: 'turetilmis'`) —
    // bulgudaki "ilk fetchOrganizationSettings geçici hatayla düşer / henüz
    // çözülmemiştir" durumunun taklidi.
    mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: true });
    const { wrapper } = buildWrapper();
    const { result, rerender } = renderHook(() => useDagitim('org-1'), { wrapper });
    await waitFor(() => expect(result.current.roster.isPending).toBe(false));

    act(() => {
      result.current.secimiGuncelle({ academicYear: '2099-2100' });
    });
    expect(result.current.durum.secim.academicYear).toBe('2099-2100');

    // Ayar sorgusu GEÇ çözülür (ör. sekmeye geri dönüşte yeniden deneme
    // başarılı olur) — kullanıcının SEÇTİĞİ yıl artık EZİLMEMELİ.
    mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
    act(() => {
      rerender();
    });

    expect(result.current.durum.secim.academicYear).toBe('2099-2100');
  });

  it('taslakAc ile taslak açıldıktan SONRA ayar "ayar"a dönerse taslağın yılı EZİLMEZ (dar yol)', async () => {
    mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: true });
    const { wrapper } = buildWrapper();
    const { result, rerender } = renderHook(() => useDagitim('org-1'), { wrapper });
    await waitFor(() => expect(result.current.roster.isPending).toBe(false));

    const taslak: DistributionDraft = {
      id: 'draft-yaris',
      title: 'Yarış Testi',
      period: '2099-2100',
      status: 'draft',
      seed: 'c'.repeat(64),
      resultHash: 'd'.repeat(64),
      updatedAt: '2026-01-01T00:00:00Z',
      appliedAt: null,
      criteria: null,
    };
    act(() => {
      result.current.taslakAc(taslak);
    });
    expect(result.current.durum.secim.academicYear).toBe('2099-2100');

    mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
    act(() => {
      rerender();
    });

    expect(result.current.durum.secim.academicYear).toBe('2099-2100');
  });
});

// G80 K6 (Ağustos kuralı, envanter Rev. 2 §A6) — varsayılan seçim yılı artık
// `@shared/onboarding.defaultAcademicYear`den (Ağustos eşiği) türetilir; eski
// Eylül eşiğinde (`ay >= 9`) 15 Ağustos hâlâ ÖNCEKİ akademik yılı üretirdi.
describe('useDagitim — varsayılan academicYear (G80 Ağustos kuralı)', () => {
  afterEach(() => {
    // calendar.test.tsx'teki afterEach `vi.useRealTimers()` kalıbı — `vi.setSystemTime`in sahtelediği `Date`'i
    // sonraki testlere SIZDIRMAMAK için (children-form.test.tsx'teki afterEach `vi.useRealTimers()` İLE AYNI).
    vi.useRealTimers();
  });

  it('15 Ağustos 2026\'da kaynak "turetilmis" iken secim.academicYear "2026-2027" olur (eski Eylül kuralında "2025-2026" idi)', async () => {
    vi.setSystemTime(new Date(2026, 7, 15)); // 15 Ağustos 2026
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useDagitim('org-1'), { wrapper });

    await waitFor(() => expect(result.current.roster.isPending).toBe(false));
    expect(result.current.durum.secim.academicYear).toBe('2026-2027');
  });
});
