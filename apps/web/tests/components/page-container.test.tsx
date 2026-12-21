// apps/web/tests/components/page-container.test.tsx — G113 dalga 1 · T9.
// PageContainer'ın üç yeni sorumluluğu:
//   1) içerik genişliği tokeni (max-w-icerik) ve 1d'nin sekmeler / baglam yuvaları;
//   2) belge başlığı (document.title): "{sekme} · {sayfa} · {okul} · İLK ADIM PORTAL"; JSX başlıkta
//      tip düzeyinde zorunlu `belgeBasligi` (kişi ya da sınıf adı belge başlığına YAZILMAZ);
//   3) pathname'in İLK segmenti değişince H1'e odak ve sayfa başına kaydırma (geri / ileri gezinmede
//      POP yalnız odak: kaydırma konumunu ScrollRestoration geri yükler, sıfırlamak onu bozardı);
//      arama ya da hash değişiminde HİÇBİR şey (okul adı, ilk segment ve gezinme türü AppShell'in
//      KabukBaglami'sından gelir, PageContainer yönlendirici kancası çağırmaz).
import { NavigationType, Outlet, createMemoryRouter, RouterProvider } from 'react-router';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { PageContainer } from '../../src/components/layout/page-container';
import { SayfaSekmeleri } from '../../src/components/ui/sayfa-sekmeleri';
import { KabukBaglami, useKabukBilgisi, type KabukBilgisi } from '../../src/hooks/use-document-title';
import { URUN_ADI } from '../../src/lib/brand';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

// SettingsShell (gerçek kabuk) yetki denetimi için useOrganization'ı okur; yalnız aşağıdaki
// "SettingsShell belge başlığı" bloğu kullanır, PageContainer kendisi üyelik kancası çağırmaz.
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { SettingsShell } from '../../src/features/settings/components/settings-shell';
import { SETTINGS_METIN } from '../../src/features/settings/messages';

const mockedUseOrganization = vi.mocked(useOrganization);

const ONCEKI_BASLIK = 'Önceki başlık';

beforeEach(() => {
  document.title = ONCEKI_BASLIK;
  // jsdom scrollIntoView sağlamaz; sekme şeridi taşma dalında çağırır.
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function kabukDegeri(okulAdi: string | null, ilkSegment = 'children'): KabukBilgisi {
  return { okulAdi, ilkSegment, gezinmeTuru: NavigationType.Push, oncekiIlkSegment: { current: null } };
}

// AppShell'in kabuk bağlamını kurma biçiminin küçük kopyası (gerçek kanca, gerçek yönlendirici).
function KabukKatmani({ okulAdi }: { okulAdi: string | null }) {
  const kabuk = useKabukBilgisi(okulAdi);
  return (
    <KabukBaglami.Provider value={kabuk}>
      <Outlet />
    </KabukBaglami.Provider>
  );
}

function SayfaAidat() {
  return <PageContainer title="Aidatlar">Aidat içeriği</PageContainer>;
}

function SayfaPlanlar() {
  return <PageContainer title="Planlar">Plan içeriği</PageContainer>;
}

function SayfaOgrenci() {
  return (
    <PageContainer title="Öğrenciler">
      <button type="button">Düğme</button>
    </PageContainer>
  );
}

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

describe('PageContainer — genişlik ve yuvalar', () => {
  it('max-w-icerik taşır, max-w-6xl taşımaz', () => {
    const { container } = render(<PageContainer title="Öğrenciler">İçerik</PageContainer>);
    const kok = container.firstElementChild as HTMLElement;
    expect(kok.className).toContain('max-w-icerik');
    expect(kok.className).not.toContain('max-w-6xl');
  });

  it("sekmeler / baglam yuvaları PageHeader'a geçer (1d)", () => {
    const { container } = render(
      <PageContainer
        title="Aidatlar"
        sekmeler={<nav aria-label="Aidat sekmeleri">sekme şeridi</nav>}
        baglam={<span>Merkez Kampüs</span>}
      >
        İçerik
      </PageContainer>,
    );
    const baslikKabi = container.querySelector('[data-print-baslik]') as HTMLElement;
    expect(baslikKabi).not.toBeNull();
    expect(within(baslikKabi).getByRole('navigation', { name: 'Aidat sekmeleri' })).toBeInTheDocument();
    expect(within(baslikKabi).getByText('Merkez Kampüs')).toBeInTheDocument();
    // İki yuva kök div'e öznitelik olarak sızmaz.
    const kok = container.firstElementChild as HTMLElement;
    expect(kok).not.toHaveAttribute('sekmeler');
    expect(kok).not.toHaveAttribute('baglam');
  });

  it('title yoksa PageHeader çizilmez ve sekmeler / baglam yuvaları da çizilmez', () => {
    render(
      <PageContainer sekmeler={<nav aria-label="Aidat sekmeleri">sekme şeridi</nav>} baglam={<span>Merkez Kampüs</span>}>
        Yalnız içerik
      </PageContainer>,
    );
    expect(screen.getByText('Yalnız içerik')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Aidat sekmeleri' })).not.toBeInTheDocument();
    expect(screen.queryByText('Merkez Kampüs')).not.toBeInTheDocument();
  });
});

describe('PageContainer — belge başlığı', () => {
  it('document.title Öğrenciler · Demo Anaokulu · İLK ADIM PORTAL', () => {
    render(
      <KabukBaglami.Provider value={kabukDegeri('Demo Anaokulu')}>
        <PageContainer title="Öğrenciler">İçerik</PageContainer>
      </KabukBaglami.Provider>,
    );
    expect(document.title).toBe(`Öğrenciler · Demo Anaokulu · ${URUN_ADI}`);
  });

  it('okul yokken Yardım Merkezi · İLK ADIM PORTAL', () => {
    render(<PageContainer title="Yardım Merkezi">İçerik</PageContainer>);
    expect(document.title).toBe(`Yardım Merkezi · ${URUN_ADI}`);
  });

  it('okul adı bağlamda null ise başlıkta okul bölümü yoktur', () => {
    render(
      <KabukBaglami.Provider value={kabukDegeri(null)}>
        <PageContainer title="Yardım Merkezi">İçerik</PageContainer>
      </KabukBaglami.Provider>,
    );
    expect(document.title).toBe(`Yardım Merkezi · ${URUN_ADI}`);
  });

  it('sekme bağlamı doluyken Planlar · Aidatlar · Demo Anaokulu · İLK ADIM PORTAL', async () => {
    function SekmeliSayfa() {
      return (
        <PageContainer
          title="Aidatlar"
          sekmeler={
            <SayfaSekmeleri
              ariaLabel="Aidat sekmeleri"
              sekmeler={[
                { id: 'liste', etiket: 'Aidatlar', to: '/fees', end: true },
                { id: 'planlar', etiket: 'Planlar', to: '/fees/plans' },
              ]}
            />
          }
        >
          İçerik
        </PageContainer>
      );
    }
    const router = createMemoryRouter(
      [{ element: <KabukKatmani okulAdi="Demo Anaokulu" />, children: [{ path: '/fees/plans', element: <SekmeliSayfa /> }] }],
      { initialEntries: ['/fees/plans'] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(document.title).toBe(`Planlar · Aidatlar · Demo Anaokulu · ${URUN_ADI}`));
  });

  it("JSX başlıkta belge başlığı belgeBasligi'dır (kişi ya da sınıf adı belge başlığına yazılmaz)", () => {
    render(
      <KabukBaglami.Provider value={kabukDegeri('Demo Anaokulu')}>
        <PageContainer title={<span>Ayşe Yılmaz</span>} belgeBasligi="Öğrenci">
          İçerik
        </PageContainer>
      </KabukBaglami.Provider>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    expect(document.title).toBe(`Öğrenci · Demo Anaokulu · ${URUN_ADI}`);
    expect(document.title).not.toContain('Ayşe');
  });

  it('dize başlıkla birlikte verilen belgeBasligi başlığın önüne geçer', () => {
    render(
      <PageContainer title="Uzun ekran başlığı" belgeBasligi="Kısa">
        İçerik
      </PageContainer>,
    );
    expect(document.title).toBe(`Kısa · ${URUN_ADI}`);
  });

  it('başlıksız kapsayıcı belge başlığını yalnız ürün adına çeker', () => {
    render(<PageContainer>İçerik</PageContainer>);
    expect(document.title).toBe(URUN_ADI);
  });

  it("başlıksız kapsayıcıda belgeBasligi belge başlığını verir (kendi PageHeader'ını çizen kabuklar için)", () => {
    render(
      <KabukBaglami.Provider value={kabukDegeri('Demo Anaokulu')}>
        <PageContainer belgeBasligi="Hesabım">İçerik</PageContainer>
      </KabukBaglami.Provider>,
    );
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(document.title).toBe(`Hesabım · Demo Anaokulu · ${URUN_ADI}`);
  });

  it('unmount sonrası önceki belge başlığı geri gelir', () => {
    const { unmount } = render(<PageContainer title="Yardım Merkezi">İçerik</PageContainer>);
    expect(document.title).toBe(`Yardım Merkezi · ${URUN_ADI}`);
    unmount();
    expect(document.title).toBe(ONCEKI_BASLIK);
  });

  it('tip sözleşmesi: JSX başlıkta belgeBasligi zorunlu, dize başlıkta ve başlıksızda isteğe bağlı', () => {
    // @ts-expect-error JSX başlık belgeBasligi olmadan derlenmez
    const eksik = <PageContainer title={<span>Ad Soyad</span>}>İçerik</PageContainer>;
    const tam = (
      <PageContainer title={<span>Ad Soyad</span>} belgeBasligi="Öğrenci">
        İçerik
      </PageContainer>
    );
    const dize = <PageContainer title="Öğrenciler">İçerik</PageContainer>;
    const basliksiz = <PageContainer>İçerik</PageContainer>;
    expect([eksik, tam, dize, basliksiz]).toHaveLength(4);
  });
});

describe('PageContainer — ilk segment odağı ve kaydırma', () => {
  function yonlendirici(baslangic: string) {
    return createMemoryRouter(
      [
        {
          element: <KabukKatmani okulAdi="Demo Anaokulu" />,
          children: [
            { path: '/fees', element: <SayfaAidat /> },
            { path: '/fees/plans', element: <SayfaPlanlar /> },
            { path: '/children', element: <SayfaOgrenci /> },
          ],
        },
      ],
      { initialEntries: [baslangic] },
    );
  }

  it('ilk segment değişince H1 odak alır; ?sekme= değişince odak değişmez', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = yonlendirici('/fees');
    render(<RouterProvider router={router} />);

    // İlk yükleme odak çalmaz ve kaydırmaz.
    expect(screen.getByRole('heading', { level: 1, name: 'Aidatlar' })).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();

    // Aynı bölüm içinde (ilk segment aynı) gezinme odak çalmaz.
    await act(async () => {
      await router.navigate('/fees/plans');
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Planlar' })).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();

    // İlk segment değişti: H1 odak alır, sayfa başına kaydırılır.
    await act(async () => {
      await router.navigate('/children');
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);

    // Arama değişimi: odak kullanıcının seçtiği düğmede kalır, yeniden kaydırma olmaz.
    const dugme = screen.getByRole('button', { name: 'Düğme' });
    dugme.focus();
    await act(async () => {
      await router.navigate('/children?sekme=x');
    });
    expect(dugme).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);

    // Hash değişimi de aynı: hiçbir şey olmaz.
    await act(async () => {
      await router.navigate('/children?sekme=x#bolum');
    });
    expect(dugme).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('geri gezinmede (POP) H1 odak alır ama sayfa başına kaydırılmaz: konumu ScrollRestoration yönetir', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = yonlendirici('/fees');
    render(<RouterProvider router={router} />);

    // İleri gezinme (PUSH): H1 odak alır ve sayfa başına kaydırılır.
    await act(async () => {
      await router.navigate('/children');
    });
    expect(router.state.historyAction).toBe(NavigationType.Push);
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);

    // Geri (POP): önceki sayfa açılır, H1 odak alır; kaydırma YENİDEN çağrılmaz (kayıtlı konum korunur).
    await act(async () => {
      await router.navigate(-1);
    });
    expect(router.state.location.pathname).toBe('/fees');
    expect(router.state.historyAction).toBe(NavigationType.Pop);
    expect(screen.getByRole('heading', { level: 1, name: 'Aidatlar' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);

    // POP istisnası kalıcı değildir: sonraki ileri gezinme (PUSH) yine sayfa başına kaydırır.
    await act(async () => {
      await router.navigate('/children');
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('replace ile gezinmede (REPLACE) sayfa başına kaydırılır: yalnız POP kaydırmaz', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = yonlendirici('/fees');
    render(<RouterProvider router={router} />);

    await act(async () => {
      await router.navigate('/children', { replace: true });
    });
    expect(router.state.historyAction).toBe(NavigationType.Replace);
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('odak alan H1 tabindex=-1 kazanır (programatik odak, Tab sırasına girmez)', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = yonlendirici('/fees');
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.navigate('/children');
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).toHaveAttribute('tabindex', '-1');
  });

  it("router'sız ve bağlamsız render hata atmaz, odak / kaydırma yapılmaz", () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    expect(() => render(<PageContainer title="Öğrenciler">İçerik</PageContainer>)).not.toThrow();
    expect(screen.getByRole('heading', { level: 1, name: 'Öğrenciler' })).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

// SettingsShell başlıksız PageContainer çizip H1'i kendi PageHeader'ıyla üretir; belge başlığı H1 ile
// AYNI değerden (belgeBasligi) gelmezse tüm Ayarlar sayfaları yalnız ürün adını yazardı.
describe('PageContainer — SettingsShell belge başlığı', () => {
  function ayarlarYonlendirici(baslangic: string) {
    return createMemoryRouter(
      [
        {
          element: <KabukKatmani okulAdi="Demo Anaokulu" />,
          children: [
            {
              path: '/settings',
              element: (
                <SettingsShell>
                  <p>Merkez içerik</p>
                </SettingsShell>
              ),
            },
            {
              path: '/settings/hesabim',
              element: (
                <SettingsShell>
                  <p>Hesap içeriği</p>
                </SettingsShell>
              ),
            },
          ],
        },
      ],
      { initialEntries: [baslangic] },
    );
  }

  function sahipOlarakGirisYapilmis() {
    const uyelik: Membership = {
      organizationId: 'org-1',
      role: 'owner',
      organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
    };
    const deger: OrganizationContextValue = {
      status: 'ready',
      memberships: [uyelik],
      organization: uyelik,
      setActiveOrganization: vi.fn(),
      refetch: vi.fn(),
    };
    mockedUseOrganization.mockReturnValue(deger);
  }

  it('grup sayfasında document.title H1 ile aynı değeri taşır: Hesabım · Demo Anaokulu · İLK ADIM PORTAL', async () => {
    sahipOlarakGirisYapilmis();
    render(<RouterProvider router={ayarlarYonlendirici('/settings/hesabim')} />);

    const ad = SETTINGS_METIN.gruplar.hesabim.ad;
    expect(await screen.findByRole('heading', { level: 1, name: ad })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${ad} · Demo Anaokulu · ${URUN_ADI}`));
  });

  it('ayarlar merkezinde document.title Ayarlar · Demo Anaokulu · İLK ADIM PORTAL', async () => {
    sahipOlarakGirisYapilmis();
    render(<RouterProvider router={ayarlarYonlendirici('/settings')} />);

    expect(await screen.findByRole('heading', { level: 1, name: SETTINGS_METIN.baslik })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${SETTINGS_METIN.baslik} · Demo Anaokulu · ${URUN_ADI}`));
  });
});
