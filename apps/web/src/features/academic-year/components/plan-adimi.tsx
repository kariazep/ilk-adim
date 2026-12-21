import { Fragment, type ReactElement } from 'react';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { ACADEMIC_YEAR_METIN } from '../messages';
import type { PlanAdimiProps } from '../tipler';

// features/academic-year/components/plan-adimi.tsx — G67-C Görev 1
// (Sonnet-A; spec §4). Sihirbazın 1. adımı: yeni eğitim yılının sınıf planı —
// elle yazılmış <table> (routes/settings/okul/kampusler.tsx kalıbı; projede
// Table/DataTable UI bileşeni YOK), satır başına düzenlenebilir Ad/Kapasite/
// Yaş grubu/Kampüs/Vardiya + salt okunur Kaynak sütunu ve satır silme. SAF
// bileşen — hook/context YOK, yalnız prop; tüm durum çağıranda
// (Sonnet-B'nin `use-devir.ts`'i) yaşar.
//
// Sentinel kalıbı distribution/kapsam-adimi.tsx (SENTINEL_KAMPUS_TUMU) İLE
// AYNI gerekçe: Radix Select `value=""` KABUL ETMEZ, kampüs id'leri (uuid) ve
// vardiya değerleri ('sabah'/'ogle') ile asla çakışmaz.
const SENTINEL_YOK = '__yok__';

function kapasiteDegis(deger: string): number | null {
  if (deger === '') return null;
  const sayi = Number(deger);
  return Number.isNaN(sayi) ? null : sayi;
}

export function PlanAdimi(props: PlanAdimiProps): ReactElement {
  const M = ACADEMIC_YEAR_METIN;
  const { plan, hatalar, kampusler, onEkle, onSil, onGuncelle, onIleri, ileriKilitli } = props;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-subtitle font-semibold text-natural-text">{M.plan.baslik}</h2>
        <p className="text-body text-natural-text-secondary">{M.plan.aciklama}</p>
      </div>

      {plan.length === 0 ? (
        <p className="text-body text-natural-text-secondary">{M.plan.bos}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                {/* G93-E (Görev B2) — scope="col" süpürmesi: 6 içerikli
                    başlık + boş son sütun (eylem düğmesi) hepsi sütun
                    başlığıdır, tek bir satır başlığı YOK. */}
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.ad}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.kapasite}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.yasGrubu}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.kampus}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.vardiya}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{M.plan.sutunlar.kaynak}</th>
                <th scope="col" className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {plan.map((satir, index) => {
                const satirNo = index + 1;
                const satirHatalari = hatalar[satir.key] ?? [];
                return (
                  <Fragment key={satir.key}>
                    <tr className="border-b border-natural-border-subtle last:border-b-0">
                      <td className="px-3 py-2">
                        <Input
                          value={satir.name}
                          aria-label={M.plan.alanEtiketi(M.plan.sutunlar.ad, satirNo)}
                          onChange={(olay) => onGuncelle(satir.key, { name: olay.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          min={0}
                          value={satir.capacity ?? ''}
                          aria-label={M.plan.alanEtiketi(M.plan.sutunlar.kapasite, satirNo)}
                          onChange={(olay) => onGuncelle(satir.key, { capacity: kapasiteDegis(olay.target.value) })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          value={satir.ageGroup ?? ''}
                          aria-label={M.plan.alanEtiketi(M.plan.sutunlar.yasGrubu, satirNo)}
                          onChange={(olay) =>
                            onGuncelle(satir.key, { ageGroup: olay.target.value === '' ? null : olay.target.value })
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          value={satir.locationId ?? SENTINEL_YOK}
                          onValueChange={(deger) =>
                            onGuncelle(satir.key, { locationId: deger === SENTINEL_YOK ? null : deger })
                          }
                        >
                          <SelectTrigger
                            aria-label={M.plan.alanEtiketi(M.plan.sutunlar.kampus, satirNo)}
                            className="w-40"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={SENTINEL_YOK}>{M.plan.belirtilmedi}</SelectItem>
                            {kampusler.map((kampus) => (
                              <SelectItem key={kampus.id} value={kampus.id}>
                                {kampus.ad}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          value={satir.shift ?? SENTINEL_YOK}
                          onValueChange={(deger) =>
                            onGuncelle(satir.key, {
                              shift: deger === SENTINEL_YOK ? null : (deger as 'sabah' | 'ogle'),
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label={M.plan.alanEtiketi(M.plan.sutunlar.vardiya, satirNo)}
                            className="w-36"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={SENTINEL_YOK}>{M.plan.belirtilmedi}</SelectItem>
                            <SelectItem value="sabah">{M.plan.vardiyaSecenekleri.sabah}</SelectItem>
                            <SelectItem value="ogle">{M.plan.vardiyaSecenekleri.ogle}</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2 text-body text-natural-text-secondary">
                        {satir.kaynakAd ?? M.plan.kaynakYok}
                      </td>
                      <td className="px-3 py-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={M.plan.satirSilEtiketi(satirNo)}
                          onClick={() => onSil(satir.key)}
                        >
                          {M.plan.sil}
                        </Button>
                      </td>
                    </tr>
                    {satirHatalari.length > 0 ? (
                      <tr className="border-b border-natural-border-subtle last:border-b-0">
                        <td colSpan={7} className="px-3 pb-2">
                          <div className="flex flex-col gap-1">
                            {satirHatalari.map((mesaj, mesajIndex) => (
                              <p key={mesajIndex} role="alert" className="text-caption text-semantic-danger">
                                {mesaj}
                              </p>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <Button variant="secondary" onClick={onEkle}>
          {M.plan.sinifEkle}
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <div>
          <Button onClick={onIleri} disabled={ileriKilitli}>
            {M.dugmeler.ileri}
          </Button>
        </div>
        {ileriKilitli ? (
          <p role="status" className="text-caption text-natural-text-muted">
            {M.plan.ileriKilit}
          </p>
        ) : null}
      </div>
    </div>
  );
}
