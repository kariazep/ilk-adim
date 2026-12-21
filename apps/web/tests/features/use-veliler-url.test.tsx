// apps/web/tests/features/use-veliler-url.test.tsx — G73-A/2 (Sonnet-B).
// Komut kutusu derin bağlantısının (`/guardians?veli=<guardianId>`, spec §2)
// `useVeliler` karşılığı: mount'ta `?veli=` başlangıç `seciliVeliId`'ye
// yazılır VE URL'den (fonksiyonel `setSearchParams` + `replace: true`) silinir
// — `?sekme=` parametresi KORUNARAK. Mock başlığı `tests/features/guardians/
// use-veliler.test.tsx`'in AYNEN kopyası (bu dosya `tests/features/` kökünde
// olduğundan yol derinliği bir eksik: `../../src/...`).
//
// BAĞIMSIZLIK — bu dosya Sonnet-A'nın `features/guardians/{api,messages}.ts`
// dosyalarına bağımlı DEĞİL (yalnız `import type` — api mocklanır); Sonnet-A
// paralel koşuyor olabilir ama bu iki dosya G73-A'da DOKUNULMUYOR.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, render, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, createMemoryRouter, RouterProvider, useSearchParams } from 'react-router';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../src/lib/query';
import type { GuardianRow } from '../../src/features/guardians/api';

vi.mock('../../src/features/guardians/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/guardians/api')>()),
  fetchGuardiansPage: vi.fn(),
  fetchGuardianDetail: vi.fn(),
  updateGuardian: vi.fn(),
  linkGuardianChild: vi.fn(),
  unlinkGuardianChild: vi.fn(),
  fetchChildContactsPage: vi.fn(),
  fetchGuardiansCount: vi.fn(),
  fetchPendingContactsCount: vi.fn(),
}));

vi.mock('../../src/features/privacy/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/privacy/api')>()),
  softDeleteGuardian: vi.fn(),
}));

vi.mock('../../src/features/contacts/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/contacts/api')>()),
  resolveChildContact: vi.fn(),
  updateChildContact: vi.fn(),
  deleteChildContact: vi.fn(),
}));

vi.mock('../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import {
  fetchGuardiansPage,
  fetchGuardianDetail,
  fetchChildContactsPage,
  fetchGuardiansCount,
  fetchPendingContactsCount,
} from '../../src/features/guardians/api';
import { useVeliler } from '../../src/features/guardians/use-veliler';

const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);
const mockedFetchGuardianDetail = vi.mocked(fetchGuardianDetail);
const mockedFetchChildContactsPage = vi.mocked(fetchChildContactsPage);
const mockedFetchGuardiansCount = vi.mocked(fetchGuardiansCount);
const mockedFetchPendingContactsCount = vi.mocked(fetchPendingContactsCount);

function guardianRow(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'g1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: null,
    address: null,
    cocuklar: [],
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function buildWrapper(initialEntries: string[] = ['/guardians']) {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { client, wrapper };
}

// Yalnız test harness'i — mount efektinin URL'den sildiği `veli` (ve
// korunması beklenen `sekme`) parametrelerini AYNI router bağlamından okumak
// için ikinci bir `useSearchParams()` çağrısı (use-veliler.test.tsx'teki `useTestHarness`
// İLE AYNI kalıp).
function useTestHarness(orgId: string) {
  const sonuc = useVeliler(orgId);
  const [searchParams] = useSearchParams();
  return { ...sonuc, urlVeli: searchParams.get('veli'), urlSekme: searchParams.get('sekme') };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchGuardiansPage.mockResolvedValue({ rows: [], nextCursor: null });
  mockedFetchChildContactsPage.mockResolvedValue({ rows: [], nextCursor: null });
  mockedFetchGuardianDetail.mockResolvedValue(guardianRow({ id: 'g1' }));
  mockedFetchGuardiansCount.mockResolvedValue(0);
  mockedFetchPendingContactsCount.mockResolvedValue(0);
});

describe('useVeliler — komut kutusu derin bağlantısı (G73-A)', () => {
  it("`?veli=g1` mount'ta seciliVeliId'yi doldurur VE parametreyi URL'den siler", async () => {
    const { wrapper } = buildWrapper(['/guardians?veli=g1']);
    const { result } = renderHook(() => useTestHarness('org-1'), { wrapper });

    // useState(() => searchParams.get('veli')) — İLK render'da zaten dolu.
    expect(result.current.seciliVeliId).toBe('g1');

    await waitFor(() => expect(result.current.urlVeli).toBeNull());
    expect(result.current.sekme).toBe('veliler');
  });

  it("`?sekme=kisiler&veli=g1` — veli silinir, sekme='kisiler' KORUNUR", async () => {
    const { wrapper } = buildWrapper(['/guardians?sekme=kisiler&veli=g1']);
    const { result } = renderHook(() => useTestHarness('org-1'), { wrapper });

    expect(result.current.seciliVeliId).toBe('g1');
    expect(result.current.sekme).toBe('kisiler');

    await waitFor(() => expect(result.current.urlVeli).toBeNull());
    expect(result.current.urlSekme).toBe('kisiler');
    expect(result.current.sekme).toBe('kisiler');
  });

  it("`veli` parametresi yokken seciliVeliId null kalır, URL değişmez", async () => {
    const { wrapper } = buildWrapper(['/guardians']);
    const { result } = renderHook(() => useTestHarness('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    expect(result.current.seciliVeliId).toBeNull();
    expect(result.current.urlVeli).toBeNull();
    expect(mockedFetchGuardianDetail).not.toHaveBeenCalled();
  });

  it("mount SONRASI URL'e `?veli=g2` eklenince (bileşen YENİDEN MOUNT OLMADAN) seçim güncellenir (G73-A düzeltme turu 1)", async () => {
    // renderHook'un wrapper'ı `RouterProvider`ı SARAMAZ (RouterProvider
    // children'ı YOK SAYAR — kendi route eşleşmesinden render eder) — bu
    // yüzden hook'u doğrudan bir route elemanında çalıştıran bir harness
    // bileşeni + `createMemoryRouter` + imperatif `router.navigate` kullanılır
    // (lottery-applications.test.tsx'teki 'arama param'ı DIŞARIDAN (geri/ileri) değişince …' testi İLE AYNI kalıp: yalnız arama
    // string'i değişen bir navigate, bileşeni YENİDEN MOUNT ETMEZ).
    const client = createQueryClient();
    let latest: ReturnType<typeof useTestHarness> | undefined;
    function Harness() {
      latest = useTestHarness('org-1');
      return null;
    }
    const router = createMemoryRouter([{ path: '/guardians', element: <Harness /> }], {
      initialEntries: ['/guardians'],
    });
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(latest?.seciliVeliId).toBeNull());

    await act(async () => {
      await router.navigate('/guardians?veli=g2');
    });

    await waitFor(() => expect(latest?.seciliVeliId).toBe('g2'));
    await waitFor(() => expect(latest?.urlVeli).toBeNull());
  });
});
