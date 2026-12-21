# G65 — Teknik devir paketi · Tasarım (2026-09-17)

**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 (G61/G62 devirleri) + `docs/audit/63` §5 (K8/K9, jsdom ayrımı,
e2e fikstür, `roster` CTE) + `docs/audit/64` §6 #3 (`retryAfterSec`) + `docs/audit/65` §6 #1-#2 (deneme oran sınırı, `foto.boyutAsimi`).
**Yöntem:** `fable-opus-sonnet` × 3 koşu (A SQL ‖ EF · B istemci · C test altyapısı) + Dalga D Fable (tam kapı, push, bulut e2e kanıtı, rapor 66).
**Durum:** kullanıcı 2026-09-17 "Tüm açık kalanları sırasıyla yap" + tasarım "Onay". Kampüs sütunu (rapor 65 §6 #3) KAPSAM DIŞI (ürün özelliği).

## 0. Keşif (Fable, bugünkü koda karşı grep)

| Kalem | Bugünkü durum | Kaynak |
|---|---|---|
| T1 `retryAfterSec` | `_shared/rate-limit.ts` `assertRate` aşımda `RateLimitExceededError(key)` fırlatır (süre yok); 10 EF 17 yerde `json(429, { error: 'hiz_siniri' })`; `lottery-verify:265` `peekRate` yoluyla istisnasız 429; istemci `edgeErrorCode` yalnız kod döner; 8 özellik metni "biraz bekleyip"/"birazdan"/"yarın" | `rate-limit.ts:1-45`, `grep -rn 429 supabase/functions`, `grep -rn hiz_siniri apps/web/src` |
| T2 jsdom ayrımı | `vite.config.ts` tek ortam `jsdom` + `tests/setup.ts` (jest-dom + cleanup + ResizeObserver); 160 `.test.ts` + 165 `.test.tsx`; `.test.ts` içinde DOM/React kullanan **11** dosya (liste plan §C1); tam koşu 97,5 s (`environment` 355,9 s toplam) | `vite.config.ts:48-66`, `tests/setup.ts` |
| T3 e2e fikstür | `yeniOkulKur()` her koşuda `E2E Anaokulu <ts>` org + `e2e+<ts>@ornek.test` hesap bırakır; `playwright.config.ts` `globalSetup` var, `globalTeardown` YOK; e2e sonrası kirli DB'de pgTAP `93` #14/#16 kırmızı; `organizations` FK'larının tamamı `on delete cascade` (yalnız `audit_log.organization_id` set null); `auth.users` FK'ları (created_by/invited_by/actor_id) cascade DEĞİL → önce org, sonra hesap silinir | `e2e/helpers/kurulum.ts:63-148`, `93_g43_liste_rpc.sql:195-229`, migration grep |
| T4 `roster` CTE | `get_document_compliance` (son tanım `20260903140000:46-176`) `roster` CTE'sini İKİ kez referanslar (`hucre` join + son `select … from roster r join hesap2 h`) → bayat istatistikte `roster × roster` iç içe döngü O(n²) (rapor 59 §3: 523² = 273 006 satır atıldı); `get_pending_counts` (`20260903180000`) tek geçişli sayım — etkilenmez; G46 RPC yalnız roster KAPISI | rapor 59 §3/§7, `20260903140000` |
| T5 deneme oran sınırı | `manage-child` `import` dry_run yolunda `assertRate` YOK (F6 kararı) | `manage-child/index.ts:141` |
| T6 `foto.boyutAsimi` | `CHILD_PHOTO_MAX_BYTES` `children/api.ts:671`; kopya `reports/api.ts:280`; metin `messages.ts:256` ham "2 MB" | grep |
| K8 e2e tetik | `saas-e2e.yml` `workflow_run: workflows [ci], branches [dev]` — GitHub bu tetiği yalnız `main`'deki dosyadan değerlendirir; `main`'deki dosya yalnız `workflow_dispatch` → `dev` push'unda e2e BAŞLAMIYOR (rapor 63) | `.github/workflows/saas-e2e.yml:19-30`, `saas-ci.yml` tek `ci` job'ı, `permissions` bloğu YOK |
| K9 `lottery-report` 546 | Bulut e2e `kura-kabul.spec.ts` "Onayla" → EF HTTP 546 ×5 (edge-runtime boot hatası); yerelde 9/9 yeşil; EF üst düzeyde `pdf-lib` + `@pdf-lib/fontkit` + 551 KB `inter-base64.ts` statik import | rapor 63 §5, `lottery-report/index.ts:68-71,613-617` |

## 1. Kararlar (Fable; kullanıcı "Onay")

- **T1:** `RateLimitExceededError` `retryAfterSec` taşır (`kalanSaniye(windowSec)` = pencere sonu − şimdi, en az 1); EF yanıtı
  `{ error: 'hiz_siniri', retryAfterSec }` (başlık eklenmez — `json` yardımcıları EF'e özel). İstemci `edgeErrorCode` `hiz_siniri:<sn>`
  döner (mevcut `includes('hiz_siniri')` eşlemeleri bozulmaz; tam-anahtar haritaları `hizSiniriMetni` dalıyla önce yakalar); ortak
  `features/shared/hiz-siniri.ts` + `features/shared/messages.ts` "N dakika sonra tekrar dene." üretir; günlük kota metinleri
  (assistant/development/official-letter/reminders "yarın", staff "günlük davet") DEĞİŞMEZ.
- **T2:** vitest `projects`: `node` (tüm `*.test.ts` — 11 DOM dosyası hariç; `environment: 'node'`, `setupFiles` YOK) + `jsdom` (tüm
  `*.test.tsx` + 11 dosya; mevcut setup). `isolate`/`pool` DEĞİŞMEZ (K5). Ölçüt: test sayısı aynen, süre önce/sonra raporda.
- **T3:** `e2e/global-teardown.ts` service_role client ile `organizations.name like 'E2E Anaokulu %'` → sil (cascade), sonra
  `auth.admin.listUsers` → `e2e+…@ornek.test` hesapları sil. Yalnız yerel/CI yığınında (URL `127.0.0.1`/`localhost` değilse çalışmaz —
  güvenlik kilidi).
- **T4:** yeni migration `20260917110000_g65_uyum_roster_tek_referans.sql`: `roster` kolonları `hucre`'ye taşınır, son SELECT yalnız
  `hesap2`'den gruplanır (roster TEK referans → planlayıcı CTE'yi inline eder, self-join yok). Davranış/JSON şekli AYNEN (pgTAP 101 değişmeden
  yeşil). Perf betiği `supabase/perf/g65_roster_olcum.sql`: 2000 çocuk, ANALYZE'siz, önce/sonra süre.
- **T5:** dry_run yolunda `assertRate(svc, 'import-children-deneme:' + orgId, 60, 3600)`.
- **T6:** `CHILD_PHOTO_MAX_BYTES` → `@shared/children.ts`; iki `api.ts` oradan alır; `boyutAsimi` metni türetilir.
- **K8:** `saas-ci.yml` üst düzey `permissions: { contents: read, actions: write }` + `ci` job'ının son adımı
  `if: github.event_name == 'push' && github.ref == 'refs/heads/dev'` → `gh workflow run saas-e2e.yml --ref dev`. `workflow_run` satırı
  kalır (dosya `main`'e geçince de tetikler; `concurrency` grubu aynı — çift koşu ikincisini iptal eder).
- **K9:** (a) `saas-e2e.yml` `if: failure()` adımı `docker logs $(docker ps -q -f name=supabase_edge_runtime) --tail 300`; (b)
  `lottery-report` `pdf-lib`/`fontkit`/`inter-base64` yalnız PDF üretilirken `await import(...)` (boot hafifler); yerelde
  `kura-kabul.spec` yeşil; bulut kanıtı K8 sonrası otomatik e2e koşusunda (Dalga D).

## 2. Kapsam dışı
Kampüs sütunu · GoTrue oran sınırı metinleri (G61 sabit) · vitest `pool`/`isolate` · e2e spec'lerinin fikstür kalıbını değiştirmek ·
`get_pending_counts` · `roster` kapılı diğer RPC'ler · 546'nın kesin kök nedeni bulut logu gelmeden.

## 3. Testler ve kapılar
- A: pgTAP tam (101 değişmeden), perf önce/sonra; `tests/functions/rate-limit-kalan.test.ts` (fake timers); `deno check` 11 EF.
- B: `tests/features/edge-error.test.ts` (varsa genişler), `tests/features/hiz-siniri.test.ts`, 6 özellik eşleyicisi testleri; `tests/shared/children.test.ts` sabit.
- C: tam vitest iki projede aynı toplam; e2e yerel koşu + teardown sonrası `E2E Anaokulu` = 0 (psql); yml `js-yaml` ile ayrıştırılır.
- D (Fable): tam kapı; push; CI → otomatik e2e (K8 kanıtı) → `kura-kabul` yeşil (K9 kanıtı) ya da edge-runtime logu; rapor 66; teknik-mimari
  §8.9 (oran sınırı yanıtı), §12.2a/§12.3 (K8), §10.2 (vitest projeleri), §19; yol haritası; hafıza.
