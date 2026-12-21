// apps/web/tests/features/personel-listesi-bos-durum.test.tsx — G93-F-2.
// F Dalgası (`4cf3a12d`) formu bir `Sheet`'e taşıdıktan sonra boş roster
// `EmptyState` eylemi DOM'da artık olmayan bir inline forma `window.scrollTo`
// ile kaydırmaya çalışıyordu (ölü düğme, rapor 90 regresyon bulgusu). Bu
// dosya `PersonelListesi`nin YENİ `onEkle` sözleşmesini kanıtlar: `rows=[]`
// iken `onEkle` verilirse düğme render edilir ve tıklanınca `onEkle` TAM BİR
// KEZ çağrılır; `onEkle` verilmezse düğme HİÇ render edilmez. Mock/fixture kalıbı
// `personel-listesi-vurgu.test.tsx`ten AYNEN kopyalandı (PersonelListesi
// useOrganization/useLocations/supabase/data-export'u KOŞULSUZ çağırır).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';

if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
// G26 S4c reveal akışı — MaskeliDeger `supabase.rpc('log_pii_view', ...)`e
// bağlanır (bu testte tetiklenmez, roster BOŞ; staff.test.tsx İLE AYNI
// gerekçeyle modül-seviyesinde sahtelenir).
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
// G69-C/B — usePersonelPaketi `features/data-export/api.ts`i tüketir;
// gerçek supabase çağrısına düşülmesin diye kısmi mocklanır (staff.test.tsx
// İLE AYNI kalıp).
vi.mock('../../src/features/data-export/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/data-export/api')>()),
  logStaffExport: vi.fn(),
  okuPersonelVerisi: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { createQueryClient } from '../../src/lib/query';
import { PersonelListesi } from '../../src/features/staff-members/components/personel-listesi';
import { STAFF_MEMBERS_METIN } from '../../src/features/staff-members/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);

function membership(): Membership {
  return {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(): OrganizationContextValue {
  const m = membership();
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function locationValue(): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

function renderBos(onEkle?: () => void) {
  const client = createQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <PersonelListesi orgId="org-1" rows={[]} onEkle={onEkle} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('PersonelListesi — boş roster eylemi (G93-F-2)', () => {
  it('onEkle verilirse düğme render edilir ve tıklanınca onEkle BİR KEZ çağrılır', async () => {
    const onEkle = vi.fn();
    const user = userEvent.setup();
    renderBos(onEkle);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.liste.bos.baslik)).toBeInTheDocument();
    const dugme = screen.getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.baslik });
    await user.click(dugme);

    expect(onEkle).toHaveBeenCalledTimes(1);
  });

  it('onEkle VERİLMEZSE boş başlık görünür, düğme render edilmez', async () => {
    renderBos(undefined);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: STAFF_MEMBERS_METIN.ekle.baslik })).toBeNull();
  });
});
