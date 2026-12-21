// apps/web/tests/routes/settings-locations-kart.test.tsx — G93-C-2
// Sonnet-B. Kanca vi.mock ile true → /settings/okul/kampusler YALNIZ kart
// listesini render eder. Fikstür/mock kalıbı settings-locations.test.tsx'ten
// AYNEN kopyalandı; o dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationRow } from '../../src/features/locations/api';

vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/locations/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/locations/api')>();
  return {
    ...actual,
    fetchLocations: vi.fn(),
    createLocation: vi.fn(),
    updateLocation: vi.fn(),
    setLocationActive: vi.fn(),
  };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { fetchLocations } from '../../src/features/locations/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import LocationsSettingsPage from '../../src/routes/settings/okul/kampusler';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchLocations = vi.mocked(fetchLocations);

const SESSION = { user: { id: 'u1' } } as SessionContextValue['session'];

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

function lokasyon(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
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
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [{ path: '/settings/okul/kampusler', element: <LocationsSettingsPage /> }],
    { initialEntries: ['/settings/okul/kampusler'] },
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
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: SESSION });
  mockedUseOrganization.mockReturnValue(orgValue());
});

// Y4-8 (F10) — iki kampüs: "Kampüsler" sayfası listelenir (önceki davranış).
beforeEach(() => {
  vi.mocked(useLocations).mockReturnValue({
    status: 'ready',
    locations: [{ id: 'k1' }, { id: 'k2' }] as unknown as ReturnType<typeof useLocations>['locations'],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  });
});

describe('LocationsSettingsPage — kart görünümü (useKartGorunumu true)', () => {
  it('2 kampüs → role=list içinde 2 listitem, tablo YOK', async () => {
    mockedFetchLocations.mockResolvedValue([
      lokasyon({ id: 'loc-1', name: 'Merkez Kampüs', isActive: true }),
      lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs', isActive: false }),
    ]);
    renderPage();

    const liste = await screen.findByRole('list', { name: LOCATIONS_METIN.liste.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('son aktif kampüs kartında "Pasife Al" disabled; diğerinde etkin', async () => {
    mockedFetchLocations.mockResolvedValue([
      lokasyon({ id: 'loc-1', name: 'Merkez Kampüs', isActive: true }),
      lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs', isActive: false }),
    ]);
    renderPage();

    const liste = await screen.findByRole('list', { name: LOCATIONS_METIN.liste.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    const merkezKarti = kartlar.find((k) => within(k).queryByText('Merkez Kampüs')) as HTMLElement;
    expect(within(merkezKarti).getByRole('button', { name: LOCATIONS_METIN.pasifeAl.onayla })).toBeDisabled();

    const bahceKarti = kartlar.find((k) => within(k).queryByText('Bahçelievler Kampüs')) as HTMLElement;
    expect(within(bahceKarti).getByRole('button', { name: LOCATIONS_METIN.aktifEt.buton })).not.toBeDisabled();
  });

  it('tek kampüslü okulda boş-durum gösterir, liste YOK', async () => {
    mockedFetchLocations.mockResolvedValue([lokasyon()]);
    renderPage();

    expect(await screen.findByText(LOCATIONS_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: LOCATIONS_METIN.liste.baslik })).not.toBeInTheDocument();
  });
});
