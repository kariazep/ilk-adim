import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';
import { Button } from './button';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — form altı eylem çubuğu: Kaydet (gönder düğmesi) + isteğe bağlı
// Vazgeç. `form` özniteliği çubuk formun DIŞINDA durduğunda (ör. diyalog altlığı,
// yapışık çubuk) gönderimi doğru forma bağlar. `kirli` iken solda "kaydedilmemiş
// değişiklik" notu çıkar; `yapisik` çubuğu kaydırma kabının altına yapıştırır
// (uzun formda Kaydet her an erişilebilir olsun diye).
export interface KaydetCubuguProps extends React.HTMLAttributes<HTMLDivElement> {
  kaydetEtiketi?: string;
  vazgecEtiketi?: string;
  onVazgec?: () => void;
  kirli?: boolean;
  loading?: boolean;
  yapisik?: boolean;
  form?: string;
}

export const KaydetCubugu = forwardRef<HTMLDivElement, KaydetCubuguProps>(
  (
    { className, kaydetEtiketi, vazgecEtiketi, onVazgec, kirli = false, loading = false, yapisik = false, form, ...props },
    ref,
  ) => (
    <div
      ref={ref}
      className={cn(
        'flex flex-wrap items-center justify-end gap-3',
        yapisik && 'sticky bottom-0 border-t border-natural-border-subtle bg-natural-surface/95 py-3 backdrop-blur',
        className,
      )}
      {...props}
    >
      {kirli ? (
        <p className="mr-auto text-caption text-natural-text-secondary">{UI_METIN.kaydet.kaydedilmemis}</p>
      ) : null}
      {onVazgec ? (
        <Button type="button" variant="ghost" onClick={onVazgec}>
          {vazgecEtiketi ?? UI_METIN.kaydet.vazgec}
        </Button>
      ) : null}
      <Button type="submit" variant="primary" form={form} loading={loading}>
        {kaydetEtiketi ?? UI_METIN.kaydet.kaydet}
      </Button>
    </div>
  ),
);
KaydetCubugu.displayName = 'KaydetCubugu';
