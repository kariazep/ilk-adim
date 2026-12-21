# G116 — Çekirdek grup ön araştırması: React 19.3.1, Vite 8.3.5, plugin-react 6.1.2, React Router 8.5.0

Tarih: 2026-10-27 · Yazan: Sonnet-A · Tür: salt-okunur araştırma (depo değişmedi; `git --no-optional-locks status --porcelain` boş).
Paket kökü: `E:/Proje/Kayıt/apps/web` (tek package.json; kilit dosyası `apps/web/package-lock.json`, lockfileVersion 3).

> DÜZELTME (görev metnine): metindeki `apps/web/src/router.tsx` diye bir dosya YOK. Gerçek rota dosyası
> `apps/web/src/routes/router.tsx` (`createAppRouter()` burada; `main.tsx` onu `./routes/router` ile içe aktarır).

---

## 0. Yöntem, araçlar, sınırlar

- Depo salt-okunur okundu; hiçbir kurulum / build / test / tsc / supabase komutu koşulmadı. `npm view` ve (salt-okunur) `npm audit --json` kullanıldı.
- Birincil kaynaklar `curl`, `gh api` (yalnız GET) ve WebFetch ile alındı; ham dosyalar scratchpad altında: `.../g116-arastirma/ham/`
  (CHANGELOG.md kopyaları, `tarballs/` altında açılmış npm paketleri: yalnız metin okundu, hiçbir betik çalıştırılmadı).
- **Paket farkı yöntemi** (35 ara sürüm yerine): hedef ve mevcut sürümlerin npm tarball'ları indirilip açıldı; `.d.ts` dosyaları `diff -u`
  ile, çalışma zamanı işlevleri `araclar/islev-karsilastir.cjs` / `araclar/islev-yaz.cjs` ile (işlev gövdesi çıkarma + karşılaştırma) kıyaslandı.
- **Boyut ölçümü (sim)**: depodaki kurulu Rolldown (1.1.5) ve scratchpad'e indirilen Rolldown 1.2.14 ile, scratchpad içinde izole bir dizinde
  `react + react-dom + scheduler` ve `react-router` kopyaları paketlenip küçültüldü (`output.minify: true`, `process.env.NODE_ENV=production`,
  platform browser) ve gzip (seviye 9) boyutu alındı. Betikler: `araclar/sim-bundle.mjs`, `araclar/sim-bundle-ext.mjs`. Gerçek `vite build`
  koşulmadı (yasak); sonuçlar TAHMİNDİR (ama çıplak yük farkı React DOM'un ağaç-sallanamaz CJS gövdesinden geldiği için sağlamdır).
- **Kilit dosyası uyum taraması**: `araclar/peer-tara.cjs` (npm'in kendi `semver`'i) lock içindeki her paketin `peerDependencies` /
  `dependencies` / `optionalDependencies` aralıklarını hedef sürümlere karşı sınar.
- Bilgi kesimim bu sürümlerden eski olabileceğinden hiçbir sürüme özgü iddia hafızadan yazılmadı; her madde bir URL'ye ya da bir
  komut çıktısına dayanır. Doğrulanamayanlar "doğrulanamadı" diye işaretlendi.

---

## 1. Sürüm / tarih özeti (npm registry `time` verisi)

| Paket | Mevcut (kilit) | Hedef | Hedef yayın tarihi | Yaş (27 Eki) | Not |
|---|---|---|---|---|---|
| react | 19.2.8 (2026-07-21) | 19.3.1 | 2026-10-14 | 13 gün | dist-tag `latest`; 19.2 hattında 19.2.9 (2026-10-14) var |
| react-dom | 19.2.8 | 19.3.1 | 2026-10-14 | 13 gün | peer `react ^19.3.1`, bağımlılık `scheduler ^0.28.0` (şimdi 0.27.0) |
| @types/react | 19.2.17 (2026-06-05) | 19.3.0 | 2026-09-09 | 48 gün | 19.2 hattında 19.2.18 (2026-07-30) |
| @types/react-dom | 19.2.3 (2025-11-12) | 19.3.0 | 2026-09-09 | 48 gün | peer `@types/react ^19.3.0`; 19.2 hattında 19.2.7 (2026-09-03) |
| @vitejs/plugin-react | 6.0.4 (2026-07-22) | 6.1.2 | 2026-10-05 | 22 gün | |
| vite | 8.1.5 (2026-07-16) | 8.3.5 | 2026-10-21 | 6 gün | güvenlik yaması geri-taşıması: 8.1.6, 8.2.4 (ikisi 2026-10-06) |
| react-router | 8.3.0 (2026-07-22) | 8.5.0 | 2026-10-19 | 8 gün | arada 8.3.1 (2026-08-28), 8.4.0 (2026-09-15) |

package.json aralıkları zaten caret (`^19.2.8`, `^8.1.5`, `^8.3.0` ...) olduğundan hedefler kilit güncellemesiyle de gelir; yine de alt sınırlar
hedefe çekilmeli (özellikle `vite ^8.3.5`: güvenlik yamasının altına düşülmesin). Önerilen yeni belirteçler:
`react ^19.3.1`, `react-dom ^19.3.1`, `@types/react ^19.3.0`, `@types/react-dom ^19.3.0`, `@vitejs/plugin-react ^6.1.2`, `vite ^8.3.5`, `react-router ^8.5.0`.

---

## 2. React 19.3.1 (+ react-dom, @types)

### 2.1 Birincil kaynaklar
- Sürüm notları (ham): https://raw.githubusercontent.com/facebook/react/main/CHANGELOG.md — bölüm "19.3.0 (September 9, 2026)".
- Resmî blog: https://react.dev/blog/2026/09/09/react-19-3 ("React 19.3 is now available on npm!").
- 19.3.1: https://github.com/facebook/react/releases/tag/v19.3.1 → tek madde "React Server Components — Improve transport protocol (#37845)". 19.2.9:
  https://github.com/facebook/react/releases/tag/v19.2.9 → aynı konu (#37844). **Güvenlik etiketi YOK**; RSC'ye özgü (`react-server-dom-*`, kilitte yok). GitHub Advisory
  veritabanında `react` / `react-dom` için 2019'dan sonra kayıt yok (RSC kayıtları yalnız `react-server-dom-*`).

### 2.2 Değişiklik listesi (bizi ilgilendirenler) — alıntı + etki

Blogdan alıntı ("Other notable changes"): "react: Render Transitions independently instead of entangling them into a single render, so a slow Transition no longer holds up unrelated ones #37290".
CHANGELOG "Notable changes": "Transitions now render independently instead of being entangled into a single render, so a slow transition no longer holds up unrelated ones (@acdlite #37290)".
PR #37290 (https://github.com/facebook/react/pull/37290) başlığı "[flags] Enable enableParallelTransitions", gövdesi "Turn the flag on in the OSS/canary default ...".

1. **Paralel transition'lar (#37290)** — davranış değişikliği. React Router `RouterProvider` her durum güncellemesini `React.startTransition` içine alır
   (`useTransitions` verilmezse: RR 8.5.0 `RouterProvider` içinde `else React$1.startTransition(() => { ... })`); `main.tsx` `RouterProvider`'ı kullanır; ayrıca tembel ekranlar
   `Suspense` ile (`routes/router.tsx` `suspended()` / `suspendedIcerik()`), ve yükleme kapısı Suspense yedeğindeki bileşenin yerleşim etkisiyle (`components/layout/yukleme-kapisi.tsx`
   `KapiYukleniyorTetik`) sayacı sağlayıcıya yazar. Bağımsız bir kanıt (değişikliğin bu kalıbı bozduğuna dair) yok; ama zamanlama değişir → **testle doğrulanmalı** (`tests/components/yukleme-kapisi.test.tsx`,
   `app-shell.test.tsx`, 147 dosyalık `createMemoryRouter` testleri, e2e, soğuk açılışta `role=status` kaplama sayımı). Sonuç: belirsiz.
2. **Context yayılımı düzeltmeleri**: "Fix context propagation into Suspense fallbacks (#36160)" ve "through suspended Suspense boundaries (#35839)". `YuklemeKapisiProvider` bağlamı Suspense yedeğinde okunuyor → düzeltme yönü olumlu ama zamanlama değişebilir. Aynı test seti.
3. **StrictMode / efekt**: "Don't invoke effects on moved children in StrictMode (#36948)", "Double invoke effects in Strict Mode during hydration (#35961)" (SPA'da hidrasyon yok), "Double invoke effects in StrictMode after Fast Refresh (#35962)". Yalnız geliştirme (StrictMode yalnız `main.tsx`; testlerde StrictMode kullanılmıyor — `grep StrictMode tests` boş; e2e üretim derlemesine karşı). Etki: yok/çok düşük.
4. **DEV uyarısı — koşullu `use()`** (#37104/#37203/#37491): PR #37104 gövdesi: "The flag is disabled by default and dynamic for FB builds". `src` içinde `use(` çağrısı 0. Etki: yok.
5. **Trusted Types (#35816)**: blog: "When a site enforces Trusted Types with Content-Security-Policy: require-trusted-types-for 'script' ...". `public/_headers` CSP'sinde `require-trusted-types-for` yok; `dangerouslySetInnerHTML` 0. Etki: yok.
6. **Form / giriş**: "Update defaultValue for type="number" inputs to match other input types (#36980)" (19 adet `type="number"`, `.defaultValue`/`value` özniteliği iddia eden test 0); "Include submitter in submit events (#35590)"; "Fire onReset ... (#35176)"; "Use the FormData submitter parameter (#29028)" — yalnız React Form Action'ları; `<form action=...>`/`useActionState`/`useFormStatus` kullanımı 0 (74 adet `<form onSubmit>`). Etki: yok.
7. **`resize` olayı toplu işlenir (#35117)**: PR gövdesi: "Resize is closer to scroll events ... Now resize is batched with other continuous events." `src`'de React `onResize` / `resize` dinleyicisi yok; yalnız `ResizeObserver` (`components/ui/sekme-cubugu.tsx`). Etki: yok.
8. **`React.lazy` `.default` kanonik (#34906)**: PR gövdesi "For debug purposes ..." — yalnız hata ayıklama. `lib/tembel-yukle.ts` (`tembelLazy`) etkilenmez.
9. **Yeni özellikler (kullanılmıyor)**: `<ViewTransition />`, `addTransitionType`, Fragment ref, `browser()`, Activity düzeltmeleri. `src`/`tests`'te `ViewTransition`, `Activity`, `startTransition`, `useTransition`, `useDeferredValue`, `useOptimistic`, `useEffectEvent` sayısı 0.
10. **`ref` temizleme fonksiyonları / `act`**: CHANGELOG'da bu konuda madde yok; depoda satır-içi callback ref 0 (`ref={(` araması boş); `act(` kullanımı testlerde (RTL üzerinden). Etki: yok.
11. **react-dom boyutu** — aşağıda §2.5 (KRİTİK).
12. **`scheduler` 0.27 → 0.28**: `react-dom@19.3.1` bağımlılığı. Depoda `scheduler` doğrudan kullanılmıyor (grep boş); kilit yalnız react-dom'dan çekiyor.

Üçüncü taraf: `node_modules` içinde (react, react-dom, playwright ve `.vite` önbelleği hariç) `__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE` / `__SECRET_INTERNALS...` kullanan paket **yok** (grep boş) → React iç yapısına bağlı kütüphane kırılması beklenmez.

### 2.3 @types/react 19.3.0 ve @types/react-dom 19.3.0 — tarball diff'i
Yöntem: `https://registry.npmjs.org/@types/react/-/react-19.2.17.tgz` ↔ `.../react-19.3.0.tgz` (ve react-dom 19.2.3 ↔ 19.3.0) açılıp `diff -u`.
- `index.d.ts` farkı **yalnızca ekleme**: `FragmentInstance` + `FragmentProps.ref`; `RendererUsable<T>` + `Usable<T>` genişlemesi (boş arayüz → `never`, react-dom artırır); `ViewTransition*`/`addTransitionType` canary'den kararlıya taşındı; `SubmitEvent.submitter: HTMLElement | null` kararlı.
- `@deprecated` sayısı **aynı** (19.2.17 ve 19.3.0'da eşit); `forwardRef`, `useRef`, `RefObject`, `ComponentProps`, `lazy` imzalarında fark yok → `tsc` kırılması için kanıt yok.
- `@types/react-dom@19.3.0`: `peerDependencies: { "@types/react": "^19.3.0" }` (önceden `^19.2.0`) ve `typeScriptVersion: "5.6"` → **ikisi birlikte yükseltilmeli**; TS 6.0.3 ile uyumlu. `browser()` ve `BrowserUsable` eklendi.
- 19.2.18 (yalnız 19.2 hattı) `Usable`/`RendererUsable` eklemesini taşıyor (19.2.17 ↔ 19.2.18 farkı yalnız bu).
- Depo envanteri: `forwardRef` 147 (src), `useRef<… | null>` 21, `useRef<…>(null)` 19, `RefObject` 4 (`components/ui/dialog.tsx`, `components/ui/sheet.tsx`, `features/help/components/soru-sekmesi.tsx`), `MutableRefObject` 0, `React.FC` 0, `ComponentProps*` 32, `JSX.` ad alanı 1 (`React.JSX.Element` — `components/layout/alt-gezinme.tsx`), `declare module 'react'` büyütmesi 0, `SubmitEvent` kendi tanımı 0. tsconfig: `types: ["vite/client"]`, `skipLibCheck: true`, include `src tests e2e ../../packages/shared/src` (`vite.config.ts` tsc kapsamında DEĞİL).

### 2.4 Eş-bağımlılık uyumu
`araclar/peer-tara.cjs` ile lock taraması (hedef: react 19.3.1, react-dom 19.3.1, @types/react 19.3.0, @types/react-dom 19.3.0, vite 8.3.5, plugin-react 6.1.2, react-router 8.5.0): **159 aralık, 0 FAIL**
(ham çıktı: `ham/peer-tara-sonuc.txt`). Radix (`^16.8 || ... || ^19.0.0-rc`), recharts, sonner, lucide-react, react-hook-form, @tanstack/react-query, @testing-library/react (`^18 || ^19`), react-day-picker,
use-sync-external-store hepsi 19.3.1'i kabul ediyor. `react-router@8.3.0` peer `react >=19.2.7` zaten sağlanıyor.

### 2.5 KRİTİK — ilk yükleme (check:bundle) bütçesi
`apps/web/scripts/check-bundle-budget.mjs`: `BUDGET_BYTES = 260 * 1024`; bugünkü ölçüm 252,11 KB → pay **7,89 KB**.
Ölçüm (sim, gzip -9, aynı giriş: react'ın yaygın adlandırılmış dışa aktarımları + `react/jsx-runtime` + `react-dom/client` + `createPortal/flushSync`):

| Yığın | Rolldown 1.1.5 | Rolldown 1.2.14 |
|---|---|---|
| react 19.2.8 + react-dom 19.2.8 + scheduler 0.27.0 | 59 263 B | 59 291 B |
| react 19.3.1 + react-dom 19.3.1 + scheduler 0.28.0 | 67 799 B | 67 844 B |
| **fark** | **+8 536 B (+8,34 KB)** | **+8 553 B (+8,35 KB)** |
| react-router 8.3.0 (kullandığımız 18 simge) | 30 986 B | 30 992 B |
| react-router 8.5.0 | 32 696 B | 32 717 B |
| **fark** | **+1 710 B (+1,67 KB)** | **+1 725 B (+1,68 KB)** |
| birleşik (React yığını + RR) 19.2.8+8.3.0 → 19.3.1+8.5.0 | — | 90 039 B → 100 348 B (**+10 309 B = +10,07 KB**) |

Ham (minify öncesi) `react-dom/cjs/react-dom-client.production.js`: 536 016 B → 625 168 B (**+%16,6**).
Tahmin: yalnız React 19.3 → 252,11 + 8,35 = **260,46 KB (> 260 KB, +0,46 KB aşım)**; yalnız RR 8.5.0 → 253,79 KB (içinde); ikisi birden → **≈ 262,2 KB (≈ +2,2 KB aşım)**; Vite/Rolldown 1.2.14 etkisi küçük
(aynı girişte ±30–45 B) ama chunk grafiği değişirse sapabilir; diğer gruplar (zod, supabase-js, tanstack, date-fns ...) ayrıca ekleyebilir/çıkarabilir. **Sonuç: React 19.3 benimsenirse `BUDGET_BYTES` kararı kaçınılmaz** (artırma ya da React'i 19.2.9'da tutma) → kullanıcı kararı + `teknik-mimari.md` §10.4b ve §19 kaydı.

### 2.6 Radix odak iadesi yaması (K-G113-20)
`components/ui/dialog.tsx` / `sheet.tsx` `AcanOgeKaydedici` (`useLayoutEffect`), `onOpenAutoFocus` / `onCloseAutoFocus`, StrictMode ikinci çağrı koruması. 19.3 değişiklik listesinde `useLayoutEffect` / `autoFocus` sırasını değiştiren madde yok
("Fix focus for delegated and already-focused elements (#36010)" FragmentInstance'a ait). Kapı: `tests/ui/overlay.test.tsx` (36), `e2e/diyalog-boyut.spec.ts`, `e2e/komut-kutusu.spec.ts`.

### 2.7 Alternatif: React 19.2.9
19.2 hattı güncel yama: `react@19.2.9` / `react-dom@19.2.9` (peer `^19.2.9`, `scheduler ^0.27.0`), @types için 19.2.18 / 19.2.7. Bütçeyi etkilemez; 19.3'ün tek kullanıcı-dostu getirisi (ViewTransition, Fragment ref, Trusted Types, `browser()`) bizim için yok.

---

## 3. Vite 8.1.5 → 8.3.5 (+ Rolldown ~1.1.5 → ~1.2.14, oxc 0.139 → 0.154)

### 3.1 Birincil kaynaklar
- https://raw.githubusercontent.com/vitejs/vite/main/packages/vite/CHANGELOG.md (8.1.5 … 8.3.5 bölümleri okundu)
- Advisory API (GitHub Advisory DB): `gh api advisories/<GHSA>`; ayrıca `npm audit --json` (vite: aralık `8.0.0 - 8.1.5`, 5 kayıt, `fixAvailable: true`).
- Rolldown CHANGELOG: https://raw.githubusercontent.com/rolldown/rolldown/main/CHANGELOG.md

### 3.2 Güvenlik — 6 advisory (5 npm audit + 1 yeni)
Hepsi **geliştirme sunucusu** (`vite` / `vite dev`); `vite build` çıktısına (dist) ve `vite preview`'e girmez. Kaynak: advisory sayfaları (aşağıda) + Vite 8.1.5 `dist/node/chunks/node.js`'de
`middlewares.use("/__open-in-editor", launchEditorMiddleware())` (yalnız dev sunucu).

| GHSA | Önem | Konu | Etkilenen aralık (vite) | Yama |
|---|---|---|---|---|
| GHSA-698v-4r3x-3vcv | medium | launch-editor: `escapeCmdArgs()` Windows'ta `%` kaçışını atlıyor | >=8.0.0 <=8.1.5 · >=8.2.0 <=8.2.3 · >=8.3.0 <=8.3.2 | 8.1.6 · 8.2.4 · 8.3.3 |
| GHSA-r825-w8mm-5pxw | medium | launch-editor: `+`/`-` ile başlayan yol → editör bayrağı (Vim/Emacs; Vite'ta yalnız WSL) | aynı | aynı |
| GHSA-587h-7wmj-h5pm | **high** | launch-editor: Windows'ta `fs.existsSync()` kontrolü atlatılıyor (`\..:1:1`) | aynı | aynı |
| GHSA-9jrq-w75r-8gcw | low | Vite özel middleware'de çapraz-köken betik (`middlewareMode` / `appType:'custom'` + `transformIndexHtml(url)`; "`appType: 'spa'` ... match this" → biz etkilenmeyiz) | aynı | aynı |
| GHSA-rq7h-c2jc-7f22 | medium | `server.fs.allow` dışı dosya sızması (yalnız `--host` ile ağa açıkken, Windows dışı) | aynı | aynı |
| **GHSA-vfpm-58rq-9qcg** (npm audit'te YOK, yeni) | medium | `?vite-wasm-instance` ile `server.fs` dışı dosyanın ilk 4 baytı | **>=8.2.0 <=8.2.3 · >=8.3.0 <=8.3.2** (8.1.x etkilenmez) | 8.2.4 · 8.3.3 |

Sonuç: 8.1.5'ten **8.2.0–8.2.3 ve 8.3.0–8.3.2 ARA SÜRÜMLERİNE** inilmemeli (hepsi 6 kaydı da taşır); güvenli hedefler 8.3.3+ (öneri 8.3.5) ya da asgari değişiklik için **8.1.6** (aynı Rolldown ~1.1.5, `launch-editor-middleware ^2.14.2`, `safeModulePaths` kimliklerle; 8.1.6 paketinde `wasmInstanceRE` yok çünkü özellik 8.2.0'da geldi).
Windows geliştirme makinesi (kullanıcının yerel ortamı) için yerel `npm run dev` açıkken launch-editor kayıtları gerçek (Windows-özel) bir yüzey; CI / prod etkilenmez.

### 3.3 Bizi etkileyen yapılandırma / davranış değişiklikleri
1. **`vite.config.ts` yerel yükleyici uyarısı (8.2.0, #22850)** — CHANGELOG 8.2.0: "**config:** warn features incompatible with native loader in bundle loader (#22850)". 8.3.5 `nativeConfigCompat`: başlık
   "Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:" ve madde "`__dirname` (…). Use `import.meta.dirname` instead"; susturma:
   `VITE_CONFIG_NATIVE_IGNORE_WARNING=true`. 8.1.5'te bu denetim yok (`nativeConfigCompat` sayısı 0). Bizim `vite.config.ts` 3 yerde `__dirname` kullanıyor: `resolve.alias['@shared']`, `resolve.alias.zod`, `server.fs.allow`. `vite` / `vite build` / `vite preview` başlangıcında 3 maddelik sarı uyarı çıkar (hata değil; `loadConfigFromFile` içinde `bundled.nativeIncompatibilities.length > 0` koşulunda `logger.warn`). Vitest aynı Vite yükleyicisiyle `vite.config.ts`'i okuduğundan orada da beklenir (çalıştırılmadığı için DOĞRULANAMADI). Çözüm: `import.meta.dirname` (bundle yükleyici `import.meta.dirname`'i hem 8.1.5'te hem 8.3.5'te `__vite_injected_original_dirname`'e tanımlıyor → güvenli). Not: `scripts/check-security-headers.mjs` yorumlarında `vite.config.ts:46` gibi satır atıfları var (zaten bayat: 46. satır `...(sentryAuthToken ? [`, `build.sourcemap` 71'de); `vite.config.ts` satır sayısı değişirse daha da kayar → kapsam dışı gözlem.
2. **`server.fs.allow` + `?raw` bekçi testleri (`tests/` altında 54 dosya `?raw` / `import.meta.glob` kullanıyor — `firebase-guard`, `sms-guard`, `design-guard` ...; `src`'de yalnız bir yorum satırı `?raw` geçiyor, uygulama koduna `?raw` içe aktarımı yok)**: `transformRequest` içinde `isServerAccessDeniedForTransform(config, id)` ( `rawRE`, `urlRE`, `inlineRE`, `svgRE`) **her iki sürümde de** `checkLoadingAccess` çağırıyor → repo kökünü `server.fs.allow`'a açan mevcut ayar HÂLÂ gerekli ve yeterli. `resolveServerOptions` (allow = `raw?.fs?.allow ?? [workspaceRoot]`) 8.1.5 ↔ 8.3.5 aynı; `fs.deny` varsayılanı aynı (`.env`, `.env.*`, `*.{crt,pem,key,p12,pfx,cer,der}`, `.npmrc`, `.yarnrc.yml`, `**/.git/**`). Değişen: `safeModulePaths` artık kimlik (dosya yolu) saklıyor (GHSA-rq7h için); Windows kısa-ad (`~`) reddi sıkı regex'e indirildi (8.2.2 "reduce Windows 8.3-short-name detection false-positives (#23066)"). Sonuç: uyumlu (kod okuma kanıtı).
   `import.meta.glob` Rolldown'a taşınmış; Rolldown 1.1.5→1.2.15 notlarında ilgili düzeltmeler: "import-glob: escape generated string literals", "handle `./foo/bar` glob pattern the same as `foo/bar`" — bizim kalıplarımız `/src/**/*.{ts,tsx,css,json}` ve `../../../packages/shared/src/**`. `firebase-guard.test.ts` içindeki "kapsama özdenetimi" (glob > 50 dosya bulmalı) ve benzeri öz-testler glob kaymasına karşı doğal kanarya.
3. **`vite preview` (e2e)**: `PreviewOptions` ve `CommonServerOptions` tip bildirimleri 8.1.5 ↔ 8.3.5 **birebir aynı**; yalnız `ServerOptions.watch` tipi (`ServerWatchOptions`) değişti. `e2e/playwright.config.ts` `npm run preview -- --port 4173 --strictPort` aynen çalışır.
4. **`modulepreload` / `check:bundle`**: 8.3.5 `buildHtmlPlugin` etiket üretimi: script `{type, crossorigin, src}`, preload `{rel, crossorigin, href}` — sıra 8.1.5 ile aynı → `check-bundle-budget.mjs` içindeki `scriptRe`/`preloadRe` hâlâ eşleşir. `build.chunkImportMap` **varsayılan `false`, "@experimental"** → HTML'ye satır-içi `<script type="importmap">` eklenmez (CSP `script-src 'self'` ile uyumlu). `build.target` `baseline-widely-available` = `chrome111, edge111, firefox114, safari16.4, ios16.4` (aynı). Önbellek/preload yardımcısı değişiklikleri (8.3.0 #23446, 8.3.2 #23510, 8.3.4 #23662) çalışma-zamanı `__vitePreload` içindir; e2e ile doğrulanır.
5. **Tip bildirimleri**: `vite/client` (`client.d.ts`) ve `types/importMeta.d.ts`, `importGlob.d.ts` 8.1.5 ↔ 8.3.5 aynı → `tsc` (types: `["vite/client"]`) etkilenmez.
6. **Paketleme**: `rolldown ~1.1.5 → ~1.2.14` (+ `@oxc-project/types =0.139.0 → =0.154.0`), `lightningcss ^1.32.0 → ^1.33.0`, `postcss ^8.5.17 → ^8.5.30`, `picomatch ^4.0.5 → ^4.0.7`. Rolldown CHANGELOG 1.2.0–1.2.15'te "breaking" etiketi yok; çok sayıda code-splitting / renamer / CJS-interop düzeltmesi var (chunk dağılımı ve başlatma sırası değişebilir) → **bundle ve `modulepreload` listesi ölçülmeli**. (Aynı girişte Rolldown 1.1.5 ↔ 1.2.14 küçültülmüş boyut farkı yalnız ±30–45 B ölçüldü.)
7. **Tailwind v4**: `@tailwindcss/vite@4.3.3` peer `vite ^5.2.0 || ^6 || ^7 || ^8` → uyumlu. `@tailwindcss/node@4.3.3` `lightningcss` sürümünü **tam 1.32.0'a sabitler**, Vite 8.3.5 `^1.33.0` ister → npm iki kopya kuracak (üstte 1.33.0, `@tailwindcss/node/node_modules` altında 1.32.0; platform ikilileri de çift). Zararsız ama kilit dosyası büyür; kilitte Linux ikililerinin (`lightningcss-linux-x64-gnu` her iki sürümde, `@rolldown/binding-linux-x64-gnu@1.2.14`) bulunduğu elle doğrulanmalı (`npm ci` CI'da Linux'ta koşar; şimdiki kilit 39 platform paketi içeriyor). `tailwindcss` en son sürüm zaten 4.3.3.
8. **Windows**: yerel geliştirme Windows'ta; 8.2.2 kısa-ad düzeltmesi yol içindeki `~` kaynaklı yanlış-pozitifleri azaltır (repo yolu `E:\Proje\Kayıt\…`, `~` yok).
9. **Vitest çapraz riski (Vitest grubunu bağlar)**: Vite 8.3.5 `extractInlineSourceMap` içinde `code.charCodeAt(...)` çağırıyor (8.3.5 notu: "**ssr:** extract inline source maps without a regexp (#23775)"). Vitest'in ana-süreç `ServerModuleRunner`'ı `readFile(result.tmp)`'i **Buffer** döndürüyor → "TypeError: code.charCodeAt is not a function" (issue https://github.com/vitest-dev/vitest/issues/11682, düzeltme PR https://github.com/vitest-dev/vitest/pull/11709 `main`'e 2026-10-24'te birleşti, **henüz yayımlanmadı**; `vitest` dist-tag `latest` hâlâ 5.0.5). Vitest 5.0.5'te `fsModuleCache` varsayılan **açık** (`resolved.fsModuleCache ??= true`) → bu hata tetiklenir (reporter hatası ya da `globalSetup` ithalatı). Vitest 4.1.10/4.1.12'de aynı `readFile(result.tmp)` var ama `experimental.fsModuleCache` varsayılan **kapalı** (`config.experimental.fsModuleCache ?? false`) ve bu depoda açılmamış → tetiklenmez. Kural: **Vite 8.3.5 + Vitest 4.1.x güvenli; Vite 8.3.5 + Vitest 5.0.5 bilinen hatalı** (çözüm: Vite ≤ 8.3.4, ya da Vitest ≥ 5.0.6 çıkınca, ya da kaynak koda göre `fsModuleCache: false` — belgede doğrulanamadı).
10. **`index.html` işleme**: 8.3.0 "html: don't inline preload link targets (#23387)" ve "css: minify style tag (#23183)" — `index.html` yalnız `public/` varlıklarına (`/favicon.*`, `/theme-init.js`) ve tek modül betiğe başvuruyor; satır-içi `<style>`/preload yok → etki yok.
11. **Varlık URL'leri (8.3.0 #22888 `import.meta.ROLLDOWN_FILE_URL_*`)**: `src` içinde JS'ten varlık içe aktarımı / `new URL(..., import.meta.url)` / Worker yok (grep boş); yazı tipleri CSS `url()` ile geliyor → etki yok.

### 3.4 Vite 8.3.x'te açık/yeni sorunlar (GitHub issue taraması, 2026-10-27)
Bizi ilgilendiren yok: vitejs/vite #23894 (nested worker, 8.3.0-beta regresyonu — worker kullanmıyoruz), #23880 (dep optimizer taraması — dev, Svelte/Vue). getsentry/sentry-javascript-bundler-plugins #898 ("no sourcemap found" Rolldown yapay chunk uyarıları, 8.1.5'te de var) ve #953 ("Compatibility with Sentry 11" — Sentry grubunun konusu).

---

## 4. @vitejs/plugin-react 6.0.4 → 6.1.2

Kaynak: https://raw.githubusercontent.com/vitejs/vite-plugin-react/main/packages/plugin-react/CHANGELOG.md
- 6.0.5: "Fixed the react compiler preset filter to be linear".
- 6.1.0 (2026-08-19): "Add experimental native React Compiler support (#1419) ... installing `oxc-transform-react` and enabling it via the `compiler` option".
- 6.1.1: `compiler.logDiagnostics`; React Compiler dönüşümünde sourcemap ortam seçeneği.
- 6.1.2 (2026-10-05): "Fix HMR for compound components (#1484)", "Fix `compiler.logDiagnostics` option not working (#1483) ... requires `oxc-transform-react` >= 0.152 as a peer dependency if you are using the `compiler` option", "Disable refresh for non-jsx with compiler enabled (#1485)".
- Paket farkı (6.0.4 ↔ 6.1.2 `dist/index.js`): yeni `createReactCompilerPlugin` yalnız `opts.compiler` verilirse eklenir (`if (opts.compiler) plugins.unshift(...)`); varsayılan yol aynı: `const refresh = command === "serve" && !opts.compiler` → `compiler` yokken `command === "serve"` (eski davranış).
- package.json: `peerDependencies`: `vite ^8.0.0`, **yeni isteğe bağlı** `oxc-transform-react ^0.152.0`, isteğe bağlı `@rolldown/plugin-babel`, `babel-plugin-react-compiler`; `engines node ^20.19.0 || >=22.12.0`; bağımlılık `@rolldown/pluginutils ^1.0.1` (değişmedi).
- Bizde: `vite.config.ts` `react()` seçeneksiz çağrı; kilitte `babel-plugin-react-compiler`, `@rolldown/plugin-babel`, `oxc-transform-react` YOK → hiçbiri gerekmez. Not: `eslint-plugin-react-hooks@7.1.1`'in `@babel/core` bağımlılığı plugin-react'tan bağımsızdır. `eslint.config.js` yalnız `rules-of-hooks` + `exhaustive-deps` açıyor (React Compiler kuralları kapalı).
- Fast Refresh değişiklikleri yalnız `vite` dev sunucusunda; vitest `server.hmr` kapalı, e2e üretim derlemesi.

---

## 5. react-router 8.3.0 → 8.5.0

Kaynak: https://raw.githubusercontent.com/remix-run/react-router/main/packages/react-router/CHANGELOG.md (8.3.1, 8.4.0, 8.5.0 bölümleri).

### 5.1 Alıntılar ve etki
- **8.5.0 Minor**: "Deprecate React Router's view transition APIs in favor of React's `<ViewTransition>` component, available in React 19.3 and later (#15493) ... Deprecate the `viewTransition` props/options, `useViewTransitionState`, and `NavLink`'s `isTransitioning` render prop and `transitioning` class". Depoda `viewTransition`, `useViewTransitionState`, `isTransitioning`, `startViewTransition` sayısı 0 → etki yok.
- **8.5.0 Patch**: "Declare `@types/react` and `@types/react-dom` as optional peer dependencies" (peer `>=19.2.0`); "Fix router state recovery when updates occur before `RouterProvider` subscribes, including when other subscribers are already attached ... (#15637)" (PR gövdesi: Sentry gibi başka bir dinleyici varken `RouterProvider` hidrasyon yedeğinde kalabiliyordu); "Fix `matchPath` not treating a static segment as optional when it contains characters outside `[\w-]` (#15425)"; "Stop revalidating a fetcher after `fetcher.reset()`" (fetcher kullanımı 0).
- **8.4.0**: "Switch to more granular internal router contexts to avoid unnecessary route component re-renders ... (#15376) ⚠️ This contains some breaking changes to exported `UNSAFE_` contexts, so please review carefully if you are using those unsafe exports" → depoda `UNSAFE_` 0 (src/tests/e2e). "Avoid unintended `document.startViewTransition` calls during initial hydration and `router.revalidate()` calls (#15484)". "Preserve lazy route module import errors during SPA navigations" (yalnız geliştirmedeki `/dev/showcase` rotası `lazy:` kullanıyor). "Deprecate the `createStaticRouter({ branches })`" (kullanmıyoruz).
- **8.3.1** (bizim 8.3.0'ın hemen üstü): "Add additional URL validation on client side navigations/redirects (#15445)"; PR gövdesi: "Programmatic navigations reject unsupported external destinations. Client-side redirects continue to support explicit external destinations." Çalışma zamanında `useNavigate` (`useNavigateUnstable`) ve `<Navigate>` artık `validateNavigationTarget(..., "reject")` çağırıyor (paket farkı: eklenen satır). Bizde tüm hedefler uygulama-içi yol (`Link`/`Navigate`/`navigate` argümanları: `/…`, `?…`; iki dinamik `href` kataloğu da `/…` yolları) ve ayrıca `routes/yonlendirme.ts` `guvenliFrom` `//host`, `/\`, kontrol karakterlerini reddediyor. Memory yönlendirici (testler) için `getNavigatorCurrentUrl` `navigator.createURL("/")` ya da `http://localhost` tabanını kullanıyor → aynı-köken. Etki: yok (testle doğrulanmalı).
  Ayrıca 8.3.1: "Fix `<ScrollRestoration>` leaving `history.scrollRestoration` set to `"auto"` after a bfcache restore (#15397)", "Improve route matching performance for long paths (#15417)".
- **8.3.0** zaten kullanımda: `href`/`generatePath` parametre kodlaması (RFC 3986), `NavLink` pending + sondaki eğik çizgi.

### 5.2 İşlev gövdesi karşılaştırması (8.3.0 ↔ 8.5.0, `dist/production`)
Metin olarak **AYNI**: `useLocation`, `useParams`, `useOutletContext`, `useBlocker`, `useNavigationType`, `useOutlet`, `useHref`, `useResolvedPath`, `useLinkClickHandler`, `useSearchParams`, `createBrowserRouter`, `createSearchParams`, `matchPath`, `generatePath`, `matchRoutes`, `resolveTo`, `explodeOptionalSegments`, `Outlet`, `MemoryRouter`, `createMemoryRouter`, `_renderMatches`, `getSearchParamsForLocation`, `usePrompt`.
**FARKLI**: `useNavigate` (artık `IsDataRouteContext` okur), `useNavigateUnstable` (+ `validateNavigationTarget`), `Navigate` (+ `validateNavigationTarget`), `useRouteError` (`useDataRouterData`), `useNavigation`, `useRouterState`, `useRoutesImpl` (boş `state.matches` için `router.match(location)`), `useScrollRestoration` (+ `usePageShow` bfcache düzeltmesi), `compilePath` (isteğe bağlı statik segment regex'i genişledi), `RouterProvider` (granüler bağlamlar + katman-efektiyle state kurtarma), `createRouter` (yeni `validateNavigationTarget`; `cancelDiscoveryNavigation` ve `pendingPopstateDelta` yalnız `future.unstable_customRouteDiscovery` bayrağıyla; bayraksız `interruptActiveLoads` eski yol).
Önemli: `routes/admin/organizations/index.tsx` ve `tests/routes/admin-organizations.test.tsx` "`setSearchParams`'ın kendi referansı `searchParams` değişince değişir (`useCallback(..., [navigate, searchParams])`)" davranışına bağlı; `useSearchParams` gövdesi 8.5.0'da **birebir aynı** → bu çözümler geçerli kalır.

### 5.3 Depo kullanım haritası (bizi etkiler mi)
| API | Adet (src) | Yer | 8.5.0 etkisi |
|---|---|---|---|
| Link | 70 | geniş | yok (`viewTransition` tip-düzeyi @deprecated, kullanmıyoruz) |
| useNavigate | 35 | geniş | URL doğrulaması (§5.1) — iç yollar, etkisiz |
| useSearchParams | 30 | geniş (+ `routes/admin/organizations/index.tsx` kimlik bağımlılığı) | gövde aynı |
| useLocation / useParams / useOutletContext / Outlet | 20 / 14 / 7 / 9 | geniş | gövde aynı |
| Navigate | 18 | `routes/guards.tsx`, `routes/mfa-gate.tsx`, `routes/giris-sonrasi-kapi.tsx`, `routes/settings/eski-rota-yonlendirmesi.tsx` ... | URL doğrulaması; `state.from` `guvenliFrom` süzgecinden |
| NavLink | 2 | nav | `isTransitioning` kullanılmıyor |
| ScrollRestoration | 1 | `components/layout/app-shell.tsx` (`getKey`) | bfcache `usePageShow` eklendi (iyileştirme) |
| useBlocker | 1 çağrı noktası | `features/settings/components/kaydedilmemis-uyari.tsx` (`KaydedilmemisUyari`); onu tüketenler: `features/lottery/components/basvuru-sihirbazi.tsx`, `features/children/import/components/ice-aktar-sihirbazi.tsx`, `features/distribution/components/dagitim-sihirbazi.tsx`, `features/academic-year` devir sihirbazı, kampüs ayarı sayfası | `useBlocker` gövdesi aynı; `createRouter` blocker alanı yalnız `unstable_customRouteDiscovery` yolunda değişti; test: `tests/routes/lottery-application-sihirbaz.test.tsx` |
| matchPath | 1 | `components/ui/sayfa-sekmeleri.tsx` | `compilePath` genişledi; sekme yolları `?` içermiyor → etkisiz |
| generatePath | 1 | `routes/settings/eski-rota-yonlendirmesi.tsx` | gövde aynı |
| useNavigationType / NavigationType | 1 / 2 | `hooks/use-document-title.ts`, `components/layout/page-container.tsx` | gövde aynı |
| useRouteError | 1 | `routes/kok-hata.tsx` | dahili bağlam değişti, davranış aynı |
| createBrowserRouter / RouterProvider / RouteObject | 1 / 1 / 1 | `routes/router.tsx` (`createAppRouter`), `main.tsx` | `RouterProvider` yeni layout-effect kurtarma + granüler bağlamlar; `react-router` (DOM olmayan) sürümü kullanılıyor — kaynak yorumu: "You *almost always* want to use the version from `react-router/dom` unless you're running in a non-DOM environment" (yalnız `flushSync` seçeneği için; kullanmıyoruz → 8.3.0'daki gibi sorunsuz; kapsam dışı gözlem) |
| createMemoryRouter / MemoryRouter (testler) | — | 147 test dosyası (377 kullanım) / 14 | `RouterProvider`/doğrulama değişikliği → tam vitest ile sınanır |

Veri-router özellikleri (loader/action/fetcher/`future` bayrakları/`useNavigation`/`Form`/`<Await>`): `src` ve `tests`'te 0 (`grep "<Await"` üç eşleşme verir ama hepsi TypeScript `Awaited<…>` yardımcı tipidir: `features/children/import/ayristir.ts`, `routes/lottery/results.tsx` ×2; React Router `<Await>` bileşeni kullanımı yok) → 8.4/8.5'in loader / fetcher / keşif düzeltmelerinin çoğu bizi ilgilendirmez.

### 5.4 Node / CI
- `react-router@8.5.0` `engines.node >=22.22.0` (8.3.0 ile aynı, yani eşik YÜKSELMİYOR); `vite@8.3.5`, `@vitejs/plugin-react@6.1.2` `^20.19.0 || >=22.12.0`. Yerel Node v24.18.0 ✓; CI 22.23.4 ≥ 22.22.0 ✓.
- `actions/setup-node@v7` (workflow'larda `node-version: 22`, `check-latest` verilmemiş): README (https://raw.githubusercontent.com/actions/setup-node/v7/README.md) "The action will first check the local cache for a semver match. If unable to find a specific version in the cache, the action will attempt to download ..." ve `action.yml` `check-latest` varsayılan `false` → `22`, **runner imajının araç önbelleğindeki en yeni 22.x** kurulur, kesinlikle "en son 22.x" değildir. Şu an 22.23.4 geliyor (eşik üstü); imaj geride kalırsa `npm ci` yalnız `EBADENGINE` uyarısı verir (engine-strict kapalı). İyileştirme önerisi (CI grubuna): `check-latest: true` ya da alt sınırlı aralık.

### 5.5 Bilinen sorunlar (8.5.0, 27 Eki)
- remix-run/react-router #15677 (https://github.com/remix-run/react-router/issues/15677, kapalı): 8.5.0'ın yayımlanmış tipleri `lib/dom/global.d.ts` üzerinden global `Document.startViewTransition` aşırı yüklemesi sızdırıyor; yalnız yerel `document.startViewTransition()` sonucunu DOM `ViewTransition` tipine atayan kodda TS2741 verir (skipLibCheck açıkken de). Düzeltme PR #15680 birleşti (2026-10-23) fakat **8.5.1 henüz yayımlanmadı** (`npm view react-router versions` → son 8.5.0). Bizde `startViewTransition` kullanımı 0 → etkisiz.
- #15688/#15685/#15683: `lazy` rota içe aktarma önbelleği, veri yeniden doğrulama — kapalı; loader/lazy-rota kullanmıyoruz.
- Yeni **geçişli bağımlılık** `@remix-run/route-pattern ^0.22.1` (sıfır bağımlılıklı; yalnız `react-router/route-pattern` alt yoluyla ve `future.unstable_routePatternMatching` ile devreye girer, `router.js` yalnız küçük `matcher-route-pattern.preload` kabuğunu içe aktarır) → bundle'a girmez; kilide eklenir. Doğrudan bağımlılık / override EKLEMEZ.

### 5.6 Boyut
Ölçüm §2.5: kullandığımız 18 simge için +1,68 KB gzip (8.3.0 → 8.5.0). 8.4.0'a kıyasla ayrıca ölçülmedi.

---

## 6. Birleşik değerlendirme, sıra ve kapılar

### 6.1 Önerilen sıra (her adım kendi `chore(deps)` commit'i, push yok)
1. **1a — vite 8.3.5 + @vitejs/plugin-react 6.1.2** (+ `vite.config.ts` `__dirname` → `import.meta.dirname`, 3 yer). Güvenlik (6 advisory). Vitest grubu Vitest 5.0.5 seçecekse **önce Vitest kararı** (§3.3-9): ya Vite 8.3.4'e sabitle, ya Vitest ≥ 5.0.6 bekle.
2. **1b — react-router 8.5.0** (bütçeye +1,7 KB; router/guard testleri).
3. **1c — react + react-dom 19.3.1, @types/react 19.3.0, @types/react-dom 19.3.0** — yalnız **bütçe kararı** (260 KB aşılır) sonrası; ya da React'i 19.2.9'da bırak.
- Asgari güvenlik alternatifi: yalnız `vite@8.1.6` (aynı Rolldown/oxc; build hattı değişmez; yerel yükleyici uyarısı çıkmaz).

### 6.2 Kapılar (Fable/Opus yerel koşar; Sonnet `npm run build` koşmaz)
- Her adımdan sonra: `npx tsc --noEmit` (0 hata), `npm run lint` (0), `npm ls --depth=0` uyarısız, kilit dosyasında Linux ikilileri (`@rolldown/binding-linux-x64-gnu@1.2.14`, `lightningcss-linux-x64-gnu` her iki sürüm) → `npm ci --dry-run` benzeri eşzamanlılık kontrolü CI'ya bırakılabilir.
- Hedefli vitest: `tests/ui/overlay.test.tsx`, `tests/components/{app-shell,page-container,yukleme-kapisi,alt-gezinme}.test.tsx`, `tests/routes/{router-hata,guards,callback,eski-yol-yonlendirme,yonlendirme,admin-organizations,veli-portal-layout,lottery-application-sihirbaz}.test.*`, `firebase-guard`/`sms-guard`/`design-guard` (`?raw`), ardından **tam vitest** (527 dosya / 10 273 test).
- `npm run build` → `npm run check:bundle` (≤ bütçe) → `npm run check:headers`; CI'daki ikinci `npx vite build` (VITE_SENTRY_DSN dolu) + `check:bundle`.
- e2e (74 test / 36 spec): özellikle `diyalog-boyut`, `komut-kutusu`, `temel-akis`, `yeni-menusu`, `ayarlar-yonlendirme`.
- `ui:tara` (98 sayfa × 4 genişlik × 2 tema) + soğuk açılış kaplaması sayımı (`role=status` 1 kez) — React 19.3 / RR 8.5 için.
- Dev sunucu duman denemesi: `npm run dev` (Vite 8.3.5; yerel yükleyici uyarısının kalktığını görmek).

### 6.3 Açık sorular / kullanıcı kararı gerekenler
1. Bundle bütçesi: React 19.3.1 (+8,35 KB) ve RR 8.5.0 (+1,68 KB) ile tahmini ilk yükleme ≈ 262,2 KB; `BUDGET_BYTES` 260 KB. Artırılsın mı (§10.4b + §19 kaydı, Dalga 0.5'teki 250→260 emsali) yoksa React 19.2.9'da mı kalınsın?
2. Vitest grubu hangi sürümü seçiyor? 5.0.5 seçilirse Vite 8.3.5 ile bilinen hata (vitest#11682).
3. `vite.config.ts` `__dirname` değişikliği bu grubun görev kartının kapsamına yazılacak mı (3 yer)?
4. Ölçümler gerçek `vite build` ile doğrulanmadı (yasaktı); gerçek rakamı uygulama koşusu ölçer.
5. RR 8.5.0 yalnız 8 günlük ve yayımlanmış tiplerde bilinen bir sızıntı var (etkisiz); daha olgun alternatif 8.4.0 — tercih?

### 6.4 Kapsam dışı gözlemler (düzeltilmedi)
- `scripts/check-security-headers.mjs` yorumunda `vite.config.ts:46` satır atfı bayat (G107 kuralı: simge adı yazılmalı).
- `main.tsx` `RouterProvider`'ı `react-router/dom` yerine `react-router`'dan içe aktarıyor (belgenin önerisi DOM sürümü; yalnız `flushSync` seçeneği için fark eder).
- `@types/node` kilitte yok (tsconfig `types: ["vite/client"]`, `e2e/node-globals.d.ts` yer tutucu); Vite'ın isteğe bağlı peer'ı `@types/node` bu yüzden yüklenmiyor — sorun değil, bilgi.
- react-hook-form #13944 ("useFormState / Controller deep-clone ... since 7.85 (Activity resync)", kapalı) — formlar grubu için not.
- Sentry plugin'i / `@sentry/react@11` uyumu (bundler-plugins #953) başka grupta.

---

## 7. Kaynak listesi
- React: https://raw.githubusercontent.com/facebook/react/main/CHANGELOG.md · https://react.dev/blog/2026/09/09/react-19-3 · https://github.com/facebook/react/releases/tag/v19.3.1 · https://github.com/facebook/react/releases/tag/v19.2.9 · PR'lar: https://github.com/facebook/react/pull/37290 · /pull/36948 · /pull/35117 · /pull/34906 · /pull/37104 · /pull/36980 · /pull/35590 · /pull/35176 · /pull/37845
- npm kayıt defteri: https://registry.npmjs.org/react-dom/19.3.1 · https://registry.npmjs.org/@types/react-dom/19.3.0 · https://registry.npmjs.org/@types/react/-/react-19.3.0.tgz · https://registry.npmjs.org/react-router/8.5.0 · https://registry.npmjs.org/vite/8.3.5 · https://registry.npmjs.org/@vitejs/plugin-react/6.1.2 · https://registry.npmjs.org/rolldown/1.2.14
- Vite: https://raw.githubusercontent.com/vitejs/vite/main/packages/vite/CHANGELOG.md · https://github.com/vitejs/vite/pull/23656 · /pull/23655 · /pull/23775 · advisories: https://github.com/advisories/GHSA-698v-4r3x-3vcv · /GHSA-r825-w8mm-5pxw · /GHSA-587h-7wmj-h5pm · /GHSA-9jrq-w75r-8gcw · /GHSA-rq7h-c2jc-7f22 · /GHSA-vfpm-58rq-9qcg
- Rolldown: https://raw.githubusercontent.com/rolldown/rolldown/main/CHANGELOG.md
- plugin-react: https://raw.githubusercontent.com/vitejs/vite-plugin-react/main/packages/plugin-react/CHANGELOG.md
- React Router: https://raw.githubusercontent.com/remix-run/react-router/main/packages/react-router/CHANGELOG.md · PR'lar https://github.com/remix-run/react-router/pull/15376 · /pull/15445 · /pull/15637 · /pull/15425 · /pull/15680 · issue https://github.com/remix-run/react-router/issues/15677
- Vitest çapraz: https://github.com/vitest-dev/vitest/issues/11682 · https://github.com/vitest-dev/vitest/pull/11709
- setup-node: https://raw.githubusercontent.com/actions/setup-node/v7/README.md · https://raw.githubusercontent.com/actions/setup-node/v7/action.yml

---

## 8. Yeniden üretme komutları (özet)
- Tarballlar: `npm view <paket>@<sürüm> dist.tarball` → `curl -o x.tgz <url>` → `tar -xzf` (scratchpad `ham/tarballs/`).
- Tip farkı: `diff -u _types_react_19.2.17/react/index.d.ts _types_react_19.3.0/react/index.d.ts`.
- İşlev karşılaştırması: `node araclar/islev-karsilastir.cjs <A/dist/production> <B/dist/production> <işlev adları...>`.
- Boyut: `node araclar/sim-bundle.mjs <rolldown index.mjs yolu> <sim dizini>` (React) ve `sim-bundle-ext.mjs` (react-router; react harici).
- Peer taraması: `node araclar/peer-tara.cjs apps/web/package-lock.json '{"react":"19.3.1",...}'`.
- npm audit (salt-okunur): `npm audit --json` → vite 8.0.0–8.1.5, 5 kayıt.
