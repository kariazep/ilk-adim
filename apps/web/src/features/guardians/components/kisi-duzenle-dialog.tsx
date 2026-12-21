import { useEffect, useId } from 'react';
import { useForm, Controller, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { kisiOnerSchema, type KisiOnerInput } from '@shared/contacts';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import type { ContactRow } from '../api';
import { GUARDIANS_METIN } from '../messages';
import { CONTACTS_METIN } from '../../contacts/messages';

// features/guardians/components/kisi-duzenle-dialog.tsx — G68-C1 Görev 1
// (Sonnet-A). "Diğer kişiler" sekmesinde ONAYLI bir kaydı düzenleme formu —
// children/components/kisiler-bolumu.tsx'teki `KisiFormDialog` kalıbı
// AYNEN (Dialog içinde native <form> YOK, Button açık onClick ile
// `form.handleSubmit(onSubmit)()` çağırır; `useEffect(() => { if (open)
// form.reset(...) }, [open, form])` + gerekçeli eslint-disable) — o bileşen
// EXPORT EDİLMEDİĞİNDEN (dosya-yerel `function KisiFormDialog`) buradan
// yeniden kullanılamaz, aynı kalıp burada BAĞIMSIZ olarak yeniden kurulur.
//
// G68-D-1 F-9 + F-2 (Sonnet-B, görsel tur): başlık artık jenerik "Düzenle"
// (tablo eylem butonuyla AYNI metin, kafa karıştırıyordu) DEĞİL, kendi
// bağlamını taşıyan `CONTACTS_METIN.bolum.duzenleBasligi` ("Kişiyi
// Düzenle" — yeniden kullanım); başlığın ardına `CONTACTS_METIN.bolum.
// formAciklamasi` ile bir `DialogDescription` eklenir (yeni metin anahtarı
// YOK, ikisi de kisiler-bolumu.tsx'in AYNI iki metnini paylaşır). `canPickup`
// alanı artık `FormField`in ÜSTTEKİ etiketiyle DEĞİL — `FormField.label`
// ZORUNLU bir prop (form-field.tsx:`label: string`, opsiyonel değil), bu
// yüzden bu TEK alan için `FormField` yerine doğrudan `Controller` + satır
// içi `Checkbox` + `Label` ikilisi kurulur — satır içi etiket kalıbı
// kisiler-bolumu.tsx KisiFormDialog'un `flex h-11 items-center gap-2`
// sarmalayıcısıyla AYNI; erişilebilir ad ("Teslim Alabilir") KORUNUR.

export interface KisiDuzenleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kisi: ContactRow | null;
  loading: boolean;
  onKaydet: (values: KisiOnerInput) => void;
}

const G = GUARDIANS_METIN;

function bosDegerler(): KisiOnerInput {
  return { name: '', relationship: '', phone: '', canPickup: false };
}

export function KisiDuzenleDialog({ open, onOpenChange, kisi, loading, onKaydet }: KisiDuzenleDialogProps) {
  const form = useForm<KisiOnerInput>({
    resolver: zodResolver(kisiOnerSchema) as Resolver<KisiOnerInput>,
    defaultValues: bosDegerler(),
  });
  const canPickupId = useId();

  // G67 dersi — `useForm`un `defaultValues`'ı YALNIZ ilk render'da yakalanır;
  // dialog açılınca (ya da farklı bir kayıt düzenlemeye geçilince) form
  // GÜNCEL kaydın değerlerine senkronize edilmeli.
  useEffect(() => {
    if (open && kisi) {
      form.reset({
        name: kisi.name,
        relationship: kisi.relationship,
        phone: kisi.phone,
        canPickup: kisi.canPickup,
      });
    }
    // `kisi` her render'da yeni referans OLABİLİR (üst listedeki satır nesnesi)
    // — yalnız `open` false→true geçişinde ya da `kisi.id` değişince
    // senkronize edilmesi istenir; `form` referansı zaten kararlı.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız open/kisi.id değişince senkronize edilmek istenir, her render'da YENİDEN reset kullanıcının girdisini silerdi.
  }, [open, kisi?.id]);

  function onSubmit(values: KisiOnerInput) {
    onKaydet(values);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{CONTACTS_METIN.bolum.duzenleBasligi}</DialogTitle>
          <DialogDescription>{CONTACTS_METIN.bolum.formAciklamasi}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <FormField control={form.control} name="name" label={CONTACTS_METIN.alanlar.name.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="relationship"
            label={CONTACTS_METIN.alanlar.relationship.etiket}
            required
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="phone" label={CONTACTS_METIN.alanlar.phone.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <Controller
            control={form.control}
            name="canPickup"
            render={({ field }) => (
              <div className="flex h-11 items-center gap-2">
                <Checkbox
                  id={canPickupId}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label htmlFor={canPickupId}>{CONTACTS_METIN.alanlar.canPickup.etiket}</Label>
              </div>
            )}
          />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {G.duzenle.vazgec}
            </Button>
          </DialogClose>
          <Button type="button" loading={loading} onClick={() => void form.handleSubmit(onSubmit)()}>
            {G.duzenle.kaydet}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
