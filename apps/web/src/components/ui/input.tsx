import { forwardRef } from 'react';
import type * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// G113 — K-G113-9: varsayılan kenarlık natural-border-strong (WCAG 1.4.11: beyaz
// kartta 3.66:1; natural-border yalnız kart / tablo ayracıdır, kontrol sınırı
// değil). K-G113-10: dokunmatik ekranda 16 px (pointer-coarse:text-dokunmatik) —
// iOS odak yakınlaştırmasını önler. C05: placeholder natural-text-secondary
// (8.04:1; girilen metin natural-text ile ayrışır).
const inputVariants = cva(
  'flex h-11 w-full rounded-lg border bg-natural-surface-raised px-3 text-body text-natural-text ' +
    'pointer-coarse:text-dokunmatik placeholder:text-natural-text-secondary ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      error: {
        true: 'border-semantic-danger',
        false: 'border-natural-border-strong',
      },
    },
    defaultVariants: { error: false },
  },
);

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(inputVariants({ error }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
