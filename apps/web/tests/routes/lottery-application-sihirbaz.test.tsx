// apps/web/tests/routes/lottery-application-sihirbaz.test.tsx
// G45 Faz 3 Görev 8 — /lottery/applications/yeni + /lottery/applications/
// :applicationId/duzenle (dört adımlı sihirbaz iskeleti + adım 1-2) + Görev
// 9 (adım 3 — Kura ve Öncelik). Kalıp lottery-applications.test.tsx İLE AYNI
// (api katmanı importOriginal ile kısmen mock'lanır; Radix Select/DatePicker
// jsdom polyfilleri dosya-yerel kopyalanır — o dosyanın başlık yorumu
// AYNEN). Bu dosya Görev 10'da GENİŞLETİLECEK (adım 4 testleri) — Görev 11
// dialog testlerini de BURAYA TAŞIYACAK (plan dosya haritası).
//
// Görev 9 — adım 3'ün kural matrisi testleri KuraOncelikAdimi'ni İZOLE
// render eder (lottery-applications.test.tsx'in dialog testleriyle AYNI
// query kalıpları — getByLabelText(konum, {exact:false}) / combobox+listbox
// / gerekçe metinleri — ama tam rota YERİNE doğrudan bileşen; her adımı
// yeniden doldurmadan 14 kuralın 6'sını + E2'yi pozitif/negatif test etmek
// için). E1 (specialEducation host mantığı) `applyKuraOncelikE1` SAF
// fonksiyonuyla DOM'suz test edilir — adım 4 (Görev 10) henüz mevcut
// olmadığından `deger.specialEducation`ın host içindeki TEK gözlemlenebilir
// yüzeyi budur.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useSearchParams } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { ApplicationRow } from '../../src/features/lottery/api';

// lottery-applications.test.tsx başlık yorumu AYNEN — Radix Select +
// react-day-picker'ın jsdom'da eksik bıraktığı pointer-capture/scrollIntoView.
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
// K-G45-17 — host artık useSession()'ı KOŞULSUZ çağırır (taslak anahtarına
// uid taşımak için, bkz. features/lottery/components/basvuru-sihirbazi.tsx).
// Gerçek SessionProvider yokken çağrılırsa throw eder — mock'lanmazsa bu
// dosyadaki TÜM testler (80) kırılır. use-organization.test.tsx İLE AYNI kalıp.
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
// G114 Koşu D (C15 / KK17) — BasvuruSihirbazi (host) artık useLocations() tüketiyor (kampüs
// alanı): use-organization İLE AYNI basit mock kalıbı, varsayılan TEK aktif kampüs (beforeEach).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
// G111 Koşu A (D11/D15) — rota create modunda varsayılan dönemi okulun cari
// yılından türetir (`useCariYil`); gerçek istemciye (organization_settings
// SELECT) HİÇ GİDİLMEZ, yıl ve bekleme durumu testten belirlenir.
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchApplication: vi.fn(),
    fetchPeriodLockStatus: vi.fn(),
    saveApplication: vi.fn(),
  };
});
// o tarihte lottery-applications.test.tsx:85-91 İLE AYNI — adım 3 "Sınıf Tercihi"
// checkbox listesi için fetchClasses çağırır (KuraOncelikAdimi'nin
// classesQuery'si).
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
// Görev 10 — adım 4'ün belge bilgi şeridi (K-G45-1) fetchDocumentCatalog
// çağırır (documents/api.ts) — fetchClasses mock kalıbı AYNEN.
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCatalog: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useSession, type SessionContextValue } from '../../src/hooks/use-session';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil, type CariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  fetchApplication,
  fetchPeriodLockStatus,
  saveApplication,
} from '../../src/features/lottery/api';
import { fetchClasses, type ClassSummary } from '../../src/features/classes/api';
import { fetchDocumentCatalog, type DocumentCatalogRow } from '../../src/features/documents/api';
import { DOGRUDAN_REASON_CODES, HAVUZ_DISI_REASON_CODES, type ApplicationV2Input } from '@shared/lottery';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import BasvuruSihirbaziPage from '../../src/routes/lottery/basvuru-sihirbazi';
import {
  BasvuruSihirbazi,
  applyKuraOncelikE1,
  applyE3SaglikRizasiGeriCekildi,
} from '../../src/features/lottery/components/basvuru-sihirbazi';
import {
  KuraOncelikAdimi,
  OnaylarOzetAdimi,
  type KuraOncelikAdimiInput,
} from '../../src/features/lottery/components/sihirbaz-adimlari';
import { taslakAnahtari, taslakOku, taslakYaz, taslakSil, taslakDegeriUret } from '../../src/features/lottery/taslak';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseSession = vi.mocked(useSession);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchApplication = vi.mocked(fetchApplication);
const mockedFetchPeriodLockStatus = vi.mocked(fetchPeriodLockStatus);
const mockedSaveApplication = vi.mocked(saveApplication);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchDocumentCatalog = vi.mocked(fetchDocumentCatalog);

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

// K-G45-17 — use-organization.test.tsx İLE AYNI kalıp: varsayılan uid
// 'user-1', ikinci bir kullanıcıyı simüle eden testler farklı bir id geçer.
function authenticated(userId = 'user-1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

function kampusSatiri(id: string, name: string, isActive = true): LocationRow {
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
    isActive,
  };
}

// Varsayılan TEK aktif kampüs: kampüs alanı çizilmez, payload'a locationId girmez (mevcut iddialar).
function tekKampusDegeri(): LocationContextValue {
  return {
    status: 'ready',
    locations: [kampusSatiri('loc-1', 'Merkez')],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

// İki aktif kampüs: "Onaylar ve Özet" adımında kampüs alanı çizilir ve seçim zorunludur.
function ikiKampusDegeri(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    ...tekKampusDegeri(),
    locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2')],
    activeLocationId: 'all',
    canSelectAll: true,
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
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    lotteryPosition: 'havuz',
    positionReasonCode: null,
    positionNote: null,
    ageGroupKeyOverride: null,
    specialEducation: false,
    preferredClassIds: [],
    ...overrides,
  };
}

// date-picker.test.tsx / lottery-applications.test.tsx İLE AYNI sabit tarih.
const SABIT_TARIH = new Date(2026, 6, 15);

// düzeltme turu 1 (Bulgu 5, E30) — hedef rotanın `?period=` taşıyıp
// taşımadığını ölçebilmek için stub artık kendi search param'ını gösterir
// (sabit metin YERİNE).
function ListeSayfasiStub() {
  const [searchParams] = useSearchParams();
  return <div data-testid="liste-sayfasi">{`Liste period=${searchParams.get('period') ?? ''}`}</div>;
}

function renderRoute(initialPath: string, queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/lottery/applications', element: <ListeSayfasiStub /> },
      { path: '/lottery/applications/yeni', element: <BasvuruSihirbaziPage /> },
      { path: '/lottery/applications/:applicationId/duzenle', element: <BasvuruSihirbaziPage /> },
      // Bulgu 1 — İleri'ye basmadan gezinmenin hedefi (menüde gerçek bir
      // link olmadığından `router.navigate()` ile tetiklenecek).
      { path: '/children', element: <div data-testid="cocuklar-sayfasi">Çocuklar</div> },
    ],
    { initialEntries: [initialPath] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

// Görev 10 — `BasvuruSihirbazi` (HOST bileşeni) doğrudan render eder,
// routes/lottery/basvuru-sihirbazi.tsx'in (ROUTE) lockQuery
// async KAPISINI atlar (host'un KENDİSİ hiçbir async kapı TAŞIMAZ — adım 1
// SENKRON görünür). Yalnız taslak debounce testinde kullanılır: o test
// `vi.useFakeTimers()` gerektirir ve bu projenin KAYITLI dersi
// (kura.test.tsx'teki "Düzeltme turu 1" klavye testi notu) `screen.findBy*`/`waitFor`
// sahte zamanlayıcıyla KARIŞTIRILAMAZ (@testing-library/dom'un waitFor'u
// yalnız `jest` globaline bakar, bu projede YOK, SONSUZA dek asılı kalır) —
// `renderRoute`nun ÇOK-adımlı async kapı zinciri bu kısıtla ÇALIŞMAZDI, host'u
// ÇIPLAK render etmek riski ORTADAN KALDIRIR (senkron mount, `findBy` hiç
// GEREKMEZ). `useBlocker` (KaydedilmemisUyari) VERİ router'ı GEREKTİRDİĞİNDEN
// (createMemoryRouter data-router'dır) route ağacı yine de kurulur — yalnız
// hedef eleman `BasvuruSihirbaziPage` DEĞİL `BasvuruSihirbazi`nin kendisi.
function renderHostIzole(
  path = '/lottery/applications/yeni',
  queryClient = createQueryClient(),
  baslangicDegerleri?: ApplicationV2Input,
) {
  mockedUseOrganization.mockReturnValue(orgValue());
  const router = createMemoryRouter(
    [
      { path: '/lottery/applications', element: <ListeSayfasiStub /> },
      {
        path: '/lottery/applications/yeni',
        element: <BasvuruSihirbazi period={DONEM} ariaLabel="Başvuru Ekle" baslangicDegerleri={baslangicDegerleri} />,
      },
      {
        path: '/lottery/applications/:applicationId/duzenle',
        element: (
          <BasvuruSihirbazi period={DONEM} ariaLabel="Başvuruyu Düzenle" baslangicDegerleri={baslangicDegerleri} />
        ),
      },
      { path: '/children', element: <div data-testid="cocuklar-sayfasi">Çocuklar</div> },
    ],
    { initialEntries: [path] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

const ADIM = LOTTERY_METIN.basvurular.sihirbaz.adimlar;
const ALANLAR = LOTTERY_METIN.basvurular.form.alanlar;
const OO = LOTTERY_METIN.basvurular.sihirbaz.onaylarOzet;

// applyKuraOncelikE1 describe bloğunun KENDİ yerel `taban()`ı İLE AYNI şekil
// (aşağıda) — burada modül-seviyesinde, Görev 10'un YENİ describe
// bloklarının hepsinin PAYLAŞTIĞI bir taban.
function tabanDeger(overrides: Partial<ApplicationV2Input> = {}): ApplicationV2Input {
  return {
    period: DONEM,
    childFirstName: 'Elif',
    childLastName: 'Demir',
    birthDate: '2023-05-01',
    gender: undefined,
    guardianName: 'Ayşe Demir',
    guardianPhone: '5551112233',
    guardianEmail: '',
    priorityFlags: {},
    note: '',
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    lotteryPosition: 'havuz',
    positionReasonCode: null,
    positionNote: null,
    ageGroupKeyOverride: null,
    specialEducation: false,
    preferredClassIds: [],
    ...overrides,
  };
}

async function cocukAdiminiDoldur(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false }), 'Elif');
  await user.type(screen.getByLabelText(ALANLAR.childLastName.etiket, { exact: false }), 'Demir');
  vi.setSystemTime(SABIT_TARIH);
  await user.click(screen.getByLabelText(ALANLAR.birthDate.etiket, { exact: false }));
  await screen.findByRole('grid');
  await user.click(screen.getByRole('button', { name: '6 Temmuz 2026 Pazartesi' }));
}

// Görev 9 — adım 2'yi doldurup adım 3'e (Kura ve Öncelik) geçmek için.
async function veliAdiminiDoldur(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(ALANLAR.guardianName.etiket, { exact: false }), 'Ayşe Demir');
  await user.type(screen.getByLabelText(ALANLAR.guardianPhone.etiket, { exact: false }), '5551112233');
}

// Görev 9 — adım 1+2'yi doldurup İleri'ye basarak adım 3'e ulaşır.
async function adimUcegeGit(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
  await cocukAdiminiDoldur(user);
  await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

  await screen.findByRole('heading', { level: 2, name: ADIM.veli });
  await veliAdiminiDoldur(user);
  await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

  await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
}

// Görev 10 — adım 1+2+3'ü (varsayılan havuz konumu, A1 pozitif — gerekçesiz
// geçer) doldurup adım 4'e (Onaylar ve Özet) ulaşır.
async function adimDordeGit(user: ReturnType<typeof userEvent.setup>) {
  await adimUcegeGit(user);
  await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
  await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
}

// documents/api.ts DocumentCatalogRow İLE AYNI şekil — settings-evrak.test.tsx
// emsali (bu dosyada henüz yok, burada YEREL tutulur — tek tüketici).
function katalogSatiri(overrides: Partial<DocumentCatalogRow> = {}): DocumentCatalogRow {
  return {
    organizationId: 'org-1',
    docType: 'kimlik_fotokopisi',
    etiket: 'Kimlik Fotokopisi',
    kisaEtiket: 'Kimlik',
    aciklama: null,
    zorunluluk: 'zorunlu',
    kosul: null,
    yenileme: 'tek_seferlik',
    sonTarihGun: 0,
    dosyaIzinli: true,
    sistemTuru: false,
    aktif: true,
    sira: 1,
    updatedBy: null,
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  // G111 Koşu A — `resetAllMocks` dönüş değerini siler; rota `cariYil.yil`
  // okuduğundan bu satır ondan HEMEN SONRA gelmelidir.
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  // K-G45-17 — TÜM testlerin ortak varsayılanı: kimlikli oturum, uid
  // 'user-1'. Uid'e duyarlı testler (çapraz-kullanıcı taslak testi "user-2nin
  // taslağı user-1e teklif EDİLMEZ" + negatif kapı testi "oturum yükleniyorken")
  // kendi çağrısında `mockedUseSession.mockReturnValue(authenticated('user-2'))`
  // ya da `{ status: 'loading', session: null }` ile ezer.
  mockedUseSession.mockReturnValue(authenticated());
  mockedUseLocations.mockReturnValue(tekKampusDegeri());
  mockedFetchPeriodLockStatus.mockResolvedValue(false);
  mockedFetchClasses.mockResolvedValue([]);
  mockedFetchDocumentCatalog.mockResolvedValue([]);
  // Görev 10 (E24) — taslak testleri gerçek localStorage kullanır (jsdom);
  // gorevler-checklist.test.tsx İLE AYNI temizlik, testler arası SIZINTIYI
  // önler (bir testin yazdığı taslak başka bir testte "dönüşte bulunan
  // taslak" sanılıp ConfirmDialog'u BEKLENMEDİK açmasın).
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('BasvuruSihirbaziPage — yeni rota iskeleti', () => {
  it('yeni rotası dört adımlı patikayla açılır, ilk adım Çocuk', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderRoute('/lottery/applications/yeni');

    expect(await screen.findByRole('heading', { level: 2, name: ADIM.cocuk })).toBeInTheDocument();
    const patika = screen.getByRole('list', { name: LOTTERY_METIN.basvurular.form.baslikYeni });
    expect(within(patika).getAllByRole('listitem')).toHaveLength(4);
    expect(within(patika).getByText(ADIM.veli)).toBeInTheDocument();
    expect(within(patika).getByText(ADIM.kuraOncelik)).toBeInTheDocument();
    expect(within(patika).getByText(ADIM.onaylarOzet)).toBeInTheDocument();
    expect(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).toBeInTheDocument();

    // Bulgu 2 (E22) — özel eğitim kutusu SERBEST (kilitli değil) + açıklama
    // metni görünür. Kutuya yanlışlıkla `disabled` geri gelirse bu KIRMIZI
    // düşer (bugünkü dialogda AYNI kutu rızaya bağlı kilitliydi).
    expect(screen.getByRole('checkbox', { name: ALANLAR.specialEducation.etiket })).toBeEnabled();
    expect(screen.getByText(LOTTERY_METIN.basvurular.sihirbaz.ozelEgitimAciklama)).toBeInTheDocument();

    // Bulgu 5 (E30) — adım 1'in "Listeye Dön" çıkışı dönemi TAŞIR.
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.sihirbaz.listeyeDon })).toHaveAttribute(
      'href',
      `/lottery/applications?period=${encodeURIComponent(DONEM)}`,
    );
  });

  it('adım 1 doldurulup İleri\'ye BASILMADAN gezinilirse KaydedilmemisUyari devreye girer', async () => {
    // Bulgu 1 (Important) — inceleyicinin mutasyonu (`kirli`'yi sabit
    // `false` yapmak) 9 testin HİÇBİRİNİ kırmızıya düşürmedi; bu test o
    // boşluğu KAPATIR (aşağıda ampirik mutasyon kanıtı da alındı).
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    const { router } = renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.type(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false }), 'Elif');

    await act(async () => {
      await router.navigate('/children');
    });

    expect(await screen.findByText(SETTINGS_METIN.kaydedilmemis.baslik)).toBeInTheDocument();
    expect(screen.queryByTestId('cocuklar-sayfasi')).not.toBeInTheDocument();
  });

  it('adım 1 doğrulaması geçmeden İleri gitmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    expect(await screen.findByText('Ad gerekli')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: ADIM.cocuk })).toBeInTheDocument();
  });

  it('Geri gitmek serbest ve girilen veri korunur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await cocukAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.geri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).toHaveValue('Elif');
    expect(screen.getByLabelText(ALANLAR.childLastName.etiket, { exact: false })).toHaveValue('Demir');
  });

  it('ağ çağrısı 4. adımın gönderiminden ÖNCE HİÇ yapılmaz (adım 3 dahil)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);
    // Görev 9 — adım 3 artık VAR; onu da doldurup İleri'ye basmak
    // (havuz'da gerekçesiz geçerli — A1 pozitif) saveApplication'ı
    // TETİKLEMEMELİ (Görev 10'un adım 4'ü henüz yok, ağ çağrısı yalnız
    // ORADA olur).
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { level: 2, name: ADIM.kuraOncelik })).not.toBeInTheDocument(),
    );
    expect(mockedSaveApplication).not.toHaveBeenCalled();
  });

  it("adım 2 tamamlanınca adım 3'e (Kura ve Öncelik) geçilir, patika günceli işaretler", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);

    const guncelAdim = screen.getByRole('listitem', { current: 'step' });
    expect(within(guncelAdim).getByText(ADIM.kuraOncelik)).toBeInTheDocument();
    // Bölüm 1 (spec §7) — dialogla PAYLAŞILAN başlık/açıklama TEKRAR
    // KULLANILIYOR (messages.ts sözlüğü tekrar yazılmadı). `getByRole`
    // (h3 başlık) kullanılır — AYNI metin FormField'ın KENDİ `lotteryPosition`
    // etiketinde de geçiyor (bkz. messages.ts alanlar.lotteryPosition.etiket),
    // ham `getByText` iki eşleşme bulup belirsizleşirdi.
    expect(screen.getByRole('heading', { level: 3, name: LOTTERY_METIN.basvurular.form.kuraKonumuBaslik })).toBeInTheDocument();
    // Bölüm 2 (spec §7) — Görev 9'un EKLEDİĞİ yeni başlık.
    expect(screen.getByRole('heading', { level: 3, name: LOTTERY_METIN.basvurular.sihirbaz.oncelikBaslik })).toBeInTheDocument();
  });

  it("adım 3 doldurulup İleri'ye BASILMADAN gezinilirse KaydedilmemisUyari devreye girer", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    const { router } = renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);
    await user.click(
      screen.getByLabelText(LOTTERY_METIN.basvurular.form.konumSecenekleri.dogrudan, { exact: false }),
    );

    await act(async () => {
      await router.navigate('/children');
    });

    expect(await screen.findByText(SETTINGS_METIN.kaydedilmemis.baslik)).toBeInTheDocument();
    expect(screen.queryByTestId('cocuklar-sayfasi')).not.toBeInTheDocument();
  });

  it("adım 3'te Geri basılırsa adım 2'ye döner, girilen veli verisi korunur", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.geri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    expect(screen.getByLabelText(ALANLAR.guardianName.etiket, { exact: false })).toHaveValue('Ayşe Demir');
    expect(screen.getByLabelText(ALANLAR.guardianPhone.etiket, { exact: false })).toHaveValue('5551112233');
  });
});

describe('BasvuruSihirbaziPage — düzenleme rotası', () => {
  it('düzenleme rotası başvuruyu id ile yükler ve alanları doldurur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1', childFirstName: 'Elif' }));
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(mockedFetchApplication).toHaveBeenCalledWith('org-1', 'app-1');
    expect(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).toHaveValue('Elif');
    expect(screen.getByLabelText(ALANLAR.childLastName.etiket, { exact: false })).toHaveValue('Demir');
  });

  // İnceleme düzeltmesi turu 1 (Important 1) — silinen dialog testi
  // "düzenleme modunda mevcut rıza değerleri geri gelir"in KVKK/rıza yarısının
  // TEK bekçisiydi; PROBE-D yalnız consentHealthData'yı, yukarıdaki test
  // yalnız ad/soyadı ölçüyor. `toWizardValues` (routes/lottery/basvuru-sihirbazi.tsx)
  // consentKvkkAydinlatma/consentPhoto/consentChannel'ı
  // sunucudan (`row.…`) OKUMALI — sabite bağlanırsa (ör. hep false/'panel')
  // düzenleme modunda mevcut bir rıza SESSİZCE silinir, kanal SESSİZCE
  // sıfırlanır (hukuki bir onay kaydının sessiz imhası). 4. adıma kadar
  // (İleri×3) taşınıp taşınmadığı doğrulanır.
  it('düzenleme rotası consentKvkkAydinlatma/consentPhoto/consentChannel rızalarını 4. adıma kadar KORUYARAK taşır (İnceleme düzeltmesi turu 1, Important 1)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(
      applicationRow({
        id: 'app-1',
        consentKvkkAydinlatma: true,
        consentPhoto: true,
        consentHealthData: false,
        consentChannel: 'paper',
      }),
    );
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    expect(screen.getByLabelText(ALANLAR.consentKvkkAydinlatma.etiket)).toBeChecked();
    expect(screen.getByLabelText(ALANLAR.consentPhoto.etiket)).toBeChecked();
    expect(screen.getByRole('combobox', { name: ALANLAR.consentChannel.etiket })).toHaveTextContent(
      LOTTERY_METIN.basvurular.form.kanalSecenekleri.paper,
    );
  });

  // FINAL bulgu (whole-branch review, Important #2 — ON İKİNCİ SAHTE-YEŞİL)
  // — `toWizardValues`'ın YİRMİ alandan yalnız ÜÇÜNÜ (consentKvkkAydinlatma/
  // consentPhoto/consentChannel, yukarıdaki test) bir bekçisi vardı; BEŞ alan
  // (positionNote/ageGroupKeyOverride/specialEducation/preferredClassIds/
  // gender) sabite çevrilince (`row.gender ?? undefined` → `undefined`,
  // `row.positionNote ?? null` → `null`, vb.) whole-branch review'da
  // 282/5399 test YEŞİL kalmıştı — Görev 11 düzeltmesi 20 alanın yalnız
  // üçünü bağlamıştı. Senaryo: RAM raporlu bir çocuğun başvurusu yalnız
  // telefon düzeltmek için açılıp kaydedilince `specialEducation` sessizce
  // false'a döner — RAM belgesi hiç istenmez.
  it("düzenleme rotası positionNote/ageGroupKeyOverride/specialEducation/preferredClassIds/gender'ı KORUYARAK taşır (FINAL Important 2)", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      { id: 'sinif-1', name: 'Kelebekler', ageGroup: '3-4 yaş', capacity: 15, academicYear: '2026-2027', shift: 'sabah', colorIndex: 1, childCount: 10, teachers: [] },
      { id: 'sinif-2', name: 'Arılar', ageGroup: '3-4 yaş', capacity: 15, academicYear: '2026-2027', shift: 'sabah', colorIndex: 2, childCount: 8, teachers: [] },
    ] satisfies ClassSummary[]);
    mockedFetchApplication.mockResolvedValue(
      applicationRow({
        id: 'app-1',
        gender: 'male',
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'sehit_gazi',
        positionNote: 'Şehit çocuğu belgesi ibraz edildi',
        ageGroupKeyOverride: 'bes_yas',
        specialEducation: true,
        consentHealthData: true,
        preferredClassIds: ['sinif-1'],
      }),
    );
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    // gender — adım 1'in KENDİ combobox'ı.
    expect(
      screen.getByRole('combobox', { name: new RegExp(`^${ALANLAR.gender.etiket}`) }),
    ).toHaveTextContent(LOTTERY_METIN.basvurular.form.cinsiyetSecenekleri.male);
    // specialEducation — adım 1'in KENDİ checkbox'ı.
    expect(screen.getByRole('checkbox', { name: ALANLAR.specialEducation.etiket })).toBeChecked();
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    expect(screen.getByLabelText(ALANLAR.positionNote.etiket, { exact: false })).toHaveValue(
      'Şehit çocuğu belgesi ibraz edildi',
    );
    expect(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false })).toHaveValue('bes_yas');
    expect(await screen.findByLabelText('Kelebekler')).toBeChecked();
    expect(screen.getByLabelText('Arılar')).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    // adım 4 — specialEducation true olarak KORUNDUYSA Kural D'nin zorunlu
    // rıza açıklaması görünür (OnaylarOzetAdimi izole testi 1216 İLE AYNI
    // bekçi, uçtan uca).
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    expect(screen.getByText(OO.saglikRizasiZorunlu)).toBeInTheDocument();
  });

  it('başvuru bulunamazsa (null) boş durum gösterir; Listeye Dön dönemi taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(null);
    renderRoute('/lottery/applications/app-1/duzenle');

    expect(await screen.findByText(LOTTERY_METIN.basvurular.sihirbaz.bulunamadi.baslik)).toBeInTheDocument();
    expect(mockedFetchPeriodLockStatus).not.toHaveBeenCalled();
    // Bulgu 5 (E30) — bu senaryoda başvurunun KENDİ dönemi bilinmiyor
    // (bulunamadı); en iyi tahmin URL'deki/varsayılan dönem.
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.sihirbaz.listeyeDon })).toHaveAttribute(
      'href',
      `/lottery/applications?period=${encodeURIComponent(DONEM)}`,
    );
  });
});

describe('BasvuruSihirbaziPage — kura kilidi', () => {
  it('kilitli dönemde sihirbaz listeye döner (dönemi TAŞIYARAK) ve kura_kilitli mesajı gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockResolvedValue(true);
    renderRoute('/lottery/applications/yeni');

    // Bulgu 5 (E30) — yönlendirme dönemi DÜŞÜRMEZ (stub kendi search
    // param'ını gösteriyor, yukarı bkz. ListeSayfasiStub).
    expect(await screen.findByTestId('liste-sayfasi')).toHaveTextContent(`period=${DONEM}`);
    expect(await screen.findByText(LOTTERY_METIN.hatalar.kura_kilitli)).toBeInTheDocument();
  });

  it('kilit sorgusu hata verirse mesaj + "Tekrar dene" gösterir (Bulgu 3 — ÖNCEDEN fail-open)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchPeriodLockStatus.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    const tekrarDene = await screen.findByRole('button', { name: LOTTERY_METIN.hata.tekrarDene }, { timeout: 3000 });
    // Sihirbaz İÇERİĞİ henüz gösterilmemeli (kilit durumu bilinmeden içerik AÇILMAZ).
    expect(screen.queryByRole('heading', { level: 2, name: ADIM.cocuk })).not.toBeInTheDocument();

    mockedFetchPeriodLockStatus.mockResolvedValue(false);
    await user.click(tekrarDene);

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
  });
});

// G111 Koşu A (D11/D15) — create modunda `?period=` yoksa varsayılan dönem okulun
// cari yılından türer; ayar henüz gelmediyse (`isPending`) sihirbaz hiç kurulmaz
// (türetilmiş dönem, `BasvuruSihirbazi`nin ilk render'da yakaladığı forma
// gömülmesin) ve kilit sorgusu çalışmaz. `vi.useFakeTimers()` KULLANILMAZ: sahte
// zamanlayıcı `waitFor`/`findBy` çağrılarını asar (başlık yorumundaki ders);
// tarih yalnız `vi.setSystemTime` ile taklit edilir, `afterEach` gerçeğe döndürür.
describe('BasvuruSihirbaziPage — dönem varsayılanı okulun cari yılından (G111 Koşu A)', () => {
  it('create modunda dönem cari yıldan türer: kilit sorgusu 2027-2028 ile çağrılır (Nisan 2027; takvim 2028-2029 verirdi)', async () => {
    vi.setSystemTime(new Date('2027-04-10T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    renderRoute('/lottery/applications/yeni');

    await waitFor(() => expect(mockedFetchPeriodLockStatus).toHaveBeenCalledWith('org-1', '2027-2028'));
    // Sayfa oturduktan SONRA ölçülür: başka dönemle hiç çağrı yapılmadı.
    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(mockedFetchPeriodLockStatus).not.toHaveBeenCalledWith('org-1', '2028-2029');
  });

  it('ayar beklenirken sihirbaz formu render edilmez; ayar gelince form ayar dönemiyle kurulur (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    mockedUseOrganization.mockReturnValue(orgValue());
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderRoute('/lottery/applications/yeni');

    // Ayar beklenirken iskelet görünür; negatif iddia, sayfanın oturması için kısa bir
    // bekleyişten SONRA ölçülür.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.queryByRole('heading', { level: 2, name: ADIM.cocuk })).not.toBeInTheDocument();
    expect(mockedFetchPeriodLockStatus).not.toHaveBeenCalled();

    // Ayar gelir; sayfanın yeniden çizilmesi için aynı adrese `replace` ile
    // gezinilir (konum bağlamı değişir).
    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/lottery/applications/yeni', { replace: true });
    });

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(mockedFetchPeriodLockStatus).toHaveBeenCalledWith('org-1', '2028-2029');
    // Form ayar dönemiyle kuruldu: "Listeye Dön" çıkışı dönemi taşır.
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.sihirbaz.listeyeDon })).toHaveAttribute(
      'href',
      `/lottery/applications?period=${encodeURIComponent('2028-2029')}`,
    );
  });

  // Edit modunda "başvuru bulunamadı" dalı ayar beklenirken de görünür (detay sorgusu cari yıla bağlı
  // değil). Adreste dönem yoksa bekleyen türetilmiş yıl "Listeye Dön" bağlantısına GÖMÜLMEZ; ayar
  // gelince bağlantı ayar döneminden kurulur (liste ekranı kendi D15 kapısıyla bekler).
  it('edit modunda başvuru bulunamadığında "Listeye Dön" bağlantısı ayar beklenirken dönem taşımaz; ayar gelince taşır (D15)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(null);
    // Tip AÇIKÇA yazılır: yoksa `kaynak` alanı string'e genişler ve tsc kırılır.
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    const { router } = renderRoute('/lottery/applications/app-1/duzenle');

    expect(await screen.findByText(LOTTERY_METIN.basvurular.sihirbaz.bulunamadi.baslik)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.sihirbaz.listeyeDon })).toHaveAttribute(
      'href',
      '/lottery/applications',
    );

    // Ayar gelir; sayfanın yeniden çizilmesi için aynı adrese `replace` ile gezinilir.
    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/lottery/applications/app-1/duzenle', { replace: true });
    });

    await waitFor(() =>
      expect(screen.getByRole('link', { name: LOTTERY_METIN.basvurular.sihirbaz.listeyeDon })).toHaveAttribute(
        'href',
        `/lottery/applications?period=${encodeURIComponent('2028-2029')}`,
      ),
    );
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 9 — KuraOncelikAdimi kural matrisi (İZOLE render, tam rota YERİNE).
// lottery-applications.test.tsx'in dialog v2 testleriyle AYNI query kalıpları
// (getByLabelText(konum,{exact:false}) / combobox+listbox / gerekçe
// metinleri). Şemanın 14 kuralından adım 3'ü ilgilendiren altısı (A1/A2/A3/
// B/C1/C2) + E2 (konum→gerekçe/not/override temizliği, oncekiKonum kapılı)
// burada test edilir; kural E'nin (ozel_egitim⇒SE+rıza) SE yarısı (E1)
// AŞAĞIDAKİ `applyKuraOncelikE1` bloğunda, rıza yarısı Görev 10'un işi.
// ════════════════════════════════════════════════════════════════════
describe('KuraOncelikAdimi — adım 3ü ilgilendiren altı kural + E2', () => {
  const KONUM = LOTTERY_METIN.basvurular.form.konumSecenekleri;
  const GEREKCE = LOTTERY_METIN.basvurular.form.gerekceSecenekleri;

  function renderIzole(defaultValues?: Partial<KuraOncelikAdimiInput>) {
    mockedUseOrganization.mockReturnValue(orgValue());
    // ⚠ `mockedFetchClasses`e BURADA DOKUNULMAZ — global `beforeEach`
    // zaten `[]` varsayılanını kurar; bu satır önceden BURADA da tekrar
    // `[]` yazıyordu ve bir testin `renderIzole()`den ÖNCE verdiği ÖZEL
    // `mockResolvedValue`ı SESSİZCE eziyordu (Important 2 testinin ilk
    // hâlinde ampirik yakalandı — sınıf listesi hiç render edilmiyordu).
    const onNext = vi.fn();
    const onBack = vi.fn();
    const onKirliDegisti = vi.fn();
    const queryClient = createQueryClient();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <KuraOncelikAdimi
          defaultValues={defaultValues}
          onNext={onNext}
          onBack={onBack}
          onKirliDegisti={onKirliDegisti}
        />
      </QueryClientProvider>,
    );
    return { ...view, onNext, onBack, onKirliDegisti };
  }

  function gerekceComboboxu() {
    return screen.getByRole('combobox', { name: new RegExp(`^${ALANLAR.positionReasonCode.etiket}`) });
  }

  async function gerekceSec(user: ReturnType<typeof userEvent.setup>, kod: string) {
    await user.click(gerekceComboboxu());
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: GEREKCE[kod as keyof typeof GEREKCE] }));
  }

  // announcements-new.test.tsx'teki `sinif` fikstürü kalıbı AYNEN.
  function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
    return {
      id: 'sinif-1',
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

  // İnceleme düzeltmesi turu 1 (Important 2) — inceleyici priorityFlags VE
  // preferredClassIds FormField'larının İKİSİNİ BİRDEN silmiş, 34/34 YEŞİL
  // kalmıştı (tek koruma Bölüm 2'nin h3 başlığıydı). Bu iki test payload'a
  // GERÇEKTEN ulaştığını doğrular.
  it('preferredClassIds — bir sınıf işaretlenince onNext o sınıfın id\'siyle çağrılır (Important 2)', async () => {
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'sinif-1', name: 'Kelebekler' }), sinif({ id: 'sinif-2', name: 'Arılar' })]);
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await screen.findByLabelText('Arılar');
    await user.click(screen.getByLabelText('Kelebekler'));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() => expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ preferredClassIds: ['sinif-1'] })));
  });

  it('priorityFlags — bir öncelik bayrağı işaretlenince onNext o bayrakla çağrılır (Important 2)', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    const { oncelikBayraklari } = LOTTERY_METIN.basvurular;
    await user.click(screen.getByLabelText(oncelikBayraklari.sibling));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ priorityFlags: { sibling: true } })),
    );
  });

  it('havuz seçiliyken (varsayılan) gerekçe/not/yaş grubu alanları HİÇ görünmez', () => {
    renderIzole();
    expect(screen.queryByRole('combobox', { name: new RegExp(`^${ALANLAR.positionReasonCode.etiket}`) })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(ALANLAR.positionNote.etiket, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false })).not.toBeInTheDocument();
  });

  it("bir alan değiştirilince onKirliDegisti(true) çağrılır (Görev 8 Bulgu 1 kalıbı — host'un KaydedilmemisUyari sinyali)", async () => {
    const user = userEvent.setup();
    const { onKirliDegisti } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await waitFor(() => expect(onKirliDegisti).toHaveBeenCalledWith(true));
  });

  it('dogrudan seçilince yalnız DOGRUDAN_REASON_CODES seçenekleri sunulur', async () => {
    const user = userEvent.setup();
    renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await user.click(gerekceComboboxu());
    const listbox = await screen.findByRole('listbox');
    const secenekMetinleri = within(listbox)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(secenekMetinleri).toEqual(DOGRUDAN_REASON_CODES.map((kod) => GEREKCE[kod]));
  });

  it('havuz_disi seçilince yalnız HAVUZ_DISI_REASON_CODES seçenekleri sunulur', async () => {
    const user = userEvent.setup();
    renderIzole();
    await user.click(screen.getByLabelText(KONUM.havuz_disi, { exact: false }));
    await user.click(gerekceComboboxu());
    const listbox = await screen.findByRole('listbox');
    const secenekMetinleri = within(listbox)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(secenekMetinleri).toEqual(HAVUZ_DISI_REASON_CODES.map((kod) => GEREKCE[kod]));
  });

  it('ageGroupKeyOverride yalnız dogrudan konumunda görünür', async () => {
    const user = userEvent.setup();
    renderIzole();
    await user.click(screen.getByLabelText(KONUM.havuz_disi, { exact: false }));
    expect(screen.queryByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false })).not.toBeInTheDocument();

    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    expect(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false })).toBeInTheDocument();
  });

  it('A1 pozitif — havuz konumunda (varsayılan) gerekçesiz İleri geçer', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ lotteryPosition: 'havuz', positionReasonCode: null })),
    );
  });

  it('A1 negatif — mount anında tutarsız (havuz + gerekçe) veriyle İleri gitmez, GÖRÜNÜR uyarı çıkar (Important 1 düzeltmesi)', async () => {
    // Yalnız server-kaynaklı bayat veriyle üretilebilir (E2'nin oncekiKonum
    // kapısı mount'ta HİÇ tetiklenmez — gerçekten değişmedi, bkz. aşağıdaki
    // "mount anında ... SESSİZCE silinmez" testi AYNI ilkeyi TERSTEN kanıtlar).
    // İnceleme düzeltmesi turu 1 (Important 1) — hatanın KENDİSİ hâlâ görünmez
    // (`positionReasonCode` FormField'ı konum 'havuz' olduğunda JSX'ten
    // TAMAMEN kalkıyor) ama artık `onInvalid` bunu yakalayıp GÖRÜNÜR bir
    // uyarı gösteriyor + alanı otomatik temizliyor — kullanıcı sessizce
    // TAKILI KALMIYOR.
    const user = userEvent.setup();
    const { onNext } = renderIzole({ lotteryPosition: 'havuz', positionReasonCode: 'sehit_gazi' });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText(LOTTERY_METIN.basvurular.sihirbaz.tutarsizVeriUyarisi)).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('A2 negatif — dogrudan konumunda gerekçe seçilmezse İleri gitmez', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText('Bir gerekçe seç')).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('A3 negatif — havuz_disi konumunda gerekçe seçilmezse İleri gitmez', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.havuz_disi, { exact: false }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText('Bir gerekçe seç')).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("B negatif — 'okul kararı' gerekçesi seçilince not boş bırakılırsa İleri gitmez", async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await gerekceSec(user, 'okul_karari');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText('Bu gerekçe için not girilmesi gerekir')).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("B pozitif — 'diğer' gerekçesi seçilip not girilirse İleri geçer", async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.havuz_disi, { exact: false }));
    await gerekceSec(user, 'diger');
    await user.type(screen.getByLabelText(ALANLAR.positionNote.etiket, { exact: false }), 'açıklama notu');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(
        expect.objectContaining({ lotteryPosition: 'havuz_disi', positionReasonCode: 'diger', positionNote: 'açıklama notu' }),
      ),
    );
  });

  it('C1 negatif — ageGroupKeyOverride doluyken konum dogrudan DEĞİLSE İleri gitmez, GÖRÜNÜR uyarı çıkar; GÖRÜNÜR gerekçe seçimi KORUNUR (Important 1 + düzeltme turu 2 gerileme testi)', async () => {
    // İnceleme düzeltmesi turu 1 (Important 1) — `ageGroupKeyOverride`
    // FormField'ı konum 'dogrudan' DEĞİLKEN JSX'ten kalkıyor OLSA da artık
    // `onInvalid` bunu YAKALIYOR: görünür bir uyarı çıkar VE alan OTOMATİK
    // temizlenir.
    // İnceleme düzeltmesi turu 2 (Important, gerileme düzeltmesi) — KALICI
    // BEKÇİ: `positionReasonCode` BURADA GÖRÜNÜR VE GEÇERLİ ('yas_disi',
    // havuz_disi için geçerli bir kod) — `onInvalid` yalnız GİZLİ VE HATALI
    // olan `ageGroupKeyOverride`'ı temizlemeli, gerekçeyi SİLMEMELİ (turu 1'in
    // ilk hâli `konumDegisimTemizligi`yi çağırıp gerekçeyi de SESSİZCE
    // siliyordu — inceleyicinin ampirik probe'u bunu yakaladı). Yalnız
    // yetim alan temizlendiği için ikinci "İleri" tıklaması BU DALDA artık
    // gerçekten geçer (öncekinin aksine, o dalda ikinci tıklama YENİ bir A3
    // hatasıyla karşılaşıyordu).
    const user = userEvent.setup();
    const { onNext } = renderIzole({
      lotteryPosition: 'havuz_disi',
      positionReasonCode: 'yas_disi',
      ageGroupKeyOverride: 'bes_yas',
    });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText(LOTTERY_METIN.basvurular.sihirbaz.tutarsizVeriUyarisi)).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
    // KALICI BEKÇİ — görünür, geçerli gerekçe seçimi SİLİNMEDİ.
    expect(gerekceComboboxu()).toHaveTextContent(GEREKCE.yas_disi);

    // Yetim alan otomatik temizlendi — ikinci İleri artık GERÇEKTEN geçer.
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(
        expect.objectContaining({ lotteryPosition: 'havuz_disi', positionReasonCode: 'yas_disi', ageGroupKeyOverride: null }),
      ),
    );
  });

  it('Görev 10 kaskadı (E3) sonrası yetim ageGroupKeyOverride ile İleri basılınca GÖRÜNÜR uyarı çıkar ve alan otomatik temizlenir — ikinci İleri geçer (Important 1)', async () => {
    // İnceleyicinin somut senaryosu (inceleme turu 1): adım 3'te dogrudan+
    // ozel_egitim+yaş grubu override girilir → adım 4'te sağlık rızası geri
    // çekilir → E3 (Görev 10, host) lotteryPosition='havuz'+
    // positionReasonCode=null yazar AMA ageGroupKeyOverride'a HİÇ dokunmaz
    // (E2/E3 kaskadı adım 3 unmount olduğundan KOPUK) → adım 3'e dönülünce
    // konum 'havuz', override alanı JSX'te YOK, reasonCode ise ZATEN null
    // (A1 açısından geçerli) — TEK sorun yetim `ageGroupKeyOverride`. Burada
    // Görev 10'un E3'ünü henüz TAKLİT ETMİYORUZ (o Görev 10'un işi); yalnız
    // adım 3'ün BU durumdaki (kaskadın host tarafı KOPUK bıraktığı tam hâl)
    // davranışını doğrudan kuruyoruz.
    const user = userEvent.setup();
    const { onNext } = renderIzole({ lotteryPosition: 'havuz', ageGroupKeyOverride: 'bes_yas' });

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(await screen.findByText(LOTTERY_METIN.basvurular.sihirbaz.tutarsizVeriUyarisi)).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();

    // Alan `onInvalid` içinde OTOMATİK temizlendi — ikinci "İleri" artık geçer.
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(
        expect.objectContaining({ lotteryPosition: 'havuz', ageGroupKeyOverride: null, positionReasonCode: null }),
      ),
    );
  });

  it('C2 pozitif — dogrudan + geçerli ageGroupKeyOverride ile İleri geçer', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await gerekceSec(user, 'sehit_gazi');
    await user.type(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false }), 'bes_yas');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await waitFor(() => expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ ageGroupKeyOverride: 'bes_yas' })));
  });

  it('C2 negatif — dogrudan + geçersiz biçimli ageGroupKeyOverride ile İleri gitmez', async () => {
    const user = userEvent.setup();
    const { onNext } = renderIzole();
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await gerekceSec(user, 'sehit_gazi');
    await user.type(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false }), 'BEŞ YAŞ!');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    expect(
      await screen.findByText('Küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)'),
    ).toBeInTheDocument();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('E2 — mount anında (düzenleme modu) mevcut GEÇERLİ gerekçe SESSİZCE silinmez (oncekiKonum kapısı)', () => {
    // Mutasyon hedefi #2: oncekiKonum kapısı kaldırılıp efekt yalnız
    // `[lotteryPosition]`e bağlı BIRAKILSA effect yine de İLK render'da BİR
    // KEZ çalışır (React dependency-effect semantiği) ve düzenleme modunda
    // gelen GEÇERLİ gerekçeyi SESSİZCE siler — bu test o regresyonu yakalar.
    renderIzole({ lotteryPosition: 'dogrudan', positionReasonCode: 'sehit_gazi' });
    expect(gerekceComboboxu()).toHaveTextContent(GEREKCE.sehit_gazi);
  });

  it('E2 — konum GERÇEKTEN değişince: gerekçe HER ZAMAN temizlenir, override yalnız dogrudan dışında temizlenir, not YALNIZ havuza dönüşte temizlenir', async () => {
    const user = userEvent.setup();
    renderIzole();

    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await gerekceSec(user, 'okul_karari');
    await user.type(screen.getByLabelText(ALANLAR.positionNote.etiket, { exact: false }), 'okul kararı notu');
    await user.type(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false }), 'bes_yas');

    // dogrudan → havuz_disi: gerekçe HER ZAMAN temizlenir (okul_karari HER
    // İKİ kümede de geçerli olduğundan — temizlenmeseydi bu geçiş SESSİZCE
    // "doğru" görünürdü, bu yüzden BİLEREK okul_karari seçildi); override
    // KAYBOLUR (artık dogrudan değil); not KORUNUR (havuz'a DÖNÜŞ değil).
    await user.click(screen.getByLabelText(KONUM.havuz_disi, { exact: false }));
    expect(screen.queryByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false })).not.toBeInTheDocument();
    expect(screen.getByLabelText(ALANLAR.positionNote.etiket, { exact: false })).toHaveValue('okul kararı notu');
    expect(gerekceComboboxu()).not.toHaveTextContent(GEREKCE.okul_karari);

    // havuz_disi → havuz: gerekçe + not bölümü TAMAMEN kaybolur (temizlenmiş
    // olduğunun DOLAYLI kanıtı — A1 kuralı zaten bunu ZORUNLU kılar).
    await user.click(screen.getByLabelText(KONUM.havuz, { exact: false }));
    expect(screen.queryByLabelText(ALANLAR.positionNote.etiket, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: new RegExp(`^${ALANLAR.positionReasonCode.etiket}`) })).not.toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 9 — applyKuraOncelikE1 (host'un E1 mantığı, SAF fonksiyon, DOM'suz).
// o tarihte application-form-dialog.tsx:161-169 karşılığı: 'ozel_egitim' gerekçesi
// seçilince specialEducation TEK YÖNLÜ true olur (adım 4 henüz mevcut
// olmadığından bu, host'un E1 davranışının TEK gözlemlenebilir yüzeyi).
// ════════════════════════════════════════════════════════════════════
describe('applyKuraOncelikE1 — host mantığı (saf fonksiyon)', () => {
  function taban(overrides: Partial<ApplicationV2Input> = {}): ApplicationV2Input {
    return {
      period: DONEM,
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      gender: undefined,
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      guardianEmail: '',
      priorityFlags: {},
      note: '',
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel',
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
      ...overrides,
    };
  }

  function kuraOncelikDegerleri(overrides: Partial<KuraOncelikAdimiInput> = {}): KuraOncelikAdimiInput {
    return {
      lotteryPosition: 'dogrudan',
      positionReasonCode: 'ozel_egitim',
      positionNote: null,
      ageGroupKeyOverride: null,
      priorityFlags: {},
      preferredClassIds: [],
      ...overrides,
    };
  }

  it("gerekçe 'ozel_egitim' seçilince specialEducation false'tan true'ya döner", () => {
    const sonuc = applyKuraOncelikE1(taban({ specialEducation: false }), kuraOncelikDegerleri());
    expect(sonuc.specialEducation).toBe(true);
  });

  it("gerekçe 'ozel_egitim' seçiliyken specialEducation zaten true'ysa true KALIR (idempotent)", () => {
    const sonuc = applyKuraOncelikE1(taban({ specialEducation: true }), kuraOncelikDegerleri());
    expect(sonuc.specialEducation).toBe(true);
  });

  it("TEK YÖNLÜ — gerekçe 'ozel_egitim' DEĞİLKEN specialEducation true İSE false'a DÖNMEZ", () => {
    const sonuc = applyKuraOncelikE1(
      taban({ specialEducation: true }),
      kuraOncelikDegerleri({ positionReasonCode: 'sehit_gazi' }),
    );
    expect(sonuc.specialEducation).toBe(true);
  });

  it("gerekçe null (havuz) iken specialEducation false İSE false KALIR (dokunulmaz)", () => {
    const sonuc = applyKuraOncelikE1(
      taban({ specialEducation: false }),
      kuraOncelikDegerleri({ lotteryPosition: 'havuz', positionReasonCode: null }),
    );
    expect(sonuc.specialEducation).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 10 — applyE3SaglikRizasiGeriCekildi (host'un E3 mantığı, SAF
// fonksiyon, DOM'suz). o tarihte application-form-dialog.tsx:197-205 karşılığı.
// ════════════════════════════════════════════════════════════════════
describe('applyE3SaglikRizasiGeriCekildi — host mantığı (saf fonksiyon)', () => {
  it("gerekçe 'ozel_egitim' DEĞİLKEN yalnız specialEducation sıfırlanır, konum DOKUNULMAZ", () => {
    const sonuc = applyE3SaglikRizasiGeriCekildi(
      tabanDeger({ specialEducation: true, lotteryPosition: 'dogrudan', positionReasonCode: 'sehit_gazi' }),
    );
    expect(sonuc.specialEducation).toBe(false);
    expect(sonuc.lotteryPosition).toBe('dogrudan');
    expect(sonuc.positionReasonCode).toBe('sehit_gazi');
  });

  it("Mutasyon hedefi 6 (KONTROLÖR KARARI 3) — gerekçe 'ozel_egitim' İKEN konum 'havuz'a döner VE konumDegisimTemizligi kaskadı TAM uygulanır (positionNote + ageGroupKeyOverride de temizlenir)", () => {
    const sonuc = applyE3SaglikRizasiGeriCekildi(
      tabanDeger({
        specialEducation: true,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'ozel_egitim',
        positionNote: 'RAM raporu ekte',
        ageGroupKeyOverride: 'bes_yas',
      }),
    );
    expect(sonuc).toMatchObject({
      specialEducation: false,
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
    });
  });

  it('geri kalan alanlara DOKUNMAZ (guardianName/childFirstName AYNEN korunur)', () => {
    const sonuc = applyE3SaglikRizasiGeriCekildi(
      tabanDeger({ specialEducation: true, positionReasonCode: 'ozel_egitim' }),
    );
    expect(sonuc.guardianName).toBe('Ayşe Demir');
    expect(sonuc.childFirstName).toBe('Elif');
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 10 (E24) — taslak.ts'in saf fonksiyonları, DOM'suz.
// ════════════════════════════════════════════════════════════════════
describe('taslak.ts — saf fonksiyonlar (E24)', () => {
  const ANAHTAR = taslakAnahtari('org-1', 'user-1', null);
  const SIMDI = new Date('2027-01-10T10:00:00Z').getTime();

  it('taslakAnahtari org+applicationId(yeni/gerçek id) ile ayrışır', () => {
    expect(taslakAnahtari('org-1', 'user-1', null)).not.toBe(taslakAnahtari('org-1', 'user-1', 'app-1'));
    expect(taslakAnahtari('org-1', 'user-1', 'app-1')).not.toBe(taslakAnahtari('org-2', 'user-1', 'app-1'));
  });

  // K-G45-17 — YENİ test: aynı org+applicationId için farklı uid'ler FARKLI
  // anahtar üretir (kullanıcı A'nın taslağı B'ye teklif edilmemeli — paylaşılan
  // okul bilgisayarı senaryosu, KVKK md.6 gerekçesi taslak.ts başlık yorumunda).
  it('taslakAnahtari İKİ farklı uid için AYNI org+applicationId ile FARKLI anahtar üretir', () => {
    expect(taslakAnahtari('org-1', 'user-1', 'app-1')).not.toBe(taslakAnahtari('org-1', 'user-2', 'app-1'));
    expect(taslakAnahtari('org-1', 'user-1', null)).not.toBe(taslakAnahtari('org-1', 'user-2', null));
    // İnceleme düzeltmesi (Important 1, a) — biçim/SIRA bekçisiz kalmıştı: uid'i
    // orgId ile YER DEĞİŞTİRSE de yukarıdaki iki `not.toBe` YİNE geçerdi (ikisi de
    // hâlâ birbirinden farklı olurdu). Tam-biçim assert'i sırayı KİLİTLER —
    // `draft:{orgId}:{uid}:basvuru:{id}` (uid orgId'den SONRA, ekran'dan ÖNCE, §10.4).
    expect(taslakAnahtari('org-1', 'user-1', 'app-1')).toBe('draft:org-1:user-1:basvuru:app-1');
  });

  it('yaz→oku roundtrip: yazılan içerik AYNEN geri gelir', () => {
    const deger = taslakDegeriUret(tabanDeger({ note: 'test notu' }));
    taslakYaz(ANAHTAR, deger, SIMDI);
    expect(taslakOku(ANAHTAR, SIMDI)).toEqual(deger);
  });

  it('Mutasyon hedefi (E24 — rıza sızıntısı) — taslakDegeriUret rıza alanlarını İÇERMEZ', () => {
    const deger = taslakDegeriUret(
      tabanDeger({
        consentKvkkAydinlatma: true,
        consentPhoto: true,
        consentHealthData: true,
        consentChannel: 'paper',
      }),
    );
    expect(deger).not.toHaveProperty('consentKvkkAydinlatma');
    expect(deger).not.toHaveProperty('consentPhoto');
    expect(deger).not.toHaveProperty('consentHealthData');
    expect(deger).not.toHaveProperty('consentChannel');
    // Diskteki HAM JSON'da da yok — yalnız TS tipinin ÖNLEDİĞİ bir şey
    // DEĞİL, runtime'da da SIZMADIĞININ kanıtı.
    taslakYaz(ANAHTAR, deger, SIMDI);
    const ham = JSON.parse(localStorage.getItem(ANAHTAR) as string) as { veri: Record<string, unknown> };
    expect(Object.keys(ham.veri)).not.toEqual(expect.arrayContaining(['consentHealthData', 'consentPhoto']));
  });

  it('Mutasyon hedefi (E24 — TTL) — 24 saatten eski taslak okunmaz VE silinir', () => {
    const deger = taslakDegeriUret(tabanDeger());
    taslakYaz(ANAHTAR, deger, SIMDI);
    const yirmiDortSaatBirSaniyeSonra = SIMDI + 24 * 60 * 60 * 1000 + 1000;
    expect(taslakOku(ANAHTAR, yirmiDortSaatBirSaniyeSonra)).toBeNull();
    expect(localStorage.getItem(ANAHTAR)).toBeNull();
  });

  it('23 saat 59 dakikalık taslak HÂLÂ okunur (TTL sınırının İÇİNDE — KALICI BEKÇİ, eşik yanlış yönde kaymasın)', () => {
    const deger = taslakDegeriUret(tabanDeger());
    taslakYaz(ANAHTAR, deger, SIMDI);
    const neredeyseYirmiDortSaat = SIMDI + 24 * 60 * 60 * 1000 - 1000;
    expect(taslakOku(ANAHTAR, neredeyseYirmiDortSaat)).toEqual(deger);
  });

  it('bozuk JSON içeren anahtar güvenle null döner (patlamaz — localStorage her ortamda çalışmaz ilkesi)', () => {
    localStorage.setItem(ANAHTAR, '{bozuk json');
    expect(taslakOku(ANAHTAR, SIMDI)).toBeNull();
  });

  it('taslakSil sonrası taslakOku null döner', () => {
    taslakYaz(ANAHTAR, taslakDegeriUret(tabanDeger()), SIMDI);
    taslakSil(ANAHTAR);
    expect(taslakOku(ANAHTAR, SIMDI)).toBeNull();
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 10 — OnaylarOzetAdimi İZOLE (KuraOncelikAdimi'nin renderIzole
// kalıbı AYNEN — host olmadan, dört consent* alanı + künye + belge şeridi).
// ════════════════════════════════════════════════════════════════════
describe('OnaylarOzetAdimi — izole (adım 4)', () => {
  function renderOnaylarOzetIzole(
    deger: ApplicationV2Input,
    opts: { gonderimHatalari?: string[]; loading?: boolean } = {},
  ) {
    mockedUseOrganization.mockReturnValue(orgValue());
    const onDuzenle = vi.fn();
    const onSaglikRizasiGeriCekildi = vi.fn();
    const onKirliDegisti = vi.fn();
    const onBack = vi.fn();
    const onNext = vi.fn();
    const queryClient = createQueryClient();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <OnaylarOzetAdimi
          deger={deger}
          onDuzenle={onDuzenle}
          onSaglikRizasiGeriCekildi={onSaglikRizasiGeriCekildi}
          onKirliDegisti={onKirliDegisti}
          onBack={onBack}
          onNext={onNext}
          loading={opts.loading}
          gonderimHatalari={opts.gonderimHatalari}
        />
      </QueryClientProvider>,
    );
    return { ...view, onDuzenle, onSaglikRizasiGeriCekildi, onKirliDegisti, onBack, onNext };
  }

  it('özet dört adımın verisini künye olarak gösterir (form alanı tekrarı DEĞİL)', () => {
    renderOnaylarOzetIzole(tabanDeger({ gender: 'female' }));

    expect(screen.getByText('Elif Demir')).toBeInTheDocument();
    expect(screen.getByText('01.05.2023')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Demir')).toBeInTheDocument();
    expect(screen.getByText('5551112233')).toBeInTheDocument();

    // İnceleme düzeltmesi turu 1 (Minor 4) — "KVKK Onayları" bölüm başlığı/
    // açıklaması silinen dialog testi #4'ün TEK bekçisiydi; bölüm tümden
    // silinse bugüne kadar hiçbir sihirbaz testi fark etmezdi.
    expect(screen.getByText(LOTTERY_METIN.basvurular.form.kvkkBaslik)).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.basvurular.form.kvkkAciklama)).toBeInTheDocument();

    // Künye SALT-OKUNUR — adım 1/2'nin KENDİ form alanları (input/select)
    // burada HİÇ render EDİLMEZ.
    expect(screen.queryByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(ALANLAR.guardianName.etiket, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: new RegExp(`^${ALANLAR.gender.etiket}`) })).not.toBeInTheDocument();
  });

  it('her özet bloğunda Düzenle düğmesi var ve ilgili adıma döner (E23) — C1 düzeltmesi: form.getValues() de TAŞINIR', async () => {
    const user = userEvent.setup();
    const { onDuzenle } = renderOnaylarOzetIzole(tabanDeger());

    const cocukBaslik = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    await user.click(
      within(cocukBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    expect(onDuzenle).toHaveBeenLastCalledWith(1, expect.any(Object));

    const veliBaslik = screen.getByRole('heading', { level: 3, name: ADIM.veli });
    await user.click(
      within(veliBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    expect(onDuzenle).toHaveBeenLastCalledWith(2, expect.any(Object));

    const kuraBaslik = screen.getByRole('heading', { level: 3, name: ADIM.kuraOncelik });
    await user.click(
      within(kuraBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    expect(onDuzenle).toHaveBeenLastCalledWith(3, expect.any(Object));
  });

  it('specialEducation işaretliyse sağlık onayı zorunlu işaretlenir ve nedeni yazar (E22/Kural D)', () => {
    renderOnaylarOzetIzole(tabanDeger({ specialEducation: true }));
    expect(screen.getByText(OO.saglikRizasiZorunlu)).toBeInTheDocument();
    expect(screen.getByText('(zorunlu)')).toBeInTheDocument();
  });

  it('specialEducation işaretli DEĞİLSE sağlık onayı açıklaması/zorunlu işareti YOK', () => {
    renderOnaylarOzetIzole(tabanDeger({ specialEducation: false }));
    expect(screen.queryByText(OO.saglikRizasiZorunlu)).not.toBeInTheDocument();
  });

  it('belge bilgi şeridi katalogdan aktif zorunlu belgeleri listeler', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue([
      katalogSatiri({ docType: 'kimlik', etiket: 'Kimlik Fotokopisi', zorunluluk: 'zorunlu', aktif: true }),
      katalogSatiri({ docType: 'saglik_raporu', etiket: 'Sağlık Raporu', zorunluluk: 'istege_bagli', aktif: true }),
      katalogSatiri({ docType: 'pasif_belge', etiket: 'Pasif Belge', zorunluluk: 'zorunlu', aktif: false }),
    ]);
    renderOnaylarOzetIzole(tabanDeger());
    expect(await screen.findByText(/Kimlik Fotokopisi/)).toBeInTheDocument();
    // İstege_bağlı (zorunlu DEĞİL) VE pasif (aktif DEĞİL) satırlar şeritte YOK.
    expect(screen.queryByText(/Sağlık Raporu/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pasif Belge/)).not.toBeInTheDocument();
  });

  it('specialEducation işaretliyse şeritte RAM raporu da görünür', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue([
      katalogSatiri({ docType: 'kimlik', etiket: 'Kimlik Fotokopisi', zorunluluk: 'zorunlu' }),
      katalogSatiri({ docType: 'ram_raporu', etiket: 'RAM Raporu', zorunluluk: 'kosullu', kosul: 'ozel_egitim' }),
    ]);
    const { unmount } = renderOnaylarOzetIzole(tabanDeger({ specialEducation: false }));
    await screen.findByText(/Kimlik Fotokopisi/);
    expect(screen.queryByText(/RAM Raporu/)).not.toBeInTheDocument();
    unmount();

    renderOnaylarOzetIzole(tabanDeger({ specialEducation: true }));
    expect(await screen.findByText(/RAM Raporu/)).toBeInTheDocument();
  });

  it('dönem özette salt-okunur görünür (E30)', () => {
    renderOnaylarOzetIzole(tabanDeger({ period: DONEM }));
    expect(screen.getByText(DONEM)).toBeInTheDocument();
  });

  it("Mutasyon hedefi (E3 — YOKLUK DEĞİL) — sağlık rızası HİÇ VERİLMEMİŞKEN (mount'ta false) onSaglikRizasiGeriCekildi ÇAĞRILMAZ", () => {
    const { onSaglikRizasiGeriCekildi } = renderOnaylarOzetIzole(
      tabanDeger({
        specialEducation: true,
        positionReasonCode: 'ozel_egitim',
        lotteryPosition: 'dogrudan',
        consentHealthData: false,
      }),
    );
    expect(onSaglikRizasiGeriCekildi).not.toHaveBeenCalled();
  });

  it('sağlık rızası GERÇEKTEN true→false geçtiğinde onSaglikRizasiGeriCekildi TAM BİR KEZ çağrılır (KONTROLÖR KARARI 1)', async () => {
    const user = userEvent.setup();
    const { onSaglikRizasiGeriCekildi } = renderOnaylarOzetIzole(tabanDeger({ consentHealthData: false }));
    const kutu = screen.getByRole('checkbox', { name: ALANLAR.consentHealthData.etiket });

    await user.click(kutu); // false→true — TETİKLEMEMELİ.
    expect(onSaglikRizasiGeriCekildi).not.toHaveBeenCalled();

    await user.click(kutu); // true→false — TETİKLEMELİ.
    expect(onSaglikRizasiGeriCekildi).toHaveBeenCalledTimes(1);
  });

  it('düzenleme modunda ZATEN true gelen bir rıza mount anında SESSİZCE geri çekilmiş SAYILMAZ (E2 oncekiKonum kapısıyla AYNI desen)', () => {
    const { onSaglikRizasiGeriCekildi } = renderOnaylarOzetIzole(tabanDeger({ consentHealthData: true }));
    expect(onSaglikRizasiGeriCekildi).not.toHaveBeenCalled();
  });
});

// ════════════════════════════════════════════════════════════════════
// Görev 10 — uçtan uca (route seviyesi): gönderim, künye-host bağlantısı,
// gönderim öncesi safeParse kapısı, oto-taslak. `renderRoute` (GERÇEK
// zamanlayıcı) kullanılır — yalnız debounce testinde `renderHostIzole`
// (host'u ÇIPLAK render eder, async kapı yok) + sahte zamanlayıcı.
// ════════════════════════════════════════════════════════════════════
describe('BasvuruSihirbaziPage — adım 4 (Onaylar ve Özet, Görev 10)', () => {
  it("özet dört adımın verisini künye olarak gösterir — host'tan gerçek akışla (form alanı tekrarı DEĞİL)", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);

    expect(screen.getByText('Elif Demir')).toBeInTheDocument();
    expect(screen.getByText('06.07.2026')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Demir')).toBeInTheDocument();
    expect(screen.getByText('5551112233')).toBeInTheDocument();
  });

  it('Düzenle düğmesi GERÇEKTEN ilgili adıma döner ve önceki veri korunur (E23, uçtan uca host kablolaması)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);

    const cocukBaslik = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    await user.click(
      within(cocukBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).toHaveValue('Elif');
  });

  it("Görev 9'un belgelediği senaryo — dogrudan+ozel_egitim+ageGroupKeyOverride iken adım 4'te sağlık rızası verilip GERİ çekilince, adım 3'e dönüşte kaskad TAM temizlenmiş olur (E3 uçtan uca kablolama, Mutasyon hedefi 6'nın WIRING kanıtı)", async () => {
    // sihirbaz-adimlari.tsx'teki `KuraOncelikAdimi` "Somut senaryo" yorumunun belgelediği TAM senaryo — E3'ün
    // konumDegisimTemizligi çağrısı KALDIRILSA (Mutasyon 6) ageGroupKeyOverride
    // yetim KALIR ve adım 3'e dönüşte İkinci "İleri" tutarsizVeriUyarisi
    // ile TIKANIR; bu test o kaskadın GERÇEKTEN host'a KABLOLANDIĞINI (saf
    // fonksiyon testinin ÖTESİNDE) kanıtlar.
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await cocukAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await veliAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    const KONUM = LOTTERY_METIN.basvurular.form.konumSecenekleri;
    const GEREKCE = LOTTERY_METIN.basvurular.form.gerekceSecenekleri;
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await user.click(screen.getByRole('combobox', { name: new RegExp(`^${ALANLAR.positionReasonCode.etiket}`) }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: GEREKCE.ozel_egitim }));
    await user.type(screen.getByLabelText(ALANLAR.ageGroupKeyOverride.etiket, { exact: false }), 'bes_yas');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    // Sağlık rızasını VER, sonra GERİ ÇEK (true→false geçişi — E3 tetiklenir).
    // specialEducation E1 ile true olduğundan (gerekçe 'ozel_egitim') Label
    // "(zorunlu)" sr-only metnini de taşır — `new RegExp(...)` ile eşleşir.
    const kutu = screen.getByRole('checkbox', { name: new RegExp(`^${ALANLAR.consentHealthData.etiket}`) });
    await user.click(kutu);
    await user.click(kutu);

    // Adım 3'e Düzenle ile dön — kaskad ÇALIŞTIYSA ageGroupKeyOverride
    // yetim KALMAMALI, ikinci "İleri" HİÇBİR uyarı GÖSTERMEDEN geçer.
    const kuraBaslik = screen.getByRole('heading', { level: 3, name: ADIM.kuraOncelik });
    await user.click(
      within(kuraBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    expect(screen.queryByText(LOTTERY_METIN.basvurular.sihirbaz.tutarsizVeriUyarisi)).not.toBeInTheDocument();
  });

  it('sağlık onayı verilmeden gönderilemez (specialEducation işaretliyken) — hata hangi adımı düzeltmesi gerektiğini söyler (KONTROLÖR KARARI 2)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await cocukAdiminiDoldur(user);
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.specialEducation.etiket }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await veliAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    // consentHealthData İŞARETLENMEDEN doğrudan Kaydet.
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    expect(
      await screen.findByText(`${ADIM.cocuk}: Sağlık verisi işleme rızası olmadan işaretlenemez`),
    ).toBeInTheDocument();
    expect(mockedSaveApplication).not.toHaveBeenCalled();
  });

  it("Mutasyon hedefi (KONTROLÖR KARARI 2 — safeParse kapısı) — TAM applicationV2Schema.safeParse'in KENDİSİ mesajı üretir, host uydurmaz", async () => {
    // Kural D'nin TAM zod mesajı (lottery.ts) BİREBİR — kapı kaldırılıp
    // yalnız "bir hata var" gibi jenerik bir metin bırakılsaydı bu KIRMIZI
    // düşerdi (yukarıdaki testle AYNI senaryo, mesajın KENDİSİNİ sınar).
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await cocukAdiminiDoldur(user);
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.specialEducation.etiket }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await veliAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    expect(await screen.findByText(OO.gonderimHatasiBaslik)).toBeInTheDocument();
  });

  it("Sahte-yeşil öz-sınaması — üç rıza onayı + kanal seçici GERÇEKTEN VAR ve işaretlenince payload'a YANSIR", async () => {
    // Görev 9'un dersi (Important 2): bir FormField'ın TAMAMEN SİLİNMESİ
    // hiçbir testi kırmızıya düşürmeyebilir eğer o alanın VARLIĞI ayrıca
    // sınanmıyorsa (önceki "payload birebir aynı" testi consentPhoto:false
    // İLE de geçer — checkbox HİÇ render edilmese bile). Bu test o boşluğu
    // KAPATIR: üçünü de İŞARETLER + kanalı DEĞİŞTİRİR, sonucun payload'a
    // GERÇEKTEN yansıdığını sınar (ampirik doğrulandı — consentPhoto
    // FormField'ı TAMAMEN silindiğinde bu test KIRMIZI düşer, "payload
    // birebir aynı" testi İSE YEŞİL KALIR).
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);

    await user.click(screen.getByRole('checkbox', { name: ALANLAR.consentKvkkAydinlatma.etiket }));
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.consentPhoto.etiket }));
    await user.click(screen.getByLabelText(ALANLAR.consentChannel.etiket));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: LOTTERY_METIN.basvurular.form.kanalSecenekleri.paper }));

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          consentKvkkAydinlatma: true,
          consentPhoto: true,
          consentHealthData: false,
          consentChannel: 'paper',
        }),
      ),
    );
  });

  // FINAL bulgu (whole-branch review, Important #3 — ON ÜÇÜNCÜ SAHTE-YEŞİL)
  // — `applyKuraOncelikE1` SAF fonksiyonu ("applyKuraOncelikE1 — host
  // mantığı" describe'u) test ediliyordu, ama host'un
  // `setDeger((onceki) => applyKuraOncelikE1(onceki, values))` KABLOSUNU
  // (basvuru-sihirbazi.tsx) HİÇBİR test doğrudan sınamıyordu — düz
  // `{...onceki, ...values}` yapılınca whole-branch review'da 282/5399
  // test YEŞİL kalmıştı (E3'ün kablosu üç testle korunuyordu, E1 aynı özeni
  // almamıştı). Bu test `specialEducation`'ı adım 1'de HİÇ işaretlemeden
  // (o alan adım 1'in — adım 3'te HİÇ görünmez) yalnız adım 3'te
  // 'dogrudan'+'ozel_egitim' seçerek host'un bunu OTOMATİK true'ya
  // çevirdiğini uçtan uca sınar — kablo kesilirse specialEducation false
  // KALIR, Kural E ("Özel eğitim gerekçesi... gerektirir") gönderimi
  // reddeder ve saveApplication HİÇ çağrılmaz.
  it("E1 host kablosu — adım 3'te 'dogrudan'+'ozel_egitim' seçilince specialEducation host'ta true'ya yazılır ve gönderim payload'ına yansır (FINAL Important 3)", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);
    const KONUM = LOTTERY_METIN.basvurular.form.konumSecenekleri;
    const GEREKCE = LOTTERY_METIN.basvurular.form.gerekceSecenekleri;
    await user.click(screen.getByLabelText(KONUM.dogrudan, { exact: false }));
    await user.click(screen.getByRole('combobox', { name: new RegExp(`^${ALANLAR.positionReasonCode.etiket}`) }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: GEREKCE.ozel_egitim }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    // Kural D/E — specialEducation host'ta TRUE'ya yazıldıysa sağlık rızası
    // ZORUNLU işaretlenir; kablo kesilseydi bu checkbox işaretlense bile
    // Kural E ("Özel eğitim gerekçesi...") gönderimi reddederdi.
    expect(screen.getByText(OO.saglikRizasiZorunlu)).toBeInTheDocument();
    // `required` true olduğundan FormField etikete " (zorunlu)" ekliyor —
    // "Görev 9'un belgelediği senaryo …" ve "PROBE-D (en ağır) …" testlerindeki AYNI `RegExp(^...)` kalıbı bu eki tolere eder
    // (isolated testler `specialEducation` false başladığından bu eki HİÇ
    // görmez).
    await user.click(screen.getByRole('checkbox', { name: new RegExp(`^${ALANLAR.consentHealthData.etiket}`) }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({
          lotteryPosition: 'dogrudan',
          positionReasonCode: 'ozel_egitim',
          specialEducation: true,
        }),
      ),
    );
  });

  it("gönderim TEK saveApplication çağrısı yapar ve payload bugünküyle TAM (nesne EŞİTLİĞİ, objectContaining DEĞİL) aynıdır", async () => {
    // İnceleme düzeltmesi turu 1 (I3, SAHTE-YEŞİL) — `objectContaining`
    // yalnız LİSTELENEN alanları sınar; `note`/`gender`/`guardianEmail`
    // (ÜÇÜ de payload'da GERÇEKTEN VAR) eskiden listede YOKTU — inceleyici
    // `mutate`'i `{ ...sonuc.data, note: undefined, guardianEmail: '',
    // gender: undefined }` yapıp 69/69 YEŞİL kaldığını gösterdi. Artık TAM
    // nesne eşitliği (`toHaveBeenCalledWith` ikinci argümanı `objectContaining`
    // SARMALI OLMADAN) — payload'un TAMAMI (E10) burada TEK yerde sınanır.
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-99');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() => expect(mockedSaveApplication).toHaveBeenCalledTimes(1));
    expect(mockedSaveApplication).toHaveBeenCalledWith('org-1', {
      applicationId: null,
      period: DONEM,
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2026-07-06',
      gender: undefined,
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      guardianEmail: '',
      priorityFlags: {},
      note: '',
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel',
    });
  });

  it("İnceleme düzeltmesi turu 1 (I1/I3 — PROBE-A'nın kalıcı hâli) — düzenleme modunda 'Not' alanı round-trip yapar, payload'a yansır", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1', note: 'eski not' }));
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });

    // TAM eşleşme (exact:false KULLANILMAZ) — "Not" alt-dizesi Toaster'ın
    // "Notifications alt+T" aria-label'ıyla ÇAKIŞIR (`note` FormField'ı
    // `required` TAŞIMADIĞINDAN erişilebilir adı zaten TAM "Not").
    const notAlani = screen.getByLabelText(ALANLAR.note.etiket);
    expect(notAlani).toHaveValue('eski not');
    await user.clear(notAlani);
    await user.type(notAlani, 'yeni not');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    // Künyede salt-okunur GÖRÜNÜR (I1'in ikinci yarısı).
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    expect(screen.getByText('yeni not')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));
    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith('org-1', expect.objectContaining({ note: 'yeni not' })),
    );
  });

  it('İnceleme düzeltmesi turu 1 (I2) — başarılı kayıttan sonra listeye döner (dönemi TAŞIYARAK) ve "kaydedilmemiş değişiklik" uyarısı ÇIKMAZ', async () => {
    // PROBE-E — `onSuccess` öncesi yalnız toast+invalidate+taslakSil
    // yapıyordu; `kirli` kayıttan sonra hâlâ `true` kalıyordu (`deger`
    // `baslangic`tan FARKLI SAYILDIĞI için) — kullanıcı adım 4'te kalır
    // (dialog kapanırdı), listeye dönmek isteyince SAHTE bir onay görürdü.
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-99');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    // İnceleme düzeltmesi turu 1 (Minor 3) — silinen dialog testi
    // "form doldurup Kaydet..." `basariliOlustur` toast'ının TEK bekçisiydi;
    // hiçbir sihirbaz testi bunu doğrulamıyordu (üçlü ters çevrilse/
    // toast.success kaldırılsa süit yeşil kalırdı).
    expect(await screen.findByText(LOTTERY_METIN.basvurular.form.basariliOlustur)).toBeInTheDocument();
    expect(await screen.findByTestId('liste-sayfasi')).toHaveTextContent(`period=${DONEM}`);
    expect(screen.queryByText(SETTINGS_METIN.kaydedilmemis.baslik)).not.toBeInTheDocument();
  });

  it('düzenleme modunda gönderim applicationId TAŞIR (create ile AYNI TEK çağrı yolu)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1' }));
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith('org-1', expect.objectContaining({ applicationId: 'app-1' })),
    );
    // İnceleme düzeltmesi turu 1 (Minor 3) — `basariliGuncelle` toast'ı
    // (silinen dialog testinin doğruladığı, artık bekçisiz kalan davranış)
    // düzenleme modunda `basariliOlustur` DEĞİL, `basariliGuncelle` göstermeli.
    expect(await screen.findByText(LOTTERY_METIN.basvurular.form.basariliGuncelle)).toBeInTheDocument();
  });

  // FINAL bulgu (whole-branch review, Important #1 — TEK GERÇEK HATA,
  // GERİLEME) — kayıt sonrası o tarihte `components/basvuru-sihirbazi.tsx:324` ÖNCEDEN
  // `lotteryKeys.applicationsAll(orgId)` invalidate ediyordu; detay anahtarı
  // `lotteryKeys.application` FARKLI bir önek taşıdığından ('application' ≠
  // 'applications') invalidate HİÇ EŞLEŞMİYORDU. `createQueryClient`
  // staleTime 30 sn olduğundan aynı başvuru 30 sn içinde tekrar açılınca
  // kayıttan ÖNCEKİ veri sessizce gösterilirdi. Bu test aynı `queryClient`'ı
  // İKİ navigasyon boyunca KORUR (gerçek kullanıcı akışı — düzenle → kaydet
  // → listeye dön → aynı id'yi TEKRAR aç) ve `fetchApplication`'ın İKİNCİ
  // kez ÇAĞRILDIĞINI + YENİ değeri GÖSTERDİĞİNİ doğrular.
  it('FINAL Important 1 — kayıt sonrası detay önbelleği geçersizlenir: aynı başvuru TEKRAR açılınca fetchApplication YENİDEN çağrılır ve GÜNCEL veri gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-1');
    mockedFetchApplication
      .mockResolvedValueOnce(applicationRow({ id: 'app-1', guardianPhone: '5551110000' }))
      .mockResolvedValueOnce(applicationRow({ id: 'app-1', guardianPhone: '5559998888' }));
    const queryClient = createQueryClient();
    const user = userEvent.setup();
    const { router } = renderRoute('/lottery/applications/app-1/duzenle', queryClient);

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(mockedFetchApplication).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    expect(screen.getByLabelText(ALANLAR.guardianPhone.etiket, { exact: false })).toHaveValue('5551110000');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    expect(await screen.findByTestId('liste-sayfasi')).toBeInTheDocument();

    await act(async () => {
      await router.navigate('/lottery/applications/app-1/duzenle');
    });

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await waitFor(() => expect(mockedFetchApplication).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    expect(screen.getByLabelText(ALANLAR.guardianPhone.etiket, { exact: false })).toHaveValue('5559998888');
  });

  it('Mutasyon hedefi (E24-1 — başarıda taslakSil) — başarılı kayıttan sonra taslak SİLİNİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedSaveApplication.mockResolvedValue('app-99');
    const anahtar = taslakAnahtari('org-1', 'user-1', null);
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    // Mount ANINDAN SONRA elle bir taslak yaz (bu senaryo mount-check'i
    // TETİKLEMEZ — o efekt yalnız İLK mount'ta bir kez çalışır) — "silindi"
    // iddiasının TEK kaynağının başarı callback'i olduğu KANITLANIR
    // (Vazgeç/Geri-Yükle yollarının İKİSİ de taslağı FARKLI biçimde
    // etkiler, bu test o karışıklığı BİLEREK atlar).
    taslakYaz(anahtar, taslakDegeriUret(tabanDeger()), Date.now());
    expect(taslakOku(anahtar, Date.now())).not.toBeNull();

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));
    await waitFor(() => expect(mockedSaveApplication).toHaveBeenCalledTimes(1));

    expect(taslakOku(anahtar, Date.now())).toBeNull();
  });

  it('taslak 10 sn sonra yazılır (debounce) ve dönüşte geri yükleme sorulur (E24)', async () => {
    // Ruling R4 (kura.test.tsx'teki "Düzeltme turu 1" klavye testi notu) —
    // `screen.findBy*`/`userEvent` sahte zamanlayıcıyla KARIŞTIRILMAZ
    // (@testing-library/dom'un waitFor'u yalnız `jest` globaline bakar, bu
    // projede YOK, SONSUZA dek asılı kalır). Bu yüzden bu test host'u
    // `baslangicDegerleri` (zaten dolu bir `deger`) İLE mount eder — bir tek
    // `fireEvent.change` (native input, DatePicker/Select GEREKMEZ) formu
    // kirletmeye YETER, `vi.useFakeTimers()` bu tek etkileşimden ÖNCE
    // devreye girer (setTimeout'un KENDİSİ sahte saatle KURULSUN diye) ve o
    // andan itibaren yalnız SENKRON `getByRole`/`act` kullanılır.
    const anahtar = taslakAnahtari('org-1', 'user-1', null);
    vi.useFakeTimers();
    const { unmount } = renderHostIzole('/lottery/applications/yeni', createQueryClient(), tabanDeger());

    expect(screen.getByRole('heading', { level: 2, name: ADIM.cocuk })).toBeInTheDocument();
    // "Düzenleme modunda taslak yalnız kullanıcı bir alana dokunduktan
    // SONRA yazılır" kuralı — mount anında (henüz DOKUNULMADI) `kirli`
    // false'tur, hiçbir şey YAZILMAMALI (10 sn ileri alınsa bile).
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(taslakOku(anahtar, Date.now())).toBeNull();

    fireEvent.change(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false }), {
      target: { value: 'Zeynep' },
    });

    act(() => {
      vi.advanceTimersByTime(9_999);
    });
    expect(taslakOku(anahtar, Date.now())).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    // Draft host'un BİRİKMİŞ `deger`ini yazar (E21 — aktif adımın KENDİ
    // canlı RHF alanı DEĞİL, `taslakDegeriUret` zaten baslangicDegerleri'nin
    // TAMAMINI kapsar) — guardianName bu senaryoda hiç DOKUNULMAMIŞ bir
    // alan, taslağın host-seviyesi `deger`i yazdığının KANITI.
    const yazilanTaslak = taslakOku(anahtar, Date.now());
    expect(yazilanTaslak).not.toBeNull();
    expect(yazilanTaslak?.guardianName).toBe('Ayşe Demir');

    unmount();
    vi.useRealTimers();

    // Dönüş — YENİ bir host örneği AYNI taslağı bulur, ConfirmDialog sorar.
    renderHostIzole('/lottery/applications/yeni');
    expect(await screen.findByText(OO.taslak.baslik)).toBeInTheDocument();
    expect(screen.getByText(OO.taslak.aciklama)).toBeInTheDocument();
  });

  it('taslağı geri yükle onaylanınca alan değeri geri gelir; Vazgeç taslağı SİLER', async () => {
    const anahtar = taslakAnahtari('org-1', 'user-1', null);
    taslakYaz(anahtar, taslakDegeriUret(tabanDeger({ childFirstName: 'Zeynep' })), Date.now());
    const user = userEvent.setup();
    renderHostIzole('/lottery/applications/yeni');

    expect(await screen.findByText(OO.taslak.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: OO.taslak.geriYukle }));

    expect(screen.getByLabelText(ALANLAR.childFirstName.etiket, { exact: false })).toHaveValue('Zeynep');
  });

  it('Vazgeç taslağı SİLER (bir daha SORULMAZ)', async () => {
    const anahtar = taslakAnahtari('org-1', 'user-1', null);
    taslakYaz(anahtar, taslakDegeriUret(tabanDeger({ childFirstName: 'Zeynep' })), Date.now());
    const user = userEvent.setup();
    renderHostIzole('/lottery/applications/yeni');

    const dialogBaslik = await screen.findByText(OO.taslak.baslik);
    // ConfirmDialog'un KENDİ sabit "Vazgeç" düğmesi (components/ui/confirm-dialog.tsx).
    await user.click(screen.getByRole('button', { name: 'Vazgeç' }));

    await waitFor(() => expect(screen.queryByText(OO.taslak.baslik)).not.toBeInTheDocument());
    expect(dialogBaslik).not.toBeInTheDocument();
    expect(taslakOku(anahtar, Date.now())).toBeNull();
  });

  // İnceleme düzeltmesi (Important 1, b) — K-G45-17'nin KVKK gerekçesi (paylaşılan
  // okul bilgisayarında A'nın taslağı B'ye teklif edilmemeli) DAVRANIŞ düzeyinde
  // BEKÇİSİZDİ: yukarıdaki testlerin hepsi TEK kullanıcıyla (varsayılan user-1)
  // çalışıyordu. Anahtar GERÇEK `taslakAnahtari` üreticisiyle kuruluyor (elle
  // literal YAZILMIYOR) — aksi hâlde uid'in anahtardan düşürülmesi mutasyonunu
  // YAKALAMAZDI (mutasyon kanıtı: rapora bkz.).
  it('İnceleme düzeltmesi (Important 1, b) — user-2nin taslağı user-1e teklif EDİLMEZ', async () => {
    const anahtarKullaniciB = taslakAnahtari('org-1', 'user-2', null);
    taslakYaz(anahtarKullaniciB, taslakDegeriUret(tabanDeger({ childFirstName: 'Zeynep' })), Date.now());
    // Varsayılan oturum (global beforeEach) zaten user-1 — burada AÇIKÇA da belirtilir.
    mockedUseSession.mockReturnValue(authenticated('user-1'));

    renderHostIzole('/lottery/applications/yeni');

    expect(screen.getByRole('heading', { level: 2, name: ADIM.cocuk })).toBeInTheDocument();
    expect(screen.queryByText(OO.taslak.baslik)).not.toBeInTheDocument();
  });

  // İnceleme düzeltmesi (Important 1, c) — negatif kapı testi. Gerçek rotada
  // `RequireAuth` (guards.tsx) bunu engeller (mount'ta session KESİN çözülmüş
  // olur) ama host'un KENDİ savunma kapısı (`if (!userId) return`) davranış
  // düzeyinde hiç sınanmamıştı. `renderHostIzole` rotayı (ve dolayısıyla
  // RequireAuth'u) ATLAYIP host'u DOĞRUDAN monte ettiğinden bu kuramsal durumu
  // taklit etmeye izin verir.
  it('İnceleme düzeltmesi (Important 1, c) — oturum yükleniyorken taslak OKUNMAZ/YAZILMAZ', async () => {
    mockedUseSession.mockReturnValue({ status: 'loading', session: null });
    // userId yoksa host 'anonim' uid'iyle anahtar kurar (yukarıdaki hook yorumu) —
    // o anahtarda ÖNCEDEN bir taslak VARSA bile kapı onu okumamalı.
    const anahtarAnonim = taslakAnahtari('org-1', 'anonim', null);
    taslakYaz(anahtarAnonim, taslakDegeriUret(tabanDeger({ childFirstName: 'Zeynep' })), Date.now());
    const oncekiIcerik = window.localStorage.getItem(anahtarAnonim);

    renderHostIzole('/lottery/applications/yeni');

    expect(screen.getByRole('heading', { level: 2, name: ADIM.cocuk })).toBeInTheDocument();
    expect(screen.queryByText(OO.taslak.baslik)).not.toBeInTheDocument();
    // Mount'ta `kirli` zaten false olduğundan debounce yazımı zaten tetiklenmez —
    // asıl kanıt anahtarın İÇERİĞİNİN dokunulmadan kalmasıdır (ne silinmiş ne
    // üzerine yazılmış).
    expect(window.localStorage.getItem(anahtarAnonim)).toBe(oncekiIcerik);
  });

  it("İnceleme düzeltmesi turu 1 (M1) — gönderim hatası banner'ı adım DEĞİŞİNCE temizlenir", async () => {
    // Banner önceden yalnız BAŞARILI safeParse'ta siliniyordu; kullanıcı
    // "Düzenle" ile başka bir adıma gidip GERİ dönünce (sorunu çözsün ya
    // da çözmesin) bayat kırmızı banner GEREKSİZ yere ekranda kalıyordu.
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await cocukAdiminiDoldur(user);
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.specialEducation.etiket }));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await veliAdiminiDoldur(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    // consentHealthData işaretlenmeden Kaydet — Kural D düşer, banner çıkar.
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));
    expect(await screen.findByText(OO.gonderimHatasiBaslik)).toBeInTheDocument();

    const cocukBaslik = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    await user.click(
      within(cocukBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
    expect(screen.queryByText(OO.gonderimHatasiBaslik)).not.toBeInTheDocument();
  });

  it("İnceleme düzeltmesi turu 1 (I4, SAHTE-YEŞİL) — adım 4'te bir rıza kutusu işaretlenip İleri'ye BASILMADAN gezinilirse KaydedilmemisUyari devreye girer", async () => {
    // Görev 8 incelemesinin Bulgu 1'iyle AYNI açık, adım 4 için: inceleyici
    // `OnaylarOzetAdimi`nin `onKirliDegisti` efektini KALDIRDI, 69/69 YEŞİL
    // kaldı. Düzenleme modunda hiçbir alana dokunmadan (deger===baslangic)
    // adım 4'e ulaşılır — TEK sinyal `adimKirli` (bu efekt).
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1' }));
    const user = userEvent.setup();
    const { router } = renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    await user.click(screen.getByRole('checkbox', { name: ALANLAR.consentPhoto.etiket }));

    await act(async () => {
      await router.navigate('/children');
    });

    expect(await screen.findByText(SETTINGS_METIN.kaydedilmemis.baslik)).toBeInTheDocument();
    expect(screen.queryByTestId('cocuklar-sayfasi')).not.toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// İnceleme düzeltmesi turu 1 — C1 (Critical): adım 4'ün rıza değerleri
// (ve adım 1-3'ün "Geri" ile taşınan CANLI değerleri) host'a ARTIK
// yazılır. PROBE-B/PROBE-D inceleyicinin AMPİRİK sondalarıdır (BİREBİR).
// ════════════════════════════════════════════════════════════════════
describe('İnceleme düzeltmesi turu 1 — C1 (rıza/değer taşıyan Düzenle+Geri)', () => {
  it('PROBE-B — adım 4\'te işaretlenen rıza kutuları "Düzenle" ile adım 1\'e gidip İleri×3 dönünce KORUNUR (unchecked KALMAZ)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.consentKvkkAydinlatma.etiket }));
    await user.click(screen.getByRole('checkbox', { name: ALANLAR.consentPhoto.etiket }));

    const cocukBaslik = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    await user.click(
      within(cocukBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    expect(screen.getByRole('checkbox', { name: ALANLAR.consentKvkkAydinlatma.etiket })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: ALANLAR.consentPhoto.etiket })).toBeChecked();
  });

  it('PROBE-D (en ağır) — sağlık rızası geri çekilip "Düzenle" turu yapılınca GERİ İŞARETLENMEZ, payload consentHealthData=false/specialEducation=false kalır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(
      applicationRow({
        id: 'app-1',
        consentHealthData: true,
        specialEducation: true,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'ozel_egitim',
        ageGroupKeyOverride: 'bes_yas',
      }),
    );
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    const saglikKutu = screen.getByRole('checkbox', { name: new RegExp(`^${ALANLAR.consentHealthData.etiket}`) });
    expect(saglikKutu).toBeChecked();
    await user.click(saglikKutu); // GERİ ÇEK — E3 tetiklenir (host deger.specialEducation=false olur).
    expect(saglikKutu).not.toBeChecked();

    const cocukBaslik = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    await user.click(
      within(cocukBaslik.closest('div') as HTMLElement).getByRole('button', { name: LOTTERY_METIN.basvurular.duzenle }),
    );
    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });

    // KALICI BEKÇİ — kullanıcının AÇIKÇA geri çektiği rıza SESSİZCE geri İŞARETLENMEZ.
    expect(screen.getByRole('checkbox', { name: ALANLAR.consentHealthData.etiket })).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));
    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ consentHealthData: false, specialEducation: false }),
      ),
    );
  });

  it("Geri'ye basmadan İLERİ'ye BASILMAMIŞ değişiklikler kaybolmaz (adım 3'ün 'Geri'si de değer taşır)", async () => {
    // Reviewer notu — "aynı desen adım 1-3'ün onBack'inde de var": bir
    // adımı doldurup İleri'ye basmadan Geri'ye basmak o adımın girdisini
    // siliyordu. Adım 3'ün priorityFlags checkbox'ı BİLEREK seçildi —
    // İleri'ye HİÇ basılmadan "Geri" (adım 2'ye) tetiklenir, sonra "İleri"
    // (adım 2 DEĞİŞMEDİ, geçerli) ile adım 3'e DÖNÜLÜR.
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimUcegeGit(user);
    const { oncelikBayraklari } = LOTTERY_METIN.basvurular;
    await user.click(screen.getByLabelText(oncelikBayraklari.sibling));
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.geri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));

    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    expect(screen.getByLabelText(oncelikBayraklari.sibling)).toBeChecked();
  });
});

// ════════════════════════════════════════════════════════════════════
// G114 Koşu D (C15 / KK17) — birden çok AKTİF kampüslü okulda "Onaylar ve Özet" adımı kampüs alanını
// çizer (dönem satırının altında, ilk künye bloğunun üstünde) ve gönderimde doldurulmasını ister;
// kampüs `ApplicationV2Input`a GİRMEZ, host ayrı durumda tutar ve `saveApplication`a `locationId`
// olarak yollar. Tek aktif kampüste alan çizilmez ve payload'a locationId anahtarı eklenmez.
// ════════════════════════════════════════════════════════════════════
describe('BasvuruSihirbaziPage — kampüs alanı (G114 Koşu D)', () => {
  const KAMPUS_ALANI = new RegExp(`^${ALANLAR.locationId.etiket}`);

  async function kampusSec(user: ReturnType<typeof userEvent.setup>, ad: string) {
    await user.click(screen.getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ad }));
  }

  // Düzenleme rotasında adım 1-3'ü değiştirmeden geçip adım 4'e ulaşır.
  async function duzenlemedeAdimDordeGit(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.veli });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.kuraOncelik });
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.sihirbaz.ileri }));
    await screen.findByRole('heading', { level: 2, name: ADIM.onaylarOzet });
  }

  it('iki aktif kampüste adım 4\'te kampüs alanı görünür: dönem satırının altında, ilk künye bloğunun üstünde', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);

    const alan = screen.getByRole('combobox', { name: KAMPUS_ALANI });
    const donemDegeri = screen.getByText(DONEM);
    const ilkKunyeBasligi = screen.getByRole('heading', { level: 3, name: ADIM.cocuk });
    expect(donemDegeri.compareDocumentPosition(alan) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alan.compareDocumentPosition(ilkKunyeBasligi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('iki aktif kampüste alan YALNIZ adım 4\'te çizilir (adım 1\'de yok)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    renderRoute('/lottery/applications/yeni');

    await screen.findByRole('heading', { level: 2, name: ADIM.cocuk });
    expect(screen.queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('tek aktif kampüste adım 4\'te kampüs alanı YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);

    expect(screen.queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('seçenekler yalnız AKTİF kampüsleri sıralar (pasif kampüs sunulmaz)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      ikiKampusDegeri({
        locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2'), kampusSatiri('loc-3', 'Eski Bina', false)],
      }),
    );
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('combobox', { name: KAMPUS_ALANI }));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Merkez', 'Kampüs 2']);
  });

  it('kampüs seçmeden Kaydet role="alert" gerekli metnini gösterir; saveApplication ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    const hata = await screen.findByText(ALANLAR.locationId.gerekli);
    expect(hata).toHaveAttribute('role', 'alert');
    expect(mockedSaveApplication).not.toHaveBeenCalled();
  });

  it('kampüs seçilince gerekli hatası kalkar ve Kaydet saveApplication\'ı locationId ile çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    mockedSaveApplication.mockResolvedValue('app-99');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));
    await screen.findByText(ALANLAR.locationId.gerekli);

    await kampusSec(user, 'Kampüs 2');
    expect(screen.queryByText(ALANLAR.locationId.gerekli)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ applicationId: null, period: DONEM, locationId: 'loc-2' }),
      ),
    );
    expect(mockedSaveApplication).toHaveBeenCalledTimes(1);
  });

  it('seçili kampüs (activeLocationId) alanı ön-doldurur: seçime dokunmadan Kaydet o kampüsü yollar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-2' }));
    mockedSaveApplication.mockResolvedValue('app-99');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/yeni');

    await adimDordeGit(user);
    expect(screen.getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent('Kampüs 2');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith('org-1', expect.objectContaining({ locationId: 'loc-2' })),
    );
  });

  it('düzenleme rotasında başvurunun kampüsü alanı ön-doldurur (aktif kampüsten ÖNCE gelir) ve Kaydet onu yollar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-1' }));
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1', locationId: 'loc-2' }));
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await duzenlemedeAdimDordeGit(user);
    expect(screen.getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent('Kampüs 2');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveApplication).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ applicationId: 'app-1', locationId: 'loc-2' }),
      ),
    );
  });

  it('tek aktif kampüslü okulda düzenleme: başvuru kampüs taşısa bile payload\'a locationId EKLENMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchApplication.mockResolvedValue(applicationRow({ id: 'app-1', locationId: 'loc-1' }));
    mockedSaveApplication.mockResolvedValue('app-1');
    const user = userEvent.setup();
    renderRoute('/lottery/applications/app-1/duzenle');

    await duzenlemedeAdimDordeGit(user);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.basvurular.form.kaydet }));

    await waitFor(() => expect(mockedSaveApplication).toHaveBeenCalledTimes(1));
    const [, girdi] = mockedSaveApplication.mock.calls[0];
    expect(girdi).not.toHaveProperty('locationId');
  });
});
