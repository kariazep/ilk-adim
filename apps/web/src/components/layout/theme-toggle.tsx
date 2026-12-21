import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/use-theme';
import { LAYOUT_METIN } from './messages';
import { cn } from '../../lib/cn';

/** İlkadım footer'ındaki Sun/Moon anahtarı: solda ikon+etiket, sağda durum rozeti. */
export function ThemeToggle({ className }: { className?: string }) {
  const { tema, degistir } = useTheme();
  const koyu = tema === 'koyu';
  return (
    <button
      type="button"
      onClick={degistir}
      aria-label={LAYOUT_METIN.tema.dugmeAria}
      aria-pressed={koyu}
      className={cn(
        // G17 T38 — odak halkası (sidebar.tsx ODAK_HALKASI ile aynı desen).
        // G28 Adım 3 Kalem 2 — dokunma hedefi ≥44px: min-h-touch … lg:min-h-0
        // kalıbı sidebar.tsx KATEGORI_ITEM_BASE'den birebir taklit edildi.
        // G93-A (2026-09-24) — kalıcı sidebar eşiği `md`→`lg` taşındığından
        // (spec §1.1 R1) bu kalıp da AYNI eşiğe taşındı (G93-B kalıntı temizliği).
        // G113 T2 (K-G113-2, P16 KP01) — zemin şeffaf beyaz katman (3,89:1) yerine kenar çubuğunun
        // aktif öğe plakası (5,79:1; koyu temada 12,28:1), hover zemini sidebar-hover; kenarlık aynen.
        'flex min-h-touch w-full items-center justify-between rounded-xl border border-sidebar-foreground/10 bg-sidebar-item-active px-3 py-2 text-caption font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-hover lg:min-h-0 ' +
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground',
        className,
      )}
    >
      <span className="flex items-center gap-2">
        {koyu ? <Moon aria-hidden className="size-4" /> : <Sun aria-hidden className="size-4" />}
        {koyu ? LAYOUT_METIN.tema.etiketKoyu : LAYOUT_METIN.tema.etiketAcik}
      </span>
    </button>
  );
}
