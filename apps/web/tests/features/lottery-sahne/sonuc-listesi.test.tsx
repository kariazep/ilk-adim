// apps/web/tests/features/lottery-sahne/sonuc-listesi.test.tsx — G93-C-2
// Sonnet-B. `SonucListesi`'nin TABLO modu (jsdom'da `matchMedia` yok,
// `useKartGorunumu` false döner — mock GEREKMEZ).
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { KuraPublicResultRow } from '../../../src/features/lottery/sahne/api';
import { KURA_PUBLIC_METIN } from '../../../src/features/lottery/sahne/messages';
import { SonucListesi } from '../../../src/features/lottery/sahne/components/sonuc-listesi';

function sonucRow(overrides: Partial<KuraPublicResultRow> = {}): KuraPublicResultRow {
  return {
    group: 'a',
    rank: 1,
    candidateNo: 1,
    outcome: 'placed',
    kind: 'kura',
    classId: 'class-1',
    className: 'Kelebekler',
    ...overrides,
  };
}

const GRUPLAR = [{ key: 'a', label: 'A Grubu' }];

describe('SonucListesi — tablo görünümü (useKartGorunumu false, varsayılan)', () => {
  it('3 columnheader + satır sayısı = sonuç sayısı', () => {
    render(
      <SonucListesi
        results={[
          sonucRow({ candidateNo: 1, rank: 1 }),
          sonucRow({ candidateNo: 2, rank: 2, outcome: 'reserve' }),
        ]}
        gruplar={GRUPLAR}
      />,
    );

    const tablo = screen.getByRole('table', { name: KURA_PUBLIC_METIN.sonuc.baslik });
    expect(within(tablo).getAllByRole('columnheader')).toHaveLength(3);
    const govdeSatirlari = within(tablo)
      .getAllByRole('row')
      .filter((r) => within(r).queryAllByRole('columnheader').length === 0);
    expect(govdeSatirlari).toHaveLength(2);
  });

  it('sınıfı olmayan sonuç "—" gösterir; sonuç rozeti metni görünür', () => {
    render(<SonucListesi results={[sonucRow({ candidateNo: 5, className: null, outcome: 'placed' })]} gruplar={GRUPLAR} />);

    expect(screen.getByText(KURA_PUBLIC_METIN.sonuc.durumAsil)).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('boş grup listesi → EmptyState (bosGrup)', () => {
    render(<SonucListesi results={[]} gruplar={[]} />);

    expect(screen.getByText(KURA_PUBLIC_METIN.sonuc.bosGrup)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
