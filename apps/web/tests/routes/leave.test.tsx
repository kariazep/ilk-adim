// apps/web/tests/routes/leave.test.tsx
// /leave (Aşama 16 Dalga 4 operasyon Görev 5) — LeaveSection klonu: üç durum
// (§10.3) + form (Select ile herkes adına talep) + Onayla/Reddet +
// çakışma uyarısı (engel DEĞİL, yalnız sarı bilgi notu) + red-notu zorunluluğu
// (Reddet dialogu notsuz disabled) + gecersiz_durum onError invalidate
// (D3 final-fix kalıbı — attendance-mazeret.test.tsx'teki pozitif/negatif
// çift assert AYNEN).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import type { Session } from '@supabase/supabase-js';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { StaffMemberRow } from '../../src/features/staff-members/api';
import type { StaffLeaveRow } from '../../src/features/leave/api';

// staff.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix Select'in
// pointer-capture/scrollIntoView'ını sağlamıyor (personel/tür Select'leri).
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
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/staff-members/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/staff-members/api')>();
  return { ...actual, fetchStaffMembers: vi.fn() };
});
vi.mock('../../src/features/leave/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/leave/api')>();
  return {
    ...actual,
    fetchStaffLeaves: vi.fn(),
    createStaffLeave: vi.fn(),
    resolveStaffLeave: vi.fn(),
  };
});
// G109 T12 — "Dışa aktar" menüsünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme
// ve window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useSession } from '../../src/hooks/use-session';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchStaffMembers, staffKeys } from '../../src/features/staff-members/api';
import { fetchStaffLeaves, createStaffLeave, resolveStaffLeave, leaveKeys } from '../../src/features/leave/api';
import { LEAVE_METIN } from '../../src/features/leave/messages';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import LeavePage from '../../src/routes/leave';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseSession = vi.mocked(useSession);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchStaffMembers = vi.mocked(fetchStaffMembers);
const mockedFetchStaffLeaves = vi.mocked(fetchStaffLeaves);
const mockedCreateStaffLeave = vi.mocked(createStaffLeave);
const mockedResolveStaffLeave = vi.mocked(resolveStaffLeave);

// izinTalepSchema:staffId `z.string().uuid()` — Select'ten seçilen değer
// GERÇEKTEN uuid biçiminde OLMALI yoksa "Geçerli bir personel seçin" hatasıyla
// submit ENGELLENİR (leave.test.ts:@shared/leave'in AYNI doğrulaması). 4/8
// versiyon/varyant nibble'ları BİLİNÇLİ (zod .uuid() bunları kontrol eder).
const STAFF_ID_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const STAFF_ID_2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const LEAVE_ID_1 = 'bbbbbbbb-0000-4000-8000-000000000001';
const LEAVE_ID_2 = 'bbbbbbbb-0000-4000-8000-000000000002';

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

function sessionValue(userId: string): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as unknown as Session };
}

// ozet-ogretmen.test.tsx'teki `locationsValue` + `loc` emsali — self-döndüren kampüs mock'u.
function locationsValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function loc(id: string, overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id,
    organizationId: 'org-1',
    name: id,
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

function staffRow(overrides: Partial<StaffMemberRow> = {}): StaffMemberRow {
  return {
    id: STAFF_ID_1,
    name: 'Ayşe Yılmaz',
    role: 'ogretmen',
    phone: '5551234567',
    email: 'ayse@example.com',
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    locationId: 'loc-1',
    ...overrides,
  };
}

function leaveRow(overrides: Partial<StaffLeaveRow> = {}): StaffLeaveRow {
  return {
    id: LEAVE_ID_1,
    staffId: STAFF_ID_1,
    staffName: 'Ayşe Yılmaz',
    type: 'yillik',
    startDate: '2026-08-01',
    endDate: '2026-08-03',
    note: null,
    status: 'pending',
    resolutionNote: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/leave', element: <LeavePage /> }], {
    initialEntries: ['/leave'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G93-F/B1 — form artık liste-önce sayfada bir `Sheet`'te: PageHeader'ın
// primary tetiğine tıklanır (mevcut form görünürlük koşuluyla AYNI —
// KOŞULSUZ görünür), sonra `izin-formu-karti` testid'i Sheet içinde
// erişilebilir olur.
async function izinFormunuAc(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: LEAVE_METIN.form.baslik }));
  const dialog = await screen.findByRole('dialog');
  return within(dialog).findByTestId('izin-formu-karti');
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseSession.mockReturnValue(sessionValue('user-owner'));
  // Varsayılan: tek kampüslü okul — kampüs seçici zaten gizli, davranış
  // G58 D3 öncesiyle AYNEN kalır (fetchStaffMembers('org-1', 'loc-1')).
  mockedUseLocations.mockReturnValue(locationsValue({ locations: [loc('loc-1')], activeLocationId: 'loc-1' }));
  mockedFetchStaffMembers.mockResolvedValue([]);
  mockedFetchStaffLeaves.mockResolvedValue([]);
});

describe('LeavePage — üç durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchStaffMembers.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchStaffMembers.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: LEAVE_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchStaffMembers.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(LEAVE_METIN.liste.bos.baslik)).toBeInTheDocument();
  });
});

describe('LeavePage — form: personel yok', () => {
  it('owner: org\'da aktif personel yoksa form yerine "personel yok" mesajı gösterir', async () => {
    const user = userEvent.setup();
    renderPage();
    const form = await izinFormunuAc(user);
    expect(within(form).getByText(LEAVE_METIN.form.personelYok.baslik)).toBeInTheDocument();
    expect(within(form).getByText(LEAVE_METIN.form.personelYok.yonetici)).toBeInTheDocument();
  });
});

describe('LeavePage — form: personel Select', () => {
  it('owner: personel Select GÖRÜNÜR ve YALNIZ aktif personelleri listeler', async () => {
    mockedFetchStaffMembers.mockResolvedValue([
      staffRow({ id: STAFF_ID_1, name: 'Ayşe Yılmaz', active: true }),
      staffRow({ id: STAFF_ID_2, name: 'Bora Kaya', active: false }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const form = await izinFormunuAc(user);
    expect(within(form).queryByTestId('izin-formu-kendi-kaydi')).not.toBeInTheDocument();

    await user.click(within(form).getByLabelText(LEAVE_METIN.form.alanlar.staff.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Bora Kaya' })).not.toBeInTheDocument();
  });
});

describe('LeavePage — form: talep oluştur', () => {
  it('owner: personel seçip gönderince createStaffLeave doğru payload ile çağrılır; başarı toast + liste tazelenir', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: STAFF_ID_1, name: 'Ayşe Yılmaz', active: true })]);
    mockedCreateStaffLeave.mockResolvedValue('leave-new');
    const user = userEvent.setup();
    renderPage();

    const form = await izinFormunuAc(user);
    await user.click(within(form).getByLabelText(LEAVE_METIN.form.alanlar.staff.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ayşe Yılmaz' }));

    await user.click(within(form).getByRole('button', { name: LEAVE_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedCreateStaffLeave).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-1', staffId: STAFF_ID_1, type: 'yillik', note: null }),
      ),
    );
    expect(await screen.findByText(LEAVE_METIN.form.basarili)).toBeInTheDocument();
    // G93-F/B1 — kayıt başarılı olunca Sheet kapanır (`onBasari`).
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchStaffLeaves).toHaveBeenCalledTimes(2));
  });

  it('owner: personel seçmeden gönderince createStaffLeave ÇAĞRILMAZ (staffId zod doğrulaması)', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: STAFF_ID_1, name: 'Ayşe Yılmaz', active: true })]);
    const user = userEvent.setup();
    renderPage();

    const form = await izinFormunuAc(user);
    await user.click(within(form).getByRole('button', { name: LEAVE_METIN.form.kaydet }));

    expect(await within(form).findByText('Geçerli bir personel seçin')).toBeInTheDocument();
    expect(mockedCreateStaffLeave).not.toHaveBeenCalled();
  });
});

describe('LeavePage — form: çakışma uyarısı (engel DEĞİL, yalnız sarı bilgi notu)', () => {
  it('seçilen personelin bugünü kapsayan REDDEDİLMEMİŞ bir izni varsa uyarı gösterir', async () => {
    const bugun = format(new Date(), 'yyyy-MM-dd');
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: STAFF_ID_1, name: 'Ayşe Yılmaz', active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([
      leaveRow({ id: LEAVE_ID_1, staffId: STAFF_ID_1, staffName: 'Ayşe Yılmaz', status: 'pending', startDate: bugun, endDate: bugun }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const form = await izinFormunuAc(user);
    await user.click(within(form).getByLabelText(LEAVE_METIN.form.alanlar.staff.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ayşe Yılmaz' }));

    expect(await within(form).findByTestId('izin-formu-cakisma-uyarisi')).toHaveTextContent('Ayşe Yılmaz');
  });

  it('yalnız REDDEDİLMİŞ izinle çakışma UYARI GÖSTERMEZ', async () => {
    const bugun = format(new Date(), 'yyyy-MM-dd');
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: STAFF_ID_1, name: 'Ayşe Yılmaz', active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([
      leaveRow({ id: LEAVE_ID_1, staffId: STAFF_ID_1, staffName: 'Ayşe Yılmaz', status: 'rejected', startDate: bugun, endDate: bugun }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const form = await izinFormunuAc(user);
    await user.click(within(form).getByLabelText(LEAVE_METIN.form.alanlar.staff.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ayşe Yılmaz' }));

    expect(within(form).queryByTestId('izin-formu-cakisma-uyarisi')).not.toBeInTheDocument();
  });
});

describe('LeavePage — liste: durum rozeti + Onayla/Reddet görünürlüğü', () => {
  it('owner: pending kayıtta Onayla/Reddet GÖRÜNÜR', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz', { exact: false });
    expect(within(liste).getByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') })).toBeInTheDocument();
    expect(within(liste).getByRole('button', { name: LEAVE_METIN.liste.reddetAria('Ayşe Yılmaz') })).toBeInTheDocument();
  });

  // G93-B-2 C2 — eylem hiyerarşisi: Onayla primary (bg-natural-sage), Reddet
  // yalnız ret DİYALOĞUNU açar → dangerSecondary (text-semantic-danger, dolu
  // bg-semantic-danger-solid TAŞIMAZ — dolu kırmızı yalnız DialogFooter'daki
  // gerçek red mutasyonu düğmesinde kalır).
  it('owner: Onayla primary, Reddet dangerSecondary sınıfı taşır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz', { exact: false });
    const onayla = within(liste).getByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') });
    const reddet = within(liste).getByRole('button', { name: LEAVE_METIN.liste.reddetAria('Ayşe Yılmaz') });
    expect(onayla.className).toContain('bg-natural-sage');
    expect(reddet.className).toContain('text-semantic-danger');
    expect(reddet.className).not.toContain('bg-semantic-danger-solid');
  });

  it('owner: onaylanmış/reddedilmiş kayıtta Onayla/Reddet GÖRÜNMEZ (yalnız pending)', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ id: LEAVE_ID_1, status: 'approved' })]);
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz', { exact: false });
    expect(within(liste).queryByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') })).not.toBeInTheDocument();
    expect(within(liste).queryByRole('button', { name: LEAVE_METIN.liste.reddetAria('Ayşe Yılmaz') })).not.toBeInTheDocument();
  });

  // Y5-6 — karar veren hesabın adı gösterilmez; karar notu durur.
  it('sonuçlanmış kayıtta "Karar:" satırı YOK; karar notu görünür', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([
      leaveRow({ id: LEAVE_ID_1, status: 'rejected', resolutionNote: 'Kadro yetersiz' }),
    ]);
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz', { exact: false });
    expect(within(liste).getByText('Kadro yetersiz', { exact: false })).toBeInTheDocument();
    expect(within(liste).queryByText(/Karar:/)).not.toBeInTheDocument();
  });
});

// G98 A4 — durum sekmeleri filtre olarak kullanılır (TabsContent YOK); Radix
// tetikleyicinin `aria-controls`'u daha önce var olmayan bir kimliğe işaret
// ediyordu. Artık her sekme, süzülen izin satırlarını taşıyan TEK `tabpanel`
// kapsayıcısına bağlı. Kimlik `useId` ile üretildiğinden yalnız
// `document.getElementById` kullanılır (CSS seçicisi değil).
describe('LeavePage — durum filtresi tabpanel bağı (G98 A4)', () => {
  it('her durum sekmesinin aria-controls değeri tek bir tabpanel\'e çözülür; süzülen izin satırları onun içindedir', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([
      leaveRow({ id: LEAVE_ID_1, status: 'pending' }),
      leaveRow({ id: LEAVE_ID_2, status: 'approved' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findAllByTestId('izin-satiri');

    const sekmeler = within(liste).getAllByRole('tab');
    const paneller = sekmeler.map((sekme) => {
      const panel = document.getElementById(sekme.getAttribute('aria-controls') ?? '');
      expect(panel).not.toBeNull();
      expect(panel).toHaveAttribute('role', 'tabpanel');
      return panel as HTMLElement;
    });
    const panel = paneller[0];
    for (const p of paneller) expect(p.id).toBe(panel.id);

    expect(within(panel).getAllByTestId('izin-satiri')).toHaveLength(2);

    await user.click(within(liste).getByRole('tab', { name: LEAVE_METIN.durum.approved }));

    expect(within(panel).getAllByTestId('izin-satiri')).toHaveLength(1);
  });
});

describe('LeavePage — Onayla (owner)', () => {
  it('Onayla tıklanınca resolveStaffLeave(approve:true, note:null) çağrılır + başarı toast', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    mockedResolveStaffLeave.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') }));

    await waitFor(() =>
      expect(mockedResolveStaffLeave).toHaveBeenCalledWith({
        organizationId: 'org-1',
        leaveId: LEAVE_ID_1,
        approve: true,
        note: null,
      }),
    );
    expect(await screen.findByText(LEAVE_METIN.liste.basari.onaylandi)).toBeInTheDocument();
  });
});

describe('LeavePage — Reddet (red notu ZORUNLU)', () => {
  it('Reddet dialogu açılır, not BOŞKEN "Reddet" onay butonu disabled kalır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: LEAVE_METIN.liste.reddetAria('Ayşe Yılmaz') }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: LEAVE_METIN.liste.redDialog.onaylaButonu })).toBeDisabled();
  });

  it('not girilince onay butonu aktif olur ve resolveStaffLeave(approve:false, note) çağrılır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    mockedResolveStaffLeave.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: LEAVE_METIN.liste.reddetAria('Ayşe Yılmaz') }));

    const dialog = await screen.findByRole('dialog');
    const onaylaButonu = within(dialog).getByRole('button', { name: LEAVE_METIN.liste.redDialog.onaylaButonu });
    expect(onaylaButonu).toBeDisabled();

    await user.type(
      within(dialog).getByLabelText(LEAVE_METIN.liste.redDialog.notEtiketi, { exact: false }),
      'Yoğun dönem, tekrar başvur.',
    );
    expect(onaylaButonu).toBeEnabled();

    await user.click(onaylaButonu);

    await waitFor(() =>
      expect(mockedResolveStaffLeave).toHaveBeenCalledWith({
        organizationId: 'org-1',
        leaveId: LEAVE_ID_1,
        approve: false,
        note: 'Yoğun dönem, tekrar başvur.',
      }),
    );
    expect(await screen.findByText(LEAVE_METIN.liste.basari.reddedildi)).toBeInTheDocument();
  });
});

describe('LeavePage — resolveStaffLeave hata kodları (D3 final-fix kalıbı)', () => {
  it('yetkisiz hatası verirse dürüst mesaj gösterir; liste invalidate EDİLMEZ (yalnız gecersiz_durum\'a özgü)', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    mockedResolveStaffLeave.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('izin-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') }));

    await screen.findByText(LEAVE_METIN.hatalar.yetkisiz);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: leaveKeys.list('org-1') });
  });

  // D3 final-fix kalıbı AYNEN (attendance-mazeret.test.tsx'teki AYNI çift):
  // gecersiz_durum = talep başka bir pencerede zaten çözülmüş (yarış) — metin
  // "liste güncellendi" DİYORSA liste GERÇEKTEN invalidate edilmeli.
  it('gecersiz_durum hatası verirse dürüst mesaj gösterir VE liste invalidate edilir', async () => {
    mockedFetchStaffMembers.mockResolvedValue([staffRow({ active: true })]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow({ status: 'pending' })]);
    mockedResolveStaffLeave.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('izin-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: LEAVE_METIN.liste.onaylaAria('Ayşe Yılmaz') }));

    await screen.findByText(LEAVE_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: leaveKeys.list('org-1') });
  });
});

describe('leaveKeys', () => {
  it('org bazlı liste anahtarı üretir', () => {
    expect(leaveKeys.list('org-1')).toEqual(['org', 'org-1', 'leave', 'list']);
  });
});

describe('LeavePage — kampüs filtresi (G58 D3/D5)', () => {
  it('owner: çok kampüslü org + seçili kampüs → fetchStaffMembers/staffKeys ikinci kampüsle çağrılır, Select yalnız o kampüs personelini gösterir', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'loc-2' }),
    );
    mockedFetchStaffMembers.mockResolvedValue([
      staffRow({ id: STAFF_ID_2, name: 'Bora Kaya', locationId: 'loc-2', active: true }),
    ]);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    renderPage(queryClient);

    const form = await izinFormunuAc(user);
    await waitFor(() => expect(mockedFetchStaffMembers).toHaveBeenCalledWith('org-1', 'loc-2'));
    expect(queryClient.getQueryData(staffKeys.list('org-1', 'loc-2'))).toBeDefined();

    await user.click(within(form).getByLabelText(LEAVE_METIN.form.alanlar.staff.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Bora Kaya' })).toBeInTheDocument();
  });

  it('owner: çok kampüslü org + seçili kampüs → izin listesi yalnız o kampüsün personeline ait satırları gösterir', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'loc-2' }),
    );
    mockedFetchStaffMembers.mockResolvedValue([
      staffRow({ id: STAFF_ID_2, name: 'Bora Kaya', locationId: 'loc-2', active: true }),
    ]);
    mockedFetchStaffLeaves.mockResolvedValue([
      leaveRow({ id: LEAVE_ID_1, staffId: STAFF_ID_2, staffName: 'Bora Kaya', status: 'pending' }),
      leaveRow({ id: LEAVE_ID_2, staffId: STAFF_ID_1, staffName: 'Ayşe Yılmaz', status: 'pending' }),
    ]);
    renderPage();

    const liste = await screen.findByTestId('izin-listesi-karti');
    await within(liste).findByText('Bora Kaya', { exact: false });
    expect(within(liste).queryByText('Ayşe Yılmaz', { exact: false })).not.toBeInTheDocument();
  });
});

// G109 T12 — rota "Dışa aktar" menüsünü doğru tanım ve yerleşimle bağlar. Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te ölçülür; burada tetiğin yeri (primary eylemin hemen solunda),
// boş listede kapalı kalması ve Excel öğesinin izin tanımıyla çağrılması sınanır. Excel ucu
// (xlsxIndir) taklit edilir.
describe('LeavePage — Dışa aktar menüsü (G109)', () => {
  it('owner: başlıkta sıra Dışa aktar · İzin Talebi Oluştur; Excel öğesi xlsxIndir\'i "izin-listesi" dosya adı gövdesi ve ekrandaki izin kayıtlarıyla çağırır', async () => {
    // Varsayılan tek kampüs seçili: izinler personel kümesine daraltılır, bu yüzden
    // izin sahibi personel de listede olmalıdır (staffRow().id = leaveRow().staffId).
    mockedFetchStaffMembers.mockResolvedValue([staffRow()]);
    mockedFetchStaffLeaves.mockResolvedValue([leaveRow()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByTestId('izin-satiri');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    const talep = screen.getByRole('button', { name: LEAVE_METIN.form.baslik });
    expect(tetik.compareDocumentPosition(talep) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'izin-listesi' }));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual(Object.values(LEAVE_METIN.disaAktar.kolonlar));
    expect(arg.satirlar).toEqual([leaveRow()]);
  });

  it('izin kaydı yokken tetik pasiftir ve nedeni title olarak taşır', async () => {
    renderPage();

    await screen.findByText(LEAVE_METIN.liste.bos.baslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
  });
});
