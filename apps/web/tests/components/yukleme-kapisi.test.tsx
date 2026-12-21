// apps/web/tests/components/yukleme-kapisi.test.tsx — G113 dalga 1 · T9.
// Yükleme kapısı: kök rotadaki sağlayıcı TEK bir tam sayfa kaplama çizer; bekleyen kapılar ve tembel
// parça fallback'leri sayaç tüketicisidir ve kendileri iskelet DÖNDÜRMEZ. Böylece soğuk açılışta
// kapı zincirinin her halkası için ayrı bir tam sayfa iskelet DOM'a eklenmez.
// Ayrıca içerik düzeyi iskelet (IcerikIskeleti) sözleşmesi: kabuk görünür kalırken yalnız içerik alanı.
import { Suspense, lazy, useSyncExternalStore, type ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { useSession } from '../../src/hooks/use-session';
import { RequireAuth, FullPageLoading } from '../../src/routes/guards';
import { ROTA_METIN } from '../../src/routes/route-messages';
import {
  YuklemeKapisiProvider,
  useKapiYukleniyor,
  KapiYukleniyorTetik,
} from '../../src/components/layout/yukleme-kapisi';
import { IcerikIskeleti } from '../../src/components/layout/icerik-iskeleti';

const mockedSession = vi.mocked(useSession);

beforeEach(() => {
  vi.clearAllMocks();
});

function Tuketici({ aktif }: { aktif: boolean }) {
  useKapiYukleniyor(aktif);
  return <p>tüketici</p>;
}

function sarmali(ui: ReactNode) {
  return <YuklemeKapisiProvider kaplama={<FullPageLoading />}>{ui}</YuklemeKapisiProvider>;
}

const kaplamalar = () => screen.queryAllByTestId('yukleme-kaplamasi');
const durumlar = () => screen.queryAllByRole('status', { name: ROTA_METIN.yukleniyor });

describe('YuklemeKapisiProvider — sayaç ve tek kaplama', () => {
  it('sayaç 0 iken kaplama yok', () => {
    render(sarmali(<Tuketici aktif={false} />));
    expect(kaplamalar()).toHaveLength(0);
    expect(durumlar()).toHaveLength(0);
    expect(screen.getByText('tüketici')).toBeInTheDocument();
  });

  it('iki tüketici aktifken TEK kaplama', () => {
    render(
      sarmali(
        <>
          <Tuketici aktif />
          <Tuketici aktif />
        </>,
      ),
    );
    expect(screen.getAllByTestId('yukleme-kaplamasi')).toHaveLength(1);
    expect(screen.getAllByRole('status', { name: ROTA_METIN.yukleniyor })).toHaveLength(1);
  });

  it('ikisi de bitince kaplama kalkar', () => {
    const { rerender } = render(
      sarmali(
        <>
          <Tuketici aktif />
          <Tuketici aktif />
        </>,
      ),
    );
    expect(kaplamalar()).toHaveLength(1);
    rerender(
      sarmali(
        <>
          <Tuketici aktif={false} />
          <Tuketici aktif={false} />
        </>,
      ),
    );
    expect(kaplamalar()).toHaveLength(0);
    expect(durumlar()).toHaveLength(0);
  });

  it('biri bitince AYNI DOM düğümü kalır (yeniden mount yok)', () => {
    const { rerender } = render(
      sarmali(
        <>
          <Tuketici aktif />
          <Tuketici aktif />
        </>,
      ),
    );
    const ilk = screen.getByTestId('yukleme-kaplamasi');
    rerender(
      sarmali(
        <>
          <Tuketici aktif />
          <Tuketici aktif={false} />
        </>,
      ),
    );
    expect(screen.getByTestId('yukleme-kaplamasi')).toBe(ilk);
    expect(ilk.isConnected).toBe(true);
  });

  it('bir tüketici kalkıp yerine başkası geldiği an kaplama kesintisiz kalır (kapı zincirinde halka değişimi)', () => {
    const { rerender } = render(sarmali(<Tuketici key="a" aktif />));
    const ilk = screen.getByTestId('yukleme-kaplamasi');
    rerender(sarmali(<Tuketici key="b" aktif />));
    expect(screen.getByTestId('yukleme-kaplamasi')).toBe(ilk);
  });

  it('kaplama prop olarak gelen düğümü çizer ve tüm ekranı kaplar (fixed inset-0)', () => {
    render(sarmali(<Tuketici aktif />));
    const kaplama = screen.getByTestId('yukleme-kaplamasi');
    expect(kaplama.className).toContain('fixed');
    expect(kaplama.className).toContain('inset-0');
    expect(within(kaplama).getByRole('status', { name: ROTA_METIN.yukleniyor })).toBeInTheDocument();
  });

  it('sağlayıcı yokken useKapiYukleniyor sessizce etkisizdir (hata atmaz, kaplama çizilmez)', () => {
    render(<Tuketici aktif />);
    expect(screen.getByText('tüketici')).toBeInTheDocument();
    expect(kaplamalar()).toHaveLength(0);
  });
});

describe('kapılar — bekleyen kapı iskelet döndürmez', () => {
  function kapiAgaci() {
    return createMemoryRouter(
      [{ element: <RequireAuth />, children: [{ path: '/korunan', element: <p>korunan içerik</p> }] }],
      { initialEntries: ['/korunan'] },
    );
  }

  it('kapı pending iken null döner (sağlayıcı kaplamayı çizer)', () => {
    mockedSession.mockReturnValue({ status: 'loading', session: null } satisfies SessionContextValue);

    // Sağlayıcısız: kapı hiçbir şey çizmez.
    const sagliksiz = render(<RouterProvider router={kapiAgaci()} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
    sagliksiz.unmount();

    // Sağlayıcıyla: TEK kaplama.
    render(sarmali(<RouterProvider router={kapiAgaci()} />));
    expect(screen.getAllByTestId('yukleme-kaplamasi')).toHaveLength(1);
    expect(screen.getAllByRole('status', { name: ROTA_METIN.yukleniyor })).toHaveLength(1);
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
  });

  it('kapı çözülünce kaplama kalkar ve içerik görünür', async () => {
    // Y7-7 (G1) — kapı artık konum okumaz (yönlendirme yazmaz), bu yüzden gezinme onu yeniden çizdirmez.
    // Sahte oturum kancası küçük bir dış depoya abone olur: durum değişince kapı gerçek kancadaki gibi
    // yeniden çizilir.
    let durum: SessionContextValue = { status: 'loading', session: null };
    const dinleyiciler = new Set<() => void>();
    mockedSession.mockImplementation(() =>
      useSyncExternalStore(
        (dinle) => {
          dinleyiciler.add(dinle);
          return () => dinleyiciler.delete(dinle);
        },
        () => durum,
      ),
    );
    const router = kapiAgaci();
    render(sarmali(<RouterProvider router={router} />));
    expect(kaplamalar()).toHaveLength(1);

    act(() => {
      durum = { status: 'authenticated', session: { user: { id: 'u1' } } as SessionContextValue['session'] };
      dinleyiciler.forEach((dinle) => dinle());
    });
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
    expect(kaplamalar()).toHaveLength(0);
  });
});

describe("KapiYukleniyorTetik — Suspense fallback'i", () => {
  it("KapiYukleniyorTetik Suspense fallback'inde kaplamayı açar, içerik gelince kapanır", async () => {
    let coz!: () => void;
    const bekle = new Promise<void>((cozucu) => {
      coz = cozucu;
    });
    const Tembel = lazy(() => bekle.then(() => ({ default: () => <p>içerik geldi</p> })));

    render(
      sarmali(
        <Suspense fallback={<KapiYukleniyorTetik />}>
          <Tembel />
        </Suspense>,
      ),
    );

    expect(screen.getAllByTestId('yukleme-kaplamasi')).toHaveLength(1);
    expect(screen.queryByText('içerik geldi')).not.toBeInTheDocument();

    await act(async () => {
      coz();
      await bekle;
    });

    expect(await screen.findByText('içerik geldi')).toBeInTheDocument();
    await waitFor(() => expect(kaplamalar()).toHaveLength(0));
  });
});

describe('IcerikIskeleti — içerik düzeyi iskelet', () => {
  it('IcerikIskeleti kökü role=status + aria-busy=true + sr-only ROTA_METIN.yukleniyor, min-h-dvh taşımaz', () => {
    const { container } = render(<IcerikIskeleti />);
    const kok = screen.getByRole('status');
    expect(kok).toHaveAttribute('aria-busy', 'true');
    const gizliMetin = within(kok).getByText(ROTA_METIN.yukleniyor);
    expect(gizliMetin.className).toContain('sr-only');
    // Tam sayfa iskeletin tersine kabuk görünür kalır: yükseklik zorlaması yok.
    expect(kok.className).not.toContain('min-h-dvh');
    expect(container.querySelector('.min-h-dvh')).toBeNull();
  });

  it('IcerikIskeleti içerik genişliğini kendi taşır (PageContainer ile aynı sınır) ve başlık + iki satır iskelet çizer', () => {
    render(<IcerikIskeleti />);
    const kok = screen.getByRole('status');
    expect(kok.className).toContain('max-w-icerik');
    // Skeleton bileşeni aria-hidden işaretlidir: başlık ve iki satır = üç iskelet öğesi.
    expect(kok.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
  });
});
