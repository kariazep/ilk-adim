import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './lib/query';
import { SessionProvider } from './hooks/use-session';
import { OrganizationProvider } from './hooks/use-organization';
import { LocationProvider } from './hooks/use-locations';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {/* G20 Faz 4A — LocationProvider OrganizationProvider'ın İÇİNDE
            mount edilir: aktif org'a bağımlı (locations sorgusu orgId ister). */}
        <OrganizationProvider>
          <LocationProvider>{children}</LocationProvider>
        </OrganizationProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
