import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, FolderClock, FolderOpen, HardDriveDownload, Info } from 'lucide-react';
import type { IlkadimKoprusu, YedekDurumu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { GeriYuklemeKarti, KopyaKapatmaKarti } from './geri-yukleme-karti';
import { MASAUSTU_METIN } from './messages';
import {
  klasorSecGuvenli,
  klasorSonucunuBildir,
  yedekAlGuvenli,
  yedekBoyutu,
  yedekSonucunuBildir,
  yedekTarihi,
} from './yedek-durumu';

// features/masaustu/yedek-karti.tsx — Y8-3 kartı P3-3, G14 – G16: Ayarlar → Okul → Yedekleme sayfasının ilk iki kartı
// (sayfa yükleniyor / hata durumlarını kendisi çizer, okunan durumu buraya verir). `YedekKartlari` son iki kartı da
// dizer (Y8-4: "Yedekten geri yükle" ve "Bu kopyayı kapat", `geri-yukleme-karti.tsx`).
// · "Son yedek" (`#ayar-yedek`): tarih ve boyut, sürüyorsa adımın sade adı, son deneme başarısızsa nedeni, saklama
//   kuralı ve "Şimdi yedekle" (köprüde `yedekAl`; sürerken ve beklerken düğme meşgul, ikinci basış çağrı üretmez).
//   Boş durum: hiç yedek yok.
// · "Yedek klasörü" (`#ayar-yedek-klasoru`): seçilen klasörün yolu (yol YALNIZ burada görünür), klasöre son kopya,
//   kopya bekliyorsa farkı söyleyen uyarı, Google Drive gönderimi için bekleme notu (G15) ve "Klasör seç" /
//   "Klasörü değiştir" (köprüde `yedekKlasoruSec`; pencereyi ana süreç açar, yol arayüzden gitmez).

const Y = MASAUSTU_METIN.yedek;
const S = Y.sayfa;

type YedekKoprusu = Pick<IlkadimKoprusu, 'yedekAl' | 'yedekKlasoruSec'>;

export function YedekKartlari({
  durum,
  kopru,
  yenile,
}: {
  durum: YedekDurumu;
  kopru: YedekKoprusu & Pick<IlkadimKoprusu, 'geriYuklemeyeGec' | 'kopyayiKapat'>;
  yenile: () => Promise<void>;
}): ReactElement {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <SonYedekKarti durum={durum} kopru={kopru} yenile={yenile} />
      <KlasorKarti durum={durum} kopru={kopru} yenile={yenile} />
      <GeriYuklemeKarti kopru={kopru} />
      <KopyaKapatmaKarti kopru={kopru} klasorVar={durum.hedef !== null} />
    </div>
  );
}

function SonYedekKarti({ durum, kopru, yenile }: { durum: YedekDurumu; kopru: YedekKoprusu; yenile: () => Promise<void> }) {
  const [aliniyor, setAliniyor] = useState(false);
  const ucusta = useRef(false);

  const simdiYedekle = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setAliniyor(true);
    // Yedek başlayınca sürdüğü görünsün diye durum hemen yeniden sorulur (sonra saniyede bir).
    void yenile();
    const sonuc = await yedekAlGuvenli(() => kopru.yedekAl());
    ucusta.current = false;
    setAliniyor(false);
    yedekSonucunuBildir(sonuc);
    await yenile();
  };

  const suruyor = durum.suren !== null;
  return (
    <Card id="ayar-yedek" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{S.sonYedekBaslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{S.sonYedekAciklama}</p>
        {durum.sonYedek ? (
          <dl className="grid grid-cols-2 gap-4 rounded-xl border border-natural-border-subtle bg-natural-surface px-4 py-3">
            <div className="flex flex-col gap-1">
              <dt className="text-caption text-natural-text-muted">{S.tarih}</dt>
              <dd className="text-subtitle font-semibold tabular-nums text-natural-text-strong">
                {yedekTarihi(durum.sonYedek.tarih)}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-caption text-natural-text-muted">{S.boyut}</dt>
              <dd className="text-subtitle font-semibold tabular-nums text-natural-text-strong">
                {S.boyutDegeri(yedekBoyutu(durum.sonYedek.bayt))}
              </dd>
            </div>
          </dl>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-natural-border-strong px-4 py-4">
            <HardDriveDownload aria-hidden className="mt-0.5 size-5 shrink-0 text-natural-text-muted" />
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold text-natural-text">{S.hicYokBaslik}</p>
              <p className="text-caption text-natural-text-secondary">{S.hicYokAciklama}</p>
            </div>
          </div>
        )}
        <div role="status">
          {suruyor && durum.suren ? (
            <UyariKutusu tone="info" icon={<Info size={16} />}>
              {S.suruyor(Y.adimlar[durum.suren])}
            </UyariKutusu>
          ) : null}
        </div>
        {!suruyor && durum.sonHata ? (
          <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
            {S.sonHata(Y.hatalar[durum.sonHata])}
          </UyariKutusu>
        ) : null}
        <div>
          <Button loading={aliniyor} disabled={suruyor} onClick={() => void simdiYedekle()}>
            {S.simdiYedekle}
          </Button>
        </div>
        <p className="border-t border-natural-border-subtle pt-4 text-caption text-natural-text-muted">{S.saklama}</p>
      </CardContent>
    </Card>
  );
}

function KlasorKarti({ durum, kopru, yenile }: { durum: YedekDurumu; kopru: YedekKoprusu; yenile: () => Promise<void> }) {
  const [seciliyor, setSeciliyor] = useState(false);

  const klasorSec = async () => {
    if (seciliyor) return;
    setSeciliyor(true);
    const sonuc = await klasorSecGuvenli(() => kopru.yedekKlasoruSec());
    setSeciliyor(false);
    klasorSonucunuBildir(sonuc);
    if (sonuc.durum === 'secildi') await yenile();
  };

  return (
    <Card id="ayar-yedek-klasoru" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{S.klasorBaslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{S.klasorAciklama}</p>
        {durum.hedef ? (
          <>
            <dl className="flex flex-col gap-4 rounded-xl border border-natural-border-subtle bg-natural-surface px-4 py-3">
              <div className="flex flex-col gap-1">
                <dt className="text-caption text-natural-text-muted">{S.klasor}</dt>
                <dd className="flex items-start gap-2 text-body text-natural-text-strong">
                  <FolderOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-natural-text-muted" />
                  <span className="break-all font-mono">{durum.hedef}</span>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-caption text-natural-text-muted">{S.sonKopya}</dt>
                <dd className="text-body tabular-nums text-natural-text">
                  {durum.sonKopya ? yedekTarihi(durum.sonKopya) : S.kopyaYok}
                </dd>
              </div>
            </dl>
            {durum.kopyaBekliyor ? (
              <UyariKutusu tone="warning" icon={<FolderClock size={16} />}>
                {S.kopyaBekliyor}
              </UyariKutusu>
            ) : null}
            <p className="text-caption text-natural-text-secondary">{S.bekleme}</p>
          </>
        ) : (
          <>
            <UyariKutusu tone="warning" icon={<CircleAlert size={16} />}>
              {S.klasorSecilmedi}
            </UyariKutusu>
            <p className="text-caption text-natural-text-secondary">{Y.adim.oneri}</p>
          </>
        )}
        <div>
          <Button variant="secondary" loading={seciliyor} onClick={() => void klasorSec()}>
            {durum.hedef ? Y.klasorDegistir : Y.klasorSec}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
