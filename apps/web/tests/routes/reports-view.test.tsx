// apps/web/tests/routes/reports-view.test.tsx
// /reports/:childId/:date (Aşama 10 Görev 8) — günlük rapor görüntüleme,
// salt-okunur. reports-new.test.tsx kalıbı: use-organization mock +
// features/reports/api KISMİ mock (importOriginal — reportKeys GERÇEK kalır,
// queryKey üretimi implementasyonla BİREBİR aynı kalsın).
//
// Rota HERKESE AÇIK (task-8-brief AYNEN) — role bazlı bir yetkisiz dalı YOK:
// RLS zaten parent'ı kendi çocuğunun YAYINLANMIŞ raporuna daraltıyor, taslakta
// ya da yetkisiz erişimde fetchChildReport null döner — bu, "rapor yok"
// (boş) durumuyla AYNI EmptyState'e düşer (task-8-brief context notu), ayrı
// bir dal EKLEMEZ.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ChildReportDetail, ChildReportListItem } from '../../src/features/reports/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G30 Faz 4a BÖLÜM B — "Diğer Tarihler" arşivi fetchChildReportList'i de
// tüketir; MOCK'lanmazsa gerçek supabase.from() çağrısına çıkardı (archiveQuery
// sayfanın ANA isPending/isError gate'inin DIŞINDA olduğundan mevcut testlerin
// HİÇBİRİ bunu şimdiye kadar fark etmedi — sessizce gerçek ağa çıkıyordu).
vi.mock('../../src/features/reports/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reports/api')>();
  return {
    ...actual,
    fetchChildReport: vi.fn(),
    fetchChildReportList: vi.fn(),
    getReportPhotoUrl: vi.fn(),
  };
});

// Y4-5b (F4) — çıktının sınıf adı çocuk detayı sorgusundan gelir; yalnız bu işlev mock'lanır.
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildDetail: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchChildDetail, type ChildDetail } from '../../src/features/children/api';
import { fetchChildReport, fetchChildReportList, getReportPhotoUrl } from '../../src/features/reports/api';
import { createQueryClient } from '../../src/lib/query';
import { REPORTS_METIN } from '../../src/features/reports/messages';
import ReportViewPage from '../../src/routes/reports/view';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchChildReport = vi.mocked(fetchChildReport);
const mockedFetchChildReportList = vi.mocked(fetchChildReportList);
const mockedGetReportPhotoUrl = vi.mocked(getReportPhotoUrl);
const mockedFetchChildDetail = vi.mocked(fetchChildDetail);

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

function reportDetail(overrides: Partial<ChildReportDetail> = {}): ChildReportDetail {
  return {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    date: '2026-07-14',
    mood: 'happy',
    meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
    napStart: '13:00',
    napEnd: '15:00',
    toiletCount: 2,
    toiletNotes: 'Normal',
    activities: 'Blok oyunu',
    teacherNote: 'Harika bir gündü',
    photoUrls: ['org-1/child-1/foto1.png'],
    publishedAt: '2026-07-14T10:00:00.000Z',
    ...overrides,
  };
}

function listItem(overrides: Partial<ChildReportListItem> = {}): ChildReportListItem {
  return {
    date: '2026-07-10',
    mood: 'normal',
    publishedAt: '2026-07-10T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage() {
  const queryClient = createQueryClient();
  const router = createMemoryRouter([{ path: '/reports/:childId/:date', element: <ReportViewPage /> }], {
    initialEntries: ['/reports/child-1/2026-07-14'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  // Varsayılan: arşiv boş — mevcut testlerin HİÇBİRİ arşiv içeriği
  // BEKLEMİYOR, bu yüzden gerçekçi bir "sessiz" varsayılan (Faz3'ün
  // pendingCounts/lottery/finance sorgularıyla AYNI ilke).
  mockedFetchChildReportList.mockResolvedValue([]);
  mockedFetchChildDetail.mockResolvedValue({ className: 'Kelebekler' } as ChildDetail);
});

describe('ReportViewPage — dolu durum', () => {
  it('mood etiket+emoji, öğün tablosu, uyku aralığı, tuvalet, etkinlik, not ve yayın rozeti render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(reportDetail());
    mockedGetReportPhotoUrl.mockResolvedValue('https://signed.example/foto1.png');
    renderPage();

    expect(await screen.findByText('Zeynep Aydın')).toBeInTheDocument();
    expect(mockedFetchChildReport).toHaveBeenCalledWith('org-1', 'child-1', '2026-07-14');
    expect(screen.getByText('14.07.2026')).toBeInTheDocument();
    expect(screen.getByText(`😊 ${REPORTS_METIN.alanlar.ruhHaliSecenekleri.happy}`)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.alanlar.ogunler.etiketler.breakfast)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.all)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.some)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.alanlar.ogunler.seviyeler.none)).toBeInTheDocument();
    expect(screen.getByText('13:00 - 15:00')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Normal')).toBeInTheDocument();
    expect(screen.getByText('Blok oyunu')).toBeInTheDocument();
    expect(screen.getByText('Harika bir gündü')).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.rozet.yayinlandi)).toBeInTheDocument();
    // Fotoğraf galerisi — signed URL (§8.5), tıkla-büyüt YOK (YAGNI).
    await waitFor(() => expect(mockedGetReportPhotoUrl).toHaveBeenCalledWith('org-1/child-1/foto1.png'));
  });

  it('taslak durumunda "Taslak" rozeti + yayınlanmadı uyarısı görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(reportDetail({ publishedAt: null }));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByText(REPORTS_METIN.rozet.taslak)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.gorutuleme.taslakUyarisi)).toBeInTheDocument();
  });

  it('mood/öğün/uyku/tuvalet/not boşsa "—" gösterir (foto galerisi boş)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(
      reportDetail({
        mood: null,
        meals: {},
        napStart: null,
        napEnd: null,
        toiletCount: null,
        toiletNotes: null,
        activities: null,
        teacherNote: null,
        photoUrls: [],
      }),
    );
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedGetReportPhotoUrl).not.toHaveBeenCalled();
    // Birden fazla alan boş olduğundan "—" tekrarlanır — sayı doğrulaması
    // yerine varlığı yeterli (getAllByText tek tek alan ayrımı YAGNI).
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });
});

describe('ReportViewPage — boş durum', () => {
  it('rapor yoksa (null) EmptyState gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(null);
    renderPage();

    expect(await screen.findByText(REPORTS_METIN.gorutuleme.bos.baslik)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.gorutuleme.bos.aciklama)).toBeInTheDocument();
  });

  // Y4-5b (F4) — rapor yokken çıktı düğmeleri görünmez.
  it('rapor yoksa "Yazdır / PDF" ve "Metni kopyala" düğmeleri yok', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(null);
    renderPage();

    await screen.findByText(REPORTS_METIN.gorutuleme.bos.baslik);
    expect(screen.queryByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.yazdirButon })).toBeNull();
    expect(screen.queryByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.kopyalaButon })).toBeNull();
  });
});

// Y4-5b (F4, F8) — rapor varken çıktı düğmeleri; yazdırma alanı okul anteti ve
// rapor alanlarını taşır, fotoğraf taşımaz, yalnız yazdırma anında DOM'dadır.
describe('ReportViewPage — çıktı', () => {
  it('rapor varken iki düğme görünür; "Yazdır / PDF" alanı yalnız o an açar, fotoğraf basılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(reportDetail());
    mockedGetReportPhotoUrl.mockResolvedValue('https://signed.example/foto1.png');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Yıldız Anaokulu')).toBeInTheDocument();
      expect(alan.getByText('Zeynep Aydın')).toBeInTheDocument();
      expect(alan.getByText(REPORTS_METIN.gorutuleme.cikti.sinif)).toBeInTheDocument();
      expect(alan.getByText('Kelebekler')).toBeInTheDocument();
      expect(alan.getByText(REPORTS_METIN.alanlar.ruhHaliSecenekleri.happy)).toBeInTheDocument();
      expect(alan.getByText('Harika bir gündü')).toBeInTheDocument();
      expect(alan.queryByText(REPORTS_METIN.alanlar.fotograflar)).toBeNull();
      expect((area as HTMLElement).querySelectorAll('img')).toHaveLength(0);
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.kopyalaButon })).toBeInTheDocument();
    expect(document.querySelector('[data-print-area]')).toBeNull();

    await user.click(screen.getByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.yazdirButon }));

    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-print-area]')).toBeNull();
    });
    printSpy.mockRestore();
  });

  it('çocuk detayı sorgusu hata verirse düğmeler çalışır, çıktı ve kopya metni sınıf satırı olmadan üretilir, hata iletisi çıkmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(reportDetail({ photoUrls: [] }));
    mockedFetchChildDetail.mockRejectedValue(new Error('boom'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Zeynep Aydın')).toBeInTheDocument();
      expect(alan.queryByText(REPORTS_METIN.gorutuleme.cikti.sinif)).toBeNull();
    });
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await waitFor(() => expect(mockedFetchChildDetail).toHaveBeenCalledWith('org-1', 'child-1'));
    expect(screen.queryByText(REPORTS_METIN.hata.baslik)).toBeNull();

    await user.click(screen.getByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.kopyalaButon }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).not.toContain(`${REPORTS_METIN.gorutuleme.cikti.sinif}:`);

    await user.click(screen.getByRole('button', { name: REPORTS_METIN.gorutuleme.cikti.yazdirButon }));
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    printSpy.mockRestore();
  });
});

describe('ReportViewPage — hata', () => {
  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: REPORTS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildReport.mockResolvedValue(reportDetail());
    await user.click(tekrarDene);

    await screen.findByText('Zeynep Aydın');
  });
});

describe('ReportViewPage — yükleniyor', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });
});

// G30 Faz 4a BÖLÜM B (Opus kararı, §B0/§B5) — "Diğer Tarihler" arşivi. Yeni
// rota/API/izin YOK — fetchChildReportList (children/detail.tsx'in "Günlük
// Raporlar" sekmesiyle AYNI kaynak) bu ekranın İÇİNE eklendi.
describe('ReportViewPage — Diğer Tarihler arşivi', () => {
  it('dolu: her satır doğru tarihe link verir, görüntülenen tarih listede TEKRARLANMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // photoUrls: [] — bu testin odağı arşiv, foto signed-url alt-sorgusu
    // (ReportPhotoThumb) gereksiz gürültü/async iş YARATMASIN diye kapatıldı.
    mockedFetchChildReport.mockResolvedValue(reportDetail({ photoUrls: [] }));
    mockedFetchChildReportList.mockResolvedValue([
      listItem({ date: '2026-07-14', mood: 'happy', publishedAt: '2026-07-14T10:00:00.000Z' }), // görüntülenen — HARİÇ tutulmalı
      listItem({ date: '2026-07-10', mood: 'sad', publishedAt: '2026-07-10T10:00:00.000Z' }),
      listItem({ date: '2026-07-07', mood: null, publishedAt: null }),
    ]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText(REPORTS_METIN.gorutuleme.arsiv.baslik)).toBeInTheDocument();

    const link1 = screen.getByText('10.07.2026').closest('a');
    expect(link1).toHaveAttribute('href', '/reports/child-1/2026-07-10');
    const link2 = screen.getByText('07.07.2026').closest('a');
    expect(link2).toHaveAttribute('href', '/reports/child-1/2026-07-07');

    // Görüntülenen tarih (14.07.2026) sayfanın ANA başlığının açıklamasında
    // ZATEN bir kez geçer (formatTarih(report.date), düz metin) — arşiv
    // listesi onu TEKRARLAMAZ: bir <a> içinde "14.07.2026" YOK (archive
    // satırları her zaman bir Link'e sarılıdır, header açıklaması sarılmaz).
    expect(screen.getByText('14.07.2026').closest('a')).toBeNull();
  });

  it('boş: başka tarih yoksa arşiv kartı boş-durum metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(reportDetail({ photoUrls: [] }));
    mockedFetchChildReportList.mockResolvedValue([
      listItem({ date: '2026-07-14' }), // yalnız görüntülenen tarih — arşivde HARİÇ tutulunca boş kalır.
    ]);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText(REPORTS_METIN.gorutuleme.arsiv.bos.baslik)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.gorutuleme.arsiv.bos.aciklama)).toBeInTheDocument();
  });

  it('rapor bulunamayan ("boş") sayfada da arşiv kartı render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildReport.mockResolvedValue(null);
    mockedFetchChildReportList.mockResolvedValue([listItem({ date: '2026-07-10' })]);
    renderPage();

    await screen.findByText(REPORTS_METIN.gorutuleme.bos.baslik);
    expect(await screen.findByText(REPORTS_METIN.gorutuleme.arsiv.baslik)).toBeInTheDocument();
    expect(screen.getByText('10.07.2026').closest('a')).toHaveAttribute('href', '/reports/child-1/2026-07-10');
  });
});
