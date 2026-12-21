import { useForm, useFieldArray, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { classesStepSchema, defaultAcademicYear, type ClassesStepInput } from '@shared/onboarding';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { ONBOARDING_METIN } from '../messages';

// features/onboarding/components/classes-step.tsx — sihirbazın 2. ve SON adımı
// (useFieldArray dinamik sınıf listesi). Kontrollü
// bileşen: kendi formunu kurar, zod'dan geçince onNext(values) çağırır.
// Gönder etiketi ve `loading` çağırandan gelir (Y4-9c, F6): okulu kuran istek
// çağıranda yaşar (bugün `features/masaustu/kurulum-sihirbazi.tsx`);
// form.formState.isSubmitting onu beklemez.
//
// İKİ FORM TUZAĞI (G2 incelemesinden devreden — testle kilitli):
// (a) capacity: boş <input> RHF'ye '' verir. Alan `trSayi(z.number(…)).optional()`
//     (G114-A, @shared/sayi) kalıbındadır: ZodOptional yalnız ham undefined'ı
//     ön-işlemden ÖNCE geçirir; ham '' ön-işlemde undefined'a çevrilir, pipe
//     içindeki z.number()'a düşer ve TAM_SAYI_HATA ('Geçerli bir tam sayı girin')
//     ile submit'i YANLIŞLIKLA engeller (capacity aslında optional; eski düz
//     Number(metin) okumasında aynı yol Number('')=0 → 'pozitif olmalı' idi).
//     Çözüm: capacity alanının Controller onChange'inde boşu undefined'a
//     çeviriyoruz; dolu girdi HAM METİN olarak RHF'de kalır (ör. "abc") —
//     submit'te trSayi Türkçe yazımı ('1.250' = 1250, virgül ondalık) sayıya
//     çevirir veya kendi hatasını verir.
//     RHF'nin statik tipi capacity: number|undefined varsayar ama Controller
//     dolu girdide gerçekte ham string taşır (submit-öncesi durum) — bu yüzden
//     onChange'te tek, dar bir `as unknown as number` dönüşümü var; zodResolver
//     başarılı submit'i yalnız ayrıştırma SONRASI (gerçek number) tetikler.
// (b) academicYear RHF defaultValues'ta '' DEĞİL defaultAcademicYear(new Date())
//     ile dolu başlar — anahtar asla undefined bırakılmaz.

export interface ClassesStepProps {
  defaultValues?: Partial<ClassesStepInput>;
  submitLabel: string;
  onNext: (values: ClassesStepInput) => void;
  onBack?: () => void;
  loading?: boolean;
}

export function ClassesStep({
  defaultValues,
  submitLabel,
  onNext,
  onBack,
  loading = false,
}: ClassesStepProps) {
  const form = useForm<ClassesStepInput>({
    // trSayi(z.number(…)) alanları (capacity) için z.preprocess bir ZodPipe döndürür ve
    // zod'un z.input<> tipi 'unknown' olur — zodResolver'ın çıkarımı bu yüzden
    // ClassesStepInput'la satır satır birebir eşleşmez (capacity dolu girdide RHF'de ham
    // metin olarak durur, bkz. dosya başı yorum — form tuzağı a). Tek, dar dönüşüm;
    // runtime davranışı etkilemez, yalnız statik tip uyuşmazlığını giderir.
    resolver: zodResolver(classesStepSchema) as Resolver<ClassesStepInput>,
    defaultValues: {
      academicYear: defaultValues?.academicYear ?? defaultAcademicYear(new Date()),
      classes: defaultValues?.classes ?? [],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'classes' });

  const onSubmit = form.handleSubmit((values) => {
    onNext(values);
  });

  const { alanlar } = ONBOARDING_METIN.siniflar;

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <div>
        <h2 className="text-title font-semibold text-natural-text">{ONBOARDING_METIN.siniflar.baslik}</h2>
        <p className="mt-2 text-body text-natural-text-secondary">{ONBOARDING_METIN.siniflar.aciklama}</p>
      </div>
      <FormField
        control={form.control}
        name="academicYear"
        label={alanlar.academicYear.etiket}
        description={alanlar.academicYear.aciklama}
        required
      >
        {(field, meta) => (
          <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
        )}
      </FormField>

      <div className="flex flex-col gap-4">
        {fields.map((rowField, index) => (
          <div key={rowField.id} className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle p-4">
            <FormField control={form.control} name={`classes.${index}.name`} label={alanlar.sinifAdi.etiket} required>
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField
              control={form.control}
              name={`classes.${index}.ageGroup`}
              label={alanlar.yasGrubu.etiket}
              description={alanlar.yasGrubu.aciklama}
            >
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField
              control={form.control}
              name={`classes.${index}.capacity`}
              label={alanlar.kapasite.etiket}
              description={alanlar.kapasite.aciklama}
            >
              {(field, meta) => (
                <Input
                  id={meta.id}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value === undefined ? '' : field.value}
                  onChange={(e) => {
                    const raw = e.target.value;
                    // Form tuzağı (a): boş → undefined (ham '' ön-işlemde undefined olup
                    // TAM_SAYI_HATA ile submit'i engellerdi); dolu → ham metin (trSayi
                    // Türkçe yazımı submit'te sayıya çevirir ya da kendi hatasını verir).
                    field.onChange(raw === '' ? undefined : (raw as unknown as number));
                  }}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <Button type="button" variant="secondary" onClick={() => remove(index)}>
              {ONBOARDING_METIN.siniflar.sinifSil}
            </Button>
          </div>
        ))}
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={() => append({ name: '', ageGroup: '', capacity: undefined })}
      >
        {ONBOARDING_METIN.siniflar.sinifEkle}
      </Button>

      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <Button type="button" variant="secondary" onClick={onBack} disabled={loading}>
            {ONBOARDING_METIN.eylemler.geri}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" loading={form.formState.isSubmitting || loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
