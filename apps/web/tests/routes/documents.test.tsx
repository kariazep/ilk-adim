// apps/web/tests/routes/documents.test.tsx
// G45 E13 (Görev 10) — kontrolörün R2 ruling'i gereği bu dosya ADAPTÖRSÜZ,
// yeni RPC sözleşmesine (get_document_compliance → fetchDocumentMatrix)
// DOĞRUDAN uyarlandı. Üç durum (§10.3) + uyum oranı (artık RPC'de HAZIR
// hesaplanır, istemci bir daha `ozet` üretmez) + hücre toggle'ının
// optimistic+hata-geri-alma kalıbı (attendance-row.tsx İLE AYNI) + checkbox-
// dosya BAĞIMSIZLIĞI + tebligat modalında iletişim kanalı satırının OLMAMASI (Y3-5b).
// "Grup" (sabah/öğle) filtresi bu turda KALDIRILDI — bkz. features/documents/
// api.ts başlık yorumu (veri kaynağı yok, icat edilmedi).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DOCUMENT_TYPE_SLUGS } from '@shared/documents';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type {
  DocumentMatrix,
  DocumentMatrixRow,
  DocumentBelgeHucresi,
  DocumentComplianceOzet,
} from '../../src/features/documents/api';

// health.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix
// Select'in pointer-capture/scrollIntoView'ını sağlamıyor (Belge/Durum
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
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentMatrix: vi.fn(),
    setChildDocument: vi.fn(),
    uploadChildDocumentFile: vi.fn(),
    signDocumentView: vi.fn(),
  };
});
// Görev 11 kablosu — tebligat-modal.tsx'in Kopyala/Yazdır eylemleri
// features/communication/api.ts:logCommunication'ı çağırır (NÖTR modül, bu
// route testinde yalnız çağrıldığını/hata-toleranslı olduğunu doğrularız).
vi.mock('../../src/features/communication/api', () => ({ logCommunication: vi.fn() }));
// G46 Dalga D Görev D2 — hücre menüsündeki "Formu hazırla" öğesi tıklanınca
// rotada lazy mount edilen `KayitFormuModal`, kendi verisini features/
// registration-forms/api'nin fetchRegistrationFormData'sından çeker.
// children-detail.test.tsx İLE AYNI kısmi-mock kalıbı (registrationFormKeys
// GERÇEK kalır).
vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return {
    ...actual,
    fetchRegistrationFormData: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchDocumentMatrix,
  setChildDocument,
  uploadChildDocumentFile,
  documentKeys,
  filterDocumentRows,
} from '../../src/features/documents/api';
import { filtreleriOku, incelemeBekliyor, VARSAYILAN_FILTRELER, SAYFA_BOYUTU } from '../../src/features/documents/filtreler';
import { logCommunication } from '../../src/features/communication/api';
import { fetchRegistrationFormData } from '../../src/features/registration-forms/api';
import { kayitFormuVerisi } from '../features/registration-forms-fixtures';
import { DOCUMENTS_METIN } from '../../src/features/documents/messages';
import { istanbulBugun } from '../../src/features/documents/gecikme';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import DocumentsPage from '../../src/routes/documents';
// G45 Faz 3 Görev 12 inceleme düzeltmesi (Minor #3) — orgId'siz fail-closed
// bekçisi EvrakOzet'i DOĞRUDAN render eder (excel.test.tsx/print-alanlari.
// test.tsx İLE AYNI kalıp), rota/provider GEREKMEZ.
import { EvrakOzet } from '../../src/features/documents/components/evrak-ozet';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchDocumentMatrix = vi.mocked(fetchDocumentMatrix);
const mockedSetChildDocument = vi.mocked(setChildDocument);
const mockedUploadChildDocumentFile = vi.mocked(uploadChildDocumentFile);
const mockedLogCommunication = vi.mocked(logCommunication);
const mockedFetchRegistrationFormData = vi.mocked(fetchRegistrationFormData);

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

// G45 E13 — belge etiketleri artık VERİDEN gelir; DOCUMENT_TYPE_SLUGS
// (9 slug) yalnız fikstür ÜRETİMİ için kullanılır (brief'in "beş test
// dosyası fikstür olarak kullanmaya devam edecek" listesi AYNEN). Kısa
// etiketler eski @shared/documents sözlüğünün DEĞERLERİYLE birebir — yalnız
// bu test dosyasının YEREL fikstür verisi, üretim kodunda İKİNCİ bir kaynak
// AÇILMADI.
const KISA_ETIKET: Record<string, string> = {
  'acil-durum-formu': 'Acil Form',
  'veli-sozlesmesi': 'Sözleşme',
  'ogrenci-bilgi-formu': 'Öğr. Formu',
  'asi-karti': 'Aşı Kartı',
  'ram-heyet-raporu': 'RAM Raporu',
  'kvkk-onayi': 'KVKK',
  'anne-foto': 'Anne Foto',
  'baba-foto': 'Baba Foto',
  'ucuncu-kisi-teslim': '3. Kişi',
};

function belgeFixture(docType: string, sira: number, tamam = false): DocumentBelgeHucresi {
  return {
    docType,
    etiket: KISA_ETIKET[docType] ?? docType,
    kisaEtiket: KISA_ETIKET[docType] ?? docType,
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira,
    gerekli: true,
    durum: tamam ? 'teslim_edildi' : 'bekleniyor',
    eksik: !tamam,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: tamam ? '2025-09-01' : null,
    notMetni: null,
    dosyaVar: tamam,
  };
}

function docsFixture(tamamSlugs: string[] = []): DocumentBelgeHucresi[] {
  return DOCUMENT_TYPE_SLUGS.map((slug, i) => belgeFixture(slug, i, tamamSlugs.includes(slug)));
}

function satir(overrides: Partial<DocumentMatrixRow> = {}): DocumentMatrixRow {
  const belgeler = overrides.belgeler ?? docsFixture();
  const eksikSayisi = belgeler.filter((b) => b.eksik).length;
  return {
    childId: 'child-1',
    ad: 'Ada',
    soyad: 'Yılmaz',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: null,
    specialEducation: false,
    gerekliSayisi: belgeler.length,
    tamamSayisi: belgeler.length - eksikSayisi,
    eksikSayisi,
    gecikenSayisi: 0,
    belgeler,
    guardianName: 'Ayşe Yılmaz',
    guardianPhone: '5551234567',
    ...overrides,
  };
}

const BOS_OZET: DocumentComplianceOzet = { toplam: 0, eksiksiz: 0, eksik: 0, geciken: 0, oran: 1 };

function ozetten(rows: DocumentMatrixRow[]): DocumentComplianceOzet {
  const toplam = rows.length;
  const eksiksiz = rows.filter((r) => r.eksikSayisi === 0).length;
  return { toplam, eksiksiz, eksik: toplam - eksiksiz, geciken: 0, oran: toplam === 0 ? 1 : eksiksiz / toplam };
}

// G45 Faz 2 Görev 5 — `initialPath` eklendi ve `router` döndürülür: filtre
// state'i artık useSearchParams'a taşındığından bazı testler (`?durum=geciken`
// derin bağlantısı, sınıf filtresinin URL'i güncellediği) belirli bir adresle
// mount olmalı ya da adres değişimini okumalı — routes/lottery/applications.tsx'in
// tests/routes/lottery-applications.test.tsx'teki `renderPage` kalıbı İLE AYNI (`router.state.
// location.search`; `createMemoryRouter` gerçek `window.location`'ı DEĞİŞTİRMEZ).
// Varsayılan yol hâlâ `/documents` — mevcut çağıranların HİÇBİRİ değişmedi.
function renderPage(queryClient = createQueryClient(), initialPath = '/documents') {
  const router = createMemoryRouter([{ path: '/documents', element: <DocumentsPage /> }], {
    initialEntries: [initialPath],
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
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
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: [], ozet: BOS_OZET });
  mockedLogCommunication.mockResolvedValue('log-1');
});

describe('DocumentsPage — üç durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchDocumentMatrix.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchDocumentMatrix.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: DOCUMENTS_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: [], ozet: BOS_OZET });
    await user.click(tekrarDene);

    expect(await screen.findByText(DOCUMENTS_METIN.bos.baslik)).toBeInTheDocument();
  });

  it('hiç öğrenci yoksa "Henüz öğrenci kaydı yok" gösterir', async () => {
    renderPage();
    expect(await screen.findByText(DOCUMENTS_METIN.bos.baslik)).toBeInTheDocument();
  });
});

describe('DocumentsPage — uyum yüzdesi (RPC\'nin hazır ürettiği ozet)', () => {
  it('genel uyum oranı + eksiksiz/eksik sayılarını RPC\'nin ozet\'inden AYNEN gösterir', async () => {
    const rows = [
      satir({ childId: 'c1', ad: 'Tam', belgeler: docsFixture([...DOCUMENT_TYPE_SLUGS]) }),
      satir({ childId: 'c2', ad: 'Yarim', belgeler: docsFixture(['anne-foto', 'baba-foto']) }),
    ];
    // G45 E13 — bu görev bir daha istemcide oran HESAPLAMAZ (tek doğru
    // kaynak RPC); test doğrudan ozet'i geçer, ekran onu AYNEN gösterir.
    mockedFetchDocumentMatrix.mockResolvedValue({
      satirlar: rows,
      ozet: { toplam: 2, eksiksiz: 1, eksik: 1, geciken: 0, oran: 0.75 },
    });
    renderPage();

    const ozet = await screen.findByTestId('evrak-ozet');
    expect(within(ozet).getByText('%75')).toBeInTheDocument();
    expect(within(ozet).getByText(DOCUMENTS_METIN.ozet.tamEtiket)).toBeInTheDocument();
    expect(within(ozet).getByText(DOCUMENTS_METIN.ozet.tamEtiket).nextElementSibling?.textContent).toBe('1');
    expect(within(ozet).getByText(DOCUMENTS_METIN.ozet.eksikEtiket).nextElementSibling?.textContent).toBe('1');
  });
});

// G45 Faz 2 Görev 6 — özet şeridine dördüncü kart (geciken belge) ve
// el yazımı ilerleme çubuğunun IlerlemeCubugu bileşenine devri.
describe('DocumentsPage — özet şeridi (G45 Faz 2 Görev 6)', () => {
  it('özet şeridinde dört kart vardır ve geciken sayısı gösterilir', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({
      satirlar: rows,
      ozet: { toplam: 3, eksiksiz: 1, eksik: 2, geciken: 2, oran: 0.67 },
    });
    renderPage();

    const ozet = await screen.findByTestId('evrak-ozet');
    expect(within(ozet).getByText(DOCUMENTS_METIN.ozet.gecikenEtiket)).toBeInTheDocument();
    expect(screen.getByTestId('evrak-ozet-geciken')).toHaveTextContent('2');
  });

  it('uyum oranı progressbar olarak okunur', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({
      satirlar: rows,
      ozet: { toplam: 3, eksiksiz: 1, eksik: 2, geciken: 2, oran: 0.67 },
    });
    renderPage();

    const cubuk = await screen.findByRole('progressbar', { name: DOCUMENTS_METIN.ozet.oranAriaEtiket });
    expect(cubuk).toHaveAttribute('aria-valuenow', '67');
  });
});

describe('DocumentsPage — hücre toggle (optimistic + hata geri-alma)', () => {
  // G45 Faz 2 Görev 7 — hücre artık ikili aria-pressed toggle DEĞİL, dört
  // durumlu bir kontrol (bkz. 'dört durumlu hücre' describe'ı); erişilebilir
  // ad artık durum etiketini TAŞIR (DOCUMENTS_METIN.tablo.hucreEtiket).
  // Optimistic/hata-geri-alma KANITI aynı kalır — yalnız gözlem yolu (aria-
  // pressed yerine ad değişimi) güncellendi.
  it('tıklayınca ANINDA yeşile döner (sunucu yanıtından ÖNCE) ve setChildDocument doğru argümanlarla çağrılır', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    // attendance-index.test.tsx İLE AYNI kalıp — mutasyonun ÇÖZÜLMEDİĞİ bir an
    // yakalanır: optimistic güncelleme sunucu yanıtından ÖNCE ekranda görünmeli,
    // aksi halde onSettled'ın invalidate'i (statik mock'la) hemen refetch edip
    // eski değeri geri getirebilir.
    let cozSetChildDocument: () => void = () => {};
    mockedSetChildDocument.mockReturnValue(
      new Promise<void>((resolve) => {
        cozSetChildDocument = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPage();

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const toggle = await screen.findByRole('button', { name: beklemedeAd });

    await user.click(toggle);

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'child-1', { docType: 'anne-foto', durum: 'teslim_edildi' });

    const teslimAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.teslim_edildi);
    // Optimistic — sunucu yanıtından ÖNCE (cozSetChildDocument HENÜZ çağrılmadı).
    await screen.findByRole('button', { name: teslimAd });

    cozSetChildDocument();
    await screen.findByRole('button', { name: teslimAd });
  });

  it('RPC hata dönerse hücre eski durumuna geri alınır + hata mesajı gösterilir', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedSetChildDocument.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const toggle = await screen.findByRole('button', { name: beklemedeAd });

    await user.click(toggle);

    await screen.findByRole('button', { name: beklemedeAd }); // geri alındı — eski etikete DÖNDÜ
    expect(await screen.findByText(DOCUMENTS_METIN.hatalar.yetkisiz)).toBeInTheDocument();
  });

  // G20 Faz 5A düzeltme turu (Opus incelemesi ÖNEMLİ-1) — 2+ kampüslü org +
  // "Tüm kampüsler" seçiliyken (activeLocationId==='all') routes/documents/
  // index.tsx'in sorgu anahtarı (kampusAnahtari → 'all' SEGMENTİ VAR) ve
  // EvrakHucre'nin optimistic setQueryData anahtarı ARTIK AYNI yardımcıyla
  // (kampusAnahtari) kuruluyor. Önceki hatalı hâlde (kampusFiltresi → 'all'da
  // undefined, SEGMENT YOK) bu iki anahtar FARKLIYDI ve optimistic güncelleme
  // var olmayan bir cache girdisine yazıyordu — tek-kampüslü fikstürler bu
  // farkı YAKALAMIYORDU (iki yardımcı orada AYNI değeri dönüyordu), bu yüzden
  // regresyon YALNIZ çok-kampüslü + 'all' senaryosuyla kanıtlanabilir.
  it('2+ kampüslü org + "Tüm kampüsler" seçiliyken tıklayınca ANINDA yeşile döner (optimistic güncelleme DOĞRU cache girdisine yazıyor)', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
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
          {
            id: 'loc-2',
            organizationId: 'org-1',
            name: 'Bahçelievler',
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
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    let cozSetChildDocument: () => void = () => {};
    mockedSetChildDocument.mockReturnValue(
      new Promise<void>((resolve) => {
        cozSetChildDocument = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPage();

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const toggle = await screen.findByRole('button', { name: beklemedeAd });

    await user.click(toggle);

    const teslimAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.teslim_edildi);
    await screen.findByRole('button', { name: teslimAd });

    cozSetChildDocument();
    await screen.findByRole('button', { name: teslimAd });
  });
});

// I2 inceleme düzeltmesi (final bütün-dal incelemesi) — fikstürlerin HEPSİ
// `gerekli: true` kuruyordu (belgeFixture varsayılanı), bu yüzden süit
// `gerekli=false` hücrenin yanlış yeşil görünmesini/toggle'ın ölü olmasını
// hiç YAKALAMIYORDU. Aşağıdaki test `gerekli: false` bir fikstür satırıyla
// bu boşluğu kapatır.
describe('DocumentsPage — gerekli olmayan hücre (I2 inceleme düzeltmesi)', () => {
  it('gerekli=false hücre toggle BUTONU DEĞİL, nötr "—" + sr-only açıklama içerir (yanlış yeşil YOK, toggle YOK)', async () => {
    const belgeler = docsFixture();
    // ram-heyet-raporu: koşulu sağlamayan (özel eğitimi olmayan) bir çocukta
    // gerekli=false döner — SQL'in tanımı gereği eksik HER ZAMAN false'tur,
    // durum hiç yüklenmemiş (bekleniyor) olsa BİLE.
    const idx = belgeler.findIndex((b) => b.docType === 'ram-heyet-raporu');
    belgeler[idx] = { ...belgeler[idx], gerekli: false, eksik: false, durum: 'bekleniyor', dosyaVar: false };
    const rows = [satir({ belgeler })];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    await screen.findByTestId('evrak-matrisi');

    const teslimAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'RAM Raporu', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    expect(screen.queryByRole('button', { name: teslimAd })).not.toBeInTheDocument();
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ada Yılmaz', 'RAM Raporu');
    expect(screen.queryByRole('button', { name: menuAd })).not.toBeInTheDocument();

    // G45 Faz 2 Görev 7 (spec §7 erişilebilirlik maddesi) — koşulsuz boş
    // hücre `aria-hidden` DEĞİL, sabit sr-only metniyle okunur.
    expect(screen.getByText(DOCUMENTS_METIN.tablo.gerekliDegilSrOnly)).toBeInTheDocument();
  });
});

// G45 Faz 2 kontrolör bulgusu (kosullu-hook-duzeltmesi) — evrak-matrisi.tsx'in
// `EvrakHucre` bileşeninde `gerekli=false` erken dönüşü DAHA ÖNCE `useMutation`
// hook'unun ÖNÜNDE duruyordu: mount edilmiş bir hücrenin `gerekli` değeri
// false→true dönerse (örn. çocuk formuna `special_education` sonradan
// işaretlenince, ya da /settings/kayit/evrak'ta katalog `zorunluluk`/`kosul`u
// değişip matris refetch edilince — G45 Faz 2'nin ilk iki işi) React hook
// sırasının değiştiğini algılayıp bileşeni tanımsız duruma sokuyordu. Bu test
// AYNI bileşen mount'unu (childId/docType key'leri DEĞİŞMEZ) koruyarak
// `queryClient.invalidateQueries` ile matrisi refetch eder — tam olarak
// senaryo (b)'nin simülasyonu. Birincil kanıt DAVRANIŞSAL: refetch SONRASI
// hücrenin doğru render edildiği (nötr "—" kayboldu, doğru aria-pressed'li
// toggle butonu çıktı) doğrulanır — hook sırası bozulursa React render'ı
// tanımsız duruma soktuğu için bu assert KIRMIZI düşer. İkincil kanıt olarak
// console.error'a React'in hook-sırası uyarısı DÜŞMEDİĞİ de doğrulanır.
describe('DocumentsPage — gerekli false→true geçişi (koşullu hook düzeltmesi)', () => {
  it('matris refetch ile AYNI mount edilmiş hücrenin gerekli=false→true geçişinde hook hatası olmadan toggle butonuna geçilir', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const idx = DOCUMENT_TYPE_SLUGS.indexOf('ram-heyet-raporu');

    const belgelerIlk = docsFixture();
    belgelerIlk[idx] = { ...belgelerIlk[idx], gerekli: false, eksik: false, durum: 'bekleniyor', dosyaVar: false };
    const rowsIlk = [satir({ belgeler: belgelerIlk })];
    mockedFetchDocumentMatrix.mockResolvedValueOnce({ satirlar: rowsIlk, ozet: ozetten(rowsIlk) });

    const queryClient = createQueryClient();
    renderPage(queryClient);

    await screen.findByTestId('evrak-matrisi');
    expect(screen.getByText(DOCUMENTS_METIN.tablo.gerekliDegilSrOnly)).toBeInTheDocument();

    const belgelerIkinci = docsFixture();
    belgelerIkinci[idx] = { ...belgelerIkinci[idx], gerekli: true, eksik: true, durum: 'bekleniyor', dosyaVar: false };
    const rowsIkinci = [satir({ belgeler: belgelerIkinci })];
    mockedFetchDocumentMatrix.mockResolvedValueOnce({ satirlar: rowsIkinci, ozet: ozetten(rowsIkinci) });

    // routes/documents/index.tsx'in useQuery anahtarı İLE AYNI (features/
    // locations/filter.ts:kampusAnahtari — 'loc-1' tek-kampüslü fikstürde
    // 'all' DEĞİL, doğrudan location id'dir).
    await queryClient.invalidateQueries({ queryKey: documentKeys.matrix('org-1', 'loc-1') });

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'RAM Raporu', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const toggle = await screen.findByRole('button', { name: beklemedeAd });
    expect(toggle).toBeInTheDocument();
    expect(screen.queryByText(DOCUMENTS_METIN.tablo.gerekliDegilSrOnly)).not.toBeInTheDocument();

    const hookHatasiDustu = consoleErrorSpy.mock.calls.some((args) =>
      args.some(
        (arg) =>
          typeof arg === 'string' &&
          /change in the order of Hooks|Rendered more hooks|Rendered fewer hooks|Should have a queue/i.test(arg),
      ),
    );
    expect(hookHatasiDustu).toBe(false);

    consoleErrorSpy.mockRestore();
  });
});

// G45 Faz 2 Görev 7 (BU GÖREV) — hücre ikili toggle'dan dört durumlu
// kontrole geçti: bekleniyor → teslim_edildi → onaylandi | duzeltme_istendi.
// ⚠ Brief'in kod parçacıkları Görev 5/6'DAN ÖNCE yazıldığı için BAYAT —
// aşağıdaki testler gerçek evrak-matrisi.tsx/evrak-hucre-menu.tsx'in ÜRETTİĞİ
// erişilebilir adları (DOCUMENTS_METIN.tablo.hucreEtiket/hucreMenuEtiket) ile
// EXACT string eşleşmesi kurar — brief'in ham regex örnekleri (ör.
// `/Ali Demir — Aşı Kartı/`) hücre butonu İLE menü tetikleyicisi arasında
// ("...— menü" de aynı alt diziyi taşıdığından) BELİRSİZLİK yaratıp
// `findByRole` içinde "multiple elements" hatası fırlatırdı — tam string
// karşılaştırması bu belirsizliği ortadan kaldırır.
function gunOnce(gun: number): string {
  const tarih = new Date(istanbulBugun().getTime() - gun * 86_400_000);
  return tarih.toISOString().slice(0, 10);
}

function belgeGuncelle(
  rows: DocumentMatrixRow[],
  childId: string,
  docType: string,
  patch: Partial<DocumentBelgeHucresi>,
): DocumentMatrixRow[] {
  return rows.map((r) =>
    r.childId === childId
      ? { ...r, belgeler: r.belgeler.map((b) => (b.docType === docType ? { ...b, ...patch } : b)) }
      : r,
  );
}

// Ali: anne-foto 'duzeltme_istendi' + notMetni taşır (satır detayında
// UyariKutusu'nun kanıtı), asi-karti'nin dosyaIzinli'si false (satır
// detayında widget YERİNE tek satırlık açıklama beklenir — brief fikstür
// talimatı AYNEN). Zeynep: veli-sozlesmesi geciken=true, sonTarih bugünden
// 4 gün önce (istanbulBugun() türevli — excel.test.tsx:gunOnce İLE AYNI
// kalıp, gün sınırı kırılganlığı YOK). Bora: ram-heyet-raporu gerekli=false
// (özel eğitimi olmayan çocukta koşullu belge).
function dortDurumFixture(): DocumentMatrixRow[] {
  const aliBelgeler = docsFixture();
  const anneFotoIdx = aliBelgeler.findIndex((b) => b.docType === 'anne-foto');
  aliBelgeler[anneFotoIdx] = {
    ...aliBelgeler[anneFotoIdx],
    durum: 'duzeltme_istendi',
    eksik: true,
    notMetni: 'Fotoğraf okunmuyor, yeniden gönderin',
  };
  const asiKartiIdx = aliBelgeler.findIndex((b) => b.docType === 'asi-karti');
  aliBelgeler[asiKartiIdx] = { ...aliBelgeler[asiKartiIdx], dosyaIzinli: false };
  const ali = satir({ childId: 'c-ali', ad: 'Ali', soyad: 'Demir', belgeler: aliBelgeler });

  const zeynepBelgeler = docsFixture();
  const sozlesmeIdx = zeynepBelgeler.findIndex((b) => b.docType === 'veli-sozlesmesi');
  zeynepBelgeler[sozlesmeIdx] = {
    ...zeynepBelgeler[sozlesmeIdx],
    geciken: true,
    eksik: true,
    durum: 'bekleniyor',
    sonTarih: gunOnce(4),
  };
  const zeynep = satir({ childId: 'c-zeynep', ad: 'Zeynep', soyad: 'Kaya', belgeler: zeynepBelgeler });

  const boraBelgeler = docsFixture();
  const ramIdx = boraBelgeler.findIndex((b) => b.docType === 'ram-heyet-raporu');
  boraBelgeler[ramIdx] = { ...boraBelgeler[ramIdx], gerekli: false, eksik: false, durum: 'bekleniyor', dosyaVar: false };
  const bora = satir({ childId: 'c-bora', ad: 'Bora', soyad: 'Ak', belgeler: boraBelgeler });

  return [ali, zeynep, bora];
}

describe('DocumentsPage — dört durumlu hücre (G45 Faz 2 Görev 7)', () => {
  it('hücreye tıklamak bekleniyor ⇄ teslim_edildi arasında geçer (optimistic)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    // hücre toggle (optimistic) describe'ı İLE AYNI kalıp — setChildDocument
    // ÇÖZÜLMEDEN bırakılır, aksi halde onSettled'ın `documentKeys.all`
    // invalidate'i (P3 kararı) statik mock'la ANINDA refetch edip optimistic
    // güncellemeyi user.click() henüz DÖNMEDEN geri alır (act() flush'ı
    // İÇİNDE, gözlemlenemeden).
    let cozSetChildDocument: () => void = () => {};
    mockedSetChildDocument.mockReturnValue(
      new Promise<void>((resolve) => {
        cozSetChildDocument = resolve;
      }),
    );
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    renderPage(queryClient);

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ali Demir', 'Aşı Kartı', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const hucre = await screen.findByRole('button', { name: beklemedeAd });
    await user.click(hucre);

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c-ali', { docType: 'asi-karti', durum: 'teslim_edildi' });

    const teslimAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ali Demir', 'Aşı Kartı', DOCUMENTS_METIN.durumEtiketi.teslim_edildi);
    // Optimistic — sunucu yanıtından ÖNCE (cozSetChildDocument HENÜZ çağrılmadı).
    await screen.findByRole('button', { name: teslimAd });

    // Düzeltme turu 1 (Minor #5) — 'Düzeltme iste gerekçeyle...' testi
    // yalnız `eksik === true` dalını (tamamlandi=false) sınıyordu; `eksik:
    // true` SABİTİNE dönen bir mutasyon o testte YAKALANMAZDI. Bu SİMETRİK
    // kontrol `tamamlandi=true` dalını (teslim_edildi → eksik=false) sınar.
    const matrixCache = queryClient.getQueryData<DocumentMatrix>(documentKeys.matrix('org-1', 'loc-1'));
    const aliAsiKarti = matrixCache?.satirlar
      .find((s) => s.childId === 'c-ali')
      ?.belgeler.find((b) => b.docType === 'asi-karti');
    expect(aliAsiKarti?.eksik).toBe(false);

    cozSetChildDocument();
    await screen.findByRole('button', { name: teslimAd });
  });

  it('hücre menüsünden Onayla durumu onaylandi yapar', async () => {
    // Onayla yalnız durum==='teslim_edildi' iken etkin (brief §Adım 3) — bu
    // yüzden fikstür Ali'nin asi-karti'sini ÖNCEDEN teslim_edildi kurar.
    const rows = belgeGuncelle(dortDurumFixture(), 'c-ali', 'asi-karti', { durum: 'teslim_edildi', eksik: false });
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.onayla }));

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c-ali', {
      docType: 'asi-karti',
      durum: 'onaylandi',
    });
  });

  it('Onayla, durum teslim_edildi DEĞİLKEN devre dışıdır', async () => {
    // asi-karti fikstürde 'bekleniyor' — Onayla tıklanamaz, mutasyon TETİKLENMEZ.
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    const onaylaItem = await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.onayla });
    expect(onaylaItem).toHaveAttribute('data-disabled');

    await user.click(onaylaItem);
    expect(mockedSetChildDocument).not.toHaveBeenCalled();
  });

  it('Düzeltme iste gerekçe olmadan gönderilemez', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.gonder }));

    // İstemci mesajı ile sunucu mesajı AYNI kaynaktan (belgeDurumSchema'nın
    // refine'ı) gelir — dize burada YENİDEN YAZILMADI, şemadan BİREBİR.
    expect(await within(dialog).findByText('Düzeltme istenirken gerekçe yazılmalıdır')).toBeInTheDocument();
    expect(mockedSetChildDocument).not.toHaveBeenCalled();
  });

  it('Düzeltme iste gerekçeyle gönderilince duzeltme_istendi + notMetni yazılır', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    // hücre toggle describe'ı İLE AYNI kalıp — promise ÇÖZÜLMEDEN bırakılır,
    // aksi halde onSettled'ın invalidate'i (P3 kararı) statik mock'la ANINDA
    // refetch edip cache'i eski (stale) fikstüre döndürür; aşağıdaki `eksik`
    // kontrolü bu durumda YANLIŞLIKLA de doğru görünebilirdi (asi-karti'nin
    // stale hâli ZATEN eksik=true — mutasyon kanıtının GEÇERLİLİĞİNİ
    // BOZARDI). Optimistic pencerede sınamak bu belirsizliği ortadan kaldırır.
    let cozSetChildDocument: () => void = () => {};
    mockedSetChildDocument.mockReturnValue(
      new Promise<void>((resolve) => {
        cozSetChildDocument = resolve;
      }),
    );
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    renderPage(queryClient);

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));

    const dialog = await screen.findByRole('dialog');
    const alan = within(dialog).getByRole('textbox');
    await user.type(alan, 'Tarih bölümü eksik');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.gonder }));

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c-ali', {
      docType: 'asi-karti',
      durum: 'duzeltme_istendi',
      notMetni: 'Tarih bölümü eksik',
    });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    // Mutasyon kanıtı (Adım 6, öz-inceleme) — `onMutate`'in `eksik` hesabı
    // yalnız erişilebilir adda (durum etiketi) DOĞRULANMIYOR: `eksik:false`
    // hard-code'u (ampirik olarak denendi — bkz. rapor) aria-label'ı
    // DEĞİŞTİRMEDİĞİ için sahte-yeşil veriyordu. Cache'in KENDİSİNİ okuyarak
    // `eksik`in GERÇEKTEN `!tamamlandi`den türediği kanıtlanır: duzeltme_
    // istendi TAMAMLANMIŞ SAYILMAZ (`tamamlandi=false`), bu yüzden doğru
    // davranışta `eksik` TRUE kalmalı — filterDocumentRows'un docType
    // filtresi ve missingDocs bu alanı okur.
    const matrixCache = queryClient.getQueryData<DocumentMatrix>(documentKeys.matrix('org-1', 'loc-1'));
    const aliAsiKarti = matrixCache?.satirlar
      .find((s) => s.childId === 'c-ali')
      ?.belgeler.find((b) => b.docType === 'asi-karti');
    expect(aliAsiKarti?.durum).toBe('duzeltme_istendi');
    expect(aliAsiKarti?.eksik).toBe(true);

    cozSetChildDocument();
  });

  it('Düzeltme iste → Gönder sonrası hücre menüsü KAPANIR (G59 C-2)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedSetChildDocument.mockReturnValue(new Promise<void>(() => {}));
    const user = userEvent.setup();
    renderPage();
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Tarih bölümü eksik');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.gonder }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(screen.getByRole('button', { name: menuAd })).toHaveAttribute('aria-expanded', 'false');
  });

  it('Düzeltme iste → Vazgeç sonrası hücre menüsü KAPANIR ve durum yazılmaz (G59 C-2)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.vazgec }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(mockedSetChildDocument).not.toHaveBeenCalled();
  });

  it('koşulu sağlamayan çocukta hücre boştur ve tıklanamaz', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    await screen.findByTestId('evrak-matrisi');

    // Bora özel eğitim İŞARETLİ DEĞİL → RAM Raporu hücresi nötr: ne durum
    // butonu ne menü tetikleyicisi render edilir.
    const durumButonAdi = DOCUMENTS_METIN.tablo.hucreEtiket('Bora Ak', 'RAM Raporu', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    expect(screen.queryByRole('button', { name: durumButonAdi })).not.toBeInTheDocument();
    const menuAdi = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Bora Ak', 'RAM Raporu');
    expect(screen.queryByRole('button', { name: menuAdi })).not.toBeInTheDocument();

    expect(screen.getByText(DOCUMENTS_METIN.tablo.gerekliDegilSrOnly)).toBeInTheDocument();
  });

  it('gecikmiş belge danger rozetiyle ve gün sayısıyla gösterilir', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const gecikmisAd = DOCUMENTS_METIN.tablo.hucreEtiket(
      'Zeynep Kaya',
      'Sözleşme',
      DOCUMENTS_METIN.durumEtiketi.bekleniyor,
      4,
    );
    // Düzeltme turu 1 (Minor #4) — bir önceki tur `findByRole` sorgusunu
    // ZATEN "4 gün gecikti" içeren TAM adla kuruyordu; ardından gelen
    // `toHaveAccessibleName(stringContaining(...))` bu yüzden TAUTOLOJİKTİ
    // (sorgunun kendisi zaten bunu kanıtlıyordu — bağımsız bir iddia YOK).
    // "danger rozeti" yarısı hiç sınanmıyordu. Aşağıdaki assertion'lar durum→
    // tone/simge eşlemesini (spec §7) gerçekten sınıyor — bkz. 'durum→tone/
    // simge eşlemesi' describe'ı, bu satırlar onun `geciken` ÖNCELİK
    // kuralının AYNI kanıtını burada da taşır (isim/tarih fikstürü bu teste
    // özel).
    const hucre = await screen.findByRole('button', { name: gecikmisAd });
    expect(hucre.className).toContain('bg-semantic-danger-bg');
    expect(hucre.querySelector('svg')).toHaveClass('lucide-triangle-alert');
  });

  it('satır genişletilince belge başına son tarih ve düzeltme notu görünür', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Ali Demir') }));

    expect(await screen.findByText('Fotoğraf okunmuyor, yeniden gönderin')).toBeInTheDocument();
  });

  it('dosya izinli olmayan belgede yükleme widget bileşeni hiç render edilmez', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Ali Demir') }));

    expect(screen.queryByTestId('evrak-widget-asi-karti')).toBeNull();
    expect(await screen.findByText(DOCUMENTS_METIN.yukleme.dosyaIzinliDegil)).toBeInTheDocument();
  });

  it('gerekli=false belge satır detayında HİÇ görünmez (kolon hizasına bağlı değil)', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Bora Ak') }));

    expect(screen.queryByTestId('evrak-widget-ram-heyet-raporu')).toBeNull();
  });

  it('durum rozeti satır detayında görünür — onaylandi VE duzeltme_istendi aynı satırda ayırt edilir', async () => {
    // Ali'nin anne-foto'su fikstürden ZATEN duzeltme_istendi; kvkk-onayi'yi
    // AYRICA onaylandi yaparak AYNI satırda iki farklı durum rozeti kurulur.
    const rows = belgeGuncelle(dortDurumFixture(), 'c-ali', 'kvkk-onayi', {
      durum: 'onaylandi',
      eksik: false,
      teslimTarihi: '2025-09-01',
    });
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Ali Demir') }));

    expect(await screen.findByText(DOCUMENTS_METIN.durumEtiketi.onaylandi)).toBeInTheDocument();
    expect(screen.getByText(DOCUMENTS_METIN.durumEtiketi.duzeltme_istendi)).toBeInTheDocument();
  });

  // Kontrolör kararı (düzeltme turu 1) — bir önceki tur HER durumda tıklamayı
  // 'bekleniyor'a yazıyordu: onaylı bir belge yanlış tıklamayla (menü/onay
  // GEREKMEDEN) onaysızlaşabiliyordu — sessiz veri bozulması. Yeni davranış:
  // onaylandi'da tıklama ETKİSİZ; geri dönüş yalnız menünün bilinçli "Onayı
  // kaldır" eylemiyle olur.
  it('onaylandi hücreye tıklamak ETKİSİZDİR; menüdeki "Onayı kaldır" teslim_edildi yazar', async () => {
    const rows = belgeGuncelle(dortDurumFixture(), 'c-ali', 'asi-karti', {
      durum: 'onaylandi',
      eksik: false,
      teslimTarihi: '2025-09-01',
    });
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const onayliAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ali Demir', 'Aşı Kartı', DOCUMENTS_METIN.durumEtiketi.onaylandi);
    const hucre = await screen.findByRole('button', { name: onayliAd });
    expect(hucre).toBeDisabled();

    await user.click(hucre);
    expect(mockedSetChildDocument).not.toHaveBeenCalled();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.onayiKaldir }));

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c-ali', {
      docType: 'asi-karti',
      durum: 'teslim_edildi',
    });
  });

  // "Onayı kaldır" yalnız durum==='onaylandi' iken menüde GÖRÜNÜR — başka
  // hiçbir durumda karışıklığa yol AÇMAMALI.
  it('"Onayı kaldır" yalnız onaylandi iken menüde görünür', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    // Ali'nin asi-karti'si fikstürde 'bekleniyor'.
    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ali Demir', 'Aşı Kartı');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    expect(screen.queryByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.onayiKaldir })).not.toBeInTheDocument();
  });

  // Yeni durum makinesi (kontrolör kararı) — duzeltme_istendi'de tıklama
  // artık 'bekleniyor'a DEĞİL, doğrudan 'teslim_edildi'ye geçer (veli
  // düzeltilmiş belgeyi getirdi — doğal yol).
  it('duzeltme_istendi hücreye tıklamak teslim_edildi yazar (bekleniyor DEĞİL)', async () => {
    // Ali'nin anne-foto'su fikstürden ZATEN duzeltme_istendi.
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const duzeltmeAd = DOCUMENTS_METIN.tablo.hucreEtiket(
      'Ali Demir',
      'Anne Foto',
      DOCUMENTS_METIN.durumEtiketi.duzeltme_istendi,
    );
    const hucre = await screen.findByRole('button', { name: duzeltmeAd });
    await user.click(hucre);

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c-ali', {
      docType: 'anne-foto',
      durum: 'teslim_edildi',
    });
  });
});

// Düzeltme turu 1 (Minor #4) — spec §7'nin durum→tone/simge görünüm
// tablosunun KENDİSİ, önceki turda HİÇBİR kapıyla korunmuyordu (tek test
// tautolojikti — bkz. yukarıdaki 'gecikmiş belge' testinin güncellenmiş
// yorumu). Bu describe, dört durumun HER BİRİNİ tone (arka plan sınıfı) VE
// simge (lucide svg sınıfı) üzerinden bağımsız olarak sınar — erişilebilir
// ada BAĞLI DEĞİL.
describe('DocumentsPage — durum→tone/simge eşlemesi (spec §7, düzeltme turu 1 Minor #4)', () => {
  it.each([
    ['bekleniyor', 'bg-semantic-neutral-bg', 'lucide-circle'],
    ['teslim_edildi', 'bg-semantic-info-bg', 'lucide-check'],
    ['onaylandi', 'bg-semantic-success-bg', 'lucide-check-check'],
    ['duzeltme_istendi', 'bg-semantic-warning-bg', 'lucide-rotate-ccw'],
  ] as const)('%s durumu tone=%s ve simge=%s ile çizilir', async (durum, toneSinifi, ikonSinifi) => {
    const rows = belgeGuncelle(dortDurumFixture(), 'c-ali', 'asi-karti', {
      durum,
      eksik: durum === 'bekleniyor' || durum === 'duzeltme_istendi',
      geciken: false,
    });
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const ad = DOCUMENTS_METIN.tablo.hucreEtiket('Ali Demir', 'Aşı Kartı', DOCUMENTS_METIN.durumEtiketi[durum]);
    const hucre = await screen.findByRole('button', { name: ad });
    expect(hucre.className).toContain(toneSinifi);
    // lucide-check VE lucide-check-check ikisi de "lucide-check" alt dizesini
    // İÇERİR — tam sınıf listesini boşluk-ayrıştırıp TAM eşleşme arıyoruz
    // (toContain'in yanlışlıkla check-check'i check ile eşleştirmesini önler).
    const ikonSiniflari = (hucre.querySelector('svg')?.getAttribute('class') ?? '').split(' ');
    expect(ikonSiniflari).toContain(ikonSinifi);
  });

  it('geciken=true HER durumda danger tone + triangle-alert simgesiyle ÖNCELİKLİDİR', async () => {
    // Zeynep'in veli-sozlesmesi fikstürden ZATEN geciken:true, durum:'bekleniyor'.
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const ad = DOCUMENTS_METIN.tablo.hucreEtiket('Zeynep Kaya', 'Sözleşme', DOCUMENTS_METIN.durumEtiketi.bekleniyor, 4);
    const hucre = await screen.findByRole('button', { name: ad });
    expect(hucre.className).toContain('bg-semantic-danger-bg');
    expect(hucre.className).not.toContain('bg-semantic-neutral-bg');
    const ikonSiniflari = (hucre.querySelector('svg')?.getAttribute('class') ?? '').split(' ');
    expect(ikonSiniflari).toContain('lucide-triangle-alert');
    expect(ikonSiniflari).not.toContain('lucide-circle');
  });
});

describe('DocumentsPage — checkbox-dosya BAĞIMSIZLIĞI', () => {
  it('dosya yüklemek durumu DEĞİŞTİRMEZ (setChildDocument çağrılmaz)', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedUploadChildDocumentFile.mockResolvedValue('org-1/children/child-1/anne-foto/dosya.pdf');
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    await user.click(within(matrisi).getByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Ada Yılmaz') }));

    const widget = await screen.findByTestId('evrak-widget-anne-foto');
    const dosya = new File(['x'], 'asi-karti.pdf', { type: 'application/pdf' });
    const input = within(widget).getByDisplayValue('') as HTMLInputElement;
    await user.upload(input, dosya);

    await screen.findByText(DOCUMENTS_METIN.yukleme.basarili);
    expect(mockedUploadChildDocumentFile).toHaveBeenCalledWith('org-1', 'child-1', 'anne-foto', dosya);
    expect(mockedSetChildDocument).not.toHaveBeenCalled();

    // durum DEĞİŞMEDİ — hücrenin erişilebilir adı hâlâ 'Bekleniyor'.
    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    expect(within(matrisi).getByRole('button', { name: beklemedeAd })).toBeInTheDocument();
  });
});

describe('DocumentsPage — tebligat modalı', () => {
  it('resmi yazı GERÇEK içerik üretir; iletişim kanalı satırı ve "Yakında" rozeti yok', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    await user.click(within(matrisi).getByRole('button', { name: DOCUMENTS_METIN.tablo.tebligHazirla }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(DOCUMENTS_METIN.modal.baslik)).toBeInTheDocument();

    // "İletişim Kanalı ve Biçimi" satırı Y3-5b'de kalktı; kalkan anahtarların
    // dizgeleri sabit yazılır (anahtarların kendisi artık yok).
    expect(within(dialog).queryByText('İletişim Kanalı ve Biçimi')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Yakında')).not.toBeInTheDocument();

    const taslak = within(dialog).getByDisplayValue(/Sayı : EVR-/) as HTMLTextAreaElement;
    expect(taslak).toHaveAttribute('readonly');
    expect(taslak.value).toContain('Sayın Ayşe Yılmaz');
  });

  it('"Yazdır / PDF" ve "Taslağı Kopyala" gerçek eylemlerdir (window.print + clipboard)', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    // children-detail.test.tsx İLE AYNI kalıp — A6 sırası: setup() ÖNCE,
    // clipboard override SONRA (jsdom'da navigator.clipboard yalnız getter,
    // Object.assign İLE ATANAMAZ).
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    await user.click(within(matrisi).getByRole('button', { name: DOCUMENTS_METIN.tablo.tebligHazirla }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.modal.yazdirButon }));
    expect(printSpy).toHaveBeenCalled();
    // G93-E — TebligatYazisiPrint kökü serif yazı ailesi alır; eski
    // `font-mono` gövdesi KALKTI (print.css `[data-print-yazi="serif"]` kuralı).
    const printArea = document.querySelector('[data-print-area]') as HTMLElement;
    expect(printArea.querySelector('[data-print-yazi="serif"]')).not.toBeNull();
    expect(printArea.querySelector('.font-mono')).toBeNull();
    // Görev 11 kablosu: Yazdır → log_type='tebligat', action='yazdirildi', N=1,
    // hedef özeti KİŞİ ADI TAŞIMAZ (yalnız sayı+belge-türü).
    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'tebligat',
        'yazdirildi',
        DOCUMENTS_METIN.modal.baslik,
        `1 veli — ${DOCUMENTS_METIN.modal.baslik}`,
        1,
      ),
    );

    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.modal.kopyalaButon }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('Sayı : EVR-'));
    await screen.findByText(DOCUMENTS_METIN.modal.kopyalandi);
    // Kopyala → log_type='tebligat', action='kopyalandi'.
    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'tebligat',
        'kopyalandi',
        DOCUMENTS_METIN.modal.baslik,
        `1 veli — ${DOCUMENTS_METIN.modal.baslik}`,
        1,
      ),
    );
  });

  it('log_communication HATA verirse Kopyala/Yazdır akışını BLOKLAMAZ (ana eylem yine çalışır + uyarı toast)', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedLogCommunication.mockRejectedValue(new Error('yetkisiz'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    await user.click(within(matrisi).getByRole('button', { name: DOCUMENTS_METIN.tablo.tebligHazirla }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.modal.kopyalaButon }));
    // Kopyalama log hatasına RAĞMEN gerçekleşti (birincil eylem geri alınmadı).
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('Sayı : EVR-'));
    await screen.findByText(DOCUMENTS_METIN.modal.kopyalandi);
    await screen.findByText(DOCUMENTS_METIN.modal.logHata);

    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.modal.yazdirButon }));
    expect(printSpy).toHaveBeenCalled();
  });
});

// G45 Faz 2 Görev 8 — tebligat metnine son tarih + gecikme bilgisi.
// ⚠ Brief'in Adım 1 kod parçacığı ("Zeynep Kaya için tebligat" erişilebilir
// adı, "Okul Öncesi Veli Sözleşmesi" etiketi) Görev 5/6/7'DEN ÖNCE yazıldığı
// için BAYAT — evrak-matrisi.tsx'in "Tebliğ Hazırla" düğmesi öğrenci adı
// TAŞIMAZ (bkz. `EvrakSatiri` bileşenindeki `tablo.tebligHazirla` düğmesi: aria-label YOK, sabit metin) ve bu
// yüzden dortDurumFixture() gibi BİRDEN ÇOK uyumsuz satırda AYNI erişilebilir
// ada sahip birden fazla düğme olur — satıra `closest('tr')` ile scope
// edilir (matris zaten `evrak-satir-isim` span'ını `<tr>` içinde render eder).
// Etiket de gerçek fikstürün KISA_ETIKET sözlüğünden ('Sözleşme') gelir,
// brief'in icat ettiği uzun addan DEĞİL.
describe('DocumentsPage — tebligat modalı: son tarih ve gecikme (Görev 8)', () => {
  it('tebligat metni eksik belgenin son tarihini ve gecikmesini taşır', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    const zeynepIsim = await within(matrisi).findByText('Zeynep Kaya');
    const zeynepRow = zeynepIsim.closest('tr') as HTMLElement;
    await user.click(within(zeynepRow).getByRole('button', { name: DOCUMENTS_METIN.tablo.tebligHazirla }));

    const metin = await screen.findByTestId('tebligat-metin');
    expect(metin).toHaveTextContent('Sözleşme');
    expect(metin).toHaveTextContent('son teslim tarihi');
    expect(metin).toHaveTextContent('4 gün gecikti');
  });

  it('gecikmesi olmayan belgede gecikme cümlesi YAZILMAZ', async () => {
    const rows = dortDurumFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    const aliIsim = await within(matrisi).findByText('Ali Demir');
    const aliRow = aliIsim.closest('tr') as HTMLElement;
    await user.click(within(aliRow).getByRole('button', { name: DOCUMENTS_METIN.tablo.tebligHazirla }));

    const metin = await screen.findByTestId('tebligat-metin');
    expect(metin).not.toHaveTextContent('gecikti');
  });
});

// G45 Faz 3 Görev 12 (K-G45-11, E34) — özet şeridine "toplu tebligat" düğmesi:
// matrise checkbox kolonu EKLENMEZ, seçim kümesi = ekranda FİLTRELENMİŞ ve
// EKSİK EVRAKI OLAN satırlar (evrak-ozet.tsx:eksiklilerListesi İLE AYNI
// tanım). Her öğrenci için buildTebligatMetni AYRI çağrılır (metinler
// BİRLEŞTİRİLMEZ, resmi yazı biçimi bozulmaz) ve yazdırma alanı raporYazdir
// İLE AYNI state-kapılı kalıptadır (print-alanlari.test.tsx'in KVKK bekçisi —
// koşulsuz render edilseydi ekrandaki HERHANGİ bir window.print() bu N
// tebligatı da basardı).
describe('DocumentsPage — toplu tebligat (Görev 12, K-G45-11/E34)', () => {
  // Ada + Ceyda eksik evraklı (sırasıyla anne-foto/baba-foto eksik); Bora
  // TÜM belgeleri tamam (eksikSayisi=0) — seçim kümesinin "eksiği olan"
  // filtresini GERÇEKTEN daralttığını (3 satırdan 2'si) kanıtlamak için
  // bilinçli kurgu.
  function topluFixture(): DocumentMatrixRow[] {
    const ada = satir({
      childId: 'c-ada',
      ad: 'Ada',
      soyad: 'Yılmaz',
      belgeler: docsFixture(DOCUMENT_TYPE_SLUGS.filter((s) => s !== 'anne-foto')),
      guardianName: 'Ayşe Yılmaz',
    });
    const bora = satir({
      childId: 'c-bora',
      ad: 'Bora',
      soyad: 'Kaya',
      belgeler: docsFixture([...DOCUMENT_TYPE_SLUGS]),
      guardianName: 'Deniz Kaya',
    });
    const ceyda = satir({
      childId: 'c-ceyda',
      ad: 'Ceyda',
      soyad: 'Er',
      belgeler: docsFixture(DOCUMENT_TYPE_SLUGS.filter((s) => s !== 'baba-foto')),
      guardianName: 'Elif Er',
    });
    return [ada, bora, ceyda];
  }

  it('toplu tebligat düğmesi filtrelenmiş ve EKSİĞİ OLAN satır sayısını gösterir', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    await screen.findByTestId('evrak-matrisi');

    // Bora eksiksiz — sayaç 3 DEĞİL, 2 (Ada + Ceyda).
    expect(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) })).toBeInTheDocument();
  });

  it('eksiği olan öğrenci yoksa düğme devre dışı', async () => {
    const rows = topluFixture().map((r) => ({ ...r, belgeler: docsFixture([...DOCUMENT_TYPE_SLUGS]) }));
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    await screen.findByTestId('evrak-matrisi');

    const dugme = screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(0) });
    expect(dugme).toBeDisabled();
  });

  // ⚠ Metodoloji notu (ampirik olarak yakalandı — bkz. rapor): bu describe'ın
  // testleri `renderPage()` üzerinden RouterProvider İÇİNDE render eder.
  // `window.print` mock'unun İÇİNDE bir `expect()` BAŞARISIZ olursa, React
  // Router'ın errorElement'siz rotalarda devreye giren VARSAYILAN hata sınırı
  // bu hatayı YUTAR — dışarıdaki teste YANSIMAZ (mutasyon denemesinde bir
  // AssertionError'ın "React Router caught the following error..." olarak
  // loglanıp testin YİNE DE ✓ geçtiği GÖZLEMLENDİ). Bu yüzden aşağıdaki iki
  // testte doğrulama mock İÇİNDE değil, mock yalnız veriyi YAKALAR
  // (side-channel değişken), `expect()` çağrıları tıklamadan SONRA test
  // gövdesinde çalışır — bu şekilde bir başarısızlık GERÇEKTEN teste yansır.
  it('tıklayınca her öğrenci için ayrı tebligat metni üretir (birleştirilmiş tek metin DEĞİL)', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    let yakalananSayfalar: string[] = [];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      yakalananSayfalar = area
        ? Array.from(area.querySelectorAll('[data-testid="toplu-tebligat-sayfa"]')).map((el) => el.textContent ?? '')
        : [];
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('evrak-matrisi');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    // İKİ eksik öğrenci → İKİ AYRI sayfa (Bora dahil DEĞİL — eksiksiz).
    expect(yakalananSayfalar).toHaveLength(2);
    // Her sayfa YALNIZ kendi öğrencisinin adını taşır — birleştirilmiş TEK
    // metin OLSAYDI her iki isim de HER sayfada görünürdü.
    expect(yakalananSayfalar[0]).toContain('Ada Yılmaz');
    expect(yakalananSayfalar[0]).not.toContain('Ceyda Er');
    expect(yakalananSayfalar[1]).toContain('Ceyda Er');
    expect(yakalananSayfalar[1]).not.toContain('Ada Yılmaz');
  });

  it('yazdırma alanı yalnız düğmeye basılınca render edilir', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    let alanTiklamaAninda = false;
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      alanTiklamaAninda = document.querySelector('[data-print-area]') !== null;
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('evrak-matrisi');
    // Tıklamadan ÖNCE: print alanı DOM'da YOK (print-alanlari.test.tsx'in
    // KVKK bekçisiyle AYNI iddia) — bu satır mock'un DIŞINDA, doğrudan test
    // gövdesinde çalışır, yukarıdaki yutulma riskine TABİ DEĞİL.
    expect(document.querySelector('[data-print-area]')).toBeNull();

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    // window.print() ÇAĞRILDIĞI ANDA alan DOM'daydı (yakalanan bayrak —
    // mock içindeki bir expect() DEĞİL).
    expect(alanTiklamaAninda).toBe(true);
    // Tıklamadan SONRA: state sıfırlanır, alan tekrar kalkar.
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('communication_logs a TEK satır yazar, recipient_count = N (filtre YOKKEN targetSummary = "N veli — <başlık>")', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('evrak-matrisi');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) }));

    await waitFor(() => expect(mockedLogCommunication).toHaveBeenCalledTimes(1));
    // İnceleme düzeltmesi (Important #1) — targetSummary artık tekil modalın
    // adsız "1 veli — <başlık>" kalıbının ÇOĞUL hâli; filtre YOKSA arkasına
    // hiçbir şey EKLENMEZ (eski davranış DOCUMENTS_METIN.filtreOzeti.yok
    // sabitiydi — o artık targetSummary'nin bir parçası DEĞİL).
    expect(mockedLogCommunication).toHaveBeenCalledWith(
      'org-1',
      'tebligat',
      'yazdirildi',
      DOCUMENTS_METIN.modal.baslik,
      `2 veli — ${DOCUMENTS_METIN.modal.baslik}`,
      2,
    );
  });

  // İnceleme düzeltmesi (Important #2, SAHTE-YEŞİL bulgusu) — bir önceki test
  // filtre UYGULAMADAN koşuyordu, bu yüzden `filtreOzeti`/`logFiltreOzeti`nin
  // GERÇEKTEN taşınıp taşınmadığını hiç sınamıyordu (inceleyicinin ampirik
  // kanıtı: hedefOzeti'ni filtre YOK SAYıLARAK sabit bir dizeye indirgeyen bir
  // mutasyon 281 dosya / 5400 testin TAMAMINI yeşil BIRAKMIŞTI). Bu test
  // AKTİF bir filtreyle (durum=eksik) koşar; beklenen targetSummary'nin
  // filtre bilgisini GERÇEKTEN taşıdığı — genel "filtre yok" sabitine
  // İNDİRGENMEDİĞİ — doğrulanır.
  it('communication_logs — targetSummary AKTİF filtreyi gerçekten taşır (sahte-yeşile karşı bekçi)', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    // ?durum=eksik — Bora (eksiksiz) filtreyi GEÇEMEZ, Ada+Ceyda (2) kalır;
    // filtreler.ts:filtreleriOku'nun derin-bağlantı sözleşmesi (mevcut
    // "adres çubuğundaki ?durum=geciken" testiyle AYNI kalıp).
    renderPage(createQueryClient(), '/documents?durum=eksik');

    await screen.findByTestId('evrak-matrisi');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) }));

    await waitFor(() => expect(mockedLogCommunication).toHaveBeenCalledTimes(1));
    const hedefOzeti = mockedLogCommunication.mock.calls[0][4];
    // Genel "filtre yok" sabitine İNDİRGENMEDİĞİNİN doğrudan kanıtı.
    expect(hedefOzeti).not.toBe(`2 veli — ${DOCUMENTS_METIN.modal.baslik}`);
    expect(hedefOzeti).toBe(
      `2 veli — ${DOCUMENTS_METIN.modal.baslik} — ${DOCUMENTS_METIN.filtreOzeti.onEk} ${DOCUMENTS_METIN.filtre.durumEtiket}: ${DOCUMENTS_METIN.filtre.durumEksik}`,
    );
  });

  // İnceleme düzeltmesi (Important #1, KVKK) — arama kutusuna bir İSİM
  // yazılıp filtrelendiğinde `filterDocumentRows` çocuk/veli adı üzerinden
  // eşleştiriyor (api.ts); bu isim communication_logs'un APPEND-ONLY (silinemez)
  // target_summary'sine SIZMAMALI. Önce mevcut (düzeltilmiş) davranış GERÇEKTEN
  // sızdırmadığını kanıtlar, sonra eski (sızdıran) davranış AMPİRİK olarak
  // geri kurulup testin KIRMIZI düştüğü ayrıca doğrulanır (rapora bkz.).
  it('communication_logs — arama terimiyle filtrelenmiş toplu tebligatta targetSummary KİŞİ ADI TAŞIMAZ', async () => {
    const rows = topluFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    // "Ada" hem çocuk adı hem (dolaylı) arama terimidir — sonuç TEK satıra
    // (Ada) daralır (Bora/Ceyda elenir).
    await user.type(within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket), 'Ada');

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(1) }));

    await waitFor(() => expect(mockedLogCommunication).toHaveBeenCalledTimes(1));
    const hedefOzeti = mockedLogCommunication.mock.calls[0][4] as string;
    expect(hedefOzeti).not.toContain('Ada');
    // Adsız ama arama etkin olduğunu belirten ibare GEÇER.
    expect(hedefOzeti).toBe(
      `1 veli — ${DOCUMENTS_METIN.modal.baslik} — ${DOCUMENTS_METIN.filtreOzeti.onEk} ${DOCUMENTS_METIN.filtreOzeti.aramaUygulandi}`,
    );
  });

  // İnceleme düzeltmesi (Minor #4) — düğmenin sayacı önceki testlerde yalnız
  // "eksiği olan" daralmasıyla (3→2, fixture'ın kendisi) pinliydi; hiçbir test
  // KULLANICI FİLTRESİ uyguladığında sayacın daraldığını doğrulamıyordu.
  it('düğme sayacı aktif filtre altında daralır (?durum=geciken)', async () => {
    // topluFixture()'ın Ada+Ceyda'sına (ikisi de eksik ama GECİKMEMİŞ) bir de
    // gecikmiş Deniz eklenir — filtresiz sayaç 3, `?durum=geciken` İLE yalnız
    // Deniz kalır (Ada/Ceyda elenir) → 1. `row.gecikenSayisi` filtrenin
    // GERÇEKTEN okuduğu alan (filtreler.ts:filterDocumentRows — belgeler[].
    // geciken DEĞİL).
    const gecikenBelgeler = docsFixture(DOCUMENT_TYPE_SLUGS.filter((s) => s !== 'anne-foto')).map((b) =>
      b.docType === 'anne-foto' ? { ...b, geciken: true } : b,
    );
    const deniz = satir({
      childId: 'c-deniz',
      ad: 'Deniz',
      soyad: 'Yıldız',
      belgeler: gecikenBelgeler,
      gecikenSayisi: 1,
    });
    const rows = [...topluFixture(), deniz];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage(createQueryClient(), '/documents?durum=geciken');

    await screen.findByTestId('evrak-matrisi');

    expect(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(1) })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(3) }),
    ).not.toBeInTheDocument();
  });

  // İnceleme düzeltmesi (Minor #3) — orgId'siz kullanımda düğme fail-closed
  // devre dışıdır (eksiği olan öğrenci OLSA BİLE).
  it('orgId yokken düğme fail-closed devre dışıdır (eksiği olan öğrenci olsa bile)', () => {
    const rows = topluFixture();
    render(
      <EvrakOzet
        ozet={ozetten(rows)}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={rows}
        filtreOzeti={null}
        logFiltreOzeti={null}
      />,
    );

    const dugme = screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(2) });
    expect(dugme).toBeDisabled();
  });
});

describe('DocumentsPage — filtre/arama', () => {
  it('arama tabloyu daraltır (ad üzerinden)', async () => {
    const rows = [
      satir({ childId: 'c1', ad: 'Ada', soyad: 'Yılmaz' }),
      satir({ childId: 'c2', ad: 'Bora', soyad: 'Kaya' }),
    ];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    expect(within(matrisi).getByText('Bora Kaya')).toBeInTheDocument();

    await user.type(within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket), 'bora');

    expect(within(matrisi).queryByText('Ada Yılmaz')).not.toBeInTheDocument();
    expect(within(matrisi).getByText('Bora Kaya')).toBeInTheDocument();
  });

  it('arama sonucu boşsa "kayıt bulunamadı" mesajı gösterir', async () => {
    const rows = [satir({ childId: 'c1', ad: 'Ada' })];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ada Yılmaz');
    await user.type(within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket), 'yok-boyle-bir-ogrenci');

    expect(await within(matrisi).findByText(DOCUMENTS_METIN.tablo.kayitBulunamadi)).toBeInTheDocument();
  });

  // Düzeltme turu 1, Important #1 — arama kutusu iki kelimeli bir isim
  // yazarken kelimeler arası boşluğu SİLMEMELİ. Önceki hâlde Input'un
  // `value`'su URL'den türeyen (ve `filtreleriYaz` tarafından `.trim()`lenen)
  // `filters.search`'e DOĞRUDAN bağlıydı: kullanıcı boşluğa bastığı anda
  // trim'li değer URL'e yazılıyor, bir sonraki render'da kontrollü input'un
  // DOM değeri trim'li hâle "geri dönüyordu" — yazılan boşluk anında
  // siliniyordu ("Zeynep " → "Zeynep", sonra "K" yazınca "ZeynepK" oluşuyordu).
  it('iki kelimeli bir isim yazarken kelimeler arası boşluk silinmez', async () => {
    const rows = [
      satir({ childId: 'c1', ad: 'Zeynep', soyad: 'Kaya' }),
      satir({ childId: 'c2', ad: 'Bora', soyad: 'Ak' }),
    ];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Zeynep Kaya');

    const aramaInput = within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket) as HTMLInputElement;
    await user.type(aramaInput, 'Zeynep Kaya');

    expect(aramaInput.value).toBe('Zeynep Kaya');
    expect(within(matrisi).getByText('Zeynep Kaya')).toBeInTheDocument();
    expect(within(matrisi).queryByText('Bora Ak')).not.toBeInTheDocument();
  });

  // Düzeltme turu 2 (Important) — arama + Select EŞZAMANLI kullanıldığında
  // Important #1'in semptomu (kelimeler arası boşluk silinmesi) YENİDEN
  // üretiliyordu: eski `onSelectFiltersChange` (routes/documents/index.tsx)
  // `lastPushedSearchRef`'e HAM (trim'siz) `next.search`'i yazıyordu, ama AYNI
  // çağrının tetiklediği `setFilters` → `filtreleriYaz` URL'e KIRPILMIŞ
  // değeri yazıyordu (filtreler.ts'teki `cikti.q = filters.search.trim()`). Sonraki render'da dış-değişiklik
  // senkron efekti bu sahte farkı ("Zeynep " ref ≠ "Zeynep" URL) "dışarıdan
  // gelen değişiklik" sanıp henüz debounce'lanmamış (boşluklu) `searchInput`'u
  // sessizce kırpılmış hâline geri döndürüyordu — debounce'un 300ms'sini
  // beklemeye GEREK YOK, bug Select'in ANINDA/senkron yazma yolunda.
  it('arama yazarken bir Select değiştirilirse kelimeler arası boşluk YİNE silinmez', async () => {
    const rows = [
      satir({ childId: 'c1', ad: 'Zeynep', soyad: 'Kaya' }),
      satir({ childId: 'c2', ad: 'Bora', soyad: 'Ak' }),
    ];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Zeynep Kaya');

    const aramaInput = within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket) as HTMLInputElement;
    // Sonda boşluklu bir metin — debounce (300ms) DOLMADAN bir Select değişir.
    await user.type(aramaInput, 'Zeynep ');
    expect(aramaInput.value).toBe('Zeynep ');

    // 'eksik' varsayılan 'tumu'dan FARKLI bir değer — Radix Select zaten-
    // seçili değere tıklamada onValueChange'i tetiklemez (Görev 5 mutasyon
    // kanıtı notu), bu yüzden BİLİNÇLİ OLARAK farklı bir seçenek seçiliyor.
    await user.click(within(matrisi).getByLabelText(DOCUMENTS_METIN.filtre.durumEtiket));
    await user.click(screen.getByRole('option', { name: DOCUMENTS_METIN.filtre.durumEksik }));

    // Select değişikliği ANINDA URL'e yazılır (debounce'suz) — bu senkron
    // zincirin HEMEN ardından arama kutusunun DOM değeri boşluğu KORUMALI.
    expect(aramaInput.value).toBe('Zeynep ');

    await user.type(aramaInput, 'Kaya');
    expect(aramaInput.value).toBe('Zeynep Kaya');
  });
});

// G45 Faz 2 Görev 5 — /documents veri katmanı: filtre state'i URL'e taşındı
// (routes/lottery/applications.tsx'teki "yeni ekran" kuralı yorumu emsali), sınıf filtresi geldi
// (K-G45-9), sıralama geldi (features/documents/filtreler.ts:sortDocumentRows).
// ⚠ Faz 1 dersi: get_document_compliance'ın dönüş ŞEKLİ bu görevde DEĞİŞMEDİ —
// fikstür yalnız YENİ satır/sınıf ekler, `satir()`/`docsFixture()` yardımcıları
// (dosya başında tanımlı) AYNEN kullanılır.
describe('DocumentsPage — sıralama ve URL filtreleri (G45 Faz 2 Görev 5)', () => {
  // Zeynep: bir zorunlu belgesi GECİKMİŞ → gecikenSayisi>0 → sıralamada 1.
  // Ali: gecikme yok ama bir belgesi 'teslim_edildi' (onay bekliyor, "inceleme")
  // → sıralamada 2. Bora: tüm belgeleri 'onaylandi' (ne eksik ne inceleme) →
  // sıralamada 3. Zeynep+Ali "Papatya" sınıfında, Bora "Kelebekler"de — sınıf
  // filtresi testi listeyi GERÇEKTEN daraltabilsin diye bilinçli ayrım.
  function siralamaFixture(): DocumentMatrixRow[] {
    const zeynepBelgeler = docsFixture();
    zeynepBelgeler[0] = { ...zeynepBelgeler[0], geciken: true, eksik: true, durum: 'bekleniyor' };
    const zeynep = satir({
      childId: 'c-zeynep',
      ad: 'Zeynep',
      soyad: 'Kaya',
      classId: 'cls-1',
      sinif: 'Papatya',
      belgeler: zeynepBelgeler,
      gecikenSayisi: 1,
    });

    const ali = satir({
      childId: 'c-ali',
      ad: 'Ali',
      soyad: 'Demir',
      classId: 'cls-1',
      sinif: 'Papatya',
      belgeler: docsFixture(['anne-foto']),
      gecikenSayisi: 0,
    });

    const boraBelgeler = docsFixture().map((b) => ({
      ...b,
      durum: 'onaylandi' as const,
      eksik: false,
      teslimTarihi: '2025-09-01',
      dosyaVar: true,
    }));
    const bora = satir({
      childId: 'c-bora',
      ad: 'Bora',
      soyad: 'Ak',
      classId: 'cls-2',
      sinif: 'Kelebekler',
      belgeler: boraBelgeler,
      gecikenSayisi: 0,
    });

    return [zeynep, ali, bora];
  }

  it('gecikmesi olan öğrenci listenin başında, sonra inceleme bekleyen, sonra ad sırası', async () => {
    const rows = siralamaFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const satirlar = await screen.findAllByTestId('evrak-satir-isim');
    expect(satirlar.map((s) => s.textContent)).toEqual(['Zeynep Kaya', 'Ali Demir', 'Bora Ak']);
  });

  it('sınıf filtresi seçilince URL güncellenir ve liste daralır', async () => {
    const rows = siralamaFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findAllByTestId('evrak-satir-isim');
    await user.click(screen.getByLabelText(DOCUMENTS_METIN.filtre.sinifEtiket));
    await user.click(screen.getByRole('option', { name: 'Papatya' }));

    await waitFor(() => expect(router.state.location.search).toContain('sinif=cls-1'));
    expect(screen.queryByText('Bora Ak')).toBeNull();
  });

  it('adres çubuğundaki ?durum=geciken filtresi açılışta uygulanır', async () => {
    const rows = siralamaFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage(createQueryClient(), '/documents?durum=geciken');

    expect(await screen.findByText('Zeynep Kaya')).toBeInTheDocument();
    expect(screen.queryByText('Bora Ak')).toBeNull();
  });

  // Radix Select 'zaten seçili olan aynı seçeneğe tıklama' durumunda
  // onValueChange'i HİÇ tetiklemeyebilir (no-op) — bu yüzden "varsayılana
  // GERİ DÖN" senaryosu ÖNCE varsayılan-DIŞI bir değere geçip (durum=eksik
  // URL'e yazılır, doğrulanır) SONRA 'Tümü'ye dönerek kurulur: yalnız bu
  // sıra `onFiltersChange`'in gerçekten çağrıldığını (ve `filtreleriYaz`'ın
  // 'tumu' değerini URL'DEN SİLDİĞİNİ) kanıtlar — mutasyon kanıtı (Adım 7)
  // bunu doğruladı.
  it('varsayılan filtreler URL kirletmez', async () => {
    const rows = siralamaFixture();
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findAllByTestId('evrak-satir-isim');
    await user.click(screen.getByLabelText(DOCUMENTS_METIN.filtre.durumEtiket));
    await user.click(screen.getByRole('option', { name: DOCUMENTS_METIN.filtre.durumEksik }));
    await waitFor(() => expect(router.state.location.search).toContain('durum=eksik'));

    await user.click(screen.getByLabelText(DOCUMENTS_METIN.filtre.durumEtiket));
    await user.click(screen.getByRole('option', { name: DOCUMENTS_METIN.filtre.durumTumu }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
  });
});

describe('DocumentsPage — yazdırma (özet)', () => {
  it('"Raporu Yazdır" butonu window.print çağırır', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('evrak-matrisi');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalled();
  });
});

// Düzeltme turu 1, Minor #2 — `filtreleriOku` URL kullanıcı girdisidir (zil/
// dashboard/paylaşılan link ile GELEBİLİR), sınır durumları doğrudan
// kilitlenir: bilinmeyen `durum` değeri sessizce 'tumu'ya düşer, bilinmeyen
// `sinif` id'si olduğu gibi taşınır (ekran ÇÖKMEZ — filtreleme sonucu yalnız
// boş bir liste üretir, `filterDocumentRows` zaten `classId===row.classId`
// eşleşmesi ARAR, eşleşmeyince satırı ELER).
describe('filtreleriOku — URL sınır durumları (Düzeltme turu 1, Minor #2)', () => {
  it('bilinmeyen ?durum değeri sessizce "tumu"ya düşer', () => {
    const params = new URLSearchParams('durum=uydurma-bir-deger');
    expect(filtreleriOku(params).compliance).toBe('tumu');
  });

  it('bilinmeyen ?sinif id\'si olduğu gibi taşınır ve filtreleme sonucu boş liste üretir (ekran çökmez)', () => {
    const params = new URLSearchParams('sinif=yok-boyle-bir-sey');
    const filters = filtreleriOku(params);
    expect(filters.classId).toBe('yok-boyle-bir-sey');

    const rows = [satir({ childId: 'c1', classId: 'cls-gercek', sinif: 'Papatya' })];
    expect(filterDocumentRows(rows, filters)).toEqual([]);
  });
});

// M-2 düzeltmesi (final bütün-dal incelemesi) — "inceleme bekliyor" tanımı
// eskiden api.ts:filterDocumentRows VE filtreler.ts:sortDocumentRows'ta AYRI
// AYRI yazılıydı; ikisi de artık filtreler.ts:incelemeBekliyor'un TEK
// kaynağını okur. Mevcut fikstürlerin HİÇBİRİ `gerekli:false` +
// `durum:'teslim_edildi'` birleşimini taşımadığından yardımcının
// `b.gerekli &&` koşulu daha önce hiçbir testte mutasyona duyarlı DEĞİLDİ
// (final-fix-report.md M-2 mutasyon kanıtı) — bu iki test o boşluğu kapatır.
describe('incelemeBekliyor — tek kaynak, isteğe bağlı belge sayılmaz (M-2)', () => {
  it('yalnız GEREKLİ OLMAYAN bir belge teslim_edildi ise inceleme bekliyor SAYILMAZ', () => {
    const belgeler = docsFixture();
    const idx = belgeler.findIndex((b) => b.docType === 'anne-foto');
    belgeler[idx] = { ...belgeler[idx], gerekli: false, durum: 'teslim_edildi', eksik: false };
    const row = satir({ belgeler, gecikenSayisi: 0 });

    expect(incelemeBekliyor(row)).toBe(false);
    expect(filterDocumentRows([row], { ...VARSAYILAN_FILTRELER, compliance: 'inceleme' })).toEqual([]);
  });

  it('GEREKLİ bir belge teslim_edildi ise inceleme bekliyor SAYILIR', () => {
    const belgeler = docsFixture(['acil-durum-formu']);
    const row = satir({ belgeler, gecikenSayisi: 0 });

    expect(incelemeBekliyor(row)).toBe(true);
    expect(filterDocumentRows([row], { ...VARSAYILAN_FILTRELER, compliance: 'inceleme' })).toEqual([row]);
  });
});

// documentKeys.matrix — invalidate hedefinin doğru anahtarla eşleştiğini
// dolaylı olarak yukarıdaki toggle/upload testleri zaten kanıtlıyor
// (mockedFetchDocumentMatrix yeniden çağrılmasa da queryClient state'i
// optimistic güncellemeyle doğrulanıyor); burada yalnız anahtar biçimini
// sabitliyoruz (regresyon kilidi — health/messages.ts:healthKeys İLE AYNI kalıp).
describe('documentKeys', () => {
  it('matrix — org bazlı liste anahtarı üretir (rotanın kullandığı GERÇEK anahtar)', () => {
    expect(documentKeys.matrix('org-1')).toEqual(['org', 'org-1', 'documents', 'matrix']);
  });

  it('compliance — Faz 2/3\'ün tükettiği kanonik anahtar (brief sözleşmesi)', () => {
    expect(documentKeys.compliance('org-1')).toEqual(['org', 'org-1', 'documents', 'compliance']);
  });
});

describe('DocumentsPage — birikimli liste (G59 Görev A2, D1a)', () => {
  // jsdom bütçesi: 50 satır × 9 belge = 450 hücre (her biri Radix DropdownMenu +
  // Dialog kökü) 10 s testTimeout'u zorlar; 2 belge yeter — ölçüt "≤ SAYFA_BOYUTU ×
  // belge sayısı" oranıdır, mutlak sayı değil. Kolonlar rows[0].belgeler'den türer.
  const BELGELER = docsFixture().slice(0, 2);
  const BELGE_SAYISI = BELGELER.length;
  function buyukRoster(n: number): DocumentMatrixRow[] {
    return Array.from({ length: n }, (_, i) =>
      satir({ childId: `child-${i}`, ad: `Ad${String(i).padStart(3, '0')}`, soyad: 'Test', belgeler: BELGELER }),
    );
  }
  beforeEach(() => {
    const rows = buyukRoster(120);
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
  });

  it('ilk render en fazla SAYFA_BOYUTU satır ve SAYFA_BOYUTU×belge hücre menüsü mount eder', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(SAYFA_BOYUTU);
    const menuler = screen.getAllByRole('button', { name: /— menü$/ });
    expect(menuler).toHaveLength(SAYFA_BOYUTU * BELGE_SAYISI);
    expect(screen.getByText(DOCUMENTS_METIN.tablo.gosterilen(SAYFA_BOYUTU, 120))).toBeInTheDocument();
  });

  // 120 satır × 2 belge menüsü jsdom'da render edildiğinde genel 10 sn tavanına yaklaşıyor
  // (yükte 11,7 sn ölçüldü — G60b Dalga D); G47 kararı gereği vite.config.ts'teki global
  // testTimeout: 10_000 SABİT bırakılır (tavanı global yükseltmek gerçek assertion hatasını
  // genel bir STACK_TRACE_ERROR'ın arkasına gizler — vite.config.ts içindeki mevcut yorum
  // bunu anlatır), bu yüzden pay YALNIZ bu iki teste yerel olarak verilir.
  it('"daha göster" düğmesi kalan sayıyı taşır, tıklayınca 50 satır daha ekler ve sonda kaybolur', { timeout: 20_000 }, async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(2 * SAYFA_BOYUTU);
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(120 - 2 * SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(120);
    expect(screen.queryByRole('button', { name: /daha göster$/ })).toBeNull();
  });

  // 120 satır × 2 belge menüsü jsdom'da render edildiğinde genel 10 sn tavanına yaklaşıyor
  // (yükte 11,7 sn ölçüldü — G60b Dalga D); G47 kararı gereği vite.config.ts'teki global
  // testTimeout: 10_000 SABİT bırakılır (tavanı global yükseltmek gerçek assertion hatasını
  // genel bir STACK_TRACE_ERROR'ın arkasına gizler — vite.config.ts içindeki mevcut yorum
  // bunu anlatır), bu yüzden pay YALNIZ bu iki teste yerel olarak verilir.
  it('filtre değişince gösterim SAYFA_BOYUTU satıra geri döner', { timeout: 20_000 }, async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.dahaFazla(SAYFA_BOYUTU) }));
    expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(2 * SAYFA_BOYUTU);
    await user.type(screen.getByLabelText(DOCUMENTS_METIN.filtre.aramaEtiket), 'Ad');
    await waitFor(() => expect(screen.getAllByTestId('evrak-satir-isim')).toHaveLength(SAYFA_BOYUTU));
  });

  it('EvrakOzet toplu tebligat sayacı sayfalamadan ETKİLENMEZ (seçim kümesi tüm filtrelenmiş satırlar)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    expect(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.topluTebligatButon(120) })).toBeInTheDocument();
  });

  it('tablo sarmalayıcısı konumlandırılmıştır — sr-only span kabın dışına taşımaz (G59 C-1)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const kaydirma = screen.getByTestId('evrak-matrisi-kaydirma');
    expect(kaydirma).toHaveClass('relative');
    expect(kaydirma).toHaveClass('overflow-x-auto');
  });

  it('Eylemler başlığı md: eşiğinde yapışkan — telefonda tablo bütün kayar (G59 C-4/E-1)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const baslik = screen.getByRole('columnheader', { name: DOCUMENTS_METIN.tablo.kolonEylemler });
    expect(baslik).toHaveClass('md:sticky');
    expect(baslik).toHaveClass('md:right-0');
    expect(baslik).toHaveClass('bg-natural-cream');
    expect(baslik).not.toHaveClass('sticky');
  });

  it('Eylemler hücreleri md: eşiğinde yapışkan ve opak zeminli; tr `group` (G59 C-4/E-1)', async () => {
    renderPage();
    await screen.findByText(DOCUMENTS_METIN.tablo.listelenen(120, 120));
    const hucreler = screen.getAllByTestId('evrak-eylem-hucre');
    expect(hucreler).toHaveLength(SAYFA_BOYUTU);
    for (const hucre of hucreler) {
      expect(hucre).toHaveClass('md:sticky');
      expect(hucre).toHaveClass('md:right-0');
      expect(hucre).toHaveClass('bg-natural-surface-raised');
      expect(hucre.closest('tr')).toHaveClass('group');
      expect(hucre).not.toHaveClass('sticky');
    }
    // Tebliğ düğmesi yapışkan hücrenin İÇİNDE — hücreyle birlikte sağ kenarda kalır.
    expect(
      within(hucreler[0]).getByRole('button', { name: new RegExp(DOCUMENTS_METIN.tablo.tebligHazirla) }),
    ).toBeInTheDocument();
  });
});

// G46 Dalga D Görev D2 — hücre menüsündeki "Formu hazırla" öğesi
// (evrak-hucre-menu.tsx, Görev D1). Modal BU DOSYADA import EDİLMEZ (P3) —
// rotada lazy mount edilir; burada yalnız öğenin görünürlük kuralı
// (kayitFormuSluguMu) VE tıklamanın gerçekten modalı açtığı
// (fetchRegistrationFormData çağrılır + kayit-formu-onizleme `findByTestId`
// ile görünür) doğrulanır — modalın KENDİ davranışı tests/features/kayit-
// formu-modal.test.tsx'in konusu. Ayrıca menünün BAŞINA eklenen bu yeni
// öğenin var olan G59 C-2 (Düzeltme iste → menü kapanır) akışını BOZMADIĞI
// bir regresyon testiyle KANITLANIR — yukarıdaki 'dört durumlu hücre'
// describe'ındaki AYNI testler (746, 763) bu bloğun eklenmesinden ETKİLENMEDEN
// yeşil kalmalı (dosyanın GERİ KALANI DOKUNULMADI).
describe('hücre menüsü — Formu hazırla (G46 Dalga D)', () => {
  function formSlugSatir(overrides: Partial<DocumentMatrixRow> = {}): DocumentMatrixRow {
    return satir({ childId: 'c-form', ad: 'Aslı', soyad: 'Can', ...overrides });
  }

  it('form slug\'lı hücrenin (acil-durum-formu) menüsünde "Formu hazırla" öğesi VAR', async () => {
    const rows = [formSlugSatir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Aslı Can', 'Acil Form');
    await user.click(await screen.findByRole('button', { name: menuAd }));

    expect(
      await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla }),
    ).toBeInTheDocument();
  });

  it('kayıt formu OLMAYAN bir slug (anne-foto) hücresinin menüsünde "Formu hazırla" öğesi YOK', async () => {
    const rows = [formSlugSatir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Aslı Can', 'Anne Foto');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    // Menünün gerçekten açıldığını (bilinen bir öğeyle) doğrula, aksi halde
    // aşağıdaki negatif iddia YANLIŞLIKLA geçebilirdi (menü hiç açılmamışsa da).
    await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste });

    expect(screen.queryByRole('menuitem', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla })).not.toBeInTheDocument();
  });

  it('öğeye tıkla → fetchRegistrationFormData çağrılır ve kayit-formu-onizleme (lazy modal) görünür', async () => {
    const rows = [formSlugSatir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Aslı Can', 'Acil Form');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla }));

    await screen.findByTestId('kayit-formu-onizleme');
    await waitFor(() =>
      expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'acil-durum-formu', ['c-form']),
    );
  });

  // Regresyon bekçisi — "Formu hazırla" öğesi DropdownMenuContent'in BAŞINA
  // eklendi (görev kartı arayüz sözleşmesi); G59 C-2'nin Düzeltme iste →
  // Gönder/Vazgeç akışı (mevcut 'Düzeltme iste → Gönder sonrası …' ve '… Vazgeç sonrası …' testleri) bu yeni öğeden
  // ETKİLENMEDEN aynen çalışmalı.
  it('"Formu hazırla" eklenmiş menüde Düzeltme iste → Gönder akışı YİNE menüyü/dialogu kapatır (G59 C-2 regresyonu)', async () => {
    const rows = [formSlugSatir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const menuAd = DOCUMENTS_METIN.tablo.hucreMenuEtiket('Aslı Can', 'Acil Form');
    await user.click(await screen.findByRole('button', { name: menuAd }));
    await user.click(await screen.findByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.duzeltmeIste }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Not');
    await user.click(within(dialog).getByRole('button', { name: DOCUMENTS_METIN.hucreMenu.gonder }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
