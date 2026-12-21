import { useEffect, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { IlkadimKoprusu, KilitAyari } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { ErrorState } from '../../components/ui/error-state';
import { FormField } from '../../components/ui/form-field';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group';
import { Skeleton } from '../../components/ui/skeleton';
import { toast } from '../../components/ui/toast';
import { MASAUSTU_METIN } from './messages';
import {
  parolaDegistirmeSemasi,
  PAROLA_EN_AZ,
  useKilitDenemesi,
  type ParolaDegistirmeGirdisi,
} from './parola-kurallari';
import { DenemeDurumu, ParolaAlani } from './kurtarma-formu';
import { KurtarmaYenileme } from './kurtarma-yenileme';

// features/masaustu/kilit-ayarlari-bolumu.tsx — Y6-6 kartı A8, G15, G17: Hesabım → Profil'deki "Uygulama kilidi"
// kartının içeriği (kart başlığı sayfada; yalnız masaüstünde, web dönemindeki "Giriş yöntemi"nin yerinde). İki iş:
// · parola değiştirme: geçerli parola + yeni parola + tekrar → `parolaDegistir` (başarıda bildirim, form boşalır).
//   Yanlış geçerli parola ve bekleme, kilit ekranıyla AYNI sayacı ve AYNI metin kuralını kullanır.
// · "Kullanılmadığında kilitle": 5 / 10 / 15 / 30 dakika; seçilince `kilitAyariYaz` (başarıda bildirim; olmazsa
//   önceki seçim geri gelir). Bu bölüm ana uygulamada yaşar (bildirimler sayfanın bildirim alanına düşer).
// · Y8-3 kartı P3-4, G17: parola alanının altında kurtarma anahtarını da yenileme önerisi ve "Kurtarma anahtarını
//   yenile" (`kurtarma-yenileme.tsx`).
// Durumlar: yükleniyor = iskelet · hata = `kilitAyari()` `null` ya da reddedildi (tekrar dene) · "boş" yoktur.

const A = MASAUSTU_METIN.ayar;
const YANLIS_METNI = { yanlis: () => A.eskiYanlis, yanlisSon: A.eskiYanlis, genel: A.hata };
const BOSTA_SECENEKLERI: Array<KilitAyari['bostaDakika']> = [5, 10, 15, 30];

type KilitKoprusu = Pick<
  IlkadimKoprusu,
  'parolaDegistir' | 'kilitAyari' | 'kilitAyariYaz' | 'kurtarmaYenilemeHazirla' | 'kurtarmaYenilemeOnayla'
>;
type Yukleme = { durum: 'yukleniyor' } | { durum: 'hata' } | { durum: 'hazir'; ayar: KilitAyari };

export function KilitAyarlariBolumu({ kopru }: { kopru: KilitKoprusu }): ReactElement {
  const [yukleme, setYukleme] = useState<Yukleme>({ durum: 'yukleniyor' });
  const [deneme, setDeneme] = useState(0);

  useEffect(() => {
    let iptal = false;
    kopru.kilitAyari().then(
      (ayar) => {
        if (!iptal) setYukleme(ayar ? { durum: 'hazir', ayar } : { durum: 'hata' });
      },
      () => {
        if (!iptal) setYukleme({ durum: 'hata' });
      },
    );
    return () => {
      iptal = true;
    };
  }, [kopru, deneme]);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-natural-text-secondary">{A.aciklama}</p>
      {yukleme.durum === 'yukleniyor' ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : yukleme.durum === 'hata' ? (
        <ErrorState
          kucuk
          baslik={A.hata}
          onTekrarDene={() => {
            setYukleme({ durum: 'yukleniyor' });
            setDeneme((d) => d + 1);
          }}
        />
      ) : (
        <>
          <ParolaDegistirmeFormu kopru={kopru} />
          <KurtarmaYenileme kopru={kopru} />
          <BostaSecimi kopru={kopru} ilk={yukleme.ayar.bostaDakika} />
        </>
      )}
    </div>
  );
}

function ParolaDegistirmeFormu({ kopru }: { kopru: KilitKoprusu }) {
  const deneme = useKilitDenemesi(0);
  const kapali = deneme.kalanSn > 0;
  const form = useForm<ParolaDegistirmeGirdisi>({
    resolver: zodResolver(parolaDegistirmeSemasi),
    defaultValues: { eski: '', yeni: '', yeniTekrar: '' },
  });

  const onSubmit = form.handleSubmit(async ({ eski, yeni }) => {
    const sonuc = await deneme.dene(() => kopru.parolaDegistir({ eski, yeni }), YANLIS_METNI, 'birak');
    if (sonuc) {
      toast.success(A.parolaDegisti);
      form.reset();
      return;
    }
    form.resetField('eski');
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
      <FormField control={form.control} name="eski" label={A.eskiParola}>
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
      <FormField
        control={form.control}
        name="yeni"
        label={A.yeniParola}
        description={MASAUSTU_METIN.parola.parolaAciklama(PAROLA_EN_AZ)}
      >
        {(field, meta) => (
          <ParolaAlani
            {...field}
            id={meta.id}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
            disabled={kapali}
            autoComplete="new-password"
          />
        )}
      </FormField>
      <FormField control={form.control} name="yeniTekrar" label={A.yeniParolaTekrar}>
        {(field, meta) => (
          <ParolaAlani
            {...field}
            id={meta.id}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
            disabled={kapali}
            autoComplete="new-password"
          />
        )}
      </FormField>
      <DenemeDurumu hata={deneme.hata} kalanSn={deneme.kalanSn} />
      <p className="text-caption text-natural-text-muted">{MASAUSTU_METIN.kurtarmaYenileme.parolaOnerisi}</p>
      <div>
        <Button type="submit" loading={deneme.gonderiliyor} disabled={kapali}>
          {A.parolaDegistir}
        </Button>
      </div>
    </form>
  );
}

// Profil sayfasındaki tema satırıyla aynı düzen: ayar adı solda, seçenekler sağda, açıklama altta, ince üst ayırıcı.
function BostaSecimi({ kopru, ilk }: { kopru: KilitKoprusu; ilk: KilitAyari['bostaDakika'] }) {
  const [secili, setSecili] = useState(ilk);
  const [yaziliyor, setYaziliyor] = useState(false);

  const sec = async (deger: string) => {
    const dakika = Number(deger) as KilitAyari['bostaDakika'];
    if (yaziliyor || dakika === secili) return;
    const onceki = secili;
    setSecili(dakika);
    setYaziliyor(true);
    let tamam: boolean;
    try {
      tamam = await kopru.kilitAyariYaz({ bostaDakika: dakika });
    } catch {
      tamam = false;
    }
    setYaziliyor(false);
    if (tamam) {
      toast.success(A.bostaKaydedildi);
      return;
    }
    setSecili(onceki);
    toast.error(A.hata);
  };

  return (
    <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-6">
      <div className="flex flex-col gap-1">
        <span id="kilit-bosta-etiket" className="text-body font-semibold text-natural-text">
          {A.bostaEtiket}
        </span>
        <span className="text-caption text-natural-text-muted">{A.bostaAciklama}</span>
      </div>
      <RadioGroup
        value={String(secili)}
        onValueChange={(d) => void sec(d)}
        aria-labelledby="kilit-bosta-etiket"
        disabled={yaziliyor}
        className="flex-row flex-wrap items-center gap-4"
      >
        {BOSTA_SECENEKLERI.map((dakika) => (
          <label
            key={dakika}
            className="flex min-h-touch items-center gap-2 text-body text-natural-text md:min-h-0"
          >
            <RadioGroupItem value={String(dakika)} /> {A.bostaSecenek(dakika)}
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
