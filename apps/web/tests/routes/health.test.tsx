// apps/web/tests/routes/health.test.tsx
// /health (Aşama 16 Dalga 3 sağlık & kayıt Görev 4) — HealthPanel klonu
// (4ff0a4c): durumlar (§10.3) — yükleniyor (iskelet) / hata (+ Tekrar dene) / boş (hiç öğrenci yok) / içerik (4 istatistik + şube özeti
// + arama+3 filtre + tablo + düzenle modalı). api katmanı calendar.test.tsx
// kalıbıyla (importOriginal) kısmen mock'lanır — fetchHealthProfiles/
// saveHealthProfile sahtelenir, healthKeys/hasHealthIssue/filterHealthRows/
// summarizeHealthByClass GERÇEK kalır (G3 dersi: mock'suz queryFn undefined
// dönerse RQ hata sayar — bu yüzden beforeEach'te fetchHealthProfiles'a
// HER ZAMAN bir varsayılan mockResolvedValue verilir).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { HealthProfileListRow } from '../../src/features/health/api';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';

// calendar.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix
// Select'in pointer-capture/scrollIntoView'ını sağlamıyor (şube/grup/durum
// filtreleri).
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
vi.mock('../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/health/api')>();
  return {
    ...actual,
    fetchHealthProfiles: vi.fn(),
    saveHealthProfile: vi.fn(),
    // G114 T6 (E1) — "Listeyi Yazdır" erişim kaydını (log_health_export RPC) yazdırmadan ÖNCE
    // çağırır; mock'lanmazsa gerçek supabase.rpc yerel API'ye gider ve yazdırma hiç başlamaz.
    logHealthExport: vi.fn(),
  };
});
// Y4-1 — "İlaç Kayıtları" sekmesi (IlacKayitlari) medication katmanını tüketir.
vi.mock('../../src/features/medication/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/medication/api')>();
  return { ...actual, fetchMedicationLogs: vi.fn(), logMedication: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchHealthProfiles, saveHealthProfile, logHealthExport, healthKeys } from '../../src/features/health/api';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { fetchMedicationLogs, logMedication } from '../../src/features/medication/api';
import { MEDICATION_METIN } from '../../src/features/medication/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import HealthPage from '../../src/routes/health';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import { UI_METIN } from '../../src/components/ui/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchHealthProfiles = vi.mocked(fetchHealthProfiles);
const mockedSaveHealthProfile = vi.mocked(saveHealthProfile);
const mockedLogHealthExport = vi.mocked(logHealthExport);
const mockedFetchMedicationLogs = vi.mocked(fetchMedicationLogs);
const mockedLogMedication = vi.mocked(logMedication);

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

function satir(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
  return {
    childId: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    shift: 'sabah',
    bloodType: null,
    allergies: null,
    allergyNotes: null,
    illnesses: null,
    dietNotes: null,
    medicationNotes: null,
    emergencyNotes: null,
    specialCondition: null,
    rizaVar: true,
    ...overrides,
  };
}

// calendar.test.tsx'teki statDegeri İLE AYNI kalıp — Stat bileşeni label+value'yu
// AYNI CardContent div'i altında iki kardeş <p> olarak render eder.
function statDegeri(etiket: string): string | null {
  const grid = screen.getByTestId('saglik-istatistik');
  const etiketEl = within(grid).getByText(etiket);
  return etiketEl.nextElementSibling?.textContent ?? null;
}

function renderPage(queryClient = createQueryClient(), adres = '/health') {
  const router = createMemoryRouter([{ path: '/health', element: <HealthPage /> }], {
    initialEntries: [adres],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G20 Faz 5B — bu ekran kolon YOK (yalnız filtre), tek kampüslü kalıp diğer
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
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchHealthProfiles.mockResolvedValue([]);
  mockedLogHealthExport.mockResolvedValue(undefined);
  mockedFetchMedicationLogs.mockResolvedValue([]);
});

describe('HealthPage — durumlar', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchHealthProfiles.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // classes-list.test.tsx'teki AYNI kalıp — createQueryClient'ın `retry: 1`
    // varsayımı (src/lib/query.ts) yüzünden `mockRejectedValueOnce` YETMEZ
    // (otomatik yeniden deneme 2. çağrıyı da tüketir) — sürekli reddeder,
    // "Tekrar dene" görününce mock başarıya çevrilir.
    mockedFetchHealthProfiles.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: HEALTH_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchHealthProfiles.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(HEALTH_METIN.bos.baslik)).toBeInTheDocument();
  });

  it('hiç öğrenci yoksa "Henüz öğrenci kaydı yok" gösterir', async () => {
    renderPage();
    expect(await screen.findByText(HEALTH_METIN.bos.baslik)).toBeInTheDocument();
  });
});

describe('HealthPage — istatistik şeridi', () => {
  it('3 profil fixture ile toplam/alerji/hastalık sayılarını doğru sayar', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([
      satir({ childId: 'c1', firstName: 'Alerjili', allergies: ['sut'] }),
      satir({ childId: 'c2', firstName: 'Hastalikli', illnesses: ['astim'] }),
      satir({ childId: 'c3', firstName: 'Saglikli' }),
    ]);
    renderPage();

    // `sayfa.baslik` başlığı yükleniyor/hata/boş/içerik DÖRT durumda da
    // render edilir (PageContainer title) — içerik hazır olana kadar
    // `saglik-istatistik` testid'ini beklemek gerekir, başlık metni DEĞİL.
    await screen.findByTestId('saglik-istatistik');
    expect(statDegeri(HEALTH_METIN.istatistik.toplamEtiket)).toBe('2');
    expect(statDegeri(HEALTH_METIN.istatistik.alerjiEtiket)).toBe('1');
    expect(statDegeri(HEALTH_METIN.istatistik.hastalikEtiket)).toBe('1');
  });
});

describe('HealthPage — filtre/arama', () => {
  it('arama tabloyu daraltır (ad üzerinden, büyük/küçük harf duyarsız)', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([
      satir({ childId: 'c1', firstName: 'Ada', lastName: 'Yılmaz' }),
      satir({ childId: 'c2', firstName: 'Bora', lastName: 'Kaya' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    expect(screen.getByText('Bora Kaya')).toBeInTheDocument();

    await user.type(screen.getByLabelText(HEALTH_METIN.filtre.aramaEtiket, { exact: false }), 'bora');

    expect(screen.queryByText('Ada Yılmaz')).not.toBeInTheDocument();
    expect(screen.getByText('Bora Kaya')).toBeInTheDocument();
  });

  it('"Hassasiyeti Olmayan Öğrenciler" filtresi yalnız sağlıklı öğrencileri gösterir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([
      satir({ childId: 'c1', firstName: 'Alerjili', allergies: ['sut'] }),
      satir({ childId: 'c2', firstName: 'Saglikli' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    // Sorgular `saglik-tablosu` testid'ine SCOPE'LANIR. Mutfak çıktısı raporu (`YemekhaneRaporu`,
    // saglik-istatistik.tsx) G114 T6'dan beri yalnız "Listeyi Yazdır" tıklanıp erişim kaydı
    // yazılınca DOM'a girer ve yazdırmadan sonra kalkar; bu test tıklamadığı için rapor DOM'da
    // yoktur. Kapsam yine tabloya daraltılır (sağlamlık): aynı ad ileride sayfada ikinci kez
    // görünürse scope'suz getByText "birden fazla eşleşme" verir ya da yanlış öğeyi ölçer.
    const tablo = await screen.findByTestId('saglik-tablosu');
    await within(tablo).findByText('Alerjili Yılmaz');
    expect(within(tablo).getByText('Saglikli Yılmaz')).toBeInTheDocument();

    await user.click(within(tablo).getByLabelText(HEALTH_METIN.filtre.durumEtiket));
    await user.click(await screen.findByRole('option', { name: HEALTH_METIN.filtre.durumYok }));

    expect(within(tablo).queryByText('Alerjili Yılmaz')).not.toBeInTheDocument();
    expect(within(tablo).getByText('Saglikli Yılmaz')).toBeInTheDocument();
  });

  it('arama sonucu boşsa "kayıt bulunamadı" mesajı gösterir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ childId: 'c1', firstName: 'Ada' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    await user.type(screen.getByLabelText(HEALTH_METIN.filtre.aramaEtiket, { exact: false }), 'yok-boyle-bir-ogrenci');

    expect(await screen.findByText(HEALTH_METIN.tablo.kayitBulunamadi)).toBeInTheDocument();
  });
});

describe('HealthPage — rıza yok satırı + düzenle modalı', () => {
  it('rıza yoksa satırda "Rıza yok" rozeti gösterir + modalda kaydet disabled + açıklama', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: false })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    expect(screen.getByText(HEALTH_METIN.tablo.rizaYokRozeti)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.tablo.duzenleTitle('Ada') }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(HEALTH_METIN.riza.kapaliAciklama)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: HEALTH_METIN.kaydet })).toBeDisabled();
  });

  it('rıza varsa modal alanları etkin ve kaydet saveHealthProfile\'ı doğru argümanlarla çağırır', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: true, dietNotes: null })]);
    mockedSaveHealthProfile.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Ada Yılmaz');
    expect(screen.queryByText(HEALTH_METIN.tablo.rizaYokRozeti)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.tablo.duzenleTitle('Ada') }));
    const dialog = await screen.findByRole('dialog');

    const dietInput = within(dialog).getByLabelText(HEALTH_METIN.alanlar.dietNotes.etiket, { exact: false });
    await user.type(dietInput, 'Laktozsuz');
    await user.click(within(dialog).getByRole('button', { name: HEALTH_METIN.kaydet }));

    await waitFor(() =>
      expect(mockedSaveHealthProfile).toHaveBeenCalledWith(
        'org-1',
        'child-1',
        expect.objectContaining({ dietNotes: 'Laktozsuz' }),
      ),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: healthKeys.list('org-1') });
    await screen.findByText(HEALTH_METIN.basariliKaydet);
  });
});

describe('HealthPage — yazdırma', () => {
  it('"Listeyi Yazdır" butonu window.print çağırır', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    // Erişim kaydı (await) yazdırmayı bir mikro-görev geciktirir: çağrı beklenir. Varsayılan
    // satırda alerji ve diyet notu yok, mutfak çıktısına giren satır sayısı 0'dır.
    await waitFor(() => expect(printSpy).toHaveBeenCalled());
    expect(mockedLogHealthExport).toHaveBeenCalledWith('org-1', 'yazdir', 0);
  });

  it('satırdaki "sağlık kartını yazdır" butonu window.print çağırır', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    await user.click(screen.getByRole('button', { name: HEALTH_METIN.tablo.yazdirTitle('Ada') }));

    // G114 T10: tek kart yazdırması erişim kaydından SONRA başlar; çağrı beklenir ve kayıt tek çocuk içindir.
    await waitFor(() => expect(printSpy).toHaveBeenCalled());
    expect(mockedLogHealthExport).toHaveBeenCalledWith('org-1', 'yazdir', 1);
  });

  // G93-E DÜZELTME TURU 1 — SaglikKartiYazdir de ortak `YazdirmaAnteti`yi
  // kullanır (A2-4); print-alanlari.test.tsx'teki SaglikIstatistik/EvrakOzet
  // kalıbının AYNISI burada da SaglikTablosu'nun kart yazdırma alanı için.
  it('satır kartı yazdırma antedi okul adı + belge adı içerir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Demo Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(HEALTH_METIN.saglikKarti.baslik)).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    await user.click(screen.getByRole('button', { name: HEALTH_METIN.tablo.yazdirTitle('Ada') }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('tek kart erişim kaydı reddedilirse window.print çağrılmaz, print alanı açılmaz ve hata toast\'ı gösterilir (G114 T10)', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    mockedLogHealthExport.mockRejectedValueOnce(new Error('yetkisiz'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Ada Yılmaz');
    await user.click(screen.getByRole('button', { name: HEALTH_METIN.tablo.yazdirTitle('Ada') }));

    expect(await screen.findByText(HEALTH_METIN.istatistik.erisimKaydiHata)).toBeInTheDocument();
    expect(mockedLogHealthExport).toHaveBeenCalledWith('org-1', 'yazdir', 1);
    expect(printSpy).not.toHaveBeenCalled();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});

// Y4-1 (Taşınanlar, P2) — /health iki sekme: "Sağlık Bilgileri" (varsayılan) + "İlaç Kayıtları".
describe('HealthPage — İlaç Kayıtları sekmesi', () => {
  it('varsayılan sekme Sağlık Bilgileri; ?sekme yokken ilaç listesi bağlanmaz', async () => {
    renderPage();
    expect(await screen.findByText(HEALTH_METIN.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: HEALTH_METIN.sekmeler.bilgiler })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: HEALTH_METIN.sekmeler.ilac })).toHaveAttribute('aria-selected', 'false');
    expect(mockedFetchMedicationLogs).not.toHaveBeenCalled();
  });

  it('?sekme=ilac İlaç Kayıtları sekmesini açar', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    renderPage(createQueryClient(), '/health?sekme=ilac');

    expect(screen.getByRole('tab', { name: HEALTH_METIN.sekmeler.ilac })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    expect(await within(panel).findByText(MEDICATION_METIN.ogrenciListesi.baslik)).toBeInTheDocument();
    expect(within(panel).getByText('Ada Yılmaz')).toBeInTheDocument();
    expect(mockedFetchMedicationLogs).toHaveBeenCalled();
  });

  it('owner rolünde form alanları görünür ve Kaydet logMedication\'ı çağırır', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: true })]);
    mockedLogMedication.mockResolvedValue('log-yeni');
    const user = userEvent.setup();
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    await user.click(await within(panel).findByText('Ada Yılmaz'));
    const ilacAlani = within(panel).getByLabelText(MEDICATION_METIN.ogrenciListesi.medicationLabel);
    expect(ilacAlani).toBeEnabled();
    await user.type(ilacAlani, 'Parasetamol 5ml');
    await user.click(within(panel).getByRole('button', { name: MEDICATION_METIN.ogrenciListesi.giveAria('Ada Yılmaz') }));

    // Y5-6 — "İlacı veren" boş bırakıldı: beşinci argüman null.
    await waitFor(() =>
      expect(mockedLogMedication).toHaveBeenCalledWith('org-1', 'child-1', 'Parasetamol 5ml', null, null),
    );
    expect(await within(panel).findByText(MEDICATION_METIN.ogrenciListesi.savedAlert)).toBeInTheDocument();
  });

  // Y5-6 (K-Y5-18 (a)) — "İlacı veren" alanı notun altında; dolu gönderilince
  // ad logMedication'ın beşinci argümanı olur (kırpılmış).
  it('"İlacı veren" dolu gönderilince logMedication beşinci argümanla adı alır', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: true })]);
    mockedLogMedication.mockResolvedValue('log-yeni');
    const user = userEvent.setup();
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    await user.click(await within(panel).findByText('Ada Yılmaz'));
    await user.type(within(panel).getByLabelText(MEDICATION_METIN.ogrenciListesi.medicationLabel), 'Ventolin');
    const verenAlani = within(panel).getByLabelText(MEDICATION_METIN.ogrenciListesi.givenByLabel);
    expect(verenAlani).toBeEnabled();
    await user.type(verenAlani, '  Ayşe Öğretmen ');
    await user.click(within(panel).getByRole('button', { name: MEDICATION_METIN.ogrenciListesi.giveAria('Ada Yılmaz') }));

    await waitFor(() =>
      expect(mockedLogMedication).toHaveBeenCalledWith('org-1', 'child-1', 'Ventolin', null, 'Ayşe Öğretmen'),
    );
  });

  it('listede givenByName doluyken "Veren: Ayşe Öğretmen" görünür', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: true })]);
    mockedFetchMedicationLogs.mockResolvedValue([
      {
        id: 'log-1',
        childId: 'child-1',
        medication: 'Ventolin',
        note: null,
        givenByName: 'Ayşe Öğretmen',
        givenAt: '2026-01-05T09:00:00Z',
      },
    ]);
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    expect(await within(panel).findByText('Veren: Ayşe Öğretmen')).toBeInTheDocument();
  });

  it('listede givenByName null iken "Veren" metni HİÇ yoktur', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: true })]);
    mockedFetchMedicationLogs.mockResolvedValue([
      {
        id: 'log-1',
        childId: 'child-1',
        medication: 'Ventolin',
        note: null,
        givenByName: null,
        givenAt: '2026-01-05T09:00:00Z',
      },
    ]);
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    expect(await within(panel).findByText('Ventolin')).toBeInTheDocument();
    expect(within(panel).queryByText(/Veren/)).not.toBeInTheDocument();
  });

  it('rızasız çocukta form kapalıdır ve uyarı görünür', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir({ rizaVar: false })]);
    const user = userEvent.setup();
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    await user.click(await within(panel).findByText('Ada Yılmaz'));

    expect(within(panel).getByText(MEDICATION_METIN.ogrenciListesi.rizaYokUyari)).toBeInTheDocument();
    expect(within(panel).getByLabelText(MEDICATION_METIN.ogrenciListesi.medicationLabel)).toBeDisabled();
    expect(
      within(panel).getByRole('button', { name: MEDICATION_METIN.ogrenciListesi.giveAria('Ada Yılmaz') }),
    ).toBeDisabled();
    expect(mockedLogMedication).not.toHaveBeenCalled();
  });

  it('ilaç kayıtları sorgusu hata verirse sekme içinde hata + Tekrar dene gösterir', async () => {
    mockedFetchMedicationLogs.mockRejectedValue(new Error('boom'));
    renderPage(createQueryClient(), '/health?sekme=ilac');

    const panel = screen.getByRole('tabpanel');
    expect(
      await within(panel).findByRole('button', { name: MEDICATION_METIN.hata.tekrarDene }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(within(panel).getByText(MEDICATION_METIN.hata.baslik)).toBeInTheDocument();
  });
});

// Y6-7 kartı K-Y6-20 envanter 1 ve 2, G8 — masaüstünde disk şifrelemesi açık değilken sayfanın gövdesi "kilitli"
// durumunu gösterir: sağlık listesi ve ilaç kayıtları sorgusu HİÇ atılmaz, sekmeler, yazdırma ve Excel çizilmez.
describe('HealthPage — sağlık kilidi (Y6-7)', () => {
  function sahteKopru(ilk: DiskSifrelemeDurumu) {
    let durum = ilk;
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => durum),
      diskSifrelemeYenile: vi.fn(async () => durum),
    } as unknown as IlkadimKoprusu;
    return { degistir: (yeni: DiskSifrelemeDurumu) => (durum = yeni) };
  }

  afterEach(() => {
    delete window.ilkadim;
  });

  it('envanter 1: kilitliyken gövde kilitli, sağlık listesi sorgusu atılmaz, sekme ve yazdırma yok', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderPage();
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: MASAUSTU_METIN.diskSifreleme.nasilAcilir })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText('Ada Yılmaz')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon })).not.toBeInTheDocument();
    expect(mockedFetchHealthProfiles).not.toHaveBeenCalled();
    expect(mockedFetchMedicationLogs).not.toHaveBeenCalled();
  });

  it('envanter 2: ?sekme=ilac adresi de kilitli ekrana varır, ilaç kayıtları sorgusu atılmaz', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'okunamadi' });
    renderPage(createQueryClient(), '/health?sekme=ilac');
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.queryByText(MEDICATION_METIN.ogrenciListesi.baslik)).not.toBeInTheDocument();
    expect(mockedFetchMedicationLogs).not.toHaveBeenCalled();
    expect(mockedFetchHealthProfiles).not.toHaveBeenCalled();
  });

  it('köprü yanıtı gelmeden iskelet gösterir, kilitli durum görünmez ve sorgu atılmaz', () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(() => new Promise<DiskSifrelemeDurumu>(() => {})),
      diskSifrelemeYenile: vi.fn(),
    } as unknown as IlkadimKoprusu;
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.kilitli.baslik)).not.toBeInTheDocument();
    expect(mockedFetchHealthProfiles).not.toHaveBeenCalled();
  });

  it('kilit kalkınca liste sayfa yenilenmeden gelir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([satir()]);
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderPage();
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect((await screen.findAllByText('Ada Yılmaz')).length).toBeGreaterThan(0);
    expect(screen.queryByText(UI_METIN.kilitli.baslik)).not.toBeInTheDocument();
    expect(mockedFetchHealthProfiles).toHaveBeenCalled();
  });

  it('şifreleme açıkken ekran bugünkü gibi çalışır', async () => {
    sahteKopru({ durum: 'acik' });
    renderPage();
    expect(await screen.findByText(HEALTH_METIN.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.kilitli.baslik)).not.toBeInTheDocument();
  });
});
