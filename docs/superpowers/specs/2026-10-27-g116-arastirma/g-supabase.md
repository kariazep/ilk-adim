# G116 · Grup: Supabase — ön araştırma notları (salt-okunur)

Tarih: 2026-10-27 · Araştırmacı: Sonnet-A · Depo HEAD: 114e2efa · Paket kökü: apps/web

Kapsam: `@supabase/supabase-js` 2.110.9 → 2.118.0 · `supabase` CLI 2.116.0 → 2.122.0 (yerel yığın) · Deno (CI) · Edge Function `npm:` belirteçleri.

## 0. Yöntem, etiketler, sınırlar

- Depo SALT-OKUNUR kaldı; hiçbir paket kurulmadı, `build / test / tsc / supabase` komutu koşulmadı, depoda dosya değiştirilmedi.
- Karşılaştırma yöntemi (35 minor yerine toplu): npm kayıt defterinden hedef ve mevcut sürümün tarball'ları indirilip scratchpad'de ayrı dizinlere açıldı (`ham-js/tar/<paket>-<sürüm>/package/src`); `@supabase/supabase-js`, `auth-js`, `postgrest-js`, `realtime-js`, `storage-js`, `functions-js` için `diff -ru` alındı. Sürüm notları `gh api repos/supabase/<repo>/releases/tags/...` (GET) ile; PR / sorun gövdeleri `gh api` ile; CLI kaynak dosyaları `gh api .../contents/<yol>?ref=<etiket>` ile (v2.116.0 ve v2.122.0 yan yana) alındı. Ham dosyalar: `ham-js/`, `ham-cli/`, `ham-doc/` (bu dizinin altında).
- Salt-okunur yerel gözlemler: `docker images / ps / df / manifest inspect`, çalışan `supabase_edge_runtime_anaokulu` konteynerinde yalnız `ls` ve sürüm sorgusu, `Get-ItemProperty` ile Smart App Control durumu, `gh run view --log` ile CI / deploy günlükleri.
- Etiketler: [ÖLÇÜM] gözlenen sayı · [KOD] kaynak kodu / dosya okuması · [NOT] resmî sürüm notu / PR · [ÇIKARIM] kanıta dayalı ama doğrudan görülmemiş · [DOĞRULANAMADI] kaynağa ulaşılamadı ya da yalnız çalıştırarak öğrenilir.
- Hiçbir sürüme özgü iddia hafızadan yazılmadı; her iddia aşağıda kaynak URL'siyle birlikte.

## 1. Özet karar tablosu

| Paket | Mevcut → hedef | Risk | Öneri |
|---|---|---|---|
| @supabase/supabase-js (+5 alt paket) | 2.110.9 → 2.118.0 | düşük | düşük riskli minor koşusuna girer; `check:bundle` yeniden ölçülür (tahmini +2,7 KB gzip) |
| supabase CLI | 2.116.0 → 2.122.0 | orta | AYRI KOŞU; npm dalgalarından ayrı, kısa bir oturma süresinden sonra (2.123.0 durumu + Windows raporları) |
| deno (CI) | 2.9.6 → (2.9.8 var) | düşük | girdi önermesi düzeltildi: gerçek son 2.9.8, npm `deno` sarmalayıcısı 2.9.6'da kalmış; bump isteğe bağlı |
| EF belirteçleri | `npm:@supabase/supabase-js@2` yüzen | düşük–orta (yeniden üretilebilirlik) | sabitleme önerisi (karar kullanıcıda); pdf-lib / fontkit / exceljs değişmez |

## 2. @supabase/supabase-js 2.110.9 → 2.118.0

### 2.1 Zaman çizelgesi (npm `time`, yalnız kararlı sürümler)

2.110.9 (2026-07-27) · 2.111.0 (07-28) · 2.112.0 (08-03) · 2.112.1 (08-05) · 2.112.2 (08-06) · 2.112.3 (08-11) · 2.112.4 (08-24) · 2.113.0 (09-02) · 2.114.0 (09-02) · 2.115.0 (09-03) · 2.116.0 (09-07) · 2.117.0 (09-22) · 2.117.1 (09-23) · 2.117.2 (09-25) · 2.117.3 (10-07) · 2.118.0 (10-15). dist-tags: `latest 2.118.0`, `canary 2.119.0-canary.3`, `next 3.0.0-next.29` (`^2.x` aralığı v3'e geçmez).

Kayıt defteri meta verisi [ÖLÇÜM] (`npm view @supabase/supabase-js@<v> ...`): engines `node >=22.0.0` (iki sürümde de); bağımlılıklar `auth-js / storage-js / realtime-js / functions-js / postgrest-js` TAM sürüm eşleşmeli (2.118.0); 2.118.0'da YENİ `peerDependencies: @opentelemetry/api >=1.0.0` ve `peerDependenciesMeta: { "@opentelemetry/api": { "optional": true } }` → isteğe bağlı olduğundan kurulmaz, `npm ls` uyarısı üretmez. Alt paketlerin bağımlılıkları iki sürümde AYNI: `tslib 2.8.1`, `@supabase/phoenix 0.4.5` (realtime-js), `iceberg-js ^0.8.1` (storage-js; en son 1.0.0 aralık dışı → 0.8.1 kalır). Kilit dosyası: yalnız 6 `@supabase/*` satırı 2.110.9 → 2.118.0 olur; yeni paket girmez [ÖLÇÜM: `package-lock.json` incelendi].

### 2.2 Sürüm notları ve bize etkisi [NOT]

Kaynak: https://github.com/supabase/supabase-js/releases/tag/v2.111.0 … /v2.118.0 (hepsi okundu). Açık "BREAKING CHANGE" başlığı HİÇBİR sürümde yok.

| Sürüm | Not (kısa alıntı) | Bize etkisi |
|---|---|---|
| 2.111.0 | "auth: store PKCE verifiers in per-flow slots to survive overlapping flows (#2569)" | Hayır: uygulama `createClient(url, anonKey)` ile varsayılan `flowType: 'implicit'` kullanıyor (PKCE yok) |
| 2.112.0 | "supabase: move OpenTelemetry tracing to opt-in /tracing subpath (#2583)"; "postgrest: honour throwOnError when maybeSingle finds multiple rows (#2580)"; "storage: resolve createSignedUrls return type mismatch (#2474)"; "storage: expose service error code on StorageApiError (#2537)" | Hayır (tracePropagation, `throwOnError`, `createSignedUrls` kullanılmıyor — grep ile doğrulandı) |
| 2.112.1 | "auth: preserve 5xx error message (#2587)"; "realtime: ensure setAuth doesn't disable token refresh (#2592)" | 1. hayır (hata eşlemesi sınıf / `code` ile yapılıyor, `message` ile değil); 2. olumlu (özel kanal `platform-duyuru` token yenilemesi) |
| 2.112.2 | "realtime: prevent duplicate on bindings (#2594)"; "clear stale join payload on sign-out (#2597)" | Olumlu / etkisiz (her bağlamda yeni kanal kuruluyor) |
| 2.112.3 | trace bağlamı başlıkları CORS izin listesinde | Hayır |
| 2.112.4 | "auth: convert stolen-lock AbortError when acquireTimeout is 0 (#2616)"; "warn on deprecated lock option and prevent unhandled refresh rejection (#2627)" | Hayır (`lock` seçeneği geçilmiyor) |
| 2.113.0 | "realtime: allow wait for pg changes (#2630)" | Hayır (isteğe bağlı) |
| 2.114.0 | "storage: object versioning updates (#2644)"; "auth: unenroll the unverified factor after a failed registration (#2641)" | Hayır: #2641 yalnız WebAuthn kaydı yolunu değiştirir (`lib/webauthn.ts`); TOTP `enroll` değişmedi |
| 2.115.0 | "postgrest: add getOpenApiSpec() (#2651)" | Hayır |
| 2.116.0 | "auth: add MFA recovery codes API (#2676)"; storage lifecycle / versionId; "silence commit-guard-discarded refresh in initial session (#2668)"; "supabase: warn when schema is passed outside db options (#2663)" | Tip düzeyi: `FactorType` birleşimine `'recovery_code'` girdi (aşağıda 2.5); çalışma zamanı: hayır |
| 2.117.0 | "auth: enable passkey API by default and deprecate experimental passkey opt-in (#2695)" | Hayır |
| 2.117.1 | "auth: return stored session when a refresh loses to another tab (#2698)" | Evet (olumlu davranış): `getSession()` yenileme başarısız olunca depodaki geçerli oturumu döner; `hooks/use-session.tsx` ve rota korumaları bunu kullanır |
| 2.117.2 | "postgrest: avoid instantiation depth errors for large relationship unions (#2701)" | Hayır (istemci tipsiz: `Database` genel tipi yok) |
| 2.117.3 | "functions: send a Blob or File with its own content type (#2714)"; "storage: send multipart fields before files (#2736)"; "postgrest: treat TimeoutError as an abort in retry guard (#2732)" | Hayır (aşağıda 2.4) |
| 2.118.0 | "postgrest: leave computed fields out of select('*') ... (#2730)"; "storage: add content-encoding support for uploads (#1949)" | Hayır |

### 2.3 Kaynak diff bulguları [KOD] (tarball karşılaştırması)

- `auth-js`: değişen dosyalar `GoTrueAdminApi.ts, GoTrueClient.ts, lib/constants.ts, lib/error-codes.ts, lib/fetch.ts, lib/helpers.ts, lib/locks.ts, lib/types.ts, lib/webauthn.ts`; `lib/errors.ts` BAYT BAYT AYNI (`AuthApiError(message, status, code)` imzası, `isAuthApiError`, `isAuthRetryableFetchError` değişmedi — `features/auth/api.ts` içindeki `new AuthApiError('User already registered', 422, 'user_already_exists')` kullanımı güvende).
  - Varsayılanlar (`DEFAULT_OPTIONS`): `flowType: 'implicit'`, `autoRefreshToken/persistSession/detectSessionInUrl: true`, `lockAcquireTimeout: 5000, // Only used when a custom lock is supplied`. Kilitsiz (lockless) koordinasyon 2.107.0'dan beri varsayılan: paketteki `migrations/lockless-coordination.md` → "**Since:** v2.107.0 · **Action required by:** v3.0.0", "A client constructed without a `lock` option no longer acquires `navigator.locks`". Bu geçiş mevcut 2.110.9'da zaten var → 2.118.0 bu açıdan YENİ davranış getirmez. Sekmeler arası yenileme yarışı sunucu tarafında çözülür; 2.117.1 yalnız "depodaki oturumu döndür" yamasıdır.
  - `signInWithOAuth` dönüşü `data.flowId` (implicit'te `null`) ekler; tipte `flowId?: string | null` İSTEĞE BAĞLI ("so existing code that constructs OAuthResponse values (e.g. test mocks) keeps compiling").
  - `_listFactors`: sonuç nesnesine `recovery_code: []` anahtarı eklendi; tanınmayan faktör türleri yalnız `all` içinde kalır. `data.totp` davranışı aynı.
  - `lib/fetch.ts` (`handleError`): 5xx / ağ hatası artık gövde okunduktan SONRA `AuthRetryableFetchError(_getErrorMessage(data), status)` fırlatır (eskiden gövdeye bakmadan); sınıf ve `status` aynı → `isAuthRetryableFetchError` ile eşleşen "bağlantı" iletisi aynı kalır.
  - `lib/locks.ts`, `lib/helpers.ts`, `GoTrueClient.ts`: PKCE yuvaları (`pkceVerifierSlotKey`, `PKCE_MAX_CONCURRENT_FLOWS = 5`), `_hydrateSessionUser`, `refreshingDeferred.promise.then(undefined, () => {})` (işlenmeyen ret önleme), `INITIAL_SESSION`'da `isAuthRefreshDiscardedError` sessizce geçilir. Hepsi implicit akışta devre dışı veya yalnız sağlamlaştırma.
  - MFA: `enroll / challenge / verify / challengeAndVerify / unenroll / getAuthenticatorAssuranceLevel` gövdeleri DEĞİŞMEDİ; yeni `mfa.recoveryCodes.*` `experimental.recoveryCodes` bayrağı olmadan fırlatır.
- `realtime-js` (`RealtimeChannel.ts`, `RealtimeClient.ts`, `lib/constants.ts`, `phoenix/socketAdapter.ts`): aynı `postgres_changes` bağlaması iki kez eklenirse ikincisi günlüğe yazılıp YOK SAYILIR; `setAuth` yarışına karşı `_authGeneration`; `accessToken` geri çağırması varken `_manuallySetToken = false` (token yenilemesi kalıcı); çıkışta `updateJoinPayload` token boşken de çağrılır; yeni isteğe bağlı `postgres_changes_options.wait`. `.channel(...).on(...).subscribe(cb)` / `removeChannel` imzaları aynı.
- `functions-js`: TEK satır — `Blob/File` gövdesi için `Content-Type` artık `blob.type || 'application/octet-stream'`. Hata sınıfları (`FunctionsHttpError.context` = `Response`) değişmedi.
- `storage-js`: `upload/uploadToSignedUrl` FormData kurulumu tek yardımcıya (`prepareUploadFormData`) taşındı: alanlar (`cacheControl`, `metadata`, `contentEncoding`) dosyadan ÖNCE eklenir; `Blob/File` için dosya yine `''` adıyla ekleniyor → uygulamanın kullandığı yol (File + `{ upsert: true }`) bayt düzeyinde aynı yapıda. `StorageApiError`'a `code` alanı; `createSignedUrls` öğelerine `signedURL` alanı; `versionId` seçenekleri (isteğe bağlı).
- `postgrest-js`: yeniden deneme mantığı `fetchWithRetry.ts` dosyasına taşındı, politika AYNI (yalnız GET/HEAD/OPTIONS, `common.ts` sabitleri değişmedi; `X-Retry-Count` yalnız yeniden denemede); `maybeSingle()` + `throwOnError()` çoklu satırda artık fırlatır (uygulamada `throwOnError` yok); tip tarafında `ComputedFields` — istemci tipsiz olduğundan etkisiz.
- `supabase-js` (`SupabaseClient.ts`, `lib/helpers.ts`, `lib/fetch.ts`, `lib/tracingRegistry.ts`, `tracing.ts`): `checkTopLevelSchemaOption` (seçenek geçilmediği için sessiz); `getOpenApiSpec()`; `retry: settings.db.retry` iletilir; izleme çalışma zamanı `@supabase/supabase-js/tracing` alt yoluna taşındı; `package.json` `sideEffects: false` → yalnız izleme dosyaları listeli dizi (ana giriş hâlâ ağaç-sallanabilir). Varsayılan başlıklar (`lib/constants.ts`) DEĞİŞMEDİ → Edge Function CORS `Access-Control-Allow-Headers` ('authorization, x-client-info, apikey, content-type') yeterli kalır.

### 2.4 Depodaki gerçek kullanım → etki [KOD]

- İstemci: `apps/web/src/lib/supabase.ts` → `createClient(url, anonKey)` (seçenek yok).
- `supabase.auth.*` çağrıları: `features/auth/api.ts` (signInWithPassword, signInWithOAuth, signUp, signOut, resetPasswordForEmail, updateUser, resend), `features/mfa/api.ts` + `routes/auth/dogrulama.tsx` (setSession, mfa.*), `features/mfa/components/guvenlik-bolumu.tsx`, `kurulum-sihirbazi.tsx`, `oturum-listesi.tsx` (signOut scope 'others'), `routes/guards.tsx`, `routes/mfa-gate.tsx`, `routes/auth/admin-login.tsx`, `features/data-export/use-okul-paketi.ts` (mfa.listFactors / getAuthenticatorAssuranceLevel), `features/announcements/api.ts` + `features/calendar/api.ts` (getUser), `features/platform-admin/api/export.ts` + `hooks/use-session.tsx` (getSession; `SessionProvider` içinde `onAuthStateChange`).
- Realtime: `features/messages/use-messages-realtime.ts` (`postgres_changes` INSERT, `messages`, `filter: organization_id=eq.<id>`) ve `features/platform-duyuru/use-platform-duyuru-realtime.ts` (`{ config: { private: true } }`, `broadcast` olayı `degisti`).
- `supabase.rpc` ≈ 181, `functions.invoke` ≈ 102, `from` ≈ 24, `storage.from` ≈ 14 çağrı (12 dosya: absence, bulletins, children, documents, drivers, finance, lottery, media, parent-portal, reports, settings, support/attachment-api). `functions.invoke` gövdeleri düz nesne (JSON); `Blob/File` doğrudan gövde olarak GEÇİLMİYOR (dosyalar `uploadToSignedUrl` ile gider). Hata ayıklama: `features/shared/edge-error.ts` → `(error as {context?: Response}).context` (aynı).
- Hata eşleme: `features/auth/messages.ts` ve `features/mfa/messages.ts` yalnız `isAuthApiError(error) && error.code` ve `isAuthRetryableFetchError` kullanır; ileti metnine bağlı değil.
- `flowType: 'pkce'`, `lock`, `storage` özelleştirmesi, `tracePropagation`, `db.timeout/retry`, `throwOnError`, `createSignedUrls`, `getOpenApiSpec`, `auth.admin.*` (tarayıcıda) KULLANILMIYOR.

### 2.5 Tip / derleme etkisi (tsc koşulmadan, statik) [KOD]

- `AuthMFAListFactorsResponse` eşlenmiş tip olduğundan `data` artık `recovery_code: Factor<'recovery_code','verified'>[]` anahtarını da ZORUNLU taşır. Depodaki `listFactors` mock'larının TAMAMI `as never` ile geçiliyor (`tests/features/kurulum-sihirbazi.test.tsx`, `tests/routes/dogrulama.test.tsx`, `auth-h1-sozlesmesi.test.tsx`, `settings-profile.test.tsx`, `settings-kvkk-kart.test.tsx`, `settings-privacy.test.tsx`, `tests/features/data-export/use-okul-paketi.test.tsx`; `guards.test.tsx` ve `mfa-zorunlu-cikis.test.tsx` yalnız `mockReturnValue(new Promise(...))`) → derleme kırılmaz.
- `OAuthResponse.flowId` isteğe bağlı → `tests/features/auth-api-google.test.ts` mock'u derlenir.
- `src` kodu `factor_type === 'totp'` eşitlikleri ve `data.totp` kullanır → birleşim genişlemesi karşılaştırmaları bozmaz. `ErrorCode` tipi içe aktarılmıyor (yeni hata kodları `error-codes.ts`'e girdi ama kullanılmıyor).

### 2.6 Tarayıcı paket boyutu [ÖLÇÜM]

- supabase-js GİRİŞ YÜKÜNDE (eager): `dist/index.html` → `<link rel="modulepreload" href="/assets/supabase-Brav7f1p.js">`. Bu parça ham 204 379 B, gzip-9 51 959 B ≈ ilk yüklemenin %20,1'i (toplam 252,11 KB — `check-bundle-budget.mjs` ile aynı hesap, dist'ten yeniden doğrulandı; bütçe `BUDGET_BYTES = 260 * 1024`).
- Sürümler arası vekil ölçüm (yayımlanmış küçültülmüş UMD paketi, gzip-9): 2.110.9 → 52 711 B; 2.111.0 → 53 594; 2.112.0 → 53 674; 2.112.4 → 54 278; 2.113.0 → 54 339; 2.114.0 → 54 394; 2.115.0 → 54 728; 2.116.0 → 55 280; 2.117.0 → 55 255; 2.117.3 → 55 340; 2.118.0 → 55 421. Toplam +2 710 B gzip (+10 155 B ham). Uygulama parçası UMD'nin %98,2'si (ağaç sallama neredeyse hiç iş yapmıyor) → TAHMİNİ yeni toplam ≈ 252,11 + 2,67 ≈ **254,8 KB**; bütçe boşluğu 7,89 → ≈ 5,2 KB. Kesin değer yalnız `npm run build && npm run check:bundle` ile ölçülür [DOĞRULANAMADI: build yasak].
- Sıçramanın kaynağı: 2.111.0 (+0,9 KB, PKCE yuvaları), 2.112.4 (+0,6), 2.115–2.116 (+0,9: recovery codes, storage lifecycle, getOpenApiSpec), diğerleri küçük.

### 2.7 Açık hatalar (hedef sürümde)

`supabase/supabase-js` açık sorunlar (2026-09-22 sonrası, bug): #2779 `signOut({scope:'global'})` uzak çıkış başarısızsa yerel oturumu siliyor (sorun metni: "Since @supabase/auth-js 2.110.2" → mevcut 2.110.9'da da var, 2.118.0 yeni getirmez); #2755 postgrest `timeout` + abort; #2743 `auth.admin` `throwOnError`. 2.118.0 için "regresyon" bildirimi bulunamadı (`2.118` aramasında 0 sonuç). https://github.com/supabase/supabase-js/issues/2779

### 2.8 Sonuç

Yüzey uyumlu; kod değişikliği gerekmiyor. Göç: `npm install @supabase/supabase-js@^2.118.0` (aralık alt sınırı da yükselir), kilit dosyasında 6 satır; sonra `typecheck`, tam vitest, `build + check:bundle` (bütçe yeniden ölçülür), e2e'de realtime (iletisim, platform duyuru) ve yükleme senaryoları. Edge Function tarafı ayrı (bölüm 4).

## 3. Supabase CLI 2.116.0 → 2.122.0

### 3.1 Mimari (kritik ön bilgi) [KOD]

- npm `supabase@2.116.0` ve `@2.122.0` aynı biçimde: `bin: dist/supabase.js` (küçük TS kabuğu, unpackedSize 12 090 → 11 712 B) + platforma özgü `@supabase/cli-<platform>` isteğe bağlı bağımlılığı (linux-x64 140,8 → 154,1 MB; windows-x64 143,8 → 155,6 MB açılmış). `engines` yok. `postinstall` yok.
- "Go→TypeScript port is complete (CLI-1970)" — `apps/cli/docs/go-cli-porting-status.md` HER İKİ sürümde de: `start / stop / status / db reset / test db / db push / functions deploy / link / secrets` TypeScript'te yerli; Go'da yalnız `db diff --use-pg-schema`, `db branch`, `db remote changes`, `gen keys`, `functions download --legacy-bundle` kaldı. Yani Go `ApplyApiPrivileges` kodunu (varsayılan "unset → revoke") ÇALIŞTIRMIYORUZ; etkin olan TS `applyApiPrivileges`.
- 2.116.0'daki `apps/cli/src/legacy/...` dizini 2.117.0'da `apps/cli/src/commands/...` + `command-internal/` altına taşındı (yeniden adlandırma / refaktör). "Stack" (deneysel yerel yığın) varsayılan DEĞİL: `SUPABASE_EXPERIMENTAL_STACK=1|0` ya da `[experimental] stack = true`; ayarsız → `legacy` (Docker) — `command-internal/stack-backend.ts` / `project-state-mode.ts`. Sürüm notlarındaki "stack …" maddeleri (konteyner adlandırma #6867/#6870, Docker Desktop #6887/#6921, geçit #6925/#7075, supabase.lock #7195 …) bizi ETKİLEMEZ.

### 3.2 Sürüm notları (2.117.0 … 2.122.0), sınıflandırma [NOT]

Kaynaklar: https://github.com/supabase/cli/releases/tag/v2.117.0 · v2.118.0 · v2.119.0 · v2.120.0 · v2.121.0 · v2.122.0 (hepsi okundu).

- **2.117.0 (2026-09-07):** deneysel Workers, `config diff/pull`, `@supabase/config` paketi, `SUPABASE_USE_SLIM_IMAGES` (GHCR dar imajlar; isteğe bağlı), "Bundled pg-delta as standard", `SUPABASE_API_*` ezmeleri, PowerShell uyarısı, **"Auth email `content_path` restricted to project root (#6489)"**. → Bizi: yalnız `content_path` (aşağıda 3.3). Diğerleri kullanılmıyor.
- **2.118.0 (2026-09-25):** `pull`, deneysel `stack *`, `whoami`, `notebooks`, `gen types` yerli; **"Content paths enforced within project root (#6498)"**, "Large SQL blocks no longer stall `db reset` (#6697)", "Docker daemon stalls won't block `db start` (#6530)", `--workdir` üst projeye tırmanmaz (#6497), yerel auth ezmeleri (#6523), "Only verifying SSL modes treated as local TLS demand (#6664)". → `db reset` / `start` iyileştirmeleri olumlu; geri kalan stack / kullanılmayan komut.
- **2.119.0 (2026-09-30):** Studio MCP, Docker Desktop (stack), OrioleDB yapılandırması kararlı (`db.orioledb_version`), **"Escape sequences in quoted strings no longer split incorrectly (#6906)"**, "Function `deno.json` files loaded as Deno configuration (#6907)" (YALNIZ stack), "Mailpit database isolated per stack (#6901)" (stack), "Local functions read request bodies before responding (#6830)". → SQL bölücü düzeltmesi: depodaki 267 migration + seed'de `E'...\'...'` kalıbı YOK (iki eşleşme `--` yorum satırındaki "E2E'sinde") → etkisiz.
- **2.120.0 (2026-10-06):** kalıcı günlükler / OTLP (stack, isteğe bağlı), kısa kimlikler (stack), güncelleme denetimi önbelleği `~/.supabase/cli-latest`, "`stop --no-backup` now prunes migra cache" (#6982), `@supabase/typegen 0.2.2`, `pg-delta 1.0.0-alpha.57`. → etkisiz / olumlu.
- **2.121.0 (2026-10-14):** `db.orioledb_version`, `stack destroy` çoklu, "Heads-up: deprecated config, env vars and import maps will be removed in the next major version — the CLI now warns (#7154)", `functions serve` etkileşimsiz ortamda `stream-json` (#7027), `supabase stop` eşzamanlı Docker prune'u bekler (#7143), `db pull`/`domains` bayrak uyarıları (#7115). → #7154 ayrıntısı 3.3'te.
- **2.122.0 (2026-10-23):** `supabase/supabase.lock` (stack), PGSSL* ayarları `db push --linked` / `pg_dump` (#7261/#7266), `--help` jeton izinleri (#7268), yapılandırma hataları satırı gösterir (#7267), **"Heads-up: the default target is changing" (#7186)**, **"`functions deploy --use-api` uploads multiline dynamic imports (#7282)"** (varsayılan paketleme Docker; biz dinamik `import()`'ları tek satırda yazıyoruz → etkisiz), Podman düzeltmeleri.
  - #7186 gövdesi: `db push` hedef seçici (`--linked/--local/--db-url/--project-ref`) olmadan çalışınca stderr'e bir kez: "supabase db push will target the local database by default in the next major version. Pass --linked to keep targeting the linked project." Çıkış kodu / stdout / hedef DEĞİŞMEZ. `saas-deploy.yml` adımı `npx -y $SUPABASE_CLI db push` (seçicisiz) → uyarı çıkar (zararsız); kalıcı çözüm `--linked` (2.116.0'da da geçerli, davranışsız).
- 2.123.0-beta.3 (2026-10-26) hazırlıkta: 21 commit, çoğu stack imaj yükseltmesi (postgres 17.11.0.007, realtime v2.147.4, storage v1.84.23, studio 2026.10.26 …). Legacy `Dockerfile` bu katalogdan ÜRETİLİYOR (dosya başlığı: "generated from packages/stack/src/Artifacts.ts") → her CLI sürümü yeni bir imaj kümesi demektir.

### 3.3 `supabase/config.toml` karşılaştırması [ÖLÇÜM]

- Yöntem: CLI'nin yayımladığı JSON şemaları (`apps/docs/public/cli/config.schema.json` v2.116.0 ve v2.122.0) ile depodaki `supabase/config.toml`, Python `tomllib` + kendi yazdığım küçük doğrulayıcıyla (`ham-cli/araclar-py/cfg_dogrula.py`) karşılaştırıldı; doğrulayıcı önce bilerek bozuk bir TOML ile sınandı (bilinmeyen anahtar + tür hatası yakalandı).
- Sonuç: v2.116.0 şemasına karşı 0 sorun; v2.122.0 şemasına karşı **0 sorun**, 1 "deprecated" işareti: `experimental.orioledb_version` ("Deprecated: use `db.orioledb_version` instead"). Depodaki değer BOŞ dize (`""`) → yükleyici (`packages/config/src/io.ts` `promoteOrioleDBVersion`) boş değerde uyarı VERMEDEN anahtarı düşürür (`warned: false`) → sessiz. İsteğe bağlı temizlik: satırı `[experimental]` altından silmek.
- `[local_smtp]` (eski `[inbucket]` değil — #7154 `[inbucket]` için v3 uyarısı verir; biz yeni adı kullanıyoruz), `[edge_runtime] deno_version = 2`, `[experimental.pgdelta] enabled = true` (alan şemada duruyor), `[auth.mfa.*]`, `[auth.oauth_server]`, `[storage.vector]`, `[functions.<ad>] verify_jwt` — hepsi şemaya uyuyor.
- Şablon farkları (`pkg/config/templates/config.toml` 2.116.0 → 2.122.0): yalnız `db.orioledb_version` eklendi, `experimental.orioledb_version` şablondan çıktı, SMS test OTP yorumu (ülke kodu), pg-delta `format_options` yorumu. Yeniden adlandırılan / kaldırılan anahtar YOK.
- `content_path` (3 şablon: `./emails/davet.html`, `dogrulama.html`, `sifre-sifirlama.html` — dosyalar depo kökünde var): #6489 / #6498 gövdesi: "`content_path` is now confined to the project root … (relative `..` escape or an absolute path elsewhere on disk) aborts before the file is read". Uygulama (`command-internal/path-containment.ts`): hem aday hem kök `realpathSync` ile kanonikleştirilir, `path.relative` ile karşılaştırılır → Windows sürücü harfi büyük/küçük ve Türkçe karakterli yol (`E:\Proje\Kayıt`) iki taraf için aynı kanonik biçime gelir; kök içindeki yol → kabul. `start` bu kontrolü Docker'dan ÖNCE hepsi için yapar; `db/migration/status/stop/functions deploy` aynı doğrulamayı çalıştırır.
- `auto_expose_new_tables` (yorum satırı) → bölüm 3.5.

### 3.4 Yerel imajlar (CLI'nin kataloğu) [KOD + ÖLÇÜM]

Kaynak: `apps/cli-go/pkg/config/templates/Dockerfile` @v2.116.0 ve @v2.122.0 (https://github.com/supabase/cli/blob/v2.122.0/apps/cli-go/pkg/config/templates/Dockerfile). 2.116.0 sütunu yerelde `docker images` / `docker ps` ile DOĞRULANDI (çalışan konteynerler tam bu etiketlerde). Sıkıştırılmış çekim boyutu `docker manifest inspect` (linux/amd64 katman toplamı):

| Servis | 2.116.0 | 2.122.0 | Sıkıştırılmış (MiB) |
|---|---|---|---|
| postgres | 17.6.1.165 | 17.11.0.006 | 353 → 351 |
| gotrue (auth) | v2.196.0 | v2.197.0 | 28 → 29 |
| postgrest | v16.1 | v16.5 | 6 → 20 |
| realtime | v2.129.3 | v2.147.1 | 125 → 119 |
| storage-api | v1.70.3 | v1.84.19 | 232 → 240 |
| edge-runtime | v1.74.3 | v1.77.8 | 372 → 375 |
| studio | 2026.08.17-sha-0c1da8f | 2026.10.19-sha-b375769 | 313 → 339 |
| mailpit (inbucket adı) | v1.30.2 | v1.31.3 | 13 → 14 |
| postgres-meta | v0.98.0 | v0.100.0 | 103 → 109 |
| kong | 2.8.1 | 2.8.1 | 47 → 47 |
| pg_prove (test db) | 3.36 | 3.36 | — |
| logflare / vector / supavisor / imgproxy | 1.50.4 / 0.53.0 / 2.9.7 / v3.8.0 | 1.50.15 / 0.58.0 / 2.9.13 / v3.26.0 | analytics, havuz ve görüntü dönüşümü KAPALI → çekilmez |

Toplam (10 imaj): 1 592 → 1 643 MiB sıkıştırılmış (+51 MiB, %3). Yerelde `docker system df`: 42 imaj / 27,86 GB (18,85 GB geri kazanılabilir), C: sürücüsünde 179 GB boş → yeni küme için yer sorunu yok. Postgres ana sürümü 17 sabit (`db.major_version = 17`).

#### 3.4.1 Servis sürümü notları (yalnız bizi ilgilendirenler)

- **PostgreSQL 17.6 → 17.11** (https://www.postgresql.org/docs/release/17.7/ … /17.11/): hepsi "A dump/restore is not required"; 17.11 güvenlik ağırlıklı (örn. mantıksal çözümleme için `output_plugin_libraries` izin listesi — Supabase imajı `postgresql.conf.j2`'de `output_plugin_libraries = 'pgoutput, test_decoding, wal2json'` ekledi, Realtime wal2json çalışır; "Invalidate role-dependent cached plans after role changes" RLS için doğruluk düzeltmesi; "Check for USAGE privilege on data types …"). tzdata 2025c → 2026c. Davranışsal kırıcı madde bulunmadı; pgTAP'te tek tek ölçülmeli.
- **supabase/postgres imajı 17.6.1.165 → 17.11.0.006** (https://github.com/supabase/postgres/compare/17.6.1.165...17.11.0.006, 102 commit): `migrations/db/init-scripts` DEĞİŞMEDİ (pg_default_acl başlangıç durumu aynı); yeni imaj migration'ları: `20260923021047_update_pgrst_watch_triggers.sql`, `20261016000001_search_path_for_supa_functions.sql` ve değişen `20260730000000_revoke_trigger_on_cron_tables_from_postgres.sql` (`revoke trigger on cron.job_run_details from postgres cascade`; `cron.job` SELECT-only kalır). Uzantılar: yalnız pg_graphql 1.6.2 eklendi; pgtap / pg_cron 1.6.4 / pg_net / vault / pgsodium aynı. Bu imaj migration'ları yalnız TAZE bir küme başlatılınca çalışır (mevcut hacimde çalışmaz).
- **GoTrue v2.196.0 → v2.197.0** (https://github.com/supabase/auth/releases/tag/v2.197.0): MFA recovery codes (yapılandırmayla kapalı), `one_time_tokens.expires_at` sütunu, SCIM tabloları (auth şeması), OAuth ölçümleme. Kayıt / e-posta onayı / `user_already_exists` (G110) mantığına dokunan madde yok. CLI 2.122.0 GoTrue'ya `GOTRUE_DB_MAX_POOL_SIZE=10` / `GOTRUE_DB_MAX_IDLE_POOL_SIZE=10` ortam değişkenlerini ek olarak verir [KOD] (e2e paralelliğinde ölçülmeli).
- **Realtime v2.129.3 → v2.147.1** (100 sürüm; hepsi okundu, ham: `ham-cli/svc/realtime-compact.txt`): yeni tenant migration'ları `20260714120000_add_broadcast_persistence`, `…0914120000_delegate_messages_grants_to_postgres`, `…0916120000_allow_postgres_to_delegate_realtime_schema_usage`, `…0922120000_revoke_realtime_schema_grant_option_from_realtime_admin`, `…0925120000_restore_messages_base_grants`, `…0928120000_add_list_changes_sync`, `…1002120000_add_authorize_function`, `…1008120000_authorize_read_probes_single_partition`, `…1009120000_messages_clock_timestamp_defaults`; **v2.141.0 "use postgres function to authorize private channels"** + v2.143.2. Bizi: G86 özel yayın kanalı (`platform-duyuru`): `realtime.authorize(...)` yeni fonksiyonu rolü / `realtime.topic` / JWT'yi ayarlayıp `realtime.messages` üstünde RLS ile probe satırı okur → mevcut politikamız (`platform_duyuru_dinle`, `realtime.topic() = 'platform-duyuru' and extension = 'broadcast'`) anlamsal olarak aynı çalışmalı [KOD okuması]; politika EKLEYEN Realtime migration'ı yok (pgTAP 126 #11 "SELECT dışı politika yok" korunur). `postgres`'e `realtime.messages` üstünde GRANT devri eklendi (migration'ımız `postgres` olarak `create policy` yapıyor → daha izinli). Kesin sonuç yalnız `db reset` + 126 + e2e ile [DOĞRULANAMADI].
  - Ayrıca: v2.147.1 "record Postgres Changes subscribers only after the subscription transaction commits", v2.130.0 "pg changes able to wait on subscription" → `SUBSCRIBED` zamanlaması iyileşir (e2e `data-realtime` bekleyişi için olumlu).
- **Storage v1.70.3 → v1.84.19** (https://github.com/supabase/storage/releases; ham: `ham-cli/svc/storage-compact.txt`): yeni tenant migration'ları `0062`–`0074` (nesne sürümleme sütunları `buckets.versioning_status`, `objects.is_versioned/…`; `0073-revoke-grants-to-unused-operations`: `REVOKE TRUNCATE, REFERENCES, TRIGGER (+MAINTAIN) … FROM anon, authenticated` ve `ALTER DEFAULT PRIVILEGES IN SCHEMA storage REVOKE …`). pgTAP'te `storage`/`realtime`/`auth` şemaları için ACL assert'i YOK (grep ile: 0); `storage.objects` üzerinde yalnız `pg_policies` sayımları var → etkilenmez. Davranış: v1.77.3 / v1.77.10 MIME doğrulaması ("ignore media type parameters when checking allowed_mime_types", "improve mime-type validation"), v1.79.15 indirme `Content-Disposition` RFC 6266 / 8187 kodlaması, v1.84.10 "enforce bucket file size byte limit on chunked binary uploads", v1.79.7 / v1.84.19 dosya boyutu sınırları → yükleme e2e'leri (medya, belge, dekont, bülten, destek eki) ve `createSignedUrl(path, 3600, { download })` ile indirme adı ölçülmeli.
- **PostgREST v16.1 → v16.5** (https://github.com/PostgREST/postgrest/releases/tag/v16.5): yalnız düzeltmeler (`PGRST303 JWT issued at future` gidermesi v16.3, `Prefer: timezone` doğrulaması v16.5). Etkisiz.
- **edge-runtime v1.74.3 → v1.77.8** (https://github.com/supabase/edge-runtime/releases/tag/v1.77.8): 15 sürüm, yalnız düzeltme / küçük özellik; `Cargo.toml` içinde `deno_core 0.324.0, deno_graph 0.86.3, deno_ast 0.44.0, deno_config 0.39.3, deno_lockfile 0.23.2` iki etikette AYNI → gömülü Deno (çalışan konteynerde `deno 2.1.4`) değişmez. `functions deploy` paketleyici imajı da bu etiket (bölüm 3.6).
- **Mailpit v1.30.2 → v1.31.3** (https://github.com/axllent/mailpit/releases): API v1 değişmedi; `/api/v1/search?query=to:"…"` ve `/api/v1/message/{ID}` (e2e `helpers/mailpit.ts`) için kırıcı madde yok; v1.31.2 "Re-quote local-parts in API JSON responses" yalnız alıntı gerektiren yerel parçaları etkiler. Konteyner adı `supabase_inbucket_<project_id>` AYNI (`mailpit.service.ts`: "Kept as 'inbucket'").

### 3.5 Data API varsayılan ayrıcalıkları (`api.auto_expose_new_tables`, G40 bekçisi) [KOD + NOT]

- Etkin kod (TS) HER İKİ sürümde aynı satır: `if (Option.getOrElse(autoExposeNewTables, () => true)) return;` — v2.116.0 `legacy/shared/db-bootstrap/db-setup.ts` (`legacyApplyApiPrivileges`), v2.122.0 `command-internal/db-bootstrap/db-setup.ts` (`applyApiPrivileges`; doc: "unset and `true` are both a no-op (keeps the bundled initial-schema grants); an explicit `false` execs START_REVOKE_API_PRIVILEGES_SQL"). Config okuyucusu: "absent → `None` (never false)". Yani yapılandırma anahtarı AYARSIZ (bizim durum) → `start` ihtiyatlı REVOKE çalıştırmaz → 2.116.0 ile 2.122.0 arasında bu eksende DEĞİŞİKLİK YOK; G39/G40'ta kırılan sürüklenme (2.114.0 → 2.116.0) bu geçişte tekrarlanmaz.
- Bağlam: https://github.com/supabase/cli/pull/6337 (2026-08-26, 2.116.0) "intentionally restored the TypeScript CLI fallback to `true` … to match current Cloud behavior"; Go yolu (`ApplyApiPrivileges`: "unset → revoke", uyarı: "api.auto_expose_new_tables is deprecated and will be removed on 2026-10-30") kasten dokunulmadı ve artık çalıştırılmıyor. Sorun https://github.com/supabase/cli/issues/7286 (2.121.0'da "unset → auto-expose, regresyon" iddiası; 2026-10-27'de KAPANDI, düzeltme PR'ı #7313 birleştirilmeden otomatik kapandı); bakımcı yorumu (avallete, 2026-10-27 07:37): "The cloud default hasn't changed yet, as the rollout caused issues for some users. We're working on a revised timeline …". → **2026-10-30 kaldırma tarihi (config.toml yorumunda ve CLI uyarısında geçen) KESİN DEĞİL; ileride (2.123+) 'unset → revoke' yönünde yeni bir sürüklenme olabilir.** Bu nedenle hedef olarak 2.122.0 (tanıdık davranış) güvenlidir; "en son" sürüme körü körüne atlanmamalı.
- Son durum ayrıca depodaki migration'la (`20260828260000_g40_grant_paritesi.sql`) kapalı modele çekildiği için bekçi 95'in assert'leri (1: `pg_default_acl(postgres, public)` r/f/S'de anon/authenticated grantee yok; 2: kör-tarama sigortası) başlangıç durumundan bağımsızdır; imaj `init-scripts` değişmediğinden başlangıç da aynıdır. Yine de 149 dosya / 7 197 test koşulmadan "geçer" denemez.

### 3.6 Davranış ayrıntıları (kapılar için)

- Konteyner adları (legacy): `supabase_<servis>_<project_id>` (örn. `supabase_db_anaokulu`, `supabase_edge_runtime_anaokulu`, `supabase_inbucket_anaokulu`) — çalışan yığında doğrulandı; #6867 / #6870 yalnız stack (`supabase-<proje>-<servis>-<12 hex>`). `saas-e2e.yml` içindeki `docker logs $(docker ps -q -f name=supabase_edge_runtime)` ve `docker restart supabase_edge_runtime_anaokulu` alışkanlığı GEÇERLİ kalır.
- `status -o env`: `KEY="VALUE"` satırları, `API_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `PUBLISHABLE_KEY`, `JWT_SECRET` … (v2.122.0 `status/SIDE_EFFECTS.md`); eski `INBUCKET_URL` için stderr'e "deprecated … use MAILPIT_URL" uyarısı, stdout değişmez → `saas-e2e.yml`'deki `grep '^API_URL=' | cut -d'"' -f2` aynen çalışır.
- Edge ortam dosyası: `start` için `envFile: Option.none()` → varsayılan `supabase/functions/.env` (`BEACON_MODE=test` mekanizması) okunur (`serve.ts` varsayılan yol) — her iki sürümde aynı.
- Kong şablonu `kong.yml.ts` iki sürümde birebir aynı (yalnız ad / yorum).
- `start` pg-delta katalog ısıtması: 2.116.0 `db-setup.ts` 7. adım (`legacyTryCacheMigrationsCatalog`, `[experimental.pgdelta] enabled = true` ile tetiklenir); 2.122.0'da adım YOK (#6487). CI günlüğünde seed ile "Starting containers" arası 80 ms → adım fiilen koşmuyordu; etkisiz.
- `test db`: pg_prove imajı `supabase/pg_prove:3.36` (değişmedi), "NOTESTS" doğrulaması iki sürümde var.
- `functions deploy` (v2.122.0 `functions/deploy/SIDE_EFFECTS.md`): "Bundles locally with Docker by default (`--use-docker` defaults to true and is hidden); `--use-api` selects server-side bundling"; paketleyici imajı edge-runtime (ECR → GHCR → Docker Hub sırası). Gerçek deploy günlüğü (koşu 40458547777, CLI 2.116.0): ECR "Data limit exceeded" + 4 s / 8 s yeniden deneme → GHCR'den çekildi; çoğu EF için "No change found in Function: …". Yeni paketleyici imajı (v1.77.8) ve olası ESZIP bayt farkları nedeniyle ilk deploy'da 26 fonksiyonun tamamı yeniden dağıtılabilir [ÇIKARIM].
- `functions deploy` / `start` / `stop` / `status` yapılandırmayı `Config.Validate` ile doğrular (geçersiz config erken düşer) → bölüm 3.3 sonucu sayesinde sorun beklenmiyor.

### 3.7 Kapılar, sıra, süre, geri dönüş

Önerilen sıra (hepsi `cd "e:/Proje/Kayıt"`, temiz çalışma ağacı, ayrı commit):

1. Önkoşul: disk (yeni imaj kümesi ≈ +8 GB açılmış), `docker ps` temiz. Eski yığın: `npx -y supabase@2.116.0 stop --no-backup` (veri hacimleri, Deno önbelleği dahil silinir; yerel DB zaten migration + seed'den yeniden üretilir).
2. `npx -y supabase@2.122.0 start` (taze küme; CI'ya benzer). Beklenen: 14 imaj çekimi (~1,6 GiB sıkıştırılmış), "Started supabase local development setup". Kırabilecek: Windows raporları (3.8), `content_path` doğrulaması, Docker disk.
3. `npx -y supabase@2.122.0 status -o env` → `API_URL` / `ANON_KEY` anahtarları.
4. `npx -y supabase@2.122.0 db reset` → postgres 17.11 imaj migration'ları + GoTrue / Realtime / Storage tek-seferlik migration'ları + 267 migration + seed. Kırabilecek: `realtime.messages` yetkileri / politika (G86), Storage `0073` (revoke), SQL bölücü (etkisiz bulundu).
5. `npx -y supabase@2.122.0 test db` → beklenen `Files=149, Tests=7197, Result: PASS`. Önce şunlara bakılır: `95_g40_grant_paritesi`, `126_g86_platform_duyuru_realtime`, `27_messages`, `139_g105_abonelik_suresi` (storage politikaları), `76 / 78` (bucket MIME / boyut), `133_g91`.
6. `npm run build` (yeni yığının `.env`'iyle) + `npm run test:e2e` (74 test / 36 spec). Kırabilecek: realtime özel kanal yetkisi, yükleme / indirme (MIME, boyut, Content-Disposition), Mailpit e-posta onayı (G110), EF `npm:` çözümlemesi (Deno önbelleği — bölüm 4), `kura-kabul` (BEACON_MODE).
7. Pin commit'i (tek commit): `saas-ci.yml`, `saas-deploy.yml`, `saas-e2e.yml` (+ `db push --linked` önerisi), `CLAUDE.md`, `teknik-mimari.md` (§12.1, §12.2; §4.6 ve §19 tarihçe KALIR), `apps/web/e2e/global-setup.ts` + `kura-kabul.spec.ts` ileti metinleri, betik / SQL yorumları, hafıza kaydı.
8. `dev` push → CI soğuk koşucu: temel çizgi (koşu 40455774796, 2026-10-27): `supabase start` 05:51:53 → 05:54:17 = 2 dk 24 sn; `test db` 37 sn (pg_prove 19 sn, `Files=149, Tests=7197`); vitest 18,6 dk; toplam ≈ 23 dk. Sonra `saas-e2e` elle tetik.
9. Deploy prova edilemez (`main` push'unda koşar): ilk deploy'u izle (`link` ilk adım → jeton / izin sorunu hemen düşer); hazır geri-alma commit'i.

Geri dönüş: pin commit'ini geri al; yerelde `npx -y supabase@2.122.0 stop --no-backup` (2.122.0 ile başlatılan yığın aynı sürümle durdurulur) ardından `npx -y supabase@2.116.0 start`. Postgres ana sürümü 17 sabit; mevcut 17.11 hacmiyle 17.6 imajını açmak pratikte çalışır ama resmî olarak desteklenmez → `--no-backup` ile hacmi silip yeniden üretmek güvenli yoldur. Eski imajlar `docker images`'ta kalır (budanmazsa) → yeniden indirme gerekmez. CI'da kalıcı durum yok.

### 3.8 Açık CLI sorunları (2.122.0) [NOT]

- https://github.com/supabase/cli/issues/7344 "Windows: Supabase CLI start fails when no Supabase containers exist" (Windows 11, `npx supabase@latest`, taze klasör: "supabase start is already running … container is not running"; `NotFound: FileSystem.readFile (~/.supabase/profile)`). Bu makinede `C:\Users\omrko\.supabase\profile` DOSYASI YOK (yalnız `telemetry.json`, `traces`) → senaryo yeniden üretilebilir olabilir [DOĞRULANAMADI; tek rapor, yanıtsız].
- https://github.com/supabase/cli/issues/7339 "prunes local Docker network before database container creation on Windows/WSL2" (tek gözlem, yeniden üretilemedi).
- https://github.com/supabase/cli/issues/7329 Smart App Control Windows ikilisini engelliyor — bu makinede `VerifiedAndReputablePolicyState = 0` (KAPALI) → etkilemez; GitHub koşucuları Linux.
- Linux CI için açık regresyon bulunamadı.

### 3.9 Pin'in geçtiği canlı yerler (2.116.0)

`.github/workflows/saas-ci.yml` (env + G40 açıklama bloğu), `saas-deploy.yml`, `saas-e2e.yml`; `CLAUDE.md` ("Yerel Supabase komutları sürüme pinli"); `teknik-mimari.md` §12.1 / §12.2 (+ §4.6 ve §19 tarihçe); `apps/web/e2e/global-setup.ts` (hata iletileri), `apps/web/e2e/kura-kabul.spec.ts` (ileti), `apps/web/scripts/buton-tarama.mjs` (yorum), `.claude/araclar/zengin-tohum.sql` (Fable aracı), `supabase/perf/g60_audit_kapsam_olcum.sql`, `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` (yorumlar), `supabase/migrations/20260828260000_g40_grant_paritesi.sql` (uygulanmış migration — tarihsel, DEĞİŞTİRİLMEZ). Hafıza: `supabase-cli-default-acl-suruklenmesi`.

## 4. Edge Function belirteçleri

- Envanter [KOD]: `supabase/functions` altında `deno.json`, `deno.lock`, `import_map*.json`, `package.json` YOK; `https://` / `jsr:` ithalatı yok. `npm:@supabase/supabase-js@2`: 26 `index.ts` + 5 `_shared` dosyası (`idempotency.ts`, `magic-bytes.ts`, `pdf-yazici.ts`, `rate-limit.ts`, `rol.ts`) = 31 ithalat + 1 yorum anışı (= 32 yer). `npm:pdf-lib@^1.17.1`: `manage-attendance-alerts/index.ts`, `document-pdf/makbuz.ts` (tip), `_shared/pdf-yazici.ts` (tip + `typeof import` + dinamik `import`); `npm:@pdf-lib/fontkit@^1.1.1`: `manage-attendance-alerts/index.ts` (statik) ve `_shared/pdf-yazici.ts` (dinamik); EK olarak `npm:exceljs@4.4.0` (`platform-admin/export-xlsx.ts`, dinamik, TAM sürümlü).
- Çözümlenen sürüm [ÖLÇÜM]:
  - **CI `deno check */index.ts`** (koşu 40455774796): günlükte `Download …/@supabase/supabase-js/-/supabase-js-2.118.0.tgz`, `auth-js / functions-js / postgrest-js / realtime-js / storage-js-2.118.0`, `phoenix-0.4.5`, `iceberg-js-0.8.1`, `pdf-lib-1.17.1`, `fontkit-1.1.1`, `@opentelemetry/api` yalnız paket bilgisi → 26 EF'in tip denetimi 2.118.0'a karşı YEŞİL geçti (kilitsiz, her koşuda taze çözümleme).
  - **Yerel edge-runtime** (`supabase_edge_runtime_anaokulu`): Deno önbellek hacmi `/root/.cache/deno/npm/registry.npmjs.org/@supabase/supabase-js/` altında YALNIZ `2.111.0` → yerel EF çalışma zamanı eski sürümde DONMUŞ (hacim `stop --no-backup` ile ya da `docker volume rm supabase_edge_runtime_anaokulu` ile silinene dek). Gömülü Deno 2.1.4.
  - **Prod deploy** [ÇIKARIM]: Resmî blog (https://supabase.com/blog/edge-functions-node-npm, 2023-12-12): "When deploying a Function, we serialize its module graph into a single file format (an eszip) … the Edge Function's npm modules are self-contained within the eszip." CLI Docker paketlemesi her deploy'da taze Deno önbelleğiyle `@2`'yi en yeni 2.x'e çözer; 2026-10-27 deploy'unda 24/26 fonksiyonda "No change found" → önceki paket (≥ 2026-10-19 deploy'u, 2.118.0 yayınından sonra) aynı çözümlemeyi içeriyordu → prod büyük olasılıkla ZATEN 2.118.0.
  - Resmî dokümantasyon (https://supabase.com/docs/guides/functions/dependencies) `npm:` çözümlemesini, `@2` yüzmesini, `deno.lock` honorunu ve sabitleme önerisini ANLATMIYOR [DOĞRULANAMADI]; "Each function should have its own `deno.json`" öneriyor. `deno.lock`'un `functions deploy` Docker paketlemesinde dikkate alınıp alınmadığı doğrulanamadı (gömülü `deno_lockfile 0.23.2` var, ama deploy davranışı yazılı değil).
- Sapma: tarayıcı 2.110.9 (→ 2.118.0), EF yerel 2.111.0, EF CI / prod 2.118.0. Öneri (karar kullanıcıda): 32 yeri `npm:@supabase/supabase-js@2.118.0` olarak sabitlemek ve `package.json` ile eşitliği bir bekçi testiyle denetlemek; yerel Deno önbelleği tazelenmeli. Sabitleme yeni bağımlılık DEĞİL ama 32 satırlık değişikliktir.
- pdf-lib 1.17.1: son yayın 2021-11-06, son ana dal commit'i 2021-11-12, 318 açık sorun; `@pdf-lib/fontkit 1.1.1` 2020-11-28 → fiilen bakımsız (güvenlik yaması beklenmemeli). Aktif çatal `@cantoo/pdf-lib` 2.11.1 (2026-09-15) mevcut — yeni bağımlılık olduğundan YALNIZ not (bu turda önerilmez). exceljs 4.4.0 (2023-10-19) son kararlı; `uuid@8.3.2` uyarısı yalnız v3/v5/v6 + buf için, exceljs `uuidv4()` kullanır (EF paketinde de aynı).

## 5. Deno (CI)

- Girdi önermesi ("2.9.6 zaten son") DÜZELTME: https://dl.deno.land/release-latest.txt → `v2.9.8`; https://github.com/denoland/deno/releases/tag/v2.9.8 (2026-10-21), v2.9.7 (2026-09-16); npm `deno` sarmalayıcısının `latest`'i 2.9.6'da kalmış (2.9.7 / 2.9.8 npm'de YOK: `npm view deno@2.9.8` → E404). 
- 2.9.7 / 2.9.8 notları: yalnız düzeltme (`deno check` / npm çözümlemesiyle ilgili kırıcı madde yok).
- Etki: yalnız CI'da `deno check */index.ts` (çalışma zamanı değil: edge-runtime'ın gömülü Deno'su 2.1.4). `teknik-mimari.md` yerel reçetesi `npx -y deno@2.9.6 check` "CI ile aynı sürüm" ilkesine dayanıyor; CI 2.9.8'e çıkarsa npm üzerinden aynı sürüm KURULAMAZ → ilke bozulur (yerel yol: Deno'yu başka yolla kurmak). Düşük değer / küçük sürtünme → isteğe bağlı.

## 6. Öneri

- supabase-js 2.118.0: **şimdi** (düşük riskli minor koşusu). Koşu sonunda `check:bundle` yeniden ölçülmeli (tahmini 254,8 KB < 260); diğer grupların (react-router, lucide vb.) bütçe payı birlikte değerlendirilmeli.
- CLI 2.122.0: **ayrı koşu**. Gerekçe: (1) altyapı kapısı — vitest ile doğrulanamaz; 14 imaj + 267 migration + 149 pgTAP dosyası + e2e gerekir (G39/G40 dersi: tek değişken); (2) 2.123.0 çıkmak üzere (beta.3 10-26) ve bakımcılar Data API varsayılanı için "revised timeline" diyor; (3) 2.122.0'a özgü 3 açık Windows raporu — yerel doğrulama Windows 11'de yapılacağı için birkaç gün oturması akıllıca; (4) acil güvenlik baskısı yok (üretim Supabase tarafından yönetiliyor; yerel yığın geliştirme / CI amaçlı). Yine de ertelenmemeli: eski imaj kümesi her hafta daha eski (PG 17.6 → 17.11 güvenlik düzeltmeleri, Realtime / Storage hatları); hedef: 2.123.0 çıkmışsa notları yeniden okunup `unset → revoke` yönünde sürüklenme olmadığı doğrulanırsa o, aksi hâlde 2.122.0.
- Deno 2.9.8: isteğe bağlı, CLI koşusuna ya da CI-araç dalgasına eklenebilir (yerel reçete sorunu nedeniyle zorunlu değil).
- EF belirteçleri: sabitleme kararı kullanıcıda; pdf-lib değişmez.
