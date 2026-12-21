import { forwardRef } from 'react';
import type * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './button';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — ortak hata bloğu: danger ikon + başlık + açıklama + (isteğe bağlı)
// yeniden deneme düğmesi + (isteğe bağlı) destek kodu. Kök `role="alert"`: hata
// belirince ekran okuyucu duyurur. Varsayılan düzen EmptyState gibi dikey ortalıdır;
// `kucuk` tek satırlı yatay düzendir (bildirim zili, kart içi) ve açıklamayı çizmez.
// `titleAs` varsayılanı 'p'dir (EmptyState ile aynı gerekçe): sayfa rotasının tek
// ana başlığı PageHeader'ın h1'idir; başlığı sayfanın başlığı olan nadir ekranlar
// 'h1' / 'h2' verir. Metinler UI_METIN.hata anahtarlarından gelir.
export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  baslik?: string;
  aciklama?: string;
  onTekrarDene?: () => void;
  destekKodu?: string;
  titleAs?: 'p' | 'h1' | 'h2';
  kucuk?: boolean;
}

export const ErrorState = forwardRef<HTMLDivElement, ErrorStateProps>(
  ({ className, baslik, aciklama, onTekrarDene, destekKodu, titleAs = 'p', kucuk = false, ...props }, ref) => {
    const BaslikEtiketi = titleAs;
    const baslikMetni = baslik ?? UI_METIN.hata.baslik;

    if (kucuk) {
      return (
        <div ref={ref} role="alert" className={cn('flex flex-row items-center gap-3', className)} {...props}>
          <AlertCircle className="size-4 shrink-0 text-semantic-danger" aria-hidden />
          <BaslikEtiketi className="min-w-0 flex-1 text-body text-natural-text">{baslikMetni}</BaslikEtiketi>
          {onTekrarDene ? (
            <Button type="button" variant="secondary" size="sm" onClick={onTekrarDene}>
              {UI_METIN.hata.tekrarDene}
            </Button>
          ) : null}
        </div>
      );
    }

    return (
      <div
        ref={ref}
        role="alert"
        className={cn('flex flex-col items-center gap-2 py-12 text-center', className)}
        {...props}
      >
        <AlertCircle className="mb-2 size-8 text-semantic-danger" aria-hidden />
        <BaslikEtiketi className="text-subtitle font-semibold text-natural-text">{baslikMetni}</BaslikEtiketi>
        <p className="text-body text-natural-text-secondary">{aciklama ?? UI_METIN.hata.aciklama}</p>
        {onTekrarDene ? (
          <div className="mt-4">
            <Button type="button" variant="secondary" onClick={onTekrarDene}>
              {UI_METIN.hata.tekrarDene}
            </Button>
          </div>
        ) : null}
        {destekKodu ? (
          <p className="tabular-mono text-caption text-natural-text-muted">{UI_METIN.hata.destekKodu(destekKodu)}</p>
        ) : null}
      </div>
    );
  },
);
ErrorState.displayName = 'ErrorState';
