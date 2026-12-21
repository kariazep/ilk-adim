import { useId, useRef, useState, type ReactElement } from 'react';
import type { IlkadimKoprusu, KopyaKapatmaBaslangici } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { toast } from '../../components/ui/toast';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/geri-yukleme-karti.tsx — Y8-4 kartı P3 iş 5, G5, G13: Ayarlar → Okul → Yedekleme sayfasının son iki
// kartı. İkisinde de iş kapı sayfasında sürer: başlayınca pencereyi ana süreç değiştirir, düğme o ana dek meşgul kalır.
// · "Yedekten geri yükle" (`#ayar-geri-yukleme`): `geriYuklemeyeGec`. Kaydedilmemiş değişiklik sorusunda "Sayfada kal"
//   seçilirse `false` döner; hiçbir şeyin değişmediği bildirilir.
// · "Bu kopyayı kapat" (`#ayar-kopya-kapat`): ne zaman kullanılacağını söyler; yedek klasörü seçili değilse düğme
//   kapalıdır ve nedeni düğmeye bağlıdır. Onay penceresinden sonra `kopyayiKapat`.

const G = MASAUSTU_METIN.geriYukleme;
const K = MASAUSTU_METIN.kopyaKapatma.kart;

export function GeriYuklemeKarti({ kopru }: { kopru: Pick<IlkadimKoprusu, 'geriYuklemeyeGec'> }): ReactElement {
  const [mesgul, setMesgul] = useState(false);
  const ucusta = useRef(false);

  const gec = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    try {
      if (await kopru.geriYuklemeyeGec()) return;
      toast.info(G.acilmadi);
    } catch {
      toast.error(G.acilamadi);
    }
    ucusta.current = false;
    setMesgul(false);
  };

  return (
    <Card id="ayar-geri-yukleme" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{G.kart.baslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{G.kart.aciklama}</p>
        <div>
          <Button variant="secondary" loading={mesgul} onClick={() => void gec()}>
            {G.dugme}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function KopyaKapatmaKarti({
  kopru,
  klasorVar,
}: {
  kopru: Pick<IlkadimKoprusu, 'kopyayiKapat'>;
  klasorVar: boolean;
}): ReactElement {
  const [acik, setAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const ucusta = useRef(false);
  const nedenId = useId();

  const kapat = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    let sonuc: KopyaKapatmaBaslangici;
    try {
      sonuc = await kopru.kopyayiKapat();
    } catch {
      sonuc = { basladi: false, neden: 'bilinmeyen' };
    }
    if (sonuc.basladi) return;
    ucusta.current = false;
    setMesgul(false);
    setAcik(false);
    if (sonuc.neden === 'klasor-yok') toast.error(K.klasorYok);
    else if (sonuc.neden === 'bilinmeyen') toast.error(K.hata);
  };

  return (
    <Card id="ayar-kopya-kapat" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{K.aciklama}</p>
        {klasorVar ? null : (
          <p id={nedenId} className="text-caption text-natural-text-secondary">
            {K.klasorGerekli}
          </p>
        )}
        <div>
          <ConfirmDialog
            title={K.onayBaslik}
            description={K.onayAciklama}
            confirmLabel={K.onayla}
            tone="danger"
            loading={mesgul}
            open={acik}
            // Çağrı sürerken pencere kapanmaz.
            onOpenChange={(yeni) => {
              if (!mesgul) setAcik(yeni);
            }}
            onConfirm={() => void kapat()}
            trigger={
              <Button
                variant="dangerSecondary"
                disabled={!klasorVar}
                aria-describedby={klasorVar ? undefined : nedenId}
              >
                {K.dugme}
              </Button>
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
