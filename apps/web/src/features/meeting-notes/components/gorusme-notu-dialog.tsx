import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  GORUSME_KANALLARI,
  GORUSME_OZET_EN_FAZLA,
  gorusmeNotuSchema,
  type GorusmeNotuInput,
} from '@shared/meeting-notes';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { DatePicker } from '../../../components/ui/date-picker';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Skeleton } from '../../../components/ui/skeleton';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import { fetchChildrenPage } from '../../children/api';
import { meetingNoteKeys, saveGorusmeNotu, type GorusmeNotuRow } from '../api';
import { GORUSME_METIN, KANAL_ETIKETI, mapGorusmeError } from '../messages';

// features/meeting-notes/components/gorusme-notu-dialog.tsx — Y4-2: "Görüşme Notu Ekle" ve
// düzenleme penceresi. Yeni notta çocuk, okulun çocuk listesinde aranarak seçilir
// (children/api.ts `fetchChildrenPage`, 300 ms gecikmeli arama — cocuk-bagla-dialog.tsx kalıbı);
// düzenlemede çocuk sabittir. Pencere her açılışta yeniden kurulur (rota `key` verir), bu yüzden
// form ve arama durumu bir önceki açılıştan sızmaz.
const ARAMA_GECIKME_MS = 300;
const ISO_GUN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_GUN.test(value)) return undefined;
  const [yil, ay, gun] = value.split('-').map(Number);
  return new Date(yil, ay - 1, gun);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface GorusmeNotuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  /** Verilirse düzenleme kipi. */
  duzenlenen: GorusmeNotuRow | null;
  /** İstanbul takvim günü ('YYYY-AA-GG'); yeni notun varsayılan tarihi. */
  bugunIso: string;
}

export function GorusmeNotuDialog({ open, onOpenChange, orgId, duzenlenen, bugunIso }: GorusmeNotuDialogProps) {
  const queryClient = useQueryClient();
  const { form: metin } = GORUSME_METIN;

  const [aranan, setAranan] = useState('');
  const [gecikmeliAranan, setGecikmeliAranan] = useState('');
  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeliAranan(aranan.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [aranan]);

  const cocukSorgu = useQuery({
    queryKey: [...meetingNoteKeys.all(orgId), 'cocuk-ara', gecikmeliAranan],
    queryFn: () => fetchChildrenPage(orgId, { search: gecikmeliAranan, classId: null, status: null }, null),
    enabled: open && duzenlenen === null,
  });

  const form = useForm<GorusmeNotuInput>({
    resolver: zodResolver(gorusmeNotuSchema) as Resolver<GorusmeNotuInput>,
    defaultValues: duzenlenen
      ? {
          childId: duzenlenen.childId,
          meetingDate: duzenlenen.meetingDate,
          channel: duzenlenen.channel,
          summary: duzenlenen.summary,
          followUpDate: duzenlenen.followUpDate ?? '',
        }
      : { childId: '', meetingDate: bugunIso, channel: 'telefon', summary: '', followUpDate: '' },
  });

  const kaydet = useMutation({
    mutationFn: (values: GorusmeNotuInput) =>
      saveGorusmeNotu({
        organizationId: orgId,
        id: duzenlenen?.id,
        childId: values.childId,
        meetingDate: values.meetingDate,
        channel: values.channel,
        summary: values.summary,
        followUpDate: values.followUpDate === '' ? null : values.followUpDate,
        followUpDone: Boolean(duzenlenen?.followUpDoneAt),
      }),
    onSuccess: () => {
      toast.success(GORUSME_METIN.basari.kaydedildi);
      void queryClient.invalidateQueries({ queryKey: meetingNoteKeys.list(orgId) });
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapGorusmeError(error)),
  });

  const onSubmit = form.handleSubmit((values) => kaydet.mutate(values));
  const ozetUzunlugu = form.watch('summary').length;
  const cocuklar = cocukSorgu.data?.rows ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" data-testid="gorusme-notu-dialog">
        <DialogHeader>
          <DialogTitle>{duzenlenen ? metin.duzenleBaslik : metin.yeniBaslik}</DialogTitle>
          <DialogDescription>{metin.aciklama}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="flex flex-col gap-4">
            {duzenlenen ? (
              <div className="flex flex-col gap-1.5">
                <Label>{metin.cocuk}</Label>
                <p className="text-body font-semibold text-natural-text">{duzenlenen.childName}</p>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="gorusme-cocuk-ara">{metin.cocukAra}</Label>
                  <Input
                    id="gorusme-cocuk-ara"
                    type="search"
                    value={aranan}
                    onChange={(e) => setAranan(e.target.value)}
                    placeholder={metin.cocukAraYerTutucu}
                  />
                </div>
                <FormField control={form.control} name="childId" label={metin.cocuk} required>
                  {(field, meta) =>
                    cocukSorgu.isPending ? (
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-11 w-full" />
                      </div>
                    ) : cocuklar.length === 0 ? (
                      <p className="text-body text-natural-text-secondary">{metin.cocukYok}</p>
                    ) : (
                      <RadioGroup
                        id={meta.id}
                        aria-label={metin.cocuk}
                        aria-describedby={meta.describedBy}
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        className="max-h-48 gap-2 overflow-y-auto"
                      >
                        {cocuklar.map((cocuk) => (
                          <label
                            key={cocuk.id}
                            htmlFor={`gorusme-cocuk-${cocuk.id}`}
                            className="flex cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle p-2 text-body text-natural-text"
                          >
                            <RadioGroupItem id={`gorusme-cocuk-${cocuk.id}`} value={cocuk.id} error={meta.invalid} />
                            <span>
                              {cocuk.firstName} {cocuk.lastName}
                              {cocuk.className ? ` · ${cocuk.className}` : ''}
                            </span>
                          </label>
                        ))}
                      </RadioGroup>
                    )
                  }
                </FormField>
              </>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField control={form.control} name="meetingDate" label={metin.tarih} required>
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

              <FormField
                control={form.control}
                name="followUpDate"
                label={metin.takipGunu}
                description={metin.takipAciklama}
              >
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
            </div>

            <FormField control={form.control} name="channel" label={metin.kanal} required>
              {(field, meta) => (
                <RadioGroup
                  id={meta.id}
                  aria-label={metin.kanal}
                  aria-describedby={meta.describedBy}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {GORUSME_KANALLARI.map((kanal) => (
                    <label
                      key={kanal}
                      htmlFor={`gorusme-kanal-${kanal}`}
                      className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle px-3 text-body text-natural-text"
                    >
                      <RadioGroupItem id={`gorusme-kanal-${kanal}`} value={kanal} />
                      {KANAL_ETIKETI[kanal]}
                    </label>
                  ))}
                </RadioGroup>
              )}
            </FormField>

            <FormField
              control={form.control}
              name="summary"
              label={metin.ozet}
              description={metin.ozetSayac(ozetUzunlugu, GORUSME_OZET_EN_FAZLA)}
              required
            >
              {(field, meta) => (
                <Textarea {...field} id={meta.id} rows={5} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {metin.vazgec}
              </Button>
            </DialogClose>
            <Button type="submit" loading={kaydet.isPending}>
              {metin.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
