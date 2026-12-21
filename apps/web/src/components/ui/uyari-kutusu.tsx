import { forwardRef, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// components/ui/uyari-kutusu.tsx — G45 Faz 2 (spec §7). Üç ayrı yerde elle
// yazılan uyarı deseninin (lottery/components/aday-karti.tsx,
// features/media/components/photo-section.tsx ve Y3-3'te silinen ön kayıt
// sihirbazı) tek kaynağı OLMAK ÜZERE eklendi — eski çağrı yerleri henüz
// TAŞINMADI (ayrı kart, kapsam dışı; M-7 düzeltmesi, final bütün-dal
// incelemesi). Bugün bu
// bileşeni yalnız G45'in üç yeni dosyası kullanıyor. `danger` tonu
// role="alert" alır — ekran okuyucu için gerçek alarm yalnız budur;
// info/success/warning sessiz kalır.
const kutuBicim = cva('flex gap-3 rounded-xl border p-3 text-caption', {
  variants: {
    tone: {
      info: 'border-natural-border-subtle bg-natural-cream text-natural-text-secondary',
      success: 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success',
      warning: 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning',
      danger: 'border-semantic-danger/30 bg-semantic-danger-bg text-semantic-danger',
    },
  },
  defaultVariants: { tone: 'info' },
});

export interface UyariKutusuProps extends VariantProps<typeof kutuBicim> {
  icon?: ReactNode;
  baslik?: string;
  children: ReactNode;
  className?: string;
}

export const UyariKutusu = forwardRef<HTMLDivElement, UyariKutusuProps>(
  ({ tone, icon, baslik, children, className }, ref) => (
    <div ref={ref} role={tone === 'danger' ? 'alert' : undefined} className={cn(kutuBicim({ tone }), className)}>
      {icon ? <span aria-hidden className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="flex flex-col gap-1">
        {baslik ? <span className="font-semibold">{baslik}</span> : null}
        <div>{children}</div>
      </div>
    </div>
  ),
);
UyariKutusu.displayName = 'UyariKutusu';
