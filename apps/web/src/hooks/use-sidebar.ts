// apps/web/src/hooks/use-sidebar.ts
// Aşama 16 Dalga 0 Görev 4 — masaüstü sidebar tam-gizleme tercihi (İlkadım
// kalıbı: ikon-only DEĞİL, `md:w-0 overflow-hidden`). Tercih localStorage'a
// yazılır (use-theme.ts / sidebar.tsx'teki `kapaliIdler` ile AYNI dayanıklı
// okuma/yazma kalıbı — bozuk/erişilemez localStorage'da sessizce varsayılana
// döner, yalnız o oturumda kalıcılık kaybolur).
import { useCallback, useState } from 'react';

const ANAHTAR = 'anaokulu_sidebar_gizli';

export function useSidebar(): { gizli: boolean; degistir: () => void } {
  const [gizli, setGizli] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ANAHTAR) === 'true';
    } catch {
      return false;
    }
  });

  const degistir = useCallback(() => {
    setGizli((onceki) => {
      const sonraki = !onceki;
      try {
        localStorage.setItem(ANAHTAR, String(sonraki));
      } catch {
        // Yazılamazsa yalnız bu oturumda geçerli.
      }
      return sonraki;
    });
  }, []);

  return { gizli, degistir };
}
