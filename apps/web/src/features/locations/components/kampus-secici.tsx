import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { useLocations } from '../../../hooks/use-locations';
import { LOCATIONS_METIN } from '../messages';

// features/locations/components/kampus-secici.tsx — G20 Faz 4A: topbar
// kampüs seçicisi. Gizleme kuralı BİLEREK bileşenin İÇİNDE (cocuk-secici.tsx
// AYNI kalıp, `cocuklar.length <= 1` erken dönüşü): tek kampüslü okulda `null` döner — çağıran
// (topbar.tsx) zaten yalnız `locations.length > 1` iken bu bileşeni lazy
// import eder, buradaki koşul ikinci bir savunma hattı (component tek başına
// da güvenli).
//
// "Kampüs" bir KİMLİK etiketidir (§9.4) — pasif kampüsler listede accent
// pill ile "Pasif" işaretlenir, Badge (semantic tone) KULLANILMAZ. Pill'in
// adın YANINA (aynı satır, boşlukla ayrık) eklenmesinin nedeni: Radix
// Select'in kapalı-tetikleyici görünümü (`SelectValue`) seçili öğenin metin
// içeriğini (`textContent`) düzleştirir — pill'in kendi span'ı dropdown
// LİSTESİNDE tam biçimiyle görünür (kart gereği budur), kapalı tetikleyicide
// yalnız düz metne döner ("Kampüs 3 Pasif") — görsel bozulma yok, yalnız
// rozet şekli kaybolur (nadir durum: pasif bir kampüs aktif filtre olarak
// seçili).
export default function KampusSecici() {
  const { locations, activeLocationId, canSelectAll, setActiveLocation } = useLocations();

  if (locations.length <= 1) return null;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="kampus-secici-tetikleyici" className="sr-only">
        {LOCATIONS_METIN.secici.etiket}
      </label>
      <Select value={activeLocationId} onValueChange={setActiveLocation}>
        <SelectTrigger
          id="kampus-secici-tetikleyici"
          aria-label={LOCATIONS_METIN.secici.etiket}
          // G113 T2 (K-G113-13 a, P16 KP04) — üst çubuğun tek 36 px hedefi 44 px oldu (öbür düğmeler 44 px).
          className="h-11 w-auto min-w-40"
          strong
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {canSelectAll ? <SelectItem value="all">{LOCATIONS_METIN.secici.tumKampusler}</SelectItem> : null}
          {locations.map((location) => (
            <SelectItem key={location.id} value={location.id}>
              {location.name}
              {!location.isActive ? (
                <>
                  {' '}
                  <span className="inline-flex h-5 items-center rounded-lg bg-accent-amber-bg px-1.5 text-caption font-semibold text-accent-amber">
                    {LOCATIONS_METIN.secici.pasifRozeti}
                  </span>
                </>
              ) : null}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
