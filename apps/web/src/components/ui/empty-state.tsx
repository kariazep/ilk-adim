import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';

// teknik-mimari.md §10.3 — Boş durum: "Henüz öğrenci kaydı yok" + "Öğrenci Ekle" kalıbı.
// Varyantsız, dikey ortalı; icon/description/action isteğe bağlı.
//
// G28 Adım 5 Kart A · A1 — `titleAs` (DAR, varsayılan DEĞİŞMEDİ): başlık
// kuralı (teknik-mimari.md §9.4 md.11) "her sayfa rotası TAM BİR <h1>
// üretir" der. ~140+ PageContainer/PageHeader altındaki kullanımda bu
// EmptyState'in başlığı sayfanın ana başlığı DEĞİLDİR (PageHeader zaten
// kendi h1'ini üretir) — bu yüzden `titleAs` varsayılanı **'p'** kalır ve
// bu kullanımlara ASLA 'h1' verilmez (verirse Adım 3'ün tek-h1 kapısı
// bozulur). `titleAs="h1"` YALNIZ kendi başlığı sayfanın TEK ve ana
// başlığı olan ekranlar içindir — bugün itibarıyla yalnız `routes/guards.tsx`in
// tam sayfa kapı ekranları (kendi PageContainer'ını taşımaz; Y7-7).
// 'h1' seçildiğinde render edilen etiket değişir, `className` BİREBİR
// AYNI kalır — başka hiçbir prop/davranış/görsel değişmez.
//
// G113 Dalga 1 · T3 — `tone` (varsayılan 'default'): YALNIZ ikon sarmalayıcısının
// rengini seçer. 'default' bugünkü soluk renktir (mevcut tüketiciler değişmez);
// 'info' bilgi, 'warning' dikkat gerektiren boş durum içindir (renk tek başına
// anlam taşımaz — başlık ve açıklama metni anlamı zaten verir).
export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  titleAs?: 'p' | 'h1';
  tone?: 'default' | 'info' | 'warning';
}

const IKON_RENGI: Record<NonNullable<EmptyStateProps['tone']>, string> = {
  default: 'text-natural-text-muted',
  info: 'text-semantic-info-text',
  warning: 'text-semantic-warning',
};

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, icon, title, description, action, titleAs = 'p', tone = 'default', ...props }, ref) => {
    const BaslikEtiketi = titleAs;
    return (
      <div
        ref={ref}
        className={cn('flex flex-col items-center gap-2 py-12 text-center', className)}
        {...props}
      >
        {icon ? (
          <div aria-hidden className={cn('mb-2', IKON_RENGI[tone])}>
            {icon}
          </div>
        ) : null}
        <BaslikEtiketi className="text-subtitle font-semibold text-natural-text">{title}</BaslikEtiketi>
        {description ? <p className="text-body text-natural-text-secondary">{description}</p> : null}
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    );
  },
);
EmptyState.displayName = 'EmptyState';
