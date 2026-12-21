// apps/web/tests/routes/settings-egitim-yili.test.tsx — G67-C Görev 2
// (Sonnet-B). /settings/okul/egitim-yili — üç durum (§10.3):
// yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik (boş — çocuk yok
// dahil). Ayrıca: uygulanmış devir kilidi, tam sihirbaz akışı (plan → karar
// → önizleme → sonuç), cari yılı elle değiştirme, devir geçmişi rozetleri.
// Mock kalıbı settings-locations.test.tsx (render helper + importOriginal
// kısmi api mock'u) İLE AYNI; `useOrganization` bare mock (bu dosyanın
// KENDİ yeni mock'u DEĞİL — mevcut settings-*.test.tsx dosyalarının
// TAMAMININ kalıbı); `@shared/yil-devri` KANONİK kısmi mock (use-devir.
// test.tsx İLE AYNI — yalnız `devirOner` taklit).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { formatTutar } from '@shared/fees';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { RolloverChild, RolloverClass, RolloverRoster, RolloverSummary } from '../../src/features/academic-year/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));

vi.mock('../../src/features/academic-year/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/academic-year/api')>();
  return {
    ...actual,
    fetchRolloverRoster: vi.fn(),
    fetchOrganizationSettings: vi.fn(),
    saveOrganizationSettings: vi.fn(),
    saveRollover: vi.fn(),
    applyRollover: vi.fn(),
    fetchRollovers: vi.fn(),
  };
});

// use-devir.test.tsx'teki KANONİK kısmi mock — `devirOner` TAKLİT, kalan
// saf yardımcılar GERÇEK.
vi.mock('@shared/yil-devri', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared/yil-devri')>();
  return { ...actual, devirOner: vi.fn() };
});

// `use-locations` — devir-sihirbazi.tsx'in `PlanAdimi`ye geçirdiği kampüs
// listesi kaynağı; KANONİK importOriginal kalıbı (çıplak fabrika YASAK).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchRolloverRoster,
  fetchOrganizationSettings,
  saveOrganizationSettings,
  saveRollover,
  applyRollover,
  fetchRollovers,
} from '../../src/features/academic-year/api';
import { devirOner } from '@shared/yil-devri';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { ACADEMIC_YEAR_METIN } from '../../src/features/academic-year/messages';
import EgitimYiliSettingsPage from '../../src/routes/settings/okul/egitim-yili';
import type { LocationContextValue } from '../../src/hooks/use-locations';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchRoster = vi.mocked(fetchRolloverRoster);
const mockedFetchOrganizationSettings = vi.mocked(fetchOrganizationSettings);
const mockedSaveOrganizationSettings = vi.mocked(saveOrganizationSettings);
const mockedSaveRollover = vi.mocked(saveRollover);
const mockedApplyRollover = vi.mocked(applyRollover);
const mockedFetchRollovers = vi.mocked(fetchRollovers);
const mockedDevirOner = vi.mocked(devirOner);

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

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function rolloverChild(overrides: Partial<RolloverChild> = {}): RolloverChild {
  return {
    childId: 'child-1',
    firstName: 'Ayşe',
    lastName: 'Yılmaz',
    birthDate: '2021-03-15',
    gender: 'female',
    specialEducation: false,
    status: 'active',
    classId: 'class-1',
    familyKey: null,
    ...overrides,
  };
}

function rolloverClass(overrides: Partial<RolloverClass> = {}): RolloverClass {
  return {
    classId: 'class-1',
    name: 'Kelebekler',
    capacity: 15,
    ageGroup: null,
    academicYear: '2026-2027',
    locationId: 'loc-1',
    shift: 'sabah',
    color: null,
    ogretmenSayisi: 1,
    cocukSayisi: 1,
    ...overrides,
  };
}

function rosterVerisi(overrides: Partial<RolloverRoster> = {}): RolloverRoster {
  return {
    cariYil: '2026-2027',
    toYear: '2027-2028',
    uygulanmisDevirVar: false,
    cocuklar: [rolloverChild()],
    siniflar: [rolloverClass()],
    ...overrides,
  };
}

function rolloverOzeti(overrides: Partial<RolloverSummary> = {}): RolloverSummary {
  return {
    id: 'rollover-1',
    fromYear: '2025-2026',
    toYear: '2026-2027',
    status: 'applied',
    ozet: { terfi: 10, sinifsiz: 1, mezun: 2, ayrildi: 0 },
    criteria: null,
    resultHash: null,
    appliedAt: '2026-08-01T10:00:00Z',
    updatedAt: '2026-08-01T10:00:00Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [{ path: '/settings/okul/egitim-yili', element: <EgitimYiliSettingsPage /> }],
    { initialEntries: ['/settings/okul/egitim-yili'] },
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
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchOrganizationSettings.mockResolvedValue({
    currentAcademicYear: '2026-2027',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  mockedFetchRollovers.mockResolvedValue([]);
});

describe('EgitimYiliSettingsPage — owner', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
  });

  it('yüklenirken iskelet gösterir', () => {
    mockedFetchRoster.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchRoster.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: ACADEMIC_YEAR_METIN.hataDurumu.tekrarDene },
      { timeout: 2000 },
    );

    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    await user.click(tekrarDene);

    await screen.findByText(ACADEMIC_YEAR_METIN.gecmis.baslik);
  });

  it('çocuk yokken boş-durum metnini gösterir; sihirbaz YİNE açılabilir', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi({ cocuklar: [] }));
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(ACADEMIC_YEAR_METIN.bosDurum.cocukYok)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));
    // "Sınıf planı" metni HEM adım patikasında HEM adımın kendi <h2>'sinde
    // geçer — heading rolüyle tekilleştirilir.
    expect(await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik })).toBeInTheDocument();
  });

  it('uygulanmış devir varken devret düğmesi kapalı + kilit metni role="status"', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi({ uygulanmisDevirVar: true }));
    renderPage();

    const dugme = await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme });
    expect(dugme).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(ACADEMIC_YEAR_METIN.devret.kilit('2026-2027'));
  });

  it('tam sihirbaz akışı: plan → (İleri, öneri üretir) → karar → (İleri) → önizleme → Uygula → sonuç', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedDevirOner.mockResolvedValue({
      kararlar: [{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }],
      ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
    });
    mockedSaveRollover.mockResolvedValue({ id: 'rollover-9' });
    mockedApplyRollover.mockResolvedValue({ yeniSinif: 1, terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    // Adım 1 — plan (roster'dan varsayılana dolu, hatasız) → İleri (öneri üretir).
    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    // Adım 2 — karar (öneri zaten üretilmiş, "Yeniden üret" görünür) → İleri.
    await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.karar.yenidenUret });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    // Adım 3 — önizleme: onay diyaloğu metni + Uygula.
    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.onizleme.baslik });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.uygula }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        ACADEMIC_YEAR_METIN.onizleme.onay.aciklama({ terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 }, 1),
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.onay.onayla }));

    // Adım 4 — sonuç.
    await waitFor(() => expect(mockedApplyRollover).toHaveBeenCalledWith({ organizationId: 'org-1', id: 'rollover-9' }));
    expect(
      await screen.findByText(
        ACADEMIC_YEAR_METIN.sonuc.metin({ terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 }, 1, '2027-2028'),
      ),
    ).toBeInTheDocument();

    // G86-B (C8) — sonuç adımında "Kura dönemini aç" GÖRÜNÜR.
    expect(
      await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.kuraGit }),
    ).toBeInTheDocument();
  });

  it('cari yılı elle değiştir → saveOrganizationSettings çağrılır + başarı toast\'ı', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedSaveOrganizationSettings.mockResolvedValue({ currentAcademicYear: '2030-2031' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(ACADEMIC_YEAR_METIN.cariYil.etiket);
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.cariYil.elleDegistir }));

    const input = screen.getByLabelText(ACADEMIC_YEAR_METIN.cariYil.etiket, { exact: false });
    await user.clear(input);
    await user.type(input, '2030-2031');
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.cariYil.kaydet }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: ACADEMIC_YEAR_METIN.cariYil.onay.onayla }));

    await waitFor(() => expect(mockedSaveOrganizationSettings).toHaveBeenCalledWith('org-1', '2030-2031'));
    await screen.findByText(ACADEMIC_YEAR_METIN.cariYil.kaydedildi);
  });

  // G78 K19-b (Sonnet-A, BA6) — "Taslaktan devam et" gerçek geri yükleme:
  // `useDevir` MOCK'LANMAZ (yalnız fetchRollovers/fetchRolloverRoster üzerinden
  // beslenir), bu yüzden kırmızı-önce ÜRETİLEMEZ — rota dosyası (Dalga A'da
  // doğru kablolandı) KAPSAM DIŞI, bu iki test yalnız DAVRANIŞSAL regresyon
  // kilididir (raporda not: kırmızı kanıtı Opus mutasyonu (e) ile üretilecek).
  it('taslak varken düğme kaydedilmiş taslağın planını geri yükler (roster varsayılanı DEĞİL)', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({
        id: 'r-taslak',
        status: 'draft',
        fromYear: '2026-2027',
        toYear: '2027-2028',
        appliedAt: null,
        resultHash: 'h1',
        criteria: {
          plan: [
            {
              key: 'y-1',
              name: 'Taslak Papatya',
              capacity: 15,
              ageGroup: null,
              locationId: null,
              shift: null,
              color: null,
              sourceClassId: null,
            },
          ],
          kurallar: { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null },
          seed: 'a'.repeat(64),
          referansTarihi: '2026-09-01',
        },
      }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.devamEt }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    expect(screen.getByDisplayValue('Taslak Papatya')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Kelebekler')).not.toBeInTheDocument();
  });

  it('taslak yokken düğme roster\'dan türetilmiş varsayılan planla başlar', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedFetchRollovers.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    expect(screen.getByDisplayValue('Kelebekler')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Taslak Papatya')).not.toBeInTheDocument();
  });

  it('devir geçmişinde "Uygulandı" ve "Taslak" rozetleri gösterilir', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({ id: 'r-1', status: 'applied', fromYear: '2025-2026', toYear: '2026-2027' }),
      rolloverOzeti({ id: 'r-2', status: 'draft', fromYear: '2026-2027', toYear: '2027-2028', appliedAt: null }),
    ]);
    renderPage();

    await screen.findByText(ACADEMIC_YEAR_METIN.gecmis.satir('2025-2026', '2026-2027'));
    expect(screen.getByText(ACADEMIC_YEAR_METIN.gecmis.durum.applied)).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.gecmis.durum.draft)).toBeInTheDocument();
  });

  // G80 K7 — sihirbaz açıldığında son uygulanan devirden 30 günden az
  // geçtiyse hatırlatma gösterilir (ENGELLEYİCİ DEĞİL — bu roster'ın
  // `uygulanmisDevirVar`ı (Devret düğmesini kilitleyen AYRI alan —
  // 'uygulanmış devir varken devret düğmesi kapalı …' testi) FALSE kaldığından düğme burada etkindir).
  it('son uygulanan devirden 5 gün geçtiyse sihirbaz açılınca "30 gün" uyarısı GÖRÜNÜR', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    const besGunOnce = new Date(Date.now() - 5 * 86_400_000).toISOString();
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({
        id: 'r-yakin',
        status: 'applied',
        fromYear: '2025-2026',
        toYear: '2026-2027',
        appliedAt: besGunOnce,
      }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    expect(screen.getByText(ACADEMIC_YEAR_METIN.devret.sonDevirYakin(5, '2026-2027'))).toBeInTheDocument();
  });

  it('son uygulanan devirden 40 gün geçtiyse sihirbaz açılınca "30 gün" uyarısı YOK', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    const kirkGunOnce = new Date(Date.now() - 40 * 86_400_000).toISOString();
    mockedFetchRollovers.mockResolvedValue([
      rolloverOzeti({
        id: 'r-uzak',
        status: 'applied',
        fromYear: '2025-2026',
        toYear: '2026-2027',
        appliedAt: kirkGunOnce,
      }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    expect(screen.queryByText(ACADEMIC_YEAR_METIN.devret.sonDevirYakin(40, '2026-2027'))).not.toBeInTheDocument();
  });

  // G88-D (Sonnet-B) — Adım 3 (Önizleme) açık borç uyarısı: mezun kararlı VE
  // açık faturalı çocuk roster'da varken uyarı GÖRÜNÜR (başlık + açıklama +
  // satır + `/fees` bağlantısı).
  it('önizleme adımında mezun kararlı açık faturalı çocuk için açık borç uyarısı GÖRÜNÜR', async () => {
    mockedFetchRoster.mockResolvedValue(
      rosterVerisi({
        cocuklar: [
          rolloverChild({
            childId: 'child-borc',
            firstName: 'Zeynep',
            lastName: 'Kaya',
            acikFaturaSayi: 1,
            acikFaturaTutar: 750,
          }),
        ],
      }),
    );
    mockedDevirOner.mockResolvedValue({
      kararlar: [{ childId: 'child-borc', karar: 'mezun', classKey: null }],
      ozet: { terfi: 0, sinifsiz: 0, mezun: 1, ayrildi: 0 },
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.karar.yenidenUret });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.onizleme.baslik });
    expect(
      await screen.findByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.baslik(1, formatTutar(750))),
    ).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.aciklama)).toBeInTheDocument();
    expect(screen.getByText(`Zeynep Kaya · ${formatTutar(750)}`)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: ACADEMIC_YEAR_METIN.onizleme.acikBorc.aidatEkrani }),
    ).toHaveAttribute('href', '/fees');
  });

  // NEGATİF — açık faturası olmayan roster'da uyarı GÖRÜNMEZ.
  it('önizleme adımında açık fatura yokken açık borç uyarısı GÖRÜNMEZ', async () => {
    mockedFetchRoster.mockResolvedValue(rosterVerisi());
    mockedDevirOner.mockResolvedValue({
      kararlar: [{ childId: 'child-1', karar: 'terfi', classKey: 'k-class-1' }],
      ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.devret.dugme }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.plan.baslik });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    await screen.findByRole('button', { name: ACADEMIC_YEAR_METIN.karar.yenidenUret });
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.ileri }));

    await screen.findByRole('heading', { name: ACADEMIC_YEAR_METIN.onizleme.baslik });
    expect(screen.queryByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.aciklama)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: ACADEMIC_YEAR_METIN.onizleme.acikBorc.aidatEkrani }),
    ).not.toBeInTheDocument();
  });
});
