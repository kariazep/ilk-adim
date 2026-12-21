import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge'ün varsayılan `text-color` grubu, kendi bilinen grubuna
// girmeyen HER "text-<kelime>" sınıfını (ör. text-natural-text-secondary)
// joker (isAny) kabul eder. app.css @theme'deki özel tipografi token'ları
// (text-caption/body/subtitle/title/display ve G113'ün dokunmatik boyutu
// text-dokunmatik) bu jokerle aynı gruba (text-color)
// düşüyor ve METİN RENGİYLE SESSİZCE ÇAKIŞIYORDU — ör. cva çıktısı
// `text-natural-surface-raised … text-body` birleştiğinde renk sınıfı
// düşüyordu (Button/Label testinde yakalandı; brief'teki primary buton
// kontrast kararını — beyaz etiket — bozardı). Bu token'ları `font-size`
// grubuna açıkça kaydederek çakışmayı gerçek font-size çakışmalarıyla
// (ör. text-body + text-subtitle → sonuncu kazanır) sınırlıyoruz. Yeni bir
// tipografi ölçeği token'ı eklenirse buraya da eklenmeli.
export const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': ['text-caption', 'text-body', 'text-subtitle', 'text-title', 'text-display', 'text-dokunmatik'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
