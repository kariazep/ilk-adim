// apps/web/tests/routes/reminders-manual.test.tsx
// /reminders/manual (Aşama 16 Dalga 4 operasyon Görev 13) — AidatReminder
// Assistant klonu (finance-analytics.test.tsx İLE AYNI kalıp). Durumlar (§10.3) +
// gecikmiş liste seçimi + elle yazılan hatırlatma metni (textarea HER ZAMAN
// açık) + Kopyala/Yazdır GERÇEK (documents.test.tsx:tebligat modalı İLE AYNI
// logCommunication kablosu — TEK log, log-hatası BLOKLAMAZ) + gönderim kanalı
// satırının OLMADIĞI (Y3-5b) + Geçmiş tablosu (tür-filtreli).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { OverdueReminderRow } from '../../src/features/reminders/api';
import type { CommunicationLogRow } from '../../src/features/communication/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/reminders/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reminders/api')>();
  return {
    ...actual,
    fetchOverdueReminders: vi.fn(),
  };
});
vi.mock('../../src/features/communication/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/communication/api')>();
  return {
    ...actual,
    fetchCommunicationLogs: vi.fn(),
    logCommunication: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchOverdueReminders, reminderKeys } from '../../src/features/reminders/api';
import { fetchCommunicationLogs, logCommunication } from '../../src/features/communication/api';
import { REMINDERS_METIN, formatHatirlatmaYazdirmaTarihi } from '../../src/features/reminders/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import RemindersManualPage from '../../src/routes/reminders/manual';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchOverdueReminders = vi.mocked(fetchOverdueReminders);
const mockedFetchCommunicationLogs = vi.mocked(fetchCommunicationLogs);
const mockedLogCommunication = vi.mocked(logCommunication);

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

function overdueRow(overrides: Partial<OverdueReminderRow> = {}): OverdueReminderRow {
  return {
    childId: 'child-1',
    childFirstName: 'Ada',
    childLastName: 'Yılmaz',
    guardianName: 'Ayşe Yılmaz',
    totalOverdue: 1500,
    oldestDueDate: '2026-07-01',
    daysOverdue: 36,
    invoiceCount: 2,
    ...overrides,
  };
}

function logRow(overrides: Partial<CommunicationLogRow> = {}): CommunicationLogRow {
  return {
    id: 'log-1',
    logType: 'hatirlatma',
    action: 'uretildi',
    title: 'Gecikmiş Aidat Hatırlatması',
    targetSummary: '1 veli — gecikmiş aidat',
    recipientCount: 1,
    createdAt: '2026-08-06T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/reminders/manual', element: <RemindersManualPage /> }], {
    initialEntries: ['/reminders/manual'],
  });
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
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchOverdueReminders.mockResolvedValue([]);
  mockedFetchCommunicationLogs.mockResolvedValue([]);
  mockedLogCommunication.mockResolvedValue('log-1');
});

describe('RemindersManualPage — dört durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchOverdueReminders.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchOverdueReminders.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: REMINDERS_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchOverdueReminders.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(REMINDERS_METIN.liste.bos.baslik)).toBeInTheDocument();
  });
});

describe('RemindersManualPage — gecikmiş liste', () => {
  it('boşsa kutlama mesajı gösterir (sayfa TAMAMEN kapanmaz)', async () => {
    renderPage();
    expect(await screen.findByText(REMINDERS_METIN.liste.bos.baslik)).toBeInTheDocument();
  });

  it('öğrenci/veli/tutar/gecikme günü kartta gösterilir', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    expect(within(liste).getByText('Ada Yılmaz')).toBeInTheDocument();
    expect(within(liste).getByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(within(liste).getByText('₺1.500,00')).toBeInTheDocument();
    expect(within(liste).getByText('36 gün gecikti')).toBeInTheDocument();
  });
});

describe('RemindersManualPage — taslak (öğrenci seçilmeden)', () => {
  it('"Bir öğrenci seç" boş durumu gösterir', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    renderPage();

    const taslak = await screen.findByTestId('hatirlatma-taslak');
    expect(within(taslak).getByText(REMINDERS_METIN.taslak.bosBaslik)).toBeInTheDocument();
  });
});

describe('RemindersManualPage — taslak (öğrenci seçili özet)', () => {
  it('ilk vade tarihi + fatura sayısı gösterir', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));

    const taslak = await screen.findByTestId('hatirlatma-taslak');
    expect(within(taslak).getByText('İlk vade: 01.07.2026 · 2 fatura')).toBeInTheDocument();
  });
});

describe('RemindersManualPage — Kopyala/Yazdır GERÇEK', () => {
  it('elle yazılan metin Kopyala/Yazdır ile kullanılabilir; window.print + clipboard GERÇEK eylemlerdir', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));
    const taslak = await screen.findByTestId('hatirlatma-taslak');

    const editor = within(taslak).getByLabelText(REMINDERS_METIN.taslak.editorEtiket);
    await user.type(editor, 'Elle yazılan hatırlatma metni');

    await user.click(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.yazdirButon }));
    expect(printSpy).toHaveBeenCalled();
    // G93-E — HatirlatmaYazdirmaAlani kökü serif yazı ailesi alır; eski
    // `font-mono` gövdesi KALKTI (print.css `[data-print-yazi="serif"]` kuralı).
    const printArea = document.querySelector('[data-print-area]') as HTMLElement;
    expect(printArea.querySelector('[data-print-yazi="serif"]')).not.toBeNull();
    expect(printArea.querySelector('.font-mono')).toBeNull();
    // Yazdır → log_type='hatirlatma', action='yazdirildi', N=1.
    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'hatirlatma',
        'yazdirildi',
        REMINDERS_METIN.taslak.logBaslik,
        REMINDERS_METIN.taslak.logHedefOzeti,
        1,
      ),
    );

    await user.click(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.kopyalaButon }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Elle yazılan hatırlatma metni');
    await screen.findByText(REMINDERS_METIN.taslak.kopyalandiBanner);
    // Kopyala → TEK log (kopyalandi) — üretim eylemi artık HİÇ yazılmaz
    // ('uretildi' yalnız eski günlük satırları için enum değeri olarak kalır).
    expect(mockedLogCommunication).toHaveBeenCalledWith(
      'org-1',
      'hatirlatma',
      'kopyalandi',
      REMINDERS_METIN.taslak.logBaslik,
      REMINDERS_METIN.taslak.logHedefOzeti,
      1,
    );
    expect(mockedLogCommunication).not.toHaveBeenCalledWith(
      'org-1',
      'hatirlatma',
      'uretildi',
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });

  it('log_communication HATA verirse Kopyala/Yazdır akışını BLOKLAMAZ (ana eylem yine çalışır + uyarı toast)', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    mockedLogCommunication.mockRejectedValue(new Error('yetkisiz'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));
    const taslak = await screen.findByTestId('hatirlatma-taslak');
    const editor = within(taslak).getByLabelText(REMINDERS_METIN.taslak.editorEtiket);
    await user.type(editor, 'metin');

    await user.click(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.kopyalaButon }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('metin');
    await screen.findByText(REMINDERS_METIN.taslak.kopyalandiBanner);
    await screen.findByText(REMINDERS_METIN.taslak.logHata);

    await user.click(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.yazdirButon }));
    expect(printSpy).toHaveBeenCalled();
  });

  it('taslak boşken Kopyala/Yazdır disabled', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));
    const taslak = await screen.findByTestId('hatirlatma-taslak');

    expect(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.kopyalaButon })).toBeDisabled();
    expect(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.yazdirButon })).toBeDisabled();
  });
});

// G19 Görev 11 (A5) — HatirlatmaYazdirmaAlani üst bilgisine (org adı + öğrenci
// adının ALTINA) tr-TR gg.aa.yyyy tarih satırı eklendi (announcements/
// yazdir-onizleme.tsx:belgeTarihi kalıbına paralel). Print alanı bu ekranda
// KOŞULSUZ DOM'da (documents/health'in aksine bir "yazdır" state'i YOK, tek
// hedef zaten öğrenci SEÇİLİNCE ekranda görünür) — printSpy beklemeden
// doğrudan sorgulanabilir.
describe('RemindersManualPage — yazdırma alanı üst bilgisinde tarih satırı (A5)', () => {
  it('HatirlatmaYazdirmaAlani üst bilgisi org adı + öğrenci adının altında bugünün tarihini basar', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));

    const printArea = document.querySelector('[data-print-area]');
    expect(printArea).not.toBeNull();
    const alan = within(printArea as HTMLElement);
    expect(alan.getByText('Demo Anaokulu')).toBeInTheDocument();
    // G93-E DÜZELTME TURU 1 — ayrı `<p>{isim}</p>` satırı tekilleştirilip
    // kaldırıldı (belgeAdi zaten isim İÇERİR); iddia artık antetin belgeAdi
    // satırının TAM metnine karşı ("Ödeme Hatırlatması — Ada Yılmaz").
    expect(alan.getByText(REMINDERS_METIN.taslak.belgeAdi('Ada Yılmaz'))).toBeInTheDocument();
    // Aynı `formatHatirlatmaYazdirmaTarihi()` üretici test ANINDA çağrılır —
    // hem üretim hem test AYNI saf fonksiyonu tükettiğinden (Europe/Istanbul
    // saat dilimi farkı gibi kaymalara karşı) tarih taklit etmeye GEREK YOK.
    expect(
      alan.getByText(REMINDERS_METIN.taslak.belgeTarihi(formatHatirlatmaYazdirmaTarihi())),
    ).toBeInTheDocument();
  });
});

describe('RemindersManualPage — gönderim kanalı satırı YOK (sahte gönderim YASAĞI)', () => {
  it('taslak kartında "Gönderim Kanalı" başlığı ve "Yakında" rozeti yok; yalnız iki eylem düğmesi (Yazdır / PDF, Kopyala) var', async () => {
    mockedFetchOverdueReminders.mockResolvedValue([overdueRow()]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('hatirlatma-listesi');
    await user.click(within(liste).getByRole('button', { name: REMINDERS_METIN.liste.kartAria('Ada Yılmaz') }));
    const taslak = await screen.findByTestId('hatirlatma-taslak');

    // Kalkan anahtarların dizgeleri sabit yazılır (anahtarların kendisi artık yok).
    expect(within(taslak).queryByText('Gönderim Kanalı')).not.toBeInTheDocument();
    expect(within(taslak).queryByText('Yakında')).not.toBeInTheDocument();
    expect(within(taslak).getAllByRole('button')).toHaveLength(2);
    expect(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.yazdirButon })).toBeInTheDocument();
    expect(within(taslak).getByRole('button', { name: REMINDERS_METIN.taslak.kopyalaButon })).toBeInTheDocument();
  });
});

describe('RemindersManualPage — Geçmiş tablosu (tür-filtreli)', () => {
  it('boşsa "Henüz hatırlatma günlüğü yok" gösterir', async () => {
    renderPage();
    const gecmis = await screen.findByTestId('gecmis-tablosu');
    expect(within(gecmis).getByText(REMINDERS_METIN.gecmis.bos)).toBeInTheDocument();
  });

  it('v1.1 G9: fetchCommunicationLogs\'u orgId+limit=50+logType="hatirlatma" İLE çağırır (sunucu-tarafı tür filtresi — wire-assert); tebligat/resmi_yazi mock dönüşünde HİÇ yer almaz, dönen satırlar OLDUĞU GİBİ render edilir', async () => {
    mockedFetchCommunicationLogs.mockResolvedValue([
      logRow({ id: 'log-1', logType: 'hatirlatma', action: 'uretildi', recipientCount: 1 }),
    ]);
    renderPage();

    await waitFor(() =>
      expect(mockedFetchCommunicationLogs).toHaveBeenCalledWith('org-1', 50, 'hatirlatma', 'loc-1'),
    );

    const gecmis = await screen.findByTestId('gecmis-tablosu');
    const satirlar = await within(gecmis).findAllByTestId('gecmis-satiri');
    expect(satirlar).toHaveLength(1);
    expect(within(gecmis).getByText('Gecikmiş Aidat Hatırlatması')).toBeInTheDocument();
    expect(within(gecmis).getByText('1 veli — gecikmiş aidat')).toBeInTheDocument();
  });
});

describe('reminderKeys', () => {
  it('org bazlı gecikmiş-liste anahtarı üretir', () => {
    expect(reminderKeys.overdue('org-1')).toEqual(['org', 'org-1', 'reminders', 'overdue']);
  });
});
