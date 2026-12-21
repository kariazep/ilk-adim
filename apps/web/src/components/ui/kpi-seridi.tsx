import { forwardRef } from 'react';
import type * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Card } from './card';
import { IlerlemeCubugu } from './ilerleme-cubugu';
import { Skeleton } from './skeleton';
import type { StatTone } from './stat';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — KPI şeridi: tek Card içinde ayraçlı ölçüm hücreleri. Mobilde
// 2x2, `lg` ve üstünde `sutun` kadar sütun. Sütun sınıfı SABİT eşlemeden gelir:
// şablon dizesiyle üretilen bir sınıf adını Tailwind kaynak taramasında bulamaz.
// `divide-x` her hücrenin sağına çizgi çeker (sonuncu hariç); 2 sütunlu mobil
// düzende çift sıradaki hücre kartın sağ kenarına denk geldiğinden orada çizgi
// kaldırılır (kart kenarlığıyla çift kalınlık olmasın).
const SUTUN_SINIFI = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
} as const;

export interface KpiSeridiProps extends React.HTMLAttributes<HTMLDivElement> {
  sutun?: 2 | 3 | 4;
}

export const KpiSeridi = forwardRef<HTMLDivElement, KpiSeridiProps>(
  ({ className, sutun = 4, children, ...props }, ref) => (
    <Card ref={ref} className={className} {...props}>
      <div
        className={cn(
          'grid grid-cols-2 divide-x divide-natural-border-subtle max-lg:[&>:nth-child(even)]:border-e-0',
          SUTUN_SINIFI[sutun],
        )}
      >
        {children}
      </div>
    </Card>
  ),
);
KpiSeridi.displayName = 'KpiSeridi';

// Değer rengi: Stat'ın ton eşlemesiyle aynı dört ton (Badge DEĞİL, 5 tonluk kilit
// bu eşlemeyi bağlamaz); eşleme burada kendi sabitinde durur, stat.tsx değişmez.
const DEGER_RENGI: Record<StatTone, string> = {
  default: 'text-natural-text',
  success: 'text-semantic-success',
  warning: 'text-semantic-warning',
  danger: 'text-semantic-danger',
};

// Değer metni bu uzunluğa ulaşınca `sm:text-display` kapanır: uzun tutarlar
// ("₺3.147.500,00") tek satırda kalsın diye `text-title` boyutunda sabitlenir. Dar
// ekranda (640 px altı) uzun değer ayrıca `text-subtitle`a iner: iki sütunlu mobil
// düzende hücre içeriği yaklaşık 140 px'tir, 13 karakterlik tutar `text-title`da
// yaklaşık 160 px tutar ve satır kırılmadığı için hücre dışına taşardı.
const GENIS_DEGER_ESIGI = 10;

export interface KpiHucreProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  etiket: string;
  deger: string | number;
  altBilgi?: string;
  tone?: StatTone;
  /** `oran` 0 ile 100 arasında yüzdedir; `etiket` çubuğun erişilebilir adıdır. */
  ilerleme?: { oran: number; etiket: string };
  delta?: React.ReactNode;
  durum?: 'hazir' | 'yukleniyor' | 'hata';
  /** Hata durumunda gösterilecek metin; verilmezse `UI_METIN.kpi.hata`. */
  hataMetni?: string;
}

export const KpiHucre = forwardRef<HTMLDivElement, KpiHucreProps>(
  (
    { className, etiket, deger, altBilgi, tone = 'default', ilerleme, delta, durum = 'hazir', hataMetni, ...props },
    ref,
  ) => {
    const degerMetni = String(deger);
    return (
      <div
        ref={ref}
        aria-busy={durum === 'yukleniyor' || undefined}
        className={cn('flex min-w-0 flex-col gap-1 p-4 sm:p-5', className)}
        {...props}
      >
        <p className="text-caption text-natural-text-secondary">{etiket}</p>
        {durum === 'yukleniyor' ? (
          <>
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 w-16" />
          </>
        ) : durum === 'hata' ? (
          <p className="flex items-center gap-2 text-body font-semibold text-semantic-danger">
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            {hataMetni ?? UI_METIN.kpi.hata}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <p
                className={cn(
                  'font-display text-title font-bold tabular-nums whitespace-nowrap',
                  degerMetni.length < GENIS_DEGER_ESIGI ? 'sm:text-display' : 'max-sm:text-subtitle',
                  DEGER_RENGI[tone],
                )}
              >
                {degerMetni}
              </p>
              {delta}
            </div>
            {ilerleme ? (
              <IlerlemeCubugu deger={ilerleme.oran} etiket={ilerleme.etiket} size="sm" tone={tone} className="mt-1" />
            ) : null}
            {altBilgi ? <p className="text-caption text-natural-text-muted">{altBilgi}</p> : null}
          </>
        )}
      </div>
    );
  },
);
KpiHucre.displayName = 'KpiHucre';
