// apps/web/tests/features/ayar-hub.test.tsx — G55 Dalga 2
// /settings hub sayfası (routes/settings/index.tsx → AyarHub). Mock kalıbı:
// tests/routes/settings-bulletins.test.tsx'teki `useOrganization` vi.mock'u + `membership` / `orgValue` BİREBİR.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// Y4-8 (F10) — hub kampüs sayısını `useLocations().locations.length`ten okur; varsayılan iki kampüs.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations, type LocationContextValue } from '../../src/hooks/use-locations';
import SettingsIndexPage from '../../src/routes/settings/index';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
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

function renderHub(role: Membership['role']) {
  mockedUseOrganization.mockReturnValue(
    orgValue({ organization: membership(role), memberships: [membership(role)] }),
  );
  const router = createMemoryRouter(
    [
      { path: '/settings', element: <SettingsIndexPage /> },
      { path: '/settings/hesabim', element: <p>Hesabım Sayfası</p> },
    ],
    { initialEntries: ['/settings'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  kampusleriKur(2);
});

// Y4-8 (F10) — tek kampüste "Kampüsler" satırı hub'da listelenmez; iki kampüste listelenir.
describe('AyarHub — Kampüsler yalnız çok kampüste (Y4-8 F10)', () => {
  it('tek kampüste 9 sayfa linki, Kampüsler yok', () => {
    kampusleriKur(1);
    renderHub('owner');
    const linkler = screen.getAllByRole('link');
    expect(linkler).toHaveLength(AYAR_ROTALARI.length - 1);
    expect(linkler.map((a) => a.getAttribute('href'))).not.toContain('/settings/okul/kampusler');
    expect(screen.getAllByRole('region')).toHaveLength(4);
  });

  it('iki kampüste Kampüsler linki var', () => {
    renderHub('owner');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('/settings/okul/kampusler');
  });
});

describe('AyarHub — owner', () => {
  it('4 grup kartı (role=region, aria-labelledby ile grup h2\'sine bağlı)', () => {
    renderHub('owner');
    const bolgeler = screen.getAllByRole('region');
    expect(bolgeler).toHaveLength(4);
    for (const bolge of bolgeler) {
      const etiketId = bolge.getAttribute('aria-labelledby');
      expect(etiketId).toBeTruthy();
      const baslik = document.getElementById(etiketId as string);
      expect(baslik).not.toBeNull();
      expect(baslik?.tagName).toBe('H2');
    }
  });

  // Y8-3 (G16): Yedekleme sayfası eklendi (8 → 9). Y8-5: Güncelleme sayfası eklendi (9 → 10).
  it('10 sayfa linki, her biri AYAR_ROTALARI sözleşmesindeki rotaya gider', () => {
    renderHub('owner');
    // Sözleşmedeki her sayfanın adı için TEK bir link olmalı; href AYNI sözleşmeden gelir.
    const tumLinkler = screen.getAllByRole('link');
    expect(tumLinkler).toHaveLength(10);
    expect(tumLinkler).toHaveLength(AYAR_ROTALARI.length);
    const hrefler = tumLinkler.map((l) => l.getAttribute('href')).sort();
    const beklenen = AYAR_ROTALARI.map((r) => r.rota).sort();
    expect(hrefler).toEqual(beklenen);
  });
});

describe('AyarHub — admin', () => {
  it('"KVKK ve Onaylar" satırı var ve KVKK sayfasına gider', () => {
    renderHub('admin');
    // Hub satırının erişilebilir adı ad+açıklama birleşimidir (iki <span>
    // metni ardışık okunur) — bu yüzden başlangıç eşleşmesi (^KVKK ve Onaylar).
    expect(
      screen.getByRole('link', { name: new RegExp(`^${SETTINGS_METIN.gruplar.kayit.sayfalar.kvkk.ad}`) }),
    ).toHaveAttribute('href', '/settings/kayit/kvkk');
  });
});
