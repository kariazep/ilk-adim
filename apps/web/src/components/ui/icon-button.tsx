import { forwardRef } from 'react';
import { cn } from '../../lib/cn';
import { Button, type ButtonProps } from './button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';

// G113 Dalga 1 · T5 — yalnız ikon taşıyan düğme: erişilebilir ad (`aria-label`) tip
// düzeyinde ZORUNLUDUR, ipucu metni `ipucu ?? aria-label`dir. KENDİ TooltipProvider'ını
// sarar: Radix Tooltip sağlayıcısız render'da hata fırlatır; kabuğun dışında render
// edilen rota testleri ve showcase bu yüzden kırılmaz. `ref` ve geri kalan tüm
// öznitelikler iç Button'a gider — SatirMenusu'ndaki gibi `DropdownMenuTrigger asChild`
// ile sarılabilmesi buna bağlıdır. Dokunmatik cihazda 44 px hedef Button `sm`
// boyutunun kendi kuralından gelir; burada yeni ölçü sınıfı yoktur.
export interface IconButtonProps extends Omit<ButtonProps, 'aria-label' | 'size' | 'asChild'> {
  'aria-label': string;
  /** Verilmezse ipucu `aria-label` metnidir. */
  ipucu?: string;
  size?: 'sm' | 'md';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ 'aria-label': ariaLabel, ipucu, variant, size, className, children, ...props }, ref) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            ref={ref}
            type="button"
            variant={variant ?? 'ghost'}
            size={size ?? 'sm'}
            aria-label={ariaLabel}
            className={cn('px-2', className)}
            {...props}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{ipucu ?? ariaLabel}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
);
IconButton.displayName = 'IconButton';
