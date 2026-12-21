import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { eventFormSchema, EVENT_TYPES, type EventFormInput } from '@shared/meb-calendar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { eventKeys, olustur, guncelle, type EventRow } from '../api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS, mapEventError } from '../messages';

// features/calendar/components/etkinlik-modal.tsx — Görev 11 Adım 1: "Yeni
// Etkinlik"/"Etkinliği Düzenle" dialogu. class-form-dialog.tsx İLE AYNI RHF+
// zod kalıbı; TEK FARK: bu bileşen HEM oluşturma HEM düzenleme İÇİN sayfa
// genelinde TEK bir örnekte, FARKLI event kayıtları arasında geçiş yaparak
// yeniden kullanılır (ClassFormDialog sayfa-başına-tek-kayıt varsayımının
// AKSİNE) — bu yüzden çağıran taraf (routes/calendar/index.tsx) bu bileşeni
// `key={event?.id ?? 'yeni'}` ile mount eder: useForm'un defaultValues'ı
// yalnız İLK render'da okunduğundan (RHF sözleşmesi), farklı bir kayda
// geçildiğinde React'e YENİ bir örnek gerektiği (yeniden mount) anlatılır —
// `values` prop'uyla sürekli senkron TUTULMAZ (o yol her render'da yeni bir
// nesne referansı ürettiğinden yazarken formu SIFIRLARDI).
//
// DatePicker sözleşmesi (child-form.tsx İLE AYNI): value/onChange Date
// TABANLI, form alanı 'YYYY-AA-GG' string — dönüşüm burada.
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface EtkinlikModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  event?: EventRow | null;
}

function bosDegerler(): EventFormInput {
  return { title: '', eventDate: '', type: 'okul_etkinligi', description: '', location: '' };
}

function eventToFormValues(event: EventRow): EventFormInput {
  return {
    title: event.title,
    eventDate: event.eventDate,
    type: event.type,
    description: event.description ?? '',
    location: event.location ?? '',
  };
}

export function EtkinlikModal({ open, onOpenChange, orgId, event }: EtkinlikModalProps) {
  const queryClient = useQueryClient();
  const baslangicDegerleri = event ? eventToFormValues(event) : bosDegerler();

  const form = useForm<EventFormInput>({
    resolver: zodResolver(eventFormSchema) as Resolver<EventFormInput>,
    defaultValues: baslangicDegerleri,
  });

  const mutation = useMutation({
    mutationFn: async (values: EventFormInput): Promise<void> => {
      if (event) {
        await guncelle(orgId, event.id, values);
      } else {
        await olustur(orgId, values);
      }
    },
    onSuccess: () => {
      toast.success(event ? CALENDAR_METIN.form.basariliGuncelle : CALENDAR_METIN.form.basariliOlustur);
      void queryClient.invalidateQueries({ queryKey: eventKeys.list(orgId) });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      toast.error(mapEventError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  const { alanlar } = CALENDAR_METIN.form;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // class-form-dialog.tsx İLE AYNI kalıp — `key={event?.id ?? 'yeni'}`
        // AYNI kaydı iki kez açıp aralarında SADECE kapatırsa (submit ETMEDEN)
        // remount OLMAZ; kapanışta form BİLEREK sıfırlanır ki bir sonraki
        // açılışta yarım-yazılmış/eski değerler SIZMASIN.
        if (!next) form.reset(baslangicDegerleri);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{event ? CALENDAR_METIN.form.baslikDuzenle : CALENDAR_METIN.form.baslikYeni}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <FormField control={form.control} name="title" label={alanlar.title.etiket} required>
            {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField control={form.control} name="eventDate" label={alanlar.eventDate.etiket} required>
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

            <FormField control={form.control} name="type" label={alanlar.type.etiket} required>
              {(field, meta) => (
                <Select value={field.value} onValueChange={(value) => field.onChange(value)}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {EVENT_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>

          <FormField control={form.control} name="location" label={alanlar.location.etiket}>
            {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
          </FormField>

          <FormField control={form.control} name="description" label={alanlar.description.etiket}>
            {(field, meta) => (
              <Textarea {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>

          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {CALENDAR_METIN.form.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
