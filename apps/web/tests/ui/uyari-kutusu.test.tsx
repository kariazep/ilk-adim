import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UyariKutusu } from '../../src/components/ui/uyari-kutusu';

describe('UyariKutusu', () => {
  it('başlık ve içeriği gösterir', () => {
    render(<UyariKutusu tone="warning" baslik="Dikkat">Aşı kartı eksik.</UyariKutusu>);
    expect(screen.getByText('Dikkat')).toBeInTheDocument();
    expect(screen.getByText('Aşı kartı eksik.')).toBeInTheDocument();
  });

  it('danger tone için role="alert" taşır', () => {
    render(<UyariKutusu tone="danger">Belge süresi doldu.</UyariKutusu>);
    expect(screen.getByRole('alert')).toHaveTextContent('Belge süresi doldu.');
  });

  it('info tone için role="alert" TAŞIMAZ (durum bildirimi, alarm değil)', () => {
    render(<UyariKutusu tone="info">Bilgilendirme.</UyariKutusu>);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('tone kutu sınıfını değiştirir', () => {
    const { container } = render(<UyariKutusu tone="success">Tamam.</UyariKutusu>);
    expect(container.firstElementChild?.className).toContain('bg-semantic-success-bg');
  });
});
