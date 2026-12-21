// apps/web/tests/routes/lottery-applications.test.tsx
// /lottery/applications (Aşama 12 Görev 10) — kura başvuruları ekranı.
// fees-plans.test.tsx + children-list.test.tsx kalıbı: api katmanı
// importOriginal ile kısmen mock'lanır (lotteryKeys/applicationPeriodOptions/
// defaultApplicationPeriod/istanbulYear/mapLotteryError GERÇEK kalır).
// 4 durum + geri çek onayı + kilitli-
// dönem UX (G45 Faz 3 Görev 11 — org geneli, kampüs kapsamlı DEĞİL) +
// URL-param filtre davranışı (§10.2 İLK uygulama).
//
// Radix Select (dönem/durum) etkileşimi — classes-detail.test.tsx'teki AYNI
// jsdom pointer-capture/scrollIntoView polyfilleri dosya-yerel kopyalanır.
//
// G45 Faz 3 Görev 11 — "Başvuru Ekle"/"Düzenle" artık dört adımlı sihirbaza
// (routes/lottery/basvuru-sihirbazi.tsx) NAVİGE EDEN `<Button asChild><Link>`
// (application-form-dialog.tsx SİLİNDİ). Dialogu doğrudan sınayan describe'lar
// (form doğrulama, KVKK onayları, v2 alan matrisi, oluştur/düzenle+DatePicker)
// BU DOSYADAN SİLİNDİ — sihirbazın KENDİ test dosyası
// (lottery-application-sihirbaz.test.tsx, Görev 8/9/10) AYNI davranışı zaten
// (payload TAM NESNE eşitliğiyle, mutasyon kanıtlı) sınıyor; eşleme tablosu
// Görev 11 raporunda. Bu dosyada kalan "Geri Çek" testi ApplicationFormDialog
// İLE İLGİSİZ — kendi ConfirmDialog'u, dokunulmadı.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ApplicationRow } from '../../src/features/lottery/api';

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
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// G111 Koşu A (D11/D15) — sayfa dönem varsayılanını ve seçeneklerini okulun cari
// yılından türetir (`useCariYil`); gerçek istemciye (organization_settings
// SELECT) HİÇ GİDİLMEZ, yıl ve bekleme durumu testten belirlenir.
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchApplicationsPage: vi.fn(),
    fetchPeriodLockStatus: vi.fn(),
    // G41 Görev 14 — yeni ekran katmanı: kilit sonrası aktif kura (Aday
    // Kartı/CSV kaynağı) + aile grubu/sınıf talebi/aday kartı fonksiyonları.
    fetchActiveLottery: vi.fn(),
    withdrawApplication: vi.fn(),
    saveFamilyGroup: vi.fn(),
    fetchFamilyGroup: vi.fn(),
    saveClassRequest: vi.fn(),
    fetchClassRequests: vi.fn(),
    fetchPendingApplicationsBrief: vi.fn(),
    fetchApplicationsByIds: vi.fn(),
    getEntryCard: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil, type CariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  fetchApplicationsPage,
  fetchPeriodLockStatus,
  fetchActiveLottery,
  withdrawApplication,
  saveFamilyGroup,
  fetchFamilyGroup,
  saveClassRequest,
  fetchClassRequests,
  fetchPendingApplicationsBrief,
  fetchApplicationsByIds,
  getEntryCard,
} from '../../src/features/lottery/api';
import { Toaster } from '../../src/components/ui/toast';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import LotteryApplicationsPage from '../../src/routes/lottery/applications';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchApplicationsPage = vi.mocked(fetchApplicationsPage);
const mockedFetchPeriodLockStatus = vi.mocked(fetchPeriodLockStatus);
const mockedFetchActiveLottery = vi.mocked(fetchActiveLottery);
const mockedWithdrawApplication = vi.mocked(withdrawApplication);
const mockedSaveFamilyGroup = vi.mocked(saveFamilyGroup);
const mockedFetchFamilyGroup = vi.mocked(fetchFamilyGroup);
const mockedSaveClassRequest = vi.mocked(saveClassRequest);
const mockedFetchClassRequests = vi.mocked(fetchClassRequests);
const mockedFetchPendingApplicationsBrief = vi.mocked(fetchPendingApplicationsBrief);
const mockedFetchApplicationsByIds = vi.mocked(fetchApplicationsByIds);
const mockedGetEntryCard = vi.mocked(getEntryCard);

// D12 — eskiden `defaultApplicationPeriod()` (takvim); artık sabit: cari yıl
// (`beforeEach`te 2026-2027) + 1. Fikstürler gerçek saate bağlı kalmaz.
const DONEM = '2027-2028';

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

function applicationRow(overrides: Partial<ApplicationRow> = {}): ApplicationRow {
  return {
    id: 'app-1',
    period: DONEM,
    childFirstName: 'Elif',
    childLastName: 'Demir',
    birthDate: '2023-05-01',
    gender: 'female',
    guardianName: 'Ayşe Demir',
    guardianPhone: '5551112233',
    guardianEmail: 'ayse@example.com',
    priorityFlags: { sibling: true },
    status: 'pending',
    note: null,
    createdAt: '2027-01-10T10:00:00Z',
    // G26 Bölüm 4 Görev 3 (D6) — varsayılan: hiç onay yok (DB default'larıyla
    // AYNI — false/false/false/'panel').
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    ...overrides,
  };
}

function sayfa(rows: ApplicationRow[]) {
  return { rows, nextCursor: null };
}

// G20 Faz 5A — varsayılan TEK kampüs (seçici zaten gizli, activeLocationId
// HER ZAMAN o kampüsün id'si) — children/staff/fees-index testlerindeki AYNI
// kalıp; bu dosyanın mevcut exact-call assertion'ları 4. argüman olarak
// 'loc-1' bekleyecek şekilde güncellendi.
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

// G47 takip (Seçenek A) — test istemcisi üretim fabrikasından (query.ts)
// BİLİNÇLİ sapar: retry KAPALI. Gerekçe: retry:1'in 1000 ms geri çekilmesi
// hata-yolu testlerinde RTL findBy'ın 1000 ms zamanlayıcısıyla yarışıyordu
// (G47 raporu); TanStack'ın resmi test rehberi de test istemcisinde retry'ı
// kapatmayı önerir. Üretim fabrikasının retry:1'i bu dosyada SINANMAZ —
// bekçisi tests/lib/query.test.ts.
function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } },
  });
}

function renderPage(queryClient = testQueryClient(), initialPath = '/') {
  const router = createMemoryRouter([{ path: '/', element: <LotteryApplicationsPage /> }], {
    initialEntries: [initialPath],
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

beforeEach(() => {
  vi.resetAllMocks();
  // G111 Koşu A — `resetAllMocks` dönüş değerini siler; sayfa `cariYil.yil`
  // okuduğundan bu satır ondan HEMEN SONRA gelmelidir.
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchPeriodLockStatus.mockResolvedValue(false);
  // G41 Görev 14 — activeLotteryQuery yalnız locked===true iken ÇALIŞIR
  // (enabled kapısı) ama varsayılan `null` HER testte güvenli bir taban
  // (locked=true'ya geçen testler kendi mockResolvedValue'sunu verir).
  mockedFetchActiveLottery.mockResolvedValue(null);
});

// `vi.setSystemTime` (sahte zamanlayıcı OLMADAN, yalnız Date taklidi) kullanan
// testlerin tarihi sonraki testlere SIZMASIN diye.
afterEach(() => {
  vi.useRealTimers();
});

describe('LotteryApplicationsPage — liste render', () => {
  it('aday ad-soyad + doğum tarihi dd.MM.yyyy + veli ad+telefon + öncelik pill + durum rozeti render eder', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(mockedFetchApplicationsPage).toHaveBeenCalledWith(
      'org-1',
      { period: DONEM, status: null, search: '' },
      null,
        'loc-1',
    );

    expect(screen.getByText('01.05.2023')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Demir')).toBeInTheDocument();
    expect(screen.getByText('5551112233')).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.oncelikBayraklari.sibling)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.durum.pending)).toBeInTheDocument();
  });

  // G93-E (Görev B1d, D-2) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması LOTTERY_METIN.basvurular.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.basvurular.aciklama)).toBeInTheDocument();
  });

  it('başvuru yoksa boş-durum gösterir; "Başvuru Ekle" eylemi var', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.basvurular.bos.baslik)).toBeInTheDocument();
    // G45 Faz 3 Görev 11 — "Başvuru Ekle" artık sihirbaza NAVİGE EDEN bir
    // `<Link>` (Button asChild), dialog AÇAN bir `<button>` DEĞİL — rol
    // 'link', hedef dönemi TAŞIR.
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.bos.eylem })).toHaveAttribute(
      'href',
      `/lottery/applications/yeni?period=${encodeURIComponent(DONEM)}`,
    );
  });

  // Düzeltme turu 1 (incelemeci Important bulgusu) — durum/arama filtresi
  // AKTİFKEN boş sonuç "Bu dönemde henüz başvuru yok" YERİNE "Eşleşen başvuru
  // yok" + "Filtreleri Temizle" göstermeli (dönemde aslında başvuru VAR).
  it('durum filtresi AKTİFKEN boş sonuç "Eşleşen başvuru yok" + "Filtreleri Temizle" gösterir (bos.baslik DEĞİL)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    renderPage(testQueryClient(), `/?period=${DONEM}&durum=placed`);

    expect(await screen.findByText(LOTTERY_METIN.basvurular.filtreliBos.baslik)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.filtreliBos.aciklama)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.filtreliBos.eylem })).toBeInTheDocument();
    expect(screen.queryByText(LOTTERY_METIN.basvurular.bos.baslik)).not.toBeInTheDocument();
  });

  it('yalnız pending durumundaki satırda Düzenle/Geri Çek görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([
        applicationRow({ id: 'app-1', childFirstName: 'Elif', status: 'pending' }),
        applicationRow({ id: 'app-2', childFirstName: 'Can', status: 'withdrawn' }),
      ]),
    );
    renderPage();

    await screen.findByText('Elif Demir');
    const satirlar = screen.getAllByRole('row');
    // satirlar[0] başlık satırı — app-1 satirlar[1], app-2 satirlar[2].
    // G45 Faz 3 Görev 11 — "Düzenle" artık sihirbazın düzenleme rotasına
    // NAVİGE EDEN bir `<Link>` (rol 'link'); "Geri Çek" ConfirmDialog AÇAN
    // bir `<button>` olarak KALDI (rol 'button'), DOKUNULMADI.
    // FINAL düzeltme (Minor #5) — "Düzenle" linki de "Başvuru Ekle" linki
    // gibi (yukarıdaki `yeniBasvuru` testi) dönemi `?period=` ile TAŞIR.
    expect(within(satirlar[1]).getByRole('link', { name: LOTTERY_METIN.basvurular.duzenle })).toHaveAttribute(
      'href',
      `/lottery/applications/app-1/duzenle?period=${encodeURIComponent(DONEM)}`,
    );
    expect(within(satirlar[1]).getByRole('button', { name: LOTTERY_METIN.basvurular.geriCek })).toBeInTheDocument();
    expect(within(satirlar[2]).queryByRole('link', { name: LOTTERY_METIN.basvurular.duzenle })).not.toBeInTheDocument();
    expect(within(satirlar[2]).queryByRole('button', { name: LOTTERY_METIN.basvurular.geriCek })).not.toBeInTheDocument();
  });
});

describe('LotteryApplicationsPage — yükleniyor/hata', () => {
  it('başvuru sorgusu yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('başvuru sorgusu hata verirse mesaj + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: LOTTERY_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    await user.click(tekrarDene);

    await screen.findByText('Elif Demir');
  });
});

// G45 Faz 3 Görev 11 — application-form-dialog.tsx SİLİNDİ; eski "form
// doğrulama" (boş form → "Ad gerekli"), "form doldurup Kaydet" (oluşturma),
// "satırdan Düzenle → dialog mevcut değerlerle açılır" ve "KVKK Onayları
// bölümü" (3 test) describe'ları BU YÜZDEN kaldırıldı. Ölçtükleri davranış
// dialogun KENDİSİYLE birlikte yok olmadı — sihirbazın kendi test dosyası
// (lottery-application-sihirbaz.test.tsx) AYNI davranışı zaten sınıyor:
// adım 1 doğrulama → "adım 1 doğrulaması geçmeden İleri gitmez"; oluşturma
// payload'ı → "gönderim TEK saveApplication çağrısı yapar ve payload
// bugünküyle TAM aynıdır" (nesne eşitliği, objectContaining DEĞİL); düzenleme
// mevcut değerler → "düzenleme rotası başvuruyu id ile yükler ve alanları
// doldurur" + "düzenleme modunda gönderim applicationId TAŞIR"; KVKK/rıza
// checkbox'ları + kanal → "Sahte-yeşil öz-sınaması — üç rıza onayı + kanal
// seçici GERÇEKTEN VAR..." + PROBE-B/PROBE-D (düzenleme round-trip). Tam
// eşleme tablosu Görev 11 raporunda.
describe('LotteryApplicationsPage — geri çek', () => {
  it('satırdan "Geri Çek" → ConfirmDialog onayı withdrawApplication çağırır + başarı toast', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1' })]));
    mockedWithdrawApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.geriCek }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(LOTTERY_METIN.basvurular.geriCekOnay.aciklama)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.basvurular.geriCekOnay.onayla }));

    await waitFor(() => expect(mockedWithdrawApplication).toHaveBeenCalledWith('org-1', 'app-1'));
    await screen.findByText(LOTTERY_METIN.basvurular.geriCekOnay.basarili);
  });
});

describe('LotteryApplicationsPage — kura kilidi UX', () => {
  it('dönemin drawn/approved kurası varsa Info kutusu gösterir; "Başvuru Ekle" ve satır aksiyonları KAPALI', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', status: 'pending' })]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(LOTTERY_METIN.basvurular.kilitli.baslik)).toBeInTheDocument();
    // G45 Faz 3 Görev 11 — "Başvuru Ekle"/"Düzenle" artık `<Link>` (rol
    // 'link'); ⚠ TUZAK — bu iki iddia `queryByRole('button', ...)` OLARAK
    // KALSAYDI kilit koruması TAMAMEN kırılsa bile SESSİZCE yeşil kalırdı
    // (rol 'button' zaten yok, negatif iddia her zaman doğru olur). "Geri
    // Çek" HÂLÂ bir `<button>` (ConfirmDialog açar), rolü DEĞİŞMEDİ.
    expect(screen.queryByRole('link', { name: LOTTERY_METIN.basvurular.yeniBasvuru })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: LOTTERY_METIN.basvurular.duzenle })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.basvurular.geriCek })).not.toBeInTheDocument();
  });

  it('kilit YOKSA Info kutusu gösterilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByText(LOTTERY_METIN.basvurular.kilitli.baslik)).not.toBeInTheDocument();
  });

  // G45 Faz 3 Görev 11 — kilit kapısı ÖRGÜT GENELİ (Görev 8 incelemesinden
  // devir): save_application RPC'sinin `kura_kilitli` kontrolü `location_id`
  // yüklemi TAŞIMIYOR (20260829140000_g41_tanim_rpc.sql:1115-1118) — bir
  // kampüsün kurası kilitlendiğinde RPC TÜM örgüt için gönderimi reddeder.
  // `fetchPeriodLockStatus` bu yüzden ÜÇÜNCÜ argümansız (kampüs filtresiz)
  // çağrılmalı — routes/lottery/basvuru-sihirbazi.tsx'in KENDİ kilit
  // sorgusuyla (org geneli) AYNI çağrı şekli. `activeLocationId` BİLEREK
  // 2. (tek olmayan) kampüs — kampüs kapsamlı bir sorgu bu testte 3 argümanla
  // çağrılırdı, `toHaveBeenCalledWith` argüman SAYISINI da doğrular.
  it('kilit sorgusu org geneli — kampüs filtresi TAŞIMAZ (sihirbazla AYNI çağrı şekli)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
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
        activeLocationId: 'loc-2',
        canSelectAll: true,
      }),
    );
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    renderPage();

    await waitFor(() => expect(mockedFetchPeriodLockStatus).toHaveBeenCalledWith('org-1', DONEM));
  });
});

describe('LotteryApplicationsPage — URL-param filtreleri (§10.2 İLK uygulama)', () => {
  it('URL\'de period YOKSA ilk yüklemede hesaplanan varsayılan dönem adres çubuğuna YAZILIR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const { router } = renderPage();

    await waitFor(() => expect(router.state.location.search).toContain(`period=${DONEM}`));
  });

  // G111 Koşu A (D11) — varsayılan dönem takvimden DEĞİL okulun cari yılından
  // türer (cari 2026-2027 → varsayılan 2027-2028). Tarih Nisan 2027'ye
  // sabitlenir: eski (takvim) kural bu tarihte 2028-2029 verirdi, iki kural
  // ayrışır.
  it('dönem varsayılanı okulun cari yılından türer (Nisan 2027, cari 2026-2027 → 2027-2028; takvim 2028-2029 verirdi)', async () => {
    vi.setSystemTime(new Date('2027-04-10T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const { router } = renderPage(testQueryClient(), '/');

    await waitFor(() => expect(router.state.location.search).toBe('?period=2027-2028'));
    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenCalledWith(
        'org-1',
        { period: '2027-2028', status: null, search: '' },
        null,
        'loc-1',
      ),
    );
  });

  // G111 Koşu A (D15) — okulun cari yıl ayarı henüz gelmediyse (`isPending`)
  // türetilmiş dönem adres çubuğuna YAZILMAZ; ayar gelince efekt yeniden çalışır
  // ve yalnız ayar değerini yazar. Sayfanın yeniden çizilmesi için aynı adrese
  // `replace` ile gezinilir (konum bağlamı değişir; RTL `rerender` RouterProvider'ın
  // bellekli alt ağacına ulaşmayabilir). Tarih sabit: eski kodun takvim değeri
  // (2027-2028) beklenen 2028-2029'dan her koşu tarihinde ayrışır.
  it('ayar beklenirken URL\'ye dönem yazılmaz; ayar gelince yalnız ayar değeri yazılır (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderPage(testQueryClient(), '/');

    await screen.findByText(LOTTERY_METIN.basvurular.bos.baslik);
    expect(router.state.location.search).toBe('');

    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/', { replace: true });
    });

    await waitFor(() => expect(router.state.location.search).toBe('?period=2028-2029'));
  });

  // G111 Koşu A-2 (D15 Rev. 2) — ayar beklenirken "Başvuru Ekle" bağlantısı
  // türetilmiş dönemi TAŞIMAZ (sihirbaz create modunda kendi D15 kapısıyla
  // bekler ve dönemi ayardan kurar); ayar gelince bağlantı ayar dönemini taşır.
  // Bağlantılar `rows.length > 0` iken üst çubukta görünür.
  it('ayar beklenirken Başvuru Ekle bağlantısı dönem taşımaz; ayar gelince ayar dönemini taşır (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderPage(testQueryClient(), '/');

    await screen.findByText('Elif Demir');
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.yeniBasvuru })).toHaveAttribute(
      'href',
      '/lottery/applications/yeni',
    );

    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/', { replace: true });
    });

    await waitFor(() =>
      expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.yeniBasvuru })).toHaveAttribute(
        'href',
        '/lottery/applications/yeni?period=2028-2029',
      ),
    );
  });

  it('URL\'de period+durum+arama VARSA filtreler ekrana yansır ve fetchApplicationsPage bu filtrelerle çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    renderPage(testQueryClient(), '/?period=2026-2027&durum=placed&arama=elif');

    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenCalledWith(
        'org-1',
        { period: '2026-2027', status: 'placed', search: 'elif' },
        null,
        'loc-1',
      ),
    );
    expect(await screen.findByLabelText(LOTTERY_METIN.basvurular.filtre.arama)).toHaveValue('elif');
  });

  // Düzeltme turu 1 (incelemeci Important bulgusu) — "Filtreleri Temizle"
  // durum/arama URL param'larını (VE arama Input'unu) sıfırlar, period KORUNUR.
  it('"Filtreleri Temizle" durum/arama URL param\'larını sıfırlar (period korunur) ve fetchApplicationsPage filtresiz çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const user = userEvent.setup();
    const { router } = renderPage(testQueryClient(), `/?period=${DONEM}&durum=placed&arama=elif`);

    const temizle = await screen.findByRole('button', { name: LOTTERY_METIN.basvurular.filtreliBos.eylem });
    await user.click(temizle);

    await waitFor(() => {
      expect(router.state.location.search).toContain(`period=${DONEM}`);
      expect(router.state.location.search).not.toContain('durum=');
      expect(router.state.location.search).not.toContain('arama=');
    });
    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
        'org-1',
        { period: DONEM, status: null, search: '' },
        null,
          'loc-1',
      ),
    );
    expect(await screen.findByLabelText(LOTTERY_METIN.basvurular.filtre.arama)).toHaveValue('');
  });

  it('dönem seçici değiştirilince URL\'in period param\'ı güncellenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const user = userEvent.setup();
    const { router } = renderPage();

    await waitFor(() => expect(router.state.location.search).toContain(`period=${DONEM}`));

    const trigger = await screen.findByRole('combobox', { name: LOTTERY_METIN.basvurular.donemSecici });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    const [yil] = DONEM.split('-').map(Number);
    const oncekiDonem = `${yil - 1}-${yil}`;
    await user.click(within(listbox).getByRole('option', { name: oncekiDonem }));

    await waitFor(() => expect(router.state.location.search).toContain(`period=${oncekiDonem}`));
    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
        'org-1',
        { period: oncekiDonem, status: null, search: '' },
        null,
          'loc-1',
      ),
    );
  });

  it('arama girdisi debounce (300ms) sonrası URL\'e yazılır ve yeni sorgu tetikler', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const user = userEvent.setup();
    const { router } = renderPage();

    await waitFor(() => expect(router.state.location.search).toContain(`period=${DONEM}`));

    const aramaInput = await screen.findByLabelText(LOTTERY_METIN.basvurular.filtre.arama);
    await user.type(aramaInput, 'elif');

    await waitFor(
      () =>
        expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
          'org-1',
          { period: DONEM, status: null, search: 'elif' },
          null,
          'loc-1',
        ),
      { timeout: 2000 },
    );
    expect(router.state.location.search).toContain('arama=elif');
  });

  // Final düzeltme turu (Aşama 12 dal-geneli inceleme F3) — tarayıcı geri/ileri
  // `arama` param'ını bileşenin KENDİ debounce push'u OLMADAN dışarıdan
  // değiştirdiğinde arama kutusu ESKİ metinde KALMAMALI (filtre zaten doğruydu,
  // eksik olan yalnız görünen metindi). `router.navigate` doğrudan çağrılarak
  // "dışarıdan URL değişimi" (geri/ileri ile aynı mekanizma) simüle edilir.
  it('arama param\'ı DIŞARIDAN (geri/ileri) değişince arama kutusu senkronlanır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const { router } = renderPage(testQueryClient(), `/?period=${DONEM}&arama=elif`);

    expect(await screen.findByLabelText(LOTTERY_METIN.basvurular.filtre.arama)).toHaveValue('elif');
    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
        'org-1',
        { period: DONEM, status: null, search: 'elif' },
        null,
          'loc-1',
      ),
    );

    await act(async () => {
      await router.navigate(`/?period=${DONEM}&arama=can`);
    });

    await waitFor(() =>
      expect(screen.getByLabelText(LOTTERY_METIN.basvurular.filtre.arama)).toHaveValue('can'),
    );
    await waitFor(() =>
      expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
        'org-1',
        { period: DONEM, status: null, search: 'can' },
        null,
          'loc-1',
      ),
    );

    // Debounce testinin çakışmadığı kanıtı: senkrondan SONRA kullanıcı YENİDEN
    // yazarsa normal debounce akışı bozulmadan çalışmaya devam eder.
    const user = userEvent.setup();
    const aramaInput = screen.getByLabelText(LOTTERY_METIN.basvurular.filtre.arama);
    await user.clear(aramaInput);
    await user.type(aramaInput, 'zeynep');

    await waitFor(
      () =>
        expect(mockedFetchApplicationsPage).toHaveBeenLastCalledWith(
          'org-1',
          { period: DONEM, status: null, search: 'zeynep' },
          null,
          'loc-1',
        ),
      { timeout: 2000 },
    );
  });
});

describe('LotteryApplicationsPage — kampüs filtresi ve kolonu (G20 Faz 5A)', () => {
  it('tek kampüslü okulda "Kampüs" kolonu GÖSTERİLMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByText(LOTTERY_METIN.basvurular.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('2+ kampüs + "Tüm kampüsler" seçiliyken "Kampüs" kolonu ve kampüs adı pill\'i GÖSTERİLİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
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
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ locationId: 'loc-2' })]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(LOTTERY_METIN.basvurular.kolonlar.kampus)).toBeInTheDocument();
    expect(screen.getByText('Bahçelievler')).toBeInTheDocument();
  });
});

describe('LotteryApplicationsPage — Kura Konumu kolonu (G41 Görev 14, §6.1)', () => {
  it('havuz/dogrudan/havuz_disi rozetleri doğru metinle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([
        applicationRow({ id: 'app-1', childFirstName: 'Elif', lotteryPosition: 'havuz' }),
        applicationRow({ id: 'app-2', childFirstName: 'Can', lotteryPosition: 'dogrudan' }),
        applicationRow({ id: 'app-3', childFirstName: 'Deniz', lotteryPosition: 'havuz_disi' }),
      ]),
    );
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(LOTTERY_METIN.basvurular.kuraKonumu.havuz)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.kuraKonumu.dogrudan)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.kuraKonumu.havuz_disi)).toBeInTheDocument();
  });
});

describe('LotteryApplicationsPage — Aday Kartı satır aksiyonu (E11)', () => {
  it('kilit YOKKEN hiçbir satırda Aday Kartı butonu görünmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', lotteryPosition: 'havuz' })]));
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti })).not.toBeInTheDocument();
  });

  it('kilit VARKEN havuz/dogrudan satırında görünür, havuz_disi satırında GÖRÜNMEZ (E11)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    mockedFetchActiveLottery.mockResolvedValue({ id: 'lot-1', verifyCode: 'code123' });
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([
        applicationRow({ id: 'app-1', childFirstName: 'Elif', lotteryPosition: 'havuz' }),
        applicationRow({ id: 'app-2', childFirstName: 'Can', lotteryPosition: 'havuz_disi' }),
      ]),
    );
    renderPage();

    await screen.findByText('Elif Demir');
    const satirlar = screen.getAllByRole('row');
    // İnceleme düzeltmesi (Important 2) — `adayKartiGorunur` artık AYRI,
    // KAMPÜS KAPSAMLI `activeLotteryQuery`nin sonucuna bağlı (bkz.
    // applications.tsx yorumu); bu sorgu `locked` true olduktan SONRA
    // devreye giren BAĞIMLI bir sorgu — düğme `findByText('Elif Demir')`
    // ANINDA değil, bir tur SONRA belirebilir, bu yüzden `findByRole`.
    expect(
      await within(satirlar[1]).findByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti }),
    ).toBeInTheDocument();
    expect(within(satirlar[2]).queryByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti })).not.toBeInTheDocument();
  });

  it('satırdan "Aday Kartı" tıklanınca dialog açılır ve getEntryCard(applicationId) sonucunu gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    mockedFetchActiveLottery.mockResolvedValue({ id: 'lot-1', verifyCode: 'code123' });
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', lotteryPosition: 'havuz' })]));
    mockedGetEntryCard.mockResolvedValue([
      { applicationId: 'app-1', candidateNo: 12, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'n', accessCode: 'ABCD1234' },
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    // İnceleme düzeltmesi (Important 2) — bkz. yukarıdaki satır aksiyonu
    // testinin yorumu: düğme kampüs kapsamlı `activeLotteryQuery`ye bağımlı,
    // `findByRole` gerekir.
    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti }));

    // `within(dialog)` — aday-karti.tsx İKİ kopya render eder (ekran önizlemesi
    // Dialog İÇİNDE + basılı sürüm Dialog'un KARDEŞİ, `hidden print:block`);
    // jsdom gerçek CSS uygulamadığından ikisi de DOM'da görünür — dialog.tsx'in
    // KENDİ yorumundaki tasarım AYNEN (`role="dialog"` yalnız ekran kopyasını
    // kapsar).
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockedGetEntryCard).toHaveBeenCalledWith('org-1', { applicationId: 'app-1' }));
    // Kart yüklendi sinyali aday numarasıdır (erişim kodu satırı Y3-3'te kalktı).
    expect(await within(dialog).findByText('12')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: LOTTERY_METIN.adayKarti.kopyala })).toBeInTheDocument();
    // Y7-4 (K-Y7-20) — kartta kura adresi ve doğrulama kodu yok, tören notu var.
    expect(dialog).not.toHaveTextContent(/https?:\/\/|\/kura\/|code123/);
    expect(
      within(dialog).getByText('Kura töreninde sonuçlar aday numarasıyla açıklanır. Bu kartı törene kadar saklayın.'),
    ).toBeInTheDocument();
  });

  // Y5-5b — get_entry_card 'yetkisiz' fırlatırsa dialog "veri yok" (EmptyState)
  // GİBİ GÖRÜNMEZ; kartın genel hata durumu (başlık + "Tekrar dene") görünür.
  it("sunucu 'yetkisiz' dönerse genel hata durumu ve 'Tekrar dene' görünür", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    mockedFetchActiveLottery.mockResolvedValue({ id: 'lot-1', verifyCode: 'code123' });
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', lotteryPosition: 'havuz' })]));
    mockedGetEntryCard.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti }));

    const dialog = await screen.findByRole('dialog');
    // G47 — bu dosyanın test istemcisi artık retry KAPALI (testQueryClient,
    // Seçenek A) olduğundan retry:1'in RTL'nin 1000 ms zamanlayıcısıyla
    // YARIŞMASI BU DOSYADA ARTIK SÖZ KONUSU DEĞİL. Zamanlayıcı yine de 3000 ms
    // tutulur — aynı dosyadaki "başvuru sorgusu hata verirse …
    // Tekrar dene" testiyle AYNI emsalle dosya/repo geneli hata-yolu
    // bekleme kalıbı (savunmacı, süre değişmez; satır numarası ile
    // referans VERİLMEZ — bu türden referanslar dosyaya satır eklendikçe
    // bayatlar, bkz. 5c1498ef).
    expect(
      await within(dialog).findByText(LOTTERY_METIN.adayKarti.hataBaslik, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(LOTTERY_METIN.hatalar.yetkisiz)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: LOTTERY_METIN.hata.tekrarDene })).toBeInTheDocument();
    // Jenerik "kart verisi yok" boş-durumu GÖRÜNMEMELİ (hata "havuz_disi/kilit
    // yok" ile KARIŞTIRILMAMALI).
    expect(within(dialog).queryByText(LOTTERY_METIN.adayKarti.bos.baslik)).not.toBeInTheDocument();
  });

  // İnceleme düzeltmesi turu 1 (Important 2) — `locked` Görev 11'de ÖRGÜT
  // GENELİ oldu (save/withdraw RPC'lerinin kapsamı) ama Aday Kartı'nın
  // entry kaynağı `activeLottery` KAMPÜS KAPSAMLI kaldı (`lotteries.
  // location_id` NOT NULL — her kura tam olarak bir kampüse ait). Bu testin
  // İLK hâli `adayKartiGorunur`u `locked`e bağlıyordu — bu senaryoda
  // (Merkez'in kurası kilitli, Bahçelievler'inki YOK) düğme YANLIŞLIKLA
  // görünür, tıklanınca entry'si olmayan bir başvuru için boş dialog açardı.
  it('kampüs A\'nın kurası kilitliyken kampüs B\'de Aday Kartı düğmesi ÇIKMAZ (Important 2)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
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
        // Bahçelievler seçili — KENDİ kurası YOK, ama Merkez'in kurası
        // kilitli olduğundan org geneli `locked` YİNE DE true döner.
        activeLocationId: 'loc-2',
        canSelectAll: true,
      }),
    );
    // Org geneli kilit kontrolü — Merkez'in kurası kilitli/çekilmiş olduğu
    // için TÜM org için true (RPC'nin gerçek davranışı, Görev 11).
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    // KAMPÜS KAPSAMLI activeLottery sorgusu — Bahçelievler'in KENDİ kurası
    // yok, `null` döner (gerçek fetchActiveLottery'nin `location_id` filtreli
    // davranışı, features/lottery/api.ts `fetchActiveLottery`).
    mockedFetchActiveLottery.mockResolvedValue(null);
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([applicationRow({ id: 'app-1', locationId: 'loc-2', lotteryPosition: 'havuz' })]),
    );
    renderPage();

    await screen.findByText('Elif Demir');
    expect(screen.getByText(LOTTERY_METIN.basvurular.kilitli.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.basvurular.adayKarti })).not.toBeInTheDocument();
  });
});

describe('LotteryApplicationsPage — Aile Grubu dialogu (G41 Görev 14)', () => {
  it('familyGroupId YOKSA "yok" durumu + "Aile Grubu Oluştur" gösterir; tıklayınca saveFamilyGroup(create) çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([applicationRow({ id: 'app-1', childFirstName: 'Elif', familyGroupId: null })]),
    );
    mockedSaveFamilyGroup.mockResolvedValue('grp-9');
    mockedFetchPendingApplicationsBrief.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.aileGrubu }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(LOTTERY_METIN.aileGrubu.yok.baslik)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.aileGrubu.yok.olustur }));

    await waitFor(() =>
      expect(mockedSaveFamilyGroup).toHaveBeenCalledWith('org-1', { action: 'create', applicationId: 'app-1' }),
    );
  });

  it('familyGroupId VARSA üye listesi gösterir; "Ayrıl" saveFamilyGroup(leave) çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([applicationRow({ id: 'app-1', childFirstName: 'Elif', familyGroupId: 'grp-1' })]),
    );
    mockedFetchFamilyGroup.mockResolvedValue({
      id: 'grp-1',
      period: DONEM,
      drawTogether: true,
      classPreference: 'ayni',
      note: null,
      members: [{ applicationId: 'app-1', childFirstName: 'Elif', childLastName: 'Demir' }],
    });
    mockedFetchPendingApplicationsBrief.mockResolvedValue([]);
    mockedSaveFamilyGroup.mockResolvedValue('grp-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.aileGrubu }));

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockedFetchFamilyGroup).toHaveBeenCalledWith('org-1', 'grp-1'));
    expect(within(dialog).getByText(LOTTERY_METIN.aileGrubu.kaderBaglamaNotu)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.aileGrubu.grup.ayril }));

    await waitFor(() =>
      expect(mockedSaveFamilyGroup).toHaveBeenCalledWith('org-1', { action: 'leave', applicationId: 'app-1' }),
    );
  });

  // Düzeltme turu 1 (B3) — groupQuery.isError dalı + "Kaydet" fetch
  // başarısızken KAPALI (varsayılan client state'inin ÜZERİNE gerçek grup
  // ayarlarını YAZMA riski, kart brief'i AYNEN).
  it('fetchFamilyGroup hata verirse hata durumu gösterir; ekranda "Kaydet" butonu hiç YOKTUR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(
      sayfa([applicationRow({ id: 'app-1', childFirstName: 'Elif', familyGroupId: 'grp-1' })]),
    );
    mockedFetchFamilyGroup.mockRejectedValue(new Error('boom'));
    mockedFetchPendingApplicationsBrief.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.aileGrubu }));

    const dialog = await screen.findByRole('dialog');
    // G47 — bkz. yukarıdaki not.
    expect(
      await within(dialog).findByText(LOTTERY_METIN.aileGrubu.grup.hataBaslik, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: LOTTERY_METIN.aileGrubu.grup.kaydet })).not.toBeInTheDocument();
  });
});

describe('LotteryApplicationsPage — Sınıf Talepleri dialogu (G41 Görev 14)', () => {
  it('mevcut talepler listelenir; "Sil" saveClassRequest(delete, source AÇIK) çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', childFirstName: 'Elif' })]));
    mockedFetchClassRequests.mockResolvedValue([
      { id: 'req-1', applicationId: 'app-1', otherApplicationId: 'app-2', kind: 'ayni', source: 'okul', note: null },
    ]);
    mockedFetchApplicationsByIds.mockResolvedValue([
      { id: 'app-2', childFirstName: 'Can', childLastName: 'Yıldız', guardianName: 'V', guardianPhone: '5', familyGroupId: null },
    ]);
    mockedFetchPendingApplicationsBrief.mockResolvedValue([]);
    mockedSaveClassRequest.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sinifTalepleri }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Can Yıldız')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.sinifTalebi.sil }));

    await waitFor(() =>
      expect(mockedSaveClassRequest).toHaveBeenCalledWith('org-1', {
        action: 'delete',
        applicationId: 'app-1',
        otherApplicationId: 'app-2',
        source: 'okul',
      }),
    );
  });

  // Düzeltme turu 1 (B5) — requestsQuery.isError dalı; ÖNCEDEN fetch
  // başarısız olunca liste SESSİZCE "henüz talep yok" gösteriyordu.
  it('fetchClassRequests hata verirse hata durumu gösterir ("Henüz talep yok" DEĞİL)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow({ id: 'app-1', childFirstName: 'Elif' })]));
    mockedFetchClassRequests.mockRejectedValue(new Error('boom'));
    mockedFetchPendingApplicationsBrief.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Elif Demir');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sinifTalepleri }));

    const dialog = await screen.findByRole('dialog');
    // G47 — bkz. yukarıdaki not.
    expect(
      await within(dialog).findByText(LOTTERY_METIN.sinifTalebi.hataBaslik, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(LOTTERY_METIN.sinifTalebi.bos)).not.toBeInTheDocument();
  });
});

// Y4-5b F6 (K-Y4-3) — başlık eylemlerindeki "Boş başvuru formu yazdır" listede başvuru olsa da
// olmasa da, kilitli dönemde de görünür; pencerenin kendi davranışı
// tests/features/lottery/bos-basvuru-formu-modal.test.tsx'te ölçülür.
describe('LotteryApplicationsPage — boş başvuru formu (Y4-5b)', () => {
  it('liste boşken de düğme görünür; tıklayınca pencere açılır, yazdırma alanı yok', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.basvurular.bos.baslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.bosBasvuruFormu.dugme }));

    expect(
      await screen.findByRole('dialog', { name: LOTTERY_METIN.bosBasvuruFormu.pencereBaslik }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('bos-basvuru-formu-onizleme')).toBeInTheDocument();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('kilitli dönemde de düğme görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    mockedFetchApplicationsPage.mockResolvedValue(sayfa([applicationRow()]));
    renderPage();

    await screen.findByText(LOTTERY_METIN.basvurular.kilitli.baslik);
    expect(screen.getByRole('button', { name: LOTTERY_METIN.bosBasvuruFormu.dugme })).toBeInTheDocument();
  });
});

// G45 Faz 3 Görev 11 — eski "başvuru formu v2 alanları (G41 Görev 14, §4.2)"
// describe'u (4 test: dogrudan gerekçe listesi, SE checkbox disabled, SE
// otomatik işaretlenme, tam v2 form gönderimi) SİLİNDİ — hepsi dialog-özel;
// sihirbazda karşılıkları: "dogrudan seçilince yalnız DOGRUDAN_REASON_CODES
// seçenekleri sunulur" + "gerekçe 'ozel_egitim' seçilince specialEducation
// false'tan true'ya döner" (applyKuraOncelikE1) + payload tam nesne eşitliği
// testi (lotteryPosition/positionReasonCode/specialEducation dahil TÜM
// alanlar). SE checkbox'ının "rıza yokken disabled" davranışı sihirbazda
// BİLİNÇLİ YOK — E22 (Görev 8) kutuyu adım 1'de SERBEST bırakır, bu eski
// davranışın YERİNİ ALDI (gerileme DEĞİL, tasarım kararı).
