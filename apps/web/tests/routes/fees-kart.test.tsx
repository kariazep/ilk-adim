// apps/web/tests/routes/fees-kart.test.tsx — G93-C-1 Sonnet-B, Görev B1.
// `fees-index.test.tsx`in fikstür/mock kalıbı AYNEN + `useKartGorunumu` true
// mock'lanır (kanca kartı zorlar; jsdom'da matchMedia yok → kanca zaten
// false döner, bu dosya kart yolunu AYRI sınar). Tablo yolu, sütunlar, satır
// eylemleri, `InvoiceTableRow`/`InvoiceTableRowProps` DEĞİŞMEDİ — bu dosya
// yalnız kart DOM'unu (`role="list"`/`listitem`) sınar.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { InvoiceRow, InvoicePage } from '../../src/features/fees/api';
import type { DashboardStats } from '../../src/features/dashboard/api';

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

// G93-C-1 — kanca `true` sabitlenir: bu dosya YALNIZ kart DOM'unu sınar
// (jsdom'da matchMedia yok, kanca zaten false döner — mock olmadan hiç kart
// görünmezdi).
vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchFeePlans: vi.fn(),
    fetchInvoicesPage: vi.fn(),
    generateInvoices: vi.fn(),
    recordPayment: vi.fn(),
    cancelInvoice: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildrenPage: vi.fn() };
});
vi.mock('../../src/features/dashboard/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/dashboard/api')>();
  return { ...actual, fetchDashboardStats: vi.fn() };
});
vi.mock('../../src/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/supabase')>();
  actual.supabase.rpc = vi.fn() as never;
  return actual;
});
// Y4-4 — sayfaya bağlı Ödeme Belgeleri penceresi `useSession` okur; bu dosya sağlayıcısız render
// eder. `beforeEach` `vi.resetAllMocks()` çağırdığından mock DÜZ işlevdir.
vi.mock('../../src/hooks/use-session', () => ({
  useSession: () => ({ status: 'authenticated', session: { user: { id: 'u-test' } } }),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchInvoicesPage } from '../../src/features/fees/api';
import { fetchClasses } from '../../src/features/classes/api';
import { fetchDashboardStats } from '../../src/features/dashboard/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import { OFFICIAL_LETTER_MOUNT } from '../../src/features/official-letter/messages';
import FeesPage from '../../src/routes/fees';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchInvoicesPage = vi.mocked(fetchInvoicesPage);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchDashboardStats = vi.mocked(fetchDashboardStats);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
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
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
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

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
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
    ...overrides,
  };
}

function fatura(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-08-01',
    amount: 5000,
    paidTotal: 0,
    status: 'pending',
    note: null,
    ...overrides,
  };
}

function sayfa(rows: InvoiceRow[], nextCursor: InvoicePage['nextCursor'] = null): InvoicePage {
  return { rows, nextCursor };
}

function dashboardStats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    activeChildren: 0,
    classCount: 0,
    staffCount: 0,
    todayPresent: 0,
    todayAbsent: 0,
    todayLate: 0,
    todayExcused: 0,
    todayReports: 0,
    classesWithoutReportToday: 0,
    overdueInvoices: 0,
    monthCollected: 0,
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <FeesPage /> },
      { path: '/fees/plans', element: <p>Planlar Sayfası</p> },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchDashboardStats.mockResolvedValue(dashboardStats());
});

describe('FeesPage — kart görünümü (G93-C-1)', () => {
  it('3 fatura → list + 3 listitem, table YOK; ilk kartta Tahsilat Gir düğmesi', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir' }),
        fatura({ id: 'inv-2', childFirstName: 'Can', childLastName: 'Yılmaz' }),
        fatura({ id: 'inv-3', childFirstName: 'Zeynep', childLastName: 'Aydın' }),
      ]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: FEES_METIN.faturalar.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(3);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      within(kartlar[0]).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.baslik }),
    ).toBeInTheDocument();
  });

  it('tek kampüs → kartlarda Kampüs etiketi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    renderPage();

    const liste = await screen.findByRole('list', { name: FEES_METIN.faturalar.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).queryByText(FEES_METIN.faturalar.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('boş dizi → EmptyState başlığı, liste YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(FEES_METIN.faturalar.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: FEES_METIN.faturalar.baslik })).not.toBeInTheDocument();
  });
});

// G98 A1 — kart yolunda (`InvoiceKart`) "… için resmî yazı hazırla" düğmesi:
// tablo yolundaki (fees-index.test.tsx) düğmenin AYNISI.
describe('FeesPage — kart görünümü, Resmî yazı (G98 A1)', () => {
  it('owner → ilk kartta Resmî yazı düğmesi VAR (pozitif koruma)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir' })]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: FEES_METIN.faturalar.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(
      within(kart).getByRole('button', { name: OFFICIAL_LETTER_MOUNT.satirAria('Elif Demir') }),
    ).toBeInTheDocument();
  });
});

// Y4-4 — kart yolunda (`InvoiceKart`) ataş simgeli "Belge ekle": tablo yoluyla aynı kapı
// (fatura iptal edilmemiş).
describe('FeesPage — kart görünümü, Belge ekle (Y4-4)', () => {
  // Y5-3 (2026-12-07): muhasebe `fees.manage`ten çıktı — iddia aynı sonucu veren
  // yönetici rolüyle koşar.
  it('yöneticide düğme VAR; NEGATİF: iptal edilmiş faturanın kartında YOK', async () => {
    mockedUseOrganization.mockReturnValue(
      orgValue({ organization: membership('admin'), memberships: [membership('admin')] }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'pending' }),
        fatura({ id: 'inv-2', childFirstName: 'Can', childLastName: 'Kaya', status: 'cancelled' }),
      ]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: FEES_METIN.faturalar.baslik });
    const [ilk, ikinci] = within(liste).getAllByRole('listitem');
    const dugme = within(ilk).getByRole('button', { name: FEES_METIN.belgeler.eylemAria('Elif Demir') });
    expect(dugme).toHaveAttribute('title', FEES_METIN.belgeler.eylem);
    expect(
      within(ikinci).queryByRole('button', { name: FEES_METIN.belgeler.eylemAria('Can Kaya') }),
    ).not.toBeInTheDocument();
  });
});
