# G116 Grup B — Vitest 5 + test ortamı: ön araştırma notları (Sonnet-B)

Tarih: 2026-10-27 · HEAD `114e2efa` · Kapsam: YALNIZ araştırma. Depoda hiçbir dosya değiştirilmedi, hiçbir şey kurulmadı;
`git --no-optional-locks status --porcelain` araştırma sonunda 0 satır verdi. Yalnız scratchpad'e yazıldı.

Not: "Kanıt" sütunları komut/URL + çıktı özetidir. Doğrulanamayan her şey açıkça "doğrulanamadı / ölçülmedi" yazıldı.
Depo yollarında satır numarası yerine simge/dosya adı kullanıldı.

---------------------------------------------------------------------------------------------------

## 0. Kısa sonuç

**Öneri: `ayri-kosu`** (Vitest 5.0.5 + jsdom 30.1.3 kendi koşusunda, kendi kapısıyla). Yama düzeyindeki alt küme
(vitest 4.1.12 + Testing Library yamaları; jsdom 30.0.x'te SABİT) güvenlik kazancını beklemeden verebilir (aşağıda §10-§11).

Beş ana bulgu:

1. **Tip kırığı (bloklayıcı, çözümü var):** `@testing-library/jest-dom` 7.0.1'in `types/vitest.d.ts` dosyası hâlâ
   `interface Assertion<T = any>` genişletiyor; Vitest 5 `Assertion<R, T>` istiyor. TypeScript tip parametre listeleri
   birebir aynı olmayan arayüzleri birleştirmiyor, jest-dom matcher'ları tipten düşüyor (çalışma zamanı sağlam).
   Bizde 263 / 527 test dosyası jest-dom matcher'ı kullanıyor (yalnız `toBeInTheDocument` 4 892 çağrı) ve `tests/` dizini
   `tsconfig.json` `include` içinde → `tsc --noEmit` (ve `npm run build`) yamasız KIRMIZI olur. Upstream düzeltme yok:
   jest-dom PR #742 açık/blocked, `main`'de 2026-08-09'dan beri commit yok, maintainer "no longer maintaining" yazdı.
   Çözüm: yerel `.d.ts` yaması (`Matchers<R, T>` genişletmesi). Üç bağımsız depo yamayı Vitest 5.0.5 ile doğruladı
   (fro-bot/dashboard#695: 125 hata -> 0; ever-works#2650: `tsc` temiz; accordant-eu/rebalancing-engine#148); BİZDE tsc ile
   doğrulanmadı (tsc yasak).
2. **Vitest ↔ jsdom eşleşmesi:** jsdom ≥ 30.1.0, Blob "impl" nesnesini `#impl` özel alanına taşıdı. Vitest 4.1.12'nin
   `makeCompatBlob` kodu hâlâ `blob[implSymbol]._buffer` okuyor → `URL.createObjectURL(gerçekJsdomBlob)` ve Blob gövdeli
   `Request` TypeError verir. Düzeltme Vitest 5.0.3'te (PR #11379), 4.x'e geri taşınmadı (4.1.12 notlarında yok).
   `package.json` `"jsdom": "^30.0.0"` aralığı 30.1.3'ü zaten kapsıyor → Vitest 4'te kalınırsa jsdom 30.0.x'e SABİTLENMELİ.
3. **Güvenlik:** `npm audit`'teki vitest/@vitest/mocker (moderate) kayıtları Vitest 4.1.12 ile tamamen kapanır (üç
   advisory: GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8, ve görev kartında olmayan GHSA-xp26-3454-mjgp — Windows ters-bölü
   atlatması, makinemiz Windows). Hepsi dev-sunucu/`mockerPlugin` yüzeyi; bizde browser mode ve `interceptorPlugin` yok →
   pratik maruziyet yok. Vitest 5'e geçiş güvenlik için ZORUNLU değil.
4. **Resmî kırıcı değişikliklerin çoğu bizi etkilemiyor** (grep kanıtı §2.1): üst düzey olmayan `vi.mock/unmock/hoisted` 0;
   awaitsiz `resolves/rejects` 0 (308/308 `await`/`return`); `expect.poll`, `toThrow('')`, `.sequential`, snapshot,
   `VITEST_POOL_ID`, `vitest/*` alt yol içe aktarımı (yalnız `vitest/config`), `@vitest/*` doğrudan içe aktarım, bench: hepsi 0.
5. **Gerçek riskler (yalnız tam suite ile ölçülür):** (a) `clearMocks` varsayılanı `true`, (b) `fsModuleCache` 5.0.4'ten
   itibaren varsayılan AÇIK ve bayat dönüşüm hatası açık (#11575), (c) bundled `@sinonjs/fake-timers` 15.0/15.1 → 15.4,
   (d) jsdom 30.1.x focus/CSS/selector düzeltmeleri (44 `toHaveFocus`, user-event akışları), (e) RTL/user-event yamaları.

---------------------------------------------------------------------------------------------------

## 1. Yöntem (ne yapıldı)

- Depo okuma: `apps/web/vite.config.ts`, `tests/setup.ts`, `package.json`, `tsconfig.json`, `eslint.config.js`,
  `e2e/node-globals.d.ts`, `.github/workflows/saas-ci.yml`, `.gitignore`; `tests/` üzerinde grep/tarama betikleri.
- Registry: `npm view` (salt-okunur). `npm audit --json` (salt-okunur; çıktı scratchpad'de `raw/npm-audit.json`).
- Web: `gh api` (GitHub sürüm notları, PR/issue/advisory), `curl` (unpkg/registry/raw), WebFetch (vitest.dev).
- Paket kaynağı incelemesi: vitest 5.0.5 / 4.1.12, jsdom 30.1.3, jest-dom 7.0.1, RTL 16.3.3, user-event 14.6.8,
  @vitest/mocker 5.0.5 tarball'ları `scratchpad/g116-arastirma/pkg/` altına açıldı (yalnız okundu, hiçbir kod ÇALIŞTIRILMADI).
- Tarama betikleri (yalnız dosya okur): `scratchpad/g116-arastirma/araclar/*.cjs`.
- Ham indirmeler: `scratchpad/g116-arastirma/raw/` (sürüm notları, migration.md, audit JSON, sinon CHANGELOG).
- Ölçülemeyenler: `tsc` (yasak), vitest koşusu (yasak), Node 22 altında `typeof Temporal` (yalnız Node 24.18.0 ölçüldü).

Sürüm/tarih tablosu (registry `time`):

| Paket | Mevcut (lock) | Hedef | Hedef yayın tarihi | Not |
|---|---|---|---|---|
| vitest | 4.1.10 | 5.0.5 (yedek: 4.1.12) | 5.0.5: 2026-10-15; 4.1.12: 2026-10-15 | 5.0.0: 2026-09-03; 5.1.0-beta.1: 2026-10-19 (kararlı değil) |
| jsdom | 30.0.0 | 30.1.3 | 2026-10-15 | 30.1.0: 2026-09-17 |
| @testing-library/jest-dom | 7.0.0 | 7.0.1 | 2026-08-09 | dist-tag latest 7.0.1 |
| @testing-library/react | 16.3.2 | 16.3.3 | 2026-08-27 | |
| @testing-library/user-event | 14.6.1 | 14.6.8 | 2026-10-13 | 14.6.2–14.6.8 = 7 yama |
| @testing-library/dom (örtük peer) | 10.4.1 | 10.4.2 | 2026-09-13 | yalnız devDependency pini; runtime etkisi yok |

---------------------------------------------------------------------------------------------------

## 2. Vitest 5 — resmî göç kılavuzu ve sürüm notları (birincil kaynaklar)

- Göç kılavuzu: https://vitest.dev/guide/migration (ham: https://github.com/vitest-dev/vitest/blob/v5.0.5/docs/guide/migration/index.md)
- Sürüm notları: https://github.com/vitest-dev/vitest/releases/tag/v5.0.0 (43 "Breaking Changes" maddesi) ve
  v5.0.1 / v5.0.2 / v5.0.3 / v5.0.4 / v5.0.5 (yalnız hata düzeltmeleri + 5.0.4'te `fsModuleCache` varsayılan açık).
- Duyuru yazısı: https://vitest.dev/blog/vitest-5.html

Önkoşul alıntısı: "Vitest 5.0 requires Vite >= 6.4.0 and Node.js >= 22.12.0."
`vite` artık doğrudan bağımlılık DEĞİL: "`vite` is no longer a direct dependency of `vitest`. It is now a required peer
dependency". (registry: vitest@5.0.5 `dependencies` 13 kalem, `vite` yok; `peerDependencies.vite` = `^6.4.0 || ^7.0.0 || ^8.0.0`.)

### 2.1 Kırıcı değişiklikler → bizim kullanım (grep/okuma kanıtlarıyla)

| # | Değişiklik (kaynak: göç kılavuzu bölüm adı / PR) | Bizi etkiler mi | Kanıt |
|---|---|---|---|
| 1 | Node >= 22.12, Vite >= 6.4 | Hayır | CI `actions/setup-node@v7` `node-version: 22` (22.23.4), yerel 24.18.0, Vite 8.1.5 |
| 2 | `vite` zorunlu peer ("Yarn Users Must Install vite Explicitly") | Hayır | npm kullanıyoruz; `vite` zaten `devDependencies` |
| 3 | `clearMocks` varsayılanı `true` ("clearMocks is Enabled by Default", #10613) | Belirsiz (düşük) | Aşağıda §2.2 |
| 4 | `-t` ayırıcısı `>` (#10686) | Hayır | `-t`/`--testNamePattern` kullanımı yok (CI, `.claude/`, scripts taraması) |
| 5 | Satır içi projeler `extends: true` varsayılan (#10750) | Hayır | `vite.config.ts` iki proje zaten `extends: true` |
| 6 | Referanslı config içindeki `projects` iç içe proje olur (#10846) | Hayır | projeler satır içi; `projects` alanı yok |
| 7 | Satır içi projeler Vite sunucusunu paylaşır `sharedViteServer` (#10848) | Hayır | Projelerde Vite düzeyi seçenek yok (`plugins/resolve/css` kökte); eklentiler bir kez örneklenir. `server.deps.inline` kullanmıyoruz (issue #11700 ilgisiz) |
| 8 | `vi.mock/unmock/hoisted` üst düzey değilse HATA ("Hoisted Mocking Calls Must Be at the Top Level", #10460) | Hayır | 932 `vi.mock(` çağrısı HEPSİ sütun 0; girintili `vi.mock/unmock/hoisted` = 0; 7 `vi.hoisted` hepsi `const {…} = vi.hoisted(…)` üst düzey. Kural kaynağı: @vitest/mocker@5.0.5 `chunk-hoistMocks.js` ("validate that hoisted nodes are defined on the top level of the module") |
| 9 | Awaitsiz async assertion testi BAŞARISIZ eder (#10868) | Hayır | `.resolves/.rejects/toMatchFileSnapshot` 308 kullanım; hepsi `expect(` başlangıcında `await`/`return` (betik `araclar/unawaited-strict.cjs`: strict 308, diğer 0) |
| 10 | `expect.poll` zaman aşımı (#10233) | Hayır | `expect.poll` = 0 |
| 11 | `toThrow("")` her mesajla eşleşir (#9643) | Hayır | `toThrow('')`/`toThrowError('')` = 0 |
| 12 | `loupe` -> `pretty-format`; `$` başlıklarında tırnak yok (#9609, #10170) | Hayır (kozmetik) | Snapshot kullanımı 0 (`.snap`/`__snapshots__` yok); 173 `.each` kullanımı yalnız başlık metnini etkiler; JSON raporu tüketen araç yok |
| 13 | `sequential` kaldırıldı (#10198) | Hayır | yalnız `tests/satir-atif-bekcisi.test.ts` içinde yorum metni |
| 14 | Sahte zamanlayıcılar `Temporal`'ı da taklit eder; `setSystemTime` tek başına da (#10654, #10757; sinon fake-timers 15.4) | Belirsiz (düşük) | `Temporal` kullanımı 0; Node 24.18.0'da `typeof Temporal` = `undefined` (ölçüldü). Asıl risk fake-timers 15.0/15.1 -> 15.4 (heap tabanlı zamanlayıcı, §2.3) |
| 15 | DOM ortamı: `window`/`globalThis` atamaları alttaki jsdom'a yayılır (#10373) | Hayır | 9 doğrudan atama: `window.turnstile` x5 (jsdom anahtarı değil), `window.open = vi.fn()` x2, `window.scrollTo` ve `globalThis.ResizeObserver` (`tests/setup.ts`). jsdom 30.1.3'te `open/scrollTo/print/alert/confirm` yazılabilir veri özelliği (`Window.js` `define`). `vi.stubGlobal/unstubAllGlobals` `Object.defineProperty` kullanır (setter'ı atlar) |
| 16 | `populateGlobal` `originals` artık descriptor (#10373) | Hayır | özel ortam/`populateGlobal` kullanımı 0 |
| 17 | Rapor çıktıları `.vitest/` altında; JSON/JUnit varsayılanı dosya (#10621, #10232, #10620) | Hayır | CI açık `--outputFile.json=vitest-report.json` verir: "An explicit `outputFile` is still respected and unchanged"; JsonReporter kaynağı: `this.options.outputFile ?? getOutputFile(config,'json')` -> `resolve(config.root, outputFile)` = `apps/web/vitest-report.json`. Ek alanlar (`tags`, `benchmarks`) eklenmiş, eksiltme yok |
| 18 | `VITEST_POOL_ID/WORKER_ID` 1-tabanlı (#10516) | Hayır | kullanım 0 |
| 19 | `resolveConfig` dönüşü değişti | Hayır | `resolveConfig`/`vitest/node` kullanımı 0 |
| 20 | Kaldırılan giriş noktaları (`vitest/coverage|reporters|environments|snapshot|runners|suite|mocker|internal/module-runner`) (#10222) | Hayır | tek alt yol içe aktarımı `vitest/config` (`vite.config.ts`); v5 `exports` haritasında `./config` var |
| 21 | `@vitest/expect`, `@vitest/runner` paketlendi (#10221, #10511) | Hayır | `@vitest/*` doğrudan içe aktarımı 0 |
| 22 | Assertion/Matchers tip parametreleri `R, T`; global `jest.Matchers` artık OKUNMAZ (#8266) | **EVET** | §4 |
| 23 | Sınıf mock'ları prototip zincirler (#10910) | Hayır | `vi.fn(class …)`, `mockImplementation(class …)`, `vi.fn(function …)` kalıpları 0 |
| 24 | Benchmark API yeniden yazıldı (#10113) | Hayır | `bench(` / `vitest bench` = 0 |
| 25 | Config dosyası üst dizinlerde aranmaz (#10428) | Hayır (dikkat) | CI `working-directory: apps/web`; ajan komutları "apps/web içinde" (`.claude/workflows/fable-opus-sonnet.js`). `apps/web` DIŞINDAN `vitest` çağrılırsa config bulunmaz |
| 26 | Tarayıcı modu: locator exact, `toHaveTextContent` (browser matcher), orchestrator URL, UI token, ekran görüntüsü dizini | Hayır | browser mode yok. Dikkat: göç kılavuzundaki `toHaveTextContent` BROWSER-mode matcher'ıdır; jest-dom `toHaveTextContent` (203 kullanım) etkilenmez |
| 27 | Coverage değişiklikleri | Hayır | coverage kullanımı yok |
| 28 | `fsModuleCache` varsayılan AÇIK (5.0.4, "Enable fsModuleCache by default") | Evet (karar gerekir) | §2.4 |

### 2.2 `clearMocks` ayrıntısı

- Kaynak: göç kılavuzu — "Tests that record calls outside of the test body (for example in a setup file, at the top level of a
  module, or in a `beforeAll` hook) are the most affected, because that history is cleared before the test that asserts on it runs."
- Uygulama (v5.0.5 `dist/chunks/index.aTZaPVhf.js`): `onBeforeTryTask(test)` -> `clearModuleMocks(this.config)` ->
  `vi.clearAllMocks()` (`beforeEach` kancalarından ÖNCE; yani `beforeEach` içinde kaydedilen çağrılar korunur).
  v4.1.12'de aynı kanca var, varsayılan `clearMocks: false`. `mockClear` yalnız `calls/results/instances/contexts`
  sıfırlar; `mockImplementation` ve "once" kuyruğu KALIR (`dist/chunks/spy.DDMXghXv.js`).
- Bizim durum: `beforeAll` yalnız 2 dosyada (`tests/features/drivers-excel-tarih.test.ts`,
  `tests/features/documents/evrak-excel-kolonlari.test.ts`) ve yalnız `process.env.TZ` atıyor (mock yok). Test dosyalarında
  üst düzey ifadeler yalnız prototip yamaları (`window.HTMLElement.prototype.*`), `configure({asyncUtilTimeout})`, döngüler —
  mock çağrısı yok (`araclar/toplevel-tara.cjs`). `src/lib/supabase.ts` modül kapsamında `createClient(...)` çağırıyor ama
  hiçbir test `createClient` çağrısını doğrulamıyor. 87 `vi.clearAllMocks` + çok sayıda `mockClear` zaten `beforeEach`'te.
- Sonuç: statik olarak ihlal bulunamadı; kesin yanıt yalnız tam suite ile. Kaçış kapısı: `test.clearMocks: false`.
- `vi.resetAllMocks/clearAllMocks` iç uygulaması v5'te "dirty" izlemeli (yalnız çağrılmış/yeniden yapılandırılmış mock'ları
  ziyaret eder); gözlenebilir anlam aynı, daha ucuz. `restoreAllMocks` yalnız `vi.spyOn` geri alır (v4 ile aynı).
  `vi.fn(impl).mockReset()` hâlâ `impl`e döner.

### 2.3 Sahte zamanlayıcılar

- v5.0.5 gömülü `@sinonjs/fake-timers` 15.4.0 (migration: "following the @sinonjs/fake-timers v15.4 update");
  kurulu 4.1.10 paketinde `toNotFake` yok -> 15.0.x/15.1.0-15.1.1 arası (kanıt: `setTickMode` var, `toNotFake` yok).
- sinon CHANGELOG (https://github.com/sinonjs/fake-timers/blob/main/CHANGELOG.md), aradaki maddeler: 15.1.2 `toNotFake`,
  `requestIdleCallback` uyumu; **15.2.0 "The 2000x perf increase release"**: `setInterval(0,fn)` `setTimeout(0,fn)`'yi aç bırakıyordu
  (düzeltildi), "reject non-function callbacks", bellek sızıntısı; 15.2.1 zamanlayıcı yığını başlatma; 15.3.0 interval loop-limit
  yığın izi; 15.3.1 cross-realm `Date`; 15.4.0 `Temporal` + `nextAsync` sızıntısı.
- `useFakeTimers()` varsayılan sahte küme: `nextTick` ve `queueMicrotask` HARİÇ tüm zamanlayıcılar (4.1.x ile aynı mantık);
  `setSystemTime` (sahte zamanlayıcı yokken) `toFake: ['Date','Temporal']` + `ignoreMissingTimers: true`.
- Kullanım: 29 dosyada `vi.useFakeTimers` (51 argümansız, 6 `{toFake:['Date']}`, 1 `{shouldAdvanceTime:true}`), 48 dosyada
  `setSystemTime`, 20 `advanceTimersByTime`, 24 `advanceTimersByTimeAsync`. Zamanlama sırası farkı yalnız tam suite ile ölçülür.

### 2.4 `fsModuleCache` (varsayılan açık)

- Kaynak: 5.0.4 notları ("Enable fsModuleCache by default"); doküman https://vitest.dev/config/fsmodulecache: Default `true`,
  CLI `--fsModuleCache=false`; önbellek `node_modules/.vitest-cache` (çalışma alanı kökü; bizde `apps/web/node_modules`).
- Doküman "Known Issues": anahtar = dosya içeriği + id + Vite ortam yapılandırması + coverage durumu; "plugin options"
  izlenemez, başka dosya okuyan eklentilerde önbellek bayatlayabilir.
- Açık issue #11575 (2026-10-14): modül kaynağı değişmese de (a) import başka dosyaya çözülür hâle gelirse (yanına yeni dosya
  eklemek), (b) tsconfig değişirse, (c) şablonlu dinamik import yeni dosyayla eşleşirse bayat dönüşüm sunulur; `vitest --clearCache`
  düzeltir. Ajan iş akışımız dosya ekleyip silip sık yeniden koştuğu için yerel doğrulamada yanlış yeşil/kırmızı riski var.
  CI soğuk başladığı için etkilenmez (setup-node yalnız `~/.npm` önbelleği tutar).
- Öneri: uygulama koşusunda `vite.config.ts` `test` bloğuna açık `fsModuleCache: false` (gerekçeli yorumla) veya en azından
  ilk kapı öncesi `npx vitest --clearCache`.
- Not: `import.meta.glob` içeren modüller zaten önbelleğe alınmıyor (issue #11575 metni); depodaki `?raw` bekçi testleri bu yüzden güvenli.

### 2.5 Varsayılanlar (v5.0.5 `dist/chunks/defaults.*.js` vs v4.1.12)

- `configDefaults.exclude` = `["**/node_modules/**","**/.git/**"]` (v4.1.12 ile AYNI).
- `clearMocks` false -> **true**; `injectCjsGlobals: true` (yeni seçenek, davranış aynı: `__dirname` testlerde çalışmaya devam eder —
  `tests/kontrast.test.ts` ve `tests/token-showcase-paritesi.test.ts` kullanıyor).
- `pool` varsayılan `forks`, `isolate: true`, `maxWorkers = max(availableParallelism-1, 1)` (değişmedi). VM havuzu KULLANMIYORUZ
  (issue #11380 "process is not defined" yalnız vm havuzlarında).
- Duyuru yazısına göre "`forks` with `jsdom` and isolation stayed within ±3% of Vitest 4.1" (özet; birebir alıntı değil) —
  yani süre kazancı BEKLENMEMELİ (yerel ~25 dk).

---------------------------------------------------------------------------------------------------

## 3. `apps/web/vite.config.ts` seçenekleri — v5 geçerliliği

Tür bildirimleri `vitest@5.0.5/dist/chunks/plugin.d.*.d.ts` içinde doğrulandı:

| Kullanımımız | v5'te | Kanıt |
|---|---|---|
| `import { configDefaults, defineConfig } from 'vitest/config'` | Geçerli | `dist/config.js` -> `export { c as configDefaults, ... }`, `defineConfig`; paket `exports["./config"]` |
| `test.projects` (satır içi) + `extends: true` | Geçerli (`extends?: string \| boolean`, varsayılan `true`) | `TestProjectInlineConfiguration` |
| `test.env` | Geçerli (`env?: Partial<NodeJS.ProcessEnv>`) | |
| `test.css: true` | Geçerli (`css?: boolean \| {include,exclude,modules}`) | |
| `test.testTimeout` | Geçerli | |
| `setupFiles` (proje düzeyi) | Geçerli (`string \| string[]`, diziler birleşir) | |
| `environment: 'node' \| 'jsdom'`, `include`, `exclude: [...configDefaults.exclude, ...DOM_TS]` | Geçerli | `ProjectConfig` `NonProjectOptions` listesi v4.1.12 ile AYNI (+ yalnız `sharedViteServer`) |
| 5 dosyada `// @vitest-environment jsdom` | Geçerli | `detectCodeBlock` regex'i v4.1.12 ile birebir: `/@(?:vitest\|jest)-environment\s+([\w-]+)\b/` |
| CI: `--reporter=default --reporter=json --outputFile.json=vitest-report.json` | Geçerli | `cac.*.js`: `--outputFile` "use cac's dot notation ... `--outputFile.tap=./tap.txt`"; JsonReporter açık outputFile'ı kullanır |
| `npx vitest run <dosya>` (ajan komutları) | Geçerli | konumsal filtre değişmedi |

`vite.config.ts` `tsc` programında DEĞİL (`tsconfig.json` `include`: `src`, `tests`, `e2e`, `../../packages/shared/src`).
Eslint "recommended" yapılandırması tür bilgisi kullanmıyor.

---------------------------------------------------------------------------------------------------

## 4. Tip uyumu — jest-dom 7.0.1 ↔ Vitest 5 (BLOKLAYICI, çözümlü)

Bulgular:

- jest-dom 7.0.1 `types/vitest.d.ts` (ve GitHub `main`):
  `declare module 'vitest' { interface Assertion<T = any> extends TestingLibraryMatchers<any, T> {} interface AsymmetricMatchersContaining extends TestingLibraryMatchers<any, any> {} }`.
- Vitest 5.0.5 `Assertion<R extends void | Promise<void> = void, T = unknown>` ve özel matcher genişletme noktası
  `Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown>` (`dist/chunks/config.d.*.d.ts`).
  Göç kılavuzu: "Vitest no longer reads custom matcher declarations from the global `jest.Matchers` interface."
  Vitest dokümanı (https://vitest.dev/guide/extending-matchers): `declare module 'vitest' { interface Matchers<R, T> { ... } }`.
- Upstream issue https://github.com/testing-library/jest-dom/issues/738 (açık, 2026-09-06): "Every jest-dom matcher disappears from
  the assertion type. 1,203 errors of the form: ... Property 'toBeInTheDocument' does not exist on type 'Assertion<void, HTMLElement>'";
  "The runtime side is fine — `expect.extend` still registers the matchers". TS2428 uyarısı `node_modules` içinde olduğundan
  `skipLibCheck: true` onu GİZLER; yalnız matcher'ların kaybolması görünür. Bizim tsconfig `skipLibCheck: true` -> aynı belirti beklenir.
- Düzeltme PR'ı https://github.com/testing-library/jest-dom/pull/742 AÇIK (mergeable_state "blocked", son güncelleme 2026-10-01).
  `kentcdodds` (2026-09-23): "Sorry, I'm no longer using this so I'm no longer maintaining." `main`'de 2026-08-09'dan beri commit yok;
  npm'de 7.0.1 SON sürüm. Yakın vadede yayın beklenemez.
- Topluluk çözümü (issue #738 yorumu, andrew-tinekov, "Verified against vitest@5.0.0 and jest-dom@7.0.1: 0 type errors, and 951 unit tests pass"):
  ```ts
  import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'
  declare module 'vitest' {
    interface Matchers<R, T> extends TestingLibraryMatchers<unknown, R> {}
  }
  ```
  "The type parameter list has to repeat Vitest's own declaration". `AsymmetricMatchersContaining` için ayrı blok GEREKMEZ
  (Matchers'tan kalıtım alır; ayrıca genişletmek TS2320 verir). `ReturnType<ExpectStatic['stringContaining']>` kullanmak döngüsel (TS2310).
- BAĞIMSIZ DOĞRULAMALAR (hedef sürüm 5.0.5 ile, başka depolar):
  * https://github.com/fro-bot/dashboard/pull/695 — "On Vitest 5, Check Types fails with 125 errors such as `Property 'toBeInTheDocument' does not exist on type
    'Assertion<void, HTMLElement>'`"; analiz: jest-dom kök girişi global `jest.Matchers` genişletir (Vitest 5 okumaz), `/vitest` girişi tek parametreli `Assertion<T>`
    genişletir (birleşmez; `skipLibCheck` TS2428'i gizler). Yama dosyası 12 satır (`web/src/jest-dom.d.ts`); "On #694's branch (Vitest 5.0.5) with this file added:
    `check-types` reports 0 errors, down from 125"; Vitest 4'te yama etkisiz (birleşmez, zararsız).
  * https://github.com/ever-works/ever-works/pull/2650 — izole projede (vitest 5.0.5, jest-dom 6.9.1, TS 5.9.3): yamasız aynı TS2339 hataları, yamayla `tsc` temiz,
    bilinmeyen matcher hâlâ hata (`@ts-expect-error` ile sınanmış). Yama `Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> extends TestingLibraryMatchers<unknown, R>`
    biçiminde (Vitest'in kendi bildirimini AYNEN tekrar ediyor).
  * https://github.com/accordant-eu/rebalancing-engine/pull/148 — aynı yama `setupTests.ts` içinde, `// eslint-disable-next-line @typescript-eslint/no-empty-object-type` ile
    (typescript-eslint "recommended" boş arayüzü yakalar -> bizde de gerekecek).
  * ÇELİŞKİLİ veri noktaları:
    - https://github.com/vitest-dev/vitest/issues/11233 (vitest 5.0.0, TS 6, jest-dom ^7.0.0) ve https://github.com/jrhahn/ai-trainer/pull/835 ("tsc -b reported 1008 errors ...
      The setup file now imports `@testing-library/jest-dom/vitest`" -> `npm run build` 0 tip hatası, 1176 test geçti): KÖK girişten (`@testing-library/jest-dom`) `/vitest`
      girişine geçmek hataları gideriyor. Bizde `tests/setup.ts` ZATEN `/vitest` girişini kullanıyor.
    - jest-dom #738 raporcusu `/vitest` girişiyle 1 203 hata gördü (TS 7.0.2 ve 5.9, minimal repro: `import '@testing-library/jest-dom/vitest'` + `expect(document.body).toBeInTheDocument()`);
      https://github.com/shira022/deskspawn/issues/192 (pnpm; vitest 5.0.5 + jest-dom 7.0.1): 118 TS2339; orada `Matchers<R,T>` yaması da etki ETMEDİ ("declare module 'vitest'
      augmentation ... either Assertion or Matchers ... still 118") — pnpm eş-bağımlılık kopyaları gibi bir ortam etkisi olası; bizim npm (düz düzen) kurulumumuzda doğrulanmadı.
    - Sonuç: sonuç ortama/tsconfig'e/bildirim sırasına bağlı görünüyor -> bizde tsc ile DOĞRULAMADAN "çalışır" da "bozulur" da denemez. Uygulama koşusu İLK kapısı: yamasız
      `npx tsc --noEmit` (hata var mı?), ardından yamayla (0 hata mı?). Çoğunluk kanıtı (5 bağımsız rapor) yamasız hata yönünde; yama 3 depoda 5.0.5 ile doğrulanmış.
- Bizdeki etki: `tests/setup.ts` `import '@testing-library/jest-dom/vitest'` (çalışma zamanı kaydı, v5 ile sorunsuz: dosya yalnız
  `expect.extend(extensions)` yapar). 263 test dosyası, 4 892 `toBeInTheDocument`, 622 `toHaveAttribute`, 261 `toBeDisabled`, 203
  `toHaveTextContent`, 179 `toHaveClass`, 132 `toBeEnabled`, 126 `toHaveValue`, 46 `toBeChecked`, 44 `toHaveFocus` ... -> binlerce TS2339.
- Öneri (uygulama koşusu için): `apps/web/tests/` altına küçük bir `.d.ts` yaması (ad önerisi: `tests/jest-dom-vitest5.d.ts`; `tsconfig`
  `include` zaten `tests` içeriyor). `eslint . ` `@typescript-eslint/no-empty-object-type` boş arayüzü yakalar -> satır içi gerekçeli
  `eslint-disable-next-line`. Emsal: depoda zaten yerel d.ts yamaları var (`e2e/node-globals.d.ts`, `src/types/turnstile.d.ts`);
  yeni bağımlılık DEĞİL. `tests/setup.ts` içindeki `import '@testing-library/jest-dom/vitest'` kalabilir (çalışma zamanı için) —
  istenirse tip yüklemesini atlamak için `import * as matchers from '@testing-library/jest-dom/matchers'; expect.extend(matchers)`.
- Doğrulama durumu: BİZİM depoda `tsc` ile doğrulanmadı (tsc yasak). Uygulama koşusunun İLK kapısı: `npx tsc --noEmit` = 0 hata.

Diğer tipler: `Mock`, `MockInstance`, `Mocked*`, `Procedure`, `Constructable` bildirimleri 4.1.12 ile aynı biçimde; `vi` yüzeyinde (45 -> 47 üye)
KALDIRILAN yok; eklenenler `when`, `isWhenChain`; `useFakeTimers` yapılandırma tipi adı değişti (`Config`, yapısal olarak uyumlu);
`stubEnv` PROD/DEV/SSR için `undefined` da kabul eder. Testlerin `vitest`ten aldığı 9 ad (describe, it, expect, vi, beforeEach, afterEach,
beforeAll, afterAll, Mock) v5 dışa aktarımlarında var (`araclar/vitest-imports.cjs`).

`@types/node`: Vitest 5 için isteğe bağlı peer (`^22.0.0 || >=24.0.0`); bizde ÜST DÜZEY `@types/node` yok (yalnız exceljs -> fast-csv altında
iç içe 14.18.63). Depo Node tiplerini kendi yaması ile veriyor (`e2e/node-globals.d.ts`: `process`, `node:fs|path|url`, `Buffer`). v4.1.10 ile
aynı durum; `skipLibCheck: true`. SORUN DEĞİL, ama dikkat: v5 `.d.ts`leri `node:` içe aktarımları yapıyor (4.1.10 da yapıyordu).

---------------------------------------------------------------------------------------------------

## 5. jsdom 30.0.0 -> 30.1.3

Sürüm notları: https://github.com/jsdom/jsdom/releases/tag/v30.0.1 , v30.1.0 , v30.1.1 , v30.1.2 , v30.1.3.

Bizi ilgilendirebilecek maddeler:

- 30.1.0: `window.close()` belge/DOM'a tutulan başvurularla erişimi korur; adlandırılmış erişim (`document.myForm`);
  `QuotaExceededError`; çok sayıda performans/doğruluk düzeltmesi (kontrol akışı, mutation observer, CDATA...); `querySelectorAll`,
  `[data-state=""]` büyük-küçük harf duyarlılığı; `getComputedStyle` düzeltmeleri; `<select>`/radyo grup güncellemeleri.
- 30.1.1: **focus/blur** davranışı düzeltmeleri (`element.focus()` artık devre dışı form kontrolü ve `type=hidden`+`tabindex` öğeleri odaklamaz).
- 30.1.2: `element.focus()` artık 'display' ile gizlenmiş öğeleri odaklamaz; hesaplanmış stil bayatlığı düzeltmeleri.
- 30.1.3: XHR çerez/kimlik düzeltmeleri; hesaplanmış stil kısaltma değerleri; seçici düzeltmeleri.
- Bizim yüzey: 44 `toHaveFocus`, 6 `toBeVisible` (`tests/routes/settings-subscription.test.tsx`, `tests/ui/acilir-satir.test.tsx`), 1786 `userEvent.setup()`,
  Radix odak iadesi yaması testleri (`tests/ui/overlay.test.tsx`, K-G113-20), `css: true` ile yalnız `sonner/dist/styles.css` işlenir (Tailwind
  `app.css` testlerde dönüştürülmez; yalnız ham metin okunur). `toHaveStyle`/`getComputedStyle`/`toHaveFormValues` kullanımı = 0
  (jest-dom #741 "toHaveFormValues() fails with jsdom v30" ve #743 "toHaveStyle is now defaulting to px" bizi ETKİLEMEZ).
- Motor aralığı 30.0.0 ile AYNI: `^22.22.2 || ^24.15.0 || >=26.0.0` (CI 22.23.4 ve yerel 24.18.0 uygun).
- Bağımlılık aralıkları (30.0.0 -> 30.1.3): `undici ^8.7.0 -> ^8.12.1`, `@asamuzakjp/dom-selector ^8.2.5 -> ^10.0.3`,
  `@asamuzakjp/css-color ^6.0.5 -> ^7.1.3`, `data-urls ^7 -> ^8`, `html-encoding-sniffer ^6 -> ^7`, `w3c-xmlserializer ^5 -> ^6`,
  `whatwg-url ^17.1.0 -> ^17.2.0`, `symbol-tree` kaldırıldı. (registry + https://unpkg.com/jsdom@30.1.3/package.json)

### 5.1 KRİTİK: Vitest 4.x ile jsdom 30.1.x BİRLİKTE KULLANILAMAZ (Blob)

- Vitest issue https://github.com/vitest-dev/vitest/issues/11336: "jsdom 30.1: `URL.createObjectURL` and Blob request bodies throw
  `Cannot read properties of undefined (reading '_buffer')`" — tablo: vitest 4.1.11 + jsdom 30.1.0 -> `TypeError ... '_buffer'`.
- Kaynak kanıtı: jsdom 30.1.3 `lib/generated/idl/utils.js` impl'i `#impl` özel alanında tutuyor; Vitest 4.1.12 `dist/chunks/index.*.js`
  `makeCompatBlob(blob) { const buffer = blob[implSymbol]._buffer; ... }` (implSymbol artık undefined). Vitest 5.0.5 `implForWrapper` ile
  alıyor (`createBlobImplGetter`).
- Düzeltme: Vitest PR https://github.com/vitest-dev/vitest/pull/11379 (5.0.3, 2026-09-30). 4.1.12 sürüm notlarında YOK (yalnız mocker sertleştirmesi).
- Bizdeki etki: `URL.createObjectURL`'ı GERÇEK çağıran test yok denecek kadar az — tüm kullanımlar `vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:sahte-url')`
  veya `vi.stubGlobal('URL', {...})` (`tests/excel.test.tsx`, `tests/lib/indir.test.ts`, `tests/features/use-excel-aktar.test.ts`, ...). Kaçak yol bulunursa
  (mock'lanmamış bir tıklama akışı) TypeError çıkar. Tam suite ile doğrulanmalı.
- Ayrıca açık: Vitest #11587 "jsdom env: Request with a FormData body drops File bytes and name" — bizde `new Request(`/`new FormData(` kullanımı 0.
- Sonuç: Vitest 4'te kalınırsa `jsdom` `~30.0.1`/`30.0.1`e SABİTLE (`^30.0.0` 30.1.3'ü çeker; `npm update`/lock yenilemesi sessizce atlatır).
  Vitest 5.0.5 ile 30.0.x ve 30.1.x İKİSİ de çalışır (5.0.3+).

### 5.2 undici / css-tree (source-map-js) açıkları jsdom 30.1.3 ile kapanıyor mu?

- undici: advisory'ler 8.0.0-8.12.1 aralığında (GHSA-xjj6-f33q-929c yüksek, GHSA-4qv8-2p9j-2685, GHSA-f72v-6w45-q472 orta; hepsi 8.12.2'de düzeltildi;
  eski 8.10.2 grubu da). jsdom 30.1.3 `undici ^8.12.1` — TABAN (8.12.1) hâlâ 3 advisory'ye açık (jsdom 30.1.3 2026-10-15'te çıktı, advisory'ler 2026-10-23). Ama aralık
  8.12.2/8.12.3'ü KAPSIYOR (registry latest 8.12.3, `gh api advisories?affects=undici@8.12.3` = boş). Kilit dosyada undici 8.9.0, `^8.12.1`i sağlamadığından jsdom
  yükseltmesi npm'i 8.12.3'e çözümletmelidir -> pratikte kapanır, ama meta veriyle GARANTİ değil; kurulumdan sonra `npm ls undici` >= 8.12.2 doğrulanmalı.
  Üstelik jsdom 30.0.0 da `undici ^8.7.0` ile 8.12.3'e çözülebilir: undici düzeltmesi jsdom yükseltmesine BAĞLI DEĞİL (kilit güncellemesi yeter).
- source-map-js: advisory GHSA-68fv-2mgg-jv7q (yüksek), `>= 1.0.0 < 1.2.2`. css-tree 3.2.1 (en son) `source-map-js ^1.2.1`. jsdom 30.1.3 bunu DEĞİŞTİRMİYOR ->
  jsdom yükseltmesi source-map-js açığını KAPATMAZ; düzeltme kilit dosyasında `source-map-js` 1.2.1 -> 1.2.2 (üç tüketici: css-tree [jsdom], @tailwindcss/node, postcss [vite]).
- Doğrulama: `npm audit --json` (raw/npm-audit.json) ve GitHub advisory sorguları (`affects=` ile): undici@8.12.1 üç GHSA, undici@8.12.3 yok; source-map-js@1.2.1 GHSA-68fv, 1.2.2 yok.

---------------------------------------------------------------------------------------------------

## 6. Testing Library paketleri

- `@testing-library/jest-dom` 7.0.0 -> 7.0.1: tek değişiklik "declare vitest as an optional peer dependency (#733)": `peerDependencies.vitest ">= 0.32"` (opsiyonel),
  `@testing-library/dom ">=10 <11"`, Node >= 22. Vitest 5.0.5 peer'ı sağlar. Çalışma zamanı girişi `dist/vitest.mjs`: `expect.extend(extensions)`.
  Tip sorunu §4.
- `@testing-library/react` 16.3.2 -> 16.3.3: "Avoid act() re-entrant when dispatching events (#1468)": `eventWrapper` iç içe çağrıda yeni `act` sarmaz
  (`inEventWrapper` bayrağı). Peer: react/react-dom 18||19, @types/react(-dom), `@testing-library/dom ^10.0.0`. Etki: düşük; iç içe `act` uyarıları azalabilir.
  Tam suite ile doğrulanır. (289 dosya RTL kullanıyor, 23 dosya `fireEvent`.)
- `@testing-library/user-event` 14.6.1 -> 14.6.8: 14.6.3 manuel yama sürümü; 14.6.4 klavye `repeat` özelliği; **14.6.5 `tab` yeniden hedefleme (keydown sırasında odak
  taşınırsa)**; 14.6.6 `pointerType` varsayılanı "undefined" dizesi yerine boş dize; 14.6.7 DataTransfer biçim takma adları + iframe klavye desteği; 14.6.8 programatik `null`
  input değeri boş dize sayılır. Peer: `@testing-library/dom >=7.21.4`. Etki: düşük ama odak/klavye/pointer yüzeyine dokunuyor (201 dosya, 1786 `userEvent.setup()`,
  Radix Select/Dialog akışları). Tam suite ile doğrulanır.
- `@testing-library/dom` (örtük peer) 10.4.1 -> 10.4.2: yalnız devDependency `@types/node` pini; çalışma zamanı bağımlılıkları aynı. İsteğe bağlı.
- Kaynaklar: https://github.com/testing-library/react-testing-library/releases/tag/v16.3.3 (PR #1468), https://github.com/testing-library/user-event/releases
  (v14.6.2..v14.6.8), https://github.com/testing-library/jest-dom/releases/tag/v7.0.1 , https://github.com/testing-library/dom-testing-library/releases/tag/v10.4.2.

---------------------------------------------------------------------------------------------------

## 7. Güvenlik (advisory) özeti — bu grup

| GHSA | Paket | Aralık | Düzeltme | Bizde |
|---|---|---|---|---|
| GHSA-82fw-gwwq-j7x9 (orta, CVSS 5.9; yol aşımı/dosya okuma, redirect mock) | vitest, @vitest/mocker | >= 2.1.0 < 4.1.11; 5.x: >= 5.0.0-beta.1 < 5.0.0-rc.2 | 4.1.11 / 5.0.0-rc.2 | mevcut 4.1.10 etkilenir |
| GHSA-qxg6-89mg-rqv8 (orta, CVSS 4.7; kod enjeksiyonu, manual mock kaydı) | @vitest/mocker | >= 2.1.0-beta.7 < 4.1.12; 5.x: < 5.0.3 | 4.1.12 / 5.0.3 | mevcut 4.1.10 etkilenir |
| GHSA-xp26-3454-mjgp (orta, CVSS 5.9; Windows ters-bölü ile 82fw düzeltmesini atlatma) | @vitest/mocker | >= 4.1.11 < 4.1.12; >= 5.0.0-rc.2 < 5.0.3 | 4.1.12 / 5.0.3 | `npm audit` henüz listelemiyor; GitHub DB listeliyor. Makine Windows |

Hepsi dev-sunucu yüzeyi (`mockerPlugin`/`interceptorPlugin`, Vite HMR WebSocket); advisory metni: "Node runs do not register these handlers". Bizde ne browser mode ne
`interceptorPlugin` var -> pratik maruziyet yok, ama `npm audit` kayıtları (moderate x2) 4.1.12 ya da 5.0.3+ ile kapanır.
`gh api advisories?affects=` kontrolü: vitest@4.1.12 ve @vitest/mocker@4.1.12 ve 5.0.5 için kayıt YOK; yeni transitif bağımlılıklar (chai@6.3.0, obug@3.0.0, std-env@4.3.0,
tinyexec@1.3.1, picomatch@4.0.7, tinybench@6.2.2, tinyglobby@0.2.17, magic-string@1.4.3, es-module-lexer@2.3.2, why-is-node-running@3.2.1, expect-type@1.4.0) için de kayıt YOK.
Hedef sürümler (jsdom 30.1.3, jest-dom 7.0.1, RTL 16.3.3, user-event 14.6.8, dom 10.4.2) için kayıt YOK.

---------------------------------------------------------------------------------------------------

## 8. Node / Vite / peer uyumu

| Eşleşme | Gereken | Bizde | Sonuç |
|---|---|---|---|
| vitest@5.0.5 `engines.node` | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` | CI 22.23.4; yerel 24.18.0 | uyumlu |
| jsdom@30.1.3 `engines.node` | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` | aynı | uyumlu (30.0.0 ile aynı taban) |
| jest-dom@7.0.1 `engines.node` | `>=22` | aynı | uyumlu |
| vitest@5.0.5 `peerDependencies.vite` | `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0` | vite 8.1.5 (hedef 8.3.5) | uyumlu |
| undici@8.12.x `engines.node` | `>=22.19.0` | aynı | uyumlu |
| Vitest 5.0.x + Vite 8.3.x birlikte kullanım kanıtı | — | Vitest issue #11575: "vitest 5.0.3, vite 8.3.4" | dolaylı kanıt (uyumsuzluk bildirimi bulunamadı) |
| vitest@5.0.5 isteğe bağlı peer `@types/node` | `^22.0.0 \|\| >=24.0.0` | üst düzeyde yok | sorun değil (§4) |

Node 22'de `typeof Temporal` ölçülmedi (yalnız 24.18.0'da `undefined`). Node 26'da yerel `Temporal` olursa fake-timers onu da taklit eder
(kullanımımız yok; `toNotFake: ['Temporal']` ile kapatılabilir).

Depo yolu `E:\Proje\Kayıt` ASCII dışı bir karakter içeriyor ("ı"); v5'te bununla ilgili bilinen yol sorunu bulunamadı (issue araması boş), ilk tam koşuda izlenmeli.

---------------------------------------------------------------------------------------------------

## 9. Açık upstream sorunlar (Vitest 5.0.x) ve bizdeki alaka

| Issue | Konu | Alaka |
|---|---|---|
| #11575 (açık) | fsModuleCache bayat dönüşüm | Evet -> `fsModuleCache: false` önerisi |
| #11380 (açık) | vm havuzunda `process is not defined` | Hayır (forks) |
| #11700 (açık) | paylaşılan Vite sunucusu + `server.deps.inline` | Hayır (kullanmıyoruz) |
| #11587 (açık) | jsdom `Request` + `FormData` Blob baytları | Hayır (kullanım yok) |
| #11712 (açık) | vmThreads + setup `vi.mock` | Hayır |
| #11748, #11244, #11691 (açık) | fsModuleCache kilit/paylaşım/konum | Hayır (yalnız performans) |

### 9.1 Gerçek dünya göç göstergeleri (başka depolar, Vitest 5.0.5; yalnız gösterge, bizim kanıtımız değil)

- kelta-io/kelta#2078: 283 dosya / 3 473 test, Vitest 4.1.12 -> 5.0.5, "No test changed", yalnız jest-dom tip yaması (`vitest.setup.ts` içinde `Matchers<R,T>`); vite 7.3.7, Node 24.
- jrhahn/ai-trainer#835: 79 dosya / 1 176 test geçti; tek kod değişikliği jest-dom içe aktarımını `/vitest` yapmak.
- shira022/deskspawn#192: 43 dosya / 973 test çalışma zamanında geçti; yalnız tipler 118 hata (pnpm; yama etkisizdi).
- fro-bot/dashboard#695, ever-works/ever-works#2650, accordant-eu/rebalancing-engine#148: yalnız tip yaması, test değişikliği yok.
- lhsalas/pto-calendar#212: Vitest 5'i "göç" sayıp Dependabot'ta yoksaydı (tip hataları + `@vitest/coverage-v8` eşleşmesi); bizde coverage paketi YOK.
- Genel okuma: çalışma zamanı göçü sorunsuz raporlanıyor; sürtünme tiplerde (jest-dom) ve `@vitest/coverage-v8` eşleşmesinde.

---------------------------------------------------------------------------------------------------

## 10. Karar matrisi (neden `ayri-kosu`)

- Neden "simdi" değil: (i) jest-dom tip yaması gerekli yeni bir dosya + lint istisnası; (ii) tam suite (527 dosya / 10 273 test, yerelde ~25 dk) iki kez (bisect)
  koşmak gerekir; (iii) karar gerektiren üç ayar (`clearMocks`, `fsModuleCache`, tip yaması); (iv) jest-dom'un tipleri yayımlanana kadar yama "bizim bakım borcumuz" olur.
- Neden "ertele" değil: bloklayıcı yok; yama üçüncü taraflarca doğrulanmış; Vitest 5.0.5 kararlı (5.0.0'dan beri 5 yama); kullanıcı en güncel kararlı sürümleri istiyor.
- Neden alt küme "simdi" verilebilir: Vitest 4.1.12 + jest-dom 7.0.1 + RTL 16.3.3 + user-event 14.6.8 (jsdom 30.0.x'te sabit) güvenlik kayıtlarını kapatır ve Vitest 5'in tüm tip/yapılandırma
  riskini taşımaz. Yine de tam suite/tsc/lint kapısı gerekir (RTL/user-event davranış yamaları).

---------------------------------------------------------------------------------------------------

## 11. Göç planı (ayri-kosu — Vitest 5.0.5 + jsdom 30.1.3)

Ön durum kaydı: tsc 0, eslint 0, tam vitest 527 dosya / 10 273 test, süre.

1. `apps/web` içinde: `npm install -D vitest@5.0.5 jsdom@30.1.3 @testing-library/jest-dom@7.0.1 @testing-library/react@16.3.3 @testing-library/user-event@14.6.8`
   (Fable/Opus kararı; ben çalıştırmadım). Kurulum sonrası `npm ls undici source-map-js` (>= 8.12.2 / >= 1.2.2 değilse `npm update undici source-map-js`).
2. Tip yaması dosyası ekle (§4) -> `npx tsc --noEmit` = 0 hata (İLK KAPI).
3. `vite.config.ts` `test` bloğu: `fsModuleCache: false` (gerekçeli yorum). `clearMocks` varsayılan (true) bırakılır; tam suite kırarsa önce kök neden (import-zamanı çağrı), gerekirse `clearMocks: false`.
4. `.gitignore`: `apps/web/.vitest/` (savunmacı; açık outputFile ile bugün oluşması beklenmez).
5. Bisect: (A) vitest 5.0.5 + jsdom 30.0.x sabit -> tam suite; (B) jsdom 30.1.3 -> tam suite. Başarısızlık kümeleri: odak/`toHaveFocus` (jsdom), `toHaveBeenCalled` import-zamanı (clearMocks), zamanlama (fake-timers).
6. Kapılar: `npm run lint`, `npm run typecheck`, hedefli: `tests/ui/overlay.test.tsx` (36), `tests/ui/acilir-satir.test.tsx`, `tests/routes/settings-subscription.test.tsx`, fake-timers dosyaları (29), `tests/excel.test.tsx`,
   `tests/features/use-excel-aktar.test.ts`, `tests/lib/indir.test.ts`; sonra tam `npm run test` (527 / 10 273, 0 başarısız, 0 yakalanmamış hata); CI parity: `npm run test -- --reporter=default --reporter=json --outputFile.json=vitest-report.json`
   sonrası `apps/web/vitest-report.json` var mı; `npm run build` + `check:bundle` (Vitest paketi etkilemez ama build tsc içerir).
7. Node matrisi: yerel 24.18.0 + CI 22 (PR CI) — ikisi de yeşil.
8. Geri alma: `vitest@4.1.12` + `jsdom@~30.0.1` + yama dosyasını sil.

Vitest 4 kalırsa (alt küme): `npm install -D vitest@4.1.12 @testing-library/jest-dom@7.0.1 @testing-library/react@16.3.3 @testing-library/user-event@14.6.8` ve `package.json` `jsdom` -> `~30.0.1` (jsdom 30.1.x'e kayma yasak).

---------------------------------------------------------------------------------------------------

## 12. Açık sorular

1. Kullanıcı, jest-dom Vitest 5 desteğini yayımlamadan önce yerel `.d.ts` yamasıyla Vitest 5'e geçmeyi onaylıyor mu (yeni bağımlılık değil, yeni dosya)? Aksi hâlde 4.1.12'de kalıp jest-dom düzeltmesini beklemek.
2. `fsModuleCache: false` ve `clearMocks` tutumu (karar).
3. Yamalı tip bildiriminin `tsc` ile doğrulanması uygulama koşusunda yapılacak (araştırmada tsc yasaktı).
4. jsdom 30.1.x odak/CSS düzeltmelerinin (44 `toHaveFocus`, user-event) ve fake-timers 15.4'ün gerçek etkisi ölçülmedi.
5. Node 22'de `typeof Temporal` ölçülmedi.
6. Yerel tam suite süresinin v5'te değişimi ölçülmedi (blog: forks+jsdom ±%3).
7. Vitest 4'te kalınırsa `jsdom` sabitlemesi (`~30.0.1`) onayı.
8. `@testing-library/dom` 10.4.2 bu gruba alınsın mı (etkisiz).
9. Vitest 5.1.0-beta.1 var (kararlı değil); 5.0.x'te yeni yama çıkarsa hedef güncellenir.

---------------------------------------------------------------------------------------------------

## 13. Birincil kaynak URL'leri

- https://vitest.dev/guide/migration · https://github.com/vitest-dev/vitest/blob/v5.0.5/docs/guide/migration/index.md
- https://github.com/vitest-dev/vitest/releases/tag/v5.0.0 · /v5.0.1 · /v5.0.2 · /v5.0.3 · /v5.0.4 · /v5.0.5 · /v4.1.11 · /v4.1.12
- https://vitest.dev/blog/vitest-5.html · https://vitest.dev/guide/extending-matchers · https://vitest.dev/config/fsmodulecache
- https://github.com/vitest-dev/vitest/pull/10373 (DOM atamaları) · /pull/10460 (hoisting) · /pull/11379 (jsdom 30.1 Blob) · /issues/11336 · /issues/11575 · /issues/11380
- https://github.com/testing-library/jest-dom/issues/738 · /pull/742 · /issues/741 · /issues/743 · /releases/tag/v7.0.1
- https://github.com/jsdom/jsdom/releases/tag/v30.0.1 … v30.1.3 · https://unpkg.com/jsdom@30.1.3/package.json
- https://github.com/sinonjs/fake-timers/blob/main/CHANGELOG.md
- https://github.com/testing-library/react-testing-library/releases/tag/v16.3.3 · https://github.com/testing-library/user-event/releases
- https://github.com/advisories/GHSA-82fw-gwwq-j7x9 · GHSA-qxg6-89mg-rqv8 · GHSA-xp26-3454-mjgp · GHSA-68fv-2mgg-jv7q · GHSA-xjj6-f33q-929c · GHSA-4qv8-2p9j-2685 · GHSA-f72v-6w45-q472
- https://registry.npmjs.org/vitest/5.0.5 · https://registry.npmjs.org/jsdom/30.1.3 · https://unpkg.com/vitest@5.0.5/package.json
