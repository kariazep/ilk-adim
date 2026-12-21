// apps/web/tests/routes/attendance-index.test.tsx
// /attendance (Aşama 9 Görev 5) — tablet öncelikli günlük yoklama ekranı.
// children-list.test.tsx/classes-detail.test.tsx kalıbı: api katmanları
// importOriginal ile kısmen mock'lanır (attendanceKeys/mapAttendanceError
// GERÇEK kalır — brief §Global Constraints: hata sözleşmesi
// `error.message.includes(literal)` gerçek fonksiyonla doğrulanmalı).
// Toast doğrulaması gerçek <Toaster/> render edilip metin aranarak yapılır
// (children-form.test.tsx'teki AYNI kalıp) — toast.* MOCK'LANMAZ.
//
// Radix Select (sınıf seçimi) etkileşimi — jsdom pointer-capture/
// scrollIntoView polyfilleri children-list.test.tsx'ten dosya-yerel kopyalanır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { DailySheetRow } from '../../src/features/attendance/api';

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
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
vi.mock('../../src/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance/api')>();
  return {
    ...actual,
    fetchDailySheet: vi.fn(),
    saveAttendance: vi.fn(),
    fetchPickupGuardians: vi.fn(),
  };
});
// Dalga 3 Görev 16 — "Bekleyen Mazeretler" paneli. `BekleyenMazeretler` bu
// modülün `fetchPendingAbsenceNotices`ini DOĞRUDAN `useQuery` içinde çağırır
// (özel bir hook'a sarmalanmaz) — modül seviyesinde mock burada (owner rolünde panel HER ZAMAN render
// edilir, mock'lanmazsa gerçek supabase çağrısı denenir).
vi.mock('../../src/features/absence/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/absence/api')>();
  return {
    ...actual,
    fetchPendingAbsenceNotices: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchClasses } from '../../src/features/classes/api';
import { attendanceKeys, fetchDailySheet, saveAttendance, fetchPickupGuardians } from '../../src/features/attendance/api';
import { fetchPendingAbsenceNotices } from '../../src/features/absence/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { ATTENDANCE_METIN, formatTumunuGeldiBasarili, mapAttendanceError } from '../../src/features/attendance/messages';
import { NAV_METIN } from '../../src/components/layout/messages';
import AttendancePage from '../../src/routes/attendance';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchDailySheet = vi.mocked(fetchDailySheet);
const mockedSaveAttendance = vi.mocked(saveAttendance);
const mockedFetchPickupGuardians = vi.mocked(fetchPickupGuardians);
const mockedFetchPendingAbsenceNotices = vi.mocked(fetchPendingAbsenceNotices);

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

function satir(overrides: Partial<DailySheetRow> = {}): DailySheetRow {
  return {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    status: null,
    checkInAt: null,
    checkOutAt: null,
    pickedUpBy: null,
    // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — ÖNCEDEN select'te
    // yoktu, ÖNCEDEN her yeniden-kayıtta sessizce siliniyordu.
    pickedUpByContact: null,
    note: null,
    ...overrides,
  };
}

const BUGUN = format(new Date(), 'yyyy-MM-dd');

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
  // children-list.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  // Dalga 3 Görev 16 — Bekleyen Mazeretler paneli varsayılanı (talep yok);
  // panel bu dosyanın HER testinde render edilir.
  mockedFetchPendingAbsenceNotices.mockResolvedValue([]);
});

describe('AttendancePage — satır render', () => {
  it('satırlar render edilir; işaretsiz satırda toggle\'ın hiçbir segmenti seçili DEĞİL', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir(),
      satir({ childId: 'child-2', firstName: 'Elif', lastName: 'Kaya', status: 'present' }),
    ]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-1', BUGUN);

    const satirlar = screen.getAllByRole('listitem');
    expect(satirlar).toHaveLength(2);

    const zeynepSatiri = within(satirlar[0]);
    expect(zeynepSatiri.getByText('Zeynep Aydın')).toBeInTheDocument();
    for (const radio of zeynepSatiri.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }
    // işaretsiz satırda "Detay" disabled (status===null).
    expect(zeynepSatiri.getByRole('button', { name: ATTENDANCE_METIN.satir.detay })).toBeDisabled();

    const elifSatiri = within(satirlar[1]);
    expect(elifSatiri.getByRole('radio', { name: 'Geldi' })).toHaveAttribute('aria-checked', 'true');
    expect(elifSatiri.getByRole('button', { name: ATTENDANCE_METIN.satir.detay })).toBeEnabled();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması ATTENDANCE_METIN.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.aciklama)).toBeInTheDocument();
  });
});

describe('AttendancePage — toggle → optimistic upsert', () => {
  it('toggle tıklaması TEK entry ile saveAttendance çağırır + cache optimistic güncellenir + invalidateQueries SPY-KİLİTLİ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    // Mutasyonun ÇÖZÜLMEDİĞİ bir an yakalanacak — optimistic güncelleme
    // sunucu yanıtından ÖNCE ekranda görünmeli.
    let cozSaveAttendance: (value: number) => void = () => {};
    mockedSaveAttendance.mockReturnValue(
      new Promise<number>((resolve) => {
        cozSaveAttendance = resolve;
      }),
    );
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın');
    // İnceleme düzeltmesi (Important) — mutlu yolda AttendanceToggle'ın
    // REMOUNT OLMADIĞINI kilitler (fokus/CSS-transition kaybı riski):
    // tıklama ÖNCESİ DOM node referansı alınır, mutasyon BAŞARIYLA
    // sonuçlandıktan SONRA AYNI node (`toBe`, referans eşitliği) olmalı —
    // `key={mutation.failureCount}` yalnız TERMİNAL hatada değişir, mutlu
    // yolda hep 0 kalır (attendance-row.tsx'teki kaynak-doğrulamalı yorum).
    const radioOncesi = screen.getByRole('radio', { name: 'Geldi' });
    await user.click(radioOncesi);

    expect(mockedSaveAttendance).toHaveBeenCalledWith({
      organizationId: 'org-1',
      classId: 'class-1',
      date: BUGUN,
      entries: [
        {
          childId: 'child-1',
          status: 'present',
          checkInAt: null,
          checkOutAt: null,
          pickedUpBy: null,
          pickedUpByContact: null,
          note: null,
        },
      ],
    });

    // Optimistic — sunucu yanıtı GELMEDEN ekran zaten "Geldi" gösterir.
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Geldi' })).toHaveAttribute('aria-checked', 'true'));

    cozSaveAttendance(1);
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: attendanceKeys.daily('org-1', 'class-1', BUGUN) }),
    );

    // Başarı sonrası da AYNI DOM node — remount OLMADI.
    expect(screen.getByRole('radio', { name: 'Geldi' })).toBe(radioOncesi);
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — status toggle
  // (attendance-row.tsx) DİĞER alanları (checkInAt/checkOutAt/pickedUpBy/
  // note) satırın MEVCUT değerleriyle korur; pickedUpByContact İSTİSNA
  // DEĞİLDİ — ÖNCEDEN eklenmediğinden bir contact seçimini SESSİZCE
  // null'a ÇEKİYORDU. Bu test satırın ONAYLI KİŞİ'ye teslim edilmiş
  // olarak GELMESİNİ, toggle'ın bunu KORUMASINI kilitler.
  it('status toggle mevcut pickedUpByContact\'ı KORUR (sessizce null\'a çekmez)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ pickedUpByContact: 'c-1' })]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('radio', { name: 'Geldi' }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: null, pickedUpByContact: 'c-1' });
  });

  it('hata → toast Türkçe mesaj gösterir + cache eski değere GERİ DÖNER (rollback)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    mockedSaveAttendance.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('radio', { name: 'Geldi' }));

    await screen.findByText(mapAttendanceError(new Error('gecersiz_girdi')));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Geldi' })).toHaveAttribute('aria-checked', 'false'));
  });
});

describe('AttendancePage — Tümünü Geldi İşaretle', () => {
  it('yalnız İŞARETSİZ satırları present yapan TEK saveAttendance çağrısı gönderir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir({ childId: 'child-1', firstName: 'Zeynep' }),
      satir({ childId: 'child-2', firstName: 'Elif', status: 'excused' }),
      satir({ childId: 'child-3', firstName: 'Ali', checkInAt: '2026-07-29T05:00:00.000Z' }),
    ]);
    mockedSaveAttendance.mockResolvedValue(2);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.tumunuGeldi }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    expect(mockedSaveAttendance).toHaveBeenCalledWith({
      organizationId: 'org-1',
      classId: 'class-1',
      date: BUGUN,
      entries: [
        {
          childId: 'child-1',
          status: 'present',
          checkInAt: null,
          checkOutAt: null,
          pickedUpBy: null,
          pickedUpByContact: null,
          note: null,
        },
        {
          childId: 'child-3',
          status: 'present',
          checkInAt: '2026-07-29T05:00:00.000Z',
          checkOutAt: null,
          pickedUpBy: null,
          pickedUpByContact: null,
          note: null,
        },
      ],
    });
    await screen.findByText(formatTumunuGeldiBasarili(2));
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — "Tümünü Geldi
  // İşaretle" DE (attendance-row.tsx'in tek-satır toggle'ıyla AYNI kırık
  // ailesi) mevcut pickedUpByContact'ı KORUMALI.
  it('"Tümünü Geldi İşaretle" mevcut pickedUpByContact\'ı KORUR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir({ childId: 'child-1', firstName: 'Zeynep', pickedUpByContact: 'c-1' }),
    ]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.tumunuGeldi }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: null, pickedUpByContact: 'c-1' });
  });

  it('hiç işaretsiz satır yoksa (hepsi işaretli) buton disabled', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir({ status: 'present' }),
      satir({ childId: 'child-2', firstName: 'Elif', status: 'absent' }),
    ]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: ATTENDANCE_METIN.tumunuGeldi })).toBeDisabled();
    expect(mockedSaveAttendance).not.toHaveBeenCalled();
  });
});

describe('AttendancePage — sekme satırı', () => {
  // K-G113-15 — "Geçmiş" başlık eylemi kaldırıldı: G113 T8'de aynı ad ve aynı hedefle iki bağlantı vardı
  // (başlık eylemi ve "Yoklama sekmeleri" satırındaki sekme). Artık bağlantı yalnız sekmedir. Yükleme
  // dalında da sekme satırı çizildiğinden tek bağlantı sayımı ANA DAL beklendikten sonra yapılır (tek sınıf +
  // boş çizelge = ana dalın boş durumu); yoksa eski kodda da yükleme anında tek bağlantı görünür ve iddia
  // sahte yeşil geçerdi.
  it('"Geçmiş" yalnız sekme satırında (başlık eylemi yok)', async () => {
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([]);

    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();
    const sekmeSatiri = await screen.findByRole('navigation', { name: 'Yoklama sekmeleri' });
    const sekme = within(sekmeSatiri).getByRole('link', { name: NAV_METIN.sekme.gecmis });
    expect(sekme).toHaveAttribute('href', '/attendance/history');
    await screen.findByText(ATTENDANCE_METIN.bos.cocukYok.baslik);
    expect(screen.getAllByRole('link', { name: NAV_METIN.sekme.gecmis })).toHaveLength(1);
  });

  // Y4-3 — yoklama grubuna dördüncü sekme olarak Mazeret Kayıtları eklendi (kurucu + yönetici).
  it('G113 T8 — H1 grup adıdır ("Yoklama") ve sekme satırı Bugün · Geçmiş · Devamsızlık uyarıları · Mazeret Kayıtları sekmelerini taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Yoklama' })).toBeInTheDocument();
    const sekmeSatiri = await screen.findByRole('navigation', { name: 'Yoklama sekmeleri' });
    const baglantilar = within(sekmeSatiri).getAllByRole('link');
    expect(baglantilar.map((baglanti) => baglanti.textContent)).toEqual([
      NAV_METIN.sekme.bugun,
      NAV_METIN.sekme.gecmis,
      NAV_METIN.sekme.devamsizlikUyarilari,
      NAV_METIN.sekme.mazeretKayitlari,
    ]);
    // Test yolu '/' olduğundan hiçbir sekme aktif değildir.
    for (const baglanti of baglantilar) {
      expect(baglanti).not.toHaveAttribute('aria-current');
    }
  });
});

describe('AttendancePage — yükleniyor/hata', () => {
  it('sınıf listesi yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sınıf listesi hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: ATTENDANCE_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    await user.click(tekrarDene);

    await screen.findByText('Zeynep Aydın');
  });

  it('günlük yoklama hatasında (sınıf seçiliyken) mesaj + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: ATTENDANCE_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchDailySheet.mockResolvedValue([satir()]);
    await user.click(tekrarDene);

    await screen.findByText('Zeynep Aydın');
  });

  it('sınıfta çocuk yoksa "Bu sınıfta çocuk yok" boş-durumu gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.bos.cocukYok.baslik)).toBeInTheDocument();
  });
});

describe('AttendancePage — sınıf seçimi', () => {
  it('birden fazla sınıf varsa otomatik seçim YOK; Select\'ten seçilince günlük liste yüklenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.bos.sinifYok.baslik)).toBeInTheDocument();
    expect(mockedFetchDailySheet).not.toHaveBeenCalled();

    const trigger = screen.getByRole('combobox', { name: ATTENDANCE_METIN.kontroller.sinif });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    await waitFor(() => expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-2', BUGUN));
    await screen.findByText('Zeynep Aydın');
  });
});

describe('AttendancePage — Detay Sheet', () => {
  it('"Detay" açar; saat + not doldurup Kaydet mevcut status\'u koruyarak TEK entry saveAttendance çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present' })]);
    mockedFetchPickupGuardians.mockResolvedValue([{ guardianId: 'g-1', fullName: 'Ayşe Aydın' }]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.satir.detay }));

    const dialog = await screen.findByRole('dialog');
    expect(mockedFetchPickupGuardians).toHaveBeenCalledWith('org-1', 'child-1');

    const gelisSaati = within(dialog).getByLabelText(ATTENDANCE_METIN.detay.gelisSaati);
    await user.type(gelisSaati, '08:30');
    const notAlani = within(dialog).getByLabelText(ATTENDANCE_METIN.detay.not);
    await user.type(notAlani, 'Ateşi vardı');

    await user.click(within(dialog).getByRole('button', { name: ATTENDANCE_METIN.detay.kaydet }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries).toHaveLength(1);
    expect(cagri?.entries[0]).toMatchObject({
      childId: 'child-1',
      status: 'present',
      pickedUpBy: null,
      note: 'Ateşi vardı',
    });
    // "08:30" günün YEREL tarihiyle kurulmuş bir ISO olmalı (string-parse DEĞİL).
    const beklenenIso = new Date(
      Number(BUGUN.slice(0, 4)),
      Number(BUGUN.slice(5, 7)) - 1,
      Number(BUGUN.slice(8, 10)),
      8,
      30,
    ).toISOString();
    expect(cagri?.entries[0]?.checkInAt).toBe(beklenenIso);
    await screen.findByText(ATTENDANCE_METIN.detay.basarili);
  });

  it('Not alanı maxLength=500 sınırı taşır (A9 devri — Aşama 10 Görev 1)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present' })]);
    mockedFetchPickupGuardians.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.satir.detay }));

    const dialog = await screen.findByRole('dialog');
    const notAlani = within(dialog).getByLabelText(ATTENDANCE_METIN.detay.not);
    expect(notAlani).toHaveAttribute('maxLength', '500');
  });
});
