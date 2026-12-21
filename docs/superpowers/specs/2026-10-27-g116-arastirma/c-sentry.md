# G116 — Sentry grubu ön araştırma notları (Sonnet-A)

Grup: **@sentry/react 10.69.0 → 11.9.0** ve **@sentry/vite-plugin 5.4.0 → 11.9.0**
Tarih: 2026-10-27 · HEAD `114e2efa` · yalnız araştırma (depo salt-okunur; hiçbir şey kurulmadı, derlenmedi, test edilmedi)

> Okuma kılavuzu: önce "0. Karar özeti"; ayrıntı için aşağı inilir. Her iddianın yanında birincil kaynak vardır.
> `(kod)` = paket tarball'ı registry'den indirilip scratchpad'de açıldı ve KAYNAK OKUNARAK doğrulandı.
> `(d.ts)` = tip bildirimi okundu, `tsc` KOŞULMADI.

---

## 0. Karar özeti

| Konu | Sonuç |
|---|---|
| Hedef sürümler var ve kararlı mı? | Evet. npm `latest` = `@sentry/react@11.9.0` (2026-10-23) ve `@sentry/vite-plugin@11.9.0` (2026-10-23). 11.0.0 = 2026-09-23 (5 hafta, 9 minör). `deprecated` bayrağı yok. GitHub advisory yok (bölüm 9). |
| **EN ÖNEMLİ KIRICI DEĞİŞİKLİK** | `sendDefaultPii` v11'de **KALDIRILDI**; yerine `dataCollection` geldi ve **varsayılanı geniş** (`userInfo: true` → IP çıkarımı, `cookies`, `httpBodies`, ...). Bizim `sendDefaultPii: false` satırımız (a) TypeScript'te `TS2353` (excess property) hatası verir, (b) çalışma zamanında UYARISIZ yok sayılır. Yalnız sürüm yükseltilirse canlıda **IP adresi toplama** başlar → KVKK ve yayındaki aydınlatma metni ("sınırlı ve teknik hata kayıtları") ile çelişir. Çözüm: `dataCollection` bloğunu AÇIKÇA yazmak (bölüm 4.2 ve 7). |
| İkinci önemli değişiklik | `@sentry/vite-plugin` artık SDK ile aynı sürüm trenine bindi (5.4.1 → 11.8.0 sıçraması buradan). Arka uç `@sentry/cli` → **`sentry` CLI SDK (`^0.45.0`)**. Eklenti **seçenekleri değişmedi**; ama kaynak-harita yükleme yolu YENİ bir arka uçtan geçiyor ve bu yalnız canlı deploy'da (gerçek token + EU bölgesi) sınanabiliyor. Eklenti hata yönetimi v10.69 ile v11.9'da AYNI: yükleme/sürüm oluşturma hatası build'i KIRMAZ, yalnız hata günlüğü yazar (sessiz sembolizasyon kaybı riski; bölüm 5.4). |
| Giriş parçası (entry chunk) | Etkilenmez: `check:bundle` yalnız `index.html` script + modulepreload'u sayar, SDK dinamik parça. CI (HEAD): DSN kapalı 224,92 KB → DSN açık 225,64 KB (bütçe 260 KB). Dinamik SDK parçası v11'de ~6 KB gzip KÜÇÜLÜYOR (bundlephobia: 154,2 → 148,2 KB). |
| react-router 8 peer uyarısı | Doğurmaz: v11'de `peerDependenciesMeta.react-router.optional = true`, aralık `6.x \|\| 7.x \|\| 8.x`; ana giriş `react-router` import etmez (kod). |
| Edge Function ikizi | Kapsam DIŞI: `supabase/functions/_shared/sentry.ts` npm/esm.sh SDK'sı kullanmaz; ham `fetch` ile envelope gönderir. |
| Risk | **orta** |
| Öneri | **ayri-kosu** — tek kart/commit zinciri; 2 adımlı: (1) mevcut v10 üzerinde davranış-nötr `dataCollection` geçişi, (2) paket yükseltmesi. |

---

## 1. Yöntem ve sınırlar

- Registry: `npm view` (salt-okunur). Kaynak okuma: `https://registry.npmjs.org/@sentry/<paket>/-/<paket>-<sürüm>.tgz` tarball'ları `curl` ile indirildi, scratchpad'de AYRI dizinlere açıldı (`.../g116-arastirma/ham/v11/*`). **Hiçbir paket kodu çalıştırılmadı.** Bir deneme (`sentry` CLI paketini Node izin modeli altında içe aktarıp yükleme maliyetini/yan etkisini ölçmek) ortamın izin sınıflandırıcısı tarafından reddedildi; bu yüzden "yan etkisiz içe aktarma" ve "yükleme süresi" ÖLÇÜLMEDİ (bölüm 8).
- v10.69.0 karşılaştırma tabanı: `apps/web/node_modules/@sentry/*` (kurulu sürüm, salt-okunur okundu).
- GitHub: `raw.githubusercontent.com/getsentry/sentry-javascript/11.9.0/{MIGRATION.md,CHANGELOG.md,.size-limit.js}`; `api.github.com` (PR, issue, advisories); `gh run view --log` (CI ve deploy günlükleri, salt-okunur).
- Docs: `docs.sentry.io/platforms/javascript/migration/v10-to-v11/` (WebFetch özetleyici model kullanır; birebir metin için MIGRATION.md esas alındı).
- Boyut: bundlephobia API (webpack, minify+gzip, tüm paket içe aktarımı) — ÜÇÜNCÜ TARAF ölçümü, bizim derlememiz değil.
- `tsc`, `vitest`, `vite build` KOŞULMADI; TypeScript sonuçları `.d.ts` okumasına dayanır.
- Ham indirilenler: `C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/acfe6497-e824-4e86-821d-92fbd5047bfa/scratchpad/g116-arastirma/ham/` (MIGRATION-11.9.0.md, CHANGELOG-11.9.0.md, CHANGELOG-10.76.2.md, size-limit-*.js, ci-log-40455774796.txt, deploy-log-40458547777.txt, tgz/, v11/).

---

## 2. Sürüm/registry gerçekleri (`npm view`, 2026-10-27)

| Paket | Kurulu | Hedef | Not |
|---|---|---|---|
| @sentry/react | 10.69.0 (2026-07-29) | **11.9.0** (2026-10-23) | dist-tags: `latest` 11.9.0, `v10` 10.76.2, `next` 11.0.0-rc.1 (bayat) |
| @sentry/vite-plugin | 5.4.0 (2026-07-10) | **11.9.0** (2026-10-23) | 5.4.1 (2026-10-06) son 5.x; **11.8.0 (2026-10-15) ilk 11.x**; 5.4.1 ile 11.8.0 arasında sürüm YOK |
| @sentry/bundler-plugins (geçişli) | 10.69.0 | 11.9.0 | vite-plugin 5.4.0 → `^10.64.0`; 5.4.1 → `^10.76.0`; 11.9.0 → `11.9.0` (sabit) |
| @sentry/core, @sentry/browser | 10.69.0 | 11.9.0 | react 11.9.0'a sabitli |
| @sentry/conventions (geçişli) | 0.16.0 | `^0.27.0` | |
| @sentry/cli (+8 platform paketi) | 2.58.6 | **kalkıyor** | yerine `sentry@^0.45.0` (FSL-1.1-Apache-2.0; `@sentry/cli` FSL-1.1-MIT idi; iki paket de kaynak-erişimli FSL, eklenti paketleri MIT) |

Peer / engines (`npm view @sentry/react@<v> peerDependencies peerDependenciesMeta engines dependencies`):

- 10.69.0 ve 10.76.2: peer `react ^16.14.0 || 17.x || 18.x || 19.x`; engines `node >=18`; `@sentry/conventions ^0.16.0`.
- 11.9.0: peer `react 17.x || 18.x || 19.x` ve **`react-router 6.x || 7.x || 8.x` (OPSİYONEL: `peerDependenciesMeta.react-router.optional = true`)**; engines `node >=20.19.0 <22.0.0 || >=22.12.0 <23.0.0 || >=23.2.0` (görev bağlamındaki "≥22.12" ifadesi eksik: Node 21 ile 23.0/23.1 hariç).
- `@sentry/vite-plugin` 11.9.0 ve `@sentry/bundler-plugins` 11.9.0: engines aynı aralık; **vite peer'ı YOK**; peer `rollup >=3.2.0` ve `webpack >=5.1.0` ikisi de opsiyonel.
- Bizim ortam: yerel Node v24.18.0 (görev bağlamı) uyumlu; CI `node-version: 22` → 22.23.4 uyumlu; React 19.2.8 (kurulu) uyumlu; react-router 8.3.0 (kurulu) uyumlu; TypeScript `^6.0.3` (v11 tabanı 5.0.4) uyumlu.

Kaynak: https://registry.npmjs.org/@sentry/react/11.9.0 · https://registry.npmjs.org/@sentry/vite-plugin/11.9.0 · https://registry.npmjs.org/@sentry/bundler-plugins/11.9.0

---

## 3. Depodaki GERÇEK kullanım envanteri (grep)

`@sentry` geçen TÜM kod/yapılandırma yerleri (node_modules, dist, .superpowers, lock hariç):

| Dosya | Ne yapıyor |
|---|---|
| `apps/web/src/lib/sentry.ts` | TEK SDK kullanımı: `await import('@sentry/react')` + `Sentry.init({ dsn, release, sendDefaultPii:false, beforeBreadcrumb, beforeSend })`; `kirp()` (`?`/`#` kırpma), `redakteEt` (dinamik `@shared/redaksiyon`), `MESAJ_UZUNLUK_SINIRI = 500` |
| `apps/web/src/main.tsx` | `void initSentry()` (fire-and-forget) |
| `apps/web/vite.config.ts` | `import { sentryVitePlugin } from '@sentry/vite-plugin'` (STATİK; her vite/vitest açılışında yüklenir); yalnız `SENTRY_AUTH_TOKEN` varken `sentryVitePlugin({ authToken, org, project, release:{name}, sourcemaps:{ filesToDeleteAfterUpload:['dist/**/*.map'] } })`; `build.sourcemap` aynı koşula bağlı |
| `apps/web/package.json` | `"@sentry/react": "^10.69.0"` (dependencies), `"@sentry/vite-plugin": "^5.4.0"` (devDependencies); `overrides`, `engines`, `.npmrc` yok. `build` = `tsc --noEmit && vite build` |
| `.github/workflows/saas-deploy.yml` | build adımında `VITE_SENTRY_DSN` (variable), `VITE_DEPLOY_SHA`, `SENTRY_AUTH_TOKEN/ORG/PROJECT` (secret); Node 22; `check:headers` deploy'da KOŞMAZ |
| `.github/workflows/saas-ci.yml` | "vite build (Sentry DSN açık) + check:bundle" adımı (sahte DSN `...@o0.ingest.sentry.io/0`) → SDK parçasını DSN-açık derlemede ölçer |
| `apps/web/tests/lib/sentry.test.ts` | `vi.mock('@sentry/react', () => ({ init: initMock }))`; **`sendDefaultPii: false` iddiası**: `it('sendDefaultPii: false init seçeneklerinde geçer (KVKK bulgu #4)')` ve `SentryInitOptionsLike.sendDefaultPii` |
| `apps/web/tests/sentry-fe-redaksiyon-guard.test.ts` | `lib/sentry.ts` KAYNAK METNİNİ tarar (statik import yok; `beforeSend(` gövdesinde `redakteEt(`; `if (!dsn) return;` sırası; try/catch). Kaynağa (yoruma bile) `beforeSend(` yazılırsa `indexOf('beforeSend(')` bozulur |
| `apps/web/tests/https-guard.test.ts`, `public/_headers`, `scripts/check-security-headers.mjs` | CSP `connect-src ... https://*.ingest.de.sentry.io` (EU DSN); `.map` sızıntı kapısı |
| `supabase/functions/_shared/sentry.ts` | ham `fetch` envelope (SDK yok) — bölüm 6 |
| `teknik-mimari.md` (canlı belge) | "Sentry canlıda ETKİNDİR (… bölge AB, `sendDefaultPii: false` + `beforeSend` redaksiyonu)" (G97 hukuki metin paritesi bölümü) |

Başka hiçbir dosya `@sentry/*` import ETMİYOR. Uygulama kodunda `console.*` çağrısı tek dosyada (`features/messages/use-messages-realtime.ts`, KVKK yorumuyla "kişisel veri taşımaz").

**Canlı durum kanıtı** (deploy günlüğü, run 40458547777, SHA bf2d759f, 2026-10-27): `VITE_SENTRY_DSN` TANIMLI (EU: `o4511850592600064.ingest.de.sentry.io`), `SENTRY_AUTH_TOKEN/ORG/PROJECT` TANIMLI. Günlükte: `[sentry-vite-plugin] Info: Sending telemetry data on issues and performance to Sentry...`, `> Uploaded files to Sentry`, `> Upload type: artifact bundle`, `[sentry-vite-plugin] Info: Successfully uploaded source maps to Sentry`. Vite `v8.1.5`, 4829 modül, 792 dosya yüklendi (~1,8 sn), `[PLUGIN_TIMINGS] sentry-vite-plugin (63%)`. Yani **hem SDK hem eklenti CANLIDA ETKİN** — yükseltme "ölü kod" değil.

---

## 4. @sentry/react 10.69.0 → 11.9.0

### 4.1 Kırıcı değişiklikler (resmî kılavuz + kod doğrulaması)

Birincil kaynak: `MIGRATION.md` (etiket 11.9.0) — "Upgrading from 10.x to 11.x" ve https://docs.sentry.io/platforms/javascript/migration/v10-to-v11/

| # | Değişiklik | Bizi etkiler mi | Gerekçe / dosyalar |
|---|---|---|---|
| 1 | `sendDefaultPii` KALDIRILDI → `dataCollection`; v11'de `dataCollection` verilmezse geniş varsayılan | **EVET** | `apps/web/src/lib/sentry.ts`, `apps/web/tests/lib/sentry.test.ts`, `teknik-mimari.md` (bölüm 4.2) |
| 2 | Console breadcrumb'ları ayrı varsayılan `consoleIntegration`'dan gelir; `breadcrumbsIntegration({ console })` seçeneği kalktı; `InboundFilters` → `EventFilters` adı | hayır | `breadcrumbsIntegration`/entegrasyon adı özelleştirmesi yok; breadcrumb şekli AYNI (bölüm 4.3) |
| 3 | `dataCollection.urlQueryParams` artık `request.url`, `Referer`, fetch/XHR/navigation breadcrumb URL'lerine uygulanıyor (11.7.0 ve 11.8.0 düzeltmeleri) | hayır (olumlu) | `kirp` YİNE GEREKLİ: SDK süzgeci fragment'ı (`#...`) KORUR (kod) |
| 4 | `attachStacktrace` varsayılan `true` | hayır | `captureMessage` çağrımız yok; yalnız Error olmayan reddedilmiş vaatlerde yapay yığın izi eklenir |
| 5 | Tarayıcı oturumu: `crashed` → `unhandled`; `browserSessionIntegration` `lifecycle` varsayılanı `'route'` → `'page'` | hayır (gizlilik) | Release Health sayıları kayar; oturum zarfının IP'si `userInfo`'ya bağlı (bölüm 4.2) |
| 6 | `DOMException.code` etiketi kalktı | hayır | etiket üzerine arama/alarm kuralı yok |
| 7 | Çalışma zamanı tabanları: Node ≥ 20.19, TS ≥ 5.0.4, Safari 14 düştü, React 16 düştü, Deno ≥ 2.8.3 | hayır | Node 22/24, TS 6, React 19; `vite.config.ts` `build.target` vermez → kurulu Vite 8.1.5 varsayılanı `baseline-widely-available` = chrome111, edge111, firefox114, safari16.4, ios16.4 (`node_modules/vite/dist/node/chunks/node.js`, `ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET`) → Safari 14 zaten dışlı |
| 8 | `@sentry/core` kök export'u yalnız izomorfik; tarayıcıya özel `@sentry/core/browser`, sunucuya özel `@sentry/core/server` | hayır | `@sentry/core`'dan doğrudan import YOK |
| 9 | Span streaming varsayılan; span ad/op/attribute değişiklikleri; web vitals; `beforeSendTransaction` no-op | hayır | tracing KAPALI (`tracesSampleRate`/`browserTracingIntegration` yok) |
| 10 | `enableLogs`, `enableMetrics`, `Scope.clear()`, `_experiments.*` vb. kaldırıldı | hayır | kullanılmıyor |
| 11 | `@sentry/react/react-router` yeni alt giriş; `react-router` OPSİYONEL peer | hayır | kullanılmıyor; ana giriş `react-router` import etmez (kod: yalnız `build/esm/react-router.js` import eder) |
| 12 | Genel tiplerde `any` → `unknown` (`User`, `StackFrame`, ...) | hayır | bu tipleri kullanmıyoruz |
| 13 | `beforeSend` / `beforeBreadcrumb` imzaları ve olay alanları | **aynı** (uyumlu) | `beforeSend?: (event: ErrorEvent, hint) => PromiseLike<ErrorEvent\|null> \| ErrorEvent \| null`; `beforeBreadcrumb?: (breadcrumb: Breadcrumb, hint?) => Breadcrumb \| null`; `Event.message`, `Event.request.url`, `Event.exception.values[].value`, `Event.breadcrumbs[].data`, `Breadcrumb.data?: {[key:string]: any}` (d.ts) |

Önemli ek bilgi (v11 `processBeforeSend`, kod): `beforeSend` artık try/catch ile sarılır; callback fırlatırsa olay düşer (neden `callback_error`). v10'da da fırlatan callback olayı düşürüyordu; davranış eşdeğer.

### 4.2 `sendDefaultPii` → `dataCollection` (derin analiz)

**Resmî metin** (MIGRATION.md): "In v10, leaving `sendDefaultPii` unset behaved like `sendDefaultPii: false` (restrictive). In v11, leaving `dataCollection` unset collects the categories below **by default**." · "**Don't leave `dataCollection` unset** — that now enables broader collection." · "User IP address inference, which was previously gated on `sendDefaultPii`, is now controlled by `dataCollection.userInfo`." · Removed APIs: "The deprecated `sendDefaultPii` option was removed. Use `dataCollection` instead."

**Kod kanıtı (v11.9.0)**
- `@sentry/core/build/esm/utils/data-collection/resolveDataCollectionOptions.js`: tek girdi `options.dataCollection`; `sendDefaultPii` ifadesi core/browser/react/browser-utils içinde **0 eşleşme**. DEFAULTS: `userInfo true, cookies true, httpHeaders{request true,response true}, httpBodies[4 hedef], urlQueryParams true, graphQL{true,true}, genAI{true,true}, mcp{true,true}, databaseQueryData true, queues true, stackFrameVariables true, frameContextLines 5`.
- v10.69.0 (kurulu): `const base = options.dataCollection != null ? DEFAULTS : defaultPiiToCollectionOptions(options.sendDefaultPii)`. `sendDefaultPii` d.ts'te `@deprecated` ("will be removed in the next major version (v11) ... If both `sendDefaultPii` and `dataCollection` are set, `sendDefaultPii` will be ignored"). Yani v10.69'da `dataCollection` VERMEK, restriktif tabanı bırakıp GENİŞ tabana geçmektir → blok TAM yazılmalıdır.
- Tarayıcı istemcisi (v11 `browser/build/npm/esm/prod/client.js`, v10.69'da da aynı kod): `sdk.settings.infer_ip = userInfo ? 'auto' : 'never'`; `if (userInfo) this.on('beforeSendSession', addAutoIpAddressToSession)` → oturum zarfına `ip_address: '{{auto}}'` yazılır. Yani `userInfo: true` iken hem OLAYLARDA (Relay IP çıkarımı) hem OTURUMLARDA istemci IP'si Sentry'ye gider.
- TypeScript (d.ts): `@sentry/react` `init(options: BrowserOptions)`; `BrowserOptions = CoreOptions<BrowserTransportOptions> & BrowserSpecificOptions`; hiçbirinde indeks imzası yok (tek `[key: string]: any` yalnız `_experiments` içinde) → `Sentry.init({ ..., sendDefaultPii: false })` nesne-literali **TS2353** verir. `package.json` `build` = `tsc --noEmit && vite build` olduğundan yükseltme sonrası build gürültülü kırılır (iyi). TUZAK: `tests/lib/sentry.test.ts` `@sentry/react`'i tamamen mock'lar → vitest YEŞİL kalır; semantik kayma yalnız `tsc` ile (ve aşağıdaki gerçek-SDK testiyle) yakalanır.

**Tarayıcıda varsayılan entegrasyonlarla hangi anahtar neyi etkiler** (kod, v11.9.0):

| Anahtar | v10.69 + `sendDefaultPii:false` (etkin değer) | v11.9 `dataCollection` YOK | Tarayıcıdaki gerçek etkisi |
|---|---|---|---|
| `userInfo` | false | **true** | olay: `sdk.settings.infer_ip` auto/never; oturum: `ip_address {{auto}}`. **TEK anahtar ki v10.69'da da tarayıcıda fiilen etkiliydi** |
| `urlQueryParams` | `{deny:[forwarded,-ip,remote-,via,-user]}` ama v10.69 tarayıcı kodu KULLANMIYOR (yalnız sunucu `requestdata.js`) | true | v11: `httpContext` → `request.url`; `Referer` başlığı; XHR/fetch/navigation breadcrumb URL'leri (`filterCollectedUrl`). `true` iken yalnız duyarlı ANAHTAR adlarını (auth/token/secret/session/password/key/jwt/...) `[Filtered]` yapar; `false` iken sorgu dizesini tamamen siler. **Fragment (`#...`) HER İKİ HÂLDE KORUNUR** |
| `httpHeaders.request` | deny listesi (v10.69 `httpContext` kullanmıyor) | true | v11 `httpContext`: yalnız `Referer` + `User-Agent` toplanır, süzgeçten geçer |
| `cookies`, `httpBodies`, `graphQL`, `genAI`, `databaseQueryData`, `queues`, `mcp` | kapalı/boş | açık | varsayılan tarayıcı entegrasyonlarında kullanılmaz; yalnız opt-in `httpClientIntegration` / GraphQL / sunucu entegrasyonları okur → "başka entegrasyon eklenirse" sigortası |
| `stackFrameVariables`, `frameContextLines` | true / 7 | true / 5 | tarayıcıda varsayılanda etkisiz |

**Önerilen blok** (UYGULANMADI; hem v10.69 tipiyle hem v11.9 tipiyle geçerli — `queues`/`mcp` v10.69 tipinde YOK, tarayıcı için gereksiz olduğundan yazılmaz):

```ts
dataCollection: {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
    response: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
  },
  httpBodies: [],
  urlQueryParams: false, // v10.69 etkin davranışından SIKI; kirp() zaten ? ve # sonrasını atıyor → savunma derinliği
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
},
```
Bu blok MIGRATION.md'nin "v10 varsayılanını koru" bloğuyla aynı listeleri kullanır (resmî blok ek olarak `queues: false` içerir; yalnız v11'de geçerli). `Client.getDataCollectionOptions(): ResolvedDataCollection` her iki sürümde GENEL API'dir (d.ts) → mock'suz bir semantik test mümkün: gerçek `BrowserClient` (`@sentry/react` `export * from '@sentry/browser'` ile verir) `integrations: []`, sahte `transport` ve `stackParser` ile kurulup `getDataCollectionOptions()` çıktısı `userInfo === false`, `urlQueryParams === false`, `httpBodies` boş diye doğrulanabilir.

**Adım 1'in v10 üzerinde davranış-nötr olduğunun kanıtı:** v10.69.0'da `getDataCollectionOptions` tüketicileri (kod): `browser/client.js` (`userInfo`), `contextlines.js` (opt-in), `graphqlClient.js` (opt-in), `httpclient.js` (opt-in), `browser-utils/metrics/utils.js` (`userInfo`); `urlQueryParams` yalnız `core/integrations/requestdata.js` (sunucu). Yani varsayılan tarayıcı entegrasyonlarında tek etkin anahtar `userInfo` ve değeri zaten `false`.

### 4.3 Varsayılan entegrasyonlar ve KVKK kırpma mantığımız

Varsayılan entegrasyon listesi (kod, `browser/.../sdk.js`):
- v10.69.0 (11): InboundFilters, FunctionToString, ConversationId, BrowserApiErrors, Breadcrumbs, GlobalHandlers, LinkedErrors, Dedupe, HttpContext, CultureContext, BrowserSession.
- v11.9.0 (12): **EventFilters** (yeniden adlandı), FunctionToString, ConversationId, BrowserApiErrors, Breadcrumbs, **Console (yeni ayrı)**, GlobalHandlers, LinkedErrors, Dedupe, HttpContext, CultureContext, BrowserSession.

`diff` ile değişen tarayıcı dosyaları ve anlamı (kod): `breadcrumbs.js` (console bölümü `core/integrations/console.js`'e taşındı — breadcrumb şekli AYNI: `category:'console'`, `data:{arguments, logger}`, `message`; XHR `url`, fetch `data.url`, history `from/to` artık `filterCollectedUrl` ile geçer), `httpcontext.js` (`request.url` ve başlık süzgeci), `helpers.js` (`Referer` süzülür), `browsersession.js` (`lifecycle` 'page'), `eventbuilder.js` (`DOMException.code` etiketi kalktı), `globalhandlers.js` (yinelenen rapor eleme). `transports/fetch.js`, `stack-parsers.js`, `culturecontext.js`, `linkederrors.js`: yalnız import yolu değişikliği.

**Yeni bir sızıntı yolu açılıyor mu?**
- Yeni olay alanı / yeni breadcrumb TÜRÜ: **hayır** (diff).
- Davranış yoluyla yeni sızıntı: **evet, tek tanesi** — `dataCollection.userInfo` varsayılanı `true` (IP, bölüm 4.2). `dataCollection` bloğu yazılırsa kapanır.
- Kırpma mantığımızın v11'deki durumu:
  - `kirp` (`?`/`#`): hâlâ GEREKLİ. SDK'nın yeni `filterUrlQuery` süzgeci sorgu dizesini işler ama `suffix = url.slice(queryEnd)` ile fragment'ı KORUR; `#access_token=...` (G108 Google implicit akış) yalnız `kirp` ile atılır. `?` yalnız `#` SONRASINDA geçiyorsa SDK süzgeci URL'yi aynen bırakır; `kirp` ise `Math.min(? , #)` ile keser.
  - `redakteEt` (exception `value`, `message`): bağımsız ve değişmedi.
  - Sıra: SDK süzgeci breadcrumb/olay oluşturulurken, `beforeBreadcrumb`/`beforeSend` ondan SONRA koşar; kırpma mantığımız son sözü söyler.
- v11'in kapattığı eski boşluklar (≥ 11.7.0/11.8.0 gerekli): `request.url`, fetch/XHR/navigation breadcrumb URL'leri ve `Referer` başlığı sorgu dizesini ham taşıyordu (CHANGELOG 11.7.0: "Before this fix, these URLs could send sensitive query values, for example `?jwt=...`, to Sentry."; 11.8.0: "Apply `urlQueryParams` to the Referer header"; upstream issue #25247, #25303 KAPALI). **Asgari güvenli sürüm ≥ 11.8.0** (hedef 11.9.0 uygun). v10 hattında `Referer` ham gidiyordu (bizim `beforeSend` `request.headers`'a dokunmuyor).
- v10'dan beri var olan, v11'in DEĞİŞTİRMEDİĞİ ve `beforeBreadcrumb`/`beforeSend` ile kapsanmayan alanlar (kapsam dışı gözlem, bölüm 10): console breadcrumb `message` ve `data.arguments` (dizi — `typeof === 'string'` süzgecimiz atlar), DOM breadcrumb mesajları, `extra.__serialized__`, `request.headers`.

### 4.4 Dinamik import, parça boyutu, giriş parçası

- `lib/sentry.ts` `await import('@sentry/react')` kullanır; DSN yokken `if (!dsn) return;` ve Vite'ın `import.meta.env.VITE_SENTRY_DSN` sabit katlaması nedeniyle SDK build'den TAMAMEN düşer (teknik-mimari.md §8.8; yerel `apps/web/dist` (08:03) içinde Sentry parçası YOK — doğrulandı). Prod DSN'li build'dedir (deploy günlüğü); bu yüzden ayrı bir SDK parçası üretilir.
- **Giriş yükü**: `scripts/check-bundle-budget.mjs` yalnız `dist/index.html` içindeki `<script type="module">` + `<link rel="modulepreload">` dosyalarını sayar; dinamik parça sayılmaz. CI günlüğü (run 40455774796, HEAD 114e2efa): DSN kapalı **224,92 KB**, DSN açık **225,64 KB**, bütçe 260 KB; fark yalnız `lib/sentry.ts` gövdesi ve `react` modülünün ayrı paylaşılan parçaya bölünmesinden (jsx-runtime 2,92→0,30 KB + yeni `react` 2,82 KB, index 129,93→130,41 KB). v11 ana girişi yine yalnız `react`'i import eder (react-router'ı değil) → aynı örüntü beklenir. `saas-ci.yml`'deki "vite build (Sentry DSN açık) + check:bundle" adımı bunu her push'ta otomatik doğrular.
- **Dinamik parça boyutu** (tüm ad alanı içe aktarıldığı için ağaç-sarsma yok; audit 26-sizinti: ~155 KB gzip ile tutarlı):
  - bundlephobia (webpack, minify+gzip, tüm paket): `@sentry/react@10.69.0` **154.169 B** gzip (474.340 B min) · `10.76.2` 154.832 B · `11.9.0` **148.162 B** gzip (447.948 B min) → v11 ≈ **−6 KB gzip (−%3,9)**. Üçüncü taraf ölçüm; DSN'li derleme ile kesinleşir.
  - Resmî `size-limit` tavanları (yalnız `init` içe aktarımı; bizim durumumuz değil): `@sentry/browser` 33 KB (10.69/10.76.2) → 34 (11.0.0) → 35 (11.2–11.7); `@sentry/react` 35 → 36 (11.0.0) → 37 (11.5–11.7). 11.9.0'ın `.size-limit.js` dosyasında `limit` alanları kalktı (PR başına CI kontrolüne taşındı, CHANGELOG #24737) → 11.9.0 için resmî tablo yok.
- Yeni geçişli bağımlılık `web-vitals@^6.2.3` (`@sentry/browser-utils` 11.9.0) — Apache-2.0; paketin içinde, ek ağ isteği yok.
- `@sentry/react` ana girişinin import ettiği çıplak paketler: `@sentry/core`, `@sentry/browser`, `@sentry/conventions/*`, `react`. `react-router` yalnız `build/esm/react-router.js`'te (ayrı alt giriş `@sentry/react/react-router`).
- **CSP / ağ**: v11 `@sentry/browser` prod ESM kaynağındaki URL sabitleri (kod): `spotlightjs.com` ve `http://localhost` (opt-in Spotlight), `browser.sentry-cdn.com` (opt-in `lazyLoadIntegration`), `o447951.ingest.sentry.io` (opt-in `diagnoseSdkConnectivity`), dokümantasyon bağlantıları. Varsayılan akış yalnız DSN'in ingest adresine gider → mevcut CSP (`connect-src ... https://*.ingest.de.sentry.io`) DEĞİŞMEZ; `transports/fetch.js` yalnız import yolu değişti. Replay/feedback/tracing kapalı olduğundan `worker-src`/`blob:` gereksinimi doğmaz.

---

## 5. @sentry/vite-plugin 5.4.0 → 11.9.0

### 5.1 5 → 11 sıçramasının NEDENİ (birincil kaynaklar)

- Eski depo CHANGELOG 5.4.0: "The Sentry bundler plugins are moving to our main `sentry-javascript` monorepo and will be bumped to version `11.0.0` with the next SDK major release. … If you're using any of our bundler plugins (e.g. `@sentry/vite-plugin`), nothing will change for you at the moment. … This repo will be closed after the v11 bump." — https://github.com/getsentry/sentry-javascript-bundler-plugins/blob/5.4.1/CHANGELOG.md
- sentry-javascript CHANGELOG **11.8.0** (PR #25095): "Release `@sentry/webpack-plugin`, `@sentry/vite-plugin`, `@sentry/rollup-plugin` and `@sentry/esbuild-plugin` from the SDK repository … The four standalone bundler plugins now release together with the SDK, so their version jumps from 5.4.1 to the SDK version. Each package re-exports the matching `@sentry/bundler-plugins` entry point, which we recommend for new projects. The plugin options do not change, but the update brings these breaking changes: Node.js 20.19.0 or higher is required. … The plugins use the `sentry` CLI SDK instead of `@sentry/cli`. Sentry self-hosted 26.4.2 or higher is supported. … Deploys that the plugins create on Vercel use the value of `VERCEL_TARGET_ENV` …"
- MIGRATION.md "Removed `unstable_` bundler plugin options": "… the Sentry bundler plugins shipped on a separate release cadence from the SDK; they now live in the SDK monorepo and move in lockstep".
- npm: `@sentry/vite-plugin` `repository` 5.4.1'de `getsentry/sentry-javascript-bundler-plugins`, 11.9.0'da `getsentry/sentry-javascript`. 11.9.0 paketi 3 dosyalık ince sarmalayıcı: `export * from '@sentry/bundler-plugins/vite'`.

### 5.2 Kırıcı değişiklikler ve bizim etkimiz

| Değişiklik | Bizi etkiler mi |
|---|---|
| Node ≥ 20.19 (engines) | hayır — Node 22.23.4 / 24 |
| Arka uç `@sentry/cli` → `sentry` CLI SDK (`createSentrySDK`, süreç-içi; `postinstall` ve ikili indirme yok) | **belirsiz** — yalnız canlı deploy'da sınanır (5.4) |
| Seçenekler değişmedi | hayır (5.3) |
| `sentryCliBinaryExists` export'u kalktı | hayır — kullanmıyoruz |
| Vercel ortam adlandırması | hayır — GitHub Actions + Netlify |
| webpack ≥ 5.1 | hayır — webpack yok |
| `release.uploadLegacySourcemaps`, `_experiments`, bütün-eklenti `disable` bayrağı meta-framework kaçış kapısından kalktı | hayır — kullanmıyoruz |
| `@babel/core` (ve `find-up`, `@sentry/cli*`) bağımlılığı kalktı; `oxc-parser`, `sentry`, `supports-color` eklendi | hayır — kilit dosyası değişir (5.6) |

### 5.3 Seçenek uyumu (kod/d.ts diff: kurulu 10.69.0 vs 11.9.0 `core/types.d.ts`)

Fark yalnız: açıklama metinleri, yeni `bundleSizeOptimizations.excludeChannelInjection`, `ModuleMetadata*` tiplerinin `@sentry/core`'dan yeniden export'u. Bizim kullandığımız beşi aynen mevcut: `authToken` (`string | undefined`), `org`, `project` (`string | string[]`), `release.name`, `sourcemaps.filesToDeleteAfterUpload`. `telemetry` varsayılanı `true` (aynı), `debug`/`silent` aynı. `sentryVitePlugin()` dönüş tipi `SentryVitePlugin[]` (diziler iç içe `plugins` içinde Vite'ta düzleşir; 5.4.0 da dizi dönüyordu). Seçenek normalizasyonu (`options-mapping.js`) farkı yalnız Vercel'e özgü (`getVercelEnv`, `readCommitEnvVar`) → GitHub Actions'ta etkisiz. `filesToDeleteAfterUpload` silmesi aynı `glob` (`absolute: true, nodir: true`, cwd'ye göre) → `['dist/**/*.map']` aynı çalışır; silme `writeBundle` `finally` bloğunda koşar.

### 5.4 Canlı deploy riski (yalnız deploy'da görünür)

- `sentry` CLI SDK `sntrys_` kuruluş token'ının yükünü çözer (`url`, `region_url`, `org`) ve `SENTRY_URL`/`SENTRY_HOST` ortam değişkenlerini okur (kod, `dist/index.cjs`). Bizim token'ı `docs/superpowers/checklists/2026-09-22-g81-paket-s-kullanici-adimlari.md` "de.sentry.io → Settings → Auth Tokens" ile ve `org:read, project:read, event:read, project:releases` kapsamlarıyla üretilmiş; **türü (kuruluş token'ı mı) dosyalarda doğrulanamadı**. Bugünkü `@sentry/cli` akışı EU bölgesinde çalışıyor (deploy günlüğü) ve workflow'da `SENTRY_URL` YOK; bu, token'ın bölge URL'sini taşıdığını düşündürür ama KANIT değildir.
- **Hata yönetimi AYNI** (kod; kurulu 10.69.0 ve 11.9.0 `build-plugin-manager.js`): `createRelease`, `injectDebugIds`, `upload` hataları `handleRecoverableError(e, false)` → `errorHandler` verilmediyse `logger.error("An error occurred. Couldn't finish all operations:", e)` yazar ve build DEVAM EDER; yalnız seçenek doğrulaması ve `deleteArtifacts` hataları (`true`) fırlatır. Sonuç: yeni arka uç yükleme yapamazsa **deploy YEŞİL geçer, `.map` dosyaları yine silinir (sızıntı yok), ama o sürümün yığın izleri sembolize edilmez** — tek işaret günlükte hata satırı ve `Successfully uploaded source maps to Sentry` satırının YOKLUĞU. Bu bir regresyon değil (v10.69'da da aynı) ama ilk v11 deploy'u mutlaka elle doğrulanmalı. İsteğe bağlı: `errorHandler: (err) => { throw err; }` ile sesli hâle getirmek (Sentry kesintisinde deploy'u da bloklar — politika kararı).
- Başarı işareti (v11 kodu): `logger.info("Successfully uploaded source maps to Sentry")` yalnız yükleme tamamlanınca; v11 ayrıca `No source maps found for any of the N matched build artifacts ...` uyarısı verir.
- CLI SDK yerel SQLite önbelleği kullanır (`node-sqlite3-wasm.wasm`, `driverKind:"node"` ayrımı) ve `SENTRY_CLI_NO_TELEMETRY` ile kendi telemetrisini kapatır; eklenti `telemetry` seçeneği ayrı (varsayılan `true`, günlükte "Sending telemetry data ..." satırı). Runner'da `node:sqlite` ExperimentalWarning satırı çıkabilir — DOĞRULANMADI (kod çalıştırılmadı).

### 5.5 Vite 8 / Rolldown

- Eklentide Rolldown/Vite 8 yolları var (kod): `this?.meta?.rolldownVersion` → `finalizeRolldownDebugIds`; `getDebugIdForChunk(code, isRolldown)`; Vite 8'de `parseAstAsync` yeniden kullanımı. Vite'a peer bağımlılık YOK.
- 11.3.0'daki düzeltmeler (PR #24919 "Stabilize debug IDs for Rolldown and Vite 8 builds", #24920): "Rolldown calls `renderChunk` before file names and hashes are final, so the chunk code still holds hash placeholders. Deriving the debug ID from that code made unchanged chunks get a different ID, and so a different content hash, on every build." Bu düzeltmeler v10 hattına (10.70–10.76.2) ve 5.4.x'e **backport EDİLMEMİŞ** (CHANGELOG 10.76.2'de yok). #24920 yalnız `sourcemaps.disable: 'disable-upload'` modunu etkiler (biz kullanmıyoruz). Yani v11 eklentisi, Vite 8'de kararsız chunk karması sorununu giderir (gerekli değil, kazanç).
- Upstream açık issue #25321 ("Files with glob characters in their path are not uploaded"): `[ ] ( ) * ? { }` içeren çıktı yolları yüklenmiyor. `apps/web/dist/assets` (412 dosya) içinde bu karakterlerde dosya adı YOK (kontrol edildi) ve kaynakta `[`/`(` içeren dosya/dizin adı yok → bizi etkilemez; ileride `[id].tsx` gibi adlandırma yapılırsa etkilenir.

### 5.6 Bağımlılık ağacı / kilit farkı (beklenen)

`@sentry/bundler-plugins@11.9.0` bağımlılıkları: `@sentry/core` (sabit 11.9.0), `dotenv ^17.4.2`, `glob ^13.0.6`, `magic-string ~0.30.8 || ^1.0.0`, `oxc-parser ^0.152.0`, `sentry ^0.45.0`, `supports-color ^8.1.1`. Mevcut kilitte `oxc-parser`, `sentry`, `web-vitals` YOK; `magic-string 0.30.21`, `dotenv 17.4.2`, `glob 13.0.6`, `find-up 5.0.0`, `@babel/core 7.29.7` (eslint-plugin-react-hooks 7.1.1 de ister → kalır) VAR.
- Eklenecek: `sentry@0.45.x` (bağımlılıksız, 4,5 MB tarball / 15,5 MB açık, FSL-1.1-Apache-2.0), `oxc-parser@0.152.x` + `@oxc-project/types` + 19 opsiyonel native bağlama (yalnız eşleşen platform kurulur; `oxc-parser` yalnız `reactComponentAnnotation` açıkken tembel import edilir — bizde kapalı), `web-vitals@6.2.x`, muhtemelen `supports-color@8` + `has-flag@4`, `@sentry/conventions` 0.16.0 → 0.27.x.
- Kalkacak: `@sentry/cli` + 8 platform paketi (`@sentry/cli-darwin`, `-linux-arm`, `-linux-arm64`, `-linux-i686`, `-linux-x64`, `-win32-arm64`, `-win32-i686`, `-win32-x64`), `find-up` (başka tüketici yoksa).
- `sentry@0.45.0` motoru `>=20.0`; `oxc-parser` motoru `^20.19.0 || >=22.12.0`.
- NOT: `core/cli.js` `sentry` paketini STATİK import eder (4,45 MB `index.mjs`); `vite.config.ts` eklentiyi STATİK import ettiği için bu paket token OLMASA DA her `vite`/`vitest`/`vite preview` açılışında yüklenir. Yükleme maliyeti ÖLÇÜLMEDİ. İsteğe bağlı sertleştirme: `vite.config.ts`'te eklentiyi yalnız token varken dinamik import etmek (config'in `async` olması gerekir; "yalnız import edilir, yan etkisiz" ilkesini korur) — karar Fable/kullanıcıda.

---

## 6. Edge Function ikizi (`supabase/functions/_shared/sentry.ts`)

- `npm:@sentry/*`, `esm.sh/@sentry`, `jsr:@sentry`, `deno.land/x/sentry` GREP'i: depoda HİÇ eşleşme yok. Dosya kendi başlık yorumunda "npm Sentry Deno SDK'sı BİLEREK EKLENMEZ" der; `SENTRY_DSN`'den ingest URL'si türetip `POST .../api/<proje>/envelope/` ile ham envelope gönderir (`X-Sentry-Auth: Sentry sentry_version=7, sentry_client=anaokulu-edge/1.0, sentry_key=...`; protokol: https://develop.sentry.dev/sdk/data-model/envelopes/), 2 sn zaman aşımı, `redakteEt` + `MESAJ_UZUNLUK_SINIRI`, kapalı `ErrorContext`/`CTX_IZINLI`.
- 19 dosya `_shared/sentry`'yi import eder (`reportError`). `platform-admin/sentry-ozet.ts` Sentry REST API'sini `SENTRY_AUTH_TOKEN` ile okur (`o<orgId>.ingest.<bölge>.sentry.io` → `https://<bölge>.sentry.io`).
- **Yükseltme kapsamına GİRMEZ**: envelope protokolü SDK majörlerinden bağımsız; paket yükseltmesi bu dosyayı etkilemez. Eşgüdüm notu: DSN ve `release`/`DEPLOY_SHA` istemci ile aynı sha; v11 yükseltmesi bunları değiştirmez.

---

## 7. Öneri ve göç adımları (dosya bazında)

**Öneri: `ayri-kosu`.** Gerekçe: kod değişikliği küçük (1 kaynak + 1-2 test + belge) ama sessiz bir gizlilik varsayılanı ters dönüyor; test mock'lu olduğundan CI'nın yeşili tek başına yetmez; kaynak-harita yolu yeni arka uca geçiyor ve yalnız canlı deploy'da doğrulanabiliyor; canlıda hukuki metinlerle bağlı bir KVKK taahhüdü var.

**Adım 1 — `refactor(sentry): sendDefaultPii yerine açık dataCollection (v11 hazırlığı)`** (kurulu 10.69.0 üzerinde, davranış-nötr; bölüm 4.2 kanıtı)
- `apps/web/src/lib/sentry.ts`: `sendDefaultPii: false` satırını sil; 4.2'deki `dataCollection` bloğunu `Sentry.init` içine yaz; başlık yorumunu güncelle (v11'de varsayılanın geniş olduğu, bu yüzden bloğun TAM ve AÇIK yazıldığı; yoruma satır numarası YAZMA — G107; kaynağa `beforeSend(` dizesini yorumda yazma — redaksiyon bekçisi `indexOf` kullanır).
- `apps/web/tests/lib/sentry.test.ts`: `SentryInitOptionsLike.sendDefaultPii` → `dataCollection`; 'sendDefaultPii: false ...' testini 'dataCollection tabanı kapalı geçer (userInfo/cookies/httpBodies/urlQueryParams)' ve 'sendDefaultPii artık geçilmez' diye değiştir.
- Yeni test (öneri): `apps/web/tests/lib/sentry-datacollection.test.ts` — GERÇEK `BrowserClient` ile `getDataCollectionOptions()` çıktısını doğrular (mock'suz). Her iki majörde de koşar.
- İsteğe bağlı: `tests/sentry-fe-redaksiyon-guard.test.ts` K4 — kaynakta `sendDefaultPii` yok, `userInfo: false` var.
- Kabul ölçütü: `npx tsc --noEmit` 0 hata; `npx eslint` 0; `npx vitest run tests/lib tests/sentry-fe-redaksiyon-guard.test.ts tests/https-guard.test.ts` yeşil; satır-atıf bekçisi (`tests/satir-atif-bekcisi.test.ts`) 0; sonra tam vitest.

**Adım 2 — `chore(deps): @sentry/react 11.9.0 + @sentry/vite-plugin 11.9.0`**
- `apps/web/package.json`: `"@sentry/react": "^11.9.0"`, `"@sentry/vite-plugin": "^11.9.0"` (ikisi aynı sürümde kalsın → `@sentry/core` tek kopya); `apps/web/package-lock.json` yalnız bu iki paketin ağacı değişsin.
- `apps/web/vite.config.ts`: DEĞİŞİKLİK GEREKMEZ. Not: `tsconfig.json` `include` bu dosyayı kapsamaz → `tsc` onu denetlemez; gerçek sınav `vite build` / `vitest` açılışıdır.
- `.github/workflows/saas-deploy.yml`: DEĞİŞİKLİK GEREKMEZ (Node 22 ≥ 22.12). Yalnız açık soru 1'in sonucuna göre isteğe bağlı `SENTRY_URL: https://de.sentry.io` satırı.
- Kabul ölçütleri: `npm ci` (temiz) + `npm ls --depth=0` uyarısız; `npm ls @sentry/core` tek sürüm (11.9.0); `npx tsc --noEmit` 0 (`TS2353` yok); `npm run lint`; tam vitest; `npm run build` (DSN'siz); **DSN'li `npx vite build` + `npm run check:bundle`** (beklenen ≈ 225–226 KB, ≤ 260 KB; dinamik SDK parçası ~148 KB gzip dolayı); `npm run check:headers`; `npm audit` Sentry kaynaklı yeni bulgu yok.

**Adım 3 — `docs(sentry): …`** `teknik-mimari.md` canlı belge: G97 notundaki "`sendDefaultPii: false`" → "`dataCollection` (userInfo/cookies/httpBodies/urlQueryParams kapalı)"; §8.8'deki "~155 KB gzip" ölçümü (v11'de ≈148 KB, bundlephobia — kendi ölçümümüz değil); §19 karar satırı. Hukuki metinler DEĞİŞMEZ (kapsam aynı kalıyor). IP toplanmasına karar verilseydi iki hukuki metin AYNI işte güncellenirdi (teknik-mimari kuralı) — önerilmez.

**Adım 4 — deploy sonrası doğrulama (Fable / kullanıcı adımı)**
1. Deploy günlüğünde (`gh run view <id> --log | grep -i sentry`): `Successfully uploaded source maps to Sentry` VAR ve `An error occurred. Couldn't finish all operations` YOK.
2. Sentry'de (de.sentry.io) yeni sürüm (SHA) ve artifact bundle; örnek hatanın yığın izi sembolize.
3. İlk gerçek olay/oturumda: `sdk.version 11.9.0`, `sdk.settings.infer_ip = "never"`, `user.ip_address` YOK, `request.url` sorgusuz ve parçasız, oturum zarfında `ip_address` YOK.

**Geri dönüş**: Adım 2 commit'i `git revert` → kilit 10.69.0 / 5.4.0'a döner; Adım 1 her iki majörle uyumlu kaldığı için geri alınmaz.

**Yedek plan (v10 hattının sonu — kod değişikliği yok):** `@sentry/react@^10.76.2` + `@sentry/vite-plugin@^5.4.1`. 10.76.x notları: bundler plugins 5.4.1'e yükseltme, Firefox `NS_ERROR_NOT_INITIALIZED` düzeltmesi, `core` iç istisna olaylarından ek dışlama; kırıcı yok; `sendDefaultPii` hâlâ çalışır (ama `@deprecated`). v10 hattı için "destek süresi yok; talep olduğu sürece düzeltme" (MIGRATION.md sonu).

---

## 8. Açık sorular

1. `SENTRY_AUTH_TOKEN` türü: kuruluş token'ı (`sntrys_`) mı? Yeni CLI SDK EU bölgesini token yükünden çözer; çözemezse `SENTRY_URL=https://de.sentry.io` (workflow env) gerekir. Doğrulama yalnız ilk v11 deploy'unda yapılabilir.
2. Yeni CLI SDK'sının istediği token kapsamları bu araştırmada doğrulanamadı (mevcut: org:read, project:read, event:read, project:releases).
3. Yükleme hatası build'i kırmaz (v10.69 ile aynı) — sesli hâle getirmek için `errorHandler` eklensin mi? (politika kararı)
4. Sentry proje ayarı: "Prevent Storing of IP Addresses" (Project Settings → Security & Privacy) açık mı? Sunucu tarafı ikinci güvence önerilir. Ayar adı resmî docs sayfasında birebir doğrulanamadı; forum: https://forum.sentry.io/t/client-ip-is-seen-even-with-prevent-storing-of-ip-addresses/576
5. `sentry` CLI SDK'sının (4,45 MB) her `vite`/`vitest` açılışındaki yükleme maliyeti ve yan etkisi ölçülmedi (kod çalıştırma izni reddedildi); eklentinin `vite.config.ts`'te tembel yüklenmesi istenir mi?
6. Uzun vade: ince sarmalayıcı `@sentry/vite-plugin` mi kalsın, yoksa "yeni projeler için önerilen" `@sentry/bundler-plugins` mi? Yeni doğrudan bağımlılık kuralı gereği kullanıcı onayı gerekir.
7. İki adımlı (v10'da `dataCollection` önce) mi, tek commit mi? Önerilen: iki adım.
8. `telemetry: false` / `SENTRY_CLI_NO_TELEMETRY=1` (derleme-zamanı üst veri; son kullanıcı verisi değil) kapatılsın mı?
9. Yerel `dist` (08:03) ilk-yükleme toplamı 252,11 KB; aynı HEAD için CI günlüğü 224,92 KB (supabase parçası yerelde 50,74 KB, CI'da 23,54 KB). Yükseltme sonrası kıyas tabanı olarak hangisi esas alınacak? (CI'ı öneririm: 224,92 / DSN'li 225,64 KB.)

---

## 9. Kaynaklar ve ek ölçümler

### 9.1 Birincil kaynaklar
- https://github.com/getsentry/sentry-javascript/blob/11.9.0/MIGRATION.md
- https://docs.sentry.io/platforms/javascript/migration/v10-to-v11/
- https://github.com/getsentry/sentry-javascript/blob/11.9.0/CHANGELOG.md (11.0.0, 11.7.0, 11.8.0, 11.9.0)
- https://raw.githubusercontent.com/getsentry/sentry-javascript/10.76.2/CHANGELOG.md
- https://github.com/getsentry/sentry-javascript/pull/25095 · /pull/24919 · /pull/24920 · /issues/25247 · /issues/25303 · /issues/25321
- https://github.com/getsentry/sentry-javascript-bundler-plugins/blob/5.4.1/CHANGELOG.md
- https://registry.npmjs.org/@sentry/react/11.9.0 · /@sentry/vite-plugin/11.9.0 · /@sentry/bundler-plugins/11.9.0 · /sentry/0.45.0 · /oxc-parser/0.152.0 · /web-vitals/6.2.3
- Kod (unpkg): https://unpkg.com/@sentry/core@11.9.0/build/esm/utils/data-collection/resolveDataCollectionOptions.js · https://unpkg.com/@sentry/browser@11.9.0/build/npm/esm/prod/client.js · https://unpkg.com/@sentry/browser@11.9.0/build/npm/esm/prod/integrations/httpcontext.js · https://unpkg.com/@sentry/browser@11.9.0/build/npm/esm/prod/sdk.js · https://unpkg.com/@sentry/core@11.9.0/build/types/types/datacollection.d.ts · https://unpkg.com/@sentry/bundler-plugins@11.9.0/build/esm/core/cli.js · https://unpkg.com/@sentry/bundler-plugins@11.9.0/build/esm/core/build-plugin-manager.js
- Boyut: https://bundlephobia.com/api/size?package=%40sentry%2Freact%4011.9.0 (ve 10.69.0, 10.76.2); `.size-limit.js` etiketleri 10.69.0 / 10.76.2 / 11.0.0 / 11.5.0 / 11.7.0 (`raw.githubusercontent.com/getsentry/sentry-javascript/<etiket>/.size-limit.js`)
- Sentry IP ayarı: https://docs.sentry.io/security-legal-pii/scrubbing/server-side-scrubbing/ · https://forum.sentry.io/t/client-ip-is-seen-even-with-prevent-storing-of-ip-addresses/576
- Depo içi: `apps/web/src/lib/sentry.ts`, `apps/web/vite.config.ts`, `.github/workflows/saas-deploy.yml`, `.github/workflows/saas-ci.yml`, `supabase/functions/_shared/sentry.ts`, `teknik-mimari.md` (G97 notu, §8.8, §10.4b), `docs/superpowers/checklists/2026-09-22-g81-paket-s-kullanici-adimlari.md`, `docs/audit/26-sizinti.md`
- Özel depo günlükleri: `gh run view 40455774796 --log` (CI, HEAD 114e2efa), `gh run view 40458547777 --log` (deploy, bf2d759f)

### 9.2 Güvenlik taraması
GitHub global advisories (`api.github.com/advisories?ecosystem=npm&affects=<paket>`): `@sentry/react` 0, `@sentry/core` 0, `@sentry/vite-plugin` 0, `@sentry/bundler-plugins` 0, `@sentry/cli` 0, `sentry` 0; `@sentry/browser` için tek kayıt GHSA-593m-55hh-j8gv yalnız `< 8.33.0` / `< 7.119.1` etkiler. Bu grupta güvenlik baskısı YOK; yükseltme "en güncel/kararlı" isteğinden gelir.

### 9.3 Ek: sürüm 11.x sağlamlık işaretleri
11.9.0'da `fix(react): Don't crash ErrorBoundary when error.cause is not an Error`; 11.8.0'da `Apply urlQueryParams to the Referer header`; 11.7.0'da `Apply urlQueryParams to more URLs`; 11.6.0'da `Check for clock drift on page lifecycle events`. 11.9.0 yalnız 4 günlük (2026-10-23); hızlı minör temposu (haftalık). Bizim alt kümemiz için açık regresyon issue'su bulunamadı (arama: bundler-plugins / dataCollection, 2026-10-27).

---

## 10. Kapsam dışı gözlemler (düzeltilmedi)

1. `beforeBreadcrumb`/`beforeSend` console breadcrumb `message` ve `data.arguments` (dizi) alanlarını, DOM breadcrumb mesajlarını, `request.headers` ve `extra.__serialized__` alanlarını `redakteEt` ile süzmüyor (v10'da da böyle; v11 değiştirmiyor). Uygulamada `console.*` tek dosyada ve KVKK yorumlu; ama üçüncü taraf kütüphaneler (supabase-js realtime vb.) console'a yazabilir.
2. `tsconfig.json` `include` listesi `vite.config.ts`'i kapsamaz (`src`, `tests`, `e2e`, `packages/shared/src`) → eklenti seçenek tipleri `tsc` ile hiç denetlenmez.
3. `saas-deploy.yml` deploy işinde `check:headers` (`.map` sızıntı kapısı) KOŞMAZ; `.map` temizliği yalnız eklentinin `filesToDeleteAfterUpload` ayarına güvenir. Arka uç değiştiği için deploy işine `npm run check:headers` eklemek isteğe bağlı savunma derinliği olurdu.
4. Yerel `dist` ile CI aynı HEAD'de farklı ilk-yükleme toplamı veriyor (soru 9).
