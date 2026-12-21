import { lazy, Suspense, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { FileText } from 'lucide-react';
import { childFormSchema, CHILD_STATUSES, type ChildFormInput, type ChildStatus } from '@shared/children';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Checkbox } from '../../../components/ui/checkbox';
import { Switch } from '../../../components/ui/switch';
import { Button } from '../../../components/ui/button';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { useOrganization } from '../../../hooks/use-organization';
import { GuardiansForm } from './guardians-form';
import { PhotoSection } from './photo-section';
import { HealthCard, HealthConsentCheckbox } from './health-card';
import { CHILDREN_METIN } from '../messages';
import { PRIVACY_METIN } from '../../privacy/messages';
import { privacyKeys, fetchChildConsents, consentStatusFor } from '../../privacy/api';

// G26 Bölüm 4 Görev 5 — ortak hukuki metin modalı, HER çağrı yerinde
// `lazy(() => import(...))` + `Suspense` (kart §3.4 zorunluluğu,
// saglik-tablosu.tsx'teki `ResmiYaziModal` kalıbı AYNEN) — giriş chunk'ına statik import YASAK.
const HukukiMetinModal = lazy(() => import('../../privacy/components/hukuki-metin-modal'));

// features/children/components/child-form.tsx — Görev 6: çocuk formu
// (temel + sağlık + sınıf bölümleri). login.tsx/classes-step.tsx kalıbı:
// bileşen KENDİ RHF formunu kurar (zodResolver(childFormSchema)).
//
// SIRALAMA DEĞİŞİKLİĞİ (task-6-brief): tek şema/tek form — guardians alanı
// ŞEMADA DAHİL (childFormSchema zaten guardians min-1 + tam-1-primary
// superRefine içeriyor, G3), ama bu görevde veli EKLEME UI'ı YOK — Veliler
// kartı basit bir yer tutucudur (CHILDREN_METIN.form.velilerYerTutucu). G7
// bu yer tutucuyu `<GuardiansForm control={form.control} />` ile değiştirecek
// (AYNI form context — yeni bir form AÇILMAZ). Bu yüzden guardians'ın
// defaultValues'ı çağıran taraftan (route/test) PROGRAMATİK gelir; superRefine
// hatası ('guardians' path'i INDEX'SİZ olduğundan `errors.guardians.message`
// olarak DOĞRUDAN düz FieldError'dur — dizi elemanı hatası DEĞİL, zodResolver
// davranışı elle doğrulandı) Veliler kartında gösterilir.
//
// zod v4 + zodResolver: childFormSchema'ın guardians[].emergencyPriority alanı
// `trSayi(z.number(…))` (G114-A, @shared/sayi) kalıbındadır. z.preprocess bir ZodPipe
// döndürür ve giriş tipini unknown'a düşürür — classes-step.tsx'teki capacity alanıyla
// AYNI input/output tip ayrışması; bu yüzden `useForm`da `as Resolver<ChildFormInput>`
// daraltması VARDIR (gerekçesi aşağıda, useForm içindeki notta).
//
// DatePicker sözleşmesi (components/ui/date-picker.tsx): value/onChange Date
// TABANLI, form alanı ('YYYY-AA-GG' string, @shared/children birthDateSchema)
// DEĞİL — dönüşüm burada, Controller'ın (FormField render-prop'u) İÇİNDE
// yapılır. Yerel takvim bileşenleriyle kurulur/okunur (UTC PARSE YOK) —
// @shared/children'daki isValidCalendarDate/isFutureDate İLE AYNI yaklaşım
// (saat dilimi kayması riski yok).
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// @shared/children GENDERS/BLOOD_TYPES EXPORT ETMİYOR (yalnız RELATIONS/
// CHILD_STATUSES) — STAFF_METIN'in ROL_SECENEKLERI kalıbıyla AYNI gerekçeyle
// (küçük, yalnız bu ekranın Select'i için) burada YEREL sabitler.
type Gender = NonNullable<ChildFormInput['gender']>;
const GENDERS: Gender[] = ['female', 'male', 'unspecified'];

export interface ChildFormClassOption {
  id: string;
  name: string;
  childCount: number;
  capacity: number | null;
}

export interface ChildFormProps {
  defaultValues?: Partial<ChildFormInput>;
  onSubmit: (values: ChildFormInput) => void;
  submitLabel: string;
  submitting?: boolean;
  // Sınıf seçenekleri PROP'la gelir (route Görev 5'teki classKeys.list
  // sorgusundan besler) — bu bileşen KENDİ sorgusunu ATMAZ.
  classOptions: ChildFormClassOption[];
  // Görev 7 — foto bölümü (PhotoSection) için: create modunda ikisi de null
  // (kayıt henüz yok); edit modunda routes/children/form.tsx fetchChildDetail
  // sonucundan besler. Opsiyonel/varsayılan null — task-6'nın mevcut
  // testlerinin (child-form.test.tsx) bu iki prop'u HİÇ vermeden çağırdığı
  // kullanım BOZULMASIN diye.
  childId?: string | null;
  photoUrl?: string | null;
}

export function ChildForm({
  defaultValues,
  onSubmit,
  submitLabel,
  submitting = false,
  classOptions,
  childId = null,
  photoUrl = null,
}: ChildFormProps) {
  const form = useForm<ChildFormInput>({
    // G22 Faz 4 — MEKANİK ZORUNLU DOKUNUŞ (task-4-report.md'de ayrıca not
    // düşüldü): class-form-dialog.tsx'teki `zodResolver(classFormSchema) as Resolver<ClassFormInput>` dar dönüşümünün AYNI kalıbı (aynı gerekçe
    // sınıfı — orada trSayi(z.number(…)) `capacity` (G114-A), burada trSayi'li
    // emergencyPriority ile .default()'lu
    // isLegalRepresentative/receivesNotifications): zodResolver'ın statik
    // çıkarımı ChildFormInput'la satır satır uyuşmuyor ("Two different
    // types with this name exist, but they are unrelated" — tsc ile
    // doğrulandı, guardianItemSchema'nın YENİ default()'lu iki alanı
    // OUTPUT'ta zorunlu/non-optional olduğundan zodResolver'ın kendi statik
    // çıkarımıyla ÇAKIŞIYOR). `as Resolver<ChildFormInput>` KORUNAN tek
    // değişiklik — davranış AYNI (zodResolver çalışma zamanında HİÇ
    // değişmedi, yalnız TS'in iki farklı-ama-yapısal-olarak-eşdeğer
    // Resolver tipini AYNI saymasını sağlar).
    resolver: zodResolver(childFormSchema) as Resolver<ChildFormInput>,
    // classes-step.tsx'teki "anahtar asla undefined bırakılmaz" ilkesi —
    // yalnız `gender` istisna: Select'in KENDİSİ render sırasında
    // `field.value ?? ''` ile denetimli kalır (aşağıda), RHF alanı optional
    // enum tipiyle (seçilmemiş DURUMU anlamlı) undefined KALABİLİR.
    defaultValues: {
      firstName: defaultValues?.firstName ?? '',
      lastName: defaultValues?.lastName ?? '',
      birthDate: defaultValues?.birthDate ?? '',
      gender: defaultValues?.gender,
      classId: defaultValues?.classId ?? '',
      status: defaultValues?.status ?? 'active',
      photoConsent: defaultValues?.photoConsent ?? false,
      // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — photoConsent İLE AYNI
      // kalıp: schema'da `.default()` YOK, varsayılan BURADA.
      specialEducation: defaultValues?.specialEducation ?? false,
      guardians: defaultValues?.guardians ?? [],
    },
  });

  // Kapasite uyarısı reaktif — seçili sınıf her değiştiğinde yeniden
  // hesaplanır. useWatch (izole re-render) — form.watch yerine tercih edildi.
  const classId = useWatch({ control: form.control, name: 'classId' });
  const selectedClass = classOptions.find((option) => option.id === classId);
  // Global Constraints AYNEN: capacity!=null && childCount>=capacity →
  // uyarı. ENGELLEMEZ — dolu sınıfla submit GEÇER (test kilitler).
  const kapasiteDolu = Boolean(
    selectedClass && selectedClass.capacity !== null && selectedClass.childCount >= selectedClass.capacity,
  );

  // photo-section.tsx'in `photoConsent` prop'u — checkbox anlık değişince
  // FileTrigger'ın disabled durumu reaktif güncellensin diye (classId'deki
  // AYNI useWatch gerekçesi, form.watch DEĞİL).
  const photoConsent = useWatch({ control: form.control, name: 'photoConsent' });

  // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — özel eğitim switch'inin
  // rıza kapısı. `useQuery` KOŞULSUZ çağrılır (erken dönüşlerden ÖNCE, bu
  // bileşen zaten hiç erken dönüş yapmıyor) — health-card.tsx'in `HealthCard`/
  // `HealthConsentCheckbox`'ının AYNI `privacyKeys.consents(orgId, childId)`
  // anahtarıyla açtığı sorguYLA TanStack Query önbelleğini PAYLAŞIR (aynı
  // sayfada ikisi birden monteliyken EK bir ağ isteği ATILMAZ — health-
  // card.tsx başlık yorumundaki "AYNI React Query anahtarını okur" ilkesiyle
  // AYNI). Create modunda (childId=null) `enabled:false` — yeni bir çocuğun
  // consents.subject_id'si HENÜZ VAR OLAMAZ, rıza asla bulunamaz (migration
  // başlığındaki "kapsam YALNIZ UPDATE dalı" gerekçesiyle AYNI), switch bu
  // yüzden create'te hep disabled kalır.
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const consentsQuery = useQuery({
    queryKey: privacyKeys.consents(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildConsents(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  const ozelEgitimRizaVar = consentStatusFor(consentsQuery.data ?? [], 'health_data').granted;

  // G26 Bölüm 4 Görev 5 — fotoğraf rızası hukuki metin modalı. Yalnız
  // `photoConsent` için: `health_data` checkbox'ı health-card.tsx içinde AYRI
  // bir bileşendir (HealthConsentCheckbox) — kart KAPSAM listesi yalnız
  // child-form.tsx'in "KVKK Onayları" kartını (`photoConsent` alanı) "değişecek dosya" sayar, health-card.tsx dahil
  // DEĞİL; bu yüzden o checkbox'a bağlantı eklenmedi (mikro karar, rapora not
  // düşülür).
  const [metinModalAcik, setMetinModalAcik] = useState(false);

  const handleSubmit = form.handleSubmit((values) => {
    onSubmit(values);
  });

  const { alanlar, bolumler } = CHILDREN_METIN.form;
  // G22 Faz 5 (task-5-brief §0-a bulgu 1 kapsamı — BULUNAN İKİNCİ render-
  // yüzeyi-yok kırığı) — `guardians` bir useFieldArray alanı olduğundan
  // @hookform/resolvers'ın toNestErrors'ı ['guardians'] path'ine (bir
  // ALT-ÖĞEYE DEĞİL, dizinin KENDİSİNE) bağlı hataları KOŞULLU YERLEŞTİRİR:
  // en az bir `guardians.N.*` alanı O ANDA MOUNT'lıysa (useFieldArray ≥1
  // satır render ediyorsa → Controller'lar KAYITLIYSA) hata `errors.
  // guardians.root.message`e taşınır; guardians dizisi BOŞSA (0 satır, hiçbir
  // Controller kayıtlı değilse — ör. min(1) "En az bir veli gerekli") hata
  // DOĞRUDAN `errors.guardians.message`e gider (resolvers.module.js:`f()`
  // fonksiyonu — kayıtlı alan adları arasında `^guardians\.\d+` eşleşmesi
  // ARANIR, bulunursa `.root`a sarılır). ÖNCEDEN yalnız `.message` okunuyordu
  // — bu, ≥1 satır varken "tam 1 birincil"/"en az 1 yasal temsilci"
  // superRefine dallarının mesajını EMPİRİK OLARAK HİÇ RENDER ETMİYORDU
  // (jsdom testiyle doğrulandı — task-5-brief §0-a bulgu 1'in "render yüzeyi
  // olmayan path" tarifiyle AYNI kırık ailesi); YALNIZ `.root?.message`e
  // geçmek de min(1) durumunu (0 satır, tests/features/child-form.test.tsx
  // "En az bir veli gerekli") KIRARDI — bu yüzden İKİSİ de okunur.
  const guardiansError = form.formState.errors.guardians?.root?.message ?? form.formState.errors.guardians?.message;

  return (
    <>
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{bolumler.temel}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField control={form.control} name="firstName" label={alanlar.firstName.etiket} required>
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField control={form.control} name="lastName" label={alanlar.lastName.etiket} required>
              {(field, meta) => (
                <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
            <FormField control={form.control} name="birthDate" label={alanlar.birthDate.etiket} required>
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
            <FormField control={form.control} name="gender" label={alanlar.gender.etiket}>
              {(field, meta) => (
                <Select value={field.value ?? ''} onValueChange={(value) => field.onChange(value as Gender)}>
                  <SelectTrigger
                    id={meta.id}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={alanlar.gender.etiket} />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDERS.map((gender) => (
                      <SelectItem key={gender} value={gender}>
                        {CHILDREN_METIN.form.cinsiyetSecenekleri[gender]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField control={form.control} name="classId" label={alanlar.classId.etiket}>
              {(field, meta) => (
                <Select value={field.value ?? ''} onValueChange={field.onChange}>
                  <SelectTrigger
                    id={meta.id}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={alanlar.classId.etiket} />
                  </SelectTrigger>
                  <SelectContent>
                    {classOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField control={form.control} name="status" label={alanlar.status.etiket} required>
              {(field, meta) => (
                <Select value={field.value} onValueChange={(value) => field.onChange(value as ChildStatus)}>
                  <SelectTrigger
                    id={meta.id}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                    onBlur={field.onBlur}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHILD_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {CHILDREN_METIN.durum[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>
          {kapasiteDolu ? (
            <p className="text-caption text-semantic-warning">{CHILDREN_METIN.form.kapasiteUyarisi}</p>
          ) : null}
        </CardContent>
      </Card>

      {/* Dalga 3 Görev 3 — "KVKK Onayları" kartı: photoConsent (childFormSchema'nın
          alanı, upsert_child ile birlikte gider) + health_data rıza checkbox'ı
          (kendi state kaynağı `consents` tablosu — set_consent RPC'sini ANINDA
          çağırır, health-card.tsx başlık yorumu) — hukuki metinler `legal_
          texts` tablosunda, `/settings/kayit/kvkk`'dan yönetilir; bu kart o iki
          rıza kalemini (fotoğraf + sağlık verisi) AYNEN yan yana gösterir. */}
      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{bolumler.kvkk}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <FormField
              className="flex-1"
              control={form.control}
              name="photoConsent"
              label={alanlar.photoConsent.etiket}
            >
              {(field, meta) => (
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            {/* G26 Bölüm 4 Görev 5 — hukuki metin bağlantısı (G08 #2'nin
                gösterim ayağı): checkbox etiketinin yanında ortak modalı açar. */}
            <Button type="button" variant="ghost" size="sm" onClick={() => setMetinModalAcik(true)}>
              <FileText size={13} aria-hidden /> {PRIVACY_METIN.hukukiMetin.metniOkuButonu}
            </Button>
          </div>
          {/* G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — özel eğitim
              switch'i. `disabled` YALNIZ rıza yokKEN VE mevcut değer false
              İKEN devreye girer (`!ozelEgitimRizaVar && !field.value`) —
              geri alma (true→false) rıza durumundan BAĞIMSIZ HER ZAMAN
              serbesttir (sunucu kapısıyla AYNI ilke, migration başlığı:
              "false yazmak ... kapıdan MUAF"). Rıza varken/switch zaten
              açıkken bu koşul false'a düşer, etkileşim serbest kalır.
              Düzeltme turu 2 Minor #5 — create modunda (childId===null)
              AÇIKLAMA metni AYRI: gerçek sebep rıza değil, çocuğun henüz
              kayıtlı OLMAMASI (consents.subject_id henüz atanmamış bir
              children.id'ye bağlı olamaz). */}
          <FormField
            control={form.control}
            name="specialEducation"
            label={CHILDREN_METIN.form.ozelEgitimEtiket}
            description={
              childId === null
                ? CHILDREN_METIN.form.ozelEgitimYeniKayit
                : ozelEgitimRizaVar
                  ? CHILDREN_METIN.form.ozelEgitimAciklama
                  : CHILDREN_METIN.form.ozelEgitimRizaGerekli
            }
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                checked={field.value}
                disabled={!ozelEgitimRizaVar && !field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <HealthConsentCheckbox childId={childId} />
          <PhotoSection childId={childId} photoUrl={photoUrl} photoConsent={photoConsent ?? false} />
        </CardContent>
      </Card>

      {/* Dalga 3 Görev 3 — child_health_profiles'a bağlı "Sağlık" kartı
          (kan grubu + alerji/hastalık çoklu-seçim + 4 metin alanı + özel
          durum); save_health_profile AYRI bir RPC çağrısıyla, upsert_child'dan
          bağımsız kaydeder (health-card.tsx başlık yorumu). Rıza kapalıyken
          TÜM alanlar disabled (fail-closed'un form yüzü). */}
      <HealthCard childId={childId} />

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{bolumler.veliler}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <GuardiansForm control={form.control} />
          {guardiansError ? <p className="text-caption text-semantic-danger">{guardiansError}</p> : null}
        </CardContent>
      </Card>

      <Button type="submit" loading={submitting} className="self-start">
        {submitLabel}
      </Button>
    </form>

    {metinModalAcik ? (
      <Suspense fallback={null}>
        <HukukiMetinModal consentType="photo" open={metinModalAcik} onOpenChange={setMetinModalAcik} />
      </Suspense>
    ) : null}
    </>
  );
}
