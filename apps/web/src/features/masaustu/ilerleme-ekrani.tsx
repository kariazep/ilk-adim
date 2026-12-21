import type { ReactElement } from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { IlerlemeCubugu } from '../../components/ui/ilerleme-cubugu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/ilerleme-ekrani.tsx — Y6-5 kartı A7: masaüstü kapı sayfasının "yükleniyor" durumu. Arka uç
// açılırken (ilk açılışta veritabanı kurulurken) ana sürecin bildirdiği yüzdeyi gösterir. İlk kurulumda kullanıcıya
// işlemin bir kez yapıldığı ve pencerenin kapatılmaması gerektiği söylenir; olağan açılışta kısa metin yeter.
// Sayfanın tek h1'i buradadır; ürün simgesi `public/favicon.svg`dir (süs, ekran okuyucudan gizli).
export function IlerlemeEkrani({ yuzde, ilkKurulum }: { yuzde: number; ilkKurulum: boolean }): ReactElement {
  const deger = Math.round(Math.min(Math.max(yuzde, 0), 100));
  const { acilis } = MASAUSTU_METIN;
  return (
    <Card className="w-full max-w-lg">
      <CardContent className="flex flex-col gap-6 p-8">
        <img src="/favicon.svg" alt="" aria-hidden className="size-12" />
        <div className="flex flex-col gap-2">
          <h1 className="text-title font-semibold text-natural-text">
            {ilkKurulum ? acilis.ilkKurulumBaslik : acilis.aciliyorBaslik}
          </h1>
          <p className="text-body text-natural-text-secondary">
            {ilkKurulum ? acilis.ilkKurulumAciklama : acilis.aciliyorAciklama}
          </p>
        </div>
        <IlerlemeCubugu deger={deger} etiket={acilis.ilerlemeEtiketi} />
      </CardContent>
    </Card>
  );
}
