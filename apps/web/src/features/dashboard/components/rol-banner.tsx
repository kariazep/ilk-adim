import type { LucideIcon } from 'lucide-react';
import { cn } from '../../../lib/cn';

// features/dashboard/components/rol-banner.tsx — G30 Faz 3 (§2/§4): rol
// panolarının ORTAK üst banner'ı. Renk kimliği LİTERAL Record'tan gelir —
// dinamik `bg-accent-${aile}-bg` string üretimi Tailwind JIT taramasında
// derlenmeyebilir (components/ui/class-badge.tsx'teki COLOR_CLASSES literal Record'u İLE AYNI gerekçe; G30
// Faz 1 düzeltme turunun ÖNEMLİ-3 dersi — dotSinifi() runtime-türetme
// hatası AYNEN tekrarlanmasın).
// Y4-8 F8 — kurucu ve yönetici `natural` ailesini paylaşır; kullanılmaz kalan
// mor / turuncu aileler ve Kurucu'ya özel gradyan dekoru kaldırıldı.
// Y4-9a — veli girdisiyle birlikte kullanılmaz kalan pembe aile kaldırıldı.
// Y4-9b — muhasebe girdisiyle birlikte kullanılmaz kalan mavi aile kaldırıldı.
export type RolBannerAile = 'natural';

const ZEMIN_SINIFI: Record<RolBannerAile, string> = {
  // natural-accent'in kendi `-bg` takma-adı YOK (natural-accent-bg G30 Faz 0'da
  // yarı-saydam bir HERO ZEMİNİ olarak eklendi); burada, aşağıdaki
  // IKON_ROZET_SINIFI gibi, aynı token'ın `/10` opaklığı kullanılır.
  natural: 'bg-natural-accent/10',
};

const IKON_ROZET_SINIFI: Record<RolBannerAile, string> = {
  natural: 'bg-natural-accent/10 text-natural-accent',
};

export interface RolBannerProps {
  aile: RolBannerAile;
  Ikon: LucideIcon;
  baslik: string;
  aciklama: string;
}

export function RolBanner({ aile, Ikon, baslik, aciklama }: RolBannerProps) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl p-6', ZEMIN_SINIFI[aile])}>
      <div className="relative flex items-center gap-4">
        <span
          aria-hidden
          className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl', IKON_ROZET_SINIFI[aile])}
        >
          <Ikon size={24} />
        </span>
        <div className="min-w-0">
          <h2 className="text-subtitle font-semibold text-natural-text">{baslik}</h2>
          <p className="text-body text-natural-text-secondary">{aciklama}</p>
        </div>
      </div>
    </div>
  );
}
