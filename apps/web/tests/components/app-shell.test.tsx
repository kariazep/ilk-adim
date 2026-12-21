// apps/web/tests/components/app-shell.test.tsx
// AppShell kabuk bağlamaları: komut kutusu (G73-A), veli alt gezinme çubuğunun
// yokluğu (Y4-9a), yapışkan kenar çubuğu, ScrollRestoration ve belge başlığı (G113 T9).
//
// Mock ön-sözü tests/ui/layout.test.tsx'in AYNISI (AppShell'i render eden HER
// test aynı hook zincirinden geçer — o dosyanın başlık yorumlarındaki
// gerekçeler AYNEN geçerli, burada tekrarlanmaz).
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, ScrollRestoration, type Location } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ProfileResult } from '../../src/features/auth/hooks/use-profile';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
vi.mock('../../src/components/layout/use-shift-counts', () => ({ useShiftCounts: vi.fn() }));
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});
// G73-A — komut kutusunun GERÇEK içeriği (ayrı testte kapsanır,
// tests/components/komut-kutusu.test.tsx) burada test EDİLMEZ; yalnız
// AppShell'in onu `React.lazy` ile AÇIP AÇMADIĞI doğrulanır — sahte
// bileşen `default` export taşır (lazy import bunu bekler).
vi.mock('../../src/components/layout/komut-kutusu', () => ({
  default: () => <div data-testid="kk" />,
}));
// G113 dalga 1 · T9 — AppShell `ScrollRestoration` çizer (belge kaydırması pathname anahtarıyla
// saklanır). Gerçek bileşen jsdom'da window.scrollTo çağırır (gürültü) ve kaydırma çağrılarını
// ölçen testleri bozar; yalnız ona geçirilen `getKey` doğrulanır.
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  ScrollRestoration: vi.fn(() => null),
}));

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { useShiftCounts } from '../../src/components/layout/use-shift-counts';
import { fetchPendingCounts } from '../../src/features/notifications/api';
import { AppShell } from '../../src/components/layout/app-shell';
import { PageContainer } from '../../src/components/layout/page-container';
import { URUN_ADI } from '../../src/lib/brand';
import { createQueryClient } from '../../src/lib/query';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseProfile = vi.mocked(useProfile);
const mockedUseShiftCounts = vi.mocked(useShiftCounts);
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);

const FAKE_SESSION = {
  user: { id: 'u1', email: 'ayse@okul.com' },
} as SessionContextValue['session'];

function uyelik(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}

function orgValue(role: Membership['role']): OrganizationContextValue {
  const membership = uyelik(role);
  return {
    status: 'ready',
    memberships: [membership],
    organization: membership,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function locationValue(): LocationContextValue {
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
  };
}

function profileValue(): ProfileResult {
  return { fullName: 'Ayşe Yılmaz', status: 'ready' };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: FAKE_SESSION });
  mockedUseLocations.mockReturnValue(locationValue());
  mockedUseProfile.mockReturnValue(profileValue());
  mockedUseShiftCounts.mockReturnValue({ data: undefined } as ReturnType<typeof useShiftCounts>);
  mockedFetchPendingCounts.mockResolvedValue({});
});

function renderShell(outletContent: ReactNode = <div>İçerik</div>, queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [{ element: <AppShell />, children: [{ index: true, element: outletContent }] }],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G73-A — komut kutusunun kabuk bağlaması: Ctrl/⌘+K kısayolu VE Topbar'daki
// arama düğmesi ikisi de `aramaAcik` state'ini açar; `KomutKutusuLazy`
// mock'u yerleşince (React.lazy + Suspense) `data-testid="kk"` görünür.
describe('AppShell — komut kutusu kabuk bağlaması (G73-A)', () => {
  // Y4-9b — kabuğa yalnız kurucu ve yönetici girer (Y5-5b'de yönlendiricinin rol kapısı kalktı): bağlama kurucuyla ölçülür.
  it('Ctrl+K kısayolu komut kutusunu açar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();
    expect(screen.queryByTestId('kk')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    expect(await screen.findByTestId('kk')).toBeInTheDocument();
  });

  it("Topbar'daki arama düğmesine (LAYOUT_METIN.arama.dugmeAria) tıklama komut kutusunu açar", async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    fireEvent.click(screen.getByRole('button', { name: LAYOUT_METIN.arama.dugmeAria }));

    expect(await screen.findByTestId('kk')).toBeInTheDocument();
  });
});

// Y4-9a — veli mobil alt gezinme çubuğu (G93-F, eskiden `main`in kardeşi) veli portalıyla birlikte
// kalktı: `main` içerik sütununun son çocuğudur, ardından bir gezinme çubuğu gelmez.
describe('AppShell — veli alt gezinme çubuğu kalktı (Y4-9a)', () => {
  it("owner rolünde main'in ardında gezinme çubuğu yok", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    const main = screen.getByRole('main');
    expect(main.nextElementSibling).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Alt gezinme' })).not.toBeInTheDocument();
  });
});

// G113 dalga 1 · T9 — kabuk altyapısı. Kenar çubuğu masaüstünde yapışkandır (K-G113-12 a, kullanıcı
// kararı 2026-10-21): uzun listede sayfa sonuna inildiğinde menü ekran dışında kalmaz; üst çubuk
// DEĞİŞMEZ. Yalnız masaüstü (lg) için; mevcut gizleme sınıfları layout.test'te ölçülür.
describe('AppShell — yapışkan kenar çubuğu (K-G113-12 a)', () => {
  it('aside lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto taşır', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const { container } = renderShell();
    const aside = container.querySelector('aside');
    expect(aside).not.toBeNull();
    const siniflar = (aside as HTMLElement).className.split(/\s+/);
    for (const sinif of ['lg:sticky', 'lg:top-0', 'lg:h-dvh', 'lg:overflow-y-auto']) {
      expect(siniflar, sinif).toContain(sinif);
    }
  });
});

describe('AppShell — ScrollRestoration (G113 T9, §12 S13)', () => {
  it('ScrollRestoration render edilir (getKey pathname, mock)', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();
    const sahte = vi.mocked(ScrollRestoration);
    expect(sahte).toHaveBeenCalled();
    const getKey = sahte.mock.calls[0]?.[0]?.getKey;
    expect(getKey).toBeTypeOf('function');
    // Anahtar yalnız pathname: arama ya da hash değişimi (sekme geçişi) konumu yeni sayfa saymaz.
    const konum = { pathname: '/children', search: '?sekme=veliler', hash: '#x', state: null, key: 'k1' } as Location;
    expect(getKey?.(konum, [])).toBe('/children');
  });

  it('getKey işlevinin kimliği AppShell yeniden çizimleri arasında sabittir (kaydırma kaydı her çizimde yeniden kurulmaz)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();
    // Ctrl+K kabuğun durumunu değiştirir: AppShell yeniden çizilir.
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await screen.findByTestId('kk');
    const cagrilar = vi.mocked(ScrollRestoration).mock.calls;
    expect(cagrilar.length).toBeGreaterThan(1);
    expect(new Set(cagrilar.map(([props]) => props.getKey)).size).toBe(1);
  });
});

describe('AppShell — belge başlığı ve ilk segment odağı (G113 T9)', () => {
  it('document.title Öğrenciler · Yıldız Anaokulu · İLK ADIM PORTAL', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell(<PageContainer title="Öğrenciler">İçerik</PageContainer>);
    await waitFor(() => expect(document.title).toBe(`Öğrenciler · Yıldız Anaokulu · ${URUN_ADI}`));
  });

  it('ilk segment değişince H1 odak + scrollTo(0, 0)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    try {
      const router = createMemoryRouter(
        [
          {
            element: <AppShell />,
            children: [
              { path: '/fees', element: <PageContainer title="Aidatlar">Aidat içeriği</PageContainer> },
              { path: '/children', element: <PageContainer title="Öğrenciler">Öğrenci içeriği</PageContainer> },
            ],
          },
        ],
        { initialEntries: ['/fees'] },
      );
      render(
        <QueryClientProvider client={createQueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      );

      // İlk yükleme odak çalmaz ve kaydırmaz.
      expect(await screen.findByRole('heading', { level: 1, name: 'Aidatlar' })).not.toHaveFocus();
      expect(scrollTo).not.toHaveBeenCalled();

      await act(async () => {
        await router.navigate('/children');
      });
      expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveFocus();
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    } finally {
      scrollTo.mockRestore();
    }
  });
});

// Y6-7 — disk şifrelemesi uyarı şeridi kabukta içerik alanının (`main`) hemen üstünde durur; köprü yoksa
// (tarayıcı) şerit çizilmez.
describe('AppShell — disk şifrelemesi şeridi (Y6-7)', () => {
  afterEach(() => {
    delete window.ilkadim;
  });

  it('şifreleme kapalıyken şerit main öğesinin hemen önünde görünür', async () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
      diskSifrelemeYenile: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
    } as unknown as IlkadimKoprusu;
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    const serit = await screen.findByRole('status', { name: MASAUSTU_METIN.diskSifreleme.seritEtiketi });
    expect(serit).toHaveTextContent(MASAUSTU_METIN.diskSifreleme.serit.kapali);
    expect(serit.nextElementSibling).toBe(screen.getByRole('main'));
  });

  it('köprü yokken şerit çizilmez', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    expect(screen.queryByRole('status', { name: MASAUSTU_METIN.diskSifreleme.seritEtiketi })).not.toBeInTheDocument();
  });
});

// Y7-3 kartı G13 — bekleyen imha şeridi disk şifrelemesi şeridinin hemen altında, `main`in hemen üstünde durur.
describe('AppShell — bekleyen imha şeridi (Y7-3)', () => {
  afterEach(() => {
    delete window.ilkadim;
  });

  it('iki şerit birlikteyken sıra: disk şifrelemesi, bekleyen imha, main', async () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
      diskSifrelemeYenile: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
      imhaDurumu: vi.fn(
        async () =>
          ({ tamam: true, sayilar: { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 }, hatirlat: true }) as const,
      ),
    } as unknown as IlkadimKoprusu;
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    const imha = await screen.findByRole('status', { name: MASAUSTU_METIN.imha.seritEtiketi });
    const disk = await screen.findByRole('status', { name: MASAUSTU_METIN.diskSifreleme.seritEtiketi });
    expect(imha).toHaveTextContent(MASAUSTU_METIN.imha.serit(141));
    expect(disk.nextElementSibling).toBe(imha);
    expect(imha.nextElementSibling).toBe(screen.getByRole('main'));
  });

  // Y8-3 kartı P3-3 (G14) — yedek uyarı şeridi imha şeridinin altında, içerikten hemen önce durur.
  it('üç şerit birlikteyken sıra: disk şifrelemesi, bekleyen imha, yedek uyarısı, main', async () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
      diskSifrelemeYenile: vi.fn(async () => ({ durum: 'kilitli', neden: 'kapali' }) as const),
      imhaDurumu: vi.fn(
        async () =>
          ({ tamam: true, sayilar: { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 }, hatirlat: true }) as const,
      ),
      yedekDurumu: vi.fn(async () => ({
        hedef: null,
        sonYedek: null,
        sonKopya: null,
        kopyaBekliyor: false,
        suren: null,
        uyari: 'klasor-yok' as const,
        sonHata: null,
      })),
    } as unknown as IlkadimKoprusu;
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    const yedek = await screen.findByRole('status', { name: MASAUSTU_METIN.yedek.seritEtiketi });
    const imha = await screen.findByRole('status', { name: MASAUSTU_METIN.imha.seritEtiketi });
    expect(yedek).toHaveTextContent(MASAUSTU_METIN.yedek.serit['klasor-yok']);
    expect(imha.nextElementSibling).toBe(yedek);
    expect(yedek.nextElementSibling).toBe(screen.getByRole('main'));
  });

  // Y8-5 kartı P3-2 (G14) — güncelleme şeridi yedek uyarısının altında, içerikten hemen önce durur.
  it('yedek uyarısı ve güncelleme birlikteyken sıra: yedek uyarısı, güncelleme, main', async () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => ({ durum: 'acik' }) as const),
      diskSifrelemeYenile: vi.fn(async () => ({ durum: 'acik' }) as const),
      yedekDurumu: vi.fn(async () => ({
        hedef: null,
        sonYedek: null,
        sonKopya: null,
        kopyaBekliyor: false,
        suren: null,
        uyari: 'klasor-yok' as const,
        sonHata: null,
      })),
      guncellemeDurumu: vi.fn(async () => ({
        surum: '0.9.0',
        etkin: true,
        asama: 'hazir' as const,
        yeniSurum: '0.9.1',
        notlar: null,
        yuzde: null,
        sonDenetim: null,
        sonHata: null,
        engel: null,
      })),
    } as unknown as IlkadimKoprusu;
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    const guncelleme = await screen.findByRole('status', { name: MASAUSTU_METIN.guncelleme.seritEtiketi });
    const yedek = await screen.findByRole('status', { name: MASAUSTU_METIN.yedek.seritEtiketi });
    expect(guncelleme).toHaveTextContent(MASAUSTU_METIN.guncelleme.serit('0.9.1'));
    expect(yedek.nextElementSibling).toBe(guncelleme);
    expect(guncelleme.nextElementSibling).toBe(screen.getByRole('main'));
  });

  it('köprü yokken şerit çizilmez', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderShell();

    expect(screen.queryByRole('status', { name: MASAUSTU_METIN.imha.seritEtiketi })).not.toBeInTheDocument();
    expect(screen.queryByRole('status', { name: MASAUSTU_METIN.yedek.seritEtiketi })).not.toBeInTheDocument();
    expect(screen.queryByRole('status', { name: MASAUSTU_METIN.guncelleme.seritEtiketi })).not.toBeInTheDocument();
  });
});
