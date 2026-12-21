import { createContext, useContext } from 'react';

// G113 Dalga 1 · T5 — sayfa sekmelerinin aktif etiketini sayfa kabuğuna taşıyan bağlam.
// Yazan taraf `SayfaSekmeleri`dir (sayfa-sekmeleri.tsx): aktif sekmenin etiketini
// `ayarla` ile yazar, kaldırılırken `null` ile temizler. Okuyan taraf kabuktur
// (PageContainer, T9): sağlayıcıyı kurar ve `useSekmeBasligi` ile sekme etiketini
// belge başlığına ekler. Bu dosya yalnız bağlamı ve okuma kancasını taşır; sağlayıcı
// bu kartta KURULMAZ. `ayarla` durum güncelleyicisi gibi kararlı bir işlev olmalıdır
// (yazan taraf bağımlılık olarak onu izler, değer nesnesini değil).
export interface SekmeBasligiDegeri {
  etiket: string | null;
  ayarla: (etiket: string | null) => void;
}

export const SekmeBasligiContext = createContext<SekmeBasligiDegeri | null>(null);

// Sağlayıcı yoksa ya da sekme etiketi yazılmamışsa `null` döner.
export function useSekmeBasligi(): string | null {
  return useContext(SekmeBasligiContext)?.etiket ?? null;
}
