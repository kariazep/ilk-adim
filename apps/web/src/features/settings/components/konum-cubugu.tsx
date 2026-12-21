import { Link } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { AYARLAR_KOK } from '../ayar-rotalari';
import type { AyarGrubu } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';

// G55 Dalga 2 — breadcrumb. Tek <nav>/<ol>: dar ekranda (md altı) yalnız
// "‹ Ayarlar" geri bağlantısı görünür (grup şeridi gizlenir, spec §5.3 liste →
// detay → geri kalıbı); md ve üstünde "Ayarlar › <Grup>". Ekran okuyucu her iki
// genişlikte AYNI ağacı okur — çift bağlantı yok. 44px dokunma hedefi mobilde
// (min-h-touch), masaüstünde satır yüksekliğine iner (md:min-h-0).
export function KonumCubugu({ grup }: { grup: AyarGrubu }) {
  return (
    <nav aria-label={SETTINGS_METIN.kabuk.konum}>
      <ol className="flex items-center gap-2 text-caption text-natural-text-muted">
        <li>
          <Link
            to={AYARLAR_KOK}
            className="inline-flex min-h-touch items-center gap-1 rounded-md underline-offset-4 transition-colors hover:text-natural-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent md:min-h-0"
          >
            <ChevronLeft aria-hidden className="size-4 md:hidden" />
            {SETTINGS_METIN.baslik}
          </Link>
        </li>
        <li aria-hidden className="hidden md:block">
          {SETTINGS_METIN.arama.konumAyraci}
        </li>
        <li aria-current="page" className="hidden font-semibold text-natural-text md:block">
          {grup.ad}
        </li>
      </ol>
    </nav>
  );
}
