import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { formatTutar, paymentSchema, PAYMENT_METHODS, type PaymentInput } from '@shared/fees';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '../../../components/ui/sheet';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { DatePicker } from '../../../components/ui/date-picker';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { feeKeys, invoiceKalan, recordPayment, type InvoiceFilters, type InvoiceRow } from '../api';
import { FEES_METIN, mapFeeError } from '../messages';

// features/fees/components/payment-sheet.tsx — Görev 9: "Tahsilat Gir" Sheet'i.
// attendance-detail-sheet.tsx'teki AYNI null-güvenli `invoice` prop kalıbı
// (sayfa `paymentTarget: InvoiceRow | null` state'ini `invoice`'a geçirir,
// `open={paymentTarget !== null}`) — TEK fark: burada RHF + zodResolver
// (paymentSchema) kullanılır (attendance'ın serbest useState alanlarının
// AKSİNE, brief AYNEN "paymentSchema" adını anıyor — Tutar/Tarih/Not için
// satır-içi doğrulama mesajları gerekir). routes/fees/index.tsx bu bileşeni
// `key={paymentTarget?.id ?? 'closed'}` İLE render eder (fee-plan-dialog.tsx'teki
// AYNI key-remount dersi: RHF defaultValues yalnız mount anında okunur) —
// AYNI faturaya (aynı key) tekrar açılışta ise `onOpenChange(false)` anında
// elle `form.reset(...)` yapılır (fee-plan-dialog'un AYNI ikili güvencesi).
//
// DatePicker `disableFuture` ALMAZ (brief AYNEN "disableFuture DEĞİL — +1
// gün") — paidAt'in yarına kadar (dahil) izinli olması SADECE paymentSchema'nın
// zod .refine'ıyla (isBeyondTomorrow) denetlenir, DatePicker günü KAPATMAZ.
export interface PaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  filters: InvoiceFilters;
  invoice: InvoiceRow | null;
}

function bosDegerler(invoice: InvoiceRow | null): PaymentInput {
  return {
    invoiceId: invoice?.id ?? '',
    // fee-plan-dialog.tsx'teki amount alanının AYNI 'boş→coerce' kaçış yolu.
    amount: '' as unknown as number,
    paidAt: '',
    method: 'cash',
    note: null,
    receivedByName: null,
  };
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function PaymentSheet({ open, onOpenChange, orgId, filters, invoice }: PaymentSheetProps) {
  const queryClient = useQueryClient();
  const baslangicDegerleri = bosDegerler(invoice);
  const form = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema) as Resolver<PaymentInput>,
    defaultValues: baslangicDegerleri,
  });

  const mutation = useMutation({
    mutationFn: (values: PaymentInput) => recordPayment(orgId, values),
    onSuccess: (status) => {
      toast.success(FEES_METIN.faturalar.tahsilat.basarili(status));
      void queryClient.invalidateQueries({ queryKey: feeKeys.invoices(orgId, filters, null) });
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

  const { alanlar, yontemSecenekleri } = FEES_METIN.faturalar.tahsilat;
  const { ozet } = FEES_METIN.faturalar;
  const kalan = invoice ? invoiceKalan(invoice) : 0;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset(baslangicDegerleri);
        onOpenChange(next);
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{FEES_METIN.faturalar.tahsilat.baslik}</SheetTitle>
        </SheetHeader>
        {invoice ? (
          <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-6 flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-natural-border-subtle p-3">
              <div className="flex flex-col gap-1">
                <span className="text-caption text-natural-text-muted">{ozet.toplam}</span>
                <span className="text-body font-semibold text-natural-text">{formatTutar(invoice.amount)}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-caption text-natural-text-muted">{ozet.odenen}</span>
                <span className="text-body font-semibold text-natural-text">{formatTutar(invoice.paidTotal)}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-caption text-natural-text-muted">{ozet.kalan}</span>
                <span className="text-body font-semibold text-natural-text">{formatTutar(kalan)}</span>
              </div>
            </div>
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
            <FormField control={form.control} name="paidAt" label={alanlar.paidAt.etiket} required>
              {(field, meta) => (
                <DatePicker
                  ref={field.ref}
                  id={meta.id}
                  value={toPickerDate(field.value)}
                  onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                  onBlur={field.onBlur}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <FormField control={form.control} name="method" label={alanlar.method.etiket} required>
              {(field, meta) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {yontemSecenekleri[method]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField
              control={form.control}
              name="receivedByName"
              label={alanlar.receivedByName.etiket}
              description={alanlar.receivedByName.aciklama}
            >
              {(field, meta) => (
                <Input
                  {...field}
                  value={field.value ?? ''}
                  id={meta.id}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                  maxLength={120}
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
                  maxLength={500}
                />
              )}
            </FormField>
            <SheetFooter>
              <Button type="submit" loading={mutation.isPending}>
                {FEES_METIN.faturalar.tahsilat.kaydet}
              </Button>
            </SheetFooter>
          </form>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
