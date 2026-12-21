// apps/web/tests/routes/transport.test.tsx
// /transport (Aşama 16 Dalga 4 operasyon Görev 7) — ServiceSection klonu: üç
// durum (§10.3) + Güzergah Ekle kartı ve toggle/sil/ata/çıkar aksiyonları +
// şoför seçiminde
// telefon otomatiği (yalnız aktif 'servis' rolü listelenir) + kapasite-dolu
// amber banner (engel DEĞİL, yalnız bilgi notu) + min-2-karakter öğrenci
// arama + atama/çıkarma çağrıları + gecersiz_durum onError invalidate
// (D3 final-fix kalıbı — attendance-mazeret.test.tsx/leave.test.tsx'teki
// pozitif/negatif çift assert AYNEN).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ServiceRouteRow, TransportChildRow } from '../../src/features/transport/api';
import type { DriverRow } from '../../src/features/drivers/api';

// leave.test.tsx/staff.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom
// Radix Select'in pointer-capture/scrollIntoView'ını sağlamıyor (şoför Select'i).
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
vi.mock('../../src/features/staff-members/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/staff-members/api')>();
  return { ...actual, fetchStaffMembers: vi.fn() };
});
vi.mock('../../src/features/transport/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/transport/api')>();
  return {
    ...actual,
    fetchServiceRoutes: vi.fn(),
    fetchTransportChildren: vi.fn(),
    fetchRouteChildCounts: vi.fn(),
    saveServiceRoute: vi.fn(),
    deleteServiceRoute: vi.fn(),
    assignChildRoute: vi.fn(),
  };
});
// G21 Faz 5-B düzeltme turu (Opus KARAR 1) — Güzergah Ekle formunun şoför
// Select kaynağı fetchStaffMembers'tan fetchDrivers'a taşındığı için (bkz.
// "yalnız status='active' şoförler..." testi) bu mock GEREKLİ; yalnız
// fetchDrivers mock'lanır, dosyanın geri kalanı (diğer testler) bu mock'un
// varsayılan (vi.resetAllMocks sonrası boş) davranışından ETKİLENMEZ.
vi.mock('../../src/features/drivers/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/drivers/api')>();
  return { ...actual, fetchDrivers: vi.fn() };
});
// G109 T11 — "Dışa aktar" menüsünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme
// ve window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchStaffMembers } from '../../src/features/staff-members/api';
import {
  fetchServiceRoutes,
  fetchTransportChildren,
  fetchRouteChildCounts,
  saveServiceRoute,
  deleteServiceRoute,
  assignChildRoute,
  transportKeys,
} from '../../src/features/transport/api';
import { fetchDrivers } from '../../src/features/drivers/api';
import { DRIVERS_METIN } from '../../src/features/drivers/messages';
import { TRANSPORT_METIN } from '../../src/features/transport/messages';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import TransportPage from '../../src/routes/transport';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchStaffMembers = vi.mocked(fetchStaffMembers);
const mockedFetchServiceRoutes = vi.mocked(fetchServiceRoutes);
const mockedFetchTransportChildren = vi.mocked(fetchTransportChildren);
const mockedFetchRouteChildCounts = vi.mocked(fetchRouteChildCounts);
const mockedSaveServiceRoute = vi.mocked(saveServiceRoute);
const mockedDeleteServiceRoute = vi.mocked(deleteServiceRoute);
const mockedAssignChildRoute = vi.mocked(assignChildRoute);
const mockedFetchDrivers = vi.mocked(fetchDrivers);

const DRIVER_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const ROUTE_ID_1 = 'bbbbbbbb-0000-4000-8000-000000000001';
const CHILD_ID_1 = 'cccccccc-0000-4000-8000-000000000001';
const CHILD_ID_2 = 'cccccccc-0000-4000-8000-000000000002';
const CHILD_ID_3 = 'cccccccc-0000-4000-8000-000000000003';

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


function routeRow(overrides: Partial<ServiceRouteRow> = {}): ServiceRouteRow {
  return {
    id: ROUTE_ID_1,
    name: 'Sabah Servisi',
    plate: '34 ABC 123',
    driverId: DRIVER_ID,
    driverName: 'Hasan Koç',
    phone: '5551112233',
    capacity: 2,
    active: true,
    ...overrides,
  };
}

function childRow(overrides: Partial<TransportChildRow> = {}): TransportChildRow {
  return {
    id: CHILD_ID_1,
    firstName: 'Elif',
    lastName: 'Yıldız',
    status: 'active',
    routeId: null,
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/transport', element: <TransportPage /> }], {
    initialEntries: ['/transport'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G93-F/B1 — form artık liste-önce sayfada bir `Sheet`'te: önce PageHeader'ın
// primary tetiğine tıklanır (sekmeden bağımsız görünür), sonra `guzergah-formu-karti` testid'i Sheet
// içinde erişilebilir olur.
async function guzergahEkleTetiginiTikla(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: TRANSPORT_METIN.ekle.baslik }));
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
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchStaffMembers.mockResolvedValue([]);
  mockedFetchServiceRoutes.mockResolvedValue([]);
  mockedFetchTransportChildren.mockResolvedValue([]);
  mockedFetchRouteChildCounts.mockResolvedValue(new Map());
});

describe('TransportPage — üç durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchServiceRoutes.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchServiceRoutes.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: TRANSPORT_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchServiceRoutes.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(TRANSPORT_METIN.liste.bos.baslik)).toBeInTheDocument();
  });
});

describe('TransportPage — eylemler', () => {
  it('owner: Güzergah Ekle kartı + toggle/sil aksiyonları GÖRÜNÜR', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    const user = userEvent.setup();
    renderPage();

    // G93-F/B1 — liste ÖNCE kontrol edilir: Radix Dialog açıkken sayfanın
    // geri kalanı `aria-hidden` alır (getByRole bunları GÖRMEZ), bu yüzden
    // Sheet açıkken liste sorgulanmaz.
    const liste = await screen.findByTestId('guzergah-listesi-karti');
    expect(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.deaktifEt })).toBeInTheDocument();
    expect(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.sil })).toBeInTheDocument();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('guzergah-formu-karti')).toBeInTheDocument();
  });
});

describe('TransportPage — form doğrulama', () => {
  it('ad girilmeden gönderilince saveServiceRoute ÇAĞRILMAZ, zod hatası gösterilir', async () => {
    const user = userEvent.setup();
    renderPage();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    expect(await within(form).findByText('Güzergah adı gerekli')).toBeInTheDocument();
    expect(mockedSaveServiceRoute).not.toHaveBeenCalled();
  });

  // G21 Faz 5-B düzeltme turu (Opus KARAR 1) — Güzergah Ekle formunun şoför
  // Select'inin kaynağı BU FAZDA değişti: ESKİ kaynak (fetchStaffMembers +
  // role==='servis') KASITLI olarak SÖKÜLDÜ, YENİ kaynak `drivers` tablosudur
  // (fetchDrivers, routes/transport/index.tsx'in status==='active' süzgeciyle
  // GuzergahFormu'na taşıdığı liste). Bu test o eski davranışın YERİNE geçer —
  // silinmedi, YENİ kaynağa göre YENİDEN YAZILDI.
  it("yalnız status='active' şoförler Select'te listelenir (kaynak: drivers, staff_members DEĞİL)", async () => {
    function driver(overrides: Partial<DriverRow> & Pick<DriverRow, 'id' | 'name' | 'status'>): DriverRow {
      return {
        locationId: 'aaaaaaaa-0000-4000-8000-0000000000f1',
        staffId: null,
        nationalIdMasked: null,
        birthDate: null,
        phone: null,
        address: null,
        photoPath: null,
        licenseClass: null,
        licenseNo: null,
        licenseExpiresAt: null,
        srcNo: null,
        srcExpiresAt: null,
        psychoExpiresAt: null,
        healthReportDate: null,
        criminalRecordDate: null,
        company: null,
        contractStart: null,
        contractEnd: null,
        notes: null,
        routeNames: [],
        submittedDocTypes: [],
        ...overrides,
      };
    }
    mockedFetchDrivers.mockResolvedValue([
      driver({ id: DRIVER_ID, name: 'Hasan Koç', status: 'active', phone: '5551112233' }),
      driver({ id: 'aaaaaaaa-0000-4000-8000-000000000002', name: 'Pasif Şoför', status: 'inactive' }),
      driver({ id: 'aaaaaaaa-0000-4000-8000-000000000003', name: 'İzinli Şoför', status: 'on_leave' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    await user.click(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.driver.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Hasan Koç' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'Pasif Şoför' })).not.toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: 'İzinli Şoför' })).not.toBeInTheDocument();

    await user.click(within(listbox).getByRole('option', { name: 'Hasan Koç' }));

    const phoneInput = within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.phone.etiket, { exact: false });
    expect(phoneInput).toHaveValue('5551112233');
  });

  it('name/plate/phone/capacity doğru payload ile saveServiceRoute\'a gönderilir, active HER ZAMAN true; başarı sonrası liste tazelenir', async () => {
    mockedSaveServiceRoute.mockResolvedValue('route-new');
    const user = userEvent.setup();
    renderPage();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    await user.type(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.name.etiket, { exact: false }), 'Öğle Servisi');
    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveServiceRoute).toHaveBeenCalledWith(
        'org-1',
        null,
        // G21 Devir kapanışı B ADIM 1 — varsayılan fixture TEK kampüslü
        // (locationValue() → yalnız 'loc-1'), kampüs Select hiç render
        // edilmez, RHF'nin YEREL '' varsayılanı payload'a AYNEN gider.
        expect.objectContaining({ name: 'Öğle Servisi', active: true, locationId: '' }),
      ),
    );
    expect(await screen.findByText(TRANSPORT_METIN.ekle.basarili)).toBeInTheDocument();
    // G93-F/B1 — kayıt başarılı olunca Sheet kapanır (`onBasari`).
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(mockedFetchServiceRoutes).toHaveBeenCalledTimes(2));
  });

  // Fix turu 1 (incelemeci Important) — CAPACITY LANDMINE'ın FORM katmanı
  // yarısı: kullanıcı kapasiteye yazıp SONRA temizlerse RHF alanı `''`e değil
  // `undefined`'a düşmeli (class-form-dialog.tsx "form tuzağı a" kalıbı) —
  // aksi halde ham '' trSayi(z.number(…)) ön-işleminde undefined'a çevrilip
  // pipe içindeki z.number()'a düşer ve kayıt TAM_SAYI_HATA ile engellenirdi
  // (eski düz Number(metin) okumasında risk sahte bir `capacity:0` idi,
  // saveServiceRoute'a o giderdi). API katmanının KENDİ
  // regresyon kilidi (undefined→omit) `tests/features/transport-api.test.ts`
  // içinde AYRICA doğrulanıyor — burada yalnız FORM'un ürettiği DEĞER test edilir.
  it('kapasiteye yazıp SONRA temizleyince saveServiceRoute\'a capacity:undefined gider (0\'a coerce olmaz)', async () => {
    mockedSaveServiceRoute.mockResolvedValue('route-new');
    const user = userEvent.setup();
    renderPage();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    await user.type(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.name.etiket, { exact: false }), 'Öğle Servisi');
    const capacityInput = within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.capacity.etiket, { exact: false });
    await user.type(capacityInput, '10');
    await user.clear(capacityInput);
    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveServiceRoute).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ name: 'Öğle Servisi', capacity: undefined, locationId: '' }),
      ),
    );
  });
});

// G21 Devir kapanışı B ADIM 1 — çok kampüslü okulda GuzergahFormu'nun kampüs
// Select'i: yalnız `locations.length > 1` iken render edilir (5-A MİNÖR-1
// dersi — sentinel/"Otomatik" seçeneği YOK, seçenekler yalnız gerçek
// kampüsler), seçim submit payload'ında doğru uuid olarak taşınır.
describe('TransportPage — Güzergah Ekle kampüs Select\'i (G21 Devir kapanışı B)', () => {
  it('tek kampüslü okulda kampüs Select\'i HİÇ render edilmez', async () => {
    const user = userEvent.setup();
    renderPage();
    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    expect(
      within(form).queryByLabelText(DRIVERS_METIN.form.alanlar.locationId.etiket, { exact: false }),
    ).not.toBeInTheDocument();
  });

  it('çok kampüslü okulda kampüs Select\'i render edilir; seçilen kampüs saveServiceRoute payload\'ına doğru uuid ile gider', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
        // @shared/uuid:UUID_BICIM_REGEX 8-4-4-4-12 hex biçimini ZORUNLU kılıyor
        // (drivers-form/classes-detail testlerindeki AYNI fixture kalıbı) —
        // 'loc-1'/'loc-2' gibi kısa id'ler guzergahSchema'nın YENİ locationId
        // regex'ine takılıp formu SESSİZCE (toast'sız, zod hatasıyla) bloklardı.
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
          {
            id: '22222222-2222-4222-8222-222222222222',
            organizationId: 'org-1',
            name: 'Şube',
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
      }),
    );
    mockedSaveServiceRoute.mockResolvedValue('route-new');
    const user = userEvent.setup();
    renderPage();

    await guzergahEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('guzergah-formu-karti');
    const kampusSelect = await within(form).findByLabelText(DRIVERS_METIN.form.alanlar.locationId.etiket, {
      exact: false,
    });
    await user.type(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.name.etiket, { exact: false }), 'Şube Servisi');
    await user.click(kampusSelect);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Şube' }));
    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveServiceRoute).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ name: 'Şube Servisi', locationId: '22222222-2222-4222-8222-222222222222' }),
      ),
    );
  });
});

describe('TransportPage — kapasite-dolu amber banner (engel DEĞİL)', () => {
  it('atanmış öğrenci sayısı kapasiteye eşit/aşkınsa banner gösterir', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow({ capacity: 2 })]);
    mockedFetchTransportChildren.mockResolvedValue([
      childRow({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Yıldız', routeId: ROUTE_ID_1 }),
      childRow({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Demir', routeId: ROUTE_ID_1 }),
    ]);
    // v1.1 Görev 1 — banner artık counts RPC'sinden beslenir (isim listesi
    // DEĞİL); burada isim listesiyle AYNI sayı (2) verilerek eski davranış
    // korunur.
    mockedFetchRouteChildCounts.mockResolvedValue(new Map([[ROUTE_ID_1, 2]]));
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));

    expect(await within(liste).findByTestId('guzergah-kapasite-uyarisi')).toHaveTextContent('2/2');
  });

  it('atanmış öğrenci sayısı kapasitenin altındaysa banner GÖRÜNMEZ', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow({ capacity: 2 })]);
    mockedFetchTransportChildren.mockResolvedValue([
      childRow({ id: CHILD_ID_1, firstName: 'Elif', lastName: 'Yıldız', routeId: ROUTE_ID_1 }),
    ]);
    mockedFetchRouteChildCounts.mockResolvedValue(new Map([[ROUTE_ID_1, 1]]));
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));
    await within(liste).findByText('Elif Yıldız');

    expect(within(liste).queryByTestId('guzergah-kapasite-uyarisi')).not.toBeInTheDocument();
  });
});

describe('TransportPage — öğrenci atama/çıkarma', () => {
  it('min-2-karakter arama sonrası "Ata" tıklanınca assignChildRoute(routeId) çağrılır + çocuk sorgusu tazelenir', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow({ capacity: null })]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ id: CHILD_ID_3, firstName: 'Zeynep', lastName: 'Ak', routeId: null })]);
    mockedAssignChildRoute.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));

    const arama = within(liste).getByPlaceholderText(TRANSPORT_METIN.liste.atama.aramaYerTutucu);
    await user.type(arama, 'Ze');

    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.atama.ataAria('Zeynep Ak') }));

    await waitFor(() => expect(mockedAssignChildRoute).toHaveBeenCalledWith('org-1', CHILD_ID_3, ROUTE_ID_1));
    expect(await screen.findByText(TRANSPORT_METIN.liste.atama.ataBasarili)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchTransportChildren).toHaveBeenCalledTimes(2));
  });

  it('tek karakterle arama sonuç GÖSTERMEZ (min-2-karakter kuralı)', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow({ capacity: null })]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ id: CHILD_ID_3, firstName: 'Zeynep', lastName: 'Ak', routeId: null })]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));

    const arama = within(liste).getByPlaceholderText(TRANSPORT_METIN.liste.atama.aramaYerTutucu);
    await user.type(arama, 'Z');

    expect(within(liste).queryByRole('button', { name: TRANSPORT_METIN.liste.atama.ataAria('Zeynep Ak') })).not.toBeInTheDocument();
  });

  it('"Çıkar" tıklanınca assignChildRoute(null) çağrılır', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Demir', routeId: ROUTE_ID_1 })]);
    mockedAssignChildRoute.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.atama.cikarAria('Can Demir') }));

    await waitFor(() => expect(mockedAssignChildRoute).toHaveBeenCalledWith('org-1', CHILD_ID_2, null));
    expect(await screen.findByText(TRANSPORT_METIN.liste.atama.cikarBasarili)).toBeInTheDocument();
  });
});

describe('TransportPage — assignChildRoute hata kodları (D3 final-fix kalıbı)', () => {
  it('yetkisiz hatası verirse dürüst mesaj gösterir; sorgular invalidate EDİLMEZ (yalnız gecersiz_durum\'a özgü)', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Demir', routeId: ROUTE_ID_1 })]);
    mockedAssignChildRoute.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.atama.cikarAria('Can Demir') }));

    await screen.findByText(TRANSPORT_METIN.hatalar.yetkisiz);
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: transportKeys.children('org-1') });
  });

  // D3 final-fix kalıbı AYNEN: gecersiz_durum = rota başka bir pencerede
  // zaten pasifleştirilmiş (yarış, assign_child_route'un PASİF rota guard'ı)
  // — metin "liste güncellendi" DİYORSA rota VE çocuk sorguları GERÇEKTEN
  // invalidate edilmeli (pozitif/negatif test çifti).
  it('gecersiz_durum hatası verirse dürüst mesaj gösterir VE rota+çocuk sorguları invalidate edilir', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ id: CHILD_ID_2, firstName: 'Can', lastName: 'Demir', routeId: ROUTE_ID_1 })]);
    mockedAssignChildRoute.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderPage(queryClient);

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.genisletAc('Sabah Servisi') }));
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.atama.cikarAria('Can Demir') }));

    await screen.findByText(TRANSPORT_METIN.hatalar.gecersiz_durum);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: transportKeys.list('org-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: transportKeys.children('org-1') });
  });
});

describe('TransportPage — güzergah sil', () => {
  it('Sil → onay dialogu → deleteServiceRoute çağrılır + başarı toast + liste ve çocuk sorguları tazelenir', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedDeleteServiceRoute.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: TRANSPORT_METIN.liste.sil }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: TRANSPORT_METIN.liste.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteServiceRoute).toHaveBeenCalledWith('org-1', ROUTE_ID_1));
    expect(await screen.findByText(TRANSPORT_METIN.liste.silOnay.basarili)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchServiceRoutes).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedFetchTransportChildren).toHaveBeenCalledTimes(2));
  });
});

// v1.1 sertleştirme paketi Görev 1 — D4-G7 asimetri kapanışı: rota-başına
// SAYI artık org-tüm get_org_route_child_counts RPC'sinden (fetchRouteChildCounts
// → Map) gelir; atanmış-öğrenci İSİM listesi children havuzundan
// (rotayaAtanmisCocuklar). Gerçek tüketici bu
// dosyanın render ettiği TransportPage → GuzergahListesi zinciridir (brief
// "gerçek tüketici dosyasını görevde doğrula" notu — grep ile teyit edildi).
describe('TransportPage — rota-başına sayım (v1.1 Görev 1, D4-G7 asimetri kapanışı)', () => {
  it('rota RPC sonuç kümesinde YOKSA (Map.get() undefined) sayı 0\'a düşer (fallback kilidi)', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow({ capacity: null })]);
    mockedFetchTransportChildren.mockResolvedValue([]);
    // Map BİLEREK ROUTE_ID_1 anahtarını İÇERMİYOR (ör. o rotaya HİÇ öğrenci
    // atanmamış — RPC'nin group by'ı böyle bir satır ÜRETMEZ).
    mockedFetchRouteChildCounts.mockResolvedValue(new Map());
    renderPage();

    const liste = await screen.findByTestId('guzergah-listesi-karti');
    expect(await within(liste).findByText('0 öğrenci')).toBeInTheDocument();
  });
});

describe('transportKeys', () => {
  it('org bazlı liste/çocuk/sayım anahtarları üretir', () => {
    expect(transportKeys.list('org-1')).toEqual(['org', 'org-1', 'transport', 'list']);
    expect(transportKeys.children('org-1')).toEqual(['org', 'org-1', 'transport', 'children']);
    expect(transportKeys.counts('org-1')).toEqual(['org', 'org-1', 'transport', 'counts']);
  });
});

// G109 T11 — rota "Dışa aktar" menüsünü doğru tanım ve yerleşimle bağlar. Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te ölçülür; burada tetiğin yeri (yalnız Güzergâhlar sekmesinde,
// primary eylemin hemen solunda), rolden bağımsız görünmesi ve Excel öğesinin servis tanımıyla
// çağrılması sınanır. Excel ucu (xlsxIndir) taklit edilir.
describe('TransportPage — Dışa aktar menüsü (G109)', () => {
  it('owner: Güzergâhlar sekmesinde sıra Dışa aktar · Güzergah Ekle; Excel öğesi xlsxIndir\'i "servis-listesi" dosya adı gövdesi ve düzleşmiş güzergâh × öğrenci satırlarıyla çağırır', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedFetchTransportChildren.mockResolvedValue([childRow({ routeId: ROUTE_ID_1 })]);
    mockedFetchRouteChildCounts.mockResolvedValue(new Map([[ROUTE_ID_1, 1]]));
    mockedFetchDrivers.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('guzergah-listesi-karti');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    const [ekle] = screen.getAllByRole('button', { name: TRANSPORT_METIN.ekle.baslik });
    expect(tetik.compareDocumentPosition(ekle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'servis-listesi' }));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual(Object.values(TRANSPORT_METIN.disaAktar.kolonlar));
    expect(arg.satirlar).toEqual([{ route: routeRow(), child: childRow({ routeId: ROUTE_ID_1 }) }]);
  });

  it('Şoförler sekmesinde tetik görünmez (menü yalnız Güzergâhlar sekmesine bağlıdır)', async () => {
    mockedFetchServiceRoutes.mockResolvedValue([routeRow()]);
    mockedFetchDrivers.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('guzergah-listesi-karti');
    expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: DRIVERS_METIN.sekmeler.soforler }));
    await screen.findByText(DRIVERS_METIN.bos.baslik);

    expect(screen.queryByRole('button', { name: UI_METIN.disaAktar.tetik })).not.toBeInTheDocument();
  });

  // Güzergâh sorgusu hata verince başlık görünür kalır; kapalı tetiğin ipucu "kayıt yok" değil
  // "yüklenemedi" olmalı (kayıt var olabilir, okunamadı). Sorgu istemcisi bir kez yeniden dener
  // (yaklaşık bir saniye), bu yüzden hata kartı üç saniyeye kadar beklenir.
  it('güzergâh sorgusu hata verince tetik kapalıdır (title "Veriler yüklenemedi")', async () => {
    mockedFetchServiceRoutes.mockRejectedValue(new Error('x'));
    mockedFetchDrivers.mockResolvedValue([]);
    renderPage();

    await screen.findByRole('button', { name: TRANSPORT_METIN.hata.tekrarDene }, { timeout: 3000 });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.yuklenemedi);
  });
});
