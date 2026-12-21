import { forwardRef } from 'react';
import type * as React from 'react';
import { cva } from 'class-variance-authority';
import { AlertCircle, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.4 — Badge YALNIZ DURUM içindir (§9.4/7 kategori-kimlik
// ilkesi: kategori/kimlik etiketleri semantic tone ALMAZ, accent pill kullanır —
// Görev 13). TAM 5 tone, kapalı union, `tone` ZORUNLU prop — genişletilmez.
export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-semantic-success-bg text-semantic-success',
  warning: 'bg-semantic-warning-bg text-semantic-warning',
  // G28 Adım 4 Tur 2 · C5a — AA kontrast borcu kapandı: %10 kompozit zemin
  // açık temada 4.28 taşıyordu (AA-altı, 4.5 eşiği geçmiyordu); success/
  // warning/info/neutral kardeşleri zaten -bg tokenını kullanıyordu, danger
  // tek istisnaydı. -bg'ye geçince açık 4.28→4.52, koyu 4.80→6.57 (ikisi de
  // AA'yı geçer). Zemin-kart ayrımı 1.16→1.10'a hafif düşer (kabul edilebilir
  // — rozetin sınırı bilgi taşımıyor, metni taşıyor).
  danger: 'bg-semantic-danger-bg text-semantic-danger',
  info: 'bg-semantic-info-bg text-semantic-info-text',
  neutral: 'bg-semantic-neutral-bg text-semantic-neutral',
};

// G28 Adım 2 Cephe 1 — rozet biçiminin tek kaynağı: `class-badge.tsx` ve
// accent pill çizen ekranlar (ör. belge-karti.tsx) buradan import eder.
export const ROZET_BICIM = 'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold';

// G113 Dalga 1 · T3 (D18) — `gap-1` ikon ile metin arasını açar; `rozet-kenarlik`
// zorlu renk kipinde (Windows yüksek karşıtlık) rozete 1 px çerçeve verir
// (app.css; renk tek başına anlam taşıyorsa o kipte kaybolur). İkisi YALNIZ
// Badge'in tabanındadır: ROZET_BICIM class-badge.tsx ve accent pill'lerle
// paylaşılır ve onların çıktısı DEĞİŞMEZ (kategori / kimlik etiketleri bu
// sözleşmenin dışındadır).
const badgeVariants = cva(`${ROZET_BICIM} gap-1 rozet-kenarlik`, { variants: { tone: TONE_CLASSES } });

/**
 * Ton → durum ikonu eşlemesinin TEK yeri (Badge ve MuhurRozet ortak kullanır).
 * `true` (varsayılan): danger → uyarı dairesi, warning → uyarı üçgeni; success,
 * info ve neutral ikonsuzdur. `false` / `null`: ikon yok. Başka bir düğüm
 * olduğu gibi çizilir. İkon dekoratiftir (`aria-hidden`): anlamı rozetin metni
 * taşır, ikon renge ek ikinci bir ipucudur (WCAG 1.4.1).
 */
export function rozetIkonu(tone: BadgeTone, ikon: boolean | React.ReactNode = true): React.ReactNode {
  if (ikon === false || ikon === null) return null;
  if (ikon !== true) return ikon;
  if (tone === 'danger') return <AlertCircle className="size-3.5 shrink-0" aria-hidden />;
  if (tone === 'warning') return <AlertTriangle className="size-3.5 shrink-0" aria-hidden />;
  return null;
}

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone: BadgeTone;
  /** Durum ikonu: `true` (varsayılan) ton varsayılanı, `false` / `null` kapalı, başka düğüm olduğu gibi. */
  ikon?: boolean | React.ReactNode;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, tone, ikon = true, children, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ tone }), className)} {...props}>
      {rozetIkonu(tone, ikon)}
      {children}
    </span>
  ),
);
Badge.displayName = 'Badge';
