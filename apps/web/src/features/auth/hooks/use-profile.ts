import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useSession } from '../../../hooks/use-session';

// features/auth/hooks/use-profile.ts — Görev 13 (Topbar). §10.2 istisnası
// (Global Constraints): profil sorgusu üyelik sorgusu gibi org'u ÇÖZEN bir
// sorgu DEĞİL ama org id'siyle ilişkisiz kullanıcı verisi olduğundan aynı
// gerekçeyle `['user', userId, ...]` anahtarıyla başlar (useOrganization'daki
// membershipKeys ile aynı kalıp — bkz. hooks/use-organization.tsx).
//
// `/settings/hesabim` `profileKeys` ve `fetchProfile`'ı buradan import eder —
// form ve Topbar AYNI sorguyu (AYNI anahtar) paylaşır, başarılı submit
// sonrası tek `invalidateQueries` her iki tüketiciyi de tazeler. G16 (07
// raporu S2 kararı) — `phone` SELECT'ten ve tipten çıkarıldı: telefon form
// alanı kaldırıldı, alanı okuyan tek tüketici oydu.
export interface ProfileResult {
  fullName: string | null;
  status: 'loading' | 'ready' | 'error';
}

export interface ProfileData {
  fullName: string | null;
}

interface ProfileRow {
  full_name: string;
}

export const profileKeys = {
  detail: (userId: string) => ['user', userId, 'profile'] as const,
};

export async function fetchProfile(userId: string): Promise<ProfileData> {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .single();
  if (error) throw new Error(error.message);
  const row = data as ProfileRow;
  return { fullName: row.full_name || null };
}

export function useProfile(): ProfileResult {
  const { status: sessionStatus, session } = useSession();
  const userId = session?.user.id;

  const query = useQuery({
    queryKey: profileKeys.detail(userId ?? 'anonim'),
    queryFn: () => fetchProfile(userId as string),
    enabled: sessionStatus === 'authenticated' && Boolean(userId),
  });

  const status: ProfileResult['status'] =
    sessionStatus === 'loading' || (sessionStatus === 'authenticated' && query.isPending)
      ? 'loading'
      : query.isError
        ? 'error'
        : 'ready';

  return { fullName: query.data?.fullName ?? null, status };
}
