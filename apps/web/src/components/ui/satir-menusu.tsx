import { forwardRef, Fragment } from 'react';
import type * as React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { IconButton } from './icon-button';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — tablo ve kart satırlarının ortak eylem menüsü: tek "···" düğmesi,
// altında satıra özgü eylemler. Tetik IconButton'dır (erişilebilir ad "{ad} için
// eylemler", dokunmatikte 44 px). Yıkıcı bir eylem `text-semantic-danger` alır ve
// önüne TEK bir ayraç konur: öğe listenin ilki değilse ve önceki öğe de yıkıcı
// değilse (art arda gelen yıkıcı öğeler tek ayraçtan sonra gruplanır).
export interface SatirMenusuOgesi {
  id: string;
  etiket: string;
  onSelect: () => void;
  yikici?: boolean;
  disabled?: boolean;
  ikon?: React.ReactNode;
}

export interface SatirMenusuProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Satırı tanıtan ad; tetiğin erişilebilir adına girer (ör. öğrenci adı). */
  ad: string;
  ogeler: SatirMenusuOgesi[];
  align?: 'end' | 'start';
}

export const SatirMenusu = forwardRef<HTMLDivElement, SatirMenusuProps>(
  ({ className, ad, ogeler, align = 'end', ...props }, ref) => (
    <div ref={ref} data-testid="satir-menusu" className={cn('inline-flex', className)} {...props}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton variant="secondary" aria-label={UI_METIN.satirMenusu.aria(ad)}>
            <MoreHorizontal className="size-4" aria-hidden />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align}>
          {ogeler.map((oge, sira) => (
            <Fragment key={oge.id}>
              {oge.yikici && sira > 0 && !ogeler[sira - 1]?.yikici ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem
                disabled={oge.disabled}
                onSelect={oge.onSelect}
                className={cn(oge.yikici && 'text-semantic-danger')}
              >
                {oge.ikon ? (
                  <span aria-hidden className="mr-2 inline-flex shrink-0">
                    {oge.ikon}
                  </span>
                ) : null}
                {oge.etiket}
              </DropdownMenuItem>
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
);
SatirMenusu.displayName = 'SatirMenusu';
