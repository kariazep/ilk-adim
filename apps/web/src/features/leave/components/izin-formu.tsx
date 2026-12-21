import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertTriangle } from 'lucide-react';
import { izinTalepSchema, LEAVE_TYPE_SLUGS, LEAVE_TYPES, type IzinTalepInput } from '@shared/leave';
import { isValidCalendarDate } from '@shared/date-utils';
import { Button } from '../../../components/ui/button';
import { FormField } from '../../../components/ui/form-field';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Textarea } from '../../../components/ui/textarea';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import type { StaffMemberRow } from '../../staff-members/api';
import { leaveKeys, createStaffLeave, personelinCakisanIzniVarMi, type StaffLeaveRow } from '../api';
import { LEAVE_METIN, mapLeaveError } from '../messages';

// features/leave/components/izin-formu.tsx — Dalga 4 (operasyon) Görev 5
// Adım 1: "İzin Talebi Oluştur" kartı (LeaveSection.tsx :184-286 klonu, eski uygulama, silindi;
// mazeret-karti.tsx'in DatePicker+FormField iskeleti AYNEN). Form her zaman
// aktif personel Select'iyle çalışır (Y5-3b: hesabı personel kaydına bağlayan
// "kendi kaydım" kipi kalktı). Çakışma (leave-overlap-warning) BİLEREK
// ENGEL DEĞİL, yalnız sarı bir bilgi notu (izin_sema.sql TASARIM KARARI 2).
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// staffId varsayılanı '' (izinTalepSchema `.uuid().optional()` — boş string ne
// undefined ne geçerli uuid'dir, bu yüzden zod submit'te "Geçerli bir personel
// seçin" hatasıyla REDDEDER; bu, kaynağın `leave.staffRequiredError`
// doğrulamasının şema-tabanlı BEDAVA karşılığıdır, elle bir `setError` çağrısı
// GEREKMEZ).
function bosDegerler(): IzinTalepInput {
  const bugun = toFormDate(new Date());
  return {
    staffId: '',
    type: LEAVE_TYPE_SLUGS[0],
    dateFrom: bugun,
    dateTo: bugun,
    note: '',
  };
}

export interface IzinFormuProps {
  orgId: string;
  /** G3'ün fetchStaffMembers sonucu — TÜM personel (aktif+pasif), form
   *  kendi içinde aktif olanları süzer (kaynak `activeStaff` AYNEN). */
  staffRows: StaffMemberRow[];
  /** Çakışma uyarısı için mevcut izin dökümü (aynı ekranın liste sorgusu). */
  leaves: StaffLeaveRow[];
  /** G93-F — form artık `Sheet` içinde açılıyor (routes/leave/index.tsx);
   *  kayıt başarılı olunca Sheet'i kapatmak için çağrılır. */
  onBasari?: () => void;
}

export function IzinFormu({ orgId, staffRows, leaves, onBasari }: IzinFormuProps) {
  const queryClient = useQueryClient();
  const { form: metin } = LEAVE_METIN;

  const activeStaff = staffRows.filter((row) => row.active);
  const formDisabled = activeStaff.length === 0;

  const form = useForm<IzinTalepInput>({
    resolver: zodResolver(izinTalepSchema) as Resolver<IzinTalepInput>,
    defaultValues: bosDegerler(),
  });

  const watchedStaffId = form.watch('staffId');
  const watchedFrom = form.watch('dateFrom');
  const watchedTo = form.watch('dateTo');

  const selectedStaff = activeStaff.find((row) => row.id === watchedStaffId) ?? null;
  const overlapping =
    selectedStaff !== null &&
    isValidCalendarDate(watchedFrom) &&
    isValidCalendarDate(watchedTo) &&
    watchedTo >= watchedFrom &&
    personelinCakisanIzniVarMi(leaves, selectedStaff.id, watchedFrom, watchedTo);

  const createMutation = useMutation({
    mutationFn: (values: IzinTalepInput) =>
      createStaffLeave({
        organizationId: orgId,
        staffId: values.staffId as string,
        type: values.type,
        dateFrom: values.dateFrom,
        dateTo: values.dateTo,
        note: values.note && values.note.length > 0 ? values.note : null,
      }),
    onSuccess: () => {
      toast.success(metin.basarili);
      form.reset(bosDegerler());
      void queryClient.invalidateQueries({ queryKey: leaveKeys.list(orgId) });
      onBasari?.();
    },
    onError: (error: unknown) => toast.error(mapLeaveError(error)),
  });

  const onSubmit = form.handleSubmit((values) => createMutation.mutate(values));

  return (
    // G93-F/B DÜZELTME TURU 1 — başlık artık YALNIZ SheetTitle'de
    // (routes/leave/index.tsx); Card+CardHeader kaldırıldı, kök testid'i
    // taşıyan sade bir kapsayıcıya geçildi (çift başlık + çift çerçeve
    // giderildi, Opus denetim bulgusu [düşük]).
    <div data-testid="izin-formu-karti">
      {formDisabled ? (
        <EmptyState title={metin.personelYok.baslik} description={metin.personelYok.yonetici} />
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField control={form.control} name="staffId" label={metin.alanlar.staff.etiket} required>
              {(field, meta) => (
                <Select value={field.value ?? ''} onValueChange={field.onChange}>
                  <SelectTrigger
                    id={meta.id}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={metin.alanlar.staff.yerTutucu} />
                  </SelectTrigger>
                  <SelectContent>
                    {activeStaff.map((row) => (
                      <SelectItem key={row.id} value={row.id}>
                        {row.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField control={form.control} name="type" label={metin.alanlar.type.etiket} required>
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
                    {LEAVE_TYPES.map((opt) => (
                      <SelectItem key={opt.slug} value={opt.slug}>
                        {opt.etiket}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField control={form.control} name="dateFrom" label={metin.alanlar.dateFrom.etiket} required>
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

            <FormField control={form.control} name="dateTo" label={metin.alanlar.dateTo.etiket} required>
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

            <FormField control={form.control} name="note" label={metin.alanlar.note.etiket} className="sm:col-span-2">
              {(field, meta) => (
                <Textarea {...field} id={meta.id} rows={2} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
          </div>

          {overlapping && selectedStaff ? (
            <p
              data-testid="izin-formu-cakisma-uyarisi"
              className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
            >
              <AlertTriangle size={13} aria-hidden /> {metin.cakismaUyarisi(selectedStaff.name)}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" loading={createMutation.isPending}>
              {metin.kaydet}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
