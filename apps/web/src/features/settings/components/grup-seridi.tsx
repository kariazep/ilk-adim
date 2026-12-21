import { Link } from 'react-router';
import type { GrupSlug } from '../ayar-rotalari';
import type { AyarGrubu } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';
import { cn } from '../../../lib/cn';

// G55 Dalga 2 — grup şeridi (spec §5.2, ≤5 öğe). settings-tabs.tsx'in segment
// dili (bg-natural-cream p-1, aktif öğe yüzeye çıkar, h-11 dokunma hedefi —
// ui/tabs.tsx TabsTrigger ile aynı) KORUNUR; Radix Tabs KULLANILMAZ (gerçek
// rotalar, geri/ileri çalışmalı). Aktiflik URL eşleşmesinden DEĞİL, konumun
// grubundan gelir (NavLink yalnız ilk sayfayı aktif sayardı) — bu yüzden Link
// + aria-current. Hedef grubun ilk GÖRÜNÜR sayfasıdır (gorunurGruplar boş grup
// döndürmez). md altında GİZLENİR (KonumCubugu'nun geri bağlantısı devralır).
const OGE =
  'inline-flex h-11 items-center justify-center whitespace-nowrap rounded-md px-3 text-caption font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent';

export function GrupSeridi({ gruplar, aktif }: { gruplar: AyarGrubu[]; aktif: GrupSlug }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <nav aria-label={SETTINGS_METIN.kabuk.grupSeridi} className="inline-flex items-center gap-1 rounded-lg bg-natural-cream p-1">
        {gruplar.map((grup) => {
          const aktifMi = grup.slug === aktif;
          return (
            <Link
              key={grup.slug}
              to={grup.sayfalar[0].rota}
              aria-current={aktifMi ? 'page' : undefined}
              className={cn(OGE, aktifMi ? 'bg-natural-surface-raised text-natural-text' : 'text-natural-text-secondary hover:text-natural-text')}
            >
              {grup.ad}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
