// apps/web/tests/routes/not-found.test.tsx
// Final düzeltme turu (Aşama 12 dal-geneli inceleme F7) — minimal createMemoryRouter kalıbı: NotFoundPage kendi kabuğunu
// taşır (AppShell YOK, useSession/useOrganization YOK), bu yüzden
// ekstra bir layout sarmalayıcı ya da QueryClientProvider GEREKMEZ. Tek
// duman testi: gerçek bir `<h1>` (ekran-okuyucu landmark) + Türkçe metin +
// "Genel Durum’a dön" linkinin "/"e gittiği kanıtlanır.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ROTA_METIN } from '../../src/routes/route-messages';
import NotFoundPage from '../../src/routes/not-found';

function renderPage(initialPath = '/bilinmeyen-rota') {
  const router = createMemoryRouter([{ path: '*', element: <NotFoundPage /> }], {
    initialEntries: [initialPath],
  });
  return { ...render(<RouterProvider router={router} />), router };
}

describe('NotFoundPage', () => {
  it('gerçek bir h1 (Sayfa bulunamadı) + açıklama + "Genel Durum’a dön" linki render eder', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: ROTA_METIN.bulunamadi.baslik })).toBeInTheDocument();
    expect(screen.getByText(ROTA_METIN.bulunamadi.aciklama)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: ROTA_METIN.bulunamadi.paneleDon })).toHaveAttribute('href', '/');
  });
});
