import { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { feeAdjustmentSchema, FEE_ADJUSTMENT_TURLERI, FEE_ADJUSTMENT_HESAP, type FeeAdjustmentInput } from '@shared/fees';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { feeKeys, saveFeeAdjustment, type FeeAdjustment } from '../api';
import { FEES_METIN, mapFeeError } from '../messages';
import { useCariYil } from '../../academic-year/use-cari-yil';

// features/fees/components/fee-adjustment-dialog.tsx — G89-B: "İndirim / Ek
// Kalem Ekle"/"Tanımı Düzenle" dialogu. fee-plan-dialog.tsx İLE AYNI
// kontrollü kalıp (`open`/`onOpenChange` sayfadan gelir); `tanim` verilirse
// DÜZENLEME modu (fee-adjustments-karti.tsx bu bileşeni `key={tanim?.id ??
// 'yeni'}` ile REMOUNT eder — RHF `defaultValues`'ı yalnız mount anında
// okur, class-form-dialog.tsx'teki AYNI `key` köprüsü).

// Radix Select'in SelectItem'ı boş string DEĞER KABUL ETMEZ (G66 dersi) —
// "Her yıl" seçeneği için ayrı bir sentinel, submit'te `academicYear: null`e
// çevrilir (class-form-dialog.tsx'teki SHIFT_BELIRTILMEDI kalıbının AYNISI).
const HER_YIL_SENTINEL = 'her';

export interface FeeAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  childId: string;
  // Verilirse düzenleme modu.
  tanim?: FeeAdjustment | null;
}

function bosDegerler(cariYil: string): FeeAdjustmentInput {
  return {
    tur: 'indirim',
    ad: '',
    hesap: 'yuzde',
    deger: '' as unknown as number,
    academicYear: cariYil,
    isActive: true,
    note: null,
  };
}

function tanimDegerleri(tanim: FeeAdjustment): FeeAdjustmentInput {
  return {
    tur: tanim.tur,
    ad: tanim.ad,
    hesap: tanim.hesap,
    deger: tanim.deger,
    academicYear: tanim.academicYear,
    isActive: tanim.isActive,
    note: tanim.note,
  };
}

export function FeeAdjustmentDialog({ open, onOpenChange, orgId, childId, tanim }: FeeAdjustmentDialogProps) {
  const queryClient = useQueryClient();
  const cariYil = useCariYil(orgId);
  const baslangicDegerleri = tanim ? tanimDegerleri(tanim) : bosDegerler(cariYil.yil);
  const form = useForm<FeeAdjustmentInput>({
    resolver: zodResolver(feeAdjustmentSchema) as Resolver<FeeAdjustmentInput>,
    defaultValues: baslangicDegerleri,
  });

  const tur = form.watch('tur');

  // Seçenek listesi = cari yıl + (varsa) tanımın kendi yılı, tekilleştirilip
  // artan sıraya konur. Düzeltme (G89-B-1, Opus orta bulgusu): tanım cari
  // yıldan FARKLI bir yıl taşıyorsa düzenleme modunda o yıl seçenek
  // listesinde yoktu — Radix Select değeri eşleşen SelectItem bulamayınca
  // tetikleyici BOŞ görünüyordu. HER_YIL_SENTINEL ayrı, sabit ilk sırada
  // render edilir (aşağıda).
  const academicYearOptions = Array.from(
    new Set(
      [cariYil.yil, tanim?.academicYear].filter(
        (yil): yil is string => Boolean(yil) && yil !== HER_YIL_SENTINEL,
      ),
    ),
  ).sort();

  // tur='ek_kalem' iken hesap ZORLA 'tutar' — feeAdjustmentSchema'nın
  // superRefine'ıyla AYNI kural (spec K1), UI'da baştan KİLİTLENİR (yüzde
  // seçeneği SEÇİLEMEZ hâle gelir, aşağıdaki Select disabled).
  useEffect(() => {
    if (tur === 'ek_kalem' && form.getValues('hesap') !== 'tutar') {
      form.setValue('hesap', 'tutar');
    }
  }, [tur, form]);

  const mutation = useMutation({
    mutationFn: (values: FeeAdjustmentInput) =>
      saveFeeAdjustment(orgId, childId, { ...values, feeAdjustmentId: tanim?.id ?? null }),
    onSuccess: () => {
      toast.success(tanim ? FEES_METIN.duzeltme.basariliGuncelle : FEES_METIN.duzeltme.basariliOlustur);
      void queryClient.invalidateQueries({ queryKey: feeKeys.adjustments(orgId, childId) });
      void queryClient.invalidateQueries({ queryKey: feeKeys.childFees(orgId, childId) });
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

  const { alanlar, turEtiketleri, hesapEtiketleri, herYil, kaydet, dialog } = FEES_METIN.duzeltme;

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
          <DialogTitle>{tanim ? dialog.baslikDuzenle : dialog.baslikYeni}</DialogTitle>
          <DialogDescription>{dialog.aciklama}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <FormField control={form.control} name="tur" label={alanlar.tur.etiket} required>
            {(field, meta) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEE_ADJUSTMENT_TURLERI.map((deger) => (
                    <SelectItem key={deger} value={deger}>
                      {turEtiketleri[deger]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField control={form.control} name="ad" label={alanlar.ad.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="hesap"
            label={alanlar.hesap.etiket}
            required
            description={tur === 'ek_kalem' ? dialog.hesapKilitli : undefined}
          >
            {(field, meta) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={tur === 'ek_kalem'}
              >
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEE_ADJUSTMENT_HESAP.map((deger) => (
                    <SelectItem key={deger} value={deger} disabled={tur === 'ek_kalem' && deger === 'yuzde'}>
                      {hesapEtiketleri[deger]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField control={form.control} name="deger" label={alanlar.deger.etiket} required>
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
          <FormField control={form.control} name="academicYear" label={alanlar.academicYear.etiket} required>
            {(field, meta) => (
              <Select
                value={field.value ?? HER_YIL_SENTINEL}
                onValueChange={(value) => field.onChange(value === HER_YIL_SENTINEL ? null : value)}
              >
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={HER_YIL_SENTINEL}>{herYil}</SelectItem>
                  {academicYearOptions.map((yil) => (
                    <SelectItem key={yil} value={yil}>
                      {yil}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
          <FormField control={form.control} name="note" label={alanlar.note.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
