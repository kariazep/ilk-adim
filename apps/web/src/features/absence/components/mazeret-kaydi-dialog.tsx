import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { z } from 'zod';
import { ABSENCE_DESCRIPTION_MAX, ABSENCE_REASON_TYPES, mazeretBildirSchema } from '@shared/absence';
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
import { absenceKeys, createAbsenceNotice } from '../api';
import { MAZERET_KAYIT_METIN, mapMazeretKaydiError } from '../messages';

// features/absence/components/mazeret-kaydi-dialog.tsx — Y4-3: "Mazeret Kaydı Ekle" penceresi
// (kart F1). Yönetici kaydı tek adımda onaylanır ve yoklamaya "İzinli" yazılır (iş kuralı
// `create_absence_notice` yönetici dalında); işlev altı parametre alır, belge yolu yoktur (Y7-5).
// Tarih kuralları velininkiyle aynı paylaşılan şemadan (`mazeretBildirSchema`): en çok 30 gün
// geriye, en çok 30 günlük aralık. Çocuk, okulun çocuk listesinde aranarak seçilir
// (gorusme-notu-dialog.tsx kalıbı). Pencere her açılışta yeniden kurulur (rota `key` verir).
const ARAMA_GECIKME_MS = 300;
const ISO_GUN = /^\d{4}-\d{2}-\d{2}$/;

const mazeretKaydiSchema = z
  .object({ childId: z.string().min(1, MAZERET_KAYIT_METIN.form.cocukSecin) })
  .and(mazeretBildirSchema);

type MazeretKaydiInput = z.input<typeof mazeretKaydiSchema>;
type MazeretKaydiOutput = z.output<typeof mazeretKaydiSchema>;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_GUN.test(value)) return undefined;
  const [yil, ay, gun] = value.split('-').map(Number);
  return new Date(yil, ay - 1, gun);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface MazeretKaydiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  /** İstanbul takvim günü ('YYYY-AA-GG'); başlangıç ve bitişin varsayılanı. */
  bugunIso: string;
}

export function MazeretKaydiDialog({ open, onOpenChange, orgId, bugunIso }: MazeretKaydiDialogProps) {
  const queryClient = useQueryClient();
  const { form: metin } = MAZERET_KAYIT_METIN;

  const [aranan, setAranan] = useState('');
  const [gecikmeliAranan, setGecikmeliAranan] = useState('');
  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeliAranan(aranan.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [aranan]);

  const cocukSorgu = useQuery({
    queryKey: [...absenceKeys.list(orgId), 'cocuk-ara', gecikmeliAranan],
    queryFn: () => fetchChildrenPage(orgId, { search: gecikmeliAranan, classId: null, status: null }, null),
    enabled: open,
  });

  const form = useForm<MazeretKaydiInput, unknown, MazeretKaydiOutput>({
    resolver: zodResolver(mazeretKaydiSchema) as Resolver<MazeretKaydiInput, unknown, MazeretKaydiOutput>,
    defaultValues: { childId: '', dateFrom: bugunIso, dateTo: bugunIso, reasonType: 'hastalik', description: '' },
  });

  const kaydet = useMutation({
    mutationFn: (values: MazeretKaydiOutput) =>
      createAbsenceNotice({
        organizationId: orgId,
        childId: values.childId,
        dateFrom: values.dateFrom,
        dateTo: values.dateTo,
        reasonType: values.reasonType,
        description: values.description,
      }),
    onSuccess: () => {
      toast.success(MAZERET_KAYIT_METIN.basari.kaydedildi);
      void queryClient.invalidateQueries({ queryKey: absenceKeys.list(orgId) });
      void queryClient.invalidateQueries({ queryKey: absenceKeys.pending(orgId) });
      void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'attendance'] });
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapMazeretKaydiError(error)),
  });

  const onSubmit = form.handleSubmit((values) => kaydet.mutate(values));
  const aciklamaUzunlugu = (form.watch('description') ?? '').length;
  const cocuklar = cocukSorgu.data?.rows ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" data-testid="mazeret-kaydi-dialog">
        <DialogHeader>
          <DialogTitle>{metin.baslik}</DialogTitle>
          <DialogDescription>{metin.aciklama}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mazeret-cocuk-ara">{metin.cocukAra}</Label>
              <Input
                id="mazeret-cocuk-ara"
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
                        htmlFor={`mazeret-cocuk-${cocuk.id}`}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle p-2 text-body text-natural-text"
                      >
                        <RadioGroupItem id={`mazeret-cocuk-${cocuk.id}`} value={cocuk.id} error={meta.invalid} />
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

            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField control={form.control} name="dateFrom" label={metin.baslangic} required>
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
                <FormField control={form.control} name="dateTo" label={metin.bitis} required>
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
              <p className="text-caption text-natural-text-secondary">{metin.kurallar}</p>
            </div>

            <FormField control={form.control} name="reasonType" label={metin.neden} required>
              {(field, meta) => (
                <RadioGroup
                  id={meta.id}
                  aria-label={metin.neden}
                  aria-describedby={meta.describedBy}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {ABSENCE_REASON_TYPES.map((neden) => (
                    <label
                      key={neden.slug}
                      htmlFor={`mazeret-neden-${neden.slug}`}
                      className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle px-3 text-body text-natural-text"
                    >
                      <RadioGroupItem id={`mazeret-neden-${neden.slug}`} value={neden.slug} />
                      {neden.etiket}
                    </label>
                  ))}
                </RadioGroup>
              )}
            </FormField>

            <FormField
              control={form.control}
              name="description"
              label={metin.aciklamaEtiket}
              description={`${aciklamaUzunlugu} / ${ABSENCE_DESCRIPTION_MAX}`}
            >
              {(field, meta) => (
                <Textarea {...field} id={meta.id} rows={4} error={meta.invalid} aria-describedby={meta.describedBy} />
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
