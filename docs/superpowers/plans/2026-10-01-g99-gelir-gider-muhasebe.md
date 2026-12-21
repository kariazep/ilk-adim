# G99 — Gelir-Gider Muhasebe Genişletmesi — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, koşu başına bir kart (§3–§7). Sonnet `npm run build`, `db reset`, `test db` ve e2e KOŞMAZ (tek istisna Koşu E'de yazılıdır); `npx tsc --noEmit` + hedefli `npx vitest run <dosya>` + `npx eslint <dosya>` + `npx -y deno@2.9.6 check <ef>`. Commit, doküman (`teknik-mimari.md`, CLAUDE.md damga notu, `docs/audit/`, hafıza) Fable'ındır — Sonnet dokunmaz. Her koşu kendi commit'iyle kapanır; sonraki koşu temiz çalışma ağacıyla başlar.

**Goal:** Gelir-Gider ekranını MEB tabanlı, okulun genişletebildiği bir kalem kataloğu; her kayda tek kanıt belgesi dosyası; düzenleme, kopyalama, dönem seçici, filtre/arama, Excel defteri, ödeme yöntemi ve karşı taraf alanlarıyla bir okul muhasebecisinin günlük defterine dönüştürmek.

**Architecture:** Grup listeleri kodda sabit kalır ve genişler; kalemler yeni `finance_items` tablosunda okul düzeyinde yaşar (sistem tohumu + okul-özel). `incomes`/`expenses` kalem, ödeme yöntemi, karşı taraf ve üç dosya kolonu kazanır; RPC'ler grubu kalemden türetir. Dosyalar politikasız `finance-documents` kovasında, yalnız yeni `manage-finance-documents` Edge Function'ının service-role istemcisinden geçer. Ekran aynı rota üzerinde dönem seçici, gruplu kalem seçici, satır eylem menüsü, filtre çubuğu, Kalemler paneli ve Excel düğmesi kazanır.

**Tech Stack:** Supabase (Postgres, RLS, pgTAP, Edge Functions/Deno), React 19 + Vite + Tailwind v4 + Radix, TanStack Query, react-hook-form + zod, exceljs (dinamik), vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-01-g99-gelir-gider-muhasebe-design.md` (commit `94f2891a`). Kaynak ayrıntıları (MEB maddeleri, kalem tablosu) spec §3–§4'tedir; plan oradaki adları aynen kullanır.

## 0. Onay kaydı

- Kullanıcı talebi (2026-10-01): "Muhasebe sayfasındaki Gelir-Gider ekranında, giderlerin yanında gelir kalemlerinin de girilebileceği bir bölüm eklensin. Resmî MEB kaynaklarına göre bir okula ait gelir ve gider kalemleri araştırılsın; veri girişini kolaylaştırmak için bu kalemler otomatik seçilebilir olsun. Ayrıca bu kalemlere ait fatura, makbuz vb. kanıtlayıcı belgelerin eklenebileceği alanlar eklensin. Bir okul muhasebecisinin işini tamamen kolaylaştıracak şekilde düzenlemeler yapılsın."
- Karar soruları (2026-10-01), yanıtlar birebir: kalem modeli "Veritabanı kataloğu (Recommended)"; düzenleme "Evet, ikisi de (Recommended)"; belge dosyası "Tek dosya"; kolaylıklar "Dönem seçici + filtre/arama, Excel'e aktar, Ödeme yöntemi + karşı taraf, Kopyala ile hızlı giriş" (dördü de).
- Tasarım onayı: "Uygun, spec'i yaz (Recommended)". Spec onayı: "Onaylıyorum, planı yaz (Recommended)".
- Plan onayı: kullanıcı, 2026-10-01; plan onayı sorusuna yanıt birebir "Onayla, Koşu A'yı başlat (Recommended)". Kod yazımı için kullanıcı onayı VARDIR; koşular sırayla ilerler, yalnız erken durma noktasında ya da dosya listesi / kabul ölçütü değişecekse yeniden sorulur. "Onay yok" gerekçesiyle durmak bulgudur.
- 2026-10-02 (Koşu B kapanışı, dört soru): Koşu C'ye `messages.ts` (yalnız §C8 anahtarları) ve `/dev/showcase` `operasyon-section.tsx` eklendi ("Hepsini C'ye ekle"); kalem ekleme formu başlığı **'Yeni Kalem'**; Koşu D'ye `konular-yonetici.ts` yardım konusu ve `dekont-bucket-guard.test.ts` finance bekçisi eklendi ("İkisini de D'ye ekle"); A-D1 bayat kalanları Koşu E'den sonra ayrı süpürme koşusu (§7b Koşu F).
- 2026-10-02 (Koşu C kapanışı): iki düşük bulgu (320 px Select taşması, belge hata metinleri) Koşu D'den ÖNCE ayrı koşu — "Hemen C-D1 koşusu" (§5b).
- 2026-10-02 (Koşu E kapanışı): Koşu F kapsamı genişledi — "Hepsini F'ye ekle": `select.tsx` yükseklik sınırı (G99 öncesi ürün kusuru), `gelir-gider.spec.ts` iki sağlamlaştırma, `operasyon.spec.ts` bayat kimlik yorumu; `messages.ts`'te yalnız `alanlar.category` anahtarları tüketicisiz (silAria/sayacEtiket KULLANILIYOR — Koşu C bölme notu yanlıştı).
- 2026-10-02 (Koşu D kapanışı): Koşu D'nin düşük/orta bulguları Koşu E'den ÖNCE ayrı koşu — "Hemen D-D1 koşusu" (§6b).
- 2026-10-02 (Koşu D öncesi plan boşluğu): `apps/web/tests/features/data-export-paketler.test.ts` (34 donmuş sayfa kimliği → 35) ve `apps/web/src/features/data-export/messages.ts`'in sütun başlığı sözlüğü (`sutunlar`) + 34 yorumu Koşu D'ye eklendi ("D'ye ekle").
- 2026-10-02 (Koşu C öncesi plan boşluğu): `apps/web/tests/shared/finance.test.ts` Koşu C'ye eklendi ("C'ye ekle") — C1 şema geçişinin eşlikçisi; dosyadaki üç bayat `it` başlığı da C'de düzelir, Koşu F'den düştü.

## 1. Global Constraints

- Arayüz metni koda gömülmez; tümü `apps/web/src/features/finance/messages.ts` (`FINANCE_METIN`) içinde; katalog etiketleri veritabanından. Token'lar `app.css`'ten; ham hex, rastgele ölçü, `dark:` öneki YASAK. Ekranda ham `<button>`/`<input>` yok — yalnız `components/ui/` (dosya girişi `FileTrigger`). Kategori/kalem pilleri accent tonu; `Badge` kategori için KULLANILMAZ. Yeni `components/ui/*` bileşeni YOK.
- Yeni npm paketi YOK. `.env` ve anahtarlara dokunulmaz. Prod'a hiçbir şey uygulanmaz.
- Çok kiracılılık: yeni tabloda `organization_id` ilk kolon; RLS kimse-erişemez doğar, politika `role_can(coalesce(public.current_role(organization_id), ''), 'expense.manage')` (literal rol YAZILMAZ — pgTAP 86 #12); `mfa_aal2_kapisi` RESTRICTIVE (pgTAP 66 #11); `destek_yazma_bekci` trigger (pgTAP 90 #53); G40: tablo `revoke all … from public, anon, authenticated` + açık grant; HER yeni fonksiyon `revoke all on function … from public, anon, authenticated` + dar grant; yalnız-DEFINER-içi yardımcılar `service_role`'den de revoke.
- Migration damgaları `20260928100000`'den büyük: `20261001100000_g99_finans_kalem_katalogu.sql`, `20261001110000_g99_gelir_gider_kolonlar.sql`. Başta geri alma SQL'i. `create or replace function` ile yeniden tanımlanan HER RPC'nin hemen ardından üçlü revoke + dar grant TEKRAR yazılır (G27 dersi).
- Hata kodları: `yetkisiz` · `abonelik_yok` · `gecersiz_girdi` · `gecersiz_durum` (DB); EF ayrıca `nesne_bulunamadi` 404, `salt_okuma` 403 (`DESTEK_HATA_KODLARI`).
- Kova `finance-documents`: `public=false`, 10485760 bayt, `application/pdf, image/jpeg, image/png, image/webp`; `storage.objects` politikası YAZILMAZ.
- Yerel Supabase komutları pinli `npx -y supabase@2.116.0 …`; Deno `npx -y deno@2.9.6 check …`; e2e `npx playwright test --config=e2e/playwright.config.ts <spec>`.
- Mevcut testler gevşetilmez ve silinmez; yalnız bu planda adı geçen iddialar, yazılı gerekçeyle güncellenir. Her yeni vitest testi kırmızı-önce koşulur; komut ve çıktı özeti raporda. pgTAP için kırmızı-önce İSTENMEZ (Sonnet `test db` koşmaz); Opus kapısı `db reset` + `test db` yeşil ölçer ve yeni assert'leri migration içeriğine karşı okur.
- Sonnet hiçbir veritabanı koşmaz: proje DB'si, atılabilir Docker kapsayıcısı ya da `pg_dump` kopyası dahil psql/pgTAP/mutasyon betiği YOK; tam `npx vitest run` YOK. Yalnız hedefli `npx vitest run <dosya>`, `npx tsc --noEmit`, `npx eslint <dosya>`, `npx -y deno@2.9.6 check <ef>` (Koşu A'da Sonnet-A'nın yalıtılmış kapsayıcı pratiği zararsızdı ama yeniden üretilemez kanıt bıraktı — Fable kararı 2026-10-01: yasak, kartlara açıkça yazılır).
- e2e locator'ları kapsayıcı üzerinden (`getByRole`, `getByTestId`, `within`) ya da `exact: true`; çıplak `page.getByText` YASAK.
- Kanıtta `grep` kullanılıyorsa yorum satırları da sayılır; ölçütler buna göre yazıldı.
- Koşu A ve B arasında `operasyon.spec.ts` Senaryo 1 BİLEREK kırmızıdır (RPC kalem ister, eski form göndermez); e2e yalnız Koşu C'den itibaren kapıya girer. Bu pencere yerel `dev` commit'leridir, push yoktur.

## 2. Dosya haritası

| Dosya | Sorumluluk | Koşu |
|---|---|---|
| `supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql` (yeni) | `finance_items`, tohum, trigger, backfill, `save_finance_item` | A |
| `supabase/migrations/20261001110000_g99_gelir_gider_kolonlar.sql` (yeni) | Yeni kolonlar, CHECK genişlemesi, FK, kova, `save_expense`/`save_income` yeniden tanım, kolon grant'ı | A |
| `supabase/tests/database/136_g99_finans_katalog.sql` (yeni) | Katalog pgTAP | A |
| `supabase/tests/database/137_g99_gelir_gider_kolonlar.sql` (yeni) | Kolon/RPC/kova pgTAP | A |
| `supabase/tests/database/40_expenses.sql`, `81_g30_gelir.sql` | RPC çağrıları `kalem` taşır | A |
| `packages/shared/src/finance.ts` | Grup listeleri, kalem tipleri/şeması, giriş şemaları | A |
| `packages/shared/src/audit-actions.ts`, `apps/web/src/features/audit/etiketler.ts` | Üç yeni aksiyon + etiket | A |
| `supabase/functions/manage-finance-documents/yol.ts` (yeni) | Saf: yol kurma/çözme, dosya adı temizleme | B |
| `supabase/functions/manage-finance-documents/index.ts` (yeni) | Deno: dört aksiyon | B |
| `apps/web/tests/functions/finance-documents-yol.test.ts` (yeni) | Saf modül testleri | B |
| `apps/web/tests/ef-cors-guard.test.ts`, `apps/web/tests/functions/destek-kesme-bekci.test.ts` | 25 → 26; 13 → 14, 36 → 39 | B |
| `apps/web/src/features/finance/donem.ts` (yeni) | Saf dönem yardımcıları | B |
| `apps/web/src/features/finance/api.ts` | Katalog, aralık, düzenleme, dosya akışı | B |
| `apps/web/src/features/finance/messages.ts` | Tüm yeni metinler (C ve D bu dosyaya dokunmaz) | B |
| `apps/web/tests/features/finance-api.test.ts`, `finance-donem.test.ts` (yeni) | Birim testleri | B |
| `apps/web/src/features/finance/components/kalem-secici.tsx`, `belge-dosyasi-alani.tsx` (yeni), `gelir-formu.tsx`, `gider-formu.tsx` | Form tarafı | C |
| `apps/web/src/features/finance/filtre.ts`, `components/defter-filtre.tsx`, `components/donem-secici.tsx` (yeni), `gelir-listesi.tsx`, `gider-listesi.tsx`, `apps/web/src/routes/finance/analytics.tsx` | Defter ve sayfa tarafı | C |
| `apps/web/tests/features/finance-kalem-secici.test.tsx`, `finance-belge-dosyasi.test.tsx`, `finance-filtre.test.ts` (yeni); `apps/web/tests/routes/finance-analytics.test.tsx`, `finance-analytics-kart.test.tsx`, `apps/web/tests/features/finance-bos-durum-eylemleri.test.tsx` | Testler | C |
| `apps/web/src/features/finance/components/kalem-katalog-sheet.tsx`, `kalem-formu.tsx` (yeni) | Kalemler paneli | D |
| `apps/web/src/features/finance/finans-excel.ts`, `components/excel-aktar-dugmesi.tsx` (yeni) | Excel defteri | D |
| `apps/web/src/routes/finance/analytics.tsx` | Kalemler ve Excel düğmeleri | D |
| `apps/web/src/features/data-export/paketler.ts` + testleri | Yeni kolonlar, katalog sayfası | D |
| `supabase/seed.sql` | Demo kayıtlara kalem ve belge; iki demo gelir | D |
| `supabase/functions/help-center/icerik/konular-muhasebe.ts` | Konu adımları | D |
| `apps/web/tests/features/finance-kalem-katalog.test.tsx`, `finance-excel.test.ts` (yeni) | Testler | D |
| `apps/web/e2e/gelir-gider.spec.ts` (yeni), `apps/web/e2e/operasyon.spec.ts` | Gerçek tarayıcı kapısı | E |

## 3. Koşu A — Veritabanı: katalog, kolonlar, RPC'ler, kova

### A1 — Migration 1: `finance_items` + tohum + `save_finance_item`

Dosya: `supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql`. Kalıp: `20260903100000_g45_evrak_katalog_sema.sql` (tablo, RLS, bekçiler, tohum fonksiyonu, trigger, backfill) + `20260904120000_g45_katalog_sinirlari.sql` (`save_document_catalog` kapı sırası ve `ozel-N` slug üretimi).

1. Tablo — spec §4.1 DDL aynen; ek CHECK'ler:
   - `finance_items_tur_check check (tur in ('gelir','gider'))`
   - `finance_items_grup_check check ((tur = 'gider' and grup in ('personel-maas','mutfak-gida','kirtasiye-egitim','fatura-kira','temizlik-hijyen','bakim-onarim','ulasim-servis','saglik-guvenlik','vergi-harc-sigorta','finansman-banka','demirbas-yatirim','tanitim-danismanlik','etkinlik','diger')) or (tur = 'gelir' and grup in ('bagis','kermes-oab','etkinlik','meb-destek','kira-geliri','sponsorluk','finansal-gelir','tazminat-iade-satis','diger')))`
   - `finance_items_belge_check check (varsayilan_belge_turu in ('fatura','makbuz','dekont'))`
   - `finance_items_thp_check check (thp_kodu is null or thp_kodu ~ '^[0-9]{3}(\.[0-9]{1,3})?$')`
   - `finance_items_etiket_check check (length(btrim(etiket)) between 2 and 80)`, `finance_items_aciklama_check check (aciklama is null or length(aciklama) <= 300)`, `finance_items_slug_check check (slug ~ '^[a-z0-9-]{3,40}$')`.
   - `set_updated_at` trigger; RLS + `finance_items_staff_select` (Global Constraints kalıbı) + `mfa_aal2_kapisi` + `destek_yazma_bekci`; grant: `revoke all … from public, anon, authenticated; grant select … to authenticated; grant select, insert, update … to service_role;`.
2. `create_default_finance_items_for(p_org uuid) returns void` — spec §4.4 tablosundaki 61 gider + 23 gelir satırını `insert … on conflict (organization_id, slug) do nothing` ile yazar; `sistem_turu=true`, `aktif=true`, `sira` = grup içi sıra × 10 (her grupta 10, 20, 30 …; gruplar arası sıra koddaki grup listesinden); `aciklama` yalnız kaynak notu gerektiren kalemlerde (bağış üçlüsü: "Veliden bağış adı altında ücret alınamaz (Özel Öğretim Kurumları Yönetmeliği md. 54/b)."; `egitim-ogretim-destegi`: "Bakanlık ödemesi: Kasım %35, Şubat %35, Haziran %30 (5580 md. 12)."; `materyal-satisi`: "Ders kitabı adı altında ücret alınamaz (md. 53/6)."). Üçlü+1 revoke (service_role dahil).
3. `create_default_finance_items() returns trigger` + `create trigger org_default_finance_items after insert on public.organizations for each row …`; backfill `do $$ … for v_org in select id from organizations loop perform … end loop $$`.
4. `save_finance_item(p_org uuid, p jsonb) returns jsonb` — gövde sırası:
   - KAPI 1 rol `expense.manage`; KAPI 2 abonelik (`active`/`trialing`); KAPI 3 girdi: `slug`, `tur`, `grup`, `etiket`, `aciklama`, `varsayilanBelgeTuru` (varsayılan `fatura`), `thpKodu`, `aktif` (varsayılan true), `sira` (varsayılan 0) — camelCase anahtarlar, `nullif(btrim(…), '')`; cast'ler tek `begin … exception when invalid_text_representation or numeric_value_out_of_range then raise 'gecersiz_girdi'` bloğunda.
   - `etiket` null ya da uzunluk 2–80 dışı → `gecersiz_girdi`; `aciklama` > 300 → `gecersiz_girdi`; belge türü liste dışı → `gecersiz_girdi`; `thpKodu` desen dışı → `gecersiz_girdi`.
   - `slug` null → oluşturma: `tur` ('gelir'/'gider') ve `grup` (tur'un listesi) ZORUNLU, aksi `gecersiz_girdi`; `select count(*) from finance_items where organization_id=p_org and tur=v_tur and sistem_turu=false` ≥ 100 → `gecersiz_durum`; `ozel-N` döngüsü (N > 200 → `gecersiz_durum`); insert (`sistem_turu=false`, `updated_by=auth.uid()`).
   - `slug` dolu → `select * … for update`; yok → `gecersiz_girdi`; `tur` gönderilmiş ve farklı → `gecersiz_girdi`; `grup` gönderilmiş ve farklı → `gecersiz_girdi`; update `etiket, aciklama, varsayilan_belge_turu, thp_kodu, aktif, sira, updated_by`.
   - Audit `finance_item.saved`, `entity_type 'finance_item'`, `entity_id` NULL (slug uuid değil; `diff` taşır), diff `{slug, tur, grup, aktif, sistem_turu}`.
   - Dönüş `jsonb_build_object('slug', v_slug)`. Üçlü revoke + `grant execute … to authenticated, service_role`.

### A2 — Migration 2: kolonlar, CHECK genişlemesi, FK, kova, RPC yeniden tanım

Dosya: `supabase/migrations/20261001110000_g99_gelir_gider_kolonlar.sql`. Taban gövdeler: `save_expense`/`save_income` `20260825120000_g30_gider_belge.sql:58+` ve `20260825110000_g30_gelir_sema.sql:112+` SATIR SATIR korunur; yalnız aşağıdaki farklar.

1. Her iki tabloya: `kalem text`, `payment_method text`, `counterparty text`, `file_path text`, `file_mime text`, `file_name text` (hepsi NULL; backfill yok).
2. CHECK'ler (tablo adı `T`, scope `S` = `income`/`expense`): `T_kalem_fkey foreign key (organization_id, kalem) references finance_items (organization_id, slug)` (on delete yazılmaz); `T_payment_method_check check (payment_method is null or payment_method in ('cash','transfer','card'))`; `T_counterparty_check check (counterparty is null or char_length(btrim(counterparty)) between 1 and 120)`; `T_file_check check ((file_path is null and file_mime is null and file_name is null) or (file_path is not null and file_mime is not null and file_name is not null))`; `T_file_mime_check check (file_mime is null or file_mime in ('application/pdf','image/jpeg','image/png','image/webp'))`; `T_file_name_check check (file_name is null or char_length(file_name) between 1 and 120)`; `T_file_path_check check (file_path is null or file_path like organization_id::text || '/S/' || id::text || '/%')`.
3. `expenses_category_check` ve `incomes_category_check` düşürülüp §A1'deki 14 / 9 listeyle yeniden eklenir.
4. Kova: `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('finance-documents', 'finance-documents', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']);` — politika YAZILMAZ (başlık yorumunda dekont TASARIM KARARI 2'ye atıf).
5. `grant update (file_path, file_mime, file_name) on public.expenses to service_role;` (`incomes` zaten `grant all`).
6. `save_expense` farkları: `v_kalem text := nullif(btrim(coalesce(p_data->>'kalem','')),'')`, `v_payment_method`, `v_counterparty`, `v_item_grup`, `v_item_aktif`. Kategori kapısının YERİNE: `v_kalem is null` → `gecersiz_girdi`; `select grup, aktif into v_item_grup, v_item_aktif from finance_items where organization_id=p_org and slug=v_kalem and tur='gider'`; `not found` → `gecersiz_girdi`; `v_category := v_item_grup`. Belge kapısından sonra: `v_payment_method` dolu ve liste dışı → `gecersiz_girdi`; `v_counterparty` > 120 → `gecersiz_girdi`. Insert dalında `not v_item_aktif` → `gecersiz_girdi`; update dalında `select … for update` sonrası `not v_item_aktif and v_existing.kalem is distinct from v_kalem` → `gecersiz_girdi`. Insert ve update listelerine `kalem, payment_method, counterparty`; update `file_*`'a dokunmaz. Audit diff `jsonb_build_object('expense_id', …, 'amount', …, 'category', …, 'kalem', v_kalem)`. `p_data->>'category'` HİÇ OKUNMAZ. ACL bloğu tekrar.
7. `save_income` aynı farklar (`tur='gelir'`, `income_id`). ACL bloğu tekrar.
8. Geri alma bölümü: kova silme, kolon/CHECK düşürme, eski CHECK'lerin geri eklenmesi, iki RPC'nin 20260825 gövdelerine dönüşü + ACL.

### A3 — `@shared/finance`, audit kaydı, etiketler

`packages/shared/src/finance.ts`:

```ts
export const EXPENSE_CATEGORY_SLUGS = ['mutfak-gida','kirtasiye-egitim','fatura-kira','personel-maas','temizlik-hijyen','bakim-onarim','ulasim-servis','saglik-guvenlik','vergi-harc-sigorta','finansman-banka','demirbas-yatirim','tanitim-danismanlik','etkinlik','diger'] as const;
// etiketler: eski 7 DEĞİŞMEZ; yeni: 'Servis/Ulaşım','Sağlık/Güvenlik','Vergi/Harç/Sigorta','Finansman/Banka','Demirbaş/Yatırım','Tanıtım/Danışmanlık/Abonelik','Etkinlik'
export const INCOME_CATEGORY_SLUGS = ['bagis','kermes-oab','etkinlik','meb-destek','kira-geliri','sponsorluk','finansal-gelir','tazminat-iade-satis','diger'] as const;
// yeni etiketler: 'MEB Eğitim-Öğretim Desteği','Kira Geliri','Sponsorluk','Finansal Gelir','Tazminat/İade/Satış'; 'etkinlik' etiketi 'Etkinlik' KALIR
export const FINANCE_ITEM_TURLERI = ['gelir', 'gider'] as const;
export type FinanceItemTur = (typeof FINANCE_ITEM_TURLERI)[number];
export const FINANCE_ITEM_SLUG_PATTERN = /^[a-z0-9-]{3,40}$/;
export const THP_KODU_PATTERN = /^[0-9]{3}(\.[0-9]{1,3})?$/;
export const OZEL_KALEM_TAVANI = 100;
export const SIK_KULLANILAN_KALEM_SAYISI = 5;
export interface FinanceItem { slug: string; tur: FinanceItemTur; grup: string; etiket: string; aciklama: string | null; varsayilanBelgeTuru: DocumentType; thpKodu: string | null; sistemTuru: boolean; aktif: boolean; sira: number; }
export function grupListesi(tur: FinanceItemTur): readonly string[]; // gider → EXPENSE_CATEGORY_SLUGS, gelir → INCOME_CATEGORY_SLUGS
export const financeItemSchema = z.object({
  slug: z.string().regex(FINANCE_ITEM_SLUG_PATTERN).optional(),
  tur: z.enum(FINANCE_ITEM_TURLERI, 'Geçerli bir tür seçin'),
  grup: z.string().min(1, 'Grup seçin'),
  etiket: z.string().trim().min(2, 'Kalem adı en az 2 karakter olmalı').max(80, 'Kalem adı en fazla 80 karakter olabilir'),
  aciklama: z.string().trim().max(300, 'Açıklama en fazla 300 karakter olabilir').optional(),
  varsayilanBelgeTuru: z.enum(DOCUMENT_TYPE_SLUGS, 'Geçerli bir belge türü seçin'),
  thpKodu: z.string().trim().regex(THP_KODU_PATTERN, 'Hesap kodu 3 rakam olmalı (örn. 793 ya da 793.01)').optional().or(z.literal('')),
  aktif: z.boolean().optional(),
  sira: z.number().int().min(0).max(9999).optional(),
}).refine((v) => grupListesi(v.tur).includes(v.grup), { message: 'Geçerli bir grup seçin', path: ['grup'] });
export type FinanceItemInput = z.infer<typeof financeItemSchema>;
```

`giderSchema`/`gelirSchema` (geçiş durumu — Koşu C `kalem`i zorunlu yapar, `category`yi kaldırır):
`category: z.enum(…).optional()`, `kalem: z.string().regex(FINANCE_ITEM_SLUG_PATTERN, 'Kalem seçin').optional()`, `paymentMethod: z.enum(PAYMENT_METHODS, 'Geçerli bir ödeme yöntemi seçin').optional()` (`import { PAYMENT_METHODS } from './fees'` — `receipts.ts` emsali), `counterparty: z.string().trim().max(120, 'Karşı taraf en fazla 120 karakter olabilir').optional()`. Yorum: "Koşu C'de kalem zorunlu, category kalkar."

`packages/shared/src/audit-actions.ts` `AUDIT_ACTIONS`: `'finance_item.saved'`, `'finance_document.uploaded'`, `'finance_document.deleted'` (yorum: ilk RPC, son ikisi EF — `media.uploaded` emsali). `apps/web/src/features/audit/etiketler.ts`: `'finance_item.saved': 'Gelir-gider kalemi kaydedildi'`, `'finance_document.uploaded': 'Gelir-gider belgesi yüklendi'`, `'finance_document.deleted': 'Gelir-gider belgesi silindi'`.

### A4 — pgTAP

`supabase/tests/database/136_g99_finans_katalog.sql` (iskelet `100_g45_evrak_katalog.sql` + `81_g30_gelir.sql`; UUID öneki 36; org A (owner + accounting + teacher + parent, 2 kampüs) ve org B):
1. Tohum: org A'da `tur='gider'` 61, `tur='gelir'` 23, hepsi `sistem_turu`; `elektrik` → grup `fatura-kira`, belge `fatura`, THP `793`; `egitim-ogretim-destegi` → grup `meb-destek`, belge `dekont`, THP `602`; `nakdi-bagis` açıklaması `54/b` içerir.
2. Trigger: test içinde yeni `organizations` satırı → 84 satır.
3. RLS: owner 84 görür, accounting 84 görür, teacher 0, parent 0; org B owner org A satırını görmez; `mfa_aal2_kapisi` ve `destek_yazma_bekci` varlığı; `has_table_privilege('authenticated', 'public.finance_items', 'INSERT')` false.
4. `save_finance_item`: teacher `yetkisiz`; abonelik yok `abonelik_yok`; `etiket` 1 karakter `gecersiz_girdi`; `thpKodu 'ab'` `gecersiz_girdi`; grup tur'a uymuyor `gecersiz_girdi`; oluşturma `ozel-1` döner, ikinci `ozel-2`; var olmayan slug güncelleme `gecersiz_girdi`; sistem kalemi `grup` farklı → `gecersiz_girdi`; sistem kalemi `aktif=false` → satır pasif; audit `finance_item.saved` diff `{slug, tur, grup, aktif, sistem_turu}`; 100 tavanı (99 okul-özel satır fikstür + RPC ile 100. başarılı, 101. `gecersiz_durum`); `revoke` kanıtı (`has_function_privilege('anon', …, 'EXECUTE')` false ×3 fonksiyon).

`supabase/tests/database/137_g99_gelir_gider_kolonlar.sql` (iskelet `40_expenses.sql` + `83_g30_dekont.sql`; UUID öneki 37):
1. Kova satırı: `public=false`, limit 10485760, 4 mime; `pg_policies` içinde `finance-documents` geçen satır 0 (kör-tarama eşi: `payment-receipts` için de 0, `report-photos` için > 0).
2. `expenses`: `has_column_privilege('service_role', 'public.expenses', 'file_path', 'UPDATE')` true, `… 'amount' …` false; `incomes` `file_path` true.
3. `save_expense` kalem kuralları: `kalem` yok → `gecersiz_girdi`; gelir kalemi (`nakdi-bagis`) → `gecersiz_girdi`; org B'nin okul-özel kalemi → `gecersiz_girdi`; pasif kalemle oluşturma → `gecersiz_girdi`; pasif kalemli mevcut satırı aynı kalemle düzenleme → başarılı; başka pasif kaleme geçiş → `gecersiz_girdi`; `category: 'diger'` gönderilse de satırın `category`si kalemin grubu (`elektrik` → `fatura-kira`); `paymentMethod 'cheque'` → `gecersiz_girdi`; `counterparty` 121 karakter → `gecersiz_girdi`; `paymentMethod 'transfer'` + `counterparty 'CK Enerji'` yazılır; update `file_*` kolonlarını korur (fikstürde dolu dosya kolonları, RPC sonrası aynı); audit diff `kalem` taşır. `save_income` için aynı 6 çekirdek iddia (`tur='gelir'`).
4. CHECK'ler: `file_path` başka org öneki → ihlal; `file_name` olmadan `file_path` → ihlal; `payment_method 'x'` → ihlal; eski 7 ve yeni 7 gider grubu `category` olarak kabul.

`40_expenses.sql` ve `81_g30_gelir.sql`: her `save_expense`/`save_income` çağrısının `p_data`sına geçerli bir kalem (`'gida-alimi'` / `'nakdi-bagis'`) eklenir; `category` anahtarı kalır (yoksayıldığı 137'de kanıtlanır); fikstür `insert` satırları değişmez; `plan()` değişmez (iddia sayısı aynı). Dosya başlarına G99 notu.

### Kabul ölçütleri — A

1. Opus kapısı: `npx -y supabase@2.116.0 db reset` çıkış 0 → `npx -y supabase@2.116.0 test db` tüm dosyalar yeşil (139 + 2 = 141 dosya); 136 ve 137'nin `plan()` değeri dosyadaki assert sayısına eşit; her negatif assert'in aynı dosyada pozitif ikizi var (K4).
2. Opus, `db reset` sonrası `docker exec supabase_db_anaokulu psql -U postgres -d postgres -Atc "select count(*) from public.finance_items where organization_id='90000000-9999-0000-0000-000000000000'"` → `84` (seed okulu trigger'la tohumlandı); backfill döngüsü migration 1'de okunarak doğrulanır.
3. `grep -c "revoke all on function" supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql` ≥ 3; `grep -c "revoke execute on function public.save_expense\|revoke all on function public.save_expense" supabase/migrations/20261001110000_g99_gelir_gider_kolonlar.sql` ≥ 1 ve aynı dosyada `save_income` için ≥ 1.
4. `grep -c "p_data->>'category'" supabase/migrations/20261001110000_g99_gelir_gider_kolonlar.sql` → 0 (yorum satırları dahil ölçülür; yoruma da yazılmaz).
5. `cd apps/web && npx vitest run tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts tests/features/finance-api.test.ts tests/shared/permissions.test.ts tests/routes/finance-analytics.test.tsx tests/routes/dashboard.test.tsx tests/design-guard.test.ts` → yeşil; `npx tsc --noEmit` → 0; `npx eslint packages/shared/src/finance.ts` → 0.
6. `git diff --name-only` yalnız Kapsam A.

### Kapsam — A

`supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql`, `supabase/migrations/20261001110000_g99_gelir_gider_kolonlar.sql`, `supabase/tests/database/136_g99_finans_katalog.sql`, `supabase/tests/database/137_g99_gelir_gider_kolonlar.sql`, `supabase/tests/database/40_expenses.sql`, `supabase/tests/database/81_g30_gelir.sql`, `packages/shared/src/finance.ts`, `packages/shared/src/audit-actions.ts`, `apps/web/src/features/audit/etiketler.ts`.

Önerilen bölme: Sonnet-A migration 1 + 136 + `audit-actions.ts` + `etiketler.ts`; Sonnet-B migration 2 + 137 + 40 + 81 + `finance.ts`. Arayüz: tablo ve kolon adları §A1/§A2'de yazılı; Sonnet-B `finance_items(organization_id, slug, tur, grup, aktif)` sözleşmesine yazar.

### Yasaklar — A

`apps/web/src/**` (`features/audit/etiketler.ts` hariç); `supabase/functions/**`; `supabase/seed.sql`; `get_finance_summary`, `delete_expense`, `delete_income`, `get_pending_counts` gövdeleri; mevcut 7 + 4 grup slug ve etiketleri; `expenses`/`incomes` RLS politikaları; `document_catalog`.

## 3b. Koşu A-D1 — Koşu A yükseltmesinin kapanışı (Fable plan kusurları)

**Koşu A sonucu (`wf_9f6a4559-197`, 2026-10-01, yükseltildi tur 1):** pgTAP kapısı yeşil (`db reset` 0, `test db` PASS, seed okulunda 84 kalem; commit `feat(g99-a)`), ama ölçüt 5 üç plan kusuru yüzünden karşılanamadı: (1) grup listeleri 14/9'a genişleyince `messages.ts` accent eşlemeleri tsc'yi kırdı (eşleme B6'ya yazılmış, dosya A'da yasaktı); (2) `tests/routes/finance-analytics.test.tsx:635` "YALNIZ 4 seçenek" iddiası A ve B yasaklarında kaldı; (3) `tests/shared/finance.test.ts` 7/4/5 kategori iddiaları planın hiçbir koşusunda yoktu. Devir (Sonnet-B, tur 1): `supabase/tests/database/47_lokasyon_damga.sql` ve `82_g30_gider_belge.sql` — kalemsiz `save_expense` çağrıları `'kalem','diger-gider'` / `'elektrik'` aldı; plan(), fikstür ve iddia adları değişmedi. Opus uyarlamaları (karta yazıldı, uygulandı): `finance_items` grant'ı service_role dahil revoke + select/insert/update (varsayılan ACL silme hakkı veriyordu); `expenses` tablo düzeyi service_role UPDATE revoke + üç dosya kolonuna grant (yerel ACL'de tablo düzeyi UPDATE vardı, hiçbir EF tabloya dokunmuyor); RPC lokasyon kapısı `not exists` biçimi (`migration-not-in-guard` eşiği); pgTAP 136 118 iddia. Fable (bu commit): teknik-mimari §7.2c katalog listesine üç aksiyon, CLAUDE.md damga notu `20261001110000`, spec/plan `sira` = grup içi sıra × 10.

**Onay:** kullanıcı, 2026-10-01; A-D1 sorusuna yanıt birebir "Onayla, A-D1'i başlat (Recommended)"; iki kapsam dışı bulgu sorusuna yanıt birebir "A-D1'e dahil et (Recommended)" (görev 4 ve 5).

### A-D1 görevleri (tek Sonnet, beş dosya)

1. `apps/web/src/features/finance/messages.ts`: `EXPENSE_CATEGORY_ACCENT_CLASSES` yeni 7 anahtar — `'ulasim-servis': 'bg-accent-sky-bg text-accent-sky'`, `'saglik-guvenlik': 'bg-accent-pink-bg text-accent-pink'`, `'vergi-harc-sigorta': 'bg-accent-amber-bg text-accent-amber'`, `'finansman-banka': 'bg-accent-blue-bg text-accent-blue'`, `'demirbas-yatirim': 'bg-accent-purple-bg text-accent-purple'`, `'tanitim-danismanlik': 'bg-accent-orange-bg text-accent-orange'`, `etkinlik: 'bg-natural-accent/10 text-natural-accent'`; `INCOME_CATEGORY_ACCENT_CLASSES` yeni 5 — `'meb-destek': 'bg-natural-accent/10 text-natural-accent'`, `'kira-geliri': 'bg-accent-sky-bg text-accent-sky'`, `sponsorluk: 'bg-accent-amber-bg text-accent-amber'`, `'finansal-gelir': 'bg-accent-pink-bg text-accent-pink'`, `'tazminat-iade-satis': 'bg-accent-purple-bg text-accent-purple'`. İki eşlemenin üstündeki "7 kategori / 7 ton" ve "4 yazılabilir kategori" yorumları yeni sayılara göre yeniden yazılır (ton tekrarı bilinçli; nötr yalnız `diger`). BAŞKA anahtar eklenmez — B6'nın geri kalanı Koşu B'de.
2. `apps/web/tests/routes/finance-analytics.test.tsx` (:622-641 "K-A1 … YALNIZ 4 seçenek"): iddia 9 seçeneğe; dokuz etiketin tamamı listede ("Bağış", "Kermes/OAB", "Etkinlik", "MEB Eğitim-Öğretim Desteği", "Kira Geliri", "Sponsorluk", "Finansal Gelir", "Tazminat/İade/Satış", "Diğer"); "Aidat (otomatik)" YOK iddiası korunur (K-A1); test adı ve üst yorum G99'a göre güncellenir.
3. `apps/web/tests/shared/finance.test.ts`: beş iddia — gider 7→14, gelir 4→9, `GELIR_DAGILIM` 5→10 (`aidat` sonda, "Aidat (otomatik)"); geriye uyumluluk `diger`in iki listede de SONDA olduğu gerçek diziye göre assert edilir: gider `slice(0,6)` eski altı + `at(-1)` `diger` + `slice(6,13)` yeni yedi; gelir `slice(0,3)` eski üç + `at(-1)` `diger` + `slice(3,8)` yeni beş (uygulanan biçim — koşu kartı "gerçek diziyi dosyadan oku" dedi); "aidat yazılabilir listede yok" iddiası korunur (`kira-geliri` artık meşru kalem, OAB md. 15/b); her değişen iddianın üstüne tek satır G99 gerekçesi.
4. `apps/web/src/features/audit/etiketler.ts` `AUDIT_KAYIT_TURU_ETIKETLERI`: `income` anahtarı (G30'dan beri eksik — `save_income`/`delete_income` audit satırları `entity_type 'income'` yazar, Denetim ekranı "Diğer" gösteriyordu); etiket mevcut `expense` girdisinin kalıbıyla ("Gider kaydı" ise "Gelir kaydı"; `expense` girdisi başka biçimdeyse ona uyumlu), `expense` satırının hemen altına; üstüne tek satır G99 gerekçesi; yaprak modül kuralı (yorumda `_METIN` adı yok, yeni import yok). Kanıt: `node -e "import('./src/features/audit/etiketler.ts').then(m => console.log(m.kayitTuruEtiketi('income')))"` → yeni etiket; HEAD kopyasında "Diğer" (kırmızı-önce eşi).
5. `packages/shared/src/audit-actions.ts` `PLATFORM_AUDIT_ACTIONS` üstündeki yorum (:585) "114 anahtarlık" diyor, gerçek sayı 145: sayı rakamla YİNELENMEZ (G96-D1/D2 dersi — sayı yalnız assert'te yaşar); ifade "`AUDIT_ACTIONS` dizisi" olur; kod satırı değişmez.

**Sonuç (`wf_1918e8eb-b94`, 2026-10-01): KABUL tur 0**, 3 ajan; commit `fix(g99-a-d1)`. Kapılar: tsc 0, build 0, lint 0, tam vitest 470 / 8152, bundle bütçesi. Devir yok. Fable bulguları (tümü düşük/orta, kabulü etkilemedi): koşu metnindeki `grep -c "text-accent-…"` ölçütü "≥ 23" yanlıştı (iki `diger` nötr; doğru değer 21 — kart düzeltti); plan md. 3/5 metni uygulananla uzlaştırıldı (bu satırlar). Kapsam dışı bayat kalanlar (G99 kapanış süpürmesi, kullanıcı onayı): `audit-actions.ts` :575/:584 "36 anahtar" (gerçek 40) ve :579-582/:590 bayat migration işaretçisi (`20260924180000`); `tests/shared/finance.test.ts` :142/:269/:336 bayat `it` başlıkları (7/4); `gelir-formu.tsx` ve `finans-grafikler.tsx` dosya başı "4 seçenek / 4 yazılabilir" yorumları (Koşu C bu dosyaları yeniden yazarken günceller); `/dev/showcase` `operasyon-section.tsx` "7 sabit kategori" kart başlığı ve :127 yorumu (ekranda görünür); `kayitTuruEtiketi('income')` için kalıcı regresyon testi yok.

Kabul: `cd apps/web && npx tsc --noEmit` → 0; `npx vitest run` (TAM) → yeşil (`audit-katalog-dokuman-paritesi` Fable'ın §7.2c düzeltmesiyle yeşil — Sonnet dokunmaz); `npx eslint src/features/finance/messages.ts tests/routes/finance-analytics.test.tsx tests/shared/finance.test.ts` → 0; kırmızı-önce: 2 ve 3'teki iddialar üretim (A) sonrası ZATEN kırmızıydı — komut çıktısı raporda; `tests/design-guard.test.ts`, `tests/features/kart-basligi-paritesi.test.ts`, `tests/features/audit-etiketler-yaprak.test.ts`, `tests/features/audit-etiketleri.test.ts`, `tests/shared/audit-actions.test.ts` yeşil; `grep -c "114" packages/shared/src/audit-actions.ts` → 0 (yorum dahil); `grep -c "^  income:" apps/web/src/features/audit/etiketler.ts` → 1; `git diff --name-only` yalnız beş dosya. Fable kapısı: build + lint + tam vitest + `check:bundle`.

Kapsam: yukarıdaki beş dosya. Yasaklar: diğer her dosya; `messages.ts`'e accent dışı anahtar; `FINANCE_METIN` değişikliği; `supabase/**`; `packages/shared/**` (`audit-actions.ts` yorumu hariç); `AUDIT_ACTIONS` dizisi.

## 4. Koşu B — Edge Function, bekçiler, istemci API katmanı, metinler

### B1 — Saf yol modülü

Dosya: `supabase/functions/manage-finance-documents/yol.ts` (içe aktarma satırı YOK — vitest doğrudan okur, `_shared/model-mantik.ts` kalıbı).

```ts
export const FINANCE_SCOPES = ['income', 'expense'] as const;
export type FinanceScope = (typeof FINANCE_SCOPES)[number];
export const CONTENT_TYPE_TO_EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const EXT_TO_CONTENT_TYPE: Record<string, string>; // tersi
export const MAX_FILE_NAME = 120;
export interface ParsedFinancePath { scope: FinanceScope; organizationId: string; entryId: string; ext: string; }
export function financeScopeMu(value: unknown): value is FinanceScope;
export function tabloAdi(scope: FinanceScope): 'incomes' | 'expenses';
export function financePathOlustur(organizationId: string, scope: FinanceScope, entryId: string, dosyaUuid: string, ext: string): string;
// `${org}/${scope}/${entry}/${uuid}.${ext}`
export function parseFinancePath(path: unknown): ParsedFinancePath | null;
// dize, 1–512 karakter, tam 4 segment, [0] ve [2] uuid, [1] FINANCE_SCOPES içinde, [3] `uuid.ext` (ext EXT_TO_CONTENT_TYPE anahtarı); aksi null
export function dosyaAdiTemizle(value: unknown): string | null;
// dize değilse null; `/` ve `\` → `_`; kontrol karakterleri (U+0000–U+001F ve U+007F) silinir; trim; boş → null; 120 kod noktasından uzunsa SON 120 kod noktası korunur (uzantı kalsın; `char_length` birimi, vekil çift bölünmez)
```

### B2 — Edge Function

Dosya: `supabase/functions/manage-finance-documents/index.ts` — `manage-driver-documents/index.ts` klonu. Farklar:
- `import { … } from './yol.ts'`; `BUCKET = 'finance-documents'`; `MAX_BYTES = 10 * 1024 * 1024`; `SIGN_VIEW_TTL_SECONDS = 3600`; HMAC domain öneki `manage-finance-documents:upload-sig:v1:`.
- `ERROR_STATUS`: `yetkisiz 401, gecersiz_girdi 400, abonelik_yok 402, gecersiz_durum 409, nesne_bulunamadi 404, ...DESTEK_HATA_KODLARI`.
- Rol kümesi: `ROL_KUMELERI.adminlerVeMuhasebe` (dört aksiyon).
- `canAccessEntry(userClient, scope, organizationId, entryId)` → `userClient.from(tabloAdi(scope)).select('id,file_path').eq('id', entryId).eq('organization_id', organizationId).is('deleted_at', null).maybeSingle()`; dönüş `{ filePath: string | null } | null`.
- `request-upload`: gövde `{ organization_id, scope, entry_id, file_name, content_type }`; kullanıcı → rol → `destekKesmeKodu(baglam, 'request-upload')` → abonelik (`abonelikKapisiAtlanirMi`) → `content_type` haritada → `dosyaAdiTemizle(file_name)` null değil → `canAccessEntry` → yol `financePathOlustur(…, crypto.randomUUID(), ext)` → `createSignedUploadUrl` → `{ path, token, upload_sig }`.
- `finalize`: `parseFinancePath` → kullanıcı → `verifyUploadPath` → rol/kesme(`'finalize'`)/abonelik → `canAccessEntry` → nesne listede var mı (`nesne_bulunamadi`) → boyut ≤ MAX (aşarsa nesne silinir, `gecersiz_girdi`) → `magicByteGecerli(serviceClient, BUCKET, path, EXT_TO_CONTENT_TYPE[ext])` (uyuşmazlıkta nesne silinir, `gecersiz_girdi`) → `file_name` gövdeden (`dosyaAdiTemizle`, null ise `gecersiz_girdi`) → `serviceClient.from(tablo).update({ file_path: path, file_mime, file_name }).eq('id', entryId).eq('organization_id', org).is('deleted_at', null)` + yarış koruması (`.eq('file_path', eski)` / `.is('file_path', null)`, `.select('id')`; 0 satırda satır kullanıcı istemcisiyle yeniden okunur, güncel yol aynı değilse yeni nesne silinir, eski dosyaya ve audit'e dokunulmaz, 409 `gecersiz_durum` — Koşu B tur 1) → eski `filePath` dolu ve farklıysa `remove([eski])` (hata `reportError`, yanıt yine 200) → audit `finance_document.uploaded` (`entity_type` scope'a göre `'income'`/`'expense'`, `entity_id` entryId, diff `{ entry_type: scope, entry_id }`) → `{ path, file_name }`.
- `sign-view`: parse → kullanıcı → rol → `canAccessEntry` → `filePath === path` değilse `nesne_bulunamadi` → `createSignedUrl(path, 3600)` → `{ url }`. Kesme çağrısı YOK (okuma).
- `delete`: parse → kullanıcı → rol → kesme(`'delete'`) → abonelik → `canAccessEntry` → `filePath === path` değilse `gecersiz_durum` → `remove([path])` → update üç kolon `null` → audit `finance_document.deleted` → `{ ok: true }`.
- `destekKesmeKodu(` çağrı sayısı tam 3; `'destek_oturumu_yasak'` literal 0.
- Loglar: `console.error` yalnız kova adı + hata mesajı; dosya adı/yolu yazılmaz.

### B3 — Bekçi testleri

- `apps/web/tests/ef-cors-guard.test.ts:92` `toBe(25)` → `toBe(26)`; satır üstündeki tarihçe yorumuna "G99 — manage-finance-documents" eklenir, sayı yorumda yinelenmez; `GECIS_TAMAMLANAN_EFLER` listesine `'manage-finance-documents'` eklenir (:95 testi liste uzunluğunu EF sayısına eşitler).
- `apps/web/tests/functions/destek-kesme-bekci.test.ts`: `BEKLENEN`'e `'manage-finance-documents': { destekKesmeKodu: 3, yasakLiteral: 0 }` (yorum: G99); `toBe(13)` → `toBe(14)`; `toBe(36)` → `toBe(39)`; toplam yorumundaki hesap `29` → `32`.

### B4 — Dönem yardımcıları

Dosya: `apps/web/src/features/finance/donem.ts` (saf; `date-fns` ve supabase importu YOK; yerel takvim bileşenleri, `toISOString` YOK).

```ts
export const DONEM_SECENEKLERI = ['bu-ay', 'gecen-ay', 'son-3-ay', 'son-12-ay', 'egitim-yili', 'ozel'] as const;
export type DonemSecimi = (typeof DONEM_SECENEKLERI)[number];
export const VARSAYILAN_DONEM: DonemSecimi = 'son-12-ay';
export interface FinansDonemi { start: string; end: string; }
export function sonOnIkiAyAraligi(bugun?: Date): FinansDonemi; // api.ts'ten TAŞINIR, api.ts yeniden dışa aktarır
export function egitimYiliAraligi(cariYil: string, bugun?: Date): FinansDonemi; // 'YYYY-YYYY+1' → `${YYYY}-08-01`..`${YYYY+1}-07-31`; biçim dışıysa bugünden türet (ay ≥ 8 → yıl, değilse yıl-1)
export function donemAraligi(secim: DonemSecimi, bugun: Date, cariYil: string, ozel?: FinansDonemi): FinansDonemi;
// bu-ay: ayın 1'i..bugün · gecen-ay: önceki ayın 1'i..son günü · son-3-ay: (ay-2)'nin 1'i..bugün · son-12-ay · egitim-yili · ozel: verilmezse son-12-ay; start > end ise YER DEĞİŞTİRİR
```

### B5 — API katmanı

Dosya: `apps/web/src/features/finance/api.ts`.

- `export { sonOnIkiAyAraligi, type FinansDonemi } from './donem';` (dashboard ve route tüketimi kırılmaz).
- `financeKeys.items = (orgId) => ['org', orgId, 'finance', 'items'] as const`.
- `financeKeys.expenses(orgId, kampus?, aralik?)` ve `financeKeys.incomes(…)`: `aralik` verilmemişse mevcut iki şekil AYNEN; verilmişse `[...base, kampus ?? 'tum', aralik.start, aralik.end]`.
- `ExpenseRow`/`IncomeRow` + `kalem?: string; paymentMethod?: PaymentMethod; counterparty?: string; filePath?: string; fileMime?: string; fileName?: string;` SELECT dizgileri `kalem,payment_method,counterparty,file_path,file_mime,file_name` ekler; `to*Row` `?? undefined`.
- `fetchExpenses(orgId, locationId?, aralik?)` / `fetchIncomes(…)`: `aralik` varsa `.gte('expense_date', aralik.start).lte('expense_date', aralik.end)` (gelirde `income_date`).
- `saveExpense(orgId, input: GiderInput, expenseId: string | null = null)` / `saveIncome(…, incomeId …)`: `p_expense: expenseId`; `p_data` = `{ description, amount, kalem, expenseDate, documentType, documentNo, paymentMethod?, counterparty? }` — `category` GÖNDERİLMEZ; `paymentMethod` `undefined` ise anahtar OMIT; `counterparty` boş/`undefined` ise OMIT.
- Katalog:
```ts
export async function fetchFinanceItems(orgId: string): Promise<FinanceItem[]>; // select tüm kolonlar, order tur asc, sira asc, etiket asc; pasifler DAHİL
export async function saveFinanceItem(orgId: string, input: FinanceItemInput): Promise<string>; // rpc save_finance_item {p_org, p: {slug?, tur, grup, etiket, aciklama?, varsayilanBelgeTuru, thpKodu? (''→omit), aktif?, sira?}} → data.slug
export function sikKullanilanKalemler(rows: ReadonlyArray<{ kalem?: string }>, n = SIK_KULLANILAN_KALEM_SAYISI): string[]; // sıklık azalan, eşitlikte dizideki ilk görülüş önce; kalemsiz satırlar atlanır
export function kalemEtiketi(items: ReadonlyArray<FinanceItem>, slug: string | undefined): string | undefined;
```
- Dosya akışı (`drivers/api.ts:345-452` kalıbı; `edgeErrorCode` `../shared/edge-error`):
```ts
export const FINANCE_DOC_ACCEPT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const FINANCE_DOC_MAX_BYTES = 10 * 1024 * 1024;
export type FinanceDocScope = 'income' | 'expense';
export async function requestFinanceUpload(orgId, scope, entryId, file): Promise<{ path: string; token: string; upload_sig: string }>;
export async function finalizeFinanceFile(path: string, uploadSig: string, fileName: string): Promise<{ path: string; fileName: string }>;
export async function signFinanceFileView(path: string): Promise<string>;
export async function deleteFinanceFile(path: string): Promise<void>;
export async function uploadFinanceDocument(orgId, scope, entryId, file): Promise<{ path: string; fileName: string }>; // tür/boyut ön kontrolü 'gecersiz_girdi'; request → uploadToSignedUrl('finance-documents') → finalize
```

### B6 — Metinler

`apps/web/src/features/finance/messages.ts` — yeni anahtarlar (C ve D bu dosyaya DOKUNMAZ; eksik anahtar bulgusu Fable'a devredilir):

- Accent eşlemeleri (yeni 7 gider + 5 gelir grubu) Koşu A-D1'e TAŞINDI (§3b) — Koşu B bu iki `Record`a dokunmaz.
- `hatalar.gecersiz_durum` metni nötr kalır; yeni `hatalar.belgeYuklenemedi: 'Kayıt eklendi ancak belge yüklenemedi. Kaydı düzenleyerek belgeyi tekrar ekleyebilirsiniz.'`, `hatalar.dosyaTuru: 'Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir.'`, `hatalar.dosyaBoyutu: 'Dosya en fazla 10 MB olabilir.'`, `hatalar.nesne_bulunamadi: 'Belge bulunamadı.'`.
- `donem`: `etiket: 'Dönem'`, `secenekler: { 'bu-ay': 'Bu ay', 'gecen-ay': 'Geçen ay', 'son-3-ay': 'Son 3 ay', 'son-12-ay': 'Son 12 ay', 'egitim-yili': 'Eğitim yılı', ozel: 'Özel aralık' }`, `baslangic: 'Başlangıç'`, `bitis: 'Bitiş'`, `ozet: (start: string, end: string) => \`${start} – ${end}\``.
- `sayfa.aciklama` → `'Seçili dönemin aidat tahsilatı, diğer gelirler ve giderleri.'`; `grafik.nakitAciklama` ve `grafik.kategoriAciklama`/`gelirKategoriAciklama` "Son 12 ay" → "Seçili dönem".
- `ekle`/`gelirEkle` `alanlar`: `kalem: { etiket: 'Kalem', yerTutucu: 'Kalem seçin', sikKullanilanlar: 'Sık kullanılanlar', pasif: '(pasif)' }`, `grup: { etiket: 'Grup' }`, `paymentMethod: { etiket: 'Ödeme yöntemi', secenekler: { cash: 'Nakit', transfer: 'Havale/EFT', card: 'Kart' }, yok: 'Belirtilmedi' }`, `counterparty: { etiket: 'Karşı taraf', yerTutucu: 'Tedarikçi ya da ödeyen (isteğe bağlı)' }`; `duzenleBaslik: 'Gider Kaydını Düzenle'` / `'Gelir Kaydını Düzenle'`; `guncelle: 'Değişiklikleri Kaydet'`; `guncellendi: 'Gider kaydı güncellendi.'` / `'Gelir kaydı güncellendi.'`; `kopyaBaslik: 'Gider Kaydını Kopyala'` / `'Gelir Kaydını Kopyala'`.
- `belge`: `etiket: 'Belge dosyası'`, `sec: 'Dosya seç'`, `degistir: 'Değiştir'`, `kaldir: 'Kaldır'`, `goruntule: 'Belgeyi görüntüle'`, `ipucu: 'PDF, JPG, PNG ya da WebP · en fazla 10 MB'`, `yok: 'Dosya yok'`, `kaldirildiNotu: 'Kaydedince mevcut dosya silinecek.'`, `boyut: (mb: string) => \`${mb} MB\``.
- `liste` ve `gelirListe`: `eylemler: 'Eylemler'`, `eylemAria: (description: string) => \`${description} kaydı için eylemler\``, `duzenle: 'Düzenle'`, `kopyala: 'Kopyala'`, `filtre: { grup: 'Grup', tumGruplar: 'Tüm gruplar', kalem: 'Kalem', tumKalemler: 'Tüm kalemler', arama: 'Ara', aramaYerTutucu: 'Açıklama, karşı taraf, belge no', temizle: 'Süzgeci temizle' }`, `toplamEtiket: (count: number, tutar: string) => \`${count} kayıt · ${tutar}\``, `bosFiltre: { baslik: 'Bu süzgeçle kayıt yok', aciklama: 'Süzgeci değiştirin ya da temizleyin.' }`.
- `kalemler` (Koşu D paneli): `tetik: 'Kalemler'`, `baslik: 'Gelir-Gider Kalemleri'`, `aciklama: 'Formlarda seçilecek kalemler. Sistem kalemleri silinmez; pasifleştirebilir ya da adını değiştirebilirsiniz.'`, `sekme: { gider: 'Gider kalemleri', gelir: 'Gelir kalemleri' }`, `yeni: 'Yeni kalem'`, `duzenle: 'Düzenle'`, `aktif: 'Aktif'`, `aktifAria: (etiket: string) => \`${etiket} kalemini aktif tut\``, `sistem: 'Sistem'`, `thp: 'Hesap kodu'`, `form: { baslik: 'Kalem', duzenleBaslik: 'Kalemi Düzenle', alanlar: { grup: 'Grup', etiket: 'Kalem adı', aciklama: 'Açıklama', varsayilanBelgeTuru: 'Varsayılan belge türü', thpKodu: 'Tekdüzen hesap kodu' }, kaydet: 'Kaydet', basarili: 'Kalem kaydedildi.', tavan: 'Okul başına en fazla 100 özel kalem eklenebilir.' }`, `bos: 'Bu türde kalem yok.'`.
- `excel`: `tetik: 'Excel\'e aktar'`, `tumKampusler: 'Tüm kampüsler'`, `basarili: 'Defter indirildi.'`, `hata: 'Defter oluşturulamadı. Tekrar deneyin.'`, `sayfa: { gelir: 'Gelir', gider: 'Gider' }`, `kolonlar: { tarih: 'Tarih', kalem: 'Kalem', grup: 'Grup', thp: 'THP kodu', aciklama: 'Açıklama', karsiTaraf: 'Karşı taraf', odemeYontemi: 'Ödeme yöntemi', belgeTuru: 'Belge türü', belgeNo: 'Belge no', dosya: 'Dosya', tutar: 'Tutar (₺)' }`, `dosyaVar: 'Var'`, `dosyaYok: 'Yok'`, `toplam: 'TOPLAM'`, `baslikSatirlari: (okul: string, donem: string, kampus: string) => [\`Gelir-Gider Defteri — ${okul}\`, \`Dönem: ${donem}\`, \`Kampüs: ${kampus}\`]`.
- `mapFinanceError`: `nesne_bulunamadi` eşlemesi eklenir.

### B7 — Testler

- `apps/web/tests/functions/finance-documents-yol.test.ts` (yeni; import `'../../../../supabase/functions/manage-finance-documents/yol'`): `financePathOlustur` biçimi; `parseFinancePath` geçerli income/expense; 3 ya da 5 segment → null; scope `'drivers'` → null; uuid dışı segment → null; uzantı `exe` → null; 513 karakter → null; `dosyaAdiTemizle('fatura/ocak.pdf')` → `'fatura_ocak.pdf'`; kontrol karakteri silinir; boş → null; 130 karakter → son 120.
- `apps/web/tests/features/finance-donem.test.ts` (yeni): altı seçenek sabit `bugun = new Date(2026, 9, 15)` (15 Ekim 2026) ile: bu-ay `2026-10-01..2026-10-15`; gecen-ay `2026-09-01..2026-09-30`; son-3-ay `2026-08-01..2026-10-15`; son-12-ay `2025-11-01..2026-10-15`; egitim-yili (`'2026-2027'`) `2026-08-01..2027-07-31`; ozel ters verilince yer değiştirir; ocak kenarı (`new Date(2026, 0, 3)`: gecen-ay `2025-12-01..2025-12-31`); `egitimYiliAraligi('bozuk')` bugünden türetir.
- `apps/web/tests/features/finance-api.test.ts`: `TAM_GIRDI`'ye `kalem: 'gida-alimi'`; `saveExpense` payload'ında `kalem` var, `category` YOK, `paymentMethod` verilmeyince anahtar yok, `counterparty: ''` verilince anahtar yok; `saveExpense(orgId, girdi, 'id-1')` → `p_expense: 'id-1'`; `financeKeys.expenses('org-1', 'loc-2', {start, end})` → 7 eleman; `fetchExpenses` aralıkla `gte`/`lte` çağrılır; `fetchFinanceItems` select + sıralama; `saveFinanceItem` `thpKodu: ''` omit; `sikKullanilanKalemler` sıklık ve eşitlik; `uploadFinanceDocument` yanlış tür → `gecersiz_girdi` ve `functions.invoke` ÇAĞRILMAZ; başarılı akışta `invoke` iki kez (request-upload, finalize) + `uploadToSignedUrl` bir kez.

### Kabul ölçütleri — B

1. `npx -y deno@2.9.6 check supabase/functions/manage-finance-documents/index.ts` çıkış 0 (`PIPESTATUS[0]`).
2. `grep -c "destekKesmeKodu(" supabase/functions/manage-finance-documents/index.ts` → 3; `grep -c "'destek_oturumu_yasak'" …` → 0; `grep -c "adminlerVeMuhasebe" …` ≥ 1; `grep -c "console.error" …` ≤ 2 ve `grep -n "console.error" …` satırlarında `path` ya da `file_name` geçmez.
3. `cd apps/web && npx vitest run tests/functions/finance-documents-yol.test.ts tests/features/finance-donem.test.ts tests/features/finance-api.test.ts tests/ef-cors-guard.test.ts tests/functions/destek-kesme-bekci.test.ts tests/routes/finance-analytics.test.tsx tests/routes/dashboard.test.tsx` → yeşil; kırmızı-önce: yol ve dönem testleri modül yazılmadan KIRMIZI (komut + özet raporda); bekçi testleri EF eklenmeden önce 25/13/36 ile yeşil, eklendikten sonra eski sayılarla KIRMIZI, güncel sayılarla YEŞİL.
4. `npx tsc --noEmit` → 0; `npx eslint src/features/finance/api.ts src/features/finance/donem.ts src/features/finance/messages.ts` → 0.
5. `git diff --name-only` yalnız Kapsam B.

### Kapsam — B

`supabase/functions/manage-finance-documents/yol.ts`, `supabase/functions/manage-finance-documents/index.ts`, `apps/web/tests/functions/finance-documents-yol.test.ts`, `apps/web/tests/ef-cors-guard.test.ts`, `apps/web/tests/functions/destek-kesme-bekci.test.ts`, `apps/web/src/features/finance/donem.ts`, `apps/web/src/features/finance/api.ts`, `apps/web/src/features/finance/messages.ts`, `apps/web/tests/features/finance-api.test.ts`, `apps/web/tests/features/finance-donem.test.ts`.

Önerilen bölme: Sonnet-A EF ikilisi + yol testi + iki bekçi; Sonnet-B dönem + api + messages + iki test. Arayüz: EF aksiyon gövdeleri ve dönüşleri §B2'de; istemci sabitleri §B5'te.

### Yasaklar — B

`supabase/migrations/**`, `supabase/tests/**`, `packages/shared/**`, `apps/web/src/features/finance/components/**`, `apps/web/src/routes/**`, `apps/web/tests/routes/**`, diğer EF'ler, `_shared/**`, `config.toml`.

### Fable kapısı — B

Build + lint + tam vitest + `check:bundle`; `supabase start`, `docker restart supabase_edge_runtime_anaokulu`; demo kurucu oturumuyla `manage-finance-documents` `sign-view` için var olmayan yol → 400 `gecersiz_girdi` (EF ayakta kanıtı). Uçtan uca yükleme Koşu E'de.

**Sonuç (`wf_15a22ed0-fd0`, 2026-10-01): KABUL tur 1**, 7 ajan; commit `feat(g99-b)` `2abfdbb5`. Kapılar: deno check 0, tsc 0, build 0, lint 0, tam vitest 472 / 8310, bundle 243,26 KB; yerel EF dumanı: EF dizini yığın başlatıldıktan sonra doğduğu için `docker restart` yetmedi ("Function not found"), yığın `stop` + `start` ile yenilendi; bozuk yol 400 `gecersiz_girdi`, oturumsuz 401 `yetkisiz`, bilinmeyen aksiyon 400, biçimi geçerli ama başka okula ait yol 401 (rol kapısı yolun org kimliğine bakar — kapı metnindeki "var olmayan yol → 400" yalnız bozuk biçim için doğrudur). Tur 0 ret: `tests/features/sayfa-aciklama-uzunlugu.test.ts:183` eski sayfa açıklamasını bekliyordu (bölme notunun önceden bildirdiği EKSİK BEKÇİ) — DEVİR Sonnet-B tur 1, kapsam 10 → 11 dosya; finalize dosya-kolonu update'i yarış korumasız (Sonnet-A, düşük) → update `.eq('file_path', eski)` / `.is('file_path', null)` + `.select('id')`, 0 satırda satır kullanıcı istemcisiyle yeniden okunur, güncel yol aynı değilse yeni nesne silinir, eski dosyaya ve audit'e dokunulmaz, 409 `gecersiz_durum` (B2 finalize satırı buna göre güncellendi). Kartın eklediği savunmalar: request-upload org/kayıt kimliği küçük harfe çevrilir (`file_path` CHECK `uuid::text` küçük harfle LIKE); delete update'i `.eq('file_path', path)`; finalize payload yalnız üç dosya kolonu; `GECIS_TAMAMLANAN_EFLER` listesine EF eklendi. Fable bulguları (düşük): (1) `kalemler.form.baslik` plan 'Kalem' / koşu metni 'Yeni Kalem' çelişkisi — kod 'Kalem', karar Koşu C öncesi kullanıcı sorusunda; (2) `ekle.aciklama` / `gelirEkle.aciklama` / `gelirListe.aciklama` yalnız üç gelir grubunu sayıyor ve 'kategorize' diyor — aynı soruda; (3) `help-center/icerik/konular-yonetici.ts` `yonetici-gelir-gider` konusu bayat ("Son 12 ay", "kategoriyi girin") — D3'e ek önerisi; (4) plan/spec metni uygulananla uzlaştırıldı (bu satırlar: B1 U+007F, B3 GECIS listesi, B4 `bugun?`, spec §6.1 `donem.ts`). Opus'un kapsam dışı önerisi (düşük): `tests/dekont-bucket-guard.test.ts`'e `finance-documents` için kalıcı bekçi (literal `from('finance-documents')` hiçbir kaynakta yok; `storage.from(FINANCE_BUCKET)` zincirinin tek devamı `uploadToSignedUrl`) — Koşu D sorusunda.

## 5. Koşu C — Ekran: formlar, kalem seçici, belge alanı, defterler, dönem, filtre

### C1 — `@shared/finance` geçişi kapanır (tek dosya, Sonnet-A)

`giderSchema`/`gelirSchema`: `category` KALDIRILIR; `kalem: z.string().regex(FINANCE_ITEM_SLUG_PATTERN, 'Kalem seçin')` ZORUNLU. Geçiş yorumu silinir. (`finance-api.test.ts` `TAM_GIRDI`'den `category` düşer — Sonnet-A, aynı kart.)

`apps/web/tests/shared/finance.test.ts` (Sonnet-A, aynı kart; kullanıcı onayı 2026-10-02): `giderSchema`/`gelirSchema` bölümlerindeki `valid` fikstürlerinden `category` düşer, `kalem: 'gida-alimi'` / `kalem: 'nakdi-bagis'` gelir; "geçersiz kategori reddedilir" → "desen dışı kalem reddedilir" (`'Büyük Harf'`, `'ab'`, 41 karakter, `''` → 'Kalem seçin'); "her 7 kategori slug'u tek tek geçerli" (:142) ve "her 4 kategori slug'u …" (:336) → "`FINANCE_ITEM_SLUG_PATTERN`'e uyan kalem geçer" (3 ve 40 karakter sınır değerleri, rakam ve tire); "eksik alan (category yok)" (:160) → "(kalem yok)"; :198 `category: valid.category` → `kalem: valid.kalem`; gelir "geçersiz kategori — aidat DAHİL (K-A1)" (:330) → aidat kuralı artık katalogda yaşar (K-G99-5), test desen dışı kalemi ölçer; :269 başlığı "9 yazılabilir kategorinin etiketleri INCOME_CATEGORIES İLE BİREBİR AYNI". Grup listesi (`EXPENSE_CATEGORY_SLUGS`/`INCOME_CATEGORY_SLUGS`) iddiaları DEĞİŞMEZ; test sayısı azalmaz.

### C2 — Kalem seçici (Sonnet-A)

`apps/web/src/features/finance/components/kalem-secici.tsx`:

```ts
export interface KalemSeciciProps {
  tur: FinanceItemTur; items: ReadonlyArray<FinanceItem>; sikKullanilanlar: ReadonlyArray<string>;
  value: string; onChange: (slug: string) => void; onBlur?: () => void;
  id?: string; error?: boolean; 'aria-describedby'?: string; disabled?: boolean;
}
export function KalemSecici(props: KalemSeciciProps): JSX.Element;
export function kalemGruplari(tur, items, sikKullanilanlar, secili): { baslik: string; kalemler: FinanceItem[] }[]; // saf, test edilir
```
Radix `Select` + `SelectGroup`/`SelectLabel`; gruplar: "Sık kullanılanlar" (aktif ve listede olanlar, sıklık sırası, boşsa grup yok) → tur'un grup listesi sırasında, her grupta aktif kalemler `sira` artan; seçili değer pasif bir kalemse o kalem kendi grubunda `etiket + ' ' + pasif` metniyle gösterilir (başka pasif kalem gösterilmez). `data-testid="kalem-secici"`. Etiket metinleri `FINANCE_METIN.ekle.alanlar.kalem` (gelirde `gelirEkle`).

### C3 — Belge dosyası alanı (Sonnet-A)

`apps/web/src/features/finance/components/belge-dosyasi-alani.tsx`:

```ts
export interface BelgeDosyasiAlaniProps {
  mevcutDosyaAdi?: string; mevcutKaldirildi: boolean; secilen: File | null;
  onSec: (file: File) => void; onSecimiKaldir: () => void; onMevcutKaldir: () => void; onMevcutGeriAl: () => void;
  onGoruntule?: () => void; goruntuleniyor?: boolean; id?: string;
}
export function dosyaOnKontrol(file: File): 'ok' | 'tur' | 'boyut'; // FINANCE_DOC_ACCEPT_TYPES / FINANCE_DOC_MAX_BYTES
```
Üç görünüm: seçili dosya (ad + boyut MB, "Kaldır"); mevcut dosya (ad, "Belgeyi görüntüle", "Değiştir" `FileTrigger`, "Kaldır" → `kaldirildiNotu` + "Geri al"); boş (`FileTrigger` "Dosya seç" + `ipucu`). `FileTrigger accept="application/pdf,image/jpeg,image/png,image/webp"`; ön kontrol başarısızsa `toast.error` (`hatalar.dosyaTuru`/`dosyaBoyutu`) ve `onSec` çağrılmaz. `data-testid="belge-dosyasi-alani"`.

### C4 — Formlar (Sonnet-A)

`gider-formu.tsx` / `gelir-formu.tsx` prop'ları:

```ts
export interface GiderFormuProps { orgId: string; items: ReadonlyArray<FinanceItem>; sikKullanilanlar: ReadonlyArray<string>; kayit?: ExpenseRow; kopya?: ExpenseRow; onBasari?: () => void; }
```
- Varsayılanlar: `kayit` → tüm alanlar satırdan; `kopya` → satırdan, `expenseDate` bugün, `documentNo: ''`, dosya yok; aksi boş (`kalem: ''`).
- Alan sırası ve davranış spec §6.2: `KalemSecici` (`onChange`: `kalem` set; grup pili `items`ten türetilir; `documentType` kalemin `varsayilanBelgeTuru`su ile GÜNCELLENİR, kullanıcı sonra değiştirebilir; `description` boşsa kalem etiketiyle doldurulur) → grup pili (`EXPENSE_CATEGORY_ACCENT_CLASSES[grup]`, `data-testid="grup-pili"`) → açıklama → tutar → tarih → belge türü + no → ödeme yöntemi (`Select`, "Belirtilmedi" = `''` sentinel YOK: Radix boş dize kabul etmez, `'yok'` sentinel değeri `undefined`e çevrilir — G66 dersi) → karşı taraf → `BelgeDosyasiAlani`.
- Kaydet: `saveExpense(orgId, values, kayit?.id ?? null)` → `id`; sonra sırayla: `mevcutKaldirildi && kayit?.filePath` → `deleteFinanceFile(kayit.filePath)`; `secilen` → `uploadFinanceDocument(orgId, 'expense', id, secilen)`. Dosya adımı hata verirse `toast.error(hatalar.belgeYuklenemedi)` ama liste invalidate edilir ve `onBasari` çağrılır (kayıt var). Başarı metni `ekle.basarili` / `ekle.guncellendi`.
- Invalidate: `financeKeys.expenses(orgId)` öneki + `['org', orgId, 'finance', 'summary']`.
- Düğme metni: yeni/kopya `ekle.kaydet`, düzenleme `ekle.guncelle`. `data-testid` kökleri değişmez (`gider-formu-karti`).

### C5 — Filtre, dönem seçici, defterler (Sonnet-B)

`apps/web/src/features/finance/filtre.ts` (saf):
```ts
export interface DefterFiltresi { grup: string; kalem: string; arama: string; } // '' = tümü
export const BOS_FILTRE: DefterFiltresi;
export function defterFiltrele<T extends { category: string; kalem?: string; description: string; counterparty?: string; documentNo?: string }>(rows: readonly T[], filtre: DefterFiltresi): T[];
// arama: `turkishSearchVariants(term)` varyantlarından herhangi biri, küçük harfe indirgenmiş description/counterparty/documentNo içinde geçiyorsa
export function toplamTutar(rows: readonly { amount: number }[]): number;
```
`components/defter-filtre.tsx`: `DefterFiltreProps { tur: FinanceItemTur; items; filtre; onChange(filtre); idOneki: string }` — Grup `Select` (tümü + grup listesi), Kalem `Select` (tümü + seçili grubun aktif kalemleri; grup boşsa tüm aktif kalemler), arama `Input` (300 ms debounce YOK — anlık, liste küçük), "Süzgeci temizle" ghost düğme (filtre boş değilse). `data-testid={\`defter-filtre-${idOneki}\`}`.

`components/donem-secici.tsx`: `DonemSeciciProps { secim: DonemSecimi; onSecim(s): void; ozel: FinansDonemi; onOzel(d): void }` — `Select` + `secim === 'ozel'` iken iki `DatePicker` (`disableFuture` yok). `data-testid="donem-secici"`.

`gider-listesi.tsx` / `gelir-listesi.tsx` prop'ları: `+ items?: ReadonlyArray<FinanceItem>` (varsayılan `[]`), `+ onDuzenle?(row)`, `+ onKopyala?(row)`, `+ filtre?: DefterFiltresi`, `+ onFiltreChange?(filtre: DefterFiltresi): void` (ikisi birlikte verilirse denetimli; verilmezse bileşen kendi `useState(BOS_FILTRE)` durumunu tutar — mevcut testler ve showcase prop'suz çalışır; rota ikisini verir ki Excel aynı süzgeci kullansın). İçerik: `DefterFiltre` (kart başlığının altında), sayaç `toplamEtiket(filtrelenmis.length, formatTutar(toplamTutar(filtrelenmis)))`, satırda kalem pili (`kalemEtiketi(items, row.kalem) ?? grup etiketi`, grup tonu) + grup metni (kalem varsa `text-caption` ikinci satır), tarih, belge rozeti (`row.filePath` → `Button variant="ghost"` "Belgeyi görüntüle" → `signFinanceFileView` + `window.open(url, '_blank', 'noopener,noreferrer')`, yükleniyor durumu; yoksa nötr `belge.yok`; tür·no metni mevcut rozet olarak kalır), karşı taraf (varsa), kampüs pili, tutar, `DropdownMenu` (`aria-label={eylemAria(description)}`; `Düzenle`, `Kopyala`, ayraç, `Sil`). `onDuzenle`/`onKopyala` verilmemişse o kalemler render edilmez. Süzgeç sonucu boşsa `bosFiltre` + temizle.

### C6 — Rota (Sonnet-B)

`apps/web/src/routes/finance/analytics.tsx`:
- Durum: `donemSecim` (`VARSAYILAN_DONEM`), `ozelAralik` (`sonOnIkiAyAraligi()`), `formSheet: { tur: 'gelir' | 'gider'; kayit?: Row; kopya?: Row } | null`, `giderFiltre`/`gelirFiltre` (`BOS_FILTRE`; listelere `filtre` + `onFiltreChange` olarak verilir).
- `const { yil: cariYil } = useCariYil(orgId)`; `const aralik = useMemo(() => donemAraligi(donemSecim, new Date(), cariYil, ozelAralik), …)`.
- Sorgular: summary `financeKeys.summary(orgId, aralik.start, aralik.end, kampus)`; expenses/incomes `financeKeys.expenses(orgId, kampus, aralik)` + `fetchExpenses(orgId, kampusFiltresi(...), aralik)`; `itemsQuery` `financeKeys.items`. Yükleniyor/hata dörtlüsüne `itemsQuery` katılır.
- Başlık eylemleri: `DonemSecici` + Gelir Ekle + Gider Ekle (Kalemler ve Excel Koşu D'de).
- Listelere `items`, `onDuzenle` (→ `setFormSheet({ tur, kayit })`), `onKopyala` (→ `{ tur, kopya }`); tek `Sheet` başlığı `formSheet`e göre (`ekle.baslik` / `duzenleBaslik` / `kopyaBaslik`); `sikKullanilanlar = sikKullanilanKalemler(expenses)` (gelirde `incomes`).
- `kirilim` ve grafik bölümleri aralığı alır (`FinansGrafikler` yalnız metin değişikliği — `nakitAciklama` artık "Seçili dönem").

### C7 — Testler

- `apps/web/tests/features/finance-kalem-secici.test.tsx` (yeni): `kalemGruplari` sık kullanılanlar üstte, pasif seçili kalem `(pasif)` ile görünür, pasif seçili değilse yok, grup sırası `EXPENSE_CATEGORY_SLUGS` sırası; bileşen: seçince `onChange(slug)`.
- `apps/web/tests/features/finance-belge-dosyasi.test.tsx` (yeni): üç görünüm; `dosyaOnKontrol` tür/boyut; 11 MB dosya seçilince `onSec` çağrılmaz ve toast metni görünür; mevcut dosyada "Kaldır" → not + "Geri al".
- `apps/web/tests/features/finance-filtre.test.ts` (yeni): grup/kalem/arama (İ/ı varyantı: `'İLAÇ'` araması `'ilaçlama'` satırını bulur), `toplamTutar`.
- `apps/web/tests/routes/finance-analytics.test.tsx`: mock'lara `fetchFinanceItems` (varsayılan: `[{ slug:'gida-alimi', tur:'gider', grup:'mutfak-gida', etiket:'Gıda ve mutfak malzemesi', aciklama:null, varsayilanBelgeTuru:'fatura', thpKodu:'790', sistemTuru:true, aktif:true, sira:10 }, { slug:'elektrik', … 'fatura-kira' …}, { slug:'nakdi-bagis', tur:'gelir', grup:'bagis', … 'makbuz' …}]`), `uploadFinanceDocument`, `deleteFinanceFile`, `signFinanceFileView`; `vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: () => ({ yil: '2026-2027', kaynak: 'ayar', isPending: false }) }))`. Yeni testler: (1) dönem "Bu ay" seçilince `fetchFinanceSummary` ve `fetchExpenses` yeni aralıkla çağrılır; (2) gider formunda kalem seçilince belge türü kalemin varsayılanına döner ve açıklama kalem adıyla dolar; kaydet → `saveExpense(orgId, {… kalem:'elektrik', documentType:'fatura' …}, null)`; (3) dosya seçip kaydet → `saveExpense` sonra `uploadFinanceDocument('org-1','expense', <dönen id>, file)`; (4) `uploadFinanceDocument` reddedilince `hatalar.belgeYuklenemedi` toast'ı ve Sheet kapanır; (5) satır menüsü "Düzenle" → Sheet başlığı `duzenleBaslik`, alanlar dolu, kaydet → `saveExpense(…, EXPENSE_ID_1)`; (6) "Kopyala" → başlık `kopyaBaslik`, tarih bugün, belge no boş, kaydet → `saveExpense(…, null)`; (7) mevcut dosyalı satırı düzenleyip "Kaldır" → kaydet → `deleteFinanceFile(filePath)`; (8) belge rozeti "Belgeyi görüntüle" → `signFinanceFileView(filePath)` ve `window.open` (spy); (9) grup süzgeci seçilince yalnız o gruptaki satırlar; (10) mevcut gider/gelir ekle+sil testleri kalem seçimiyle güncellenir. Kırmızı-önce: 1–9 üretim değişikliğinden önce kırmızı.
- `finance-analytics-kart.test.tsx` ve `finance-bos-durum-eylemleri.test.tsx`: `fetchFinanceItems` mock'u + `useCariYil` mock'u eklenir; iddialar değişmez.

### C8 — Metinler ve showcase (Sonnet-A; kullanıcı onayı 2026-10-02)

- `apps/web/src/features/finance/messages.ts` — YALNIZ şu anahtarlar (accent `Record`ları ve diğer anahtarlar DEĞİŞMEZ):
  - `kalemler.form.baslik`: `'Kalem'` → `'Yeni Kalem'` (kullanıcı kararı; düzenleme başlığı 'Kalemi Düzenle' kalır).
  - `kalemler.form` köküne `vazgec: 'Vazgeç'` (D1 `KalemFormu`nun listeye dönüş düğmesi — Koşu D `messages.ts`'e dokunamaz).
  - `ekle.aciklama` → `'Kalem seçip tutarı ve belge bilgisini girin; fatura ya da makbuz dosyası ekleyebilirsiniz.'`
  - `gelirEkle.aciklama` → `'Aidat dışı gelirler için kalem seçip tutarı ve belge bilgisini girin; makbuz dosyası ekleyebilirsiniz.'` (K-G99-5: aidat/yemek/servis Aidat modülünde).
  - `gelirListe.aciklama` → `'Okul adına girilmiş aidat dışı gelir kayıtlarının listesi.'`
  - `ekle.alanlar.paymentMethod.secenekler` ve `gelirEkle.alanlar.paymentMethod.secenekler`: literal `{ cash: 'Nakit', transfer: 'Havale/EFT', card: 'Kart' }` → `PAYMENT_METHOD_LABEL` (`import { PAYMENT_METHOD_LABEL } from '@shared/fees'`) — tek etiket kaynağı; Aidat ekranları, D2 Excel ve D3 dışa aktarma aynı 'Havale' etiketini kullanır.
  - `gelirListe` üstündeki "Belge kolonu/rozeti YOK" yorumu kaldırılır (C5 gelir listesine belge rozeti geliyor); dosya başı yorumu gerekiyorsa buna göre düzeltilir.
- `apps/web/src/routes/dev/showcase/operasyon-section.tsx`: `ExampleCard title="7 sabit kategori — accent-pill, semantic tone DEĞİL"` → `"Gider grupları — accent-pill, semantic tone DEĞİL"` (sayı başlıkta yinelenmez); :125-129 yorumu "Kaynağın 7 sabit gider kategorisi (:1275-1281) …" → G99 ile 14 gider grubu (`EXPENSE_CATEGORIES`, `@shared/finance`), accent eşlemesi `EXPENSE_CATEGORY_ACCENT_CLASSES` (temizlik-hijyen accent-pink — G10 raporunda belgeli). Başka değişiklik yok.

### Kabul ölçütleri — C

1. `cd apps/web && npx vitest run tests/features/finance-kalem-secici.test.tsx tests/features/finance-belge-dosyasi.test.tsx tests/features/finance-filtre.test.ts tests/routes/finance-analytics.test.tsx tests/routes/finance-analytics-kart.test.tsx tests/features/finance-bos-durum-eylemleri.test.tsx tests/features/finance-api.test.ts tests/routes/dashboard.test.tsx tests/design-guard.test.ts tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/shared/finance.test.ts` → yeşil; kırmızı-önce kanıtları raporda; `grep -c "category" apps/web/tests/shared/finance.test.ts` → 0 ve `grep -c "7 kategori\|4 yazılabilir\|4 kategori" apps/web/tests/shared/finance.test.ts` → 0 (yorum dahil).
2. `grep -rc "category" apps/web/src/features/finance/components/gider-formu.tsx apps/web/src/features/finance/components/gelir-formu.tsx` → her dosyada 0 (yorum dahil; grup pili `grup` adını kullanır).
3. `grep -c "<button\|<input" apps/web/src/features/finance/components/*.tsx` → 0 her dosyada (ham eleman yok; `FileTrigger` kullanılır).
4. `grep -c "window.open(url, '_blank', 'noopener,noreferrer')" apps/web/src/features/finance/components/gider-listesi.tsx apps/web/src/features/finance/components/gelir-listesi.tsx` → her dosyada 1.
5. `npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0.
6. Opus kapısı: `npm run build` → `npx -y supabase@2.116.0 db reset` → `docker restart supabase_edge_runtime_anaokulu` → `npx playwright test --config=e2e/playwright.config.ts e2e/operasyon.spec.ts e2e/muhasebe.spec.ts` — `operasyon.spec` Senaryo 1 bu koşuda HENÜZ kalem seçmez; Opus bu iki spec'i koşar ve `operasyon.spec` KIRMIZI ise bunu beklenen durum olarak raporlar (Koşu E'de güncellenir), `muhasebe.spec` yeşil olmalıdır. Diğer spec'ler koşulmaz.
7. `git diff --name-only` yalnız Kapsam C.
8. §C8: `grep -c "Yeni Kalem" apps/web/src/features/finance/messages.ts` → 1; `grep -c "Havale/EFT" apps/web/src/features/finance/messages.ts` → 0; `grep -c "kategorize" apps/web/src/features/finance/messages.ts` → 0; `grep -c "vazgec:" apps/web/src/features/finance/messages.ts` ≥ 1; `grep -c "7 sabit kategori" apps/web/src/routes/dev/showcase/operasyon-section.tsx` → 0; `cd apps/web && npx vitest run tests/features/sayfa-aciklama-uzunlugu.test.ts tests/features/finance-donem.test.ts tests/functions/yardim-icerik.test.ts` → yeşil.

### Kapsam — C

Sonnet-A: `packages/shared/src/finance.ts`, `apps/web/tests/features/finance-api.test.ts` (yalnız `category` düşmesi), `apps/web/src/features/finance/components/kalem-secici.tsx`, `belge-dosyasi-alani.tsx`, `gider-formu.tsx`, `gelir-formu.tsx`, `apps/web/tests/features/finance-kalem-secici.test.tsx`, `finance-belge-dosyasi.test.tsx`, `apps/web/src/features/finance/messages.ts` (yalnız §C8 anahtarları), `apps/web/src/routes/dev/showcase/operasyon-section.tsx` (yalnız §C8), `apps/web/tests/shared/finance.test.ts` (yalnız §C1).
Sonnet-B: `apps/web/src/features/finance/filtre.ts`, `components/defter-filtre.tsx`, `components/donem-secici.tsx`, `gider-listesi.tsx`, `gelir-listesi.tsx`, `finans-grafikler.tsx` (yalnız metin anahtarı), `apps/web/src/routes/finance/analytics.tsx`, `apps/web/tests/features/finance-filtre.test.ts`, `apps/web/tests/routes/finance-analytics.test.tsx`, `finance-analytics-kart.test.tsx`, `apps/web/tests/features/finance-bos-durum-eylemleri.test.tsx`.
Arayüzler: §C2–§C5 prop imzaları ve `data-testid`ler; Sonnet-B rotada `GiderFormu`/`GelirFormu`yu §C4 prop'larıyla çağırır, Sonnet-A listeleri DEĞİŞTİRMEZ.

### Yasaklar — C

`messages.ts`'te §C8 dışındaki anahtarlar ve accent `Record`ları (eksik anahtar → raporun `engeller` alanı); `api.ts`, `donem.ts`; `supabase/**`; `components/ui/**`; `app.css`; e2e; dashboard; `data-export/**`; Kalemler paneli ve Excel (Koşu D).

**Sonuç (`wf_879b8c54-487`, 2026-10-02): KABUL tur 0**, 4 ajan; commit `feat(g99-c)` `a7c24b37`. Kapılar: tsc 0, build 0, lint 0, tam vitest 475 / 8409, bundle 243,29 KB; Opus kapısı `db reset` + e2e `muhasebe.spec` yeşil, `operasyon.spec` Senaryo 1 beklenen kırmızı; Fable görsel turu (dev sunucu, demo kurucu, 1280 / 360 / 320 px): sayfa, form Sheet'i ve gruplu kalem listesi tasarım sistemiyle uyumlu. Devir yok. Sonnet-B'nin işi güvenlik sınıflandırıcısı zaman aşımına uğradığı için Fable tarafından elle incelendi (`filtre.ts`, `defter-filtre.tsx`, `donem-secici.tsx`, `analytics.tsx`, `gider-listesi.tsx`; şüpheli kalıp taraması temiz). Düşük bulgular (kabulü etkilemedi): (1) 320 px'te kalem seçici ve defter süzgeci Kalem Select listeleri sağdan 27 px taşıyor (en uzun etiket 40 karakter; Fable turunda doğrulandı) — §5b C-D1; (2) `hatalar.belgeYuklenemedi` metni düzenlemede ve dosya silme hatasında yanlış bilgi veriyor ('Kayıt eklendi…') — §5b C-D1. Bölme notu plan boşlukları: C7 `finance-bos-durum` mock'u gereksizdi (dosya değişmedi); `gelirListe`de `belge` kökü yok (liste üst düzey `belge.yok`/`goruntule` kullanır); showcase `GiderListesi`yi render etmiyor (statik pill'ler); `finans-grafikler.tsx` yalnız :65 yorumu; `api.ts` :219-222 yorumu ve `kalem ?? ''` C1 sonrası bayat; `messages.ts` tüketicisiz anahtarlar (`ekle.alanlar.category`, `gelirEkle.alanlar.category`, `liste.silAria`, `gelirListe.silAria`, `liste.sayacEtiket`, `gelirListe.sayacEtiket`); E1 kartındaki 'Havale/EFT' → 'Havale' (bu commit). Bölmede verilen arayüz kararları (Koşu E kartı buna göre yazılır): her kalem listede TEK kez (sık kullanılanlardaki kalem kendi grubunda yinelenmez); dosya adımı hatasında yalnız `belgeYuklenemedi` toast'ı; kopyada pasif kalem boş başlar; gelir defterine tür·no rozeti; dönem bağımlı sorgular `keepPreviousData`; K-A1 rota testi gelir süzgeci Grup Select'ine (10 seçenek, Aidat yok) ve kalem seçicisine taşındı; `toplamTutar` kuruşa yuvarlar; `data-testid`: `kalem-secici` SelectTrigger'da, `donem-secici` kökte, `defter-filtre-gider`/`defter-filtre-gelir` kökte, `grup-pili`, `belge-dosyasi-alani` (içinde tek file input); `DefterFiltre` boş defterde de görünür.

## 5b. Koşu C-D1 — Koşu C düşük bulguları (kullanıcı kararı 2026-10-02: "Hemen C-D1 koşusu")

### C-D1-1 — Select listesi 320 px'te taşmasın (Sonnet-A)

- `apps/web/src/components/ui/select.tsx`: `SelectContent` sınıf dizgisine `max-w-[var(--radix-select-content-available-width)]` eklenir (Radix popper değişkeni; mevcut `min-w-[var(--radix-select-trigger-width)]` ile AYNI kalıp — rastgele px yok). Başka değişiklik yok: `SelectItem`in genel yüksekliği ve diğer sınıflar AYNEN (öbür ekranların Select'leri etkilenmez).
- `apps/web/src/features/finance/components/kalem-secici.tsx` ve `apps/web/src/features/finance/components/defter-filtre.tsx` (Grup ve Kalem Select'leri): uzun etiket satır kaydırır — `SelectItem`'a `className="h-auto min-h-11 whitespace-normal"` (ui `cn` birleştirmesi `h-11`i ezmiyorsa eşdeğer bir yol; tailwind-merge yoksa `SelectItem`'a ui'de `className` zaten geçiriliyor). Tetikteki seçili metin taşmaz (`SelectValue` kapsayıcısında `truncate` varsa korunur).
- Ölçüm (Opus kapısı, gerçek tarayıcı, `npm run build` + `npx vite preview --port 4173`, demo kurucu, görünüm alanı 320 × 740): Gider Ekle → `[data-testid="kalem-secici"]` tıklanır → `[role="listbox"]` `getBoundingClientRect().right` ≤ 320 ve en uzun etiket ('Kutlama, mezuniyet ve yıl sonu gösterisi') tamamen görünür (satır kaydırmış, kesilmemiş); aynı ölçüm `[data-testid="defter-filtre-gider"]` içindeki Kalem Select'i için; 1280 px'te kalem listesi genişliği tetik genişliğinden küçük DEĞİL (gerileme yok).

### C-D1-2 — Belge hata metinleri duruma göre (Sonnet-A metin + formlar; Sonnet-B testler)

- `apps/web/src/features/finance/messages.ts` `hatalar`: `+ belgeGuncellenemedi: 'Kayıt güncellendi ancak belge yüklenemedi. Kaydı düzenleyerek belgeyi tekrar ekleyebilirsiniz.'`, `+ belgeKaldirilamadi: 'Kayıt güncellendi ancak eski belge kaldırılamadı. Kaydı düzenleyerek tekrar deneyin.'`; `belgeYuklenemedi` metni AYNEN (yalnız yeni kayıt / kopya). Başka anahtar değişmez.
- `gider-formu.tsx` / `gelir-formu.tsx`: dosya adımlarının hatası duruma göre seçilir — yükleme (`uploadFinanceDocument`) hatası: `kayit` varsa `belgeGuncellenemedi`, yoksa `belgeYuklenemedi`; yalnız silme (`deleteFinanceFile`) hatası: `belgeKaldirilamadi`; ikisi de hata verirse yükleme metni öncelikli (tek toast). Silme hatası yükleme adımını ENGELLEMEZ (finalize eski dosyayı zaten değiştirir). Liste invalidate + `onBasari` davranışı AYNEN; başarı toast'ı dosya hatasında basılmaz (Koşu C kararı).
- `apps/web/tests/routes/finance-analytics.test.tsx` (Sonnet-B; kırmızı-önce): (a) düzenlemede dosya seçip kaydet, `uploadFinanceDocument` reddedilince `hatalar.belgeGuncellenemedi` görünür, `belgeYuklenemedi` ve `guncellendi` görünmez, Sheet kapanır; (b) mevcut dosyalı satırı düzenle → Kaldır → kaydet, `deleteFinanceFile` reddedilince `hatalar.belgeKaldirilamadi` görünür, Sheet kapanır; (c) mevcut (4) numaralı test (yeni kayıtta `belgeYuklenemedi`) AYNEN yeşil. `apps/web/tests/features/finance-kalem-secici.test.tsx` (Sonnet-B): seçeneklerin `whitespace-normal` sınıfını taşıdığı iddiası (jsdom'da sınıf varlığı; piksel ölçümü Opus kapısında).

### C-D1-3 — `api.ts` bayat geçiş kalıntısı (Sonnet-B)

- `apps/web/src/features/finance/api.ts`: `saveExpense`/`saveIncome` üstündeki "Geçiş tipinde kalem isteğe bağlı… Koşu C kalemi zorunlu yapar" yorumları C1 sonrasına göre yazılır (kalem ZORUNLU, şema `FINANCE_ITEM_SLUG_PATTERN`); `kalem: input.kalem ?? ''` → `kalem: input.kalem` (iki yerde). Yük (payload) değişmez; `apps/web/tests/features/finance-api.test.ts` yalnız tsc gerektirirse dokunulur.

### Kabul ölçütleri — C-D1

1. `cd apps/web && npx vitest run tests/routes/finance-analytics.test.tsx tests/features/finance-kalem-secici.test.tsx tests/features/finance-api.test.ts tests/design-guard.test.ts tests/features/sayfa-aciklama-uzunlugu.test.ts` → yeşil; yeni iddialar kırmızı-önce (komut + özet raporda).
2. `grep -c "radix-select-content-available-width" apps/web/src/components/ui/select.tsx` → 1; `grep -c "belgeGuncellenemedi:" apps/web/src/features/finance/messages.ts` → 1; `grep -c "belgeKaldirilamadi:" apps/web/src/features/finance/messages.ts` → 1; `grep -c "belgeGuncellenemedi" apps/web/src/features/finance/components/gider-formu.tsx` ≥ 1 ve `gelir-formu.tsx` ≥ 1; `grep -c "belgeKaldirilamadi" …gider-formu.tsx` ≥ 1 ve `gelir-formu.tsx` ≥ 1; `grep -c "kalem ?? ''" apps/web/src/features/finance/api.ts` → 0; `grep -c "whitespace-normal" apps/web/src/features/finance/components/kalem-secici.tsx` ≥ 1 ve `defter-filtre.tsx` ≥ 1.
3. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0.
4. Opus kapısı: TAM `npx vitest run` → yeşil; `npm run build` → 0; §C-D1-1 ölçümü gerçek tarayıcıda (320 px iki liste, 1280 px gerileme yok) rapora sayıyla.
5. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam C-D1; `git diff --check` temiz.

### Kapsam — C-D1

Sonnet-A: `apps/web/src/components/ui/select.tsx`, `apps/web/src/features/finance/components/kalem-secici.tsx`, `apps/web/src/features/finance/components/defter-filtre.tsx`, `apps/web/src/features/finance/messages.ts`, `apps/web/src/features/finance/components/gider-formu.tsx`, `apps/web/src/features/finance/components/gelir-formu.tsx`.
Sonnet-B: `apps/web/tests/routes/finance-analytics.test.tsx`, `apps/web/tests/features/finance-kalem-secici.test.tsx`, `apps/web/src/features/finance/api.ts`, `apps/web/tests/features/finance-api.test.ts` (yalnız gerekiyorsa).
Arayüz: yeni iki anahtar adı ve formların hata seçim kuralı §C-D1-2'de; Sonnet-B testleri bu adlara göre yazar, Sonnet-A'yı beklemez.

### Yasaklar — C-D1

`supabase/**`, `packages/shared/**`, `apps/web/e2e/**`, `docs/**`, `components/ui/` altındaki diğer dosyalar, `routes/**`, `gider-listesi.tsx`, `gelir-listesi.tsx`, `donem.ts`, `donem-secici.tsx`, `filtre.ts`, `data-export/**`; `messages.ts`'te §C-D1-2 dışındaki anahtarlar; Sonnet hiçbir veritabanı, tam vitest, `npm run build`, e2e KOŞMAZ.

**Sonuç (`wf_a3129b03-14b`, 2026-10-02): KABUL tur 0**, 4 ajan; commit `fix(g99-c-d1)` `28704a53`. Kapılar: tsc 0, build 0, lint 0, tam vitest 475 / 8414, bundle 243,30 KB. Opus ölçümü (vite preview, 320 × 740): kalem seçici listesi sol 10 / sağ 310 (genişlik 300 = kullanılabilir alan), en uzun etiket iki satırda tam görünür; defter süzgeci Kalem listesi aynı; tetikler 44 px tek satır (üç nokta); 1280 px'te gerileme yok (liste ≥ tetik genişliği). Fable, Opus'un 320 px ekran görüntüsünü doğruladı. Devir yok. Plan uzlaştırması (Fable bulguları, düşük): (1) C-D1-3 'finance-api.test.ts yalnız tsc gerektirirse dokunulur' yanlıştı — `kalem ?? ''` kalkınca :228 ve :611 'tip dışı çağrıda p_data.kalem boş dize gider' testleri kırıldı; silinmeden aynı sıkılıkta yeni sözleşmeye yazıldı (`toBeUndefined` + JSON telinde anahtar yok; 102 test aynı); (2) C-D1-1 'SelectValue kapsayıcısında truncate varsa korunur' varsayımı tutmadı — Radix 2.3.7 `SelectValue` `className`/`style`ı yok sayar; kesme üç tetikte `<span className="min-w-0 truncate">` sarmalayıcısıyla yapıldı; (3) bölme kartı 'kapsamdaki 10 dosyanın hepsi CRLF' demişti, gerçekte 3'ü CRLF 7'si LF — Sonnet'ler dosya başına korudu; ders: satır sonu `git ls-files --eol` ile ölçülür (Git Bash'te metin kipinde satır sonu karakteri sayan grep yanıltır). Opus'un kapsam dışı notu: 'Kaldır + yeni dosya' aynı oturumda UI'dan seçilemiyor (`belge-dosyasi-alani.tsx` kaldırıldı görünümünde dosya girişi yok) — iki hata birden dalı kod okunarak doğrulandı.

## 6. Koşu D — Kalemler paneli, Excel defteri, dışa aktarma, seed, yardım konusu

### D1 — Kalemler paneli (Sonnet-A)

`components/kalem-formu.tsx`: `KalemFormuProps { orgId: string; tur: FinanceItemTur; kalem?: FinanceItem; onBasari(): void }` — react-hook-form + `financeItemSchema`; alanlar grup (`Select`, düzenlemede `disabled`), etiket, açıklama (`Textarea`), varsayılan belge türü, THP kodu; `saveFinanceItem(orgId, { slug: kalem?.slug, tur, grup, etiket, aciklama, varsayilanBelgeTuru, thpKodu, aktif: kalem?.aktif ?? true, sira: kalem?.sira ?? 0 })`; `gecersiz_durum` → `kalemler.form.tavan` toast'ı; başarıda `financeKeys.items` invalidate.

`components/kalem-katalog-sheet.tsx`: `KalemKatalogSheetProps { orgId: string; items: ReadonlyArray<FinanceItem>; acik: boolean; onAcikChange(acik: boolean): void }` — `Sheet` (`sm:w-[28rem]` YAZILMAZ; mevcut `sm:w-96` kalır), `Tabs` gider/gelir, grup başlıklı liste (`SelectLabel` değil; `h3` + `ul`), satır: etiket, `Sistem` nötr rozet (sistem_turu), belge türü, THP kodu, `Switch` (`aria-label={aktifAria(etiket)}`, değişince `saveFinanceItem` tam yük `aktif` tersine; yükleniyorken disabled), "Düzenle" (iç `KalemFormu` görünümü), üstte "Yeni kalem". `data-testid="kalem-katalog-sheet"`.

Rota: başlık eylemlerine `kalemler.tetik` düğmesi + `KalemKatalogSheet`.

### D2 — Excel defteri (Sonnet-B)

`apps/web/src/features/finance/finans-excel.ts` (saf, `lib/excel.ts` tipleri):
```ts
export interface DefterSatiri { tarih: Date; kalem: string; grup: string; thp: string; aciklama: string; karsiTaraf: string; odemeYontemi: string; belgeTuru: string; belgeNo: string; dosya: string; tutar: number; }
export function defterSatirlari(rows: ReadonlyArray<ExpenseRow | IncomeRow>, items: ReadonlyArray<FinanceItem>, tur: FinanceItemTur): DefterSatiri[]; // tarih artan; etiketler FINANCE_METIN + EXPENSE/INCOME_CATEGORIES + PAYMENT_METHOD_LABEL
export function defterKolonlari(): ExcelKolon<DefterSatiri>[]; // 11 kolon, tutar 'sayi', tarih 'tarih'
export function toplamSatiri(rows: readonly DefterSatiri[]): DefterSatiri; // kalem = FINANCE_METIN.excel.toplam, tutar toplam, diğerleri ''
export async function finansDefteriIndir(opts: { okulAdi: string; donemOzeti: string; kampusAdi: string; start: string; end: string; incomes; expenses; items }): Promise<void>; // bosWorkbook → sayfaEkle(Gelir: baslikSatirlari + defterKolonlari + [...defterSatirlari, toplamSatiri]) → sayfaEkle(Gider) → workbookIndir(workbook, `gelir-gider-defteri_${start}_${end}`)
```
`components/excel-aktar-dugmesi.tsx`: `ExcelAktarDugmesiProps { okulAdi; donemOzeti; kampusAdi; start; end; incomes; expenses; items }` — `Button variant="secondary"` `excel.tetik`, `loading`, başarıda `toast.success(excel.basarili)`, hatada `excel.hata`. `data-testid="excel-aktar"`. Rota başlığa ekler ve `incomes={defterFiltrele(incomes, gelirFiltre)}`, `expenses={defterFiltrele(expenses, giderFiltre)}` geçirir (spec §7: defterdeki süzgeç dışa aktarmaya uygulanır; `kampusAdi` seçili kampüs adı ya da `kirilim.kolonlar.kampus` için "Tüm kampüsler" metni — `FINANCE_METIN.excel.tumKampusler: 'Tüm kampüsler'` anahtarı Koşu B'de eklenir).

### D3 — Veri dışa aktarma, seed, yardım konusu (Sonnet-B)

- `apps/web/src/features/data-export/paketler.ts`: `MALI_INCOMES`/`MALI_EXPENSES` select dizgisine `kalem,payment_method,counterparty,file_name` (gidere ayrıca `location_id,document_type,document_no`); kolonlar `K('kalem', ham('kalem'))`, `K('payment_method', enumEt('payment_method', ODEME_YONTEMI_ETIKETLERI))` (`PAYMENT_METHOD_LABEL`'den), `K('counterparty', ham('counterparty'))`, `K('file_name', ham('file_name'))`; yeni sayfa `MALI_FINANCE_ITEMS = sayfa('mali.finance_items', 'finance_items', 'slug,tur,grup,etiket,aciklama,varsayilan_belge_turu,thp_kodu,sistem_turu,aktif,sira,created_at,updated_at,organization_id', 'slug', [K('slug', ham('slug')), K('tur', ham('tur')), K('grup', ham('grup')), K('etiket', ham('etiket')), K('aciklama', ham('aciklama')), K('varsayilan_belge_turu', enumEt('varsayilan_belge_turu', BELGE_TURU_ETIKETLERI)), K('thp_kodu', ham('thp_kodu')), K('sistem_turu', ham('sistem_turu')), K('aktif', ham('aktif')), K('sira', sayi('sira'), 'sayi'), K('created_at', tarih('created_at'), 'tarih'), K('updated_at', tarih('updated_at'), 'tarih'), ...idKolonlari()])` — `silinmisSutunu` argümanı VERİLMEZ (tabloda soft-delete yok); `apps/web/src/features/data-export/messages.ts` `sayfaAdlari`na `'mali.finance_items': 'Gelir-Gider Kalemleri'`; aynı dosyada `sutunlar` sözlüğüne yeni kolon anahtarlarının Türkçe başlıkları (`kalem` 'Kalem', `counterparty` 'Karşı taraf', `file_name` 'Belge dosyası', `payment_method` 'Ödeme yöntemi' (yoksa), `slug` 'Kalem kodu', `tur` 'Tür', `grup` 'Grup', `etiket` 'Kalem adı', `varsayilan_belge_turu` 'Varsayılan belge türü', `thp_kodu` 'Tekdüzen hesap kodu', `sistem_turu` 'Sistem kalemi', `aktif` 'Aktif', `sira` 'Sıra' — `data-export-paketler.test.ts` 'Sütun başlığı kapsama bekçisi' ham anahtar döndürmez), dosya başı '34 DONMUŞ sayfa id'si … tam 34 kayıt' yorumu 35'e; `paketler.ts` :1127 '34 donmuş id kümesinin' yorumu 35'e; sayfa `MALI_EXPENSES`'ten sonra paket listesine eklenir. `apps/web/tests/features/data-export-paketler.test.ts` (kullanıcı onayı 2026-10-02): `kimlik: 'mali'` `sayfaIdleri` listesine `'mali.finance_items'` (`'mali.expenses'`ten sonra) ve '34 donmuş id' başlığı/yorumları 35'e; iddialar gevşetilmez. Testler: `apps/web/tests/features/data-export-api.test.ts` ve `data-export/*.test.tsx` içinde sayfa sayısını ya da kolon listelerini sabitleyen iddialar yeni değerlerle güncellenir (gerekçe yorumda).
- `supabase/seed.sql`: üç demo gidere `kalem` (`gida-alimi`, `elektrik`, `kirtasiye`), `document_type`/`document_no` (`fatura`, `DEMO-G-00{1,2,3}`), `payment_method` (`transfer`, `transfer`, `card`), `counterparty` (`Demo Market`, `Demo Enerji`, `Demo Kırtasiye`); iki demo gelir (`nakdi-bagis` 2.500,00 makbuz `DEMO-B-001` bu ay 6. gün; `kermes-geliri` 4.200,00 makbuz `DEMO-K-001` geçen ay 12. gün; `location_id` trigger'dan; `on conflict (id) do nothing`; id'ler `90000000-9999-0000-0002-00000000000{1,2}`).
- `supabase/functions/help-center/icerik/konular-muhasebe.ts` `muhasebe-gelir-gider`: `ozet: 'Seçili dönemin aidat tahsilatını, diğer gelirleri ve giderleri grafik ve defter olarak inceleyebilir, kayıtlara belge ekleyebilirsiniz.'`; `adimlar` (≤ 6): 1 menüden ekranı açın; 2 dönem seçin; 3 Gider Ekle / Gelir Ekle ile kalem seçin, tutar ve belge bilgisini girin, isterseniz belge dosyasını ekleyin; 4 satır menüsünden düzenleyin, kopyalayın ya da silin; 5 Kalemler ile okulunuza özel kalem ekleyin; 6 Excel'e aktar ile defteri indirin. `etiketler`: `['Gelir-Gider', 'Gider Ekle', 'Gelir Ekle', 'Kalemler', 'Excel\'e aktar']`; `anahtarlar` + `'kalem', 'belge', 'excel'`.
- `supabase/functions/help-center/icerik/konular-yonetici.ts` `yonetici-gelir-gider` (kullanıcı onayı 2026-10-02): `ozet` → `'Seçili dönemin aidat tahsilatını, diğer gelirleri ve okul giderlerini grafik ve defter olarak inceler, kayıtlara belge ekleyebilirsiniz.'`; `adimlar` muhasebe konusuyla AYNI altı adım; `etiketler` `['Gelir-Gider', 'Gider Ekle', 'Gelir Ekle', 'Kalemler', 'Excel\'e aktar']`; `anahtarlar` + `'kalem', 'belge', 'excel'`; `baslik`, `roller`, `grup`, `ekran` KALIR. Başka konuya dokunulmaz.

### D4 — Testler

- `apps/web/tests/features/finance-kalem-katalog.test.tsx` (yeni): sekme geçişi; gruplu liste; Switch → `saveFinanceItem(orgId, {... aktif:false ...})`; "Yeni kalem" → form → kaydet → `saveFinanceItem` `slug` olmadan; "Düzenle" → `slug` ile, grup disabled; `gecersiz_durum` → tavan toast'ı.
- `apps/web/tests/features/finance-excel.test.ts` (yeni): `defterSatirlari` etiket çözümü (kalem yoksa grup etiketi, THP boş), tarih artan; `toplamSatiri`; `defterKolonlari` 11 kolon; `finansDefteriIndir` `lib/excel` mock'uyla iki `sayfaEkle` + bir `workbookIndir(…, 'gelir-gider-defteri_2026-10-01_2026-10-31')`; boş kümede yalnız toplam satırı.
- Rota testine: Kalemler düğmesi paneli açar; Excel düğmesi `finansDefteriIndir` çağırır (mock).
- `apps/web/tests/functions/yardim-icerik.test.ts` yeşil (adım ≤ 6, etiket var).

- Sonnet-B: `apps/web/tests/dekont-bucket-guard.test.ts` (kullanıcı onayı 2026-10-02; Koşu B denetçi önerisi): `finance-documents` kovası için AYNI `SRC` kör taramasıyla iki yeni iddia — `/from\(\s*['"]finance-documents['"]\s*\)/` hiçbir kaynakta geçmez; `/\.storage\s*\.\s*from\(\s*FINANCE_BUCKET\s*\)\s*\.\s*([a-zA-Z]+)/g` zincirinin tek devamı `uploadToSignedUrl`; `FINANCE_BUCKET` sabitinin `features/finance/api.ts`'te tanımlı olduğu kör-tarama sigortası; pozitif/negatif mekanizma öz-testi. Mevcut `payment-receipts` iddiaları DEĞİŞMEZ; dosya başı yorumu iki kovayı anlatır.

### Kabul ölçütleri — D

1. `cd apps/web && npx vitest run tests/features/finance-kalem-katalog.test.tsx tests/features/finance-excel.test.ts tests/routes/finance-analytics.test.tsx tests/features/data-export-api.test.ts tests/features/data-export-paketler.test.ts tests/features/data-export-uret.test.ts tests/features/data-export tests/functions/yardim-icerik.test.ts tests/design-guard.test.ts tests/features/kart-basligi-paritesi.test.ts` → yeşil; kırmızı-önce kanıtları raporda.
2. `grep -c "sayfaEkle(" apps/web/src/features/finance/finans-excel.ts` → 2; `grep -c "import .* from 'exceljs'" apps/web/src/features/finance/finans-excel.ts` → 0 (yalnız `import type` serbest: `grep -c "import type" …` ≤ 1).
3. `grep -c "90000000-9999-0000-0002-000000000001" supabase/seed.sql` → 1; `grep -c "DEMO-G-001" supabase/seed.sql` → 1; `grep -c "gida-alimi" supabase/seed.sql` → 1; `grep -c "'mali.finance_items'" apps/web/src/features/data-export/paketler.ts apps/web/src/features/data-export/messages.ts` → her dosyada 1.
4. `npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0.
5. Opus kapısı: `npm run build` → `db reset` (seed) → `test db` (40/81/136/137 seed'den etkilenmez) → `docker restart supabase_edge_runtime_anaokulu` → `npx playwright test --config=e2e/playwright.config.ts e2e/muhasebe.spec.ts e2e/veri-disa-aktarma.spec.ts e2e/yardim-merkezi.spec.ts` → yeşil.
6. `git diff --name-only` yalnız Kapsam D.

7. Ekler (2026-10-02): `cd apps/web && npx vitest run tests/dekont-bucket-guard.test.ts tests/functions/yardim-icerik.test.ts tests/functions/yardim-konu-sec.test.ts` → yeşil (bekçi iddiaları kırmızı-önce: geçici bir `from('finance-documents')` literaliyle kırmızı görülür, kaldırılır — komut + özet raporda); `grep -c "kategoriyi girin" supabase/functions/help-center/icerik/konular-yonetici.ts` → 0; `grep -c "Seçili dönemin" supabase/functions/help-center/icerik/konular-yonetici.ts` → 1; `npx -y deno@2.9.6 check supabase/functions/help-center/index.ts` çıkış 0.
### Kapsam — D

Sonnet-A: `apps/web/src/features/finance/components/kalem-formu.tsx`, `kalem-katalog-sheet.tsx`, `apps/web/src/routes/finance/analytics.tsx`, `apps/web/tests/features/finance-kalem-katalog.test.tsx`, `apps/web/tests/routes/finance-analytics.test.tsx`.
Sonnet-B: `apps/web/src/features/finance/finans-excel.ts`, `components/excel-aktar-dugmesi.tsx`, `apps/web/tests/features/finance-excel.test.ts`, `apps/web/src/features/data-export/paketler.ts`, `apps/web/src/features/data-export/messages.ts` (`sayfaAdlari` + `sutunlar` yeni anahtarları + 34 → 35 yorumu), `apps/web/tests/features/data-export-api.test.ts`, `apps/web/tests/features/data-export-paketler.test.ts`, `apps/web/tests/features/data-export/*.test.tsx`, `supabase/seed.sql`, `supabase/functions/help-center/icerik/konular-muhasebe.ts`, `supabase/functions/help-center/icerik/konular-yonetici.ts` (yalnız `yonetici-gelir-gider`), `apps/web/tests/dekont-bucket-guard.test.ts`.
Arayüz: `ExcelAktarDugmesi` prop'ları §D2'de; Sonnet-A rotaya `<ExcelAktarDugmesi … />` koyar, Sonnet-B rotaya DOKUNMAZ.

### Yasaklar — D

`messages.ts`, `api.ts`, `donem.ts`, formlar, listeler, `supabase/migrations/**`, `supabase/tests/**`, `packages/shared/**`, `lib/excel.ts`, `konular-muhasebe.ts` ve `konular-yonetici.ts` dışındaki yardım konuları ve bu iki dosyadaki diğer konular.

**Sonuç (`wf_3d561424-b78`, 2026-10-02): KABUL tur 0**, 4 ajan; commit `feat(g99-d)` `ad15d103`. Kapılar: tsc 0, build 0, lint 0, deno check 0, tam vitest 477 / 8485, bundle 243,30 KB; Opus kapısı `db reset` + `test db` 142 / 6840 + e2e `muhasebe`/`veri-disa-aktarma`/`yardim-merkezi` 13/13 + gerçek tarayıcıda Kalemler paneli (84 kalem, aktif anahtarı gerçek RPC ile) ve iki sayfalı Excel (3 başlık satırı, 11 kolon, TOPLAM; ExcelJS ile okundu), 320 px'te taşma yok. Devir yok. Bölme Opus'unun kanıtlı plan düzeltmeleri: katalog sayfası 32 → 33 (`data-export-paketler.test.ts` ve `paketler.ts` :994), `aciklama` `sutunlar`da yoktu (eklendi), `finance_items`'ta `id` yok → `idKolonlari(false)`, boolean kolonlar `bool()` (Evet/Hayır), Excel tarihleri `Date.UTC` (exceljs seri tarih UTC — yerel gece yarısı bir gün geri görünürdü), `finans-excel.ts` exceljs'ten hiç içe aktarmaz. Fable bulguları: (orta) §7 E1 dosya adı ölçütü `workbookIndir`in eklediği `_<üretim tarihi>` sonekini tanımıyordu — düzeltildi (bu commit); (düşük) yeni kalem formunda Grup seçicisi yer tutucusuz (`messages.ts` yasaktı) → §6b; spec §7 başlık satırları/dosya adı uygulamayla uzlaştırıldı (bu commit); `data-export/api.ts` :176 ve `uret.ts` :27 bayat sayım yorumları → §6b. Opus'un kabul dışı bulguları (düşük/orta): `mali.finance_items` Grup sütunu ham kod (plan `ham('grup')` demişti — plan hatası) → §6b; `sutunlar` yeni başlıkları sözlüğün Title Case düzeninden sapıyor → §6b; seed'in bu-ay satırları ayın ilk günlerinde ileri tarihli kalıp dönemlere girmiyor → §6b; THP alanı `inputMode="decimal"` (tr yerelinde virgül) → §6b. Ayrı iş adayı (G99 dışı, Koşu F'de yalnız not): `features/drivers/components/sofor-ozet-kartlari.tsx` `toExcelTarih` aynı UTC kaymasını taşıyor.

## 6b. Koşu D-D1 — Koşu D düşük/orta bulguları (kullanıcı kararı 2026-10-02: "Hemen D-D1 koşusu")

### D-D1-1 — Dışa aktarma sayfası ve demo verisi (Sonnet-B)

- `apps/web/src/features/data-export/paketler.ts` `MALI_FINANCE_ITEMS`: `K('grup', ham('grup'))` → `K('grup', enumEt('grup', { ...GIDER_KATEGORI_ETIKETLERI, ...GELIR_KATEGORI_ETIKETLERI }))` (iki sözlük :181/:184; `etkinlik` ve `diger` iki listede aynı etiket). `apps/web/tests/features/data-export-paketler.test.ts` ENUM kapsama bekçisine iddia: `mali.finance_items` `grup` kolonu her gider ve gelir grup kodunu etikete çevirir, ham kod dönmez (kırmızı-önce).
- `apps/web/src/features/data-export/messages.ts` `sutunlar`: G99'da eklenen başlıklar sözlüğün Title Case düzenine: 'Ödeme Yöntemi', 'Karşı Taraf', 'Belge Dosyası', 'Kalem Kodu', 'Kalem Adı', 'Varsayılan Belge Türü', 'Tekdüzen Hesap Kodu', 'Sistem Kalemi' (tek sözcüklüler aynen). Testlerde bu metinleri bekleyen iddialar aynı değerlere.
- `supabase/seed.sql`: bu aya düşen demo satırları bugünden ileri tarihli kalmasın — iki gider (`+ interval '4 days'`, `+ interval '17 days'`) ve bir gelir (`+ interval '5 days'`) için `least(current_date, (date_trunc('month', current_date) + interval 'N days')::date)`; geçen ay satırları aynen; yorum güncellenir. Sonnet seed'i KOŞMAZ.
- Bayat yorumlar: `apps/web/src/features/data-export/api.ts` :174-178 ('yalnızca `retention_policies` … 32 katalog tablosu arasında TEK istisna') → `retention_policies` ve `finance_items` (33 katalog sayfası); `apps/web/src/features/data-export/uret.ts` :27 '34+4 sabit ad kümesinde' → '35+4'.

### D-D1-2 — Kalem formu (Sonnet-A)

- `apps/web/src/features/finance/messages.ts` `kalemler.form.alanlar` köküne `grupYerTutucu: 'Grup seçin'` (başka anahtar değişmez).
- `apps/web/src/features/finance/components/kalem-formu.tsx`: Grup `SelectValue placeholder={FINANCE_METIN.kalemler.form.alanlar.grupYerTutucu}`; THP alanındaki `inputMode="decimal"` kaldırılır (metin klavyesi — `THP_KODU_PATTERN` nokta ister, tr yerelinde ondalık klavye virgül verir).
- `apps/web/tests/features/finance-kalem-katalog.test.tsx`: yeni kalem formunda yer tutucu metni görünür; THP girişinde `inputmode` özniteliği yok (kırmızı-önce).

### Kabul ölçütleri — D-D1

1. `cd apps/web && npx vitest run tests/features/data-export-paketler.test.ts tests/features/data-export-api.test.ts tests/features/data-export-uret.test.ts tests/features/finance-kalem-katalog.test.tsx tests/routes/finance-analytics.test.tsx tests/features/sayfa-aciklama-uzunlugu.test.ts tests/design-guard.test.ts` → yeşil; yeni iddialar kırmızı-önce (komut + özet raporda).
2. `grep -c "enumEt('grup'" apps/web/src/features/data-export/paketler.ts` → 1 ve `grep -c "ham('grup')" …paketler.ts` → 0; `grep -c "'Ödeme Yöntemi'" apps/web/src/features/data-export/messages.ts` → 1 ve `grep -c "'Ödeme yöntemi'" …` → 0 (aynı biçimde 'Karşı Taraf', 'Belge Dosyası', 'Kalem Kodu', 'Kalem Adı', 'Varsayılan Belge Türü', 'Tekdüzen Hesap Kodu', 'Sistem Kalemi'); `grep -c "least(current_date" supabase/seed.sql` → 3; `grep -c "32 katalog" apps/web/src/features/data-export/api.ts` → 0; `grep -c "34+4" apps/web/src/features/data-export/uret.ts` → 0; `grep -c "grupYerTutucu" apps/web/src/features/finance/messages.ts` → 1 ve `…kalem-formu.tsx` ≥ 1; `grep -c "inputMode" apps/web/src/features/finance/components/kalem-formu.tsx` → 0.
3. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0.
4. Opus kapısı: TAM `npx vitest run` → yeşil; `npm run build` → 0; `npx -y supabase@2.116.0 db reset` → 0 ve demo okulda bu ayın üç satırı (iki gider, bir gelir) `current_date`i aşmaz (SQL ile ölçülür); `npx playwright test --config=e2e/playwright.config.ts e2e/veri-disa-aktarma.spec.ts e2e/muhasebe.spec.ts` → yeşil; gerçek tarayıcıda (demo kurucu, 'Son 12 ay') gider defteri 3, gelir defteri 2 satır gösterir ve yeni kalem formunda 'Grup seçin' yer tutucusu görünür.
5. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam D-D1; `git diff --check` temiz.

### Kapsam — D-D1

Sonnet-A: `apps/web/src/features/finance/components/kalem-formu.tsx`, `apps/web/src/features/finance/messages.ts` (yalnız `grupYerTutucu`), `apps/web/tests/features/finance-kalem-katalog.test.tsx`.
Sonnet-B: `apps/web/src/features/data-export/paketler.ts`, `apps/web/src/features/data-export/messages.ts`, `apps/web/src/features/data-export/api.ts` (yalnız yorum), `apps/web/src/features/data-export/uret.ts` (yalnız yorum), `apps/web/tests/features/data-export-paketler.test.ts`, `apps/web/tests/features/data-export-api.test.ts` (yalnız gerekiyorsa), `supabase/seed.sql`.

### Yasaklar — D-D1

`supabase/migrations/**`, `supabase/tests/**`, `packages/shared/**`, `apps/web/e2e/**`, `docs/**`, `components/ui/**`, `routes/**`, `finans-excel.ts`, `kalem-katalog-sheet.tsx`, formlar, listeler, `api.ts`, `donem.ts`; `messages.ts`'te `grupYerTutucu` dışındaki anahtarlar; Sonnet hiçbir veritabanı, tam vitest, `npm run build`, e2e KOŞMAZ.

**Sonuç (`wf_2f6a4795-548`, 2026-10-02): KABUL tur 0**, 4 ajan; commit `fix(g99-d-d1)` `82d80ac2`. Kapılar: tsc 0, build 0, lint 0, tam vitest 477 / 8489, bundle 243,27 KB; Opus kapısı `db reset` → SQL ile bu ayın iki gideri ve bir geliri `current_date`i aşmıyor (2026-10-02 = bugün), e2e `veri-disa-aktarma` + `muhasebe` 2/2, gerçek tarayıcıda 'Son 12 ay' gider 3 / gelir 2 satır, yeni kalem formunda 'Grup seçin' yer tutucusu, THP girişinde `inputmode` yok, 320 px'te okunur. Devir yok; Fable bulgusu yok. Bölme notu sayı düzeltmesi: `data-export-paketler.test.ts` BEKLENEN listesi 33 katalog kimliği taşır (35 = 33 + 2 sağlık sayfası; `uret.ts` kümesi 35 + 4 = 39 ad). Opus'un düşük bulgusu (kabulü etkilemedi): `seed.sql` :578-580 yorumu 'hiçbir dönemde görünmezdi' diyor; 'Eğitim yılı' dönemi gelecek Temmuz'da bittiğinden ileri tarihli satırı gösterirdi — plan §6b öncülünden gelen kesin olmayan ifade, Koşu F'de yorum düzeltilir. Kapsam dışı gözlem: `mali.finance_items` `tur` kolonu ham 'gelir'/'gider' (okunur Türkçe; değiştirilmedi).

## 7. Koşu E — Gerçek tarayıcı kapısı

### E1 — `apps/web/e2e/gelir-gider.spec.ts` (Sonnet-A; bu kartta Sonnet kendi spec'ini KOŞABİLİR: `npx playwright test --config=e2e/playwright.config.ts e2e/gelir-gider.spec.ts` — Fable yerel yığını, `db reset`i ve edge runtime yeniden başlatmayı koşudan önce hazırlar)

Seed okulu (`demo` kurucu, `operasyon.spec.ts`'in giriş kalıbı) ile tek `test.describe`, üç test:
1. **Gider → belge → düzenle → kopyala:** `/finance/analytics` aç; `donem-secici` "Bu ay"; Gider Ekle; `kalem-secici` → "Elektrik" (grup pili "Fatura/Kira", belge türü "Fatura"); açıklama `E2E elektrik ${Date.now()}`; tutar 640,25; belge no `E2E-${…}`; ödeme yöntemi "Havale"; karşı taraf "E2E Enerji"; `input[type=file]` `setInputFiles({ name: 'fatura.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%e2e\n') })`; Kaydet → gider defterinde satır `toHaveCount` +1, satırda "Belgeyi görüntüle" düğmesi VAR; satır menüsü → Düzenle → tutar 700 → Değişiklikleri Kaydet → satırda `700,00`; satır menüsü → Kopyala → başlık "Gider Kaydını Kopyala", belge no boş → Kaydet → +1 satır.
2. **Süzgeç, pasif kalem, özel kalem:** Kalemler → Gider → "Elektrik" Switch kapat → form açılınca "Elektrik" listede YOK; Switch aç; "Yeni kalem" → grup "Diğer", ad `E2E özel kalem`, belge "Makbuz", THP `794` → Kaydet; Gider Ekle → kalem `E2E özel kalem` seçilir, belge türü "Makbuz" ön-dolu → Kaydet; defter süzgeci grup "Diğer" → yalnız bu satır(lar); "Süzgeci temizle".
3. **Gelir ve Excel:** Gelir Ekle → kalem "Nakdi bağış" (grup "Bağış", belge "Makbuz") → tutar 1.000 → Kaydet → gelir defterinde satır; `page.waitForEvent('download')` ile "Excel'e aktar" → `download.suggestedFilename()` `/^gelir-gider-defteri_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.xlsx$/ (son tarih `workbookIndir`in eklediği üretim günü, UTC)`.
Locator'lar `getByTestId('gider-listesi-karti')`, `getByRole('dialog')`, `within`, `exact: true`; `data-testid`ler §C/§D'de yazılı.

### E2 — `apps/web/e2e/operasyon.spec.ts` Senaryo 1 (AYNI Sonnet — Koşu E TEK KART: iki spec aynı seed okula yazar, satır sayısı iddiaları paralel koşuda yarışır; Fable kararı 2026-10-02)

Kategori combobox adımı yerine `kalem-secici` ile "Gıda ve mutfak malzemesi" seçilir (grup pili "Mutfak/Gıda"); belge türü artık ön-dolu; geri kalan iddialar (satır sayısı +1, stat artışı) AYNEN. Sonnet-B bu spec'i koşabilir.

### Kabul ölçütleri — E

1. `npx playwright test --config=e2e/playwright.config.ts e2e/gelir-gider.spec.ts e2e/operasyon.spec.ts` → yeşil (Sonnet raporunda komut + özet; Opus tekrar koşar).
2. `grep -c "page.getByText(" apps/web/e2e/gelir-gider.spec.ts` → 0.
3. `cd apps/web && npx tsc --noEmit` → 0 (`tsconfig.json` `include` e2e'yi kapsar); `npx eslint e2e/gelir-gider.spec.ts e2e/operasyon.spec.ts` → 0.
4. Opus kapısı: `db reset` → `test db` → TÜM e2e spec'leri (29 spec; 3 spec seed okula yazar, sıra `db reset` → `test db` → e2e — hafıza dersi).
5. `git diff --name-only` yalnız Kapsam E.

### Kapsam — E

`apps/web/e2e/gelir-gider.spec.ts`, `apps/web/e2e/operasyon.spec.ts`. (Yardımcı gerekiyorsa `apps/web/e2e/helpers/kurulum.ts` yalnız `export` eklenerek — Sonnet-A.)

### Yasaklar — E

Ürün kodu, `supabase/**`, diğer spec'ler, `global-setup.ts`.

**Sonuç (`wf_e7af9270-b89`, 2026-10-02): KABUL tur 0**, 3 ajan (tek kart); commit `test(g99-e)` `396c44dd`. Sonnet kırmızı-önce: `operasyon.spec` Senaryo 1 'Kategori' combobox'ında zaman aşımı; sonra iki spec yeşil. Opus kapısı: `npm run build` 0 → `db reset` 0 → `test db` 142 / 6840 → edge restart → TÜM 29 spec 49 / 49 (4,5 dk; 0 flaky) → `gelir-gider.spec` ikinci koşu 3 / 3; iki e2e bekçisi (`e2e-import-zinciri-bekcisi`, `e2e-fikstur-deseni`) 39 / 39. Fable: tsc 0, lint 0. Devir yok. Kartın plan düzeltmeleri: toast'lar `page.locator('[data-sonner-toaster]').getByText(…, { exact: true }).first()` (sonner 2.0.7'de role=status yok, modal Sheet açıkken kök aria-hidden); kalem anahtarı başarıda toast basmaz → `toBeChecked` beklenir; tutar `640.25` (z.coerce.number; '640,25' NaN); `keepPreviousData` yüzünden dönem değişince geçen ay satırının kaybolması beklenip sayım alınır; ön-doluluk kanıtı 'Makbuz' kalemleriyle (form varsayılanı zaten 'Fatura'); `operasyon.spec` idempotent DEĞİL (Senaryo 2–3 seed'i tüketir) → kapı sırası `db reset` → `test db` → e2e; seed okula yazan spec sayısı 3 → 4 (hafıza `e2e-tum-spec-kapisi` güncellendi). Fable bulgusu (orta, G99 öncesi ürün kusuru): `components/ui/select.tsx` `max-h-96` pencere yüksekliğine bağlı değil — 1280 × 720'de tetik ortadayken 15 seçenekli liste pencereden taşıyor, son seçenek fareyle seçilemiyor (Opus sondası: 'Diğer' y 725–769); spec seçimi klavyeye çevirdi → §7b Koşu F. Opus'un düşük bulguları: Test 2 zaman aşımında 'Elektrik' pasif kalabilir (`test.afterAll` toparlaması) ve kopya toast iddiası eski toast'a çözülebilir (önce `toBeHidden`) → §7b; `operasyon.spec` :12 'expenses a01-a03' bayat → §7b.

## 7b. Koşu F — Süpürme: Select yükseklik kusuru, bayat yorumlar, tüketicisiz anahtar, regresyon testi, spec sağlamlaştırma (kullanıcı kararları 2026-10-02: ayrı koşu + "Hepsini F'ye ekle")

### F1 — Ürün ve paylaşılan kod (Sonnet-A)

- `apps/web/src/components/ui/select.tsx` :82: `max-h-96` → `max-h-[min(24rem,var(--radix-select-content-available-height))]` (Radix popper değişkeni; mevcut `max-w-[var(--radix-select-content-available-width)]` ile aynı kalıp; rastgele px yok; 24 rem = eski 96). Başka değişiklik yok. Ölçüm Opus kapısında (aşağıda).
- `apps/web/src/features/finance/messages.ts`: tüketicisiz `ekle.alanlar.category` (:204) ve `gelirEkle.alanlar.category` (:285) anahtarları ve onları anlatan bayat yorumlar (:212, :290 civarı) silinir — `grep -rn "alanlar.category" apps/web/src apps/web/tests` → 0 ölçülmüştür. `silAria` ve `sayacEtiket` KULLANILIYOR (src 2 / 11 eşleşme) — DOKUNULMAZ. Accent `Record`ları değişmez.
- `packages/shared/src/audit-actions.ts` :572-592 yorumu: `admin_audit_actions()` aynasının anahtar sayısı ve SON create-or-replace tanımını taşıyan migration ÖLÇÜLÜR (`grep -l "admin_audit_actions" supabase/migrations/*.sql | tail -n 1` → bugün `20260924180000_g92_g91_devirleri.sql`; dizideki eleman sayısı o dosyadaki `array[...]` literalinden) ve yorum gerçek değerlerle yazılır ('36 anahtar' ve '`20260924160000_g89_uretilen_belgeler.sql`'e taşındı' ifadeleri güncellenir; `apps/web/tests/shared/platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI = '20260924180000_g92_g91_devirleri.sql'` ile tutarlı). Dizi ve dışa aktarımlar DEĞİŞMEZ.
- `apps/web/tests/features/audit-etiketleri.test.ts`: `kayitTuruEtiketi('income')` → `'Gelir'` ve `kayitTuruEtiketi('finance_item')` → `'Gelir-gider kalemi'` regresyon iddiaları (fonksiyon adı `apps/web/src/features/audit/etiketler.ts`'ten doğrulanır; davranış A-D1'den beri var, kırmızı-önce ARANMAZ). `apps/web/tests/features/finance-kalem-secici.test.tsx`: listbox'ın yeni `max-h` sınıfını taşıdığı iddiası (jsdom'da sınıf varlığı; kırmızı-önce).

### F2 — e2e ve seed yorumu (Sonnet-B; kendi iki spec'ini SIRAYLA koşabilir — `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/gelir-gider.spec.ts e2e/operasyon.spec.ts`; Fable `db reset` + edge restart ile hazırlar)

- `apps/web/e2e/gelir-gider.spec.ts`: (a) `test.afterAll` (taze `browser.newContext()` + sayfa) 'Elektrik' anahtarını aktif duruma getirir (Test 2 zaman aşımında `finally` kapalı sayfada çalışamaz); (b) kopya kaydetmeden önce ilk 'Gider kaydı eklendi.' toast'ının `toBeHidden` olması beklenir ve :39-42 yorumu düzeltilir (asıl kanıt satır sayımı); (c) :276-281 klavye seçimi KALIR (sağlam), yorumu Select düzeltmesine göre güncellenir. İddialar gevşetilmez.
- `apps/web/e2e/operasyon.spec.ts` :8-14 dosya başı yorumu: 'expenses a01-a03' → seed gider kimlikleri `90000000-9999-0000-0001-00000000000{1..3}` (G99 ile kalem/belge/ödeme alanları da seed'de); başka satır değişmez.
- `supabase/seed.sql` :578-580 gider bloğu yorumu: 'ekranın dönemleri bugünde biter … hiçbir dönemde görünmezdi … aylık grafik ve toplamlar değişmez' → 'varsayılan Son 12 ay ile Bu ay ve Son 3 ay dönemleri bugünde biter; ayın ilk günlerinde ileri tarihli satır bu dönemlerde görünmezdi; least() ile kıstırılan tarih yine bu ay içinde kalır, satırın düştüğü ay değişmez' (yalnız yorum; CRLF korunur).
- Ayrı iş adayı (G99 dışı, yalnız NOT — bu koşuda DOKUNULMAZ): `apps/web/src/features/drivers/components/sofor-ozet-kartlari.tsx` `toExcelTarih` yerel gece yarısı Date üretir; exceljs seri tarihi UTC'den hesapladığından İstanbul'da bir gün geri görünür (Koşu D bölme notu 5).

### Kabul ölçütleri — F

1. `cd apps/web && npx vitest run tests/features/audit-etiketleri.test.ts tests/shared/platform-audit-actions.test.ts tests/features/finance-kalem-secici.test.tsx tests/routes/finance-analytics.test.tsx tests/design-guard.test.ts tests/features/sayfa-aciklama-uzunlugu.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts` → yeşil; yeni iddialar (max-h sınıfı) kırmızı-önce.
2. `grep -c "36 anahtar" packages/shared/src/audit-actions.ts` → 0 ve `grep -c "20260924160000_g89_uretilen_belgeler" …audit-actions.ts` → 0 ve `grep -c "20260924180000_g92_g91_devirleri" …audit-actions.ts` ≥ 1; `grep -c "category:" apps/web/src/features/finance/messages.ts` → 0; `grep -c "radix-select-content-available-height" apps/web/src/components/ui/select.tsx` → 1 ve `grep -c "max-h-96" …select.tsx` → 0; `grep -c "afterAll" apps/web/e2e/gelir-gider.spec.ts` ≥ 1; `grep -c "a01-a03" apps/web/e2e/operasyon.spec.ts` → 0; `grep -c "hiçbir dönemde görünmezdi" supabase/seed.sql` → 0.
3. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0; `git diff --check` temiz; satır sonları dosya başına korunur.
4. Opus kapısı: TAM `npx vitest run` → yeşil; `npm run build` → 0 ve `check:bundle` bütçe içinde; `npx -y supabase@2.116.0 db reset` → `test db` → edge restart → TÜM 29 e2e spec → yeşil; Select ölçümü (vite preview, 1280 × 720, demo kurucu, `/finance/analytics` gider süzgeci 'Grup' tetiği pencerenin ortasındayken): `[role="listbox"]` alt kenarı ≤ 720 ve 'Diğer' seçeneği `click({ trial: true })` ile tıklanabilir; 320 × 740'ta liste sağ kenarı ≤ 320 (gerileme yok).
5. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam F.

### Kapsam — F

Sonnet-A: `apps/web/src/components/ui/select.tsx`, `apps/web/src/features/finance/messages.ts`, `packages/shared/src/audit-actions.ts`, `apps/web/tests/features/audit-etiketleri.test.ts`, `apps/web/tests/features/finance-kalem-secici.test.tsx`.
Sonnet-B: `apps/web/e2e/gelir-gider.spec.ts`, `apps/web/e2e/operasyon.spec.ts`, `supabase/seed.sql`.

### Yasaklar — F

Diğer her şey (`supabase/migrations/**`, `supabase/tests/**`, diğer bileşenler, rotalar, formlar, listeler, `api.ts`, `docs/**`, CLAUDE.md, `teknik-mimari.md`); `messages.ts`'te `alanlar.category` dışındaki anahtarlar; Sonnet-A e2e/vitest tam süit/build/db KOŞMAZ; Sonnet-B yalnız kendi iki spec'ini koşar.

**Sonuç (`wf_fae5dfec-848`, 2026-10-02): KABUL tur 0**, 4 ajan; commit `fix(g99-f)` `017e5210`. Opus kapısı: tam vitest 477 / 8493, build 0, bundle 243,29 KB, `db reset` 0, `test db` 142 / 6840, 29 e2e spec 49 / 49; Select ölçümü 1280 × 720 (tetik y 338–382): liste alt kenarı 711 ≤ 720 (eski davranış zorlanınca 770 — ölçüm iki durumu ayırt etti), 'Diğer' `click({ trial: true })` başarılı; 320 × 740 sağ kenar 310. `afterAll` toparlaması zaman aşımı deneyinde çalıştı. `admin_audit_actions()` ölçümü: son tanım `20260924180000_g92_g91_devirleri.sql`, 40 anahtar (SQL ve TS). Fable kendi inceledi (Opus denetçisinin sınıflandırıcı zaman aşımı): sekiz diff satır satır okundu, temiz. Devir yok. Fable bulguları (düşük, plan metni): (1) ölçüt 2'deki dosya geneli `grep -c "20260924160000_g89_uretilen_belgeler" … → 0` karşılanamazdı — :560 ve :656 doğru tarihçe notlarıdır; ölçüt PLATFORM başlık bloğuna daraltılmış sayılır (başlıkta 0); (2) plan öncülü 'silAria / sayacEtiket KULLANILIYOR' yanlıştı — eşleşmeler başka özelliklerin aynı adlı anahtarlarıydı; `FINANCE_METIN.liste.sayacEtiket`, `liste.silAria`, `gelirListe.sayacEtiket`, `gelirListe.silAria` tüketicisiz (dört ölü anahtar; Koşu C bölme notu doğruydu) — kapanış raporunda açık kalem, ayrı küçük iş.

## 8. Kapanış (Fable)

0. Koşu F (§7b) kapanır; hafıza `e2e-tum-spec-kapisi` "4 spec seed okula yazar" (yapıldı 2026-10-02).

**Kapanış kaydı (2026-10-02):** Kapılar (HEAD `017e5210`): tsc 0 · build 0 · lint 0 · bundle 243,29 KB · deno check 0 · tam vitest 477 / 8493 · `db reset` → `test db` 142 / 6840 PASS → tüm e2e 29 spec 49 / 49 (4,6 dk). Doküman: `docs/audit/99-gelir-gider-muhasebe.md`, teknik-mimari §4.6 / §7.2n / §7.2y / §7.2ad / §7.4 / §9.7 / §11.1 #25a / §19 (bu commit), CLAUDE.md damga notu (Koşu A kapanışında), hafıza `g99-gelir-gider-muhasebe` + `e2e-tum-spec-kapisi`. Push ve deploy YOK — kullanıcı kararı. Açık kalemler: dört ölü i18n anahtarı (`FINANCE_METIN.liste/gelirListe.sayacEtiket/silAria`), `sofor-ozet-kartlari.tsx` `toExcelTarih` UTC kayması (G99 dışı), 🔒 kullanıcı adımları (kova kontrolü, THP teyidi, oturumlu canlı duman).
1. Kapılar: build · lint · tsc · tam vitest · `check:bundle` · `db reset` → `test db` → tüm e2e; `deno check` EF.
2. Canlı deneme (yerel): kurucu ve muhasebe oturumuyla ekran turu (320 px dahil), dosya yükleme/görüntüleme/kaldırma, dönem ve süzgeç, Excel'in LibreOffice/Excel'de açılması, Kalemler paneli, veri dışa aktarma paketinde yeni sayfa.
3. Doküman: `teknik-mimari.md` (§4.6 grant notları: `finance_items` service_role revoke + select/insert/update, `expenses` tablo düzeyi service_role UPDATE revoke + üç dosya kolonu grant'ı; §7.2 RPC envanteri; §7.2c audit kataloğu üç aksiyon — Koşu A kapanışında yapıldı; §7.2n DDL + `sira` grup içi kuralı; EF envanteri 26; §9.7/§11.1 #25a; §19 K-G99 satırları + "K-A4 kalktı"), CLAUDE.md "en büyük damga" `20261001110000` (yapıldı), `docs/audit/99-gelir-gider-muhasebe.md`, hafıza `g99-gelir-gider-muhasebe`.
4. Push ve deploy yok; kullanıcı talebini bekler. 🔒 Kullanıcı adımları: canlıda `finance-documents` kovasının deploy ile açıldığının kontrolü (migration), mali müşavirle THP kodu teyidi.

## 8b. Kapanış sonrası düzeltmeler (2026-10-02, kullanıcı "açık kalemleri çözelim")

- **G99-G** `wf_62798e9a-ac3` kabul tur 0 → `fb2f5ff5`: dört ölü anahtar (`liste`/`gelirListe` `sayacEtiket`/`silAria`); `sofor-ozet-kartlari.tsx` `toExcelTarih` `Date.UTC` + `tests/features/drivers-excel-tarih.test.ts` (Europe/Istanbul pinli, pin sigortalı). Denetçi bulguları: zaman damgalı Excel kolonları UTC günü (orta), dört ölü anahtar daha, yoklama 'Gün' metin hücresi → H.
- **G99-H** `wf_88cce2a4-538` kabul tur 0 → `419b4897`: `lib/excel.ts` `hucreDegeri` + `istanbulBugun` (merkezi), yoklama `gunTarihi`, dört ölü anahtar (`aciklama`/`eylemler`); UTC/Istanbul/New York kanıt; e2e analitik/veri-disa-aktarma/veli-portal. Denetçi: platform Excel'i EF'te üretiliyor (orta), dosya adı günü UTC (düşük) → I.
- **G99-I** `wf_d2e436b1-852` kabul tur 0 → `af748672`: `_shared/takvim.ts` (saf) + `tests/functions/takvim.test.ts` (35 iddia, date-utils kopya bekçisi), EF `export-xlsx.ts` `hucreDegeri` + Content-Disposition günü, `workbookIndir` dosya adı İstanbul günü (`split('T')[0]` — ölçüt 2 grep'iyle çelişen plan önerisi), e2e yorumu; deno check 0; plan metni kusurları: boş grep ölçütü ('ÜRETİM günü (UTC)' tabanda 0), eslint EF'e uygulanamaz, 'mevcut mock' yoktu. Denetçi: `platform-admin/api/export.ts` yedek adı ve `parent-portal/api.ts` JSON adı UTC → J.
- **G99-J** `wf_86a36882-992` kabul tur 0 → `1bfd4692`: iki dosya adı İstanbul günü + testler.
- §7 E1 dosya adı notu: son tarih artık İNDİRME günü (İstanbul takvimi; `lib/excel.ts` `workbookIndir` → `istanbulBugun`), regex değişmedi.

## 9. Review Focus

1. **Pasif kalemli eski kayıt düzenlenir.** Beklenen: aynı kalemle kaydedilebilir, seçicide "(pasif)" ile görünür; başka pasif kaleme geçilemez — pgTAP 137 (A4-3) + `finance-kalem-secici.test.tsx` (C7).
2. **Kayıt yazıldı, dosya yüklemesi ağda düştü.** Beklenen: kayıt var, uyarı toast'ı, düzenlemeden dosya eklenir — rota testi (C7 #4).
3. **Özel aralıkta bitiş başlangıçtan önce.** Beklenen: aralık yer değiştirir, sorgu atılır — `finance-donem.test.ts` (B7).
4. **11 MB ya da `.exe` dosya seçilir.** Beklenen: istek atılmaz, Türkçe uyarı — `finance-belge-dosyasi.test.tsx` (C7) + `finance-api.test.ts` `uploadFinanceDocument` ön kontrolü (B7). Sunucu tarafı: EF finalize boyut + magic-byte (deno check + Koşu E dosya PDF başlığı).
5. **Kampüsü kısıtlı muhasebeci başka kampüsün kaydına dosya yükler.** Beklenen: EF `yetkisiz` (kullanıcı istemcisi satırı RLS'ten göremez) — EF `canAccessEntry` kullanıcı istemcisiyle; vitest/pgTAP ölçemez, Opus EF kod denetiminde `serviceClient` ile satır okunmadığını doğrular (`grep -n "canAccessEntry" index.ts` ve gövdesinde `userClient`).
6. **Dönem içinde hiç kayıt yokken Excel.** Beklenen: iki sayfa, başlık satırları ve "TOPLAM 0" — `finance-excel.test.ts` (D4).

## 10. Riskler

| Risk | Erken uyarı | Karşılık |
|---|---|---|
| A→C arası e2e `operasyon.spec` kırmızı penceresi | Koşu C kabul 6 | Beklenen ve raporlanır; Koşu E kapatır; push yok |
| `financeKeys` şekil değişikliği başka tüketiciyi (pano) kırar | Koşu B kabul 3 (`dashboard.test.tsx`) | Pano yalnız `summary` kullanır; `fetchExpenses` üçüncü parametre isteğe bağlı |
| Radix `Select` 60+ öğeli listede mobilde uzun | Koşu C Opus kapısı 360 px görsel turu | Gruplar + sık kullanılanlar; combobox ertelendi (spec §11) |
| `file_path` CHECK'i EF'in yazdığı yolla uyuşmaz | pgTAP 137 CHECK testi + Koşu E yükleme | Yol üreticisi tek yerde (`yol.ts`), CHECK aynı deseni taşır |
| `kart-basligi-paritesi` yeni bileşen başlıklarını reddeder | Koşu C/D kabul 1 | `CardTitle` yalnız `font-display font-bold` ile |
| `destek-kesme-bekci` toplamı Opus ölçümünde farklı çıkar | Koşu B kabul 3 | Sayı `grep -c` ile ölçülür; farkı rapor açıklar, bekçi ölçülen değere çekilir |
| Backfill 84 × okul satırı canlıda uzun sürer | Migration tek transaction, okul sayısı az | Kabul edilir; `on conflict do nothing` idempotent |
