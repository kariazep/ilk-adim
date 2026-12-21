import { forwardRef } from 'react';
import type * as React from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

export const RadioGroup = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root ref={ref} className={cn('flex flex-col gap-3', className)} {...props} />
));
RadioGroup.displayName = 'RadioGroup';

// G113 K-G113-9 — seçilmemiş halkanın varsayılan kenarlığı natural-border-strong
// (WCAG 1.4.11: beyaz kartta 3.66:1); seçili durum natural-sage AYNEN.
const radioItemVariants = cva(
  'peer inline-flex size-5 shrink-0 items-center justify-center rounded-full border bg-natural-surface-raised ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:border-natural-sage',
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

export interface RadioGroupItemProps
  extends React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>,
    VariantProps<typeof radioItemVariants> {}

export const RadioGroupItem = forwardRef<HTMLButtonElement, RadioGroupItemProps>(
  ({ className, error, ...props }, ref) => (
    <RadioGroupPrimitive.Item
      ref={ref}
      className={cn(radioItemVariants({ error }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
        <span className="size-2.5 rounded-full bg-natural-sage" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  ),
);
RadioGroupItem.displayName = 'RadioGroupItem';
