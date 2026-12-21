# G117 — G116 Açık Kalemleri Uygulama Planı

> **For agentic workers:** Bu plan CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür: Fable kart yazar ve kapıları
> koşar, kod yalnız `fable-opus-sonnet` iş akışındaki Sonnet'lerde yazılır (`Workflow({scriptPath:
> "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})`). Adımlar `- [ ]` ile izlenir.

**Goal:** G116'nın altı açık kalemini kapatmak: giriş yükünü React grubuyla 281,81 → 272,52 KB'ye indirmek,
`vite.config.ts`'yi tip denetimine almak, restore runbook'u ve §12.1'i pinlere eşitlemek, exceljs ve TypeScript 7
kararlarını belgelemek, soğuma turunu 2026-11-05'e kartlamak.

**Architecture:** İki `bagimlilikKosusu: true` koşusu (tek kart, tek Sonnet, build ve `npm install` hakkı):
Koşu 1 bugün (Görev 1 belge devirleri → Görev 2 Rolldown `codeSplitting` grubu → Görev 3 `tsconfig.node.json` +
`@types/node` + bekçi), Koşu 2 soğuma tarihinde. Fable: §10.4b / §16 / §19 ve kapanış raporu.

**Tech Stack:** Vite 8.3.5 (Rolldown 1.2.15 `output.codeSplitting`), TypeScript 6.0.3, `@types/node` 24.19.2,
vitest 5.0.5, Supabase CLI 2.122.0, GitHub Actions (Node 24).

**Spec:** `docs/superpowers/specs/2026-10-29-g117-g116-acik-kalemler-design.md` (K-G117-1…8).

## Global Constraints

- Kararlar: K-G117-1 (a) react grubu, bütçe 296 KB kalır · K-G117-2 (a) `@types/node ^24.19.2` — CLAUDE.md "yeni
  paket önce sorulur" kuralı bu kararla yerine gelir; kart dışında yeni paket / override YOK · K-G117-3 (a) ·
  K-G117-4 (a) · K-G117-5 (a) exceljs korunur · K-G117-6 (a) TS 7 ertelenir · K-G117-7 (a) soğuma turu
  2026-11-05+ · K-G117-8 (a) her koşu kapanışında `dev`'e push. **ONAYLANDI 2026-10-29 — kullanıcı birebir "Hepsi önerilen".**
- Bağımlılık koşusu protokolü (G116 BKP 1–11) aynen: temiz porcelain ile başla; dokunulacak her dosya için
  `git ls-files --eol`; depo dosyaları YALNIZ Edit (önce Read); `package-lock.json`u yalnız npm yazar; argümansız
  `npm install` (argümanlı `npm install <paket>` YASAK — yeni paket package.json satırıyla eklenir); lock numstat
  tavanı; `npm ls`; CI npm paritesi scratchpad aynasında (`npx -y npm@11.19.1 ci --dry-run --ignore-scripts`; ayna
  YALNIZ `git ls-files` ile izlenen dosyalardan, `cp -r` YASAK); tsc; lint; tam vitest ARKA PLANDA (`npx vitest run
  > log 2>&1; echo $? > cikis.txt`); D-G116-1 DSN'li build + `check:bundle`; `check:headers`; `npm audit`; kanıt
  komutları birebir (`; echo`, `|| true`, `| cut` eklenmez).
- D-G116-1 ölçüm komutu: `cd apps/web && VITE_SUPABASE_URL=https://ornek.supabase.co VITE_SUPABASE_ANON_KEY=sahte-anon-anahtar VITE_GOOGLE_GIRIS=1 VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA VITE_SENTRY_DSN=https://00000000000000000000000000000000@o0.ingest.sentry.io/0 npx vite build && npm run check:bundle`.
- Satır sonları (çalışma kopyası): `apps/web/vite.config.ts`, `apps/web/package.json`, `apps/web/tsconfig.json`,
  `docs/runbooks/restore.md` **CRLF** (`i/lf w/crlf`); `teknik-mimari.md` LF; yeni dosyalar LF (git autocrlf
  normalleştirir). Yoruma satır numarası yazılmaz (G107); `it(` başlıkları da.
- Sonnet e2e koşmaz, `npm run build`i yalnız bu bayraklı koşuda koşar (tek kart, paralel build yok).
- Bütçe `BUDGET_BYTES = 296 * 1024` değişmez; ilk yükleme ölçümü `272.52 KB` (kabul aralığı 272,20–272,90).

## Review Focus

1. Gruplamanın yan etki sırasını bozması (ör. tema / i18n / Sentry init sırası) → uygulamada görünmez; kapı: tam
   e2e 74 / 36 + `ui:tara` 98 × 4 × 2 + 320 + soğuk açılış sondası 3 rol (Fable, Koşu 1 sonrası).
2. `@types/node`'un ana programa sızması (`setTimeout` dönüş tipi, `Buffer` çakışması, `e2e/node-globals.d.ts`
   ile çift bildirim) → Görev 3 kabul: `--listFilesOnly` 0 `@types/node/` + bekçi testi.
3. CRLF dosyalarda Edit'in satır sonu / kısmi eşleşme kazası → `git diff --numstat` beklenen satır sayıları.
4. `react-` adlı parçaların çakışması (tabanda `react-*.js` 2,94 KB + `react-dom-*.js`) → kabul: `dist/assets`
   içinde `^react-[A-Za-z0-9_-]+\.js$` tam 1 dosya ve index.html ön yüklemede.
5. `tsconfig.node.json`'ın `extends` ile `include`/`paths` devralması (`include` çocukta tamamen değişir; `paths`
   ebeveyne göre çözülür — deneyde 0 hata) → kabul: `npm run typecheck` 0 + TS2353 sondası.

---

## Koşu 1 — tek kart (bayraklı), Sonnet-A; üç görev sırayla

Çağrı: `Workflow({scriptPath, args: {gorev: "G117 Koşu 1", bagimlilikKosusu: true, plan, kabul, kapsam, yasaklar}})`
— kapsam: `docs/runbooks/restore.md`, `teknik-mimari.md` (yalnız §12.1 iki düzenleme), `apps/web/vite.config.ts`,
`apps/web/package.json`, `apps/web/package-lock.json` (yalnız npm), `apps/web/tsconfig.node.json` (yeni),
`apps/web/tests/types-node-kapsam-bekcisi.test.ts` (yeni), 13 yorumun 10 dosyası (aşağıda). Yasaklar: `.env`,
`.github/`, `supabase/`, `src/` (vite.config dışı), `scripts/check-bundle-budget.mjs`, `tsconfig.json`,
`e2e/node-globals.d.ts`in bildirimleri (yalnız yorum metni değişir), başka paket satırı.

### Görev 1: restore.md pinleri + §12.1 (K-G117-3 / 4)

**Files:** Modify `docs/runbooks/restore.md` (Adım 3), `teknik-mimari.md` (§12.1 iki cümle).

- [ ] **Adım 1 — restore.md:** 11 tarif satırı (`supabase link --project-ref …` 1, `supabase functions deploy` 1,
  `supabase secrets set …` 9) başına `npx -y supabase@2.122.0 ` eklenir; argümanlar birebir kalır. Adım 3 giriş
  paragrafına ("Sırayla (her biri …):" satırından sonra, liste öncesine) tek cümle: "CLI sürümü CLAUDE.md'deki
  pinle aynıdır (bugün `supabase@2.122.0`); pin değişince bu tarifler de güncellenir."
- [ ] **Adım 2 — teknik-mimari §12.1:** (a) "`actions/upload-artifact@v4` ile 30 gün artifact" → `@v7`; (b) Node
  cümlesinde "runner toolcache 24.21.0; paketli npm 11.19)" → "runner toolcache 24.21.0 — push 3 koşusu
  2026-10-28'de 24.22.1 / npm 11.19.1, imaj güncellendikçe değişir; paketli npm 11.19)".
- [ ] **Kabul (Git Bash, depo kökü):**
  - `grep -c -E '^\s+supabase (link|functions deploy|secrets set)' docs/runbooks/restore.md` → **0** (taban 11)
  - `grep -c -E '^\s+npx -y supabase@2\.122\.0 (link|functions deploy|secrets set)' docs/runbooks/restore.md` → **11** (taban 0)
  - `git diff --numstat -- docs/runbooks/restore.md` → eklenen 12, silinen 11; `git ls-files --eol docs/runbooks/restore.md` → `i/lf w/crlf` aynen
  - `grep -c 'upload-artifact@v4' teknik-mimari.md` → **2** (taban 3; kalan §19 2026-09-05 ve 2026-10-28 G116 KAPANIŞ satırları) · `grep -c 'upload-artifact@v7' teknik-mimari.md` → **3** (taban 2: §12.2a G62 + §19 2026-10-29 G117 satırı) — **düzeltme 2026-10-29 (koşu sonrası, Opus bölme notu 1 + Fable bulgusu):** ilk yazımdaki "1 (taban 2)" / "1 (taban 0)" tabanları yanlış ölçülmüştü; §12.1 kapsamında ölçüm (`sed -n '/^### 12\.1 /,/^### 12\.2 /p'`) v4 1 → 0, v7 0 → 1 doğru.
  - `grep -c 'push 3 koşusu 2026-10-28' teknik-mimari.md` → **1** (taban 0) · `git diff --numstat -- teknik-mimari.md` → 2 / 2 · `tr -cd '\r' < teknik-mimari.md | wc -c` → 0
  - `node .claude/araclar/tablo-tara.js teknik-mimari.md` → 0 / 0 / 0; satır-atıf bekçisi (`cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts`) yeşil

### Görev 2: giriş yükü — `react` grubu (K-G117-1)

**Files:** Modify `apps/web/vite.config.ts` (yalnız `build` bloğu).

- [ ] **Adım 1:** `sourcemap: sentryAuthToken ? true : undefined,` satırının altına spec §4.1'deki yorum + `rolldownOptions`
  bloğu (regex `test` değeri birebir: `/node_modules[\\/](react|react-dom|scheduler|react-router|@remix-run)[\\/]/`).
- [ ] **Adım 2 — ölçüm:** D-G116-1 komutu → `Toplam (ilk yükleme) : 272.52 KB` (kabul 272,20–272,90);
  `grep -o 'rel="modulepreload"' apps/web/dist/index.html | wc -l` → **19** (taban 50);
  `ls apps/web/dist/assets | grep -c -E '^react-[A-Za-z0-9_-]+\.js$'` → **1** (taban 1 + ayrıca `react-dom-*`; kabul: `grep -c -E '^react-dom-'` → 0);
  `grep -c 'react-' apps/web/dist/index.html` ≥ 1 (ön yüklemede); `ls apps/web/dist/assets | grep -c '\.js$'` → 393 ± 5 (bilgi).
- [ ] **Adım 3:** `npm run check:headers` 0 · `npx tsc --noEmit` 0 · `npm run lint` 0 · `git diff --name-only` bu görevde yalnız `apps/web/vite.config.ts`;
  `git diff --numstat -- apps/web/vite.config.ts` → eklenen 19 ± 2, silinen 0; `git ls-files --eol apps/web/vite.config.ts` → `i/lf w/crlf`.
- [ ] **Yasak:** `BUDGET_BYTES`, `check-bundle-budget.mjs`, `minSize` / `priority` / `strictExecutionOrder` eklenmez
  (**düzeltme 2026-10-29:** yapılandırma ANAHTARI olarak, yani yorum dışı satırlarda — zorunlu §4.1 yorumu bu adları
  bilerek anar; ölçüm `grep -v -E '^\s*//' apps/web/vite.config.ts | grep -c -E 'minShareCount|minSize|priority|strictExecutionOrder|experimentalInlineCommonChunks'` → 0).

### Görev 3: `vite.config.ts` tip denetimi (K-G117-2)

**Files:** Modify `apps/web/package.json`, `apps/web/package-lock.json` (npm), Create `apps/web/tsconfig.node.json`,
Create `apps/web/tests/types-node-kapsam-bekcisi.test.ts`, Modify (yalnız yorum) `apps/web/e2e/helpers/totp.ts`,
`apps/web/e2e/node-globals.d.ts`, `apps/web/tests/e2e-fikstur-deseni.test.ts`, `apps/web/tests/e2e-import-zinciri-bekcisi.test.ts`,
`apps/web/tests/emails-sablon-paritesi.test.ts`, `apps/web/tests/features/beacon.test.ts`,
`apps/web/tests/features/data-export-paketler.test.ts`, `apps/web/tests/firebase-guard.test.ts`,
`apps/web/tests/shared/inter-font-bekcisi.test.ts`, `apps/web/tests/shared/use-locations-mock-bekcisi.test.ts`.

**Interfaces:** `scripts.typecheck = "tsc --noEmit && tsc -p tsconfig.node.json --noEmit"`; `tsconfig.node.json`
spec §4.2 içeriğiyle birebir; bekçi dosyası `describe('types-node kapsam bekçisi')`.

- [ ] **Adım 1 — package.json:** devDependencies'e `"@types/node": "^24.19.2",` (`@testing-library/user-event` satırının
  hemen altına; `@types/react` üstüne); `typecheck` betiği güncellenir; `build` değişmez.
- [ ] **Adım 2 — `npm install` (argümansız, `apps/web` içinde)** → `package-lock.json`a `node_modules/@types/node`
  (24.19.2) + `node_modules/undici-types` (7.24.x) girer. Kabul: `git diff --numstat -- apps/web/package-lock.json`
  eklenen ≤ 40, silinen ≤ 5; `npm ls @types/node undici-types` → `@types/node@24.19.2` üst düzey + `@fast-csv/format`
  altındaki `@types/node@14.18.63` aynen; `npm audit` → 2 orta (uuid, exceljs) değişmedi.
- [ ] **Adım 3 — tsconfig.node.json** (spec §4.2 birebir; yorum satırları JSONC, tsc kabul eder).
- [ ] **Adım 4 — önce kırmızı:** `vite.config.ts`te `authToken: sentryAuthToken,` altına geçici `olmayanSecenek: true,`
  → `cd apps/web && npx tsc -p tsconfig.node.json --noEmit` → **exit 2, `error TS2353`** (kanıt: çıktı ilk satırı);
  sondayı geri al; `git diff -- apps/web/vite.config.ts` yalnız Görev 2 hunk'ını gösterir.
- [ ] **Adım 5 — yeşil:** `npm run typecheck` → exit 0; `npx tsc -p tsconfig.node.json --noEmit --listFilesOnly | wc -l` ≈ 487 (bilgi);
  `npx tsc --noEmit --listFilesOnly | grep -c '@types/node/'` → **0** (sızıntı yok).
- [ ] **Adım 6 — bekçi testi** `apps/web/tests/types-node-kapsam-bekcisi.test.ts` (node projesi; dosyalar `?raw`
  ile okunur — `tests/firebase-guard.test.ts` kalıbı; `node:fs` KULLANILMAZ): (1) `tsconfig.json` `types` ===
  `["vite/client"]`; (2) `tsconfig.node.json` `extends` `./tsconfig.json`, `types` `["node"]`, `include`
  `["vite.config.ts"]`; (3) `package.json` devDependencies `@types/node` tanımlı ve `scripts.typecheck`
  `tsc -p tsconfig.node.json --noEmit` içerir; (4) öz-sınama: bellek içi bozulmuş varyantlar (types'a `"node"`
  eklenmiş ana tsconfig; include'a `"src"` eklenmiş node tsconfig) denetimden geçemez. JSONC yorumlarını ayıklayan
  küçük yardımcı testin içinde. `npx vitest run tests/types-node-kapsam-bekcisi.test.ts` → ≥ 4 test yeşil.
- [ ] **Adım 7 — 13 yorum:** `git grep -n -F '@types/node' -- apps/web ':!apps/web/package-lock.json'` (taban 13 anma /
  10 dosya; **düzeltme 2026-10-29:** ilk yazımda `apps/web` `--`'den ÖNCE yazılmıştı — git onu revizyon sayar,
  `fatal: unable to resolve revision: apps/web` verir; yol belirteçleri `--`'den SONRA gelir). Paketin depoda / devDependency'de / node_modules'ta OLMADIĞINI söyleyen her ifade → "`@types/node`
  yalnız `tsconfig.node.json` (vite.config.ts) programında; ana programın `types` listesinde değil (G117)". Ana
  programın Node tipi taşımadığını / shim'in dar olduğunu söyleyen cümleler aynen kalır. Kabul:
  `git grep -n -i -E '@types/node.{0,80}(depoda yok|devdependency değil|node_modules/@types/node. yok)' apps/web` → **0** (taban 3 — regex 13 anmanın yalnız üçünü yakalar; kalan 10 için Opus okur);
  rapor: 13 satırlık karar tablosu (değişti / aynen, gerekçe); yorum dışı kod satırı değişmez (`git diff --numstat`
  her dosyada eklenen = silinen).
- [ ] **Adım 8 — kapılar (BKP):** `npm run lint` 0 · `npm run typecheck` 0 · tam vitest arka planda → 532 dosya
  (531 + bekçi) hepsi geçer · D-G116-1 build + `check:bundle` 272,52 KB (Görev 2 etkisi aynen) · `check:headers` 0 ·
  parite `npx -y npm@11.19.1 ci --dry-run --ignore-scripts` 0 (ayna `git ls-files` ile).

### Koşu 1 — Opus denetimi

Rapor okumakla yetinmez: `git diff --name-only` sahipliği; `git ls-files --eol` dört CRLF dosyası; Görev 1–3
grep'leri; D-G116-1 build + `check:bundle` kendisi koşar; `npm run typecheck`; TS2353 sondasını kendisi tekrarlar
ve geri alır; `--listFilesOnly` sızıntı ölçümü; bekçi testi + öz-sınama; 13 yorumun her birini okur; lock
numstat; `npm ls`.

### Koşu 1 — Fable (koşu sonrası)

- [x] Commit 1 `docs(runbook): restore.md Supabase CLI tarifleri 2.122.0 pinli (11 satır) + §12.1 upload-artifact v7 / Node 24.22.1 notu (G117 Görev 1)` — dosyalar: restore.md, teknik-mimari.md. (`8cadafb8`)
- [x] §10.4b revizyon paragrafı (2026-10-29: react grubu, ölçüm tablosu özeti, bütçe 296 kalır) + §19 K-G117 satırı
  → Commit 2 `chore(web): giriş yükü — React çekirdeği + react-router tek parçada (Rolldown codeSplitting; DSN'li 281,81 → 272,52 KB, ön yükleme 50 → 19) (G117 Görev 2)` — vite.config.ts + teknik-mimari.md.
- [x] (`f7e62f63`) · Commit 3 `chore(web): vite.config.ts tip denetimi — tsconfig.node.json + @types/node ^24.19.2 + typecheck betiği + kapsam bekçisi (G117 Görev 3)` — package.json, lock, tsconfig.node.json, bekçi, 8 yorum dosyası (**düzeltme 2026-10-29:** 10 değil 8 — `e2e-fikstur-deseni` ve `e2e-import-zinciri-bekcisi` "dar shim" ifadeleri G117 sonrasında da doğru, değişmedi).
- [x] (`88f50afa`) · Kapılar (hepsi yeşil — değerler koşu kaydı tablosunda): `VITE_GOOGLE_GIRIS=1 npm run build` + `check:bundle` (DSN'siz ≈ 271,5; ölçülen 271,90) + `check:headers` · lint · typecheck ·
  tam vitest · önizleme 4173 · Supabase yığını (`npx -y supabase@2.122.0 status`; gerekirse `db reset` → `test db`) →
  tam e2e 74 / 36 · `ui:tara --tema=acik|koyu` + `--w=320` · soğuk açılış sondası (`g116-k10-soguk/soguk-acilis.mjs`, 3 rol) ·
  §16 exceljs notu + §19 K-G117-5 / 6 satırları (docs commit).
- [x] Push 4 (`git push origin dev`) → `ci` + `saas-e2e` izlenir; CI `check:bundle` 272,52 KB (DSN'li adım) kaydedilir.
  **YAPILDI 2026-10-29 14:15Z** (`dd5d8cb1..60d71399`, 7 commit): `ci` 40889698014 YEŞİL 19 dk 55 s (Node 24.22.1;
  `check:bundle` DSN'siz 271,91 / DSN'li 272,52 ≤ 296; pgTAP 149 / 7 197) · `saas-e2e` 40889855992 YEŞİL 11 dk 53 s
  (74 / 74, 7,5 dk) — **düzeltme:** `saas-e2e` yalnız `workflow_dispatch`tır ("otomatik" yanlıştı), elle tetiklendi.

## Koşu 2 — soğuma turu (2026-11-05 veya sonrası; kullanıcı "soğuma turunu başlat" deyince)

Tek kart, `bagimlilikKosusu: true`, Sonnet-A.

**Ön ölçüm 2026-10-30** (kullanıcı "G117 soğuma turuna başlayalım" dedi; AskUserQuestion → "Bekle: tek koşu 5 Kasım+", **K-G117-7 (a)
TEYİT**): soğuma kuralı bugün yalnız `react-hook-form` 7.91 (10-23), `@hookform/resolvers` 6.0.2 ve Sentry 11.9 (10-23) için
sağlanıyor; Sentry 11.10 (10-28) → 11-04 · TanStack 5.105 (10-26) → 11-02 · netlify 27.15 (10-27) → 11-03, **27.16 (10-29) → 11-05** ·
lucide 1.62 / 1.63 / 1.64 → 11-03 / 11-04 / 11-05, **1.65 (10-30) → 11-06**. 5 Kasım hedefinde netlify `27.16.0` (27.15.0 yerine), lucide
`~1.64.0` (1.65 için 6 Kasım). Koşu günü yeniden ölçülür. Kod dokunulmadı.

- [ ] **Adım 0 — ölçüm (koşu günü, Fable kartı yazmadan):** `npm view <paket> time --json` ile hat ilk yayın
  tarihleri; hedef = ilk yayını ≥ 7 gün olan en yeni hat; daha genç hat varsa tilde. Beklenen (2026-11-05):
  `@sentry/react` + `@sentry/vite-plugin` `~11.10.0` · `@tanstack/react-query` `~5.105.0` · `lucide-react` `~1.64.0` ·
  `react-hook-form` `~7.91.0` · `@hookform/resolvers` `npm update @hookform/resolvers` (6.0.2) · `netlify@27.16.0` (ön ölçüm 10-30: 27.16 hattı 10-29 → 11-05)
  (`saas-deploy.yml` deploy satırı + yorum) · argümansız `npm update` (geçişli) · TypeScript değişmez (K-G117-6).
- [x] **K-G117-9 ONAYLANDI 2026-10-30 (AskUserQuestion "Evet, Koşu 2 kartına ekle"; Koşu 1 Fable bulgusu):** `apps/web/tests/https-guard.test.ts` içindeki bayat
  "Node tip paketi bu depoda YOK" yorumu (1 satır; `@types/node` dizesini içermediği için Koşu 1 envanterine girmedi,
  kart dışında kaldı) bu kartın dosya listesine eklenir — kanonik ifade: «`@types/node` ana programın `types` listesinde
  değil (yalnız `tsconfig.node.json` programında — G117)»; yalnız yorum satırı, kod değişmez.
- [ ] **Kabul:** BKP 1–11; **sızıntı ölçümü (Koşu 1 Fable bulgusu — kalıcı bekçi yalnız `types` yapılandırmasını ölçer;
  bir bağımlılığın d.ts'indeki `/// <reference types="node" />` yolu paket kuruluyken sessiz sızar, bu yüzden her paket
  güncellemesinde ölçülür):** `cd apps/web && npx tsc --noEmit --listFilesOnly | grep -c '@types/node/'` → 0;
  `npm outdated` → yalnız soğumamış hatlar + typescript; `npm audit` ≤ 2 orta; tam vitest;
  Sentry testleri (`tests/lib/sentry*.test.ts`) ve `sentry-data-collection` yeşil; form testleri (RHF) yeşil;
  lucide: değişen ikon listesi (`g116-k8-ikon` araçları, Fable) görselle kullanıcıya; D-G116-1 ≤ 296 KB (beklenen
  ≈ 272–275); EF `npx -y deno@2.9.6 check` etkilenmez (supabase-js değişmiyor); **K-G117-9:**
  `grep -c 'Node tip paketi bu depoda YOK' apps/web/tests/https-guard.test.ts` → 0, o dosyada `git diff --numstat` 1 / 1 (yalnız
  yorum satırı), `npx vitest run tests/https-guard.test.ts` yeşil.
- [ ] Fable: commit `chore(deps): soğuma turu — Sentry ~11.10.0, TanStack ~5.105.0, lucide ~1.64.0, RHF ~7.91.0, resolvers 6.0.2, netlify 27.16.0 (G117 Koşu 2)` (sürümler koşu günü ölçümüne göre yazılır);
  kapılar (Koşu 1 ile aynı; e2e dahil); §19 satırı; push 5; CI izleme.

## Kapanış (Fable)

- [ ] `docs/audit/117-g116-acik-kalemler.md` (koşu tablosu, kapı değerleri önce / sonra, kararlar, dersler, açık
  kalemler: TS 7 yeniden değerlendirme koşulu, exceljs değiştirme projesi, soğuma takvimi) + §19 kapanış satırı +
  hafıza (`g116-bagimlilik-yukseltme.md` açık kalemler kapandı; yeni `g117-acik-kalemler.md`).

## Koşu kayıtları (Fable; her koşu sonunda)

| Koşu | Workflow | Sonuç | Kapılar | Fable bulguları / devir | Commit |
|---|---|---|---|---|---|
| 1 (2026-10-29) | `wf_7975843b-494` — bayraklı tek kart, Sonnet-A; Opus denetimi tüm kanıtları yeniden üretti (TS2353 sondası bellek içi) | **kabul, tur 0** | typecheck 0 · lint 0 · `VITE_GOOGLE_GIRIS=1 npm run build` 0 · DSN'siz `check:bundle` 271,90 / 296 (koşu içi DSN'li 272,52; modulepreload 19; tek `react-*.js` 96,96 KB; react-dom parçası 0) · `check:headers` 0 · tam vitest 532 / 10 297 (108 s) · Supabase `stop` + `start` + `db reset` (edge_runtime konteyneri gelmemişti) → tam e2e 74 / 36 spec (5,5 dk) · `ui:tara` 98 sayfa × 320 / 375 / 768 / 1280 × 2 tema: yatay taşma 0, h1≠1 0, <12 px yazı 0, kırpılan eylem 0, hata 0; başlık atlaması 5 ve yönetici 1280 px 385 küçük hedef = dalga 1 kapanış tabanı · soğuk açılış sondası 3 rol × (0 / 400 ms) kaplama 1 / 1 / 1, hata 0 | 7 düşük Fable bulgusu: (1) G1 v4 / v7 tabanları (gerçek 3 → 2, 2 → 3) ve (2) G2 "0 kez" ölçütü (yorum dışı) planda düzeltildi; (3) envanter komutunda yol `--`'den sonra + Commit 3 "10 yorum dosyası" → 8; (4) `tests/https-guard.test.ts` bayat yorumu kart dışı → **K-G117-9 önerisi (Koşu 2 kartı), onay bekliyor**; (5) Sonnet rapor sayıları 55 → 53 paket, 14 → 13 satır (sonuç etkilenmedi); (6) kalıcı bekçi geçişli `reference types="node"` sızıntısını ölçmez → Koşu 2 kabulüne listFilesOnly ölçümü eklendi; (7) §12.1 typecheck iki program notu Fable yazdı. Devir 0. | `8cadafb8` (Görev 1) · `f7e62f63` (Görev 2 + §10.4b) · `88f50afa` (Görev 3 + §12.1 notu) · docs commit (plan düzeltmeleri, exceljs K-G117-5 notu, tasarım EF eki, §19 satırı) |
