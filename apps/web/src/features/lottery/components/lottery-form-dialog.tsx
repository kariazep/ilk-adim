import { useEffect, useState } from 'react';
import { useForm, useFieldArray, type FieldErrors, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  criteriaV2Schema,
  LOTTERY_TEMPLATE_KEYS,
  PRIORITY_FLAG_KEYS_V2,
  type CriteriaV2Input,
  type LotteryTemplateKey,
  type PriorityFlagKeyV2,
} from '@shared/lottery';
import { LOTTERY_TEMPLATES } from '@shared/lottery-templates';
import { isValidCalendarDate } from '@shared/date-utils';
import { trSayi, TAM_SAYI_HATA } from '@shared/sayi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Checkbox } from '../../../components/ui/checkbox';
import { Label } from '../../../components/ui/label';
import { DatePicker } from '../../../components/ui/date-picker';
import { Button } from '../../../components/ui/button';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { toast } from '../../../components/ui/toast';
import { useLocations } from '../../../hooks/use-locations';
import { kampusSecimiZorunlu, kampusVarsayilani } from '../../locations/filter';
import { classKeys, fetchClasses } from '../../classes/api';
import {
  lotteryKeys,
  saveLottery,
  saveLotteryMeta,
  updateDraftLottery,
  type LotteryCeremonyNotesInput,
  type LotteryRow,
} from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/lottery-form-dialog.tsx — G41 Kura v2 Görev 15
// (§4.5/§6.1). v1'in tek-adımlı "Kura Oluştur" formu (title/quota/reserveCount/
// kardeşOnceliği checkbox/plannedDate) TAMAMEN v2'ye taşındı: şablon seçici →
// gruplar düzenleyici (kontenjan/yedek artık GRUP BAŞINA, top-level quota/
// reserveCount SUNUCUDA age_groups toplamından türer — istemci ASLA
// göndermez) → tören tarihi/saati (ceremony_at, sunucu planned_date'i BURADAN
// türetir — istemci `planned_date` GÖNDEREMEZ) → komisyon üyeleri → öncelik
// katmanları → aile/denge/tavan ayarları → tören notları (opsiyonel).
//
// YALNIZ CREATE modu (v1'in AYNI bilinen sınırı devam eder — bkz. eski
// LotteryFormDialogProps.status yorumu): locked'ta commission_members/
// ceremony_notes düzenleme (§3 allowlist) bu görevin KAPSAMI DIŞI (rapora
// işlendi, v2.1 iyileştirmesi).
//
// criteriaV2Schema (@shared/lottery) NESTED "criteria" alanına DOĞRUDAN
// bağlanır — istemci doğrulaması TEK kaynaktan (age_groups sıralama/
// çakışma/class_ids ayrıklık/ozel>20 kuralları SQL'le AYNI metinle).
// `ozel` şablonunda sınıf KAPASİTESİ (`classes.capacity`, criteria'dan
// BAĞIMSIZ bir sütun) burada DOĞRULANAMAZ — o hata yalnız kilit anında
// (`ozel_kapasite_20`) sunucudan gelir; draw-confirm-dialog.tsx o detayı
// Sınıflar sayfasına yönlendirir (KONTROLÖR EKİ).
//
// Sayı alanları (§4.5) criteriaV2Schema'da `trSayi(z.number(…))` (G114-A) DEĞİL
// DÜZ `z.number()`dir (motor/DB'nin kendi jsonb şeklini doğrulamak için
// tasarlandı — Görev 3) — bu form bu yüzden `onboarding/classes-step.tsx`nin
// capacity alanından (orada ham metin şemada `trSayi` ile okunur) FARKLI bir
// köprü kullanır: `sayiGirdisi` HER ZAMAN bir `number` üretir (boş/rakam-dışı
// girdi → 0), asla `undefined`/`NaN` göndermez — aksi halde zod'un BAZ tip
// hatası (Türkçe olmayan varsayılan mesaj) tetiklenirdi; `0` her zaman
// criteriaV2Schema'nın KENDİ Türkçe `.min(...)` mesajını üretir. Bu dosyanın
// YEREL tören notları alt-şeması ayrıdır: itiraz süresi ham metni `trSayi` ile
// okur (aşağıdaki `ceremonyNotesFormSchema`).
function sayiGirdisi(ham: string): number {
  const rakamlar = ham.replace(/[^0-9]/g, '');
  return rakamlar === '' ? 0 : Number(rakamlar);
}

// Tören tarihi/saati — attendance/components/attendance-detail-sheet.tsx'in
// saatToIso/isoToSaat İLE AYNI kalıp (dosya başı yorumu orada AYNEN): ISO
// string-parse KULLANILMAZ, bileşenler ayrı okunup `new Date(y,m-1,d,h,min)`
// YEREL tarih kurulur, sonra `.toISOString()`.
function ceremonyToIso(dateStr: string, saat: string): string | null {
  if (!isValidCalendarDate(dateStr) || !/^\d{2}:\d{2}$/.test(saat)) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = saat.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

function toPickerDate(value: string): Date | undefined {
  if (!isValidCalendarDate(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// Yaş grubu anahtarı — "otomatik" öneri (§6.1: "key otomatik"). Türkçe
// karakterler ASCII'ye katlanır, geri kalan `criteriaV2Schema`nın
// `^[a-z0-9_]{1,20}$` deseniyle AYNI kurala göre üretilir; çakışma varsa
// sayısal sonek eklenir. Kullanıcı istersen üretilen anahtarı değiştirebilir
// (Input salt-okunur DEĞİL) — bu yalnız BAŞLANGIÇ önerisidir.
const TR_KATLAMA: Record<string, string> = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u',
};

function slugifyGrupAnahtari(label: string, mevcutAnahtarlar: string[]): string {
  const katlanmis = label
    .split('')
    .map((ch) => TR_KATLAMA[ch] ?? ch)
    .join('');
  let taban = katlanmis
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  if (taban === '') taban = 'grup';

  let aday = taban;
  let n = 2;
  while (mevcutAnahtarlar.includes(aday)) {
    const sonek = `_${n}`;
    aday = `${taban.slice(0, Math.max(1, 20 - sonek.length))}${sonek}`;
    n += 1;
  }
  return aday;
}

// ════════════════════════════════════════════════════════════════════
// Form zod şeması — criteriaV2Schema (@shared) NESTED bağlanır; üst alanlar
// (title/ceremonyDate/ceremonyTime/commissionMembers/ceremonyNotes) bu
// dialogun YEREL sözleşmesidir (RPC'nin save_lottery v2 payload'ıyla BİREBİR
// — supabase/migrations/20260829140000_g41_tanim_rpc.sql §1).
// ════════════════════════════════════════════════════════════════════
const HHMM_PATTERN = /^\d{2}:\d{2}$/;

const ceremonyNotesFormSchema = z.object({
  kesin_kayit_baslangic: z.string().optional(),
  kesin_kayit_bitis: z.string().optional(),
  yedek_cagirma_bitis: z.string().optional(),
  // Bu YEREL alt-şema (RPC'nin criteriaV2Schema'sı DEĞİL) — `trSayi` burada
  // GÜVENLİDİR (dosya başı yorumundaki `sayiGirdisi` köprüsü yalnız
  // criteriaV2Schema'nın DÜZ z.number() alanları içindir): Input'un ham metni
  // Türkçe okunur, sayı değilse TAM_SAYI_HATA verilir.
  itiraz_suresi_gun: trSayi(
    z
      .number({ error: TAM_SAYI_HATA })
      .int('İtiraz süresi tam sayı olmalı')
      .min(0, 'İtiraz süresi negatif olamaz')
      .max(365, 'İtiraz süresi en fazla 365 gün olabilir'),
  ).optional(),
  onaylayan_unvan: z.string().trim().max(120, 'Unvan en fazla 120 karakter olabilir').optional(),
});

const lotteryFormV2Schema = z.object({
  title: z.string().trim().min(1, 'Başlık gerekli').max(120, 'Başlık en fazla 120 karakter olabilir'),
  ceremonyDate: z.string().refine(isValidCalendarDate, 'Geçerli bir tören tarihi girin'),
  ceremonyTime: z.string().regex(HHMM_PATTERN, 'Geçerli bir tören saati girin'),
  commissionMembers: z
    .array(z.string().trim().min(1, 'Üye adı gerekli').max(80, 'Üye adı en fazla 80 karakter olabilir'))
    .max(5, 'En fazla 5 üye olabilir'),
  criteria: criteriaV2Schema,
  ceremonyNotes: ceremonyNotesFormSchema,
  // G114 Koşu D (C15 / KK17) — kampüs: YALNIZ oluşturmada ve birden çok AKTİF kampüslü okulda
  // çizilir. Şema kampüs sayısını BİLEMEZ — zorunluluk onSubmit'te form.setError ile uygulanır
  // (classes/components/class-form-dialog.tsx emsali).
  locationId: z.string().optional(),
});

type LotteryFormV2Values = z.infer<typeof lotteryFormV2Schema>;

function bosDegerler(varsayilanKampus = ''): LotteryFormV2Values {
  return {
    title: '',
    ceremonyDate: '',
    ceremonyTime: '',
    commissionMembers: [],
    criteria: {
      // '' cast'ı — lotterySchema'nın v1 `quota: '' as unknown as number`
      // kalıbıyla AYNI ilke: TS derleyicisini geçer, submit'te zod "Geçerli
      // bir şablon seçin" Türkçe hatasını üretir (şablon HENÜZ seçilmedi).
      version: 2,
      template: '' as unknown as LotteryTemplateKey,
      reference_date: '',
      show_initials: false,
      age_groups: [],
      priority_tiers: [],
      family_unit: false,
      balance: { gender: false, age: false },
      inclusion_max_per_class: 2,
      class_capacity_max: 20,
    },
    ceremonyNotes: {},
    locationId: varsayilanKampus,
  };
}

// Şablon SEÇİMİ (§4.5) — LOTTERY_TEMPLATES'in (packages/shared, zod'suz saf
// sabit) age_groups/priority_tiers'ı KOPYALANIR (class_ids BOŞ — okul
// doldurur, şablon dosyası başlık yorumu AYNEN); reference_date dönemin ilk
// yılının 30 Eylül'üne ön-doldurulur (§2 "referans_gunu_uyari" varsayılan
// olarak TETİKLENMESİN diye).
function sablonUygula(templateKey: LotteryTemplateKey, period: string): CriteriaV2Input {
  const preset = LOTTERY_TEMPLATES[templateKey];
  const ilkYil = Number(period.slice(0, 4));
  return {
    version: 2,
    template: templateKey,
    reference_date: `${ilkYil}-09-30`,
    show_initials: false,
    age_groups: preset.age_groups.map((g) => ({ ...g, class_ids: [] as string[] })),
    priority_tiers: preset.priority_tiers.map((tier) => [...tier]),
    family_unit: false,
    balance: { gender: false, age: false },
    inclusion_max_per_class: 2,
    class_capacity_max: 20,
  };
}

// G58 A2 (D1a) — LotteryRow → form değerleri. Yalnız v2 satır için çağrılır
// (draw.tsx Düzenle düğmesi `criteria.version === 2` kapısı — TK-B); `lottery.
// criteria` bu yüzden `CriteriaV2Input` olarak DARALTILIR.
function satirdanDegerler(lottery: LotteryRow): LotteryFormV2Values {
  const ceremony = lottery.ceremonyAt ? new Date(lottery.ceremonyAt) : null;
  return {
    title: lottery.title,
    ceremonyDate: ceremony ? toFormDate(ceremony) : '',
    ceremonyTime: ceremony ? format(ceremony, 'HH:mm') : '',
    commissionMembers: [...(lottery.commissionMembers ?? [])],
    criteria: lottery.criteria as CriteriaV2Input,
    ceremonyNotes: { ...(lottery.ceremonyNotes ?? {}) },
    // Düzenlemede kampüs alanı çizilmez ve gönderilmez (kura kampüsü değişmez).
    locationId: '',
  };
}

// G58 A2 — `mutationFn`in tören notları çıkarımı; ÖNCEDEN mutationFn'in
// gövdesinde 5'li `if` bloğu olarak tekrarlanıyordu, davranış AYNEN buraya
// taşındı (yalnız DOLU alt-alanlar payload'a girer).
function torenNotlariPayload(notes: LotteryFormV2Values['ceremonyNotes']): LotteryCeremonyNotesInput {
  const ceremonyNotes: LotteryCeremonyNotesInput = {};
  if (notes.kesin_kayit_baslangic) {
    ceremonyNotes.kesin_kayit_baslangic = notes.kesin_kayit_baslangic;
  }
  if (notes.kesin_kayit_bitis) {
    ceremonyNotes.kesin_kayit_bitis = notes.kesin_kayit_bitis;
  }
  if (notes.yedek_cagirma_bitis) {
    ceremonyNotes.yedek_cagirma_bitis = notes.yedek_cagirma_bitis;
  }
  if (notes.itiraz_suresi_gun !== undefined) {
    ceremonyNotes.itiraz_suresi_gun = notes.itiraz_suresi_gun;
  }
  if (notes.onaylayan_unvan) {
    ceremonyNotes.onaylayan_unvan = notes.onaylayan_unvan;
  }
  return ceremonyNotes;
}

// Düzeltme turu 1 (B7, kontrolör kararı — YÜKSEK) — `react-hook-form`'un
// `FieldErrors` ağacını (nested object/array, her dalda `{type,message,ref}`
// yaprakları OLABİLİR) TEK BİR düz mesaj listesine indirger. Bazı zod
// hataları (superRefine — yaş grubu sıra/çakışma, katman min(1)/tekrarsızlık,
// commissionMembers max(5)) BİR FIELDFIELD'A değil DİZİ KÖKÜNE/ELEMANINA
// bağlanır (ör. `errors.criteria.age_groups[2]` — kendi `.message`'ı VAR
// ama hiçbir Input onu OKUMAZ) — bu yüzden ağaç HER SEVİYEDE `.message`
// için taranır (yalnız yapraklarda DEĞİL), yinelenenler elenir.
function hataMesajlariniTopla(errors: FieldErrors): string[] {
  const mesajlar: string[] = [];
  const gez = (dugum: unknown): void => {
    if (!dugum || typeof dugum !== 'object') return;
    const obj = dugum as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.length > 0) {
      mesajlar.push(obj.message);
    }
    for (const anahtar of Object.keys(obj)) {
      if (anahtar === 'message' || anahtar === 'type' || anahtar === 'ref') continue;
      gez(obj[anahtar]);
    }
  };
  gez(errors);
  return Array.from(new Set(mesajlar));
}

export interface LotteryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  period: string;
  // G20 Faz 5A — sınıf seçicisinin kampüs filtresi (kampusFiltresi'nin dönüşü
  // AYNEN, draw.tsx zaten hesaplıyor).
  activeLocationFilter?: string;
  // G58 A2 (D1a) — verilirse DÜZENLEME modu (draft: tam form; locked: yalnız
  // komisyon + tören notları, temel alanlar `<fieldset disabled>`). Yoksa
  // CREATE (mevcut davranış BİREBİR).
  lottery?: LotteryRow;
}

export function LotteryFormDialog({
  open,
  onOpenChange,
  orgId,
  period,
  activeLocationFilter,
  lottery,
}: LotteryFormDialogProps) {
  const queryClient = useQueryClient();
  const duzenleme = Boolean(lottery);
  const kilitli = lottery?.status === 'locked';
  // G114 Koşu D (C15 / KK17) — kampüs alanı YALNIZ oluşturmada VE birden çok AKTİF kampüslü okulda
  // çizilir (düzenlemede kura kampüsü değişmez, tek aktif kampüste alan hiç yoktur); başlangıç değeri
  // seçili kampüstür ('Tüm kampüsler' görünümünde boş — kullanıcı seçer).
  const { locations, activeLocationId } = useLocations();
  const kampusAlaniVar = !duzenleme && kampusSecimiZorunlu(locations);
  const aktifKampusler = locations.filter((l) => l.isActive);
  const varsayilanKampus = kampusAlaniVar ? kampusVarsayilani(locations, activeLocationId) : '';
  const form = useForm<LotteryFormV2Values>({
    resolver: zodResolver(lotteryFormV2Schema) as Resolver<LotteryFormV2Values>,
    defaultValues: bosDegerler(varsayilanKampus),
  });

  const ageGroupsArray = useFieldArray({ control: form.control, name: 'criteria.age_groups' });
  const tiersArray = useFieldArray({ control: form.control, name: 'criteria.priority_tiers' });
  // `commissionMembers: string[]` — RHF'nin `useFieldArray`ı YALNIZ NESNE
  // dizilerinde ÇALIŞIR (react-hook-form'un `ArrayPath` tipi ilkel eleman
  // tipli dizileri (`string[]`) `never`e daraltır — kural-listesi.tsx/
  // guardians-form.tsx/classes-step.tsx emsallerinin HEPSİ nesne dizisi
  // taşır). Bu yüzden komisyon listesi DÜZ `watch`/`setValue` ile yönetilir
  // (application-form-dialog.tsx'in preferredClassIds checkbox-dizisi İLE
  // AYNI ilke — index tabanlı React key, sıralama DEĞİŞMEDİĞİ sürece
  // güvenlidir, bu liste yalnız SONA ekleme/ARADAN silme yapar).

  const [torenNotlariAcik, setTorenNotlariAcik] = useState(false);
  // Düzeltme turu 1 (B7) — form-genişi hata özeti (yalnız başarısız bir
  // submit denemesinden SONRA dolar, `onSubmit`in `onInvalid` dalı).
  const [formHatalari, setFormHatalari] = useState<string[]>([]);

  // G58 A2 — açılışta/satır değişince satırdan yeniden doldur (lottery-meta-
  // dialog.tsx'in `useEffect(() => { if (!open) return; … }, [open, lottery])`
  // İLE AYNI ilke). Alan-dizileri (`useFieldArray`) `sablonSec`teki AYNI
  // tuzak yorumuyla KENDİ `.replace()` metoduyla güncellenir — düz
  // `form.reset` bunların `.fields` dizisini GÜNCELLEMEZ.
  // G58 D2 (§6 madde #4) — form değerlerinin TEK KAYNAĞI bu effect'tir: her
  // açılışta reset + field-array replace yapar; kapanış (onOpenChange) ve
  // başarı (onSuccess) dallarında ARTIK AYRICA reset ÇAĞRILMAZ (önceki
  // çift-kaynak bulgusu — o iki daldaki sabit, açılış anında hesaplanıp
  // kapanışa kadar donuk kalan BAYAT satır verisini taşıyordu; bu effect
  // ise her zaman GÜNCEL `lottery` prop'undan okur).
  useEffect(() => {
    if (!open) return;
    const degerler = lottery ? satirdanDegerler(lottery) : bosDegerler(varsayilanKampus);
    form.reset(degerler);
    ageGroupsArray.replace(degerler.criteria.age_groups);
    tiersArray.replace(degerler.criteria.priority_tiers);
    setFormHatalari([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ageGroupsArray/tiersArray (useFieldArray) her satır ekleme/silmede YENİ nesne referansı döner; deps'e eklenirse kullanıcı bir yaş grubu/öncelik satırı ekleyip sildiğinde bu efekt yeniden tetiklenip formu `lottery` prop'undaki ESKİ veriyle sıfırlar (veri kaybı) — yalnız `open`/`lottery` değişince TEK KEZ çalışması istenir.
  }, [open, lottery, form]);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId, activeLocationFilter),
    queryFn: () => fetchClasses(orgId, activeLocationFilter),
    enabled: open,
  });
  // Yalnız BU dönemin (akademik yıl) sınıfları — §6.1 "dönem+lokasyon
  // uyumu bilgisi" (lokasyon zaten sorgu filtresiyle sağlanıyor).
  const classOptions = (classesQuery.data ?? []).filter((c) => c.academicYear === period);

  const mutation = useMutation({
    // G58 A2 (D1a) — kilitli kurada TEMEL ALANLAR (title/period/ceremony_at/
    // criteria) payload'a HİÇ KONMAZ: `saveLotteryMeta` yalnız komisyon +
    // tören notlarını taşır (TK-A "anahtar yoksa mevcut değeri koru" —
    // jsonb yeniden-serileştirme farkından doğacak yanlış `gecersiz_durum`
    // riski böylece sıfırdır). draft'ta (create ya da düzenleme) tam form
    // gider — `lottery` verilmişse `updateDraftLottery` (satırın kimliğiyle),
    // verilmemişse `saveLottery` (create, mevcut davranış BİREBİR).
    mutationFn: (values: LotteryFormV2Values) => {
      const ceremonyNotes = torenNotlariPayload(values.ceremonyNotes);
      if (lottery && kilitli) {
        return saveLotteryMeta(orgId, lottery.id, { commissionMembers: values.commissionMembers, ceremonyNotes });
      }
      const ceremonyAt = ceremonyToIso(values.ceremonyDate, values.ceremonyTime);
      if (!ceremonyAt) throw new Error('gecersiz_girdi');
      const input = {
        title: values.title,
        period,
        ceremonyAt,
        criteria: values.criteria,
        commissionMembers: values.commissionMembers,
        ceremonyNotes,
        // G114 Koşu D — kampüs yalnız OLUŞTURMADA, birden çok aktif kampüste ve dolu iken gider;
        // updateDraftLottery bu anahtarı hiç görmez (düzenlemede lottery verilmiş, kampusAlaniVar false).
        ...(kampusAlaniVar && values.locationId ? { locationId: values.locationId } : {}),
      };
      return lottery ? updateDraftLottery(orgId, lottery.id, input) : saveLottery(orgId, input);
    },
    onSuccess: () => {
      toast.success(duzenleme ? LOTTERY_METIN.cekim.form.duzenlendi : LOTTERY_METIN.cekim.form.basarili);
      void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId, period) });
      setTorenNotlariAcik(false);
      setFormHatalari([]);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapLotteryError(error));
    },
  });

  const onSubmit = form.handleSubmit(
    (values) => {
      // UI düzeyi zorunluluk (şema kampüs sayısını BİLEMEZ): birden çok aktif kampüslü okulda kura
      // kampüs seçilmeden oluşturulamaz. `F` bu callback'ten SONRA tanımlandığı için tam sözlük yolu
      // kullanılır (aşağıdaki hata callback'iyle AYNI gerekçe).
      if (kampusAlaniVar && !values.locationId) {
        form.setError('locationId', { message: LOTTERY_METIN.cekim.form.alanlar.locationId.gerekli });
        return;
      }
      setFormHatalari([]);
      mutation.mutate(values);
    },
    (errors) => {
      // Düzeltme turu 1 (B7) — genel toast + aşağıdaki özet kutusu. `F`
      // (LOTTERY_METIN.cekim.form) BİLEREK KULLANILMAZ — bu callback
      // `sablonSec`/`F`den ÖNCE tanımlanır, TAM sözlük yolu kullanmak
      // tanım-sırası bağımlılığından kaçınır.
      toast.error(LOTTERY_METIN.cekim.form.hataToast);
      setFormHatalari(hataMesajlariniTopla(errors));
    },
  );

  // Şablon SEÇİMİ — `ageGroupsArray`/`tiersArray`'in KENDİ `.replace()`
  // metodu KULLANILMALI (react-hook-form bilinen tuzağı: `useFieldArray`nin
  // `.fields`i — satır render'ının KENDİSİ — YALNIZ append/remove/insert/
  // replace ÇAĞRILARIYLA senkron kalır; bir dizi alanını DÜZ `form.
  // setValue('criteria.age_groups', [...])` İLE değiştirmek FORM DEĞERİNİ
  // günceller ama `.fields` DİZİSİ ESKİ KALIR — satırlar EKRANDA HİÇ
  // DEĞİŞMEZ). Diğer (skaler) alanlar normal `setValue` ile.
  function sablonSec(key: LotteryTemplateKey) {
    const next = sablonUygula(key, period);
    form.setValue('criteria.template', next.template);
    form.setValue('criteria.reference_date', next.reference_date);
    form.setValue('criteria.show_initials', next.show_initials);
    form.setValue('criteria.family_unit', next.family_unit);
    form.setValue('criteria.balance', next.balance);
    form.setValue('criteria.inclusion_max_per_class', next.inclusion_max_per_class);
    form.setValue('criteria.class_capacity_max', next.class_capacity_max);
    ageGroupsArray.replace(next.age_groups);
    tiersArray.replace(next.priority_tiers);
    void form.trigger('criteria');
  }

  const { form: F } = LOTTERY_METIN.cekim;
  const secilenSablon = form.watch('criteria.template');
  const ageGroupsWatch = form.watch('criteria.age_groups');
  const tiersWatch = form.watch('criteria.priority_tiers');
  const commissionWatch = form.watch('commissionMembers');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setTorenNotlariAcik(false);
          setFormHatalari([]);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{duzenleme ? F.baslikDuzenle : F.baslik}</DialogTitle>
        </DialogHeader>
        {/* G113 T3 (Dialog v2) — form sütun kabıdır; içerik DialogBody'de kayar,
            DialogFooter formun içinde ama DialogBody'nin DIŞINDA sabit kalır
            (iç içerik bilerek yeniden girintilenmedi). */}
        <form
          onSubmit={(e) => void onSubmit(e)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody className="flex flex-col gap-5">
          {formHatalari.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-lg border border-semantic-danger bg-semantic-danger-bg p-4">
              <p className="text-body font-semibold text-semantic-danger">{F.hataBaslik}</p>
              <ul className="flex flex-col gap-1 text-caption text-semantic-danger">
                {formHatalari.map((mesaj) => (
                  <li key={mesaj}>{mesaj}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {kilitli ? <p className="text-caption text-natural-text-secondary">{F.kilitliNot}</p> : null}
          {/* G58 A2 (D1a) — kilitli kurada temel alanlar (şablon → tören
              tarihi/saati → yaş grupları → öncelik katmanları → ayarlar)
              TEK bir `<fieldset disabled>` ile salt-okunur; komisyon üyeleri
              + tören notları BU SARMALIN DIŞINDA, her zaman düzenlenebilir
              kalır (yalnız `saveLotteryMeta`nın taşıdığı iki alan). */}
          <fieldset disabled={kilitli} className="flex flex-col gap-4 border-0 p-0">
          {/* ── Şablon ─────────────────────────────────────────────── */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.sablon.baslik}</legend>
            <p className="text-caption text-natural-text-secondary">{F.sablon.aciklama}</p>
            <div className="flex flex-wrap gap-2">
              {LOTTERY_TEMPLATE_KEYS.map((key) => (
                <Button
                  key={key}
                  type="button"
                  variant={secilenSablon === key ? 'primary' : 'secondary'}
                  onClick={() => sablonSec(key)}
                >
                  {F.sablon.secenekler[key]}
                </Button>
              ))}
            </div>
            {form.formState.errors.criteria?.template ? (
              <p className="text-caption text-semantic-danger">{form.formState.errors.criteria.template.message}</p>
            ) : null}
          </fieldset>

          <FormField control={form.control} name="title" label={F.alanlar.title.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>

          {/* G114 Koşu D (C15 / KK17) — kampüs: yalnız OLUŞTURMADA ve birden çok aktif kampüslü
              okulda; seçenekler yalnız aktif kampüsler (yeni kura pasif kampüse açılmaz). */}
          {kampusAlaniVar ? (
            <FormField control={form.control} name="locationId" label={F.alanlar.locationId.etiket} required>
              {(field, meta) => (
                <Select value={field.value ?? ''} onValueChange={field.onChange}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue placeholder={F.alanlar.locationId.secilmedi} />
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

          <FormField
            control={form.control}
            name="criteria.reference_date"
            label={F.alanlar.referenceDate.etiket}
            description={F.alanlar.referenceDate.aciklama}
            required
          >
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField control={form.control} name="ceremonyDate" label={F.alanlar.ceremonyDate.etiket} required>
              {(field, meta) => (
                <DatePicker
                  ref={field.ref}
                  id={meta.id}
                  value={toPickerDate(field.value)}
                  onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                  onBlur={field.onBlur}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                  disabled={(date) => {
                    const gunBasi = new Date();
                    gunBasi.setHours(0, 0, 0, 0);
                    return date.getTime() < gunBasi.getTime();
                  }}
                />
              )}
            </FormField>
            <FormField control={form.control} name="ceremonyTime" label={F.alanlar.ceremonyTime.etiket} required>
              {(field, meta) => (
                <Input {...field} id={meta.id} type="time" error={meta.invalid} aria-describedby={meta.describedBy} />
              )}
            </FormField>
          </div>

          {/* ── Yaş Grupları ───────────────────────────────────────── */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.gruplar.baslik}</legend>
            <p className="text-caption text-natural-text-secondary">{F.gruplar.aciklama}</p>
            <p className="text-caption text-natural-text-muted">{F.gruplar.siniflarUyari}</p>
            {classOptions.length === 0 ? (
              <p className="text-caption text-semantic-warning">{F.gruplar.siniflarBos}</p>
            ) : null}
            <div className="flex flex-col gap-4">
              {ageGroupsArray.fields.map((rowField, index) => {
                const mevcutAnahtarlar = ageGroupsWatch
                  .map((g, i) => (i === index ? null : g.key))
                  .filter((k): k is string => Boolean(k));
                const seciliSinifBaskaGrupta = (classId: string): boolean =>
                  ageGroupsWatch.some((g, i) => i !== index && g.class_ids?.includes(classId));

                return (
                  <div key={rowField.id} className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-caption font-mono text-natural-text-muted">
                        {F.gruplar.anahtar(ageGroupsWatch[index]?.key || '—')}
                      </span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => ageGroupsArray.remove(index)}>
                        {F.gruplar.grupSil}
                      </Button>
                    </div>
                    <FormField
                      control={form.control}
                      name={`criteria.age_groups.${index}.label`}
                      label={F.gruplar.alanlar.label.etiket}
                      required
                    >
                      {(field, meta) => (
                        <Input
                          {...field}
                          id={meta.id}
                          error={meta.invalid}
                          aria-describedby={meta.describedBy}
                          onBlur={(e) => {
                            field.onBlur();
                            const mevcutKey = form.getValues(`criteria.age_groups.${index}.key`);
                            if (!mevcutKey) {
                              form.setValue(
                                `criteria.age_groups.${index}.key`,
                                slugifyGrupAnahtari(e.target.value, mevcutAnahtarlar),
                              );
                            }
                          }}
                        />
                      )}
                    </FormField>
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name={`criteria.age_groups.${index}.min_months`}
                        label={F.gruplar.alanlar.minMonths.etiket}
                        required
                      >
                        {(field, meta) => (
                          <Input
                            id={meta.id}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                            inputMode="numeric"
                            error={meta.invalid}
                            aria-describedby={meta.describedBy}
                          />
                        )}
                      </FormField>
                      <FormField
                        control={form.control}
                        name={`criteria.age_groups.${index}.max_months`}
                        label={F.gruplar.alanlar.maxMonths.etiket}
                        required
                      >
                        {(field, meta) => (
                          <Input
                            id={meta.id}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                            inputMode="numeric"
                            error={meta.invalid}
                            aria-describedby={meta.describedBy}
                          />
                        )}
                      </FormField>
                      <FormField
                        control={form.control}
                        name={`criteria.age_groups.${index}.quota`}
                        label={F.gruplar.alanlar.quota.etiket}
                        required
                      >
                        {(field, meta) => (
                          <Input
                            id={meta.id}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                            inputMode="numeric"
                            error={meta.invalid}
                            aria-describedby={meta.describedBy}
                          />
                        )}
                      </FormField>
                      <FormField
                        control={form.control}
                        name={`criteria.age_groups.${index}.reserve_count`}
                        label={F.gruplar.alanlar.reserveCount.etiket}
                        required
                      >
                        {(field, meta) => (
                          <Input
                            id={meta.id}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                            inputMode="numeric"
                            error={meta.invalid}
                            aria-describedby={meta.describedBy}
                          />
                        )}
                      </FormField>
                    </div>
                    <FormField
                      control={form.control}
                      name={`criteria.age_groups.${index}.class_ids`}
                      label={F.gruplar.alanlar.classIds.etiket}
                    >
                      {(field, meta) => (
                        <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
                          {classOptions.map((sinif) => {
                            const checkboxId = `${meta.id}-${sinif.id}`;
                            const checked = field.value.includes(sinif.id);
                            const baskaGrupta = !checked && seciliSinifBaskaGrupta(sinif.id);
                            return (
                              <div key={sinif.id} className="flex items-center gap-2">
                                <Checkbox
                                  id={checkboxId}
                                  checked={checked}
                                  disabled={baskaGrupta}
                                  onCheckedChange={(next) => {
                                    const nextIds =
                                      next === true
                                        ? [...field.value, sinif.id]
                                        : field.value.filter((id) => id !== sinif.id);
                                    field.onChange(nextIds);
                                  }}
                                />
                                <Label htmlFor={checkboxId}>
                                  {sinif.name}
                                  {baskaGrupta ? ` ${F.gruplar.baskaGrupta}` : ''}
                                </Label>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </FormField>
                  </div>
                );
              })}
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                ageGroupsArray.append({
                  // Düzeltme turu 1 (B4, kontrolör kararı) — BİLEREK BOŞ:
                  // önceden burada `slugifyGrupAnahtari('', ...)` (→ 'grup'/
                  // 'grup_2'...) HEMEN yazılıyordu, bu da aşağıdaki label-
                  // blur otomasyonunu (`if (!mevcutKey) {...}`) SESSİZCE
                  // DEVRE DIŞI bırakıyordu — elle eklenen gruplar KALICI
                  // OLARAK "grup_2" gibi anlamsız bir anahtarda kalıyordu,
                  // kullanıcı label'ı doldursa bile anahtar HİÇ GÜNCELLENMİYORDU.
                  // Boş bırakılınca `label` alanının `onBlur`u (aşağıda)
                  // "anahtar boşsa üret" kuralını DOĞRU şekilde tetikler.
                  key: '',
                  label: '',
                  min_months: 0,
                  max_months: 0,
                  quota: 1,
                  reserve_count: 0,
                  class_ids: [],
                })
              }
            >
              {F.gruplar.grupEkle}
            </Button>
          </fieldset>

          {/* ── Öncelik Katmanları ─────────────────────────────────── */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.katmanlar.baslik}</legend>
            <p className="text-caption text-natural-text-secondary">{F.katmanlar.aciklama}</p>
            <div className="flex flex-col gap-3">
              {tiersArray.fields.map((rowField, index) => (
                <div key={rowField.id} className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption font-semibold text-natural-text">
                      {F.katmanlar.katmanBaslik(index + 1)}
                    </span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => tiersArray.remove(index)}>
                      {F.katmanlar.katmanSil}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {PRIORITY_FLAG_KEYS_V2.map((key) => {
                      const checkboxId = `kura-katman-${index}-${key}`;
                      const tier = tiersWatch[index] ?? [];
                      const checked = tier.includes(key);
                      return (
                        <div key={key} className="flex items-center gap-2">
                          <Checkbox
                            id={checkboxId}
                            checked={checked}
                            onCheckedChange={(next) => {
                              const nextTier: PriorityFlagKeyV2[] =
                                next === true ? [...tier, key] : tier.filter((k) => k !== key);
                              form.setValue(`criteria.priority_tiers.${index}`, nextTier, { shouldValidate: true });
                            }}
                          />
                          <Label htmlFor={checkboxId}>{F.katmanlar.anahtarlar[key]}</Label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {/* Düzeltme turu 1 (B2, kontrolör kararı — YÜKSEK) — BİLEREK
                `[[]]` (bir satır EKLE, satırın DEĞERİ boş dizi), DÜZ `[]`
                DEĞİL: `useFieldArray.append`in imzası TEK satır (`T`) ya da
                satır DİZİSİ (`T[]`) kabul eder — burada `T = string[]`
                (priority_tiers = string[][], bir satır TEK BAŞINA bir
                dizi) olduğundan `append([])` "boş bir satır dizisi EKLE"
                yani SIFIR satır eklemek anlamına gelir — "Katman Ekle"
                ÖLÜYDÜ, hiçbir satır render edilmiyordu. `[[]]` içindeki TEK
                eleman ([]) YENİ satırın kendisidir. */}
            <Button type="button" variant="secondary" onClick={() => tiersArray.append([[]])}>
              {F.katmanlar.katmanEkle}
            </Button>
          </fieldset>

          {/* ── Ayarlar ────────────────────────────────────────────── */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <FormField control={form.control} name="criteria.family_unit" label={F.alanlar.familyUnit.etiket} description={F.alanlar.familyUnit.aciklama}>
              {(field, meta) => (
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <FormField control={form.control} name="criteria.balance.gender" label={F.alanlar.balanceGender.etiket}>
              {(field, meta) => (
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <FormField control={form.control} name="criteria.balance.age" label={F.alanlar.balanceAge.etiket}>
              {(field, meta) => (
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <FormField control={form.control} name="criteria.show_initials" label={F.alanlar.showInitials.etiket}>
              {(field, meta) => (
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField control={form.control} name="criteria.inclusion_max_per_class" label={F.alanlar.inclusionMaxPerClass.etiket}>
                {(field, meta) => (
                  <Input
                    id={meta.id}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value ?? 0}
                    onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                    inputMode="numeric"
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>
              <FormField control={form.control} name="criteria.class_capacity_max" label={F.alanlar.classCapacityMax.etiket}>
                {(field, meta) => (
                  <Input
                    id={meta.id}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value ?? 0}
                    onChange={(e) => field.onChange(sayiGirdisi(e.target.value))}
                    inputMode="numeric"
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  />
                )}
              </FormField>
            </div>
            <FormField control={form.control} name="criteria.tie_note" label={F.alanlar.tieNote.etiket}>
              {(field, meta) => (
                <Textarea
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value)}
                  onBlur={field.onBlur}
                  id={meta.id}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                />
              )}
            </FormField>
          </fieldset>
          </fieldset>

          {/* ── Komisyon ─────────────────────────────────────────────
              G58 A2 (D1a) — kilit sarmalının DIŞINDA: locked kurada da
              komisyon üyeleri düzenlenebilir kalır (`saveLotteryMeta`nın
              taşıdığı iki alandan biri). */}
          <FormField
            control={form.control}
            name="commissionMembers"
            label={F.alanlar.commissionMembers.etiket}
            description={F.alanlar.commissionMembers.aciklama}
          >
            {(_field, meta) => (
              <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
                {commissionWatch.map((_uye, index) => (
                  // key=index BİLEREK — dizi elemanları ilkel string (id yok,
                  // yukarı dosya-yorumu); bu liste yalnız SONA ekler/ARADAN
                  // siler, react-hook-form'un GERÇEK kaynak değeri (form
                  // state) index'ten OKUNUR, DOM key'i yalnız render kimliği.
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={commissionWatch[index] ?? ''}
                      onChange={(e) => {
                        const next = [...commissionWatch];
                        next[index] = e.target.value;
                        form.setValue('commissionMembers', next, { shouldValidate: true });
                      }}
                      aria-label={`${F.alanlar.commissionMembers.etiket} ${index + 1}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        form.setValue(
                          'commissionMembers',
                          commissionWatch.filter((_v, i) => i !== index),
                          { shouldValidate: true },
                        )
                      }
                    >
                      {F.alanlar.commissionMembers.sil}
                    </Button>
                  </div>
                ))}
                {commissionWatch.length < 5 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => form.setValue('commissionMembers', [...commissionWatch, ''])}
                  >
                    {F.alanlar.commissionMembers.ekle}
                  </Button>
                ) : null}
              </div>
            )}
          </FormField>

          {/* ── Tören Notları (opsiyonel) ──────────────────────────── */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <div className="flex items-center justify-between gap-2">
              <legend className="px-1 text-caption font-semibold text-natural-text-muted">
                {F.torenNotlari.baslik}
              </legend>
              <Button type="button" variant="ghost" size="sm" onClick={() => setTorenNotlariAcik((v) => !v)}>
                {torenNotlariAcik ? F.torenNotlari.gizle : F.torenNotlari.goster}
              </Button>
            </div>
            {torenNotlariAcik ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField control={form.control} name="ceremonyNotes.kesin_kayit_baslangic" label={F.torenNotlari.alanlar.kesinKayitBaslangic.etiket}>
                    {(field, meta) => (
                      <DatePicker
                        ref={field.ref}
                        id={meta.id}
                        value={field.value ? toPickerDate(field.value) : undefined}
                        onChange={(date) => field.onChange(date ? toFormDate(date) : undefined)}
                        onBlur={field.onBlur}
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                      />
                    )}
                  </FormField>
                  <FormField control={form.control} name="ceremonyNotes.kesin_kayit_bitis" label={F.torenNotlari.alanlar.kesinKayitBitis.etiket}>
                    {(field, meta) => (
                      <DatePicker
                        ref={field.ref}
                        id={meta.id}
                        value={field.value ? toPickerDate(field.value) : undefined}
                        onChange={(date) => field.onChange(date ? toFormDate(date) : undefined)}
                        onBlur={field.onBlur}
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                      />
                    )}
                  </FormField>
                  <FormField control={form.control} name="ceremonyNotes.yedek_cagirma_bitis" label={F.torenNotlari.alanlar.yedekCagirmaBitis.etiket}>
                    {(field, meta) => (
                      <DatePicker
                        ref={field.ref}
                        id={meta.id}
                        value={field.value ? toPickerDate(field.value) : undefined}
                        onChange={(date) => field.onChange(date ? toFormDate(date) : undefined)}
                        onBlur={field.onBlur}
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                      />
                    )}
                  </FormField>
                  <FormField control={form.control} name="ceremonyNotes.itiraz_suresi_gun" label={F.torenNotlari.alanlar.itirazSuresiGun.etiket}>
                    {(field, meta) => (
                      <Input
                        id={meta.id}
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        value={field.value === undefined ? '' : field.value}
                        onChange={(e) => field.onChange(e.target.value === '' ? undefined : (e.target.value as unknown as number))}
                        inputMode="numeric"
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                      />
                    )}
                  </FormField>
                </div>
                <FormField control={form.control} name="ceremonyNotes.onaylayan_unvan" label={F.torenNotlari.alanlar.onaylayanUnvan.etiket}>
                  {(field, meta) => (
                    <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
              </div>
            ) : null}
          </fieldset>
          </DialogBody>

          <DialogFooter>
            <Button type="submit" loading={mutation.isPending}>
              {duzenleme ? F.kaydetDuzenle : F.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
