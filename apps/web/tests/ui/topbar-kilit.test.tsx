// apps/web/tests/ui/topbar-kilit.test.tsx
// Y6-6 kartı A8, G15 — üst çubuk kullanıcı menüsü: masaüstünde (köprü varken) "Şimdi kilitle" durur ve köprünün
// `kilitle()` işlevini çağırır. Y7-7 (G4) — çıkış öğesi giriş ekranıyla birlikte kalktı: köprü yokken menüde yalnız
// "Profilim" kalır. Kurulum emsali `tests/ui/topbar-yardim.test.tsx`teki hook mock iskeletidir.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
vi.mock('../../src/components/layout/use-shift-counts', () => ({ useShiftCounts: vi.fn() }));
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { useShiftCounts } from '../../src/components/layout/use-shift-counts';
import { fetchPendingCounts } from '../../src/features/notifications/api';
import { Topbar } from '../../src/components/layout/topbar';
import { createQueryClient } from '../../src/lib/query';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';

// Kalkan çıkış öğesinin eski metni; menüde hiçbir durumda geçmemeli.
const ESKI_CIKIS = 'Çıkış Yap';

const UYELIK: Membership = {
  organizationId: 'org-1',
  role: 'owner',
  organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
};

function sahteKopru(): IlkadimKoprusu {
  return {
    surum: '0.0.0',
    baglanti: null,
    oturumAl: async () => null,
    pdfKaydet: async () => ({ durum: 'vazgecildi' }),
    acilisDurumu: async () => ({ asama: 'hazir', donus: null }),
    ilkKurulum: async () => ({ tamam: true }),
    parolaHazirla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    parolaOnayla: async () => false,
    kilidiAc: async () => ({ tamam: true }),
    kurtarmaIleYenile: async () => ({ tamam: true }),
    sirlariKurtar: async () => ({ tamam: true }),
    kilitle: vi.fn(async () => undefined),
    parolaDegistir: async () => ({ tamam: true }),
    kilitAyari: async () => ({ bostaDakika: 10 }),
    kilitAyariYaz: async () => true,
    diskSifreleme: async () => ({ durum: 'acik' }),
    diskSifrelemeYenile: async () => ({ durum: 'acik' }),
    imhaDurumu: async () => ({ tamam: false }),
    imhaOnayla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    imhaErtele: async () => false,
    tanilamaKaydet: async () => ({ durum: 'vazgecildi' }),
    yedekDurumu: async () => null,
    yedekAl: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    yedekKlasoruSec: async () => ({ durum: 'vazgecildi' }),
    yedekKlasorunuErtele: async () => false,
    yedeklemedenKapat: async () => undefined,
    kapanisYedeginiYenile: async () => undefined,
    kurtarmaYenilemeHazirla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    kurtarmaYenilemeOnayla: async () => false,
    geriYuklemeyeGec: async () => false,
    geriYuklemeListesi: async () => null,
    geriYuklemeDosyasiSec: async () => ({ durum: 'vazgecildi' }),
    geriYuklemeSina: async () => ({ tamam: false, hata: 'okunamadi' }),
    geriYuklemeBaslat: async () => false,
    geriYuklemedenCik: async () => undefined,
    oncekiVeriyeDon: async () => false,
    kopyayiKapat: async () => ({ basladi: false, neden: 'bilinmeyen' }),
    kopyaKapatmaYaniti: async () => undefined,
    // Y8-5: güncelleme üyeleri — bu test güncellemeyi kullanmaz, yalnız köprü tipini tamamlar.
    guncellemeDurumu: async () => null,
    guncellemeDenetle: async () => null,
    guncellemeKur: async () => ({ durum: 'hazir-degil' }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'u1', email: '' } } as SessionContextValue['session'],
  });
  vi.mocked(useOrganization).mockReturnValue({
    status: 'ready',
    memberships: [UYELIK],
    organization: UYELIK,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  } as OrganizationContextValue);
  vi.mocked(useLocations).mockReturnValue({
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  } as LocationContextValue);
  vi.mocked(useProfile).mockReturnValue({ fullName: 'Ayşe Yılmaz', status: 'ready' });
  vi.mocked(useShiftCounts).mockReturnValue({ data: undefined } as ReturnType<typeof useShiftCounts>);
  vi.mocked(fetchPendingCounts).mockResolvedValue({});
});

afterEach(() => {
  delete window.ilkadim;
});

function renderTopbar() {
  const router = createMemoryRouter(
    [
      { path: '/children', element: <Topbar gizli={false} degistir={() => {}} /> },
    ],
    { initialEntries: ['/children'] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

async function menuyuAc(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Ayşe Yılmaz' }));
}

describe('Topbar — masaüstünde "Şimdi kilitle" (Y6-6 A8)', () => {
  it('köprü varken menüde "Profilim" ve "Şimdi kilitle" var, çıkış öğesi yok; tıklayınca kilitle() çağrılır', async () => {
    const kopru = sahteKopru();
    window.ilkadim = kopru;
    const user = userEvent.setup();
    const router = renderTopbar();
    await menuyuAc(user);

    expect(await screen.findByRole('menuitem', { name: MASAUSTU_METIN.ayar.simdiKilitle })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: LAYOUT_METIN.kullaniciMenusu.profil })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: ESKI_CIKIS })).not.toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: MASAUSTU_METIN.ayar.simdiKilitle }));
    expect(kopru.kilitle).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe('/children');
  });

  // Y7-7 (G4) — köprü yokken menüde yalnız "Profilim" durur: ne çıkış ne kilit öğesi.
  it('köprü yokken menüde yalnız "Profilim" var: çıkış ve "Şimdi kilitle" öğesi yok', async () => {
    const user = userEvent.setup();
    renderTopbar();
    await menuyuAc(user);

    expect(await screen.findByRole('menuitem', { name: LAYOUT_METIN.kullaniciMenusu.profil })).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    expect(screen.queryByRole('menuitem', { name: ESKI_CIKIS })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: MASAUSTU_METIN.ayar.simdiKilitle })).not.toBeInTheDocument();
  });

  it('"Profilim" metni birebir', () => {
    expect(LAYOUT_METIN.kullaniciMenusu.profil).toBe('Profilim');
  });
});
