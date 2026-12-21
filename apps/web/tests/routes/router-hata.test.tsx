// apps/web/tests/routes/router-hata.test.tsx — G113 dalga 1 · T9.
// Tembel parça yüklemesi (lib/tembel-yukle.ts) ve kök hata ekranı (routes/kok-hata.tsx).
// Sözleşme: parça yüklenemezse ilk hatada sayfa bir kez yenilenir (sessionStorage bayrağı), bayrak
// varken hata fırlatılır ve kök hata ekranı yakalar; sessionStorage erişilemezse yenileme YAPILMAZ.
// `window.location.reload` jsdom'da yeniden tanımlanamadığından yenileme işlevi ikinci parametreyle
// sahte verilir (üretimde varsayılan `window.location.reload`).
import { Suspense, type ComponentType } from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, Outlet } from 'react-router';
import { tembelLazy } from '../../src/lib/tembel-yukle';
import { KokHataEkrani } from '../../src/routes/kok-hata';
import { ROTA_METIN } from '../../src/routes/route-messages';

const BAYRAK = 'anaokulu.tembel-yenileme';

function Sayfa() {
  return <p>yüklenen sayfa</p>;
}

// Kök rota: gerçek ağaçtaki yerleşimin küçük kopyası (kök öğe + kök hata ekranı + tembel çocuk).
function kokAgaci(Tembel: ComponentType) {
  const router = createMemoryRouter(
    [
      {
        element: <Outlet />,
        errorElement: <KokHataEkrani />,
        children: [
          {
            index: true,
            element: (
              <Suspense fallback={<p>parça bekleniyor</p>}>
                <Tembel />
              </Suspense>
            ),
          },
        ],
      },
    ],
    { initialEntries: ['/'] },
  );
  return render(<RouterProvider router={router} />);
}

beforeEach(() => {
  sessionStorage.clear();
  // Hata sınırına düşen hata React ve yönlendirici tarafından konsola yazılır; test çıktısını kirletmesin.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('tembelLazy — parça yüklenemediğinde tek yenileme', () => {
  it('ilk import() hatası → sessionStorage bayrağı + location.reload çağrısı (mock)', async () => {
    const yenile = vi.fn();
    const Bozuk = tembelLazy(() => Promise.reject<{ default: typeof Sayfa }>(new Error('parça')), yenile);

    kokAgaci(Bozuk);

    await waitFor(() => expect(yenile).toHaveBeenCalledTimes(1));
    expect(sessionStorage.getItem(BAYRAK)).not.toBeNull();
    // Yenileme sürerken kök hata ekranı AÇILMAZ; parça beklenirken fallback kalır.
    expect(screen.queryByTestId('kok-hata')).not.toBeInTheDocument();
    expect(screen.getByText('parça bekleniyor')).toBeInTheDocument();
  });

  it('bayrak varken hata → KokHataEkrani (data-testid=kok-hata, Yeniden yükle düğmesi, Sayfa yüklenemedi)', async () => {
    sessionStorage.setItem(BAYRAK, '1');
    const yenile = vi.fn();
    const Bozuk = tembelLazy(() => Promise.reject<{ default: typeof Sayfa }>(new Error('parça')), yenile);

    kokAgaci(Bozuk);

    expect(await screen.findByTestId('kok-hata')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: ROTA_METIN.kokHata.baslik })).toBeInTheDocument();
    expect(screen.getByText(ROTA_METIN.kokHata.aciklama)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ROTA_METIN.kokHata.yenidenYukle })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: ROTA_METIN.kokHata.anaSayfa })).toHaveAttribute('href', '/');
    // İkinci hatada yenileme YAPILMAZ; bayrak silinir (kullanıcı sonradan yenilerse bir hak daha doğar).
    expect(yenile).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(BAYRAK)).toBeNull();
  });

  it('sessionStorage yazılamazsa yenileme yapılmaz, hata kök ekrana düşer', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('kota doldu');
    });
    const yenile = vi.fn();
    const Bozuk = tembelLazy(() => Promise.reject<{ default: typeof Sayfa }>(new Error('parça')), yenile);

    kokAgaci(Bozuk);

    expect(await screen.findByTestId('kok-hata')).toBeInTheDocument();
    expect(yenile).not.toHaveBeenCalled();
  });

  it('sessionStorage okunamazsa yenileme yapılmaz, hata kök ekrana düşer', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim engellendi');
    });
    const yenile = vi.fn();
    const Bozuk = tembelLazy(() => Promise.reject<{ default: typeof Sayfa }>(new Error('parça')), yenile);

    kokAgaci(Bozuk);

    expect(await screen.findByTestId('kok-hata')).toBeInTheDocument();
    expect(yenile).not.toHaveBeenCalled();
  });

  it('başarılı yüklemede bayrağa dokunulmaz (silinseydi başka parçanın başarısı sonsuz yenileme döngüsü açardı)', async () => {
    sessionStorage.setItem(BAYRAK, '1');
    const yenile = vi.fn();
    const Saglam = tembelLazy(() => Promise.resolve({ default: Sayfa }), yenile);

    kokAgaci(Saglam);

    expect(await screen.findByText('yüklenen sayfa')).toBeInTheDocument();
    expect(sessionStorage.getItem(BAYRAK)).toBe('1');
    expect(yenile).not.toHaveBeenCalled();
    expect(screen.queryByTestId('kok-hata')).not.toBeInTheDocument();
  });
});
