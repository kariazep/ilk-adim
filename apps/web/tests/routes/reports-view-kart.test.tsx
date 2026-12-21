// apps/web/tests/routes/reports-view-kart.test.tsx — G93-C-2. Öğün tablosu
// tamamen kalktı (`<table>` → `<dl>`), bu yüzden useKartGorunumu mock'una
// GEREK YOK — her genişlikte AYNI işaretleme render edilir. Fikstür/mock
// kalıbı tests/routes/reports-view.test.tsx'ten AYNEN kopyalandı; o dosyaya
// DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ChildReportDetail } from '../../src/features/reports/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/reports/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reports/api')>();
  return {
    ...actual,
    fetchChildReport: vi.fn(),
    fetchChildReportList: vi.fn(),
    getReportPhotoUrl: vi.fn(),
  };
});

// Y4-5b (F4) — sayfa çıktının sınıf adı için çocuk detayını da sorgular; gerçek ağa çıkmasın.
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildDetail: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchChildDetail, type ChildDetail } from '../../src/features/children/api';
import { fetchChildReport, fetchChildReportList } from '../../src/features/reports/api';
import { createQueryClient } from '../../src/lib/query';
import { REPORTS_METIN } from '../../src/features/reports/messages';
import ReportViewPage from '../../src/routes/reports/view';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchChildReport = vi.mocked(fetchChildReport);
const mockedFetchChildReportList = vi.mocked(fetchChildReportList);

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

function reportDetail(overrides: Partial<ChildReportDetail> = {}): ChildReportDetail {
  return {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    date: '2026-07-14',
    mood: 'happy',
    meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
    napStart: '13:00',
    napEnd: '15:00',
    toiletCount: 2,
    toiletNotes: 'Normal',
    activities: 'Blok oyunu',
    teacherNote: 'Harika bir gündü',
    photoUrls: [],
    publishedAt: '2026-07-14T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage() {
  const queryClient = createQueryClient();
  const router = createMemoryRouter([{ path: '/reports/:childId/:date', element: <ReportViewPage /> }], {
    initialEntries: ['/reports/child-1/2026-07-14'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedFetchChildReportList.mockResolvedValue([]);
  vi.mocked(fetchChildDetail).mockResolvedValue({ className: 'Kelebekler' } as ChildDetail);
});

describe('ReportViewPage — öğün tanım listesi (<dl>, G93-C-2)', () => {
  it('table YOK; öğün başına bir dt/dd çifti (3 öğün) render edilir', async () => {
    mockedFetchChildReport.mockResolvedValue(reportDetail());
    renderPage();

    await screen.findByText(REPORTS_METIN.alanlar.ogunler.baslik);
    expect(screen.queryByRole('table')).toBeNull();

    const dtEtiketleri = REPORTS_METIN.alanlar.ogunler.etiketler;
    const dl = screen.getByText(dtEtiketleri.breakfast).closest('dl') as HTMLElement;
    expect(dl).toBeInTheDocument();
    expect(within(dl).getAllByRole('term')).toHaveLength(3);
    expect(within(dl).getAllByRole('definition')).toHaveLength(3);
    expect(within(dl).getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.all)).toBeInTheDocument();
    expect(within(dl).getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.some)).toBeInTheDocument();
    expect(within(dl).getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.none)).toBeInTheDocument();
  });

  it('seçilmemiş öğün "secilmedi" metnini gösterir', async () => {
    mockedFetchChildReport.mockResolvedValue(reportDetail({ meals: {} }));
    renderPage();

    await screen.findByText(REPORTS_METIN.alanlar.ogunler.baslik);
    const dl = screen.getByText(REPORTS_METIN.alanlar.ogunler.etiketler.breakfast).closest('dl') as HTMLElement;
    const secilmedi = within(dl).getAllByText(REPORTS_METIN.alanlar.ogunler.secilmedi);
    expect(secilmedi).toHaveLength(3);
  });
});
