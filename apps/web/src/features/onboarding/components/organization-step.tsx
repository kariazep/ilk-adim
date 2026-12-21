import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { organizationStepSchema, type OrganizationStepInput } from '@shared/onboarding';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { ONBOARDING_METIN } from '../messages';

// features/onboarding/components/organization-step.tsx — sihirbazın 1. adımı
// (login.tsx kalıbı: RHF + zodResolver + FormField render-prop). Kontrollü
// bileşen: kendi formunu kurar, zod'dan geçince onNext(values) çağırır —
// sihirbaz kabuğu (Görev 6) adım durumunu ve ilerlemeyi kendisi yönetir.

export interface OrganizationStepProps {
  defaultValues?: Partial<OrganizationStepInput>;
  onNext: (values: OrganizationStepInput) => void;
  onBack?: () => void;
}

export function OrganizationStep({ defaultValues, onNext, onBack }: OrganizationStepProps) {
  const form = useForm<OrganizationStepInput>({
    resolver: zodResolver(organizationStepSchema),
    defaultValues: {
      name: defaultValues?.name ?? '',
      city: defaultValues?.city ?? '',
      phone: defaultValues?.phone ?? '',
      address: defaultValues?.address ?? '',
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    onNext(values);
  });

  const { alanlar } = ONBOARDING_METIN.organizasyon;

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <div>
        <h2 className="text-title font-semibold text-natural-text">{ONBOARDING_METIN.organizasyon.baslik}</h2>
        <p className="mt-2 text-body text-natural-text-secondary">{ONBOARDING_METIN.organizasyon.aciklama}</p>
      </div>
      <FormField control={form.control} name="name" label={alanlar.name.etiket} description={alanlar.name.aciklama} required>
        {(field, meta) => (
          <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
        )}
      </FormField>
      <FormField control={form.control} name="city" label={alanlar.city.etiket} description={alanlar.city.aciklama} required>
        {(field, meta) => (
          <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
        )}
      </FormField>
      <FormField control={form.control} name="phone" label={alanlar.phone.etiket} description={alanlar.phone.aciklama}>
        {(field, meta) => (
          <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
        )}
      </FormField>
      <FormField control={form.control} name="address" label={alanlar.address.etiket} description={alanlar.address.aciklama}>
        {(field, meta) => (
          <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
        )}
      </FormField>
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <Button type="button" variant="secondary" onClick={onBack}>
            {ONBOARDING_METIN.eylemler.geri}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" loading={form.formState.isSubmitting}>
          {ONBOARDING_METIN.eylemler.devam}
        </Button>
      </div>
    </form>
  );
}
