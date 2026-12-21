import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { isValidCalendarDate } from '@shared/date-utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Textarea } from '../../../components/ui/textarea';
import { DatePicker } from '../../../components/ui/date-picker';
import { Input } from '../../../components/ui/input';
import { toast } from '../../../components/ui/toast';
import {
  unlockLottery,
  rescheduleLottery,
  UNLOCK_REASON_CODES,
  RESCHEDULE_REASON_CODES,
  type UnlockReasonCode,
  type RescheduleReasonCode,
} from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/lottery-lock-panel-dialogs.tsx — G41 Kura v2
// Görev 15 (§5.6/§3, §6.1 kilitli panel). İki küçük, ilişkili dialog TEK
// dosyada (plain useState, RHF/zod GEREKMEZ): "Kilidi Aç" (gerekçe kodu ZORUNLU, kod
// KAMUYA açık — uyarı gösterilir) ve "Ertele" (yeni tören saati + gerekçe).
// Idempotency-Key her ikisinde de mutation-scope useRef (draw-confirm-
// dialog.tsx İLE AYNI ilke — dialog kapanınca sıfırlanır).

function ceremonyToIso(dateStr: string, saat: string): string | null {
  if (!isValidCalendarDate(dateStr) || !/^\d{2}:\d{2}$/.test(saat)) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = saat.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

// Düzeltme turu 1 (B10, kontrolör kararı) — `lottery_reschedule`nin SUNUCU
// kapısıyla (§3: "yeni ceremony_at > now() + 10 dk, aksi erteleme_araligi")
// AYNI eşik — istemci tarafında ÖN denetim (round-trip beklemeden anında
// geri bildirim); asıl/tek yetkili kapı YİNE sunucudadır.
const RESCHEDULE_MIN_LEAD_MS = 10 * 60 * 1000;

function toPickerDate(value: string): Date | undefined {
  if (!isValidCalendarDate(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface UnlockLotteryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lotteryId: string;
  onUnlocked: () => void;
}

export function UnlockLotteryDialog({ open, onOpenChange, orgId, lotteryId, onUnlocked }: UnlockLotteryDialogProps) {
  const { kilidiAc } = LOTTERY_METIN.cekim.kilit;
  const [reasonCode, setReasonCode] = useState<UnlockReasonCode | ''>('');
  const [note, setNote] = useState('');
  // draw-confirm-dialog.tsx İLE AYNI mutation-scope ilke: AYNI mantıksal
  // denemenin (çift tıklama/başarısız deneme sonrası tekrar) HER ZAMAN aynı
  // anahtarı taşıması gerekir — `mutationFn` İÇİNDE `crypto.randomUUID()`
  // çağırmak HER `.mutate()` tetiklemesinde YENİ bir anahtar üretirdi (kilit
  // açma BAŞARILI olduysa ama yanıt kaybolduysa, "tekrar dene" YENİ anahtarla
  // sunucuda İKİNCİ bir `unlock_count++` tetiklerdi — idempotency'nin TEK
  // amacı budur, bu yüzden ref burada ZORUNLU).
  const idempotencyKeyRef = useRef<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      return unlockLottery(orgId, lotteryId, idempotencyKeyRef.current, reasonCode as UnlockReasonCode, note.trim());
    },
    onSuccess: () => {
      idempotencyKeyRef.current = null;
      toast.success(kilidiAc.basarili);
      setReasonCode('');
      setNote('');
      onUnlocked();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          idempotencyKeyRef.current = null;
          setReasonCode('');
          setNote('');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kilidiAc.baslik}</DialogTitle>
          <DialogDescription>{kilidiAc.uyari}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kura-kilidi-ac-gerekce">{kilidiAc.gerekce.etiket}</Label>
            <Select value={reasonCode} onValueChange={(v) => setReasonCode(v as UnlockReasonCode)}>
              <SelectTrigger id="kura-kilidi-ac-gerekce" aria-label={kilidiAc.gerekce.etiket}>
                <SelectValue placeholder={kilidiAc.gerekce.etiket} />
              </SelectTrigger>
              <SelectContent>
                {UNLOCK_REASON_CODES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {kilidiAc.gerekceSecenekleri[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kura-kilidi-ac-not">{kilidiAc.not.etiket}</Label>
            <Textarea id="kura-kilidi-ac-not" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          <Button
            variant="danger"
            disabled={reasonCode === ''}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {kilidiAc.onayla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface RescheduleLotteryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lotteryId: string;
  onRescheduled: () => void;
}

export function RescheduleLotteryDialog({ open, onOpenChange, orgId, lotteryId, onRescheduled }: RescheduleLotteryDialogProps) {
  const { ertele } = LOTTERY_METIN.cekim.kilit;
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reasonCode, setReasonCode] = useState<RescheduleReasonCode | ''>('');
  const [note, setNote] = useState('');
  // UnlockLotteryDialog İLE AYNI gerekçe (dosya başı yorumu) — persisted ref.
  const idempotencyKeyRef = useRef<string | null>(null);

  const ceremonyAt = ceremonyToIso(date, time);
  const araligiGecerliMi = ceremonyAt !== null && new Date(ceremonyAt).getTime() > Date.now() + RESCHEDULE_MIN_LEAD_MS;
  // Boş TARİH/SAAT'te uyarı YOK (henüz doldurulmadı) — yalnız TAMAMLANMIŞ
  // ama ÇOK YAKIN bir seçimde gösterilir.
  const araligiUyarisiGoster = ceremonyAt !== null && !araligiGecerliMi;

  const mutation = useMutation({
    mutationFn: () => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      return rescheduleLottery(
        orgId,
        lotteryId,
        idempotencyKeyRef.current,
        ceremonyAt as string,
        reasonCode as RescheduleReasonCode,
        note.trim(),
      );
    },
    onSuccess: () => {
      idempotencyKeyRef.current = null;
      toast.success(ertele.basarili);
      setDate('');
      setTime('');
      setReasonCode('');
      setNote('');
      onRescheduled();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          idempotencyKeyRef.current = null;
          setDate('');
          setTime('');
          setReasonCode('');
          setNote('');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ertele.baslik}</DialogTitle>
          <DialogDescription>{ertele.aciklama}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kura-ertele-tarih">{ertele.yeniTarih.etiket}</Label>
              <DatePicker
                id="kura-ertele-tarih"
                value={toPickerDate(date)}
                onChange={(d) => setDate(d ? toFormDate(d) : '')}
                disabled={(d) => {
                  const gunBasi = new Date();
                  gunBasi.setHours(0, 0, 0, 0);
                  return d.getTime() < gunBasi.getTime();
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kura-ertele-saat">{ertele.yeniSaat.etiket}</Label>
              <Input id="kura-ertele-saat" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          {araligiUyarisiGoster ? (
            <p className="text-caption font-semibold text-semantic-danger">{ertele.araligiGecersiz}</p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kura-ertele-gerekce">{ertele.gerekce.etiket}</Label>
            <Select value={reasonCode} onValueChange={(v) => setReasonCode(v as RescheduleReasonCode)}>
              <SelectTrigger id="kura-ertele-gerekce" aria-label={ertele.gerekce.etiket}>
                <SelectValue placeholder={ertele.gerekce.etiket} />
              </SelectTrigger>
              <SelectContent>
                {RESCHEDULE_REASON_CODES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {ertele.gerekceSecenekleri[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kura-ertele-not">{ertele.not.etiket}</Label>
            <Textarea id="kura-ertele-not" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          <Button
            variant="primary"
            disabled={reasonCode === '' || !araligiGecerliMi}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {ertele.onayla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
