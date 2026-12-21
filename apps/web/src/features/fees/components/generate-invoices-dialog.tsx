import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { formatTutar, generateInvoicesSchema, type GenerateInvoicesInput } from '@shared/fees';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Checkbox } from '../../../components/ui/checkbox';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { feeKeys, fetchFeePlans, generateInvoices, type GenerateOnizlemeSatiri, type InvoiceFilters } from '../api';
import { childrenKeys, fetchChildrenPage } from '../../children/api';
import { FEES_METIN, mapFeeError } from '../messages';

// features/fees/components/generate-invoices-dialog.tsx — Görev 9: "Fatura
// Üret" dialogu (routes/fees/index.tsx'in tek örneği). fee-plan-dialog.tsx'teki
// AYNI kontrollü kalıp (`open`/`onOpenChange` sayfadan gelir), ama BURADA
// `key`-remount YOK — dialog HER ZAMAN AYNI (tekil) formu temsil eder
// (fee-plan-dialog'un FARKLI planlar arasında yeniden kullanıldığı senaryodan
// FARKLI); bu yüzden sıfırlama `onOpenChange(false)` anında elle yapılır
// (fee-plan-dialog'un `if (!next) form.reset(...)` kalıbının AYNISI).
//
// `classOptions` PROP'la gelir (routes/classes/detail.tsx'teki ChildForm'un
// classOptions kalıbının AYNISI) — sayfa zaten Sınıf filtresi için gereken
// seçenekleri (classKeys.list sorgusu) HESAPLIYOR, burada İKİNCİ bir sorgu
// AÇILMAZ. Seçili sınıfın çocukları BURADA (childrenKeys.list + fetchChildrenPage, cursor YOK —
// classes/detail.tsx'teki "Sınıfın Çocukları" bölümünün AYNI ilk-sayfa-yeter
// kararı) ayrı bir sorguyla çekilir — `open` VE seçili sınıfa bağlı `enabled`.
//
// childIds RHF alanı sınıf filtresinden BAĞIMSIZ bir küme tutar: sınıf Select
// yalnız HANGİ çocukların Checkbox olarak GÖRÜNDÜĞÜNÜ değiştirir, kullanıcı
// farklı sınıflar arasında geçip seçim yapabilir (önceki sınıftan işaretlenen
// id'ler görünmez olsa da childIds'ten SİLİNMEZ). "Tümünü Seç" yalnız O AN
// GÖRÜNEN listeyi birleştirir/çıkarır (announcements/new.tsx'teki düz
// Checkbox listesinden FARKLI: orada filtre YOK, burada filtrelenmiş bir alt
// kümeye ek bir kısayol var).
//
// Y4-9b — muhasebe rolünün ayrı çocuk kaynağı (G34 takip K1: muhasebe bayrağı +
// `roster` prop'ları, accounting_children_list RPC'si) rol kapısıyla birlikte kalktı.
//
// G89-B — "Önizleme" adımı (K11-b): formun ALTINA eklenen ayrı bir bölüm,
// `generateInvoices(orgId, {...values, dryRun: true})` çağırır — RPC HİÇBİR
// ŞEY YAZMAZ, yalnız çocuk başına kalem/toplam döner (@shared/fees:
// GenerateOnizlemeSatiri). Önizleme ZORUNLU DEĞİLDİR — "Üret" mutasyonu
// (aşağıda, `mutation`) BUNDAN TAMAMEN BAĞIMSIZ kalır: payload'a `dryRun`
// EKLENMEZ (3 anahtar AYNEN — `tests/routes/fees-index.test.tsx`'in
// TAM-OBJE payload bekçisi), önizleme hiç yapılmadan da "Üret"e basılabilir.
// Tek kilit: önizlemede `toplam < 0` satır varsa (indirim taban+ek kalemi
// aşıyor) "Üret" devre dışı kalır + bir uyarı kutusu görünür (aşağıdaki
// `negatifVarMi`).
export interface GenerateInvoicesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  filters: InvoiceFilters;
  classOptions: { id: string; name: string }[];
}

function bosDegerler(): GenerateInvoicesInput {
  return { feePlanId: '', dueDate: '', childIds: [] };
}

// DatePicker sözleşmesi (child-form.tsx'teki AYNI dönüşüm) — value/onChange
// Date TABANLI, form alanı ('YYYY-AA-GG' string, dueDateSchema) DEĞİL.
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function GenerateInvoicesDialog({
  open,
  onOpenChange,
  orgId,
  filters,
  classOptions,
}: GenerateInvoicesDialogProps) {
  const queryClient = useQueryClient();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  // G89-B — dry_run önizlemesinin son sonucu. `null` = henüz hiç önizleme
  // istenmedi (ya da dialog sıfırlandı) — bu durumda "Üret" önizlemesizce
  // çalışır (ADIM 3, header yorumu).
  const [onizleme, setOnizleme] = useState<GenerateOnizlemeSatiri[] | null>(null);

  const form = useForm<GenerateInvoicesInput>({
    resolver: zodResolver(generateInvoicesSchema) as Resolver<GenerateInvoicesInput>,
    defaultValues: bosDegerler(),
  });
  // "Önizle" butonunun etkinliği formun GÜNCEL değerlerini izlemeli
  // (feePlanId/dueDate/childIds) — `form.watch()` render içinde çağrılırsa
  // RHF yeniden render'ı GÜVENİLİR tetiklemez, bu yüzden `useWatch` kullanılır
  // (guardians-form.tsx'teki `primaryIndex` kalıbının AYNI gerekçesi).
  const watchedValues = useWatch({ control: form.control });

  const feePlansQuery = useQuery({
    queryKey: feeKeys.plans(orgId),
    queryFn: () => fetchFeePlans(orgId),
    enabled: open,
  });
  const aktifPlanlar = (feePlansQuery.data ?? []).filter((plan) => plan.isActive);

  const classChildrenFilters = { search: '', classId: selectedClassId, status: null };
  const classChildrenQuery = useQuery({
    queryKey: childrenKeys.list(orgId, classChildrenFilters),
    queryFn: () => fetchChildrenPage(orgId, classChildrenFilters, null),
    enabled: open && Boolean(selectedClassId),
  });
  // Checkbox listesinin normalize şekli — `child.firstName}{child.lastName}`
  // yerine tek bir `name` alanı (önizleme ad haritası da bunu okur).
  const gorunenCocuklar: { id: string; name: string }[] = (classChildrenQuery.data?.rows ?? []).map((child) => ({
    id: child.id,
    name: `${child.firstName} ${child.lastName}`,
  }));

  // G89-B — dry_run önizleme mutasyonu. `dryRun: true as const` — dönüş tipi
  // `generateInvoices`in overload'ından `{satirlar}` (K3) olarak DARALIR,
  // `values.dryRun` (formda hiçbir alan bağlı değil, her zaman `undefined`)
  // BURADA üzerine yazılır.
  const onizlemeMutation = useMutation({
    mutationFn: (values: GenerateInvoicesInput) => generateInvoices(orgId, { ...values, dryRun: true as const }),
    onSuccess: (data) => setOnizleme(data.satirlar),
    onError: () => setOnizleme(null),
  });

  const sifirla = () => {
    form.reset(bosDegerler());
    setSelectedClassId(null);
    setOnizleme(null);
    onizlemeMutation.reset();
  };

  const mutation = useMutation({
    // G89-B — `values` AYNEN geçirilir, `dryRun` EKLENMEZ: bu mutasyon
    // önizlemeden TAMAMEN BAĞIMSIZ, payload 3 anahtar (feePlanId/dueDate/
    // childIds) olarak KALIR (fees-index.test.tsx TAM-OBJE bekçisi).
    mutationFn: (values: GenerateInvoicesInput) => generateInvoices(orgId, values),
    onSuccess: ({ created, skipped }) => {
      toast.success(FEES_METIN.faturalar.uretDialog.basarili(created, skipped));
      void queryClient.invalidateQueries({ queryKey: feeKeys.invoices(orgId, filters, null) });
      sifirla();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapFeeError(error));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  const { alanlar, aciklama, tumunuSec } = FEES_METIN.faturalar.uretDialog;
  const { filtre } = FEES_METIN.faturalar;

  // G89-B — "Önizle" yalnız üç zorunlu alan doluyken etkin (ADIM 1).
  const onizleYapilabilir = Boolean(watchedValues.feePlanId) && Boolean(watchedValues.dueDate) && (watchedValues.childIds?.length ?? 0) > 0;
  // Önizleme satırlarında `toplam < 0` (indirim taban+ek kalemi aşıyor) VARSA
  // "Üret" kilitlenir (ADIM 3, KİLİT). Önizleme hiç yapılmamışsa (`null`)
  // kilit YOK.
  const negatifVarMi = onizleme !== null && onizleme.some((satir) => satir.toplam < 0);
  // Önizleme satırındaki çocuk adı — o an GÖRÜNEN sınıfın çocukları
  // (`gorunenCocuklar`, sınıf değişse de childIds'ten SİLİNMEZ, dosya başı
  // yorumu) okunur; orada yoksa (ör. daha önce seçilip sonra farklı bir sınıfa
  // geçilmiş bir çocuk) `cocukArsivli` yer tutucusu gösterilir — ADIM 2 AYNEN.
  const cocukAdiMap = new Map<string, string>(gorunenCocuklar.map((c) => [c.id, c.name]));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) sifirla();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{FEES_METIN.faturalar.uretDialog.baslik}</DialogTitle>
          <DialogDescription>{aciklama}</DialogDescription>
        </DialogHeader>
        {/* G113 T3 (Dialog v2) — form sütun kabıdır; alanlar DialogBody'de kayar,
            DialogFooter formun içinde ama DialogBody'nin DIŞINDA sabit kalır
            (iç içerik bilerek yeniden girintilenmedi). */}
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="flex flex-col gap-4">
          <FormField control={form.control} name="feePlanId" label={alanlar.feePlanId.etiket} required>
            {(field, meta) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue placeholder={alanlar.feePlanId.etiket} />
                </SelectTrigger>
                <SelectContent>
                  {aktifPlanlar.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField control={form.control} name="dueDate" label={alanlar.dueDate.etiket} required>
            {(field, meta) => (
              <DatePicker
                ref={field.ref}
                id={meta.id}
                value={toPickerDate(field.value)}
                onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                onBlur={field.onBlur}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fatura-uret-sinif">{filtre.sinif}</Label>
            <Select
              value={selectedClassId ?? undefined}
              onValueChange={(value) => setSelectedClassId(value)}
            >
              <SelectTrigger id="fatura-uret-sinif" aria-label={filtre.sinif}>
                <SelectValue placeholder={filtre.sinif} />
              </SelectTrigger>
              <SelectContent>
                {classOptions.map((sinif) => (
                  <SelectItem key={sinif.id} value={sinif.id}>
                    {sinif.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <FormField control={form.control} name="childIds" label={alanlar.childIds.etiket} required>
            {(field, meta) => {
              const gorunenIdler = gorunenCocuklar.map((child) => child.id);
              const tumuSecili = gorunenIdler.length > 0 && gorunenIdler.every((id) => field.value.includes(id));
              return (
                <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`${meta.id}-tumu`}
                      checked={tumuSecili}
                      disabled={gorunenIdler.length === 0}
                      onCheckedChange={(next) => {
                        field.onChange(
                          next === true
                            ? Array.from(new Set([...field.value, ...gorunenIdler]))
                            : field.value.filter((id) => !gorunenIdler.includes(id)),
                        );
                      }}
                    />
                    <Label htmlFor={`${meta.id}-tumu`}>{tumunuSec}</Label>
                  </div>
                  {gorunenCocuklar.map((child) => {
                    const checkboxId = `${meta.id}-${child.id}`;
                    const checked = field.value.includes(child.id);
                    return (
                      <div key={child.id} className="flex items-center gap-2">
                        <Checkbox
                          id={checkboxId}
                          checked={checked}
                          onCheckedChange={(next) => {
                            field.onChange(
                              next === true
                                ? [...field.value, child.id]
                                : field.value.filter((id) => id !== child.id),
                            );
                          }}
                        />
                        <Label htmlFor={checkboxId}>{child.name}</Label>
                      </div>
                    );
                  })}
                </div>
              );
            }}
          </FormField>

          {/* G89-B — "Önizleme" bölümü (ADIM 1/2). Form GÖNDERİLMEZ — ayrı
              bir dry_run çağrısı, `type="button"` submit'i TETİKLEMEZ. */}
          <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-body font-semibold text-natural-text">{FEES_METIN.onizleme.baslik}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!onizleYapilabilir}
                loading={onizlemeMutation.isPending}
                onClick={() => onizlemeMutation.mutate(form.getValues())}
              >
                {FEES_METIN.onizleme.onizle}
              </Button>
            </div>

            {onizlemeMutation.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <span className="sr-only">{FEES_METIN.onizleme.yukleniyor}</span>
              </div>
            ) : onizlemeMutation.isError ? (
              <EmptyState title={FEES_METIN.onizleme.hata.baslik} description={FEES_METIN.onizleme.hata.aciklama} />
            ) : onizleme !== null ? (
              onizleme.length === 0 ? (
                <p className="text-body text-natural-text-secondary">{FEES_METIN.onizleme.bos}</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-natural-border-subtle">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                        {/* G93-E (Görev B2) — scope="col" süpürmesi. */}
                        <th scope="col" className="px-3 py-2 font-semibold">{FEES_METIN.onizleme.kolonlar.cocuk}</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{FEES_METIN.onizleme.kolonlar.taban}</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{FEES_METIN.onizleme.kolonlar.indirim}</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{FEES_METIN.onizleme.kolonlar.ek}</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{FEES_METIN.onizleme.kolonlar.toplam}</th>
                        <th scope="col" className="px-3 py-2 font-semibold">{FEES_METIN.onizleme.kolonlar.durum}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {onizleme.map((satir) => {
                        const indirimToplam = satir.kalemler
                          .filter((kalem) => kalem.tur === 'indirim')
                          .reduce((sum, kalem) => sum + kalem.tutar, 0);
                        const ekToplam = satir.kalemler
                          .filter((kalem) => kalem.tur === 'ek_kalem')
                          .reduce((sum, kalem) => sum + kalem.tutar, 0);
                        return (
                          <tr key={satir.childId} className="border-b border-natural-border-subtle last:border-b-0">
                            <td className="px-3 py-2 text-body text-natural-text">
                              {cocukAdiMap.get(satir.childId) ?? FEES_METIN.faturalar.cocukArsivli}
                            </td>
                            <td className="px-3 py-2 text-right text-body text-natural-text tabular-nums">
                              {formatTutar(satir.taban)}
                            </td>
                            <td className="px-3 py-2 text-right text-body text-natural-text tabular-nums">
                              {formatTutar(indirimToplam)}
                            </td>
                            <td className="px-3 py-2 text-right text-body text-natural-text tabular-nums">
                              {formatTutar(ekToplam)}
                            </td>
                            <td className="px-3 py-2 text-right text-body text-natural-text tabular-nums">
                              {formatTutar(satir.toplam)}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap items-center gap-1">
                                {satir.mevcut ? <Badge tone="neutral">{FEES_METIN.onizleme.mevcut}</Badge> : null}
                                {satir.toplam < 0 ? <Badge tone="danger">{FEES_METIN.onizleme.eksiTutar}</Badge> : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}

            {negatifVarMi ? (
              <UyariKutusu tone="danger" baslik={FEES_METIN.onizleme.negatifUyari.baslik}>
                {FEES_METIN.onizleme.negatifUyari.aciklama}
              </UyariKutusu>
            ) : null}
          </div>
          </DialogBody>

          <DialogFooter>
            <Button type="submit" loading={mutation.isPending} disabled={negatifVarMi}>
              {FEES_METIN.faturalar.uretDialog.uret}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
