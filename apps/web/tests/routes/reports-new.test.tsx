// apps/web/tests/routes/reports-new.test.tsx
// /reports/new (Aşama 10 Görev 7) — "aşamanın kalbi": sınıf raporu yazma
// ekranı. attendance-index.test.tsx kalıbı: api katmanları importOriginal
// ile kısmen mock'lanır (reportKeys/mapReportError/formatKaydetBasarili
// GERÇEK kalır — brief §Global Constraints: hata sözleşmesi VE invalidation
// anahtarı gerçek fonksiyonlarla doğrulanmalı). Toast doğrulaması gerçek
// <Toaster/> render edilip metin aranarak yapılır (children-form.test.tsx
// kalıbı) — toast.* MOCK'LANMAZ.
//
// Radix Select (öğün seçimi) etkileşimi — jsdom pointer-capture/
// scrollIntoView polyfilleri attendance-index.test.tsx'ten dosya-yerel
// kopyalanır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ReportSheetRow } from '../../src/features/reports/api';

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
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
vi.mock('../../src/features/reports/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reports/api')>();
  return {
    ...actual,
    fetchReportSheet: vi.fn(),
    saveDailyReports: vi.fn(),
    uploadReportPhoto: vi.fn(),
    getReportPhotoUrl: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchClasses } from '../../src/features/classes/api';
import { reportKeys, fetchReportSheet, saveDailyReports, getReportPhotoUrl } from '../../src/features/reports/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { REPORTS_METIN, mapReportError, formatKaydetBasarili } from '../../src/features/reports/messages';
import ReportsNewPage from '../../src/routes/reports/new';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchReportSheet = vi.mocked(fetchReportSheet);
const mockedSaveDailyReports = vi.mocked(saveDailyReports);
const mockedGetReportPhotoUrl = vi.mocked(getReportPhotoUrl);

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
    childCount: 2,
    teachers: [],
    ...overrides,
  };
}

function reportRow(overrides: Partial<ReportSheetRow> = {}): ReportSheetRow {
  return {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    mood: null,
    meals: {},
    napStart: null,
    napEnd: null,
    toiletCount: null,
    toiletNotes: null,
    activities: null,
    teacherNote: null,
    photoUrls: [],
    publishedAt: null,
    hasReport: false,
    ...overrides,
  };
}

const BUGUN = format(new Date(), 'yyyy-MM-dd');

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <ReportsNewPage /> }], { initialEntries: ['/'] });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // attendance-index.test.tsx'teki AYNI gerekçe — kalıcı mock
  // implementasyonlarının testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  mockedGetReportPhotoUrl.mockResolvedValue(null);
});

async function selectMeal(cardIn: ReturnType<typeof within>, mealLabel: string, levelLabel: string, user: ReturnType<typeof userEvent.setup>) {
  const trigger = cardIn.getByRole('combobox', { name: mealLabel });
  await user.click(trigger);
  const listbox = await screen.findByRole('listbox');
  await user.click(within(listbox).getByRole('option', { name: levelLabel }));
}

describe('ReportsNewPage — kart render', () => {
  it('raporsuz kart boş değerlerle, raporlu kart mevcut değerlerle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([
      reportRow(),
      reportRow({
        childId: 'child-2',
        firstName: 'Elif',
        lastName: 'Kaya',
        mood: 'happy',
        meals: { breakfast: 'all', lunch: 'some' },
        napStart: '13:00',
        napEnd: '14:30',
        toiletCount: 2,
        toiletNotes: 'Kızardı',
        activities: 'Parkta oynadı',
        teacherNote: 'Çok iyi bir gündü',
        photoUrls: ['org-1/child-2/foto1.png'],
        publishedAt: '2026-07-29T10:00:00.000Z',
        hasReport: true,
      }),
    ]);
    mockedGetReportPhotoUrl.mockResolvedValue('https://signed.example/foto1.png');
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const cards = screen.getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    const card1 = within(cards[0]);
    const card2 = within(cards[1]);

    // Kart 1 — hiç rapor yok, tüm alanlar boş, Taslak (neutral) rozet.
    expect(card1.getByRole('heading', { name: 'Zeynep Aydın' })).toBeInTheDocument();
    const rozet1 = card1.getByText(REPORTS_METIN.rozet.taslak);
    expect(rozet1.className).toContain('bg-semantic-neutral-bg');
    expect(
      card1.getByRole('combobox', { name: REPORTS_METIN.alanlar.ogunler.etiketler.breakfast }),
    ).toHaveTextContent(REPORTS_METIN.alanlar.ogunler.secilmedi);
    expect((card1.getByLabelText(REPORTS_METIN.alanlar.uyku.baslangic) as HTMLInputElement).value).toBe('');
    expect((card1.getByLabelText(REPORTS_METIN.alanlar.tuvalet.sayi) as HTMLInputElement).value).toBe('');
    for (const buton of card1.getAllByRole('button', { name: /Mutlu|Normal|Üzgün|Hasta/ })) {
      expect(buton).toHaveAttribute('aria-pressed', 'false');
    }
    expect(card1.queryByRole('button', { name: REPORTS_METIN.foto.kaldir })).not.toBeInTheDocument();

    // Kart 2 — dolu rapor, Hazır (success) rozet.
    expect(card2.getByRole('heading', { name: 'Elif Kaya' })).toBeInTheDocument();
    const rozet2 = card2.getByText(REPORTS_METIN.rozet.yayinlandi);
    expect(rozet2.className).toContain('bg-semantic-success-bg');
    expect(
      card2.getByRole('combobox', { name: REPORTS_METIN.alanlar.ogunler.etiketler.breakfast }),
    ).toHaveTextContent(REPORTS_METIN.alanlar.ogunler.seviyeler.all);
    expect(
      card2.getByRole('combobox', { name: REPORTS_METIN.alanlar.ogunler.etiketler.lunch }),
    ).toHaveTextContent(REPORTS_METIN.alanlar.ogunler.seviyeler.some);
    expect(
      card2.getByRole('combobox', { name: REPORTS_METIN.alanlar.ogunler.etiketler.snack }),
    ).toHaveTextContent(REPORTS_METIN.alanlar.ogunler.secilmedi);
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.uyku.baslangic) as HTMLInputElement).value).toBe('13:00');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.uyku.bitis) as HTMLInputElement).value).toBe('14:30');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.tuvalet.sayi) as HTMLInputElement).value).toBe('2');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.tuvalet.not) as HTMLInputElement).value).toBe('Kızardı');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.etkinlik) as HTMLTextAreaElement).value).toBe('Parkta oynadı');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.ogretmenNotu) as HTMLTextAreaElement).value).toBe(
      'Çok iyi bir gündü',
    );
    expect(card2.getByRole('button', { name: 'Mutlu' })).toHaveAttribute('aria-pressed', 'true');
    await screen.findByRole('button', { name: REPORTS_METIN.foto.kaldir });
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması REPORTS_METIN.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([reportRow()]);
    renderPage();

    expect(await screen.findByText(REPORTS_METIN.aciklama)).toBeInTheDocument();
  });
});

describe('ReportsNewPage — Bu Değerleri Tüm Sınıfa Uygula', () => {
  it('yalnız öğün/uyku/tuvalet-sayısı/etkinlik kopyalanır — mood/not/foto DEĞİŞMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([
      reportRow({
        childId: 'child-1',
        firstName: 'Zeynep',
        lastName: 'Aydın',
        mood: 'happy',
        teacherNote: 'Zeynep notu',
        photoUrls: ['org-1/child-1/p1.png'],
      }),
      reportRow({
        childId: 'child-2',
        firstName: 'Elif',
        lastName: 'Kaya',
        mood: 'sad',
        teacherNote: 'Elif notu',
      }),
    ]);
    mockedGetReportPhotoUrl.mockResolvedValue('https://signed.example/p1.png');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const cards = screen.getAllByRole('listitem');
    const card1 = within(cards[0]);
    const card2 = within(cards[1]);

    await selectMeal(card1, REPORTS_METIN.alanlar.ogunler.etiketler.breakfast, REPORTS_METIN.alanlar.ogunler.seviyeler.all, user);
    await user.type(card1.getByLabelText(REPORTS_METIN.alanlar.uyku.baslangic), '13:00');
    await user.type(card1.getByLabelText(REPORTS_METIN.alanlar.uyku.bitis), '14:30');
    await user.type(card1.getByLabelText(REPORTS_METIN.alanlar.tuvalet.sayi), '2');
    await user.type(card1.getByLabelText(REPORTS_METIN.alanlar.etkinlik), 'Parkta oynadı');
    await user.type(card1.getByLabelText(REPORTS_METIN.alanlar.tuvalet.not), 'Kızardı');

    await user.click(card1.getByRole('button', { name: REPORTS_METIN.uygula }));

    await screen.findByText(REPORTS_METIN.basari.uygulandi);

    // Kopyalanan alanlar — card2'ye YANSIR.
    expect(
      card2.getByRole('combobox', { name: REPORTS_METIN.alanlar.ogunler.etiketler.breakfast }),
    ).toHaveTextContent(REPORTS_METIN.alanlar.ogunler.seviyeler.all);
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.uyku.baslangic) as HTMLInputElement).value).toBe('13:00');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.uyku.bitis) as HTMLInputElement).value).toBe('14:30');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.tuvalet.sayi) as HTMLInputElement).value).toBe('2');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.etkinlik) as HTMLTextAreaElement).value).toBe('Parkta oynadı');

    // KİŞİSEL alanlar — card2'de DEĞİŞMEZ.
    expect(card2.getByRole('button', { name: 'Üzgün' })).toHaveAttribute('aria-pressed', 'true');
    expect(card2.getByRole('button', { name: 'Mutlu' })).toHaveAttribute('aria-pressed', 'false');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.ogretmenNotu) as HTMLTextAreaElement).value).toBe('Elif notu');
    expect((card2.getByLabelText(REPORTS_METIN.alanlar.tuvalet.not) as HTMLInputElement).value).toBe('');
    expect(card2.queryByRole('button', { name: REPORTS_METIN.foto.kaldir })).not.toBeInTheDocument();
  });
});

describe('ReportsNewPage — Hazır Olarak Kaydet', () => {
  it('TÜM kartların değerleri TEK saveDailyReports çağrısında (publish:true) + invalidation SPY-KİLİTLİ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([
      reportRow({ childId: 'child-1', firstName: 'Zeynep', lastName: 'Aydın' }),
      reportRow({
        childId: 'child-2',
        firstName: 'Elif',
        lastName: 'Kaya',
        mood: 'sad',
        meals: { lunch: 'some' },
        napStart: '13:00',
        napEnd: '14:00',
        toiletCount: 1,
        toiletNotes: 'not',
        activities: 'akt',
        teacherNote: 'not2',
        photoUrls: ['p'],
      }),
    ]);
    mockedGetReportPhotoUrl.mockResolvedValue('https://signed.example/p');
    mockedSaveDailyReports.mockResolvedValue(2);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: REPORTS_METIN.aksiyonlar.yayinla }));

    await vi.waitFor(() => expect(mockedSaveDailyReports).toHaveBeenCalledTimes(1));
    expect(mockedSaveDailyReports).toHaveBeenCalledWith({
      organizationId: 'org-1',
      classId: 'class-1',
      date: BUGUN,
      entries: [
        {
          childId: 'child-1',
          mood: null,
          meals: {},
          napStart: null,
          napEnd: null,
          toiletCount: null,
          toiletNotes: null,
          activities: null,
          teacherNote: null,
          photoUrls: [],
          publish: true,
        },
        {
          childId: 'child-2',
          mood: 'sad',
          meals: { lunch: 'some' },
          napStart: '13:00',
          napEnd: '14:00',
          toiletCount: 1,
          toiletNotes: 'not',
          activities: 'akt',
          teacherNote: 'not2',
          photoUrls: ['p'],
          publish: true,
        },
      ],
    });

    await vi.waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: reportKeys.sheet('org-1', 'class-1', BUGUN) }),
    );
    await screen.findByText(formatKaydetBasarili(2, true));
  });

  it('hata → mapReportError toast gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([reportRow()]);
    mockedSaveDailyReports.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: REPORTS_METIN.aksiyonlar.taslakKaydet }));

    await screen.findByText(mapReportError(new Error('gecersiz_girdi')));
  });
});

describe('ReportsNewPage — fotoğraf sınırı', () => {
  it('kartta 3 fotoğraf varken "Fotoğraf Ekle" butonu disabled (4. eklenemez)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchReportSheet.mockResolvedValue([
      reportRow({ photoUrls: ['org-1/child-1/p1.png', 'org-1/child-1/p2.png', 'org-1/child-1/p3.png'] }),
    ]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: REPORTS_METIN.foto.ekle })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: REPORTS_METIN.foto.kaldir })).toHaveLength(3);
  });
});
