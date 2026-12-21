// apps/web/tests/ui/acilir-satir.test.tsx
// components/ui/acilir-satir.tsx birim testleri (G96 Koşu D1, plan §6 D1.7).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AcilirSatir } from '../../src/components/ui/acilir-satir';

describe('AcilirSatir', () => {
  it('kapalıyken içerik görünmez (hidden)', () => {
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik={false} onAcikDegisti={vi.fn()}>
        <p>Adım içeriği</p>
      </AcilirSatir>,
    );

    expect(screen.getByText('Adım içeriği')).not.toBeVisible();
  });

  it('açıkken içerik görünür', () => {
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik onAcikDegisti={vi.fn()}>
        <p>Adım içeriği</p>
      </AcilirSatir>,
    );

    expect(screen.getByText('Adım içeriği')).toBeVisible();
  });

  it('kapalıyken tıklama onAcikDegisti(true) çağırır', async () => {
    const onAcikDegisti = vi.fn();
    const user = userEvent.setup();
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik={false} onAcikDegisti={onAcikDegisti}>
        <p>İçerik</p>
      </AcilirSatir>,
    );

    await user.click(screen.getByRole('button', { name: 'Dekont yükleme' }));

    expect(onAcikDegisti).toHaveBeenCalledWith(true);
  });

  it('açıkken tıklama onAcikDegisti(false) çağırır', async () => {
    const onAcikDegisti = vi.fn();
    const user = userEvent.setup();
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik onAcikDegisti={onAcikDegisti}>
        <p>İçerik</p>
      </AcilirSatir>,
    );

    await user.click(screen.getByRole('button', { name: 'Dekont yükleme' }));

    expect(onAcikDegisti).toHaveBeenCalledWith(false);
  });

  it('aria-expanded ve aria-controls doğru bağlanır', () => {
    render(
      <AcilirSatir id="konu-9" baslik="Yoklama" acik onAcikDegisti={vi.fn()}>
        <p>İçerik</p>
      </AcilirSatir>,
    );

    const dugme = screen.getByRole('button', { name: 'Yoklama' });
    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(dugme).toHaveAttribute('aria-controls', 'konu-9-icerik');
  });

  it('varsayılan başlık seviyesi h4', () => {
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik={false} onAcikDegisti={vi.fn()}>
        <p>İçerik</p>
      </AcilirSatir>,
    );

    expect(screen.getByRole('heading', { level: 4, name: 'Dekont yükleme' })).toBeInTheDocument();
  });

  it("baslikSeviyesi='h3' verilirse başlık h3 olur", () => {
    render(
      <AcilirSatir id="konu-1" baslik="Dekont yükleme" acik={false} onAcikDegisti={vi.fn()} baslikSeviyesi="h3">
        <p>İçerik</p>
      </AcilirSatir>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Dekont yükleme' })).toBeInTheDocument();
  });
});
