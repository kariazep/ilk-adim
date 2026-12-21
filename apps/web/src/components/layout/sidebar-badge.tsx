import { cn } from '../../lib/cn';
import { LAYOUT_METIN } from './messages';

/** İlkadım nav sayacı: yuvarlak, 99 üstü "99+". Badge'in danger tonu.
 * Ölçü `--spacing-badge` token'ından (`h-badge`/`min-w-badge`) — İlkadım'ın
 * 18 pikselik rastgele-ölçü deseni design-guard'ın ARBITRARY_PX kuralına
 * takılır, bu yüzden app.css @theme'e token olarak taşındı. */
export function SidebarBadge({ sayi, className }: { sayi: number; className?: string }) {
  if (sayi <= 0) return null;
  return (
    <span
      className={cn(
        // G17 T28 — zemin danger→danger-solid, etiket surface-raised→on-accent:
        // yüzey token'ı koyu temada koyulaşıp etiket okunmaz oluyordu (3.32:1);
        // solid+beyaz çifti iki temada 5.62:1 (G113 K-G113-2: açık temada danger-solid koyulaştı).
        'ml-auto inline-flex h-badge min-w-badge shrink-0 items-center justify-center rounded-full bg-semantic-danger-solid px-1 text-caption font-semibold text-natural-on-accent',
        className,
      )}
    >
      {sayi > 99 ? LAYOUT_METIN.rozet.asimEtiketi : sayi}
    </span>
  );
}
