// apps/web/tests/routes/settings-privacy.test.tsx
// /settings/kayit/kvkk (Aşama 13 Görev 8, §11.1 #36). Üç durum (§10.3):
// yükleniyor (childrenQuery pending — iskelet) / hata (+ Tekrar dene) / boş
// (org'da hiç çocuk yok) — üçünün DIŞINDAKİ normal yol "içerik" (çocuk seçici + güncel durum
// kartları + tarihçe + ver/geri çek akışı). Kalıp: settings-profile.
// test.tsx'in importOriginal kısmi mock'u + children-list.test.tsx'teki
// Radix Select jsdom polyfill'i (pointer-capture/scrollIntoView).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ConsentChildOption, ConsentRow, KvkkRequestRow } from '../../src/features/privacy/api';
import type { IlkadimKoprusu, ImhaDurumu } from '@shared/masaustu-kopru';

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
    // G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil" düğmesi.
    softDeleteGuardian: vi.fn(),
    // G57 Dalga D Görev D3 (2.1, D1) — "Bekleyen dosyaları sil" düğmesi.
    processPurgeQueue: vi.fn(),
    // G26 Bölüm 4 Görev 5 — "Hukuki Metinler"/"Yeniden Onay Bekleyenler"
    // kartları çocuk sayısından BAĞIMSIZ her zaman çağrılır (kayit/kvkk.tsx'teki
    // `children.length === 0` yorumu) — mock'lanmazsa gerçek supabase.rpc/from çağrılır ve
    // BU DOSYADAKİ TÜM mevcut testler (aşağıdaki describe'lar dahil) etkilenir.
    fetchLegalTexts: vi.fn(),
    fetchStaleConsents: vi.fn(),
    // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı AYNI ilkeyle koşulsuz
    // çağrılır (org-geneli) — mock'lanmazsa gerçek supabase.rpc çağrılır ve
    // BU DOSYADAKİ TÜM mevcut testler etkilenir (kısmi mock tuzağı).
    fetchRetentionSummary: vi.fn(),
    saveRetentionPolicy: vi.fn(),
    // G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı AYNI ilkeyle
    // koşulsuz çağrılır (org-geneli, ErisimKayitlari kendi useQuery'sini
    // KOŞULSUZ mount eder) — ⚠ mock'lanmazsa gerçek supabase.rpc çağrılır ve
    // BU DOSYADAKİ TÜM mevcut testler etkilenir (kısmi mock tuzağı).
    fetchAuditEntries: vi.fn(),
  };
});
// G69-C (Sonnet-A) — "Okul Veri Paketi" bölümü `useOkulPaketi`nin (kvkk.tsx
// içinde KOŞULSUZ çağrılır) bağımlılığı. ⚠ ZORUNLU: gerçek `useProfile`
// `useSession()` çağırır ve SessionProvider olmadan FIRLATIR — mock'lanmazsa
// bu DOSYADAKİ 75+ testin TAMAMI kırmızıya döner (dosya başı yorumu AYNEN).
vi.mock('../../src/features/auth/hooks/use-profile', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/auth/hooks/use-profile')>()),
  useProfile: vi.fn(),
}));
// Y4-3 F6 — "Talep kaydet" penceresi veli listesini guardians/api.ts'ten okur.
vi.mock('../../src/features/guardians/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/guardians/api')>()),
  fetchGuardiansPage: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { fetchGuardiansPage } from '../../src/features/guardians/api';
import {
  fetchConsentChildren,
  fetchChildConsents,
  grantConsent,
  revokeConsent,
  useKvkkTalepleri,
  resolveKvkkRequest,
  softDeleteGuardian,
  processPurgeQueue,
  fetchLegalTexts,
  fetchStaleConsents,
  fetchRetentionSummary,
  saveRetentionPolicy,
  fetchAuditEntries,
  type LegalTextRow,
  type StaleConsentRow,
  type RetentionSummary,
  type AuditEntryRow,
} from '../../src/features/privacy/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { PRIVACY_METIN, formatIstanbul, mapPrivacyError } from '../../src/features/privacy/messages';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { AUDIT_ISLEM_ETIKETLERI } from '../../src/features/privacy/audit-etiketleri';
import { CONSENT_BADGE_LABEL } from '../../src/components/ui/consent-badge';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { DATA_EXPORT_METIN } from '../../src/features/data-export/messages';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import PrivacySettingsPage from '../../src/routes/settings/kayit/kvkk';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchConsentChildren = vi.mocked(fetchConsentChildren);
const mockedFetchChildConsents = vi.mocked(fetchChildConsents);
const mockedGrantConsent = vi.mocked(grantConsent);
const mockedRevokeConsent = vi.mocked(revokeConsent);
const mockedUseKvkkTalepleri = vi.mocked(useKvkkTalepleri);
const mockedResolveKvkkRequest = vi.mocked(resolveKvkkRequest);
const mockedSoftDeleteGuardian = vi.mocked(softDeleteGuardian);
const mockedProcessPurgeQueue = vi.mocked(processPurgeQueue);
const mockedFetchLegalTexts = vi.mocked(fetchLegalTexts);
const mockedFetchStaleConsents = vi.mocked(fetchStaleConsents);
const mockedFetchRetentionSummary = vi.mocked(fetchRetentionSummary);
const mockedSaveRetentionPolicy = vi.mocked(saveRetentionPolicy);
const mockedFetchAuditEntries = vi.mocked(fetchAuditEntries);
const mockedUseProfile = vi.mocked(useProfile);
const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);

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

function kvkkTalep(overrides: Partial<KvkkRequestRow> = {}): KvkkRequestRow {
  return {
    id: 'talep-1',
    childId: 'child-1',
    childFirstName: 'Zeynep',
    childLastName: 'Aydın',
    // G26 Bölüm 6 Görev 2 — kendi-veri talebi (childId null) senaryolarında
    // kullanılır; çocuk-bazlı talep fixture'larında görünmez ama alan yine
    // de gerçekçi bir varsayılan taşır.
    guardianFullName: 'Fatma Aydın',
    // G57 Dalga C Görev C1 — softDeleteGuardian(orgId, guardianId) hedefi.
    guardianId: 'guardian-1',
    requestType: 'silme',
    note: null,
    status: 'bekliyor',
    resolutionNote: null,
    createdAt: '2026-08-01T10:00:00.000Z',
    resolvedAt: null,
    topic: null,
    ...overrides,
  };
}

function kvkkTaleplerMockla(talepler: KvkkRequestRow[], status: 'loading' | 'ready' | 'error' = 'ready') {
  mockedUseKvkkTalepleri.mockReturnValue({ talepler, status, refetch: vi.fn() });
}

function legalTextRow(overrides: Partial<LegalTextRow> = {}): LegalTextRow {
  return {
    id: 'lt-1',
    consentType: 'photo',
    surum: 'v1',
    icerik: 'Aydınlatma metni içeriği.',
    yayinlandiAt: '2026-08-01T10:00:00.000Z',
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
    // G26 Bölüm 7 Görev 4 — "İşlem günlüğü (audit)" kategorisi.
    islemKaydiAy: null,
    islemKaydiSatir: 0,
    islemKaydiImhaBekleyen: 0,
    islemKaydiSonImhaAt: null,
    ...overrides,
  };
}

// G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" fikstürü.
let auditEntryIdSirasi = 1;
function auditEntryRow(overrides: Partial<AuditEntryRow> = {}): AuditEntryRow {
  return {
    id: auditEntryIdSirasi++,
    createdAt: '2026-08-01T10:00:00.000Z',
    action: 'child.created',
    entityType: 'child',
    aktorAd: 'Owner Test',
    aktorVar: true,
    ip: '203.0.113.10',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [{ path: '/settings/kayit/kvkk', element: <PrivacySettingsPage /> }],
    { initialEntries: ['/settings/kayit/kvkk'] },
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
  // useKvkkTalepleri KOŞULSUZ çağrılır (Rules of Hooks, routes/settings/
  // kayit/kvkk.tsx) — bu yüzden boş/hata testleri DAHİL
  // her testte bir varsayılana ihtiyacı var; "Veli Talepleri" bölümüne
  // özel testler kendi kvkkTaleplerMockla çağrısıyla EZER.
  kvkkTaleplerMockla([]);
  // G26 Bölüm 4 Görev 5 — "Hukuki Metinler"/"Yeniden Onay Bekleyenler" de
  // AYNI ilkeyle koşulsuz çağrılır — varsayılan boş liste, kendi describe
  // bloğu özel senaryosunu EZER.
  mockedFetchLegalTexts.mockResolvedValue([]);
  mockedFetchStaleConsents.mockResolvedValue([]);
  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı da AYNI ilkeyle koşulsuz
  // çağrılır (org-geneli, çocuk seçimine bağlı değil) — varsayılan boş özet,
  // kendi describe bloğu özel senaryosunu EZER.
  mockedFetchRetentionSummary.mockResolvedValue(retentionSummary());
  // G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı da AYNI ilkeyle
  // koşulsuz çağrılır — varsayılan boş sayfa, kendi describe bloğu özel
  // senaryosunu EZER.
  mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
  auditEntryIdSirasi = 1;
  // G69-C (Sonnet-A) — "Okul Veri Paketi" bölümü (kvkk.tsx `useOkulPaketi`yi
  // KOŞULSUZ çağırır) AYNI ilkeyle varsayılan çözüm taşır: kullanıcı adı — kendi
  // describe bloğu özel senaryosunu EZER.
  mockedUseProfile.mockReturnValue({ fullName: 'Ayşe Kurucu', status: 'ready' });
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

// G69-C (Sonnet-A) — "Okul Veri Paketi" bölümü ve "Bu sayfada" çıpası.
describe('PrivacySettingsPage — Okul Veri Paketi bölümü', () => {
  beforeEach(() => {
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('owner rolünde bölüm başlığı VE "Bu sayfada" listesinde çıpası görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(
      await screen.findByRole('heading', { name: new RegExp(DATA_EXPORT_METIN.okulPaketi.baslik) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: DATA_EXPORT_METIN.okulPaketi.baslik }),
    ).toBeInTheDocument();
    expect(document.getElementById('ayar-okul-veri-paketi')).not.toBeNull();
  });
});

describe('PrivacySettingsPage — yükleniyor', () => {
  it('çocuklar yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(PRIVACY_METIN.cocukSecici.etiket)).not.toBeInTheDocument();
  });
});

describe('PrivacySettingsPage — hata', () => {
  it('çocuk listesi hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: PRIVACY_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchConsentChildren.mockResolvedValue([child()]);
    await user.click(tekrarDene);

    await screen.findByText(PRIVACY_METIN.cocukSecici.etiket);
  });
});

describe('PrivacySettingsPage — boş', () => {
  it('org\'da hiç çocuk yoksa "Henüz çocuk kaydı yok" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.cocukYok.baslik)).toBeInTheDocument();
  });

  // G26 Bölüm 4 Görev 5 — kritik davranış değişikliği: `children.length===0`
  // ARTIK tüm sayfayı erken döndürmez. "Hukuki Metinler" org kurulumunun
  // İLK GÜNÜNDE (hiç öğrenci yokken) bile yayımlanabilmeli — bu test o
  // regresyonun BEKÇİSİDİR (önceki sürümde bu kart TÜM sayfa "boş" iken hiç
  // render edilmezdi).
  it('org\'da hiç çocuk yoksa BİLE "Hukuki Metinler" ve "Yeniden Onay Bekleyenler" kartları render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
    mockedFetchLegalTexts.mockResolvedValue([]);
    mockedFetchStaleConsents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.cocukYok.baslik)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.bolumBaslik) })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik) })).toBeInTheDocument();
    expect(mockedFetchLegalTexts).toHaveBeenCalledWith('org-1');
    expect(mockedFetchStaleConsents).toHaveBeenCalledWith('org-1');
  });
});

// G26 Bölüm 4 Görev 5 — "Hukuki Metinler" bölümü: owner (org.privacy).
// `tip` prop'una göre CONSENT_TYPES.map ile ÜÇ KEZ render edilir (kart §3.3).
describe('PrivacySettingsPage — Hukuki Metinler', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchLegalTexts.mockReturnValue(new Promise(() => {}));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.bolumBaslik) });
    expect(document.body.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByLabelText(PRIVACY_METIN.hukukiMetin.icerikEtiketi)).not.toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchLegalTexts.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.bolumBaslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI; içindeki "Tekrar dene" butonu
    // bir `getByRole` sorgusu olduğundan (hidden içerik erişilebilirlik
    // ağacında YOK) bölüm önce açılır.
    await user.click(
      screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.hukukiMetin.bolumBaslik), expanded: false }),
    );
    const tekrarDeneButonlari = await screen.findAllByRole(
      'button',
      { name: PRIVACY_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    mockedFetchLegalTexts.mockResolvedValue([]);
    await user.click(tekrarDeneButonlari[tekrarDeneButonlari.length - 1]);

    // Üç tip de (photo/health_data/kvkk_aydinlatma) "hiç yayımlanmadı" gösterir.
    expect((await screen.findAllByText(PRIVACY_METIN.hukukiMetin.hicYayimlanmadi)).length).toBe(3);
  });

  it('dolu: üç tip için de düzenleyici render edilir, her biri kendi aktif sürümünü gösterir', async () => {
    mockedFetchLegalTexts.mockResolvedValue([
      legalTextRow({ id: 'lt-photo', consentType: 'photo', surum: 'v-foto', yayinlandiAt: '2026-08-05T10:00:00.000Z' }),
      legalTextRow({ id: 'lt-health', consentType: 'health_data', surum: 'v-saglik', yayinlandiAt: '2026-08-06T10:00:00.000Z' }),
      // kvkk_aydinlatma: hiç sürüm YOK → o düzenleyici "hiç yayımlanmadı" gösterir.
    ]);
    renderPage();

    expect(
      await screen.findByText(PRIVACY_METIN.hukukiMetin.aktifSurumBilgisi('v-foto', formatIstanbul('2026-08-05T10:00:00.000Z'))),
    ).toBeInTheDocument();
    expect(
      screen.getByText(PRIVACY_METIN.hukukiMetin.aktifSurumBilgisi('v-saglik', formatIstanbul('2026-08-06T10:00:00.000Z'))),
    ).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.hukukiMetin.hicYayimlanmadi)).toBeInTheDocument();
  });
});

// G26 Bölüm 4 Görev 5 (D3) — "Yeniden Onay Bekleyenler": BİLGİ amaçlı çalışma
// listesi, otomatik kapama/toplu geçersiz sayma YOK.
describe('PrivacySettingsPage — Yeniden Onay Bekleyenler', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchStaleConsents.mockReturnValue(new Promise(() => {}));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik) });
    expect(document.body.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchStaleConsents.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI; yukarıdaki "Hukuki Metinler"
    // testiyle AYNI gerekçe.
    await user.click(
      screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik), expanded: false }),
    );
    const tekrarDeneButonlari = await screen.findAllByRole(
      'button',
      { name: PRIVACY_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    mockedFetchStaleConsents.mockResolvedValue([]);
    await user.click(tekrarDeneButonlari[tekrarDeneButonlari.length - 1]);

    expect(await screen.findByText(PRIVACY_METIN.hukukiMetin.yenidenOnay.bos.baslik)).toBeInTheDocument();
  });

  it('boş: "yeniden onay bekleyen yok" gösterir', async () => {
    mockedFetchStaleConsents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.hukukiMetin.yenidenOnay.bos.baslik)).toBeInTheDocument();
  });

  it('dolu: satırları listeler VE "otomatik kapatılmaz" bilgi metnini HER ZAMAN gösterir', async () => {
    mockedFetchStaleConsents.mockResolvedValue([
      staleConsentRow({ consentType: 'photo', textVersion: 'v0-taslak', aktifSurum: 'v1', grantedAt: '2026-07-15T08:00:00.000Z' }),
    ]);
    renderPage();

    // Bilgi metni (D3: otomatik kapatma YOK) HER ZAMAN görünür — durumdan
    // BAĞIMSIZ (aciklama CardHeader'da render edilir, dolu/boş dallanmasının
    // DIŞINDA). `await find...` — çocuk sorgusu da (mockResolvedValue) bir
    // mikro-görev sonrası çözülür, sayfa ilk render'da hâlâ üst-seviye
    // "yükleniyor" iskeletinde olabilir (childrenQuery.isPending).
    expect(await screen.findByText(PRIVACY_METIN.hukukiMetin.yenidenOnay.aciklama)).toBeInTheDocument();
    expect(await screen.findByText('v0-taslak')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.queryByText(PRIVACY_METIN.hukukiMetin.yenidenOnay.bos.baslik)).not.toBeInTheDocument();
  });
});

// G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı: retention_policies +
// get_retention_summary. İnceleme turu 1 (Important, kullanıcı kararı) —
// giriş alanı artık KAYITLI politikayla (retentionSummary.retentionMonths)
// DOLU gelir; sistem hiçbir zaman kendiliğinden bir sayı ÖNERMEZ. Alanı
// ELLE boşaltmak imhayı kapatmanın KASITLI yoludur. Süre boş bırakılabilir
// (= imha KAPALI); kaydetme her zaman ConfirmDialog (tone="danger") ile
// onaylanır, onay butonu metni yöne göre ayrışır (onaylaAc/onaylaKapat).
describe('PrivacySettingsPage — Saklama ve İmha', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('kart owner için görünür', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary());
    renderPage();

    expect(await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) })).toBeInTheDocument();
    expect(document.getElementById('ayar-saklama')).not.toBeNull();
  });

  it('kayıtlı politika yokken (retentionMonths=null) alan boş gelir + KAPALI rozeti gösterir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ retentionMonths: null }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // "kapaliRozet" metni HEM rozette HEM statik kategori envanterinin
    // (retentionMonths=null iken) dinamik satırında AYNI görünür — bu
    // yüzden getAllByText (kart §3.4 tablo dinamik hücresi AYNI metni
    // kullanır).
    expect(screen.getAllByText(PRIVACY_METIN.saklama.kapaliRozet).length).toBeGreaterThan(0);
    expect(screen.queryByText(PRIVACY_METIN.saklama.acikRozet)).not.toBeInTheDocument();
    const sureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi)) as HTMLInputElement;
    expect(sureAlani.value).toBe('');
  });

  it('kayıtlı politika varken (retentionMonths=18) alan 18 İLE DOLU gelir + AÇIK rozeti gösterir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ retentionMonths: 18 }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G26 Bölüm 7 Görev 4 — "işlem kaydı" (islem_kaydi) kategorisi bu
    // fikstürde varsayılan olarak (islemKaydiAy=null) KAPALI kalır — bu
    // yüzden sayfada TEK bir "acikRozet" metni olur (getByText güvenle
    // tekil kalır) ve iki kategori BAĞIMSIZ olduğundan artık sayfa GENELİNDE
    // "hiçbir yerde kapalı rozet YOK" beklentisi kurulamaz (işlem kaydının
    // KENDİ rozeti kapalı kalır). Düzeltme turu 1 (opsiyonel, inceleme
    // önerisi) — orijinal negatif assert'in KAPSAMI düşmesin diye "ayrılan
    // çocuk" satırına `within()` ile DARALTILMIŞ negatif olarak geri getirildi:
    // o SATIRIN kendi hücresi kapalı rozeti GÖSTERMEMELİ (dinamik değeri
    // gösteriyor olmalı — T11 regresyon kanıtı).
    expect(screen.getByText(PRIVACY_METIN.saklama.acikRozet)).toBeInTheDocument();
    const ayrilanCocukSatiri = screen
      .getByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk)
      .closest('tr') as HTMLElement;
    expect(within(ayrilanCocukSatiri).getByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(18))).toBeInTheDocument();
    expect(within(ayrilanCocukSatiri).queryByText(PRIVACY_METIN.saklama.kapaliRozet)).not.toBeInTheDocument();
    // İnceleme turu 1 (Important, kullanıcı kararı) — sistem SAYI ÖNERMEZ,
    // yalnız kaydedilmiş değeri geri gösterir.
    const sureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(sureAlani.value).toBe('18'));
  });

  it('özet sayıları ekranda görünür (mock\'tan gelen değerler)', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(
      retentionSummary({
        imhaBekleyen: 3,
        yaklasan: 5,
        ayrilmisSilinmemis: 2,
        kuyrukBekleyen: 1,
        sonImhaAt: '2026-08-10T09:00:00.000Z',
      }),
    );
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText(formatIstanbul('2026-08-10T09:00:00.000Z'))).toBeInTheDocument();
  });

  it('son imha hiç olmadıysa "—" gösterir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ sonImhaAt: null }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G26 Bölüm 7 Görev 4 — `islemKaydiSonImhaAt` de varsayılan olarak null
    // (fikstürün varsayılanı), bu yüzden ekranda İKİ ayrı "Son imha" alanı
    // AYNI "—" metnini gösterir — getByText yerine getAllByText.
    expect(screen.getAllByText(PRIVACY_METIN.saklama.sonImhaYok).length).toBeGreaterThan(0);
  });

  // İnceleme turu 1 (Important) — bekçi testi: 12 aylık kayıtlı politikası
  // olan bir owner sayfayı açıp hiçbir şey YAZMADAN Kaydet'e basarsa,
  // önceden alan boş geldiği için bu SESSİZCE politikayı kapatıyordu. Artık
  // alan 12 İLE DOLU geldiğinden aynı akış mevcut değeri (12) korur.
  it('kayıtlı politika (12 ay) varken hiçbir şey yazmadan Kaydet\'e basılırsa mevcut değer (12) korunur, SESSİZCE KAPATILMAZ', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ retentionMonths: 12 }));
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI; içindeki "Kaydet" butonu bir
    // `getByRole` sorgusu olduğundan (hidden içerik erişilebilirlik ağacında
    // YOK) bölüm önce açılır.
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const sureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(sureAlani.value).toBe('12'));

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.kaydet }));
    const dialog = await screen.findByRole('dialog');
    // Açıklama "AÇILACAK" yönünde (12 ay korunuyor) — "KAPATILACAK" DEĞİL.
    expect(within(dialog).getByText(PRIVACY_METIN.saklama.onayDialog.aciklamaAc(12))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.onayDialog.onaylaAc }));

    await waitFor(() =>
      expect(mockedSaveRetentionPolicy).toHaveBeenCalledWith({
        organizationId: 'org-1',
        retentionMonths: 12,
        dataCategory: 'ayrilan_cocuk',
      }),
    );
  });

  it('süre girip kaydet → ConfirmDialog açılır ("Süreyi Kaydet"); onaylayınca saveRetentionPolicy { retentionMonths: N } ile çağrılır + toast', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary());
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki test AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const sureAlani = screen.getByLabelText(PRIVACY_METIN.saklama.sureEtiketi);
    await user.type(sureAlani, '24');

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.kaydet }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PRIVACY_METIN.saklama.onayDialog.aciklamaAc(24))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.onayDialog.onaylaAc }));

    await waitFor(() =>
      expect(mockedSaveRetentionPolicy).toHaveBeenCalledWith({
        organizationId: 'org-1',
        retentionMonths: 24,
        dataCategory: 'ayrilan_cocuk',
      }),
    );
    await screen.findByText(PRIVACY_METIN.saklama.basari);
  });

  it('kayıtlı süreyi (12) elle boşaltıp kaydet ("İmhayı Kapat") → saveRetentionPolicy { retentionMonths: null } ile çağrılır', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ retentionMonths: 12 }));
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const sureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(sureAlani.value).toBe('12'));
    await user.clear(sureAlani);

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.kaydet }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PRIVACY_METIN.saklama.onayDialog.aciklamaKapat)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.onayDialog.onaylaKapat }));

    await waitFor(() =>
      expect(mockedSaveRetentionPolicy).toHaveBeenCalledWith({
        organizationId: 'org-1',
        retentionMonths: null,
        dataCategory: 'ayrilan_cocuk',
      }),
    );
  });

  // İnceleme turu 1 — "form durumu sunucu gerçeğiyle senkron kalsın" (kaydet
  // → alan temizlenmesin, YENİ değeri göstersin). invalidateQueries sonrası
  // refetch'in döndürdüğü yeni değer prefill useEffect'i üzerinden alana
  // yansır.
  it('kaydettikten sonra alan sunucudaki YENİ değerle senkron kalır (temizlenmez)', async () => {
    mockedFetchRetentionSummary.mockResolvedValueOnce(retentionSummary({ retentionMonths: null })).mockResolvedValueOnce(
      retentionSummary({ retentionMonths: 24 }),
    );
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const sureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(sureAlani.value).toBe(''));
    await user.type(sureAlani, '24');

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.kaydet }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.onayDialog.onaylaAc }));

    await screen.findByText(PRIVACY_METIN.saklama.basari);
    await waitFor(() => expect(mockedFetchRetentionSummary).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(sureAlani.value).toBe('24'));
  });

  // G57 Dalga D Görev D3 (2.1, D1) — "Bekleyen dosyaları sil" düğmesi:
  // yönetici tetikler, `processPurgeQueue(orgId)` çağırır, sonucun toast'ı
  // `kalan`'a göre dallanır (bkz. messages.ts:saklama.kuyruk.sonuc).
  it('kuyrukBekleyen > 0 iken düğme etkin; tıklayınca processPurgeQueue(orgId) çağrılır ve sonuç toast\'ı gösterilir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ kuyrukBekleyen: 3 }));
    mockedProcessPurgeQueue.mockResolvedValue({ secilen: 3, silinen: 3, kalan: 0 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const dugme = await screen.findByRole('button', { name: PRIVACY_METIN.saklama.kuyruk.isle });
    expect(dugme).not.toBeDisabled();

    await user.click(dugme);

    await waitFor(() => expect(mockedProcessPurgeQueue).toHaveBeenCalledTimes(1));
    expect(mockedProcessPurgeQueue).toHaveBeenCalledWith('org-1');
    await screen.findByText(PRIVACY_METIN.saklama.kuyruk.sonuc(3, 0));
  });

  it('kuyrukBekleyen = 0 iken "Bekleyen dosyaları sil" düğmesi disabled', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ kuyrukBekleyen: 0 }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const dugme = await screen.findByRole('button', { name: PRIVACY_METIN.saklama.kuyruk.isle });
    expect(dugme).toBeDisabled();
  });

  it('processPurgeQueue reddedince sabit hata metni toast\'a düşer', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ kuyrukBekleyen: 3 }));
    mockedProcessPurgeQueue.mockRejectedValue(new Error('bilinmeyen'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const dugme = await screen.findByRole('button', { name: PRIVACY_METIN.saklama.kuyruk.isle });

    await user.click(dugme);

    await screen.findByText(PRIVACY_METIN.saklama.kuyruk.hata);
  });

  // G57 Dalga D düzeltme — DOM-yapı denetimi: <dl> içindeki her <div> yalnız
  // <dt>/<dd> barındırmalı (HTML içerik modeli); "Bekleyen dosyaları sil"
  // açıklaması + düğmesi artık <dl>'nin DIŞINDA, ayrı bir sarmalayıcıda.
  it('"Bekleyen dosyaları sil" açıklaması ve düğmesi <dl> ızgarasının DIŞINDADIR', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ kuyrukBekleyen: 3 }));
    const user = userEvent.setup();
    const { container } = renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const dugme = await screen.findByRole('button', { name: PRIVACY_METIN.saklama.kuyruk.isle });

    expect(container.querySelector('dl p, dl button')).toBeNull();
    expect(dugme).toBeInTheDocument();
  });
});

// G26 Bölüm 7 Görev 4 (D6) — "İşlem günlüğü (audit)" saklama alanı: TEK
// mutation'ı ('ayrilan_cocuk' testleriyle) PAYLAŞIR, `dataCategory:
// 'islem_kaydi'` ile çağrılır. K5 kalıbı AYNEN — sistem SAYI ÖNERMEZ, alan
// yalnız kayıtlı değerle DOLU gelir.
describe('PrivacySettingsPage — Saklama ve İmha (İşlem Kaydı)', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('kayıtlı işlem kaydı süresi yokken (islemKaydiAy=null) alan boş gelir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ islemKaydiAy: null }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    const islemSureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.islemSureEtiketi)) as HTMLInputElement;
    expect(islemSureAlani.value).toBe('');
  });

  it('kayıtlı işlem kaydı süresi (6 ay) varken alan 6 İLE DOLU gelir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ islemKaydiAy: 6 }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    const islemSureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.islemSureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(islemSureAlani.value).toBe('6'));
  });

  it('işlem kaydı süresi girip kaydet → ConfirmDialog açılır; onaylayınca saveRetentionPolicy dataCategory=islem_kaydi ile çağrılır + başarı toast', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary());
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI; "Saklama ve İmha" describe'ındaki
    // AYNI gerekçe (bu bölüm 'ayar-saklama'yı ayrılan_cocuk testleriyle
    // PAYLAŞIR).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const islemSureAlani = screen.getByLabelText(PRIVACY_METIN.saklama.islemSureEtiketi);
    await user.type(islemSureAlani, '18');

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.islemKaydet }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PRIVACY_METIN.saklama.islemOnayDialog.aciklamaAc(18))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.islemOnayDialog.onaylaAc }));

    await waitFor(() =>
      expect(mockedSaveRetentionPolicy).toHaveBeenCalledWith({
        organizationId: 'org-1',
        retentionMonths: 18,
        dataCategory: 'islem_kaydi',
      }),
    );
    await screen.findByText(PRIVACY_METIN.saklama.islemBasari);
  });

  it('kayıtlı işlem kaydı süresini (6) elle boşaltıp kaydet ("İmhayı Kapat") → saveRetentionPolicy dataCategory=islem_kaydi retentionMonths=null ile çağrılır', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ islemKaydiAy: 6 }));
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki test AYNI gerekçe).
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    const islemSureAlani = (await screen.findByLabelText(PRIVACY_METIN.saklama.islemSureEtiketi)) as HTMLInputElement;
    await waitFor(() => expect(islemSureAlani.value).toBe('6'));
    await user.clear(islemSureAlani);

    await user.click(screen.getByRole('button', { name: PRIVACY_METIN.saklama.islemKaydet }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PRIVACY_METIN.saklama.islemOnayDialog.aciklamaKapat)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.islemOnayDialog.onaylaKapat }));

    await waitFor(() =>
      expect(mockedSaveRetentionPolicy).toHaveBeenCalledWith({
        organizationId: 'org-1',
        retentionMonths: null,
        dataCategory: 'islem_kaydi',
      }),
    );
  });

  // T11 regresyon bekçisi — statik "Süresiz" hücresi KALDIRILDI, kategori
  // tablosundaki "İşlem günlüğü (audit)" satırı artık DİNAMİK.
  it('kategori tablosundaki "İşlem günlüğü (audit)" satırı DİNAMİK: islemKaydiAy=9 iken "9 ay" gösterir, statik "Süresiz" metni YOK', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ islemKaydiAy: 9 }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    expect(screen.getByText(PRIVACY_METIN.saklama.kategoriTablo.islemGunlugu)).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(9))).toBeInTheDocument();
    expect(screen.queryByText('Süresiz')).not.toBeInTheDocument();
  });

  it('islemKaydiAy=null iken kategori tablosundaki "İşlem günlüğü (audit)" satırı Kapalı rozetini gösterir', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(retentionSummary({ islemKaydiAy: null }));
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    expect(screen.getAllByText(PRIVACY_METIN.saklama.kapaliRozet).length).toBeGreaterThan(0);
  });

  it('özet sayılarında işlem kaydı sayaçları (islemKaydiSatir/islemKaydiImhaBekleyen/islemKaydiSonImha) görünür', async () => {
    mockedFetchRetentionSummary.mockResolvedValue(
      retentionSummary({
        islemKaydiAy: 12,
        islemKaydiSatir: 42,
        islemKaydiImhaBekleyen: 7,
        islemKaydiSonImhaAt: '2026-08-05T09:00:00.000Z',
      }),
    );
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    expect(screen.getByText(PRIVACY_METIN.saklama.ozet.islemKaydiSatir)).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.saklama.ozet.islemKaydiImhaBekleyen)).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.saklama.ozet.islemKaydiSonImha)).toBeInTheDocument();
    expect(screen.getByText(formatIstanbul('2026-08-05T09:00:00.000Z'))).toBeInTheDocument();
  });
});

// Y7-3 kartı P3-5, G13 — bekleyen imha kartı "Saklama ve İmha" bölümünün içindedir ve yalnız masaüstünde (köprü
// varken) çizilir. Metinler kartın A5 tablosuyla BİREBİR: imha kendiliğinden değil, yöneticinin onayıyla olur.
describe('PrivacySettingsPage — Bekleyen imha (Y7-3)', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  afterEach(() => {
    delete window.ilkadim;
  });

  function kopruKur() {
    const imhaDurumu = vi.fn(
      async (): Promise<ImhaDurumu> => ({
        tamam: true,
        sayilar: { ayrilanCocuk: 2, islemKaydi: 0, kuraBasvurusu: 0 },
        hatirlat: false,
      }),
    );
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => ({ durum: 'acik' }) as const),
      imhaDurumu,
    } as unknown as IlkadimKoprusu;
    return imhaDurumu;
  }

  it('köprü varken kart bölümün içinde; hatirlat false iken de sayılar ve onay düğmesi durur', async () => {
    kopruKur();
    renderPage();

    const baslik = await screen.findByText(MASAUSTU_METIN.imha.kartBaslik);
    const bolum = document.getElementById('ayar-saklama') as HTMLElement;
    expect(bolum).toContainElement(baslik);
    expect(await within(bolum).findByText(MASAUSTU_METIN.imha.onayaGec)).toBeInTheDocument();
  });

  it('köprü yokken (tarayıcı) kart çizilmez', async () => {
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    await screen.findByLabelText(PRIVACY_METIN.saklama.sureEtiketi);
    expect(screen.queryByText(MASAUSTU_METIN.imha.kartBaslik)).not.toBeInTheDocument();
  });

  it.each([
    ['ayrılan çocuk', PRIVACY_METIN.saklama.sureEtiketi, PRIVACY_METIN.saklama.kaydet],
    ['işlem kaydı', PRIVACY_METIN.saklama.islemSureEtiketi, PRIVACY_METIN.saklama.islemKaydet],
  ])('saklama süresi (%s) kaydedilince imha durumu yeniden sorulur', async (_ad, alan, kaydet) => {
    const imhaDurumu = kopruKur();
    mockedSaveRetentionPolicy.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.saklama.baslik) });
    await user.click(screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.saklama.baslik), expanded: false }));
    await user.type(await screen.findByLabelText(alan), '24');
    expect(imhaDurumu).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: kaydet }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.saklama.onayDialog.onaylaAc }));

    await waitFor(() => expect(imhaDurumu).toHaveBeenCalledTimes(2));
  });

  it('değişen dört metin: imha yöneticinin onayına bağlı', () => {
    const S = PRIVACY_METIN.saklama;
    expect(S.aciklama).toBe(
      'Ayrılan bir öğrencinin kaydının ne kadar süre tutulacağını belirleyin. Süresi dolan kayıtlar siz onayladığınızda silinir.',
    );
    const yardim = '1 ile 120 ay arasında bir değer girin. Alanı boş bırakıp kaydederseniz imha kapanır.';
    expect(S.sureYardim).toBe(yardim);
    expect(S.islemSureYardim).toBe(yardim);
    expect(S.onayDialog.aciklamaAc(24)).toBe(
      'Süre 24 ay olarak kaydedilecek ve imha AÇILACAK. Bu süreyi dolduran kayıtlar, siz onayladığınızda geri alınamaz biçimde silinir.',
    );
    expect(S.islemOnayDialog.aciklamaAc(24)).toBe(
      'Süre 24 ay olarak kaydedilecek ve imha AÇILACAK. Bu süreyi dolduran işlem kayıtları, siz onayladığınızda geri alınamaz biçimde silinir.',
    );
    expect(S.onayDialog.aciklamaKapat).toBe(
      'Süre boş bırakıldı; kaydederseniz imha KAPATILACAK. Kayıtlar süre dolduğunda silinmeyecek.',
    );
    expect(S.islemOnayDialog.aciklamaKapat).toBe(
      'Süre boş bırakıldı; kaydederseniz imha KAPATILACAK. İşlem kayıtları süre dolduğunda silinmeyecek.',
    );
  });
});

describe('PrivacySettingsPage — çocuk seçimi', () => {
  it('tek çocuk varsa otomatik seçilir; fetchChildConsents orgId+childId ile çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockResolvedValue([]);
    renderPage();

    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalledWith('org-1', 'child-1'));
  });

  it('birden fazla çocuk varsa otomatik seçilmez; "bir çocuk seç" mesajı gösterir, seçince sorgu tetiklenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([
      child({ id: 'child-1', firstName: 'Zeynep', lastName: 'Aydın' }),
      child({ id: 'child-2', firstName: 'Elif', lastName: 'Demir' }),
    ]);
    mockedFetchChildConsents.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.cocukSecici.secilmedi)).toBeInTheDocument();
    expect(mockedFetchChildConsents).not.toHaveBeenCalled();

    const trigger = await screen.findByRole('combobox', { name: PRIVACY_METIN.cocukSecici.etiket });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Elif Demir' }));

    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalledWith('org-1', 'child-2'));
  });
});

describe('PrivacySettingsPage — içerik', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
  });

  it('tarihçe pending iken iskelet gösterir', () => {
    mockedFetchChildConsents.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('tarihçe hata verirse mesaj + "Tekrar dene" gösterir', async () => {
    mockedFetchChildConsents.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: PRIVACY_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildConsents.mockResolvedValue([]);
    await user.click(tekrarDene);

    await screen.findByText(PRIVACY_METIN.tarihce.bos);
  });

  it('üç rıza türü güncel durumla (granted/none/revoked) doğru ConsentBadge etiketiyle render edilir', async () => {
    mockedFetchChildConsents.mockResolvedValue([
      consentRow({ id: 'c-photo', consentType: 'photo', revokedAt: null }),
      consentRow({ id: 'c-health', consentType: 'health_data', granted: false, revokedAt: '2026-08-02T00:00:00.000Z' }),
      // kvkk_aydinlatma: hiç satır YOK → 'Rıza yok'.
    ]);
    renderPage();

    // `turler.photo` (ör. "Fotoğraf") HEM güncel durum kartında HEM tarihçe
    // tablosunda görünür — bu yüzden İLK bekleme benzersiz olan ConsentBadge
    // etiketiyle yapılır (getAllByText kalıbı aşağıda tur başlıkları için).
    // G26 Bölüm 4 Görev 5 — "Hukuki Metinler" kartı ÜÇ türü de (kvkk_
    // aydinlatma DAHİL) her zaman gösterir (CONSENT_TYPES.map, veri koşulsuz)
    // — bu yüzden `kvkk_aydinlatma` de artık getAllByText'e geçti (öncesinde
    // bu türde hiç consent satırı yokken Güncel Durum kartında TEK görünürdü).
    await screen.findByText(CONSENT_BADGE_LABEL.granted);
    expect(screen.getAllByText(PRIVACY_METIN.turler.photo).length).toBeGreaterThan(0);
    expect(screen.getAllByText(PRIVACY_METIN.turler.health_data).length).toBeGreaterThan(0);
    expect(screen.getAllByText(PRIVACY_METIN.turler.kvkk_aydinlatma).length).toBeGreaterThan(0);

    expect(screen.getByText(CONSENT_BADGE_LABEL.revoked)).toBeInTheDocument();
    expect(screen.getByText(CONSENT_BADGE_LABEL.none)).toBeInTheDocument();

    // granted olan tür "Geri Çek", diğer ikisi "Rıza Ver" gösterir.
    expect(screen.getAllByRole('button', { name: PRIVACY_METIN.eylem.geriCek })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: PRIVACY_METIN.eylem.rizaVer })).toHaveLength(2);
  });

  it('tarihçe boşsa "henüz rıza kaydı yok" mesajı gösterir', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.tarihce.bos)).toBeInTheDocument();
  });

  it('tarihçe satırları tür/durum/metin sürümü/kanal/tarih ile render edilir', async () => {
    mockedFetchChildConsents.mockResolvedValue([
      consentRow({ id: 'c-1', consentType: 'photo', grantedAt: '2026-08-01T10:30:00.000Z', revokedAt: null }),
      consentRow({
        id: 'c-2',
        consentType: 'health_data',
        granted: false,
        grantedAt: '2026-07-01T09:00:00.000Z',
        revokedAt: '2026-07-15T00:00:00.000Z',
      }),
    ]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.tarihce.baslik });
    expect(screen.getByText(PRIVACY_METIN.tarihce.durumEtiketi.verildi)).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.tarihce.durumEtiketi.geriCekildi)).toBeInTheDocument();
    expect(screen.getAllByText('v0-taslak')).toHaveLength(2);
    expect(screen.getAllByText(PRIVACY_METIN.kanal.panel)).toHaveLength(2);
    expect(screen.getByText(formatIstanbul('2026-08-01T10:30:00.000Z'))).toBeInTheDocument();
    expect(screen.getByText(formatIstanbul('2026-07-01T09:00:00.000Z'))).toBeInTheDocument();
  });

  it('veri dışa aktarma/silme bilgilendirme kartı her zaman görünür', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: PRIVACY_METIN.disaAktarmaSilme.baslik })).toBeInTheDocument();
  });

  it('"Rıza Ver" → onay diyaloğu → grantConsent doğru parametrelerle çağrılır + başarı toast + tarihçe tazelenir', async () => {
    mockedFetchChildConsents.mockResolvedValueOnce([]).mockResolvedValueOnce([consentRow({ consentType: 'photo' })]);
    mockedGrantConsent.mockResolvedValue('consent-new');
    const user = userEvent.setup();
    renderPage();

    const verButonlari = await screen.findAllByRole('button', { name: PRIVACY_METIN.eylem.rizaVer });
    await user.click(verButonlari[0]); // Fotoğraf — CONSENT_TYPES sırası: photo, health_data, kvkk_aydinlatma

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.onayDialog.verOnayla }));

    await waitFor(() =>
      expect(mockedGrantConsent).toHaveBeenCalledWith({
        organizationId: 'org-1',
        childId: 'child-1',
        consentType: 'photo',
      }),
    );
    await screen.findByText(PRIVACY_METIN.basari.verildi);
    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalledTimes(2));
  });

  it('"Geri Çek" → onay diyaloğu → revokeConsent doğru parametrelerle çağrılır + başarı toast', async () => {
    mockedFetchChildConsents.mockResolvedValue([consentRow({ consentType: 'photo', revokedAt: null })]);
    mockedRevokeConsent.mockResolvedValue('consent-1');
    const user = userEvent.setup();
    renderPage();

    const geriCekButonu = await screen.findByRole('button', { name: PRIVACY_METIN.eylem.geriCek });
    await user.click(geriCekButonu);

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.onayDialog.geriCekOnayla }));

    await waitFor(() =>
      expect(mockedRevokeConsent).toHaveBeenCalledWith({
        organizationId: 'org-1',
        childId: 'child-1',
        consentType: 'photo',
      }),
    );
    await screen.findByText(PRIVACY_METIN.basari.geriCekildi);
  });

  it('grantConsent hata verirse toast.error mesajı gösterir', async () => {
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedGrantConsent.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderPage();

    const verButonlari = await screen.findAllByRole('button', { name: PRIVACY_METIN.eylem.rizaVer });
    await user.click(verButonlari[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.onayDialog.verOnayla }));

    await screen.findByText('Bu işlem için yetkiniz yok.');
  });
});

// Görev 9 (Dalga 1) — "Veli Talepleri" bölümü: yöneticinin kaydettiği
// silme/düzeltme taleplerinin owner/admin tarafından
// görüntülenip işlenmesi (İşle/Reddet + ZORUNLU sonuç notu).
// Y4-3 F3 / F4 / F5 / F6 — ıslak imza akışı ve yöneticinin talep kaydı.
describe('PrivacySettingsPage — rıza formu, Evraklar bağlantısı ve talep kaydı (Y4-3)', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedFetchGuardiansPage.mockResolvedValue({ rows: [], nextCursor: null });
  });

  it('yayımlanmış hukuki metin yokken her türde "Rıza formu yazdır" kapalıdır ve nedeni yazar', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByText(PRIVACY_METIN.rizaFormu.metinYok)).toHaveLength(3),
    );
    const dugmeler = screen.getAllByRole('button', { name: PRIVACY_METIN.rizaFormu.dugme });
    expect(dugmeler).toHaveLength(3);
    for (const dugme of dugmeler) {
      expect(dugme).toBeDisabled();
      expect(dugme).toHaveAccessibleDescription(PRIVACY_METIN.rizaFormu.metinYok);
    }
  });

  it('metni yayımlanmış türde düğme açıktır; pencere okul adı, çocuk adı, tür ve metni gösterir', async () => {
    mockedFetchLegalTexts.mockResolvedValue([
      legalTextRow({ id: 'lt-photo', consentType: 'photo', surum: 'v-foto', icerik: 'Fotoğraf rıza metni.' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(screen.getAllByText(PRIVACY_METIN.rizaFormu.metinYok)).toHaveLength(2));
    const fotoSatiri = within(document.getElementById('ayar-riza-photo') as HTMLElement);
    const dugme = fotoSatiri.getByRole('button', { name: PRIVACY_METIN.rizaFormu.dugme });
    expect(dugme).toBeEnabled();

    await user.click(dugme);

    const onizleme = within(await screen.findByTestId('riza-formu-onizleme'));
    expect(onizleme.getByText('Yıldız Anaokulu')).toBeInTheDocument();
    expect(onizleme.getByText('Zeynep Aydın')).toBeInTheDocument();
    expect(onizleme.getByText(PRIVACY_METIN.rizaFormu.formBaslik(PRIVACY_METIN.turler.photo))).toBeInTheDocument();
    expect(onizleme.getByText('Fotoğraf rıza metni.')).toBeInTheDocument();
  });

  it('her rıza satırında "İmzalı formu Evraklar\'a yükle" çocuğun Evraklar sekmesine gider', async () => {
    renderPage();

    const baglantilar = await screen.findAllByRole('link', { name: PRIVACY_METIN.rizaFormu.evrakBaglantisi });
    expect(baglantilar).toHaveLength(3);
    for (const baglanti of baglantilar) {
      expect(baglanti).toHaveAttribute('href', '/children/child-1?sekme=evrak');
    }
  });

  it('kâğıt kanallı rıza tarihçede "Kağıt" olarak görünür', async () => {
    mockedFetchChildConsents.mockResolvedValue([consentRow({ id: 'c-paper', channel: 'paper' })]);
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.kanal.paper)).toBeInTheDocument();
  });

  it('"Talep kaydet" Veli Talepleri kartında durur ve talep kaydı penceresini açar', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    const kart = within(document.getElementById('ayar-veli-talepleri') as HTMLElement);
    await user.click(kart.getByRole('button', { name: PRIVACY_METIN.veliTalepleri.talepKaydi.dugme }));

    expect(
      await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.talepKaydi.baslik }),
    ).toBeInTheDocument();
  });
});

describe('PrivacySettingsPage — Veli Talepleri', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockResolvedValue([]);
  });

  it('yüklenirken iskelet gösterir', async () => {
    kvkkTaleplerMockla([], 'loading');
    const { container } = renderPage();
    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    kvkkTaleplerMockla([], 'error');
    const refetch = vi.fn();
    mockedUseKvkkTalepleri.mockReturnValue({ talepler: [], status: 'error', refetch });
    const user = userEvent.setup();
    renderPage();

    const tekrarDeneButonlari = await screen.findAllByRole('button', { name: PRIVACY_METIN.hata.tekrarDene });
    await user.click(tekrarDeneButonlari[tekrarDeneButonlari.length - 1]);
    expect(refetch).toHaveBeenCalled();
  });

  it('hiç talep yoksa "Henüz veli talebi yok" gösterir', async () => {
    kvkkTaleplerMockla([]);
    renderPage();
    expect(await screen.findByText(PRIVACY_METIN.veliTalepleri.bos.baslik)).toBeInTheDocument();
  });

  it('bekleyen talepler İşle/Reddet butonlarıyla, işlenmiş talepler sonuç notuyla render edilir', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({ id: 't-bekleyen', status: 'bekliyor', requestType: 'silme' }),
      kvkkTalep({
        id: 't-islendi',
        status: 'islendi',
        requestType: 'duzeltme',
        resolutionNote: 'Bilgiler güncellendi.',
      }),
    ]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    expect(screen.getByText(PRIVACY_METIN.veliTalepleri.durum.bekliyor)).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_METIN.veliTalepleri.durum.islendi)).toBeInTheDocument();
    expect(screen.getByText(/Bilgiler güncellendi\./)).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.reddet })).toHaveLength(1);
  });

  it('"İşle" → diyalog açılır, sonuç notu BOŞKEN onay butonu disabled', async () => {
    kvkkTaleplerMockla([kvkkTalep({ status: 'bekliyor' })]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle })).toBeDisabled();
  });

  it('"İşle" → sonuç notu yazılınca onay butonu aktifleşir → resolveKvkkRequest doğru payload ile çağrılır', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-1', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'İşlem tamamlandı.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle }));

    await waitFor(() =>
      expect(mockedResolveKvkkRequest).toHaveBeenCalledWith({
        organizationId: 'org-1',
        requestId: 't-1',
        status: 'islendi',
        resolutionNote: 'İşlem tamamlandı.',
      }),
    );
    await screen.findByText(PRIVACY_METIN.veliTalepleri.basari.islendi);
  });

  it('"Reddet" → resolveKvkkRequest status=reddedildi ile çağrılır + başarı toast', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-2', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.reddet }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'Talep reddedildi.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaReddet }));

    await waitFor(() =>
      expect(mockedResolveKvkkRequest).toHaveBeenCalledWith({
        organizationId: 'org-1',
        requestId: 't-2',
        status: 'reddedildi',
        resolutionNote: 'Talep reddedildi.',
      }),
    );
    await screen.findByText(PRIVACY_METIN.veliTalepleri.basari.reddedildi);
  });

  it('resolveKvkkRequest hata verirse toast.error mesajı gösterir', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-3', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'Not.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle }));

    await screen.findByText('Girilen bilgileri kontrol edin.');
  });

  // G26 Bölüm 6 Görev 2 (D6) — kendi-veri talebi (childId null) satırı,
  // childId'si dolu satırlardan FARKLI özne etiketiyle render edilir.
  it('kendi-veri talebi (childId null) "Veli: …" özne etiketiyle render edilir', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({ id: 't-kendi', childId: null, guardianFullName: 'Fatma Aydın', requestType: 'silme' }),
    ]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    const beklenenBaslik = `${PRIVACY_METIN.veliTalepleri.ozne.veli('Fatma Aydın')} — ${PRIVACY_METIN.veliTalepleri.turler.silme}`;
    expect(screen.getByText(beklenenBaslik)).toBeInTheDocument();
  });

  // G26 Bölüm 6 Görev 2 (D7) — konu rozeti.
  it('konu rozeti gösterilir', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-konu', topic: 'saglik' })]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    // G69-C — "Okul Veri Paketi" bölümünün hassas.saglik etiketi (owner
    // varsayılanında AYNI ekranda render edilir) AYNI metni ("Sağlık
    // bilgileri") taşır — sorgu "Veli Talepleri" kartıyla SINIRLANIR.
    const veliTalepleriKart = document.getElementById('ayar-veli-talepleri') as HTMLElement;
    expect(within(veliTalepleriKart).getByText(PRIVACY_METIN.veliTalepleri.konular.saglik)).toBeInTheDocument();
  });

  // G26 Bölüm 6 Görev 2 — resolve_kvkk_request'in YENİ iki hata kodu doğru
  // Türkçe mesaja çevrilir (toast).
  it('resolveKvkkRequest "duzeltme_yapilmamis" hatası verirse eşlenmiş mesaj toast\'a düşer', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-6', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockRejectedValue(new Error('duzeltme_yapilmamis'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'Kontrol edildi.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle }));

    await screen.findByText(mapPrivacyError(new Error('duzeltme_yapilmamis')));
  });

  it('resolveKvkkRequest "veli_silinmemis" hatası verirse eşlenmiş mesaj toast\'a düşer', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-7', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockRejectedValue(new Error('veli_silinmemis'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'Kontrol edildi.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle }));

    await screen.findByText(mapPrivacyError(new Error('veli_silinmemis')));
  });

  // G26 Bölüm 5'ten devreden hazır test borcu — bu görevde kapanır.
  it('resolveKvkkRequest "cocuk_silinmemis" hatası verirse eşlenmiş mesaj toast\'a düşer', async () => {
    kvkkTaleplerMockla([kvkkTalep({ id: 't-8', status: 'bekliyor' })]);
    mockedResolveKvkkRequest.mockRejectedValue(new Error('cocuk_silinmemis'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.isle }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(PRIVACY_METIN.veliTalepleri.dialog.notEtiketi, { exact: false }), 'Kontrol edildi.');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle }));

    await screen.findByText(mapPrivacyError(new Error('cocuk_silinmemis')));
  });
});

// G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil" düğmesi: yalnız
// `silme` + kendi-veri (childId null) talebinde görünür; onay diyaloğu
// (ConfirmDialog, tone="danger") + softDeleteGuardian(orgId, guardianId).
describe('PrivacySettingsPage — Veli kaydını sil', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockResolvedValue([]);
  });

  it('bekleyen + silme + childId null talebinde "Veli kaydını sil" düğmesi GÖRÜNÜR', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({ id: 't-sil-1', status: 'bekliyor', requestType: 'silme', childId: null, guardianId: 'guardian-9' }),
    ]);
    renderPage();

    expect(
      await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.veliSil }),
    ).toBeInTheDocument();
  });

  it('AYNI talep childId DOLU iken "Veli kaydını sil" düğmesi YOK (çocuk-bazlı silme talebi veli kaydını hedeflemez)', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({ id: 't-sil-2', status: 'bekliyor', requestType: 'silme', childId: 'child-1' }),
    ]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik });
    expect(screen.queryByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.veliSil })).not.toBeInTheDocument();
  });

  it('düğmeye tıkla → ConfirmDialog açılır → onayla → softDeleteGuardian(orgId, guardianId) ile çağrılır + başarı toast', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({
        id: 't-sil-3',
        status: 'bekliyor',
        requestType: 'silme',
        childId: null,
        guardianId: 'guardian-3',
        guardianFullName: 'Ayşe Yılmaz',
      }),
    ]);
    mockedSoftDeleteGuardian.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.veliSil }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(PRIVACY_METIN.veliTalepleri.dialog.veliSilBaslik)).toBeInTheDocument();
    expect(
      within(dialog).getByText(PRIVACY_METIN.veliTalepleri.dialog.veliSilAciklama('Ayşe Yılmaz')),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaVeliSil }));

    await waitFor(() => expect(mockedSoftDeleteGuardian).toHaveBeenCalledWith('org-1', 'guardian-3'));
    await screen.findByText(PRIVACY_METIN.veliTalepleri.basari.veliSilindi);
  });

  it('softDeleteGuardian "veli_bagli" hatası verirse eşlenmiş mesaj toast\'a düşer', async () => {
    kvkkTaleplerMockla([
      kvkkTalep({ id: 't-sil-4', status: 'bekliyor', requestType: 'silme', childId: null, guardianId: 'guardian-4' }),
    ]);
    mockedSoftDeleteGuardian.mockRejectedValue(new Error('veli_bagli'));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: PRIVACY_METIN.veliTalepleri.eylem.veliSil }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: PRIVACY_METIN.veliTalepleri.dialog.onaylaVeliSil }));

    await screen.findByText(mapPrivacyError(new Error('veli_bagli')));
  });
});

// G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı: `get_audit_entries`
// DEFINER RPC'sinin salt-okunur, sayfalanmış listesi (owner, org.privacy).
describe('PrivacySettingsPage — İşlem ve Erişim Kayıtları', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([]);
  });

  it('yüklenirken iskelet gösterir', async () => {
    mockedFetchAuditEntries.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik) });
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchAuditEntries.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik) });
    // G55 Dalga 3 — bölüm varsayılan KAPALI; içindeki "Tekrar dene" butonu
    // bir `getByRole` sorgusu olduğundan (hidden içerik erişilebilirlik
    // ağacında YOK) bölüm önce açılır.
    await user.click(
      screen.getByRole('button', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik), expanded: false }),
    );
    const tekrarDeneButonlari = await screen.findAllByRole(
      'button',
      { name: PRIVACY_METIN.erisimKayitlari.hata.tekrarDene },
      { timeout: 3000 },
    );
    mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
    await user.click(tekrarDeneButonlari[tekrarDeneButonlari.length - 1]);

    expect(await screen.findByText(PRIVACY_METIN.erisimKayitlari.bos.baslik)).toBeInTheDocument();
  });

  it('boş: hiç kayıt yoksa "Henüz bir erişim kaydı yok" gösterir', async () => {
    mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.erisimKayitlari.bos.baslik)).toBeInTheDocument();
    expect(document.getElementById('ayar-erisim-kayitlari')).not.toBeNull();
  });

  it('"Sistem" dalı: aktorVar false satırı Sistem etiketiyle görünür', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ aktorVar: false, aktorAd: null })],
      dahaVar: false,
    });
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.erisimKayitlari.sistem)).toBeInTheDocument();
  });

  it('"Bilinmiyor" dalı: aktorVar true, aktorAd null satırı Bilinmiyor etiketiyle görünür', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ aktorVar: true, aktorAd: null })],
      dahaVar: false,
    });
    renderPage();

    expect(await screen.findByText(PRIVACY_METIN.erisimKayitlari.aktorBilinmiyor)).toBeInTheDocument();
  });

  it('normal dal: aktorAd doluysa ad görünür', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ aktorVar: true, aktorAd: 'Ayşe Yılmaz' })],
      dahaVar: false,
    });
    renderPage();

    expect(await screen.findByText('Ayşe Yılmaz')).toBeInTheDocument();
  });

  it('etiket: health.viewed satırı Türkçe etiketle görünür; ham "health.viewed" metni YOK', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ action: 'health.viewed' })],
      dahaVar: false,
    });
    renderPage();

    expect(await screen.findByText(AUDIT_ISLEM_ETIKETLERI['health.viewed'])).toBeInTheDocument();
    expect(screen.queryByText('health.viewed')).not.toBeInTheDocument();
  });

  it('entity_id/diff ekranda hiçbir zaman görünmez', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ id: 999888 })],
      dahaVar: false,
    });
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik) });
    expect(screen.queryByText('999888')).not.toBeInTheDocument();
    expect(screen.queryByText(/"diff"/)).not.toBeInTheDocument();
  });

  it('IP boşsa ipYok gösterir', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ ip: null })],
      dahaVar: false,
    });
    renderPage();

    // G26 Bölüm 7 Görev 4 — `erisimKayitlari.ipYok` ile `saklama.sonImhaYok`
    // AYNI nötr metni ('—') paylaşıyor; "Saklama ve İmha" kartı artık İKİ
    // "Son imha" alanı taşıdığından sayfa genelinde toplam üç eşleşme olabilir
    // — sorgu bu yüzden "İşlem ve Erişim Kayıtları" kartıyla (`#ayar-erisim-
    // kayitlari`) SINIRLANIR.
    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik) });
    const erisimKart = document.getElementById('ayar-erisim-kayitlari') as HTMLElement;
    expect(await within(erisimKart).findByText(PRIVACY_METIN.erisimKayitlari.ipYok)).toBeInTheDocument();
  });

  it('filtre akışı: tarih ve işlem seçilince fetchAuditEntries doğru argümanlarla çağrılıyor', async () => {
    mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
    const user = userEvent.setup();
    renderPage();

    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki test AYNI gerekçe);
    // içindeki filtre alanları görünür/etkileşilebilir olsun diye açılır.
    await user.click(
      await screen.findByRole('button', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik), expanded: false }),
    );

    const baslangicAlani = await screen.findByLabelText(PRIVACY_METIN.erisimKayitlari.filtreler.baslangic);
    await user.type(baslangicAlani, '2026-01-01');

    await waitFor(() =>
      expect(mockedFetchAuditEntries).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-1', baslangic: '2026-01-01' }),
      ),
    );

    const islemTetikleyici = screen.getByRole('combobox', { name: PRIVACY_METIN.erisimKayitlari.filtreler.islem });
    await user.click(islemTetikleyici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: AUDIT_ISLEM_ETIKETLERI['health.viewed'] }));

    await waitFor(() =>
      expect(mockedFetchAuditEntries).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-1', islem: 'health.viewed' }),
      ),
    );
  });

  it('sayfalama: dahaVar true iken "Daha eski kayıtlar" var; tıklanınca imlec son satırın id\'siyle gönderiliyor', async () => {
    mockedFetchAuditEntries
      .mockResolvedValueOnce({
        rows: [auditEntryRow({ id: 500 }), auditEntryRow({ id: 400 })],
        dahaVar: true,
      })
      .mockResolvedValueOnce({
        rows: [auditEntryRow({ id: 300 })],
        dahaVar: false,
      });
    const user = userEvent.setup();
    renderPage();

    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(
      await screen.findByRole('button', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik), expanded: false }),
    );

    const dahaEskiButon = await screen.findByRole('button', { name: PRIVACY_METIN.erisimKayitlari.dahaEski });
    await user.click(dahaEskiButon);

    await waitFor(() => expect(mockedFetchAuditEntries).toHaveBeenCalledWith(expect.objectContaining({ imlec: 400 })));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: PRIVACY_METIN.erisimKayitlari.dahaEski })).not.toBeInTheDocument(),
    );
  });

  // Görev 3 inceleme devri (§0.5 İLK İŞ, BLOKLAYICI) — `dahaEskiYukle()`
  // `catch` taşımıyordu: ikinci sayfa çağrısı reddedince spinner duruyor,
  // liste büyümüyor ama kullanıcıya HİÇBİR geri bildirim gitmiyordu
  // (unhandled promise rejection). Bekçi: reddedince toast görünür VE düğme
  // (loading kapandığı için) yeniden tıklanabilir kalır.
  it('"Daha eski kayıtlar" ikinci sayfa çağrısı reddedince toast gösterir; düğme yeniden tıklanabilir kalır', async () => {
    mockedFetchAuditEntries
      .mockResolvedValueOnce({
        rows: [auditEntryRow({ id: 500 }), auditEntryRow({ id: 400 })],
        dahaVar: true,
      })
      .mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    // G55 Dalga 3 — bölüm varsayılan KAPALI (yukarıdaki testlerle AYNI gerekçe).
    await user.click(
      await screen.findByRole('button', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik), expanded: false }),
    );

    const dahaEskiButon = await screen.findByRole('button', { name: PRIVACY_METIN.erisimKayitlari.dahaEski });
    await user.click(dahaEskiButon);

    await screen.findByText('Bir şeyler ters gitti. Lütfen tekrar deneyin.');
    // Liste büyümedi (ilk sayfanın 2 satırı hâlâ görünür) VE düğme hâlâ
    // orada, disabled DEĞİL (spinner `finally` ile durdu).
    const dahaEskiButonSonra = await screen.findByRole('button', { name: PRIVACY_METIN.erisimKayitlari.dahaEski });
    expect(dahaEskiButonSonra).not.toBeDisabled();
  });

  it('dahaVar false iken "Daha eski kayıtlar" düğmesi YOK', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow()],
      dahaVar: false,
    });
    renderPage();

    await screen.findByRole('heading', { name: new RegExp(PRIVACY_METIN.erisimKayitlari.baslik) });
    expect(screen.queryByRole('button', { name: PRIVACY_METIN.erisimKayitlari.dahaEski })).not.toBeInTheDocument();
  });
});

// G55 Dalga 3 (spec §5.4, D-4) — katlı bölümler + "Bu sayfada" listesi.
describe('PrivacySettingsPage — G55 Dalga 3 (katlı bölümler + BuSayfada)', () => {
  it('varsayılan: 7 KatlanirBolum aria-expanded=false; Veli Talepleri açık (Card); BuSayfada 9 link', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockResolvedValue([]);
    renderPage();

    await screen.findByRole('heading', { name: PRIVACY_METIN.tarihce.baslik });

    // G69-D-1 (F-6, Sonnet-B) — "Okul Veri Paketi" artık `Card` değil
    // `KatlanirBolum`; kvkk.tsx'teki DOM sırası ile AYNI konumda (Saklama ile
    // Erişim Kayıtları ARASINDA) listeye eklendi — 6 → 7.
    const katliBaslikMetinleri = [
      PRIVACY_METIN.tarihce.baslik,
      PRIVACY_METIN.hukukiMetin.bolumBaslik,
      PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik,
      PRIVACY_METIN.saklama.baslik,
      DATA_EXPORT_METIN.okulPaketi.baslik,
      PRIVACY_METIN.erisimKayitlari.baslik,
      PRIVACY_METIN.disaAktarmaSilme.baslik,
    ];
    for (const baslik of katliBaslikMetinleri) {
      const dugme = screen.getByRole('button', { name: new RegExp(baslik) });
      expect(dugme).toHaveAttribute('aria-expanded', 'false');
    }

    // Veli Talepleri Card olarak AÇIK kalır — kendi başlığı bir katlanır
    // bölüm düğmesi DEĞİL, salt CardTitle metnidir.
    expect(screen.getByRole('heading', { name: PRIVACY_METIN.veliTalepleri.baslik })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: new RegExp(PRIVACY_METIN.veliTalepleri.baslik) }),
    ).not.toBeInTheDocument();

    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    // G69-C — "Okul Veri Paketi" çıpası sayıyı 8'den
    // 9'a çıkardı (kvkk.tsx KVKK_BU_SAYFADA_BOLUMLERI).
    expect(within(buSayfada).getAllByRole('link')).toHaveLength(9);
  });

  // G56-D3 Task 5 — "Bu sayfada" listesindeki "Rıza Tarihçesi" çıpası
  // `childId` boşken (birden fazla çocuk, henüz seçilmemiş) YOK, bir çocuk
  // seçilince VAR. Otomatik-seçim useEffect'i (kvkk.tsx ~163) yalnız TEK
  // çocukta tetiklenir — bu yüzden başlangıçta childId=null'ı KORUMAK için
  // burada İKİ çocuklu fikstür kullanılır (çocuk seçimi describe'ındaki AYNI
  // kalıp).
  it('çocuk seçilmeden Bu sayfada listesinde Tarihçe çıpası YOK, çocuk seçilince VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([
      child({ id: 'child-1', firstName: 'Zeynep', lastName: 'Aydın' }),
      child({ id: 'child-2', firstName: 'Elif', lastName: 'Demir' }),
    ]);
    mockedFetchChildConsents.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(PRIVACY_METIN.cocukSecici.secilmedi);
    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(buSayfada).queryByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument();

    const trigger = screen.getByRole('combobox', { name: PRIVACY_METIN.cocukSecici.etiket });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Elif Demir' }));

    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalledWith('org-1', 'child-2'));
    // G76 — çıpa artık bölüm render koşuluyla BİREBİR (rıza sorgusu pending
    // iken de gizlenir); çocuk seçildikten sonra sorgu HENÜZ pending olabilir,
    // bu yüzden çıpanın gelmesi `waitFor` ile beklenir (assertin ANLAMI aynı).
    await waitFor(
      () => expect(within(buSayfada).getByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  // G76 (rapor 56 §6 #2, plan A5) — "Bu sayfada" çıpası artık tarihçe
  // bölümünün render koşuluyla BİREBİR: rıza sorgusu SÜRERKEN de (henüz
  // pending) gizli kalır, yalnız sorgu başarıyla ÇÖZÜLÜNCE görünür.
  it('rıza sorgusu SÜRERKEN "Rıza Tarihçesi" çıpası listede YOK (8 link), çözülünce gelir (9)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    let coz!: (v: never[]) => void;
    mockedFetchChildConsents.mockReturnValue(new Promise((r) => { coz = r; }));
    renderPage();
    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalled());
    const nav = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(nav).queryByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument();
    expect(within(nav).getAllByRole('link')).toHaveLength(8);
    coz([]);
    await screen.findByRole('heading', { name: PRIVACY_METIN.tarihce.baslik });
    expect(within(nav).getAllByRole('link')).toHaveLength(9);
  });

  // G76 (rapor 56 §6 #2, plan A5) — rıza sorgusu HATA verirse tarihçe
  // bölümü hiç render edilmez (kvkk.tsx'teki Tarihçe `KatlanirBolum`ünün `!consentsQuery.isError` koşulu); çıpa da BİREBİR gizli kalır.
  it('rıza sorgusu HATA verince "Rıza Tarihçesi" çıpası listede YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockRejectedValue(new Error('bilinmeyen'));
    renderPage();
    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalled());
    await waitFor(
      () => expect(screen.queryByRole('heading', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    const nav = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(nav).queryByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument();
  });
});
