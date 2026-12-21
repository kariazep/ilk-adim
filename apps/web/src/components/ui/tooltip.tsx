import { forwardRef } from 'react';
import type * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3 — Radix Tooltip sarmalayıcıları. Koyu zemin üstüne
// açık metin (token'lı): Content natural-text zemin + raised (açık) metin.
// TooltipProvider tek başına DOM üretmediği (Context.Provider) için
// forwardRef almaz — Select'in Root/Group/Value ihracı ile aynı emsal.
// delayDuration makul bir varsayılanla (500ms) verilir; AppShell (Görev 14)
// tek bir Provider'la sarmalayacak.
export function TooltipProvider({
  delayDuration = 500,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;
}

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export const TooltipContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 rounded-md bg-natural-text px-3 py-2 text-caption text-natural-surface-raised shadow-popover',
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = 'TooltipContent';
