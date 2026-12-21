import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { okuTema, uygulaTema, type Tema } from '../lib/theme';

// hooks/use-theme.ts — G16: tema artık İKİ yüzeyden değiştirilebilir
// (sidebar footer'daki ThemeToggle + Ayarlar → Profilim'deki Tema ayarı;
// 07 raporu §3 grup 4 — iki yüzey TEK depo, tekrar değil). Eski hali
// bileşen-yerel useState taşıyordu; iki eşzamanlı örnek birbirinden
// habersizdi (birinden geçiş yapınca diğerinin etiketi bayat kalırdı).
// Modül-düzeyi küçük bir depo + useSyncExternalStore ile tüm örnekler aynı
// değeri okur, değişiklik hepsine yayılır. İlk boyama public/theme-init.js'te
// (CSP nedeniyle ayrı dosya) — burada mount'ta yeniden uygulama GEREKMEZ.
let mevcutTema: Tema | null = null;
const dinleyiciler = new Set<() => void>();

function oku(): Tema {
  if (mevcutTema === null) mevcutTema = okuTema();
  return mevcutTema;
}

function abone(dinleyici: () => void): () => void {
  dinleyiciler.add(dinleyici);
  return () => {
    dinleyiciler.delete(dinleyici);
  };
}

function ayarlaVeYay(tema: Tema): void {
  mevcutTema = tema;
  uygulaTema(tema);
  for (const dinleyici of dinleyiciler) dinleyici();
}

export function useTheme(): { tema: Tema; degistir: () => void; ayarla: (tema: Tema) => void } {
  const tema = useSyncExternalStore(abone, oku);

  // Kendiliğinden onarım (eski useState halindeki useEffect'in karşılığı —
  // inceleme ÖNEMLİ 3): theme-init.js herhangi bir nedenle çalışmadıysa
  // (engellenen script, deploy hatası) DOM ile state ayrışır — mount'ta bir
  // kez uygulamak idempotent ve ucuzdur, ayrışmayı kapatır.
  useEffect(() => {
    uygulaTema(oku());
  }, []);

  const degistir = useCallback(() => {
    ayarlaVeYay(oku() === 'koyu' ? 'acik' : 'koyu');
  }, []);

  const ayarla = useCallback((yeni: Tema) => {
    ayarlaVeYay(yeni);
  }, []);

  return { tema, degistir, ayarla };
}
