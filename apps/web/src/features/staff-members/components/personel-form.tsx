import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { personelSchema, STAFF_MEMBER_ROLES, SHIFT_VALUES, type PersonelInput } from '@shared/staff-members';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { useLocations } from '../../../hooks/use-locations';
import { kampusSecimiZorunlu, kampusVarsayilani } from '../../locations/filter';
import { staffKeys, saveStaffMember, emptyPersonelInput } from '../api';
import { STAFF_MEMBERS_METIN, mapPersonelError } from '../messages';

// features/staff-members/components/personel-form.tsx — "Personel Ekle" kartı
// (StaffSection.tsx :286-397 klonu; eski uygulama, silindi). Y4-7: "Öğretmenleri
// Personele Aktar" düğmesi kalktı (öğretmen artık personel kaydından atanır).
// Kaynak add-formu YALNIZ ad/rol/varsayılan-vardiya/telefon/e-posta topluyordu
// (active/shifts formda YOK — kaynağın handleAdd'i bunları SABİT
// değerlerle (`active:true, shifts:{}`) gönderiyordu, :156-163 — eski uygulama, silindi). save_staff_
// member'ın FULL-REPLACE jsonb sözleşmesi (G2) AYNI sabitleri BURADA da
// `emptyPersonelInput()`'tan taşır — form 5 alanı DÜZENLER; birden çok AKTİF kampüslü okulda
// altıncı olarak ZORUNLU "Kampüs" alanını da çizer (G114 Koşu D, C15 / KK17: features/locations/
// filter.ts kampusSecimiZorunlu). Tek aktif kampüste alan çizilmez ve `locationId` boş dize gider
// (sunucu null sayar, tek kampüsü trigger damgalar).
export interface PersonelFormProps {
  orgId: string;
  /** G93-F — form artık `Sheet` içinde açılıyor (routes/staff/index.tsx);
   *  kayıt başarılı olunca Sheet'i kapatmak için çağrılır. */
  onBasari?: () => void;
}

export function PersonelForm({ orgId, onBasari }: PersonelFormProps) {
  const queryClient = useQueryClient();
  const [ekleBandi, setEkleBandi] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  // G114 Koşu D (C15 / KK17) — kampüs alanı: birden çok AKTİF kampüste çizilir ve zorunludur;
  // başlangıç değeri seçili kampüstür ('Tüm kampüsler' görünümünde boş — kullanıcı seçer).
  const { locations, activeLocationId } = useLocations();
  const kampusZorunlu = kampusSecimiZorunlu(locations);
  const aktifKampusler = locations.filter((l) => l.isActive);
  const varsayilanKampus = kampusZorunlu ? kampusVarsayilani(locations, activeLocationId) : '';
  const { alanlar } = STAFF_MEMBERS_METIN.ekle;

  const form = useForm<PersonelInput>({
    resolver: zodResolver(personelSchema) as Resolver<PersonelInput>,
    defaultValues: { ...emptyPersonelInput(), locationId: varsayilanKampus },
  });

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: staffKeys.list(orgId) });
  }

  const saveMutation = useMutation({
    mutationFn: (values: PersonelInput) => saveStaffMember(orgId, null, values),
    onSuccess: () => {
      setEkleBandi({ tone: 'success', text: STAFF_MEMBERS_METIN.ekle.basarili });
      form.reset({ ...emptyPersonelInput(), locationId: varsayilanKampus });
      invalidateListe();
      onBasari?.();
    },
    onError: (error: unknown) => {
      setEkleBandi({ tone: 'danger', text: mapPersonelError(error) });
    },
  });

  const handleSubmit = form.handleSubmit((values) => {
    setEkleBandi(null);
    // UI düzeyi zorunluluk (şema kampüs sayısını BİLEMEZ): birden çok aktif kampüslü okulda
    // kampüs seçilmeden gönderilemez.
    if (kampusZorunlu && !values.locationId) {
      form.setError('locationId', { message: alanlar.locationId.gerekli });
      return;
    }
    // Kaynak handleAdd (:156-163; eski uygulama, silindi) İLE AYNI sabitler — formda toplanmayan
    // active/weeklyShifts burada varsayılana kilitlenir. Kampüs yalnız zorunluyken gider.
    saveMutation.mutate({
      ...values,
      locationId: kampusZorunlu ? values.locationId : '',
      active: true,
      weeklyShifts: {},
    });
  });

  return (
    // G93-F/B DÜZELTME TURU 1 — başlık artık YALNIZ SheetTitle'de
    // (routes/staff/index.tsx); Card+CardHeader kaldırıldı, kök testid'i
    // taşıyan sade bir kapsayıcıya geçildi (çift başlık + çift çerçeve
    // giderildi, Opus denetim bulgusu [düşük]).
    <div data-testid="personel-ekle-karti" className="flex flex-col gap-4">
      {ekleBandi ? (
        <p
          role={ekleBandi.tone === 'danger' ? 'alert' : undefined}
          className={
            ekleBandi.tone === 'success'
              ? 'rounded-lg bg-semantic-success-bg p-3 text-caption text-semantic-success'
              : 'rounded-lg bg-semantic-danger-bg p-3 text-caption text-semantic-danger'
          }
        >
          {ekleBandi.text}
        </p>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField control={form.control} name="name" label={alanlar.name.etiket} required>
          {(field, meta) => (
            <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        <FormField control={form.control} name="role" label={alanlar.role.etiket}>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAFF_MEMBER_ROLES.map((opt) => (
                  <SelectItem key={opt.slug} value={opt.slug}>
                    {opt.etiket}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="defaultShift" label={alanlar.defaultShift.etiket}>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SHIFT_VALUES.map((opt) => (
                  <SelectItem key={opt.slug} value={opt.slug}>
                    {opt.etiket}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="phone" label={alanlar.phone.etiket}>
          {(field, meta) => (
            <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        <FormField control={form.control} name="email" label={alanlar.email.etiket}>
          {(field, meta) => (
            <Input {...field} id={meta.id} type="email" error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        {/* G114 Koşu D (C15 / KK17) — yalnız birden çok AKTİF kampüslü okulda çizilir; seçenekler
            yalnız aktif kampüsler (yeni personel pasif kampüse açılmaz). */}
        {kampusZorunlu ? (
          <FormField control={form.control} name="locationId" label={alanlar.locationId.etiket} required>
            {(field, meta) => (
              <Select value={field.value ?? ''} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue placeholder={alanlar.locationId.secilmedi} />
                </SelectTrigger>
                <SelectContent>
                  {aktifKampusler.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        ) : null}

        <div className="flex items-end">
          <Button type="submit" loading={saveMutation.isPending} className="w-full">
            <UserPlus size={14} aria-hidden /> {STAFF_MEMBERS_METIN.ekle.kaydet}
          </Button>
        </div>
      </form>
    </div>
  );
}
