// apps/web/tests/routes/transport-soforler.test.tsx
// /transport → "Şoförler" sekmesi (G21 Faz 5-A) — routes/transport/index.tsx'in
// ?sekme= adresleme kalıbı (`aktifSekme` + `sekmeSec`) + yeni Şoförler paneli
// (SoforOzetKartlari/SoforListesi/SoforFormDialog). transport.test.tsx'in
// mock/fixture kalıbı AYNEN mirrorlanır — TEK fark: features/drivers/api de
// AYRICA mock'lanır (fetchDrivers/saveDriver/setDriverStatus/
// revealDriverNationalId; ozetSayilari/soforBelgeOzeti/driverKeys GERÇEK
// kalır — eşik matematiği bu testlerde GERÇEK fonksiyonla doğrulanır).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, type DataRouter } from 'react-router';
import { addDays, format } from 'date-fns';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { DriverRow } from '../../src/features/drivers/api';

// transport.test.tsx İLE AYNI dosya-yerel polyfill — jsdom Radix Select'in
// pointer-capture/scrollIntoView'ını sağlamıyor (status/staffId/locationId
// Select'leri).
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
  };
});
vi.mock('../../src/features/drivers/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/drivers/api')>();
  return {
    ...actual,
    fetchDrivers: vi.fn(),
    saveDriver: vi.fn(),
    setDriverStatus: vi.fn(),
    revealDriverNationalId: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchStaffMembers } from '../../src/features/staff-members/api';
import { fetchServiceRoutes, fetchTransportChildren, fetchRouteChildCounts } from '../../src/features/transport/api';
import { fetchDrivers, saveDriver, setDriverStatus, revealDriverNationalId } from '../../src/features/drivers/api';
import { DRIVERS_METIN } from '../../src/features/drivers/messages';
import { TRANSPORT_METIN } from '../../src/features/transport/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import TransportPage from '../../src/routes/transport';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchStaffMembers = vi.mocked(fetchStaffMembers);
const mockedFetchServiceRoutes = vi.mocked(fetchServiceRoutes);
const mockedFetchTransportChildren = vi.mocked(fetchTransportChildren);
const mockedFetchRouteChildCounts = vi.mocked(fetchRouteChildCounts);
const mockedFetchDrivers = vi.mocked(fetchDrivers);
const mockedSaveDriver = vi.mocked(saveDriver);
const mockedSetDriverStatus = vi.mocked(setDriverStatus);
const mockedRevealDriverNationalId = vi.mocked(revealDriverNationalId);

const DRIVER_ID_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const DRIVER_ID_2 = 'aaaaaaaa-0000-4000-8000-000000000002';
// soforSchema.locationId UUID_BICIM_REGEX ile doğrular (8-4-4-4-12 hex) —
// 'loc-1' gibi kısa yer tutucular reddedilir, bu yüzden burada da geçerli
// hex biçimi kullanılır.
const LOC_ID_1 = 'bbbbbbbb-0000-4000-8000-000000000001';
const LOC_ID_2 = 'bbbbbbbb-0000-4000-8000-000000000002';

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

function tekLocation(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: LOC_ID_1,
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
    ...overrides,
  };
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [tekLocation()],
    activeLocationId: LOC_ID_1,
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function driverRow(overrides: Partial<DriverRow> = {}): DriverRow {
  return {
    id: DRIVER_ID_1,
    locationId: LOC_ID_1,
    staffId: null,
    name: 'Hasan Koç',
    nationalIdMasked: '123*****67',
    birthDate: null,
    phone: '5551112233',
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
    status: 'active',
    notes: null,
    routeNames: [],
    submittedDocTypes: [],
    ...overrides,
  };
}

function gunFarkIle(gun: number): string {
  return format(addDays(new Date(), gun), 'yyyy-MM-dd');
}

function renderPage(queryClient = createQueryClient(), initialPath = '/transport') {
  const router = createMemoryRouter([{ path: '/transport', element: <TransportPage /> }], {
    initialEntries: [initialPath],
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router: router as unknown as DataRouter };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchStaffMembers.mockResolvedValue([]);
  mockedFetchServiceRoutes.mockResolvedValue([]);
  mockedFetchTransportChildren.mockResolvedValue([]);
  mockedFetchRouteChildCounts.mockResolvedValue(new Map());
  mockedFetchDrivers.mockResolvedValue([]);
});

describe('TransportPage — Şoförler sekmesi adresleme (?sekme=)', () => {
  it('varsayılan (parametresiz) URL Güzergahlar panelini gösterir', async () => {
    renderPage();
    const sekmeCubugu = await screen.findByRole('tablist');
    expect(within(sekmeCubugu).getByRole('tab', { name: DRIVERS_METIN.sekmeler.guzergahlar })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByTestId('guzergah-listesi-karti')).toBeInTheDocument();
  });

  it('?sekme=soforler doğrudan Şoförler panelini açar', async () => {
    mockedFetchDrivers.mockResolvedValue([driverRow()]);
    renderPage(undefined, '/transport?sekme=soforler');
    expect(await screen.findByTestId('sofor-listesi-karti')).toBeInTheDocument();
    expect(screen.queryByTestId('guzergah-listesi-karti')).not.toBeInTheDocument();
  });

  it('geçersiz/tanınmayan sekme parametresi sessizce Güzergahlar\'a düşer', async () => {
    renderPage(undefined, '/transport?sekme=bilinmeyen-deger');
    expect(await screen.findByTestId('guzergah-listesi-karti')).toBeInTheDocument();
  });

  it('Şoförler sekmesine tıklayınca URL güncellenir ve panel değişir', async () => {
    mockedFetchDrivers.mockResolvedValue([]);
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findByTestId('guzergah-listesi-karti');
    await user.click(screen.getByRole('tab', { name: DRIVERS_METIN.sekmeler.soforler }));

    expect(await screen.findByText(DRIVERS_METIN.bos.baslik)).toBeInTheDocument();
    expect(router.state.location.search).toBe('?sekme=soforler');

    await user.click(screen.getByRole('tab', { name: DRIVERS_METIN.sekmeler.guzergahlar }));
    expect(await screen.findByTestId('guzergah-listesi-karti')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?sekme=guzergahlar');
  });
});

describe('TransportPage — sekme paneli (G93-B-2)', () => {
  it('varsayılan (Güzergahlar) panel sarmalayıcısı role=tabpanel + aria-labelledby taşır', async () => {
    renderPage();
    const cubuk = await screen.findByRole('tablist');
    const secili = within(cubuk).getByRole('tab', { selected: true });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', secili.id);
    expect(document.getElementById(secili.getAttribute('aria-controls')!)).toBe(panel);
  });
});

describe('TransportPage — Şoförler listesi: maskeli TC + belge-durumu eşiği', () => {
  it('TC yalnız maskeli görünür; ham/11-haneli bir TC hiçbir yerde YOK, reveal ÇAĞRILMAZ', async () => {
    mockedFetchDrivers.mockResolvedValue([driverRow({ nationalIdMasked: '123*****67' })]);
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    expect(within(liste).getByText('123*****67')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/\b\d{11}\b/);
    expect(mockedRevealDriverNationalId).not.toHaveBeenCalled();
  });

  it('belge durumu eşiği: süresi geçmiş → Süresi Dolmuş, 30 gün içinde → Yaklaşıyor, uzak → Geçerli', async () => {
    mockedFetchDrivers.mockResolvedValue([
      driverRow({ id: DRIVER_ID_1, name: 'Dolmuş Şoför', licenseExpiresAt: gunFarkIle(-400) }),
      driverRow({ id: DRIVER_ID_2, name: 'Yaklaşan Şoför', licenseExpiresAt: gunFarkIle(5) }),
      driverRow({ id: 'aaaaaaaa-0000-4000-8000-000000000003', name: 'Geçerli Şoför', licenseExpiresAt: gunFarkIle(400) }),
      // G21 Devir kapanışı C — BEŞ alanlı davranışın kanıtı: sağlık raporu/
      // adli sicil VERİLİŞ tarihinden türetilen geçerlilik de AYNI rozeti
      // besler (biryilSonrasi() ~365 gün ekler — 395 gün önce verilmiş bir
      // rapor ~30 gün önce dolmuş sayılır, 350 gün önce verilmiş ~15 gün
      // içinde dolar → "yaklaşıyor").
      driverRow({ id: 'aaaaaaaa-0000-4000-8000-000000000004', name: 'Sağlık Raporu Dolmuş Şoför', healthReportDate: gunFarkIle(-395) }),
      driverRow({ id: 'aaaaaaaa-0000-4000-8000-000000000005', name: 'Adli Sicil Yaklaşan Şoför', criminalRecordDate: gunFarkIle(-350) }),
    ]);
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    const dolmusRow = (await within(liste).findByText('Dolmuş Şoför')).closest('tr') as HTMLElement;
    const yaklasanRow = within(liste).getByText('Yaklaşan Şoför').closest('tr') as HTMLElement;
    const gecerliRow = within(liste).getByText('Geçerli Şoför').closest('tr') as HTMLElement;
    const saglikDolmusRow = within(liste).getByText('Sağlık Raporu Dolmuş Şoför').closest('tr') as HTMLElement;
    const adliYaklasanRow = within(liste).getByText('Adli Sicil Yaklaşan Şoför').closest('tr') as HTMLElement;

    expect(within(dolmusRow).getByText(DRIVERS_METIN.belgeDurumu.suresi_dolmus)).toBeInTheDocument();
    expect(within(yaklasanRow).getByText(DRIVERS_METIN.belgeDurumu.yaklasiyor)).toBeInTheDocument();
    expect(within(gecerliRow).getByText(DRIVERS_METIN.belgeDurumu.gecerli)).toBeInTheDocument();
    expect(within(saglikDolmusRow).getByText(DRIVERS_METIN.belgeDurumu.suresi_dolmus)).toBeInTheDocument();
    expect(within(adliYaklasanRow).getByText(DRIVERS_METIN.belgeDurumu.yaklasiyor)).toBeInTheDocument();

    // Özet kartları da AYNI eşik fonksiyonunu kullanır — sayaçlar tutarlı
    // (Stat etiket+değer aynı CardContent içinde bitişik <p> kardeşleri).
    // Sayaçlar artık İKİŞER (lisans-kaynaklı + sağlık/adli-sicil-kaynaklı).
    const ozet = await screen.findByTestId('sofor-ozet-kartlari');
    const dolmusEtiket = within(ozet).getByText(DRIVERS_METIN.ozet.suresiDolmus);
    expect(dolmusEtiket.nextElementSibling).toHaveTextContent('2');
    const yaklasanEtiket = within(ozet).getByText(DRIVERS_METIN.ozet.yaklasan);
    expect(yaklasanEtiket.nextElementSibling).toHaveTextContent('2');
  });

  // G21 Devir kapanışı C — yaş UYARISI (ENGEL DEĞİL): ad hücresinin yanında
  // amber AlertTriangle işareti yalnız yasUyarisi(...) DOLU iken görünür.
  it('yaş uyarısı: 26 yaş altı/66+ şoförde ad hücresinde amber işaret GÖRÜNÜR', async () => {
    mockedFetchDrivers.mockResolvedValue([
      driverRow({ id: DRIVER_ID_1, name: 'Genç Şoför', birthDate: '2005-06-01' }),
      driverRow({ id: DRIVER_ID_2, name: 'Yaşlı Şoför', birthDate: '1955-03-01' }),
    ]);
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    const gencRow = (await within(liste).findByText('Genç Şoför')).closest('tr') as HTMLElement;
    const yasliRow = within(liste).getByText('Yaşlı Şoför').closest('tr') as HTMLElement;

    expect(within(gencRow).getByTitle(DRIVERS_METIN.yas.genc)).toBeInTheDocument();
    expect(within(yasliRow).getByTitle(DRIVERS_METIN.yas.yasli)).toBeInTheDocument();
  });

  it('yaş uyarısı: 26-65 arası veya doğum tarihi bilinmeyen şoförde amber işaret GÖRÜNMEZ', async () => {
    mockedFetchDrivers.mockResolvedValue([
      driverRow({ id: DRIVER_ID_1, name: 'Orta Yaş Şoför', birthDate: '1985-05-01' }),
      driverRow({ id: DRIVER_ID_2, name: 'Doğum Tarihi Yok Şoför', birthDate: null }),
    ]);
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    const ortaRow = (await within(liste).findByText('Orta Yaş Şoför')).closest('tr') as HTMLElement;
    const bilinmeyenRow = within(liste).getByText('Doğum Tarihi Yok Şoför').closest('tr') as HTMLElement;

    expect(within(ortaRow).queryByTitle(DRIVERS_METIN.yas.genc)).not.toBeInTheDocument();
    expect(within(ortaRow).queryByTitle(DRIVERS_METIN.yas.yasli)).not.toBeInTheDocument();
    expect(within(bilinmeyenRow).queryByTitle(DRIVERS_METIN.yas.genc)).not.toBeInTheDocument();
    expect(within(bilinmeyenRow).queryByTitle(DRIVERS_METIN.yas.yasli)).not.toBeInTheDocument();
  });
});

describe('TransportPage — Şoför ekleme formu (PUT-sözleşmesi)', () => {
  it('kaydedince saveDriver YİRMİ anahatlı p_data ile çağrılır; locationId/status seçilen değerleri taşır', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [tekLocation({ id: LOC_ID_1, name: 'Merkez' }), tekLocation({ id: LOC_ID_2, name: 'Ek Bina' })],
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    mockedFetchDrivers.mockResolvedValue([]);
    mockedSaveDriver.mockResolvedValue('driver-new');
    const user = userEvent.setup();
    renderPage(undefined, '/transport?sekme=soforler');

    await user.click(await screen.findByRole('button', { name: DRIVERS_METIN.bos.eylem }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(DRIVERS_METIN.form.alanlar.name.etiket, { exact: false }), 'Yeni Şoför');

    await user.click(within(dialog).getByLabelText(DRIVERS_METIN.form.alanlar.locationId.etiket, { exact: false }));
    let listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ek Bina' }));

    await user.click(within(dialog).getByLabelText(DRIVERS_METIN.form.alanlar.status.etiket, { exact: false }));
    listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'İzinde' }));

    await user.click(within(dialog).getByRole('button', { name: DRIVERS_METIN.form.kaydet }));

    await waitFor(() => expect(mockedSaveDriver).toHaveBeenCalledTimes(1));
    const [calledOrgId, calledDriverId, payload] = mockedSaveDriver.mock.calls[0]!;
    expect(calledOrgId).toBe('org-1');
    expect(calledDriverId).toBeNull();
    expect(Object.keys(payload).sort()).toEqual(
      [
        'address',
        'birthDate',
        'company',
        'contractEnd',
        'contractStart',
        'criminalRecordDate',
        'healthReportDate',
        'licenseClass',
        'licenseExpiresAt',
        'licenseNo',
        'locationId',
        'name',
        'nationalId',
        'notes',
        'phone',
        'psychoExpiresAt',
        'srcExpiresAt',
        'srcNo',
        'staffId',
        'status',
      ].sort(),
    );
    expect(payload.locationId).toBe(LOC_ID_2);
    expect(payload.status).toBe('on_leave');
    expect(await screen.findByText(DRIVERS_METIN.form.basariliEkle)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchDrivers).toHaveBeenCalledTimes(2));
  });
});

// G21 Faz 5-B EK (Opus TC KORUMA KARARI) — anahtar-yokluğu semantiği. Bu iki
// test `saveDriver`'ın KENDİSİNİ mock'ladığı için (yalnız RPC değil) yakaladığı
// argüman HAM RHF form değerleridir (SoforInput), api.ts'in GERÇEK `input.
// nationalId === undefined ? {} : {...}` dönüşümü DEĞİL (o dönüşüm mock
// tarafından atlanır) — bu yüzden burada FORM'un ürettiği DEĞER doğrulanır
// (undefined="dokunulmadı" / ''="değiştir'e basılıp boş bırakıldı"); anahtar-
// yokluğunun api.ts katmanındaki GERÇEK dönüşümü tests/features/drivers-api.
// test.ts:"nationalId undefined İKEN p_data anahtarı OMIT edilir" testinde
// AYRICA doğrulanır (iki katman, iki ayrı test — bu dosya FORM'u, o dosya
// api.ts'i kanıtlar).
describe('TransportPage — TC koruma (G21 Faz 5-B EK, anahtar-yokluğu semantiği)', () => {
  it('TC alanına dokunmadan düzenleyip kaydedince form nationalId=undefined GÖNDERİR (anahtar-yokluğu köprüsü)', async () => {
    mockedFetchDrivers.mockResolvedValue([driverRow({ id: DRIVER_ID_1, name: 'Hasan Koç', nationalIdMasked: '123*****67' })]);
    mockedSaveDriver.mockResolvedValue(DRIVER_ID_1);
    const user = userEvent.setup();
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: DRIVERS_METIN.liste.duzenle }));
    const dialog = await screen.findByRole('dialog');

    // TC alanı salt-okunur maskeli görünür ("TC'yi değiştir"e HİÇ dokunulmaz).
    expect(within(dialog).getByText('123*****67')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: DRIVERS_METIN.form.kaydet }));

    await waitFor(() => expect(mockedSaveDriver).toHaveBeenCalledTimes(1));
    const [, , payload] = mockedSaveDriver.mock.calls[0]!;
    expect(payload.nationalId).toBeUndefined();
  });

  it('"TC\'yi değiştir" + boş bırakıp kaydedince form nationalId="" GÖNDERİR (açık temizleme sinyali)', async () => {
    mockedFetchDrivers.mockResolvedValue([driverRow({ id: DRIVER_ID_1, name: 'Hasan Koç', nationalIdMasked: '123*****67' })]);
    mockedSaveDriver.mockResolvedValue(DRIVER_ID_1);
    const user = userEvent.setup();
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    await user.click(within(liste).getByRole('button', { name: DRIVERS_METIN.liste.duzenle }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: DRIVERS_METIN.form.tcDegistir }));
    expect(within(dialog).getByText(DRIVERS_METIN.form.tcDuzenlemeUyarisi)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: DRIVERS_METIN.form.kaydet }));

    await waitFor(() => expect(mockedSaveDriver).toHaveBeenCalledTimes(1));
    const [, , payload] = mockedSaveDriver.mock.calls[0]!;
    expect(payload.nationalId).toBe('');
  });
});

describe('TransportPage — Şoför durumu değiştirme (satır-bazlı yükleniyor)', () => {
  it('"Pasife al" → onay → setDriverStatus(inactive) çağrılır; YALNIZ ilgili satırın butonu yükleniyor gösterir', async () => {
    mockedFetchDrivers.mockResolvedValue([
      driverRow({ id: DRIVER_ID_1, name: 'Hasan Koç', status: 'active' }),
      driverRow({ id: DRIVER_ID_2, name: 'Ayşe Koç', status: 'active' }),
    ]);
    mockedSetDriverStatus.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    renderPage(undefined, '/transport?sekme=soforler');

    const liste = await screen.findByTestId('sofor-listesi-karti');
    const hasanRow = (await within(liste).findByText('Hasan Koç')).closest('tr') as HTMLElement;
    const ayseRow = within(liste).getByText('Ayşe Koç').closest('tr') as HTMLElement;
    // Referans TIKLAMADAN ÖNCE alınır — Button `loading` iken sr-only
    // "Yükleniyor" metni erişilebilir adı değiştirir ({name: 'Pasife al'}
    // artık TIKLAMA SONRASI eşleşmez), bu yüzden aynı DOM düğümü SAKLANIR.
    const hasanButonu = within(hasanRow).getByRole('button', { name: DRIVERS_METIN.durumDegistir.pasifeAl });
    const ayseButonu = within(ayseRow).getByRole('button', { name: DRIVERS_METIN.durumDegistir.pasifeAl });

    await user.click(hasanButonu);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: DRIVERS_METIN.durumDegistir.pasifeAl }));

    await waitFor(() => expect(mockedSetDriverStatus).toHaveBeenCalledWith('org-1', DRIVER_ID_1, 'inactive'));
    await waitFor(() => expect(hasanButonu).toBeDisabled());
    expect(ayseButonu).not.toBeDisabled();
  });
});

describe('TransportPage — Şoförler boş liste / hata durumu', () => {
  it('şoför yoksa boş durum gösterir', async () => {
    mockedFetchDrivers.mockResolvedValue([]);
    renderPage(undefined, '/transport?sekme=soforler');

    expect(await screen.findByText(DRIVERS_METIN.bos.baslik)).toBeInTheDocument();
    expect(screen.getByText(DRIVERS_METIN.bos.aciklama)).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchDrivers.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage(undefined, '/transport?sekme=soforler');

    const tekrarDene = await screen.findByRole('button', { name: TRANSPORT_METIN.hata.tekrarDene }, { timeout: 3000 });
    mockedFetchDrivers.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(DRIVERS_METIN.bos.baslik)).toBeInTheDocument();
  });
});

describe('TransportPage — sekme sırası (G100)', () => {
  it('owner: sekme çubuğu önce Şoförler, sonra Güzergahlar sırasıyla gelir', async () => {
    renderPage();
    const cubuk = await screen.findByRole('tablist');
    const adlar = within(cubuk).getAllByRole('tab').map((t) => t.textContent?.trim());
    expect(adlar).toEqual([DRIVERS_METIN.sekmeler.soforler, DRIVERS_METIN.sekmeler.guzergahlar]);
  });
});
