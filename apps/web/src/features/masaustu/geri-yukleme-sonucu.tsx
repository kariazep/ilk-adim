import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, KeyRound } from 'lucide-react';
import type { AcilisDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { KapiKarti, kapiTarihi } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/geri-yukleme-sonucu.tsx — Y8-4 kartı P3 iş 2, G6, G16: kapı sayfasının `geri-yukleme-bitti`
// aşaması. Başarıda hangi günün kayıtlarıyla ve hangi parolayla çalışıldığı yazılır; başarısızlıkta nedenin metni ve
// verinin değişmediği. "Devam" köprüden çıkar (`geriYuklemedenCik`; başarısızlıkta arka ucu ana süreç o an açar), sonra
// `onBitti` durumu yeniden okutur.

const S = MASAUSTU_METIN.geriYukleme.sonuc;

export type GeriYuklemeSonucuBilgisi = Extract<AcilisDurumu, { asama: 'geri-yukleme-bitti' }>['sonuc'];

export function GeriYuklemeSonucu({
  sonuc,
  kopru,
  onBitti,
}: {
  sonuc: GeriYuklemeSonucuBilgisi;
  kopru: Pick<IlkadimKoprusu, 'geriYuklemedenCik'>;
  onBitti: () => void;
}): ReactElement {
  const [mesgul, setMesgul] = useState(false);
  const ucusta = useRef(false);

  const devam = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    try {
      await kopru.geriYuklemedenCik();
    } catch {
      // Çıkış yanıtsız kalırsa durumun yeniden okunması ekranı doğru yere getirir; düğme yeniden basılabilir.
    }
    ucusta.current = false;
    setMesgul(false);
    onBitti();
  };

  return (
    <KapiKarti
      baslik={sonuc.tamam ? S.tamamBaslik : S.hataBaslik}
      aciklama={sonuc.tamam ? S.tamamAciklama(kapiTarihi(sonuc.yedekTarihi)) : S.hataAciklama}
    >
      {sonuc.tamam ? (
        <UyariKutusu tone={sonuc.parolaDegisti ? 'warning' : 'info'} icon={<KeyRound size={16} />}>
          {sonuc.parolaDegisti ? S.parolaDegisti : S.parolaAyni}
        </UyariKutusu>
      ) : (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {MASAUSTU_METIN.geriYukleme.hatalar[sonuc.hata]}
        </UyariKutusu>
      )}
      <Button loading={mesgul} onClick={() => void devam()} className="w-full">
        {S.devam}
      </Button>
    </KapiKarti>
  );
}
