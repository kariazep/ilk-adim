import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  lotteryKeys,
  saveClassRequest,
  fetchClassRequests,
  fetchPendingApplicationsBrief,
  fetchApplicationsByIds,
  CLASS_REQUEST_KINDS,
  CLASS_REQUEST_SOURCES,
  type ClassRequestKind,
  type ClassRequestSource,
} from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/sinif-talebi-dialog.tsx — G41 Görev 14 (§6.1).
// save_class_request RPC'sinin upsert/delete aksiyonlarını taşır. `source`
// KONTROLÖR EKİ AYNEN: personel ekranından varsayılan 'okul', "Veli talebi"
// radio seçilirse 'veli' — RPC'ye HER ZAMAN açıkça gönderilir (RPC'nin kendi
// 'veli' varsayılanına ASLA güvenilmez, saveClassRequest zaten `source`u
// zorunlu tutuyor — api.ts).
export interface SinifTalebiDialogApplication {
  id: string;
  childFirstName: string;
  childLastName: string;
  period: string;
}

export interface SinifTalebiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  application: SinifTalebiDialogApplication;
}

interface YeniTalepForm {
  otherApplicationId: string;
  kind: ClassRequestKind;
  source: ClassRequestSource;
  note: string;
}

function bosForm(): YeniTalepForm {
  return { otherApplicationId: '', kind: 'ayni', source: 'okul', note: '' };
}

export function SinifTalebiDialog({ open, onOpenChange, orgId, application }: SinifTalebiDialogProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<YeniTalepForm>(bosForm());

  const requestsQuery = useQuery({
    queryKey: lotteryKeys.classRequests(orgId, application.id),
    queryFn: () => fetchClassRequests(orgId, application.id),
    enabled: open,
  });

  const candidatesQuery = useQuery({
    queryKey: lotteryKeys.periodApplicationsBrief(orgId, application.period),
    queryFn: () => fetchPendingApplicationsBrief(orgId, application.period),
    enabled: open,
  });

  const counterpartIds = (requestsQuery.data ?? []).map((row) =>
    row.applicationId === application.id ? row.otherApplicationId : row.applicationId,
  );
  const namesQuery = useQuery({
    queryKey: [...lotteryKeys.classRequests(orgId, application.id), 'names', counterpartIds] as const,
    queryFn: () => fetchApplicationsByIds(orgId, counterpartIds),
    enabled: open && counterpartIds.length > 0,
  });
  const nameById = new Map((namesQuery.data ?? []).map((row) => [row.id, `${row.childFirstName} ${row.childLastName}`]));
  // Düzeltme turu 1 (B5) — isim çözülemezse (namesQuery henüz/hiç yüklenmedi)
  // HAM UUID artık GÖSTERİLMEZ, nötr yer tutucu ('—') kullanılır; ayrıca
  // isimlerin YÜKLENEMEDİĞİ durum aşağıda AYRI bir uyarı satırıyla belirtilir.
  const isimGoster = (id: string) => nameById.get(id) ?? LOTTERY_METIN.sinifTalebi.isimBilinmiyor;

  const adaylar = (candidatesQuery.data ?? []).filter((row) => row.id !== application.id);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: lotteryKeys.classRequests(orgId, application.id) });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      saveClassRequest(orgId, {
        action: 'upsert',
        applicationId: application.id,
        otherApplicationId: form.otherApplicationId,
        kind: form.kind,
        source: form.source,
        note: form.note,
      }),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.sinifTalebi.basarili);
      setForm(bosForm());
      invalidate();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (otherApplicationId: string) =>
      saveClassRequest(orgId, {
        action: 'delete',
        applicationId: application.id,
        otherApplicationId,
        source: 'okul',
      }),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.sinifTalebi.silBasarili);
      invalidate();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  const adSoyad = `${application.childFirstName} ${application.childLastName}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setForm(bosForm());
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{LOTTERY_METIN.sinifTalebi.baslikTuru(adSoyad)}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            <h2 className="text-subtitle font-semibold text-natural-text">{LOTTERY_METIN.sinifTalebi.yeniBaslik}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sinif-talebi-karsi">{LOTTERY_METIN.sinifTalebi.karsiBasvuru.etiket}</Label>
              {adaylar.length === 0 ? (
                <p className="text-caption text-natural-text-muted">{LOTTERY_METIN.sinifTalebi.karsiBasvuruBos}</p>
              ) : (
                <Select value={form.otherApplicationId} onValueChange={(value) => setForm((prev) => ({ ...prev, otherApplicationId: value }))}>
                  <SelectTrigger id="sinif-talebi-karsi">
                    <SelectValue placeholder={LOTTERY_METIN.sinifTalebi.karsiBasvuruSecPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {adaylar.map((row) => (
                      <SelectItem key={row.id} value={row.id}>
                        {row.childFirstName} {row.childLastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{LOTTERY_METIN.sinifTalebi.kind.etiket}</Label>
              <RadioGroup
                value={form.kind}
                onValueChange={(value) => setForm((prev) => ({ ...prev, kind: value as ClassRequestKind }))}
                className="flex flex-row gap-4"
              >
                {CLASS_REQUEST_KINDS.map((kind) => {
                  const radioId = `sinif-talebi-kind-${kind}`;
                  return (
                    <div key={kind} className="flex items-center gap-2">
                      <RadioGroupItem id={radioId} value={kind} />
                      <Label htmlFor={radioId} className="font-normal">
                        {LOTTERY_METIN.sinifTalebi.kindSecenekleri[kind]}
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{LOTTERY_METIN.sinifTalebi.kaynak.etiket}</Label>
              <RadioGroup
                value={form.source}
                onValueChange={(value) => setForm((prev) => ({ ...prev, source: value as ClassRequestSource }))}
                className="flex flex-row gap-4"
              >
                {CLASS_REQUEST_SOURCES.map((source) => {
                  const radioId = `sinif-talebi-kaynak-${source}`;
                  return (
                    <div key={source} className="flex items-center gap-2">
                      <RadioGroupItem id={radioId} value={source} />
                      <Label htmlFor={radioId} className="font-normal">
                        {LOTTERY_METIN.sinifTalebi.kaynakSecenekleri[source]}
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sinif-talebi-not">{LOTTERY_METIN.sinifTalebi.note.etiket}</Label>
              <Textarea
                id="sinif-talebi-not"
                value={form.note}
                onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              />
            </div>

            <Button
              type="button"
              className="self-start"
              disabled={!form.otherApplicationId}
              loading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {LOTTERY_METIN.sinifTalebi.kaydet}
            </Button>
          </div>

          <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-3">
            <h2 className="text-subtitle font-semibold text-natural-text">{LOTTERY_METIN.sinifTalebi.mevcutBaslik}</h2>
            {requestsQuery.isPending ? (
              <Skeleton className="h-16 w-full" />
            ) : requestsQuery.isError ? (
              // Düzeltme turu 1 (B5) — ÖNCEDEN hata dalı YOKTU: fetch
              // başarısız olduğunda liste SESSİZCE "henüz talep yok" gibi
              // görünüyordu (`(requestsQuery.data ?? []).length === 0`).
              <EmptyState
                title={LOTTERY_METIN.sinifTalebi.hataBaslik}
                description={LOTTERY_METIN.hata.aciklama}
                action={
                  <Button variant="secondary" onClick={() => void requestsQuery.refetch()}>
                    {LOTTERY_METIN.hata.tekrarDene}
                  </Button>
                }
              />
            ) : (requestsQuery.data ?? []).length === 0 ? (
              <p className="text-caption text-natural-text-muted">{LOTTERY_METIN.sinifTalebi.bos}</p>
            ) : (
              <>
                {namesQuery.isError ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-semantic-warning-border bg-semantic-warning-bg px-3 py-2 text-caption text-semantic-warning">
                    <span>{LOTTERY_METIN.sinifTalebi.isimlerYuklenemedi}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void namesQuery.refetch()}>
                      {LOTTERY_METIN.hata.tekrarDene}
                    </Button>
                  </div>
                ) : null}
                <ul className="flex flex-col gap-2">
                  {(requestsQuery.data ?? []).map((row) => {
                    const otherId = row.applicationId === application.id ? row.otherApplicationId : row.applicationId;
                    return (
                      <li
                        key={row.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-natural-border-subtle px-3 py-2"
                      >
                        <div className="flex flex-col">
                          <span className="text-body text-natural-text">{isimGoster(otherId)}</span>
                          <span className="text-caption text-natural-text-muted">
                            {LOTTERY_METIN.sinifTalebi.kindSecenekleri[row.kind]} · {LOTTERY_METIN.sinifTalebi.kaynakSecenekleri[row.source]}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          loading={deleteMutation.isPending && deleteMutation.variables === otherId}
                          onClick={() => deleteMutation.mutate(otherId)}
                        >
                          {LOTTERY_METIN.sinifTalebi.sil}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
