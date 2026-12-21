# 57 · KVKK ve Güvenlik Teknik Borcu — Kapanış Raporu (G57)

**Tarih:** 2026-09-09 · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Plan:** `docs/superpowers/plans/2026-09-09-g57-kvkk-guvenlik-borcu.md` ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 2 ·
**Yöntem:** `fable-opus-sonnet` × 7 koşu (Dalga A, B, B-düzeltme, C, D, D-düzeltme, kapanış-bekçi);
her koşu Opus denetiminden kanıt yeniden üretimiyle geçti (Dalga C'de 1 düzeltme turu, diğerleri
tur 0). Toplam alt-ajan maliyeti ≈ 4,4 M token / 33 ajan / ~2,6 saat duvar saati.

## §1 Kapsam ve kararlar

Yol haritası Faz 2'nin 11 maddesi (2.1–2.12; 2.10 daha önce bayat düşmüştü). Kullanıcı 2026-09-09'da
planı ve dört kararı onayladı:

- **D1** `purge-storage` tetikleyicisi yalnız yönetici düğmesi (KVKK ayarları). `pg_net` yasağı
  (`20260816110000:61-66`) nedeniyle cron→EF köprüsü KURULMADI; GitHub Actions `schedule` ile günlük
  çağrı 🔒 ayrı kullanıcı kararı (Actions kotası + `SUPABASE_SERVICE_ROLE_KEY` gizli anahtarı gerekir).
- **D2** `NOT IN` borcu yalnız `log_data_export` (denetimin işaretlediği tek fonksiyon; iki dosyadaki
  tanım aynı gövdeydi) + YENİ migration'lar için kalıcı vitest bekçisi. Depodaki 124 diğer
  `not in (select current_*_ids())` kullanımı NULL üretmeyen yardımcılara karşıdır, bugün zararsızdır;
  toptan çevirme ayrı refaktör kartıdır (§7).
- **D3** K5 asimetrisi OKUMAYI AÇARAK değil YAZMAYI KAPATARAK giderildi: `set_own_consent`'e
  `ef_rol_baglami` kalıbındaki "faktörsüz muaf" aal2 kapısı eklendi. Uygulama katmanı (`MfaChallengeGate`)
  faktörlü kullanıcıyı zaten aal2'ye zorluyordu; DB simetrisi eksikti.
- **D4** Veli silme düğmesi `/children/:id` sekmesinde değil, KVKK ayarları "Veli Talepleri"
  listesinde `silme` + çocuksuz talep satırındadır (bağ kaldırma zaten çocuk formunda vardı; eksik
  olan BAĞSIZ veli KAYDINI silmekti).

Uygulama sırasında alınan ek kararlar:

- **K-G57-1** Yol haritası 2.9 (`children.status` CHECK) **BAYAT** çıktı: kısıt `children_status_check`
  aynı kümeyle `20260803100000_saglamlastirma.sql:42-47` içinde 2026-08-03'ten beri var (G26 saklama
  §6 #10 kaydı eskiymiş). No-op migration commit'e ALINMADI; `104_g57_sql_borc_a.sql` assert'leri
  (has_check + 23514 negatif + 4 pozitif) mevcut kısıtın regresyon bekçisi olarak kaldı.
- **K-G57-2** NULL-org `audit_log` imhası için `purge_audit_log_null_org(p_months int)` YENİ
  fonksiyon (yalnız `service_role`), **ZAMANLANMADI** (varsayılan KAPALI). U1 hukukçu süresi gelince tek
  satırlık `cron.schedule('purge-audit-log-null-org', …, $$select public.purge_audit_log_null_org(<ay>)$$)`
  migration'ı yeter. Mevcut `purge_audit_log()` ve cron'u değişmedi.
- **K-G57-3** İdempotent `finalize` kontrolü (org+`storage_path` `maybeSingle()`) kimlik/imza/rol/
  sahiplik/abonelik kapılarından SONRA, nesneyi SİLEN ya da ölçen kapılardan (nesne-var-mı, boyut,
  magic-byte, rıza/beyan) ÖNCE gelir. İlk sürüm rıza kapısından sonraydı; "satır var + rıza sonradan
  geri çekilmiş" halinde canlı nesne yine siliniyordu (Opus bulgusu, düzeltme commit'i `e791ce3f`).
- **K-G57-4** `soft_delete_guardian` yalnız BAĞSIZ veli için (silinmemiş bir çocuğa bağı yoksa) —
  `check_guardian_invariants` trigger'ı `guardians.deleted_at`'e bakmaz; bağ önce çocuk formundan
  kaldırılır. Hata kodu `veli_bagli`, metin katalogda.
- **K-G57-5** EF rol reddi 401 `yetkisiz` (repo yerleşik kuralı: "yeni 403 kodu icat edilmez",
  `ai-assistant` başlık yorumu; 17 mevcut `requireUser+rolGecerli` çağrısının tamamı 401). Plan
  arayüz metnindeki "403" ifadesi bu raporla düzeltilmiş sayılır.
- **K-G57-6** `purge-storage` DOM yerleşimi: açıklama + düğme `<dl>` sayaç ızgarasının DIŞINDA
  (dl içindeki div yalnız dt/dd barındırır); DOM-yapı regresyon testi eklendi (`5ccc6983`).

## §2 Teslim (commit'ler, `dev`)

| Commit | Dalga | İçerik |
|---|---|---|
| `eae825ce`, `610b2284` | — | G57 uygulama planı (+ pgTAP iki sahibe bölünmesi) |
| `ce3f5702` | A | `log_data_export` `not exists`; `migration-not-in-guard` vitest bekçisi; `upsert_child_with_guardians` UPDATE'te `class_id` koruması; `purge_audit_log_null_org(int)`; pgTAP 104a/104b |
| `ef3df3ec` | B | `ai-assistant` `assistant-destek:{org}` anahtarı (4 çağrı tek yardımcı); `manage-media`/`manage-bulletin-photos` idempotent finalize; `saas-ci.yml` DSN'li ikinci `vite build` + `check:bundle` |
| `e791ce3f` | B-düzeltme | İdempotent kontrol nesneyi silen kapıların ÖNÜNE; bayat "aynı havuz" yorumları |
| `d8e345bf` | C | `soft_delete_guardian` + KVKK talep satırında "Veli kaydını sil"; `guardian.deleted` kataloğu 3 yerde; `set_own_consent` aal2 kapısı; destek detay UI kilidi; pgTAP 105/106 |
| `eabcfb58` | D | `claim_purge_queue` / `finalize_purge_batch` (yalnız service_role); `purge-storage` EF; KVKK ayarlarında "Bekleyen dosyaları sil"; pgTAP 107; ef-cors bekçisi 22/22 |
| `5ccc6983` | D-düzeltme | Düğme bloğu `<dl>` dışına + DOM-yapı testi |
| `7eb55257` | bekçi | `destek-kesme-bekci` 34→35 / 12 EF; `privacy-api` select dizesi `guardian_id` |

Yeni migration'lar (damga sırası korunur, en büyük `20260909160000`): `20260909100000` (log_data_export) ·
`110000` (upsert class_id) · `130000` (purge_audit_log_null_org) · `140000` (soft_delete_guardian) ·
`150000` (set_own_consent aal2) · `160000` (purge_queue RPC'leri). `120000` damgası bilinçli BOŞ
(K-G57-1). Yeni pgTAP: 104a, 104b, 105, 106, 107. Yeni EF: `purge-storage` (22. EF).

## §3 Ölçümler

| Ölçüm | G56 kapanışı | G57 kapanışı |
|---|---|---|
| pgTAP | 109 dosya / 5406 test | **112 dosya / 5449 test** PASS |
| vitest | 5511 test | **289 dosya / 5530 test** — kapanış-bekçi turundan sonra tam yeşil |
| `deno check` | 21 EF | **22 EF** temiz |
| İlk yükleme JS gzip (DSN kapalı) | — | **243.97 KB** / 260 KB |
| İlk yükleme JS gzip (DSN açık) | 259.84 KB (G26 el ölçümü) | **244.66 KB** / 260 KB — artık CI'da ölçülüyor |
| `not in (select` yeni migration (yorum dışı) | — | 0 / 6 dosya (bekçi kilitli) |
| EF kesme noktası sayacı | 34 | 35 |

## §4 Doğrulama (Fable, bu oturumda)

- Her dalga sonrası: `npm run build` + `npm run lint` temiz; hedefli vitest; `git status` sahiplik
  (7 / 4 / 4 / 15 / 8 / 2 / 2 dosya — hepsi kapsam içi, tek sahipli).
- Tam pgTAP: Dalga A (109/5406), C (111/5429), D (112/5449) — her seferinde `db reset` + `test db`, CLI 2.116.0.
- Tam vitest (kapanış): ilk koşuda 2 bekçi testi kırmızı (sayaç/dize kilitleri — beklenen); bekçi turu
  sonrası yeşil.
- **`purge-storage` yerel dumanı** (`functions serve`, owner JWT, `child-photos` bucket'ında 2 gerçek
  nesne, kuyrukta 3 satır — biri mükerrer yol):
  - 1. çağrı → `{ok:true, secilen:3, silinen:2, kalan:0}`; storage listesi 0 nesne; 3 kuyruk satırı
    `processed_at` dolu; audit `data.deleted` / `purge_queue` diff `{"islenen":3,"silinen":2,"kategori":"storage"}` (yol yok).
  - 2. çağrı → `{ok:true, secilen:0, silinen:0, kalan:0}` (idempotent).
  - anon JWT → `401 {"error":"yetkisiz"}`.
  - Duman fikstürü (org/kullanıcı/kuyruk/audit) yerel DB'den temizlendi; repo dokunulmadı.
- Anti-pattern grep'leri: yorum dışı `not in (select` 0 · `pg_net`/`net.http_post` 0 · ham
  `<button|<input` 0 (kvkk, destek-detay) · `service_role` istemcide 0 · ham hex / `dark:` 0 ·
  `console` satırında `object_path` yok.

## §5 Kalıcı bekçiler (bu görevle eklenen)

1. `apps/web/tests/migration-not-in-guard.test.ts` — damgası `20260908100000`'den büyük her migration'da
   yorum dışı `not in (select` = 0 (kör-tarama sigortalı).
2. `supabase/tests/database/104_g57_sql_borc_a.sql` A1 — `pg_get_functiondef(log_data_export)` gövdesinde
   `not in (select` yok (DB seviyesi yapısal bekçi) + `children_status_check` regresyonu.
3. `104_g57_sql_borc_b.sql` — UPDATE'te `class_id` anahtarı yokken sınıf korunur; NULL-org imhası
   kapalı/açık davranışı; `authenticated` 42501.
4. `105_g57_veli_silme.sql` — 9 senaryo (bağlı/bağsız/silinmiş-çocuk/izolasyon/rol/aal1/KVKK talebi
   işlendi/ikinci silme/liste).
5. `106_g57_riza_aal2.sql` — faktörlü veli aal1'de rıza yazamaz, aal2'de yazar; faktörsüz etkilenmez;
   okuma simetrisi.
6. `107_g57_purge_kuyruk.sql` — 20 assert: yalnız service_role, org izolasyonu, mükerrer satır,
   audit diff anahtar kümesi tam `{islenen,kategori,silinen}` ve yol içermez.
7. `ef-cors-guard` 22/22 · `destek-kesme-bekci` 12 EF / 35 kesme · `settings-privacy` DOM-yapı testi
   (`dl p, dl button` yok) · `saas-ci.yml` DSN'li ikinci bütçe ölçümü.

## §6 Kapsam dışı bulgular (DÜZELTİLMEDİ — ayrı iş)

1. Depoda 124 `not in (select current_*_ids())` kullanımı (D2). Hepsi `returns setof uuid` yardımcılara
   karşı, NULL üretmez; toptan `not exists`/`= any` çevirisi ayrı refaktör kartı (yalnız yeni dosyalar
   bekçili).
2. `claim_purge_queue`'nun `for update skip locked` kilidi RPC işlemi bitince serbest kalır; iki eşzamanlı
   EF çağrısı aynı satırları claim edebilir. Zarar sınırlı: `processed_at is null` çift damgayı, idempotent
   `remove` çift silmeyi engeller; en kötü `silinen` sayısı bir kez fazla sayılır. İstenirse `processed_at`
   yerine `claimed_at` kolonu ile iki aşamalı kilit (ayrı kart).
3. `ai-assistant` `handleFinanceReminder` (~:762) ve `handleOfficialLetter` (~:952) yorumlarında "chat İLE
   AYNI HAVUZ" kalıbı duruyor; kod doğru (dördü `oranAnahtari` kullanır), yalnız yorum bayat.
4. `has_check('public','children',…)` 3 argümanlı biçim yalnız "en az bir CHECK var" der; kısıt adı
   `throws_ok` hata metninde kilitli olduğundan pratik risk yok, `col_has_check` ile sıkılaştırılabilir.
5. `106` (c) VF aal2 pozitif assert'i VN grantı yüzünden `set_own_consent`'in idempotent-tekrar dalına
   düşer; aal2'de TAZE satır yazımı doğrudan kanıtlanmıyor (kapının geçtiği kanıtlanıyor).
6. İdempotent finalize artık nesne-var-mı kapısından ÖNCE: satır var ama nesne EF dışı bir yolla
   silinmişse ikinci finalize 200 + mevcut id döner (eskiden `nesne_bulunamadi`). Nesne yalnız
   `handleDelete` ile silinir ve o dal satırı da siler — pratikte erişilemez.
7. `guardians_select` RLS politikasında `deleted_at` süzgeci yok; soft-delete edilmiş veli listelerden
   istemci süzgeciyle düşer (105 dosya yorumu). Politika seviyesinde süzgeç ayrı karar (veli portalı
   `user_id` bağı korunmalı).

## §7 Açık kalemler ve 🔒 kullanıcı adımları

1. 🔒 **Canlı ön-sayım (deploy öncesi, Actions'ta):** `select status, count(*) from public.children group by 1;`
   — kısıt zaten canlıda olduğundan bilgi amaçlı.
2. 🔒 **D1-b:** `purge-storage`'ın günlük otomatik çağrısı için GitHub Actions `schedule` kararı
   (Actions kotası + `SUPABASE_SERVICE_ROLE_KEY` gizli anahtarı). Karar gelene kadar tetik yöneticinin
   "Bekleyen dosyaları sil" düğmesidir.
3. 🔒 **U1 (hukukçu):** NULL-org audit satırlarının saklama süresi → tek satırlık cron migration'ı
   (K-G57-2).
4. 🔒 **Canlı duman (deploy sonrası, 3 oturumlu):** (a) owner: KVKK ayarları → "Bekleyen dosyaları sil"
   (kuyruk boşsa düğme devre dışı — önce imha edilmiş bir öğrenci gerekir) → storage sayımı; (b) faktörlü
   veli: aal2'de rıza onayı çalışır; (c) destek oturumunda admin: destek detayında Yanıtla/Kapat devre dışı.
5. Karar bekleyenler (roadmap U10/U11, bu görevde YOK): `admin-reset` aal2 · kilitli kura/`enrolled`
   saklaması · telefon sunucu maskesi · pgAudit · storage policy yol korelasyonu.

## §8 Dersler

- **Keşif yanılabilir; migration'ı `db reset` doğrular.** "CHECK yok" kaydı bayattı; Sonnet `42710` ile
  yakaladı. Şema kaydı iddiaları plan yazılırken `pg_constraint`/`\d` ile doğrulanmalı, rapora güvenilmemeli.
- **Kapı sırası bir tasarım kararıdır, plan bunu yazmalı.** İdempotent kontrolün yeri (nesneyi silen
  kapılardan önce) ilk planda belirsizdi; Opus denetimi yakaladı, bir düzeltme turuna mal oldu.
- **Kapsam listesi gerçek dosyayı göstermeli.** `AUDIT_ISLEM_ETIKETLERI` gövdesi re-export'un arkasındaydı;
  yanlış dosya kapsama girince tsc kırmızı kaldı, Opus kapsamı tek satır genişletti. Plan yazarken
  `grep -n "export const X ="` ile gövdenin gerçek yeri bulunmalı.
- **Sayaç bekçileri her yeni EF/kolon için güncellenir.** `ef-cors` 22, `destek-kesme` 35, select dizesi —
  kapanışta tam vitest koşmadan "yeşil" denmez (bu raporda kapanış turuyla kapandı).
- **`pg_net` yasağı EF mimarisini belirler:** DB'den tetiklenemeyen her arka plan işi ya yönetici düğmesi
  ya da Actions cron'udur; plan bunu baştan seçmeli (D1).
