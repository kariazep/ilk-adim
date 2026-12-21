// apps/web/tests/routes/settings-attendance-alerts.test.tsx
// /settings/isleyis/devamsizlik (G24 Faz 4, Görev 4) — Ayarlar "Devamsızlık"
// sekmesi. Kalıp: settings-bulletins.test.tsx BİREBİR (üç durum, RHF
// `values` + `keepDirtyValues`, KaydedilmemisUyari) + Ö-3 regresyon
// bekçisi (kampüs filtresi payload'ı DEĞİŞTİRMEZ) + D6 bilinmeyen belirteç.
//
// ⚠ Fikstür id'leri (org/rule/template/location) `@shared/attendance-alerts`
// şemalarının `UUID_BICIM_REGEX` kapısından GEÇMEK ZORUNDA — 'org-1' gibi
// okunabilir-ama-geçersiz id'ler zodResolver'ı SESSİZCE reddeder (submit
// hiç çağrılmaz, mutation asla tetiklenmez). Bu yüzden BURADA (diğer
// settings-*.test.tsx dosyalarından FARKLI olarak) gerçek biçimli UUID'ler
// kullanılır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// jsdom PointerEvent yakalama API'lerini sağlamıyor; Radix Select SelectItem
// tıklamasında bunları çağırıyor (@radix-ui/react-select) — children-form.
// test.tsx/children-list.test.tsx/transport.test.tsx İLE AYNI dosya-yerel
// kalıp (tests/setup.ts BU GÖREVİN KAPSAMI DIŞINDA — 13 dosyalık liste).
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
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { AlertRuleRow, AlertTemplateRow } from '../../src/features/attendance-alerts/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/attendance-alerts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance-alerts/api')>();
  return {
    ...actual,
    fetchAlertRules: vi.fn(),
    fetchAlertTemplates: vi.fn(),
    saveAlertRules: vi.fn(),
    saveAlertTemplate: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchAlertRules,
  fetchAlertTemplates,
  saveAlertRules,
  saveAlertTemplate,
} from '../../src/features/attendance-alerts/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import {
  ATTENDANCE_ALERT_METIN,
  formatPasifKuralUyari,
  formatBilinmeyenBelirtecHatasi,
} from '../../src/features/attendance-alerts/messages';
import AttendanceAlertsSettingsPage from '../../src/routes/settings/isleyis/devamsizlik';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchAlertRules = vi.mocked(fetchAlertRules);
const mockedFetchAlertTemplates = vi.mocked(fetchAlertTemplates);
const mockedSaveAlertRules = vi.mocked(saveAlertRules);
const mockedSaveAlertTemplate = vi.mocked(saveAlertTemplate);

const K = ATTENDANCE_ALERT_METIN;

const ORG_ID = '11111111-1111-1111-1111-111111111111';
const RULE_ILK_ID = '22222222-2222-2222-2222-222222222221';
const RULE_RESMI_ID = '22222222-2222-2222-2222-222222222222';
const RULE_GENEL_ID = '22222222-2222-2222-2222-222222222223';
const RULE_L2_ID = '22222222-2222-2222-2222-222222222224';
const TMPL_RESMI_ID = '33333333-3333-3333-3333-333333333332';
const LOC_1_ID = '44444444-4444-4444-4444-444444444441';
const LOC_2_ID = '44444444-4444-4444-4444-444444444442';

function membership(role: Membership['role']): Membership {
  return {
    organizationId: ORG_ID,
    role,
    organization: { id: ORG_ID, name: 'Yıldız Anaokulu', logoUrl: null },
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

function rule(overrides: Partial<AlertRuleRow> = {}): AlertRuleRow {
  return {
    id: RULE_ILK_ID,
    organizationId: ORG_ID,
    locationId: null,
    esikGunSayisi: 5,
    sayimTipi: 'toplam',
    bildirimTipi: 'resmi_yazi',
    sablonId: TMPL_RESMI_ID,
    sablonTip: 'resmi_yazi',
    aktif: true,
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    ...overrides,
  };
}

function template(overrides: Partial<AlertTemplateRow> = {}): AlertTemplateRow {
  return {
    id: TMPL_RESMI_ID,
    organizationId: ORG_ID,
    tip: 'resmi_yazi',
    icerik: 'Sayın [Veli Adı], [Öğrenci Adı] [Gün Sayısı] gün devamsızlık yaptı.',
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    ...overrides,
  };
}

// İki kural (5 ve 10 gün) — ikisi de resmî yazı; tek şablon (resmî yazı).
const VARSAYILAN_KURALLAR: AlertRuleRow[] = [
  rule({ id: RULE_ILK_ID, esikGunSayisi: 5 }),
  rule({ id: RULE_RESMI_ID, esikGunSayisi: 10 }),
];

const VARSAYILAN_SABLONLAR: AlertTemplateRow[] = [template()];

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/settings/isleyis/devamsizlik', element: <AttendanceAlertsSettingsPage /> },
      { path: '/settings/hesabim', element: <p>Profil Sayfası</p> },
    ],
    { initialEntries: ['/settings/isleyis/devamsizlik'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function selectSec(user: ReturnType<typeof userEvent.setup>, tetikleyici: HTMLElement, etiket: string | RegExp) {
  await user.click(tetikleyici);
  const listbox = await screen.findByRole('listbox');
  await user.click(within(listbox).getByRole('option', { name: etiket }));
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationsValue());
});

describe('AttendanceAlertsSettingsPage — owner', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
  });

  it('yüklenirken iskelet gösterir', () => {
    mockedFetchAlertRules.mockReturnValue(new Promise(() => {}));
    mockedFetchAlertTemplates.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchAlertRules.mockRejectedValue(new Error('boom'));
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: K.ayarlar.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    await user.click(tekrarDene);

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
  });

  it('hazır: SettingsShell render edilir ("Devamsızlık" sayfa şeridi + mevcut kurallar)', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
    expect(
      screen.getByRole('heading', { level: 1, name: SETTINGS_METIN.gruplar.isleyis.ad }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.isleyis.sayfalar.devamsizlik.ad }),
    ).toBeInTheDocument();
    // Mevcut kurallar render ediliyor (eşik alanları dolu geliyor).
    const esikAlanlari = screen.getAllByLabelText(K.ayarlar.kurallar.alanlar.esik.etiket);
    expect(esikAlanlari).toHaveLength(2);
    expect(esikAlanlari[0]).toHaveValue(5);
    expect(esikAlanlari[1]).toHaveValue(10);
  });

  it('Ö-3 (ZORUNLU regresyon bekçisi): kampüs filtresi payload\'ı DEĞİŞTİRMİYOR — filtreleyip kaydet TAM listeyi gönderir', async () => {
    mockedUseLocations.mockReturnValue(
      locationsValue({
        canSelectAll: true,
        locations: [
          {
            id: LOC_1_ID,
            organizationId: ORG_ID,
            name: 'Kampüs 1',
            code: null,
            city: null,
            district: null,
            address: null,
            phone: null,
            email: null,
            capacity: null,
            isActive: true,
          },
          {
            id: LOC_2_ID,
            organizationId: ORG_ID,
            name: 'Kampüs 2',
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
      }),
    );
    const kurallar: AlertRuleRow[] = [
      rule({ id: RULE_GENEL_ID, locationId: null, esikGunSayisi: 5 }),
      rule({ id: RULE_L2_ID, locationId: LOC_2_ID, esikGunSayisi: 7 }),
    ];
    mockedFetchAlertRules.mockResolvedValue(kurallar);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    mockedSaveAlertRules.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
    expect(screen.getAllByLabelText(K.ayarlar.kurallar.alanlar.esik.etiket)).toHaveLength(2);

    // Filtreyi "Kampüs 2"ye daralt — org-geneli (rule-genel) satırı görünümden kalkar.
    const filtreTetik = screen.getByRole('combobox', { name: K.ayarlar.kurallar.kampusFiltresiEtiket });
    await selectSec(user, filtreTetik, 'Kampüs 2');
    expect(screen.getAllByLabelText(K.ayarlar.kurallar.alanlar.esik.etiket)).toHaveLength(1);

    // Kaydet — payload YİNE DE org'un TAM (2 satırlık) listesini taşımalı.
    // KÜÇÜK-5 (Oturum 3 Opus): erişilebilir ad artık aria-label'dan gelir
    // (görünür metin "Kaydet" AYNI kalır) — bu yüzden `name:` sorgusu
    // `kaydetAriaEtiketi`yi kullanır (`kaydetButonu` DEĞİL).
    const kurallarBolum = document.getElementById('ayar-uyari-kurallar') as HTMLElement;
    await user.click(within(kurallarBolum).getByRole('button', { name: K.ayarlar.kurallar.kaydetAriaEtiketi }));

    await waitFor(() => expect(mockedSaveAlertRules).toHaveBeenCalledTimes(1));
    const payload = mockedSaveAlertRules.mock.calls[0]![0];
    expect(payload.rules).toHaveLength(2);
    expect(payload.rules.map((r) => r.id).sort()).toEqual([RULE_GENEL_ID, RULE_L2_ID].sort());
  });

  it('"Kaldır" → onay diyaloğu "N kural pasifleştirilecek" metnini gösterir', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    mockedSaveAlertRules.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
    const kurallarBolum = document.getElementById('ayar-uyari-kurallar') as HTMLElement;
    const kaldirButonlari = within(kurallarBolum).getAllByRole('button', { name: K.ayarlar.kurallar.kaldirButonu });
    await user.click(kaldirButonlari[0]!);

    expect(await screen.findByText(K.ayarlar.kurallar.geriAlButonu)).toBeInTheDocument();

    await user.click(within(kurallarBolum).getByRole('button', { name: K.ayarlar.kurallar.kaydetAriaEtiketi }));

    expect(await screen.findByText(formatPasifKuralUyari(1))).toBeInTheDocument();
  });

  it('eposta/uygulama_ici seçenekleri disabled ve "Yakında" rozetli', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
    const kanalTetikleyicileri = screen.getAllByRole('combobox', { name: K.ayarlar.kurallar.alanlar.kanal.etiket });
    await user.click(kanalTetikleyicileri[0]!);
    const listbox = await screen.findByRole('listbox');

    const epostaSecenegi = within(listbox).getByRole('option', { name: new RegExp(K.kanalEtiketleri.eposta) });
    expect(epostaSecenegi).toHaveAttribute('aria-disabled', 'true');
    expect(within(epostaSecenegi).getByText(K.ayarlar.kurallar.yakindaRozeti)).toBeInTheDocument();

    const uygulamaIciSecenegi = within(listbox).getByRole('option', {
      name: new RegExp(K.kanalEtiketleri.uygulama_ici),
    });
    expect(uygulamaIciSecenegi).toHaveAttribute('aria-disabled', 'true');

    const resmiYaziSecenegi = within(listbox).getByRole('option', { name: K.kanalEtiketleri.resmi_yazi });
    expect(resmiYaziSecenegi).not.toHaveAttribute('aria-disabled', 'true');

    // Kanal listesi TAM üç seçenektir (E-posta, Resmî Yazı, Uygulama İçi).
    expect(within(listbox).getAllByRole('option')).toHaveLength(3);
  });

  it('şablon: bilinmeyen belirteç alan hatası gösterir ve Kaydet disabled olur; geçerli metinde Kaydet çalışır', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    mockedSaveAlertTemplate.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    // G55 Dalga 3 — Resmî yazı şablon bölümü varsayılan KAPALI (KatlanirBolum);
    // içindeki "Kaydet" butonu bir `getByRole` sorgusu olduğundan (hidden
    // içerik erişilebilirlik ağacında YOK) bölüm önce açılır.
    await user.click(await screen.findByRole('button', { name: K.ayarlar.sablon.resmiYaziBaslik, expanded: false }));

    const sablonAlani = await screen.findByLabelText(K.ayarlar.sablon.resmiYaziBaslik);
    const sablonBolum = document.getElementById('ayar-uyari-resmi-yazi-sablonu') as HTMLElement;
    // KÜÇÜK-5 (Oturum 3 Opus): erişilebilir ad `kaydetAriaEtiketiResmiYazi`'den
    // gelir (görünür metin "Kaydet" AYNI kalır, kurallar bölümüyle
    // AYRIŞTIRILMASI için).
    const kaydetButonu = within(sablonBolum).getByRole('button', { name: K.ayarlar.sablon.kaydetAriaEtiketiResmiYazi });

    // `[`/`]` userEvent.type'ın özel tuş sözdizimiyle çakışır (klavye ayrıştırıcı
    // hatası verir) — fireEvent.change ile ham değer set edilir (RHF field.onChange
    // bunu native 'change' event'i olarak yakalar).
    fireEvent.change(sablonAlani, { target: { value: 'Merhaba [Kan Grubu] mesajı' } });

    expect(await screen.findByText(formatBilinmeyenBelirtecHatasi(['[Kan Grubu]']))).toBeInTheDocument();
    expect(kaydetButonu).toBeDisabled();

    fireEvent.change(sablonAlani, { target: { value: '[Öğrenci Adı] [Gün Sayısı] gün devamsız.' } });

    await waitFor(() => expect(kaydetButonu).not.toBeDisabled());
    await user.click(kaydetButonu);

    await waitFor(() =>
      expect(mockedSaveAlertTemplate).toHaveBeenCalledWith({
        organizationId: ORG_ID,
        tip: 'resmi_yazi',
        icerik: '[Öğrenci Adı] [Gün Sayısı] gün devamsız.',
      }),
    );
  });

  // KÜÇÜK-5 (Oturum 3 Opus): iki "Kaydet" butonunun GÖRÜNÜR metni AYNI kalır
  // (ikisi de "Kaydet" gösterir — ekranda 2 aynı-görünen buton VAR) ama her
  // birinin erişilebilir adı (aria-label) FARKLI — ekran okuyucu kullanıcısı
  // hangi "Kaydet"in hangi bölüme ait olduğunu ayırt edebilir.
  it('iki "Kaydet" butonunun görünür metni AYNI ("Kaydet"), erişilebilir adı (aria-label) İKİSİ DE FARKLI', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });

    // G55 Dalga 3 — Resmî yazı şablon bölümü varsayılan KAPALI; içindeki
    // "Kaydet" butonu görünür olsun diye açılır (Kurallar bölümü zaten açık,
    // `kurallarKaydet` bu adıma İHTİYAÇ DUYMAZ).
    await user.click(screen.getByRole('button', { name: K.ayarlar.sablon.resmiYaziBaslik, expanded: false }));

    // Her biri kendi FARKLI erişilebilir adıyla (aria-label) TEK BAŞINA
    // bulunabilir — `getByRole`'ün `name:` filtresi ACCESSIBLE NAME'e
    // (aria-label VARSA ondan) bakar, görünür metne DEĞİL.
    const kurallarKaydet = screen.getByRole('button', { name: K.ayarlar.kurallar.kaydetAriaEtiketi });
    const resmiKaydet = screen.getByRole('button', { name: K.ayarlar.sablon.kaydetAriaEtiketiResmiYazi });

    // AMA ikisinin de GÖRÜNÜR metni (textContent) AYNI — "Kaydet" — kalır;
    // erişilebilir addan BAĞIMSIZ, ekranda görünen etiket DEĞİŞMEDİ.
    expect(kurallarKaydet.textContent).toBe(K.ayarlar.kurallar.kaydetButonu);
    expect(resmiKaydet.textContent).toBe(K.ayarlar.sablon.kaydetButonu);
    expect(kurallarKaydet.textContent).toBe(resmiKaydet.textContent);

    // İki aria-label birbirinden FARKLI (aynı metne düşmedi).
    const etiketler = [K.ayarlar.kurallar.kaydetAriaEtiketi, K.ayarlar.sablon.kaydetAriaEtiketiResmiYazi];
    expect(new Set(etiketler).size).toBe(2);
  });

  it('önizleme renderSablon çıktısını (ÖRNEK_DEGERLER ile doldurulmuş) gösterir', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    renderPage();

    const sablonAlani = await screen.findByLabelText(K.ayarlar.sablon.resmiYaziBaslik);
    fireEvent.change(sablonAlani, { target: { value: '[Öğrenci Adı] geldi' } });

    expect(await screen.findByText('Ayşe Yılmaz geldi')).toBeInTheDocument();
  });

  // G55 Dalga 3 (spec §5.4) — Resmî yazı şablonu artık katlı (varsayılan
  // kapalı); Kurallar açık kalır. Katlı bölüm açılınca SablonDuzenleyici
  // formu görünür VE tek h2 (KatlanirBolum'un kendi başlığı +
  // SablonDuzenleyici'nin `baslikGizli` ile bastırılmış h2'si — çift başlık YOK).
  it('Resmî yazı şablon bölümü kapalı başlar; açıldığında form görünür ve tek h2', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });

    const resmiDugmesi = screen.getByRole('button', { name: K.ayarlar.sablon.resmiYaziBaslik });
    expect(resmiDugmesi).toHaveAttribute('aria-expanded', 'false');

    await user.click(resmiDugmesi);
    expect(resmiDugmesi).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByLabelText(K.ayarlar.sablon.resmiYaziBaslik)).toBeInTheDocument();

    // Tek h2: KatlanirBolum başlığı h2, SablonDuzenleyici'nin KENDİ h2'si
    // `baslikGizli` ile bastırıldığı için sayfada "Resmî yazı şablonu" adında
    // yalnız BİR h2 var.
    expect(screen.getAllByRole('heading', { level: 2, name: K.ayarlar.sablon.resmiYaziBaslik })).toHaveLength(1);
  });

  it('BuSayfada 2 bölüm listeler', async () => {
    mockedFetchAlertRules.mockResolvedValue(VARSAYILAN_KURALLAR);
    mockedFetchAlertTemplates.mockResolvedValue(VARSAYILAN_SABLONLAR);
    renderPage();

    await screen.findByRole('heading', { name: K.ayarlar.kurallar.baslik });
    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(buSayfada).getAllByRole('link')).toHaveLength(2);
  });
});
