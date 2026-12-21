// apps/web/tests/routes/announcements-index.test.tsx
// /announcements (Aşama 10 Görev 9) — duyuru listesi. Üç durum (§10.3):
// yükleniyor/boş/hata. api katmanı children-list.test.tsx/
// classes-detail.test.tsx kalıbıyla (importOriginal) kısmen mock'lanır:
// fetchAnnouncements/deleteAnnouncement sahtelenir,
// announcementKeys/mapAnnouncementError GERÇEK kalır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { AnnouncementRow } from '../../src/features/announcements/api';

// Görev 13 — Pano'nun hedef-filtresi (yeni) Radix Select kullanır; classes-
// detail.test.tsx/announcements-new.test.tsx'teki AYNI dosya-yerel jsdom
// pointer-capture/scrollIntoView polyfilleri.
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
vi.mock('../../src/features/announcements/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/announcements/api')>();
  return {
    ...actual,
    fetchAnnouncements: vi.fn(),
    deleteAnnouncement: vi.fn(),
    // G93-E (Görev B1b) — createMutation onSuccess artık `replace: true`
    // navigasyonu doğrulayan testte gerekli.
    createAnnouncement: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchAnnouncements,
  deleteAnnouncement,
  createAnnouncement,
  announcementKeys,
} from '../../src/features/announcements/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { ANNOUNCEMENTS_METIN } from '../../src/features/announcements/messages';
import AnnouncementsPage from '../../src/routes/announcements';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchAnnouncements = vi.mocked(fetchAnnouncements);
const mockedDeleteAnnouncement = vi.mocked(deleteAnnouncement);
const mockedCreateAnnouncement = vi.mocked(createAnnouncement);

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

function duyuru(overrides: Partial<AnnouncementRow> = {}): AnnouncementRow {
  return {
    id: 'a-1',
    title: 'Veli Toplantısı',
    body: 'Cuma günü saat 17:00\'de veli toplantımız var.',
    audience: 'all',
    classIds: [],
    publishedAt: '2026-07-20T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AnnouncementsPage /> },
      { path: '/announcements/new', element: <p>Yeni Duyuru Sayfası</p> },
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
  // classes-list.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('AnnouncementsPage — hedef kitle', () => {
  it('owner rolünde staff hedefli duyuru da GÖRÜNÜR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'Herkese Duyuru', audience: 'all' }),
      duyuru({ id: 'a-2', title: 'Personele Özel', audience: 'staff' }),
    ]);
    renderPage();

    expect(await screen.findByText('Herkese Duyuru')).toBeInTheDocument();
    expect(await screen.findByText('Personele Özel')).toBeInTheDocument();
  });
});

describe('AnnouncementsPage — kart içeriği', () => {
  it('başlık/gövde/tarih (dd.MM.yyyy) + hedef rozeti render edilir; rozet semantic tone TAŞIMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ title: 'Veli Toplantısı', body: "Cuma günü saat 17:00'de veli toplantımız var.", audience: 'classes', publishedAt: '2026-07-20T10:00:00.000Z' }),
    ]);
    renderPage();

    expect(await screen.findByText('Veli Toplantısı')).toBeInTheDocument();
    expect(screen.getByText("Cuma günü saat 17:00'de veli toplantımız var.")).toBeInTheDocument();
    expect(screen.getByText('20.07.2026')).toBeInTheDocument();
    const rozet = screen.getByText(ANNOUNCEMENTS_METIN.hedef.classes);
    expect(rozet.className).not.toMatch(/text-semantic-/);
  });

  // G113 T8 — 320 px yatay taşma devri: satırın eylem grubu (hedef rozeti + İncele + Sil) tek
  // satıra sığmazsa alta SARAR. Grup, İncele düğmesinin doğrudan ebeveynidir.
  it('G113 T8 — satırın eylem grubu (rozet + İncele + Sil) flex-wrap taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();

    const incele = await screen.findByRole('button', { name: ANNOUNCEMENTS_METIN.panoKart.incele });
    const eylemGrubu = incele.parentElement as HTMLElement;
    expect(within(eylemGrubu).getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.silSatir })).toBeInTheDocument();
    expect(eylemGrubu.className.split(/\s+/)).toContain('flex-wrap');
  });
});

describe('AnnouncementsPage — silme görünürlüğü + akış', () => {
  it('owner BAŞKASININ oluşturduğu satırda da Sil GÖRÜR — satır yazar alanı taşımaz (kilit testi — A10 devri)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'Başkasının Duyurusu' }),
    ]);
    renderPage();

    await screen.findByText('Başkasının Duyurusu');
    expect(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.silSatir })).toBeInTheDocument();
  });

  it('"Duyuruyu Sil" → onay → deleteAnnouncement çağrılır + announcementKeys.list invalidate edilir (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ id: 'a-1', title: 'Veli Toplantısı' })]);
    mockedDeleteAnnouncement.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Veli Toplantısı');
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.silSatir }));

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sil.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.sil.onayla }));

    await waitFor(() => expect(mockedDeleteAnnouncement).toHaveBeenCalledWith('org-1', 'a-1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: announcementKeys.list('org-1') });
  });
});

describe('AnnouncementsPage — yükleniyor/hata/boş', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: ANNOUNCEMENTS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    await user.click(tekrarDene);

    await screen.findByText('Veli Toplantısı');
  });

  it('duyuru yoksa boş durum + owner\'da "Yeni Duyuru" eylemi gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.yeniDuyuru })).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Görev 13 — İlkadım şablonu: sekme çubuğu (Pano/Oluştur/İncele; Y4-5a'dan
// beri yalnız bu üçü), istatistik şeridi, arama + hedef
// filtresi, İncele/Yazdır akışı. "Yeni Duyuru" artık `navigate` DEĞİL,
// EKRAN-İÇİ sekme değişimi (brief AYNEN "URL değişmez, İlkadım gibi") —
// bu yüzden aşağıdaki testler `createMemoryRouter`'ın '/' yolunda KALINDIĞINI
// (route stub'a hiç düşülmediğini) doğrulayarak eski davranıştan BİLEREK
// ayrışır.
// ═══════════════════════════════════════════════════════════════════════

// calendar.test.tsx'teki (Görev 11) AYNI kalıp: Stat komponenti label+value'yu
// AYNI CardContent altında iki kardeş <p> olarak render eder.
function statDegeri(etiket: string): string | null {
  const grid = screen.getByTestId('duyuru-istatistik');
  const etiketEl = within(grid).getByText(etiket);
  return etiketEl.nextElementSibling?.textContent ?? null;
}

describe('AnnouncementsPage — sekme çubuğu', () => {
  // Y4-5a (F1) — Analitik ve Toplu İletişim sekmeleri kalktı: 5 → 3 sekme.
  it('3 sekme render eder (Pano/Oluştur/İncele), Pano varsayılan aktif', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();
    await screen.findByText('Veli Toplantısı');

    const cubuk = screen.getByRole('tablist');
    const sekmeler = within(cubuk).getAllByRole('tab');
    expect(sekmeler.map((s) => s.textContent)).toEqual([
      ANNOUNCEMENTS_METIN.sekmeler.pano,
      ANNOUNCEMENTS_METIN.sekmeler.olustur,
      ANNOUNCEMENTS_METIN.sekmeler.incele,
    ]);
    expect(within(cubuk).getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.pano })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  // G93-B-2 (C1) — SekmeCubugu'nun hemen altındaki içerik sarmalayıcısı artık
  // `sekmePanelOzellikleri('duyuru', sekme)` yayar: role=tabpanel + aria-
  // labelledby seçili tab'ın id'sine işaret eder, tab'ın aria-controls'u da
  // panelin KENDİSİNE (document.getElementById) çözülür.
  it('G93-B-2 — panel sarmalayıcısı role=tabpanel + aria-labelledby taşır (Pano varsayılan)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();
    await screen.findByText('Veli Toplantısı');

    const cubuk = screen.getByRole('tablist');
    const secili = within(cubuk).getByRole('tab', { selected: true });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', secili.id);
    expect(document.getElementById(secili.getAttribute('aria-controls')!)).toBe(panel);
  });

  // G93-E (Görev B1b) — eski test adı "URL DEĞİŞTİRMEDEN…" G93-B-2'den beri
  // yanlış: sekme artık `?sekme=olustur` arama parametresine yazılır (ekran-
  // içi state DEĞİL); iddialar AYNEN (route stub'a düşülmediği doğrulanır).
  it('"Yeni Duyuru" Oluştur sekmesini ?sekme=olustur ile açar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.yeniDuyuru }));

    expect(
      await screen.findByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }),
    ).toBeInTheDocument();
    // Route stub'a DÜŞÜLMEDİĞİNİ doğrular — eski davranış (navigate) burada
    // kalıcı olarak TERK EDİLDİ.
    expect(screen.queryByText('Yeni Duyuru Sayfası')).not.toBeInTheDocument();
  });

});

describe('AnnouncementsPage — istatistik şeridi (Görev 13)', () => {
  it('toplam/bu ay/hedef-genel/hedef-sınıf sayımlarını doğru hesaplar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const buAyIso = new Date().toISOString();
    const gecenYilIso = '2020-01-15T10:00:00.000Z';
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'Bir', audience: 'all', publishedAt: buAyIso }),
      duyuru({ id: 'a-2', title: 'İki', audience: 'all', publishedAt: buAyIso }),
      duyuru({ id: 'a-3', title: 'Üç', audience: 'classes', publishedAt: gecenYilIso }),
      duyuru({ id: 'a-4', title: 'Dört', audience: 'staff', publishedAt: gecenYilIso }),
    ]);
    renderPage();

    await screen.findByTestId('duyuru-istatistik');
    expect(statDegeri(ANNOUNCEMENTS_METIN.istatistik.toplam)).toBe('4');
    expect(statDegeri(ANNOUNCEMENTS_METIN.istatistik.buAy)).toBe('2');
    expect(statDegeri(ANNOUNCEMENTS_METIN.istatistik.hedefGenel)).toBe('2');
    expect(statDegeri(ANNOUNCEMENTS_METIN.istatistik.hedefSinif)).toBe('1');
  });
});

describe('AnnouncementsPage — arama + hedef filtresi (Görev 13)', () => {
  it('arama kutusu başlık/içerikte Türkçe-duyarlı alt-dize eşleştirir (i/İ)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'İzin Formu Duyurusu', body: 'Gezi izin formları.' }),
      duyuru({ id: 'a-2', title: 'Aidat Hatırlatması', body: 'Aidat ödemesi hakkında.' }),
    ]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Aidat Hatırlatması');

    // ASCII 'i' ile arama — kaynaktaki büyük noktalı 'İ' harfini de bulmalı
    // (turkish-search.ts'in i/İ varyant kurtarması, Görev 13'te client
    // filtresine taşındı).
    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.arama.ariaEtiket), 'izin');

    expect(screen.getByText('İzin Formu Duyurusu')).toBeInTheDocument();
    expect(screen.queryByText('Aidat Hatırlatması')).not.toBeInTheDocument();
  });

  it('hedef filtresi yalnız seçilen hedef-kitleyi gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'Herkese Duyuru', audience: 'all' }),
      duyuru({ id: 'a-2', title: 'Personele Özel', audience: 'staff' }),
    ]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Herkese Duyuru');

    await user.click(screen.getByRole('combobox', { name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket) }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.staff }));

    expect(screen.queryByText('Herkese Duyuru')).not.toBeInTheDocument();
    expect(screen.getByText('Personele Özel')).toBeInTheDocument();
  });

  it('arama sonucu boşsa "Sonuç bulunamadı" + temizle eylemi gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ title: 'Veli Toplantısı' })]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Veli Toplantısı');

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.arama.ariaEtiket), 'eşleşmeyen-terim');
    expect(await screen.findByText(ANNOUNCEMENTS_METIN.bosArama.baslik)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.bosArama.temizle }));
    expect(await screen.findByText('Veli Toplantısı')).toBeInTheDocument();
  });
});

describe('AnnouncementsPage — İncele / Yazdır (Görev 13)', () => {
  it('kart eyleminden İncele sekmesine geçer, A4 önizleme + org adını gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ title: 'Veli Toplantısı', body: 'Toplantı detayları burada.' }),
    ]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.panoKart.incele }));

    expect(await screen.findByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.incele })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Toplantı detayları burada.')).toBeInTheDocument();
  });

  it('Yazdır butonu window.print çağırır (spy)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ title: 'Veli Toplantısı' })]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.panoKart.incele }));
    await user.click(await screen.findByRole('button', { name: ANNOUNCEMENTS_METIN.incele.yazdirBtn }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it('İncele sekmesine doğrudan geçilir ama hiçbir duyuru seçilmemişse "Önce bir duyuru seçin" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ title: 'Veli Toplantısı' })]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.incele }));

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.incele.bos.basliktaSecilmedi)).toBeInTheDocument();
  });

  it('hiç duyuru yoksa İncele sekmesi "henüz incelenecek duyuru yok" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(ANNOUNCEMENTS_METIN.liste.bos.baslik);

    await user.click(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.incele }));

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.incele.bos.basliktaHicYok)).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// G84-B (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
// genisletme.md §0 K3) — komut kutusunun `/announcements?duyuru=<id>` derin
// bağlantısı: Pano listesindeki ilgili satır `aria-current="true"` taşır,
// URL parametresi `replace` ile silinir. `renderPage`in AKSİNE burada
// `router`ın KENDİSİ döner — parametrenin GERÇEKTEN silindiğini
// `router.state.location.search` üzerinden doğrulamak için (routes/staff/
// index.tsx'in `?personel=` kalıbının aynı doğrulama ihtiyacı).
// ═══════════════════════════════════════════════════════════════════════
function renderPageAt(initialEntry: string, queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AnnouncementsPage /> },
      { path: '/announcements/new', element: <p>Yeni Duyuru Sayfası</p> },
    ],
    { initialEntries: [initialEntry] },
  );
  const result = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router };
}

describe('AnnouncementsPage — komut kutusu derin bağlantısı (G84-B, ?duyuru=<id>)', () => {
  it('bilinen id → ilgili satır aria-current="true" taşır ve URL parametresi silinir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([
      duyuru({ id: 'a-1', title: 'Veli Toplantısı' }),
      duyuru({ id: 'a-2', title: 'Diğer Duyuru' }),
    ]);
    const { router } = renderPageAt('/?duyuru=a-1');

    await screen.findByText('Veli Toplantısı');

    await waitFor(() => {
      expect(document.getElementById('duyuru-a-1')).toHaveAttribute('aria-current', 'true');
    });
    expect(document.getElementById('duyuru-a-2')).not.toHaveAttribute('aria-current');
    // Parametre efekt içinde `replace` ile silinir — sorgu dizesine
    // (staff/guardians kalıbındaki gibi) GÜVENİLMEZ, yalnız bu doğrulanır.
    expect(router.state.location.search).toBe('');
  });

  it('bilinmeyen id → hiçbir satırda aria-current="true" yok', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru({ id: 'a-1', title: 'Veli Toplantısı' })]);
    renderPageAt('/?duyuru=yok');

    await screen.findByText('Veli Toplantısı');

    expect(document.querySelector('[aria-current="true"]')).not.toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// G93-B-2 (C1) — `?sekme=` artık TEK doğruluk kaynağı
// (routes/transport/index.tsx `?sekme=` kalıbı AYNEN): ayrı bir useState + senkron effect
// YOK, `sekme` doğrudan `useSearchParams`'tan TÜRETİLİR; geçersiz/tanınmayan
// değer sessizce Pano'ya (baslangicSekme) düşer, sekme geçişleri `replace`
// ile tarayıcı geçmişini şişirmez.
// ═══════════════════════════════════════════════════════════════════════
describe('AnnouncementsPage — ?sekme= URL senkronu (G93-B-2)', () => {
  // Y4-5a (F1) — kalkan iki sekmenin eski yer imleri ayrı bir yönlendirme
  // olmadan, "geçersiz sekme" davranışıyla Pano'ya düşer.
  it.each(['analitik', 'toplu-iletisim'])('kalkan sekmenin eski adresi ?sekme=%s → Pano aktif, 3 sekme', async (eski) => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPageAt(`/?sekme=${eski}`);

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.pano })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(screen.getByRole('tablist')).getAllByRole('tab')).toHaveLength(3);
  });

  it('geçersiz/tanınmayan ?sekme= değeri sessizce Pano varsayılanına düşer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPageAt('/?sekme=gecersiz-deger');

    await screen.findByText('Veli Toplantısı');
    expect(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.pano })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('sekme tıklamaları URL search parametresini günceller (İncele)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    const user = userEvent.setup();
    const { router } = renderPageAt('/');
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.incele }));
    await waitFor(() => expect(router.state.location.search).toBe('?sekme=incele'));
  });

  // Doğrulama — iki sekme tıklamasından sonra TEK bir geri adımı sayfaya girişten önceki konuma
  // döner (push DEĞİL replace kullanıldığının kanıtı).
  it('sekme tıklamaları geçmişi ŞİŞİRMEZ (replace) — İncele + Pano sonrası TEK geri adımı önceki sayfaya döner', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { path: '/onceki-sayfa', element: <div>onceki-sayfa-icerigi</div> },
        { path: '/', element: <AnnouncementsPage /> },
        { path: '/announcements/new', element: <p>Yeni Duyuru Sayfası</p> },
      ],
      { initialEntries: ['/onceki-sayfa', '/'], initialIndex: 1 },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.incele }));
    await waitFor(() => expect(router.state.location.search).toBe('?sekme=incele'));

    await user.click(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sekmeler.pano }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    router.navigate(-1);
    expect(await screen.findByText('onceki-sayfa-icerigi')).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// G93-E (Görev B1b) — PageHeader artık `description` alır (D-1 sözlüğü,
// route dosyası bu koşuda bağlandı) ve createMutation onSuccess artık
// `replace: true` ile navigasyon yapar (kullanıcı `?sekme=olustur`'dayken
// geri tuşuna basınca formu YENİDEN GÖRMESİN).
// ═══════════════════════════════════════════════════════════════════════
describe('AnnouncementsPage — sayfa açıklaması + oluşturma sonrası navigasyon (G93-E B1b)', () => {
  it('PageHeader açıklaması ANNOUNCEMENTS_METIN.liste.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    renderPage();
    await screen.findByText('Veli Toplantısı');

    expect(screen.getByText(ANNOUNCEMENTS_METIN.liste.aciklama)).toBeInTheDocument();
  });

  // Doğrulama — yukarıdaki "sekme tıklamaları geçmişi ŞİŞİRMEZ" testiyle AYNI
  // kalıp: iki adımlı geçmişte (onceki-sayfa → /) oluşturma BAŞARILI olunca
  // `/announcements`'a REPLACE ile gidilir — TEK geri adımı `/`'e DEĞİL,
  // `onceki-sayfa`'ya döner (push olsaydı geri adımı `/`'e dönerdi).
  it('oluşturma başarılı olunca /announcements\'a REPLACE ile gidilir — geçmiş şişmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncements.mockResolvedValue([duyuru()]);
    mockedCreateAnnouncement.mockResolvedValue('yeni-id');
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { path: '/onceki-sayfa', element: <div>onceki-sayfa-icerigi</div> },
        { path: '/', element: <AnnouncementsPage /> },
        { path: '/announcements', element: <p>Duyurular Sayfası (replace hedefi)</p> },
        { path: '/announcements/new', element: <p>Yeni Duyuru Sayfası</p> },
      ],
      { initialEntries: ['/onceki-sayfa', '/'], initialIndex: 1 },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await screen.findByText('Veli Toplantısı');

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.liste.yeniDuyuru }));
    await user.type(
      await screen.findByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }),
      'Yeni Duyuru Başlığı',
    );
    await user.type(
      screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }),
      'Gövde metni.',
    );
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.kaydet }));

    await screen.findByText('Duyurular Sayfası (replace hedefi)');
    expect(router.state.location.pathname).toBe('/announcements');

    router.navigate(-1);
    expect(await screen.findByText('onceki-sayfa-icerigi')).toBeInTheDocument();
  });
});

