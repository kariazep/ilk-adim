import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/use-theme';
import { LAYOUT_METIN } from './messages';
import { cn } from '../../lib/cn';

// G30 Faz 1 (B1.7) — public (auth-öncesi) ekranlarda kullanılan tema düğmesi.
// Mevcut ThemeToggle (theme-toggle.tsx) `sidebar-foreground` renklerine
// bağlıdır — AppShell'in koyu sidebar zemininde tasarlanmıştı, açık bir
// public zeminde (natural-surface) görünmez. Bu YENİ bileşen natural-*
// token'larıyla çalışır (prototipteki pill: 1.5px natural-border kenarlık +
// natural-surface-raised zemin + natural-gold ikon + natural-text-secondary
// etiket + shadow-card) ve AYNI `LAYOUT_METIN.tema.*` metinlerini kullanır
// (yeni metin YOK). AppShell'e EKLENMEZ — yalnız giriş/davet/
// onboarding/404/kura gibi public ekranlarda kullanılır.
export function PublicTemaDugmesi({ className }: { className?: string }) {
  const { tema, degistir } = useTheme();
  const koyu = tema === 'koyu';
  return (
    <button
      type="button"
      onClick={degistir}
      aria-label={LAYOUT_METIN.tema.dugmeAria}
      aria-pressed={koyu}
      className={cn(
        'inline-flex min-h-touch items-center gap-2 rounded-full border border-natural-border bg-natural-surface-raised px-3.5 text-caption font-semibold text-natural-text-secondary shadow-card transition-colors hover:bg-natural-hover ' +
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
        className,
      )}
    >
      {koyu ? (
        <Moon aria-hidden size={16} className="text-natural-gold" />
      ) : (
        <Sun aria-hidden size={16} className="text-natural-gold" />
      )}
      {koyu ? LAYOUT_METIN.tema.etiketKoyu : LAYOUT_METIN.tema.etiketAcik}
    </button>
  );
}
