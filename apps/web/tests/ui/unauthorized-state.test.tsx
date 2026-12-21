import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UnauthorizedState } from '../../src/components/ui/unauthorized-state';

// Y4-11a (F1/F2) — "kilitli" çeşidi (Y5-5b, 2026-12-08: "yetkisiz" çeşidi kalktı). Kilitli metinleri
// onaylı arayüz metnidir: katalogdan okunmaz, burada birebir yazılır.
const KILITLI_BASLIK = 'Bu bölüm kilitli';
const KILITLI_ACIKLAMA = 'Sağlık bilgilerini açmak için bu bilgisayarda disk şifrelemesi açık olmalı.';

function simge(container: HTMLElement) {
  const svg = container.querySelector('svg');
  if (!svg?.parentElement) throw new Error('simge bulunamadı');
  return { svg, sarmalayici: svg.parentElement };
}

describe('UnauthorizedState', () => {
  it('kilitli çeşidinde başlık ve açıklama verilmezse ortak metinleri gösterir', () => {
    render(<UnauthorizedState tur="kilitli" />);

    expect(screen.getByText(KILITLI_BASLIK)).toBeInTheDocument();
    expect(screen.getByText(KILITLI_ACIKLAMA)).toBeInTheDocument();
  });

  it('kilitli çeşidinde simge farklıdır ve sarmalayıcısı uyarı tonundadır', () => {
    const { container } = render(<UnauthorizedState tur="kilitli" />);

    const { svg, sarmalayici } = simge(container);
    expect(svg).not.toHaveClass('lucide-lock');
    expect(sarmalayici).toHaveClass('text-semantic-warning');
  });

  it('kilitli çeşidinde verilen başlık ve açıklama ortak metni ezer', () => {
    render(<UnauthorizedState tur="kilitli" title="Özel başlık" description="Özel açıklama." />);

    expect(screen.getByText('Özel başlık')).toBeInTheDocument();
    expect(screen.getByText('Özel açıklama.')).toBeInTheDocument();
    expect(screen.queryByText(KILITLI_BASLIK)).toBeNull();
    expect(screen.queryByText(KILITLI_ACIKLAMA)).toBeNull();
  });

  it('ref kök öğeye ulaşır ve tur özelliği DOM öğesine sızmaz', () => {
    const kilitliRef = createRef<HTMLDivElement>();
    const { container } = render(<UnauthorizedState ref={kilitliRef} tur="kilitli" />);

    expect(kilitliRef.current).toBe(container.children[0]);
    expect(container.querySelector('[tur]')).toBeNull();
  });
});
