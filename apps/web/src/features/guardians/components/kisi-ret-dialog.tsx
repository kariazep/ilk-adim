import { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { GUARDIANS_METIN } from '../messages';
import { CONTACTS_METIN } from '../../contacts/messages';

// features/guardians/components/kisi-ret-dialog.tsx — G68-C1 Görev 1
// (Sonnet-A). "Diğer kişiler" sekmesinde bekleyen bir kişi talebini reddetme
// diyaloğu — kalıp children/components/kisiler-bolumu.tsx'teki "Red notu
// AlertDialog" İLE AYNI (ConfirmDialog KULLANILMAZ, metin girişi barındırır;
// ham Dialog parçalarıyla kurulur).
//
// G68-D-1 F-8 (Sonnet-B, görsel tur): açıklama artık YALNIZ kişi adı DEĞİL —
// sabit uyarı cümlesi `CONTACTS_METIN.bolum.redDialog.aciklama` (yeniden
// kullanım, YENİ metin anahtarı YOK) + kişi adı birlikte, iki satır olarak
// (Radix `DialogDescription` tek eleman ister, içine iki `<span
// className="block">` konur — F-8 kararının ADIM 2'si).

export interface KisiRetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kisiAd: string;
  loading: boolean;
  onReddet: (not: string) => void;
}

const G = GUARDIANS_METIN;

export function KisiRetDialog({ open, onOpenChange, kisiAd, loading, onReddet }: KisiRetDialogProps) {
  const [not, setNot] = useState('');
  const [hata, setHata] = useState(false);

  // open false→true geçişinde not/hata sıfırlanır — bir önceki reddedilen
  // kişinin taslak notu bir sonraki kişiye SIZMAZ (kisiler-bolumu.tsx
  // KisiFormDialog'un `useEffect(() => { if (open) form.reset(...) }, [open])`
  // İLE AYNI ilke).
  useEffect(() => {
    if (open) {
      setNot('');
      setHata(false);
    }
  }, [open]);

  function gonder() {
    const temiz = not.trim();
    if (temiz === '') {
      setHata(true);
      return;
    }
    onReddet(temiz);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{G.kisiler.retDialog.baslik}</DialogTitle>
          <DialogDescription>
            <span className="block">{CONTACTS_METIN.bolum.redDialog.aciklama}</span>
            <span className="block">{kisiAd}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kisi-ret-notu" required>
            {G.kisiler.retDialog.notEtiket}
          </Label>
          <Textarea
            id="kisi-ret-notu"
            value={not}
            onChange={(e) => {
              setNot(e.target.value);
              if (hata) setHata(false);
            }}
            error={hata}
            aria-describedby={hata ? 'kisi-ret-notu-hata' : undefined}
            rows={3}
          />
          {hata ? (
            <p id="kisi-ret-notu-hata" role="alert" className="text-caption text-semantic-danger">
              {G.kisiler.retDialog.notZorunlu}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {G.duzenle.vazgec}
            </Button>
          </DialogClose>
          <Button type="button" variant="danger" loading={loading} onClick={gonder}>
            {G.kisiler.retDialog.gonder}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
