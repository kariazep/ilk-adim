// apps/web/tests/routes/finance-analytics.test.tsx
// /finance/analytics (Aşama 16 Dalga 4 operasyon Görev 10) — AidatPanel
// analytics sekmesi klonu (fees/index.tsx İLE AYNI kalıp). Durumlar (§10.3)
// + istatistik hesap gösterimi (4 stat kartı, net koşullu tone) + grafik
// bölümlerinin ÇÖKMEDEN render olması (recharts jsdom uyumu) + gider ekle
// (payload) + gider sil (ConfirmDialog + gecersiz_durum onError invalidate,
// D3 final-fix kalıbı).
//
// G99 Koşu C — ekran artık başlıkta DÖNEM SEÇİCİ (donem-secici), gruplu KALEM
// SEÇİCİ + belge dosyası alanı taşıyan formlar, satır EYLEM MENÜSÜ (Düzenle /
// Kopyala / Sil) ve defter SÜZGECİ (defter-filtre) taşır: fetchFinanceItems ve
// dosya API'leri (uploadFinanceDocument/deleteFinanceFile/signFinanceFileView)
// mock'lanır, useCariYil sabit bir okul yılı döndürür (mock'lanmazsa gerçek
// supabase istemcisine düşer ve sayfa iskelette kalır). Form tarafı (kalem
// seçici, belge alanı) ayrı bileşenlerdir; bu dosya onların DOM sözleşmesini
// (data-testid, erişilebilir ad ve rol) ROTA düzeyinde ölçer.
//
// G99 Koşu D — başlığa Kalemler (Sheet paneli) ve Excel düğmesi geldi; G109 T17 ile Excel düğmesi
// ortak "Dışa aktar" menüsüne taşındı (Excel öğesi aynı iki sayfalı defteri indirir): saveFinanceItem
// ve finans-excel (finansDefteriIndir) modülü mock'lanır; Koşu D describe bloğu dosyanın SONUNDADIR.
//
// RECHARTS + jsdom KALIBI (G10 raporunda belgeli): global ResizeObserver
// polyfill'i tests/setup.ts'te ZATEN VAR (Radix'in @radix-ui/react-use-size
// ihtiyacından, Aşama 4'ten beri) — recharts'ın ResponsiveContainer'ı için
// YENİ bir mock GEREKMEDİ. Ancak ResponsiveContainer ilk ölçümü
// `getBoundingClientRect()` ile yapıyor (ResizeObserver yalnız SONRAKİ
// değişiklikleri izliyor) — jsdom'da bu her zaman 0x0 döner, recharts o
// zaman iç SVG içeriğini HİÇ render ETMEZ (yalnız boş bir wrapper). Bu
// yüzden `HTMLElement.prototype.getBoundingClientRect` dosya-yerel olarak
// sabit bir pozitif boyuta (600x280) yamalanır — leave.test.tsx/
// transport.test.tsx'teki AYNI "dosya-yerel prototip yaması" kalıbı
// (pointer-capture/scrollIntoView), yeni bir bağımlılık GEREKMEZ.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import { formatTutar } from '@shared/fees';
import type { FinanceItem, FinanceSummary } from '@shared/finance';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ExpenseRow, IncomeRow } from '../../src/features/finance/api';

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
// ResponsiveContainer'ın ilk ölçümü (yukarıdaki dosya başı notu AYNEN).
window.HTMLElement.prototype.getBoundingClientRect = () =>
  ({ width: 600, height: 280, top: 0, left: 0, right: 600, bottom: 280, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/finance/api')>();
  return {
    ...actual,
    fetchFinanceSummary: vi.fn(),
    fetchExpenses: vi.fn(),
    saveExpense: vi.fn(),
    deleteExpense: vi.fn(),
    // G30 Faz 5/A Adım 2 — gelir yolu da mock'lanır (mock'lanmasaydı gerçek
    // implementasyon gerçek supabase istemcisine düşerdi, bu dosyada
    // supabase mock'lanmıyor — expenses İLE AYNI izolasyon ilkesi).
    fetchIncomes: vi.fn(),
    saveIncome: vi.fn(),
    deleteIncome: vi.fn(),
    // G99 Koşu C — kalem kataloğu okuması + belge dosyası akışı (aynı izolasyon
    // ilkesi: mock'lanmasa gerçek supabase istemcisine düşerdi).
    fetchFinanceItems: vi.fn(),
    uploadFinanceDocument: vi.fn(),
    deleteFinanceFile: vi.fn(),
    signFinanceFileView: vi.fn(),
    // G99 Koşu D — Kalemler paneli kalem kaydını (Aktif anahtarı, kalem formu) bu RPC ile yapar;
    // mock'lanmasa gerçek supabase istemcisine düşerdi (aynı izolasyon ilkesi).
    saveFinanceItem: vi.fn(),
  };
});
// G99 Koşu C — dönem seçici eğitim yılını okulun cari yılından türetir; kanca
// düz fonksiyonla sabitlenir (vi.fn DEĞİL — resetAllMocks etkilemez).
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({
  useCariYil: () => ({ yil: '2026-2027', kaynak: 'ayar', isPending: false }),
}));

// G99 Koşu D / G109 T17 — Excel defteri: "Dışa aktar" menüsünün Excel öğesi finans-excel.ts'in
// finansDefteriIndir'ini çağırır (features/finance/disa-aktarim.ts). Modül KISMEN taklit edilir:
// rota render sırasında aynı modülün defterKolonlari işlevini de çağırır (menü sütunları), bu
// yüzden yalnız finansDefteriIndir değiştirilir (gerçek exceljs yüklenmez, dosya indirilmez).
vi.mock('../../src/features/finance/finans-excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/finance/finans-excel')>()),
  finansDefteriIndir: vi.fn(),
}));
// G109 T17 — menünün CSV ve PDF uçları taklit edilir (dosya indirilmez, yazdırma penceresi
// açılmaz); bu dosya menünün Excel öğesini sınar.
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchFinanceSummary,
  fetchExpenses,
  saveExpense,
  deleteExpense,
  fetchIncomes,
  saveIncome,
  deleteIncome,
  fetchFinanceItems,
  saveFinanceItem,
  uploadFinanceDocument,
  deleteFinanceFile,
  signFinanceFileView,
  financeKeys,
} from '../../src/features/finance/api';
import { donemAraligi, donemOzeti } from '../../src/features/finance/donem';
import { finansDefteriIndir } from '../../src/features/finance/finans-excel';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { UI_METIN } from '../../src/components/ui/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import FinanceAnalyticsPage from '../../src/routes/finance/analytics';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchFinanceSummary = vi.mocked(fetchFinanceSummary);
const mockedFetchExpenses = vi.mocked(fetchExpenses);
const mockedSaveExpense = vi.mocked(saveExpense);
const mockedDeleteExpense = vi.mocked(deleteExpense);
const mockedFetchIncomes = vi.mocked(fetchIncomes);
const mockedSaveIncome = vi.mocked(saveIncome);
const mockedDeleteIncome = vi.mocked(deleteIncome);
const mockedFetchFinanceItems = vi.mocked(fetchFinanceItems);
const mockedUploadFinanceDocument = vi.mocked(uploadFinanceDocument);
const mockedDeleteFinanceFile = vi.mocked(deleteFinanceFile);
const mockedSignFinanceFileView = vi.mocked(signFinanceFileView);
const mockedSaveFinanceItem = vi.mocked(saveFinanceItem);
const mockedFinansDefteriIndir = vi.mocked(finansDefteriIndir);

type Kullanici = ReturnType<typeof userEvent.setup>;

const EXPENSE_ID_1 = 'dddddddd-0000-4000-8000-000000000001';

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function summaryFixture(overrides: Partial<FinanceSummary> = {}): FinanceSummary {
  return {
    aylik: [
      { ay: '2026-07', gelir: 10000, gider: 4000 },
      { ay: '2026-08', gelir: 12000, gider: 5000 },
    ],
    kategori_dagilimi: [
      { category: 'mutfak-gida', toplam: 3000 },
      { category: 'fatura-kira', toplam: 2000 },
    ],
    // G30 Faz 5/A Adım 1 — YENİ zorunlu alan.
    gelir_kategori_dagilimi: [
      { category: 'aidat', toplam: 18000 },
      { category: 'bagis', toplam: 4000 },
    ],
    toplam_gelir: 22000,
    toplam_gider: 9000,
    net: 13000,
    tahsilat_orani: 80,
    ...overrides,
  };
}

function expenseRow(overrides: Partial<ExpenseRow> = {}): ExpenseRow {
  return {
    id: EXPENSE_ID_1,
    description: 'Haftalık gıda alışverişi',
    amount: 3000,
    category: 'mutfak-gida',
    expenseDate: '2026-08-01',
    // G30 Faz 5/A Adım 2 (K-A2) — varsayılan fixture BİLEREK belgesiz (eski/
    // G30-öncesi satır simülasyonu); "Belge bilgisi yok" rozeti testi bu
    // varsayılana dayanır.
    ...overrides,
  };
}

const INCOME_ID_1 = 'eeeeeeee-0000-4000-8000-000000000001';

function incomeRow(overrides: Partial<IncomeRow> = {}): IncomeRow {
  return {
    id: INCOME_ID_1,
    description: 'Bahar şenliği bağışları',
    amount: 4500,
    category: 'bagis',
    incomeDate: '2026-08-01',
    documentType: 'makbuz',
    documentNo: 'G-2026-00007',
    ...overrides,
  };
}

// G99 Koşu C — okulun kalem kataloğu (fetchFinanceItems varsayılanı): iki gider
// kalemi (iki ayrı grup) + bir gelir kalemi. Varsayılan belge türü formlarda
// kalem seçilince belge türüne taşınır.
const VARSAYILAN_KALEMLER: FinanceItem[] = [
  {
    slug: 'gida-alimi',
    tur: 'gider',
    grup: 'mutfak-gida',
    etiket: 'Gıda ve mutfak malzemesi',
    aciklama: null,
    varsayilanBelgeTuru: 'fatura',
    thpKodu: '790',
    sistemTuru: true,
    aktif: true,
    sira: 10,
  },
  {
    slug: 'elektrik',
    tur: 'gider',
    grup: 'fatura-kira',
    etiket: 'Elektrik',
    aciklama: null,
    varsayilanBelgeTuru: 'fatura',
    thpKodu: '793',
    sistemTuru: true,
    aktif: true,
    sira: 30,
  },
  {
    slug: 'nakdi-bagis',
    tur: 'gelir',
    grup: 'bagis',
    etiket: 'Nakdi bağış',
    aciklama: null,
    varsayilanBelgeTuru: 'makbuz',
    thpKodu: '679',
    sistemTuru: true,
    aktif: true,
    sira: 10,
  },
];

const GIDER_ID_2 = 'dddddddd-0000-4000-8000-000000000002';
const GIDER_DOSYA_YOLU = 'org-1/expense/dddddddd-0000-4000-8000-000000000001/fatura.pdf';

// G99 Koşu C — şema artık kalem ister: kalemli + belgeli gider satırı (varsayılan
// expenseRow() BİLEREK kalemsiz/belgesiz kalır — eski satır simülasyonu).
function kalemliGider(overrides: Partial<ExpenseRow> = {}): ExpenseRow {
  return expenseRow({ kalem: 'gida-alimi', documentType: 'fatura', documentNo: 'F-2026-034', ...overrides });
}

function kalemliGelir(overrides: Partial<IncomeRow> = {}): IncomeRow {
  return incomeRow({ kalem: 'nakdi-bagis', ...overrides });
}

// G20 Faz 5A — varsayılan TEK kampüs (seçici zaten gizli): mevcut testler
// bu ekranda kampüs davranışını DOĞRULAMIYOR, yalnız akışın kırılmaması
// için gerçekçi bir context değeri sağlanır (children/staff/fees-index
// testlerindeki AYNI kalıp).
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

function renderPage(queryClient = createQueryClient(), giris = '/finance/analytics') {
  const router = createMemoryRouter([{ path: '/finance/analytics', element: <FinanceAnalyticsPage /> }], {
    initialEntries: [giris],
  });
  return { ...render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ), router };
}

// G93-F/B1 — formlar artık liste-önce sayfada ayrı `Sheet`'lerde: PageHeader'ın
// primary tetiğine tıklanır, sonra ilgili `*-formu-karti` testid'i kendi Sheet'i içinde erişilebilir olur.
async function gelirFormunuAc(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: FINANCE_METIN.gelirEkle.tetik }));
  const dialog = await screen.findByRole('dialog');
  return within(dialog).findByTestId('gelir-formu-karti');
}
async function giderFormunuAc(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: FINANCE_METIN.ekle.tetik }));
  const dialog = await screen.findByRole('dialog');
  return within(dialog).findByTestId('gider-formu-karti');
}

// G99 Koşu C — Radix Select: tetiği tıkla, sonra açılan listedeki seçeneği (role=option)
// tıkla. Form içindeki Select gizli yerel select'te seçenek metnini çoğaltır;
// role sorgusu yalnız açık listbox'taki erişilebilir seçeneği bulur.
async function secenekSec(user: Kullanici, tetik: HTMLElement, secenekAdi: string) {
  await user.click(tetik);
  await user.click(await screen.findByRole('option', { name: secenekAdi }));
}

// G99 Koşu C — satır eylem menüsü: eylemAria tetiğini aç, menü öğesini seç
// (satırdaki doğrudan çöp kutusu düğmesi kalktı).
async function satirMenusundenSec(user: Kullanici, liste: HTMLElement, tetikAdi: string, ogeAdi: string) {
  await user.click(within(liste).getByRole('button', { name: tetikAdi }));
  await user.click(await screen.findByRole('menuitem', { name: ogeAdi }));
}

type FormMetni = { alanlar: { amount: { etiket: string }; documentNo: { etiket: string } } };

async function tutarVeBelgeNoYaz(user: Kullanici, form: HTMLElement, metin: FormMetni, tutar: string, belgeNo: string) {
  await user.type(within(form).getByLabelText(metin.alanlar.amount.etiket, { exact: false }), tutar);
  await user.type(within(form).getByLabelText(metin.alanlar.documentNo.etiket, { exact: false }), belgeNo);
}

async function belgeDosyasiSec(user: Kullanici, form: HTMLElement, dosya: File) {
  const girdi = within(form).getByTestId('belge-dosyasi-alani').querySelector('input[type="file"]');
  if (!(girdi instanceof HTMLInputElement)) throw new Error('belge dosyası girdisi bulunamadı');
  await user.upload(girdi, dosya);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchFinanceSummary.mockResolvedValue(summaryFixture());
  mockedFetchExpenses.mockResolvedValue([]);
  mockedFetchIncomes.mockResolvedValue([]);
  mockedFetchFinanceItems.mockResolvedValue(VARSAYILAN_KALEMLER);
});

describe('FinanceAnalyticsPage — dört durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchFinanceSummary.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchFinanceSummary.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: FINANCE_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture());
    await user.click(tekrarDene);

    expect(await screen.findByTestId('finans-istatistik-grid')).toBeInTheDocument();
  });
});

// G99 Koşu C — kalem kataloğu sorgusu (fetchFinanceItems) yükleniyor/hata dörtlüsüne katıldı:
// özet + gider + gelir + katalog; hangisi hata verirse dördü birden yeniden denenir.
describe('FinanceAnalyticsPage — kalem kataloğu hata durumuna katılır (G99 Koşu C)', () => {
  it('kalem kataloğu hata verirse hata durumu + "Tekrar dene" gösterilir; tıklayınca içerik gelir', async () => {
    mockedFetchFinanceItems.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: FINANCE_METIN.hata.tekrarDene }, { timeout: 3000 });
    expect(screen.queryByTestId('finans-istatistik-grid')).not.toBeInTheDocument();

    mockedFetchFinanceItems.mockResolvedValue(VARSAYILAN_KALEMLER);
    await user.click(tekrarDene);

    expect(await screen.findByTestId('finans-istatistik-grid')).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — dönem seçici (G99 Koşu C)', () => {
  it('varsayılan dönem "Son 12 ay"; "Bu ay" seçilince özet ve iki defter YENİ aralıkla yeniden çağrılır', async () => {
    const user = userEvent.setup();
    renderPage();

    const varsayilan = donemAraligi('son-12-ay', new Date(), '2026-2027');
    await waitFor(() =>
      expect(mockedFetchFinanceSummary).toHaveBeenCalledWith('org-1', varsayilan.start, varsayilan.end, 'loc-1'),
    );
    expect(mockedFetchExpenses).toHaveBeenCalledWith('org-1', 'loc-1', varsayilan);
    expect(mockedFetchIncomes).toHaveBeenCalledWith('org-1', 'loc-1', varsayilan);

    const secici = await screen.findByTestId('donem-secici');
    const tetik = within(secici).getByRole('combobox');
    await waitFor(() => expect(tetik).toHaveTextContent(FINANCE_METIN.donem.secenekler['son-12-ay']));
    await secenekSec(user, tetik, FINANCE_METIN.donem.secenekler['bu-ay']);
    await waitFor(() => expect(tetik).toHaveTextContent(FINANCE_METIN.donem.secenekler['bu-ay']));

    const buAy = donemAraligi('bu-ay', new Date(), '2026-2027');
    await waitFor(() =>
      expect(mockedFetchFinanceSummary).toHaveBeenCalledWith('org-1', buAy.start, buAy.end, 'loc-1'),
    );
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledWith('org-1', 'loc-1', buAy));
    await waitFor(() => expect(mockedFetchIncomes).toHaveBeenCalledWith('org-1', 'loc-1', buAy));
  });

  it('dönem değişince yeni veri beklenirken önceki içerik ekranda KALIR (iskelete düşmez)', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('finans-istatistik-grid');
    mockedFetchFinanceSummary.mockReturnValue(new Promise(() => {}));
    mockedFetchExpenses.mockReturnValue(new Promise(() => {}));
    mockedFetchIncomes.mockReturnValue(new Promise(() => {}));

    const secici = screen.getByTestId('donem-secici');
    await secenekSec(user, within(secici).getByRole('combobox'), FINANCE_METIN.donem.secenekler['gecen-ay']);

    await waitFor(() => expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('finans-istatistik-grid')).toBeInTheDocument();
    expect(screen.getByTestId('gider-listesi-karti')).toBeInTheDocument();
    expect(screen.getByTestId('gelir-listesi-karti')).toBeInTheDocument();
  });

  it('"Özel aralık" seçilince Başlangıç ve Bitiş seçicileri görünür; başlangıç günü seçilince aralık o günle yeniden sorgulanır', async () => {
    const user = userEvent.setup();
    renderPage();

    const secici = await screen.findByTestId('donem-secici');
    expect(within(secici).queryByText(FINANCE_METIN.donem.baslangic)).not.toBeInTheDocument();
    await secenekSec(user, within(secici).getByRole('combobox'), FINANCE_METIN.donem.secenekler.ozel);

    // Özel aralığın ilk değeri "son 12 ay" aralığıdır (11 ay önceki ayın 1'i .. bugün).
    const ilk = donemAraligi('son-12-ay', new Date(), '2026-2027');
    const baslangic = await within(secici).findByRole('button', { name: FINANCE_METIN.donem.baslangic });
    expect(within(secici).getByRole('button', { name: FINANCE_METIN.donem.bitis })).toBeInTheDocument();

    await user.click(baslangic);
    await screen.findByRole('grid');
    const [yil, ay] = ilk.start.split('-').map(Number);
    const secilecek = new Date(yil, ay - 1, 10);
    await user.click(screen.getByRole('button', { name: format(secilecek, 'd MMMM yyyy EEEE', { locale: tr }) }));

    const beklenen = { start: format(secilecek, 'yyyy-MM-dd'), end: ilk.end };
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledWith('org-1', 'loc-1', beklenen));
    await waitFor(() => expect(mockedFetchIncomes).toHaveBeenCalledWith('org-1', 'loc-1', beklenen));
    await waitFor(() =>
      expect(mockedFetchFinanceSummary).toHaveBeenCalledWith('org-1', beklenen.start, beklenen.end, 'loc-1'),
    );
  });
});

describe('FinanceAnalyticsPage — istatistik hesap gösterimi (4 stat kartı)', () => {
  it('Tahsil/Gider/Net/Tahsilat Oranı summary İLE BİREBİR gösterilir', async () => {
    renderPage();

    const grid = await screen.findByTestId('finans-istatistik-grid');
    expect(within(grid).getByText(formatTutar(22000))).toBeInTheDocument();
    expect(within(grid).getByText(formatTutar(9000))).toBeInTheDocument();
    expect(within(grid).getByText(formatTutar(13000))).toBeInTheDocument();
    expect(within(grid).getByText('%80')).toBeInTheDocument();
  });

  it('net NEGATİF ise (gider > gelir) semantic-danger tonu uygulanır (kaynağın koşullu emerald/rose dalı AYNEN)', async () => {
    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture({ toplam_gelir: 5000, toplam_gider: 9000, net: -4000 }));
    renderPage();

    const netDeger = await screen.findByText(formatTutar(-4000));
    expect(netDeger.className).toContain('text-semantic-danger');
  });

  it('net POZİTİF ise semantic-success tonu uygulanır', async () => {
    renderPage();

    const netDeger = await screen.findByText(formatTutar(13000));
    expect(netDeger.className).toContain('text-semantic-success');
  });
});

describe('FinanceAnalyticsPage — grafikler', () => {
  it('AreaChart/BarChart bölümleri ÇÖKMEDEN render olur (recharts jsdom + ResizeObserver polyfili)', async () => {
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.nakitBaslik)).toBeInTheDocument();
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.kategoriBaslik)).toBeInTheDocument();
  });

  it('kategori_dagilimi BOŞSA BarChart yerine boş-durum gösterir (kaynağın categoryExpenseData.length===0 dalı AYNEN)', async () => {
    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture({ kategori_dagilimi: [] }));
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.kategoriBos.baslik)).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — gider ekle formu', () => {
  // G99 Koşu C: başlıktaki "kategori" → "kalem" (kategori alanı formdan kalktı, kalem seçici geldi).
  it('açıklama/tutar/kalem/tarih/belge doğru payload ile saveExpense\'e gönderilir; başarı sonrası liste ve özet tazelenir', async () => {
    mockedSaveExpense.mockResolvedValue('exp-new');
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.description.etiket, { exact: false }),
      'Doğalgaz faturası',
    );
    await user.type(within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.amount.etiket, { exact: false }), '1250');
    // G30 Faz 5/A Adım 2 (K-A2) — belge numarası artık ZORUNLU.
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.documentNo.etiket, { exact: false }),
      'F-2026-08-002',
    );
    // G99 Koşu C: kalem artık ZORUNLU ve açıklama YAZILDIKTAN SONRA seçilir (önce seçilirse boş açıklama kalem adıyla ön-dolar ve user.type ona eklenirdi); belge türü kalemin varsayılanından gelir.
    await secenekSec(user, within(form).getByTestId('kalem-secici'), 'Gıda ve mutfak malzemesi');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveExpense).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          description: 'Doğalgaz faturası',
          amount: 1250,
          // G99 Koşu C: category → kalem; gida-alimi kaleminin varsayılan belge türü 'fatura'.
          kalem: 'gida-alimi',
          documentType: 'fatura',
          documentNo: 'F-2026-08-002',
        }),
        // G99 Koşu C: saveExpense'in üçüncü argümanı (düzenlenen kayıt kimliği) — yeni kayıtta null.
        null,
      ),
    );
    // G99 Koşu C: RPC grubu kalemden türetir — payload'da category YOK.
    expect(mockedSaveExpense.mock.calls[0][1]).not.toHaveProperty('category');
    expect(await screen.findByText(FINANCE_METIN.ekle.basarili)).toBeInTheDocument();
    // G93-F/B1 — kayıt başarılı olunca Sheet kapanır (`onBasari`).
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(2));
  });

  it('açıklama girilmeden gönderilince saveExpense ÇAĞRILMAZ, zod hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    expect(await within(form).findByText('Açıklama gerekli')).toBeInTheDocument();
    expect(mockedSaveExpense).not.toHaveBeenCalled();
  });

  // G30 Faz 5/A Adım 2 (K-A2) — belge numarası boş bırakılırsa saveExpense
  // ÇAĞRILMAZ, zod hatası gösterilir (diğer alanlar geçerli).
  it('belge numarası girilmeden gönderilince saveExpense ÇAĞRILMAZ, zod hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.description.etiket, { exact: false }),
      'Doğalgaz faturası',
    );
    await user.type(within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.amount.etiket, { exact: false }), '1250');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    expect(await within(form).findByText('Belge numarası gerekli')).toBeInTheDocument();
    expect(mockedSaveExpense).not.toHaveBeenCalled();
  });
});

// G99 Koşu C — gider formunda kalem seçici ve belge dosyası akışı (form bileşenlerinin rota
// düzeyindeki sözleşmesi: kalem-secici / grup-pili / belge-dosyasi-alani test kimlikleri).
describe('FinanceAnalyticsPage — gider formu: kalem seçici ve belge dosyası (G99 Koşu C)', () => {
  it('kalem seçilince belge türü kalemin varsayılanına döner, açıklama kalem adıyla dolar ve grup pili grubu gösterir; kayıt kalemle kaydedilir', async () => {
    mockedSaveExpense.mockResolvedValue('exp-new');
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    const belgeTuru = within(form).getByRole('combobox', {
      name: new RegExp(FINANCE_METIN.ekle.alanlar.documentType.etiket),
    });
    // Önce belge türü Makbuz'a çevrilir: kalemin varsayılanına (Fatura) DÖNÜŞ gözlenebilsin.
    await secenekSec(user, belgeTuru, 'Makbuz');
    await waitFor(() => expect(belgeTuru).toHaveTextContent('Makbuz'));

    await secenekSec(user, within(form).getByTestId('kalem-secici'), 'Elektrik');

    await waitFor(() => expect(belgeTuru).toHaveTextContent('Fatura'));
    expect(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.description.etiket, { exact: false }),
    ).toHaveValue('Elektrik');
    expect(within(form).getByTestId('grup-pili')).toHaveTextContent('Fatura/Kira');

    await tutarVeBelgeNoYaz(user, form, FINANCE_METIN.ekle, '1250', 'F-2026-08-003');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveExpense).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ kalem: 'elektrik', documentType: 'fatura', description: 'Elektrik' }),
        null,
      ),
    );
  });

  it('dosya seçilip kaydedilince önce saveExpense, SONRA uploadFinanceDocument(org, "expense", dönen id, dosya) çağrılır', async () => {
    mockedSaveExpense.mockResolvedValue('exp-yeni');
    mockedUploadFinanceDocument.mockResolvedValue({ path: 'org-1/expense/exp-yeni/fatura.pdf', fileName: 'fatura.pdf' });
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    await secenekSec(user, within(form).getByTestId('kalem-secici'), 'Elektrik');
    await tutarVeBelgeNoYaz(user, form, FINANCE_METIN.ekle, '1250', 'F-2026-08-003');
    const dosya = new File(['%PDF-1.4'], 'fatura.pdf', { type: 'application/pdf' });
    await belgeDosyasiSec(user, form, dosya);
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedUploadFinanceDocument).toHaveBeenCalledWith('org-1', 'expense', 'exp-yeni', dosya),
    );
    expect(mockedSaveExpense.mock.invocationCallOrder[0]).toBeLessThan(
      mockedUploadFinanceDocument.mock.invocationCallOrder[0],
    );
    expect(await screen.findByText(FINANCE_METIN.ekle.basarili)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('belge yüklenemezse hatalar.belgeYuklenemedi görünür, başarı mesajı görünmez, Sheet kapanır ve liste yenilenir (kayıt oluştu)', async () => {
    mockedSaveExpense.mockResolvedValue('exp-yeni');
    mockedUploadFinanceDocument.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const form = await giderFormunuAc(user);
    await secenekSec(user, within(form).getByTestId('kalem-secici'), 'Elektrik');
    await tutarVeBelgeNoYaz(user, form, FINANCE_METIN.ekle, '1250', 'F-2026-08-003');
    await belgeDosyasiSec(user, form, new File(['%PDF-1.4'], 'fatura.pdf', { type: 'application/pdf' }));
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    expect(await screen.findByText(FINANCE_METIN.hatalar.belgeYuklenemedi)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(FINANCE_METIN.ekle.basarili)).not.toBeInTheDocument();
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledTimes(2));
  });
});

// G99 Koşu C — satır eylem menüsü: Düzenle / Kopyala aynı formu (tek Sheet) dolu açar.
describe('FinanceAnalyticsPage — satır menüsü: düzenle ve kopyala (G99 Koşu C)', () => {
  it('Düzenle → Sheet başlığı "düzenle", alanlar satırdan dolu; Değişiklikleri Kaydet → saveExpense(…, satır id) + güncellendi bildirimi', async () => {
    mockedFetchExpenses.mockResolvedValue([kalemliGider({ paymentMethod: 'transfer', counterparty: 'Toptan Gıda Ltd.' })]);
    mockedSaveExpense.mockResolvedValue(EXPENSE_ID_1);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: FINANCE_METIN.ekle.duzenleBaslik })).toBeInTheDocument();
    const form = await within(dialog).findByTestId('gider-formu-karti');
    expect(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.description.etiket, { exact: false }),
    ).toHaveValue('Haftalık gıda alışverişi');
    expect(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.documentNo.etiket, { exact: false }),
    ).toHaveValue('F-2026-034');
    expect(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.counterparty.etiket, { exact: false }),
    ).toHaveValue('Toptan Gıda Ltd.');
    await waitFor(() =>
      expect(within(form).getByTestId('kalem-secici')).toHaveTextContent('Gıda ve mutfak malzemesi'),
    );
    const odeme = within(form).getByRole('combobox', {
      name: new RegExp(FINANCE_METIN.ekle.alanlar.paymentMethod.etiket),
    });
    await waitFor(() =>
      expect(odeme).toHaveTextContent(FINANCE_METIN.ekle.alanlar.paymentMethod.secenekler.transfer),
    );

    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.guncelle }));

    await waitFor(() =>
      expect(mockedSaveExpense).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          description: 'Haftalık gıda alışverişi',
          amount: 3000,
          kalem: 'gida-alimi',
          expenseDate: '2026-08-01',
          documentType: 'fatura',
          documentNo: 'F-2026-034',
          paymentMethod: 'transfer',
          counterparty: 'Toptan Gıda Ltd.',
        }),
        EXPENSE_ID_1,
      ),
    );
    expect(await screen.findByText(FINANCE_METIN.ekle.guncellendi)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Kopyala → Sheet başlığı "kopya", belge no BOŞ, tarih bugün; yeni belge no ile kaydedilince saveExpense(…, null)', async () => {
    mockedFetchExpenses.mockResolvedValue([kalemliGider({ expenseDate: '2025-01-15' })]);
    mockedSaveExpense.mockResolvedValue('exp-kopya');
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.kopyala,
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: FINANCE_METIN.ekle.kopyaBaslik })).toBeInTheDocument();
    const form = await within(dialog).findByTestId('gider-formu-karti');
    expect(
      within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.description.etiket, { exact: false }),
    ).toHaveValue('Haftalık gıda alışverişi');
    const belgeNo = within(form).getByLabelText(FINANCE_METIN.ekle.alanlar.documentNo.etiket, { exact: false });
    expect(belgeNo).toHaveValue('');

    await user.type(belgeNo, 'F-2026-099');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveExpense).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          description: 'Haftalık gıda alışverişi',
          amount: 3000,
          kalem: 'gida-alimi',
          expenseDate: format(new Date(), 'yyyy-MM-dd'),
          documentNo: 'F-2026-099',
        }),
        null,
      ),
    );
    expect(await screen.findByText(FINANCE_METIN.ekle.basarili)).toBeInTheDocument();
  });

  it('mevcut dosyalı satırı düzenleyip "Kaldır" → not görünür → kaydedince saveExpense SONRA deleteFinanceFile(filePath) çağrılır, yeni dosya yüklenmez', async () => {
    mockedFetchExpenses.mockResolvedValue([
      kalemliGider({ filePath: GIDER_DOSYA_YOLU, fileMime: 'application/pdf', fileName: 'fatura.pdf' }),
    ]);
    mockedSaveExpense.mockResolvedValue(EXPENSE_ID_1);
    mockedDeleteFinanceFile.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('gider-formu-karti');
    const alan = within(form).getByTestId('belge-dosyasi-alani');
    expect(within(alan).getByText('fatura.pdf', { exact: false })).toBeInTheDocument();
    await user.click(within(alan).getByRole('button', { name: FINANCE_METIN.belge.kaldir }));
    expect(await within(alan).findByText(FINANCE_METIN.belge.kaldirildiNotu)).toBeInTheDocument();
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.guncelle }));

    await waitFor(() => expect(mockedDeleteFinanceFile).toHaveBeenCalledWith(GIDER_DOSYA_YOLU));
    expect(mockedUploadFinanceDocument).not.toHaveBeenCalled();
    expect(mockedSaveExpense.mock.invocationCallOrder[0]).toBeLessThan(
      mockedDeleteFinanceFile.mock.invocationCallOrder[0],
    );
    expect(await screen.findByText(FINANCE_METIN.ekle.guncellendi)).toBeInTheDocument();
  });

  // G99 Koşu C-D1 — dosya adımının hatası DURUMA GÖRE adlandırılır. Düzenlemede kayıt zaten VAR:
  // yükleme hatası "kayıt eklendi" diyen belgeYuklenemedi değil belgeGuncellenemedi söyler;
  // yalnız silme hatası belgeKaldirilamadi söyler. Yeni kayıttaki belgeYuklenemedi yukarıdaki
  // "belge yüklenemezse" testinde AYNEN korunur. Dosya hatasında başarı bildirimi basılmaz.
  it('düzenlemede seçilen dosya yüklenemezse hatalar.belgeGuncellenemedi görünür (belgeYuklenemedi ve güncellendi DEĞİL), Sheet kapanır ve liste yenilenir', async () => {
    mockedFetchExpenses.mockResolvedValue([kalemliGider()]);
    mockedSaveExpense.mockResolvedValue(EXPENSE_ID_1);
    mockedUploadFinanceDocument.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('gider-formu-karti');
    const dosya = new File(['%PDF-1.4'], 'fatura.pdf', { type: 'application/pdf' });
    await belgeDosyasiSec(user, form, dosya);
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.guncelle }));

    await waitFor(() =>
      expect(mockedUploadFinanceDocument).toHaveBeenCalledWith('org-1', 'expense', EXPENSE_ID_1, dosya),
    );
    expect(await screen.findByText(FINANCE_METIN.hatalar.belgeGuncellenemedi)).toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.hatalar.belgeYuklenemedi)).not.toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.ekle.guncellendi)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledTimes(2));
  });

  it('düzenlemede mevcut dosya kaldırılıp silme başarısız olursa hatalar.belgeKaldirilamadi görünür (yükleme denenmez, güncellendi görünmez) ve Sheet kapanır', async () => {
    mockedFetchExpenses.mockResolvedValue([
      kalemliGider({ filePath: GIDER_DOSYA_YOLU, fileMime: 'application/pdf', fileName: 'fatura.pdf' }),
    ]);
    mockedSaveExpense.mockResolvedValue(EXPENSE_ID_1);
    mockedDeleteFinanceFile.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('gider-formu-karti');
    const alan = within(form).getByTestId('belge-dosyasi-alani');
    await user.click(within(alan).getByRole('button', { name: FINANCE_METIN.belge.kaldir }));
    expect(await within(alan).findByText(FINANCE_METIN.belge.kaldirildiNotu)).toBeInTheDocument();
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.ekle.guncelle }));

    await waitFor(() => expect(mockedDeleteFinanceFile).toHaveBeenCalledWith(GIDER_DOSYA_YOLU));
    expect(await screen.findByText(FINANCE_METIN.hatalar.belgeKaldirilamadi)).toBeInTheDocument();
    expect(mockedUploadFinanceDocument).not.toHaveBeenCalled();
    expect(screen.queryByText(FINANCE_METIN.hatalar.belgeYuklenemedi)).not.toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.hatalar.belgeGuncellenemedi)).not.toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.ekle.guncellendi)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

// G99 Koşu C — defter satırındaki belge dosyası: imzalı adres yeni sekmede açılır.
describe('FinanceAnalyticsPage — satırdaki belge dosyası (G99 Koşu C)', () => {
  const ADRES = 'https://depolama.example/imzali/fatura.pdf';

  it('dosyalı satırda "Belgeyi görüntüle" → signFinanceFileView(filePath) ve imzalı adres yeni sekmede (noopener,noreferrer) açılır', async () => {
    mockedFetchExpenses.mockResolvedValue([
      kalemliGider({ filePath: GIDER_DOSYA_YOLU, fileMime: 'application/pdf', fileName: 'fatura.pdf' }),
    ]);
    mockedSignFinanceFileView.mockResolvedValue(ADRES);
    const acSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
      const user = userEvent.setup();
      renderPage();

      const liste = await screen.findByTestId('gider-listesi-karti');
      const satir = await within(liste).findByTestId('gider-satiri');
      await user.click(within(satir).getByRole('button', { name: FINANCE_METIN.belge.goruntule }));

      await waitFor(() => expect(mockedSignFinanceFileView).toHaveBeenCalledWith(GIDER_DOSYA_YOLU));
      await waitFor(() => expect(acSpy).toHaveBeenCalledWith(ADRES, '_blank', 'noopener,noreferrer'));
    } finally {
      acSpy.mockRestore();
    }
  });

  it('belge adresi alınamazsa hata mesajı gösterilir ve yeni sekme AÇILMAZ', async () => {
    mockedFetchExpenses.mockResolvedValue([
      kalemliGider({ filePath: GIDER_DOSYA_YOLU, fileMime: 'application/pdf', fileName: 'fatura.pdf' }),
    ]);
    mockedSignFinanceFileView.mockRejectedValue(new Error('nesne_bulunamadi'));
    const acSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
      const user = userEvent.setup();
      renderPage();

      const liste = await screen.findByTestId('gider-listesi-karti');
      const satir = await within(liste).findByTestId('gider-satiri');
      await user.click(within(satir).getByRole('button', { name: FINANCE_METIN.belge.goruntule }));

      expect(await screen.findByText(FINANCE_METIN.hatalar.nesne_bulunamadi)).toBeInTheDocument();
      expect(acSpy).not.toHaveBeenCalled();
    } finally {
      acSpy.mockRestore();
    }
  });

  it('dosyası olmayan satırda nötr "Dosya yok" rozeti görünür, görüntüleme düğmesi YOK', async () => {
    mockedFetchExpenses.mockResolvedValue([kalemliGider()]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).getByText(FINANCE_METIN.belge.yok)).toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: FINANCE_METIN.belge.goruntule })).not.toBeInTheDocument();
  });
});

// G99 Koşu C — defter satırı (kalem pili + grup) ve süzgeç çubuğu (grup, kalem, arama).
describe('FinanceAnalyticsPage — gider defteri: satır görünümü ve süzgeç (G99 Koşu C)', () => {
  function ikiGider() {
    return [
      kalemliGider({ counterparty: 'Toptan Gıda Ltd.' }),
      kalemliGider({
        id: GIDER_ID_2,
        description: 'Elektrik faturası',
        amount: 850,
        category: 'fatura-kira',
        kalem: 'elektrik',
        documentNo: 'F-2026-051',
      }),
    ];
  }

  it('kalemli satırda pil kalem adını, altındaki satır grup adını ve karşı tarafı gösterir; kalemsiz eski satırda pil grup adını gösterir', async () => {
    mockedFetchExpenses.mockResolvedValue([
      kalemliGider({ counterparty: 'Toptan Gıda Ltd.' }),
      expenseRow({ id: GIDER_ID_2, description: 'Eski kayıt', category: 'fatura-kira' }),
    ]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satirlar = await within(liste).findAllByTestId('gider-satiri');
    expect(satirlar).toHaveLength(2);
    expect(within(satirlar[0]).getByText('Gıda ve mutfak malzemesi')).toBeInTheDocument();
    expect(within(satirlar[0]).getByText('Mutfak/Gıda')).toBeInTheDocument();
    expect(within(satirlar[0]).getByText('Toptan Gıda Ltd.')).toBeInTheDocument();
    // Kalemsiz satırda pil grup adını taşır ve grup adı İKİNCİ kez yazılmaz.
    expect(within(satirlar[1]).getAllByText('Fatura/Kira')).toHaveLength(1);
  });

  it('başlıktaki sayaç süzülen kümenin kayıt sayısını ve toplam tutarını gösterir', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    expect(
      await within(liste).findByText(FINANCE_METIN.liste.toplamEtiket(2, formatTutar(3850))),
    ).toBeInTheDocument();
  });

  it('Grup süzgeci seçilince yalnız o gruptaki satır kalır ve sayaç süzülen kümeden hesaplanır', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    expect(await within(liste).findAllByTestId('gider-satiri')).toHaveLength(2);
    const filtre = within(liste).getByTestId('defter-filtre-gider');
    await secenekSec(user, within(filtre).getByRole('combobox', { name: FINANCE_METIN.liste.filtre.grup }), 'Fatura/Kira');

    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(1));
    expect(within(within(liste).getByTestId('gider-satiri')).getByText('Elektrik faturası')).toBeInTheDocument();
    expect(within(liste).queryByText('Haftalık gıda alışverişi')).not.toBeInTheDocument();
    expect(within(liste).getByText(FINANCE_METIN.liste.toplamEtiket(1, formatTutar(850)))).toBeInTheDocument();
  });

  it('Kalem süzgeci seçilen gruba göre daralır: grup seçiliyken yalnız o grubun kalemleri sunulur', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gider');
    await secenekSec(user, within(filtre).getByRole('combobox', { name: FINANCE_METIN.liste.filtre.grup }), 'Fatura/Kira');

    await user.click(within(filtre).getByRole('combobox', { name: FINANCE_METIN.liste.filtre.kalem }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(2);
    expect(within(listbox).getByRole('option', { name: FINANCE_METIN.liste.filtre.tumKalemler })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Elektrik' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Gıda ve mutfak malzemesi' })).not.toBeInTheDocument();
  });

  it('Arama kutusu açıklama, karşı taraf ve belge numarasında arar', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gider');
    const arama = within(filtre).getByRole('textbox', { name: FINANCE_METIN.liste.filtre.arama });

    await user.type(arama, 'elektrik');
    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(1));

    await user.clear(arama);
    await user.type(arama, 'toptan');
    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(1));
    expect(within(liste).getByText('Haftalık gıda alışverişi')).toBeInTheDocument();

    await user.clear(arama);
    await user.type(arama, 'F-2026-051');
    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(1));
    expect(within(liste).getByText('Elektrik faturası')).toBeInTheDocument();
  });

  it('süzgeç hiç kayıt bırakmazsa "Bu süzgeçle kayıt yok" + "Süzgeci temizle" görünür; temizleyince satırlar geri gelir', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gider');
    expect(within(filtre).queryByRole('button', { name: FINANCE_METIN.liste.filtre.temizle })).not.toBeInTheDocument();
    const arama = within(filtre).getByRole('textbox', { name: FINANCE_METIN.liste.filtre.arama });
    await user.type(arama, 'zzzz-yok');

    const bosBaslik = await within(liste).findByText(FINANCE_METIN.liste.bosFiltre.baslik);
    expect(within(liste).queryAllByTestId('gider-satiri')).toHaveLength(0);
    // HİÇ kayıt yokken görünen "Kayıtlı gider bulunmuyor" durumu DEĞİL, süzgeç boş durumu.
    expect(within(liste).queryByText(FINANCE_METIN.liste.bos.baslik)).not.toBeInTheDocument();

    // Boş durumun kendi eylemi (süzgeç çubuğundaki düğmeyle AYNI işi yapar).
    const bosDurum = bosBaslik.closest('div') as HTMLElement;
    await user.click(within(bosDurum).getByRole('button', { name: FINANCE_METIN.liste.filtre.temizle }));

    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(2));
    expect(arama).toHaveValue('');
  });

  // G99 Koşu C-D1 (320 px taşması): Grup ve Kalem süzgeçlerinin HER seçeneği ("Tüm …" dahil) satır
  // kaydırır ve sabit h-11 taşımaz (jsdom'da sınıf varlığı; piksel ölçümü gerçek tarayıcıda).
  it('Grup ve Kalem süzgeci seçeneklerinin hepsi satır kaydırır (whitespace-normal, min-h-11) ve sabit h-11 taşımaz', async () => {
    mockedFetchExpenses.mockResolvedValue(ikiGider());
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gider');

    for (const alanAdi of [FINANCE_METIN.liste.filtre.grup, FINANCE_METIN.liste.filtre.kalem]) {
      await user.click(within(filtre).getByRole('combobox', { name: alanAdi }));
      const listbox = await screen.findByRole('listbox');
      const secenekler = within(listbox).getAllByRole('option');
      expect(secenekler.length).toBeGreaterThan(1);
      for (const secenek of secenekler) {
        expect(secenek).toHaveClass('whitespace-normal');
        expect(secenek).toHaveClass('min-h-11');
        expect(secenek).not.toHaveClass('h-11');
      }
      // Sıradaki liste açılmadan önce bu liste kapanır (açık Select dış tıklamayı engeller).
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    }
  });
});

describe('FinanceAnalyticsPage — gider listesi + sil', () => {
  it('boşsa "Kayıtlı gider bulunmuyor" gösterir', async () => {
    renderPage();
    const liste = await screen.findByTestId('gider-listesi-karti');
    expect(within(liste).getByText(FINANCE_METIN.liste.bos.baslik)).toBeInTheDocument();
  });

  it('kategori accent-pill + tarih + açıklama + tutar satırda gösterilir', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).getByText('Mutfak/Gıda')).toBeInTheDocument();
    expect(within(satir).getByText('Haftalık gıda alışverişi')).toBeInTheDocument();
    expect(within(satir).getByText(formatTutar(3000))).toBeInTheDocument();
  });

  // G30 Faz 5/A Adım 2 (K-A2) — belgesiz (G30-öncesi) eski satır nötr rozet
  // gösterir; belgeli satır belge özetini gösterir.
  it('belgesiz eski gider satırı "Belge bilgisi yok" nötr rozetiyle gösterilir', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).getByText(FINANCE_METIN.liste.belge.yok)).toBeInTheDocument();
  });

  it('belgeli gider satırı belge türü + numarasını gösterir', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow({ documentType: 'fatura', documentNo: 'F-2026-034' })]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).getByText(FINANCE_METIN.liste.belge.ozet('Fatura', 'F-2026-034'))).toBeInTheDocument();
    expect(within(satir).queryByText(FINANCE_METIN.liste.belge.yok)).not.toBeInTheDocument();
  });

  it('Sil → onay dialogu → deleteExpense çağrılır + başarı toast + liste/özet tazelenir', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    mockedDeleteExpense.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.sil,
    );

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.liste.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteExpense).toHaveBeenCalledWith('org-1', EXPENSE_ID_1));
    expect(await screen.findByText(FINANCE_METIN.liste.silOnay.basarili)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchExpenses).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(2));
  });
});

describe('FinanceAnalyticsPage — deleteExpense hata kodları (D3 final-fix kalıbı)', () => {
  it('yetkisiz hatası verirse dürüst mesaj gösterir; gider sorgusu invalidate EDİLMEZ (yalnız gecersiz_durum\'a özgü)', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    mockedDeleteExpense.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('gider-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.sil,
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.liste.silOnay.onayla }));

    await screen.findByText(FINANCE_METIN.hatalar.yetkisiz);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: financeKeys.expenses('org-1') });
  });

  // D3 final-fix kalıbı AYNEN: gecersiz_durum = kayıt başka bir pencerede
  // ZATEN silinmiş (yarış, delete_expense'in ZATEN-SİLİK guard'ı) — metin
  // "liste güncellendi" DİYORSA gider sorgusu GERÇEKTEN invalidate edilmeli.
  it('gecersiz_durum hatası verirse dürüst mesaj gösterir VE gider sorgusu invalidate edilir', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    mockedDeleteExpense.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('gider-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.liste.eylemAria('Haftalık gıda alışverişi'),
      FINANCE_METIN.liste.sil,
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.liste.silOnay.onayla }));

    await screen.findByText(FINANCE_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: financeKeys.expenses('org-1') });
  });
});

describe('financeKeys', () => {
  it('org+dönem bazlı özet anahtarı ve org bazlı gider anahtarı üretir', () => {
    expect(financeKeys.summary('org-1', '2025-09-01', '2026-08-06')).toEqual([
      'org',
      'org-1',
      'finance',
      'summary',
      '2025-09-01',
      '2026-08-06',
    ]);
    expect(financeKeys.expenses('org-1')).toEqual(['org', 'org-1', 'finance', 'expenses']);
  });

  it('kampus verilince anahtarın SON parçası olur (koşullu atlama kalıbı — çıplak çağrı önek olarak KALIR)', () => {
    expect(financeKeys.expenses('org-1', 'loc-2')).toEqual(['org', 'org-1', 'finance', 'expenses', 'loc-2']);
  });
});

describe('FinanceAnalyticsPage — kampüs filtresi ve kolonu (G20 Faz 5A)', () => {
  it('tek kampüslü okulda gider satırında kampüs pill\'i GÖSTERİLMEZ', async () => {
    mockedFetchExpenses.mockResolvedValue([expenseRow()]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).queryByText('Merkez')).not.toBeInTheDocument();
  });

  it('2+ kampüs + "Tüm kampüsler" seçiliyken gider satırında kampüs pill\'i GÖSTERİLİR', async () => {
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
    mockedFetchExpenses.mockResolvedValue([expenseRow({ locationId: 'loc-2' })]);
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const satir = await within(liste).findByTestId('gider-satiri');
    expect(within(satir).getByText('Bahçelievler')).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — kampüs kırılımı (G20 Faz 5B, K3 useQueries)', () => {
  it('tek kampüslü okulda kırılım kartı GÖSTERİLMEZ', async () => {
    renderPage();

    await screen.findByTestId('finans-istatistik-grid');
    expect(screen.queryByTestId('finans-kirilim-karti')).not.toBeInTheDocument();
  });

  it('2+ kampüs + "Tüm kampüsler" seçiliyken kırılım kartı GÖSTERİLİR; her satır KENDİ kampüsünün get_finance_summary(p_location) yanıtını gösterir (toplanmaz)', async () => {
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
    // Manşet (p_location=undefined, 'all' seçili) konsolide 22000 döner;
    // kırılım satırları KENDİ kampüs-özel yanıtlarını taşır — K3: RPC dönüş
    // ŞEKLİ değişmez, istemci TOPLAMA yapmaz, her satır kendi tutarını basar.
    mockedFetchFinanceSummary.mockImplementation((_orgId, _start, _end, locationId) => {
      if (locationId === 'loc-1') return Promise.resolve(summaryFixture({ toplam_gelir: 15000, tahsilat_orani: 90 }));
      if (locationId === 'loc-2') return Promise.resolve(summaryFixture({ toplam_gelir: 7000, tahsilat_orani: 60 }));
      return Promise.resolve(summaryFixture());
    });
    renderPage();

    await screen.findByTestId('finans-istatistik-grid');
    const kirilim = await screen.findByTestId('finans-kirilim-karti');
    expect(within(kirilim).getByText('Merkez')).toBeInTheDocument();
    expect(within(kirilim).getByText('Bahçelievler')).toBeInTheDocument();
    expect(within(kirilim).getByText(formatTutar(15000))).toBeInTheDocument();
    expect(within(kirilim).getByText(formatTutar(7000))).toBeInTheDocument();
    expect(within(kirilim).getByText('%90')).toBeInTheDocument();
    expect(within(kirilim).getByText('%60')).toBeInTheDocument();
  });
});

// G30 Faz 5/A Adım 2 — gelir bloğu (gelir-formu.tsx/gelir-listesi.tsx) +
// K-A1 kategori-seçici sigortası + K-A3 manşet metni + gelir kategori
// kırılımı grafiği.
// G99: gelir seçicisi artık dokuz grup gösterir; K-A1 çift sayım kapısı
// ('aidat' seçicide YOK) AYNEN geçerli.
// G99 Koşu C: formdaki gelir kategori combobox'ı KALKTI (yerine kalem seçici geldi) — K-A1 çift sayım kapısı GEVŞETİLMEDEN iki yere taşındı: (a) defter süzgecinin Grup seçenekleri, (b) gelir formunun kalem seçicisi.
describe('FinanceAnalyticsPage — K-A1: gelir seçicilerinde "aidat" YOK', () => {
  it('(a) gelir defterinin Grup süzgecinde "Tüm gruplar" + 9 grup = TAM 10 seçenek var, "Aidat (otomatik)" BULUNMAZ', async () => {
    const user = userEvent.setup();
    renderPage();

    const filtre = await screen.findByTestId('defter-filtre-gelir');
    await user.click(within(filtre).getByRole('combobox', { name: FINANCE_METIN.gelirListe.filtre.grup }));

    const listbox = await screen.findByRole('listbox');
    const secenekler = within(listbox).getAllByRole('option');
    // G99: gelir yazma listesi 4'ten 9 gruba çıktı (kalem kataloğu grupları) + "Tüm gruplar" = 10; K-A1 çift sayım kapısı aynen geçerli.
    expect(secenekler).toHaveLength(10);
    expect(
      within(listbox).getByRole('option', { name: FINANCE_METIN.gelirListe.filtre.tumGruplar }),
    ).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Bağış' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Kermes/OAB' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Etkinlik' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'MEB Eğitim-Öğretim Desteği' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Kira Geliri' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Sponsorluk' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Finansal Gelir' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Tazminat/İade/Satış' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Diğer' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Aidat (otomatik)' })).not.toBeInTheDocument();
    expect(within(listbox).queryByText('Aidat', { exact: false })).not.toBeInTheDocument();
  });

  it('(b) gelir formunun kalem seçicisinde YALNIZ gelir kalemleri var; gider kalemleri ve "Aidat" BULUNMAZ', async () => {
    const user = userEvent.setup();
    renderPage();

    const form = await gelirFormunuAc(user);
    await user.click(within(form).getByTestId('kalem-secici'));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Nakdi bağış' })).toBeInTheDocument();
    expect(within(listbox).getAllByRole('option')).toHaveLength(1);
    expect(within(listbox).queryByRole('option', { name: 'Elektrik' })).not.toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Gıda ve mutfak malzemesi' })).not.toBeInTheDocument();
    expect(within(listbox).queryByText('Aidat', { exact: false })).not.toBeInTheDocument();
  });

  it('(c) gelir defterinin Kalem süzgeci de yalnız gelir kalemlerini sunar ("Tüm kalemler" + "Nakdi bağış")', async () => {
    const user = userEvent.setup();
    renderPage();

    const filtre = await screen.findByTestId('defter-filtre-gelir');
    await user.click(within(filtre).getByRole('combobox', { name: FINANCE_METIN.gelirListe.filtre.kalem }));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(2);
    expect(
      within(listbox).getByRole('option', { name: FINANCE_METIN.gelirListe.filtre.tumKalemler }),
    ).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Nakdi bağış' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Elektrik' })).not.toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — K-A3: manşet "Toplam gelir" metni', () => {
  it('istatistik kartı "Toplam gelir" etiketiyle summary.toplam_gelir\'i gösterir (aidat+diğer TOPLAMI)', async () => {
    renderPage();

    const grid = await screen.findByTestId('finans-istatistik-grid');
    expect(within(grid).getByText(FINANCE_METIN.istatistik.tahsilat.etiket)).toBeInTheDocument();
    expect(within(grid).getByText('Toplam gelir')).toBeInTheDocument();
    expect(within(grid).getByText(formatTutar(22000))).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — gelir kategori kırılımı grafiği', () => {
  // "Aidat (otomatik)" etiketinin DEĞERİ @shared/finance:GELIR_DAGILIM_
  // KATEGORILERI'de birim-test edilir (tests/shared/finance.test.ts) — bu
  // testin sorumluluğu recharts'ın XAxis tick'i SVG <text>/<tspan> içine
  // render ettiğinden RTL getByText'in DOM-parçalanması riskiyle KIRILGAN
  // (kart §6'nın kendisi de "hover değerli barlar" der, piksel/SVG-metin
  // DEĞİL) — burada yalnız veri VARKEN boş-durumun GÖSTERİLMEDİĞİ, dolayısıyla
  // BarChart dalının seçildiği doğrulanır (kategoriBaslik testinin İKİZİ).
  it('gelir_kategori_dagilimi DOLUYSA (aidat+bagis) boş-durum GÖSTERİLMEZ', async () => {
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.gelirKategoriBaslik)).toBeInTheDocument();
    expect(within(grafikler).queryByText(FINANCE_METIN.grafik.gelirKategoriBos.baslik)).not.toBeInTheDocument();
  });

  it('gelir_kategori_dagilimi BOŞSA BarChart yerine boş-durum gösterir', async () => {
    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture({ gelir_kategori_dagilimi: [] }));
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    expect(within(grafikler).getByText(FINANCE_METIN.grafik.gelirKategoriBos.baslik)).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — gelir ekle formu', () => {
  // G99 Koşu C: başlıktaki "kategori" → "kalem" (kategori alanı formdan kalktı, kalem seçici geldi).
  it('açıklama/tutar/kalem/tarih/belge doğru payload ile saveIncome\'a gönderilir; başarı sonrası liste ve özet tazelenir', async () => {
    mockedSaveIncome.mockResolvedValue('inc-new');
    const user = userEvent.setup();
    renderPage();

    const form = await gelirFormunuAc(user);
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.description.etiket, { exact: false }),
      'Kermes geliri',
    );
    await user.type(within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.amount.etiket, { exact: false }), '3200');
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.documentNo.etiket, { exact: false }),
      'G-2026-00099',
    );
    // G99 Koşu C: kalem artık ZORUNLU ve açıklama YAZILDIKTAN SONRA seçilir; belge türü kalemin varsayılanından gelir (nakdi-bagis → makbuz).
    await secenekSec(user, within(form).getByTestId('kalem-secici'), 'Nakdi bağış');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.gelirEkle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveIncome).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          description: 'Kermes geliri',
          amount: 3200,
          // G99 Koşu C: category → kalem; belge türü artık eski sabit 'fatura' DEĞİL, kalemin varsayılanı.
          kalem: 'nakdi-bagis',
          documentType: 'makbuz',
          documentNo: 'G-2026-00099',
        }),
        // G99 Koşu C: saveIncome'un üçüncü argümanı (düzenlenen kayıt kimliği) — yeni kayıtta null.
        null,
      ),
    );
    // G99 Koşu C: RPC grubu kalemden türetir — payload'da category YOK.
    expect(mockedSaveIncome.mock.calls[0][1]).not.toHaveProperty('category');
    expect(await screen.findByText(FINANCE_METIN.gelirEkle.basarili)).toBeInTheDocument();
    // G93-F/B1 — kayıt başarılı olunca Sheet kapanır (`onBasari`).
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchIncomes).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(2));
  });

  it('açıklama girilmeden gönderilince saveIncome ÇAĞRILMAZ, zod hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderPage();

    const form = await gelirFormunuAc(user);
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.gelirEkle.kaydet }));

    expect(await within(form).findByText('Açıklama gerekli')).toBeInTheDocument();
    expect(mockedSaveIncome).not.toHaveBeenCalled();
  });

  it('belge numarası girilmeden gönderilince saveIncome ÇAĞRILMAZ, zod hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderPage();

    const form = await gelirFormunuAc(user);
    await user.type(
      within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.description.etiket, { exact: false }),
      'Kermes geliri',
    );
    await user.type(within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.amount.etiket, { exact: false }), '3200');
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.gelirEkle.kaydet }));

    expect(await within(form).findByText('Belge numarası gerekli')).toBeInTheDocument();
    expect(mockedSaveIncome).not.toHaveBeenCalled();
  });
});

describe('FinanceAnalyticsPage — gelir listesi + sil', () => {
  it('boşsa "Kayıtlı gelir bulunmuyor" gösterir', async () => {
    renderPage();
    const liste = await screen.findByTestId('gelir-listesi-karti');
    expect(within(liste).getByText(FINANCE_METIN.gelirListe.bos.baslik)).toBeInTheDocument();
  });

  it('kategori accent-pill + tarih + açıklama + tutar satırda gösterilir', async () => {
    mockedFetchIncomes.mockResolvedValue([incomeRow()]);
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    const satir = await within(liste).findByTestId('gelir-satiri');
    expect(within(satir).getByText('Bağış')).toBeInTheDocument();
    expect(within(satir).getByText('Bahar şenliği bağışları')).toBeInTheDocument();
    expect(within(satir).getByText(formatTutar(4500))).toBeInTheDocument();
  });

  it('Sil → onay dialogu → deleteIncome çağrılır + başarı toast + liste/özet tazelenir', async () => {
    mockedFetchIncomes.mockResolvedValue([incomeRow()]);
    mockedDeleteIncome.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.sil,
    );

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.gelirListe.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteIncome).toHaveBeenCalledWith('org-1', INCOME_ID_1));
    expect(await screen.findByText(FINANCE_METIN.gelirListe.silOnay.basarili)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchIncomes).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(2));
  });
});

// G99 Koşu C — gelir defteri gider defterinin İKİZİDİR: kalem pili, tür · no rozeti (gelirde
// iki alan zorunlu), dosya durumu ve satır menüsü; Düzenle tek Sheet'i GELİR formuyla açar.
describe('FinanceAnalyticsPage — gelir defteri: satır görünümü ve düzenleme (G99 Koşu C)', () => {
  it('gelir satırı kalem adını, altında grup adını, belge türü · numarasını ve "Dosya yok" rozetini gösterir', async () => {
    mockedFetchIncomes.mockResolvedValue([kalemliGelir()]);
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    const satir = await within(liste).findByTestId('gelir-satiri');
    expect(within(satir).getByText('Nakdi bağış')).toBeInTheDocument();
    expect(within(satir).getByText('Bağış')).toBeInTheDocument();
    expect(within(satir).getByText(FINANCE_METIN.liste.belge.ozet('Makbuz', 'G-2026-00007'))).toBeInTheDocument();
    expect(within(satir).getByText(FINANCE_METIN.belge.yok)).toBeInTheDocument();
    expect(
      within(liste).getByText(FINANCE_METIN.gelirListe.toplamEtiket(1, formatTutar(4500))),
    ).toBeInTheDocument();
  });

  it('Düzenle → GELİR formu "düzenle" başlığıyla dolu açılır; Değişiklikleri Kaydet → saveIncome(…, satır id)', async () => {
    mockedFetchIncomes.mockResolvedValue([kalemliGelir()]);
    mockedSaveIncome.mockResolvedValue(INCOME_ID_1);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: FINANCE_METIN.gelirEkle.duzenleBaslik })).toBeInTheDocument();
    const form = await within(dialog).findByTestId('gelir-formu-karti');
    expect(
      within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.description.etiket, { exact: false }),
    ).toHaveValue('Bahar şenliği bağışları');
    await waitFor(() => expect(within(form).getByTestId('kalem-secici')).toHaveTextContent('Nakdi bağış'));

    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.gelirEkle.guncelle }));

    await waitFor(() =>
      expect(mockedSaveIncome).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          description: 'Bahar şenliği bağışları',
          amount: 4500,
          kalem: 'nakdi-bagis',
          incomeDate: '2026-08-01',
          documentType: 'makbuz',
          documentNo: 'G-2026-00007',
        }),
        INCOME_ID_1,
      ),
    );
    expect(await screen.findByText(FINANCE_METIN.gelirEkle.guncellendi)).toBeInTheDocument();
  });

  it('Kopyala → GELİR formu "kopya" başlığıyla açılır ve belge numarası boştur', async () => {
    mockedFetchIncomes.mockResolvedValue([kalemliGelir()]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.kopyala,
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: FINANCE_METIN.gelirEkle.kopyaBaslik })).toBeInTheDocument();
    const form = await within(dialog).findByTestId('gelir-formu-karti');
    expect(
      within(form).getByLabelText(FINANCE_METIN.gelirEkle.alanlar.documentNo.etiket, { exact: false }),
    ).toHaveValue('');
  });

  // G99 Koşu C-D1 — gider formunun İKİZİ: gelir düzenlemesinde yükleme hatası belgeGuncellenemedi
  // söyler (kayıt güncellendi, belge yüklenemedi); belgeYuklenemedi yalnız yeni kayıt/kopyadadır.
  it('Düzenle → seçilen dosya yüklenemezse hatalar.belgeGuncellenemedi görünür (belgeYuklenemedi ve güncellendi DEĞİL), Sheet kapanır ve liste yenilenir', async () => {
    mockedFetchIncomes.mockResolvedValue([kalemliGelir()]);
    mockedSaveIncome.mockResolvedValue(INCOME_ID_1);
    mockedUploadFinanceDocument.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.duzenle,
    );

    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('gelir-formu-karti');
    const dosya = new File(['%PDF-1.4'], 'makbuz.pdf', { type: 'application/pdf' });
    await belgeDosyasiSec(user, form, dosya);
    await user.click(within(form).getByRole('button', { name: FINANCE_METIN.gelirEkle.guncelle }));

    await waitFor(() =>
      expect(mockedUploadFinanceDocument).toHaveBeenCalledWith('org-1', 'income', INCOME_ID_1, dosya),
    );
    expect(await screen.findByText(FINANCE_METIN.hatalar.belgeGuncellenemedi)).toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.hatalar.belgeYuklenemedi)).not.toBeInTheDocument();
    expect(screen.queryByText(FINANCE_METIN.gelirEkle.guncellendi)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchIncomes).toHaveBeenCalledTimes(2));
  });
});

// mapFinanceError — expense.saved İLE PAYLAŞILAN kod seti income hatalarında
// da AYNI dürüst metni üretir (kart §6 "mapFinanceError yeni yolları").
// G93-F-2 — G93-F'nin form-önce geçişinden (4cf3a12d) sonra boş-durum
// düğmeleri artık DOM'da olmayan bir form kartına kaydırmıyor (ölü düğme
// regresyonu). Bu blok dört boş-durum düğmesinin route'tan gelen
// callback'lerle ilgili Sheet'i açtığını doğrular ("tıkla → dialog içinde
// form" kalıbı, gelirFormunuAc/giderFormunuAc'ın AYNI dialog beklentisi).
describe('FinanceAnalyticsPage — boş-durum düğmeleri Sheet açar (G93-F-2)', () => {
  it('boş gelir listesi düğmesi → Gelir Ekle Sheet\'i açar', async () => {
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: FINANCE_METIN.gelirEkle.baslik }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gelir-formu-karti')).toBeInTheDocument();
  });

  it('boş gider listesi düğmesi → Gider Ekle Sheet\'i açar', async () => {
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: FINANCE_METIN.ekle.baslik }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gider-formu-karti')).toBeInTheDocument();
  });

  it('kategori_dagilimi boş → grafik boş-durum düğmesi Gider Ekle Sheet\'ini açar', async () => {
    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture({ kategori_dagilimi: [] }));
    const user = userEvent.setup();
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    // Aynı etiket ("Gider Ekle") hem PageHeader tetiğinde hem grafik boş
    // durumunda olabilir — grafikler kapsayıcısıyla daraltılır.
    await user.click(within(grafikler).getByRole('button', { name: FINANCE_METIN.ekle.baslik }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gider-formu-karti')).toBeInTheDocument();
  });

  it('gelir_kategori_dagilimi boş → grafik boş-durum düğmesi Gelir Ekle Sheet\'ini açar', async () => {
    mockedFetchFinanceSummary.mockResolvedValue(summaryFixture({ gelir_kategori_dagilimi: [] }));
    const user = userEvent.setup();
    renderPage();

    const grafikler = await screen.findByTestId('finans-grafikler-grid');
    await user.click(within(grafikler).getByRole('button', { name: FINANCE_METIN.gelirEkle.baslik }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gelir-formu-karti')).toBeInTheDocument();
  });
});

describe('FinanceAnalyticsPage — deleteIncome hata kodları (mapFinanceError ortak yolu)', () => {
  it('yetkisiz hatası verirse dürüst mesaj gösterir; gelir sorgusu invalidate EDİLMEZ', async () => {
    mockedFetchIncomes.mockResolvedValue([incomeRow()]);
    mockedDeleteIncome.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('gelir-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.sil,
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.gelirListe.silOnay.onayla }));

    await screen.findByText(FINANCE_METIN.hatalar.yetkisiz);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: financeKeys.incomes('org-1') });
  });

  it('gecersiz_durum hatası verirse dürüst "kayıt" mesajı gösterir VE gelir sorgusu invalidate edilir', async () => {
    mockedFetchIncomes.mockResolvedValue([incomeRow()]);
    mockedDeleteIncome.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('gelir-listesi-karti');
    // G99 Koşu C: doğrudan çöp kutusu düğmesi kalktı — silme satır eylem menüsünden (eylemAria tetiği → Sil öğesi → onay dialogu).
    await satirMenusundenSec(
      user,
      liste,
      FINANCE_METIN.gelirListe.eylemAria('Bahar şenliği bağışları'),
      FINANCE_METIN.gelirListe.sil,
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FINANCE_METIN.gelirListe.silOnay.onayla }));

    await screen.findByText(FINANCE_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: financeKeys.incomes('org-1') });
  });
});

// G99 Koşu D / G109 T17 — Kalemler paneli (kalem-katalog-sheet) ve ortak "Dışa aktar" menüsü
// (Excel öğesi = Excel defteri) rota entegrasyonu. Panelin kendi davranışı
// tests/features/finance-kalem-katalog.test.tsx'te, menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te, tanım tests/features/finance-disa-aktarim.test.ts'te
// ölçülür; burada yalnız rotanın bağlantıları: Kalemler düğmesi paneli açar, panel rotanın kalem
// kataloğu sorgusunu kullanır, menünün Excel öğesi finansDefteriIndir'e EKRANDAKİ kümeyi (dönem +
// defter süzgeci + kampüs) verir. Menü, süzülmüş küme boşken kilitlidir; bu yüzden Excel öğesine
// tıklayan testler önce gelir verisi döndürür. finans-excel modülü KISMEN taklit edilir (gerçek
// exceljs yüklenmez, dosya indirilmez).
describe('FinanceAnalyticsPage — Kalemler paneli ve Excel defteri (G99 Koşu D)', () => {
  const GELIR_ID_2 = 'eeeeeeee-0000-4000-8000-000000000002';

  function ikiGider() {
    return [
      kalemliGider({ counterparty: 'Toptan Gıda Ltd.' }),
      kalemliGider({
        id: GIDER_ID_2,
        description: 'Elektrik faturası',
        amount: 850,
        category: 'fatura-kira',
        kalem: 'elektrik',
        documentNo: 'F-2026-051',
      }),
    ];
  }

  function ikiGelir() {
    return [kalemliGelir(), kalemliGelir({ id: GELIR_ID_2, description: 'Kermes geliri', amount: 4200, category: 'kermes-oab' })];
  }

  function kampus(id: string, name: string): LocationContextValue['locations'][number] {
    return {
      id,
      organizationId: 'org-1',
      name,
      code: null,
      city: null,
      district: null,
      address: null,
      phone: null,
      email: null,
      capacity: null,
      isActive: true,
    };
  }

  beforeEach(() => {
    mockedFinansDefteriIndir.mockResolvedValue(undefined);
  });

  it('Kalemler düğmesi (data-testid kalemler-tetik) paneli açar: başlık ve kataloğun gider kalemleri görünür', async () => {
    const user = userEvent.setup();
    renderPage();

    const dugme = await screen.findByRole('button', { name: FINANCE_METIN.kalemler.tetik });
    expect(dugme).toHaveAttribute('data-testid', 'kalemler-tetik');
    expect(screen.queryByTestId('kalem-katalog-sheet')).not.toBeInTheDocument();
    await user.click(dugme);

    const panel = await screen.findByTestId('kalem-katalog-sheet');
    expect(within(panel).getByRole('heading', { name: FINANCE_METIN.kalemler.baslik })).toBeInTheDocument();
    expect(within(panel).getByText('Elektrik')).toBeInTheDocument();
    expect(within(panel).getByText('Gıda ve mutfak malzemesi')).toBeInTheDocument();
  });

  it('panel rotanın kalem kataloğunu kullanır: pasifleştirilen kalem katalog yeniden okununca güncel durumuyla görünür', async () => {
    mockedSaveFinanceItem.mockResolvedValue('elektrik');
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: FINANCE_METIN.kalemler.tetik }));
    const panel = await screen.findByTestId('kalem-katalog-sheet');
    const anahtar = within(panel).getByRole('switch', { name: FINANCE_METIN.kalemler.aktifAria('Elektrik') });
    expect(anahtar).toBeChecked();

    // Kayıttan sonra geçersiz kılınan katalog sorgusu bu kez pasif kalemle döner.
    mockedFetchFinanceItems.mockResolvedValue(
      VARSAYILAN_KALEMLER.map((kalem) => (kalem.slug === 'elektrik' ? { ...kalem, aktif: false } : kalem)),
    );
    await user.click(anahtar);

    await waitFor(() =>
      expect(mockedSaveFinanceItem).toHaveBeenCalledWith('org-1', expect.objectContaining({ slug: 'elektrik', aktif: false })),
    );
    await waitFor(() =>
      expect(within(panel).getByRole('switch', { name: FINANCE_METIN.kalemler.aktifAria('Elektrik') })).not.toBeChecked(),
    );
    expect(mockedFetchFinanceItems).toHaveBeenCalledTimes(2);
  });

  it('başlık eylemleri Gelir Ekle · Gider Ekle · Dışa aktar · Kalemler sırasındadır; boş defterde menü kapalıdır (title "Dışa aktarılacak kayıt yok")', async () => {
    renderPage();

    await screen.findByRole('button', { name: FINANCE_METIN.kalemler.tetik });
    const sirali = [
      FINANCE_METIN.gelirEkle.tetik,
      FINANCE_METIN.ekle.tetik,
      UI_METIN.disaAktar.tetik,
      FINANCE_METIN.kalemler.tetik,
    ].map((ad) => screen.getByRole('button', { name: ad }));

    for (let i = 0; i < sirali.length - 1; i += 1) {
      expect(sirali[i].compareDocumentPosition(sirali[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(sirali[2]).toHaveAttribute('data-testid', 'disa-aktar');
    // Varsayılan veri boştur (gelir ve gider yok): menü kilitli, neden metni tetikte durur.
    expect(sirali[2]).toBeDisabled();
    expect(sirali[2]).toHaveAttribute('title', UI_METIN.disaAktar.bos);
  });

  it('Dışa aktar menüsünün Excel öğesi finansDefteriIndir\'i ekrandaki SÜZÜLMÜŞ giderler, süzülmemiş gelirler ve "Tüm kampüsler" ile tam yükle BİR KEZ çağırır', async () => {
    mockedUseLocations.mockReturnValue(locationValue({ activeLocationId: 'all' }));
    const gelirler = ikiGelir();
    const giderler = ikiGider();
    mockedFetchIncomes.mockResolvedValue(gelirler);
    mockedFetchExpenses.mockResolvedValue(giderler);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gider-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gider');
    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(2));
    await user.type(within(filtre).getByRole('textbox', { name: FINANCE_METIN.liste.filtre.arama }), 'elektrik');
    await waitFor(() => expect(within(liste).getAllByTestId('gider-satiri')).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    const varsayilan = donemAraligi('son-12-ay', new Date(), '2026-2027');
    await waitFor(() => expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1));
    const gonderilen = mockedFinansDefteriIndir.mock.calls[0][0];
    expect(Object.keys(gonderilen).sort()).toEqual([
      'donemOzeti',
      'end',
      'expenses',
      'incomes',
      'items',
      'kampusAdi',
      'okulAdi',
      'start',
      'suzgecOzeti',
    ]);
    expect(gonderilen).toEqual({
      okulAdi: 'Demo Anaokulu',
      donemOzeti: donemOzeti(varsayilan),
      kampusAdi: FINANCE_METIN.excel.tumKampusler,
      start: varsayilan.start,
      end: varsayilan.end,
      incomes: gelirler,
      expenses: [giderler[1]],
      items: VARSAYILAN_KALEMLER,
      suzgecOzeti: "Gider süzgeci: Arama: 'elektrik'",
    });
  });

  it('gelir defterindeki süzgeç de menünün Excel öğesine yansır: yalnız süzülen gelir gider, giderler süzülmemiş kalır', async () => {
    const gelirler = ikiGelir();
    const giderler = ikiGider();
    mockedFetchIncomes.mockResolvedValue(gelirler);
    mockedFetchExpenses.mockResolvedValue(giderler);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('gelir-listesi-karti');
    const filtre = await within(liste).findByTestId('defter-filtre-gelir');
    await waitFor(() => expect(within(liste).getAllByTestId('gelir-satiri')).toHaveLength(2));
    await user.type(within(filtre).getByRole('textbox', { name: FINANCE_METIN.gelirListe.filtre.arama }), 'kermes');
    await waitFor(() => expect(within(liste).getAllByTestId('gelir-satiri')).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1));
    const gonderilen = mockedFinansDefteriIndir.mock.calls[0][0];
    expect(gonderilen.incomes).toEqual([gelirler[1]]);
    expect(gonderilen.expenses).toEqual(giderler);
  });

  it('dönem değişince menünün Excel öğesi yeni aralığı ve dönem özetini iletir', async () => {
    // Menü boş defterde kilitli olduğundan gelir verilir (dönem değişse de aynı veri döner).
    mockedFetchIncomes.mockResolvedValue(ikiGelir());
    const user = userEvent.setup();
    renderPage();

    const secici = await screen.findByTestId('donem-secici');
    const tetik = within(secici).getByRole('combobox');
    await secenekSec(user, tetik, FINANCE_METIN.donem.secenekler['bu-ay']);
    await waitFor(() => expect(tetik).toHaveTextContent(FINANCE_METIN.donem.secenekler['bu-ay']));

    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    const buAy = donemAraligi('bu-ay', new Date(), '2026-2027');
    await waitFor(() => expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1));
    expect(mockedFinansDefteriIndir.mock.calls[0][0]).toMatchObject({
      start: buAy.start,
      end: buAy.end,
      donemOzeti: donemOzeti(buAy),
    });
  });

  it.each<[string, () => LocationContextValue, string]>([
    ['tek kampüslü okul (varsayılan loc-1) → seçili kampüsün adı', () => locationValue(), 'Merkez'],
    [
      'çok kampüslü okulda belirli kampüs seçili → o kampüsün adı',
      () =>
        locationValue({
          locations: [kampus('loc-1', 'Merkez'), kampus('loc-2', 'Bahçelievler')],
          activeLocationId: 'loc-2',
          canSelectAll: true,
        }),
      'Bahçelievler',
    ],
    [
      'çok kampüslü okulda "Tüm kampüsler" seçili → ortak etiket',
      () =>
        locationValue({
          locations: [kampus('loc-1', 'Merkez'), kampus('loc-2', 'Bahçelievler')],
          activeLocationId: 'all',
          canSelectAll: true,
        }),
      FINANCE_METIN.excel.tumKampusler,
    ],
  ])('kampusAdi: %s', async (_durum, konum, beklenen) => {
    mockedUseLocations.mockReturnValue(konum());
    // Menü boş defterde kilitli olduğundan gelir verilir.
    mockedFetchIncomes.mockResolvedValue(ikiGelir());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1));
    expect(mockedFinansDefteriIndir.mock.calls[0][0].kampusAdi).toBe(beklenen);
  });

  it('finansDefteriIndir reddedilirse menünün ortak hata toast\'ı gösterilir', async () => {
    mockedFinansDefteriIndir.mockRejectedValue(new Error('exceljs yüklenemedi'));
    // Menü boş defterde kilitli olduğundan gelir verilir.
    mockedFetchIncomes.mockResolvedValue(ikiGelir());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    expect(await screen.findByText(UI_METIN.disaAktar.hata)).toBeInTheDocument();
  });

  // Durumlar (yükleniyor / hata / içerik) DEĞİŞMEDİ: Kalemler düğmesi ve Dışa aktar
  // menüsü yalnız içerik durumunun başlık eylemlerindedir, diğer iki durumda görünmez.
  it.each<[string, () => unknown, () => Promise<unknown>]>([
    [
      'yükleniyor',
      () => mockedFetchFinanceSummary.mockReturnValue(new Promise(() => {})),
      () => Promise.resolve(),
    ],
    [
      'hata',
      () => mockedFetchFinanceSummary.mockRejectedValue(new Error('boom')),
      () => screen.findByRole('button', { name: FINANCE_METIN.hata.tekrarDene }, { timeout: 3000 }),
    ],
  ])('%s durumunda Kalemler ve Dışa aktar düğmeleri yoktur', async (_durum, hazirla, bekle) => {
    hazirla();
    renderPage();
    await bekle();

    expect(screen.queryByRole('button', { name: FINANCE_METIN.kalemler.tetik })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: UI_METIN.disaAktar.tetik })).not.toBeInTheDocument();
  });
});

// G111 — "Yeni" hızlı eylem menüsünün Gider Ekle ve Gelir Ekle öğeleri `/finance/analytics?ekle=gider`
// ve `?ekle=gelir` adreslerine gider (components/layout/hizli-eylemler-katalog.ts). Okuyucu
// routes/staff/index.tsx G93-F-2 `?ekle=1` kalıbıyla AYNI: tek form Sheet'ini istenen türle
// kendiliğinden açar (diğer türün formu açılmaz); parametre replace ile silinir.
describe('FinanceAnalyticsPage — ?ekle= derin bağlantısı (G111)', () => {
  it('owner: /finance/analytics?ekle=gider gider formunu açar VE parametre replace ile silinir', async () => {
    const { router } = renderPage(undefined, '/finance/analytics?ekle=gider');

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gider-formu-karti')).toBeInTheDocument();
    expect(within(dialog).queryByTestId('gelir-formu-karti')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('owner: /finance/analytics?ekle=gelir gelir formunu açar VE parametre replace ile silinir', async () => {
    const { router } = renderPage(undefined, '/finance/analytics?ekle=gelir');

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('gelir-formu-karti')).toBeInTheDocument();
    expect(within(dialog).queryByTestId('gider-formu-karti')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });
});
