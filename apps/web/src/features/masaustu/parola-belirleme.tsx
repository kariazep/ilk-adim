import { Fragment, useRef, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Copy } from 'lucide-react';
import type { ParolaHazirlamaSonucu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { FormField } from '../../components/ui/form-field';
import { MASAUSTU_METIN } from './messages';
import { parolaBelirlemeSemasi, PAROLA_EN_AZ, useKilitDenemesi, type ParolaBelirlemeGirdisi } from './parola-kurallari';
import { DenemeDurumu, KapiKarti, ParolaAlani } from './kurtarma-formu';

// features/masaustu/parola-belirleme.tsx — Y6-6 kartı A7, G5, G6, G7: kapı sayfasının `parola-belirle` aşaması, iki
// adım. (1) İki parola alanı → `hazirla` (köprüde `parolaHazirla`: ana süreç parolanın özetini ve kurtarma anahtarını
// bellekte hazırlar, diske henüz yazmaz). (2) Dönen kurtarma anahtarı bir kez gösterilir; yönetici kâğıda yazdığını
// onaylamadan "Devam" kapalıdır → `onayla` (köprüde `parolaOnayla`: diske yazılır). `onayla` `false` dönerse hata
// gösterilir ve parola alanlarına dönülür (yeniden hazırlama YENİ anahtar üretir). Anahtar YALNIZ bu bileşenin
// durumunda tutulur: depoya, adrese ve günlüğe yazılmaz.

const P = MASAUSTU_METIN.parola;
const K = MASAUSTU_METIN.kurtarmaAnahtari;
const HATA_METNI = { yanlis: () => P.hata, yanlisSon: P.hata, genel: P.hata };

export function ParolaBelirleme({
  hazirla,
  onayla,
  onOnaylandi,
}: {
  hazirla: (parola: string) => Promise<ParolaHazirlamaSonucu>;
  onayla: () => Promise<boolean>;
  onOnaylandi: () => void;
}): ReactElement {
  const [anahtar, setAnahtar] = useState<string | null>(null);
  const deneme = useKilitDenemesi(0);
  const form = useForm<ParolaBelirlemeGirdisi>({
    resolver: zodResolver(parolaBelirlemeSemasi),
    defaultValues: { parola: '', parolaTekrar: '' },
  });

  const onSubmit = form.handleSubmit(async ({ parola }) => {
    const sonuc = await deneme.dene(() => hazirla(parola), HATA_METNI, 'birak');
    if (sonuc) setAnahtar(sonuc.kurtarmaAnahtari);
  });

  const onaylandi = async (): Promise<boolean> => {
    let tamam: boolean;
    try {
      tamam = await onayla();
    } catch {
      tamam = false;
    }
    if (tamam) {
      onOnaylandi();
      return true;
    }
    setAnahtar(null);
    form.reset({ parola: '', parolaTekrar: '' });
    deneme.setHata(P.hata);
    return false;
  };

  if (anahtar !== null) return <KurtarmaAnahtari anahtar={anahtar} onDevam={onaylandi} />;

  return (
    <KapiKarti baslik={P.baslik} aciklama={P.aciklama}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="parola" label={P.parola} description={P.parolaAciklama(PAROLA_EN_AZ)}>
          {(field, meta) => (
            <ParolaAlani
              {...field}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
              autoComplete="new-password"
            />
          )}
        </FormField>
        <FormField control={form.control} name="parolaTekrar" label={P.parolaTekrar}>
          {(field, meta) => (
            <ParolaAlani
              {...field}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
              autoComplete="new-password"
            />
          )}
        </FormField>
        <DenemeDurumu hata={deneme.hata} kalanSn={0} />
        <Button type="submit" loading={deneme.gonderiliyor} className="w-full">
          {P.kaydet}
        </Button>
      </form>
    </KapiKarti>
  );
}

// Kurtarma anahtarının tek gösterimi. Anahtar kâğıda yazılacağı için eş aralıklı, iri ve dörtlü gruplar hâlinde,
// "kâğıt" yüzeyinde (natural-cream, kesik çizgili kenar) durur; bu ekranın tek vurgusudur. Vitrinde de doğrudan çizilir.
export function KurtarmaAnahtari({
  anahtar,
  onDevam,
}: {
  anahtar: string;
  onDevam: () => Promise<boolean>;
}): ReactElement {
  return (
    <KapiKarti baslik={K.baslik} aciklama={K.aciklama}>
      <KurtarmaAnahtariIcerigi anahtar={anahtar} onDevam={onDevam} />
    </KapiKarti>
  );
}

// Anahtar kutusu, kopyalama, uyarı, "yazdım" onayı ve "Devam". Kapı sayfası ile Hesabım'daki "Kurtarma anahtarını
// yenile" penceresi (Y8-3 kartı P3-4, G17) bu içeriği paylaşır.
export function KurtarmaAnahtariIcerigi({
  anahtar,
  onDevam,
}: {
  anahtar: string;
  onDevam: () => Promise<boolean>;
}): ReactElement {
  const [onaylandi, setOnaylandi] = useState(false);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const ucusta = useRef(false);

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(anahtar);
      setKopyalandi(true);
    } catch {
      setKopyalandi(false);
    }
  };

  // Başarıda düğme meşgul kalır: kapı durumu yeniden okuyup ekranı değiştirene dek ikinci onay gitmez.
  const devam = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setGonderiliyor(true);
    if (await onDevam()) return;
    ucusta.current = false;
    setGonderiliyor(false);
  };

  const gruplar = anahtar.split('-');

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-dashed border-natural-border-strong bg-natural-cream px-4 py-5">
          <p
            data-testid="kurtarma-anahtari"
            className="text-center font-mono text-subtitle font-semibold text-natural-text-strong select-all"
          >
            {gruplar.map((grup, i) => (
              <Fragment key={i}>
                {i > 0 ? <span className="px-0.5 text-natural-text-muted">-</span> : null}
                <span>{grup}</span>
              </Fragment>
            ))}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-caption text-natural-text-muted">
            {kopyalandi ? K.kopyalandi : ''}
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={() => void kopyala()}>
            <Copy aria-hidden className="size-4" />
            {K.kopyala}
          </Button>
        </div>
      </div>
      <p className="text-body font-semibold text-natural-text">{K.uyari}</p>
      <label className="flex items-start gap-3 text-body text-natural-text">
        <Checkbox
          checked={onaylandi}
          onCheckedChange={(d) => setOnaylandi(d === true)}
          className="mt-0.5"
        />
        <span>{K.onay}</span>
      </label>
      <Button
        type="button"
        onClick={() => void devam()}
        disabled={!onaylandi}
        loading={gonderiliyor}
        className="w-full"
      >
        {K.devam}
      </Button>
    </>
  );
}
