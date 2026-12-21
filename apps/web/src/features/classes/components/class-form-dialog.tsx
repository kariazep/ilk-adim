import { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { classFormSchema, type ClassFormInput } from '@shared/classes';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { classKeys, createClass, updateClass } from '../api';
import { CLASSES_METIN } from '../messages';
import { useLocations } from '../../../hooks/use-locations';
// G67-B Görev 2 — oluşturma modunun `academicYear` varsayımı artık org'un
// cari eğitim yılı (bkz. bosDegerler); `@shared/onboarding` `defaultAcademicYear`
// hook İÇİNDE (use-cari-yil.ts) yaşar, burada DOĞRUDAN çağrılmaz.
import { useCariYil } from '../../academic-year/use-cari-yil';

// features/classes/components/class-form-dialog.tsx — Görev 5: "Yeni Sınıf"
// dialogu. Tamamen KONTROLLÜ (`open`/`onOpenChange` sayfadan gelir, kendi
// DialogTrigger'ı YOK — confirm-dialog.tsx'teki kontrollü kullanım kalıbıyla
// AYNI) — routes/classes/index.tsx hem başlık eylemini ("Yeni Sınıf") hem
// boş-durum eylemini ("Sınıf Ekle") AYNI dialog örneğine bağlar, iki ayrı
// dialog/form durumu YOK.
//
// Görev 6 — `classId` verilirse DÜZENLEME modu (routes/classes/detail.tsx
// "Düzenle" butonu): `defaultValues` zorunlu hale gelir, mutationFn
// updateClass'a döner, başarı mesajı basariliGuncelle olur ve HEM
// classKeys.detail HEM classKeys.list invalidate edilir (brief: "detail+list
// invalidate — SPY"). Oluşturma modu (classId YOK) davranışça DEĞİŞMEDİ —
// yalnız classKeys.list invalidate edilir (G5 testleri aynen geçerli).
export interface ClassFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  // Yalnız oluşturma modunda kullanılır (createClass'ın renk ataması).
  colorIndex?: number;
  // Verilirse düzenleme modu — bu sınıfın id'si.
  classId?: string;
  // Düzenleme modunda mevcut değerler (routes/classes/detail.tsx sinif'ten türetir).
  defaultValues?: ClassFormInput;
}

// Saf kalması için eğitim yılı PARAMETRE olarak geçirilir (görev kartı adım
// 5) — çağıran (bileşen gövdesi) `useCariYil(orgId).yil`'i verir.
function bosDegerler(varsayilanLocationId: string | null, academicYear: string): ClassFormInput {
  return {
    name: '',
    ageGroup: '',
    capacity: undefined,
    academicYear,
    shift: null,
    locationId: varsayilanLocationId,
  };
}

// Radix Select'in SelectItem'ı boş string değer KABUL ETMEZ (rezerve —
// seçimi temizlemek için ayrılmış); "Belirtilmedi" seçeneği için ayrı bir
// sentinel değer kullanılıp field.value ↔ null burada çevriliyor
// (attendance/index.tsx'teki '' sentinel kalıbıyla AYNI fikir, farklı tip).
const SHIFT_BELIRTILMEDI = 'belirtilmedi';

export function ClassFormDialog({
  open,
  onOpenChange,
  orgId,
  colorIndex,
  classId,
  defaultValues,
}: ClassFormDialogProps) {
  const queryClient = useQueryClient();
  // G20 Faz 4C — kampüs alanı: tek kampüslü okulda GİZLİ, 2+ kampüslü
  // okulda GÖRÜNÜR ve ZORUNLU. Oluşturma modunda varsayılan aktif kampüs
  // ('all' seçiliyse boş bırakılır, kullanıcı seçsin — kart açık gereği).
  const { locations, activeLocationId } = useLocations();
  const cokluKampus = locations.length > 1;
  const aktifKampusler = locations.filter((l) => l.isActive);
  const varsayilanLocationId = cokluKampus && activeLocationId !== 'all' ? activeLocationId : null;
  // G67-B Görev 2 — koşulsuz çağrı (hooks kuralı): düzenleme modunda
  // (`defaultValues` verilmişse) `baslangicDegerleri` bu değeri HİÇ okumaz,
  // davranış DEĞİŞMEZ.
  const cariYil = useCariYil(orgId);
  const baslangicDegerleri = defaultValues ?? bosDegerler(varsayilanLocationId, cariYil.yil);
  const form = useForm<ClassFormInput>({
    // features/onboarding/components/classes-step.tsx'teki AYNI gerekçeli dar
    // dönüşüm (form tuzağı a) — capacity alanı trSayi(z.number(…)) (G114-A,
    // @shared/sayi) kalıbındadır; z.preprocess bir ZodPipe döndürür ve giriş tipini
    // unknown'a düşürür, bu yüzden zodResolver'ın statik çıkarımı ClassFormInput'la
    // satır satır uyuşmuyor (capacity dolu girdide RHF'de ham metin olarak durur).
    resolver: zodResolver(classFormSchema) as Resolver<ClassFormInput>,
    defaultValues: baslangicDegerleri,
  });

  // react-hook-form v7 `formState` PROXY tuzağı (AMPİRİK olarak doğrulandı —
  // evrak-katalog-listesi.tsx'teki "dirtyFields bilerek KULLANILMAZ" notunun
  // KÖK NEDENİ AYNI ailedendir): `dirtyFields` yalnız bir effect/callback
  // İÇİNDE okunursa RHF onu "kullanılmayan alan" sayıp GÜNCELLEMEZ (hep
  // `undefined` döner). RENDER GÖVDESİNDE bir kez okumak (`academicYearDegisti`)
  // proxy'yi academicYear'a ABONE eder — Controller'ın `field.onChange`'i
  // artık bu bileşeni GERÇEKTEN yeniden render eder, aşağıdaki effect doğru
  // değeri görür.
  const academicYearDegisti = Boolean(form.formState.dirtyFields.academicYear);

  // G67-C Görev 2 (C1, Sonnet-B) — ayar satırı FORM MOUNT OLDUKTAN SONRA geç
  // gelirse (`useCariYil` react-query'den) `academicYear` alanını GÜNCEL cari
  // yıla senkronlar. Yalnız oluşturma modunda (`classId` yok — düzenleme
  // modunda sınıfın KENDİ yılı korunur) VE kullanıcı alana HENÜZ dokunmadıysa
  // — `form` deps'te (kimliği STABİL, useForm içi `useRef`).
  useEffect(() => {
    if (classId) return;
    if (cariYil.kaynak !== 'ayar') return;
    if (academicYearDegisti) return;
    form.setValue('academicYear', cariYil.yil);
  }, [cariYil.kaynak, cariYil.yil, classId, form, academicYearDegisti]);

  const mutation = useMutation({
    // Dönüş tipi birleştirilir (createClass → yeni id / updateClass → void) —
    // onSuccess hiçbirini KULLANMIYOR, useMutation'ın tek bir TData çıkarması
    // için `void` sonuca normalize edilir.
    mutationFn: async (values: ClassFormInput): Promise<void> => {
      if (classId) {
        await updateClass(orgId, classId, values);
      } else {
        await createClass(orgId, values, colorIndex ?? 1);
      }
    },
    onSuccess: () => {
      toast.success(classId ? CLASSES_METIN.form.basariliGuncelle : CLASSES_METIN.form.basariliOlustur);
      void queryClient.invalidateQueries({ queryKey: classKeys.list(orgId) });
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: classKeys.detail(orgId, classId) });
      }
      form.reset(baslangicDegerleri);
      onOpenChange(false);
    },
    onError: () => {
      toast.error(CLASSES_METIN.hata.genel);
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    // UI-seviyesi zorunluluk (şema BİLEREK nullable — bkz. classes.ts
    // yorumu): 2+ kampüslü okulda alan seçilmeden gönderilemez.
    if (cokluKampus && !values.locationId) {
      form.setError('locationId', { message: CLASSES_METIN.form.alanlar.locationId.gerekli });
      return;
    }
    mutation.mutate(values);
  });

  const { alanlar } = CLASSES_METIN.form;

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
          <DialogTitle>{classId ? CLASSES_METIN.form.baslikDuzenle : CLASSES_METIN.liste.yeniSinif}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
          <FormField control={form.control} name="name" label={alanlar.name.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="ageGroup" label={alanlar.ageGroup.etiket}>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="capacity" label={alanlar.capacity.etiket}>
            {(field, meta) => (
              <Input
                id={meta.id}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value === undefined ? '' : field.value}
                onChange={(e) => {
                  const raw = e.target.value;
                  // Form tuzağı (a): boş → undefined. ZodOptional yalnız ham
                  // undefined'ı ön-işlemden ÖNCE geçirir; ham '' ön-işlemde
                  // undefined'a çevrilip pipe içindeki z.number()'a düşer ve
                  // TAM_SAYI_HATA ile submit'i engeller. Dolu → ham metin: trSayi
                  // Türkçe yazımı ('1.250' = 1250) sayıya çevirir ya da kendi
                  // mesajını verir.
                  field.onChange(raw === '' ? undefined : (raw as unknown as number));
                }}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField control={form.control} name="academicYear" label={alanlar.academicYear.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="shift" label={alanlar.shift.etiket}>
            {(field, meta) => (
              <Select
                value={field.value ?? SHIFT_BELIRTILMEDI}
                onValueChange={(value) => field.onChange(value === SHIFT_BELIRTILMEDI ? null : value)}
              >
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SHIFT_BELIRTILMEDI}>{alanlar.shift.secenekler.belirtilmedi}</SelectItem>
                  <SelectItem value="sabah">{alanlar.shift.secenekler.sabah}</SelectItem>
                  <SelectItem value="ogle">{alanlar.shift.secenekler.ogle}</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
          {cokluKampus ? (
            <FormField control={form.control} name="locationId" label={alanlar.locationId.etiket} required>
              {(field, meta) => (
                <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue placeholder={alanlar.locationId.placeholder} />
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
          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {CLASSES_METIN.form.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
