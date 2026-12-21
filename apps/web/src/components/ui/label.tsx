import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

export interface LabelProps extends ComponentPropsWithoutRef<typeof LabelPrimitive.Root> {
  /** Zorunlu alan işareti: görsel yıldız `aria-hidden`, ekran okuyucuya sr-only "(zorunlu)". */
  required?: boolean;
}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required = false, children, ...props }, ref) => (
    <LabelPrimitive.Root
      ref={ref}
      className={cn('text-body font-semibold text-natural-text-secondary', className)}
      {...props}
    >
      {children}
      {required ? (
        <>
          {' '}
          <span aria-hidden className="text-semantic-danger">
            *
          </span>
          <span className="sr-only">{UI_METIN.label.zorunlu}</span>
        </>
      ) : null}
    </LabelPrimitive.Root>
  ),
);
Label.displayName = 'Label';
