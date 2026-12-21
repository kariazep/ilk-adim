import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// components/ui/ilerleme-cubugu.tsx — G45 Faz 2 (spec §7). evrak-ozet.tsx'te
// el yazımı duran ilerleme çubuğunun bileşene çıkarılmış hâli. Dinamik
// genişlik `style={{ width }}` ile verilir: design-guard'ın ARBITRARY_PX
// kuralı Tailwind sınıfını (`w-[42%]`) yasaklar, satır içi stil onaylı yoldur.
const dolguBicim = cva('h-full rounded-full transition-all', {
  variants: {
    tone: {
      default: 'bg-natural-sage',
      success: 'bg-semantic-success',
      warning: 'bg-semantic-warning',
      danger: 'bg-semantic-danger',
    },
  },
  defaultVariants: { tone: 'default' },
});

const kanalBicim = cva('w-full overflow-hidden rounded-full bg-natural-border-subtle', {
  variants: { size: { sm: 'h-1.5', md: 'h-2' } },
  defaultVariants: { size: 'md' },
});

export interface IlerlemeCubuguProps
  extends VariantProps<typeof dolguBicim>,
    VariantProps<typeof kanalBicim> {
  deger: number;
  enBuyuk?: number;
  etiket: string;
  className?: string;
}

export const IlerlemeCubugu = forwardRef<HTMLDivElement, IlerlemeCubuguProps>(
  ({ deger, enBuyuk = 100, tone, size, etiket, className }, ref) => {
    const ustSinir = enBuyuk > 0 ? enBuyuk : 100;
    const kirpilmis = Math.min(Math.max(deger, 0), ustSinir);
    const yuzde = (kirpilmis / ustSinir) * 100;

    return (
      <div
        ref={ref}
        role="progressbar"
        aria-label={etiket}
        aria-valuenow={kirpilmis}
        aria-valuemin={0}
        aria-valuemax={ustSinir}
        className={cn(kanalBicim({ size }), className)}
      >
        <div data-testid="ilerleme-dolgu" className={dolguBicim({ tone })} style={{ width: `${yuzde}%` }} />
      </div>
    );
  },
);
IlerlemeCubugu.displayName = 'IlerlemeCubugu';
