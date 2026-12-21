import { forwardRef, useId } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';

// G113 Dalga 1 · T5 — form ekranlarının ortak bölümü: başlık (ikinci düzey) + isteğe
// bağlı açıklama + alan ızgarası. `section` başlığıyla adlandırılır (landmark "region"),
// böylece uzun formlarda ekran okuyucu bölümler arasında dolaşabilir. Izgara tek
// sütundur; `ikiSutun` ile `md` ve üstünde iki sütuna açılır (dar ekranda tek sütun).
export interface FormBolumuProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  baslik: string;
  aciklama?: string;
  ikiSutun?: boolean;
}

export const FormBolumu = forwardRef<HTMLElement, FormBolumuProps>(
  ({ className, baslik, aciklama, ikiSutun = false, children, ...props }, ref) => {
    const baslikKimligi = useId();
    return (
      <section
        ref={ref}
        aria-labelledby={baslikKimligi}
        className={cn('flex flex-col gap-4', className)}
        {...props}
      >
        <div className="flex flex-col gap-1">
          <h2 id={baslikKimligi} className="text-subtitle font-semibold text-natural-text">
            {baslik}
          </h2>
          {aciklama ? <p className="text-body text-natural-text-secondary">{aciklama}</p> : null}
        </div>
        <div className={cn('grid gap-4', ikiSutun && 'md:grid-cols-2')}>{children}</div>
      </section>
    );
  },
);
FormBolumu.displayName = 'FormBolumu';
