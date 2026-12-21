import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { soforSchema, DRIVER_STATUS_VALUES, type SoforInput } from '@shared/drivers';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import type { LocationRow } from '../../locations/api';
import type { StaffMemberRow } from '../../staff-members/api';
import { driverKeys, saveDriver, type DriverRow } from '../api';
import { DRIVERS_METIN, mapDriversError } from '../messages';

// features/drivers/components/sofor-form-dialog.tsx — G21 Faz 5-A: "Şoför
// Ekle"/"Şoförü Düzenle" dialoğu. Kalıp: features/locations/components/
// kampus-form-dialog.tsx (kontrollü open/onOpenChange, driver verilirse
// düzenleme modu) + features/finance/components/gider-formu.tsx (ISO tarih
// köprüsü) + features/transport/components/guzergah-formu.tsx (opsiyonel
// Select sentinel kalıbı).
//
// nationalId — G21 Faz 5-B EK (Opus TC KORUMA KARARI, anahtar-yokluğu
// semantiği). api.ts YALNIZ MASKELİ değeri döner (nationalIdMasked);
// revealDriverNationalId BU KARTTA ÇAĞRILMAZ (kart kapsamı dışı — detay
// dialoğunun işi, DRIVERS_METIN.detay.tcGoster/tcGizle o dialogda kullanılır).
// Düzenleme modunda alan VARSAYILAN OLARAK salt-okunur (maskeli değer +
// "TC'yi değiştir" butonu, `tcDegistiriliyor` yerel state'i false) — RHF
// `nationalId` alanı `undefined` kalır, submit'te api.ts bu anahtarı p_data'dan
// TAMAMEN OMIT eder (save_driver mevcut TC'yi KORUR). Butona basılınca
// (`tcDegistiriliyor=true`) alan gerçek bir Input'a döner (`form.setValue(
// 'nationalId', '')`) — artık anahtar HER ZAMAN gönderilir (boş → null =
// açık temizleme yolu, messages.ts:form.tcDuzenlemeUyarisi uyarısı SADECE bu
// noktadan sonra görünür). Ekleme modunda (`driver` null) bu iki-adımlı akış
// YOK — alan baştan normal bir Input'tur (nationalId: '').
//
// staffId — guzergah-formu.tsx'in `driverId` Select'inin (handleDriverChange)
// SOFOR_YOK sentinel kalıbı AYNEN (REVİZYON 2026-08-24: eski referans
// `driverStaffId` alanına işaret ediyordu, o alan G34 Görev D3 ile SÖKÜLDÜ —
// kalıbın kendisi DEĞİŞMEDİ, yalnız hedef alan `driverId`): Radix SelectItem
// boş string DEĞER kabul etmez, "belirtilmedi" sentinel'i field.value ↔ ''
// arasında çevrilir. Seçenekleri routes/transport/
// index.tsx'in ZATEN çektiği staffQuery'den (features/staff-members/api.ts:
// fetchStaffMembers) gelir — bu bileşen YENİ bir sorgu AÇMAZ, `staffOptions`
// prop'uyla alır.
//
// locationId — Opus incelemesi MİNÖR-1 düzeltmesi (Faz 5-A): SENTİNEL YOK.
// Yalnız çok-kampüslü okulda (locations.length > 1) render edilir ve
// seçenekleri SADECE gerçek kampüsler — "Otomatik"/belirtilmedi seçeneği
// KASITLI OLARAK YOK: save_driver TAM-DEĞİŞTİRME (PUT) olduğundan boş/
// sentinel bir değer `|| null` ile locationId'yi SQL NULL'a çevirirdi ve RPC
// `gecersiz_girdi` fırlatırdı (etiket "Otomatik" derken gerçekleşmeyecek bir
// davranış vaat ediyordu). Kullanıcı listedeki kampüslerden BİRİNİ seçmek
// zorunda kalır — boş bırakılırsa (dokunulmazsa) `field.value` '' kalır ve
// Select placeholder'sız boş görünür (kart kapsamı: yalnız yanlış seçeneği
// kaldırmak, ayrı bir zorunluluk doğrulaması EKLENMEDİ).
const STAFF_YOK = 'yok';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// PUT-sözleşmesi güvenliği: SoforInput'un ON DOKUZ anahtarının HEPSİ burada
// doldurulur (`?? ''`) — save_driver'a eksik anahtar gönderilirse o alan
// sunucuda NULL'a düşer (api.ts başlık uyarısı). nationalId İSTİSNA (yukarıdaki
// not, EK): ekleme modunda normal boş metin (''); düzenleme modunda BİLEREK
// `undefined` — DriverRow'da ham karşılığı YOK (yalnız maskeli), `undefined`
// api.ts'in anahtar-yokluğu kapısını açar (TC dokunulmadıkça sunucuda korunur).
function baslangicDegerleri(driver: DriverRow | null): SoforInput {
  if (!driver) {
    return {
      name: '',
      nationalId: '',
      phone: '',
      address: '',
      licenseClass: '',
      licenseNo: '',
      srcNo: '',
      company: '',
      notes: '',
      birthDate: '',
      licenseExpiresAt: '',
      srcExpiresAt: '',
      psychoExpiresAt: '',
      healthReportDate: '',
      criminalRecordDate: '',
      contractStart: '',
      contractEnd: '',
      status: DRIVER_STATUS_VALUES[0].slug,
      staffId: '',
      locationId: '',
    };
  }
  return {
    name: driver.name,
    nationalId: undefined,
    phone: driver.phone ?? '',
    address: driver.address ?? '',
    licenseClass: driver.licenseClass ?? '',
    licenseNo: driver.licenseNo ?? '',
    srcNo: driver.srcNo ?? '',
    company: driver.company ?? '',
    notes: driver.notes ?? '',
    birthDate: driver.birthDate ?? '',
    licenseExpiresAt: driver.licenseExpiresAt ?? '',
    srcExpiresAt: driver.srcExpiresAt ?? '',
    psychoExpiresAt: driver.psychoExpiresAt ?? '',
    healthReportDate: driver.healthReportDate ?? '',
    criminalRecordDate: driver.criminalRecordDate ?? '',
    contractStart: driver.contractStart ?? '',
    contractEnd: driver.contractEnd ?? '',
    status: driver.status,
    staffId: driver.staffId ?? '',
    locationId: driver.locationId ?? '',
  };
}

export interface SoforFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  /** Verilirse düzenleme modu, `null` ise "Şoför Ekle". */
  driver: DriverRow | null;
  locations: LocationRow[];
  staffOptions: StaffMemberRow[];
}

export function SoforFormDialog({ open, onOpenChange, orgId, driver, locations, staffOptions }: SoforFormDialogProps) {
  const queryClient = useQueryClient();
  const baslangic = baslangicDegerleri(driver);
  const { form: F } = DRIVERS_METIN;
  const cokluKampus = locations.length > 1;
  // G21 Faz 5-B EK — RHF DIŞI yerel state: TC alanının salt-okunur (maskeli)
  // görünümden gerçek Input'a geçişini yönetir. Dialog `key={...}` ile hedef
  // başına YENİDEN MOUNT edildiğinden (routes/transport/index.tsx çağrı
  // sitesi) bu state her açılışta/hedef değişiminde doğal olarak false'a
  // sıfırlanır — ayrı bir reset effect'i GEREKMEZ.
  const [tcDegistiriliyor, setTcDegistiriliyor] = useState(false);

  const form = useForm<SoforInput>({
    // finance/gider-formu.tsx İLE AYNI gerekçeli dar dönüşüm — zodResolver'ın
    // statik çıkarımı SoforInput'la satır satır uyuşmuyor (opsiyonel/literal
    // birleşimli alanlar).
    resolver: zodResolver(soforSchema) as Resolver<SoforInput>,
    defaultValues: baslangic,
  });

  const mutation = useMutation({
    mutationFn: (values: SoforInput) => saveDriver(orgId, driver?.id ?? null, values),
    onSuccess: () => {
      toast.success(driver ? F.basariliGuncelle : F.basariliEkle);
      void queryClient.invalidateQueries({ queryKey: driverKeys.list(orgId) });
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset(baslangic);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{driver ? F.baslikDuzenle : F.baslikEkle}</DialogTitle>
        </DialogHeader>

        {/* G113 T3 (Dialog v2) — form sütun kabıdır; alanlar DialogBody'de kayar,
            DialogFooter formun içinde ama DialogBody'nin DIŞINDA sabit kalır. */}
        <form
          onSubmit={(e) => void onSubmit(e)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">
              {F.fieldsetler.kimlik}
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField control={form.control} name="name" label={F.alanlar.name.etiket} required className="sm:col-span-2">
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.name.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              {driver && !tcDegistiriliyor ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sofor-form-tc-maskeli">{F.alanlar.nationalId.etiket}</Label>
                  <div className="flex items-center gap-2">
                    <span
                      id="sofor-form-tc-maskeli"
                      className="flex h-11 flex-1 items-center rounded-lg border border-natural-border bg-natural-surface-raised px-3 text-body text-natural-text"
                    >
                      {driver.nationalIdMasked ?? DRIVERS_METIN.liste.bosHucre}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setTcDegistiriliyor(true);
                        form.setValue('nationalId', '');
                      }}
                    >
                      {F.tcDegistir}
                    </Button>
                  </div>
                </div>
              ) : (
                <FormField
                  control={form.control}
                  name="nationalId"
                  label={F.alanlar.nationalId.etiket}
                  description={driver ? F.tcDuzenlemeUyarisi : undefined}
                >
                  {(field, meta) => (
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      id={meta.id}
                      placeholder={F.alanlar.nationalId.placeholder}
                      error={meta.invalid}
                      aria-describedby={meta.describedBy}
                    />
                  )}
                </FormField>
              )}

              <FormField control={form.control} name="phone" label={F.alanlar.phone.etiket}>
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    type="tel"
                    placeholder={F.alanlar.phone.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="birthDate" label={F.alanlar.birthDate.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="status" label={F.alanlar.status.etiket} required>
                {(field, meta) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DRIVER_STATUS_VALUES.map((durum) => (
                        <SelectItem key={durum.slug} value={durum.slug}>
                          {durum.etiket}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>

              <FormField control={form.control} name="staffId" label={F.alanlar.staffId.etiket}>
                {(field, meta) => (
                  <Select
                    value={field.value === '' || field.value === undefined ? STAFF_YOK : field.value}
                    onValueChange={(value) => field.onChange(value === STAFF_YOK ? '' : value)}
                  >
                    <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={STAFF_YOK}>{F.alanlar.staffId.belirtilmedi}</SelectItem>
                      {staffOptions.map((staff) => (
                        <SelectItem key={staff.id} value={staff.id}>
                          {staff.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>

              {cokluKampus ? (
                <FormField control={form.control} name="locationId" label={F.alanlar.locationId.etiket}>
                  {(field, meta) => (
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((location) => (
                          <SelectItem key={location.id} value={location.id}>
                            {location.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
              ) : null}

              <FormField control={form.control} name="address" label={F.alanlar.address.etiket} className="sm:col-span-2">
                {(field, meta) => (
                  <Textarea
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.address.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">
              {F.fieldsetler.belgeler}
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField control={form.control} name="licenseClass" label={F.alanlar.licenseClass.etiket}>
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.licenseClass.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="licenseNo" label={F.alanlar.licenseNo.etiket}>
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.licenseNo.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="licenseExpiresAt" label={F.alanlar.licenseExpiresAt.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="srcNo" label={F.alanlar.srcNo.etiket}>
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.srcNo.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="srcExpiresAt" label={F.alanlar.srcExpiresAt.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="psychoExpiresAt" label={F.alanlar.psychoExpiresAt.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="healthReportDate" label={F.alanlar.healthReportDate.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="criminalRecordDate" label={F.alanlar.criminalRecordDate.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">
              {F.fieldsetler.sozlesme}
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField control={form.control} name="company" label={F.alanlar.company.etiket}>
                {(field, meta) => (
                  <Input
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.company.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <div />

              <FormField control={form.control} name="contractStart" label={F.alanlar.contractStart.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="contractEnd" label={F.alanlar.contractEnd.etiket}>
                {(field, meta) => (
                  <DatePicker
                    ref={field.ref}
                    id={meta.id}
                    value={toPickerDate(field.value ?? '')}
                    onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                    onBlur={field.onBlur}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>

              <FormField control={form.control} name="notes" label={F.alanlar.notes.etiket} className="sm:col-span-2">
                {(field, meta) => (
                  <Textarea
                    {...field}
                    id={meta.id}
                    placeholder={F.alanlar.notes.placeholder}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>
            </div>
          </fieldset>
          </DialogBody>

          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {F.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
