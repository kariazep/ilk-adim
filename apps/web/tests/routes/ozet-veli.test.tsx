// apps/web/tests/routes/ozet-veli.test.tsx — G30 Faz 6: /ozet/veli. Kalıp:
// ozet-ogretmen.test.tsx (self-döndüren org/location mock'ları + üç durum).
// `features/summaries/api` PARTIAL mock'lanır (`summaryKeys` GERÇEK). Y4-4: dekont kuyruğu
// sorgusu ve "Son Dekontlar" bloğu kalktı; `features/fees/api` mock'u da kalktı. Y4-5a: okuma /
// mesaj sorgusu, "Günlük Akış Okuma Oranı" kartı ve "Veli Etkileşimi" bloğu kalktı.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { VeliOzetiKayitSonucu, VeliFinansalRizaSonucu } from '../../src/features/summaries/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/summaries/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/summaries/api')>();
  return {
    ...actual,
    fetchVeliOzetiKayit: vi.fn(),
    fetchVeliOzetiFinansalVeRiza: vi.fn(),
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
import { fetchVeliOzetiKayit, fetchVeliOzetiFinansalVeRiza } from '../../src/features/summaries/api';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { SEKME_GRUPLARI } from '../../src/components/layout/sekme-katalogu';
import { UI_METIN } from '../../src/components/ui/messages';
import { SUMMARIES_METIN } from '../../src/features/summaries/messages';
import VeliOzetiPage from '../../src/routes/ozet/veli';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchKayit = vi.mocked(fetchVeliOzetiKayit);
const mockedFetchFinansalRiza = vi.mocked(fetchVeliOzetiFinansalVeRiza);

const K = SUMMARIES_METIN.veli;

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

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <VeliOzetiPage /> }], { initialEntries: ['/'] });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function dolduDurumKur() {
  const kayit: VeliOzetiKayitSonucu = {
    guardians: [{ id: 'g1', fullName: 'Veli Bir' }],
  };
  mockedFetchKayit.mockResolvedValue(kayit);
  const finansalRiza: VeliFinansalRizaSonucu = {
    cocukVeliBaglantilari: [{ childId: 'ch1', guardianId: 'g1' }],
    cocuklar: [{ id: 'ch1', classId: 'c1', photoConsent: false }],
    faturalar: [{ childId: 'ch1', status: 'overdue' }],
  };
  mockedFetchFinansalRiza.mockResolvedValue(finansalRiza);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationsValue());
});

describe('VeliOzetiPage — üç durum', () => {
  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchKayit.mockReturnValue(new Promise(() => {}));
    mockedFetchFinansalRiza.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: SEKME_GRUPLARI.raporlar.grupEtiket });
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchKayit.mockRejectedValue(new Error('boom'));
    mockedFetchFinansalRiza.mockResolvedValue({ cocukVeliBaglantilari: [], cocuklar: [], faturalar: [] });
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: SUMMARIES_METIN.hata.tekrarDene }, { timeout: 3000 });
    mockedFetchKayit.mockResolvedValue({ guardians: [] });
    await user.click(tekrarDene);

    expect(await screen.findByText(K.bos.baslik)).toBeInTheDocument();
  });

  it('hiç veli yoksa (boş okul) EmptyState gösterir', async () => {
    mockedFetchKayit.mockResolvedValue({ guardians: [] });
    mockedFetchFinansalRiza.mockResolvedValue({ cocukVeliBaglantilari: [], cocuklar: [], faturalar: [] });
    renderPage();
    expect(await screen.findByText(K.bos.baslik)).toBeInTheDocument();
  });
});

describe('VeliOzetiPage — dolu içerik', () => {
  // Y4-4 (F6) — "Son Dekontlar" bloğu kalktı. Y4-5a (F4) — "Günlük Akış Okuma Oranı" kartı ve
  // "Veli Etkileşimi" bloğu kalktı: dört stat → üç stat, etkileşim bloğu yok.
  it('üç stat + ilgi gerektiren veliler render edilir; okuma oranı, etkileşim ve Son Dekontlar yok', async () => {
    dolduDurumKur();
    renderPage();

    expect(await screen.findByText(K.kayit.ozet(1))).toBeInTheDocument();
    expect(screen.getByText(K.kvkk.baslik)).toBeInTheDocument();
    expect(screen.getByText(K.aidat.baslik)).toBeInTheDocument();
    expect(screen.getByText('Veli Bir')).toBeInTheDocument();
    expect(screen.queryByText('Günlük Akış Okuma Oranı')).not.toBeInTheDocument();
    expect(screen.queryByText('Veli Etkileşimi')).not.toBeInTheDocument();
    expect(screen.queryByText('Son Dekontlar')).not.toBeInTheDocument();
  });

  it('K-E2 (BAĞLAYICI): ölçüt metni ekranda render edilir', async () => {
    dolduDurumKur();
    renderPage();
    expect(await screen.findByText(K.ilgiGerektiren.olcut)).toBeInTheDocument();
  });

  it('K-E2: ikili ölçütün TAMAMINI karşılayan veli iki sebep rozetiyle listelenir', async () => {
    dolduDurumKur();
    renderPage();

    await screen.findByText('Veli Bir');
    expect(screen.getByText(K.ilgiGerektiren.sebep.geciken_aidat)).toBeInTheDocument();
    expect(screen.getByText(K.ilgiGerektiren.sebep.kvkk_bekliyor)).toBeInTheDocument();
    expect(screen.getAllByTestId('ilgi-gerektiren-satiri')).toHaveLength(1);
  });

  it('K-E2: hiçbir ölçüt geçerli değilse "ilgi gerektiren veli yok" gösterir', async () => {
    mockedFetchKayit.mockResolvedValue({ guardians: [{ id: 'g1', fullName: 'Veli Bir' }] });
    mockedFetchFinansalRiza.mockResolvedValue({
      cocukVeliBaglantilari: [{ childId: 'ch1', guardianId: 'g1' }],
      cocuklar: [{ id: 'ch1', classId: 'c1', photoConsent: true }],
      faturalar: [{ childId: 'ch1', status: 'paid' }],
    });
    renderPage();
    expect(await screen.findByText(K.ilgiGerektiren.bos)).toBeInTheDocument();
  });

  // K-E1 (BAĞLAYICI) — dürüstlük kilidi: "rapor görüntüleme" ifadesi HİÇ GEÇMEZ.
  it('K-E1: "rapor görüntüleme" ifadesi ekranda HİÇ geçmez', async () => {
    dolduDurumKur();
    const { container } = renderPage();
    await screen.findByText(K.ilgiGerektiren.baslik);
    expect(container.textContent?.toLowerCase().includes('rapor görüntüleme')).toBe(false);
  });

  // K-E3 kilidi — ekran açılışta EN ÇOK 5 sorgu tetikler (kart §8 AYNEN). Y4-4: dekont kuyruğu
  // sorgusu kalktı, 4 → 3. Y4-5a: okuma / mesaj sorgusu kalktı, 3 → 2.
  it('K-E3: açılışta EN ÇOK 5 mock fetch fonksiyonu çağrılır', async () => {
    dolduDurumKur();
    renderPage();
    await screen.findByText(K.ilgiGerektiren.baslik);

    const toplamCagri = mockedFetchKayit.mock.calls.length + mockedFetchFinansalRiza.mock.calls.length;
    expect(toplamCagri).toBeLessThanOrEqual(5);
    expect(toplamCagri).toBe(2);
  });
});

describe('VeliOzetiPage — kampüs filtresi (G58 3.3/D2a)', () => {
  function kurGuardianlariIki() {
    mockedFetchKayit.mockResolvedValue({
      guardians: [
        { id: 'g1', fullName: 'Veli Bir' },
        { id: 'g2', fullName: 'Veli İki' },
      ],
    });
    mockedFetchFinansalRiza.mockResolvedValue({
      cocukVeliBaglantilari: [{ childId: 'c1', guardianId: 'g1' }],
      cocuklar: [],
      faturalar: [],
    });
  }

  // Y4-8 F11 — davet sayısı ve "okul geneli" dipnotu kalktı: kampüs seçiliyken de sayfada
  // "davet" sözcüğü geçmez.
  it('kampüs seçiliyken veli sayısı yalnız bağlantılı velileri sayar; davet dipnotu yok', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'loc-1' }),
    );
    kurGuardianlariIki();
    const { container } = renderPage();

    expect(await screen.findByText(K.kayit.ozet(1))).toBeInTheDocument();
    expect(container.textContent?.toLocaleLowerCase('tr')).not.toContain('davet');
  });

  // G58 D4/D6 — bağsız veli (g2, hiçbir aktif çocuğa bağlı değil) org geneli
  // çağrıda bile SAYILMAZ — `aktifCocugaBagliVeliler` HER DURUMDA daraltır.
  it('"Tüm kampüsler"de bağsız veli SAYILMAZ (yalnız bağlı 1 veli)', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'all' }),
    );
    kurGuardianlariIki();
    renderPage();

    expect(await screen.findByText(K.kayit.ozet(1))).toBeInTheDocument();
  });
});

// Y4-8 F11 — rapor "Veli ve Aidat Takibi" adını ve yeni açıklamayı taşır; "Kayıtlı veli" kartı
// yalnız veli sayısını yazar; sayfada "davet" sözcüğü geçmez.
describe('VeliOzetiPage — ad ve davetsiz kart (Y4-8 F11)', () => {
  it('sözlükteki ad "Veli ve Aidat Takibi", açıklama yeni; sekme satırında "Veli ve aidat takibi" görünür', async () => {
    expect(K.baslik).toBe('Veli ve Aidat Takibi');
    expect(K.aciklama).toBe('Cari dönemin KVKK onayı ve aidat durumu.');
    dolduDurumKur();
    renderPage();
    expect(await screen.findByText('Cari dönemin KVKK onayı ve aidat durumu.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Veli ve aidat takibi' })).toBeInTheDocument();
  });

  it('"Kayıtlı Veli" kartı yalnız veli sayısını yazar ("1 veli"); sayfada "davet" sözcüğü geçmez', async () => {
    dolduDurumKur();
    const { container } = renderPage();
    expect(await screen.findByText('1 veli')).toBeInTheDocument();
    expect(container.textContent?.toLocaleLowerCase('tr')).not.toContain('davet');
  });
});

// G109 T15 — başlıktaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te, tanımın ayrıntıları tests/features/summaries-disa-aktarim.test.ts'te
// ölçülür; burada rotanın menüyü ekrandaki sayılarla doğru bağladığı sınanır.
describe('VeliOzetiPage — Dışa aktar menüsü (G109)', () => {
  it('hazır dalda tetik etkindir; Excel öğesi xlsxIndir\'i "veli-ve-aidat-takibi" dosya adı gövdesi, "Veli ve Aidat Takibi" sayfa adı ve üç ölçüt satırıyla çağırır; kampüs seçiliyken de davet satırı yoktur', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({ locations: [loc('loc-1'), loc('loc-2')], activeLocationId: 'loc-1' }),
    );
    dolduDurumKur();
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(K.kayit.ozet(1));
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(
      expect.objectContaining({ dosyaAdiGovdesi: 'veli-ve-aidat-takibi', sayfaAdi: 'Veli ve Aidat Takibi' }),
    );
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    // Y4-4 — "Bekleyen dekont" satırı kalktı: 6 → 5. Y4-5a — okuma oranı satırı kalktı: 5 → 4.
    // Y4-8 F11 — davet satırı kalktı: 4 → 3.
    expect(arg.satirlar).toHaveLength(3);
    expect(arg.satirlar).toEqual([
      { olcut: 'Kayıtlı veli', deger: '1' },
      { olcut: 'Fotoğraf izni bekleyen', deger: '1' },
      { olcut: 'Aidatı güncel oranı', deger: '%0' },
    ]);
  });
});
