import { forwardRef } from 'react';
import type * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3 — Radix Tabs sarmalayıcıları. Segment görünümü:
// List zemin natural-cream, aktif Trigger yüzeye çıkar (raised + text-natural-text),
// pasif Trigger ikincil metin rengi. Klavye ok-tuşu gezinmesi Radix roving-focus'tan.
export const Tabs = TabsPrimitive.Root;

export const TabsList = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      // G93-B (spec §1.2 B1) — dar ekranda segment taşarsa yatay kaydırılır
      // (taşma göstergesi YOK, Radix roving-focus zaten aktif sekmeyi
      // odaklıyor; SekmeCubugu'nun kenar solması burada gerekmez).
      'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-natural-cream p-1 snap-x snap-proximity',
      className,
    )}
    {...props}
  />
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      // G28 Adım 2 Cephe 1 — 44px dokunma hedefi: h-8 → h-11 (segment kutusu
      // büyümesi bilinçli; features/settings/components/grup-seridi.tsx AYNI
      // yüksekliğe hizalandı).
      'inline-flex h-11 shrink-0 snap-start items-center justify-center rounded-md px-3 text-caption font-semibold ' +
        'text-natural-text-secondary transition-colors ' +
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
        'disabled:pointer-events-none disabled:opacity-50 ' +
        'data-[state=active]:bg-natural-surface-raised data-[state=active]:text-natural-text data-[state=active]:shadow-card',
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-4 text-body text-natural-text ' +
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';
