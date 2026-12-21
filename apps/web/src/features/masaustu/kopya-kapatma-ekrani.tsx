import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert } from 'lucide-react';
import type { IlkadimKoprusu, YedekAdimi, YedekAlmaHatasi } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { KapiKarti } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/kopya-kapatma-ekrani.tsx — Y8-4 kartı P3 iş 2, G13: kapı sayfasının `kopya-kapatiliyor` aşaması;
// adımı ve hatayı kapı 250 ms aralıkla yoklar.
// · Sürerken: yedeğin adımının sade adı; düğme yok.
// · Hata varken (yedek, yedek klasörüne konamadı; kopya AÇIK kaldı): nedenin metni, "Yeniden dene" ve "Vazgeç"
//   (`kopyaKapatmaYaniti`). Yanıt beklerken iki düğme de kilitlidir; ikinci basış ikinci çağrı üretmez.

const K = MASAUSTU_METIN.kopyaKapatma.suruyor;
const Y = MASAUSTU_METIN.yedek;
const ADIMLAR: readonly YedekAdimi[] = ['dokum', 'dosyalar', 'dogrulama', 'kopya'];

type Yanit = 'yinele' | 'vazgec';

export function KopyaKapatmaEkrani({
  adim,
  hata,
  kopru,
}: {
  adim: YedekAdimi | null;
  hata: YedekAlmaHatasi | null;
  kopru: Pick<IlkadimKoprusu, 'kopyaKapatmaYaniti'>;
}): ReactElement {
  const [mesgul, setMesgul] = useState<Yanit | null>(null);
  const ucusta = useRef(false);

  const yanitla = async (yanit: Yanit) => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(yanit);
    try {
      await kopru.kopyaKapatmaYaniti(yanit);
    } catch {
      // Köprü fırlatırsa durum yoklaması ekranı güncel tutar; düğme yeniden basılabilir.
    }
    ucusta.current = false;
    setMesgul(null);
  };

  if (hata) {
    return (
      <KapiKarti baslik={K.hataBaslik} aciklama={K.hataAciklama}>
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {Y.hatalar[hata]}
        </UyariKutusu>
        <div className="flex flex-col gap-3">
          <Button
            loading={mesgul === 'yinele'}
            disabled={mesgul === 'vazgec'}
            onClick={() => void yanitla('yinele')}
            className="w-full"
          >
            {K.yenidenDene}
          </Button>
          <Button
            variant="secondary"
            loading={mesgul === 'vazgec'}
            disabled={mesgul === 'yinele'}
            onClick={() => void yanitla('vazgec')}
            className="w-full"
          >
            {K.vazgec}
          </Button>
        </div>
      </KapiKarti>
    );
  }

  const sira = adim === null ? -1 : ADIMLAR.indexOf(adim);
  return (
    <KapiKarti baslik={K.baslik} aciklama={K.aciklama}>
      <div role="status" aria-label={K.etiket} className="flex flex-col gap-3">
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
    </KapiKarti>
  );
}
