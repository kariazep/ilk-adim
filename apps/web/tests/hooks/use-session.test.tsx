import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
  },
}));

import { supabase } from '../../src/lib/supabase';
import { SessionProvider, useSession } from '../../src/hooks/use-session';

const getSession = vi.mocked(supabase.auth.getSession);
const onAuthStateChange = vi.mocked(supabase.auth.onAuthStateChange);

function StatusProbe() {
  const { status } = useSession();
  return <p>durum: {status}</p>;
}

// G42 Task 2 (K1) — SessionProvider artık useQueryClient() çağırır, bu yüzden
// her render bir QueryClientProvider gerektirir (providers.tsx'teki gerçek
// iç içelemeyi yansıtır).
function renderWithProvider(children: ReactNode) {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>,
  );
}

const FAKE_SESSION = { user: { id: 'u1' } } as unknown as Session;

describe('useSession', () => {
  let authCallback: ((event: string, session: Session | null) => void) | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    onAuthStateChange.mockImplementation((cb) => {
      authCallback = cb as typeof authCallback;
      return { data: { subscription: { unsubscribe: vi.fn() } } } as unknown as ReturnType<
        typeof supabase.auth.onAuthStateChange
      >;
    });
  });

  it('başlangıçta loading, getSession sonucu oturum yoksa anonymous', async () => {
    let resolve!: (v: Awaited<ReturnType<typeof supabase.auth.getSession>>) => void;
    getSession.mockReturnValue(new Promise((r) => { resolve = r; }) as ReturnType<typeof supabase.auth.getSession>);
    renderWithProvider(<StatusProbe />);
    expect(screen.getByText('durum: loading')).toBeInTheDocument();
    await act(async () => { resolve({ data: { session: null }, error: null }); });
    expect(screen.getByText('durum: anonymous')).toBeInTheDocument();
  });

  it('oturum varsa authenticated', async () => {
    getSession.mockResolvedValue({ data: { session: FAKE_SESSION }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    renderWithProvider(<StatusProbe />);
    await waitFor(() => expect(screen.getByText('durum: authenticated')).toBeInTheDocument());
  });

  it('onAuthStateChange değişimi durumu günceller (giriş → çıkış)', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    renderWithProvider(<StatusProbe />);
    await waitFor(() => expect(screen.getByText('durum: anonymous')).toBeInTheDocument());
    act(() => authCallback?.('SIGNED_IN', FAKE_SESSION));
    expect(screen.getByText('durum: authenticated')).toBeInTheDocument();
    act(() => authCallback?.('SIGNED_OUT', null));
    expect(screen.getByText('durum: anonymous')).toBeInTheDocument();
  });

  it('provider dışında kullanılırsa anlaşılır hata fırlatır', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<StatusProbe />)).toThrow(/SessionProvider/);
    spy.mockRestore();
  });
});
