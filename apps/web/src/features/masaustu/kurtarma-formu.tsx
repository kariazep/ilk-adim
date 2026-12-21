import {
  forwardRef,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlert, Clock, Eye, EyeOff } from 'lucide-react';
import type { KilitSonucu } from '@shared/masaustu-kopru';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { FormField, type FormFieldMeta } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { cn } from '../../lib/cn';
import { MASAUSTU_METIN } from './messages';
import {
  beklemeSuresiMetni,
  kurtarmaSemasi,
  PAROLA_EN_AZ,
  sirKurtarmaSemasi,
  useKilitDenemesi,
  type KurtarmaGirdisi,
  type SirKurtarmaGirdisi,
} from './parola-kurallari';

// features/masaustu/kurtarma-formu.tsx — Y6-6 kartı A7, G6, G16: kurtarma anahtarıyla iki iş, iki kip.
// · `parola`: kilit ekranındaki "Parolamı unuttum"dan gelinir; anahtar + yeni parola + tekrar → `kurtarmaIleYenile`
//   (başarıda kilit açılır). "Parola girişine dön" kilit ekranına döner.
// · `sir`: kapı aşaması `sir-kurtarma` (Windows koruma deposu okunamadı); yalnız anahtar → `sirlariKurtar` (başarıda
//   ana süreç arka ucu yeniden başlatır, ardından olağan kilit ekranı gelir). Geri düğmesi yoktur.
// Anahtar biçimini (tire, boşluk, küçük harf) ana süreç düzler; arayüz yalnız boş gönderimi engeller. Yanlış anahtar ve
// bekleme, kilit ekranıyla AYNI sayacı ve AYNI metin kuralını kullanır.
//
// Bu dosya kapı sayfasındaki kilit ekranlarının ortak üç parçasını da dışa verir: `KapiKarti` (ürün simgesi + tek h1
// + açıklama; Y6-5 `IlerlemeEkrani` ile aynı kart), `DenemeDurumu` (hata kutusu `role="alert"` + bekleme geri sayımı)
// ve `ParolaAlani`.
//
// Y8-4 kartı P3 (G1, G2): `sir` kipi "Yedekten geri yükle" girişini de çizer (`geriYukleme`); `parola` kipinin böyle
// bir özelliği YOKTUR (kilitli programdan geri yükleme açılmaz; tür de izin vermez). Geri yüklemenin kapı ekranları
// ortak düğmeyi (`GeriYuklemeDugmesi`), anahtar alanını ve tarih / boyut biçimini buradan alır: `yedek-durumu.ts`
// sorgu önbelleğini ithal ettiği için kapı sayfasına giremez.

/** Sihirbaza geçiş: `gec` köprünün `geriYuklemeyeGec` işlevidir; `onGecildi` durumu yeniden okutur. */
export interface GeriYuklemeGecisi {
  gec: () => Promise<boolean>;
  onGecildi: () => void;
}

// "16.12.2026 18:05" (İstanbul saati).
export function kapiTarihi(iso: string): string {
  const parcalar = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const al = (tur: string) => parcalar.find((p) => p.type === tur)?.value ?? '';
  return `${al('day')}.${al('month')}.${al('year')} ${al('hour')}:${al('minute')}`;
}

// Bayt → "5,0" (MB, tek ondalık).
export function kapiBoyutu(bayt: number): string {
  return (bayt / (1024 * 1024)).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Lider kararı G21 — kilit ekranlarının parola alanı. Giriş ekranlarının `SifreAlani` bileşeni ithal EDİLMEZ: onun
// metin dosyası supabase-js'i çeker ve kapı sayfası paketine veritabanı istemcisinin parçası girer. Davranış aynıdır: gizli
// başlar, göster / gizle düğmesi `aria-label` + `aria-pressed` taşır, `autoComplete` çağırandan gelir. "Uygulama
// kilidi" kartı da tutarlılık için bunu kullanır.
export const ParolaAlani = forwardRef<HTMLInputElement, Omit<ComponentPropsWithoutRef<typeof Input>, 'type'>>(
  ({ className, ...props }, ref) => {
    const [gorunur, setGorunur] = useState(false);
    return (
      <div className="relative">
        <Input {...props} ref={ref} type={gorunur ? 'text' : 'password'} className={cn('pr-11', className)} />
        <Button
          type="button"
          variant="ghost"
          onClick={() => setGorunur((v) => !v)}
          aria-label={gorunur ? MASAUSTU_METIN.parola.gizle : MASAUSTU_METIN.parola.goster}
          aria-pressed={gorunur}
          className="absolute inset-y-0 right-0 w-11 px-0 text-natural-text-muted hover:bg-transparent"
        >
          {gorunur ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </Button>
      </div>
    );
  },
);
ParolaAlani.displayName = 'ParolaAlani';

// `baslikRef` verilirse başlık programla odaklanabilir (çok adımlı ekranda adım değişince odak başlığa gider).
export function KapiKarti({
  baslik,
  aciklama,
  baslikRef,
  children,
}: {
  baslik: string;
  aciklama: string;
  baslikRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}): ReactElement {
  return (
    <Card className="w-full max-w-lg">
      <CardContent className="flex flex-col gap-6 p-8">
        <img src="/favicon.svg" alt="" aria-hidden className="size-12" />
        <div className="flex flex-col gap-2">
          <h1
            ref={baslikRef}
            tabIndex={baslikRef ? -1 : undefined}
            className="text-title font-semibold text-natural-text outline-none"
          >
            {baslik}
          </h1>
          <p className="text-body text-natural-text-secondary">{aciklama}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

// Geri yükleme sihirbazına giriş düğmesi (kurulum, hata, sır kurtarma, kilit bozuk ve kapalı kopya ekranları). Geçiş
// sürerken ve geçildikten sonra düğme meşgul kalır (ekran değişir; ikinci basış çağrı üretmez); geçilemezse uyarı çıkar.
export function GeriYuklemeDugmesi({
  gec,
  onGecildi,
  etiket = MASAUSTU_METIN.geriYukleme.dugme,
  aciklama,
}: GeriYuklemeGecisi & { etiket?: string; aciklama?: string }): ReactElement {
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState(false);
  const ucusta = useRef(false);

  const gecis = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    setHata(false);
    let gecildi: boolean;
    try {
      gecildi = await gec();
    } catch {
      gecildi = false;
    }
    if (gecildi) {
      onGecildi();
      return;
    }
    ucusta.current = false;
    setMesgul(false);
    setHata(true);
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {aciklama ? <p className="text-caption text-natural-text-secondary">{aciklama}</p> : null}
      {hata ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {MASAUSTU_METIN.geriYukleme.acilamadi}
        </UyariKutusu>
      ) : null}
      <Button type="button" variant="secondary" loading={mesgul} onClick={() => void gecis()} className="w-full">
        {etiket}
      </Button>
    </div>
  );
}

// Geri sayım metni `role="alert"` taşımaz: saniyede bir değişir; ekran okuyucu her saniye yeniden okumasın.
export function DenemeDurumu({ hata, kalanSn }: { hata: string | null; kalanSn: number }): ReactElement | null {
  if (!hata && kalanSn <= 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {hata ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {hata}
        </UyariKutusu>
      ) : null}
      {kalanSn > 0 ? (
        <UyariKutusu tone="warning" icon={<Clock size={16} />}>
          {MASAUSTU_METIN.kilit.bekle(beklemeSuresiMetni(kalanSn))}
        </UyariKutusu>
      ) : null}
    </div>
  );
}

type KurtarmaFormuProps =
  | {
      kip: 'parola';
      gonder: (girdi: { anahtar: string; yeniParola: string }) => Promise<KilitSonucu>;
      onTamam: () => void;
      onGeri: () => void;
      beklemeSn?: number;
    }
  | {
      kip: 'sir';
      gonder: (anahtar: string) => Promise<KilitSonucu>;
      onTamam: () => void;
      beklemeSn?: number;
      geriYukleme?: GeriYuklemeGecisi;
    };

const R = MASAUSTU_METIN.kurtarma;
const YANLIS_METNI = { yanlis: () => R.yanlis, yanlisSon: R.yanlis, genel: MASAUSTU_METIN.kilit.hata };

// Kurtarma anahtarı alanı (iki kipte aynı): eş aralıklı yazı, tarayıcı tamamlaması ve yazım denetimi kapalı.
export function AnahtarAlani({
  field,
  meta,
  disabled,
}: {
  field: { name: string; value: string; onChange: (...olay: unknown[]) => void; onBlur: () => void; ref: Ref<HTMLInputElement> };
  meta: FormFieldMeta;
  disabled: boolean;
}) {
  return (
    <Input
      {...field}
      id={meta.id}
      error={meta.invalid}
      aria-describedby={meta.describedBy}
      disabled={disabled}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      className="font-mono"
    />
  );
}

export function KurtarmaFormu(props: KurtarmaFormuProps): ReactElement {
  return props.kip === 'parola' ? <ParolaYenilemeKipi {...props} /> : <SirKurtarmaKipi {...props} />;
}

function ParolaYenilemeKipi({ gonder, onTamam, onGeri, beklemeSn = 0 }: Extract<KurtarmaFormuProps, { kip: 'parola' }>) {
  const deneme = useKilitDenemesi(beklemeSn);
  const kapali = deneme.kalanSn > 0;
  const form = useForm<KurtarmaGirdisi>({
    resolver: zodResolver(kurtarmaSemasi),
    defaultValues: { anahtar: '', yeniParola: '', yeniParolaTekrar: '' },
  });

  const onSubmit = form.handleSubmit(async (d) => {
    const sonuc = await deneme.dene(() => gonder({ anahtar: d.anahtar, yeniParola: d.yeniParola }), YANLIS_METNI);
    if (sonuc) {
      onTamam();
      return;
    }
    form.resetField('anahtar');
  });

  return (
    <KapiKarti baslik={R.baslik} aciklama={R.aciklama}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="anahtar" label={R.anahtar} description={R.anahtarAciklama}>
          {(field, meta) => <AnahtarAlani field={field} meta={meta} disabled={kapali} />}
        </FormField>
        <FormField
          control={form.control}
          name="yeniParola"
          label={R.yeniParola}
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
        <FormField control={form.control} name="yeniParolaTekrar" label={R.yeniParolaTekrar}>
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
        <Button type="submit" loading={deneme.gonderiliyor} disabled={kapali} className="w-full">
          {R.kaydet}
        </Button>
        <Button type="button" variant="ghost" onClick={onGeri} className="w-full">
          {R.geri}
        </Button>
        <p className="text-caption text-natural-text-muted">{R.yardim}</p>
      </form>
    </KapiKarti>
  );
}

function SirKurtarmaKipi({ gonder, onTamam, beklemeSn = 0, geriYukleme }: Extract<KurtarmaFormuProps, { kip: 'sir' }>) {
  const S = MASAUSTU_METIN.sirKurtarma;
  const deneme = useKilitDenemesi(beklemeSn);
  const kapali = deneme.kalanSn > 0;
  const form = useForm<SirKurtarmaGirdisi>({
    resolver: zodResolver(sirKurtarmaSemasi),
    defaultValues: { anahtar: '' },
  });

  const onSubmit = form.handleSubmit(async (d) => {
    const sonuc = await deneme.dene(() => gonder(d.anahtar), YANLIS_METNI);
    if (sonuc) {
      onTamam();
      return;
    }
    form.resetField('anahtar');
  });

  return (
    <KapiKarti baslik={S.baslik} aciklama={S.aciklama}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="anahtar" label={R.anahtar} description={R.anahtarAciklama}>
          {(field, meta) => <AnahtarAlani field={field} meta={meta} disabled={kapali} />}
        </FormField>
        <DenemeDurumu hata={deneme.hata} kalanSn={deneme.kalanSn} />
        <Button type="submit" loading={deneme.gonderiliyor} disabled={kapali} className="w-full">
          {S.kaydet}
        </Button>
        <p className="text-caption text-natural-text-muted">{R.yardim}</p>
      </form>
      {geriYukleme ? (
        <div className="border-t border-natural-border-subtle pt-6">
          <GeriYuklemeDugmesi {...geriYukleme} aciklama={MASAUSTU_METIN.geriYukleme.sirKurtarmaNotu} />
        </div>
      ) : null}
    </KapiKarti>
  );
}
