// apps/web/tests/routes/dashboard.test.tsx
// / (Aşama 10 Görev 10 + Aşama 11 Görev 11) — rol bazlı panel. Kabul:
// "dashboard 1 sn" = TEK fetchDashboardStats + TEK fetchAnnouncements
// çağrısı (spy sayımıyla kilitli — fazladan sorgu kabul ihlali).
// announcements-index.test.tsx kalıbı: api modülleri importOriginal ile
// kısmen mock'lanır. Y4-9b — panoya yalnız kurucu ve yönetici ulaşır (o tarihteki
// rol kapısıyla; kapı Y5-5b'de kalktı); öğretmen / muhasebe / veli dalları kalktı.
//
// Görev 11 — Aidat kartları için ek bir özellik sorgusu YOKTUR, "1 sn"
// kabulü TEK + TEK kalır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { formatTutar } from '@shared/fees';
import type { FinanceSummary } from '@shared/finance';
import { defaultAcademicYear } from '@shared/onboarding';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { DashboardStats, DashboardStatsByLocationRow } from '../../src/features/dashboard/api';
import type { AnnouncementRow } from '../../src/features/announcements/api';
import type { PendingCounts } from '../../src/features/notifications/api';
import type { LotteryRow, ApplicationRow } from '../../src/features/lottery/api';
import type { ServiceRouteRow } from '../../src/features/transport/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/dashboard/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/dashboard/api')>();
  return { ...actual, fetchDashboardStats: vi.fn(), fetchDashboardStatsByLocation: vi.fn() };
});
vi.mock('../../src/features/announcements/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/announcements/api')>();
  return { ...actual, fetchAnnouncements: vi.fn() };
});

// G30 Faz 3 — dört YENİ rol-panosu API modülü. Hepsi mevcut fees
// mock'uyla AYNI desen: yalnız TÜKETİLEN fonksiyon(lar) vi.fn() olur,
// anahtar üreticiler (lotteryKeys/transportKeys/financeKeys/notificationKeys)
// VE saf yardımcılar (defaultApplicationPeriod/sonOnIkiAyAraligi) GERÇEK kalır
// (dashboard.tsx bunları doğrudan çağırır, sahte bir kopya queryKey'lerin
// gerçek üretimden SAPMASINA yol açardı).
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchLotteries: vi.fn(),
    fetchApplicationPoolCount: vi.fn(),
    fetchApplicationsPage: vi.fn(),
  };
});
vi.mock('../../src/features/transport/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/transport/api')>();
  return { ...actual, fetchServiceRoutes: vi.fn(), fetchRouteChildCounts: vi.fn() };
});
vi.mock('../../src/features/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/finance/api')>();
  return { ...actual, fetchFinanceSummary: vi.fn() };
});
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
// G112 K-G112-4 — eğitim yılı devri hatırlatması okulun cari yıl ayarına bağlıdır; ayar
// sorgusu burada sabit değerlere çevrilir (lottery-draw.test.tsx İLE AYNI mock kalıbı).
// Varsayılan (`beforeEach`) bugünün türetilmiş yılıdır: hatırlatma YOK, mevcut testler
// davranış değişmeden geçer.
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchDashboardStats, fetchDashboardStatsByLocation } from '../../src/features/dashboard/api';
import { fetchAnnouncements } from '../../src/features/announcements/api';
import { fetchPendingCounts } from '../../src/features/notifications/api';
import { fetchLotteries, fetchApplicationPoolCount, fetchApplicationsPage } from '../../src/features/lottery/api';
import { fetchServiceRoutes, fetchRouteChildCounts } from '../../src/features/transport/api';
import { fetchFinanceSummary } from '../../src/features/finance/api';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import { createQueryClient } from '../../src/lib/query';
import { DASHBOARD_METIN, formatRaporsuzSinifBaslik, formatBugunEtiketi } from '../../src/features/dashboard/messages';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import DashboardPage from '../../src/routes/dashboard';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchDashboardStats = vi.mocked(fetchDashboardStats);
const mockedFetchDashboardStatsByLocation = vi.mocked(fetchDashboardStatsByLocation);
const mockedFetchAnnouncements = vi.mocked(fetchAnnouncements);
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);
const mockedFetchLotteries = vi.mocked(fetchLotteries);
const mockedFetchApplicationPoolCount = vi.mocked(fetchApplicationPoolCount);
const mockedFetchApplicationsPage = vi.mocked(fetchApplicationsPage);
const mockedFetchServiceRoutes = vi.mocked(fetchServiceRoutes);
const mockedFetchRouteChildCounts = vi.mocked(fetchRouteChildCounts);
const mockedFetchFinanceSummary = vi.mocked(fetchFinanceSummary);
const mockedUseProfile = vi.mocked(useProfile);
const mockedUseCariYil = vi.mocked(useCariYil);

function pendingCounts(overrides: Partial<PendingCounts> = {}): PendingCounts {
  return { ...overrides };
}

function lotteryRow(overrides: Partial<LotteryRow> = {}): LotteryRow {
  return {
    id: 'lottery-1',
    period: '2026-2027',
    title: '2026-2027 Dönemi',
    quota: 20,
    reserveCount: 5,
    criteria: { tiers: [['kardes']], tieNote: null },
    status: 'draft',
    seedHash: null,
    seed: null,
    resultHash: null,
    verifyCode: null,
    lockedAt: null,
    drawnAt: null,
    approvedAt: null,
    minutesUrl: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    plannedDate: null,
    ...overrides,
  };
}

function applicationRow(overrides: Partial<ApplicationRow> = {}): ApplicationRow {
  return {
    id: 'app-1',
    period: '2026-2027',
    childFirstName: 'Ela',
    childLastName: 'Yıldız',
    birthDate: '2022-01-01',
    gender: null,
    guardianName: 'Ayşe Yıldız',
    guardianPhone: '05551112233',
    guardianEmail: null,
    priorityFlags: {},
    status: 'pending',
    note: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    ...overrides,
  };
}

function serviceRouteRow(overrides: Partial<ServiceRouteRow> = {}): ServiceRouteRow {
  return {
    id: 'route-1',
    name: 'Merkez Servisi',
    plate: '34 AB 123',
    driverId: null,
    driverName: 'Ahmet Usta',
    phone: '05559998877',
    capacity: 16,
    active: true,
    ...overrides,
  };
}

function financeSummary(overrides: Partial<FinanceSummary> = {}): FinanceSummary {
  return {
    aylik: [],
    kategori_dagilimi: [],
    // G30 Faz 5/A Adım 1 — YENİ zorunlu alan (get_finance_summary'nin gelir
    // kırılımı); dashboard bileşenleri (finans-bloklari.tsx) bu alanı hiç
    // OKUMUYOR, yalnız FinanceSummary tipini tamamlamak için eklendi.
    gelir_kategori_dagilimi: [],
    toplam_gelir: 0,
    toplam_gider: 0,
    net: 0,
    tahsilat_orani: 0,
    ...overrides,
  };
}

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

function stats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    activeChildren: 42,
    classCount: 4,
    staffCount: 6,
    todayPresent: 30,
    todayAbsent: 5,
    todayLate: 2,
    todayExcused: 1,
    todayReports: 3,
    classesWithoutReportToday: 0,
    overdueInvoices: 0,
    monthCollected: 0,
    ...overrides,
  };
}

// G20 Faz 5B — varsayılan TEK kampüs (seçici zaten gizli): mevcut testler bu
// ekranda kampüs davranışını doğrulamıyor, yalnız akışın kırılmaması için
// gerçekçi bir context değeri sağlanır (diğer route testlerindeki AYNI kalıp).
// `statsByLocationQuery`nin `enabled` koşulu `locations.length > 1`'e
// bağlıdır — tek kampüslü bu varsayılanla fetchDashboardStatsByLocation HİÇ
// ÇAĞRILMAZ (B3 "mevcut yol aynen" kilidi, ayrı bir describe'da AYRICA test edilir).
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

function statsByLocationRow(overrides: Partial<DashboardStatsByLocationRow> = {}): DashboardStatsByLocationRow {
  return {
    locationId: 'loc-1',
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

function duyuru(overrides: Partial<AnnouncementRow> = {}): AnnouncementRow {
  return {
    id: 'a-1',
    title: 'Veli Toplantısı',
    body: "Cuma günü saat 17:00'de veli toplantımız var.",
    audience: 'all',
    classIds: [],
    publishedAt: '2026-07-20T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <DashboardPage /> },
      { path: '/attendance', element: <p>Yoklama Sayfası</p> },
      { path: '/reports/new', element: <p>Rapor Sayfası</p> },
      { path: '/announcements', element: <p>Duyurular Sayfası</p> },
      { path: '/fees', element: <p>Aidat Sayfası</p> },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  // G30 Faz 3 — dört YENİ sorgunun varsayılanı: "boş/sıfır" (tüm anahtarlar
  // olumsuz/eksik) — mevcut ~29 testin HİÇBİRİ bu YENİ blokları açıkça
  // kurmuyor, bu yüzden varsayılan HER YENİ bileşenin kendi `null`/boş-durum
  // dalına düşmesini sağlamalı (aksi hâlde o testler YENİ, beklenmeyen metin
  // görür). Yalnız aşağıdaki "G30 Faz 3" describe'larında AÇIKÇA ezilir.
  mockedFetchPendingCounts.mockResolvedValue(pendingCounts());
  mockedFetchLotteries.mockResolvedValue([]);
  mockedFetchApplicationPoolCount.mockResolvedValue(0);
  mockedFetchApplicationsPage.mockResolvedValue({ rows: [], nextCursor: null });
  mockedFetchServiceRoutes.mockResolvedValue([]);
  mockedFetchRouteChildCounts.mockResolvedValue(new Map());
  mockedFetchFinanceSummary.mockResolvedValue(financeSummary());
  mockedUseProfile.mockReturnValue({ fullName: 'Test Kullanıcı', status: 'ready' });
  // G112 K-G112-4 — varsayılan cari yıl: ayar satırı yok, bugünün türetilmiş yılı (mock'suz
  // gerçek hook'un bu testlerde gördüğü değer) → eğitim yılı devri hatırlatması görünmez.
  mockedUseCariYil.mockReturnValue({ yil: defaultAcademicYear(new Date()), kaynak: 'turetilmis', isPending: false });
});

describe('DashboardPage — owner', () => {
  it('istatistik kartlarını + bugünkü çipleri + Personel kartını değerlerle render eder', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText(formatBugunEtiketi(DASHBOARD_METIN.bugun.present, 30))).toBeInTheDocument();
    expect(screen.getByText(formatBugunEtiketi(DASHBOARD_METIN.bugun.absent, 5))).toBeInTheDocument();
    expect(screen.getByText(formatBugunEtiketi(DASHBOARD_METIN.bugun.late, 2))).toBeInTheDocument();
    expect(screen.getByText(formatBugunEtiketi(DASHBOARD_METIN.bugun.excused, 1))).toBeInTheDocument();
    expect(screen.getByText('Veli Toplantısı')).toBeInTheDocument();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması DASHBOARD_METIN.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    expect(await screen.findByText(DASHBOARD_METIN.aciklama)).toBeInTheDocument();
  });
});

// G28 Adım 4 Tur 3 · C1 — yoklama-eylem-karti.tsx bağlaması. `stats()`
// varsayılanı todayPresent 30 + todayAbsent 5 + todayLate 2 + todayExcused
// 1 = 38 (isaretlenen) / activeChildren 42 (toplam) — "38 / 42" beklenir.
describe('DashboardPage — yoklama eylem kartı (Tur 3)', () => {
  // Y4-1 — kart owner ve admin'de de render edilir (eski "owner: RENDER EDİLMEZ" iddiası tersine döndü).
  it.each(['owner', 'admin'] as const)('%s: kart render edilir — eylem linki (/attendance) + doğru özet sayıları', async (rol) => {
    mockedUseOrganization.mockReturnValue(orgValue({ organization: membership(rol), memberships: [membership(rol)] }));
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.ogretmen.yoklamaKarti.baslik)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.ogretmen.yoklamaKarti.ozet(38, 42))).toBeInTheDocument();
    const eylemLinki = screen.getByRole('link', { name: DASHBOARD_METIN.ogretmen.yoklamaKarti.eylem });
    expect(eylemLinki).toHaveAttribute('href', '/attendance');
  });
});

// Y4-1 F3 — owner / admin "Finans" bölümü: üç blok içinde, katlanabilir, AÇIK başlar.
describe('DashboardPage — Finans bölümü (Y4-1)', () => {
  function finansOzeti() {
    return financeSummary({
      aylik: [{ ay: '2026-07', gelir: 10000, gider: 4000 }],
      toplam_gelir: 100000,
      toplam_gider: 40000,
      net: 60000,
      tahsilat_orani: 92,
    });
  }

  it.each(['owner', 'admin'] as const)('%s: bölüm açık başlar, üç bloğu içerir ve katlanır', async (rol) => {
    mockedUseOrganization.mockReturnValue(orgValue({ organization: membership(rol), memberships: [membership(rol)] }));
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchFinanceSummary.mockResolvedValue(finansOzeti());
    renderPage();

    const dugme = await screen.findByRole('button', { name: new RegExp(DASHBOARD_METIN.finansBolumu.baslik) });
    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    const icerik = document.getElementById(dugme.getAttribute('aria-controls') as string) as HTMLElement;
    expect(await within(icerik).findByText(DASHBOARD_METIN.kurucu.finans.baslik)).toBeInTheDocument();
    expect(within(icerik).getByText(DASHBOARD_METIN.muhasebeci.tahsilat.baslik)).toBeInTheDocument();
    expect(within(icerik).getByText(DASHBOARD_METIN.muhasebeci.kategori.baslik)).toBeInTheDocument();
    // Mini grafik bölüm dışında ikinci kez çizilmez.
    expect(screen.getAllByText(DASHBOARD_METIN.kurucu.finans.baslik)).toHaveLength(1);

    await userEvent.click(dugme);
    expect(dugme).toHaveAttribute('aria-expanded', 'false');
    expect(icerik).not.toBeVisible();
  });

  it('admin: fetchFinanceSummary çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue({ organization: membership('admin'), memberships: [membership('admin')] }));
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(mockedFetchFinanceSummary).toHaveBeenCalledTimes(1);
  });
});

describe('DashboardPage — raporsuz sınıf uyarısı', () => {
  it('classesWithoutReportToday > 0 ise uyarı kartı + /reports/new linki gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats({ classesWithoutReportToday: 2 }));
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(formatRaporsuzSinifBaslik(2))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: DASHBOARD_METIN.raporsuzSinif.aksiyon })).toHaveAttribute(
      'href',
      '/reports/new',
    );
  });

  it('classesWithoutReportToday === 0 ise uyarı kartı gösterilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats({ classesWithoutReportToday: 0 }));
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    await screen.findByText(DASHBOARD_METIN.istatistik.aktifCocuk);
    expect(screen.queryByText(/Raporu yazılmamış sınıf/)).not.toBeInTheDocument();
  });
});

describe('DashboardPage — sorgu bütçesi (kabul: dashboard 1 sn)', () => {
  // Aidat kartları için ek özellik sorgusu YOK.
  it('TEK fetchDashboardStats + TEK fetchAnnouncements çağrısı (fazladan sorgu yok)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru(), duyuru({ id: 'a-2', title: 'İkinci Duyuru' })]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(mockedFetchDashboardStats).toHaveBeenCalledTimes(1);
    expect(mockedFetchAnnouncements).toHaveBeenCalledTimes(1);
  });
});

describe('DashboardPage — aidat kartları (Görev 11)', () => {
  it('owner: "Geciken Fatura" (N>0, danger + /fees Link) + "Bu Ay Tahsilat" değerlerle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats({ overdueInvoices: 3, monthCollected: 125000 }));
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.aidat.gecikenFatura)).toBeInTheDocument();
    const gecikenDeger = screen.getByText('3');
    expect(gecikenDeger).toHaveClass('text-semantic-danger');
    expect(gecikenDeger.closest('a')).toHaveAttribute('href', '/fees');

    expect(screen.getByText(DASHBOARD_METIN.aidat.buAyTahsilat)).toBeInTheDocument();
    expect(screen.getByText(formatTutar(125000))).toBeInTheDocument();
  });

  it('overdueInvoices === 0 ise "Geciken Fatura" kartı nötr (danger tonu YOK, Link YOK)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats({ overdueInvoices: 0, monthCollected: 0 }));
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    const gecikenDeger = screen.getByText('0');
    expect(gecikenDeger).not.toHaveClass('text-semantic-danger');
    expect(gecikenDeger.closest('a')).toBeNull();
    expect(screen.queryByRole('link', { name: /Geciken Fatura/ })).not.toBeInTheDocument();
  });
});

describe('DashboardPage — son 5 duyuru', () => {
  it('20 kayıttan İLK 5 gösterilir, ekstra sorgu atılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    const yirmiDuyuru = Array.from({ length: 20 }, (_, i) =>
      duyuru({
        id: `a-${i}`,
        title: `Duyuru ${i}`,
        publishedAt: new Date(2026, 6, 20 - i).toISOString(),
      }),
    );
    mockedFetchAnnouncements.mockResolvedValue(yirmiDuyuru);
    renderPage();

    await screen.findByText('Duyuru 0');
    expect(screen.getByText('Duyuru 4')).toBeInTheDocument();
    expect(screen.queryByText('Duyuru 5')).not.toBeInTheDocument();
    expect(mockedFetchAnnouncements).toHaveBeenCalledTimes(1);
  });

  // G93-D-1 Görev A0 — boş listede işlevsiz düğme kaldırıldı: duyuru VARKEN
  // "Tümünü Gör" bağlantısı görünür kalmaya devam eder.
  it('duyuru varken "Tümünü Gör" bağlantısı gösterilir (A0)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ id: 'a-1', title: 'Duyuru 1' })]);
    renderPage();

    expect(
      await screen.findByRole('link', { name: DASHBOARD_METIN.duyurular.tumunuGor }),
    ).toBeInTheDocument();
  });
});

describe('DashboardPage — boş duyuru', () => {
  it('duyuru yoksa boş durum metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(DASHBOARD_METIN.duyurular.bos.baslik)).toBeInTheDocument();
  });

  // G93-D-1 Görev A0 — /` "Son Duyurular" CardFooter'ı yalnız
  // `sonDuyurular.length > 0` iken render edilir (routes/dashboard.tsx).
  it('duyuru yoksa "Tümünü Gör" bağlantısı gösterilmez (A0)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    await screen.findByText(DASHBOARD_METIN.duyurular.bos.baslik);
    expect(
      screen.queryByRole('link', { name: DASHBOARD_METIN.duyurular.tumunuGor }),
    ).not.toBeInTheDocument();
  });
});

// G20 Faz 5 (Blok B, B3) — çok kampüslü org davranışı. Tek kampüslü
// (beforeEach varsayılanı) mevcut yolun (v_dashboard_stats, fetchDashboardStatsByLocation
// HİÇ ÇAĞRILMAZ) AYNEN kaldığı yukarıdaki 23 testte ZATEN dolaylı kanıtlı —
// bu describe SADECE çok kampüslü dalları ekler.
describe('DashboardPage — çok kampüslü org (G20 Faz 5B)', () => {
  function cokKampusluLocationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
    return locationValue({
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
      canSelectAll: true,
      ...partial,
    });
  }

  it('belirli bir kampüs seçiliyken (activeLocationId!==\'all\') manşet fetchDashboardStatsByLocation\'ın eşleşen satırından okunur — v_dashboard_stats DEĞİL', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(cokKampusluLocationValue({ activeLocationId: 'loc-2' }));
    // Manşet (v_dashboard_stats) org-tüm 42 döner — EĞER yanlışlıkla bu
    // kullanılsaydı test '42' bulurdu; doğru davranışta EKRANDA GÖRÜNMEMELİ.
    mockedFetchDashboardStats.mockResolvedValue(stats({ activeChildren: 42 }));
    mockedFetchDashboardStatsByLocation.mockResolvedValue([
      statsByLocationRow({ locationId: 'loc-1', activeChildren: 10 }),
      statsByLocationRow({ locationId: 'loc-2', activeChildren: 7 }),
    ]);
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.queryByText('42')).not.toBeInTheDocument();
    expect(mockedFetchDashboardStatsByLocation).toHaveBeenCalledTimes(1);
  });

  it('"Tüm kampüsler" seçiliyken manşet YİNE v_dashboard_stats\'tan (DEĞİŞMEDİ) + altında kampüs kırılım tablosu GÖRÜNÜR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(cokKampusluLocationValue({ activeLocationId: 'all' }));
    mockedFetchDashboardStats.mockResolvedValue(stats({ activeChildren: 42 }));
    mockedFetchDashboardStatsByLocation.mockResolvedValue([
      statsByLocationRow({ locationId: 'loc-1', activeChildren: 10, classCount: 2, todayPresent: 8, todayAbsent: 1 }),
      statsByLocationRow({ locationId: 'loc-2', activeChildren: 7, classCount: 1, todayPresent: 5, todayAbsent: 2 }),
    ]);
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    // Manşet konsolide DEĞERİ (v_dashboard_stats, DEĞİŞMEDİ) korunur.
    expect(screen.getByText('42')).toBeInTheDocument();

    const kirilim = await screen.findByTestId('dashboard-kirilim-karti');
    expect(within(kirilim).getByText('Merkez')).toBeInTheDocument();
    expect(within(kirilim).getByText('Bahçelievler')).toBeInTheDocument();
    expect(within(kirilim).getByText('10')).toBeInTheDocument();
    expect(within(kirilim).getByText('7')).toBeInTheDocument();
  });

  it('tek kampüslü org (varsayılan): fetchDashboardStatsByLocation HİÇ ÇAĞRILMAZ, kırılım kartı YOK (B3 "mevcut yol aynen")', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(mockedFetchDashboardStatsByLocation).not.toHaveBeenCalled();
    expect(screen.queryByTestId('dashboard-kirilim-karti')).not.toBeInTheDocument();
  });
});

describe('DashboardPage — yükleniyor/hata', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockReturnValue(new Promise(() => {}));
    mockedFetchAnnouncements.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockRejectedValue(new Error('boom'));
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    expect(
      await screen.findByRole('button', { name: DASHBOARD_METIN.hata.tekrarDene }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});

// ══════════════════════════════════════════════════════════════════
// G30 Faz 3 — rol panoları (5 varyant). Aşağıdaki describe'lar YENİ
// bloklara özeldir; yukarıdaki 29 test DOKUNULMADI (hepsi hâlâ geçiyor —
// beforeEach'in YENİ "boş" varsayılanları bunu garanti eder).
// ══════════════════════════════════════════════════════════════════

describe('DashboardPage — G30 Faz 3: rol banner', () => {
  // Y4-8 F8 — kurucu ve yönetici aynı nötr selamlamayı görür (tek açıklama metni).
  it('owner: "Hoş geldiniz, Test Kullanıcı." + yönetim açıklaması gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.banner.selamlama('Test Kullanıcı'))).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.banner.aciklama.yonetici)).toBeInTheDocument();
  });

  it('fullName henüz yoksa varsayılan isimle ("Kullanıcı") selamlar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseProfile.mockReturnValue({ fullName: null, status: 'loading' });
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(
      screen.getByText(DASHBOARD_METIN.banner.selamlama(DASHBOARD_METIN.banner.varsayilanIsim)),
    ).toBeInTheDocument();
  });

  it('admin: Yönetici açıklaması gösterir', async () => {
    mockedUseOrganization.mockReturnValue(
      orgValue({ organization: membership('admin'), memberships: [membership('admin')] }),
    );
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.banner.aciklama.yonetici)).toBeInTheDocument();
  });
});

describe('DashboardPage — G30 Faz 3: dikkat gerektirenler', () => {
  it('owner: 5 satırın TAMAMI doğru hedeflerle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchPendingCounts.mockResolvedValue(
      pendingCounts({ mazeret: 2, izin: 1, uyari: 3, geciken_fatura: 4, bayat_riza: 5 }),
    );
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByRole('link', { name: /Bekleyen mazeretler/ })).toHaveAttribute('href', '/attendance');
    expect(screen.getByRole('link', { name: /Bekleyen izin talepleri/ })).toHaveAttribute('href', '/leave');
    expect(screen.getByRole('link', { name: /Bekleyen devamsızlık uyarıları/ })).toHaveAttribute(
      'href',
      '/attendance/alerts',
    );
    expect(screen.getByRole('link', { name: /Geciken faturalar/ })).toHaveAttribute('href', '/fees');
    expect(screen.getByRole('link', { name: /Eksik\/bayat rıza kayıtları/ })).toHaveAttribute(
      'href',
      '/settings/kayit/kvkk',
    );
  });

  // Y4-2 — owner/admin dalına "Takip bekleyen görüşme" satırı eklendi (KURUCU_SATIRLARI 6 → 7); hedef
  // Görüşme Notları ekranının takip süzgeci. Sayı 0 iken satır çıkmaz (kartın sıfır süzgeci).
  it('owner: gorusme_takip > 0 iken "Takip bekleyen görüşme" satırı /meeting-notes?takip=bekleyen\'e gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchPendingCounts.mockResolvedValue(pendingCounts({ gorusme_takip: 1 }));
    renderPage();

    await screen.findByText('Veli Toplantısı');
    const satir = screen.getByRole('link', { name: new RegExp(DASHBOARD_METIN.dikkat.satir.gorusmeTakip) });
    expect(satir).toHaveAttribute('href', '/meeting-notes?takip=bekleyen');
    expect(within(satir).getByText('1')).toBeInTheDocument();
  });

  it('owner: gorusme_takip 0 iken "Takip bekleyen görüşme" satırı çıkmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchPendingCounts.mockResolvedValue(pendingCounts({ mazeret: 1, gorusme_takip: 0 }));
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByRole('link', { name: /Bekleyen mazeretler/ })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: new RegExp(DASHBOARD_METIN.dikkat.satir.gorusmeTakip) }),
    ).not.toBeInTheDocument();
  });

  it('owner: tüm sayaçlar sıfır/eksikse kart HİÇ render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.queryByText(DASHBOARD_METIN.dikkat.baslik)).not.toBeInTheDocument();
  });
});

describe('DashboardPage — G30 Faz 3: kurucu (tıklanır stat + kura + finans)', () => {
  it('owner: Aktif Öğrenci/Sınıf/Personel kartları /children, /classes, /staff\'a Link\'lenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.aktifCocuk).closest('a')).toHaveAttribute('href', '/children');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.sinif).closest('a')).toHaveAttribute('href', '/classes');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.personel).closest('a')).toHaveAttribute('href', '/staff');
  });

  // Y4-8 F7 — yönetici de aynı tıklanır sayaçları görür (eski "admin: Link OLMADAN" iddiası tersine döndü).
  it('admin: AYNI kartlar /children, /classes, /staff\'a Link\'lenir', async () => {
    mockedUseOrganization.mockReturnValue(
      orgValue({ organization: membership('admin'), memberships: [membership('admin')] }),
    );
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.aktifCocuk).closest('a')).toHaveAttribute('href', '/children');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.sinif).closest('a')).toHaveAttribute('href', '/classes');
    expect(screen.getByText(DASHBOARD_METIN.istatistik.personel).closest('a')).toHaveAttribute('href', '/staff');
  });

  it('owner: dönemin kura satırı VARSA "Kura Durumu" + doğru rozet + /lottery/draw linki gösterir (taslak)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.kurucu.kura.baslik)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.cekim.durum.draft)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: DASHBOARD_METIN.kurucu.kura.goruntule })).toHaveAttribute(
      'href',
      '/lottery/draw',
    );
  });

  it('owner: kura ONAYLANDIYSA link /lottery/results\'a gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'approved', approvedAt: '2026-08-10T00:00:00Z' })]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByRole('link', { name: DASHBOARD_METIN.kurucu.kura.goruntule })).toHaveAttribute(
      'href',
      '/lottery/results',
    );
  });

  it('owner: dönemin kura satırı YOKSA "Kura Durumu" kartı hiç render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.queryByText(DASHBOARD_METIN.kurucu.kura.baslik)).not.toBeInTheDocument();
  });

  it('owner: "Son başvuruları göster" genişletilince başvuru satırları görünür', async () => {
    const user = userEvent.setup();
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    mockedFetchApplicationsPage.mockResolvedValue({
      rows: [applicationRow({ childFirstName: 'Ela', childLastName: 'Yıldız', status: 'pending' })],
      nextCursor: null,
    });
    renderPage();

    const goster = await screen.findByText(DASHBOARD_METIN.kurucu.kura.basvurulariGoster);
    await user.click(goster);
    expect(await screen.findByText('Ela Yıldız')).toBeInTheDocument();
  });

  it('owner: finans özeti aylık veri taşıyorsa "Gelir-Gider (Son 12 Ay)" grafiği render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchFinanceSummary.mockResolvedValue(
      financeSummary({ aylik: [{ ay: '2026-07', gelir: 10000, gider: 4000 }] }),
    );
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.kurucu.finans.baslik)).toBeInTheDocument();
  });

  it('owner: finans özeti boşsa (yeni org) grafik render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.queryByText(DASHBOARD_METIN.kurucu.finans.baslik)).not.toBeInTheDocument();
  });

  // G30 Faz 5/D — Kura Durumu şeridinin GERÇEK geri sayımı.
  describe('geri sayım (G30 Faz 5/D)', () => {
    function gelecekTarih(gunSonra: number): string {
      const d = new Date();
      d.setDate(d.getDate() + gunSonra);
      const yil = d.getFullYear();
      const ay = String(d.getMonth() + 1).padStart(2, '0');
      const gun = String(d.getDate()).padStart(2, '0');
      return `${yil}-${ay}-${gun}`;
    }

    it('draft + plannedDate gelecekte: "N gün kaldı" gösterir', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft', plannedDate: gelecekTarih(5) })]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.getByText(DASHBOARD_METIN.kurucu.kura.sayac.kalanGun(5))).toBeInTheDocument();
    });

    it('draft + plannedDate bugün: "Bugün" gösterir', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft', plannedDate: gelecekTarih(0) })]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.getByText(DASHBOARD_METIN.kurucu.kura.sayac.bugun)).toBeInTheDocument();
    });

    it('draft + plannedDate geçmişte: "Tarih geçti" uyarı tonuyla gösterir', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft', plannedDate: gelecekTarih(-2) })]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.getByText(DASHBOARD_METIN.kurucu.kura.sayac.tarihGecti)).toBeInTheDocument();
    });

    it('plannedDate NULL: geri sayım satırı hiç render edilmez (Faz 3 davranışı AYNEN)', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft', plannedDate: null })]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.queryByText(DASHBOARD_METIN.kurucu.kura.sayac.bugun)).not.toBeInTheDocument();
      expect(screen.queryByText(/gün kaldı/)).not.toBeInTheDocument();
      expect(screen.queryByText(DASHBOARD_METIN.kurucu.kura.sayac.tarihGecti)).not.toBeInTheDocument();
    });

    it('status=drawn + plannedDate DOLU: geri sayım gizlenir, badge/link DEĞİŞMEZ', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'drawn', plannedDate: gelecekTarih(3) })]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.getByText(LOTTERY_METIN.cekim.durum.drawn)).toBeInTheDocument();
      expect(screen.queryByText(/gün kaldı/)).not.toBeInTheDocument();
    });

    it('status=approved + plannedDate DOLU: geri sayım gizlenir', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([
        lotteryRow({ status: 'approved', approvedAt: '2026-08-10T00:00:00Z', plannedDate: gelecekTarih(3) }),
      ]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.queryByText(/gün kaldı/)).not.toBeInTheDocument();
    });

    // G41 Kura v2 Görev 15 (§6.1 son madde) — locked → SAAT hassasiyetli
    // tören geri sayımı (geriSayimBicimle) + 'Kilitli' rozeti.
    it('status=locked + ceremonyAt: tören geri sayımı + "Kilitli" rozeti gösterir', async () => {
      vi.setSystemTime(new Date('2026-08-15T12:00:00Z'));
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchDashboardStats.mockResolvedValue(stats());
      mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
      mockedFetchLotteries.mockResolvedValue([
        lotteryRow({ status: 'locked', lockedAt: '2026-08-15T11:00:00Z', ceremonyAt: '2026-08-18T12:00:00Z' }),
      ]);
      renderPage();

      await screen.findByText('Veli Toplantısı');
      expect(screen.getByText(LOTTERY_METIN.cekim.durum.locked)).toBeInTheDocument();
      expect(screen.getByText(DASHBOARD_METIN.kurucu.kura.torenGeriSayimi('3 gün 0 saat'))).toBeInTheDocument();
    });
  });
});

describe('DashboardPage — G30 Faz 3: yönetici (görevler/akış/kura hazırlığı/servis)', () => {
  function adminOrg() {
    return orgValue({ organization: membership('admin'), memberships: [membership('admin')] });
  }

  it('bekleyen madde varsa "Bugünkü Görevler" listelenir; işaretlenince üstü çizilir', async () => {
    const user = userEvent.setup();
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchPendingCounts.mockResolvedValue(pendingCounts({ mazeret: 2 }));
    renderPage();

    const madde = await screen.findByText(DASHBOARD_METIN.yonetici.gorevler.madde.mazeret(2));
    const kutu = screen.getByRole('checkbox');
    expect(kutu).not.toBeChecked();
    await user.click(kutu);
    expect(kutu).toBeChecked();
    expect(madde).toHaveClass('line-through');
  });

  it('bekleyen madde + raporsuz sınıf yoksa "Bugünkü Görevler" kartı render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats({ classesWithoutReportToday: 0 }));
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.queryByText(DASHBOARD_METIN.yonetici.gorevler.baslik)).not.toBeInTheDocument();
  });

  it('"Günün Akışı" her zaman 7 dilimle render edilir, geçerli saatte "ŞİMDİ" rozeti gösterir', async () => {
    vi.setSystemTime(new Date('2026-08-19T06:30:00.000Z')); // 09:30 İstanbul — "Etkinlik" dilimi
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.yonetici.akis.baslik)).toBeInTheDocument();
    const etkinlikSatiri = screen.getByText('Etkinlik').closest('li');
    expect(etkinlikSatiri ? within(etkinlikSatiri).getByText('ŞİMDİ') : null).toBeInTheDocument();
    vi.useRealTimers();
  });

  // G41 Kura v2 Görev 15 (§6.1 son madde) — checklist 5 maddeye taşındı;
  // kurallar/gruplar tanımlı + sınıf eşleşmesi + tören saati üçü DOLU
  // (grup class_ids taşıyor, ceremonyAt SET), kilit/tören henüz DEĞİL
  // (status='draft').
  // Y4-8 F9 — maddeler artık tek "Kura" kartının "Hazırlık" alt başlığı altında.
  it('kura satırı VARSA "Hazırlık" alt başlığı 5 maddeyi durumuyla gösterir (kilitlenmemiş)', async () => {
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({
        status: 'draft',
        lockedAt: null,
        ceremonyAt: '2027-03-01T09:00:00Z',
        criteria: {
          version: 2,
          template: 'ozel',
          reference_date: '2026-09-30',
          show_initials: false,
          age_groups: [
            {
              key: 'bes_yas',
              label: '5 Yaş',
              min_months: 57,
              max_months: 71,
              quota: 20,
              reserve_count: 5,
              class_ids: ['11111111-1111-1111-1111-111111111111'],
            },
          ],
          priority_tiers: [],
          family_unit: false,
          balance: { gender: false, age: false },
          inclusion_max_per_class: 2,
          class_capacity_max: 20,
        },
      }),
    ]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(await screen.findByRole('region', { name: DASHBOARD_METIN.kurucu.kura.hazirlikBaslik })).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.kuraHazirlik.kurallarTanimli)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.kuraHazirlik.siniflarEslesti)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.kuraHazirlik.torenSaatiVar)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.kuraHazirlik.kilitliDegil)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.kuraHazirlik.torenYapilmadi)).toBeInTheDocument();
  });

  it('servis güzergahı yoksa boş-durum gösterir (gizlenmez)', async () => {
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.yonetici.servis.bos.baslik)).toBeInTheDocument();
  });

  it('servis güzergahı varsa ad + öğrenci sayısını gösterir', async () => {
    mockedUseOrganization.mockReturnValue(adminOrg());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchServiceRoutes.mockResolvedValue([serviceRouteRow({ id: 'route-1', name: 'Merkez Servisi' })]);
    mockedFetchRouteChildCounts.mockResolvedValue(new Map([['route-1', 9]]));
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText('Merkez Servisi')).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.servis.ogrenciSayisi(9))).toBeInTheDocument();
  });
});

// Y4-9b — Tahsilat Özeti ve Kategori Kırılımı yalnız kurucu / yönetici "Finans" bölümünde çizilir;
// muhasebe panosu kalktığı için bileşen iddiaları kurucu panosuna taşındı (değerler aynı).
describe('DashboardPage — Finans bölümü: tahsilat özeti ve kategori kırılımı', () => {
  it('Tahsilat Özeti 4 değeri doğru gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchFinanceSummary.mockResolvedValue(
      financeSummary({ toplam_gelir: 100000, toplam_gider: 40000, net: 60000, tahsilat_orani: 92 }),
    );
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.muhasebeci.tahsilat.baslik)).toBeInTheDocument();
    expect(screen.getByText(formatTutar(100000))).toBeInTheDocument();
    expect(screen.getByText(formatTutar(40000))).toBeInTheDocument();
    expect(screen.getByText(formatTutar(60000))).toBeInTheDocument();
    expect(screen.getByText('%92')).toBeInTheDocument();
  });

  it('G93-B — Tahsilat Özeti ızgarası 375te tek sütun (grid-cols-1 sm:grid-cols-2 lg:grid-cols-4)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchFinanceSummary.mockResolvedValue(
      financeSummary({ toplam_gelir: 100000, toplam_gider: 40000, net: 60000, tahsilat_orani: 92 }),
    );
    renderPage();

    await screen.findByText('Veli Toplantısı');
    const baslik = screen.getByText(DASHBOARD_METIN.muhasebeci.tahsilat.baslik);
    const izgara = baslik.nextElementSibling as HTMLElement;
    expect(izgara.className).toMatch(/\bgrid-cols-1\b/);
    expect(izgara.className).toMatch(/\bsm:grid-cols-2\b/);
    expect(izgara.className).toMatch(/\blg:grid-cols-4\b/);
    expect(izgara.className).not.toMatch(/(^|\s)grid-cols-2\b/);
  });

  it('gider kaydı yoksa Kategori Kırılımı boş-durum gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.muhasebeci.kategori.bos.baslik)).toBeInTheDocument();
  });

  it('gider kaydı varsa kategori satırı gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchFinanceSummary.mockResolvedValue(
      financeSummary({ kategori_dagilimi: [{ category: 'mutfak-gida', toplam: 5000 }] }),
    );
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText('Mutfak/Gıda')).toBeInTheDocument();
    expect(screen.queryByText(DASHBOARD_METIN.muhasebeci.kategori.bos.baslik)).not.toBeInTheDocument();
  });
});

// G112 K-G112-4 — eğitim yılı ayarı bayatlayınca (okul yıl devrini yapmamış) kurucu/yönetici
// panosunun "Dikkat Gerektirenler" kartı, sayaçlar sıfır olsa bile, ayar sayfasına bağlanan
// metin rozetli bir satır gösterir. Ayar satırı hiç yoksa (türetilmiş yıl her zaman günceldir)
// satır çıkmaz — varsayılan mock bunu zaten kilitler.
describe('DashboardPage — G112: eğitim yılı devri hatırlatması (K-G112-4)', () => {
  it('owner: ayar bayatsa sayaçlar sıfır olsa da "Eğitim yılını devredin" satırı ayar sayfasına bağlanır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedUseCariYil.mockReturnValue({ yil: '2020-2021', kaynak: 'ayar', isPending: false });
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByText(DASHBOARD_METIN.dikkat.baslik)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Eğitim yılını devredin/ });
    expect(link).toHaveAttribute('href', '/settings/okul/egitim-yili');
    expect(within(link).getByText(DASHBOARD_METIN.dikkat.yilDevri.rozet)).toBeInTheDocument();
  });

  it('owner: ayar güncel yılı gösteriyorsa hatırlatma yoktur ve sayaçlar sıfırken kart HİÇ render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchDashboardStats.mockResolvedValue(stats());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedUseCariYil.mockReturnValue({ yil: defaultAcademicYear(new Date()), kaynak: 'ayar', isPending: false });
    renderPage();

    await screen.findByText('Veli Toplantısı');
    expect(screen.queryByText(DASHBOARD_METIN.dikkat.baslik)).not.toBeInTheDocument();
  });
});

// Y4-8 (F7, F8, F9) — kurucu ile yönetici aynı 12 bloklu panoyu görür. Dolu fikstür: çok kampüs +
// "Tüm kampüsler", kura var, bekleyen sayaçlar > 0, raporsuz sınıf > 0, güzergah var.
describe('DashboardPage — Y4-8: tek pano (kurucu = yönetici)', () => {
  const PANO_BLOK_SIRASI = [
    'selamlama',
    'dikkat',
    'yoklama-karti',
    'gorevler',
    'raporsuz-sinif',
    'aidat',
    'sayaclar',
    'kampus-kirilimi',
    'kura',
    'finans',
    'servis',
    'duyurular',
  ];

  function konum(id: string, name: string) {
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

  function doluFikstur(rol: 'owner' | 'admin') {
    mockedUseOrganization.mockReturnValue(orgValue({ organization: membership(rol), memberships: [membership(rol)] }));
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [konum('loc-1', 'Merkez'), konum('loc-2', 'Bahçelievler')],
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    mockedFetchDashboardStats.mockResolvedValue(stats({ classesWithoutReportToday: 2, overdueInvoices: 3 }));
    mockedFetchDashboardStatsByLocation.mockResolvedValue([
      statsByLocationRow({ locationId: 'loc-1', activeChildren: 10 }),
      statsByLocationRow({ locationId: 'loc-2', activeChildren: 7 }),
    ]);
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedFetchPendingCounts.mockResolvedValue(pendingCounts({ mazeret: 2, izin: 1 }));
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    mockedFetchApplicationsPage.mockResolvedValue({ rows: [applicationRow()], nextCursor: null });
    mockedFetchServiceRoutes.mockResolvedValue([serviceRouteRow()]);
    mockedFetchRouteChildCounts.mockResolvedValue(new Map([['route-1', 9]]));
    mockedFetchFinanceSummary.mockResolvedValue(financeSummary({ aylik: [{ ay: '2026-07', gelir: 10000, gider: 4000 }] }));
  }

  async function panoHazir() {
    await screen.findByText('Veli Toplantısı');
    // Kura ve servis sorguları bloklamaz — bloklar çizilene dek beklenir.
    await screen.findByRole('heading', { name: DASHBOARD_METIN.kurucu.kura.baslik });
    await screen.findByText('Merkez Servisi');
  }

  function blokSirasi(container: HTMLElement): (string | null)[] {
    return Array.from(container.querySelectorAll('[data-pano-blok]')).map((el) => el.getAttribute('data-pano-blok'));
  }

  it.each(['owner', 'admin'] as const)('%s: [data-pano-blok] kimlikleri tasarım sırasıyla 12 blok', async (rol) => {
    doluFikstur(rol);
    const { container } = renderPage();
    await panoHazir();

    expect(blokSirasi(container)).toEqual(PANO_BLOK_SIRASI);
    // Sarmalayıcılar kutu üretmez (boş blok sayfada boşluk bırakmaz).
    for (const el of container.querySelectorAll('[data-pano-blok]')) {
      expect(el).toHaveClass('contents');
    }
  });

  it('owner: "Bugünkü Görevler", "Günün Akışı" ve "Servis Güzergahları" görünür', async () => {
    doluFikstur('owner');
    renderPage();
    await panoHazir();

    expect(screen.getByText(DASHBOARD_METIN.yonetici.gorevler.baslik)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.akis.baslik)).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_METIN.yonetici.servis.baslik)).toBeInTheDocument();
  });

  it('admin: üç sayaç bağlantıdır ve "Son başvuruları göster" vardır', async () => {
    doluFikstur('admin');
    const { container } = renderPage();
    await panoHazir();

    // Kampüs kırılımı sütunları da aynı etiketleri taşır — iddia sayaç bloğuna daraltılır.
    const sayaclar = within(container.querySelector('[data-pano-blok="sayaclar"]') as HTMLElement);
    expect(sayaclar.getByText(DASHBOARD_METIN.istatistik.aktifCocuk).closest('a')).toHaveAttribute('href', '/children');
    expect(sayaclar.getByText(DASHBOARD_METIN.istatistik.sinif).closest('a')).toHaveAttribute('href', '/classes');
    expect(sayaclar.getByText(DASHBOARD_METIN.istatistik.personel).closest('a')).toHaveAttribute('href', '/staff');
    expect(await screen.findByText('Son başvuruları göster')).toBeInTheDocument();
  });

  it.each(['owner', 'admin'] as const)('%s: tek "Kura" kartı, "Hazırlık" alt başlığı altında 5 madde', async (rol) => {
    doluFikstur(rol);
    renderPage();
    await panoHazir();

    expect(screen.getAllByRole('heading', { name: 'Kura' })).toHaveLength(1);
    expect(screen.queryByText('Kura Durumu')).not.toBeInTheDocument();
    expect(screen.queryByText('Kura Hazırlığı')).not.toBeInTheDocument();
    const hazirlik = screen.getByRole('region', { name: 'Hazırlık' });
    expect(within(hazirlik).getByRole('heading', { name: 'Hazırlık' })).toBeInTheDocument();
    expect(within(hazirlik).getAllByRole('listitem')).toHaveLength(5);
    // Kart içi sıra: "Kuraya Git", ardından "Hazırlık", ardından katlanır son başvurular.
    const kart = within(screen.getByRole('heading', { name: 'Kura' }).closest('[data-pano-blok="kura"]') as HTMLElement);
    expect(kart.getByRole('link', { name: DASHBOARD_METIN.kurucu.kura.goruntule })).toBeInTheDocument();
    expect(kart.getByText('Son başvuruları göster')).toBeInTheDocument();
  });

  it.each(['owner', 'admin'] as const)('%s: selamlama açıklaması F8 metnidir', async (rol) => {
    doluFikstur(rol);
    renderPage();
    await panoHazir();

    expect(screen.getByText('Okulun bugünkü durumu ve bekleyen işler aşağıda.')).toBeInTheDocument();
  });

  it.each(['owner', 'admin'] as const)('%s: kura havuz sayımı sorgusu çağrılmaz', async (rol) => {
    doluFikstur(rol);
    renderPage();
    await panoHazir();

    expect(mockedFetchApplicationPoolCount).not.toHaveBeenCalled();
  });
});
