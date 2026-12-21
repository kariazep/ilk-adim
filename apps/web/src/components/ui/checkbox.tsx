import { forwardRef } from 'react';
import type * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

// G113 K-G113-9 — boş kutunun varsayılan kenarlığı natural-border-strong
// (WCAG 1.4.11: beyaz kartta 3.66:1); işaretli durum natural-sage AYNEN.
const checkboxVariants = cva(
  'peer inline-flex size-5 shrink-0 items-center justify-center rounded-md border bg-natural-surface-raised ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50 ' +
    'data-[state=checked]:border-natural-sage data-[state=checked]:bg-natural-sage',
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

export interface CheckboxProps
  extends React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
    VariantProps<typeof checkboxVariants> {}

export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, error, ...props }, ref) => (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn(checkboxVariants({ error }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-4 text-natural-surface-raised" aria-hidden />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  ),
);
Checkbox.displayName = 'Checkbox';
