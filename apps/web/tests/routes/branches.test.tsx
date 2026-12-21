// apps/web/tests/routes/branches.test.tsx — G66 Dalga C (Sonnet-B; görev
// kartı adım 9-10). `/branches` (şube dağıtımı sihirbazı). Harness
// `tests/routes/children-import.test.tsx` KALIBI AYNEN: QueryClientProvider +
// createMemoryRouter + `use-organization` mock + `features/distribution/api`
// importOriginal mock. Sonnet-A'nın bileşenleri (`kapsam-adimi.tsx`/
// `oneri-adimi.tsx`) BAĞIMSIZLIK gereği FABRİKALI (importOriginal YOK) taklit
// edilir — bu rota testi A'nın dosyalarına bağımlı DEĞİLDİR (A'nın dosyaları
// bu test yazılırken diskte OLMAYABİLİR). `@shared/class-distribution`
// (`dagitimOner` dahil) GERÇEK kalır — öneri üretimi bu testte GERÇEK
// algoritmayla çalışır, yalnız sunucu tarafı (`fetchDistributionRoster`/
// `saveDistribution`/`applyDistribution`/`fetchDistributionDrafts`) taklittir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { DistributionRoster, DistributionDraft } from '../../src/features/distribution/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/distribution/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/distribution/api')>();
  return {
    ...actual,
    fetchDistributionRoster: vi.fn(),
    saveDistribution: vi.fn(),
    applyDistribution: vi.fn(),
    fetchDistributionDrafts: vi.fn(),
  };
});

// A'nın dosyaları (kapsam-adimi.tsx/oneri-adimi.tsx) bu görev kartı
// yazılırken diskte OLMAYABİLİR — FABRİKALI mock (importOriginal YOK), bu
// dosya A'sız da koşabilir (görev kartı BAĞIMSIZLIK maddesi). Yalnız bu
// testlerin gözlemlediği prop'lar (onSecim/onOneriUret/secim/uretiliyor/
// onUygula/uygulaniyor) sahte DOM'a yansıtılır — gerçek görsel/erişilebilirlik
// A'nın kendi bileşen testlerinin (`tests/features/distribution/kapsam-
// adimi.test.tsx`/`oneri-adimi.test.tsx`) işi.
interface KapsamAdimiMockProps {
  secim: { mod: string; classIds: string[] };
  onSecim: (yama: { mod?: string; classIds?: string[] }) => void;
  onOneriUret: () => void;
  uretiliyor: boolean;
}
interface OneriAdimiMockProps {
  onUygula: () => void;
  uygulaniyor: boolean;
}

vi.mock('../../src/features/distribution/components/kapsam-adimi', () => ({
  KapsamAdimi: (props: KapsamAdimiMockProps) => (
    <div>
      <p>kapsam-adimi-mock</p>
      <p>secim-mod:{props.secim.mod}</p>
      <button onClick={() => props.onSecim({ mod: 'yeniden_dengele', classIds: ['class-1'] })}>
        mod-degistir
      </button>
      <button onClick={() => props.onOneriUret()} disabled={props.uretiliyor}>
        oneri-uret-tetikle
      </button>
    </div>
  ),
}));
vi.mock('../../src/features/distribution/components/oneri-adimi', () => ({
  OneriAdimi: (props: OneriAdimiMockProps) => (
    <div>
      <p>oneri-adimi-mock</p>
      <button onClick={() => props.onUygula()} disabled={props.uygulaniyor}>
        uygula-tetikle
      </button>
    </div>
  ),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchDistributionRoster,
  saveDistribution,
  applyDistribution,
  fetchDistributionDrafts,
} from '../../src/features/distribution/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { DISTRIBUTION_METIN } from '../../src/features/distribution/messages';
import BranchesPage from '../../src/routes/branches';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchRoster = vi.mocked(fetchDistributionRoster);
const mockedSaveDistribution = vi.mocked(saveDistribution);
const mockedApplyDistribution = vi.mocked(applyDistribution);
const mockedFetchDrafts = vi.mocked(fetchDistributionDrafts);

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

function rosterVerisi(overrides: Partial<DistributionRoster> = {}): DistributionRoster {
  return {
    cocuklar: [
      {
        childId: 'child-1',
        firstName: 'Ayşe',
        lastName: 'Yılmaz',
        birthDate: '2021-03-15',
        gender: 'female',
        classId: null,
        specialEducation: false,
        familyKey: null,
      },
    ],
    siniflar: [
      {
        classId: 'class-1',
        name: 'Kelebekler',
        capacity: 5,
        ageGroup: null,
        academicYear: '2026-2027',
        locationId: 'loc-1',
        shift: 'sabah',
        mevcut: 0,
      },
    ],
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <BranchesPage /> },
      { path: '/children', element: <p>Çocuklar Sayfası</p> },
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
  mockedUseLocations.mockReturnValue(locationsValue());
  mockedFetchRoster.mockResolvedValue(rosterVerisi());
  mockedFetchDrafts.mockResolvedValue([] as DistributionDraft[]);
});

describe('BranchesPage — dört durum', () => {
  it('roster yükleniyorken iskelet gösterir, kapsam-adimi-mock henüz YOK', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchRoster.mockReturnValue(new Promise<DistributionRoster>(() => {})); // hiç çözülmez — kalıcı yükleniyor
    renderPage();

    expect(screen.queryByText('kapsam-adimi-mock')).not.toBeInTheDocument();
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('roster reddedilince hatalar.bilinmeyen metnini gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchRoster.mockRejectedValue(new Error('boom'));
    renderPage();

    expect(await screen.findByText(DISTRIBUTION_METIN.hatalar.bilinmeyen, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('sınıf yoksa bosDurum.baslik gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchRoster.mockResolvedValue(rosterVerisi({ siniflar: [] }));
    renderPage();

    expect(await screen.findByText(DISTRIBUTION_METIN.bosDurum.baslik)).toBeInTheDocument();
  });
});

describe('BranchesPage — adım patikası + kapsam adımı', () => {
  it('3 adımlık patika görünür (rol=list, 3 listitem)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    const patika = await screen.findByRole('list', { name: DISTRIBUTION_METIN.baslik });
    expect(within(patika).getAllByRole('listitem')).toHaveLength(3);
  });

  // E-1 (G93 devir) — PageHeader artık `description` alır.
  it('G93-F/E-1 — sayfa açıklaması DISTRIBUTION_METIN.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByText(DISTRIBUTION_METIN.aciklama)).toBeInTheDocument();
  });

  it('kapsam-adimi mock üzerinden mod değişimi GERÇEK hook durumuna iletilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByText('secim-mod:sinifsizlar')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'mod-degistir' }));

    expect(await screen.findByText('secim-mod:yeniden_dengele')).toBeInTheDocument();
  });
});

describe('BranchesPage — öneri üretimi ve uygulama akışı', () => {
  it('"Öneri üret" tetiklendikten sonra adım 2 gövdesi (oneri-adimi-mock) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    await screen.findByText('kapsam-adimi-mock');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'mod-degistir' }));
    await user.click(screen.getByRole('button', { name: 'oneri-uret-tetikle' }));

    expect(await screen.findByText('oneri-adimi-mock')).toBeInTheDocument();
  });

  it('uygula başarılı olunca adım 3\'te sonuc(yerlesen, degisen) metni görünür, sonra listeye dön /children\'e gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveDistribution.mockResolvedValue('draft-1');
    mockedApplyDistribution.mockResolvedValue({ yerlesen: 3, degisen: 2 });
    renderPage();

    await screen.findByText('kapsam-adimi-mock');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'mod-degistir' }));
    await user.click(screen.getByRole('button', { name: 'oneri-uret-tetikle' }));
    await screen.findByText('oneri-adimi-mock');
    await user.click(screen.getByRole('button', { name: 'uygula-tetikle' }));

    expect(await screen.findByText(DISTRIBUTION_METIN.sonuc(3, 2))).toBeInTheDocument();
    expect(mockedSaveDistribution).toHaveBeenCalledTimes(1);
    expect(mockedApplyDistribution).toHaveBeenCalledWith('org-1', 'draft-1');

    await user.click(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.listeyeDon }));
    expect(await screen.findByText('Çocuklar Sayfası')).toBeInTheDocument();
  });
});
