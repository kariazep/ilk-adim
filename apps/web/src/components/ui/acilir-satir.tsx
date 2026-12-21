import { forwardRef } from 'react';
import type * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';

// components/ui/acilir-satir.tsx — G96 Koşu D1 (plan §6 D1.3b; spec §5.8).
// Konu listesindeki (features/help/components/konu-listesi.tsx) hafif
// aç-kapa satırı. `katlanir-bolum.tsx` kart görünümlüdür ve durumunu KENDİ
// tutar (nadir bölüm); burada kırk kadar satır vardır ve açık satır adres
// parametresinden (`?konu=<id>`) gelir — bu yüzden DENETİMLİ (acik/
// onAcikDegisti dışarıdan) ayrı bir bileşen gerekir. Ham <button>
// components/ui/ İÇİNDE serbesttir (§9.4 md.3, katlanir-bolum.tsx İLE AYNI
// muafiyet).
export interface AcilirSatirProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  id: string;
  baslik: string;
  acik: boolean;
  onAcikDegisti: (acik: boolean) => void;
  baslikSeviyesi?: 'h3' | 'h4';
  children: React.ReactNode;
}

export const AcilirSatir = forwardRef<HTMLDivElement, AcilirSatirProps>(
  ({ id, baslik, acik, onAcikDegisti, baslikSeviyesi = 'h4', className, children, ...props }, ref) => {
    const icerikId = `${id}-icerik`;
    const Baslik = baslikSeviyesi;
    return (
      <div ref={ref} className={cn('border-b border-natural-border-subtle', className)} {...props}>
        <Baslik className="m-0">
          <button
            type="button"
            aria-expanded={acik}
            aria-controls={icerikId}
            onClick={() => onAcikDegisti(!acik)}
            className={cn(
              'flex min-h-touch w-full items-center justify-between gap-4 text-left',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent',
            )}
          >
            <span className="text-body font-semibold text-natural-text">{baslik}</span>
            <ChevronDown
              aria-hidden
              className={cn('size-4 shrink-0 text-natural-text-muted transition-transform motion-reduce:transition-none', acik && 'rotate-180')}
            />
          </button>
        </Baslik>
        <div id={icerikId} hidden={!acik} className="pb-4">
          {children}
        </div>
      </div>
    );
  },
);
AcilirSatir.displayName = 'AcilirSatir';
