import { useEffect, useEffectEvent, useId, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CircleAlert, FolderClock, HardDriveDownload, ShieldCheck, TriangleAlert } from 'lucide-react';
import type {
  GeriYuklemeDosyaSecimi,
  GeriYuklemeGirisi,
  GeriYuklemeListesi,
  GeriYuklemeOzeti,
  GeriYuklemeSinamaGirdisi,
  GeriYuklemeSinamasi,
  GeriYuklenebilirYedek,
  IlkadimKoprusu,
} from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { FormField } from '../../components/ui/form-field';
import { Label } from '../../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group';
import { Skeleton } from '../../components/ui/skeleton';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { AnahtarAlani, kapiBoyutu, KapiKarti, kapiTarihi, ParolaAlani } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/geri-yukleme-sihirbazi.tsx — Y8-4 kartı P3, G3, G4, G15 – G17: kapı sayfasının `geri-yukleme`
// aşaması. Üç adım:
// 1. Yedek seç: bilgisayardaki ve yedek klasöründeki yedekler (tarih, sade neden, boyut, yer; en yenisi seçili) ya da
//    "Başka dosya seç" (pencereyi ana süreç açar). Seçilen yedek hemen sınanır: önce bu bilgisayarın anahtarı denenir.
// 2. Anahtar (yalnız gerekiyorsa): yedeğin alındığı günkü parola ya da kurtarma anahtarı.
// 3. Özet ve onay: iki tarih yan yana, neyin silineceği, başka kurulum uyarısı, hangi parolanın geçerli olacağı. Düğme
//    "Geri yükle", kurulumdan gelinmişse "Kur".
//
// Arayüz dosyanın yolunu ve adını BİLMEZ; yedeği ana sürecin verdiği kimlikle tanır. Sır yalnız anahtar adımının form
// durumundadır: sınama bitince, tür değişince ve vazgeçince boşalır, adımdan çıkınca bileşenle birlikte gider.
// "Geri yükle" tek çağrı üretir; başlayınca (ya da başlatılamayınca) `onBitti` durumu yeniden okutur. "Vazgeç" her
// adımda vardır. Adım değişince odak yeni başlığa gider.
//
// Ekran durumları: yükleniyor = iskelet (liste aranırken), düğmelerde `loading` · boş = "Bu bilgisayarda yedek yok" ve
// dosya seçme · hata = liste okunamadı ("Yeniden dene") ve sınama / başlatma metinleri (`role="alert"`).

const G = MASAUSTU_METIN.geriYukleme;

type SihirbazKoprusu = Pick<
  IlkadimKoprusu,
  'geriYuklemeListesi' | 'geriYuklemeDosyasiSec' | 'geriYuklemeSina' | 'geriYuklemeBaslat' | 'geriYuklemedenCik'
>;
type Anahtar = NonNullable<GeriYuklemeSinamaGirdisi['anahtar']>;
type Adim =
  | { ad: 'sec' }
  | { ad: 'anahtar'; yedek: GeriYuklenebilirYedek }
  | { ad: 'ozet'; ozet: GeriYuklemeOzeti };
type Liste = { durum: 'yukleniyor' } | { durum: 'hata' } | ({ durum: 'hazir' } & GeriYuklemeListesi);
type Mesgul = 'sina' | 'dosya' | 'baslat' | 'cik' | null;

export function GeriYuklemeSihirbazi({
  giris,
  kopru,
  onBitti,
}: {
  giris: GeriYuklemeGirisi;
  kopru: SihirbazKoprusu;
  onBitti: () => void;
}): ReactElement {
  const [adim, setAdim] = useState<Adim>({ ad: 'sec' });
  const [liste, setListe] = useState<Liste>({ durum: 'yukleniyor' });
  const [listeOkuma, setListeOkuma] = useState(0);
  const [secili, setSecili] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState<Mesgul>(null);
  const [hata, setHata] = useState<string | null>(null);
  const ucusta = useRef(false);
  const cikiliyor = useRef(false);
  const odakla = useRef(false);
  const baslik = useRef<HTMLHeadingElement>(null);

  const listeGeldi = useEffectEvent((gelen: GeriYuklemeListesi | null) => {
    if (gelen === null) {
      setListe({ durum: 'hata' });
      // Aşama değişmiş olabilir (program kilitlendiyse sihirbaz kapanır): durum yeniden okunur.
      onBitti();
      return;
    }
    setListe({ durum: 'hazir', ...gelen });
    setSecili(gelen.yedekler[0]?.kimlik ?? null);
  });

  useEffect(() => {
    let iptal = false;
    const oku = async () => {
      let gelen: GeriYuklemeListesi | null;
      try {
        gelen = await kopru.geriYuklemeListesi();
      } catch {
        gelen = null;
      }
      if (!iptal) listeGeldi(gelen);
    };
    void oku();
    return () => {
      iptal = true;
    };
  }, [kopru, listeOkuma]);

  useEffect(() => {
    if (!odakla.current) return;
    odakla.current = false;
    baslik.current?.focus();
  }, [adim]);

  const adimaGec = (yeni: Adim) => {
    if (yeni.ad === adim.ad) return;
    odakla.current = true;
    setAdim(yeni);
  };

  const listeyiYenile = () => {
    setListe({ durum: 'yukleniyor' });
    setListeOkuma((n) => n + 1);
  };

  const sina = async (yedek: GeriYuklenebilirYedek, anahtar: Anahtar | null) => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul('sina');
    setHata(null);
    let sonuc: GeriYuklemeSinamasi;
    try {
      sonuc = await kopru.geriYuklemeSina({ kimlik: yedek.kimlik, anahtar });
    } catch {
      sonuc = { tamam: false, hata: 'okunamadi' };
    }
    ucusta.current = false;
    if (cikiliyor.current) return;
    setMesgul(null);
    if (sonuc.tamam) {
      adimaGec({ ad: 'ozet', ozet: sonuc.ozet });
      return;
    }
    // Anahtar gerekmesi hata değildir: soru sorulur.
    if (sonuc.hata === 'anahtar-gerekli') {
      adimaGec({ ad: 'anahtar', yedek });
      return;
    }
    setHata(G.hatalar[sonuc.hata]);
    if (sonuc.hata !== 'anahtar-yanlis') adimaGec({ ad: 'sec' });
  };

  const dosyaSec = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul('dosya');
    setHata(null);
    let secim: GeriYuklemeDosyaSecimi;
    try {
      secim = await kopru.geriYuklemeDosyasiSec();
    } catch {
      secim = { durum: 'hata', neden: 'okunamadi' };
    }
    ucusta.current = false;
    if (cikiliyor.current) return;
    setMesgul(null);
    if (secim.durum === 'vazgecildi') return;
    if (secim.durum === 'hata') {
      setHata(G.hatalar[secim.neden]);
      return;
    }
    const { yedek } = secim;
    setListe((l) => ({
      durum: 'hazir',
      klasorOkunamadi: l.durum === 'hazir' && l.klasorOkunamadi,
      yedekler: [yedek, ...(l.durum === 'hazir' ? l.yedekler.filter((y) => y.yer !== 'secilen') : [])],
    }));
    setSecili(yedek.kimlik);
    await sina(yedek, null);
  };

  const baslat = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul('baslat');
    let basladi: boolean;
    try {
      basladi = await kopru.geriYuklemeBaslat();
    } catch {
      basladi = false;
    }
    // Başladıysa düğmeler meşgul kalır: yeni aşama bu ekranın yerine ilerleme ekranını getirir.
    if (!basladi) {
      ucusta.current = false;
      setMesgul(null);
      setHata(G.sec.baslatilamadi);
      adimaGec({ ad: 'sec' });
      listeyiYenile();
    }
    onBitti();
  };

  const vazgec = async () => {
    if (cikiliyor.current) return;
    cikiliyor.current = true;
    setMesgul('cik');
    try {
      await kopru.geriYuklemedenCik();
    } catch {
      // Çıkış yanıtsız kalırsa durumun yeniden okunması ekranı doğru yere getirir.
    }
    cikiliyor.current = false;
    setMesgul(null);
    onBitti();
  };

  const baskaYedek = () => {
    setHata(null);
    adimaGec({ ad: 'sec' });
  };

  const vazgecDugmesi = (once?: () => void) => (
    <Button
      type="button"
      variant="ghost"
      loading={mesgul === 'cik'}
      disabled={mesgul === 'baslat'}
      onClick={() => {
        once?.();
        void vazgec();
      }}
      className="w-full"
    >
      {G.vazgec}
    </Button>
  );

  const hataKutusu = hata ? (
    <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
      {hata}
    </UyariKutusu>
  ) : null;

  switch (adim.ad) {
    case 'sec': {
      const seciliYedek = liste.durum === 'hazir' ? liste.yedekler.find((y) => y.kimlik === secili) : undefined;
      return (
        <KapiKarti
          baslik={giris === 'kurulum' ? G.sec.baslikKurulum : G.sec.baslik}
          aciklama={G.sec.aciklama}
          baslikRef={baslik}
        >
          <UyariKutusu tone="info" icon={<ShieldCheck size={16} />}>
            {G.sec.yalnizKendi}
          </UyariKutusu>
          {hataKutusu}
          <YedekListesi
            liste={liste}
            secili={secili}
            disabled={mesgul !== null}
            onSec={(kimlik) => {
              setSecili(kimlik);
              setHata(null);
            }}
            onYenile={listeyiYenile}
          />
          <div className="flex flex-col gap-3">
            {seciliYedek ? (
              <Button
                loading={mesgul === 'sina'}
                disabled={mesgul !== null}
                onClick={() => void sina(seciliYedek, null)}
                className="w-full"
              >
                {G.sec.devam}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              loading={mesgul === 'dosya'}
              disabled={mesgul !== null || liste.durum === 'yukleniyor'}
              onClick={() => void dosyaSec()}
              className="w-full"
            >
              {G.sec.baskaDosya}
            </Button>
            {vazgecDugmesi()}
          </div>
        </KapiKarti>
      );
    }
    case 'anahtar':
      return (
        <AnahtarAdimi
          baslikRef={baslik}
          hata={hataKutusu}
          mesgul={mesgul}
          gonder={(anahtar) => sina(adim.yedek, anahtar)}
          onTurDegisti={() => setHata(null)}
          onBaskaYedek={baskaYedek}
          vazgecDugmesi={vazgecDugmesi}
        />
      );
    case 'ozet':
      return (
        <KapiKarti
          baslik={giris === 'kurulum' ? G.ozet.baslikKurulum : G.ozet.baslik}
          aciklama={G.ozet.aciklama}
          baslikRef={baslik}
        >
          <Ozet ozet={adim.ozet} giris={giris} />
          <div className="flex flex-col gap-3">
            <Button
              variant={adim.ozet.okulVar ? 'danger' : 'primary'}
              loading={mesgul === 'baslat'}
              disabled={mesgul !== null}
              onClick={() => void baslat()}
              className="w-full"
            >
              {giris === 'kurulum' ? G.ozet.kur : G.ozet.geriYukle}
            </Button>
            <Button variant="secondary" disabled={mesgul !== null} onClick={baskaYedek} className="w-full">
              {G.ozet.baskaYedek}
            </Button>
            {vazgecDugmesi()}
          </div>
        </KapiKarti>
      );
  }
}

function YedekListesi({
  liste,
  secili,
  disabled,
  onSec,
  onYenile,
}: {
  liste: Liste;
  secili: string | null;
  disabled: boolean;
  onSec: (kimlik: string) => void;
  onYenile: () => void;
}): ReactElement {
  const kok = useId();
  if (liste.durum === 'yukleniyor') {
    return (
      <div role="status" aria-label={G.sec.yukleniyor} className="flex flex-col gap-2">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    );
  }
  if (liste.durum === 'hata') {
    return (
      <div className="flex flex-col items-start gap-3">
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />} className="w-full">
          {G.sec.listeOkunamadi}
        </UyariKutusu>
        <Button variant="secondary" disabled={disabled} onClick={onYenile}>
          {G.sec.tekrarDene}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {liste.klasorOkunamadi ? (
        <UyariKutusu tone="warning" icon={<FolderClock size={16} />}>
          {G.sec.klasorOkunamadi}
        </UyariKutusu>
      ) : null}
      {liste.yedekler.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-natural-border-strong px-4 py-4">
          <HardDriveDownload aria-hidden className="mt-0.5 size-5 shrink-0 text-natural-text-muted" />
          <div className="flex flex-col gap-1">
            <p className="text-body font-semibold text-natural-text">{G.sec.bosBaslik}</p>
            <p className="text-caption text-natural-text-secondary">{G.sec.bosAciklama}</p>
          </div>
        </div>
      ) : (
        <RadioGroup
          aria-label={G.sec.listeEtiketi}
          value={secili}
          onValueChange={onSec}
          disabled={disabled}
          className="max-h-72 gap-2 overflow-y-auto p-1"
        >
          {liste.yedekler.map((y) => {
            const id = `${kok}-${y.kimlik}`;
            return (
              <div
                key={y.kimlik}
                className="flex items-start gap-3 rounded-xl border border-natural-border-subtle px-4 py-3 has-data-[state=checked]:border-natural-accent has-data-[state=checked]:bg-natural-surface"
              >
                <RadioGroupItem id={id} value={y.kimlik} className="mt-0.5" />
                <Label htmlFor={id} className="flex flex-1 cursor-pointer flex-col gap-0.5 font-normal">
                  <span className="text-body font-semibold tabular-nums text-natural-text-strong">
                    {kapiTarihi(y.tarih)}
                  </span>{' '}
                  <span className="text-caption text-natural-text-secondary">{G.nedenler[y.neden]}</span>{' '}
                  <span className="flex flex-wrap gap-x-3 text-caption text-natural-text-muted">
                    <span className="tabular-nums">{G.boyut(kapiBoyutu(y.bayt))}</span>{' '}
                    <span>{G.yerler[y.yer]}</span>
                  </span>
                </Label>
              </div>
            );
          })}
        </RadioGroup>
      )}
    </div>
  );
}

const sirSemasi = z.object({ sir: z.string().min(1) });
type SirGirdisi = z.infer<typeof sirSemasi>;

function AnahtarAdimi({
  baslikRef,
  hata,
  mesgul,
  gonder,
  onTurDegisti,
  onBaskaYedek,
  vazgecDugmesi,
}: {
  baslikRef: Ref<HTMLHeadingElement>;
  hata: ReactNode;
  mesgul: Mesgul;
  gonder: (anahtar: Anahtar) => Promise<void>;
  onTurDegisti: () => void;
  onBaskaYedek: () => void;
  vazgecDugmesi: (once: () => void) => ReactElement;
}): ReactElement {
  const A = G.anahtar;
  const kok = useId();
  const [tur, setTur] = useState<Anahtar['tur']>('parola');
  const form = useForm<SirGirdisi>({ resolver: zodResolver(sirSemasi), defaultValues: { sir: '' } });

  const onSubmit = form.handleSubmit(async ({ sir }) => {
    await gonder({ tur, sir });
    form.reset();
  });

  const turler: ReadonlyArray<[Anahtar['tur'], string]> = [
    ['parola', A.parola],
    ['kurtarma', A.kurtarma],
  ];

  return (
    <KapiKarti baslik={A.baslik} aciklama={A.aciklama} baslikRef={baslikRef}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <p id={`${kok}-tur`} className="text-body font-semibold text-natural-text">
            {A.turEtiketi}
          </p>
          <RadioGroup
            aria-labelledby={`${kok}-tur`}
            value={tur}
            onValueChange={(yeni) => {
              setTur(yeni as Anahtar['tur']);
              form.reset();
              onTurDegisti();
            }}
            disabled={mesgul !== null}
            className="flex-row flex-wrap gap-x-6"
          >
            {turler.map(([deger, ad]) => (
              <div key={deger} className="flex items-center gap-2">
                <RadioGroupItem id={`${kok}-${deger}`} value={deger} />
                <Label htmlFor={`${kok}-${deger}`} className="font-normal">
                  {ad}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
        <FormField control={form.control} name="sir" label={tur === 'parola' ? A.parolaAlani : A.kurtarmaAlani}>
          {(field, meta) =>
            tur === 'parola' ? (
              <ParolaAlani
                {...field}
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                autoComplete="off"
              />
            ) : (
              <AnahtarAlani field={field} meta={meta} disabled={false} />
            )
          }
        </FormField>
        {hata}
        <p className="text-caption text-natural-text-secondary">{A.ikisiDeYok}</p>
        <div className="flex flex-col gap-3">
          <Button type="submit" loading={mesgul === 'sina'} disabled={mesgul !== null} className="w-full">
            {A.devam}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={mesgul !== null}
            onClick={onBaskaYedek}
            className="w-full"
          >
            {A.baskaYedek}
          </Button>
          {vazgecDugmesi(() => form.reset())}
        </div>
      </form>
    </KapiKarti>
  );
}

const SAAT_MS = 60 * 60 * 1000;

function sureMetni(ms: number): string {
  const saat = ms / SAAT_MS;
  if (saat < 1) return G.ozet.azSure;
  if (saat < 24) return G.ozet.saat(Math.round(saat));
  return G.ozet.gun(Math.round(saat / 24));
}

// Yedek ile bu bilgisayardaki son değişiklik arasındaki ilişki (G15). `yedek-yeni` yalnız başka kurulumun yedeğindedir:
// orada "sonrasında değişiklik yapılmamış" demek yanlış güven verir.
type Iliski = 'okul-yok' | 'okunamadi' | 'silinecek' | 'yedek-yeni' | 'degisiklik-yok';

function iliskiBul(o: GeriYuklemeOzeti): Iliski {
  if (!o.okulVar) return 'okul-yok';
  if (o.sonDegisiklik === null) return 'okunamadi';
  if (Date.parse(o.sonDegisiklik) > Date.parse(o.yedekTarihi)) return 'silinecek';
  return o.baskaKurulum ? 'yedek-yeni' : 'degisiklik-yok';
}

function iliskiMetni(iliski: Iliski, o: GeriYuklemeOzeti): string {
  const M = G.ozet;
  switch (iliski) {
    case 'okul-yok':
      return M.okulYok;
    case 'okunamadi':
      return M.degisiklikOkunamadi;
    case 'yedek-yeni':
      return M.yedekYeni;
    case 'degisiklik-yok':
      return M.degisiklikYok;
    case 'silinecek': {
      const son = o.sonDegisiklik ?? o.yedekTarihi;
      const sure = sureMetni(Date.parse(son) - Date.parse(o.yedekTarihi));
      return M.silinecek(kapiTarihi(o.yedekTarihi), kapiTarihi(son), sure);
    }
  }
}

function Ozet({ ozet, giris }: { ozet: GeriYuklemeOzeti; giris: GeriYuklemeGirisi }): ReactElement {
  const M = G.ozet;
  const iliski = iliskiBul(ozet);
  const metin = iliskiMetni(iliski, ozet);
  const uyariMi = iliski === 'silinecek' || iliski === 'okunamadi';

  const olacaklar: string[] = [ozet.okulVar ? M.yerineGecer : M.yuklenir];
  if (ozet.guvenlikYedegi) olacaklar.push(M.guvenlikYedegi);
  else if (giris === 'hata') olacaklar.push(M.kenaraAlinir);
  else if (giris === 'kopya-kapali') olacaklar.push(M.kapatmaYedegi);
  olacaklar.push(ozet.parolaDegisir ? M.parolaDegisir : M.parolaAyni);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 rounded-xl border border-natural-border-subtle bg-natural-surface px-4 py-4">
        {ozet.okulVar ? (
          // İki tarih arasındaki çizgi: kırmızıysa o aralıkta girilenler silinecek.
          <div aria-hidden className="grid grid-cols-2">
            <span className="flex items-center">
              <span className="size-2.5 shrink-0 rounded-full bg-natural-accent" />
              <span
                className={
                  iliski === 'silinecek'
                    ? 'h-0.5 flex-1 bg-semantic-danger'
                    : 'flex-1 border-t border-dashed border-natural-border-strong'
                }
              />
            </span>
            <span
              className={
                iliski === 'silinecek'
                  ? 'size-2.5 rounded-full bg-semantic-danger'
                  : 'size-2.5 rounded-full bg-natural-border-strong'
              }
            />
          </div>
        ) : null}
        <dl className="grid grid-cols-2">
          <div className="flex flex-col justify-between gap-1 pr-4">
            <dt className="text-caption text-natural-text-muted">{M.yedek}</dt>
            <dd className="text-body font-semibold tabular-nums text-natural-text-strong">
              {kapiTarihi(ozet.yedekTarihi)}
            </dd>
          </div>
          {ozet.okulVar ? (
            <div className="flex flex-col justify-between gap-1">
              <dt className="text-caption text-natural-text-muted">{M.sonDegisiklik}</dt>
              <dd className="text-body font-semibold tabular-nums text-natural-text-strong">
                {ozet.sonDegisiklik === null ? M.okunamadi : kapiTarihi(ozet.sonDegisiklik)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
      {uyariMi ? (
        <UyariKutusu tone="warning" icon={<TriangleAlert size={16} />}>
          {metin}
        </UyariKutusu>
      ) : (
        <p className="text-body text-natural-text">{metin}</p>
      )}
      {iliski === 'okunamadi' && ozet.sonYedek ? (
        <p className="text-caption tabular-nums text-natural-text-secondary">{M.sonYedek(kapiTarihi(ozet.sonYedek))}</p>
      ) : null}
      {ozet.baskaKurulum ? (
        <UyariKutusu tone="warning" icon={<TriangleAlert size={16} />}>
          {giris === 'kurulum' ? M.baskaKurulumKisa : M.baskaKurulum}
        </UyariKutusu>
      ) : null}
      <div className="flex flex-col gap-2">
        <h2 className="text-body font-semibold text-natural-text">{M.neOlacak}</h2>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-caption text-natural-text-secondary">
          {olacaklar.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
