// apps/web/tests/features/settings-shell.test.tsx — G55 Dalga 2
// SettingsShell kabuğu: breadcrumb (konum-cubugu) + iki şerit (grup-seridi,
// sayfa-seridi) + arama + hash-kaydırma effect'i. Mock kalıbı:
// tests/routes/settings-bulletins.test.tsx'teki dosya başı mock kalıbı BİREBİR (useOrganization
// mock'u + membership/orgValue yardımcıları). Kabuk sorgu atmadığı için
// QueryClientProvider GEREKMEZ.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// Y4-8 (F10) — kabuk kampüs sayısını `useLocations().locations.length`ten okur; varsayılan iki kampüs.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations, type LocationContextValue } from '../../src/hooks/use-locations';
import { SettingsShell } from '../../src/features/settings/components/settings-shell';
import { KatlanirBolum } from '../../src/components/ui/katlanir-bolum';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { sayfaKonumMetni } from '../../src/features/settings/ayar-gruplari';
// G67-D2 (Sonnet-B) — sayfa sayısı ELLE yazılmaz, AYAR_ROTALARI'ndan türetilir:
// 'okul' grubuna yeni bir sayfa eklendiğinde bu test KENDİLİĞİNDEN doğru kalır.
import { AYAR_ROTALARI } from '../../src/features/settings/ayar-rotalari';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);

function kampusleriKur(sayi: number) {
  const locations = Array.from({ length: sayi }, (_, i) => ({ id: `k${i + 1}` })) as unknown as LocationContextValue['locations'];
  mockedUseLocations.mockReturnValue({
    status: 'ready',
    locations,
    activeLocationId: 'all',
    canSelectAll: sayi > 1,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  });
}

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

const SETTINGS_PATHS = [
  '/settings/okul/bilgiler',
  '/settings/okul/kampusler',
  '/settings/kayit/evrak',
  '/settings/isleyis/gunluk-akis',
  '/settings/hesabim',
] as const;

function baseRoutes(overrides: Partial<Record<string, ReactNode>> = {}): RouteObject[] {
  return SETTINGS_PATHS.map((path) => ({
    path,
    element: <SettingsShell>{overrides[path] ?? <p>İçerik</p>}</SettingsShell>,
  }));
}

function renderShell(
  initialPath: string,
  role: Membership['role'] = 'owner',
  overrides: Partial<Record<string, ReactNode>> = {},
) {
  mockedUseOrganization.mockReturnValue(
    orgValue({ organization: membership(role), memberships: [membership(role)] }),
  );
  const router = createMemoryRouter(baseRoutes(overrides), { initialEntries: [initialPath] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  kampusleriKur(2);
});

// Y4-8 (F10) — tek kampüste "Kampüsler" sayfa şeridinde ve ayar içi aramada listelenmez; rota adresle açılır.
describe('SettingsShell — Kampüsler yalnız çok kampüste (Y4-8 F10)', () => {
  it('tek kampüste /settings/okul/bilgiler sayfa şeridinde Kampüsler yok; "kampüs" araması Kampüsler sonucunu vermez', async () => {
    kampusleriKur(1);
    const user = userEvent.setup();
    renderShell('/settings/okul/bilgiler', 'owner');

    const sayfaSeridi = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.sayfaSeridi });
    expect(within(sayfaSeridi).getAllByRole('link')).toHaveLength(
      AYAR_ROTALARI.filter((r) => r.grup === 'okul').length - 1,
    );
    expect(
      within(sayfaSeridi).queryByRole('link', { name: SETTINGS_METIN.gruplar.okul.sayfalar.kampusler.ad }),
    ).toBeNull();

    await user.type(screen.getByLabelText(SETTINGS_METIN.arama.etiket), 'kampüs');
    expect(screen.queryByRole('button', { name: /^Kampüs listesi/ })).toBeNull();
  });

  it('tek kampüste /settings/okul/kampusler adresle açılır (rota korunur)', () => {
    kampusleriKur(1);
    renderShell('/settings/okul/kampusler', 'owner');
    expect(screen.getByText('İçerik')).toBeInTheDocument();
  });
});

describe('SettingsShell — konum çubuğu ve H1', () => {
  it('owner /settings/okul/kampusler: H1 = "Okul"; breadcrumb Ayarlar linki href=/settings, aria-current=page öğesi "Okul"', () => {
    renderShell('/settings/okul/kampusler', 'owner');

    expect(screen.getByRole('heading', { level: 1, name: SETTINGS_METIN.gruplar.okul.ad })).toBeInTheDocument();

    const konum = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.konum });
    const anaLink = within(konum).getByRole('link', { name: SETTINGS_METIN.baslik });
    expect(anaLink).toHaveAttribute('href', '/settings');
    const aktifOge = konum.querySelector('[aria-current="page"]');
    expect(aktifOge).toHaveTextContent('Okul');
  });
});

describe('SettingsShell — grup şeridi', () => {
  it('owner: 4 link, "Okul" aktif, sarmalayıcı hidden md:block', () => {
    renderShell('/settings/okul/kampusler', 'owner');

    const grupSeridi = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.grupSeridi });
    const linkler = within(grupSeridi).getAllByRole('link');
    expect(linkler).toHaveLength(4);

    const okulLink = within(grupSeridi).getByRole('link', { name: SETTINGS_METIN.gruplar.okul.ad });
    expect(okulLink).toHaveAttribute('aria-current', 'page');

    const sarmalayici = grupSeridi.parentElement as HTMLElement;
    expect(sarmalayici.className).toContain('hidden');
    expect(sarmalayici.className).toContain('md:block');
  });

  // Y5-5b (2026-12-08) — rol süzgeci kalktı; eski "teacher: tek link" testi tek sayfalı grubun davranışına
  // çevrildi.
  it('owner /settings/hesabim: grup şeridinde 4 link, "Hesabım" aktif; tek sayfalı grupta sayfa şeridi HİÇ render edilmez', () => {
    renderShell('/settings/hesabim', 'owner');

    const grupSeridi = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.grupSeridi });
    expect(within(grupSeridi).getAllByRole('link')).toHaveLength(4);
    expect(within(grupSeridi).getByRole('link', { name: SETTINGS_METIN.gruplar.hesabim.ad })).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(
      screen.queryByRole('navigation', { name: SETTINGS_METIN.kabuk.sayfaSeridi }),
    ).not.toBeInTheDocument();
  });
});

describe('SettingsShell — sayfa şeridi (grup içi)', () => {
  it('owner /settings/okul/kampusler: okul grubunun her sayfası bir link, "Kampüsler" aktif', () => {
    renderShell('/settings/okul/kampusler', 'owner');

    const sayfaSeridi = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.sayfaSeridi });
    const linkler = within(sayfaSeridi).getAllByRole('link');
    // G67-D2 — 'Eğitim Yılı' eklendi (Dalga C); sayı AYAR_ROTALARI'ndan türetilir.
    expect(linkler).toHaveLength(AYAR_ROTALARI.filter((r) => r.grup === 'okul').length);

    const kampuslerLink = within(sayfaSeridi).getByRole('link', {
      name: SETTINGS_METIN.gruplar.okul.sayfalar.kampusler.ad,
    });
    expect(kampuslerLink).toHaveAttribute('aria-current', 'page');
  });
});

describe('SettingsShell — arama', () => {
  it('"kampüs" yazınca sonuç satırında "Okul › Kampüsler" konumu görünür; tıklanınca hedef rotaya #çıpa ile gidilir', async () => {
    const user = userEvent.setup();
    const router = renderShell('/settings/okul/kampusler', 'owner');

    const kutu = screen.getByLabelText(SETTINGS_METIN.arama.etiket);
    await user.type(kutu, 'kampüs');

    const beklenenKonum = sayfaKonumMetni('okul/kampusler');
    expect(screen.getAllByText(beklenenKonum).length).toBeGreaterThan(0);

    const sonucDugmesi = screen.getByRole('button', { name: /^Kampüs listesi/ });
    await user.click(sonucDugmesi);

    expect(router.state.location.pathname + router.state.location.hash).toBe(
      '/settings/okul/kampusler#ayar-kampus-liste',
    );
  });
});

describe('SettingsShell — hash effect (kaydırma + odak)', () => {
  it('#çıpa hedefi DOM\'da varsa scrollIntoView çağrılır, hedef tabindex=-1 alır ve odaklanır', async () => {
    vi.useFakeTimers();
    const scrollMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollMock;

    renderShell('/settings/okul/bilgiler#ayar-x', 'owner', {
      '/settings/okul/bilgiler': (
        <div>
          <div id="ayar-x">Hedef</div>
        </div>
      ),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    const hedef = document.getElementById('ayar-x');
    expect(scrollMock).toHaveBeenCalled();
    expect(hedef).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(hedef);

    vi.useRealTimers();
  });

  // G55 Dalga 3 (Görev 3.2) — hedef katlı bir KatlanirBolum'un KENDİSİYSE:
  // ilk 200 ms'lik tikte kapalı düğme click() alır (açılır), kaydırma
  // SONRAKİ tike bırakılır (React state güncellemesi asenkron).
  it('hedef katlı bölümün kendisiyse: 200 ms sonra aria-expanded=true, 400 ms sonra scrollIntoView çağrılır', async () => {
    vi.useFakeTimers();
    const scrollMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollMock;

    renderShell('/settings/okul/bilgiler#ayar-k', 'owner', {
      '/settings/okul/bilgiler': (
        <KatlanirBolum id="ayar-k" baslik="Katlı Bölüm">
          <p>İçerik</p>
        </KatlanirBolum>
      ),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    const dugme = screen.getByRole('button', { name: /Katlı Bölüm/ });
    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(scrollMock).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(scrollMock).toHaveBeenCalled();

    vi.useRealTimers();
  });

  // (b) hedef katlı bölümün İÇİNDEKİ bir alt öğe — aynı açma davranışı,
  // ARDINDAN hedefe (iç öğeye, bölümün kendisine DEĞİL) tabindex+odak verilir.
  it('hedef katlı bölümün İÇİNDE ise: aynı açma davranışı + hedefte tabindex=-1 ve odak', async () => {
    vi.useFakeTimers();
    const scrollMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollMock;

    renderShell('/settings/okul/bilgiler#ayar-ic', 'owner', {
      '/settings/okul/bilgiler': (
        <KatlanirBolum id="ayar-k2" baslik="Katlı Bölüm 2">
          <div id="ayar-ic">İç hedef</div>
        </KatlanirBolum>
      ),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    const dugme = screen.getByRole('button', { name: /Katlı Bölüm 2/ });
    expect(dugme).toHaveAttribute('aria-expanded', 'true');
    expect(scrollMock).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    const hedef = document.getElementById('ayar-ic');
    expect(scrollMock).toHaveBeenCalled();
    expect(hedef).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(hedef);

    vi.useRealTimers();
  });
});
