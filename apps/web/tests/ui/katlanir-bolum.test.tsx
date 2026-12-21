// apps/web/tests/ui/katlanir-bolum.test.tsx — G55 Dalga 3 (spec §5.4)
// KatlanirBolum ui bileşeni: kapalı/açık başlangıç, tıklama, aria-controls,
// başlık seviyesi, özet, kabuk sözleşmesi (data-katlanir-bolum/data-katlanir-dugme).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KatlanirBolum } from '../../src/components/ui/katlanir-bolum';

describe('KatlanirBolum', () => {
  it('(1) kapalı başlar: düğme aria-expanded=false, içerik hidden', () => {
    render(
      <KatlanirBolum id="ayar-t1" baslik="Başlık">
        <p>İçerik</p>
      </KatlanirBolum>,
    );

    const dugme = screen.getByRole('button', { name: /Başlık/ });
    expect(dugme).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('ayar-t1-icerik')).toHaveAttribute('hidden');
  });

  it('(2) tıklanınca aria-expanded=true, içerik görünür, chevron sınıfında rotate-180', async () => {
    const user = userEvent.setup();
    render(
      <KatlanirBolum id="ayar-t2" baslik="Başlık">
        <p>İçerik</p>
      </KatlanirBolum>,
    );

    const dugme = screen.getByRole('button', { name: /Başlık/ });
    await user.click(dugme);

    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('ayar-t2-icerik')).not.toHaveAttribute('hidden');
    const chevron = dugme.querySelector('svg') as SVGElement;
    expect(chevron.getAttribute('class')).toContain('rotate-180');
  });

  it('(3) acikBaslangic ile açık başlar', () => {
    render(
      <KatlanirBolum id="ayar-t3" baslik="Başlık" acikBaslangic>
        <p>İçerik</p>
      </KatlanirBolum>,
    );

    expect(screen.getByRole('button', { name: /Başlık/ })).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('ayar-t3-icerik')).not.toHaveAttribute('hidden');
  });

  it('(4) aria-controls içerik id\'siyle eşleşir; başlık varsayılan h2, baslikSeviyesi verilince h3', () => {
    render(
      <>
        <KatlanirBolum id="ayar-t4" baslik="Varsayılan">
          <p>İçerik</p>
        </KatlanirBolum>
        <KatlanirBolum id="ayar-t4-h3" baslik="H3 Başlık" baslikSeviyesi="h3">
          <p>İçerik</p>
        </KatlanirBolum>
      </>,
    );

    const dugme = screen.getByRole('button', { name: /Varsayılan/ });
    expect(dugme).toHaveAttribute('aria-controls', 'ayar-t4-icerik');
    expect(screen.getByRole('heading', { level: 2, name: 'Varsayılan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'H3 Başlık' })).toBeInTheDocument();
  });

  it('(5) ozet kapalıyken görünür', () => {
    render(
      <KatlanirBolum id="ayar-t5" baslik="Davetler" ozet="2 bekleyen davet">
        <p>İçerik</p>
      </KatlanirBolum>,
    );

    expect(screen.getByText('2 bekleyen davet')).toBeInTheDocument();
  });

  it('(6) data-katlanir-bolum ve data-katlanir-dugme öznitelikleri var (kabuk sözleşmesi)', () => {
    render(
      <KatlanirBolum id="ayar-t6" baslik="Başlık">
        <p>İçerik</p>
      </KatlanirBolum>,
    );

    const bolum = document.getElementById('ayar-t6') as HTMLElement;
    expect(bolum).toHaveAttribute('data-katlanir-bolum');
    expect(bolum).toHaveAttribute('data-acik', 'false');
    const dugme = bolum.querySelector('[data-katlanir-dugme]');
    expect(dugme).not.toBeNull();
  });
});
