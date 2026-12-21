import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';

// teknik-mimari.md §10.3 — Yükleniyor durumu: spinner değil, içeriğin iskeleti.
// Varyantsız; genişlik/yükseklik tüketici className'iyle (yalnız Tailwind ölçeği).
export const Skeleton = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      aria-hidden
      // G17 T14 — zemin border-subtle → border: açık temada iki token aynı
      // değerde (görünüm değişmez), koyu temada 3.02:1 ile iskelet görünür.
      className={cn('animate-pulse rounded-lg bg-natural-border', className)}
      {...props}
    />
  ),
);
Skeleton.displayName = 'Skeleton';
