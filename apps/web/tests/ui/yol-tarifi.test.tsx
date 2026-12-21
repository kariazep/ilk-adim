// apps/web/tests/ui/yol-tarifi.test.tsx
// components/ui/yol-tarifi.tsx birim testleri (G96 Koşu D1, plan §6 D1.7).
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { YolTarifi } from '../../src/components/ui/yol-tarifi';

describe('YolTarifi', () => {
  it('adımları SIRAYLA, kök liste rolünde çizer', () => {
    render(<YolTarifi adimlar={['Birinci adım', 'İkinci adım', 'Üçüncü adım']} />);

    const liste = screen.getByRole('list');
    const oglar = within(liste).getAllByRole('listitem');
    expect(oglar).toHaveLength(3);
    expect(oglar[0]).toHaveTextContent('Birinci adım');
    expect(oglar[1]).toHaveTextContent('İkinci adım');
    expect(oglar[2]).toHaveTextContent('Üçüncü adım');
  });

  it('varis verilmezse yalnız adım sayısı kadar <li> vardır (varış öğesi çizilmez)', () => {
    render(<YolTarifi adimlar={['Tek adım']} />);

    const liste = screen.getByRole('list');
    expect(within(liste).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText('Varış')).not.toBeInTheDocument();
  });

  it('varis verilirse son <li> varış yuvasını taşır (adım sayısı + 1)', () => {
    render(
      <YolTarifi
        adimlar={['Birinci adım', 'İkinci adım']}
        varis={<button type="button">Öğrenciler ekranını aç</button>}
        varisEtiketi="Varış"
      />,
    );

    const liste = screen.getByRole('list');
    const oglar = within(liste).getAllByRole('listitem');
    expect(oglar).toHaveLength(3);
    expect(screen.getByText('Varış')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Öğrenciler ekranını aç' })).toBeInTheDocument();
  });

  it('adımlar boş ve varış yoksa hiçbir şey çizilmez (container boş)', () => {
    const { container } = render(<YolTarifi adimlar={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('adımlar boş ama varış verilmişse yalnız varış öğesi çizilir', () => {
    render(<YolTarifi adimlar={[]} varis={<span>Bitiş</span>} />);

    const liste = screen.getByRole('list');
    expect(within(liste).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Bitiş')).toBeInTheDocument();
  });
});
