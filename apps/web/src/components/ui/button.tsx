import { forwardRef } from 'react';
import type * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

/* Kontrast notu (plan "Kilitli kararlar"): primary bg-natural-sage + beyaz
   etiket 4.60:1 — AA (G113 K-G113-2: açık temada sage koyulaştı, ton
   korunur; 15px/600 etiket); AA-sıkı akan metin bağlantıları
   natural-accent kullanır.
   G17 T27 — danger: zemin danger-solid (iki temada doygun kırmızı) + etiket
   natural-on-accent (5.62:1; G113 K-G113-2: açık temada danger koyulaştı).
   Primary'nin text-natural-surface-raised etiketi
   BİLEREK korundu: sage koyu temada AÇIK yeşile döner, etiket de yüzeyle
   birlikte koyulaşır (8.62:1) — on-accent (hep beyaz) burada koyu temayı
   BOZARDI (beyaz/açık-yeşil 1.8:1). Yüzey token'ı primary'de işlevsel.
   G93-B — dangerSecondary: metin semantic-danger / zemin natural-surface-raised
   (açık 5.62, koyu ≥ 4.5 — kontrast.test.ts); hover zemini danger-bg (açık
   4.92 — AA; eski AA-altı istisna G113 K-G113-2 ile kapandı).
   G93-B/C0 — dangerSecondary kenarlığı `/40` yarı-saydam DEĞİL, TAM
   `border-semantic-danger`: alfa-kompozit WCAG 1.4.11 3:1 arayüz eşiğinin
   ALTINDAYDI (açık ~1.89, koyu ~2.32 — kontrast.test.ts); tam kenarlık metin
   rengiyle özdeş olduğundan aynı çift zaten ≥ 4.5 (açık 5.62, koyu 7.70).
   G101 — secondary kenarlığı natural-border-strong: eski natural-border beyaz
   kartta 1.24:1 / koyu kartta 1.20:1 idi (WCAG 1.4.11 arayüz eşiği 3:1'in
   altı — düğme sınırı beyaz zeminde algılanmıyordu); yeni natural-border-strong
   beyaz kartta 3.66:1 / koyu kartta 3.54:1 (kontrast.test.ts G101). Uygulama
   genelindeki tüm secondary düğmeler etkilenir; yeni varyant AÇILMADI
   (kullanıcı kararı 2026-10-02). */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-natural-sage text-natural-surface-raised hover:bg-natural-accent',
        secondary:
          'border border-natural-border-strong bg-natural-surface-raised text-natural-text hover:bg-natural-hover',
        ghost: 'text-natural-text-secondary hover:bg-natural-hover hover:text-natural-text',
        danger: 'bg-semantic-danger-solid text-natural-on-accent hover:bg-semantic-danger-solid/90',
        dangerSecondary:
          'border border-semantic-danger bg-natural-surface-raised text-semantic-danger hover:bg-semantic-danger-bg',
      },
      size: {
        sm: 'h-8 px-3 text-caption pointer-coarse:h-11 pointer-coarse:px-4',
        md: 'h-11 px-4 text-body',
        lg: 'h-12 px-6 text-body',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, asChild = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 aria-hidden className="size-4 animate-spin" />
            <span role="status" className="sr-only">{UI_METIN.button.yukleniyor}</span>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';
