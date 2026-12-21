// apps/web/tests/routes/attendance-history.test.tsx
// /attendance/history (Aşama 9 Görev 6) — salt-okunur
// yoklama geçmişi. attendance-index.test.tsx (Görev 5) kalıbı AYNEN izlenir:
// api katmanları importOriginal ile kısmen mock'lanır (attendanceKeys GERÇEK
// kalır — dailyQuery'nin queryKey'i Görev 5 ile AYNI aile). Radix Select
// (sınıf) + DatePicker (takvim) etkileşimi için jsdom pointer-capture/
// scrollIntoView polyfilleri children-list.test.tsx'ten dosya-yerel kopyalanır.
//
// Sistem saati SABİT tutulur (`vi.setSystemTime`) — date-picker.test.tsx'teki
// AYNI kalıp: "tarih değişimi" testi takvimde BAŞKA bir güne tıklamayı
// gerektirir, gerçek "bugün"e göre değişken bir hedef gün YERİNE deterministik
// sabit bir tarih kullanılır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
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
    fetchGuardianNames: vi.fn(),
    // G22 Faz 5 fix turu 2 (bulgu 1) — fetchGuardianNames İLE AYNI mock kalıbı.
    fetchContactNames: vi.fn(),
  };
});
// G109 T7 — sayfa başlığındaki "Dışa aktar" menüsü çıktının kampüs etiketini `useLocations`dan alır;
// `useLocations` LocationProvider ister. Bu dosya `vi.resetAllMocks()` kullandığından mock DÜZ
// işlevdir (`vi.fn()` her testte sıfırlanırdı).
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: () => ({
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: () => undefined,
    refetch: () => undefined,
  }),
}));
// G109 T7 — menünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme ve
// window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchClasses } from '../../src/features/classes/api';
import { fetchDailySheet, fetchGuardianNames, fetchContactNames } from '../../src/features/attendance/api';
import { xlsxIndir } from '../../src/lib/excel';
import { belgeAdiylaYazdir } from '../../src/lib/print';
import { createQueryClient } from '../../src/lib/query';
import { UI_METIN } from '../../src/components/ui/messages';
import { NAV_METIN } from '../../src/components/layout/messages';
import { ATTENDANCE_METIN } from '../../src/features/attendance/messages';
import AttendanceHistoryPage from '../../src/routes/attendance/history';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchDailySheet = vi.mocked(fetchDailySheet);
const mockedFetchGuardianNames = vi.mocked(fetchGuardianNames);
const mockedFetchContactNames = vi.mocked(fetchContactNames);

// 15 Temmuz 2026 Çarşamba — date-picker.test.tsx'teki AYNI sabit tarih.
const SABIT_TARIH = new Date(2026, 6, 15);
const BUGUN = format(SABIT_TARIH, 'yyyy-MM-dd');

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
    // G22 Faz 5 fix turu 1 — DailySheetRow'un YENİ alanı (bkz. features/
    // attendance/api.ts); bu ekranın odağı DEĞİL, fixture tip uyumu için.
    pickedUpByContact: null,
    note: null,
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AttendanceHistoryPage /> },
      { path: '/attendance', element: <p>Bugünkü Yoklama Sayfası</p> },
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
  // children-list.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  vi.setSystemTime(SABIT_TARIH);
});

afterEach(() => {
  // date-picker.test.tsx'teki AYNI kalıp — sahte saatin sonraki dosyalara SIZMAMASI için.
  vi.useRealTimers();
});

describe('AttendanceHistoryPage — satır render', () => {
  it('satırlar render edilir: saat + veli adı eşlenir, not gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir({
        status: 'present',
        checkInAt: '2026-07-15T05:30:00.000Z',
        checkOutAt: '2026-07-15T12:00:00.000Z',
        pickedUpBy: 'g-1',
        note: 'Ateşi vardı',
      }),
    ]);
    mockedFetchGuardianNames.mockResolvedValue({ 'g-1': 'Ayşe Aydın' });
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-1', BUGUN);
    await waitFor(() => expect(mockedFetchGuardianNames).toHaveBeenCalledWith('org-1', ['g-1']));

    await screen.findByText('Ayşe Aydın');
    expect(screen.getByText(format(new Date('2026-07-15T05:30:00.000Z'), 'HH:mm'))).toBeInTheDocument();
    expect(screen.getByText(format(new Date('2026-07-15T12:00:00.000Z'), 'HH:mm'))).toBeInTheDocument();
    expect(screen.getByText('Ateşi vardı')).toBeInTheDocument();
    expect(screen.getByText(ATTENDANCE_METIN.durum.present)).toBeInTheDocument();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması ATTENDANCE_METIN.gecmisSayfa.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.gecmisSayfa.aciklama)).toBeInTheDocument();
  });

  it('işaretsiz satırda nötr (neutral) "İşaretlenmedi" rozeti gösterir; teslim/not "—" görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    // pickedUpBy null olduğundan toplu veli sorgusu hiç ATILMAZ (api.ts
    // sözleşmesi: boş ids sorgu atmaz — burada bir adım öteye taşınıp
    // çağıranın da gereksiz sorgu YAPMADIĞI doğrulanıyor).
    expect(mockedFetchGuardianNames).not.toHaveBeenCalled();
    expect(mockedFetchContactNames).not.toHaveBeenCalled();

    const rozet = screen.getByText(ATTENDANCE_METIN.durum.isaretsiz);
    expect(rozet.className).toContain('bg-semantic-neutral-bg');
  });

  // G22 Faz 5 fix turu 2 (bulgu 1) — teslim onaylı bir "kişi"ye (child_
  // contacts, veli DEĞİL) yapılmışsa `pickedUpBy` null, `pickedUpByContact`
  // dolu gelir; ÖNCEDEN bu durumda '—' görünüyordu (devir tutanağı EKSİK
  // bildiriyordu). fetchGuardianNames'in HİÇ çağrılmadığı (guardianIds boş)
  // AYRICA doğrulanır — iki sorgu birbirinden BAĞIMSIZ.
  it('onaylı-kişi bazlı teslimde (pickedUpByContact dolu, pickedUpBy boş) kişinin adı gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([
      satir({ status: 'present', pickedUpBy: null, pickedUpByContact: 'c-1' }),
    ]);
    mockedFetchContactNames.mockResolvedValue({ 'c-1': 'Komşu Fatma' });
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchGuardianNames).not.toHaveBeenCalled();
    await waitFor(() => expect(mockedFetchContactNames).toHaveBeenCalledWith('org-1', ['c-1']));

    await screen.findByText('Komşu Fatma');
  });
});

describe('AttendanceHistoryPage — tarih', () => {
  it('tarih değişince fetchDailySheet YENİ tarihle tekrar çağrılır (yeni query key)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-1', '2026-07-15');

    // DatePicker tetiğinin erişilebilir adı, ilişkili <label for> YÜZÜNDEN
    // ("gecmis-tarih") görünen tarih metni DEĞİL, Label'ın kendisi ("Tarih")
    // olur — labelable elemanlarda (button DAHİL) accname hesaplamasında
    // ilişkili label metni içerik metnine ÖNCELİKLİDİR (date-picker.test.tsx
    // bunu HİÇ test etmiyor çünkü orada standalone, id/label YOK).
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.kontroller.tarih }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '10 Temmuz 2026 Cuma' }));

    await waitFor(() => expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-1', '2026-07-10'));
  });

  it('gelecek tarihler DatePicker\'da kapalı (disableFuture)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.kontroller.tarih }));
    await screen.findByRole('grid');

    expect(screen.getByRole('button', { name: '16 Temmuz 2026 Perşembe' })).toBeDisabled();
  });
});

describe('AttendanceHistoryPage — geri aksiyon', () => {
  // K-G113-15 — "Bugünkü Yoklama" başlık eylemi kaldırıldı: bugünkü yoklamaya dönüş "Yoklama
  // sekmeleri" satırındaki Bugün sekmesidir; aynı hedefe giden ikinci bir başlık bağlantısı yoktur.
  it('K-G113-15 — Bugün sekmesi (Yoklama sekmeleri) /attendance\'a gider; "Bugünkü Yoklama" başlık bağlantısı YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const sekmeSatiri = screen.getByRole('navigation', { name: 'Yoklama sekmeleri' });
    const sekme = within(sekmeSatiri).getByRole('link', { name: NAV_METIN.sekme.bugun });
    expect(sekme).toHaveAttribute('href', '/attendance');
    expect(screen.queryByRole('link', { name: 'Bugünkü Yoklama' })).not.toBeInTheDocument();
  });
});

describe('AttendanceHistoryPage — yükleniyor/hata/boş', () => {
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

  it('birden fazla sınıf varken henüz seçim yoksa "Sınıf seçilmedi" boş-durumu gösterir; fetchDailySheet ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik)).toBeInTheDocument();
    expect(mockedFetchDailySheet).not.toHaveBeenCalled();
  });

  it('sınıf listesi BOŞ (fetchClasses → []) → owner/admin bağlamında AYRI metin yok, "Sınıf seçilmedi" (gecmisSayfa.sinifSecilmedi) kalır (A9 devri — Aşama 10 Görev 1)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik)).toBeInTheDocument();
    expect(mockedFetchDailySheet).not.toHaveBeenCalled();
  });
});

describe('AttendanceHistoryPage — sınıf seçimi', () => {
  it('Select\'ten başka bir sınıf seçilince günlük liste o sınıfla yeniden yüklenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    mockedFetchDailySheet.mockResolvedValue([satir()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik);

    const trigger = screen.getByRole('combobox', { name: ATTENDANCE_METIN.kontroller.sinif });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    await waitFor(() => expect(mockedFetchDailySheet).toHaveBeenCalledWith('org-1', 'class-2', BUGUN));
    await screen.findByText('Zeynep Aydın');
  });
});

// G109 T7 — sayfa başlığındaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Tanım ve sütun
// ayrıntıları tests/features/attendance-disa-aktarim.test.ts'te; burada yalnız ekran bağlantısı sınanır.
describe('AttendanceHistoryPage — Dışa aktar menüsü (G109)', () => {
  it('sınıf seçilmediyse menü tetiği pasiftir ve nedeni title olarak taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    renderPage();

    await screen.findByText(ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', ATTENDANCE_METIN.disaAktar.sinifSecilmedi);
  });

  it('satırlar yüklenince tetik etkinleşir; Excel öğesi xlsxIndir\'i yoklama çizelgesi dosya adıyla çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() =>
      expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'yoklama-cizelgesi' })),
    );
  });

  it('PDF öğesi belge adıyla yazdırmayı başlatır: "Yoklama Çizelgesi"', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));

    await waitFor(() => expect(belgeAdiylaYazdir).toHaveBeenCalledWith('Yoklama Çizelgesi'));
  });

  // K-G113-15 — başlıkta tek eylem "Dışa aktar" menüsüdür: eskiden onun solunda duran secondary "Bugünkü
  // Yoklama" bağlantısı kalktı (bugünkü yoklama sekme satırındaki Bugün sekmesidir). Bu yüzden sıra
  // iddiası yerini "menü tetiği var, başlıkta bağlantı yok" iddiasına bıraktı.
  it('başlıkta tek eylem Dışa aktar tetiğidir: tetik VAR, "Bugünkü Yoklama" bağlantısı YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present' })]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bugünkü Yoklama' })).not.toBeInTheDocument();
  });

  // Teslim alan adları (veli) çözülmeden dışa aktarılırsa çıktıda teslim alan sütunu boş kalırdı;
  // ad sorgusu sürerken tetik kapalı kalır.
  it('teslim alan adı sorgusu sürerken tetik kapalıdır (title "Veriler yükleniyor")', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockResolvedValue([satir({ status: 'present', pickedUpBy: 'g-1' })]);
    mockedFetchGuardianNames.mockReturnValue(new Promise(() => {}));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.yukleniyor);
  });

  // Günlük yoklama sorgusu hata verince başlık görünür kalır; kapalı tetiğin ipucu "kayıt yok" değil
  // "yüklenemedi" olmalı (kayıt var olabilir, okunamadı). Sorgu istemcisi bir kez yeniden dener
  // (yaklaşık bir saniye), bu yüzden hata kartı üç saniyeye kadar beklenir.
  it('günlük yoklama sorgusu hata verince tetik kapalıdır (title "Veriler yüklenemedi")', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchDailySheet.mockRejectedValue(new Error('x'));
    renderPage();

    await screen.findByRole('button', { name: ATTENDANCE_METIN.hata.tekrarDene }, { timeout: 3000 });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.yuklenemedi);
  });
});
