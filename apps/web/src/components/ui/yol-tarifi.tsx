import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';

// components/ui/yol-tarifi.tsx — G96 Koşu D1 (plan §6 D1.3; spec §5.4).
// Yardım Merkezi'nin TEK cesur öğesi: yanıt metin yığını değil, numaralı
// dikey adım patikası + sonda altın işaretli varış. Mevcut Patika renkleri
// (`path-done`/`path-next`, app.css @theme) kullanılır — yeni renk/yazı tipi
// YOK, animasyon/transition YOK. `adim-patikasi.tsx` (yatay ilerleme
// göstergesi) İLE KARIŞTIRILMAZ, o değişmez.
export interface YolTarifiProps extends Omit<React.HTMLAttributes<HTMLOListElement>, 'children'> {
  adimlar: readonly string[];
  // Varış yuvası (genelde bir Button asChild + Link); verilmezse varış
  // öğesi HİÇ çizilmez.
  varis?: React.ReactNode;
  // Varış yuvasının üstündeki küçük etiket (ör. "Varış").
  varisEtiketi?: string;
}

export const YolTarifi = forwardRef<HTMLOListElement, YolTarifiProps>(
  ({ adimlar, varis, varisEtiketi, className, ...props }, ref) => {
    if (adimlar.length === 0 && varis == null) return null;

    return (
      <ol ref={ref} className={cn('flex flex-col', className)} {...props}>
        {adimlar.map((adim, i) => {
          const cizgiVar = i < adimlar.length - 1 || varis != null;
          return (
            <li key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-natural-text-strong bg-path-done text-caption font-display font-semibold text-natural-overlay"
                >
                  {i + 1}
                </span>
                {cizgiVar ? <span aria-hidden className="w-0.5 flex-1 bg-path-done" /> : null}
              </div>
              <p className="pb-6 text-body text-natural-text">{adim}</p>
            </li>
          );
        })}
        {varis != null ? (
          <li className="flex gap-3">
            <div className="flex flex-col items-center">
              <span aria-hidden className="size-7 shrink-0 rounded-full bg-path-next ring-4 ring-path-next/40" />
            </div>
            <div className="flex flex-col items-start gap-2">
              {varisEtiketi ? <span className="text-caption text-natural-text-secondary">{varisEtiketi}</span> : null}
              {varis}
            </div>
          </li>
        ) : null}
      </ol>
    );
  },
);
YolTarifi.displayName = 'YolTarifi';
