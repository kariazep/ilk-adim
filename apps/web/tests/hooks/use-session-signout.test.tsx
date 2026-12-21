// G42 Task 2 (K1) — oturum düşünce (SIGNED_OUT) org-kapsamlı önbellek temizlenir: önceki
// oturumun verisi görünmesin. Y7-7 (G8) — çıkış düğmesi yok; olay belirteç yenilenemeyince gelir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const authCallbacks: Array<(event: string, session: unknown) => void> = [];
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn((cb: (e: string, s: unknown) => void) => {
        authCallbacks.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },
  },
}));

import { SessionProvider } from '../../src/hooks/use-session';

function kur(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <p>çocuk</p>
      </SessionProvider>
    </QueryClientProvider>,
  );
}

describe('SessionProvider — SIGNED_OUT önbellek temizliği (G42 K1)', () => {
  beforeEach(() => {
    authCallbacks.length = 0;
    vi.clearAllMocks();
  });

  it('SIGNED_OUT olayında org önbelleği temizlenir', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['org', 'org-1', 'children'], [{ id: 'cocuk-1' }]);
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_OUT', null));
    await waitFor(() =>
      expect(queryClient.getQueryData(['org', 'org-1', 'children'])).toBeUndefined(),
    );
  });

  // Y7-7 (G8) — giriş ekranına ait tek-seferlik sekme işaretinin temizliği
  // giriş ekranıyla birlikte kalktı: SIGNED_OUT yalnız önbelleği düşürür,
  // sekme deposuna dokunmaz.
  it('SIGNED_OUT olayında sessionStorage\'a dokunulmaz (giriş işareti temizliği kalktı)', async () => {
    const queryClient = new QueryClient();
    sessionStorage.setItem('anaokulu.giris-rol-kontrol', 'owner');
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_OUT', null));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(sessionStorage.getItem('anaokulu.giris-rol-kontrol')).toBe('owner');
    sessionStorage.clear();
  });

  it('SIGNED_IN olayında önbellek TEMİZLENMEZ', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['org', 'org-1', 'children'], [{ id: 'cocuk-1' }]);
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_IN', { user: { id: 'u2' } }));
    expect(queryClient.getQueryData(['org', 'org-1', 'children'])).toEqual([{ id: 'cocuk-1' }]);
  });
});
