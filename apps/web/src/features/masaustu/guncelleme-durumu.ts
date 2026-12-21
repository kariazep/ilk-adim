import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { GuncellemeDurumu } from '@shared/masaustu-kopru';
import { masaustuKoprusu } from '../../lib/masaustu';

// features/masaustu/guncelleme-durumu.ts — Y8-5 kartı P3-1, G14, G16: güncellemenin durumu. Ne zaman denetleneceğini,
// indirmeyi ve kurulumu engelleyen nedeni yalnız ana süreç bilir; arayüz köprünün `guncellemeDurumu()` üyesine sorar,
// kural yazmaz. Uyarı şeridi ve Güncelleme sayfası aynı sorguyu paylaşır (`yedek-durumu.ts` düzeni).
//
// Denetlenirken ve indirilirken durum 2 sn'de bir, öbür aşamalarda 5 dakikada bir sorulur. Köprü `null` dönerse (kilit
// açık değil) ya da fırlatırsa sorgu hata durumundadır: şerit çizilmez, sayfa "okunamadı" der. Bu modül kapı sayfasına
// GİRMEZ (sorgu önbelleği ister).

export const GUNCELLEME_DURUMU_ANAHTARI = ['masaustu', 'guncelleme-durumu'] as const;

const SURERKEN_MS = 2_000;
const BOSTA_MS = 5 * 60_000;

function surerMi(durum: GuncellemeDurumu | undefined): boolean {
  return durum?.asama === 'denetleniyor' || durum?.asama === 'indiriliyor';
}

export function useGuncellemeDurumu(): {
  durum: GuncellemeDurumu | null;
  yukleniyor: boolean;
  hata: boolean;
  yenile(): Promise<void>;
} {
  const kopru = masaustuKoprusu();
  const queryClient = useQueryClient();
  const sorgu = useQuery({
    queryKey: GUNCELLEME_DURUMU_ANAHTARI,
    queryFn: async (): Promise<GuncellemeDurumu> => {
      const durum = await kopru?.guncellemeDurumu();
      if (!durum) throw new Error('güncelleme durumu yok');
      return durum;
    },
    enabled: kopru !== null,
    retry: false,
    refetchInterval: (q) => (surerMi(q.state.data) ? SURERKEN_MS : BOSTA_MS),
    // Köprü ağ istemez: bilgisayar ağa bağlı değilken de sorulur.
    networkMode: 'always',
  });
  const yenile = useCallback(
    () => queryClient.invalidateQueries({ queryKey: GUNCELLEME_DURUMU_ANAHTARI }),
    [queryClient],
  );
  return {
    durum: sorgu.data ?? null,
    yukleniyor: kopru !== null && sorgu.isPending && !sorgu.isError,
    hata: sorgu.isError,
    yenile,
  };
}
