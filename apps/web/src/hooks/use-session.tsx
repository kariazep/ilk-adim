import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
}

const SessionContext = createContext<SessionContextValue | null>(null);

// teknik-mimari.md §10.1 hooks/useSession — Supabase Auth oturumunun tek
// kaynağı. İlk yüklemede getSession, sonrasında onAuthStateChange aboneliği.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<SessionContextValue>({ status: 'loading', session: null });
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setValue({ status: data.session ? 'authenticated' : 'anonymous', session: data.session });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // G42 Task 2 (K1) — oturum düşünce TÜM React Query önbelleği düşer: ['org', ...]
      // anahtarları kullanıcı-bağımsızdır; önceki oturumun verisi stale-while-revalidate
      // ile görünmesin. Y7-7 (G8) — çıkış düğmesi yok; olay belirteç yenilenemeyince de
      // kütüphaneden gelir. Giriş ekranına ait sekme işaretinin temizliği kalktı.
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
      }
      setValue({ status: session ? 'authenticated' : 'anonymous', session });
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession yalnız <SessionProvider> içinde kullanılabilir');
  return ctx;
}
