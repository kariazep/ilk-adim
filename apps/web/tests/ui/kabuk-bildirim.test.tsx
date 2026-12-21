// apps/web/tests/ui/kabuk-bildirim.test.tsx
// G30 Faz 2 düzeltme turu (ÖNEMLİ-1, Opus incelemesi) — NotificationBell/
// QuickActions için ilk davranış testleri. Mock kalıbı tests/ui/layout.test.tsx
// ile AYNI (useOrganization/useLocations vi.fn() + fetchPendingCounts leaf
// modülü mock'lanır — RPC'nin GERÇEK ağa çıkmaması için).
//
// G113 Dalga 1 · T10 (D17) — zil artık YALNIZ `eylem` satırlarını çizer ve sayar: süregelen sayaçlar
// (geciken fatura, eksik evrak, bayat rıza) pano kartında kalır,
// zilde görünmez; satır türleri ve hedefleri features/notifications/satir-katalogu.test.ts'te
// birebir pinlidir. Sayı varken zilin erişilebilir adı "Bildirimler, {n} bekleyen" olur; bu yüzden
// sayısı sıfırdan büyük testlerde tetik, veri gelene dek beklenerek `zilAriaSayili(n)` adıyla
// bulunur (findByRole), sıfır testlerinde `zilAria` ile. Menü satır iddiaları verinin gelişinden
// SONRA yapılır. Sorgu bekleyen ya da (hiç veri yokken) hatalıyken menü iskelet ya da hata durumu
// gösterir; hata durumu bir uyarı metni (role=alert) ile onun KARDEŞİ, klavyeyle ulaşılan bir "Tekrar
// dene" menü öğesidir. Önceki başarılı veri varken gelen hata listeyi ve rozeti SİLMEZ. "Bekleyen bir
// bildirim yok" YALNIZ başarılı boş yanıtta çıkar. Sayaç fikstürleri (KT-40): canlı sayı kabul ölçütü
// DEĞİLDİR. Y5-5 — zil ve hızlı eylem menüsü rol sormaz.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, createMemoryRouter, RouterProvider } from 'react-router';
import { NotificationBell } from '../../src/components/layout/notification-bell';
import { QuickActions } from '../../src/components/layout/quick-actions';
import { useOrganization } from '../../src/hooks/use-organization';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { UI_METIN } from '../../src/components/ui/messages';
import { createQueryClient } from '../../src/lib/query';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// features/notifications/api.ts YAPRAK modülü — bileşen AppShell'in (Topbar'ın)
// doğrudan parçası, gerçek ağa çıkmamalı.
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});

import { fetchPendingCounts } from '../../src/features/notifications/api';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);

function uyelik(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Test Okulu', logoUrl: null } };
}

function orgValue(role: Membership['role']): OrganizationContextValue {
  const uye = uyelik(role);
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function locationValue(): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

function kur(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Navigasyon HEDEFİNİ doğrulamak için gerçek bir router — layout.test.tsx'in
 * "gerçek nav linkine tıklayınca navigasyon gerçekleşir" testleriyle AYNI kalıp. */
function kurRouterla(ui: React.ReactElement, rotalar: { path: string; element: React.ReactElement }[]) {
  const router = createMemoryRouter(
    [{ path: '/', element: ui }, ...rotalar],
    { initialEntries: ['/'] },
  );
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

beforeEach(() => {
  mockedUseLocations.mockReturnValue(locationValue());
});

// C5 (G60-C) — yalnız kendi testi sahte zamanlayıcı kullanıyor; admin-
// sessions.test.tsx'teki AYNI güvenlik ağı kalıbı (koşulsuz `useRealTimers`,
// sahte zamanlayıcı hiç açılmamışsa no-op).
afterEach(() => {
  vi.useRealTimers();
});

describe('NotificationBell', () => {
  // D17 — owner'da mazeret / izin / uyari EYLEM satırıdır (zilde çizilir, rozete girer);
  // geciken_fatura / bayat_riza / eksik_evrak SÜREGELENdir (ne satır ne rozet).
  it('owner: tur eylem satırları render, eksik_evrak / geciken_fatura / bayat_riza render EDİLMEZ; rozet eylem toplamı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({
      mazeret: 2,
      izin: 1,
      uyari: 3,
      geciken_fatura: 1,
      bayat_riza: 1,
      eksik_evrak: 4,
    });
    const user = userEvent.setup();
    kur(<NotificationBell />);

    // Rozet fetchPendingCounts'un ASENKRON çözümlenmesini bekler: veri gelene dek zil adı yalın
    // "Bildirimler"dir, gelince "Bildirimler, 6 bekleyen" olur (2+1+3; süregelen 1+1+4 SAYILMAZ).
    const tetikleyici = await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(6) });
    expect(within(tetikleyici).getByText('6')).toBeInTheDocument();

    await user.click(tetikleyici);
    const menu = await screen.findByRole('menu');
    for (const etiket of [
      LAYOUT_METIN.bildirim.satir.mazeret,
      LAYOUT_METIN.bildirim.satir.izin,
      LAYOUT_METIN.bildirim.satir.uyari,
    ]) {
      expect(within(menu).getByText(etiket)).toBeInTheDocument();
    }
    for (const etiket of [
      LAYOUT_METIN.bildirim.satir.gecikenFatura,
      LAYOUT_METIN.bildirim.satir.bayatRiza,
      LAYOUT_METIN.bildirim.satir.eksikEvrak,
    ]) {
      expect(within(menu).queryByText(etiket)).not.toBeInTheDocument();
    }
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(3);
  });

  it('sayısı 0 olan satır dropdown\'da GÖRÜNMEZ (yalnız pozitif satır kalır)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({
      mazeret: 2,
      izin: 0,
      uyari: 0,
      geciken_fatura: 0,
      bayat_riza: 0,
    });
    const user = userEvent.setup();
    kur(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(2) }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.satir.mazeret)).toBeInTheDocument();
    for (const etiket of [
      LAYOUT_METIN.bildirim.satir.izin,
      LAYOUT_METIN.bildirim.satir.uyari,
      LAYOUT_METIN.bildirim.satir.gecikenFatura,
      LAYOUT_METIN.bildirim.satir.bayatRiza,
    ]) {
      expect(within(menu).queryByText(etiket)).not.toBeInTheDocument();
    }
  });

  it('hepsi 0 (boş jsonb) -> tetikleyicide rozet YOK, dropdown boş-durum metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({});
    const user = userEvent.setup();
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: 'Bildirimler' });
    // SidebarBadge sayi<=0 iken null döner — sayısal bir rozet metni YOK.
    expect(within(tetikleyici).queryByText(/^\d+$/)).not.toBeInTheDocument();

    await user.click(tetikleyici);
    expect(await screen.findByText(LAYOUT_METIN.bildirim.bos)).toBeInTheDocument();
  });

  // G43 P4 Görev 8 (B7/KK9) — askı anında poll'un TEK KAYNAKTAN yakalanması:
  // zil KENDİ askı RPC'sini çağırmaz, hata görünce useOrganization().refetch
  // tetiklenir (memberships tazelenir → tek-okullu kullanıcıda organization
  // null'a düşer → enabled:false → poll doğal durur → RequireOrg yönlendirir).
  it('zil sorgusu hata alınca useOrganization().refetch çağrılır (KK9 — askı tek kaynaktan yakalanır)', async () => {
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedUseLocations.mockReturnValue(locationValue());
    mockedFetchPendingCounts.mockRejectedValue(new Error('yetkisiz'));
    kur(<NotificationBell />);
    await waitFor(() => expect(orgDegeri.refetch).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });

  // C5 (G60-C) — `errorUpdatedAt` sözleşmesi (notification-bell.tsx'teki `yenileRef` effect'i,
  // effect bağımlılığı `[query.isError, query.errorUpdatedAt]`). ⚠ Kurulum
  // İLK pollu BİLEREK BAŞARILI yapar (gerçek "askı" senaryosu — zil zaten
  // çalışırken org askıya alınır): react-query v5.101'de daha ÖNCE hiç
  // başarılı olmamış (data hiç yok) bir sorgu her yeniden çekildiğinde
  // `status` geçici olarak 'pending'e döner ve `isError` KENDİSİ false↔true
  // arasında salınır — bu durumda `[query.isError]` TEK BAŞINA da ikinci
  // poll'u yakalar ve bağımlılığı YANLIŞ sebeple sınayan bir bekçi üretirdi
  // (bir önceki düzeltme turunda `mockRejectedValue` BAŞTAN kullanan hem
  // elle-refetchQueries hem de bu sahte-zamanlayıcı biçimiyle EMPİRİK
  // olarak doğrulandı — ikisi de mutasyonla KIRMIZI dönmedi). Daha önce
  // BAŞARILI olmuş bir sorgu hata almaya başladığında ise `data` react-query
  // tarafından SAKLANIR ve `status`/`isError` ardışık hatalı pollarda
  // SÜREKLİ 'error'/true kalır — yalnız `errorUpdatedAt` HER hatalı poll'da
  // değişir (bkz. düzeltme turu raporu, tanılama günlüğü). Bu yüzden
  // AŞAĞIDAKİ kurulum gerçek üretim senaryosunu birebir yansıtır VE
  // bağımlılığı doğru sebeple sınar. İkinci poll'u sahte (fake) zamanlayıcıyla
  // bileşendeki GERÇEK `refetchInterval`ı (notification-bell.tsx'teki `refetchInterval: 60_000`)
  // ilerleterek üretiyoruz; `retry: 1` (createQueryClient) her poll'da bir
  // yeniden deneme gecikmesi (varsayılan üstel geri çekilme, ~1000ms) doğurur,
  // 62000ms tamponu bunu ve `refetchInterval`ı birlikte karşılar.
  it('C5 — ardışık İKİ hatalı poll\'da useOrganization().refetch 2 KEZ çağrılır (errorUpdatedAt sözleşmesi)', async () => {
    vi.useFakeTimers();
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedUseLocations.mockReturnValue(locationValue());
    // İlk poll BAŞARILI, sonraki TÜMÜ hatalı — "zil çalışırken org askıya
    // alınır" senaryosunun BİREBİR aynısı.
    mockedFetchPendingCounts.mockResolvedValueOnce({ mazeret: 1 }).mockRejectedValue(new Error('yetkisiz'));
    kur(<NotificationBell />);

    // İlk (başarılı) poll yerleşsin.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(orgDegeri.refetch).not.toHaveBeenCalled();

    // İkinci poll (İLK hatalı poll) — gerçek refetchInterval (60_000) + kendi
    // retry gecikmesi kadar ilerlet.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(62_000);
    });
    expect(orgDegeri.refetch).toHaveBeenCalledTimes(1);

    // Üçüncü poll (İKİNCİ hatalı poll) — AYNI aralık.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(62_000);
    });
    expect(orgDegeri.refetch).toHaveBeenCalledTimes(2);
  });

  it('zil sorgusu başarılıysa refetch ÇAĞRILMAZ', async () => {
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedUseLocations.mockReturnValue(locationValue());
    mockedFetchPendingCounts.mockResolvedValue({ mazeret: 1 });
    kur(<NotificationBell />);
    // Sayı geldiğinde zil adı "Bildirimler, 1 bekleyen" olur: tetik veri gelene dek beklenerek bulunur.
    await userEvent.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(1) }));
    await screen.findByText(LAYOUT_METIN.bildirim.satir.mazeret);
    expect(orgDegeri.refetch).not.toHaveBeenCalled();
  });

  // G113 T10 (C08) — menü gövdesinin üç durumu ayrıdır: YÜKLENİYOR (iskelet) ≠ HATA (role=alert) ≠
  // BOŞ ("Bekleyen bir bildirim yok", yalnız başarılı boş yanıtta). Eskiden yüklenirken ve hata
  // alınca da boş metin görünüyordu: kullanıcı "bekleyen yok" diye yanlış rahatlıyordu.
  it('isPending → iskelet çizilir, "Bekleyen bir bildirim yok" YOK (yükleniyor ≠ boş)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    // Hiç çözülmeyen söz: sorgu menü açıkken de bekleyen (isPending) kalır.
    mockedFetchPendingCounts.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    kur(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAria }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.yukleniyor)).toBeInTheDocument();
    expect(menu.querySelectorAll('.animate-pulse')).toHaveLength(3);
    expect(within(menu).queryByText(LAYOUT_METIN.bildirim.bos)).not.toBeInTheDocument();
    expect(within(menu).queryByRole('alert')).not.toBeInTheDocument();
  });

  // WCAG 2.1.1 — Radix menüsünde klavye yalnız `menuitem` öğelerine gelir: yeniden deneme bir düğme değil bir
  // menü öğesidir ve uyarı metninin (role=alert) KARDEŞİdir, içinde değildir. Hata yalnız veri yokken çıkar.
  it('isError (veri yok) → role=alert metni + "Tekrar dene" menuitem (klavyeyle ulaşılır); seçince fetchPendingCounts yeniden çağrılır, "Bekleyen bir bildirim yok" YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    kur(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAria }));
    // createQueryClient retry:1 — ilk hata yaklaşık 1 sn sonra yeniden denenir, ikinci hata isError olur.
    const uyari = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(uyari).toHaveTextContent(LAYOUT_METIN.bildirim.hata);
    expect(screen.queryByText(LAYOUT_METIN.bildirim.bos)).not.toBeInTheDocument();

    // Yeniden deneme uyarının içinde bir düğme DEĞİL, kardeş bir menü öğesidir.
    const tekrar = screen.getByRole('menuitem', { name: UI_METIN.hata.tekrarDene });
    expect(uyari).not.toContainElement(tekrar);

    const oncekiCagriSayisi = mockedFetchPendingCounts.mock.calls.length;
    await user.keyboard('{ArrowDown}');
    expect(tekrar).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(mockedFetchPendingCounts.mock.calls.length).toBeGreaterThan(oncekiCagriSayisi));
  });

  // Hata YALNIZ hiç veri yokken gösterilir: bir kez başarılı olmuş sorgu sonradan hata alsa (geçici ağ kesintisi,
  // askı) react-query önceki veriyi saklar; zil o veriyle çizmeye devam eder, dolu bir listeyi silip "yüklenemedi"
  // demez. Hatanın GERÇEKTEN oluştuğu KK9 çağrısıyla kanıtlanır (aksi halde hata hiç gelmese de liste görünür ve
  // iddia sahte yeşil olurdu).
  it('isError ama önceki veri varken liste ve rozet kalır, hata metni YOK', async () => {
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedFetchPendingCounts.mockResolvedValueOnce({ mazeret: 1 }).mockRejectedValue(new Error('yetkisiz'));
    const istemci = createQueryClient();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={istemci}>
        <MemoryRouter>
          <NotificationBell />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // İlk çekim başarılı: rozetli tetik.
    const tetikleyici = await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(1) });

    // Yeniden çekim hatayla biter (createQueryClient retry:1 — ilk hata yaklaşık 1 sn sonra yeniden denenir).
    await act(async () => {
      await istemci.refetchQueries();
    });
    await waitFor(() => expect(orgDegeri.refetch).toHaveBeenCalledTimes(1));

    await user.click(tetikleyici);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.satir.mazeret)).toBeInTheDocument();
    expect(within(menu).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(menu).queryByText(LAYOUT_METIN.bildirim.hata)).not.toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: UI_METIN.hata.tekrarDene })).not.toBeInTheDocument();
    expect(tetikleyici).toHaveAttribute('aria-label', LAYOUT_METIN.bildirim.zilAriaSayili(1));
  });

  it('zil adı sayı varken "Bildirimler, {n} bekleyen" olur (eylem toplamı)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ mazeret: 2, izin: 1, eksik_evrak: 9 });
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: 'Bildirimler, 3 bekleyen' });
    expect(tetikleyici).toHaveAttribute('aria-label', LAYOUT_METIN.bildirim.zilAriaSayili(3));
    expect(LAYOUT_METIN.bildirim.zilAriaSayili(3)).toBe('Bildirimler, 3 bekleyen');
  });

  it('zil adı sayı yokken yalın "Bildirimler" kalır (başarılı boş yanıttan sonra da)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({});
    const user = userEvent.setup();
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAria });
    await user.click(tetikleyici);
    // Boş-durum metni YALNIZ başarılı yanıttan sonra çıkar: veri gelmiştir, ad hâlâ yalındır.
    expect(await screen.findByText(LAYOUT_METIN.bildirim.bos)).toBeInTheDocument();
    expect(tetikleyici).toHaveAttribute('aria-label', LAYOUT_METIN.bildirim.zilAria);
    expect(tetikleyici).toHaveAttribute('aria-label', 'Bildirimler');
  });

  // KT-40 (P16): Kurucu zili 43 idi = süregelen 40 + eylem 3; muhasebede 12 yalnız geciken fatura,
  // yalnız eksik evrakı olan okullarda öğretmen 10 / veli 6. D17 sonrası bunların hiçbiri zilde yok.
  it('KT-40 owner: süregelen 40 + eylem 3 → rozet 3, menüde yalnız mazeret ve izin satırları', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ eksik_evrak: 28, geciken_fatura: 12, izin: 2, mazeret: 1 });
    const user = userEvent.setup();
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(3) });
    expect(within(tetikleyici).getByText('3')).toBeInTheDocument();

    await user.click(tetikleyici);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.satir.mazeret)).toBeInTheDocument();
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.satir.izin)).toBeInTheDocument();
    expect(within(menu).queryByText(LAYOUT_METIN.bildirim.satir.gecikenFatura)).not.toBeInTheDocument();
    expect(within(menu).queryByText(LAYOUT_METIN.bildirim.satir.eksikEvrak)).not.toBeInTheDocument();
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(2);
  });

  // Y4-9b — öğretmen ve muhasebe satırları kalktı; süregelen-yalnız ölçümü kurucunun süregelen sayaçlarıyla
  // koşar.
  it.each([
    ['owner', { geciken_fatura: 12 }],
    ['owner', { eksik_evrak: 10, bayat_riza: 4 }],
  ] as const)('KT-40 %s: yalnız süregelen sayaç varsa rozet YOK, menü boş-durum metnini gösterir', async (rol, sayaclar) => {
    mockedUseOrganization.mockReturnValue(orgValue(rol));
    mockedFetchPendingCounts.mockResolvedValue(sayaclar);
    const user = userEvent.setup();
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAria });
    await user.click(tetikleyici);
    // Boş-durum metni YALNIZ başarılı yanıttan sonra çıkar: sayaç gelmiş ve zile girmemiştir.
    const menu = await screen.findByRole('menu');
    expect(await within(menu).findByText(LAYOUT_METIN.bildirim.bos)).toBeInTheDocument();
    expect(within(menu).queryAllByRole('menuitem')).toHaveLength(0);
    expect(within(tetikleyici).queryByText(/^\d+$/)).not.toBeInTheDocument();
    expect(tetikleyici).toHaveAttribute('aria-label', LAYOUT_METIN.bildirim.zilAria);
  });

  // KP06: dar panelde uzun etiket ("Onay bekleyen devamsızlık uyarısı") `truncate` ile kırpılıyordu.
  // jsdom yerleşim ölçmez; bekçi TAM sınıf token'ıdır (topbar-yardim.test.tsx ile aynı yöntem).
  it('panel max-h-diyalog-azami + overflow-y-auto taşır, satır etiketi truncate taşımaz (iki satıra sarar)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ uyari: 2 });
    const user = userEvent.setup();
    kur(<NotificationBell />);

    await user.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(2) }));
    const menu = await screen.findByRole('menu');
    expect(menu).toHaveClass('max-h-diyalog-azami', 'overflow-y-auto');

    const etiket = within(menu).getByText(LAYOUT_METIN.bildirim.satir.uyari);
    expect(etiket).toHaveClass('line-clamp-2', 'min-w-0', 'flex-1');
    expect(etiket).not.toHaveClass('truncate');

    // Satır sabit h-11 değil min-h-11: iki satırlı etiket 44 px dokunma hedefini korur ama taşmaz.
    const satir = within(menu).getByRole('menuitem');
    expect(satir).toHaveClass('min-h-11', 'h-auto');
    expect(satir).not.toHaveClass('h-11');
  });
});

describe('QuickActions', () => {
  // G111 — menü katalogdan gelir (hizli-eylemler-katalog.ts); Y5-5'ten beri rol ve izin sormaz.
  // Y4-8 (F3, F4) — yönetici dizisi 15 eylem; menü ilk 8'i gösterir, altında ayraç + "Daha fazla" menü öğesi.
  // Seçilince menü kapanmaz, kalan 7 eylem aynı menüde açılır, "Daha fazla" kaybolur, odak 9. eyleme geçer;
  // menü kapanınca durum sıfırlanır.
  const yoneticiTumu = () => {
    const H = LAYOUT_METIN.hizliEylem;
    return [
      H.ogrenciEkle,
      H.basvuruEkle,
      H.yoklamaAl,
      H.gunlukRaporEkle,
      H.gunlukAkis,
      H.fotografPaylas,
      H.ilacKaydi,
      H.mazeretKaydiEkle,
      H.gorusmeNotuEkle,
      H.duyuruEkle,
      H.etkinlikEkle,
      H.faturaUret,
      H.giderEkle,
      H.gelirEkle,
      H.personelEkle,
    ];
  };
  const domSirasi = (menu: HTMLElement) =>
    Array.from(menu.querySelectorAll('[role=menuitem], [role=separator]')).map((el) =>
      el.getAttribute('role') === 'separator' ? '|' : el.textContent,
    );

  it('owner: açılışta ilk 8 eylem + ayraç + "Daha fazla"; ayraç grup değişiminde (öğrenci | günlük)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const user = userEvent.setup();
    kur(<QuickActions />);

    await user.click(await screen.findByRole('button', { name: 'Yeni' }));
    const menu = await screen.findByRole('menu');
    const H = LAYOUT_METIN.hizliEylem;
    const tumu = yoneticiTumu();
    expect(within(menu).getAllByRole('menuitem').map((el) => el.textContent)).toEqual([...tumu.slice(0, 8), H.dahaFazla]);
    expect(domSirasi(menu)).toEqual([tumu[0], tumu[1], '|', ...tumu.slice(2, 8), '|', H.dahaFazla]);
    // "Daha fazla" düğme değil, menü öğesidir (klavyeyle seçilir, dokunma hedefi öbür öğelerle aynı).
    expect(within(menu).getByRole('menuitem', { name: H.dahaFazla }).tagName).not.toBe('BUTTON');
    // Y4-8 geri gönderim 1 — yükseklik yalnız Radix'in kullanılabilir alanıyla sınırlı: sabit 24rem tavanı
    // "Daha fazla" satırını ve açık durumdaki 15 eylemi kaydırmanın altına itiyordu. Alan yetmezse içerik kayar.
    expect(menu).toHaveClass('max-h-(--radix-dropdown-menu-content-available-height)', 'overflow-y-auto');
    expect(menu.className).not.toContain('24rem');
  });

  it('owner: "Daha fazla" seçilince menü açık kalır, 15 eylem görünür, satır kaybolur, odak 9. eylemde; kapatıp açınca yine 8', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const user = userEvent.setup();
    kur(<QuickActions />);
    const H = LAYOUT_METIN.hizliEylem;
    const tumu = yoneticiTumu();

    await user.click(await screen.findByRole('button', { name: 'Yeni' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: H.dahaFazla }));

    const acikMenu = await screen.findByRole('menu');
    expect(within(acikMenu).getAllByRole('menuitem').map((el) => el.textContent)).toEqual(tumu);
    expect(within(acikMenu).queryByRole('menuitem', { name: H.dahaFazla })).toBeNull();
    expect(domSirasi(acikMenu)).toEqual([
      tumu[0],
      tumu[1],
      '|',
      ...tumu.slice(2, 9),
      '|',
      tumu[9],
      tumu[10],
      '|',
      tumu[11],
      tumu[12],
      tumu[13],
      '|',
      tumu[14],
    ]);
    await waitFor(() => expect(within(acikMenu).getByRole('menuitem', { name: tumu[8] })).toHaveFocus());

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Yeni' }));
    const yeniden = await screen.findByRole('menu');
    expect(within(yeniden).getAllByRole('menuitem').map((el) => el.textContent)).toEqual([...tumu.slice(0, 8), H.dahaFazla]);
  });

  it('owner: klavyeyle "Daha fazla" — ok tuşlarıyla gelinir, Enter açar, odak 9. eyleme geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const user = userEvent.setup();
    kur(<QuickActions />);
    const H = LAYOUT_METIN.hizliEylem;
    const tumu = yoneticiTumu();

    screen.getByRole('button', { name: 'Yeni' }).focus();
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu');
    await user.keyboard('{End}');
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: H.dahaFazla })).toHaveFocus());
    await user.keyboard('{Enter}');

    const acikMenu = await screen.findByRole('menu');
    expect(within(acikMenu).getAllByRole('menuitem')).toHaveLength(15);
    await waitFor(() => expect(within(acikMenu).getByRole('menuitem', { name: tumu[8] })).toHaveFocus());
  });

  it('owner: "Mazeret Kaydı Ekle" seçilince /attendance/excuses?ekle=1 adresine gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    const user = userEvent.setup();
    const { router } = kurRouterla(<QuickActions />, [{ path: '/attendance/excuses', element: <p>mazeret</p> }]);

    await user.click(await screen.findByRole('button', { name: 'Yeni' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: LAYOUT_METIN.hizliEylem.mazeretKaydiEkle }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/attendance/excuses'));
    expect(router.state.location.search).toBe('?ekle=1');
  });

  // G112 (K-G112-1) — tetiğin erişilebilir adı görünen metinle AYNI ("Yeni",
  // WCAG 2.5.3). Metin `<span>`ı 640 px altında gizlendiği için ad yalnız
  // `aria-label` ile korunur; öznitelik silinirse simge-tek düğme adsız kalır.
  it('tetik erişilebilir adı ve aria-label "Yeni" (640 px altında metin gizli, ad kalır — K-G112-1)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    kur(<QuickActions />);

    const tetik = await screen.findByRole('button', { name: 'Yeni' });
    expect(tetik).toHaveAttribute('aria-label', LAYOUT_METIN.hizliEylem.baslik);
  });
});
