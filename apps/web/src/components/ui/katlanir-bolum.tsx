import { forwardRef, useState } from 'react';
import type * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';

// components/ui/katlanir-bolum.tsx — G55 Dalga 3 (spec §5.4). Nadir bölümleri
// varsayılan katlı gösteren kart: başlık düğmesi (aria-expanded/aria-controls)
// + `hidden` içerik. Radix Accordion/Collapsible repoda KURULU DEĞİL; saf React,
// yeni bağımlılık YOK. Durum HATIRLANMAZ (localStorage yok — cihazlar arası
// "ayar kayboldu" algısı). SettingsShell'in hash döngüsü `data-katlanir-bolum`
// + `data-katlanir-dugme` üzerinden katlı hedefi DOM'dan açar (bileşen bağlam
// gerektirmez). Ham <button> ui/ İÇİNDE serbesttir (§9.4 md.3).
export interface KatlanirBolumProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  id: string;
  baslik: string;
  aciklama?: string;
  acikBaslangic?: boolean;
  ozet?: React.ReactNode;
  baslikSeviyesi?: 'h2' | 'h3';
  children: React.ReactNode;
}

export const KatlanirBolum = forwardRef<HTMLElement, KatlanirBolumProps>(
  ({ id, baslik, aciklama, acikBaslangic = false, ozet, baslikSeviyesi = 'h2', className, children, ...props }, ref) => {
    const [acik, setAcik] = useState(acikBaslangic);
    const icerikId = `${id}-icerik`;
    const Baslik = baslikSeviyesi;
    return (
      <section
        ref={ref}
        id={id}
        data-katlanir-bolum
        data-acik={acik ? 'true' : 'false'}
        className={cn('scroll-mt-24 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised shadow-card', className)}
        {...props}
      >
        <Baslik className="m-0">
          <button
            type="button"
            data-katlanir-dugme
            aria-expanded={acik}
            aria-controls={icerikId}
            onClick={() => setAcik((v) => !v)}
            className={cn(
              'flex min-h-touch w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-natural-hover',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent',
              acik ? 'rounded-t-2xl' : 'rounded-2xl',
            )}
          >
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-subtitle font-bold text-natural-text">{baslik}</span>
              {aciklama ? <span className="text-caption text-natural-text-muted">{aciklama}</span> : null}
            </span>
            <span className="flex shrink-0 items-center gap-3 text-caption text-natural-text-secondary">
              {ozet}
              <ChevronDown
                aria-hidden
                className={cn('size-4 text-natural-text-muted transition-transform motion-reduce:transition-none', acik && 'rotate-180')}
              />
            </span>
          </button>
        </Baslik>
        <div id={icerikId} hidden={!acik} className="px-6 pb-6">
          {children}
        </div>
      </section>
    );
  },
);
KatlanirBolum.displayName = 'KatlanirBolum';
