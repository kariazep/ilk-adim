import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert } from 'lucide-react';
import type { ClassItemInput, ClassesStepInput, OrganizationStepInput } from '@shared/onboarding';
import type { IlkKurulumGirdisi, IlkKurulumSonucu } from '@shared/masaustu-kopru';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { Stepper } from '../onboarding/components/stepper';
import { OrganizationStep } from '../onboarding/components/organization-step';
import { ClassesStep } from '../onboarding/components/classes-step';
import { ONBOARDING_METIN } from '../onboarding/messages';
import { GeriYuklemeDugmesi, type GeriYuklemeGecisi } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/kurulum-sihirbazi.tsx — Y6-5 kartı A7 ve G15: masaüstünde ilk açılış sihirbazı. Web dönemindeki
// kurulum sayfasının (Y7-7'de silindi) iki adımını (okul bilgileri; eğitim yılı + ilk sınıflar) AYNI bileşenlerle kurar; ama
// veritabanı istemcisi, yönlendirici ve sorgu önbelleği KULLANMAZ — gönderim çağıranın verdiği `onGonder`e gider
// (kapı sayfasında köprünün `ilkKurulum` işlevi). Ana süreç girdiyi yeniden doğrular (G16); burada yalnız boş isteğe
// bağlı alanlar atılır ki nesne A4 biçimiyle birebir olsun.
//
// Sonuçlar: `tamam` → `onBitti` hemen (Y6-6 kartı A7: başarı ekranı artık parola onayından SONRA kapı sayfasında
// gösterilir) · `zaten-kurulu` → `onBitti` (okul zaten var; ikinci okul kurulmadı) · `gecersiz-girdi` / `bilinmeyen`
// ya da köprü hatası → form açık kalır, hata metni `role="alert"`. Çift gönderim kilidi: istek sürerken düğme kilitli
// (`loading`) ve ref ile ikinci çağrı yutulur; başarıda düğme kapı ekranı değiştirene dek kilitli kalır.
//
// Y8-4 kartı P3 iş 4 ("Yedekten kur"): ilk adımda formun altında "Elimde yedek var" durur; geri yükleme sihirbazına
// geçer, `onBitti` ÇAĞRILMAZ (kurulum bitmiş sayılmaz).

type Adim = 1 | 2;
type HataTuru = 'gecersiz-girdi' | 'bilinmeyen';

function girdiyiKur(organizasyon: OrganizationStepInput, siniflar: ClassesStepInput): IlkKurulumGirdisi {
  const phone = organizasyon.phone?.trim();
  const address = organizasyon.address?.trim();
  return {
    organization: {
      name: organizasyon.name,
      city: organizasyon.city,
      ...(phone ? { phone } : {}),
      ...(address ? { address } : {}),
    },
    academicYear: siniflar.academicYear,
    classes: siniflar.classes.map((sinif: ClassItemInput) => ({
      name: sinif.name,
      ...(sinif.ageGroup ? { ageGroup: sinif.ageGroup } : {}),
      ...(sinif.capacity !== undefined ? { capacity: sinif.capacity } : {}),
    })),
  };
}

export function KurulumSihirbazi({
  onGonder,
  onBitti,
  geriYukleme,
}: {
  onGonder: (girdi: IlkKurulumGirdisi) => Promise<IlkKurulumSonucu>;
  onBitti: () => void;
  geriYukleme?: GeriYuklemeGecisi;
}): ReactElement {
  const [adim, setAdim] = useState<Adim>(1);
  const [organizasyon, setOrganizasyon] = useState<OrganizationStepInput>();
  const [siniflar, setSiniflar] = useState<ClassesStepInput>();
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<HataTuru | null>(null);
  const ucusta = useRef(false);

  const gonder = async (degerler: ClassesStepInput) => {
    if (!organizasyon || ucusta.current) return;
    ucusta.current = true;
    setSiniflar(degerler);
    setGonderiliyor(true);
    setHata(null);
    let sonuc: IlkKurulumSonucu;
    try {
      sonuc = await onGonder(girdiyiKur(organizasyon, degerler));
    } catch {
      sonuc = { tamam: false, hata: 'bilinmeyen' };
    }
    if (sonuc.tamam || sonuc.hata === 'zaten-kurulu') {
      onBitti();
      return;
    }
    ucusta.current = false;
    setGonderiliyor(false);
    setHata(sonuc.hata);
  };

  const adimEtiketleri = [ONBOARDING_METIN.adimlar.organizasyon, ONBOARDING_METIN.adimlar.siniflar];

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-title font-semibold text-natural-text">{ONBOARDING_METIN.baslik}</h1>
          <p className="text-body text-natural-text-secondary">{MASAUSTU_METIN.kurulum.karsilama}</p>
        </div>
        <Stepper steps={adimEtiketleri} currentStep={adim - 1} />
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {hata ? (
          <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
            {hata === 'gecersiz-girdi' ? ONBOARDING_METIN.hata.gecersizGirdi : MASAUSTU_METIN.kurulum.hataBilinmeyen}
          </UyariKutusu>
        ) : null}
        {adim === 1 ? (
          <OrganizationStep
            defaultValues={organizasyon}
            onNext={(degerler) => {
              setOrganizasyon(degerler);
              setAdim(2);
            }}
          />
        ) : (
          <ClassesStep
            defaultValues={siniflar}
            submitLabel={ONBOARDING_METIN.eylemler.okuluKur}
            onNext={(degerler) => void gonder(degerler)}
            onBack={() => {
              setHata(null);
              setAdim(1);
            }}
            loading={gonderiliyor}
          />
        )}
        {adim === 1 && geriYukleme ? (
          <div className="border-t border-natural-border-subtle pt-6">
            <GeriYuklemeDugmesi
              {...geriYukleme}
              etiket={MASAUSTU_METIN.geriYukleme.kurulumDugmesi}
              aciklama={MASAUSTU_METIN.geriYukleme.kurulumGirisi}
            />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
