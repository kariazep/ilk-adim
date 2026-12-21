// apps/web/tests/hooks/use-locations.test.tsx
// G20 Faz 4A — use-locations.tsx (use-organization.test.tsx'teki `Probe` + `renderProbe` harness
// kalıbı AYNEN): useOrganization mock'lanır (yalnız organizationId ilgilenir),
// supabase.from('locations') zinciri (select→eq, membership sorgusundan
// FARKLI olarak TEK eq — fetchLocations tek koşullu) mock'lanır. Probe
// context değerlerini metne döker VE gerçek KampusSecici bileşenini de
// mount eder (kartın "seçici gizli/görünür" bulgusu bileşen SEVİYESİNDE
// doğrulanır — Radix Select'e TIKLAMA gerekmediğinden pointer-capture
// polyfill'i şart DEĞİL, yalnız `combobox` rolünün var/yok olması ölçülür).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));
vi.mock('../../src/hooks/use-organization', () => ({
  useOrganization: vi.fn(),
}));

import { supabase } from '../../src/lib/supabase';
import { useOrganization } from '../../src/hooks/use-organization';
import { createQueryClient } from '../../src/lib/query';
import { LocationProvider, useLocations } from '../../src/hooks/use-locations';
import KampusSecici from '../../src/features/locations/components/kampus-secici';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFrom = vi.mocked(supabase.from);

function mockLocationsQuery(result: { data: unknown; error: unknown }) {
  const eq = vi.fn().mockResolvedValue(result);
  const select = vi.fn(() => ({ eq }));
  mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
  return { select, eq };
}

function orgValue(organizationId: string | null): OrganizationContextValue {
  const membership: Membership | null = organizationId
    ? {
        organizationId,
        role: 'owner',
        organization: { id: organizationId, name: 'Okul', logoUrl: null },
      }
    : null;
  return {
    status: 'ready',
    memberships: membership ? [membership] : [],
    organization: membership,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

const TEK_LOKASYON = [
  {
    id: 'loc-1',
    organization_id: 'org-1',
    name: 'Merkez',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    is_active: true,
  },
];

const IKI_LOKASYON = [
  ...TEK_LOKASYON,
  {
    id: 'loc-2',
    organization_id: 'org-1',
    name: 'Şube',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    is_active: true,
  },
];

function Probe() {
  const { status, locations, activeLocationId, canSelectAll, setActiveLocation } = useLocations();
  return (
    <div>
      <p>durum: {status}</p>
      <p>sayı: {locations.length}</p>
      <p>aktif: {activeLocationId}</p>
      <p>tümüSeçilebilir: {canSelectAll ? 'evet' : 'hayır'}</p>
      <button onClick={() => setActiveLocation('loc-2')}>loc-2 seç</button>
      <button onClick={() => setActiveLocation('all')}>tümünü seç</button>
      <button onClick={() => setActiveLocation('olmayan-id')}>geçersiz seç</button>
      <KampusSecici />
    </div>
  );
}

function renderProbe(orgId: string | null, queryClient = createQueryClient()) {
  mockedUseOrganization.mockReturnValue(orgValue(orgId));
  return render(
    <QueryClientProvider client={queryClient}>
      <LocationProvider>
        <Probe />
      </LocationProvider>
    </QueryClientProvider>,
  );
}

describe('useLocations + KampusSecici', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('tek kampüs: activeLocationId o kampüsün id\'si, seçici GİZLİ (bileşen null)', async () => {
    mockLocationsQuery({ data: TEK_LOKASYON, error: null });
    renderProbe('org-1');

    await waitFor(() => expect(screen.getByText('aktif: loc-1')).toBeInTheDocument());
    expect(screen.getByText('tümüSeçilebilir: hayır')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('2+ kampüs: seçici GÖRÜNÜR (combobox render edilir)', async () => {
    mockLocationsQuery({ data: IKI_LOKASYON, error: null });
    renderProbe('org-1');

    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    expect(screen.getByText('tümüSeçilebilir: evet')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('setActiveLocation localStorage\'a ORG BAŞINA yazar', async () => {
    mockLocationsQuery({ data: IKI_LOKASYON, error: null });
    const user = userEvent.setup();
    renderProbe('org-1');
    await waitFor(() => expect(screen.getByText('tümüSeçilebilir: evet')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'loc-2 seç' }));

    expect(screen.getByText('aktif: loc-2')).toBeInTheDocument();
    expect(window.localStorage.getItem('active_location:org-1')).toBe('loc-2');
  });

  it('geçersiz id sessizce yok sayılır (state/localStorage değişmez)', async () => {
    mockLocationsQuery({ data: IKI_LOKASYON, error: null });
    const user = userEvent.setup();
    renderProbe('org-1');
    await waitFor(() => expect(screen.getByText('tümüSeçilebilir: evet')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'geçersiz seç' }));

    // 2+ kampüste localStorage boşken varsayılan 'all'.
    expect(screen.getByText('aktif: all')).toBeInTheDocument();
    expect(window.localStorage.getItem('active_location:org-1')).toBeNull();
  });

  it('\'all\' YALNIZ canSelectAll iken kabul edilir (tek kampüste yok sayılır)', async () => {
    mockLocationsQuery({ data: TEK_LOKASYON, error: null });
    const user = userEvent.setup();
    renderProbe('org-1');
    await waitFor(() => expect(screen.getByText('aktif: loc-1')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'tümünü seç' }));

    expect(screen.getByText('aktif: loc-1')).toBeInTheDocument();
    expect(window.localStorage.getItem('active_location:org-1')).toBeNull();
  });

  it('org değişince localStorage anahtarı YENİDEN okunur (org başına izolasyon)', async () => {
    window.localStorage.setItem('active_location:org-1', 'loc-2');
    window.localStorage.setItem('active_location:org-2', 'loc-1');
    const queryClient = createQueryClient();

    mockLocationsQuery({ data: IKI_LOKASYON, error: null });
    const { rerender } = renderProbe('org-1', queryClient);
    await waitFor(() => expect(screen.getByText('aktif: loc-2')).toBeInTheDocument());

    mockedUseOrganization.mockReturnValue(orgValue('org-2'));
    mockLocationsQuery({ data: IKI_LOKASYON, error: null });
    rerender(
      <QueryClientProvider client={queryClient}>
        <LocationProvider>
          <Probe />
        </LocationProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText('aktif: loc-1')).toBeInTheDocument());
  });
});
