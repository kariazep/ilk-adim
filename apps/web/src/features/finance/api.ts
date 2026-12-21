import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
import { SIK_KULLANILAN_KALEM_SAYISI } from '@shared/finance';
import type {
  DocumentType,
  ExpenseCategory,
  FinanceItem,
  FinanceItemInput,
  FinanceSummary,
  GelirInput,
  GiderInput,
  IncomeCategory,
} from '@shared/finance';
import type { PaymentMethod } from '@shared/fees';
import type { FinansDonemi } from './donem';

// features/finance/api.ts — Dalga 4 (operasyon) Görev 10: /finance/analytics
// (Gelir-Gider Analizi, AidatPanel.tsx analytics sekmesi klonu 4ff0a4c
// :1061-1387, eski uygulama, silindi). G9'un expenses tablosu (yalnız SELECT RLS, owner/admin) +
// save_expense/delete_expense/get_finance_summary SECURITY DEFINER
// RPC'leri (gider_sema.sql) TÜKETİLİR; G30'dan beri incomes ikizi de.
//
// G99 (Gelir-Gider muhasebe genişletmesi) bu dosyaya şunları ekler: kalem
// kataloğu (finance_items okuma + save_finance_item RPC'si), dönem aralığı
// (fetchExpenses/fetchIncomes sunucuda gte/lte; financeKeys aralıklı anahtar),
// düzenleme (saveExpense/saveIncome id verilince update) ve belge dosyası akışı
// (manage-finance-documents Edge Function'ı + imzalı yükleme). Bu dosya tablolara
// DOĞRUDAN YAZMAZ: tüm yazmalar RPC'ler (save_*/delete_*) ve Edge Function
// üzerindendir; dönem hesabı donem.ts'tedir (burada yeniden dışa aktarılır).
export { sonOnIkiAyAraligi, type FinansDonemi } from './donem';

// İKİ SORGU ANAHTARI (brief "financeKeys{summary(orgId,start,end),
// expenses(orgId)}" AYNEN): özet (aylık seri + kategori dağılımı + 4 stat
// kartının kaynağı, get_finance_summary) VE gider kaydı listesi (Gider
// Yönetim Alanı registry'si, doğrudan expenses tablosu) AYRI sorgular —
// transport'un rota+çocuk ikilisiyle (features/transport/api.ts) AYNI "iki
// sorgu, tek ekran" kalıbı.
// expenses: kampus opsiyonel SON parça — G20 Faz 5A "koşullu atlama" kalıbı
// (children/classes/staff/fees İLE AYNI ilke). gider-formu.tsx/gider-listesi.tsx
// invalidateQueries çağrıları kampus PARAMETRESİZ (çıplak orgId) çağırıyor —
// varsayılan DEĞER YERİNE dizi UZUNLUĞU değişir, böylece çıplak çağrı TÜM
// kampüs varyantlarını önek (prefix) eşleşmesiyle geçersiz kılmaya devam eder.
// G99: dönem aralığı (aralik) kampusun ARDINDAN gelir ve yalnız verilirse
// anahtara girer; kampus verilmemişse 5. eleman 'tum' olur (yoksa aralığın
// konumu kayardı). Aralıksız iki eski şekil (4 ve 5 eleman) AYNEN — çıplak
// çağrı aralıklı anahtarların da öneki kalır.
// summary: kampus opsiyonel SON parça — G20 Faz 5B (K3): manşet kartı
// get_finance_summary'yi p_location ile çağırır, "Tüm kampüsler" + çok
// kampüslü kırılım routes/finance/analytics.tsx'te AYRI useQueries
// çağrılarıyla (kendi kampus-anahtarlı queryKey'leriyle) beslenir — bu
// anahtar YALNIZ manşetin TEK sorgusu için.
export const financeKeys = {
  // G99 — kalem kataloğu (finance_items): okul düzeyinde tek liste.
  items: (orgId: string) => ['org', orgId, 'finance', 'items'] as const,
  summary: (orgId: string, start: string, end: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'finance', 'summary', start, end] as const)
      : (['org', orgId, 'finance', 'summary', start, end, kampus] as const),
  expenses: (orgId: string, kampus?: string, aralik?: FinansDonemi) =>
    aralik !== undefined
      ? (['org', orgId, 'finance', 'expenses', kampus ?? 'tum', aralik.start, aralik.end] as const)
      : kampus === undefined
        ? (['org', orgId, 'finance', 'expenses'] as const)
        : (['org', orgId, 'finance', 'expenses', kampus] as const),
  // G30 Faz 5/A Adım 2 — expenses İLE AYNI "kampus opsiyonel SON parça"
  // kalıbı (çıplak çağrı önek eşleşmesiyle TÜM kampus varyantlarını
  // geçersiz kılmaya devam eder). G99: aralık expenses İLE AYNI.
  incomes: (orgId: string, kampus?: string, aralik?: FinansDonemi) =>
    aralik !== undefined
      ? (['org', orgId, 'finance', 'incomes', kampus ?? 'tum', aralik.start, aralik.end] as const)
      : kampus === undefined
        ? (['org', orgId, 'finance', 'incomes'] as const)
        : (['org', orgId, 'finance', 'incomes', kampus] as const),
};

// get_finance_summary RPC — dönüş şekli @shared/finance:FinanceSummary İLE
// BİREBİR (G9 devir notu). Abonelik kapısı YOK (okuma) — yalnız rol kapısı RPC'nin KENDİ İÇİNDE (owner/admin). locationId
// — G20 Faz 5B (K3): opsiyonel, RPC'nin p_location'ına DOĞRUDAN aktarılır
// (null → mevcut/konsolide davranış AYNEN, RPC gövdesinin kendi kuralı).
export async function fetchFinanceSummary(
  orgId: string,
  start: string,
  end: string,
  locationId?: string,
): Promise<FinanceSummary> {
  const { data, error } = await supabase.rpc('get_finance_summary', {
    p_org: orgId,
    p_start: start,
    p_end: end,
    p_location: locationId ?? null,
  });
  if (error) throw new Error(error.message);
  return data as FinanceSummary;
}

export interface ExpenseRow {
  id: string;
  description: string;
  amount: number;
  category: ExpenseCategory;
  expenseDate: string;
  // G20 Faz 5A — kampüs kolonu (yalnız "Tüm kampüsler" + çok kampüste
  // gösterilir). Opsiyonel: mevcut test fixture'ları etkilenmesin (bkz.
  // children/classes/staff-members/fees'teki AYNI Partial<T> köprü deseni).
  locationId?: string;
  // G30 Faz 5/A Adım 2 — K-A2: kolonlar tabloda NULLABLE (geriye uyumluluk,
  // 40_expenses.sql'in G30-öncesi belgesiz satırları). Opsiyonel/undefined —
  // eksikse gider-listesi.tsx "Belge bilgisi yok" nötr rozetini gösterir.
  documentType?: DocumentType;
  documentNo?: string;
  // G99 — kalem (finance_items.slug), ödeme yöntemi, karşı taraf ve TEK kanıt
  // belgesi dosyası (yol/MIME/ad; dosyanın kendisi finance-documents kovasında,
  // yalnız manage-finance-documents EF'inden geçer). Hepsi tabloda NULLABLE
  // (G99-öncesi satırlar kalemsizdir) → opsiyonel/undefined.
  kalem?: string;
  paymentMethod?: PaymentMethod;
  counterparty?: string;
  filePath?: string;
  fileMime?: string;
  fileName?: string;
}

interface ExpenseQueryRow {
  id: string;
  description: string;
  amount: number | string;
  category: ExpenseCategory;
  expense_date: string;
  location_id: string;
  document_type: DocumentType | null;
  document_no: string | null;
  kalem: string | null;
  payment_method: PaymentMethod | null;
  counterparty: string | null;
  file_path: string | null;
  file_mime: string | null;
  file_name: string | null;
}

const EXPENSE_SELECT =
  'id,description,amount,category,expense_date,location_id,document_type,document_no,kalem,payment_method,counterparty,file_path,file_mime,file_name';

function toExpenseRow(row: ExpenseQueryRow): ExpenseRow {
  return {
    id: row.id,
    description: row.description,
    // numeric(12,2) PostgREST'ten STRING dönebilir (fees/api.ts formatTutar
    // yorumu İLE AYNI gerekçe) — istemci tipi HER ZAMAN number'a sabitlenir.
    amount: typeof row.amount === 'string' ? Number(row.amount) : row.amount,
    category: row.category,
    expenseDate: row.expense_date,
    locationId: row.location_id,
    documentType: row.document_type ?? undefined,
    documentNo: row.document_no ?? undefined,
    kalem: row.kalem ?? undefined,
    paymentMethod: row.payment_method ?? undefined,
    counterparty: row.counterparty ?? undefined,
    filePath: row.file_path ?? undefined,
    fileMime: row.file_mime ?? undefined,
    fileName: row.file_name ?? undefined,
  };
}

// RLS zaten owner/admin'e daraltıyor + deleted_at is null (gider_sema.sql
// TASARIM KARARI 2/3) — sorgu AYRICA `.is('deleted_at', null)` ekler
// (transport/api.ts:fetchTransportChildren "RLS ikinci kapı, sorgu birinci
// kapı" ilkesi AYNEN). Tarihe göre azalan (en yeni gider üstte) — kaynağın
// registry'si de eklendikçe listenin BAŞINA ekliyordu (`[newExp, ...prev]`).
// G99: aralik verilirse dönem SUNUCUDA süzülür (expense_date gte/lte, sınırlar
// dahil); sıralama HER ZAMAN zincirin SONUNDA.
export async function fetchExpenses(
  orgId: string,
  locationId?: string,
  aralik?: FinansDonemi,
): Promise<ExpenseRow[]> {
  let query = supabase
    .from('expenses')
    .select(EXPENSE_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  if (aralik) {
    query = query.gte('expense_date', aralik.start).lte('expense_date', aralik.end);
  }
  const { data, error } = await query.order('expense_date', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as ExpenseQueryRow[]).map(toExpenseRow);
}

// save_expense / save_income p_data'sının ORTAK isteğe bağlı G99 alanları:
// paymentMethod undefined ise anahtar OMIT; counterparty kırpılır, boş/yalnız-
// boşluk ise OMIT. RPC anahtarın yokluğunu NULL sayar (nullif(btrim(coalesce(
// …)))): create'te kolon boş kalır, UPDATE'te mevcut değeri TEMİZLER — bu yüzden
// düzenleme formu satırın mevcut ödeme yöntemini/karşı tarafını geri göndermelidir.
function istegeBagliKayitAlanlari(input: { paymentMethod?: PaymentMethod; counterparty?: string }): {
  paymentMethod?: PaymentMethod;
  counterparty?: string;
} {
  const counterparty = input.counterparty?.trim();
  return {
    ...(input.paymentMethod !== undefined ? { paymentMethod: input.paymentMethod } : {}),
    ...(counterparty ? { counterparty } : {}),
  };
}

// save_expense RPC — expenseId null ise create, dolu ise UPDATE (G99: gider
// düzenleme artık UI'dan çağrılır; ilk sürümde registry'nin tek aksiyonu
// Trash2/sil'di, bu "YALNIZ create" kalıbı G99 ile kalktı). amount SAYI olarak
// gönderilir, json-null GÖNDERİLMEZ (G9 devir notu: amount save_expense'te
// ZORUNLU bir alan — save_service_route'un OPSİYONEL `capacity`sindeki CAPACITY
// LANDMINE asimetrisiyle KARIŞTIRILMAZ, `input.amount` giderSchema'dan geçmiş
// HER ZAMAN dolu bir sayıdır).
// G30 Faz 5/A Adım 2 — documentType/documentNo p_data'ya EKLENDİ (K-A2:
// save_expense'in belge kapısı artık ZORUNLU, giderSchema bu iki alanı
// garanti eder).
// G99 — p_data `kalem` taşır; `category` HİÇ gönderilmez (RPC grubu kalemin
// katalog satırından türetir, girdideki category okunmaz). kalem GiderInput'ta
// ZORUNLUDUR (giderSchema, FINANCE_ITEM_SLUG_PATTERN): istemci boş dize ya da
// başka bir geri dönüş ÜRETMEZ, girdideki değer AYNEN gider; eksik ya da boş
// kalemi RPC `gecersiz_girdi` ile reddeder. paymentMethod/counterparty isteğe
// bağlı (istegeBagliKayitAlanlari).
// Dosya (file_*) bu RPC'den GEÇMEZ: yalnız manage-finance-documents.
export async function saveExpense(
  orgId: string,
  input: GiderInput,
  expenseId: string | null = null,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_expense', {
    p_org: orgId,
    p_expense: expenseId,
    p_data: {
      description: input.description,
      amount: input.amount,
      kalem: input.kalem,
      expenseDate: input.expenseDate,
      documentType: input.documentType,
      documentNo: input.documentNo,
      ...istegeBagliKayitAlanlari(input),
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// delete_expense RPC — soft-delete (gider_sema.sql TASARIM KARARI 3); çift-
// silme `gecersiz_durum` fırlatır (route/component katmanı invalidate eder).
export async function deleteExpense(orgId: string, expenseId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_expense', { p_org: orgId, p_expense: expenseId });
  if (error) throw new Error(error.message);
}

// ── Gelir (incomes) — G30 Faz 5/A Adım 2 ──
// expenses İKİZİ: aynı RLS/RPC/soft-delete kalıbı (20260825110000_g30_gelir_
// sema.sql). K-A2: belge kolonları TABLODA BAŞTAN NOT NULL (gider'in geriye-
// uyumluluk sorunu burada YOK, "belgesiz eski satır" hiç var OLAMAZ).

export interface IncomeRow {
  id: string;
  description: string;
  amount: number;
  category: IncomeCategory;
  incomeDate: string;
  locationId?: string;
  documentType: DocumentType;
  documentNo: string;
  // G99 — ExpenseRow İLE AYNI altı alan (kalem, ödeme yöntemi, karşı taraf, tek
  // belge dosyası); G99-öncesi satırlarda boş.
  kalem?: string;
  paymentMethod?: PaymentMethod;
  counterparty?: string;
  filePath?: string;
  fileMime?: string;
  fileName?: string;
}

interface IncomeQueryRow {
  id: string;
  description: string;
  amount: number | string;
  category: IncomeCategory;
  income_date: string;
  location_id: string;
  document_type: DocumentType;
  document_no: string;
  kalem: string | null;
  payment_method: PaymentMethod | null;
  counterparty: string | null;
  file_path: string | null;
  file_mime: string | null;
  file_name: string | null;
}

const INCOME_SELECT =
  'id,description,amount,category,income_date,location_id,document_type,document_no,kalem,payment_method,counterparty,file_path,file_mime,file_name';

function toIncomeRow(row: IncomeQueryRow): IncomeRow {
  return {
    id: row.id,
    description: row.description,
    amount: typeof row.amount === 'string' ? Number(row.amount) : row.amount,
    category: row.category,
    incomeDate: row.income_date,
    locationId: row.location_id,
    documentType: row.document_type,
    documentNo: row.document_no,
    kalem: row.kalem ?? undefined,
    paymentMethod: row.payment_method ?? undefined,
    counterparty: row.counterparty ?? undefined,
    filePath: row.file_path ?? undefined,
    fileMime: row.file_mime ?? undefined,
    fileName: row.file_name ?? undefined,
  };
}

// RLS zaten owner/admin/muhasebe'ye daraltıyor + deleted_at is null (gelir_
// sema.sql) — sorgu AYRICA `.is('deleted_at', null)` ekler (fetchExpenses
// İLE AYNI "RLS ikinci kapı, sorgu birinci kapı" ilkesi). G99: aralik
// fetchExpenses İLE AYNI (income_date gte/lte, sıralama zincirin SONUNDA).
export async function fetchIncomes(
  orgId: string,
  locationId?: string,
  aralik?: FinansDonemi,
): Promise<IncomeRow[]> {
  let query = supabase
    .from('incomes')
    .select(INCOME_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  if (aralik) {
    query = query.gte('income_date', aralik.start).lte('income_date', aralik.end);
  }
  const { data, error } = await query.order('income_date', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as IncomeQueryRow[]).map(toIncomeRow);
}

// save_income RPC — saveExpense İKİZİ: incomeId null ise create, dolu ise UPDATE
// (G99: gelir düzenleme artık UI'dan çağrılır; K-A4 "gelirde düzenleme YOK"
// kuralı kalktı). p_data `kalem` taşır, `category` HİÇ gönderilmez (grup
// kalemden türer); kalem GelirInput'ta ZORUNLUDUR (gelirSchema,
// FINANCE_ITEM_SLUG_PATTERN) ve girdideki değer AYNEN gider — istemci geri
// dönüş üretmez, eksik ya da boş kalemi RPC `gecersiz_girdi` ile reddeder;
// paymentMethod/counterparty isteğe bağlı; dosya (file_*) bu RPC'den GEÇMEZ.
export async function saveIncome(
  orgId: string,
  input: GelirInput,
  incomeId: string | null = null,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_income', {
    p_org: orgId,
    p_income: incomeId,
    p_data: {
      description: input.description,
      amount: input.amount,
      kalem: input.kalem,
      incomeDate: input.incomeDate,
      documentType: input.documentType,
      documentNo: input.documentNo,
      ...istegeBagliKayitAlanlari(input),
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// delete_income RPC — soft-delete; çift-silme `gecersiz_durum` fırlatır
// (deleteExpense İLE AYNI kalıp).
export async function deleteIncome(orgId: string, incomeId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_income', { p_org: orgId, p_income: incomeId });
  if (error) throw new Error(error.message);
}

// ── Kalem kataloğu (finance_items) — G99 ──
// Okul düzeyinde kalem listesi (sistem tohumu + okul-özel): formlardaki kalem
// seçici, defter filtreleri, kalem etiketi ve Kalemler paneli buradan beslenir.
// Tablo RLS'i `expense.manage` rolüne (owner/admin/muhasebe) daraltır; yazma
// YALNIZ save_finance_item RPC'si üzerindendir (sistem kalemleri silinmez).

interface FinanceItemQueryRow {
  slug: string;
  tur: FinanceItem['tur'];
  grup: string;
  etiket: string;
  aciklama: string | null;
  varsayilan_belge_turu: DocumentType;
  thp_kodu: string | null;
  sistem_turu: boolean;
  aktif: boolean;
  sira: number;
}

const FINANCE_ITEM_SELECT = 'slug,tur,grup,etiket,aciklama,varsayilan_belge_turu,thp_kodu,sistem_turu,aktif,sira';

function toFinanceItem(row: FinanceItemQueryRow): FinanceItem {
  return {
    slug: row.slug,
    tur: row.tur,
    grup: row.grup,
    etiket: row.etiket,
    // FinanceItem sözleşmesi (@shared/finance) aciklama ve thpKodu için `null`
    // der — expenses/incomes satırlarındaki `?? undefined` köprüsünün aksine
    // burada null KORUNUR.
    aciklama: row.aciklama,
    varsayilanBelgeTuru: row.varsayilan_belge_turu,
    thpKodu: row.thp_kodu,
    sistemTuru: row.sistem_turu,
    aktif: row.aktif,
    sira: row.sira,
  };
}

// Pasifler DAHİL (aktif süzgeci YOK): Kalemler paneli pasif kalemleri de
// gösterir, eski kayıtların kalem etiketi pasifleşmiş kalemden de çözülür;
// formdaki seçici aktif olmayanı kendisi eler. Sıra: tür → grup içi sıra →
// etiket (sira kolonu grup içi sıra × 10 — spec §4.4).
export async function fetchFinanceItems(orgId: string): Promise<FinanceItem[]> {
  const { data, error } = await supabase
    .from('finance_items')
    .select(FINANCE_ITEM_SELECT)
    .eq('organization_id', orgId)
    .order('tur')
    .order('sira')
    .order('etiket');
  if (error) throw new Error(error.message);
  return (data as FinanceItemQueryRow[]).map(toFinanceItem);
}

// save_finance_item RPC — slug yoksa YENİ okul-özel kalem (sunucu `ozel-N`
// üretir), slug varsa o satır güncellenir. İsteğe bağlı anahtarlar yalnız
// anlamlıysa gönderilir: slug doluysa, aciklama undefined değilse (boş dize
// açıklamayı temizler), thpKodu BOŞ OLMAYAN dizeyse (formdaki '' "kod yok"
// demektir), aktif/sira undefined değilse (false ve 0 geçerli değerlerdir).
// Dönüş: kalemin slug'ı.
export async function saveFinanceItem(orgId: string, input: FinanceItemInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_finance_item', {
    p_org: orgId,
    p: {
      tur: input.tur,
      grup: input.grup,
      etiket: input.etiket,
      varsayilanBelgeTuru: input.varsayilanBelgeTuru,
      ...(input.slug ? { slug: input.slug } : {}),
      ...(input.aciklama !== undefined ? { aciklama: input.aciklama } : {}),
      ...(input.thpKodu ? { thpKodu: input.thpKodu } : {}),
      ...(input.aktif !== undefined ? { aktif: input.aktif } : {}),
      ...(input.sira !== undefined ? { sira: input.sira } : {}),
    },
  });
  if (error) throw new Error(error.message);
  return (data as { slug: string }).slug;
}

// ════════════════════════════════════════════════════════════════════
// Belge dosyası akışı — G99. Her gelir/gider kaydı TEK kanıt belgesi taşır
// (PDF/JPG/PNG/WebP, en fazla 10 MB). drivers/api.ts:requestDriverUpload
// kalıbı AYNEN (request-upload → imzalı yükleme → finalize), path-tabanlı
// sözleşme: finalize/sign-view/delete yalnız `path` alır; organization_id,
// kapsam ve kayıt id'si yolun KENDİSİNDEN türetilir. Kova politikasızdır —
// her erişim manage-finance-documents EF'inin service-role istemcisinden
// geçer; istemci kovaya YALNIZ EF'in verdiği imzalı yükleme adresine dosya
// göndermek için dokunur. EF hataları `{ error: '<kod>' }` gövdesiyle gelir;
// edgeErrorCode okur, kod Error(kod) olarak fırlatılır (mapFinanceError metne
// çevirir).
// ════════════════════════════════════════════════════════════════════

export const FINANCE_DOCUMENTS_FUNCTION = 'manage-finance-documents';
export const FINANCE_BUCKET = 'finance-documents';

// manage-finance-documents/yol.ts CONTENT_TYPE_TO_EXT anahtarlarıyla AYNI beyaz
// liste ve kovanın allowed_mime_types'ı (istemci ön-kontrolü — EF zaten AYNI
// haritayla reddeder, ama gereksiz bir ağ turu burada ATLANIR).
export const FINANCE_DOC_ACCEPT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const FINANCE_DOC_MAX_BYTES = 10 * 1024 * 1024;

export type FinanceDocScope = 'income' | 'expense';

interface RequestFinanceUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

export async function requestFinanceUpload(
  orgId: string,
  scope: FinanceDocScope,
  entryId: string,
  file: File,
): Promise<RequestFinanceUploadResponse> {
  const { data, error } = await supabase.functions.invoke(FINANCE_DOCUMENTS_FUNCTION, {
    body: {
      action: 'request-upload',
      organization_id: orgId,
      scope,
      entry_id: entryId,
      file_name: file.name,
      content_type: file.type,
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as RequestFinanceUploadResponse;
}

// fileName istemci adıdır; EF yol ayracını/kontrol karakterlerini temizleyip
// 120 karaktere kısaltır ve KAYDA yazdığı hâlini döndürür — ekran bu dönüşü
// gösterir (istemci adı değil).
export async function finalizeFinanceFile(
  path: string,
  uploadSig: string,
  fileName: string,
): Promise<{ path: string; fileName: string }> {
  const { data, error } = await supabase.functions.invoke(FINANCE_DOCUMENTS_FUNCTION, {
    body: { action: 'finalize', path, upload_sig: uploadSig, file_name: fileName },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const sonuc = data as { path: string; file_name: string };
  return { path: sonuc.path, fileName: sonuc.file_name };
}

// Görüntüleme: 3600 sn geçerli imzalı adres (EF üretir, kaydın dosyası olduğunu
// doğrular).
export async function signFinanceFileView(path: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke(FINANCE_DOCUMENTS_FUNCTION, {
    body: { action: 'sign-view', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

// Dosyayı kaldırır (EF nesneyi siler ve kaydın üç dosya kolonunu NULL'lar).
export async function deleteFinanceFile(path: string): Promise<void> {
  const { error } = await supabase.functions.invoke(FINANCE_DOCUMENTS_FUNCTION, {
    body: { action: 'delete', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// Bilinçli ek — üç adımı (yükleme adresi iste → dosyayı yükle → sonlandır)
// bileşende TEKRARLAMAMAK için besteler (drivers/api.ts:uploadDriverDocumentFile
// kalıbı). Tür ya da boyut uygun değilse EF'e HİÇ gidilmez. Kayıt ÖNCE
// oluşturulmuş olmalıdır (entryId): yeni kayıtta önce save_*, sonra bu çağrı.
export async function uploadFinanceDocument(
  orgId: string,
  scope: FinanceDocScope,
  entryId: string,
  file: File,
): Promise<{ path: string; fileName: string }> {
  if (!FINANCE_DOC_ACCEPT_TYPES.includes(file.type)) throw new Error('gecersiz_girdi');
  if (file.size > FINANCE_DOC_MAX_BYTES) throw new Error('gecersiz_girdi');
  const { path, token, upload_sig: uploadSig } = await requestFinanceUpload(orgId, scope, entryId, file);
  const { error: uploadError } = await supabase.storage.from(FINANCE_BUCKET).uploadToSignedUrl(path, token, file);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');
  return finalizeFinanceFile(path, uploadSig, file.name);
}

// ── Türetilmiş SAF yardımcılar ──

// Kalem seçicinin "Sık kullanılanlar" bölümü: satırlardaki kalem sıklığına göre
// azalan, EŞİTLİKTE dizide İLK görülen önce (Map ekleme sırası = ilk görülüş
// sırası, Array.prototype.sort kararlıdır). Kalemsiz (eski) ve boş satırlar
// atlanır; en fazla n kalem (varsayılan SIK_KULLANILAN_KALEM_SAYISI).
export function sikKullanilanKalemler(
  rows: ReadonlyArray<{ kalem?: string }>,
  n: number = SIK_KULLANILAN_KALEM_SAYISI,
): string[] {
  const sayac = new Map<string, number>();
  for (const row of rows) {
    if (!row.kalem) continue;
    sayac.set(row.kalem, (sayac.get(row.kalem) ?? 0) + 1);
  }
  return [...sayac.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, n))
    .map(([kalem]) => kalem);
}

// Kaydın kalem slug'ının katalogdaki etiketi (pasif kalem dahil — items
// fetchFinanceItems'tan pasiflerle gelir). Kalemsiz satır ya da katalogda
// bulunmayan slug için undefined (ekran "kalem yok" gösterimine düşer).
export function kalemEtiketi(items: ReadonlyArray<FinanceItem>, slug: string | undefined): string | undefined {
  if (slug === undefined) return undefined;
  return items.find((item) => item.slug === slug)?.etiket;
}

// AreaChart X ekseni etiketi ('YYYY-MM' → "Eyl 2025"): yıl HER ZAMAN görünür
// (12 aylık kayan pencere bir takvim yılı sınırını AŞABİLİR; yıl belirtmek ay
// adı tekrarındaki belirsizliği önler).
export function ayEtiketi(ay: string): string {
  const [yilStr, ayStr] = ay.split('-');
  const yil = Number(yilStr);
  const ayIndeksi = Number(ayStr) - 1;
  const kisaAy = new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(new Date(yil, ayIndeksi, 1));
  return `${kisaAy} ${yil}`;
}
