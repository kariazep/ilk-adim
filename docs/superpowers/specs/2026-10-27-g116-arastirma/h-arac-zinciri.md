# G116 Grup H — Araç zinciri (ESLint 10.13 + typescript-eslint 8.72, Playwright 1.64, Node 24 CI, GitHub Actions, audit kalıntıları): ön araştırma notları (Sonnet-B)

Tarih: 2026-10-27 · HEAD `114e2efa` (dal `dev`) · Paket kökü `E:/Proje/Kayıt/apps/web`.
Kapsam: YALNIZ araştırma. Depoda hiçbir dosya değiştirilmedi, hiçbir paket kurulmadı (`npm install/update/ci/audit fix` koşulmadı),
`tsc` / `vitest` / `eslint` / `build` / `supabase` koşulmadı. `git --no-optional-locks status --porcelain` araştırma sonunda 0 satır verdi.
Yalnız scratchpad'e yazıldı. İzinli salt-okunur komutlar: `npm view`, `npm pack` (tarball'ı scratchpad'e indirip YALNIZ okumak için; kod ÇALIŞTIRILMADI),
`npm audit --json` (yalnız okur; çıktı `…/g116-arastirma/_audit.json`), `gh api` (yalnız GET), `curl`, WebFetch.

Not (kaza kaydı): bir `cd` hatası yüzünden `playwright-core` tarball çıkarımı iki dizini depo DIŞINDA `E:\` kökünde oluşturdu
(`E:\_playwright-core_1.64.1`, `E:\_playwright-core_1.62.1`). İkisi de hemen scratchpad'e TAŞINDI (`…/h-ham/pkg/`), `E:\` kökünde iz kalmadı,
depo temiz.

"Kanıt" sütunları komut/URL + çıktı özetidir. Doğrulanamayan her şey açıkça "doğrulanamadı / ölçülmedi" yazıldı.
Depo yollarında satır numarası yerine dosya / simge adı kullanıldı.

---------------------------------------------------------------------------------------------------

## 0. Kısa sonuç

**Öneri: `simdi` (kendi commit'leriyle, aşağıdaki sırayla) — ama dört parça farklı güvenceyle:**
H1 ESLint + typescript-eslint (düşük risk, kod/yapılandırma değişikliği yok) · H2 Playwright 1.64.1 (düşük-orta; yerelde tarayıcı indirme + tam e2e kapısı) ·
H3 CI'da Node 22 → 24 (orta; yalnız GitHub'da doğrulanır, son commit olmalı) · H4 netlify sürüm pini ve uuid override (kullanıcı kararı gerektirir).

Ana bulgular:

1. **ESLint 10.8.0 → 10.13.0 ve typescript-eslint 8.65.0 → 8.72.1: yapılandırma/kod değişikliği gerekmez.** `tseslint.configs.recommended`
   (20 `@typescript-eslint` kuralı + 3 çekirdek karşılığını kapatma) ve `eslintRecommended` (TS dosyaları için çekirdek kural kapatma/açma) dosyaları 8.65.0 ile 8.72.1 arasında AYNI
   (tarball farkıyla ölçüldü; yalnız `sourceMappingURL` satırı farkı yok sayıldı); `@eslint/js` 10.0.1 değişmedi (son yayın 2026-02-06) → `js.configs.recommended` aynı. Bizim açık kurallarımız
   (`no-restricted-globals`, `no-console`) ESLint çekirdeğinde 10.8.0 ↔ 10.13.0 arasında DEĞİŞMEDİ (dosya farkı boş); `no-explicit-any`
   yalnız fixer/öneri kodunu değiştirdi (yeni rapor üretmez). Davranışı genişleyen birkaç `recommended` kuralı için (no-loss-of-precision
   underflow, no-unsafe-finally etiketli `continue`, no-unsafe-optional-chaining `yield*`, no-obj-calls `globalThis`, no-unexpected-multiline `d`/`v`
   bayrakları, typescript-eslint `no-unused-vars` iki düzeltme) depoda aday desen taraması yapıldı: **hepsi 0 aday**. Kesin ölçü `npm run lint` (yasaktı).
2. **`tseslint.config()` zaten 8.65.0'da `@deprecated`** (tip bildirimi 8.65.0 ile 8.72.1 arasında AYNI); çalışma zamanı uyarısı YOK, kaldırma duyurusu YOK.
   `defineConfig` (`eslint/config`) 10.8.0'da da var; bizim yapılandırmada `extends` kullanılmadığı için göç birebir (`tseslint.config(` → `defineConfig(`). İsteğe bağlı chore.
3. **ESLint 10.10.0 `file-entry-cache` sürümünü 8 → 11 yaptı** (`"11.1.5 || >11.1.6 <12"`): kilitte 8 yeni paket adı / 9 düğüm
   (cacheable, @cacheable/memory, @cacheable/utils, keyv 5, @keyv/*, hookified ×2, hashery, qified) + 4 zorunlu sürüm değişimi (file-entry-cache, flat-cache, keyv, @eslint/plugin-kit).
   Yalnız devDependency; `lint` betiğimiz `--cache` kullanmaz → çalışma zamanı etkisi yok, kilit büyür. `file-entry-cache@11.1.6` registry'de artık 404 (yayından kaldırılmış).
4. **typescript-eslint ↔ TypeScript 7 (çapraz grup kısıtı):** `typescript-eslint@8.72.1` peer `typescript >=4.8.4 <6.1.0` ve `dist/index.js` TS ≥ 7'de AÇIKÇA `throw` eder
   ("typescript-eslint does not support TS 7.0"). Bu koruma 8.65.0'da da var. TS 6.0.3'te kalındığı sürece sorun yok.
5. **brace-expansion açığı typescript-eslint yükseltmesiyle KAPANMAZ**: `typescript-estree@8.72.1` hâlâ `minimatch ^10.2.2`, minimatch'in en yeni sürümü 10.2.6 (`brace-expansion ^5.0.8`);
   düzeltilmiş brace-expansion sürümleri (1.1.21 / 2.1.7 / 3.0.9 / 5.0.12, hepsi 2026-09-14) mevcut aralıkların İÇİNDE → yalnız kilit yenilemesi (`npm update brace-expansion`) kapatır.
6. **Playwright 1.62.1 → 1.64.1:** 1.63'te kırıcı değişiklik bölümü yok; 1.64'ün dört "Breaking changes" maddesi bizi etkilemiyor (depoda `window.screen`/`device-width`, iframe, snapshot, JSX-in-test: 0 kullanım).
   Chromium revizyonu 1234 (151.0.7922.34) → **1248 (156.0.8078.4)**; yerelde `npx playwright install chromium` ZORUNLU (yerel `ms-playwright` altında yalnız 1234 ve 1243 var).
   Hedef ≥ 1.64.1 olmalı (1.64.0'daki "Chromium 155+ route + preflighted cross-origin redirect → ERR_ABORTED" gerilemesi 1.64.1'de düzeltildi).
   CI tarayıcı önbellek anahtarı kilit-hash'li → otomatik yenilenir. `scripts/*.mjs` yalnız `chromium.launch()` + `newContext({viewport, locale, reducedMotion, storageState, …})` kullanır; etkilenen API yok.
7. **Node 22 → 24 (CI):** engines açısından engel YOK — kilitteki 286 `engines.node` kaydı ve hedef sürümlerin taze çözümlenen 1 407 düğümlük ağacı Node 22.23.x / 24.x / 26.x ile uyumlu
   (tek istisna `@img/sharp-win32-ia32@0.35.5` optional platform paketi, metaveri tuhaflığı). Yerel Node zaten 24.18.0 (npm 11.16.0); 527 dosya / 10 273 test tabanının aynı makinede (yani Node 24'te) alındığı büyük olasılıkla doğru ama görev metninde yazılı değil → doğrulanamadı.
   **Dikkat noktaları:** (a) `setup-node` `node-version: 24` + `check-latest: false` runner'ın toolcache'indeki sürümü kullanır → bugün **24.21.0 (npm 11.19.0)**, 24.22.1 değil
   (bugünkü `22` de 22.23.3'tür, 22.23.4 değil); (b) Node 22 → 24 npm'i 10.9.9 → 11.19.x yapar; npm/cli#10043 ve #9846 (AÇIK hatalar: "Missing: … from lock file")
   npm 11.16/11.17/12.0.2 için `npm ci` doğrulamasını anlatıyor — kilit yenilendikten sonra HER İKİ npm ile `npm ci --dry-run` doğrulaması önerilir; (c) `ubuntu-latest` etiketi
   2026-10-19 → 2026-11-19 arasında Ubuntu 26.04'e kayıyor (Docker 28.0.4 → 29.4.2): Node/bağımlılık işinden bağımsız ama aynı döneme denk gelir; (d) Node 26 yarın (2026-10-28) LTS olur — bu işte değil.
8. **GitHub Actions: değişiklik gerekmez.** Beşi de en son major (`checkout@v7` = v7.0.1, `setup-node@v7` = v7.1.0, `upload-artifact@v7` = v7.0.2, `cache@v6` = v6.1.0, `setup-deno@v2` = v2.0.5);
   `v7/v6` kayan etiketler son sürüme işaret ediyor; `setup-deno@v2` bir ETİKET değil `v2` DALI. Hepsi `node24` çalışma zamanı. (`trial-emails.yml` hiçbir action kullanmaz.)
9. **netlify:** `npx netlify` aslında npm paketi **`netlify`** (tek bin `npxnetlify`; `netlify-cli` ile aynı CLI) — her deploy'da o günün sürümü iner. Bugün latest **27.14.3** (2026-10-27;
   görev metnindeki 27.14.2 bir gün eski). Sürüm sıklığı 2–5 gün; engines `>=22.13.0`; CLI'nin kendi CI matrisi Node `['22.13.0','24']`. Pin önerisi proje kültürüyle (supabase/deno pinleri) uyumlu ama
   `main` deploy'u yerelde provası yapılamayan tek yol → kullanıcı kararı.
10. **uuid (GHSA-w5hq-g745-h8pq):** ulaşılamaz. exceljs yalnız `uuidv4()` çağırır (argümansız); advisory yalnız `v3/v5/v6` + `buf`. Üstelik tarayıcı paketinde (Vite `browser` alanı →
    `dist/exceljs.min.js`) uuid 8.x kodu satır içi gömülüdür (`apps/web/dist/assets/exceljs.min-DqQavNEx.js`, 929 905 bayt, `uuid:528`) → **`overrides` tarayıcı paketini DEĞİŞTİRMEZ**, yalnız
    `node_modules/uuid`'i (vitest/Node girişi) ve `npm audit` çıktısını etkiler. `uuid@11.1.1` CJS `require`'ı destekler (12/13/14 yalnız ESM). `npm audit`'in "fix"i (`exceljs@3.4.0` semver-major İNDİRME) YANLIŞTIR — uygulanmamalı.
    exceljs resmî olarak durgun (son yayın 2023-10-19, master son commit 2024-01-12, 824 açık issue), çatallar tek-bakımcılı ve doğrulanmamış.
11. **Geçişli audit kalıntıları:** undici → jsdom 30.1.3 (`undici ^8.12.1`) kilidi 8.9.0'dan 8.12.3'e zorlar; source-map-js → Vite 8.3.5 (`postcss ^8.5.30` → postcss ≥ 8.5.29 `source-map-js ^1.2.2` ister) 1.2.2'ye zorlar;
    brace-expansion → hiçbir üst paket zorlamaz, `npm update brace-expansion` (5 kilit girdisi) gerekir. Hepsi dev/Node yolunda; tarayıcı paketinde yok.

---------------------------------------------------------------------------------------------------

## 1. Yöntem

| Soru | Yöntem |
|---|---|
| Sürüm notları | `gh api repos/eslint/eslint/releases`, `gh api repos/typescript-eslint/typescript-eslint/releases`, Playwright `docs/src/release-notes-js.md` (tag v1.64.1, curl), actions/* ve denoland/setup-deno releases (gh api) — ham dosyalar `…/h-ham/*.json|md` |
| "Yeni hata üretir mi" | (1) tarball'ları (`npm pack`, yalnız okuma) `…/h-ham/pkg/` altına açıp eski/yeni `dist/configs/flat/*.js` ve `lib/rules/*.js` dosyalarını `diff` ile karşılaştırdım; (2) çekirdek `recommended` kümesini `@eslint/js@10.0.1/src/configs/eslint-recommended.js`ten okudum; (3) davranışı genişleyen kurallar için depoda grep/tarama betikleri (`merged-decl-scan.cjs`, `typeof-param-scan.cjs`) |
| Engines uyumu | `engines-check.cjs` (kilitteki 286 kayıt), `engines-tree.cjs` (registry'den taze çözümlenen geçişli ağaç, 1 407 düğüm; 52 doğrudan bağımlılık `@latest` + `vitest@4.1.12` + `@sentry/react@10.76.2` + supabase + netlify + exceljs) |
| Kilit etkisi | `lock-delta.cjs` / `tree-newnames.cjs` (yaklaşık: en yüksek uyan sürüm; gerçek npm çözümlemesi DEĞİL) |
| Audit | `npm audit --json` (salt-okunur) → `_audit.json`; advisory metinleri `gh api advisories/<GHSA>` |
| Ölçülemeyenler | `eslint`/`tsc`/`vitest`/`playwright` koşuları (yasak); `npm ci --dry-run` (yasak listesindeki `npm ci`); Node 22 vs 24 gerçek CI süre farkı; Chromium 156'nın e2e'ye etkisi |

Betikler ve ham indirmeler: `C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/acfe6497-e824-4e86-821d-92fbd5047bfa/scratchpad/g116-arastirma/h-ham/` (≈ 57 MB, çoğu paket kaynağı).

---------------------------------------------------------------------------------------------------

## 2. Sürüm / tarih tablosu (registry `time`, dist-tags — 2026-10-27)

| Paket | Mevcut | Hedef | Hedef yayın tarihi | Not |
|---|---|---|---|---|
| eslint | 10.8.0 (2026-07-24) | 10.13.0 | 2026-10-16 | `latest`; ara sürümler 10.8.1, 10.9.0, 10.9.1, 10.10.0, 10.11.0, 10.12.0 |
| @eslint/js | 10.0.1 | 10.0.1 | 2026-02-06 | `latest`; peer `eslint ^10.0.0`; engines `^20.19.0 \|\| ^22.13.0 \|\| >=24` |
| typescript-eslint | 8.65.0 (2026-07-20) | 8.72.1 | 2026-10-26 | `latest`; canary 8.72.2-alpha.2; v9 yok. Ara: 8.66.0, 8.67.0, 8.68.0, 8.69.0, 8.70.0, 8.70.1, 8.71.0, 8.71.1, 8.71.2, 8.72.0 |
| eslint-plugin-react-hooks | 7.1.1 (sabit pin) | 7.1.1 | 2026-04-17 | `latest` = 7.1.1; peer eslint `… \|\| ^9.0.0 \|\| ^10.0.0` |
| @playwright/test | 1.62.1 (2026-07-30) | 1.64.1 | 2026-10-14 | `latest`; 1.64.0 = 2026-10-07; 1.63.0 = 2026-09-04; `next` = 1.65.0-alpha |
| Node (CI, setup-node) | `22` → toolcache 22.23.3 | `24` → toolcache 24.21.0 | — | en yeni: 22.23.4 / 24.22.1 (ikisi 2026-10-20, güvenlik); 26.12.1 (2026-10-21), 26 LTS = 2026-10-28 |
| actions/checkout | v7 | v7 (v7.0.1) | 2026-07-20 | değişiklik yok |
| actions/setup-node | v7 | v7 (v7.1.0) | 2026-10-08 | değişiklik yok |
| actions/upload-artifact | v7 | v7 (v7.0.2) | 2026-10-07 | değişiklik yok |
| actions/cache | v6 | v6 (v6.1.0) | 2026-06-26 | değişiklik yok |
| denoland/setup-deno | v2 (dal) | v2 (v2.0.5) | 2026-07-03 | değişiklik yok |
| netlify (npx) | pinsiz | 27.14.3 (öneri: pin) | 2026-10-27 | görev metni 27.14.2 demişti; 27.14.3 bugün çıktı |
| exceljs | 4.4.0 | 4.4.0 | 2023-10-19 | son; npm etiketi `prerelease` = 4.4.1-prerelease.0 (2024-12-20) |
| uuid (geçişli) | 8.3.2 | (override) 11.1.1 | 2026-04-29 | dist-tags: latest 14.0.3, legacy-13 13.0.2, legacy-12 12.0.1, legacy-11 11.1.1 |

---------------------------------------------------------------------------------------------------

## 3. ESLint 10.8.0 → 10.13.0

### 3.1 Sürüm notları (birincil kaynak: https://github.com/eslint/eslint/releases/tag/v10.13.0 vb.; ham: `h-ham/eslint-releases.json`)

`recommended` = `@eslint/js@10.0.1` `eslint-recommended` kümesi (64 kural). [R] = o sürümde `recommended` kuralı etkilenir.

| Sürüm (tarih) | Davranışı etkileyen maddeler (kısa alıntı) | Bizi etkiler mi |
|---|---|---|
| 10.8.1 (2026-08-07) | "fix: false positives in `getter-return` and `accessor-pairs` (#21163)" [R]; "prevent ASI hazard in `no-unused-labels` autofix"; "ASI hazards in no-unused-vars removeVar suggestion"; id-denylist/id-match meta-property | Hayır — yanlış-pozitif azalır, autofix güvenliği |
| 10.9.0 (2026-08-21) | "feat: handle underflow in no-loss-of-precision (#21218)" [R]; "add checkConditionalExpressions to no-unmodified-loop-condition (#21175)" (seçenek, varsayılan değişmez); no-var autofix ×2, prefer-template autofix | Hayır — depoda `e-NNN` (3+ haneli negatif üs) literal'i 0 |
| 10.9.1 (2026-08-24) | "fix: no-loss-of-precision false positive with trailing decimal point (#21251)" [R] | Hayır |
| 10.10.0 (2026-09-04) | "feat: add `d` and `v` flags to `no-unexpected-multiline` (#21305)" [R]; "fix: update dependency file-entry-cache to v11 (#20801)"; "Ignore static imports in no-unreachable (#21276)" [R]; new-cap/no-extra-bind özellikleri (kural bizde kapalı) | Hayır (bkz. §3.3); file-entry-cache → §3.4 |
| 10.11.0 (2026-09-18) | "feat: report unsafe labeled `continue` in `no-unsafe-finally` rule (#21316)" [R]; "perf: Implement fast paths in critical areas (#21210)"; object-shorthand/prefer-object-spread `__proto__` | Hayır (etiketli continue/break: 0) |
| 10.12.0 (2026-10-02) | "fix: `no-loss-of-precision` false positive with `0.e5` (#21337)" [R]; "support `TSFunctionType` in `getFunctionHeadLoc` (#21335)"; "perf: cache normalized config globals per languageOptions (#21364)"; new-cap/consistent-return/no-eval/no-invalid-this astral harf düzeltmeleri | Hayır |
| 10.13.0 (2026-10-16) | "feat: add `globalThis` to `no-obj-calls` (#21382)" [R]; "feat: check `yield*` expressions in `no-unsafe-optional-chaining` (#21399)" [R]; "report references inside IIFEs in `no-use-before-define` (#21238)" (kural bizde KAPALI); "perf: skip no-redeclare scan for single-declaration variables (#21365)" [R] | Hayır (`globalThis.Math(` vb.: 0; `yield*`: 0) |

Resmî "breaking" / göç notu: **yok** (hepsi minor/patch; bkz. her sürümün sayfası).

### 3.2 Çekirdek kural farkı ölçümü (kanıt)

Komut: `npm pack eslint@10.8.0` / `eslint@10.13.0` → açılan `lib/rules/*.js` dosyalarını bayt bayt karşılaştırma (betik `…/h-ham` içinde inline; sonuç):

- Kural dosyası eklendi/kaldırıldı: **0 / 0**; DEĞİŞEN kural dosyası: **31**.
- Değişenler ∩ `js.configs.recommended` (64 kural): getter-return, no-loss-of-precision, no-obj-calls, no-redeclare, no-setter-return, no-unexpected-multiline, no-unreachable,
  no-unsafe-finally, no-unsafe-optional-chaining, no-unused-labels, no-unused-vars, no-useless-escape (12).
- Değişenler ∩ {`no-restricted-globals`, `no-console`} = **boş** (bizim açık kurallarımız dosya düzeyinde AYNI).
- Etkin kural kümesi (TS dosyaları): `tseslint.configs.eslintRecommended` getter-return, no-obj-calls, no-redeclare, no-setter-return, no-unreachable'ı KAPATIR; `no-unused-vars` çekirdek kuralı `tseslint.configs.recommended` ile KAPALI
  (yerine `@typescript-eslint/no-unused-vars`); `no-var` / `prefer-const` / `prefer-rest-params` / `prefer-spread` TS dosyalarında AÇIK. Yani çekirdek değişiklikten pratikte etkilenen yalnız
  no-loss-of-precision, no-unexpected-multiline, no-unsafe-finally, no-unsafe-optional-chaining, no-unused-labels, no-useless-escape (TS dosyaları) ve ayrıca getter-return/no-obj-calls/no-redeclare/no-setter-return/no-unreachable
  (yalnız `.mjs`/`.js` dosyaları: `scripts/*.mjs`, `public/theme-init.js`, `eslint.config.js`). `no-var` değişimi yalnız autofix güvenliği (`hasUnsafeHoistedFunctionReference`, `isShadowedByCatchParameter`).
- Değişikliklerin içeriği okundu: getter-return/no-setter-return ortak `astUtils.isPropertyDescriptor` yardımcısına taşındı (10.8.1 yanlış-pozitif düzeltmesi); no-unused-labels/no-unused-vars yalnız autofix ASI koruması;
  no-useless-escape yalnız yorumdaki URL; no-redeclare yalnız performans yeniden düzenlemesi.

### 3.3 Depoda etki taraması (grep; `apps/web/{src,tests,e2e,scripts,public}`, `packages/shared`, `vite.config.ts`, `eslint.config.js`)

| Desen (hangi değişiklik) | Sonuç |
|---|---|
| `[0-9]e-[0-9]{3,}` (no-loss-of-precision underflow) | 0 |
| `yield\*` (no-unsafe-optional-chaining) | 0 |
| etiketli `continue/break X;` (no-unsafe-finally) | 0 |
| `globalThis.(Math\|JSON\|Reflect\|Atomics\|Intl)(` (no-obj-calls) | 0 |
| satır başı regex literal (no-unexpected-multiline `d`/`v`) | 4 satır, hepsi `&&`/`\|\|` ile süren ifade; bayraklar `i` veya yok → `d`/`v` yok |
| üst düzey `const X` + `export type X` (kısmen dışa aktarılan birleşik bildirim; tseslint 8.71.1) | 1 394 TS/TSX dosyası tarandı: **0** (`merged-decl-scan.cjs`) |
| parametre listesinde başka parametreye `typeof X` / `X is T` / `asserts X` (tseslint 8.71.2 "after-used") | 1 394 dosya: **0 aday** (`typeof-param-scan.cjs`) |

### 3.4 Bağımlılık farkı: `file-entry-cache` v11

- `npm view eslint@10.8.0 dependencies.file-entry-cache` → `^8.0.0`; `eslint@10.10.0` ve `10.13.0` → `11.1.5 || >11.1.6 <12` (ESLint commit `bb47dc6da`, "fix: update dependency file-entry-cache to v11 (#20801)").
- `file-entry-cache@11.1.5` → `flat-cache ^6.1.23` → `cacheable ^2.5.0`, `flatted`, `hookified`; `cacheable` → `keyv ^5.6.0`, `qified`, `@cacheable/utils`, `@cacheable/memory`. Lisans MIT; tek bakımcı (`jaredwray`) kümesi.
- `lock-delta.cjs` yaklaşımı (eslint + typescript-eslint + @playwright/test birlikte): ZORUNLU değişen 19 düğüm (3 kök, 10 `@typescript-eslint/*`, `@eslint/plugin-kit` 0.7.2→0.7.3, `file-entry-cache` 8.0.0→11.1.5, `flat-cache` 4.0.1→6.1.23, `keyv` 4.5.4→5.6.0,
  `playwright` + `playwright-core`); kilitte olmayan yeni düğüm 11 giriş = 8 paket adı (`@cacheable/memory`, `@cacheable/utils`, `@keyv/bigmap`, `@keyv/serialize`, `cacheable`, `hashery`, `hookified` ×2 sürüm, `qified`).
- `file-entry-cache@11.1.6`: `npm view file-entry-cache time` listesinde 2026-08-04 yayın tarihi var ama `npm view file-entry-cache@11.1.6` **E404** (yayından kaldırılmış); ESLint aralığı bu sürümü bilerek dışlıyor. Neden: **doğrulanamadı**.
- Bizde `lint` betiği `eslint . && eslint ../../packages/shared` (`--cache` yok) → çalışma zamanı etkisi yok; yalnız kilit/supply-chain yüzeyi büyür (dev). `jiti` peer'i 10.8.0'da da `optional` (değişmedi).

### 3.5 `@eslint/js` 10.0.1 — uyum

`npm view @eslint/js@10.0.1 peerDependencies` → `eslint ^10.0.0` (optional); `dist-tags.latest` = 10.0.1; son yayın 2026-02-06. ESLint 10.13.0 bunu bağımlılık olarak istemez (paket ayrı yayınlanır). `recommended` kümesi değişmedi.

---------------------------------------------------------------------------------------------------

## 4. typescript-eslint 8.65.0 → 8.72.1

### 4.1 Sürüm notları (birincil: https://github.com/typescript-eslint/typescript-eslint/releases/tag/v8.72.1 vb.; ham: `h-ham/tseslint-releases.json`)

| Sürüm | `recommended` kümesini / bizi ilgilendiren maddeler |
|---|---|
| 8.66.0 (08-03) | `typescript-estree`: "handle import.defer() as ImportExpression"; type-aware kural düzeltmeleri (recommended dışı) |
| 8.67.0 (08-10) | "typescript-eslint: export basic globs for using tseslint (#12105)" → `tseslint.globs` / `extensions` dışa aktarıldı (yeni API, kırıcı değil) |
| 8.68.0 (08-24) | "utils: support ESLint rule meta.languages"; "[no-empty-object-type] ignore suggestions that result in invalid interfaces and export defaults" (YALNIZ öneri mantığı; ölçüldü) |
| 8.69.0 (08-31) | yalnız type-aware/stylistic kurallar |
| 8.70.0 (09-07) | yeni kural `no-generated-empty-object-type` (recommended'a EKLENMEDİ; `strict-type-checked` + `all`) |
| 8.70.1 (09-21) | "[no-explicit-any] use unknown[] for bare any rest parameters (#12818)" (yalnız fixer/öneri); "scope-manager: merge implicit global definitions (#12809)"; "typescript-estree: resolve symlinked paths…" |
| 8.71.0 (09-28) | yeni kural `no-unsafe-enum-assignment` (recommended'a EKLENMEDİ) |
| 8.71.1 (10-05) | **"[no-unused-vars] report usedOnlyAsType for partially exported merged declarations (#12892)"** — `const A = 0; export type A = typeof A;` artık raporlanır (YENİ rapor üretebilir) |
| 8.71.2 (10-12) | **"[no-unused-vars] ignore type-only refs for after-used (#12977)"** (`typeof foo`, `foo is bar`, `asserts foo`, `bar as foo` başvuruları artık "kullanılmış" sayılmaz → yeni rapor üretebilir); "[no-unused-vars] avoid false-positives when not using our parser (#12989)" |
| 8.72.0 (10-19) | "eslint-plugin: lazy load rules (#13010)" (başlangıç performansı); "typescript-estree: include leading and trailing comments & whitespace in Program range (#12991)" (AST aralığı); "error on abstract keyword that precedes export" (yalnız geçersiz kod) |
| 8.72.1 (10-26) | "typescript-estree: use one Program per tsconfig for the project service in single-run mode (#12988)" (yalnız type-aware/projectService; bizde YOK) |

### 4.2 Yapılandırma / kural dosyası farkı ölçümü (kanıt)

Komut: `npm pack @typescript-eslint/eslint-plugin@8.65.0` ve `@8.72.1` → `dist/configs/flat/*.js` ve `dist/configs/eslint-recommended-raw.js` farkı:

- `recommended.js`, `base.js`, `eslint-recommended.js`, `eslint-recommended-raw.js`: **FARK YOK** (20 `@typescript-eslint` kuralı + `no-array-constructor`/`no-unused-expressions`/`no-unused-vars` çekirdek karşılıklarının kapatılması; yalnız `sourceMappingURL` satırı farkı yok sayıldı: ban-ts-comment, no-array-constructor, no-duplicate-enum-values, no-empty-object-type, no-explicit-any, no-extra-non-null-assertion,
  no-misused-new, no-namespace, no-non-null-asserted-optional-chain, no-require-imports, no-this-alias, no-unnecessary-type-constraint, no-unsafe-declaration-merging, no-unsafe-function-type, no-unused-expressions, no-unused-vars,
  no-wrapper-object-types, prefer-as-const, prefer-namespace-keyword, triple-slash-reference).
- Fark yalnız `all`, `disable-type-checked`, `strict-type-checked(-only)` dosyalarında (iki yeni kural). Biz yalnız `recommended` kullanıyoruz.
- Kural uygulama dosyaları: 20 recommended kuralın hepsinde fark var ama 16'sında yalnız `// eslint-disable-next-line @typescript-eslint/no-deprecated -- For compatibility with ESLint 8, see #12842` yorum satırı;
  anlamlı farklar: `no-explicit-any` (`createUnknownFixer`, sadece fixer), `no-empty-object-type` (`shouldSuggest`, sadece öneri), `triple-slash-reference` (Program aralığı değişimine uyum:
  `getCommentsBefore(firstToken)`), `no-unused-vars` (10 satır: `isTypeOnlyReference` yardımcısı, "after-used" ve `usedOnlyAsType`).
- Peer/bağımlılık aralıkları 8.65.0 ile aynı: `typescript-eslint@8.72.1` bağımlılık = `@typescript-eslint/{utils,parser,eslint-plugin,typescript-estree}` 8.72.1; `typescript-estree` → `minimatch ^10.2.2`, `semver ^7.7.3`, `tinyglobby ^0.2.15`, `ts-api-utils ^2.5.0`, `debug ^4.4.3`.
  Peer eslint `^8.57.0 || ^9.0.0 || ^10.0.0`, typescript `>=4.8.4 <6.1.0`; engines `^18.18.0 || ^20.9.0 || >=21.1.0`.

### 4.3 `tseslint.config()` durumu

- `dist/config-helper.d.ts` (8.65.0 VE 8.72.1 AYNI): "@deprecated ESLint core now provides this functionality via `defineConfig()`, which we now recommend instead. See https://typescript-eslint.io/packages/typescript-eslint/#config-deprecated" — **8.65.0'da da deprecated**, yani bu yükseltmeyle YENİ bir şey olmuyor.
- Çalışma zamanı: `config-helper.js` uyarı basmaz (grep: `console`/`warn` yok; `dist/index.js` içindeki tek `console.error` TS ≥ 7 korumasıdır).
- Docs (v8.72.1 `docs/packages/TypeScript_ESLint.mdx`): "The `config(...)` utility function was deprecated in favor of ESLint core's `defineConfig(...)` … The documentation here is preserved for historical reference and migration purposes."; kaldırma takvimi yazılı değil.
- Göç: `defineConfig` "a nearly exact clone … first released in ESLint v9.22.0"; tek bilinen fark `extends` içinde `files` geçersiz kılma — bizim `eslint.config.js` `extends` KULLANMIYOR (spread `...tseslint.configs.recommended`). `eslint/config` dışa aktarımı hem 10.8.0 hem 10.13.0'da var
  (`package.json exports["./config"]`, `lib/config-api.js` → `defineConfig`, `globalIgnores`). Etkilenen dosya: `apps/web/eslint.config.js` (ve onu yeniden dışa aktaran `packages/shared/eslint.config.js`).

### 4.4 TypeScript 7 koruması (çapraz grup)

`typescript-eslint@8.72.1/dist/index.js` (8.65.0'da da aynı): `if (versionMajor >= 7) { console.error('typescript-eslint does not support TS 7.0. …'); throw new Error('typescript-eslint does not support TS 7.0.'); }`
(`https://github.com/typescript-eslint/typescript-eslint/issues/10940` izleniyor). Peer `<6.1.0` ERESOLVE'dan önce zaten uyarır. Sonuç: TS 7 yükseltmesi bu işin kapsamında DEĞİL; ayrıntı Sonnet-A notu `a-typescript.md`.

### 4.5 `no-unused-vars` ve Program aralığı değişikliklerinin ölçümü

- `no-unused-vars` iki davranış değişikliği için depoda statik tarama 0 aday verdi (§3.3). Gerçek `npm run lint` ile doğrulanmadı (yasak).
- 8.72.0 "Program range" değişikliği: eslint-plugin-react-hooks 7.1.1 veya ESLint satır-içi direktif işleme (`eslint-disable-next-line … -- gerekçe`, tavan 10) üzerindeki etkisi **ölçülmedi**; kural dosyalarında yalnız `triple-slash-reference` uyarlandı.

### 4.6 brace-expansion zinciri

- Kilit: `minimatch@10.2.6` (üst düzey; eslint, @eslint/config-array, typescript-estree, glob 13) `brace-expansion ^5.0.8` → kilitte `5.0.9`.
- `npm view minimatch dist-tags` → `latest 10.2.6` (daha yeni minimatch YOK); `typescript-estree@8.72.1` hâlâ `minimatch ^10.2.2` → **typescript-eslint yükseltmesi brace-expansion'ı değiştirmez**.
- Düzeltilmiş sürümler (`npm view brace-expansion time`): 5.0.12, 3.0.9, 2.1.7, 1.1.21 — hepsi 2026-09-14; advisory'ler 2026-09-29'da yayınlandı. Aralıklar: minimatch 10.2.6 `^5.0.8`, 5.1.9 `^2.0.1`, 3.1.5 `^1.1.7` → hepsi düzeltilmiş sürümü KAPSAR.
- Kilit girdileri (5): üst düzey `brace-expansion@5.0.9`; iç içe `archiver-utils/…/1.1.18`, `rimraf/…/1.1.18`, `zip-stream/…/1.1.18`, `readdir-glob/…/2.1.4`. → `npm update brace-expansion` (veya `npm audit fix`, bu paket için semver-uyumlu) gerekir.
- Erişilebilirlik: advisory'ler (GHSA-q2hr-2g5m-vwhr orta 5.3; GHSA-qhr7-859c-m2p7 yüksek 7.5; GHSA-6j4f-fj2g-mc7p yüksek 7.5) "güvenilmeyen desenin `expand()`/`minimatch`/`glob`'a verilmesi" durumunda DoS. Bizde minimatch yalnız ESLint/tinyglobby yapılandırma desenleri (depo içi, güvenilir);
  1.x/2.x kopyaları exceljs'in Node tarafı alt ağaçlarında (archiver, rimraf, unzipper) — tarayıcı paketi önceden derlenmiş UMD (§10.1) olduğundan kullanıcıya gitmez.

---------------------------------------------------------------------------------------------------

## 5. eslint-plugin-react-hooks 7.1.1 (sabit pin)

`npm view eslint-plugin-react-hooks dist-tags` → `latest 7.1.1` (2026-04-17); peer `eslint ^3 … ^9 || ^10.0.0`; engines `>=18`. Yükseltilecek sürüm YOK; pin bilinçli (config yorumu: React Compiler kuralları gürültü). Değişiklik gerekmez.
ESLint 10.13/typescript-eslint 8.72 ile uyum için yayımlanmış bir sorun **bulunamadı** (aranmadı: yalnız peer aralığı ve mevcut `npm ls` temizliği kontrol edildi).

---------------------------------------------------------------------------------------------------

## 6. Playwright 1.62.1 → 1.64.1

Birincil kaynaklar: https://playwright.dev/docs/release-notes (ham: `h-ham/pw-release-notes-js.md`, tag `v1.64.1`), https://github.com/microsoft/playwright/releases/tag/v1.64.1.

### 6.1 Kırıcı / dikkat maddeleri

| Madde | Alıntı (kısa) | Bizi etkiler mi | Kanıt / dosya |
|---|---|---|---|
| 1.64: `screen` cihaz tanımından aktarılıyor | "`screen` property is now forwarded from the device descriptors. If you use `...devices['Desktop Chrome']` … `window.screen` and media queries now see the emulated screen size." (Desktop Chrome: screen 1920×1080, viewport 1280×720 — 1.62.1 ve 1.64.1'de AYNI tanım) | Teknik olarak evet (`e2e/playwright.config.ts` `devices['Desktop Chrome']` yayar) ama uygulama `window.screen`/`screen.width`/`device-width`/`devicePixelRatio` KULLANMIYOR | grep `src e2e scripts public tests`: 0; `src` CSS'te `device-width`: 0 → **fiilî etki yok** |
| 1.64: JSX test dosyalarında tsconfig'i izler | "JSX in your test files now follows your `tsconfig.json` … defaults to the automatic runtime from `react/jsx-runtime`." | Hayır | `e2e` altında `.tsx` 0; `tsconfig.json` `jsx: react-jsx` zaten otomatik çalışma zamanı |
| 1.64: `--update-snapshots=missing` testi geçirir | "The mode used when the option is not specified is now called 'default'" | Hayır | `toHaveScreenshot/toMatchSnapshot/updateSnapshots`: 0 |
| 1.64: gizli iframe içindeki öğeler gizli sayılır | "Elements inside hidden iframes are considered hidden." | Hayır | `iframe/frameLocator/contentFrame` e2e'de 0 |
| 1.64: `Screencast.showActions.fontSize` deprecated | yerine `style` | Hayır | video/screencast kullanımı 0 |
| 1.63: kırıcı bölüm YOK; duyuru: deneysel CT paketleri güncellenmeyecek, "Ubuntu 20.04 is not supported anymore" | — | Hayır (`ubuntu-latest` = 24.04; CT yok) | |
| 1.64.1 hata düzeltmeleri | "#43242 [Regression]: Chromium 155+ aborts a preflighted cross-origin redirect whenever any route is registered (net::ERR_ABORTED)"; "#43247 _electron.launch intermittently loses a packaged app's first window since 1.64.0" | 1.64.0 değil **1.64.1 hedeflenmeli**; `e2e/veri-disa-aktarma.spec.ts` tek `page.route('**/rest/v1/children?*')` kullanıyor (yönlendirme değil, yine de 1.64.1) | |
| 1.64: `playwright` paketi artık `fsevents` optionalDependency'si taşımıyor | `npm view playwright@1.62.1 optionalDependencies` → `fsevents 2.3.2`; `@1.64.1` → yok | Kilit etkisi: `node_modules/playwright/node_modules/fsevents` (kilitteki TEK iç içe optional girdi) silinir | `package-lock.json` analizi |

Yeni API'ler (Locator.visible(), within(), WebMCP, `lock`, `--shuffle`, `TestProject.default`, video fps/style, trace `snapshots` nesnesi) EKLEMEDİR; mevcut dizeler (`trace: 'on-first-retry'`) geçerli.
`reporter: [['list'], ['html', {open:'never'}]]`, `webServer`, `devices`, `globalSetup/Teardown`, `retries`, `workers`, `timeout` seçeneklerinde deprecated/kaldırma yok.

### 6.2 Tarayıcı ve yerel kurulum

- `playwright-core@1.62.1/browsers.json`: chromium revizyon **1234** = 151.0.7922.34; `@1.64.1`: revizyon **1248** = **156.0.8078.4** (chromium + chromium-headless-shell aynı revizyon).
- Yerel `%LOCALAPPDATA%\ms-playwright`: `chromium-1234`, `chromium-1243`, `chromium_headless_shell-1234/1243`, `ffmpeg-1011` → **1248 yok**. `npm install` sonrası (apps/web içinde) `npx playwright install chromium` ZORUNLU; yoksa
  `scripts/ui-tarama.mjs`, `satir-olc.mjs`, `buton-tarama.mjs` (`chromium.launch()`) ve `npm run test:e2e` "Executable doesn't exist" ile düşer.
- Chromium 151 → 156 (5 sürüm) davranış değişiklikleri **ölçülemedi**: tek kapı tam e2e (74 test / 36 spec, ≈ 7,5 dk, `db reset` → `test db` → e2e sırası) + `ui:tara`.

### 6.3 CI (saas-e2e.yml)

- `actions/cache@v6` anahtarı `playwright-${{ runner.os }}-${{ hashFiles('apps/web/package-lock.json') }}`: kilit değişince anahtar değişir → önbellek ıskası → `npx playwright install --with-deps chromium` yeni revizyonu indirir. (`actions/cache@v6.1.0` `action.yml`: `post: 'dist/save/index.js'`, `post-if: "success()"` → önbellek yalnız iş başarılıysa kaydedilir; `save-always` "does not work as intended and will be removed" olarak işaretli.)
  Bu "otomatik yenilenir" ama HER kilit değişimi 150–300 MB'ı yeniden indirtir. İsteğe bağlı iyileştirme (öneri, karar kullanıcıda/Opus'ta): anahtarı `hashFiles('apps/web/node_modules/playwright-core/browsers.json')` yapmak (`npm ci`den sonra var; yalnız tarayıcı revizyonu değişince yenilenir) — **bu iyileştirme denenmedi**.
- Desteklenen platformlar (docs `intro-js.md` @ v1.64.1): "Node.js: latest 22.x, 24.x or 26.x. … Debian 12 / 13, Ubuntu 22.04 / 24.04 / 26.04"; `nativeDeps.ts` `ubuntu26.04-x64` mevcut. Ubuntu 26.04 desteği 1.61 ("Playwright now supports Ubuntu 26.04") ile geldi → 1.62.1 de 26.04'ü destekler; `ubuntu-latest` göçü (§7.5) Playwright yükseltmesine bağlı DEĞİL.
- Tip düzeyi: depoda `@types/node` YOK, `e2e/node-globals.d.ts` elle Node yüzeyi bildirir (`process`, `node:fs`, `node:path`, `node:url`, `Buffer`). `playwright-core/types/types.d.ts` içe aktarma kümesi 1.62.1 ↔ 1.64.1 AYNI (`child_process`, `stream`, `fs`, `zod`, `zod/v3`; `Buffer` geçiş sayısı 84 = 84) ve `skipLibCheck: true`
  → yeni tip hatası beklenmez; `tsc` ile **doğrulanmadı** (yasak).
- `scripts/*.mjs`: `import { chromium } from '@playwright/test'` (paket `exports` aynı: `export * from 'playwright/test'`), kullanılan API'ler `chromium.launch`, `browser.newContext({storageState,viewport,locale,reducedMotion,isMobile,hasTouch})`, `page.evaluate/getByRole/goto/waitForLoadState('networkidle')/screenshot/on`, `ctx.storageState/addInitScript` — 1.63/1.64 notlarında bunlardan hiçbiri değişmiyor.

---------------------------------------------------------------------------------------------------

## 7. Node 22 → 24 (CI) ve npm

### 7.1 Sürümler (kaynak: https://nodejs.org/dist/index.json, https://github.com/nodejs/Release/blob/main/schedule.json, https://nodejs.org/en/about/previous-releases)

| Node | Tarih | Birlikte gelen npm | Durum |
|---|---|---|---|
| 22.23.3 / 22.23.4 | 2026-09-23 / 2026-10-20 (güvenlik) | 10.9.9 | LTS "Jod"; schedule: lts 2024-10-29, maintenance 2025-10-21, end **2027-04-30** |
| 24.18.0 (yerel) | 2026-06-23 | 11.16.0 | LTS "Krypton" |
| 24.21.0 (runner toolcache) | 2026-09-07 | 11.19.0 | |
| 24.22.0 / 24.22.1 | 2026-10-14 / 2026-10-20 (güvenlik) | 11.19.1 | schedule: lts 2025-10-28, **maintenance 2026-10-20 (başladı)**, end **2028-04-30** |
| 26.12.1 | 2026-10-21 | 11.20.0 | `lts:false` (Current); schedule: **lts 2026-10-28**, maintenance 2027-10-20, end 2029-04-30 |

`nodejs.org/en/about/previous-releases` (WebFetch): "v26 – First released May 05, 2026 – Current; v24 Krypton – LTS; v22 Jod – LTS" (geçiş tarihleri o sayfada yok; `schedule.json` birincil).

### 7.2 `actions/setup-node@v7` ile `node-version: 24`

- README (v7.1.0): "The action will first check the local cache for a semver match. If unable to find a specific version in the cache, the action will attempt to download…"; `check-latest` varsayılan `false`: "…the action will first check the local cache for a semver match… Use the default … if you prefer stability"; `true`: "first checks if the cached version is the latest one".
- Runner imajı (Ubuntu 24.04, imaj 20261023.334.3) `Node.js` toolcache: **22.23.3, 24.21.0**; imajın varsayılan Node'u 22.23.3, Npm 10.9.9. Ubuntu 26.04 imajı (20261023.163.3): toolcache aynı (22.23.3, 24.21.0), varsayılan Node 24.21.0, Npm 11.19.0.
  → `node-version: 24` şu an **24.21.0 + npm 11.19.0** getirir (24.22.1 DEĞİL); `22` ise 22.23.3 (görev metnindeki 22.23.4 değil). En yeni yama için `check-latest: true` gerekir (daha yavaş indirme). Gözlem: imaj sürümü 20261023 (3 gün sonrası) olmasına rağmen toolcache'te 22.23.4 / 24.22.1 (2026-10-20 güvenlik sürümleri) YOK → toolcache güncellemesi gecikmeli.
- setup-node v7 kırıcı: "The dummy `NODE_AUTH_TOKEN` fallback has been removed" (yalnız `registry-url` kullanılırsa; biz kullanmıyoruz); v6: "always-auth removed", npm için otomatik önbellek yalnız `packageManager`/`devEngines` varsa (biz `cache: npm` açıkça yazıyoruz). Bu repo etkilenmez.
- `cache: npm`: `src/cache-restore.ts` @ v7.1.0: `keyPrefix = node-cache-${RUNNER_OS}-${arch}-${packageManager}`, `primaryKey = ${keyPrefix}-${hashFiles(lockFile)}` (restore-keys `[keyPrefix]`) → anahtar Node SÜRÜMÜNÜ içermez; 22 → 24 geçişi npm önbelleğini (`~/.npm`) geçersiz kılmaz, kilit değişimi kılar (kasıtlı).

### 7.3 Engines uyumu (kanıt)

- Kilitteki 286 `engines.node` kaydı: Node 22.23.3, 22.23.4, 24.15.0, 24.18.0, 24.21.0, 24.22.1, 26.12.1 için **0 uyumsuz** (22.22.0 için yalnız jsdom 30.0.0 uyumsuz; önemsiz). Betik `engines-check.cjs`.
- Hedef sürümler (`npm view <pkg>@<ver> engines`): vite 8.3.5 `^20.19.0 || >=22.12.0`; vitest 4.1.12 `^20.0.0 || ^22.0.0 || >=24.0.0`; vitest 5.0.5 `^22.12.0 || ^24.0.0 || >=26.0.0`; jsdom 30.1.3 `^22.22.2 || ^24.15.0 || >=26.0.0`;
  react-router 8.5.0 `>=22.22.0`; @sentry/react 11.9.0 `>=20.19.0 <22.0.0 || >=22.12.0 <23.0.0 || >=23.2.0` (10.76.2: `>=18`); @playwright/test 1.64.1 `>=20`; typescript-eslint 8.72.1 `^18.18.0 || ^20.9.0 || >=21.1.0`; eslint 10.13.0 `^20.19.0 || ^22.13.0 || >=24`;
  @vitejs/plugin-react 6.1.2 `^20.19.0 || >=22.12.0`; exceljs 4.4.0 `>=8.3.0`; netlify-cli/netlify 27.14.x `>=22.13.0`; undici 8.12.3 `>=22.19.0`; tailwindcss 4.3.3, @tailwindcss/vite 4.3.3 ve `supabase@2.116.0` engines ALANI YOK.
  → hepsi Node 22.23.x ve 24.x'i kapsar. En yüksek taban istekleri: jsdom/dom-selector/css-color/w3c-xmlserializer ≥ 22.22.2 (24 hattında ≥ 24.15.0), react-router ≥ 22.22.0, undici ≥ 22.19.0.
- Taze çözüm ağacı (`engines-tree.cjs`, 1 407 düğüm): tek "uyumsuz" kayıt `@img/sharp-win32-ia32@0.35.5 engines.node=^20.9.0` (netlify@27.14.3 alt ağacı, yalnız win32-ia32 OPTIONAL platform paketi; Linux'ta hiç kurulmaz). Gerçek bir engel değil.
- `supabase@2.116.0` npm paketi (`dist/supabase.js` Node kabuğu; bağımlılıklar `jose ^6.2.9`, `eciesjs ^0.5.0`; platform ikilileri `optionalDependencies`; postinstall YOK; engines alanı yok) yerelde Node 24.18.0 ile kullanılıyor (CLAUDE.md: pinli komutlar yerelde koşuluyor); CI'da Node 24 ile **denenmedi**.

### 7.4 `npm ci`: npm 10.9.9 → 11.19.x farkları

- Kilit biçimi her ikisinde `lockfileVersion 3` (bizim kilit: `lockfileVersion 3`, 536 paket). npm 11 gereği Node `^20.17.0 || >=22.9.0` (`npm view npm@11.19.1 engines`); npm 10.9.9: `^18.17.0 || >=20.5.0`.
- npm 11.0.0 "BREAKING CHANGES" (https://github.com/npm/cli/releases/tag/v11.0.0): `--ignore-scripts` artık `prepare` dahil her yaşam döngüsü betiğine uygulanır; eski audit uç noktasına geri dönüş yok; `npm hook` kaldırıldı; vb. — CI'daki `npm ci` için bizi etkileyen yok (`--ignore-scripts` ve `npm audit` kullanmıyoruz).
- **Açık `npm ci` doğrulama hataları (kilit üretici npm ile `npm ci` yapan npm farklı olunca tehlikeli):**
  - https://github.com/npm/cli/issues/10043 (2026-09-25, AÇIK, "Needs Triage"): "[BUG] npm ci fails with architecture-related packages on lockfiles 11.17.0 and 11.16.0" — `Missing: @esbuild/aix-ppc64@ from lock file` vb.;
    iddia: 11.16.0/11.17.0 `npm install` iç içe `optional` yer tutucu girdilerini (`node_modules/esbuild/node_modules/@esbuild/…`) kilitten siliyor, sonra `npm ci` reddediyor; 11.11.0 ve öncesi çalışıyor. Önerilen düzeltme PR'ı: https://github.com/npm/cli/pull/10115 "fix: accept omitted unresolved optional packages in npm ci" — 2026-10-27 itibarıyla **AÇIK, birleşmemiş** (base `latest`).
  - https://github.com/npm/cli/issues/9846 (2026-08-06, AÇIK): kayıt defterinde olmayan optional bağımlılık için npm 11.16.0 ve 12.0.2 `npm install` sonrası kendi ürettiği kilidi `npm ci` ile reddediyor; 11.13.0 çalışıyor. İlgili düzeltme 11.11.1 "fix(ci): don't error on optional deps in the lockfile (#9083)" gerilemiş görünüyor.
  - **Bizim durum:** yerel npm tam olarak 11.16.0. Mevcut kilitte 52 üst düzey `optional` platform girdisi var (@rolldown/binding-* ×15, @tailwindcss/oxide-* ×12, lightningcss-* ×11, @sentry/cli-* ×8, @emnapi/* ×3, @napi-rs/wasm-runtime, @tybys/wasm-util, fsevents) ve **tek** iç içe optional girdi
    (`node_modules/playwright/node_modules/fsevents`, Playwright 1.64.1 ile kalkacak). Bu girdi bildirilen hata desenindeki (iç içe yer tutucular) türden olduğundan risk düşük ama SIFIR değil. Kilit yenilendikten sonra **HER İKİ npm ile `npm ci --dry-run`** önerilir
    (`lib/commands/ci.js` @ v11.19.1 içinde `validateLockfile(virtualInventory, arb.idealTree.inventory)` `dry-run` olsa da koşar → "Missing: … from lock file" hatasını yakalar): `npx -y npm@10.9.9 ci --dry-run --ignore-scripts` ve `npx -y npm@11.19.1 ci --dry-run --ignore-scripts` (BEN koşmadım — `npm ci` yasaktı).
- **`allowScripts` (npm 11.16+):** npm 11.19.1'de `strict-allow-scripts` varsayılan `false` ("turn the install-script policy from a warning into a hard error"), `rebuild.js` yalnız açıkça `false` ile reddedilenlerin betiğini atlar → `package.json`'da `allowScripts` YOKKEN betikler ÇALIŞIR, kayıtsız betikler uyarı olarak listelenir.
  Kilitte yaşam döngüsü betiği olan 3 paket: `@sentry/cli@2.58.6` (dev), `fsevents` ×2 (optional). **npm 12.0.0 (2026-07-08, `npm view npm dist-tags` → `latest 12.2.1`) bunu tersine çevirir:** "Dependency lifecycle scripts are now blocked by default unless allowed by the root package's `allowScripts` policy"
  (ayrıca bilinmeyen yapılandırma/bayrak = hata, `allow-git`/`allow-remote` varsayılan `none`, Node `^22.22.2 || ^24.15.0 || >=26`). Node 24.22.1 npm 11.19.1 getirir → CI için sorun YOK; ama biri yerelde/CI'da `npm i -g npm@latest` (= 12.x) yaparsa `@sentry/cli` postinstall'ı (`node ./scripts/install.js`, ikili indirme) varsayılan olarak engellenir
  (`allowScripts` girdisi gerekir). `supabase@2.116.0` bundan ETKİLENMEZ: `npm view supabase@2.116.0 scripts` içinde `postinstall` YOK, bin `dist/supabase.js` bir Node kabuğu ve platform ikilileri `optionalDependencies` (`@supabase/cli-linux-x64` …) ile gelir.
  Bu nedenle npm'i `latest`e YÜKSELTMEYİN; Node'un getirdiği npm ile kalın.

### 7.5 `ubuntu-latest` → Ubuntu 26.04 (bağımsız ama eşzamanlı risk)

runner-images issue #14748 (https://github.com/actions/runner-images/issues/14748): "The `ubuntu-latest` label is ready to become the default version for Ubuntu 26.04 … rolled out over a period of several weeks beginning October 19, 2026 … complete the migration by November 19, 2026."
26.04 imajında Docker Client/Server 29.4.2 (24.04'te 28.0.4), kernel 7.0, systemd 259. Etkilenen iş akışları: `saas-ci.yml` (`supabase start` → pgTAP), `saas-e2e.yml` (`playwright install --with-deps`, supabase), `saas-deploy.yml`. Seçenek: `runs-on: ubuntu-24.04` sabitleme (geçici) veya `ubuntu-26.04` ile ayrıca deneme.
Bu araştırmada Supabase CLI 2.116.0 ↔ Docker 29 uyumu **ölçülmedi**.

### 7.6 Node 26

Node 26 `lts` tarihi 2026-10-28 (yarın). Yerel Node 24.18.0 ve tüm baz ölçümler 24'te; bağımlılık engines'i 26'yı da kapsıyor (vitest 5 `>=26.0.0`, jsdom `>=26.0.0` …) ama CI'da denenmedi. Öneri: bu işte Node 24; 26'ya geçiş ayrı karar (24 hattı Maintenance LTS 2028-04-30'a kadar güvenlik alır).

---------------------------------------------------------------------------------------------------

## 8. GitHub Actions

| Action | Kullanılan | En son major / sürüm | Kayan etiket doğrulaması (`git/ref/tags/<etiket>`) | `runs.using` | Bizi ilgilendiren notlar |
|---|---|---|---|---|---|
| actions/checkout | `@v7` (×3) | v7.0.1 (2026-07-20) | `v7` ve `v7.0.1` aynı SHA `3d3c42e5…` | node24 | v7.0.0: "block checking out fork pr for pull_request_target and workflow_run" — bizde bu tetikleyiciler YOK |
| actions/setup-node | `@v7` (×3) | v7.1.0 (2026-10-08) | `v7` = `v7.1.0` = `949feb24…` | node24 | v7.1.0: manifest getirme yeniden denemesi, mise.toml, brace-expansion override (kendi bağımlılıkları) |
| actions/upload-artifact | `@v7` (×2) | v7.0.2 (2026-10-07) | `v7` = `v7.0.2` = `cf430e03…` | node24 | v7.0.0: yeni `archive: false` (tek dosya doğrudan); varsayılan zip DEĞİŞMEDİ → `vitest-report.json` (`apps/web/vitest-report.json`, `retention-days: 30`, `if-no-files-found: warn`) ve `playwright-report/` dizini aynı davranır |
| actions/cache | `@v6` (×1) | v6.1.0 (2026-06-26) | `v6` = `v6.1.0` = `55cc8345…` | node24 | v6.0.0: "migrate to ESM"; v6.1.0: "handle read-only cache access"; yol/anahtar semantiği değişmedi |
| denoland/setup-deno | `@v2` (×1) | v2.0.5 (2026-07-03) | **`v2` etiket değil DAL**: `refs/heads/v2` → `22d081ff…` = `v2.0.5` | node24 | 2.0.4: node20 → node24; `deno-version: '2.9.6'` (job env) ile uyumlu |

- Başka major yok: her repo için `tags` listesinin başında `v7/v6/v2` ailesi (v8 etiketi yok). Kayan major etiketler her yayında ileri alınır → pinleme (SHA) politikası yok; mevcut politika "en güncel major" (teknik-mimari §12 satırı: K7).
- `trial-emails.yml` hiçbir `uses:` içermez (yalnız `curl`).
- Runner gereksinimi: `setup-node` README (V5 notu): "Upgraded action from node20 to node24 … Make sure your runner is on version v2.327.1 or later"; GitHub-hosted runner'lar her zaman güncel (self-hosted kullanmıyoruz).

---------------------------------------------------------------------------------------------------

## 9. netlify (deploy adımı: `npx netlify deploy --prod --dir=apps/web/dist --no-build`)

- `npm view netlify` → `bin: { "npxnetlify": "bin/run.js" }`, `repository: netlify/cli`, `version 27.14.3`; `npm view netlify-cli` → `bin: { ntl, netlify }`, `27.14.3`. `npx`, "tek bin ya da tüm bin değerleri aynıysa (takma ad) ilk anahtarı çalıştırır" (https://github.com/npm/cli/blob/v11.19.1/workspaces/libnpmexec/lib/get-bin-from-manifest.js: `if (new Set(Object.values(bin)).size === 1) return Object.keys(bin)[0]`) → `npx netlify` = `netlify` paketi (`npxnetlify`), `npx netlify-cli` = `ntl`. **Her deploy'da o günkü `latest` iner.**
- Sürüm hızı: 27.12.0 (10-08), 27.12.1 (10-13), 27.13.0 (10-16), 27.14.0 (10-20), 27.14.1 (10-21), 27.14.2 (10-22), 27.14.3 (10-27).
- Node: paket `engines.node >=22.13.0`; README: "Netlify CLI requires Node.js version 22.13.0 or above"; CLI deposunun test matrisi `node_versions: ['22.13.0', '24']` + `node_install_overrides: '24': '24.15.0'` (https://github.com/netlify/cli/blob/main/.github/test-matrix.yml, ubuntu-latest) → **Node 24 resmen test edilir**. CLI'nin kendi `packageManager` alanı `npm@11.19.1`.
- Pinleme değerlendirmesi: (+) tekrarlanabilir deploy, supply-chain, "yeni major + engines yükselmesi = deploy günü sürpriz" riskini keser, proje kültürüyle uyumlu (supabase@2.116.0, deno 2.9.6 pinleri; CLAUDE.md "sürüm pini" ruhu).
  (−) `saas-deploy.yml` yalnız `main`'e push'ta koşar ve deploy adımının provası YOKTUR; komutu yanlış yazmak üretim deploy'unu düşürür (`npx -y netlify@27.14.3 deploy …`, `-y` CI'da onay sorusunu önler). Yerelde `npx -y netlify@27.14.3 --version` ile bin çözümlemesi denenebilir (BEN koşmadım).
  Etkilenen dosya: `.github/workflows/saas-deploy.yml` (adım `Netlify deploy`). Belge: `teknik-mimari.md` (CI/deploy bölümü; `npx netlify deploy --prod …` iki yerde geçer: G77 revizyon paragrafı ve migration notu).
  **Karar kullanıcıda; öneri: pinle (27.14.3) — ayrı commit, ayrı push sonrası ilk `main` deploy'unda izle.**

---------------------------------------------------------------------------------------------------

## 10. Audit kalıntıları

`npm audit --json` (bugün): 9 açık (4 orta, 5 yüksek): `@vitest/mocker`, `vitest`, `vite` (×5 advisory), `zod`, `undici` (13 advisory), `brace-expansion` (3 GHSA × 3 aralık = 9 advisory kaydı), `source-map-js`, `uuid`, `exceljs`.

### 10.1 uuid — GHSA-w5hq-g745-h8pq / CVE-2026-41907

- Advisory (https://github.com/advisories/GHSA-w5hq-g745-h8pq, GitHub önem derecesi "medium", npm audit "moderate"): "The `v3()`, `v5()`, and `v6()` API methods … accept external output buffers but do not reject out-of-range writes (small `buf` or large `offset`). By contrast, `v4()`, `v1()`, and `v7()` … explicitly throw `RangeError` on invalid bounds."
  Etkilenen: `uuid < 11.1.1`, `>=12.0.0 <12.0.1`, `>=13.0.0 <13.0.1`; yama: 11.1.1 / 12.0.1 / 13.0.1.
- **exceljs 4.4.0 kullanımı:** `node_modules/exceljs/lib/xlsx/xform/sheet/cf-ext/cf-rule-ext-xform.js`: `const {v4: uuidv4} = require('uuid');` ve iki yerde `uuidv4()` (argümansız: `model.x14Id = \`{${uuidv4()}}\`.toUpperCase()`; `id: model.x14Id || \`{${uuidv4()}}\``). Başka `uuid` kullanımı yok (`grep -rn uuid lib excel.js`).
  → **ulaşılamaz** (v3/v5/v6 + `buf` yok).
- **Tarayıcı paketine ne giriyor:** `exceljs/package.json`: `"main": "./excel.js"`, `"browser": "./dist/exceljs.min.js"`, `exports` YOK. Uygulama `await import('exceljs')` (dinamik; `src/lib/excel.ts`, `features/children/import/ayristir.ts`, `sablon.ts`, `features/staff-members/import/sablon.ts`, `features/data-export/uret.ts` tipler).
  Vite 8 (`resolve.mainFields` varsayılanında `browser`) `browser` alanını seçer: mevcut `apps/web/dist/assets/exceljs.min-DqQavNEx.js` (929 905 bayt) = önceden paketlenmiş UMD; içinde `{v4:n}=e("uuid")` ve `uuid:528` modül eşlemesi + `crypto.getRandomValues() not supported` uuid kodu GÖMÜLÜ.
  → `overrides` tarayıcı paketindeki uuid'i DEĞİŞTİRMEZ (gömülü kopya exceljs yayıncısının derlemesi); yalnız `node_modules/uuid`'i değiştirir. Vitest (Node girişi `excel.js`, `tests/excel.test.tsx` vb. gerçek exceljs kullanır) ve `npm audit` etkilenir. Vitest'in jsdom ortamında exceljs'in Node girişini mi yüklediği **doğrulanmadı** (config'te exceljs'e özgü alias/inline yok).
- **`overrides: { uuid: '^11.1.1' }` ile çalışır mı (kaynaklı değerlendirme):** `uuid@11.1.1` `package.json`: `"main": "./dist/cjs/index.js"`, `"exports": {".": {"node": {"import": "./dist/esm/index.js", "require": "./dist/cjs/index.js"}, "browser": {"import": "./dist/esm-browser/index.js", "require": "./dist/cjs-browser/index.js"}, "default": "./dist/esm-browser/index.js"}}`,
  `dist/cjs/package.json` = `{"type":"commonjs"}`, `exports.v4` tanımlı, `engines`/bağımlılık yok, `sideEffects:false`; yama (`RangeError`) `dist/cjs/v35.js` ve `v6.js`'te mevcut. → exceljs'in `require('uuid')` + `{v4}` kullanımı çalışır; `v4()` imzası aynı.
  uuid 12.0.1 / 13.0.2 / 14.0.3 YALNIZ ESM (`"type":"module"`, `exports` içinde `require` koşulu yok) → `require()` ancak Node ≥ 22.12 `require(esm)` ile; kaçınılmalı. Topluluk (exceljs#3041): `overrides.exceljs.uuid` `^14.0.0` ile bir kullanıcı "build issue" bildirdi (ekran görüntüsü okunamadı), `>=11.1.1` ile (14'e çözülür) çalışan da var.
  **Önerilen biçim (öneri; karar kullanıcıda, kural: yeni bağımlılık/override önce konuşulur):** `"overrides": { "exceljs": { "uuid": "^11.1.1" } }` (kapsamı yalnız exceljs). Alternatif: override'sız kabul + gerekçe belgesi (audit'te 1 orta kalır).
- `npm audit`'in önerdiği "fix" `{"name":"exceljs","version":"3.4.0","isSemVerMajor":true}` bir SÜRÜM DÜŞÜRMEDİR (2019 sürümü, API farklı) → `npm audit fix --force` KULLANILMAMALI.

### 10.2 exceljs bakımı / çatallar

- npm: `latest 4.4.0` (2023-10-19); etiket `prerelease` = `4.4.1-prerelease.0` (2024-12-20; `uuid ^8.3.0` hâlâ, `unzipper ^0.11.2`). GitHub `exceljs/exceljs`: arşivlenmemiş; `master` son commit **2024-01-12**; `pushed_at` 2025-01-21; açık issue **824**; son release v4.4.0. Tag `v4.4.1` var ama commit olarak çözülemiyor.
- uuid ile ilgili upstream: issue #3041 ("[BUG] Security Vulnerability in uuid transitive dependency in exceljs latest version 4.4.0", AÇIK, 7 yorum), PR #3085 (AÇIK), #3055 (AÇIK), #3073 (kapatıldı, birleşmedi) — bakımcı yanıtı yok.
- Çatal örnekleri (npm search `exceljs`): `exceljs-community` 5.2.1 (2026-10-19, bakımcı `xcybplx`, depo 2026-08-09'da oluşturuldu), `exceljs-hardened` 5.1.0 (2026-10-16, `mateocallec`, "Unofficial security-hardened fork"), `@protobi/exceljs` 4.4.0-protobi.10 (`uuid ^9.0.1`, hâlâ etkilenen aralık),
  `@mui/x-internal-exceljs-fork` 5.0.0 ("internal"), `@nbelyh/exceljs` vb. Hepsi tek bakımcılı ve yeni; **güvenilirlik doğrulanmadı** → supply-chain kararı, bu görevde önerilmez (yeni bağımlılık kuralı).

### 10.3 Geçişli güncellemeler (undici / source-map-js / brace-expansion)

| Paket | Kilit | Zorlayan üst paket / aralık | `npm install <hedef>` yeterli mi? | Gereken |
|---|---|---|---|---|
| undici | 8.9.0 (advisory 8.0.0–8.12.1; düzeltme **8.12.2**, 8.12.3 latest 2026-10-19) | `jsdom@30.0.0`: `^8.7.0` → `jsdom@30.1.3`: `^8.12.1` | **Evet** (jsdom 30.1.3 ile 8.9.0 aralığı sağlamaz → en yüksek uyan = 8.12.3; simülasyon `lock-delta.cjs`). Not: aralığın tabanı 8.12.1 hâlâ 3 advisory'ye açık, çözüm 8.12.3'e dayanır → `npm ls undici` ≥ 8.12.2 doğrulanmalı. jsdom yükseltilmezse `npm update undici` (jsdom 30.0.0 `^8.7.0` 8.12.3'ü kapsar) | `undici` yalnız `jsdom`'a bağlı (devDependency). jsdom 30.1.x + Vitest 4 uyumsuzluğu (Blob) Grup B'nin konusu |
| source-map-js | 1.2.1 (advisory 1.0.0–1.2.1; düzeltme **1.2.2**, 2026-09-30) | css-tree@3.2.1 (latest) `^1.2.1`; @tailwindcss/node@4.3.3 (latest) `^1.2.1`; postcss@8.5.23 `^1.2.1`; **postcss ≥ 8.5.29 `^1.2.2`**; vite@8.3.5 `postcss ^8.5.30` | **Vite 8.3.5 ile evet** (postcss 8.5.23 → 8.5.32 zorunlu → source-map-js 1.2.2 zorunlu; üç tüketici tek hoist edilmiş kopyayı paylaşır). Hiçbir css-tree sürümü ≥ 1.2.2 İSTEMEZ (3.2.1 son) | Vite yükseltilmezse `npm update source-map-js` |
| brace-expansion | 5.0.9; 1.1.18 ×3; 2.1.4 | minimatch 10.2.6 `^5.0.8`, 3.1.5 `^1.1.7`, 5.1.9 `^2.0.1` (aralıklar düzeltilmiş sürümleri KAPSAR) | **Hayır** (kilit tazelemez, hiçbir üst paket yükseltmesi zorlamaz; typescript-eslint/eslint yükseltmesi de değil) | `npm update brace-expansion` (5 girdiyi 5.0.12 / 1.1.21 / 2.1.7'ye çeker, `package.json` değişmez) |

Sonrası beklenen `npm audit`: yukarıdakiler + vite ≥ 8.1.6 (hedef 8.3.5), zod ≥ 4.6.6, vitest ≥ 4.1.12 / @vitest/mocker ≥ 4.1.12 (diğer gruplar) uygulanınca **yalnız `uuid` / `exceljs` kalır** (override yoksa). Doğrulama komutu: `npm audit --json` + `npm ls undici source-map-js brace-expansion uuid`.

---------------------------------------------------------------------------------------------------

## 11. Önerilen sıra, komutlar, kabul kapıları (BEN KOŞMADIM; Opus/Fable içindir)

Genel: her adım kendi commit'iyle (`chore(deps): …`, Türkçe gövde), `npm` komutları `apps/web` içinde. Kilit, CI'ın kullanacağı npm ile (11.19.x) üretilmesi tercih edilir: `npx -y npm@11.19.1 install …` (yerel npm 11.16.0 → #10043/#9846 etkilenen aralıkta).

**H1 — ESLint + typescript-eslint (+ transitif audit):**
1. (İsteğe bağlı kanıt) Önce: `npx eslint --print-config src/lib/excel.ts > $SCRATCH/cfg-onceki.json`.
2. `package.json`: `"eslint": "^10.13.0"`, `"typescript-eslint": "^8.72.1"` (`@eslint/js` ve `eslint-plugin-react-hooks` DEĞİŞMEZ).
3. `npm update brace-expansion` (+ Vite/jsdom yükseltmeleri aynı kilit yenilemesinde geliyorsa `npm ls source-map-js undici`).
4. Kapılar: `npm run lint` = 0 hata; `npm run typecheck` = 0; (isteğe bağlı) `--print-config` çıktısı yeniden alınıp `rules` karşılaştırılır (beklenen: fark yok); `npm ls eslint typescript-eslint` tek sürüm.
5. İsteğe bağlı ayrı chore: `eslint.config.js` → `import { defineConfig } from 'eslint/config'; export default defineConfig(…)` (yalnız `tseslint.config(` yerine `defineConfig(`; `import tseslint` kalır çünkü `tseslint.configs.recommended` hâlâ gerekli).

**H2 — Playwright:**
1. `package.json`: `"@playwright/test": "^1.64.1"` (≥ 1.64.1).
2. `cd apps/web && npx playwright install chromium`.
3. Kapılar: `npm run typecheck` (e2e tipleri), `npm run build` (bayraklı: `VITE_GOOGLE_GIRIS=1`, yerel `.env`) → `db reset` → `test db` → `npm run test:e2e` (beklenen 74 test / 36 spec yeşil), `npm run ui:tara` (98 sayfa × 4 genişlik × 2 tema, taşma 0).
4. Kilit: `playwright/node_modules/fsevents` girdisi kalkmış olmalı.

**H3 — CI Node 24 (SON commit, yalnız GitHub'da doğrulanır):**
1. Üç dosyada `node-version: 22` → `24` (`saas-ci.yml`, `saas-e2e.yml`, `saas-deploy.yml`); `check-latest: true` isteğe bağlı (güvenlik yaması hemen gelsin diye).
2. Ön doğrulama: yeni kilit için `npx -y npm@10.9.9 ci --dry-run --ignore-scripts` VE `npx -y npm@11.19.1 ci --dry-run --ignore-scripts` (iki sonuç da "Missing: … from lock file" içermemeli).
3. `teknik-mimari.md` §12 "tek Node sürümü" notu ve Aşama kayıt satırı (yalnız aşama kapanışında).
4. Doğrulama: `dev` push'unda CI (geçmiş koşular ≈ 24–32 dk, hafıza kayıtları: PR #141 23 dk 46 s, G109 31 dk 53 s) + otomatik tetiklenen `saas-e2e` (≈ 8 dk); vitest süresi Node 22 koşusuyla karşılaştırılır (saas-ci.yml yorumu: 9 317 test ≈ 1 509 sn; tavan 45 dk).

**H4 — Kullanıcı kararı gerektirenler:** (a) netlify pini (§9); (b) uuid override ya da kabul (§10.1); (c) `ubuntu-24.04` sabitleme / 26.04 denemesi (§7.5); (d) Playwright browser cache anahtarı iyileştirmesi (§6.3); (e) Node 26'ya geçiş (§7.6).

---------------------------------------------------------------------------------------------------

## 12. Açık sorular / doğrulanamayanlar

1. `npm run lint` gerçek çıktısı (yasak) — statik taramalar 0 aday verdi ama kesin değil.
2. Chromium 156'nın e2e (74 test) ve `ui:tara` üzerindeki etkisi.
3. npm 11.19.1 ile mevcut/yeni kilidin `npm ci` doğrulaması (`#10043`/`#9846` durumları) — `npm ci --dry-run` yasaktı.
4. Vitest'in jsdom ortamında exceljs için Node girişini (`excel.js`) mi yüklediği (uuid override'ın test yolunda etkisi).
5. `file-entry-cache@11.1.6`'nın neden yayından kaldırıldığı.
6. 8.72.0 "Program range" değişikliğinin eslint-plugin-react-hooks / direktif işleme üzerindeki etkisi.
7. Node 22 → 24 geçişinin vitest süresine (CI'da ≈ 1 509 sn civarı, bkz. `saas-ci.yml` yorumu) etkisi — yalnız gerçek CI koşusu ölçer.
8. Supabase CLI 2.116.0 ↔ Docker 29.4.2 (Ubuntu 26.04) uyumu.
9. `npx -y netlify@27.14.3 deploy …` komut biçiminin Netlify tarafında davranışı (yerelde denenmedi).
10. TS 7 / typescript-eslint yol haritası (Sonnet-A notu).

---------------------------------------------------------------------------------------------------

## 13. Kaynaklar (birincil)

- ESLint: https://github.com/eslint/eslint/releases/tag/v10.8.1 · …/v10.9.0 · …/v10.9.1 · …/v10.10.0 · …/v10.11.0 · …/v10.12.0 · …/v10.13.0 · https://github.com/eslint/eslint/commit/bb47dc6da (file-entry-cache v11) · `npm view eslint@10.13.0 dependencies`
- typescript-eslint: https://github.com/typescript-eslint/typescript-eslint/releases/tag/v8.66.0 … /v8.72.1 · https://typescript-eslint.io/packages/typescript-eslint/#config-deprecated · https://github.com/typescript-eslint/typescript-eslint/pull/12892 · /pull/12977 · /pull/12989 · https://github.com/typescript-eslint/typescript-eslint/issues/10940
- Playwright: https://playwright.dev/docs/release-notes · https://github.com/microsoft/playwright/releases/tag/v1.64.1 · https://github.com/microsoft/playwright/blob/v1.64.1/docs/src/intro-js.md (System requirements)
- Node: https://nodejs.org/dist/index.json · https://github.com/nodejs/Release/blob/main/schedule.json · https://nodejs.org/en/about/previous-releases
- npm CLI: https://github.com/npm/cli/releases/tag/v11.0.0 · …/v12.0.0 · https://github.com/npm/cli/issues/10043 · /issues/9846 · /pull/10115 · /pull/9083 · https://github.com/npm/cli/blob/v11.19.1/lib/commands/ci.js · …/workspaces/config/lib/definitions/definitions.js
- Actions: https://github.com/actions/checkout/releases/tag/v7.0.1 · https://github.com/actions/setup-node/releases/tag/v7.1.0 · https://github.com/actions/setup-node/blob/v7.1.0/README.md · /docs/advanced-usage.md#check-latest-version · https://github.com/actions/cache/releases/tag/v6.1.0 · https://github.com/actions/upload-artifact/releases/tag/v7.0.2 · https://github.com/denoland/setup-deno/releases/tag/v2.0.5
- Runner imajları: https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md · …/Ubuntu2604-Readme.md · https://github.com/actions/runner-images/issues/14748
- netlify: https://github.com/netlify/cli/blob/main/.github/test-matrix.yml · https://www.npmjs.com/package/netlify · https://registry.npmjs.org/netlify
- Güvenlik: https://github.com/advisories/GHSA-w5hq-g745-h8pq · /GHSA-q2hr-2g5m-vwhr · /GHSA-qhr7-859c-m2p7 · /GHSA-6j4f-fj2g-mc7p · /GHSA-68fv-2mgg-jv7q · /GHSA-xjj6-f33q-929c (undici)
- exceljs: https://github.com/exceljs/exceljs/issues/3041 · https://registry.npmjs.org/exceljs
- Registry meta: https://registry.npmjs.org/<paket>/<sürüm> (engines, dependencies, peerDependencies) — `npm view` ile okundu.
