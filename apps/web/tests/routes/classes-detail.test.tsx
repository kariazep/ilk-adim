// apps/web/tests/routes/classes-detail.test.tsx
// /classes/:classId (Görev 6) — bilgi/düzenle/öğretmen ata-kaldır/sil. Üç
// durum (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik (bilgi
// kartları + öğretmenler + işlem butonları). api
// katmanı classes-list.test.tsx kalıbıyla (importOriginal) kısmen mock'lanır.
// Router: gerçek bir router bağlamı gerekir (useParams/useNavigate/Link) —
// createMemoryRouter (classes-list.test.tsx / login.test.tsx kalıbı):
// /classes hedefine basit bir yer tutucu route eklenir, navigasyon
// `findByText` ile doğrulanır (login.test.tsx'teki AYNI kalıp).
//
// Select etkileşimi (brief notu) — jsdom Radix Select'in pointer-capture/
// scrollIntoView'ı sağlamıyor (form-controls.test.tsx'teki mevcut Select
// testleri bu yüzden açma/seçme etkileşimini test ETMİYOR, yalnız render +
// erişilebilirlik/durum). Bu dosyada "ata akışı" testi (brief test 3)
// GERÇEK bir seçim gerektirdiğinden, YALNIZ bu dosyaya özel (global setup.ts
// DOKUNULMADI) küçük polyfill'ler eklendi — spike ile doğrulandı: bu
// polyfill'lerle userEvent.click(trigger) → seçenek tıklama gerçekten
// çalışıyor (jsdom'da onValueChange tetikleniyor).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ChildRow } from '../../src/features/children/api';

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
// G20 Faz 4C — ClassFormDialog artık useLocations() tüketiyor (kampüs
// alanının görünürlük/varsayılan kaynağı) — useOrganization İLE AYNI basit
// mock kalıbı.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClassDetail: vi.fn(),
    updateClass: vi.fn(),
    deleteClass: vi.fn(),
    assignTeacher: vi.fn(),
    removeTeacher: vi.fn(),
    fetchTeacherOptions: vi.fn(),
    fetchSinifTelefonListesi: vi.fn(),
  };
});
// Görev 9 — sınıf detayı artık "Sınıfın Çocukları" bölümü için
// fetchChildrenPage'i de çağırıyor (children-list.test.tsx'teki AYNI
// importOriginal kısmi mock kalıbı — childrenKeys/childAge GERÇEK kalır).
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildrenPage: vi.fn(),
  };
});
// G109 T10 — "Dışa aktar" menüsünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme
// ve window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchClassDetail,
  updateClass,
  deleteClass,
  assignTeacher,
  removeTeacher,
  fetchTeacherOptions,
  fetchSinifTelefonListesi,
  classKeys,
} from '../../src/features/classes/api';
import { fetchChildrenPage, childAge } from '../../src/features/children/api';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import { CLASSES_METIN } from '../../src/features/classes/messages';
import { formatYas } from '../../src/features/children/messages';
import ClassDetailPage from '../../src/routes/classes/detail';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClassDetail = vi.mocked(fetchClassDetail);
const mockedUpdateClass = vi.mocked(updateClass);
const mockedDeleteClass = vi.mocked(deleteClass);
const mockedAssignTeacher = vi.mocked(assignTeacher);
const mockedRemoveTeacher = vi.mocked(removeTeacher);
const mockedFetchTeacherOptions = vi.mocked(fetchTeacherOptions);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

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

// G20 Faz 4C — varsayılan TEK kampüs (kampüs alanı GİZLİ kalır); 2+ kampüs
// senaryosu kendi describe'ında AÇIKÇA ezilir.
function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: '11111111-1111-4111-8111-111111111111',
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
    activeLocationId: '11111111-1111-4111-8111-111111111111',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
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
    childCount: 10,
    teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }],
    ...overrides,
  };
}

function cocuk(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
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

// Görev 9 test 3 (state'li navigasyon) — location.state.classId'yi ekrana
// yazan yer tutucu, children-list.test.tsx'teki "Yeni Çocuk Sayfası" düz
// metin yer tutucusunun state'i DE doğrulayan genişletilmişi.
function CocukEkleYerTutucu() {
  const location = useLocation();
  const classId = (location.state as { classId?: string } | null)?.classId;
  return <p>Yeni Çocuk Sayfası (classId: {classId ?? 'yok'})</p>;
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/classes/:classId', element: <ClassDetailPage /> },
      { path: '/classes', element: <p>Sınıflar Sayfası</p> },
      { path: '/children/new', element: <CocukEkleYerTutucu /> },
    ],
    { initialEntries: ['/classes/class-1'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // classes-list.test.tsx / settings-organization.test.tsx'teki AYNI gerekçe —
  // kalıcı mock implementasyonlarının testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  // Görev 9 — bölümün kendi sorgusu için VARSAYILAN boş sayfa: bu bölümle
  // ilgisiz 12 eski testin fetchChildrenPage'i AYRICA mocklamasına gerek
  // KALMAZ (brief: "kuruluma fetchChildrenPage mock'u ekle").
  mockedFetchChildrenPage.mockResolvedValue({ rows: [], nextCursor: null });
  // G20 Faz 4C — varsayılan TEK kampüs (ClassFormDialog'un useLocations()
  // çağrısı mock olmadan throw ederdi).
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('ClassDetailPage — bilgi + öğretmenler', () => {
  it('sınıf bilgileri (yaş grubu/eğitim yılı/doluluk) ve atanmış öğretmenler render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([{ staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' }]);
    renderPage();

    expect(await screen.findByText('Kelebekler')).toBeInTheDocument();
    expect(mockedFetchClassDetail).toHaveBeenCalledWith('org-1', 'class-1');
    expect(screen.getByText('3-4 yaş')).toBeInTheDocument();
    expect(screen.getByText('2026-2027')).toBeInTheDocument();
    expect(screen.getByText('10 / 15')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Yılmaz')).toBeInTheDocument();
  });

  it('kapasite aşıldığında uyarı rozeti gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ childCount: 20, capacity: 15 }));
    mockedFetchTeacherOptions.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.kapasiteAsimi)).toBeInTheDocument();
  });

  it('öğretmen atanmadıysa "Öğretmen atanmadı" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ teachers: [] }));
    mockedFetchTeacherOptions.mockResolvedValue([]);
    renderPage();

    await screen.findByText('Kelebekler');
    expect(screen.getByText(CLASSES_METIN.detay.ogretmenler.atanmadi)).toBeInTheDocument();
  });

  it('"Sınıfın Çocukları" bölüm başlığı her zaman gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.detay.cocuklar.baslik)).toBeInTheDocument();
  });
});

describe('ClassDetailPage — yükleniyor/hata', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CLASSES_METIN.detay.duzenle })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockRejectedValue(new Error('boom'));
    mockedFetchTeacherOptions.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: CLASSES_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchClassDetail.mockResolvedValue(sinif());
    await user.click(tekrarDene);

    await screen.findByText('Kelebekler');
  });
});

describe('ClassDetailPage — öğretmen ata/kaldır', () => {
  it('atanmamış öğretmen seçilip "Ata" tıklanınca assignTeacher çağrılır + classKeys.detail VE classKeys.list invalidate edilir (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }] }));
    mockedFetchTeacherOptions.mockResolvedValue([
      { staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' },
      { staffId: 's2', fullName: 'Zeynep Aydın', locationId: 'loc-1' },
    ]);
    mockedAssignTeacher.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    // s1 zaten atanmış — seçenekte YALNIZ s2 (Zeynep Aydın) görünür.
    const trigger = await screen.findByRole('combobox', { name: CLASSES_METIN.detay.ogretmenler.secEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Zeynep Aydın'));
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.ogretmenler.ata }));

    await waitFor(() => expect(mockedAssignTeacher).toHaveBeenCalledWith('org-1', 'class-1', 's2'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.detail('org-1', 'class-1') });
    // İnceleme düzeltmesi (Important) — /classes liste kartı da öğretmen
    // adlarını gösterir (ClassCard); atama sonrası list de invalidate
    // edilmezse listeye dönüşte ad bir sonraki doğal refetch'e kadar bayat
    // kalır.
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.list('org-1') });
  });

  it('atanmamış öğretmen kalmadıysa Select yerine "Personel sayfasından öğretmen ekleyin" metni + /staff linki gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }] }));
    mockedFetchTeacherOptions.mockResolvedValue([{ staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' }]);
    renderPage();

    await screen.findByText('Ayşe Yılmaz');
    expect(CLASSES_METIN.detay.ogretmenler.secBos).toBe('Önce Personel sayfasından öğretmen ekleyin.');
    expect(await screen.findByText(CLASSES_METIN.detay.ogretmenler.secBos, { exact: false })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: CLASSES_METIN.detay.ogretmenler.secBosLink });
    expect(link).toHaveAttribute('href', '/staff');
    expect(screen.queryByRole('combobox', { name: CLASSES_METIN.detay.ogretmenler.secEtiket })).not.toBeInTheDocument();
  });

  // Y4-7 F6 — açılır liste sınıfın kampüsündeki ve henüz atanmamış öğretmenlerle sınırlıdır.
  it('açılır liste başka kampüsün öğretmenini ve atanmış öğretmeni göstermez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(
      sinif({ locationId: 'loc-1', teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }] }),
    );
    mockedFetchTeacherOptions.mockResolvedValue([
      { staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' },
      { staffId: 's2', fullName: 'Zeynep Aydın', locationId: 'loc-1' },
      { staffId: 's3', fullName: 'Can Öztürk', locationId: 'loc-2' },
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ayşe Yılmaz');
    await user.click(await screen.findByRole('combobox', { name: CLASSES_METIN.detay.ogretmenler.secEtiket }));

    const secenekler = await screen.findAllByRole('option');
    expect(secenekler.map((s) => s.textContent)).toEqual(['Zeynep Aydın']);
  });

  it('sınıfın kampüsünde atanmamış öğretmen yoksa (yalnız başka kampüste var) boş durum metni gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ locationId: 'loc-1', teachers: [] }));
    mockedFetchTeacherOptions.mockResolvedValue([{ staffId: 's3', fullName: 'Can Öztürk', locationId: 'loc-2' }]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.detay.ogretmenler.secBos, { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: CLASSES_METIN.detay.ogretmenler.secEtiket })).not.toBeInTheDocument();
  });

  // Y4-7 F6 — 42501 artık kampüse özel bir metne çevrilmez; genel hata metni gösterilir.
  it('assignTeacher 42501 reddinde genel hata toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }] }));
    mockedFetchTeacherOptions.mockResolvedValue([
      { staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' },
      { staffId: 's2', fullName: 'Zeynep Aydın', locationId: 'loc-1' },
    ]);
    mockedAssignTeacher.mockRejectedValue(new Error('new row violates row-level security policy'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ayşe Yılmaz');
    const trigger = await screen.findByRole('combobox', { name: CLASSES_METIN.detay.ogretmenler.secEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Zeynep Aydın'));
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.ogretmenler.ata }));

    await screen.findByText(CLASSES_METIN.hata.genel);
  });

  it('atanmış öğretmende "Kaldır" tıklanınca removeTeacher çağrılır + classKeys.detail VE classKeys.list invalidate edilir (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif({ teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }] }));
    mockedFetchTeacherOptions.mockResolvedValue([{ staffId: 's1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' }]);
    mockedRemoveTeacher.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Ayşe Yılmaz');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.ogretmenler.kaldir }));

    await waitFor(() => expect(mockedRemoveTeacher).toHaveBeenCalledWith('org-1', 'class-1', 's1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.detail('org-1', 'class-1') });
    // assignMutation testindeki AYNI gerekçe.
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.list('org-1') });
  });
});

describe('ClassDetailPage — sil', () => {
  it('"Sınıfı Sil" → onay → deleteClass çağrılır + /classes navigasyonu + list invalidate', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedDeleteClass.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.sinifiSil }));

    // Brief: metin CLASSES_METIN.sil.aciklama'dan İTHAL edilir, literal
    // yeniden YAZILMAZ — bu yüzden burada da doğrudan sabitten okunuyor.
    expect(await screen.findByText(CLASSES_METIN.sil.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.sil.onayla }));

    await waitFor(() => expect(mockedDeleteClass).toHaveBeenCalledWith('org-1', 'class-1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.list('org-1') });
    await screen.findByText('Sınıflar Sayfası');
  });
});

describe('ClassDetailPage — düzenle', () => {
  it('"Düzenle" dialogu mevcut değerlerle açılır → submit updateClass\'ı çağırır + detail+list invalidate (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(
      sinif({ name: 'Kelebekler', ageGroup: '3-4 yaş', capacity: 15, academicYear: '2026-2027' }),
    );
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedUpdateClass.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.duzenle }));

    const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    expect(nameInput).toHaveValue('Kelebekler');
    expect(screen.getByLabelText(CLASSES_METIN.form.alanlar.ageGroup.etiket, { exact: false })).toHaveValue(
      '3-4 yaş',
    );
    expect(screen.getByLabelText(CLASSES_METIN.form.alanlar.capacity.etiket, { exact: false })).toHaveValue('15');
    expect(screen.getByLabelText(CLASSES_METIN.form.alanlar.academicYear.etiket, { exact: false })).toHaveValue(
      '2026-2027',
    );

    await user.clear(nameInput);
    await user.type(nameInput, 'Papatyalar');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateClass).toHaveBeenCalledWith(
        'org-1',
        'class-1',
        expect.objectContaining({ name: 'Papatyalar', ageGroup: '3-4 yaş', capacity: 15, academicYear: '2026-2027' }),
      ),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.detail('org-1', 'class-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.list('org-1') });
    await screen.findByText(CLASSES_METIN.form.basariliGuncelle);
  });
});

// G20 Faz 4C — kampüs alanı (Düzenle dialoğu).
describe('ClassDetailPage — düzenle dialoğu kampüs alanı', () => {
  it('tek kampüslü okulda "Kampüs" alanı GÖRÜNMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(locationValue()); // varsayılan: tek kampüs
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.duzenle }));

    await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    expect(
      screen.queryByLabelText(CLASSES_METIN.form.alanlar.locationId.etiket, { exact: false }),
    ).not.toBeInTheDocument();
  });

  it('2+ kampüslü okulda "Kampüs" alanı GÖRÜNÜR ve seçilmeden submit doğrulama hatası verir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: '11111111-1111-4111-8111-111111111111', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: '22222222-2222-4222-8222-222222222222', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    // sinif() locationId TAŞIMAZ (Partial fabrika varsayılanı) — düzenleme
    // formu bu yüzden alanı BOŞ açar, submit'te zorunluluk devreye girer.
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.duzenle }));

    const kampusAlani = await screen.findByLabelText(CLASSES_METIN.form.alanlar.locationId.etiket, {
      exact: false,
    });
    expect(kampusAlani).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    await screen.findByText(CLASSES_METIN.form.alanlar.locationId.gerekli);
    expect(mockedUpdateClass).not.toHaveBeenCalled();
  });
});

describe('ClassDetailPage — Sınıfın Çocukları (Görev 9)', () => {
  it('bölüm çocuk satırlarını (ad + yaş, detay linkiyle) render eder', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue({
      rows: [
        cocuk({ id: 'child-1', firstName: 'Zeynep', lastName: 'Aydın', birthDate: '2020-03-15' }),
        cocuk({ id: 'child-2', firstName: 'Ali', lastName: 'Kara', birthDate: '2021-06-01' }),
      ],
      nextCursor: null,
    });
    renderPage();

    await screen.findByText('Kelebekler');
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith(
      'org-1',
      { search: '', classId: 'class-1', status: null },
      null,
    );

    expect(await screen.findByText('Zeynep Aydın')).toBeInTheDocument();
    expect(screen.getByText(formatYas(childAge('2020-03-15')))).toBeInTheDocument();
    expect(screen.getByText('Zeynep Aydın').closest('a')).toHaveAttribute('href', '/children/child-1');

    expect(screen.getByText('Ali Kara')).toBeInTheDocument();
    expect(screen.getByText(formatYas(childAge('2021-06-01')))).toBeInTheDocument();
    expect(screen.getByText('Ali Kara').closest('a')).toHaveAttribute('href', '/children/child-2');
  });

  it('bu sınıfta çocuk yoksa "Bu sınıfta henüz çocuk yok" boş durumunu gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue({ rows: [], nextCursor: null });
    renderPage();

    await screen.findByText('Kelebekler');
    expect(await screen.findByText(CLASSES_METIN.detay.cocuklar.bos)).toBeInTheDocument();
  });

  it('"Çocuk Ekle" tıklanınca /children/new\'e bu sınıfın id\'si state olarak taşınarak gidilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue({ rows: [], nextCursor: null });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.detay.cocuklar.ekle }));

    expect(await screen.findByText('Yeni Çocuk Sayfası (classId: class-1)')).toBeInTheDocument();
  });
});

// G109 T10 — rota "Dışa aktar" menüsünü doğru tanım ve yerleşimle bağlar. Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te ölçülür; burada tetiğin yeri (primary eylem yok → menü
// Düzenle ve Sınıfı Sil düğmelerinden sonra), boş listede kapalı kalması ve Excel öğesinin sınıfa özel tanımla çağrılması sınanır. Excel ucu (xlsxIndir) taklit edilir.
describe('ClassDetailPage — Dışa aktar menüsü (G109)', () => {
  it('owner: başlıkta sıra Düzenle · Sınıfı Sil · Dışa aktar; Excel öğesi xlsxIndir\'i "sinif-listesi-kelebekler" dosya adı gövdesi ve sınıfın öğrenci satırlarıyla çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue({ rows: [cocuk()], nextCursor: null });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const duzenle = screen.getByRole('button', { name: CLASSES_METIN.detay.duzenle });
    const sil = screen.getByRole('button', { name: CLASSES_METIN.detay.sinifiSil });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    expect(duzenle.compareDocumentPosition(sil) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(sil.compareDocumentPosition(tetik) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'sinif-listesi-kelebekler' }));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual(Object.values(CLASSES_METIN.disaAktar.kolonlar));
    expect(arg.satirlar).toEqual([cocuk()]);
  });

  it('sınıfta öğrenci yokken tetik pasiftir ve nedeni title olarak taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    renderPage();

    await screen.findByText(CLASSES_METIN.detay.cocuklar.bos);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
  });

  // Öğrenci listesi sorgusu hata verince başlık görünür kalır; kapalı tetiğin ipucu "kayıt yok" değil
  // "yüklenemedi" olmalı (öğrenci var olabilir, okunamadı). Sorgu istemcisi bir kez yeniden dener
  // (yaklaşık bir saniye): ipucu önce "yükleniyor", sonra "yüklenemedi" olur.
  it('öğrenci listesi sorgusu hata verince tetik kapalıdır (title "Veriler yüklenemedi")', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    mockedFetchChildrenPage.mockRejectedValue(new Error('x'));
    renderPage();

    await screen.findByRole('button', { name: CLASSES_METIN.detay.duzenle });
    await waitFor(
      () =>
        expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toHaveAttribute(
          'title',
          UI_METIN.disaAktar.yuklenemedi,
        ),
      { timeout: 3000 },
    );
    expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeDisabled();
  });
});

// Y4-5b F5 — "Telefon listesi" düğmesi. Pencerenin kendi davranışı (kayıt → yazdırma)
// tests/features/classes/telefon-listesi-modal.test.tsx'te ölçülür.
describe('ClassDetailPage — Telefon listesi (Y4-5b)', () => {
  it('düğme görünür; tıklayınca pencere açılır ve sınıfın listesi istenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClassDetail.mockResolvedValue(sinif());
    mockedFetchTeacherOptions.mockResolvedValue([]);
    vi.mocked(fetchSinifTelefonListesi).mockResolvedValue([
      { ogrenci: 'Zeynep Aydın', veliAdi: 'Ali Aydın', telefon: '5550000001' },
    ]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: CLASSES_METIN.telefonListesi.dugme }));

    expect(await screen.findByRole('dialog', { name: CLASSES_METIN.telefonListesi.pencereBaslik })).toBeInTheDocument();
    expect(await screen.findByText('5550000001')).toBeInTheDocument();
    expect(fetchSinifTelefonListesi).toHaveBeenCalledWith('org-1', 'class-1');
    // Pencere açık ama "Yazdır / PDF"e basılmadı — yazdırma alanı yok (F8).
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});
