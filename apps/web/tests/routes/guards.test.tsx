import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// `from` ve `rpc` yalnız "profil/tablo/RPC sorgusu HİÇ atılmaz" iddialarının sayacıdır:
// kapıların hiçbiri tablo okumaz ya da RPC çağırmaz (Y3-1 — ürün sahibi paneli söküldü,
// üyeliksiz kullanıcının kimlik profiline bakan dal kalktı; Y3-2b — okul askısı
// sorgusu da söküldü).
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));
// Y4-9b (F2) — uygulama yönlendiricisi testi (aşağıdaki "uygulama yönlendiricisi" describe'ı) router.tsx'in
// GERÇEK `routes` dizisini çalıştırır. Yalnız kapı zincirinin dışındaki ağır parçalar yer tutucuya iner:
// AppShell bir `nav` + Outlet, iki hedef sayfa düz metin. Yer tutucular createElement ile kurulur (fabrika
// dosyanın üst düzey ithallerine dayanmaz). Y7-7 — hukuki onay kapısı silindi; yer tutucusu da kalktı.
vi.mock('../../src/components/layout/app-shell', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router');
  return {
    AppShell: () => createElement('div', null, createElement('nav', { 'aria-label': 'kabuk menüsü' }), createElement(Outlet)),
  };
});
vi.mock('../../src/routes/help', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('p', null, 'yardım sayfası') };
});
vi.mock('../../src/routes/settings/hesabim/profil', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('p', null, 'hesabım sayfası') };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { supabase } from '../../src/lib/supabase';
import { toast } from '../../src/components/ui/toast';
import { ROTA_METIN } from '../../src/routes/route-messages';
import { RequireAuth, RequireOrg, FullPageLoading } from '../../src/routes/guards';
import { routes } from '../../src/routes/router';
import { YuklemeKapisiProvider } from '../../src/components/layout/yukleme-kapisi';

// G113 dalga 1 · T9 — bekleyen kapılar artık kendileri iskelet DÖNDÜRMEZ (null döner); tek tam sayfa
// kaplamayı kök rotadaki YuklemeKapisiProvider çizer. Gerçek ağaçtaki yerleşim (sağlayıcı kapıların
// atası) her render yardımcısında burada kurulur; "Yükleniyor" iddiaları sağlayıcı ALTINDA ölçülür.
function kapiSarmali(ui: ReactNode) {
  return <YuklemeKapisiProvider kaplama={<FullPageLoading />}>{ui}</YuklemeKapisiProvider>;
}

const mockedSession = vi.mocked(useSession);
const mockedOrg = vi.mocked(useOrganization);
const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

function session(status: SessionContextValue['status']): SessionContextValue {
  return { status, session: status === 'authenticated' ? ({ user: { id: 'u1' } } as SessionContextValue['session']) : null };
}
function orgValue(partial: Partial<OrganizationContextValue>): OrganizationContextValue {
  return {
    status: 'ready', memberships: [], organization: null,
    setActiveOrganization: vi.fn(), refetch: vi.fn(), ...partial,
  };
}
const UYELIK = { organizationId: 'org-1', role: 'owner', organization: { id: 'org-1', name: 'Okul', logoUrl: null } } as Membership;

// `renderTree` bir `QueryClientProvider` altında render eder (kapılar sorgu atmaz — Y3-2b; sarmalayıcı
// tüm dallarda şeffaf ve zararsızdır). Y7-7 — giriş ekranı, okulsuz hesap sayfası ve `RedirectIfAuth`
// kalktı: ağaçta yönlendirme hedefi yoktur; kapılar kendi tam sayfa ekranını çizer, adres değişmez.
function renderTree(guard: 'auth' | 'org', initialPath: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        element: guard === 'auth' ? <RequireAuth /> : <RequireOrg />,
        children: [
          { path: '/korunan', element: <p>korunan içerik</p> },
          // Y3-1 — ayrı bir yönetim giriş kapısı YOK: bu yol da sıradan korunan yol sayılır.
          { path: '/admin/korunan', element: <p>korunan admin içerik</p> },
        ],
      },
      { path: '/', element: <p>panel</p> },
    ],
    { initialEntries: [initialPath] },
  );
  render(
    kapiSarmali(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return router;
}

describe('rota korumaları', () => {
  beforeEach(() => vi.clearAllMocks());

  it('RequireAuth: loading iskelet gösterir (role=status)', () => {
    mockedSession.mockReturnValue(session('loading'));
    renderTree('auth', '/korunan');
    expect(screen.getByRole('status', { name: 'Yükleniyor' })).toBeInTheDocument();
  });

  // Y7-7 (G1) — oturum kurulamazsa (anonim) kapı yönlendirmez: tam sayfa "Oturum açılamadı" ekranını çizer.
  // "Tekrar dene" kapı sayfasına (`/acilis.html`) giden bir BAĞLANTIDIR; kapı gerçek durumu bilir ve doğru
  // ekrana götürür. Kendiliğinden yönlendirme yoktur (adres değişmez): döngü olmaz.
  it('RequireAuth: anonim → "Oturum açılamadı" ekranı, "Tekrar dene" bağlantısı kapı sayfasına gider, adres değişmez', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    const router = renderTree('auth', '/korunan?x=1');
    expect(screen.getByRole('heading', { level: 1, name: ROTA_METIN.oturumHatasi.baslik })).toBeInTheDocument();
    expect(screen.getByText(ROTA_METIN.oturumHatasi.aciklama)).toBeInTheDocument();
    const baglanti = screen.getByRole('link', { name: ROTA_METIN.oturumHatasi.tekrarDene });
    expect(baglanti).toHaveAttribute('href', '/acilis.html');
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/korunan');
    expect(router.state.location.search).toBe('?x=1');
  });

  it('RequireAuth: anonim, eski yönetim yolu biçimindeki hedefte de aynı ekranı çizer (ayrı giriş kapısı yok)', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    renderTree('auth', '/admin/korunan?sekme=x');
    expect(screen.getByRole('heading', { level: 1, name: ROTA_METIN.oturumHatasi.baslik })).toBeInTheDocument();
    expect(screen.queryByText('korunan admin içerik')).not.toBeInTheDocument();
  });

  it('RequireAuth: oturumlu içerik render eder', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    renderTree('auth', '/korunan');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: ROTA_METIN.oturumHatasi.baslik })).not.toBeInTheDocument();
  });

  it('RequireOrg: üyelik varsa içerik render eder (RPC ve tablo sorgusu hiç atılmaz)', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
    renderTree('org', '/korunan');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(mockedRpc).not.toHaveBeenCalled();
  });

  // Y4-9c (F2) — giriş rol kartları kalktı. Eski sürümün bıraktığı rol işareti sekmede dursa
  // ve gerçek rolle uyuşmasa bile kapı bilgi mesajı üretmez.
  it('RequireOrg: üyelik hazır olunca bilgi mesajı (toast) üretmez', () => {
    sessionStorage.setItem('anaokulu.giris-rol-kontrol', 'ogretmen');
    const bilgi = vi.spyOn(toast, 'info');
    try {
      mockedSession.mockReturnValue(session('authenticated'));
      mockedOrg.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
      renderTree('org', '/korunan');
      expect(screen.getByText('korunan içerik')).toBeInTheDocument();
      expect(bilgi).not.toHaveBeenCalled();
    } finally {
      bilgi.mockRestore();
      sessionStorage.clear();
    }
  });

  it('RequireOrg: loading iskelet', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ status: 'loading' }));
    renderTree('org', '/korunan');
    expect(screen.getByRole('status', { name: 'Yükleniyor' })).toBeInTheDocument();
  });

  it('RequireOrg: üyelik sorgusu HATA → fail-closed hata ekranı; ne içerik ne "okul kaydı yok" ekranı (G48)', async () => {
    const refetch = vi.fn();
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ status: 'error', memberships: [], refetch }));
    const user = userEvent.setup();
    renderTree('org', '/korunan');

    expect(await screen.findByRole('heading', { level: 1, name: ROTA_METIN.uyelikHatasi.baslik })).toBeInTheDocument();
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: ROTA_METIN.okulYok.baslik })).not.toBeInTheDocument();
    // Profil sorgusu ve RPC HİÇ atılmaz (hata ≠ "üyelik yok").
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(mockedRpc).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: ROTA_METIN.uyelikHatasi.tekrarDene }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  // Y7-7 (G2) — okulsuz hesap sayfası kalktı: üyelik boşsa kapı aynı kalıpta "Okul kaydı bulunamadı" ekranını
  // çizer; düğme üyelik sorgusunu yeniden sorar. Yönlendirme yok (adres değişmez); RPC ve tablo sorgusu atılmaz.
  it('RequireOrg: üyelik boş → "Okul kaydı bulunamadı" ekranı, düğme üyeliği yeniden sorar, adres değişmez', async () => {
    const refetch = vi.fn();
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ memberships: [], refetch }));
    const user = userEvent.setup();
    const router = renderTree('org', '/korunan');

    expect(await screen.findByRole('heading', { level: 1, name: ROTA_METIN.okulYok.baslik })).toBeInTheDocument();
    expect(screen.getByText(ROTA_METIN.okulYok.aciklama)).toBeInTheDocument();
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/korunan');
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(mockedRpc).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: ROTA_METIN.okulYok.tekrarDene }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('A1 metinleri birebir', () => {
    expect(ROTA_METIN.oturumHatasi).toEqual({
      baslik: 'Oturum açılamadı',
      aciklama: 'Okul bilgilerine ulaşılamadı. Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    });
    expect(ROTA_METIN.okulYok).toEqual({
      baslik: 'Okul kaydı bulunamadı',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    });
  });
});

// Y4-9b (F2) — uygulama yönlendiricisi: router.tsx'in GERÇEK `routes` dizisi çalıştırılır (yer tutucular
// dosya başındaki vi.mock'larda). Kurucu `/settings/hesabim` ve `/help`te kabuğu ve sayfayı görür (yer
// tutucuların gerçekten bağlandığının kanıtı). Y5-5b (2026-12-08) — rol kapısı kalktı: AppShell RequireOrg'un
// doğrudan çocuğudur; öğretmen hesabına ayrılan iddialar da kalktı.
function renderUygulama(adres: string) {
  const router = createMemoryRouter(routes, { initialEntries: [adres] });
  render(
    kapiSarmali(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return router;
}

describe('uygulama yönlendiricisi (router.tsx routes)', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['/settings/hesabim', 'hesabım sayfası'],
    ['/help', 'yardım sayfası'],
  ])('owner: %s kabuğu (nav) ve sayfayı çizer', async (adres, sayfaMetni) => {
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
    const router = renderUygulama(adres);
    expect(await screen.findByText(sayfaMetni)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'kabuk menüsü' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(adres);
  });

  // Y7-7 (K-Y7-29 (a)) — giriş ekranı ve arkasındaki dört web sayfası kalktı: adresleri bilinmeyen adres gibi
  // "Sayfa bulunamadı" ekranına düşer (oturum açık da olsa kapalı da olsa; yönlendirme yok).
  it.each(['/login', '/onboarding', '/no-organization', '/auth/hukuki-onay', '/invite/x'])(
    'kalkan adres %s → "Sayfa bulunamadı" (oturumlu ve oturumsuz)',
    async (adres) => {
      for (const durum of ['authenticated', 'anonymous'] as const) {
        mockedSession.mockReturnValue(session(durum));
        mockedOrg.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
        const router = renderUygulama(adres);
        expect(await screen.findByRole('heading', { level: 1, name: ROTA_METIN.bulunamadi.baslik })).toBeInTheDocument();
        expect(screen.queryByRole('navigation', { name: 'kabuk menüsü' })).not.toBeInTheDocument();
        expect(router.state.location.pathname).toBe(adres);
        document.body.innerHTML = '';
      }
    },
  );

  it('oturum kurulamazsa Genel Durum adresi "Oturum açılamadı" ekranını çizer (kabuk yok)', async () => {
    mockedSession.mockReturnValue(session('anonymous'));
    mockedOrg.mockReturnValue(orgValue({ status: 'ready', memberships: [] }));
    const router = renderUygulama('/');
    expect(await screen.findByRole('heading', { level: 1, name: ROTA_METIN.oturumHatasi.baslik })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'kabuk menüsü' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

// G113 dalga 1 · T9 — yeni sözleşmenin doğrudan kanıtı: bekleyen kapı hiçbir şey ÇİZMEZ (null döner);
// tam sayfa iskelet yalnız kök rotadaki sağlayıcıdadır. Sağlayıcısız render'da role=status
// bulunmaması bunu gösterir (sağlayıcı ALTINDAKİ "Yükleniyor" iddiaları yukarıdaki describe'larda).
describe('kapılar — bekleyen kapı iskelet döndürmez (sağlayıcısız render)', () => {
  beforeEach(() => vi.clearAllMocks());

  function saglayicisizCiz(kapi: ReactNode) {
    const router = createMemoryRouter(
      [{ element: kapi, children: [{ path: '/korunan', element: <p>korunan içerik</p> }] }],
      { initialEntries: ['/korunan'] },
    );
    return render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  }

  function hicbirSeyCizilmedi() {
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
  }

  it('RequireAuth: loading iken hiçbir şey çizmez', () => {
    mockedSession.mockReturnValue(session('loading'));
    saglayicisizCiz(<RequireAuth />);
    hicbirSeyCizilmedi();
  });

  it('RequireOrg: üyelik loading iken hiçbir şey çizmez', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ status: 'loading' }));
    saglayicisizCiz(<RequireOrg />);
    hicbirSeyCizilmedi();
  });
});
