# Aşama 11 — Aidat (teknik-mimari §14 Hafta 12-13) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Hedef:** Aidat planları (`/fees/plans`) + fatura üretimi/tahsilat (`/fees`) + gecikme işaretleme (`pg_cron`) + çocuk detayına "Aidat" sekmesi + dashboard aidat kartları + A10 devirleri. Kabul: **"Dönem faturaları üretilip tahsilat girilebiliyor."**

**Mimari:** Aidat YAZMALARI client'a KAPALI (20260727224120_fees.sql: yalnız SELECT RLS — bilinçli). Doküman emri (§3.1, §7.2a, §11.2 #24-25): **fatura üretimi + tahsilat + durum geçişi Edge Function'da tek yerde** → `manage-fees` EF (ince katman, user-JWT) + **SECURITY DEFINER** SQL RPC'leri (manage-staff/manage-child kalıbı; DEFINER ZORUNLU çünkü client write policy yok). Her RPC fail-closed owner/admin guard + **ÜÇ KAPI**: `yetkisiz` → `abonelik_yok` (aktif/trialing FOUND-guard) → `ozellik_yok` (`plans.features->>'fees'` true değil — starter paketi). Durum geçişleri TEK yardımcıda (`pending→partial→paid`; `overdue` günlük `pg_cron` işi). Dashboard kartları `v_dashboard_stats` v2 ile.

**Stack:** Postgres DEFINER RPC + pg_cron + Deno EF + React 19 + TanStack Query v5 + pgTAP.

## Global Kısıtlar

- TS `strict: true`; `any` YASAK. Metinler feature `messages.ts` Türkçe; tarih `dd.MM.yyyy`; para `Intl.NumberFormat('tr-TR', {style:'currency', currency:'TRY'})`. JSX'e metin gömülmez. Kodda fiyat/tutar sabiti YASAK (§6.1 — tutarlar DB'den).
- Ham hex/px/`dark:`/ham `<button>`-`<input>` YASAK — yalnız `components/ui` (`FeeStatusBadge` HAZIR: status→tone Ödendi=success·Gecikmiş=danger·Beklemede=warning·Kısmi=info + `cancelled`; DEĞİŞTİRME). 4 durum her ekranda + aidat ekranlarında 5.: **`ozellik_yok`** (starter → "Paket yükselt" EmptyState).
- SQL: bu aşamada RPC'ler **SECURITY DEFINER** (client write policy YOK — attendance/reports'un INVOKER kararıyla KARIŞTIRMA; gerekçe migration yorumuna). Guard: `coalesce(public.current_role(p_org),'') not in ('owner','admin') → yetkisiz`. TÜM cast'ler 4'lü sarmalı: `invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range → gecersiz_girdi` (A9+A10 dersleri). Literaller: `yetkisiz`, `gecersiz_girdi`, `abonelik_yok`, `ozellik_yok`, `plan_bulunamadi`, `fatura_bulunamadi`, `tutar_asimi`, `iptal_edilemez`.
- "Bugün" İstanbul günü: `(now() at time zone 'Europe/Istanbul')::date` (A10 kalıbı).
- pgTAP: 4-arg throws_ok; plan(N)=assert sayısı; zorunlu negatifler: cross-tenant + teacher + parent + suspended + abonelik-yok + starter(ozellik_yok).
- TanStack invalidation SPY-KİLİTLİ; query-key assert'leri üretici fonksiyonla (ham dizi literal YASAK — A10 dersi); Radix/mock dersleri emsallerden.
- Kapılar: apps/web `npx vitest run` + `npx tsc -b` + `npx eslint .`; migration görevlerinde + `npx supabase db reset` + `npx supabase test db`.
- Commit: Türkçe Conventional + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK.

---

### Görev 1: A10 devirleri (küçük temizlik paketi)

**Dosyalar:**
- Modify: `apps/web/src/features/reports/messages.ts` (satır ~56-57: "MoodPicker ... BURADAN okur" yorumu YANLIŞ — alt kısımdaki ruhHaliEmoji yorumuyla tutarlı hale getir: MoodPicker kendi sabitini tutar, buradaki etiket/emoji görüntüleme ekranları içindir ve ELLE senkron)
- Modify: `apps/web/src/features/reports/components/report-child-card.tsx` (`SharedReportFields` ölü tipi ve yanlış yorumunu SİL — hiçbir tüketicisi yok, grep'le doğrula)
- Modify: `apps/web/src/routes/announcements/new.tsx` (classIds FormField render-prop sarmalayıcı `<div>`'ine `id={meta.id}` ekle — form-field.tsx sözleşmesi; grup Label'ı artık yetim değil)
- Test: `apps/web/tests/routes/announcements-index.test.tsx` (+1: OWNER, BAŞKASININ oluşturduğu (`createdBy !== oturum`) satırda Sil butonunu GÖRÜR — mevcut boşluk), `apps/web/tests/routes/dashboard.test.tsx` (+1: teacher Aktif Çocuk + Sınıf Stat'larını GÖRÜR — davranış §11.2 #6'da belgeli, test kilidi eksikti), `apps/web/tests/routes/announcements-new.test.tsx` (id bağlantısı: "Sınıflar" Label'ının htmlFor'u gerçek bir elemente işaret eder — `document.getElementById` assert)

- [ ] **Adım 1:** 3 yeni test KIRMIZI (id testi mevcut yapıda kırmızı olmalı). **Adım 2:** Düzeltmeleri uygula. **Adım 3:** `npx vitest run` + `tsc -b` + `eslint .` yeşil. **Adım 4:** Commit (`fix(rapor,duyuru): A10 devirleri — yanlış yorumlar, ölü tip, FormField id, test kilitleri`).

---

### Görev 2: Migration A — `save_fee_plan` + `generate_invoices` + pgTAP

**Dosyalar:**
- Create: `supabase/migrations/20260801100000_fee_rpc.sql`
- Create: `supabase/tests/database/13_fee_rpc.sql` (seed kalıbı: `11_daily_reports.sql`; iki org; org A trial/pro [features.fees=true], org B'ye EK: üçüncü bir org C **starter** aboneli [features.fees=false] — ozellik_yok kapısı için)

**Arayüzler (Produces):**
- `public.save_fee_plan(p jsonb) returns uuid` — DEFINER; `p={organization_id, fee_plan_id?: uuid|null, name, amount, period: "monthly|term|yearly", academic_year?: text|null, is_active: bool}`; fee_plan_id null→INSERT, dolu→UPDATE (org'a ait değilse `plan_bulunamadi`). **Tutar değişikliği mevcut faturaları ETKİLEMEZ** (faturalar üretimde tutarı kopyalar — §11.2 #24 kuralı yorumla). Doğrulama: name trim 1..80; amount > 0 ve ≤ 1.000.000 (4'lü sarmalı cast); period enum.
- `public.generate_invoices(p jsonb) returns jsonb` — DEFINER; `p={organization_id, fee_plan_id, due_date: "YYYY-MM-DD", child_ids: uuid[]}`; plan org'a ait + `is_active` değilse `plan_bulunamadi`; her çocuk org'a ait + `deleted_at is null` değilse `gecersiz_girdi`; child_ids boş/mükerrer → `gecersiz_girdi`; due_date geçmiş OLABİLİR (dönem başı gecikmiş üretim meşru) ama > bugün+2 yıl → `gecersiz_girdi`. Aynı (child_id, fee_plan_id, due_date) için `status != 'cancelled'` ve `deleted_at is null` fatura VARSA o çocuk ATLANIR (idempotent toplu üretim). `amount = plan.amount` KOPYALANIR. Dönüş `{"created": n, "skipped": m}`. Audit: `invoice.generated` (diff: plan+due_date+created/skipped).
- ÜÇ KAPI her ikisinde: `yetkisiz` (coalesce guard) → `abonelik_yok` (FOUND: subscriptions active/trialing + plans join) → `ozellik_yok` (`coalesce((v_features->>'fees')::boolean, false) is not true`). `revoke from public/anon; grant execute to authenticated, service_role`.

- [ ] **Adım 1:** `13_fee_rpc.sql` — asgari assert'ler: has_function ×2; save_fee_plan INSERT→uuid + satır değerleri; UPDATE ad/tutar değişir; **tutar UPDATE'i sonrası ÖNCEDEN üretilmiş faturanın amount'u DEĞİŞMEZ**; org B'nin planını güncelleme → `plan_bulunamadi`; teacher → `yetkisiz`; parent → `yetkisiz`; suspended → `yetkisiz`; abonelik iptalli org → `abonelik_yok`; **starter org C → `ozellik_yok`**; amount -5 → `gecersiz_girdi`; amount '99999999999999999999' → `gecersiz_girdi` (22003 sarmalı); period 'weekly' → `gecersiz_girdi`; generate_invoices: 3 çocuk → `{"created":3,"skipped":0}` + amount=plan.amount; AYNI çağrı tekrar → `{"created":0,"skipped":3}`; cancelled fatura varsa yeniden üretim → created 1; org B çocuğuyla → `gecersiz_girdi`; pasif planla → `plan_bulunamadi`; boş child_ids → `gecersiz_girdi`.
- [ ] **Adım 2:** `npx supabase test db` KIRMIZI. **Adım 3:** Migration (DEFINER gerekçe yorumu + `set search_path = public` + 4'lü sarmalı cast'ler + üç kapı sırası). **Adım 4:** reset + test db yeşil. **Adım 5:** Commit (`feat(aidat): save_fee_plan + generate_invoices DEFINER RPC + pgTAP`).

---

### Görev 3: Migration B — `record_payment` + `cancel_invoice` + `mark_overdue_invoices` + pg_cron + pgTAP

**Dosyalar:**
- Create: `supabase/migrations/20260801110000_payments_overdue.sql`
- Create: `supabase/tests/database/14_payments_overdue.sql`

**Arayüzler (Produces):**
- `public.record_payment(p jsonb) returns text` — DEFINER; `p={organization_id, invoice_id, amount, paid_at: "YYYY-MM-DD", method: "cash|transfer|card", note?: text|null}`; ÜÇ KAPI; fatura org'a ait + `deleted_at is null` değilse `fatura_bulunamadi`; `status='cancelled'` → `iptal_edilemez` (iptal faturaya tahsilat yok); amount>0 (4'lü sarmalı); `paid_at > bugün+1` → `gecersiz_girdi`; **`sum(mevcut ödemeler)+amount > invoice.amount → `tutar_asimi`** (fazla tahsilat YOK — MVP). `received_by = auth.uid()`. Sonra DURUM YENİDEN HESABI (tek yardımcı `public.invoice_status_recompute(v_invoice_id uuid)` — DEFINER, içeride kullanılır, client'a grant EDİLMEZ): `toplam >= amount → 'paid'`; değilse `due_date < İstanbul-bugün → 'overdue'`; değilse `toplam > 0 → 'partial'`; değilse `'pending'`. Dönüş = yeni status text. Audit `payment.recorded`.
- `public.cancel_invoice(p jsonb) returns void` — DEFINER; ÜÇ KAPI; fatura org'a ait değilse `fatura_bulunamadi`; **yalnız `status='pending'` VE hiç ödemesi yoksa** iptal (`status='cancelled'`), aksi `iptal_edilemez`. Audit `invoice.cancelled`.
- `public.mark_overdue_invoices() returns integer` — DEFINER, parametresiz (cron işi): `status in ('pending','partial') and due_date < İstanbul-bugün and deleted_at is null` → `'overdue'`; dönüş = güncellenen sayı. `revoke from public, anon, authenticated` (yalnız service_role + cron/postgres — client ÇAĞIRAMAZ).
- pg_cron: `create extension if not exists pg_cron;` + idempotent schedule (varsa unschedule):
  `select cron.schedule('mark-overdue-invoices', '30 0 * * *', $$select public.mark_overdue_invoices()$$);` (UTC 00:30 = İstanbul 03:30).

- [ ] **Adım 1:** `14_payments_overdue.sql` — assert'ler: has_function ×3 + `has_extension('pg_cron')` + `results_eq` cron.job'da jobname var; kısmi ödeme → dönüş `'partial'` + satır status partial; tamamlayıcı ödeme → `'paid'`; **tutar_asimi** (kalan 100'e 150 ödeme); iptal faturaya ödeme → `iptal_edilemez`; org B faturasına → `fatura_bulunamadi`; teacher/parent/suspended → `yetkisiz`; starter org → `ozellik_yok`; abonelik-yok org → `abonelik_yok`; method 'iban' → `gecersiz_girdi`; paid_at +2 gün → `gecersiz_girdi`; amount aşırı-büyük string → `gecersiz_girdi`; cancel: pending+ödemesiz → cancelled; ödemeli → `iptal_edilemez`; paid → `iptal_edilemez`; **mark_overdue_invoices()**: dünkü pending + dünkü partial → 2 döner + statuslar overdue; bugünkü pending DEĞİŞMEZ; cancelled DEĞİŞMEZ; **overdue faturaya tam ödeme → recompute `'paid'`** (gecikmiş fatura kapatılabilir); authenticated rolüyle mark_overdue çağrısı → permission denied.
- [ ] **Adım 2:** KIRMIZI. **Adım 3:** Migration. **Adım 4:** reset + test db yeşil (pg_cron yerelde etkinleşmezse BLOCKED dön — sessiz atlama YASAK). **Adım 5:** Commit (`feat(aidat): tahsilat + iptal + pg_cron gecikme işaretleme + pgTAP`).

---

### Görev 4: `manage-fees` Edge Function

**Dosyalar:**
- Create: `supabase/functions/manage-fees/index.ts`
- Modify: `supabase/config.toml` YALNIZ gerekiyorsa (verify_jwt varsayılan true — accept-invite istisnası gibi bir istisna YOK, dokunma).

**Arayüzler (Produces):** Emsal `supabase/functions/manage-staff/index.ts` kalıbı AYNEN (user-JWT anon client + rpc + ERROR_STATUS): actions `save-plan` → `save_fee_plan`, `generate-invoices` → `generate_invoices`, `record-payment` → `record_payment`, `cancel-invoice` → `cancel_invoice`. ERROR_STATUS: `yetkisiz:401, gecersiz_girdi:400, abonelik_yok:402, ozellik_yok:402, plan_bulunamadi:404, fatura_bulunamadi:404, tutar_asimi:409, iptal_edilemez:409` (eşleşmeyen → 500 bilinmeyen). Dönüş: RPC sonucu `{ data }` içinde.

- [ ] **Adım 1:** EF'i yaz (Deno testi yok — proje kalıbı; doğrulama pgTAP + E2E). **Adım 2:** `npx supabase functions serve` ile lokal duman: geçersiz action → 400 (curl). **Adım 3:** Commit (`feat(aidat): manage-fees Edge Function — 4 aksiyon + hata eşlemesi`).

---

### Görev 5: `v_dashboard_stats` v2 + dashboard api genişletmesi

**Dosyalar:**
- Create: `supabase/migrations/20260801120000_dashboard_view_v2.sql` (`create or replace view` — TÜM mevcut kolonlar AYNEN korunur + 2 yeni; A10 devir düzeltmesi DAHİL: `classes_without_report_today`'in `not exists` dalındaki `c3` join'ine `and c3.deleted_at is null and c3.status = 'active'` eklenir)
- Modify: `supabase/tests/database/12_dashboard.sql` (plan sayısı + yeni assert'ler)
- Modify: `apps/web/src/features/dashboard/api.ts` (`DashboardStats`'a `overdueInvoices: number; monthCollected: number` + dönüşüm; `DashboardStatsQueryRow`'a snake karşılıkları)
- Test: `apps/web/tests/features/dashboard-api.test.ts` (dönüşüm 11/11 alan)

**Arayüzler (Produces):** Yeni view kolonları: `overdue_invoices` (org'un `status='overdue' and deleted_at is null` fatura sayısı) + `month_collected` (İstanbul-bugünün AYINDAKİ `payments.paid_at` toplamı, `coalesce(sum(amount),0)::numeric(12,2)`). NOT: fee tabloları SELECT-RLS'i owner/admin-only → teacher/parent bu iki kolonu RLS gereği **0** görür (security_invoker) — bu DAVRANIŞTIR, bulgu değil; teste yazılır.

- [ ] **Adım 1:** pgTAP yeni assert'ler: owner overdue sayısı + ay toplamı doğru; teacher AYNI satırda overdue=0/month=0 (RLS); silinmiş-çocuk-raporu kenarı: bugünkü tek raporu soft-deleted çocuğa ait sınıf `classes_without_report_today`'de SAYILIR (düzeltme kilidi). Vitest: 11 alan dönüşümü.
- [ ] **Adım 2:** KIRMIZI ×2. **Adım 3:** Uygula. **Adım 4:** reset+test db + vitest + tsc yeşil. **Adım 5:** Commit (`feat(dashboard): view v2 — aidat kartı kolonları + raporsuz-sınıf kenar düzeltmesi`).

---

### Görev 6: `@shared/fees`

**Dosyalar:**
- Create: `packages/shared/src/fees.ts`
- Test: `apps/web/tests/shared/fees.test.ts` (tam-mesaj assert kalıbı)

**Arayüzler (Produces — AYNEN):** `FEE_PERIODS = ['monthly','term','yearly'] as const`; `type FeePeriod`; `PAYMENT_METHODS = ['cash','transfer','card'] as const`; `type PaymentMethod`; `FEE_STATUSES = ['pending','partial','paid','overdue','cancelled'] as const`; `type FeeStatus` (ui/fee-status-badge.tsx'in kendi FeeStatus'uyla değer-eş olduğu testle kilitlenir — import ETME, ui feature'dan bağımsız kalır); `feePlanSchema` (name trim 1..80; amount `z.coerce.number().positive('Tutar sıfırdan büyük olmalı').max(1_000_000,...)`; period enum; academicYear nullable; isActive boolean); `generateInvoicesSchema` (feePlanId uuid; dueDate YYYY-MM-DD; childIds uuid[] min 1 + mükerrer RED); `paymentSchema` (invoiceId uuid; amount pozitif; paidAt YYYY-MM-DD + yarından ileri RED [+1 tolerans, yerel-tarih kalıbı]; method enum; note ≤500 nullable); tip export'ları AYNEN: `type FeePlanInput = z.infer<typeof feePlanSchema>`, `type GenerateInvoicesInput = z.infer<typeof generateInvoicesSchema>`, `type PaymentInput = z.infer<typeof paymentSchema>` (Görev 7 API katmanı bu üç ada güvenir); `formatTutar(amount: number | string): string` — `Intl.NumberFormat('tr-TR', {style:'currency', currency:'TRY'})`, string girdi Number()'a çevrilir (PostgREST numeric→string döner).

- [ ] **Adım 1:** Testler (kabul/red tam-mesaj; formatTutar '5000.00'→"₺5.000,00" biçim assert'i — tam string yerine `/5\.000,00/` deseni [Intl NBSP farkı]). **Adım 2:** KIRMIZI. **Adım 3:** Modül. **Adım 4:** yeşil+tsc. **Adım 5:** Commit (`feat(aidat): paylaşılan fee şemaları + para biçimlendirme`).

---

### Görev 7: `features/fees` — api + messages

**Dosyalar:**
- Create: `apps/web/src/features/fees/{api,messages}.ts`
- Test: `apps/web/tests/features/fees-api.test.ts`

**Arayüzler (Produces — AYNEN):**

```ts
export const feeKeys = {
  plans: (orgId: string) => ['org', orgId, 'fees', 'plans'] as const,
  invoices: (orgId: string, filters: InvoiceFilters, cursor: InvoiceCursor | null) =>
    ['org', orgId, 'fees', 'invoices', filters, cursor] as const,
  childFees: (orgId: string, childId: string) => ['org', orgId, 'fees', 'child', childId] as const,
  features: (orgId: string) => ['org', orgId, 'features'] as const,
};
export interface FeePlanRow { id: string; name: string; amount: number; currency: string;
  period: FeePeriod; academicYear: string | null; isActive: boolean; }
export async function fetchFeePlans(orgId: string): Promise<FeePlanRow[]>; // ad asc; aktifler önce
export interface InvoiceFilters { status: FeeStatus | null; classId: string | null; month: string | null; } // month "YYYY-MM"
export interface InvoiceCursor { dueDate: string; id: string; }
export interface InvoiceRow { id: string; childId: string; childFirstName: string; childLastName: string;
  classId: string | null; feePlanName: string | null; dueDate: string; amount: number;
  paidTotal: number; status: FeeStatus; note: string | null; }
export interface InvoicePage { rows: InvoiceRow[]; nextCursor: InvoiceCursor | null; }
export async function fetchInvoicesPage(orgId: string, filters: InvoiceFilters, cursor: InvoiceCursor | null): Promise<InvoicePage>;
  // 25/sayfa keyset (due_date desc, id desc — children keyset kalıbı); children FK-embed (first/last/class_id) +
  // payments(amount) embed'den paidTotal toplamı; month filtresi due_date [ay-başı, sonraki-ay-başı);
  // classId filtresi: children!inner(class_id=eq) embed filtresi
export interface ChildFeeSummary { openInvoices: InvoiceRow[]; recentPayments: { id: string; amount: number;
  paidAt: string; method: PaymentMethod; invoiceDueDate: string }[]; }
export async function fetchChildFees(orgId: string, childId: string): Promise<ChildFeeSummary>;
  // açık = status in (pending,partial,overdue), deleted null, due_date asc; son 5 tahsilat (invoices join, paid_at desc)
export interface OrgFeatures { fees: boolean; lottery: boolean; ai: boolean; }
export async function fetchOrgFeatures(orgId: string): Promise<OrgFeatures>;
  // subscriptions(status active/trialing) join plans → features jsonb; abonelik yoksa {fees:false,lottery:false,ai:false}
export async function saveFeePlan(orgId: string, input: FeePlanInput & { feePlanId?: string | null }): Promise<string>;   // EF save-plan
export async function generateInvoices(orgId: string, input: GenerateInvoicesInput): Promise<{ created: number; skipped: number }>; // EF
export async function recordPayment(orgId: string, input: PaymentInput): Promise<FeeStatus>; // EF; yeni status döner
export async function cancelInvoice(orgId: string, invoiceId: string): Promise<void>; // EF
export function mapFeeError(error: unknown): string; // 8 literal + baglanti + bilinmeyen
```

- EF çağrı kalıbı: `features/staff/api.ts`'teki manage-staff fetch kalıbı AYNEN (edge-error.ts `edgeErrorCode`); zod tipleri Görev 6'dan (`FeePlanInput`/`GenerateInvoicesInput`/`PaymentInput` = z.infer, Görev 6 export'larına EKLENİR — bu görevde değil Görev 6'da tanımlı olmalı; Görev 6 Produces'a dahildir).
- `FEES_METIN` asgari: planlar (başlık/form alan etiketleri/aktif-pasif), faturalar (başlık/filtre etiketleri: Durum/Sınıf/Ay; üret dialog; tahsilat Sheet alanları: Tutar/Tarih/Yöntem [Nakit/Havale/Kart]/Not; kalan/toplam), cocukSekme (Açık Faturalar/Son Tahsilatlar/boş metinler), ozellikYok ({baslik:'Aidat takibi paketinde yok', aciklama:'Aidat modülü Pro pakette. Yükseltmek için bizimle iletişime geç.'}), hatalar (8 literal+baglanti+bilinmeyen), basari toast'ları.

- [ ] **Adım 1:** Testler: fetchInvoicesPage zincir + keyset or() + paidTotal toplamı + month sınırları (Ocak→Şubat yıl taşması: '2026-12' → lt '2027-01-01'); fetchOrgFeatures abonelik-yok → hepsi false; EF çağrıları TAM-OBJE payload; mapFeeError 8 literal; fetchChildFees açık-filtre + son-5. **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil+kapılar. **Adım 5:** Commit (`feat(aidat): fees api katmanı + metinler`).

---

### Görev 8: `/fees/plans` ekranı

**Dosyalar:**
- Create: `apps/web/src/routes/fees/plans.tsx`, `apps/web/src/features/fees/components/fee-plan-dialog.tsx`
- Modify: `apps/web/src/routes/router.tsx`
- Test: `apps/web/tests/routes/fees-plans.test.tsx`

Davranış: `can('fees.manage')` (permissions'ta VAR: owner/admin) değilse yetkisiz EmptyState; `fetchOrgFeatures` → `fees:false` ise **ozellikYok** EmptyState (veri sorguları `enabled` kapalı). Liste: ad + `formatTutar` + dönem etiketi (Aylık/Dönemlik/Yıllık) + akademik yıl + Aktif/Pasif Badge (neutral/`is_active` — kategori değil DURUM: aktif=success pasif=neutral) + satırdan Düzenle. "Yeni Plan" → dialog (zodResolver `feePlanSchema`); kaydet → `saveFeePlan` + `feeKeys.plans` invalidation SPY. 4+1 durum.
- [ ] **Adım 1:** Testler: liste render + formatTutar çıktı; starter'da ozellikYok + fetchFeePlans ÇAĞRILMAZ; form doğrulama mesajı ekranda; save payload + invalidation SPY; teacher yetkisiz. **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil. **Adım 5:** Commit (`feat(aidat): aidat planları ekranı`).

---

### Görev 9: `/fees` — fatura listesi + üretim + tahsilat (aşamanın kalbi)

**Dosyalar:**
- Create: `apps/web/src/routes/fees/index.tsx`, `apps/web/src/features/fees/components/{generate-invoices-dialog,payment-sheet}.tsx`
- Modify: `apps/web/src/routes/router.tsx`, `apps/web/src/components/layout/sidebar.tsx` ("Aidat" disabled kalkar, `to:'/fees'`, `end:false`)
- Test: `apps/web/tests/routes/fees-index.test.tsx`

Davranış:
1. Kapılar: `can('fees.manage')` + ozellikYok (Görev 8 kalıbı). PageHeader aksiyonları: "Fatura Üret" + "Planlar" Link (`/fees/plans`).
2. Filtre şeridi: Durum Select (5 durum + Tümü) + Sınıf Select (classKeys.list) + Ay (`Input type="month"`) — `placeholderData: keepPreviousData`; liste `useInfiniteQuery` keyset 25 ("Daha Fazla Yükle" — children listesi kalıbı AYNEN).
3. Satır: çocuk adı + ClassBadge + plan adı + vade `dd.MM.yyyy` + `formatTutar(amount)` + kalan (`amount-paidTotal`, 0'sa gösterilmez) + `FeeStatusBadge` + aksiyonlar: "Tahsilat Gir" (cancelled/paid'de disabled) + pending'de "İptal" (ConfirmDialog → `cancelInvoice` + invalidation).
4. "Fatura Üret" dialog: plan Select (aktifler) + vade DatePicker + çocuk seçimi (sınıf Select → o sınıfın çocukları Checkbox listesi + "tümünü seç") → `generateInvoices` → toast `X fatura üretildi, Y atlandı` + invalidation SPY.
5. "Tahsilat Gir" Sheet: fatura özeti (tutar/ödenen/kalan) + Tutar + Tarih (DatePicker disableFuture DEĞİL — +1 gün; `paymentSchema`) + Yöntem Select + Not → `recordPayment` → dönen yeni status toast'ta (`Tahsilat girildi — durum: Kısmi/Ödendi`) + invalidation SPY.
6. 4+1 durum; 375/768 taşmasız.
- [ ] **Adım 1:** Testler: satırlar + kalan hesabı + FeeStatusBadge; filtre değişimi yeni key; üretim dialog payload (seçili çocuklar) + toast created/skipped; tahsilat Sheet payload + tutar_asimi hata toast'ı (mapFeeError); iptal onay akışı; starter ozellikYok; parent yetkisiz. **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil. **Adım 5:** Commit (`feat(aidat): fatura listesi + üretim + tahsilat`).

---

### Görev 10: Çocuk detayına "Aidat" sekmesi

**Dosyalar:**
- Modify: `apps/web/src/routes/children/detail.tsx` (sekme sırası: genel · veliler · devam · raporlar · **aidat** · notlar — §11.2 #9 TAMAMLANDI; sekme YALNIZ owner/admin'e görünür [fee RLS'i teacher'a 0 satır döndürür — sekmeyi hiç gösterme: `can('fees.manage')` + ozellik kapısı] ), `apps/web/src/features/children/messages.ts` (`detay.sekmeler.aidat: 'Aidat'`)
- Test: `apps/web/tests/routes/children-detail.test.tsx` (genişlet)

Davranış: `fetchChildFees` yalnız sekme seçiliyken (`enabled` kalıbı): "Açık Faturalar" (vade + tutar + kalan + FeeStatusBadge; boş: "Açık fatura yok") + "Son Tahsilatlar" (5; tarih + tutar + yöntem etiketi; boş metin). teacher/parent sekmeyi GÖRMEZ (test); starter org'da owner da görmez (ozellik kapısı — `fetchOrgFeatures`).
- [ ] **Adım 1:** Testler: sekme owner'da var/teacher'da yok; yalnız seçilince fetch; satırlar + boş durumlar; starter'da sekme yok. **Adım 2:** KIRMIZI. **Adım 3:** Uygula (mevcut sekme testleri bozulmasın). **Adım 4:** yeşil. **Adım 5:** Commit (`feat(cocuklar): detayda aidat sekmesi`).

---

### Görev 11: Dashboard aidat kartları

**Dosyalar:**
- Modify: `apps/web/src/routes/dashboard.tsx`, `apps/web/src/features/dashboard/messages.ts`
- Test: `apps/web/tests/routes/dashboard.test.tsx` (genişlet)

Davranış: YALNIZ owner/admin + `fetchOrgFeatures.fees` true iken iki Stat kartı: "Geciken Fatura" (`overdueInvoices`; N>0 ise danger tonlu vurgu + `/fees?status=overdue` Link'i — filtre URL'den okunMUYORSA düz `/fees` Link + not) ve "Bu Ay Tahsilat" (`formatTutar(monthCollected)`). features sorgusu dashboard'da EK sorgudur — kabul "1 sn" tek-stats kuralı: `fetchOrgFeatures` sonucu `staleTime: Infinity` ile önbelleklenir ve fees ekranlarıyla PAYLAŞILIR (`feeKeys.features` AYNI anahtar) — pratik ek maliyet bir kez. teacher/parent ve starter'da kartlar YOK (+test). 375 taşmasız.
- [ ] **Adım 1:** Testler: owner+fees kartlar değerlerle; teacher'da yok; starter owner'da yok; N=0'da Geciken kartı nötr. **Adım 2:** KIRMIZI. **Adım 3:** Uygula. **Adım 4:** yeşil. **Adım 5:** Commit (`feat(dashboard): aidat kartları — geciken + bu ay tahsilat`).

---

## Kapanış (kontrolör işi — görev değil)

Tam kapılar → doc-sync (§11.2 #24/#25 REVİZYON: üç-kapı + idempotent üretim + tutar_asimi + iptal kuralı + cron saati; #9 aidat sekmesi işareti; §7.2a durum-recompute notu) → Playwright kabul E2E (pro/trial okul: plan oluştur → 3 çocuğa dönem faturası üret (created=3; tekrar → skipped=3 idempotent kanıt) → kısmi tahsilat → `partial` → tamamlayıcı → `paid` (DB kanıtları + payments received_by) → psql'le dünkü fatura + `select mark_overdue_invoices()` canlı → `overdue` + dashboard "Geciken: 1" → çocuk aidat sekmesi → starter org'da `/fees` ozellikYok EmptyState + EF 402 curl kanıtı → 375/768) → final tüm-dal incelemesi → toplu push + `dev`'e PR.
