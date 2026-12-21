import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { locationFormSchema, type LocationFormInput } from '@shared/locations';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { locationKeys, createLocation, updateLocation } from '../api';
import { LOCATIONS_METIN, mapLocationError } from '../messages';

// features/locations/components/kampus-form-dialog.tsx — G20 Faz 4B:
// "Kampüs Ekle"/"Kampüsü Düzenle" dialoğu. Kalıp: features/classes/
// components/class-form-dialog.tsx BİREBİR (kontrollü open/onOpenChange,
// `locationId` verilirse düzenleme modu, aksi halde oluşturma).
export interface KampusFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  // Verilirse düzenleme modu — bu kampüsün id'si.
  locationId?: string;
  // Düzenleme modunda mevcut değerler (routes/settings/okul/kampusler.tsx satırdan türetir).
  defaultValues?: LocationFormInput;
}

function bosDegerler(): LocationFormInput {
  return {
    name: '',
    code: '',
    city: '',
    district: '',
    address: '',
    phone: '',
    email: '',
    capacity: undefined,
  };
}

export function KampusFormDialog({ open, onOpenChange, orgId, locationId, defaultValues }: KampusFormDialogProps) {
  const queryClient = useQueryClient();
  const baslangicDegerleri = defaultValues ?? bosDegerler();

  const form = useForm<LocationFormInput>({
    // class-form-dialog.tsx'teki AYNI gerekçeli dar dönüşüm (form tuzağı a) —
    // capacity alanı trSayi(z.number(…)).optional() (G114-A, @shared/sayi) kalıbındadır;
    // z.preprocess giriş tipini unknown'a düşürdüğünden zodResolver'ın statik
    // çıkarımı LocationFormInput'la satır satır uyuşmuyor.
    resolver: zodResolver(locationFormSchema) as Resolver<LocationFormInput>,
    defaultValues: baslangicDegerleri,
  });

  const mutation = useMutation({
    mutationFn: async (values: LocationFormInput): Promise<void> => {
      if (locationId) {
        await updateLocation(orgId, locationId, values);
      } else {
        await createLocation(orgId, values);
      }
    },
    onSuccess: () => {
      toast.success(locationId ? LOCATIONS_METIN.form.basariliGuncelle : LOCATIONS_METIN.form.basariliEkle);
      void queryClient.invalidateQueries({ queryKey: locationKeys.list(orgId) });
      form.reset(baslangicDegerleri);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapLocationError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  const { alanlar } = LOCATIONS_METIN.form;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset(baslangicDegerleri);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{locationId ? LOCATIONS_METIN.form.baslikDuzenle : LOCATIONS_METIN.form.baslikEkle}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="name"
            label={alanlar.name.etiket}
            description={alanlar.name.aciklama}
            required
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="code" label={alanlar.code.etiket} description={alanlar.code.aciklama}>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField control={form.control} name="city" label={alanlar.city.etiket} description={alanlar.city.aciklama}>
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField
              control={form.control}
              name="district"
              label={alanlar.district.etiket}
              description={alanlar.district.aciklama}
            >
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
          </div>
          <FormField
            control={form.control}
            name="address"
            label={alanlar.address.etiket}
            description={alanlar.address.aciklama}
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField control={form.control} name="phone" label={alanlar.phone.etiket} description={alanlar.phone.aciklama}>
              {(field, meta) => (
                <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField control={form.control} name="email" label={alanlar.email.etiket} description={alanlar.email.aciklama}>
              {(field, meta) => (
                <Input {...field} id={meta.id} type="email" error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
          </div>
          <FormField
            control={form.control}
            name="capacity"
            label={alanlar.capacity.etiket}
            description={alanlar.capacity.aciklama}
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
                  // class-form-dialog.tsx'teki AYNI form tuzağı (a): boş →
                  // undefined (ham '' pipe içindeki z.number()'a düşüp TAM_SAYI_HATA
                  // verirdi), dolu → ham metin (trSayi Türkçe yazımı submit'te çevirir).
                  field.onChange(raw === '' ? undefined : (raw as unknown as number));
                }}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {LOCATIONS_METIN.form.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
