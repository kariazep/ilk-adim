import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { SAYI_HATA, TUTAR_HATA, trSayi } from './sayi';
import { UUID_BICIM_REGEX } from './uuid';

// fee_plans.period / invoices.status / payments.method CHECK kısıtları
// (supabase/migrations/20260727224120_fees.sql) + save_fee_plan/generate_invoices/
// record_payment RPC sözleşmeleri (20260801100000_fee_rpc.sql +
// 20260801110000_payments_overdue.sql) ile bire bir aynı tutulmalı.
export const FEE_PERIODS = ['monthly', 'term', 'yearly'] as const;

export type FeePeriod = (typeof FEE_PERIODS)[number];

export const PAYMENT_METHODS = ['cash', 'transfer', 'card'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

// G89-A — record_payment/manage-fees ekranlarının (tahsilat Sheet'i, dekont
// onayı, makbuz PDF'i) ortak yöntem→Türkçe eşlemesi TEK kaynağı. Önceden
// `features/fees/messages.ts` (`FEES_METIN.faturalar.tahsilat.yontemSecenekleri`)
// bu değerleri KENDİ İÇİNDE tanımlıyordu — G89'un makbuz PDF'i (Dalga C,
// Deno/Vite sınırı yüzünden `apps/web`'i import EDEMEZ) aynı üç etiketi
// tekrar yazmak yerine buradan okur. Değerler mevcut UI etiketleriyle
// BİREBİR AYNI tutuldu (grep `apps/web/src` — yalnız bu üç değer; `Havale/EFT`
// GİBİ FARKLI bir metin BİLEREK kullanılmadı, features/official-letter/
// messages.ts'teki ayrı 'Banka Havalesi / EFT' etiketine DOKUNULMADI, o ayrı
// bir alan).
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Nakit',
  transfer: 'Havale',
  card: 'Kart',
};

export const FEE_STATUSES = ['pending', 'partial', 'paid', 'overdue', 'cancelled'] as const;

export type FeeStatus = (typeof FEE_STATUSES)[number];

// teknik-mimari.md §9.4 — "aidat DURUMDUR (kimlik DEĞİL)" ilkesinin durum→
// Türkçe etiket eşlemesinin TEK kaynağı. G69 Dalga F-1 (rapor 70 §5 #5)
// öncesinde bu harita `apps/web/src/components/ui/fee-status-badge.tsx`teydi
// (bir UI bileşeni dosyası, hem ekran hem veri-katmanı — `features/
// data-export`in kendi yerel kopyası `FEE_DURUM_ETIKETLERI` — tarafından
// ithal ediliyordu); artık paylaşımlı, bağımlılıksız bir katmanda TEK
// tanımdır. `fee-status-badge.tsx` yalnız TON (Badge rengi, ekran-katmanı
// bir karar) eşlemesini taşımaya devam eder, buradan ithal eder.
export const FEE_STATUS_LABEL: Record<FeeStatus, string> = {
  paid: 'Ödendi',
  overdue: 'Gecikmiş',
  pending: 'Beklemede',
  partial: 'Kısmi',
  cancelled: 'İptal',
};

// save_fee_plan SQL'iyle aynı sınır: name trim sonrası boş OLAMAZ, en fazla 80
// karakter; amount numeric(12,2), 0'dan büyük ve 1.000.000'ı aşamaz.
export const feePlanSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Plan adı gerekli')
    .max(80, 'Plan adı en fazla 80 karakter olabilir'),
  amount: trSayi(
    z
      .number({ error: TUTAR_HATA })
      .positive('Tutar sıfırdan büyük olmalı')
      .max(1_000_000, 'Tutar en fazla 1.000.000 olabilir'),
  ),
  period: z.enum(FEE_PERIODS, 'Geçerli bir dönem seçin'),
  academicYear: z.string().trim().nullable().default(null),
  isActive: z.boolean(),
});

export type FeePlanInput = z.infer<typeof feePlanSchema>;

// record_payment SQL'iyle aynı sınır: `paid_at > bugün+1` — yarın (+1) kabul,
// +2 gün ve sonrası red (İstanbul UTC+3 gece 00-03 arası current_date(UTC) geride
// kalır — @shared/attendance ile aynı kalıp).
function isBeyondTomorrow(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return inputDate.getTime() > tomorrow.getTime();
}

// generate_invoices SQL'iyle aynı üst sınır: `v_due_date > (v_today + interval
// '2 years')::date` — bugün+2yıl KABUL (DB `>` kullanıyor, eşitlik geçer),
// bugün+2yıl+1gün ve sonrası red.
function isBeyondTwoYears(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const limit = new Date();
  limit.setHours(0, 0, 0, 0);
  limit.setFullYear(limit.getFullYear() + 2);
  return inputDate.getTime() > limit.getTime();
}

// generate_invoices SQL'i due_date için GEÇMİŞ tarihe izin verir (dönem başı
// gecikmiş üretim meşru) — alt sınır YOK, yalnız üst sınır (+2 yıl) DB ile
// birebir (20260801100000_fee_rpc.sql:249). +1 toleransı YOK (o kural
// yalnız paidAt'e özgü, record_payment sözleşmesi).
const dueDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
  // Biçim zaten geçersizse ikinci kez hata eklememek için o durumda true (geç) döner —
  // asıl hata yukarıdaki refine'dan gelir.
  .refine(
    (value) => !isValidCalendarDate(value) || !isBeyondTwoYears(value),
    'Vade tarihi iki yıldan ileri olamaz',
  );

// record_payment SQL'iyle aynı sınır: paidAt yarından ileri olamaz (+1 tolerans).
const paidAtSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
  // Biçim zaten geçersizse ikinci kez hata eklememek için o durumda true (geç) döner —
  // asıl hata yukarıdaki refine'dan gelir.
  .refine(
    (value) => !isValidCalendarDate(value) || !isBeyondTomorrow(value),
    'Ödeme tarihi yarından ileri olamaz',
  );

// G89-A — save_fee_adjustment SQL'inin `tur`/`hesap` CHECK kısıtlarıyla aynı
// iki kapalı küme (20260924150000_g89_aidat_kalemler.sql, K1). `indirim` bir
// faturadan düşer, `ek_kalem` bir faturaya eklenir — ikisi de çocuğa KALICI
// tanımlanır (plana değil), `generate_invoices` her üretimde okur.
export const FEE_ADJUSTMENT_TURLERI = ['indirim', 'ek_kalem'] as const;

export type FeeAdjustmentTur = (typeof FEE_ADJUSTMENT_TURLERI)[number];

export const FEE_ADJUSTMENT_HESAP = ['yuzde', 'tutar'] as const;

export type FeeAdjustmentHesap = (typeof FEE_ADJUSTMENT_HESAP)[number];

export const FEE_ADJUSTMENT_TUR_LABEL: Record<FeeAdjustmentTur, string> = {
  indirim: 'İndirim',
  ek_kalem: 'Ek kalem',
};

// invoice_items.tur CHECK kısıtıyla aynı üç değer (K2) — `aidat` faturanın
// taban kalemi (plan tutarı), `indirim`/`ek_kalem` FEE_ADJUSTMENT_TURLERI'nin
// fatura üzerindeki izdüşümüdür (bir fatura kalemi, bir tanımdan TÜREYEBİLİR
// ama tanımdan BAĞIMSIZ da elle düzenlenebilir — `update_invoice_items`).
export const INVOICE_ITEM_TURLERI = ['aidat', 'indirim', 'ek_kalem'] as const;

export type InvoiceItemTur = (typeof INVOICE_ITEM_TURLERI)[number];

export const INVOICE_ITEM_TUR_LABEL: Record<InvoiceItemTur, string> = {
  aidat: 'Aidat',
  indirim: 'İndirim',
  ek_kalem: 'Ek kalem',
};

// save_fee_adjustment SQL'iyle aynı sınırlar (K1 CHECK'leri): ad 1–80, deger
// >0 ve ≤1.000.000, `hesap='yuzde'` iken deger ≤100 (yüzde >100 anlamsız),
// `tur='ek_kalem'` iken `hesap` YALNIZ 'tutar' olabilir (yüzdelik bir "ek
// kalem" — neyin yüzdesi belirsiz, K1 kararı), `academic_year` ya null (her
// yıl geçerli) ya da fee_plans.academic_year İLE AYNI 'YYYY-YYYY' biçimi,
// `note` ≤200.
export const feeAdjustmentSchema = z
  .object({
    tur: z.enum(FEE_ADJUSTMENT_TURLERI, 'Geçerli bir tür seçin'),
    ad: z
      .string()
      .trim()
      .min(1, 'Ad gerekli')
      .max(80, 'Ad en fazla 80 karakter olabilir'),
    hesap: z.enum(FEE_ADJUSTMENT_HESAP, 'Geçerli bir hesap türü seçin'),
    deger: trSayi(
      z
        .number({ error: SAYI_HATA })
        .positive('Değer sıfırdan büyük olmalı')
        .max(1_000_000, 'Değer en fazla 1.000.000 olabilir'),
    ),
    academicYear: z
      .string()
      .regex(/^[0-9]{4}-[0-9]{4}$/, 'Eğitim yılı YYYY-YYYY biçiminde olmalı')
      .nullable()
      .default(null),
    isActive: z.boolean(),
    note: z
      .string()
      .trim()
      .max(200, 'Not en fazla 200 karakter olabilir')
      .nullable()
      .default(null),
  })
  .superRefine((values, ctx) => {
    if (values.hesap === 'yuzde' && values.deger > 100) {
      ctx.addIssue({ code: 'custom', path: ['deger'], message: 'Yüzde değeri en fazla 100 olabilir' });
    }
    if (values.tur === 'ek_kalem' && values.hesap !== 'tutar') {
      ctx.addIssue({ code: 'custom', path: ['hesap'], message: 'Ek kalem yalnız tutar bazlı olabilir' });
    }
  });

export type FeeAdjustmentInput = z.infer<typeof feeAdjustmentSchema>;

// update_invoice_items SQL'iyle aynı sınırlar (K4): 1–20 kalem, en az bir
// `aidat` kalemi ZORUNLU (fatura tabansız kalamaz), her kalemin `tutar`ı ≥0
// (indirim POZİTİF saklanır — işaret `tur`dan) ve ≤1.000.000.
const invoiceItemSchema = z.object({
  tur: z.enum(INVOICE_ITEM_TURLERI, 'Geçerli bir kalem türü seçin'),
  ad: z
    .string()
    .trim()
    .min(1, 'Kalem adı gerekli')
    .max(80, 'Kalem adı en fazla 80 karakter olabilir'),
  tutar: trSayi(
    z
      .number({ error: TUTAR_HATA })
      .min(0, 'Tutar negatif olamaz')
      .max(1_000_000, 'Tutar en fazla 1.000.000 olabilir'),
  ),
});

export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;

export const invoiceItemsSchema = z
  .array(invoiceItemSchema)
  .min(1, 'En az bir kalem olmalı')
  .max(20, 'En fazla 20 kalem olabilir')
  .superRefine((items, ctx) => {
    if (!items.some((item) => item.tur === 'aidat')) {
      ctx.addIssue({ code: 'custom', message: 'En az bir aidat kalemi olmalı' });
    }
  });

// generate_invoices'in dry_run önizlemesindeki tek bir satırın kalemi —
// `invoice_items` tablosunun istemci-taraflı ikizi (`id`/`invoice_id` YOK,
// henüz yazılmadı). Web `features/fees/api.ts`'teki `InvoiceItem` (kayıtlı
// kalem, `id?`/`feeAdjustmentId?` taşır) bu şekli GENİŞLETİR — burada
// yalnız `ortukKalemler`in döndürdüğü minimal alt küme tanımlanır.
export interface InvoiceItem {
  sira: number;
  tur: InvoiceItemTur;
  ad: string;
  tutar: number;
}

// generate_invoices SQL'iyle AYNI kural (K3): toplam = Σaidat + Σek_kalem −
// Σindirim, kuruşa yuvarlanır. YÜZDE HESABI YAPMAZ — kalemler zaten SQL'de
// (ya da `ortukKalemler`de) tutara çevrilmiş gelir, burası yalnız toplar/
// çıkarır (istemci tarafında ikinci bir "yüzde × taban" hesabı İCAT EDİLMEZ,
// tek doğru kaynak RPC'dir).
export function kalemToplam(kalemler: { tur: InvoiceItemTur; tutar: number }[]): number {
  const toplam = kalemler.reduce((sum, kalem) => (kalem.tur === 'indirim' ? sum - kalem.tutar : sum + kalem.tutar), 0);
  return Math.round(toplam * 100) / 100;
}

// K2 — kalemsiz (eski) bir fatura okunduğunda istemcide türetilen tek örtük
// `aidat` kalemi (migration geri doldurma YAPMAZ, dosya başı yorumu AYNEN).
// `planAdi` genelde `fee_plans.name`dir; plan silinmiş/bulunamamışsa
// `INVOICE_ITEM_TUR_LABEL.aidat` ('Aidat') yedek adı kullanılır.
export function ortukKalemler(planAdi: string | null, amount: number): InvoiceItem[] {
  return [{ sira: 1, tur: 'aidat', ad: planAdi ?? INVOICE_ITEM_TUR_LABEL.aidat, tutar: amount }];
}

// generate_invoices SQL'iyle aynı kural: child_ids boş veya mükerrer OLAMAZ.
export const generateInvoicesSchema = z
  .object({
    feePlanId: z.string().uuid(),
    dueDate: dueDateSchema,
    childIds: z.array(z.string().uuid()).min(1, 'En az bir öğrenci seçilmeli'),
    // G89-A — fatura üretme diyaloğunun "Önizleme" adımı (Dalga B): true iken
    // `generate_invoices` hiçbir şey YAZMAZ, yalnız çocuk başına kalem/toplam
    // döner (K3). BİLEREK `.optional()` (`.default(false)` DEĞİL — Düzeltme
    // Turu 1 bulgusu): SQL zaten `coalesce((p->>'dry_run')::boolean, false)`
    // uyguluyor (spec K3), istemci tarafında ikinci bir varsayılan İCAT
    // EDİLMEZ. `.default(false)` kullanılsaydı zod, alan ham veride HİÇ
    // yokken bile çıktıya `dryRun: false`'ı YAZARDI — kapsam dışı
    // `generate-invoices-dialog.tsx`teki (mevcut, yazan) çağrı zodResolver
    // üzerinden geçtiği için üretilen `values` nesnesi her zaman 4. bir
    // `dryRun: false` anahtarı taşırdı ve `apps/web/tests/routes/
    // fees-index.test.tsx`'in TAM-OBJE (3 anahtar) payload bekçisini
    // KIRARDI. `.optional()` ile alan ham veride yoksa çıktı nesnesinde de
    // HİÇ YER ALMAZ (zod `.optional()` semantiği) — mevcut (dryRun'sız)
    // çağrı imzası BİREBİR korunur, `api.ts`teki `dry_run: input.dryRun`
    // yine `undefined` alır ve JSON.stringify'da anahtar düşer.
    dryRun: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    const seenChildIds = new Set<string>();
    for (const childId of values.childIds) {
      if (seenChildIds.has(childId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['childIds'],
          message: 'Aynı öğrenci birden fazla kez seçilemez',
        });
        break;
      }
      seenChildIds.add(childId);
    }
  });

// `dryRun` `.optional()` olduğu için z.infer (diğer tüm şemalarla AYNI
// kalıp — `FeePlanInput` / `FeeAdjustmentInput` / `InvoiceItemInput` / `PaymentInput`) çıktısında da OPSİYONEL kalır — `z.input`
// numarasına (Düzeltme Turu 0'da kullanılmıştı) artık GEREK YOK.
export type GenerateInvoicesInput = z.infer<typeof generateInvoicesSchema>;

// record_payment SQL'iyle aynı sınır: amount > 0; note en fazla 500 karakter,
// boşsa null.
export const paymentSchema = z.object({
  // BULGU (Dalga 4 Görev 15 Fix Turu 2, incelemeci bulgusu — @shared/uuid:
  // UUID_BICIM_REGEX gerekçesi): zod `.uuid()` RFC4122-katı, seed.sql'in
  // elle kurulmuş invoices.id'leri (Ekim/Kasım faturaları) bu kalıba UYMAZ
  // — "Tahsilat Gir" demo org'un en kritik aidat yüzeyinde KESİN kırıktı.
  // NOT (feePlanId/childIds — generateInvoicesSchema, YUKARIDA): BİLEREK
  // DOKUNULMADI — incelemeci bu ikisini "güvenli-dormant" olarak onayladı
  // (fatura ÜRETİMİ akışı normalde YENİ, gerçek-v4 fee_plans/children
  // id'leriyle çalışır; kapsamı GENİŞLETMEK yerine kanıtlanan mayınla
  // sınırlı tutuldu).
  invoiceId: z.string().regex(UUID_BICIM_REGEX),
  amount: trSayi(z.number({ error: TUTAR_HATA }).positive('Tutar sıfırdan büyük olmalı')),
  paidAt: paidAtSchema,
  method: z.enum(PAYMENT_METHODS, 'Geçerli bir ödeme yöntemi seçin'),
  note: z
    .string()
    .trim()
    .max(500, 'Not en fazla 500 karakter olabilir')
    .nullable()
    .default(null),
  // Y5-6 (K-Y5-18 (a)) — "Tahsil eden": isteğe bağlı serbest metin, en çok 120
  // karakter; boş değer null'a çevrilir (record_payment `received_by_name`).
  receivedByName: z
    .string()
    .trim()
    .max(120, 'Ad en fazla 120 karakter olabilir')
    .nullable()
    .default(null)
    .transform((deger) => (deger === '' ? null : deger)),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

// PostgREST numeric(12,2) kolonları JSON'a STRING olarak döner (Görev 5 notu) —
// bu yüzden string girdi de kabul edilip Number()'a çevrilir; sayısal girdi
// (ör. form state'i) doğrudan biçimlendirilir.
export function formatTutar(amount: number | string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount;
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);
}
