import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import ShowcasePage, { SECTION_TITLES } from '../../src/routes/dev/showcase';

// G28 Adım 3 Kalem 5 — REVİZYON (tarihsel teşhis): eskiden burada ELLE
// kopyalanmış 11 başlıklık bir `BOLUM_BASLIKLARI` dizisi vardı; bu dizi
// yazıldığından beri showcase.tsx'teki gerçek `SECTIONS` dizisi 17 bölüme
// büyümüştü (bu düzeltmenin eklediği 18. bölüm, `duzen`, HARİÇ) ama
// `BOLUM_BASLIKLARI` hiç güncellenmemişti — test "listedekilerin hepsi var
// mı" baktığından (fazlalık bölümleri KAPSAMADIĞINDAN) sessizce bayatladı.
// Artık `SECTION_TITLES` (showcase.tsx'in kendi export'u, SECTIONS'tan
// türetilir) TEK KAYNAK; test sayısı da diziden gelir (bugün 18) — yeni
// bölüm eklenince bu dosyada HİÇBİR ŞEY değişmesi gerekmez.
describe('/dev/showcase', () => {
  it(`sayfa başlığını ve ${SECTION_TITLES.length} bölüm başlığının tümünü gösterir`, () => {
    const router = createMemoryRouter(
      [{ path: '/dev/showcase', element: <ShowcasePage /> }],
      { initialEntries: ['/dev/showcase'] },
    );

    render(<RouterProvider router={router} />);

    expect(
      screen.getByRole('heading', { name: 'Tasarım Sistemi Showcase' }),
    ).toBeInTheDocument();
    for (const baslik of SECTION_TITLES) {
      expect(screen.getByRole('heading', { name: baslik })).toBeInTheDocument();
    }
  });
});
