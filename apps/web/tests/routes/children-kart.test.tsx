// apps/web/tests/routes/children-kart.test.tsx — G93-C Görev A3. Kanca
// vi.mock ile true'ya sabitlenir (dar ekran) → /children YALNIZ kart
// listesini render eder. Fikstür/mock kalıbı children-list.test.tsx'ten
// AYNEN kopyalandı; bu dosyaya DOKUNULMADI ve o dosya AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { maskeleTelefon } from '@shared/mask';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ChildCursor, ChildPage, ChildRow } from '../../src/features/children/api';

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
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildrenPage: vi.fn(),
    fetchEmergencyContactsList: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchChildrenPage, fetchEmergencyContactsList } from '../../src/features/children/api';
import { fetchClasses } from '../../src/features/classes/api';
import { supabase } from '../../src/lib/supabase';
import { createQueryClient } from '../../src/lib/query';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { Toaster } from '../../src/components/ui/toast';
import ChildrenPage from '../../src/routes/children';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);
const mockedFetchEmergencyContactsList = vi.mocked(fetchEmergencyContactsList);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedRpc = vi.mocked(supabase.rpc);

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

function cocuk(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-03-15',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    primaryGuardian: { fullName: 'Ayşe Aydın', phone: '05551234567' },
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function sayfa(rows: ChildRow[], nextCursor: ChildCursor | null = null): ChildPage {
  return { rows, nextCursor };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <ChildrenPage /> },
      { path: '/children/new', element: <p>Yeni Çocuk Sayfası</p> },
      { path: '/children/:childId', element: <p>Çocuk Detayı</p> },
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
  mockedFetchEmergencyContactsList.mockResolvedValue([]);
});

describe('ChildrenPage — kart görünümü (useKartGorunumu true)', () => {
  it('3 çocuk → role=list içinde 3 listitem, tablo YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(
      sayfa([
        cocuk({ id: 'child-1', firstName: 'Zeynep' }),
        cocuk({ id: 'child-2', firstName: 'Elif' }),
        cocuk({ id: 'child-3', firstName: 'Ada' }),
      ]),
    );
    renderPage();

    const liste = await screen.findByRole('list', { name: CHILDREN_METIN.liste.baslik });
    expect(within(liste).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('tek kampüslü okulda (kampusGorunur=false) kart içinde "Kampüs" etiketi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk({ locationId: 'loc-1' })]));
    renderPage();

    await screen.findByRole('list', { name: CHILDREN_METIN.liste.baslik });
    expect(screen.queryByText(CHILDREN_METIN.liste.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('kartta "Göster" tıklanınca log_pii_view RPC\'si çağrılır ve tam telefon görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('list', { name: CHILDREN_METIN.liste.baslik });
    const maskeliMetin = maskeleTelefon('05551234567');
    expect(screen.getByText(maskeliMetin)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Telefon bilgisini göster/i }));

    expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
      p_org: 'org-1',
      p_entity_type: 'child',
      p_entity_id: 'child-1',
      p_field: 'guardian_phone',
    });
    expect(await screen.findByText('05551234567')).toBeInTheDocument();
  });

  it('boş dizi → EmptyState başlığı görünür, liste YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(CHILDREN_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: CHILDREN_METIN.liste.baslik })).toBeNull();
  });
});
