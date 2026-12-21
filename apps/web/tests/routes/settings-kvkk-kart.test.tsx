// apps/web/tests/routes/settings-kvkk-kart.test.tsx — G93-C-2 Sonnet-B.
// Kanca vi.mock ile true → /settings/kayit/kvkk'nin ÜÇ tablosu YALNIZ kart
// listesini render eder. Mock/fikstür kalıbı settings-privacy.test.tsx'ten
// AYNEN kopyalandı; o dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ConsentChildOption, ConsentRow } from '../../src/features/privacy/api';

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

vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return {
    ...actual,
    fetchConsentChildren: vi.fn(),
    fetchChildConsents: vi.fn(),
    grantConsent: vi.fn(),
    revokeConsent: vi.fn(),
    useKvkkTalepleri: vi.fn(),
    resolveKvkkRequest: vi.fn(),
    softDeleteGuardian: vi.fn(),
    processPurgeQueue: vi.fn(),
    fetchLegalTexts: vi.fn(),
    fetchStaleConsents: vi.fn(),
    fetchRetentionSummary: vi.fn(),
    saveRetentionPolicy: vi.fn(),
    fetchAuditEntries: vi.fn(),
  };
});
vi.mock('../../src/features/auth/hooks/use-profile', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/auth/hooks/use-profile')>()),
  useProfile: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchConsentChildren,
  fetchChildConsents,
  useKvkkTalepleri,
  fetchLegalTexts,
  fetchStaleConsents,
  fetchRetentionSummary,
  fetchAuditEntries,
  type StaleConsentRow,
  type RetentionSummary,
} from '../../src/features/privacy/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { PRIVACY_METIN } from '../../src/features/privacy/messages';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import PrivacySettingsPage from '../../src/routes/settings/kayit/kvkk';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchConsentChildren = vi.mocked(fetchConsentChildren);
const mockedFetchChildConsents = vi.mocked(fetchChildConsents);
const mockedUseKvkkTalepleri = vi.mocked(useKvkkTalepleri);
const mockedFetchLegalTexts = vi.mocked(fetchLegalTexts);
const mockedFetchStaleConsents = vi.mocked(fetchStaleConsents);
const mockedFetchRetentionSummary = vi.mocked(fetchRetentionSummary);
const mockedFetchAuditEntries = vi.mocked(fetchAuditEntries);
const mockedUseProfile = vi.mocked(useProfile);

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

function child(overrides: Partial<ConsentChildOption> = {}): ConsentChildOption {
  return { id: 'child-1', firstName: 'Zeynep', lastName: 'Aydın', ...overrides };
}

function consentRow(overrides: Partial<ConsentRow> = {}): ConsentRow {
  return {
    id: 'consent-1',
    consentType: 'photo',
    granted: true,
    textVersion: 'v0-taslak',
    channel: 'panel',
    grantedAt: '2026-08-01T10:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

function staleConsentRow(overrides: Partial<StaleConsentRow> = {}): StaleConsentRow {
  return {
    consentId: 'consent-stale-1',
    subjectType: 'child',
    subjectId: 'child-1',
    consentType: 'photo',
    textVersion: 'v0-taslak',
    aktifSurum: 'v1',
    grantedAt: '2026-07-01T10:00:00.000Z',
    ...overrides,
  };
}

function retentionSummary(overrides: Partial<RetentionSummary> = {}): RetentionSummary {
  return {
    retentionMonths: null,
    politikaGuncellendi: null,
    imhaBekleyen: 0,
    yaklasan: 0,
    ayrilmisSilinmemis: 0,
    kuyrukBekleyen: 0,
    sonImhaAt: null,
    islemKaydiAy: null,
    islemKaydiSatir: 0,
    islemKaydiImhaBekleyen: 0,
    islemKaydiSonImhaAt: null,
    ...overrides,
  };
}

// Üç hedef bölüm de `KatlanirBolum` (varsayılan KAPALI, `acikBaslangic`
// verilmez — katlanir-bolum.tsx başlık yorumu) — içerik `hidden` iken
// `getByRole` erişilebilirlik ağacından DIŞLANIR (`getByText` DIŞLAMAZ, bu
// yüzden settings-privacy.test.tsx'in `heading`/`getByText` sorguları
// açmadan geçer, ama `role="list"` sorgusu AÇMADAN asla bulunamaz). Test
// önce bölümün başlık düğmesine tıklar.
async function acKatlanirBolum(baslik: string) {
  const user = userEvent.setup();
  const dugme = await screen.findByRole('button', { name: new RegExp(baslik), expanded: false });
  await user.click(dugme);
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/settings/kayit/kvkk', element: <PrivacySettingsPage /> }], {
    initialEntries: ['/settings/kayit/kvkk'],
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
  mockedUseKvkkTalepleri.mockReturnValue({ talepler: [], status: 'ready', refetch: vi.fn() });
  mockedFetchLegalTexts.mockResolvedValue([]);
  mockedFetchStaleConsents.mockResolvedValue([]);
  mockedFetchRetentionSummary.mockResolvedValue(retentionSummary());
  mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
  mockedUseProfile.mockReturnValue({ fullName: 'Ayşe Kurucu', status: 'ready' });
  mockedFetchConsentChildren.mockResolvedValue([child()]);
  mockedFetchChildConsents.mockResolvedValue([]);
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

describe('PrivacySettingsPage — rıza tarihçesi kart görünümü (useKartGorunumu true)', () => {
  it('2 kayıt → role=list içinde 2 listitem, tablo YOK', async () => {
    mockedFetchChildConsents.mockResolvedValue([
      consentRow({ id: 'c-1', consentType: 'photo', revokedAt: null }),
      consentRow({ id: 'c-2', consentType: 'health_data', granted: false, revokedAt: '2026-07-15T00:00:00.000Z' }),
    ]);
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.tarihce.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.tarihce.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('PrivacySettingsPage — yeniden onay bekleyenler kart görünümü (useKartGorunumu true)', () => {
  it('1 kayıt → role=list içinde 1 listitem, tablo YOK', async () => {
    mockedFetchStaleConsents.mockResolvedValue([staleConsentRow()]);
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(1);
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();
    expect(within(kartlar[0]).getByText(PRIVACY_METIN.turler.photo)).toBeInTheDocument();
  });
});

describe('PrivacySettingsPage — saklama kategori kart görünümü (useKartGorunumu true)', () => {
  it('5 kategori → role=list içinde 5 listitem, tablo YOK', async () => {
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.saklama.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.saklama.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(5);
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();
  });

  it('retentionMonths=18 (açık) → "ayrılan çocuk" kartında kapalı rozet YOK, açık rozet VAR', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ retentionMonths: 18 }));
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.saklama.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.saklama.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    const ayrilanCocukKarti = kartlar.find((k) =>
      within(k).queryByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk),
    ) as HTMLElement;
    expect(within(ayrilanCocukKarti).queryByText(PRIVACY_METIN.saklama.kapaliRozet)).not.toBeInTheDocument();
    expect(within(ayrilanCocukKarti).getByText(PRIVACY_METIN.saklama.acikRozet)).toBeInTheDocument();
    expect(
      within(ayrilanCocukKarti).getByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(18)),
    ).toBeInTheDocument();
  });

  it('retentionMonths=null (kapalı, varsayılan) → "ayrılan çocuk" kartında kapalı rozet VAR', async () => {
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.saklama.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.saklama.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    const ayrilanCocukKarti = kartlar.find((k) =>
      within(k).queryByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk),
    ) as HTMLElement;
    expect(within(ayrilanCocukKarti).getAllByText(PRIVACY_METIN.saklama.kapaliRozet).length).toBeGreaterThan(0);
  });

  // G93-E (Görev B1c) — "Kapalı" rozet DERKEN Süre alanı AYNI metni tekrar
  // ETMESİN: kartta artık yalnız TEK "Kapalı" eşleşmesi (rozet), Süre alanı
  // '—' (sonImhaYok) gösterir.
  it('retentionMonths=null (kapalı) → kart kapsamında "Kapalı" TEK KEZ geçer (Süre alanı tekrar etmez)', async () => {
    renderPage();

    await acKatlanirBolum(PRIVACY_METIN.saklama.baslik);
    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.saklama.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    const ayrilanCocukKarti = kartlar.find((k) =>
      within(k).queryByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk),
    ) as HTMLElement;
    expect(within(ayrilanCocukKarti).getAllByText(PRIVACY_METIN.saklama.kapaliRozet)).toHaveLength(1);
    expect(within(ayrilanCocukKarti).getByText(PRIVACY_METIN.saklama.sonImhaYok)).toBeInTheDocument();
  });
});
