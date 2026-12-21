// apps/web/tests/features/use-organization.test.tsx — G78 K6 (rapor 68 #6
// bağlamı, B2.11). `useOrganization().refetch`'in PROVIDER'ın (`OrganizationProvider`)
// HER yeniden render'ında AYNI fonksiyon referansını taşıdığını doğrudan
// doğrular — tüketicilerin (ör. zil poll'u hata verince üyeliği tazeleyen
// `notification-bell.tsx` effect'i) onu bir
// `useEffect` bağımlılığında `eslint-disable-next-line react-hooks/exhaustive-deps`
// OLMADAN güvenle kullanabilmesinin ön koşuludur. Mock kalıbı `tests/hooks/
// use-organization.test.tsx`'teki (KAPSAM DIŞI — yalnız örnek alındı) AYNI
// üç mock: `lib/supabase`, `hooks/use-session`, `components/ui/toast`.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import type { SessionContextValue } from '../../src/hooks/use-session';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));
vi.mock('../../src/hooks/use-session', () => ({
  useSession: vi.fn(),
}));
vi.mock('../../src/components/ui/toast', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { useSession } from '../../src/hooks/use-session';
import { createQueryClient } from '../../src/lib/query';
import { OrganizationProvider, useOrganization } from '../../src/hooks/use-organization';

const mockedUseSession = vi.mocked(useSession);
const mockedFrom = vi.mocked(supabase.from);

const ROWS = [
  { organization_id: 'org-1', role: 'owner', organizations: { id: 'org-1', name: 'Okul Bir', logo_url: null } },
];

function mockMembershipQuery() {
  const eqStatus = vi.fn().mockResolvedValue({ data: ROWS, error: null });
  const eqUser = vi.fn(() => ({ eq: eqStatus }));
  const select = vi.fn(() => ({ eq: eqUser }));
  mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
}

function authenticated(userId = 'u1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

// Sağlayıcı tüketen yardımcı bileşen — her render'da `refetch` referansını
// dışarıdaki diziye yazar (kanıt: `toBe` ile referans karşılaştırması).
const referanslar: Array<() => void> = [];
function Probe(): ReactElement {
  const { status, refetch } = useOrganization();
  referanslar.push(refetch);
  return <p>durum: {status}</p>;
}

function agaci(client: QueryClient): ReactElement {
  return (
    <QueryClientProvider client={client}>
      <OrganizationProvider>
        <Probe />
      </OrganizationProvider>
    </QueryClientProvider>
  );
}

describe('useOrganization — refetch referans kararlılığı (G78 K6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    referanslar.length = 0;
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery();
  });

  it('provider yeniden render olduğunda refetch AYNI referansı korur (rerender sonrası toBe)', async () => {
    const client = createQueryClient();
    const { rerender } = render(agaci(client));
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());

    expect(referanslar.length).toBeGreaterThan(0);
    const ilkRefetch = referanslar[referanslar.length - 1];

    // AYNI client/ağaçla yeniden render — OrganizationProvider'ın kendi
    // hook zincirini (useQuery dahil) yeniden koşturur (React.memo YOK).
    rerender(agaci(client));
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());

    const sonRefetch = referanslar[referanslar.length - 1];
    expect(sonRefetch).toBe(ilkRefetch);
  });
});
