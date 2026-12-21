import { useState, type ReactElement } from 'react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { SinifKarti } from './sinif-karti';
import { YerlesemediListesi } from './yerlesemedi-listesi';
import { DISTRIBUTION_METIN } from '../messages';
import type { SinifGorunumu, YerlesemediSatiri, TasimaHedefi } from '../tipler';

// features/distribution/components/oneri-adimi.tsx — G66 Dalga C Görev C
// (Sonnet-A; spec §1 K1/K2, §4). Sihirbazın 2. adımı: sınıf kartları ızgarası
// (375'te alt alta — grid-cols-1/md:grid-cols-2, rastgele ölçü YOK),
// "Yerleşemedi" bölümü ve eylem çubuğu (yeniden üret / kapsama dön / taslağı
// kaydet / uygula — `ConfirmDialog` onayıyla). SAF bileşen — hook/context
// YOK (yalnız yerel UI durumu — kapsama dön onay diyaloğunun açık/kapalı
// durumu — `useState`, nakil-dialog.tsx/kaydedilmemis-uyari.tsx İLE AYNI
// "kontrollü Dialog" kalıbı, veri okuma/yazma YOK).
// `hedefler` (elle taşıma Select'lerinin ortak seçenek listesi) `siniflar`
// prop'undan İÇERİDE türetilir — çağıranın (Sonnet-B'nin hook'u) her
// render'da yeniden hesaplamasına gerek YOK.
//
// G66 Dalga D-1 (Sonnet-B; görsel tur T-2) — `kirli`/`onKapsamaDon`: "Kapsama
// dön" düğmesi `kirli` iken (kaydedilmemiş elle taşıma var) `ConfirmDialog`
// ile (uygula onayıyla AYNI bileşen, AYRI açık-durum state'i) onay ister,
// değilken doğrudan `onKapsamaDon()` çağırır.
//
// G78 K3 (Sonnet-A; rapor 67 #4) — `kayitliSonuctanFarkli`: taslak KAYITLI
// tohumla otomatik yeniden üretildiğinde sonuç kaydedilenden farklıysa true
// (`use-dagitim.ts` hesaplar) — `UyariKutusu` ile adım başlığının altında
// gösterilir.
export interface OneriAdimiProps {
  siniflar: SinifGorunumu[];
  yerlesemeyenler: YerlesemediSatiri[];
  referans: string;
  taslakBaslik: string;
  yerlesenSayisi: number;
  degisenSayisi: number;
  kaydediliyor: boolean;
  uygulaniyor: boolean;
  kirli: boolean;
  kayitliSonuctanFarkli: boolean;
  onTasi: (childId: string, classId: string | null) => void;
  onYenidenUret: () => void;
  onBaslikDegis: (baslik: string) => void;
  onKaydet: () => void;
  onUygula: () => void;
  onKapsamaDon: () => void;
}

export function OneriAdimi(props: OneriAdimiProps): ReactElement {
  const M = DISTRIBUTION_METIN;
  const {
    siniflar,
    yerlesemeyenler,
    referans,
    taslakBaslik,
    yerlesenSayisi,
    degisenSayisi,
    kaydediliyor,
    uygulaniyor,
    kirli,
    kayitliSonuctanFarkli,
    onTasi,
    onYenidenUret,
    onBaslikDegis,
    onKaydet,
    onUygula,
    onKapsamaDon,
  } = props;

  const [kapsamaDonOnayAcik, setKapsamaDonOnayAcik] = useState(false);

  const hedefler: TasimaHedefi[] = siniflar.map((gorunum) => ({ sinif: gorunum.sinif, sayi: gorunum.ozet.sayi }));

  return (
    <div className="flex flex-col gap-6">
      {kayitliSonuctanFarkli ? (
        <UyariKutusu tone="warning" baslik={M.oneri.kayitliSonuctanFarkli.baslik}>
          {M.oneri.kayitliSonuctanFarkli.aciklama}
        </UyariKutusu>
      ) : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {siniflar.map((gorunum) => (
          <SinifKarti key={gorunum.sinif.classId} gorunum={gorunum} hedefler={hedefler} referans={referans} onTasi={onTasi} />
        ))}
      </div>

      <YerlesemediListesi satirlar={yerlesemeyenler} hedefler={hedefler} referans={referans} onTasi={onTasi} />

      <div className="flex flex-col gap-4 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={onYenidenUret}>
            {M.dugmeler.yenidenUret}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (kirli) setKapsamaDonOnayAcik(true);
              else onKapsamaDon();
            }}
          >
            {M.dugmeler.kapsamaDon}
          </Button>
          <ConfirmDialog
            open={kapsamaDonOnayAcik}
            onOpenChange={setKapsamaDonOnayAcik}
            title={M.kapsamaDonOnay.baslik}
            description={M.kapsamaDonOnay.aciklama}
            confirmLabel={M.kapsamaDonOnay.onayla}
            onConfirm={() => {
              setKapsamaDonOnayAcik(false);
              onKapsamaDon();
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:max-w-sm">
          <Label htmlFor="dagitim-taslak-baslik">{M.taslakAlani.etiket}</Label>
          <Input
            id="dagitim-taslak-baslik"
            placeholder={M.taslakAlani.placeholder}
            value={taslakBaslik}
            onChange={(olay) => onBaslikDegis(olay.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={onKaydet} disabled={kaydediliyor} loading={kaydediliyor}>
            {M.dugmeler.taslagiKaydet}
          </Button>
          <ConfirmDialog
            title={M.uygulaOnay.baslik}
            description={M.uygulaOnay.aciklama(yerlesenSayisi, degisenSayisi)}
            confirmLabel={M.uygulaOnay.onayla}
            loading={uygulaniyor}
            onConfirm={onUygula}
            trigger={<Button>{M.dugmeler.uygula}</Button>}
          />
        </div>
      </div>
    </div>
  );
}
