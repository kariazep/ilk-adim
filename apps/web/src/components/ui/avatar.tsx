import { forwardRef } from 'react';
import type * as React from 'react';
import * as AvatarPrimitive from '@radix-ui/react-avatar';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3 — Radix Avatar sarmalayıcısı. Görsel yüklenemezse
// (veya src verilmezse) baş harf fallback'e düşer (natural-cream zemin).
const avatarVariants = cva('relative flex shrink-0 overflow-hidden rounded-full bg-natural-cream', {
  variants: {
    size: {
      sm: 'size-8',
      md: 'size-11',
      lg: 'size-16',
    },
  },
  defaultVariants: { size: 'md' },
});

export interface AvatarProps
  extends Omit<React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>, 'children'>,
    VariantProps<typeof avatarVariants> {
  src?: string;
  alt: string;
  fallback: string;
}

export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(
  ({ className, size, src, alt, fallback, ...props }, ref) => (
    <AvatarPrimitive.Root ref={ref} className={cn(avatarVariants({ size }), className)} {...props}>
      <AvatarPrimitive.Image src={src} alt={alt} className="size-full object-cover" />
      {/* delayMs: src varken kısa gecikme (görsel hızlı yüklenirse baş harf
          "yanıp sönmesin"); src yokken undefined — Fallback ilk render'da
          senkron görünür (Radix: delayMs verilirse setTimeout'a bağlı). */}
      <AvatarPrimitive.Fallback
        delayMs={src ? 600 : undefined}
        className="flex size-full items-center justify-center text-caption font-semibold text-natural-text-secondary"
      >
        {fallback}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  ),
);
Avatar.displayName = 'Avatar';
