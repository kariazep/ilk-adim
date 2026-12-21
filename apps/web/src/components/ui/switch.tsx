import { forwardRef } from 'react';
import type * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// G113 K-G113-9 — kapalı iz bg-natural-border-strong (beyaz düğme noktasıyla
// WCAG 1.4.11: 3.66:1); açık iz natural-sage AYNEN.
const switchVariants = cva(
  'peer inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 bg-natural-border-strong transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:bg-natural-sage',
  {
    variants: {
      error: {
        true: 'border-semantic-danger',
        false: 'border-transparent',
      },
    },
    defaultVariants: { error: false },
  },
);

export interface SwitchProps
  extends React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>,
    VariantProps<typeof switchVariants> {}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(
  ({ className, error, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(switchVariants({ error }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 translate-x-0 rounded-full bg-natural-surface-raised shadow-card transition-transform data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  ),
);
Switch.displayName = 'Switch';
