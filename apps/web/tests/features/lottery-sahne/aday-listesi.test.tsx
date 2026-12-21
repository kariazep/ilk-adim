// apps/web/tests/features/lottery-sahne/aday-listesi.test.tsx — G93-C-2
// Sonnet-B. `AdayListesi`'nin TABLO modu (jsdom'da `matchMedia` yok,
// `useKartGorunumu` false döner — mock GEREKMEZ). Salonda yansıtılan sayfa: ad maskesi
// GEVŞETİLMEZ — yalnız `initials` (varsa) gösterilir, tam ad HİÇ.
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KuraPublicEntry } from '../../../src/features/lottery/sahne/api';
import { KURA_PUBLIC_METIN } from '../../../src/features/lottery/sahne/messages';
import { AdayListesi } from '../../../src/features/lottery/sahne/components/aday-listesi';

function girisEntry(overrides: Partial<KuraPublicEntry> = {}): KuraPublicEntry {
  return { candidateNo: 1, group: 'a', ...overrides };
}

describe('AdayListesi — tablo görünümü (useKartGorunumu false, varsayılan)', () => {
  it('initials YOKSA İsim sütunu render EDİLMEZ; satır sayısı = entries.length', () => {
    render(
      <AdayListesi
        entries={[girisEntry({ candidateNo: 1 }), girisEntry({ candidateNo: 2 })]}
        grupEtiketleri={new Map([['a', 'A Grubu']])}
      />,
    );

    const tablo = screen.getByRole('table', { name: KURA_PUBLIC_METIN.adayListesi.baslik });
    expect(within(tablo).getAllByRole('columnheader')).toHaveLength(2);
    expect(within(tablo).queryByText(KURA_PUBLIC_METIN.adayListesi.kolonIsim)).not.toBeInTheDocument();
    const govdeSatirlari = within(tablo)
      .getAllByRole('row')
      .filter((r) => within(r).queryAllByRole('columnheader').length === 0);
    expect(govdeSatirlari).toHaveLength(2);
  });

  it('en az bir entries.initials VARSA İsim sütunu (3. columnheader) görünür; tam ad hiçbir yerde GEÇMEZ', () => {
    render(
      <AdayListesi
        entries={[girisEntry({ candidateNo: 1, initials: 'A.Y.' })]}
        grupEtiketleri={new Map([['a', 'A Grubu']])}
      />,
    );

    const tablo = screen.getByRole('table', { name: KURA_PUBLIC_METIN.adayListesi.baslik });
    expect(within(tablo).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(tablo).getByText('A.Y.')).toBeInTheDocument();
  });

  it('süzgeç sonucu boşsa suzgecSonucYok gösterir, tablo YOK', async () => {
    const user = userEvent.setup();
    render(<AdayListesi entries={[girisEntry({ candidateNo: 123 })]} grupEtiketleri={new Map()} />);

    await user.type(screen.getByPlaceholderText(KURA_PUBLIC_METIN.adayListesi.suzgecPlaceholder), '999');

    expect(await screen.findByText(KURA_PUBLIC_METIN.adayListesi.suzgecSonucYok)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('boş entries → EmptyState (bos), tablo YOK', () => {
    render(<AdayListesi entries={[]} grupEtiketleri={new Map()} />);

    expect(screen.getByText(KURA_PUBLIC_METIN.adayListesi.bos)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
