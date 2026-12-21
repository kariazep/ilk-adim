# G89 — Aidat İndirim/Ek Kalem Modeli · Sunucu PDF (G46b) · Tahsilat Makbuzu (Envanter Rev. 2 C9) — Tasarım Spec'i

**Tarih:** 2026-09-23 · **Yol:** brainstorming **architectural** (3 yeni tablo; 2 migration; 1 yeni Edge Function + paylaşılan PDF
yazıcısı; veli portalına indirme yüzeyi) · **Kaynak:** envanter Rev. 2 C9 kalanı — G46 spec §12 devirleri "G46b sunucu PDF"
(K-G46-1 ikinci katman) ve "aidat indirim/ek ücret modeli" (K-G46-3), rapor 60 §5. **Kullanıcı kararları (2026-09-23,
AskUserQuestion):** indirim/ek kalem = **çocuk tanımları + fatura kalemleri** (`fee_adjustments` + `invoice_items`, iki tablo) ·
sunucu PDF kapsamı = **G46 üç belge + tahsilat makbuzu** · PDF **`documents` deposuna kaydedilir + evrak takibi + veli portalından
indirme** (yeni tablo `generated_documents`) · sözleşmedeki **elle alanlar kalkar** (yalnız "ek not" elle kalır). Dışarıda: veliye
e-posta (A1, Resend 🔒), toplu PDF, e-imza, şablon editörü (G46 §12).

---

## 0. Kararlar (K)

| # | Karar | Gerekçe |
|---|---|---|
| K1 | **`fee_adjustments` — çocuğa kalıcı tanım.** Kolonlar: `organization_id`, `id`, `child_id`, `tur` (`indirim` \| `ek_kalem`), `ad` (1–80), `hesap` (`yuzde` \| `tutar`), `deger` numeric(12,2) (>0; `yuzde` ise ≤ 100; `ek_kalem` yalnız `tutar`), `academic_year` text null (null = her yıl; `fee_plans.academic_year` biçimi), `is_active`, `note` (≤ 200), `created_by`, `created_at`, `updated_at`. Yazma yalnız DEFINER RPC (`save_fee_adjustment`, `delete_fee_adjustment`; üç kapı `yetkisiz`/`abonelik_yok`/`ozellik_yok` — `fees.manage`). Okuma RLS: `fees.manage` rolleri (invoices_select ifadesi AYNEN); veli GÖRMEZ (etkisini kalemde görür). | Her dönem yeniden girilmesin (kullanıcı kararı); tanım çocuğa bağlı, plana değil — plan değişse de kardeş indirimi kalır. |
| K2 | **`invoice_items` — faturanın kalemleri.** Kolonlar: `organization_id`, `id`, `invoice_id` (cascade), `sira` smallint, `tur` (`aidat` \| `indirim` \| `ek_kalem`), `ad`, `tutar` numeric(12,2) ≥ 0 (indirim POZİTİF saklanır, işaret `tur`dan), `fee_adjustment_id` null (set null), `created_at`; `unique (invoice_id, sira)`. **Değişmez:** `invoices.amount = Σaidat + Σek_kalem − Σindirim` (RPC hesaplar; pgTAP kilitler). **Eski faturalar** (kalemsiz) = tek örtük `aidat` kalemi (`ad` = plan adı, `tutar` = amount) — okuyucular istemcide türetir, migration geri doldurma YAPMAZ. RLS: `invoices_select` + `invoices_guardian_select` ifadeleri bağlı fatura üzerinden AYNEN (veli kendi çocuğunun kalemlerini görür); `kisit_kapisi` bağlı faturanın `restricted_at is null`. | Fatura tutarı bugün plan tutarının kopyası (immutability); kalemler tutarın nasıl oluştuğunu saklar, `record_payment`/`invoice_status_recompute`/`mark_overdue_invoices`/`cancel_invoice` DOKUNULMAZ. |
| K3 | **`generate_invoices` `create or replace` (aynı imza `(p jsonb)`):** çocuk başına taban = `plan.amount` (kalem `aidat`, ad = plan adı) → aktif `fee_adjustments` (`is_active` ve `academic_year is null or = plan.academic_year`) sırayla `ek_kalem` (tutar) ve `indirim` (`tutar` ya da `yuzde` — **yüzde yalnız aidat tabanına**, ek kalemlere DEĞİL; kuruşa `round(…, 2)`) → toplam. Toplam < 0 → `tutar_negatif` (hiçbir fatura yazılmaz — hepsi-ya-hiç). **`dry_run: true`** → yazmaz, denetim yazmaz; döner `{dry_run: true, satirlar: [{child_id, taban, kalemler: [{tur, ad, tutar}], toplam, mevcut: bool}]}` (`mevcut` = idempotent atlanacak). Yazma yolu: fatura + kalemler tek işlemde; dönüş `{created, skipped}` AYNEN. `import_children` içindeki iç çağrı DEĞİŞMEZ (yeni çocukta tanım yok → tek aidat kalemi). | Üretim diyaloğunda çocuk başına önizleme (G64/G88 dry_run kalıbı); hesap tek yerde (SQL), istemci hesaplamaz. |
| K4 | **`update_invoice_items(p jsonb)`** — DEFINER; yalnız `status = 'pending'` ve ödemesiz fatura (`iptal_edilemez` kuralının ikizi: `duzenlenemez`); gelen `kalemler` listesini (≥ 1 `aidat` kalemi zorunlu, ≤ 20 kalem) tümüyle değiştirir, `amount` yeniden hesaplanır (0 < amount ≤ 1.000.000; aksi `gecersiz_girdi`/`tutar_negatif`); denetim `invoice.items_updated` {invoice_id, eski_tutar, yeni_tutar, kalem_adedi}. | Elle düzeltme ("bu ay servis yok") tanım oluşturmadan; ödemeli faturada tutar oynatılmaz. |
| K5 | **`get_registration_form_data` `create or replace`** — `ucret` nesnesine `duzeltmeler: [{tur, ad, hesap, deger}]` (çocuğun aktif tanımları, yıl penceresine uyan) eklenir; taksit tutarları zaten net. Sözleşmedeki "Ödeme planı" tablosu: plan satırı → "İndirimler / ek kalemler" satırları (ad · `%10` ya da `₺500`) → taksitler → toplam. **Elle alanlar kalkar:** `SozlesmeElleAlanlar` yalnız `ekNot` (yazdırma anı, kaydedilmez; boşsa satır basılmaz); modal formu tek alana iner. | K-G46-3 kapanır; iki kaynak (elle + model) tutarsızlığı yok (kullanıcı kararı). |
| K6 | **`generated_documents` — üretilen PDF kaydı.** Kolonlar: `organization_id`, `id`, `child_id` (cascade), `tur` (`acil-durum-formu` \| `ogrenci-bilgi-formu` \| `veli-sozlesmesi` \| `tahsilat-makbuzu`), `payment_id` null (cascade; `check ((tur = 'tahsilat-makbuzu') = (payment_id is not null))`), `file_path`, `surum` (sözleşme/şablon sürümü), `byte_size` int, `created_by`, `created_at`. **Tekillik:** `(child_id, tur)` için belge türlerinde yeniden üretim önceki satırı SİLER ve eski dosyayı `purge_queue`'ya yazar (KVKK minimizasyon); makbuzda `unique (payment_id)` — ikinci istek mevcut satırı döner. RLS: okuma personel (`child_documents_staff_select` + `_teacher_select` ifadeleri AYNEN) + veli kendi çocuğu (`current_guardian_child_ids()`); istemci yazamaz (yalnız EF service-role). `mfa_aal2_kapisi` + `destek_yazma_bekci` + 95_g40 listesi. | G45 evrak durum makinesine dokunmaz (kullanıcı kararı); veli indirme yüzeyi RLS'e dayanır, yol ayrıştırmasına değil. |
| K7 | **Yeni EF `document-pdf`** (POST, JWT zorunlu): `generate {organization_id, child_id, form}` → `userClient.rpc('get_registration_form_data', {p: {organization_id, form, child_ids: [child_id]}})` (rol/abonelik/roster/rıza kapıları RPC'de) → pdf-lib ile A4 PDF → `documents` deposu `${org}/children/${child}/uretilen/${form}/${uuid}.pdf` (service client) → `generated_documents` satırı + denetim `document.generated` {tur, byte_size} + yazdırmayla aynı `kayit_belgesi` iletişim logu; sözleşmede ek olarak `log_pii_view` (TCKN — G46 E4 ile aynı). `receipt {organization_id, payment_id}` → yeni DEFINER `get_receipt_data(p jsonb)` (üç kapı `fees.manage`; okul ad/adres/telefon/logo yolu, çocuk, sınıf, fatura [plan, vade, tutar, kalemler], ödeme [tutar, tarih, yöntem, alan kişi adı, not], ödeme SONRASI kalan) → makbuz PDF → `tahsilat-makbuzu` satırı (idempotent). `sign-view {organization_id, id}` → `userClient` ile satır (RLS) → service `createSignedUrl(path, 60)`. Rate limit: `generate`/`receipt` 60/saat/org, `sign-view` 300/saat/kullanıcı (`assertRate`). Toplu üretim YOK (v1.1). | K-G46-1 ikinci katman "pdf-lib EF aynı RPC'yi tüketir"; veri Supabase sınırında kalır (KVKK m.6); `lottery-report` emsali. |
| K8 | **Paylaşılan PDF yazıcısı `_shared/pdf-yazici.ts`:** `lottery-report/index.ts`teki `pdfKitYukle` + `ReportWriter` (`text`/`heading`/`image`/`spacer`/`signatureLine`/`finishWithPageNumbers`) + `tryEmbedLogo` modüle çıkarılır; **`lottery-report` bu modülü import eder** (davranış birebir; `kura-kabul` e2e + mevcut vitest kapı). `document-pdf` aynı modülü kullanır; eklenen yardımcılar: `table(rows)` (basit ızgara), `keyValue(label, value)`, `paragraph(text)` (kelime kaydırma). Inter alt kümesi `_shared/inter-base64.ts` (G65 K9-b özellik tablosuz 27 KB) AYNEN. | DRY; iki EF'te iki yazıcı sürüklenmesin. |
| K9 | **Metin ikizleri (Deno/Vite sınırı):** EF `packages/shared`/`apps/web`den import EDEMEZ (mevcut kural — "mantıksal ikiz + parite bekçisi"). `document-pdf/sozlesme-metin.ts` (EK-2 19 madde + `SOZLESME_SURUM`, importsuz) ve `document-pdf/metin.ts` (alan etiketleri, yöntem/durum etiketleri, importsuz) → vitest parite bekçileri `apps/web/tests/functions/document-pdf-metin-paritesi.test.ts` (web `registration-forms/sozlesme-metin.ts` ve `messages.ts` ile birebir; `hukuki-surum.test.ts` kalıbı). | Tarayıcı yazdırması ile PDF aynı resmî metni üretir; sapma testte kırılır. |
| K10 | **PDF sayfa içerikleri** web bileşenlerinin alan sırasını izler: EK-1 (`ek1-form.tsx`), ÖBF (`ogrenci-bilgi-formu.tsx` — sağlık yalnız `saglik_riza_durumu = 'gecerli'`; `bayat`/`yok`ta "Sağlık bilgisi: rıza yok/bayat" satırı), EK-2 (`veli-sozlesmesi.tsx` — madde 1 değişkenleri, "Ödeme planı" tablosu K5, maddeler 2-19, okul ek maddeleri `contract_terms` aktif sürümü, imza satırları). Makbuz: başlık (okul + logo), makbuz no `MKB-<paid_at YYYYMMDD>-<payment id ilk 8>`, çocuk/sınıf, fatura (plan, vade, tutar), ödeme (tutar, tarih, yöntem etiketi, alan kişi), ödeme sonrası kalan, not, "Bu makbuz sistemden üretilmiştir; ıslak imza gerektirmez" dipnotu (hukuki kazanım iddiası YOK — K-G46-1). | Yazdırma ile PDF görsel eş; makbuz muhasebe için okunur. |
| K11 | **Web yüzeyleri:** (a) çocuk detayı → Aidat sekmesi → "İndirim / ek kalemler" kartı (liste + Ekle/Düzenle/Sil; `FeeAdjustmentDialog`); (b) fatura üretme diyaloğu → 3. adım "Önizleme" (dry_run tablosu: çocuk · taban · indirim · ek · toplam · mevcut/negatif uyarısı; negatif satır varsa "Üret" kilitli); (c) `/fees` satırında kalemli fatura için accent pill "Kalemli" + satır eylemi "Kalemleri düzenle" (yalnız pending + ödemesiz; `InvoiceItemsDialog`); (d) çocuk Aidat sekmesi ve veli portalı `aidat-karti` fatura satırında kalem listesi (>1 kalem); (e) kayıt formu modalı → "PDF üret ve kaydet" düğmesi (Yazdır'ın yanında; tekil formda; toplu baskıda YOK) → başarıda toast + "İndir"; (f) çocuk detayı Evrak sekmesi → `CocukEvrakKarti` altına "Üretilen belgeler" (`UretilenBelgeler`: tür etiketi · tarih · üreten · İndir; makbuzlar dahil); (g) veli portalı `/portal/parent/evraklar` → `VeliEvrakListesi` altına "Üretilen belgeler" (İndir — sign-view); (h) çocuk Aidat sekmesi "Son tahsilatlar" satırı ve `PaymentSheet` başarı toast'ı → "Makbuz PDF" (receipt → İndir). Tümü `components/ui/`, metinler messages.ts, 4 durum, showcase. | Kullanıcı kararları (b)/(e)/(g); muhasebe rolü (accounting) makbuz üretir. |
| K12 | **Denetim kataloğu** +4: `fee_adjustment.saved`, `fee_adjustment.deleted`, `invoice.items_updated`, `document.generated` → 32 → **36**; dört bekçi (`audit-actions.ts` iki dizi, pgTAP 91/94 kardinalite, `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI`, teknik-mimari §7.2c dizesi) + `features/audit/etiketler.ts`. **KVKK envanteri** (docs/audit/08) üç tabloya satır; `generated_documents` içerik sınıfı: EK-2 (TCKN) ve ÖBF (sağlık — yalnız rızayla) → "özel nitelikli" not; saklama = çocuk imhasıyla (`purge_departed_children` ve veli silme akışı `generated_documents` yollarını `purge_queue`'ya ekler — `create or replace`, pgTAP). | Mevcut bekçi zinciri; KVKK m.6/m.7. |
| K13 | **Damgalar / numaralar:** migration A `20260924150000_g89_aidat_kalemler.sql` (K1–K5 + katalog +3 [`fee_adjustment.*`, `invoice.items_updated`]), migration B `20260924160000_g89_uretilen_belgeler.sql` (K6, `get_receipt_data`, purge ekleri, katalog +1 [`document.generated`]); pgTAP `131_g89_aidat_kalemler.sql`, `132_g89_uretilen_belgeler.sql`; 95_g40 tablo listesi +3 (kolon-maskesiz "tablo-seviyesi SELECT'i olmayan" sayımı GÜNCELLENİR). CLAUDE.md damgası `20260924160000`. | Damga kuralı (dizindeki son > `20260924140000`). |
| K14 | **Kapsam dışı:** veliye e-posta (A1) · toplu PDF (v1.1) · e-imza · şablon editörü · fatura PDF'i (kalemli fatura görüntüsü — istek gelirse) · indirim kampanyaları/otomatik kardeş algılama (tanım elle) · geçmiş faturalara geri doldurma · makbuz seri/sıra numarası (resmî belge değil) · veli portalında tanım görünürlüğü. | YAGNI; hukuki kazanım iddiası yok. |

## 1. Veri ve SQL

### 1.1 Migration A — `20260924150000_g89_aidat_kalemler.sql`

- Rollback yorumu başta (drop `invoice_items`, `fee_adjustments`; `generate_invoices`/`get_registration_form_data` önceki gövdeleri ilgili
  migration'lardan; `update_invoice_items`, `save_fee_adjustment`, `delete_fee_adjustment` drop; `admin_audit_actions()` 35 → 32).
- `fee_adjustments` (K1) — `create table` + CHECK'ler + index `(organization_id, child_id)`; RLS AÇIK; `mfa_aal2_kapisi`
  (20260924110000 kalıbı) + `destek_yazma_bekci` trigger; `grant select on public.fee_adjustments to authenticated` (G40 modeli — RLS
  daraltır); policy `fee_adjustments_select` = `invoices_select` ifadesi (fees.manage → owner/admin/accounting; `merkez_policyler_a.sql`
  kalıbı `role_can`); yazma policy YOK (DEFINER).
- `invoice_items` (K2) — `create table`; index `(organization_id, invoice_id)`; RLS; `mfa_aal2_kapisi` + trigger; `grant select … to
  authenticated`; `invoice_items_select` (bağlı fatura `invoices_select` ifadesiyle), `invoice_items_guardian_select`
  (`invoices_guardian_select` ifadesiyle), `invoice_items_kisit_kapisi` RESTRICTIVE (bağlı faturanın `restricted_at is null`, service_role hariç
  — `invoices_kisit_kapisi` ikizi).
- `generate_invoices(p jsonb)` `create or replace` (K3) — mevcut gövde + `dry_run` + kalem hesabı; `tutar_negatif` istisnası; yazmada
  `insert into invoice_items … (sira 1.. )`; `unique_violation` → skipped davranışı AYNEN; `audit_log` `invoice.generated` diff'ine
  `kalemli: true`. **`not in (select` YASAK** (coalesce fail-closed).
- `update_invoice_items(p jsonb)` (K4) — DEFINER, üç kapı, `for update` fatura kilidi, `duzenlenemez` (status ≠ pending ya da ödeme var),
  kalem şeması doğrulaması (`jsonb_typeof` + coalesce fail-closed; `tur`/`ad`/`tutar` sınırları), sil-yaz, `amount` güncelle, denetim.
- `save_fee_adjustment(p jsonb)` / `delete_fee_adjustment(p jsonb)` (K1) — DEFINER, üç kapı, çocuk org kontrolü (`deleted_at is null`),
  sınırlar; denetim `fee_adjustment.saved` {child_id, tur, hesap, deger, academic_year} / `fee_adjustment.deleted` {child_id, tur}.
- `get_registration_form_data(p jsonb)` `create or replace` (K5) — `ucret.duzeltmeler`.
- `admin_audit_actions()` 32 → 35 (üç eylem).
- Tüm yeni fonksiyonlar: üçlü revoke + `grant execute … to authenticated`.

### 1.2 Migration B — `20260924160000_g89_uretilen_belgeler.sql`

- Rollback yorumu; `generated_documents` (K6) + index'ler (`(organization_id, child_id, created_at desc)`, `unique (payment_id)`); RLS;
  `mfa_aal2_kapisi` + trigger; `grant select … to authenticated`; policy `generated_documents_staff_select`, `_teacher_select`,
  `_guardian_select`; yazma policy YOK (service_role).
- `get_receipt_data(p jsonb)` DEFINER (K7) — üç kapı `fees.manage`; `payment_id` org içi; dönüş jsonb (okul: `organizations.name/address/
  phone/logo_url`; çocuk ad/sınıf; fatura + kalemler [kalemsizse örtük tek kalem]; ödeme; `alan_kisi` = `profiles.full_name`; `kalan` =
  amount − Σpayments).
- `purge_departed_children` ve veli silme imha akışı (`20260820110000:151`, `20260821100000:168` kalıbı) `create or replace`: `generated_documents`
  yolları `purge_queue`'ya (`bucket 'documents'`), satırlar cascade ile gider — pgTAP: imhada kuyrukta yol var.
- `admin_audit_actions()` 35 → 36 (`document.generated`); üçlü revoke + grant.

### 1.3 pgTAP

- `131_g89_aidat_kalemler.sql` — tablo/kolon/CHECK; RLS açık + `mfa_aal2_kapisi` + trigger var; org izolasyonu (NEGATİF: başka org'un
  tanımı/kalemi görünmez); veli tanımı göremez, kendi çocuğunun kalemini görür, başka çocuğunkini görmez; `save_fee_adjustment` üç kapı +
  sınırlar (`yuzde` > 100 red, `ek_kalem` + `yuzde` red); `generate_invoices`: taban 5.000 + ek 500 − %10 (500) = 5.000; yüzde ek kaleme
  UYGULANMAZ (NEGATİF); indirim > taban → `tutar_negatif`, hiçbir fatura yazılmadı; `dry_run` yazmaz/denetim yazmaz, `mevcut` doğru;
  `academic_year` uyuşmayan tanım uygulanmaz; kalemsiz eski fatura ödeme/durum akışı değişmedi; `update_invoice_items`: pending+ödemesiz
  OK, ödemeli → `duzenlenemez`, `aidat` kalemsiz → `gecersiz_girdi`, `amount` yeniden hesaplandı; `get_registration_form_data`
  `ucret.duzeltmeler`; ACL (üçlü revoke). Plan ≈ 45.
- `132_g89_uretilen_belgeler.sql` — tablo/CHECK/unique; RLS + kapılar; personel/öğretmen(kendi sınıfı)/veli(kendi çocuğu) okur, başka org/
  çocuk okumaz (NEGATİF); authenticated insert/update/delete YOK; `get_receipt_data` üç kapı + org dışı `payment_id` → `gecersiz_girdi` +
  `kalan` doğru; imha → `purge_queue` satırı; ACL. Plan ≈ 26.
- Güncellenen: `95_g40_grant_paritesi.sql` tablo listesi (+3; sayım metni), `91`/`94` kardinalite 36, `129`/`13_fee_rpc` etkilenirse
  (generate_invoices dönüşü AYNEN olduğundan beklenen etki yok — Opus koşar).

## 2. Edge Functions

- **`_shared/pdf-yazici.ts` (K8):** `export async function pdfYaziciYukle()` (pdf-lib + fontkit + Inter, tembel; sabitler MARGIN 56, A4),
  `export class PdfYazici` (mevcut `ReportWriter` metotları + `table`, `keyValue`, `paragraph`), `export async function logoGom(...)`
  (`tryEmbedLogo`). `lottery-report/index.ts` bu modülü kullanır; kendi kopyaları SİLİNİR (davranış birebir — üretilen PDF'in sayfa sayısı ve
  metin içeriği mevcut e2e/vitest ile aynı; `deno check` 0).
- **`document-pdf/index.ts` (K7):** `corsUygula`, JWT, `resolveRole`/`destekKesmeKodu` (diğer EF'lerle aynı), `assertRate`, üç eylem;
  hata sözlüğü `hata-kodlari.ts` kalıbı (`yetkisiz`, `gecersiz_girdi`, `bulunamadi`, `ozellik_yok`, `abonelik_yok`, `riza_yok` [ÖBF sağlık
  rızası yoksa PDF yine üretilir — sağlık bölümü boş; hata değil], `rate_limit`). Şekil kontrolü fail-closed (G88 `manage-child` kalıbı).
  `document-pdf/belgeler.ts` (EK-1/ÖBF/EK-2 çizimi — saf, `PdfYazici` alır), `document-pdf/makbuz.ts`, `document-pdf/sozlesme-metin.ts`
  ve `document-pdf/metin.ts` (importsuz ikizler — K9).
- **`manage-fees/index.ts`:** yeni eylemler `save-adjustment`, `delete-adjustment`, `update-invoice-items` (ince: payload → RPC);
  `generate-invoices` payload'ına `dry_run` geçer.
- Deno kapısı: `npx -y deno@2.9.6 check supabase/functions/document-pdf/index.ts supabase/functions/lottery-report/index.ts
  supabase/functions/manage-fees/index.ts`.

## 3. Paylaşılan paket (`packages/shared`)

- `fees.ts`: `FEE_ADJUSTMENT_TURLERI`, `FEE_ADJUSTMENT_HESAP`, `feeAdjustmentSchema` (ad 1–80, deger > 0, yüzde ≤ 100, ek_kalem→tutar,
  academic_year `^\d{4}-\d{4}$` | null, note ≤ 200), `INVOICE_ITEM_TURLERI`, `invoiceItemsSchema` (1–20 kalem, ≥ 1 aidat), `generateInvoicesSchema`
  + `dryRun?: boolean`, `PAYMENT_METHOD_LABEL` (yoksa eklenir; makbuz + UI tek kaynak), `kalemToplam(kalemler)` saf yardımcı (RPC ile aynı
  kural; vitest), `ortukKalemler(row)` (kalemsiz fatura → tek aidat kalemi).
- `documents.ts`: `URETILEN_BELGE_TURLERI = [...KAYIT_FORMU_SLUGLARI, 'tahsilat-makbuzu']`, `URETILEN_BELGE_ETIKET` label map.
- `audit-actions.ts` iki diziye 4 eylem; `features/audit/etiketler.ts` Türkçe etiketler.

## 4. Web (apps/web)

- `features/fees/api.ts`: `fetchFeeAdjustments(orgId, childId)` (PostgREST, RLS), `saveFeeAdjustment`, `deleteFeeAdjustment`,
  `updateInvoiceItems` (EF), `generateInvoices(…, dryRun)` → `GenerateOnizleme | GenerateSonuc`; `fetchInvoicesPage` + `fetchChildFees`
  satırlarına `kalemler?: InvoiceItem[]` (tek sorguda `invoice_items(*)` iç-seçim); `feeKeys.adjustments(orgId, childId)`.
- Bileşenler: `fee-adjustment-dialog.tsx`, `fee-adjustments-karti.tsx`, `invoice-items-dialog.tsx`, `invoice-kalemler.tsx` (küçük liste),
  `generate-invoices-dialog.tsx` 3. adım önizleme tablosu; `payment-sheet.tsx` başarı toast'ı eylemi "Makbuz PDF"; `routes/fees/index.tsx`
  pill + eylem; `routes/children/detail.tsx` Aidat sekmesi kart + makbuz düğmesi (accounting dahil; `canManage` = `fees.manage`).
- `features/documents/api.ts`: `fetchGeneratedDocuments(orgId, childId)`, `generateDocumentPdf(orgId, childId, form)`, `generateReceiptPdf(orgId,
  paymentId)`, `signGeneratedDocumentView(orgId, id)` (EF `document-pdf`); `UretilenBelgeler` bileşeni (personel + veli varyantı `salt`);
  `kayit-formu-modal.tsx` "PDF üret ve kaydet"; `veli-sozlesmesi.tsx` ödeme tablosu K5; `registration-forms/api.ts` `KayitFormuUcret.duzeltmeler`;
  `routes/portal/parent/evraklar.tsx` bölüm; `parent-portal/aidat-karti.tsx` kalem listesi.
- Showcase: yeni dialoglar + `UretilenBelgeler` + önizleme tablosu; design-guard.

## 5. Güvenlik / KVKK

- Yazma yalnız DEFINER RPC ya da EF service-role (istemci INSERT policy'si yok); üç kapı her RPC'de; EF `generate` yetkiyi RPC'den alır
  (öğretmen yalnız kendi sınıfı — G46 E1 roster daraltması AYNEN).
- PDF içeriği: EK-2 TCKN → `pii.viewed`; ÖBF sağlık yalnız geçerli rızayla (RPC). Dosya `documents` deposunda; indirme yalnız 60 s imzalı URL,
  URL istemcide saklanmaz; veli erişimi RLS satır okumasına bağlı.
- Saklama: çocuk imhası/veli silme → `purge_queue`; yeniden üretim eski dosyayı kuyruğa atar. Loglarda dosya yolu YAZILMAZ (purge-storage kuralı).
- Rate limit ve boyut: PDF ≤ 2 MB beklenen (logo yeniden boyutlandırma `logoGom` mevcut kural); `byte_size` kaydedilir.

## 6. Testler

- **pgTAP** 131/132 (+ 95_g40, 91/94). **vitest:** shared şemalar + `kalemToplam`/`ortukKalemler` (NEGATİF: yüzde ek kaleme uygulanmaz),
  api mock'ları, dialog/kart testleri (4 durum; NEGATİF: ödemeli faturada "Kalemleri düzenle" yok; önizlemede negatif satır varken Üret
  kilitli; veli varyantında üretme düğmesi yok), sözleşme tablosu duzeltmeler satırları + elle alan yokluğu, metin parite bekçileri (K9),
  denetim katalog bekçileri, `platform-audit-actions` `DENETIM_MIGRATION_EKI` `20260924160000`, `e2e-import-zinciri-bekcisi`.
- **e2e:** `aidat-kalemler.spec.ts` (kurucu: çocuğa %10 indirim + 500 ek kalem tanımla → fatura üret önizleme toplam 5.000 → üret → `/fees`
  "Kalemli" pill → tahsilat → "Makbuz PDF" → İndir → imzalı URL `request.get` 200 + gövde `%PDF` → DB `generated_documents` 1 satır) ·
  `kayit-belgesi-pdf.spec.ts` (kurucu: kayıt formu modalı → "PDF üret ve kaydet" (sözleşme) → Evrak sekmesi "Üretilen belgeler" satır → veli
  portalı `/portal/parent/evraklar` "Üretilen belgeler" İndir → 200 `%PDF`; NEGATİF: başka okulun velisi satırı görmez). Edge runtime restart
  kapı öncesi (hafıza dersi); kapı sırası `db reset` → `test db` → e2e.

## 7. Dalgalar (fable-opus-sonnet; her dalga taze koşu; kabul ölçütleri plan'da)

| Dalga | Sonnet-A | Sonnet-B |
|---|---|---|
| A — Aidat SQL + sözleşme | Migration A (K1–K5) + pgTAP 131 + 95_g40/91/94 + `13_fee_rpc` etkisi | `@shared/fees`/`documents`/`audit-actions` + etiketler + `manage-fees` eylemleri + `fees/api.ts` + `registration-forms/api.ts` `duzeltmeler` + `veli-sozlesmesi.tsx` + modal elle alan kaldırma + testler + `manage-child`-tarzı şekil kontrolü |
| B — Aidat UI | `fee-adjustment-dialog` + `fee-adjustments-karti` + çocuk Aidat sekmesi + `aidat-karti` kalemler + showcase + testler | `generate-invoices-dialog` önizleme + `invoice-items-dialog` + `invoice-kalemler` + `/fees` pill/eylem + e2e `aidat-kalemler` (makbuz adımı Dalga D'de eklenir) + testler |
| C — PDF altyapı | `_shared/pdf-yazici.ts` çıkarımı + `lottery-report` refactor + `document-pdf/index.ts` + `belgeler.ts` (`generate`, `sign-view`) + deno | Migration B (K6, `get_receipt_data`, purge) + pgTAP 132 + `document-pdf/sozlesme-metin.ts` + `metin.ts` + `makbuz.ts` (`receipt`) + parite bekçileri + `platform-audit-actions` |
| D — PDF UI + veli | `documents/api.ts` EF çağrıları + `UretilenBelgeler` + kayıt formu modalı düğmesi + Evrak sekmesi + showcase + testler | Makbuz düğmeleri (Aidat sekmesi, `PaymentSheet`) + veli portalı evraklar bölümü + `aidat-kalemler` makbuz adımı + e2e `kayit-belgesi-pdf` + testler |

Fable kapıları her dalgada: `db reset` → `test db` → deno → build/lint/bundle → tam vitest → TÜM e2e (edge runtime restart). Docs: rapor 89,
teknik-mimari (§7.2a REVİZYON kalemler; §7.2 yeni alt bölüm G89; §11.1 ekran 25/43; §19), CLAUDE.md damgası, KVKK envanteri, envanter Rev. 2
C9 ✅, plan kapanışı.

## 8. Kabul ölçütleri (özet — plan'da görev başına)

1. Tanım + kalem + dry_run + `tutar_negatif` + `update_invoice_items` pgTAP'ta NEGATİF senaryolarla kilitli; `invoices.amount` değişmezi test.
2. Sözleşmede "Ödeme planı" tablosu modelden dolar; elle alan formu yalnız "ek not"; parite bekçileri yeşil.
3. `document-pdf` üç eylem çalışır (yerel edge runtime, curl kanıtı: 401 JWT'siz, 400 şekil, 200 PDF `byte_size` > 1 KB); `lottery-report`
   refactor sonrası `kura-kabul` e2e yeşil; deno 0.
4. Veli portalında yalnız kendi çocuğunun üretilen belgeleri (RLS pgTAP NEGATİF + e2e).
5. İmha kuyruğu `generated_documents` yollarını içerir (pgTAP).
6. Katalog 36; dört bekçi + KVKK envanteri + teknik-mimari; bundle ≤ 260 KB (PDF kütüphanesi web'e GİRMEZ).
