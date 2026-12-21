import { Fragment, type ReactNode } from 'react';
import { Card } from './card';
import { cn } from '../../lib/cn';
import { useKartGorunumu, type KartEsigi } from '../../hooks/use-kart-gorunumu';

// components/ui/veri-tablosu.tsx — G93-C Görev A2. Kanca `useKartGorunumu`
// true iken YALNIZ kart listesi (`role="list"`) render edilir, false iken
// YALNIZ tablo render edilir — tablo ile kart birlikte render edilmez.
// jsdom'da matchMedia yoksa ve Desktop-Chrome e2e'de masaüstü genişlikte
// kanca hep false döner, bu yüzden jsdom testleri ve masaüstü e2e'ler her
// zaman TABLOYU görür — locator/tekil-eşleşme testleri kırılmaz. G93-G
// (2026-09-25) itibarıyla eski iki-sınıflı CSS gizleme kalıbı kalktı; tablolar
// tek sözleşmeyi paylaşır (ürün sahibi panelinin tablosu da bu bileşeni
// `esik="md"` ile sarardı, Y3-1'de söküldü). Bu dosya bir TABLO MOTORU DEĞİL (G33 K4 — DataTable/TanStack
// geri GETİRİLMEZ): satırlar (tbody) ve kartlar çağıranın JSX'idir;
// sıralama/sayfalama/seçim burada YAŞAMAZ.
// G113 T4 — hücre yüksekliği --spacing-satir token'ından gelir (44 px, görünüm aynı).
export const TABLO_BASLIK_HUCRESI = 'h-satir px-4 text-caption font-semibold text-natural-text-muted';
export const TABLO_HUCRE = 'h-satir px-4 text-body text-natural-text';

export interface VeriTablosuKolon {
  anahtar: string;
  icerik: ReactNode;
  ariaSort?: 'ascending' | 'descending' | 'none';
  hizala?: 'sol' | 'sag';
}

export interface VeriTablosuProps {
  kolonlar: ReadonlyArray<string | VeriTablosuKolon>;
  /** <tbody> içine giden <tr> satırları. */
  children: ReactNode;
  /** VeriKarti listesi (kanca true iken render edilir). */
  kartlar: ReactNode;
  etiket: string;
  esik?: KartEsigi;
  /** <table> elemanına cn ile eklenir; kart modunda kullanılmaz. */
  className?: string;
  'data-testid'?: string;
}

export function VeriTablosu({
  kolonlar,
  children,
  kartlar,
  etiket,
  esik = 'md',
  className,
  'data-testid': testId,
}: VeriTablosuProps) {
  const kartGorunumu = useKartGorunumu(esik);

  if (kartGorunumu) {
    return (
      <div role="list" aria-label={etiket} data-testid={testId} className="flex flex-col gap-3">
        {kartlar}
      </div>
    );
  }

  return (
    <Card className="overflow-x-auto" data-testid={testId}>
      <table className={cn('w-full border-collapse text-left', className)} aria-label={etiket}>
        <thead className="bg-natural-cream">
          <tr className="border-b border-natural-border-subtle">
            {kolonlar.map((kolon) =>
              typeof kolon === 'string' ? (
                <th key={kolon} scope="col" className={TABLO_BASLIK_HUCRESI}>
                  {kolon}
                </th>
              ) : (
                <th
                  key={kolon.anahtar}
                  scope="col"
                  aria-sort={kolon.ariaSort}
                  className={cn(TABLO_BASLIK_HUCRESI, kolon.hizala === 'sag' && 'text-right')}
                >
                  {kolon.icerik}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </Card>
  );
}

export interface VeriKartiProps {
  baslik: ReactNode;
  /** baslik string değilse ZORUNLU (erişilebilir ad). */
  ariaLabel?: string;
  rozet?: ReactNode;
  alanlar?: ReadonlyArray<{ etiket: string; deger: ReactNode }>;
  islemler?: ReactNode;
  'data-testid'?: string;
}

export function VeriKarti({ baslik, ariaLabel, rozet, alanlar, islemler, 'data-testid': testId }: VeriKartiProps) {
  return (
    <Card
      role="listitem"
      aria-label={ariaLabel ?? (typeof baslik === 'string' ? baslik : undefined)}
      data-testid={testId}
      className="flex flex-col gap-3 p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-body font-semibold text-natural-text">{baslik}</div>
        {rozet ? <div className="shrink-0">{rozet}</div> : null}
      </div>
      {alanlar && alanlar.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {alanlar.map((alan) => (
            <Fragment key={alan.etiket}>
              <dt className="text-caption text-natural-text-muted">{alan.etiket}</dt>
              <dd className="min-w-0 text-body text-natural-text">{alan.deger}</dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
      {islemler ? <div className="flex flex-wrap justify-end gap-2">{islemler}</div> : null}
    </Card>
  );
}
