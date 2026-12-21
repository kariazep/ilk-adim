import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { hexToBytes } from './lottery-shuffle';
import { TAM_SAYI_HATA, trSayi } from './sayi';
import { UUID_BICIM_REGEX } from './uuid';

// Aşama 12 Görev 9 — kura modülü paylaşılan zod şemaları + istemci bütünlük
// doğrulayıcısı. Kaynak: teknik-mimari.md §7.2b, Aşama 12 Görev 9 brief'i +
// kontrolör netleştirmeleri, MÜHÜRLENMİŞ kanonik biçimler (bkz.
// supabase/migrations/20260803130000_kura_rpc.sql başlık yorumu — "KONTROLÖR
// MÜHÜRLERİ" bloğu). Şemalar RPC'lerin (20260803140000_kura_islem_rpc.sql:
// save_lottery/save_application/enroll_application) YAPISAL doğrulamalarıyla
// bire bir aynı tutulmalı; RPC payload'una snake_case eşleme İSTEMCİ api
// katmanının işi (Görev 10) — burada yalnız şema + z.infer tipleri + doğrulayıcı.

// ════════════════════════════════════════════════════════════════════
// Sabitler — lotteries.status / applications.status CHECK kısıtları
// (20260803110000_kura_sema.sql) ile bire bir aynı tutulmalı.
// ════════════════════════════════════════════════════════════════════

// G41 Kura v2 Görev 15 (spec §3 durum makinesi) — yeni ara durum `'locked'`
// EKLENDİ (`draft → locked → drawn → approved`); mevcut üç değer DEĞİŞMEDİ,
// yalnız 'draft' ile 'drawn' arasına eklendi (sıra = durum makinesi sırası,
// gösterim amaçlı değil ama okunabilirlik için korunur). SQL tarafı
// `lotteries_status_check` (20260829110000_g41_kura_sema.sql §1) AYNI
// dörtlüyü taşır — tek doğru kaynak.
export const LOTTERY_STATUSES = ['draft', 'locked', 'drawn', 'approved'] as const;

export type LotteryStatus = (typeof LOTTERY_STATUSES)[number];

export const APPLICATION_STATUSES = [
  'pending',
  'placed',
  'waitlisted',
  'withdrawn',
  'enrolled',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

// criteria.tiers / priority_flags anahtar sözlüğü — MVP seti. Yeni bir öncelik
// türü eklenecekse (ör. 'low_income') bu dizi genişletilir; DB tarafında
// priority_flags jsonb'nin değer tipleri SERBEST olduğundan (Görev 6/7 (d)
// hükmü, okuma tarafı toleranslı) bu genişleme geriye dönük bir migration
// GEREKTİRMEZ — yalnız şema + ekran güncellenir.
export const PRIORITY_FLAG_KEYS = ['sibling', 'staff_child'] as const;

export type PriorityFlagKey = (typeof PRIORITY_FLAG_KEYS)[number];

// ════════════════════════════════════════════════════════════════════
// criteriaSchema — v1 kuralarının (§3 "salt-okunur" — G41 Kura v2'den beri
// HİÇBİR RPC tarafından yazılmaz; `lottery_lock_draw` KALDIRILDI, G41 Görev
// 9) yapısal sınırları: tiers VARSA dizi olmalı, ≤5 katman, her katman
// kendisi bir dizi, her eleman PRIORITY_FLAG_KEYS'ten biri. Bu şema BUGÜN
// yalnız ESKİ satırları TÜKETMEK (tip uyumluluğu — `LotteryCriteria` birleşik
// tipi, aşağıdaki §4.5 notu) için yaşar, yeni bir YAZMA yolu BESLEMEZ.
// strictObject — reports.ts mealsSchema emsali AYNEN (bilinmeyen anahtar
// Türkçe unrecognized_keys mesajı).
// ════════════════════════════════════════════════════════════════════

const tierSchema = z.array(z.enum(PRIORITY_FLAG_KEYS, 'Geçerli bir öncelik anahtarı seçin'));

export const criteriaSchema = z.strictObject(
  {
    tiers: z.array(tierSchema).max(5, 'En fazla 5 katman olabilir').default([]),
    tieNote: z
      .string()
      .trim()
      .max(200, 'Eşitlik notu en fazla 200 karakter olabilir')
      .nullable()
      .default(null),
  },
  'Geçersiz kriter anahtarı',
);

export type CriteriaInput = z.infer<typeof criteriaSchema>;

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 (Görev 3) — criteria v2 (spec docs/superpowers/specs/
// 2026-08-27-kura-v2-design.md §4.5 AYNEN). v1 criteriaSchema/PRIORITY_FLAG_KEYS
// YUKARIDA SALT-OKUNUR kalır (§4.4 geçiş — mevcut v1 kayıtların/tüketicilerin
// hiçbiri bu genişlemeden ETKİLENMEZ); v2 kendi TAMAMEN AYRI şema ağacını
// taşır, v1'i GENİŞLETMEZ/DEĞİŞTİRMEZ.
// ════════════════════════════════════════════════════════════════════

// criteria.template — spec §2 tablosundaki iki mevzuat şablonu ('ozel'/'resmi').
// Tek kaynak BURASI: `lottery-templates.ts` (zod'suz saf sabitler) bu tipi
// BURADAN import eder (tersi DEĞİL — lottery-templates.ts'in kendi
// priority_tiers/age_groups sabitleri PriorityFlagKeyV2 tipini kullandığından
// ters yönlü bir import DÖNGÜSEL olurdu).
export const LOTTERY_TEMPLATE_KEYS = ['ozel', 'resmi'] as const;
export type LotteryTemplateKey = (typeof LOTTERY_TEMPLATE_KEYS)[number];

// criteria v2 öncelik anahtar sözlüğü (spec §4.5) — v1 PRIORITY_FLAG_KEYS'ten
// (yukarıda) BİLEREK AYRI bir sabit: v1 yalnız sibling/staff_child taşır ve
// mevcut v1 tüketiciler (criteriaSchema/priorityFlagsSchema) bu listeden
// OKUMAYA devam eder — burada listeyi BÜYÜTMEK o tüketicileri de büyütür ve
// v1'in "salt-okunur" sözleşmesini bozardı. v2 iki YENİ mevzuat bayrağı
// ekler: deferred_first_grade (OÖEİKY md.11(5)(c) — 69-71 ay ertelenmiş,
// önceki yıl okul öncesi almamış), in_catchment (md.11(5)(f) — kayıt alanı
// önceliği, ilk cümle).
export const PRIORITY_FLAG_KEYS_V2 = ['deferred_first_grade', 'in_catchment', 'sibling', 'staff_child'] as const;
export type PriorityFlagKeyV2 = (typeof PRIORITY_FLAG_KEYS_V2)[number];

// age_groups[].key — küçük harf/rakam/alt çizgi, ≤20 karakter (lottery-templates.ts'in
// bes_yas/dort_yas/uc_yas/iki_yas anahtarlarıyla AYNI kalıp — o dosya bu
// regex'e UYAR ama BAĞIMSIZ sabit metin olarak yazılır, buradan import
// ETMEZ; regex burada yalnız GİRDİ doğrulaması için var).
// G45 Faz 3 Görev 9 inceleme düzeltmesi (Minor 2) — export EDİLDİ:
// applicationV2Schema'nın superRefine'ı (aşağıda, `refinePositionRules`
// içinde) ve apps/web'in adım 3 dar şeması (kuraOncelikSchema,
// features/lottery/components/sihirbaz-adimlari.tsx) AYNI regex'i
// PAYLAŞIR — üçüncü bir yerel kopya artık GEREKMİYOR.
export const AGE_GROUP_KEY_REGEX = /^[a-z0-9_]{1,20}$/;

// age_groups[] — sıra = ÇEKİM SIRASI (E7 yardım metni, spec §4.5 yorumu);
// tekil grup kapısı: min_months ≤ max_months. Grup ARASI kurallar (üst sınır
// KESİN AZALAN, aralıklar kesişmez, class_ids ayrık) criteriaV2Schema'nın
// superRefine'ında (aşağıda) — TEK bir grubu tek başına doğrulayarak
// kontrol EDİLEMEZ, bütün diziye ihtiyaç var.
const ageGroupV2Schema = z
  .strictObject(
    {
      key: z
        .string()
        .regex(
          AGE_GROUP_KEY_REGEX,
          'Grup anahtarı küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)',
        ),
      label: z.string().trim().min(1, 'Grup adı gerekli').max(40, 'Grup adı en fazla 40 karakter olabilir'),
      min_months: z
        .number()
        .int('Alt ay sınırı tam sayı olmalı')
        .min(0, 'Alt ay sınırı negatif olamaz')
        .max(120, 'Alt ay sınırı en fazla 120 olabilir'),
      max_months: z
        .number()
        .int('Üst ay sınırı tam sayı olmalı')
        .min(0, 'Üst ay sınırı negatif olamaz')
        .max(120, 'Üst ay sınırı en fazla 120 olabilir'),
      quota: z
        .number()
        .int('Kontenjan tam sayı olmalı')
        .min(1, 'Kontenjan en az 1 olmalı')
        .max(500, 'Kontenjan en fazla 500 olabilir'),
      reserve_count: z
        .number()
        .int('Yedek sayısı tam sayı olmalı')
        .min(0, 'Yedek sayısı negatif olamaz')
        .max(500, 'Yedek sayısı en fazla 500 olabilir'),
      // Düzeltme turu 1 (G41 Görev 7, B15-ii, kontrolör kararı) — SQL
      // tarafı (save_lottery, 20260829140000_g41_tanim_rpc.sql) class_ids'i
      // HER ZAMAN `lower()` ile normalize edip saklar (kanonik TEK biçim,
      // büyük/küçük harf farklı ama AYNI sınıfı gösteren iki uuid string'i
      // yanlışlıkla "farklı" saydırmaz — (c0)/(c) tekrarsızlık/ayrıklık
      // kontrolleri de bu YÜZDEN artık büyük/küçük harf DUYARSIZ). TS
      // tarafı AYNI normalize kararını burada, doğrulamadan HEMEN SONRA
      // uygular — iki taraf class_ids saklama biçiminde AYRIŞMASIN diye.
      class_ids: z
        .array(z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir sınıf seçin'))
        .min(1, 'En az bir sınıf seçilmeli')
        .transform((ids) => ids.map((id) => id.toLowerCase())),
    },
    'Geçersiz yaş grubu alanı',
  )
  .refine((g) => g.min_months <= g.max_months, {
    message: 'Alt ay sınırı üst ay sınırından büyük olamaz',
    path: ['max_months'],
  });

export type AgeGroupV2Input = z.infer<typeof ageGroupV2Schema>;

// priority_tiers[] — her katman KENDİ İÇİNDE en az 1 anahtar + tekrarsız
// (aynı katmanda aynı bayrak iki kez anlamsız — "hem kardeş hem kardeş"
// önceliği tek bir koşuldan farksız olurdu).
const priorityTierV2Schema = z
  .array(z.enum(PRIORITY_FLAG_KEYS_V2, 'Geçerli bir öncelik anahtarı seçin'))
  .min(1, 'Katman en az bir öncelik anahtarı içermeli')
  .refine((tier) => new Set(tier).size === tier.length, 'Aynı katman içinde bir öncelik anahtarı tekrar edemez');

export const criteriaV2Schema = z
  .strictObject(
    {
      version: z.literal(2, 'Kriter sürümü 2 olmalı'),
      template: z.enum(LOTTERY_TEMPLATE_KEYS, 'Geçerli bir şablon seçin'),
      reference_date: z
        .string()
        .refine(isValidCalendarDate, 'Geçerli bir referans tarihi girin (YYYY-AA-GG)'),
      // varsayılan false (E2) — spec §4.5 yorumu AYNEN.
      show_initials: z.boolean().default(false),
      age_groups: z
        .array(ageGroupV2Schema)
        .min(1, 'En az bir yaş grubu gerekli')
        .max(6, 'En fazla 6 yaş grubu olabilir'),
      priority_tiers: z.array(priorityTierV2Schema).max(5, 'En fazla 5 katman olabilir'),
      family_unit: z.boolean(),
      balance: z.strictObject(
        {
          gender: z.boolean(),
          age: z.boolean(),
        },
        'Geçersiz denge alanı',
      ),
      inclusion_max_per_class: z
        .number()
        .int('Sınıf başına kaynaştırma sayısı tam sayı olmalı')
        .min(0, 'Sınıf başına kaynaştırma sayısı negatif olamaz')
        .max(10, 'Sınıf başına kaynaştırma sayısı en fazla 10 olabilir')
        .default(2),
      class_capacity_max: z
        .number()
        .int('Sınıf kapasitesi tam sayı olmalı')
        .min(1, 'Sınıf kapasitesi en az 1 olmalı')
        .max(40, 'Sınıf kapasitesi en fazla 40 olabilir')
        .default(20),
      tie_note: z.string().trim().max(200, 'Eşitlik notu en fazla 200 karakter olabilir').optional(),
    },
    'Geçersiz kriter anahtarı',
  )
  .superRefine((v, ctx) => {
    // (a) max_months KESİN AZALAN — sıra = çekim sırası (E7).
    for (let i = 1; i < v.age_groups.length; i += 1) {
      if (v.age_groups[i].max_months >= v.age_groups[i - 1].max_months) {
        ctx.addIssue({
          code: 'custom',
          path: ['age_groups', i, 'max_months'],
          message: 'Yaş grupları üst ay sınırına göre büyükten küçüğe sıralanmalı',
        });
      }
    }
    // (b) aralıklar KESİŞMEZ — ikili karşılaştırma, sıradan BAĞIMSIZ (yukarıdaki
    // (a) kuralı sıralamayı zorunlu kılsa da tek başına çakışmayı ELEMEZ —
    // ör. [40,71] ile [20,56] üst sınırı azalan olsa bile 40-56 çakışır).
    for (let i = 0; i < v.age_groups.length; i += 1) {
      for (let j = i + 1; j < v.age_groups.length; j += 1) {
        const a = v.age_groups[i];
        const b = v.age_groups[j];
        const cakisiyor = Math.max(a.min_months, b.min_months) <= Math.min(a.max_months, b.max_months);
        if (cakisiyor) {
          ctx.addIssue({
            code: 'custom',
            path: ['age_groups', j],
            message: 'Yaş grubu ay aralıkları birbiriyle çakışamaz',
          });
        }
      }
    }
    // (c0) class_ids GRUP İÇİNDE TEKRARSIZ (düzeltme turu 1, kontrolör
    // bulgusu) — AYNI grubun class_ids dizisinde aynı sınıf iki kez
    // geçemez ("bes_yas: [A, A]" anlamsız — bir sınıf o gruba zaten
    // ATANMIŞ, tekrarı hiçbir şey ifade etmez). Bu, aşağıdaki (c)'nin
    // GRUPLAR ARASI ayrıklık kuralından BAĞIMSIZ bir kapı (o kural yalnız
    // FARKLI gruplar arasındaki çakışmayı yakalar, TEK bir grubun kendi
    // içindeki tekrarı DEĞİL).
    v.age_groups.forEach((group, index) => {
      if (new Set(group.class_ids).size !== group.class_ids.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['age_groups', index, 'class_ids'],
          message: 'Aynı yaş grubu içinde bir sınıf tekrar edemez',
        });
      }
    });
    // (c) class_ids GRUPLAR ARASI AYRIK (E14) — bir sınıf yalnız tek yaş
    // grubuna atanabilir (ilk gördüğü grup dışında BAŞKA bir grupta tekrar
    // ederse ikinci geçtiği grup işaretlenir).
    const gorulenSinifGrubu = new Map<string, number>();
    v.age_groups.forEach((group, index) => {
      group.class_ids.forEach((classId) => {
        const ilkGrup = gorulenSinifGrubu.get(classId);
        if (ilkGrup === undefined) {
          gorulenSinifGrubu.set(classId, index);
        } else if (ilkGrup !== index) {
          ctx.addIssue({
            code: 'custom',
            path: ['age_groups', index, 'class_ids'],
            message: 'Bir sınıf birden fazla yaş grubuna atanamaz',
          });
        }
      });
    });
    // (d) 'ozel' şablonu → sınıf kapasitesi 20'yi AŞAMAZ (ÖÖKY 48(1) —
    // "en fazla 20, artırılamaz"; §2 tablosu).
    if (v.template === 'ozel' && v.class_capacity_max > 20) {
      ctx.addIssue({
        code: 'custom',
        path: ['class_capacity_max'],
        message: "Özel kurumlarda sınıf kapasitesi 20'yi aşamaz (ÖÖKY 48(1))",
      });
    }
  });

export type CriteriaV2Input = z.infer<typeof criteriaV2Schema>;

// ════════════════════════════════════════════════════════════════════
// lotterySchema — save_lottery SQL'iyle bire bir: title 1..120, period
// ^\d{4}-\d{4}$ + ikinci yıl=ilk+1, quota 1..500 int, reserveCount 0..500 int.
// ════════════════════════════════════════════════════════════════════

const PERIOD_PATTERN = /^\d{4}-\d{4}$/;

// G30 Faz 5/D — plannedDate'in "bugünden geri olamaz" sınırı (TK4, SQL'deki
// `v_planned_date < v_today` — Europe/Istanbul takvim günü). date-utils.ts'in
// kendi başlık yorumundaki "Diğer tarih yardımcıları" notu gereği eşik-fonksiyonları BİLEREK merkezi
// TUTULMAZ (her biri farklı bir SQL sözleşmesinin eşiğini kodluyor, gerçek
// kopya DEĞİL) — applicationSchema'nın isFutureDate/isTenYearsOrOlder AYNI
// dosya-içi yerel yardımcı kalıbı burada da izlenir.
function isBeforeToday(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return inputDate.getTime() < today.getTime();
}

// Boş string formun "seçilmedi" hâli — DatePicker temizlenince field.onChange('')
// çağrılır (etkinlik-modal.tsx toPickerDate/toFormDate kalıbı AYNEN); RPC'ye
// hiç `planned_date` ANAHTARI gönderilmemesi gerektiğinden api.ts bu boş
// stringi ayıklar (saveLottery — üçlü anahtar sözleşmesi SQL'le bire bir).
const plannedDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
  .refine((value) => !isValidCalendarDate(value) || !isBeforeToday(value), 'Planlanan tarih bugünden geri olamaz')
  .optional()
  .or(z.literal(''));

const periodSchema = z
  .string()
  .regex(PERIOD_PATTERN, 'Geçerli bir dönem girin (ör. 2027-2028)')
  .refine((value) => {
    if (!PERIOD_PATTERN.test(value)) return true; // biçim zaten geçersizse ikinci hata eklenmez.
    const first = Number(value.slice(0, 4));
    const second = Number(value.slice(5, 9));
    return second === first + 1;
  }, 'İkinci yıl ilk yıldan bir fazla olmalı (ör. 2027-2028)');

export const lotterySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Başlık gerekli')
    .max(120, 'Başlık en fazla 120 karakter olabilir'),
  period: periodSchema,
  quota: trSayi(
    z
      .number({ error: TAM_SAYI_HATA })
      .int('Kontenjan tam sayı olmalı')
      .min(1, 'Kontenjan en az 1 olmalı')
      .max(500, 'Kontenjan en fazla 500 olabilir'),
  ),
  reserveCount: trSayi(
    z
      .number({ error: TAM_SAYI_HATA })
      .int('Yedek sayısı tam sayı olmalı')
      .min(0, 'Yedek sayısı negatif olamaz')
      .max(500, 'Yedek sayısı en fazla 500 olabilir'),
  ),
  criteria: criteriaSchema.default({ tiers: [], tieNote: null }),
  plannedDate: plannedDateSchema,
});

export type LotteryInput = z.infer<typeof lotterySchema>;

// ════════════════════════════════════════════════════════════════════
// applicationSchema — save_application SQL'iyle bire bir: ad/soyad 1..80,
// birthDate isValidCalendarDate + gelecekte-değil + bugünden 10 yıldan eski
// DEĞİL (`v_birth_date > v_today or v_birth_date <= today-10y` → invalid),
// gender opsiyonel enum, guardianName 1..120, guardianPhone 5..20,
// guardianEmail opsiyonel basit e-posta, priorityFlags Record<flag,boolean>
// strict, note ≤500 opsiyonel.
// ════════════════════════════════════════════════════════════════════

function isFutureDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return inputDate.getTime() > today.getTime();
}

// save_application SQL'iyle aynı sınır: `v_birth_date <= (v_today - interval
// '10 years')::date` reddedilir — yani doğum tarihi bugünden TAM 10 yıl önce
// VEYA daha eski olamaz (10. yaş günü dahil red, SQL `<=` kullanıyor).
function isTenYearsOrOlder(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const tenYearsAgo = new Date();
  tenYearsAgo.setHours(0, 0, 0, 0);
  tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);
  return inputDate.getTime() <= tenYearsAgo.getTime();
}

const applicationBirthDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir doğum tarihi girin')
  // Biçim zaten geçersizse ikinci kez hata eklememek için o durumda true (geç) döner —
  // asıl hata yukarıdaki refine'dan gelir.
  .refine(
    (value) => !isValidCalendarDate(value) || !isFutureDate(value),
    'Doğum tarihi gelecekte olamaz',
  )
  .refine(
    (value) => !isValidCalendarDate(value) || isFutureDate(value) || !isTenYearsOrOlder(value),
    'Doğum tarihi 10 yıldan eski olamaz',
  );

// Boş kabuk `as Record<...>` ile
// açılır, döngü PRIORITY_FLAG_KEYS'ten TEK TEK doldurur — anahtar kümesi
// genişlediğinde (yorum: "MVP seti — anahtar sözlüğü genişletilebilir") tek
// değişiklik noktası PRIORITY_FLAG_KEYS'in kendisi kalır, şema burada elle
// KOPYALANMAZ.
const priorityFlagsShape = {} as Record<PriorityFlagKey, z.ZodBoolean>;
for (const key of PRIORITY_FLAG_KEYS) {
  priorityFlagsShape[key] = z.boolean();
}

const priorityFlagsSchema = z.strictObject(priorityFlagsShape, 'Geçersiz öncelik anahtarı');

const emailPattern = /^[^@\s]+@[^@\s]+$/;

export const applicationSchema = z.object({
  period: periodSchema,
  childFirstName: z.string().trim().min(1, 'Ad gerekli').max(80, 'Ad en fazla 80 karakter olabilir'),
  childLastName: z
    .string()
    .trim()
    .min(1, 'Soyad gerekli')
    .max(80, 'Soyad en fazla 80 karakter olabilir'),
  birthDate: applicationBirthDateSchema,
  gender: z.enum(['female', 'male', 'unspecified'], 'Geçerli bir cinsiyet seçin').optional(),
  guardianName: z
    .string()
    .trim()
    .min(1, 'Veli adı gerekli')
    .max(120, 'Veli adı en fazla 120 karakter olabilir'),
  guardianPhone: z
    .string()
    .trim()
    .min(5, 'Geçerli bir telefon girin')
    .max(20, 'Geçerli bir telefon girin'),
  guardianEmail: z
    .string()
    .trim()
    .regex(emailPattern, 'Geçerli bir e-posta adresi girin')
    .optional()
    .or(z.literal('')),
  priorityFlags: priorityFlagsSchema.partial().default({}),
  note: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').optional(),
  // G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki KVKK onayları. `consentAt`
  // İSTEMCİDEN GELMEZ (sunucu damgalar) — geriye tarihlenemesin.
  consentKvkkAydinlatma: z.boolean().default(false),
  consentPhoto: z.boolean().default(false),
  consentHealthData: z.boolean().default(false),
  consentChannel: z.enum(['panel', 'paper'], 'Geçerli bir kanal seçin').default('panel'),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

// ════════════════════════════════════════════════════════════════════
// G45 Faz 3 Görev 7 (E19) — applicationV2Schema BURAYA TAŞINDI (önceki
// konumu: o tarihte apps/web/src/features/lottery/components/application-form-dialog.tsx:101-156,
// G41 Kura v2 Görev 14 tanıtımı). Taşıma gerekçesi:
// dialog Faz 3'te dört adımlı sihirbaza dönüşünce SİLİNECEK (Görev 11) —
// şema dialog'la BİRLİKTE kalsaydı istemci v2 doğrulaması sessizce
// kaybolurdu (derleme kırılmaz, hiçbir test kırmızıya dönmez). Kurallar
// BİREBİR taşındı (diff kanıtı gorev-7-report.md'de) — TEK yapısal fark:
// `AGE_GROUP_KEY_REGEX`'in artık criteriaV2Schema'nın ZATEN kullandığı
// yukarıdaki (`export const AGE_GROUP_KEY_REGEX`) TEK modül-içi kopyayı PAYLAŞMASI (önceden
// dialog kendi yerel kopyasını taşıyordu — o zamanki kart kapsamı
// "apps/web yalnız" olduğundan paylaşılan dosyaya dokunulamıyordu, artık
// AYNI dosyanın içindeyiz, tek kaynak ilkesi ikinci bir kopyayı GEREKTİRMEZ).
//
// LOTTERY_POSITIONS/DOGRUDAN_REASON_CODES/HAVUZ_DISI_REASON_CODES de AYNI
// gerekçeyle BURAYA taşındı (G41 Kura v2 Görev 14'te "kart kapsamı apps/web
// yalnız" olduğu için api.ts'te tanımlanmışlardı — applicationV2Schema
// bunlara DOĞRUDAN bağımlı, tek doğru kaynak ilkesi şemanın taşındığı yere
// gitmelerini gerektirir). `features/lottery/api.ts` bunları artık BURADAN
// import edip YENİDEN İHRAÇ eder — results.tsx/messages.ts/application-
// form-dialog.tsx gibi mevcut tüketiciler '../api'den okumaya devam eder,
// HİÇBİRİ bu taşımayla değişmedi.
// ════════════════════════════════════════════════════════════════════

export const LOTTERY_POSITIONS = ['havuz', 'dogrudan', 'havuz_disi'] as const;
export type LotteryPositionValue = (typeof LOTTERY_POSITIONS)[number];

// dogrudan ve havuz_disi AYRI kod kümeleri taşır (§4.2 tablosu); okul_karari/
// diger İKİSİNDE de VAR (RPC'nin `in (...)` listeleri BİREBİR).
export const DOGRUDAN_REASON_CODES = [
  'sehit_gazi',
  'ozel_egitim',
  'personel_cocugu',
  'koruma_altinda',
  'milli_sporcu',
  'okul_karari',
  'diger',
] as const;
export type DogrudanReasonCode = (typeof DOGRUDAN_REASON_CODES)[number];

export const HAVUZ_DISI_REASON_CODES = ['yas_disi', 'belge_eksik', 'okul_karari', 'diger'] as const;
export type HavuzDisiReasonCode = (typeof HAVUZ_DISI_REASON_CODES)[number];

// messages.ts'in `gerekceSecenekleri` sözlüğü bu birleşimin TAMAMINI etiketler
// (satisfies Record<PositionReasonCode,string> — iki kümenin BİRLEŞİMİ, ortak
// üyeler ['okul_karari','diger'] TypeScript union'da doğal olarak tekilleşir).
export type PositionReasonCode = DogrudanReasonCode | HavuzDisiReasonCode;

// G45 Faz 3 Görev 9 inceleme düzeltmesi (Minor 1) — applicationV2Schema'nın
// superRefine'ından yalnız lotteryPosition/positionReasonCode/positionNote/
// ageGroupKeyOverride'ı ilgilendiren ALTI kural (A1/A2/A3/B/C1/C2) BURAYA
// SAF bir fonksiyon olarak çıkarıldı — apps/web'in adım 3 dar şeması
// (kuraOncelikSchema, features/lottery/components/sihirbaz-adimlari.tsx)
// `.shape.<alan>` ile ALAN-düzeyi doğrulamayı taşıyabiliyordu (dosya başı
// "ŞEMA KAYNAĞI" yorumu) ama superRefine'ın KENDİSİNİ
// TAŞIYAMIYORDU — önceden bu altı kural İKİ YERDE elle kopyalanmıştı (Görev
// 9 ilk turu). Artık TEK gövde: applicationV2Schema kendi superRefine'ında
// bunu çağırır (aşağıda), kuraOncelikSchema da AYNI fonksiyonu çağırır —
// Görev 7'nin şeması değişince adım 3 artık SESSİZCE IRAKSAYAMAZ.
// specialEducation/consentHealthData'ya bağlı E/D kuralları BURAYA
// TAŞINMADI (adım 3'ün alan kümesini AŞIYOR, applicationV2Schema'nın kendi
// superRefine'ında İNLINE kalır — aşağıda).
export interface PositionRefinementInput {
  lotteryPosition: LotteryPositionValue;
  positionReasonCode: string | null;
  positionNote: string | null;
  ageGroupKeyOverride: string | null;
}

export function refinePositionRules(v: PositionRefinementInput, ctx: z.RefinementCtx): void {
  if (v.lotteryPosition === 'havuz') {
    if (v.positionReasonCode !== null) {
      ctx.addIssue({ code: 'custom', path: ['positionReasonCode'], message: 'Havuzda gerekçe seçilemez' });
    }
  } else if (v.lotteryPosition === 'dogrudan') {
    if (!v.positionReasonCode || !(DOGRUDAN_REASON_CODES as readonly string[]).includes(v.positionReasonCode)) {
      ctx.addIssue({ code: 'custom', path: ['positionReasonCode'], message: 'Bir gerekçe seç' });
    }
  } else {
    if (!v.positionReasonCode || !(HAVUZ_DISI_REASON_CODES as readonly string[]).includes(v.positionReasonCode)) {
      ctx.addIssue({ code: 'custom', path: ['positionReasonCode'], message: 'Bir gerekçe seç' });
    }
  }
  if ((v.positionReasonCode === 'okul_karari' || v.positionReasonCode === 'diger') && !v.positionNote) {
    ctx.addIssue({ code: 'custom', path: ['positionNote'], message: 'Bu gerekçe için not girilmesi gerekir' });
  }
  if (v.ageGroupKeyOverride) {
    if (v.lotteryPosition !== 'dogrudan') {
      ctx.addIssue({
        code: 'custom',
        path: ['ageGroupKeyOverride'],
        message: 'Yaş grubu yalnız doğrudan yerleştirmede elle girilebilir',
      });
    } else if (!AGE_GROUP_KEY_REGEX.test(v.ageGroupKeyOverride)) {
      ctx.addIssue({
        code: 'custom',
        path: ['ageGroupKeyOverride'],
        message: 'Küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)',
      });
    }
  }
}

// applicationSchema'yı ALTI yeni alanla `.extend()`ler (criteriaSchema'nın
// v1/v2 ayrımından FARKLI: burada v1 GENİŞLETİLİR, AYRI bir ağaç kurulmaz —
// G41 Görev 14 kart kararı, applicationSchema'nın kendisi hiçbir zaman
// DEĞİŞMEDİ). Zod hata mesajları BURADA da (applicationSchema'nın kendi
// 'Ad gerekli' vb. literalleri İLE AYNI emsal) İNLINE Türkçe'dir — bir zod
// doğrulama mesajı bir şema SÖZLEŞMESİ detayıdır, ekranda gösterilen bir
// metin DEĞİLDİR (kod tabanının hiçbir zod şeması messages.ts'ten okumaz).
export const applicationV2Schema = applicationSchema
  .extend({
    lotteryPosition: z.enum(LOTTERY_POSITIONS, 'Geçerli bir kura konumu seçin'),
    positionReasonCode: z.string().nullable(),
    positionNote: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').nullable(),
    ageGroupKeyOverride: z.string().nullable(),
    specialEducation: z.boolean(),
    preferredClassIds: z.array(z.string()),
  })
  .superRefine((v, ctx) => {
    refinePositionRules(v, ctx);
    if (v.specialEducation && !v.consentHealthData) {
      ctx.addIssue({
        code: 'custom',
        path: ['specialEducation'],
        message: 'Sağlık verisi işleme rızası olmadan işaretlenemez',
      });
    }
    if (v.positionReasonCode === 'ozel_egitim' && !(v.specialEducation && v.consentHealthData)) {
      ctx.addIssue({
        code: 'custom',
        path: ['positionReasonCode'],
        message: 'Özel eğitim gerekçesi, özel eğitim işaretini ve sağlık verisi rızasını gerektirir',
      });
    }
  });

export type ApplicationV2Input = z.infer<typeof applicationV2Schema>;

// ════════════════════════════════════════════════════════════════════
// enrollSchema — enroll_application SQL'iyle bire bir: applicationId/classId uuid.
// BULGU (Dalga 4 Görev 15 E2E, Fix Turu 1 — dormant/tutarlılık): zod
// `.uuid()` RFC4122-katı, seed.sql'in elle kurulmuş classes id'leri bu kalıba
// uymaz. Gerekçe: `@shared/uuid:UUID_BICIM_REGEX` başlık yorumu.
// ════════════════════════════════════════════════════════════════════

export const enrollSchema = z.object({
  applicationId: z.string().regex(UUID_BICIM_REGEX),
  classId: z.string().regex(UUID_BICIM_REGEX),
});

export type EnrollInput = z.infer<typeof enrollSchema>;

// ════════════════════════════════════════════════════════════════════
// verifyLotteryIntegrity — istemci bütünlük doğrulayıcısı. MÜHÜRLENMİŞ
// kanonik biçimlerin (20260803130000_kura_rpc.sql başlık yorumu) BAĞIMSIZ TS
// yeniden üretimi — TEK BİR karakter sapma doğrulamayı kırar, bu yüzden aşağıdaki
// satır biçimleri o dosyadaki mühürlerle BİREBİR eşleşmeli:
//
//   payload satırı: `id|first_name|last_name|YYYY-MM-DD|k1=true,k2=false`
//     (flag anahtarları alfabetik sıralı; boş flags → boş segment), `\n` ile
//     birleşir (sonda \n YOK), payload id::text ASC sırayla (kanonik havuz
//     sırası — çağıranın verdiği sıradan BAĞIMSIZ, doğrulayıcı KENDİSİ sıralar).
//   result satırı: `rank|application_id|outcome`, rank ASC, `\n` ile birleşir.
//
// Girdi tipleri (CanonicalApplication/CanonicalResult) BİLEREK DB'nin kendi
// snake_case alan adlarını taşır (lottery_snapshots.payload jsonb'si ve
// lottery_results satırları BİREBİR bu şekle sahip) — applicationSchema'nın
// camelCase form alanlarıyla KARIŞTIRILMAMALI; bu tip kullanıcı girdisini
// DEĞİL, DB'nin ürettiği kanonik kaydı temsil eder (doğrulayıcılar bu
// satırları doğrudan RPC/select çıktısından besler).
// ════════════════════════════════════════════════════════════════════

export interface CanonicalApplication {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string; // 'YYYY-MM-DD'
  priority_flags: Record<string, boolean>;
}

export interface CanonicalResult {
  rank: number;
  application_id: string;
  outcome: 'placed' | 'reserve';
}

export interface VerifyLotteryIntegrityInput {
  seedHex: string;
  seedHash: string;
  payload?: CanonicalApplication[];
  payloadHash?: string;
  results?: CanonicalResult[];
  resultHash?: string;
}

export interface VerifyLotteryIntegrityResult {
  seedOk: boolean;
  payloadOk: boolean | null;
  resultOk: boolean | null;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // `new Uint8Array(bytes)` — kopyalayan overload'ı KASITLI seçer (Görev 5
  // dersi, packages/shared/src/lottery-shuffle.ts'teki sha256 ile AYNI kalıp):
  // TS'in Uint8Array<ArrayBufferLike> ile SubtleCrypto'nun beklediği
  // Uint8Array<ArrayBuffer> arasındaki genel-parametre uyuşmazlığını
  // `as`/tip zorlaması OLMADAN, tazelenmiş bir ArrayBuffer'a kopyalayarak çözer.
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return bytesToHex(new Uint8Array(digest));
}

function buildPayloadText(payload: readonly CanonicalApplication[]): string {
  const sorted = [...payload].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sorted
    .map((app) => {
      const flagSegment = Object.keys(app.priority_flags)
        .sort()
        .map((key) => `${key}=${app.priority_flags[key] ? 'true' : 'false'}`)
        .join(',');
      return `${app.id}|${app.first_name}|${app.last_name}|${app.birth_date}|${flagSegment}`;
    })
    .join('\n');
}

function buildResultText(results: readonly CanonicalResult[]): string {
  const sorted = [...results].sort((a, b) => a.rank - b.rank);
  return sorted.map((r) => `${r.rank}|${r.application_id}|${r.outcome}`).join('\n');
}

/**
 * `seedHex`'ten `seedHash`'i, verilirse `payload`'dan `payloadHash`'i ve
 * `results`'tan `resultHash`'i istemcide BAĞIMSIZ yeniden hesaplayıp
 * karşılaştırır. `payload`/`payloadHash` çiftinden biri eksikse (aynı şekilde
 * `results`/`resultHash`) o alan hesaplanamaz → `null` döner ("veri verilmedi"
 * anlamında — `false` ile KARIŞTIRILMAMALI, `false` "hesaplandı ama uyuşmadı"
 * demektir).
 */
export async function verifyLotteryIntegrity(
  girdi: VerifyLotteryIntegrityInput,
): Promise<VerifyLotteryIntegrityResult> {
  const seedBytes = hexToBytes(girdi.seedHex);
  const computedSeedHash = await sha256Hex(seedBytes);
  const seedOk = computedSeedHash === girdi.seedHash.toLowerCase();

  let payloadOk: boolean | null = null;
  if (girdi.payload !== undefined && girdi.payloadHash !== undefined) {
    const payloadText = buildPayloadText(girdi.payload);
    const computedPayloadHash = await sha256Hex(new TextEncoder().encode(payloadText));
    payloadOk = computedPayloadHash === girdi.payloadHash.toLowerCase();
  }

  let resultOk: boolean | null = null;
  if (girdi.results !== undefined && girdi.resultHash !== undefined) {
    const resultText = buildResultText(girdi.results);
    const computedResultHash = await sha256Hex(new TextEncoder().encode(resultText));
    resultOk = computedResultHash === girdi.resultHash.toLowerCase();
  }

  return { seedOk, payloadOk, resultOk };
}
