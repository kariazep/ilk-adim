import { useEffect, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { KilitSonucu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { FormField } from '../../components/ui/form-field';
import { MASAUSTU_METIN } from './messages';
import { kilitSemasi, useKilitDenemesi, type KilitGirdisi } from './parola-kurallari';
import { DenemeDurumu, KapiKarti, KurtarmaFormu, ParolaAlani } from './kurtarma-formu';

// features/masaustu/kilit-ekrani.tsx — Y6-6 kartı A7, A9, G8: kapı sayfasının `kilitli` aşaması. Tek parola alanı,
// odak alanda → `kilidiAc`. Yanlış girişte alan boşalır ve odak alana döner; kalan deneme metni gösterilir. Bekleme
// başlayınca (ya da aşama beklemeyle geldiyse) alan ve düğme kapanır, geri sayım saniyede bir iner, sıfırda açılır.
// "Parolamı unuttum" aynı kartın yerine kurtarma formunu (parola yenileme kipi) getirir; "Parola girişine dön" geri
// getirir. Başarıda `onAcildi` (kapı durumu bir kez yeniden okur ve dönüş yoluna geçer).

const L = MASAUSTU_METIN.kilit;
const YANLIS_METNI = { yanlis: L.yanlis, yanlisSon: L.yanlisBekle, genel: L.hata };

export function KilitEkrani({
  ac,
  kurtar,
  onAcildi,
  beklemeSn = 0,
}: {
  ac: (parola: string) => Promise<KilitSonucu>;
  kurtar: (girdi: { anahtar: string; yeniParola: string }) => Promise<KilitSonucu>;
  onAcildi: () => void;
  beklemeSn?: number;
}): ReactElement {
  const [kurtarmada, setKurtarmada] = useState(false);
  if (kurtarmada) {
    return <KurtarmaFormu kip="parola" gonder={kurtar} onTamam={onAcildi} onGeri={() => setKurtarmada(false)} />;
  }
  return <ParolaGirisi ac={ac} onAcildi={onAcildi} beklemeSn={beklemeSn} onUnuttum={() => setKurtarmada(true)} />;
}

function ParolaGirisi({
  ac,
  onAcildi,
  beklemeSn,
  onUnuttum,
}: {
  ac: (parola: string) => Promise<KilitSonucu>;
  onAcildi: () => void;
  beklemeSn: number;
  onUnuttum: () => void;
}) {
  const deneme = useKilitDenemesi(beklemeSn);
  const kapali = deneme.kalanSn > 0;
  const form = useForm<KilitGirdisi>({ resolver: zodResolver(kilitSemasi), defaultValues: { parola: '' } });

  // Odak alanda: ilk açılışta ve bekleme bitip alan yeniden açılınca.
  // Alanın kaydı form kütüphanesinde çizimden sonra tamamlanır; odak bir sonraki görevde verilir.
  useEffect(() => {
    if (kapali) return;
    const zamanlayici = setTimeout(() => form.setFocus('parola'), 0);
    return () => clearTimeout(zamanlayici);
  }, [kapali, form]);

  const onSubmit = form.handleSubmit(async ({ parola }) => {
    const sonuc = await deneme.dene(() => ac(parola), YANLIS_METNI);
    if (sonuc) {
      onAcildi();
      return;
    }
    form.reset({ parola: '' });
    // Alan bekleme yüzünden kapanmadıysa odak alana döner (kapandıysa açılınca yukarıdaki etki odaklar).
    setTimeout(() => form.setFocus('parola'), 0);
  });

  return (
    <KapiKarti baslik={L.baslik} aciklama={L.aciklama}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="parola" label={MASAUSTU_METIN.parola.parola}>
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
        <Button type="submit" loading={deneme.gonderiliyor} disabled={kapali} className="w-full">
          {L.ac}
        </Button>
        <Button type="button" variant="ghost" onClick={onUnuttum} className="w-full">
          {L.unuttum}
        </Button>
      </form>
    </KapiKarti>
  );
}
