// apps/web/tests/routes/reports-analytics.test.tsx — G87 Dalga B Sonnet-B.
// `/reports/analytics` rota testi: üç blok başlığının GERÇEK Sonnet-A bileşenleriyle (BlokKabugu/StatDelta/
// DonemSecici/useAnalitik/donem.ts GERÇEK) render edilmesi, üç RPC'nin
// doğru argümanla çağrıldığı, dönem değişiminin URL'e yansıması ve Excel
// düğmesinin `lib/excel`i çağırdığı (Y4-5a: İletişim bloğu kalktı, 4 → 3).
// YALNIZ `useOrganization`/`useLocations`,
// `features/analytics/api` (üç fetch fonksiyonu),
// `features/academic-year/api` (useCariYil'in gerçek ağ çağrısını önlemek
// için — donem.ts GERÇEK, yalnız onun ALT bağımlılığı izole edilir),
// `components/grafikler` ve `lib/excel` `vi.mock`'lanır — rota, üç blok,
// `BlokKabugu`, `StatDelta`, `DonemSecici`, `ExcelAktarDugmesi`, `useAnalitik`,
// `donem.ts` GERÇEKTİR (finance-analytics.test.tsx İLE AYNI izolasyon ilkesi).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type {
  AnalyticsAttendance,
  AnalyticsChildren,
  AnalyticsCards,
} from '@shared/analytics';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}
// finance-analytics.test.tsx İLE AYNI gerekçe (dosya başı notu) — recharts
// ResponsiveContainer ilk ölçümü jsdom'da 0x0 dönmesin diye yamanır; bu rota
// grafik bileşenlerini `components/grafikler` üzerinden mock'lasa da
// `getBoundingClientRect` yaması zararsız ve ileride BAŞKA bir recharts
// tüketicisi eklenirse hazır bulunur.
window.HTMLElement.prototype.getBoundingClientRect = () =>
  ({ width: 600, height: 280, top: 0, left: 0, right: 600, bottom: 280, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/analytics/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/analytics/api')>();
  return {
    ...actual,
    fetchAnalyticsAttendance: vi.fn(),
    fetchAnalyticsChildren: vi.fn(),
    fetchAnalyticsCards: vi.fn(),
  };
});
// donem.ts (GERÇEK) `useCariYil` üzerinden `features/academic-year/api`e
// iner — bu ALT bağımlılık gerçek supabase ağ çağrısı yapar (test ortamında
// yok); izole edilmezse jsdom'da başarısız bir fetch'e düşer (sessizce
// yedek değere döner ama gereksiz konsol gürültüsü/gecikme üretir).
vi.mock('../../src/features/academic-year/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/academic-year/api')>();
  return { ...actual, fetchOrganizationSettings: vi.fn().mockResolvedValue(null) };
});
vi.mock('../../src/features/analytics/components/grafikler', () => ({
  KatilimSerisi: () => <div data-testid="grafik-katilim" />,
  YeniKayitSerisi: () => <div data-testid="grafik-yeni-kayit" />,
  DagilimCubugu: () => <div data-testid="grafik-dagilim" />,
}));
vi.mock('../../src/lib/excel', () => ({
  bosWorkbook: vi.fn().mockResolvedValue({}),
  sayfaEkle: vi.fn(),
  workbookIndir: vi.fn().mockResolvedValue(undefined),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchAnalyticsAttendance,
  fetchAnalyticsChildren,
  fetchAnalyticsCards,
} from '../../src/features/analytics/api';
import { sayfaEkle } from '../../src/lib/excel';
import { ANALYTICS_METIN } from '../../src/features/analytics/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import ReportsAnalyticsPage from '../../src/routes/reports/analytics';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchAttendance = vi.mocked(fetchAnalyticsAttendance);
const mockedFetchChildren = vi.mocked(fetchAnalyticsChildren);
const mockedFetchCards = vi.mocked(fetchAnalyticsCards);
const mockedSayfaEkle = vi.mocked(sayfaEkle);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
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
      },
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

const ATTENDANCE_FIXTURE: AnalyticsAttendance = {
  ozet: { oran: 92, onceki_oran: 80, isaretli_gun: 10, okul_gunu: 12 },
  seri: [{ gun: '2026-09-01', present: 8, late: 1, excused: 1, absent: 0, oran: 90 }],
  siniflar: [{ class_id: 'class-1', name: 'Kelebekler', oran: 92, kayit: 10 }],
  devamsizlar: [{ child_id: 'child-1', ad: 'Ali Veli', absent: 3, excused: 1 }],
  mazeret: { pending: 2, approved: 1, rejected: 0 },
};

const CHILDREN_FIXTURE: AnalyticsChildren = {
  ozet: { aktif: 24, yeni_kayit: 3, onceki_yeni_kayit: 1 },
  yeni_kayit_seri: [{ ay: '2026-09', sayi: 3 }],
  durum: { active: 24, on_leave: 1, graduated: 0, left: 0 },
  yas_grubu: [{ age_group: '3-4 yaş', sayi: 10 }],
  kampus: [{ location_id: 'loc-1', ad: 'Merkez', sayi: 24 }],
  doluluk: [{ class_id: 'class-1', name: 'Kelebekler', capacity: 10, mevcut: 8 }],
};

const CARDS_FIXTURE: AnalyticsCards = {
  tahsilat: { faturalanan: 10000, tahsil: 9000, oran: 90, onceki_oran: 80, gecikmis: 2 },
  kura: null,
};

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/reports/analytics', element: <ReportsAnalyticsPage /> }], {
    initialEntries: ['/reports/analytics'],
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...utils, router };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchAttendance.mockResolvedValue(ATTENDANCE_FIXTURE);
  mockedFetchChildren.mockResolvedValue(CHILDREN_FIXTURE);
  mockedFetchCards.mockResolvedValue(CARDS_FIXTURE);
});

describe('ReportsAnalyticsPage — üç blok', () => {
  // Y4-5a (F2) — İletişim bloğu kalktı; sayfada tam olarak üç blok bölgesi kalır.
  it('üç blok başlığı asenkron olarak görünür; İletişim bloğu yok', async () => {
    renderPage();

    await screen.findByText(ANALYTICS_METIN.yoklama.baslik);
    await screen.findByText(ANALYTICS_METIN.ogrenci.baslik);
    await screen.findByText(ANALYTICS_METIN.kartlar.baslik);
    // Blok bölgeleri BlokKabugu'nun `<section aria-labelledby>`leridir (Toaster'ın
    // kendi bölgesi sayılmaz); kalan üç blok ve yalnız onlar.
    const blokBolgeleri = screen.getAllByRole('region').filter((bolge) => bolge.hasAttribute('aria-labelledby'));
    expect(blokBolgeleri).toHaveLength(3);
    expect(screen.queryByRole('heading', { name: 'İletişim' })).not.toBeInTheDocument();
  });

  it('üç RPC (orgId, aralik, locationId) argümanlarıyla çağrılır; kampüs seçiliyken locationId = seçili id', async () => {
    renderPage();

    await waitFor(() => expect(mockedFetchAttendance).toHaveBeenCalled());
    const [orgId, aralik, locationId] = mockedFetchAttendance.mock.calls[0];
    expect(orgId).toBe('org-1');
    expect(aralik).toEqual(expect.objectContaining({ from: expect.any(String), to: expect.any(String) }));
    expect(locationId).toBe('loc-1');

    expect(mockedFetchChildren).toHaveBeenCalledWith('org-1', aralik, 'loc-1');
    expect(mockedFetchCards).toHaveBeenCalledWith('org-1', aralik, 'loc-1');
  });

  it("'Tüm kampüsler' seçiliyken locationId = undefined", async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          {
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
          },
          {
            id: 'loc-2',
            organizationId: 'org-1',
            name: 'Bahçelievler',
            code: null,
            city: null,
            district: null,
            address: null,
            phone: null,
            email: null,
            capacity: null,
            isActive: true,
          },
        ],
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    renderPage();

    await waitFor(() => expect(mockedFetchAttendance).toHaveBeenCalled());
    const [, , locationId] = mockedFetchAttendance.mock.calls[0];
    expect(locationId).toBeUndefined();
  });
});

describe('ReportsAnalyticsPage — dönem değişimi (URL senkronu)', () => {
  it("'Geçen ay' seçilince URL ?donem= güncellenir ve fetch YENİ aralıkla yeniden çağrılır", async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await waitFor(() => expect(mockedFetchAttendance).toHaveBeenCalledTimes(1));
    const ilkAralik = mockedFetchAttendance.mock.calls[0][1];

    const secici = screen.getByRole('combobox');
    await user.click(secici);
    const secenek = await screen.findByRole('option', { name: 'Geçen ay' });
    await user.click(secenek);

    await waitFor(() => expect(router.state.location.search).toContain('donem=gecenAy'));
    await waitFor(() => expect(mockedFetchAttendance.mock.calls.length).toBeGreaterThan(1));
    const sonAralik = mockedFetchAttendance.mock.calls.at(-1)?.[1];
    expect(sonAralik).not.toEqual(ilkAralik);
  });
});

describe('ReportsAnalyticsPage — Excel düğmesi', () => {
  it('bir bloktaki Excel düğmesi lib/excel çağrısını tetikler', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(ANALYTICS_METIN.yoklama.baslik);
    const dugmeler = await screen.findAllByRole('button', { name: /excel/i });
    await user.click(dugmeler[0]);

    await waitFor(() => expect(mockedSayfaEkle).toHaveBeenCalled());
  });
});
