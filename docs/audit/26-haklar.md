# G26 — KVKK Bölüm 6: Veri Sahibi Hakları kapanış denetim raporu

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (Bölüm 5 kapanışının üstüne) · Kart:
`.superpowers/sdd/26-kvkk-haklar/task-6-brief.md` (oturum artefaktı; izlenen kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md`) · Kaynak denetim:
`docs/audit/08-kvkk-envanteri.md` §4 "Veri sahibi başvuru yolu **KISMEN**" + bulgu **#8**.

Commit zinciri: `9d00696` (plan, D1-D8 onaylı) → `9d391bd`+`0923300` (G1 erişim kısıtlama +
72#95 genişletme) → `d271734`+`4142121` (G2 talep akışı + derleme-cerrahi) → `a4a55f6` (G3
dışa aktarma) → `e557e2d` (G4 veli "Bilgilerim") → `a48791a` (G5 personel "Sistemdeki
Verilerim") → `1ec4366` (bu görev — Görev 5 incelemesinden iki mikro-düzeltme). Bu görev
**kod yazmaz** (mikro-düzeltmeler hariç, aşağıda ayrıca raporlanır) — kapanış raporunu ve
mimari eki yazar.

⚠ **Uyumluluk beyanı YOK.** Bu rapor "KVKK'ya uyumluyuz" demez; yalnız NE YAPILDIĞI + KANIT +
NE KALDIĞI'nı kaydeder.

---

## 0. Bu görevin kendi mikro-düzeltmeleri (Görev 5 incelemesinden, commit `1ec4366`)

Görev 5 incelemesinin sözlerini aynen taşıyan iki küçük düzeltme, rapor işine başlamadan
ÖNCE ayrı commit'te yapıldı:

1. **`supabase/migrations/20260821130000_g26_haklar_personel.sql` başlık yorumu** —
   eski metin "staff_members/staff_leaves'te zaten bir kampüs-bazlı SELECT daraltması YOK"
   diyordu; bu, `staff_members` için **YANLIŞTI**: `20260812110000_g20_lokasyon_rls.sql:337-350`
   iki politikaya (`staff_members_admin_select`/`staff_members_teacher_select`)
   `location_id in (select current_location_ids(...))` ekliyor (doğrulandı — dosya bizzat
   okundu). Gerçek sonuç kartın öngördüğü **BİLİNÇLİ GENİŞLEME**: çok kampüslü org'da
   kullanıcının kendi kampüsünde olmayan kendi satırı bu migration'ın eklediği "kendi satırı"
   dalıyla artık görünür. `staff_leaves`'e G20 hiç dokunmamıştı (aynı dosyada `staff_leaves`
   hiç geçmiyor, grep ile doğrulandı) — o kısım doğruydu, değişmedi. Yorum-only düzeltme,
   **davranış değişikliği YOK**.
2. **`apps/web/src/features/privacy/api.ts` `fetchSistemdekiVerilerim`** —
   `staff_leaves` sorgusu yalnız `.eq('staff_id', personelRow.id)` süzüyordu,
   `organization_id` süzgeci yoktu; dosyanın geri kalanındaki "çift kapı" konvansiyonuyla
   (`fetchChildConsents`, `fetchKvkkTalepleri` vb. — hepsi `organization_id` + ikincil alan)
   tutarsızdı. `.eq('organization_id', orgId)` eklendi (satır 607) — **davranışsal nötr**
   (`staff_id` zaten org-tekil, RLS de ayrıca `organization_id`'yi kontrol ediyor), yalnız
   konvansiyon tutarlılığı.

Kanıt: `git show 1ec4366 --stat` → 2 dosya, 13 ekleme / 5 çıkarma.

---

## 1. Kart 6. maddesinin dört şartı × kanıt

Kaynak: `docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md:47-52` ("6. VERİ SAHİBİ HAKLARI").

| Şart | Kanıt (dosya:satır) |
|---|---|
| "Kullanıcının kendi verisini görme ekranı" | **Veli:** `BilgilerimKarti` (`apps/web/src/features/parent-portal/components/bilgilerim-karti.tsx:38-83`, `/portal/parent`'a bağlı) + `fetchVeliKendiBilgileri` (`apps/web/src/features/parent-portal/api.ts:903-921`, `guardians` tablosu, `user_id`/`organization_id` çift filtresi). **Personel:** `SistemdekiVerilerimBolumu` (`apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx:34-130`) + `fetchSistemdekiVerilerim` (`apps/web/src/features/privacy/api.ts:580-630`), `/settings/profile`'a TÜM roller için bağlı (`apps/web/src/routes/settings/profile.tsx:21,189-194`). |
| "Veri dışa aktarma (taşınabilirlik) — makine okunabilir format" | `veriPaketiIndir` (`apps/web/src/features/parent-portal/api.ts:956-` devamı, JSON Blob) + fail-closed audit kapısı `logDataExport`→`log_data_export` DEFINER RPC'si (`supabase/migrations/20260821120000_g26_haklar_export.sql:57-101`) + indirme düğmesi (`kvkk-karti.tsx:330-332`). |
| "Düzeltme talebi akışı" | `create_kvkk_request(p_type='duzeltme', p_topic=...)` (`supabase/migrations/20260821110000_g26_haklar_talep.sql:77-152`) + `resolve_kvkk_request`'in **`duzeltme_yapilmamis`** doğrulama kapısı (aynı dosya, satır 225-260 — talep açıldıktan SONRA ilgili kaynaklarda gerçek güncelleme kanıtı arar) + UI formu (`kvkk-karti.tsx:364-375`, "Talep Türü" seçicisinde "Düzeltme" seçeneği). |
| "Silme talebi akışı — hukuki saklama yükümlülüğü olan veriler için silme yerine erişim kısıtlama" | `invoices.restricted_at`/`payments.restricted_at` + `invoices.child_id` FK'nin `on delete cascade`→`set null`'a çevrilmesi (`supabase/migrations/20260821100000_g26_haklar_kisitlama.sql:73-88`), iki RESTRICTIVE politika (`invoices_kisit_kapisi`/`payments_kisit_kapisi`, aynı dosya satır 294-310), `purge_departed_children()`'ın delete'ten ÖNCE damgalama adımları (satır 193-216), `mark_overdue_invoices()`'ın kısıtlı satırı atlaması (satır 337) + `resolve_kvkk_request`'in silme dalındaki `cocuk_silinmemis`/`veli_silinmemis` kapıları (`20260821110000_g26_haklar_talep.sql:193-223`). |

Dördü de repoda **gerçek kod** olarak doğrulandı (kartın gereksinimini kopyalamadan, dosyalar
bizzat açılıp okundu).

---

## 2. Kapanan G08 bulguları

Kaynak: `docs/audit/08-kvkk-envanteri.md`.

### #8 — "Veri paketi sağlık verisini içermiyor" → KAPANDI (G3)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:848` — "Veri paketi (taşınabilirlik) sağlık
  verisini içermiyor — `veriPaketiIndir` kod yorumunda açık TODO".
- **Şimdi:** `fetchVeliSaglikOzeti` (`apps/web/src/features/parent-portal/api.ts:794-804`,
  `get_child_health_summary` RPC'sini çağırır — rıza yoksa RPC'nin kendisi maskeli/boş özet
  döner) `veriPaketiIndir`'in `Promise.all`'ına `saglikOzeti` olarak dahil edildi (aynı dosya,
  satır 966-987 aralığındaki liste).
- **Kanıt:** `apps/web/src/features/parent-portal/api.ts:794-804,972`.

### §4.1 madde 5'in düzeltme ayağı → KAPANDI (G2)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:776` — "`resolve_kvkk_request` YALNIZ
  status/not günceller — gerçek silme (`soft_delete_child`) veya düzeltme işlemini hiç
  TETİKLEMEZ/BAĞLAMAZ". (Silme ayağı zaten Bölüm 5'te `cocuk_silinmemis` kapısıyla kapanmıştı
  — `docs/audit/26-saklama.md` §2; burada kapanan **düzeltme** ayağıdır.)
- **Şimdi:** `resolve_kvkk_request`'in `duzeltme` dalına **`duzeltme_yapilmamis`** doğrulama
  kapısı eklendi — otomatik düzeltme YAPILMAZ (insan kararı korunur), yalnız "gerçekten bir
  şey güncellendi mi" kanıtı zorunlu kılınır.
- **Kanıt:** `supabase/migrations/20260821110000_g26_haklar_talep.sql:225-260`; pgTAP R5-R9
  (`supabase/tests/database/73_g26_haklar.sql`, Görev 2 bölümü).

### `data.exported` ölü anahtar → KAPANDI (G3)

- **Önce:** `docs/audit/08-kvkk-envanteri.md:776` — "audit katalogda tanımlı `data.exported` /
  `data.deleted` eylem kodları kodda HİÇ KULLANILMIYOR (grep sıfır sonuç)". (`data.deleted`
  Bölüm 5'te kapanmıştı — `docs/audit/26-saklama.md` §7.2k; burada kapanan `data.exported`.)
- **Şimdi:** `log_data_export` RPC'sinin iki `insert into audit_log (..., 'data.exported', ...)`
  satırı — repodaki **İLK gerçek kullanım**.
- **Kanıt:** `supabase/migrations/20260821120000_g26_haklar_export.sql:93,97` (bu oturumda
  `rg` ile yeniden doğrulandı, bkz. §rg kapıları).

### §4 "Veri sahibi başvuru yolu KISMEN" satırının kalan yarısı

- **Önce (`docs/audit/08-kvkk-envanteri.md:761`):** "**KISMEN** — talep+işleme+dışa aktarma
  var; 'işlendi' işareti gerçek silmeyi tetiklemiyor/doğrulamıyor; veri paketi sağlık verisini
  içermiyor (TODO)".
- **Şimdi:** "İşlendi" işaretinin gerçek silmeyi DOĞRULAMASI Bölüm 5'te kapandı
  (`cocuk_silinmemis`); "veri paketi sağlık verisini içermiyor" bu görevde kapandı (yukarıdaki
  #8); AYRICA bu görev üç şeyi daha ekledi (kartta İSTENMEMİŞ ama G08'in "KISMEN" notunun
  ima ettiği boşluklar): velinin **kendi verisi** için talep açabilmesi (D6), talebe
  yapılandırılmış **konu** (D7) ve düzeltme talebinin de bir doğrulama kapısı alması (D2).
  Kalan gerçek boşluklar artık "kısmi uygulama" değil, **isimlendirilmiş devir maddeleri**:
  guardian idari silme YOLU yok (§7 madde 1), personel veri paketi indirme v1.1 (§7 madde 2).
  Hukuki metin (`legal/kvkk-basvuru.md`) hâlâ 🔒 hukukçu bekliyor — bu G08'in AYRI bir bulgusu
  (#2, aydınlatma metni), bu görevin kapsamı değil.
- Bu satır **uyumluluk beyanı DEĞİLDİR** — yalnız hangi kod yolunun var olduğunu, hangisinin
  hâlâ eksik olduğunu kaydeder.

---

## 3. Karar kayıtları

### D1-D8 (plan onayında kullanıcı tarafından onaylandı, 2026-08-17)

| # | Konu | Karar |
|---|---|---|
| D1 | Erişim kısıtlama modeli (`restricted_at` + FK `set null` + RESTRICTIVE owner kapısı) | EVET — G1 |
| D2 | Düzeltme doğrulama kapısı `duzeltme_yapilmamis` (otomatik düzeltme YOK) | EVET — G2 |
| D3 | Dışa aktarma audit'i **fail-closed** | EVET — G3 |
| D4 | Paket formatı JSON; Excel v1.1 rezervi korunur | EVET |
| D5 | Personel kendi-verisi ekranı (salt-okunur; indirme v1.1) | **DAHİL — KULLANICI KARARI** — G5 |
| D6 | Velinin KENDİ verisi için talep (`child_id` nullable; guardian silme YOLU açılmaz) | **DAHİL — KULLANICI KARARI** — G2 |
| D7 | Talep formuna yapılandırılmış "konu" (kapalı liste 4 değer, opsiyonel) | **DAHİL — KULLANICI KARARI** — G2 |
| D8 | Kapsam-dışı beyanları (`medication_logs` 🔒 hukukçu · MFA asimetrisi K5 dokunulmaz · `purge_queue` EF ayrı görev · `audit_log` retention → Bölüm 7) | EVET — karar kaydı |

### Uygulama sırasında doğan EK karar kayıtları (K1-K7, dosya:satır kanıtıyla)

| # | Karar | Kanıt |
|---|---|---|
| K1 | `payments` kısıt kapısı KENDİ `restricted_at` kolonuna bakar; `invoices`'a alt-sorgu YAZILMADI (RLS alt-sorgusu çağıranın yetkisiyle koşar → kısıtlı fatura gizliyken `not exists` yanlışlıkla `true` döner, tahsilat sızardı). | `supabase/migrations/20260821100000_g26_haklar_kisitlama.sql:26-35,302-310` |
| K2 | Mali toplam asimetrisi **İSTENEN**: `get_finance_summary` SECURITY DEFINER olduğu için kısıtlı satırları toplamda TUTAR; satır listesi yalnız owner'a (`org.privacy`) açık. | `supabase/migrations/20260821100000_g26_haklar_kisitlama.sql:41-44` (NE YAPMADIĞI bloğu) + `supabase/migrations/20260812170000_g20_kampus_kirilim.sql:112-121` (`security definer` doğrulandı) |
| K3 | Mükerrer talep kilidi cross-guardian'dan **per-guardian**'a gevşedi (her veri sahibi kendi başvurusunu açabilir) + `is not distinct from` ile üç-değerli NULL tuzağı kapatıldı. | `supabase/migrations/20260821110000_g26_haklar_talep.sql:118-138` |
| K4 | `resolve_kvkk_request` audit diff'inden **yalnız serbest metin** (`resolution_note`) çıkarıldı; `child_id` (UUID, adli izlenebilirlik) diff'te KALDI. | `supabase/migrations/20260821110000_g26_haklar_talep.sql:269-276` |
| K5 | `log_data_export` **oran sınırsız** (`rate_limit_hit` yalnız `service_role`'e açık, istemci-DEFINER emsali repoda yok). `export:{org_id}` kovası v1.1 rezervi. | `supabase/migrations/20260821120000_g26_haklar_export.sql:31-35` + `supabase/migrations/20260803150000_rate_limit_fn.sql:41-42` (grant doğrulandı) |
| K6 | Personelin kendi satırı **lokasyon (kampüs) kapısından muaf** — `staff_members` tarafında bu BİLİNÇLİ bir GENİŞLEME (G20'nin kampüs daraltmasını bypass eder), `staff_leaves` tarafında G20 hiç dokunmadığından davranış değişmedi. | `supabase/migrations/20260821130000_g26_haklar_personel.sql:54-71` (bu görevin mikro-düzeltmesiyle yorum düzeltildi, §0) + `supabase/migrations/20260812110000_g20_lokasyon_rls.sql:337-350` |
| K7 | pgTAP'te `now()` transaction boyunca SABİT olduğundan, YENİ `duzeltme_yapilmamis` kapısı mevcut R5 senaryosunu kırıyordu; `72_g26_saklama.sql`'e (Bölüm 5'in dosyası) iki satırlık cerrahi düzeltme yapıldı — yeni assert DEĞİL, mevcut testin yeni kapıyla uyumlu kalması. | `supabase/tests/database/72_g26_saklama.sql:636-643` (yorum + `created_at` geçmişe alma) ve `:713` (tetikleyici `update`) |

K1/K3/K4/K5 kararları görev kartının kendi metninde de vardı (Görev 1-3 kartları); K2/K6/K7
Opus keşif-teyidi ve pgTAP çalıştırmalarından doğdu (görev raporlarının özeti). Hepsi bu
oturumda dosya bizzat açılarak yeniden doğrulandı.

---

## 4. `teknik-mimari.md` eki

`### 7.2l G26 Bölüm 6 — Veri sahibi hakları` başlığı `### 7.2k`'nın SONU ile `### 7.3`'ün
ARASINA eklendi — `grep -n '^### 7.3' teknik-mimari.md` ile GÜNCEL satır (2199, eklemeden
önce 2090'dı — kendi eklemem araya girdiği için kaydı) bu oturumda yeniden bulundu, körlemesine
eski satır numarasına güvenilmedi. İçerik `7.2k`'nin ton/uzunluk ölçüsünde: erişim kısıtlama
modeli (K1/K2 gerekçeleriyle) + talep akışı (child_id null semantiği, topic, iki doğrulama
kapısı, K3/K4) + dışa aktarma (kapı sırası, fail-closed, kapsam, K5) + kendi-veri yüzeyleri
(veli Bilgilerim + personel Sistemdeki Verilerim, K6) + sınırlar (K7 dahil) + pgTAP kanıtı.

Ayrıca:
- `§7.2c` audit kataloğunun kapalı listesine **`kvkk_request.created`** eklendi + REVİZYON
  2026-08-17 notu — `data.exported`'ın artık gerçekten kullanıldığını da belgeledi (G08'in
  "ölü anahtar" bulgusunun kapanışı).
- `kvkk_requests` `create table` bloğunun (§7.2c, Hafta-17 orijinali) ARTIK BASELINE
  olduğunu belirten kısa not eklendi (`consents`in §7.2j'de aldığı AYNI kalıp) — güncel şema
  (child_id nullable + topic) §7.2l'de.
- `§16`'daki "Veli talebiyle silme + okulun tüm verisini dışa aktarma" cümlesinin yanına
  **"KISMEN UYGULANDI — §7.2l"** notu düşüldü (Excel + personel-dahil tüm-org export v1.1'e
  kalıyor) — cümlenin kendisi yeniden yazılmadı.

---

## 5. `messages.ts:173-174` vaadi × DB davranışı tutarlılığı

`apps/web/src/features/parent-portal/messages.ts:173-174`'teki metin ("Silme talebi, yasal
olarak saklanması zorunlu mali kayıtları (makbuzlar) kapsamaz.") artık DB davranışıyla
**tutarlıdır**:

> ⚠ Not: bu satır Görev 1'in migration yorumunda "`messages.ts:142`" olarak referanslanmıştı
> — o satır numarası Görev 1 anında DOĞRUYDU; sonraki görevler (özellikle G2'nin "Kimin
> için"/"Konu" metinleri) dosyayı büyüttüğü için satır kaymış (26-saklama.md'nin §16
> satır-atfı notuyla AYNI ders). Bu raporda GÜNCEL satır (173-174) kullanıldı, dosya bizzat
> açılıp doğrulandı.

Kanıt zinciri:
1. `invoices.child_id` FK'si artık `on delete set null` (`20260821100000_g26_haklar_kisitlama.sql:75-76`)
   — imha sırasında fatura satırı SİLİNMEZ, yalnız çocukla bağı kopar.
2. `restricted_at` damgası imha anında basılır (`purge_departed_children`, aynı dosya
   satır 202-216).
3. RESTRICTIVE `invoices_kisit_kapisi`/`payments_kisit_kapisi` kısıtlı satırı yalnız
   `org.privacy` yetkisine (owner) açar (aynı dosya satır 294-310).
4. pgTAP kanıtı: `supabase/tests/database/73_g26_haklar.sql` Görev 1 bölümü (A-E kısımları,
   45 assert) — fatura SİLİNMEDİĞİNİ, `restricted_at` damgasının basıldığını, RESTRICTIVE
   kapının owner-dışı roller için satırı gizlediğini ayrı ayrı doğrular.

---

## 6. 🔒 Kullanıcı adımları

- **Hukukçu (MAIN ön koşulu):** `legal/kvkk-basvuru.md` metni · kısıtlama kapsamının
  (yalnız mali kayıt) teyidi · **`medication_logs` sorusu** (D8).
- **Canlı duman turu** (madde madde, tıklanacak yol + beklenen sonuç):
  1. veli portalinden paket indir → `audit_log`'da `data.exported` satırı
  2. audit yazımı engellenirse dosya İNMEZ (fail-closed)
  3. kısıtlanmış faturanın accounting/admin'de görünmediği, owner'da göründüğü
  4. `duzeltme` talebi düzeltme yapılmadan "işlendi" yapılamıyor
  5. veli **kendi** hakkında talep açabiliyor + konu seçebiliyor
  6. veli portalinde **Bilgilerim** kartı
  7. `/settings/profile` → **Sistemdeki Verilerim**
  8. Aynı okulda hem personel hem veli olan kullanıcıyla portal → Bilgilerim kartı + veri
     paketi indirme (dalın en ciddi düzeltmesinin — `fetchVeliKendiBilgileri`'nin `user_id`
     süzgeci — tek gerçek-dünya kanıtı; unit katmanında yapısal olarak kanıtlanamaz).
  9. Rızasız çocukta paket sağlık bölümü davranışı (`get_child_health_summary` rıza-yok
     dalı pakete olduğu gibi taşınır — dönüş gözle teyit).
  10. Muhasebe ekranı + finans özeti karşılaştırması (kısıtlı fatura: DEFINER özet TUTAR,
      satır listesi tutmaz — K2 teyidi).
- **Push/PR kararı kullanıcıda** (aşama içinde yalnız yerel commit — CLAUDE.md).

Toplam: 1 hukukçu maddesi (3 alt-şart) + 10 duman adımı + 1 push kararı.

---

## 7. Devir / açık maddeler

1. **`guardians` idari silme yolu** — `deleted_at` kolonu var, dolduran YOL YOK (bu oturumda
   `grep -rn "guardians.*deleted_at\s*=\s*now\|set deleted_at" supabase/migrations` ile
   yeniden doğrulandı: SIFIR sonuç). G2 yalnız kapıyı (`veli_silinmemis`) kurdu — bugün bu
   kapı **her zaman** reddeder. Ayrı görev.
2. **Personel veri paketi indirme** — v1.1 (D5'in ikinci yarısı).
3. **`export:{org_id}` oran sınırı kovası** — v1.1 Excel/EF yolu için rezerve (K5).
4. **`fetchMessages` 100-satır limiti** — UI'da duruyor; paket kendi limitsiz yolunu kullanıyor.
5. **`audit_log` retention** → Bölüm 7.
6. **`purge_queue` işleyen EF** → Bölüm 5 devri, ayrı görev.
7. **MFA asimetrisi K5** (aal1 veli `consents` okuyamaz) — G25'ten beri açık, dokunulmadı.
8. **`docs/audit/26-saklama.md` §6'nın gözden geçirmesi** (11 madde, tek tek):
   - Madde 1 (`purge_queue` işleyen EF) — SÜRÜYOR (yukarıdaki madde 6 ile aynı).
   - Madde 2 (`audit_log` saklama süresi → Bölüm 7) — SÜRÜYOR (yukarıdaki madde 5 ile aynı).
   - Madde 3 (`lottery_snapshots.payload` PII'si → v1.1) — SÜRÜYOR, dokunulmadı.
   - Madde 4 (`applications.child_id set null`, `enrolled` başvurular süresiz kalır) —
     SÜRÜYOR, D7 gereği bu görevde de dokunulmadı.
   - **Madde 5 (`resolve_kvkk_request` audit diff'i serbest metin taşıyordu) → KAPANDI**
     (bu görev, K4 — `resolution_note` diff'ten çıkarıldı, `20260821110000_g26_haklar_talep.sql:269-276`).
   - Madde 6 (`§7.2c` katalog senkron borcu) — KISMEN İLERLEDİ: bu görev yalnız
     `kvkk_request.created`'ı ekledi (§4); `driver.*`/`child_guardian.court_document_updated`/
     `bulletin.*`/`attendance_alert.*`/`member.2fa_*` senkron borcu SÜRÜYOR — ayrı
     dokümantasyon-senkron görevi gerekiyor.
   - Madde 7 (`purge_queue.organization_id` cascade) — SÜRÜYOR, düşük öncelik.
   - Madde 8 (prefill effect'inde dirty-guard yok) — SÜRÜYOR, ilgisiz.
   - Madde 9 (`retention_months` NULL iken sayaçlar yapısal 0) — SÜRÜYOR, ilgisiz.
   - Madde 10 (`children.status` CHECK kısıtı yok) — SÜRÜYOR, ilgisiz.
   - Madde 11 (eşik ifadesi iki dosyada kopyalanmış, sınır testi yok) — SÜRÜYOR, ilgisiz.
9. **Çok-kampüslü kendi-satır muafiyeti (K6) pgTAP'te kanıtsız** — `73_g26_haklar.sql`
   fikstürü tek kampüslü; ikinci bir kampüs fikstürü + "başka kampüsteki kendi satırım
   görünüyor mu" pozitif assert'i sertleştirme önerisi.
10. **`occupation`/`national_id` (TCKN) veli Bilgilerim'de yok** — `guardians` kolon-grant'ı
    kapsamıyor (§4.2 D3); dar-RPC yolu (`reveal_driver_national_id` kalıbı) v1.1.
11. **`__vite__mapDeps` yapısal bütçe tüketicisi** — entry'deki chunk-bağımlılık defteri her
    yeni lazy-chunk'lar-arası bağımlılıkta büyür, ürün kodundan bağımsız; yeni taban
    **259.42/260 KB (marj 0.58)**, önceki görev kartlarındaki `≤259.36` eşiği artık **bayat**.
12. **(kozmetik)** `personelKaydi.startedAt` TS alan adı yanıltıcı — veri aslında
    `staff_members.created_at` (UI etiketi "Kayıt Tarihi" DOĞRU, yalnız alan adı yanlış
    izlenim veriyor); ileride `kayitTarihi` olarak yeniden adlandırma önerilir.

---

## §Doğrulama — komutlar + GERÇEK çıktılar

Scratchpad kopyası yöntemi (Hyper-V port sorunu) — Görev 1-5/Bölüm 5 ile AYNI yöntem, bu
oturumda BİZZAT koşuldu:
`C:\Users\omrko\AppData\Local\Temp\claude\e--Proje-Kay-t\28dd64af-ea94-40c2-a5e2-ac1b19db423e\scratchpad\g26b6\`
— `project_id = "anaokulu_g26b6_scratch"`, portlar 55xxx (55321/55322/55320/55329/55323/
55324/55327/55383 — `inspector_port` dahil). `emails/` dizini de kopyalandı (config.toml'un
`content_path` referansları için gerekliydi — ilk `supabase start` bu eksiklikle
`LegacyStartInvalidConfigError` verdi, kopyalanınca düzeldi). Depodaki
`supabase/config.toml`'a **dokunulmadı** (`git status --short supabase/config.toml` boş
doğrulandı). Koşu sonrası `npx supabase stop --no-backup` + scratchpad kopyası (`g26b6/`
dizini, `emails/` dahil) tamamen silindi.

### `npx supabase start` (tüm migrationlar temiz uygulandı)

Son migration `20260821130000_g26_haklar_personel.sql` dahil TÜM migration'lar
"Applying migration …" ile hatasız geçti, `Seeding data from supabase/seed.sql...` sonrası
bağlantı JSON'u döndü.

### `npx supabase db reset`

```
Applying migration 20260821100000_g26_haklar_kisitlama.sql...
Applying migration 20260821110000_g26_haklar_talep.sql...
Applying migration 20260821120000_g26_haklar_export.sql...
Applying migration 20260821130000_g26_haklar_personel.sql...
Seeding data from supabase/seed.sql...
Restarting containers...
Finished supabase db reset on branch main.
{"target":"local","version":"","message":"Reset local database."}
```

### `npx supabase test db`

```
.../72_g26_saklama.sql ...................... ok
.../73_g26_haklar.sql ........................ ok
.../veli_portali.sql ................................. ok
All tests successful.
Files=73, Tests=3261,  6 wallclock secs ( 0.27 usr  0.11 sys +  0.52 cusr  0.31 csys =  1.21 CPU)
Result: PASS
```

**Files=73** (Bölüm 5 tabanı 72 + bu görevin YENİ dosyası `73_g26_haklar.sql`).
**Tests=3261** — Bölüm 5 kapanış tabanı **3147** + bu görevin `plan(114)`'ü (yeni dosya,
tamamı ek) = **3261**, birebir örtüşüyor.

**Fark analizi (görev başına assert sayısı, `73_g26_haklar.sql` içinde satır aralığı
grep'iyle bu oturumda ölçüldü):**

| Görev | Konu | Assert sayısı |
|---|---|---|
| Görev 1 | Erişim kısıtlama (A-E bölümleri) | 45 |
| Görev 2 | Talep akışı (F-H bölümleri) | 45 |
| Görev 3 | Dışa aktarma audit'i | 11 |
| Görev 5 | Personel kendi-verisi RLS'i | 13 |
| Görev 4 | Veli "Bilgilerim" (UI-only) | 0 (pgTAP eklemedi — vitest'e yansır) |
| **Toplam** | | **114** (`select plan(114)` ile birebir) |

`72_g26_saklama.sql` (Bölüm 5'in dosyası) K7 gereği 2 satır değişti (R5 fikstürü) ama
`plan(181)` SABİT kaldı — yeni assert değil, mevcut testin `duzeltme_yapilmamis` kapısıyla
uyumlu kalması.

### `cd apps/web && npm run test`

```
 Test Files  188 passed (188)
      Tests  3299 passed (3299)
   Duration  52.60s
```

Taban (Bölüm 5 kapanışı) **188 dosya / 3266 test** — bu görev hiçbir yeni test dosyası
açmadı, 5 mevcut dosyayı genişletti (Bölüm 5 kapanış commit'i `2856cc4`'e göre bu oturumda
ölçülen `it(`/`test(` artışı):

| Dosya | Artış |
|---|---|
| `apps/web/tests/features/parent-portal-api.test.ts` | +9 |
| `apps/web/tests/features/privacy-api.test.ts` | +0 |
| `apps/web/tests/routes/parent-portal.test.tsx` | +13 |
| `apps/web/tests/routes/settings-privacy.test.tsx` | +5 |
| `apps/web/tests/routes/settings-profile.test.tsx` | +6 |
| **Toplam** | **+33** |

3266 + 33 = **3299**, birebir örtüşüyor.

### `npm run build`

```
✓ built in 615ms
```

Sıfır TypeScript hatası. Bilinen büyük-chunk uyarısı (`exceljs.min`/`analytics`/`index`) bu
görevin ürettiği bir hata DEĞİL, önceki görevlerden devreden borç (26-saklama.md §Doğrulama'da
da aynı not var).

### `npm run check:bundle`

```
  Toplam (ilk yükleme) : 259.42 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.42 KB) bütçe içinde (<= 260.00 KB).
```

Taban (Bölüm 5 kapanışı) **259.36 KB / boşluk 0.64 KB** → bu oturumda BİZZAT ölçülen
**259.42 KB / boşluk 0.58 KB** (fark +0.06 KB — Bölüm 6'nın BEŞ görevinin toplam etkisi, bu
görevin kendi mikro-düzeltmeleri dahil, ölçüm gürültüsü seviyesinde bir değişiklik). Yeni
kartların ikisi de (`BilgilerimKarti`, `SistemdekiVerilerimBolumu`) route-seviyesi `lazy()`
ile bağlanan sayfaların (`/portal/parent`, `/settings/profile`) İÇİNDE render edilir
(`apps/web/src/routes/router.tsx:55,93` — ikisi de `lazy(() => import(...))`), giriş
chunk'ında DEĞİL. Giriş chunk listesi (`check:bundle` çıktısı — `index`/`hooks`/`supabase`/
`createLucideIcon`/`useQuery`/`components`/vb.) bu görevden önceki isim kümesiyle AYNI —
`privacy`/`parent`/`kvkk`/`bilgilerim`/`sistemdeki` string'i geçmiyor; gerçek sızıntı
olmadığının kanıtı budur (26-saklama.md §Doğrulama'daki AYNI teknik).

### `rg` kapıları

```
$ rg -n "data\.exported" supabase/migrations packages/shared/src/audit-actions.ts
supabase/migrations/20260821120000_g26_haklar_export.sql:5,38   (yorum)
supabase/migrations/20260821120000_g26_haklar_export.sql:93,97  (GERÇEK insert into audit_log)
packages/shared/src/audit-actions.ts:51                          (katalog)
```

`data.exported`'in **artık migration'da gerçekten kullanıldığı** doğrulandı (G08'in "grep
sıfır sonuç" ölü-anahtar bulgusu kapandı — §2).

```
$ rg -n "kvkk_request\.created" supabase/migrations packages/shared/src/audit-actions.ts teknik-mimari.md
supabase/migrations/20260821110000_g26_haklar_talep.sql:147  (insert into audit_log)
packages/shared/src/audit-actions.ts:73                       (katalog)
teknik-mimari.md                                               (bu görevde §7.2c'ye eklendi)
```

Katalog + kod + mimari doküman senkron (§4'te uygulandı).

```
$ grep -n "resolution_note" supabase/migrations/20260821110000_g26_haklar_talep.sql
6,166,189,264   (imza/kapı/UPDATE — tabloda saklanmaya devam eder)
269             (yorum: "resolution_note (SERBEST METİN) ÇIKARILDI")
```

Audit **diff**'in `jsonb_build_object` çağrısında (satır 274-276) `resolution_note` HİÇ
GEÇMİYOR — yalnız `status`/`request_type`/`topic`/`child_id`. K4 doğrulandı.

```
$ rg -n "restricted_at" supabase/migrations/20260821100000_g26_haklar_kisitlama.sql
87,88   (iki alter table add column — invoices + payments)
337     (mark_overdue_invoices'ın WHERE'i — "and restricted_at is null")
+ RESTRICTIVE politikalar (294-310) ve purge_departed_children damgalama (202-216)
```

`restricted_at` üç yerde doğrulandı: `invoices` kolonu + `payments` kolonu +
`mark_overdue_invoices`'ın kısıtlı satırı atlaması.

```
$ dark: / ham hex / MaskeliDeger — 6 yeni/değişen UI dosyasında
grep -n "dark:" bilgilerim-karti.tsx kvkk-karti.tsx sistemdeki-verilerim.tsx parent.tsx privacy.tsx profile.tsx
  → 0 eşleşme
grep -nE "#[0-9a-fA-F]{3,8}\b" (aynı 6 dosya)
  → 0 eşleşme
grep -n "MaskeliDeger" (aynı 6 dosya)
  → yalnız İKİ yorum satırı ("MaskeliDeger KULLANILMAZ" — bilgilerim-karti.tsx:31,
    sistemdeki-verilerim.tsx:20), gerçek kullanım (import/JSX) YOK
```

Üçü de temiz. Değişen 6 dosya `git diff --stat 942e09e..HEAD -- 'apps/web/src/**/*.tsx'`
ile bu oturumda listelendi: `bilgilerim-karti.tsx`, `kvkk-karti.tsx`,
`sistemdeki-verilerim.tsx`, `routes/portal/parent.tsx`, `routes/settings/privacy.tsx`,
`routes/settings/profile.tsx`.

---

## Self-review

- **Ölçülmeden hiçbir sayı yazılmadı** — bu rapordaki HER pgTAP/vitest/build/bundle rakamı bu
  oturumda scratchpad kopyasında/`apps/web`'de bizzat koşuldu; kart/önceki rapor/hafızadan
  KOPYALANMADI (kartın verdiği "Bölüm 5 kapanış tabanı" satırları yalnız KARŞILAŞTIRMA için
  kullanıldı, sonuç satırları değil).
- **K1-K7 iddiaları tek tek dosya:satır okunarak doğrulandı** — özellikle K2 (`get_finance_summary`
  DEFINER mi) ve K6 (G20'nin `staff_members`'a gerçekten dokunup dokunmadığı) migration
  dosyaları bizzat açılarak teyit edildi, hiçbiri kart/hafıza metninden kopyalanmadı.
- **§0'daki iki mikro-düzeltme davranış-nötr olduğu doğrulandı** — yorum-only değişiklik +
  `.eq()` eklemesi (RLS zaten aynı kolonu kontrol ediyor, `staff_id` zaten org-tekil) — pgTAP
  Files=73/Tests=3261 sonucunun DEĞİŞMEMİŞ olması (Bölüm 5+6'nın beklenen toplamıyla birebir)
  bu nötrlüğün dolaylı kanıtı.
- **Uyumluluk beyanı yazılmadı** — rapor yalnız ne yapıldığını ve neyin açık kaldığını anlatır
  (kart §4 madde 3 yasağı).
- **Kod dosyalarına** (§0'daki iki mikro-düzeltme dışında) **dokunulmadı** — yalnız bu rapor
  (`docs/audit/26-haklar.md`, YENİ) ve `teknik-mimari.md` (§7.2l eki + §7.2c/§16 notları)
  değişti.
- **26-saklama.md §6'nın 11 maddesi tek tek gözden geçirildi** (§7 madde 8) — 1 madde
  (resolve_kvkk_request serbest metin) KAPANDI, 1 madde (§7.2c senkron borcu) KISMEN
  İLERLEDİ, geri kalan 9 madde SÜRÜYOR (bu görevin kapsamı dışında, dokunulmadı).

---

## Kapsam dışı bulgular

Bu görev sırasında fark edilen ama **DÜZELTİLMEYEN** (kart kapsamı dışı) yeni bir bulgu YOK —
§7 (Devir) listesindeki maddelerin ötesinde bir şey tespit edilmedi. §0'daki iki mikro-düzeltme
kartın kendisinde açıkça istenmişti (Görev 5 incelemesinin sözleri), bu yüzden "kapsam dışı
bulgu" değil, görevin kendi işidir.

---

## Değişen dosyalar (özet)

| Dosya | İşlem |
|---|---|
| `supabase/migrations/20260821130000_g26_haklar_personel.sql` | mikro-düzeltme (yorum-only, §0 madde 1) |
| `apps/web/src/features/privacy/api.ts` | mikro-düzeltme (`.eq('organization_id', ...)` eklendi, §0 madde 2) |
| `docs/audit/26-haklar.md` | YENİ (bu rapor) |
| `teknik-mimari.md` | §7.2l eki (`### 7.3`'ten önce) + §7.2c'ye `kvkk_request.created` katalog satırı + REVİZYON notu + `kvkk_requests` baseline notu + §16'ya "KISMEN UYGULANDI — §7.2l" notu |

---

## Kapanış kontrol listesi

- [x] `db reset` + pgTAP tam (73 dosya) — GERÇEK çıktı raporda (§Doğrulama, Files=73/Tests=3261/PASS)
- [x] `npm run test` tam + `npm run build` + `npm run check:bundle` — sayılar raporda (188/3299 · build 615ms · 259.42/260.00 KB)
- [x] `rg` kapıları geçti (§rg bölümü — 5/5 kapı temiz)
- [x] `git status` temiz (scratchpad kopyası silindi, `supabase/config.toml` değişmedi — bu oturumda doğrulandı)
- [ ] Rapor kullanıcıya sunuldu → **ONAY BEKLE**, Bölüm 7'ye (erişim log'u ekranı) **GEÇME**

*Rapor: G26 Bölüm 6 (Veri Sahibi Hakları) kapanış kartı Görev 6 · Uygulayan: Sonnet (üç
katmanlı protokol) · Kanıt biçimi: dosya:satır + gerçek komut çıktısı — her sayı bu oturumda
bizzat ölçüldü, hiçbiri kart/plandan/hafızadan kopyalanmadı. **Rapor kullanıcıya sunuldu →
ONAY BEKLE, Bölüm 7'ye (erişim log'u ekranı) GEÇME.***
