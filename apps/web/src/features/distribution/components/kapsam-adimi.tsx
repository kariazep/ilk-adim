import type { ReactElement } from 'react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Checkbox } from '../../../components/ui/checkbox';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { DISTRIBUTION_METIN } from '../messages';
import type { DagitimSecimi, DagitimKurallar, DagitimSinif, DagitimModu } from '../tipler';

// Radix Select `value=""` KABUL ETMEZ — boş dize hem placeholder hem de
// gerçek "boş seçenek" anlamına geldiğinden tetikleyici hiçbir metin
// göstermez (@radix-ui/react-select shouldShowPlaceholder('') === true,
// placeholder prop'u verilmediğinde de children boş kalır). Bu yüzden sentinel
// değer kullanılır — kampüs id'leri uuid olduğundan asla çakışmaz.
const SENTINEL_KAMPUS_TUMU = '__tumu__';

// features/distribution/components/kapsam-adimi.tsx — G66 Dalga C Görev C
// (Sonnet-A; spec §1 K3/K4, §4). Sihirbazın 1. adımı: eğitim yılı/kampüs
// seçimi, dağıtım modu (+ K3 uyarısı), dağıtıma girecek sınıfların çoklu
// seçimi, dengeleme kuralları (K4) ve "Öneri üret" tetikleyicisi. SAF
// bileşen — hook/context YOK (`useLocations`/`useQuery` dahil), yalnız prop;
// tüm durum çağıranda (Sonnet-B'nin hook'u) yaşar.
export interface KapsamAdimiProps {
  siniflar: DagitimSinif[];
  secim: DagitimSecimi;
  kurallar: DagitimKurallar;
  yillar: string[];
  kampusler: { id: string; ad: string }[];
  onSecim: (yama: Partial<DagitimSecimi>) => void;
  onKurallar: (yama: Partial<DagitimKurallar>) => void;
  onOneriUret: () => void;
  uretiliyor: boolean;
}

export function KapsamAdimi(props: KapsamAdimiProps): ReactElement {
  const M = DISTRIBUTION_METIN;
  const { siniflar, secim, kurallar, yillar, kampusler, onSecim, onKurallar, onOneriUret, uretiliyor } = props;

  function ozelEgitimTavanDegis(deger: string): void {
    if (deger === '') {
      onKurallar({ ozelEgitimTavan: null });
      return;
    }
    const sayi = Number(deger);
    onKurallar({ ozelEgitimTavan: Number.isNaN(sayi) ? null : sayi });
  }

  function sinifToggle(classId: string, secili: boolean): void {
    const sonraki = secili ? [...secim.classIds, classId] : secim.classIds.filter((id) => id !== classId);
    onSecim({ classIds: sonraki });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="dagitim-egitim-yili">{M.kapsam.yilEtiket}</Label>
          <Select value={secim.academicYear} onValueChange={(deger) => onSecim({ academicYear: deger })}>
            <SelectTrigger id="dagitim-egitim-yili" aria-label={M.kapsam.yilEtiket}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yillar.map((yil) => (
                <SelectItem key={yil} value={yil}>
                  {yil}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {kampusler.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dagitim-kampus">{M.kapsam.kampusEtiket}</Label>
            <Select
              value={secim.locationId ?? SENTINEL_KAMPUS_TUMU}
              onValueChange={(deger) => onSecim({ locationId: deger === SENTINEL_KAMPUS_TUMU ? null : deger })}
            >
              <SelectTrigger id="dagitim-kampus" aria-label={M.kapsam.kampusEtiket}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SENTINEL_KAMPUS_TUMU}>{M.kapsam.kampusTumu}</SelectItem>
                {kampusler.map((kampus) => (
                  <SelectItem key={kampus.id} value={kampus.id}>
                    {kampus.ad}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <Label>{M.kapsam.modBaslik}</Label>
        <RadioGroup
          value={secim.mod}
          onValueChange={(deger) => onSecim({ mod: deger as DagitimModu })}
          className="flex flex-col gap-3 sm:flex-row sm:gap-6"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem id="dagitim-mod-sinifsizlar" value="sinifsizlar" />
            <Label htmlFor="dagitim-mod-sinifsizlar" className="font-normal">
              {M.mod.sinifsizlar}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="dagitim-mod-yeniden-dengele" value="yeniden_dengele" />
            <Label htmlFor="dagitim-mod-yeniden-dengele" className="font-normal">
              {M.mod.yenidenDengele}
            </Label>
          </div>
        </RadioGroup>
        {secim.mod === 'yeniden_dengele' ? <UyariKutusu tone="warning">{M.yenidenDengeleUyarisi}</UyariKutusu> : null}
      </div>

      <div className="flex flex-col gap-3">
        <Label>{M.kapsam.siniflarBaslik}</Label>
        {siniflar.length === 0 ? (
          <p className="text-body text-natural-text-secondary">{M.kapsam.siniflarBos}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {siniflar.map((sinif) => {
              const secili = secim.classIds.includes(sinif.classId);
              const checkboxId = `dagitim-sinif-${sinif.classId}`;
              return (
                <div key={sinif.classId} className="flex items-center gap-2">
                  <Checkbox
                    id={checkboxId}
                    checked={secili}
                    onCheckedChange={(deger) => sinifToggle(sinif.classId, deger === true)}
                  />
                  <Label htmlFor={checkboxId} className="font-normal">
                    {sinif.ad} — {M.kapsam.sinifOzet(sinif.mevcut, sinif.kapasite, sinif.yasGrubu)}
                  </Label>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <Label>{M.kapsam.kurallarBaslik}</Label>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="dagitim-kural-cinsiyet"
              checked={kurallar.cinsiyet}
              onCheckedChange={(deger) => onKurallar({ cinsiyet: deger === true })}
            />
            <Label htmlFor="dagitim-kural-cinsiyet" className="font-normal">
              {M.kural.cinsiyet}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="dagitim-kural-yas"
              checked={kurallar.yas}
              onCheckedChange={(deger) => onKurallar({ yas: deger === true })}
            />
            <Label htmlFor="dagitim-kural-yas" className="font-normal">
              {M.kural.yas}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="dagitim-kural-kardes"
              checked={kurallar.kardes}
              onCheckedChange={(deger) => onKurallar({ kardes: deger === true })}
            />
            <Label htmlFor="dagitim-kural-kardes" className="font-normal">
              {M.kural.kardes}
            </Label>
          </div>
        </div>
        <div className="flex max-w-xs flex-col gap-1.5">
          <Label htmlFor="dagitim-ozel-egitim-tavan">{M.kural.ozelEgitimTavan.etiket}</Label>
          <Input
            id="dagitim-ozel-egitim-tavan"
            type="number"
            min={0}
            placeholder={M.kural.ozelEgitimTavan.placeholder}
            value={kurallar.ozelEgitimTavan ?? ''}
            onChange={(olay) => ozelEgitimTavanDegis(olay.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div>
          <Button onClick={onOneriUret} disabled={uretiliyor || secim.classIds.length === 0} loading={uretiliyor}>
            {M.dugmeler.oneriUret}
          </Button>
        </div>
        {secim.classIds.length === 0 ? (
          <p role="status" className="text-caption text-natural-text-muted">
            {M.kapsam.sinifSecimGerekli}
          </p>
        ) : null}
      </div>
    </div>
  );
}
