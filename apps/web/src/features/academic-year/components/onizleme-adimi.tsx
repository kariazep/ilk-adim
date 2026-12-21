import { useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { formatTutar } from '@shared/fees';
import { Stat } from '../../../components/ui/stat';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { ACADEMIC_YEAR_METIN } from '../messages';
import type { OnizlemeAdimiProps } from '../tipler';

// features/academic-year/components/onizleme-adimi.tsx — G67-C Görev 1
// (Sonnet-A; spec §4). Sihirbazın 3. adımı: beş sayı kartı (`Stat`), uyarı
// listesi (`UyariKutusu` tone="warning"), "geri alınamaz" uyarısı ve
// Geri/Uygula eylem çubuğu (Uygula `ConfirmDialog` onayıyla —
// distribution/oneri-adimi.tsx "Uygula" kalıbı AYNEN). SAF bileşen —
// hook/context YOK. 375'te sayı kartları grid-cols-1 ile alt alta.
//
// G67-D1 (Sonnet-B; B5) — `ConfirmDialog` artık KONTROLLÜ (yerel `onayAcik`
// state'i, karar-adimi.tsx'teki `planaDonOnayAcik` kalıbı AYNEN): `onConfirm`
// ÖNCE diyaloğu kapatır SONRA `onUygula()`yı çağırır — `onUygula` asenkron ve
// başarısız olsa da (use-devir.ts `uygula()` hata durumunda adım 3'te kalır)
// diyalog artık AÇIK KALMAZ. `trigger` düğmesi korunur; Radix'in kendi tıklama
// mantığı KONTROLLÜ Dialog'da da `onOpenChange(true)` çağırır, bu yüzden
// diyaloğu açmak için ayrıca bir onClick eklemeye gerek YOK.
export function OnizlemeAdimi(props: OnizlemeAdimiProps): ReactElement {
  const M = ACADEMIC_YEAR_METIN;
  const { ozet, yeniSinif, uyarilar, uygulaniyor, acikBorc, onGeri, onUygula } = props;
  const [onayAcik, setOnayAcik] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-subtitle font-semibold text-natural-text">{M.onizleme.baslik}</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:grid-cols-5">
        <Stat label={M.onizleme.sayilar.yeniSinif} value={yeniSinif} />
        <Stat label={M.onizleme.sayilar.terfi} value={ozet.terfi} />
        <Stat label={M.onizleme.sayilar.sinifsiz} value={ozet.sinifsiz} />
        <Stat label={M.onizleme.sayilar.mezun} value={ozet.mezun} />
        <Stat label={M.onizleme.sayilar.ayrildi} value={ozet.ayrildi} />
      </div>

      {uyarilar.length > 0 ? (
        <UyariKutusu tone="warning">
          <ul className="flex flex-col gap-1">
            {uyarilar.map((uyari, index) => (
              <li key={index}>{uyari}</li>
            ))}
          </ul>
        </UyariKutusu>
      ) : null}

      {acikBorc ? (
        <UyariKutusu tone="warning" baslik={M.onizleme.acikBorc.baslik(acikBorc.cocukSayisi, formatTutar(acikBorc.toplam))}>
          <p>{M.onizleme.acikBorc.aciklama}</p>
          <ul className="flex flex-col gap-1">
            {acikBorc.satirlar.map((satir) => (
              <li key={satir.childId}>
                {satir.ad} · {formatTutar(satir.tutar)}
              </li>
            ))}
          </ul>
          <Link
            to="/fees"
            className="font-medium text-natural-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
          >
            {M.onizleme.acikBorc.aidatEkrani}
          </Link>
        </UyariKutusu>
      ) : null}

      <p className="text-body text-natural-text-secondary">{M.onizleme.geriAlinamaz}</p>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={onGeri}>
          {M.dugmeler.geri}
        </Button>
        <ConfirmDialog
          open={onayAcik}
          onOpenChange={setOnayAcik}
          title={M.onizleme.onay.baslik}
          description={M.onizleme.onay.aciklama(ozet, yeniSinif)}
          confirmLabel={M.onizleme.onay.onayla}
          loading={uygulaniyor}
          onConfirm={() => {
            setOnayAcik(false);
            onUygula();
          }}
          trigger={<Button>{M.onizleme.uygula}</Button>}
        />
      </div>
    </div>
  );
}
