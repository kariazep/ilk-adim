// apps/web/tests/ui/topbar-yardim.test.tsx — G96-D2 A (kart adım 1a,
// KIRMIZI-ÖNCE). Üst çubuktaki yeni "Bu ekranda yardım" düğmesi (D2.3):
// `/help` DIŞINDAki her yolda görünür, hedefi `/help?ekran=<kodlanmış tam
// yol>`. Erişilebilir ad testte LİTERAL 'Bu ekranda yardım'
// yazılır (LAYOUT_METIN.yardim henüz yok — kabul ölçütündeki sözleşme, kart
// §1a AYNEN). Kurulum emsali tests/ui/layout.test.tsx'teki Topbar mock kalıbı
// (hook mock'ları + createMemoryRouter) — Topbar burada AppShell'siz, DOĞRUDAN
// render edilir (NotificationBell/QuickActions'ın gerektirdiği hook'lar AYNI
// dosyadaki mock iskeletiyle sahtelenir).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ProfileResult } from '../../src/features/auth/hooks/use-profile';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import { cn } from '../../src/lib/cn';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// layout.test.tsx'teki AYNI kalıp — Topbar/NotificationBell useLocations()
// tüketiyor (kampüs seçicisinin render kapısı).
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
vi.mock('../../src/components/layout/use-shift-counts', () => ({ useShiftCounts: vi.fn() }));
// NotificationBell'in get_pending_counts sorgusu — layout.test.tsx'teki AYNI gerekçe.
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
import { Topbar } from '../../src/components/layout/topbar';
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

function profileValue(partial: Partial<ProfileResult> = {}): ProfileResult {
  return { fullName: 'Ayşe Yılmaz', status: 'ready', ...partial };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: FAKE_SESSION });
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedUseProfile.mockReturnValue(profileValue());
  mockedUseShiftCounts.mockReturnValue({ data: undefined } as ReturnType<typeof useShiftCounts>);
  mockedFetchPendingCounts.mockResolvedValue({});
});

function renderTopbar(initialPath: string, ek?: { onAramaAc?: () => void }) {
  const router = createMemoryRouter(
    [{ path: '*', element: <Topbar gizli={false} degistir={() => {}} onAramaAc={ek?.onAramaAc} /> }],
    { initialEntries: [initialPath] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Topbar — "Bu ekranda yardım" düğmesi (G96-D2)', () => {
  it('/children yolunda görünür; href kodlanmış tam yolu (/help?ekran=%2Fchildren) taşır', async () => {
    renderTopbar('/children');
    const link = await screen.findByRole('link', { name: 'Bu ekranda yardım' });
    expect(link).toHaveAttribute('href', '/help?ekran=%2Fchildren');
  });

  it('/help yolunda HİÇ render edilmez', async () => {
    renderTopbar('/help');
    await screen.findByRole('banner');
    expect(screen.queryByRole('link', { name: 'Bu ekranda yardım' })).not.toBeInTheDocument();
  });

  it('sorgu dizeli yolda (/health?sekme=ilac) ekran değeri kodlanmış tam yolu (yol+arama) taşır', async () => {
    renderTopbar('/health?sekme=ilac');
    const link = await screen.findByRole('link', { name: 'Bu ekranda yardım' });
    expect(link).toHaveAttribute(
      'href',
      '/help?ekran=%2Fhealth%3Fsekme%3Dilac',
    );
  });
});

// G96-D2c A (kart adım 1b, KIRMIZI-ÖNCE) — 640px (Tailwind `sm`) altında üst
// çubuğun mobil menü/arama/yardım düğmeleri sıkışır (px-2), 640px ve
// üstünde AYNEN kalır (sm:px-4). jsdom gerçek düzen ÖLÇMEZ (media query
// uygulanmaz) — bu yüzden bekçi TOKEN bazlı sınıf kontrolü yapar: alt dize
// eşleşmesi (`toMatch(/px-4/)`) KULLANILMAZ çünkü 'sm:px-4' içinde 'px-4'
// alt dizesi geçer (tests/ui/button.test.tsx'teki `\b` sınırlı `pointer-coarse:px-4` emsali de ':'
// yüzünden güvenilmez).
describe('Topbar — dar telefonda sıkıştırma (G96-D2c)', () => {
  it('twMerge px-4 tabanını px-2 sm:px-4 ile doğru değiştirir (kanıt — üretim kodu bu sözleşmeye dayanır)', () => {
    // Button size="md" temel sınıfı "h-11 px-4 text-body" üretir (button.tsx);
    // topbar.tsx bu tabana className="…px-2 sm:px-4" ekler. twMerge'ün
    // öneksiz px-4'ü düşürüp öneksiz px-2'yi ve `sm:` önekli px-4'ü
    // KORUDUĞUNU (farklı modifier = farklı çakışma grubu) burada doğruluyoruz.
    const sonuc = cn('h-11 px-4 text-body', 'px-2 sm:px-4');
    const siniflar = sonuc.split(/\s+/);
    expect(siniflar).toContain('px-2');
    expect(siniflar).toContain('sm:px-4');
    expect(siniflar).not.toContain('px-4');
  });

  it('yardım bağlantısı 640px altında px-2, 640px ve üstünde px-4 taşır (öneksiz px-4 yok)', async () => {
    renderTopbar('/children');
    const link = await screen.findByRole('link', { name: LAYOUT_METIN.yardim.dugmeAria });
    const siniflar = link.className.split(/\s+/);
    expect(siniflar).toContain('px-2');
    expect(siniflar).toContain('sm:px-4');
    expect(siniflar).not.toContain('px-4');
  });

  it('arama düğmesi 640px altında px-2, 640px ve üstünde px-4 taşır (öneksiz px-4 yok)', async () => {
    renderTopbar('/children', { onAramaAc: () => {} });
    const dugme = await screen.findByRole('button', { name: LAYOUT_METIN.arama.dugmeAria });
    const siniflar = dugme.className.split(/\s+/);
    expect(siniflar).toContain('px-2');
    expect(siniflar).toContain('sm:px-4');
    expect(siniflar).not.toContain('px-4');
  });

  it('mobil menü düğmesi 640px altında px-2, 640px ve üstünde px-4 taşır (öneksiz px-4 yok)', async () => {
    // gizli={false} → masaüstü menü düğmesinin erişilebilir adı
    // LAYOUT_METIN.menu.kapat'tır ("Menüyü kapat"); LAYOUT_METIN.menu.ac
    // ("Menüyü aç") adı burada TEKTİR (mobil Sheet düğmesi).
    renderTopbar('/children');
    const dugme = await screen.findByRole('button', { name: LAYOUT_METIN.menu.ac });
    const siniflar = dugme.className.split(/\s+/);
    expect(siniflar).toContain('px-2');
    expect(siniflar).toContain('sm:px-4');
    expect(siniflar).not.toContain('px-4');
  });
});

// G101 — üst panel düğme görünürlüğü. Okul üst çubuğunun ikon düğmeleri
// `ghost` idi: kenarlıksız/zeminsiz olduğundan beyaz zeminde SINIRI
// algılanmıyordu. Artık `secondary` (çerçeveli: `border-natural-border-strong`,
// iki temada ≥ 3:1 — kontrast.test.ts G101); "+ Yeni" ise `primary` (dolu
// yeşil). jsdom stil ölçmez — bekçi, token bazlı TAM sınıf eşleşmesi yapar
// (`border-natural-border`, `border-natural-border-strong`un ön ekidir:
// alt dize eşleşmesi yanıltır).
describe('G101 — üst panel düğmeleri çerçeveli (secondary)', () => {
  const CERCEVELI = /(^|\s)border-natural-border-strong(\s|$)/;
  const DOLU_YESIL = /(^|\s)bg-natural-sage(\s|$)/;

  it('mobil menü, masaüstü menü, arama, yardım, zil ve profil düğmeleri natural-border-strong kenarlığı taşır', async () => {
    renderTopbar('/children', { onAramaAc: () => {} });
    // gizli={false} → masaüstü menü düğmesinin adı menu.kapat, mobil Sheet
    // düğmesinin adı menu.ac (ikisi de TEK). İlk sorgu findBy: RouterProvider'ın
    // ilk boyaması asenkron (dosyadaki kalıp).
    const mobilMenu = await screen.findByRole('button', { name: LAYOUT_METIN.menu.ac });
    const masaustuMenu = screen.getByRole('button', { name: LAYOUT_METIN.menu.kapat });
    const arama = screen.getByRole('button', { name: LAYOUT_METIN.arama.dugmeAria });
    const yardim = screen.getByRole('link', { name: LAYOUT_METIN.yardim.dugmeAria });
    const zil = screen.getByRole('button', { name: LAYOUT_METIN.bildirim.zilAria });
    const profil = screen.getByRole('button', { name: 'Ayşe Yılmaz' });
    for (const dugme of [mobilMenu, masaustuMenu, arama, yardim, zil, profil]) {
      expect(dugme.className).toMatch(CERCEVELI);
    }
  });

  it('"+ Yeni" düğmesi dolu yeşil (primary) — çerçeveli secondary DEĞİL', async () => {
    renderTopbar('/children');
    const yeni = await screen.findByRole('button', { name: LAYOUT_METIN.hizliEylem.baslik });
    expect(yeni.className).toMatch(DOLU_YESIL);
    expect(yeni.className).not.toMatch(CERCEVELI);
  });
});

// G113 T2 (K-G113-13 (a)) ve K-G113-14 — üst çubuk sol blok paylaşımı ve mobil kampüs adı. 1280 px'te uzun
// okul adı ve sayfa adı eziliyordu (iki kampüslü okulda okul adı tek harfe iniyordu); 375 px'te aktif kampüs
// hiçbir yerde görünmüyordu. Kural: sayfa adı 1280 px (xl) ve üstünde her okulda kırpılmaz; 2+ kampüslü
// okulda Sabah / Öğle sayaçları 1536 px (2xl) altında gizlenerek sol bloğa yer açar (K-G113-14), tek
// kampüste sayaçlar 1024 px'ten itibaren görünür. Okul adı sol bloğun TEK daralan öğesi kalır (taban
// genişlik yok); 640 px altında kırıntıda seçili kampüs adı görünür. jsdom genişlik ÖLÇMEZ: bekçi TAM sınıf
// token'ıdır (alt dize eşleşmesi yanıltır: xl:shrink-0, 2xl:shrink-0'ın alt dizesidir). Görünüm doğrulaması
// 1024 / 1280 / 1366 / 1536 ve 375 genişliklerinde tarayıcıda yapılır (Fable).
describe('Topbar — K-G113-13 (a) sol blok paylaşımı ve mobil kampüs adı', () => {
  const siniflar = (oge: Element) => oge.className.split(/\s+/);
  const tekKampus = locationValue().locations[0]!;

  function ikiKampus(partial: Partial<LocationContextValue> = {}): LocationContextValue {
    return locationValue({
      locations: [tekKampus, { ...tekKampus, id: 'loc-2', name: 'Çayyolu' }],
      activeLocationId: 'loc-2',
      canSelectAll: true,
      ...partial,
    });
  }

  // Mobil kampüs adı, `sm:hidden` sınıflı ve kampüs adını taşıyan span'dır (kampüs seçicinin değeri de
  // aynı metni taşıyabilir; bu yüzden sınıf süzgeci şart).
  function mobilKampusAdlari(banner: HTMLElement): HTMLElement[] {
    return Array.from(banner.querySelectorAll<HTMLElement>('span')).filter(
      (oge) => siniflar(oge).includes('sm:hidden') && ['Merkez', 'Çayyolu'].includes(oge.textContent ?? ''),
    );
  }

  // Sabah / Öğle sayaçlarının sarmalayıcısı: "Sabah" etiketini taşıyan span'ın üst öğesi (üst çubuk sağ
  // bloğundaki `hidden … flex` div'i). Sayaçlar veri gelince çizilir; bu yüzden ilgili testler
  // useShiftCounts'u veriyle kurar (beforeEach varsayılanı veri vermez).
  function sayacSarmalayicisi(banner: HTMLElement): HTMLElement {
    const sarmalayici = within(banner).getByText(LAYOUT_METIN.sayac.sabah).closest('span')?.parentElement;
    if (!sarmalayici) throw new Error('Sabah / Öğle sayaç sarmalayıcısı bulunamadı');
    return sarmalayici;
  }

  it('tek kampüs: sayfa adı xl:shrink-0 taşır (2xl:shrink-0 değil); sayaç sarmalayıcısı lg:flex taşır (2xl:flex değil); okul adı min-w-0 + truncate taşır, taban genişlik taşımaz', async () => {
    mockedUseShiftCounts.mockReturnValue({ data: { sabah: 2, ogle: 1 } } as ReturnType<typeof useShiftCounts>);
    renderTopbar('/children');
    const banner = await screen.findByRole('banner');
    const sayfaAdi = within(banner).getByText('Öğrenciler');
    expect(siniflar(sayfaAdi)).toContain('xl:shrink-0');
    expect(siniflar(sayfaAdi)).not.toContain('2xl:shrink-0');

    // Tek kampüste sayaçlar 1024 px'ten itibaren görünür: 1536 px kısıtı yalnız 2+ kampüslü okula uygulanır.
    const sayaclar = sayacSarmalayicisi(banner);
    expect(siniflar(sayaclar)).toContain('lg:flex');
    expect(siniflar(sayaclar)).not.toContain('2xl:flex');

    const okulAdi = within(banner).getByText('Yıldız Anaokulu');
    expect(siniflar(okulAdi)).toContain('min-w-0');
    expect(siniflar(okulAdi)).toContain('truncate');
    // min-w-24 dahil hiçbir min-w tabanı yok: kısa okul adlarında sayfa adının yanında boşluk doğurur.
    expect(siniflar(okulAdi).filter((sinif) => /^(?:[a-z0-9]+:)?min-w-/.test(sinif) && sinif !== 'min-w-0')).toEqual([]);
  });

  it('iki kampüs: sayfa adı xl:shrink-0 taşır (2xl:shrink-0 değil); sayaç sarmalayıcısı 2xl:flex taşır (lg:flex değil); 640 altı kampüs adı span\'ı (sm:hidden) seçili kampüsle VAR', async () => {
    mockedUseShiftCounts.mockReturnValue({ data: { sabah: 2, ogle: 1 } } as ReturnType<typeof useShiftCounts>);
    mockedUseLocations.mockReturnValue(ikiKampus());
    renderTopbar('/children');
    const banner = await screen.findByRole('banner');
    const sayfaAdi = within(banner).getByText('Öğrenciler');
    // 2+ kampüste de sayfa adı 1280 px'ten itibaren kırpılmaz: yeri, sayaçların 1536 px altında gizlenmesi açar.
    expect(siniflar(sayfaAdi)).toContain('xl:shrink-0');
    expect(siniflar(sayfaAdi)).not.toContain('2xl:shrink-0');

    const sayaclar = sayacSarmalayicisi(banner);
    expect(siniflar(sayaclar)).toContain('2xl:flex');
    expect(siniflar(sayaclar)).not.toContain('lg:flex');

    // Seçici tembel yüklenir; yüklendikten sonra değeri de aynı kampüs adını taşır — sınıf süzgeci
    // mobil span'ı o kopya metinden ayırır (bu yüzden seçici beklenir).
    await screen.findByRole('combobox', { name: LOCATIONS_METIN.secici.etiket });
    const mobil = mobilKampusAdlari(banner);
    expect(mobil).toHaveLength(1);
    expect(mobil[0]).toHaveAttribute('title', 'Çayyolu');
    for (const sinif of ['min-w-0', 'truncate']) expect(siniflar(mobil[0]!)).toContain(sinif);
  });

  it('iki kampüs ama "Tüm kampüsler" seçiliyken kampüs adı span\'ı YOK (uydurma ad yazılmaz)', async () => {
    mockedUseLocations.mockReturnValue(ikiKampus({ activeLocationId: 'all' }));
    renderTopbar('/children');
    await screen.findByRole('combobox', { name: LOCATIONS_METIN.secici.etiket });
    expect(mobilKampusAdlari(screen.getByRole('banner'))).toEqual([]);
  });

  it('tek kampüslü okulda kampüs adı span\'ı YOK', async () => {
    renderTopbar('/children');
    const banner = await screen.findByRole('banner');
    expect(within(banner).getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(mobilKampusAdlari(banner)).toEqual([]);
  });

  it('kampüs seçici tetiği h-11 taşır (44 px hedef), h-9 taşımaz', async () => {
    mockedUseLocations.mockReturnValue(ikiKampus());
    renderTopbar('/children');
    const tetik = await screen.findByRole('combobox', { name: LOCATIONS_METIN.secici.etiket });
    expect(siniflar(tetik)).toContain('h-11');
    expect(siniflar(tetik)).not.toContain('h-9');
  });
});
