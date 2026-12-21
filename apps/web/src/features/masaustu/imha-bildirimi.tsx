import { useState, type ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { useOrganization } from '../../hooks/use-organization';
import { masaustuKoprusu } from '../../lib/masaustu';
import { imhaToplami, islemKaydiListesiOneki, useImhaDurumu } from './imha-durumu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/imha-bildirimi.tsx — Y7-3 kartı G13, G14: saklama süresi dolan kayıt olduğunu söyleyen uyarı
// şeridi (AppShell'de disk şifrelemesi şeridinin altı). Yalnız silinecek kayıt varken VE köprü "hatırlat" derken
// çizilir. Şerit hiçbir şey silmez: "İncele" KVKK ayarlarındaki karta götürür, "30 gün sonra hatırlat" kararı
// ana sürece yazdırır.

const D = MASAUSTU_METIN.imha;
// Ayarlar kabuğu (`SettingsShell`) bağlantının hash'indeki katlı bölümü açar ve ona kaydırır.
const IMHA_KARTI_ADRESI = '/settings/kayit/kvkk#ayar-saklama';

export function ImhaBildirimi(): ReactElement | null {
  const kopru = masaustuKoprusu();
  const { durum, yenile } = useImhaDurumu();
  const { organization } = useOrganization();
  const queryClient = useQueryClient();
  if (kopru === null || !durum?.tamam || !durum.hatirlat) return null;
  const sayi = imhaToplami(durum.sayilar);
  if (sayi === 0) return null;

  const ertele = async () => {
    const ertelendi = await kopru.imhaErtele().catch(() => false);
    if (ertelendi) {
      if (organization) {
        void queryClient.invalidateQueries({ queryKey: islemKaydiListesiOneki(organization.organizationId) });
      }
      toast.success(D.ertelendi);
      await yenile();
    } else {
      toast.error(D.hata);
    }
    return ertelendi;
  };
  return <ImhaSeridi sayi={sayi} onErtele={ertele} />;
}

// Şeridin görünüşü: kancadan bağımsız, verilen sayıyı çizer (`/dev/showcase` bunu kullanır). Erteleme başarılıysa
// şerit kalkar; düğme o ana dek kilitli kalır (ikinci tıklama ikinci karar yazdırmasın), yalnız başarısızlıkta açılır.
export function ImhaSeridi({ sayi, onErtele }: { sayi: number; onErtele: () => Promise<boolean> }): ReactElement {
  const [erteleniyor, setErteleniyor] = useState(false);
  const ertele = async () => {
    setErteleniyor(true);
    if (!(await onErtele())) setErteleniyor(false);
  };
  return (
    <div
      role="status"
      aria-label={D.seritEtiketi}
      className="border-b border-semantic-warning/30 bg-semantic-warning-bg px-4 py-2 print:hidden md:px-6"
    >
      <div className="mx-auto flex max-w-icerik flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex flex-1 items-start gap-2 text-caption text-natural-text">
          <CalendarClock size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-warning" />
          <span>{D.serit(sayi)}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" loading={erteleniyor} onClick={() => void ertele()}>
            {D.ertele}
          </Button>
          <Button size="sm" variant="secondary" asChild>
            <Link to={IMHA_KARTI_ADRESI}>{D.incele}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
