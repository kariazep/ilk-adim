import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Switch } from '../../../components/ui/switch';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  lotteryKeys,
  saveFamilyGroup,
  fetchFamilyGroup,
  fetchPendingApplicationsBrief,
  CLASS_PREFERENCES,
  type ClassPreferenceValue,
} from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/aile-grubu-dialog.tsx — G41 Görev 14 (§6.1).
// save_family_group RPC'sinin BEŞ aksiyonunu (create/join/leave/update/
// delete) TEK dialogda toplar. Satır aksiyonundan (routes/lottery/
// applications.tsx) açılır — application-form-dialog.tsx'in AKSİNE bu
// dialog KENDİ verisini KENDİ sorgular (RHF/zod formu DEĞİL, çoğu alan
// tekil aksiyon-butonlarıyla kaydedilir).
//
// `localGroupId` — application prop'unun familyGroupId'si create/join/leave/
// delete sonrası PARENT yeniden render edip yeni applicationRow gelene kadar
// ESKİ kalır (TanStack invalidate ASENKRON); bu yüzden dialog KENDİ yerel
// durumunu tutar ve mutasyon başarılarında AÇIKÇA günceller — kullanıcı
// dialogu kapatmadan "oluştur → hemen üye ekle" akışını KESİNTİSİZ yaşar.
export interface AileGrubuDialogApplication {
  id: string;
  childFirstName: string;
  childLastName: string;
  familyGroupId: string | null;
}

export interface AileGrubuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  period: string;
  application: AileGrubuDialogApplication;
}

export function AileGrubuDialog({ open, onOpenChange, orgId, period, application }: AileGrubuDialogProps) {
  const queryClient = useQueryClient();
  const [localGroupId, setLocalGroupId] = useState<string | null>(application.familyGroupId);
  const [silOnayAcik, setSilOnayAcik] = useState(false);
  const [eklenecekId, setEklenecekId] = useState('');

  // Dialog HER açılışta (yeni bir başvuru hedeflenmiş olabilir) prop'un
  // GÜNCEL değerine senkronlanır — `key`'siz remount kullanmayan tek dialog
  // BU (row aksiyonu her satırda AYNI dialog örneğini yeniden açar).
  useEffect(() => {
    if (open) setLocalGroupId(application.familyGroupId);
  }, [open, application.id, application.familyGroupId]);

  const groupQuery = useQuery({
    queryKey: lotteryKeys.familyGroup(orgId, localGroupId ?? 'yok'),
    queryFn: () => fetchFamilyGroup(orgId, localGroupId as string),
    enabled: open && localGroupId !== null,
  });

  const candidatesQuery = useQuery({
    queryKey: lotteryKeys.periodApplicationsBrief(orgId, period),
    queryFn: () => fetchPendingApplicationsBrief(orgId, period),
    enabled: open && localGroupId !== null,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: lotteryKeys.applicationsAll(orgId) });
    if (localGroupId) void queryClient.invalidateQueries({ queryKey: lotteryKeys.familyGroup(orgId, localGroupId) });
  };

  const createMutation = useMutation({
    mutationFn: () => saveFamilyGroup(orgId, { action: 'create', applicationId: application.id }),
    onSuccess: (groupId) => {
      setLocalGroupId(groupId);
      toast.success(LOTTERY_METIN.aileGrubu.yok.basarili);
      invalidateAll();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const joinMutation = useMutation({
    mutationFn: (applicationId: string) =>
      saveFamilyGroup(orgId, { action: 'join', applicationId, familyGroupId: localGroupId as string }),
    onSuccess: () => {
      setEklenecekId('');
      toast.success(LOTTERY_METIN.aileGrubu.ekle.basarili);
      invalidateAll();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const leaveMutation = useMutation({
    mutationFn: (applicationId: string) => saveFamilyGroup(orgId, { action: 'leave', applicationId }),
    onSuccess: (_result, applicationId) => {
      toast.success(LOTTERY_METIN.aileGrubu.grup.ayrilBasarili);
      // Kendi başvurusu ayrıldıysa dialog "yok" durumuna düşer.
      if (applicationId === application.id) setLocalGroupId(null);
      invalidateAll();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => saveFamilyGroup(orgId, { action: 'delete', familyGroupId: localGroupId as string }),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.aileGrubu.grup.silBasarili);
      setSilOnayAcik(false);
      setLocalGroupId(null);
      invalidateAll();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const [ayarlar, setAyarlar] = useState<{ drawTogether: boolean; classPreference: ClassPreferenceValue; note: string }>({
    drawTogether: true,
    classPreference: 'ayni',
    note: '',
  });
  useEffect(() => {
    if (groupQuery.data) {
      setAyarlar({
        drawTogether: groupQuery.data.drawTogether,
        classPreference: groupQuery.data.classPreference,
        note: groupQuery.data.note ?? '',
      });
    }
  }, [groupQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      saveFamilyGroup(orgId, {
        action: 'update',
        familyGroupId: localGroupId as string,
        drawTogether: ayarlar.drawTogether,
        classPreference: ayarlar.classPreference,
        note: ayarlar.note,
      }),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.aileGrubu.grup.kaydedildi);
      invalidateAll();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const adSoyad = `${application.childFirstName} ${application.childLastName}`;
  const memberIds = new Set((groupQuery.data?.members ?? []).map((m) => m.applicationId));
  const adaylar = (candidatesQuery.data ?? []).filter((row) => row.familyGroupId === null && !memberIds.has(row.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{LOTTERY_METIN.aileGrubu.baslikTuru(adSoyad)}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-xl border border-semantic-info-border bg-semantic-info-bg p-3 text-semantic-info-text">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            <p className="text-caption">{LOTTERY_METIN.aileGrubu.kaderBaglamaNotu}</p>
          </div>

          {localGroupId === null ? (
            <EmptyState
              title={LOTTERY_METIN.aileGrubu.yok.baslik}
              description={LOTTERY_METIN.aileGrubu.yok.aciklama}
              action={
                <Button onClick={() => createMutation.mutate()} loading={createMutation.isPending}>
                  {LOTTERY_METIN.aileGrubu.yok.olustur}
                </Button>
              }
            />
          ) : groupQuery.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : groupQuery.isError ? (
            // Düzeltme turu 1 (B3) — ÖNCEDEN hata dalı YOKTU: fetch
            // BAŞARISIZ olsa bile akış sessizce settings-form dalına
            // düşüyordu; `ayarlar` state'i (hâlâ CLIENT VARSAYILANLARI —
            // drawTogether:true/'ayni'/'') "Kaydet"e basılırsa GERÇEK grup
            // ayarlarının ÜZERİNE YAZIYORDU. Artık ayrı bir hata durumu +
            // "Kaydet" (aşağıda) `!groupQuery.data` iken KAPALI.
            <EmptyState
              title={LOTTERY_METIN.aileGrubu.grup.hataBaslik}
              description={LOTTERY_METIN.hata.aciklama}
              action={
                <Button variant="secondary" onClick={() => void groupQuery.refetch()}>
                  {LOTTERY_METIN.hata.tekrarDene}
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label>{LOTTERY_METIN.aileGrubu.grup.uyelerBaslik}</Label>
                <ul className="flex flex-col gap-2">
                  {(groupQuery.data?.members ?? []).map((member) => (
                    <li
                      key={member.applicationId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-natural-border-subtle px-3 py-2"
                    >
                      <span className="text-body text-natural-text">
                        {member.childFirstName} {member.childLastName}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        loading={leaveMutation.isPending && leaveMutation.variables === member.applicationId}
                        onClick={() => leaveMutation.mutate(member.applicationId)}
                      >
                        {LOTTERY_METIN.aileGrubu.grup.ayril}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="aile-grubu-birlikte">{LOTTERY_METIN.aileGrubu.grup.ayarlar.drawTogether.etiket}</Label>
                  <Switch
                    id="aile-grubu-birlikte"
                    checked={ayarlar.drawTogether}
                    onCheckedChange={(checked) => setAyarlar((prev) => ({ ...prev, drawTogether: checked }))}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>{LOTTERY_METIN.aileGrubu.grup.ayarlar.classPreference.etiket}</Label>
                  <RadioGroup
                    value={ayarlar.classPreference}
                    onValueChange={(value) => setAyarlar((prev) => ({ ...prev, classPreference: value as ClassPreferenceValue }))}
                    className="flex flex-row flex-wrap gap-4"
                  >
                    {CLASS_PREFERENCES.map((secenek) => {
                      const radioId = `aile-grubu-tercih-${secenek}`;
                      return (
                        <div key={secenek} className="flex items-center gap-2">
                          <RadioGroupItem id={radioId} value={secenek} />
                          <Label htmlFor={radioId} className="font-normal">
                            {LOTTERY_METIN.aileGrubu.grup.classPreferenceSecenekleri[secenek]}
                          </Label>
                        </div>
                      );
                    })}
                  </RadioGroup>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="aile-grubu-not">{LOTTERY_METIN.aileGrubu.grup.ayarlar.note.etiket}</Label>
                  <Textarea
                    id="aile-grubu-not"
                    value={ayarlar.note}
                    onChange={(e) => setAyarlar((prev) => ({ ...prev, note: e.target.value }))}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Button type="button" variant="dangerSecondary" onClick={() => setSilOnayAcik(true)}>
                    {LOTTERY_METIN.aileGrubu.grup.sil}
                  </Button>
                  {/* Düzeltme turu 1 (B3) — `!groupQuery.data` iken (teorik
                      olarak bu JSX dalına yalnız data VARKEN girilir, ama
                      bu ikinci bir savunma katmanı — ör. bir gelecekteki
                      refactor error/pending dallarını yeniden düzenlerse bile
                      "varsayılanların üzerine yaz" riski derleyici düzeyinde
                      kapalı kalır) Kaydet DEVRE DIŞI. */}
                  <Button
                    type="button"
                    disabled={!groupQuery.data}
                    loading={updateMutation.isPending}
                    onClick={() => updateMutation.mutate()}
                  >
                    {LOTTERY_METIN.aileGrubu.grup.kaydet}
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-3">
                <Label htmlFor="aile-grubu-ekle-sec">{LOTTERY_METIN.aileGrubu.ekle.baslik}</Label>
                {adaylar.length === 0 ? (
                  <p className="text-caption text-natural-text-muted">{LOTTERY_METIN.aileGrubu.ekle.bos}</p>
                ) : (
                  <div className="flex items-center gap-2">
                    <Select value={eklenecekId} onValueChange={setEklenecekId}>
                      <SelectTrigger id="aile-grubu-ekle-sec" className="flex-1">
                        <SelectValue placeholder={LOTTERY_METIN.aileGrubu.ekle.secPlaceholder} />
                      </SelectTrigger>
                      <SelectContent>
                        {adaylar.map((row) => (
                          <SelectItem key={row.id} value={row.id}>
                            {row.childFirstName} {row.childLastName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      disabled={!eklenecekId}
                      loading={joinMutation.isPending}
                      onClick={() => joinMutation.mutate(eklenecekId)}
                    >
                      {LOTTERY_METIN.aileGrubu.ekle.ekle}
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>

      <ConfirmDialog
        open={silOnayAcik}
        onOpenChange={setSilOnayAcik}
        title={LOTTERY_METIN.aileGrubu.grup.silOnay.baslik}
        description={LOTTERY_METIN.aileGrubu.grup.silOnay.aciklama}
        confirmLabel={LOTTERY_METIN.aileGrubu.grup.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Dialog>
  );
}
