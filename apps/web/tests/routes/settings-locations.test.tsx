// apps/web/tests/routes/settings-locations.test.tsx
// /settings/okul/kampusler (G20 Faz 4B) — üç durum (§10.3): yükleniyor (iskelet) /
// hata (+ Tekrar dene) / içerik. Render helper + mock kalıbı: settings-organization.test.tsx'teki
// `renderPage` (createMemoryRouter + yerel <Toaster/>) ve dosya başı vi.mock blokları
// (importOriginal ile kısmi `features/settings/api` mock'u, *Keys gerçek kalır).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationRow } from '../../src/features/locations/api';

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
import {
  fetchLocations,
  createLocation,
  setLocationActive,
} from '../../src/features/locations/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import LocationsSettingsPage from '../../src/routes/settings/okul/kampusler';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchLocations = vi.mocked(fetchLocations);
const mockedCreateLocation = vi.mocked(createLocation);
const mockedSetLocationActive = vi.mocked(setLocationActive);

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
    [
      { path: '/settings/okul/kampusler', element: <LocationsSettingsPage /> },
      { path: '/settings/okul/bilgiler', element: <p>Okul Ayarları Sayfası</p> },
      { path: '/settings/hesabim', element: <p>Profil Sayfası</p> },
    ],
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

describe('LocationsSettingsPage — owner', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
  });

  it('yüklenirken iskelet gösterir, tablo YOK', () => {
    mockedFetchLocations.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchLocations.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    // use-organization.test.tsx'teki AYNI gerekçe: retry:1 → ilk hatadan
    // ~1000ms sonra otomatik ikinci deneme; varsayılan waitFor zaman aşımı
    // (1000ms) bu gecikmeyle yarışıp kaybedebilir.
    const tekrarDene = await screen.findByRole(
      'button',
      { name: LOCATIONS_METIN.hata.tekrarDene },
      { timeout: 2000 },
    );

    mockedFetchLocations.mockResolvedValue([lokasyon()]);
    await user.click(tekrarDene);

    await screen.findByText(LOCATIONS_METIN.liste.bos.baslik);
  });

  it('tek kampüslü okulda boş-durum gösterir ("Kampüs ekle" eylemi)', async () => {
    mockedFetchLocations.mockResolvedValue([lokasyon()]);
    renderPage();

    expect(await screen.findByText(LOCATIONS_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: LOCATIONS_METIN.liste.bos.eylem })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('2+ kampüslü okulda tablo render edilir; Durum pill Aktif/Pasif doğru gösterilir', async () => {
    mockedFetchLocations.mockResolvedValue([
      lokasyon({ id: 'loc-1', name: 'Merkez Kampüs', isActive: true }),
      lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs', isActive: false }),
    ]);
    renderPage();

    await screen.findByText('Merkez Kampüs');
    const rows = screen.getAllByRole('row');
    const merkezSatir = rows.find((r) => within(r).queryByText('Merkez Kampüs')) as HTMLElement;
    expect(within(merkezSatir).getByText(LOCATIONS_METIN.liste.durum.aktif)).toBeInTheDocument();
    const bahceSatir = rows.find((r) => within(r).queryByText('Bahçelievler Kampüs')) as HTMLElement;
    expect(within(bahceSatir).getByText(LOCATIONS_METIN.liste.durum.pasif)).toBeInTheDocument();
  });

  it('son aktif kampüste "Pasife Al" butonu disabled; diğerinde etkin', async () => {
    mockedFetchLocations.mockResolvedValue([
      lokasyon({ id: 'loc-1', name: 'Merkez Kampüs', isActive: true }),
      lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs', isActive: false }),
    ]);
    renderPage();

    await screen.findByText('Merkez Kampüs');
    const rows = screen.getAllByRole('row');
    const merkezSatir = rows.find((r) => within(r).queryByText('Merkez Kampüs')) as HTMLElement;
    expect(within(merkezSatir).getByRole('button', { name: LOCATIONS_METIN.pasifeAl.onayla })).toBeDisabled();

    const bahceSatir = rows.find((r) => within(r).queryByText('Bahçelievler Kampüs')) as HTMLElement;
    expect(within(bahceSatir).getByRole('button', { name: LOCATIONS_METIN.aktifEt.buton })).not.toBeDisabled();
  });

  it('pasife-alma onay dialoğu → onaylayınca setLocationActive(false) çağrılır + liste invalidate + toast', async () => {
    mockedFetchLocations.mockResolvedValue([
      lokasyon({ id: 'loc-1', name: 'Merkez Kampüs', isActive: true }),
      lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs', isActive: true }),
    ]);
    mockedSetLocationActive.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Bahçelievler Kampüs');
    const rows = screen.getAllByRole('row');
    const bahceSatir = rows.find((r) => within(r).queryByText('Bahçelievler Kampüs')) as HTMLElement;
    await user.click(within(bahceSatir).getByRole('button', { name: LOCATIONS_METIN.pasifeAl.onayla }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOCATIONS_METIN.pasifeAl.onayla }));

    await waitFor(() => expect(mockedSetLocationActive).toHaveBeenCalledWith('org-1', 'loc-2', false));
    await screen.findByText(LOCATIONS_METIN.pasifeAl.basarili);
  });

  it('"Kampüs Ekle" formu: boş ad ile submit → doğrulama hatası gösterir; createLocation ÇAĞRILMAZ', async () => {
    mockedFetchLocations.mockResolvedValue([lokasyon()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOCATIONS_METIN.liste.bos.baslik);
    await user.click(screen.getByRole('button', { name: LOCATIONS_METIN.liste.bos.eylem }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOCATIONS_METIN.form.kaydet }));

    await within(dialog).findByText('Kampüs adı gerekli');
    expect(mockedCreateLocation).not.toHaveBeenCalled();
  });
});
