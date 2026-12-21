# G116 ön araştırma — D grubu: Form katmanı (`@hookform/resolvers` 6, `react-hook-form` 7.91, `zod` 4.6)

Tarih: 2026-10-27 · Araştıran: Sonnet-B (yalnız okuma; kurulum / build / test / tsc YOK) · Depo HEAD `114e2efa`
Paket kökü: `E:/Proje/Kayıt/apps/web` (lockfile `apps/web/package-lock.json`)

> Bu dosya ayrıntılı nottur. Orkestratöre dönen şemalı özet bunun kısaltmasıdır.
> Sürüme özgü her iddia aşağıda birincil kaynak URL'siyle verilir; ulaşılamayan / ölçülemeyen yerde "doğrulanamadı" yazılıdır.

---------------------------------------------------------------------------------------------------

## 0. Karar özeti

| Paket | Mevcut | Hedef | Risk | Kısa not |
|---|---|---|---|---|
| `@hookform/resolvers` | 5.5.7 | **6.0.1** | **düşük** | Majör artış yalnız `effect-ts` çözümleyicisini bozar. zod çözümleyicisi 6.0.1'de **5.9.2 ile bayt-bayt aynı**; tip bildirimi 5.5.7'den beri aynı. 6.0.1 **bugün** (2026-10-27 07:54 UTC) çıktı. Yedek: 5.9.2. |
| `react-hook-form` | 7.83.0 | **7.91.0** | **orta** | "Breaking" yok; ama `useFieldArray` / `reset` / `values` / `useWatch` alanlarında çok sayıda davranış düzeltmesi + `handleSubmit` tip genelleşmesi + **bilinen Controller performans regresyonu (#13944; düzeltme master'da, yayında DEĞİL)** + ilk yükleme ≈ +3 KB gzip. |
| `zod` | 4.4.3 | **4.6.7** | **orta (yüksek etki / ölçülebilir)** | `npm audit` "high" GHSA-mrhx-c7xc-m3w5 (<4.6.6) kapanır. 4.5 + 4.6 çizgisinde çok sayıda ⚠ davranış değişikliği (depoda gerçek etkisi: 3 alanda `.int()` mesajı), tip değişiklikleri (tsc ile doğrulanmalı), **bundle bütçesi (252,11 / 260 KB) için gerçek aşım riski**. 4.6.7 tedarik-zinciri olayı sonrası yayımlandı; içerik/provenance doğrulandı (bkz. §4.7). |

**Öneri: `ayri-kosu`** — tek koşuda üç paket DEĞİL:
1. **Koşu D-1: `zod` 4.6.7** (güvenlik + en büyük tip/davranış/bundle belirsizliği; hatayı yalıtır).
2. **Koşu D-2: `react-hook-form` 7.91.0 + `@hookform/resolvers` 6.0.1** (form katmanı; resolvers ile RHF arasında bağ yok ama ikisi aynı tüketici kümesini ve aynı kapıları paylaşır). RHF için 7.92.0 çıkmışsa (Controller regresyon düzeltmesi master'da) **onu hedefle**; çıkmadıysa 7.91.0 + tam vitest süre karşılaştırması.
3. Resolvers 6'yı ayrı koşuya bölmeye gerek YOK (çalışma zamanı etkisi ≈ sıfır); ama 6.0.1 temiz kurulumu ERESOLVE vermezse (aşağıda §2.5) — verirse 5.9.2'ye düş.

Kapı sırası ve komutlar §6'da.

---------------------------------------------------------------------------------------------------

## 1. Yöntem (neye dayanıyorum)

* **Registry meta verisi**: `npm view <paket>@<sürüm> …` (gitHead, peerDependencies, dist.attestations, time).
* **Tarball karşılaştırması** (yalnız scratchpad'e indirildi, depoya / node_modules'a dokunulmadı):
  `C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/acfe6497-e824-4e86-821d-92fbd5047bfa/scratchpad/g116-arastirma/pkgs/`
  — `resolvers-{5.5.7,5.9.2,6.0.0,6.0.1}`, `rhf-{7.83.0,7.91.0}`, `zod-{4.4.3,4.6.6,4.6.7}` (curl → `tar -xzf`). `diff` / `cmp`; `.d.ts` karşılaştırmalarında yorumlar ayıklanarak (`tools/dts-diff.mjs`) yalnız imza düzeyi farklar çıkarıldı.
* **GitHub API** (salt-okunur GET): sürüm notları AYNEN `web/rhf-releases.json`, `web/zod-releases.json`; GHSA `web/ghsa-zod.json`; sorunlar (`web/rhf-13944*.json`, `web/res-88*.json`). Yardımcı: `tools/print-releases.mjs`.
* **WebFetch**: resolvers sürüm sayfaları, zod PR #6426 / #6652 / #6475 / #6620, RHF PR #13628 / #13731 / #13945, GitHub topluluk tartışması #208477.
* **Boyut**: `https://bundlephobia.com/api/size?package=…` (ikincil ölçüm aracı, birincil kaynak DEĞİL) + node:zlib ile ham gzip (`tools/gzip-olc.mjs`).
* **Depo kullanımı**: grep + küçük node betikleri (`tools/sema-mesaj-tara.mjs`, `tools/form-test-esle.mjs`), hepsi salt-okunur.
* **YAPILMAYAN**: `npm install`, `tsc`, `vitest`, `vite build`. Bu yüzden **tip derleme uyumu (özellikle 66 `zodResolver` çağrısı + 31 `as Resolver<…>` cast'ı) ve bundle boyutu DOĞRULANAMADI**; yalnız bildirim (`.d.ts`) farkı ve kaynak farkı üzerinden akıl yürütüldü. Bunlar §6'da kapı olarak yazılı.

---------------------------------------------------------------------------------------------------

## 2. `@hookform/resolvers` 5.5.7 → 6.0.1

### 2.1 Yayın tarihleri (`npm view @hookform/resolvers time`)

5.5.7 → 2026-07-26 · 5.8.0 → 08-13 · 5.9.0 → 08-15 · 5.9.1 → 08-17 · **5.9.2 → 2026-10-17** · **6.0.0 → 2026-10-19** · **6.0.1 → 2026-10-27T07:54:32Z** (bugün). `latest` = 6.0.1.
Etiket / kaynak: `git+https://github.com/react-hook-form/resolvers.git`, gitHead 6.0.1 = `04303409ece5caf2842f51b8cb0865a10c497f12`, 6.0.0 = `a5ab30854eaedc6351ae7cbde76477aa757f1c1d`, 5.9.2 = `71e6052c4a9251ac9e830cdc2f727c9a07abcfa0`.

### 2.2 Sürüm notları (birincil kaynak)

* v6.0.0 — https://github.com/react-hook-form/resolvers/releases/tag/v6.0.0
  * Features: "effect-ts: support Effect v4 (#880) (a5ab308), closes #878"
  * BREAKING CHANGES (hepsi `effect-ts`):
    "effect-ts: the effect-ts resolver now requires `effect@^4.0.0`; Effect v3 is no longer supported." /
    "Schemas must be migrated to the Effect v4 Schema API …" /
    "Error `type` values follow Effect v4 issue tags …" /
    "Default error messages now come from Effect v4 …" /
    "chore(deps): sync bun.lock with ata-validator ^1.23.0"
  * **zod, react-hook-form, standard-schema, `mode` / `raw`, alt yol** hakkında kırıcı madde YOK.
* v6.0.1 — https://github.com/react-hook-form/resolvers/releases/tag/v6.0.1
  * Bug Fixes: "typeschema: drop @typeschema/main from peerDependencies (#883) (0430340), closes #753 #882"
  * Kırıcı madde yok.
* Ara sürümler (5.5.7'den sonra, aynı sayfa dizisi): v5.9.2 "ajv: preserve escaped field names in validation errors (#879)"; v5.9.1 "isNameInFieldArray fails to recognise bracket-notation array paths causing nested errors overwriting (#876) (f18ddfb)"; v5.9.0 "update joi to v18 (#873)"; v5.8.0 "support Vest 6".

### 2.3 Paketin gerçek içeriğiyle doğrulama (sürüm notuna güvenmeden)

`cmp` / `diff` sonuçları (`pkgs/resolvers-*`):

| Dosya | 5.9.2 vs 6.0.1 | 5.5.7 vs 6.0.1 |
|---|---|---|
| `zod/dist/zod.mjs`, `zod/dist/zod.js` (çalışma zamanı) | **ÖZDEŞ** | farklı (aşağıda) |
| `zod/dist/zod.d.ts` (tip) | **ÖZDEŞ** | **ÖZDEŞ** (`diff` çıkışı boş) |
| `dist/resolvers.mjs`, `dist/resolvers.js` (`toNestErrors`) | **ÖZDEŞ** | farklı (aşağıda) |
| `dist/index.d.ts`, `dist/toNestErrors.d.ts`, `dist/validateFieldsNatively.d.ts` | **ÖZDEŞ** | **ÖZDEŞ** |
| `zod/package.json` | **ÖZDEŞ** | **ÖZDEŞ** |
| 6.0.0 vs 6.0.1 | yalnız `README.md`, `package.json`, `typeschema/package.json` | — |

5.5.7 → 6.0.1 arasında **zod yolunda** yalnız iki çalışma-zamanı farkı vardır:

1. `zod/src/zod.ts`: hata sözlüğü `{}` yerine `Object.create(null)` (hem `parseZod3Issues` hem `parseZod4Issues`). Kaynak yorumu: "A null-prototype object avoids false-positive hits from inherited members (e.g. `toString`, `constructor`, `__proto__`) when a field is named after one of them — a plain `{}` would make `!errors[_path]` truthy-skip those paths and silently drop their errors." (5.9.x'te geldi; test `special-path-names.ts`). Bizi etkilemez: `toNestErrors` `for…in` ile gezer, çıktı yine düz `{}`.
2. `dist/resolvers.*` içinde `escapeBrackets`: `replace(/[\[\]]/g,"")` → `replace(/\[(\d+)]/g,".$1").replace(/[[\]]/g,"")` (5.9.1, #876). Yalnız **köşeli parantezli** alan adlarını (`items[0].x`) etkiler. **Depoda köşeli parantezli alan adı YOK** (alan dizisi adları `guardians.${index}.fullName`, `rules.${index}.…`, `criteria.age_groups.${index}.…`, `classes.${index}.…` biçiminde nokta notasyonlu) → etkisiz.

### 2.4 Odak sorusu 1 — v6 kırıcı değişiklik listesi (zod açısından)

| Konu | Bulgu | Kanıt |
|---|---|---|
| zod 3 desteği | **Korunuyor**: peer `zod: ^3.25.0 \|\| ^4.0.0` (5.5.7 ile aynı) | `npm view @hookform/resolvers@6.0.1 peerDependencies` |
| `zodResolver` generic imzası | **Değişmedi**: `zodResolver<Input, Context, Output>(schema, schemaOptions?, resolverOptions?)` → `Resolver<z4.input<T>, Context, z4.output<T>>`; ham mod `Resolver<z4.input<T>, Context, z4.input<T>>` | `zod/dist/zod.d.ts` 5.5.7 ≡ 6.0.1 |
| `mode: 'async' \| 'sync'`, `raw` | **Değişmedi** (aynı d.ts + aynı çalışma zamanı) | aynı |
| Standard-schema çözümleyicisi | zod yolundan bağımsız; bizim kullanmadığımız alt yol (`standard-schema/…`) | import taraması: depoda yalnız `@hookform/resolvers/zod` (60 import ifadesi = 59 `apps/web/src` dosyası + 1 test dosyası) |
| Alt yol `@hookform/resolvers/zod` | **Değişmedi** (`exports["./zod"]` aynı) | `package.json` farkı yalnız vest/effect/joi/ata-validator/vine/typeschema peer+devDeps ve `build:*` betikleri |
| Peer `react-hook-form` | `^7.55.0` (değişmedi); resolvers'ın kendi devDependency'si `^7.83.0` ile test ediliyor | `package.json` 6.0.1 |

### 2.5 Kurulum riski (önemli, güncel)

* Sorun: https://github.com/react-hook-form/resolvers/issues/882 — "v6.0.0 npm install fails with ERESOLVE — `effect@^4` peer conflicts with `effect@^3` via `@typeschema/main`". Gövde: "npm 7+ validates optional peers strictly, so every npm user hits this, even those who use only `zod`"; "5.9.2 installs cleanly. Current workarounds are pinning 5.9.2, `overrides`…, or `--legacy-peer-deps`."
* 6.0.1 bunun düzeltmesidir (`@typeschema/main` peer'dan kaldırıldı; `npm view @hookform/resolvers@6.0.1 peerDependencies` çıktısında yok). Ayrıca https://github.com/react-hook-form/resolvers/issues/884 ("build pipeline is breaking", CI'da bun kurulumu 403) yüzünden 6.0.1 yayını gecikti; 07:41Z kapandı, 07:54Z yayın.
* **Doğrulanamadı**: 6.0.1 ile bu depoda temiz `npm install` / `npm ci` (kural: kurulum yasak). Yürütme koşusunda ilk iş bu olmalı; ERESOLVE çıkarsa **5.9.2'ye düş** (zod yolu bayt-özdeş, işlevsel kayıp yok).
* 6.0.1 yaşı: hâlâ saatler. "Kararlı" kriteri için 5.9.2 eşdeğer güvenli alternatiftir (işlevsel olarak aynı).

### 2.6 Odak sorusu 2 — depodaki kullanım ve `as Resolver<…>` kalıbı

Sayılar (grep, `E:/Proje/Kayıt`):

* `from '@hookform/resolvers/zod'` ifadesi: 59 dosya (`apps/web/src`), +1 test (`apps/web/tests/…`), `packages/shared` içinde YOK (orada yalnız yorumlarda "zodResolver" geçer: `attendance-alerts.ts`, `fees.ts`, `prereg.ts`).
* `zodResolver(` çağrısı: **66 kod çağrısı** (+3 yorum satırı): **31'i `as Resolver<…>` cast'lı**, **35'i cast'sız** (çıkarıma güveniyor). Yorumlarda geçen 3 cast ile birlikte `as Resolver<` toplamı 34 (görev metnindeki sayı).
* `Resolver` tipi `react-hook-form`'dan 30 dosyada import ediliyor.
* Cast örnekleri: `child-form.tsx` (`ChildFormInput`), `class-form-dialog.tsx`, `kampus-form-dialog.tsx`, `classes-step.tsx`, `guzergah-formu.tsx`, `lottery-form-dialog.tsx`, `sihirbaz-adimlari.tsx` (lottery, iki kez), `gelir-formu.tsx`, `gider-formu.tsx`, `payment-sheet.tsx`, `plan-duzenle-dialog.tsx` … (tam liste `grep -rn "as Resolver<" apps/web/src`).

**Cast neden var?** Depo yorumlarının kendisi söylüyor (`child-form.tsx`, `class-form-dialog.tsx`, `kampus-form-dialog.tsx`, `lottery/components/sihirbaz-adimlari.tsx`): `zodResolver(schema)` `Resolver<z.input<S>, Ctx, z.output<S>>` döndürür; form ise `useForm<X>` ile **çıkış tipi** `X = z.infer<S>` üzerinden kurulur (`Resolver<X, any, X>` beklenir). Giriş ≠ çıkış olan şemalar:
  * `trSayi(z.number(…))` → `z.preprocess` → `ZodPipe` giriş tipi `unknown` (30 çağrı, 18 dosya: `packages/shared/src/{sayi,children,classes,fees,finance,locations,lottery,lottery-ceremony,onboarding,receipts,transport,attendance-alerts}.ts` + 6 form),
  * `.default(…)` / `.nullable().default(null)` (56 kullanım, 13 shared dosyası) → girişte opsiyonel, çıkışta zorunlu,
  * `z.coerce.number()` (`communication.ts`), `.transform` (5, hepsi import şemalarında + `lottery.ts` küçük harfe çevirme).
  `z.literal(true)` form tipine sızmıyor: depo bilinçli olarak `z.boolean().refine(v => v === true, …)` kullanıyor (`packages/shared/src/auth.ts` `onayZorunlu`; `prereg` sihirbazında yerel gevşetilmiş şema); `literal(true)` yalnız sunucuya giden `prereg.ts` yükünde.
  Cast, TS'e iki yapısal olarak benzer ama adlandırma açısından ilişkisiz `Resolver` tipini eşit saydırır (çalışma zamanı davranışı değişmez).

**v6 ile durum**: `zod.d.ts` bayt-özdeş olduğundan resolvers 5→6 geçişi cast'ı **ne gerekli kılar ne geçersiz kılar** — kalıp aynı gerekçeyle sürer. (Resolvers README'si de aynı ayrımı resmî olarak öneriyor: "Force the output type: `useForm<z.input<typeof schema>, any, z.output<typeof schema>>({ resolver: zodResolver(schema) })`" — https://unpkg.com/@hookform/resolvers@6.0.1/README.md; depo bu daha temiz kalıba geçmek zorunda DEĞİL, ayrı bir refactor işi olur.)
Tip uyumu üzerindeki asıl baskı **zod** ve **RHF** yükseltmelerinden gelir (aşağıda §3.2, §4.4) — resolvers'tan değil.

---------------------------------------------------------------------------------------------------

## 3. `react-hook-form` 7.83.0 → 7.91.0

### 3.1 Yayın tarihleri ve etiket

7.83.0 → 2026-07-25 · 7.84.0 → 08-01 · 7.85.0 → 08-08 · 7.86.0 → 08-21 · 7.87.0 → 08-30 · 7.88.0 → 09-11 · 7.89.0 → 09-26 · 7.90.0 → 10-11 · **7.91.0 → 2026-10-23T21:37Z** (`latest`). v8 yalnız beta (`8.0.0-beta.5`, 2026-10-23) — **hedef DEĞİL**.
gitHead 7.83.0 = `ca8106d7cf787ee3ecc29f6979a4a762f9e5d1a3`, 7.91.0 = `de3c9469df8b28315265178b58909ee05aa57b74`; repo `git+https://github.com/react-hook-form/react-hook-form.git`.
Sürüm notları (AYNEN, GitHub API → `web/rhf-releases.json`): https://github.com/react-hook-form/react-hook-form/releases/tag/v7.84.0 … `v7.91.0`.

### 3.2 Notlardaki önemli maddeler (tamamı "Fix"/"Feature"; "breaking" bölümü YALNIZ 8.0.0-beta.5'te)

| Sürüm | Bizi ilgilendiren maddeler (kısa alıntı) |
|---|---|
| 7.84.0 | "fix: `values` + `keepDirtyValues` silently corrupting arrays and freezing objects on refetch (#13628)"; "fix: `setValue` not updating `FieldArray` values correctly (#13623)"; "enhance `<Form />` submit behavior (#13605)"; "rename `<FormStateSubscribe />` back to `<FormState />` (#13602)" |
| 7.85.0 | "support React `<Activity />` (#13633)"; "fix field array root errors being lost during `append`, `prepend`, `insert`, and `remove`"; "fix `useWatch` preferring form `defaultValues` over the hook's own `defaultValue`"; "fix TypeScript `getFieldState` error resolution for field paths" |
| 7.86.0 | "Add type-safe `getErrors` method"; "Improve TypeScript handling around checkbox values (#13659)"; "Remove unnecessary `any` usage (#13660)" |
| 7.87.0 | "Add `shouldTouch` option to `trigger()`"; "Add `OpaqueTypes` registry for opaque leaf types" (opt-in, "While the registry is empty, types remain identical to the existing behavior") |
| 7.88.0 | "Add Error Message component (#13472)"; "Fix resolver-reported root errors being dropped during `handleSubmit()` (#13731)"; "Fix stale resolver results updating form state after `reset()` during `handleSubmit()`"; "Fix the React Server build being unpublished (#13709)" |
| 7.89.0 | "Add optional `@types/react` peer dependency (#13781)"; "Fix stale resolver results after `reset()` during `onChange` (#13744)"; "Fix stale field array root errors after an operation satisfies the validation rule"; "Fix `useFieldArray` marking the form dirty when the array default value is `null`" |
| 7.90.0 | "Fix `useForm` retaining options removed from props on re-render (#13831)"; "Fix `useFieldArray` unregistering fields while a parent array reindexes (#13828)"; "Fix `Controller` blur validation not working after `reset()`"; "Fix error updates not producing a new `errors` reference (#13800)" |
| 7.91.0 | "Fix `useFieldArray` not updating rows when using `setValue` or `setValues` (#13842, #13939)"; "Fix `useFieldArray` losing validation rules after `reset()` (#13940)"; "Fix `handleSubmit` leaving `isSubmitting` active when validation throws (#13905)"; "Fix empty validation message arrays being treated as errors (#13937)"; "Fix `Controller` validation using stale DOM values (#13880)"; "Fix form-level validation error types (#13860)"; "Fix `useForm` mutating the externally provided `errors` object (#13896)"; "Improve internal types and remove unnecessary type assertions (#13871, #13886)" |

PR #13731 ("keep resolver root errors on submit", https://github.com/react-hook-form/react-hook-form/pull/13731): "handleSubmit deletes the top-level root error before checking validity" → artık çözümleyici `root` hatası korunuyor ("Before this change onValid is called; after, onInvalid is called"). Depoda `setError('root…')` / `errors.root` kullanımı YOK (yalnız alan düzeyi `setError('locationId'|'surum', …)`) → etkisiz.

### 3.3 Tip farkları (7.83.0 → 7.91.0, yorumsuz `.d.ts` farkı)

* **`types/resolvers.d.ts`: bayt-özdeş.** `Resolver` / `ResolverOptions` / `ResolverResult` aynı.
* `useForm`, `useWatch`, `useController`, `useFieldArray`, `useFormState`, `Controller` (bileşen tipi), `ControllerProps`, `UseFieldArrayReturn`: **imza düzeyinde fark yok** (yalnız JSDoc kısalmış).
* `UseFormHandleSubmit` **genelleşti**:
  `(onValid: SubmitHandler<TTransformedValues>, onInvalid?) => (e?) => Promise<void>` →
  `<TResult>(onValid: SubmitHandler<TTransformedValues, TResult>, onInvalid?) => (e?) => Promise<Awaited<TResult> | undefined>`;
  `SubmitHandler<T>` → `SubmitHandler<T, TResult = unknown>`. Geriye dönük uyumlu varsayılan var. Depoda `SubmitHandler` / `UseFormHandleSubmit` tipi import EDİLMİYOR; `form.handleSubmit(...)` ≈89 satırda yalnız `onSubmit={…}`, `void handleSubmit(e)`, `void form.handleSubmit(onSubmit)()` kalıplarıyla kullanılıyor → beklenen: sorunsuz (ama `tsc` koşulmadı).
* `FieldErrors.form`: `GlobalError` → `Record<string, GlobalError> & GlobalError`; `getFieldState().error` tipi `FieldError` → `FieldPathError<…>`. Depoda `getFieldState` / `getErrors` / `FormStateSubscribe` / `ErrorMessage` KULLANILMIYOR; `FieldErrors` yalnız `lottery-form-dialog.tsx` (`hataMesajlariniTopla`, `unknown` ile gezer) ve lottery `sihirbaz-adimlari.tsx` (`onInvalid`) içinde.
* `any` → `unknown` (path yardımcıları), `OpaqueTypes` (boş → etkisiz), `TriggerConfig.shouldTouch`, `UseFormReturn.getErrors`: ekleme.
* Paket: `exports` haritası aynı (`react-server` koşulu vardır, SPA'da seçilmez); `peerDependencies` + `@types/react: "*"` **opsiyonel** (`peerDependenciesMeta`); depoda `@types/react ^19.2.17` zaten var.

### 3.4 Davranış değişikliğinin depodaki "sıcak noktaları"

1. **`values` + `resetOptions: { keepDirtyValues: true }`** — 10 form (ayrıca `locations/components/kampus-personel-atama.tsx` `values` kullanır, `resetOptions` yok): `attendance-alerts/components/kural-listesi.tsx` (üstüne `useFieldArray`), `sablon-duzenleyici.tsx`, `bulletins/components/bulten-formu.tsx`, `privacy/components/hukuki-metin-duzenleyici.tsx`, `settings/components/evrak-katalog-listesi.tsx`, `sozlesme-ozel-hususlar-karti.tsx`, `routes/settings/hesabim/profil.tsx`, `routes/settings/isleyis/gunluk-akis.tsx`, `routes/settings/kayit/on-kayit.tsx`, `routes/settings/okul/bilgiler.tsx` — 7.84 (#13628: PR gövdesi boş, yalnız "resync should just work by default") ve 7.90/7.91 `values`/options düzeltmeleri bu yoldadır. Yeniden-çekimde kirli değerleri koruma davranışı **değişebilir** (düzeltme yönünde).
2. **`useFieldArray` + `reset`/`replace`** — `lottery/components/lottery-form-dialog.tsx` (`criteria.age_groups`, `criteria.priority_tiers`; açılışta `form.reset(degerler)` + `ageGroupsArray.replace(…)`; yorum: "düz `form.setValue('criteria.age_groups', [...])` … `.fields` DİZİSİ ESKİ KALIR"). 7.84/7.91 "setValue ile FieldArray satırları güncellenmiyordu" düzeltmeleri bu çözümün arkasındaki varsayımı ortadan kaldırır; yorum bayatlayabilir (davranış çalışmaya devam eder). Diğer alan dizileri: `children/components/guardians-form.tsx`, `onboarding/components/classes-step.tsx`, `attendance-alerts/components/kural-listesi.tsx`.
3. **`errors.guardians.root` / `errors.guardians.message`** — `child-form.tsx` yorumu `toNestErrors`'ın `^guardians\.\d+` eşleşmesine göre hatayı `.root`a taşıdığını söyler ve ikisini birden okur. RHF 7.85/7.89 "field array root errors" düzeltmeleri bu alandadır → `tests/features/child-form.test.tsx` kapıda MUTLAKA koşmalı.
4. **`setError` `handleSubmit` içinde** (`class-form-dialog.tsx`, `lottery-form-dialog.tsx`, `sozlesme-ozel-hususlar-karti.tsx`, `personel-form.tsx`) — 7.90/7.91 "errors referansı / errors nesnesini mutasyona uğratma" düzeltmeleri; beklenen sorun yok, testle doğrulanmalı.
5. `useWatch` — 9 dosya, hepsi `useWatch({ control, name })` (defaultValue / compute yok) → 7.85/7.90/7.91 `defaultValue`-önceliği düzeltmeleri etkisiz.

### 3.5 BİLİNEN REGRESYON — Controller mount/unmount performansı (yayında düzeltilmedi)

* Sorun: https://github.com/react-hook-form/react-hook-form/issues/13944 — "useFormState / Controller deep-clone the entire form state on every mount and unmount since 7.85 (Activity resync)". Sürüm: "7.91.0 (regressed in 7.85.0 and 7.87.0; 7.84.0 is fine)". Ölçüm (jsdom, 500 Controller, 300×30 form): 7.84.0 mount 72 ms → 7.91.0 mount 650 ms / unmount 580 ms. "`useController` always calls `useFormState`, so every `Controller` pays both."
* Düzeltme: PR #13945 (https://github.com/react-hook-form/react-hook-form/pull/13945) **2026-10-25 master'a birleşti** (commit `360dbd74244f4d449013f8f44efaaf92f8c55bbb`) ama `npm view react-hook-form versions` son 7.x = **7.91.0** (2026-10-23) → **düzeltme yayında değil**. Master'da ayrıca 3 düzeltme daha var (`fix(setValues)…`, `fix #13844 issue formState value flip`, `fix(setValue): select empty-string checkbox options`) → 7.92.0 yakın görünüyor (tahmin; resmî duyuru yok).
* Bizim maruziyet: `src/components/ui/form-field.tsx` `FormField` = `Controller` sarmalayıcı; **327 `<FormField>` kullanımı**, en büyük formlar: `lottery-form-dialog.tsx` (24), `sofor-form-dialog.tsx` (20), lottery `sihirbaz-adimlari.tsx` (19), prereg `sihirbaz-adimlari.tsx` (16), `guardians-form.tsx` (14, satır başına çarpan). Form durumları küçük → mutlak maliyet küçük beklenir; ama jsdom'da testler yavaşlayabilir (en yavaş test `children-form.test.tsx` ≈ 4,1 sn, zaman aşımı 10 sn — vite.config.ts yorumu). **Tam vitest süresi taban ile (CI ≈ 1 509–1 544 sn) karşılaştırılmalı.**

### 3.6 Boyut

* bundlephobia (min/gzip): 7.83.0 → 37 713 B / 13 088 B ; 7.91.0 → 47 183 B / 16 042 B (**≈ +2,9 KB gzip**). RHF'nin kendi `bundlewatch` eşiği: `./dist/index.cjs.js` `maxSize` "14.0 kB" → "15.5 kB" (package.json farkı, birincil).
* Ham ESM gzip (minify'sız): 24,8 → 28,2 KB (+3,5 KB).
* Bütçe: `check-bundle-budget.mjs` `BUDGET_BYTES = 260 * 1024`, taban 252,11 KB → **pay yalnız ≈ 7,9 KB**. RHF tek başına ≈ 3 KB yer.

---------------------------------------------------------------------------------------------------

## 4. `zod` 4.4.3 → 4.6.7

### 4.1 Sürüm çizgisi

4.4.3 → 2026-05-04 · 4.5.0 → 08-28 · 4.5.4 → 08-29 · **4.6.0 → 09-09** · 4.6.1 → 09-09 · 4.6.2 → 09-10 · 4.6.3 → 09-12 · 4.6.4 → 09-13 · 4.6.5 → 09-13 · **4.6.6 → 10-11** · **4.6.7 → 2026-10-12** (`latest`). gitHead 4.6.7 = `b500a2ee95134f81d74da7911d7378dd2853d042`, repo `git+https://github.com/colinhacks/zod.git`.
Sürüm notları: https://github.com/colinhacks/zod/releases/tag/v4.5.0 · …/v4.6.0 · …/v4.6.6 · …/v4.6.7 (AYNEN `web/zod-releases.json`).
**Hedef 4.6.7 = 4.6.6'nın yeniden yayını**: iki tarball arasındaki tek fark `package.json` + `versions.{ts,js,cjs}` içindeki sürüm dizesi (`diff -rq`).

### 4.2 GHSA-mrhx-c7xc-m3w5 (npm audit "high")

* Kaynak: https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 (API: https://api.github.com/advisories/GHSA-mrhx-c7xc-m3w5): CVE-2023-54404 (sic), özet "Zod can exhaust memory while validating oversized constrained collections", şiddet **high**, CVSS 3.1 **7.5** (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` — yalnız erişilebilirlik), CWE-770. Etkilenen `< 4.6.6`, ilk yamalı **4.6.6**.
* Açıklama: "…allows attackers to exhaust memory by submitting a large array to an application using an array schema without a length constraint. … `handleArrayResult` parse logic in `$ZodArray`, which accumulates every validation issue for each failing element with no cap or early termination…"
* Düzeltme: zod PR #6652 (https://github.com/colinhacks/zod/pull/6652), commit `a0ebf970f2d752e5f58527cd2942ff48be4f46bd` "fix(v4): check array, set and map size bounds before parsing elements". PR'ın kendi dili: "an oversized input reports just the `too_big` issue rather than its element issues too"; **yalnız üst sınır (`.max()/.length()/.size()`) zincirin başındaysa**; "Containers without an upper bound behave as before." Bir yorumcu: "this doesn't cover the unbounded case from the CVE" (yani sınırsız dizi için sorun sürüyor; denetim sürümü 4.6.6'da kapanıyor ama kök neden tam kapanmıyor). Alternatif `abortEarly` PR'ı #6475 birleştirilmedi (kapatıldı).
* **Bizim maruziyet**: `supabase/functions/**` altında zod **YOK** (yalnız yorum satırları; hiçbir Edge Function `@shared`/zod import etmiyor — `accept-invite/index.ts` sabiti elle kopyalıyor). zod yalnız tarayıcıda (ve vitest'te) çalışır → saldırgan kendi sekmesini çökertebilir; sunucu belleği etkilenmez. Yani gerçek risk düşük; yükseltme esas olarak `npm audit` "high" kaydını kapatır. (Not: `teknik-mimari.md` §10.4 "client ve Edge Function aynı şemayı kullanır" cümlesi gerçekle uyuşmuyor — kapsam dışı bulgu.)

### 4.3 Davranış değişiklikleri (4.5.0 + 4.6.0 "⚠" maddeleri) ve depoda etkisi

Hepsi sürüm notlarından; "Etki" sütunu depo taramasıdır.

| Değişiklik (kaynak) | Etki | Dosyalar |
|---|---|---|
| **Şemanın kendi mesajı artık kendi kontrollerinin sorunlarını da kapsar** (zod PR #6426, 4.5.0; https://github.com/colinhacks/zod/pull/6426). Örnek: `"Not a string!"` + `.min(5)` + `"ab"` → önce "Too small: …", sonra "Not a string!". | **EVET (3 alan)**: `z.number({ error: TAM_SAYI_HATA }).int().positive(…)` — `.int()` mesajsız → ondalık kapasitede artık `TAM_SAYI_HATA` ("Geçerli bir tam sayı girin …") görünür (eskiden zod'un varsayılan metni). Kullanıcıya görünen metin iyileşir ama DEĞİŞİR. Testler yalnız `success === false` pinliyor, metin pinlemiyor. `tools/sema-mesaj-tara.mjs`: 76 kurucu-mesajlı şema, mesajsız kontrol yalnız bu 3'te. | `packages/shared/src/classes.ts`, `locations.ts`, `onboarding.ts` (alan `capacity`) |
| **`.min()/.max()/.length()` kod noktası sayar** (UTF-16 birimi değil) — 4.5.0 | Düşük: `.max()` yalnız gevşer, `.min()/.length()` yalnız astral (emoji) girdide sıkılaşır; Postgres `char_length` ile uyumlu. Zod doğrulama testlerinde emoji yok. | tüm `z.string().min/max` (≈125 `.min`, ≈167 `.max`) |
| `z.iso.datetime()` saniye ister — 4.5.0 | Etkisiz: `attendance.ts` `checkInAt/checkOutAt`; üretici `saatToIso` → `Date.prototype.toISOString()` (saniye+ms içerir). | `packages/shared/src/attendance.ts`, `apps/web/src/features/attendance/components/attendance-detail-sheet.tsx` |
| `safeParse()` hatayı **tembel** kurar; hata haritaları `result.error` ilk okunduğunda çalışır — 4.5.0/4.6.0 ("Throwing parses are unaffected — `.parse()` builds and throws its error immediately") | Etkisiz: çözümleyici `parse/parseAsync` kullanır; depodaki `safeParse` sonuçları `error.issues`'u hemen okur; `z.config(tr())` açılışta bir kez (`apps/web/src/main.tsx`). Tek "ayarı sonradan değiştiren" test `tests/shared/sayi.test.ts` son `it`'inde parse'tan ÖNCE config yapıyor. | `main.tsx`, `tests/shared/sayi.test.ts` |
| `z.email()` regex'i lookahead'siz — 4.6.0 ("accepts and rejects exactly what it did before") | Etkisiz (davranış aynı); `issue.pattern`/`z.regexes.email` değişir, kullanılmıyor. | `packages/shared/src/auth.ts` (`.pipe(z.email(…))`), `veli-duzenle-dialog.tsx`, `okul-ac-dialog.tsx` (`.email()` eski biçim) |
| `strictObject`: `unrecognized_keys` artık şemayı iptal etmez, geçersiz değerle **birlikte** raporlanır — 4.5.0 | Düşük: 13 `z.strictObject`; fazladan anahtar + hatalı değer birlikteyse daha çok hata. Mesajlar zaten şema düzeyi Türkçe. | `packages/shared/src/{attendance-alerts,reports,staff-members,…}.ts` |
| `__proto__` her zaman ayıklanır; kayıt anahtarları/kesişim TS'e uyar — 4.5.0 | Etkisiz (`z.record` yok; `partialRecord` yalnız yorumda) | — |
| `ulid/ipv6/httpUrl/emoji/base64` sıkılaştırmaları — 4.5.0/4.6.0 | Etkisiz (kullanılmıyor) | — |
| Meta üyeler (`.format/.minLength/.maxLength/…`) ilk okumada oluşur — 4.6.0 | Etkisiz (şema meta okuması yok) | — |
| `toJSONSchema` zincir sırası — 4.6.0 | Etkisiz (kullanılmıyor) | — |
| 4.5.x: yöntemler bağlı değil, ilk erişimde bağlanır ("method memoization"); 4.5.2 "let a prototype method getter answer a bare call so vi.spyOn works" | Etkisiz: şema yöntemlerine `vi.spyOn` yok; `Object.keys/assign(schema)` yok; `._def/._zod` erişimi yok (yalnız `.shape.x` yeniden kullanımı, `lottery/components/sihirbaz-adimlari.tsx`) | — |
| 4.6.0: `sealCjsExports` — CJS dışa aktarımı donuk | Düşük: `eslint-plugin-react-hooks@7.1.1` zod'u `require('zod/v4')` (CJS) ile yükler (bkz. §4.6) | `node_modules/eslint-plugin-react-hooks/cjs/*.js` |

### 4.4 Tip düzeyi farklar (zod 4.4.3 → 4.6.7, yorumsuz `.d.ts` farkı) — `tsc` ile doğrulanmalı

* `z.preprocess<A, U, B = unknown>(fn: (arg: B, ctx) => A, schema: U): ZodPreprocess<U>` → `ZodPreprocess<U, B>`; `ZodPreprocess<B, I = unknown> extends ZodPipe<$ZodTransform<unknown, I>, B>` (4.5.0 commit `9d20fdc3` "preserve z.preprocess input narrowing"). **Giriş tipi artık fonksiyonun parametre tipinden gelir.** `trSayi` → `z.preprocess(trSayiAyristir, sema)` ve `trSayiAyristir(girdi: unknown): unknown` → `B = unknown` → giriş tipi **`unknown` kalır** (cast gerekçesi sürer). Başka yerde `z.preprocess` çağrısı YOK (`grep`: yalnız `sayi.ts`).
* `optin: "optional"` → `"optional" | "defaulted"` (`.default()` için `"defaulted"`; `OptionalInSchema` ikisini de kapsar → `z.input` opsiyonelliği aynı); `.prefault` çıktısı `NoUndefined` değil artık (kullanılmıyor).
* `$ZodRecordInternals` çıktı/girdiyi üye olarak bildirir (4.6.6 #6645) — `z.record` kullanılmıyor.
* `ZodNumberFormat<Format>` / `ZodInt extends ZodNumberFormat<"safeint">` (4.5.0, commit `a87ac366` `fix(v4)!`: "distinguish number and bigint formats at the type level"): `.int()` metodu `ZodNumber` döner; `z.int()` / `ZodNumberFormat` tipi depoda kullanılmıyor; `trSayi<T extends z.ZodNumber>` kısıtı etkilenmez.
* `z.discriminatedUnion` seçenek kısıtı gevşedi (`$ZodTypeDiscriminable<Disc>` → `$ZodTypeDiscriminable`); tek kullanım `receipts.ts` `dekontKararSchema` (`z.literal` ayırıcı).
* `z.input` / `z.output` artık hem tip hem **değer** (şema izdüşümü, `classic/in-out.d.ts`); depoda `z.input<…>` 2 yerde tip olarak.
* `ZodIssueCode` (5 kullanım, `duyuru-form-dialog.tsx`), `z.RefinementCtx`, `z.ZodType<number, number>` cast'ı (`attendance-alerts.ts`), `z.ZodBoolean`, `z.ZodNumber`: **bildirimler yerinde** (d.ts'te doğrulandı).
* `$ZodIssueInvalidUnion*`: yalnız ek alan (`matches`); çözümleyicinin okuduğu `code/message/path/errors` değişmedi.
* **Doğrulanamadı**: 66 `zodResolver` çağrısı ve 31 `as Resolver<…>` cast'ının 4.6.7 çıkarımıyla derlendiği (tsc yasak). Riskli küme: `trSayi` taşıyan 18 dosya, `.default()` taşıyan 13 shared dosyası.

### 4.5 Paket / dışa aktarım

* `package.json` farkı: `"sideEffects": false` → `["./compile.js","./compile.cjs","./src/compile.ts"]` (yalnız kök `compile` girişi yan etkili; tree-shake korunur), yeni `./compile` dışa aktarımı, `"sealCjsExports": true`. `exports` haritasında `.`, `./locales`, `./v3`, `./v4`, `./v4/core`, `./v4/locales` **korunuyor** (resolvers'ın `zod/v3` + `zod/v4/core` tip import'ları ve `main.tsx`'in `zod/locales`'ı için gerekli).
* Tek-zod alias'ı (`tsconfig.json` `paths.zod = ["./node_modules/zod"]`, `vite.config.ts` `resolve.alias.zod = node_modules/zod`): geçerliliğini koruyor; `zod/locales` alt dizini kendi `package.json` taslağıyla duruyor. `npm ls zod` → tek kopya `zod@4.4.3` (`@hookform/resolvers`, `eslint-plugin-react-hooks`, `zod-validation-error` hepsi "deduped").
* `zod/locales` `tr`: 4.4.3 → 4.6.7 farkı yalnız EKLEME (`map`, `mac`, `credit_card`, `currency_code`, `iban`); mevcut Türkçe mesajlar değişmedi. İngilizce varsayılan (`en`) yalnız `exact` ve NaN/Infinity adlandırmasında değişti (testlerde İngilizce zod mesajı pinlenmiyor; `grep` boş).
* CSP: `allowsEval` (new Function sondası) 4.4.3 ve 4.6.7'de aynı ve `jitless` ile atlanır; `compile` modülü kullanılmıyor. `public/_headers` CSP'si `script-src 'self' https://challenges.cloudflare.com` (eval yok) → davranış farkı yok.

### 4.6 Bundle (ilk yükleme) — GERÇEK AŞIM RİSKİ

* `apps/web/src/main.tsx` açılışta `import { z } from 'zod'; import { tr } from 'zod/locales'; z.config(tr());` yürütür → zod çekirdeği **ilk yükleme** parçasına girer (kapı: `check-bundle-budget.mjs`, taban **252,11 KB**, bütçe **260 KB**, pay ≈ **7,9 KB**).
* Ölçümler (hepsi ikincil, tree-shake'li gerçek değer DEĞİL):
  * bundlephobia (tüm kütüphane): 4.4.3 → 281 328 B min / 61 791 B gzip ; 4.6.7 → 386 259 B / 88 906 B (**≈ +27 KB gzip, tüm kütüphane**).
  * Ham ESM (minify'sız, `v4/core` + `v4/classic`): 295,6 → 500,8 KB ; gzip 56,7 → 115,1 KB. Kullanmadığımız kısımlar çıkarıldığında ("çekirdek": compile / JSON-şema hariç): 231,4 → 306,0 KB ham, gzip 41,7 → 67,0 KB (+25 KB ham-gzip). `core/compile.js` +90 KB ham ve JSON-şema modülleri +40 KB ham tree-shake ile düşmeli (sideEffects dizisi kök `compile` dışındakileri yan-etkisiz sayar).
  * `core/schemas.js` 83 → 107 KB, `core/util.js` 22 → 35 KB, `core/errors.js` 6,4 → 10,9 KB, `core/parse.js` 4,4 → 8,3 KB, `core/core.js` 2,6 → 6,6 KB (yeni memoizer / tembel hata altyapısı).
* Sonuç: gerçek (minify + tree-shake) artış **ölçülmeden bilinemez**; 3–15 KB gzip bandı akla uygun, **bütçe aşımı olası**. Bütçeyi aşarsa karar kullanıcıda (teknik-mimari §10.4b + §19 kaydı; bütçe daha önce 250→260 yükseltildi). Seçenekler: (a) bütçeyi artır; (b) `z.config(tr())`'yi ilk yükleme dışına al; (c) zod yükseltmesini bütçe kararına kadar ertele (GHSA'nın istemci-yalnız etkisi sınırlı → `npm audit` istisnası belgelenebilir).

### 4.7 Tedarik zinciri olayı (4.6.6 öncesi) — doğrulama yapıldı

* Olay: 2026-09-21'de zod, standard-schema ve nub depolarına aynı kurulum-zamanı yükleyici (`preinstall`, akıllı sözleşmeden uzak JS indirme) taşıyan kötü niyetli commit'ler itildi; **npm'e hiçbiri yayımlanmadı** (yalnız `@nubjs/nub@0.9.4` yayın hattına girdi ve npm tarafından engellendi). Kök neden: "a git push credential of some kind was compromised, not an npm or GitHub token" (maintainer). Kaynak: https://github.com/orgs/community/discussions/208477 ; zod PR #6620 https://github.com/colinhacks/zod/pull/6620 ("Cleanup bad commits", 6 revert); 4.6.6 sürüm notu: "Six malicious commits pushed to `main` on September 21 with a compromised git credential were reverted the same day in #6620 and have since been removed from the history of `main`. None were ever published to npm. The npm provenance for 4.6.6 names 284243fb, the pre-rewrite copy of 9c219833 with identical contents."
* Maintainer, topluluk tartışmasında (12 Ekim): "v4.6.6 loses npm provenance and a followup v4.6.7 has published" — yani 4.6.6'nın provenance commit'i geçmiş yeniden yazımında silindi; **4.6.7 temiz commit'e bağlı yeniden yayın**.
* Benim doğrulamalarım (tarball'lar scratchpad'de):
  * 4.6.7 provenance (SLSA, `https://registry.npmjs.org/-/npm/v1/attestations/zod@4.6.7`): iş akışı `colinhacks/zod .github/workflows/release.yml refs/heads/main`, `gitCommit b500a2ee95134f81d74da7911d7378dd2853d042` (= registry `gitHead` = sürüm notundaki "4.6.7" commit'i). 4.6.6 provenance'ı `284243fb0d6532665afdc9239188773bb624f73c` (notla uyumlu).
  * Tarball'daki `package.json`, `src/v4/core/{schemas,parse,util}.ts`, `src/v4/classic/errors.ts`, `src/index.ts` dosyaları GitHub'da `b500a2ee…` commit'indeki dosyalarla **bayt-özdeş** (6/6).
  * 4.6.6 ≡ 4.6.7 (yalnız sürüm dizesi).
  * 4.6.7 / 4.6.6 / 4.4.3: `scripts` içinde `preinstall/install/postinstall/prepare` YOK; `meta.test.mjs` / `*.test.mjs` / `.node` / `.sh` dosyası YOK; JS içinde `child_process`, `eth_call`, `ethers`, `infura`, `alchemy`, `publicnode` vb. ARATILAN işaretçiler sıfır (`atob(` 6 dosyada — 4.4.3'te de aynı, base64/JWT doğrulayıcıları).
  * İkincil kaynaklar çelişiyor (bir İspanyolca makale "4.6.6 enfekte olabilir" diyor, SaaSCity yazısı "hiçbir npm sürümü yükü taşımadı" diyor, yazar iddiası kendi tarball incelemesine dayanıyor: https://saascity.io/blog/zod-npm-supply-chain-attack-2026) — birincil kaynaklar (npm advisory tartışması + provenance + içerik karşılaştırması) temizliği destekliyor.
* Öneri: yükseltmeden sonra `npm audit signatures` (registry imzaları + provenance); lockfile'a `zod@4.6.7` integrity `sha512-g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg==` yazılmalı (kontrol: registry değeriyle aynı).

### 4.8 Depodaki zod kullanım biçimi (odak sorusu 4)

* İçe aktarma: `from 'zod'` 55 yerde, `from 'zod/locales'` 2 yerde (`apps/web/src/main.tsx`, `apps/web/tests/shared/sayi.test.ts`); `zod/v4`, `zod/mini` kullanılmıyor.
* Yüzey (histogram): `z.string` 216, `z.infer` 98, `z.number` 97, `z.object` 92, `z.enum` 65, `z.literal` 60, `z.boolean` 54, `z.array` 33, `z.strictObject` 13, `z.preprocess` 7 (6'sı yorum), `z.ZodIssueCode` 5, `z.config` 3, `z.union` 2, `z.iso` 2, `z.input` 2, `z.email` 2, `z.discriminatedUnion` 1, `z.coerce` 1; zincir: `.refine` 65, `.superRefine` 25, `.default` 56, `.nullable` 54, `.optional` 140, `.or` 63, `.trim` 369, `.regex` 50, `.transform` 5, `.pipe` 2.
* `.email()` yöntem biçimi (`okul-ac-dialog.tsx`) ve `z.string().uuid()` hâlâ var (yorum: UUID için `@shared/uuid` regex'ine geçiş yarım kalmış — kapsam dışı).
* `z.literal(true)` yalnız sunucuya giden `prereg.ts` yükünde; formlar `z.boolean().refine(v => v === true, …)` kullanıyor (4.5/4.6'da `refine`/`literal` için kırıcı madde yok; "empty enums and literals match nothing" yalnız boş küme).

---------------------------------------------------------------------------------------------------

## 5. Uyumluluk matrisi (özet)

Bkz. şemalı çıktı `uyumluluk`. Burada yalnız belirsizlik özeti: **tip derleme (tsc)**, **bundle bütçesi**, **6.0.1 temiz kurulum**, **RHF Controller performansı** doğrulanamadı; geri kalan maddeler kaynak/tarball kanıtlıdır.

---------------------------------------------------------------------------------------------------

## 6. Öneri ve kapı planı

### 6.1 Sıra

* **Koşu D-1 — zod 4.6.7** (`apps/web/package.json`: `"zod": "^4.6.7"`):
  1. `npm install zod@^4.6.7` (apps/web) → lockfile; `npm ls zod` tek kopya; `npm audit signatures`.
  2. `npm run typecheck` — beklenen riskli yerler: 31 cast, `trSayi` taşıyan 18 dosya, `receipts.ts` discriminatedUnion, `attendance-alerts.ts` `as unknown as z.ZodType<number, number>`. Tip hatası çıkarsa Sonnet düzeltmesi paket başına ayrı (hata kümesi yalnız zod kaynaklı olur → yalıtılmış).
  3. `npx vitest run tests/shared` (61 dosya) → ardından form testleri (aşağıda) → tam `npm test`.
  4. `npm run build` → `npm run check:bundle` (**kritik kapı**; >260 KB ise DUR, kullanıcıya sor).
  5. `npm run lint` (eslint-plugin-react-hooks zod/v4 CJS yolunu çalıştırır).
  6. `npm audit` → GHSA-mrhx-c7xc-m3w5 satırı kapanmış olmalı (kalan 8 başka grupların).
  7. e2e (`npm run test:e2e`) — sıra: `db reset` → `test db` → e2e (hafıza notu "e2e tüm spec kapısı").
  8. Tek commit: `chore(deps): zod 4.4.3 → 4.6.7 (GHSA-mrhx-c7xc-m3w5)` + gerekirse tip düzeltmeleri ayrı commit.
* **Koşu D-2 — react-hook-form + @hookform/resolvers** (`"react-hook-form": "^7.91.0"` — 7.92.0 çıktıysa onu; `"@hookform/resolvers": "^6.0.1"`):
  1. Önce `npm view react-hook-form dist-tags` ile 7.92.0 var mı bak. Yoksa 7.91.0 + Controller regresyon notu.
  2. `npm install @hookform/resolvers@^6.0.1 react-hook-form@^7.91.0` — ERESOLVE çıkarsa resolvers'ı `^5.9.2`'ye indir.
  3. tsc → form testleri → tam vitest **(süre taban ile karşılaştır)** → build + `check:bundle` (≈ +3 KB bekleniyor) → lint → e2e.
  4. Commit: `chore(deps): react-hook-form 7.83 → 7.91, @hookform/resolvers 5.5 → 6.0`.

### 6.2 Kapı testleri (yol ön eki `apps/web/`)

* Şema: `tests/shared/**` (61 dosya; özellikle `sayi`, `children`, `classes`, `onboarding`, `fees`, `finance`, `receipts`, `transport`, `attendance`, `attendance-alerts`, `lottery*`, `prereg`, `auth`, `communication`, `staff-classes`, `reports`).
* Form / alan dizisi / values-keepDirty: `tests/features/child-form.test.tsx`, `tests/routes/children-form.test.tsx`, `tests/routes/children-kisiler.test.tsx`, `tests/features/lottery-form-dialog.test.tsx`, `tests/routes/lottery-application-sihirbaz.test.tsx`, `tests/features/onboarding-steps.test.tsx`, `tests/features/kurulum-sihirbazi.test.tsx`, `tests/features/prereg-sihirbaz.test.tsx`, `tests/routes/on-kayit-form.test.tsx`, `tests/routes/settings-attendance-alerts.test.tsx`, `tests/routes/settings-organization.test.tsx`, `tests/routes/settings-profile.test.tsx`, `tests/routes/settings-bulletins.test.tsx`, `tests/routes/settings-prereg.test.tsx`, `tests/features/sozlesme-ozel-hususlar.test.tsx`, `tests/features/duyuru-form-dialog.test.tsx`, `tests/features/plan-duzenle-dialog.test.tsx`, `tests/features/okul-ac-dialog.test.tsx`, `tests/routes/admin-plans.test.tsx`, `tests/features/fees-adjustment-dialog.test.tsx`, `tests/features/finance-kalem-katalog.test.tsx`, `tests/features/guardians/veli-duzenle-dialog.test.tsx`, `tests/routes/transport.test.tsx`, `tests/ui/form-controls.test.tsx`; kimlik doğrulama: `tests/routes/{login,register,password-reset,sifre-yenile,invite,hukuki-onay,admin-login}.test.tsx`; portal: `tests/routes/{parent-portal-mazeret,parent-portal-kisiler,teacher-portal-ilac,teacher-portal-gunluk-akis}.test.tsx`.
* **Kapsam boşluğu** (kaba eşleştirme; yol/ad eşleşmesiyle, kesin değil): `useForm` kullanan 60 src dosyasından 24'ü için doğrudan eşleşen test bulunamadı (`kural-listesi`, `sablon-duzenleyici`, `giris-yontemi-bolumu`, `bulten-formu`, `etkinlik-modal`, `health-card`, `class-form-dialog`, `sofor-form-dialog`, `fee-plan-dialog`, `generate-invoices-dialog`, `payment-sheet`, `gelir-formu`, `gider-formu`, `kisi-duzenle-dialog`, `saglik-duzenle-modal`, `izin-formu`, `kampus-form-dialog`, `kampus-personel-atama`, `invitations-step`, `evrak-katalog-dialog`, `personel-form` + 3 dev showcase). Bunlar için kapı: `tsc` + e2e + (gerekirse) elle tur.
* Genel: tam vitest 527 dosya / 10 273 test, `npm run build`, `npm run check:bundle`, `npm run check:headers`, `npm run lint`, e2e 74 test / 36 spec, `npm audit`.

### 6.3 Belge / süreç notları

* `teknik-mimari.md`: zod / RHF / resolvers sürüm numarası geçmiyor → sürüm tablosu güncellemesi gerekmiyor. §10.4 "client ve Edge Function aynı şemayı kullanır" ifadesi gerçekle çelişiyor (Edge Function'larda zod yok) — **kapsam dışı bulgu**.
* Yorum satırı kuralı (G107): `child-form.tsx` yorumu `resolvers.module.js:` `f()` fonksiyonuna atıf yapıyor (simge adı yok, derlenmiş minik ad) — v6'da değişmez ama kırılgan; dokunulursa simge adıyla yazılmalı.
* `lottery-form-dialog.tsx` yorumu ("düz setValue … `.fields` ESKİ KALIR") RHF 7.91'de bayatlayabilir — davranış sorunu değil, yorum bakımı.

---------------------------------------------------------------------------------------------------

## 7. Açık sorular

1. Bundle: zod 4.6.7 + RHF 7.91 sonrası ilk yükleme 260 KB'ı aşar mı? (ölçüm: `npm run build && npm run check:bundle`.) Aşarsa bütçe kararı kullanıcıda.
2. Tip uyumu: 66 `zodResolver` çağrısı + 31 `as Resolver<…>` cast'ı zod 4.6.7 ile derleniyor mu? (tsc.)
3. `@hookform/resolvers@6.0.1` bu depoda temiz `npm install` / `npm ci` veriyor mu? (ERESOLVE #882 düzeltmesi doğrulanmadı.)
4. RHF 7.92.0 ne zaman? (#13944 düzeltmesi master'da.) Beklenmeli mi, yoksa 7.91.0 + tam vitest süre ölçümü yeterli mi?
5. Kapasite alanlarında ondalık girişte görünen metin `TAM_SAYI_HATA`'ya dönüyor (zod #6426). Ürün sahibi bunu kabul ediyor mu (iyileşme), yoksa `.int('…')` mesajı açıkça mı yazılsın?
6. GHSA'nın kök nedeni (sınırsız dizi) 4.6.7'de de açık; yalnız tarayıcıda zod çalıştığı için kabul edilebilir — bu risk kabulü belgelenecek mi?

---------------------------------------------------------------------------------------------------

## 8. Kaynak listesi

* https://github.com/react-hook-form/resolvers/releases/tag/v6.0.0 · …/v6.0.1 · https://github.com/react-hook-form/resolvers/releases
* https://github.com/react-hook-form/resolvers/issues/882 · …/issues/884 · https://registry.npmjs.org/@hookform/resolvers/6.0.1 (peerDependencies)
* https://unpkg.com/@hookform/resolvers@6.0.1/README.md ("Force the output type")
* https://github.com/react-hook-form/react-hook-form/releases/tag/v7.84.0 · v7.85.0 · v7.86.0 · v7.87.0 · v7.88.0 · v7.89.0 · v7.90.0 · v7.91.0 · v8.0.0-beta.5
* https://github.com/react-hook-form/react-hook-form/pull/13628 · /pull/13731 · /pull/13945 · /issues/13944
* https://github.com/colinhacks/zod/releases/tag/v4.5.0 · v4.6.0 · v4.6.6 · v4.6.7
* https://github.com/colinhacks/zod/pull/6426 · /pull/6652 · /pull/6475 · /pull/6620
* https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 · https://api.github.com/advisories/GHSA-mrhx-c7xc-m3w5
* https://github.com/orgs/community/discussions/208477 (npm advisory: zod / standard-schema / nub)
* https://saascity.io/blog/zod-npm-supply-chain-attack-2026 (ikincil)
* https://registry.npmjs.org/-/npm/v1/attestations/zod@4.6.7 · …@4.6.6 (SLSA provenance)
* https://bundlephobia.com/api/size?package=zod@4.6.7 · zod@4.4.3 · react-hook-form@7.91.0 · @7.83.0 (ikincil ölçüm)
* Yerel kanıt dosyaları (scratchpad `g116-arastirma/`): `pkgs/*`, `web/*.json`, `work/rhf-dts*`, `work/zod-dts-*`, `tools/*.mjs`.
