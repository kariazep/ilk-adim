// apps/web/tests/routes/settings-bulletins.test.tsx
// /settings/isleyis/gunluk-akis (G23 Faz 6, kart §7.7) — Ayarlar "Günlük Akış" sekmesi,
// dört-dokunuşun DÖRDÜNCÜ adımı. Kalıp: settings-organization.test.tsx
// BİREBİR (üç durum, RHF `values` + `keepDirtyValues`, KaydedilmemisUyari).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { BulletinSettingsRow } from '../../src/features/bulletins/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/bulletins/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/bulletins/api')>();
  return {
    ...actual,
    fetchBulletinSettings: vi.fn(),
    saveBulletinSettings: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { fetchBulletinSettings, saveBulletinSettings } from '../../src/features/bulletins/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { BULTEN_METIN, BULTEN_BOLUM_METIN } from '../../src/features/bulletins/messages';
import BulletinSettingsPage from '../../src/routes/settings/isleyis/gunluk-akis';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchBulletinSettings = vi.mocked(fetchBulletinSettings);
const mockedSaveBulletinSettings = vi.mocked(saveBulletinSettings);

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

function ayar(overrides: Partial<BulletinSettingsRow> = {}): BulletinSettingsRow {
  return {
    bolumEtkinlikler: true,
    bolumBeslenme: true,
    bolumUyku: true,
    bolumRuhHali: true,
    bolumYarinNotlari: true,
    bolumFotograflar: true,
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/settings/isleyis/gunluk-akis', element: <BulletinSettingsPage /> },
      { path: '/settings/hesabim', element: <p>Profil Sayfası</p> },
      { path: '/settings/okul/bilgiler', element: <p>Okul Bilgileri Sayfası</p> },
      { path: '/settings/okul/kampusler', element: <p>Kampüsler Sayfası</p> },
      { path: '/settings/kayit/kvkk', element: <p>KVKK Sayfası</p> },
    ],
    { initialEntries: ['/settings/isleyis/gunluk-akis'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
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

describe('BulletinSettingsPage — owner', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
  });

  it('SettingsShell render edilir (owner → "Günlük Akış" sayfa şeridi + grup H1\'i)', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    renderPage();

    await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler });
    expect(
      screen.getByRole('heading', { level: 1, name: SETTINGS_METIN.gruplar.isleyis.ad }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.isleyis.sayfalar['gunluk-akis'].ad }),
    ).toBeInTheDocument();
  });

  it('yüklenirken iskelet gösterir, kaydet düğmesi YOK', () => {
    mockedFetchBulletinSettings.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BULTEN_METIN.ayarlar.kaydetButonu })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchBulletinSettings.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: BULTEN_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    await user.click(tekrarDene);

    await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler });
  });

  it('6 Switch (bölüm başına bir tane) render edilir, mevcut değerlerle', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar({ bolumFotograflar: false }));
    renderPage();

    await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler });
    for (const bolum of [
      BULTEN_BOLUM_METIN.etkinlikler,
      BULTEN_BOLUM_METIN.beslenme,
      BULTEN_BOLUM_METIN.uyku,
      BULTEN_BOLUM_METIN.ruh_hali,
      BULTEN_BOLUM_METIN.yarin_notlari,
      BULTEN_BOLUM_METIN.fotograflar,
    ]) {
      expect(screen.getByRole('switch', { name: bolum })).toBeInTheDocument();
    }
    expect(screen.getByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler })).toHaveAttribute(
      'data-state',
      'checked',
    );
    expect(screen.getByRole('switch', { name: BULTEN_BOLUM_METIN.fotograflar })).toHaveAttribute(
      'data-state',
      'unchecked',
    );
  });

  it('kaydet → saveBulletinSettings ALTI bayrağı da AÇIKÇA taşıyan bir nesneyle çağrılır + başarı toast\'ı', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    mockedSaveBulletinSettings.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const ruhHaliSwitch = await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.ruh_hali });
    await user.click(ruhHaliSwitch); // kapat
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.ayarlar.kaydetButonu }));

    await waitFor(() =>
      expect(mockedSaveBulletinSettings).toHaveBeenCalledWith('org-1', {
        bolumEtkinlikler: true,
        bolumBeslenme: true,
        bolumUyku: true,
        bolumRuhHali: false,
        bolumYarinNotlari: true,
        bolumFotograflar: true,
      }),
    );
    await screen.findByText(BULTEN_METIN.ayarlar.kaydedildiBildirimi);
  });

  it('kaydet başarılı olunca bulletinKeys.settings(orgId) invalidate edilir', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    mockedSaveBulletinSettings.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler });
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.ayarlar.kaydetButonu }));

    await screen.findByText(BULTEN_METIN.ayarlar.kaydedildiBildirimi);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'bulletin-settings'] });
  });

  it('hata durumunda saveBulletinSettings mesajı toast\'a düşer', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    mockedSaveBulletinSettings.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.etkinlikler });
    await user.click(screen.getByRole('button', { name: BULTEN_METIN.ayarlar.kaydetButonu }));

    await screen.findByText(BULTEN_METIN.hatalar.yetkisiz);
  });

  it('kirli formda sayfadan ayrılmaya çalışınca KaydedilmemisUyari devreye girer', async () => {
    mockedFetchBulletinSettings.mockResolvedValue(ayar());
    const user = userEvent.setup();
    renderPage();

    const fotoSwitch = await screen.findByRole('switch', { name: BULTEN_BOLUM_METIN.fotograflar });
    await user.click(fotoSwitch);
    await user.click(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.hesabim.ad }));

    expect(await screen.findByText(SETTINGS_METIN.kaydedilmemis.baslik)).toBeInTheDocument();
  });
});

// G55 Dalga 1 — "4 dokunuş senkron bekçisi" (kart §7.8, eski sekme şeridi
// bileşeninin ternary-spread stiline regex'le bağlıydı) SİLİNDİ: sekme şeridi
// artık AYAR_ROTALARI/AYAR_DIZINI sözleşmesinden türetiyor, index.tsx bir
// ternary zinciri DEĞİL. Yerini
// `tests/features/ayar-rotalari-bekci.test.ts` (c)(d)(e)(f) aldı. (G55 Dalga
// 2'de o bileşenin kendisi de kaldırıldı — bkz. features/settings/components/
// settings-shell.tsx.)
