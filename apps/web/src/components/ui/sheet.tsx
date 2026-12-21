import { forwardRef, useLayoutEffect, useRef } from 'react';
import type * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.3 — Sheet: Dialog ile AYNI Radix Dialog primitive'i
// üzerine kurulu, kenardan kayan panel (mobil menü — Görev 14 tüketir; mobil
// formlar §10.6). Dialog'dan ayrı dosyada çünkü panel geometrisi (kenara
// yaslı, tam yükseklik, side varyantı) merkez-modal Dialog'dan farklıdır —
// ayrı bir Radix paketi YOK, ikisi de @radix-ui/react-dialog kökünü kullanır.
//
// G113 Dalga 1 · T3 — `size` varyantı: genişlik tabandan varyanta taşındı.
// `sm` (varsayılan) bugünkü `w-80`dir — mevcut tüketicilerin çıktısı DEĞİŞMEZ;
// `md` ve `lg` form içerikli paneller içindir (`w-full` + azami genişlik: dar
// ekranda tam genişlik, geniş ekranda sınırlı). Uzun içeriğin kaydırması
// `SheetBody`dedir (Dialog'daki DialogBody ile aynı kalıp); başlık ve altlık
// görünür kalır.
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;

const sheetContentVariants = cva(
  'fixed inset-y-0 z-50 flex h-full flex-col bg-natural-surface-raised p-6 shadow-popover ' +
    'focus-visible:outline-none print:hidden',
  {
    variants: {
      side: {
        right: 'right-0 border-l border-natural-border-subtle',
        left: 'left-0 border-r border-natural-border-subtle',
      },
      size: {
        sm: 'w-80',
        md: 'w-full max-w-md',
        lg: 'w-full max-w-2xl',
      },
    },
    defaultVariants: { side: 'right', size: 'sm' },
  },
);

// G113 Dalga 1 · T15 / K-G113-20 — `SheetContent` kapanışta odağı açan öğeye döndürür;
// dialog.tsx'teki `DialogContent` ile AYNI kalıp (gerekçe oradaki `odakliOge` yardımcısının
// üstündeki K-G113-20 paragrafındadır). Aşağıdaki iki yardımcı dialog.tsx'tekilerin dosya
// içi birebir kopyasıdır.
function odakliOge(): HTMLElement | null {
  const oge = document.activeElement;
  return oge instanceof HTMLElement ? oge : null;
}

function AcanOgeKaydedici({ acanRef }: { acanRef: React.RefObject<HTMLElement | null> }) {
  const kaydedildi = useRef(false);
  useLayoutEffect(() => {
    if (kaydedildi.current) return;
    kaydedildi.current = true;
    acanRef.current = odakliOge();
  }, [acanRef]);
  return null;
}

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetContentVariants> {}

export const SheetContent = forwardRef<HTMLDivElement, SheetContentProps>(
  ({ className, side, size, children, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
    const acanRef = useRef<HTMLElement | null>(null);
    return (
      <DialogPrimitive.Portal>
        {/* G17 T19 — dialog.tsx ile AYNI overlay token düzeltmesi.
            G17 T40 — print:hidden: Dialog'un aksine Sheet İÇİNDEN yazdırma akışı
            yok (mobil menü / mobil form); açık bir Sheet yazdırmada kağıda
            basılmasın diye overlay VE panel birlikte gizlenir. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-natural-overlay/40 print:hidden" />
        <DialogPrimitive.Content
          ref={ref}
          className={cn(sheetContentVariants({ side, size }), className)}
          {...props}
          onOpenAutoFocus={(olay) => {
            acanRef.current = odakliOge();
            onOpenAutoFocus?.(olay);
          }}
          onCloseAutoFocus={(olay) => {
            onCloseAutoFocus?.(olay);
            if (olay.defaultPrevented) return;
            const acan = acanRef.current;
            if (!acan || !acan.isConnected || acan === document.body) return;
            if (document.activeElement && document.activeElement !== document.body) return;
            olay.preventDefault();
            acan.focus({ preventScroll: true });
          }}
        >
          <AcanOgeKaydedici acanRef={acanRef} />
          {children}
          <DialogPrimitive.Close
            className={cn(
              // G28 Adım 2 Cephe 1 — 44px dokunma hedefi: size-8 → size-11
              // (ikon boyutu size-4 DEĞİŞMEDİ, yalnız dokunma kutusu büyüdü).
              'absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-lg ' +
                'text-natural-text-secondary transition-colors hover:bg-natural-hover hover:text-natural-text ' +
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
            )}
            aria-label={UI_METIN.kapat}
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    );
  },
);
SheetContent.displayName = 'SheetContent';

export const SheetHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-1.5 pr-8', className)} {...props} />
  ),
);
SheetHeader.displayName = 'SheetHeader';

export const SheetTitle = forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-subtitle font-semibold text-natural-text', className)}
    {...props}
  />
));
SheetTitle.displayName = 'SheetTitle';

export const SheetDescription = forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-body text-natural-text-secondary', className)}
    {...props}
  />
));
SheetDescription.displayName = 'SheetDescription';

// Sheet kaydırma kabı: DialogBody ile AYNI sınıf dizesi (dialog.tsx'teki gerekçe
// birebir geçerli — negatif yatay kenar boşluğu kök dolgusunu geri alır, `px-6`
// iç dolguyu yeniden verir, `pb-1` alt kenardaki son alanın odak çizgisi
// kırpılmasın diye 4 px pay bırakır).
export const SheetBody = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('relative -mx-6 min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-1', className)} {...props} />
  ),
);
SheetBody.displayName = 'SheetBody';

export const SheetFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-6 flex items-center justify-end gap-3', className)} {...props} />
  ),
);
SheetFooter.displayName = 'SheetFooter';
