// apps/web/tests/ui/layout.test.tsx
// Görev 14 — AppShell · Sidebar · Topbar · PageContainer (teknik-mimari.md
// §10.1). createMemoryRouter ile AppShell + index child route kurulur (gerçek
// main.tsx route ağacının küçük bir kopyası). Sheet kapalıyken (Radix
// Presence) mobil menünün nav'ı DOM'da OLMADIĞINDAN masaüstü Sidebar tek
// `nav[aria-label="Ana menü"]` olarak kalır; açıldığında `within(dialog)` ile
// hangi nav'a bakıldığı netleştirilir (iki nav aynı anda var olabilir).
//
// Görev 13 — Topbar artık gerçek oturum/organizasyon/profil hook'larını
// tüketiyor; AppShell'i render eden HER test bu hook'lardan geçer,
// bu yüzden hook'lar burada mock'lanır ve dosya-seviyesi
// `beforeEach` TÜM describe'lar için makul varsayılanlar kurar (bireysel
// testler gerektiğinde `mockReturnValue` ile ezer). `useProfile`/
// `useOrganization` doğrudan mock'lanır (gerçek TanStack Query akışı
// gerekmez), AMA kabuğun bazı çocukları (bildirim zili, okunmamış rozet)
// GERÇEK bir `useQuery` çağırır — bu yüzden
// `renderShell` bir `<QueryClientProvider/>` ile sarmalanır ve bu sorguların
// api işlevleri aşağıda mock'lanır.
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ProfileResult } from '../../src/features/auth/hooks/use-profile';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G20 Faz 4A — Topbar artık useLocations() tüketiyor (kampüs seçicisinin
// render kapısı, `locations.length > 1`). AppShell'i render eden HER test bu
// hook'tan geçer — useOrganization/useSession İLE AYNI basit mock kalıbı.
// Varsayılan (beforeEach) TEK kampüs döner: seçici HİÇBİR testte BEKLENMEDEN
// görünmez (kampus-secici bileşeni kendi içinde de `length <= 1` iken null
// döner — çift savunma).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
// Aşama 16 Dalga 0.5 Görev 5 — Topbar'ın YENİ Sabah/Öğle sayaçları
// useShiftCounts'u (TanStack Query) tüketiyor; hook'un kendisi doğrudan
// mock'lanır (useOrganization/useSession'la AYNI basit kalıp — gerçek
// QueryClient akışı gerekmez, yalnız `.data` alanı tüketiliyor).
vi.mock('../../src/components/layout/use-shift-counts', () => ({ useShiftCounts: vi.fn() }));
// G30 Faz 2 — Topbar (AppShell'in çocuğu) artık `NotificationBell`
// üzerinden `get_pending_counts` RPC'sini çağırıyor; bu dosyanın renderShell()
// çağıran HER testi bu sorgunun GERÇEK ağa çıkmasını önlemek için mock'lanır.
// Y4-9a — kenar çubuğunun okunmamış mesaj rozeti (ve onun mock'u) kalktı.
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { useShiftCounts } from '../../src/components/layout/use-shift-counts';
import { fetchPendingCounts } from '../../src/features/notifications/api';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import { URUN_ADI } from '../../src/lib/brand';
import { AppShell } from '../../src/components/layout/app-shell';
import { PageContainer } from '../../src/components/layout/page-container';
import { PageHeader } from '../../src/components/ui/page-header';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { basHarfler } from '../../src/components/layout/topbar';
import { toast } from '../../src/components/ui/toast';
import { createQueryClient } from '../../src/lib/query';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseProfile = vi.mocked(useProfile);
const mockedUseShiftCounts = vi.mocked(useShiftCounts);
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);

const FAKE_SESSION = {
  user: { id: 'u1', email: 'ayse@okul.com' },
} as SessionContextValue['session'];

const UYELIK: Membership = {
  organizationId: 'org-1',
  role: 'owner',
  organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
};

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  return {
    status: 'ready',
    memberships: [UYELIK],
    organization: UYELIK,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function profileValue(partial: Partial<ProfileResult> = {}): ProfileResult {
  return { fullName: 'Ayşe Yılmaz', status: 'ready', ...partial };
}

// G20 Faz 4A — varsayılan TEK kampüs (seçici gizli kalır); kampüs seçicisine
// özgü render davranışı kampus-secici.test.tsx / use-locations.test.tsx'te
// (ayrı dosyalar) test edilir, burada yalnız Topbar'ın hook'u ÇAĞIRDIĞI
// doğrulanır (mock olmadan gerçek context throw eder).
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
  vi.clearAllMocks();
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: FAKE_SESSION });
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedUseProfile.mockReturnValue(profileValue());
  // Varsayılan: veri YOK (yükleniyor/hata durumunun sadeleştirilmiş hali) —
  // sayaç bloğu bu dosyadaki ilgisiz testlerde BEKLENMEDEN görünmez; yalnız
  // "Topbar — üst panel klonu" describe'ı bunu açıkça ezer.
  mockedUseShiftCounts.mockReturnValue({ data: undefined } as ReturnType<typeof useShiftCounts>);
  mockedFetchPendingCounts.mockResolvedValue({});
});

// Aşama 12 Görev 10 — düz liste GRUPLU yapıya taşındı (Panel/Ayarlar
// grupsuz, geri kalanı Okul/Günlük Akış/Mali İşler/Kura gruplarında); tekil
// "Kura" öğesi üçe ayrıldı (Başvurular gerçek link, Çekim/Sonuçlar hâlâ
// disabled — G11 aktifleştirecek).
// (Görev 11) Çekim/Sonuçlar ARTIK GERÇEK LİNK — sidebar'da HİÇBİR disabled
// NavItem KALMADI (aşağıdaki "devre-dışı öğeye tıklama" testleri bu yüzden
// KALDIRILDI — NavListItem'ın disabled dalı koddaki bir emsal, gerçek veriyle
// artık tetiklenmiyor).
// Aşama 13 Görev 3 — "Abonelik" eklendi (yalnız owner); öğe G16'da tek
// "Ayarlar" öğesine indi, abonelik Y2'de kalktı — owner-dışı rol testi de yok.
// G15 Görev 1 — nav-items.ts bilgi mimarisi yeniden kuruluşuyla rol bazlı
// ağaçlara geçti; öğretmen / muhasebe / veli ağaçları Y4-9a / Y4-9b'de
// kalktı, Y5-5'ten beri tek yönetici ağacı rol sormaz. Bu dosyanın varsayılan
// UYELIK'i owner'dır; yönetici ağacındaki öğe etiketleri kullanılır
// (eski İlkadım etiketleri → yeni kısa adlar, task-1-brief.md "Eski → yeni
// ad tablosu").
// G113 T7 (K-G113-11) — Başvurular ve Kura menüden düştü (Kayıt ve Kura grubunun
// sekmeleri oldu); yerlerine "Yönetim" kategorisinin Kayıt ve Kura + Raporlar öğeleri.
const NAV_LABELS = [
  'Genel Durum',
  'Öğrenciler',
  'Sınıflar',
  'Yoklama',
  'Günlük Rapor',
  'Duyurular',
  'Aidatlar',
  'Kayıt ve Kura',
  'Raporlar',
  // G16 — dört ayar öğesi (Okul Ayarları/Hesaplar & Davetler/Abonelik/
  // KVKK & Onaylar) tek "Ayarlar" öğesine indirildi (07 raporu §3).
  'Ayarlar',
];

// G28 Adım 3 Opus incelemesi Ö1 — `outletContent` isteğe bağlı: varsayılan
// `<div>Sayfa İçeriği</div>` TÜM mevcut çağıranları AYNEN korur (h1 taşımaz);
// çift-h1 kapısının GERÇEKÇİ senaryosu (aşağıdaki yeni test) burayı
// `<PageContainer title="…">` ile ezerek gerçek bir sayfa h1'i doğurur.
function renderShell(initialPath = '/', outletContent: ReactNode = <div>Sayfa İçeriği</div>) {
  const router = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [{ index: true, element: outletContent }],
      },
    ],
    { initialEntries: [initialPath] },
  );
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}

describe('AppShell', () => {
  it('landmark\'lar: banner (Topbar) · nav (Sidebar) · main render edilir', () => {
    renderShell();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Ana menü' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('<Outlet/> içeriği main içinde render edilir', () => {
    renderShell();
    expect(screen.getByRole('main')).toHaveTextContent('Sayfa İçeriği');
  });

  // G93-E (Görev B1, WCAG 2.4.1) — atlama bağlantısı: ilk Tab'da görünür
  // (sr-only + focus:not-sr-only), `main`e (`#icerik`) odaklanır.
  it('G93-E — "İçeriğe atla" bağlantısı #icerik\'e gider ve main id/tabIndex taşır', () => {
    renderShell();
    const atlaLinki = screen.getByRole('link', { name: LAYOUT_METIN.menu.atla });
    expect(atlaLinki).toHaveAttribute('href', '#icerik');
    expect(atlaLinki.className).toMatch(/\bsr-only\b/);
    expect(atlaLinki.className).toMatch(/focus:not-sr-only/);
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'icerik');
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('Toaster AppShell render\'ında TEK mount edilir (çift-mount YOK)', async () => {
    renderShell();
    // sonner yalnız aktif toast varken `[data-sonner-toaster]` konteynerini
    // render eder (pozisyon başına); bu yüzden tek gerçek doğrulama bir toast
    // tetikleyip TEK konteyner çıktığını görmek — iki <Toaster/> mount edilmiş
    // olsaydı aynı mesaj için 2 konteyner (ör. iki `top-right` bölgesi) çıkardı.
    toast.message('AppShell toaster testi');
    await screen.findByText('AppShell toaster testi');
    expect(document.querySelectorAll('[data-sonner-toaster]')).toHaveLength(1);
  });

  // G28 Adım 3 Kalem 1 — KABUK KROMU KİLİDİ (Opus incelemesi Ö1 sonrası
  // netleştirilen rol): Outlet içeriği burada `<div>Sayfa İçeriği</div>` —
  // h1 TAŞIMAZ, bu yüzden bu test TEK BAŞINA sidebar'ın <h1> mi <p> mi
  // olduğunu ayırt EDEMEZ (0 ve 1 durumlarının ikisinde de geçer — HOLLOW).
  // Kilit olarak KALIR (kabukta BAŞKA bir h1 doğmasın diye genel korkuluk),
  // ama gerçek çift-h1 regresyon kanıtı AŞAĞIDAKİ gerçekçi-sayfa testidir.
  it('kabukta <h1> sayısı ≤ 1 (kabuk kromu kilidi — Outlet h1 taşımıyor)', () => {
    const { container } = renderShell();
    expect(container.querySelectorAll('h1').length).toBeLessThanOrEqual(1);
  });

  // G28 Adım 3 Kalem 1 — GERÇEKÇİ SENARYO (Opus incelemesi Ö1 — yukarıdaki
  // testin HOLLOW olduğu kanıtlandı: sidebar'ın <p>'si geçici olarak <h1>'e
  // çevrilip koşulduğunda o test YİNE yeşildi). Outlet içeriği artık gerçek
  // bir sayfanın kullanacağı `<PageContainer title="…">` — PageHeader kendi
  // h1'ini üretir. Kabuk + sayfa birlikte render edildiğinde belgede TAM 1
  // <h1> olmalı VE o h1'in metni sayfa başlığı olmalı, sidebar'ın marka
  // satırı (URUN_ADI) DEĞİL — sidebar'daki <p> yanlışlıkla <h1>'e dönerse bu
  // test 2 h1 sayar ve KIRMIZI olur (rapor: kanıt turu, sidebar.tsx geçici
  // olarak <h1>'e çevrilip doğrulandı).
  it('gerçek sayfa içeriğinde (PageContainer title) TAM 1 <h1> var ve o PageHeader\'ın h1\'i — sidebar marka satırı DEĞİL', () => {
    const { container } = renderShell('/', <PageContainer title="Test Sayfası">İçerik</PageContainer>);
    const h1ler = container.querySelectorAll('h1');
    expect(h1ler).toHaveLength(1);
    expect(h1ler[0]?.textContent).toBe('Test Sayfası');
    expect(h1ler[0]?.textContent).not.toBe(URUN_ADI);
  });
});

describe('Sidebar', () => {
  it('İlkadım 21-sekme menüsünden NAV_LABELS öğeleri render edilir (Sonuçlar menüden çıktı Görev 3 Dalga 0.5)', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    for (const label of NAV_LABELS) {
      expect(within(nav).getByText(label)).toBeInTheDocument();
    }
  });

  // G15 Görev 1 — sidebar yönetici (owner+admin) ağacına taşındı
  // (nav-items.ts YONETICI_KATEGORILER): ogrenci-takibi→Öğrenci Takibi,
  // iletisim→İletişim, muhasebe→Muhasebe, personel-servis→Personel &
  // Servis. G113 T7 (K-G113-11) — eski kayit ve ayarlar kategorileri ile
  // Raporlar kategorisi tek yonetim→Yönetim kategorisine birleşti.
  it('5 kategori başlığı (Öğrenci Takibi/İletişim/Muhasebe/Personel & Servis/Yönetim) render edilir', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    for (const caption of ['Öğrenci Takibi', 'İletişim', 'Muhasebe', 'Personel & Servis', 'Yönetim']) {
      expect(within(nav).getByText(caption)).toBeInTheDocument();
    }
    // Kategori başlık düğmeleri `aria-expanded` taşır: tam bu beştir.
    expect(within(nav).getAllByRole('button').filter((dugme) => dugme.hasAttribute('aria-expanded'))).toHaveLength(5);
  });

  it('NAV_LABELS’teki tüm öğeler gerçek link — hiçbiri aria-disabled taşımaz', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    for (const label of NAV_LABELS) {
      const item = within(nav).getByText(label);
      expect(item).not.toHaveAttribute('aria-disabled');
    }
  });

  // G113 T7 — Kura ve Başvurular ayrı menü öğesi olmaktan çıktı; Kayıt ve Kura tek öğedir ve
  // grubun ilk sekmesine (Başvurular) açılır.
  it('Kayıt ve Kura gerçek link — aria-disabled YOK, href /lottery/applications', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const kayitVeKura = within(nav).getByText('Kayıt ve Kura').closest('a');
    expect(kayitVeKura).not.toBeNull();
    expect(kayitVeKura).toHaveAttribute('href', '/lottery/applications');
    expect(kayitVeKura).not.toHaveAttribute('aria-disabled');
  });

  // Aşama 16 Dalga 0.5 Görev 3 — /lottery/results (eski "Sonuçlar") menüden
  // BİLİNÇLİ ÇIKARILDI; rota kendisi ve draw.tsx içindeki gerçek bağlantı
  // KORUNUYOR (git grep ile doğrulandı), bu yüzden burada ayrı bir nav-item
  // testi YOK.

  it('Raporlar gerçek link — aria-disabled YOK, href /reports/analytics', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const raporlar = within(nav).getByText('Raporlar').closest('a');
    expect(raporlar).not.toBeNull();
    expect(raporlar).toHaveAttribute('href', '/reports/analytics');
    expect(raporlar).not.toHaveAttribute('aria-disabled');
  });

  // G113 T7 — Aidatlar `end:false` + `ekYollar` taşır: "Aidat Planları" (/fees/plans) ve
  // "Hatırlatmalar" (/reminders/manual) menüden düştü (Aidatlar grubunun sekmeleri oldu);
  // alt adresler artık Aidatlar öğesini aktif tutar. Aşağıdaki ikinci test bunu doğrular.
  it('Aidatlar artık gerçek link — aria-disabled YOK, href /fees', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const aidat = within(nav).getByText('Aidatlar').closest('a');
    expect(aidat).not.toBeNull();
    expect(aidat).toHaveAttribute('href', '/fees');
    expect(aidat).not.toHaveAttribute('aria-disabled');
  });

  it('/fees/plans\'ta Aidatlar aktif (end:false + ekYollar); "Aidat Planları" menüde YOK', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'fees', element: <div>Faturalar Sayfası</div> },
            { path: 'fees/plans', element: <div>Planlar Sayfası</div> },
          ],
        },
      ],
      { initialEntries: ['/fees/plans'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const aidat = within(nav).getByText('Aidatlar').closest('a');
    expect(aidat).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByText('Aidat Planları')).not.toBeInTheDocument();
  });

  // Aşama 10 Görev 9 — Duyurular artık gerçek rota (/announcements);
  // disabled kaldırıldı, NavLink'e `end:false` verildi (Çocuklar/Sınıflar/
  // Ayarlar'la AYNI gerekçe — /announcements/new alt yolunda da aktif kalsın).
  it('Duyurular artık gerçek link — aria-disabled YOK, href /announcements', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const duyurular = within(nav).getByText('Duyurular').closest('a');
    expect(duyurular).not.toBeNull();
    expect(duyurular).toHaveAttribute('href', '/announcements');
    expect(duyurular).not.toHaveAttribute('aria-disabled');
  });

  it('Duyurular linki end:false — alt yollarda da (ör. /announcements/new) aktif kalır', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'announcements', element: <div>Duyurular Sayfası</div> },
            { path: 'announcements/new', element: <div>Yeni Duyuru</div> },
          ],
        },
      ],
      { initialEntries: ['/announcements/new'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const duyurular = within(nav).getByText('Duyurular').closest('a');
    expect(duyurular).toHaveAttribute('aria-current', 'page');
  });

  // Aşama 10 Görev 7 — Günlük Rapor artık gerçek rota (/reports/new);
  // disabled kaldırıldı. Çocuklar/Sınıflar/Ayarlar'ın aksine `end:false`
  // VERİLMEDİ (bu görev kapsamında tek bir /reports/new rotası var, henüz
  // aktif kalması gereken bir alt yol yok — gelecekteki `/reports/:childId/:date`
  // görüntüleme ekranı eklendiğinde Sidebar'a `end:false` eklenmesi gerekebilir).
  it('Günlük Rapor artık gerçek link — aria-disabled YOK, href /reports/new', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const rapor = within(nav).getByText('Günlük Rapor').closest('a');
    expect(rapor).not.toBeNull();
    expect(rapor).toHaveAttribute('href', '/reports/new');
    expect(rapor).not.toHaveAttribute('aria-disabled');
  });

  // Aşama 9 Görev 5 — Yoklama artık gerçek rota (/attendance); disabled kaldırıldı.
  it('Yoklama artık gerçek link — aria-disabled YOK, href /attendance', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const yoklama = within(nav).getByText('Yoklama').closest('a');
    expect(yoklama).not.toBeNull();
    expect(yoklama).toHaveAttribute('href', '/attendance');
    expect(yoklama).not.toHaveAttribute('aria-disabled');
  });

  // G113 T7 — Yoklama `end:false` taşır: "Yoklama Geçmişi" (/attendance/history) menüden
  // düştü (Yoklama grubunun "Geçmiş" sekmesi oldu); alt adresler artık Yoklama öğesini
  // aktif tutar (Aidatlar/Aidat Planları ile AYNI gerekçe).
  it('/attendance/history\'de Yoklama aktif; "Yoklama Geçmişi" menüde YOK', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'attendance', element: <div>Yoklama Sayfası</div> },
            { path: 'attendance/history', element: <div>Yoklama Geçmişi Sayfası</div> },
          ],
        },
      ],
      { initialEntries: ['/attendance/history'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const yoklama = within(nav).getByText('Yoklama').closest('a');
    expect(yoklama).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByText('Yoklama Geçmişi')).not.toBeInTheDocument();
  });

  // Aşama 8 Görev 5 — Çocuklar artık gerçek rota (/children); disabled
  // kaldırıldı, NavLink'e `end:false` verildi (Sınıflar/Ayarlar'la AYNI
  // gerekçe — /children/:id detay rotasında da aktif kalsın, gelecek görev).
  it('Öğrenciler artık gerçek link — aria-disabled YOK, href /children', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const cocuklar = within(nav).getByText('Öğrenciler').closest('a');
    expect(cocuklar).not.toBeNull();
    expect(cocuklar).toHaveAttribute('href', '/children');
    expect(cocuklar).not.toHaveAttribute('aria-disabled');
  });

  it('Öğrenciler linki end:false — alt yollarda da (ör. /children/:id) aktif kalır', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'children', element: <div>Çocuklar Sayfası</div> },
            { path: 'children/:id', element: <div>Çocuk Detayı</div> },
          ],
        },
      ],
      { initialEntries: ['/children/abc'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const cocuklar = within(nav).getByText('Öğrenciler').closest('a');
    expect(cocuklar).toHaveAttribute('aria-current', 'page');
  });

  // Aşama 7 Görev 5 — Sınıflar artık gerçek rota (/classes); disabled
  // kaldırıldı, NavLink'e `end:false` verildi (Ayarlar'la AYNI gerekçe —
  // /classes/:id detay rotasında da aktif kalsın).
  it('Sınıflar artık gerçek link — aria-disabled YOK, href /classes', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const siniflar = within(nav).getByText('Sınıflar').closest('a');
    expect(siniflar).not.toBeNull();
    expect(siniflar).toHaveAttribute('href', '/classes');
    expect(siniflar).not.toHaveAttribute('aria-disabled');
  });

  it('Sınıflar linki end:false — alt yollarda da (ör. /classes/:id) aktif kalır', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'classes', element: <div>Sınıflar Sayfası</div> },
            { path: 'classes/:id', element: <div>Sınıf Detayı</div> },
          ],
        },
      ],
      { initialEntries: ['/classes/abc'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const siniflar = within(nav).getByText('Sınıflar').closest('a');
    expect(siniflar).toHaveAttribute('aria-current', 'page');
  });

  // G16 — sidebar'da tek "Ayarlar" öğesi (07 raporu §3): hedefi /settings
  // (izin-duyarlı index yönlendirmesi), `end:false` tüm /settings/* alt
  // rotalarında aktif tutar.
  it('Ayarlar gerçek link — aria-disabled YOK, href /settings', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const ayarlar = within(nav).getByText('Ayarlar').closest('a');
    expect(ayarlar).not.toBeNull();
    expect(ayarlar).toHaveAttribute('href', '/settings');
    expect(ayarlar).not.toHaveAttribute('aria-disabled');
  });

  it('Ayarlar linki end:false — alt yollarda da (ör. /settings/okul/bilgiler) aktif kalır', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'settings/okul/bilgiler', element: <div>Ayarlar Sayfası</div> },
          ],
        },
      ],
      { initialEntries: ['/settings/okul/bilgiler'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const ayarlar = within(nav).getByText('Ayarlar').closest('a');
    expect(ayarlar).toHaveAttribute('aria-current', 'page');
  });

  // G16 — eski dört ayar öğesi sidebar'dan kalktı; KVKK erişimi
  // artık sayfa İÇİNDEKİ izinle süzülen grup/sayfa şeridinde (GrupSeridi/
  // SayfaSeridi, settings-shell.test.tsx'te test edilir).
  it('eski ayar öğeleri (Okul Ayarları/Hesaplar & Davetler/KVKK & Onaylar) sidebar\'da YOK', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    for (const eski of ['Okul Ayarları', 'Hesaplar & Davetler', 'KVKK & Onaylar']) {
      expect(within(nav).queryByText(eski)).not.toBeInTheDocument();
    }
  });

  it('Genel Durum tek gerçek link — aktifken aria-current="page"', () => {
    renderShell('/');
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const panel = within(nav).getByText('Genel Durum').closest('a');
    expect(panel).not.toBeNull();
    expect(panel).toHaveAttribute('aria-current', 'page');
    expect(panel).toHaveAttribute('href', '/');
  });
});

describe('Topbar — mobil menü', () => {
  it('"Menüyü aç" butonu Sheet\'i açar; içinde Sidebar nav öğeleri görünür', async () => {
    const user = userEvent.setup();
    renderShell();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menüyü aç' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Genel Durum')).toBeInTheDocument();
    expect(within(dialog).getByText('Ayarlar')).toBeInTheDocument();
    // Görev 11 — Çekim/Başvurular gerçek link (G15 Görev 1: yeni etiketler;
    // Sonuçlar/lottery/results menüden ÇIKTI, artık burada YOK). G113 T7 — Kura ve
    // Başvurular tek "Kayıt ve Kura" öğesine, analitik raporlar "Raporlar" öğesine indi.
    expect(within(dialog).getByText('Kayıt ve Kura').closest('a')).toHaveAttribute('href', '/lottery/applications');
    expect(within(dialog).getByText('Raporlar').closest('a')).toHaveAttribute('href', '/reports/analytics');
  });

  // Düzeltme turu 1 (Görev 3 kontrolör bulgusu — Critical): mobil Sheet'e
  // gömülü Sidebar eskiden (açık-zeminli tasarımda zararsız) `bg-transparent`
  // override'ı taşıyordu — yeni koyu sidebar'da bu `bg-sidebar`'ı SİLİP
  // `text-sidebar-foreground` (beyaz) metni SheetContent'in açık zemininde
  // (`bg-natural-surface-raised`) bırakıyordu (kontrast ~1:1, açık temada —
  // varsayılan tema — metin görünmez hale geliyordu). Bu test regresyonun
  // KÖK NEDENİNİ (zeminin silinmesi) kilitler; kontrastı doğrudan ölçmez.
  it('mobil Sheet içindeki sidebar kendi koyu zeminini korur (bg-transparent YOK)', async () => {
    const user = userEvent.setup();
    renderShell();
    await user.click(screen.getByRole('button', { name: 'Menüyü aç' }));
    const dialog = await screen.findByRole('dialog');
    const nav = within(dialog).getByRole('navigation', { name: 'Ana menü' });
    expect(nav.className).toMatch(/\bbg-sidebar\b/);
    expect(nav.className).not.toMatch(/bg-transparent/);
    // G52 (2026-09-05, düzeltme turu 1) — doku kilidi: sidebar giriş ekranının
    // sol paneliyle aynı doku ailesinin AA-GÜVENLİ kardeşini taşır (açık temada
    // beyaz katmanlar menü metnini AA altına düşürüyordu). Mevcut nav
    // tutamacına eklendi; regex `-yan` ekiyle bağlanır (Y7-7: giriş ekranı
    // ve onun `marka-doku` utility'si kalktı).
    expect(nav.className).toMatch(/\bmarka-doku-yan\b/);
  });

  // Düzeltme turu 1 — incelemeci bulgusu: Radix Dialog içeriğindeki sıradan
  // bir linke tıklamak dialog'u KENDİLİĞİNDEN kapatmaz (yalnız
  // DialogClose/Escape/dış-tıklama kapatır). Sidebar'ın `onNavigate` prop'u
  // bu boşluğu kapatıyor — burada iki router çocuğu (index + "ikinci") ile
  // gerçek bir konum değişikliği de kanıtlanıyor.
  it('gerçek nav linkine (Genel Durum) tıklayınca Sheet KAPANIR ve navigasyon gerçekleşir', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'ikinci', element: <div>İkinci Sayfa</div> },
          ],
        },
      ],
      { initialEntries: ['/ikinci'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(router.state.location.pathname).toBe('/ikinci');

    await user.click(screen.getByRole('button', { name: 'Menüyü aç' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByText('Genel Durum'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('main')).toHaveTextContent('Sayfa İçeriği');
  });

  // G16 — "Ayarlar" (tek öğe, hedef /settings) da gerçek bir NavLink,
  // dolayısıyla Genel Durum'la AYNI onNavigate kapanış davranışını
  // sergilemeli (mevcut Genel Durum testiyle simetrik).
  it('gerçek nav linkine (Ayarlar) tıklayınca Sheet KAPANIR ve /settings\'e gider', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'settings', element: <div>Ayarlar Sayfası</div> },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menüyü aç' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByText('Ayarlar'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
    expect(screen.getByRole('main')).toHaveTextContent('Ayarlar Sayfası');
  });

});

// Aşama 16 Dalga 0 Görev 4 — masaüstü sidebar tam-gizleme + Topbar'a yeni
// menü düğmesi (İlkadım kalıbı: `lg:w-0 overflow-hidden`, ikon-only DEĞİL).
// TEST DOSYASI KARARI (brief sapması): task-4-brief.md ayrı bir
// `tests/ui/app-shell.test.tsx` istiyordu ("mevcut dosya varsa ekle") — ama
// AppShell/Topbar/Sidebar testlerinin GERÇEK mevcut adresi bu dosya (Görev 14
// beri buradalar, `renderShell()`/mock iskeleti burada kurulu). Ayrı bir
// dosya açmak `useSession`/`useOrganization`/`useProfile` mock'larını
// TEKRARLARDI — bu yüzden yeni testler burada, mevcut `renderShell()`
// yardımcısıyla eklendi.
//
// AMBİGÜİTE NOTU (brief'in Step-1 test taslağından sapma): brief'in taslağı
// tıklamadan SONRA `screen.getByRole('button', { name: 'Menüyü aç' })` ile
// YENİDEN arıyordu. Bu dosyada CSS hiç import edilmiyor (`css: true` yalnız
// derlemeyi başarısız olmaktan korur, jsdom'a gerçek Tailwind kuralı
// YÜKLEMEZ) — yani `lg:hidden` / `hidden lg:inline-flex` gibi duyarlı
// sınıflar jsdom'da GÖRÜNÜRLÜĞÜ etkilemiyor, iki düğme (mobil Sheet
// tetikleyicisi HER ZAMAN sabit "Menüyü aç" + masaüstü düğmesi gizliyken de
// "Menüyü aç") aynı anda erişilebilirlik ağacında kalıyor — düz
// `getByRole(..., { name: 'Menüyü aç' })` "found multiple elements" ile
// patlıyor. Gerçek tarayıcıda bu ÇAKIŞMA YOK (biri her zaman `display:none`).
// Çözüm: masaüstü düğmesi `lg:inline-flex` sınıfından (yalnız ONDA var)
// AYIRT EDİLİR — `masaustuMenuDugmesi()` bunu yapar, tüm testler bunu kullanır.
// G93-A — eşik `md`→`lg` taşındığı için ayırt edici sınıf da `lg:inline-flex`
// oldu (kalıcı sidebar eşiği artık 1024px, spec §1.1 R1).
function masaustuMenuDugmesi(): HTMLElement {
  const adaylar = [
    ...screen.queryAllByRole('button', { name: LAYOUT_METIN.menu.ac }),
    ...screen.queryAllByRole('button', { name: LAYOUT_METIN.menu.kapat }),
  ];
  const dugme = adaylar.find((el) => el.className.includes('lg:inline-flex'));
  if (!dugme) throw new Error('Masaüstü menü düğmesi bulunamadı');
  return dugme;
}

describe('AppShell — masaüstü sidebar gizleme (Görev 4)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('varsayılan: sidebar görünür, düğme "Menüyü kapat" etiketiyle render edilir', () => {
    renderShell();
    const dugme = masaustuMenuDugmesi();
    expect(dugme).toHaveAttribute('aria-label', LAYOUT_METIN.menu.kapat);
  });

  it('düğmeye tıklayınca sidebar gizlenir, tercih localStorage’a yazılır ve etiket "Menüyü aç"a döner; tekrar tıklayınca geri açılır', async () => {
    const user = userEvent.setup();
    renderShell();
    const dugme = masaustuMenuDugmesi();

    await user.click(dugme);
    expect(localStorage.getItem('anaokulu_sidebar_gizli')).toBe('true');
    expect(dugme).toHaveAttribute('aria-label', LAYOUT_METIN.menu.ac);

    await user.click(dugme);
    expect(localStorage.getItem('anaokulu_sidebar_gizli')).toBe('false');
    expect(dugme).toHaveAttribute('aria-label', LAYOUT_METIN.menu.kapat);
  });

  it('aside tam gizleme sınıfını taşır (ikon-only DEĞİL): başlangıçta lg:w-64, gizlenince lg:w-0', async () => {
    const user = userEvent.setup();
    const { container } = renderShell();
    const aside = container.querySelector('aside');
    expect(aside).not.toBeNull();
    expect(aside!.className).toMatch(/\blg:w-64\b/);
    expect(aside!.className).not.toMatch(/\blg:w-0\b/);
    expect(aside!.className).toMatch(/\boverflow-hidden\b/);
    expect(aside!.className).toMatch(/\btransition-all\b/);

    await user.click(masaustuMenuDugmesi());

    expect(aside!.className).toMatch(/\blg:w-0\b/);
    expect(aside!.className).not.toMatch(/\blg:w-64\b/);
  });

  // G93-A (spec §1.1 R1, kabul ölçütü 1) — kalıcı sidebar eşiği `md`→`lg`:
  // tablet (768–1023px) artık mobil kabuğu (hamburger + Sheet) kullanır, aside
  // yalnız `lg:` altında görünür; eski `md:` karşılıkları KOD satırlarında
  // tamamen kalkmalı (kaynak bekçisi: adım 5 grep'i).
  it('G93-A — kalıcı sidebar eşiği lg: aside lg:block taşır, md:block TAŞIMAZ; hamburger lg:hidden, masaüstü düğmesi hidden lg:inline-flex', () => {
    const { container } = renderShell();
    const aside = container.querySelector('aside')!;
    expect(aside.className).toMatch(/\blg:block\b/);
    expect(aside.className).not.toMatch(/\bmd:block\b/);
    expect(aside.className).not.toMatch(/\bmd:w-64\b/);

    const hamburger = screen
      .getAllByRole('button', { name: LAYOUT_METIN.menu.ac })
      .find((el) => el.className.includes('lg:hidden'));
    expect(hamburger).toBeDefined();
    expect(hamburger!.className).not.toMatch(/\bmd:hidden\b/);

    const masaustu = masaustuMenuDugmesi();
    expect(masaustu.className).toMatch(/\bhidden\b/);
    expect(masaustu.className).toMatch(/\blg:inline-flex\b/);
  });

  // Düzeltme turu 1 (kontrolör canlı Chromium incelemesi — Important, WCAG
  // 2.4.3/2.4.7): `lg:w-0 overflow-hidden` yalnız BOYAMAYI kırpar — içindeki
  // `<Sidebar>` kendi `w-64`'ünü koruduğundan linkler/düğmeler DOM'da ve tab
  // sırasında KALIRDI, sighted-klavye kullanıcısı sidebar'ı gizleyip Tab'a
  // basınca odak görünmez öğelere kaybolurdu. `inert` (React 19) hem odağı
  // hem pointer'ı hem erişilebilirlik ağacını tek prop'ta kapatır — jsdom
  // bunu gerçek bir `inert` NİTELİĞİ olarak yansıtır (`toHaveAttribute`).
  it('sidebar gizliyken aside `inert` alır (klavye odağı KAÇMAZ) — görünürken taşımaz', async () => {
    const user = userEvent.setup();
    const { container } = renderShell();
    const aside = container.querySelector('aside');
    expect(aside).not.toBeNull();
    expect(aside).not.toHaveAttribute('inert');

    await user.click(masaustuMenuDugmesi());
    expect(aside).toHaveAttribute('inert');

    await user.click(masaustuMenuDugmesi());
    expect(aside).not.toHaveAttribute('inert');
  });

  it('localStorage’da kayıtlı "true" tercihi mount’ta okunur — sidebar baştan gizli açılır', () => {
    localStorage.setItem('anaokulu_sidebar_gizli', 'true');
    const { container } = renderShell();
    expect(masaustuMenuDugmesi()).toHaveAttribute('aria-label', LAYOUT_METIN.menu.ac);
    expect(container.querySelector('aside')!.className).toMatch(/\blg:w-0\b/);
  });

  // teknik-mimari.md kalıbı (use-theme.ts / sidebar.tsx kapaliIdler ile AYNI):
  // localStorage erişilemez/bozuksa hook ÇÖKMEMELİ, varsayılana (görünür)
  // dönmeli.
  it('localStorage erişilemez durumdayken çökmeden varsayılan (görünür) durumla açılır', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('erişim engellendi');
    });
    try {
      expect(() => renderShell()).not.toThrow();
      expect(masaustuMenuDugmesi()).toHaveAttribute('aria-label', LAYOUT_METIN.menu.kapat);
    } finally {
      getItemSpy.mockRestore();
    }
  });
});

describe('Topbar — organizasyon ve profil (Görev 13)', () => {
  // Aşama 16 Dalga 0 Görev 3 — sidebar header'ı ARTIK AYNI okul adını/marka
  // adını KENDİ h1'inde de gösteriyor (nav landmark İÇİNDE); Topbar'a özgü
  // bu iki test artık `within(banner)` ile TOPBAR'ın kendi span'ına daralır
  // (yoksa getByText iki eşleşme bulup TestingLibraryElementError fırlatır).
  it('okul adı aktif organizasyondan gelir', () => {
    renderShell();
    expect(within(screen.getByRole('banner')).getByText('Yıldız Anaokulu')).toBeInTheDocument();
  });

  it('organizasyon yokken ürün adı (marka) gösterilir', () => {
    mockedUseOrganization.mockReturnValue(orgValue({ memberships: [], organization: null }));
    renderShell();
    expect(within(screen.getByRole('banner')).getByText(URUN_ADI)).toBeInTheDocument();
  });

  it('profil adı DropdownMenu tetikleyicisinde görünür', () => {
    renderShell();
    expect(screen.getByRole('button', { name: /Ayşe Yılmaz/ })).toBeInTheDocument();
  });

  // G93-B (Opus orta bulgusu, G93-A) — 640px altında adı taşıyan span
  // gizlenince erişilebilir ad Avatar baş harflerine düşüyordu; açık
  // `aria-label={displayName}` bunu sabitler (jsdom sınıf duyarlılığı
  // taşımadığından bu test doğrudan özniteliği doğrular).
  it('profil düğmesi açık aria-label={displayName} taşır (640px altı erişilebilir ad kilidi)', () => {
    renderShell();
    const dugme = screen.getByRole('button', { name: 'Ayşe Yılmaz' });
    expect(dugme).toHaveAttribute('aria-label', 'Ayşe Yılmaz');
  });

  // G15 Görev 1 — "Profil" → "Profilim" (Y7-7 G5: metin `LAYOUT_METIN.kullaniciMenusu.profil`).
  // Y7-7 (G4) — çıkış öğesi kalktı: köprü yokken menüde yalnız "Profilim" durur.
  it('tetikleyici tıklanınca Label = ad ve yalnız "Profilim" öğesi açılır (çıkış öğesi yok)', async () => {
    const user = userEvent.setup();
    renderShell();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ayşe Yılmaz/ }));

    expect(await screen.findByRole('menuitem', { name: LAYOUT_METIN.kullaniciMenusu.profil })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    expect(screen.queryByRole('menuitem', { name: 'Çıkış Yap' })).not.toBeInTheDocument();
  });

  // Görev 9 — "Profilim" artık disabled DEĞİL: /settings/hesabim'e
  // yönlendirir (G55 Dalga 1 — eski /settings/profile). Gerçek route ekleyip
  // hedef sayfanın render olduğunu doğrular — Topbar'daki useNavigate zaten
  // mock'lanmıyor (createMemoryRouter gerçek react-router ağacı kurar).
  it('"Profilim" tıklaması /settings/hesabim\'e yönlendirir', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { element: <AppShell />, children: [{ index: true, element: <div>Sayfa İçeriği</div> }] },
        { path: '/settings/hesabim', element: <div>Profil sayfası</div> },
      ],
      { initialEntries: ['/'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: /Ayşe Yılmaz/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Profilim' }));

    await screen.findByText('Profil sayfası');
  });

  it('profil adı boşsa oturum e-postası gösterilir', () => {
    mockedUseProfile.mockReturnValue(profileValue({ fullName: null }));
    renderShell();
    expect(screen.getByRole('button', { name: /ayse@okul\.com/ })).toBeInTheDocument();
  });
});

// Aşama 16 Dalga 0.5 Görev 5 — üst panel İlkadım klonu: sol blokta okul adı,
// sağ blokta (profilden ÖNCE) Sabah/Öğle sayaçları.
// G19 Karar 1 (2026-08-11) — sol bloktaki MEB rozeti + `/` ayracı SİLİNDİ
// (hiçbir kiracı okul gerçek MEB kurumu değil); test artık rozetin
// render EDİLMEDİĞİNİ doğrular (niyet-korumalı negatif assert).
describe('Topbar — üst panel klonu (Görev 5)', () => {
  it('sol blokta MEB rozeti YOK, yalnız okul adı render edilir', () => {
    renderShell();
    const banner = screen.getByRole('banner');
    expect(within(banner).queryByText('T.C. Millî Eğitim Bakanlığı')).not.toBeInTheDocument();
    expect(within(banner).getByText('Yıldız Anaokulu')).toBeInTheDocument();
  });

  it('sayaçlar useShiftCounts verisiyle "Sabah: 2" / "Öğle: 1" render edilir', () => {
    mockedUseShiftCounts.mockReturnValue({
      data: { sabah: 2, ogle: 1 },
    } as ReturnType<typeof useShiftCounts>);
    renderShell();
    const banner = screen.getByRole('banner');
    const sabahBlok = within(banner).getByText(LAYOUT_METIN.sayac.sabah).closest('span');
    const ogleBlok = within(banner).getByText(LAYOUT_METIN.sayac.ogle).closest('span');
    expect(sabahBlok).toHaveTextContent('Sabah: 2');
    expect(ogleBlok).toHaveTextContent('Öğle: 1');
  });

  // Kontrolör kararı — yükleniyor/hata durumunda (useShiftCounts.data
  // undefined) sayaç bloğu HİÇ render edilmez (topbar'da iskelet/hata
  // gürültüsü olmaz); bu, dosya-geneli beforeEach varsayılanının (data:
  // undefined) zaten kilitlediği davranış, burada AÇIKÇA doğrulanır.
  it('sayaç verisi yokken (yükleniyor/hata) sayaç bloğu render EDİLMEZ', () => {
    renderShell();
    const banner = screen.getByRole('banner');
    expect(within(banner).queryByText(LAYOUT_METIN.sayac.sabah)).not.toBeInTheDocument();
    expect(within(banner).queryByText(LAYOUT_METIN.sayac.ogle)).not.toBeInTheDocument();
  });

  // G93-A (spec §1.1 R3, kart kabul ölçütü 3) — eski etiket `+ Yeni` düğmenin
  // zaten taşıdığı `Plus` ikonuyla birlikte "çift artı" izlenimi veriyordu;
  // düğme artık yalnız "Yeni" der ve `whitespace-nowrap` ile satır kırmaz.
  it('G93-A — hızlı eylem düğmesi etiketi "Yeni" (çift artı yok) ve satır kırmaz', () => {
    renderShell();
    const dugme = within(screen.getByRole('banner')).getByRole('button', {
      name: LAYOUT_METIN.hizliEylem.baslik,
    });
    expect(dugme.textContent).not.toContain('+');
    expect(dugme.className).toMatch(/\bwhitespace-nowrap\b/);
  });

  // K-G113-14 — kısayol rozeti ("Ctrl K" ipucu) 1280 px (xl) ve üstünde görünür; 1024–1279 px'te üst
  // çubuğa yer açmak için gizlidir (G93-A'daki lg eşiği xl'ye çıktı: arama düğmesi kalır, yalnız ipucu
  // metni gizlenir). jsdom genişlik ölçmez: bekçi TAM sınıf token'ıdır (menü düğmesinin lg:inline-flex
  // sınıfı ayrı bir öğededir, alt dize eşleşmesi yanıltır).
  it('K-G113-14 — kısayol rozeti xl altında gizli (hidden xl:inline)', () => {
    renderShell();
    const kbd = within(screen.getByRole('banner')).getByText(LAYOUT_METIN.arama.kisayol);
    const siniflar = kbd.className.split(/\s+/);
    expect(siniflar).toContain('hidden');
    expect(siniflar).toContain('xl:inline');
    expect(siniflar).not.toContain('lg:inline');
    expect(siniflar).not.toContain('md:inline');
  });
});

// G30 Faz 2 düzeltme turu (ÖNEMLİ-1, Opus incelemesi) — K4 görsel başlık.
// aktifOgeEtiketi/navAgaciSec (nav-aktiflik.ts) GENEL_DURUM'u (`to: '/'`)
// taşır — renderShell('/') "Genel Durum" etiketini K4 başlığı olarak
// üretmelidir.
describe('Topbar — K4 görsel başlık (G30 Faz 2)', () => {
  it('eşleşen rotada ("/") aktif nav öğesinin etiketi okul adının yanında render edilir', () => {
    renderShell('/');
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(within(banner).getByText('Genel Durum')).toBeInTheDocument();
  });

  // Kart AYNEN: "eşleşme yoksa uydurma başlık üretilmez" — hiçbir nav
  // öğesinin `to`'suyla örtüşmeyen bir rotada K4 span'ı HİÇ render edilmez.
  it('eşleşmeyen bir rotada K4 başlığı HİÇ render edilmez (okul adı yine görünür)', () => {
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <div>Sayfa İçeriği</div> },
            { path: 'bilinmeyen-sayfa', element: <div>Bilinmeyen Sayfa</div> },
          ],
        },
      ],
      { initialEntries: ['/bilinmeyen-sayfa'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(within(banner).queryByText('Genel Durum')).not.toBeInTheDocument();
  });
});

// G20 Faz 4A — kampüs seçicisinin render kapısı: yalnız 2+ erişilebilir
// kampüste (lazy chunk, `findByRole` Suspense çözülmesini bekler).
describe('Topbar — kampüs seçicisi (G20 Faz 4A)', () => {
  it('tek kampüslü okulda seçici render edilmez', async () => {
    renderShell();
    await screen.findByRole('main');
    expect(screen.queryByRole('combobox', { name: LOCATIONS_METIN.secici.etiket })).not.toBeInTheDocument();
  });

  it('2+ kampüslü okulda seçici (lazy) render edilir', async () => {
    const tekKampus = locationValue().locations[0]!;
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [tekKampus, { ...tekKampus, id: 'loc-2', name: 'Şube 2' }],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    renderShell();
    expect(await screen.findByRole('combobox', { name: LOCATIONS_METIN.secici.etiket })).toBeInTheDocument();
  });
});

describe('basHarfler (Topbar Avatar baş harfleri)', () => {
  it('ad-soyad: ilk ve son kelimenin baş harfleri', () => {
    expect(basHarfler('Ayşe Yılmaz')).toBe('AY');
  });

  it('tek kelime: yalnız ilk harf', () => {
    expect(basHarfler('Ayşe')).toBe('A');
  });

  it('boş girdi: varsayılan "K"', () => {
    expect(basHarfler('')).toBe('K');
  });
});

describe('PageContainer', () => {
  it('title verilince PageHeader (başlık) render edilir', () => {
    render(<PageContainer title="Merhaba">İçerik</PageContainer>);
    expect(screen.getByRole('heading', { name: 'Merhaba' })).toBeInTheDocument();
    expect(screen.getByText('İçerik')).toBeInTheDocument();
  });

  it('title yokken başlık render edilmez, yalnız children görünür', () => {
    render(<PageContainer>Sadece içerik</PageContainer>);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Sadece içerik')).toBeInTheDocument();
  });

  it('actions title ile birlikte render edilir', () => {
    render(
      <PageContainer title="Kayıtlar" actions={<button type="button">Yeni</button>}>
        İçerik
      </PageContainer>,
    );
    expect(screen.getByRole('button', { name: 'Yeni' })).toBeInTheDocument();
  });
});

// G113 Dalga 1 · T5 — PageHeader'ın iki yeni isteğe bağlı yuvası: `sekmeler` (kökün
// SON çocuğu, tam genişlik, yazdırmada gizli) ve `baglam` (başlıkla aynı satırda
// kimlik etiketi kabı). Yuvasız kullanım bugünkü DOM'u AYNEN korur (group2.test
// 'PageHeader' ve design-guard 'yazdirma katmani' değişmeden yeşil kalır).
describe('PageHeader — G113 sekmeler ve baglam yuvaları', () => {
  it('sekmeler düğümü render edilir ve yazdırmada gizlenen sarmalayıcının içindedir', () => {
    render(<PageHeader title="Yoklama" sekmeler={<nav aria-label="Bölümler">Sekme düğümü</nav>} />);
    const sekmeler = screen.getByRole('navigation', { name: 'Bölümler' });
    expect(sekmeler.closest('[data-print-hidden]')).not.toBeNull();
  });

  it('sekmeler kökün SON çocuğudur ve tam genişlik alır (basis-full)', () => {
    const { container } = render(
      <PageHeader
        title="Yoklama"
        description="Günlük yoklama"
        actions={<span>Eylem</span>}
        sekmeler={<nav aria-label="Bölümler">Sekme düğümü</nav>}
      />,
    );
    const kok = container.firstElementChild as HTMLElement;
    const son = kok.lastElementChild as HTMLElement;
    expect(son).toContainElement(screen.getByRole('navigation', { name: 'Bölümler' }));
    expect(son).toHaveAttribute('data-print-hidden');
    expect(son).toHaveClass('basis-full', 'min-w-0', 'empty:hidden');
    expect(kok.children).toHaveLength(3);
  });

  it('baglam düğümü render edilir ve h1 ile aynı satır kabında, h1\'den sonra gelir', () => {
    render(<PageHeader title="Sınıf" baglam={<span data-testid="baglam">Arı Sınıfı</span>} />);
    const h1 = screen.getByRole('heading', { level: 1 });
    const baglam = screen.getByTestId('baglam');
    expect(h1.parentElement).toContainElement(baglam);
    expect(h1.nextElementSibling).toContainElement(baglam);
    expect(h1.parentElement).toHaveClass('flex', 'flex-wrap', 'items-center');
  });

  it('baglam açıklamayla birlikte: açıklama satır kabının DIŞINDA, altında kalır', () => {
    render(
      <PageHeader title="Sınıf" description="Sınıf ayrıntıları" baglam={<span data-testid="baglam">Arı</span>} />,
    );
    const h1 = screen.getByRole('heading', { level: 1 });
    const aciklama = screen.getByText('Sınıf ayrıntıları');
    expect(h1.parentElement).not.toContainElement(aciklama);
    expect(h1.parentElement?.nextElementSibling).toBe(aciklama);
  });

  it('yuvasız render: başlık + açıklama tek çocuk, eylemle iki çocuk; h1 ebeveyni başlık bloğudur', () => {
    const { container, rerender } = render(<PageHeader title="Kayıtlar" description="Tüm başvurular" />);
    const kok = container.firstElementChild as HTMLElement;
    expect(kok.children).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).parentElement).toHaveClass('flex', 'flex-col', 'gap-2');

    rerender(<PageHeader title="Kayıtlar" description="Tüm başvurular" actions={<span>Eylem</span>} />);
    expect((container.firstElementChild as HTMLElement).children).toHaveLength(2);
  });

  it('baglam ve sekmeler birlikte: kök çocukları başlık bloğu, eylemler, sekmeler sırasındadır', () => {
    const { container } = render(
      <PageHeader
        title="Yoklama"
        baglam={<span>Arı</span>}
        actions={<span>Eylem</span>}
        sekmeler={<nav aria-label="Bölümler">Sekme düğümü</nav>}
      />,
    );
    const cocuklar = Array.from((container.firstElementChild as HTMLElement).children);
    expect(cocuklar).toHaveLength(3);
    expect(cocuklar[0]).toContainElement(screen.getByRole('heading', { level: 1 }));
    expect(cocuklar[1]).toHaveTextContent('Eylem');
    expect(cocuklar[2]).toContainElement(screen.getByRole('navigation', { name: 'Bölümler' }));
  });
});
