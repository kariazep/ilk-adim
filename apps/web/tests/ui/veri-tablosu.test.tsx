// apps/web/tests/ui/veri-tablosu.test.tsx — G93-C Görev A2. Kanca mock'suz:
// jsdom'da `window.matchMedia` yok → useKartGorunumu daima false → TABLO
// render edilir. Kart-modu testleri ayrı dosyada (veri-tablosu-kart.test.tsx,
// kanca vi.mock ile true).
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { VeriTablosu, VeriKarti, TABLO_BASLIK_HUCRESI, TABLO_HUCRE } from '../../src/components/ui/veri-tablosu';

describe('VeriTablosu — tablo modu (matchMedia yok)', () => {
  it('tablo render eder, liste render ETMEZ; her başlık scope=col + TABLO_BASLIK_HUCRESI taşır', () => {
    render(
      <VeriTablosu kolonlar={['Ad', 'Durum']} etiket="Kayıtlar" kartlar={null}>
        <tr>
          <td>Zeynep</td>
          <td>Aktif</td>
        </tr>
      </VeriTablosu>,
    );

    expect(screen.getByRole('table', { name: 'Kayıtlar' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();

    const basliklar = screen.getAllByRole('columnheader');
    expect(basliklar).toHaveLength(2);
    basliklar.forEach((th) => {
      expect(th).toHaveAttribute('scope', 'col');
      expect(th).toHaveClass(...TABLO_BASLIK_HUCRESI.split(' '));
    });
  });

  it('nesne kolon: hizala="sag" text-right taşır, ariaSort th\'ye geçer', () => {
    render(
      <VeriTablosu
        kolonlar={[
          'Ad',
          { anahtar: 'tutar', icerik: 'Tutar', hizala: 'sag' },
          { anahtar: 'donem', icerik: 'Dönem', ariaSort: 'ascending' },
        ]}
        etiket="Planlar"
        kartlar={null}
      >
        <tr>
          <td>Tam Gün</td>
          <td>5000</td>
          <td>Aylık</td>
        </tr>
      </VeriTablosu>,
    );

    const basliklar = screen.getAllByRole('columnheader');
    expect(basliklar[1]).toHaveClass('text-right');
    expect(basliklar[1]).not.toHaveAttribute('aria-sort');
    expect(basliklar[2]).toHaveAttribute('aria-sort', 'ascending');
  });

  it('className table elemanına eklenir; data-testid Card\'a geçer', () => {
    const { container } = render(
      <VeriTablosu kolonlar={['Ad']} etiket="Kayıtlar" kartlar={null} className="min-w-3xl" data-testid="ornek-tablo">
        <tr>
          <td>Zeynep</td>
        </tr>
      </VeriTablosu>,
    );

    expect(screen.getByRole('table')).toHaveClass('min-w-3xl');
    const kart = container.querySelector('[data-testid="ornek-tablo"]');
    expect(kart).not.toBeNull();
    expect(within(kart as HTMLElement).getByRole('table')).toBeInTheDocument();
  });

  // G113 T4 — hücre yüksekliği --spacing-satir token'ından gelir (44 px, görünüm aynı);
  // jsdom stil ölçmez: sınıf dizesi token bazında (tam sınıf) denetlenir.
  it('TABLO_HUCRE ve TABLO_BASLIK_HUCRESI h-satir içerir, h-11 içermez', () => {
    for (const hucre of [TABLO_BASLIK_HUCRESI, TABLO_HUCRE]) {
      const siniflar = hucre.split(' ');
      expect(siniflar).toContain('h-satir');
      expect(siniflar).not.toContain('h-11');
    }
  });
});

describe('VeriKarti — dize baslik ile tablo bağlamında bile bağımsız render edilebilir', () => {
  it('role=listitem, aria-label baslik metninden otomatik türer', () => {
    render(<VeriKarti baslik="Zeynep Aydın" alanlar={[{ etiket: 'Sınıf', deger: 'Kelebekler' }]} />);
    expect(screen.getByRole('listitem', { name: 'Zeynep Aydın' })).toBeInTheDocument();
    expect(screen.getByText('Sınıf')).toBeInTheDocument();
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
  });
});
