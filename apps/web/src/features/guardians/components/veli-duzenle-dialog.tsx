import { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { normalizePhone } from '@shared/children';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import type { GuardianRow } from '../api';
import { GUARDIANS_METIN } from '../messages';

// features/guardians/components/veli-duzenle-dialog.tsx — G68-C1 Görev 2
// (Sonnet-B). Veli detay panelindeki "Düzenle" eylemi — `update_guardian`
// RPC'sinin (Dalga A) dört alanlık girdisi. DOSYA İÇİ yerel zod şeması
// (paylaşılan bir şemaya TAŞINMAZ — tek tüketicili: yalnız bu dialog).
//
// Dialog içindeki Kaydet Button'u NATIVE <form> İÇİNDE DEĞİL — açık `onClick`
// ile `form.handleSubmit(onSubmit)()` çağırır. children/components/
// kisiler-bolumu.tsx:KisiFormDialog AYNI kalıbı kullanır ama o bileşen
// EXPORT EDİLMEDİĞİNDEN (dosya-yerel) buradan yeniden kullanılamaz — kalıp
// (form-dışı Button + handleSubmit) AYNEN kopyalanır, kod DEĞİL.
export interface VeliDuzenleDegerleri {
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
}

export interface VeliDuzenleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  veli: GuardianRow | null;
  loading: boolean;
  onKaydet: (values: VeliDuzenleDegerleri) => void;
}

const { dogrulama } = GUARDIANS_METIN.duzenle;

// email/address boş dize İLE gelebilir (form alanı boşaltılmış) — RHF alanı
// `string` tutar, boş→null çevrimi yalnız `onSubmit`te (aşağıda) yapılır;
// şemanın kendisi boş dizeyi GEÇERLİ sayar (email için `z.literal('')` ile
// `emailSchema`nın birleşimi, adres için ayrıca boş izinli `.max`).
const veliDuzenleSchema = z.object({
  fullName: z.string().trim().min(2, dogrulama.adKisa),
  phone: z.string().refine((v) => normalizePhone(v).length >= 10, dogrulama.telefonBicim),
  // C2-düşük (G68-D-1) — `@shared/auth emailSchema`'nın trim+toLowerCase
  // normalizasyonu KORUNUR, yalnız hata mesajı kendi metnimiz
  // (`dogrulama.epostaBicim`, noktalı) olsun diye şema burada AYNI şekilde
  // yerel kurulur. Union'un ikinci dalı (boş olmayan dize) NORMAL
  // ÇALIŞIYORDU — "hiç tetiklenmiyordu" YANLIŞ bir teşhisti. Ölü metnin TEK
  // nedeni emailSchema'nın kendi SABİT (noktasız) hata mesajıydı; onu kendi
  // noktalı metnimizle ezmek için şema burada aynı normalizasyonla yeniden
  // kurulur.
  email: z.union([z.literal(''), z.string().trim().toLowerCase().pipe(z.email(dogrulama.epostaBicim))]),
  address: z.string().max(500, dogrulama.adresUzun),
});

type VeliDuzenleForm = z.infer<typeof veliDuzenleSchema>;

function degerlerdenForm(veli: GuardianRow | null): VeliDuzenleForm {
  return {
    fullName: veli?.fullName ?? '',
    phone: veli?.phone ?? '',
    email: veli?.email ?? '',
    address: veli?.address ?? '',
  };
}

export function VeliDuzenleDialog({ open, onOpenChange, veli, loading, onKaydet }: VeliDuzenleDialogProps) {
  const { alanlar } = GUARDIANS_METIN.duzenle;

  const form = useForm<VeliDuzenleForm>({
    resolver: zodResolver(veliDuzenleSchema) as Resolver<VeliDuzenleForm>,
    defaultValues: degerlerdenForm(veli),
  });

  // G67 dersi — `veli` değişince (yeni bir kayıt seçildi) VE dialog açılınca
  // form YENİDEN doldurulur; `veli`nin kendisi (RHF `defaultValues`
  // literalinin AKSİNE) çağırandan (Sheet) STABİL bir referans olarak gelir
  // — bu yüzden `defaultValuesFrom(veli)` deps'e YAZILMAZ, doğrudan `veli`
  // izlenir (kisiler-bolumu.tsx'in `eslint-disable` gerektiren "her render'da
  // yeni nesne" sorunu burada YOK).
  useEffect(() => {
    if (open) form.reset(degerlerdenForm(veli));
  }, [open, veli, form]);

  function onSubmit(values: VeliDuzenleForm): void {
    onKaydet({
      fullName: values.fullName,
      phone: values.phone,
      email: values.email === '' ? null : values.email,
      address: values.address.trim() === '' ? null : values.address.trim(),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{GUARDIANS_METIN.duzenle.baslik}</DialogTitle>
          {/* G68-D-1 F-2 */}
          <DialogDescription>{GUARDIANS_METIN.duzenle.aciklama}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <FormField control={form.control} name="fullName" label={alanlar.adSoyad.etiket} required>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                placeholder={alanlar.adSoyad.placeholder}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="phone" label={alanlar.telefon.etiket} required>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                type="tel"
                placeholder={alanlar.telefon.placeholder}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="email" label={alanlar.eposta.etiket}>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                type="email"
                placeholder={alanlar.eposta.placeholder}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="address" label={alanlar.adres.etiket}>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                placeholder={alanlar.adres.placeholder}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {GUARDIANS_METIN.duzenle.vazgec}
            </Button>
          </DialogClose>
          <Button type="button" loading={loading} onClick={() => void form.handleSubmit(onSubmit)()}>
            {GUARDIANS_METIN.duzenle.kaydet}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
