import { useFieldArray, useWatch, type Control } from 'react-hook-form';
import { format } from 'date-fns';
import type { ChildFormInput, GuardianItemInput, Relation } from '@shared/children';
import { RELATIONS } from '@shared/children';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Checkbox } from '../../../components/ui/checkbox';
import { Textarea } from '../../../components/ui/textarea';
import { DatePicker } from '../../../components/ui/date-picker';
import { Label } from '../../../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { CHILDREN_METIN } from '../messages';

// features/children/components/guardians-form.tsx — Görev 7: child-form.tsx
// İÇİNDE AYNI RHF context'iyle (`control` prop'la geçilir, useFormContext
// KULLANILMAZ — task-7-brief kararı, child-form.tsx'e `guardiansSlot`
// eklenmedi) render edilen veli satırları. useFieldArray(control,'guardians').
//
// TAM-1-primary (Global Constraints AYNEN): tek Radix RadioGroup TÜM
// satırları sarar (satır-içi Checkbox DEĞİL) — RadioGroup'un `value`'su
// birincil işaretli satırın index'i (string), `onValueChange` diğer tüm
// satırların isPrimary'sini false'a çeker. Yalnız `control` elimizde
// olduğundan (useFormContext yok → setValue yok) güncelleme useFieldArray'in
// KENDİ `update()`'iyle yapılır (brief'in izin verdiği iki yoldan biri) —
// yalnız DEĞİŞEN satırlar için çağrılır (id'yi KORUR, gereksiz remount yok).
// Satırların GÜNCEL değerleri `fields` DEĞİL `useWatch` ile okunur — RHF'de
// useFieldArray().fields yalnız YAPIYI (id/sıra) taşır, Controller'la yapılan
// değişiklikler otomatik yansımaz (child-form.tsx'teki classId/useWatch
// kalıbıyla AYNI gerekçe).
//
// G22 Faz 5 — Faz 4'ün GEÇİCİ aynası (isLegalRepresentative varsayımının
// isPrimary'yi yansıtması) BURADA SÖKÜLDÜ: gerçek "Yasal temsilci" checkbox'ı
// aşağıda geldi, form değeri artık TEK kaynak — yeni bir satırın varsayılanı
// şemanın KENDİ `.default(false)`sine döner (task-5-brief §0, task-4-report
// endişe 2 kapanışı). Bunun ÜRÜN sonucu: tek-veli create akışında kullanıcı
// "Yasal Temsilci" kutusunu artık BİLEREK işaretlemeli (childFormSchema'nın
// "en az bir yasal temsilci" superRefine hatası child-form.tsx'teki
// `guardiansError` paragrafında zaten görünür yüzeye sahip) — vasilik hukuki
// bir statüdür, "birincil = otomatik yasal temsilci" varsayımı YANLIŞ
// olabilirdi (ör. anne birincil ama velayet vasi'de).
function bosVeli(isPrimary: boolean): GuardianItemInput {
  return {
    fullName: '',
    phone: '',
    email: '',
    relation: RELATIONS[0],
    isPrimary,
    canPickup: false,
    isEmergencyContact: false,
    isLegalRepresentative: false,
    receivesNotifications: true,
    // address/notes/courtDecisionDate/courtDecisionNo/courtName — email İLE
    // AYNI gerekçe (yukarıdaki `''`): bu alanlar Input/Textarea/DatePicker'a
    // `{...rowField}`/`value={...}` ile DOĞRUDAN bağlanıyor; `undefined`
    // bırakılırsa React'in "uncontrolled → controlled" uyarısını tetikler
    // (ilk tuş vuruşunda value tanımsızdan string'e geçer). emergencyPriority
    // İSTİSNA: onChange'i `undefined`'ı KORUYAN dar bir tuzak-önleme kalıbı
    // kullanıyor (aşağıdaki JSX, classes-step.tsx AYNEN) — burada AÇIKÇA
    // eklenmiyor (opsiyonel alan, TS izin veriyor).
    address: '',
    notes: '',
    courtDecisionDate: '',
    courtDecisionNo: '',
    courtName: '',
  };
}

// child-form.tsx'teki AYNI DatePicker↔ISO köprüsü (dosya-yerel, export
// edilmiyor — kopyalanamaz, o dosyanın YORUMUNDAKİ AYNI gerekçe: DatePicker
// Date tabanlı, form alanı 'YYYY-AA-GG' string).
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface GuardiansFormProps {
  control: Control<ChildFormInput>;
}

export function GuardiansForm({ control }: GuardiansFormProps) {
  const { fields, append, remove, update } = useFieldArray({ control, name: 'guardians' });
  const guardians = useWatch({ control, name: 'guardians' }) ?? [];
  const { veliler } = CHILDREN_METIN;

  const primaryIndex = guardians.findIndex((g) => g?.isPrimary);
  const primaryValue = primaryIndex >= 0 ? String(primaryIndex) : undefined;

  function handlePrimaryChange(value: string) {
    const selected = Number(value);
    fields.forEach((_, index) => {
      const current = guardians[index];
      if (!current) return;
      const shouldBePrimary = index === selected;
      if (current.isPrimary !== shouldBePrimary) {
        update(index, { ...current, isPrimary: shouldBePrimary });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <RadioGroup value={primaryValue} onValueChange={handlePrimaryChange} className="flex flex-col gap-4">
        {fields.map((field, index) => {
          // relation==='vasi' KOŞULLU mahkeme fieldset'i (task-5-brief §1) —
          // `guardians` (useWatch, GÜNCEL değer) okunur, `field` (fields[index])
          // DEĞİL: relation Select'i Controller'la değişiyor, useFieldArray().fields
          // bunu otomatik yansıtmaz (dosya başı yorumdaki AYNI gerekçe).
          const isVasi = guardians[index]?.relation === 'vasi';
          return (
            <div key={field.id} className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={control}
                  name={`guardians.${index}.fullName`}
                  label={veliler.alanlar.fullName.etiket}
                  required
                >
                  {(rowField, meta) => (
                    <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.phone`}
                  label={veliler.alanlar.phone.etiket}
                  required
                >
                  {(rowField, meta) => (
                    <Input
                      {...rowField}
                      id={meta.id}
                      type="tel"
                      error={meta.invalid}
                      aria-describedby={meta.describedBy}
                    />
                  )}
                </FormField>
                <FormField control={control} name={`guardians.${index}.email`} label={veliler.alanlar.email.etiket}>
                  {(rowField, meta) => (
                    <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.relation`}
                  label={veliler.alanlar.relation.etiket}
                  required
                >
                  {(rowField, meta) => (
                    <Select value={rowField.value} onValueChange={(value) => rowField.onChange(value as Relation)}>
                      <SelectTrigger
                        id={meta.id}
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                        onBlur={rowField.onBlur}
                      >
                        <SelectValue placeholder={veliler.alanlar.relation.etiket} />
                      </SelectTrigger>
                      <SelectContent>
                        {RELATIONS.map((relation) => (
                          <SelectItem key={relation} value={relation}>
                            {CHILDREN_METIN.yakinlik[relation]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
                <FormField control={control} name={`guardians.${index}.address`} label={veliler.alanlar.address.etiket}>
                  {(rowField, meta) => (
                    <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.emergencyPriority`}
                  label={veliler.alanlar.emergencyPriority.etiket}
                >
                  {(rowField, meta) => (
                    <Input
                      id={meta.id}
                      name={rowField.name}
                      ref={rowField.ref}
                      onBlur={rowField.onBlur}
                      value={rowField.value === undefined ? '' : rowField.value}
                      onChange={(e) => {
                        const raw = e.target.value;
                        // classes-step.tsx'in AYNI form tuzağı önlemi (task-5-brief
                        // §0-a bulgu 2): boş → undefined. ZodOptional yalnız ham
                        // undefined'ı ön-işlemden ÖNCE geçirir; ham '' ön-işlemde
                        // undefined'a çevrilip pipe içindeki z.number()'a düşer ve
                        // TAM_SAYI_HATA ile submit'i engeller. Dolu → ham metin:
                        // trSayi Türkçe yazımı sayıya çevirir ya da kendi mesajını verir.
                        rowField.onChange(raw === '' ? undefined : (raw as unknown as number));
                      }}
                      inputMode="numeric"
                      error={meta.invalid}
                      aria-describedby={meta.describedBy}
                    />
                  )}
                </FormField>
              </div>
              <FormField
                control={control}
                name={`guardians.${index}.notes`}
                label={veliler.alanlar.notes.etiket}
                description={veliler.alanlar.notes.aciklama}
              >
                {(rowField, meta) => (
                  <Textarea {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                )}
              </FormField>

              {isVasi ? (
                <fieldset className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle bg-natural-cream/40 p-3">
                  <legend className="px-1 text-caption font-semibold text-natural-text-secondary">
                    {veliler.mahkemeBolumBasligi}
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <FormField
                      control={control}
                      name={`guardians.${index}.courtDecisionDate`}
                      label={veliler.alanlar.courtDecisionDate.etiket}
                      required
                    >
                      {(rowField, meta) => (
                        <DatePicker
                          ref={rowField.ref}
                          id={meta.id}
                          value={toPickerDate(rowField.value ?? '')}
                          onChange={(date) => rowField.onChange(date ? toFormDate(date) : '')}
                          onBlur={rowField.onBlur}
                          error={meta.invalid}
                          aria-describedby={meta.describedBy}
                        />
                      )}
                    </FormField>
                    <FormField
                      control={control}
                      name={`guardians.${index}.courtDecisionNo`}
                      label={veliler.alanlar.courtDecisionNo.etiket}
                      required
                    >
                      {(rowField, meta) => (
                        <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                      )}
                    </FormField>
                    <FormField
                      control={control}
                      name={`guardians.${index}.courtName`}
                      label={veliler.alanlar.courtName.etiket}
                      required
                    >
                      {(rowField, meta) => (
                        <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                      )}
                    </FormField>
                  </div>
                </fieldset>
              ) : null}

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value={String(index)} id={`veli-birincil-${field.id}`} />
                  <Label htmlFor={`veli-birincil-${field.id}`}>{veliler.birincil}</Label>
                </div>
                <FormField control={control} name={`guardians.${index}.canPickup`} label={veliler.teslimAlabilir}>
                  {(rowField, meta) => (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={meta.id}
                        checked={rowField.value}
                        onCheckedChange={(checked) => rowField.onChange(checked === true)}
                      />
                    </div>
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.isEmergencyContact`}
                  label={veliler.acilKisi}
                >
                  {(rowField, meta) => (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={meta.id}
                        checked={rowField.value}
                        onCheckedChange={(checked) => rowField.onChange(checked === true)}
                      />
                    </div>
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.isLegalRepresentative`}
                  label={veliler.alanlar.isLegalRepresentative.etiket}
                >
                  {(rowField, meta) => (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={meta.id}
                        checked={rowField.value}
                        onCheckedChange={(checked) => rowField.onChange(checked === true)}
                      />
                    </div>
                  )}
                </FormField>
                <FormField
                  control={control}
                  name={`guardians.${index}.receivesNotifications`}
                  label={veliler.alanlar.receivesNotifications.etiket}
                >
                  {(rowField, meta) => (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={meta.id}
                        checked={rowField.value}
                        onCheckedChange={(checked) => rowField.onChange(checked === true)}
                      />
                    </div>
                  )}
                </FormField>
                <Button type="button" variant="ghost" onClick={() => remove(index)}>
                  {veliler.veliKaldir}
                </Button>
              </div>
            </div>
          );
        })}
      </RadioGroup>

      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() => append(bosVeli(fields.length === 0))}
      >
        {veliler.veliEkle}
      </Button>
      <p className="text-caption text-natural-text-muted">{veliler.tekillestirmeBilgisi}</p>
    </div>
  );
}
