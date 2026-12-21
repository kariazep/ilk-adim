import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DOCUMENT_TYPES,
  financeItemSchema,
  grupListesi,
  type FinanceItem,
  type FinanceItemInput,
  type FinanceItemTur,
} from '@shared/finance';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { financeKeys, saveFinanceItem } from '../api';
import { FINANCE_METIN, mapFinanceError } from '../messages';
import { grupEtiketi } from './kalem-secici';

// features/finance/components/kalem-formu.tsx — G99 Koşu D (D1): Kalemler panelinin
// (kalem-katalog-sheet.tsx) kalem ekle / düzenle formu (spec §6.4). react-hook-form +
// @shared/finance:financeItemSchema; tüm metin FINANCE_METIN.kalemler.form.
//
// Yeni kalemde tür panelin aktif sekmesinden gelir ve grup seçilir; sunucu slug'ı
// (`ozel-N`) kendisi üretir, bu yüzden yeni kayıt yükünde slug YOKTUR. Düzenlemede
// slug, grup, aktif ve sira kalemin kendisinden gönderilir: save_finance_item
// GÜNCELLEMESİ TAM DEĞİŞTİRMEDİR (gönderilmeyen alan varsayılana döner — aktif true,
// sira 0), tur/grup ise güncellemede DEĞİŞMEZ. Bu yüzden düzenlemede grup alanı salt
// okunurdur: Select bileşenine `disabled` verilir, RHF'nin `disabled` seçeneği
// KULLANILMAZ (o, alan değerini gönderimde undefined yapardı).
//
// Başarıda katalog sorgusu (financeKeys.items) geçersiz kılınır, başarı toast'ı basılır
// ve çağıran listeye döner (onBasari). Okul başına 100 özel kalem tavanı aşılırsa RPC
// `gecersiz_durum` fırlatır: bu kod yalnız bu formda "tavan" anlamına geldiğinden genel
// "durum değişmiş" metni yerine `kalemler.form.tavan` gösterilir; form açık kalır.
//
// THP alanı metin klavyesiyle açılır: hesap kodu nokta ister (793.01), tr yerelinde
// ondalık klavye virgül verir.
export interface KalemFormuProps {
  orgId: string;
  /** Kalemin türü: yeni kalemde panelin aktif sekmesi, düzenlemede kalemin kendi türü. */
  tur: FinanceItemTur;
  /** Verilirse düzenleme kipi: alanlar kalemin değerleriyle dolar, grup salt okunur olur. */
  kalem?: FinanceItem;
  onBasari(): void;
  onVazgec(): void;
}

export function KalemFormu({ orgId, tur, kalem, onBasari, onVazgec }: KalemFormuProps) {
  const queryClient = useQueryClient();
  const metin = FINANCE_METIN.kalemler.form;
  const duzenleme = kalem !== undefined;

  const form = useForm<FinanceItemInput>({
    resolver: zodResolver(financeItemSchema) as Resolver<FinanceItemInput>,
    defaultValues: {
      tur,
      grup: kalem?.grup ?? '',
      etiket: kalem?.etiket ?? '',
      aciklama: kalem?.aciklama ?? '',
      varsayilanBelgeTuru: kalem?.varsayilanBelgeTuru ?? 'fatura',
      thpKodu: kalem?.thpKodu ?? '',
    },
  });

  const kaydet = useMutation({
    mutationFn: (values: FinanceItemInput) =>
      saveFinanceItem(orgId, {
        slug: kalem?.slug,
        tur,
        grup: kalem?.grup ?? values.grup,
        etiket: values.etiket,
        aciklama: values.aciklama,
        varsayilanBelgeTuru: values.varsayilanBelgeTuru,
        thpKodu: values.thpKodu,
        aktif: kalem?.aktif ?? true,
        sira: kalem?.sira ?? 0,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.items(orgId) });
      toast.success(metin.basarili);
      onBasari();
    },
    onError: (error: unknown) => {
      if (error instanceof Error && error.message.includes('gecersiz_durum')) toast.error(metin.tavan);
      else toast.error(mapFinanceError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => kaydet.mutate(values));

  return (
    <div data-testid="kalem-formu" className="flex flex-col gap-4">
      <h3 className="text-body font-semibold text-natural-text">{duzenleme ? metin.duzenleBaslik : metin.baslik}</h3>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="grup" label={metin.alanlar.grup} required>
          {(field, meta) => (
            // Radix Select boş dize seçeneği kabul etmez: SelectItem değerleri hep dolu slug'dır,
            // yeni kalemde kök değer '' ile başlar ve tetikte yer tutucu görünür.
            <Select value={field.value} onValueChange={field.onChange} disabled={duzenleme}>
              <SelectTrigger
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                onBlur={field.onBlur}
                autoFocus={!duzenleme}
              >
                <SelectValue placeholder={metin.alanlar.grupYerTutucu} />
              </SelectTrigger>
              <SelectContent>
                {grupListesi(tur).map((grup) => (
                  <SelectItem key={grup} value={grup} className="h-auto min-h-11 whitespace-normal py-2">
                    {grupEtiketi(tur, grup)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="etiket" label={metin.alanlar.etiket} required>
          {(field, meta) => (
            <Input
              {...field}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
              autoFocus={duzenleme}
            />
          )}
        </FormField>

        <FormField control={form.control} name="aciklama" label={metin.alanlar.aciklama}>
          {(field, meta) => (
            <Textarea
              {...field}
              value={field.value ?? ''}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <FormField control={form.control} name="varsayilanBelgeTuru" label={metin.alanlar.varsayilanBelgeTuru} required>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((belge) => (
                  <SelectItem key={belge.slug} value={belge.slug}>
                    {belge.etiket}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="thpKodu" label={metin.alanlar.thpKodu}>
          {(field, meta) => (
            <Input
              {...field}
              value={field.value ?? ''}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onVazgec}>
            {metin.vazgec}
          </Button>
          <Button type="submit" loading={kaydet.isPending}>
            {metin.kaydet}
          </Button>
        </div>
      </form>
    </div>
  );
}
