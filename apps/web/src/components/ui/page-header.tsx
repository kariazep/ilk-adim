import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.3 — sayfa üstü başlık şeridi: başlık (+ opsiyonel
// açıklama) solda, eylemler (buton vb.) sağda. Varyantsız, tek düzen.
// `title` ReactNode kabul eder (yalnız string DEĞİL) — Görev 6 (/classes/:id)
// başlıkta ClassBadge (kimlik accent pill'i) gösterir; string olan tüm mevcut
// kullanımlar (settings/organization vb.) geriye dönük ETKİLENMEZ.
//
// G93-E: yazdırma alanı varken print.css `:has` kuralı gizler; düz Ctrl+P'de
// başlık basılır. Kök `data-print-baslik` taşır (`print:hidden` DEĞİL) —
// `styles/print.css`teki `body:has([data-print-area]) [data-print-baslik]`
// kuralı bu başlığı YALNIZ bir yazdırma alanı (`data-print-area`) DOM'dayken
// gizler; hiçbir yazdırma alanı mount değilken (düz Ctrl+P) sayfa başlığı
// kağıda BASILIR — önceki koşulsuz `print:hidden` düz Ctrl+P'yi başlıksız
// bırakıyordu. `actions` sarmalayıcısı (aşağıda) her zaman `data-print-hidden`
// taşır — araç/eylem düğmeleri yazdırma alanı olsun olmasın basılmaz.
//
// G113 Dalga 1 · T5 — iki yeni isteğe bağlı yuva. `baglam`: başlıkla AYNI satırda (başlığın
// sağında, dar ekranda altına sarar) kimlik etiketi kabı — sınıf adı, kampüs, dönem gibi
// bağlam çipleri. `sekmeler`: kökün SON çocuğu, tam genişlikte (`basis-full`) başlık,
// açıklama ve eylemlerin ALTINDA durur, yazdırmada gizlenir (`data-print-hidden`);
// içi boş kalırsa (tek sekmede SayfaSekmeleri hiçbir şey çizmez) `empty:hidden` ile
// satır aralığı da oluşmaz; `min-w-0` kabın dar ekranda küçülmesine izin verir (yoksa
// sekme şeridinin içerik genişliği kabı ve sayfayı genişletirdi, şerit kendi içinde
// kaydırılamazdı). Yuva verilmediğinde DOM ve sınıflar eskisiyle BİREBİR aynıdır.
export interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  sekmeler?: React.ReactNode;
  baglam?: React.ReactNode;
}

export const PageHeader = forwardRef<HTMLDivElement, PageHeaderProps>(
  ({ className, title, description, actions, sekmeler, baglam, ...props }, ref) => {
    const baslik = <h1 className="text-title font-bold text-natural-text">{title}</h1>;
    return (
      <div
        ref={ref}
        data-print-baslik
        className={cn('flex flex-wrap items-start justify-between gap-4', className)}
        {...props}
      >
        <div className="flex flex-col gap-2">
          {baglam ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {baslik}
              <div className="flex flex-wrap items-center gap-2">{baglam}</div>
            </div>
          ) : (
            baslik
          )}
          {description ? <p className="text-body text-natural-text-secondary">{description}</p> : null}
        </div>
        {/* G38 Task 9 (spec §6.5) — `flex-wrap`: /admin/organizations/:id başlığı
            artık BEŞ düğme + bir uyarı metni taşıyor; 375 px'te tek satıra
            sığmayıp yatay taşma üretiyordu. Sarmalayıcının kendisi (`ref` alan kök `div`)
            zaten `flex-wrap`; taşan yalnız bu iç eylem kutusuydu. Başka hiçbir
            kullanım ETKİLENMEZ (tek satıra sığan eylemler zaten sarmaz). */}
        {actions ? <div data-print-hidden className="flex flex-wrap items-center gap-3">{actions}</div> : null}
        {sekmeler ? (
          <div data-print-hidden className="min-w-0 basis-full empty:hidden">
            {sekmeler}
          </div>
        ) : null}
      </div>
    );
  },
);
PageHeader.displayName = 'PageHeader';
