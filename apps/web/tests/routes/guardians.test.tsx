// apps/web/tests/routes/guardians.test.tsx — G68-C2 Görev 1 (Sonnet-A;
// spec docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md §3/§4,
// PLAN "Dalga C" GÖREV 1). `/guardians` rota testi — `tests/routes/
// branches.test.tsx` harness'i AYNEN: QueryClientProvider + createMemoryRouter
// + `use-organization` çıplak mock + `use-locations` kanonik importOriginal
// mock + `features/guardians|contacts|classes|privacy/api` kanonik
// importOriginal mock'ları. Sonnet-B'nin bileşenleri (veli-listesi.tsx/
// kisi-listesi.tsx/veli-detay-sheet.tsx/veli-duzenle-dialog.tsx/cocuk-bagla-
// dialog.tsx) BAĞIMSIZLIK gereği FABRİKALI (importOriginal YOK) taklit
// edilir — B bu dosyaları EŞ ZAMANLI düzenliyor (C1 Opus bulgu yamaları),
// bu rota testi B'nin dosyalarına bağımlı DEĞİLDİR. Yalnız bu testlerin
// gözlemlediği prop'lar (onAc/onOnayla/onReddet/yukleniyor/hata/open/veli)
// sahte DOM'a yansıtılır — gerçek görsel/erişilebilirlik B'nin kendi bileşen
// testlerinin işi.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { GuardianRow, ContactRow } from '../../src/features/guardians/api';
import type { ClassSummary } from '../../src/features/classes/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/guardians/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/guardians/api')>();
  return {
    ...actual,
    fetchGuardiansPage: vi.fn(),
    fetchGuardianDetail: vi.fn(),
    updateGuardian: vi.fn(),
    linkGuardianChild: vi.fn(),
    unlinkGuardianChild: vi.fn(),
    fetchChildContactsPage: vi.fn(),
    // G68-F2 — useVeliler artık mount'ta İKİ sayaç sorgusu da açar
    // (fetchGuardiansCount/fetchPendingContactsCount); importOriginal
    // DIŞINDA bırakılırsa gerçek fonksiyon çalışır ve bu dosyada
    // MOCKLANMAYAN `lib/supabase`ye gerçek çağrı yapmaya çalışır.
    fetchGuardiansCount: vi.fn(),
    fetchPendingContactsCount: vi.fn(),
  };
});
vi.mock('../../src/features/contacts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/contacts/api')>();
  return {
    ...actual,
    resolveChildContact: vi.fn(),
    updateChildContact: vi.fn(),
    deleteChildContact: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return {
    ...actual,
    softDeleteGuardian: vi.fn(),
  };
});
// G109 T16 — "Dışa aktar" menüsünün denetim kaydı ucu (log_organization_export) sahtelenir; veli
// tanımı ve menü GERÇEK kalır. Sıra ölçülür: kayıt, dosya üretiminden ÖNCE yazılmalı.
vi.mock('../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/data-export/api')>()),
  logOrganizationExport: vi.fn(),
}));
// G109 T16 — menünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme ve
// window.print yok); menü ve tanım GERÇEK kalır. Kalıp: tests/ui/disa-aktar-menusu.test.tsx.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

// ── BEŞ bileşen FABRİKALI mock — Sonnet-B'nin dosyaları EŞ ZAMANLI
// düzenlendiğinden importOriginal YOK; gerçek render YASAK (görev kartı).
// Prop tipleri gerçek bileşen dosyalarından İTHAL EDİLMEZ (B'nin
// kisi-listesi.tsx'i bu koşuda Promise'li imzaya geçiyor) — kendi minimal
// yerel tipleri, `branches.test.tsx`'teki KapsamAdimiMockProps kalıbı AYNEN.
interface VeliListesiMockProps {
  satirlar: GuardianRow[];
  yukleniyor: boolean;
  hata: boolean;
  onAc: (id: string) => void;
}
vi.mock('../../src/features/guardians/components/veli-listesi', () => ({
  VeliListesi: (props: VeliListesiMockProps) => (
    <div>
      <p>veli-listesi-mock</p>
      <p>{`yukleniyor:${String(props.yukleniyor)}`}</p>
      <p>{`hata:${String(props.hata)}`}</p>
      {props.satirlar.map((satir) => (
        <div key={satir.id}>
          <p>{satir.fullName}</p>
          <button onClick={() => props.onAc(satir.id)}>ac-tetikle</button>
        </div>
      ))}
    </div>
  ),
}));

interface KisiListesiMockProps {
  satirlar: ContactRow[];
  onOnayla: (kisi: ContactRow) => void;
  onReddet: (kisi: ContactRow, not: string) => void;
}
vi.mock('../../src/features/guardians/components/kisi-listesi', () => ({
  KisiListesi: (props: KisiListesiMockProps) => (
    <div>
      <p>kisi-listesi-mock</p>
      {props.satirlar.map((satir) => (
        <div key={satir.id}>
          <p>{satir.name}</p>
          <button onClick={() => props.onOnayla(satir)}>onayla-tetikle</button>
          <button onClick={() => void props.onReddet(satir, 'gerekce')}>reddet-tetikle</button>
        </div>
      ))}
    </div>
  ),
}));

interface VeliDetaySheetMockProps {
  open: boolean;
  veli: GuardianRow | null;
}
vi.mock('../../src/features/guardians/components/veli-detay-sheet', () => ({
  VeliDetaySheet: (props: VeliDetaySheetMockProps) =>
    props.open ? (
      <div>
        <p>veli-detay-sheet-mock</p>
        <p>{`sheet-adi:${props.veli?.fullName ?? ''}`}</p>
      </div>
    ) : null,
}));

interface VeliDuzenleDialogMockProps {
  open: boolean;
}
vi.mock('../../src/features/guardians/components/veli-duzenle-dialog', () => ({
  VeliDuzenleDialog: (props: VeliDuzenleDialogMockProps) => (props.open ? <p>veli-duzenle-dialog-mock</p> : null),
}));

interface CocukBaglaDialogMockProps {
  open: boolean;
}
vi.mock('../../src/features/guardians/components/cocuk-bagla-dialog', () => ({
  CocukBaglaDialog: (props: CocukBaglaDialogMockProps) => (props.open ? <p>cocuk-bagla-dialog-mock</p> : null),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchGuardiansPage,
  fetchGuardianDetail,
  fetchChildContactsPage,
  fetchGuardiansCount,
  fetchPendingContactsCount,
} from '../../src/features/guardians/api';
import { resolveChildContact } from '../../src/features/contacts/api';
import { fetchClasses } from '../../src/features/classes/api';
import { logOrganizationExport } from '../../src/features/data-export/api';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { URUN_ADI } from '../../src/lib/brand';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import { GUARDIANS_METIN } from '../../src/features/guardians/messages';
import GuardiansPage from '../../src/routes/guardians';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);
const mockedFetchGuardianDetail = vi.mocked(fetchGuardianDetail);
const mockedFetchChildContactsPage = vi.mocked(fetchChildContactsPage);
const mockedFetchGuardiansCount = vi.mocked(fetchGuardiansCount);
const mockedFetchPendingContactsCount = vi.mocked(fetchPendingContactsCount);
const mockedResolveChildContact = vi.mocked(resolveChildContact);
const mockedFetchClasses = vi.mocked(fetchClasses);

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

function veliSatiri(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'guardian-1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551112233',
    email: 'ayse@test.com',
    address: null,
    cocuklar: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function kisiSatiri(overrides: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 'contact-1',
    childId: 'child-1',
    cocukAd: 'Mehmet Öz',
    sinifAd: 'Kelebekler',
    name: 'Fatma Öz',
    relationship: 'anneanne',
    phone: '05559998877',
    canPickup: true,
    status: 'pending',
    resolutionNote: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    talepEden: 'veli',
    ...overrides,
  };
}

// C2-düşük (G68-D-1) — `router` de dönüyor artık (mevcut çağrılar dönen
// değeri yok saydığından GERİYE UYUMLU): URL'i doğrudan doğrulayan testler
// (aşağıdaki "sekme=kisiler" assert'i) `router.state.location.search`i okur.
function renderPage(initialEntries: string[] = ['/guardians'], queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/guardians', element: <GuardiansPage /> }], { initialEntries });
  return { ...render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ), router };
}

const BOS_SINIFLAR: ClassSummary[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationsValue());
  mockedFetchClasses.mockResolvedValue(BOS_SINIFLAR);
  mockedFetchGuardiansPage.mockResolvedValue({ rows: [veliSatiri()], nextCursor: null });
  mockedFetchChildContactsPage.mockResolvedValue({ rows: [kisiSatiri()], nextCursor: null });
  mockedFetchGuardianDetail.mockResolvedValue(veliSatiri());
  // G68-F2 — VARSAYILAN: hiç çözülmez (bu iki fonksiyonu AYRICA test etmeyen
  // testler etkilenmesin diye `veliSayisi`/`bekleyenKisiSayisi` `undefined`
  // kalır, sekme adları SADE — mevcut testlerin `getByRole('tab', { name:
  // GUARDIANS_METIN.sekmeler.… })` assert'leri DEĞİŞMEDEN yeşil kalır).
  mockedFetchGuardiansCount.mockReturnValue(new Promise(() => {}));
  mockedFetchPendingContactsCount.mockReturnValue(new Promise(() => {}));
  mockedResolveChildContact.mockResolvedValue(undefined);
});

describe('GuardiansPage — h1', () => {
  // K-G113-18 — sayfa kendi başlığıyla belge başlığı (sekme adı) alır; AppShell'siz çizimde okul adı
  // yoktur, bu yüzden "{başlık} · {ürün adı}".
  it('belge başlığı sayfa başlığını taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    await screen.findByText('veli-listesi-mock');
    expect(document.title).toBe(`${GUARDIANS_METIN.baslik} · ${URUN_ADI}`);
  });

  it('h1 GUARDIANS_METIN.baslik metnini taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: GUARDIANS_METIN.baslik })).toBeInTheDocument();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması GUARDIANS_METIN.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByText(GUARDIANS_METIN.aciklama)).toBeInTheDocument();
  });
});

describe('GuardiansPage — sekmeler', () => {
  it('varsayılan sekme Veliler — fetchGuardiansPage çağrılır, fetchChildContactsPage ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    await screen.findByText('veli-listesi-mock');
    expect(mockedFetchGuardiansPage).toHaveBeenCalled();
    expect(mockedFetchChildContactsPage).not.toHaveBeenCalled();
  });

  it('?sekme=kisiler ile KisiListesi render edilir + fetchChildContactsPage çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage(['/guardians?sekme=kisiler']);

    await screen.findByText('kisi-listesi-mock');
    expect(mockedFetchChildContactsPage).toHaveBeenCalled();
  });

  it('"Diğer kişiler" sekmesine tıklama KisiListesi\'yi görünür kılar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const { router } = renderPage();

    await screen.findByText('veli-listesi-mock');
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: GUARDIANS_METIN.sekmeler.kisiler }));

    expect(await screen.findByText('kisi-listesi-mock')).toBeInTheDocument();
    // C2-düşük — sekme tıklaması URL'e de yansımalı (?sekme=kisiler).
    expect(router.state.location.search).toContain('sekme=kisiler');
  });

  it('sekme sayaçları (G68-F2): sayılar henüz yerleşmeden sade ad, çözülünce "Veliler (2)"/"Diğer kişiler (1)"', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    let veliSayisiCoz: (n: number) => void = () => {};
    let kisiSayisiCoz: (n: number) => void = () => {};
    mockedFetchGuardiansCount.mockReturnValue(
      new Promise((resolve) => {
        veliSayisiCoz = resolve;
      }),
    );
    mockedFetchPendingContactsCount.mockReturnValue(
      new Promise((resolve) => {
        kisiSayisiCoz = resolve;
      }),
    );

    renderPage();
    await screen.findByText('veli-listesi-mock');
    // Sayaç sorguları henüz ÇÖZÜLMEDİ — sekme adları SADE.
    expect(screen.getByRole('tab', { name: GUARDIANS_METIN.sekmeler.veliler })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: GUARDIANS_METIN.sekmeler.kisiler })).toBeInTheDocument();

    veliSayisiCoz(2);
    kisiSayisiCoz(1);

    await screen.findByRole('tab', { name: `${GUARDIANS_METIN.sekmeler.veliler} ${GUARDIANS_METIN.sekmeler.sayi(2)}` });
    expect(
      screen.getByRole('tab', { name: `${GUARDIANS_METIN.sekmeler.kisiler} ${GUARDIANS_METIN.sekmeler.sayi(1)}` }),
    ).toBeInTheDocument();
  });
});

describe('GuardiansPage — sekme paneli (G93-B-2)', () => {
  it('varsayılan (Veliler) panel sarmalayıcısı role=tabpanel + aria-labelledby taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    await screen.findByText('veli-listesi-mock');
    const cubuk = screen.getByRole('tablist');
    const secili = within(cubuk).getByRole('tab', { selected: true });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', secili.id);
    expect(document.getElementById(secili.getAttribute('aria-controls')!)).toBe(panel);
  });
});

describe('GuardiansPage — veli detayı', () => {
  it('"ac-tetikle" tıklanınca fetchGuardianDetail çağrılır + detay Sheet açılır (fullName görünür)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    const acButonu = await screen.findByRole('button', { name: 'ac-tetikle' });
    const user = userEvent.setup();
    await user.click(acButonu);

    expect(mockedFetchGuardianDetail).toHaveBeenCalled();
    expect(await screen.findByText('sheet-adi:Ayşe Yılmaz')).toBeInTheDocument();
  });
});

describe('GuardiansPage — kişi çözümleme', () => {
  it('"reddet-tetikle" tıklanınca resolveChildContact approve:false + not ile çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage(['/guardians?sekme=kisiler']);

    const reddetButonu = await screen.findByRole('button', { name: 'reddet-tetikle' });
    const user = userEvent.setup();
    await user.click(reddetButonu);

    await waitFor(() =>
      expect(mockedResolveChildContact).toHaveBeenCalledWith(
        expect.objectContaining({ contactId: 'contact-1', approve: false, note: 'gerekce' }),
      ),
    );
  });
});

describe('GuardiansPage — yükleniyor/hata bayrakları', () => {
  it('fetchGuardiansPage hiç çözülmezken yukleniyor:true geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchGuardiansPage.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    renderPage();

    expect(await screen.findByText('yukleniyor:true')).toBeInTheDocument();
  });

  it('fetchGuardiansPage reddedilince hata:true geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchGuardiansPage.mockRejectedValue(new Error('boom'));
    renderPage();

    expect(await screen.findByText('hata:true', {}, { timeout: 3000 })).toBeInTheDocument();
  });
});

// G109 T16 — rota "Dışa aktar" menüsünü doğru tanımla bağlar. Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te, veli tanımı tests/features/guardians/disa-aktarim.test.ts'te
// ölçülür; burada yalnız ekran bağlantısı sınanır: menü yalnız Veliler sekmesinde görünür, denetim kaydı dosya üretiminden ÖNCE yazılır. Excel ucu (xlsxIndir)
// ve denetim kaydı (logOrganizationExport) taklit edilir.
describe('GuardiansPage — Dışa aktar menüsü (G109)', () => {
  it('kurucu: Veliler sekmesinde tetik etkindir; Excel öğesi önce denetim kaydını yazar, sonra "veli-listesi" dosya adı gövdesiyle xlsxIndir\'i çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();

    // Tetik liste yüklenirken kapalıdır: satır gelmeden senkron sorgu etkin tetiği bulamazdı.
    await screen.findByText('Ayşe Yılmaz');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(logOrganizationExport).toHaveBeenCalledTimes(1);
    expect(logOrganizationExport).toHaveBeenCalledWith({
      organizationId: 'org-1',
      paketler: ['veliler'],
      hassas: { tckn: false, saglik: false },
    });
    expect(vi.mocked(logOrganizationExport).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(xlsxIndir).mock.invocationCallOrder[0],
    );
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'veli-listesi' }));
  });

  // K-Y5-16 (a) — kurucu / yönetici ayrımı kalktı: yönetici de tetiği görür.
  it('yönetici: veli listesi gelir ve tetik görünür', async () => {
    mockedUseOrganization.mockReturnValue(
      orgValue({ organization: membership('admin'), memberships: [membership('admin')] }),
    );
    renderPage();

    await screen.findByText('Ayşe Yılmaz');
    expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeInTheDocument();
  });

  it('kurucu, "Diğer kişiler" sekmesinde: tetik YOKTUR (menü yalnız Veliler sekmesine bağlıdır)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage(['/guardians?sekme=kisiler']);

    await screen.findByText('kisi-listesi-mock');
    expect(screen.queryByRole('button', { name: UI_METIN.disaAktar.tetik })).not.toBeInTheDocument();
  });

  // Çok çocuklu süzgeci sayfa İÇİNDE uygulanır: ilk ham sayfa süzülüp boşalsa da
  // imleç doludur ve eşleşen veliler sonraki sayfalardadır. Dışa aktarım tüm sayfaları okur
  // (features/guardians/disa-aktarim.ts sarmalayıcısı), bu yüzden tetik yalnız "satır yok" diye kapanmaz.
  it('kurucu: süzgeçle ilk sayfa boş ama devamı varken (dahaVar) tetik etkindir — dışa aktarım tüm sayfaları okur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchGuardiansPage.mockResolvedValue({
      rows: [],
      nextCursor: { createdAt: '2026-01-01T00:00:00Z', id: 'g-x' },
    });
    renderPage();

    await screen.findByText('yukleniyor:false');
    await waitFor(() => expect(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik })).toBeEnabled());
  });

  // T16b'nin öbür dalı: süzülmüş liste boş VE devamı yoksa (dahaVar false) dışa aktarılacak kayıt
  // gerçekten yoktur — tetik kapalıdır, nedenini title söyler. Liste yüklenirken de tetik kapalıdır
  // (title "Veriler yükleniyor"); bu yüzden title iddiası yüklemenin bittiğini ayırır.
  it('kurucu: liste boş ve devamı yokken tetik kapalıdır (title "Dışa aktarılacak kayıt yok")', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchGuardiansPage.mockResolvedValue({ rows: [], nextCursor: null });
    renderPage();

    await screen.findByText('yukleniyor:false');
    await waitFor(() => {
      const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
      expect(tetik).toBeDisabled();
      expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
    });
  });
});

