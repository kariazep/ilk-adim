// apps/web/tests/routes/attendance-mazeret.test.tsx
// Dalga 3 (sağlık & kayıt) Görev 16 Adım 2 — /attendance "Bekleyen
// Mazeretler" paneli (features/attendance/components/bekleyen-mazeretler.tsx).
// attendance-index.test.tsx İLE AYNI sayfa-render kurulumu (sınıf/günlük
// çizelge mock'ları) + YENİ features/absence/api mock'u (panelin KENDİ veri
// katmanı). Odak: panelin dört durumu (iskelet/hata/boş/dolu) + daraltma +
// Onayla (doğrudan, notsuz) + Reddet (ZORUNLU not diyaloğu) + onay/red
// sonrası invalidate zinciri (pending+attendance prefix).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { PendingAbsenceNotice } from '../../src/features/absence/api';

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
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../src/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance/api')>();
  return { ...actual, fetchDailySheet: vi.fn(), saveAttendance: vi.fn(), fetchPickupGuardians: vi.fn() };
});
vi.mock('../../src/features/absence/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/absence/api')>();
  return {
    ...actual,
    fetchPendingAbsenceNotices: vi.fn(),
    resolveAbsenceNotice: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchClasses } from '../../src/features/classes/api';
import { fetchDailySheet } from '../../src/features/attendance/api';
import { fetchPendingAbsenceNotices, resolveAbsenceNotice } from '../../src/features/absence/api';
import { ABSENCE_METIN } from '../../src/features/absence/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import AttendancePage from '../../src/routes/attendance';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchDailySheet = vi.mocked(fetchDailySheet);
const mockedFetchPendingAbsenceNotices = vi.mocked(fetchPendingAbsenceNotices);
const mockedResolveAbsenceNotice = vi.mocked(resolveAbsenceNotice);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: '3-4 yaş',
    capacity: 15,
    academicYear: '2026-2027',
    shift: 'sabah',
    colorIndex: 1,
    childCount: 2,
    teachers: [],
    ...overrides,
  };
}

function notice(overrides: Partial<PendingAbsenceNotice> = {}): PendingAbsenceNotice {
  return {
    id: 'notice-1',
    childId: 'child-1',
    childFirstName: 'Zeynep',
    childLastName: 'Aydın',
    dateFrom: '2026-08-10',
    dateTo: '2026-08-11',
    reasonType: 'hastalik',
    description: 'Ateşi vardı, doktor raporu var.',
    status: 'pending',
    resolutionNote: null,
    createdAt: '2026-08-05T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AttendancePage /> },
      { path: '/attendance/history', element: <p>Yoklama Geçmişi Sayfası</p> },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G20 Faz 5A — bu ekran kolon YOK (yalnız filtre), tek kampüslü kalıp diğer
// route testleriyle AYNI.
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

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchClasses.mockResolvedValue([sinif()]);
  mockedFetchDailySheet.mockResolvedValue([]);
  mockedFetchPendingAbsenceNotices.mockResolvedValue([]);
});

describe('BekleyenMazeretler — görünürlük + durumlar', () => {
  it('owner/admin/teacher panel BAŞLIĞINI görür (attendance.take İLE AYNI rol kümesi)', async () => {
    renderPage();
    expect(await screen.findByText(ABSENCE_METIN.panel.baslik)).toBeInTheDocument();
    expect(mockedFetchPendingAbsenceNotices).toHaveBeenCalledWith('org-1', 'loc-1');
  });

  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchPendingAbsenceNotices.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    await screen.findByText(ABSENCE_METIN.panel.baslik);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // uretilen-belgeler.test.tsx'teki AYNI ders: createQueryClient()
    // retry:1 taşır — `mockRejectedValueOnce` YETMEZ (otomatik yeniden deneme
    // beforeEach'in mockResolvedValue([]) varsayılanına düşer, isError'a HİÇ
    // ULAŞILMAZ). Kalıcı `mockRejectedValue` + uzun timeout.
    mockedFetchPendingAbsenceNotices.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const panel = (await screen.findByTestId('bekleyen-mazeretler')) as HTMLElement;
    const tekrarDene = await within(panel).findByRole(
      'button',
      { name: ABSENCE_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    mockedFetchPendingAbsenceNotices.mockResolvedValue([]);
    await user.click(tekrarDene);

    await waitFor(() => expect(within(panel).queryByText(ABSENCE_METIN.hata.baslik)).not.toBeInTheDocument());
  });

  it('bekleyen talep yoksa boş durum mesajı gösterir', async () => {
    renderPage();
    expect(await screen.findByText(ABSENCE_METIN.panel.bos.baslik)).toBeInTheDocument();
  });

  it('daraltma düğmesi içeriği gizler/gösterir (aria-expanded)', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    const toggle = screen.getByRole('button', { name: ABSENCE_METIN.panel.kapatAria });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggle);
    expect(screen.queryByText('Zeynep Aydın — 10.08.2026 – 11.08.2026')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: ABSENCE_METIN.panel.acAria })).toHaveAttribute('aria-expanded', 'false');
  });

  it('bekleyen talep satırı çocuk adı+aralık+tür+açıklama+sayaç rozetiyle render edilir', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice(), notice({ id: 'notice-2', childFirstName: 'Ada' })]);
    renderPage();

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    expect(screen.getAllByText('Hastalık').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ateşi vardı, doktor raporu var.').length).toBe(2);
    expect(screen.getByText('2')).toBeInTheDocument(); // panel başlığındaki sayaç rozeti
  });

  // Y7-5: mazeret belgesi yolu kalktı. Satır eski biçimde bir belge yolu taşısa bile panel belge düğmesi çizmez.
  it('talep satırında "Belgeyi Görüntüle" düğmesi yok', async () => {
    const eskiBicimliSatir = { ...notice(), documentPath: 'org-1/absence-notices/child-1/rapor.pdf' } as PendingAbsenceNotice;
    mockedFetchPendingAbsenceNotices.mockResolvedValue([eskiBicimliSatir]);
    renderPage();

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    expect(screen.queryByRole('button', { name: 'Belgeyi Görüntüle' })).not.toBeInTheDocument();
    expect(ABSENCE_METIN).not.toHaveProperty('belge');
  });
});

describe('BekleyenMazeretler — Onayla', () => {
  it('Onayla → resolveAbsenceNotice(approve:true, note:null) doğrudan çağrılır (diyalog AÇILMAZ) + başarı toast + invalidate', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    mockedResolveAbsenceNotice.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.onayla }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mockedResolveAbsenceNotice).toHaveBeenCalledWith({
        organizationId: 'org-1',
        noticeId: 'notice-1',
        approve: true,
        note: null,
      }),
    );
    await screen.findByText(ABSENCE_METIN.panel.basari.onaylandi);

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'absence', 'pending'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'absence', 'mine'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'attendance'] });
  });

  it("resolveAbsenceNotice sube_atanmadi hatası verirse Türkçe mesaj gösterir; liste invalidate EDİLMEZ (yalnız gecersiz_durum'a özgü)", async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    mockedResolveAbsenceNotice.mockRejectedValue(new Error('sube_atanmadi'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.onayla }));

    await screen.findByText(ABSENCE_METIN.hatalar.sube_atanmadi);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'absence', 'pending'] });
  });

  // FİX TURU (Dalga 3 final inceleme, (b)-kategorisi bulgu): gecersiz_durum
  // = talep başka bir pencerede zaten çözülmüş (yarış) — hata metni "liste
  // güncellendi" DİYOR, bu yüzden bekleyen listesi GERÇEKTEN invalidate
  // edilmeli (attendance-mazeret.test.tsx'teki Onayla başarı testinin AYNI
  // invalidateSpy kalıbı).
  it('resolveAbsenceNotice gecersiz_durum hatası verirse dürüst mesaj gösterir VE bekleyen listesi invalidate edilir', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    mockedResolveAbsenceNotice.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.onayla }));

    await screen.findByText(ABSENCE_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'absence', 'pending'] });
  });
});

describe('BekleyenMazeretler — Reddet (zorunlu not)', () => {
  it('Reddet → diyalog açılır, not BOŞKEN onay butonu disabled', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.reddet }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: ABSENCE_METIN.panel.redDialog.onaylaButonu })).toBeDisabled();
  });

  it('Reddet → not yazılınca resolveAbsenceNotice(approve:false, not) çağrılır + başarı toast + invalidate', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    mockedResolveAbsenceNotice.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.reddet }));

    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(ABSENCE_METIN.panel.redDialog.notEtiketi, { exact: false }),
      'Belge eksik.',
    );
    await user.click(within(dialog).getByRole('button', { name: ABSENCE_METIN.panel.redDialog.onaylaButonu }));

    await waitFor(() =>
      expect(mockedResolveAbsenceNotice).toHaveBeenCalledWith({
        organizationId: 'org-1',
        noticeId: 'notice-1',
        approve: false,
        note: 'Belge eksik.',
      }),
    );
    await screen.findByText(ABSENCE_METIN.panel.basari.reddedildi);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'attendance'] });
  });

  it('Vazgeç → resolveAbsenceNotice ÇAĞRILMAZ, diyalog kapanır', async () => {
    mockedFetchPendingAbsenceNotices.mockResolvedValue([notice()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın — 10.08.2026 – 11.08.2026');
    await user.click(screen.getByRole('button', { name: ABSENCE_METIN.panel.reddet }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: ABSENCE_METIN.panel.redDialog.vazgec }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockedResolveAbsenceNotice).not.toHaveBeenCalled();
  });
});

// G113 T8 — /attendance artık "Yoklama" grup sayfasıdır: H1 grup adı, hemen altında "Yoklama
// sekmeleri" satırı; mazeret paneli (yukarıdaki describe'ların konusu) aynı sayfada yerinde kalır.
describe('BekleyenMazeretler — grup sayfası başlığı ve sekme satırı (G113 T8)', () => {
  it('admin rolünde H1 "Yoklama", "Yoklama sekmeleri" satırı ve mazeret paneli birlikte görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('admin'));
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Yoklama' })).toBeInTheDocument();
    expect(await screen.findByRole('navigation', { name: 'Yoklama sekmeleri' })).toBeInTheDocument();
    expect(await screen.findByText(ABSENCE_METIN.panel.baslik)).toBeInTheDocument();
  });
});
