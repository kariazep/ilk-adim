# G117 — G116 açık kalemleri: giriş yükü parçalama, `vite.config.ts` tip denetimi, pin devirleri, exceljs ve TypeScript 7 değerlendirmesi, soğuma turu — Tasarım

> Tarih: 2026-10-29 · Yazan: Fable 5.1 · Durum: **ONAYLANDI 2026-10-29** — kullanıcı birebir "Hepsi önerilen" → K-G117-1…8 hepsi (a) · Kaynak: G116 kapanış raporu
> `docs/audit/116-bagimlilik-yukseltme.md` §10 "Açık kalemler" + kullanıcı talebi 2026-10-29 birebir: "Açık
> kalemlerdeki vite.config.ts tsconfig kapsamı, giriş parçası bölünmesi için advancedChunks ayarı, restore.md
> pinleri, §12.1 düzeltmesi, exceljs zinciri değerlendirmesi, soğuma kuralıyla bekletilen paketlere dair işleri
> halledelim". Bu belge tarihli belgedir (G107: satır numarası ölçülmez). Plan:
> `docs/superpowers/plans/2026-10-29-g117-acik-kalemler.md`.

## 1. Amaç ve kapsam

Altı kalem, tek görev numarası (G117). Kod işi iki koşuda dağıtılır (Koşu 1 bugün, Koşu 2 soğuma tarihinde);
iki kalem (exceljs, TypeScript 7) **karar + belge** ile kapanır, kod değişmez.

| # | Kalem | Sonuç türü |
|---|---|---|
| 1 | Giriş parçası bölünmesi (react-router 8.5'in 28 küçük ön yüklenen parçası) | kod: `apps/web/vite.config.ts` |
| 2 | `vite.config.ts` tsconfig kapsamı dışında (K9 bulgusu: `sentryVitePlugin` seçenekleri tip-denetlenmiyor) | kod: `tsconfig.node.json` + `@types/node` + `typecheck` betiği + bekçi |
| 3 | `docs/runbooks/restore.md` pinsiz Supabase CLI tarifleri | belge |
| 4 | teknik-mimari §12.1 bayat `upload-artifact@v4` + toolcache notu | belge |
| 5 | exceljs zinciri (kurulum uyarıları, bakımsız üst kaynak) | karar + belge |
| 6 | Soğuma kuralıyla bekletilen paketler + TypeScript 7 | karar + Koşu 2 kartı |

**Kapsam dışı (bu G'de yapılmaz):** exceljs'in değiştirilmesi (ayrı proje, §2.4), TypeScript 7 geçişi (§2.5),
react grubu dışında parçalama ayarı denemeleri, bütçe modelinin yeniden tasarımı, `build` betiğinin değişmesi,
`e2e/node-globals.d.ts` shim'inin kaldırılması.

## 2. Araştırma bulguları (ölçüm günü 2026-10-29; depo HEAD `789b8df1`)

### 2.1 Giriş yükü parçalama deneyi

Ortam: yalıtık kopya (scratchpad `g116-k10-olcum`, yalnız `git ls-files` ile izlenen dosyalardan eşitlendi;
React 19.3.1 · react-router 8.5.1 · Vite 8.3.5 · Rolldown 1.2.15); ölçüm D-G116-1 DSN'li build + `check:bundle`.
Rolldown'da seçenek adı **`output.codeSplitting`** (`advancedChunks` eski ad, `AdvancedChunksOptions` tip takma
adı `@deprecated`); Vite 8'de `build.rolldownOptions.output.codeSplitting` olarak geçer (`rollupOptions`
`@deprecated`).

| Varyant | `codeSplitting` | İlk yükleme (gzip) | modulepreload | İlk yükleme parça | Tüm JS parça | Tüm JS gzip |
|---|---|---|---|---|---|---|
| taban | — | **281,81 KB** | 50 | 51 | 424 | 1 610 KB |
| V1 | `{ minSize: 20_000 }` | 281,81 | 50 | 51 | 424 | 1 610 |
| **V2 / V3** | `{ groups: [{ name: 'react', test: /node_modules[\\/](react\|react-dom\|scheduler\|react-router\|@remix-run)[\\/]/ }] }` (V2 ayrıca `minSize: 20_000`) | **272,52 KB** | **19** | **20** | 393 | **1 588 KB** |
| V4 / V5 | `{ minSize: 10_000 }` / `{ minSize: 30_000 }` | 281,81 | 50 | 51 | 424 | 1 610 |
| V6 | V2 + `{ name: 'ortak', minShareCount: 3, minSize: 20_000 }` | 505,30 | 3 | 4 | 171 | 1 480 |
| V7 | V2 + `experimentalInlineCommonChunks: { maxSize: 2_000 }` | 278,41 | 20 | 21 | 266 | 1 796 |
| V8 | V2 + `strictExecutionOrder: true` | 287,03 | 47 | 48 | 424 | 1 689 |

- `minSize` tek başına **etkisiz** (grup tanımı yokken uygulanmıyor). Tek `react` grubu yeter; `minSize` ve
  `priority` sonucu değiştirmez → en küçük ayar V3.
- V3'te `react-[hash].js` 96,96 KB (react + react-dom + scheduler + react-router + `@remix-run/route-pattern`),
  giriş parçası 102,12 → 71,79 KB; eski `hooks-` / `components-` (react-router), `zod-`, `toast-`, ikon
  parçaları ayrı dosya olmaktan çıktı. Taban dist'inde `react-` ile başlayan iki parça vardı (`react-*.js` 2,94 KB
  ve `react-dom-*.js`); V3'te tek `react-*.js`.
- **Kapanış doğrulaması:** giriş parçasından statik import kapanışı (dinamik `import()` hariç) index.html'deki
  giriş + modulepreload kümesiyle her iki build'de birebir (taban 51 dosya / 281,81 KB, V3 20 dosya / 272,52 KB;
  azami derinlik 2) → `check:bundle` eksik saymıyor, azalma gerçek.
- V6 (`minShareCount`) paylaşılan her şeyi ilk yüklemeye çekti (505 KB) — ret. V7 kopyalama yaptı (tüm JS +186 KB)
  — ret. V8 (`strictExecutionOrder`) ilk yüklemeyi büyüttü — ret.
- Risk notu (Rolldown belgesi): elle gruplama yan etkili modüllerin çalışma sırasını değiştirebilir. Bu projede
  gruba yalnız React çekirdeği + yönlendirici giriyor (hepsi zaten ilk yüklemede); kapılar tam e2e (74 / 36),
  `ui:tara` (98 sayfa × 4 genişlik × 2 tema), soğuk açılış sondası ve canlı duman.
- Bütçe: 296 KB (K-G116-1 revizyonu) değişmez varsayılır; V3 ile canlı tahmini ≈ 278,5 KB, pay ≈ 17,5 KB.
  Formül `N = ceil(DSN'li + 6) + 8` yeniden uygulansaydı 287 verirdi (K-G117-1 b).

### 2.2 `vite.config.ts` tip denetimi

- Bugün `apps/web/tsconfig.json` `include: ["src", "tests", "e2e", "../../packages/shared/src"]` — `vite.config.ts`
  hiçbir `tsc` programında değil; `vite build` yapılandırmayı esbuild/oxc ile tip denetimsiz yükler (K9 bulgusu).
- Deney (kopyada): `tsconfig.node.json` = `extends ./tsconfig.json` + `compilerOptions.types ["node"]`,
  `lib ["ES2022"]`, `noEmit true` + `include ["vite.config.ts"]`. `@types/node` yokken TS2688; `@types/node@24.19.2`
  ile **0 hata, 487 dosya, 1 sn**; kasıtlı bilinmeyen seçenek (`olmayanSecenek: true` → `sentryVitePlugin`) **TS2353**
  ile yakalandı. Ana program (`npx tsc --noEmit`) `@types/node` kuruluyken de 0 hata ve `--listFilesOnly`
  çıktısında **0 `@types/node` dosyası** (`types: ["vite/client"]` sızdırmıyor; `e2e/node-globals.d.ts` shim'i
  aynen çalışır).
- `@types/node` 24.19.2: yayın 2026-10-09 (20 gün), 24.19 hattı ilk yayın 2026-09-25 → soğuma kuralına uygun;
  tek bağımlılığı `undici-types >=7.24.0 <7.24.7`. CI Node 24 (K12) ile aynı majör; yerel Node 24.18.0.
- Reddedilen seçenek: shim'i genişletmek (`ImportMeta.dirname`, `node:path` tam yüzeyi, `process` tipleri) —
  shim'in gerekçesi "paketin devasa yüzeyi ithal edilmez"di; ayrı tsconfig bu gerekçeyi korur (ana programa
  sızmaz) ve eklentinin kendi tiplerini de denetler.
- Depoda `@types/node` anan 13 yorum / 10 dosya ("bu depoda YOK", "devDependency DEĞİL", "node_modules'ta yok")
  → ifadeleri yanlışlanır; "ana programın `types` listesinde değil" biçimine çekilir (plan Görev 3).

### 2.3 Belge devirleri

- `docs/runbooks/restore.md` Adım 3: **11 tarif satırı** pinsiz (`supabase link` 1, `supabase functions deploy` 1,
  `supabase secrets set …` 9) → `npx -y supabase@2.122.0 …` (CLAUDE.md pini). Diğer anmalar (teknik-mimari,
  CLAUDE.md, `emails/README.md`, `legal/incident.md`) düz yazı, tarif değil — dokunulmaz.
- teknik-mimari §12.1: `actions/upload-artifact@v4` bayat (üç workflow `@v7`); §19 2026-09-05 satırındaki `v4`
  tarihli kayıt, kalır. §12.1 Node cümlesi "runner toolcache 24.21.0" kart günü değeri; push 3 koşusu 24.22.1 /
  npm 11.19.1 ile koştu — cümleye eklenir.

### 2.4 exceljs zinciri

- Kullanım: 5 web dosyası / 872 satır (`lib/excel.ts`, `features/data-export/uret.ts`, `children/import/{sablon,ayristir}.ts`,
  `staff-members/import/sablon.ts`), yalnız dinamik `import('exceljs')`; 43 test dosyası dolaylı bağlı. **Ek (2026-10-29,
  Koşu 1 sonrası):** Edge Function `supabase/functions/platform-admin/export-xlsx.ts` de (G87-D platform dışa aktarımı)
  `npm:exceljs@4.4.0`'ı tembel `import()` ile kullanır — altıncı kullanım yeri; Deno tarafında ayrı sürüm pini, karar
  değişmez (değiştirme projesi EF'yi de kapsar). Kullanılan
  yüzey: `addWorksheet`, `addRow`, `views` (`ySplit` dondurma), `getColumn` genişlik, `numFmt` ×11, `font.bold`,
  `richText` ve formül `result` okuma, `hyperlink`, `csv.writeBuffer` ×6, `xlsx.load` / `xlsx.writeBuffer`.
- Tembel parça `exceljs.min-*.js` **254,69 KB gzip**, yalnız içe / dışa aktarma anında iner (ilk yüklemede yok).
- Üst kaynak: son sürüm 4.4.0 (2023-10), bakım etkin değil (açık 641 issue / 135 PR — Snyk). Çatallar
  (`@protobi/exceljs` 4.4.0-protobi.9 Şubat 2026, `@ayocore/exceljs` 5.0.2) tedarik zinciri riski taşır.
  Alternatifler (`write-excel-file` + `read-excel-file`, SheetJS) özellik paritesi (dondurma, numFmt, zengin
  metin / formül okuma, CSV) ölçülmeden seçilemez.
- Uyarılar yalnız kurulum anında (`npm ci`): `uuid@8.3.2`, `glob@7.2.3` ×3, `fstream@1.0.12`, `rimraf@2.7.1`,
  `lodash.isequal@4.5.0` — archiver / unzipper / fast-csv zinciri. `npm audit`: yalnız uuid (orta, K-G116-11 kabul).
- Sonuç: **şimdi koru ve belgele**; değiştirme ayrı bir G (spec: parite matrisi, bundle ölçümü, 11 ekran + 2 taşıma
  dışa aktarımı, içe aktarma şablonları, 43 test).

### 2.5 TypeScript 7

- 7.0.2 yayın 2026-07-08 (soğuma tamam). Native (Go) `tsc`, 7.0'da **programatik API yok** (7.1 vadediyor);
  `typescript@7` platform ikilileri `optionalDependencies` ile gelir.
- `typescript-eslint` 8.72.1 (en yeni) peer `typescript >=4.8.4 <6.1.0`; `SUPPORTED_TYPESCRIPT_VERSIONS` aynı → TS 7
  **engelli**. TS ekibinin tarifi: `typescript` → `npm:@typescript/typescript6` (yalnız 6.0.0–6.0.2 yayımlı; depo
  6.0.3'te) + `@typescript/native` → `npm:typescript@^7` (iki takma adlı paket; `tsc6` / `tsc` ikilileri).
- Kazanç: yerel `tsc --noEmit` 18 sn → ≈ 2 sn; CI'da typecheck 38 sn + build'in tsc'si 38 sn ≈ 1 dk / koşu.
  Maliyet: iki takma adlı paket, lint'in TS'i 6.0.2'ye iner, iki derleyici arasında olası fark.
- Sonuç: **ertele**; yeniden değerlendirme koşulu: typescript-eslint'in TS 7 desteğini yayımlaması.

### 2.6 Soğuma durumu (`npm outdated` yalnız şu 7 satırı veriyor; tarihler npm kayıt zamanı)

| Paket | Kurulu | En yeni | Hat ilk yayın | Soğumuş olacağı gün |
|---|---|---|---|---|
| `@hookform/resolvers` | 6.0.1 | 6.0.2 (yama) | 6.0 hattı 2026-10-19 | **bugün serbest** (hat ≥ 7 g) |
| `react-hook-form` | ~7.90.0 | 7.91.0 | 2026-10-23 | 2026-10-30 |
| `@sentry/react` + `@sentry/vite-plugin` | ~11.8.0 | 11.10.0 (11.9.0 2026-10-23) | 11.10 hattı 2026-10-28 | 11.9 → 10-30 · 11.10 → **11-04** |
| `@tanstack/react-query` | ~5.104.5 | 5.105.0 | 2026-10-26 | 2026-11-02 |
| `lucide-react` | ~1.61.0 | 1.64.0 (1.62 / 1.63) | 1.64 hattı 2026-10-29 | 1.62 → 11-03 · 1.63 → 11-04 · 1.64 → **11-05** |
| `netlify` (saas-deploy.yml) | 27.14.3 | 27.15.0 | 2026-10-27 | 2026-11-03 |
| `typescript` | ^6.0.3 | 7.0.2 | 2026-07-08 | soğumuş; typescript-eslint engeli (§2.5) |

**Yeniden ölçüm 2026-10-30** (kullanıcı "soğuma turuna başlayalım" dedi; AskUserQuestion → "Bekle: tek koşu 5 Kasım+", K-G117-7 (a)
teyit): bugün soğumuş olanlar yalnız `react-hook-form` 7.91, `@hookform/resolvers` 6.0.2 ve Sentry 11.9; yeni hatlar `netlify`
27.16.0 (10-29 → 11-05) ve `lucide-react` 1.65.0 (10-30 → 11-06). 5 Kasım hedefi: netlify 27.16.0, lucide ~1.64.0 (1.65 için 6 Kasım).

Tek koşu **2026-11-05 veya sonrası** hepsini kapsar (o gün yeniden ölçülür; yeni genç hat çıkmışsa tilde ile en
yeni soğumuş hat).

## 3. Kararlar (ONAYLANDI 2026-10-29 — "Hepsi önerilen": her satırda önerilen (a) seçeneği)

| Karar | Seçenekler | Öneri |
|---|---|---|
| **K-G117-1** giriş yükü parçalama | (a) tek `react` grubu (`codeSplitting.groups`, §2.1 V3) uygulanır, bütçe 296 KB kalır · (b) uygulanır ve bütçe formülle 287 KB'ye çekilir · (c) uygulanmaz | **(a)** — ölçülen kazanç 9,29 KB + 31 daha az istek; bütçe kararı bir gün önce verildi, pay yeterli |
| **K-G117-2** `vite.config.ts` tip denetimi | (a) `@types/node ^24.19.2` devDependency + `tsconfig.node.json` + `typecheck` betiğine ikinci `tsc` + kapsam bekçisi (yeni paket onayı) · (b) shim genişletme · (c) bırak | **(a)** — 1 sn maliyet, K9 bulgusu kapanır, ana programa sızmadığı ölçüldü |
| **K-G117-3** restore.md pinleri | (a) 11 tarif `npx -y supabase@2.122.0 …` · (b) bırak | **(a)** |
| **K-G117-4** §12.1 düzeltmesi | (a) `upload-artifact@v7` + "push 3 koşusunda 24.22.1 / npm 11.19.1" eki · (b) bırak | **(a)** |
| **K-G117-5** exceljs | (a) koru + belgele (teknik-mimari §16 bağımlılık notu + §19) · (b) çatala geç · (c) değiştirme projesi (ayrı G, spec) | **(a)**; (c) istenirse ayrı G açılır |
| **K-G117-6** TypeScript 7 | (a) ertele; koşul: typescript-eslint TS 7 desteği · (b) takma ad çifti ile şimdi | **(a)** |
| **K-G117-7** soğuma turu | (a) tek koşu 2026-11-05+ ("soğuma turunu başlat" deyince; resolvers 6.0.2 de o koşuda) · (b) iki koşu (10-30 + 11-05) · (c) kuralı delerek bugün | **(a)** — teyit 2026-10-30 (kullanıcı erken "başlayalım" deyince AskUserQuestion "Bekle: tek koşu 5 Kasım+") |
| **K-G117-8** push | (a) Koşu 1 kapanışında push 4, Koşu 2 kapanışında push 5 (`dev`; CI `check:bundle` 272,52'yi doğrular) · (b) yayın PR'ına kadar push yok | **(a)** |
| **K-G117-9** `tests/https-guard.test.ts` bayat yorumu (Koşu 1 Fable bulgusu 4; "Node tip paketi bu depoda YOK") | (a) Koşu 2 kartına tek satırlık yorum düzeltmesi («`@types/node` ana programın `types` listesinde değil — yalnız `tsconfig.node.json` programında, G117»), kod değişmez · (b) kalsın | **(a)** — ONAYLANDI 2026-10-30 (AskUserQuestion "Evet, Koşu 2 kartına ekle") |

## 4. Tasarım

### 4.1 Görev 2 — `apps/web/vite.config.ts` (K-G117-1)

`build` bloğuna, `sourcemap` satırının altına:

```ts
    // G117 (2026-10-29) — giriş yükü parçalama kuralı (teknik-mimari §10.4b): react-router 8.5 giriş
    // parçasını 28 küçük ön yüklenen parçaya bölüyordu (G116 K10: ≈ 9,6 KB salt parçalanma). React çekirdeği +
    // yönlendirici tek `react-[hash].js` parçasında: DSN'li ilk yükleme 281,81 → 272,52 KB, modulepreload
    // 50 → 19, tüm JS gzip 1 610 → 1 588 KB (yalıtık kopya ölçümü). `minSize` tek başına etkisiz; `minShareCount`,
    // `experimentalInlineCommonChunks` ve `strictExecutionOrder` varyantları ölçümde kötüleşti. Yeniden
    // değerlendirme: Vite / Rolldown majör geçişi. Yalnız üretim build'i (vitest ve dev sunucusu okumaz).
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|@remix-run)[\\/]/,
            },
          ],
        },
      },
    },
```

Başka dosya değişmez. Bütçe (`BUDGET_BYTES`) K-G117-1 (a) ile aynı kalır.

### 4.2 Görev 3 — tip denetimi (K-G117-2)

- `apps/web/package.json`: `devDependencies` içine alfabetik yerine `"@types/node": "^24.19.2"`
  (`@testing-library/user-event` ile `@types/react` arasına); `scripts.typecheck` =
  `tsc --noEmit && tsc -p tsconfig.node.json --noEmit`; `build` betiği değişmez (CI typecheck adımı kapsar).
- Yeni `apps/web/tsconfig.node.json`:

```json
{
  // G117 (2026-10-29) — vite.config.ts'nin tip denetimi (K9 bulgusu: sentryVitePlugin seçenekleri). Ana
  // tsconfig'in `types: ["vite/client"]` listesi Node tiplerini bilerek dışarıda tutar (e2e shim'i
  // e2e/node-globals.d.ts); @types/node YALNIZ bu programa girer. Bekçi: tests/types-node-kapsam-bekcisi.test.ts
  "extends": "./tsconfig.json",
  "compilerOptions": { "types": ["node"], "lib": ["ES2022"], "noEmit": true },
  "include": ["vite.config.ts"]
}
```

- Yeni bekçi `apps/web/tests/types-node-kapsam-bekcisi.test.ts` (node projesi, `?raw` ile dosya okur — depodaki
  bekçi kalıbı): (1) `tsconfig.json` `compilerOptions.types` tam olarak `["vite/client"]`; (2) `tsconfig.node.json`
  `include` tam olarak `["vite.config.ts"]`, `types` tam olarak `["node"]`, `extends` `./tsconfig.json`;
  (3) `package.json` devDependencies `@types/node` var ve `scripts.typecheck` ikinci `tsc -p tsconfig.node.json`
  çağrısını içerir; (4) öz-sınama: bellek içi bozulmuş varyantlar (types'a `node` eklenmiş; include'a `src`
  eklenmiş) aynı denetimden geçemez.
- 13 yorum / 10 dosyadaki "`@types/node` depoda yok / devDependency değil / node_modules'ta yok" ifadeleri →
  "`@types/node` yalnız `tsconfig.node.json` (vite.config.ts) programında; ana programın `types` listesinde değil
  (G117)". Ana programın Node tipi taşımadığını söyleyen cümleler (ör. "node:fs kullanılamaz", "`@types/node`
  yerine elle yazılmış dar shim") aynen kalır.

### 4.3 Görev 1 — belge devirleri (K-G117-3 / 4)

- `docs/runbooks/restore.md` Adım 3: 11 tarif satırı `npx -y supabase@2.122.0 <aynı argümanlar>`; Adım 3
  girişine tek cümle: "CLI sürümü CLAUDE.md'deki pinle aynıdır (bugün 2.122.0); pin değişince bu tarifler de
  güncellenir."
- teknik-mimari §12.1: `actions/upload-artifact@v4` → `@v7`; Node cümlesine "(push 3 koşusu 2026-10-28: toolcache
  24.22.1, npm 11.19.1 — imaj güncellendikçe değişir)".

### 4.4 Koşu 2 — soğuma turu (K-G117-7)

Tek kart, `bagimlilikKosusu: true`; kart koşu günü **yeniden ölçer** (`npm view <paket> time --json`): hedef
hattın ilk yayını ≥ 7 gün ise o hat, daha genç hat varsa tilde. Beklenen hedefler (2026-11-05 için):
`@sentry/react` + `@sentry/vite-plugin` `~11.10.0` · `@tanstack/react-query` `~5.105.0` · `lucide-react` `~1.64.0`
(ikon çizim farkları görselle kullanıcıya — K-G116-9 kuralı) · `react-hook-form` `~7.91.0` · `@hookform/resolvers`
`npm update @hookform/resolvers` (6.0.2, `^6.0.1` içinde) · `netlify@27.15.0` (`saas-deploy.yml`) · argümansız
`npm update` ile geçişli yenilemeler · `npm audit` ≤ 2 orta. Kapılar G116 K-kartlarıyla aynı (BKP 1–11 + Fable
kapıları).

### 4.5 Fable belge işleri

§10.4b revizyon paragrafı (2026-10-29: react grubu, ölçüm, bütçe kararı), §16 exceljs notu, §12.1 (Görev 1'de
Sonnet), §19 satırları (K-G117 kararları; koşu kapanışları), kapanış raporu `docs/audit/117-g116-acik-kalemler.md`,
hafıza.

## 5. Riskler ve geri alma

| Risk | Önlem | Geri alma |
|---|---|---|
| Gruplama yan etki sırasını değiştirir (Rolldown uyarısı) | tam e2e 74 / 36 · `ui:tara` 98 × 4 × 2 + 320 · soğuk açılış sondası · push sonrası CI · canlı duman | Görev 2 commit'i `git revert` (tek dosya) |
| `@types/node` ana programa sızar (`setTimeout` tipi vb.) | `--listFilesOnly` 0 ölçümü + kalıcı bekçi | Görev 3 commit'i revert |
| CRLF bozulması (`package.json`, `vite.config.ts`, `tsconfig.json`, `restore.md` çalışma kopyası CRLF) | BKP 2 `git ls-files --eol` + `git diff --stat` satır sayısı | — |
| Lock kirlenmesi | argümansız `npm install`; numstat tavanı; `npm ls`; CI npm 11.19.1 paritesi | lock revert |
| Soğuma turunda lucide çizim farkı | görseller kullanıcıya; itiraz → tek commit geri alma | revert |

## 6. Kabul kapıları (Fable, her koşu sonunda)

`VITE_GOOGLE_GIRIS=1 npm run build` + `check:bundle` + `check:headers` · `npm run lint` · `npm run typecheck` ·
tam vitest (tek başına) · `db reset` → `test db` (yalnız gerekirse; DB değişmiyor) → tam e2e 74 / 36 ·
`ui:tara` açık + koyu (375 / 768 / 1280) + 320 · soğuk açılış sondası (3 rol) · commit · push (K-G117-8) · CI
`check:bundle` değeri yerelle birebir.
