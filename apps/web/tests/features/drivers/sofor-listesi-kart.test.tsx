// apps/web/tests/features/drivers/sofor-listesi-kart.test.tsx — G93-C-2
// Sonnet-B. Kanca vi.mock ile true → `SoforListesi` YALNIZ kart listesini
// render eder. Bileşen doğrudan (route'suz) render edilir — props kalıbı
// tests/routes/transport-soforler.test.tsx'teki `DriverRow` fikstürüyle
// AYNI şekil.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { DriverRow } from '../../../src/features/drivers/api';
import type { LocationRow } from '../../../src/features/locations/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import { DRIVERS_METIN } from '../../../src/features/drivers/messages';
import { SoforListesi } from '../../../src/features/drivers/components/sofor-listesi';

function surucu(overrides: Partial<DriverRow> = {}): DriverRow {
  return {
    id: 'driver-1',
    locationId: 'loc-1',
    staffId: null,
    name: 'Ahmet Yıldız',
    nationalIdMasked: '1234*****01',
    birthDate: null,
    phone: '05551234567',
    address: null,
    photoPath: null,
    licenseClass: null,
    licenseNo: null,
    licenseExpiresAt: null,
    srcNo: null,
    srcExpiresAt: null,
    psychoExpiresAt: null,
    healthReportDate: null,
    criminalRecordDate: null,
    company: null,
    contractStart: null,
    contractEnd: null,
    status: 'active',
    notes: null,
    routeNames: ['Servis 1'],
    submittedDocTypes: [],
    ...overrides,
  };
}

function lokasyon(overrides: Partial<LocationRow> = {}): LocationRow {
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

function renderListe(rows: DriverRow[], locations: LocationRow[] = [lokasyon()], activeLocationId = 'loc-1') {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <SoforListesi
        orgId="org-1"
        rows={rows}
        locations={locations}
        activeLocationId={activeLocationId}
        onDuzenle={vi.fn()}
        routes={[]}
      />
    </QueryClientProvider>,
  );
}

describe('SoforListesi — kart görünümü (useKartGorunumu true)', () => {
  it('2 şoför → role=list içinde 2 listitem, tablo YOK', () => {
    renderListe([
      surucu({ id: 'driver-1', name: 'Ahmet Yıldız' }),
      surucu({ id: 'driver-2', name: 'Mehmet Kaya' }),
    ]);

    const liste = screen.getByRole('list', { name: DRIVERS_METIN.liste.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('tek kampüs (kampusKolonuGorunur=false) → kartlarda Kampüs etiketi YOK', () => {
    renderListe([surucu()], [lokasyon({ id: 'loc-1' })], 'loc-1');

    const liste = screen.getByRole('list', { name: DRIVERS_METIN.liste.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).queryByText(DRIVERS_METIN.liste.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('2+ kampüs (tümü seçili) → kartlarda Kampüs etiketi VE adı görünür', () => {
    renderListe(
      [surucu({ locationId: 'loc-1' })],
      [lokasyon({ id: 'loc-1', name: 'Merkez Kampüs' }), lokasyon({ id: 'loc-2', name: 'Bahçelievler Kampüs' })],
      'all',
    );

    const liste = screen.getByRole('list', { name: DRIVERS_METIN.liste.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).getByText(DRIVERS_METIN.liste.kolonlar.kampus)).toBeInTheDocument();
    expect(within(kart).getByText('Merkez Kampüs')).toBeInTheDocument();
  });

  it('boş dizi → liste boş (0 listitem), tablo YOK', () => {
    renderListe([]);

    const liste = screen.getByRole('list', { name: DRIVERS_METIN.liste.baslik });
    expect(within(liste).queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
