import { forwardRef } from 'react';
import type * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3 — Card ailesi: yüzeyi kaldırılmış (raised) kart +
// alt bölümler, yastık köşe (Aşama 16 Dalga 0 Görev 5). TEK varyant ekseni
// `interactive`: Card hem statik bilgi kartlarında (Stat/form bölümleri —
// çoğunluk) hem tıklanabilir liste öğelerinde (Link sarmalı —
// ör. sınıf kartı, günlük rapor satırı) kullanılıyor; hover-lift (kalkma +
// büyüyen gölge) bir etkileşim İPUCU olduğundan yalnız `interactive` açıkken
// uygulanır — statik kartlarda tıklanabilir yanılsaması YARATILMAZ.
const cardVariants = cva(
  'rounded-2xl border border-natural-border-subtle bg-natural-surface-raised shadow-card',
  {
    variants: {
      interactive: {
        true: 'hover-lift hover:shadow-card-hover',
        false: '',
      },
    },
    defaultVariants: { interactive: false },
  },
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive, ...props }, ref) => (
    <div ref={ref} className={cn(cardVariants({ interactive }), className)} {...props} />
  ),
);
Card.displayName = 'Card';

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-2 p-6', className)} {...props} />
  ),
);
CardHeader.displayName = 'CardHeader';

// G93-B (spec §1.2 B1, teknik-mimari.md §9.4 md.13) — varsayılan h2: kart
// başlığı sayfa H1'inin altında ama önceden ATLANMIŞ bir H2 kademesini
// doldurur (Card çoğu ekranda H1'den sonraki İLK başlık kademesi); `as`
// prop'u iç içe kart/bölüm hiyerarşisinde h3/h4'e düşürmeye izin verir.
export const CardTitle = forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' | 'h4' }
>(({ className, as, ...props }, ref) => {
  const Etiket = as ?? 'h2';
  return <Etiket ref={ref} className={cn('text-subtitle font-semibold text-natural-text', className)} {...props} />;
});
CardTitle.displayName = 'CardTitle';

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('px-6 pb-6', className)} {...props} />,
);
CardContent.displayName = 'CardContent';

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center gap-3 px-6 pb-6', className)} {...props} />
  ),
);
CardFooter.displayName = 'CardFooter';
