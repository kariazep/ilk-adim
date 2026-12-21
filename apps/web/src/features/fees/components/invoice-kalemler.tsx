import { formatTutar } from '@shared/fees';
import { cn } from '../../../lib/cn';
import type { InvoiceItem } from '../api';
import { FEES_METIN } from '../messages';

// features/fees/components/invoice-kalemler.tsx — G89-B: bir faturanın
// kalemlerini (`InvoiceItem[]`, sira artan) salt-okunur listeleyen SAF
// bileşen (hook YOK) — çocuk detayının "Aidat" sekmesinde açık fatura
// satırlarının ALTINDA (routes/children/detail.tsx) ve veli portalının
// aidat kartında (aidat-karti.tsx) tüketilir. Kalemsiz VEYA tek kalemli
// (yalnız örtük 'aidat' kalemi taşıyan, ortukKalemler'in ürettiği) faturada
// HİÇ render etmez — liste yalnız BİRDEN FAZLA kalem varken (indirim/ek
// kalem eklenmiş) bir anlam taşır, tek kalemli listede tutar zaten satırın
// kendi hücresinde görünür (tekrar bilgi taşımaz).
export interface InvoiceKalemlerProps {
  kalemler: InvoiceItem[];
  className?: string;
}

export function InvoiceKalemler({ kalemler, className }: InvoiceKalemlerProps) {
  if (kalemler.length <= 1) return null;

  const siraliKalemler = [...kalemler].sort((a, b) => a.sira - b.sira);
  const { liste, turEtiketleri } = FEES_METIN.kalemler;

  return (
    <ul aria-label={liste.ariaEtiket} className={cn('flex flex-col gap-1', className)}>
      {siraliKalemler.map((kalem) => (
        <li
          key={kalem.id ?? kalem.sira}
          className="flex items-center justify-between gap-2 text-caption text-natural-text-muted"
        >
          <span>
            {turEtiketleri[kalem.tur]} · {kalem.ad}
          </span>
          <span>
            {kalem.tur === 'indirim' ? liste.indirimOneki : ''}
            {formatTutar(kalem.tutar)}
          </span>
        </li>
      ))}
    </ul>
  );
}
