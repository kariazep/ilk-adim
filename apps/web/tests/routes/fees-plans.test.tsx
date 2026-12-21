// apps/web/tests/routes/fees-plans.test.tsx
// /fees/plans (Aşama 11 Görev 8) — aidat planları ekranı. classes-list/
// classes-detail.test.tsx kalıbı: api katmanı
// importOriginal ile kısmen mock'lanır (feeKeys/mapFeeError GERÇEK kalır —
// invalidateQueries SPY assert'i üretici fonksiyonla yapılmalı, ham dizi
// literal YASAK — A10 dersi). Durumlar (§10.3): yükleniyor / hata / içerik.
//
// Radix Select (dönem) etkileşimi — classes-detail.test.tsx'teki AYNI
// jsdom pointer-capture/scrollIntoView polyfilleri dosya-yerel kopyalanır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { FeePlanRow } from '../../src/features/fees/api';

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
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchFeePlans: vi.fn(),
    saveFeePlan: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { feeKeys, fetchFeePlans, saveFeePlan } from '../../src/features/fees/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import FeePlansPage from '../../src/routes/fees/plans';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchFeePlans = vi.mocked(fetchFeePlans);
const mockedSaveFeePlan = vi.mocked(saveFeePlan);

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

function plan(overrides: Partial<FeePlanRow> = {}): FeePlanRow {
  return {
    id: 'plan-1',
    name: 'Tam Gün',
    amount: 5000,
    currency: 'TRY',
    period: 'monthly',
    academicYear: '2026-2027',
    isActive: true,
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/', element: <FeePlansPage /> }], { initialEntries: ['/'] });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G20 Faz 5A — bu ekran kolon YOK (yalnız filtre), tek kampüslü kalıp diğer
// route testleriyle AYNI.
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
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('FeePlansPage — liste render', () => {
  it('ad + formatTutar + dönem etiketi + eğitim yılı + Aktif/Pasif rozeti render eder', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([
      plan({ id: 'plan-1', name: 'Tam Gün', amount: 5000, period: 'monthly', academicYear: '2026-2027', isActive: true }),
      plan({ id: 'plan-2', name: 'Yarım Gün', amount: 3000.5, period: 'yearly', academicYear: null, isActive: false }),
    ]);
    renderPage();

    await screen.findByText('Tam Gün');
    expect(mockedFetchFeePlans).toHaveBeenCalledWith('org-1', 'loc-1');

    const satirlar = screen.getAllByRole('row');
    // satirlar[0] başlık satırı — plan-1 satirlar[1], plan-2 satirlar[2].
    const satir1 = within(satirlar[1]);
    expect(satir1.getByText('Tam Gün')).toBeInTheDocument();
    expect(satir1.getByText(new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(5000))).toBeInTheDocument();
    expect(satir1.getByText(FEES_METIN.planlar.form.donemSecenekleri.monthly)).toBeInTheDocument();
    expect(satir1.getByText('2026-2027')).toBeInTheDocument();
    expect(satir1.getByText(FEES_METIN.planlar.durum.aktif)).toBeInTheDocument();

    const satir2 = within(satirlar[2]);
    expect(satir2.getByText('Yarım Gün')).toBeInTheDocument();
    expect(satir2.getByText(new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(3000.5))).toBeInTheDocument();
    expect(satir2.getByText(FEES_METIN.planlar.form.donemSecenekleri.yearly)).toBeInTheDocument();
    expect(satir2.getByText(FEES_METIN.planlar.durum.pasif)).toBeInTheDocument();
  });

  it('plan yoksa boş-durum gösterir; "Plan Ekle" eylemi var', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(FEES_METIN.planlar.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: FEES_METIN.planlar.bos.eylem })).toBeInTheDocument();
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması FEES_METIN.planlar.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(FEES_METIN.planlar.aciklama)).toBeInTheDocument();
  });
});

describe('FeePlansPage — yükleniyor/hata', () => {
  it('plan sorgusu yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('plan sorgusu hata verirse mesaj + "Tekrar dene" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: FEES_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchFeePlans.mockResolvedValue([plan()]);
    await user.click(tekrarDene);

    await screen.findByText('Tam Gün');
  });
});

describe('FeePlansPage — form doğrulama', () => {
  it('"Plan Ekle" → boş formu kaydetmeye çalışınca doğrulama mesajı ekranda; saveFeePlan ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(FEES_METIN.planlar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.planlar.yeniPlan }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.planlar.form.kaydet }));

    expect(await within(dialog).findByText('Plan adı gerekli')).toBeInTheDocument();
    expect(mockedSaveFeePlan).not.toHaveBeenCalled();
  });
});

describe('FeePlansPage — plan oluştur', () => {
  it('form doldurup Kaydet → saveFeePlan(orgId, payload) çağırır + feeKeys.plans invalidation SPY-KİLİTLİ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([]);
    mockedSaveFeePlan.mockResolvedValue('plan-9');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText(FEES_METIN.planlar.bos.baslik);
    await user.click(screen.getByRole('button', { name: FEES_METIN.planlar.yeniPlan }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.name.etiket, { exact: false }), 'Tam Gün');
    await user.type(within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.amount.etiket, { exact: false }), '5000');
    await user.type(
      within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.academicYear.etiket, { exact: false }),
      '2026-2027',
    );

    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.planlar.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveFeePlan).toHaveBeenCalledWith('org-1', {
        feePlanId: null,
        name: 'Tam Gün',
        amount: 5000,
        period: 'monthly',
        academicYear: '2026-2027',
        isActive: true,
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.plans('org-1') });
    await screen.findByText(FEES_METIN.planlar.form.basariliOlustur);
  });
});

describe('FeePlansPage — plan düzenle', () => {
  it('satırdan "Düzenle" → dialog mevcut değerlerle açılır → submit saveFeePlan(orgId, {feePlanId, ...}) çağırır + invalidation SPY', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchFeePlans.mockResolvedValue([
      plan({ id: 'plan-1', name: 'Tam Gün', amount: 5000, period: 'monthly', academicYear: '2026-2027', isActive: true }),
    ]);
    mockedSaveFeePlan.mockResolvedValue('plan-1');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Tam Gün');
    await user.click(screen.getByRole('button', { name: FEES_METIN.planlar.duzenle }));

    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.name.etiket, { exact: false });
    expect(nameInput).toHaveValue('Tam Gün');
    expect(within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.amount.etiket, { exact: false })).toHaveValue('5000');
    expect(
      within(dialog).getByLabelText(FEES_METIN.planlar.form.alanlar.academicYear.etiket, { exact: false }),
    ).toHaveValue('2026-2027');

    await user.clear(nameInput);
    await user.type(nameInput, 'Tam Gün Yeni');
    await user.click(within(dialog).getByRole('button', { name: FEES_METIN.planlar.form.kaydet }));

    await waitFor(() =>
      expect(mockedSaveFeePlan).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ feePlanId: 'plan-1', name: 'Tam Gün Yeni' }),
      ),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.plans('org-1') });
    await screen.findByText(FEES_METIN.planlar.form.basariliGuncelle);
  });
});
