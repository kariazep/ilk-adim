// apps/web/tests/ui/veri-tablosu-kart.test.tsx — G93-C Görev A2. Kanca
// vi.mock ile true'ya sabitlenir (dar ekran) → VeriTablosu YALNIZ kart
// listesini render eder, tablo DOM'a hiç girmez.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';

vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

import { VeriTablosu, VeriKarti } from '../../src/components/ui/veri-tablosu';

describe('VeriTablosu — kart modu (useKartGorunumu true)', () => {
  it('liste render eder, tablo render ETMEZ; etiket aria-label olarak geçer', () => {
    render(
      <VeriTablosu
        kolonlar={['Ad', 'Durum']}
        etiket="Kayıtlar"
        kartlar={
          <>
            <VeriKarti baslik="Zeynep Aydın" alanlar={[{ etiket: 'Durum', deger: 'Aktif' }]} />
            <VeriKarti baslik="Elif Kaya" alanlar={[{ etiket: 'Durum', deger: 'Pasif' }]} />
          </>
        }
      >
        <tr>
          <td>Zeynep</td>
        </tr>
      </VeriTablosu>,
    );

    expect(screen.queryByRole('table')).toBeNull();
    const liste = screen.getByRole('list', { name: 'Kayıtlar' });
    expect(within(liste).getAllByRole('listitem')).toHaveLength(2);
  });

  it('data-testid role=list div\'ine geçer', () => {
    const { container } = render(
      <VeriTablosu kolonlar={['Ad']} etiket="Kayıtlar" kartlar={<VeriKarti baslik="Zeynep" />} data-testid="ornek-liste">
        <tr>
          <td>Zeynep</td>
        </tr>
      </VeriTablosu>,
    );
    const liste = container.querySelector('[data-testid="ornek-liste"]');
    expect(liste).not.toBeNull();
    expect(liste).toHaveAttribute('role', 'list');
  });
});

describe('VeriKarti — kart modunda ReactNode baslik + ariaLabel', () => {
  it('baslik ReactNode ise ariaLabel ZORUNLU şekilde kullanılır; rozet/islemler render edilir', () => {
    render(
      <VeriKarti
        baslik={<span>Zeynep Aydın</span>}
        ariaLabel="Zeynep Aydın"
        rozet={<span>Aktif</span>}
        alanlar={[{ etiket: 'Sınıf', deger: 'Kelebekler' }]}
        islemler={<button type="button">Düzenle</button>}
      />,
    );
    expect(screen.getByRole('listitem', { name: 'Zeynep Aydın' })).toBeInTheDocument();
    expect(screen.getByText('Aktif')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Düzenle' })).toBeInTheDocument();
  });

  it('alanlar verilmezse dl render EDİLMEZ', () => {
    const { container } = render(<VeriKarti baslik="Zeynep Aydın" />);
    expect(container.querySelector('dl')).toBeNull();
  });
});
