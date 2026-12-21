// apps/web/tests/routes/fees-index.test.tsx
// /fees (Aşama 11 Görev 9) — fatura listesi + üretim + tahsilat, AŞAMANIN
// KALBİ. Kalıp: fees-plans.test.tsx (kapılar: yükleniyor/
// hata — api katmanı importOriginal ile kısmen mock'lanır, feeKeys/mapFeeError
// GERÇEK kalır) + children-list.test.tsx (useInfiniteQuery + filtre + "Daha
// Fazla Yükle" kalıbı AYNEN) + classes-detail.test.tsx (Radix Select/DatePicker
// jsdom polyfilleri, dosya-yerel kopya).
//
// feeKeys.invoices SABİT (`..., null)`) queryKey ile useInfiniteQuery'ye
// verilir (routes/fees/index.tsx dosya başı yorumu — TanStack kuralı: bir
// infinite query'nin tüm sayfaları AYNI key altında birikir) — bu yüzden
// invalidation testleri de HER ZAMAN `feeKeys.invoices('org-1', filters, null)`
// bekler, ham dizi literal YASAK (A10 dersi).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { formatTutar } from '@shared/fees';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ChildRow } from '../../src/features/children/api';
import type { FeePlanRow, InvoiceRow, InvoicePage } from '../../src/features/fees/api';
import type { DashboardStats } from '../../src/features/dashboard/api';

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

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G20 Faz 5A — FeesPage useLocations() tüketiyor (kampüs filtresi + kolon).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// G93-F/B2 — ay filtresi Select'i cari eğitim yılını `useCariYil`den okur
// (classes-list.test.tsx'teki AYNI KANONİK importOriginal kalıbı) — gerçek
// istemciye (organization_settings SELECT) HİÇ GİDİLMEZ, yıl deterministik.
vi.mock('../../src/features/academic-year/use-cari-yil', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/academic-year/use-cari-yil')>()),
  useCariYil: vi.fn(),
}));
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchFeePlans: vi.fn(),
    fetchInvoicesPage: vi.fn(),
    generateInvoices: vi.fn(),
    recordPayment: vi.fn(),
    cancelInvoice: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildrenPage: vi.fn() };
});
// G28 Adım 4 Tur 1 · ZORUNLU — /fees artık tepede özet şeridi için
// dashboard/api'yi tüketiyor (fetchDashboardStats, dashboard.tsx İLE AYNI
// queryKey); bu dosya ÖNCEDEN bu modülü mock'lamıyordu — özet şeridi
// eklenince gerçek istemciye (Supabase) giderdi. classes/children api
// mock'larıyla AYNI importOriginal kalıbı (dashboardKeys GERÇEK kalır).
vi.mock('../../src/features/dashboard/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/dashboard/api')>();
  return { ...actual, fetchDashboardStats: vi.fn() };
});
// G34 takip K1 — `supabase.rpc` sahtelenir (muhasebe dar listesinin RPC'si için
// kurulmuştu; Y4-9b'de o yol kalktı, koruma kalır). K1 fix round 1 (m4, kontrolör bulgusu) — bu dosyanın DİĞER TÜM
// vi.mock'ları (fees/api, classes/api, children/api, dashboard/api yukarıda)
// importOriginal KISMİ-mock kalıbını izliyor; burası da AYNI kalıba
// çevrildi: GERÇEK istemci (köprüsüz testte sabit bağlanamayan adresle kurulur, Y7-7 A2
// — oluşturma anı ağ çağrısı YAPMAZ, tests/lib/
// supabase.test.ts bunu kanıtlar) korunur, yalnız `rpc` ÜZERİNE YAZILIR (own
// property, prototip metodunu GÖLGELER — `.from`/`.auth`/vb. hâlâ GERÇEK
// istemciye bağlı kalır). Diğer TÜM sorgular (fetchInvoicesPage/fetchClasses/
// fetchChildrenPage/vb.) zaten KENDİ modül mock'larından geçtiğinden bu
// değişiklik onları ETKİLEMEZ; ileride mock'lanmamış bir `supabase.from(...)`
// çağrısı sessiz "is not a function" YERİNE görünür bir ağ hatasıyla fail eder.
vi.mock('../../src/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/supabase')>();
  actual.supabase.rpc = vi.fn() as never;
  return actual;
});
// Y4-4 — sayfaya bağlı Ödeme Belgeleri penceresi `useSession` okur (Kaldır görünürlüğü);
// use-profile ile aynı gerekçeyle düz işlev mock'u.
vi.mock('../../src/hooks/use-session', () => ({
  useSession: () => ({ status: 'authenticated', session: { user: { id: 'u-test' } } }),
}));
// G109 T6 — menünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme ve
// window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  feeKeys,
  fetchFeePlans,
  fetchInvoicesPage,
  generateInvoices,
  recordPayment,
  cancelInvoice,
} from '../../src/features/fees/api';
import { fetchClasses } from '../../src/features/classes/api';
import { fetchChildrenPage } from '../../src/features/children/api';
import { fetchDashboardStats } from '../../src/features/dashboard/api';
import { DASHBOARD_METIN } from '../../src/features/dashboard/messages';
import { supabase } from '../../src/lib/supabase';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import { NAV_METIN } from '../../src/components/layout/messages';
import { FEES_METIN } from '../../src/features/fees/messages';
import { OFFICIAL_LETTER_MOUNT } from '../../src/features/official-letter/messages';
import FeesPage from '../../src/routes/fees';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchFeePlans = vi.mocked(fetchFeePlans);
const mockedFetchInvoicesPage = vi.mocked(fetchInvoicesPage);
const mockedGenerateInvoices = vi.mocked(generateInvoices);
const mockedRecordPayment = vi.mocked(recordPayment);
const mockedCancelInvoice = vi.mocked(cancelInvoice);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);
const mockedFetchDashboardStats = vi.mocked(fetchDashboardStats);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

// G20 Faz 5A — varsayılan TEK kampüs (kampusFiltresi → undefined, kampüs
// kolonu/filtresi BU dosyanın konusu DEĞİL).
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
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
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

// generateInvoicesSchema/paymentSchema (@shared/fees) feePlanId/childIds/
// invoiceId'yi `z.string().uuid()` ile doğrular — announcements-new.test.tsx'teki
// AYNI sabit-UUID kalıbı (kısa 'plan-1'/'child-1' gibi id'ler zod'u KIRAR,
// submit sessizce hiç çağrılmaz).
const PLAN_ID_1 = '11111111-1111-4111-8111-111111111111';
const PLAN_ID_2 = '22222222-2222-4222-8222-222222222222';
const CHILD_ID_1 = '33333333-3333-4333-8333-333333333333';
const CHILD_ID_2 = '44444444-4444-4444-8444-444444444444';
const INVOICE_ID_1 = '55555555-5555-4555-8555-555555555555';

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: '3-4 yaş',
    capacity: 15,
    academicYear: '2026-2027',
    shift: 'sabah',
    colorIndex: 1,
    childCount: 10,
    teachers: [],
    ...overrides,
  };
}

function plan(overrides: Partial<FeePlanRow> = {}): FeePlanRow {
  return {
    id: 'plan-1',
    name: 'Tam Gün',
    amount: 5000,
    currency: 'TRY',
    period: 'monthly',
    academicYear: '2026-2027',
    isActive: true,
    ...overrides,
  };
}

function fatura(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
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

function cocuk(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Elif',
    lastName: 'Demir',
    birthDate: '2020-03-15',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    primaryGuardian: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function sayfa(rows: InvoiceRow[], nextCursor: InvoicePage['nextCursor'] = null): InvoicePage {
  return { rows, nextCursor };
}

// G28 Adım 4 Tur 1 — özet şeridinin verisi (dashboard.tsx'in DashboardStats'ı
// İLE AYNI şekil, o dosyanın kendi test dosyasındaki builder'a paralel).
function dashboardStats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    activeChildren: 0,
    classCount: 0,
    staffCount: 0,
    todayPresent: 0,
    todayAbsent: 0,
    todayLate: 0,
    todayExcused: 0,
    todayReports: 0,
    classesWithoutReportToday: 0,
    overdueInvoices: 0,
    monthCollected: 0,
    ...overrides,
  };
}

const BOS_FILTRE = { status: null, classId: null, month: null };

function renderPage(queryClient = createQueryClient(), giris = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <FeesPage /> },
      { path: '/fees/plans', element: <p>Planlar Sayfası</p> },
    ],
    { initialEntries: [giris] },
  );
  return { ...render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ), router };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  // G28 Adım 4 Tur 1 — varsayılan (çoğu test özet şeridini hiç kontrol
  // etmiyor, yalnız query'nin GERÇEK istemciye gitmemesi gerekiyor).
  mockedFetchDashboardStats.mockResolvedValue(dashboardStats());
  // G93-F/B2 — ay filtresi Select'inin seçenekleri deterministik: cari
  // eğitim yılı sabit '2026-2027' (Eylül 2026 — Ağustos 2027).
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: false });
});

describe('FeesPage — kapılar', () => {
  it('fatura sorgusu hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: FEES_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    await user.click(tekrarDene);

    await screen.findByText('Elif Demir');
  });
});

describe('FeesPage — satır render', () => {
  it('çocuk adı + ClassBadge + plan + vade dd.MM.yyyy + tutar + kalan (>0) + FeeStatusBadge render eder', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler', colorIndex: 1 })]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({
          id: 'inv-1',
          childFirstName: 'Elif',
          childLastName: 'Demir',
          classId: 'class-1',
          feePlanName: 'Tam Gün',
          dueDate: '2026-08-01',
          amount: 5000,
          paidTotal: 1500.5,
          status: 'partial',
        }),
      ]),
    );
    renderPage();

    await screen.findByText('Elif Demir');
    // Y4-9b — muhasebe seçeneği (4. parametre) kalktı: sorgu yalnız süzgeç, imleç ve kampüsle çağrılır.
    expect(mockedFetchInvoicesPage).toHaveBeenCalledWith('org-1', BOS_FILTRE, null, undefined);
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText('Tam Gün')).toBeInTheDocument();
    expect(screen.getByText('01.08.2026')).toBeInTheDocument();
    expect(screen.getByText(formatTutar(5000))).toBeInTheDocument();
    expect(screen.getByText(formatTutar(3499.5))).toBeInTheDocument();
    expect(screen.getByText('Kısmi')).toBeInTheDocument();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması FEES_METIN.faturalar.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir' })]));
    renderPage();

    expect(await screen.findByText(FEES_METIN.faturalar.aciklama)).toBeInTheDocument();
  });

  it('kalan sıfırsa gösterilmez; plan yoksa "—"; sınıf yoksa ClassBadge YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({
          id: 'inv-2',
          childFirstName: 'Can',
          childLastName: 'Yılmaz',
          classId: null,
          feePlanName: null,
          amount: 3000,
          paidTotal: 3000,
          status: 'paid',
        }),
      ]),
    );
    renderPage();

    await screen.findByText('Can Yılmaz');
    const satirlar = screen.getAllByRole('row');
    const hucreler = within(satirlar[1]).getAllByRole('cell');
    expect(hucreler[1]).toHaveTextContent('—'); // plan
    expect(hucreler[4]).toHaveTextContent(''); // kalan
    expect(screen.getByText('Ödendi')).toBeInTheDocument();
  });

  it('5 durumun tümü doğru FeeStatusBadge etiketiyle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({ id: 'inv-1', childFirstName: 'A', childLastName: 'A', status: 'pending' }),
        fatura({ id: 'inv-2', childFirstName: 'B', childLastName: 'B', status: 'partial' }),
        fatura({ id: 'inv-3', childFirstName: 'C', childLastName: 'C', status: 'paid' }),
        fatura({ id: 'inv-4', childFirstName: 'D', childLastName: 'D', status: 'overdue' }),
        fatura({ id: 'inv-5', childFirstName: 'E', childLastName: 'E', status: 'cancelled' }),
      ]),
    );
    renderPage();

    await screen.findByText('A A');
    // satirlar[5] (inv-5, cancelled) — 'İptal' badge metni AYNI ZAMANDA
    // pending satırındaki (inv-1) "İptal" aksiyon butonuyla ÇAKIŞIR (ikisi de
    // brief AYNEN "İptal"), bu yüzden badge assert'i cancelled satırına
    // SCOPE'lanır (satirlar[1]'in aksiyon butonuyla karışmasın).
    const satirlar = screen.getAllByRole('row');
    expect(within(satirlar[1]).getByText('Beklemede')).toBeInTheDocument();
    expect(within(satirlar[2]).getByText('Kısmi')).toBeInTheDocument();
    expect(within(satirlar[3]).getByText('Ödendi')).toBeInTheDocument();
    expect(within(satirlar[4]).getByText('Gecikmiş')).toBeInTheDocument();
    expect(within(satirlar[5]).getByText('İptal')).toBeInTheDocument();
  });

  // G89-B — "Kalemli" accent pill (kategori/kimlik etiketi — Badge semantic
  // tone ALMAZ, KampusRozeti kalıbı).
  it('kalemler VARSA "Kalemli" pill görünür; NEGATİF: kalemsiz satırda pill YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({
          id: 'inv-1',
          childFirstName: 'Elif',
          childLastName: 'Demir',
          kalemler: [{ sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }],
        }),
        fatura({ id: 'inv-2', childFirstName: 'Can', childLastName: 'Yılmaz', kalemler: undefined }),
      ]),
    );
    renderPage();

    const satirElif = (await screen.findByText('Elif Demir')).closest('tr');
    const satirCan = screen.getByText('Can Yılmaz').closest('tr');
    if (!satirElif || !satirCan) throw new Error('satır bulunamadı');
    expect(within(satirElif).getByText(FEES_METIN.kalemliPill)).toBeInTheDocument();
    expect(within(satirCan).queryByText(FEES_METIN.kalemliPill)).not.toBeInTheDocument();
  });
});

// G89-B — "Kalemleri düzenle" satır eylemi. KOŞUL TAM OLARAK
// status==='pending' && paidTotal===0 (spec K11-b, ADIM 5); alt-durumlar
// TAM SAYFA render'ından sınanır.
describe('FeesPage — Kalemleri düzenle (G89-B)', () => {
  it('pending + paidTotal=0 (owner) → buton VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'pending', paidTotal: 0 })]),
    );
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    expect(within(satir).getByRole('button', { name: FEES_METIN.kalemDialog.eylemAria('Elif Demir') })).toBeInTheDocument();
  });

  // NEGATİF — paidTotal>0 (kısmi ödeme almış pending fatura).
  it('NEGATİF: pending ama paidTotal>0 → buton YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'pending', paidTotal: 1000 })]),
    );
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    expect(within(satir).queryByRole('button', { name: FEES_METIN.kalemDialog.eylemAria('Elif Demir') })).not.toBeInTheDocument();
  });

  // NEGATİF — pending DIŞI bir durum (paidTotal=0 olsa da).
  it('NEGATİF: partial durumda buton YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'partial', paidTotal: 0 })]),
    );
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    expect(within(satir).queryByRole('button', { name: FEES_METIN.kalemDialog.eylemAria('Elif Demir') })).not.toBeInTheDocument();
  });
});

// Y4-4 — aidat satırındaki ataş simgeli "Belge ekle" düğmesi ve Ödeme Belgeleri penceresi.
describe('FeesPage — Belge ekle (Y4-4)', () => {
  it('ödenmiş satırda da düğme VAR (title "Belge ekle"); tıklayınca "Ödeme Belgeleri" penceresi açılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'paid', paidTotal: 5000 })]),
    );
    const sorgu = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn() };
    for (const m of Object.values(sorgu)) m.mockReturnValue(sorgu);
    sorgu.order.mockResolvedValue({ data: [], error: null });
    const fromSpy = vi.spyOn(supabase, 'from').mockReturnValue(sorgu as never);
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    const dugme = within(satir).getByRole('button', { name: FEES_METIN.belgeler.eylemAria('Elif Demir') });
    expect(dugme).toHaveAttribute('title', FEES_METIN.belgeler.eylem);

    await userEvent.click(dugme);
    const pencere = await screen.findByRole('dialog', { name: FEES_METIN.belgeler.baslik });
    expect(await within(pencere).findByText(FEES_METIN.belgeler.bos)).toBeInTheDocument();
    expect(fromSpy).toHaveBeenCalledWith('payment_receipts');
    expect(sorgu.eq).toHaveBeenCalledWith('invoice_id', 'inv-1');
    fromSpy.mockRestore();
  });

  it('NEGATİF: iptal edilmiş faturada satır düğmesi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'cancelled' })]),
    );
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    expect(
      within(satir).queryByRole('button', { name: FEES_METIN.belgeler.eylemAria('Elif Demir') }),
    ).not.toBeInTheDocument();
  });
});

// G98 A1 — "… için resmî yazı hazırla" satır eylemi.
describe('FeesPage — Resmî yazı düğmesi (G98 A1)', () => {
  it('owner → satırda Resmî yazı düğmesi VAR (pozitif koruma)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir' })]),
    );
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    expect(
      within(satir).getByRole('button', { name: OFFICIAL_LETTER_MOUNT.satirAria('Elif Demir') }),
    ).toBeInTheDocument();
  });
});

// G28 Adım 4 Tur 1 — YENİ: tepedeki özet şeridi.
describe('FeesPage — özet şeridi', () => {
  it('Geciken Fatura (ADET) + Bu Ay Tahsilat (₺) gösterir; aksiyona tıklayınca durum filtresi overdue\'ya geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchDashboardStats.mockResolvedValue(dashboardStats({ overdueInvoices: 3, monthCollected: 12500 }));
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(DASHBOARD_METIN.aidat.gecikenFatura)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.aidat.buAyTahsilat)).toBeInTheDocument();
    // overdueInvoices ADETTİR — formatTutar'DAN GEÇMEZ, düz "3" render edilir.
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(formatTutar(12500))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.seritOzeti.gecikenleriGoster }));

    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: 'overdue', classId: null, month: null },
        null,
        undefined,
      ),
    );
  });
});

describe('FeesPage — boş durum', () => {
  it('"Henüz fatura yok" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(FEES_METIN.faturalar.bos.baslik)).toBeInTheDocument();
  });
});

describe('FeesPage — filtreler', () => {
  it('durum filtresi değişince yeni fetchInvoicesPage çağrısı (sıfırdan sayfa)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    const trigger = await screen.findByRole('combobox', { name: FEES_METIN.faturalar.filtre.durum });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ödendi' }));

    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: 'paid', classId: null, month: null },
        null,
        undefined,
      ),
    );
  });

  it('sınıf filtresi değişince yeni fetchInvoicesPage çağrısı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    const trigger = await screen.findByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: null, classId: 'class-2', month: null },
        null,
        undefined,
      ),
    );
  });

  // G93-F/B2 — ay filtresi artık `Input type="month"` DEĞİL, cari eğitim
  // yılının 12 ayını listeleyen bir `Select` (Eylül 2026 — Ağustos 2027,
  // beforeEach'te `useCariYil` '2026-2027'ye sabitlendi).
  it('ay filtresi değişince yeni fetchInvoicesPage çağrısı (Select — "Eki 2026" → \'2026-10\')', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    const trigger = await screen.findByRole('combobox', { name: FEES_METIN.faturalar.filtre.ay });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Eki 2026' }));

    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: null, classId: null, month: '2026-10' },
        null,
        undefined,
      ),
    );
  });

  it('"Tüm aylar" seçilince month null olur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    // `createQueryClient()`in 30 sn'lik varsayılan `staleTime`i, ay filtresi
    // 'Eki 2026' → 'Tüm aylar'a dönerken AYNI queryKey'e (mount anındaki
    // month:null) döndüğü için önbellekten karşılanır ve `fetchInvoicesPage`
    // İKİNCİ kez ÇAĞRILMAZ (React Query'nin doğru davranışı) — bu test
    // yalnız FİLTRE DURUMUNU (Select'in gösterdiği değeri) doğrular, ağ
    // çağrısı sayısını DEĞİL.
    renderPage(new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } }));

    await screen.findByText('Elif Demir');
    const trigger = await screen.findByRole('combobox', { name: FEES_METIN.faturalar.filtre.ay });
    await user.click(trigger);
    const listbox1 = await screen.findByRole('listbox');
    await user.click(within(listbox1).getByRole('option', { name: 'Eki 2026' }));
    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: null, classId: null, month: '2026-10' },
        null,
        undefined,
      ),
    );
    // Radix Select'in kapanan listbox'ı DOM'dan tamamen ayrılana kadar
    // beklenir — aksi halde ikinci açılış eski (etkileşimsiz) düğümü bulabilir.
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

    await user.click(trigger);
    const listbox2 = await screen.findByRole('listbox');
    await user.click(within(listbox2).getByRole('option', { name: FEES_METIN.faturalar.filtre.ayTumu }));

    await waitFor(() =>
      expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
        'org-1',
        { status: null, classId: null, month: null },
        null,
        undefined,
      ),
    );
  });

  // E-3 (G93 devir) — filtre şeridi düz Ctrl+P'de basılmaz.
  it('filtre şeridi data-print-hidden taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    renderPage();

    await screen.findByText('Elif Demir');
    const trigger = screen.getByRole('combobox', { name: FEES_METIN.faturalar.filtre.ay });
    expect(trigger.closest('[data-print-hidden]')).not.toBeNull();
  });
});

describe('FeesPage — Daha Fazla Yükle', () => {
  it('tıklanınca fetchNextPage ÖNCEKİ cursor ile çağrılır, yeni satırlar eklenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const cursor = { dueDate: '2026-08-01', id: 'inv-1' };
    mockedFetchInvoicesPage.mockResolvedValueOnce(sayfa([fatura()], cursor));
    mockedFetchInvoicesPage.mockResolvedValueOnce(
      sayfa([fatura({ id: 'inv-2', childFirstName: 'Can', childLastName: 'Yılmaz' })], null),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    const dahaFazla = screen.getByRole('button', { name: FEES_METIN.faturalar.dahaFazlaYukle });
    await user.click(dahaFazla);

    await screen.findByText('Can Yılmaz');
    expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
      'org-1',
      BOS_FILTRE,
      cursor,
      undefined,
    );
    expect(screen.queryByRole('button', { name: FEES_METIN.faturalar.dahaFazlaYukle })).not.toBeInTheDocument();
  });
});

describe('FeesPage — PageHeader aksiyonları', () => {
  // K-G113-15 — "Planlar" başlık eylemi kaldırıldı: G113 T8'de aynı ad ve aynı hedefle iki bağlantı
  // vardı (başlık eylemi ve "Aidatlar sekmeleri" satırındaki sekme). Artık tek bağlantı sekme
  // satırındadır; iddia aynı adlı bağlantıların sayısını, yerini ve hedefini ölçer.
  it('"Planlar" linki /fees/plans\'e gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    const sekmeSatiri = screen.getByRole('navigation', { name: 'Aidatlar sekmeleri' });
    const baglantilar = screen.getAllByRole('link', { name: NAV_METIN.sekme.planlar });
    expect(baglantilar).toHaveLength(1);
    expect(sekmeSatiri.contains(baglantilar[0])).toBe(true);
    expect(baglantilar[0]).toHaveAttribute('href', '/fees/plans');
  });
});

describe('FeesPage — Fatura Üret dialog', () => {
  const SABIT_TARIH = new Date(2026, 6, 15); // 15 Temmuz 2026 Çarşamba

  afterEach(() => {
    vi.useRealTimers();
  });

  it('plan Select yalnız aktifleri listeler; sınıf → çocuk checkbox listesi + tümünü seç; submit generateInvoices TAM-OBJE payload + başarı toast + invalidation SPY', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([
      plan({ id: PLAN_ID_1, name: 'Tam Gün', isActive: true }),
      plan({ id: PLAN_ID_2, name: 'Pasif Plan', isActive: false }),
    ]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [
        cocuk({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Demir' }),
        cocuk({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Yılmaz' }),
      ],
      nextCursor: null,
    });
    mockedGenerateInvoices.mockResolvedValue({ created: 2, skipped: 1 });
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.uretDialog.baslik }));

    const dialog = await screen.findByRole('dialog');
    // FormField `required` — erişilebilir ad sr-only "(zorunlu)" eki alır
    // (components/ui/label.tsx), bu yüzden regex ile eşleşiyoruz (settings-
    // members.test.tsx'teki AYNI kalıp).
    const planTetik = within(dialog).getByRole('combobox', {
      name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
    });
    await user.click(planTetik);
    const planListbox = await screen.findByRole('listbox');
    expect(within(planListbox).getByRole('option', { name: 'Tam Gün' })).toBeInTheDocument();
    expect(within(planListbox).queryByRole('option', { name: 'Pasif Plan' })).not.toBeInTheDocument();
    await user.click(within(planListbox).getByRole('option', { name: 'Tam Gün' }));

    const tarihTetik = within(dialog).getByLabelText(FEES_METIN.faturalar.uretDialog.alanlar.dueDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    const sinifTetik = within(dialog).getByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(sinifTetik);
    const sinifListbox = await screen.findByRole('listbox');
    await user.click(within(sinifListbox).getByRole('option', { name: 'Kelebekler' }));

    await screen.findByRole('checkbox', { name: 'Elif Demir' });
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith(
      'org-1',
      { search: '', classId: 'class-1', status: null },
      null,
    );

    await user.click(within(dialog).getByRole('checkbox', { name: FEES_METIN.faturalar.uretDialog.tumunuSec }));
    expect(within(dialog).getByRole('checkbox', { name: 'Elif Demir' })).toHaveAttribute('data-state', 'checked');
    expect(within(dialog).getByRole('checkbox', { name: 'Can Yılmaz' })).toHaveAttribute('data-state', 'checked');

    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret }));

    await waitFor(() =>
      expect(mockedGenerateInvoices).toHaveBeenCalledWith('org-1', {
        feePlanId: PLAN_ID_1,
        dueDate: '2026-07-20',
        childIds: [CHILD_ID_1, CHILD_ID_2],
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.invoices('org-1', BOS_FILTRE, null) });
    await screen.findByText('2 fatura oluşturuldu, 1 tanesi zaten vardı.');
  });

  // İnceleme bulgusu (Görev 9, Bulgu 1) — üstteki test yalnız "tümünü seç"
  // yolunu kanıtlıyordu; GERÇEK kısmi-seçim (yalnız TEK çocuk işaretli, diğerine
  // dokunulmadı) payload'a doğru yansımıyor olabilirdi (ör. field.value her
  // zaman TÜM görünen id'leri gönderiyor olsaydı bu senaryo yakalardı).
  it('yalnız TEK çocuk işaretlenirse (tümünü seç KULLANILMADAN) generateInvoices childIds yalnız o çocuğu içerir', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([plan({ id: PLAN_ID_1, name: 'Tam Gün', isActive: true })]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [
        cocuk({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Demir' }),
        cocuk({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Yılmaz' }),
      ],
      nextCursor: null,
    });
    mockedGenerateInvoices.mockResolvedValue({ created: 1, skipped: 0 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.uretDialog.baslik }));

    const dialog = await screen.findByRole('dialog');
    const planTetik = within(dialog).getByRole('combobox', {
      name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
    });
    await user.click(planTetik);
    const planListbox = await screen.findByRole('listbox');
    await user.click(within(planListbox).getByRole('option', { name: 'Tam Gün' }));

    const tarihTetik = within(dialog).getByLabelText(FEES_METIN.faturalar.uretDialog.alanlar.dueDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    const sinifTetik = within(dialog).getByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(sinifTetik);
    const sinifListbox = await screen.findByRole('listbox');
    await user.click(within(sinifListbox).getByRole('option', { name: 'Kelebekler' }));

    // Yalnız "Can Yılmaz" işaretlenir — "Elif Demir"e VE "tümünü seç"e HİÇ
    // dokunulmaz.
    await user.click(within(dialog).getByRole('checkbox', { name: 'Can Yılmaz' }));
    expect(within(dialog).getByRole('checkbox', { name: 'Can Yılmaz' })).toHaveAttribute('data-state', 'checked');
    expect(within(dialog).getByRole('checkbox', { name: 'Elif Demir' })).toHaveAttribute('data-state', 'unchecked');
    expect(within(dialog).getByRole('checkbox', { name: FEES_METIN.faturalar.uretDialog.tumunuSec })).toHaveAttribute(
      'data-state',
      'unchecked',
    );

    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret }));

    await waitFor(() =>
      expect(mockedGenerateInvoices).toHaveBeenCalledWith('org-1', {
        feePlanId: PLAN_ID_1,
        dueDate: '2026-07-20',
        childIds: [CHILD_ID_2],
      }),
    );
  });

  // İkinci senaryo — "tümünü seç" ile ikisi de işaretlenip SONRA biri
  // kaldırılırsa (işaretle→kaldır yolu) childIds yalnız KALAN çocuğu
  // içermeli — field.value'nun çıkarma (filter) dalını da kilitler.
  it('tümünü seç ile ikisi işaretlenip biri kaldırılırsa generateInvoices childIds yalnız kalan çocuğu içerir', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([plan({ id: PLAN_ID_1, name: 'Tam Gün', isActive: true })]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [
        cocuk({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Demir' }),
        cocuk({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Yılmaz' }),
      ],
      nextCursor: null,
    });
    mockedGenerateInvoices.mockResolvedValue({ created: 1, skipped: 0 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.uretDialog.baslik }));

    const dialog = await screen.findByRole('dialog');
    const planTetik = within(dialog).getByRole('combobox', {
      name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
    });
    await user.click(planTetik);
    const planListbox = await screen.findByRole('listbox');
    await user.click(within(planListbox).getByRole('option', { name: 'Tam Gün' }));

    const tarihTetik = within(dialog).getByLabelText(FEES_METIN.faturalar.uretDialog.alanlar.dueDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    const sinifTetik = within(dialog).getByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(sinifTetik);
    const sinifListbox = await screen.findByRole('listbox');
    await user.click(within(sinifListbox).getByRole('option', { name: 'Kelebekler' }));

    await user.click(within(dialog).getByRole('checkbox', { name: FEES_METIN.faturalar.uretDialog.tumunuSec }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Elif Demir' })); // kaldır

    expect(within(dialog).getByRole('checkbox', { name: 'Elif Demir' })).toHaveAttribute('data-state', 'unchecked');
    expect(within(dialog).getByRole('checkbox', { name: 'Can Yılmaz' })).toHaveAttribute('data-state', 'checked');

    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret }));

    await waitFor(() =>
      expect(mockedGenerateInvoices).toHaveBeenCalledWith('org-1', {
        feePlanId: PLAN_ID_1,
        dueDate: '2026-07-20',
        childIds: [CHILD_ID_2],
      }),
    );
  });

  // G89-B — "Önizleme" adımı (K11-b). generateInvoices `{...values, dryRun:
  // true}` ile çağrılır — ÜRETİM (dryRun'sız) çağrısından TAMAMEN AYRI bir
  // mock dönüşü (`{satirlar}` — K3 şekli).
  it('"Onizle" -> generateInvoices {...values, dryRun:true} cagirilir; tablo taban/indirim/ek/toplam gosterir; mevcut:true -> "Zaten var"', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([plan({ id: PLAN_ID_1, name: 'Tam Gün', isActive: true })]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [
        cocuk({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Demir' }),
        cocuk({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Yılmaz' }),
      ],
      nextCursor: null,
    });
    // `generateInvoices` aşırı yüklemesinin (features/fees/api.ts) `ReturnType`
    // çıkarımı yalnız SON imzayı ({created,skipped}) görür — dry_run dönüşünü
    // mock'lamak `as never` gerektirir.
    mockedGenerateInvoices.mockResolvedValue({
      satirlar: [
        {
          childId: CHILD_ID_1,
          taban: 5000,
          kalemler: [{ sira: 1, tur: 'indirim', ad: '%10 Indirim', tutar: 500 }],
          toplam: 4500,
          mevcut: false,
        },
        { childId: CHILD_ID_2, taban: 5000, kalemler: [], toplam: 5000, mevcut: true },
      ],
    } as never);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.uretDialog.baslik }));

    const dialog = await screen.findByRole('dialog');
    const planTetik = within(dialog).getByRole('combobox', {
      name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
    });
    await user.click(planTetik);
    const planListbox = await screen.findByRole('listbox');
    await user.click(within(planListbox).getByRole('option', { name: 'Tam Gün' }));

    const tarihTetik = within(dialog).getByLabelText(FEES_METIN.faturalar.uretDialog.alanlar.dueDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    const sinifTetik = within(dialog).getByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(sinifTetik);
    const sinifListbox = await screen.findByRole('listbox');
    await user.click(within(sinifListbox).getByRole('option', { name: 'Kelebekler' }));

    await screen.findByRole('checkbox', { name: 'Elif Demir' });
    await user.click(within(dialog).getByRole('checkbox', { name: FEES_METIN.faturalar.uretDialog.tumunuSec }));

    // Önizle butonu üç alan doluyken etkin.
    const onizleButonu = within(dialog).getByRole('button', { name: FEES_METIN.onizleme.onizle });
    expect(onizleButonu).toBeEnabled();
    await user.click(onizleButonu);

    await waitFor(() =>
      expect(mockedGenerateInvoices).toHaveBeenCalledWith('org-1', {
        feePlanId: PLAN_ID_1,
        dueDate: '2026-07-20',
        childIds: [CHILD_ID_1, CHILD_ID_2],
        dryRun: true,
      }),
    );

    await within(dialog).findByText(FEES_METIN.onizleme.mevcut);
    expect(within(dialog).getByText(formatTutar(500))).toBeInTheDocument(); // indirim toplami
    expect(within(dialog).getByText(formatTutar(4500))).toBeInTheDocument(); // satir toplami

    // "Uret" TAM-OBJE payload'i onizlemeden ETKILENMEZ — hala 3 anahtar,
    // dryRun EKLENMEZ (mevcut testlerdeki TAM-OBJE bekcisiyle AYNI ilke).
    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret }));
    await waitFor(() =>
      expect(mockedGenerateInvoices).toHaveBeenLastCalledWith('org-1', {
        feePlanId: PLAN_ID_1,
        dueDate: '2026-07-20',
        childIds: [CHILD_ID_1, CHILD_ID_2],
      }),
    );
  });

  // NEGATIF (KILIT) — onizlemede toplam<0 satir varsa "Uret" disabled +
  // UyariKutusu gorunur.
  it('NEGATIF: onizlemede toplam<0 satir varsa "Uret" disabled + uyari kutusu gorunur', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([plan({ id: PLAN_ID_1, name: 'Tam Gün', isActive: true })]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [cocuk({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Demir' })],
      nextCursor: null,
    });
    mockedGenerateInvoices.mockResolvedValue({
      satirlar: [
        {
          childId: CHILD_ID_1,
          taban: 500,
          kalemler: [{ sira: 1, tur: 'indirim', ad: 'Buyuk Indirim', tutar: 700 }],
          toplam: -200,
          mevcut: false,
        },
      ],
    } as never);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.faturalar.uretDialog.baslik }));

    const dialog = await screen.findByRole('dialog');
    const planTetik = within(dialog).getByRole('combobox', {
      name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
    });
    await user.click(planTetik);
    const planListbox = await screen.findByRole('listbox');
    await user.click(within(planListbox).getByRole('option', { name: 'Tam Gün' }));

    const tarihTetik = within(dialog).getByLabelText(FEES_METIN.faturalar.uretDialog.alanlar.dueDate.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    const sinifTetik = within(dialog).getByRole('combobox', { name: FEES_METIN.faturalar.filtre.sinif });
    await user.click(sinifTetik);
    const sinifListbox = await screen.findByRole('listbox');
    await user.click(within(sinifListbox).getByRole('option', { name: 'Kelebekler' }));

    await user.click(within(dialog).getByRole('checkbox', { name: 'Elif Demir' }));

    // Uret ONCE (onizlemesiz) etkin — kilit yalniz onizleme SONRASI negatif
    // satir varsa devreye girer.
    expect(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret })).toBeEnabled();

    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.onizleme.onizle }));
    await within(dialog).findByText(FEES_METIN.onizleme.eksiTutar);

    expect(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.uretDialog.uret })).toBeDisabled();
    expect(within(dialog).getByText(FEES_METIN.onizleme.negatifUyari.baslik)).toBeInTheDocument();
    expect(mockedGenerateInvoices).toHaveBeenCalledTimes(1); // yalniz dry_run cagrisi — Uret hic TETIKLENMEDI
  });
});

describe('FeesPage — Tahsilat Gir Sheet', () => {
  const SABIT_TARIH = new Date(2026, 6, 15);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fatura özeti (tutar/ödenen/kalan) gösterir; submit recordPayment TAM-OBJE payload çağırır; başarı toast durum etiketiyle; invalidation SPY', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' })]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: INVOICE_ID_1, amount: 5000, paidTotal: 1000, status: 'partial' })]),
    );
    mockedRecordPayment.mockResolvedValue('paid');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    await user.click(within(satir).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.baslik }));

    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(formatTutar(5000))).toBeInTheDocument();
    expect(within(sheet).getByText(formatTutar(1000))).toBeInTheDocument();
    expect(within(sheet).getByText(formatTutar(4000))).toBeInTheDocument();

    await user.type(
      within(sheet).getByLabelText(FEES_METIN.faturalar.tahsilat.alanlar.amount.etiket, { exact: false }),
      '4000',
    );

    const tarihTetik = within(sheet).getByLabelText(FEES_METIN.faturalar.tahsilat.alanlar.paidAt.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /15 Temmuz 2026 Çarşamba/ }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.click(within(sheet).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.kaydet }));

    await waitFor(() =>
      expect(mockedRecordPayment).toHaveBeenCalledWith('org-1', {
        invoiceId: INVOICE_ID_1,
        amount: 4000,
        paidAt: '2026-07-15',
        method: 'cash',
        note: null,
        receivedByName: null,
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.invoices('org-1', BOS_FILTRE, null) });
    await screen.findByText('Tahsilat girildi — durum: Ödendi');
  });

  it('cancelled/paid faturalarda "Tahsilat Gir" devre dışı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({ id: 'inv-1', childFirstName: 'A', childLastName: 'A', status: 'cancelled' }),
        fatura({ id: 'inv-2', childFirstName: 'B', childLastName: 'B', status: 'paid' }),
      ]),
    );
    renderPage();

    await screen.findByText('A A');
    const satirlar = screen.getAllByRole('row');
    expect(within(satirlar[1]).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.baslik })).toBeDisabled();
    expect(within(satirlar[2]).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.baslik })).toBeDisabled();
  });

  it('tutar_asimi hatasında mapFeeError mesajı toast olarak gösterilir', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([fatura({ id: INVOICE_ID_1, amount: 5000, paidTotal: 1000, status: 'partial' })]),
    );
    mockedRecordPayment.mockRejectedValue(new Error('tutar_asimi'));
    const user = userEvent.setup();
    renderPage();

    const satir = (await screen.findByText('Elif Demir')).closest('tr');
    if (!satir) throw new Error('satır bulunamadı');
    await user.click(within(satir).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.baslik }));

    const sheet = await screen.findByRole('dialog');
    await user.type(
      within(sheet).getByLabelText(FEES_METIN.faturalar.tahsilat.alanlar.amount.etiket, { exact: false }),
      '9999999',
    );
    const tarihTetik = within(sheet).getByLabelText(FEES_METIN.faturalar.tahsilat.alanlar.paidAt.etiket, {
      exact: false,
    });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /15 Temmuz 2026 Çarşamba/ }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.click(within(sheet).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.kaydet }));

    await screen.findByText(FEES_METIN.hatalar.tutar_asimi);
  });
});

describe('FeesPage — iptal akışı', () => {
  it('yalnız pending satırında "İptal" görünür; onay → cancelInvoice çağrılır + başarı toast + invalidation SPY', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(
      sayfa([
        fatura({ id: 'inv-1', childFirstName: 'Elif', childLastName: 'Demir', status: 'pending' }),
        fatura({ id: 'inv-2', childFirstName: 'Can', childLastName: 'Yılmaz', status: 'partial' }),
      ]),
    );
    mockedCancelInvoice.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    const satir1 = (await screen.findByText('Elif Demir')).closest('tr');
    const satir2 = screen.getByText('Can Yılmaz').closest('tr');
    if (!satir1 || !satir2) throw new Error('satır bulunamadı');
    expect(within(satir1).getByRole('button', { name: FEES_METIN.faturalar.iptal })).toBeInTheDocument();
    expect(within(satir2).queryByRole('button', { name: FEES_METIN.faturalar.iptal })).not.toBeInTheDocument();

    await user.click(within(satir1).getByRole('button', { name: FEES_METIN.faturalar.iptal }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(FEES_METIN.faturalar.iptalOnay.baslik)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.faturalar.iptalOnay.onayla }));

    await waitFor(() => expect(mockedCancelInvoice).toHaveBeenCalledWith('org-1', 'inv-1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.invoices('org-1', BOS_FILTRE, null) });
    await screen.findByText(FEES_METIN.faturalar.iptalOnay.basarili);
  });
});

// G20 Faz 5A — kampüs filtresi + kolon.
describe('FeesPage — kampüs filtresi ve kolonu', () => {
  it('tek kampüslü okulda "Kampüs" kolonu GÖSTERİLMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(locationValue({ activeLocationId: 'loc-1' }));
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura({ locationId: 'loc-1' })]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByText(FEES_METIN.faturalar.kolonlar.kampus)).not.toBeInTheDocument();
    expect(mockedFetchInvoicesPage).toHaveBeenLastCalledWith(
      'org-1',
      BOS_FILTRE,
      null,
      'loc-1',
    );
  });

  it('2+ kampüslü + "Tüm kampüsler" seçiliyken "Kampüs" kolonu ve kampüs adı pill\'i GÖSTERİLİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: 'loc-1', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: 'loc-2', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura({ locationId: 'loc-2' })]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(FEES_METIN.faturalar.kolonlar.kampus)).toBeInTheDocument();
    expect(screen.getByText('Bahçelievler Kampüs')).toBeInTheDocument();
  });
});

// G109 T6 — başlıktaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Tanım ve sütun ayrıntıları
// tests/features/fees-disa-aktarim.test.ts'te; burada yalnız ekran bağlantısı sınanır.
describe('FeesPage — Dışa aktar menüsü (G109)', () => {
  it('dolu listede menü tetiği başlık eylemlerinde ve etkindir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    renderPage();

    await screen.findByText('Elif Demir');
    const tetik = await screen.findByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    expect(tetik.closest('[data-print-hidden]')).not.toBeNull();
  });

  it('boş listede tetik pasiftir ve nedeni title olarak taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    renderPage();

    await screen.findByText(FEES_METIN.faturalar.bos.baslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
  });

  it('Excel öğesi xlsxIndir\'i aidat tanımıyla çağırır: dosya adı, sayfa adı ve kampüssüz 9 sütun başlığı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([fatura()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(await screen.findByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    const opts = vi.mocked(xlsxIndir).mock.calls[0][0];
    const k = FEES_METIN.disaAktar.kolonlar;
    expect(opts.dosyaAdiGovdesi).toBe('aidat-listesi');
    expect(opts.sayfaAdi).toBe('Aidat Listesi');
    expect(opts.kolonlar.map((kolon) => kolon.baslik)).toEqual([
      k.ogrenci,
      k.sinif,
      k.plan,
      k.vadeTarihi,
      k.tutar,
      k.odenen,
      k.kalan,
      k.durum,
      k.not,
    ]);
    expect(opts.satirlar).toHaveLength(1);
  });
});

// G111 — "Yeni" hızlı eylem menüsünün Fatura Üret öğesi `/fees?ekle=1` adresine gider
// (components/layout/hizli-eylemler-katalog.ts). Okuyucu routes/staff/index.tsx G93-F-2 `?ekle=1`
// kalıbıyla AYNI: "Fatura Üret" diyaloğunu kendiliğinden
// açar; parametre replace ile silinir. Bu dosyanın test yönlendiricisi sayfayı '/' yoluna
// bağlar, bu yüzden giriş adresi '/?ekle=1' olur. Diyaloğun plan sorgusu yalnız açıkken çalışır
// (enabled: open), plan listesi bu yüzden mock'lanır.
describe('FeesPage — ?ekle=1 derin bağlantısı (G111)', () => {
  it('owner: ?ekle=1 Fatura Üret diyaloğunu açar VE parametre replace ile silinir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchInvoicesPage.mockResolvedValue(sayfa([]));
    mockedFetchFeePlans.mockResolvedValue([plan({ id: PLAN_ID_1, isActive: true })]);
    const { router } = renderPage(undefined, '/?ekle=1');

    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByRole('combobox', {
        name: new RegExp(FEES_METIN.faturalar.uretDialog.alanlar.feePlanId.etiket),
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });
});
