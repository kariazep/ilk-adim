// apps/web/tests/features/drivers-detay.test.tsx
// G21 Faz 5-B Adım 7 — sofor-detay-dialog.tsx (TC göster/gizle + belge
// yükleme/görüntüleme) + atama-dialog.tsx (amber uyarı + pasif kilidi +
// atama submit + iki invalidation) + guzergah-formu.tsx'in YENİ `drivers`
// kaynaklı şoför Select'i (Adım 5). transport-soforler.test.tsx İLE AYNI
// jsdom Radix Select polyfill'i + fixture kalıbı.
//
// `../../src/lib/supabase` BURADA (yalnız bu dosyada) mock'lanır — sofor-
// detay-dialog.tsx/atama-dialog.tsx'in İKİ istisnai doğrudan sorgusu
// (driver_documents/driver_route_assignments, ikisinin de gerekçesi kendi
// dosyalarının başlık yorumunda) `supabase.from(table).select(...).eq(...)
// [.is(...)]` zincirini taşır — zincirin HER halkası AYNI thenable nesneyi
// döner, `vi.hoisted` ile tutulan `supabaseSonuclari` map'i tablo başına
// yapılandırılabilir {data,error} döner.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import type { DriverRow } from '../../src/features/drivers/api';
import type { ServiceRouteRow } from '../../src/features/transport/api';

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

const { supabaseSonuclari } = vi.hoisted(() => ({
  supabaseSonuclari: {} as Record<string, { data: unknown; error: unknown }>,
}));

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn((table: string) => {
      const zincir = {
        select: vi.fn(() => zincir),
        eq: vi.fn(() => zincir),
        is: vi.fn(() => zincir),
        // G21 Devir kapanışı A — fetchDriverAssignments artık `.order(...)`
        // zincirliyor (`.is('unassigned_at', null)` kaldırıldı); bu halka
        // olmadan `TypeError: …order is not a function` fırlar.
        order: vi.fn(() => zincir),
        then: (resolve: (v: unknown) => void) =>
          resolve(supabaseSonuclari[table] ?? { data: [], error: null }),
      };
      return zincir;
    }),
  },
}));

vi.mock('../../src/features/drivers/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/drivers/api')>();
  return {
    ...actual,
    revealDriverNationalId: vi.fn(),
    uploadDriverDocumentFile: vi.fn(),
    signDriverFileView: vi.fn(),
    deleteDriverFile: vi.fn(),
    setDriverDocument: vi.fn(),
    uploadDriverPhoto: vi.fn(),
    assignRouteDriver: vi.fn(),
    unassignRouteDriver: vi.fn(),
  };
});

vi.mock('../../src/features/transport/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/transport/api')>();
  return { ...actual, saveServiceRoute: vi.fn() };
});

import {
  driverKeys,
  revealDriverNationalId,
  uploadDriverDocumentFile,
  signDriverFileView,
  setDriverDocument,
  assignRouteDriver,
} from '../../src/features/drivers/api';
import { DRIVERS_METIN } from '../../src/features/drivers/messages';
import { transportKeys, saveServiceRoute } from '../../src/features/transport/api';
import { TRANSPORT_METIN } from '../../src/features/transport/messages';
import { SoforDetayDialog } from '../../src/features/drivers/components/sofor-detay-dialog';
import { AtamaDialog } from '../../src/features/drivers/components/atama-dialog';
import { GuzergahFormu } from '../../src/features/transport/components/guzergah-formu';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';

const mockedRevealDriverNationalId = vi.mocked(revealDriverNationalId);
const mockedUploadDriverDocumentFile = vi.mocked(uploadDriverDocumentFile);
const mockedSignDriverFileView = vi.mocked(signDriverFileView);
const mockedSetDriverDocument = vi.mocked(setDriverDocument);
const mockedAssignRouteDriver = vi.mocked(assignRouteDriver);
const mockedSaveServiceRoute = vi.mocked(saveServiceRoute);

const DRIVER_ID_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const ROUTE_ID_1 = 'bbbbbbbb-0000-4000-8000-000000000001';

function driverRow(overrides: Partial<DriverRow> = {}): DriverRow {
  return {
    id: DRIVER_ID_1,
    locationId: 'cccccccc-0000-4000-8000-000000000001',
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

function routeRow(overrides: Partial<ServiceRouteRow> = {}): ServiceRouteRow {
  return {
    id: ROUTE_ID_1,
    name: 'Sabah Servisi',
    plate: null,
    driverId: null,
    driverName: null,
    phone: null,
    capacity: null,
    active: true,
    ...overrides,
  };
}

function gunFarkIle(gun: number): string {
  return format(addDays(new Date(), gun), 'yyyy-MM-dd');
}

function renderDetay(driver: DriverRow, orgId = 'org-1') {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <SoforDetayDialog open onOpenChange={() => {}} orgId={orgId} driver={driver} />
    </QueryClientProvider>,
  );
}

function renderAtama(driver: DriverRow, routes: ServiceRouteRow[], orgId = 'org-1', queryClient = createQueryClient()) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <AtamaDialog open onOpenChange={() => {}} orgId={orgId} driver={driver} routes={routes} />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  supabaseSonuclari['driver_documents'] = { data: [], error: null };
  supabaseSonuclari['driver_route_assignments'] = { data: [], error: null };
});

describe('SoforDetayDialog — TC göster/gizle', () => {
  it('maskeli TC gösterir; "TC\'yi Göster" reveal çağırır ve değeri ekranda gösterir; navigator.clipboard.writeText HİÇ çağrılmaz', async () => {
    const clipboardSpy = vi.fn();
    Object.assign(navigator, { clipboard: { writeText: clipboardSpy } });
    mockedRevealDriverNationalId.mockResolvedValue('12345678901');
    const user = userEvent.setup();
    renderDetay(driverRow({ nationalIdMasked: '123*****67' }));

    expect(await screen.findByText('123*****67')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: DRIVERS_METIN.detay.tcGoster }));

    expect(await screen.findByText('12345678901')).toBeInTheDocument();
    expect(mockedRevealDriverNationalId).toHaveBeenCalledWith('org-1', DRIVER_ID_1);
    expect(clipboardSpy).not.toHaveBeenCalled();

    // "Gizle" — değer state'ten silinir, maskeli görünüme döner.
    await user.click(screen.getByRole('button', { name: DRIVERS_METIN.detay.tcGizle }));
    expect(screen.getByText('123*****67')).toBeInTheDocument();
    expect(screen.queryByText('12345678901')).not.toBeInTheDocument();
  });
});

describe('SoforDetayDialog — belge widget', () => {
  it('yükleme uploadDriverDocumentFile çağırır; görüntüleme signDriverFileView çağırır', async () => {
    supabaseSonuclari['driver_documents'] = {
      data: [{ doc_type: 'ehliyet', is_submitted: true, file_path: 'org-1/drivers/d1/ehliyet/x.pdf' }],
      error: null,
    };
    mockedSignDriverFileView.mockResolvedValue('https://signed.example/x.pdf');
    mockedUploadDriverDocumentFile.mockResolvedValue('org-1/drivers/d1/ehliyet/y.pdf');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    renderDetay(driverRow());

    const ehliyetKart = await screen.findByTestId('sofor-belge-ehliyet');

    await user.click(within(ehliyetKart).getByRole('button', { name: DRIVERS_METIN.belge.goruntule }));
    await waitFor(() =>
      expect(mockedSignDriverFileView).toHaveBeenCalledWith('org-1/drivers/d1/ehliyet/x.pdf'),
    );
    expect(openSpy).toHaveBeenCalledWith('https://signed.example/x.pdf', '_blank', 'noopener,noreferrer');

    const dosya = new File(['x'], 'ehliyet.pdf', { type: 'application/pdf' });
    const dosyaInput = ehliyetKart.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(dosyaInput, dosya);

    await waitFor(() =>
      expect(mockedUploadDriverDocumentFile).toHaveBeenCalledWith('org-1', DRIVER_ID_1, 'ehliyet', dosya),
    );
  });

  it('"teslim edildi" toggle\'ı setDriverDocument çağırır (dosya yüklemeden BAĞIMSIZ)', async () => {
    supabaseSonuclari['driver_documents'] = {
      data: [{ doc_type: 'src-belgesi', is_submitted: false, file_path: null }],
      error: null,
    };
    mockedSetDriverDocument.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderDetay(driverRow());

    const kart = await screen.findByTestId('sofor-belge-src-belgesi');
    await user.click(within(kart).getByRole('button', { pressed: false }));

    await waitFor(() => expect(mockedSetDriverDocument).toHaveBeenCalledWith('org-1', DRIVER_ID_1, 'src-belgesi', true));
  });
});

describe('SoforDetayDialog — tam atama geçmişi (açık + kapanmış)', () => {
  it('açık atama normal görünür; kapanmış atama soluk (opacity-60) + kapanış tarihi gösterir', async () => {
    supabaseSonuclari['driver_route_assignments'] = {
      data: [
        {
          id: 'assign-open',
          route_id: ROUTE_ID_1,
          role: 'asil',
          assigned_at: '2026-08-01T10:00:00+00:00',
          unassigned_at: null,
          service_routes: { name: 'Sabah Servisi' },
        },
        {
          id: 'assign-closed',
          route_id: 'cccccccc-0000-4000-8000-000000000009',
          role: 'yedek',
          assigned_at: '2026-07-01T10:00:00+00:00',
          unassigned_at: '2026-07-15T09:00:00+00:00',
          service_routes: { name: 'Öğle Servisi' },
        },
      ],
      error: null,
    };
    renderDetay(driverRow());

    const acikSatir = await screen.findByText(/Sabah Servisi/);
    expect(acikSatir).not.toHaveClass('opacity-60');

    const kapaliSatir = await screen.findByText(/Öğle Servisi/);
    expect(kapaliSatir).toHaveClass('opacity-60');
    expect(kapaliSatir).toHaveClass('text-natural-text-muted');
    expect(kapaliSatir.textContent).toContain(DRIVERS_METIN.detay.atamaKapandi('15.07.2026'));
  });
});

describe('AtamaDialog — amber uyarı (engelleme DEĞİL)', () => {
  it('amber banner YALNIZ süresi dolmuş belge varken görünür; buton bu yüzden disabled EDİLMEZ', async () => {
    const dolmusDriver = driverRow({ licenseExpiresAt: gunFarkIle(-400), status: 'active' });
    const user = userEvent.setup();
    renderAtama(dolmusDriver, [routeRow({ active: true })]);

    expect(await screen.findByTestId('atama-belge-uyarisi')).toBeInTheDocument();

    await user.click(screen.getByLabelText(DRIVERS_METIN.atama.rotaSec, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Sabah Servisi' }));

    expect(screen.getByRole('button', { name: DRIVERS_METIN.atama.ata })).not.toBeDisabled();
  });

  it('geçerli belgeli şoförde amber banner GÖRÜNMEZ', async () => {
    const gecerliDriver = driverRow({ licenseExpiresAt: gunFarkIle(400), status: 'active' });
    renderAtama(gecerliDriver, [routeRow({ active: true })]);
    await screen.findByLabelText(DRIVERS_METIN.atama.rotaSec, { exact: false });
    expect(screen.queryByTestId('atama-belge-uyarisi')).not.toBeInTheDocument();
  });
});

describe('AtamaDialog — pasif/izinli şoför kilidi', () => {
  it('status !== active iken atama butonu disabled + pasif uyarısı gösterir', async () => {
    const pasifDriver = driverRow({ status: 'inactive' });
    const user = userEvent.setup();
    renderAtama(pasifDriver, [routeRow({ active: true })]);

    expect(await screen.findByText(DRIVERS_METIN.atama.pasifUyari)).toBeInTheDocument();

    await user.click(screen.getByLabelText(DRIVERS_METIN.atama.rotaSec, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Sabah Servisi' }));

    expect(screen.getByRole('button', { name: DRIVERS_METIN.atama.ata })).toBeDisabled();
  });
});

// G21 Devir kapanışı A — fetchDriverAssignments artık TAM geçmişi (açık +
// kapanmış) döner; iki tüketicinin (atama-dialog.tsx/sofor-detay-dialog.tsx)
// bunu FARKLI şekilde göstermesi ayrı ayrı kanıtlanır.
describe('AtamaDialog — kapanmış atamalar için "Kaldır" satırı hiç GÖRÜNMEZ (istemci süzgeci)', () => {
  it('açık atama listede görünür + "Kaldır" butonu var; kapanmış atama İSTEMCİDE süzülüp HİÇ görünmez', async () => {
    supabaseSonuclari['driver_route_assignments'] = {
      data: [
        {
          id: 'assign-open',
          route_id: ROUTE_ID_1,
          role: 'asil',
          assigned_at: '2026-08-01T10:00:00+00:00',
          unassigned_at: null,
          service_routes: { name: 'Sabah Servisi' },
        },
        {
          id: 'assign-closed',
          route_id: 'cccccccc-0000-4000-8000-000000000009',
          role: 'yedek',
          assigned_at: '2026-07-01T10:00:00+00:00',
          unassigned_at: '2026-07-15T09:00:00+00:00',
          service_routes: { name: 'Öğle Servisi' },
        },
      ],
      error: null,
    };
    renderAtama(driverRow({ status: 'active' }), [routeRow({ active: true })]);

    expect(await screen.findByText('Sabah Servisi (Asıl)')).toBeInTheDocument();
    expect(screen.queryByText(/Öğle Servisi/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: DRIVERS_METIN.atama.kaldir })).toHaveLength(1);
  });
});

describe('AtamaDialog — atama submit', () => {
  it('submit → assignRouteDriver(orgId, routeId, driverId, "asil") çağrılır; başarıda İKİ invalidation (driverKeys + transportKeys)', async () => {
    mockedAssignRouteDriver.mockResolvedValue('assignment-1');
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderAtama(driverRow({ status: 'active' }), [routeRow({ active: true })], 'org-1', queryClient);

    await user.click(screen.getByLabelText(DRIVERS_METIN.atama.rotaSec, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Sabah Servisi' }));
    await user.click(screen.getByRole('button', { name: DRIVERS_METIN.atama.ata }));

    await waitFor(() =>
      expect(mockedAssignRouteDriver).toHaveBeenCalledWith('org-1', ROUTE_ID_1, DRIVER_ID_1, 'asil'),
    );
    expect(await screen.findByText(DRIVERS_METIN.atama.basariliAta)).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: driverKeys.list('org-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: transportKeys.list('org-1') });
  });
});

describe('GuzergahFormu — G21 Faz 5-B Adım 5 (drivers kaynaklı şoför Select)', () => {
  it('yalnız driverRows prop\'undaki (aktif) şoförler Select\'te listelenir; seçilince telefon otomatik dolar; submit driverId taşır', async () => {
    const aktifSofor = driverRow({ id: DRIVER_ID_1, name: 'Aktif Şoför', phone: '5551112233' });
    mockedSaveServiceRoute.mockResolvedValue('route-new');
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        {/* G21 Devir kapanışı B ADIM 1 — `locations` artık ZORUNLU prop (kampüs
            Select'i yalnız locations.length>1 iken render edilir); bu test
            kampüs davranışını KAPSAMAZ, boş dizi tek-kampüs davranışını korur. */}
        <GuzergahFormu orgId="org-1" driverRows={[aktifSofor]} locations={[]} />
      </QueryClientProvider>,
    );

    const form = await screen.findByTestId('guzergah-formu-karti');
    await user.type(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.name.etiket, { exact: false }), 'Test Rota');

    await user.click(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.driver.etiket, { exact: false }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Aktif Şoför' })).toBeInTheDocument();
    // Pasif/izinli şoförler prop'a hiç GİRMEZ (routes/transport/index.tsx'in
    // status==='active' süzgeci) — bu bileşen kendi filtresini YAPMAZ, ona
    // verilen listeyi AYNEN gösterir; bu testte yalnız aktif prop'a verildiği
    // için "başka bir isim YOK" ile dolaylı kanıtlanır.
    expect(within(listbox).queryByRole('option', { name: 'Pasif Şoför' })).not.toBeInTheDocument();
    await user.click(within(listbox).getByRole('option', { name: 'Aktif Şoför' }));

    const phoneInput = within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.phone.etiket, { exact: false });
    expect(phoneInput).toHaveValue('5551112233');

    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveServiceRoute).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ name: 'Test Rota', active: true }),
        DRIVER_ID_1,
      ),
    );
    expect(await screen.findByText(TRANSPORT_METIN.ekle.basarili)).toBeInTheDocument();
  });

  it('şoför seçilmezse saveServiceRoute ÜÇ argümanla çağrılır (driverId parametresi hiç GÖNDERİLMEZ)', async () => {
    mockedSaveServiceRoute.mockResolvedValue('route-new');
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        <GuzergahFormu orgId="org-1" driverRows={[]} locations={[]} />
      </QueryClientProvider>,
    );

    const form = await screen.findByTestId('guzergah-formu-karti');
    await user.type(within(form).getByLabelText(TRANSPORT_METIN.ekle.alanlar.name.etiket, { exact: false }), 'Şoförsüz Rota');
    await user.click(within(form).getByRole('button', { name: TRANSPORT_METIN.ekle.kaydet }));

    await waitFor(() => expect(mockedSaveServiceRoute).toHaveBeenCalledTimes(1));
    expect(mockedSaveServiceRoute.mock.calls[0]).toHaveLength(3);
  });
});
