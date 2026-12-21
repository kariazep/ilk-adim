import { QueryClient } from '@tanstack/react-query';

// teknik-mimari.md §10.2 — tüm okuma TanStack Query. Varsayılanlar:
// retry 1 (auth/RLS hatasında üç kez denemek anlamsız), staleTime 30 sn,
// odak değişiminde otomatik refetch kapalı (tablet kullanımında gürültü).
// Bu dosya YAPRAK kalır (`features/` ASLA ithal etmez).
// networkMode 'always' (Y7-10, G1): veritabanı aynı bilgisayardadır; kütüphanenin varsayılanı ('online') internet
// kesilince sorguyu ve kaydetmeyi bağlantı dönene dek bekletir, ekranlar yükleniyor iskeletinde kalırdı.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        networkMode: 'always',
      },
      mutations: {
        networkMode: 'always',
      },
    },
  });
}
