import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { lockLottery, LotteryLockError, type KilitDogrulamaDetay, type LockLotteryResult } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';
import { KilitDetayListesi } from './lottery-validate-dialog';

// features/lottery/components/draw-confirm-dialog.tsx — G41 Kura v2 Görev 15
// (§5.2, §6.1). v1'in "Kilitle ve Çek" TEK-ADIMLI onayı burada "Kilitle"
// dialoguna DARALDI (görev kartı KONTROLÖR EKİ AYNEN: "lockDraw → lock+draw
// ayrımı; iki dialog — Kilitle / Töreni Başlat"). "Töreni Başlat" dialogu
// AYRI bir dosyadadır (ceremony-dialog.tsx).
//
// Kilitleme GERİ DÖNÜŞSÜZ DEĞİL (Kilidi Aç ile geri alınabilir, §5.6) ama
// adayların artık kilitli/kamuya-görünür bir listeye girdiğini AÇIKÇA söyler
// (messages.ts:cekim.kilitle.aciklama). İdempotency-Key BU BİLEŞENİN KENDİ
// mutation-scope useRef'i (routes/lottery/draw.tsx'in v1 lockDraw kalıbıyla
// AYNI ilke — dosyanın başında olması ARTIK GEREKMİYOR, dialog kendi
// yaşam döngüsünü yönetir: kapanınca ref sıfırlanır, yeni bir deneme yeni
// bir anahtar alır).
//
// `lottery_lock` `kilit_dogrulama` (409, hatalar[]) fırlatırsa — ARAdaki
// validate'ten SONRA veri değişmiş olabilir (yarış durumu) — dialog KAPANMAZ,
// AYNI `KilitDetayListesi`yi (lottery-validate-dialog.tsx) gösterir.
export interface DrawConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lotteryId: string;
  poolCount: number;
  onLocked: (result: LockLotteryResult) => void;
}

export function DrawConfirmDialog({ open, onOpenChange, orgId, lotteryId, poolCount, onLocked }: DrawConfirmDialogProps) {
  const { kilitle } = LOTTERY_METIN.cekim;
  const idempotencyKeyRef = useRef<string | null>(null);
  const [detay, setDetay] = useState<{ hatalar: KilitDogrulamaDetay[]; uyarilar: KilitDogrulamaDetay[] } | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      return lockLottery(orgId, lotteryId, idempotencyKeyRef.current);
    },
    onSuccess: (result) => {
      idempotencyKeyRef.current = null;
      setDetay(null);
      toast.success(kilitle.basarili);
      onLocked(result);
    },
    onError: (error) => {
      if (error instanceof LotteryLockError && error.details) {
        setDetay({ hatalar: error.details, uyarilar: [] });
        return;
      }
      toast.error(mapLotteryError(error));
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          idempotencyKeyRef.current = null;
          setDetay(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kilitle.baslik}</DialogTitle>
          {detay ? null : <DialogDescription>{kilitle.aciklama(poolCount)}</DialogDescription>}
        </DialogHeader>
        {detay ? <KilitDetayListesi hatalar={detay.hatalar} uyarilar={detay.uyarilar} /> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          {detay ? null : (
            <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
              {kilitle.onayla}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
