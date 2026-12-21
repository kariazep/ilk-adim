import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IlerlemeCubugu } from '../../src/components/ui/ilerleme-cubugu';

describe('IlerlemeCubugu', () => {
  it('progressbar rolü ve aria değerlerini taşır', () => {
    render(<IlerlemeCubugu deger={42} etiket="Evrak uyumu" />);
    const cubuk = screen.getByRole('progressbar', { name: 'Evrak uyumu' });
    expect(cubuk).toHaveAttribute('aria-valuenow', '42');
    expect(cubuk).toHaveAttribute('aria-valuemin', '0');
    expect(cubuk).toHaveAttribute('aria-valuemax', '100');
  });

  it('enBuyuk verildiğinde aria-valuemax onu yansıtır', () => {
    render(<IlerlemeCubugu deger={3} enBuyuk={9} etiket="Belgeler" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '9');
  });

  it('sınır dışı değerleri kırpar', () => {
    render(<IlerlemeCubugu deger={-5} etiket="Alt sınır" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('tone dolgu sınıfını değiştirir', () => {
    const { container } = render(<IlerlemeCubugu deger={50} tone="danger" etiket="Gecikme" />);
    const dolgu = container.querySelector('[data-testid="ilerleme-dolgu"]');
    expect(dolgu?.className).toContain('bg-semantic-danger');
  });
});
