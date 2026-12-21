// apps/web/tests/routes/children-import.test.tsx — G64-C Sonnet-B.
// /children/import (Excel'den öğrenci toplu içe aktarma sihirbazı). Asıl
// konu sihirbazın kendi 3 adımı; ayrıştırma/doğrulama (Sonnet-A'nın ayristir.ts/
// dogrula.ts/sablon.ts dosyaları) BAĞIMSIZLIK gereği FABRİKALI (importOriginal
// YOK) taklit edilir — bu route testi A'nın dosyalarına bağımlı DEĞİLDİR.
// Harness kalıbı: children-detail.test.tsx'in dosya başı (QueryClientProvider +
// createMemoryRouter + vi.mock use-organization + children/api importOriginal).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ImportDenemeSonucu, ImportYazmaSonucu } from '@shared/children-import';
import type { HamSatir, OnizlemeSatiri } from '../../src/features/children/import/tipler';

// G85-A — Radix Select'in jsdom'da GEREKTİRDİĞİ Pointer Events polyfill'i
// (kapsam-adimi.test.tsx/nakil-dialog.test.tsx İLE AYNI kalıp) — jsdom bu
// API'leri tanımaz, userEvent.click(trigger) BUNLAR YOKSA fırlar.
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
// G85-A (T4) — kampüs Select'i (nakil-dialog.test.tsx İLE AYNI kalıp).
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, importChildren: vi.fn() };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
// A'nın dosyaları (sablon.ts/ayristir.ts/dogrula.ts) bu görev kartı yazılırken
// diskte OLMAYABİLİR — FABRİKALI mock (importOriginal YOK), bu dosya A'sız da
// koşabilir (görev kartı BAĞIMSIZLIK maddesi). G85-A — dogrula mock'una
// partileriOlustur/guncellenecekSayisi EKLENDİ (görev kartı adım 15); use-
// ice-aktar.ts BUNLARI ARTIK bu modülden import ETMEZ (kendi yerel kopyası
// var — bkz. o dosyanın başındaki GERİYE DÖNÜK UYUMLULUK notu), bu yüzden
// eklenmeseler de bu test dosyası çökmez — yine de görev kartı talimatına
// UYUM için eklendi (zararsız, başka bir tüketici kullanabilir).
vi.mock('../../src/features/children/import/sablon', () => ({
  sablonIndir: vi.fn(),
  sinifReferansMetni: vi.fn(),
  sablonWorkbookOlustur: vi.fn(),
}));
vi.mock('../../src/features/children/import/ayristir', () => ({
  dosyayiAyristir: vi.fn(),
  etiketAnahtari: vi.fn(),
}));
vi.mock('../../src/features/children/import/dogrula', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/import/dogrula')>();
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
import { importChildren } from '../../src/features/children/api';
import { fetchClasses } from '../../src/features/classes/api';
import { dosyayiAyristir } from '../../src/features/children/import/ayristir';
import {
  satirlariDogrula,
  sunucuSonucunuBirlestir,
  ozetHesapla,
  iceAktarKilidi,
} from '../../src/features/children/import/dogrula';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import ChildImportPage from '../../src/routes/children/import';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedImportChildren = vi.mocked(importChildren);
const mockedFetchClasses = vi.mocked(fetchClasses);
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
    teachers: [],
    ...overrides,
  };
}

function hamSatir(index: number): HamSatir {
  return { index, hucreler: { ad: 'Ayşe' } };
}

function onizlemeSatiri(overrides: Partial<OnizlemeSatiri> = {}): OnizlemeSatiri {
  return {
    index: 2,
    ozet: { adSoyad: 'Ayşe Yılmaz', dogumTarihi: '15.03.2021', sinif: 'Lale', veli1: 'Elif Yılmaz', veli2: '' },
    durum: 'hazir',
    hatalar: [],
    rpc: {
      index: 2,
      child: { first_name: 'Ayşe', last_name: 'Yılmaz', birth_date: '2021-03-15', gender: null, class_ref: 'Lale' },
      guardians: [
        { full_name: 'Elif Yılmaz', phone: '05551234567', email: null, relation: 'anne', is_primary: true, is_legal_representative: true },
      ],
    },
    ...overrides,
  };
}

function denemeSonucu(overrides: Partial<ImportDenemeSonucu> = {}): ImportDenemeSonucu {
  return {
    dry_run: true,
    yeni: 1,
    atlanan: 1,
    hatali: 0,
    kota: { limit: 150, aktif: 1, kalan: 149 },
    cok_kampuslu: false,
    satirlar: [],
    ...overrides,
  };
}

// G88-B (K3/K4) — planlı (aidat planı dolu) satır fikstürü: `rpc.child.
// aidat_plani_ref` (sunucuya giden alan) VE `ozet.aidatPlani` (önizleme
// tablosu gösterim değeri) BİRLİKTE doldurulur — dogrula.ts (Sonnet-A) her
// zaman ikisini AYNI ham hücreden aynı anda üretir, use-ice-aktar.ts'in
// (Sonnet-A, Dalga B) `planliSatirVar` türevinin hangisini okuduğu bu route
// testi için görünmez bir uygulama ayrıntısıdır.
function planliSatir(overrides: Partial<OnizlemeSatiri> = {}): OnizlemeSatiri {
  const taban = onizlemeSatiri();
  return onizlemeSatiri({
    ozet: { ...taban.ozet, aidatPlani: 'Aylık Aidat' },
    rpc: taban.rpc && {
      ...taban.rpc,
      child: { ...taban.rpc.child, aidat_plani_ref: 'Aylık Aidat' },
    },
    ...overrides,
  });
}

// G85-A (T4) — nakil-dialog.test.tsx İLE AYNI kalıp. VARSAYILAN (beforeEach)
// TEK kampüs: mevcut 8 test kampüs Select'ini hiç BEKLEMEZ — tek kampüslü
// okulda Select gizlidir, bu yüzden varsayılan onların davranışını DEĞİŞTİRMEZ.
function konum(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: 'loc-1',
    organizationId: 'org-1',
    name: 'Merkez Kampüs',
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
    locations: [konum()],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <ChildImportPage /> },
      { path: '/children', element: <p>Çocuklar Sayfası</p> },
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
// ortak akış.
async function dosyaSeç(satirlar: OnizlemeSatiri[]) {
  mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2), hamSatir(3)] });
  mockedSatirlariDogrula.mockReturnValue(satirlar);
  const user = userEvent.setup();
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(['x'], 'ogrenciler.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  await user.upload(input, file);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchClasses.mockResolvedValue([sinif()]);
  // G85-A (T4) — tek kampüs varsayılanı: mevcut 8 test kampüs Select'ini
  // beklemez (tek kampüslü okulda gizli), bu yüzden onları etkilemez.
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('ChildImportPage — adım 1', () => {
  it('owner rolünde başlık + 3 adımlık patika + "Şablonu indir" düğmesi görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByRole('heading', { name: CHILDREN_METIN.iceAktar.baslik })).toBeInTheDocument();
    const patika = screen.getByRole('list', { name: CHILDREN_METIN.iceAktar.baslik });
    expect(within(patika).getAllByRole('listitem')).toHaveLength(3);
    expect(await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir })).toBeInTheDocument();
  });

  // G64 Dalga D-1 (F-4) — "Şablonu indir" birincil eylem YANLIŞ vurguyu
  // taşıyordu (asıl birincil eylem dosya seçmek); Button'un ikincil (secondary)
  // varyantına düşürülür. Sınıflar cva'sı components/ui/button.tsx'ten SALT
  // OKUNUR alınır.
  it('Şablonu indir düğmesi ikincil varyant', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });
    expect(dugme).toHaveClass('bg-natural-surface-raised');
    expect(dugme).not.toHaveClass('bg-natural-sage');
  });

  it('fetchClasses reddedilince hata kutusu + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    renderPage();

    expect(await screen.findByText(CHILDREN_METIN.hata.aciklama)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CHILDREN_METIN.hata.tekrarDene })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir })).not.toBeInTheDocument();
  });
});

describe('ChildImportPage — adım 2', () => {
  it('dosya seçimi → tablo 2 satır, rozetler "Hazır"/"Zaten kayıtlı", özet hazır=1, "İçe aktar" düğmesi AÇIK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    const kayitliSatir = onizlemeSatiri({ index: 3, durum: 'zaten_kayitli', ozet: { ...onizlemeSatiri().ozet, adSoyad: 'Can Demir' } });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir, kayitliSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 2, hazir: 1, hatali: 0, zatenKayitli: 1 });
    mockedIceAktarKilidi.mockReturnValue(null);
    const { container } = renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir, kayitliSatir]);

    expect(await screen.findByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(screen.getByText('Can Demir')).toBeInTheDocument();
    // "Hazır" hem özet (<dt>) hem rozet (<span>) metni — aynı dize iki YERDE
    // görünür (M.yukle.rozet.hazir === M.yukle.ozet.hazir): rozeti tabloya,
    // özeti <dl>'e DARALTILMIŞ sorguyla tekilleştir.
    const tablo = screen.getByRole('table');
    expect(within(tablo).getByText(CHILDREN_METIN.iceAktar.yukle.rozet.hazir)).toBeInTheDocument();
    expect(within(tablo).getByText(CHILDREN_METIN.iceAktar.yukle.rozet.zatenKayitli)).toBeInTheDocument();

    const ozetListesi = container.querySelector('dl') as HTMLElement;
    const hazirEtiket = within(ozetListesi).getByText(CHILDREN_METIN.iceAktar.yukle.ozet.hazir);
    expect(within(hazirEtiket.closest('div') as HTMLElement).getByText('1')).toBeInTheDocument();

    const dugme = screen.getByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeEnabled();
  });

  it("deneme hatali satır varsa → 'İçe aktar' düğmesi kapalı, role=\"status\" kilit metni görünür", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu({ hatali: 1 }));
    const hatali = onizlemeSatiri({ index: 2, durum: 'hata', hatalar: [{ alan: 'veli1Telefon', kod: 'veliTelefon' }] });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hatali]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 0, hatali: 1, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue('hatali');
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hatali]);

    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(CHILDREN_METIN.iceAktar.yukle.kilit.hatali);
  });

  it("dosya boşsa (ayristir 'hata/bos') → UyariKutusu metni dosyaHatalari.bos gösterir", async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'hata', kod: 'bos' });
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    const user = userEvent.setup();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['x'], 'bos.xlsx');
    await user.upload(input, file);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.dosyaHatalari.bos)).toBeInTheDocument();
    expect(mockedSatirlariDogrula).not.toHaveBeenCalled();
    expect(mockedImportChildren).not.toHaveBeenCalled();
  });

  // G64 Dalga D-1 (F-1) — önizlemedeyken yanlış dosya seçildiyse baştan
  // (Adım 1'e dönmeden) düzeltilebilmeli: eylem çubuğunda "Yeni dosya yükle"
  // tetikleyicisi, seçilen ikinci dosya önizlemeyi (durum.satirlar) YENİDEN
  // ayrıştırıp doğrular — dosyaSec kendi başına sıfırlayıp işler (hook
  // değişikliği gerekmez, bkz. görev kartı arayüzler notu).
  it('adım 2 önizlemede Yeni dosya yükle düğmesi var ve yeni dosya seçilince tablo yenilenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const ilkSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([ilkSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([ilkSatir]);
    expect(await screen.findByText('Ayşe Yılmaz')).toBeInTheDocument();

    const yeniDosyaDugmesi = screen.getByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.yeniDosya });
    expect(yeniDosyaDugmesi).toBeInTheDocument();

    const yeniSatir = onizlemeSatiri({
      index: 2,
      durum: 'hazir',
      ozet: { ...onizlemeSatiri().ozet, adSoyad: 'Zeynep Kaya' },
    });
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2)] });
    mockedSatirlariDogrula.mockReturnValue([yeniSatir]);
    mockedSunucuSonucunuBirlestir.mockReturnValue([yeniSatir]);

    const user = userEvent.setup();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const ikinciDosya = new File(['y'], 'ogrenciler2.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await user.upload(input, ikinciDosya);

    expect(mockedDosyayiAyristir).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Zeynep Kaya')).toBeInTheDocument();
  });

  // G64 Dalga D-1 (F-5) — hata/uyarı satırlarının içeriği geniş tabloda yatay
  // kaydırıldığında görünür KALMALI: `colSpan` hücresinin içeriği sticky
  // sarmalayıcıya alınır (`<td>`'nin kendi sınıfları DEĞİŞMEZ). G88-B —
  // Servis/Aidat Planı sütunları eklendiğinden colSpan 7→9 (onizleme-
  // tablosu.tsx:sutunSayisi).
  it('hata satırı hücresinin içeriği sticky sarmalayıcıda', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu({ hatali: 1 }));
    const hatali = onizlemeSatiri({
      index: 2,
      durum: 'hata',
      hatalar: [{ alan: 'veli1Telefon', kod: 'veliTelefon' }],
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hatali]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 0, hatali: 1, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue('hatali');
    const { container } = renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hatali]);
    await screen.findByRole('status');

    const sarmalayici = container.querySelector('td[colspan="9"] > div');
    expect(sarmalayici).toHaveClass('sticky', 'left-0', 'max-w-xs', 'md:max-w-none');
  });
});

describe('ChildImportPage — adım 3 (yazma)', () => {
  it('yazma başarılı olunca sonuç metni sonuc.ozet(1,1) görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedImportChildren.mockImplementation((payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      const yazma: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 1 };
      return Promise.resolve(yazma);
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    const user = userEvent.setup();
    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.sonuc.ozet(1, 1))).toBeInTheDocument();
  });
});

// G85-A (Sonnet-B) — T1 güncelle onay kutusu, T4 kampüs Select, T2 CSV, T3
// partili önizleme/yazma. Mevcut fabrikalı mock kalıbı (importOriginal YOK)
// AYNEN korunur.
describe('ChildImportPage — G85-A güncelle onay kutusu', () => {
  it('checkbox işaretlenince ikinci importChildren çağrısı guncelle:true taşır ve tabloda "Güncellenecek" rozeti görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // DİKKAT — `mockResolvedValue(denemeSonucu())` YERİNE `mockImplementation`:
    // `mockResolvedValue` `denemeSonucu()`yu BİR KEZ çağırıp AYNI nesne
    // referansını HER çağrıda döner; merge useEffect'i (use-ice-aktar.ts)
    // `onceki.deneme === denemeQuery.data` referans eşitliğiyle korunuyor —
    // aynı referans ikinci dry_run'da da dönerse effect'in gövdesi (ve
    // dolayısıyla sunucuSonucunuBirlestir çağrısı) HİÇ ÇALIŞMAZ (ampirik
    // bulgu — bu satırın YOKLUĞUNDA test "Hazır" rozetinde TAKILI kalıyordu).
    mockedImportChildren.mockImplementation(() => Promise.resolve(denemeSonucu()));
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    const guncellenecekSatir = onizlemeSatiri({ index: 2, durum: 'guncellenecek' });
    let birlesimSayaci = 0;
    mockedSunucuSonucunuBirlestir.mockImplementation(() => {
      birlesimSayaci += 1;
      return birlesimSayaci === 1 ? [hazirSatir] : [guncellenecekSatir];
    });
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    await screen.findByText('Ayşe Yılmaz');
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(1));

    const user = userEvent.setup();
    const checkbox = screen.getByRole('checkbox', { name: CHILDREN_METIN.iceAktar.guncelle.etiket });
    await user.click(checkbox);

    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(2));
    const ikinciCagri = mockedImportChildren.mock.calls[1][0];
    expect(ikinciCagri).toMatchObject({ guncelle: true });

    const tablo = await screen.findByRole('table');
    expect(await within(tablo).findByText(CHILDREN_METIN.iceAktar.yukle.rozet.guncellenecek)).toBeInTheDocument();
  });
});

describe('ChildImportPage — G85-A kampüs seçimi', () => {
  it('çok kampüste kampüs Select render edilir ve seçim locationId olarak importChildren\'a geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [konum({ id: 'loc-1', name: 'Merkez Kampüs' }), konum({ id: 'loc-2', name: 'Şube Kampüs' })],
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    await screen.findByText('Ayşe Yılmaz');
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(1));

    const secici = screen.getByRole('combobox', { name: CHILDREN_METIN.iceAktar.kampusSecimi.etiket });
    const user = userEvent.setup();
    await user.click(secici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Şube Kampüs' }));

    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(2));
    const ikinciCagri = mockedImportChildren.mock.calls[1][0];
    expect(ikinciCagri).toMatchObject({ locationId: 'loc-2' });
  });

  it('tek kampüste kampüs Select render EDİLMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // beforeEach zaten TEK kampüs varsayılanını kurar (locationValue()).
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    await screen.findByText('Ayşe Yılmaz');

    expect(
      screen.queryByRole('combobox', { name: CHILDREN_METIN.iceAktar.kampusSecimi.etiket }),
    ).not.toBeInTheDocument();
  });
});

describe('ChildImportPage — G85-A CSV kabulü', () => {
  it('.csv dosyası seçilince dosyayiAyristir(file, 2000) ile çağrılır ve önizleme render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2)] });
    mockedSatirlariDogrula.mockReturnValue([hazirSatir]);
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    const user = userEvent.setup();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const csvDosya = new File(['ad;soyad\nAyşe;Yılmaz\n'], 'ogrenciler.csv', { type: 'text/csv' });
    await user.upload(input, csvDosya);

    expect(mockedDosyayiAyristir).toHaveBeenCalledWith(csvDosya, 2000);
    expect(await screen.findByText('Ayşe Yılmaz')).toBeInTheDocument();
  });
});

describe('ChildImportPage — G85-A partili dosya (500 üstü)', () => {
  it('1 200 satırlık mock dosya → 3 parti (500+500+200), 3 dry_run çağrısı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const cokSatirli: OnizlemeSatiri[] = Array.from({ length: 1200 }, (_, i) =>
      onizlemeSatiri({ index: i + 2, durum: 'hazir' }),
    );
    mockedDosyayiAyristir.mockResolvedValue({
      tur: 'ok',
      satirlar: cokSatirli.map((s) => hamSatir(s.index)),
    });
    mockedSatirlariDogrula.mockReturnValue(cokSatirli);
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    mockedOzetHesapla.mockReturnValue({ toplam: 1200, hazir: 1200, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç(cokSatirli);

    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(3));
    const satirSayilari = mockedImportChildren.mock.calls.map((c) => (c[0] as { rows: unknown[] }).rows.length);
    expect(satirSayilari).toEqual([500, 500, 200]);
  });

  it('yazmada 2. parti hata verince sonuç adımında "kalan yüklenmedi" görünür ve 3. parti hiç çağrılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const cokSatirli: OnizlemeSatiri[] = Array.from({ length: 1200 }, (_, i) =>
      onizlemeSatiri({ index: i + 2, durum: 'hazir' }),
    );
    mockedDosyayiAyristir.mockResolvedValue({
      tur: 'ok',
      satirlar: cokSatirli.map((s) => hamSatir(s.index)),
    });
    mockedSatirlariDogrula.mockReturnValue(cokSatirli);
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    mockedOzetHesapla.mockReturnValue({ toplam: 1200, hazir: 1200, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);

    let yazmaCagriSayisi = 0;
    mockedImportChildren.mockImplementation((payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      yazmaCagriSayisi += 1;
      if (yazmaCagriSayisi === 2) return Promise.reject(new Error('gecersiz_girdi'));
      const yazma: ImportYazmaSonucu = { dry_run: false, eklenen: 500, atlanan: 0 };
      return Promise.resolve(yazma);
    });

    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });
    await dosyaSeç(cokSatirli);

    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    const user = userEvent.setup();
    await user.click(dugme);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.parti.kalanYuklenmedi)).toBeInTheDocument();
    expect(yazmaCagriSayisi).toBe(2);
  });
});

// G88-B (Sonnet-B) — K3 aidat vade alanı (DatePicker + özellik kapalı
// uyarısı + fatura özeti) + kilit "aidat_vade_gerekli". Mevcut fabrikalı
// mock kalıbı (importOriginal YOK) AYNEN korunur — hook (use-ice-aktar.ts,
// Sonnet-A/Dalga B) BURADA MOCK'LANMAZ, yalnız onun bağımlılıkları (dogrula,
// api) mocklanır; `planliSatirVar` gerçek hook türevidir.
describe('ChildImportPage — G88-B aidat vade alanı', () => {
  it('planlı satır VE aidat özelliği açıkken "İlk vade tarihi" alanı + fatura özeti görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu({ aidat_fatura: 1, aidat_ozellik_kapali: false }));
    const satir = planliSatir({ durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([satir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([satir]);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.aidatVade.etiket)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.iceAktar.yukle.faturaOzeti(1))).toBeInTheDocument();
  });

  it('NEGATİF: planlı satır yokken "İlk vade tarihi" alanı GÖRÜNMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    const satir = onizlemeSatiri({ durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([satir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([satir]);
    await screen.findByText('Ayşe Yılmaz');

    expect(screen.queryByText(CHILDREN_METIN.iceAktar.aidatVade.etiket)).not.toBeInTheDocument();
  });

  it('aidat_ozellik_kapali=true iken uyarı görünür VE vade alanı GÖRÜNMEZ (planlı satır olsa bile)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu({ aidat_ozellik_kapali: true }));
    const satir = planliSatir({ durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([satir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([satir]);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.aidatOzellikKapali)).toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.iceAktar.aidatVade.etiket)).not.toBeInTheDocument();
  });

  it('kilit "aidat_vade_gerekli" iken İçe aktar düğmesi disabled + role="status" kilit metni', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedImportChildren.mockResolvedValue(denemeSonucu({ aidat_fatura: 1 }));
    const satir = planliSatir({ durum: 'hazir' });
    mockedSunucuSonucunuBirlestir.mockReturnValue([satir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue('aidat_vade_gerekli');
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([satir]);

    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    expect(dugme).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(CHILDREN_METIN.iceAktar.yukle.kilit.aidat_vade_gerekli);
  });
});

// G88-B (Sonnet-B) — K4 sonuç adımı: fatura/servis sayıları. Y4-9c — davet bölümü
// kalktı; Y5-1'de sunucunun `veliler` listesi de kalktı (metinler sözlükten
// silindiği için sabit dizeyle ölçülür).
describe('ChildImportPage — G88-B sonuç adımı: fatura/servis', () => {
  it('yazma sonucunda öğrenci/fatura/servis sayıları görünür; davet bölümü YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedImportChildren.mockImplementation((payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      const yazma: ImportYazmaSonucu = {
        dry_run: false,
        eklenen: 1,
        atlanan: 0,
        fatura_uretilen: 1,
        servis_atanan: 1,
      };
      return Promise.resolve(yazma);
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    const user = userEvent.setup();
    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.sonuc.faturaUretilen(1))).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.iceAktar.sonuc.servisAtanan(1))).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.iceAktar.sonuc.ozet(1, 0))).toBeInTheDocument();
    expect(screen.queryByText(/davet|portal/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bağlantıları üret' })).not.toBeInTheDocument();
  });

  it('fatura_uretilen/servis_atanan olmayan (0) yazmalarda o satırlar GÖRÜNMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const hazirSatir = onizlemeSatiri({ index: 2, durum: 'hazir' });
    mockedImportChildren.mockImplementation((payload) => {
      if (payload.dryRun) return Promise.resolve(denemeSonucu());
      const yazma: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
      return Promise.resolve(yazma);
    });
    mockedSunucuSonucunuBirlestir.mockReturnValue([hazirSatir]);
    mockedOzetHesapla.mockReturnValue({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue(null);
    renderPage();
    await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.sablon.indir });

    await dosyaSeç([hazirSatir]);
    const user = userEvent.setup();
    const dugme = await screen.findByRole('button', { name: CHILDREN_METIN.iceAktar.yukle.iceAktar });
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);

    expect(await screen.findByText(CHILDREN_METIN.iceAktar.sonuc.ozet(1, 0))).toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.iceAktar.sonuc.faturaUretilen(1))).not.toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.iceAktar.sonuc.servisAtanan(1))).not.toBeInTheDocument();
  });
});
