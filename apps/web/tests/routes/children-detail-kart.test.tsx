// apps/web/tests/routes/children-detail-kart.test.tsx — G93-F Görev C-2.
// /children/:childId "Aidat" sekmesinin KART modu (`useKartGorunumu('md')`
// true — dar ekran): "Açık Faturalar" artık ham `<table>` DEĞİL, `VeriTablosu`
// (+ `VeriKarti`). Mock/fixture kurulumu children-detail.test.tsx'ten
// AYNEN KOPYALANDI (ChildDetailPage'in TÜM sekmelerinin bağımlılık zinciri —
// aksi halde owner rolünde sayfa açılışında tetiklenen diğer sorgular
// [health/documents/…] gerçek supabase'e düşer) — TEK EK: `hooks/use-kart-
// gorunumu` `true`ya sabitlenir. `tests/routes/children-detail.test.tsx` bu
// dosyadan ETKİLENMEZ (AYRI dosya, jsdom'da matchMedia yok = orada hep
// masaüstü/tablo modu) ve DEĞİŞTİRİLMEDİ.
//
// `routes/children/detail.tsx` içinde `useKartGorunumu` YALNIZ bu YENİ
// "Açık Faturalar" `VeriTablosu`sunda kullanılır ("Veliler" sekmesinin
// guardian tablosu ve "Son Tahsilatlar" tablosu kapsam dışı — devir notu
// AYNEN — ham `<table>` olarak KALDI, bu kancadan ETKİLENMEZ) — bu yüzden
// `true`ya sabitlemek dosyanın GERİ KALANINI bozmaz.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { formatTutar } from '@shared/fees';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ChildDetail } from '../../src/features/children/api';
import type { ChildFeeSummary, InvoiceRow } from '../../src/features/fees/api';

// G93-F Görev C-2 — bu dosyanın TEK amacı: dar ekran (`md` altı) kanca
// `true`. veri-tablosu-kart.test.tsx'teki AYNI mock kalıbı.
vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildDetail: vi.fn(),
    deleteChild: vi.fn(),
    setChildPhoto: vi.fn(),
    getChildPhotoUrl: vi.fn(),
    uploadGuardianDocumentFile: vi.fn(),
    signGuardianDocumentView: vi.fn(),
    deleteGuardianDocument: vi.fn(),
  };
});
vi.mock('../../src/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance/api')>();
  return {
    ...actual,
    fetchChildHistory: vi.fn(),
  };
});
vi.mock('../../src/features/reports/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reports/api')>();
  return {
    ...actual,
    fetchChildReportList: vi.fn(),
  };
});
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchChildFees: vi.fn(),
    fetchFeeAdjustments: vi.fn(),
  };
});
vi.mock('../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/health/api')>();
  return {
    ...actual,
    fetchHealthProfile: vi.fn(),
  };
});
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCompliance: vi.fn(),
    fetchGeneratedDocuments: vi.fn(),
    generateReceiptPdf: vi.fn(),
    signGeneratedDocumentView: vi.fn(),
  };
});
vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return {
    ...actual,
    fetchRegistrationFormData: vi.fn(),
  };
});
vi.mock('../../src/features/contacts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/contacts/api')>();
  return {
    ...actual,
    fetchChildContacts: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchChildDetail, type ChildGuardianDetail } from '../../src/features/children/api';
import { fetchChildFees, fetchFeeAdjustments } from '../../src/features/fees/api';
import { FEES_METIN } from '../../src/features/fees/messages';
import { fetchHealthProfile, EMPTY_HEALTH_PROFILE } from '../../src/features/health/api';
import { fetchChildContacts } from '../../src/features/contacts/api';
import {
  fetchDocumentCompliance,
  fetchGeneratedDocuments,
  type DocumentCompliance,
  type DocumentChildRow,
} from '../../src/features/documents/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { CHILDREN_METIN, formatTarih } from '../../src/features/children/messages';
import { FEE_STATUS_LABEL } from '@shared/fees';
import ChildDetailPage from '../../src/routes/children/detail';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchChildDetail = vi.mocked(fetchChildDetail);
const mockedFetchChildFees = vi.mocked(fetchChildFees);
const mockedFetchFeeAdjustments = vi.mocked(fetchFeeAdjustments);
const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);
const mockedFetchChildContacts = vi.mocked(fetchChildContacts);
const mockedFetchDocumentCompliance = vi.mocked(fetchDocumentCompliance);
const mockedFetchGeneratedDocuments = vi.mocked(fetchGeneratedDocuments);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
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

function childDetail(overrides: Partial<ChildDetail> = {}): ChildDetail {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-05-10',
    gender: 'female',
    photoUrl: null,
    photoConsent: false,
    specialEducation: false,
    enrollmentDate: '2026-01-01',
    status: 'active',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    guardians: [
      {
        guardianId: 'g1',
        childGuardianId: 'cg-1',
        fullName: 'Ayşe Aydın',
        phone: '05551234567',
        email: 'ayse@example.com',
        relation: 'anne',
        isPrimary: true,
        canPickup: true,
        isEmergencyContact: true,
        isLegalRepresentative: true,
        receivesNotifications: true,
        emergencyPriority: null,
        notes: null,
        address: null,
        courtOrder: null,
      },
    ] satisfies ChildGuardianDetail[],
    ...overrides,
  };
}

function invoiceRow(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Zeynep',
    childLastName: 'Aydın',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-08-01',
    amount: 5000,
    paidTotal: 0,
    status: 'pending',
    note: null,
    ...overrides,
  };
}

function paymentRow(
  overrides: Partial<ChildFeeSummary['recentPayments'][number]> = {},
): ChildFeeSummary['recentPayments'][number] {
  return {
    id: 'pay-1',
    amount: 2000,
    paidAt: '2026-07-20',
    method: 'cash',
    invoiceDueDate: '2026-09-01',
    receivedByName: null,
    ...overrides,
  };
}

function documentCompliance(satirlar: DocumentChildRow[]): DocumentCompliance {
  const toplam = satirlar.length;
  return {
    satirlar,
    ozet: { toplam, eksiksiz: toplam, eksik: 0, geciken: 0, oran: 100 },
  };
}

function renderPage(queryClient = createQueryClient(), initialEntries: string[] = ['/children/child-1']) {
  const router = createMemoryRouter(
    [
      { path: '/children/:childId', element: <ChildDetailPage /> },
      { path: '/children', element: <p>Çocuklar Sayfası</p> },
      { path: '/children/:childId/edit', element: <p>Çocuk Düzenle Sayfası</p> },
    ],
    { initialEntries },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
  mockedFetchChildContacts.mockResolvedValue([]);
  mockedFetchDocumentCompliance.mockResolvedValue(documentCompliance([]));
  mockedFetchGeneratedDocuments.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ChildDetailPage — Aidat sekmesi, kart modu (G93-F Görev C-2)', () => {
  async function acikFaturaKartlariniAc() {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchFeeAdjustments.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat }));
    await waitFor(() => expect(mockedFetchFeeAdjustments).toHaveBeenCalledWith('org-1', 'child-1'));
  }

  it('kanca true iken "Açık Faturalar" bölümünde <table> YOK, fatura başına kart var (vade/tutar/kalan/durum)', async () => {
    mockedFetchChildFees.mockResolvedValue({
      openInvoices: [
        invoiceRow({ id: 'inv-1', dueDate: '2026-08-01', amount: 5000, paidTotal: 0, status: 'pending' }),
        invoiceRow({ id: 'inv-2', dueDate: '2026-09-01', amount: 5000, paidTotal: 2000, status: 'partial' }),
      ],
      recentPayments: [paymentRow()],
    });
    await acikFaturaKartlariniAc();

    // "Açık Faturalar" artık VeriTablosu'nun KART modunda (role="list") —
    // hiçbir <table> DOM'a girmez (Son Tahsilatlar kapsam dışı, ham
    // <table> olarak KALDI — bu test onu dokunmaz/assert etmez, yalnız
    // "Açık Faturalar" bölümünün liste köküne bakar).
    const acikFaturalarBaslik = screen.getByText(FEES_METIN.cocukSekme.acikFaturalar);
    const acikFaturalarKart = acikFaturalarBaslik.closest('[class*="p-6"]');
    expect(acikFaturalarKart).not.toBeNull();
    const liste = acikFaturalarKart!.querySelector('[role="list"]');
    expect(liste).not.toBeNull();
    expect(liste!.querySelector('table')).toBeNull();

    const kartlar = liste!.querySelectorAll('[role="listitem"]');
    expect(kartlar).toHaveLength(2);

    expect(await screen.findByText(formatTarih('2026-08-01'))).toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-09-01'))).toBeInTheDocument();
    expect(screen.getAllByText(formatTutar(5000)).length).toBeGreaterThan(0);
    expect(screen.getByText(formatTutar(3000))).toBeInTheDocument(); // inv-2 kalan = 5000-2000
    expect(screen.getByText(FEE_STATUS_LABEL.pending)).toBeInTheDocument();
    expect(screen.getByText(FEE_STATUS_LABEL.partial)).toBeInTheDocument();
  });

  it('boş: "Açık fatura yok" metni kart modunda da gösterilir (liste hiç render edilmez)', async () => {
    mockedFetchChildFees.mockResolvedValue({ openInvoices: [], recentPayments: [] });
    await acikFaturaKartlariniAc();

    expect(await screen.findByText(FEES_METIN.cocukSekme.acikFaturaYok)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('birden çok kalemli faturada kart içinde InvoiceKalemler listesi görünür', async () => {
    mockedFetchChildFees.mockResolvedValue({
      openInvoices: [
        invoiceRow({
          id: 'inv-1',
          dueDate: '2026-08-01',
          amount: 6000,
          paidTotal: 0,
          status: 'pending',
          kalemler: [
            { id: 'k1', sira: 1, tur: 'aidat', ad: 'Aylık Aidat', tutar: 5000 },
            { id: 'k2', sira: 2, tur: 'ek_kalem', ad: 'Servis', tutar: 1000 },
          ],
        }),
      ],
      recentPayments: [],
    });
    await acikFaturaKartlariniAc();

    const kart = (await screen.findByText(formatTarih('2026-08-01'))).closest('[role="listitem"]') as HTMLElement | null;
    expect(kart).not.toBeNull();
    expect(within(kart!).getByText(/Aylık Aidat/)).toBeInTheDocument();
    expect(within(kart!).getByText(/Servis/)).toBeInTheDocument();
  });
});
