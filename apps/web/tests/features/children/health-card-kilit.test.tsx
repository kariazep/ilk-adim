// apps/web/tests/features/children/health-card-kilit.test.tsx
// Y6-7 kartı K-Y6-20 envanter 5, G8, P2-3 / P2-4 — öğrenci ekleme / düzenleme formundaki Sağlık kartı
// (`HealthCard`): masaüstünde disk şifrelemesi açık değilken kartın içi "kilitli" durumunu gösterir, sağlık profili
// HİÇ okunmaz ve sağlık "Kaydet" düğmesi çizilmez. Formun öbür alanları kaydedilir; sağlık verisi rızası kutusu
// (`HealthConsentCheckbox`, rıza sağlık bilgisi değildir) çalışmaya devam eder.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import type { ChildFormInput } from '@shared/children';
import type { OrganizationContextValue } from '../../../src/hooks/use-organization';

vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/health/api')>();
  return { ...actual, fetchHealthProfile: vi.fn(), saveHealthProfile: vi.fn() };
});
vi.mock('../../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/privacy/api')>();
  return { ...actual, fetchChildConsents: vi.fn(), grantConsent: vi.fn(), revokeConsent: vi.fn() };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { fetchHealthProfile, EMPTY_HEALTH_PROFILE } from '../../../src/features/health/api';
import { HEALTH_METIN } from '../../../src/features/health/messages';
import { fetchChildConsents, grantConsent } from '../../../src/features/privacy/api';
import { ChildForm } from '../../../src/features/children/components/child-form';
import { UI_METIN } from '../../../src/components/ui/messages';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { createQueryClient } from '../../../src/lib/query';

const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);
const mockedFetchChildConsents = vi.mocked(fetchChildConsents);
const mockedGrantConsent = vi.mocked(grantConsent);

function sahteKopru(ilk: DiskSifrelemeDurumu) {
  let durum = ilk;
  window.ilkadim = {
    diskSifreleme: vi.fn(async () => durum),
    diskSifrelemeYenile: vi.fn(async () => durum),
  } as unknown as IlkadimKoprusu;
  return { degistir: (yeni: DiskSifrelemeDurumu) => (durum = yeni) };
}

const DEGERLER: Partial<ChildFormInput> = {
  firstName: 'Ali',
  lastName: 'Yılmaz',
  birthDate: '2020-05-10',
  status: 'active',
  guardians: [
    {
      fullName: 'Ayşe Yılmaz',
      phone: '05551234567',
      email: '',
      relation: 'anne',
      isPrimary: true,
      canPickup: true,
      isEmergencyContact: true,
      isLegalRepresentative: true,
      receivesNotifications: true,
    },
  ],
};

function formuCiz(onSubmit = vi.fn()) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={onSubmit}
        defaultValues={DEGERLER}
        childId="child-1"
      />
    </QueryClientProvider>,
  );
  return onSubmit;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useOrganization).mockReturnValue({
    status: 'ready',
    memberships: [],
    organization: {
      organizationId: 'org-1',
      role: 'owner',
      organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
    },
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  } satisfies OrganizationContextValue);
  mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
  mockedFetchChildConsents.mockResolvedValue([]);
});

afterEach(() => {
  delete window.ilkadim;
});

describe('HealthCard — sağlık kilidi (Y6-7)', () => {
  it('envanter 5: kilitliyken sağlık bölümü kilitli, profil okunmaz, sağlık kaydet düğmesi yok', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    formuCiz();
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: MASAUSTU_METIN.diskSifreleme.nasilAcilir })).toBeInTheDocument();
    expect(screen.queryByLabelText(HEALTH_METIN.alanlar.bloodType.etiket)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: HEALTH_METIN.kaydet })).not.toBeInTheDocument();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
  });

  it('envanter 5: kilitliyken formun sağlık dışı alanları kaydedilir', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    const user = userEvent.setup();
    const onSubmit = formuCiz();
    await screen.findByText(UI_METIN.kilitli.baslik);
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ firstName: 'Ali', lastName: 'Yılmaz' }));
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
  });

  it('envanter 5: kilitliyken sağlık verisi rızası kutusu çalışır', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedGrantConsent.mockResolvedValue('consent-1');
    const user = userEvent.setup();
    formuCiz();
    await screen.findByText(UI_METIN.kilitli.baslik);
    const rizaEtiketi = await screen.findByText(HEALTH_METIN.riza.etiket);
    const rizaKutusu = rizaEtiketi.closest('label')?.querySelector('button[role="checkbox"]');
    if (!rizaKutusu) throw new Error('Rıza kutusu bulunamadı');
    await waitFor(() => expect(rizaKutusu).toBeEnabled());
    await user.click(rizaKutusu);
    await waitFor(() =>
      expect(mockedGrantConsent).toHaveBeenCalledWith({
        organizationId: 'org-1',
        childId: 'child-1',
        consentType: 'health_data',
      }),
    );
  });

  it('köprü yanıtı gelmeden iskelet görünür, kilitli durum ve profil sorgusu yok', () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(() => new Promise<DiskSifrelemeDurumu>(() => {})),
      diskSifrelemeYenile: vi.fn(),
    } as unknown as IlkadimKoprusu;
    formuCiz();
    expect(screen.queryByText(UI_METIN.kilitli.baslik)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(HEALTH_METIN.alanlar.bloodType.etiket)).not.toBeInTheDocument();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
  });

  it('kilit kalkınca sağlık alanları sayfa yenilenmeden gelir', async () => {
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    formuCiz();
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(await screen.findByLabelText(HEALTH_METIN.alanlar.bloodType.etiket)).toBeInTheDocument();
    expect(mockedFetchHealthProfile).toHaveBeenCalled();
  });
});
