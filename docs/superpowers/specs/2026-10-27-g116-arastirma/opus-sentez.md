# G116 — Bağımlılık yükseltmesi: Opus denetim ve sentez raporu

Tarih: 2026-10-27 · HEAD `114e2efa` (dal `dev`, çalışma ağacı temiz) · Yazan: Opus 5.5 (denetçi + sentezci)
Kapsam: YALNIZ araştırma. Depo, registry ve web salt-okunur kullanıldı; kurulum, build, test, depo dosyası değişikliği ve git durum değişikliği YAPILMADI.
Ölçüm betikleri ve ara çıktılar: `C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/acfe6497-e824-4e86-821d-92fbd5047bfa/scratchpad/opus-sentez-calisma/` (boyut simülasyonları yalnız scratchpad'e kopyalanmış paket dizinleri üzerinde, depodaki Rolldown 1.1.5 ile; hiçbir paket kodu çalıştırılmadı).
Girdi: 8 Sonnet notu (`a-typescript.md` … `h-arac-zinciri.md`). A grubunun şemalı özeti boş döndü (`gerekce: "x"`, `dosyaYolu: "x"`); A sentezi `a-typescript.md` notundan yapıldı.

---

## 0. Yönetici özeti

1. Karar belirleyici iddiaların büyük çoğunluğu birincil kaynaktan DOĞRULANDI (ayrıntı §3). Çürütülen ya da düzeltilen iddialar:
   - (C) "Bütçe kıyas tabanı olarak CI değeri (224,92 KB) esas alınsın" — YANLIŞ; CI derlemesi temsilî değil (aşağıda madde 2).
   - (F) "Radix başlangıç yükünde YOK" — YANLIŞ; Slot + compose-refs + Primitive giriş yükünde (~1,75 KiB).
   - (F) sonner (+0,6…1,0 KB) ve TanStack (−1,0…−1,6 KB) tahminleri abartılı; simülasyon +0,21 / −0,17 KiB.
   - (H) "ubuntu-latest 26.04'e kayacak, Supabase CLI ↔ Docker 29 ölçülmedi" — kayma ZATEN olmuş; 2026-10-27 CI ve deploy `Image: ubuntu-26.04` (Docker 29.4.2) üzerinde CLI 2.116.0 + pgTAP 149/7197 ile yeşil.
   - (C) Yedek hat `10.76.2` → v10 dist-tag artık `10.77.1` (bugün yayımlandı).
   - (Görev metni) CI Node `22.23.4` → fiilen `22.23.3` (toolcache).
2. **EN KRİTİK ÇAPRAZ BULGU — bütçe kapısının kör noktası.** `saas-ci.yml` içindeki `npm run build` adımı `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` olmadan koşuyor (iş env'inde yalnız `SUPABASE_CLI` ve `DENO_VERSION` var). `src/lib/supabase.ts` bu durumda koşulsuz `throw`'a dönüşür, `createClient` ölü kod olur, supabase-js'in ~100 KB hamı paketten düşer. Sonuç: CI `check:bundle` 224,92 KB ölçer; prod-benzeri derleme (yerel `.env` ile ve canlı deploy) 252,11 KB'tır. Canlı deploy günlüğünde (koşu 40458547777) supabase parçası 204,75 kB (52,62 kB gzip), CI'da 101,53 kB (23,54 KB gzip). Yani CI kapısı ~27 KB eksik ölçüyor; yükseltmelerden sonra canlı paket 260 KB'ı aşarken CI yeşil kalabilir.
3. **Kümülatif bütçe:** tüm hedef sürümler uygulanırsa prod-benzeri ilk yükleme ≈ **274 KiB** (Rolldown simülasyonları: React 19.3.1 +8,34 · zod 4.6.7 +6,07 · supabase-js 2.118.0 +2,61 · RHF 7.91.0 +2,38 · RR 8.5.0 +1,67 · lucide 1.62.0 +0,82 · sonner 2.0.8 +0,21 · TanStack 5.105.0 −0,17 KiB). React 19.3 olmadan ≈ 266 KiB; React ve zod olmadan ≈ 260 KiB. **260 KB bütçe her senaryoda sınırda ya da aşılıyor → bütçe kararı koşulardan ÖNCE alınmalı.**
4. **TypeScript 7:** düz yükseltme kırıcı (typescript-eslint peer `<6.1.0`; TS ≥ 7 görünce içe aktarımda `throw`). Tek yol iki yeni bağımlılık girdili alias düzeni. Öneri: **ERTELE** (TS 6.0.3'te kal).
5. **Peer / engines:** 93 hedef-peer denetimi 0 hata; kilit genelinde 193 denetimde tek hata kümesi eski Radix iç pinleri (Radix'in atomik yükseltilmesi zorunluluğunu kanıtlar). Tüm hedefler Node 22.23.3 / 24.18.0 / 24.21.0 ile uyumlu.
6. **Hiçbir Sonnet'in ele almadığı süreç riskleri:** (a) iki Sonnet paralel çalışırken `npm install` paylaşılan `node_modules`'u değiştirir → bağımlılık koşuları TEK KARTLI olmalı (betik `minItems: 1` destekliyor); (b) "depo dosyası yalnız Edit" kuralı, npm'in ürettiği `package-lock.json` ile çelişir → açık istisna gerekir; (c) kilit yerelde npm 11.16.0 ile (npm/cli#10043 ve #9846'nın etkilediği aralık) üretilip CI'da npm 10.9.x ile tüketiliyor → her bağımlılık koşusunda CI npm'iyle `npm ci --dry-run`; Vite 8.3.5 lightningcss'i ikiye bölerek (1.33.0 üstte, 1.32.0 `@tailwindcss/node` altında) iç içe opsiyonel platform girdileri doğurur — açık npm hatasının deseni.
7. **Önerilen sıra:** K0 ölçüm/bütçe kapısı → K1 geliştirme yamaları + güvenlik kilit yenilemesi → K2 Playwright → K3 Vite → K4 Vitest 5 → K5 zod → K6 düşük riskli çalışma zamanı minörleri → K7 RHF + resolvers → K8 Radix ×13 → K9 sonner → K10 lucide → K11a/b Sentry → K12 React 19.3 + RR 8.5 → K13 Supabase CLI → K14 CI Node 24 (+ netlify pini). Ertelenen: TS 7, Deno 2.9.8, uuid override.

---

## 1. Yöntem

| Yol | Ne için |
|---|---|
| `npm view …` (registry meta) | sürüm, dist-tags, peer, engines, bağımlılık |
| `gh api` (yalnız GET) | issue/PR/release durumu, advisory aralıkları, compare |
| `curl` (raw.githubusercontent / unpkg / registry) | CHANGELOG, MIGRATION.md, `.d.ts`, `package.json`, Dockerfile, CLI kaynak dosyaları |
| WebFetch | TS 7.0 duyurusu, Vitest göç kılavuzu |
| Depo okuma (grep/cat/node -e, salt-okunur) | kullanım, tsconfig, workflow, kilit, yerel `dist/` |
| CI/deploy günlükleri (Sonnet'lerin indirdiği `ham/ci-log-40455774796.txt`, `ham/deploy-log-40458547777.txt`) | gerçek Node/imaj/bundle değerleri |
| Rolldown simülasyonu (`araclar/sim-bundle*.mjs`, depodaki Rolldown 1.1.5, `minify: true`, gzip -9) | eski/yeni paket boyut farkı |

Simülasyonun güvenilirliği: supabase-js 2.110.9 simülasyonu 51 956 B gzip verdi; yerel gerçek `dist/assets/supabase-Brav7f1p.js` 51 959 B. Sapma 3 bayt.

---

## 2. Çapraz bulgular

### 2.1 Bütçe tabanı: CI ile prod farkı (kanıt zinciri)

| Kanıt | Değer |
|---|---|
| Yerel `dist/` (08:03, 114e2efa öncesi son build, `.env` ile) ilk yükleme | 252,11 KiB; `supabase-Brav7f1p.js` 199,59 KiB ham / 50,74 KiB gzip |
| CI koşu 40455774796 `npm run build` + `check:bundle` | 224,92 KB; `supabase-CqowrU90.js` 101,53 kB ham / 23,54 KB gzip |
| CI aynı koşu DSN'li `npx vite build` + `check:bundle` | 225,64 KB; supabase parçası aynı (23,54) |
| Deploy koşu 40458547777 (env: `VITE_SUPABASE_URL`, `VITE_GOOGLE_GIRIS=1`, Turnstile, DSN) | `supabase-5yndhhxq.js` 204,75 kB ham / 52,62 kB gzip (canlı paket ≈ yerel) |
| Diğer 22 giriş parçası (yerel vs CI) | birebir aynı (toplam fark yalnız supabase parçası: 27,2 KiB) |
| Neden | `saas-ci.yml` build adımında Supabase env yok → `src/lib/supabase.ts` `if (!url) throw` koşulsuz → `createClient` ölü kod → Rolldown supabase-js'i budar |

Sonuç: Bütçe kararlarında taban **252,11 KiB** (prod-benzeri) kullanılmalı. CI kapısı bugünkü hâliyle supabase-js büyümesini hiç görmez ve tüm yükseltmelerden sonra ≈ 244 KB ölçerken canlı paket ≈ 274 KB olur. Ayrıca deploy işi `check:bundle` koşmuyor; canlı paketin bütçesi hiçbir CI adımında ölçülmüyor.
Öneri (K0): CI build adımlarına gizli olmayan sahte `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (DSN adımındaki sahte DSN emsali) ve prod bayrakları (`VITE_GOOGLE_GIRIS=1`, sahte Turnstile anahtarı) eklenir.

### 2.2 Kümülatif ilk yükleme tahmini (prod-benzeri, DSN'siz)

| Değişiklik | Eski → yeni gzip (B) | Fark (KiB) | Kaynak |
|---|---|---|---|
| react + react-dom + scheduler 19.2.8 → 19.3.1 | 59 263 → 67 799 | +8,34 | sim (E'nin dizini, yeniden koşuldu) |
| react-router 8.3.0 → 8.5.0 (kullanılan 18 simge) | 30 986 → 32 696 | +1,67 | sim (yeniden koşuldu) |
| @supabase/supabase-js 2.110.9 → 2.118.0 (`createClient` + hata sınıfları) | 51 956 → 54 628 | +2,61 | sim (bu rapor) |
| zod 4.4.3 → 4.6.7 (temsilî kullanım + `z.config(tr())`) | 19 499 → 25 715 | +6,07 | sim (bu rapor); tüm ad alanı +27,2 |
| react-hook-form 7.83.0 → 7.91.0 | 12 460 → 14 899 | +2,38 | sim (bu rapor); RHF giriş paketinde (index parçası) |
| lucide-react 1.27.0 → 1.62.0 (çalışma zamanı + 11 ikon) | 1 702 → 2 543 | +0,82 | sim (bu rapor) |
| sonner 2.0.7 → 2.0.8 | 9 039 → 9 256 | +0,21 | sim (bu rapor) |
| @tanstack/react-query 5.101.4 → 5.105.0 | 11 524 → 11 345 | −0,17 | sim (bu rapor) |
| tailwind-merge, Radix Slot/Primitive, Rolldown 1.2.14 | — | ≈ +0,3 | Sonnet tahminleri, ölçülmedi |
| **Toplam** | | **≈ +22,2 → ≈ 274,3 KiB** | gzip toplamsal değildir; gerçek değer build ile ölçülür |

Senaryolar: React 19.2.9'da kalınırsa ≈ 266 KiB; React + zod hariç ≈ 260 KiB; canlıda DSN açık olduğundan +0,7 KiB.

### 2.3 Peer ve engines

- Hedef sürümlerin kendi `peerDependencies`'i birbirine karşı: 93 denetim, 0 hata (`opus-sentez-calisma/hedefler.json`).
- Kilitteki mevcut paketlerin aralıkları hedeflere karşı (E'nin `peer-tara.cjs`'i, tüm grupların hedefleriyle): 193 denetim; yalnız 7 hata, hepsi eski Radix paketlerinin `@radix-ui/react-slot` için TAM `1.3.3` pini → 13 Radix paketi birlikte yükselmezse çift kopya kalır (F'nin atomiklik iddiasının bağımsız kanıtı).
- Engines (npm view): jsdom 30.1.3 `^22.22.2 || ^24.15.0 || >=26`, react-router 8.5.0 `>=22.22.0`, undici 8.12.3 `>=22.19.0`, vitest 5.0.5 `^22.12 || ^24 || >=26`, eslint 10.13.0 `^20.19 || ^22.13 || >=24`, @sentry/* 11.9.0 `>=20.19 <22 || >=22.12 <23 || >=23.2`, vite 8.3.5 / plugin-react 6.1.2 `^20.19 || >=22.12`, netlify 27.14.3 `>=22.13`, supabase-js 2.118.0 `>=22`. CI 22.23.3, yerel 24.18.0, CI'da Node 24 seçilirse 24.21.0 → hepsi uyumlu.

### 2.4 Kilit dosyası, npm sürümü, satır sonları

- Kilit `lockfileVersion 3`, 536 paket, 53 opsiyonel girdi; bugün tek iç içe opsiyonel girdi `node_modules/playwright/node_modules/fsevents` (tam çözümlü).
- Yerel npm 11.16.0; CI npm 10.9.x (Node 22.23.3), Node 24'e geçilirse 11.19.0. npm/cli#10043 ve #9846 AÇIK, düzeltme PR #10115 birleşmedi.
- Yeni iç içe opsiyonel girdi doğuracak koşular: **K3 Vite** (vite 8.3.5 `lightningcss ^1.33.0`, @tailwindcss/node 4.3.3 TAM `1.32.0` → 11 platform girdisiyle ikinci kopya) ve **K11b Sentry** (oxc-parser 0.152 19 opsiyonel bağlama; üst düzey). Her bağımlılık koşusunda kabul ölçütü: `npx -y npm@<CI npm> ci --dry-run --ignore-scripts` "Missing: … from lock file" vermez.
- Satır sonları: `core.autocrlf=true`, `.gitattributes` yok; `apps/web/package.json` ve `package-lock.json` çalışma ağacında CRLF (`i/lf w/crlf`). npm mevcut satır sonunu korur; kabul ölçütü: `git diff --numstat` yalnız hedef satırları sayar (tüm dosya değişmiş görünmez).

### 2.5 Orkestrasyon (hiçbir Sonnet değinmedi)

- Betiğin yazım aşaması kartları her zaman PARALEL koşturur. Bağımlılık koşusunda bir Sonnet `npm install` yaparken öbürünün `tsc`/`vitest` kanıtı geçersizleşir. Betik `BOLUMLEME_SEMASI.gorevler` için `minItems: 1` kabul ediyor → bağımlılık koşuları TEK KARTLI bölünmeli.
- CLAUDE.md "depo dosyaları YALNIZ Edit" kuralı: önerilen biçim — Sonnet `package.json`'daki aralığı Edit ile değiştirir, ardından argümansız `npm install` kilidi üretir; `package-lock.json` yalnız npm'in yazdığı dosya olarak açık istisna (kullanıcı onayı).
- Ret / yükseltme sonrası geri dönüşte yalnız dosyalar değil ortam da geri alınır: kilit + `package.json` geri → `npm ci`; Playwright tarayıcı revizyonu; Supabase imaj kümesi (`stop --no-backup` + eski sürümle `start`).

### 2.6 Satır-atıf bekçisi kör noktası

`apps/web/tests/satir-atif-bekcisi.test.ts` `TARAMA_DIZINLERI` yalnız `apps/web/src`, `packages/shared`, `apps/web/tests`, `apps/web/e2e` altındaki `.ts/.tsx`'i ve belge dizinlerini tarar. `apps/web/scripts/*.mjs` ile `apps/web/vite.config.ts` / `eslint.config.js` taranmaz. `scripts/check-security-headers.mjs` bugün iki yerde (başlık yorumu ve hata iletisi dizesi) bayat `vite.config.ts:46` atfı taşıyor; K3'te `vite.config.ts` değişince daha da kayar. Öneri: K3 kartına bu iki atfın simge adıyla (`build.sourcemap`) yazılması eklenir; bekçinin kapsam boşluğu Fable'a kapsam dışı bulgu olarak gider.

### 2.7 Doğrulama zamanlaması (push / deploy)

CI'ya özgü doğrulamalar: K0 (CI bütçe adımı), K13 (CI'da CLI 2.122.0 + pgTAP), K14 (Node 24 CI süresi), K11b (kaynak haritası yükleme yalnız main deploy'unda). CLAUDE.md push'u aşama kapanışına bağlıyor; 15 commit tek push'la CI'ya giderse kırmızıda bisect pahalı olur → ara push noktaları kullanıcı kararı (§7).

### 2.8 npm audit kayıtlarının kapanacağı koşu

| Kayıt (bugün 9) | Kapatan |
|---|---|
| vite (5 advisory; ayrıca npm audit'te olmayan GHSA-vfpm yalnız 8.2.x/8.3.0–8.3.2'yi etkiler) | K3 (8.3.5) |
| vitest, @vitest/mocker (+ audit'te henüz olmayan GHSA-xp26) | K1 (4.1.12); K4 (5.0.5) |
| undici | K1 (`npm update undici`, jsdom 30.0.0'ın `^8.7.0` aralığı 8.12.3'ü kapsar) |
| brace-expansion | K1 (`npm update brace-expansion`; hiçbir üst paket yükseltmesi kapatmaz) |
| source-map-js | K1 (`npm update source-map-js`); K3 de zorlar (postcss ≥ 8.5.29) |
| zod (high) | K5 |
| uuid + exceljs (moderate, ulaşılamaz) | override kararı (§7); öneri kabul + gerekçe |

---

## 3. Grup grup doğrulama

Durum etiketleri: dogrulandi / curutuldu / dogrulanamadi.

### A — TypeScript 7 ve lint zinciri

| İddia | Durum | Kaynak |
|---|---|---|
| `typescript@7.0.2` ana girişi yalnız `./lib/version.cjs` (klasik JS API yok); bin yalnız `tsc`; 20 platform ikilisi | dogrulandi | `npm view typescript@7.0.2 exports bin dependencies` |
| TS 7.0 API taşımaz; resmî yol `@typescript/typescript6` alias + `@typescript/native` | dogrulandi | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ |
| typescript-eslint 8.72.1 ve canary 8.72.2-alpha.2 peer `typescript >=4.8.4 <6.1.0` | dogrulandi | `npm view typescript-eslint@8.72.1 peerDependencies` |
| typescript-eslint TS ≥ 7 görünce içe aktarımda `throw` eder | dogrulandi | https://unpkg.com/typescript-eslint@8.72.1/dist/index.js |
| İzleme issue #10940 açık/kilitli; deneysel PR #12803 açık | dogrulandi | `gh api repos/typescript-eslint/typescript-eslint/issues/10940`, `/pulls/12803` |
| Vitest 5.0.5'te TS 7 `.not` düzeltmesi (#11618) yok, 5.1.0-beta.1'de var | dogrulandi | `gh api repos/vitest-dev/vitest/compare/v5.0.5...<#11618 merge>` → ahead_by 6 |
| Bizim kod TS 7'de 0 hata verir | dogrulanamadi | `tsc` yasak; kurulumsuz sonda: `npx -y -p typescript@7.0.2 tsc --noEmit` |

Eksikler: şemalı özet boş döndü (orkestratör boş özeti yakalamalı); TS 7'nin 20 platform ikilisi kilide opsiyonel girdi olarak girer (npm ci doğrulaması gerekir); erteleme kararına kanıt olarak kurulumsuz sonda depo değiştirmeden koşulabilir; alias düzeninde Fable betiğinin `npx tsc --noEmit` kanıtları TS 7 çıktısı olur (Opus yeniden üretiminde sürüm farkı).
**Risk: yüksek · Öneri: ertele** (bekleme ve yeniden ölçme §6).

### B — Vitest 5 + test ortamı

| İddia | Durum | Kaynak |
|---|---|---|
| Vitest 5: `clearMocks` varsayılan true; global `jest.Matchers` okunmaz, `Matchers<R, T>`; açık `outputFile` korunur; iç içe `vi.mock` hata; awaitsiz async assertion başarısız; üst dizinde config aranmaz; Node ≥ 22.12, Vite ≥ 6.4 | dogrulandi | https://vitest.dev/guide/migration |
| CI bayrakları (`--reporter=default --reporter=json --outputFile.json=vitest-report.json`) aynı dosyayı üretir | dogrulandi | göç kılavuzu: "An explicit outputFile is still respected and unchanged" |
| `fsModuleCache` 5.0.4'ten beri varsayılan açık | dogrulandi | https://github.com/vitest-dev/vitest/releases/tag/v5.0.4 ve `docs/config/fsmodulecache.md` @v5.0.5 |
| jest-dom 7.0.1 `Assertion<T = any>` genişletir; Vitest 5.0.5 `Assertion<R …, T …>` bildirir → birleşmez | dogrulandi (mekanizma) | https://unpkg.com/@testing-library/jest-dom@7.0.1/types/vitest.d.ts ; https://unpkg.com/vitest@5.0.5/dist/chunks/config.d.QBNYCgFU.d.ts |
| jest-dom #738 açık, PR #742 açık/blocked, 7.0.1 son sürüm | dogrulandi | `gh api repos/testing-library/jest-dom/issues/738`, `/pulls/742` |
| 263 / 527 test dosyası jest-dom matcher'ı kullanır; `tests/setup.ts` `/vitest` girişini içe aktarır; `tests` tsconfig `include`'da | dogrulandi | depo grep + `apps/web/tsconfig.json` |
| Yerel `Matchers<R, T>` yaması bizde tsc'yi temizler | dogrulanamadi | tsc yasak; K4'ün ilk kapısı |
| jsdom ≥ 30.1 + Vitest 4.x Blob uyumsuz; düzeltme (#11379) yalnız 5.x; 4.1.12 yalnız mocker backport'u | dogrulandi | `gh api …/issues/11336`, `/pulls/11379`, `/releases/tags/v4.1.12` |
| Vitest 4.1.12 GHSA-82fw / qxg6 / xp26'yı kapatır | dogrulandi | `gh api advisories/<GHSA>` |
| `injectCjsGlobals` varsayılan true (testlerde `__dirname` çalışır) | dogrulandi | https://raw.githubusercontent.com/vitest-dev/vitest/v5.0.5/docs/config/injectcjsglobals.md |
| (E'nin bulgusu) Vite 8.3.5 + Vitest 5.0.5 `code.charCodeAt` hatası (#11682) | dogrulandi (bizde etkisi düşük) | Hata `ServerModuleRunner` + `fsModuleCache` `tmp` yolunda; özel reporter / globalSetup yok; düzeltme #11709 birleşti, yayımlanmadı; `fsModuleCache: false` yolu kapatır |

Eksikler: #11682 atlanmış (önerilen `fsModuleCache: false` zaten kapatıyor); `package.json` `"jsdom": "^30.0.0"` → Vitest 4'te kalınan koşularda kapıya `npm ls jsdom` = 30.0.x eklenmeli; `.vitest` için `.gitignore` "savunmacı" değil kapı olmalı (göç kılavuzu tek `.vitest` girdisini öneriyor); suite süresi Vitest 5 ve RHF 7.91 için ayrı ayrı izlenmeli (CI 45 dk tavanı).
**Risk: orta · Öneri: ayrı koşu** (K1'de 4.1.12 yama alt kümesi, K4'te Vitest 5).

### C — Sentry 11

| İddia | Durum | Kaynak |
|---|---|---|
| v11'de `sendDefaultPii` kaldırıldı; `dataCollection` verilmezse geniş toplama (`userInfo: true`); "Don't leave dataCollection unset" | dogrulandi | https://github.com/getsentry/sentry-javascript/blob/11.9.0/MIGRATION.md |
| v10.69'da `dataCollection` verilince taban geniş DEFAULTS olur → blok TAM yazılmalı (adım 1 v10'da davranış-nötr) | dogrulandi | `apps/web/node_modules/@sentry/core` 10.69.0 `resolveDataCollectionOptions.js` |
| @sentry/react 11.9.0: peer react 17–19, react-router opsiyonel (6/7/8); engines `>=20.19 <22 \|\| >=22.12 <23 \|\| >=23.2` | dogrulandi | `npm view @sentry/react@11.9.0 peerDependencies peerDependenciesMeta engines` |
| @sentry/vite-plugin 11.9.0 = @sentry/bundler-plugins 11.9.0; arka uç `sentry@^0.45.0` (FSL-1.1-Apache-2.0); oxc-parser 19 opsiyonel bağlama | dogrulandi | `npm view @sentry/bundler-plugins@11.9.0 dependencies`, `npm view oxc-parser@0.152.0 optionalDependencies` |
| Bütçe kıyas tabanı CI değeri (224,92 KB) olsun | curutuldu | §2.1: CI build Supabase env'siz; canlı deploy supabase parçası 52,62 kB gzip → taban 252,11 KiB |
| Yedek plan v10 sonu `10.76.2` | curutuldu (kısmen) | `npm view @sentry/react dist-tags` → v10: 10.77.1 (2026-10-27) |
| Yeni CLI SDK EU bölgesine mevcut token ile kaynak haritası yükler | dogrulanamadi | yalnız ilk v11 main deploy'unda |

Eksikler: CI tabanı önerisi yanlış (§2.1); yedek sürüm güncellenmeli; `sentry` paketi `node_modules/.bin`'e `sentry` bini ekler (çakışma yok); kaynak haritası doğrulaması main deploy'una (kullanıcı onaylı kilometre taşı) bağlı → 🔒 adım planda yazılı olmalı; deploy işi ne `check:headers` ne `check:bundle` koşuyor.
**Risk: orta · Öneri: ayrı koşu** (K11a dataCollection v10 üzerinde, K11b paket).

### D — Form katmanı ve zod

| İddia | Durum | Kaynak |
|---|---|---|
| @hookform/resolvers `zod/dist/zod.d.ts` 5.5.7 ≡ 6.0.1; `zodResolver` imzası değişmedi | dogrulandi | unpkg iki sürüm `diff` → özdeş (2 343 B) |
| 6.0.1 peer'lerinde `@typeschema/main` yok; zorunlu yalnız `react-hook-form ^7.55.0`, diğerleri (effect ^4 dahil) opsiyonel | dogrulandi | `npm view @hookform/resolvers@6.0.1 peerDependencies peerDependenciesMeta` |
| RHF latest 7.91.0; #13944 düzeltmesi (#13945) birleşti ama yayımlanmadı | dogrulandi | `npm view react-hook-form dist-tags`; `gh api …/issues/13944`, `/pulls/13945` |
| GHSA-mrhx-c7xc-m3w5 zod `< 4.6.6`, high | dogrulandi | `gh api advisories/GHSA-mrhx-c7xc-m3w5` |
| zod 4.6.7 integrity `sha512-g8W2…CGwg==`, gitHead `b500a2ee…` | dogrulandi | `npm view zod@4.6.7 dist.integrity gitHead` |
| zod ilk yüklemeye 3–15 KB ekler, aşım olası | dogrulandi (daraltıldı) | sim: +6,07 KiB (temsilî kullanım), tüm ad alanı +27,2 KiB |
| RHF ≈ +2,9 KB | dogrulandi (düzeltildi) | sim: +2,38 KiB; RHF giriş paketinde (`keepDirtyValues`, `shouldUnregister` index parçasında) |
| 66 `zodResolver` + 31 cast zod 4.6.7 / RHF 7.91 ile derlenir | dogrulanamadi | tsc yasak |

Eksikler: bütçe belirsizliği simülasyonla daraltıldı; resolvers ERESOLVE riski bizim ağaçta düşük (effect kurulu değil); "soğuma" seçilirse 6.0.1 yerine bayt-özdeş 5.9.2; zod yükseltmesi lint'i de etkiler (eslint-plugin-react-hooks 7.1.1 + zod-validation-error 4.0.2, peer `^3.25 || ^4`); e2e'de Türkçe doğrulama metni iddiası taranmadı (kapasite mesajı).
**Risk: orta · Öneri: ayrı koşu** (K5 zod, K7 RHF + resolvers).

### E — React 19.3, Vite 8.3, plugin-react 6.1, React Router 8.5

| İddia | Durum | Kaynak |
|---|---|---|
| React 19.3.1 + react-dom ilk yükleme +8,35 KB | dogrulandi | sim yeniden koşuldu: 59 263 → 67 799 B |
| RR 8.5.0 +1,68 KB | dogrulandi | sim yeniden koşuldu: 30 986 → 32 696 B |
| react-dom 19.3.1 peer `react ^19.3.1`, bağımlılık `scheduler ^0.28.0` | dogrulandi | `npm view react-dom@19.3.1` |
| Vite advisory'leri; 8.2.0–8.2.3 ve 8.3.0–8.3.2 ara sürümleri etkilenir; yama 8.1.6 / 8.2.4 / 8.3.3 | dogrulandi | `gh api advisories/GHSA-587h-7wmj-h5pm`, `/GHSA-vfpm-58rq-9qcg` |
| Vite 8.2.0 native yükleyici uyarısı (`__dirname`) | dogrulandi | Vite CHANGELOG 8.2.0, #22850 |
| Vite 8.3.5 `lightningcss ^1.33.0` × @tailwindcss/node 4.3.3 TAM `1.32.0` → çift kopya | dogrulandi | `npm view vite@8.3.5 dependencies`, `npm view @tailwindcss/node@4.3.3 dependencies` |
| React 19.3 paralel transition'lar (#37290) | dogrulandi | React CHANGELOG 19.3.0 |
| RR 8.4.0 `UNSAFE_` bağlam kırıcıları; depoda `UNSAFE_` 0 | dogrulandi | RR CHANGELOG (#15376) + depo grep |
| React+RR sonrası ≈ 262,2 KB > 260 | dogrulandi | sim; tüm grupların toplamı ≈ 274 KiB (§2.2) |

Eksikler: Vite'ın lightningcss bölünmesi + yerel npm 11.16.0 hata deseni (§2.4) bağlantısı kurulmamış; bütçe kararı tüm grupların toplamı için verilmeli; #11682'nin bizdeki etkisi düşük; `check-security-headers.mjs` bayat atıfları bekçi kapsamı dışında (§2.6).
**Risk: orta · Öneri: ayrı koşu** (K3 Vite, K12 React + RR).

### F — UI katmanı

| İddia | Durum | Kaynak |
|---|---|---|
| 13 Radix hedefi iç paketleri TAM sürümle sabitler (focus-scope 1.3.1, dismissable-layer 1.2.1, presence 1.1.11, primitive 2.2.0, slot 1.5.0, context 1.3.0 …) → atomik zorunlu | dogrulandi | `npm view @radix-ui/react-*@<hedef> dependencies`; kilit taramasında eski pinler |
| #4189 (çift focus-scope → jsdom askıda) kapalı; #4224 (Tabs) açık | dogrulandi | `gh api repos/radix-ui/primitives/issues/4189`, `/4224` |
| Dialog 1.3.1 `onCloseAutoFocus` bileşimi + FocusScope bağlanma/ayrılma semantiği aynı (K-G113-20 yaması güvende) | dogrulandi | `dist/index.mjs` karşılaştırması 1.1.23 ↔ 1.3.1 (tek fark `UnmountEvent` sınıfı; iptal edilebilir) |
| lucide 1.62.0 depodaki 125 ad + `LucideIcon`'u dışa aktarır | dogrulandi | bağımsız tarama: 185 dosya, 126 ad, eksik 0 (unpkg `dist/lucide-react.d.ts`) |
| lucide 1.62.0 `exports` sırası types → module → node → import → require → default; 1.27.0'da `exports` yok | dogrulandi | unpkg `package.json` |
| sonner 2.0.8 `subscribe` etkin toast'ları yeniden oynatır | dogrulandi | 2.0.8 `dist/index.mjs` ↔ kurulu 2.0.7 |
| Radix başlangıç yükünde YOK | curutuldu | giriş yükünde `dist-CFlLNDuR.js` (compose-refs + react-slot, `radix.slottable`) ve `dist-DEOgXxm4.js` (react-primitive) var, ~1,75 KiB |
| sonner +0,6…1,0 KB; TanStack −1,0…−1,6 KB | curutuldu (abartılı) | sim: sonner +0,21, TanStack −0,17; lucide +0,82 (F tahminiyle uyumlu) |

Eksikler: Radix'in giriş yükündeki kısmı; #4189'un ikinci bulgusu (diyalog kapandıktan sonra `body` `pointer-events: none` kalması — tek kopyada beklenmez ama kapıda ölçülmeli); boyut tahminleri düzeltildi; Tabs #4224 için yerel geçici çözüm seçeneği değerlendirilmemiş.
**Risk: orta · Öneri: ayrı koşu** (K6'da düşük riskli üçlü, K8 Radix, K9 sonner, K10 lucide).

### G — Supabase

| İddia | Durum | Kaynak |
|---|---|---|
| supabase-js 2.118.0 ≈ +2,7 KB gzip | dogrulandi | sim 51 956 → 54 628 B (+2,61 KiB); eski sim gerçek yerel parçayla 3 bayt farkla eşleşti |
| 2.118.0 alt paketleri tam 2.118.0; `@opentelemetry/api` opsiyonel peer; engines ≥ 22 | dogrulandi | `npm view @supabase/supabase-js@2.118.0` |
| CLI imaj kataloğu 2.116.0 → 2.122.0 (postgres 17.6.1.165 → 17.11.0.006, realtime v2.129.3 → v2.147.1, storage v1.70.3 → v1.84.19, edge-runtime v1.74.3 → v1.77.8, gotrue v2.196.0 → v2.197.0, postgrest v16.1 → v16.5 …) | dogrulandi | `apps/cli-go/pkg/config/templates/Dockerfile` @v2.116.0 ve @v2.122.0 |
| `auto_expose_new_tables` ayarsızken REVOKE çalışmaz — iki sürümde aynı satır (`Option.getOrElse(autoExposeNewTables, () => true)`) | dogrulandi | `db-setup.ts` iki etiket; #7286 kapalı |
| CLI latest 2.122.0, beta 2.123.0-beta.3 | dogrulandi | `npm view supabase dist-tags` |
| Deno gerçek son 2.9.8; npm `deno` sarmalayıcısı 2.9.6'da (2.9.8 E404) | dogrulandi | https://dl.deno.land/release-latest.txt ; `npm view deno dist-tags` |
| CLI 2.116.0 Docker 29 (ubuntu-26.04) ile çalışır | dogrulandi | CI 40455774796: `Image: ubuntu-26.04`, "Started supabase local development setup", `Files=149, Tests=7197`, `Result: PASS` |
| pgTAP 149/7197 + e2e 74/36 yeni imajlarla geçer | dogrulanamadi | yalnız K13 koşusunda |

Eksikler: CI bütçe kapısı supabase-js büyümesini görmez; Docker 29 riski zaten aşılmış; CLAUDE.md'deki pin satırı kullanıcının kural dosyası (onay boyutu); EF `npm:@supabase/supabase-js@2` yüzdüğü için CI `deno check` her yeni 2.x'te kırılabilir (bağımsız mevcut risk) — sabitleme önerisini güçlendirir.
**Risk: orta · Öneri: ayrı koşu** (supabase-js K6'da, CLI K13'te).

### H — Araç zinciri

| İddia | Durum | Kaynak |
|---|---|---|
| ESLint 10.13.0 / typescript-eslint 8.72.1 peer ve engines uyumlu (TS 6.0.3 aralıkta) | dogrulandi | npm view |
| Playwright 1.64.1 Chromium revizyon 1248 (156.0.8078.4); 1.64 kırıcı: `screen` aktarımı | dogrulandi | https://unpkg.com/playwright-core@1.64.1/browsers.json ; release-notes-js.md @v1.64.1 |
| Actions son major'da (checkout v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2, cache v6.1.0, setup-deno v2.0.5) | dogrulandi | `gh api repos/<repo>/git/ref/tags/<v>` + `releases/latest` |
| CI Node fiilen 22.23.3 (görev metni 22.23.4) | dogrulandi | CI günlüğü "Found in cache @ /opt/hostedtoolcache/node/22.23.3/x64" |
| `node-version: 24` → toolcache 24.21.0 + npm 11.19.0 | dogrulandi | runner-images `Ubuntu2604-Readme.md` @ubuntu26/20261012.163 |
| ubuntu-latest 26.04'e kayacak; CLI ↔ Docker 29 ölçülmedi | curutuldu | kayma olmuş: CI ve deploy 2026-10-27 `Image: ubuntu-26.04` (Docker 29.4.2), yeşil |
| npm/cli #10043, #9846 açık; PR #10115 açık | dogrulandi | `gh api repos/npm/cli/issues/10043`, `/9846`, `/pulls/10115` |
| `npx netlify` = `netlify` paketi (bin `npxnetlify`), latest 27.14.3, engines ≥ 22.13 | dogrulandi | `npm view netlify@27.14.3 bin engines` |
| exceljs tarayıcıda `dist/exceljs.min.js` (uuid gömülü) → override tarayıcı paketini değiştirmez | dogrulandi | `npm view exceljs@4.4.0 browser main` |
| brace-expansion yalnız `npm update brace-expansion` ile kapanır | dogrulandi | minimatch 10.2.6 `^5.0.8`; düzeltme 5.0.12 aralık içinde; GHSA aralıkları |

Eksikler: `ubuntu-24.04` sabitleme önerisi gereksiz (geriye gidiş olur); npm ci riskinin K3/K11b ile bağlantısı; bağımlılık koşularında paralel Sonnet yarışı ve Edit kuralı istisnası; Node 24 öncesi/sonrası CI süre kıyası.
**Risk: orta · Öneri: ayrı koşu** (ESLint/typescript-eslint K1'de, Playwright K2, Node 24 K14).

### Çapraz — bütçe kapısı, kilit, orkestrasyon

| İddia | Durum | Kaynak |
|---|---|---|
| Yerel 252,11 ↔ CI 224,92 farkı yalnız supabase parçasından (50,74 ↔ 23,54 KiB) | dogrulandi | yerel `dist/` gzip hesabı + CI günlüğü |
| Neden: CI build'inde Supabase env yok → `createClient` ölü kod | dogrulandi | `saas-ci.yml` iş env'i; `src/lib/supabase.ts`; deploy (env'li) supabase parçası 204,75 kB |
| Tüm yükseltmeler sonrası prod-benzeri ≈ 274 KiB | dogrulandi (sim toplamı) | §2.2 |
| Workflow betiği tek kartlı bölmeye izin verir | dogrulandi | `.claude/workflows/fable-opus-sonnet.js` `BOLUMLEME_SEMASI` (`minItems: 1`) |
| `package.json` / `package-lock.json` çalışma ağacında CRLF | dogrulandi | `git ls-files --eol` |
| Satır-atıf bekçisi `scripts/*.mjs` ve kök yapılandırmaları taramaz | dogrulandi | `satir-atif-bekcisi.test.ts` `TARAMA_DIZINLERI` |

**Risk: yüksek · Öneri: şimdi** (K0 ve kullanıcı kararları koşulardan önce).

---

## 4. Risk matrisi

| Grup | Olasılık | Etki | Tespit | Genel | Öneri |
|---|---|---|---|---|---|
| A TypeScript 7 | yüksek (lint kesin kırılır) | yüksek | kolay | yüksek | ertele |
| B Vitest 5 | yüksek (tip kırığı; yama ile giderilir) | orta (test altyapısı) | kolay (tsc) | orta | K1 + K4 |
| C Sentry 11 | orta | yüksek (KVKK, sembolizasyon) | zor (yalnız deploy) | orta | K11a + K11b |
| D zod / RHF | orta (tip) | orta (formlar, +8,5 KiB) | kolay | orta | K5 + K7 |
| E React / Vite / RR | orta | orta (+10 KiB, transition zamanlaması) | orta | orta | K3 + K12 |
| F UI | orta (Tabs gerilemesi kesin) | orta (a11y, görsel, test kirlenmesi) | orta | orta | K6 kısmi + K8–K10 |
| G Supabase | düşük (js) / orta (CLI) | yüksek (pgTAP/e2e altyapısı) | orta | orta | K6 + K13 |
| H Araç zinciri | düşük / orta (Node 24) | orta | CI'ya bağlı | orta | K1, K2, K14 |
| Çapraz | yüksek (bütçe aşımı kesin) | yüksek | CI'da kör | yüksek | K0 şimdi |

---

## 5. Koşu sıralaması ve kabul ölçütleri

Ortak kurallar (her bağımlılık koşusu):
- Koşu TEK KARTLI (node_modules yarışı). Sonnet `package.json` aralığını Edit ile değiştirir, argümansız `npm install` kilidi üretir; kilit elle düzenlenmez.
- Koşu başında taban yeniden ölçülür (tsc, vitest dosya/test sayısı ve süre, prod-benzeri `check:bundle`, `npm audit` özeti).
- `git diff -U0 apps/web/package.json` yalnız hedef satırları gösterir; `git diff --numstat` kilitte tüm dosya değişimi göstermez.
- `npx -y npm@<CI npm> ci --dry-run --ignore-scripts` → "Missing: … from lock file" yok; `npm ls --depth=0` uyarısız.
- `npx tsc --noEmit` 0; `npm run lint` 0; tam vitest: dosya/test sayısı ≥ taban, 0 başarısız, 0 yakalanmamış hata.
- Prod-benzeri `npm run build && npm run check:bundle` ≤ kullanıcının belirlediği bütçe; fark önceki koşuya göre raporlanır. `npm run check:headers` yeşil.
- Yeni yorum ve test başlıklarında satır numarası yok (satır-atıf bekçisi 0).
- Commit tipi `chore(deps)` (kod uyarlaması gerekirse gövdede ayrı madde).

| Koşu | İçerik | Kapı | Gerekçe |
|---|---|---|---|
| K0 | Ölçüm tabanı + bütçe kapısı: `saas-ci.yml` build adımlarına sahte Supabase env + prod bayrakları; `check-bundle-budget.mjs` `BUDGET_BYTES` (kullanıcı kararıyla); teknik-mimari §10.4b + §19 | yerel CI-eşdeğeri env ile build + `check:bundle` ≈ 252 KiB (± 0,5); `check:headers`; satır-atıf belge modu 0; CI kanıtı ilk push'ta | bütçe kararını ve sonraki tüm koşuların ölçümünü temsilî yapar |
| K1 | vitest ^4.1.12, @testing-library/react ^16.3.3, user-event ^14.6.8, jest-dom ^7.0.1, eslint ^10.13.0, typescript-eslint ^8.72.1; `npm update brace-expansion undici source-map-js`; jsdom kilitte 30.0.x kalır | ortak kurallar + `npm ls jsdom` 30.0.x + `npm ls undici` ≥ 8.12.2 + `npm audit`: vitest/@vitest/mocker/undici/brace-expansion/source-map-js kapalı; bundle değişmez (± 0,2) | güvenlik + yalnız geliştirme bağımlılıkları; çalışma zamanı paketine dokunmaz |
| K2 | @playwright/test ^1.64.1 + yerelde `npx playwright install chromium` | tsc; bayraklı build; `db reset` → `test db` → e2e 74/36; `ui:tara` 98 × 4 × 2 taşma 0; `satir-olc` / `buton-tarama` duman; kilitte `playwright/node_modules/fsevents` kalkar | e2e tarayıcısını sonraki UI koşularından önce sabitler; Chromium 151 → 156 farkı yalıtılır |
| K3 | vite ^8.3.5 + @vitejs/plugin-react ^6.1.2; `vite.config.ts` üç `__dirname` → `import.meta.dirname`; `check-security-headers.mjs` iki bayat atıf → simge adı | ortak kurallar + İKİ npm sürümüyle `ci --dry-run` (iç içe lightningcss) + DSN'li build + e2e 74/36 + `ui:tara` + `npm run dev` açılışında native-config uyarısı yok + `npm audit` vite kapalı | 6 dev-sunucu advisory'si (Windows'ta high); Vitest 5 öncesi Vite sabitlenir |
| K4 | vitest ^5.0.5 + jsdom ^30.1.3; `tests/` altına jest-dom `Matchers<R, T>` tip yaması (gerekçeli `no-empty-object-type` istisnası); `vite.config.ts` `fsModuleCache: false` (gerekçeli); `.gitignore` `.vitest` | İLK kapı yamasız tsc (sonuç kaydedilir) → yamalı tsc 0; lint 0; tam vitest İKİ kez (jsdom 30.0.x, sonra 30.1.3); CI eşdeğeri JSON reporter `apps/web/vitest-report.json` üretir; süre tabanın ± %10'u; kullanıcı kararı | test altyapısı uygulama paketlerinden önce sabitlenir; bisect için iki suite |
| K5 | zod ^4.6.7 | ortak kurallar + `tests/shared` + form testleri + lint (react-hooks eklentisi zod/v4) + bundle (≈ +6 KiB) + e2e + `npm audit` zod kapalı + `npm audit signatures` + kilitte integrity eşleşmesi + kapasite mesajı kararına uyum | tek "high" güvenlik kaydı; tip ve bütçe etkisi yalıtılır |
| K6 | @supabase/supabase-js ^2.118.0, @tanstack/react-query ^5.105.0, tailwind-merge ^3.7.0, react-day-picker ^10.0.2 | ortak kurallar + bundle (≈ +2,4 KiB) + e2e (realtime iletişim ve platform duyuru, medya/belge yükleme-indirme, DatePicker akışları) | birbirinden bağımsız düşük riskli minör/yamalar tek koşuda |
| K7 | react-hook-form ^7.91.0 (7.92.0 yayımlandıysa o) + @hookform/resolvers ^6.0.1 (soğuma seçilirse 5.9.2) | ortak kurallar + form testleri (child-form, lottery-form-dialog, settings-attendance-alerts …) + tam vitest SÜRESİ taban ± %10 (#13944) + bundle (≈ +2,4 KiB) + e2e | aynı tüketici kümesi; performans gerilemesi ölçülür |
| K8 | 13 Radix paketi tek seferde | ortak kurallar + `npm ls` tek kopya (focus-scope, dismissable-layer, presence, portal, primitive, context, slot, roving-focus, collection, popper; react-use-previous kalkar) + overlay 36 ve hedefli UI testleri + diyalog kapanınca `body` `pointer-events` geri gelir + e2e + `ui:tara` + elle klavye turu (Tabs #4224 kararı) | kısmi yükseltme çift kopya → jsdom askıda |
| K9 | sonner ^2.0.8 + toast sızıntı önlemi (Opus/Fable: `tests/setup.ts` ya da `Toaster` sarmalayıcısı) | ortak kurallar + Toaster/kabuk render eden ~150 dosya + group4b/layout/auth-layout/toast-tekil + e2e gelir-gider, giris-google + elle toast iki tema | test kirlenmesi riski yalıtılır |
| K10 | lucide-react ^1.62.0 (soğuma seçilirse ^1.61.0) | ortak kurallar + hedefli (documents, group2, katlanir-bolum, hizli-eylemler-katalog, komut-kutusu-mantik) + node projesi (`exports` "node" koşulu) + bundle (≈ +0,8 KiB) + `ui:tara` + 10 ikonun görsel onayı | görsel değişim ayrı geri alınabilsin |
| K11a | Sentry `dataCollection` (v10.69 üzerinde, davranış-nötr): `src/lib/sentry.ts`, `tests/lib/sentry.test.ts`, yeni gerçek `BrowserClient` testi | tsc; lint; sentry testleri + `sentry-fe-redaksiyon-guard` + `https-guard`; satır-atıf 0; yorumda `beforeSend(` yok; tam vitest | paket yükseltmesinden bağımsız geri alınabilir hazırlık |
| K11b | @sentry/react ^11.9.0 + @sentry/vite-plugin ^11.9.0 (+ öneri: deploy işine `check:headers`) + teknik-mimari (G97 notu, §8.8, §19) | ortak kurallar + `npm ls @sentry/core` tek 11.9.0 + DSN'siz ve DSN'li build + vite/vitest açılış süresi kıyası + 🔒 deploy sonrası "Successfully uploaded source maps" ve `infer_ip = never` | KVKK taahhüdü + yeni yükleme arka ucu |
| K12 | react ^19.3.1, react-dom ^19.3.1, @types/react ^19.3.0, @types/react-dom ^19.3.0, react-router ^8.5.0 (kararla React 19.2.9) | ortak kurallar + overlay, yukleme-kapisi, app-shell, page-container ve router testleri + bundle (≈ +10 KiB) + e2e 74/36 + `ui:tara` + soğuk açılış kaplaması 1 / 1 / 1 | en büyük bütçe kalemi; transition zamanlaması en son, temiz zeminde |
| K13 | Supabase CLI 2.122.0 (2.123.x koşu anında değerlendirilir) + pin geçen yerler + `db push --linked` + (kararla) EF supabase-js sabitlemesi | `stop --no-backup` → `start` → `status -o env` → `db reset` → `test db` Files=149 Tests=7197 PASS → bayraklı build → e2e 74/36; CI push sonrası | altyapı kapısı; tek değişken ilkesi (G39/G40) |
| K14 | CI `node-version: 24` (+ `check-latest` kararı) + netlify pini (kararla) | yerelde npm 11.19.x ile `ci --dry-run`; push sonrası CI süresi Node 22 ile kıyas (tavan 45 dk) + saas-e2e elle; netlify ilk main deploy'unda izlenir | yalnız GitHub'da doğrulanır; son commit |
| Ertele | TypeScript 7, Deno 2.9.8, uuid override, `radix-ui` şemsiye paketi, `@sentry/bundler-plugins` doğrudan bağımlılık | §6 | |

Birleştirilebilir çiftler (koşu sayısını azaltmak istenirse): K1 + K2; K9 + K10 (lucide ikon onayı önceden verilirse).

---

## 6. Ertelenenler: neyi bekliyoruz, nasıl yeniden ölçeriz

| Paket | Beklenen | Yeniden ölçme ölçütü |
|---|---|---|
| typescript 7 | (1) `typescript` 7.1.x kararlı (dist-tags.latest ≥ 7.1.0; Beta 2026-10-20, RC ≈ Kasım sonu); (2) typescript-eslint'in peer aralığına 7.x girmesi ya da #12803 hattının deneysel olmayan sürümle yayımlanması (aksi hâlde alias düzeni tek yol kalır); (3) Vitest ≥ 5.1.0 kararlı (#11618) | `npm view typescript dist-tags.latest`; `npm view typescript-eslint@latest peerDependencies.typescript`; `gh api repos/typescript-eslint/typescript-eslint/issues/10940 --jq .state`; depo değişmeden `cd apps/web && npx -y -p typescript@<7.1.x> tsc --noEmit` = 0 hata ve TS 6.0.3'te `npx tsc --noEmit --stableTypeOrdering` = 0 hata |
| deno 2.9.8 (CI) | npm `deno` sarmalayıcısının ≥ 2.9.8 yayımlaması (yerel `npx -y deno@x` reçetesi CI ile aynı sürümü kurabilsin) ya da yerel reçetenin resmî kuruluma taşınması kararı | `npm view deno dist-tags.latest` |
| uuid override (exceljs) | exceljs'in uuid ≥ 11.1.1'li sürümü ya da advisory kapsamının değişmesi | `npm view exceljs dist-tags.latest` > 4.4.0; `npm audit --json` |
| `radix-ui` şemsiye paketi | K8 sonrası tek-kopya bekçisi yetersiz kalırsa | yeni bağımlılık; kullanıcı kararı |
| RHF 7.92.0 (K7 içinde) | #13944 düzeltmesinin yayımlanması | `npm view react-hook-form dist-tags.latest` ≥ 7.92.0 |
| Supabase CLI 2.123.x (K13 içinde) | sürüm notlarında `auto_expose_new_tables` ayarsız varsayılanının "revoke" yönüne dönmediğinin teyidi | `npm view supabase dist-tags.latest`; sürüm notu + `db-setup.ts` `Option.getOrElse` satırı |
| Radix Tabs #4224 (kabul edilmezse) | upstream düzeltmesi (`@radix-ui/react-tabs` ≥ 1.2.2) | `gh api repos/radix-ui/primitives/issues/4224 --jq .state` |

---

## 7. Kullanıcı kararları

1. **Bütçe ve CI kapısı.** Tüm hedeflerle prod-benzeri ilk yükleme ≈ 274 KiB, bütçe 260 KB. Seçenekler: (a) 260 kalsın, React 19.3 ve zod/RHF/supabase-js'in bir kısmı ertelensin; (b) bütçe 285 KB'a çıkarılsın, CI kapısı prod-temsilî yapılsın, K12 sonrası gerçek ölçüm + ~8 KB'a sıkılaştırılsın; (c) bütçe aynı kalsın, giriş paketini küçültme işi (zod/RHF'yi giriş paketinden çıkarmak) ayrı iş olarak öne alınsın. Önerilen: (b).
2. **"Kararlı" tanımı.** Bugün 7 günden genç hedefler: lucide 1.62.0 (bugün), @hookform/resolvers 6.0.1 (bugün), netlify 27.14.3 (bugün), typescript-eslint 8.72.1 (1 gün), @sentry 11.9.0 (4 gün), vite 8.3.5 (6 gün). Seçenekler: (a) her koşu anında `latest`; (b) ≥ 7 günlük en güncel kararlı sürüm, koşu anında yeniden bakılır. Önerilen: (b).
3. **TypeScript 7.** (a) Ertele, TS 6.0.3'te kal; (b) alias düzeni (`typescript` → `@typescript/typescript6`, `@typescript/native` → `typescript@7`: iki yeni bağımlılık girdisi). Önerilen: (a).
4. **Vitest 5.** (a) Vitest 5.0.5 + yerel jest-dom tip yaması (yeni bağımlılık değil, yeni dosya); (b) 4.1.12'de kal, jsdom `~30.0.x`'e sabitlensin, jest-dom yayını beklensin. Önerilen: (a).
5. **React 19.3.1 mi 19.2.9 mu?** (Bütçeye +8,3 KiB; bize dönük yeni özellik yok.) Önerilen: bütçe (b) seçilirse 19.3.1, (a) seçilirse 19.2.9.
6. **Ara push.** CI'ya özgü doğrulamalar (K0, K13, K14) için: (a) G116 sonunda tek push; (b) üç ara `dev` push'u (K4, K12, K14 sonrası). Önerilen: (b).
7. **Bağımlılık koşularının yürütülmesi.** (a) Tek kartlı koşu; Sonnet `package.json`'u Edit ile değiştirir, argümansız `npm install` kilidi üretir (npm'in yazdığı `package-lock.json` "yalnız Edit" kuralının tek istisnası); (b) `npm install`'ı Fable koşar; (c) iki kartlı paralel. Önerilen: (a).
8. **Radix Tabs #4224 erişilebilirlik gerilemesi** (fare tıklamasından sonra Tab ile dönüşte görünmez odak). (a) Kabul + upstream izleme; (b) `tabs.tsx` sarmalayıcısında yerel geçici çözüm; (c) Radix yükseltmesini tümden ertele (Tabs tek başına geride kalamaz). Önerilen: (a).
9. **lucide ikon değişiklikleri.** 10 ikonun çizimi değişiyor (7 takvim ikonu, CheckCircle2, IdCard, Smile). (a) 1.62.0 + görsel onay; (b) 1.61.0 (ikonlar aynı, `exports` haritası yok); (c) ertele. Önerilen: soğuma kuralıyla (b), görsel onaydan sonra.
10. **zod kapasite mesajı.** zod 4.5 ile ondalık kapasite girişinde görünen metin `TAM_SAYI_HATA` olur (3 alan). (a) Kabul; (b) eski metin korunacak şekilde `.int()`'e açık mesaj. Önerilen: (a).
11. **Sentry 11.** (a) K11a/b + deploy işine `check:headers` + ilk main deploy'unda 🔒 doğrulama + Sentry projesinde IP saklamanın kapalı olduğunun teyidi; (b) v10 hattında kal (10.77.1, kod değişikliği yok). Önerilen: (a).
12. **uuid / exceljs.** (a) Override'sız kabul + gerekçe belgesi (ulaşılamaz; tarayıcı paketi değişmez); (b) `overrides: { exceljs: { uuid: '^11.1.1' } }`. Önerilen: (a).
13. **netlify pini.** (a) `npx -y netlify@<sürüm>` pini; (b) pinsiz. Önerilen: (a), ilk main deploy'unda izlenerek.
14. **Supabase CLI ve Edge Function sabitlemesi.** (a) CLI 2.122.0, EF `@2` yüzer; (b) CLI 2.122.0 + EF `npm:@supabase/supabase-js@2.118.0` (32 yer) + eşitlik bekçisi; (c) CLI 2.123.x beklensin. Önerilen: (b).
15. **CI Node 24.** (a) `node-version: 24` + `check-latest: true`; (b) Node 22'de kal (EOL 2027-04-30). Önerilen: (a), son koşu olarak.

---

## 8. Açık sorular (ek araştırma gerektirir)

1. Vitest 5.0.5 + jest-dom 7.0.1 ile `npx tsc --noEmit` bizim depoda yamasız kırmızı, `Matchers<R, T>` yamasıyla yeşil mi?
2. Tüm yükseltmelerden sonra prod-benzeri `check:bundle` gerçek değeri nedir (simülasyon toplamı ≈ 274 KiB)?
3. Yerel npm 11.16.0'ın Vite 8.3.5 sonrası ürettiği kilit (iç içe lightningcss 1.32.0 + 11 platform girdisi) CI npm'iyle `npm ci --dry-run`'dan geçiyor mu?
4. Supabase CLI 2.122.0 `start` bu Windows 11 makinesinde (`~/.supabase/profile` yok; issue #7344) çalışıyor mu?
5. pgTAP 149/7197 ve e2e 74/36, CLI 2.122.0 imajlarıyla (Realtime `realtime.authorize`, Storage `0073` revoke) geçiyor mu?
6. Mevcut `SENTRY_AUTH_TOKEN` (tür ve kapsam) yeni `sentry` CLI SDK'sıyla EU bölgesine `SENTRY_URL` olmadan kaynak haritası yükleyebiliyor mu?
7. Supabase CLI 2.123.0 yayımlandığında `auto_expose_new_tables` ayarsız varsayılanı değişiyor mu?
8. RHF 7.92.0 (#13944 düzeltmesi) ne zaman yayımlanacak?
9. jsdom 30.1.x odak düzeltmeleri ve user-event 14.6.x, overlay ve odak testlerini (44 `toHaveFocus`) değiştiriyor mu?
10. Vitest 5'in `clearMocks: true` varsayılanı herhangi bir testi kırıyor mu?
11. React 19.3 paralel transition'ları soğuk açılışta yükleme kaplamasını (role=status 1 kez) değiştiriyor mu?
12. Radix Dialog 1.3.1 tek kopyada diyalog kapandıktan sonra `body` `pointer-events` değerini her durumda geri alıyor mu?
13. Canlıdaki Edge Function'lar fiilen hangi supabase-js sürümüyle paketli (bugünkü bilgi yalnız çıkarım)?
14. lucide 1.62.0 `exports` haritası Vitest node projesinde CJS girişine çözülürken davranış değişiyor mu?

---

## 9. Güncellenecek belge / hafıza / bekçi listesi

| Yer | Hangi koşu | Ne |
|---|---|---|
| `teknik-mimari.md` §10.4b + §19 | K0 | bütçe değeri, CI ölçüm düzeltmesi |
| `teknik-mimari.md` G97 notu, §8.8, §19 | K11b | `sendDefaultPii` → `dataCollection`; dinamik SDK boyutu |
| `teknik-mimari.md` §12.1–§12.2, §19 (§4.6 tarihçe kalır) | K13 | CLI pin |
| `teknik-mimari.md` §12 (tek Node sürümü notu), netlify deploy tarifi | K14 | Node 24, netlify pini |
| `CLAUDE.md` "Yerel Supabase komutları sürüme pinli" satırı | K13 | yeni pin (kullanıcı onaylı) |
| `.github/workflows/saas-ci.yml`, `saas-e2e.yml`, `saas-deploy.yml` | K0, K13, K14, K11b | bütçe env'i, `$SUPABASE_CLI`, `node-version`, `check:headers`, netlify |
| `apps/web/scripts/check-security-headers.mjs` | K3 | iki bayat `vite.config.ts:46` atfı |
| `apps/web/e2e/global-setup.ts`, `kura-kabul.spec.ts` | K13 | CLI sürüm iletileri |
| `.gitignore` | K4 | `.vitest` |
| Hafıza `supabase-cli-default-acl-suruklenmesi`, `deno-yerel-kapi`, yeni G116 kaydı | K13 / kapanış | pin ve dersler |
| Bekçi önerileri | K8, K13 | Radix tek-kopya testi; EF supabase-js sürüm eşitliği testi |
| Kapsam dışı (Fable'a) | — | satır-atıf bekçisinin `scripts/*.mjs` ve kök yapılandırma kapsam boşluğu; teknik-mimari §10.4 "client ve Edge Function aynı şemayı kullanır" cümlesi (EF'de zod yok); Sentry `beforeBreadcrumb`/`beforeSend`'in console/DOM breadcrumb ve `request.headers` alanlarını süzmemesi |

---

## 10. Kaynaklar (bu raporda bizzat açılanlar)

- TS 7.0 duyurusu: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- typescript-eslint: https://unpkg.com/typescript-eslint@8.72.1/dist/index.js · https://github.com/typescript-eslint/typescript-eslint/issues/10940 · https://github.com/typescript-eslint/typescript-eslint/pull/12803
- Vitest: https://vitest.dev/guide/migration · https://github.com/vitest-dev/vitest/releases/tag/v5.0.4 · https://github.com/vitest-dev/vitest/issues/11682 · https://github.com/vitest-dev/vitest/pull/11709 · https://github.com/vitest-dev/vitest/issues/11336 · https://github.com/vitest-dev/vitest/pull/11379 · https://github.com/vitest-dev/vitest/pull/11618 · https://raw.githubusercontent.com/vitest-dev/vitest/v5.0.5/packages/vitest/src/node/environments/serverRunner.ts · https://unpkg.com/vitest@5.0.5/dist/chunks/config.d.QBNYCgFU.d.ts
- jest-dom: https://unpkg.com/@testing-library/jest-dom@7.0.1/types/vitest.d.ts · https://github.com/testing-library/jest-dom/issues/738 · https://github.com/testing-library/jest-dom/pull/742
- Sentry: https://github.com/getsentry/sentry-javascript/blob/11.9.0/MIGRATION.md · https://registry.npmjs.org/@sentry/react/11.9.0 · https://registry.npmjs.org/@sentry/bundler-plugins/11.9.0
- Form/zod: https://unpkg.com/@hookform/resolvers@6.0.1/zod/dist/zod.d.ts · https://github.com/react-hook-form/react-hook-form/issues/13944 · https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
- React/Vite/RR: https://raw.githubusercontent.com/facebook/react/main/CHANGELOG.md · https://raw.githubusercontent.com/vitejs/vite/main/packages/vite/CHANGELOG.md · https://raw.githubusercontent.com/remix-run/react-router/main/packages/react-router/CHANGELOG.md · https://github.com/advisories/GHSA-587h-7wmj-h5pm · https://github.com/advisories/GHSA-vfpm-58rq-9qcg
- Radix: https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/dialog/CHANGELOG.md · https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/focus-scope/CHANGELOG.md · https://unpkg.com/@radix-ui/react-dialog@1.3.1/dist/index.mjs · https://github.com/radix-ui/primitives/issues/4189 · https://github.com/radix-ui/primitives/issues/4224
- lucide: https://unpkg.com/lucide-react@1.62.0/package.json · https://unpkg.com/lucide-react@1.62.0/dist/lucide-react.d.ts
- Supabase: https://github.com/supabase/cli/blob/v2.122.0/apps/cli-go/pkg/config/templates/Dockerfile · https://github.com/supabase/cli/blob/v2.116.0/apps/cli-go/pkg/config/templates/Dockerfile · https://github.com/supabase/cli/blob/v2.122.0/apps/cli/src/command-internal/db-bootstrap/db-setup.ts · https://github.com/supabase/cli/issues/7286 · https://dl.deno.land/release-latest.txt
- Araç zinciri: https://unpkg.com/playwright-core@1.64.1/browsers.json · https://raw.githubusercontent.com/microsoft/playwright/v1.64.1/docs/src/release-notes-js.md · https://raw.githubusercontent.com/actions/runner-images/ubuntu26/20261012.163/images/ubuntu/Ubuntu2604-Readme.md · https://github.com/npm/cli/issues/10043 · https://github.com/npm/cli/issues/9846 · https://github.com/npm/cli/pull/10115
- Advisory API: `gh api advisories/<GHSA>` (GHSA-587h, -vfpm, -82fw, -qxg6, -xp26, -68fv, -xjj6, -4qv8, -f72v, -w5hq, -qhr7, -6j4f, -q2hr, -mrhx)
- CI / deploy günlükleri: https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi/actions/runs/40455774796 · https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi/actions/runs/40458547777
