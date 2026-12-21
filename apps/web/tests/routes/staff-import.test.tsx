// apps/web/tests/routes/staff-import.test.tsx — G85-B (Dalga B, görev kartı
// adım 15). /staff/import (Excel'den personel toplu içe aktarma sihirbazı).
// children-import.test.tsx'in harness kalıbı (QueryClientProvider +
// createMemoryRouter + vi.mock use-organization + FABRİKALI mock'lar) — asıl
// konu sihirbazın kendi 3 adımı; ayrıştırma/doğrulama (bu görev kartının import/ayristir.ts,
// import/dogrula.ts dosyaları) BAĞIMSIZLIK gereği FABRİKALI (ayristir) / KISMİ
// (dogrula, importOriginal) taklit edilir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { StaffImportDenemeSonucu, StaffImportYazmaSonucu } from '@shared/staff-import';
import type { HamSatir, OnizlemeSatiri } from '../../src/features/staff-members/import/tipler';

// staff.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix Select'in pointer-capture /
// scrollIntoView işlevlerini sağlamıyor (G114 Koşu D: kampüs seçici).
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
// G114 Koşu D — IceAktarSihirbazi/useIceAktar artık useLocations() tüketiyor (kampüs seçici +
// yük); use-organization İLE AYNI basit mock kalıbı, varsayılan TEK aktif kampüs (beforeEach).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/staff-members/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/staff-members/api')>();
  return { ...actual, importStaff: vi.fn() };
});
// A'nın dosyaları (@shared/staff-import) bu görev kartı yazılırken diskte
// OLMAYABİLİR — sablon.ts/ayristir.ts FABRİKALI mock'lanır (importOriginal
// YOK), bu dosya A'sız da koşabilir (görev kartı BAĞIMSIZLIK maddesi).
vi.mock('../../src/features/staff-members/import/sablon', () => ({
  sablonIndir: vi.fn(),
  sablonWorkbookOlustur: vi.fn(),
}));
vi.mock('../../src/features/staff-members/import/ayristir', () => ({
  dosyayiAyristir: vi.fn(),
}));
vi.mock('../../src/features/staff-members/import/dogrula', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/staff-members/import/dogrula')>();
  return {
    ...actual,
    satirlariDogrula: vi.fn(),
    sunucuSonucunuBirlestir: vi.fn(),
    ozetHesapla: vi.fn(),
    iceAktarKilidi: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { importStaff } from '../../src/features/staff-members/api';
import { dosyayiAyristir } from '../../src/features/staff-members/import/ayristir';
import {
  satirlariDogrula,
  sunucuSonucunuBirlestir,
  ozetHesapla,
  iceAktarKilidi,
} from '../../src/features/staff-members/import/dogrula';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { STAFF_MEMBERS_METIN } from '../../src/features/staff-members/messages';
import StaffImportPage from '../../src/routes/staff/import';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedImportStaff = vi.mocked(importStaff);
const mockedDosyayiAyristir = vi.mocked(dosyayiAyristir);
const mockedSatirlariDogrula = vi.mocked(satirlariDogrula);
const mockedSunucuSonucunuBirlestir = vi.mocked(sunucuSonucunuBirlestir);
const mockedOzetHesapla = vi.mocked(ozetHesapla);
const mockedIceAktarKilidi = vi.mocked(iceAktarKilidi);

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

// Varsayılan TEK aktif kampüs: kampüs seçici çizilmez, yüke kampüs girmez (mevcut iddialar).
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

// İki aktif kampüs: kampüs seçici çizilir ve seçim zorunludur ('all' iken ön-dolu DEĞİL).
function ikiKampusDegeri(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    ...tekKampusDegeri(),
    locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2')],
    activeLocationId: 'all',
    canSelectAll: true,
    ...partial,
  };
}

function hamSatir(index: number): HamSatir {
  return { index, hucreler: { adSoyad: 'Ayşe Yılmaz' } };
}

function onizlemeSatiri(overrides: Partial<OnizlemeSatiri> = {}): OnizlemeSatiri {
  return {
    index: 2,
    ozet: { adSoyad: 'Ayşe Yılmaz', rol: 'Öğretmen', telefon: '0500 000 00 01', eposta: 'ayse@ornek.test', vardiya: 'Sabah' },
    durum: 'hazir',
    hatalar: [],
    rpc: { ad: 'Ayşe Yılmaz', rol: 'ogretmen', telefon: '05000000001', eposta: 'ayse@ornek.test', vardiya: 'sabah' },
    ...overrides,
  };
}

function denemeSonucu(overrides: Partial<StaffImportDenemeSonucu> = {}): StaffImportDenemeSonucu {
  return {
    dry_run: true,
    yeni: 1,
    atlanan: 1,
    hatali: 0,
    kota: { kalan: 49 },
    satirlar: [],
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <StaffImportPage /> },
      { path: '/staff', element: <p>Personel Sayfası</p> },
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

// Adım 1'den adım 2'ye geçiş: dosya seçimini tetikler (dosyayiAyristir 'ok'
// döner, satirlariDogrula verilen satırları üretir). Çoğu testte tekrarlanan
// ortak akış (children-import.test.tsx:dosyaSeç İLE AYNI kalıp).
async function dosyaSec(satirlar: OnizlemeSatiri[]) {
  mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2), hamSatir(3)] });
  mockedSatirlariDogrula.mockReturnValue(satirlar);
  const user = userEvent.setup();
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(['x'], 'personel.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await user.upload(input, file);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(tekKampusDegeri());
});

describe('StaffImportPage — adım 1', () => {
  it('owner rolünde başlık + 3 adımlık patika + "Şablonu indir" düğmesi görünür', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(screen.getByRole('heading', { name: STAFF_MEMBERS_METIN.iceAktar.baslik })).toBeInTheDocument();
    const patika = screen.getByRole('list', { name: STAFF_MEMBERS_METIN.iceAktar.baslik });
    expect(within(patika).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.sablon.indir })).toBeInTheDocument();
  });
});

describe('StaffImportPage — adım 2', () => {
  it('dosya seçimi → tablo 2 satır, rozetler "Hazır"/"Zaten kayıtlı", özet hazır=1, "İçe aktar" düğmesi AÇIK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportStaff.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    const kayitliSatir = onizlemeSatiri({
      index: 3,
      durum: 'zaten_kayitli',
      ozet: { ...onizlemeSatiri().ozet, adSoyad: 'Can Demir' },
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir, kayitliSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 2, hazir: 1, hatali: 0, zatenKayitli: 1 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();

    await dosyaSec([hazirSatir, kayitliSatir]);

    expect(await screen.findByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(screen.getByText('Can Demir')).toBeInTheDocument();
    const tablo = screen.getByRole('table');
    expect(within(tablo).getByText(STAFF_MEMBERS_METIN.iceAktar.yukle.rozet.hazir)).toBeInTheDocument();
    expect(within(tablo).getByText(STAFF_MEMBERS_METIN.iceAktar.yukle.rozet.zatenKayitli)).toBeInTheDocument();

    const dugme = screen.getByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeEnabled();
  });

  it("hatalı satır varsa → 'İçe aktar' düğmesi kapalı, role=\"status\" kilit metni görünür", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportStaff.mockResolvedValue(denemeSonucu({ hatali: 1 }));
    const hatali = onizlemeSatiri({
      index: 2,
      durum: 'hata',
      hatalar: [{ alan: 'telefon', kod: 'telefonGecersiz' }],
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hatali]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 0, hatali: 1, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue('hatali');
    renderPage();

    await dosyaSec([hatali]);

    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(STAFF_MEMBERS_METIN.iceAktar.yukle.kilit.hatali);
  });

  it("dosya boşsa (ayristir 'hata/bos') → UyariKutusu metni dosyaHatalari.bos gösterir", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'hata', kod: 'bos' });
    renderPage();

    const user = userEvent.setup();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['x'], 'bos.xlsx');
    await user.upload(input, file);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.iceAktar.dosyaHatalari.bos)).toBeInTheDocument();
    expect(mockedSatirlariDogrula).not.toHaveBeenCalled();
    expect(mockedImportStaff).not.toHaveBeenCalled();
  });
});

describe('StaffImportPage — adım 3 (yazma)', () => {
  it('yazma başarılı olunca sonuç metni sonuc.ozet(1,1) görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedImportStaff.mockImplementation((_orgId, payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      const yazma: StaffImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 1 };
      return Promise.resolve(yazma);
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();

    await dosyaSec([hazirSatir]);
    const user = userEvent.setup();
    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.iceAktar.sonuc.ozet(1, 1))).toBeInTheDocument();
  });
});

describe('StaffImportPage — dry_run gövdesi', () => {
  it('importStaff dry_run çağrısı { dryRun: true, rows: [...] } gövdesiyle yapılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportStaff.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();

    await dosyaSec([hazirSatir]);
    await screen.findByText('Ayşe Yılmaz');

    await waitFor(() =>
      expect(mockedImportStaff).toHaveBeenCalledWith('org-1', { dryRun: true, rows: [hazirSatir.rpc] }),
    );
  });
});

// G114 Koşu D (C15 / KK17) — birden çok AKTİF kampüslü okulda sihirbaz kampüs seçtirir: seçici dosya
// seçmeden ÖNCE görünür, seçilen kampüs önizleme (dry_run) ve yazma çağrısına `locationId` olarak
// gider, seçilmeden "İçe aktar" kapalı kalır; tek aktif kampüste seçici ve yük anahtarı YOKTUR.
describe('StaffImportPage — kampüs seçimi (G114 Koşu D)', () => {
  const KAMPUS_ALANI = new RegExp(`^${STAFF_MEMBERS_METIN.iceAktar.kampusSecimi.etiket}`);

  // Adım 2'ye hazır (kilitsiz, 1 hazır satır) bir önizleme kurar; yazma çağrısı başarıyla döner.
  function hazirOnizlemeKur() {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportStaff.mockImplementation((_orgId, payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      const yazma: StaffImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
      return Promise.resolve(yazma);
    });
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    return hazirSatir;
  }

  async function kampusSec(user: ReturnType<typeof userEvent.setup>, ad: string) {
    await user.click(screen.getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ad }));
  }

  it('iki aktif kampüste adım 1\'de (dosya seçmeden önce) kampüs seçici ve açıklaması görünür', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    renderPage();

    expect(screen.getByRole('combobox', { name: KAMPUS_ALANI })).toBeInTheDocument();
    expect(screen.getByText(STAFF_MEMBERS_METIN.iceAktar.kampusSecimi.aciklama)).toBeInTheDocument();
  });

  it('tek aktif kampüste kampüs seçici YOK', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(screen.queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
    expect(screen.queryByText(STAFF_MEMBERS_METIN.iceAktar.kampusSecimi.aciklama)).not.toBeInTheDocument();
  });

  it('tek aktif + tek pasif kampüste de kampüs seçici YOK (pasif kampüs sayılmaz)', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue({
      ...tekKampusDegeri(),
      locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Eski Bina', false)],
    });
    renderPage();

    expect(screen.queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('seçici yalnız AKTİF kampüsleri sıralar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      ikiKampusDegeri({
        locations: [kampusSatiri('loc-1', 'Merkez'), kampusSatiri('loc-2', 'Kampüs 2'), kampusSatiri('loc-3', 'Eski Bina', false)],
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Merkez', 'Kampüs 2']);
  });

  it('kampüs seçilmemişken hazır satırlarla bile "İçe aktar" kapalı; role="status" kampüs kilidini söyler', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const hazirSatir = hazirOnizlemeKur();
    renderPage();

    await dosyaSec([hazirSatir]);

    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(STAFF_MEMBERS_METIN.iceAktar.yukle.kilit.kampus);
    expect(mockedImportStaff).not.toHaveBeenCalledWith('org-1', expect.objectContaining({ dryRun: false }));
  });

  it('kampüs seçilince düğme açılır; önizleme ve yazma çağrıları seçilen kampüsü locationId olarak taşır', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const hazirSatir = hazirOnizlemeKur();
    renderPage();
    const user = userEvent.setup();

    await kampusSec(user, 'Kampüs 2');
    await dosyaSec([hazirSatir]);

    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    expect(screen.queryByText(STAFF_MEMBERS_METIN.iceAktar.yukle.kilit.kampus)).not.toBeInTheDocument();
    expect(mockedImportStaff).toHaveBeenCalledWith('org-1', {
      dryRun: true,
      rows: [hazirSatir.rpc],
      locationId: 'loc-2',
    });

    await user.click(dugme);

    await waitFor(() =>
      expect(mockedImportStaff).toHaveBeenCalledWith('org-1', {
        dryRun: false,
        rows: [hazirSatir.rpc],
        locationId: 'loc-2',
      }),
    );
    expect(await screen.findByText(STAFF_MEMBERS_METIN.iceAktar.sonuc.ozet(1, 0))).toBeInTheDocument();
  });

  it('seçili kampüs (activeLocationId) seçiciyi ön-doldurur: seçime dokunmadan düğme açık, yük o kampüsü taşır', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-2' }));
    const hazirSatir = hazirOnizlemeKur();
    renderPage();

    expect(screen.getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent('Kampüs 2');
    await dosyaSec([hazirSatir]);

    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await waitFor(() =>
      expect(mockedImportStaff).toHaveBeenCalledWith('org-1', {
        dryRun: true,
        rows: [hazirSatir.rpc],
        locationId: 'loc-2',
      }),
    );
  });

  it('kampüs değişince önizleme yeni kampüsle yeniden istenir (kampüs önizleme sorgusunun anahtarındadır)', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-1' }));
    const hazirSatir = hazirOnizlemeKur();
    renderPage();
    const user = userEvent.setup();

    await dosyaSec([hazirSatir]);
    await waitFor(() =>
      expect(mockedImportStaff).toHaveBeenCalledWith('org-1', {
        dryRun: true,
        rows: [hazirSatir.rpc],
        locationId: 'loc-1',
      }),
    );

    await kampusSec(user, 'Kampüs 2');

    await waitFor(() =>
      expect(mockedImportStaff).toHaveBeenCalledWith('org-1', {
        dryRun: true,
        rows: [hazirSatir.rpc],
        locationId: 'loc-2',
      }),
    );
  });

  it('sonuç adımında (adım 3) kampüs seçici çizilmez', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'loc-1' }));
    const hazirSatir = hazirOnizlemeKur();
    renderPage();
    const user = userEvent.setup();

    await dosyaSec([hazirSatir]);
    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.iceAktar.sonuc.ozet(1, 0))).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });
});
