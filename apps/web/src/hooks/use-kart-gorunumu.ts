import { useEffect, useState } from 'react';

// hooks/use-kart-gorunumu.ts — G93-C Görev A1. Tablo→kart geçişini tetikleyen
// tek kaynak: `components/ui/veri-tablosu.tsx`in `VeriTablosu`'u bu kancayı
// tüketir (kanca true → YALNIZ kart listesi render eder, false → YALNIZ
// tablo — veri tabloları bu kancayı `VeriTablosu` üzerinden tüketir;
// `EvrakMatrisi` doğrudan tüketir). `useSyncExternalStore` KULLANILMAZ: ilk
// değer `useState` initializer'ında SENKRON hesaplanır (efektte hesaplanırsa
// ilk render tablo→kart sıçrar ve kart testlerinin senkron assert'leri
// kırılır).
export type KartEsigi = 'md' | 'lg';

const SORGULAR: Record<KartEsigi, string> = {
  md: '(max-width: 767.98px)',
  lg: '(max-width: 1023.98px)',
};

function eslesirMi(sorgu: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(sorgu).matches
    : false;
}

export function useKartGorunumu(esik: KartEsigi = 'md'): boolean {
  const sorgu = SORGULAR[esik];
  const [deger, setDeger] = useState<boolean>(() => eslesirMi(sorgu));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(sorgu);
    setDeger(mql.matches);
    const dinle = (e: { matches: boolean }) => setDeger(e.matches);
    mql.addEventListener('change', dinle);
    return () => mql.removeEventListener('change', dinle);
  }, [sorgu]);

  return deger;
}
