import { forwardRef } from 'react';
import type * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';

// Kök + yardımcı parçalar doğrudan Radix'ten — yalnız görünüm/erişilebilirlik
// gerektiren Trigger/Content/Item burada stilleniyor (teknik-mimari.md §9.3).
export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

// G22 Faz 5 — teslim seçicinin (attendance-detail-sheet.tsx) "Veliler" /
// "Onaylı Kişiler" grup başlıkları için: Radix'in kendi `Select.Label`'ı
// (erişilebilirlik: grup içindeki item'ları ilişkilendirir), yalnız görünüm
// stillendirildi. İlk tüketici bu bileşendir — SelectItem/SelectTrigger İLE
// AYNI forwardRef+cva-siz (tek varyant, cva GEREKMEZ) kalıp.
export const SelectLabel = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn('px-3 pt-2 pb-1 text-caption font-semibold text-natural-text-muted', className)}
    {...props}
  />
));
SelectLabel.displayName = 'SelectLabel';

// G101 — `strong`: araç çubuğundaki (üst panel) Select'in kenarlığı düğme
// kenarlığıyla aynı güçte (natural-border-strong — iki temada ≥ 3:1, WCAG
// 1.4.11). G113 K-G113-9: form alanlarının varsayılan kenarlığı da artık
// natural-border-strong; `strong` varsayılanla AYNI sınıfı verir — prop ve
// compoundVariants tüketici imzası bozulmasın diye KORUNUR. K-G113-10: tetik
// dokunmatik ekranda 16 px (pointer-coarse:text-dokunmatik). `error`
// HER ZAMAN kazanır: tailwind-merge'de border-<renk> sınıfları tek gruptur ve
// SONUNCU kazanır — `strong`, `error`dan sonra bildirildiği için strong+error
// birleşiminde danger kenarlığı compoundVariants ile açıkça son sıraya yazılır
// (`error` önce, `strong` sonra: sıra bağımlılığı). Tek tüketici:
// features/locations/components/kampus-secici.tsx.
const selectTriggerVariants = cva(
  'flex h-11 w-full items-center justify-between gap-2 rounded-lg border bg-natural-surface-raised px-3 text-body text-natural-text ' +
    'pointer-coarse:text-dokunmatik data-[placeholder]:text-natural-text-muted ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      error: {
        true: 'border-semantic-danger',
        false: 'border-natural-border-strong',
      },
      strong: {
        true: 'border-natural-border-strong',
        false: '',
      },
    },
    compoundVariants: [{ error: true, strong: true, className: 'border-semantic-danger' }],
    defaultVariants: { error: false, strong: false },
  },
);

export interface SelectTriggerProps
  extends React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>,
    VariantProps<typeof selectTriggerVariants> {}

export const SelectTrigger = forwardRef<HTMLButtonElement, SelectTriggerProps>(
  ({ className, error, strong, children, ...props }, ref) => (
    <SelectPrimitive.Trigger
      ref={ref}
      className={cn(selectTriggerVariants({ error, strong }), className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-natural-text-muted" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  ),
);
SelectTrigger.displayName = 'SelectTrigger';

// Liste genişliği: tetik genişliğinden az olmaz (min) ve Radix popper'ın "kullanılabilir
// genişlik" değişkeniyle görünüm alanını AŞMAZ (max) — dar ekranda uzun bir seçenek
// etiketi listeyi taşırmaz. Etiketin satır kaydırması seçeneği çizen ekranın işidir
// (SelectItem'a sınıf geçirilir); öbür ekranların tek satırlık seçenekleri değişmez.
export const SelectContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      position={position}
      sideOffset={4}
      className={cn(
        'z-50 max-h-[min(24rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] overflow-hidden rounded-lg ' +
          'border border-natural-border bg-natural-surface-raised shadow-popover',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = 'SelectContent';

export const SelectItem = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex h-11 cursor-pointer select-none items-center rounded-lg px-3 pr-8 text-body text-natural-text outline-none ' +
        'data-[highlighted]:bg-natural-hover data-[highlighted]:outline-solid data-[highlighted]:outline-2 ' +
        'data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-natural-accent ' +
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center">
      <Check className="size-4 text-natural-sage" aria-hidden />
    </SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>
));
SelectItem.displayName = 'SelectItem';
