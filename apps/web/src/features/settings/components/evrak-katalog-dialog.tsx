import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  katalogSchema,
  DOCUMENT_ZORUNLULUK,
  DOCUMENT_YENILEME,
  type KatalogInput,
  type DocumentZorunluluk,
  type DocumentYenileme,
} from '@shared/documents';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { FormField } from '../../../components/ui/form-field';
import { toast } from '../../../components/ui/toast';
import { documentKeys, saveDocumentCatalog } from '../../documents/api';
import { mapDocumentsError, BELGE_ZORUNLULUK_ETIKETLERI } from '../../documents/messages';
import { SETTINGS_METIN } from '../messages';

// features/settings/components/evrak-katalog-dialog.tsx — G45 Faz 2 Görev 9.
// Yeni okul-özel belge türü ekleme dialogu (Görev 3'ün DialogContent
// size="lg"'si). react-hook-form + zodResolver(katalogSchema).
//
// ⚠ KRİTİK (brief Faz 1 Görev 6 inceleme düzeltmesi AYNEN): `docType` bu
// formda HİÇ ALAN OLARAK YOK — `varsayilanDeger()` döndürdüğü nesnede bu
// anahtar HİÇ BULUNMAZ, hiçbir input onu yazmaz. `saveDocumentCatalog`'a
// giden payload bu yüzden docType TAŞIMAZ; slug'ı sunucu üretir. İstemci
// uydurma bir slug göndererek katalog dışı tür yaratamaz — testte
// `expect.not.objectContaining({ docType })` ile kilitlenir.
//
// `zorunluluk` alanı ÜÇ seçeneği de sunar (dialog kendi "Koşul" alanını
// TAŞIMAZ — brief Adım 6'nın alan listesi). "Koşullu" seçilirse `kosul`
// arka planda otomatik 'ozel_egitim'e ayarlanır (şemanın TEK geçerli
// değeri — document_catalog_kosul_check DB kısıtı `kosullu` iken `kosul`un
// dolu olmasını ZORUNLU kılar); kullanıcı ayrıca bir şey seçmez. Koşulu
// SONRADAN değiştirmek isteyen okul satır listesindeki "Koşul" alanını
// kullanır (Görev 9 Adım 5).
function varsayilanDeger(sira: number): KatalogInput {
  return {
    etiket: '',
    kisaEtiket: '',
    aciklama: '',
    zorunluluk: 'zorunlu',
    kosul: null,
    yenileme: 'tek_seferlik',
    sonTarihGun: 30,
    dosyaIzinli: true,
    aktif: true,
    sira,
  };
}

export interface EvrakKatalogDialogProps {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Yeni türün sırası — listedeki en büyük `sira`nın 10 fazlası (bkz. evrak-katalog-listesi.tsx). */
  nextSira: number;
}

export function EvrakKatalogDialog({ orgId, open, onOpenChange, nextSira }: EvrakKatalogDialogProps) {
  const queryClient = useQueryClient();
  const D = SETTINGS_METIN.evrak.dialog;
  const S = SETTINGS_METIN.evrak;

  const form = useForm<KatalogInput>({
    resolver: zodResolver(katalogSchema),
    defaultValues: varsayilanDeger(nextSira),
  });

  const mutation = useMutation({
    mutationFn: (values: KatalogInput) => saveDocumentCatalog(orgId, values),
    onSuccess: () => {
      toast.success(D.basarili);
      // M-1 düzeltmesi (final bütün-dal incelemesi) — `catalog` YERİNE
      // `documentKeys.all(orgId)` (bkz. evrak-katalog-listesi.tsx aynı gerekçe):
      // yeni bir okul-özel tür eklemek de /documents matrisine yeni bir kolon
      // getirir, yalnız `catalog` invalidate edilirse matris 30sn bayat kalır.
      void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
      form.reset(varsayilanDeger(nextSira));
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapDocumentsError(error)),
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  function handleOpenChange(next: boolean) {
    if (!next) form.reset(varsayilanDeger(nextSira));
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{D.baslik}</DialogTitle>
          <DialogDescription>{D.aciklama}</DialogDescription>
        </DialogHeader>
        {/* G113 T3 (Dialog v2) — form sütun kabıdır; alanlar DialogBody'de kayar,
            DialogFooter formun içinde ama DialogBody'nin DIŞINDA sabit kalır
            (iç içerik bilerek yeniden girintilenmedi). */}
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="flex flex-col gap-4">
          {/* `required` görsel yıldızı BİLİNÇLİ OLARAK verilmez — Label
              bileşeni (components/ui/label.tsx) yıldızın yanına ekran
              okuyucu için "(zorunlu)" sr-only metni ekler, bu da erişilebilir
              adı "Belge adı *(zorunlu)" yapıp brief'in tam eşleşme testini
              ("Belge adı") kırardı. Zorunluluk zaten katalogSchema'nın
              min(2) doğrulamasıyla sağlanır — boş bırakılırsa hata satırı
              gösterilir, görsel yıldız bu garantiye bir şey EKLEMEZ. */}
          <FormField control={form.control} name="etiket" label={D.alanlar.etiket}>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="kisaEtiket"
            label={D.alanlar.kisaAd}
            description={S.alanlar.kisaAdYardim}
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} maxLength={20} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="aciklama" label={D.alanlar.aciklama}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                rows={2}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField control={form.control} name="zorunluluk" label={D.alanlar.zorunluluk}>
              {(field, meta) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    const value = v as DocumentZorunluluk;
                    field.onChange(value);
                    form.setValue('kosul', value === 'kosullu' ? 'ozel_egitim' : null, { shouldDirty: true });
                  }}
                >
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DOCUMENT_ZORUNLULUK.map((z) => (
                      <SelectItem key={z} value={z}>
                        {BELGE_ZORUNLULUK_ETIKETLERI[z]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField control={form.control} name="yenileme" label={D.alanlar.yenileme}>
              {(field, meta) => (
                <Select value={field.value} onValueChange={(v) => field.onChange(v as DocumentYenileme)}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DOCUMENT_YENILEME.map((y) => (
                      <SelectItem key={y} value={y}>
                        {S.yenilemeEtiketleri[y]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>
          <FormField
            control={form.control}
            name="sonTarihGun"
            label={D.alanlar.sonTeslimGunu}
            description={S.alanlar.sonTeslimGunuYardim}
          >
            {(field, meta) => (
              <Input
                id={meta.id}
                name={field.name}
                ref={field.ref}
                type="number"
                min={0}
                max={365}
                value={field.value === undefined ? '' : field.value}
                onChange={(e) => {
                  const raw = e.target.value;
                  field.onChange(raw === '' ? undefined : Number(raw));
                }}
                onBlur={field.onBlur}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="dosyaIzinli"
            label={D.alanlar.taramaIzni}
            className="flex-row items-center gap-2"
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {D.vazgec}
              </Button>
            </DialogClose>
            <Button type="submit" loading={mutation.isPending}>
              {D.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
