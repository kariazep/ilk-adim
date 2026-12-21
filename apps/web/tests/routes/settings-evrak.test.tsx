// apps/web/tests/routes/settings-evrak.test.tsx
// /settings/kayit/evrak (G45 Faz 2 Görev 9) — Ayarlar "Evrak" sekmesi: belge
// kataloğu yönetimi. Kalıp: settings-attendance-alerts.test.tsx BİREBİR
// (jsdom Select polyfilleri + üç durum + per-satır anında kayıt).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// jsdom PointerEvent yakalama API'lerini sağlamıyor; Radix Select
// SelectItem tıklamasında bunları çağırıyor — settings-attendance-alerts.
// test.tsx İLE AYNI dosya-yerel kalıp.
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
import type { DocumentCatalogRow } from '../../src/features/documents/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCatalog: vi.fn(),
    saveDocumentCatalog: vi.fn(),
    deleteDocumentCatalog: vi.fn(),
  };
});
// G46 Dalga B (spec §6.5) — sayfa artık `SozlesmeOzelHususlarKarti`'ni de
// mount eder (routes/settings/kayit/evrak.tsx); kart gerçek istemciye
// gitmesin diye kendi veri katmanı mock'lanır (dosya bu görevin dışındadır).
vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return { ...actual, fetchContractTerms: vi.fn().mockResolvedValue([]), saveContractTerms: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { fetchDocumentCatalog, saveDocumentCatalog, deleteDocumentCatalog } from '../../src/features/documents/api';
import { mapDocumentsError } from '../../src/features/documents/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { REGISTRATION_FORMS_METIN } from '../../src/features/registration-forms/messages';
import EvrakSettingsPage from '../../src/routes/settings/kayit/evrak';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchDocumentCatalog = vi.mocked(fetchDocumentCatalog);
const mockedSaveDocumentCatalog = vi.mocked(saveDocumentCatalog);
const mockedDeleteDocumentCatalog = vi.mocked(deleteDocumentCatalog);

const S = SETTINGS_METIN.evrak;
const ORG_ID = 'org-1';

function membership(role: Membership['role']): Membership {
  return { organizationId: ORG_ID, role, organization: { id: ORG_ID, name: 'Yıldız Anaokulu', logoUrl: null } };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn(), ...partial };
}

function katalogSatiri(overrides: Partial<DocumentCatalogRow> = {}): DocumentCatalogRow {
  return {
    organizationId: ORG_ID,
    docType: 'acil-durum-formu',
    etiket: 'Acil Durumlarda Başvuru Formu',
    kisaEtiket: 'Acil Form',
    aciklama: 'Acil durumlarda başvuru formu ve iletişim bilgileri',
    zorunluluk: 'zorunlu',
    kosul: null,
    yenileme: 'yillik',
    sonTarihGun: 30,
    dosyaIzinli: true,
    sistemTuru: true,
    aktif: true,
    sira: 10,
    updatedBy: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

// Faz 1 seed'inin (20260903100000_g45_evrak_katalog_sema.sql) dokuz
// varsayılan türü + bir okul-özel tür ('servis-taahhudu', sistemTuru:false)
// — Sil düğmesi/ekleme testleri için gerçekçi bir fikstür.
const VARSAYILAN_KATALOG: DocumentCatalogRow[] = [
  katalogSatiri({ docType: 'acil-durum-formu', etiket: 'Acil Durumlarda Başvuru Formu', kisaEtiket: 'Acil Form', sira: 10 }),
  katalogSatiri({ docType: 'veli-sozlesmesi', etiket: 'Okul Öncesi Veli Sözleşmesi', kisaEtiket: 'Sözleşme', sira: 20 }),
  katalogSatiri({ docType: 'ogrenci-bilgi-formu', etiket: 'Öğrenci Bilgi Formu', kisaEtiket: 'Öğr. Formu', sira: 30 }),
  katalogSatiri({
    docType: 'asi-karti',
    etiket: 'Çocuk Aşı Kartı',
    kisaEtiket: 'Aşı Kartı',
    yenileme: 'tek_seferlik',
    dosyaIzinli: false,
    sira: 40,
  }),
  katalogSatiri({
    docType: 'ram-heyet-raporu',
    etiket: 'RAM Özel Eğitim Değerlendirme Kurulu Raporu',
    kisaEtiket: 'RAM Raporu',
    zorunluluk: 'kosullu',
    kosul: 'ozel_egitim',
    yenileme: 'tek_seferlik',
    dosyaIzinli: false,
    sonTarihGun: 60,
    sira: 50,
  }),
  katalogSatiri({ docType: 'kvkk-onayi', etiket: 'KVKK Açık Rıza Onayı', kisaEtiket: 'KVKK', yenileme: 'tek_seferlik', sira: 60 }),
  katalogSatiri({
    docType: 'anne-foto',
    etiket: 'Anne Vesikalık Fotoğrafı',
    kisaEtiket: 'Anne Foto',
    zorunluluk: 'istege_bagli',
    yenileme: 'tek_seferlik',
    aktif: false,
    sira: 70,
  }),
  katalogSatiri({
    docType: 'baba-foto',
    etiket: 'Baba Vesikalık Fotoğrafı',
    kisaEtiket: 'Baba Foto',
    zorunluluk: 'istege_bagli',
    yenileme: 'tek_seferlik',
    aktif: false,
    sira: 80,
  }),
  katalogSatiri({
    docType: 'ucuncu-kisi-teslim',
    etiket: 'Teslim Alacak Kişi Beyanı',
    kisaEtiket: '3. Kişi',
    zorunluluk: 'istege_bagli',
    yenileme: 'tek_seferlik',
    aktif: false,
    sira: 90,
  }),
  katalogSatiri({
    docType: 'servis-taahhudu',
    etiket: 'Servis Taahhüdü',
    kisaEtiket: 'Servis',
    sistemTuru: false,
    sira: 100,
  }),
];

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/settings/kayit/evrak', element: <EvrakSettingsPage /> }], {
    initialEntries: ['/settings/kayit/evrak'],
  });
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
});

// Y4-8 (F10) — iki kampüs: "Kampüsler" sayfası listelenir (önceki davranış).
beforeEach(() => {
  vi.mocked(useLocations).mockReturnValue({
    status: 'ready',
    locations: [{ id: 'k1' }, { id: 'k2' }] as unknown as ReturnType<typeof useLocations>['locations'],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  });
});

describe('/settings/kayit/evrak', () => {
  it('yükleniyor durumunu gösterir', () => {
    mockedFetchDocumentCatalog.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda tekrar dene sunar', async () => {
    mockedFetchDocumentCatalog.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    // createQueryClient()'ın `retry: 1`i (lib/query.ts) bir gecikmeli yeniden
    // deneme yapar — settings-attendance-alerts.test.tsx İLE AYNI 3000ms
    // eşiği (varsayılan 1000ms'lik findByRole zaman aşımı bu gecikmeyi
    // KAÇIRABİLİR).
    const tekrarDene = await screen.findByRole('button', { name: S.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    await user.click(tekrarDene);

    await screen.findByRole('heading', { name: S.baslik });
  });

  it('katalog satırlarını sıraya göre listeler', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    const satirlar = await screen.findAllByTestId('katalog-satir-etiket');
    expect(satirlar[0]).toHaveTextContent('Acil Durumlarda Başvuru Formu');
  });

  it('zorunluluk değiştirilince save_document_catalog çağrılır', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    mockedSaveDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG[0] as DocumentCatalogRow);
    const user = userEvent.setup();
    renderPage();

    // Düzeltme turu 1 Minor #4 — görünür `<Label>` metni artık KISA
    // ("Zorunluluk", dialogla paylaşılan sabit metin); disambiguasyon
    // `aria-label`'a taşındı. `getByLabelText` her ikisini de arar
    // (queryAllByLabelText `<label for>` VE `aria-label`'ı ayrı ayrı
    // tarayıp BİRLEŞTİRİR — ampirik doğrulandı) ama regex kullanmak bu
    // testi kırılgan tam-eşleşmeden ayırır (görünür etiket ileride
    // değişirse bu satır aria-label'a bağlı kalmaya devam eder).
    await user.click(await screen.findByLabelText(/Acil Durumlarda Başvuru Formu — zorunluluk/));
    await user.click(await screen.findByRole('option', { name: 'İsteğe bağlı' }));

    await waitFor(() =>
      expect(mockedSaveDocumentCatalog).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ docType: 'acil-durum-formu', zorunluluk: 'istege_bagli' }),
      ),
    );
  });

  it('sistem türünde Sil düğmesi YOKTUR', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    await screen.findAllByTestId('katalog-satir-etiket');
    expect(screen.queryByRole('button', { name: 'Acil Durumlarda Başvuru Formu — sil' })).toBeNull();
  });

  it('okul-özel türde Sil düğmesi VARDIR', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    expect(await screen.findByRole('button', { name: 'Servis Taahhüdü — sil' })).toBeInTheDocument();
  });

  it('Belge Ekle dialogu sunucudan slug ister (docType göndermez)', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    mockedSaveDocumentCatalog.mockResolvedValue(katalogSatiri({ docType: 'servis-taahhudu-2', sistemTuru: false }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Belge Ekle' }));
    // Düzeltme turu 1 Minor #4/#3-yan etkisi — satır listesindeki Etiket/Kısa
    // ad alanlarının GÖRÜNÜR Label metni artık dialogunkiyle AYNI ("Belge
    // adı"/"Kısa ad", tek kaynak — bkz. messages.ts yorumu). `screen` genel
    // sorgusu artık on satır + dialog arasında BELİRSİZ olurdu; dialog
    // `within()` ile İZOLE edilir (DOM konumuna göre, metne göre DEĞİL).
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Belge adı'), 'Servis Taahhüdü');
    await user.type(within(dialog).getByLabelText('Kısa ad'), 'Servis');
    await user.click(within(dialog).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(mockedSaveDocumentCatalog).toHaveBeenCalled());
    expect(mockedSaveDocumentCatalog).toHaveBeenCalledWith(
      'org-1',
      expect.not.objectContaining({ docType: expect.anything() }),
    );
  });

  it('aşı kartı ve RAM satırlarında sağlık rızası bilgi kutusu görünür', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    // G55 Dalga 3 (D-3) — liste başlığının altındaki "Tarama yükleme izni"
    // açıklama satırı (#ayar-belge-tarama-izni) MEVCUT `saglikRizasiUyarisi`
    // cümlesiyle biter (tek kaynak, TEKRARLANMAZ) — bu yüzden aynı cümle artık
    // sayfada 2 DEĞİL 3 kez geçer: iki satır kartı (aşı kartı + RAM raporu)
    // + bir açıklama satırı.
    expect(await screen.findAllByText(/sağlık verisi açık rızası aranır/)).toHaveLength(3);
  });

  it('etiket boşaltılamaz', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const user = userEvent.setup();
    renderPage();

    // Satır varsayılan KAPALI başlar (alanlar `hidden`); jsdom 30.1 odak adımları `display: none`
    // atası olan alanı odaklamaz (gerçek tarayıcı gibi) — kullanıcı gibi önce "Düzenle" ile açılır.
    await user.click(
      await screen.findByRole('button', { name: S.satirEtiket.duzenle('Acil Durumlarda Başvuru Formu') }),
    );
    const alan = await screen.findByLabelText(/Acil Durumlarda Başvuru Formu — belge adı/);
    await user.clear(alan);
    await user.tab();

    expect(await screen.findByText('Belge adı en az 2 karakter olmalı')).toBeInTheDocument();
    expect(mockedSaveDocumentCatalog).not.toHaveBeenCalled();
  });
});

// Düzeltme turu 1 Important #1 — `commit()`'in `dirtyFields` kapısının
// GERÇEK regresyon testi: bir alana odaklanıp HİÇBİR ŞEY değiştirmeden
// çıkmak `saveDocumentCatalog` ÇAĞIRMAMALI (öncesinde her Tab turu ekrandaki
// on satırda ≈30 sahte yazma + audit_log kaydı üretiyordu).
describe('/settings/kayit/evrak — Important #1: değişmeden odak kaybı kaydetmez', () => {
  it('etiket alanına girip DEĞİŞTİRMEDEN çıkınca saveDocumentCatalog ÇAĞRILMAZ', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const user = userEvent.setup();
    renderPage();

    // Satır kapalı başlar: "etiket boşaltılamaz" testindeki gibi önce "Düzenle" ile açılır; aksi hâlde
    // jsdom 30.1 alanı hiç odaklamaz, blur oluşmaz ve aşağıdaki "çağrılmaz" iddiası boşuna geçer.
    await user.click(
      await screen.findByRole('button', { name: S.satirEtiket.duzenle('Acil Durumlarda Başvuru Formu') }),
    );
    const alan = await screen.findByLabelText(/Acil Durumlarda Başvuru Formu — belge adı/);
    await user.click(alan);
    await user.tab();

    // waitFor YERİNE kısa bir "gerçekten hiç çağrılmadı" iddiası: commit()
    // async olsa da senkron dirtyFields kontrolünde erken döner, bekleme
    // gerekmez — ama flake'e karşı bir tık bekleriz.
    await waitFor(() => expect(mockedSaveDocumentCatalog).not.toHaveBeenCalled());
  });

  it('GERÇEK bir değişiklikten SONRA (kaydedilip sunucu verisi tazelendikten sonra) tekrar dokunmadan çıkmak İKİNCİ bir çağrı YAPMAZ', async () => {
    const guncelSatir = katalogSatiri({
      docType: 'acil-durum-formu',
      etiket: 'Acil Durumlarda Başvuru Formu (Güncel)',
      kisaEtiket: 'Acil Form',
      sira: 10,
    });
    mockedFetchDocumentCatalog
      .mockResolvedValueOnce(VARSAYILAN_KATALOG)
      .mockResolvedValue(VARSAYILAN_KATALOG.map((r) => (r.docType === 'acil-durum-formu' ? guncelSatir : r)));
    mockedSaveDocumentCatalog.mockResolvedValue(guncelSatir);
    const user = userEvent.setup();
    renderPage();

    // Satır kapalı başlar: "etiket boşaltılamaz" testindeki gibi önce "Düzenle" ile açılır (alan odaklanabilsin).
    await user.click(
      await screen.findByRole('button', { name: S.satirEtiket.duzenle('Acil Durumlarda Başvuru Formu') }),
    );
    const alan = await screen.findByLabelText(/Acil Durumlarda Başvuru Formu — belge adı/);
    await user.type(alan, ' (Güncel)');
    await user.tab();

    await waitFor(() => expect(mockedSaveDocumentCatalog).toHaveBeenCalledTimes(1));
    // Sunucu verisi tazelendi (refetch mock'u ikinci çağrıdan itibaren
    // güncel satırı döner) — aynı alana TEKRAR girip DOKUNMADAN çıkmak
    // İKİNCİ bir kayıt ÜRETMEMELİ.
    const yenilenmisAlan = await screen.findByLabelText(/Acil Durumlarda Başvuru Formu \(Güncel\) — belge adı/);
    await user.click(yenilenmisAlan);
    await user.tab();

    await waitFor(() => expect(mockedSaveDocumentCatalog).toHaveBeenCalledTimes(1));
  });
});

// Düzeltme turu 1 Important #2 — sira çakışması regresyon testi. Öncesinde
// dialogun `useForm({ defaultValues })`'ı yalnız İLK mount'ta değerlendiği
// için art arda iki "Belge Ekle" AYNI `sira`yı gönderiyordu (unique kısıt
// yok — sessizce çakışıyordu, kullanıcı arayüzden fark edemiyordu).
describe('/settings/kayit/evrak — Important #2: art arda iki ekleme farklı sira gönderir', () => {
  it('ikinci "Belge Ekle" birincinin +10 fazlası bir sira gönderir', async () => {
    const ilkYeniSatir = katalogSatiri({
      docType: 'servis-taahhudu',
      etiket: 'Servis Taahhüdü',
      kisaEtiket: 'Servis',
      sistemTuru: false,
      sira: 110,
    });
    mockedFetchDocumentCatalog
      .mockResolvedValueOnce(VARSAYILAN_KATALOG)
      .mockResolvedValue([...VARSAYILAN_KATALOG, ilkYeniSatir]);
    mockedSaveDocumentCatalog.mockResolvedValueOnce(ilkYeniSatir);
    const user = userEvent.setup();
    renderPage();

    // 1. ekleme — VARSAYILAN_KATALOG'un en büyük sirası 100, beklenen 110.
    await user.click(await screen.findByRole('button', { name: 'Belge Ekle' }));
    let dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Belge adı'), 'Servis Taahhüdü');
    await user.type(within(dialog).getByLabelText('Kısa ad'), 'Servis');
    await user.click(within(dialog).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(mockedSaveDocumentCatalog).toHaveBeenCalledTimes(1));
    expect(mockedSaveDocumentCatalog.mock.calls[0]?.[1]).toMatchObject({ sira: 110 });

    // Katalog yeniden yüklendi (yeni satır dahil, 11 satır) — dialog artık
    // TAZE bir `nextSira`yla (120) yeniden mount olmalı.
    await waitFor(() => expect(screen.getAllByTestId('katalog-satir-etiket')).toHaveLength(11));

    // 2. ekleme — beklenen sira 120 (110 DEĞİL).
    const ikinciYeniSatir = katalogSatiri({
      docType: 'ikinci-ozel-tur',
      etiket: 'İkinci Özel Tür',
      kisaEtiket: 'İkinci',
      sistemTuru: false,
      sira: 120,
    });
    mockedSaveDocumentCatalog.mockResolvedValueOnce(ikinciYeniSatir);

    await user.click(await screen.findByRole('button', { name: 'Belge Ekle' }));
    dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Belge adı'), 'İkinci Özel Tür');
    await user.type(within(dialog).getByLabelText('Kısa ad'), 'İkinci');
    await user.click(within(dialog).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(mockedSaveDocumentCatalog).toHaveBeenCalledTimes(2));
    expect(mockedSaveDocumentCatalog.mock.calls[1]?.[1]).toMatchObject({ sira: 120 });
    // Regresyon iddiası — ikinci çağrı BİRİNCİYLE AYNI sirayı GÖNDERMEDİ.
    expect(mockedSaveDocumentCatalog.mock.calls[1]?.[1]).not.toMatchObject({ sira: 110 });
  });
});

// Düzeltme turu 1 Important #3 — ekranın TEK yıkıcı yolu (Sil) artık
// GERÇEKTEN test ediliyor: önceki "mock sözleşmesi öz-testi"
// (`typeof mockedDeleteDocumentCatalog === 'function'`) her `vi.fn()` için
// tautolojik olarak doğruydu, silme akışının HİÇBİR DAVRANIŞINI SINAMIYORDU.
describe('/settings/kayit/evrak — Important #3: silme akışı', () => {
  it('onay olmadan deleteDocumentCatalog ÇAĞRILMAZ', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Servis Taahhüdü — sil' }));
    await screen.findByRole('dialog');

    expect(mockedDeleteDocumentCatalog).not.toHaveBeenCalled();
  });

  it('onaylanınca doğru docType ile deleteDocumentCatalog çağrılır', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    mockedDeleteDocumentCatalog.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Servis Taahhüdü — sil' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: S.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteDocumentCatalog).toHaveBeenCalledWith('org-1', 'servis-taahhudu'));
  });

  it('silme hata verirse toast ile bildirilir', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    mockedDeleteDocumentCatalog.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Servis Taahhüdü — sil' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: S.silOnay.onayla }));

    expect(await screen.findByText(mapDocumentsError(new Error('yetkisiz')))).toBeInTheDocument();
  });
});

// G55 Dalga 3 (spec §5.4, D-3) — satır varsayılan KAPALI (yerel useState,
// localStorage YOK — her sayfa girişinde kapalı başlar); "Düzenle" ile
// açılır; başlık altına iki açıklama satırı (arama çıpaları).
describe('/settings/kayit/evrak — G55 Dalga 3 (D-3): satır katlanır + açıklama çıpaları', () => {
  it('satır kapalı başlar: form alanları hidden, özet satırı yenileme/son teslim/tarama bilgisini gösterir', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const { container } = renderPage();

    const [ilkEtiket] = await screen.findAllByTestId('katalog-satir-etiket');
    // Satır kartı — h3'ün en yakın Card atası (kart-basligi paritesi
    // testinin ayrı yüzeyi; burada yalnız DOM konumu için kullanılır).
    const satir = ilkEtiket.closest('div.flex.flex-col.gap-4') as HTMLElement;
    expect(satir).not.toBeNull();

    const form = container.querySelector('#evrak-acil-durum-formu-form');
    expect(form).toHaveAttribute('hidden');
    // "Acil Durumlarda Başvuru Formu" satırı: yıllık yenileme, 30 gün, tarama
    // açık — üç parça AYNI `<p>` metnini paylaşıyor (`·` ayraçlı tek satır),
    // bu yüzden alt-dize eşleşmesi yapan `toHaveTextContent` kullanılır.
    expect(satir).toHaveTextContent(S.yenilemeEtiketleri.yillik);
    expect(satir).toHaveTextContent(S.ozet.sonTeslim(30));
    expect(satir).toHaveTextContent(S.ozet.taramaAcik);
    // Düğme kapalıyken "Düzenle" metnini taşır.
    expect(
      within(satir).getByRole('button', { name: S.satirEtiket.duzenle('Acil Durumlarda Başvuru Formu') }),
    ).toHaveTextContent(S.duzenleButonu.ac);
  });

  it('"Düzenle" tıklanınca form alanları görünür olur (hidden kalkar), düğme "Kapat" olur', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const user = userEvent.setup();
    const { container } = renderPage();

    await screen.findAllByTestId('katalog-satir-etiket');
    const dugme = screen.getByRole('button', { name: S.satirEtiket.duzenle('Acil Durumlarda Başvuru Formu') });
    expect(dugme).toHaveAttribute('aria-expanded', 'false');

    await user.click(dugme);

    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(dugme).toHaveTextContent(S.duzenleButonu.kapat);
    expect(container.querySelector('#evrak-acil-durum-formu-form')).not.toHaveAttribute('hidden');
    expect(await screen.findByLabelText(/Acil Durumlarda Başvuru Formu — belge adı/)).toBeInTheDocument();
  });

  it('sıra (yukarı/aşağı) ve sil düğmeleri, zorunluluk pill\'i satır KAPALIYKEN de görünür', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    await screen.findAllByTestId('katalog-satir-etiket');
    expect(screen.getByRole('button', { name: 'Servis Taahhüdü — sil' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Acil Durumlarda Başvuru Formu — aşağı taşı' }),
    ).toBeInTheDocument();
  });

  it('başlığın altında "Belge zorunluluğu" ve "Tarama yükleme izni" açıklama çıpaları görünür', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    const { container } = renderPage();

    await screen.findByRole('heading', { name: S.baslik });

    const zorunlulukCipa = container.querySelector('#ayar-belge-zorunluluk');
    expect(zorunlulukCipa).not.toBeNull();
    expect(zorunlulukCipa).toHaveTextContent(S.aciklamalar.zorunluluk.baslik);
    expect(zorunlulukCipa).toHaveTextContent(S.aciklamalar.zorunluluk.metin);

    const taramaCipa = container.querySelector('#ayar-belge-tarama-izni');
    expect(taramaCipa).not.toBeNull();
    expect(taramaCipa).toHaveTextContent(S.aciklamalar.taramaIzni.baslik);
    expect(taramaCipa).toHaveTextContent(S.saglikRizasiUyarisi);
  });
});

// G46 Dalga B (spec §6.5) — sayfa artık "Sözleşme Ek Maddeleri" kartını
// (SozlesmeOzelHususlarKarti) da mount ediyor; bu dosya yalnız sayfanın kartı
// GERÇEKTEN render ettiğini doğrular, kartın kendi iç davranışı
// tests/features/sozlesme-ozel-hususlar.test.tsx'te (Görev B2) test edilir.
describe('/settings/kayit/evrak — G46 Dalga B: sözleşme ek maddeleri kartı mount edilir', () => {
  it('hazır durumda REGISTRATION_FORMS_METIN.ayar.baslik başlığı görünür', async () => {
    mockedFetchDocumentCatalog.mockResolvedValue(VARSAYILAN_KATALOG);
    renderPage();

    expect(await screen.findByText(REGISTRATION_FORMS_METIN.ayar.baslik)).toBeInTheDocument();
  });
});
