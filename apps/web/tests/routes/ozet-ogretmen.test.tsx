// apps/web/tests/routes/ozet-ogretmen.test.tsx — G30 Faz 6: /ozet/ogretmen.
// Kalıp: attendance-alerts.test.tsx (self-döndüren org/location mock'ları +
// üç durum). `features/classes/api` ve `features/summaries/api` PARTIAL
// mock'lanır (`classKeys`/`summaryKeys` GERÇEK — saf anahtar fabrikaları).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { ClassSummary } from '../../src/features/classes/api';
import type {
  OgretmenKadroSonucu,
  BugunkuYoklamaRow,
  BugunkuRaporRow,
} from '../../src/features/summaries/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn() };
});
vi.mock('../../src/features/summaries/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/summaries/api')>();
  return {
    ...actual,
    fetchOgretmenOzetiKadro: vi.fn(),
    fetchBugunkuYoklama: vi.fn(),
    fetchBugunkuRaporlar: vi.fn(),
    fetchBekleyenMazeretSayisi: vi.fn(),
  };
});
// G109 — "Dışa aktar" menüsünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme
// ve window.print yok); menü ve tanım gerçektir.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchClasses } from '../../src/features/classes/api';
import {
  fetchOgretmenOzetiKadro,
  fetchBugunkuYoklama,
  fetchBugunkuRaporlar,
  fetchBekleyenMazeretSayisi,
} from '../../src/features/summaries/api';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { SEKME_GRUPLARI } from '../../src/components/layout/sekme-katalogu';
import { UI_METIN } from '../../src/components/ui/messages';
import { SUMMARIES_METIN } from '../../src/features/summaries/messages';
import OgretmenOzetiPage from '../../src/routes/ozet/ogretmen';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchKadro = vi.mocked(fetchOgretmenOzetiKadro);
const mockedFetchYoklama = vi.mocked(fetchBugunkuYoklama);
const mockedFetchRaporlar = vi.mocked(fetchBugunkuRaporlar);
const mockedFetchMazeret = vi.mocked(fetchBekleyenMazeretSayisi);

const K = SUMMARIES_METIN.ogretmen;

function membership(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}
function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}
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

function classRow(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'c1',
    name: 'Papatya',
    ageGroup: null,
    capacity: 20,
    academicYear: '2026-2027',
    shift: null,
    colorIndex: 1,
    childCount: 5,
    teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }],
    locationId: 'loc-1',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <OgretmenOzetiPage /> }], { initialEntries: ['/'] });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function dolduDurumKur() {
  mockedFetchClasses.mockResolvedValue([classRow()]);
  const kadro: OgretmenKadroSonucu = { gorevdeSayisi: 3, izinliStaffIds: ['s1'] };
  mockedFetchKadro.mockResolvedValue(kadro);
  const yoklama: BugunkuYoklamaRow[] = [
    { classId: 'c1', status: 'present' },
    { classId: 'c1', status: 'excused' },
    { classId: 'c1', status: 'absent' },
  ];
  mockedFetchYoklama.mockResolvedValue(yoklama);
  const raporlar: BugunkuRaporRow[] = [{ classId: 'c1' }];
  mockedFetchRaporlar.mockResolvedValue(raporlar);
  mockedFetchMazeret.mockResolvedValue(2);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationsValue());
});

describe('OgretmenOzetiPage — üç durum', () => {
  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchClasses.mockReturnValue(new Promise(() => {}));
    mockedFetchKadro.mockReturnValue(new Promise(() => {}));
    mockedFetchYoklama.mockReturnValue(new Promise(() => {}));
    mockedFetchRaporlar.mockReturnValue(new Promise(() => {}));
    mockedFetchMazeret.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: SEKME_GRUPLARI.raporlar.grupEtiket });
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    mockedFetchKadro.mockResolvedValue({ gorevdeSayisi: 0, izinliStaffIds: []});
    mockedFetchYoklama.mockResolvedValue([]);
    mockedFetchRaporlar.mockResolvedValue([]);
    mockedFetchMazeret.mockResolvedValue(0);
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: SUMMARIES_METIN.hata.tekrarDene }, { timeout: 3000 });
    mockedFetchClasses.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(K.bos.baslik)).toBeInTheDocument();
  });

  it('hiç sınıf yoksa (boş okul) EmptyState gösterir', async () => {
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchKadro.mockResolvedValue({ gorevdeSayisi: 0, izinliStaffIds: []});
    mockedFetchYoklama.mockResolvedValue([]);
    mockedFetchRaporlar.mockResolvedValue([]);
    mockedFetchMazeret.mockResolvedValue(0);
    renderPage();
    expect(await screen.findByText(K.bos.baslik)).toBeInTheDocument();
  });
});

describe('OgretmenOzetiPage — dolu içerik', () => {
  it('kadro/rapor/katılım/mazeret stat kartları + ana tablo render edilir', async () => {
    dolduDurumKur();
    renderPage();

    expect(await screen.findByText(K.kadro.ozet(3, 1))).toBeInTheDocument();
    expect(screen.getByText('%100')).toBeInTheDocument(); // rapor oranı (1/1)
    expect(screen.getByText('%33')).toBeInTheDocument(); // katılım (1/3)
    expect(screen.getByText('2')).toBeInTheDocument(); // bekleyen mazeret
    expect(screen.getByText(K.tablo.baslik)).toBeInTheDocument();
    expect(screen.getAllByTestId('ozet-sinif-satiri')).toHaveLength(1);
  });

  it('izinli öğretmenin sınıfı VARSA uyarı satırı gösterir (eşleme personel kimliği staffId ile)', async () => {
    dolduDurumKur();
    renderPage();
    expect(await screen.findByText(K.uyari.metin('Papatya'))).toBeInTheDocument();
  });

  it('izinli öğretmen YOKSA uyarı satırı hiç render edilmez', async () => {
    mockedFetchClasses.mockResolvedValue([classRow()]);
    mockedFetchKadro.mockResolvedValue({ gorevdeSayisi: 3, izinliStaffIds: []});
    mockedFetchYoklama.mockResolvedValue([]);
    mockedFetchRaporlar.mockResolvedValue([]);
    mockedFetchMazeret.mockResolvedValue(0);
    renderPage();
    await screen.findByText(K.tablo.baslik);
    expect(screen.queryByText(/Vekil ataması gerekebilir/)).not.toBeInTheDocument();
  });

  // K-E3 kilidi — ekran açılışta EN ÇOK 5 sorgu tetikler (kart §8 AYNEN).
  it('K-E3: açılışta TAM OLARAK 5 mock fetch fonksiyonu çağrılır', async () => {
    dolduDurumKur();
    renderPage();
    await screen.findByText(K.tablo.baslik);

    const toplamCagri =
      mockedFetchClasses.mock.calls.length +
      mockedFetchKadro.mock.calls.length +
      mockedFetchYoklama.mock.calls.length +
      mockedFetchRaporlar.mock.calls.length +
      mockedFetchMazeret.mock.calls.length;
    expect(toplamCagri).toBeLessThanOrEqual(5);
    expect(toplamCagri).toBe(5);
  });
});

// Y4-8 F11 — rapor "Personel ve Sınıf Özeti" adını taşır (adres ve sözlük anahtarı değişmez);
// açıklama değişmez.
describe('OgretmenOzetiPage — ad (Y4-8 F11)', () => {
  it('sözlükteki rapor adı "Personel ve Sınıf Özeti", açıklama değişmedi; sekme satırında "Personel ve sınıf özeti" görünür', async () => {
    expect(K.baslik).toBe('Personel ve Sınıf Özeti');
    expect(K.aciklama).toBe('Bugünün kadro, katılım ve rapor durumu.');
    dolduDurumKur();
    renderPage();
    await screen.findByText(K.tablo.baslik);
    expect(screen.getByRole('link', { name: 'Personel ve sınıf özeti' })).toBeInTheDocument();
  });
});

describe('OgretmenOzetiPage — kampüs filtresi (G58 3.3/D2a)', () => {
  it('çok kampüslü okulda seçili kampüs 5 fetch fonksiyonuna locationId olarak geçer', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'loc-2' }),
    );
    dolduDurumKur();
    renderPage();

    await screen.findByText(K.tablo.baslik);
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', 'loc-2');
    expect(mockedFetchKadro).toHaveBeenCalledWith('org-1', 'loc-2');
    expect(mockedFetchYoklama).toHaveBeenCalledWith('org-1', 'loc-2');
    expect(mockedFetchRaporlar).toHaveBeenCalledWith('org-1', 'loc-2');
    expect(mockedFetchMazeret).toHaveBeenCalledWith('org-1', 'loc-2');
  });

  it('"Tüm kampüsler" seçiliyken locationId undefined geçer', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'all' }),
    );
    dolduDurumKur();
    renderPage();

    await screen.findByText(K.tablo.baslik);
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', undefined);
    expect(mockedFetchKadro).toHaveBeenCalledWith('org-1', undefined);
    expect(mockedFetchYoklama).toHaveBeenCalledWith('org-1', undefined);
    expect(mockedFetchRaporlar).toHaveBeenCalledWith('org-1', undefined);
    expect(mockedFetchMazeret).toHaveBeenCalledWith('org-1', undefined);
  });
});

// G109 T14 — başlıktaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te, tanımın ayrıntıları tests/features/summaries-disa-aktarim.test.ts'te
// ölçülür; burada rotanın menüyü doğru tanımla bağladığı ve yalnız hazır dalda gösterdiği sınanır.
describe('OgretmenOzetiPage — Dışa aktar menüsü (G109)', () => {
  it('hazır dalda tetik etkindir; Excel öğesi xlsxIndir\'i "personel-ve-sinif-ozeti" dosya adı gövdesi, "Personel ve Sınıf Özeti" belge adı, tablo sütunları ve sınıf satırlarıyla çağırır', async () => {
    dolduDurumKur();
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(K.tablo.baslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(
      expect.objectContaining({ dosyaAdiGovdesi: 'personel-ve-sinif-ozeti', sayfaAdi: 'Personel ve Sınıf Özeti' }),
    );
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    const T = K.tablo.kolonlar;
    expect(arg.satirlar).toHaveLength(1);
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual([T.ogretmen, T.sinif, T.geldi, T.izinli, T.yok, T.gunlukRapor]);
  });

  it('hata dalında tetik YOKTUR', async () => {
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    mockedFetchKadro.mockResolvedValue({ gorevdeSayisi: 0, izinliStaffIds: []});
    mockedFetchYoklama.mockResolvedValue([]);
    mockedFetchRaporlar.mockResolvedValue([]);
    mockedFetchMazeret.mockResolvedValue(0);
    renderPage();

    await screen.findByRole('button', { name: SUMMARIES_METIN.hata.tekrarDene }, { timeout: 3000 });
    expect(screen.queryByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeNull();
  });
});
