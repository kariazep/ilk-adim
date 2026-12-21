# G89 — Aidat İndirim/Ek Kalem Modeli · Sunucu PDF (G46b) · Tahsilat Makbuzu — Uygulama Planı

> **For agentic workers:** Bu plan `fable-opus-sonnet` iş akışıyla (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler) dalga dalga koşulur;
> SDD skill'inin kendi ajan dağıtımı KULLANILMAZ. Her dalga taze koşudur; Fable dalga sonunda kapıları koşar ve commit atar. Adımlar
> `- [ ]` ile izlenir.

**Goal:** Çocuğa kalıcı indirim/ek kalem tanımı + fatura kalemleri (tutar = kalem toplamı, dry_run önizleme); sözleşme ödeme tablosu
modelden; yeni `document-pdf` Edge Function ile EK-1/ÖBF/EK-2 ve tahsilat makbuzu PDF'i `documents` deposuna + `generated_documents`
kaydı + evrak kartı ve veli portalından indirme; `lottery-report` PDF yazıcısı paylaşılan modüle çıkarılır.

**Architecture:** İki migration (A: `fee_adjustments` + `invoice_items` + `generate_invoices` `create or replace` + `update_invoice_items` +
`save/delete_fee_adjustment` + `get_registration_form_data` `ucret.duzeltmeler` + katalog 35; B: `generated_documents` + `get_receipt_data` +
purge kuyruğu ekleri + katalog 36). Web: `manage-fees` EF'ye üç ince eylem; yeni `document-pdf` EF (`generate` / `receipt` / `sign-view`)
`_shared/pdf-yazici.ts` üstünde; importsuz metin ikizleri + vitest parite bekçileri.

**Tech Stack:** Postgres/pgTAP · Deno EF (pdf-lib `npm:pdf-lib@^1.17.1` + `npm:@pdf-lib/fontkit@^1.1.1`, Inter alt kümesi
`_shared/inter-base64.ts`) · React 19 + TanStack Query + Radix `components/ui` · zod `@shared/*` · Playwright.

**Spec:** `docs/superpowers/specs/2026-09-23-g89-aidat-kalemler-sunucu-pdf-design.md` (`e1452f00`) — K1–K14 BAĞLAYICIDIR.

## Küresel kısıtlar (her görev kartına dahildir)

- CLAUDE.md aynen: ham `<button>/<input>/<select>`, ham hex, `dark:` YOK; metinler `messages.ts`; Badge 5 tone; her ekranda 4 durum;
  showcase; design-guard. Yeni npm paketi YOK (web'e PDF kütüphanesi GİRMEZ — bundle ≤ 260 KB). EF npm bağımlılıkları yalnız
  `lottery-report`ta zaten kullanılanlar (pdf-lib, fontkit, supabase-js).
- Migration damgaları: A `20260924150000_g89_aidat_kalemler.sql`, B `20260924160000_g89_uretilen_belgeler.sql`; başta rollback yorumu;
  her yeni fonksiyon `revoke all on function … from public, anon, authenticated;` + `grant execute … to authenticated;`; `not in (select`
  YASAK (`coalesce` fail-closed); `jsonb_typeof` şekil kontrolü; yeni RLS tablosunda `mfa_aal2_kapisi` RESTRICTIVE + `destek_yazma_bekci`
  statement trigger (kalıp `20260924110000_g87_analytics_a.sql:106-127`).
- Yerel Supabase pinli: `npx -y supabase@2.116.0 …`; deno: `npx -y deno@2.9.6 check <dosya>`.
- Sonnet'ler `npm run build` ve e2e KOŞMAZ (yalnız hedefli `vitest run` + `tsc --noEmit` + pgTAP/deno kendi dosyaları); commit YOK; atanmamış
  dosyaya DOKUNMAZ (ihtiyaç → `engeller`); kanıtsız iddia yok (komut + çıktı özeti); her kapıya NEGATİF senaryo.
- Denetim kataloğu +4 eylem → dört bekçi: `packages/shared/src/audit-actions.ts` iki dizi (`:523` ve `:601` `parent.invited_bulk`
  komşuluğu), pgTAP `91_g39_denetim_kullanim.sql:272-276` (32 → 35 A'da, 36 B'de), `apps/web/tests/shared/platform-audit-actions.test.ts`
  `DENETIM_MIGRATION_EKI` (A: `20260924150000`, B: `20260924160000`), teknik-mimari §7.2c katalog dizesi (Fable, `audit-katalog-dokuman-paritesi`).
- Opus kapısı her dalgada: sahiplik `git diff --name-only`; `tsc --noEmit`; `npx eslint .`; Sonnet testleri + tüketici testleri KENDİSİ;
  `npm run build`; ilgili e2e (taze build; EF değişen dalgada `docker restart supabase_edge_runtime_anaokulu` ÖNCE); mutasyonlar geri
  alınır; kanıtsız beyan bulgudur.

## 0. Keşif (F — dosya:satır, 2026-09-23)

- F1 RLS ifadeleri (pg_policies): `invoices_select` = `organization_id in (select current_org_ids()) and role_can(current_role(organization_id),
  'fees.manage') and location_id in (select current_location_ids(organization_id))`; `invoices_guardian_select` = `deleted_at is null and
  child_id in (select current_guardian_child_ids())`; `invoices_kisit_kapisi` RESTRICTIVE = `restricted_at is null or role_can(coalesce(
  current_role(organization_id),''), 'org.audit')`; `child_documents_staff_select` = `role_can(coalesce(current_role(organization_id),''),
  'org.admin')`; `child_documents_teacher_select` = `coalesce(current_role(organization_id),'') = 'teacher' and child_id in (select
  current_teacher_child_ids())`.
- F2 Üç kapı kalıbı: `supabase/migrations/20260801100000_fee_rpc.sql` `save_fee_plan` (owner/admin) ve `20260825130000_g30_dekont_sema.sql`
  `record_payment` (`:230-370`; yazma rolü BU gövdeden kopyalanır); `generate_invoices` EN SON gövde `20260827110000_g34_fatura_muhasebe.sql`
  (`p->>'fee_plan_id'`, `'due_date'`, `p->'child_ids'`; idempotent `unique_violation → skipped`; audit `invoice.generated`).
- F3 `get_registration_form_data(p jsonb)` `20260912120000_g46_get_registration_form_data.sql` — `ucret` bloğu `:172-242` (`plan`, `aylik`,
  `taksitler`, `toplam`; yıl penceresi `v_yil_bas/v_yil_son`).
- F4 İmha: `purge_departed_children()` EN SON gövde `20260821100000_g26_haklar_kisitlama.sql` (`insert into purge_queue … union all` zinciri);
  Sonnet `grep -n "insert into purge_queue" supabase/migrations/*.sql` ile TÜM çocuk-kapsamlı siteleri listeler ve her birine
  `generated_documents` dalı ekler (`bucket 'documents'`, `file_path`).
- F5 Katalog: `admin_audit_actions()` EN SON `20260924130000_g88_ice_aktarma_servis_aidat.sql` (32 anahtar). `95_g40_grant_paritesi.sql:160-170`
  assert 1 = "authenticated tablo-seviyesi SELECT'i OLMAYAN 11 tablo" — yeni üç tabloya `grant select … to authenticated` verildiğinden liste
  DEĞİŞMEZ (Opus doğrular; RLS-açık tablo sayımı gibi başka assert değişirse metin güncellenir).
- F6 Web fees: `apps/web/src/features/fees/api.ts` — `feeKeys` `:27-43`; `INVOICE_LIST_SELECT`/`_INNER` sabitleri + `toInvoiceRow`;
  `fetchInvoicesPage` `:332-398`; `fetchChildFees` `:419-450` (`openInvoices`, `recentPayments[{id, amount, paidAt, method, invoiceDueDate}]`);
  EF çağrısı `supabase.functions.invoke('manage-fees', …)` `:527-600`; `generateInvoicesSchema` `packages/shared/src/fees.ts:106-127`.
- F7 Sözleşme: `apps/web/src/features/registration-forms/api.ts` `KayitFormuUcret` `:71-76` (`plan`, `aylik`, `taksitler`, `toplam`);
  `components/veli-sozlesmesi.tsx` `OdemePlani` `:74-120` (tablo + `elle.map`); `components/kayit-formu-modal.tsx` elle alanlar `:100-118`
  (`elleGecerli`) ve `ElleAlanlar` `:244-280`; `sozlesme-metin.ts` `SozlesmeElleAlanlar`/`BOS_ELLE_ALANLAR`/`tutarGecerliMi`/
  `elleAlanSatirlari`; `messages.ts` `sozlesme.elle` `:107-114`, `elleHata` `:114`, `elleBaslik` `:170`, `SOZLESME_SURUM` `:15`;
  yazdırma logu `kayit-formu-modal.tsx:126-139` (`logCommunication(orgId, 'kayit_belgesi', 'yazdirildi', baslik, hedef, 1)`; `SURUMLER[tur]`);
  TCKN `logGuardianTcknView` → `log_pii_view(p_org, p_entity_type, p_entity_id, p_field)`.
- F8 Çocuk detayı `apps/web/src/routes/children/detail.tsx`: `feeYetkili = can('fees.manage')` `:207`; `canManageDocuments = can('documents.manage')`
  `:232`; Aidat sekmesi sorgusu `:332`; `CocukEvrakKarti` import `:83`; `KayitFormuModal` lazy `:121`. `features/documents/components/
  cocuk-evrak-karti.tsx` props `{orgId, childId, canManage, onFormuHazirla?, sozlesmeYetkisi?}` `:50-58`; `veli-evrak-listesi.tsx`
  `{orgId, childId}` `:31-45`; `routes/portal/parent/evraklar.tsx` (21 satır, `VeliEvrakListesi` render).
- F9 EF emsali `supabase/functions/lottery-report/index.ts`: globals `:200-234` (`MARGIN`, `PAGE_*`, renkler, `pdfKit`), `pdfKitYukle` `:235-250`,
  `ReportWriter` `:252-412` (`text`, `heading`, `image`, `spacer`, `signatureLine`, `finishWithPageNumbers`), `tryEmbedLogo` `:610-646`
  (`org-logos` indirme), `userClient` `:1239`, `serviceClient` `:1296`, `documents` upload `:1342`. `_shared/rate-limit.ts` `assertRate` `:58`.
  `_shared/hukuki-surum.ts` = importsuz ikiz kalıbı; vitest `apps/web/tests/functions/hukuki-surum.test.ts`. `manage-child-documents/index.ts`
  yol `:430-436`, `handleSignView` (`createSignedUrl`). Deno/Vite sınırı: EF `packages/shared`/`apps/web` import ETMEZ.
- F10 `packages/shared/src/documents.ts` `DOCUMENT_TYPE_SLUGS` `:8-18`, `KAYIT_FORMU_SLUGLARI` `:23`; `fees.ts` `FEE_STATUS_LABEL` `:29`,
  `paymentSchema` `:131`, `formatTutar` `:158`; `PAYMENT_METHOD_LABEL` YOK (eklenir).
- F11 e2e yardımcıları `apps/web/e2e/helpers/kurulum.ts`: `yeniOkulKur`, `sinifEkle`, `cocukEkle`, `cocukVelileriniGetir`, `davetTokenGetir`,
  `girisYap`, `cocuklariGetir`; fatura fikstürü kalıbı `ogrenci-ice-aktar.spec.ts:13-14` + `yil-devri.spec.ts` "Fikstür — mezun çocuğa 1 açık
  fatura" (`save_fee_plan` → `generate_invoices` kurucu token'ıyla POST). `config.toml` yeni EF bloğu GEREKMEZ (JWT doğrulaması varsayılan).
- F12 `organizations` (`name, phone, address, city, logo_url`), `profiles.full_name`; KVKK envanteri `docs/audit/08-kvkk-envanteri.md:59` tablo başlığı
  `| Tablo | Kolon | Veri kategorisi | Veri sahibi | Özel nitelikli mi | Nerede toplanıyor | Nerede gösteriliyor | Kimler erişiyor |`.

## Arayüzler (Opus bölerken ÖNCEDEN yazar; Sonnet'ler bunlara kodlar)

**SQL (Dalga A):**
- `save_fee_adjustment(p jsonb) returns uuid` — p: `{organization_id, child_id, fee_adjustment_id?, tur: 'indirim'|'ek_kalem', ad, hesap:
  'yuzde'|'tutar', deger, academic_year: 'YYYY-YYYY'|null, is_active, note}`; istisnalar `gecersiz_girdi`/`yetkisiz`/`abonelik_yok`/
  `ozellik_yok`/`bulunamadi`; denetim `fee_adjustment.saved`.
- `delete_fee_adjustment(p jsonb) returns void` — p: `{organization_id, fee_adjustment_id}`; denetim `fee_adjustment.deleted`.
- `generate_invoices(p jsonb)` — p + `dry_run?: boolean`. dry_run dönüşü `{dry_run: true, satirlar: [{child_id, taban, kalemler: [{tur, ad,
  tutar}], toplam, mevcut: bool}]}`; yazma dönüşü `{created, skipped}` AYNEN; `tutar_negatif` istisnası (dry_run'da satır `toplam < 0` ile
  döner, istisna YOK — önizleme uyarır).
- `update_invoice_items(p jsonb) returns jsonb {amount}` — p: `{organization_id, invoice_id, kalemler: [{tur, ad, tutar}]}` (1–20; ≥ 1 `aidat`);
  `duzenlenemez` (status ≠ pending ya da ödeme var); denetim `invoice.items_updated`.
- `get_registration_form_data` `ucret.duzeltmeler: [{tur, ad, hesap, deger}]` (aktif; `academic_year is null or = plan.academic_year`).

**SQL (Dalga C):**
- `get_receipt_data(p jsonb) returns jsonb` — p `{organization_id, payment_id}` → `{okul: {ad, adres, sehir, telefon, logo_yolu}, cocuk: {id,
  ad_soyad, sinif}, fatura: {id, plan_adi, vade, tutar, kalemler: [{tur, ad, tutar}]}, odeme: {id, tutar, tarih, yontem, alan_kisi, not},
  kalan}`; kalemsiz faturada `kalemler` = tek örtük `aidat` kalemi.

**Shared (Dalga A, `packages/shared/src/fees.ts`):** `FEE_ADJUSTMENT_TURLERI = ['indirim','ek_kalem']`, `FEE_ADJUSTMENT_HESAP = ['yuzde','tutar']`,
`FEE_ADJUSTMENT_TUR_LABEL`, `feeAdjustmentSchema`, `FeeAdjustmentInput`, `INVOICE_ITEM_TURLERI = ['aidat','indirim','ek_kalem']`,
`INVOICE_ITEM_TUR_LABEL`, `invoiceItemsSchema`, `InvoiceItemInput`, `generateInvoicesSchema` + `dryRun: z.boolean().default(false)`,
`PAYMENT_METHOD_LABEL: Record<PaymentMethod, string>` (`cash: 'Nakit'`, `transfer: 'Havale/EFT'`, `card: 'Kart'` — mevcut UI etiketleriyle
AYNI; `grep -rn "Havale" apps/web/src` ile tek kaynağa çekilir), `kalemToplam(kalemler: {tur, tutar}[]): number` (aidat + ek − indirim, 2 ondalık),
`ortukKalemler(planAdi: string | null, amount: number): InvoiceItem[]`.
**Shared (`documents.ts`):** `URETILEN_BELGE_TURLERI = [...KAYIT_FORMU_SLUGLARI, 'tahsilat-makbuzu'] as const`, `UretilenBelgeTuru`,
`URETILEN_BELGE_ETIKET`.

**Web tipleri (`features/fees/api.ts`):** `FeeAdjustment {id, childId, tur, ad, hesap, deger, academicYear, isActive, note}`; `InvoiceItem {id?,
sira, tur, ad, tutar, feeAdjustmentId?}`; `InvoiceRow.kalemler?: InvoiceItem[]`; `GenerateOnizlemeSatiri {childId, taban, kalemler, toplam,
mevcut}`; `generateInvoices(orgId, input & {dryRun: true}) → {satirlar}`; `feeKeys.adjustments(orgId, childId)`.
**Web (`features/documents/api.ts`, Dalga D):** `GeneratedDocument {id, childId, tur, paymentId, surum, byteSize, createdAt, createdBy}`;
`fetchGeneratedDocuments(orgId, childId)`; `generateDocumentPdf(orgId, childId, form) → {id}`; `generateReceiptPdf(orgId, paymentId) → {id}`;
`signGeneratedDocumentView(orgId, id) → string`; `documentKeys.generated(orgId, childId)`.

**EF `document-pdf` (Dalga C):** POST JSON `{action: 'generate', organization_id, child_id, form}` → `200 {data: {id, byte_size}}`; `{action:
'receipt', organization_id, payment_id}` → `200 {data: {id, byte_size, mevcut: bool}}`; `{action: 'sign-view', organization_id, id}` → `200 {data:
{url}}`. Hatalar `{error: 'yetkisiz'|'gecersiz_girdi'|'bulunamadi'|'abonelik_yok'|'ozellik_yok'|'rate_limit'}` (401/400/404/403/429).
**`_shared/pdf-yazici.ts`:** `export async function pdfYaziciYukle(): Promise<PdfKit>`; `export class PdfYazici` (`ReportWriter` metotları +
`keyValue(label, value)`, `paragraph(text, size?)`, `table(headers: string[], rows: string[][], widths?: number[])`); `export async function
logoGom(doc, serviceClient, logoPath): Promise<PDFImage | null>`; sabitler `MARGIN`, `A4`.

---

## Dalga A — Aidat SQL + shared + sözleşme modelden

### Sonnet-A (yalnız): `supabase/migrations/20260924150000_g89_aidat_kalemler.sql` · `supabase/tests/database/131_g89_aidat_kalemler.sql` · `supabase/tests/database/91_g39_denetim_kullanim.sql` (yalnız `:272-276` sayım → 35) · `supabase/tests/database/95_g40_grant_paritesi.sql` (yalnız gerekirse sayım metni)

- [ ] A1 Rollback yorumu: `drop function` ×3 yeni; `generate_invoices`/`get_registration_form_data` önceki gövdeleri (F2/F3 dosyaları); `drop table
      invoice_items, fee_adjustments`; `admin_audit_actions()` 32'ye.
- [ ] A2 `fee_adjustments` (spec K1) + CHECK'ler (`tur`, `hesap`, `deger > 0 and deger <= 1000000`, `hesap = 'yuzde' → deger <= 100`, `tur =
      'ek_kalem' → hesap = 'tutar'`, `ad` 1–80, `note` ≤ 200, `academic_year ~ '^\d{4}-\d{4}$'`) + index `(organization_id, child_id)`;
      RLS + `mfa_aal2_kapisi` + `destek_yazma_bekci`; `grant select on public.fee_adjustments to authenticated`; policy `fee_adjustments_select`
      = `organization_id in (select current_org_ids()) and role_can(current_role(organization_id), 'fees.manage')`.
- [ ] A3 `invoice_items` (K2) + CHECK'ler + `unique (invoice_id, sira)` + index `(organization_id, invoice_id)`; RLS + kapılar; `grant select`;
      policy `invoice_items_select` = `exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id)` (bağlı faturanın RLS'i —
      personel + veli aynı yoldan; pgTAP NEGATİF ile kanıt); `invoice_items_kisit_kapisi` RESTRICTIVE = `exists (select 1 from public.invoices i
      where i.id = invoice_items.invoice_id and (i.restricted_at is null or role_can(coalesce(current_role(i.organization_id),''), 'org.audit')))`.
- [ ] A4 `generate_invoices` `create or replace` (K3): F2 gövdesi korunur; `v_dry_run := coalesce((p->>'dry_run')::boolean, false)` (geçersiz →
      `gecersiz_girdi`); çocuk döngüsünde kalem hesabı (taban `v_plan.amount` `aidat` ad = `v_plan.name`; tanımlar `fee_adjustments where child_id
      = v_child_id and organization_id = v_org and is_active and (academic_year is null or academic_year = v_plan.academic_year) order by tur
      desc /* ek_kalem önce */, created_at`; `yuzde` → `round(v_plan.amount * deger / 100, 2)`; toplam); dry_run: satır biriktir, hiçbir yazma/
      denetim yok, `return jsonb_build_object('dry_run', true, 'satirlar', …)`; yazma: `toplam < 0` → `raise exception 'tutar_negatif'` (döngü
      ÖNCESİ ön geçiş — hepsi-ya-hiç); insert fatura `amount = toplam` + `invoice_items` satırları `sira` 1..n; audit diff `+ 'kalemli', true`.
- [ ] A5 `update_invoice_items` (K4), `save_fee_adjustment`, `delete_fee_adjustment` (K1) — üç kapı `record_payment` gövdesinden; şekil kontrolü
      fail-closed; `for update` fatura kilidi; `duzenlenemez`; denetim satırları; üçlü revoke + grant ×3 (+ `generate_invoices` ve
      `get_registration_form_data` için mevcut ACL korunur — `create or replace` ACL'i sıfırlamaz, Opus `has_function_privilege` ile doğrular).
- [ ] A6 `get_registration_form_data` `create or replace` (K5): `ucret` nesnesine `'duzeltmeler', coalesce((select jsonb_agg(jsonb_build_object('tur',
      fa.tur, 'ad', fa.ad, 'hesap', fa.hesap, 'deger', fa.deger) order by fa.tur desc, fa.created_at) from fee_adjustments fa where fa.child_id =
      c.id and fa.organization_id = v_org and fa.is_active and (fa.academic_year is null or fa.academic_year = pl.academic_year)), '[]'::jsonb)`
      (plan yoksa `[]`). `pl` lateral'ine `academic_year` eklenir.
- [ ] A7 `admin_audit_actions()` `create or replace` — sona `'fee_adjustment.saved','fee_adjustment.deleted','invoice.items_updated'` (35);
      `91_g39:272-276` 32 → 35 (metin "35 anahtar (32 + G89 A üçlüsü)").
- [ ] A8 pgTAP `131_g89_aidat_kalemler.sql` — `plan(N)`; fikstür: iki org, kurucu/muhasebe/veli JWT claim'leri (129 dosyasının `organization_settings`
      + plan/özellik fikstür kalıbı), plan 5.000 aylık; testler: tablo/kolon/CHECK ×6; RLS açık + `mfa_aal2_kapisi` + trigger ×2 tablo;
      `save_fee_adjustment`: OK (uuid döner, denetim satırı), `yuzde` 110 → `gecersiz_girdi`, `ek_kalem`+`yuzde` → `gecersiz_girdi`, başka org
      çocuğu → `gecersiz_girdi`, öğretmen → `yetkisiz`; `generate_invoices`: %10 + ek 500 → `amount` 5.000 ve 3 kalem (`sira` 1..3); yüzde ek
      kaleme UYGULANMAZ (NEGATİF: ek 1.000 + %10 → indirim 500, değil 600); indirim 6.000 (tutar) → `tutar_negatif` ve `invoices` sayısı
      DEĞİŞMEDİ; `dry_run` → satır + `mevcut` + `invoices`/`audit_log` sayısı DEĞİŞMEDİ; `academic_year` '2020-2021' tanımı uygulanmaz;
      tanımsız çocuk → tek `aidat` kalemi; kalemsiz eski fatura `record_payment` + durum akışı değişmedi (13_fee_rpc kalıbı 1 vaka);
      `update_invoice_items`: pending+ödemesiz OK (`amount` 4.500), ödemeli → `duzenlenemez`, `aidat` kalemsiz → `gecersiz_girdi`, 21 kalem →
      `gecersiz_girdi`; org izolasyonu: org-B kurucusu org-A tanımını/kalemini GÖRMEZ; veli kendi çocuğunun kalemini görür, başka çocuğunkini
      görmez, tanımı hiç görmez; `get_registration_form_data` `ucret.duzeltmeler` 2 satır; ACL: üç yeni fonksiyon `authenticated` execute
      VAR, `anon` YOK; katalog 35.
- [ ] A9 Kanıt: `npx -y supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db` (131 + 13_fee_rpc + 129 + 91 + 94 + 95 yeşil; sayılar
      raporda); `git diff --name-only` sahiplik.

**Kabul A-SQL:** migration damga/rollback/üçlü revoke; 131 plan(N) yeşil; `13_fee_rpc.sql` 48/48 DEĞİŞMEDEN yeşil (dönüş şekli korundu); 91 →
35; NEGATİF senaryolar (yüzde ek kaleme uygulanmaz · tutar_negatif hiçbir şey yazmaz · veli tanımı görmez · org izolasyonu) dosyada.

### Sonnet-B (yalnız): `packages/shared/src/fees.ts` · `packages/shared/src/documents.ts` · `packages/shared/src/audit-actions.ts` · `apps/web/src/features/audit/etiketler.ts` · `supabase/functions/manage-fees/index.ts` · `apps/web/src/features/fees/api.ts` · `apps/web/src/features/fees/messages.ts` · `apps/web/src/features/registration-forms/api.ts` · `apps/web/src/features/registration-forms/sozlesme-metin.ts` · `apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx` · `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx` · `apps/web/src/features/registration-forms/messages.ts` · testler: `apps/web/tests/shared/fees.test.ts` (varsa genişlet, yoksa yeni) · `apps/web/tests/shared/platform-audit-actions.test.ts` · `apps/web/tests/features/fees-api.test.ts` · `apps/web/tests/features/registration-forms/*` (mevcut sözleşme/modal testleri) · `apps/web/tests/features/audit-etiketler*.test.ts` (varsa)

- [ ] B1 `fees.ts` Arayüzler bölümündeki sabit/şema/yardımcılar; `kalemToplam` (2 ondalık, indirim çıkarır) + `ortukKalemler`; `PAYMENT_METHOD_LABEL`
      tek kaynak (mevcut yerel etiketler bu haritaya çekilir — `grep -rn "'Nakit'\|Havale" apps/web/src` listesi raporda; kapsam dışı dosya varsa
      `engeller`). `documents.ts` `URETILEN_BELGE_*`. `audit-actions.ts` iki diziye 3 eylem (A) — NOT: `document.generated` Dalga C'de.
      `etiketler.ts` üç Türkçe etiket ('Aidat indirimi/ek kalemi kaydedildi', '… silindi', 'Fatura kalemleri güncellendi').
- [ ] B2 `manage-fees/index.ts`: `save-adjustment` → `save_fee_adjustment`, `delete-adjustment` → `delete_fee_adjustment`, `update-invoice-items` →
      `update_invoice_items` (mevcut `save-plan` kalıbı: payload şekil kontrolü → `userClient.rpc` → `json(200, {data})`); `generate-invoices`
      payload'ına `dry_run` (boolean|undefined) geçer. `npx -y deno@2.9.6 check supabase/functions/manage-fees/index.ts`.
- [ ] B3 `fees/api.ts`: `feeKeys.adjustments`; `fetchFeeAdjustments` (PostgREST `fee_adjustments` select, `order created_at`); `saveFeeAdjustment`/
      `deleteFeeAdjustment`/`updateInvoiceItems` (EF); `generateInvoices` aşırı yüklemesi `dryRun` → `GenerateOnizlemeSatiri[]`; `INVOICE_LIST_SELECT`
      ve `_INNER` + `invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)` → `toInvoiceRow` `kalemler` (sira sıralı; boş dizi → `undefined`);
      `fetchChildFees.openInvoices` aynı yoldan. `messages.ts` `kalemler.*`, `duzeltme.*` (tür/hesap etiketleri, hatalar `tutar_negatif`,
      `duzenlenemez` → `mapFeeError`).
- [ ] B4 Sözleşme modelden (K5): `registration-forms/api.ts` `KayitFormuUcret.duzeltmeler: {tur, ad, hesap, deger}[]` (+ dönüşüm);
      `veli-sozlesmesi.tsx` `OdemePlani`: plan satırının altında `duzeltmeler` satırları (`İndirim: Kardeş indirimi (%10)` / `Ek kalem: Yemek
      (₺500)` — etiketler `S.duzeltme.*`), taksit tablosu AYNEN, `elle.map` yalnız `ekNot`; `sozlesme-metin.ts` `SozlesmeElleAlanlar = { ekNot:
      string }`, `BOS_ELLE_ALANLAR`, `elleAlanSatirlari` yalnız ek not, `tutarGecerliMi` SİLİNİR (tüketici kalmaz — grep kanıtı);
      `kayit-formu-modal.tsx` `elleGecerli` daima true (kaldır), `ElleAlanlar` tek alan; `messages.ts` `sozlesme.elle` yalnız `ekNot`, `elleHata`
      kaldır, `elleBaslik` korunur, `duzeltme` grubu. Testler: mevcut sözleşme/modal testleri güncellenir (NEGATİF: indirim alanı YOK; `duzeltmeler`
      satırları render).
- [ ] B5 Testler: `tests/shared/fees.test.ts` (`feeAdjustmentSchema` sınırları, `invoiceItemsSchema` ≥1 aidat/≤20, `kalemToplam` NEGATİF: yüzde
      hesaplamaz — yalnız tutar toplar; `ortukKalemler`); `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI` → `20260924150000`, 35;
      `fees-api.test.ts` (`fetchFeeAdjustments` select, EF eylemleri payload, `generateInvoices` dry_run dönüşü, `toInvoiceRow` kalemler);
      etiket testi. Kanıt: `npx vitest run tests/shared tests/features/fees-api.test.ts tests/features/registration-forms tests/audit-katalog-dokuman-paritesi.test.ts`
      + `tsc --noEmit` + deno check.

**Kabul A-Web:** tsc/eslint/deno 0; şemalar + `kalemToplam` NEGATİF testli; `manage-fees` üç eylem; `veli-sozlesmesi` `duzeltmeler` render ve
elle indirim/yemek/servis alanları KALDIRILDI (test); `audit-katalog-dokuman-paritesi` — teknik-mimari §7.2c dizesi Fable tarafından
`· fee_adjustment.saved · fee_adjustment.deleted · invoice.items_updated` ile GÜNCELLENİR (Sonnet dokunmaz; bekçi kırmızıysa Opus raporlar).

**Opus kapısı A:** db reset + test db (135 → 136 dosya); tsc; eslint; vitest hedefli + tam ilgili; build; e2e `muhasebe` + `ogrenci-ice-aktar`
(generate_invoices iç çağrısı) + `yil-devri` (taze build); mutasyon (a) yüzde hesabını ek kaleme de uygula → 131 NEGATİF kırmızı; (b)
`tutar_negatif` ön geçişini kaldır → 131 "hiçbir şey yazmaz" kırmızı; (c) `invoice_items_select` policy'yi `true` yap → izolasyon kırmızı;
(d) `elleGecerli` eski hâline → modal testi kırmızı.

---

## Dalga B — Aidat UI

### Sonnet-A (yalnız): `apps/web/src/features/fees/components/fee-adjustment-dialog.tsx` (YENİ) · `apps/web/src/features/fees/components/fee-adjustments-karti.tsx` (YENİ) · `apps/web/src/features/fees/components/invoice-kalemler.tsx` (YENİ) · `apps/web/src/routes/children/detail.tsx` · `apps/web/src/features/parent-portal/components/aidat-karti.tsx` · `apps/web/src/features/parent-portal/api.ts` (yalnız `useVeliAidat` seçimine `invoice_items`) · `apps/web/src/features/parent-portal/messages.ts` · `apps/web/src/routes/dev/showcase/aidat-kalemler-section.tsx` (YENİ) + showcase kaydı dosyası · testler `apps/web/tests/features/fees/fee-adjustment-dialog.test.tsx` (YENİ) · `fee-adjustments-karti.test.tsx` (YENİ) · `apps/web/tests/routes/children-detail.test.tsx` · `apps/web/tests/features/parent-portal/aidat-karti.test.tsx`

- [ ] B-A1 `FeeAdjustmentDialog` (`react-hook-form` + `feeAdjustmentSchema`; alanlar tür/ad/hesap/değer/eğitim yılı [`Select`: "Her yıl" =
      null sentineli `'her'` → null; cari yıl `useCariYil`] /aktif/not; `ek_kalem` seçilince hesap `tutar`a kilitlenir; hata eşlemesi).
- [ ] B-A2 `FeeAdjustmentsKarti` (liste: tür rozeti accent pill, ad, `%10`/`₺500`, yıl, aktif; Ekle/Düzenle/Sil [`ConfirmDialog`]; 4 durum;
      `canManage` false → salt liste). `InvoiceKalemler` (küçük `ul`: tür etiketi · ad · tutar; indirim `−`).
- [ ] B-A3 `routes/children/detail.tsx` Aidat sekmesi: `FeeAdjustmentsKarti` (`feeYetkili` + `fees` özelliği) üstte; açık fatura satırlarında
      `kalemler` varsa `InvoiceKalemler`. `aidat-karti.tsx`: ay hücresine tıklanınca/altında kalem listesi (>1 kalem) — veli RLS ile görür.
- [ ] B-A4 Showcase bölümü (dialog + kart + kalemler); testler (NEGATİF: `canManage=false` → Ekle/Sil yok; `ek_kalem` + yüzde seçilemez; kalemsiz
      faturada liste YOK). Kanıt: `npx vitest run tests/features/fees tests/routes/children-detail.test.tsx tests/features/parent-portal tests/design-guard.test.ts`
      + tsc.

### Sonnet-B (yalnız): `apps/web/src/features/fees/components/generate-invoices-dialog.tsx` · `apps/web/src/features/fees/components/invoice-items-dialog.tsx` (YENİ) · `apps/web/src/routes/fees/index.tsx` · `apps/web/src/features/fees/messages.ts` · `apps/web/e2e/aidat-kalemler.spec.ts` (YENİ) · testler `apps/web/tests/features/fees/generate-invoices-dialog.test.tsx` · `invoice-items-dialog.test.tsx` (YENİ) · `apps/web/tests/routes/fees-index.test.tsx`

- [ ] B-B1 Üretim diyaloğu 3. adım "Önizleme": plan+çocuklar+vade seçilince "Önizle" → `generateInvoices(…, {dryRun: true})` → tablo (çocuk ·
      taban · indirim · ek · toplam · durum [`mevcut` → "Zaten var" neutral; `toplam < 0` → "Eksi tutar" danger]); negatif satır varsa "Üret"
      kilitli + `UyariKutusu`; "Üret" → gerçek çağrı (mevcut akış). Önizleme hatası 4 durum.
- [ ] B-B2 `InvoiceItemsDialog`: satır listesi düzenlenebilir (tür/ad/tutar; ekle/sil; ≥1 aidat; ≤20) + canlı toplam (`kalemToplam`) → `updateInvoiceItems`;
      `/fees` satırında `kalemler` varsa accent pill "Kalemli"; satır eylemi "Kalemleri düzenle" yalnız `status === 'pending' && paidTotal === 0`
      (NEGATİF test).
- [ ] B-B3 e2e `aidat-kalemler.spec.ts`: `yeniOkulKur` → plan (`save_fee_plan` 5.000, fees özelliği açık plan gerekir — `ogrenci-ice-aktar`
      kalıbı) → çocuk → `/children/:id?sekme=aidat` → İndirim %10 + Ek kalem 500 tanımla (UI) → `/fees` "Fatura üret" → önizlemede toplam
      "₺5.000,00" → Üret → listede "Kalemli" pill → "Kalemleri düzenle" → ek kalemi sil → toplam 4.500 → DB kanıtı (`invoice_items` 2 satır,
      `invoices.amount` 4500). (Makbuz adımı Dalga D'de eklenir.)
- [ ] B-B4 Testler (dialog önizleme: negatif satırda Üret disabled [NEGATİF], `mevcut` etiketi; items dialog: aidat silinemez, 21. kalem eklenemez;
      fees-index: pill + eylem görünürlüğü). Kanıt: vitest hedefli + tsc; e2e YAZILIR, Opus koşar.

**Opus kapısı B:** tsc/eslint; vitest; build; e2e `aidat-kalemler` + `muhasebe` + `temel-akis` (taze build); mutasyon (a) önizleme kilidini
kaldır → dialog testi kırmızı; (b) "Kalemleri düzenle" koşulunu `canManage`e indir → fees-index NEGATİF kırmızı; (c) `canManage=false`ta Ekle
göster → kart testi kırmızı.

---

## Dalga C — PDF altyapı

### Sonnet-A (yalnız): `supabase/functions/_shared/pdf-yazici.ts` (YENİ) · `supabase/functions/lottery-report/index.ts` (yalnız yazıcı/`pdfKitYukle`/`tryEmbedLogo` kopyalarının silinip modülün import edilmesi — davranış birebir) · `supabase/functions/document-pdf/index.ts` (YENİ) · `supabase/functions/document-pdf/belgeler.ts` (YENİ: EK-1/ÖBF/EK-2 çizimi) · `apps/web/tests/functions/document-pdf-sekil.test.ts` (YENİ: istek şekil doğrulayıcısı importsuz modül `document-pdf/sekil.ts` — `manage-child-riza-kapisi.test.ts` kalıbı)

- [ ] C-A1 `_shared/pdf-yazici.ts`: Arayüzler'deki API; `lottery-report/index.ts` `:200-250`, `:252-412`, `:610-646` bu modüle taşınır; `lottery-report`
      importlar; `deno check` ikisi 0; `apps/web/tests/functions/*lottery*`/`e2e kura-kabul` etkilenmez (Opus koşar).
- [ ] C-A2 `document-pdf/index.ts`: CORS, JWT, `userClient`/`serviceClient` (lottery-report `:1239/:1296` kalıbı), `assertRate` (`generate`/`receipt`
      `document-pdf:<org>` 60/3600; `sign-view` `document-pdf-view:<user>` 300/3600), eylem yönlendirme; `generate`: `sekil.ts` doğrulaması →
      `userClient.rpc('get_registration_form_data', {p: {organization_id, form, child_ids: [child_id]}})` (RPC hataları → `yetkisiz`/`abonelik_yok`/
      `gecersiz_girdi` eşlemesi) → `belgeler.ts` `cizEk1/cizObf/cizSozlesme(yazici, veri, ekMaddeler)` → bytes → `serviceClient.storage.from('documents')
      .upload('${org}/children/${child}/uretilen/${form}/${uuid}.pdf', bytes, {contentType: 'application/pdf'})` → aynı (child, tur) eski satır varsa
      `purge_queue`'ya `insert` (service) + satır `delete` → `generated_documents` insert (`created_by = user.id`, `surum`) → `audit_log` insert
      `document.generated` {tur, byte_size} (actor user) → `userClient.rpc('log_communication', …)` (`'kayit_belgesi'`, `'pdf'`, başlık/hedef
      web ile aynı metin — `metin.ts`) → sözleşmede `userClient.rpc('log_pii_view', {p_org, p_entity_type: 'guardian', p_entity_id, p_field:
      'national_id'})` TCKN'si dönen her veli için (web `logGuardianTcknView` ile aynı alan adı — Sonnet `documents/api.ts:524` / `registration-forms/
      api.ts:273`ten kopyalar) → `200 {data: {id, byte_size}}`. `sign-view`: `userClient.from('generated_documents').select('file_path').eq('id', id)
      .eq('organization_id', org).maybeSingle()` (RLS) → yoksa 404 → `serviceClient.storage.from('documents').createSignedUrl(path, 60)`.
      `receipt` eylemi Sonnet-B'nin `makbuz.ts`ini çağırır (arayüz: `cizMakbuz(yazici, veri: MakbuzVerisi): Promise<void>` + `MakbuzVerisi` tipi
      `makbuz.ts`te export) — akış `generate` ile aynı, RPC `get_receipt_data`, tekillik `payment_id` (mevcut satır → `{mevcut: true}`).
- [ ] C-A3 `belgeler.ts`: web bileşenlerinin alan sırası (F7 dosyaları okunur); sağlık bölümü yalnız `saglik_riza_durumu === 'gecerli'`; EK-2:
      madde 1 değişkenleri + "Ödeme planı" tablosu (`ucret.plan/duzeltmeler/taksitler/toplam`) + maddeler 2-19 (`sozlesme-metin.ts` ikizi —
      Sonnet-B yazar, Sonnet-A import eder) + `contract_terms` ek maddeleri (`veri.sozlesme_ozel_hususlar`) + imza satırları.
- [ ] C-A4 Kanıt: `deno check` üç dosya; `sekil.test.ts` (NEGATİF: bilinmeyen `form`, eksik `child_id`, `action` yok → red); yerel curl (edge runtime
      restart sonrası): JWT'siz 401; şekil 400; kurucu JWT ile `generate` 200 + `byte_size > 1024` + `%PDF` (Opus yeniden üretir).

### Sonnet-B (yalnız): `supabase/migrations/20260924160000_g89_uretilen_belgeler.sql` · `supabase/tests/database/132_g89_uretilen_belgeler.sql` · `supabase/tests/database/91_g39_denetim_kullanim.sql` (35 → 36) · `supabase/functions/document-pdf/sozlesme-metin.ts` (YENİ, importsuz) · `supabase/functions/document-pdf/metin.ts` (YENİ, importsuz) · `supabase/functions/document-pdf/makbuz.ts` (YENİ) · `supabase/functions/document-pdf/sekil.ts` (YENİ, importsuz) · `packages/shared/src/audit-actions.ts` (`document.generated`) · `apps/web/src/features/audit/etiketler.ts` · `apps/web/tests/shared/platform-audit-actions.test.ts` (`20260924160000`, 36) · `apps/web/tests/functions/document-pdf-metin-paritesi.test.ts` (YENİ)

- [ ] C-B1 Migration B: rollback; `generated_documents` (K6) + CHECK + index'ler + `unique (payment_id)`; RLS + kapılar; `grant select … to
      authenticated`; policies `generated_documents_staff_select` = `role_can(coalesce(current_role(organization_id),''), 'org.admin') or (tur =
      'tahsilat-makbuzu' and role_can(coalesce(current_role(organization_id),''), 'fees.manage'))`, `_teacher_select` = F1 öğretmen ifadesi `and tur
      <> 'tahsilat-makbuzu'`, `_guardian_select` = `child_id in (select current_guardian_child_ids())`; `get_receipt_data` (Arayüzler; üç kapı
      `record_payment` gövdesi; kalemsiz fatura → örtük kalem; `alan_kisi` = `profiles.full_name` coalesce ''); imha: F4 listesindeki HER siteye
      `generated_documents` dalı (`select gd.organization_id, 'documents', gd.file_path from generated_documents gd where gd.child_id = any(v_ids)`);
      katalog 36; üçlü revoke + grant.
- [ ] C-B2 pgTAP 132: tablo/CHECK/unique ×5; RLS + kapılar; kurucu görür, muhasebe yalnız makbuz görür (NEGATİF: sözleşme satırı YOK), öğretmen kendi
      sınıfının belgesini görür, makbuzu görmez, başka sınıfı görmez; veli kendi çocuğununkini görür, başka çocuk/org görmez; `authenticated`
      insert/update/delete → RLS reddi (`throws_ok`); `get_receipt_data`: OK şekli + `kalan` (5.000 − 2.000 = 3.000), org dışı `payment_id` →
      `gecersiz_girdi`, öğretmen → `yetkisiz`, özellik kapalı → `ozellik_yok`; imha: `purge_departed_children` sonrası `purge_queue`'da
      `documents` + yol satırı VAR; ACL; katalog 36.
- [ ] C-B3 `sozlesme-metin.ts` ikizi (19 madde metni + `SOZLESME_SURUM` + `sozlesmeMaddeleri` eşleniği — web `sozlesme-metin.ts` + `messages.ts`ten
      BİREBİR; importsuz), `metin.ts` (EK-1/ÖBF/sözleşme alan etiketleri, `FEE_STATUS_LABEL`/`PAYMENT_METHOD_LABEL` ikizleri, `SURUMLER`, log
      başlık/hedef metinleri, makbuz etiketleri, dipnot), `sekil.ts` (`istekAyristir(body): {action, …} | {hata}`), `makbuz.ts` (`MakbuzVerisi`,
      `cizMakbuz` — başlık + logo, makbuz no `MKB-<YYYYMMDD>-<id8>`, tablo, kalan, imza, dipnot). Parite bekçisi: web sabitleriyle `toEqual`
      (`hukuki-surum.test.ts` kalıbı; import yolu `../../../../supabase/functions/document-pdf/metin`).
- [ ] C-B4 Kanıt: db reset + test db (132 + 91 + 95); `deno check` (makbuz.ts `_shared/pdf-yazici.ts`e bağlı — Sonnet-A'nın modülü diskte
      olmayabilir: `engeller`e yaz, Opus kapıda koşar); vitest parite + katalog testleri; tsc.

**Opus kapısı C:** db reset + test db; deno check (5 dosya); tsc/eslint; vitest (`tests/functions`, `tests/shared`, `audit-katalog-dokuman-paritesi`
— Fable §7.2c dizesine `· document.generated` ekler); build; edge runtime restart → curl kanıtları (401/400/200 `%PDF`; `sign-view` 200 url →
GET 200 `application/pdf`; veli JWT ile başka çocuğun `sign-view` → 404) + e2e `kura-kabul` (lottery-report refactor) + `temel-akis`; mutasyon (a)
`_guardian_select` policy'yi `true` → 132 NEGATİF kırmızı; (b) imha dalını kaldır → 132 purge kırmızı; (c) `metin.ts`te bir etiketi değiştir →
parite kırmızı; (d) `sekil.ts` `form` doğrulamasını kaldır → sekil testi kırmızı.

---

## Dalga D — PDF UI + veli portalı + makbuz

### Sonnet-A (yalnız): `apps/web/src/features/documents/api.ts` · `apps/web/src/features/documents/components/uretilen-belgeler.tsx` (YENİ) · `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx` · `apps/web/src/features/documents/messages.ts` · `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx` (yalnız "PDF üret ve kaydet" düğmesi + durum) · `apps/web/src/features/registration-forms/messages.ts` · `apps/web/src/routes/dev/showcase/kayit-formu-section.tsx` · testler `apps/web/tests/features/documents/uretilen-belgeler.test.tsx` (YENİ) · `apps/web/tests/features/documents/cocuk-evrak-karti.test.tsx` · `apps/web/tests/features/registration-forms/kayit-formu-modal.test.tsx` · `apps/web/tests/features/documents-api.test.ts`

- [ ] D-A1 `documents/api.ts`: Arayüzler'deki dört fonksiyon (`supabase.functions.invoke('document-pdf', …)`; `fetchGeneratedDocuments` PostgREST
      `generated_documents` select + `profiles(full_name)` ya da `created_by` → ad çözümü `resolveMissingChildNames` benzeri hafif sorgu; `order
      created_at desc limit 20`), `documentKeys.generated`.
- [ ] D-A2 `UretilenBelgeler({orgId, childId, mod: 'personel' | 'veli'})`: tür etiketi (`URETILEN_BELGE_ETIKET`, accent pill), tarih, üreten (veli
      modunda GİZLİ), boyut, "İndir" (sign-view → `window.open`/`<a>` `download` — `signReceiptView` kalıbı); 4 durum; boş: "Henüz üretilen belge yok".
      `CocukEvrakKarti` altında (`canManage`), invalidasyon `documentKeys.generated`.
- [ ] D-A3 `kayit-formu-modal.tsx`: Yazdır'ın yanında "PDF üret ve kaydet" (tekil formda; `sozlesmeYetkisi` ve mevcut yazdırma kapılarıyla AYNI
      koşul) → `generateDocumentPdf` → toast + "İndir" eylemi (`sign-view`); yükleniyor/hata durumları; yazdırma akışı DEĞİŞMEZ.
- [ ] D-A4 Showcase + testler (NEGATİF: veli modunda üreten adı yok ve üretme düğmesi yok; `generateDocumentPdf` hatasında toast; modalda toplu
      baskıda düğme YOK). Kanıt: vitest hedefli + tsc.

### Sonnet-B (yalnız): `apps/web/src/routes/children/detail.tsx` (yalnız Aidat sekmesi "Son tahsilatlar" satırına makbuz düğmesi) · `apps/web/src/features/fees/components/payment-sheet.tsx` (başarı toast eylemi) · `apps/web/src/features/fees/components/makbuz-dugmesi.tsx` (YENİ) · `apps/web/src/features/fees/messages.ts` · `apps/web/src/routes/portal/parent/evraklar.tsx` · `apps/web/src/features/parent-portal/messages.ts` · `apps/web/e2e/aidat-kalemler.spec.ts` (makbuz adımı) · `apps/web/e2e/kayit-belgesi-pdf.spec.ts` (YENİ) · testler `apps/web/tests/features/fees/makbuz-dugmesi.test.tsx` (YENİ) · `apps/web/tests/routes/children-detail.test.tsx` · `apps/web/tests/routes/portal-evraklar.test.tsx` (varsa; yoksa YENİ) · `apps/web/tests/features/fees/payment-sheet.test.tsx`

- [ ] D-B1 `MakbuzDugmesi({orgId, paymentId, childId})`: `generateReceiptPdf` → `mevcut` ise doğrudan `sign-view`; toast + İndir; `documentKeys.generated`
      invalidasyonu. Aidat sekmesi "Son tahsilatlar" satırında (`feeYetkili`); `PaymentSheet` başarı toast'ında eylem (dönen `payment_id`
      gerekir — `record_payment` dönüşü `status`; EF `record-payment` `data`yı `{status, payment_id}` olarak döndürmüyorsa Sonnet-B `engeller`e
      yazar ve toast eylemi Dalga D'de ATLANIR, yalnız Aidat sekmesi düğmesi kalır).
- [ ] D-B2 `routes/portal/parent/evraklar.tsx`: `VeliEvrakListesi` altına `UretilenBelgeler mod="veli"` (Sonnet-A bileşeni; import arayüzü Opus
      kartında). `parent-portal/messages.ts` başlık.
- [ ] D-B3 e2e: `aidat-kalemler.spec.ts` + tahsilat 2.000 (PaymentSheet) → Aidat sekmesi "Makbuz PDF" → İndir bağlantısı → `page.request.get(url)`
      200 + gövde `%PDF` → DB `generated_documents` `tur='tahsilat-makbuzu'` 1 satır; `kayit-belgesi-pdf.spec.ts`: kurucu → çocuk (veli e-postalı)
      → `/children/:id?sekme=evrak` → "Formu hazırla" (sözleşme) → "PDF üret ve kaydet" → "Üretilen belgeler" satırı → veli daveti kabul
      (`davetTokenGetir` + `/invite/<token>`) → `/portal/parent/evraklar` "Üretilen belgeler" → İndir → 200 `%PDF`; NEGATİF: ikinci okulun
      velisi (ayrı `yeniOkulKur`) aynı sayfada "Henüz üretilen belge yok".
- [ ] D-B4 Testler (makbuz düğmesi: `mevcut` → EF `receipt` sonra `sign-view`; hata toast; evraklar sayfası bölüm render). Kanıt: vitest + tsc.

**Opus kapısı D:** tsc/eslint; vitest; build; edge runtime restart; e2e `aidat-kalemler` + `kayit-belgesi-pdf` + `veli-portal` + `muhasebe`
(taze build); mutasyon (a) `UretilenBelgeler` veli modunda üreten adını göster → test kırmızı; (b) `_guardian_select` (Dalga C) → e2e NEGATİF
kırmızı (Opus 132 ile kanıtlar, e2e'yi tekrar koşmaz); (c) makbuz düğmesinde `mevcut` dalını kaldır → test kırmızı.

---

## Fable kapıları ve kapanış

- Her dalga: `db reset` → `test db` → `deno check` → build/lint/bundle → tam vitest → edge runtime restart → TÜM e2e (`npx playwright test
  --config=e2e/playwright.config.ts`); commit'ler sahip başına (`feat(g89): Dalga X Sonnet-Y — …`).
- Docs kapanışı: rapor `docs/audit/89-aidat-kalemler-sunucu-pdf.md`; teknik-mimari (§7.2a REVİZYON notu: `fee_adjustments`/`invoice_items`/
  `generated_documents`; yeni `### 7.2ac G89 …` alt bölümü; §7.2c katalog dizesi +4; §11.1 ekran 25 + çocuk detayı + veli evrak satırları; §19
  satırı); CLAUDE.md damgası `20260924160000`; KVKK envanteri üç tablo; envanter Rev. 2 C9 ✅ + G89 satırı; bu plana kapanış notu; hafıza.

## Kapanış (Fable)

> **G89 KAPANDI 2026-09-23** — koşular A `wf_6a7dde56` 7 ajan ≈ 1,63 M / 60 dk, kabul tur 1 · B `wf_88b48721` 10 ajan ≈ 1,91 M / 67 dk, YÜKSELTİLDİ (3 ret) → B-1 · B-1 `wf_8452a262` 4 ajan ≈ 0,47 M / 19 dk, kabul tur 0 · C `wf_7be6afb4` 7 ajan ≈ 1,69 M / 74 dk, kabul tur 1 · D `wf_7e52bc03` 4 ajan ≈ 1,03 M / 51 dk, kabul tur 0; commit'ler `f1748b4c`/`953b9faf` (A) · `f6eae037`/`1880c761` (B, B-1 dahil) · `2bc0e37d`/`75f6fb9c` (C) · `5d8f76f4`/`1b2ea17d` (D); rapor `docs/audit/89-aidat-kalemler-sunucu-pdf.md`. Dalga B üç ret sonrası yükseltildi (e2e locator ping-pong) → B-1 Sonnet-B kendi spec'ini koşarak kabul.
