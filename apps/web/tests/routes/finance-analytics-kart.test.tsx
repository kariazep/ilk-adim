// apps/web/tests/routes/finance-analytics-kart.test.tsx — G93-C-2. Kanca
// vi.mock ile true → /finance/analytics kampüs kırılımı YALNIZ kart
// listesini render eder. Fikstür/mock kalıbı tests/routes/finance-
// analytics.test.tsx'ten AYNEN kopyalandı; o dosyaya DOKUNULMADI ve AYRICA
// aynen yeşil. Kırılım için 2+ kampüs GEREKİR (kampusKolonuGorunur).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { formatTutar } from '@shared/fees';
import type { FinanceSummary } from '@shared/finance';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';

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
window.HTMLElement.prototype.getBoundingClientRect = () =>
  ({ width: 600, height: 280, top: 0, left: 0, right: 600, bottom: 280, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/finance/api')>();
  return {
    ...actual,
    fetchFinanceSummary: vi.fn(),
    fetchExpenses: vi.fn(),
    saveExpense: vi.fn(),
    deleteExpense: vi.fn(),
    fetchIncomes: vi.fn(),
    saveIncome: vi.fn(),
    deleteIncome: vi.fn(),
    // G99 Koşu C — sayfa kalem kataloğunu da okur (fetchFinanceItems mock'lanmazsa
    // gerçek supabase istemcisine düşer ve sayfa iskelette kalır).
    fetchFinanceItems: vi.fn(),
  };
});
// G99 Koşu C — dönem seçici eğitim yılını okulun cari yılından türetir; kanca düz
// fonksiyonla sabitlenir (vi.fn DEĞİL — resetAllMocks etkilemez).
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({
  useCariYil: () => ({ yil: '2026-2027', kaynak: 'ayar', isPending: false }),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchFinanceSummary, fetchExpenses, fetchIncomes, fetchFinanceItems } from '../../src/features/finance/api';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import FinanceAnalyticsPage from '../../src/routes/finance/analytics';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchFinanceSummary = vi.mocked(fetchFinanceSummary);
const mockedFetchExpenses = vi.mocked(fetchExpenses);
const mockedFetchIncomes = vi.mocked(fetchIncomes);
const mockedFetchFinanceItems = vi.mocked(fetchFinanceItems);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function summaryFixture(overrides: Partial<FinanceSummary> = {}): FinanceSummary {
  return {
    aylik: [],
    kategori_dagilimi: [],
    gelir_kategori_dagilimi: [],
    toplam_gelir: 22000,
    toplam_gider: 9000,
    net: 13000,
    tahsilat_orani: 80,
    ...overrides,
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
      {
        id: 'loc-2',
        organizationId: 'org-1',
        name: 'Bahçelievler',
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
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/finance/analytics', element: <FinanceAnalyticsPage /> }], {
    initialEntries: ['/finance/analytics'],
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
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchExpenses.mockResolvedValue([]);
  mockedFetchIncomes.mockResolvedValue([]);
  mockedFetchFinanceItems.mockResolvedValue([]);
});

describe('FinanceAnalyticsPage — kampüs kırılımı kart görünümü (useKartGorunumu true)', () => {
  it('2 kampüs → kırılım kartında role=list içinde 2 listitem, tablo YOK', async () => {
    mockedFetchFinanceSummary.mockImplementation((_orgId, _start, _end, locationId) => {
      if (locationId === 'loc-1') return Promise.resolve(summaryFixture({ toplam_gelir: 15000, tahsilat_orani: 90 }));
      if (locationId === 'loc-2') return Promise.resolve(summaryFixture({ toplam_gelir: 7000, tahsilat_orani: 60 }));
      return Promise.resolve(summaryFixture());
    });
    renderPage();

    const kirilim = await screen.findByTestId('finans-kirilim-karti');
    const liste = within(kirilim).getByRole('list', { name: FINANCE_METIN.kirilim.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(within(kirilim).queryByRole('table')).toBeNull();
    expect(within(liste).getByText('Merkez')).toBeInTheDocument();
    expect(within(liste).getByText('Bahçelievler')).toBeInTheDocument();
    expect(within(liste).getByText(formatTutar(15000))).toBeInTheDocument();
    expect(within(liste).getByText('%90')).toBeInTheDocument();
  });

  // G93-E (Görev B1c) — kart görünümü açıkken boş/hatalı veri senaryosu:
  // kırılım sorgularının TAMAMI hata verirse mevcut EmptyState (hata mesajı)
  // gösterilir, kart listesi/tablo satırı YOK (kart yolu bu dalı hiç
  // ETKİLEMEDİĞİNİ doğrular).
  it('kırılım sorguları hata verirse EmptyState gösterilir, liste/tablo YOK', async () => {
    mockedFetchFinanceSummary.mockImplementation((_orgId, _start, _end, locationId) => {
      if (locationId) return Promise.reject(new Error('boom'));
      return Promise.resolve(summaryFixture());
    });
    renderPage();

    const kirilim = await screen.findByTestId('finans-kirilim-karti');
    expect(await within(kirilim).findByText(FINANCE_METIN.hata.baslik)).toBeInTheDocument();
    expect(within(kirilim).queryByRole('list', { name: FINANCE_METIN.kirilim.baslik })).not.toBeInTheDocument();
    expect(within(kirilim).queryByRole('table')).not.toBeInTheDocument();
  });
});
