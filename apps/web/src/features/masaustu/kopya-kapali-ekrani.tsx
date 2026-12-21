import { useId, type ReactElement } from 'react';
import { GeriYuklemeDugmesi, KapiKarti, kapiTarihi, type GeriYuklemeGecisi } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/kopya-kapali-ekrani.tsx — Y8-4 kartı P3 iş 3, K-Y8-21: kapı sayfasının `kopya-kapali` aşaması. Bu
// bilgisayardaki kopya kapatılmıştır ve arka uç açılmaz; ekran okul bilgisayarına dönüşün dört adımını SIRAYLA anlatır
// (sıra önemlidir: kaldırma en sondadır). Altında yanlışlıkla kapatana çıkış: "Yedekten geri yükle".

const K = MASAUSTU_METIN.kopyaKapatma.kapali;

export function KopyaKapaliEkrani({
  tarih,
  gec,
  onGecildi,
}: { tarih: string | null } & GeriYuklemeGecisi): ReactElement {
  const siradaId = useId();
  return (
    <KapiKarti baslik={K.baslik} aciklama={tarih === null ? K.aciklamaTarihsiz : K.aciklama(kapiTarihi(tarih))}>
      <div className="flex flex-col gap-3">
        <h2 id={siradaId} className="text-body font-semibold text-natural-text">
          {K.sirada}
        </h2>
        <ol
          aria-labelledby={siradaId}
          className="flex list-decimal flex-col gap-3 pl-5 text-body text-natural-text marker:font-semibold marker:text-natural-accent"
        >
          {K.adimlar.map((adim) => (
            <li key={adim} className="pl-1">
              {adim}
            </li>
          ))}
        </ol>
      </div>
      <div className="border-t border-natural-border-subtle pt-6">
        <GeriYuklemeDugmesi gec={gec} onGecildi={onGecildi} aciklama={K.yanlislikla} />
      </div>
    </KapiKarti>
  );
}
