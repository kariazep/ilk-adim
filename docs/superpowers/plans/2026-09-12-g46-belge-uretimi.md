# G46 · Kayıt Belgelerinin Sistemden Üretilmesi — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon)
> dalga dalga koşulur. Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B
> yazar → Opus denetler (en fazla 2 düzeltme turu). Adımlar `- [ ]` kutucuklarıyla izlenir. SDD
> skill'inin kendi ajan dağıtımı KULLANILMAZ. Dalga F yalnız Fable'ın doğrulama + doküman turudur.
> Her dalgada **Sonnet-A kodu, Sonnet-B testleri** yazar (G59 Dalga E kalıbı): iki Sonnet birbirini
> görmez, bu plandaki **Arayüzler** blokları ikisinin ortak sözleşmesidir — isim/prop/testid'ler
> BURADAN okunur, icat edilmez.

**Amaç:** Okulun kesin kayıtta ve her eğitim yılı başında velilere doldurttuğu üç belgeyi — MEB
Yönetmeliği **EK-1 Acil Durumlarda Başvuru Formu**, **Öğrenci Bilgi Formu** (ölçülü alt küme) ve
**EK-2 Okul Öncesi Veli Sözleşmesi** — sistemdeki veriyle önceden doldurulmuş A4 çıktı olarak tekil
ve toplu üretmek; basılan belgeyi tek tıkla G45 evrak takibine (`teslim_edildi`) bağlamak; okulun
sözleşme ek maddelerini sürümlü saklamak.

**Mimari:** Veri katmanı render'dan bağımsız tek DEFINER RPC (`get_registration_form_data(p jsonb)`,
1-100 çocuk, üç form türü, rıza/rol/lokasyon kapıları RPC'de); yeni tablo `contract_terms`
(`legal_texts` kalıbı) + `save_contract_terms`; `communication_logs`'a `kayit_belgesi` türü;
`log_pii_view`'a `guardian × national_id` dalı. Sunum: yeni özellik klasörü
`apps/web/src/features/registration-forms/` — A4 kabuk `FormSayfasi`, üç form bileşeni,
`KayitFormuModal`, toplu baskı düğmeleri; mevzuat metinleri `messages.ts`'te sürüm sabitleriyle.
Yazdırma mevcut ikili (`data-print-area` + `hidden print:block` state kapısı + `belgeAdiylaYazdir`).
Yeni `components/ui` bileşeni YOK, yeni bağımlılık YOK, Edge Function YOK, yeni rota YOK.

**Teknoloji:** React 19 + TanStack Query v5 + react-hook-form/zod + Radix/cva `components/ui/` ·
PostgreSQL/PL-pgSQL + pgTAP · Vitest + Testing Library · Playwright MCP (yalnız Dalga F).

**Spec:** `docs/superpowers/specs/2026-09-12-g46-belge-uretimi-design.md` (Rev. 1, `5df13f45`) —
K-G46-1..5 + E1-E16 bağlayıcı. **Metin kaynağı:** `docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md`
(EK-1 alan yapısı + EK-2 19 madde birebir; kullanıcı 2026-09-12). **Kart:**
`docs/gorev-kartlari/G46-belge-uretimi.md`.

**Spec'ten sapma (planlama kararı):** Spec §13 beş dalga (A-E) sayıyordu; form bileşenleri (C) ile
modal + giriş noktaları (D) tek Workflow'a sığmayacak kadar dosya taşıdığından plan **altı dalgaya**
(A-F) ayrıldı — kapsam ve kabul ölçütleri değişmedi, yalnız bölümleme. Spec §4.3'teki `okul.kampus`
alanı RPC'den ÇIKARILDI: kampüs etiketi bugünkü tüm çıktılarda istemciden gelir
(`features/locations/filter.ts:kampusCiktiEtiketi`, `resmi-yazi-modal.tsx:110` emsali); Dalga F docs
görevi spec'i buna göre düzeltir.

---

## Küresel kısıtlar (spec + CLAUDE.md, her görev için örtük)

- Migration damgaları: dizindeki EN BÜYÜK damga bugün `20260911100000_g59_is_submitted_dusurme.sql`.
  Bu planda ayrılan üç damga: **`20260912100000`** (contract_terms + save_contract_terms),
  **`20260912110000`** (kayit_belgesi log türü + `log_communication` + `log_pii_view`),
  **`20260912120000`** (`get_registration_form_data`). Her migration'ın başında rollback SQL yorumu.
- Fonksiyon yaratan/yeniden tanımlayan HER migration üçlü revoke yazar:
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` +
  `grant execute on function public.<ad>(<imza>) to authenticated, service_role;`
  (`20260904110000_g45_pii_evrak_gorunumu.sql:141-142` BİREBİR). `create or replace` imza DEĞİŞTİRMEZ
  (OVERLOAD yasağı G43).
- **`NOT IN (select …)` YASAK** — `apps/web/tests/migration-not-in-guard.test.ts` `20260908100000`'dan
  büyük damgalı her dosyayı tarar. `log_communication`'ın mevcut gövdesindeki
  `p_location not in (select public.current_location_ids(p_org))` satırı yeniden tanımlanırken
  `not exists` biçimine çevrilir (Görev A1 Adım 2).
- Yeni tablo: RLS AÇIK, `revoke all … from public, anon, authenticated` + açık `grant`; **iki kör-tarama
  bekçisi** zorunlu — `mfa_aal2_kapisi` RESTRICTIVE policy (`66_mfa_aal_politika.sql` assert #11) ve
  `destek_yazma_bekci` statement trigger (`90_g38_destek_oturumu.sql` assert #53); kalıp
  `20260903100000_g45_evrak_katalog_sema.sql:60-86`. Policy'de literal rol YAZILMAZ (`86_g34` assert #12
  sayacı 22'de dondurulmuş) — `role_can(...)` kullanılır.
- Yeni `audit_log` aksiyonu `contract_terms.published` → `packages/shared/src/audit-actions.ts`
  `AUDIT_ACTIONS` dizisine eklenir (`tests/shared/audit-actions.test.ts` migration'ları tarar; eksikse
  KIRMIZI).
- Arayüz metni yalnız `features/registration-forms/messages.ts` (`REGISTRATION_FORMS_METIN`) ve mevcut
  `DOCUMENTS_METIN`/`SETTINGS_METIN`; bileşende Türkçe literal YOK. Ham `<button>`/`<input>` yok; ham hex,
  `dark:`, `w-[…px]`, `bg-white` yok (design-guard); büyük harf CSS `uppercase` ile — `.toUpperCase()`
  YOK (`turkce-yerel-guard`); `Intl…('en-…')` yok. `components/ui/` altına yeni bileşen AÇILMAZ.
- Yazdırma: `[data-print-area]` alanı yalnız `yazdiriliyor` state'i true iken DOM'a girer
  (`print-alanlari.test.tsx` KVKK bekçisi — koşulsuz print alanı YASAK); `DialogContent` `print:hidden`;
  print alanı Dialog'un KARDEŞİ olarak render edilir (`tebligat-modal.tsx:101,183` kalıbı).
- `features/official-letter/*`, `supabase/functions/*`, `document_catalog`/`set_child_document`/
  `get_document_compliance` sözleşmeleri, aidat modeli (`fee_plans`/`invoices` şeması) **DOKUNULMAZ**.
- Veri minimizasyonu: form içeriği SAKLANMAZ; elle alanlar yalnız bellekte; TCKN yalnız sözleşme
  çıktısında ve `log_pii_view` ile; RPC çıktısı Sentry'ye yazılmaz (mevcut redaksiyon kuralı).
- Sonnet'ler `npm run build` KOŞMAZ; yalnız `npx tsc --noEmit` (apps/web), hedefli `npx vitest run
  <dosya>`, `npx -y supabase@2.116.0 db reset` + `npx -y supabase@2.116.0 test db`. Docker kapalıysa
  `%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe` başlatılır, `supabase_db_anaokulu` hazır
  olana dek beklenir. Port bağlanmazsa (`docker port supabase_kong_anaokulu` boş) WinNAT aralığı —
  🔒 kullanıcı adımı (`docs/audit/59` §8), Sonnet raporun `engeller` alanına yazar.
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push YOK. Her dalga TEMİZ ağaçta başlar.
- Dosya satır sonları: repo `core.autocrlf=true`; mevcut dosyalar düzenlenirken satır sonu biçimi
  korunur (CRLF dosyaya LF karışmaz).
- **Dalga A dersi (Opus tur 0, 2026-09-12):** bir `as const` union'a yeni üye eklenince (`COMMUNICATION_LOG_TYPES`,
  `AUDIT_ACTIONS`, `KAYIT_FORMU_SLUGLARI` …) `Record<Tip, …>` tüketici haritaları (`grep -rn "Record<CommunicationLogType\|Record<AuditAction" apps/web/src`)
  ve doküman parite testleri (`tests/shared/audit-katalog-dokuman-paritesi.test.ts` → teknik-mimari §7.2c katalog satırı)
  tsc/vitest'te kırılır — bu dosyalar görev kartının KAPSAMINA baştan yazılır. Kabul ölçütündeki `grep -c` sayıları
  yorum satırlarını da sayar (G59 dersi tekrar): ölçüt "kod içinde N" diye yazılır ya da `grep -v '^\s*--'` ile ölçülür.

---

## Faz 0 — Keşif kanıtları (İzinli API'ler; 2026-09-12, `dev` = `5df13f45`)

Sonnet'ler bu tabloyu okur; burada olmayan bir fonksiyon/kolon/bileşen KULLANILMAZ.

| Nesne | Konum (kanıt) | Not |
|---|---|---|
| `current_role(org uuid)`, `role_can(rol, izin)`, `current_org_ids()`, `current_location_ids(org)`, `current_teacher_child_ids()` | `20260910100000_g58_child_view_kaldir.sql` (role_can matrisi: `org.settings`/`org.admin` = owner,admin; `documents.manage` = owner,admin,teacher; `fees.manage` = owner,admin,accounting) | DEFINER RPC içinde çağrılabilir |
| `aktif_egitim_yili()` → `'YYYY-YYYY'` | `20260903120000_g45_yardimci_ve_toggle.sql:15-30` — Ağustos eşiği (`month >= 8`) | Eğitim yılı penceresi 1 Ağu – 31 Tem |
| `mfa_dogrulanmis_faktor_var()`, `destek_yazma_bekci()` | `20260903100000_g45_evrak_katalog_sema.sql:70-79` kalıbı | yeni tabloya aynen |
| `set_child_document(p jsonb)` DEFINER — kapı sırası rol → abonelik → girdi → katalog → çocuk org → lokasyon → teacher | `20260903120000:41-150`; istemci `features/documents/api.ts:147-158` (`setChildDocument(orgId, childId, {docType, durum})`, `teslim_tarihi` RPC'de bugün) | Teslim tek tık bunu çağırır |
| `get_document_compliance(p jsonb)` DEFINER `stable` — kapılar `gecersiz_girdi`/`yetkisiz`/`abonelik_yok`, roster filtresi | `20260903140000_g45_uyum_duzeltme.sql:55-92` | RPC kalıbı BİREBİR |
| `log_communication(uuid,text,text,text,text,int,uuid default null)` DEFINER — `p_type` beyaz listesi | `20260827100000_g34_log_communication_muhasebe.sql:17-95`; istemci `features/communication/api.ts:70-88` | yeniden tanımlanır (Görev A1) |
| `log_pii_view(uuid,text,uuid,text)` DEFINER — dört `(entity_type, field)` çifti | `20260904110000_g45_pii_evrak_gorunumu.sql:39-142` | beşinci dal eklenir |
| `save_legal_text(p jsonb)` + `legal_texts` | `20260819100000_g26_riza_sema.sql:72-86, 179-272` | `contract_terms`/`save_contract_terms` kopya kaynağı |
| `consents` (`subject_type, subject_id, consent_type, text_version, granted, revoked_at, granted_at`); tek-açık-satır indeksi | `20260804110000_consents.sql:47-68`; RLS SELECT yalnız `org.admin` (`20260808120000:171-175`) | DEFINER içinden okunur |
| EF rıza durumu kuralı `yok`/`bayat`/`gecerli` | `supabase/functions/manage-child-documents/index.ts:309-356` | RPC birebir kopyalar |
| `children` (`first_name,last_name,birth_date,gender,class_id,enrollment_date,status,deleted_at,location_id,special_education,service_route_id`) | `20260727…` + `20260812100000` (location trigger `set_location_default`) + G21/G45 alter'ları | |
| `guardians` (`full_name,phone,email,national_id,occupation,address,deleted_at`) · `child_guardians` (`relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,emergency_priority`) | temel şema `:62-91` + G22 alter (`is_legal_representative`, `emergency_priority`) | `relation` kapalı liste `RELATIONS` (`packages/shared/src/children.ts:10`) |
| `child_contacts` (`name,relationship,phone,can_pickup,status`) | `…:59-75` | yalnız `status='approved'` |
| `child_health_profiles` (`blood_type,allergies text[],allergy_notes,illnesses text[],diet_notes,medication_notes,emergency_notes,special_condition`) | `20260805160000_saglik_sema.sql:24-42` | |
| `fee_plans` (`name,amount,currency,period,academic_year,is_active,location_id`) · `invoices` (`fee_plan_id nullable,due_date,amount,status,deleted_at`) | `20260727224120_fees.sql:10-39`; RLS `fees.manage` + lokasyon (`20260812110000:214-225`) | aidat modeli DEĞİŞMEZ |
| `organizations` (`name,phone,address,city,logo_url`) · `classes.name` · `service_routes.name` | temel şema | |
| `communication_logs` CHECK adı `communication_logs_log_type_check` (satır içi CHECK, Postgres otomatik adı) | `20260806190000_iletisim_logu_sema.sql:70` | Görev A1 Adım 1 doğrular |
| pgTAP fikstür kalıbı (auth.users + organizations + organization_members + subscriptions + classes + children + guardians + child_guardians; JWT: `set local role authenticated; set local request.jwt.claims = '{"sub":"…","role":"authenticated"}'`) | `103_g45_faz3.sql:32-70`, `101_g45_uyum.sql:122-135`; `throws_ok` 4-argüman (`'P0001'`, mesaj) | `108_g46_kayit_belgeleri.sql` |
| `belgeAdiylaYazdir(belgeAdi)` | `apps/web/src/lib/print.ts` | |
| `print.css` — `@page A4 15mm`, `[data-print-area]` beyaz/siyah, `break-after-page` sınıfı Tailwind | `apps/web/src/styles/print.css` | yeni CSS YOK |
| A4 kabuk sınıfları | `features/official-letter/components/belge-govde.tsx:121-127,149` (`mx-auto flex w-full max-w-3xl flex-col gap-6 bg-natural-surface-raised p-8 font-serif sm:p-12`; başlık `border-b-2 border-double border-natural-border pb-2 text-center text-title font-semibold uppercase`) | sınıflar kopyalanır, dosya import EDİLMEZ (E7) |
| `Logo` | `apps/web/src/components/brand/Logo.tsx` (`<Logo size={48} />`) | logo yoksa marka logosu |
| `kampusCiktiEtiketi(locations, activeLocationId)` · `useLocations()` (`locations, activeLocationId`) | `features/locations/filter.ts:47`; `hooks/use-locations.tsx:23-30` | |
| `logCommunication(orgId, logType, action, title, targetSummary, recipientCount)` | `features/communication/api.ts:70` | `'kayit_belgesi'` tipi Görev A2 ile açılır |
| `documentKeys.all/compliance/matrix/catalog` · `setChildDocument` · `DocumentBelgeHucresi` | `features/documents/api.ts:23-42, 43-62, 147` | |
| `CocukEvrakKarti` → `CocukEvrakBelgeKarti` `BelgeKarti aksiyon` yuvası | `features/documents/components/cocuk-evrak-karti.tsx:56-160`; `belge-karti.tsx:46,88` (`aksiyon?: ReactNode`, `readOnly` değilken render) | Giriş noktası 1 |
| `EvrakHucreMenu` (`DropdownMenuItem`ler, `menuAcik` state, `handleDialogOpenChange`) — `EvrakMatrisi`'de render `:594-604` | `evrak-hucre-menu.tsx:45-110`; `evrak-matrisi.tsx:90-104 (props), 594` | Giriş noktası 2 |
| `EvrakOzet` props (`filtreliSatirlar, orgAdi, orgId, kampusEtiketi, logFiltreOzeti`) · toplu tebligat state kapısı + `break-after-page` | `evrak-ozet.tsx:120-210, 285-315` | Toplu baskı slotu |
| Rotalar: `routes/children/detail.tsx` (`canManageDocuments = can('documents.manage')` `:192`; `<CocukEvrakKarti … canManage={canManageDocuments} />` `:901`) · `routes/documents/index.tsx` (`canManage` `:55`, `<EvrakOzet` `:217`, `<EvrakMatrisi` `:233`) | | Modal bu iki rotada mount edilir |
| `HukukiMetinDuzenleyici` (useForm+zod+useMutation+toast, yeni sürüm formu) · `fetchLegalTexts`/`saveLegalText` | `features/privacy/components/hukuki-metin-duzenleyici.tsx:1-60`; `features/privacy/api.ts:386-432` | Ayar kartı kalıbı |
| Ayarlar: `routes/settings/kayit/evrak.tsx` (`SettingsShell`, `usePermission().can('org.settings')`, `id="ayar-belge-katalogu"` sarmalayıcı `:73`) · `AYAR_DIZINI` (`features/settings/ayar-dizini.ts:243-265`) · bekçi `tests/features/ayar-rotalari-bekci.test.ts:220` (**39 kayıt**) ve `:239-249` (çıpa `id="…"` rota dosyasında ya da `features/settings/components/*.tsx` içinde) | | |
| `SETTINGS_METIN.evrak` (`features/settings/messages.ts:154`) | | ayar kartı metinleri buraya |
| Showcase: `routes/dev/showcase.tsx` `SECTIONS` dizisi (`:55-78`), `ShowcaseSection`; test sayıyı `SECTION_TITLES`'tan okur | `tests/ui/showcase.test.tsx` | yeni bölüm dosyası |
| Etiket haritaları: `CHILDREN_METIN.yakinlik` (`features/children/messages.ts:314-321`), `CHILDREN_METIN.form.cinsiyetSecenekleri` (`:96-100`), `allergyEtiket`/`illnessEtiket` (`features/health/messages.ts:230-238`), `FEE_STATUS_LABEL` (`components/ui/fee-status-badge.tsx:20`), `formatTutar` (`packages/shared/src/fees.ts:142`), `FEE_PERIODS`/`FeePeriod` (`:9-11`) | | dönem etiketleri (`Aylık/Dönemlik/Yıllık`) `REGISTRATION_FORMS_METIN`'de tanımlanır (fees/messages'ın iç yolu derin) |
| `COMMUNICATION_LOG_TYPES` (3 tür) + `tests/shared/communication.test.ts:18-27` ("TAM 3 tür") | `packages/shared/src/communication.ts:18-30` | 4'e çıkar, test güncellenir |
| `istanbulBugun()` · `formatEvrakTarihi(date)` (`dd.MM.yyyy`) | `features/documents/gecikme.ts:29`; `features/documents/messages.ts:391` | tarih biçimi |
| Seed: Demo Anaokulu `90000000-9999-0000-0000-000000000000` (İstanbul); çocuklar Elif/Can/Zeynep (id'siz insert, adla çözülür); Elif: veli `…0201` (anne, yasal temsilci), sağlık profili, health_data rızası `v3.0-2026-09`, 3 fatura `…0301-0303` (`fee_plan_id` YOK), servis `…0b01`, onaylı kişi `…0d01`; `fee_plans` satırı YOK | `supabase/seed.sql:38-45, 61-90, 100-112, 140-160, 296-303, 452-460, 512-522` | Görev A2 genişletir |

**Anti-kalıplar (var sanılıp kullanılmayacaklar):** `okul müdürü` alanı (yok → boş), `guardians.work_address/work_phone`
(yok → noktalı boşluk), `invoices.academic_year` (yok → `due_date` penceresi), `fee_plans` üzerinde `child_id` (yok →
faturalar üzerinden), `communication_logs`'a doğrudan `insert` (grant yok → RPC), `consents.granted` ile rıza sorgusu
(`revoked_at is null` kullanılır), `security invoker` (E1 Rev. 1 → definer), `YAKINLIK_ETIKETLERI` import'u
`features/official-letter/messages.ts`'ten (E7 — `CHILDREN_METIN.yakinlik` kullanılır).

---

## Dosya yapısı

| Dosya | Sorumluluk | Dalga / Sahip |
|---|---|---|
| Create `supabase/migrations/20260912100000_g46_contract_terms.sql` | tablo + RLS + bekçiler + grant + `save_contract_terms` | A / Sonnet-A |
| Create `supabase/migrations/20260912110000_g46_kayit_belgesi_log.sql` | CHECK dörtlü + `log_communication` + `log_pii_view` yeniden tanım | A / Sonnet-A |
| Create `supabase/migrations/20260912120000_g46_get_registration_form_data.sql` | okuma RPC'si | A / Sonnet-A |
| Create `supabase/tests/database/108_g46_kayit_belgeleri.sql` | pgTAP (rol/rıza/izolasyon/ücret/log negatifleri) | A / Sonnet-B |
| Modify `supabase/seed.sql` (sona ekleme) | demo aidat planı + fatura bağı + veli zenginleştirme + baba + `contract_terms` | A / Sonnet-B |
| Modify `packages/shared/src/communication.ts`, `packages/shared/src/audit-actions.ts`, `apps/web/tests/shared/communication.test.ts` | `kayit_belgesi` türü + etiket; `contract_terms.published`; test 3→4 | A / Sonnet-B |
| Create `apps/web/src/features/registration-forms/api.ts` | RPC sarmalayıcıları, tipler, query key'ler, hata eşleyici | B / Sonnet-A |
| Create `apps/web/src/features/registration-forms/messages.ts` | tüm metinler + mevzuat sabitleri (`EK1_*`, `SOZLESME_*`) | B / Sonnet-A |
| Create `apps/web/src/features/registration-forms/secim.ts` | saf seçim yardımcıları (anne/baba/üçüncü şahıs/imza sahibi) | B / Sonnet-A |
| Create `apps/web/src/features/registration-forms/sozlesme-metin.ts` | saf sözleşme metin türetimi (19 madde doldurma, ek maddeler, N) | B / Sonnet-A |
| Create `apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx` | Ayarlar > Kayıt > Evrak kartı | B / Sonnet-A |
| Modify `apps/web/src/routes/settings/kayit/evrak.tsx`, `features/settings/ayar-dizini.ts` | kart mount, arama dizini kaydı (kart metinleri `REGISTRATION_FORMS_METIN.ayar`) | B / Sonnet-A |
| Create `apps/web/tests/features/registration-forms-api.test.ts`, `registration-forms-mevzuat.test.ts`, `registration-forms-secim.test.ts`, `sozlesme-ozel-hususlar.test.tsx`; Modify `tests/features/ayar-rotalari-bekci.test.ts` (39→40) | Dalga B testleri | B / Sonnet-B |
| Create `features/registration-forms/components/form-sayfasi.tsx`, `ek1-form.tsx`, `ogrenci-bilgi-formu.tsx`, `veli-sozlesmesi.tsx`; Create `routes/dev/showcase/kayit-formu-section.tsx`; Modify `routes/dev/showcase.tsx` | A4 kabuk + üç form + showcase | C / Sonnet-A |
| Create `apps/web/tests/features/kayit-formlari.test.tsx`; Create `apps/web/tests/features/registration-forms-fixtures.ts` | form bileşen testleri + ortak fikstür (D/E de kullanır) | C / Sonnet-B |
| Create `features/registration-forms/components/kayit-formu-modal.tsx`; Modify `features/documents/components/cocuk-evrak-karti.tsx`, `evrak-hucre-menu.tsx`, `evrak-matrisi.tsx`, `features/documents/messages.ts`, `routes/children/detail.tsx`, `routes/documents/index.tsx` | modal + iki giriş noktası | D / Sonnet-A |
| Create `apps/web/tests/features/kayit-formu-modal.test.tsx`; Modify `tests/routes/children-detail.test.tsx`, `tests/routes/documents.test.tsx` | modal + giriş testleri | D / Sonnet-B |
| Create `features/registration-forms/components/toplu-baski.tsx`; Modify `features/documents/components/evrak-ozet.tsx` (`ekEylemler` slotu), `routes/documents/index.tsx` | toplu EK-1/ÖBF | E / Sonnet-A |
| Create `apps/web/tests/features/toplu-baski.test.tsx`; Modify `tests/print-alanlari.test.tsx` | toplu testleri + KVKK print bekçisi | E / Sonnet-B |
| Docs (Fable): `teknik-mimari.md` §7.2s/§7.4/§11.1/§16/§19, `CLAUDE.md` damga, yol haritası 4.6, kart, `docs/audit/60-kayit-belgeleri.md`, hafıza | F / Fable |

**Bağımlılık zinciri:** A → B → C → D → E → F. B, A'nın RPC sözleşmesini (JSON anahtarları) tüketir; C, B'nin
tiplerini/metinlerini; D, C'nin bileşenlerini; E, C'nin bileşenlerini + D'nin metin anahtarlarını.

---

## Onay gereken kararlar

Spec Rev. 1 ile kapandı; bu planda yeni kullanıcı kararı YOK. Plan-içi bölümleme kararları (Fable):
(P1) altı dalga; (P2) `okul.kampus` istemciden; (P3) modal iki rotada mount edilir, `documents` özelliği
`registration-forms`'u import ETMEZ (döngü yok — callback prop'lar); (P4) `EvrakOzet`'e `ekEylemler?: ReactNode`
slotu (toplu düğmeler rota tarafından enjekte edilir).

---

## Dalga A — Veri katmanı (3 migration + pgTAP + seed + shared) — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev A1 (üç migration). **Sonnet-B** = Görev A2 (`108_g46_kayit_belgeleri.sql`,
`seed.sql`, `communication.ts`, `audit-actions.ts`, `communication.test.ts`). A2'nin pgTAP'ı A1'in SQL
sözleşmesine (aşağıda tam metin) yazılır; iki taraf da BU PLANDAKİ SQL'i birebir uygular.

### Görev A1 — Üç migration (Sonnet-A)

**Dosyalar:**
- Create: `supabase/migrations/20260912100000_g46_contract_terms.sql`
- Create: `supabase/migrations/20260912110000_g46_kayit_belgesi_log.sql`
- Create: `supabase/migrations/20260912120000_g46_get_registration_form_data.sql`

**Arayüzler — Produces (A2, B ve pgTAP bunları tüketir):**
- Tablo `public.contract_terms(organization_id, id, surum, icerik, yayinlandi_at, created_by, created_at)`;
  RLS SELECT `org.settings`; yazma yalnız RPC.
- `public.save_contract_terms(p jsonb) returns uuid` — girdi `{organizationId, surum, icerik}` (camelCase);
  hatalar `gecersiz_girdi` · `yetkisiz` · `surum_mevcut`; `audit_log.action = 'contract_terms.published'`.
- `public.log_communication(...)` aynı imza; `p_type` artık `kayit_belgesi` kabul eder.
- `public.log_pii_view(p_org, 'guardian', <guardian_id>, 'national_id')` — rol `org.admin`; başka çift eskisi gibi.
- `public.get_registration_form_data(p jsonb) returns jsonb` — girdi
  `{organization_id: uuid, form: 'acil-durum-formu'|'ogrenci-bilgi-formu'|'veli-sozlesmesi', child_ids: uuid[]}`;
  hatalar `gecersiz_girdi` · `yetkisiz` · `abonelik_yok` · `bulunamadi`; çıktı şeması aşağıda (Adım 3).

- [ ] **Adım 1: `20260912100000_g46_contract_terms.sql`** — dosya içeriği BİREBİR:

```sql
-- 20260912100000_g46_contract_terms.sql — G46 Dalga A Görev A1.
-- Okulun kayıt sözleşmesine eklediği maddeler ("Özel Hususlar", K-G46-2/E5/E13): legal_texts
-- kalıbının (20260819100000_g26_riza_sema.sql:72-86) birebir kopyası, consent_type YOK.
-- Yazma yalnız save_contract_terms DEFINER RPC'si (save_legal_text :179-272 kalıbı; rol kapısı
-- org.settings). Kör-tarama bekçileri: 20260903100000_g45_evrak_katalog_sema.sql:60-86 AYNEN.
-- Spec: docs/superpowers/specs/2026-09-12-g46-belge-uretimi-design.md §4.1, §4.4.
--
-- ROLLBACK:
--   drop function if exists public.save_contract_terms(jsonb);
--   drop table if exists public.contract_terms;

create table public.contract_terms (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id              uuid primary key default gen_random_uuid(),
  surum           text not null,                 -- okulun kendi etiketi, ör. '2026-2027 v1'
  icerik          text not null,                 -- ek maddeler, düz metin (satır = madde)
  yayinlandi_at   timestamptz not null default now(),
  created_by      uuid not null references auth.users(id),
  created_at      timestamptz not null default now(),
  constraint contract_terms_org_id_unique unique (organization_id, id),
  constraint contract_terms_surum_unique unique (organization_id, surum),
  constraint contract_terms_surum_check  check (char_length(btrim(surum)) between 1 and 40),
  constraint contract_terms_icerik_check check (char_length(icerik) between 1 and 20000)
);
create index contract_terms_org_yayin_idx on public.contract_terms (organization_id, yayinlandi_at desc);

alter table public.contract_terms enable row level security;

-- Literal rol YAZILMAZ (86_g34 assert #12). Okuma: okul ayarı yetkisi (owner/admin).
create policy contract_terms_settings_select on public.contract_terms for select
  using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- Kör-tarama bekçisi 1/2: 66_mfa_aal_politika.sql assert #11
create policy mfa_aal2_kapisi on public.contract_terms as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi 2/2: 90_g38_destek_oturumu.sql assert #53
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.contract_terms
  for each statement execute function public.destek_yazma_bekci();

-- Grant (G40): tablo "kimse erişemez" doğar; okuma authenticated'a açılır, yazma yalnız RPC.
revoke all on table public.contract_terms from public, anon, authenticated;
grant select on table public.contract_terms to authenticated;
grant select, insert, update, delete on table public.contract_terms to service_role;

-- ════════════════════════════════════════════════════════════════════
-- save_contract_terms(p jsonb) — yeni sürüm yayımlar; mevcut satır DÜZENLENMEZ.
-- Kapılar: biçim → rol (org.settings) → sınırlar (CHECK aynası; ham 23514 sızmaz) → mükerrer sürüm.
-- Abonelik kapısı YOK (save_legal_text ile aynı bilinçli duruş: okul ayarı, ürün özelliği değil).
-- ════════════════════════════════════════════════════════════════════
create function public.save_contract_terms(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id_text text := p->>'organizationId';
  v_org uuid;
  v_role text;
  v_surum_raw jsonb := p->'surum';
  v_icerik_raw jsonb := p->'icerik';
  v_surum text;
  v_icerik text;
  v_id uuid;
begin
  if v_org_id_text is null or v_org_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'gecersiz_girdi';
  end if;
  v_org := v_org_id_text::uuid;

  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  if v_surum_raw is null or jsonb_typeof(v_surum_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_surum := btrim(p->>'surum');
  if v_surum = '' or char_length(v_surum) > 40 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_icerik_raw is null or jsonb_typeof(v_icerik_raw) <> 'string' then
    raise exception 'gecersiz_girdi';
  end if;
  v_icerik := btrim(p->>'icerik');
  if v_icerik = '' or char_length(v_icerik) > 20000 then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (select 1 from contract_terms where organization_id = v_org and surum = v_surum) then
    raise exception 'surum_mevcut';
  end if;

  begin
    insert into contract_terms (organization_id, surum, icerik, created_by)
    values (v_org, v_surum, v_icerik, auth.uid())
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'surum_mevcut';
  end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'contract_terms.published', 'contract_terms', v_id,
          jsonb_build_object('surum', v_surum, 'icerik_uzunluk', char_length(v_icerik)));

  return v_id;
end;
$$;

revoke all on function public.save_contract_terms(jsonb) from public, anon, authenticated;
grant execute on function public.save_contract_terms(jsonb) to authenticated, service_role;
```

- [ ] **Adım 2: `20260912110000_g46_kayit_belgesi_log.sql`** — önce CHECK adını yerel DB'de doğrula
  (yığın açıkken):

```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -Atc "select conname from pg_constraint where conrelid='public.communication_logs'::regclass and contype='c' and pg_get_constraintdef(oid) like '%log_type%'"
```

  Beklenen: `communication_logs_log_type_check`. Farklı çıkarsa dosyadaki adı ölçülen adla değiştir ve
  raporun `kanitlar` alanına yaz. Dosya içeriği:

```sql
-- 20260912110000_g46_kayit_belgesi_log.sql — G46 Dalga A Görev A1 (spec §4.2, §4.5, E6, E15).
-- (1) communication_logs.log_type CHECK'i dörtlüye genişler ('kayit_belgesi').
-- (2) log_communication yeniden tanımlanır: p_type beyaz listesi dörtlü; imza AYNI
--     (20260827100000_g34_log_communication_muhasebe.sql:17-95 gövdesi); `p_location not in (select …)`
--     satırı `not exists` biçimine çevrildi (migration-not-in-guard, G57 kuralı) — davranış AYNI.
-- (3) log_pii_view yeniden tanımlanır: beşinci çift ('guardian','national_id') — rol org.admin, satır
--     guard'ı guardians (org korelasyonu + deleted_at is null). Gövde
--     20260904110000_g45_pii_evrak_gorunumu.sql:39-142 + üç ekleme.
--
-- ROLLBACK:
--   alter table public.communication_logs drop constraint communication_logs_log_type_check;
--   -- (varsa 'kayit_belgesi' satırları önce silinmeli, aksi hâlde CHECK eklenemez)
--   alter table public.communication_logs add constraint communication_logs_log_type_check
--     check (log_type in ('tebligat', 'hatirlatma', 'resmi_yazi'));
--   -- log_communication: 20260827100000_g34_log_communication_muhasebe.sql:17-95 gövdesini yeniden koş.
--   -- log_pii_view: 20260904110000_g45_pii_evrak_gorunumu.sql:39-142 gövdesini yeniden koş.

alter table public.communication_logs drop constraint communication_logs_log_type_check;
alter table public.communication_logs add constraint communication_logs_log_type_check
  check (log_type in ('tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi'));

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int,
  p_location uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  if not ( public.role_can(v_role, 'org.staff')
        or public.role_can(v_role, 'reminders.use') ) then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G57 kuralı: `not in (select …)` yerine `not exists` (davranış aynı; NULL tuzağı yok).
  if p_location is not null
     and not exists (select 1 from public.current_location_ids(p_org) l where l = p_location) then
    raise exception 'yetkisiz';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid(), p_location)
  returning id into v_log_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;

revoke all on function public.log_communication(uuid, text, text, text, text, int, uuid) from public, anon, authenticated;
grant execute on function public.log_communication(uuid, text, text, text, text, int, uuid) to authenticated, service_role;

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
    or (p_entity_type = 'child_document' and p_field = 'file_path')
    or (p_entity_type = 'guardian' and p_field = 'national_id')          -- G46 E4/E15
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'guardian' then
    -- G46: veli TCKN yalnız sözleşme çıktısında, sözleşme yalnız owner/admin (E3/E4).
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'lottery.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    if not exists (
      select 1
        from child_documents cd
        join children c on c.id = cd.child_id
       where cd.id = p_entity_id
         and cd.organization_id = p_org
         and c.organization_id = p_org
         and c.deleted_at is null
         and (
           public.role_can(v_role, 'org.admin')
           or c.id in (select public.current_teacher_child_ids())
         )
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'guardian' then
    if not exists (
      select 1 from guardians g
      where g.id = p_entity_id and g.organization_id = p_org and g.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from prereg_submissions ps
      where ps.id = p_entity_id and ps.organization_id = p_org and ps.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

revoke all on function public.log_pii_view(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;
```

- [ ] **Adım 3: `20260912120000_g46_get_registration_form_data.sql`** — dosya içeriği BİREBİR:

```sql
-- 20260912120000_g46_get_registration_form_data.sql — G46 Dalga A Görev A1 (spec §4.3; E1 Rev. 1,
-- E2, E3, E9, E10, E13). Üç kayıt belgesinin (EK-1 · Öğrenci Bilgi Formu · EK-2 sözleşme) render'dan
-- bağımsız veri katmanı. SECURITY DEFINER + açık kapılar — get_document_compliance
-- (20260903140000_g45_uyum_duzeltme.sql:55-92) kalıbı: biçim → rol → abonelik → roster (org +
-- deleted_at + lokasyon + teacher daraltması) → `bulunamadi` (fail-closed, sessiz düşürme YOK).
-- Neden invoker DEĞİL: consents SELECT yalnız org.admin (20260808120000:171-175), fee_plans/invoices
-- yalnız fees.manage (20260812110000:214-225) — invoker'da teacher'ın ÖBF'si rıza satırını göremezdi.
-- Sağlık kapısı EF saglikRizasiDurumu (manage-child-documents/index.ts:309-356) ile BİREBİR:
-- rıza satırı yok → 'yok'; text_version ≠ aktif legal_texts(health_data).surum → 'bayat'; okul hiç
-- metin yayımlamamışsa → 'gecerli'. 'gecerli' dışında sağlık alanları NULL.
-- TCKN (guardians.national_id) yalnız form='veli-sozlesmesi' çıktısında (E4); ücret yalnız sözleşmede.
--
-- ROLLBACK:
--   drop function if exists public.get_registration_form_data(jsonb);

create function public.get_registration_form_data(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org       uuid;
  v_form      text := nullif(btrim(p->>'form'), '');
  v_ids_raw   jsonb := p->'child_ids';
  v_ids       uuid[];
  v_role      text;
  v_yil       text := public.aktif_egitim_yili();
  v_yil_bas   date;
  v_yil_son   date;
  v_sozlesme  boolean;
  v_saglik    boolean;
  v_aktif_saglik_surum text;
  v_okul      jsonb;
  v_ozel      jsonb;
  v_cocuklar  jsonb;
begin
  -- KAPI 1: biçim
  if v_ids_raw is null or jsonb_typeof(v_ids_raw) <> 'array'
     or jsonb_array_length(v_ids_raw) < 1 or jsonb_array_length(v_ids_raw) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    select array_agg(distinct e.value::uuid) into v_ids
    from jsonb_array_elements_text(v_ids_raw) e;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_form is null
     or v_form not in ('acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi') then
    raise exception 'gecersiz_girdi';
  end if;
  v_sozlesme := (v_form = 'veli-sozlesmesi');
  v_saglik   := (v_form = 'ogrenci-bilgi-formu');

  -- KAPI 2: rol (E3) — sözleşme owner/admin, diğer ikisi documents.manage.
  v_role := coalesce(public.current_role(v_org), '');
  if v_sozlesme then
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- KAPI 3: abonelik
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: roster — istenen HER çocuk çağıranın görebildiği kümede olmalı (E9, fail-closed).
  if exists (
    select 1 from unnest(v_ids) as istenen(id)
    where not exists (
      select 1 from children c
      where c.id = istenen.id
        and c.organization_id = v_org
        and c.deleted_at is null
        and c.location_id in (select public.current_location_ids(v_org))
        and (v_role <> 'teacher' or c.id in (select public.current_teacher_child_ids()))
    )
  ) then
    raise exception 'bulunamadi';
  end if;

  -- Eğitim yılı penceresi: aktif_egitim_yili() Ağustos eşiğiyle aynı (1 Ağu – 31 Tem).
  v_yil_bas := make_date(split_part(v_yil, '-', 1)::int, 8, 1);
  v_yil_son := make_date(split_part(v_yil, '-', 2)::int, 7, 31);

  -- Aktif sağlık rıza metni sürümü (EF index.ts:338-346 ile aynı sıralama).
  select lt.surum into v_aktif_saglik_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select jsonb_build_object(
           'ad', o.name, 'telefon', o.phone, 'adres', o.address, 'sehir', o.city, 'logo_url', o.logo_url)
  into v_okul
  from organizations o where o.id = v_org;

  if v_sozlesme then
    select jsonb_build_object('surum', ct.surum, 'icerik', ct.icerik, 'yayinlandi_at', ct.yayinlandi_at)
    into v_ozel
    from contract_terms ct
    where ct.organization_id = v_org
    order by ct.yayinlandi_at desc, ct.id desc
    limit 1;
  end if;

  select coalesce(jsonb_agg(x.cocuk order by x.soyad, x.ad), '[]'::jsonb)
  into v_cocuklar
  from (
    select c.last_name as soyad, c.first_name as ad,
      jsonb_build_object(
        'id', c.id,
        'ad', c.first_name,
        'soyad', c.last_name,
        'dogum_tarihi', c.birth_date,
        'cinsiyet', c.gender,
        'sinif', k.name,
        'kayit_tarihi', c.enrollment_date,
        'gelis_donus', case when c.service_route_id is not null then 'servis' else 'aile' end,
        'servis_guzergahi', sr.name,
        'ozel_egitim', c.special_education,
        'veliler', (
          select coalesce(jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'ad_soyad', g.full_name,
              'yakinlik', cg.relation,
              'birincil', cg.is_primary,
              'yasal_temsilci', cg.is_legal_representative,
              'acil_sira', case when cg.is_emergency_contact then cg.emergency_priority else null end,
              'telefon', g.phone,
              'eposta', g.email,
              'adres', g.address,
              'meslek', g.occupation)
            || case when v_sozlesme then jsonb_build_object('tckn', g.national_id) else '{}'::jsonb end
            order by cg.is_primary desc, cg.emergency_priority nulls last, g.full_name), '[]'::jsonb)
          from child_guardians cg
          join guardians g on g.id = cg.guardian_id and g.deleted_at is null
          where cg.child_id = c.id and cg.organization_id = v_org
        ),
        'teslim_yetkilileri', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', cc.name, 'yakinlik', cc.relationship, 'telefon', cc.phone)
            order by cc.can_pickup desc, cc.created_at), '[]'::jsonb)
          from child_contacts cc
          where cc.child_id = c.id and cc.organization_id = v_org and cc.status = 'approved'
        ),
        'kardesler', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', k2.first_name || ' ' || k2.last_name,
                               'dogum_yili', extract(year from k2.birth_date)::int)
            order by k2.birth_date), '[]'::jsonb)
          from children k2
          where k2.organization_id = v_org and k2.deleted_at is null and k2.status = 'active'
            and k2.id <> c.id
            and exists (
              select 1
              from child_guardians a
              join child_guardians b on b.guardian_id = a.guardian_id
              where a.child_id = c.id and b.child_id = k2.id
                and a.organization_id = v_org and b.organization_id = v_org)
        )
      )
      || saglik.j
      || case
           when not v_sozlesme then '{}'::jsonb
           when fat.adet = 0 and pl.id is null then jsonb_build_object('ucret', null)
           else jsonb_build_object('ucret', jsonb_build_object(
             'plan', case when pl.id is null then null
                          else jsonb_build_object('ad', pl.name, 'tutar', pl.amount,
                                                  'para_birimi', pl.currency, 'donem', pl.period) end,
             'aylik', case when pl.period = 'monthly' then pl.amount else null end,
             'taksitler', fat.taksitler,
             'toplam', fat.toplam))
         end as cocuk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    left join service_routes sr on sr.id = c.service_route_id
    -- Sağlık bloğu (E2): yalnız ÖBF; durum yok/bayat/gecerli; 'gecerli' dışında alanlar NULL.
    cross join lateral (
      select case when not v_saglik then '{}'::jsonb else coalesce(
        (select case
                  when v_aktif_saglik_surum is not null and cs.text_version <> v_aktif_saglik_surum
                    then jsonb_build_object('saglik_riza_durumu', 'bayat', 'saglik', null)
                  else jsonb_build_object('saglik_riza_durumu', 'gecerli', 'saglik',
                    (select jsonb_build_object(
                       'kan_grubu', hp.blood_type,
                       'alerjiler', coalesce(to_jsonb(hp.allergies), '[]'::jsonb),
                       'alerji_notu', hp.allergy_notes,
                       'hastaliklar', coalesce(to_jsonb(hp.illnesses), '[]'::jsonb),
                       'diyet_notu', hp.diet_notes,
                       'ilac_notu', hp.medication_notes,
                       'acil_notu', hp.emergency_notes,
                       'ozel_durum', hp.special_condition)
                     from child_health_profiles hp
                     where hp.child_id = c.id and hp.organization_id = v_org))
                end
           from consents cs
          where cs.organization_id = v_org and cs.subject_type = 'child' and cs.subject_id = c.id
            and cs.consent_type = 'health_data' and cs.revoked_at is null
          order by cs.granted_at desc
          limit 1),
        jsonb_build_object('saglik_riza_durumu', 'yok', 'saglik', null)) end as j
    ) saglik
    -- Ücret planı (E10): eğitim yılı penceresindeki faturaların en çok bağlandığı plan.
    left join lateral (
      select fp.id, fp.name, fp.amount, fp.currency, fp.period
      from fee_plans fp
      where fp.id = (
        select i2.fee_plan_id
        from invoices i2
        where i2.child_id = c.id and i2.organization_id = v_org and i2.deleted_at is null
          and i2.status <> 'cancelled' and i2.due_date between v_yil_bas and v_yil_son
          and i2.fee_plan_id is not null
        group by i2.fee_plan_id
        order by count(*) desc, i2.fee_plan_id
        limit 1)
    ) pl on v_sozlesme
    -- Taksitler (E10): GROUP BY YOK → fatura yoksa da tek satır (adet 0) döner.
    cross join lateral (
      select count(i.id)::int as adet,
             coalesce(jsonb_agg(
               jsonb_build_object('vade', i.due_date, 'tutar', i.amount, 'durum', i.status)
               order by i.due_date), '[]'::jsonb) as taksitler,
             coalesce(sum(i.amount), 0) as toplam
      from invoices i
      where v_sozlesme and i.child_id = c.id and i.organization_id = v_org and i.deleted_at is null
        and i.status <> 'cancelled' and i.due_date between v_yil_bas and v_yil_son
    ) fat
    where c.id = any(v_ids) and c.organization_id = v_org and c.deleted_at is null
  ) x;

  return jsonb_build_object(
           'form', v_form,
           'uretim_tarihi', (now() at time zone 'Europe/Istanbul')::date,
           'egitim_yili', v_yil,
           'okul', v_okul,
           'cocuklar', v_cocuklar)
         || case when v_sozlesme then jsonb_build_object('sozlesme_ozel_hususlar', v_ozel)
                 else '{}'::jsonb end;
end;
$$;

revoke all on function public.get_registration_form_data(jsonb) from public, anon, authenticated;
grant execute on function public.get_registration_form_data(jsonb) to authenticated, service_role;
```

  **Çıktı şeması (B/C/D bunu tüketir; anahtarlar snake_case):**
  `{ form, uretim_tarihi: 'YYYY-MM-DD', egitim_yili: 'YYYY-YYYY', okul: { ad, telefon, adres, sehir, logo_url },
  cocuklar: [{ id, ad, soyad, dogum_tarihi, cinsiyet, sinif, kayit_tarihi, gelis_donus: 'servis'|'aile',
  servis_guzergahi, ozel_egitim, veliler: [{ id, ad_soyad, yakinlik, birincil, yasal_temsilci, acil_sira, telefon,
  eposta, adres, meslek, tckn? }], teslim_yetkilileri: [{ ad, yakinlik, telefon }], kardesler: [{ ad, dogum_yili }],
  saglik_riza_durumu?: 'gecerli'|'bayat'|'yok', saglik?: {...}|null, ucret?: { plan: {ad, tutar, para_birimi, donem}|null,
  aylik: string|null, taksitler: [{ vade, tutar, durum }], toplam } | null }],
  sozlesme_ozel_hususlar?: { surum, icerik, yayinlandi_at } | null }` — `tckn`/`ucret`/`sozlesme_ozel_hususlar`
  yalnız sözleşmede; `saglik_riza_durumu`/`saglik` yalnız ÖBF'de (anahtar HİÇ yok, `undefined`).

- [ ] **Adım 4: Uygula ve kanıtla** — repo kökünden:

```bash
npx -y supabase@2.116.0 db reset
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -Atc "select proname, prosecdef, provolatile from pg_proc where proname in ('get_registration_form_data','save_contract_terms','log_communication','log_pii_view') order by 1"
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -Atc "select pg_get_constraintdef(oid) from pg_constraint where conname='communication_logs_log_type_check'"
```

  Beklenen: dört fonksiyon `t` (definer); `get_registration_form_data` `s` (stable); CHECK dört değerli.
  `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts` —
  audit-actions testi A2'nin `contract_terms.published` eklemesi olmadan KIRMIZI olabilir; raporda
  "A2'ye bağlı" diye işaretle (Opus birlikte koşar).

**Kabul A1:** (1) üç dosya var, damgalar `20260912100000/110000/120000`, her birinin başında `ROLLBACK:` yorumu;
(2) `grep -c "revoke all on function" <dosya>` = 1 (100000), 2 (110000), 1 (120000) ve her revoke'un ardından `grant execute … to authenticated, service_role`;
(3) `grep -n "not in (select\|not in(select" supabase/migrations/2026091211*.sql supabase/migrations/2026091212*.sql` = 0 (yorum satırları hariç — `migration-not-in-guard` yeşil);
(4) `grep -c "security definer" 20260912120000…` = 1, `grep -c "security invoker"` = 0;
(5) `grep -c "mfa_aal2_kapisi\|destek_yazma_bekci" 20260912100000…` = 2;
(6) `db reset` hatasız; psql kanıtları raporda; (7) `grep -c "'kayit_belgesi'" 20260912110000…` = 2 (CHECK + RPC listesi).

### Görev A2 — pgTAP 108 + seed + shared (Sonnet-B)

**Dosyalar:**
- Create: `supabase/tests/database/108_g46_kayit_belgeleri.sql`
- Modify: `supabase/seed.sql` (dosya SONUNA yeni blok; mevcut satırlara dokunulmaz)
- Modify: `packages/shared/src/communication.ts:18-30`
- Modify: `packages/shared/src/audit-actions.ts` (`'legal_text.published',` satırının hemen ardına)
- Modify: `apps/web/tests/shared/communication.test.ts:18-30`

**Arayüzler — Consumes:** Görev A1'in SQL sözleşmesi (yukarıda). **Produces:** `COMMUNICATION_LOG_TYPES`
dördüncü eleman `'kayit_belgesi'` (etiket `'Kayıt Belgesi'`); `AUDIT_ACTIONS` içinde `'contract_terms.published'`;
seed'de Demo Anaokulu için `fee_plans` satırı `90000000-9999-0000-0000-000000000501`, Elif'in faturaları bu plana
bağlı, Demo Veli (`…0201`) `address/occupation/national_id` dolu, ikinci veli `…0202` (baba), `contract_terms`
satırı `90000000-9999-0000-0000-000000000601` (sürüm `'2026-2027 v1'`, 2 satırlık içerik).

- [ ] **Adım 1: `communication.ts`** — `COMMUNICATION_LOG_TYPES` dizisine `'kayit_belgesi'` ekle ve etiket haritasına
  `kayit_belgesi: 'Kayıt Belgesi'`; başlık yorumuna tek satır: `// G46 (2026-09-12) — 'kayit_belgesi': kayıt
  belgesi (EK-1/ÖBF/sözleşme) yazdırma logu; tür sayısı 3 → 4 (CHECK + log_communication 20260912110000).`

```ts
export const COMMUNICATION_LOG_TYPES = ['tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi'] as const;
// …
const COMMUNICATION_LOG_TYPE_ETIKETLERI: Record<CommunicationLogType, string> = {
  tebligat: 'Tebligat',
  hatirlatma: 'Hatırlatma',
  resmi_yazi: 'Resmi Yazı',
  kayit_belgesi: 'Kayıt Belgesi',
};
```

- [ ] **Adım 2: `communication.test.ts`** — "TAM 3 tür" testini "TAM 4 tür (G46 kayit_belgesi)" yap: `length` 4,
  `toEqual([...])` dizisine `{ slug: 'kayit_belgesi', etiket: 'Kayıt Belgesi' }` son eleman. "TAM 3 eylem" DEĞİŞMEZ.
  `cd apps/web && npx vitest run tests/shared/communication.test.ts` → yeşil.

- [ ] **Adım 3: `audit-actions.ts`** — `'legal_text.published',` satırının hemen ardına:

```ts
  // G46 Dalga A — save_contract_terms RPC'sinin ürettiği aksiyon
  // (20260912100000_g46_contract_terms.sql). Diff yalnız surum + icerik_uzunluk taşır
  // (legal_text.published ile aynı veri minimizasyonu).
  'contract_terms.published',
```

- [ ] **Adım 4: `seed.sql` sonuna blok** (idempotent — `on conflict (id) do nothing` / `where not exists`):

```sql
-- ════════════════════════════════════════════════════════════════════
-- G46 Dalga A Görev A2 (E16) — kayıt belgeleri için demo zenginleştirme.
-- Aylık aidat planı + Elif'in üç faturasının plana bağlanması (sözleşme ödeme planı),
-- Demo Veli adres/meslek/test TCKN (10000000146 — algoritmik geçerli TEST değeri), Elif'e
-- ikinci veli (baba), sözleşme ek maddeleri (contract_terms) tek sürüm.
-- ════════════════════════════════════════════════════════════════════
insert into fee_plans (id, organization_id, name, amount, currency, period, academic_year, is_active) values
  ('90000000-9999-0000-0000-000000000501','90000000-9999-0000-0000-000000000000',
   'Aylık Aidat 2026-2027', 5000.00, 'TRY', 'monthly', '2026-2027', true)
on conflict (id) do nothing;

update invoices set fee_plan_id = '90000000-9999-0000-0000-000000000501'
where id in ('90000000-9999-0000-0000-000000000301',
             '90000000-9999-0000-0000-000000000302',
             '90000000-9999-0000-0000-000000000303')
  and fee_plan_id is null;

update guardians
   set address = coalesce(address, 'Çiçek Sk. No: 12 D: 4 Kadıköy / İstanbul'),
       occupation = coalesce(occupation, 'Öğretmen'),
       national_id = coalesce(national_id, '10000000146')
 where id = '90000000-9999-0000-0000-000000000201';

insert into guardians (id, organization_id, full_name, phone, email, occupation, address) values
  ('90000000-9999-0000-0000-000000000202','90000000-9999-0000-0000-000000000000',
   'Murat Demir','0555 345 67 89','murat.demir@ornek.local','Mühendis',
   'Çiçek Sk. No: 12 D: 4 Kadıköy / İstanbul')
on conflict (id) do nothing;

with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_emergency_contact, emergency_priority)
select '90000000-9999-0000-0000-000000000000', elif.id, '90000000-9999-0000-0000-000000000202',
       'baba', false, true, 1
from elif
where not exists (select 1 from child_guardians
                  where child_id = elif.id and guardian_id = '90000000-9999-0000-0000-000000000202');

insert into contract_terms (id, organization_id, surum, icerik, created_by) values
  ('90000000-9999-0000-0000-000000000601','90000000-9999-0000-0000-000000000000','2026-2027 v1',
   E'Okul, eğitim yılı içinde iki kez veli bilgilendirme toplantısı düzenler.\nVeli, iletişim bilgilerindeki değişikliği bir hafta içinde okula bildirir.',
   '90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;
```

  Not: `child_guardians` tablosunda `unique (child_id, guardian_id)` var; `where not exists` bu yüzden. Bu blok
  `contract_terms` tablosunu kullandığı için seed, migration'lardan SONRA koşar (zaten öyle).

- [ ] **Adım 5: `108_g46_kayit_belgeleri.sql`** — fikstür + 32 assert. Dosya başı ve fikstür:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- G46 Dalga A Görev A2 — contract_terms + save_contract_terms + get_registration_form_data +
-- kayit_belgesi log türü + log_pii_view guardian dalı. Kaynak: 20260912100000/110000/120000.
-- Fikstür biçimi 103_g45_faz3.sql:32-70; JWT kalıbı 101_g45_uyum.sql:122-123.
-- UUID öneki 108: org A '10810101-…-0001', org B '10810101-…-0002'.

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaa108-0000-0000-0000-000000000001','authenticated','authenticated','owner-a108@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbb108-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a108@test.local'),
  ('00000000-0000-0000-0000-000000000000','ccccc108-0000-0000-0000-000000000001','authenticated','authenticated','parent-a108@test.local'),
  ('00000000-0000-0000-0000-000000000000','aaaaa108-0000-0000-0000-000000000002','authenticated','authenticated','owner-b108@test.local');

insert into organizations (id, name, slug, city) values
  ('10810101-0000-0000-0000-000000000001','Okul A108','okul-a108-test','Ankara'),
  ('10810101-0000-0000-0000-000000000002','Okul B108','okul-b108-test','İzmir');

insert into organization_members (organization_id, user_id, role) values
  ('10810101-0000-0000-0000-000000000001','aaaaa108-0000-0000-0000-000000000001','owner'),
  ('10810101-0000-0000-0000-000000000001','bbbbb108-0000-0000-0000-000000000001','teacher'),
  ('10810101-0000-0000-0000-000000000001','ccccc108-0000-0000-0000-000000000001','parent'),
  ('10810101-0000-0000-0000-000000000002','aaaaa108-0000-0000-0000-000000000002','owner');

insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('10810101-0000-0000-0000-000000000001','pro','active', now() + interval '30 days'),
  ('10810101-0000-0000-0000-000000000002','pro','active', now() + interval '30 days');

insert into classes (id, organization_id, name, academic_year) values
  ('10810201-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Sinif108A','2026-2027'),
  ('10810201-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','Sinif108B','2026-2027'),
  ('10810201-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000002','Sinif108X','2026-2027');

insert into class_teachers (organization_id, class_id, user_id) values
  ('10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000001','bbbbb108-0000-0000-0000-000000000001');

insert into service_routes (id, organization_id, name, plate, active) values
  ('10810b01-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Hat108','06 ABC 108',true);

-- C1: sınıf A, servisli, anne+baba, onaylı kişi, sağlık profili, GEÇERLİ rıza, faturalı.
-- C2: sınıf B, C1 ile aynı anne (kardeş), rızası İPTAL, faturasız.
-- C3: sınıf A, rızası BAYAT (text_version eski).  D1: org B.
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, enrollment_date, service_route_id) values
  ('10810301-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000001','Cocuk108','Bir','2022-03-01', current_date, '10810b01-0000-0000-0000-000000000001'),
  ('10810301-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000002','Cocuk108','Iki','2020-05-01', current_date, null),
  ('10810301-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000001','10810201-0000-0000-0000-000000000001','Cocuk108','Uc','2022-07-01', current_date, null),
  ('10810301-0000-0000-0000-000000000004','10810101-0000-0000-0000-000000000002','10810201-0000-0000-0000-000000000003','Cocuk108','Dort','2022-01-01', current_date, null);

insert into guardians (id, organization_id, full_name, phone, email, address, occupation, national_id) values
  ('10810401-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Anne108 Bir','05551080001','anne108@test.local','Adres 108','Ogretmen','10000000146'),
  ('10810401-0000-0000-0000-000000000002','10810101-0000-0000-0000-000000000001','Baba108 Bir','05551080002',null,null,null,null),
  ('10810401-0000-0000-0000-000000000003','10810101-0000-0000-0000-000000000002','Veli108 Dort','05551080003',null,null,null,null);

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_emergency_contact, emergency_priority) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810401-0000-0000-0000-000000000001','anne',true,false,null),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810401-0000-0000-0000-000000000002','baba',false,true,1),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000002','10810401-0000-0000-0000-000000000001','anne',true,false,null),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000003','10810401-0000-0000-0000-000000000002','baba',true,false,null),
  ('10810101-0000-0000-0000-000000000002','10810301-0000-0000-0000-000000000004','10810401-0000-0000-0000-000000000003','anne',true,false,null);

insert into child_contacts (organization_id, child_id, name, relationship, phone, can_pickup, status) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','Teyze108','Teyze','05551080009',true,'approved'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','Amca108','Amca','05551080008',false,'pending');

insert into child_health_profiles (organization_id, child_id, blood_type, allergies, illnesses) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','A+', array['fistik']::text[], array['astim']::text[]);

insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('10810101-0000-0000-0000-000000000001','health_data','v3.0-2026-09','Saglik rizasi metni 108.','aaaaa108-0000-0000-0000-000000000001');

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel, revoked_at) values
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000001','health_data','v3.0-2026-09',true,'panel',null),
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000002','health_data','v3.0-2026-09',true,'panel', now()),
  ('10810101-0000-0000-0000-000000000001','child','10810301-0000-0000-0000-000000000003','health_data','v1.0-eski',true,'panel',null);

insert into fee_plans (id, organization_id, name, amount, currency, period, academic_year, is_active) values
  ('10810501-0000-0000-0000-000000000001','10810101-0000-0000-0000-000000000001','Aylik108',5000.00,'TRY','monthly',public.aktif_egitim_yili(),true);

-- Faturalar aktif eğitim yılı penceresinde (1 Ağu – 31 Tem): başlangıç yılının Eylül/Ekim/Kasım'ı.
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount, status) values
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int, 9, 5), 5000.00,'paid'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,10, 5), 5000.00,'pending'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,11, 5), 5000.00,'overdue'),
  ('10810101-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000001','10810501-0000-0000-0000-000000000001', make_date(split_part(public.aktif_egitim_yili(),'-',1)::int,12, 5), 5000.00,'cancelled');

insert into contract_terms (organization_id, surum, icerik, created_by) values
  ('10810101-0000-0000-0000-000000000001','2026-2027 v1', E'Ek madde bir.\nEk madde iki.','aaaaa108-0000-0000-0000-000000000001');
```

  Assert'ler (numaralar yorumda; `throws_ok($$…$$, 'P0001', '<kod>', 'açıklama')`; CHECK için `'23514'`):

```sql
-- ── Yapı (postgres) ────────────────────────────────────────────────
select has_table('public','contract_terms','contract_terms var');                                                     -- 1
select is((select relrowsecurity from pg_class where oid='public.contract_terms'::regclass), true, 'contract_terms RLS açık'); -- 2
select has_function('public','save_contract_terms', array['jsonb'], 'save_contract_terms(jsonb) var');              -- 3
select has_function('public','get_registration_form_data', array['jsonb'], 'get_registration_form_data(jsonb) var'); -- 4
select lives_ok($$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values ('10810101-0000-0000-0000-000000000001','kayit_belgesi','yazdirildi','t','h',1,'aaaaa108-0000-0000-0000-000000000001')$$,
  'CHECK kayit_belgesi kabul eder');                                                                                 -- 5
select throws_ok($$insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by)
  values ('10810101-0000-0000-0000-000000000001','baska','yazdirildi','t','h',1,'aaaaa108-0000-0000-0000-000000000001')$$,
  '23514', null, 'CHECK bilinmeyen türü reddeder');                                                                  -- 6

-- ── Owner A ────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa108-0000-0000-0000-000000000001","role":"authenticated"}';

select isnt(public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum','2026-2027 v2','icerik','Yeni madde.')), null, 'owner yeni sürüm yayımlar'); -- 7
select throws_ok($$select public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum','2026-2027 v2','icerik','x'))$$, 'P0001','surum_mevcut','aynı sürüm → surum_mevcut'); -- 8
select throws_ok($$select public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum', repeat('a',41),'icerik','x'))$$, 'P0001','gecersiz_girdi','41 karakter sürüm → gecersiz_girdi'); -- 9
select is((select count(*)::int from contract_terms where organization_id='10810101-0000-0000-0000-000000000001'), 2, 'owner iki sürümü görür (RLS org.settings)'); -- 10
select is((select count(*)::int from audit_log where action='contract_terms.published' and organization_id='10810101-0000-0000-0000-000000000001'), 1, 'audit_log contract_terms.published'); -- 11

-- EK-1 (C1): iki veli; tckn/ucret/saglik anahtarları YOK; servis.
select is((select jsonb_array_length(c->'veliler') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 2, 'EK-1: iki veli'); -- 12
select is((select (c->'veliler'->0) ? 'tckn' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), false, 'EK-1: tckn anahtarı YOK'); -- 13
select is((select (c ? 'ucret') or (c ? 'saglik_riza_durumu') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), false, 'EK-1: ucret ve saglik anahtarları YOK'); -- 14
select is((select c->>'gelis_donus' || '|' || (c->>'servis_guzergahi') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'servis|Hat108', 'EK-1: servis + güzergâh'); -- 15
select is((select jsonb_array_length(c->'teslim_yetkilileri') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 1, 'EK-1: yalnız onaylı kişi'); -- 16

-- ÖBF: C1 gecerli+dolu, C2 yok (iptal), C3 bayat; kardeş.
select is((select c->>'saglik_riza_durumu' || '|' || (c->'saglik'->>'kan_grubu') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'gecerli|A+', 'ÖBF C1: rıza geçerli, sağlık dolu'); -- 17
select is((select c->>'saglik_riza_durumu' || '|' || coalesce(c->>'saglik','null') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000002')))->'cocuklar') c), 'yok|null', 'ÖBF C2: rıza iptal → yok, sağlık null'); -- 18
select is((select c->>'saglik_riza_durumu' || '|' || coalesce(c->>'saglik','null') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000003')))->'cocuklar') c), 'bayat|null', 'ÖBF C3: eski sürüm → bayat, sağlık null'); -- 19
select is((select c->'kardesler'->0->>'ad' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'Cocuk108 Iki', 'ÖBF C1: kardeş C2 (ortak anne)'); -- 20

-- Sözleşme: tckn, ücret, özel hususlar.
select is((select c->'veliler'->0->>'tckn' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), '10000000146', 'sözleşme: birincil velinin TCKN döner'); -- 21
select is((select (c->'ucret'->'plan'->>'donem') || '|' || (c->'ucret'->>'aylik') || '|' || jsonb_array_length(c->'ucret'->'taksitler')::text || '|' || (c->'ucret'->>'toplam') from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'monthly|5000.00|3|15000.00', 'sözleşme: aylık plan, 3 taksit (iptal hariç), toplam'); -- 22
select is((select c->>'ucret' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000002')))->'cocuklar') c), null, 'sözleşme C2: fatura yok → ucret null'); -- 23
select is((public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'sozlesme_ozel_hususlar'->>'surum'), '2026-2027 v2', 'sözleşme: en yeni özel hususlar sürümü'); -- 24
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001','10810301-0000-0000-0000-000000000004')))$$, 'P0001','bulunamadi','başka org çocuğu listede → bulunamadi'); -- 25
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',(select jsonb_agg(gen_random_uuid()) from generate_series(1,101))))$$, 'P0001','gecersiz_girdi','101 id → gecersiz_girdi'); -- 26
select lives_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000001','guardian','10810401-0000-0000-0000-000000000001','national_id')$$, 'owner: guardian national_id log'); -- 27
select throws_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000001','guardian','10810401-0000-0000-0000-000000000001','phone')$$, 'P0001','gecersiz_girdi','guardian×phone → gecersiz_girdi'); -- 28
select isnt(public.log_communication('10810101-0000-0000-0000-000000000001','kayit_belgesi','yazdirildi','EK-1','1 öğrenci',1), null, 'log_communication kayit_belgesi kabul'); -- 29

-- ── Teacher A ──────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"bbbbb108-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','veli-sozlesmesi','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))$$, 'P0001','yetkisiz','teacher sözleşme → yetkisiz'); -- 30
select is((select c->>'saglik_riza_durumu' from jsonb_array_elements(public.get_registration_form_data(jsonb_build_object(
  'organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))->'cocuklar') c), 'gecerli', 'teacher kendi sınıfı ÖBF: rıza görünür (DEFINER kanıtı)'); -- 31
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','ogrenci-bilgi-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000002')))$$, 'P0001','bulunamadi','teacher başka sınıf → bulunamadi'); -- 32

select * from finish();
rollback;
```

  Ek negatifler için (parent → `yetkisiz`, teacher `save_contract_terms` → `yetkisiz`, teacher `contract_terms`
  SELECT 0 satır, owner B `log_pii_view` org A velisi → `yetkisiz`) dört assert daha ekle ve `plan(36)` yap —
  aşağıdaki kalıpla:

```sql
-- ── Parent A ───────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"ccccc108-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.get_registration_form_data(jsonb_build_object('organization_id','10810101-0000-0000-0000-000000000001','form','acil-durum-formu','child_ids',jsonb_build_array('10810301-0000-0000-0000-000000000001')))$$, 'P0001','yetkisiz','parent → yetkisiz'); -- 33
-- ── Teacher A (yazma + RLS) ─────────────────────────────────────────
set local request.jwt.claims = '{"sub":"bbbbb108-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.save_contract_terms(jsonb_build_object('organizationId','10810101-0000-0000-0000-000000000001','surum','v-t','icerik','x'))$$, 'P0001','yetkisiz','teacher save_contract_terms → yetkisiz'); -- 34
select is((select count(*)::int from contract_terms), 0, 'teacher contract_terms görmez (RLS org.settings)'); -- 35
-- ── Owner B ────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"aaaaa108-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.log_pii_view('10810101-0000-0000-0000-000000000002','guardian','10810401-0000-0000-0000-000000000001','national_id')$$, 'P0001','yetkisiz','çapraz org guardian → yetkisiz'); -- 36
```

  (Bu dört assert `finish()`'ten ÖNCE durur; `select plan(36);`.) Assert 12-24'teki tekrarlı RPC çağrısı bilinçli:
  pgTAP `stable` fonksiyonu her çağrıda koşturur, `prepare` gerekmez.

- [ ] **Adım 6: Koş** — `npx -y supabase@2.116.0 db reset` (seed dâhil hatasız) → `npx -y supabase@2.116.0 test db`
  → 108 dâhil tüm dosyalar yeşil (`66`/`90`/`95`/`86` bekçileri `contract_terms`'i otomatik tarar).
  Seed kanıtı: `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -Atc "select count(*) from
  invoices where fee_plan_id='90000000-9999-0000-0000-000000000501'"` → `3`; `"select count(*) from
  child_guardians cg join guardians g on g.id=cg.guardian_id where g.id='90000000-9999-0000-0000-000000000202'"` → `1`.
  `cd apps/web && npx vitest run tests/shared/communication.test.ts tests/shared/audit-actions.test.ts` → yeşil.

**Kabul A2:** (1) `108_g46_kayit_belgeleri.sql` `plan(36)` ve 36 assert, `test db` tümü yeşil (çıktı özeti raporda);
(2) `grep -c "'kayit_belgesi'" packages/shared/src/communication.ts` = 2 (dizi + etiket); `communication.test.ts`
"TAM 4 tür"; (3) `grep -c "contract_terms.published" packages/shared/src/audit-actions.ts` = 1; `audit-actions.test.ts`
yeşil; (4) `seed.sql` diff yalnız dosya sonuna EKLEME (`git diff --stat` tek dosya, silinen satır 0); `db reset` hatasız;
psql kanıtları 3 ve 1; (5) fikstürde `granted=false` ile rıza yokluğu ÜRETİLMEZ (yalnız `revoked_at`) — `grep -c
"false,'panel'" 108…` = 0.

### Opus denetimi — Dalga A (Workflow `kabul[]`)

`npx -y supabase@2.116.0 db reset` + `test db` (108 dâhil TÜM dosyalar yeşil; 66 #11 / 90 #53 / 95 / 86 #12 bekçileri
geçti) · `cd apps/web && npx tsc --noEmit` temiz · `npx vitest run tests/shared tests/migration-not-in-guard.test.ts`
yeşil · `git diff --name-only` = A1'in 3 yeni dosyası + A2'nin 5 dosyası, başka yok · yukarıdaki grep sayıları birebir ·
`security invoker` HİÇ geçmiyor · üç migration'da `ROLLBACK:` var.

### Fable kapanışı — Dalga A

`npm run build` + `npm run lint` (apps/web) · commit `feat(g46): kayıt belgeleri veri katmanı — contract_terms,
get_registration_form_data, kayit_belgesi log türü, log_pii_view guardian dalı (Dalga A)` · yerel yığın açık kalır.

**Workflow çağrısı (Fable):** `gorev: "G46-A"`, `plan`: bu bölümün metni (Küresel kısıtlar + Faz 0 + Dalga A),
`kapsam: ["supabase/migrations/20260912", "supabase/tests/database/108_", "supabase/seed.sql",
"packages/shared/src/communication.ts", "packages/shared/src/audit-actions.ts",
"apps/web/tests/shared/communication.test.ts"]`, `yasaklar: ["security invoker", "not in (select", "npm run build",
"supabase/functions/*", "features/official-letter/*", "mevcut migration dosyalarını düzenleme", "seed.sql'de mevcut
satır silme/değiştirme (yalnız sona ekleme)"]`, `kabul`: A1 + A2 + Opus denetimi maddeleri.

---

## Dalga B — İstemci veri katmanı + mevzuat metinleri + ayar kartı — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev B1 (kod: `@shared/documents` slug sabiti, `registration-forms/api.ts`,
`messages.ts`, `secim.ts`, `sozlesme-metin.ts`, `settings/components/sozlesme-ozel-hususlar-karti.tsx`,
`routes/settings/kayit/evrak.tsx`, `settings/ayar-dizini.ts`). **Sonnet-B** = Görev B2 (testler + bekçi sayacı +
`settings-evrak.test.tsx` mock'u). Dosya kümeleri ayrık.

### Görev B1 — api · messages · saf yardımcılar · ayar kartı (Sonnet-A)

**Dosyalar:**
- Modify: `packages/shared/src/documents.ts` (`DOCUMENT_TYPE_SLUGS` tanımının hemen ardına sabit)
- Create: `apps/web/src/features/registration-forms/api.ts`
- Create: `apps/web/src/features/registration-forms/messages.ts`
- Create: `apps/web/src/features/registration-forms/secim.ts`
- Create: `apps/web/src/features/registration-forms/sozlesme-metin.ts`
- Create: `apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx`
- Modify: `apps/web/src/routes/settings/kayit/evrak.tsx:71-77`
- Modify: `apps/web/src/features/settings/ayar-dizini.ts:259-265` (girdinin ardına yeni kayıt)

**Arayüzler — Produces (B2, C, D, E tüketir):**

```ts
// @shared/documents (EK)
export const KAYIT_FORMU_SLUGLARI = ['acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi'] as const;
export type KayitFormuSlug = (typeof KAYIT_FORMU_SLUGLARI)[number];
export function kayitFormuSluguMu(slug: string): slug is KayitFormuSlug;

// features/registration-forms/api.ts
export type KayitFormuTuru = KayitFormuSlug;
export type SaglikRizaDurumu = 'gecerli' | 'bayat' | 'yok';
export interface KayitFormuOkul { ad: string; telefon: string | null; adres: string | null; sehir: string | null; logoUrl: string | null }
export interface KayitFormuVeli { id: string; adSoyad: string; yakinlik: string; birincil: boolean; yasalTemsilci: boolean;
  acilSira: number | null; telefon: string; eposta: string | null; adres: string | null; meslek: string | null; tckn?: string | null }
export interface KayitFormuTeslimYetkilisi { ad: string; yakinlik: string; telefon: string }
export interface KayitFormuKardes { ad: string; dogumYili: number }
export interface KayitFormuSaglik { kanGrubu: string | null; alerjiler: string[]; alerjiNotu: string | null; hastaliklar: string[];
  diyetNotu: string | null; ilacNotu: string | null; acilNotu: string | null; ozelDurum: string | null }
export interface KayitFormuUcretPlan { ad: string; tutar: string; paraBirimi: string; donem: FeePeriod }
export interface KayitFormuTaksit { vade: string; tutar: string; durum: string }
export interface KayitFormuUcret { plan: KayitFormuUcretPlan | null; aylik: string | null; taksitler: KayitFormuTaksit[]; toplam: string }
export interface KayitFormuCocuk { id: string; ad: string; soyad: string; dogumTarihi: string; cinsiyet: string | null; sinif: string | null;
  kayitTarihi: string; gelisDonus: 'servis' | 'aile'; servisGuzergahi: string | null; ozelEgitim: boolean;
  veliler: KayitFormuVeli[]; teslimYetkilileri: KayitFormuTeslimYetkilisi[]; kardesler: KayitFormuKardes[];
  saglikRizaDurumu?: SaglikRizaDurumu; saglik?: KayitFormuSaglik | null; ucret?: KayitFormuUcret | null }
export interface KayitFormuOzelHususlar { surum: string; icerik: string; yayinlandiAt: string }
export interface KayitFormuVerisi { form: KayitFormuTuru; uretimTarihi: string; egitimYili: string; okul: KayitFormuOkul;
  cocuklar: KayitFormuCocuk[]; sozlesmeOzelHususlar: KayitFormuOzelHususlar | null }
export const registrationFormKeys = {
  all: (orgId: string) => ['org', orgId, 'registration-forms'] as const,
  form: (orgId: string, form: KayitFormuTuru, childIds: readonly string[]) =>
    ['org', orgId, 'registration-forms', 'form', form, [...childIds].sort().join(',')] as const,
  contractTerms: (orgId: string) => ['org', orgId, 'registration-forms', 'contract-terms'] as const,
};
export async function fetchRegistrationFormData(orgId: string, form: KayitFormuTuru, childIds: readonly string[]): Promise<KayitFormuVerisi>;
export interface ContractTermsRow { id: string; surum: string; icerik: string; yayinlandiAt: string }
export async function fetchContractTerms(orgId: string): Promise<ContractTermsRow[]>;   // yayinlandi_at desc, id desc — [0] aktif
export interface SaveContractTermsInput { organizationId: string; surum: string; icerik: string }
export async function saveContractTerms(input: SaveContractTermsInput): Promise<string>;
export async function logGuardianTcknView(orgId: string, guardianId: string): Promise<void>;

// features/registration-forms/messages.ts
export const EK1_SURUM = 'MEB OÖEİKY EK-1 (RG-14/10/2023-32339)';
export const SOZLESME_SURUM = 'MEB OÖEİKY EK-2 (RG-14/10/2023-32339)';
export const BOS_ALAN = '……………………………';
export const REGISTRATION_FORMS_METIN = { /* aşağıda */ };
export const SOZLESME_GIRIS: (okulAdi: string, cocukAdi: string, veliAdi: string) => string;
export const SOZLESME_MADDELER: readonly string[];        // 19 eleman; [0] ve [18] token taşır
export const SOZLESME_KAPANIS: (maddeSayisi: number, tarih: string) => string;
export const SOZLESME_YILDIZLI_NOT: string;
export function yakinlikEtiketi(relation: string): string;      // CHILDREN_METIN.yakinlik[relation] ?? relation
export function cinsiyetEtiketi(gender: string | null): string; // CHILDREN_METIN.form.cinsiyetSecenekleri[gender] ?? ''
export function formatKayitTarihi(iso: string): string;         // 'YYYY-MM-DD' → 'dd.MM.yyyy' (date-fns format)
export function formatTutarSade(deger: string | number): string; // Intl 'tr-TR', 2 ondalık, para simgesi YOK ("5.000,00")
export function formatYayinTarihi(iso: string): string;         // Intl 'tr-TR' dateStyle medium, Europe/Istanbul
export function dipnotSatirlari(veri: KayitFormuVerisi, surum: string, ekSatirlar?: string[]): string[];
export function mapRegistrationFormsError(error: unknown): string;

// features/registration-forms/secim.ts
export interface Ek1Ucuncu { ad: string; yakinlik: string; telefon: string; adres: string | null }
export function anneBabaSec(veliler: KayitFormuVeli[]): { anne: KayitFormuVeli | null; baba: KayitFormuVeli | null };
export function ucuncuSahisSec(cocuk: KayitFormuCocuk): Ek1Ucuncu | null;
export function imzaSahibiSec(veliler: KayitFormuVeli[]): KayitFormuVeli | null;

// features/registration-forms/sozlesme-metin.ts
export interface SozlesmeElleAlanlar { indirimAciklama: string; indirimTutar: string; yemekUcreti: string; servisUcreti: string; ekNot: string }
export const BOS_ELLE_ALANLAR: SozlesmeElleAlanlar;
export function tutarGecerliMi(deger: string): boolean;          // '' veya /^\d{1,7}([.,]\d{1,2})?$/
export function ekMaddeler(icerik: string | null | undefined): string[];
export function maddeSayisi(ekMaddeSayisi: number): number;      // 19 + n
export function sozlesmeMaddeleri(girdi: { il: string | null; egitimYili: string; aylik: string | null; ekMaddeler: string[] }): string[];
export function elleAlanSatirlari(alanlar: SozlesmeElleAlanlar): { etiket: string; deger: string }[];
```

- [ ] **Adım 1: `@shared/documents` sabiti** — `DOCUMENT_TYPE_SLUGS` tanımının hemen ardına:

```ts
// G46 — sistemden üretilebilen üç kayıt belgesi (spec §1; K-G46-4). Katalogdaki
// slug'ların ALT kümesi; features/documents (giriş noktaları) ve
// features/registration-forms (RPC türü) AYNI listeyi okur — ikisi birbirini import ETMEZ.
export const KAYIT_FORMU_SLUGLARI = ['acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi'] as const;
export type KayitFormuSlug = (typeof KAYIT_FORMU_SLUGLARI)[number];
export function kayitFormuSluguMu(slug: string): slug is KayitFormuSlug {
  return (KAYIT_FORMU_SLUGLARI as readonly string[]).includes(slug);
}
```

- [ ] **Adım 2: `api.ts`** — `features/documents/api.ts:98-146` kalıbı (rpc + `data as` eşleme). Çekirdek:

```ts
import { supabase } from '../../lib/supabase';
import type { FeePeriod } from '@shared/fees';
import type { KayitFormuSlug } from '@shared/documents';

// (yukarıdaki tipler + registrationFormKeys BİREBİR)

function veliEsle(v: Record<string, unknown>): KayitFormuVeli {
  const veli: KayitFormuVeli = {
    id: v.id as string,
    adSoyad: v.ad_soyad as string,
    yakinlik: v.yakinlik as string,
    birincil: Boolean(v.birincil),
    yasalTemsilci: Boolean(v.yasal_temsilci),
    acilSira: (v.acil_sira as number | null) ?? null,
    telefon: v.telefon as string,
    eposta: (v.eposta as string | null) ?? null,
    adres: (v.adres as string | null) ?? null,
    meslek: (v.meslek as string | null) ?? null,
  };
  // E4: anahtar YALNIZ sözleşmede döner — yoksa alan hiç eklenmez (undefined ≠ null).
  if ('tckn' in v) veli.tckn = (v.tckn as string | null) ?? null;
  return veli;
}

function cocukEsle(c: Record<string, unknown>): KayitFormuCocuk {
  const cocuk: KayitFormuCocuk = {
    id: c.id as string, ad: c.ad as string, soyad: c.soyad as string,
    dogumTarihi: c.dogum_tarihi as string, cinsiyet: (c.cinsiyet as string | null) ?? null,
    sinif: (c.sinif as string | null) ?? null, kayitTarihi: c.kayit_tarihi as string,
    gelisDonus: c.gelis_donus as 'servis' | 'aile',
    servisGuzergahi: (c.servis_guzergahi as string | null) ?? null,
    ozelEgitim: Boolean(c.ozel_egitim),
    veliler: ((c.veliler as Record<string, unknown>[]) ?? []).map(veliEsle),
    teslimYetkilileri: ((c.teslim_yetkilileri as Record<string, unknown>[]) ?? []).map((t) => ({
      ad: t.ad as string, yakinlik: t.yakinlik as string, telefon: t.telefon as string })),
    kardesler: ((c.kardesler as Record<string, unknown>[]) ?? []).map((k) => ({
      ad: k.ad as string, dogumYili: Number(k.dogum_yili) })),
  };
  if ('saglik_riza_durumu' in c) {
    cocuk.saglikRizaDurumu = c.saglik_riza_durumu as SaglikRizaDurumu;
    const s = c.saglik as Record<string, unknown> | null;
    cocuk.saglik = s ? {
      kanGrubu: (s.kan_grubu as string | null) ?? null,
      alerjiler: (s.alerjiler as string[]) ?? [],
      alerjiNotu: (s.alerji_notu as string | null) ?? null,
      hastaliklar: (s.hastaliklar as string[]) ?? [],
      diyetNotu: (s.diyet_notu as string | null) ?? null,
      ilacNotu: (s.ilac_notu as string | null) ?? null,
      acilNotu: (s.acil_notu as string | null) ?? null,
      ozelDurum: (s.ozel_durum as string | null) ?? null,
    } : null;
  }
  if ('ucret' in c) {
    const u = c.ucret as Record<string, unknown> | null;
    const plan = (u?.plan as Record<string, unknown> | null) ?? null;
    cocuk.ucret = u ? {
      plan: plan ? { ad: plan.ad as string, tutar: String(plan.tutar), paraBirimi: plan.para_birimi as string, donem: plan.donem as FeePeriod } : null,
      aylik: u.aylik == null ? null : String(u.aylik),
      taksitler: ((u.taksitler as Record<string, unknown>[]) ?? []).map((t) => ({
        vade: t.vade as string, tutar: String(t.tutar), durum: t.durum as string })),
      toplam: String(u.toplam),
    } : null;
  }
  return cocuk;
}

export async function fetchRegistrationFormData(orgId: string, form: KayitFormuTuru, childIds: readonly string[]): Promise<KayitFormuVerisi> {
  const { data, error } = await supabase.rpc('get_registration_form_data', {
    p: { organization_id: orgId, form, child_ids: [...childIds] },
  });
  if (error) throw new Error(error.message);
  const ham = data as Record<string, unknown>;
  const okul = ham.okul as Record<string, unknown>;
  const ozel = (ham.sozlesme_ozel_hususlar as Record<string, unknown> | null | undefined) ?? null;
  return {
    form: ham.form as KayitFormuTuru,
    uretimTarihi: ham.uretim_tarihi as string,
    egitimYili: ham.egitim_yili as string,
    okul: { ad: okul.ad as string, telefon: (okul.telefon as string | null) ?? null, adres: (okul.adres as string | null) ?? null,
            sehir: (okul.sehir as string | null) ?? null, logoUrl: (okul.logo_url as string | null) ?? null },
    cocuklar: ((ham.cocuklar as Record<string, unknown>[]) ?? []).map(cocukEsle),
    sozlesmeOzelHususlar: ozel ? { surum: ozel.surum as string, icerik: ozel.icerik as string, yayinlandiAt: ozel.yayinlandi_at as string } : null,
  };
}

export async function fetchContractTerms(orgId: string): Promise<ContractTermsRow[]> {
  const { data, error } = await supabase
    .from('contract_terms')
    .select('id,surum,icerik,yayinlandi_at')
    .eq('organization_id', orgId)
    .order('yayinlandi_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as { id: string; surum: string; icerik: string; yayinlandi_at: string }[]).map((r) => ({
    id: r.id, surum: r.surum, icerik: r.icerik, yayinlandiAt: r.yayinlandi_at }));
}

export async function saveContractTerms(input: SaveContractTermsInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_contract_terms', {
    p: { organizationId: input.organizationId, surum: input.surum, icerik: input.icerik },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// E4 — sözleşme çıktısında TCKN okunduğunda pii.viewed (G45 E15 kuralı: istemciden yazılır).
export async function logGuardianTcknView(orgId: string, guardianId: string): Promise<void> {
  const { error } = await supabase.rpc('log_pii_view', {
    p_org: orgId, p_entity_type: 'guardian', p_entity_id: guardianId, p_field: 'national_id',
  });
  if (error) throw new Error(error.message);
}
```

- [ ] **Adım 3: `messages.ts`** — metin sözlüğü + mevzuat sabitleri. `REGISTRATION_FORMS_METIN` anahtarları
  (değerler Türkçe, sade; D/E dalgaları `modal`/`toplu` gruplarını EKLER, B'de bu iki grup YOK):

```ts
import { format } from 'date-fns';
import { CHILDREN_METIN } from '../children/messages';
import type { KayitFormuSlug } from '@shared/documents';
import type { FeePeriod } from '@shared/fees';
import type { KayitFormuVerisi } from './api';

export const EK1_SURUM = 'MEB OÖEİKY EK-1 (RG-14/10/2023-32339)';
export const SOZLESME_SURUM = 'MEB OÖEİKY EK-2 (RG-14/10/2023-32339)';
export const BOS_ALAN = '……………………………';

export const REGISTRATION_FORMS_METIN = {
  tur: {
    'acil-durum-formu': 'Acil Durumlarda Başvuru Formu',
    'ogrenci-bilgi-formu': 'Öğrenci Bilgi Formu',
    'veli-sozlesmesi': 'Okul Öncesi Veli Sözleşmesi',
  } satisfies Record<KayitFormuSlug, string>,
  turKisa: { 'acil-durum-formu': 'EK-1', 'ogrenci-bilgi-formu': 'ÖBF', 'veli-sozlesmesi': 'Sözleşme' } satisfies Record<KayitFormuSlug, string>,
  ek1: {
    baslik: 'ACİL DURUMLARDA BAŞVURU FORMU',
    cocugun: 'ÇOCUĞUN', adi: 'Adı', soyadi: 'Soyadı',
    adresBaslik: 'ACİL DURUMLARDA BAŞVURULACAK ADRES VE TELEFONLAR',
    anne: 'ÇOCUĞUN ANNESİ', baba: 'ÇOCUĞUN BABASI', ucuncu: 'ANNE-BABA DIŞINDA ARANILACAK ÜÇÜNCÜ ŞAHIS',
    gelisDonus: 'ÇOCUĞUN OKULA GELİŞ VE DÖNÜŞ DURUMU',
    aciklamalar: 'AÇIKLAMALAR', fotograf: 'FOTOĞRAF',
    alanlar: { adiSoyadi: 'Adı Soyadı', cepTelefonu: 'Cep Telefonu', evAdresi: 'Ev Adresi', evTelefonu: 'Ev Telefonu',
               isAdresi: 'İş Adresi', isTelefonu: 'İş Telefonu', yakinlikDerecesi: 'Yakınlık Derecesi' },
    gelis: { aile: 'Aile', servis: 'Servis', diger: 'Diğer' },
    isaret: '✓',
    velininImzasi: 'Velinin İmzası', adiSoyadi: 'Adı – Soyadı',
    dipnot: 'Bu form sistem verisiyle önceden doldurulmuştur; lütfen kontrol edip imzalayın.',
  },
  obf: {
    baslik: 'ÖĞRENCİ BİLGİ FORMU',
    ogrenci: 'Öğrenci', veliler: 'Veliler', kardesler: 'Kardeşler', kardesYok: 'Kayıtlı kardeş yok',
    teslimYetkilileri: 'Teslim almaya yetkili kişiler', teslimYetkilisiYok: 'Kayıtlı yetkili yok',
    saglik: 'Sağlık beyanı', saglikYok: 'Sağlık kaydı girilmemiş',
    rizaYok: 'Sağlık alanları açık rıza bulunmadığından boş bırakıldı.',
    rizaBayat: 'Sağlık alanları, velinin güncel rıza metnini onaylaması beklendiğinden boş bırakıldı.',
    alanlar: { adSoyad: 'Adı Soyadı', dogumTarihi: 'Doğum tarihi', cinsiyet: 'Cinsiyet', sinif: 'Sınıf', kayitTarihi: 'Kayıt tarihi',
               ozelEgitim: 'Özel eğitim', gelisDonus: 'Okula geliş-dönüş', yakinlik: 'Yakınlık', meslek: 'Meslek', telefon: 'Telefon',
               eposta: 'E-posta', adres: 'Adres', yasalTemsilci: 'Yasal temsilci', kanGrubu: 'Kan grubu', alerjiler: 'Alerjiler',
               hastaliklar: 'Sürekli hastalıklar', ilac: 'Sürekli ilaç', diyet: 'Diyet', acilNot: 'Acil durum notu', ozelDurum: 'Özel durum' },
    gelis: { servis: 'Servis', aile: 'Aile' },
    evet: 'Evet', hayir: 'Hayır', yok: '—',
    beyan: 'Yukarıdaki bilgilerin doğru olduğunu beyan ederim.',
    veliImza: 'Veli', tarih: 'Tarih',
  },
  sozlesme: {
    baslik: 'OKUL ÖNCESİ VELİ SÖZLEŞME ÖRNEĞİ',
    odemePlani: 'Ödeme planı', plan: 'Plan', donem: 'Dönem', tutar: 'Tutar', vade: 'Vade', durum: 'Durum', toplam: 'Toplam',
    planYok: 'Aidat planı tanımlı değil',
    elle: { indirimAciklama: 'İndirim açıklaması', indirimTutar: 'İndirim tutarı', yemekUcreti: 'Yemek ücreti',
            servisUcreti: 'Servis ücreti', ekNot: 'Ek not' },
    elleHata: 'Tutar yalnız rakam ve en fazla iki ondalık olabilir',
    donemEtiketleri: { monthly: 'Aylık', term: 'Dönemlik', yearly: 'Yıllık' } satisfies Record<FeePeriod, string>,
    veli: 'Öğrenci Velisi', mudur: 'Okul Müdürü', adiSoyadi: 'Adı Soyadı:', imzasi: 'İmzası:', tckn: 'T.C. Kimlik No:',
    dipnot: 'Bu sözleşme ıslak imza ile geçerlidir.',
    ozelHususlarSurum: (surum: string) => `Ek maddeler sürümü: ${surum}`,
  },
  dipnot: {
    uretim: (tarih: string) => `Üretim tarihi: ${tarih}`,
    egitimYili: (yil: string) => `Eğitim yılı: ${yil}`,
    surum: (surum: string) => `Şablon: ${surum}`,
    islakImza: 'Islak imza gerekir',
  },
  ayar: {
    baslik: 'Sözleşme Ek Maddeleri',
    aciklama: 'Kayıt sözleşmesinin 19 resmî maddesinden sonra basılan, okulun kendi eklediği maddeler. Her satır bir madde; her yayım yeni sürüm olur, eski sürümler saklanır.',
    aktifSurum: 'Aktif sürüm', yayinTarihi: (t: string) => `Yayın: ${t}`,
    bos: { baslik: 'Henüz ek madde yok', aciklama: 'Sözleşme yalnız 19 resmî maddeyle basılır. İlk sürümü aşağıdan yayımla.' },
    hata: { baslik: 'Ek maddeler yüklenemedi', aciklama: 'Bağlantıda bir sorun oldu.', tekrarDene: 'Tekrar dene' },
    form: { surum: 'Sürüm etiketi', surumOrnek: 'ör. 2026-2027 v1', icerik: 'Ek maddeler (her satır bir madde)', yayimla: 'Yeni sürüm yayımla' },
    dogrulama: { surumGerekli: 'Sürüm etiketi gerekli', surumUzun: 'Sürüm etiketi en fazla 40 karakter olabilir',
                 icerikGerekli: 'En az bir madde yazılmalı', icerikUzun: 'İçerik en fazla 20000 karakter olabilir' },
    gecmis: 'Sürüm geçmişi', basari: 'Yeni sürüm yayımlandı',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkin yok.',
    gecersizGirdi: 'Girilen bilgiler geçersiz.',
    abonelikYok: 'Okulun aboneliği etkin değil.',
    bulunamadi: 'Seçilen öğrencilerden biri bulunamadı ya da görüntüleme yetkin yok.',
    surumMevcut: 'Bu sürüm etiketi zaten kullanılmış; farklı bir etiket yaz.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
  },
} as const;
```

  Mevzuat sabitleri — metin `docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md` §EK-2'den **birebir** kopyalanır
  (yalnız `[ETİKET]` yer tutucuları `{token}` olur; noktalama, boşluk, "1-"/"3- " numaralama tıpkı kaynak). Şablon:

```ts
export const SOZLESME_GIRIS = (okulAdi: string, cocukAdi: string, veliAdi: string): string =>
  `İş bu sözleşme, ${okulAdi} okulu müdürlüğü ile ${cocukAdi}'nın velisi olan ${veliAdi}'nın arasında okul öncesi eğitim alacak çocuğun eğitimine yönelik olarak karşılıklı yükümlülükleri belirlemek amacıyla düzenlenmiştir.`;

// 19 madde — kaynak dosyadan BİREBİR; [0] ve [18] tokenlı. Satır kırılımları kaynaktaki sarma değil, tek satır.
export const SOZLESME_MADDELER: readonly string[] = [
  '1-{il} İl Millî Eğitim Müdürlüğü Tespit Komisyonu tarafından {egitimYili} eğitim-öğretim yılı için belirlenen aylık katkı payı {aylikKatkiPayi} TL dir.',
  '2-Veli belirlenen katkı payını her ayın 15 ini takip eden ilk üç iş günü içinde öder.',
  // … 3-18 kaynaktan aynen …
  '19-Sözleşmede belirtilen hususlarla ilgili yaşanacak uyuşmazlık halinde {il} ilindeki mahkemeler yetkilidir.',
];
export const SOZLESME_KAPANIS = (maddeSayisi: number, tarih: string): string =>
  `İş bu sözleşme ${maddeSayisi} madde olup ${tarih} tarihinde iki nüsha olarak düzenlenmiş ve taraflarca imza edilmiştir.`;
export const SOZLESME_YILDIZLI_NOT =
  '* Bu sözleşmeye Yönetmelik maddelerine aykırı olmamak kaydıyla okul yönetimince gerektiğinde madde eklenebilir.';
```

  Yardımcılar:

```ts
export function yakinlikEtiketi(relation: string): string {
  return (CHILDREN_METIN.yakinlik as Record<string, string>)[relation] ?? relation;
}
export function cinsiyetEtiketi(gender: string | null): string {
  if (!gender) return '';
  return (CHILDREN_METIN.form.cinsiyetSecenekleri as Record<string, string>)[gender] ?? gender;
}
export function formatKayitTarihi(iso: string): string {
  return format(new Date(iso), 'dd.MM.yyyy');
}
export function formatTutarSade(deger: string | number): string {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(deger));
}
export function formatYayinTarihi(iso: string): string {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'Europe/Istanbul' }).format(new Date(iso));
}
export function dipnotSatirlari(veri: KayitFormuVerisi, surum: string, ekSatirlar: string[] = []): string[] {
  const D = REGISTRATION_FORMS_METIN.dipnot;
  return [D.uretim(formatKayitTarihi(veri.uretimTarihi)), D.egitimYili(veri.egitimYili), D.surum(surum), D.islakImza, ...ekSatirlar];
}
export function mapRegistrationFormsError(error: unknown): string {
  const H = REGISTRATION_FORMS_METIN.hatalar;
  if (error instanceof Error) {
    if (error.message.includes('surum_mevcut')) return H.surumMevcut;
    if (error.message.includes('bulunamadi')) return H.bulunamadi;
    if (error.message.includes('yetkisiz')) return H.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return H.gecersizGirdi;
    if (error.message.includes('abonelik_yok')) return H.abonelikYok;
  }
  return H.bilinmeyen;
}
```

  `format(new Date('YYYY-MM-DD'), …)` yerel saat kaymasına takılırsa (`istanbulBugun` notu) `new Date(iso + 'T00:00:00')`
  kullan — `formatEvrakTarihi`'nin `date-fns` `format`'ı `turkce-yerel-guard`'a takılmaz.

- [ ] **Adım 4: `secim.ts`** (saf, React'siz):

```ts
import type { KayitFormuCocuk, KayitFormuVeli } from './api';
import { yakinlikEtiketi } from './messages';

export interface Ek1Ucuncu { ad: string; yakinlik: string; telefon: string; adres: string | null }

export function anneBabaSec(veliler: KayitFormuVeli[]): { anne: KayitFormuVeli | null; baba: KayitFormuVeli | null } {
  return {
    anne: veliler.find((v) => v.yakinlik === 'anne') ?? null,
    baba: veliler.find((v) => v.yakinlik === 'baba') ?? null,
  };
}

// Mevzuat ekleri dosyası §EK-1 eşlemesi: anne/baba dışı yasal temsilci → acil kişi (küçük sıra önce)
// → ilk onaylı teslim yetkilisi (RPC can_pickup önce sıralar) → yok.
export function ucuncuSahisSec(cocuk: KayitFormuCocuk): Ek1Ucuncu | null {
  const digerler = cocuk.veliler.filter((v) => v.yakinlik !== 'anne' && v.yakinlik !== 'baba');
  const yasal = digerler.find((v) => v.yasalTemsilci);
  const acil = [...digerler.filter((v) => v.acilSira !== null)].sort((a, b) => (a.acilSira ?? 0) - (b.acilSira ?? 0))[0];
  const veli = yasal ?? acil ?? null;
  if (veli) return { ad: veli.adSoyad, yakinlik: yakinlikEtiketi(veli.yakinlik), telefon: veli.telefon, adres: veli.adres };
  const kisi = cocuk.teslimYetkilileri[0];
  return kisi ? { ad: kisi.ad, yakinlik: kisi.yakinlik, telefon: kisi.telefon, adres: null } : null;
}

export function imzaSahibiSec(veliler: KayitFormuVeli[]): KayitFormuVeli | null {
  return veliler.find((v) => v.birincil) ?? veliler.find((v) => v.yasalTemsilci) ?? veliler[0] ?? null;
}
```

- [ ] **Adım 5: `sozlesme-metin.ts`** (saf):

```ts
import { BOS_ALAN, REGISTRATION_FORMS_METIN, SOZLESME_MADDELER, formatTutarSade } from './messages';

export interface SozlesmeElleAlanlar { indirimAciklama: string; indirimTutar: string; yemekUcreti: string; servisUcreti: string; ekNot: string }
export const BOS_ELLE_ALANLAR: SozlesmeElleAlanlar = { indirimAciklama: '', indirimTutar: '', yemekUcreti: '', servisUcreti: '', ekNot: '' };
const TUTAR_DESENI = /^\d{1,7}([.,]\d{1,2})?$/;

export function tutarGecerliMi(deger: string): boolean {
  return deger.trim() === '' || TUTAR_DESENI.test(deger.trim());
}
export function ekMaddeler(icerik: string | null | undefined): string[] {
  return (icerik ?? '').split(/\r?\n/).map((s) => s.trim()).filter((s) => s.length > 0);
}
export function maddeSayisi(ekMaddeSayisi: number): number {
  return SOZLESME_MADDELER.length + ekMaddeSayisi;
}
export function sozlesmeMaddeleri(girdi: { il: string | null; egitimYili: string; aylik: string | null; ekMaddeler: string[] }): string[] {
  const il = girdi.il?.trim() ? girdi.il.trim() : BOS_ALAN;
  const yil = girdi.egitimYili.replace('-', '/');
  const aylik = girdi.aylik ? formatTutarSade(girdi.aylik) : BOS_ALAN;
  const resmi = SOZLESME_MADDELER.map((m) =>
    m.replaceAll('{il}', il).replaceAll('{egitimYili}', yil).replaceAll('{aylikKatkiPayi}', aylik));
  const ek = girdi.ekMaddeler.map((m, i) => `${SOZLESME_MADDELER.length + i + 1}-${m}`);
  return [...resmi, ...ek];
}
export function elleAlanSatirlari(alanlar: SozlesmeElleAlanlar): { etiket: string; deger: string }[] {
  const E = REGISTRATION_FORMS_METIN.sozlesme.elle;
  const tutar = (d: string) => (d.trim() ? formatTutarSade(d.trim().replace(',', '.')) : '');
  const satirlar = [
    { etiket: E.indirimAciklama, deger: alanlar.indirimAciklama.trim() },
    { etiket: E.indirimTutar, deger: tutar(alanlar.indirimTutar) },
    { etiket: E.yemekUcreti, deger: tutar(alanlar.yemekUcreti) },
    { etiket: E.servisUcreti, deger: tutar(alanlar.servisUcreti) },
    { etiket: E.ekNot, deger: alanlar.ekNot.trim() },
  ];
  return satirlar.filter((s) => s.deger !== '');
}
```

- [ ] **Adım 6: Ayar kartı `sozlesme-ozel-hususlar-karti.tsx`** — kalıp `privacy/components/hukuki-metin-duzenleyici.tsx`
  (useForm + zodResolver + useMutation + toast + invalidate; `FormField`/`Input`/`Textarea`/`Button` kullanımı O dosyadaki
  gibi). Kartın sözleşmesi:

```tsx
export interface SozlesmeOzelHususlarKartiProps { orgId: string }
export function SozlesmeOzelHususlarKarti({ orgId }: SozlesmeOzelHususlarKartiProps) {
  // useQuery({ queryKey: registrationFormKeys.contractTerms(orgId), queryFn: () => fetchContractTerms(orgId) })
  // aktif = data[0] ?? null; gecmis = data.slice(1)
  // Zod: surum trim 1..40 (A.dogrulama.surumGerekli/surumUzun), icerik trim 1..20000 (icerikGerekli/icerikUzun)
  // defaults { surum: '', icerik: aktif?.icerik ?? '' } — useMemo + values/resetOptions kalıbı hukuki-metin-duzenleyici:60-66
  // useMutation(saveContractTerms) → onSuccess: toast.success(A.basari), invalidateQueries(registrationFormKeys.contractTerms(orgId)), form.reset({surum:'', icerik})
  //   onError: toast.error(mapRegistrationFormsError(e)) + form.setError('surum', …) yalnız surum_mevcut'ta
}
```

  Kök işaretleme (çıpa bekçisi `id="ayar-sozlesme-ozel-hususlar"` bu dosyada geçmeli):

```tsx
<section id="ayar-sozlesme-ozel-hususlar" aria-labelledby="ayar-sozlesme-ozel-hususlar-baslik" className="mt-8 max-w-3xl scroll-mt-24">
  <Card className="flex flex-col gap-5 p-5">
    <div>
      <h2 id="ayar-sozlesme-ozel-hususlar-baslik" className="text-subtitle font-semibold text-natural-text">{A.baslik}</h2>
      <p className="mt-1 text-caption text-natural-text-muted">{A.aciklama}</p>
    </div>
    {query.isPending ? <Skeleton className="h-32 w-full" /> : query.isError ? (
      <EmptyState title={A.hata.baslik} description={A.hata.aciklama} action={<Button onClick={() => void query.refetch()}>{A.hata.tekrarDene}</Button>} />
    ) : (
      <>
        {aktif ? (
          <div data-testid="sozlesme-aktif-surum" className="rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
            <p className="text-caption font-semibold text-natural-text-muted">{A.aktifSurum}: {aktif.surum} · {A.yayinTarihi(formatYayinTarihi(aktif.yayinlandiAt))}</p>
            <p className="mt-2 whitespace-pre-line text-body text-natural-text">{aktif.icerik}</p>
          </div>
        ) : (
          <EmptyState title={A.bos.baslik} description={A.bos.aciklama} />
        )}
        <form onSubmit={form.handleSubmit((d) => mutation.mutate({ organizationId: orgId, surum: d.surum, icerik: d.icerik }))} className="flex flex-col gap-3">
          {/* FormField + Input (surum, placeholder A.form.surumOrnek) · FormField + Textarea (icerik, rows 8) — hukuki-metin-duzenleyici kalıbı */}
          <Button type="submit" loading={mutation.isPending}>{A.form.yayimla}</Button>
        </form>
        {gecmis.length > 0 ? (
          <div>
            <p className="text-caption font-semibold text-natural-text-muted">{A.gecmis}</p>
            <ul data-testid="sozlesme-surum-gecmisi" className="mt-1 flex flex-col gap-1 text-caption text-natural-text-secondary">
              {gecmis.map((r) => <li key={r.id}>{r.surum} · {formatYayinTarihi(r.yayinlandiAt)}</li>)}
            </ul>
          </div>
        ) : null}
      </>
    )}
  </Card>
</section>
```

- [ ] **Adım 7: Rota + arama dizini** — `evrak.tsx:71-77` dönüşü:

```tsx
  return (
    <SettingsShell>
      <div id="ayar-belge-katalogu" className="max-w-3xl scroll-mt-24">
        <EvrakKatalogListesi orgId={orgId as string} rows={query.data} />
      </div>
      {/* G46 Dalga B — sözleşme ek maddeleri (contract_terms), spec §6.5. Kart kendi sorgusunu taşır. */}
      <SozlesmeOzelHususlarKarti orgId={orgId as string} />
    </SettingsShell>
  );
```

  `ayar-dizini.ts` — `'ayar-belge-tarama-izni'` kaydının hemen ardına:

```ts
  // G46 Dalga B (spec §6.5) — sözleşme ek maddeleri kartı (features/settings/components/
  // sozlesme-ozel-hususlar-karti.tsx). Sayfa izni org.settings ile aynı → `izin` alanı YOK.
  {
    cipa: 'ayar-sozlesme-ozel-hususlar',
    sayfa: 'kayit/evrak',
    ad: 'Sözleşme ek maddeleri',
    aciklama: 'Kayıt sözleşmesinin resmî 19 maddesinden sonra basılan okul maddeleri; sürümlü, eski sürümler saklanır.',
  },
```

- [ ] **Adım 8: Doğrula** — `cd apps/web && npx tsc --noEmit` temiz; `npx vitest run tests/design-guard.test.ts
  tests/turkce-yerel-guard.test.ts tests/ui/showcase.test.tsx` yeşil (B2'nin testleri Opus'ta birlikte koşar).

**Kabul B1:** (1) `grep -c "KAYIT_FORMU_SLUGLARI" packages/shared/src/documents.ts` = 2 (tanım + fonksiyon);
(2) `api.ts`'te `supabase.rpc('get_registration_form_data'` · `'save_contract_terms'` · `'log_pii_view'` birer kez,
`.from('contract_terms')` bir kez; `'tckn' in v` koşulu var (anahtar yoksa alan eklenmez);
(3) `SOZLESME_MADDELER.length` 19 — `grep -c "^  '[0-9]*-" messages.ts` = 19; `{il}` 2 kez, `{egitimYili}` 1, `{aylikKatkiPayi}` 1;
(4) `grep -c "official-letter" apps/web/src/features/registration-forms/*.ts` = 0 (E7); `grep -c "toUpperCase" …/*.ts` = 0;
(5) kart dosyasında `id="ayar-sozlesme-ozel-hususlar"` 1 kez, `useQuery`/`useMutation` var, ham `<button>`/`<input>` yok;
(6) `ayar-dizini.ts` `cipa: '` sayısı 39 → **40**; (7) `tsc` temiz; design-guard + turkce-yerel-guard yeşil.

### Görev B2 — Testler (Sonnet-B)

**Dosyalar:**
- Create: `apps/web/tests/features/registration-forms-api.test.ts`
- Create: `apps/web/tests/features/registration-forms-mevzuat.test.ts`
- Create: `apps/web/tests/features/registration-forms-secim.test.ts`
- Create: `apps/web/tests/features/sozlesme-ozel-hususlar.test.tsx`
- Modify: `apps/web/tests/features/ayar-rotalari-bekci.test.ts:220-221` (39 → 40, test adı)
- Modify: `apps/web/tests/routes/settings-evrak.test.tsx` (yeni `vi.mock` — kart gerçek istemciye gitmesin)

**Arayüzler — Consumes:** B1'in tüm export'ları (yukarıdaki blok). Fikstür üreticileri BU dosyada değil,
Dalga C'de ortaklaşır; B2 kendi küçük nesnelerini yazar.

- [ ] **Adım 1: `registration-forms-api.test.ts`** — `vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }))`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));
import { supabase } from '../../src/lib/supabase';
import { fetchRegistrationFormData, saveContractTerms, logGuardianTcknView, registrationFormKeys } from '../../src/features/registration-forms/api';

const rpc = vi.mocked(supabase.rpc);

describe('registration-forms api (G46 Dalga B)', () => {
  beforeEach(() => rpc.mockReset());

  it('fetchRegistrationFormData: rpc p sözleşmesi + snake→camel eşleme; tckn anahtarı yoksa alan YOK', async () => {
    rpc.mockResolvedValue({ data: {
      form: 'acil-durum-formu', uretim_tarihi: '2026-09-12', egitim_yili: '2026-2027',
      okul: { ad: 'Okul', telefon: null, adres: null, sehir: 'Ankara', logo_url: null },
      cocuklar: [{ id: 'c1', ad: 'Elif', soyad: 'Demir', dogum_tarihi: '2022-04-12', cinsiyet: 'female', sinif: 'Papatya',
        kayit_tarihi: '2026-09-01', gelis_donus: 'servis', servis_guzergahi: 'Hat 1', ozel_egitim: false,
        veliler: [{ id: 'g1', ad_soyad: 'Ayşe', yakinlik: 'anne', birincil: true, yasal_temsilci: true, acil_sira: null,
                    telefon: '0555', eposta: null, adres: null, meslek: null }],
        teslim_yetkilileri: [], kardesler: [{ ad: 'Can Demir', dogum_yili: 2024 }] }],
    }, error: null } as never);
    const v = await fetchRegistrationFormData('org-1', 'acil-durum-formu', ['c1']);
    expect(rpc).toHaveBeenCalledWith('get_registration_form_data', { p: { organization_id: 'org-1', form: 'acil-durum-formu', child_ids: ['c1'] } });
    expect(v.cocuklar[0].veliler[0]).not.toHaveProperty('tckn');
    expect(v.cocuklar[0]).not.toHaveProperty('ucret');
    expect(v.cocuklar[0]).not.toHaveProperty('saglikRizaDurumu');
    expect(v.cocuklar[0].kardesler[0]).toEqual({ ad: 'Can Demir', dogumYili: 2024 });
    expect(v.sozlesmeOzelHususlar).toBeNull();
  });

  it('sözleşme çıktısı: tckn/ucret/sozlesme_ozel_hususlar eşlenir', async () => {
    rpc.mockResolvedValue({ data: {
      form: 'veli-sozlesmesi', uretim_tarihi: '2026-09-12', egitim_yili: '2026-2027',
      okul: { ad: 'Okul', telefon: null, adres: null, sehir: null, logo_url: null },
      cocuklar: [{ id: 'c1', ad: 'Elif', soyad: 'Demir', dogum_tarihi: '2022-04-12', cinsiyet: null, sinif: null, kayit_tarihi: '2026-09-01',
        gelis_donus: 'aile', servis_guzergahi: null, ozel_egitim: false,
        veliler: [{ id: 'g1', ad_soyad: 'Ayşe', yakinlik: 'anne', birincil: true, yasal_temsilci: true, acil_sira: null, telefon: '0555', eposta: null, adres: null, meslek: null, tckn: '10000000146' }],
        teslim_yetkilileri: [], kardesler: [],
        ucret: { plan: { ad: 'Aylık', tutar: 5000, para_birimi: 'TRY', donem: 'monthly' }, aylik: 5000, taksitler: [{ vade: '2026-09-05', tutar: 5000, durum: 'paid' }], toplam: 5000 } }],
      sozlesme_ozel_hususlar: { surum: 'v1', icerik: 'Madde', yayinlandi_at: '2026-09-01T00:00:00Z' },
    }, error: null } as never);
    const v = await fetchRegistrationFormData('org-1', 'veli-sozlesmesi', ['c1']);
    expect(v.cocuklar[0].veliler[0].tckn).toBe('10000000146');
    expect(v.cocuklar[0].ucret?.plan?.donem).toBe('monthly');
    expect(v.cocuklar[0].ucret?.aylik).toBe('5000');
    expect(v.cocuklar[0].ucret?.taksitler[0]).toEqual({ vade: '2026-09-05', tutar: '5000', durum: 'paid' });
    expect(v.sozlesmeOzelHususlar?.surum).toBe('v1');
  });

  it('rpc hatası Error(message) olarak yükselir', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'bulunamadi' } } as never);
    await expect(fetchRegistrationFormData('org-1', 'acil-durum-formu', ['c1'])).rejects.toThrow('bulunamadi');
  });

  it('saveContractTerms camelCase p; logGuardianTcknView log_pii_view guardian×national_id', async () => {
    rpc.mockResolvedValue({ data: 'id-1', error: null } as never);
    await expect(saveContractTerms({ organizationId: 'org-1', surum: 'v1', icerik: 'x' })).resolves.toBe('id-1');
    expect(rpc).toHaveBeenCalledWith('save_contract_terms', { p: { organizationId: 'org-1', surum: 'v1', icerik: 'x' } });
    rpc.mockResolvedValue({ data: null, error: null } as never);
    await logGuardianTcknView('org-1', 'g1');
    expect(rpc).toHaveBeenCalledWith('log_pii_view', { p_org: 'org-1', p_entity_type: 'guardian', p_entity_id: 'g1', p_field: 'national_id' });
  });

  it('registrationFormKeys.form çocuk sırasından bağımsız', () => {
    expect(registrationFormKeys.form('o', 'acil-durum-formu', ['b', 'a'])).toEqual(registrationFormKeys.form('o', 'acil-durum-formu', ['a', 'b']));
  });
});
```

- [ ] **Adım 2: `registration-forms-mevzuat.test.ts`** — kaynak dosya ham okunur (`import.meta.glob` `?raw`, kalıp
  `tests/migration-not-in-guard.test.ts:6-8`):

```ts
import { describe, it, expect } from 'vitest';
import { SOZLESME_MADDELER, SOZLESME_YILDIZLI_NOT, EK1_SURUM, SOZLESME_SURUM, SOZLESME_KAPANIS } from '../../src/features/registration-forms/messages';

const KAYNAK = import.meta.glob('../../../docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const doc = Object.values(KAYNAK)[0] ?? '';
const duzle = (s: string) => s.replace(/\s+/g, ' ').trim();
function kaynakMadde(n: number): string {
  const bas = doc.indexOf(`\n${n}-`); const son = doc.indexOf(`\n${n + 1}-`, bas + 1);
  return duzle(doc.slice(bas + 1, son));
}

describe('mevzuat metinleri (G46 E11 — kaynak: 2026-09-12-g46-mevzuat-ekleri.md)', () => {
  it('kaynak dosya okunuyor (kör-tarama sigortası)', () => { expect(doc.length).toBeGreaterThan(1000); });
  it('19 madde, sırayla numaralı', () => {
    expect(SOZLESME_MADDELER).toHaveLength(19);
    SOZLESME_MADDELER.forEach((m, i) => expect(m.startsWith(`${i + 1}-`)).toBe(true));
  });
  it('madde 16 kaynakla birebir (teslim kişileri — EK-1 bağı)', () => { expect(duzle(SOZLESME_MADDELER[15])).toBe(kaynakMadde(16)); });
  it('madde 8 kaynakla birebir (açık tırnak dâhil)', () => { expect(duzle(SOZLESME_MADDELER[7])).toBe(kaynakMadde(8)); });
  it('madde 1 ve 19 tokenları', () => {
    expect(SOZLESME_MADDELER[0]).toContain('{il}'); expect(SOZLESME_MADDELER[0]).toContain('{egitimYili}'); expect(SOZLESME_MADDELER[0]).toContain('{aylikKatkiPayi}');
    expect(SOZLESME_MADDELER[18]).toContain('{il}');
  });
  it('yıldızlı not ve sürüm etiketleri', () => {
    expect(SOZLESME_YILDIZLI_NOT.startsWith('* Bu sözleşmeye')).toBe(true);
    expect(EK1_SURUM).toContain('RG-14/10/2023-32339'); expect(SOZLESME_SURUM).toContain('RG-14/10/2023-32339');
    expect(SOZLESME_KAPANIS(21, '12.09.2026')).toBe('İş bu sözleşme 21 madde olup 12.09.2026 tarihinde iki nüsha olarak düzenlenmiş ve taraflarca imza edilmiştir.');
  });
});
```

  Not: kaynak dosyada madde 8'in tırnaklı kısmı `"okula devamında` ile başlar — `duzle` boşlukları tekler, tırnağa dokunmaz.

- [ ] **Adım 3: `registration-forms-secim.test.ts`** — `anneBabaSec` (anne/baba bulur, `vasi` anne sayılmaz);
  `ucuncuSahisSec` dört dal: yasal temsilci vasi → o; yalnız acil kişi (dede acilSira 2, anneanne acilSira 1) → anneanne;
  hiçbiri yoksa `teslimYetkilileri[0]`; o da yoksa `null`; anne/baba `acilSira` taşısa bile ÜÇÜNCÜ şahıs OLMAZ;
  `imzaSahibiSec` birincil → yasal → ilk → null; `sozlesmeMaddeleri` ({il:'Ankara', egitimYili:'2026-2027', aylik:'5000.00',
  ekMaddeler:['A','B']}) → 21 eleman, `[0]` `'Ankara'` ve `'2026/2027'` ve `'5.000,00 TL'` içerir, `[19]` `'20-A'`, `[20]` `'21-B'`;
  `il: null` → `[0]` `BOS_ALAN` içerir; `maddeSayisi(2)` 21; `ekMaddeler('a\n\n b \r\n')` → `['a','b']`; `tutarGecerliMi`
  ('' true, '1500' true, '1500,5' true, '15a' false, '1.234.567' false); `elleAlanSatirlari` boşları atar, tutarı biçimler.

- [ ] **Adım 4: `sozlesme-ozel-hususlar.test.tsx`** — `hukuki-metin.test.tsx` kalıbı (QueryClientProvider + Toaster;
  `vi.mock('../../src/features/registration-forms/api', async (importOriginal) => ({ ...(await importOriginal()), fetchContractTerms: vi.fn(), saveContractTerms: vi.fn() }))`):
  (a) yükleniyor → skeleton, hazır → `sozlesme-aktif-surum` testid'i etiket+içerik; (b) hata → `A.hata.baslik` + Tekrar dene
  `fetchContractTerms` ikinci çağrı; (c) boş liste → `A.bos.baslik`, form yine görünür; (d) geçmiş: 3 satır fikstüründe
  `sozlesme-surum-gecmisi` 2 `li`; (e) yayımla: sürüm + içerik yaz → `saveContractTerms` `{ organizationId:'org-1', surum, icerik }`
  ile çağrılır, toast `A.basari`, `fetchContractTerms` yeniden çağrılır (invalidate); (f) `saveContractTerms` reject
  `Error('surum_mevcut')` → ekranda `H.surumMevcut`; (g) boş sürüm → `A.dogrulama.surumGerekli`, `saveContractTerms` ÇAĞRILMAZ.

- [ ] **Adım 5: Bekçi + rota testi** — `ayar-rotalari-bekci.test.ts:220-221`: `it('40 kayıt; …` ve `toHaveLength(40)`; yorum
  satırına `// G46 Dalga B: ayar-sozlesme-ozel-hususlar eklendi (39 → 40).` `settings-evrak.test.tsx`: mevcut mock'ların
  yanına `vi.mock('../../src/features/registration-forms/api', async (importOriginal) => { const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>(); return { ...actual, fetchContractTerms: vi.fn().mockResolvedValue([]), saveContractTerms: vi.fn() }; });`
  ve mevcut testlere dokunmadan bir test: hazır durumda `REGISTRATION_FORMS_METIN.ayar.baslik` başlığı görünür.

- [ ] **Adım 6: Koş** — `cd apps/web && npx vitest run tests/features/registration-forms-api.test.ts
  tests/features/registration-forms-mevzuat.test.ts tests/features/registration-forms-secim.test.ts
  tests/features/sozlesme-ozel-hususlar.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/routes/settings-evrak.test.tsx`
  → yeşil; `npx tsc --noEmit` temiz.

**Kabul B2:** (1) dört yeni test dosyası, toplam ≥ 22 `it(`; (2) mevzuat testi kaynak dosyayı `?raw` okur ve madde 8 + 16
karşılaştırması var; (3) bekçi `toHaveLength(40)`; (4) `settings-evrak.test.tsx` `registration-forms/api` mock'u var,
mevcut `it(` sayısı azalmadı; (5) listelenen altı dosya yeşil; `tsc` temiz.

### Opus denetimi — Dalga B

`npx tsc --noEmit` · `npx vitest run tests/features tests/routes/settings-evrak.test.tsx tests/design-guard.test.ts
tests/turkce-yerel-guard.test.ts tests/ui/showcase.test.tsx` yeşil · `git diff --name-only` = B1 8 dosya + B2 6 dosya ·
grep sayıları birebir · `SOZLESME_MADDELER` metinleri kaynakla birebir (Opus 3 rastgele maddeyi kaynak dosyayla göz kontrolü
yapar — Rev. 1 "birebir kopya" kuralı) · `features/registration-forms` içinde `official-letter` import'u YOK.

### Fable kapanışı — Dalga B

build + lint · commit `feat(g46): kayıt formu istemci veri katmanı, mevzuat metinleri ve sözleşme ek maddeleri kartı (Dalga B)`.

**Workflow çağrısı:** `gorev: "G46-B"`, `kapsam: ["packages/shared/src/documents.ts", "apps/web/src/features/registration-forms/",
"apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx", "apps/web/src/routes/settings/kayit/evrak.tsx",
"apps/web/src/features/settings/ayar-dizini.ts", "apps/web/tests/features/registration-forms-", "apps/web/tests/features/sozlesme-ozel-hususlar.test.tsx",
"apps/web/tests/features/ayar-rotalari-bekci.test.ts", "apps/web/tests/routes/settings-evrak.test.tsx"]`,
`yasaklar: ["features/official-letter import", "toUpperCase", "components/ui altına yeni bileşen", "npm run build",
"mevzuat metnini yeniden yazma (kaynak dosyadan kopya)"]`.

---

## Dalga C — A4 kabuk + üç form bileşeni + showcase — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev C1 (`components/form-sayfasi.tsx`, `ek1-form.tsx`, `ogrenci-bilgi-formu.tsx`,
`veli-sozlesmesi.tsx`, `routes/dev/showcase/kayit-formu-section.tsx`, `routes/dev/showcase.tsx`). **Sonnet-B** = Görev C2
(`tests/features/registration-forms-fixtures.ts`, `tests/features/kayit-formlari.test.tsx`).

### Görev C1 — Form bileşenleri (Sonnet-A)

**Dosyalar:**
- Create: `apps/web/src/features/registration-forms/components/form-sayfasi.tsx`
- Create: `apps/web/src/features/registration-forms/components/ek1-form.tsx`
- Create: `apps/web/src/features/registration-forms/components/ogrenci-bilgi-formu.tsx`
- Create: `apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx`
- Create: `apps/web/src/routes/dev/showcase/kayit-formu-section.tsx`
- Modify: `apps/web/src/routes/dev/showcase.tsx` (import + `SECTIONS` son eleman)

**Arayüzler — Produces (C2, D, E tüketir):**

```tsx
// form-sayfasi.tsx
export interface FormSayfasiProps { okul: KayitFormuOkul; kampusEtiketi?: string; baslik: string; dipnotSatirlari: string[]; testId?: string; children: ReactNode }
export function FormSayfasi(props: FormSayfasiProps): JSX.Element;      // <article data-testid={testId}> … </article>
export function Alan({ etiket, deger }: { etiket: string; deger?: string | null }): JSX.Element; // boşsa noktalı alt çizgi (data-bos="true")
export function BolumBasligi({ children }: { children: ReactNode }): JSX.Element;
export function ImzaKutusu({ etiket, satirlar }: { etiket: string; satirlar: { etiket: string; deger?: string | null }[] }): JSX.Element;
// ek1-form.tsx
export interface KayitFormuProps { veri: KayitFormuVerisi; cocuk: KayitFormuCocuk; kampusEtiketi?: string }
export function Ek1Form(props: KayitFormuProps): JSX.Element;           // testId 'ek1-form'
// ogrenci-bilgi-formu.tsx
export function OgrenciBilgiFormu(props: KayitFormuProps): JSX.Element; // testId 'obf-form'; rıza dipnotu data-testid="obf-riza-dipnot"
// veli-sozlesmesi.tsx
export interface VeliSozlesmesiProps extends KayitFormuProps { elleAlanlar: SozlesmeElleAlanlar }
export function VeliSozlesmesi(props: VeliSozlesmesiProps): JSX.Element; // testId 'sozlesme-form'; maddeler data-testid="sozlesme-madde"; ödeme planı data-testid="sozlesme-odeme-plani"
```

- [ ] **Adım 1: `form-sayfasi.tsx`** — sınıflar `belge-govde.tsx:121-149`'dan kopya (dosya import EDİLMEZ):

```tsx
import type { ReactNode } from 'react';
import { Logo } from '../../../components/brand/Logo';
import { cn } from '../../../lib/cn';
import type { KayitFormuOkul } from '../api';

export function FormSayfasi({ okul, kampusEtiketi, baslik, dipnotSatirlari, testId, children }: FormSayfasiProps) {
  return (
    <article data-testid={testId} className="mx-auto flex w-full max-w-3xl flex-col gap-6 bg-natural-surface-raised p-8 font-serif text-natural-text sm:p-12">
      <header className="flex flex-col items-center gap-1 text-center">
        {okul.logoUrl ? <img src={okul.logoUrl} alt="" className="mb-1 size-12 object-contain" /> : <Logo size={48} className="mb-1" />}
        <p className="text-subtitle font-semibold">{okul.ad}</p>
        {kampusEtiketi ? <p className="text-caption text-natural-text-muted">{kampusEtiketi}</p> : null}
        <p className="text-caption text-natural-text-muted">{[okul.adres, okul.telefon].filter(Boolean).join(' · ')}</p>
      </header>
      <h1 className="border-b-2 border-double border-natural-border pb-2 text-center text-title font-semibold uppercase">{baslik}</h1>
      {children}
      <footer className="border-t border-natural-border-subtle pt-2 text-caption text-natural-text-muted">{dipnotSatirlari.join(' · ')}</footer>
    </article>
  );
}

export function Alan({ etiket, deger }: { etiket: string; deger?: string | null }) {
  const bos = !deger;
  return (
    <div className="flex gap-2 text-body">
      <span className="shrink-0 text-natural-text-muted">{etiket}:</span>
      <span data-bos={bos ? 'true' : undefined} className={cn('min-w-0 flex-1', bos && 'border-b border-dotted border-natural-border')}>
        {bos ? ' ' : deger}
      </span>
    </div>
  );
}

export function BolumBasligi({ children }: { children: ReactNode }) {
  return <h2 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">{children}</h2>;
}

export function ImzaKutusu({ etiket, satirlar }: { etiket: string; satirlar: { etiket: string; deger?: string | null }[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption font-semibold uppercase text-natural-text-muted">{etiket}</p>
      {satirlar.map((s) => <Alan key={s.etiket} etiket={s.etiket} deger={s.deger} />)}
      <div className="mt-1 h-16 border border-natural-border" aria-hidden />
    </div>
  );
}
```

- [ ] **Adım 2: `ek1-form.tsx`** — mevzuat dosyası §EK-1 satır sırası. Kişi bloğu yardımcı bileşeni (dosya-içi):

```tsx
function KisiBlogu({ baslik, kisi, yakinlik }: { baslik: string; kisi: { adSoyad: string; telefon: string; adres: string | null } | null; yakinlik?: string | null }) {
  const A = REGISTRATION_FORMS_METIN.ek1.alanlar;
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-1">
        <BolumBasligi>{baslik}</BolumBasligi>
        <Alan etiket={A.adiSoyadi} deger={kisi?.adSoyad} />
        <Alan etiket={A.cepTelefonu} deger={kisi?.telefon} />
        {yakinlik !== undefined ? <Alan etiket={A.yakinlikDerecesi} deger={yakinlik} /> : null}
        <Alan etiket={A.evAdresi} deger={kisi?.adres} />
        <Alan etiket={A.evTelefonu} />
        <Alan etiket={A.isAdresi} />
        <Alan etiket={A.isTelefonu} />
      </div>
      <div className="flex gap-3 sm:flex-col">
        <div className="min-h-24 flex-1 border border-natural-border p-2 text-caption text-natural-text-muted">{REGISTRATION_FORMS_METIN.ek1.aciklamalar}</div>
        <div className="flex h-24 w-20 items-center justify-center border border-natural-border text-caption text-natural-text-muted">{REGISTRATION_FORMS_METIN.ek1.fotograf}</div>
      </div>
    </section>
  );
}
```

  `Ek1Form`: `const { anne, baba } = anneBabaSec(cocuk.veliler); const ucuncu = ucuncuSahisSec(cocuk); const imza = imzaSahibiSec(cocuk.veliler);`
  — `FormSayfasi` (`baslik={E.baslik}`, `testId="ek1-form"`, `dipnotSatirlari={[...dipnotSatirlari(veri, EK1_SURUM), E.dipnot]}`);
  gövde: `BolumBasligi E.cocugun` + `Alan E.adi cocuk.ad` + `Alan E.soyadi cocuk.soyad` · `<h2 className="text-body font-semibold uppercase text-center">{E.adresBaslik}</h2>` ·
  `KisiBlogu E.anne anne` · `KisiBlogu E.baba baba` · `KisiBlogu E.ucuncu {ucuncu && {adSoyad: ucuncu.ad, telefon: ucuncu.telefon, adres: ucuncu.adres}} yakinlik={ucuncu?.yakinlik ?? null}` ·
  geliş-dönüş bölümü: `BolumBasligi E.gelisDonus` + `Alan E.gelis.aile deger={cocuk.gelisDonus === 'aile' ? E.isaret : null}` +
  `Alan E.gelis.servis deger={cocuk.gelisDonus === 'servis' ? (cocuk.servisGuzergahi ?? E.isaret) : null}` + `Alan E.gelis.diger` ·
  alt: `<div className="flex justify-end"><ImzaKutusu etiket={E.velininImzasi} satirlar={[{ etiket: E.adiSoyadi, deger: imza?.adSoyad }, { etiket: REGISTRATION_FORMS_METIN.obf.tarih, deger: formatKayitTarihi(veri.uretimTarihi) }]} /></div>`.

- [ ] **Adım 3: `ogrenci-bilgi-formu.tsx`** — spec §5.2 bölümleri; etiketler `@shared/health` dizilerinden
  (`HEALTH_ALLERGIES.find((a) => a.slug === s)?.etiket ?? s`, `HEALTH_ILLNESSES` aynı). Sağlık bölümü:

```tsx
<BolumBasligi>{O.saglik}</BolumBasligi>
{cocuk.saglikRizaDurumu !== 'gecerli' ? (
  <p data-testid="obf-riza-dipnot" className="text-caption text-natural-text-muted">
    {cocuk.saglikRizaDurumu === 'bayat' ? O.rizaBayat : O.rizaYok}
  </p>
) : !cocuk.saglik ? (
  <p className="text-caption text-natural-text-muted">{O.saglikYok}</p>
) : (
  <>
    <Alan etiket={O.alanlar.kanGrubu} deger={cocuk.saglik.kanGrubu} />
    <Alan etiket={O.alanlar.alerjiler} deger={cocuk.saglik.alerjiler.map(alerjiEtiketi).join(', ') || null} />
    <Alan etiket={O.alanlar.hastaliklar} deger={cocuk.saglik.hastaliklar.map(hastalikEtiketi).join(', ') || null} />
    <Alan etiket={O.alanlar.ilac} deger={cocuk.saglik.ilacNotu} />
    <Alan etiket={O.alanlar.diyet} deger={cocuk.saglik.diyetNotu} />
    <Alan etiket={O.alanlar.acilNot} deger={cocuk.saglik.acilNotu} />
    <Alan etiket={O.alanlar.ozelDurum} deger={cocuk.saglik.ozelDurum} />
  </>
)}
```

  Öğrenci: ad soyad, doğum tarihi (`formatKayitTarihi`), cinsiyet (`cinsiyetEtiketi`), sınıf, kayıt tarihi, özel eğitim
  (`O.evet/O.hayir`), geliş-dönüş (`O.gelis[cocuk.gelisDonus]` + güzergâh). Veliler: her veli için `Alan`lar (ad soyad, yakınlık
  `yakinlikEtiketi`, meslek, telefon, e-posta, adres) + yasal temsilci ise `Badge`siz düz metin `O.alanlar.yasalTemsilci`
  (semantic tone YOK). Kardeşler: `ad (dogumYili)` listesi ya da `O.kardesYok`. Teslim yetkilileri: `ad — yakinlik — telefon`
  ya da `O.teslimYetkilisiYok`. Beyan + `ImzaKutusu etiket={O.veliImza}` satırlar [ad soyad (imza sahibi), tarih].
  `FormSayfasi testId="obf-form"`, dipnot `dipnotSatirlari(veri, EK1_SURUM)` DEĞİL — ÖBF'nin kendi sürümü YOK; `dipnotSatirlari(veri, REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'])`.

- [ ] **Adım 4: `veli-sozlesmesi.tsx`**:

```tsx
export function VeliSozlesmesi({ veri, cocuk, elleAlanlar, kampusEtiketi }: VeliSozlesmesiProps) {
  const S = REGISTRATION_FORMS_METIN.sozlesme;
  const veli = imzaSahibiSec(cocuk.veliler);
  const ek = ekMaddeler(veri.sozlesmeOzelHususlar?.icerik);
  const maddeler = sozlesmeMaddeleri({ il: veri.okul.sehir, egitimYili: veri.egitimYili, aylik: cocuk.ucret?.aylik ?? null, ekMaddeler: ek });
  const tarih = formatKayitTarihi(veri.uretimTarihi);
  const okulAdi = kampusEtiketi ? `${veri.okul.ad} (${kampusEtiketi})` : veri.okul.ad;
  const dipnot = dipnotSatirlari(veri, SOZLESME_SURUM, veri.sozlesmeOzelHususlar ? [S.ozelHususlarSurum(veri.sozlesmeOzelHususlar.surum)] : []);
  return (
    <FormSayfasi okul={veri.okul} kampusEtiketi={kampusEtiketi} baslik={S.baslik} dipnotSatirlari={dipnot} testId="sozlesme-form">
      <p className="text-body">{SOZLESME_GIRIS(okulAdi, `${cocuk.ad} ${cocuk.soyad}`, veli?.adSoyad ?? BOS_ALAN)}</p>
      <div className="flex flex-col gap-2">
        {maddeler.map((m, i) => (
          <Fragment key={m}>
            <p data-testid="sozlesme-madde" className="text-body">{m}</p>
            {i === 0 ? <OdemePlani cocuk={cocuk} elleAlanlar={elleAlanlar} /> : null}
          </Fragment>
        ))}
      </div>
      <p className="text-body">{SOZLESME_KAPANIS(maddeSayisi(ek.length), tarih)}</p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <ImzaKutusu etiket={S.veli} satirlar={[{ etiket: S.adiSoyadi, deger: veli?.adSoyad }, ...(veli?.tckn ? [{ etiket: S.tckn, deger: veli.tckn }] : []), { etiket: S.imzasi }]} />
        <ImzaKutusu etiket={S.mudur} satirlar={[{ etiket: S.adiSoyadi }, { etiket: S.imzasi }]} />
      </div>
      <p className="text-caption text-natural-text-muted">{SOZLESME_YILDIZLI_NOT}</p>
      <p className="text-caption text-natural-text-muted">{S.dipnot}</p>
    </FormSayfasi>
  );
}

function OdemePlani({ cocuk, elleAlanlar }: { cocuk: KayitFormuCocuk; elleAlanlar: SozlesmeElleAlanlar }) {
  const S = REGISTRATION_FORMS_METIN.sozlesme;
  const u = cocuk.ucret ?? null;
  const elle = elleAlanSatirlari(elleAlanlar);
  return (
    <section data-testid="sozlesme-odeme-plani" className="ml-6 flex flex-col gap-2 border-l-2 border-natural-border-subtle pl-4">
      <p className="text-caption font-semibold uppercase text-natural-text-muted">{S.odemePlani}</p>
      {!u ? <p className="text-caption text-natural-text-muted">{S.planYok}</p> : (
        <>
          {u.plan ? <Alan etiket={S.plan} deger={`${u.plan.ad} · ${S.donemEtiketleri[u.plan.donem]} · ${formatTutar(u.plan.tutar)}`} /> : null}
          <table className="w-full text-caption">
            <thead><tr className="text-left text-natural-text-muted"><th className="py-1">{S.vade}</th><th className="py-1">{S.tutar}</th><th className="py-1">{S.durum}</th></tr></thead>
            <tbody>
              {u.taksitler.map((t) => (
                <tr key={`${t.vade}-${t.tutar}`} className="border-t border-natural-border-subtle">
                  <td className="py-1">{formatKayitTarihi(t.vade)}</td><td className="py-1">{formatTutar(t.tutar)}</td>
                  <td className="py-1">{FEE_STATUS_LABEL[t.durum as FeeStatus] ?? t.durum}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-natural-border font-semibold"><td className="py-1">{S.toplam}</td><td className="py-1">{formatTutar(u.toplam)}</td><td /></tr></tfoot>
          </table>
        </>
      )}
      {elle.map((s) => <Alan key={s.etiket} etiket={s.etiket} deger={s.deger} />)}
    </section>
  );
}
```

  `formatTutar` `@shared/fees`; `FEE_STATUS_LABEL`/`FeeStatus` `components/ui/fee-status-badge`. `Fragment` `react`'ten.

- [ ] **Adım 5: Showcase** — `routes/dev/showcase/kayit-formu-section.tsx`: dosya-içi sabit fikstür (`KayitFormuVerisi`
  biçiminde; bir çocuk, anne+baba, onaylı kişi, servis) ile `<Ek1Form veri cocuk />` ve altında `<VeliSozlesmesi … elleAlanlar={BOS_ELLE_ALANLAR}>`
  (fikstürde `ucret` aylık plan + 3 taksit, `sozlesmeOzelHususlar` 2 madde). `imza-section.tsx:13-18` `ExampleCard` kalıbı.
  `showcase.tsx`: `import KayitFormuSection from './showcase/kayit-formu-section';` + `SECTIONS` sonuna
  `{ id: 'kayit-formu', title: 'Kayıt Formu Sayfası (G46)', element: <KayitFormuSection /> }`.

- [ ] **Adım 6: Doğrula** — `npx tsc --noEmit`; `npx vitest run tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts
  tests/ui/showcase.test.tsx tests/kontrast.test.ts` yeşil.

**Kabul C1:** (1) dört bileşen dosyası + showcase bölümü; `SECTIONS` uzunluğu +1; (2) `grep -c "data-testid=\"sozlesme-madde\""
veli-sozlesmesi.tsx` = 1, `"sozlesme-odeme-plani"` = 1, `"obf-riza-dipnot"` = 1, `"ek1-form"`/`"obf-form"`/`"sozlesme-form"` birer;
(3) `grep -rc "official-letter\|toUpperCase\|bg-white\|dark:" components/*.tsx` = 0; ham `<button>`/`<input>` YOK (form bileşenleri salt sunum);
(4) `grep -c "FOTOĞRAF\|AÇIKLAMALAR" ek1-form.tsx` = 0 (metin `messages.ts`'ten); (5) sözleşmede maddeler `maddeler.map` ile,
`SOZLESME_MADDELER` doğrudan render EDİLMEZ (tokenlar dolmuş olmalı: `grep -c "{il}" components/*.tsx` = 0); (6) tsc + dört bekçi yeşil.

### Görev C2 — Fikstür + bileşen testleri (Sonnet-B)

**Dosyalar:**
- Create: `apps/web/tests/features/registration-forms-fixtures.ts`
- Create: `apps/web/tests/features/kayit-formlari.test.tsx`

**Arayüzler — Produces (D2/E2 tüketir):**

```ts
export function kayitFormuVeli(o?: Partial<KayitFormuVeli>): KayitFormuVeli;    // varsayılan: anne, birincil, yasal temsilci, 'Ayşe Demir', '0555 111 22 33'
export function kayitFormuCocuk(o?: Partial<KayitFormuCocuk>): KayitFormuCocuk; // varsayılan: 'Elif Demir', servis 'Sabah Hattı 1', anne+baba(acilSira 1), 1 onaylı kişi, 1 kardeş; saglik/ucret YOK
export function kayitFormuVerisi(o?: Partial<KayitFormuVerisi>): KayitFormuVerisi; // okul 'Demo Anaokulu' sehir 'İstanbul', egitimYili '2026-2027', uretimTarihi '2026-09-12', 1 çocuk
export const SAGLIK_GECERLI: Pick<KayitFormuCocuk, 'saglikRizaDurumu' | 'saglik'>;  // kan 'A Rh+', ['fistik'], ['astim']
export const UCRET_AYLIK: KayitFormuUcret;   // plan Aylık 5000 monthly, aylik '5000.00', 3 taksit, toplam '15000.00'
```

- [ ] **Adım 1: Fikstür dosyası** — yukarıdaki üreticiler (`{ ...varsayilan, ...o }` deseni).
- [ ] **Adım 2: `kayit-formlari.test.tsx`** — bileşenler doğrudan render (router'sız); en az şu testler:
  **Ek1Form:** anne/baba bloklarında adlar; `vasi` velisi anne bloğunda DEĞİL, üçüncü şahıs bloğunda (yakınlık 'Vasi');
  veli yoksa üçüncü şahıs = onaylı kişi adı; servisli çocukta Servis satırında güzergâh, Aile satırında `data-bos`; `data-bos="true"`
  alan sayısı ≥ 8 (ev/iş tel-adres boşları); imza sahibi birincil veli adı; başlık `REGISTRATION_FORMS_METIN.ek1.baslik`;
  dipnotta `EK1_SURUM`. **OgrenciBilgiFormu:** `saglikRizaDurumu: 'yok'` → `obf-riza-dipnot` `O.rizaYok`, kan grubu YOK;
  `'bayat'` → `O.rizaBayat`; `'gecerli'` + `SAGLIK_GECERLI` → 'A Rh+' ve fıstık alerji etiketi (`HEALTH_ALLERGIES` etiketi) görünür,
  dipnot YOK; kardeş yok → `O.kardesYok`; yasal temsilci etiketi. **VeliSozlesmesi:** `sozlesme-madde` sayısı 19 (özel husus yok) ve
  21 (`icerik: 'A\nB'`), 20. madde `'20-A'` ile başlar; madde 1 'İstanbul', '2026/2027' ve '5.000,00 TL' içerir (`UCRET_AYLIK`);
  `ucret: null` → `S.planYok`; kapanış `SOZLESME_KAPANIS(21, '12.09.2026')`; ödeme tablosu 3 satır + toplam `formatTutar('15000.00')`;
  elle alan: `{...BOS_ELLE_ALANLAR, yemekUcreti: '750'}` → 'Yemek ücreti' satırı '750,00'; boşken 'Yemek ücreti' YOK; veli tckn
  varsa `S.tckn` satırı, yoksa YOK; yıldızlı not görünür; dipnotta `SOZLESME_SURUM` ve `S.ozelHususlarSurum('v1')`.
- [ ] **Adım 3: Koş** — `npx vitest run tests/features/kayit-formlari.test.tsx` yeşil; `tsc` temiz.

**Kabul C2:** (1) ≥ 18 `it(`; (2) fikstür dosyası beş export; (3) Türkçe literal beklentiler `REGISTRATION_FORMS_METIN`/sabitlerden
(`grep -c "'Sağlık alanları" kayit-formlari.test.tsx` = 0); (4) yeşil + tsc.

### Opus denetimi — Dalga C

`tsc` · `npx vitest run tests/features/kayit-formlari.test.tsx tests/ui/showcase.test.tsx tests/design-guard.test.ts
tests/turkce-yerel-guard.test.ts tests/kontrast.test.ts` yeşil · `git diff --name-only` = C1 6 + C2 2 · grep sayıları ·
`components/` altında `useQuery`/`supabase` import'u YOK (saf sunum).

### Fable kapanışı — Dalga C

build + lint · commit `feat(g46): A4 kabuk ve üç kayıt formu bileşeni — EK-1, Öğrenci Bilgi Formu, EK-2 sözleşme (Dalga C)`.

**Workflow çağrısı:** `gorev: "G46-C"`, `kapsam: ["apps/web/src/features/registration-forms/components/", "apps/web/src/routes/dev/showcase",
"apps/web/tests/features/registration-forms-fixtures.ts", "apps/web/tests/features/kayit-formlari.test.tsx"]`,
`yasaklar: ["features/official-letter import", "useQuery/supabase in components", "toUpperCase", "bg-white", "npm run build", "features/registration-forms/{api,messages,secim,sozlesme-metin}.ts düzenleme"]`.

---

## Dalga D — `KayitFormuModal` + iki giriş noktası — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev D1 (modal + `documents` bileşenlerine callback prop'ları + iki rota + `DOCUMENTS_METIN`
anahtarı + `REGISTRATION_FORMS_METIN.modal`). **Sonnet-B** = Görev D2 (modal testi + iki rota testine eklemeler).
Bölümleme kararı P3: `features/documents` `registration-forms`'u import ETMEZ; giriş noktaları yalnız
`onFormuHazirla` callback'i alır, modal rotada mount edilir (`ResmiYaziModal`'ın `detail.tsx:108,952-960` lazy kalıbı).

### Görev D1 — Modal, giriş noktaları, rotalar (Sonnet-A)

**Dosyalar:**
- Create: `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx`
- Modify: `apps/web/src/features/registration-forms/messages.ts` (`REGISTRATION_FORMS_METIN.modal` grubu EKLENİR)
- Modify: `apps/web/src/features/documents/messages.ts` (`DOCUMENTS_METIN.kayitFormu` grubu)
- Modify: `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx` (`onFormuHazirla`, `sozlesmeYetkisi` prop'ları; `aksiyon` yuvası)
- Modify: `apps/web/src/features/documents/components/evrak-hucre-menu.tsx` (`onFormuHazirla?: () => void` + öğe)
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx:90-104, 292-303, 343-352, 394, 424-430, 594-604` (prop iletimi)
- Modify: `apps/web/src/routes/children/detail.tsx` (state + lazy modal + prop)
- Modify: `apps/web/src/routes/documents/index.tsx` (state + lazy modal + prop)
- Modify: `apps/web/src/features/registration-forms/components/ogrenci-bilgi-formu.tsx:65,74` (Dalga C artığı — React `key`)
- Modify: `apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx:49` (Dalga C artığı — React `key`)

**Arayüzler — Produces (D2, E tüketir):**

```tsx
// kayit-formu-modal.tsx
export interface KayitFormuModalProps {
  open: boolean; onOpenChange: (open: boolean) => void;
  orgId: string; childId: string; cocukAdi: string;
  baslangicTuru: KayitFormuTuru;
  sozlesmeYetkisi: boolean;          // can('org.admin') — false ise sözleşme sekmesi HİÇ yok
  kampusEtiketi?: string;
}
export function KayitFormuModal(props: KayitFormuModalProps): JSX.Element;
// testid'ler: 'kayit-formu-onizleme' (ekran kopyası), 'kayit-formu-yazdirma' (yalnız yazdırma anında), 'kayit-formu-sekmeler'
// düğme adları (REGISTRATION_FORMS_METIN.modal): yazdir 'Yazdır', teslim 'İmzalı kopya teslim alındı', kapat 'Kapat'

// documents: CocukEvrakKartiProps EK → onFormuHazirla?: (docType: string) => void; sozlesmeYetkisi?: boolean
//            EvrakHucreMenuProps EK → onFormuHazirla?: () => void
//            EvrakMatrisiProps EK  → onFormuHazirla?: (childId: string, docType: string) => void; sozlesmeYetkisi?: boolean
//            DOCUMENTS_METIN.kayitFormu = { formuHazirla: 'Formu hazırla' }
```

- [ ] **Adım 1: Metinler** — `REGISTRATION_FORMS_METIN`'e `modal` grubu:

```ts
  modal: {
    baslik: (cocukAdi: string) => `Kayıt formu — ${cocukAdi}`,
    aciklama: 'Form sistem verisiyle önceden dolduruldu. Yazdır, veliye imzalat, imzalı kopyayı teslim al.',
    sekmelerAria: 'Form türü',
    yazdir: 'Yazdır', teslim: 'İmzalı kopya teslim alındı', kapat: 'Kapat',
    teslimIpucu: 'Önce formu yazdır.',
    teslimBasari: 'Belge teslim edildi olarak işaretlendi.',
    elleBaslik: 'Yazdırmadan önce (kaydedilmez)',
    belgeAdi: (turAdi: string, cocukAdi: string) => `${turAdi} — ${cocukAdi}`,
    logBaslik: (turAdi: string) => turAdi,
    logHedef: (surum: string) => `1 öğrenci — ${surum}`,
    logHata: 'Yazdırma kaydı yazılamadı (belge yine de yazdırıldı).',
    yukleniyor: 'Form hazırlanıyor…',
    hata: { baslik: 'Form hazırlanamadı', tekrarDene: 'Tekrar dene' },
  },
```

  `DOCUMENTS_METIN`'e (`hucreMenu` grubunun ardına) `kayitFormu: { formuHazirla: 'Formu hazırla' },`.

- [ ] **Adım 2: `kayit-formu-modal.tsx`** — kalıp `tebligat-modal.tsx` (Dialog `print:hidden` + kardeş print alanı) ve
  `resmi-yazi-modal.tsx` (tür sekmeleri). İskelet:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, FileText, FileSignature } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { SekmeCubugu, type SekmeTanimi } from '../../../components/ui/sekme-cubugu';
import { toast } from '../../../components/ui/toast';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { logCommunication } from '../../communication/api';
import { documentKeys, setChildDocument } from '../../documents/api';
import { mapDocumentsError } from '../../documents/messages';
import { fetchRegistrationFormData, logGuardianTcknView, registrationFormKeys, type KayitFormuTuru } from '../api';
import { EK1_SURUM, REGISTRATION_FORMS_METIN, SOZLESME_SURUM, mapRegistrationFormsError } from '../messages';
import { BOS_ELLE_ALANLAR, tutarGecerliMi, type SozlesmeElleAlanlar } from '../sozlesme-metin';
import { Ek1Form } from './ek1-form';
import { OgrenciBilgiFormu } from './ogrenci-bilgi-formu';
import { VeliSozlesmesi } from './veli-sozlesmesi';

const M = REGISTRATION_FORMS_METIN.modal;
const SURUMLER: Record<KayitFormuTuru, string> = {
  'acil-durum-formu': EK1_SURUM,
  'ogrenci-bilgi-formu': REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'],
  'veli-sozlesmesi': SOZLESME_SURUM,
};

export function KayitFormuModal({ open, onOpenChange, orgId, childId, cocukAdi, baslangicTuru, sozlesmeYetkisi, kampusEtiketi }: KayitFormuModalProps) {
  const queryClient = useQueryClient();
  const [tur, setTur] = useState<KayitFormuTuru>(baslangicTuru);
  const [elle, setElle] = useState<SozlesmeElleAlanlar>(BOS_ELLE_ALANLAR);
  const [yazdiriliyor, setYazdiriliyor] = useState(false);
  const [yazdirildi, setYazdirildi] = useState(false);
  const loglananVeliler = useRef(new Set<string>());

  // Açılışta / çocuk değişince sıfırla — elle alanlar yalnız bellekte (K-G46-3).
  useEffect(() => {
    if (open) { setTur(baslangicTuru); setElle(BOS_ELLE_ALANLAR); setYazdirildi(false); loglananVeliler.current = new Set(); }
  }, [open, baslangicTuru, childId]);

  const sekmeler = useMemo<SekmeTanimi<KayitFormuTuru>[]>(() => [
    { id: 'acil-durum-formu', etiket: REGISTRATION_FORMS_METIN.turKisa['acil-durum-formu'], icon: ShieldAlert },
    { id: 'ogrenci-bilgi-formu', etiket: REGISTRATION_FORMS_METIN.turKisa['ogrenci-bilgi-formu'], icon: FileText },
    ...(sozlesmeYetkisi ? [{ id: 'veli-sozlesmesi' as const, etiket: REGISTRATION_FORMS_METIN.turKisa['veli-sozlesmesi'], icon: FileSignature }] : []),
  ], [sozlesmeYetkisi]);

  const query = useQuery({
    queryKey: registrationFormKeys.form(orgId, tur, [childId]),
    queryFn: () => fetchRegistrationFormData(orgId, tur, [childId]),
    enabled: open && Boolean(orgId) && Boolean(childId),
  });
  const veri = query.data ?? null;
  const cocuk = veri?.cocuklar[0] ?? null;

  // E4: sözleşme verisi geldiği an, TCKN'si dönen her veli için pii.viewed (bir kez).
  useEffect(() => {
    if (!veri || veri.form !== 'veli-sozlesmesi') return;
    for (const c of veri.cocuklar) for (const v of c.veliler) {
      if (v.tckn && !loglananVeliler.current.has(v.id)) {
        loglananVeliler.current.add(v.id);
        void logGuardianTcknView(orgId, v.id).catch(() => undefined);
      }
    }
  }, [veri, orgId]);

  const elleGecerli = tur !== 'veli-sozlesmesi' || [elle.indirimTutar, elle.yemekUcreti, elle.servisUcreti].every(tutarGecerliMi);

  // Yazdırma: state kapısı → effect → window.print → log (tebligat-modal loglaVeYut ilkesi: log hatası akışı BLOKLAMAZ).
  useEffect(() => {
    if (!yazdiriliyor || !cocuk) return;
    belgeAdiylaYazdir(M.belgeAdi(REGISTRATION_FORMS_METIN.tur[tur], cocukAdi));
    setYazdiriliyor(false);
    setYazdirildi(true);
    void logCommunication(orgId, 'kayit_belgesi', 'yazdirildi', M.logBaslik(REGISTRATION_FORMS_METIN.tur[tur]), M.logHedef(SURUMLER[tur]), 1)
      .catch(() => toast.error(M.logHata));
  }, [yazdiriliyor]);  // eslint: dar bağımlılık (evrak-ozet.tsx raporYazdir efekti ile aynı gerekçe)

  const teslim = useMutation({
    mutationFn: () => setChildDocument(orgId, childId, { docType: tur, durum: 'teslim_edildi' }),
    onSuccess: () => {
      toast.success(M.teslimBasari);
      void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
      onOpenChange(false);
    },
    onError: (e) => toast.error(mapDocumentsError(e)),
  });

  const form = veri && cocuk ? (
    tur === 'acil-durum-formu' ? <Ek1Form veri={veri} cocuk={cocuk} kampusEtiketi={kampusEtiketi} />
    : tur === 'ogrenci-bilgi-formu' ? <OgrenciBilgiFormu veri={veri} cocuk={cocuk} kampusEtiketi={kampusEtiketi} />
    : <VeliSozlesmesi veri={veri} cocuk={cocuk} elleAlanlar={elle} kampusEtiketi={kampusEtiketi} />
  ) : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl print:hidden">
          <DialogHeader>
            <DialogTitle>{M.baslik(cocukAdi)}</DialogTitle>
            <DialogDescription>{M.aciklama}</DialogDescription>
          </DialogHeader>
          <div data-testid="kayit-formu-sekmeler">
            <SekmeCubugu sekmeler={sekmeler} aktif={tur} onSecim={(id) => { setTur(id); setYazdirildi(false); }} ariaLabel={M.sekmelerAria} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_16rem]">
            <div data-testid="kayit-formu-onizleme" className="max-h-[70vh] overflow-y-auto rounded-lg border border-natural-border-subtle">
              {query.isPending ? <div className="flex flex-col gap-3 p-6"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-40 w-full" /></div>
               : query.isError ? <EmptyState title={M.hata.baslik} description={mapRegistrationFormsError(query.error)} action={<Button onClick={() => void query.refetch()}>{M.hata.tekrarDene}</Button>} />
               : form}
            </div>
            {tur === 'veli-sozlesmesi' ? (
              <aside className="flex flex-col gap-3">
                <p className="text-caption font-semibold text-natural-text-muted">{M.elleBaslik}</p>
                {/* beş alan: Label + Input; tutar alanları inputMode="decimal"; geçersizse aria-invalid + text-semantic-danger ipucu (REGISTRATION_FORMS_METIN.sozlesme.elleHata) */}
              </aside>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{M.kapat}</Button>
            <Button type="button" variant="secondary" disabled={!yazdirildi || teslim.isPending} loading={teslim.isPending}
                    title={!yazdirildi ? M.teslimIpucu : undefined} onClick={() => teslim.mutate()}>{M.teslim}</Button>
            <Button type="button" disabled={!cocuk || !elleGecerli} onClick={() => setYazdiriliyor(true)}>{M.yazdir}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Yazdırma kopyası — Dialog'un KARDEŞİ, yalnız yazdırma anında (print-alanlari bekçisi). */}
      {yazdiriliyor && form ? (
        <div className="hidden print:block" data-print-area data-testid="kayit-formu-yazdirma">{form}</div>
      ) : null}
    </>
  );
}
```

  `max-h-[70vh]` ARBITRARY_PX kuralına takılmaz (`px` değil) — `yazdir-onizleme.tsx` emsali; yine de mevcut bir token
  (`max-h-96`) yetiyorsa onu tercih et. Elle alanlar: `Label htmlFor` + `Input id` beşer; `onChange={(e) => setElle((o) => ({ ...o, yemekUcreti: e.target.value }))}`.

- [ ] **Adım 3: `cocuk-evrak-karti.tsx`** — props + aksiyon:

```tsx
export interface CocukEvrakKartiProps { orgId: string; childId: string; canManage: boolean;
  // G46 E14 — üç kayıt formu için "Formu hazırla" (KAYIT_FORMU_SLUGLARI); modal ROTADA mount edilir.
  onFormuHazirla?: (docType: string) => void; sozlesmeYetkisi?: boolean }
// CocukEvrakBelgeKarti'ye aynı iki prop iletilir; aksiyon:
aksiyon={
  <div className="flex flex-col gap-2">
    {belge.dosyaVar && canManage ? (<Button …Görüntüle — MEVCUT aynen… />) : null}
    {canManage && onFormuHazirla && kayitFormuSluguMu(belge.docType) && (belge.docType !== 'veli-sozlesmesi' || sozlesmeYetkisi) ? (
      <Button type="button" variant="secondary" size="md" onClick={() => onFormuHazirla(belge.docType)}>
        {DOCUMENTS_METIN.kayitFormu.formuHazirla}
      </Button>
    ) : null}
  </div>
}
```

  `kayitFormuSluguMu` `@shared/documents`'tan. `aksiyon` ikisi de yoksa `null` geç (BelgeKarti `readOnly` mantığı bozulmaz).

- [ ] **Adım 4: `evrak-hucre-menu.tsx`** — `EvrakHucreMenuProps` + `onFormuHazirla?: () => void`; `DropdownMenuContent` içinde
  ilk öğe olarak `{onFormuHazirla ? <DropdownMenuItem onSelect={onFormuHazirla}>{DOCUMENTS_METIN.kayitFormu.formuHazirla}</DropdownMenuItem> : null}`
  (Radix öğe seçiminde menüyü kapatır; modal rotada açılır — C-2 odak yarışı yok çünkü dialog bu bileşende değil).
  `evrak-matrisi.tsx`: `EvrakMatrisiProps` + `onFormuHazirla?: (childId: string, docType: string) => void; sozlesmeYetkisi?: boolean` →
  `EvrakSatiri`ye `onFormuHazirla`/`sozlesmeYetkisi` → `EvrakHucre`ye → `EvrakHucreMenu`ye
  `onFormuHazirla={onFormuHazirla && kayitFormuSluguMu(belge.docType) && (belge.docType !== 'veli-sozlesmesi' || sozlesmeYetkisi) ? () => onFormuHazirla(row.childId, belge.docType) : undefined}`.

- [ ] **Adım 5: Rotalar** — `detail.tsx`: `const KayitFormuModal = lazy(() => import('../../features/registration-forms/components/kayit-formu-modal').then((m) => ({ default: m.KayitFormuModal })));`
  `const [kayitFormu, setKayitFormu] = useState<KayitFormuTuru | null>(null);` `const sozlesmeYetkisi = can('org.admin');`
  `<CocukEvrakKarti … onFormuHazirla={canManageDocuments ? (t) => setKayitFormu(t as KayitFormuTuru) : undefined} sozlesmeYetkisi={sozlesmeYetkisi} />`;
  `ResmiYaziModal`'ın `Suspense` bloğunun ardına:

```tsx
{kayitFormu && child ? (
  <Suspense fallback={null}>
    <KayitFormuModal open onOpenChange={(o) => { if (!o) setKayitFormu(null); }} orgId={orgId as string} childId={child.id}
      cocukAdi={`${child.firstName} ${child.lastName}`} baslangicTuru={kayitFormu} sozlesmeYetkisi={sozlesmeYetkisi} />
  </Suspense>
) : null}
```

  `documents/index.tsx`: aynı lazy import; `const [kayitFormu, setKayitFormu] = useState<{ childId: string; docType: KayitFormuTuru } | null>(null);`
  `<EvrakMatrisi … onFormuHazirla={canManage ? (childId, docType) => setKayitFormu({ childId, docType: docType as KayitFormuTuru }) : undefined} sozlesmeYetkisi={can('org.admin')} />`;
  modal: `cocukAdi` = `rows.find((r) => r.childId === kayitFormu.childId)` → `${ad} ${soyad}` (yoksa `''`), `kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}`.
  `KayitFormuTuru` tipi `@shared/documents` `KayitFormuSlug`'dan import edilir (rota `registration-forms/api`yi import etmez; yalnız lazy bileşen).

- [ ] **Adım 5b: Dalga C artığı — React `key` sağlamlaştırma** (Opus Dalga C denetimi `ff331341`, düşük ciddiyet; davranış değişmez):
  `ogrenci-bilgi-formu.tsx:65` `kardesler.map((k) => <p key={k.ad} …` → `kardesler.map((k, i) => <p key={`${k.ad}-${i}`} …`;
  `:74` `teslimYetkilileri.map((t) => <p key={t.ad} …` → `(t, i) => <p key={`${t.ad}-${i}`} …`;
  `veli-sozlesmesi.tsx:49` `<Fragment key={m}>` → `<Fragment key={`${i}-${m}`}>` (`i` map'te zaten var). Aynı adlı iki kardeş ya da
  birebir aynı iki ek madde React anahtar çakışması üretmez. Üçüncü düşük bulgu (`kayit-formlari.test.tsx:80` test kurgusu plan
  metninden farklı ama teslim-yetkilisi dalını gerçekten kapsıyor) — DOKUNULMAZ.

- [ ] **Adım 6: Doğrula** — `tsc`; `npx vitest run tests/routes/documents.test.tsx tests/routes/children-detail.test.tsx
  tests/print-alanlari.test.tsx tests/design-guard.test.ts tests/appshell-lazy-guard.test.ts tests/features/kayit-formlari.test.tsx` yeşil
  (mevcut testler kırılmaz; D2'nin eklemeleri Opus'ta).

**Kabul D1:** (1) modal dosyasında `print:hidden` 1, `data-print-area` 1, `hidden print:block` 1 ve print alanı `yazdiriliyor &&`
koşuluna bağlı; `logCommunication(` 1 (`'kayit_belgesi'`, `'yazdirildi'`), `logGuardianTcknView(` 1, `setChildDocument(` 1
(`durum: 'teslim_edildi'`), `window.print` DOĞRUDAN çağrılmaz (`grep -c "window.print"` = 0 — `belgeAdiylaYazdir` üzerinden);
(2) `grep -c "registration-forms" apps/web/src/features/documents/components/*.tsx` = 0 (P3); `kayitFormuSluguMu` documents
bileşenlerinde 2 kez; (3) iki rotada `lazy(() => import('../../features/registration-forms/components/kayit-formu-modal')` birer;
(4) `DOCUMENTS_METIN.kayitFormu.formuHazirla` bileşenlerde 2 kez, Türkçe literal 0; (5) `SekmeCubugu` sekme sayısı `sozlesmeYetkisi`'ne
bağlı; (6) tsc + listelenen testler yeşil; (7) Dalga C artığı: `grep -c "key={k.ad}\|key={t.ad}" ogrenci-bilgi-formu.tsx` = 0 ve
`grep -c "key={m}" veli-sozlesmesi.tsx` = 0, `tests/features/kayit-formlari.test.tsx` 25/25 yeşil kalır.

### Görev D2 — Testler (Sonnet-B)

**Dosyalar:**
- Create: `apps/web/tests/features/kayit-formu-modal.test.tsx`
- Modify: `apps/web/tests/routes/children-detail.test.tsx` (yeni `describe`, mevcutlar aynen)
- Modify: `apps/web/tests/routes/documents.test.tsx` (yeni `describe`, mevcutlar aynen)

**Arayüzler — Consumes:** D1 sözleşmesi + C2 fikstürleri (`registration-forms-fixtures.ts`).

- [ ] **Adım 1: `kayit-formu-modal.test.tsx`** — mock'lar: `registration-forms/api` (`fetchRegistrationFormData`,
  `logGuardianTcknView`), `documents/api` (`setChildDocument`), `communication/api` (`logCommunication`); `const printSpy =
  vi.spyOn(window, 'print').mockImplementation(() => {})`; `QueryClientProvider` + `Toaster`. Testler:
  (a) yükleniyor → skeleton, hazır → `kayit-formu-onizleme` içinde `ek1-form`; (b) hata `Error('bulunamadi')` → `H.bulunamadi` + Tekrar dene;
  (c) `sozlesmeYetkisi=false` → sekmelerde 'Sözleşme' YOK (2 sekme), `true` → 3; (d) sekme değişimi → `fetchRegistrationFormData`
  yeni türle çağrılır; (e) Yazdır → `printSpy` 1, `logCommunication('org-1','kayit_belgesi','yazdirildi', M.logBaslik(…), M.logHedef(EK1_SURUM), 1)`;
  print mock'unun İÇİNDE `kayit-formu-yazdirma` DOM'da, tıklama sonrası DOM'da DEĞİL (print-alanlari kalıbı); (f) Teslim düğmesi
  Yazdır ÖNCESİ disabled, SONRASI enabled → tıkla → `setChildDocument('org-1','c1',{docType:'acil-durum-formu',durum:'teslim_edildi'})`,
  `onOpenChange(false)` çağrılır; (g) sözleşme + veli `tckn` → `logGuardianTcknView('org-1','g1')` bir kez (yeniden render'da ikinci
  çağrı YOK); tckn'siz veli → çağrı YOK; (h) sözleşme elle alan 'yemek' `'abc'` → Yazdır disabled + `S.elleHata`; `'750'` → önizlemede
  '750,00'; (i) `logCommunication` reject → toast `M.logHata`, yazdırma yine oldu; (j) rıza `'yok'` ÖBF → `obf-riza-dipnot`.
- [ ] **Adım 2: `children-detail.test.tsx`** — yeni `describe('ChildDetailPage — Formu hazırla (G46 Dalga D)')`: Evraklar sekmesinde
  `acil-durum-formu` kartında `DOCUMENTS_METIN.kayitFormu.formuHazirla` düğmesi var; katalogdaki başka slug (`asi-karti`) kartında YOK;
  teacher rolünde (`orgValue({ role: 'teacher' })`) `veli-sozlesmesi` kartında YOK, owner'da VAR; düğmeye tıkla →
  `vi.mock('../../src/features/registration-forms/api')` ile `fetchRegistrationFormData` çağrılır ve `kayit-formu-onizleme` görünür
  (lazy → `await screen.findByTestId`).
- [ ] **Adım 3: `documents.test.tsx`** — yeni `describe('hücre menüsü — Formu hazırla (G46 Dalga D)')`: form slug'lı hücre menüsünde
  öğe var, `tebligat`/başka slug'da yok; teacher'da sözleşme öğesi yok; tıkla → modal açılır (`kayit-formu-onizleme`); mevcut C-2 testi
  (düzeltme iste → menü kapanır) aynen yeşil.
- [ ] **Adım 4: Koş** — üç dosya yeşil; `tsc` temiz.

**Kabul D2:** (1) modal testi ≥ 10 `it(`; (2) iki rota testinde yeni `describe` ve mevcut `it(` sayısı azalmadı (children-detail
ve documents testlerindeki önceki sayılar korunur); (3) print alanı "yalnız yazdırma anında" senaryosu var; (4) `logGuardianTcknView`
tek-çağrı testi var; (5) yeşil + tsc.

### Opus denetimi — Dalga D

`tsc` · `npx vitest run tests/features/kayit-formu-modal.test.tsx tests/routes/children-detail.test.tsx tests/routes/documents.test.tsx
tests/print-alanlari.test.tsx tests/design-guard.test.ts tests/appshell-lazy-guard.test.ts tests/features/kayit-formlari.test.tsx` yeşil ·
`git diff --name-only` = D1 10 + D2 3 ·
`features/documents` → `registration-forms` import'u YOK · print alanı koşullu · grep sayıları.

### Fable kapanışı — Dalga D

build + lint · commit `feat(g46): kayıt formu modalı — çocuk detayı ve evrak matrisinden tekil üretim, yazdırma logu, tek tık teslim (Dalga D)`.

**Workflow çağrısı:** `gorev: "G46-D"`, `kapsam: ["apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx",
"apps/web/src/features/registration-forms/messages.ts", "apps/web/src/features/documents/messages.ts",
"apps/web/src/features/documents/components/cocuk-evrak-karti.tsx", "apps/web/src/features/documents/components/evrak-hucre-menu.tsx",
"apps/web/src/features/documents/components/evrak-matrisi.tsx", "apps/web/src/routes/children/detail.tsx", "apps/web/src/routes/documents/index.tsx",
"apps/web/src/features/registration-forms/components/ogrenci-bilgi-formu.tsx", "apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx",
"apps/web/tests/features/kayit-formu-modal.test.tsx", "apps/web/tests/routes/children-detail.test.tsx", "apps/web/tests/routes/documents.test.tsx"]`,
`yasaklar: ["features/documents içinden registration-forms import", "window.print doğrudan", "koşulsuz data-print-area", "npm run build",
"evrak-matrisi.tsx'te YAPISKAN_EYLEM_* / min-w-5xl / SAYFA_BOYUTU değişikliği"]`.

---

## Dalga E — Toplu baskı (EK-1 + ÖBF, `/documents` özet şeridi) — 1 Workflow koşusu

Sahiplik: **Sonnet-A** = Görev E1 (`components/toplu-baski.tsx`, `messages.ts` `toplu` grubu + ölü anahtar, `evrak-ozet.tsx` `ekEylemler` slotu,
`routes/documents/index.tsx`, `routes/children/detail.tsx` kampüs etiketi, üç `documents` bileşeninde yalnız yorum satırı). **Sonnet-B** = Görev E2
(`tests/features/toplu-baski.test.tsx`, `tests/print-alanlari.test.tsx`, `tests/features/kayit-formu-modal.test.tsx` +1 test).

**Dalga D artıkları — Opus D denetiminin 4 düşük bulgusu (kullanıcı kararı 2026-09-14: TAMAMI bu dalgada kapanır):**
1. Üç `documents` bileşeninde `"Formu hazırla"` literal'i YORUM satırında geçiyor (`cocuk-evrak-karti.tsx:51`, `evrak-hucre-menu.tsx:41`,
   `evrak-matrisi.tsx:104`) — kodda yok, ama grep ölçütü yorumları da sayıyor → **E1 Adım 4c** (yorum yeniden yazılır, kod satırı değişmez).
2. `REGISTRATION_FORMS_METIN.modal.yukleniyor` ölü anahtar → **E1 Adım 1** (silinir).
3. `children/detail.tsx` `KayitFormuModal`'a `kampusEtiketi` geçmiyor (`/documents` geçiyor) → **E1 Adım 4b**.
4. Elle alanlar tek `map` ile üretiliyor; ölçüt "5 × Label htmlFor" grep'iyle uyuşmuyor — kod doğru, ölçüt biçimseldi → **E2 Adım 2b**
   (davranışı sabitleyen test: 5 etiketli alan + 3 `inputMode="decimal"`); kod DEĞİŞMEZ.

### Görev E1 — `TopluKayitFormuDugmeleri` + slot (Sonnet-A)

**Dosyalar:**
- Create: `apps/web/src/features/registration-forms/components/toplu-baski.tsx`
- Modify: `apps/web/src/features/registration-forms/messages.ts` (`toplu` grubu)
- Modify: `apps/web/src/features/documents/components/evrak-ozet.tsx` (`EvrakOzetProps` + `ekEylemler?: ReactNode`; `:276-284` düğmesinin ardına `{ekEylemler}`)
- Modify: `apps/web/src/routes/documents/index.tsx` (`<EvrakOzet … ekEylemler={…} />`)
- Modify: `apps/web/src/routes/children/detail.tsx` (Dalga D artığı 3 — `KayitFormuModal`'a `kampusEtiketi` iletimi; `useLocations` + `kampusCiktiEtiketi` import)
- Modify: `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx:51` (Dalga D artığı 1 — YALNIZ yorum satırı)
- Modify: `apps/web/src/features/documents/components/evrak-hucre-menu.tsx:41` (Dalga D artığı 1 — YALNIZ yorum satırı)
- Modify: `apps/web/src/features/documents/components/evrak-matrisi.tsx:104` (Dalga D artığı 1 — YALNIZ yorum satırı)

**Arayüzler — Produces:**

```tsx
export const TOPLU_UST_SINIR = 100;
export interface TopluKayitFormuDugmeleriProps { orgId: string; childIds: readonly string[]; okulAdi: string; kampusEtiketi?: string }
export function TopluKayitFormuDugmeleri(props: TopluKayitFormuDugmeleriProps): JSX.Element;
// düğmeler: REGISTRATION_FORMS_METIN.toplu.ek1(n) 'Filtrelenenler için EK-1 yazdır (N)', .obf(n) 'Filtrelenenler için Öğrenci Bilgi Formu yazdır (N)'
// N===0 ya da N>100 → disabled; N>100 → title toplu.ustSinir 'En fazla 100 öğrenci; filtreyi daraltın'
// print alanı data-testid="toplu-kayit-formu-yazdirma"; sayfa data-testid="toplu-kayit-formu-sayfa" (son hariç 'break-after-page')
// EvrakOzetProps EK → ekEylemler?: ReactNode
```

- [ ] **Adım 1: Metinler** — `toplu: { ek1: (n) => \`Filtrelenenler için EK-1 yazdır (${n})\`, obf: (n) => \`Filtrelenenler için Öğrenci Bilgi Formu yazdır (${n})\`,
  ustSinir: 'En fazla 100 öğrenci; filtreyi daraltın', belgeAdi: (turAdi, okulAdi) => \`${turAdi} — ${okulAdi}\`, logHedef: (n, surum) => \`${n} öğrenci — ${surum}\`,
  hazirlaniyor: 'Formlar hazırlanıyor…', logHata: 'Yazdırma kaydı yazılamadı (formlar yine de yazdırıldı).' }`.
  **Dalga D artığı:** `REGISTRATION_FORMS_METIN.modal.yukleniyor` anahtarı ÖLÜ (modal Skeleton kullanır, hiçbir tüketici yok — Opus D denetimi) → satır SİLİNİR.
  Başka anahtar/mevzuat metni değişmez.
- [ ] **Adım 2: `toplu-baski.tsx`** — `evrak-ozet.tsx:120-210` toplu tebligat kalıbı: `const [aktif, setAktif] = useState<Exclude<KayitFormuTuru,'veli-sozlesmesi'> | null>(null)`;
  `useQuery({ queryKey: registrationFormKeys.form(orgId, aktif ?? 'acil-durum-formu', childIds), queryFn: () => fetchRegistrationFormData(orgId, aktif as KayitFormuTuru, childIds), enabled: aktif !== null && childIds.length > 0 && childIds.length <= TOPLU_UST_SINIR })`;
  `const [yazdiriliyor, setYazdiriliyor] = useState(false)`; effect A: `query.data && aktif && !yazdiriliyor` → `setYazdiriliyor(true)`;
  effect B: `yazdiriliyor && query.data && aktif` → `belgeAdiylaYazdir(T.belgeAdi(REGISTRATION_FORMS_METIN.tur[aktif], okulAdi))`; `setYazdiriliyor(false)`; `setAktif(null)`;
  `void logCommunication(orgId, 'kayit_belgesi', 'yazdirildi', REGISTRATION_FORMS_METIN.tur[aktif], T.logHedef(childIds.length, aktif === 'acil-durum-formu' ? EK1_SURUM : REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu']), childIds.length).catch(() => toast.error(T.logHata))`;
  `query.isError` → `toast.error(mapRegistrationFormsError(query.error))` + `setAktif(null)` (effect). Düğmeler `Button variant="secondary"`
  `loading={aktif === tur && query.isFetching}`. Print alanı:

```tsx
{yazdiriliyor && query.data && aktif ? (
  <div className="hidden print:block" data-print-area data-testid="toplu-kayit-formu-yazdirma">
    {query.data.cocuklar.map((c, i) => (
      <div key={c.id} data-testid="toplu-kayit-formu-sayfa" className={i < query.data.cocuklar.length - 1 ? 'break-after-page' : undefined}>
        {aktif === 'acil-durum-formu' ? <Ek1Form veri={query.data} cocuk={c} kampusEtiketi={kampusEtiketi} /> : <OgrenciBilgiFormu veri={query.data} cocuk={c} kampusEtiketi={kampusEtiketi} />}
      </div>
    ))}
  </div>
) : null}
```

  Aynı türe ikinci tıklama önbellekten döner (`registrationFormKeys.form` aynı) — effect A yine tetiklenir çünkü `aktif` null'dan
  türe döner; `staleTime` verilmez (varsayılan), veri tazeliği `db`'ye göre.
- [ ] **Adım 3: `evrak-ozet.tsx`** — `EvrakOzetProps` + `ekEylemler?: ReactNode`; toplu tebligat `Button`'ının kapanışından hemen sonra
  `{ekEylemler}` (aynı flex kapsayıcı içinde). Başka satır DEĞİŞMEZ.
- [ ] **Adım 4: Rota** — `<EvrakOzet … ekEylemler={canManage ? <TopluKayitFormuDugmeleri orgId={orgId as string} childIds={filteredRows.map((r) => r.childId)} okulAdi={orgAdi} kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)} /> : null} />`.
  `TopluKayitFormuDugmeleri` rotada `lazy` DEĞİL (düğmeler her açılışta görünür; form bileşenleri zaten bundle'da — Dalga D modalı lazy).
- [ ] **Adım 4b: Dalga D artığı — çocuk detayında kampüs etiketi** (Opus D denetimi: `/documents` rotası `kampusEtiketi` geçiyor, `children/detail.tsx`
  geçmiyordu → aynı belge iki giriş noktasından farklı antetle çıkıyordu; `ResmiYaziModal` `resmi-yazi-modal.tsx:106-110` etiketi kendi içinde hesaplar).
  `detail.tsx`: `import { useLocations } from '../../hooks/use-locations';` + `import { kampusCiktiEtiketi } from '../../features/locations/filter';`;
  bileşen gövdesinde `const { locations, activeLocationId } = useLocations();` (hook sırası: mevcut hook'ların ardına, koşulsuz);
  `<KayitFormuModal … kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)} />`. `children-detail.test.tsx` `use-locations`'ı zaten
  mock'lar (`:58`, `mockedUseLocations.mockReturnValue(locationValue())` `:531`) — test dosyası DEĞİŞMEZ. Başka satır değişmez.

- [ ] **Adım 4c: Dalga D artığı 1 — yorumlardaki Türkçe literal** — üç dosyada yorum satırındaki `"Formu hazırla"` ifadesi anahtar adıyla değiştirilir,
  yorumun anlamı ve satır sayısı korunur; kod satırına DOKUNULMAZ:
  `cocuk-evrak-karti.tsx:51` `// G46 Dalga D — üç kayıt formu (KAYIT_FORMU_SLUGLARI) için "Formu hazırla"` → `… için DOCUMENTS_METIN.kayitFormu.formuHazirla`;
  `evrak-hucre-menu.tsx:41` `// G46 Dalga D — "Formu hazırla" (KayitFormuModal rotada açılır; …` → `// G46 Dalga D — kayitFormu.formuHazirla öğesi (KayitFormuModal rotada açılır; …`;
  `evrak-matrisi.tsx:104` `// G46 Dalga D — "Formu hazırla" (modal ROTADA mount edilir; …` → `// G46 Dalga D — kayitFormu.formuHazirla iletimi (modal ROTADA mount edilir; …`.
  Sonuç: `grep -c "Formu hazırla" apps/web/src/features/documents/components/*.tsx` = 0 (yorum dâhil); her dosyada `git diff --numstat` = 1 ekleme / 1 silme.

- [ ] **Adım 5: Doğrula** — `tsc`; `npx vitest run tests/routes/documents.test.tsx tests/print-alanlari.test.tsx tests/excel.test.tsx tests/design-guard.test.ts
  tests/routes/children-detail.test.tsx tests/features/kayit-formu-modal.test.tsx` yeşil.

**Kabul E1:** (1) `toplu-baski.tsx`'te `'veli-sozlesmesi'` yalnız `Exclude` tipinde geçer (sözleşme düğmesi YOK — K-G46-4); `data-print-area` 1,
`yazdiriliyor &&` koşullu; `break-after-page` 1; `logCommunication(` 1 ve `recipientCount` = `childIds.length`; (2) `evrak-ozet.tsx` diff'i
yalnız prop tipi + `{ekEylemler}` (silinen satır 0); (3) rota `TopluKayitFormuDugmeleri`'yi `canManage` kapısıyla geçer; (4) tsc + testler yeşil; (5) Dalga D artıkları: `grep -c "yukleniyor:"
apps/web/src/features/registration-forms/messages.ts` = 0; `detail.tsx`'te `kampusCiktiEtiketi(locations, activeLocationId)` `KayitFormuModal`
çağrısında 1, `useLocations()` çağrısı 1; `children-detail.test.tsx` 62/62 ve `kayit-formu-modal.test.tsx` 14/14 yeşil kalır (dosyalar DEĞİŞMEZ).
(6) Dalga D artığı 1: `grep -c "Formu hazırla" apps/web/src/features/documents/components/*.tsx` = 0 (bu ölçüt yorum DÂHİL); üç dosyanın her birinde
`git diff --numstat` = `1 1` (tek yorum satırı). Diğer grep ölçütleri KOD içindir — yorum satırlarındaki eşleşmeler sayılmaz (Dalga A/D dersi).

### Görev E2 — Testler (Sonnet-B)

**Dosyalar:**
- Create: `apps/web/tests/features/toplu-baski.test.tsx`
- Modify: `apps/web/tests/print-alanlari.test.tsx` (yeni `describe`)
- Modify: `apps/web/tests/features/kayit-formu-modal.test.tsx` (Dalga D artığı 4 — +1 `it`, mevcut 14 test AYNEN)

- [ ] **Adım 1: `toplu-baski.test.tsx`** — mock `registration-forms/api` + `communication/api`; `window.print` spy: (a) N=0 iki düğme disabled;
  (b) N=101 disabled + `title` `T.ustSinir`; (c) N=3 EK-1 tıkla → `fetchRegistrationFormData('org-1','acil-durum-formu',[...3 id])`; print
  mock'u içinde `toplu-kayit-formu-yazdirma` var, `toplu-kayit-formu-sayfa` 3, `break-after-page` sınıflı 2; sonra alan YOK;
  `logCommunication('org-1','kayit_belgesi','yazdirildi', REGISTRATION_FORMS_METIN.tur['acil-durum-formu'], T.logHedef(3, EK1_SURUM), 3)`;
  (d) ÖBF tıkla → `obf-form` sayfaları; (e) yalnız İKİ düğme (sözleşme yok); (f) `fetchRegistrationFormData` reject `Error('bulunamadi')` →
  toast `H.bulunamadi`, print YOK.
- [ ] **Adım 2: `print-alanlari.test.tsx`** — yeni `describe('TopluKayitFormuDugmeleri — print alanı koşullu (G46 Dalga E, KVKK)')`: render sonrası
  `queryByTestId('toplu-kayit-formu-yazdirma')` null; tıklama olmadan `window.print()` çağrılsa da alan yok.
- [ ] **Adım 2b: Dalga D artığı 4 — `kayit-formu-modal.test.tsx`** — mevcut sözleşme-sekmesi kurgusunu (TCKN/elle testlerindeki `sozlesmeYetkisi: true` +
  `UCRET_AYLIK` fikstürü) kullanan YENİ `it('sözleşme sekmesinde 5 etiketli elle alan ve 3 decimal tutar alanı render edilir')`:
  `const S = REGISTRATION_FORMS_METIN.sozlesme.elle;` beş `getByLabelText(S.indirimAciklama|indirimTutar|yemekUcreti|servisUcreti|ekNot)` bulunur;
  `indirimTutar`, `yemekUcreti`, `servisUcreti` girdilerinde `inputMode` `'decimal'`, `indirimAciklama` ve `ekNot` girdilerinde `inputMode` YOK
  (`toHaveAttribute('inputmode','decimal')` / `not.toHaveAttribute('inputmode')`). Mevcut 14 test ve mock'lar DEĞİŞMEZ.
- [ ] **Adım 3: Koş** — üç dosya + `tests/routes/documents.test.tsx` yeşil; `tsc`.

**Kabul E2:** `toplu-baski.test.tsx` ≥ 7 `it(`; print-alanlari'na yeni describe; `kayit-formu-modal.test.tsx` 15 `it(` (14 mevcut + 1, silinen satır 0); yeşil.

### Opus denetimi — Dalga E

`tsc` · `npx vitest run tests/features/toplu-baski.test.tsx tests/print-alanlari.test.tsx tests/routes/documents.test.tsx tests/excel.test.tsx
tests/design-guard.test.ts tests/routes/children-detail.test.tsx tests/features/kayit-formu-modal.test.tsx` yeşil · `git diff --name-only` = E1 8 + E2 3 · üç `documents` bileşeninde `git diff --numstat` `1 1` · `evrak-ozet.tsx` diff'inde silinen satır 0 · sözleşme düğmesi yok.

### Fable kapanışı — Dalga E

build + lint · commit `feat(g46): filtrelenen öğrenciler için toplu EK-1 ve Öğrenci Bilgi Formu baskısı (Dalga E)`.

**Workflow çağrısı:** `gorev: "G46-E"`, `kapsam: ["apps/web/src/features/registration-forms/components/toplu-baski.tsx",
"apps/web/src/features/registration-forms/messages.ts", "apps/web/src/features/documents/components/evrak-ozet.tsx",
"apps/web/src/routes/documents/index.tsx", "apps/web/src/routes/children/detail.tsx",
"apps/web/src/features/documents/components/cocuk-evrak-karti.tsx", "apps/web/src/features/documents/components/evrak-hucre-menu.tsx",
"apps/web/src/features/documents/components/evrak-matrisi.tsx", "apps/web/tests/features/toplu-baski.test.tsx",
"apps/web/tests/print-alanlari.test.tsx", "apps/web/tests/features/kayit-formu-modal.test.tsx"]`,
`yasaklar: ["sözleşme toplu düğmesi", "koşulsuz print alanı", "features/documents içinden registration-forms import", "npm run build",
"evrak-ozet.tsx'te mevcut düğme/log davranışını değiştirme", "cocuk-evrak-karti/evrak-hucre-menu/evrak-matrisi'de yorum dışında satır değiştirmek",
"kayit-formu-modal.tsx'e dokunmak (elle alanlar map'i KALIR)", "kayit-formu-modal.test.tsx'te mevcut 14 testi değiştirmek"]`.

---

## Dalga E-2 — Toplu baskı artık turu (Opus E denetimi: 1 orta + 3 düşük) — 1 Workflow koşusu

Kaynak: Dalga E commit'inin Opus denetimi (`durum: kabul`, tur 0) dört bulgu bıraktı; kullanıcı kararı (Dalga D emsali, 2026-09-14):
artıklar bir sonraki koda taşınır, Dalga F kodsuzdur → bu küçük tur. Sahiplik: **Sonnet-A** = Görev E2-1 (`toplu-baski.tsx`),
**Sonnet-B** = Görev E2-2 (`tests/features/toplu-baski.test.tsx`). `messages.ts` DEĞİŞMEZ (`toplu.hazirlaniyor` anahtarı silinmez, TÜKETİLİR).

**Bulgular ve kararlar:**
1. **(orta)** Efekt C bağımlılığı yalnız `[query.isError]`: EK-1 baskısı ardışık İKİ kez hata verirse ikinci hatada geri bildirim YOK
   (anahtar `aktif ?? 'acil-durum-formu'` değişmediği için sorgu `error` durumunda kalır; TanStack v5'te refetch sırasında `status`
   `error` KALIR, `isError` true→true geçişi efekti tetiklemez). → bağımlılığa `query.errorUpdatedAt` eklenir.
2. **(düşük)** `toplu.hazirlaniyor` anahtarının tüketicisi yok. → getirme sürerken görünür durum metni olarak TÜKETİLİR (N=100
   öğrencilik RPC saniyeler sürebilir; yalnız düğme spinner'ı yetersiz).
3. **(düşük)** Üst sınır ipucu `title` ile DISABLED düğmede — tarayıcılar disabled öğede pointer olaylarını bastırır, ipucu görünmez.
   → `title` kaldırılır; N > 100 iken düğmelerin altında görünür `role="status"` metni.
4. **(düşük)** Düğmelere `aria-hidden` ikon eklendi (plan "TAM İKİ Button" demişti). → KALIR; `evrak-ozet.tsx` kardeş düğmeleriyle tutarlı.

### Görev E2-1 — `toplu-baski.tsx` (Sonnet-A)

**Dosyalar:**
- Modify: `apps/web/src/features/registration-forms/components/toplu-baski.tsx:89-118` (Efekt C bağımlılığı, `title` kaldırma, iki durum satırı)

- [ ] **Adım 1: Efekt C** — `}, [query.isError]);` → `}, [query.isError, query.errorUpdatedAt]);` ve efektin üstündeki yoruma şu cümle eklenir:
  `// errorUpdatedAt: aynı anahtarla ardışık ikinci hatada isError true→true kalır; zaman damgası her hatada değişir (Opus E denetimi, orta).`
- [ ] **Adım 2: `title` kaldır** — iki `Button`'dan `title={title}` satırı SİLİNİR; `const title = …` tanımı (kullanılmaz kalır) SİLİNİR.
- [ ] **Adım 3: Görünür durum satırları** — ikinci `Button`'ın kapanışından hemen sonra, print alanından ÖNCE (aynı `flex flex-wrap gap-2` kapsayıcı içinde):

```tsx
{n > TOPLU_UST_SINIR ? (
  <p role="status" data-testid="toplu-kayit-formu-ust-sinir" className="basis-full text-caption text-semantic-danger">
    {T.ustSinir}
  </p>
) : null}
{aktif && query.isFetching ? (
  <p role="status" data-testid="toplu-kayit-formu-hazirlaniyor" className="basis-full text-caption text-natural-text-muted">
    {T.hazirlaniyor}
  </p>
) : null}
```

  `basis-full` satırı flex-wrap içinde yeni satıra düşürür (rastgele ölçü DEĞİL). Renk token'ları mevcut (`text-semantic-danger` modal elle
  alan ipucuyla aynı, `text-natural-text-muted`). Başka satır değişmez; ikonlar KALIR.
- [ ] **Adım 4: Doğrula** — `npx tsc --noEmit`; `npx vitest run tests/features/toplu-baski.test.tsx tests/print-alanlari.test.tsx
  tests/design-guard.test.ts` (toplu-baski testi Sonnet-B paralel düzenliyor — (b) testinin `title` beklentisi kırmızıysa bu SENİN sorunun
  DEĞİL; raporun engeller alanına yaz).

**Kabul E2-1:** (1) `grep -c "title=" toplu-baski.tsx` = 0 (kod içinde); (2) `grep -c "errorUpdatedAt" toplu-baski.tsx` = 1 (bağımlılık dizisinde);
(3) `grep -c "T.hazirlaniyor" toplu-baski.tsx` = 1 ve `grep -c "T.ustSinir" toplu-baski.tsx` = 1; iki durum satırı `role="status"`,
testid'ler `toplu-kayit-formu-ust-sinir` / `toplu-kayit-formu-hazirlaniyor` birer; (4) `data-print-area` 1, `break-after-page` 1,
`logCommunication(` 1, `window.print` 0 DEĞİŞMEDİ; ikon satırları değişmedi; (5) `git diff --numstat` yalnız bu dosya; tsc temiz.

### Görev E2-2 — Testler (Sonnet-B)

**Dosyalar:**
- Modify: `apps/web/tests/features/toplu-baski.test.tsx` ((b) testi güncellenir; +2 test; mevcut (a),(c)-(f) AYNEN)

- [ ] **Adım 1: (b) testi** — `toHaveAttribute('title', T.ustSinir)` beklentileri (iki satır) → `expect(screen.getByTestId('toplu-kayit-formu-ust-sinir')).toHaveTextContent(T.ustSinir)`
  ve `expect(screen.getByRole('status')).toBeInTheDocument()`; düğmeler `disabled` beklentisi KALIR. Test adı `… disabled + görünür üst sınır uyarısı` olur.
  (a) testindeki `not.toHaveAttribute('title')` KALIR (hâlâ doğru) ve `queryByTestId('toplu-kayit-formu-ust-sinir')` null eklenir.
- [ ] **Adım 2: (g) ardışık iki hata** — `fetchRegistrationFormData` `mockRejectedValue(new Error('bulunamadi'))` (kalıcı); EK-1 tıkla →
  `await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))` (ya da toast mock kalıbı dosyada nasılsa öyle) → EK-1 TEKRAR tıkla →
  `toHaveBeenCalledTimes(2)`; print HİÇ çağrılmadı. Fetch çağrı SAYISI iddia edilmez: dosyanın `createQueryClient`'ı `retry: 1` + ~1 s
  backoff kullanır (`toplu-baski.test.tsx:198` yorumu) → tıklama başına 2 çağrı ve ikinci toast ~2 s sonra; `waitFor` zaman aşımı (f) testindeki
  gibi geniş tutulur. (Mevcut (f) testinin toast doğrulama kalıbı yeniden kullanılır.)
- [ ] **Adım 3: (h) hazırlanıyor durumu** — `fetchRegistrationFormData` çözülmeyen bir Promise döndürür (`new Promise(() => {})`); EK-1 tıkla →
  `await screen.findByTestId('toplu-kayit-formu-hazirlaniyor')` metni `T.hazirlaniyor`; ardından çözülen bir kurguda (mevcut (c) kalıbı)
  print sonrası `queryByTestId('toplu-kayit-formu-hazirlaniyor')` null.
- [ ] **Adım 4: Koş** — `npx vitest run tests/features/toplu-baski.test.tsx` yeşil; `tsc` temiz.

**Kabul E2-2:** `toplu-baski.test.tsx` tam 9 `it(` (7 mevcut + 2); (b) testinde `toHaveAttribute('title'` geçmez; (g) `toHaveBeenCalledTimes(2)`;
(h) `toplu-kayit-formu-hazirlaniyor`; Türkçe literal beklenti yok (`T.*`/`REGISTRATION_FORMS_METIN`); yeşil + tsc.

### Opus denetimi — Dalga E-2

`tsc` · `npx vitest run tests/features/toplu-baski.test.tsx tests/print-alanlari.test.tsx tests/routes/documents.test.tsx tests/design-guard.test.ts`
yeşil · `git status --porcelain` = tam 2 dosya · grep sayıları (Kabul E2-1) · `messages.ts` DEĞİŞMEDİ.

### Fable kapanışı — Dalga E-2

build + lint · commit `fix(g46): toplu baskı — ardışık hata geri bildirimi, görünür üst sınır uyarısı, hazırlanıyor durumu (Dalga E-2)`.

**Workflow çağrısı:** `gorev: "G46-E2"`, `kapsam: ["apps/web/src/features/registration-forms/components/toplu-baski.tsx",
"apps/web/tests/features/toplu-baski.test.tsx"]`, `yasaklar: ["messages.ts'e dokunmak (hazirlaniyor SİLİNMEZ, tüketilir)", "ikonları kaldırmak",
"print alanı / log / sözleşme-yok davranışını değiştirmek", "npm run build", "mevcut (a),(c)-(f) testlerini silmek"]`.

---

## Dalga F — Fable görsel turu + dokümanlar — Workflow YOK, kod YOK

- [ ] **F1 Tam kapı:** `apps/web`: `npm run build`, `npm run lint`, `npx vitest run` (tümü), `npx tsc --noEmit`; `npx -y supabase@2.116.0 db reset` +
  `test db` (tümü). Sayılar rapora (`docs/audit/60`).
- [ ] **F2 Görsel tur (Playwright MCP, yerel yığın, `demo-mudur@ornek.local` / `DemoOkul2026!`):**
  1. `/children/<Elif id>` → Evraklar sekmesi → "Formu hazırla" (EK-1): 1280 açık + koyu ekran görüntüsü (`.playwright-mcp/60-ek1-modal-{acik,koyu}.png`);
     `page.emulateMedia({ media: 'print' })` + Yazdır düğmesi öncesi/sonrası DOM'da `kayit-formu-yazdirma` (yalnız effect anında — `window.print` stub'la);
     ölçüm: `getBoundingClientRect` ile önizleme kabı 375'te taşmıyor (`documentElement.scrollWidth - innerWidth ≤ 0`).
  2. ÖBF sekmesi: Elif rızalı → sağlık dolu; Can (rıza yok) → `obf-riza-dipnot`.
  3. Sözleşme: elle alan yaz (yemek 750) → önizlemede satır; TCKN satırı; `audit_log` `pii.viewed guardian` satırı psql ile doğrulanır;
     `communication_logs` `kayit_belgesi` satırı.
  4. Teslim düğmesi → `child_documents` `teslim_edildi` (psql).
  5. `/documents` → hücre menüsü → Formu hazırla; özet şeridi → "EK-1 yazdır (3)" → print emülasyonunda 3 sayfa, 2 `break-after-page`.
  6. `/settings/kayit/evrak` → kart: aktif sürüm `2026-2027 v1`, yeni sürüm yayımla → geçmişte 1 satır; arama dizininde "Sözleşme ek maddeleri".
  7. `/dev/showcase#kayit-formu` iki temada.
  Bulgular rapora; kusur varsa ayrı karar (dosya listesi değişir → kullanıcı onayı).
- [ ] **F3 Dokümanlar (Fable yazar, CRLF/LF korunur):**
  - `teknik-mimari.md`: yeni `### 7.2s G46 — Kayıt belgeleri veri katmanı (YENİ, 2026-09-12)` (`contract_terms` DDL, `save_contract_terms`,
    `get_registration_form_data` kapıları + çıktı şeması, `kayit_belgesi`, `log_pii_view` beşinci dal); §7.4 envanterine üç satır; §11.1: 9 (çocuk detay —
    Evraklar sekmesi "Formu hazırla"), 15a (`/documents` hücre menüsü + toplu EK-1/ÖBF), 37a-i (Sözleşme Ek Maddeleri kartı), `/dev/showcase` bölümü;
    §16: "Kayıt belgeleri: sağlık alanları yalnız geçerli `health_data` rızasıyla basılır; veli TCKN yalnız sözleşmede + `pii.viewed`; içerik saklanmaz";
    §19 karar satırı (K-G46-1..5, E1 Rev. 1, E13).
  - `CLAUDE.md:163` damga notu → `20260912120000`.
  - Spec: §4.3 `okul.kampus` satırı kaldırılır (P2), §13 "plan yazıldı" notu.
  - `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 4 4.6 → KAPANDI (commit listesi); `docs/gorev-kartlari/G46-belge-uretimi.md`
    durum → KAPANDI + spec/plan/rapor bağlantıları.
  - `docs/audit/60-kayit-belgeleri.md`: §1 özet, §2 commit tablosu, §3 Workflow koşu istatistikleri (dalga başına token/ajan/süre), §4 görsel tur
    ölçümleri, §5 kapsam dışı devirler (G46b sunucu PDF + e-posta; indirim modeli; hukukçu incelemesi), §6 dersler.
  - Hafıza: `kalan-isler-yol-haritasi.md` (Faz 4 tamamen kapalı, commit sayısı), yeni `g46-kayit-belgeleri.md` (kararlar + dersler), `MEMORY.md`.
- [ ] **F4 Commit'ler:** `docs(g46): teknik-mimari §7.2s/§7.4/§11.1/§16/§19, CLAUDE.md damga, spec P2 düzeltmesi` · `docs(g46): kapanış raporu 60, yol haritası
  Faz 4 KAPANDI, kart, hafıza`. Push YOK (aşama kapanışı politikası).

---

## Dalga F-1 — Görsel tur kusurları (F-1 boş sağ sütun, F-2 çift iki nokta) — 1 Workflow koşusu, 4 dosya

Kaynak: `docs/audit/60-kayit-belgeleri.md` §4 (Dalga F görsel turu, 2026-09-14). Kullanıcı kararı 2026-09-14 ("a"):
küçük Workflow turu. Sahiplik: **Sonnet-A** = Görev F1-1 (`kayit-formu-modal.tsx`, `messages.ts`), **Sonnet-B** = Görev F1-2
(`tests/features/kayit-formu-modal.test.tsx`, `tests/features/kayit-formlari.test.tsx`).

### Görev F1-1 — Kod (Sonnet-A)

**Dosyalar:**
- Modify: `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx:184` (grid sınıfı koşullu) + `cn` import
- Modify: `apps/web/src/features/registration-forms/messages.ts:117-119` (üç anahtardan sondaki `:` kalkar)

- [ ] **Adım 1 (F-1):** `:184` `<div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_16rem]">` →
  `<div className={cn('grid grid-cols-1 gap-4', tur === 'veli-sozlesmesi' && 'lg:grid-cols-[1fr_16rem]')}>`;
  `import { cn } from '../../../lib/cn';` eklenir (dosya henüz import etmiyor). Satırın üstüne tek yorum:
  `{/* Elle alan kenar çubuğu yalnız sözleşmede — diğer sekmelerde önizleme tam genişlik (audit 60 §4 F-1). */}`.
  `aside` bloğu (`:205`) ve başka satır DEĞİŞMEZ.
- [ ] **Adım 2 (F-2):** `messages.ts` `sozlesme` grubunda `adiSoyadi: 'Adı Soyadı:'` → `'Adı Soyadı'`, `imzasi: 'İmzası:'` → `'İmzası'`,
  `tckn: 'T.C. Kimlik No:'` → `'T.C. Kimlik No'` (`Alan` bileşeni `:` ekler — `form-sayfasi.tsx:50`). Başka bayt değişmez;
  `SOZLESME_*` mevzuat metinlerine DOKUNULMAZ.
- [ ] **Adım 3:** `npx tsc --noEmit`; `npx vitest run tests/features/kayit-formlari.test.tsx tests/features/kayit-formu-modal.test.tsx
  tests/features/registration-forms-mevzuat.test.ts tests/design-guard.test.ts` (Sonnet-B'nin yeni testleri paralel — kırmızıysa
  engeller'e yaz, test dosyasına DOKUNMA).

**Kabul F1-1:** (1) `grep -c "lg:grid-cols-\[1fr_16rem\]" kayit-formu-modal.tsx` = 1 ve `tur === 'veli-sozlesmesi' &&` ile koşullu; `cn` import 1;
(2) `messages.ts` `git diff --numstat` = `3 3` (yalnız üç satır), `grep -c "Soyadı:'\|İmzası:'\|Kimlik No:'" messages.ts` = 0;
(3) tsc + listelenen testler yeşil.

### Görev F1-2 — Testler (Sonnet-B)

**Dosyalar:**
- Modify: `apps/web/tests/features/kayit-formu-modal.test.tsx` (+1 `it`, mevcut 15 AYNEN)
- Modify: `apps/web/tests/features/kayit-formlari.test.tsx` (+1 `it`, mevcut 25 AYNEN)

- [ ] **Adım 1 (F-1 testi):** modal testine `it('EK-1 sekmesinde önizleme kabı iki sütunlu grid sınıfı TAŞIMAZ, sözleşme sekmesinde taşır')`:
  `sozlesmeYetkisi: true` kurgusu; EK-1'de `screen.getByTestId('kayit-formu-onizleme').parentElement` `className` `not.toContain('lg:grid-cols-[1fr_16rem]')`;
  Sözleşme sekmesine tıkla → `sozlesme-form` bekle → aynı kabın `className` `toContain('lg:grid-cols-[1fr_16rem]')`.
- [ ] **Adım 2 (F-2 testi):** `kayit-formlari.test.tsx` VeliSozlesmesi describe'ına `it('imza kutularında çift iki nokta yok')`:
  `veliTcknli` kurgusuyla render → `screen.getByTestId('sozlesme-form').textContent` `not.toMatch(/::/)`; ayrıca `getByText(`${S.adiSoyadi}:`)`
  sayısı 2 (veli + müdür) ve `getByText(`${S.tckn}:`)` 1 (mevcut :236 kalıbı — bu beklentiler değişmeden yeşil kalır).
- [ ] **Adım 3:** iki dosya yeşil; `tsc`.

**Kabul F1-2:** modal testi 16 `it(`, kayit-formlari 26 `it(`; silinen satır 0; Türkçe literal beklenti yok (`S.*`); yeşil + tsc.

### Opus denetimi — Dalga F-1

`tsc` · `npx vitest run tests/features/kayit-formlari.test.tsx tests/features/kayit-formu-modal.test.tsx
tests/features/registration-forms-mevzuat.test.ts tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts` yeşil ·
`git status --porcelain` = tam 4 dosya · grep sayıları · `messages.ts` numstat `3 3`.

### Fable kapanışı — Dalga F-1

build + lint · commit `fix(g46): kayıt formu modalı — EK-1/ÖBF'de tam genişlik önizleme, sözleşme imza etiketlerinde çift iki nokta (Dalga F-1)` ·
`docs/audit/60-kayit-belgeleri.md` §4 kusur tablosuna "KAPANDI" notu · hafıza.

---

## Dalga sırası ve bağımlılıklar

```
Dalga A  veri katmanı (3 migration · pgTAP 108 · seed · shared)      — bağımsız
Dalga B  api · messages · secim · sozlesme-metin · ayar kartı        — A'nın RPC sözleşmesine bağlı
Dalga C  FormSayfasi · Ek1Form · ÖBF · VeliSozlesmesi · showcase     — B'nin tip/metin/yardımcılarına bağlı
Dalga D  KayitFormuModal · giriş noktaları · rotalar                  — C'nin bileşenlerine bağlı
Dalga E  toplu baskı · EvrakOzet slotu                                — C + D'ye bağlı
Dalga F  görsel tur · dokümanlar · rapor                              — hepsine bağlı (SON)
```

## Öz-denetim (Fable, plan yazımı sonrası)

- **Spec kapsamı:** K-G46-1 (tarayıcı yazdırma + RPC veri katmanı → A/D/E) · K-G46-2 (metin kodda `messages.ts` + `contract_terms` → A/B) ·
  K-G46-3 (ücret otomatik E10 SQL + elle alanlar modal → A/D) · K-G46-4 (tekil D, toplu E, sözleşme toplu yok) · K-G46-5 (log + teslim → D/E) ·
  E1-E16 her biri en az bir görevde (E7 kabul ölçütü `official-letter` grep; E8 EK-1 alan seti C1; E12 print kalıbı D1/E1; E14 giriş noktaları D1;
  E15 A1; E16 A2) · §6.6 dört durum (modal D1, kart B1, toplu E1 toast) · §7 showcase C1 · §9.1 pgTAP A2 · §9.2 vitest B2/C2/D2/E2 · §9.3 tur F2 ·
  §10 docs F3 · §12 kapsam dışı korunur (EF yok, snapshot yok, e-posta yok).
- **Yer tutucu taraması:** bekleyen-iş ibaresi yok; SQL tam; TS iskeletlerde yalnız iki yerde "kalıp X'teki gibi" (FormField kullanımı, elle alan
  Input'ları) — her ikisi dosya:satır kaynağı verir.
- **Tip tutarlılığı:** `KayitFormuTuru = KayitFormuSlug`; `saglikRizaDurumu`/`saglik`/`ucret` opsiyonel (anahtar yoksa `undefined`);
  `registrationFormKeys.form(orgId, form, childIds)` B/D/E'de aynı imza; `TopluKayitFormuDugmeleri` props E1/E2 aynı; testid'ler
  (`kayit-formu-onizleme`, `kayit-formu-yazdirma`, `toplu-kayit-formu-yazdirma`, `toplu-kayit-formu-sayfa`, `obf-riza-dipnot`, `sozlesme-madde`,
  `sozlesme-odeme-plani`, `sozlesme-aktif-surum`, `sozlesme-surum-gecmisi`, `ek1-form`, `obf-form`, `sozlesme-form`) tanım/tüketim eşleşir.
- **Bilinen ödünler:** (1) RPC teacher'a ÖBF sağlık verisini DEFINER ile açar — teacher zaten `child_health_profiles_teacher_select` ile kendi
  sınıfını görür, yeni erişim yok; (2) `SOZLESME_MADDELER` kaynak dosyadan kopyalanır — üçüncü bir kopya ama mevzuat testi kaynağa bağlar;
  (3) sözleşme TCKN satırı resmî imza bloğuna eklenen tek sistem alanı (E13).
