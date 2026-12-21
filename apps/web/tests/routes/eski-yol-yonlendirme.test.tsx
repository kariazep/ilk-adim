// apps/web/tests/routes/eski-yol-yonlendirme.test.tsx
// G113 Dalga 1 · T10 — eski adreslerin kalıcı yönlendirme bekçisi: 29 çift. Yer imleri, paylaşılmış
// bağlantılar ve e-posta bağlantıları boşa düşmesin diye eski adresler yeni adrese yönlendirilir
// (docs/route-redirects.md tablosu):
//   - eskiRotaYonlendirmeleri('herkes')   1 çift   (/settings/profile → /settings/hesabim)
//   - eskiRotaYonlendirmeleri('personel') 7 çift   (7 ayar sayfası)
//   - grupKokleri()                       3 çift   (/settings/<grup> → grupIlkRotasi hedefi)
//   - yedi literal yönlendirme            7 çift   (/assistant, /reminders/rules, /fees/receipts,
//                                                   Y4-9a'da kalkan /messages ve /portal/parent,
//                                                   Y4-9c'de kalkan /settings/members ve Hesaplar
//                                                   sayfası)
//   - Öğretmen Odası yönlendirmesi        9 çift   (/portal/teacher ve `?sekme=` değerleri, Y4-6 F2)
//   - veli portalı alt adresleri          2 çift   (`/portal/parent/*` tek joker öğesi, Y4-9a F3)
// Toplam 29 (Y7-7, K-Y7-29: giriş ekranı kalktı — eski davet adresinin yönlendirmesi de düştü, adres artık
// "Sayfa bulunamadı" ekranına düşer: 30 → 29). Önceki sayım: 30 (Y4-9c: Hesaplar ve Davetler sayfası ile davet kabul ekranı kalktı — /settings/members
// üretilen çiftlerden literal çifte geçti, eski sayfa adresi → /settings ve eski davet adresi → giriş
// ekranı eklendi: 28 → 30). Önceki sayım: 28 (Y4-9a: veli portalı ve Mesajlar ekranı kalktı — /messages →
// /meeting-notes, /portal/parent ve altındaki her adres → /: 24 → 28). Daha önce: 24 (Y4-6: Öğretmen Odası sayfası
// kalktı, OgretmenOdasiYonlendirmesi'nin 9 çifti eklendi: 15 → 24). Daha önce: 15 (Y2-1: abonelik planı sayfası söküldü, çifti düştü: 19 → 18; Y2-5a: destek grubu tek
// sayfalı oldu, grup kökü yönlendirmesi düştü: 18 → 17; Y3-2b: Destek sayfası ve alt rotası
// söküldü, iki çifti düştü: 17 → 15; Y3-3: Ön Kayıt sayfası söküldü, çifti düştü: 15 → 14; Y4-4:
// Dekont Onayları sekmesi kalktı, /fees/receipts → /fees literal yönlendirmesi eklendi: 14 → 15).
// Üç yönlü ölçüm:
//   (a) router.tsx KAYNAK METİN olarak okunur, çalıştırılmaz: her üretici çağrısı ya da literal
//       yönlendirme öğesi kaynakta TAM BİR kez geçer; üretilen çiftlerin eski adresi kaynakta elle
//       yazılmış DİZE olarak YOKTUR (veriden üretilir — ayar-rotalari-bekci.test.ts ile aynı ilke).
//       Bu ölçüm YALNIZ o on iki dizeye dayanır (Y4-6: Öğretmen Odası öğesi; Y4-9a: üç veli portalı /
//       Mesajlar öğesi; Y4-9c: üç Hesaplar / davet öğesi eklendi; Y7-7: davet öğesi kalktı); router.tsx'in geri kalan biçimine
//       (sarmalayıcılar, tembel yükleme, router kurucusu) dayanmaz: kabuk altyapısı ayrı kartta değişir.
//   (b) Her çift, router.tsx'in kullandığı GERÇEK bileşenle (EskiRotaYonlendirmesi,
//       GrupYonlendirmesi, Navigate, OgretmenOdasiYonlendirmesi) createMemoryRouter içinde çalıştırılır: eski adresten girilir,
//       varış adresi ölçülür.
//   (c) EskiRotaYonlendirmesi search + hash korur ve alt rota parametresini taşır;
//       GrupYonlendirmesi grubun katalogdaki ilk sayfasına gider (Y5-5b, 2026-12-08: izin süzgeci ve
//       "erişilebilir sayfa yoksa /settings" dalı kalktı).
// Ek ölçüm (Y4-9c F1): iki Hesaplar yönlendirmesi router.tsx'in GERÇEK `routes` dizisiyle, kapı zincirinin
// içinden (kurucu oturumu) çalıştırılır; Y7-7'den beri eski davet adresi "Sayfa bulunamadı" ekranına düşer.
import type { ReactElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, Navigate, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  eskiRotaYonlendirmeleri,
  grupIlkRotasi,
  grupKokleri,
  grupRotasi,
  sayfaRotasi,
  type GrupSlug,
} from '../../src/features/settings/ayar-rotalari';
import { EskiRotaYonlendirmesi } from '../../src/routes/settings/eski-rota-yonlendirmesi';
import { GrupYonlendirmesi } from '../../src/routes/settings/grup-yonlendirmesi';
import {
  OGRETMEN_ODASI_YONLENDIRMELERI,
  OgretmenOdasiYonlendirmesi,
} from '../../src/routes/portal/ogretmen-odasi-yonlendirmesi';
import { useSession, type SessionContextValue } from '../../src/hooks/use-session';
import { useOrganization, type Membership } from '../../src/hooks/use-organization';
import { routes } from '../../src/routes/router';

// Y4-9c (F1) — gerçek `routes` dizisini çalıştıran ölçüm için: oturum ve üyelik sahte; kapı zincirinin
// dışındaki ağır parçalar yer tutucuya iner (guards.test.tsx'teki "uygulama yönlendiricisi" kalıbı).
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/lib/supabase', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock('../../src/components/layout/app-shell', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router');
  return { AppShell: () => createElement(Outlet) };
});
vi.mock('../../src/routes/settings/index', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('p', null, 'ayarlar ana sayfası') };
});
vi.mock('../../src/routes/dashboard', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('p', null, 'genel durum sayfası') };
});
const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);

const ROUTER_KAYNAKLARI = import.meta.glob('../../src/routes/router.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const ROUTER = Object.values(ROUTER_KAYNAKLARI)[0] ?? '';

/** Kaynakta `dize`nin kaç kez geçtiği (örtüşmeyen eşleşmeler). Boş dize 0 sayılır. */
function tamSayisi(kaynak: string, dize: string): number {
  if (dize === '') return 0;
  return kaynak.split(dize).length - 1;
}

// router.tsx'te üretici çağrısı olarak TAM BİR kez geçmesi gereken üç dize ve elle yazılan yedi
// literal yönlendirme öğesinin TAM dizesi. Biçim değişirse (örneğin üretici çağrısı yeniden
// adlandırılırsa) bu bekçi bilinçli olarak kırılır.
const URETICI = {
  herkes: "...eskiRotaYonlendirmeleri('herkes').map(",
  personel: "...eskiRotaYonlendirmeleri('personel').map(",
  grup: '...grupKokleri().map(',
} as const;

const LITERAL_YONLENDIRMELER = [
  {
    eski: '/reminders/rules',
    yeni: '/reminders/manual',
    oge: `{ path: '/reminders/rules', element: <Navigate to="/reminders/manual" replace /> }`,
  },
  {
    eski: '/assistant',
    yeni: '/help',
    oge: `{ path: '/assistant', element: <Navigate to="/help" replace /> }`,
  },
  {
    eski: '/fees/receipts',
    yeni: '/fees',
    oge: `{ path: '/fees/receipts', element: <Navigate to="/fees" replace /> }`,
  },
  // Y4-9a (F3) — Mesajlar ekranı kalktı; karşılığı Görüşme Notları.
  {
    eski: '/messages',
    yeni: '/meeting-notes',
    oge: `{ path: '/messages', element: <Navigate to="/meeting-notes" replace /> }`,
  },
  // Y4-9a (F3) — veli portalı kalktı; kökü Genel Durum'a yönlenir.
  {
    eski: '/portal/parent',
    yeni: '/',
    oge: `{ path: '/portal/parent', element: <Navigate to="/" replace /> }`,
  },
  // Y4-9c (F1) — Hesaplar ve Davetler sayfası kalktı; iki eski adresi Ayarlar ana sayfasına yönlenir.
  {
    eski: '/settings/okul/hesaplar',
    yeni: '/settings',
    oge: `{ path: '/settings/okul/hesaplar', element: <Navigate to="/settings" replace /> }`,
  },
  {
    eski: '/settings/members',
    yeni: '/settings',
    oge: `{ path: '/settings/members', element: <Navigate to="/settings" replace /> }`,
  },
] as const;

// Y4-9a (F3) — veli portalının her alt adresi (bilinen ya da bilinmeyen) tek joker öğesiyle `/`e yönlenir.
const VELI_PORTALI_DESENI = '/portal/parent/*';
const VELI_PORTALI_OGESI = `{ path: '${VELI_PORTALI_DESENI}', element: <Navigate to="/" replace /> }`;
const VELI_PORTALI_ALT_ADRESLERI = [
  { eski: '/portal/parent/odemeler', yeni: '/' },
  { eski: '/portal/parent/yok', yeni: '/' },
] as const;

// Y4-6 (F2) — Öğretmen Odası tablosu birebir. Tek rota öğesi (`/portal/teacher`) `sekme`
// parametresine göre yönlenir; tabloda olmayan değerler Genel Durum'a (`/`) düşer.
const OGRETMEN_ODASI_OGESI = `{ path: '/portal/teacher', element: <OgretmenOdasiYonlendirmesi /> }`;
const OGRETMEN_ODASI_TABLOSU = [
  { eski: '/portal/teacher?sekme=gunluk-akis', yeni: '/daily-flow' },
  { eski: '/portal/teacher?sekme=galeri', yeni: '/gallery' },
  { eski: '/portal/teacher?sekme=ilac', yeni: '/health?sekme=ilac' },
  { eski: '/portal/teacher?sekme=yoklama', yeni: '/attendance' },
  { eski: '/portal/teacher', yeni: '/' },
  { eski: '/portal/teacher?sekme=mesajlar', yeni: '/' },
  { eski: '/portal/teacher?sekme=gelisim', yeni: '/' },
  { eski: '/portal/teacher?sekme=taslaklar', yeni: '/' },
  { eski: '/portal/teacher?sekme=bilinmeyen-deger', yeni: '/' },
] as const;

// Grup kökü yönlendirmesinin varışı grubun katalogdaki ilk sayfasıdır (Y5-5b, 2026-12-08: rol ve izin
// süzgeci kalktı).
type YonlendirmeSatiri =
  | {
      tur: 'herkes' | 'personel' | 'literal' | 'ogretmen-odasi' | 'veli-portali';
      eski: string;
      yeni: string;
      kaynakDizesi: string;
    }
  | { tur: 'grup'; eski: string; yeni: string; kaynakDizesi: string; grup: GrupSlug };

const TABLO: YonlendirmeSatiri[] = [
  ...eskiRotaYonlendirmeleri('herkes').map(
    ({ eski, yeni }): YonlendirmeSatiri => ({ tur: 'herkes', eski, yeni, kaynakDizesi: URETICI.herkes }),
  ),
  ...eskiRotaYonlendirmeleri('personel').map(
    ({ eski, yeni }): YonlendirmeSatiri => ({ tur: 'personel', eski, yeni, kaynakDizesi: URETICI.personel }),
  ),
  ...grupKokleri().map(
    (grup): YonlendirmeSatiri => ({
      tur: 'grup',
      eski: grupRotasi(grup),
      yeni: grupIlkRotasi(grup),
      kaynakDizesi: URETICI.grup,
      grup,
    }),
  ),
  ...LITERAL_YONLENDIRMELER.map(
    ({ eski, yeni, oge }): YonlendirmeSatiri => ({ tur: 'literal', eski, yeni, kaynakDizesi: oge }),
  ),
  ...OGRETMEN_ODASI_TABLOSU.map(
    ({ eski, yeni }): YonlendirmeSatiri => ({ tur: 'ogretmen-odasi', eski, yeni, kaynakDizesi: OGRETMEN_ODASI_OGESI }),
  ),
  ...VELI_PORTALI_ALT_ADRESLERI.map(
    ({ eski, yeni }): YonlendirmeSatiri => ({ tur: 'veli-portali', eski, yeni, kaynakDizesi: VELI_PORTALI_OGESI }),
  ),
];

/** Adresin yol kısmı (sorgu dizesi olmadan). */
const yolKismi = (adres: string): string => adres.split('?')[0];

const ORNEK_KIMLIK = 'abc';
/** Rota parametresi (`:id`) desenini somut bir adrese çevirir. */
const kimlikle = (yol: string): string => yol.replace(/:id/, ORNEK_KIMLIK);

function yonlendirmeOgesi(satir: YonlendirmeSatiri): ReactElement {
  if (satir.tur === 'grup') return <GrupYonlendirmesi grup={satir.grup} />;
  if (satir.tur === 'literal' || satir.tur === 'veli-portali') return <Navigate to={satir.yeni} replace />;
  if (satir.tur === 'ogretmen-odasi') return <OgretmenOdasiYonlendirmesi />;
  return <EskiRotaYonlendirmesi hedef={satir.yeni} />;
}

/** Eski adresin rota desenine `oge`yi bağlar; her varış adresi tek bir yakalayıcı rotada biter. */
function calistir(oge: ReactElement, rotaDeseni: string, baslangic: string) {
  const router = createMemoryRouter(
    [
      { path: rotaDeseni, element: oge },
      { path: '*', element: <p>varis</p> },
    ],
    { initialEntries: [baslangic] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('eski-yol-yonlendirme — kör-tarama sigortası ve sayaç öz-testi', () => {
  it('router.tsx kaynağı gerçekten bulundu ve okundu', () => {
    expect(Object.keys(ROUTER_KAYNAKLARI)).toHaveLength(1);
    expect(ROUTER.length).toBeGreaterThan(500);
  });

  it('öz-test: sayaç eksik dizeyi 0, tek dizeyi 1, çift dizeyi 2 sayar (kapı boşken yeşil OLMAZ)', () => {
    expect(tamSayisi('abc def', 'xyz')).toBe(0);
    expect(tamSayisi('abc def', 'def')).toBe(1);
    expect(tamSayisi('abc abc def', 'abc')).toBe(2);
    expect(tamSayisi('abc', '')).toBe(0);
  });

  it('sayım: herkes 1, personel 7 (7 ayar sayfası), grup kökü 3, literal 7, Öğretmen Odası 9, veli portalı alt adresi 2, toplam 29', () => {
    expect(eskiRotaYonlendirmeleri('herkes')).toEqual([{ eski: '/settings/profile', yeni: '/settings/hesabim' }]);
    expect(eskiRotaYonlendirmeleri('personel')).toHaveLength(7);
    expect(grupKokleri()).toEqual(['okul', 'kayit', 'isleyis']);
    expect(LITERAL_YONLENDIRMELER).toHaveLength(7);
    expect(OGRETMEN_ODASI_TABLOSU).toHaveLength(9);
    expect(VELI_PORTALI_ALT_ADRESLERI).toHaveLength(2);
    expect(TABLO).toHaveLength(29);
    expect(new Set(TABLO.map((s) => s.eski)).size).toBe(29);
  });

  // Y7-7 (K-Y7-29) — eski davet adresinin yönlendirmesi kaynakta yok.
  it('eski davet adresi router.tsx kaynağında rota yolu olarak geçmez', () => {
    expect(tamSayisi(ROUTER, "path: '/invite/:token'")).toBe(0);
  });

  it('Öğretmen Odası: bileşenin eşleme tablosu F2\'nin dört hedefli satırıyla birebir', () => {
    expect(OGRETMEN_ODASI_YONLENDIRMELERI).toEqual({
      'gunluk-akis': '/daily-flow',
      galeri: '/gallery',
      ilac: '/health?sekme=ilac',
      yoklama: '/attendance',
    });
  });
});

describe('eski-yol-yonlendirme — 29 çift (kaynakta tek kez + gerçek bileşenle varış)', () => {
  it.each(TABLO)('$eski → $yeni', async (satir) => {
    // (a) Üretici çağrısı ya da literal yönlendirme öğesi router.tsx'te TAM BİR kez geçer.
    expect(tamSayisi(ROUTER, satir.kaynakDizesi)).toBe(1);

    // (a) Üretilen çiftlerin eski adresi kaynakta elle yazılmış dize olarak YOK; literal ve
    //     Öğretmen Odası çiftinde eski adresin yolu rota yolu olarak TAM BİR kez geçer; veli portalı
    //     alt adreslerinde joker deseni TAM BİR kez geçer.
    if (satir.tur === 'literal' || satir.tur === 'ogretmen-odasi') {
      expect(tamSayisi(ROUTER, `path: '${yolKismi(satir.eski)}'`)).toBe(1);
    } else if (satir.tur === 'veli-portali') {
      expect(tamSayisi(ROUTER, `path: '${VELI_PORTALI_DESENI}'`)).toBe(1);
    } else {
      for (const tirnak of ["'", '"', '`']) {
        expect(tamSayisi(ROUTER, `${tirnak}${satir.eski}${tirnak}`)).toBe(0);
      }
    }

    // (b) Gerçek bileşen eski adresten yeni adrese gider (alt rota parametresi taşınır).
    const rotaDeseni = satir.tur === 'veli-portali' ? VELI_PORTALI_DESENI : yolKismi(satir.eski);
    const router = calistir(yonlendirmeOgesi(satir), rotaDeseni, kimlikle(satir.eski));
    const [beklenenYol, beklenenArama] = kimlikle(satir.yeni).split('?');
    await waitFor(() => expect(router.state.location.pathname).toBe(beklenenYol));
    expect(router.state.location.search).toBe(beklenenArama ? `?${beklenenArama}` : '');
  });
});

// Y4-9c (F1) — yönlendirmelerin rota ağacındaki YERİ: router.tsx'in gerçek `routes` dizisi çalışır.
// Yer tutucu sayfa metni, varılan adresin gerçekten çizildiğini (boş ya da "bulunamadı" sayfası
// olmadığını) kanıtlar.
describe('eski-yol-yonlendirme — Hesaplar ve davet adresleri uygulama yönlendiricisinde (Y4-9c F1)', () => {
  const KURUCU = {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Okul', logoUrl: null },
  } as Membership;

  function uygulamayiAc(adres: string, durum: 'authenticated' | 'anonymous') {
    mockedUseSession.mockReturnValue({
      status: durum,
      session: durum === 'authenticated' ? ({ user: { id: 'u1' } } as SessionContextValue['session']) : null,
    });
    mockedUseOrganization.mockReturnValue({
      status: 'ready',
      memberships: [KURUCU],
      organization: KURUCU,
      setActiveOrganization: vi.fn(),
      refetch: vi.fn(),
    });
    const router = createMemoryRouter(routes, { initialEntries: [adres] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    return router;
  }

  it.each(['/settings/okul/hesaplar', '/settings/members'])(
    'kurucu oturumuyla %s Ayarlar ana sayfasına varır',
    async (adres) => {
      const router = uygulamayiAc(adres, 'authenticated');
      expect(await screen.findByText('ayarlar ana sayfası')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/settings');
    },
  );

  // Y7-7 (K-Y7-29) — giriş ekranı kalktı: eski davet adresi yönlenmez, "Sayfa bulunamadı" ekranına düşer.
  it.each(['anonymous', 'authenticated'] as const)('%s: /invite/abc "Sayfa bulunamadı" ekranına düşer (yönlenmez)', async (durum) => {
    const router = uygulamayiAc('/invite/abc', durum);
    expect(await screen.findByRole('heading', { level: 1, name: 'Sayfa bulunamadı' })).toBeInTheDocument();
    expect(screen.queryByText('genel durum sayfası')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/invite/abc');
  });
});

describe('eski-yol-yonlendirme — EskiRotaYonlendirmesi birim davranışı', () => {
  it('search ve hash KORUNUR: /settings/privacy?k=1#ayar-saklama → /settings/kayit/kvkk?k=1#ayar-saklama', async () => {
    const cift = eskiRotaYonlendirmeleri('personel').find((c) => c.eski === '/settings/privacy');
    expect(cift).toEqual({ eski: '/settings/privacy', yeni: '/settings/kayit/kvkk' });

    const router = calistir(
      <EskiRotaYonlendirmesi hedef="/settings/kayit/kvkk" />,
      '/settings/privacy',
      '/settings/privacy?k=1#ayar-saklama',
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/kayit/kvkk'));
    expect(router.state.location.search).toBe('?k=1');
    expect(router.state.location.hash).toBe('#ayar-saklama');
  });

  // Alt rota (`:id`) parametresini taşıma davranışı genel sözleşmedir; bugün sözleşmede alt rotalı
  // kayıt yok (Destek sayfası Y3-2b'de söküldü), bu yüzden SENTETİK bir çiftle ölçülür.
  it('alt rota parametresi taşınır: /eski-ornek/abc → /settings/ornek/abc', async () => {
    const router = calistir(
      <EskiRotaYonlendirmesi hedef="/settings/ornek/:id" />,
      '/eski-ornek/:id',
      '/eski-ornek/abc',
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/ornek/abc'));
  });
});

describe('eski-yol-yonlendirme — OgretmenOdasiYonlendirmesi birim davranışı', () => {
  it('replace ile yönlenir: geçmişe kayıt eklemez, geri adımı girişten önceki adrese döner', async () => {
    const router = createMemoryRouter(
      [
        { path: '/portal/teacher', element: <OgretmenOdasiYonlendirmesi /> },
        { path: '*', element: <p>varis</p> },
      ],
      { initialEntries: ['/onceki', '/portal/teacher?sekme=galeri'], initialIndex: 1 },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(router.state.location.pathname).toBe('/gallery'));

    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/onceki'));
  });
});

describe('eski-yol-yonlendirme — GrupYonlendirmesi birim davranışı', () => {
  it.each(grupKokleri())('%s grup kökü grubun ilk sayfasına gider (grupIlkRotasi)', async (grup) => {
    const hedef = grupIlkRotasi(grup);

    const router = calistir(<GrupYonlendirmesi grup={grup} />, grupRotasi(grup), grupRotasi(grup));
    await waitFor(() => expect(router.state.location.pathname).toBe(hedef));
  });

  it('hesabim grubu tek sayfalıdır: kökü sayfanın kendisidir, grup kökü yönlendirmesi üretilmez', () => {
    expect(grupKokleri()).not.toContain('hesabim');
    expect(sayfaRotasi('hesabim/profil').rota).toBe(grupRotasi('hesabim'));
  });
});
