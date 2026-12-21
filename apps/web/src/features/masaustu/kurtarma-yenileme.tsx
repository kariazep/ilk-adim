import { useRef, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info, KeyRound } from 'lucide-react';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { FormField } from '../../components/ui/form-field';
import { toast } from '../../components/ui/toast';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { DenemeDurumu, ParolaAlani } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';
import { KurtarmaAnahtariIcerigi } from './parola-belirleme';
import { kilitSemasi, useKilitDenemesi, type KilitGirdisi } from './parola-kurallari';

// features/masaustu/kurtarma-yenileme.tsx — Y8-3 kartı P3-4, G17, K-Y8-6: Hesabım → "Uygulama kilidi" kartındaki
// "Kurtarma anahtarını yenile". Pencerede (1) uygulama parolası sorulur → `kurtarmaYenilemeHazirla` (ana süreç yeni
// anahtarı bellekte hazırlar, eskisi henüz geçerlidir); (2) yeni anahtar bir kez gösterilir, yazıldığı onaylanınca
// `kurtarmaYenilemeOnayla` ile geçerli olur. Onaylanmadan pencere kapanırsa onay gitmez. Eski yedeklerin eski anahtarla
// açılacağı yazılır. Yanlış parolada kilit ekranıyla AYNI metin ve bekleme kuralı (`useKilitDenemesi`; sayaç pencere
// kapansa da sürer). Anahtar YALNIZ bu bileşenin durumunda tutulur: sorgu önbelleğine, adrese ve günlüğe yazılmaz;
// pencere kapanınca silinir.

const R = MASAUSTU_METIN.kurtarmaYenileme;
const K = MASAUSTU_METIN.kurtarmaAnahtari;
const L = MASAUSTU_METIN.kilit;
const HATA_METNI = { yanlis: L.yanlis, yanlisSon: L.yanlisBekle, genel: R.hata };

type YenilemeKoprusu = Pick<IlkadimKoprusu, 'kurtarmaYenilemeHazirla' | 'kurtarmaYenilemeOnayla'>;

export function KurtarmaYenileme({ kopru }: { kopru: YenilemeKoprusu }): ReactElement {
  const [acik, setAcik] = useState(false);
  const [anahtar, setAnahtar] = useState<string | null>(null);
  // Her açılış yeni bir oturumdur: pencere kapandıktan sonra dönen hazırlama sonucu anahtarı ekrana getirmez.
  const oturum = useRef(0);
  const deneme = useKilitDenemesi(0);
  const kapali = deneme.kalanSn > 0;
  const form = useForm<KilitGirdisi>({ resolver: zodResolver(kilitSemasi), defaultValues: { parola: '' } });

  const degistir = (yeni: boolean) => {
    oturum.current += 1;
    setAnahtar(null);
    form.reset({ parola: '' });
    deneme.setHata(null);
    setAcik(yeni);
  };

  const onSubmit = form.handleSubmit(async ({ parola }) => {
    const bu = oturum.current;
    const sonuc = await deneme.dene(() => kopru.kurtarmaYenilemeHazirla(parola), HATA_METNI, 'birak');
    if (bu !== oturum.current) return;
    if (sonuc) {
      setAnahtar(sonuc.kurtarmaAnahtari);
      return;
    }
    form.resetField('parola');
  });

  const onayla = async (): Promise<boolean> => {
    let tamam: boolean;
    try {
      tamam = await kopru.kurtarmaYenilemeOnayla();
    } catch {
      tamam = false;
    }
    if (tamam) {
      toast.success(R.yenilendi);
      degistir(false);
      return true;
    }
    toast.error(R.hata);
    oturum.current += 1;
    setAnahtar(null);
    form.reset({ parola: '' });
    return false;
  };

  return (
    <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-6">
      <div className="flex flex-col gap-1">
        <span className="text-body font-semibold text-natural-text">{R.dugme}</span>
        <span className="text-caption text-natural-text-muted">{R.aciklama}</span>
      </div>
      <div>
        <Button type="button" variant="secondary" onClick={() => degistir(true)}>
          <KeyRound aria-hidden className="size-4" />
          {R.dugme}
        </Button>
      </div>
      <Dialog open={acik} onOpenChange={degistir}>
        <DialogContent>
          {anahtar === null ? (
            <form onSubmit={(e) => void onSubmit(e)} noValidate className="contents">
              <DialogHeader>
                <DialogTitle>{R.pencereBaslik}</DialogTitle>
                <DialogDescription>{R.pencereAciklama}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                <FormField control={form.control} name="parola" label={R.parola}>
                  {(field, meta) => (
                    <ParolaAlani
                      {...field}
                      id={meta.id}
                      error={meta.invalid}
                      aria-describedby={meta.describedBy}
                      disabled={kapali}
                      autoComplete="current-password"
                    />
                  )}
                </FormField>
                <DenemeDurumu hata={deneme.hata} kalanSn={deneme.kalanSn} />
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    {R.vazgec}
                  </Button>
                </DialogClose>
                <Button type="submit" loading={deneme.gonderiliyor} disabled={kapali}>
                  {R.olustur}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{K.baslik}</DialogTitle>
                <DialogDescription>{K.aciklama}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-6">
                <UyariKutusu tone="info" icon={<Info size={16} />}>
                  {R.eskiYedekler}
                </UyariKutusu>
                <KurtarmaAnahtariIcerigi anahtar={anahtar} onDevam={onayla} />
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
