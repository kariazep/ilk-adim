// apps/web/tests/features/reports/rapor-cikti.test.tsx — Y4-5b P2 (F4, F8).
// RaporCikti: "Metni kopyala" panoya düz metni yazar ve iletiyi gösterir;
// "Yazdır / PDF" window.print'i çağırır ve yazdırma alanı YALNIZ o an DOM'dadır
// (print-alanlari bekçisiyle aynı ölçüm: alan window.print sahtesinin İÇİNDEN sorulur).
// Çıktıda fotoğraf yoktur.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '../../../src/components/ui/toast';
import { RaporCikti } from '../../../src/features/reports/components/rapor-cikti';
import { raporDuzMetni, type RaporMetniArgs } from '../../../src/features/reports/rapor-metni';
import { REPORTS_METIN } from '../../../src/features/reports/messages';

const C = REPORTS_METIN.gorutuleme.cikti;
const A = REPORTS_METIN.alanlar;

const ARGS: RaporMetniArgs = {
  cocukAdi: 'Zeynep Aydın',
  sinif: 'Kelebekler',
  tarih: '14.07.2026',
  rapor: {
    mood: 'happy',
    meals: { breakfast: 'all', lunch: 'some' },
    napStart: '13:00',
    napEnd: '15:00',
    activities: 'Blok oyunu',
    teacherNote: 'Harika bir gündü',
  },
};

function renderCikti() {
  return render(
    <>
      <Toaster />
      <RaporCikti okulAdi="Yıldız Anaokulu" {...ARGS} />
    </>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RaporCikti', () => {
  it('ilk çizimde yazdırma alanı DOM\'da yok; iki düğme görünür', () => {
    renderCikti();
    expect(document.querySelector('[data-print-area]')).toBeNull();
    expect(screen.getByRole('button', { name: C.yazdirButon })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: C.kopyalaButon })).toBeInTheDocument();
  });

  it('"Metni kopyala" panoya düz metni yazar ve iletiyi gösterir', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderCikti();

    await user.click(screen.getByRole('button', { name: C.kopyalaButon }));

    expect(writeText).toHaveBeenCalledWith(raporDuzMetni(ARGS));
    expect(await screen.findByText(C.kopyalandi)).toBeInTheDocument();
  });

  it('"Yazdır / PDF" window.print\'i çağırır; alan yalnız o an DOM\'da, antet ve alanlar içinde, fotoğraf yok', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Yıldız Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(C.belgeAdi)).toBeInTheDocument();
      expect(alan.getByText('Zeynep Aydın')).toBeInTheDocument();
      expect(alan.getByText('Kelebekler')).toBeInTheDocument();
      expect(alan.getByText(A.ruhHaliSecenekleri.happy)).toBeInTheDocument();
      expect(alan.getByText(A.ogunler.seviyeler.all)).toBeInTheDocument();
      expect(alan.getByText('13:00 - 15:00')).toBeInTheDocument();
      expect(alan.getByText('Blok oyunu')).toBeInTheDocument();
      expect(alan.getByText('Harika bir gündü')).toBeInTheDocument();
      expect(alan.queryByText(A.fotograflar)).toBeNull();
      // Antet logosu dışında görsel yok (logo SVG'dir, <img> değil).
      expect((area as HTMLElement).querySelectorAll('img')).toHaveLength(0);
    });
    const user = userEvent.setup();
    renderCikti();

    await user.click(screen.getByRole('button', { name: C.yazdirButon }));

    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-print-area]')).toBeNull();
    });
  });

  it('başka bir window.print çağrısında (tıklama yok) alan DOM\'a girmez', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderCikti();
    window.print();
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});
