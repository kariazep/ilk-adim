// apps/web/tests/routes/lottery-applications-kart.test.tsx — G93-C-1
// Sonnet-B, Görev B3. `lottery-applications.test.tsx`'in mock/fikstür
// kalıbı AYNEN + `useKartGorunumu` true mock'lanır (jsdom'da matchMedia yok,
// kanca zaten false döner — mock olmadan kart hiç görünmez). Tablo yolu,
// sütunlar, `ApplicationTableRow`/`ApplicationTableRowProps` DEĞİŞMEDİ — bu
// dosya yalnız kart DOM'unu (`role="list"`/`listitem`) sınar.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ApplicationRow } from '../../src/features/lottery/api';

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

vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// G111 Koşu A — sayfa dönem varsayılanını okulun cari yılından türetir
// (`useCariYil`); gerçek istemciye HİÇ GİDİLMEZ (lottery-applications.test.tsx
// İLE AYNI mock).
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchApplicationsPage: vi.fn(),
    fetchPeriodLockStatus: vi.fn(),
    fetchActiveLottery: vi.fn(),
    withdrawApplication: vi.fn(),
    saveFamilyGroup: vi.fn(),
    fetchFamilyGroup: vi.fn(),
    saveClassRequest: vi.fn(),
    fetchClassRequests: vi.fn(),
    fetchPendingApplicationsBrief: vi.fn(),
    fetchApplicationsByIds: vi.fn(),
    getEntryCard: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  fetchApplicationsPage,
  fetchPeriodLockStatus,
  fetchActiveLottery,
} from '../../src/features/lottery/api';
import { Toaster } from '../../src/components/ui/toast';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import LotteryApplicationsPage from '../../src/routes/lottery/applications';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchApplicationsPage = vi.mocked(fetchApplicationsPage);
const mockedFetchPeriodLockStatus = vi.mocked(fetchPeriodLockStatus);
const mockedFetchActiveLottery = vi.mocked(fetchActiveLottery);

// D12 — eskiden `defaultApplicationPeriod()` (takvim); artık sabit: cari yıl
// (`beforeEach`te 2026-2027) + 1. Fikstürler gerçek saate bağlı kalmaz.
const DONEM = '2027-2028';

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

function applicationRow(overrides: Partial<ApplicationRow> = {}): ApplicationRow {
  return {
    id: 'app-1',
    period: DONEM,
    childFirstName: 'Elif',
    childLastName: 'Demir',
    birthDate: '2023-05-01',
    gender: 'female',
    guardianName: 'Ayşe Demir',
    guardianPhone: '5551112233',
    guardianEmail: 'ayse@example.com',
    priorityFlags: { sibling: true },
    status: 'pending',
    note: null,
    createdAt: '2027-01-10T10:00:00Z',
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    ...overrides,
  };
}

function sayfa(rows: ApplicationRow[]) {
  return { rows, nextCursor: null };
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

function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } },
  });
}

function renderPage(queryClient = testQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <LotteryApplicationsPage /> }], {
    initialEntries: ['/'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  // `resetAllMocks` dönüş değerini siler; sayfa `cariYil.yil` okuduğundan bu
  // satır ondan HEMEN SONRA gelmelidir.
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchPeriodLockStatus.mockResolvedValue(false);
  mockedFetchActiveLottery.mockResolvedValue(null);
});

describe('LotteryApplicationsPage — kart görünümü (G93-C-1)', () => {
  it('3 başvuru → list + 3 listitem, table YOK; pending+kilitsiz kartta Düzenle bağlantısı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([
        applicationRow({ id: 'app-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'pending' }),
        applicationRow({ id: 'app-2', childFirstName: 'Can', childLastName: 'Yılmaz', status: 'pending' }),
        applicationRow({ id: 'app-3', childFirstName: 'Zeynep', childLastName: 'Aydın', status: 'pending' }),
      ]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: LOTTERY_METIN.basvurular.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(3);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(within(kartlar[0]).getByRole('link', { name: LOTTERY_METIN.basvurular.duzenle })).toBeInTheDocument();
  });

  it('tek kampüs → kartlarda Kampüs etiketi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    const liste = await screen.findByRole('list', { name: LOTTERY_METIN.basvurular.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).queryByText(LOTTERY_METIN.basvurular.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('boş dizi → EmptyState, liste YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.basvurular.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: LOTTERY_METIN.basvurular.baslik })).not.toBeInTheDocument();
  });

  // DEVİR (C-1 Opus düşük bulgusu) — `islemAcik` false (status !== 'pending')
  // VE `adayKartiGorunur` false (lotteryPosition='havuz_disi') iken
  // `ApplicationKart` artık boş bir Fragment/`flex-wrap` sarmalayıcı
  // RENDER ETMEZ (`islemler={undefined}`) — VeriKarti kendi `islemler ? … :
  // null` kapısı sarmalayıcıyı hiç basmaz.
  it('eylemsiz başvuru kartında eylem sarmalayıcısı yok', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([applicationRow({ id: 'app-1', status: 'withdrawn', lotteryPosition: 'havuz_disi' })]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: LOTTERY_METIN.basvurular.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).queryByRole('button')).not.toBeInTheDocument();
    expect(within(kart).queryByRole('link')).not.toBeInTheDocument();
    expect(kart.querySelector('.justify-end')).toBeNull();
  });
});
