import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';
import { Card, CardContent } from './card';

// teknik-mimari.md §9.3 — Dashboard istatistik kartı, Card zemininde.
// DİKKAT: bu Badge DEĞİL — tone burada yalnız value rengini etkiler, 4'lü
// açık union (default dahil), Badge'in ZORUNLU 5-tone kilidiyle karışmaz.
export type StatTone = 'default' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<StatTone, string> = {
  default: 'text-natural-text',
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  danger: 'text-semantic-danger',
};

export interface StatProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string | number;
  hint?: string;
  tone?: StatTone;
  // G28 Adım 2 Cephe 1 — isteğe bağlı aksiyon yuvası (Adım 4 sağlık/evrak
  // tekleştirmesinin zemini, docs/audit/10-tasarim-denetimi.md §2.2). Boşken
  // DOM/görünüm birebir AYNI kalır (koşullu render, `hint` kalıbıyla AYNI).
  action?: React.ReactNode;
}

export const Stat = forwardRef<HTMLDivElement, StatProps>(
  ({ className, label, value, hint, tone = 'default', action, ...props }, ref) => (
    <Card ref={ref} className={cn(className)} {...props}>
      <CardContent className="pt-6">
        <p className="text-caption text-natural-text-secondary">{label}</p>
        {/* G93-A (karar D2): değer Nunito + tabular-nums; mono yalnız
            kod/takip no/hash. */}
        <p
          className={cn(
            'mt-1 min-w-0 break-words font-display text-title font-bold tabular-nums sm:text-display',
            TONE_CLASSES[tone],
          )}
        >
          {value}
        </p>
        {hint ? <p className="mt-1 text-caption text-natural-text-muted">{hint}</p> : null}
        {/* D-1 (2026-09-15, docs/superpowers/plans/2026-09-14-g60-platform-paneli-ap5.md
            Dalga D) — action yuvası artık değer/ipucu satırının ALTINDA, kart
            altbilgisi olarak sağa yaslı; etiket bu sayede HER ZAMAN tek satır
            kalır (eski `justify-between` yerleşimi 1440 px'te uzun etiket +
            bağlantıyı aynı satıra sıkıştırıp etiketi 2-3 satıra kırıyordu). */}
        {action ? <div className="mt-2 flex justify-end">{action}</div> : null}
      </CardContent>
    </Card>
  ),
);
Stat.displayName = 'Stat';
