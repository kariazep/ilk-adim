// apps/web/tests/features/lottery-sahne/aday-listesi-kart.test.tsx —
// G93-C-2 Sonnet-B. Kanca vi.mock ile true → `AdayListesi` YALNIZ kart
// listesini render eder. Salonda yansıtılan sayfa: kartta TAM AD metni asla GEÇMEZ,
// yalnız aday no + mevcut `initials`.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { KuraPublicEntry } from '../../../src/features/lottery/sahne/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

import { KURA_PUBLIC_METIN } from '../../../src/features/lottery/sahne/messages';
import { AdayListesi } from '../../../src/features/lottery/sahne/components/aday-listesi';

function girisEntry(overrides: Partial<KuraPublicEntry> = {}): KuraPublicEntry {
  return { candidateNo: 1, group: 'a', ...overrides };
}

describe('AdayListesi — kart görünümü (useKartGorunumu true)', () => {
  it('2 aday → role=list içinde 2 listitem, tablo YOK', () => {
    render(
      <AdayListesi
        entries={[girisEntry({ candidateNo: 1 }), girisEntry({ candidateNo: 2 })]}
        grupEtiketleri={new Map([['a', 'A Grubu']])}
      />,
    );

    const liste = screen.getByRole('list', { name: KURA_PUBLIC_METIN.adayListesi.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('kart baslik aday no + Grup alanı; initials YOKSA İsim alanı YOK (tam ad hiçbir zaman geçmez)', () => {
    render(<AdayListesi entries={[girisEntry({ candidateNo: 42, group: 'a' })]} grupEtiketleri={new Map([['a', 'A Grubu']])} />);

    const liste = screen.getByRole('list', { name: KURA_PUBLIC_METIN.adayListesi.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).getByText('42')).toBeInTheDocument();
    expect(within(kart).getByText('A Grubu')).toBeInTheDocument();
    expect(within(kart).queryByText(KURA_PUBLIC_METIN.adayListesi.kolonIsim)).not.toBeInTheDocument();
  });

  it('initials VARSA kartta İsim alanı görünür (yalnız baş harfler)', () => {
    render(<AdayListesi entries={[girisEntry({ candidateNo: 7, initials: 'A.Y.' })]} grupEtiketleri={new Map()} />);

    const liste = screen.getByRole('list', { name: KURA_PUBLIC_METIN.adayListesi.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).getByText(KURA_PUBLIC_METIN.adayListesi.kolonIsim)).toBeInTheDocument();
    expect(within(kart).getByText('A.Y.')).toBeInTheDocument();
  });

  it('boş entries → EmptyState, liste YOK', () => {
    render(<AdayListesi entries={[]} grupEtiketleri={new Map()} />);

    expect(screen.getByText(KURA_PUBLIC_METIN.adayListesi.bos)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: KURA_PUBLIC_METIN.adayListesi.baslik })).not.toBeInTheDocument();
  });
});
