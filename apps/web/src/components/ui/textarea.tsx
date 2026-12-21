import { forwardRef } from 'react';
import type * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// G113 — Input ile aynı üç karar: K-G113-9 varsayılan kenarlık
// natural-border-strong; K-G113-10 dokunmatik ekranda 16 px
// (pointer-coarse:text-dokunmatik); C05 placeholder natural-text-secondary.
const textareaVariants = cva(
  'flex min-h-24 w-full rounded-lg border bg-natural-surface-raised px-3 py-2 text-body text-natural-text ' +
    'pointer-coarse:text-dokunmatik placeholder:text-natural-text-secondary resize-y ' +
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

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof textareaVariants> {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(textareaVariants({ error }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
