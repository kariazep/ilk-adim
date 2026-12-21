# G116 · Sonnet-A · TypeScript 7 (derleyici) ve lint zinciri uyumu — ön araştırma notları

Tarih: 2026-10-27 · Depo: `E:/Proje/Kayıt` (HEAD `114e2efa`, dal `dev`) · Paket kökü: `apps/web`
Kapsam: yalnız araştırma. Depo SALT-OKUNUR kaldı; hiçbir şey kurulmadı, `tsc` / `vitest` / `eslint` / `build` koşulmadı.

---

## 0. Tek bakışta sonuç

| Soru | Kısa yanıt |
| --- | --- |
| `typescript` 6.0.3 → 7.0.2 düz yükseltme yapılabilir mi? | **HAYIR.** `typescript-eslint` (kurulu 8.65.0, hedef 8.72.1, canary 8.72.2-alpha.2) peer aralığı `>=4.8.4 <6.1.0` → `npm install/ci` ERESOLVE verir; peer'i zorlasan bile `typescript-estree` içe aktarılırken çöker (TS 7 paketinde klasik JS API yok). |
| TS 7'yi hiç kullanamaz mıyız? | **Kullanırız**, Microsoft'un önerdiği yan yana düzenle: `typescript` → `@typescript/typescript6` (TS 6 API'si, lint için) + `@typescript/native` → `typescript@7` (`tsc` için). Bu iki satırlık **yeni bağımlılık girdisi**dir → CLAUDE.md gereği kullanıcı kararı. |
| Tip bilgisiz lint (recommended) fark yaratır mı? | **Hayır.** Tip-bilgisiz yolda bile `ts.createSourceFile` ve modül kapsamında `ts.Extension.Cjs` kullanılıyor; kanıt aşağıda (§4.5). |
| Bizim tsconfig TS 7'de geçerli mi? | Seçeneklerin tamamı 7.0.2'nin seçenek tablosunda var; 6.0'da kaldırılan hiçbir seçeneği/sözdizimini kullanmıyoruz (§5). **Derleme sonucu (0 hata) ölçülemedi** — `tsc` koşmak yasaktı. |
| Vite 8 / Vitest / plugin-react / Playwright / Deno TS 7'den etkilenir mi? | Çalışma zamanında **hayır** (hiçbiri `typescript` paketini içe aktarmıyor). **Tip düzeyinde** belgelenmiş iki tuzak var: vitest 5.0.x × TS 7 `.not` ve vitest 5 × jest-dom matcher tipleri (§8). |
| TS 6.x bakımı? | 6.0.3 resmen "son JS-tabanlı sürüm"; 6.1 yok; `release-6.0` dalı 2026-04-15'ten beri hareketsiz; resmî destek/EOL taahhüdü **bulunamadı**. |
| Öneri | **AYRI KOŞU** (diğer tüm gruplardan sonra, kullanıcı onayı + kurulumsuz ön ölçüm kapılı); kapı geçilmezse **ERTELE** (TS 6.0.3'te kal). Ayrıntı §9. |

---

## 1. Yöntem ve sınırlar

Kullanılan salt-okunur yollar:
- `npm view …` (registry meta verisi) ve registry tarball'ları (`curl` ile ayrı bir dizine indirildi, YALNIZ okundu, hiçbir dosya çalıştırılmadı): `typescript@7.0.2`, `@typescript/typescript6@6.0.2`.
- `gh api` (yalnız GET): GitHub issue/PR/release/branş/commit meta verisi.
- `curl` + `WebFetch` + `WebSearch`: resmî blog yazıları, belgeler.
- Yerel `grep`/`git grep`, `node_modules` içindeki mevcut sürümlerin kaynağını okuma, CI çalışma kayıtları (`gh api …/actions/runs/<id>/jobs`).

Ölçülemeyenler (yasak): `tsc` ile TS 7 derlemesi, `npm ls` dışındaki kurulum denemeleri, `eslint` koşusu. Bu yüzden "bizim kodumuz TS 7'de 0 hata verir" iddiası **doğrulanamadı**; ön ölçüm komutları §9'da.

İndirilen tarball'lar: `…/scratchpad/g116-arastirma/dl-ts702/extract/package` (typescript 7.0.2), `…/dl-ts6compat/extract/package` (@typescript/typescript6 6.0.2). Duyuru metinlerinin düz metin kopyaları: `dl-announce/ts7.txt`, `dl-71beta/ts71beta.txt`, `dl-ts60/ts60.txt`.

---

## 2. Ölçülen başlangıç durumu

| Öğe | Değer | Kaynak |
| --- | --- | --- |
| `apps/web/package.json` | `"typescript": "^6.0.3"`, `"typescript-eslint": "^8.65.0"` | dosya |
| Kurulu (lock) | `typescript` 6.0.3 (`package-lock.json` girdisi `node_modules/typescript`), `typescript-eslint` 8.65.0 | `npm ls typescript --all` |
| npm dist-tags `typescript` | `latest` 7.0.2 · `rc` 7.0.1-rc · `beta` 7.1.0-beta · `next` 7.1.0-dev.20261027.1 | `npm view typescript dist-tags` |
| Yayın tarihleri | 6.0.2 = 2026-03-23 · 6.0.3 = 2026-04-16 · 7.0.1-rc = 2026-06-18 · 7.0.2 = 2026-07-08 · 7.1.0-beta = 2026-10-20 | `npm view typescript time` |
| npm dist-tags `typescript-eslint` | `latest` 8.72.1 (2026-10-26) · `canary` 8.72.2-alpha.2 (2026-10-27) | `npm view typescript-eslint dist-tags` |
| `typescript`'e bağımlı/peer'li paketler (kurulu ağaç) | YALNIZ `typescript-eslint` zinciri (`@typescript-eslint/{eslint-plugin,parser,typescript-estree,project-service,tsconfig-utils,type-utils,utils}`, `ts-api-utils`) | `npm ls typescript --all` |
| 52 doğrudan bağımlılığın `latest` sürümleri | `typescript` peer/dependency bildiren TEK paket `typescript-eslint` | `npm view <pkg> peerDependencies.typescript` döngüsü |
| `tsc` kullanan yerler | `apps/web/package.json` betikleri `build` (`tsc --noEmit && vite build`) ve `typecheck`; CI `saas-ci.yml` (typecheck + build), `saas-deploy.yml` (build), `saas-e2e.yml` (build); Fable betikleri `npx tsc --noEmit` ister (`.claude/workflows/fable-opus-sonnet.js`) | `git grep` |
| `typescript` JS API'sini içe aktaran depo kodu | **YOK** (src, tests, e2e, apps/web/scripts/*.mjs, `.claude/araclar/*`, packages/shared) — yalnız eski bir plan belgesi (`docs/superpowers/plans/2026-10-07-…`) tarihsel olarak `ts.createSourceFile`'dan söz eder | `git grep` + `grep` |
| tsconfig sayısı | 1 (`apps/web/tsconfig.json`); `packages/shared/eslint.config.js` apps/web yapılandırmasını yeniden dışa aktarır | `git ls-files` |
| `.vscode/` | depoda yok (düzenleyici ayarı sabitlenmemiş) | `ls` |
| CI süreleri (run 40455774796, dev push, 114e2efa, toplam 23 dk 50 sn) | `npm ci` 9 sn · lint 23 sn · **typecheck 34 sn** · vitest 1115 sn · **build 38 sn** (içinde `vite build` ≈ 3 sn) · pgTAP 182 sn | `gh api …/actions/runs/40455774796/jobs` |
| Diğer iki koşu | 39312321636: typecheck 49 sn, build 52 sn · 39158513165: typecheck 34 sn, build 37 sn | aynı |

Çıkarım: bir CI koşusunda `tsc` iki kez koşuyor (typecheck + build) ≈ 70–100 sn; deploy ve e2e iş akışları bir kez daha. Resmî "8x–12x" iddiası (§3.2) bizde ölçülmedi; tahmini kazanç ≈ 60–90 sn / CI koşusu (≈ %4–5), yerelde `npm run build` başına ≈ 30 sn.

---

## 3. Soru 1 — TS 7.0 npm paketi neyi içeriyor?

### 3.1 Paketin gerçek içeriği (tarball, `typescript@7.0.2`)

Tarball: `https://registry.npmjs.org/typescript/-/typescript-7.0.2.tgz` (365 612 bayt; açılmış 2 497 498 bayt, 416 dosya).

- `lib/` yalnız 5 dosya: `getExePath.js`, `getExePath.d.ts`, `tsc.js`, `version.cjs`, `version.d.cts`. **`typescript.js`, `typescript.d.ts`, `tsserver.js`, `lib.*.d.ts` YOK.**
- `package.json`: `"type": "module"`, `"bin": {"tsc": "./bin/tsc"}` (**`tsserver` yok**), `"engines": {"node": ">=16.20.0"}`, **`main`/`types` yok**, `exports["."]` = `./lib/version.cjs`.
- `lib/version.cjs` (tam içerik): `const { version } = require("../package.json"); exports.version = version; exports.versionMajorMinor = "7.0";` → `require('typescript')` yalnız `version` ve `versionMajorMinor` verir.
- `bin/tsc` → `lib/tsc.js` → `getExePath()` platform paketini çözer (`@typescript/typescript-<os>-<cpu>`, isteğe bağlı bağımlılık) ve **yerel (Go) ikiliyi** çalıştırır: Windows dışında `process.execve` (Node > 22.15), değilse `execFileSync`. Bizim CI Node'u 22.23.4 → `execve` yolu.
- 20 platform paketi `dependencies` + `optionalDependencies` içinde (win32-x64, linux-x64, darwin-arm64 …). Boyut: `@typescript/typescript-win32-x64@7.0.2` 28 365 027 bayt, `linux-x64` 27 945 990 bayt (karşılaştırma: `typescript@6.0.3` açılmış 24 346 827 bayt).
- `exports`'ta **`./unstable/*`** önizleme API'si var (`./unstable/sync`, `./unstable/async`, `./unstable/fs`, `./unstable/ast`, `…/ast/is`, `…/ast/factory`, …). Adı "unstable"; duyuru "ships no API" der.
- `npm view typescript@7.1.0-beta exports`: giriş noktaları artık `./sync`, `./async`, `./fs`, `./ast`, `./ast/is`, `./ast/factory`, … ; **`"."` hâlâ `./lib/version.cjs`** → 7.1'de de klasik `require('typescript')` API'si GERİ GELMİYOR.

Depodaki lockfile kanıtı: `package-lock.json` zaten `@rolldown/binding-*` (15 platform) ve `lightningcss-*` (11 platform) isteğe bağlı yerel ikilileri tüm platformlar için kaydediyor ve Linux CI bunlarla çalışıyor → `@typescript/typescript-*` ikilileri için de aynı mekanizma geçerli (yeni bir risk sınıfı değil).

### 3.2 Resmî duyuru (birincil kaynak: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)

- "TypeScript 7, a 10x faster native port of TypeScript" · "native port of TypeScript built in Go" · "typically yield speedups between 8x and 12x on full builds".
- "`npm install -D typescript` … will get you the new tsc executable in your workspace (which you can run via npx tsc)."
- **API:** "While TypeScript 7.0 is here, it does not ship with an API. We expect TypeScript 7.1 to ship with a new (and different) API, but until then we have made it a priority to ensure TypeScript can be run side-by-side with TypeScript 6.0 for utilities that still need some programmatic access to the compiler (such as typescript-eslint)."
- **Yan yana kurulum:** "we've published a new compatibility package, @typescript/typescript6. This package provides an executable named tsc6 … The new package also re-exports the TypeScript 6.0 API". "Because some tools like typescript-eslint expect to import from typescript directly via peer dependencies, we recommend achieving this via npm aliases." Örnek:
  ```json
  { "devDependencies": {
      "@typescript/native": "npm:typescript@^7.0.2",
      "typescript": "npm:@typescript/typescript6@^6.0.2" } }
  ```
- Programatik API zaman çizelgesi: "TypeScript 7 does not yet expose a stable programmatic API … We expect this to be a point-in-time issue".
- Uyumluluk iddiası: "Practically any TypeScript code that compiles cleanly with TypeScript 6.0 (with the stableTypeOrdering flag on, and without any ignoreDeprecations flag set) should compile identically in TypeScript 7.0."

### 3.3 `@typescript/typescript6` gerçek içeriği (tarball 6.0.2, 9 dosya, 10 548 bayt)

- `main` → `./lib/typescript.js` = `module.exports = require("@typescript/old");` ; `types` → `export = ts` (`@typescript/old`).
- `dependencies`: `"@typescript/old": "npm:typescript@^6"` (bugün 6.0.3'e çözülür). `bin`: yalnız `tsc6`. `lib/` içinde `tsc.js`, `tsserverlibrary.{js,d.ts}`, `typescript.{js,d.ts}`.
- Kaynak: https://registry.npmjs.org/@typescript/typescript6/6.0.2 (dist-tags `latest` = 6.0.2, yayın 2026-07-06).

### 3.4 `tsc` ikilisi çakışması (npm bin kazananı)

microsoft/typescript-go#4567 ("`tsc` incorrectly points to v6 rather than v7", kapalı 2026-07-09): RyanCavanaugh — "This is indeed wrong (npm picks bin winners based on lexical sort, not dep depth, and the example picked a bad name). A working alternative is e.g. `"@typescript/native": "npm:typescript@^7.0.2", "typescript": "npm:@typescript/typescript6@^6.0.2"`". Yarn Berry'de ayrı bir hata (`yarnpkg/berry#7215`), düz npm projesinde "works as advertised" (yorum). Çıkarım (kanıtlı değil): alias adı `@typescript/old`'dan sözlük sırasında ÖNCE gelmeli; `@typescript/native` öyle. Uygulamada doğrulama adımı: `npx tsc --version` → `Version 7.0.x`.
Kaynak: https://github.com/microsoft/typescript-go/issues/4567

### 3.5 Hangi API'ler kalktı?

7.0.x paketinde ana girişten **tüm klasik JS API'si**: `ts.createProgram`, `ts.createSourceFile`, `ts.transpileModule`, `ts.SyntaxKind`/`ts.Extension` sayılandırmaları, LanguageService, `typescript.js`/`tsserverlibrary.js`, `tsserver` bin'i. Kanıt: tarball dosya listesi + `lib/version.cjs` + typescript-eslint#12518'deki gözlem ("with typescript@7.0.2, `require("typescript")` only exposes: version, versionMajorMinor"). 7.1 Beta'da yeni, FARKLI API: `typescript/sync`, `typescript/async`, `typescript/fs`, `typescript/ast`, `typescript/ast/is`, `typescript/ast/factory` (https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/ — "TypeScript 7.1 API" bölümü).

---

## 4. Soru 2 — typescript-eslint ve TS 7

### 4.1 Peer aralıkları (`npm view`, 2026-10-27)

| Paket | Sürüm | `peerDependencies.typescript` |
| --- | --- | --- |
| typescript-eslint | 8.72.1 (latest) | `>=4.8.4 <6.1.0` |
| @typescript-eslint/typescript-estree | 8.72.1 | `>=4.8.4 <6.1.0` |
| typescript-eslint / parser / eslint-plugin / typescript-estree | **8.72.2-alpha.2 (canary)** | hepsi `>=4.8.4 <6.1.0` |
| kurulu (yerel) typescript-estree | 8.65.0 | `>=4.8.4 <6.1.0` (kaynak: `node_modules/@typescript-eslint/typescript-estree/package.json`; ayrıca `parseSettings/warnAboutTSVersion.js` içinde `SUPPORTED_TYPESCRIPT_VERSIONS = '>=4.8.4 <6.1.0'`) |

→ Hedef 8.72.1'e çıkmak TS peer aralığını DEĞİŞTİRMEZ; TS 6.0.3 aralık içinde kalır.

### 4.2 Resmî destek politikası (https://typescript-eslint.io/users/dependency-versions/)

- "The version range of TypeScript currently supported is >=4.8.4 <6.1.0."
- "We mirror DefinitelyTyped's version support window - meaning we only support versions of TypeScript less than 2 years old." (DefinitelyTyped README: "Definitely Typed only tests packages on versions of TypeScript that are less than 2 years old.") → TS 6.0 (2026-03-23) yaklaşık 2028-03'e dek bu pencerede.
- "We do not support the beta releases. We generally do not officially support the rc releases. We endeavor to support the latest stable TypeScript versions as soon as possible after the release. Generally we will begin working on supporting the next release when the rc version is released."

### 4.3 Bakımcı açıklamaları (tarihli)

- #12445 (2026-06-22, kapalı not_planned): kirkwaiblinger — "TS 7 is not supported by typescript-eslint and cannot be supported for the known future (due to TS 7 lacking an API)"; bradzacher (2026-06-23) — "it doesn't even finish importing TS. The stack trace shows that node crashed when importing ts v7 … they don't yet expose a nodejs api for us to consume. Nothing can be done about this." Aynı iş parçacığında `npm i` çıktısı: `ERESOLVE … Found: typescript@7.0.1-rc … peer typescript@">=4.8.4 <6.1.0" from typescript-eslint@8.61.1`.
- #12518 "TypeScript 7.0.2 Support" (2026-07-08, kapalı not_planned, kilitli): kirkwaiblinger — "typescript-eslint isn't compatible with TS 7 at this time, because there is no TS 7 API at this time. There is nothing we can do about this until TS 7 provides an API. You'll just want to set up typescript-eslint to use TS 6, for example as described in https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0". Bildiren kişi çökme yerini de verdi: `typescript-estree/dist/create-program/shared.js` içinde `ts.Extension.Cjs` ("expects legacy TypeScript APIs such as ts.Extension.Cjs, which are not exposed from the default typescript entrypoint in TypeScript 7").
- #12720 "Add support for Typescript 7" (2026-08-18, kapalı not_planned): bradzacher — "Please use search and check pinned issues → #10940".
- İzleme issue'su **#10940** "Enhancement: Use TS 7 (tsgo / typescript-go) for type information" (açık, kilitli, etiketler `enhancement, accepting prs, team assigned`, milestone yok):
  - 2026-04-24 bradzacher: "There's nothing to bump here -- we're still waiting for the API to release. We can't integrate without an API."
  - 2026-07-09 bradzacher: "For **now** - there is nothing we can do to support tsgo / TSv7. … there is currently no stable JS API." (iş parçacığı kilitlendi)
  - 2026-09-11 JoshuaKGoldberg: "I'm working on this. I don't know how long it will take."
  - 2026-09-29 JoshuaKGoldberg: "Status update: typescript-eslint's WIP TypeScript 7.1 support is looking more and more stable. The TypeScript team has been graciously working with us to fill in the APIs we need … I've gotten #12803 ready for internal team review. … we're not expecting performance to be significantly better with TS7 than TS6 at least for this initial IPC-based version."
  - Kaynaklar: https://github.com/typescript-eslint/typescript-eslint/issues/10940 · /12518 · /12445 · /12720
- `9.0.0` milestone'unda (açık 23 / kapalı 1) TS 7 ile ilgili madde YOK → TS 7 desteği büyük sürüme bağlanmış değil.

### 4.4 PR #12803 — "feat(typescript-estree): add projectService.EXPERIMENTAL_backend for TypeScript 7.1 native parser support over IPC"

Durum (2026-10-27): **açık**, taslak değil, `reviewDecision = REVIEW_REQUIRED`, 148 commit, 125 dosya (+5 585 / −472), son güncelleme 2026-10-26, milestone yok. https://github.com/typescript-eslint/typescript-eslint/pull/12803
- Seçmeli ve **deneysel**: `parserOptions: { projectService: { EXPERIMENTAL_backend: 'tsgo' } }`. Tür açıklaması: "@experimental This is not part of the public API. It may change or be removed in any release, including a patch."
- Gereksinim (PR'ın belgesi `docs/packages/Parser.mdx`): "It requires a Node.js version that can require() ES modules (20.19, 22.12, or newer) and a **side-by-side installation of classic TypeScript 6 and a TypeScript 7.1 nightly aliased as `@typescript/native`**. The nightly must be at least `7.1.0-dev.20261001.1`".
- `typescript-estree/package.json` değişikliği: `typescript` peer'i **aynen** `>=4.8.4 <6.1.0` kalıyor; yalnız İSTEĞE BAĞLI `"@typescript/native": "npm:typescript@>=7.0.0 || >=7.1.0-0"` ekleniyor. → **PR birleşse bile klasik TS 6 kurulu kalmak zorunda.**
- Desteklenmeyenler: eski `parserOptions.project`/`programs`, `extraFileExtensions`, `allowDefaultProject`, `defaultProject`, `loadTypeScriptPlugins` …
- Performans (PR gövdesi): 128–8192 dosyada `recommendedTypeChecked` için klasik/yerel oranı 1.16x…1.72x (yerel daha YAVAŞ); "TypeScript 7.1 doesn't yet have all the bulk APIs we'll use."
- Kendi inceleme notu (2026-09-15): "Once 7.1 is released, our peer dep will be able to work pretty well."
- Yalnız `projectService` (tip bilgili) hattını kapsıyor.

### 4.5 "Bizim lint'imiz tip bilgisi kullanmıyor — fark eder mi?" → **HAYIR**

Kurulu kaynak (typescript-estree 8.65.0) doğrulaması:
- `dist/create-program/createSourceFile.js` içindeki `createSourceFile(parseSettings)` ⇒ `ts.createSourceFile(parseSettings.filePath, parseSettings.codeFullText, …)`; tip-bilgisiz hat (`createNoProgram`) bu fonksiyonu kullanır (`dist/parser.js`).
- `dist/create-program/shared.js` modül kapsamında `DEFAULT_EXTRA_FILE_EXTENSIONS = new Set([ts.Extension.Cjs, ts.Extension.Cts, …])` — TS 7'de `ts.Extension` yok → modül yüklenirken `TypeError: Cannot read properties of undefined (reading 'Cjs')` (typescript-eslint#10940 iş parçacığında ve #12518'de aynı iz).
- `dist/parseSettings/warnAboutTSVersion.js` `ts.version`'a bakar.
- `eslint.config.js` `tseslint.configs.recommended` kullanıyor (tip bilgisiz); yine de `typescript-eslint` paketi içe aktarılınca bu zincir yüklenir. Yani TS 7 `typescript` yuvasındaysa `npm run lint` TÜMÜYLE kırılır (yalnız tip bilgili kurallar değil).

### 4.6 Takvim çıkarımı (kanıtlı kısım / çıkarım ayrı)

- Kanıtlı: TS 7.1 Beta 2026-10-20; blog: "That will be followed by a Release Candidate in about a month from now, followed by a final release shortly thereafter" → RC ≈ 2026-11 sonu, final ≈ 2026-12 (kesin tarih yok). typescript-eslint politikası: "begin working on supporting the next release when the rc version is released".
- Çıkarım: typescript-eslint'in `typescript` peer aralığına 7.x EKLEYECEĞİNE dair hiçbir kaynak yok; PR #12803 yolu klasik TS 6'yı sürdürüyor. Dolayısıyla "beklet" bitiş koşulu "peer aralığında 7 görünmesi" olarak yazılırsa uzun süre gerçekleşmeyebilir; gerçekçi uç durum zaten yan yana düzendir (§9).

---

## 5. Soru 3 — tsconfig ve TS 7

`apps/web/tsconfig.json` (tam): target ES2022 · lib [ES2022, DOM, DOM.Iterable] · module ESNext · moduleResolution bundler · jsx react-jsx · strict · noUnusedLocals · noUnusedParameters · noEmit · allowImportingTsExtensions · skipLibCheck · types ["vite/client"] · paths { "@shared/*": ["../../packages/shared/src/*"], "zod": ["./node_modules/zod"] } · include [src, tests, e2e, ../../packages/shared/src].

### 5.1 Seçenek tablosu doğrulaması
`microsoft/typescript-go` etiketi `typescript/v7.0.2` → `internal/tsoptions/declscompiler.go` (1264 satır) içinde şu `Name:` girdileri VAR: target, lib, module, moduleResolution, jsx, strict, noUnusedLocals, noUnusedParameters, noEmit, allowImportingTsExtensions, skipLibCheck, types, paths, rootDir, noUncheckedSideEffectImports, stableTypeOrdering, ignoreDeprecations. `enummaps.go`: `dom`, `dom.iterable`, `es2022`, `esnext` (module), `bundler`, `react-jsx` var.
Kaynak: https://github.com/microsoft/typescript-go/blob/typescript/v7.0.2/internal/tsoptions/declscompiler.go

### 5.2 6.0'da kullanımdan kalkan → 7.0'da sert hata olan öğeler ve bizdeki durum
(Kaynak: 7.0 duyurusu "Updates Since 5.x, and New Behaviors from 6.0" ve 6.0 duyurusu "Breaking Changes and Deprecations in TypeScript 6.0": https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

| Kalkan öğe | Bizde |
| --- | --- |
| `target: es5` | ES2022 → KULLANILMIYOR |
| `downlevelIteration` | ayarlı değil |
| `moduleResolution` node/node10/classic | bundler → KULLANILMIYOR |
| `module` amd/umd/systemjs/none | ESNext → KULLANILMIYOR |
| `baseUrl` | yok (`paths` tsconfig'e göre göreli) |
| `esModuleInterop`/`allowSyntheticDefaultImports` = false | ayarlı değil |
| `alwaysStrict` = false | ayarlı değil (strict true) |
| `outFile`, `ignoreDeprecations` | yok |
| namespace'te `module` anahtar sözcüğü | `git grep` → yok |
| import'ta `asserts` | `git grep` → yok |
| `/// <reference no-default-lib>` | `git grep` → yok |
| tsconfig varken CLI'da dosya yolu (→ `--ignoreConfig`) | betikler `tsc --noEmit` (dosya yolsuz) |

### 5.3 Varsayılan değişiklikleri (6.0'dan 7.0'a taşınan)
strict=true (bizde zaten açık) · module=esnext (açık) · target (açık ES2022) · `noUncheckedSideEffectImports`=true (**TS 6.0.3'te zaten varsayılan true**: `node_modules/typescript/lib/_tsc.js` seçenek tanımı `defaultValueDescription: true`) · libReplacement=false · `stableTypeOrdering`=true ve KAPATILAMAZ · `rootDir` varsayılanı `./` (noEmit → etkisiz) · `types` varsayılanı `[]` (bizde açık `["vite/client"]`).

### 5.4 Davranış değişiklikleri (7.0) ve bizim için anlamı
- **stableTypeOrdering** (6.0 duyurusu): "In very rare cases this change in ordering can even cause errors to appear or disappear" ; "If you encounter a type error using --stableTypeOrdering, this is typically due to inference differences" ; bayrak 6.0'da "up to 25%" yavaşlatabilir ve "only intended to help diagnose differences between 6.0 and 7.0". TS 6.0.3'te bayrak mevcut (`_tsc.js`: `name: "stableTypeOrdering"`, `showInHelp: false`, varsayılan false) → kurulumsuz ön ölçüm mümkün (§9). Bizde etki: **ölçülemedi**.
- **`--skipLibCheck` altında bildirim çatışması** (typescript-go `CHANGES.md`, "Error reporting under --skipLibCheck"): "In TypeScript 7, conflicting declarations now consistently error in all contributing sites … some projects with errors previously fully silenced by --skipLibCheck will now correctly see declaration conflict errors in non-.d.ts files." Bizim ambient dosyalarımız yalnız ikisi: `apps/web/e2e/node-globals.d.ts` (`declare const process`, `declare class Buffer`, `declare module 'node:fs|path|url'`; `@types/node` kurulu DEĞİL: `node_modules/@types` listesinde yok) ve `apps/web/src/types/turnstile.d.ts` (`declare global { interface Window { turnstile? } }`) → çakışma üreten çift bildirim görünmüyor. Sonuç: düşük risk, ama **ölçülemedi**.
- **Şablon-literal tip çıkarımı Unicode kod noktası** (`CHANGES.md`): `git grep '\$\{infer '` → kodda yok → etkilenmiyoruz.
- **JS desteği farkları** (JSDoc/Closure): tsconfig'te `allowJs`/`checkJs` yok; `.js/.mjs` dosyaları (`public/theme-init.js`, `scripts/*.mjs`) programa girmiyor → etkilenmiyoruz.
- **`tsconfig` JSONC yorum satırları** (paths içinde `//`): tsc 7 standart tsconfig ayrıştırıcısını kullanır; sorun beklenmiyor (doğrulanamadı — koşu yok).
- Yan etkili içe aktarmalar (`noUncheckedSideEffectImports`): `src/main.tsx` → `@fontsource-variable/{inter,nunito,jetbrains-mono}` (paketlerde `"types": "index.d.css.ts"`), `./styles/app.css`, `./styles/print.css`; `src/components/ui/toast.tsx` → `sonner/dist/styles.css` (`vite/client` içindeki `declare module '*.css' {}` ile); `tests/setup.ts` → `@testing-library/jest-dom/vitest`. TS 6.0.3'te geçiyor; Go portunda `index.d.css.ts` çözümlemesi **ölçülmeli** (belirsiz).
- `paths` ile dizine eşleme (`"zod": ["./node_modules/zod"]`): TS 6.0.3'te çalışıyor; aynı port davranışı beklenir, **ölçülmeli**.

### 5.5 Resmî eşdeğerlik kanıtı ve sınırı
VS Code ekibi (https://code.visualstudio.com/blogs/2026/06/26/iterating-faster-with-ts-7): "We set up our continuous integration so that both TypeScript 6 and 7 builds needed to pass. Generally, the type checking between TypeScript 6 and 7 matched, but running both did help catch a few differences that we reported." → eşdeğerlik yüksek ama sıfır değil.

---

## 6. Soru 4 — Vite 8 / Vitest / plugin-react / Playwright / Deno / editör

- **Vite 8.1.5 (kurulu)**: `package.json` bağımlılıkları `lightningcss, picomatch, postcss, rolldown ~1.1.5, tinyglobby`; `typescript` yok. `dist/` içinde `require('typescript')`/`from 'typescript'` araması BOŞ. Resmî belge (https://vite.dev/guide/features#typescript): "Vite uses Oxc Transformer to transpile TypeScript into JavaScript"; "Vite only performs transpilation on .ts files and does NOT perform type checking … For production builds, you can run tsc --noEmit in addition to Vite's build command." tsconfig'ten `jsx`, `verbatimModuleSyntax` vb. okunur, **`target` yok sayılır**, `paths` yalnız `resolve.tsconfigPaths: true` ile kullanılır (bizde kapalı; takma adlar `vite.config.ts` içinde elle) → tsconfig'in TS 7 tarafından görülme biçimi Vite'ı etkilemez. `vite.config.ts` tsc `include` listesinde DEĞİL (tsc onu hiç denetlemiyor).
- **Vitest 4.1.10 (kurulu)**: `dist` içinde `typescript` içe aktarımı yok; peer `vite ^6||^7||^8`. `typecheck` modu kullanılmıyor (`vite.config.ts` içinde yok).
- **@vitejs/plugin-react 6.0.4**: bağımlılık `@rolldown/pluginutils`; peer `vite ^8`; TS ile ilgisi yok.
- **@playwright/test 1.62.1**: bağımlılığı yalnız `playwright`/`playwright-core`; `typescript` yok (kendi dönüştürücüsü).
- **Deno 2.9.6 (CI `deno check */index.ts`)**: Deno kendi gömülü derleyicisiyle çalışır; npm `typescript` paketine bağlı değildir. Deno belgesi (https://docs.deno.com/runtime/fundamentals/typescript/): "`deno check` … runs the real TypeScript compiler over your code"; tsgo yalnız kararsız bayrakla (`--unstable-tsgo`): "Don't rely on it for CI or release builds yet".
- **VS Code / tsserver**: TS 7 paketinde `tsserver` yok. Resmî yol: TS 7 VS Code uzantısı (`js/ts.experimental.useTsgo: true`, isteğe bağlı `js/ts.tsdk.path: "./node_modules/typescript"`; https://github.com/microsoft/typescript-go/tree/main/_extension). VS Code TS uzantısı sürümü `vscode-typescript/v1.0.1` (2026-09-30): "Bundles TypeScript 7.0.2". İkincil (resmî olmayan) gözlem: Cursor forumu — çalışma alanı TS 7.0.2'nin algılanmaması (https://forum.cursor.com/t/cursor-cannot-detect-workspace-typescript-7-0-2-bundled-ts-still-on-6-0-3/165314). Depoda `.vscode/` olmadığı için bu bir depo kararını etkilemez; geliştirici başına editör ayarıdır. Alias düzeninde `node_modules/typescript/lib/` içinde `tsserver.js` olmayacağından "çalışma alanı sürümünü kullan" seçeneğinin görünmemesi **olası** (çıkarım, doğrulanamadı); VS Code yerleşik sürümüne düşer.

---

## 7. Soru 5 — TS 6.x bakım politikası

- 6.0 duyurusu (https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/): "TypeScript 6.0 is a unique release in that we intend for it to be the last release based on the current JavaScript codebase." ; "TypeScript 6.0 acts as the bridge between TypeScript 5.9 and 7.0."
- 7.0 duyurusu: 6.x için destek penceresi / yama / EOL **belirtilmiyor** ("We encourage developers to adopt TypeScript 6.0 to make the transition to TypeScript 7.0 easier"; Vue/MDX/Astro/Svelte için "will need to continue using TypeScript 6.0 for now").
- `microsoft/TypeScript` `release-6.0` dalı: son commit 2026-04-15 "Bump version to 6.0.3 and LKG"; öncesi servis cherry-pick'leri (6.0.1-rc → 6.0.2 → 6.0.3). Aktif dallar: `release-7.0`, `release-7.1`. 2026-04-16'dan beri 6.x için yeni yayın/commit yok (`gh api …/commits?sha=release-6.0`).
- npm: 6.0.3 son 6.x (2026-04-16); 6.1 yok.
- GitHub Advisory DB: `typescript` ve `typescript-eslint` için kayıtlı advisory YOK (`gh api advisories?ecosystem=npm&affects=…` boş). `npm audit` bugünkü 9 açığın hiçbiri typescript değil (görev metni).
- `SECURITY.md` (pakette) yalnız genel MSRC bildirim metni; destek penceresi yok. → **"6.x'e güvenlik yaması gelecek mi" sorusu doğrulanamadı.** Etki sınırlı: TS yalnız derleme zamanı aracı, üretim paketine girmiyor.
- Destek penceresi: DefinitelyTyped ve typescript-eslint "2 yıldan genç TS" ilkesi → 6.0 yaklaşık 2028-03'e dek ekosistemde desteklenen aralıkta.

---

## 8. Çapraz grup riskleri (TS 7 `tsc` kapısını etkiler; ilgili gruplara not)

1. **vitest 5.0.x × TS 7.0.2 — `expect(...).not` tip hatası.** vitest-dev/vitest#11144 (2026-09-04 açıldı, 2026-10-20 kapandı): "On TypeScript 7.0.2, `expect(value).not.toBe(...)` fails to typecheck: error TS2339: Property 'not' does not exist on type 'Assertion<void, string>'" (vitest 5.0.0). sheremet-va: "Cannot reproduce this in `vitest` itself. There is a `vitest/runtime` entry that fails though which should be fixed by #11618". Düzeltme PR'ı #11618 "fix: reference chai types in every d.ts chunk" 2026-10-16'da birleşti; `gh api …/compare` ölçümü: birleştirme commit'i **v5.0.5'in 6 commit İLERİSİNDE** (yani `latest` 5.0.5'e dahil DEĞİL), **v5.1.0-beta.1 (2026-10-19) içinde**. (Ayrı PR #11404 — açık `not` alanı — birleştirilmeden kapandı.) Bizde `tests/` altında `.not.*` kullanan 354 dosya var → TS 7 geçişi bu hatayı tetikleyebilir; **ölçülemedi**. Hafifletici gözlem: testlerimizin tüm 528 vitest içe aktarması ana girişten (`from 'vitest'`), hiçbiri `vitest/runtime`'dan değil (`git grep`), ve `@types/chai` 5.2.3 üst düzeyde kurulu — bakımcı hatayı ana girişte yeniden üretemedi, yalnız `vitest/runtime` girişi etkili görünüyor; yine de issue sahibinin ana girişle yeniden üretimi vardı → belirsiz. Vitest 4.1.x ile TS 7 uyumlu ("same as TypeScript 5 with Vitest 4", aynı issue).
2. **vitest 5 × @testing-library/jest-dom 7 matcher tipleri** (TS sürümünden bağımsız): testing-library/jest-dom#738 (açık) "Vitest 5: matcher types are lost — `Assertion<T>` augmentation no longer merges with Vitest's `Assertion<R, T>`"; PR #742 "feat: support vitest 5" (açık, REVIEW_REQUIRED). Geçici çözüm (yorum, vitest 5.0.0 + jest-dom 7.0.1 ile 0 tip hatası): `declare module 'vitest' { interface Matchers<R, T> extends TestingLibraryMatchers<unknown, R> {} }`. Bizde jest-dom eşleyicileri kullanan 262 test dosyası var ve `tests/setup.ts` `@testing-library/jest-dom/vitest` içe aktarıyor → vitest 5'e geçiş `tsc` kapısını TS 6.0.3'te bile kırabilir (vitest grubunun konusu; burada yalnız çapraz uyarı).
3. **react-router 8.5.0 × TS 7.0.2**: remix-run/react-router#15677 (kapalı 2026-10-23): global `Document.startViewTransition` aşırı yüklemesi TS 7.0.2'nin `lib.dom.d.ts` `ViewTransition` tipiyle (`types` alanı) çakışıyor (TS2741, `skipLibCheck: true` ile bile). Bizde `startViewTransition`/`ViewTransition` kullanımı YOK (`git grep` boş) → etkisiz.
4. **zod × TS 7.1 nightly**: colinhacks/zod#6637 (kapalı 2026-10-09; düzeltme #6645 "bir sonraki sürümde"): `.catchall(z.json())` → TS5115 (7.1.0-dev.20260929.1 ve sonrası); "typescript 7.0.2 is fine". Yalnız ileride 7.1'e geçilirse ilgili.
5. **TS 7.1 Beta davranış değişikliği**: "Stronger Checks When Using Distributive Type Parameters" ve DOM `lib.d.ts` değişiklikleri (7.1 Beta duyurusu "Notable Behavioral Changes").
6. Kaba arama (zod, react-hook-form, @hookform/resolvers, supabase-js, @tanstack/query, radix-ui, recharts) TS 7.0.2'ye özgü belirgin AÇIK uyumsuzluk göstermedi; arama kaba olduğu için "yok" kanıtı DEĞİLDİR.

---

## 9. Soru 6 — Öneri, göç adımları, yeniden ölçme ölçütü

### 9.1 Öneri: **AYRI KOŞU** (kapılı); kapı geçilmezse **ERTELE**

Gerekçe:
1. Düz yükseltme (`"typescript": "^7.0.2"`) KIRICIDIR: ERESOLVE + import anında çökme (§4). Bu yüzden grup "şimdi" olamaz. Ayrıca toplu güncelleyiciler (`npm-check-updates -u`, `npm install typescript@latest`) `typescript`'i otomatik 7'ye çekip lint'i kırar → **`typescript` toplu güncellemeden MUAF tutulmalı**.
2. Microsoft'un resmî, tek desteklenen yolu yan yana düzendir (§3.2); topluluk teyidi var (#10940/#12518 yorumları: "That's what I have setup and working fine"; #4567: düz npm projesinde "works as advertised"). Ama bu **iki yeni bağımlılık girdisi** demektir (`typescript` alias'ının değişmesi + yeni `@typescript/native`) → CLAUDE.md "Yeni bir npm paketi eklemeden önce bana sor" kuralı → kullanıcı kararı.
3. Kazanç küçük (≈ 60–90 sn / CI koşusu, ≈ %4–5; CI'ın asıl yükü vitest 1115–1624 sn).
4. Bilinmeyenler (§5.4, §8) yalnız denemeyle kapanır; vitest 5.0.x `.not` ve jest-dom tipleri başka gruplarla etkileşir → TS 7 en SON yapılmalı ki tip hataları kaynağına atfedilsin.
5. Alias düzeni geri alınabilir (iki satır + lockfile).

Yeniden ölçme ölçütü ("ertele" ise ne beklenecek):
- (a) `npm view typescript-eslint@latest peerDependencies.typescript` çıktısında 7.x görünmesi VEYA #10940 kapanması / PR #12803 birleşip belgelenmiş desteğin yayınlanması — ama §4.4 uyarınca bu yolun kendisi de klasik TS 6'yı gerektirmeye devam ediyor; yani alias düzeni asıl uç durum olabilir.
- (b) TS 7.1 RC (~2026-11 sonu) ve final (~2026-12) → `npm view typescript dist-tags.latest` ≥ 7.1.0 olunca 7.0.2 yerine 7.1.x değerlendirilir (yeni API, dağıtıcı-tip denetimi sertleşmesi; zod #6645 içeren sürüm şart).
- (c) vitest ≥ 5.1 kararlı (düzeltme #11618) + jest-dom tip düzeltmesi (PR #742 birleşmiş) → §8'deki iki tip tuzağı kapanır.
- Ertelemede TS 6.0.3'te kalmak güvenli: typescript-eslint 8.72.1 aralığında, DefinitelyTyped penceresinde (≈ 2028-03'e dek).

### 9.2 Göç adımları (YALNIZ kullanıcı onayıyla, ayrı koşuda)

0. Kullanıcı kararı: package.json'a iki alias girdisi (gerekçe: `tsc` 7 hızı + "en güncel kararlı" hedefi; maliyet: iki ek paket zinciri, ≈ +30 MB `node_modules`).
1. Sıra: diğer tüm grupların (özellikle vitest + jest-dom + @types/*) yükseltmeleri BİTTİKTEN sonra.
2. **Kurulumsuz ön ölçüm** (depoyu değiştirmez): `cd apps/web && npx -y -p typescript@7.0.2 tsc --noEmit` → 0 hata beklenir. Ek: TS 6.0.3'te `npx tsc --noEmit --stableTypeOrdering` (6.0 duyurusu: farkları teşhis içindir). Hata varsa sınıfla: kendi kodumuz / vitest `.not` / jest-dom / yan etkili içe aktarma / diğer. Kapı geçilmezse ERTELE.
3. `apps/web/package.json` devDependencies (Edit ile): `"typescript": "npm:@typescript/typescript6@^6.0.2"` ve `"@typescript/native": "npm:typescript@~7.0.2"` (öneri: `~`, çünkü `^7.0.2` 7.1 final yayınlanınca yeni kurulumda 7.1.x'e kayar; Microsoft örneği `^7.0.2`).
4. `npm install` (kullanıcı onaylı) → `package-lock.json`: `node_modules/typescript` alias girdisi, `@typescript/old` (6.0.3), `@typescript/native` + 20 isteğe bağlı `@typescript/typescript-<os>-<cpu>` girdisi.
5. Doğrulama: `npx tsc --version` → `Version 7.0.x`; `npx tsc6 --version` → `Version 6.0.3`; `ls node_modules/.bin | grep tsc`; `npm ls typescript @typescript/native` uyarısız; `npm run lint` (typescript-eslint, TS 6 API'si ile) 0 hata; `npm run typecheck`; `npm run build`; `npm run check:bundle` (252,11 KB değişmemeli); tam vitest; CI (Node 22.23.4 → `process.execve` yolu).
6. Belgeler: `teknik-mimari.md` yalnız "TypeScript, `strict: true`" yazıyor (sürüm yok) → zorunlu değişiklik yok; istenirse araç zinciri notu eklenir (yorumlara satır numarası yazılmaz kuralı).
7. Geri dönüş: iki satırı eski haline getir (`"typescript": "^6.0.3"`, `@typescript/native` sil) + `npm install`.

### 9.3 Etkilenen dosyalar (alias yolu)
`apps/web/package.json`, `apps/web/package-lock.json`. Değişmeyenler: `apps/web/tsconfig.json`, `apps/web/eslint.config.js`, `.github/workflows/*.yml`, `.claude/workflows/fable-opus-sonnet.js` (yalnız `npx tsc --noEmit` çağırır; TS 7 `tsc`'yi kullanır).

---

## 10. Açık sorular

1. **Kullanıcı kararı:** alias yolu (iki yeni bağımlılık girdisi) isteniyor mu?
2. `tsc` 7.0.2 bizim tsconfig + ≈ 1 400 `.ts/.tsx` dosyayla 0 hata verir mi? (ölçülemedi — `tsc` koşmak yasaktı; kurulumsuz ön ölçüm komutu §9.2).
3. vitest 5.0.5 × TS 7.0.2 `.not` tip hatası bizde tekrarlanır mı? (düzeltme yalnız 5.1.0-beta.1'de.)
4. jest-dom 7 × vitest 5 matcher tipleri: geçici `declare module 'vitest'` eki mi, vitest 4.1.12'de kalış mı? (vitest grubuna devir.)
5. `@fontsource-variable/*` (`index.d.css.ts`) yan etkili içe aktarmaları ve `paths`→dizin eşlemesi (`zod`) TS 7'de aynı çözülür mü?
6. TS 6.0.x için güvenlik/bakım taahhüdü: kaynak yok (doğrulanamadı).
7. TS 7.1 RC/final kesin tarihleri: blog yalnız "about a month … shortly thereafter" diyor.
8. typescript-eslint'in `typescript` peer'ına 7.x ekleyeceği sürüm/tarih: kaynak yok; yalnız deneysel tsgo backend (#12803).
9. Windows'ta ASCII dışı dizin (`E:\Proje\Kayıt`) altında yerel `tsc` 7 ikilisinin davranışı ölçülmedi (CI Linux/ASCII).
10. `npm` 11.16.0'da alias düzeninin `.bin/tsc`'yi TS 7'ye bağlaması kaynaklı (#4567 yorumu, düz npm) ama bizim ağaçta ölçülmedi.

## 11. Kapsam dışı gözlemler (düzeltilmedi)

- `apps/web/tsconfig.json` içinde `isolatedModules` yok; Vite belgesi (Oxc dönüştürücüsü için) "Should be set to true" der (https://vite.dev/guide/features#typescript). TS 7 ile ilgisiz; bilgi amaçlı.
- `eslint.config.js` içindeki `tseslint.config(...)` yardımcısı typescript-eslint'te ileride kullanımdan kalkabilir (lint grubunun konusu; burada ölçülmedi).

---

## 12. Kaynaklar (birincil önce)

Resmî / birincil:
- TypeScript 7.0 duyurusu: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- TypeScript 7.1 Beta duyurusu: https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/
- TypeScript 6.0 duyurusu: https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/
- typescript-go `CHANGES.md`: https://github.com/microsoft/typescript-go/blob/main/CHANGES.md
- typescript-go seçenek tablosu (7.0.2): https://github.com/microsoft/typescript-go/blob/typescript/v7.0.2/internal/tsoptions/declscompiler.go
- GitHub sürümleri: https://github.com/microsoft/TypeScript/releases/tag/v7.0.2 · https://github.com/microsoft/typescript-go/releases/tag/typescript%2Fv7.0.2 · https://github.com/microsoft/TypeScript/releases/tag/v7.1-beta · https://github.com/microsoft/TypeScript/releases/tag/vscode-typescript%2Fv1.0.1
- Registry: https://registry.npmjs.org/typescript/7.0.2 · https://registry.npmjs.org/typescript/7.1.0-beta · https://registry.npmjs.org/@typescript/typescript6/6.0.2 · https://registry.npmjs.org/typescript-eslint/8.72.1 · https://registry.npmjs.org/typescript-eslint/8.72.2-alpha.2
- typescript-go#4567 (bin çakışması): https://github.com/microsoft/typescript-go/issues/4567
- typescript-eslint belge: https://typescript-eslint.io/users/dependency-versions/
- typescript-eslint issue/PR: https://github.com/typescript-eslint/typescript-eslint/issues/10940 · …/issues/12518 · …/issues/12445 · …/issues/12720 · …/pull/12803
- Vite belgesi: https://vite.dev/guide/features#typescript
- VS Code blogu: https://code.visualstudio.com/blogs/2026/06/26/iterating-faster-with-ts-7 · uzantı README: https://github.com/microsoft/typescript-go/tree/main/_extension
- Deno belgesi: https://docs.deno.com/runtime/fundamentals/typescript/
- DefinitelyTyped README: https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/README.md
- vitest: https://github.com/vitest-dev/vitest/issues/11144 · …/pull/11618 · …/pull/11404 · …/releases/tag/v5.0.5 · …/releases/tag/v5.1.0-beta.1
- jest-dom: https://github.com/testing-library/jest-dom/issues/738 · …/pull/742
- react-router: https://github.com/remix-run/react-router/issues/15677
- zod: https://github.com/colinhacks/zod/issues/6637

İkincil / bağlam:
- Cursor forumu (resmî olmayan): https://forum.cursor.com/t/cursor-cannot-detect-workspace-typescript-7-0-2-bundled-ts-still-on-6-0-3/165314
- CI kaydı: https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi/actions/runs/40455774796

Yerel kanıt dosyaları: `apps/web/node_modules/@typescript-eslint/typescript-estree/dist/create-program/{createSourceFile,shared}.js` · `…/parseSettings/warnAboutTSVersion.js` · `apps/web/node_modules/typescript/lib/_tsc.js` (6.0.3: `stableTypeOrdering`, `noUncheckedSideEffectImports`) · `apps/web/node_modules/vite/package.json` · `apps/web/package-lock.json`.
