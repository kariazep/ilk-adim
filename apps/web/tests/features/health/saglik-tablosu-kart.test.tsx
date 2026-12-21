// apps/web/tests/features/health/saglik-tablosu-kart.test.tsx — G93-C-2.
// Kanca vi.mock ile true → /health YALNIZ kart listesini render eder.
// Fikstür/mock kalıbı tests/routes/health.test.tsx'ten AYNEN kopyalandı; o
// dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';
import type { LocationContextValue } from '../../../src/hooks/use-locations';
import type { HealthProfileListRow } from '../../../src/features/health/api';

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

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/health/api')>();
  return {
    ...actual,
    fetchHealthProfiles: vi.fn(),
    saveHealthProfile: vi.fn(),
  };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { useLocations } from '../../../src/hooks/use-locations';
import { fetchHealthProfiles } from '../../../src/features/health/api';
import { HEALTH_METIN } from '../../../src/features/health/messages';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import HealthPage from '../../../src/routes/health';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchHealthProfiles = vi.mocked(fetchHealthProfiles);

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

function satir(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
  return {
    childId: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    shift: 'sabah',
    bloodType: null,
    allergies: null,
    allergyNotes: null,
    illnesses: null,
    dietNotes: null,
    medicationNotes: null,
    emergencyNotes: null,
    specialCondition: null,
    rizaVar: true,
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
  const router = createMemoryRouter([{ path: '/health', element: <HealthPage /> }], {
    initialEntries: ['/health'],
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
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchHealthProfiles.mockResolvedValue([]);
});

describe('SaglikTablosu — kart görünümü (useKartGorunumu true)', () => {
  it('3 öğrenci → role=list içinde 3 listitem, tablo YOK', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([
      satir({ childId: 'c1', firstName: 'Ada' }),
      satir({ childId: 'c2', firstName: 'Bora' }),
      satir({ childId: 'c3', firstName: 'Ceylin' }),
    ]);
    renderPage();

    const liste = await screen.findByRole('list', { name: HEALTH_METIN.tablo.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(3);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('kartta "Düzenle" düğmesi gösterir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ childId: 'c1', firstName: 'Ada' })]);
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderPage();

    const liste = await screen.findByRole('list', { name: HEALTH_METIN.tablo.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(
      within(kart).getByRole('button', { name: HEALTH_METIN.tablo.duzenleTitle('Ada') }),
    ).toBeInTheDocument();
  });

  it('arama sonucu boşsa "kayıt bulunamadı" metni gösterir, liste YOK', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ childId: 'c1', firstName: 'Ada' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('list', { name: HEALTH_METIN.tablo.baslik });
    await user.type(screen.getByLabelText(HEALTH_METIN.filtre.aramaEtiket), 'Yoksayfa');

    expect(await screen.findByText(HEALTH_METIN.tablo.kayitBulunamadi)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: HEALTH_METIN.tablo.baslik })).toBeNull();
  });
});
