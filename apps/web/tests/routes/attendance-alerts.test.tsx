// apps/web/tests/routes/attendance-alerts.test.tsx
// G24 Faz 5 (Görev 5) — `/attendance/alerts` yönetici uyarı ekranı. Kalıp:
// attendance-mazeret.test.tsx (dört durum + self-döndüren org/location
// mock'ları + Toaster ile gerçek toast doğrulaması). `features/attendance-
// alerts/api` PARTIAL mock'lanır (`attendanceAlertKeys`/`ALERT_SEKME_
// DURUMLARI` GERÇEK kalır — saf veri, ağ çağrısı yapmaz); `@shared/
// attendance-alerts:renderSablon` de GERÇEK (saf fonksiyon) — yalnız
// önizleme diyaloğunun gerçekten `renderSablon`'u KULLANDIĞINI kanıtlar.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { AttendanceAlertDetayRow, AlertTemplateRow } from '../../src/features/attendance-alerts/api';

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
vi.mock('../../src/features/attendance-alerts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance-alerts/api')>();
  return {
    ...actual,
    fetchAttendanceAlertDetaylari: vi.fn(),
    fetchAlertTemplates: vi.fn(),
    generateAlertLetter: vi.fn(),
    signAlertLetterUrl: vi.fn(),
    cancelAttendanceAlert: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchAttendanceAlertDetaylari,
  fetchAlertTemplates,
  generateAlertLetter,
  signAlertLetterUrl,
  cancelAttendanceAlert,
} from '../../src/features/attendance-alerts/api';
import { createQueryClient } from '../../src/lib/query';
import { SEKME_GRUPLARI } from '../../src/components/layout/sekme-katalogu';
import { Toaster } from '../../src/components/ui/toast';
import { ATTENDANCE_ALERT_METIN } from '../../src/features/attendance-alerts/messages';
import AttendanceAlertsPage from '../../src/routes/attendance/alerts';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchDetaylari = vi.mocked(fetchAttendanceAlertDetaylari);
const mockedFetchTemplates = vi.mocked(fetchAlertTemplates);
const mockedGenerateAlertLetter = vi.mocked(generateAlertLetter);
const mockedSignAlertLetterUrl = vi.mocked(signAlertLetterUrl);
const mockedCancelAttendanceAlert = vi.mocked(cancelAttendanceAlert);

const K = ATTENDANCE_ALERT_METIN.uyariEkrani;

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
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

function row(overrides: Partial<AttendanceAlertDetayRow> = {}): AttendanceAlertDetayRow {
  return {
    id: 'alert-1',
    organizationId: 'org-1',
    childId: 'child-1',
    ruleId: 'rule-1',
    donem: '2026-2027',
    tetiklenmeTarihi: '2026-08-10',
    devamsizlikGunSayisi: 5,
    aliciGuardianId: 'guardian-1',
    kanal: 'resmi_yazi',
    durum: 'bekliyor',
    gonderimTarihi: null,
    hataMesaji: null,
    belgePath: null,
    iptalNotu: null,
    createdAt: '2026-08-10T08:00:00.000Z',
    cocukAdi: 'Zeynep',
    cocukSoyadi: 'Aydın',
    kuralEsik: 5,
    kuralSayimTipi: 'toplam',
    kuralKanal: 'resmi_yazi',
    kuralLocationId: null,
    aliciAdi: 'Fatma Aydın',
    // Ö3-3 (Oturum 3 Opus) — resmî yazı önizlemesindeki [Sınıf]/[Kampüs Adı]
    // belirteçlerini GERÇEK değerle doldurmak için eklendi.
    sinifAdi: 'Kelebekler Sınıfı',
    kampusAdi: 'Merkez Kampüs',
    ...overrides,
  };
}

function template(overrides: Partial<AlertTemplateRow> = {}): AlertTemplateRow {
  return {
    id: 'tpl-1',
    organizationId: 'org-1',
    tip: 'resmi_yazi',
    icerik: 'Sayın [Veli Adı], [Öğrenci Adı] toplam [Gün Sayısı] gün devamsız kalmıştır. [Devamsızlık Tarihleri]',
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-08-01T08:00:00.000Z',
    ...overrides,
  };
}

// Gerçek RLS'in yaptığını taklit eder — mock, durumlar dizisine göre süzer
// (tests'in `fetchAttendanceAlertDetaylari('org-1', durumlar)` çağrısındaki
// GERÇEK davranışı, tek bir sabit fikstürden türetir).
function kurulumFetch(tumRows: AttendanceAlertDetayRow[]) {
  mockedFetchDetaylari.mockImplementation(async (_orgId, durumlar) => tumRows.filter((r) => durumlar.includes(r.durum)));
}

function renderPage(queryClient = createQueryClient(), initialPath = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AttendanceAlertsPage /> },
      { path: '/children/:childId', element: <p>Öğrenci detayı</p> },
    ],
    { initialEntries: [initialPath] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationsValue());
  mockedFetchDetaylari.mockResolvedValue([]);
  mockedFetchTemplates.mockResolvedValue([]);
});

describe('AttendanceAlertsPage — üç durum + sekmeler', () => {
  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchDetaylari.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: SEKME_GRUPLARI.yoklama.grupEtiket });
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchDetaylari.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: K.hata.tekrarDene }, { timeout: 3000 });
    mockedFetchDetaylari.mockResolvedValue([]);
    await user.click(tekrarDene);

    await waitFor(() => expect(screen.queryByText(K.hata.baslik)).not.toBeInTheDocument());
  });

  it('Bekleyen sekmesi boşsa sekmeye özel boş durum metni gösterir', async () => {
    kurulumFetch([]);
    renderPage();
    expect(await screen.findByText(K.bos.bekleyen.baslik)).toBeInTheDocument();
  });

  it('üç sekme render edilir; ?sekme= ile doğrudan Hatalı sekmesi açılır', async () => {
    kurulumFetch([row({ id: 'a-hata', durum: 'hata', hataMesaji: 'sablon_yok' })]);
    renderPage(createQueryClient(), '/?sekme=hatali');

    expect(await screen.findByRole('tab', { name: K.sekmeler.bekleyen })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: K.sekmeler.gonderilen })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: K.sekmeler.hatali })).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchDetaylari).toHaveBeenCalledWith('org-1', ['hata', 'iptal']));
  });

  it('geçersiz ?sekme= değeri sessizce Bekleyen sekmesine düşer', async () => {
    kurulumFetch([]);
    renderPage(createQueryClient(), '/?sekme=xyz');
    await waitFor(() => expect(mockedFetchDetaylari).toHaveBeenCalledWith('org-1', ['bekliyor']));
  });

  it('sekme tıklaması ?sekme= parametresini değiştirir (Gönderilen)', async () => {
    kurulumFetch([]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(K.bos.bekleyen.baslik);

    await user.click(screen.getByRole('tab', { name: K.sekmeler.gonderilen }));
    await waitFor(() => expect(mockedFetchDetaylari).toHaveBeenCalledWith('org-1', ['gonderildi']));
    expect(await screen.findByText(K.bos.gonderilen.baslik)).toBeInTheDocument();
  });
});

describe('AttendanceAlertsPage — sekme paneli (G93-B-2)', () => {
  it('varsayılan (Bekleyen) panel sarmalayıcısı role=tabpanel + aria-labelledby taşır', async () => {
    kurulumFetch([row()]);
    renderPage();

    const cubuk = await screen.findByRole('tablist');
    const secili = within(cubuk).getByRole('tab', { selected: true });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', secili.id);
    expect(document.getElementById(secili.getAttribute('aria-controls')!)).toBe(panel);
  });
});

describe('AttendanceAlertsPage — Yazı üretimi hatası', () => {
  it('Yazıyı üret hatasında toast "Hatalı & İptal" sekmesine taşındığını bildirir', async () => {
    kurulumFetch([row()]);
    mockedFetchTemplates.mockResolvedValue([template()]);
    mockedGenerateAlertLetter.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: K.aksiyon.yaziUret }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: K.aksiyon.yaziUret }));

    expect(await screen.findByText(/Yazı üretilemedi — kayıt "Hatalı & İptal" sekmesine taşındı\./)).toBeInTheDocument();
  });
});

describe('AttendanceAlertsPage — Resmî yazı (Ö-1 önizleme bekçisi)', () => {
  it('önizleme diyaloğu açılmadan generateAlertLetter ÇAĞRILMIYOR; önizlemede sablon + gün sayısı görünür', async () => {
    kurulumFetch([row({ id: 'alert-2', kanal: 'resmi_yazi', kuralKanal: 'resmi_yazi' })]);
    mockedFetchTemplates.mockResolvedValue([template()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: K.aksiyon.yaziUret }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Fatma Aydın, Zeynep Aydın toplam 5 gün devamsız kalmıştır\./)).toBeInTheDocument();
    expect(mockedGenerateAlertLetter).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: K.aksiyon.yaziUret }));
    await waitFor(() => expect(mockedGenerateAlertLetter).toHaveBeenCalledWith('org-1', 'alert-2'));
  });

  // Ö3-3 (Oturum 3 Opus) — [Sınıf]/[Kampüs Adı] artık GERÇEK değerle dolar
  // (eskiden ikisi de her zaman boş bırakılıyordu); [Devamsızlık Tarihleri] +
  // [Müdür Adı] hâlâ AYNI ORTAK yer-tutucuyla işaretlenir (istemci bu ikisini
  // ÇÖZEMEZ — dosya başı yorumu).
  it('Ö3-3: önizlemede [Sınıf]/[Kampüs Adı] GERÇEK değerle dolar; [Devamsızlık Tarihleri]/[Müdür Adı] ORTAK yer-tutucuyla işaretlenir', async () => {
    kurulumFetch([
      row({
        id: 'alert-5',
        kanal: 'resmi_yazi',
        kuralKanal: 'resmi_yazi',
        sinifAdi: 'Kelebekler Sınıfı',
        kampusAdi: 'Merkez Kampüs',
      }),
    ]);
    mockedFetchTemplates.mockResolvedValue([
      template({
        icerik:
          '[Öğrenci Adı], [Sınıf] sınıfında, [Kampüs Adı] kampüsünde okuyor. [Devamsızlık Tarihleri] [Müdür Adı]',
      }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: K.aksiyon.yaziUret }));

    const dialog = await screen.findByRole('dialog');
    const onizlemeMetni = await within(dialog).findByText(/Kelebekler Sınıfı sınıfında/);
    const tamMetin = onizlemeMetni.textContent ?? '';
    expect(tamMetin).toContain('Zeynep Aydın, Kelebekler Sınıfı sınıfında, Merkez Kampüs kampüsünde okuyor.');

    const yerTutucu = ATTENDANCE_ALERT_METIN.yaziOnizleme.otomatikDolanYerTutucu;
    const tekrarSayisi = tamMetin.split(yerTutucu).length - 1;
    expect(tekrarSayisi).toBe(2); // [Devamsızlık Tarihleri] + [Müdür Adı]
  });
});

describe('AttendanceAlertsPage — İptal (D9)', () => {
  it('not boşken onay disabled; dolduğunda cancelAttendanceAlert doğru payload ile çağrılır; D9 uyarısı görünür', async () => {
    kurulumFetch([row()]);
    mockedCancelAttendanceAlert.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: K.aksiyon.iptal }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(ATTENDANCE_ALERT_METIN.iptalDialog.kalicilikUyarisi)).toBeInTheDocument();
    const onayButonu = within(dialog).getByRole('button', { name: ATTENDANCE_ALERT_METIN.iptalDialog.onayla });
    expect(onayButonu).toBeDisabled();

    await user.type(within(dialog).getByLabelText(ATTENDANCE_ALERT_METIN.iptalDialog.notEtiketi, { exact: false }), 'Veli aradı.');
    await user.click(onayButonu);

    await waitFor(() =>
      expect(mockedCancelAttendanceAlert).toHaveBeenCalledWith({
        organizationId: 'org-1',
        alertId: 'alert-1',
        iptalNotu: 'Veli aradı.',
      }),
    );
  });
});

describe('AttendanceAlertsPage — Hatalı & İptal sekmesi (eşleme bekçisi, ZORUNLU)', () => {
  it("hata_mesaji='arsivleme_hatasi' Türkçe gösterilir, ham literal ekranda YOK", async () => {
    kurulumFetch([row({ id: 'a-hata', durum: 'hata', hataMesaji: 'arsivleme_hatasi' })]);
    renderPage(createQueryClient(), '/?sekme=hatali');

    expect(await screen.findByText('Belge üretildi ama arşive yüklenemedi.')).toBeInTheDocument();
    expect(screen.queryByText('arsivleme_hatasi')).not.toBeInTheDocument();
  });

  it('bilinmeyen bir kod genel metne düşer, ham kod ekranda YOK', async () => {
    kurulumFetch([row({ id: 'a-hata2', durum: 'hata', hataMesaji: '70 BAŞARISIZ' })]);
    renderPage(createQueryClient(), '/?sekme=hatali');

    expect(await screen.findByText('Yazı üretilemedi. Lütfen tekrar deneyin.')).toBeInTheDocument();
    expect(screen.queryByText('70 BAŞARISIZ')).not.toBeInTheDocument();
  });

  it("durum==='hata' satırında 'Yeniden dene' düğmesi var, İptal düğmesi YOK", async () => {
    kurulumFetch([row({ id: 'a-hata3', durum: 'hata', hataMesaji: 'sablon_yok' })]);
    renderPage(createQueryClient(), '/?sekme=hatali');

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: K.aksiyon.yenidenDene })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: K.aksiyon.iptal })).not.toBeInTheDocument();
  });

  it("durum==='iptal' satırında iptalNotu görünür, aksiyon YOK", async () => {
    kurulumFetch([row({ id: 'a-iptal', durum: 'iptal', iptalNotu: 'Veli telefonla bilgilendirildi.' })]);
    renderPage(createQueryClient(), '/?sekme=hatali');

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByText('Veli telefonla bilgilendirildi.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: K.aksiyon.iptal })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: K.aksiyon.yenidenDene })).not.toBeInTheDocument();
  });
});

describe('AttendanceAlertsPage — Gönderilen sekmesi', () => {
  it("resmi_yazi satırında 'Üretildi — elden teslim' + indir düğmesi görünür → signAlertLetterUrl çağrılır", async () => {
    kurulumFetch([
      row({
        id: 'alert-3',
        kanal: 'resmi_yazi',
        kuralKanal: 'resmi_yazi',
        durum: 'gonderildi',
        gonderimTarihi: '2026-08-10T09:00:00.000Z',
        belgePath: 'org-1/devamsizlik-yazilari/alert-3.pdf',
      }),
    ]);
    mockedSignAlertLetterUrl.mockResolvedValue('https://ornek.test/imzali.pdf');
    window.open = vi.fn();
    const user = userEvent.setup();
    renderPage(createQueryClient(), '/?sekme=gonderilen');

    await screen.findByText(ATTENDANCE_ALERT_METIN.uretildiEldenTeslim);
    await user.click(screen.getByRole('button', { name: K.aksiyon.yaziIndir }));

    await waitFor(() => expect(mockedSignAlertLetterUrl).toHaveBeenCalledWith('org-1', 'alert-3'));
    expect(window.open).toHaveBeenCalledWith('https://ornek.test/imzali.pdf', '_blank', 'noopener,noreferrer');
  });
});
