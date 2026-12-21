import { useState, type ReactElement } from 'react';
import { Checkbox } from '../../../components/ui/checkbox';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { KararSatiri } from './karar-satiri';
import { ACADEMIC_YEAR_METIN } from '../messages';
import type { KararAdimiProps } from '../tipler';

// features/academic-year/components/karar-adimi.tsx — G67-C Görev 1
// (Sonnet-A; spec §4). Sihirbazın 2. adımı: dengeleme kuralları, öneri
// üret/yeniden üret tetikleyicisi, plan sınıflarının kartları (`KararSatiri`
// listesi) + mezun/ayrıldı/sınıfsız bölümleri + eylem çubuğu (Plana dön —
// kirliyse `ConfirmDialog` onayıyla, distribution/oneri-adimi.tsx "Kapsama
// dön" kalıbı AYNEN / Taslağı kaydet / İleri). SAF bileşen — kontrollü
// Dialog açık-durumu HARİÇ yerel durum YOK.
//
// G67-D1 (Sonnet-B; B7) — mezun/ayrıldı/sınıfsız bölümleri artık plan
// sınıflarının kartlarıyla AYNI görsel dilde `Card` (`CardHeader`+`CardTitle`
// başlık, `CardContent` içinde `KararSatiri` listesi) — önceden çıplak
// `<div>`+`<ul>` idi.
function ozelEgitimTavanDegis(deger: string): number | null {
  if (deger === '') return null;
  const sayi = Number(deger);
  return Number.isNaN(sayi) ? null : sayi;
}

export function KararAdimi(props: KararAdimiProps): ReactElement {
  const M = ACADEMIC_YEAR_METIN;
  const {
    plan,
    kurallar,
    onKurallar,
    sinifOzetleri,
    mezunlar,
    ayrilanlar,
    sinifsizlar,
    oneriVar,
    uretiliyor,
    kaydediliyor,
    kirli,
    kararKilidi,
    onOneriUret,
    onYenidenUret,
    onKarar,
    onTaslakKaydet,
    onPlanaDon,
    onIleri,
  } = props;

  const [planaDonOnayAcik, setPlanaDonOnayAcik] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="devir-kural-cinsiyet"
              checked={kurallar.cinsiyet}
              onCheckedChange={(deger) => onKurallar({ cinsiyet: deger === true })}
            />
            <Label htmlFor="devir-kural-cinsiyet" className="font-normal">
              {M.kurallar.cinsiyet}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="devir-kural-yas"
              checked={kurallar.yas}
              onCheckedChange={(deger) => onKurallar({ yas: deger === true })}
            />
            <Label htmlFor="devir-kural-yas" className="font-normal">
              {M.kurallar.yas}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="devir-kural-kardes"
              checked={kurallar.kardes}
              onCheckedChange={(deger) => onKurallar({ kardes: deger === true })}
            />
            <Label htmlFor="devir-kural-kardes" className="font-normal">
              {M.kurallar.kardes}
            </Label>
          </div>
        </div>
        <div className="flex max-w-xs flex-col gap-1.5">
          <Label htmlFor="devir-ozel-egitim-tavan">{M.kurallar.ozelEgitimTavan.etiket}</Label>
          <Input
            id="devir-ozel-egitim-tavan"
            type="number"
            min={0}
            placeholder={M.kurallar.ozelEgitimTavan.placeholder}
            value={kurallar.ozelEgitimTavan ?? ''}
            onChange={(olay) => onKurallar({ ozelEgitimTavan: ozelEgitimTavanDegis(olay.target.value) })}
          />
        </div>
        <div>
          {oneriVar ? (
            <Button variant="secondary" onClick={onYenidenUret} loading={uretiliyor}>
              {M.karar.yenidenUret}
            </Button>
          ) : (
            <Button onClick={onOneriUret} loading={uretiliyor}>
              {M.karar.oneriUret}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sinifOzetleri.map((ozet) => (
          <Card key={ozet.sinif.key}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{ozet.sinif.name}</CardTitle>
                <span className="text-body font-semibold text-natural-text">
                  {M.karar.sinifKarti.doluluk(ozet.ozet.sayi, ozet.sinif.capacity)}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-natural-text-secondary">
                <span>
                  {M.karar.sinifKarti.kiz}: {ozet.ozet.kiz}
                </span>
                <span>
                  {M.karar.sinifKarti.erkek}: {ozet.ozet.erkek}
                </span>
                <span>
                  {M.karar.sinifKarti.ozelEgitim}: {ozet.ozet.ozelEgitim}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y divide-natural-border-subtle">
                {ozet.satirlar.map((satir) => (
                  <KararSatiri
                    key={satir.cocuk.childId}
                    gorunum={satir}
                    plan={plan}
                    kararKilidi={kararKilidi}
                    onKarar={onKarar}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {mezunlar.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{M.karar.bolumler.mezun}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-natural-border-subtle">
              {mezunlar.map((gorunum) => (
                <KararSatiri
                  key={gorunum.cocuk.childId}
                  gorunum={gorunum}
                  plan={plan}
                  kararKilidi={kararKilidi}
                  onKarar={onKarar}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {ayrilanlar.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{M.karar.bolumler.ayrildi}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-natural-border-subtle">
              {ayrilanlar.map((gorunum) => (
                <KararSatiri
                  key={gorunum.cocuk.childId}
                  gorunum={gorunum}
                  plan={plan}
                  kararKilidi={kararKilidi}
                  onKarar={onKarar}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {sinifsizlar.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{M.karar.bolumler.sinifsiz}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-natural-border-subtle">
              {sinifsizlar.map((gorunum) => (
                <KararSatiri
                  key={gorunum.cocuk.childId}
                  gorunum={gorunum}
                  plan={plan}
                  kararKilidi={kararKilidi}
                  onKarar={onKarar}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-col gap-4 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            onClick={() => {
              if (kirli) setPlanaDonOnayAcik(true);
              else onPlanaDon();
            }}
          >
            {M.karar.kapsamaDon}
          </Button>
          <ConfirmDialog
            open={planaDonOnayAcik}
            onOpenChange={setPlanaDonOnayAcik}
            title={M.karar.kapsamaDonOnay.baslik}
            description={M.karar.kapsamaDonOnay.aciklama}
            confirmLabel={M.karar.kapsamaDonOnay.onayla}
            onConfirm={() => {
              setPlanaDonOnayAcik(false);
              onPlanaDon();
            }}
          />
          <Button variant="secondary" onClick={onTaslakKaydet} loading={kaydediliyor}>
            {M.karar.taslakKaydet}
          </Button>
        </div>
        <div className="flex flex-col gap-2">
          <div>
            <Button onClick={onIleri} disabled={!oneriVar}>
              {M.dugmeler.ileri}
            </Button>
          </div>
          {!oneriVar ? (
            <p role="status" className="text-caption text-natural-text-muted">
              {M.karar.ileriKilit}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
