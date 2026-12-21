// apps/web/tests/routes/fees-plans-kart.test.tsx — G93-C Görev A4. Kanca
// vi.mock ile true → /fees/plans YALNIZ kart listesini render eder. Fikstür/
// mock kalıbı fees-plans.test.tsx'ten AYNEN kopyalandı; o dosyaya
// DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { FeePlanRow } from '../../src/features/fees/api';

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
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchFeePlans: vi.fn(),
    saveFeePlan: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchFeePlans } from '../../src/features/fees/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import FeePlansPage from '../../src/routes/fees/plans';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchFeePlans = vi.mocked(fetchFeePlans);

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

function plan(overrides: Partial<FeePlanRow> = {}): FeePlanRow {
  return {
    id: 'plan-1',
    name: 'Tam Gün',
    amount: 5000,
    currency: 'TRY',
    period: 'monthly',
    academicYear: '2026-2027',
    isActive: true,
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
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <FeePlansPage /> }], { initialEntries: ['/'] });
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
});

describe('FeePlansPage — kart görünümü (useKartGorunumu true)', () => {
  it('2 plan → role=list içinde 2 listitem, tablo YOK; Düzenle düğmesi kartta', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([
      plan({ id: 'plan-1', name: 'Tam Gün' }),
      plan({ id: 'plan-2', name: 'Yarım Gün', isActive: false }),
    ]);
    renderPage();

    const liste = await screen.findByRole('list', { name: FEES_METIN.planlar.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).toBeNull();
    expect(
      within(kartlar[0]).getByRole('button', { name: FEES_METIN.planlar.duzenle }),
    ).toBeInTheDocument();
  });

  it('boş dizi → EmptyState, liste YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(FEES_METIN.planlar.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: FEES_METIN.planlar.baslik })).toBeNull();
  });
});
