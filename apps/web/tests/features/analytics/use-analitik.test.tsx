// apps/web/tests/features/analytics/use-analitik.test.tsx — G87 Dalga B
// Sonnet-A. `useAnalitik`in üç sorgusu: `supabase.rpc` DOĞRUDAN mock'lanır
// (yalnız `fetchAnalyticsX`i değil, gerçek RPC adı + argümanlarını ölçmek
// için — `api.ts` GERÇEK kalır), org yokken rpc HİÇ ÇAĞRILMAZ, şemaya
// uymayan dönüşte sorgu `isError` olur.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../../src/lib/query';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';

vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import { useOrganization } from '../../../src/hooks/use-organization';
import { supabase } from '../../../src/lib/supabase';
import { useAnalitik } from '../../../src/features/analytics/use-analitik';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedRpc = vi.mocked(supabase.rpc);

function membership(): Membership {
  return { organizationId: 'org-1', role: 'owner', organization: { id: 'org-1', name: 'Demo', logoUrl: null } };
}
function orgValue(): OrganizationContextValue {
  const m = membership();
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function wrapper() {
  const client = createQueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const ARALIK = { from: '2026-09-01', to: '2026-09-23' };

const ATTENDANCE = {
  ozet: { oran: 82.4, onceki_oran: 80, isaretli_gun: 10, okul_gunu: 20 },
  seri: [],
  siniflar: [],
  devamsizlar: [],
  mazeret: { pending: 0, approved: 0, rejected: 0 },
};
const CHILDREN = {
  ozet: { aktif: 40, yeni_kayit: 3, onceki_yeni_kayit: 2 },
  yeni_kayit_seri: [],
  durum: { active: 40, on_leave: 0, graduated: 0, left: 0 },
  yas_grubu: [],
  kampus: [],
  doluluk: [],
};
const CARDS = {
  tahsilat: { faturalanan: 1000, tahsil: 800, oran: 80, onceki_oran: 75, gecikmis: 2 },
  kura: null,
};

const RPC_VERI: Record<string, unknown> = {
  analytics_attendance: ATTENDANCE,
  analytics_children: CHILDREN,
  analytics_cards: CARDS,
};

function rpcYaniti(fn: string) {
  return Promise.resolve({ data: RPC_VERI[fn], error: null });
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedRpc.mockImplementation(((fn: string) => rpcYaniti(fn)) as unknown as typeof supabase.rpc);
});

describe('useAnalitik — üç RPC doğru argümanlarla çağrılır', () => {
  it('p_org/p_from/p_to/p_location_id TAM eşleşir (kampüs verilince)', async () => {
    const { result } = renderHook(() => useAnalitik(ARALIK, 'loc-1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.attendance.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.cards.isSuccess).toBe(true));

    expect(mockedRpc).toHaveBeenCalledWith('analytics_attendance', {
      p_org: 'org-1',
      p_from: '2026-09-01',
      p_to: '2026-09-23',
      p_location_id: 'loc-1',
    });
    expect(mockedRpc).toHaveBeenCalledWith('analytics_children', {
      p_org: 'org-1',
      p_from: '2026-09-01',
      p_to: '2026-09-23',
      p_location_id: 'loc-1',
    });
    expect(mockedRpc).toHaveBeenCalledWith('analytics_cards', {
      p_org: 'org-1',
      p_from: '2026-09-01',
      p_to: '2026-09-23',
      p_location_id: 'loc-1',
    });
    // Y4-5a (F2) — İletişim bloğunun RPC'si kalktı: yalnız üç RPC çağrılır.
    expect(mockedRpc.mock.calls.map(([fn]) => fn).sort()).toEqual([
      'analytics_attendance',
      'analytics_cards',
      'analytics_children',
    ]);
  });

  it('locationId VERİLMEZSE p_location_id: null gönderilir', async () => {
    const { result } = renderHook(() => useAnalitik(ARALIK), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.cards.isSuccess).toBe(true));

    expect(mockedRpc).toHaveBeenCalledWith(
      'analytics_attendance',
      expect.objectContaining({ p_location_id: null }),
    );
    expect(mockedRpc).toHaveBeenCalledWith('analytics_cards', expect.objectContaining({ p_location_id: null }));
  });
});

describe('useAnalitik — org kapısı', () => {
  it('org yokken (orgId undefined) supabase.rpc HİÇ ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue({
      status: 'ready',
      memberships: [],
      organization: null,
      setActiveOrganization: vi.fn(),
      refetch: vi.fn(),
    });
    renderHook(() => useAnalitik(ARALIK), { wrapper: wrapper() });
    await Promise.resolve();
    expect(mockedRpc).not.toHaveBeenCalled();
  });
});

describe('useAnalitik — şema hatası', () => {
  it('RPC şemaya uymayan veri dönerse ilgili sorgu isError olur (diğerleri etkilenmez)', async () => {
    mockedRpc.mockImplementation(((fn: string) => {
      if (fn === 'analytics_attendance') return Promise.resolve({ data: { yanlis: true }, error: null });
      return rpcYaniti(fn);
    }) as unknown as typeof supabase.rpc);

    const { result } = renderHook(() => useAnalitik(ARALIK), { wrapper: wrapper() });

    // `createQueryClient` varsayılanı `retry: 1` — hatadan `isError`e geçiş
    // bir yeniden deneme gecikmesi (~1 s) taşır, RTL'in varsayılan `waitFor`
    // zaman aşımı (1000 ms) bazen bunu KAÇIRIR (`tests/routes/
    // finance-analytics.test.tsx`teki AYNI `{ timeout: 3000 }` kalıbı).
    await waitFor(() => expect(result.current.attendance.isError).toBe(true), { timeout: 3000 });
    await waitFor(() => expect(result.current.children.isSuccess).toBe(true));
  });

  it('RPC hata dönerse (error alanı dolu) sorgu isError olur', async () => {
    mockedRpc.mockImplementation(((fn: string) => {
      if (fn === 'analytics_cards') return Promise.resolve({ data: null, error: { message: 'boom' } });
      return rpcYaniti(fn);
    }) as unknown as typeof supabase.rpc);

    const { result } = renderHook(() => useAnalitik(ARALIK), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.cards.isError).toBe(true), { timeout: 3000 });
    expect(result.current.cards.error?.message).toBe('boom');
  });
});
