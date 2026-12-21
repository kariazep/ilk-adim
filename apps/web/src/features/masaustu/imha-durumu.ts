import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ImhaDurumu, ImhaSayilari } from '@shared/masaustu-kopru';
import { masaustuKoprusu } from '../../lib/masaustu';
import { privacyKeys } from '../privacy/api';

// features/masaustu/imha-durumu.ts — Y7-3 kartı G13, G14: saklama süresi dolan kayıtların sayısı. Sayıyı yalnız ana
// süreç bilir (silme işlevlerinin kuru koşusu); arayüz köprünün `imhaDurumu()` üyesine sorar, kural yazmaz. Üstteki
// şerit ve KVKK ayarlarındaki kart aynı sorguyu paylaşır. Köprü yoksa (tarayıcı) sorgu hiç koşmaz; köprü hata verirse
// durum `{ tamam: false }`tır (şerit çizilmez, kart "okunamadı" der).
//
// Sorgu saklama süresi kaydedilince, onaydan ve ertelemeden sonra geçersiz kılınır.

export const IMHA_DURUMU_ANAHTARI = ['masaustu', 'imha-durumu'] as const;

// Onay ve erteleme işlem kaydına satır yazar; liste her filtrede tazelensin diye anahtarın filtresiz öneki kullanılır.
// `privacyKeys.auditEntries` anahtarında son elemanın filtre olduğu varsayılır (test sabitler).
export const islemKaydiListesiOneki = (orgId: string) => privacyKeys.auditEntries(orgId, '').slice(0, -1);

const TAZE_MS = 10 * 60_000;
const YENILEME_MS = 60 * 60_000;

export function imhaToplami(sayilar: ImhaSayilari): number {
  return sayilar.ayrilanCocuk + sayilar.islemKaydi + sayilar.kuraBasvurusu;
}

export function useImhaDurumu(): { durum: ImhaDurumu | null; yukleniyor: boolean; yenile(): Promise<void> } {
  const kopru = masaustuKoprusu();
  const queryClient = useQueryClient();
  const sorgu = useQuery({
    queryKey: IMHA_DURUMU_ANAHTARI,
    queryFn: async (): Promise<ImhaDurumu> => {
      try {
        return (await kopru?.imhaDurumu()) ?? { tamam: false };
      } catch {
        return { tamam: false };
      }
    },
    enabled: kopru !== null,
    staleTime: TAZE_MS,
    refetchInterval: YENILEME_MS,
    // Köprü ağ istemez: bilgisayar internete bağlı değilken de sorulur.
    networkMode: 'always',
  });
  const yenile = useCallback(
    () => queryClient.invalidateQueries({ queryKey: IMHA_DURUMU_ANAHTARI }),
    [queryClient],
  );
  return { durum: sorgu.data ?? null, yukleniyor: kopru !== null && sorgu.isPending, yenile };
}
