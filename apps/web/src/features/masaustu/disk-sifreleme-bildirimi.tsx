import { useState, type ReactElement } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { toast } from '../../components/ui/toast';
import { UnauthorizedState } from '../../components/ui/unauthorized-state';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { MASAUSTU_METIN } from './messages';
import { useSaglikKilidi, type KilitNedeni } from './saglik-kilidi';

// features/masaustu/disk-sifreleme-bildirimi.tsx — Y6-7 kartı A5, K-Y6-23 (a), G13:
// · `DiskSifrelemeBildirimi`: şifreleme açılana dek her ekranın üstünde duran ince, KAPATILAMAYAN uyarı şeridi
//   (AppShell'de içerik alanının üstü). Kilitli değilken, köprü yokken ve ilk yanıt gelmeden hiçbir şey çizmez.
// · `SaglikKilitliDurum`: sağlık bilgisi gösteren her yerin kilitliyken çizdiği durum (`UnauthorizedState`
//   `tur="kilitli"` + "Nasıl açılır?").
// · İkisinin açtığı rehber penceresi: yalnız metindir — dış bağlantı ve Windows ayarı açan çağrı YOKTUR (G13).
//   "Yeniden denetle" açık bulursa bildirim (sayfanın bildirim alanı) çıkar ve pencere kapanır — kilit kalkınca
//   şerit de kilitli durum da yerinden kalktığı için sonuç pencerede değil bildirimde gösterilir; hâlâ kilitliyse
//   sonuç pencerenin içinde yazar.

const D = MASAUSTU_METIN.diskSifreleme;

// Kartın şerit tablosu: şifreleniyorken bekleme, askıdayken yeniden başlatma yeterlidir — rehber düğmesi yoktur.
const REHBERSIZ: readonly KilitNedeni[] = ['sifreleniyor', 'askida'];

export function DiskSifrelemeBildirimi(): ReactElement | null {
  const { kilitli, neden } = useSaglikKilidi();
  if (!kilitli || neden === null) return null;
  return <DiskSifrelemeSeridi neden={neden} />;
}

// Şeridin görünüşü: kancadan bağımsız, verilen nedeni çizer (`/dev/showcase` altı durumu bununla gösterir).
export function DiskSifrelemeSeridi({ neden }: { neden: KilitNedeni }): ReactElement {
  const [rehberAcik, setRehberAcik] = useState(false);
  return (
    <div
      role="status"
      aria-label={D.seritEtiketi}
      className="border-b border-semantic-warning/30 bg-semantic-warning-bg px-4 py-2 print:hidden md:px-6"
    >
      <div className="mx-auto flex max-w-icerik flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex flex-1 items-start gap-2 text-caption text-natural-text">
          <ShieldAlert size={16} aria-hidden className="mt-0.5 shrink-0 text-semantic-warning" />
          <span>{D.serit[neden]}</span>
        </p>
        {REHBERSIZ.includes(neden) ? null : (
          <Button size="sm" variant="secondary" onClick={() => setRehberAcik(true)}>
            {D.nasilAcilir}
          </Button>
        )}
      </div>
      <DiskSifrelemeRehberi acik={rehberAcik} onAcikDegisti={setRehberAcik} />
    </div>
  );
}

export function SaglikKilitliDurum({ className }: { className?: string } = {}): ReactElement {
  const [rehberAcik, setRehberAcik] = useState(false);
  // Rol kalıntı bekçisi `<UnauthorizedState` satırında `tur="kilitli"` arar: ikisi aynı satırda durur.
  const eylem = (
    <Button variant="secondary" onClick={() => setRehberAcik(true)}>
      {D.nasilAcilir}
    </Button>
  );
  return (
    <>
      <UnauthorizedState tur="kilitli" className={className} action={eylem} />
      <DiskSifrelemeRehberi acik={rehberAcik} onAcikDegisti={setRehberAcik} />
    </>
  );
}

function DiskSifrelemeRehberi({
  acik,
  onAcikDegisti,
}: {
  acik: boolean;
  onAcikDegisti: (acik: boolean) => void;
}): ReactElement {
  const { yenile } = useSaglikKilidi();
  const [denetleniyor, setDenetleniyor] = useState(false);
  const [halaKapali, setHalaKapali] = useState(false);

  const degistir = (yeni: boolean) => {
    if (!yeni) setHalaKapali(false);
    onAcikDegisti(yeni);
  };

  const denetle = async () => {
    setDenetleniyor(true);
    setHalaKapali(false);
    const sonuc = await yenile();
    setDenetleniyor(false);
    if (sonuc?.durum === 'acik') {
      toast.success(D.rehber.acildi);
      degistir(false);
      return;
    }
    setHalaKapali(true);
  };

  return (
    <Dialog open={acik} onOpenChange={degistir}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{D.rehber.baslik}</DialogTitle>
          <DialogDescription>{D.rehber.giris}</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-natural-text">
            {D.rehber.adimlar.map((adim) => (
              <li key={adim}>{adim}</li>
            ))}
          </ol>
          <p className="text-caption text-natural-text-secondary">{D.rehber.bulamazsaniz}</p>
          <div role="status">
            {halaKapali ? <UyariKutusu tone="warning">{D.rehber.halaKapali}</UyariKutusu> : null}
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{D.rehber.kapat}</Button>
          </DialogClose>
          <Button loading={denetleniyor} onClick={() => void denetle()}>
            {D.rehber.yenidenDenetle}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
