// G13 — İLK ADIM PORTAL marka logosu. Tasarım KULLANICININ KENDİSİNE ait
// (2026-08-10 yüklediği üç dosya: şeffaf/gündüz/gece); burada raster yerine
// birebir SVG olarak yeniden çizildi (kart: raster yasak, her boyutta net,
// tema token'larıyla renklenir). Filiz + İ noktası: toprak çizgisinden
// yükselen gövde, iki yaprak, üstte güneş (İ'nin noktası gibi).
// Renkler app.css @theme logo-* token'larından; gövde+toprak koyu temada
// otomatik açılır (.dark --color-logo-stem override).
import { URUN_ADI, URUN_ALT_BASLIK } from '../../lib/brand';
import { cn } from '../../lib/cn';

export interface LogoProps {
  /** Simgenin kare kenarı (px). */
  size?: number;
  /** "mark" = yalnız simge; "full" = simge + iki satırlık marka yazısı. */
  variant?: 'mark' | 'full';
  className?: string;
}

function Mark({ size, etiket, className }: { size: number; etiket?: string; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="77 80 340 340"
      fill="none"
      role={etiket ? 'img' : undefined}
      aria-label={etiket}
      aria-hidden={etiket ? undefined : true}
      className={cn('shrink-0', className)}
    >
      {/* Güneş / İ noktası */}
      <circle cx="248" cy="134" r="43" className="fill-logo-sun" />
      {/* Gövde */}
      <rect x="236" y="198" width="34" height="200" rx="17" className="fill-logo-stem" />
      {/* Sağ yaprak (açık yeşil) */}
      <path
        d="M266 248 C266 208 292 180 358 176 C362 214 332 250 266 248 Z"
        className="fill-logo-leaf-light"
      />
      {/* Sol yaprak (koyu yeşil) */}
      <path
        d="M246 284 C246 240 214 214 148 218 C144 260 178 290 246 284 Z"
        className="fill-logo-leaf"
      />
      {/* Toprak yayı — geniş ve yayvan; gövde tepe noktasının içinden geçer */}
      <path
        d="M162 396 Q257 356 352 396"
        strokeWidth="26"
        strokeLinecap="round"
        className="stroke-logo-stem"
      />
    </svg>
  );
}

export function Logo({ size = 32, variant = 'mark', className }: LogoProps) {
  if (variant === 'mark') {
    return <Mark size={size} etiket={URUN_ADI} className={className} />;
  }
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-3', className)}>
      <Mark size={size} />
      <span className="min-w-0">
        <span className="block truncate text-caption font-semibold tracking-widest">{URUN_ADI}</span>
        <span className="block truncate text-caption opacity-70">{URUN_ALT_BASLIK}</span>
      </span>
    </span>
  );
}
