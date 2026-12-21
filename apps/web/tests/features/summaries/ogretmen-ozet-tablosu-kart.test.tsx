// apps/web/tests/features/summaries/ogretmen-ozet-tablosu-kart.test.tsx —
// G93-C-2. Kanca vi.mock ile true → /ozet/ogretmen YALNIZ kart listesini
// render eder. Fikstür/mock kalıbı tests/routes/ozet-ogretmen.test.tsx'ten
// AYNEN kopyalandı; o dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';
import type { LocationContextValue } from '../../../src/hooks/use-locations';
import type { ClassSummary } from '../../../src/features/classes/api';
import type { OgretmenKadroSonucu, BugunkuYoklamaRow, BugunkuRaporRow } from '../../../src/features/summaries/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../../src/features/summaries/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/summaries/api')>();
  return {
    ...actual,
    fetchOgretmenOzetiKadro: vi.fn(),
    fetchBugunkuYoklama: vi.fn(),
    fetchBugunkuRaporlar: vi.fn(),
    fetchBekleyenMazeretSayisi: vi.fn(),
  };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { useLocations } from '../../../src/hooks/use-locations';
import { fetchClasses } from '../../../src/features/classes/api';
import {
  fetchOgretmenOzetiKadro,
  fetchBugunkuYoklama,
  fetchBugunkuRaporlar,
  fetchBekleyenMazeretSayisi,
} from '../../../src/features/summaries/api';
import { createQueryClient } from '../../../src/lib/query';
import { SUMMARIES_METIN } from '../../../src/features/summaries/messages';
import OgretmenOzetiPage from '../../../src/routes/ozet/ogretmen';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchKadro = vi.mocked(fetchOgretmenOzetiKadro);
const mockedFetchYoklama = vi.mocked(fetchBugunkuYoklama);
const mockedFetchRaporlar = vi.mocked(fetchBugunkuRaporlar);
const mockedFetchMazeret = vi.mocked(fetchBekleyenMazeretSayisi);

const K = SUMMARIES_METIN.ogretmen;

function membership(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}
function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}
function locationsValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function classRow(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'c1',
    name: 'Papatya',
    ageGroup: null,
    capacity: 20,
    academicYear: '2026-2027',
    shift: null,
    colorIndex: 1,
    childCount: 5,
    teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }],
    locationId: 'loc-1',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <OgretmenOzetiPage /> }], { initialEntries: ['/'] });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function dolduDurumKur() {
  mockedFetchClasses.mockResolvedValue([classRow(), classRow({ id: 'c2', name: 'Menekşe', teachers: [] })]);
  const kadro: OgretmenKadroSonucu = { gorevdeSayisi: 3, izinliStaffIds: ['s1'] };
  mockedFetchKadro.mockResolvedValue(kadro);
  const yoklama: BugunkuYoklamaRow[] = [
    { classId: 'c1', status: 'present' },
    { classId: 'c1', status: 'excused' },
    { classId: 'c1', status: 'absent' },
  ];
  mockedFetchYoklama.mockResolvedValue(yoklama);
  const raporlar: BugunkuRaporRow[] = [{ classId: 'c1' }];
  mockedFetchRaporlar.mockResolvedValue(raporlar);
  mockedFetchMazeret.mockResolvedValue(2);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationsValue());
});

describe('OgretmenOzetTablosu — kart görünümü (useKartGorunumu true)', () => {
  it('2 sınıf → role=list içinde 2 listitem (ozet-sinif-satiri testid\'i kartta), tablo YOK', async () => {
    dolduDurumKur();
    renderPage();

    const liste = await screen.findByRole('list', { name: K.tablo.baslik });
    const kartlar = within(liste).getAllByTestId('ozet-sinif-satiri');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).toBeNull();
    // Rapor yazılmadı rozeti Menekşe kartında (mazeret fikstürü yalnız c1'i kapsıyor).
    expect(within(kartlar[1]).getByText(K.tablo.raporYazilmadi)).toBeInTheDocument();
  });

  it('hiç sınıf yoksa (boş okul) EmptyState gösterir, liste YOK', async () => {
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchKadro.mockResolvedValue({ gorevdeSayisi: 0, izinliStaffIds: []});
    mockedFetchYoklama.mockResolvedValue([]);
    mockedFetchRaporlar.mockResolvedValue([]);
    mockedFetchMazeret.mockResolvedValue(0);
    renderPage();

    expect(await screen.findByText(K.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: K.tablo.baslik })).toBeNull();
  });
});
