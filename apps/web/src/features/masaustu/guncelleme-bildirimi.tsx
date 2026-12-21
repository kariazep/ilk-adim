import type { ReactElement } from 'react';
import { Download } from 'lucide-react';
import type { GuncellemeDurumu, GuncellemeKurSonucu } from '@shared/masaustu-kopru';
import { masaustuKoprusu } from '../../lib/masaustu';
import { useGuncellemeDurumu } from './guncelleme-durumu';
import { GuncellemeOnayi, guncellemeEngeliMetni } from './guncelleme-onayi';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/guncelleme-bildirimi.tsx — Y8-5 kartı P3-2, G14: güncelleme şeridi (AppShell'de yedek şeridinin
// altı). Yalnız aşama `hazir` iken ve elle denetimin hatası yokken çizilir: "Yeni sürüm hazır: <sürüm>" ve
// "Güncelle ve yeniden başlat" (önce onay penceresi, `guncelleme-onayi.tsx`). Engel varken (kura töreni ekranı açık,
// yedek sürüyor) düğme kapalıdır ve nedeni yazar. İndirilirken, denetlenirken, hata varken, köprü ya da durum yokken
// hiçbir şey çizilmez. Kapatılamaz: kurulum yalnız düğmeyle başlar (K-Y8-11).

const U = MASAUSTU_METIN.guncelleme;

export function GuncellemeBildirimi(): ReactElement | null {
  const kopru = masaustuKoprusu();
  const { durum, yenile } = useGuncellemeDurumu();
  if (kopru === null || durum === null) return null;
  return <GuncellemeSeridi durum={durum} kur={() => kopru.guncellemeKur()} yenile={yenile} />;
}

// Şeridin görünüşü: kancadan bağımsız (`/dev/showcase` bunu kullanır). Çizilmeyecek durumda `null` döner.
export function GuncellemeSeridi({
  durum,
  kur,
  yenile,
}: {
  durum: GuncellemeDurumu;
  kur: () => Promise<GuncellemeKurSonucu>;
  yenile: () => Promise<void>;
}): ReactElement | null {
  if (durum.asama !== 'hazir' || durum.yeniSurum === null || durum.sonHata !== null) return null;
  return (
    <div
      role="status"
      aria-label={U.seritEtiketi}
      className="border-b border-semantic-info-border bg-semantic-info-bg px-4 py-2 print:hidden md:px-6"
    >
      <div className="mx-auto flex max-w-icerik flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-1 flex-col gap-0.5">
          <p className="flex items-start gap-2 text-caption font-semibold text-natural-text">
            <Download size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-info" />
            <span className="tabular-nums">{U.serit(durum.yeniSurum)}</span>
          </p>
          {durum.engel ? (
            <p className="pl-6 text-caption text-natural-text-secondary">{guncellemeEngeliMetni(durum.engel)}</p>
          ) : null}
        </div>
        <GuncellemeOnayi
          yeniSurum={durum.yeniSurum}
          notlar={durum.notlar}
          engel={durum.engel}
          kur={kur}
          yenile={yenile}
          boyut="sm"
        />
      </div>
    </div>
  );
}
