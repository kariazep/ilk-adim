import { SettingsShell } from '../../features/settings/components/settings-shell';
import { AyarHub } from '../../features/settings/components/ayar-hub';
import { gorunurGruplar } from '../../features/settings/ayar-gruplari';
import { useLocations } from '../../hooks/use-locations';

// routes/settings/index.tsx — G55 Dalga 2: /settings artık gerçek bir sayfa
// (spec §5.1): dört grup kartı, her satır tek tıkla hedefe. Y5-5b (2026-12-08) — dört grup her zaman
// görünür; "tek grup görünüyorsa ilk sayfaya yönlen" dalı kalktı.
// H1 kabukta ("Ayarlar" — konum yok). Y4-8 (F10) — "Kampüsler" yalnız kampüs sayısı 1'den büyükken listelenir.
export default function SettingsIndexPage() {
  const kampusSayisi = useLocations().locations.length;
  const gruplar = gorunurGruplar(kampusSayisi);
  return (
    <SettingsShell>
      <AyarHub gruplar={gruplar} />
    </SettingsShell>
  );
}
