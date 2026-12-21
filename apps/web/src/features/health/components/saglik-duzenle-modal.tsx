import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { saglikProfiliSchema, HEALTH_ALLERGIES, HEALTH_ILLNESSES, type SaglikProfili } from '@shared/health';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Checkbox } from '../../../components/ui/checkbox';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { healthKeys, saveHealthProfile, type HealthProfileListRow } from '../api';
import { HEALTH_METIN, mapHealthError } from '../messages';

// features/health/components/saglik-duzenle-modal.tsx — Görev 4 Adım 2:
// HealthPanel klonu (4ff0a4c :768-932; eski uygulama, silindi) sağlık profili düzenleme modalı.
// features/children/components/health-card.tsx'in (G3) form ALANLARI aynen
// tekrar kullanılır (aynı şema, aynı etiketler) — ama BAĞIMSIZ bir mutasyon/
// query katmanı taşır: bu modal /health listesinin BİR SATIRINDA açılır,
// satır verisi (profil + rizaVar) ZATEN üst bileşenin toplu sorgusundan
// (fetchHealthProfiles) belleğe gelmiştir — health-card.tsx'in AKSİNE burada
// AYRI bir useQuery YOK, `row` prop'u doğrudan defaultValues'a aktarılır.
// Kaydet sonrası healthKeys.list + healthKeys.profile İKİSİ DE invalidate
// edilir (liste satırı VE çocuk formunun "Sağlık" kartı senkron kalsın diye).
//
// EtkinlikModal İLE AYNI mount kalıbı: çağıran (saglik-paneli.tsx)
// `key={row?.childId ?? 'kapali'}` ile mount eder — farklı bir satıra
// geçildiğinde React'e yeniden mount gerektiği anlatılır (RHF defaultValues
// yalnız ilk render'da okunur).
export interface SaglikDuzenleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  row: HealthProfileListRow | null;
}

function rowToFormValues(row: HealthProfileListRow | null): SaglikProfili {
  return {
    bloodType: row?.bloodType ?? '',
    allergies: row?.allergies ?? [],
    allergyNotes: row?.allergyNotes ?? '',
    illnesses: row?.illnesses ?? [],
    dietNotes: row?.dietNotes ?? '',
    medicationNotes: row?.medicationNotes ?? '',
    emergencyNotes: row?.emergencyNotes ?? '',
    specialCondition: row?.specialCondition ?? '',
  };
}

export function SaglikDuzenleModal({ open, onOpenChange, orgId, row }: SaglikDuzenleModalProps) {
  const queryClient = useQueryClient();
  const rizaVar = row?.rizaVar ?? false;
  const baslangicDegerleri = rowToFormValues(row);

  const form = useForm<SaglikProfili>({
    resolver: zodResolver(saglikProfiliSchema),
    defaultValues: baslangicDegerleri,
  });

  const mutation = useMutation({
    mutationFn: (values: SaglikProfili) => saveHealthProfile(orgId, (row as HealthProfileListRow).childId, values),
    onSuccess: () => {
      toast.success(HEALTH_METIN.basariliKaydet);
      void queryClient.invalidateQueries({ queryKey: healthKeys.list(orgId) });
      if (row) void queryClient.invalidateQueries({ queryKey: healthKeys.profile(orgId, row.childId) });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      toast.error(mapHealthError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    if (!row) return;
    mutation.mutate(values);
  });

  if (!row) return null;
  const isim = `${row.firstName} ${row.lastName}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset(baslangicDegerleri);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{HEALTH_METIN.modal.baslik(isim)}</DialogTitle>
        </DialogHeader>

        {/* G113 T3 (Dialog v2) — form sütun kabıdır; alanlar DialogBody'de kayar,
            DialogFooter formun içinde ama DialogBody'nin DIŞINDA sabit kalır. */}
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="flex flex-col gap-4">
          {!rizaVar ? (
            <p role="alert" className="rounded-lg bg-semantic-warning-bg p-3 text-caption text-semantic-warning">
              {HEALTH_METIN.riza.kapaliAciklama}
            </p>
          ) : null}

          <FormField
            control={form.control}
            name="bloodType"
            label={HEALTH_METIN.alanlar.bloodType.etiket}
            className="sm:max-w-xs"
          >
            {(field, meta) => (
              <Select disabled={!rizaVar} value={field.value ?? ''} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue placeholder={HEALTH_METIN.alanlar.bloodType.etiket} />
                </SelectTrigger>
                <SelectContent>
                  {HEALTH_METIN.kanGrubuSecenekleri.map((kanGrubu) => (
                    <SelectItem key={kanGrubu} value={kanGrubu}>
                      {kanGrubu}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>

          <FormField control={form.control} name="allergies" label={HEALTH_METIN.alanlar.allergies.etiket}>
            {(field, meta) => (
              <div className="flex flex-wrap gap-3" id={meta.id} aria-describedby={meta.describedBy}>
                {HEALTH_ALLERGIES.map((item) => {
                  const current = field.value ?? [];
                  const checked = current.includes(item.slug);
                  return (
                    <label key={item.slug} className="inline-flex items-center gap-2 text-body text-natural-text">
                      <Checkbox
                        checked={checked}
                        disabled={!rizaVar}
                        onCheckedChange={(isChecked) => {
                          field.onChange(
                            isChecked === true ? [...current, item.slug] : current.filter((slug) => slug !== item.slug),
                          );
                        }}
                      />
                      {item.etiket}
                    </label>
                  );
                })}
              </div>
            )}
          </FormField>

          <FormField control={form.control} name="allergyNotes" label={HEALTH_METIN.alanlar.allergyNotes.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                disabled={!rizaVar}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>

          <FormField control={form.control} name="illnesses" label={HEALTH_METIN.alanlar.illnesses.etiket}>
            {(field, meta) => (
              <div className="flex flex-wrap gap-3" id={meta.id} aria-describedby={meta.describedBy}>
                {HEALTH_ILLNESSES.map((item) => {
                  const current = field.value ?? [];
                  const checked = current.includes(item.slug);
                  return (
                    <label key={item.slug} className="inline-flex items-center gap-2 text-body text-natural-text">
                      <Checkbox
                        checked={checked}
                        disabled={!rizaVar}
                        onCheckedChange={(isChecked) => {
                          field.onChange(
                            isChecked === true ? [...current, item.slug] : current.filter((slug) => slug !== item.slug),
                          );
                        }}
                      />
                      {item.etiket}
                    </label>
                  );
                })}
              </div>
            )}
          </FormField>

          <FormField control={form.control} name="dietNotes" label={HEALTH_METIN.alanlar.dietNotes.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                disabled={!rizaVar}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>

          <FormField control={form.control} name="medicationNotes" label={HEALTH_METIN.alanlar.medicationNotes.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                disabled={!rizaVar}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>

          <FormField control={form.control} name="emergencyNotes" label={HEALTH_METIN.alanlar.emergencyNotes.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                disabled={!rizaVar}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>

          <FormField control={form.control} name="specialCondition" label={HEALTH_METIN.alanlar.specialCondition.etiket}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                disabled={!rizaVar}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              {HEALTH_METIN.modal.iptal}
            </Button>
            <Button type="submit" disabled={!rizaVar} loading={mutation.isPending}>
              <CheckCircle2 size={14} aria-hidden /> {HEALTH_METIN.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
