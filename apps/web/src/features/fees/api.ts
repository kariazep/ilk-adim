import type {
  FeeAdjustmentHesap,
  FeeAdjustmentInput,
  FeeAdjustmentTur,
  FeePeriod,
  FeePlanInput,
  FeeStatus,
  GenerateInvoicesInput,
  InvoiceItemTur,
  PaymentInput,
  PaymentMethod,
} from '@shared/fees';
import type { ReceiptMimeType, ReceiptStatus } from '@shared/receipts';
import { MAX_RECEIPT_BYTES, RECEIPT_MIME_TYPES } from '@shared/receipts';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
import { FEES_METIN } from './messages';

// features/fees/api.ts — /fees planları+faturalar ekranının, fatura üret
// dialog'unun, tahsilat Sheet'inin ve çocuk detayındaki "Aidat" sekmesinin
// (bu görevde Görev 8+, ekranlar YOK) supabase katmanı. İş kuralı 4 SECURITY
// DEFINER RPC'sindedir (bkz. supabase/functions/manage-fees/index.ts +
// supabase/migrations/20260801100000_fee_rpc.sql +
// 20260801110000_payments_overdue.sql) — burada YAZMA HİÇ doğrudan
// fee_plans/invoices/payments tablosuna gitmez, hep manage-fees EF'ine (RLS
// yalnız owner/admin OKUMAYA açık, yazma policy'si HİÇ YOK — attendance/
// reports'un INVOKER kararından FARKLI, bkz. migration başlığı). Okuma
// (fetchFeePlans/fetchInvoicesPage/fetchChildFees) doğrudan PostgREST — RLS
// zaten owner/admin dışındaki rolleri (teacher/parent) sıfır satıra daraltıyor
// (fee_plans_select/invoices_select/payments_select, 20260727224120_fees.sql).
//
// PostgREST numeric(12,2) kolonları (fee_plans.amount/invoices.amount/
// payments.amount) JSON'a STRING olarak döner (packages/shared/src/fees.ts'teki
// formatTutar yorumu — Görev 5/6 notu) — bu yüzden istemci tipine (number)
// eşlenirken HER YERDE Number() köprüsü kullanılır.

export const feeKeys = {
  // G20 Faz 5A — fee_plans de location_id taşır (Faz 2) ama Faz 5A'nın A3
  // tablosunda "kolon eklenecek mi: —" — yalnız fetchFeePlans içindeki
  // FİLTRE eklenir, anahtar da kampüs parçası alır (aynı conditional-
  // omission gerekçesi aşağıda).
  plans: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'fees', 'plans'] as const)
      : (['org', orgId, 'fees', 'plans', kampus] as const),
  // `kampus` OPSİYONEL VE koşullu eklenir (verilmezse anahtara HİÇ girmez) —
  // classKeys.list İLE AYNI gerekçe: invalidateQueries çağrıları (generate-
  // invoices-dialog.tsx/payment-sheet.tsx/routes/fees/index.tsx) `feeKeys.
  // invoices(orgId, filters, null)` (kampüssüz) çağırır; sabit bir varsayılan
  // GÖMÜLSEYDİ bu ÖNEK/prefix eşleşmesini bozardı.
  invoices: (orgId: string, filters: InvoiceFilters, cursor: InvoiceCursor | null, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'fees', 'invoices', filters, cursor] as const)
      : (['org', orgId, 'fees', 'invoices', filters, cursor, kampus] as const),
  childFees: (orgId: string, childId: string) => ['org', orgId, 'fees', 'child', childId] as const,
  // G89-A — çocuğa kalıcı indirim/ek kalem tanımları (`fee_adjustments`,
  // spec K1). `childFees` İLE AYNI iki-parçalı sonek kalıbı (kampüs YOK —
  // tanım kampüs bağımsız, çocuğa bağlıdır).
  adjustments: (orgId: string, childId: string) => ['org', orgId, 'fees', 'adjustments', childId] as const,
  // Y4-4 — bir aidatın ödeme belgeleri (Ödeme Belgeleri penceresi).
  invoiceDocuments: (orgId: string, invoiceId: string) =>
    ['org', orgId, 'fees', 'invoice-documents', invoiceId] as const,
};

export interface FeePlanRow {
  id: string;
  name: string;
  amount: number;
  currency: string;
  period: FeePeriod;
  academicYear: string | null;
  isActive: boolean;
}

interface FeePlanQueryRow {
  id: string;
  name: string;
  amount: string;
  currency: string;
  period: FeePeriod;
  academic_year: string | null;
  is_active: boolean;
}

const FEE_PLAN_SELECT = 'id,name,amount,currency,period,academic_year,is_active';

// ad asc; aktifler önce (brief AYNEN) — is_active DESC birincil sıralama
// anahtarı (true>false, aktif planlar üstte gruplanır), name ASC ikincil
// (her grup İÇİNDE alfabetik). G20 Faz 5A — `locationId` opsiyonel; yalnız
// routes/fees/plans.tsx (Aidat Planları yönetim ekranı) geçirir —
// generate-invoices-dialog.tsx'in plan seçici Select'i BİLEREK filtresiz
// kalır (org-geneli bir planın farklı kampüslerdeki öğrencilere de
// uygulanabilmesi gerekebilir).
export async function fetchFeePlans(orgId: string, locationId?: string): Promise<FeePlanRow[]> {
  let query = supabase.from('fee_plans').select(FEE_PLAN_SELECT).eq('organization_id', orgId);
  if (locationId) query = query.eq('location_id', locationId);

  const { data, error } = await query.order('is_active', { ascending: false }).order('name', { ascending: true });
  if (error) throw new Error(error.message);

  return (data as FeePlanQueryRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    amount: Number(row.amount),
    currency: row.currency,
    period: row.period,
    academicYear: row.academic_year,
    isActive: row.is_active,
  }));
}

// ════════════════════════════════════════════════════════════════════
// G89-A — çocuğa kalıcı indirim/ek kalem tanımları (`fee_adjustments`,
// spec K1). Okuma doğrudan PostgREST (RLS `fees.manage` rollerine açık —
// `fee_plans_select` İLE AYNI kapı), yazma yalnız `manage-fees` EF'i
// (`save-adjustment`/`delete-adjustment` → `save_fee_adjustment`/
// `delete_fee_adjustment` RPC'leri, istemci INSERT/UPDATE/DELETE policy'si
// HİÇ YOK — fetchFeePlans/saveFeePlan İLE AYNI okuma-doğrudan/yazma-EF
// ayrımı, dosya başı yorumu AYNEN).
// ════════════════════════════════════════════════════════════════════

export interface FeeAdjustment {
  id: string;
  childId: string;
  tur: FeeAdjustmentTur;
  ad: string;
  hesap: FeeAdjustmentHesap;
  deger: number;
  academicYear: string | null;
  isActive: boolean;
  note: string | null;
}

interface FeeAdjustmentQueryRow {
  id: string;
  child_id: string;
  tur: FeeAdjustmentTur;
  ad: string;
  hesap: FeeAdjustmentHesap;
  deger: string;
  academic_year: string | null;
  is_active: boolean;
  note: string | null;
}

const FEE_ADJUSTMENT_SELECT = 'id,child_id,tur,ad,hesap,deger,academic_year,is_active,note';

// `deger` numeric(12,2) — fetchFeePlans'teki AYNI PostgREST STRING köprüsü
// (dosya başı yorumu).
export async function fetchFeeAdjustments(orgId: string, childId: string): Promise<FeeAdjustment[]> {
  const { data, error } = await supabase
    .from('fee_adjustments')
    .select(FEE_ADJUSTMENT_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .order('created_at');
  if (error) throw new Error(error.message);

  return (data as FeeAdjustmentQueryRow[]).map((row) => ({
    id: row.id,
    childId: row.child_id,
    tur: row.tur,
    ad: row.ad,
    hesap: row.hesap,
    deger: Number(row.deger),
    academicYear: row.academic_year,
    isActive: row.is_active,
    note: row.note,
  }));
}

// manage-fees EF'inin `save-plan`/`generate-invoices` İLE AYNI `{data}` sarmalı
// (dosya başı "manage-fees EF'i TÜM aksiyonlarda..." yorumu AYNEN).
export async function saveFeeAdjustment(
  orgId: string,
  childId: string,
  input: FeeAdjustmentInput & { feeAdjustmentId?: string | null },
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'save-adjustment',
      payload: {
        organization_id: orgId,
        child_id: childId,
        fee_adjustment_id: input.feeAdjustmentId ?? null,
        tur: input.tur,
        ad: input.ad,
        hesap: input.hesap,
        deger: input.deger,
        academic_year: input.academicYear,
        is_active: input.isActive,
        note: input.note,
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

export async function deleteFeeAdjustment(orgId: string, feeAdjustmentId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'delete-adjustment',
      payload: { organization_id: orgId, fee_adjustment_id: feeAdjustmentId },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export interface InvoiceFilters {
  status: FeeStatus | null;
  classId: string | null;
  month: string | null; // "YYYY-MM"
}

export interface InvoiceCursor {
  dueDate: string;
  id: string;
}

// G89-A — bir faturanın KAYITLI kalemi (`invoice_items` satırı, spec K2).
// `@shared/fees`'in `InvoiceItem`ından (dry_run önizlemesinin ham kalemi,
// `id`/`invoice_id`/`feeAdjustmentId` YOK) FARKLI — bu tip GENİŞLETİR:
// kayıtlı bir kalemin kendi `id`si VAR ve hangi tanımdan (`fee_adjustments`)
// türediği (varsa) `feeAdjustmentId` ile izlenir.
export interface InvoiceItem {
  id?: string;
  sira: number;
  tur: InvoiceItemTur;
  ad: string;
  tutar: number;
  feeAdjustmentId?: string | null;
}

export interface InvoiceRow {
  id: string;
  childId: string;
  childFirstName: string;
  childLastName: string;
  classId: string | null;
  feePlanName: string | null;
  dueDate: string;
  amount: number;
  paidTotal: number;
  status: FeeStatus;
  note: string | null;
  // G20 Faz 5A — liste kolonu (yalnız "Tüm kampüsler" + 2+ kampüste
  // görünür). Opsiyonel — ClassSummary.locationId İLE AYNI G20 Faz 4C kararı.
  locationId?: string;
  // G89-A — OPSİYONEL (kapsam dışı hiçbir mevcut tüketici kırılmaz): fatura
  // en az bir kalem taşıyorsa (yeni üretilenler HER ZAMAN taşır — `sira` 1..n)
  // doldurulur; eski (kalemsiz) faturalarda `undefined` — okuyucular gerekirse
  // `@shared/fees`'in `ortukKalemler`ini KENDİLERİ çağırır (bu katman türetmez).
  kalemler?: InvoiceItem[];
}

// generate_invoices'in `dry_run: true` dönüşündeki (spec K3) çocuk başına
// ÖNİZLEME satırı — HENÜZ hiçbir şey YAZILMADI (`InvoiceRow`dan farklı: `id`/
// `status`/`paidTotal` YOK). `mevcut` = idempotent üretimde bu çocuk için
// zaten bir fatura VAR (Üret'e basılırsa bu satır atlanacak).
export interface GenerateOnizlemeSatiri {
  childId: string;
  taban: number;
  kalemler: InvoiceItem[];
  toplam: number;
  mevcut: boolean;
}

export interface InvoicePage {
  rows: InvoiceRow[];
  nextCursor: InvoiceCursor | null;
}

// Görev 9 incelemesi (Bulgu 2) — routes/fees/index.tsx (satır "kalan" kolonu)
// VE payment-sheet.tsx (fatura özeti) AYNI hesabı BAĞIMSIZ yazmıştı, biri
// 2 hane yuvarlıyor biri yuvarlamıyordu (kayan nokta tozu riski — paidTotal
// birden çok payments.amount'un toplamı, ör. 1000.333... gibi ondalık artıkları
// olabilir). Tek kaynak: her iki tüketici de BUNU çağırır.
export function invoiceKalan(row: Pick<InvoiceRow, 'amount' | 'paidTotal'>): number {
  return Math.round((row.amount - row.paidTotal) * 100) / 100;
}

// Görev 13 (E2E duman bulgusu) — embed'in `children!inner` mi `children` mi
// olacağı `filters.classId` VARLIĞINA göre koşullu (düzeltme turu 1, kontrolör
// Important-1a):
//
// - classId YOKSA: HER ZAMAN `INVOICE_LIST_SELECT` (embed inner DEĞİL) — çocuk
//   kaydı görünmeyen (arşivli / silinmiş) faturanın satırı DÜŞMEZ, ad yerine
//   i18n yer tutucusu gösterilir (`toInvoiceRow`).
// - classId VARSA: `INVOICE_LIST_SELECT_INNER` + `.eq('children.class_id', ...)`
//   — Görev 9'daki ORİJİNAL davranış AYNEN.
//   **Düzeltme turu 1 bulgusu (kontrolör Important-1, canlı doğrulandı):**
//   `children!inner` OLMADAN `.eq('children.class_id', X)` filtresi hiçbir
//   satırı DIŞLAMIYORDU (owner tokenıyla, Elif'in HİÇ faturası olmayan bir
//   sınıfla filtrelenince BİLE tüm 3 satır `children:null` ile geri
//   döndü) — bu yüzden classId varsa embed HER ZAMAN `!inner`'a döner.
// Y4-9b — muhasebe rolünün ayrı stratejisi (`accounting_children_list` RPC'siyle
// sınıf süzme ve ad tamamlama) rol kapısıyla birlikte kalktı.
// G89-A — `invoice_items(...)` embed'i (K2) HER İKİ select'e EKLENDİ (embed
// listesine bir üye eklemek RLS stratejisini
// DEĞİŞTİRMEZ, `invoice_items_select` bağlı faturanın kendi RLS'i üzerinden
// çalışır, ek bir `.eq()` GEREKMEZ). `fee_adjustment_id` — hangi tanımdan
// türediği (varsa) `InvoiceItem.feeAdjustmentId` için.
const INVOICE_LIST_SELECT =
  'id,child_id,due_date,amount,status,note,location_id,fee_plans(name),children(first_name,last_name,class_id),payments(amount),invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)';
const INVOICE_LIST_SELECT_INNER =
  'id,child_id,due_date,amount,status,note,location_id,fee_plans(name),children!inner(first_name,last_name,class_id),payments(amount),invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)';

interface InvoiceQueryRow {
  id: string;
  child_id: string;
  due_date: string;
  amount: string;
  status: FeeStatus;
  note: string | null;
  location_id: string;
  fee_plans: { name: string } | null;
  children: { first_name: string; last_name: string; class_id: string | null } | null;
  payments: { amount: string }[];
  invoice_items: { id: string; sira: number; tur: InvoiceItemTur; ad: string; tutar: string; fee_adjustment_id: string | null }[];
}

// `children` embed null geldiğinde (çocuk kaydı görünmüyor — arşivlenmiş /
// silinmiş öğrencinin faturası, Görev 13 düzeltme turu 1 Minor-3) ad yerine
// i18n yer tutucusu yazılır.
function toInvoiceRow(row: InvoiceQueryRow): InvoiceRow {
  const paidTotal = row.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const arsivliMi = row.children === null;
  // G89-A — `sira` artan sıralı eşleme; kalemsiz (eski) fatura → `undefined`
  // (BOŞ DİZİ DEĞİL — okuyucular `row.kalemler` VARLIĞINI kapı olarak kullanır,
  // `ortukKalemler` İSTEMCİDE TÜRETİLMEZ bu katmanda, dosya başı yorumu AYNEN).
  const kalemler: InvoiceItem[] | undefined =
    row.invoice_items.length === 0
      ? undefined
      : [...row.invoice_items]
          .sort((a, b) => a.sira - b.sira)
          .map((item) => ({
            id: item.id,
            sira: item.sira,
            tur: item.tur,
            ad: item.ad,
            tutar: Number(item.tutar),
            feeAdjustmentId: item.fee_adjustment_id,
          }));
  return {
    id: row.id,
    childId: row.child_id,
    childFirstName: row.children?.first_name ?? (arsivliMi ? FEES_METIN.faturalar.cocukArsivli : ''),
    childLastName: row.children?.last_name ?? '',
    classId: row.children?.class_id ?? null,
    feePlanName: row.fee_plans?.name ?? null,
    dueDate: row.due_date,
    amount: Number(row.amount),
    paidTotal,
    status: row.status,
    note: row.note,
    locationId: row.location_id,
    kalemler,
  };
}

// "YYYY-MM" → [ay-başı, sonraki-ay-başı) yarı-açık aralık — Aralık→Ocak yıl
// taşması DAHİL (ör. '2026-12' → start '2026-12-01', end '2027-01-01'). Saf
// string/sayı aritmetiği (Date PARSE YOK) — @shared/fees'teki yerel-takvim
// yaklaşımıyla AYNI ihtiyat, saat dilimi kayma riski yok.
function monthRange(month: string): { start: string; end: string } {
  const [year, mon] = month.split('-').map(Number);
  const start = `${String(year).padStart(4, '0')}-${String(mon).padStart(2, '0')}-01`;
  const nextMonth = mon === 12 ? 1 : mon + 1;
  const nextYear = mon === 12 ? year + 1 : year;
  const end = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-01`;
  return { start, end };
}

const INVOICE_PAGE_SIZE = 25;

// Keyset (cursor) sayfalama — children/api.ts'teki fetchChildrenPage İLE AYNI
// kalıp (`order by due_date desc, id desc` + cursor varsa `or(due_date.lt.X,
// and(due_date.eq.X, id.lt.Y))`), yalnız created_at→due_date. limit 25; TAM 25
// satır dönerse bir sonraki sayfa VAR sayılır (son satırdan yeni cursor
// kurulur) — 25'ten AZ dönerse liste bitmiştir (nextCursor null).
export async function fetchInvoicesPage(
  orgId: string,
  filters: InvoiceFilters,
  cursor: InvoiceCursor | null,
  // G20 Faz 5A — seçili kampüs. `invoices.location_id` üzerinden AYRI bir
  // `.eq()` olarak eklenir — `children` join'ine KARIŞMAZ (kart açık gereği).
  locationId?: string,
): Promise<InvoicePage> {
  // classId VARSA embed `!inner`e döner (Görev 9'daki ORİJİNAL davranış —
  // dosya başı INVOICE_LIST_SELECT yorumuna bkz.).
  const selectStr = filters.classId ? INVOICE_LIST_SELECT_INNER : INVOICE_LIST_SELECT;
  let query = supabase.from('invoices').select(selectStr).eq('organization_id', orgId).is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.classId) {
    query = query.eq('children.class_id', filters.classId);
  }
  if (filters.month) {
    const { start, end } = monthRange(filters.month);
    query = query.gte('due_date', start).lt('due_date', end);
  }
  if (cursor) {
    query = query.or(`due_date.lt.${cursor.dueDate},and(due_date.eq.${cursor.dueDate},id.lt.${cursor.id})`);
  }

  const { data, error } = await query
    .order('due_date', { ascending: false })
    .order('id', { ascending: false })
    .limit(INVOICE_PAGE_SIZE);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — children/api.ts'teki AYNI gerekçe (Database generic'i
  // olmadan kurulu istemci, to-one/inner gömmeyi dizi sanar; gerçek PostgREST
  // yanıtı `fee_plans`/`children` için TEKİL nesne, `payments` için dizi döner).
  const rows = (data as unknown as InvoiceQueryRow[]).map((row) => toInvoiceRow(row));
  const last = rows[rows.length - 1];
  const nextCursor: InvoiceCursor | null =
    rows.length === INVOICE_PAGE_SIZE && last ? { dueDate: last.dueDate, id: last.id } : null;

  return { rows, nextCursor };
}

export interface ChildFeeSummary {
  openInvoices: InvoiceRow[];
  recentPayments: {
    id: string;
    amount: number;
    paidAt: string;
    method: PaymentMethod;
    invoiceDueDate: string;
    // Y5-6 — "Tahsil eden" (elle yazılan ad; boş olabilir).
    receivedByName: string | null;
  }[];
}

interface ChildPaymentQueryRow {
  id: string;
  amount: string;
  paid_at: string;
  method: PaymentMethod;
  received_by_name: string | null;
  invoices: { due_date: string };
}

// İki ayrı sorgu (attendance/api.ts'teki fetchDailySheet kalıbının AYNISI
// DEĞİL — burada istemci-birleşim YOK, iki bağımsız liste döner): açık
// faturalar invoices'tan (status in pending/partial/overdue, deleted_at null,
// due_date asc), son 5 tahsilat payments'tan (invoices!inner ile child_id
// filtresi — payments tablosunda doğrudan child_id kolonu YOK, yalnız
// invoice_id → invoices.child_id üzerinden erişilir).
export async function fetchChildFees(orgId: string, childId: string): Promise<ChildFeeSummary> {
  const { data: invoicesData, error: invoicesError } = await supabase
    .from('invoices')
    .select(INVOICE_LIST_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .is('deleted_at', null)
    .in('status', ['pending', 'partial', 'overdue'])
    .order('due_date', { ascending: true });
  if (invoicesError) throw new Error(invoicesError.message);

  const { data: paymentsData, error: paymentsError } = await supabase
    .from('payments')
    .select('id,amount,paid_at,method,received_by_name,invoices!inner(due_date)')
    .eq('organization_id', orgId)
    .eq('invoices.child_id', childId)
    .order('paid_at', { ascending: false })
    .limit(5);
  if (paymentsError) throw new Error(paymentsError.message);

  return {
    openInvoices: (invoicesData as unknown as InvoiceQueryRow[]).map((row) => toInvoiceRow(row)),
    recentPayments: (paymentsData as unknown as ChildPaymentQueryRow[]).map((row) => ({
      id: row.id,
      amount: Number(row.amount),
      paidAt: row.paid_at,
      method: row.method,
      invoiceDueDate: row.invoices.due_date,
      receivedByName: row.received_by_name,
    })),
  };
}

// manage-fees EF'i TÜM aksiyonlarda `json(200, { data })` sarmalı döner
// (supabase/functions/manage-fees/index.ts) — bu yüzden `invoke`'un kendi
// `data` alanı HER ZAMAN `{ data: <RPC dönüşü> }` biçimindedir (manage-child'ın
// aksiyona özel `{ childId }` sarmalından FARKLI — burada TEK bir sarmal
// kalıbı dört aksiyonda da tekrarlanır).
export async function saveFeePlan(orgId: string, input: FeePlanInput & { feePlanId?: string | null }): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'save-plan',
      payload: {
        organization_id: orgId,
        fee_plan_id: input.feePlanId ?? null,
        name: input.name,
        amount: input.amount,
        period: input.period,
        academic_year: input.academicYear,
        is_active: input.isActive,
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// G89-A — `manage-fees`'in `generate-invoices` eylemi payload'ı ZATEN OLDUĞU
// GİBİ `generate_invoices` RPC'sine aktarıyordu (index.ts dosya başı yorumu) —
// bu yüzden `dry_run` alanı EF tarafında hiçbir ek kod GEREKTİRMEDİ, yalnız
// BURADA (istemci köprüsünde) eklendi. `input.dryRun` `undefined` iken (mevcut
// çağrılar) `dry_run` anahtarı JSON.stringify'da tamamen DÜŞER (undefined
// değerli alanlar serileşmez) — RPC'nin `coalesce((p->>'dry_run')::boolean,
// false)` kapısıyla AYNI "verilmemiş" davranışı (spec K3).
//
// Aşırı yükleme (arayuzler W-3): `dryRun: true` literal'iyle çağrılırsa dönüş
// `{satirlar}` (önizleme, K3); aksi hâlde (mevcut, dryRun'sız/false çağrı —
// kapsam dışı `generate-invoices-dialog.tsx`'teki `mutation` DÂHİL) dönüş `{created,
// skipped}` AYNEN. `generate_invoices` RPC'si `jsonb_build_object('created',
// ..., 'skipped', ...)` döner — anahtarlar zaten camelCase'e eşit, snake_case
// çevrimi GEREKMEZ (save_fee_plan/record_payment'taki payload alanlarından
// FARKLI olarak burada dönüş tarafında bir eşleme yok); dry_run dönüşü de
// (`satirlar[{child_id,taban,kalemler,toplam,mevcut}]`) AYNI ilkeyle yalnız
// `child_id`→`childId` eşlenir, kalemlerin kendisi zaten camelCase alanlar
// taşımaz (tur/ad/tutar üçü de değişmeden kalır).
export async function generateInvoices(
  orgId: string,
  input: GenerateInvoicesInput & { dryRun: true },
): Promise<{ satirlar: GenerateOnizlemeSatiri[] }>;
export async function generateInvoices(
  orgId: string,
  input: GenerateInvoicesInput,
): Promise<{ created: number; skipped: number }>;
export async function generateInvoices(
  orgId: string,
  input: GenerateInvoicesInput,
): Promise<{ created: number; skipped: number } | { satirlar: GenerateOnizlemeSatiri[] }> {
  const { data, error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'generate-invoices',
      payload: {
        organization_id: orgId,
        fee_plan_id: input.feePlanId,
        due_date: input.dueDate,
        child_ids: input.childIds,
        dry_run: input.dryRun,
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const sonuc = (data as { data: Record<string, unknown> }).data;
  if (sonuc.dry_run === true) {
    const satirlarHam = sonuc.satirlar as {
      child_id: string;
      taban: string | number;
      kalemler: { tur: InvoiceItemTur; ad: string; tutar: string | number }[];
      toplam: string | number;
      mevcut: boolean;
    }[];
    return {
      satirlar: satirlarHam.map((satir) => ({
        childId: satir.child_id,
        taban: Number(satir.taban),
        // sira RPC'den GELMEZ (dry_run kalemleri henüz `invoice_items` değil,
        // spec K3 dönüş şekli) — üretim SIRASI 1..n'e karşılık gelir (K3:
        // "ek_kalem önce, indirim sonra" hesap sırası).
        kalemler: satir.kalemler.map((kalem, i) => ({
          sira: i + 1,
          tur: kalem.tur,
          ad: kalem.ad,
          tutar: Number(kalem.tutar),
        })),
        toplam: Number(satir.toplam),
        mevcut: satir.mevcut,
      })),
    };
  }
  return sonuc as { created: number; skipped: number };
}

// update_invoice_items RPC'si `jsonb_build_object('amount', ...)` döner (K4).
// `saveFeeAdjustment` İLE AYNI `manage-fees` EF sarmalı.
export async function updateInvoiceItems(
  orgId: string,
  invoiceId: string,
  kalemler: { tur: InvoiceItemTur; ad: string; tutar: number }[],
): Promise<{ amount: number }> {
  const { data, error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'update-invoice-items',
      payload: {
        organization_id: orgId,
        invoice_id: invoiceId,
        kalemler: kalemler.map((kalem) => ({ tur: kalem.tur, ad: kalem.ad, tutar: kalem.tutar })),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const sonuc = (data as { data: { amount: number | string } }).data;
  return { amount: Number(sonuc.amount) };
}

// record_payment RPC'si invoice_status_recompute'un yeni status'ünü (text)
// döner — brief AYNEN "yeni status döner".
export async function recordPayment(orgId: string, input: PaymentInput): Promise<FeeStatus> {
  const { data, error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'record-payment',
      payload: {
        organization_id: orgId,
        invoice_id: input.invoiceId,
        amount: input.amount,
        paid_at: input.paidAt,
        method: input.method,
        note: input.note,
        received_by_name: input.receivedByName,
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: FeeStatus }).data;
}

export async function cancelInvoice(orgId: string, invoiceId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-fees', {
    body: {
      action: 'cancel-invoice',
      payload: { organization_id: orgId, invoice_id: invoiceId },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// manage-payment-receipts EF — sign-view: Ödeme Belgeleri penceresindeki
// "Görüntüle" (YASAKLAR §2: istemci kovaya DOĞRUDAN erişemez, imzalı URL HER
// ZAMAN bu EF'ten gelir).
export async function signReceiptView(path: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-payment-receipts', {
    body: { action: 'sign-view', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

// ════════════════════════════════════════════════════════════════════
// Y4-4 — aidata ödeme belgesi ekleme (Ödeme Belgeleri penceresi). Yönetici,
// kurucu ya da muhasebe aidata dekont / makbuz ekler; onay adımı yoktur
// (satır "onaylandi" durumunda doğar, tahsilat kaydı OLUŞTURMAZ). Okuma
// doğrudan PostgREST (`payment_receipts_staff_select`), yazma ve silme
// manage-payment-receipts EF'i üzerinden. Velinin yüklediği eski dekontlar
// da aynı listede görünür.
// ════════════════════════════════════════════════════════════════════

export interface InvoiceDocument {
  id: string;
  filePath: string;
  fileMime: string;
  createdAt: string;
  status: ReceiptStatus;
  paymentId: string | null;
  submittedBy: string;
}

interface InvoiceDocumentQueryRow {
  id: string;
  file_path: string;
  file_mime: string;
  created_at: string;
  status: ReceiptStatus;
  payment_id: string | null;
  submitted_by: string;
}

const INVOICE_DOCUMENT_SELECT = 'id,file_path,file_mime,created_at,status,payment_id,submitted_by';

export async function fetchInvoiceDocuments(orgId: string, invoiceId: string): Promise<InvoiceDocument[]> {
  const { data, error } = await supabase
    .from('payment_receipts')
    .select(INVOICE_DOCUMENT_SELECT)
    .eq('organization_id', orgId)
    .eq('invoice_id', invoiceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data as InvoiceDocumentQueryRow[]).map((row) => ({
    id: row.id,
    filePath: row.file_path,
    fileMime: row.file_mime,
    createdAt: row.created_at,
    status: row.status,
    paymentId: row.payment_id,
    submittedBy: row.submitted_by,
  }));
}

// Kova adı yalnız bu sabitle (tests/dekont-bucket-guard.test.ts); kovaya tek
// dokunuş EF'in verdiği imzalı token'la `uploadToSignedUrl` (media/api.ts
// `yukle` ile aynı üç adım).
const RECEIPT_BUCKET = 'payment-receipts';

// `declared_amount` BİLEREK gönderilmez: yönetici dalı bu alanı reddeder.
export async function uploadInvoiceDocument(orgId: string, invoiceId: string, file: File): Promise<string> {
  if (!RECEIPT_MIME_TYPES.includes(file.type as ReceiptMimeType)) throw new Error('gecersiz_girdi');
  if (file.size > MAX_RECEIPT_BYTES) throw new Error('gecersiz_girdi');

  const { data: istek, error: istekHatasi } = await supabase.functions.invoke('manage-payment-receipts', {
    body: {
      action: 'request-upload',
      organization_id: orgId,
      invoice_id: invoiceId,
      file_name: file.name,
      content_type: file.type,
    },
  });
  if (istekHatasi) throw new Error(await edgeErrorCode(istekHatasi));
  const { path, token, upload_sig: uploadSig } = istek as { path: string; token: string; upload_sig: string };

  const { error: yuklemeHatasi } = await supabase.storage.from(RECEIPT_BUCKET).uploadToSignedUrl(path, token, file);
  if (yuklemeHatasi) throw new Error(yuklemeHatasi.message || 'bilinmeyen');

  const { data, error } = await supabase.functions.invoke('manage-payment-receipts', {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { receipt_id: string }).receipt_id;
}

export async function deleteInvoiceDocument(path: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-payment-receipts', {
    body: { action: 'delete', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export type { ReceiptStatus };
