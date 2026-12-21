import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, TriangleAlert } from 'lucide-react';
import type { GuncellemeEngeli, GuncellemeKurSonucu, YedekAlmaHatasi } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/guncelleme-onayi.tsx — Y8-5 kartı P3-2, G15: "Güncelle ve yeniden başlat" düğmesi ve onay
// penceresi. Şerit ve Güncelleme sayfası aynı bileşeni kullanır. Düğme önce pencereyi açar; pencerede sürüm notları
// (DÜZ METİN: React metni kaçışlar, HTML olarak yorumlanmaz; satır sonları korunur; not yoksa bölüm yok), "Önce yedek
// alınır…" bilgisi, "Güncelle ve yeniden başlat" ve "Sonra".
//
// Onaydan sonra `kur()` beklenirken pencere kapatılamaz ve düğme meşguldür. Kurulum başlarsa söz çözülmez (pencere kapı
// sayfasına geçer). Sonuçlar: `yedek-alinamadi` → yedek hatasının var olan metni ve "Yeniden dene" · `engelli` →
// nedenin metni · `hazir-degil` → pencere kapanır, durum yenilenir · `kurulamadi` ya da fırlatma → hata metni.
// Engel varken (L8) düğme kapalıdır; nedeni çağıran yer yazar (`guncellemeEngeliMetni`).

const U = MASAUSTU_METIN.guncelleme;
const O = U.onay;

type Uyari =
  | { tur: 'yedek'; hata: YedekAlmaHatasi }
  | { tur: 'engelli'; neden: GuncellemeEngeli }
  | { tur: 'kurulamadi' }
  | { tur: 'hata' };

export function guncellemeEngeliMetni(engel: GuncellemeEngeli): string {
  return U.engeller[engel];
}

export function GuncellemeOnayi({
  yeniSurum,
  notlar,
  engel,
  kur,
  yenile,
  boyut = 'md',
}: {
  yeniSurum: string;
  notlar: string | null;
  engel: GuncellemeEngeli | null;
  kur: () => Promise<GuncellemeKurSonucu>;
  yenile: () => Promise<void>;
  boyut?: 'sm' | 'md';
}): ReactElement {
  const [acik, setAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [uyari, setUyari] = useState<Uyari | null>(null);
  const ucusta = useRef(false);

  const onayla = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setMesgul(true);
    setUyari(null);
    let sonuc: GuncellemeKurSonucu | null;
    try {
      sonuc = await kur();
    } catch {
      sonuc = null;
    }
    ucusta.current = false;
    setMesgul(false);
    if (sonuc === null) setUyari({ tur: 'hata' });
    else if (sonuc.durum === 'hazir-degil') {
      setAcik(false);
      await yenile();
    } else if (sonuc.durum === 'yedek-alinamadi') setUyari({ tur: 'yedek', hata: sonuc.hata });
    else if (sonuc.durum === 'engelli') setUyari({ tur: 'engelli', neden: sonuc.neden });
    else setUyari({ tur: 'kurulamadi' });
  };

  return (
    <>
      <Button
        size={boyut === 'sm' ? 'sm' : undefined}
        disabled={engel !== null}
        onClick={() => {
          setUyari(null);
          setAcik(true);
        }}
      >
        {U.guncelle}
      </Button>
      <Dialog
        open={acik}
        onOpenChange={(yeni) => {
          if (!mesgul) setAcik(yeni);
        }}
      >
        {acik ? (
          <DialogContent kapatDugmesi={!mesgul}>
            <DialogHeader>
              <DialogTitle>{O.baslik}</DialogTitle>
              <DialogDescription>{O.surum(yeniSurum)}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              {notlar ? (
                <section className="flex flex-col gap-2">
                  <h3 className="text-body font-semibold text-natural-text">{O.notlarBaslik}</h3>
                  <p
                    data-testid="guncelleme-notlari"
                    className="max-h-64 overflow-y-auto whitespace-pre-line rounded-xl border border-natural-border-subtle bg-natural-surface px-4 py-3 text-caption text-natural-text-secondary"
                  >
                    {notlar}
                  </p>
                </section>
              ) : null}
              <p className="text-body text-natural-text">{O.bilgi}</p>
              {uyari?.tur === 'engelli' ? (
                <UyariKutusu tone="warning" icon={<TriangleAlert size={16} />}>
                  {U.engeller[uyari.neden]}
                </UyariKutusu>
              ) : null}
              {uyari?.tur === 'yedek' ? (
                <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
                  {O.yedekAlinamadi(MASAUSTU_METIN.yedek.hatalar[uyari.hata])}
                </UyariKutusu>
              ) : null}
              {uyari?.tur === 'kurulamadi' ? (
                <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
                  {O.kurulamadi}
                </UyariKutusu>
              ) : null}
              {uyari?.tur === 'hata' ? (
                <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
                  {O.hata}
                </UyariKutusu>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" disabled={mesgul} onClick={() => setAcik(false)}>
                {O.sonra}
              </Button>
              <Button loading={mesgul} onClick={() => void onayla()}>
                {uyari?.tur === 'yedek' ? O.yenidenDene : U.guncelle}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
