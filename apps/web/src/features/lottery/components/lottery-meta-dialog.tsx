import { useEffect, useState } from 'react';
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
import { Input } from '../../../components/ui/input';
import { toast } from '../../../components/ui/toast';
import { saveLotteryMeta, type LotteryRow, type LotteryCeremonyNotesInput } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/lottery-meta-dialog.tsx — G41 Kura v2 Görev 16
// (§3 allowlist, TK-C; KONTROLÖR EKİ task-16-brief) — kilitli/onaylı bir
// kurada `save_lottery` UPDATE'in TEK açık kapısı: commission_members +
// ceremony_notes (locked'ta serbest, approved'ta yalnız onaylayan_unvan).
// lottery-lock-panel-dialogs.tsx İLE AYNI ilke (plain useState, RHF/zod
// GEREKMEZ — küçük bir mini-form) ama Idempotency-Key TAŞIMAZ (save_lottery
// §4.6 tablosunda ZORUNLU aksiyonlar listesinde YOK).

export interface LotteryMetaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  lottery: LotteryRow;
  onSaved: () => void;
}

const MAX_COMMISSION_MEMBERS = 5;

export function LotteryMetaDialog({ open, onOpenChange, orgId, lottery, onSaved }: LotteryMetaDialogProps) {
  const { metaDuzenle } = LOTTERY_METIN.sonuclar;
  const { form: cekimForm } = LOTTERY_METIN.cekim;
  const isApproved = lottery.status === 'approved';

  const [members, setMembers] = useState<string[]>([]);
  const [kesinKayitBaslangic, setKesinKayitBaslangic] = useState('');
  const [kesinKayitBitis, setKesinKayitBitis] = useState('');
  const [yedekCagirmaBitis, setYedekCagirmaBitis] = useState('');
  const [itirazSuresiGun, setItirazSuresiGun] = useState('');
  const [onaylayanUnvan, setOnaylayanUnvan] = useState('');

  // Her açılışta (aynı bileşen örneği, results.tsx'in `metaTarget` kalıbı)
  // GÜNCEL `lottery` prop'undan yeniden doldurulur.
  useEffect(() => {
    if (!open) return;
    setMembers(lottery.commissionMembers ?? []);
    const notes = lottery.ceremonyNotes ?? {};
    setKesinKayitBaslangic(notes.kesin_kayit_baslangic ?? '');
    setKesinKayitBitis(notes.kesin_kayit_bitis ?? '');
    setYedekCagirmaBitis(notes.yedek_cagirma_bitis ?? '');
    setItirazSuresiGun(notes.itiraz_suresi_gun !== undefined ? String(notes.itiraz_suresi_gun) : '');
    setOnaylayanUnvan(notes.onaylayan_unvan ?? '');
  }, [open, lottery]);

  const mutation = useMutation({
    mutationFn: () => {
      if (isApproved) {
        const notes: LotteryCeremonyNotesInput = {};
        if (onaylayanUnvan.trim()) notes.onaylayan_unvan = onaylayanUnvan.trim();
        return saveLotteryMeta(orgId, lottery.id, Object.keys(notes).length > 0 ? { ceremonyNotes: notes } : {});
      }
      const notes: LotteryCeremonyNotesInput = {};
      if (kesinKayitBaslangic) notes.kesin_kayit_baslangic = kesinKayitBaslangic;
      if (kesinKayitBitis) notes.kesin_kayit_bitis = kesinKayitBitis;
      if (yedekCagirmaBitis) notes.yedek_cagirma_bitis = yedekCagirmaBitis;
      if (itirazSuresiGun.trim() !== '') notes.itiraz_suresi_gun = Number(itirazSuresiGun);
      if (onaylayanUnvan.trim()) notes.onaylayan_unvan = onaylayanUnvan.trim();
      return saveLotteryMeta(orgId, lottery.id, {
        commissionMembers: members.map((m) => m.trim()).filter((m) => m !== ''),
        ceremonyNotes: notes,
      });
    },
    onSuccess: () => {
      toast.success(metaDuzenle.basarili);
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{metaDuzenle.baslik}</DialogTitle>
          <DialogDescription>{isApproved ? metaDuzenle.aciklamaApproved : metaDuzenle.aciklamaLocked}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {isApproved ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kura-meta-onaylayan">{cekimForm.torenNotlari.alanlar.onaylayanUnvan.etiket}</Label>
              <Input
                id="kura-meta-onaylayan"
                value={onaylayanUnvan}
                onChange={(e) => setOnaylayanUnvan(e.target.value)}
                maxLength={120}
              />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <Label>{cekimForm.alanlar.commissionMembers.etiket}</Label>
                <p className="text-caption text-natural-text-muted">{cekimForm.alanlar.commissionMembers.aciklama}</p>
                <div className="flex flex-col gap-2">
                  {members.map((member, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={member}
                        onChange={(e) => setMembers(members.map((m, i) => (i === index ? e.target.value : m)))}
                        aria-label={`${cekimForm.alanlar.commissionMembers.etiket} ${index + 1}`}
                        maxLength={80}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setMembers(members.filter((_, i) => i !== index))}
                      >
                        {cekimForm.alanlar.commissionMembers.sil}
                      </Button>
                    </div>
                  ))}
                </div>
                {members.length < MAX_COMMISSION_MEMBERS ? (
                  <Button type="button" variant="secondary" size="sm" onClick={() => setMembers([...members, ''])}>
                    {cekimForm.alanlar.commissionMembers.ekle}
                  </Button>
                ) : null}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="kura-meta-kesin-kayit-baslangic">
                    {cekimForm.torenNotlari.alanlar.kesinKayitBaslangic.etiket}
                  </Label>
                  <Input
                    id="kura-meta-kesin-kayit-baslangic"
                    type="date"
                    value={kesinKayitBaslangic}
                    onChange={(e) => setKesinKayitBaslangic(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="kura-meta-kesin-kayit-bitis">{cekimForm.torenNotlari.alanlar.kesinKayitBitis.etiket}</Label>
                  <Input
                    id="kura-meta-kesin-kayit-bitis"
                    type="date"
                    value={kesinKayitBitis}
                    onChange={(e) => setKesinKayitBitis(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="kura-meta-yedek-cagirma-bitis">
                    {cekimForm.torenNotlari.alanlar.yedekCagirmaBitis.etiket}
                  </Label>
                  <Input
                    id="kura-meta-yedek-cagirma-bitis"
                    type="date"
                    value={yedekCagirmaBitis}
                    onChange={(e) => setYedekCagirmaBitis(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="kura-meta-itiraz-suresi">{cekimForm.torenNotlari.alanlar.itirazSuresiGun.etiket}</Label>
                  <Input
                    id="kura-meta-itiraz-suresi"
                    type="number"
                    min={0}
                    max={365}
                    value={itirazSuresiGun}
                    onChange={(e) => setItirazSuresiGun(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kura-meta-onaylayan-locked">{cekimForm.torenNotlari.alanlar.onaylayanUnvan.etiket}</Label>
                <Input
                  id="kura-meta-onaylayan-locked"
                  value={onaylayanUnvan}
                  onChange={(e) => setOnaylayanUnvan(e.target.value)}
                  maxLength={120}
                />
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {metaDuzenle.kaydet}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
