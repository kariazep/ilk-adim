// apps/web/tests/features/fees-invoice-kalemler.test.tsx — G89-B:
// features/fees/components/invoice-kalemler.tsx (SAF, hook YOK). NEGATİF:
// kalemsiz VE tek kalemli faturada HİÇ render etmez.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { InvoiceItem } from '../../src/features/fees/api';
import { FEES_METIN } from '../../src/features/fees/messages';
import { InvoiceKalemler } from '../../src/features/fees/components/invoice-kalemler';

const { liste, turEtiketleri } = FEES_METIN.kalemler;

describe('InvoiceKalemler', () => {
  // NEGATİF — kalemsiz fatura.
  it('kalemler boş dizi ise HİÇ render etmez', () => {
    const { container } = render(<InvoiceKalemler kalemler={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  // NEGATİF — tek kalemli (örtük 'aidat' kalemi taşıyan) faturada da render etmez.
  it('kalemler tek elemanlı ise HİÇ render etmez', () => {
    const kalemler: InvoiceItem[] = [{ sira: 1, tur: 'aidat', ad: 'Tam Gün Aidat', tutar: 5000 }];
    const { container } = render(<InvoiceKalemler kalemler={kalemler} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('2+ kalemde ariaEtiket taşıyan bir liste render eder, sira artan sıralı', () => {
    const kalemler: InvoiceItem[] = [
      { sira: 2, tur: 'indirim', ad: 'Kardeş İndirimi', tutar: 500 },
      { sira: 1, tur: 'aidat', ad: 'Tam Gün Aidat', tutar: 5000 },
      { sira: 3, tur: 'ek_kalem', ad: 'Yemek', tutar: 500 },
    ];
    render(<InvoiceKalemler kalemler={kalemler} />);

    const list = screen.getByRole('list', { name: liste.ariaEtiket });
    const items = Array.from(list.querySelectorAll('li')).map((li) => li.textContent);
    // sıra: aidat(1) · ek_kalem(3, GİRDİ SIRASINDA sonra) — bileşen kendi
    // içinde sira'ya göre YENİDEN sıralar, girdi sırası DEĞİL.
    expect(items[0]).toContain(turEtiketleri.aidat);
    expect(items[0]).toContain('Tam Gün Aidat');
    expect(items[1]).toContain(turEtiketleri.indirim);
    expect(items[2]).toContain(turEtiketleri.ek_kalem);
  });

  it('tür=indirim tutarın önüne indirimOneki (−) eklenir; diğer türlerde YOK', () => {
    const kalemler: InvoiceItem[] = [
      { sira: 1, tur: 'aidat', ad: 'Tam Gün Aidat', tutar: 5000 },
      { sira: 2, tur: 'indirim', ad: 'Kardeş İndirimi', tutar: 500 },
    ];
    render(<InvoiceKalemler kalemler={kalemler} />);

    expect(screen.getByText(`${liste.indirimOneki}₺500,00`)).toBeInTheDocument();
    expect(screen.getByText('₺5.000,00')).toBeInTheDocument();
  });
});
