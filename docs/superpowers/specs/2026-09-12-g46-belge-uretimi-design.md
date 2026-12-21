# G46 — Kayıt Belgelerinin Sistemden Üretilmesi — Tasarım

**Tarih:** 2026-09-12 · **Durum:** kullanıcı onaylı tasarım (5 karar + 5 bölüm onayı, brainstorming) · **Rev. 1 (2026-09-12):** mevzuat
metinleri kullanıcıdan geldi (EK-1 + EK-2 → `2026-09-12-g46-mevzuat-ekleri.md`); sözleşme kaynağı OOKGM → Yönetmelik
EK-2; RPC güvenlik modu invoker → definer (E1); keşif doğrulamaları E2/§4.2/§4.5'e işlendi; E13-E16 eklendi ·
**Görev kodu:** G46 · **Öncülü:** G45 (evrak takibi — katalog, dört durum, `/documents`, çocuk detayı
Evraklar sekmesi; kapanış 2026-09-05) · G59 (evrak devirleri; kapanış 2026-09-12) · Dalga 4 Görev 14
(`features/official-letter`, A4 yazdırma kalıbı) · G26 (rıza altyapısı, `legal_texts`) · G21/G22 (servis,
vasi/veli kapsamı). **Kart:** `docs/gorev-kartlari/G46-belge-uretimi.md`.
**Master doküman:** `teknik-mimari.md` — bu spec onaylanınca §7.2s (yeni) + §11.1 + §16 + §19 oradan
yazılır; çelişkide teknik-mimari.md kazanır. **Plan:** `docs/superpowers/plans/2026-09-12-g46-belge-uretimi.md`
(writing-plans ile, bu spec onaylandıktan sonra).

**Tetikleyici (kart, 2026-09-03; kullanıcı 2026-09-12 "G46 belge üretimi brainstorm'u"):** G45 belgelerin
teslim edilip edilmediğini izliyor ama belgeleri okul kendisi hazırlıyor; veli boş kâğıda dolduruyor, sekreter
bilgileri ikinci kez giriyor. Oysa üç kayıt belgesinin içeriği zaten sistemde: veli iletişimi, teslim
yetkilileri, servis kaydı, sağlık beyanı, aidat planı ve fatura takvimi.

> Hukuki tavsiye değildir. G30/G45'teki hukukçu incelemesi önerisi bu belgelerin mevzuat metinleri için de
> geçerlidir (§3, §12).

---

## 0. Kararlar

### 0.1 Kullanıcı kararları (2026-09-12, bağlayıcı)

| # | Karar | Gerekçe |
|---|---|---|
| K-G46-1 | **PDF üretimi iki katman, sıralı.** Bugün tarayıcı yazdırma (`window.print`, `@page A4`, `print.css`); veri katmanı render'dan bağımsız kurulur. Sunucu PDF'i (pdf-lib Edge Function) + veliye e-posta, **Resend ve Actions cron açıldığında ayrı kart** olarak aynı RPC'yi tüketir. | Tek sunucu katmanı Supabase EF; `pg_net` yasak (cron→EF yok); Resend 🔒 açık; e-imza MEB nezdinde ıslak imza yerine geçmiyor — e-postayla giden PDF kolaylık, hukuki kazanım değil. Harici serverless + headless Chrome REDDEDİLDİ (çocuk sağlık verisi Supabase sınırı dışına çıkar, KVKK m.6). |
| K-G46-2 | **Şablonlar kodda; okul yalnız serbest alanları düzenler.** Üç formun iskeleti ve zorunlu mevzuat metni kodda, sürüm etiketiyle. Okul: logo (var), sözleşme "Özel Hususlar" metni — `legal_texts` kalıbıyla **sürümlü** tabloda. | Mevzuat metni kilitli kalmalı (kart); şablon motoru + XSS yüzeyi açılmaz; basılan sözleşme hangi özel-hususlar sürümüyle basıldığını bilir. |
| K-G46-3 | **Sözleşme ücret tablosu: otomatik + yazdırma anı elle alanlar.** Plan ve o eğitim yılının taksit takvimi aidat modülünden dolar; sistemde olmayan satırlar (indirim açıklaması/tutarı, yemek, servis, ek not) yazdırmadan önce küçük bir formda elle girilir, **kaydedilmez**. Aidat modeline dokunulmaz. | İndirim/ek ücret kalemleri veri modelinde yok; aidat modelini genişletmek yol haritası kuralına ("ödeyen müşteri isteyince") tabi. |
| K-G46-4 | **Tekil + toplu baskı; sözleşme yalnız tekil.** Çocuk detayından üç form tek tek; `/documents` matrisinden filtrelenen çocuklar için EK-1 ve Öğrenci Bilgi Formu tek çok-sayfalı yazdırma (çocuk başına sayfa sonu). | EK-1 ve Öğrenci Bilgi Formu yıllık yenilenir, yıl başında okul tümünü basar; sözleşmenin elle alanları toplu baskıda anlamsız. |
| K-G46-5 | **Üretim kaydı yalnız log + tek tık teslim.** `communication_logs`'a "yazdırıldı" satırı (form türü, şablon/sözleşme sürümü, kişi sayısı); formun içeriği SAKLANMAZ. Baskı sonrası "İmzalı kopya teslim alındı" düğmesi evrak durumunu `teslim_edildi` yapar. | Veri zaten sistemde; içerik anlık görüntüsü kişisel veriyi çoğaltır (saklama/imha/RLS paketi ister) — KVKK veri minimizasyonu. |

Tasarım onayı (2026-09-12): beş bölüm (veri katmanı · sunum · bağlayıcı sınırlar · testler · dalgalar) olduğu
gibi; sözleşme yetkisi owner/admin'de kaldı (teacher'a açma seçeneği reddedilmedi, seçilmedi); mevzuat metinlerini
kullanıcı sağladı (2026-09-12, Yönetmelik ekleri EK-1 + EK-2 — `2026-09-12-g46-mevzuat-ekleri.md`; 🔒 KAPANDI).

### 0.2 Mimari kararlar (Fable; tasarım onayında kabul edildi)

| # | Karar | Gerekçe |
|---|---|---|
| E1 | **Tek okuma RPC'si `get_registration_form_data(p jsonb)`**, **`security definer`** + açık kapılar (biçim → rol → abonelik → roster: org + `deleted_at is null` + `current_location_ids` + teacher daraltması → `bulunamadi`), 1-100 çocuk, üç form türü. Render katmanı (bugün React A4, yarın pdf-lib EF) bu JSON'u tüketir. **Rev. 1:** ilk taslak `invoker` diyordu; keşif `consents` SELECT'inin yalnız `org.admin` (`20260808120000:171-175`), `fee_plans`/`invoices` SELECT'inin yalnız `fees.manage` + lokasyon (`20260812110000:214-225`) olduğunu gösterdi — invoker'da teacher'ın ÖBF'si rıza satırını göremez, sağlık hep boş çıkardı. Emsal: `get_document_compliance` (`20260903140000:55-92`) aynı kapı sırasıyla DEFINER. | K-G46-1'in "render'dan bağımsız veri katmanı" gereği; org izolasyonu her tabloda `organization_id = v_org` + roster kesişimiyle açık; G45 E4 "tek yerde yaşar" ilkesi. |
| E2 | **Sağlık kapısı RPC'de**: `health_data` rızası (`consents` — `subject_type='child'`, `consent_type='health_data'`, `revoked_at is null`; `granted` revoke'da DEĞİŞMEZ, durum yalnız `revoked_at`ten okunur — EF `saglikRizasiDurumu` ilkesi) yoksa sağlık alanları `null` + `saglik_riza_durumu='yok'`. **Bayat sürüm** (rızanın `text_version`'ı okulun en yeni `legal_texts(health_data).surum`'undan farklı; okul hiç metin yayımlamamışsa GEÇERLİ sayılır) → sağlık alanları `null` + `saglik_riza_durumu='bayat'` (fail-closed; EF `finalize` yüklemeyi `riza_bayat` ile keser, basım da basmaz). Geçerli → `'gecerli'` + alanlar dolu. Sorgu `manage-child-documents/index.ts:309-356` ile birebir (keşif 2026-09-12, doğrulandı). | Kartın bağlayıcı sınırı; istemci kapısı yeterli değil (RPC her tüketiciye aynı kuralı uygular). |
| E3 | **Sözleşme yalnız `org.admin`** (owner/admin); EK-1 ve Öğrenci Bilgi Formu `documents.manage` (owner/admin/teacher). **Yeni izin anahtarı AÇILMAZ** (G45 E7). | Sözleşme ücret ve veli TCKN içerir; teacher'ın ikisine de erişimi yok (`fees.manage`/`children.finance` teacher'a kapalı). |
| E4 | **Veli TCKN yalnız sözleşme çıktısında döner**; okunması istemciden `log_pii_view` ile `pii.viewed` denetim kaydına düşer (G45 E15 kuralı: `pii.viewed` istemciden yazılır). | Sözleşmenin tarafı velinin kimliği; EK-1/ÖBF için gerekmez (ölçülülük). |
| E5 | **Yeni tablo `contract_terms`** — `legal_texts` kalıbının (org, sürüm, içerik, yayın tarihi, yazan; `unique(org, surum)`) birebir kopyası; yazma `save_contract_terms(p jsonb)` DEFINER RPC (`org.settings`), okuma RLS (`org.settings`). Her iki kör-tarama bekçisi (G45 E8): `mfa_aal2_kapisi` RESTRICTIVE + `destek_yazma_bekci`. Grant modeli KAPALI: `revoke all` + `grant select … to authenticated`; fonksiyonlarda üçlü revoke. | K-G46-2; `legal_texts.consent_type` CHECK'i rıza türleriyle kilitli — sözleşme maddesi rıza değil, aynı tabloya SOKULMAZ. |
| E6 | **`communication_logs.log_type`'a yeni değer `kayit_belgesi`** (CHECK genişletme migration'ı; `CommunicationLogType` union'ı eş zamanlı). `resmi_yazi` yeniden KULLANILMAZ. | Sonradan "hangi kayıt belgesi kaç kez basıldı" süzmesi; tip sözleşmesi tek yerde. |
| E7 | **Yeni özellik klasörü `features/registration-forms/`**; kendi A4 kabuğu. `features/official-letter`'a DOKUNULMAZ (`BelgeGovde` AI-metinli dört türe bağlı, yeniden kullanılmaz). | Kapsam ayrıklığı; official-letter'ın `OfficialDocType` birliği ve `ai-assistant` EF bağı değişmez. |
| E8 | **Öğrenci Bilgi Formu'nda yalnız sistemde karşılığı olan alanlar basılır; boş toplama satırı AÇILMAZ.** EK-1 ise MEB'in resmî alan setini aynen basar (veri yoksa boş çizgi) — resmî formun biçimi korunur. | KVKK md.4(2)(ç) ölçülülük: kâğıtta boş satır, sistemde toplanmayan verinin toplanmasına davet olur; EK-1 resmî ek, alan seti okulun tasarrufunda değil. |
| E9 | **Toplu baskı RPC'ye `child_ids` dizisiyle tek gidiş-dönüş** (1-100; `/documents` `SAYFA_BOYUTU`=50 ile uyumlu); herhangi bir id org'da bulunamazsa `bulunamadi` (fail-closed, sessiz düşürme yok). | N ayrı çağrı yerine tek RPC; sessiz eksik sayfa üretimi olmaz. |
| E10 | **Sözleşme ücret verisi türetilir, saklanmaz:** çocuğun o eğitim yılına ait silinmemiş faturalarının bağlı olduğu **tek** aktif `fee_plan` (birden çoksa en çok faturalı) + faturalar tarih sırasıyla taksit tablosu + toplam. Plan yoksa `ucret: null` → formda "aidat planı tanımlı değil" notu ve boş tablo. | Aidat modeline dokunulmaz (K-G46-3); taksit takvimi zaten faturalardır. |
| E11 | **Mevzuat metinleri `messages.ts`'te sürüm sabitleriyle** (`EK1_SURUM = 'MEB OÖEİKY EK-1 (RG-14/10/2023-32339)'`, `SOZLESME_SURUM = 'MEB OÖEİKY EK-2 (RG-14/10/2023-32339)'`); dipnotta basılır ve log'a yazılır. Metin kaynağı `docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md` (kullanıcı 2026-09-12); kodda BURADAN kopyalanır, elle yeniden yazılmaz. Metin değişikliği = kod değişikliği + sürüm artışı. | K-G46-2 "kilitli"; sürüm izlenebilirliği. |
| E12 | **Yazdırma kalıbı mevcut ikili:** `data-print-area` + `hidden print:block` state kapısı (G45 toplu tebligat, `evrak-ozet.tsx`) ve `lib/print.ts:belgeAdiylaYazdir` (dosya adı). Çocuk başına `break-after-page`. Yeni CSS dosyası AÇILMAZ. | Çalışan, test edilmiş kalıp; print.css tek kaynak. |
| E13 | **Sözleşme = Yönetmelik EK-2 birebir** (kullanıcı 2026-09-12): 19 madde kilitli; okulun "Özel Hususlar" metni ekin yıldızlı notunun ("okul yönetimince gerektiğinde madde eklenebilir") verdiği yetkiyle **20, 21, …** numaralı ek maddeler olarak basılır; "İş bu sözleşme N madde olup" cümlesinde N = 19 + ek madde sayısı; madde 1'deki "aylık katkı payı" yalnız aylık (`monthly`) planda dolar, değilse noktalı boşluk; il (madde 1 ve 19) = `organizations.city`; **"Ödeme planı" tablosu** (taksitler + elle alanlar) madde 1'in hemen altında girintili blok — resmî madde metinlerine DOKUNMAZ; imza etiketleri EK-2'nin ("Öğrenci Velisi" / "Okul Müdürü" — müdür adı sistemde yok, boş); veli TCKN imza bloğunda "Adı Soyadı" altında ayrı satır (E4); yıldızlı not her çıktıda aynen. | Resmî metnin bütünlüğü + K-G46-2/K-G46-3'ün EK-2 yapısına oturtulması. |
| E14 | **Giriş noktaları:** çocuk detayı Evraklar sekmesi = `CocukEvrakKarti` (`BelgeKarti` `aksiyon` yuvası) — `EvrakSatirDetay` (bu `/documents` genişletilmiş satırıdır) DEĞİL; `/documents` = `EvrakHucreMenu` öğesi; toplu = `EvrakOzet`. `CocukEvrakKarti`'nin "yazma yüzeyi yok" kuralına (G45 Faz 2 Görev 10 Kural 1) tek istisna `KayitFormuModal`'ın teslim düğmesidir: aynı `setChildDocument` api fonksiyonu + `documentKeys.all(orgId)` invalidate — ikinci bir yazma yolu AÇILMAZ, modal tek bileşendir ve iki girişten de aynı bileşen açılır. | Keşif düzeltmesi (ilk taslak iki bileşeni karıştırıyordu); Kural 1'in gerekçesi (iki farklı yazma yolu → mock bayatlaması) korunur. |
| E15 | **Üç fonksiyon değişikliği tek migration ailesinde:** (a) `log_communication(uuid,text,text,text,text,int,uuid)` `p_type` beyaz listesi `kayit_belgesi` alır (`create or replace`, imza AYNI, üçlü revoke + grant yeniden); (b) `log_pii_view` beşinci dal `guardian × national_id` (rol `org.admin`, satır guard `guardians` org + `deleted_at is null`); (c) `communication_logs` CHECK dörtlü. `@shared/communication.ts` `COMMUNICATION_LOG_TYPES` + etiket `'Kayıt Belgesi'` eş zamanlı. | Keşif 2026-09-12: yazma yolu RPC'dir (`20260827100000_g34_log_communication_muhasebe.sql:54`), `log_pii_view` dalı yoktur (`20260904110000_g45_pii_evrak_gorunumu.sql:53-56`). |
| E16 | **Demo seed genişletmesi** (`supabase/seed.sql`, yalnız yerel/CI): Demo Anaokulu'na aylık aidat planı ("Aylık Aidat 2026-2027", 5000 TRY, `monthly`) + Elif'in üç faturasına `fee_plan_id`; Demo Veli'ye adres/meslek + algoritmik geçerli test TCKN; Elif'e ikinci veli (`baba`, kendi guardian satırı); Can'a mevcut servis güzergâhı; bir `contract_terms` sürümü (2 ek madde). pgTAP fikstürleri ayrı (108). | Görsel tur (§9.3) ve `/dev/showcase` gerçek veriyle; bugün seed'de `fee_plans` satırı yok, `invoices.fee_plan_id` boş — sözleşme `ucret` planı `null` çıkardı. |

---

## 1. Amaç ve kapsam

**Amaç:** Okulun her kesin kayıtta ve her eğitim yılı başında velilere doldurttuğu üç belgeyi, sistemdeki
veriyle önceden doldurulmuş A4 çıktı olarak üretmek; basılan belgeyi G45 evrak takibine tek tıkla bağlamak.

**Kapsam (MVP):**
1. **Acil Durumlarda Başvuru Formu (MEB EK-1)** — resmî alan seti (§5.1).
2. **Öğrenci Bilgi Formu** — MEB rehberlik formunun ölçülü alt kümesi (§5.2).
3. **Öğrenci Kayıt Sözleşmesi** — Yönetmelik **EK-2 Okul Öncesi Veli Sözleşme Örneği** (RG-14/10/2023-32339, 19 madde)
   birebir; ödeme planı tablosu aidat modülünden; okulun ek maddeleri (K-G46-2 "Özel Hususlar") 20+ numarasıyla (§5.3, E13).
4. Tekil üretim (çocuk detayı Evraklar sekmesi, `/documents` hücre menüsü) + toplu baskı (EK-1, ÖBF; §6.3).
5. Baskı sonrası tek tık "İmzalı kopya teslim alındı" → `set_child_document(durum='teslim_edildi')`.
6. Üretim log'u (`communication_logs`, `kayit_belgesi`).
7. Ayarlar > Kayıt > Evrak: "Sözleşme Özel Hususları" kartı (sürümlü).

**Kapsam dışı:** §12 (sunucu PDF + e-posta, aidat indirim modeli, içerik anlık görüntüsü, şablon editörü,
e-imza, veli portalından indirme, şoför belgeleri).

---

## 2. Mevcut durum (2026-09-12, `dev` = `69fa6496`)

| Kaynak | Ne var | Nasıl kullanılır |
|---|---|---|
| `organizations` | `name, phone, address, city, logo_url` | Form başlığı; kampüs etiketi `kampusCiktiEtiketi` (G20) |
| `children` | ad, doğum tarihi, cinsiyet, `class_id`, `enrollment_date`, `service_route_id` (G21), `special_education` (G45) | Öğrenci bloğu; geliş-dönüş "Servis"/"Aile"; RAM koşulu |
| `guardians` + `child_guardians` | `full_name, phone, email, national_id, occupation, address`; `relation, is_primary, is_emergency_contact, is_legal_representative, emergency_priority` (G22) | Anne/baba/vasi blokları; acil sıra |
| `child_contacts` | `name, relationship, phone, can_pickup, status` | EK-1 "üçüncü kişi" (yalnız `status='approved'`) |
| `child_health_profiles` | `blood_type, allergies[], allergy_notes, illnesses[], diet_notes, medication_notes, emergency_notes, special_condition` | ÖBF sağlık bloğu — **rıza kapılı** |
| `consents` | `health_data` (`subject_type='child'`, `text_version`, `revoked_at`); RLS SELECT yalnız `org.admin` | E2 kapısı — DEFINER RPC içinden okunur (E1) |
| `fee_plans` + `invoices` | `name, amount, currency, period(monthly/term/yearly), academic_year, is_active`; `invoices.fee_plan_id (nullable), due_date, amount, status, deleted_at`; RLS `fees.manage` + lokasyon | Sözleşme ödeme planı (E10, E13) — DEFINER RPC içinden |
| `document_catalog` + `child_documents` | üç tür `acil-durum-formu` · `ogrenci-bilgi-formu` · `veli-sozlesmesi` (hepsi `sistem_turu`, `zorunlu`, ilk ikisi `yillik`) | Teslim tek tık; menü girişleri yalnız bu üç türde |
| `communication_logs` | `log_type in ('tebligat','hatirlatma','resmi_yazi')`, `action in ('uretildi','kopyalandi','yazdirildi')`; tek yazma yolu `log_communication(p_org,p_type,p_action,p_title,p_target,p_count,p_location)` DEFINER RPC (`20260827100000`, `p_type` beyaz listesi) — istemci `features/communication/api.ts:logCommunication` | E6/E15 ile `kayit_belgesi` (CHECK + RPC listesi + `@shared/communication` birlikte) |
| `features/official-letter` | A4 gövde + `window.print`; dört AI-metinli tür; SAPMA 1b/2 (MEB antedi/kurum kodu basılmaz) | Kalıp ve sapma kararları AYNEN; kod yeniden kullanılmaz (E7) |
| `lib/print.ts`, `styles/print.css` | `belgeAdiylaYazdir`, `@page A4 15mm`, `[data-print-area]` | E12 |
| `supabase/functions/lottery-report` | pdf-lib + fontkit + gömülü Inter (Türkçe karakter çözümü) | K-G46-1 ikinci katman için emsal; bu turda DOKUNULMAZ |
| `legal_texts` + `save_legal_text` | org-düzeyi sürümlü metin kalıbı | E5 kopya kaynağı |

Yok olanlar: indirim/ek ücret kalemi modeli · veli iş adresi/telefonu · anne-baba eğitim durumu · okul düzeyinde
sözleşme özel hususları · kayıt belgesi log türü · `log_pii_view`'da `guardian × national_id` dalı · okul müdürü adı
alanı · demo seed'de aidat planı (`invoices.fee_plan_id` boş).

---

## 3. Mevzuat ve KVKK dayanağı

| Bulgu | Ürün kuralı |
|---|---|
| MEB Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği md.11(5)(e): kesin kayıtta velilere **EK-1 Acil Durumlarda Başvuru Formu** doldurtulur, **EK-2 Sözleşme** imzalanır | Üç belge katalogda zaten `zorunlu`; G46 bunları önceden doldurur. EK-1 alan seti resmî ekten AYNEN (E8). |
| Yönetmelik **EK-2 Okul Öncesi Veli Sözleşme Örneği** (Değişik: RG-14/10/2023-32339) — 19 madde + yıldızlı not: "Bu sözleşmeye Yönetmelik maddelerine aykırı olmamak kaydıyla okul yönetimince gerektiğinde madde eklenebilir." | Sözleşme metni kodda birebir, sürüm etiketi `SOZLESME_SURUM` dipnotta (E11). 19 madde değiştirilemez; okulun ek maddeleri yıldızlı notun verdiği yetkiyle 20+ numarasıyla basılır (K-G46-2, E13). Kullanıcı kararı 2026-09-12: ürünün sözleşme kaynağı EK-2'dir (Özel Öğretim Kurumları standart formu DEĞİL). |
| MEB rehberlik Öğrenci Bilgi Formu yönergesi: her yıl başında güncellenir; form gelir/din/nüfus seri no gibi alanlar içerir | ÖBF **ölçülü alt küme**: gelir, din, nüfus cüzdanı seri no, anne-baba eğitim durumu, ev sahibi/kiracı vb. TOPLANMAZ ve BASILMAZ (E8; KVKK md.4(2)(ç)). |
| KVKK md.6 sağlık verisi özel nitelikli; Kurul 2018/10 | Sağlık alanları yalnız `health_data` açık rızası varken basılır; yoksa boş + dipnot "Sağlık alanları açık rıza bulunmadığından boş bırakıldı" (E2). Basım yetkisi AAL2 kapısına tabi (mevcut RESTRICTIVE policy'ler). |
| KVKK md.12 erişim loglama (G26 §7.2m) | Sözleşme çıktısındaki veli TCKN okuması `pii.viewed` (E4). |
| G45 keşfi: e-imza/uzaktan onayın MEB nezdinde ıslak imza yerine geçtiğine kaynak yok | Arayüz dili "yazdır ve imzalat"; çıktı ıslak imzaya eşdeğer sayılmaz; imzalı nüsha `teslim_edildi` işaretiyle takip edilir (K-G46-5). |
| `official-letter` SAPMA 1b/2 | MEB antedi, valilik başlığı, e-yazışma kurum kodu **basılmaz**; okul adı/logosu basılır. |
| Telif/kaynak | EK-1 ve EK-2 yönetmelik ekleridir (resmî metin, telif engeli yok). Metinler 2026-09-12'de kullanıcı tarafından sağlandı → `docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md` (tek kopya kaynağı); hukukçu incelemesi önerisi kayda geçer (§12). 🔒 KAPANDI. |

---

## 4. Veri modeli

### 4.1 `contract_terms` — yeni tablo (E5)

```sql
create table public.contract_terms (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id              uuid primary key default gen_random_uuid(),
  surum           text not null,                 -- okulun kendi etiketi, ör. '2026-2027 v1'
  icerik          text not null,                 -- "Özel Hususlar" maddeleri, düz metin (satır = madde)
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
-- SELECT: org üyesi + org.settings (owner/admin). INSERT/UPDATE/DELETE policy YOK — yazma yalnız DEFINER RPC.
-- + mfa_aal2_kapisi RESTRICTIVE policy + destek_yazma_bekci statement trigger (G45 E8 kalıbı).
revoke all on table public.contract_terms from public, anon, authenticated;
grant select on table public.contract_terms to authenticated;
```

"Aktif" sürüm = `yayinlandi_at` en yeni satır. Silme yok (sürüm geçmişi kalır). Yeni org'da varsayılan satır
YOK (özel husus zorunlu değil; sözleşme boş "Özel Hususlar" bölümüyle basılır).

### 4.2 `communication_logs.log_type` genişletmesi (E6)

`check (log_type in ('tebligat','hatirlatma','resmi_yazi','kayit_belgesi'))` — constraint drop/add; rollback
yorumu eski üçlüyü geri koyar (mevcut `kayit_belgesi` satırları varsa önce silinmeli — rollback notu). **Yazma yolu
doğrulandı (keşif 2026-09-12):** istemci `logCommunication` → `log_communication(...)` DEFINER RPC'si
(`20260827100000_g34_log_communication_muhasebe.sql:17-90`); RPC gövdesi `p_type not in ('tebligat','hatirlatma',
'resmi_yazi')` ile kendi beyaz listesini tutar → aynı migration'da `create or replace` ile dörtlüye genişletilir
(imza DEĞİŞMEZ, üçlü revoke + grant yeniden yazılır). `@shared/communication.ts` `COMMUNICATION_LOG_TYPES` +
etiket `'Kayıt Belgesi'` eş zamanlı (E15).

### 4.3 `get_registration_form_data(p jsonb)` — yeni okuma RPC'si (E1, E2, E3, E9, E10)

**Girdi:** `{ organization_id, form: 'acil-durum-formu'|'ogrenci-bilgi-formu'|'veli-sozlesmesi', child_ids: uuid[] }`
(1 ≤ n ≤ 100). **`security definer`**, `stable`; `set search_path = public` (E1, Rev. 1).

**Kapılar (sırayla — `get_document_compliance` `20260903140000:61-92` kalıbı):** (1) `p` alanları geçersiz (uuid
biçimi `invalid_text_representation` yakalanır, `form` üç değer dışı, `child_ids` boş/101+/uuid dışı) →
`gecersiz_girdi`; (2) `v_role := coalesce(current_role(org),'')`; form sözleşme ise `role_can(v_role,'org.admin')`,
değilse `role_can(v_role,'documents.manage')` → `yetkisiz`; (3) `subscriptions.status in ('active','trialing')`
yoksa → `abonelik_yok`; (4) roster: `children` where `organization_id = v_org and deleted_at is null and
location_id in (select current_location_ids(v_org)) and (v_role <> 'teacher' or id in (select
current_teacher_child_ids()))`; `child_ids`'den bu kümede olmayan varsa → `bulunamadi` (E9). `NOT IN (select …)`
YASAK (`migration-not-in-guard`) — `not exists` biçimi.

**Çıktı (jsonb):**

```jsonc
{
  "form": "acil-durum-formu",
  "uretim_tarihi": "2026-09-12",
  "egitim_yili": "2026-2027",                      // aktif_egitim_yili()
  "okul": { "ad", "telefon", "adres", "sehir", "logo_url" },   // kampüs etiketi RPC'de DEĞİL — istemci `kampusCiktiEtiketi` (plan P2, 2026-09-12)
  "cocuklar": [{
    "id", "ad", "soyad", "dogum_tarihi", "cinsiyet", "sinif": null|{"ad"}, "kayit_tarihi",
    "gelis_donus": "servis"|"aile", "servis_guzergahi": null|"…",     // children.service_route_id
    "ozel_egitim": false,
    "veliler": [{ "id", "ad_soyad", "yakinlik", "birincil", "yasal_temsilci", "acil_sira",
                  "telefon", "eposta", "adres", "meslek",
                  "tckn": "…" }],                    // tckn YALNIZ form='veli-sozlesmesi'; diğerlerinde alan YOK
    "teslim_yetkilileri": [{ "ad", "yakinlik", "telefon" }],          // child_contacts approved+can_pickup
    "kardesler": [{ "ad", "dogum_yili" }],                              // aynı veliye bağlı diğer aktif çocuklar
    "saglik_riza_durumu": "gecerli"|"bayat"|"yok",                 // E2 — YALNIZ ogrenci-bilgi-formu; diğerlerinde alan YOK
    "saglik": null | { "kan_grubu", "alerjiler": [], "alerji_notu", "hastaliklar": [], "diyet_notu",
                       "ilac_notu", "acil_notu", "ozel_durum" },       // durum ≠ 'gecerli' → null
    "ucret": null | { "plan": null|{ "ad", "tutar", "para_birimi", "donem" },   // fee_plans (E10)
                      "aylik": null|"5000.00",                            // yalnız donem='monthly' (E13)
                      "taksitler": [{ "vade", "tutar", "durum" }], "toplam" } // YALNIZ sözleşme
  }],
  "sozlesme_ozel_hususlar": null | { "surum", "icerik", "yayinlandi_at" }   // YALNIZ sözleşme; en yeni contract_terms
}
```

Kurallar: veliler `is_primary desc, emergency_priority nulls last, full_name`; `yakinlik` ham `relation`
değeridir (etiketleme istemcide, label map — enum/değer koda gömülmez). Sağlık `allergies[]`/`illnesses[]` ham
slug döner, etiket istemcide (`features/health` sözlüğü). `kardesler`: `child_guardians` üzerinden ortak
`guardian_id` paylaşan, `status='active'`, `deleted_at is null`, kendisi hariç. Toplu çağrıda `okul` ve
`sozlesme_ozel_hususlar` bir kez döner.

`ucret` (E10, Rev. 1 netleştirme): `taksitler` = çocuğun `invoices` satırları (`deleted_at is null`, `status <> 'cancelled'`,
`due_date` aktif eğitim yılı penceresinde — `aktif_egitim_yili()` `'YYYY-YYYY'` → 1 Ağustos … 31 Temmuz, fonksiyonun
Ağustos eşiğiyle aynı), `due_date` sırasıyla; `toplam` bunların toplamı; `plan` = bu faturaların en çok bağlandığı
`fee_plan_id` (`is_active` şart değil — geçmiş plan da basılır), hiçbirinde plan yoksa `null`; `aylik` = `plan.donem='monthly'`
ise `plan.tutar`, değilse `null`. Fatura da plan da yoksa `ucret: null`.

Sağlık kapısı (E2, doğrulandı): rıza satırı `select text_version from consents where organization_id = v_org and
subject_type = 'child' and subject_id = cocuk.id and consent_type = 'health_data' and revoked_at is null` (EF
`saglikRizasiDurumu` `index.ts:317-325` ile aynı — `granted` filtresi YOK, tek-açık-satır indeksi zaten
`granted and revoked_at is null`); aktif metin `select surum from legal_texts where organization_id = v_org and
consent_type = 'health_data' order by yayinlandi_at desc, id desc limit 1` (`index.ts:338-346`); satır yok → `'yok'`;
metin yok → `'gecerli'`; `text_version = surum` → `'gecerli'`, değilse `'bayat'` (`index.ts:353-356`).

Hata kodları: `gecersiz_girdi` · `yetkisiz` · `bulunamadi` (istemci `mapDocumentsError` kalıbıyla eşler).

### 4.4 `save_contract_terms(p jsonb)` — yeni yazma RPC'si (E5)

`security definer`; girdi `{ organizationId, surum, icerik }`; kapılar: üyelik → `yetkisiz`, `role_can(rol,
'org.settings')` → `yetkisiz`, sınırlar (§4.1 CHECK'leriyle aynı, RPC seviyesinde `gecersiz_girdi` — G45 Faz 2
Görev 11 dersi: ham `23514` sızmaz), aynı sürüm etiketi → `surum_mevcut`; döner `id`. `save_legal_text`
gövdesinin kopyası. Üçlü revoke + `grant execute … to authenticated`.

### 4.5 `pii.viewed` dalı (E4)

Sözleşme verisi alındıktan sonra istemci `tckn` dolu her veli için `log_pii_view(p_org, 'guardian', guardian_id,
'national_id')` çağırır (G26 `child x guardian_phone` yolu emsali). **Doğrulandı (keşif 2026-09-12): dal YOK** —
güncel gövde `20260904110000_g45_pii_evrak_gorunumu.sql:53-56` dört çift tanır (`child`, `staff_member`,
`prereg_submission`, `child_document`). Migration `create or replace` ile beşinci dal ekler: girdi `('guardian',
'national_id')`; rol kapısı `role_can(v_role,'org.admin')`; satır guard'ı `exists (select 1 from guardians g where
g.id = p_entity_id and g.organization_id = p_org and g.deleted_at is null)`; audit satırı diğer dallarla aynı biçim.
Üçlü revoke + grant (`authenticated, service_role`) yeniden yazılır (E15).

### 4.6 RPC/EF envanteri

| Nesne | Değişiklik |
|---|---|
| `contract_terms` | YENİ tablo (§4.1) |
| `communication_logs` | CHECK genişletme (§4.2) |
| `get_registration_form_data(p jsonb)` | YENİ, **definer** (E1 Rev. 1) |
| `save_contract_terms(p jsonb)` | YENİ, definer |
| `log_pii_view` | YENİ dal `guardian × national_id` (E15) |
| `log_communication(uuid,text,text,text,text,int,uuid)` | `p_type` beyaz listesine `kayit_belgesi` (E15; imza aynı) |
| `supabase/seed.sql` | Demo Anaokulu: aidat planı + fatura bağı + veli adres/meslek/TCKN + baba velisi + servis + `contract_terms` örneği (E16) |
| `set_child_document`, `get_document_compliance`, `document_catalog`, `manage-child-documents` EF | DEĞİŞMEZ |
| `features/official-letter`, `lottery-report` EF | DEĞİŞMEZ |

Migration damgaları `20260912100000`'dan başlar (dizindeki en büyük `20260911100000`); her migration'ın başında
rollback SQL yorumu; her fonksiyon için üçlü revoke (G40).

---

## 5. Form içerikleri

### 5.1 Acil Durumlarda Başvuru Formu (MEB EK-1) — resmî alan seti (E8)

Kaynak ve alan eşlemesi: `2026-09-12-g46-mevzuat-ekleri.md` §EK-1 (tek kaynak). Başlık şeridi: okul adı/logosu/kampüs
(MEB antedi YOK) · belge başlığı resmî metinle aynı: "ACİL DURUMLARDA BAŞVURU FORMU" ("EK-1" etiketi dipnotta, gövdede
değil). Gövde resmî ekin satır sırasıyla: **ÇOCUĞUN** (Adı · Soyadı) · **ACİL DURUMLARDA BAŞVURULACAK ADRES VE
TELEFONLAR** · **ÇOCUĞUN ANNESİ** ve **ÇOCUĞUN BABASI** (Adı Soyadı · Cep Telefonu · Ev Adresi · Ev Telefonu · İş Adresi ·
İş Telefonu — sistemde ad/cep/ev adresi var, diğer üçü noktalı boşluk) · **ANNE-BABA DIŞINDA ARANILACAK ÜÇÜNCÜ ŞAHIS**
(+ Yakınlık Derecesi; kaynak sırası: anne/baba dışı yasal temsilci → `is_emergency_contact` velisi (`emergency_priority`
küçük önce) → ilk onaylı `child_contacts` (`can_pickup` önce) → boş) · **ÇOCUĞUN OKULA GELİŞ VE DÖNÜŞ DURUMU** (Aile ·
Servis · Diğer — `service_route_id` dolu ise Servis satırına güzergâh adı, değilse Aile satırına işaret; Diğer boş) ·
tarih + "Velinin İmzası" + "Adı – Soyadı" (birincil veli adı, imza boş). Her kişi bloğunun yanındaki **AÇIKLAMALAR** ve
**FOTOĞRAF** sütunları resmî biçim gereği BOŞ kutu olarak basılır (E8; sistem fotoğraf basmaz). Sınıf, doğum tarihi,
eğitim yılı gövdeye EKLENMEZ (resmî sette yok) — eğitim yılı yalnız dipnot şeridinde. Anne/baba eşlemesi `relation`
kapalı listesinden (`RELATIONS`, `@shared/children:10`) label map ile; `anneanne/babaanne/dede/vasi/diger` anne-baba
bloklarına yazılmaz. Dipnot: "Bu form sistem verisiyle önceden doldurulmuştur; lütfen kontrol edip imzalayın." +
üretim tarihi + eğitim yılı + `EK1_SURUM`.

### 5.2 Öğrenci Bilgi Formu — ölçülü alt küme (E8)

**Öğrenci:** adı soyadı, doğum tarihi, cinsiyet, sınıf, kayıt tarihi, özel eğitim (Evet/Hayır), geliş-dönüş.
**Veliler:** her veli için ad soyad, yakınlık, meslek, telefon, e-posta, adres; yasal temsilci işareti.
**Kardeşler:** sistemdeki kardeşler (ad, doğum yılı); yoksa "Kayıtlı kardeş yok".
**Teslim almaya yetkili kişiler:** onaylı `child_contacts`.
**Sağlık beyanı (rıza kapılı):** kan grubu, alerjiler, sürekli hastalıklar, sürekli ilaç, diyet, acil durum notu,
özel durum. Rıza yoksa bölüm başlığı + tek satır dipnot (§3).
**Veli beyanı ve imza:** "Yukarıdaki bilgilerin doğru olduğunu beyan ederim" + ad soyad + tarih + imza.
Basılmayan: gelir, din, nüfus seri no, eğitim durumu, konut durumu, fotoğraf (fotoğraf `photo_consent`'e bağlı
ayrı bir iş; bu formda boş kutu da AÇILMAZ).

### 5.3 Öğrenci Kayıt Sözleşmesi — Yönetmelik EK-2 (RG-14/10/2023-32339) birebir (E13)

Metin kaynağı `2026-09-12-g46-mevzuat-ekleri.md` §EK-2 (etiket eşlemesi orada). Yapı, resmî ekin sırasıyla: **Başlık**
"OKUL ÖNCESİ VELİ SÖZLEŞME ÖRNEĞİ" (okul adı/logosu/kampüs şeridi üstte; MEB antedi YOK) · **Giriş cümlesi**
(`[OKUL_ADI]`, `[COCUK_ADI_SOYADI]`, `[VELI_ADI_SOYADI]` dolu) · **Madde 1** (`[IL]` = `organizations.city`, `[EGITIM_YILI]`
"2026/2027", `[AYLIK_KATKI_PAYI]` yalnız aylık planda; değilse noktalı boşluk) · madde 1'in hemen altında girintili
**"Ödeme planı"** tablosu (K-G46-3): plan adı/dönem/tutar, taksitler (vade · tutar · durum etiketi — `invoices.status`
label map), toplam; **elle alanlar** (indirim açıklaması, indirim tutarı, yemek ücreti, servis ücreti, ek not — yazdırma
anı formu, kaydedilmez; boş bırakılan satır basılmaz); plan ve fatura yoksa tek satır "Aidat planı tanımlı değil" ·
**Maddeler 2-19** birebir (kilitli, `SOZLESME_SURUM`) · **Okulun ek maddeleri** (`contract_terms` aktif sürümü; `icerik`
satır = madde; 20'den numaralanır; sürüm yoksa bölüm hiç basılmaz) · **Kapanış cümlesi** (`[MADDE_SAYISI]` = 19 + ek
madde sayısı, `[TARIH]` = üretim tarihi) · **İmza blokları** resmî etiketlerle: "Öğrenci Velisi — Adı Soyadı / İmzası"
(veli adı dolu, altında "T.C. Kimlik No" satırı — E4; boşsa satır basılmaz) · "Okul Müdürü — Adı Soyadı / İmzası" (ikisi
de boş; sistemde müdür alanı yok) · **Yıldızlı not** her çıktıda aynen. Dipnot: "Bu sözleşme ıslak imza ile geçerlidir."
+ `SOZLESME_SURUM` + özel hususlar sürümü (varsa) + üretim tarihi.

### 5.4 Ortak A4 kabuğu

`FormSayfasi` bileşeni: başlık şeridi (logo — okul logosu yoksa marka `Logo` (G13 kuralı) — okul adı, kampüs
etiketi, adres · telefon), belge başlığı, gövde, dipnot şeridi (üretim tarihi · şablon sürümü · "Islak imza
gerekir" · sayfa X/Y yalnız tarayıcı sayar — sayfa numarası BASILMAZ), imza blokları. Toplu baskıda her çocuk
kendi `FormSayfasi`'nda, `break-after-page`.

---

## 6. Yüzeyler

### 6.1 Çocuk detayı — Evraklar sekmesi (tekil, üç form)

`CocukEvrakKarti` (`features/documents/components/cocuk-evrak-karti.tsx`, çocuk detayı Evraklar sekmesi — E14)
kartlarında yalnız üç sistem türünde (`acil-durum-formu`, `ogrenci-bilgi-formu`, `veli-sozlesmesi`) `BelgeKarti`
`aksiyon` yuvasına "Formu hazırla" düğmesi (`canManage`; sözleşme kartında ayrıca `can('org.admin')`). Düğme
`KayitFormuModal`'ı o türle açar. `/documents` genişletilmiş satırı (`EvrakSatirDetay`) DEĞİŞMEZ — oradaki giriş
hücre menüsüdür (§6.2).

### 6.2 `/documents` — hücre menüsü (tekil)

`EvrakHucreMenu`'ye aynı üç türde "Formu hazırla" öğesi (menü kapanış kalıbı G59 C-2 ile aynı: modal
kapanınca menü kapanır). Sözleşme öğesi `org.admin` dışı rollerde GÖRÜNMEZ (disabled değil, hiç yok).

### 6.3 `/documents` — toplu baskı (EK-1, ÖBF)

`EvrakOzet` özet şeridine iki düğme: "Filtrelenenler için EK-1 yazdır (N)" · "Filtrelenenler için Öğrenci Bilgi
Formu yazdır (N)" — N = filtrelenmiş satır sayısı (toplu tebligat kalıbı, `SAYFA_BOYUTU`'ndan bağımsız).
N > 100 → düğme devre dışı + ipucu "En fazla 100 öğrenci; filtreyi daraltın". Tıklama: RPC (`child_ids` = filtrelenen
tümü) → `hidden print:block` alanında N `FormSayfasi` → `belgeAdiylaYazdir('Acil Durumlarda Başvuru Formu —
<okul>')` → `logCommunication('kayit_belgesi','yazdirildi', başlık, 'EK-1 · <sürüm>', N)`. Sözleşme toplu
YOK (K-G46-4). Toplu baskıda teslim işareti YOK (matris hücreleri bugünkü gibi tek tek).

### 6.4 `KayitFormuModal` — akış

1. Başlık: çocuk adı · üç tür sekmesi (yetkiye göre süzülür).
2. Gövde: A4 önizleme (`max-w-3xl`, `FormSayfasi`); sözleşmede sağda "Yazdırmadan önce" paneli — elle alanlar
   (`components/ui` Input; tutarlar `numeric` doğrulama, boş = basılmaz).
3. Alt şerit: **Yazdır** (primary; RPC verisi hazırsa) · **İmzalı kopya teslim alındı** (secondary; yalnız
   Yazdır sonrası etkin; `set_child_document({durum:'teslim_edildi', teslim_tarihi: bugün})`; başarıda toast +
   modal kapanır; `documentKeys` invalidate) · Kapat.
4. Yazdır: `belgeAdiylaYazdir(<form adı> — <çocuk adı>)` → `window.print` → `afterprint`'te log (`kayit_belgesi`,
   `yazdirildi`, 1 kişi) ve sözleşmede `log_pii_view` (E4; RPC verisi geldiği anda, yazdırma beklenmez).
5. Rıza dipnotu, aidat planı yok notu, boş özel hususlar "—" — hepsi önizlemede görünür.

### 6.5 Ayarlar > Kayıt > Evrak — "Sözleşme Özel Hususları" kartı

`routes/settings/kayit/evrak.tsx` sayfasına Belge Kataloğu'nun altına kart (`features/settings/components/
sozlesme-ozel-hususlar-karti.tsx`, çıpa `id="ayar-sozlesme-ozel-hususlar"`, `AYAR_DIZINI` kaydı; kalıp
`privacy/components/hukuki-metin-duzenleyici.tsx`): aktif sürüm (etiket, yayın tarihi,
metin önizleme) · "Yeni sürüm yayımla" (sürüm etiketi + metin; `save_contract_terms`) · sürüm geçmişi listesi
(salt-okunur). Yetki `org.settings` (owner/admin); başkasına kart hiç GÖRÜNMEZ.

### 6.6 Dört durum

Her yüzeyde yükleniyor (iskelet) / boş (plan yok, veli yok, rıza yok dipnotları) / hata (`mapDocumentsError`
kalıbı: `yetkisiz`, `bulunamadi`, ağ) / yetkisiz (sekme/öğe hiç görünmez; RPC `yetkisiz` → hata durumu).

---

## 7. Görsel tasarım (frontend-design)

**Fikir:** "Evrak Dosyası"nın (G45 §7) kâğıt yüzü. Ekranda modal bir dosya kapağı gibi açılır, içinde A4
sayfa durur; kâğıtta resmî form disiplini: tek serif aile (`font-serif`, official-letter ile aynı), belge başlığı
`text-title` büyük harf, alan etiketleri `text-caption text-natural-text-muted`, değerler `text-body` — boş
alanlar noktalı alt çizgi (`border-b border-dotted border-natural-border`), sistemden gelen değerler düz.
Numaralı bloklar yalnız sözleşme maddelerinde (gerçek bir dizi). Semantic tone yok; tek vurgu imza kutuları
(`border border-natural-border`, sabit yükseklik). Rıza/plan dipnotları `text-caption` italik değil, düz;
ünlem/emoji yok.

Kısıtlar: token dışı renk/ölçü yok; `dark:` yok — `print.css` zaten beyaz zemin/siyah metin zorlar; ekranda koyu
temada sayfa `bg-natural-surface-raised` üzerinde durur. Yeni `components/ui` bileşeni gerekmiyor (Dialog, Button,
Input, Label, Badge mevcut). `/dev/showcase`'e "Kayıt Formu Sayfası (G46)" bölümü eklenir (`routes/dev/showcase/kayit-formu-section.tsx` +
`SECTIONS` kaydı; `showcase.test.tsx` sayıyı diziden okur — A4 kabuk tek örnek, design-guard + showcase zorunluluğu).
Büyük harf başlıklar CSS `uppercase` ile — `toUpperCase()` YOK (`turkce-yerel-guard`).

Yazdırma: `[data-print-area]` yalnız form; modal çerçevesi, düğmeler, sidebar gizli (mevcut kurallar). Toplu
baskıda `break-after-page`; son sayfada `break-after-auto`.

---

## 8. Güvenlik ve KVKK

- Org izolasyonu: DEFINER RPC'de her sorgu `organization_id = v_org` + roster kesişimi (lokasyon + teacher daraltması);
  `bulunamadi` fail-closed (E9); `contract_terms` okuma RLS `org.settings`.
- Rol: sözleşme `org.admin`; EK-1/ÖBF `documents.manage`; ayar kartı `org.settings`. İzin matrisi DEĞİŞMEZ.
- AAL2: mevcut RESTRICTIVE policy'ler `children/guardians/child_health_profiles/consents/invoices` üzerinde zaten;
  `contract_terms` de alır (E5).
- Sağlık: E2 kapısı (yok/bayat → basılmaz; EF `saglikRizasiDurumu` ile birebir — doğrulandı).
- PII: TCKN yalnız sözleşme + `pii.viewed`; RPC çıktısı Sentry'ye yazılmaz (istemci redaksiyon kuralı mevcut).
- Sahte kurum ilişkilendirmesi yok: MEB antedi/kurum kodu basılmaz.
- Ölçülülük: E8; içerik saklanmaz (K-G46-5).
- Veri elle alanları (indirim vb.) yalnız bellek; kapatınca silinir.

---

## 9. Test ve kanıt

### 9.1 pgTAP (yeni dosya `108_g46_kayit_belgeleri.sql`; `plan(N)` güncel)

1. `contract_terms`: RLS açık; parent/teacher/accounting SELECT 0 satır; başka org 0 satır; `mfa_aal2_kapisi` +
   `destek_yazma_bekci` var (kör-tarama bekçileri yeşil); grant paritesi (`95_g40`).
2. `save_contract_terms`: teacher → `yetkisiz`; sürüm 41 karakter → `gecersiz_girdi`; aynı sürüm → `surum_mevcut`;
   owner başarı → satır + `yayinlandi_at`.
3. `get_registration_form_data`: parent → `yetkisiz`; teacher sözleşme → `yetkisiz`, teacher ÖBF (kendi sınıfı) →
   başarı ve **rıza varsa sağlık DOLU** (DEFINER — invoker'da boş kalırdı, E1 Rev. 1'in kanıtı); teacher başka sınıf →
   `bulunamadi`; başka org çocuğu → `bulunamadi`; abonelik yok → `abonelik_yok`; 101 id → `gecersiz_girdi`; **rıza
   yok → `saglik` null, `saglik_riza_durumu='yok'`** (kartın zorunlu negatifi); rıza iptal (`revoked_at` dolu) →
   `'yok'`; rıza var ama `text_version` ≠ aktif `legal_texts.surum` → `'bayat'` + null; okul metin yayımlamamış + rıza
   var → `'gecerli'`; TCKN EK-1/ÖBF çıktısında ANAHTAR YOK, sözleşmede var; `ucret` yalnız sözleşmede; fatura+plan yok →
   `ucret` null; aylık plan → `aylik` dolu, dönemlik → `aylik` null; taksit penceresi eğitim yılı; kardeş türetimi (ortak
   veli) doğru; `gelis_donus` servis/aile; `sozlesme_ozel_hususlar` en yeni sürüm.
4. `communication_logs` CHECK + `log_communication` RPC: `kayit_belgesi` kabul, bilinmeyen tür `gecersiz_girdi`.
5. `log_pii_view('guardian','national_id')`: owner/admin → `audit_log` satırı; teacher → `yetkisiz`; başka org veli →
   `yetkisiz`; `('guardian','phone')` → `gecersiz_girdi`.

### 9.2 vitest

- `registration-forms` api: RPC çağrı sözleşmesi, hata eşlemesi.
- Modal: dört durum; tür sekmeleri yetkiye göre; rıza dipnotu; plan yok notu; elle alan çıktıya iner, boş
  alan basılmaz; Yazdır → `window.print` spy + `belgeAdiylaYazdir` başlığı + log çağrısı (`kayit_belgesi`,1);
  sözleşmede `log_pii_view` çağrısı; teslim düğmesi Yazdır öncesi devre dışı, sonrası `set_child_document` ile
  `teslim_edildi`.
- Toplu: N sayfa, `break-after-page`, log N; N>100 düğme devre dışı; sözleşme toplu düğmesi YOK.
- Girişler: Evraklar sekmesi ve hücre menüsü yalnız üç türde; sözleşme öğesi teacher'da yok.
- Ayar kartı: yalnız org.settings; yeni sürüm formu; geçmiş listesi; `AYAR_DIZINI`'ne `ayar-sozlesme-ozel-hususlar`
  kaydı (`ayar-rotalari-bekci` (f) sayacı 39 → 40; çıpa `id="ayar-sozlesme-ozel-hususlar"` bileşen dosyasında).
- Mevzuat kopyası bekçisi: `SOZLESME_MADDELER.length === 19`, 16. madde metni `2026-09-12-g46-mevzuat-ekleri.md`
  ile aynı (ham okuma), `EK1_SURUM`/`SOZLESME_SURUM` dipnotta basılır.
- Bekçiler: design-guard, gömülü Türkçe metin (`UI_METIN`), ham `<button>`/`<input>` yok, `dark:` yok, migration
  `not in (select` yok, üçlü revoke.

### 9.3 El ile duman / Fable görsel turu

Playwright MCP, yerel yığın, `demo-mudur`: üç form açık/koyu 1280 + 375 önizleme; yazdırma önizlemesi
(`page.emulateMedia({media:'print'})`) ile A4 yerleşimi ve sayfa sonu; rıza yok senaryosu; toplu 3 çocuk. Ölçüm
sonuçları rapora.

---

## 10. Doküman güncellemeleri (planda görev)

`teknik-mimari.md` §7.2s (yeni: `contract_terms`, RPC'ler, log türü) · §7.4 RPC envanteri · §11.1 (çocuk detayı
Evraklar sekmesi, `/documents` hücre menüsü/özet şeridi, Ayarlar > Kayıt > Evrak kartı satırları) · §16 (kayıt
belgesi üretimi + sağlık rıza kapısı + TCKN log) · §19 karar satırı · CLAUDE.md damga notu (`20260912…`) ·
yol haritası Faz 4 4.6 · `docs/gorev-kartlari/G46-belge-uretimi.md` durum · kapanış raporu `docs/audit/60-…`
(numara plan aşamasında) · hafıza.

---

## 11. Riskler ve açık noktalar

| Risk | Karşılık |
|---|---|
| Mevzuat metni kopyasında sapma | Kaynak dosya `2026-09-12-g46-mevzuat-ekleri.md` (kullanıcı, 2026-09-12); kodda birebir kopya; vitest bekçisi (§9.2); hukukçu önerisi kalır |
| EK-2 resmî anaokulu diliyle (katkı payı, Tespit Komisyonu) özel kurumda basılır | Kullanıcı kararı 2026-09-12 (sözleşme kaynağı EK-2); dipnot sürüm etiketi kaynağı gösterir; hukukçu incelemesi önerisi |
| `relation` dışı yakınlık (vasi/dede) anne-baba bloğuna düşer | `RELATIONS` kapalı liste (`@shared/children:10`); yalnız `anne`/`baba` eşlenir, diğerleri üçüncü şahıs kuralına gider; test fikstüründe `anne` + `vasi` |
| Tarayıcı yazdırma farkları | Chrome/Edge birincil; `@page` + `break-after-page`; görsel tur print emülasyonu |
| Toplu 100 çocuk × ÖBF DOM boyutu | Yalnız yazdırma anında render (`hidden print:block` state kapısı); ölçüm görsel turda |
| `log_pii_view` dal eksikliği | Doğrulandı: YOK → migration (E15) |
| Rıza "bayat sürüm" kuralı | EF `saglikRizasiDurumu` ile birebir (E2'ye işlendi); pgTAP bayat negatifi |

---

## 12. Kapsam dışı ve devirler

| Konu | Neden dışarıda | Devir |
|---|---|---|
| **Sunucu PDF (pdf-lib EF) + veliye e-posta + `documents` deposuna kayıt** | K-G46-1: Resend ve Actions cron 🔒; e-imza hukuki kazanım değil | Ayrı kart "G46b" — aynı RPC'yi tüketir |
| Aidat indirim/ek ücret modeli | K-G46-3; yol haritası kuralı | Faz 8 aidat kartı |
| Basılan içeriğin anlık görüntüsü | K-G46-5 (KVKK minimizasyon) | Uyuşmazlık talebi gelirse ayrı spec |
| Okul düzeyinde şablon editörü | K-G46-2 | Yapılmayacaklar listesi adayı |
| e-İmza / uzaktan onay | MEB kaynağı yok | Mevzuat değişirse |
| Veli portalından formu indirme/görüntüleme | Veli yüzeyi salt-okunur evrak listesi (K-G45-2); PDF yok | G46b ile |
| Şoför belgelerinin üretimi | G21 kapsamı | — |
| Fotoğraflı ÖBF | `photo_consent` ayrı akış | İstek gelirse |
| Öğrenci Bilgi Formu'nun MEB tam alan seti | E8 ölçülülük | Yapılmayacaklar |

---

## 13. Sonraki adım

Kullanıcı bu spec'i inceler → `superpowers:writing-plans` ile `docs/superpowers/plans/2026-09-12-g46-belge-uretimi.md`:
**Dalga A** veri (migration'lar `20260912100000+`, RPC'ler, pgTAP 108) · **Dalga B** ayar kartı + api ·
**Dalga C** üç form + `FormSayfasi` + modal + çocuk detayı/hücre menüsü girişleri · **Dalga D** toplu baskı ·
**Dalga E** Fable görsel turu + docs. Her dalga `fable-opus-sonnet` ile; görev başına kabul ölçütü zorunlu.
Mevzuat metinleri hazır (`2026-09-12-g46-mevzuat-ekleri.md`) — Dalga C engeli KAPANDI.

> **Uygulama notu (2026-09-14):** plan yazıldı (`c6f0d8f8`, altı dalga A-F; buradaki beş dalgalı taslak
> plana geçerken A veri · B api/ayar kartı · C formlar · D modal/girişler · E toplu baskı · F tur/docs
> olarak bölündü, ayrıca E-2 artık turu). Kod dalgaları KAPANDI: `e61d0ed5` A · `4f4e26a1` B · `ff331341` C ·
> `b0888a82` D · `d35b4349` E · `3231b542` E-2. Kapanış raporu `docs/audit/60-kayit-belgeleri.md`.
