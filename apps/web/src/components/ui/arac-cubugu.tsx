import { forwardRef } from 'react';
import type * as React from 'react';
import { Check, Search } from 'lucide-react';
import { useKartGorunumu } from '../../hooks/use-kart-gorunumu';
import { cn } from '../../lib/cn';
import { Button } from './button';
import { Input } from './input';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './sheet';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — liste ekranlarının ortak araç çubuğu: arama + süzgeçler + çipler +
// sayaç. Bileşen DURUM TAŞIMAZ: arama metni, çip seçimleri ve süzgeç değerleri
// tüketicide (URL parametresi kuralı) durur; burada yalnız dar görünümde süzgeç
// panelinin açık / kapalı hâli Radix'te yaşar. Görünüm eşiği `useKartGorunumu('md')`:
// geniş görünümde süzgeç düğümleri satırın içindedir, dar görünümde "Süzgeçler"
// düğmesi bir Sheet açar ve süzgeçler onun gövdesinde durur. Çipler ve sayaç her iki
// görünümde satırda kalır (dar görünümde çipler yatay kaydırılan tek şerittir).
export interface AracCubuguArama {
  deger: string;
  onChange: (deger: string) => void;
  /** Arama kutusunun erişilebilir adı. */
  etiket: string;
  placeholder?: string;
}

export interface AracCubuguCipi {
  id: string;
  etiket: string;
  secili: boolean;
  onToggle: () => void;
}

export interface AracCubuguProps extends React.HTMLAttributes<HTMLDivElement> {
  arama?: AracCubuguArama;
  suzgecler?: React.ReactNode;
  cipler?: AracCubuguCipi[];
  sayac?: string;
}

// Dar görünümde süzgeçlerin içinde durduğu panel: tetik yalnız süzgeç verildiğinde
// çizilir. `aria-describedby={undefined}`: panelin ayrı bir açıklama metni yoktur,
// Radix'in eksik açıklama uyarısı bilinçli kapatılır.
function SuzgecPaneli({ children }: { children: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="secondary" size="sm" className="shrink-0">
          {UI_METIN.aracCubugu.suzgecler}
        </Button>
      </SheetTrigger>
      <SheetContent size="md" aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle>{UI_METIN.aracCubugu.suzgecler}</SheetTitle>
        </SheetHeader>
        <SheetBody className="flex flex-col gap-4">{children}</SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export const AracCubugu = forwardRef<HTMLDivElement, AracCubuguProps>(
  ({ className, arama, suzgecler, cipler, sayac, children, ...props }, ref) => {
    const dar = useKartGorunumu('md');
    return (
      <div ref={ref} className={cn('flex flex-wrap items-center gap-3', className)} {...props}>
        {arama ? (
          <div className="relative min-w-0 flex-1 basis-40 sm:max-w-sm">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted"
            />
            <Input
              type="search"
              aria-label={arama.etiket}
              value={arama.deger}
              onChange={(olay) => arama.onChange(olay.target.value)}
              placeholder={arama.placeholder}
              className="pl-9"
            />
          </div>
        ) : null}
        {suzgecler ? (dar ? <SuzgecPaneli>{suzgecler}</SuzgecPaneli> : suzgecler) : null}
        {cipler && cipler.length > 0 ? (
          <div className={cn('flex items-center gap-2', dar ? 'w-full overflow-x-auto p-1' : 'flex-wrap')}>
            {cipler.map((cip) => (
              <Button
                key={cip.id}
                type="button"
                variant="secondary"
                size="sm"
                aria-pressed={cip.secili}
                onClick={cip.onToggle}
                className="shrink-0 whitespace-nowrap aria-pressed:border-natural-accent aria-pressed:bg-natural-hover"
              >
                {cip.secili ? <Check className="size-3.5" aria-hidden /> : null}
                {cip.etiket}
              </Button>
            ))}
          </div>
        ) : null}
        {sayac ? (
          <p aria-live="polite" className="text-caption text-natural-text-secondary">
            {sayac}
          </p>
        ) : null}
        {children}
      </div>
    );
  },
);
AracCubugu.displayName = 'AracCubugu';
