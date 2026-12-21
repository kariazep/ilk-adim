import { forwardRef } from 'react';
import type * as React from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3/§9.4 — Radix DropdownMenu sarmalayıcıları (popover
// gölgesi/token'ları). CheckboxItem/RadioItem envanterde yok, sonraya
// bırakıldı (Görev 11 brief). Tehlikeli eylem item'ı (ör. "Sil") için ayrı bir
// varyant prop İCAT EDİLMEZ — tüketici `className="text-semantic-danger"`
// verir (brief §5.2).
export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

export const DropdownMenuContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 rounded-2xl border border-natural-border bg-natural-surface-raised p-1 shadow-popover',
        className,
      )}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
));
DropdownMenuContent.displayName = 'DropdownMenuContent';

export const DropdownMenuItem = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Item
    ref={ref}
    className={cn(
      // G28 Adım 2 Cephe 1 — 44px dokunma hedefi: h-9 → h-11.
      'flex h-11 cursor-pointer select-none items-center rounded-md px-3 text-body text-natural-text outline-none ' +
        'data-[highlighted]:bg-natural-hover data-[highlighted]:outline-solid data-[highlighted]:outline-2 ' +
        'data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-natural-accent ' +
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  />
));
DropdownMenuItem.displayName = 'DropdownMenuItem';

export const DropdownMenuSeparator = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={cn('my-1 h-px bg-natural-border-subtle', className)}
    {...props}
  />
));
DropdownMenuSeparator.displayName = 'DropdownMenuSeparator';

export const DropdownMenuLabel = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Label
    ref={ref}
    className={cn('px-3 py-1.5 text-caption font-semibold text-natural-text-muted', className)}
    {...props}
  />
));
DropdownMenuLabel.displayName = 'DropdownMenuLabel';
