import { forwardRef } from 'react';
import type * as React from 'react';
import { FEE_STATUS_LABEL } from '@shared/fees';
import { MuhurRozet } from './muhur-rozet';
import type { BadgeTone } from './badge';

// teknik-mimari.md §9.4 — aidat DURUMDUR (kimlik DEĞİL): Badge ailesini
// TÜKETİR, yeni stil İCAT ETMEZ (Görev 13 brief — kategori-kimlik ilkesinin
// ayna örneği). Görev 9 devri (Aşama 11 task-9-brief EK DEVİR) — 'cancelled'
// EKLENDİ, mevcut 4 eşleme (tone/etiket) DEĞİŞMEDİ; artık @shared/fees'teki
// FEE_STATUSES (5 değer) ile birebir aynı literal küme.
//
// G28 Adım 4 Tur 2 · C5d (REVİZYON — Tur 1 kararı bilinçli geri alındı) —
// Tur 1'de `MuhurRozet` fees/index.tsx'e DOĞRUDAN bağlanmıştı; TEK gerekçe
// `children/detail.tsx`'in (Yönetici ekranı) o turda henüz incelenmemiş
// olmasıydı. Artık Yönetici turundayız ve o dosya bu turun kapsamında —
// kısıt kalktı. Konsolide son hâl: `FeeStatusBadge` artık `Badge` yerine
// `MuhurRozet` render eder (tone/etiket eşlemesi DEĞİŞMEDİ). Sonuç: `/fees`
// görsel olarak birebir AYNI kalır (fees/index.tsx bu bileşeni tekrar
// tüketir), `children/detail.tsx` da otomatik damgaya döner, iki ekranın
// elle `<MuhurRozet tone={...}>{...}</MuhurRozet>` kurması yerine TEK
// bileşen kalır.
//
// G69 Dalga F-1 (rapor 70 §5 #5) — "aidat DURUMDUR" ilkesinin etiket
// (durum→Türkçe metin) yarısı ARTIK BURADA TANIMLI DEĞİL: `FEE_STATUS_LABEL`
// `@shared/fees`e TAŞINDI (tek kaynak, veri katmanı — `data-export/
// paketler.ts` — de artık bir UI bileşeninden değil ORADAN okur). Bu dosya
// yalnız TON (Badge rengi, ekran-katmanı bir karar) eşlemesini + kendi
// `FeeStatus` union'ını taşımaya devam eder — union `@shared/fees:FeeStatus`
// ile BİREBİR AYNI literal küme olduğundan `FEE_STATUS_LABEL[status]`
// indekslemesi (aşağıda) sorunsuz çalışır.
export type FeeStatus = 'paid' | 'overdue' | 'pending' | 'partial' | 'cancelled';

// G28 Adım 4 Tur 2 · C5d — export KALDIRILDI: Tur 1'in fees/index.tsx
// doğrudan bağlaması geri alınınca (bkz. yukarıdaki revizyon notu) bu
// haritanın FeeStatusBadge DIŞINDA tüketicisi kalmadı; tekrar dosya-yerel.
const FEE_STATUS_TONE: Record<FeeStatus, BadgeTone> = {
  paid: 'success',
  overdue: 'danger',
  pending: 'warning',
  partial: 'info',
  cancelled: 'neutral',
};

export interface FeeStatusBadgeProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  status: FeeStatus;
}

export const FeeStatusBadge = forwardRef<HTMLSpanElement, FeeStatusBadgeProps>(
  ({ status, ...props }, ref) => (
    <MuhurRozet ref={ref} tone={FEE_STATUS_TONE[status]} {...props}>
      {FEE_STATUS_LABEL[status]}
    </MuhurRozet>
  ),
);
FeeStatusBadge.displayName = 'FeeStatusBadge';
