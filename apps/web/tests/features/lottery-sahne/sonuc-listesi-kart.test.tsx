// apps/web/tests/features/lottery-sahne/sonuc-listesi-kart.test.tsx —
// G93-C-2 Sonnet-B. Kanca vi.mock ile true → `SonucListesi` YALNIZ kart
// listesini render eder.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KuraPublicResultRow } from '../../../src/features/lottery/sahne/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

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

describe('SonucListesi — kart görünümü (useKartGorunumu true)', () => {
  it('2 sonuç → role=list içinde 2 listitem, tablo YOK', () => {
    render(
      <SonucListesi
        results={[sonucRow({ candidateNo: 1, rank: 1 }), sonucRow({ candidateNo: 2, rank: 2, outcome: 'reserve' })]}
        gruplar={GRUPLAR}
      />,
    );

    const liste = screen.getByRole('list', { name: KURA_PUBLIC_METIN.sonuc.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('kart baslik aday no, rozet sonuç metni, alan Sınıf görünür', () => {
    render(<SonucListesi results={[sonucRow({ candidateNo: 9, className: 'Kelebekler', outcome: 'placed' })]} gruplar={GRUPLAR} />);

    const liste = screen.getByRole('list', { name: KURA_PUBLIC_METIN.sonuc.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).getByText('9')).toBeInTheDocument();
    expect(within(kart).getByText(KURA_PUBLIC_METIN.sonuc.durumAsil)).toBeInTheDocument();
    expect(within(kart).getByText('Kelebekler')).toBeInTheDocument();
  });

  it('süzgeç sonucu boşsa suzgecSonucYok gösterir (kart yok)', async () => {
    const user = userEvent.setup();
    render(<SonucListesi results={[sonucRow({ candidateNo: 1 })]} gruplar={GRUPLAR} />);

    await user.type(screen.getByPlaceholderText(KURA_PUBLIC_METIN.sonuc.adayNoSuzgecPlaceholder), '999');

    expect(await screen.findByText(KURA_PUBLIC_METIN.sonuc.adayNoSuzgecBulunamadi)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: KURA_PUBLIC_METIN.sonuc.baslik })).not.toBeInTheDocument();
  });
});
