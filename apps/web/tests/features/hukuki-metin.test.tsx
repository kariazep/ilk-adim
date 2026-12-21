// apps/web/tests/features/hukuki-metin.test.tsx
// G26 Bölüm 4 Görev 5 — hukuki metin yönetimi + gösterim UI.
//
// Bu dosya İKİ ayrı sorumluluk taşır:
//   A) BEKÇİ (kart §3.8, kritik): `legal_texts` şemasındaki `consent_type`
//      CHECK'i (20260819100000_g26_riza_sema.sql) ↔ features/privacy/api.ts:
//      CONSENT_TYPES arasındaki senkronu doğrular. Kalıp
//      tests/shared/attendance-alerts.test.ts'teki "ÜÇLÜ SENKRON" describe bekçisi BİREBİR: `import.meta.
//      glob` + `?raw` HAM okuma, KÖR-TARAMA SİGORTASI (glob boş dönerse ya da
//      CHECK bloğu yakalanamazsa test FAIL eder — audit-actions.test.ts/
//      firebase-guard.test.ts [Y7-8'de silindi] doktrini AYNEN), öz-test (mutasyon denemesi)
//      bekçinin GERÇEKTEN fark yakaladığını kanıtlar.
//   B) Ekran testleri (kart §3.10): Düzenleyici (4 durum + yayınla + mükerrer
//      sürüm hatası) + Modal (boş/dolu/
//      yükleniyor/hata) + üç ekrandaki "Metni Oku" bağlantıları (en az biri
//      uçtan uca) + Yeniden Onay listesi (boş/dolu/"otomatik kapatılmaz").
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { LegalTextRow, ConsentType } from '../../src/features/privacy/api';
import type { ApplicationRow } from '../../src/features/lottery/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// K-G45-17 — §D artık BasvuruSihirbaziPage'i render ettiğinden (yukarıdaki E35
// notu) host bileşen useSession()'ı KOŞULSUZ çağırır (oto-taslak anahtarına uid
// taşımak için); gerçek SessionProvider yokken throw eder — mock ŞART
// (lottery-application-sihirbaz.test.tsx İLE AYNI kalıp).
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
// G114 Koşu D (C15 / KK17) — §D tam rotayı LocationProvider'sız render eder; sihirbaz host'u
// (BasvuruSihirbazi) artık useLocations() tüketiyor (kampüs alanı): use-organization İLE AYNI
// basit mock kalıbı, varsayılan TEK aktif kampüs (beforeEach) — kampüs alanı çizilmez.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
// G111 Koşu A-2 — §D sihirbaz rotası `useCariYil` çağırır (create modunun
// varsayılan dönemi); gerçek organization_settings isteği gitmesin. `resetAllMocks`
// dönüş değerini siler: yıl `beforeEach`te ondan hemen sonra yeniden verilir.
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return {
    ...actual,
    saveLegalText: vi.fn(),
    fetchLegalTexts: vi.fn(),
    fetchStaleConsents: vi.fn(),
  };
});
// G45 Faz 3 Görev 11 (E35) — §D artık ApplicationFormDialog (SİLİNDİ) DEĞİL,
// TAM ROTAYI (routes/lottery/basvuru-sihirbazi.tsx) render eder —
// fetchApplication/fetchPeriodLockStatus/fetchDocumentCatalog kapılarının
// hepsi geçmeli ki 4. adıma (Onaylar ve Özet) ulaşılabilsin. Kalıp
// lottery-application-sihirbaz.test.tsx İLE AYNI (importOriginal ile kısmen
// mock).
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchApplication: vi.fn(),
    fetchPeriodLockStatus: vi.fn(),
  };
});
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCatalog: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useSession, type SessionContextValue } from '../../src/hooks/use-session';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import { CONSENT_TYPES, saveLegalText, fetchLegalTexts } from '../../src/features/privacy/api';
import {
  HukukiMetinDuzenleyici,
  type HukukiMetinDuzenleyiciProps,
} from '../../src/features/privacy/components/hukuki-metin-duzenleyici';
import { HukukiMetinModal } from '../../src/features/privacy/components/hukuki-metin-modal';
import { PRIVACY_METIN, mapLegalTextError, formatIstanbul } from '../../src/features/privacy/messages';
import { fetchApplication, fetchPeriodLockStatus, defaultApplicationPeriod } from '../../src/features/lottery/api';
import { fetchDocumentCatalog } from '../../src/features/documents/api';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import BasvuruSihirbaziPage from '../../src/routes/lottery/basvuru-sihirbazi';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseSession = vi.mocked(useSession);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedSaveLegalText = vi.mocked(saveLegalText);
const mockedFetchLegalTexts = vi.mocked(fetchLegalTexts);
const mockedFetchApplication = vi.mocked(fetchApplication);
const mockedFetchPeriodLockStatus = vi.mocked(fetchPeriodLockStatus);
const mockedFetchDocumentCatalog = vi.mocked(fetchDocumentCatalog);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

// K-G45-17 — use-organization.test.tsx İLE AYNI kalıp.
function authenticated(userId = 'user-1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

// Varsayılan TEK aktif kampüs: sihirbazda kampüs alanı çizilmez (tests/routes/staff-import.test.tsx
// tekKampusDegeri İLE AYNI kalıp).
function tekKampusDegeri(): LocationContextValue {
  const kampus: LocationRow = {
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
  };
  return {
    status: 'ready',
    locations: [kampus],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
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

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedUseSession.mockReturnValue(authenticated());
  mockedUseLocations.mockReturnValue(tekKampusDegeri());
});

// ════════════════════════════════════════════════════════════════════
// A) BEKÇİ — legal_texts CHECK ↔ CONSENT_TYPES senkronu.
// ════════════════════════════════════════════════════════════════════
const SEMA_SOURCE = import.meta.glob('../../../../supabase/migrations/20260819100000_g26_riza_sema.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// `consent_type text not null check (consent_type in (...))` bloğundan
// literalleri çıkarır — tırnak stiline duyarsız değil (bu dosyada hep `'`)
// ama SIKI bir literal-eşleşmesi kullanır (attendance-alerts.test.ts'teki
// `[...]` köşeli-parantez yakalamasının AYNI ilkesi, farklı sözdizimi).
function extractConsentTypeCheck(kaynak: string): string[] {
  const match = kaynak.match(
    /consent_type\s+text\s+not\s+null\s+check\s*\(\s*consent_type\s+in\s*\(([^)]*)\)\s*\)/,
  );
  if (!match) return [];
  return match[1]
    .split(',')
    .map((s) => s.trim().replace(/^'|'$/g, ''))
    .filter(Boolean);
}

describe('BEKÇİ — legal_texts CHECK (20260819100000) ↔ CONSENT_TYPES (features/privacy/api.ts)', () => {
  const kaynaklar = Object.entries(SEMA_SOURCE);

  it('kapsam özdenetimi — glob GERÇEKTEN dosya buluyor (kör-tarama sigortası)', () => {
    expect(kaynaklar.length).toBe(1);
  });

  it('kapsam özdenetimi — CHECK bloğu kaynaktan GERÇEKTEN yakalanıyor', () => {
    const [, kaynak] = kaynaklar[0];
    const bulunan = extractConsentTypeCheck(kaynak);
    expect(bulunan.length).toBeGreaterThan(0);
  });

  it('legal_texts CHECK literalleri CONSENT_TYPES ile KÜME olarak eşit', () => {
    const [, kaynak] = kaynaklar[0];
    const bulunan = extractConsentTypeCheck(kaynak);
    expect(new Set(bulunan)).toEqual(new Set(CONSENT_TYPES));
    expect(bulunan).toHaveLength(CONSENT_TYPES.length);
  });

  // Bekçinin GERÇEKTEN kırmızıya düştüğünü kanıtlar (mutasyon denemesi) —
  // dosya-kaynağını BURADA elle bozup (kaynak dosyaya DOKUNMADAN, yalnız
  // bellekteki string'i) aynı karşılaştırma mantığının FARK ATTIĞINI gösterir.
  it('öz-test — bekçi mantığı GERÇEKTEN fark yakalıyor (mutasyon denemesi)', () => {
    const bozukKaynak =
      "consent_type text not null check (consent_type in ('yanlis_tur','baska_tur')),";
    const bozukBulunan = extractConsentTypeCheck(bozukKaynak);
    expect(new Set(bozukBulunan)).not.toEqual(new Set(CONSENT_TYPES));
  });

  // Kör-tarama sigortasının KENDİSİNİ de kanıtlar: dosya yolu KAYSA (glob
  // hiçbir şey bulamasa) ya da regex hiç yakalamasa, extractConsentTypeCheck
  // BOŞ dizi döner — yukarıdaki "kapsam özdenetimi" testleri bu durumda
  // FAIL eder (sessizce "temiz" YALANINI söylemez).
  it('öz-test — yol kayması / yakalama başarısızlığı BOŞ dizi döner (sessiz "temiz" yok)', () => {
    expect(extractConsentTypeCheck('bu satırda hiç CHECK yok')).toEqual([]);
  });
});

// ════════════════════════════════════════════════════════════════════
// B) HukukiMetinDuzenleyici — 4 durum (boş/dolu/yükleniyor-yayınla/hata-
//    mükerrer) + yayınla akışı.
// ════════════════════════════════════════════════════════════════════
const K = PRIVACY_METIN.hukukiMetin;

function renderDuzenleyici(props: Partial<HukukiMetinDuzenleyiciProps> = {}) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <HukukiMetinDuzenleyici tip="photo" orgId="org-1" metinler={[]} onDirtyChange={vi.fn()} {...props} />
    </QueryClientProvider>,
  );
}

describe('HukukiMetinDuzenleyici', () => {
  it('boş (hiç sürüm yok): "hiç yayımlanmadı" gösterir, aktif sürüm bilgisi YOK, tarihçe boş', () => {
    renderDuzenleyici({ metinler: [] });

    expect(screen.getByText(K.hicYayimlanmadi)).toBeInTheDocument();
    expect(screen.getByText(K.tarihceBos)).toBeInTheDocument();
  });

  it('dolu: aktif sürüm bilgisini ve tarihçe satırını gösterir', () => {
    const row = legalTextRow({ consentType: 'health_data', surum: 'v2', yayinlandiAt: '2026-08-10T09:15:00.000Z' });
    renderDuzenleyici({ tip: 'health_data', metinler: [row] });

    expect(screen.getByText(K.aktifSurumBilgisi('v2', formatIstanbul(row.yayinlandiAt)))).toBeInTheDocument();
    expect(screen.queryByText(K.hicYayimlanmadi)).not.toBeInTheDocument();
  });

  it('yayınla → saveLegalText doğru argümanlarla çağrılır; başarı bildirimini gösterir', async () => {
    mockedSaveLegalText.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderDuzenleyici({ tip: 'kvkk_aydinlatma', orgId: 'org-9', metinler: [] });

    fireEvent.change(screen.getByLabelText(K.icerikEtiketi), { target: { value: 'Yeni içerik metni.' } });
    fireEvent.change(screen.getByLabelText(K.surumEtiketi), { target: { value: 'v2' } });
    await user.click(screen.getByRole('button', { name: K.yayinlaButonu }));

    await waitFor(() =>
      expect(mockedSaveLegalText).toHaveBeenCalledWith({
        organizationId: 'org-9',
        consentType: 'kvkk_aydinlatma',
        surum: 'v2',
        icerik: 'Yeni içerik metni.',
      }),
    );
    expect(await screen.findByText(K.yayinlandiBildirimi)).toBeInTheDocument();
  });

  it('mükerrer sürüm hatası (gecersiz_girdi) anlaşılır Türkçe metne çevrilir', async () => {
    mockedSaveLegalText.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    renderDuzenleyici({ metinler: [] });

    fireEvent.change(screen.getByLabelText(K.icerikEtiketi), { target: { value: 'İçerik metni.' } });
    fireEvent.change(screen.getByLabelText(K.surumEtiketi), { target: { value: 'v1' } });
    await user.click(screen.getByRole('button', { name: K.yayinlaButonu }));

    expect(await screen.findByText(mapLegalTextError(new Error('gecersiz_girdi')))).toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// C) HukukiMetinModal — 4 durum (yükleniyor/hata/boş/dolu).
// ════════════════════════════════════════════════════════════════════
interface HukukiMetinModalTestProps {
  consentType: ConsentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function renderModal(props: Partial<HukukiMetinModalTestProps> = {}) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <HukukiMetinModal consentType="kvkk_aydinlatma" open onOpenChange={vi.fn()} {...props} />
    </QueryClientProvider>,
  );
}

describe('HukukiMetinModal', () => {
  it('yükleniyor: iskelet gösterir', () => {
    mockedFetchLegalTexts.mockReturnValue(new Promise(() => {}));
    renderModal();

    // Radix Dialog Portal içeriği `document.body`ye taşır (RTL `container`ının
    // DIŞINA) — bu yüzden `document.body.querySelector` kullanılır
    // (kayit/kvkk.tsx'teki normal Skeleton testlerinin AKSİNE, o testler Portal'sız).
    expect(document.body.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata: genel hata mesajını gösterir', async () => {
    mockedFetchLegalTexts.mockRejectedValue(new Error('boom'));
    renderModal();

    expect(await screen.findByText(PRIVACY_METIN.hata.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('boş (owner): "Ayarlar > KVKK" yönlendirmesi içeren metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchLegalTexts.mockResolvedValue([]);
    renderModal({ consentType: 'health_data' });

    expect(await screen.findByText(K.modal.bosBaslik)).toBeInTheDocument();
    expect(screen.getByText(K.modal.bosAciklama)).toBeInTheDocument();
  });

  it('dolu: aktif sürümün içeriğini ve sürüm/tarih başlığını gösterir', async () => {
    const row = legalTextRow({
      consentType: 'kvkk_aydinlatma',
      surum: 'v3',
      icerik: 'Aydınlatma metninin tam içeriği burada.',
      yayinlandiAt: '2026-08-12T12:00:00.000Z',
    });
    mockedFetchLegalTexts.mockResolvedValue([row]);
    renderModal({ consentType: 'kvkk_aydinlatma' });

    expect(await screen.findByText('Aydınlatma metninin tam içeriği burada.')).toBeInTheDocument();
    expect(screen.getByText(K.modal.surumBilgisi('v3', formatIstanbul(row.yayinlandiAt)))).toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// D) Bağlantılar — "Metni Oku" tıklanınca modal açılır. Kart §3.10: "en az
//    bir ekranda uçtan uca". G45 Faz 3 Görev 11 — application-form-dialog.tsx
//    SİLİNDİ; "KVKK Onayları" bölümü (üç hukuki metin butonu + dört consent*
//    alanı) BİREBİR routes/lottery/basvuru-sihirbazi.tsx sihirbazının 4.
//    adımına (OnaylarOzetAdimi, Görev 10 raporu) taşındı. Uçtan-uca kanıt
//    için ARTIK İZOLE bileşen DEĞİL, TAM ROTA render edilir (mock kurulumu
//    baştan: use-organization + fetchApplication/
//    fetchPeriodLockStatus/fetchDocumentCatalog kapıları + router
//    sarmalayıcı).
//    Düzenleme modu seçildi — dört adım da baştan GEÇERLİ veriyle dolu
//    gelir, "İleri" üç kez tıklanıp 4. adıma (Onaylar ve Özet) ulaşılır.
//    kvkk-karti.tsx/child-form.tsx AYNI paylaşılan HukukiMetinModal'ı AYNI
//    lazy+Suspense kalıbıyla açar (bkz. o dosyaların satır-satır kod
//    incelemesi, rapor).
// ════════════════════════════════════════════════════════════════════
const SIHIRBAZ_DONEM = defaultApplicationPeriod();

function sihirbazApplicationRow(overrides: Partial<ApplicationRow> = {}): ApplicationRow {
  return {
    id: 'app-1',
    period: SIHIRBAZ_DONEM,
    childFirstName: 'Elif',
    childLastName: 'Demir',
    birthDate: '2023-05-01',
    gender: 'female',
    guardianName: 'Ayşe Demir',
    guardianPhone: '5551112233',
    guardianEmail: 'ayse@example.com',
    priorityFlags: {},
    status: 'pending',
    note: null,
    createdAt: '2027-01-10T10:00:00Z',
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    lotteryPosition: 'havuz',
    positionReasonCode: null,
    positionNote: null,
    ageGroupKeyOverride: null,
    specialEducation: false,
    preferredClassIds: [],
    ...overrides,
  };
}

describe('Bağlantılar — "Metni Oku" (uçtan uca: sihirbaz adım 4 — Onaylar ve Özet)', () => {
  it('KVKK Onayları bölümündeki bağlantı doğru tip için modalı açar ve içeriği gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchApplication.mockResolvedValue(sihirbazApplicationRow());
    mockedFetchPeriodLockStatus.mockResolvedValue(false);
    mockedFetchDocumentCatalog.mockResolvedValue([]);
    mockedFetchLegalTexts.mockResolvedValue([
      legalTextRow({ consentType: 'photo', surum: 'v5', icerik: 'Fotoğraf rıza metni burada.' }),
    ]);
    const user = userEvent.setup();
    const queryClient = createQueryClient();
    const router = createMemoryRouter(
      [{ path: '/lottery/applications/:applicationId/duzenle', element: <BasvuruSihirbaziPage /> }],
      { initialEntries: ['/lottery/applications/app-1/duzenle'] },
    );
    render(
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const { adimlar, ileri } = LOTTERY_METIN.basvurular.sihirbaz;
    await screen.findByRole('heading', { level: 2, name: adimlar.cocuk });
    await user.click(screen.getByRole('button', { name: ileri }));
    await screen.findByRole('heading', { level: 2, name: adimlar.veli });
    await user.click(screen.getByRole('button', { name: ileri }));
    await screen.findByRole('heading', { level: 2, name: adimlar.kuraOncelik });
    await user.click(screen.getByRole('button', { name: ileri }));
    await screen.findByRole('heading', { level: 2, name: adimlar.onaylarOzet });

    const fotoBaglantisi = screen.getByRole('button', {
      name: `${PRIVACY_METIN.turler.photo} — ${PRIVACY_METIN.hukukiMetin.metniOkuButonu}`,
    });
    await user.click(fotoBaglantisi);

    expect(await screen.findByText('Fotoğraf rıza metni burada.')).toBeInTheDocument();
  });
});
