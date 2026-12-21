import { useMemo } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { fetchContractTerms, registrationFormKeys, saveContractTerms } from '../../registration-forms/api';
import { REGISTRATION_FORMS_METIN, formatYayinTarihi, mapRegistrationFormsError } from '../../registration-forms/messages';

// features/settings/components/sozlesme-ozel-hususlar-karti.tsx — G46 Dalga B
// Görev B1 Adım 6 (spec §6.5). Kalıp `features/privacy/components/
// hukuki-metin-duzenleyici.tsx` BİREBİR: useForm + zodResolver + useMutation +
// toast + invalidateQueries. `contract_terms` immutable — her yayım YENİ bir
// sürüm üretir, mevcut satır düzenlenemez.
const sozlesmeOzelHususlarSchema = z.object({
  surum: z
    .string()
    .trim()
    .min(1, REGISTRATION_FORMS_METIN.ayar.dogrulama.surumGerekli)
    .max(40, REGISTRATION_FORMS_METIN.ayar.dogrulama.surumUzun),
  icerik: z
    .string()
    .trim()
    .min(1, REGISTRATION_FORMS_METIN.ayar.dogrulama.icerikGerekli)
    .max(20000, REGISTRATION_FORMS_METIN.ayar.dogrulama.icerikUzun),
});
type SozlesmeOzelHususlarInput = z.infer<typeof sozlesmeOzelHususlarSchema>;

export interface SozlesmeOzelHususlarKartiProps {
  orgId: string;
}

export function SozlesmeOzelHususlarKarti({ orgId }: SozlesmeOzelHususlarKartiProps) {
  const A = REGISTRATION_FORMS_METIN.ayar;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: registrationFormKeys.contractTerms(orgId),
    queryFn: () => fetchContractTerms(orgId),
  });

  const aktif = query.data?.[0] ?? null;
  const gecmis = query.data?.slice(1) ?? [];

  // Kalıp hukuki-metin-duzenleyici.tsx `formValues` useMemo'su BİREBİR — `icerik` aktif sürümün
  // içeriğiyle başlar (elle yeniden yazmak yerine değiştir/genişlet), `surum`
  // her zaman boş başlar (contract_terms immutable — aynı etiket surum_mevcut verir).
  const formValues = useMemo<SozlesmeOzelHususlarInput>(() => ({ surum: '', icerik: aktif?.icerik ?? '' }), [aktif]);
  const form = useForm<SozlesmeOzelHususlarInput>({
    values: formValues,
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(sozlesmeOzelHususlarSchema),
  });
  const { control } = form;

  const mutation = useMutation({
    mutationFn: (values: SozlesmeOzelHususlarInput) =>
      saveContractTerms({ organizationId: orgId, surum: values.surum, icerik: values.icerik }),
    onSuccess: (_data, values) => {
      toast.success(A.basari);
      void queryClient.invalidateQueries({ queryKey: registrationFormKeys.contractTerms(orgId) });
      form.reset({ surum: '', icerik: values.icerik });
    },
    onError: (error: unknown) => {
      toast.error(mapRegistrationFormsError(error));
      // YALNIZ surum_mevcut hatasında alanı işaretle — diğer hatalar yalnız toast'ta kalır.
      if (error instanceof Error && error.message.includes('surum_mevcut')) {
        form.setError('surum', { message: REGISTRATION_FORMS_METIN.hatalar.surumMevcut });
      }
    },
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return (
    <section id="ayar-sozlesme-ozel-hususlar" aria-labelledby="ayar-sozlesme-ozel-hususlar-baslik" className="mt-8 max-w-3xl scroll-mt-24">
      <Card className="flex flex-col gap-5 p-5">
        <div>
          <h2 id="ayar-sozlesme-ozel-hususlar-baslik" className="text-subtitle font-semibold text-natural-text">
            {A.baslik}
          </h2>
          <p className="mt-1 text-caption text-natural-text-muted">{A.aciklama}</p>
        </div>

        {query.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : query.isError ? (
          <EmptyState
            title={A.hata.baslik}
            description={A.hata.aciklama}
            action={<Button onClick={() => void query.refetch()}>{A.hata.tekrarDene}</Button>}
          />
        ) : (
          <>
            {aktif ? (
              <div data-testid="sozlesme-aktif-surum" className="rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
                <p className="text-caption font-semibold text-natural-text-muted">
                  {A.aktifSurum}: {aktif.surum} · {A.yayinTarihi(formatYayinTarihi(aktif.yayinlandiAt))}
                </p>
                <p className="mt-2 whitespace-pre-line text-body text-natural-text">{aktif.icerik}</p>
              </div>
            ) : (
              <EmptyState title={A.bos.baslik} description={A.bos.aciklama} />
            )}

            <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-3">
              <FormField control={control} name="surum" label={A.form.surum}>
                {(field, meta) => (
                  <Input {...field} id={meta.id} placeholder={A.form.surumOrnek} error={meta.invalid} aria-describedby={meta.describedBy} />
                )}
              </FormField>
              <FormField control={control} name="icerik" label={A.form.icerik}>
                {(field, meta) => (
                  <Textarea {...field} id={meta.id} rows={8} error={meta.invalid} aria-describedby={meta.describedBy} />
                )}
              </FormField>
              <div className="flex justify-end">
                <Button type="submit" loading={mutation.isPending}>
                  {A.form.yayimla}
                </Button>
              </div>
            </form>

            {gecmis.length > 0 ? (
              <div>
                <p className="text-caption font-semibold text-natural-text-muted">{A.gecmis}</p>
                <ul data-testid="sozlesme-surum-gecmisi" className="mt-1 flex flex-col gap-1 text-caption text-natural-text-secondary">
                  {gecmis.map((r) => (
                    <li key={r.id}>
                      {r.surum} · {formatYayinTarihi(r.yayinlandiAt)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </Card>
    </section>
  );
}
