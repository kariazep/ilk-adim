import { useState, type ReactElement, type ReactNode } from 'react';
import { DatabaseBackup, FolderX, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import type { YedekUyarisi } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { masaustuKoprusu } from '../../lib/masaustu';
import { MASAUSTU_METIN } from './messages';
import {
  klasorSecGuvenli,
  klasorSonucunuBildir,
  useYedekDurumu,
  yedekAlGuvenli,
  yedekSonucunuBildir,
} from './yedek-durumu';

// features/masaustu/yedek-bildirimi.tsx — Y8-3 kartı P3-3, G14: yedek uyarı şeridi (AppShell'de imha şeridinin
// altı). Ana süreç öncelik sırasıyla TEK uyarı verir; şerit onu kendi metni ve kendi eylemiyle çizer:
// · `yedek-alinamadi` → "Yeniden dene" (elle yedek alır)
// · `klasore-yazilamiyor` → Yedekleme sayfasına bağlantı (klasörün neden tutmadığını orada görür)
// · `klasor-yok` → "Klasör seç" ve "30 gün sonra hatırlat" (K-Y8-20 (b))
// Uyarı yokken, köprü yokken ya da durum okunamadığında hiçbir şey çizilmez. Eylem başarısızsa şerit kalır, düğme
// yeniden basılabilir.

const Y = MASAUSTU_METIN.yedek;
export const YEDEKLEME_ADRESI = '/settings/okul/yedekleme';

export function YedekBildirimi(): ReactElement | null {
  const kopru = masaustuKoprusu();
  const { durum, yenile } = useYedekDurumu();
  if (kopru === null || !durum?.uyari) return null;

  const yenidenDene = async () => {
    yedekSonucunuBildir(await yedekAlGuvenli(() => kopru.yedekAl()));
    await yenile();
  };
  const klasorSec = async () => {
    const sonuc = await klasorSecGuvenli(() => kopru.yedekKlasoruSec());
    klasorSonucunuBildir(sonuc);
    if (sonuc.durum === 'secildi') await yenile();
  };
  const hatirlat = async (): Promise<boolean> => {
    const tamam = await kopru.yedekKlasorunuErtele().catch(() => false);
    if (!tamam) {
      toast.error(Y.islemHatasi);
      return false;
    }
    toast.success(Y.hatirlatilacak);
    await yenile();
    return true;
  };
  return <YedekSeridi uyari={durum.uyari} onYenidenDene={yenidenDene} onKlasorSec={klasorSec} onHatirlat={hatirlat} />;
}

const IKON: Record<YedekUyarisi, ReactNode> = {
  'yedek-alinamadi': <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-danger" />,
  'klasore-yazilamiyor': <FolderX size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-warning" />,
  'klasor-yok': <DatabaseBackup size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-warning" />,
};

// Şeridin görünüşü: kancadan bağımsız (`/dev/showcase` bunu kullanır). Her düğme kendi işi sürerken meşguldür.
export function YedekSeridi({
  uyari,
  onYenidenDene,
  onKlasorSec,
  onHatirlat,
}: {
  uyari: YedekUyarisi;
  onYenidenDene: () => Promise<void>;
  onKlasorSec: () => Promise<void>;
  onHatirlat: () => Promise<boolean>;
}): ReactElement {
  const [mesgul, setMesgul] = useState<'dene' | 'sec' | 'hatirlat' | null>(null);
  const calistir = async (ad: 'dene' | 'sec' | 'hatirlat', is: () => Promise<unknown>) => {
    if (mesgul !== null) return;
    setMesgul(ad);
    try {
      await is();
    } finally {
      setMesgul(null);
    }
  };
  const tehlike = uyari === 'yedek-alinamadi';
  return (
    <div
      role="status"
      aria-label={Y.seritEtiketi}
      className={
        tehlike
          ? 'border-b border-semantic-danger/30 bg-semantic-danger-bg px-4 py-2 print:hidden md:px-6'
          : 'border-b border-semantic-warning/30 bg-semantic-warning-bg px-4 py-2 print:hidden md:px-6'
      }
    >
      <div className="mx-auto flex max-w-icerik flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex flex-1 items-start gap-2 text-caption text-natural-text">
          {IKON[uyari]}
          <span>{Y.serit[uyari]}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {uyari === 'yedek-alinamadi' ? (
            <Button
              size="sm"
              variant="secondary"
              loading={mesgul === 'dene'}
              onClick={() => void calistir('dene', onYenidenDene)}
            >
              {Y.yenidenDene}
            </Button>
          ) : null}
          {uyari === 'klasore-yazilamiyor' ? (
            <Button size="sm" variant="secondary" asChild>
              <Link to={YEDEKLEME_ADRESI}>{Y.klasoruAc}</Link>
            </Button>
          ) : null}
          {uyari === 'klasor-yok' ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                loading={mesgul === 'hatirlat'}
                onClick={() => void calistir('hatirlat', onHatirlat)}
              >
                {Y.hatirlat}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={mesgul === 'sec'}
                onClick={() => void calistir('sec', onKlasorSec)}
              >
                {Y.klasorSec}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
