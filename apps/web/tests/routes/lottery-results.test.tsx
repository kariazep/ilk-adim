// apps/web/tests/routes/lottery-results.test.tsx
// /lottery/results (Aşama 12 Görev 11) — kura sonuçları + kayda dönüştürme
// ekranı. G41 Kura v2 Görev 16 — TAM YENİDEN YAZIM: durum-bazlı gövde
// (draft/locked/drawn/approved), grup sekmeleri, havuz dışı, karşılanamayan/
// gevşeme bölümü, yedek çağırma, meta düzenleme, vazgeçti, enroll v2 sapma,
// tutanak + denetim eki indirme. lottery-draw.test.tsx İLE AYNI mock kalıbı
// (lottery/api kısmi mock).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { CriteriaV2Input } from '@shared/lottery';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LotteryRow, LotteryResultRow, LotteryUnmetData, PlacementEventRow, HavuzDisiRow } from '../../src/features/lottery/api';
import type { ClassSummary } from '../../src/features/classes/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// G111 Koşu A (D11/D15) — sayfa dönem varsayılanını ve seçeneklerini okulun cari
// yılından türetir (`useCariYil`); gerçek istemciye (organization_settings
// SELECT) HİÇ GİDİLMEZ, yıl ve bekleme durumu testten belirlenir.
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchLotteries: vi.fn(),
    fetchLotteryResults: vi.fn(),
    fetchUnmetRequests: vi.fn(),
    fetchLotteryPlacementEvents: vi.fn(),
    fetchHavuzDisiApplications: vi.fn(),
    fetchLotterySnapshot: vi.fn(),
    approveLottery: vi.fn(),
    generateLotteryReport: vi.fn(),
    getLotteryMinutesUrl: vi.fn(),
    enrollApplication: vi.fn(),
    promoteReserve: vi.fn(),
    withdrawPlacedApplication: vi.fn(),
    saveLotteryMeta: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil, type CariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  lotteryKeys,
  fetchLotteries,
  fetchLotteryResults,
  fetchUnmetRequests,
  fetchLotteryPlacementEvents,
  fetchHavuzDisiApplications,
  fetchLotterySnapshot,
  approveLottery,
  generateLotteryReport,
  getLotteryMinutesUrl,
  enrollApplication,
  promoteReserve,
  withdrawPlacedApplication,
  saveLotteryMeta,
  LotteryDetailError,
} from '../../src/features/lottery/api';
import { fetchClasses } from '../../src/features/classes/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import LotteryResultsPage from '../../src/routes/lottery/results';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchLotteries = vi.mocked(fetchLotteries);
const mockedFetchLotteryResults = vi.mocked(fetchLotteryResults);
const mockedFetchUnmetRequests = vi.mocked(fetchUnmetRequests);
const mockedFetchLotteryPlacementEvents = vi.mocked(fetchLotteryPlacementEvents);
const mockedFetchHavuzDisiApplications = vi.mocked(fetchHavuzDisiApplications);
const mockedFetchLotterySnapshot = vi.mocked(fetchLotterySnapshot);
const mockedApproveLottery = vi.mocked(approveLottery);
const mockedGenerateLotteryReport = vi.mocked(generateLotteryReport);
const mockedGetLotteryMinutesUrl = vi.mocked(getLotteryMinutesUrl);
const mockedEnrollApplication = vi.mocked(enrollApplication);
const mockedPromoteReserve = vi.mocked(promoteReserve);
const mockedWithdrawPlacedApplication = vi.mocked(withdrawPlacedApplication);
const mockedSaveLotteryMeta = vi.mocked(saveLotteryMeta);
const mockedFetchClasses = vi.mocked(fetchClasses);

// D12 — eskiden `defaultApplicationPeriod()` (takvim); artık sabit: cari yıl
// (`beforeEach`te 2026-2027) + 1. Fikstürler gerçek saate bağlı kalmaz.
const DONEM = '2027-2028';

const CRITERIA_V2_FIXTURE: CriteriaV2Input = {
  version: 2,
  template: 'ozel',
  reference_date: '2027-09-30',
  show_initials: false,
  age_groups: [
    {
      key: 'bes_yas',
      label: '5 Yaş',
      min_months: 57,
      max_months: 71,
      quota: 30,
      reserve_count: 10,
      class_ids: ['class-1'],
    },
  ],
  priority_tiers: [['sibling']],
  family_unit: false,
  balance: { gender: false, age: false },
  inclusion_max_per_class: 2,
  class_capacity_max: 20,
};

const CRITERIA_V2_IKI_GRUP: CriteriaV2Input = {
  ...CRITERIA_V2_FIXTURE,
  age_groups: [
    { key: 'bes_yas', label: '5 Yaş', min_months: 57, max_months: 71, quota: 30, reserve_count: 10, class_ids: ['class-1'] },
    { key: 'dort_yas', label: '4 Yaş', min_months: 45, max_months: 56, quota: 20, reserve_count: 6, class_ids: ['class-2'] },
  ],
};

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function lotteryRow(overrides: Partial<LotteryRow> = {}): LotteryRow {
  return {
    id: 'lot-1',
    period: DONEM,
    title: '2027-2028 Asıl Kura',
    quota: 30,
    reserveCount: 10,
    criteria: CRITERIA_V2_FIXTURE,
    status: 'drawn',
    seedHash: 'hash-seed',
    seed: 'seed-acik',
    resultHash: 'hash-sonuc',
    verifyCode: 'abc123',
    lockedAt: '2027-02-01T09:00:00Z',
    drawnAt: '2027-02-01T09:00:01Z',
    approvedAt: null,
    minutesUrl: null,
    createdAt: '2027-01-10T10:00:00Z',
    plannedDate: null,
    lockNo: 1,
    unlockCount: 0,
    rulesHash: 'hash-rules',
    commissionMembers: ['Ayşe Yılmaz'],
    ceremonyNotes: null,
    publicUntil: null,
    ...overrides,
  };
}

function resultRow(overrides: Partial<LotteryResultRow> = {}): LotteryResultRow {
  return {
    id: 'res-1',
    rank: 1,
    outcome: 'placed',
    applicationId: 'app-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    applicationStatus: 'placed',
    ageGroupKey: 'bes_yas',
    candidateNo: 1,
    placementKind: 'kura',
    classId: null,
    withdrawnAfterLock: false,
    ...overrides,
  };
}

function classSummary(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: null,
    capacity: null,
    academicYear: DONEM,
    shift: 'sabah',
    colorIndex: 1,
    childCount: 0,
    teachers: [],
    ...overrides,
  };
}

function unmetData(overrides: Partial<LotteryUnmetData> = {}): LotteryUnmetData {
  return { requests: [], relaxations: [], ...overrides };
}

function placementEvent(overrides: Partial<PlacementEventRow> = {}): PlacementEventRow {
  return {
    id: 'pe-1',
    kind: 'vacated',
    applicationId: 'app-1',
    fromCandidateNo: 1,
    toCandidateNo: null,
    classId: 'class-1',
    split: false,
    note: null,
    createdAt: '2027-02-02T10:00:00Z',
    ...overrides,
  };
}

function havuzDisiRow(overrides: Partial<HavuzDisiRow> = {}): HavuzDisiRow {
  return {
    id: 'app-9',
    childFirstName: 'Deniz',
    childLastName: 'Kara',
    positionReasonCode: 'yas_disi',
    positionNote: null,
    status: 'pending',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient(), initialPath = '/') {
  const router = createMemoryRouter([{ path: '/', element: <LotteryResultsPage /> }], {
    initialEntries: [initialPath],
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: 'loc-1',
        organizationId: 'org-1',
        name: 'Merkez',
        code: null,
        city: null,
        district: null,
        address: null,
        phone: null,
        email: null,
        capacity: null,
        isActive: true,
      },
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  // G111 Koşu A — `resetAllMocks` dönüş değerini siler; sayfa `cariYil.yil`
  // okuduğundan bu satır ondan HEMEN SONRA gelmelidir.
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchClasses.mockResolvedValue([classSummary()]);
  mockedFetchUnmetRequests.mockResolvedValue(unmetData());
  mockedFetchLotteryPlacementEvents.mockResolvedValue([]);
  mockedFetchHavuzDisiApplications.mockResolvedValue([]);
  mockedFetchLotterySnapshot.mockResolvedValue(null);
});

// `vi.setSystemTime` (sahte zamanlayıcı OLMADAN, yalnız Date taklidi) kullanan
// testlerin tarihi sonraki testlere SIZMASIN diye.
afterEach(() => {
  vi.useRealTimers();
});

describe('LotteryResultsPage — yükleniyor/hata', () => {
  it('kura listesi sorgusu yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('kura listesi sorgusu hata verirse mesaj + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: LOTTERY_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchLotteries.mockResolvedValue([lotteryRow()]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    await user.click(tekrarDene);

    await screen.findByText(LOTTERY_METIN.sonuclar.asilListesi);
  });
});

describe('LotteryResultsPage — boş/çekilmedi/kilitli durumları', () => {
  it('dönemde hiç kura yoksa "Bu dönemde kura yok" + Kura Oluştur linki', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.sonuclar.bos.baslik)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: LOTTERY_METIN.cekim.kuraOlustur });
    expect(link).toHaveAttribute('href', `/lottery/draw?period=${DONEM}`);
  });

  // E-4 (G93 devir) — kura yokken (boş durum) PageContainer'ı da `description`
  // alır; G93-E'nin sayfa açıklaması testi ('G93-E — sayfa açıklaması …') kalıbı AYNEN.
  it('G93-F/E-4 — kura yokken boş durumda da sayfa açıklaması LOTTERY_METIN.sonuclar.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.sonuclar.aciklama)).toBeInTheDocument();
  });

  // K-G113-15 — taslak dalındaki boş durum eylemi (Kura bağlantısı) kaldırıldı: "Kura" yalnız "Kayıt ve
  // Kura sekmeleri" satırındaki sekmedir (aynı hedef, /lottery/draw). Kura yokken (kuraOlustur) ve kilitli
  // dalda (kontrolEkraninaGit) bağlantılar kalır; aşağıdaki testler onları ayrıca sabitler. `getAllByRole`
  // ile aynı adlı TÜM bağlantılar sayılır: sekme satırı içindeki 1, dışındaki 0.
  it('seçili kura draft ise "Bu kura henüz çekilmedi" gösterir; fetchLotteryResults ÇAĞRILMAZ; "Kura" bağlantısı yalnız sekme satırında', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.sonuclar.cekilmedi.baslik)).toBeInTheDocument();
    expect(mockedFetchLotteryResults).not.toHaveBeenCalled();

    const sekmeSatiri = screen.getByRole('navigation', { name: 'Kayıt ve Kura sekmeleri' });
    const kuraBaglantilari = screen.getAllByRole('link', { name: LOTTERY_METIN.cekim.baslik });
    expect(kuraBaglantilari.filter((baglanti) => sekmeSatiri.contains(baglanti))).toHaveLength(1);
    expect(kuraBaglantilari.filter((baglanti) => !sekmeSatiri.contains(baglanti))).toHaveLength(0);
  });

  // Görev 15'in "kapsam dışı" bulgusu kapanır: locked artık AÇIKÇA bir bilgi
  // bloğu gösterir, boş asil/yedek listelerine DÜŞMEZ.
  it('seçili kura locked ise bilgi bloğu + Kontrol Ekranına Git + Meta Düzenle gösterir; fetchLotteryResults ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked', lockNo: 2 })]);
    mockedFetchLotterySnapshot.mockResolvedValue({ payloadHash: 'hash-payload', entryCount: 42 });
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.sonuclar.kilitliBilgi.baslik)).toBeInTheDocument();
    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(mockedFetchLotteryResults).not.toHaveBeenCalled();
    // Y7-4 (K-Y7-20) — doğrulama kodu satırda dolu olsa da ekranda gösterilmez.
    expect(screen.queryByText(/abc123/)).not.toBeInTheDocument();

    const kontrolLink = screen.getByRole('link', { name: LOTTERY_METIN.sonuclar.kilitliBilgi.kontrolEkraninaGit });
    expect(kontrolLink).toHaveAttribute('href', `/lottery/draw?period=${DONEM}&kuraId=lot-1`);
    expect(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.metaDuzenle.buton })).toBeInTheDocument();
  });
});

describe('LotteryResultsPage — grup sekmeleri + doğrudan/asil/yedek listeleri', () => {
  it('tek grup varken sekme ÇUBUĞU render EDİLMEZ ama doğrudan/asil/yedek bölümleri görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({ id: 'res-0', rank: 1, candidateNo: 1, outcome: 'placed', placementKind: 'dogrudan', childFirstName: 'Zeynep', childLastName: 'Ak' }),
      resultRow({ id: 'res-1', rank: 2, candidateNo: 2, outcome: 'placed', childFirstName: 'Elif', childLastName: 'Demir' }),
      resultRow({ id: 'res-2', rank: 31, candidateNo: 31, outcome: 'reserve', childFirstName: 'Can', childLastName: 'Yıldız' }),
    ]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.asilListesi);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.sonuclar.dogrudanListesi)).toBeInTheDocument();
    expect(screen.getByText('Zeynep Ak')).toBeInTheDocument();
    expect(screen.getByText('Elif Demir')).toBeInTheDocument();
    expect(screen.getByText('Asil · Sıra 2')).toBeInTheDocument();
    expect(screen.getByText('Can Yıldız')).toBeInTheDocument();
    expect(screen.getByText('Yedek · Sıra 31')).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.sonuclar.adayNoEtiketi(2))).toBeInTheDocument();
  });

  // G93-E (Görev B1d, D-2) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması LOTTERY_METIN.sonuclar.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ id: 'res-0' })]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.sonuclar.aciklama)).toBeInTheDocument();
  });

  it('birden çok grupta sekme çubuğu render edilir; sekme değiştirince ilgili grubun adayları görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved', criteria: CRITERIA_V2_IKI_GRUP })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({ id: 'res-1', ageGroupKey: 'bes_yas', childFirstName: 'Elif', childLastName: 'Demir' }),
      resultRow({ id: 'res-2', ageGroupKey: 'dort_yas', candidateNo: 40, childFirstName: 'Kaan', childLastName: 'Su' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('tablist');
    expect(screen.getByText('Elif Demir')).toBeInTheDocument();
    expect(screen.queryByText('Kaan Su')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '4 Yaş' }));
    await screen.findByText('Kaan Su');
    expect(screen.queryByText('Elif Demir')).not.toBeInTheDocument();
  });

  it('v1 (eski) kura — criteria.version YOKSA tek sabit sekmeye düşer, ÇÖKMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ status: 'approved', criteria: { tiers: [], tieNote: null } }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ ageGroupKey: 'v1' })]);
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(LOTTERY_METIN.sonuclar.grup.eskiKuraEtiketi)).toBeInTheDocument();
  });

  it('sınıfı atanmış (class_id dolu) bir adayda ClassBadge görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ classId: 'class-1' })]);
    mockedFetchClasses.mockResolvedValue([classSummary({ id: 'class-1', name: 'Kelebekler', colorIndex: 2 })]);
    renderPage();

    const badge = await screen.findByText('Kelebekler');
    expect(badge.className).toContain('bg-class-2/10');
  });

  it('çekilmiş (withdrawnAfterLock) bir aday "Çekildi" rozeti gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ withdrawnAfterLock: true })]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.cekildiRozeti);
  });

  it('boş asil/yedek bölümü "—" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ outcome: 'placed' })]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.yedekListesi);
    const yedekBaslik = screen.getByText(LOTTERY_METIN.sonuclar.yedekListesi);
    const yedekBolum = yedekBaslik.closest('section');
    expect(within(yedekBolum as HTMLElement).getByText('—')).toBeInTheDocument();
  });

  // Düzeltme turu 1 (B3, kontrolör kararı) — §5.7 muafiyeti `applications.
  // status='placed'`e bağlıdır, kuranın drawn/approved OLMASI FARK ETMEZ;
  // "Vazgeçti İşaretle" artık drawn'da da görünür. "Kayda Dönüştür" YALNIZ
  // approved'da kalır (kesin kayıt RPC'si `kura_onaysiz` ile drawn'ı reddeder).
  it('drawn kurada Kayda Dönüştür GÖRÜNMEZ ama Vazgeçti İşaretle GÖRÜNÜR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'drawn' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ applicationStatus: 'placed' })]);
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.vazgecti.buton })).toBeInTheDocument();
  });

  it('drawn kurada "Vazgeçti İşaretle" → withdrawPlacedApplication çağrılır (RPC muafiyeti kuranın drawn/approved olmasından BAĞIMSIZ)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'drawn' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ applicationId: 'app-1', applicationStatus: 'placed' })]);
    mockedWithdrawPlacedApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.vazgecti.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.sonuclar.vazgecti.gerekce.etiket), 'Aile taşındı.');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.vazgecti.onayla }));

    await waitFor(() => expect(mockedWithdrawPlacedApplication).toHaveBeenCalledWith('org-1', 'app-1', 'Aile taşındı.'));
  });

  // Düzeltme turu 1 (B1/B2, kontrolör kararı) — terfi eden bir yedek adayın
  // (outcome hâlâ 'reserve', §5.8 "lottery_results DEĞİŞMEZ") ClassBadge'i
  // `lottery_placement_events`teki `reserve_promoted` olayından gelir (satır
  // `class_id`i DEĞİL, o HER ZAMAN null'dur reserve'de); "Terfi Etti" rozeti
  // bu izi AÇIKÇA gösterir.
  it('terfi eden (reserve_promoted olaylı) bir yedek adayda ClassBadge + "Terfi Etti" rozeti görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({
        id: 'res-2',
        applicationId: 'app-2',
        candidateNo: 31,
        rank: 31,
        outcome: 'reserve',
        classId: null,
        applicationStatus: 'placed',
        childFirstName: 'Can',
        childLastName: 'Yıldız',
      }),
    ]);
    mockedFetchLotteryPlacementEvents.mockResolvedValue([
      placementEvent({ kind: 'reserve_promoted', applicationId: 'app-2', toCandidateNo: 31, classId: 'class-1' }),
    ]);
    mockedFetchClasses.mockResolvedValue([classSummary({ id: 'class-1', name: 'Kelebekler' })]);
    renderPage();

    await screen.findByText('Can Yıldız');
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.sonuclar.terfiRozeti)).toBeInTheDocument();
  });
});

// Düzeltme turu 1 (B7, kontrolör kararı) — placementEventsQuery/classesQuery
// (ClassBadge + boşalma hesabının kaynağı) hata verirse SESSİZCE "boşalma
// yok"/sınıfsız satır göstermek yerine AÇIKÇA hata + Tekrar Dene gösterilir;
// "Yedeği Çağır" placementEventsQuery hatasında DEVRE DIŞI kalır (yanlış
// sıfır boşalma sayısına göre karar verdirmemek için).
describe('LotteryResultsPage — yardımcı veri hataları (B7)', () => {
  it('placementEventsQuery hata verirse hata bandı gösterir + "Yedeği Çağır" devre dışı kalır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedFetchLotteryPlacementEvents.mockRejectedValue(new Error('boom'));
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.yardimciVeriHatasi, {}, { timeout: 3000 });
    expect(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton })).toBeDisabled();
  });

  it('classesQuery hata verirse hata bandı gösterir; Tekrar Dene tıklanınca yeniden çekilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    // createQueryClient'ın `retry:1` varsayılanı — İLK deneme + BİR yeniden
    // deneme İKİSİ DE reddetmeli ki sorgu gerçekten `isError`e düşsün (tek
    // `mockRejectedValueOnce` retry'de SESSİZCE başarıya döner, hata hiç
    // GÖRÜNMEZDİ — ampirik düzeltme).
    mockedFetchClasses
      .mockRejectedValueOnce(new Error('boom'))
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue([classSummary()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.yardimciVeriHatasi, {}, { timeout: 3000 });
    const cagriSayisiOnce = mockedFetchClasses.mock.calls.length;
    const tekrarDeneButonlari = screen.getAllByRole('button', { name: LOTTERY_METIN.hata.tekrarDene });
    await user.click(tekrarDeneButonlari[0]);

    await waitFor(() => expect(mockedFetchClasses.mock.calls.length).toBeGreaterThan(cagriSayisiOnce));
    await waitFor(() => expect(screen.queryByText(LOTTERY_METIN.sonuclar.yardimciVeriHatasi)).not.toBeInTheDocument());
  });
});

describe('LotteryResultsPage — Havuz Dışı bölümü', () => {
  it('havuz dışı adaylar ad + gerekçe etiketiyle listelenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedFetchHavuzDisiApplications.mockResolvedValue([havuzDisiRow()]);
    renderPage();

    await screen.findByText('Deniz Kara');
    expect(screen.getByText(LOTTERY_METIN.basvurular.form.gerekceSecenekleri.yas_disi)).toBeInTheDocument();
  });

  it('havuz dışı aday yoksa boş metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.havuzDisi.bos);
  });
});

describe('LotteryResultsPage — Karşılanamayanlar + Gevşetmeler bölümü', () => {
  it('karşılanamayan istek aday adıyla + gevşetme kuralı etiketiyle listelenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ candidateNo: 5 })]);
    mockedFetchUnmetRequests.mockResolvedValue(
      unmetData({
        requests: [{ id: 'unmet-1', ageGroupKey: 'bes_yas', candidateNo: 5, otherCandidateNo: null, kind: 'tercih_sinif' }],
        relaxations: [{ seq: 1, group: 'bes_yas', rule: 'kapasite_asimi', candidateNo: 5, familyNo: null }],
      }),
    );
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.karsilanamayanlar.baslik);
    // Düzeltme turu 1 (B8, kontrolör kararı) — satırlar artık "Aday No {n} ·
    // {Ad Soyad}" biçiminde (yalnız ad DEĞİL).
    expect(
      screen.getByText(
        `${LOTTERY_METIN.sonuclar.adayNoEtiketi(5)} · Elif Demir — ${LOTTERY_METIN.sonuclar.karsilanamayanlar.kindEtiketleri.tercih_sinif}`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${LOTTERY_METIN.sonuclar.karsilanamayanlar.gevsemeler.ruleEtiketleri.kapasite_asimi} — ${LOTTERY_METIN.sonuclar.adayNoEtiketi(5)} · Elif Demir`,
      ),
    ).toBeInTheDocument();
  });

  it('hiç karşılanamayan/gevşetme yoksa boş metinleri gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.karsilanamayanlar.bos);
    expect(screen.getByText(LOTTERY_METIN.sonuclar.karsilanamayanlar.gevsemeler.bos)).toBeInTheDocument();
  });
});

describe('LotteryResultsPage — Onayla + tutanak/denetim eki indirme', () => {
  it.each([['owner'], ['admin']] as const)(
    '%s rolünde drawn kurada "Onayla" görünür; tıklayınca ÖNCE generateLotteryReport SONRA approveLottery(orgId,lotteryId,path) çağrılır',
    async (rol) => {
      mockedUseOrganization.mockReturnValue(
        orgValue({ organization: membership(rol), memberships: [membership(rol)] }),
      );
      mockedFetchLotteries
        .mockResolvedValueOnce([lotteryRow({ id: 'lot-1', status: 'drawn' })])
        .mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved', minutesUrl: null })]);
      mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
      mockedGenerateLotteryReport.mockResolvedValue({ path: 'org-1/kura-tutanaklari/lot-1.pdf' });
      mockedApproveLottery.mockResolvedValue({ status: 'approved', approvedAt: '2027-02-02T10:00:00Z' });
      const user = userEvent.setup();
      renderPage();

      const onaylaButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.onayla });
      const sonucCagriSayisiOnce = mockedFetchLotteryResults.mock.calls.length;
      await user.click(onaylaButton);

      await waitFor(() => expect(mockedGenerateLotteryReport).toHaveBeenCalledWith('org-1', 'lot-1'));
      await waitFor(() =>
        expect(mockedApproveLottery).toHaveBeenCalledWith('org-1', 'lot-1', 'org-1/kura-tutanaklari/lot-1.pdf'),
      );
      await screen.findByText(LOTTERY_METIN.sonuclar.onaylaBasarili);
      await waitFor(() => expect(screen.queryByRole('button', { name: LOTTERY_METIN.sonuclar.onayla })).not.toBeInTheDocument());
      // Düzeltme turu 1 (B6, kontrolör kararı) — Onayla BAŞARILI olunca
      // yalnız `lotteries` DEĞİL, sonuçlar sorgusu da (vacated tazeleme
      // üretebilir) invalidate edilir.
      await waitFor(() => expect(mockedFetchLotteryResults.mock.calls.length).toBeGreaterThan(sonucCagriSayisiOnce));
    },
  );

  it('lottery-report EF başarısız olursa approveLottery HİÇ ÇAĞRILMAZ; Türkçe toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderPage();

    const onaylaButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.onayla });
    await user.click(onaylaButton);

    await screen.findByText(LOTTERY_METIN.hatalar.gecersiz_durum);
    expect(mockedApproveLottery).not.toHaveBeenCalled();
  });

  // Düzeltme turu 1 (B6, kontrolör kararı) — İKİNCİ adım (approve RPC)
  // sunucuda BAŞARILI olup yanıt ağda kaybolmuş OLABİLİR (final triyaj #4'ün
  // AYNI senaryosu, Görev 12 yorumu) — bu durumda `g41_bosalma_tazele` ZATEN
  // tamamlanmış olabilir; hem `lotteries` HEM sonuçlar sorgusu invalidate
  // edilmeli, ekran bayat kalmamalı.
  it('approveLottery (ikinci adım) hata verirse de hem lotteries HEM sonuçlar sorgusu invalidate edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockResolvedValue({ path: 'org-1/kura-tutanaklari/lot-1.pdf' });
    mockedApproveLottery.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderPage();

    const onaylaButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.onayla });
    const listeCagriSayisiOnce = mockedFetchLotteries.mock.calls.length;
    const sonucCagriSayisiOnce = mockedFetchLotteryResults.mock.calls.length;
    await user.click(onaylaButton);

    await screen.findByText(LOTTERY_METIN.hatalar.gecersiz_durum);
    await waitFor(() => expect(mockedFetchLotteries.mock.calls.length).toBeGreaterThan(listeCagriSayisiOnce));
    await waitFor(() => expect(mockedFetchLotteryResults.mock.calls.length).toBeGreaterThan(sonucCagriSayisiOnce));
  });

  // Y7-10 P6 — tutanak onaydan ÖNCE üretilir ("Çekildi (onay bekliyor)" yazar); onaydan sonra "Meta Düzenle"
  // ile girilen komisyon ve onaylayan da ona girmez. Bu yüzden indirme, denetim eki gibi İNDİRME ANINDA
  // belgeyi yeniden üretir ve dönen `path`i imzalar; kayıttaki `minutesUrl` yalnız düğmenin görünme koşuludur.
  it('approved kurada minutesUrl DOLUYSA "Tutanağı İndir" görünür; tıklayınca tutanak YENİDEN üretilir ve dönen path imzalanıp yeni sekmede açılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'approved', minutesUrl: 'org-1/kura-tutanaklari/eski-tutanak.pdf' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockResolvedValue({ path: 'org-1/kura-tutanaklari/lot-1.pdf' });
    mockedGetLotteryMinutesUrl.mockResolvedValue('https://example.com/signed-url');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    renderPage();

    const indirButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.tutanagiIndir });
    await user.click(indirButton);

    await waitFor(() => expect(mockedGenerateLotteryReport).toHaveBeenCalledWith('org-1', 'lot-1'));
    await waitFor(() =>
      expect(mockedGetLotteryMinutesUrl).toHaveBeenCalledWith(
        'org-1/kura-tutanaklari/lot-1.pdf',
        `kura-tutanagi-${DONEM}.pdf`,
      ),
    );
    expect(mockedGetLotteryMinutesUrl).not.toHaveBeenCalledWith('org-1/kura-tutanaklari/eski-tutanak.pdf', expect.anything());
    await waitFor(() =>
      expect(openSpy).toHaveBeenCalledWith('https://example.com/signed-url', '_blank', 'noopener,noreferrer'),
    );
    expect(mockedApproveLottery).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it('"Tutanağı İndir" tutanağı yeniden üretemezse Türkçe toast gösterir; eski belge imzalanmaz, pencere açılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ status: 'approved', minutesUrl: 'org-1/kura-tutanaklari/lot-1.pdf' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockRejectedValue(new Error('gecersiz_durum'));
    mockedGetLotteryMinutesUrl.mockResolvedValue('https://example.com/signed-url');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    renderPage();

    const indirButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.tutanagiIndir });
    await user.click(indirButton);

    await screen.findByText(LOTTERY_METIN.sonuclar.tutanakIndirilemedi);
    expect(mockedGenerateLotteryReport).toHaveBeenCalledTimes(1);
    expect(mockedGetLotteryMinutesUrl).not.toHaveBeenCalled();
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it('"Tutanağı İndir" imzalı URL üretemezse Türkçe toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ status: 'approved', minutesUrl: 'org-1/kura-tutanaklari/lot-1.pdf' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockResolvedValue({ path: 'org-1/kura-tutanaklari/lot-1.pdf' });
    mockedGetLotteryMinutesUrl.mockResolvedValue(null);
    const user = userEvent.setup();
    renderPage();

    const indirButton = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.tutanagiIndir });
    await user.click(indirButton);

    await screen.findByText(LOTTERY_METIN.sonuclar.tutanakIndirilemedi);
  });

  it('approved kurada "Onayla" butonu YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.asilListesi);
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.sonuclar.onayla })).not.toBeInTheDocument();
  });

  it('v2 + approved kurada "Denetim Eki İndir" butonu görünür; tıklayınca annexPath ile signed URL açılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedGenerateLotteryReport.mockResolvedValue({
      path: 'org-1/kura-tutanaklari/lot-1.pdf',
      annexPath: 'org-1/kura-tutanaklari/lot-1-ek.pdf',
    });
    mockedGetLotteryMinutesUrl.mockResolvedValue('https://example.com/annex-signed-url');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    renderPage();

    const button = await screen.findByRole('button', { name: LOTTERY_METIN.sonuclar.denetimEkiIndir });
    await user.click(button);

    await waitFor(() =>
      expect(mockedGetLotteryMinutesUrl).toHaveBeenCalledWith(
        'org-1/kura-tutanaklari/lot-1-ek.pdf',
        `kura-denetim-eki-${DONEM}.pdf`,
      ),
    );
    await waitFor(() =>
      expect(openSpy).toHaveBeenCalledWith('https://example.com/annex-signed-url', '_blank', 'noopener,noreferrer'),
    );
    openSpy.mockRestore();
  });

  it('v1 kurada (criteria.version yok) "Denetim Eki İndir" butonu GÖRÜNMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ status: 'approved', criteria: { tiers: [], tieNote: null } }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ ageGroupKey: 'v1' })]);
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.sonuclar.denetimEkiIndir })).not.toBeInTheDocument();
  });
});

describe('LotteryResultsPage — Kayda Dönüştür v2 (varsayılan sınıf + sapma notu)', () => {
  it('asil satırda enrolled OLMAYAN başvuruda "Kayda Dönüştür" butonu var; enrolled satırda "Kayıtlı" rozeti (aksiyonsuz)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({ id: 'res-1', applicationId: 'app-1', childFirstName: 'Elif', applicationStatus: 'placed' }),
      resultRow({ id: 'res-2', applicationId: 'app-2', candidateNo: 2, childFirstName: 'Can', rank: 2, applicationStatus: 'enrolled' }),
    ]);
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur })).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.sonuclar.kayitli)).toBeInTheDocument();
  });

  it('atanan sınıf (results.classId) VARSAYILAN seçilir; AYNI sınıfla Kaydet → sapma notu İSTENMEZ, classId gönderilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved' })]);
    mockedFetchLotteryResults
      .mockResolvedValueOnce([
        resultRow({ id: 'res-1', applicationId: 'app-1', childFirstName: 'Elif', applicationStatus: 'placed', classId: 'class-1' }),
      ])
      .mockResolvedValue([
        resultRow({ id: 'res-1', applicationId: 'app-1', childFirstName: 'Elif', applicationStatus: 'enrolled', classId: 'class-1' }),
      ]);
    mockedEnrollApplication.mockResolvedValue('child-9');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Elif Demir için sınıf seçin.')).toBeInTheDocument();
    // Varsayılan zaten atanan sınıfa (class-1/Kelebekler) SEÇİLİ gelir —
    // sapma notu alanı BAŞLANGIÇTA görünmez.
    expect(within(dialog).queryByLabelText(LOTTERY_METIN.sonuclar.enrollDialog.sapmaNotu.etiket)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.enrollDialog.kaydet }));

    await waitFor(() => expect(mockedEnrollApplication).toHaveBeenCalledWith('org-1', 'app-1', 'class-1', undefined));
    await screen.findByText(LOTTERY_METIN.sonuclar.enrollDialog.basarili);
  });

  it('FARKLI bir sınıf seçilirse sapma notu ZORUNLU olur; not girilmeden Kaydet devre dışı, not girilince enrollApplication deviationNote taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({ id: 'res-1', applicationId: 'app-1', childFirstName: 'Elif', applicationStatus: 'placed', classId: 'class-1' }),
    ]);
    mockedFetchClasses.mockResolvedValue([
      classSummary({ id: 'class-1', name: 'Kelebekler' }),
      classSummary({ id: 'class-2', name: 'Arılar', colorIndex: 3 }),
    ]);
    mockedEnrollApplication.mockResolvedValue('child-9');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur }));
    const dialog = await screen.findByRole('dialog');

    const trigger = within(dialog).getByRole('combobox', { name: LOTTERY_METIN.sonuclar.enrollDialog.sinifEtiket });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    const kaydetButon = within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.enrollDialog.kaydet });
    expect(kaydetButon).toBeDisabled();

    const sapmaAlani = within(dialog).getByLabelText(LOTTERY_METIN.sonuclar.enrollDialog.sapmaNotu.etiket);
    // Düzeltme turu 1 (B9, kontrolör kararı) — RPC'nin `deviation_note ≤ 500`
    // kapısıyla AYNI istemci ön-sınırı.
    expect(sapmaAlani).toHaveAttribute('maxLength', '500');
    await user.type(sapmaAlani, 'Veli talebi üzerine.');
    expect(kaydetButon).toBeEnabled();
    await user.click(kaydetButon);

    await waitFor(() =>
      expect(mockedEnrollApplication).toHaveBeenCalledWith('org-1', 'app-1', 'class-2', 'Veli talebi üzerine.'),
    );
  });

  // Düzeltme turu 1 (B13, kontrolör kararı) — dialog AÇIKKEN arka planda bir
  // refetch (`placementEventsQuery`) `assignedClassId`i DEĞİŞTİRİRSE
  // kullanıcının SEÇTİĞİ sınıf ve YAZDIĞI sapma notu SESSİZCE SİLİNMEMELİ
  // (eski hatalı davranış: efekt bağımlılık dizisinde `assignedClassId`
  // vardı — artık yalnız `open` geçişinde çalışıyor).
  it('dialog AÇIKKEN assignedClassId arka planda değişse de kullanıcının seçtiği sınıf + sapma notu SİLİNMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([
      resultRow({ id: 'res-1', applicationId: 'app-1', childFirstName: 'Elif', applicationStatus: 'placed', classId: 'class-1' }),
    ]);
    mockedFetchClasses.mockResolvedValue([
      classSummary({ id: 'class-1', name: 'Kelebekler' }),
      classSummary({ id: 'class-2', name: 'Arılar', colorIndex: 3 }),
      classSummary({ id: 'class-3', name: 'Papatyalar', colorIndex: 4 }),
    ]);
    mockedFetchLotteryPlacementEvents
      .mockResolvedValueOnce([])
      .mockResolvedValue([
        placementEvent({ kind: 'reserve_promoted', applicationId: 'app-1', toCandidateNo: 1, classId: 'class-3' }),
      ]);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    renderPage(queryClient);

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur }));
    const dialog = await screen.findByRole('dialog');

    const trigger = within(dialog).getByRole('combobox', { name: LOTTERY_METIN.sonuclar.enrollDialog.sinifEtiket });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    const sapmaAlani = within(dialog).getByLabelText(LOTTERY_METIN.sonuclar.enrollDialog.sapmaNotu.etiket);
    await user.type(sapmaAlani, 'Elle seçilen gerekçe.');

    // Arka plan tazelemesi — atananSinifId artık 'class-3'e kayar (kullanıcının
    // az önce seçtiği 'class-2' İLE AYNI DEĞİL); dialog HÂLÂ açık.
    await queryClient.invalidateQueries({
      queryKey: [...lotteryKeys.results('org-1', 'lot-1'), 'placement-events'],
    });
    await waitFor(() => expect(mockedFetchLotteryPlacementEvents).toHaveBeenCalledTimes(2));

    expect(within(dialog).getByLabelText(LOTTERY_METIN.sonuclar.enrollDialog.sapmaNotu.etiket)).toHaveValue(
      'Elle seçilen gerekçe.',
    );
    expect(
      within(dialog).getByRole('combobox', { name: LOTTERY_METIN.sonuclar.enrollDialog.sinifEtiket }),
    ).toHaveTextContent('Arılar');
  });

  it('zaten_kayitli hatasında Türkçe toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ applicationStatus: 'placed', classId: 'class-1' })]);
    mockedEnrollApplication.mockRejectedValue(new LotteryDetailError('zaten_kayitli', null));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.enrollDialog.kaydet }));

    await screen.findByText(LOTTERY_METIN.hatalar.zaten_kayitli);
  });

  it('sinif_dolu detaylıysa (bekleyen_atanmis) sayısal Türkçe metin gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ applicationStatus: 'placed', classId: 'class-1' })]);
    mockedEnrollApplication.mockRejectedValue(new LotteryDetailError('sinif_dolu', { bekleyen_atanmis: 3 }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.kaydaDonustur }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.enrollDialog.kaydet }));

    await screen.findByText(LOTTERY_METIN.sonuclar.enrollDialog.doluDetay(3));
  });
});

describe('LotteryResultsPage — Vazgeçti İşaretle (§5.7)', () => {
  it('approved+placed satırda "Vazgeçti İşaretle" → gerekçe ZORUNLU → withdrawPlacedApplication çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ applicationId: 'app-1', applicationStatus: 'placed' })]);
    mockedWithdrawPlacedApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.vazgecti.buton }));

    const dialog = await screen.findByRole('dialog');
    const onaylaButon = within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.vazgecti.onayla });
    expect(onaylaButon).toBeDisabled();

    const gerekceAlani = within(dialog).getByLabelText(LOTTERY_METIN.sonuclar.vazgecti.gerekce.etiket);
    // Düzeltme turu 1 (B9, kontrolör kararı) — RPC'nin `withdraw_note ≤ 500`
    // kapısıyla AYNI istemci ön-sınırı.
    expect(gerekceAlani).toHaveAttribute('maxLength', '500');
    await user.type(gerekceAlani, 'Aile taşındı.');
    expect(onaylaButon).toBeEnabled();
    await user.click(onaylaButon);

    await waitFor(() => expect(mockedWithdrawPlacedApplication).toHaveBeenCalledWith('org-1', 'app-1', 'Aile taşındı.'));
    await screen.findByText(LOTTERY_METIN.sonuclar.vazgecti.basarili);
  });
});

describe('LotteryResultsPage — Yedeği Çağır (§5.8)', () => {
  it('approved kurada "Yedeği Çağır" butonu görünür; başarıda promoteReserve Idempotency-Key ile çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow({ candidateNo: 1 })]);
    mockedFetchLotteryPlacementEvents.mockResolvedValue([placementEvent({ kind: 'vacated', fromCandidateNo: 1 })]);
    mockedPromoteReserve.mockResolvedValue({
      group: 'bes_yas',
      split: false,
      deviation: false,
      promoted: [{ applicationId: 'app-2', candidateNo: 31, classId: 'class-1' }],
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(`5 Yaş: ${LOTTERY_METIN.sonuclar.yedegiCagir.bosalmaVar(1)}`),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.cagir }));

    await waitFor(() =>
      expect(mockedPromoteReserve).toHaveBeenCalledWith('org-1', 'lot-1', expect.any(String), {}),
    );
    await screen.findByText(LOTTERY_METIN.sonuclar.yedegiCagir.basarili(1));
  });

  it('kullanılabilir boşalma yoksa "Bu grupta ... boşalma yok" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText(LOTTERY_METIN.sonuclar.yedegiCagir.bosalmaYok)).toBeInTheDocument();
  });

  it('yedek_bilet_sigmaz {family_no,needed,available} gösterir; aile_bolme_onayi işaretleyip AYNI anahtarla "Yeniden Dene" çalışır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedPromoteReserve
      .mockRejectedValueOnce(new LotteryDetailError('yedek_bilet_sigmaz', { family_no: 4, needed: 2, available: 1 }))
      .mockResolvedValueOnce({
        group: 'bes_yas',
        split: true,
        deviation: false,
        promoted: [
          { applicationId: 'app-2', candidateNo: 31, classId: 'class-1' },
          { applicationId: 'app-3', candidateNo: 32, classId: 'class-1' },
        ],
      });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.cagir }));

    await screen.findByText(LOTTERY_METIN.sonuclar.yedegiCagir.sigmazDetay(2, 1, 4));

    const yenidenDeneButon = within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.yenidenDeneAileBol });
    expect(yenidenDeneButon).toBeDisabled();

    await user.click(within(dialog).getByRole('checkbox', { name: LOTTERY_METIN.sonuclar.yedegiCagir.aileBolmeOnay.etiket }));
    expect(yenidenDeneButon).toBeEnabled();
    await user.click(yenidenDeneButon);

    await waitFor(() => expect(mockedPromoteReserve).toHaveBeenCalledTimes(2));
    const [ilkCagri, ikinciCagri] = mockedPromoteReserve.mock.calls;
    // AYNI Idempotency-Key — başarısız İLK deneme HİÇ yazmadığı için tekrar
    // GÜVENLİDİR (manage-lottery/index.ts: yalnız BAŞARILI yanıt önbelleğe alınır).
    expect(ikinciCagri[2]).toBe(ilkCagri[2]);
    expect(ikinciCagri[3]).toEqual({ aileBolmeOnayi: true });
    await screen.findByText(LOTTERY_METIN.sonuclar.yedegiCagir.basarili(2));
  });

  // Düzeltme turu 1 (B10, kontrolör kararı) — `yedegiCagir.doluDetay` artık
  // TÜKETİLİR (ölü anahtar sorunu kapandı, B4 sonrası EF detayı gerçekten taşır).
  it('sinif_dolu {bekleyen_atanmis} detaylıysa sayısal Türkçe metin gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedPromoteReserve.mockRejectedValue(new LotteryDetailError('sinif_dolu', { bekleyen_atanmis: 4 }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.cagir }));

    await screen.findByText(LOTTERY_METIN.sonuclar.yedegiCagir.doluDetay(4));
  });

  it('yedek_yok hatasında Türkçe toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved' })]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedPromoteReserve.mockRejectedValue(new LotteryDetailError('yedek_yok', null));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.yedegiCagir.cagir }));

    await screen.findByText(LOTTERY_METIN.hatalar.yedek_yok);
  });
});

describe('LotteryResultsPage — Meta Düzenleme mini-formu (§3 allowlist)', () => {
  it('locked kurada Meta Düzenle → commissionMembers + ceremonyNotes AYNEN gönderilir (title/criteria HİÇ GÖNDERİLMEZ)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', commissionMembers: ['Ayşe Yılmaz'], ceremonyNotes: null }),
    ]);
    mockedFetchLotterySnapshot.mockResolvedValue({ payloadHash: 'hash', entryCount: 10 });
    mockedSaveLotteryMeta.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.kilitliBilgi.baslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.metaDuzenle.buton }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.form.alanlar.commissionMembers.ekle }));
    const yeniUye = within(dialog).getByLabelText(`${LOTTERY_METIN.cekim.form.alanlar.commissionMembers.etiket} 2`);
    await user.type(yeniUye, 'Mehmet Öz');

    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.metaDuzenle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveLotteryMeta).toHaveBeenCalledWith('org-1', 'lot-1', {
        commissionMembers: ['Ayşe Yılmaz', 'Mehmet Öz'],
        ceremonyNotes: {},
      }),
    );
    await screen.findByText(LOTTERY_METIN.sonuclar.metaDuzenle.basarili);
  });

  it('approved kurada Meta Düzenle YALNIZ onaylayan unvanını gösterir; ayar penceresinde yayın süresi alanı yok', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'approved', ceremonyNotes: null, publicUntil: '2028-08-20T00:00:00.000Z' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    mockedSaveLotteryMeta.mockResolvedValue('lot-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.sonuclar.metaDuzenle.buton }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).queryByText(LOTTERY_METIN.cekim.form.alanlar.commissionMembers.etiket),
    ).not.toBeInTheDocument();
    // Y7-4 (G8) — herkese açık sayfa kalktı: satırda tarih dolu olsa da pencere onu sormaz ve göndermez.
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
    expect(within(dialog).queryByLabelText(LOTTERY_METIN.cekim.form.alanlar.ceremonyTime.etiket)).not.toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/kamu sayfası/i);

    await user.type(
      within(dialog).getByLabelText(LOTTERY_METIN.cekim.form.torenNotlari.alanlar.onaylayanUnvan.etiket),
      'Müdür',
    );
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sonuclar.metaDuzenle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveLotteryMeta).toHaveBeenCalledWith('org-1', 'lot-1', {
        ceremonyNotes: { onaylayan_unvan: 'Müdür' },
      }),
    );
  });
});

describe('LotteryResultsPage — dönem+kura seçici', () => {
  it('URL\'de kuraId VARSA o kura seçili gelir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', title: 'Birinci Kura', status: 'approved' }),
      lotteryRow({ id: 'lot-2', title: 'İkinci Kura', status: 'drawn' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    renderPage(createQueryClient(), `/?period=${DONEM}&kuraId=lot-2`);

    await waitFor(() => expect(mockedFetchLotteryResults).toHaveBeenCalledWith('org-1', 'lot-2'));
  });

  it('kuraId YOKSA listenin İLK (en yeni) öğesi örtük seçilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', title: 'En Yeni Kura', status: 'approved' }),
      lotteryRow({ id: 'lot-2', title: 'Eski Kura', status: 'approved' }),
    ]);
    mockedFetchLotteryResults.mockResolvedValue([resultRow()]);
    renderPage();

    await waitFor(() => expect(mockedFetchLotteryResults).toHaveBeenCalledWith('org-1', 'lot-1'));
  });

  // G111 Koşu A (D11) — varsayılan dönem takvimden DEĞİL okulun cari yılından
  // türer (cari 2026-2027 → varsayılan 2027-2028). Tarih Nisan 2027'ye
  // sabitlenir: eski (takvim) kural bu tarihte 2028-2029 verirdi, iki kural
  // ayrışır.
  it('dönem varsayılanı okulun cari yılından türer (Nisan 2027, cari 2026-2027 → 2027-2028; takvim 2028-2029 verirdi)', async () => {
    vi.setSystemTime(new Date('2027-04-10T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    const { router } = renderPage();

    await waitFor(() => expect(router.state.location.search).toBe('?period=2027-2028'));
    await waitFor(() => expect(mockedFetchLotteries).toHaveBeenCalledWith('org-1', '2027-2028', 'loc-1'));
    expect(await screen.findByText(LOTTERY_METIN.sonuclar.bos.baslik)).toBeInTheDocument();
  });

  // G111 Koşu A (D15) — okulun cari yıl ayarı henüz gelmediyse (`isPending`)
  // türetilmiş dönem adres çubuğuna YAZILMAZ; ayar gelince efekt yeniden çalışır
  // ve yalnız ayar değerini yazar. Sayfanın yeniden çizilmesi için aynı adrese
  // `replace` ile gezinilir (konum bağlamı değişir; RTL `rerender` RouterProvider'ın
  // bellekli alt ağacına ulaşmayabilir). Tarih sabit: eski kodun takvim değeri
  // (2027-2028) beklenen 2028-2029'dan her koşu tarihinde ayrışır.
  it('ayar beklenirken URL\'ye dönem yazılmaz; ayar gelince yalnız ayar değeri yazılır (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderPage();

    await screen.findByText(LOTTERY_METIN.sonuclar.bos.baslik);
    expect(router.state.location.search).toBe('');

    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/', { replace: true });
    });

    await waitFor(() => expect(router.state.location.search).toBe('?period=2028-2029'));
  });

  // G111 Koşu A-2 (D15 Rev. 2) — ayar beklenirken Kura paneli bağlantıları
  // türetilmiş dönemi TAŞIMAZ (Kura paneli kendi D15 kapısıyla ayar gelince
  // dönemi adrese yazar); ayar gelince bağlantılar ayar dönemini taşır. Kilitli
  // kura seçilir: 'Kontrol Ekranına Git' dönem ile `kuraId` ekini birleştiren
  // tek bağlantıdır.
  it('ayar beklenirken Kura paneli bağlantıları dönem taşımaz (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked', lockNo: 2 })]);
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderPage();

    const kontrol = await screen.findByRole('link', { name: LOTTERY_METIN.sonuclar.kilitliBilgi.kontrolEkraninaGit });
    expect(kontrol).toHaveAttribute('href', '/lottery/draw?kuraId=lot-1');

    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/', { replace: true });
    });

    // Dönem değişince kura sorgusu yeniden yüklenir; iskelet arası `waitFor` ile beklenir.
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: LOTTERY_METIN.sonuclar.kilitliBilgi.kontrolEkraninaGit }),
      ).toHaveAttribute('href', '/lottery/draw?period=2028-2029&kuraId=lot-1'),
    );
  });
});
