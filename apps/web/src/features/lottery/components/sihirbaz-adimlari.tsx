import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch, type Resolver, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { format } from 'date-fns';
import { Link } from 'react-router';
import { FileText } from 'lucide-react';
import {
  applicationV2Schema,
  refinePositionRules,
  LOTTERY_POSITIONS,
  DOGRUDAN_REASON_CODES,
  HAVUZ_DISI_REASON_CODES,
  PRIORITY_FLAG_KEYS,
  type ApplicationV2Input,
  type PositionReasonCode,
  type LotteryPositionValue,
} from '@shared/lottery';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Checkbox } from '../../../components/ui/checkbox';
import { Button } from '../../../components/ui/button';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Textarea } from '../../../components/ui/textarea';
import { Label } from '../../../components/ui/label';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { Skeleton } from '../../../components/ui/skeleton';
import { useOrganization } from '../../../hooks/use-organization';
import { classKeys, fetchClasses } from '../../classes/api';
import { documentKeys, fetchDocumentCatalog } from '../../documents/api';
import { CONSENT_TYPES, type ConsentType } from '../../privacy/api';
import { PRIVACY_METIN } from '../../privacy/messages';
import { formatTarih } from '../../children/messages';
import type { LocationRow } from '../../locations/api';
import { LOTTERY_METIN } from '../messages';

// G45 Faz 3 Görev 10 — ④ Onaylar ve Özet'in ortak hukuki metin modalı,
// o tarihte application-form-dialog.tsx:32-35 İLE AYNI zorunluluk (kart §3.4):
// `lazy(() => import(...))` + `Suspense`, giriş chunk'ına STATİK import YASAK.
const HukukiMetinModal = lazy(() => import('../../privacy/components/hukuki-metin-modal'));

// features/lottery/components/sihirbaz-adimlari.tsx — G45 Faz 3 Görev 8
// (adım 1-2) + Görev 9 (adım 3 — Kura ve Öncelik EKLENDİ; adım 4 Görev 10
// EKLER, bu dosya o görevde bir kez daha GENİŞLETİLİR). Emsal: Y3-3'te silinen ön kayıt
// sihirbazı — host `useState` makinesi + adım başına DAR bir RHF formu, zod geçince
// `onNext(values)` ile host'a döner. `AdimBaslik`/`AdimEylemleri`
// KALIPLARI izlenir; o dosyanın `EtiketListesi`'ndeki ham `<button>`
// (etiket listesi sil düğmesi; G56'da `Button`'a çevrildi) BİLEREK KOPYALANMADI — bu iki adımda
// gerekmiyor, gerekseydi `components/ui/button` kullanılırdı (kart §"ham
// <button>/<input> YASAK").
//
// ŞEMA KAYNAĞI — applicationV2Schema.pick({...}) ÇALIŞMAZ: Görev 7'nin
// şeması `.extend().superRefine()` ile kurulu (bkz. packages/shared/src/
// lottery.ts applicationV2Schema başlık yorumu), zod v4'te `.pick()`
// içeriğinde refinement TAŞIYAN bir ZodObject'i REDDEDER ("` .pick() cannot
// be used on object schemas containing refinements`", ampirik doğrulandı).
// Bunun yerine `.shape.<alan>` erişimi kullanılır — ZodEffects sarmalayıcısı
// bunu şeffaf yansıtır (aynı yer, aynı alan-düzeyi doğrulama kuralları:
// min/max/regex/refine hepsi KORUNUR), yalnız superRefine'ın ÇAPRAZ-alan
// kuralları (ör. specialEducation↔consentHealthData) bu dar şemalara
// TAŞINMAZ — onlar zaten bu iki adımın alanlarını AŞIYOR (consentHealthData
// adım 4'te), E21 gereği host + sunucu CHECK'i son güvenlik ağı.
const cocukAdimiSchema = z.object({
  childFirstName: applicationV2Schema.shape.childFirstName,
  childLastName: applicationV2Schema.shape.childLastName,
  birthDate: applicationV2Schema.shape.birthDate,
  gender: applicationV2Schema.shape.gender,
  // E22 — kutu SERBEST: bugünkü dialogun `ozel_egitim` gerekçesi/sağlık
  // rızasına bağlı kilit (o tarihte application-form-dialog.tsx:161-169,197-205,
  // 252,466-477) burada YOK. Rıza 4. adımda alınıyor; kilit burada kalsaydı
  // kutu HİÇBİR ZAMAN açılamazdı.
  specialEducation: applicationV2Schema.shape.specialEducation,
});
export type CocukAdimiInput = z.infer<typeof cocukAdimiSchema>;

const veliAdimiSchema = z.object({
  guardianName: applicationV2Schema.shape.guardianName,
  guardianPhone: applicationV2Schema.shape.guardianPhone,
  guardianEmail: applicationV2Schema.shape.guardianEmail,
});
export type VeliAdimiInput = z.infer<typeof veliAdimiSchema>;

// ════════════════════════════════════════════════════════════════════
// ③ Kura ve Öncelik — G45 Faz 3 Görev 9. applicationV2Schema.superRefine'ın
// (packages/shared/src/lottery.ts) kurallarından yalnız adım 3'ün ALAN
// KÜMESİNİ (lotteryPosition/positionReasonCode/positionNote/
// ageGroupKeyOverride) ilgilendiren altı tanesi (A1/A2/A3/B/C1/C2) —
// İnceleme düzeltmesi turu 1 (Minor 1) — artık `@shared/lottery`'nin
// `refinePositionRules` SAF fonksiyonu ÇAĞRILARAK uygulanır, İKİNCİ bir elle
// kopya OLARAK DEĞİL (önceki tur burada TAM bir kopya taşıyordu — Görev
// 7'nin şeması değişince adım 3'ün sessizce ıraksama riski vardı). Kural
// E'nin (ozel_egitim⇒specialEducation+consentHealthData) SAĞLIK RIZASI
// yarısı adım 4'ün alanı (consentHealthData) — burada ZORLANAMAZ, Görev
// 10'un tam applicationV2Schema.safeParse'ı son güvenlik ağı; SE yarısı
// host'un E1 uygulamasıyla (basvuru-sihirbazi.tsx) sağlanır.
// ════════════════════════════════════════════════════════════════════
// İnceleme düzeltmesi turu 1 (Important 1) — `note` (applicationSchema'nın
// genel "Not" alanı, `positionNote`'tan AYRI) BURAYA eklendi. Görev 10'un
// ilk teslimi bu alanı HİÇBİR adıma bağlamamıştı — dialogdaki karşılığı
// (o tarihte application-form-dialog.tsx:355-365) priorityFlags'ten hemen sonra,
// "Kura Konumu" bölümünden ÖNCE yaşıyordu; burada Bölüm 2'nin
// (Öncelik ve Sınıf Tercihi) SONUNA eklenir (aşağıdaki JSX). Kontrolör
// kararı: `konumDegisimTemizligi`nin sözleşmesine (üç pozisyon alanı)
// DOKUNULMADI — `note` o fonksiyonun DIŞINDA, düz bir alan-düzeyi ekleme.
const kuraOncelikSchema = z
  .object({
    lotteryPosition: applicationV2Schema.shape.lotteryPosition,
    positionReasonCode: applicationV2Schema.shape.positionReasonCode,
    positionNote: applicationV2Schema.shape.positionNote,
    ageGroupKeyOverride: applicationV2Schema.shape.ageGroupKeyOverride,
    priorityFlags: applicationV2Schema.shape.priorityFlags,
    preferredClassIds: applicationV2Schema.shape.preferredClassIds,
    note: applicationV2Schema.shape.note,
  })
  .superRefine((v, ctx) => refinePositionRules(v, ctx));
export type KuraOncelikAdimiInput = z.infer<typeof kuraOncelikSchema>;

// İnceleme düzeltmesi turu 1 (Important 1) — application-form-dialog.tsx'in
// E2'sinin (o tarihte :181-192) SAF çekirdeği. Önceden bu mantık yalnız KuraOncelikAdimi'nin
// KENDİ `useEffect`'i İÇİNDE gömülüydü; dialogda E2+E3 AYNI formda yaşadığından
// E3'ün (adım 4, Görev 10 — sağlık rızası geri çekilince `lotteryPosition`
// 'havuz'a döner) yazımı E2'yi KASKAD olarak tetikliyordu
// (`positionReasonCode`/`ageGroupKeyOverride`/`positionNote` ÜÇÜ de E3
// TARAFINDAN da temizlenmiş oluyordu). Sihirbazda E2 ve E3 AYRI React ağaçlarında
// yaşadığından (adım 3 unmount olduktan SONRA adım 4/host E3'ü koşar) bu kaskad
// KOPUYORDU — host E3 çalıştığında adım 3'ün `oncekiKonum` kapısı hiç YOK, adım 3
// zaten unmount. ÇÖZÜM: kaskadın HER İKİ tarafı (adım 3'ün kendi E2 efekti VE
// Görev 10'un host E3'ü) AYNI saf fonksiyonu çağırır — `konumDegisimTemizligi`
// `yeniKonum`u ve üç alanın GÜNCEL değerini alır, üçünün DÜZELTİLMİŞ halini
// döner (positionReasonCode HER ZAMAN null · ageGroupKeyOverride yalnız
// yeniKonum≠dogrudan ise null · positionNote YALNIZ yeniKonum==='havuz'
// olunca null). Görev 10'un host E3'ü `deger`i bu fonksiyonla düzeltip
// `lotteryPosition:'havuz'` ile birlikte yazacak — E2/E3 kaskadı TEK
// kaynaktan geri gelir, host ile adım dosyasının İKİSİNDEN de erişilebilir
// (host zaten bu dosyadan `KuraOncelikAdimi`/`KuraOncelikAdimiInput` import
// ediyor, AYNI import satırına eklenir).
export interface KonumDegisimAlanlari {
  positionReasonCode: string | null;
  positionNote: string | null;
  ageGroupKeyOverride: string | null;
}

export function konumDegisimTemizligi(
  yeniKonum: LotteryPositionValue,
  degerler: KonumDegisimAlanlari,
): KonumDegisimAlanlari {
  return {
    positionReasonCode: null,
    ageGroupKeyOverride: yeniKonum === 'dogrudan' ? degerler.ageGroupKeyOverride : null,
    positionNote: yeniKonum === 'havuz' ? null : degerler.positionNote,
  };
}

// o tarihte application-form-dialog.tsx'teki AYNI DatePicker↔RHF köprüsü (:77-87) —
// value/onChange Date TABANLI, form alanı ISO string; dönüşüm Controller
// içinde (UTC PARSE YOK).
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// o tarihte application-form-dialog.tsx:91-92 İLE AYNI yerel sabit (applicationSchema.gender
// opsiyonel enum — @shared/lottery bu değer kümesini AYRICA dışa aktarmıyor).
type Gender = NonNullable<ApplicationV2Input['gender']>;
const GENDERS: Gender[] = ['female', 'male', 'unspecified'];

// o tarihte application-form-dialog.tsx:96-97 İLE AYNI yerel sabit (④ adımının kanal
// seçicisi — GENDERS kalıbının AYNISI).
type Kanal = ApplicationV2Input['consentChannel'];
const CHANNELS: Kanal[] = ['panel', 'paper'];

// Silinen ön kayıt sihirbazının (Y3-3) AdimBaslik kalıbı AYNEN — kart §"Adım başlıkları
// <h2>" (h1-parite bekçisi: sayfanın TEK <h1>'i PageContainer'da, adım
// başlıkları BİLEREK bir kademe altında).
function AdimBaslik({ baslik }: { baslik: string }) {
  return <h2 className="text-title font-semibold text-natural-text">{baslik}</h2>;
}

// Silinen ön kayıt sihirbazının (Y3-3) AdimEylemleri kalıbı AYNEN — sol yuvada ÜÇ olası
// durum: `onBack` VARSA "Geri" düğmesi; yoksa VE `cikisHref` VERİLDİYSE
// (yalnız adım 1 — brief düzeltme turu 1 Bulgu 5, E30) listeye dönen
// ikincil bir bağlantı; ikisi de yoksa boş `<span/>` (düzen korunur, buton
// sağda sabit kalır). `cikisHref` gerçek bir `<Link>` olduğundan —
// KaydedilmemisUyari'nin `useBlocker`'ı router İÇİ HER navigasyonu
// yakaladığından — kirliyken tıklanınca AYNI onay diyaloğunu tetikler.
function AdimEylemleri({
  onBack,
  cikisHref,
  ileriMetni,
  loading,
}: {
  onBack?: () => void;
  cikisHref?: string;
  ileriMetni: string;
  // Görev 10 — 4. adımın "Kaydet" düğmesi host'un saveApplication
  // mutation'ına bağlı (E21: ağ çağrısı host'ta yaşar); adım 1-3'ün kendi
  // `onNext`i asla bir mutation TAŞIMADIĞINDAN bu prop onlarda `undefined`
  // kalır (Button'ın kendi `loading = false` varsayılanı devrede).
  loading?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      {onBack ? (
        <Button type="button" variant="secondary" onClick={onBack} disabled={loading}>
          {LOTTERY_METIN.basvurular.sihirbaz.geri}
        </Button>
      ) : cikisHref ? (
        <Button asChild variant="secondary">
          <Link to={cikisHref}>{LOTTERY_METIN.basvurular.sihirbaz.listeyeDon}</Link>
        </Button>
      ) : (
        <span />
      )}
      <Button type="submit" loading={loading}>
        {ileriMetni}
      </Button>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// ① Çocuk — o tarihte application-form-dialog.tsx:270-313 (childFirstName/
// childLastName/birthDate/gender alan JSX'i) + o tarihte :462-477 (specialEducation,
// AMA `disabled`/`seDisabled` satırları KOPYALANMADI — E22).
// ════════════════════════════════════════════════════════════════════
export interface CocukAdimiProps {
  defaultValues?: Partial<CocukAdimiInput>;
  onNext: (values: CocukAdimiInput) => void;
  // G45 Faz 3 Görev 8 düzeltme turu 1 (Bulgu 1) — host'un `kirli` sinyalinin
  // GERÇEK kaynağı: `onNext` ancak submit'te tetiklenir, ama kullanıcı bir
  // alana yazıp İleri'ye HİÇ basmadan gezinebilir (KaydedilmemisUyari o ana
  // kadar sessiz kalırdı — inceleyici bulgusu, ampirik kanıtlı). RHF'in
  // KENDİ `formState.isDirty`'si host'a her değişimde bildirilir.
  onKirliDegisti?: (kirli: boolean) => void;
  // Bulgu 5 (E30) — yalnız adım 1'in AdimEylemleri sol yuvasında "Listeye
  // Dön" bağlantısı (adım 1'in `onBack`'i YOK, tek çıkış tarayıcı geri
  // tuşuydu). Host `period`'u zaten bildiğinden href'i BURADAN oluşturup
  // geçirir (bu bileşen `period`'u KENDİ TUTMAZ).
  cikisHref?: string;
}
export function CocukAdimi({ defaultValues, onNext, onKirliDegisti, cikisHref }: CocukAdimiProps) {
  const form = useForm<CocukAdimiInput>({
    resolver: zodResolver(cocukAdimiSchema),
    defaultValues: {
      childFirstName: defaultValues?.childFirstName ?? '',
      childLastName: defaultValues?.childLastName ?? '',
      birthDate: defaultValues?.birthDate ?? '',
      gender: defaultValues?.gender,
      specialEducation: defaultValues?.specialEducation ?? false,
    },
  });
  const onSubmit = form.handleSubmit((values) => onNext(values));
  // Hook KOŞULSUZ (kart kuralı) — `onKirliDegisti` verilmese bile efekt
  // HER render'da kurulur, içeride yalnız çağrı opsiyonel (`?.`). Host bu
  // callback'i `useCallback` ile SABİT tutar (basvuru-sihirbazi.tsx) — aksi
  // halde her render'da yeni referans efekti gereksiz yeniden tetiklerdi.
  useEffect(() => {
    onKirliDegisti?.(form.formState.isDirty);
  }, [form.formState.isDirty, onKirliDegisti]);
  const { alanlar, cinsiyetSecenekleri } = LOTTERY_METIN.basvurular.form;
  const { adimlar, ileri, ozelEgitimAciklama } = LOTTERY_METIN.basvurular.sihirbaz;

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <AdimBaslik baslik={adimlar.cocuk} />
      <FormField control={form.control} name="childFirstName" label={alanlar.childFirstName.etiket} required>
        {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
      </FormField>
      <FormField control={form.control} name="childLastName" label={alanlar.childLastName.etiket} required>
        {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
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
            <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
              <SelectValue placeholder={alanlar.gender.etiket} />
            </SelectTrigger>
            <SelectContent>
              {GENDERS.map((gender) => (
                <SelectItem key={gender} value={gender}>
                  {cinsiyetSecenekleri[gender]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>
      {/* E22 — kilitli DEĞİL: `disabled` YOK, işaretlemek her zaman serbest;
          açıklama bugünkü dialogun "önce rızayı işaretle" kilidinden FARKLI. */}
      <FormField
        control={form.control}
        name="specialEducation"
        label={alanlar.specialEducation.etiket}
        description={ozelEgitimAciklama}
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
      <AdimEylemleri ileriMetni={ileri} cikisHref={cikisHref} />
    </form>
  );
}

// ════════════════════════════════════════════════════════════════════
// ② Veli — o tarihte application-form-dialog.tsx:314-335 (guardianName/guardianPhone/
// guardianEmail alan JSX'i, BİREBİR).
// ════════════════════════════════════════════════════════════════════
export interface VeliAdimiProps {
  defaultValues?: Partial<VeliAdimiInput>;
  onNext: (values: VeliAdimiInput) => void;
  // İnceleme düzeltmesi turu 1 (C1) — DEĞER TAŞIYAN geri dönüş: "Geri"
  // düğmesi bu adımı UNMOUNT eder, o ana kadar RHF'de yaşayan (henüz
  // `onNext` ile onaylanmamış) canlı değerler `form.getValues()` ile
  // host'a taşınır — aksi hâlde adım 3'e gidip dönünce burada YAZILAN
  // ama İleri'ye HİÇ basılmamış veri sessizce KAYBOLURDU (host'un
  // `deger`i yalnız `onNext`te güncellenirdi).
  onBack: (values: VeliAdimiInput) => void;
  // CocukAdimiProps.onKirliDegisti İLE AYNI gerekçe (Bulgu 1).
  onKirliDegisti?: (kirli: boolean) => void;
}
export function VeliAdimi({ defaultValues, onNext, onBack, onKirliDegisti }: VeliAdimiProps) {
  const form = useForm<VeliAdimiInput>({
    resolver: zodResolver(veliAdimiSchema),
    defaultValues: {
      guardianName: defaultValues?.guardianName ?? '',
      guardianPhone: defaultValues?.guardianPhone ?? '',
      guardianEmail: defaultValues?.guardianEmail ?? '',
    },
  });
  const onSubmit = form.handleSubmit((values) => onNext(values));
  useEffect(() => {
    onKirliDegisti?.(form.formState.isDirty);
  }, [form.formState.isDirty, onKirliDegisti]);
  const { alanlar } = LOTTERY_METIN.basvurular.form;
  const { adimlar, ileri } = LOTTERY_METIN.basvurular.sihirbaz;

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <AdimBaslik baslik={adimlar.veli} />
      <FormField control={form.control} name="guardianName" label={alanlar.guardianName.etiket} required>
        {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
      </FormField>
      <FormField control={form.control} name="guardianPhone" label={alanlar.guardianPhone.etiket} required>
        {(field, meta) => <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />}
      </FormField>
      <FormField control={form.control} name="guardianEmail" label={alanlar.guardianEmail.etiket}>
        {(field, meta) => (
          <Input
            {...field}
            value={field.value ?? ''}
            type="email"
            id={meta.id}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>
      <AdimEylemleri onBack={() => onBack(form.getValues())} ileriMetni={ileri} />
    </form>
  );
}

// ════════════════════════════════════════════════════════════════════
// ③ Kura ve Öncelik — o tarihte application-form-dialog.tsx:367-503 ("Kura Konumu"
// bölümü o tarihte :371-460 + specialEducation :462-477 SE HARİÇ, E1 host'ta — +
// priorityFlags o tarihte :336-354 + preferredClassIds :479-502) alan JSX'inin
// KAYNAĞI. Spec §7'nin istediği İKİ bölüme ayrılır: "Bu başvuru kuraya
// nasıl girsin?" (konum + gerekçe + not + yaş grubu override — dialogun
// KENDİ kuraKonumuBaslik/kuraKonumuAciklama metni TEKRAR KULLANILIR) ve
// "Öncelik ve Sınıf Tercihi" (priorityFlags + preferredClassIds — dialogda
// AYRI yerlerdeydi, burada TEK bölümde toplanır, messages.ts'e EKLENEN iki
// yeni anahtar `sihirbaz.oncelikBaslik/oncelikAciklama`).
//
// E2 (o tarihte application-form-dialog.tsx:181-192 karşılığı, oncekiKonum kapılı) —
// lotteryPosition GERÇEKTEN değiştiğinde (yalnız GERÇEKTEN — `oncekiKonum`
// state'i "aynı değere yeniden render" ile "kullanıcı değiştirdi"yi ayırır,
// dialogdaki AYNI kapı): positionReasonCode HER ZAMAN null · ageGroupKeyOverride
// yalnız konum≠dogrudan ise null · positionNote YALNIZ 'havuz'a dönüşte null
// (dogrudan↔havuz_disi geçişinde KORUNUR). Bu üçü de kuraOncelikSchema'nın
// KENDİ alan kümesinde yaşadığından (adım 3'ün dar formu bunları TAŞIYABİLİR)
// mekanizma BURADA, bu bileşenin içinde kurulu — E1'in (aşağıda) aksine adım
// 3 → adım 1 sınırını AŞMIYOR. Canlı temizlik ZORUNLU: JSX konum='havuz'
// olunca gerekçe FormField'ını TAMAMEN kaldırıyor (aşağıda), temizlik
// olmasaydı gizli alanın eski değeri kural A1'i (havuz⇒null) SESSİZCE
// ihlal eder, kullanıcı görünmeyen bir hatayla "İleri"de TIKANIRDI.
export interface KuraOncelikAdimiProps {
  defaultValues?: Partial<KuraOncelikAdimiInput>;
  onNext: (values: KuraOncelikAdimiInput) => void;
  // İnceleme düzeltmesi turu 1 (C1) — VeliAdimiProps.onBack İLE AYNI
  // gerekçe: değer taşıyan geri dönüş, aksi hâlde adım 4'e gidip
  // "Düzenle" ile buraya dönüldüğünde İleri'ye HİÇ basılmamış canlı
  // değişiklikler kaybolurdu.
  onBack: (values: KuraOncelikAdimiInput) => void;
  // CocukAdimiProps.onKirliDegisti İLE AYNI gerekçe (Bulgu 1, Görev 8).
  onKirliDegisti?: (kirli: boolean) => void;
}
export function KuraOncelikAdimi({ defaultValues, onNext, onBack, onKirliDegisti }: KuraOncelikAdimiProps) {
  // child-form.tsx/health-card.tsx emsali — orgId PROP'la DEĞİL, doğrudan
  // hook'tan (host/route'u orgId taşımak için genişletmemek için — bu
  // görevin dosya ayak izini küçük tutar, dialogun kendi orgId PROP'u
  // yalnız applications.tsx'in KENDİ zaten elinde tuttuğu değeri geçirdiği
  // için pratikti, sihirbazda aynı pratiklik yok).
  const { organization } = useOrganization();
  const orgId = organization?.organizationId ?? '';

  const form = useForm<KuraOncelikAdimiInput>({
    resolver: zodResolver(kuraOncelikSchema) as Resolver<KuraOncelikAdimiInput>,
    defaultValues: {
      lotteryPosition: defaultValues?.lotteryPosition ?? 'havuz',
      positionReasonCode: defaultValues?.positionReasonCode ?? null,
      positionNote: defaultValues?.positionNote ?? null,
      ageGroupKeyOverride: defaultValues?.ageGroupKeyOverride ?? null,
      priorityFlags: defaultValues?.priorityFlags ?? {},
      preferredClassIds: defaultValues?.preferredClassIds ?? [],
      note: defaultValues?.note ?? '',
    },
  });
  const lotteryPosition = useWatch({ control: form.control, name: 'lotteryPosition' });
  const positionReasonCode = useWatch({ control: form.control, name: 'positionReasonCode' });

  // İnceleme düzeltmesi turu 1 (Important 1) — Görev 10'un host E3'ü adım 3
  // UNMOUNT olduktan SONRA `deger`i düzeltir; bu düzeltme adım 3'ün KENDİ
  // `oncekiKonum` kapısına HİÇ ULAŞAMAZ (adım 3 zaten yok). Somut senaryo:
  // adım 3'te dogrudan+ozel_egitim+yaş grubu override gir → İleri → adım
  // 4'te sağlık rızasını geri çek (E3: lotteryPosition='havuz'+
  // positionReasonCode=null, AMA ageGroupKeyOverride E3'ün DIŞINDA kalır) →
  // Geri'ye basıp adım 3'e dönünce: konum 'havuz' (override alanı JSX'te
  // YOK, `lotteryPosition==='dogrudan'` DEĞİL), ama `ageGroupKeyOverride`
  // hâlâ eski değeri taşıyor — kural C1'i ihlal eder VE hata GÖRÜNMEZ (ilgili
  // FormField zaten render edilmiyor). `onInvalid` dalı BUNU yakalar: hata
  // GİZLİ bir alana düşüyorsa yalnız O ALANI temizler + görünür bir uyarı
  // gösterir (aşağıda `UyariKutusu`) — "İleri" düğmesi asla sessizce ölmez.
  //
  // İnceleme düzeltmesi turu 2 (Important, gerileme düzeltmesi) —
  // `konumDegisimTemizligi` BURADA ARTIK ÇAĞRILMAZ: o fonksiyon "konum
  // DEĞİŞİRSE bu alanlar ne olmalı" sorusuna cevap verir (positionReasonCode'u
  // KOŞULSUZ null döner), ama burada konum DEĞİŞMEDİ — veri bayat. İki farklı
  // niyeti (canlı konum-geçişi temizliği vs. bayat/gizli-alan kurtarması)
  // AYNI fonksiyona bindirmek FAZLA temizliğe yol açıyordu: `havuz_disi` +
  // GÖRÜNÜR VE GEÇERLİ bir gerekçe + yetim `ageGroupKeyOverride` durumunda
  // ikinci koşul (`lotteryPosition!=='dogrudan' && errors.ageGroupKeyOverride`)
  // tetiklenince `konumDegisimTemizligi` gerekçeyi de SİLİYORDU — kullanıcının
  // GÖRÜNÜR, DOĞRU seçimi yok oluyor, yerine YENİ bir görünür hata (A3, "Bir
  // gerekçe seç") çıkıyordu. Artık iki hata sınıfı AYRI AYRI tespit edilir ve
  // yalnız GİZLİ VE HATALI olan alan(lar) temizlenir; görünür bir seçim asla
  // silinmez.
  const [gizliHataUyarisi, setGizliHataUyarisi] = useState(false);
  const onInvalid = (errors: FieldErrors<KuraOncelikAdimiInput>) => {
    const gizliReason = lotteryPosition === 'havuz' && (Boolean(errors.positionReasonCode) || Boolean(errors.positionNote));
    const gizliOverride = lotteryPosition !== 'dogrudan' && Boolean(errors.ageGroupKeyOverride);
    setGizliHataUyarisi(gizliReason || gizliOverride);
    if (gizliReason) {
      form.setValue('positionReasonCode', null, { shouldValidate: false });
      form.setValue('positionNote', null, { shouldValidate: false });
    }
    if (gizliOverride) {
      form.setValue('ageGroupKeyOverride', null, { shouldValidate: false });
    }
  };
  const onSubmit = form.handleSubmit((values) => {
    setGizliHataUyarisi(false);
    onNext(values);
  }, onInvalid);
  useEffect(() => {
    onKirliDegisti?.(form.formState.isDirty);
  }, [form.formState.isDirty, onKirliDegisti]);

  // E2 — oncekiKonum kapısı o tarihte application-form-dialog.tsx:181 İLE BİREBİR AYNI
  // desen: başlangıç değeri lotteryPosition'ın KENDİSİ (mount anında "henüz
  // değişmedi"), effect yalnız GERÇEK bir değişimde çalışır — kapı
  // kaldırılırsa (mutasyon) her render'da (ör. priorityFlags checkbox'ına
  // tıklanınca bile) gerekçe SESSİZCE temizlenir. Temizlik gövdesi ARTIK
  // `konumDegisimTemizligi` — Minor 1/Important 1 düzeltmesi, iki elle kopya
  // YERİNE tek fonksiyon. ⚠ Görev 9 düzeltme turu 2'den beri `onInvalid`
  // (yukarıda) bu fonksiyonu ARTIK ÇAĞIRMIYOR (iki farklı niyeti — canlı
  // konum-geçişi temizliği vs. bayat/gizli-alan kurtarması — AYNI fonksiyona
  // bindirmenin sakıncası, o bloğun kendi yorumu) — `konumDegisimTemizligi`nin
  // BUGÜNKÜ ikinci çağıranı Görev 10'un host E3'ü (basvuru-sihirbazi.tsx).
  const [oncekiKonum, setOncekiKonum] = useState(lotteryPosition);
  useEffect(() => {
    if (lotteryPosition === oncekiKonum) return;
    setOncekiKonum(lotteryPosition);
    const temiz = konumDegisimTemizligi(lotteryPosition, form.getValues());
    form.setValue('positionReasonCode', temiz.positionReasonCode, { shouldValidate: false });
    form.setValue('ageGroupKeyOverride', temiz.ageGroupKeyOverride, { shouldValidate: false });
    form.setValue('positionNote', temiz.positionNote, { shouldValidate: false });
  }, [lotteryPosition, oncekiKonum, form]);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId),
    queryFn: () => fetchClasses(orgId),
    enabled: Boolean(orgId),
  });
  const classOptions = classesQuery.data ?? [];

  const {
    alanlar,
    konumSecenekleri,
    konumAciklamalari,
    gerekceSecenekleri,
    gerekceNotZorunlu,
    kuraKonumuBaslik,
    kuraKonumuAciklama,
  } = LOTTERY_METIN.basvurular.form;
  const { oncelikBayraklari } = LOTTERY_METIN.basvurular;
  const { tekrarDene } = LOTTERY_METIN.hata;
  const {
    adimlar,
    ileri,
    oncelikBaslik,
    oncelikAciklama,
    tutarsizVeriUyarisi,
    siniflarBos,
    siniflarHata,
  } = LOTTERY_METIN.basvurular.sihirbaz;

  const gerekceKodlari: readonly PositionReasonCode[] =
    lotteryPosition === 'dogrudan'
      ? DOGRUDAN_REASON_CODES
      : lotteryPosition === 'havuz_disi'
        ? HAVUZ_DISI_REASON_CODES
        : [];

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <AdimBaslik baslik={adimlar.kuraOncelik} />

      {/* Important 1 — `onInvalid` gizli bir alanda hata bulunca burayı
          açar (aşağıdaki `gizliHataUyarisi`); alan OTOMATİK temizlendiği
          için ikinci "İleri" tıklaması artık geçer. */}
      {gizliHataUyarisi ? <UyariKutusu tone="danger">{tutarsizVeriUyarisi}</UyariKutusu> : null}

      {/* Bölüm 1 — "Bu başvuru kuraya nasıl girsin?" (spec §7). */}
      <div className="flex flex-col gap-3">
        <div>
          <h3 className="text-subtitle font-semibold text-natural-text">{kuraKonumuBaslik}</h3>
          <p className="mt-1 text-body text-natural-text-secondary">{kuraKonumuAciklama}</p>
        </div>
        <FormField control={form.control} name="lotteryPosition" label={alanlar.lotteryPosition.etiket}>
          {(field, meta) => (
            <RadioGroup
              id={meta.id}
              value={field.value}
              onValueChange={field.onChange}
              className="flex flex-col gap-3"
            >
              {LOTTERY_POSITIONS.map((konum) => {
                const radioId = `${meta.id}-${konum}`;
                return (
                  <div key={konum} className="flex items-start gap-2">
                    <RadioGroupItem id={radioId} value={konum} className="mt-0.5" />
                    <Label htmlFor={radioId} className="flex flex-col gap-0.5 font-normal">
                      <span className="text-body font-semibold text-natural-text">{konumSecenekleri[konum]}</span>
                      <span className="text-caption text-natural-text-muted">{konumAciklamalari[konum]}</span>
                    </Label>
                  </div>
                );
              })}
            </RadioGroup>
          )}
        </FormField>

        {lotteryPosition !== 'havuz' ? (
          <>
            <FormField
              control={form.control}
              name="positionReasonCode"
              label={alanlar.positionReasonCode.etiket}
              required
            >
              {(field, meta) => (
                <Select value={field.value ?? ''} onValueChange={(value) => field.onChange(value)}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue placeholder={alanlar.positionReasonCode.etiket} />
                  </SelectTrigger>
                  <SelectContent>
                    {gerekceKodlari.map((kod) => (
                      <SelectItem key={kod} value={kod}>
                        {gerekceSecenekleri[kod]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField
              control={form.control}
              name="positionNote"
              label={alanlar.positionNote.etiket}
              required={positionReasonCode === 'okul_karari' || positionReasonCode === 'diger'}
              description={
                positionReasonCode === 'okul_karari' || positionReasonCode === 'diger' ? gerekceNotZorunlu : undefined
              }
            >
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
          </>
        ) : null}

        {lotteryPosition === 'dogrudan' ? (
          <FormField
            control={form.control}
            name="ageGroupKeyOverride"
            label={alanlar.ageGroupKeyOverride.etiket}
            description={alanlar.ageGroupKeyOverride.aciklama}
          >
            {(field, meta) => (
              <Input
                {...field}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value || null)}
                id={meta.id}
                className="max-w-48"
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        ) : null}
      </div>

      {/* Bölüm 2 — "Öncelik ve Sınıf Tercihi" (spec §7). */}
      <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-4">
        <div>
          <h3 className="text-subtitle font-semibold text-natural-text">{oncelikBaslik}</h3>
          <p className="mt-1 text-body text-natural-text-secondary">{oncelikAciklama}</p>
        </div>
        <FormField control={form.control} name="priorityFlags" label={alanlar.priorityFlags.etiket}>
          {(field, meta) => (
            <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
              {PRIORITY_FLAG_KEYS.map((key) => {
                const checkboxId = `${meta.id}-${key}`;
                return (
                  <div key={key} className="flex items-center gap-2">
                    <Checkbox
                      id={checkboxId}
                      checked={field.value?.[key] ?? false}
                      onCheckedChange={(next) => field.onChange({ ...field.value, [key]: next === true })}
                    />
                    <Label htmlFor={checkboxId}>{oncelikBayraklari[key]}</Label>
                  </div>
                );
              })}
            </div>
          )}
        </FormField>
        <FormField control={form.control} name="preferredClassIds" label={alanlar.preferredClassIds.etiket}>
          {(field, meta) => (
            <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
              {/* Minor 3 — dört durum (kart §"her ekranda 4 durum"): dialogda
                  bu sorgunun yükleniyor/hata/boş dalı YOKTU (küçük bir modal
                  içi checkbox listesiydi); sihirbaz TAM SAYFA olduğundan
                  kural burada daha güçlü uygulanır. */}
              {classesQuery.isPending ? (
                <>
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </>
              ) : classesQuery.isError ? (
                <div className="flex items-center gap-2">
                  <span className="text-caption text-natural-text-secondary">{siniflarHata}</span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => void classesQuery.refetch()}>
                    {tekrarDene}
                  </Button>
                </div>
              ) : classOptions.length === 0 ? (
                <span className="text-caption text-natural-text-muted">{siniflarBos}</span>
              ) : (
                classOptions.map((sinif) => {
                  const checkboxId = `${meta.id}-${sinif.id}`;
                  const checked = field.value.includes(sinif.id);
                  return (
                    <div key={sinif.id} className="flex items-center gap-2">
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        onCheckedChange={(next) => {
                          const nextIds =
                            next === true ? [...field.value, sinif.id] : field.value.filter((id) => id !== sinif.id);
                          field.onChange(nextIds);
                        }}
                      />
                      <Label htmlFor={checkboxId}>{sinif.name}</Label>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </FormField>
        {/* İnceleme düzeltmesi turu 1 (I1) — o tarihte application-form-dialog.tsx:355-365'in
            genel "Not" alanı (`positionNote`'tan AYRI — kura gerekçe notu
            DEĞİL). Görev 10'un ilk teslimi bu alanı hiçbir adıma bağlamamıştı,
            üründe erişilemez hâle geliyordu. Etiket ZATEN VAR
            (`alanlar.note.etiket`), yeniden yazılmadı. */}
        <FormField control={form.control} name="note" label={alanlar.note.etiket}>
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
      </div>

      <AdimEylemleri onBack={() => onBack(form.getValues())} ileriMetni={ileri} />
    </form>
  );
}

// ════════════════════════════════════════════════════════════════════
// ④ Onaylar ve Özet — G45 Faz 3 Görev 10. application-form-dialog.tsx'in
// "KVKK Onayları" bölümünün (o tarihte :505-574) BİREBİR TAŞINDIĞI yer + adım ①②③'ün
// verisinin SALT-OKUNUR künye özeti (E23 — AdimPatikasi TIKLANAMAZ, dönüş
// her blokun KENDİ "Düzenle" düğmesiyle) + K-G45-1'in belge bilgi şeridi +
// E30'un salt-okunur dönem satırı.
//
// ⚠ E3 (o tarihte application-form-dialog.tsx:197-205 — "sağlık rızası geri çekilirse
// specialEducation+konum sıfırlanır") BURADA UYGULANMAZ — host'ta yaşar
// (basvuru-sihirbazi.tsx `applyE3SaglikRizasiGeriCekildi`), çünkü
// specialEducation adım ①'in, lotteryPosition/positionReasonCode/
// positionNote/ageGroupKeyOverride adım ③'ün alanı (E21 — çapraz-adım
// kuplajı host'ta yaşar, dosya başı yorumu). Bu bileşen yalnız KENDİ
// consentHealthData'sının GEÇİŞİNİ (true→false, KONTROLÖR KARARI 1 — YOKLUĞA
// değil GERİ ÇEKİLMEYE bağlı) izler ve host'a `onSaglikRizasiGeriCekildi()`
// ile haber verir.
// ════════════════════════════════════════════════════════════════════
const onaylarOzetSchema = z.object({
  consentKvkkAydinlatma: applicationV2Schema.shape.consentKvkkAydinlatma,
  consentPhoto: applicationV2Schema.shape.consentPhoto,
  consentHealthData: applicationV2Schema.shape.consentHealthData,
  consentChannel: applicationV2Schema.shape.consentChannel,
});
export type OnaylarOzetAdimiInput = z.infer<typeof onaylarOzetSchema>;

// Künye bloğu — h3 başlık + "Düzenle" düğmesi (E23) + salt-okunur satırlar
// (<dl>, form alanı TEKRARI DEĞİL — bu blok hiçbir zaman bir <input>/
// <select> render ETMEZ).
function OzetBlok({ baslik, onDuzenle, children }: { baslik: string; onDuzenle: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-subtitle font-semibold text-natural-text">{baslik}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onDuzenle}>
          {LOTTERY_METIN.basvurular.duzenle}
        </Button>
      </div>
      <dl className="flex flex-col gap-1.5">{children}</dl>
    </div>
  );
}

function OzetSatir({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-body">
      <dt className="text-natural-text-secondary">{etiket}</dt>
      <dd className="font-medium text-natural-text">{deger}</dd>
    </div>
  );
}

export interface OnaylarOzetAdimiProps {
  // Host'un TÜM birikmiş değeri (üç adımın verisi + bu adımın kendi
  // consent* alanları) — künye blokları + belge şeridinin specialEducation
  // koşulu + bu adımın kendi RHF defaultValues'i BURADAN okunur.
  deger: ApplicationV2Input;
  // E23 — bir künye bloğunun "Düzenle" düğmesi ilgili adıma döner (host
  // `setAdimNo` çağırır; AdimPatikasi'nin KENDİSİ tıklanamaz kalır).
  // İnceleme düzeltmesi turu 1 (C1, Critical) — DEĞER TAŞIYAN geri dönüş:
  // "Düzenle" bu adımı UNMOUNT eder; bu adımın dört consent* alanı yalnız
  // `onNext`te (gönderim) host'a yazılıyordu, ara-navigasyonlarda (Düzenle/
  // Geri) KAYBOLUYORDU — PROBE-B (KVKK+fotoğraf işaretle → Düzenle → adım
  // 1 → İleri×3 → adım 4: ikisi de UNCHECKED) ve daha ağır PROBE-D
  // (sağlık rızasını GERİ ÇEK → E3 çalışır → Düzenle turu → rıza kutusu
  // yeniden CHECKED, DB'ye consentHealthData=true YAZILIR — kullanıcının
  // AÇIKÇA geri çektiği bir rıza kayıtta YAŞAMAYA DEVAM EDER). Artık her
  // "Düzenle" çağrısı `form.getValues()`'ı da taşır, host bunu `deger`e
  // MERGE eder.
  onDuzenle: (adim: 1 | 2 | 3, values: OnaylarOzetAdimiInput) => void;
  // KONTROLÖR KARARI 1/3 — sağlık rızası true'dan false'a GERÇEKTEN
  // geçtiğinde (yokluk DEĞİL) host'a haber verir; host `deger`i
  // `applyE3SaglikRizasiGeriCekildi` ile düzeltir (specialEducation sıfırlanır,
  // gerekçe 'ozel_egitim' idiyse konum 'havuz'a döner — kaskad
  // `konumDegisimTemizligi` ÜZERİNDEN, basvuru-sihirbazi.tsx).
  onSaglikRizasiGeriCekildi: () => void;
  // CocukAdimiProps.onKirliDegisti İLE AYNI gerekçe (Bulgu 1, Görev 8).
  onKirliDegisti?: (kirli: boolean) => void;
  // C1 İLE AYNI gerekçe — "Geri" de bu adımı UNMOUNT eder.
  onBack: (values: OnaylarOzetAdimiInput) => void;
  // KONTROLÖR KARARI 2 — bu adımın dar şeması (yalnız dört consent* alanı)
  // Kural D/E'yi ZORLAYAMAZ; host `onNext` içinde TAM applicationV2Schema.
  // safeParse'ını koşar, düşerse `gonderimHatalari`yı doldurup BURAYA geri
  // basar (ağ çağrısı YAPILMAZ) — E21 (host = ağ çağrısı + çapraz doğrulama).
  onNext: (values: OnaylarOzetAdimiInput) => void;
  // Host'un saveApplication mutation'ı — "Kaydet" düğmesinin loading durumu.
  loading?: boolean;
  gonderimHatalari?: string[];
  // G114 Koşu D (C15 / KK17) — kampüs alanı: host YALNIZ birden çok AKTİF kampüslü okulda verir;
  // verilmezse alan çizilmez. Kampüs `ApplicationV2Input`a (@shared/lottery) girmediği için durum
  // host'ta yaşar — bu adım useLocations ÇAĞIRMAZ, seçenekleri (yalnız aktif kampüsler), seçili
  // değeri, değişim işleyicisini ve gönderimdeki "gerekli" hatasını prop olarak alır.
  kampus?: {
    secenekler: LocationRow[];
    deger: string;
    onDegistir: (kampusId: string) => void;
    hata: string | null;
  };
}

export function OnaylarOzetAdimi({
  deger,
  onDuzenle,
  onSaglikRizasiGeriCekildi,
  onKirliDegisti,
  onBack,
  onNext,
  loading,
  gonderimHatalari,
  kampus,
}: OnaylarOzetAdimiProps) {
  // KuraOncelikAdimi İLE AYNI "child-form.tsx/health-card.tsx emsali" —
  // orgId doğrudan hook'tan (belge katalog sorgusu için).
  const { organization } = useOrganization();
  const orgId = organization?.organizationId ?? '';
  // G26 Bölüm 4 Görev 5 kalıbı AYNEN (o tarihte application-form-dialog.tsx:141) —
  // hangi tip için hukuki metin modalı açık.
  const [metinTuru, setMetinTuru] = useState<ConsentType | null>(null);

  const form = useForm<OnaylarOzetAdimiInput>({
    // kuraOncelikSchema İLE AYNI gerekçe (yukarıda) — dört alanın hepsi
    // `.default(...)` taşıyor (applicationV2Schema.shape.consent*), zod'un
    // INPUT tipini (hepsi opsiyonel) useForm'un OUTPUT beklentisinden
    // (hepsi zorunlu) ayrıştırır — Resolver-cast gerekir.
    resolver: zodResolver(onaylarOzetSchema) as Resolver<OnaylarOzetAdimiInput>,
    defaultValues: {
      consentKvkkAydinlatma: deger.consentKvkkAydinlatma,
      consentPhoto: deger.consentPhoto,
      consentHealthData: deger.consentHealthData,
      consentChannel: deger.consentChannel,
    },
  });
  const consentHealthData = useWatch({ control: form.control, name: 'consentHealthData' });
  const onSubmit = form.handleSubmit((values) => onNext(values));
  useEffect(() => {
    onKirliDegisti?.(form.formState.isDirty);
  }, [form.formState.isDirty, onKirliDegisti]);

  // KONTROLÖR KARARI 1 — E2'nin oncekiKonum kapısı İLE AYNI desen (yukarıda,
  // KuraOncelikAdimi): başlangıç değeri consentHealthData'nın KENDİSİ (mount
  // anında "henüz değişmedi" — düzenleme modunda ZATEN true gelen bir rızayı
  // SESSİZCE geri çekmez), effect yalnız GERÇEK bir değişimde çalışır VE
  // yalnız true→false geçişinde host'a haber verir (false'tan mount olup hiç
  // true olmadan kalmak — "yokluk" — TETİKLEMEZ; Kural D'nin görünür hatası
  // bu durumu host'un safeParse kapısında YAKALAR, bkz. dosya başı yorumu).
  const [oncekiSaglikRizasi, setOncekiSaglikRizasi] = useState(consentHealthData);
  useEffect(() => {
    if (consentHealthData === oncekiSaglikRizasi) return;
    const geriCekildi = oncekiSaglikRizasi === true && consentHealthData === false;
    setOncekiSaglikRizasi(consentHealthData);
    if (geriCekildi) onSaglikRizasiGeriCekildi();
  }, [consentHealthData, oncekiSaglikRizasi, onSaglikRizasiGeriCekildi]);

  // K-G45-1 — evrak SORULMAZ, yalnız bilgi şeridi: aktif+zorunlu satırlar +
  // (specialEducation işaretliyse) kosul==='ozel_egitim' (RAM) satırı.
  const catalogQuery = useQuery({
    queryKey: documentKeys.catalog(orgId),
    queryFn: () => fetchDocumentCatalog(orgId),
    enabled: Boolean(orgId),
  });
  const belgeler = (() => {
    const gosterilecekler = new Map<string, string>();
    for (const satir of catalogQuery.data ?? []) {
      if (!satir.aktif) continue;
      const zorunluMu = satir.zorunluluk === 'zorunlu';
      const ramMi = deger.specialEducation && satir.kosul === 'ozel_egitim';
      if (zorunluMu || ramMi) gosterilecekler.set(satir.docType, satir.etiket);
    }
    return [...gosterilecekler.values()];
  })();

  const {
    alanlar,
    cinsiyetSecenekleri,
    konumSecenekleri,
    gerekceSecenekleri,
    kanalSecenekleri,
    kvkkBaslik,
    kvkkAciklama,
    kaydet,
  } = LOTTERY_METIN.basvurular.form;
  const { oncelikBayraklari, donemSecici } = LOTTERY_METIN.basvurular;
  const { adimlar, onaylarOzet: OO } = LOTTERY_METIN.basvurular.sihirbaz;
  const { tekrarDene } = LOTTERY_METIN.hata;

  const gerekceKodu = deger.positionReasonCode;
  const oncelikMetni = PRIORITY_FLAG_KEYS.filter((key) => Boolean(deger.priorityFlags[key]))
    .map((key) => oncelikBayraklari[key])
    .join(', ');

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <AdimBaslik baslik={adimlar.onaylarOzet} />

      {gonderimHatalari && gonderimHatalari.length > 0 ? (
        <UyariKutusu tone="danger" baslik={OO.gonderimHatasiBaslik}>
          <ul className="flex flex-col gap-0.5">
            {gonderimHatalari.map((mesaj) => (
              <li key={mesaj}>{mesaj}</li>
            ))}
          </ul>
        </UyariKutusu>
      ) : null}

      {/* E30 — dönem SALT-OKUNUR bilgi, sorulmaz (kullanıcıya değiştirtilmez). */}
      <div className="flex items-center justify-between gap-3 rounded-lg border border-natural-border-subtle bg-natural-surface px-3 py-2 text-body">
        <span className="font-semibold text-natural-text-secondary">{donemSecici}</span>
        <span className="text-natural-text">{deger.period}</span>
      </div>

      {/* G114 Koşu D (C15 / KK17) — kampüs: birden çok aktif kampüslü okulda dönem satırının
          altında, ilk künye bloğunun üstünde; seçilmeden gönderilemez (host hata verir). */}
      {kampus ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="basvuru-sihirbazi-kampus" required>
            {alanlar.locationId.etiket}
          </Label>
          <Select value={kampus.deger} onValueChange={kampus.onDegistir}>
            <SelectTrigger
              id="basvuru-sihirbazi-kampus"
              error={kampus.hata !== null}
              aria-describedby={kampus.hata ? 'basvuru-sihirbazi-kampus-hata' : undefined}
            >
              <SelectValue placeholder={alanlar.locationId.secilmedi} />
            </SelectTrigger>
            <SelectContent>
              {kampus.secenekler.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {kampus.hata ? (
            <p id="basvuru-sihirbazi-kampus-hata" role="alert" className="text-caption text-semantic-danger">
              {kampus.hata}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Çocuk künyesi — o tarihte application-form-dialog.tsx:270-313/462-477 alan
          JSX'inin DEĞİL, DEĞERİNİN özeti. */}
      <OzetBlok baslik={adimlar.cocuk} onDuzenle={() => onDuzenle(1, form.getValues())}>
        <OzetSatir etiket={alanlar.childFirstName.etiket} deger={`${deger.childFirstName} ${deger.childLastName}`.trim()} />
        <OzetSatir etiket={alanlar.birthDate.etiket} deger={formatTarih(deger.birthDate)} />
        <OzetSatir etiket={alanlar.gender.etiket} deger={deger.gender ? cinsiyetSecenekleri[deger.gender] : OO.bosDeger} />
        <OzetSatir etiket={alanlar.specialEducation.etiket} deger={deger.specialEducation ? OO.evet : OO.hayir} />
      </OzetBlok>

      {/* Veli künyesi — o tarihte application-form-dialog.tsx:314-335. */}
      <OzetBlok baslik={adimlar.veli} onDuzenle={() => onDuzenle(2, form.getValues())}>
        <OzetSatir etiket={alanlar.guardianName.etiket} deger={deger.guardianName} />
        <OzetSatir etiket={alanlar.guardianPhone.etiket} deger={deger.guardianPhone} />
        <OzetSatir etiket={alanlar.guardianEmail.etiket} deger={deger.guardianEmail || OO.bosDeger} />
      </OzetBlok>

      {/* Kura ve Öncelik künyesi — o tarihte application-form-dialog.tsx:367-503. */}
      <OzetBlok baslik={adimlar.kuraOncelik} onDuzenle={() => onDuzenle(3, form.getValues())}>
        <OzetSatir etiket={alanlar.lotteryPosition.etiket} deger={konumSecenekleri[deger.lotteryPosition]} />
        {gerekceKodu ? (
          <OzetSatir
            etiket={alanlar.positionReasonCode.etiket}
            deger={gerekceSecenekleri[gerekceKodu as PositionReasonCode]}
          />
        ) : null}
        {deger.positionNote ? <OzetSatir etiket={alanlar.positionNote.etiket} deger={deger.positionNote} /> : null}
        {deger.ageGroupKeyOverride ? (
          <OzetSatir etiket={alanlar.ageGroupKeyOverride.etiket} deger={deger.ageGroupKeyOverride} />
        ) : null}
        <OzetSatir etiket={alanlar.priorityFlags.etiket} deger={oncelikMetni || OO.bosDeger} />
        <OzetSatir
          etiket={alanlar.preferredClassIds.etiket}
          deger={deger.preferredClassIds.length > 0 ? String(deger.preferredClassIds.length) : OO.bosDeger}
        />
        {/* İnceleme düzeltmesi turu 1 (I1) — genel "Not" alanı adım 3'ün
            (Bölüm 2) SONUNA eklendi, künyede de aynı yerde salt-okunur
            gösterilir (kullanıcı gönderimden önce ne yazdığını görsün). */}
        {deger.note ? <OzetSatir etiket={alanlar.note.etiket} deger={deger.note} /> : null}
      </OzetBlok>

      {/* G26 Bölüm 4 Görev 3/5 — "KVKK Onayları" bölümü,
          o tarihte application-form-dialog.tsx:505-574'ün BİREBİR TAŞINDIĞI yer (dialog Görev 11'de
          silinecek). <Card> KULLANILMAZ — dialoğun KENDİ başlık/açıklama
          çifti kalıbı. */}
      <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-4">
        <div>
          <h3 className="text-subtitle font-semibold text-natural-text">{kvkkBaslik}</h3>
          <p className="mt-1 text-body text-natural-text-secondary">{kvkkAciklama}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CONSENT_TYPES.map((type) => (
            <Button key={type} type="button" variant="ghost" size="sm" onClick={() => setMetinTuru(type)}>
              <FileText size={13} aria-hidden /> {PRIVACY_METIN.turler[type]} — {PRIVACY_METIN.hukukiMetin.metniOkuButonu}
            </Button>
          ))}
        </div>
        <FormField control={form.control} name="consentKvkkAydinlatma" label={alanlar.consentKvkkAydinlatma.etiket}>
          {(field, meta) => (
            <Checkbox
              id={meta.id}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>
        <FormField control={form.control} name="consentPhoto" label={alanlar.consentPhoto.etiket}>
          {(field, meta) => (
            <Checkbox
              id={meta.id}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>
        {/* Kural D (E22 devamı) — specialEducation işaretliyken bu onay
            GÖRSEL OLARAK zorunlu işaretlenir + neden gösterilir (kilit YOK,
            işaretlemek hâlâ kullanıcının elinde — gerçek zorunluluk host'un
            safeParse kapısında uygulanır, bkz. dosya başı yorumu). */}
        <FormField
          control={form.control}
          name="consentHealthData"
          label={alanlar.consentHealthData.etiket}
          required={deger.specialEducation}
          description={deger.specialEducation ? OO.saglikRizasiZorunlu : undefined}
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
        <FormField control={form.control} name="consentChannel" label={alanlar.consentChannel.etiket}>
          {(field, meta) => (
            <Select value={field.value} onValueChange={(value) => field.onChange(value as Kanal)}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHANNELS.map((kanal) => (
                  <SelectItem key={kanal} value={kanal}>
                    {kanalSecenekleri[kanal]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>

      {/* K-G45-1 — belge bilgi şeridi (SORULMAZ, yalnız bilgilendirme). */}
      {catalogQuery.isPending || catalogQuery.isError || belgeler.length > 0 ? (
        <UyariKutusu tone="info">
          {catalogQuery.isPending ? (
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : catalogQuery.isError ? (
            <div className="flex items-center gap-2">
              <span>{OO.belgeSeridi.hata}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => void catalogQuery.refetch()}>
                {tekrarDene}
              </Button>
            </div>
          ) : (
            // Tek şablon dizesi (ayrı JSX ifadeleri DEĞİL) — testlerin
            // `getByText` eşleşmesi TEK bir metin düğümüne bağlı kalsın diye.
            <p>{`${OO.belgeSeridi.baslik} ${belgeler.join(', ')}`}</p>
          )}
        </UyariKutusu>
      ) : null}

      <AdimEylemleri onBack={() => onBack(form.getValues())} ileriMetni={kaydet} loading={loading} />

      {metinTuru ? (
        <Suspense fallback={null}>
          <HukukiMetinModal
            consentType={metinTuru}
            open={metinTuru !== null}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setMetinTuru(null);
            }}
          />
        </Suspense>
      ) : null}
    </form>
  );
}
