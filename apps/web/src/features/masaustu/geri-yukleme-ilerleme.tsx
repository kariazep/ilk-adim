import type { ReactElement } from 'react';
import type { GeriYuklemeAdimi } from '@shared/masaustu-kopru';
import { KapiKarti } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/geri-yukleme-ilerleme.tsx — Y8-4 kartı P3 iş 2: kapı sayfasının `geri-yukleniyor` aşaması; durumu
// kapı 250 ms aralıkla yoklar. Sürmekte olan adımın sade adı ve "Bilgisayarı kapatmayın" yazılır. Yüzde YOKTUR (adımların
// süresi bilinmez) ve düğme yoktur: iş yarıda kesilemez, pencerenin çarpısı da bu sırada bir şey yapmaz (G14).

const I = MASAUSTU_METIN.geriYukleme.ilerleme;
const ADIMLAR: readonly GeriYuklemeAdimi[] = ['guvenlik-yedegi', 'denetim', 'kurulum', 'dosyalar', 'tamamlama'];

export function GeriYuklemeIlerleme({ adim }: { adim: GeriYuklemeAdimi }): ReactElement {
  const sira = ADIMLAR.indexOf(adim);
  return (
    <KapiKarti baslik={I.baslik} aciklama={I.aciklama}>
      <div role="status" aria-label={I.etiket} className="flex flex-col gap-3">
        <p className="text-subtitle font-semibold text-natural-text-strong">{I.adimlar[adim]}</p>
        <ol className="grid grid-cols-5 gap-2" aria-hidden>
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
      <p className="text-body font-semibold text-natural-text">{I.kapatmayin}</p>
    </KapiKarti>
  );
}
