import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import type { AcilisHataNedeni, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { GeriYuklemeDugmesi, KapiKarti } from './kurtarma-formu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/acilis-hatasi.tsx — Y8-1 kartı A2, A3, G4, G5: arka uç açılamayınca kapı sayfasında çizilen
// ekran. Öbür kapı ekranlarıyla aynı kart (`KapiKarti`: ürün simgesi + sayfanın tek h1'i + nedenin metni).
// "Yeniden dene" yoktur (G4): üç nedenin de çözümü programı ya da bilgisayarı yeniden başlatmaktır.
//
// "Tanılama dosyası kaydet" `tanilamaKaydet()` çağırır (arka uç yokken de çalışır). Kapı sayfasında bildirim alanı
// olmadığı için sonuç kartın içinde yazılır: kaydedildi → `role="status"` · hata ya da fırlatma → `role="alert"` ·
// vazgeçildi → hiçbir şey. Beklerken düğme yükleniyor durumundadır (ikinci tık çağrı üretmez); yeni deneme önceki
// sonucu siler. "Kapat" pencereyi kapatır (varsayılan `window.close()`); ana süreç programı olağan yoldan kapatır (G5).
//
// Y8-4 kartı P3 iş 4 (G1, G8, G18): iki çıkış yolu, her biri YALNIZ ana sürecin verdiği bayrak doğruyken çizilir.
// "Yedekten geri yükle" (`geriYuklenebilir`) sihirbaza geçer; "Önceki verilere dön" (`oncekiVeri`) önce sorar. İkisi de
// başarınca `onGecildi` durumu yeniden okutur. Güncelleme notu (G18) yalnız `veritabani` nedeninde yazılır.

const H = MASAUSTU_METIN.acilisHatasi;
const T = MASAUSTU_METIN.tanilama;
const G = MASAUSTU_METIN.geriYukleme;

type Sonuc = 'kaydedildi' | 'hata' | null;

function pencereyiKapat() {
  window.close();
}

export function AcilisHatasi({
  neden,
  geriYuklenebilir = false,
  oncekiVeri = false,
  kopru,
  onGecildi = () => undefined,
  kapat = pencereyiKapat,
}: {
  neden: AcilisHataNedeni;
  geriYuklenebilir?: boolean;
  oncekiVeri?: boolean;
  kopru: Pick<IlkadimKoprusu, 'tanilamaKaydet' | 'geriYuklemeyeGec' | 'oncekiVeriyeDon'>;
  onGecildi?: () => void;
  kapat?: () => void;
}): ReactElement {
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [sonuc, setSonuc] = useState<Sonuc>(null);

  const kaydet = async () => {
    if (kaydediliyor) return;
    setKaydediliyor(true);
    setSonuc(null);
    let durum: 'kaydedildi' | 'vazgecildi' | 'hata';
    try {
      durum = (await kopru.tanilamaKaydet()).durum;
    } catch {
      durum = 'hata';
    }
    setKaydediliyor(false);
    setSonuc(durum === 'vazgecildi' ? null : durum);
  };

  return (
    <KapiKarti baslik={H.baslik} aciklama={H.nedenler[neden]}>
      {neden === 'veritabani' ? <p className="text-body text-natural-text">{G.guncellemeNotu}</p> : null}
      <p className="text-caption text-natural-text-secondary">{H.destek}</p>
      {/* Canlı bölge önceden durur; ileti eklenince ekran okuyucu okur. */}
      <div role="status">
        {sonuc === 'kaydedildi' ? (
          <UyariKutusu tone="success" icon={<CircleCheck size={16} />}>
            {T.kaydedildi}
          </UyariKutusu>
        ) : null}
      </div>
      {sonuc === 'hata' ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {T.hata}
        </UyariKutusu>
      ) : null}
      <div className="flex flex-col gap-3">
        <Button loading={kaydediliyor} onClick={() => void kaydet()} className="w-full">
          {H.kaydet}
        </Button>
        <Button variant="secondary" onClick={kapat} className="w-full">
          {H.kapat}
        </Button>
      </div>
      {geriYuklenebilir || oncekiVeri ? (
        <div className="flex flex-col gap-5 border-t border-natural-border-subtle pt-6">
          {oncekiVeri ? <OncekiVeri don={() => kopru.oncekiVeriyeDon()} onGecildi={onGecildi} /> : null}
          {geriYuklenebilir ? (
            <GeriYuklemeDugmesi gec={() => kopru.geriYuklemeyeGec()} onGecildi={onGecildi} />
          ) : null}
        </div>
      ) : null}
    </KapiKarti>
  );
}

// G8: geri yüklenen veriyle açılamayınca kenara alınmış önceki veriye dönüş. Başarınca düğme meşgul kalır (ekran değişir).
function OncekiVeri({ don, onGecildi }: { don: () => Promise<boolean>; onGecildi: () => void }): ReactElement {
  const [acik, setAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState(false);
  const ucusta = useRef(false);

  const onayla = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    setHata(false);
    let dondu: boolean;
    try {
      dondu = await don();
    } catch {
      dondu = false;
    }
    setAcik(false);
    if (dondu) {
      onGecildi();
      return;
    }
    ucusta.current = false;
    setMesgul(false);
    setHata(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-natural-text-secondary">{G.onceki.aciklama}</p>
      {hata ? (
        <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
          {G.onceki.hata}
        </UyariKutusu>
      ) : null}
      <ConfirmDialog
        title={G.onceki.onayBaslik}
        description={G.onceki.onayAciklama}
        confirmLabel={G.onceki.onayla}
        loading={mesgul}
        open={acik}
        // Çağrı sürerken pencere kapanmaz.
        onOpenChange={(yeni) => {
          if (!mesgul) setAcik(yeni);
        }}
        onConfirm={() => void onayla()}
        trigger={
          <Button variant="secondary" loading={mesgul} className="w-full">
            {G.onceki.dugme}
          </Button>
        }
      />
    </div>
  );
}
