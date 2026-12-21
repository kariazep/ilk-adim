// apps/web/tests/features/masaustu/geri-yukleme-ilerleme.test.tsx
// Y8-4 kartı P3 iş 2 — kapının `geri-yukleniyor` aşaması: sürmekte olan adımın sade adı, "Bilgisayarı kapatmayın",
// yüzde yok, düğme yok (iş yarıda kesilemez).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { GeriYuklemeAdimi } from '@shared/masaustu-kopru';
import { GeriYuklemeIlerleme } from '../../../src/features/masaustu/geri-yukleme-ilerleme';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const I = MASAUSTU_METIN.geriYukleme.ilerleme;
const ADIMLAR = Object.keys(I.adimlar) as GeriYuklemeAdimi[];

describe('GeriYuklemeIlerleme', () => {
  it.each(ADIMLAR)('%s: adımın adı durum bölgesinde; öbür adlar yok', (adim) => {
    render(<GeriYuklemeIlerleme adim={adim} />);
    expect(screen.getByRole('heading', { level: 1, name: I.baslik })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: I.etiket })).toHaveTextContent(I.adimlar[adim]);
    for (const baska of ADIMLAR.filter((a) => a !== adim)) {
      expect(screen.queryByText(I.adimlar[baska])).not.toBeInTheDocument();
    }
  });

  it('"Bilgisayarı kapatmayın." yazar; yüzde, ilerleme çubuğu ve düğme yoktur', () => {
    const { container } = render(<GeriYuklemeIlerleme adim="kurulum" />);
    expect(screen.getByText('Bilgisayarı kapatmayın.')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/%|yüzde/i);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
