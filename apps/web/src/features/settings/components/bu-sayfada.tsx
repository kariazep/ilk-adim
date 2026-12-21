import { Link } from 'react-router';
import { SETTINGS_METIN } from '../messages';

// G55 Dalga 3 (spec §5.4 #1) — uzun sayfanın başındaki bölüm listesi. Çıpa
// bağlantıları (Link to="#id") location.hash'i değiştirir; SettingsShell'in
// hash döngüsü hedefi (katlıysa açıp) kaydırır. Mevcut `ayar-*` id'leri AYNEN.
export interface BuSayfadaBolumu {
  id: string;
  ad: string;
}
export function BuSayfada({ bolumler }: { bolumler: BuSayfadaBolumu[] }) {
  return (
    <nav aria-label={SETTINGS_METIN.kabuk.buSayfada} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
      <span className="font-semibold text-natural-text-muted">{SETTINGS_METIN.kabuk.buSayfada}:</span>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {bolumler.map((b) => (
          <li key={b.id}>
            <Link
              to={`#${b.id}`}
              className="inline-flex min-h-touch items-center text-natural-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent md:min-h-0"
            >
              {b.ad}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
