// apps/web/tests/features/dashboard/kampus-kirilimi-kart.test.tsx —
// G93-C-2. Kanca vi.mock ile true → KampusKirilimi YALNIZ kart listesini
// render eder.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { LocationRow } from '../../../src/features/locations/api';
import type { DashboardStatsByLocationRow } from '../../../src/features/dashboard/api';
import { DASHBOARD_METIN } from '../../../src/features/dashboard/messages';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

import { KampusKirilimi } from '../../../src/features/dashboard/components/kampus-kirilimi';

function loc(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: 'loc-1',
    organizationId: 'org-1',
    name: 'Merkez',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    isActive: true,
    ...overrides,
  };
}

function statRow(overrides: Partial<DashboardStatsByLocationRow> = {}): DashboardStatsByLocationRow {
  return {
    locationId: 'loc-1',
    activeChildren: 40,
    classCount: 3,
    staffCount: 5,
    todayPresent: 30,
    todayAbsent: 10,
    todayLate: 0,
    todayExcused: 0,
    todayReports: 2,
    classesWithoutReportToday: 1,
    overdueInvoices: 4,
    monthCollected: 15000,
    ...overrides,
  };
}

describe('KampusKirilimi — kart görünümü (useKartGorunumu true)', () => {
  it('2 kampüs → role=list içinde 2 listitem, tablo YOK', () => {
    const locations = [loc(), loc({ id: 'loc-2', name: 'Bahçelievler' })];
    const rows = [statRow(), statRow({ locationId: 'loc-2', activeChildren: 20 })];
    render(<KampusKirilimi rows={rows} locations={locations} />);

    const liste = screen.getByRole('list', { name: DASHBOARD_METIN.kirilim.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('veri bulunmayan kampüs (rowByLocation eşleşmedi) kart üretmez', () => {
    const locations = [loc(), loc({ id: 'loc-2', name: 'Bahçelievler' })];
    render(<KampusKirilimi rows={[statRow()]} locations={locations} />);
    const liste = screen.getByRole('list', { name: DASHBOARD_METIN.kirilim.baslik });
    expect(within(liste).getAllByRole('listitem')).toHaveLength(1);
  });
});
