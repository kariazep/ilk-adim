import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Checkbox } from '../../../components/ui/checkbox';
import { toast } from '../../../components/ui/toast';
import { promoteReserve, LotteryDetailError, type PromoteReserveResult } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/yedek-cagir-dialog.tsx — G41 Kura v2 Görev 16
// (§5.8, §6.1 "Yedeği Çağır"). `promote_reserve` RPC'si BİR GRUP PARAMETRESİ
// ALMAZ (p = {organization_id, lottery_id, aile_bolme_onayi?, class_id?,
// deviation_note?}) — kanonik grup sırasını KENDİSİ tarar, kullanılabilir
// boşalma + terfi etmemiş yedek bulduğu İLK grupta durur (§5.8 karar d).
// Bu yüzden "Yedeği Çağır" grup-sekmesine ÖZGÜ bir eylem DEĞİL, sonuçlar
// sayfasının TEK (lottery-seviyesi) eylemidir — dialog HANGİ grupta terfi
// olacağını PERSONELE bilgi amaçlı ÖNCEDEN gösterir (`availability`,
// results.tsx'in `placement_events` özetinden hesapladığı — YALNIZ
// GÖSTERİM, karar sunucudadır), sıradaki biletin KENDİSİ önizlenmez (YAGNI).
//
// Idempotency-Key mutation-scope `useRef` — lottery-lock-panel-dialogs.tsx'in
// UnlockLotteryDialog İLE AYNI ilke. TEK fark: `promote_reserve` KENDİSİ
// idempotent DEĞİLDİR (tekrar çağrı SIRADAKİ yedeği terfi ettirir,
// manage-lottery/index.ts yorumu) — anahtarın işi yalnız AĞ tekrarı/çift
// tıklama koruması (`withIdempotency` yalnız BAŞARILI 2xx yanıtı önbelleğe
// alır); `yedek_bilet_sigmaz`den SONRA "Aile Bileti Bölünsün, Yeniden Dene"
// AYNI anahtarla güvenle çalışır (İLK deneme HİÇ yazmadı — server hiçbir şey
// kalıcılaştırmadan raise etti). Dialog kapanıp yeniden açıldığında (YENİ
// bir "Çağır" niyeti) anahtar sıfırlanır.
export interface GroupAvailability {
  groupKey: string;
  groupLabel: string;
  available: number;
}

export interface YedekCagirDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lotteryId: string;
  availability: GroupAvailability[];
  onPromoted: (result: PromoteReserveResult) => void;
}

interface YedekBiletSigmazBilgisi {
  familyNo: number | null;
  needed: number | null;
  available: number | null;
}

function sigmazBilgisiOku(detail: Record<string, unknown> | null): YedekBiletSigmazBilgisi {
  return {
    familyNo: typeof detail?.family_no === 'number' ? detail.family_no : null,
    needed: typeof detail?.needed === 'number' ? detail.needed : null,
    available: typeof detail?.available === 'number' ? detail.available : null,
  };
}

export function YedekCagirDialog({
  open,
  onOpenChange,
  orgId,
  lotteryId,
  availability,
  onPromoted,
}: YedekCagirDialogProps) {
  const { yedegiCagir } = LOTTERY_METIN.sonuclar;
  const idempotencyKeyRef = useRef<string | null>(null);
  const [aileBolmeOnayi, setAileBolmeOnayi] = useState(false);
  const [sigmazBilgisi, setSigmazBilgisi] = useState<YedekBiletSigmazBilgisi | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      return promoteReserve(orgId, lotteryId, idempotencyKeyRef.current, {
        ...(aileBolmeOnayi ? { aileBolmeOnayi: true } : {}),
      });
    },
    onSuccess: (result) => {
      idempotencyKeyRef.current = null;
      setSigmazBilgisi(null);
      setAileBolmeOnayi(false);
      toast.success(yedegiCagir.basarili(result.promoted.length));
      onPromoted(result);
      onOpenChange(false);
    },
    onError: (error) => {
      if (error instanceof LotteryDetailError && error.message === 'yedek_bilet_sigmaz') {
        setSigmazBilgisi(sigmazBilgisiOku(error.detail));
        return;
      }
      setSigmazBilgisi(null);
      // Düzeltme turu 1 (B10, kontrolör kararı) — `yedegiCagir.doluDetay`
      // ARTIK BURADA TÜKETİLİR (ölü anahtar sorunu kapandı): `promote_
      // reserve`nin boşalanın sınıfına terfi sırasında da `sinif_dolu`
      // fırlatabileceği durum (§5.9 rezervli kapasite kontrolü). B4'ten
      // SONRA EF gerçekten `{bekleyen_atanmis}` detayını taşır.
      if (
        error instanceof LotteryDetailError &&
        error.message === 'sinif_dolu' &&
        typeof error.detail?.bekleyen_atanmis === 'number'
      ) {
        toast.error(yedegiCagir.doluDetay(error.detail.bekleyen_atanmis));
        return;
      }
      toast.error(mapLotteryError(error));
    },
  });

  const kapat = (next: boolean) => {
    if (!next) {
      idempotencyKeyRef.current = null;
      setAileBolmeOnayi(false);
      setSigmazBilgisi(null);
    }
    onOpenChange(next);
  };

  const bosalanGruplar = availability.filter((g) => g.available > 0);

  return (
    <Dialog open={open} onOpenChange={kapat}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{yedegiCagir.buton}</DialogTitle>
          <DialogDescription>{yedegiCagir.aciklama}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-caption text-natural-text-muted">{yedegiCagir.bosalmaBaslik}</p>
            {bosalanGruplar.length === 0 ? (
              <p className="text-body text-natural-text">{yedegiCagir.bosalmaYok}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {bosalanGruplar.map((g) => (
                  <li key={g.groupKey} className="text-body text-natural-text">
                    {g.groupLabel}: {yedegiCagir.bosalmaVar(g.available)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {sigmazBilgisi ? (
            <div className="flex flex-col gap-3 rounded-lg border border-semantic-warning/30 bg-semantic-warning-bg p-4">
              <p className="text-body text-natural-text">
                {sigmazBilgisi.needed !== null && sigmazBilgisi.available !== null
                  ? yedegiCagir.sigmazDetay(sigmazBilgisi.needed, sigmazBilgisi.available, sigmazBilgisi.familyNo)
                  : LOTTERY_METIN.hatalar.yedek_bilet_sigmaz}
              </p>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="yedegi-cagir-aile-bolme"
                  checked={aileBolmeOnayi}
                  onCheckedChange={(checked) => setAileBolmeOnayi(checked === true)}
                />
                <Label htmlFor="yedegi-cagir-aile-bolme" className="font-normal">
                  {yedegiCagir.aileBolmeOnay.etiket}
                </Label>
              </div>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          <Button
            loading={mutation.isPending}
            disabled={sigmazBilgisi !== null && !aileBolmeOnayi}
            onClick={() => mutation.mutate()}
          >
            {sigmazBilgisi ? yedegiCagir.yenidenDeneAileBol : yedegiCagir.cagir}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
