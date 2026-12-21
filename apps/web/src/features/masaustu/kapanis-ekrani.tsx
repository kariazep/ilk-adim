import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert } from 'lucide-react';
import type { IlkadimKoprusu, YedekAdimi, YedekAlmaHatasi } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { KapiKarti } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/kapanis-ekrani.tsx — Y8-3 kartı P3-2, G4, G15: kapı sayfasının `kapaniyor` aşaması. Ana pencere
// kapatılınca yedek gerekiyorsa program kilitlenir ve bu ekran çizilir; durumu kapı 250 ms aralıkla yoklar (adım ve
// hata ana süreçten gelir).
// · Sürerken: adımın sade adı (dört adım sırayla, geçenler işaretli) ve "Yedeklemeden kapat".
// · Hata varken (yedek durmuştur): nedenin metni, "Yeniden dene" (`kapanisYedeginiYenile`) ve "Yedeklemeden kapat"
//   (`yedeklemedenKapat`).
// Google Drive gönderimi için bilgisayarı açık bırakma notu her durumda yazılır (G15). Düğme beklerken meşguldür;
// ikinci basış ikinci çağrı üretmez. Bu modül sorgu önbelleği ya da veritabanı istemcisi ithal ETMEZ.

const Y = MASAUSTU_METIN.yedek;
const K = Y.kapanis;
const ADIMLAR: readonly YedekAdimi[] = ['dokum', 'dosyalar', 'dogrulama', 'kopya'];

type KapanisKoprusu = Pick<IlkadimKoprusu, 'yedeklemedenKapat' | 'kapanisYedeginiYenile'>;

export function KapanisEkrani({
  adim,
  hata,
  kopru,
}: {
  adim: YedekAdimi | null;
  hata: YedekAlmaHatasi | null;
  kopru: KapanisKoprusu;
}): ReactElement {
  const [mesgul, setMesgul] = useState<'dene' | 'kapat' | null>(null);
  const ucusta = useRef(false);

  const calistir = async (ad: 'dene' | 'kapat', is: () => Promise<void>) => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(ad);
    try {
      await is();
      // "Yedeklemeden kapat" başarılıysa program kapanmaktadır: düğmeler meşgul kalır, ikinci çağrı üretilmez.
      if (ad === 'kapat') return;
    } catch {
      // Köprü fırlatırsa durum yoklaması ekranı güncel tutar; düğme yeniden basılabilir.
    }
    ucusta.current = false;
    setMesgul(null);
  };

  const sira = adim === null ? -1 : ADIMLAR.indexOf(adim);

  return (
    <KapiKarti baslik={hata ? K.hataBaslik : K.baslik} aciklama={hata ? K.yedeklemedenNotu : K.aciklama}>
      {hata ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {Y.hatalar[hata]}
        </UyariKutusu>
      ) : (
        <div role="status" aria-label={K.ilerlemeEtiketi} className="flex flex-col gap-3">
          <p className="text-subtitle font-semibold text-natural-text-strong">
            {adim === null ? K.hazirlaniyor : Y.adimlar[adim]}
          </p>
          <ol className="grid grid-cols-4 gap-2" aria-hidden>
            {ADIMLAR.map((a, i) => (
              <li
                key={a}
                className={
                  i < sira
                    ? 'h-1.5 rounded-full bg-natural-accent'
                    : i === sira
                      ? 'h-1.5 animate-pulse rounded-full bg-natural-accent motion-reduce:animate-none'
                      : 'h-1.5 rounded-full bg-natural-border'
                }
              />
            ))}
          </ol>
        </div>
      )}
      <p className="text-caption text-natural-text-secondary">{K.bekleme}</p>
      <div className="flex flex-col gap-3">
        {hata ? (
          <Button
            loading={mesgul === 'dene'}
            disabled={mesgul === 'kapat'}
            onClick={() => void calistir('dene', () => kopru.kapanisYedeginiYenile())}
            className="w-full"
          >
            {K.yenidenDene}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          loading={mesgul === 'kapat'}
          disabled={mesgul === 'dene'}
          onClick={() => void calistir('kapat', () => kopru.yedeklemedenKapat())}
          className="w-full"
        >
          {K.yedeklemedenKapat}
        </Button>
      </div>
    </KapiKarti>
  );
}
