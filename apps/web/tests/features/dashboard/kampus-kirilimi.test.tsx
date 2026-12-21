// apps/web/tests/features/dashboard/kampus-kirilimi.test.tsx — G93-C-2.
// Kanca kancasız (jsdom'da matchMedia yok → useKartGorunumu false → tablo).
// KampusKirilimi kendi sorgusunu açmaz, doğrudan props alır — route/provider
// GEREKMEZ (fiyat-merdiveni.tsx İLE AYNI "kendi kendine yeterli olmayan
// sunum bileşeni" testi kalıbı).
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { LocationRow } from '../../../src/features/locations/api';
import type { DashboardStatsByLocationRow } from '../../../src/features/dashboard/api';
import { DASHBOARD_METIN } from '../../../src/features/dashboard/messages';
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

describe('KampusKirilimi — tablo görünümü (jsdom varsayılanı, useKartGorunumu false)', () => {
  it('2 kampüs satırı + öğrenci VE aidat kolonları render eder', () => {
    const locations = [loc(), loc({ id: 'loc-2', name: 'Bahçelievler' })];
    const rows = [statRow(), statRow({ locationId: 'loc-2', activeChildren: 20, overdueInvoices: 1 })];
    render(<KampusKirilimi rows={rows} locations={locations} />);

    const tablo = screen.getByRole('table', { name: DASHBOARD_METIN.kirilim.baslik });
    expect(within(tablo).getByRole('columnheader', { name: DASHBOARD_METIN.kirilim.kolonlar.aktifCocuk })).toBeInTheDocument();
    expect(within(tablo).getByRole('columnheader', { name: DASHBOARD_METIN.kirilim.kolonlar.gecikenFatura })).toBeInTheDocument();
    const satirlar = within(tablo).getAllByRole('row').slice(1); // ilk satır thead
    expect(satirlar).toHaveLength(2);
    expect(within(tablo).getByText('Merkez')).toBeInTheDocument();
    expect(within(tablo).getByText('Bahçelievler')).toBeInTheDocument();
  });

});
