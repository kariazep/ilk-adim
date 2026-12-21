import { useState, type ReactElement } from 'react';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { toast } from '../../components/ui/toast';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/tanilama-karti.tsx — Y7-5 kartı G2, A1, A4: Hesabım → Profilim'de "Uygulama kilidi" kartından
// sonra duran "Tanılama dosyası" kartı (yalnız masaüstünde; köprüyü sayfa verir). Düğme `tanilamaKaydet()` çağırır;
// kayıt penceresini ve dosyayı ana süreç yönetir. Sonuç: `kaydedildi` → başarı bildirimi · `vazgecildi` → sessiz ·
// `hata` ya da fırlatma → hata bildirimi. Beklerken düğme yükleniyor durumundadır (ikinci tık çağrı üretmez).

const T = MASAUSTU_METIN.tanilama;

type TanilamaKoprusu = Pick<IlkadimKoprusu, 'tanilamaKaydet'>;

export function TanilamaKarti({ kopru }: { kopru: TanilamaKoprusu }): ReactElement {
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const kaydet = async () => {
    if (kaydediliyor) return;
    setKaydediliyor(true);
    let durum: 'kaydedildi' | 'vazgecildi' | 'hata';
    try {
      durum = (await kopru.tanilamaKaydet()).durum;
    } catch {
      durum = 'hata';
    }
    setKaydediliyor(false);
    if (durum === 'kaydedildi') toast.success(T.kaydedildi);
    else if (durum === 'hata') toast.error(T.hata);
  };

  return (
    <Card id="ayar-tanilama" className="max-w-lg scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{T.baslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-body text-natural-text-secondary">{T.aciklama}</p>
        <div>
          <Button variant="secondary" loading={kaydediliyor} onClick={() => void kaydet()}>
            {T.kaydet}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
