// apps/web/tests/features/reminders/gecmis-tablosu-kart.test.tsx —
// G93-C-2 Sonnet-B. Kanca vi.mock ile true → `GecmisTablosu` YALNIZ kart
// listesini render eder. Bileşen doğrudan (route'suz) render edilir;
// fikstür kalıbı tests/routes/reminders-manual.test.tsx'teki `logRow`ile
// AYNI şekil. O dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { CommunicationLogRow } from '../../../src/features/communication/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

import { REMINDERS_METIN } from '../../../src/features/reminders/messages';
import { GecmisTablosu } from '../../../src/features/reminders/components/gecmis-tablosu';

function logRow(overrides: Partial<CommunicationLogRow> = {}): CommunicationLogRow {
  return {
    id: 'log-1',
    logType: 'hatirlatma',
    action: 'uretildi',
    title: 'Gecikmiş Aidat Hatırlatması',
    targetSummary: '1 veli — gecikmiş aidat',
    recipientCount: 1,
    createdAt: '2026-08-06T10:00:00.000Z',
    ...overrides,
  };
}

describe('GecmisTablosu — kart görünümü (useKartGorunumu true)', () => {
  it('2 kayıt → role=list içinde 2 listitem, tablo YOK', () => {
    render(
      <GecmisTablosu
        logs={[
          logRow({ id: 'log-1', title: 'Gecikmiş Aidat Hatırlatması' }),
          logRow({ id: 'log-2', title: 'Devamsızlık Hatırlatması' }),
        ]}
      />,
    );

    const gecmis = screen.getByTestId('gecmis-tablosu');
    const liste = within(gecmis).getByRole('list', { name: REMINDERS_METIN.gecmis.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(within(gecmis).queryByRole('table')).not.toBeInTheDocument();
  });

  it('kart başlığı log.title, tür/eylem etiketleri ve Hedef/Kişi alanları görünür', () => {
    render(<GecmisTablosu logs={[logRow()]} />);

    const gecmis = screen.getByTestId('gecmis-tablosu');
    const kart = within(gecmis).getAllByRole('listitem')[0];
    expect(within(kart).getByText('Gecikmiş Aidat Hatırlatması')).toBeInTheDocument();
    expect(within(kart).getByText(REMINDERS_METIN.gecmis.kolonHedef)).toBeInTheDocument();
    expect(within(kart).getByText('1 veli — gecikmiş aidat')).toBeInTheDocument();
    expect(within(kart).getByText('1')).toBeInTheDocument();
  });

  it('boş kayıt → EmptyState metni, liste YOK', () => {
    render(<GecmisTablosu logs={[]} />);

    const gecmis = screen.getByTestId('gecmis-tablosu');
    expect(within(gecmis).getByText(REMINDERS_METIN.gecmis.bos)).toBeInTheDocument();
    expect(within(gecmis).queryByRole('list')).not.toBeInTheDocument();
  });
});
