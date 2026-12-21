import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';
import { ROZET_BICIM } from './badge';

// teknik-mimari.md §9.4 — kategori-kimlik ilkesi (Görev 13 brief): sınıf adı
// bir KİMLİK'tir, DURUM değil — Badge (semantic tone) KULLANILMAZ, kendi
// accent pill'i (bg-class-N/10 + text-class-N) kullanılır. Literal Record —
// dinamik `bg-class-${n}` string'i Tailwind JIT tarafından DERLENEMEZ (kaynak
// taraması yalnız TAM sınıf adlarını literal olarak yakalar).
// G28 Adım 2 Cephe 1 — biçim dizesi (`h-6`/`rounded-lg`/vb.) badge.tsx'teki
// ROZET_BICIM'den import edilir (3 dosyada birebir kopyaydı); görünüm AYNI.
export type ClassColorIndex = 1 | 2 | 3 | 4 | 5 | 6;

const COLOR_CLASSES: Record<ClassColorIndex, string> = {
  1: 'bg-class-1/10 text-class-1',
  2: 'bg-class-2/10 text-class-2',
  3: 'bg-class-3/10 text-class-3',
  4: 'bg-class-4/10 text-class-4',
  5: 'bg-class-5/10 text-class-5',
  6: 'bg-class-6/10 text-class-6',
};

export interface ClassBadgeProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  colorIndex: ClassColorIndex;
  name: string;
}

export const ClassBadge = forwardRef<HTMLSpanElement, ClassBadgeProps>(
  ({ className, colorIndex, name, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(ROZET_BICIM, COLOR_CLASSES[colorIndex], className)}
      {...props}
    >
      {name}
    </span>
  ),
);
ClassBadge.displayName = 'ClassBadge';
