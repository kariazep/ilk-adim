import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { feePlanSchema, FEE_PERIODS, type FeePlanInput } from '@shared/fees';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { feeKeys, saveFeePlan } from '../api';
import { FEES_METIN, mapFeeError } from '../messages';

// features/fees/components/fee-plan-dialog.tsx — Görev 8: "Plan Ekle"/
// "Düzenle" dialogu. class-form-dialog.tsx'teki AYNI kontrollü kalıp
// (`open`/`onOpenChange` sayfadan gelir) — TEK farkı: classes/detail.tsx'te
// dialog HER ZAMAN tek bir kaydın (route'un classId'si) düzenlemesine
// hizmet ederken, burada TEK bir dialog örneği /fees/plans listesindeki
// FARKLI planlar arasında yeniden kullanılır (routes/fees/plans.tsx `key`
// prop'uyla düzenleme hedefine göre bu bileşeni REMOUNT eder — RHF
// `defaultValues`'ı yalnız mount anında okur, prop değişince kendiliğinden
// resetlemez; `key` bu köprüyü kapatır).
export interface FeePlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  // Verilirse düzenleme modu — bu planın id'si.
  feePlanId?: string;
  // Düzenleme modunda mevcut değerler (routes/fees/plans.tsx plan satırından türetir).
  defaultValues?: FeePlanInput;
}

// amount 'a: boş metin → sayı 0'a coerce edilir (Number('') === 0), bu da
// feePlanSchema'nın .positive() kısıtını KENDİ Türkçe mesajıyla ("Tutar
// sıfırdan büyük olmalı") tetikler — class-form-dialog.tsx'teki capacity
// alanının 'boş→undefined' tuzağından FARKLI: amount OPSİYONEL DEĞİL
// (feePlanSchema'da .optional() yok), bu yüzden aynı kaçış yolu burada
// KULLANILAMAZ; onun yerine ham metin `unknown` köprüsüyle number alanına
// yazılır (submit anında zod coerce çevirir/doğrular).
function bosDegerler(): FeePlanInput {
  return {
    name: '',
    amount: '' as unknown as number,
    period: 'monthly',
    academicYear: '',
    isActive: true,
  };
}

export function FeePlanDialog({ open, onOpenChange, orgId, feePlanId, defaultValues }: FeePlanDialogProps) {
  const queryClient = useQueryClient();
  const baslangicDegerleri = defaultValues ?? bosDegerler();
  const form = useForm<FeePlanInput>({
    resolver: zodResolver(feePlanSchema) as Resolver<FeePlanInput>,
    defaultValues: baslangicDegerleri,
  });

  const mutation = useMutation({
    mutationFn: (values: FeePlanInput) => saveFeePlan(orgId, { ...values, feePlanId: feePlanId ?? null }),
    onSuccess: () => {
      toast.success(feePlanId ? FEES_METIN.planlar.form.basariliGuncelle : FEES_METIN.planlar.form.basariliOlustur);
      void queryClient.invalidateQueries({ queryKey: feeKeys.plans(orgId) });
      form.reset(baslangicDegerleri);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapFeeError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  const { alanlar, donemSecenekleri } = FEES_METIN.planlar.form;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset(baslangicDegerleri);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {feePlanId ? FEES_METIN.planlar.form.baslikDuzenle : FEES_METIN.planlar.form.baslikYeni}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <FormField control={form.control} name="name" label={alanlar.name.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="amount" label={alanlar.amount.etiket} required>
            {(field, meta) => (
              <Input
                id={meta.id}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value === undefined ? '' : field.value}
                onChange={(e) => field.onChange(e.target.value as unknown as number)}
                inputMode="decimal"
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="period" label={alanlar.period.etiket} required>
            {(field, meta) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id={meta.id}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEE_PERIODS.map((period) => (
                    <SelectItem key={period} value={period}>
                      {donemSecenekleri[period]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField control={form.control} name="academicYear" label={alanlar.academicYear.etiket}>
            {(field, meta) => (
              <Input
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="isActive" label={alanlar.isActive.etiket}>
            {(field, meta) => (
              <Switch
                id={meta.id}
                aria-describedby={meta.describedBy}
                error={meta.invalid}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {FEES_METIN.planlar.form.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
