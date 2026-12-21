# G116 — Bağımlılık yükseltmesi (T-1 + 13 koşu) — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Bu depoda yürütme yöntemi sabittir (CLAUDE.md Orkestrasyon):** her koşu `fable-opus-sonnet` iş akışıyla
> (`Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})`) koşulur; Opus böler ve
> denetler, Sonnet yazar, Fable kapıları koşar ve commit atar. **Bu planın her koşusu TEK KARTTIR (Sonnet-A)** ve
> `args.bagimlilikKosusu: true` ile çağrılır (T-1 ile betiğe eklenir; K-G116-6 a): betik iki kartlı bölmeyi reddeder ve
> ortak Sonnet kurallarının build / hedefli-vitest / yeni-paket maddeleri bağımlılık koşusu metniyle değişir. Bu
> koşularda Sonnet şunları KOŞABİLİR: argümansız `npm install` (`apps/web` içinde), kartta yazılıysa `npm update <paket…>`,
> tam `npx vitest run` (arka planda — D-G116-19), `npm run build` / `npx vite build`, `npm run check:bundle`,
> `npm run check:headers`, `npm run lint`, `npm audit`, `npm ls`, `npm view`. Geçişli bağımlılık değişimi "yeni paket"
> sayılmaz; doğrudan yeni paket / override yine yasaktır. Mevcut depo dosyaları YALNIZ Edit ile (önce dosyanın TAMAMINI
> Read); yeni dosyalar Write ile (LF); tek istisna npm'in ürettiği `apps/web/package-lock.json`'dur (elle düzenlenmez).
> Sonnet commit ATMAZ, push YAPMAZ, e2e / `npx playwright install` / Docker / Supabase CLI komutları KOŞMAZ (Fable),
> `npm install <paket>` biçiminde argümanlı kurulum YAPMAZ, `npm ci`'yi depo ağacında KOŞMAZ (yalnız scratchpad
> kopyasında `--dry-run`; D-G116-12 kırmızı yolu `npx -y npm@10.9.9 install`dır). Kanıt komutu BİREBİR koşulabilir
> yazılır; özet yalnız o komutun çıktısıdır. Her kartın başına onay notu (tarih, kullanıcının birebir yanıtı, plan
> commit'i) yazılır; "onay yok gerekçesiyle durma" bulgudur. UI'yi etkileyen koşularda (K5, K7, K8) `frontend-design`
> skill'i Fable'ın görsel kapılarında devrededir (D-G116-18).

> **Onay notu (2026-10-27):** kullanıcı yanıtı birebir **"hepsi önerilen"** → K-G116-1…13 hepsi (a); plan commit
> `a0a94862`. Bu not her kartın başına birebir yazılır; "onay yok gerekçesiyle durma" bulgudur. Tek onay üç ara push'u
> (K3 / K10 / K12 sonrası) ve T-1'deki CLAUDE.md / §13.2 / hafıza istisna cümlesini kapsar.

**Goal:** `apps/web`'in 40 geride kalmış paketini (TypeScript 7 hariç) ve araç zincirini (Playwright, Supabase CLI,
CI Node, netlify pini) en güncel kararlı sürümlere 13 ayrı, tek commit'lik ve geri alınabilir koşuyla taşımak;
`npm audit`'in 9 kaydını 2 kabul edilmiş kayda indirmek; CI bütçe kapısının kör noktasını kapatmak; her adımda tam kapı
(tsc, lint, 10 273 test, build + bütçe + başlıklar; gerektiğinde e2e 74, pgTAP 7 197, `ui:tara` 98 × 4 × 2).

**Architecture:** Ürün davranışı değişmez; değişen şey bağımlılık sürümleri ve onların zorunlu kıldığı küçük uyarlamalar
(Vite config `import.meta.dirname`, jest-dom tip köprüsü, Sentry `dataCollection` kapalı listesi, sonner test izolasyonu,
Edge Function supabase-js sabitlemesi) + üç yeni bekçi (Radix tek-kopya, EF sürüm paritesi, toast izolasyonu) + Fable'ın
dağıtım betiğine tek kartlı bağımlılık koşusu bayrağı (T-1). Koşu sırası riskleri yalıtır: betik → ölçüm tabanı →
geliştirme araçları → derleyici → test altyapısı → güvenlik (zod) → düşük riskli çalışma zamanı → form → Radix → ikon →
Sentry → React / Router → Supabase CLI → CI Node.

**Tech Stack:** React 19 + Vite 8 (Rolldown) + Tailwind v4 + TS 6.0.3 strict · vitest 4 → 5 + jsdom + Testing Library ·
Playwright · Supabase CLI (Docker) + pgTAP · Deno 2.9.6 (`deno check`) · GitHub Actions (ubuntu-26.04, Node 22 → 24) ·
npm 11.16.0 yerel / 10.9.9 CI (Node 22) / 11.19.0 CI (Node 24).

**Spec:** `docs/superpowers/specs/2026-10-27-g116-bagimlilik-yukseltme-design.md` — §1.1 K-G116-1…13 (yanıt
bekliyor), §1.2 D-G116-1…19, §2 keşif, §3 hedef sürümler, §4 koşu sırası, §5 ertelenenler, §6 kapsam / yasaklar, §7
kapılar (+ 🔒 yayın), §9 açık sorular, §11 inşaatçı kontrolü. Araştırma:
`docs/superpowers/specs/2026-10-27-g116-arastirma/opus-sentez.md` (+ 8 grup notu, `ek-a.md`, `ek-b.md`).

## Global Constraints

- **Hedef = soğuma kuralı (K-G116-2 a):** her koşunun ilk adımı `npm view <paket> time --json` ile hedef sürüm HATTININ
  (x.y) ilk yayın tarihini doğrular; hat 7 günden gençse bir önceki hattın en yeni sürümü seçilir ve raporda yazılır;
  hat içi yama (x.y.Z) ve güvenlik düzeltmesi beklemez. `package.json` aralığı `^<hedef>`; npm'in caret altında çözdüğü
  daha yeni YAMA kabul edilir ve raporlanır. **Caret soğumayı deler (K1 denetçi bulgusu, 2026-10-27):** seçilen hat
  `latest` hattından ESKİYSE (daha genç bir minör hat yayımlanmışsa) aralık `~x.y.z` (tilde: yalnız yama) yazılır ki
  `npm install` genç hattı çekmesin; genç hat yoksa `^`. Tilde yazılan aralık koşu kaydına işlenir ve bir sonraki
  bağımlılık işinde yeniden değerlendirilir. Bu plandaki hedef sürümler 2026-10-27 değerleridir.
- **Bağımlılık koşusu protokolü (BKP — her K1…K10 kartının adımlarına birebir girer):**
  1. `git --no-optional-locks status --porcelain` → boş (kanıt). `git ls-files --eol apps/web/package.json
     apps/web/package-lock.json` → `i/lf w/crlf` (kanıt).
  2. Taban: `npx tsc --noEmit` 0; `npm audit --json` → `metadata.vulnerabilities` sayıları; `npm ls --depth=0` uyarısız;
     ilgili paketlerin kurulu sürümleri. Tam vitest süresi / sayıları ve bundle değeri için taban = bir önceki koşunun
     Fable kapanış ölçümü (karta yazılır; K1 kendi başında ölçer).
  3. `apps/web/package.json`'da YALNIZ kartın saydığı satırlar Edit ile değişir (`"paket": "^eski"` → `"^hedef"`).
  4. `cd apps/web && npm install` (argümansız). Çıktıda `npm error` / `npm ERR!` yok (npm ≥ 10 hata satırını `npm error`
     önekiyle basar — K1 denetçi bulgusu); `npm warn deprecated` varsa raporda; `npm warn allow-scripts` uyarısı yerel
     npm 11.16'da normaldir (kurulum betikleri izin listesi boş; CI npm 10.9.9'da bu kapı yok — K9 / K12'de yeniden
     değerlendirilir).
  5. `git diff -U0 apps/web/package.json` → yalnız hedef satırlar; `git diff --numstat apps/web/package-lock.json` →
     eklenen ve silinen her biri < (kilidin koşu başındaki satır sayısı / 2) — eşik her koşuda `wc -l` ile yeniden
     hesaplanır (K0 7 744, K1 sonrası 7 822, K2 sonrası 8 097 satır; K2 denetçi bulgusu) — tüm dosya CRLF→LF dönmedi;
     `git ls-files --eol` ikisi yine `w/crlf`.
  6. `npm ls <kartın paketleri>` → hedef sürüm; `npm ls --depth=0` → `ERR!` / `invalid` / `extraneous` / `UNMET` yok.
  7. **CI npm paritesi (D-G116-12):** `mkdir -p "$SCRATCH/g116-parite/<koşu>" && cp apps/web/package.json
     apps/web/package-lock.json "$SCRATCH/g116-parite/<koşu>/" && cd "$SCRATCH/g116-parite/<koşu>" && npx -y npm@10.9.9 ci
     --dry-run --ignore-scripts` → çıkış 0, çıktıda `Missing:` / `Invalid:` / `npm error` / `npm ERR!` yok (K2 ve K9 ayrıca
     `npm@11.19.0` ile; K12'den sonra yalnız `npm@11.19.0`). **Kırmızıysa:** depo ağacında `cd apps/web && npx -y
     npm@10.9.9 install` (argümansız) → adım 5–7 yinelenir; hâlâ kırmızıysa `engeller` (Fable). `$SCRATCH` = kartta
     verilen scratchpad dizini.
  8. `npx tsc --noEmit` 0 · `npm run lint` 0 · tam `npx vitest run` ARKA PLANDA (Bash `run_in_background`; `date +%s`
     başında ve sonunda; çıktı `$SCRATCH/g116-<koşu>-vitest.log`): dosya ≥ 527, test ≥ 10 273, 0 başarısız, 0
     yakalanmamış hata; süre raporda · D-G116-1 komutu (`VITE_SUPABASE_URL=https://ornek.supabase.co
     VITE_SUPABASE_ANON_KEY=sahte-anon-anahtar VITE_GOOGLE_GIRIS=1 VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
     VITE_SENTRY_DSN=https://00000000000000000000000000000000@o0.ingest.sentry.io/0 npx vite build && npm run
     check:bundle`) → "BAŞARILI", "Toplam (ilk yükleme)" değeri raporda (bağlayıcı); DSN'siz varyant bilgi ·
     `npm run check:headers` yeşil.
  9. `npm audit --json` sonrası sayıları ve kapanan kayıtların adları raporda.
  10. `npx vitest run tests/satir-atif-bekcisi.test.ts` yeşil (yeni yorumlarda satır numarası yok).
  11. Raporun `kanitlar` alanı: her adım için komut + çıktı özeti; "değişen dosyalar" `package.json`, `package-lock.json` +
      kartın kod dosyaları + D-G116-16 uyarlamaları (her biri gerekçeli).
- **Kart dışı zorunlu uyarlama (D-G116-16):** her bağımlılık koşusunun Workflow `kapsam`ına `apps/web/src`,
  `apps/web/tests`, `packages/shared/src` girer; Sonnet bu dizinlerde YALNIZ tsc / lint / vitest'in gösterdiği, davranış
  değiştirmeyen en küçük uyarlamayı yapar (tip, beklenen metin, kural adı); her dosya raporda gerekçeli; ürün davranışı
  değişikliği gerekiyorsa `engeller`. Kırmızı testin yanında AYNI nedenle boşa geçen (iddiası artık hiçbir şey ölçmeyen)
  kardeş test de aynı dosyada düzeltilebilir — raporda gerekçeli (K3 denetçi bulgusu: `settings-evrak.test.tsx` üçüncü
  test; jsdom 30.1 gizli alanı odaklamadığından iddia boşa geçiyordu).
- **Giriş paketi bütçesi (K-G116-1 a):** K0'a kadar 260 KB; K0 ile `BUDGET_BYTES = 290 * 1024` (geçici); K10'da kesin
  (D-G116-3: `N = ceil(DSN'li D-G116-1 + 6) + 8` → `<N> * 1024`; N > 290 ise koşu durur, Fable bulgusu). **K10 (2026-10-28): N = 296 → kullanıcı kararı "Bütçe 296 KB olsun" → K10b kesinleştirme 296.** Her koşu önceki
  koşunun değerine göre farkı raporlar; beklenen farklar (sim): K4 ≈ +6,1 KiB, K5 ≈ +2,6, K6 ≈ +2,4, K7 ≈ +0,3, K8 ≈ +0,8,
  K10 ≈ +10,0; K1 / K3 / K9 ≈ 0 (± 0,3); K2 ± 1,0 (Rolldown 1.1.5 → 1.2.15; ölçülen −0,39 — K2 denetçi bulgusu).
- **Satır sonları:** `package.json` / `package-lock.json` / üç workflow / `config.toml` / `teknik-mimari.md` CRLF ya da
  LF olabilir — her kart kendi dosyaları için `git ls-files --eol <dosya>` koşar; Edit mevcut sonu korur; yeni dosyalar
  LF; CRLF dosyada rapora "CR sayısı = satır sayısı" ölçümü (`tr -cd '\r' < dosya | wc -c` ↔ `wc -l`).
  `supabase/functions` karışık (19 CRLF / 52 LF).
- **Yasaklar (Sonnet; §6):** yeni doğrudan npm paketi / `overrides` (K-G116-11 b seçilmedikçe); `package-lock.json` elle;
  argümanlı `npm install`; `npm ci` depo ağacında; `git stash` / `checkout --` / `restore` / `reset` / `clean`; kural
  kapatarak lint yeşili (yeni kuraldan doğan hata varsa kaynakta en küçük düzeltme — D-G116-16; 10'dan çok dosya
  etkileniyorsa dur, `engeller`); yoruma / test başlığına satır numarası; arayüz metni koda gömme; `.env` / anahtarlar /
  `.claude/` / `.git`; `teknik-mimari.md` §19'un tarihli satırlarını değiştirme (yalnız yeni satır eklenir); Docker /
  Supabase CLI / Playwright komutları.
- **Scratchpad aynası (K6 dersi, 2026-10-28):** bir depo dizininin depo dışı kopyası YALNIZ `git ls-files <dizin>` ile izlenen dosyalardan kurulur (ör. `cd "e:/Proje/Kayıt" && git ls-files supabase/functions | while read -r f; do mkdir -p "<ayna>/$(dirname "$f")" && cp "$f" "<ayna>/$f"; done`); `cp -r <dizin>` YASAK — K6'da git'in yok saydığı `supabase/functions/.env` iki scratchpad dizinine kopyalandı (kopyalar içerik okunmadan silindi). Kart, ayna tarifinde kopyalama komutunu açıkça yazar.
- **Kapsam dışı (bu plana girmez):** TypeScript 7 (K-G116-3), Node 26, Deno 2.9.8, uuid override (K-G116-11 a),
  `radix-ui` şemsiye paketi, `fetchQuery` göçü, lucide alias temizliği, giriş paketini küçültme / Sentry enjeksiyonu,
  `engines` alanı, satır-atıf bekçisinin kapsam genişletmesi, bayat yorumlar (`arac-cubugu.tsx` Radix,
  `gelir-gider.spec.ts` sonner), `components/ui/toast.tsx`.
- **Ortam (Fable):** her e2e'den önce yerel `.env` + `VITE_GOOGLE_GIRIS=1 npm run build` (e2e `webServer` yalnız `preview`
  koşar) ve aynı gün `db reset` → `test db`; `npx playwright install chromium` **K1 kartı bittikten SONRA, K1 e2e'sinden
  önce** (Chromium 1248); K5 e2e'den önce `docker restart supabase_edge_runtime_anaokulu`; K11 Docker ön kontrolü + yığın
  geçişi (D-G116-17); her koşu temiz ağaçla (`porcelain` boş) başlar; ret / yükseltme sonrası D-G116-14 geri dönüşü
  (yalnız Fable).
- **Commit (Fable, koşu sonu):** tek commit; tip `chore(ci)` (T-1, K11, K12), `fix(ci)` (K0), `chore(deps)` (K1–K10);
  gövde Türkçe, kod uyarlaması ayrı madde, trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push
  yalnız K-G116-5'in belirlediği noktalarda; push kırmızı → günlük okunur, kök neden bir koşuya bağlanır, o koşu TEK
  commit'le düzeltilir ya da geri alınır.

## Review Focus

1. **Diyalog kapandıktan sonra sayfa tıklanabilir kalmalı:** Radix 1.3.1 ile modal kapanınca `document.body`'nin
   `pointer-events` stili boşa dönmeli (upstream #4189'un ikinci bulgusu). Pinlendi: T7 `apps/web/tests/ui/overlay.test.tsx`
   yeni `it` ("diyalog kapanınca body pointer-events geri gelir") + Fable klavye turu.
2. **Önceki testin toast'ı sonrakinde görünmemeli:** sonner 2.0.8 `subscribe` etkin toast'ları yeniden oynatır; 130 test
   dosyası gerçek `<Toaster` render eder (150 kabuk dâhil). Pinlendi: T5 `tests/ui/toast-yalitim.test.tsx` (iki ardışık
   test; ikincide ilk testin metni yok).
3. **Sentry veri toplama kapalı listesi gerçekten uygulanmalı:** mock'suz, gerçek `BrowserClient` ile
   `getDataCollectionOptions()` → `userInfo` / `cookies` / `urlQueryParams` false, `httpBodies` boş; sahte transport'a
   düşen ilk olayda `user.ip_address` yok. Pinlendi: T9 `tests/lib/sentry-data-collection.test.ts`.
4. **Kısmi Radix yükseltmesi çift kopya üretmemeli:** 11 iç paketin kilitte tek `node_modules/@radix-ui/<ad>` anahtarı,
   `react-use-previous` yok. Pinlendi: T7 `tests/radix-tek-kopya.test.ts`.
5. **Edge Function'ların supabase-js sürümü web ile aynı kalmalı:** 31 içe aktarma belirteci birbirine ve `package.json`
   alt sınırına eşit. Pinlendi: T5 `tests/ef-supabase-js-surum-paritesi.test.ts`.

## Tabanlar (2026-10-27 ölçümleri, HEAD `114e2efa`; inşaatçı kontrolüyle düzeltildi)

| Taban | Değer | Yöntem |
|---|---|---|
| `npx tsc --noEmit` · `npm run lint` | 0 · 0 | `apps/web` |
| tam vitest | 527 dosya (244 `.test.ts` + 283 `.test.tsx`) / 10 273 test (süre K1 başında ölçülür) | `npx vitest run` |
| pgTAP | 149 dosya (148 `supabase/tests/database` + `veli_portali.sql`) / 7 197 test | `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` |
| e2e | 74 test / 36 spec (`--list` ile teyit) | `npm run test:e2e` |
| `check:bundle` yerel D-G116-1 · canlı · CI (env'siz) | 252,11 KB (DSN'siz) · **259,04 KB** (24 giriş dosyası; Sentry enjeksiyonu 5,2) · 224,92 KB (koşu 40455774796) / 260 KB | `npx vite build && npm run check:bundle`; canlı `index.html` indirme |
| `npm audit` | 9 (5 high / 4 moderate): vite, zod, undici 8.9.0, source-map-js 1.2.1, brace-expansion (1.1.18 ×3, 2.1.4, 5.0.9), vitest, @vitest/mocker, uuid 8.3.2, exceljs | `npm audit --json` |
| `npm outdated` | 40 paket (§3 tablosu; 40 / 40 kurulu sürüm doğrulandı) | `npm outdated --json` |
| Node / npm yerel · CI | v24.18.0 / 11.16.0 · 22.23.3 / **10.9.9** (toolcache; Node 24 seçilirse 24.21.0 / 11.19.0) | CI günlüğü 40455774796; `ek-a.md` |
| kilit | `lockfileVersion 3`, 536 paket + kök, 7 744 satır, tek iç içe opsiyonel girdi `node_modules/playwright/node_modules/fsevents` | `package-lock.json` |
| Playwright | 1.62.1; yerel `ms-playwright` chromium-1234 + chromium-1243 | `npx playwright --version` |
| Supabase CLI pinleri | 2.116.0: üç workflow `SUPABASE_CLI` · CLAUDE.md pin satırı (1) + tarihçe (1) · teknik-mimari `supabase@2.116.0` 4 satır (§4.4 canlı, §12.1, §12.2, §19 tarihçe) · `e2e/global-setup.ts` 4 satır · `e2e/kura-kabul.spec.ts` 1 · yorum pinleri: `apps/web/scripts/buton-tarama.mjs`, `supabase/perf/g60_audit_kapsam_olcum.sql`, `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql`, `.claude/araclar/zengin-tohum.sql` (Fable) · Deno 2.9.6 | `grep -rn "2\.116\.0"` |
| EF `npm:@supabase/supabase-js@2` | **31 içe aktarma satırı** (26 `index.ts` + `_shared`; `grep -rlE "from ['\"]npm:@supabase/supabase-js@2['\"]"`) + 2 yorum anması (`platform-admin/export-xlsx.ts`, `_shared/rate-limit-kalan.ts`); `deno.json` / `deno.lock` / `import_map.json` YOK; teknik-mimari §7.2h 1 anma | `grep -rl` |
| `vite.config.ts` `__dirname` · `check-security-headers.mjs` `vite.config.ts:46` · Sentry eklentisi | 3 · 2 · `sentryVitePlugin` STATİK import (her vite / vitest açılışında yüklenir; çağrı yalnız jetonla) | `grep -n` |
| `src/lib/sentry.ts` `sendDefaultPii` · `tests/lib/sentry.test.ts` `it(` · başka `sendDefaultPii` anmaları | 1 · 17 · teknik-mimari §16 G97 maddesi, §19 (tarihçe), `public/_headers` yorumu (varsa) | `grep -rn sendDefaultPii` |
| `zodResolver(` · `<Toaster` render eden test dosyası · `toHaveFocus` | 69 satır / 59 dosya · 130 (+ "Toaster" sözcüğü 135; kabuk dâhil 150) · 45 | `grep -rl` / `grep -rc` |
| lucide ad / dosya · değişen ikon | 125 ad + `LucideIcon` / 185 dosya · 10 (CalendarClock, CalendarDays, CalendarOff, CalendarPlus, CalendarRange, CalendarX, CalendarX2, CheckCircle2 [11 dosya], IdCard, Smile) | `f-ui-katmani.md` §3 |
| Radix: Tabs tüketicisi · `tests/ui/overlay.test.tsx` · iç paketler | 13 (`grep -rlE "ui/tabs['\"]" apps/web/src`; + sarmalayıcı `tabs.tsx`) · 36 `it` / 5 describe · 11 iç paket bugün tek kopya; `react-use-previous` bugün VAR | kilit okuma |
| `scheduler` | 0.27.0 (react-dom 19.2.8 `^0.27.0`) → 19.3.1 ile 0.28.x | `node_modules/scheduler/package.json` |
| CI süresi (Node 22) | PR #141 27 dk 24 s / 23 dk 46 s; tavan 45 dk | memory |

## Koşu düzeni (fable-opus-sonnet — her koşu tek kart, Sonnet-A, `bagimlilikKosusu: true`)

| Koşu | Kart | Fable kapısı (koşu sonu) |
|---|---|---|
| T-1 | **Fable (kod dışı):** betik `bagimlilikKosusu` bayrağı + `betik-sinama.js` yeni kontrol + `gecmis-oynat.js` fark 0 + CLAUDE.md / teknik-mimari §13.2 / hafıza tek cümle | iki çevrimdışı araç yeşil; commit `chore(ci)`; K-G116-6 (a) onayı |
| K0 | **T0** ölçüm tabanı + CI bütçe kör noktası + deploy kapıları + `BUDGET_BYTES` 290 + teknik-mimari | D-G116-1 ≈ 252,8 (DSN'li) / 252,1 (DSN'siz) ± 0,5; CI-eşdeğeri env'siz ≈ 224,9 (kör noktanın yeniden üretimi); `check:headers`; satır-atıf belge modu; commit `fix(ci)` |
| K1 | **T1** vitest 4.1.12 + testing-library ×3 + eslint 10.13 + typescript-eslint 8.72 + Playwright 1.64.1 + `npm update brace-expansion undici source-map-js` | BKP; SONRA `npx playwright install chromium`; bayraklı build → `db reset` → `test db` → e2e 74 / 36; `ui:tara` 98 × 4 × 2 taşma 0; `ui:satir` / `ui:dugme` duman; `npm audit`: 5 kayıt kapandı |
| K2 | **T2** vite 8.3.5 + plugin-react 6.1.2 + `import.meta.dirname` ×3 + `check-security-headers.mjs` iki atıf | BKP (parite iki npm); e2e 74 / 36; `ui:tara`; `npm audit`: vite kapandı |
| K3 | **T3** vitest 5.0.5 (suite A) → jsdom 30.1.3 (suite B) + `tests/jest-dom-vitest.d.ts` + `fsModuleCache: false` + `.gitignore` `.vitest/` | BKP; Fable tam vitest + CI reporter komutu; **push 1** (K-G116-5 a) → CI yeşil + CI günlüğünde iki build adımının `check:bundle` toplamı ≥ 250 KB, supabase parçası ≈ 50+ kB gzip |
| K4 | **T4** zod 4.6.7 (+ K-G116-9 b ise üç şema `.int()` mesajı) | BKP (+≈ 6,1 KiB); e2e 74 / 36; `npm audit`: zod kapandı; `npm audit signatures` |
| K5 | **T5** supabase-js 2.118.0 web + 31 EF sabitlemesi + parite bekçisi; TanStack; tailwind-merge 3.7; react-day-picker 10.0.2; sonner 2.0.8 + `toast-yalitim` testi + `tests/setup.ts`; teknik-mimari §7.2h | BKP (+≈ 2,6); `npx -y deno@2.9.6 check */index.ts`; `docker restart supabase_edge_runtime_anaokulu` → e2e 74 / 36; `ui:tara`; iki temada toast görseli |
| K6 | **T6** react-hook-form ~7.90.0 (soğuma: 7.91 hattı 2026-10-23) + @hookform/resolvers ^6.0.1 + K5 açık bulguları (parite bekçisi deseni + 3 bayat yorum) | BKP (+≈ 2,4; suite süresi K5 kapanışına göre ± %10); e2e 74 / 36 |
| K7 | **T7** 13 Radix + `radix-tek-kopya` bekçisi + overlay `pointer-events` testi | BKP; e2e 74 / 36; `ui:tara`; klavye turu (Tabs #4224 davranışı iki ekranda belgelenir; diyalog içi DatePicker / Select / Dropdown aç-kapat + Esc + dış tıklama) |
| K8 | **T8** lucide-react (soğuma: koşu anında ≥ 7 günlük en yeni hat — 2026-10-28 06:12Z öncesi `~1.60.0`, sonrası `~1.61.0`) + K7 devri (overlay test yorumu) | BKP (+≈ 0,8); `ui:tara`; 10 ikon önce / sonra görüntüsü → kullanıcıya (K-G116-8) |
| K9 | **T9** Sentry: evre A `dataCollection` (v10.69) + testler → evre B @sentry/react 11.9 + vite-plugin 11.9 + teknik-mimari §8.8 / §16 | BKP (parite iki npm; DSN'li bağlayıcı; `npm ls @sentry/core` tek); vitest açılış süresi kıyası; e2e 74 / 36; 🔒 ilk main deploy'u |
| K10 | **T10** react 19.3.1 + react-dom + @types ×2 + react-router 8.5.1 + bütçe kesinleştirme (D-G116-3; ilk koşu N = 296 > 290 → kullanıcı kararı) + teknik-mimari §10.4b | BKP (+≈ 10); e2e 74 / 36; `ui:tara`; soğuk açılış sondası 1 / 1 / 1; **push 2** |
| K10b | **T10b** bütçe kesinleştirme 296 (kullanıcı kararı 2026-10-28) + `check-bundle-budget.mjs` + 8 bayat "260 KB" anması + teknik-mimari §10.4b / §7.2ae / §19 | `check:bundle` "Bütçe : 296.00 KB"; `ui:tara` 98 × 4 × 2; tam vitest; **push 2** |
| K11 | **T11** (Sonnet: metin) Supabase CLI 2.122.0 pinleri — üç workflow + `db push --linked` + CLAUDE.md pin satırı + teknik-mimari §4.4 / §12.1 / §12.2 + e2e iletileri ×5 + üç yorum pini | **Fable ÖNCE:** Docker ön kontrolü (#7344) → `stop --no-backup` → `start` (imaj etiketleri) → `status -o env` anahtarları → `db reset` → `test db` 149 / 7 197; kart SONRA; kapanış: bayraklı build → e2e 74 / 36; `config.toml` uyarıları; commit `chore(ci)` |
| K12 | **T12** `node-version: 24` ×3 + netlify pini + teknik-mimari §12 | scratchpad parite `npm@11.19.0`; `npx -y netlify@<sürüm> deploy --help` bayrakları; commit `chore(ci)`; **push 3** → CI süresi Node 22 ile kıyas (tavan 45 dk); `saas-ci`nin otomatik tetiklediği `saas-e2e` izlenir (elle ikinci tetik YOK) |
| Kapanış (Fable) | — | tüm kapılar; `npm audit` yalnız uuid + exceljs; `npm outdated` yalnız typescript; `docs/audit/116-bagimlilik-yukseltme.md`; §19 kapanış satırı; hafıza (4 kayıt); `.claude/araclar/zengin-tohum.sql` yorumu; K-G116-5'e göre push |

Kart kuralı: her koşu tek kart (betik zorlar); `genel` bulgu Sonnet-A'ya döner; Opus bölme aşamasında kabul
ölçütlerindeki sayıları (31 EF içe aktarma, 13 Radix, 17 `it`, 3 `__dirname`, 2 atıf, 36 overlay) kapsamdan yeniden sayar.

---

### Task -1: Dağıtım betiği `bagimlilikKosusu` bayrağı + kural metni (Fable — kod dışı, kendi aracı)

**Files:**
- Modify: `.claude/workflows/fable-opus-sonnet.js` (`BOLUMLEME_SEMASI` / bölme kontrolü, `ORTAK_SONNET_KURALLARI` kullanımı, `bolmeIstemi`, denetçi istemi, girdi doğrulaması)
- Modify: `.claude/araclar/betik-sinama.js` (yeni kontrol: bayraklı çağrıda iki kart → red; Sonnet istemi bağımlılık maddelerini taşır; bayraksız çağrı istemi değişmez)
- Modify: `CLAUDE.md` (Orkestrasyon → "Sonnet 5.5 × 2" maddesine tek cümle), `teknik-mimari.md` (§13.2 aynı cümle), hafıza `orkestrasyon-hiyerarsisi` (aynı cümle)

**Interfaces:**
- Produces: `args.bagimlilikKosusu: true` — (1) bölümleme yalnız 1 kart kabul eder (2 kart → yeniden bölme; ikinci kez → `durum: "hata"`); (2) Sonnet ve düzeltme istemlerinde ortak kuralların "`npm run build` KOŞMA … hedefli vitest" ve "Yeni npm paketi EKLEME" maddeleri şu metinle değişir: "BAĞIMLILIK KOŞUSU (tek kart): argümansız `npm install`, kartta yazılı `npm update <paket…>`, tam `npx vitest run` (arka planda), `npm run build` / `npx vite build`, `check:bundle`, `check:headers` KOŞABİLİRSİN. `package-lock.json`u yalnız npm yazar (Edit kuralı dışında). Geçişli bağımlılık değişimi yeni paket sayılmaz; doğrudan yeni paket / override yine YASAK."; (3) denetçi istemine "bu koşuda yukarıdaki izinler kural ihlali değildir" notu; (4) bayrak yokken istemler ve akış BİREBİR aynı.

- [ ] **Step 1: Yeni kontrol önce kırmızı** — `betik-sinama.js`'e üç kontrol: (a) bayraklı çağrıda sahte Opus iki kart verince ikinci bölme istenir ve yine iki kartsa `durum: "hata"`; (b) bayraklı Sonnet istemi "BAĞIMLILIK KOŞUSU" metnini içerir ve "`npm run build` KOŞMA" içermez; (c) bayraksız istem eski metni birebir taşır. Run: `node .claude/araclar/betik-sinama.js` → (a) ve (b) KIRMIZI (eski betik), (c) yeşil.
- [ ] **Step 2: Betik** — bayrak okuma + girdi doğrulaması (`bagimlilikKosusu` boolean), tek kart zorlaması, koşullu kural metni, denetçi notu. Run: `node .claude/araclar/betik-sinama.js` → hepsi yeşil.
- [ ] **Step 3: Geçmiş oynatma** — Run: `node .claude/araclar/gecmis-oynat.js` → eski koşularda çağrı sırası farkı 0 (bayrak yok).
- [ ] **Step 4: Kural metni** — CLAUDE.md Orkestrasyon "Sonnet 5.5 × 2" maddesine: "İstisna (G116, kullanıcı kararı K-G116-6, 2026-10-…): `bagimlilikKosusu: true` ile çağrılan koşu TEK karttır; o koşuda Sonnet argümansız `npm install`, tam `vitest run`, `npm run build` + `check:*` koşabilir ve `package-lock.json`u yalnız npm yazar." Aynı cümle teknik-mimari §13.2 ve hafıza kaydına.
- [ ] **Step 5: Commit** — `chore(ci): fable-opus-sonnet bagimlilikKosusu bayrağı (tek kart, npm install / build / tam vitest izni) + betik-sinama kontrolleri + CLAUDE.md / §13.2 / hafıza istisna cümlesi (G116 T-1)`

**Kabul:** `betik-sinama.js` yeşil (yeni üç kontrol dâhil) · `gecmis-oynat.js` fark 0 · CLAUDE.md / §13.2 / hafıza aynı cümle · tek commit.

---

### Task 0: Ölçüm tabanı + CI bütçe kör noktası + deploy kapıları + `BUDGET_BYTES` (Koşu K0 · Sonnet-A, tek kart)

**Files:**
- Modify: `.github/workflows/saas-ci.yml` (`- run: npm run build` adımı ve "vite build (Sentry DSN açık) + check:bundle" adımı)
- Modify: `.github/workflows/saas-deploy.yml` (`npm run build` adımından sonra iki yeni adım)
- Modify: `apps/web/scripts/check-bundle-budget.mjs` (`const BUDGET_BYTES = 260 * 1024;` satırı + üstündeki yorum)
- Modify: `teknik-mimari.md` (§10.4b yeni revizyon paragrafı; §12.1 adımlar maddesi; §12.2 deploy adımları cümlesi; §19 yeni satır)

**Interfaces:**
- Produces: D-G116-1 ölçüm komutu; `BUDGET_BYTES` geçici değeri (`290 * 1024`); CI build adımlarının env sözleşmesi (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_GIRIS`, `VITE_TURNSTILE_SITE_KEY` — sahte, gizli değil).

- [ ] **Step 1: Kör noktayı yerelde yeniden üret** — Run (apps/web): `VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build && npm run check:bundle` → "Toplam (ilk yükleme)" ≈ 224,9 KB (± 0,5); supabase parçası ≈ 23,5 KB gzip. Çıktı rapora.
- [ ] **Step 2: Canlı-benzeri tabanı ölç** — Run: D-G116-1 komutu (DSN'li) → ≈ 252,8 KB (± 0,5), "BAŞARILI"; DSN'siz varyant ≈ 252,1. İki değer rapora. Not: canlı 259,04 (Sentry enjeksiyonu + env) — yerelde oluşmaz.
- [ ] **Step 3: `saas-ci.yml` — iki build adımına adım düzeyi `env:`** — `- run: npm run build` adımı `name: npm run build (canlı-benzeri env)` + `env:` bloğuyla dört sahte değişkeni alır; DSN'li adımın mevcut `env:` bloğuna aynı dört satır eklenir. Üstüne yorum: "G116 K0 (2026-10-27) — CI ölçümü canlı-temsilî: `src/lib/supabase.ts` env yokken `createClient`'ı ölü koda düşürür, supabase-js (~27 KB gzip) paketten düşer; CI 224,92 KB ölçerken yerel 252,11, canlı 259,04 KB'tı (Sentry eklentisi yayında her parçaya hata-ayıklama kimliği ekler, ≈ 5 KB). Değerler SAHTE / herkese açık biçimdir (Turnstile: Cloudflare test anahtarı), gizli değil; `vitest` adımı etkilenmesin diye iş düzeyine konmaz." Yorumda satır numarası yok.
- [ ] **Step 4: `saas-deploy.yml` — build sonrası iki kapı** — `npm run build` adımından hemen sonra `- run: npm run check:bundle` ve `- run: npm run check:headers` (`working-directory: apps/web`), yorum: "G116 K0 — canlı paketin bütçesi ve güvenlik başlıkları deploy'da da ölçülür (önce hiçbir CI adımı canlı paketi ölçmüyordu); kapılar `db push`tan önce koşar, kırmızıda hiçbir şey yayımlanmaz".
- [ ] **Step 5: `BUDGET_BYTES`** — `const BUDGET_BYTES = 290 * 1024;` + yorum "G116 K0 (2026-10-27): 260 → 290 GEÇİCİ — tüm bağımlılık hedefleriyle canlı ilk yükleme ≈ 281 KiB (yerel sim 274 + Sentry yayın enjeksiyonu); K10 sonrası `ceil(DSN'li yerel ölçüm + 6) + 8` KB'a çekilir (§10.4b, D-G116-3)".
- [ ] **Step 6: YAML doğrulaması** — Run (apps/web): `npx -y js-yaml@4 ../../.github/workflows/saas-ci.yml > /dev/null && npx -y js-yaml@4 ../../.github/workflows/saas-deploy.yml > /dev/null && echo ok` → `ok` (js-yaml `node_modules`'ta YOK; yalnız bu yol).
- [ ] **Step 7: teknik-mimari** — §10.4b sonuna "**G116 K0 (REVİZYON 2026-10-27)**" paragrafı: kör nokta (kanıt zinciri: CI 224,92 ↔ yerel 252,11 ↔ canlı 259,04; yalnız supabase parçası + Sentry enjeksiyonu), D-G116-1 komutu birebir (DSN'li bağlayıcı), bütçe kararı (K-G116-1 yanıtı), "K10'da kesinleşir (+6 KB yayın payı + 8 KB)". §12.1 adımlar maddesine `npm run build` yanına "(canlı-benzeri sahte env — G116 K0)"; §12.2 deploy cümlesine `check:bundle` + `check:headers`. §19'a yeni satır.
- [ ] **Step 8: Doğrulama** — Run: `npx vite build && npm run check:bundle` (yerel `.env` ile) → BAŞARILI; `npm run check:headers` → yeşil; `npx vitest run tests/satir-atif-bekcisi.test.ts` → yeşil; `git diff --stat` yalnız dört dosya.
- [ ] **Step 9: Commit (Fable)** — `fix(ci): bütçe kapısı canlı-temsilî ölçüm (sahte Supabase env), deploy'a check:bundle + check:headers, BUDGET_BYTES geçici 290 KB (G116 K0)`

**Kabul:** Step 1 ≈ 224,9 ve Step 2 ≈ 252,8 / 252,1 çıktıları raporda · iki build adımında dört env satırı (`grep -c "VITE_SUPABASE_URL: https://ornek.supabase.co" .github/workflows/saas-ci.yml` = 2) · deploy'da `check:bundle` ve `check:headers` birer kez, `db push`tan önce · `BUDGET_BYTES` 290 · YAML `ok` · teknik-mimari üç bölüm + §19 · satır-atıf 0 · `check:headers` yeşil.

---

### Task 1: Geliştirme araçları yamaları + güvenlik kilit yenilemesi + Playwright 1.64.1 (Koşu K1 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (7 satır: `vitest ^4.1.12`, `@testing-library/react ^16.3.3`, `@testing-library/user-event ^14.6.8`, `@testing-library/jest-dom ^7.0.1`, `eslint ^10.13.0`, `typescript-eslint ^8.72.1`, `@playwright/test ^1.64.1`)
- Modify (npm): `apps/web/package-lock.json`
- Modify (D-G116-16, gerekirse): yeni lint kuralının gösterdiği kaynak dosyalar

**Interfaces:**
- Produces: tam vitest SÜRE tabanı (Step 2) — K2 / K3 bununla kıyaslar.

- [ ] **Step 1: BKP 1–2** (+ soğuma: `npm view typescript-eslint time --json` → 8.72 hattının ilk yayını ≥ 7 gün mü; değilse 8.71.x; raporda).
- [ ] **Step 2: Süre tabanı** — Run (arka planda): `npx vitest run` (değişiklik ÖNCESİ) → dosya / test / süre rapora.
- [ ] **Step 3: BKP 3–4** (7 satır Edit → `npm install`).
- [ ] **Step 4: Kilit güvenlik yenilemesi** — Run: `npm update brace-expansion undici source-map-js` → `npm ls undici` ≥ 8.12.2 (jsdom altında); `npm ls brace-expansion` → her kopya kendi hattının düzeltilmiş sürümünde (1.1.21+, 2.1.7+, 5.0.12+); `npm ls source-map-js` ≥ 1.2.2; `npm ls jsdom` → **30.0.0** (30.1.x DEĞİL — Vitest 4 ile Blob uyumsuz).
- [ ] **Step 5: BKP 5–7**; `grep -c '"node_modules/playwright/node_modules/fsevents"' package-lock.json` → beklenen 0 (iç içe girdi kalkar); 1 kalırsa raporda nedeni (`npm explain fsevents`).
- [ ] **Step 6: BKP 8–10**; `npm run lint` yeni kuraldan hata üretirse D-G116-16 (en küçük düzeltme; > 10 dosya → dur).
- [ ] **Step 7: `npm audit`** — `vitest`, `@vitest/mocker`, `undici`, `brace-expansion`, `source-map-js` kayıtları YOK; kalan: vite, zod, uuid, exceljs.
- [ ] **Step 8: Commit (Fable)** — `chore(deps): vitest 4.1.12, testing-library (react 16.3.3 / user-event 14.6.8 / jest-dom 7.0.1), eslint 10.13, typescript-eslint 8.72, Playwright 1.64.1; kilit güvenlik yenilemesi undici / brace-expansion / source-map-js (G116 K1)`

**Kabul:** BKP tamamı · `npm ls jsdom` 30.0.0 · audit 5 kayıt kapandı · bundle ± 0,3 · tam vitest ≥ 527 / 10 273 · Fable: kart bittikten SONRA `npx playwright install chromium` (1248) → bayraklı build → `db reset` → `test db` → e2e 74 / 36, `ui:tara` taşma 0.

---

### Task 2: Vite 8.3.5 + @vitejs/plugin-react 6.1.2 + `import.meta.dirname` + bayat atıflar (Koşu K2 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`vite ^8.3.5`, `@vitejs/plugin-react ^6.1.2`)
- Modify (npm): `apps/web/package-lock.json`
- Modify: `apps/web/vite.config.ts` (üç `path.resolve(__dirname, …)` → `path.resolve(import.meta.dirname, …)`: `@shared` alias, `zod` alias, `server.fs.allow`)
- Modify: `apps/web/scripts/check-security-headers.mjs` (başlık yorumundaki ve hata iletisi dizesindeki `vite.config.ts:46` → "`vite.config.ts` `build.sourcemap` koşulu")

- [ ] **Step 1: BKP 1–2** (soğuma: vite 8.3 hattı ≥ 7 gün; yama 8.3.5 beklemez — 8.3.0–8.3.2 advisory'li, 8.3.3+ temiz; koşu gününde daha yeni 8.3.x varsa o).
- [ ] **Step 2: BKP 3–4.**
- [ ] **Step 3: `vite.config.ts`** — üç `__dirname` → `import.meta.dirname` (Node ≥ 20.11). `grep -c "__dirname" apps/web/vite.config.ts` → 0. (Dosya tsconfig dışıdır — kanıt Step 6'nın başarılı build'idir.)
- [ ] **Step 4: `check-security-headers.mjs`** — iki atıf simge adıyla; `grep -c "vite.config.ts:46" apps/web/scripts/check-security-headers.mjs` → 0.
- [ ] **Step 5: BKP 5–7** — parite `npm@10.9.9` VE `npm@11.19.0`; `npm ls lightningcss` → iki kopya (ölçülen yerleşim: kök `node_modules/lightningcss` 1.32.0 [`@tailwindcss/node` TAM pini], `node_modules/vite/node_modules/lightningcss` 1.33.0 [vite `^1.33.0`]; plandaki ilk anlatım tersti — K2 denetçi bulgusu) raporda (beklenen); `npm ls jsdom` → 30.0.0.
- [ ] **Step 6: Native yükleyici uyarısı** — Run: `npx vite build 2>&1 | tee "$SCRATCH/g116-k2-build.log" | tail -5; grep -ciE "__dirname|native" "$SCRATCH/g116-k2-build.log"` → 0 (`warn` kalıbı ölçüte GİRMEZ: exceljs parçasının 500 kB `chunkSizeWarningLimit` uyarısı vite 8.1.5'te de vardı — K2 denetçi bulgusu; config yükleyicisi build / dev / preview'da aynı; dev dumanı Fable'ın e2e'siyle (`preview`) kapsanır).
- [ ] **Step 7: BKP 8–10** (+ DSN'siz varyant bilgi).
- [ ] **Step 8: `npm audit`** — vite kayıtları YOK.
- [ ] **Step 9: Commit (Fable)** — `chore(deps): vite 8.3.5 + @vitejs/plugin-react 6.1.2; vite.config import.meta.dirname; check-security-headers bayat satır atıfları simge adıyla (G116 K2)`

**Kabul:** BKP (iki npm) · `__dirname` 0 · `vite.config.ts:46` 0 · uyarı 0 · audit vite kapandı · bundle ± 0,3 · Fable: bayraklı build → e2e 74 / 36, `ui:tara`.

---

### Task 3: Vitest 5.0.5 (suite A) + jsdom 30.1.3 (suite B) + jest-dom tip köprüsü + `fsModuleCache` + `.vitest/` (Koşu K3 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`vitest ^5.0.5`, sonra `jsdom ^30.1.3`)
- Modify (npm): `apps/web/package-lock.json`
- Create: `apps/web/tests/jest-dom-vitest.d.ts`
- Modify: `apps/web/vite.config.ts` (`test` bloğu kökü: `fsModuleCache: false` + gerekçe yorumu)
- Modify: `.gitignore` (`.vitest/` satırı, yorumlu blok "Vitest 5 rapor / önbellek dizini")
- Modify (D-G116-16, gerekirse): `clearMocks` / jsdom odak değişikliğinin kırdığı testler

**Interfaces:**
- Produces: `tests/jest-dom-vitest.d.ts` — tsconfig `include: ["tests"]` ile otomatik dâhil; başka dosya onu içe aktarmaz.
  **K3 sonucu (2026-10-27):** köprü GEREKMEDİ — Vitest 5.0.5 kurulu ve köprüsüzken `npx tsc --noEmit` 0 hata (spec §9
  madde 1); dosya yazılmadı. `clearMocks` ön kontrolü CLI bayrağıyla koşulamaz (Vitest `--clearMocks` bilmez; satır içi
  projelere CLI geçersiz kılması ulaşmaz) → Opus scratchpad sarmalayıcı config ile ölçtü: 527 / 10 273 / 0. D-G116-16 tek
  dosya: `tests/routes/settings-evrak.test.tsx` (jsdom 30.1 `display:none` altındaki alanı odaklamaz — testler satırı
  "Düzenle" ile açıyor; gerçek tarayıcı davranışı).

- [ ] **Step 1: BKP 1–2** + **`clearMocks` ön kontrolü** (yükseltme ÖNCESİ, Vitest 4.1.12): Run (arka planda): `npx vitest run --clearMocks` → başarısız test sayısı rapora (beklenen 0; kırmızı varsa dosya adları — Step 9 (i) için ön bilgi).
- [ ] **Step 2 (suite A): vitest** — BKP 3–4 yalnız `vitest ^5.0.5` (jsdom aralığı DEĞİŞMEZ; `npm ls jsdom` → 30.0.0).
- [ ] **Step 3: YAMASIZ tsc (kırmızı kanıtı)** — Run: `npx tsc --noEmit 2>&1 | tee "$SCRATCH/g116-k3-tsc-yamasiz.log" | tail -3; grep -c "error TS" "$SCRATCH/g116-k3-tsc-yamasiz.log"` → > 0 (TS2339 `toBeInTheDocument` vb.); sayı rapora. 0 ise köprü GEREKSİZ → Step 4 atlanır, raporda yazılır.
- [ ] **Step 4: Tip köprüsü** — `apps/web/tests/jest-dom-vitest.d.ts` (LF):
  ```ts
  // G116 K3 — Vitest 5 `Matchers<R, T>` bildirir; @testing-library/jest-dom 7.0.1 `types/vitest.d.ts`
  // `Assertion<T = any>` genişletir ve birleşmez (jest-dom #738, PR #742 açık). Bu dosya jest-dom
  // yayımlanana dek yerel köprüdür; yayımlanınca SİLİNİR.
  import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';
  declare module 'vitest' {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- bildirim birleştirmesi, gövde yok
    interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown>
      extends TestingLibraryMatchers<unknown, R> {}
  }
  ```
  Tip parametreleri Vitest 5.0.5'in bildirimiyle BİREBİR aynı olmalı (TS2428). Run: `npx tsc --noEmit` → 0.
- [ ] **Step 5: `vite.config.ts`** — `test:` kökünde `css: true` yanına `fsModuleCache: false,` + yorum: "G116 K3 — Vitest 5.0.4+ varsayılanı açık; bayat dönüşüm riski (vitest #11575) ve Vite 8.3.5 `code.charCodeAt` çakışması (#11682, düzeltme #11709 yayımlanmadı). Önbellek kazancı bu suite'te ölçülmedi; yeniden değerlendirme: Vitest ≥ 5.1."
- [ ] **Step 6: `.gitignore`** — `.vitest/`.
- [ ] **Step 7: Suite A** — BKP 5–7; Run (arka planda): `npx vitest run` → ≥ 527 / 10 273, 0 başarısız; süre (T1 tabanına göre) rapora.
- [ ] **Step 8 (suite B): jsdom** — BKP 3–4 yalnız `jsdom ^30.1.3` → `npm ls jsdom` 30.1.3; BKP 5–7; Run (arka planda): `npx vitest run` → ≥ 527 / 10 273, 0 başarısız; süre rapora (A ↔ B farkı).
- [ ] **Step 9: Kırmızı yolu** — A'da kırmızı: (i) `clearMocks` kaynaklıysa ilgili testte açık `vi.fn` kurulumu düzeltilir (D-G116-16) ya da gerekçeli `clearMocks: false`; B'de kırmızı: (ii) jsdom odak modeli → testin beklentisi düzeltilir (D-G116-16) ya da `jsdom ^30.0.0`a geri Edit → `npm install` → raporda `engeller` (Fable kararı); (iii) sınıflandırılamıyorsa `engeller`.
- [ ] **Step 10: CI reporter komutu** — Run: `npx vitest run --reporter=default --reporter=json --outputFile.json=vitest-report.json && node -e "const r=require('./vitest-report.json');console.log(r.numTotalTestSuites,r.numTotalTests,r.success)" && rm vitest-report.json` → dosya `apps/web/vitest-report.json`'da oluştu, `success true`, sayılar Step 8 ile aynı; `git --no-optional-locks status --porcelain` `.vitest` ya da rapor göstermez.
- [ ] **Step 11: BKP 8–10** (lint: `.d.ts`te en fazla iki gerekçeli `eslint-disable-next-line`; bundle ± 0,3).
- [ ] **Step 12: Commit (Fable)** — `chore(deps): vitest 5.0.5 + jsdom 30.1.3; jest-dom Matchers<R, T> tip köprüsü; fsModuleCache kapalı; .vitest/ yok sayılır (G116 K3)` → **push 1** (K-G116-5 a) → CI yeşil + günlükte iki build adımının `check:bundle` toplamı ≥ 250 KB ve supabase parçası ≈ 50+ kB gzip.

**Kabul:** yamasız tsc > 0 kaydı + yamalı 0 · lint 0 · suite A ve B ≥ 527 / 10 273, iki süre · JSON reporter `apps/web/vitest-report.json` · `npm ls vitest jsdom @vitest/mocker` 5.0.5 / 30.1.3 / 5.0.5 · `.vitest/` ignore · bundle ± 0,3 · Fable tam vitest tekrar; push sonrası CI kanıtı.

---

### Task 4: zod 4.6.7 (Koşu K4 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`zod ^4.6.7`)
- Modify (npm): `apps/web/package-lock.json`
- Modify (yalnız K-G116-9 b): `packages/shared/src/classes.ts`, `locations.ts`, `onboarding.ts` (kapasite `.int()` çağrılarına mevcut mesaj)
- Modify (D-G116-16, gerekirse): kapasite ondalık giriş metnini bekleyen test(ler) — `grep -rn "TAM_SAYI_HATA" apps/web/tests packages/shared` ile bulunur; K-G116-9 (a) ise beklenen metin yeni davranışa çevrilir

- [ ] **Step 1: BKP 1–4.**
- [ ] **Step 2: Kilit bütünlüğü** — Run: `node -e "const l=require('./package-lock.json');console.log(l.packages['node_modules/zod'].version, l.packages['node_modules/zod'].integrity)"` ve `npm view zod@4.6.7 dist.integrity gitHead` → integrity dizesi TAM eşit, gitHead `b500a2ee…`; `npm audit signatures` → "verified".
- [ ] **Step 3: BKP 5–7.**
- [ ] **Step 4: Hedefli** — Run: `npx vitest run tests/shared` → yeşil; kapasite testi K-G116-9'a göre.
- [ ] **Step 5: BKP 8–10** (lint: `eslint-plugin-react-hooks` 7.1.1 + zod v4 çözümü; bundle ≈ +6,1 KiB rapora).
- [ ] **Step 6: `npm audit`** — zod YOK; kalan yalnız uuid + exceljs (2 orta).
- [ ] **Step 7: Commit (Fable)** — `chore(deps): zod 4.6.7 (GHSA-mrhx-c7xc-m3w5) (G116 K4)`

**Kabul:** BKP · integrity tam eşit · signatures · audit 2 kayıt · bundle raporu · Fable e2e 74 / 36 (formlar).

---

### Task 5: Çalışma zamanı minörleri + sonner izolasyonu + Edge Function supabase-js sabitlemesi (Koşu K5 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`@supabase/supabase-js ^2.118.0`, `@tanstack/react-query ^5.105.0` [soğuma: 5.104.x], `tailwind-merge ^3.7.0`, `react-day-picker ^10.0.2`, `sonner ^2.0.8`)
- Modify (npm): `apps/web/package-lock.json`
- Modify: `apps/web/tests/setup.ts` (`import { toast } from 'sonner'`; `afterEach(() => { for (const t of toast.getToasts()) toast.dismiss(t.id); })` + yorum)
- Create: `apps/web/tests/ui/toast-yalitim.test.tsx`
- Modify (K-G116-12 a): `supabase/functions/**/*.ts` içinde `from 'npm:@supabase/supabase-js@2'` geçen **31** dosya → `@2.118.0` (liste: `grep -rlE "from ['\"]npm:@supabase/supabase-js@2['\"]" supabase/functions`; her dosya Read + Edit; iki yorum anması DOKUNULMAZ)
- Create (K-G116-12 a): `apps/web/tests/ef-supabase-js-surum-paritesi.test.ts`
- Modify: `teknik-mimari.md` (§7.2h `npm:@supabase/supabase-js@2` cümlesi → `@2.118.0 (G116 K5 sabitlemesi; bekçi ef-supabase-js-surum-paritesi)`; §19 satırı)

**Interfaces:**
- Produces: `ef-supabase-js-surum-paritesi.test.ts` (node projesi) — `apps/web/package.json` `dependencies["@supabase/supabase-js"]`'ten `^`/`~` soyulmuş sürüm; `supabase/functions` altında `fs.readdirSync(dir, { recursive: true })` ile `.ts` dosyaları; regex `/from\s+['"]npm:@supabase\/supabase-js@([0-9][^'"]*)['"]/g` (yalnız içe aktarma biçimi; yorumlar sayılmaz); iddialar: eşleşme ≥ 31, farklı sürüm kümesi boyutu 1, değer === web sürümü.

- [ ] **Step 1: BKP 1–4** (soğuma: `npm view @tanstack/react-query time --json` → 5.105 hattı ≥ 7 gün değilse 5.104.x; raporda).
- [ ] **Step 2: toast izolasyon testi (kırmızı önce)** — `tests/ui/toast-yalitim.test.tsx`: `describe('sonner toast izolasyonu (G116 K5)')`; `it('ilk test: Toaster ile toast görünür')` → `render(<Toaster />)`, `toast('G116 sızıntı sondası')`, `await screen.findByText(…)`; `it('ikinci test: önceki testin toast’ı yeniden oynatılmaz')` → yeni `render(<Toaster />)`, kısa bekleme (`await new Promise(r => setTimeout(r, 100))`), `expect(screen.queryByText('G116 sızıntı sondası')).toBeNull()`. Run (setup değişikliği YOKKEN): `npx vitest run tests/ui/toast-yalitim.test.tsx` → ikinci `it` KIRMIZI (2.0.8 yeniden oynatma). Kırmızı çıkmazsa raporda yaz (önlem yine eklenir, gerekçe: upstream davranışı).
- [ ] **Step 3: `tests/setup.ts` önlemi** — kimlikli kapatma döngüsü + yorum "G116 K5 — sonner 2.0.8 `subscribe` etkin toast'ları yeni Toaster'a yeniden oynatır; kimliksiz `dismiss()` `dismissedToasts`'a eklemez, bu yüzden kimlikle kapatılır; testler arası sızıntı önlenir (D-G116-5)". Run: aynı test → yeşil. Yeşil olmazsa `engeller` (`toast.tsx` kart dışı).
- [ ] **Step 4: EF sabitlemesi (K-G116-12 a)** — 31 dosya Edit; `grep -rnE "from ['\"]npm:@supabase/supabase-js@2['\"]" supabase/functions | wc -l` → 0; `grep -rlE "from ['\"]npm:@supabase/supabase-js@2.118.0['\"]" supabase/functions | wc -l` → 31; `git ls-files --eol` ile CRLF dosyalar korunmuş.
- [ ] **Step 5: Parite bekçisi** — `tests/ef-supabase-js-surum-paritesi.test.ts` (`it('her Edge Function içe aktarması supabase-js için web paketiyle aynı sürümü taşır')`, `it('içe aktarma sayısı tabanın altına düşmez')` → ≥ 31). Run → yeşil; kırmızı önce: bir dosyada `@2.118.0` → `@2` geçici Edit → kırmızı → geri al (raporda).
- [ ] **Step 6: Deno tip kapısı** — Run (supabase/functions): `npx -y deno@2.9.6 check */index.ts 2>&1 | tail -3; echo "exit=${PIPESTATUS[0]}"` → exit=0.
- [ ] **Step 7: BKP 5–7**; `npm ls @supabase/supabase-js @supabase/postgrest-js` → 2.118.0 / 2.118.0.
- [ ] **Step 8: BKP 8–10** (tam vitest: 130 Toaster dosyası kirlenme yok; bundle ≈ +2,6 KiB).
- [ ] **Step 9: teknik-mimari** — §7.2h cümlesi + §19.
- [ ] **Step 10: Commit (Fable)** — `chore(deps): @supabase/supabase-js 2.118.0 (web + 31 Edge Function sabitlemesi + sürüm parite bekçisi), TanStack Query 5.104.5 (soğuma: ~5.104.5; K5 denetçi bulgusu 5 — kurulu sürüm yazılır), tailwind-merge 3.7, react-day-picker 10.0.2, sonner 2.0.8 + toast izolasyonu (G116 K5)`

**Kabul:** BKP · toast testi kırmızı→yeşil kanıtı · EF 0 / 31 · parite bekçisi yeşil (+ kırmızı kanıtı) · deno check 0 · Fable: `docker restart supabase_edge_runtime_anaokulu` → bayraklı build → `db reset` → e2e 74 / 36; `ui:tara`; iki temada toast görseli.

---

### Task 6: react-hook-form + @hookform/resolvers (Koşu K6 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`react-hook-form ^7.91.0` — `npm view react-hook-form dist-tags.latest` ≥ 7.92.0 ve hat ≥ 7 gün ise o; `@hookform/resolvers ^6.0.1` — 6.0 hattı < 7 gün ise `^5.9.2` [zod çözücü bayt-özdeş])
- Modify (npm): `apps/web/package-lock.json`
- Modify (D-G116-16, gerekirse): tip uyarlaması gerektiren form dosyaları
- Modify (K5 açık düşük bulguları — Fable kararı 2026-10-28: ayrı koşu açmak yerine K6 kartında kapatılır, commit gövdesinde ayrı madde): `apps/web/tests/ef-supabase-js-surum-paritesi.test.ts` (K5 denetçi bulgusu 1: `BELIRTEC` deseni sürümsüz ve rakamla başlamayan belirteçleri de yakalar — `/froms+['"]npm:@supabase/supabase-js(?:@([^'"]*))?['"]/g`; sürümsüz (`undefined`) ya da `^` / `~` / `latest` ile başlayan değer sapma sayılır ve ilk `it` kırmızı olur; kırmızı-önce: scratchpad aynasında sürümsüz `from 'npm:@supabase/supabase-js'` içe aktaran ek `index.ts` → kırmızı, aynasız depo → yeşil); `supabase/functions/_shared/rate-limit-kalan.ts` (başlık yorumu: alıntı `@2.118.0`; `apps/web/tests/functions/rol-mantik.test.ts:1-6` satır atfı → `rol-mantik.test.ts`in 'EF aynası' dosya başı yorumu — G107; yalnız yorum satırları, kod değişmez); `apps/web/tests/functions/rate-limit-kalan.test.ts` (dosya başı yorumundaki alıntı `@2.118.0`); `apps/web/tests/routes/onboarding.test.tsx` ('zaten_uye' testindeki yorum: "sonner eski toast'ı yeni aboneye tekrar yayınlamaz" → "sonner 2.0.7'de eski toast yeni aboneye yayınlanmıyordu; 2.0.8 yeniden oynatır — kalıcı kapı bu yüzden toast değil EmptyState"; iddia değişmez)

- [ ] **Step 1: BKP 1–4** (soğuma kararı raporda; `npm view` çıktılarıyla; taban süre = K5 kapanış ölçümü).
- [ ] **Step 2: BKP 5–7**; `npm ls @hookform/resolvers react-hook-form` beklenen; peer uyarısı yok.
- [ ] **Step 3: Hedefli** — Run: `npx vitest run tests/features/child-form.test.tsx tests/routes/children-form.test.tsx tests/features/lottery-form-dialog.test.tsx tests/routes/settings-attendance-alerts.test.tsx` + `FormField` (`components/ui/form-field.tsx`, RHF `Controller`; 328 kullanım / 58 dosya) testleri (`grep -rl "FormField" apps/web/tests | head -5`) → yeşil.
- [ ] **Step 3b: K5 açık bulguları** — bekçi deseni (kırmızı-önce aynada) + üç yorum düzeltmesi (Edit; satır sonları korunur — `rate-limit-kalan.ts` için `git ls-files --eol`). Run: `npx vitest run tests/ef-supabase-js-surum-paritesi.test.ts tests/functions/rate-limit-kalan.test.ts tests/routes/onboarding.test.tsx tests/satir-atif-bekcisi.test.ts` → yeşil; `grep -rn "supabase-js@2'" supabase/functions apps/web/tests` → 0 (yorumlar dâhil); `cd supabase/functions && npx -y deno@2.9.6 check */index.ts` → 0.
- [ ] **Step 4: BKP 8–10** — tam vitest süresi K5 kapanış süresinin (Fable 2026-10-28: 111 sn duvar / 109,11 sn vitest) ± %10'u (RHF #13944); dışındaysa raporda "performans gerilemesi" notu (Fable K-G116-2 kapsamında 7.92.0 beklemeyi değerlendirir); bundle ≈ +2,4 KiB.
- [ ] **Step 5: Commit (Fable)** — `chore(deps): react-hook-form <kurulu> + @hookform/resolvers <kurulu> + K5 devirleri (parite bekçisi deseni, üç bayat yorum) (G116 K6)` (Fable ön ölçümü 2026-10-27 22:55 UTC: 7.91 hattı 2026-10-23 → 4 gün, GENÇ → `~7.90.0` [7.90.0 2026-10-11]; resolvers 6.0 hattı 2026-10-19 → 8 gün → `^6.0.1` [6.0.1 2026-10-27 yama]; Opus bölmede yeniden ölçer)

**Kabul:** BKP · tsc 0 (69 `zodResolver` + cast'ler) · süre raporu · K5 devirleri: bekçi deseni kırmızı-önce kanıtı + `supabase-js@2'` anması 0 + satır-atıf bekçisi yeşil · Fable e2e 74 / 36.

---

### Task 7: 13 Radix paketi + tek-kopya bekçisi + overlay `pointer-events` testi (Koşu K7 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (13 satır: avatar ^1.3.1, checkbox ^1.4.1, dialog ^1.3.1, dropdown-menu ^2.2.1, label ^2.1.17, popover ^1.3.1, radio-group ^1.5.1, select ^2.4.1, separator ^1.2.0, slot ^1.5.0, switch ^1.4.1, tabs ^1.2.1, tooltip ^1.4.1)
- Modify (npm): `apps/web/package-lock.json`
- Create: `apps/web/tests/radix-tek-kopya.test.ts`
- Modify: `apps/web/tests/ui/overlay.test.tsx` (yeni `it`; mevcut 36 `it` / 5 describe korunur)
- Modify (D-G116-16, gerekirse): Radix davranış değişikliğinin kırdığı testler

**Interfaces:**
- Produces: `radix-tek-kopya.test.ts` (node projesi) — kilit `packages` anahtarları; iç paket listesi `['react-focus-scope','react-dismissable-layer','react-presence','react-portal','react-primitive','react-context','primitive','react-roving-focus','react-collection','react-popper','react-slot']`; her ad için `/^node_modules\/(.*\/)?@radix-ui\/<ad>$/` eşleşen anahtar sayısı === 1; `react-use-previous` anahtarı 0.

- [ ] **Step 1: BKP 1–2**; bekçiyi ÖNCE yaz ve mevcut kilitte koş → tek-kopya iddiaları bugün YEŞİL (iç paketler zaten tek kopya), yalnız `react-use-previous` iddiası KIRMIZI (bugün var) — kırmızı-önce kanıtı budur; raporda.
- [ ] **Step 2: BKP 3–4** (13 satır tek Edit turu, tek `npm install`).
- [ ] **Step 3: Tek kopya** — Run: `npm ls @radix-ui/react-focus-scope @radix-ui/react-dismissable-layer @radix-ui/react-presence @radix-ui/react-portal @radix-ui/react-primitive @radix-ui/react-context @radix-ui/primitive @radix-ui/react-roving-focus @radix-ui/react-collection @radix-ui/react-popper @radix-ui/react-slot --all 2>&1 | grep -oE "@radix-ui/(react-focus-scope|react-dismissable-layer|react-presence|react-portal|react-primitive|react-context|primitive|react-roving-focus|react-collection|react-popper|react-slot)@[0-9.]+" | sort -u` → TAM 11 satır (her iç paket TEK sürüm; çıktı raporda — K7 denetçi bulgusu 1: ad kısıtı olmayan desen `npm ls`in bastığı üst paketleri de sayıp 27 satır veriyordu) ve `npm ls @radix-ui/react-use-previous` → "(empty)". Bekçi → yeşil.
- [ ] **Step 4: overlay testi** — `tests/ui/overlay.test.tsx`'e `it('diyalog kapanınca body pointer-events geri gelir (Radix 1.3.1, #4189)')`: Dialog aç → `document.body.style.pointerEvents` `'none'` → Esc ile kapat → `await waitFor(() => expect(document.body.style.pointerEvents).toBe(''))`.
- [ ] **Step 5: BKP 5–7.**
- [ ] **Step 6: Hedefli** — Run: `npx vitest run tests/ui/overlay.test.tsx tests/ui/form-controls.test.tsx` → 37 + 44 yeşil; Tabs / Select / DropdownMenu / Tooltip kullanan test dosyaları (`grep -rlE "ui/tabs|SekmeCubugu|DisaAktarMenusu|ui/select" apps/web/tests | head -8`) yeşil.
- [ ] **Step 7: BKP 8–10** (tam vitest; jsdom askıda kalmaz — süre ± %10; bundle ≈ +0,3).
- [ ] **Step 8: Commit (Fable)** — `chore(deps): Radix 13 paket (dialog 1.3.1, popover 1.3.1, tooltip 1.4.1, select 2.4.1, dropdown-menu 2.2.1, tabs 1.2.1, slot 1.5.0, …) + tek-kopya bekçisi + overlay pointer-events testi (G116 K7)`

**Kabul:** BKP · bekçi `react-use-previous` kırmızı→yeşil · 11 iç paket tek sürüm · overlay 37 · Fable: bayraklı build → e2e 74 / 36; `ui:tara`; klavye turu (Tabs fare → Shift+Tab → Tab davranışı iki ekranda kaydedilir — K-G116-7 a belgesi; diyalog içi DatePicker / Select / Dropdown aç-kapat + Esc + dış tıklama).

---

### Task 8: lucide-react — soğuma hattı (koşu günü `~1.61.0`; başlık K8 denetçi bulgusu 1 ile düzeltildi) + K7 devri (Koşu K8 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`lucide-react` — soğuma K-G116-2 a, Fable ön ölçümü 2026-10-28T01:12Z: 1.62.0 2026-10-27 (1 g), 1.61.0 2026-10-21T06:12Z, 1.60.0 2026-10-20T06:15Z → koşu 2026-10-28T06:12Z öncesiyse ≥ 7 günlük en yeni hat 1.60 → `~1.60.0`; sonrasıysa 1.61 → `~1.61.0`; 1.62 hattı 2026-11-03T06:14Z'ye dek genç; Opus bölmede yeniden ölçer)
- Modify (npm): `apps/web/package-lock.json`
- Modify (K7 açık düşük bulgusu 4 — yalnız yorum satırları, CRLF korunur, 37 `it` değişmez): `apps/web/tests/ui/overlay.test.tsx` — dosya başı jsdom notu ("pointer-events kısıtı yok") ve 'overlay (karartma) tıklanınca kapanır' testindeki brief §5 notu, K7'nin eklediği `pointer-events` testiyle çelişmeyecek biçimde netleştirilir: notun kastı user-event tıklamasının engellenmemesi (overlay ve içerikte `pointer-events: auto`), body'de `pointer-events: none` olması değil.

- [ ] **Step 1: BKP 1–4.**
- [ ] **Step 2: Ad kapsamı** — Run: `npx tsc --noEmit` → 0 (125 ad + `LucideIcon`).
- [ ] **Step 3: Node projesi** — Run: `npx vitest run --project node tests/components/komut-kutusu-mantik.test.ts tests/components/hizli-eylemler-katalog.test.ts` → yeşil (`exports` "node" koşulu; §9 madde 14).
- [ ] **Step 3b: K7 açık bulgusu** — overlay.test.tsx iki yorum netleştirmesi (Edit; `git diff -U0` çıktısında her `-` / `+` satırı yorum); Run: `npx vitest run tests/ui/overlay.test.tsx tests/satir-atif-bekcisi.test.ts` → 37 + 116 yeşil; `git ls-files --eol apps/web/tests/ui/overlay.test.tsx` → `w/crlf`, CR = satır.
- [ ] **Step 4: BKP 5–10** (bundle ≈ +0,8 KiB; tam vitest 530 / 10 290, süre K7 kapanışına göre ± %10).
- [ ] **Step 5: Commit (Fable)** — `chore(deps): lucide-react <kurulu> (soğuma; 10 ikon çizimi — K-G116-8) + K7 devri (overlay test yorumu) (G116 K8)`

**Kabul:** BKP · Fable: `ui:tara`; 10 ikonun önce / sonra görüntüsü (kenar çubuğu takvim ikonları, veli Bugün CheckCircle2 / Smile, Bilgilerim IdCard; HEAD derlemesi ↔ K8 derlemesi, 1280 açık tema) kullanıcıya sunulur; red → tek commit geri alma.

---

### Task 9: Sentry — `dataCollection` kapalı listesi (v10 üzerinde) → @sentry/react 11.9 + @sentry/vite-plugin 11.9 (Koşu K9 · Sonnet-A)

**Files:**
- Modify: `apps/web/src/lib/sentry.ts` (`sendDefaultPii: false,` → `dataCollection: VERI_TOPLAMA,`; yeni `export const VERI_TOPLAMA` [`as const` YOK — D-G116-13]; başlık yorumu güncellemesi; yorumda `beforeSend(` biçimi YAZILMAZ — redaksiyon bekçisi sayar)
- Modify: `apps/web/tests/lib/sentry.test.ts` (mock seçenek tipi `sendDefaultPii?: boolean` → `dataCollection?: typeof VERI_TOPLAMA`; `it('sendDefaultPii: false init seçeneklerinde geçer (KVKK bulgu #4)')` → `it('dataCollection kapalı listesi init seçeneklerinde geçer (KVKK bulgu #4, Sentry 11)')`, iddia `expect.objectContaining({ dataCollection: expect.objectContaining({ userInfo: false, urlQueryParams: false }) })`)
- Create: `apps/web/tests/lib/sentry-data-collection.test.ts` (node projesi; `window` gerekirse dosya başına `// @vitest-environment jsdom` — `DOM_TS` listesine dokunulmaz)
- Modify: `apps/web/package.json` (`@sentry/react ^11.9.0`, `@sentry/vite-plugin ^11.9.0`; soğuma hattın altına inerse ≥ 11.8.0)
- Modify (npm): `apps/web/package-lock.json`
- Modify: `teknik-mimari.md` (§8.8 yeni revizyon paragrafı; §16 "Hata izleme (Sentry) — hukuki metin paritesi (G97)" maddesindeki `sendDefaultPii: false` ifadesi → `dataCollection` kapalı listesi; §19 satırı; tarihli satırlar değişmez), `apps/web/public/_headers` (yalnız `sendDefaultPii` yorumu varsa)

**Interfaces:**
- Produces: `export const VERI_TOPLAMA = { userInfo: false, cookies: false, httpHeaders: { request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] }, response: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] } }, httpBodies: [], urlQueryParams: false, graphQL: { document: false, variables: false }, genAI: { inputs: false, outputs: false }, databaseQueryData: false };` (`src/lib/sentry.ts`; hem v10.69 hem v11.9 tipinde geçerli; `queues` / `mcp` yazılmaz; tip denetimi `Sentry.init` ve `new BrowserClient` çağrılarında).

- [ ] **Step 1 (evre A): BKP 1–2** (paket değişikliği YOK) + **açılış tabanı**: Run ×3: `date +%s%3N; npx vitest run tests/lib/sentry.test.ts > /dev/null; date +%s%3N` → medyan ms rapora.
- [ ] **Step 2: `sentry.ts`** — `VERI_TOPLAMA` + `dataCollection: VERI_TOPLAMA` (`sendDefaultPii` satırı kalkar); başlık yorumuna "G116 K9 — `sendDefaultPii` Sentry 11'de kaldırıldı; `dataCollection` verilmezse SDK geniş toplamaya döner (MIGRATION.md 'Don't leave dataCollection unset'), bu yüzden kapalı liste AÇIKÇA yazılır; v10.69'da davranış-nötr (tarayıcı entegrasyonlarında tek etkin anahtar `userInfo`, zaten false)". `grep -c "sendDefaultPii" apps/web/src/lib/sentry.ts` → 0.
- [ ] **Step 3: `sentry.test.ts`** güncellemesi; `grep -c "it(" apps/web/tests/lib/sentry.test.ts` → 17.
- [ ] **Step 4: Gerçek istemci testi** — `tests/lib/sentry-data-collection.test.ts`: `import { BrowserClient } from '@sentry/react'`; sahte transport olayları bir diziye biriktirir; `new BrowserClient({ dsn: 'https://00000000000000000000000000000000@o0.ingest.sentry.io/0', integrations: [], transport, stackParser: () => [], dataCollection: VERI_TOPLAMA })`; `it('getDataCollectionOptions kapalı listeyi çözer (mock yok)')` → `userInfo === false`, `cookies === false`, `urlQueryParams === false`, `httpBodies` boş; `it('yakalanan ilk olayda IP alanı yok')` → `client.captureException(new Error('g116'))` + `await client.flush()` → transport'a düşen zarfın olayında `user?.ip_address` tanımsız (ve kurulu core `sdk.settings.infer_ip` yazıyorsa `=== 'never'` — Sonnet `grep -rn infer_ip node_modules/@sentry/core/build/esm` ile raporlar). Run: `npx vitest run tests/lib tests/sentry-fe-redaksiyon-guard.test.ts tests/https-guard.test.ts tests/appshell-lazy-guard.test.ts` → yeşil (v10.69 üzerinde — kanıt rapora "evre A").
- [ ] **Step 5 (evre B): BKP 3–4** (iki satır). Ek (K1 denetçi bulgusu): `sentry` CLI SDK'sının ikilisi nasıl geliyor —
  `npm view sentry@<kurulan> optionalDependencies scripts` (platform paketi mi, `postinstall` indirmesi mi) raporda; yerel
  npm 11.16'da `allow-scripts` boş olduğundan postinstall KOŞMAZ (uyarı normal, yerelde jeton yok → zararsız); CI npm 10.9.9
  betikleri koşar; Node 24 / npm 11.19 için K12 kartı doğrular.
- [ ] **Step 6: BKP 5–7** (parite `npm@10.9.9` ve `npm@11.19.0` — oxc-parser opsiyonel girdileri); `npm ls @sentry/core` → tek 11.9.x; `npm ls @sentry/bundler-plugins sentry oxc-parser` → mevcut (yeni geçişli paket sayısı raporda).
- [ ] **Step 7: BKP 8–10** — DSN'li (bağlayıcı) ve DSN'siz D-G116-1 (DSN'li listede `sentry` parçası giriş yükünde YOK; iki değer raporda); **açılış kıyası:** Step 1'in komutu ×3 → medyan; `vite.config.ts` eklentiyi statik içe aktardığı için her vite / vitest açılışında yüklenir — fark raporda (± %20 dışındaysa not, kabulü düşürmez).
- [ ] **Step 8: teknik-mimari** — §8.8 "**REVİZYON 2026-… (G116 K9)**: `sendDefaultPii: false` → `dataCollection` kapalı listesi (`VERI_TOPLAMA`); @sentry/react 11.9 / @sentry/vite-plugin 11.9 (`sentry` CLI SDK, FSL-1.1 lisanslı arka uç — bugünkü `@sentry/cli` ile aynı sınıf); DSN'li parça boyutu <ölçülen> KB gzip; 🔒 ilk main deploy'unda 'Successfully uploaded source maps' + ilk olayda IP yok + Sentry projesinde IP saklama kapalı."; §16 G97 maddesi; `grep -rn "sendDefaultPii" teknik-mimari.md apps/web/public/_headers apps/web/src` → yalnız §19 tarihçe satırları; §19 yeni satır.
- [ ] **Step 9: Commit (Fable)** — `chore(deps): @sentry/react 11.9 + @sentry/vite-plugin 11.9; sendDefaultPii → dataCollection kapalı listesi (KVKK bulgu #4), gerçek BrowserClient testi (G116 K9)`

**Kabul:** evre A kanıtı (v10 tsc 0 + 4 test dosyası yeşil) · evre B BKP · `@sentry/core` tek · DSN'li girişte sentry parçası yok · `sendDefaultPii` yalnız §19 · `it(` 17 · açılış kıyası · Fable e2e 74 / 36; 🔒 listeye deploy doğrulaması.

---

### Task 10: React 19.3.1 + react-dom + @types + react-router 8.5.1 (soğuma: 8.5 hattı ≥ 7 gün, 8.5.1 yama) + bütçe kesinleştirme (Koşu K10 · Sonnet-A)

**Files:**
- Modify: `apps/web/package.json` (`react ^19.3.1`, `react-dom ^19.3.1`, `@types/react ^19.3.0`, `@types/react-dom ^19.3.0`, `react-router ^8.5.1` — K10 denetçi bulgusu 2: 8.5.1 yama 2026-10-27, hat 8.5.0 2026-10-19)
- Modify (npm): `apps/web/package-lock.json`
- Modify: `apps/web/scripts/check-bundle-budget.mjs` (`BUDGET_BYTES` kesin değer, D-G116-3)
- Modify: `teknik-mimari.md` (§10.4b kesin bütçe cümlesi; §19 satırı; §7.2ae "(260 KB)" anması → kesin değer — K0 denetçi bulgusu)
- Modify (K0 denetçi bulgusu; D-G116-16 kapsamı): `apps/web/src` ve `apps/web/tests` yorumlarındaki bayat "260 KB" bütçe anmaları (`grep -rn "260 KB" apps/web/src apps/web/tests` ile bulunur; ör. `components/layout/sidebar.tsx`, `topbar.tsx`) → kesin değer; yalnız yorum / belge metni, davranış yok
- Modify (D-G116-16, gerekirse): @types/react 19.3 tip uyarlamaları

- [ ] **Step 1: BKP 1–4** (`npm ls scheduler` → 0.28.x).
- [ ] **Step 2: BKP 5–7.**
- [ ] **Step 3: Hedefli** — Run: `npx vitest run tests/ui/overlay.test.tsx tests/components/app-shell.test.tsx tests/components/page-container.test.tsx tests/routes` + yükleme kapısı testleri (`grep -rl "YuklemeKapisi\|yukleme-kapisi" apps/web/tests`) → yeşil.
- [ ] **Step 4: BKP 8** — DSN'li D-G116-1 → `OLCULEN` KB. `N = ceil(OLCULEN + 6) + 8`; N ≤ 290 ise `BUDGET_BYTES = N * 1024` + yorum "G116 K10 (2026-…): kesin bütçe — ölçülen OLCULEN KB + 6 KB yayın payı (Sentry enjeksiyonu + env) + 8 KB pay; D-G116-3"; N > 290 ise satır değişmez, raporda `engeller` (Fable bulgusu → kullanıcı).
- [ ] **Step 5: BKP 9–10**; `grep -rn "UNSAFE_" apps/web/src | wc -l` → 0.
- [ ] **Step 6: teknik-mimari** — §10.4b "bütçe <N> KB (G116 K10 kesinleştirme; ölçülen OLCULEN, yayın payı 6)"; §19.
- [ ] **Step 7: Commit (Fable)** — `chore(deps): react 19.3.1 + react-dom 19.3.1 + @types/react 19.3 + react-router 8.5.1; bütçe kesinleştirme <N> KB (G116 K10)` → **push 2**. **K10 KOŞUSU (2026-10-28, `wf_2d68edb3-418`) YÜKSELTİLDİ:** OLCULEN 281,81 (K9 264,48 → +17,33; beklenti ≈ +10) → N = 296 > 290 → kullanıcı kararı (K-G116-1 a); uygulama uygun, 3 dosya commit'siz; denetçi ipucu: artış React kodundan değil giriş parçasının 28 ek ön yüklenen parçaya bölünmesinden (51 parça tek akışta 272,22 KB; salt parçalanma maliyeti ≈ 9,59 KB; `manualChunks` / `advancedChunks` yok) — tetikleyici paket Fable ölçümüyle ayrılır, seçenekler kullanıcıya.

**Kabul:** BKP · `BUDGET_BYTES` = N · Fable: bayraklı build → e2e 74 / 36; `ui:tara`; soğuk açılış sondası kurucu / öğretmen / veli tam sayfa kaplaması 1 / 1 / 1 (G113 1e yöntemi: önizleme 4173, `role=status` tam sayfa kaplaması sayımı, +400 ms REST gecikmesiyle de); push sonrası CI yeşil.

---

### Task 10b: Bütçe kesinleştirme 296 KB (kullanıcı kararı) + bayat "260 KB" anmaları + teknik-mimari (Koşu K10b · Sonnet-A, tek kart)

**Karar:** K10 koşusunda N = ceil(281,81 + 6) + 8 = 296 > 290 → kullanıcı 2026-10-28: "Bütçe 296 KB olsun" (iki yükseltme kalır; K-G116-1 tavanı 296). Paket değişikliği YOK.

**Files:**
- Modify: `apps/web/scripts/check-bundle-budget.mjs` (`BUDGET_BYTES = 296 * 1024` + K10 yorumu: ölçülen 281,81 + 6 + 8; kullanıcı kararıyla 290 tavanı 296)
- Modify (yalnız yorum metni): 8 bayat "260 KB" anması (7 dosya; `subscription/messages.ts`teki tarihli ölçüm anmaları "o tarihte" ile işaretlenir)
- Modify: `teknik-mimari.md` (§10.4b revizyon paragrafı: 296; §7.2ae canlı cümlesi: 296; §19 yeni K10b satırı — K10 "ERTELENDİ" satırı tarihçe olarak kalır)

- [ ] **Step 1:** `BUDGET_BYTES` Edit → `npm run check:bundle` → "Bütçe : 296.00 KB" BAŞARILI (DSN'li build üzerinde; toplam 281,81 ± 0,5).
- [ ] **Step 2:** 8 anma Edit (satır sonları korunur) → `grep -rn "260 KB|260KB|260 kB" apps/web/src apps/web/tests apps/web/scripts` → yalnız işaretli tarihli anmalar.
- [ ] **Step 3:** teknik-mimari (§10.4b + §7.2ae + §19) → `tablo-tara` 0 / 0 / 0; `grep -c "gzip bütçesini (260 KB)" teknik-mimari.md` → 0.
- [ ] **Step 4:** tsc 0 · lint 0 · `npx vitest run tests/legal-lazy-guard.test.ts tests/satir-atif-bekcisi.test.ts` yeşil · tam vitest (arka planda) 531 / 10 292.
- [ ] **Step 5: Commit (Fable)** — `chore(ci): giriş yükü bütçesi 296 KB kesinleştirildi (kullanıcı kararı; ölçülen 281,81 + 6 + 8) + bayat 260 KB anmaları (G116 K10b)` → **push 2**.

**Kabul:** `check:bundle` 296 · anmalar · teknik-mimari · Fable: `ui:tara` 98 × 4 × 2; tam vitest; push 2 → CI yeşil + CI `check:bundle` iki değer.

---

### Task 11: Supabase CLI 2.116.0 → 2.122.0 (Koşu K11 · Fable ön kontrolü + Sonnet-A metin kartı)

**Fable ÖNCE (kart açılmadan; D-G116-17):**
- [ ] Docker ön kontrolü (#7344): `docker version --format '{{.Server.Version}}'` (bugün 29.8.1; 29.9.x ise risk notu); `docker container inspect g116-olmayan-kapsayici --format '{{json .State}}'; echo "exit=$?"` → çıkış 1 + "No such container" (0 + boş durum ise DUR → K-G116-12 (c) kullanıcıya).
- [ ] Soğuma + varsayılan teyidi: `npm view supabase dist-tags --json`; `curl -s https://raw.githubusercontent.com/supabase/cli/v<hedef>/apps/cli/src/command-internal/db-bootstrap/db-setup.ts | grep -n "autoExposeNewTables"` → `getOrElse(..., () => true)` aynı; değiştiyse DUR.
- [ ] Yeni yığın: `npx -y supabase@2.122.0 stop --no-backup && npx -y supabase@2.122.0 start` → "Started supabase local development setup"; `docker ps --format '{{.Image}}' | sort` (postgres 17.11.0.006, realtime v2.147.1, storage v1.84.19, edge-runtime v1.77.8 beklenir); `start` uyarıları (config.toml) kaydedilir; `npx -y supabase@2.122.0 status -o env | grep -cE "^(API_URL|ANON_KEY)="` → 2 (değer basılmaz).
- [ ] pgTAP: `npx -y supabase@2.122.0 db reset && npx -y supabase@2.122.0 test db` → `Files=149, Tests=7197`, `Result: PASS`. Kırmızıysa kart açılmaz → D-G116-14 geri dönüşü, kullanıcıya.

**Files (Sonnet):**
- Modify: `.github/workflows/saas-ci.yml`, `saas-deploy.yml`, `saas-e2e.yml` (`SUPABASE_CLI: supabase@2.122.0` + G40 yorum bloğuna "G116 K11 (2026-…): 2.116.0 → 2.122.0" satırı); `saas-deploy.yml` `npx -y $SUPABASE_CLI db push` → `db push --linked` (CLI uyarısı; davranış aynı)
- Modify: `CLAUDE.md` ("Yerel Supabase komutları sürüme pinli" maddesi: `npx -y supabase@2.122.0 …`; tarihçe cümlesi korunur, sonuna "G116 K11 ile 2.122.0" eklenir) — K-G116-12 onayıyla
- Modify: `teknik-mimari.md` (§4.4 pin cümlesi; §12.1 ve §12.2 `supabase@2.116.0` cümleleri + `--linked`; §19 satırı; §4.6 ve §19 tarihçe değişmez)
- Modify: `apps/web/e2e/global-setup.ts` (4 ileti satırı), `apps/web/e2e/kura-kabul.spec.ts` (1); yorum pinleri `apps/web/scripts/buton-tarama.mjs`, `supabase/perf/g60_audit_kapsam_olcum.sql`, `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql`
- Modify (yalnız Fable'ın `start` çıktısı zorladıysa, kartta yazılı): `supabase/config.toml`

- [ ] **Step 1: Pin metinleri** — tüm dosyalar Edit. Run: `grep -rn "supabase@2\.116\.0" .github CLAUDE.md apps/web supabase/perf supabase/tests | wc -l` → 0; `grep -n "supabase@2\.116\.0" teknik-mimari.md` → yalnız §19 tarihçe satırı (liste raporda; §4.4 / §12.1 / §12.2'de 0); `grep -c "db push --linked" .github/workflows/saas-deploy.yml` → 1.
- [ ] **Step 2: YAML** — `npx -y js-yaml@4` üç dosya → `ok` ×3; satır-atıf belge modu yeşil; `npx tsc --noEmit` 0 (e2e dosyaları tsconfig'te).
- [ ] **Step 3: Commit (Fable)** — `chore(ci): Supabase CLI 2.116.0 → 2.122.0 (üç workflow + db push --linked, CLAUDE.md pin satırı, teknik-mimari §4.4 / §12, e2e iletileri, yorum pinleri) (G116 K11)`

**Kabul:** Fable ön kontrol + `start` + imaj listesi + `status` anahtarları + pgTAP 149 / 7 197 PASS · pin grep 0 / §19 · `--linked` · YAML ok ×3 · Fable kapanış: bayraklı build → e2e 74 / 36 (yeni imajlarla); `config.toml` değişikliği yalnız gerekçeyle.

---

### Task 12: CI Node 24 + netlify CLI pini (Koşu K12 · Sonnet-A)

**Files:**
- Modify: `.github/workflows/saas-ci.yml`, `saas-deploy.yml`, `saas-e2e.yml` (`node-version: 22` → `24`; `check-latest` yazılmaz — D-G116-7)
- Modify: `.github/workflows/saas-deploy.yml` (`npx netlify deploy` → `npx -y netlify@<sürüm> deploy`, yorum "G116 K12 — pin; G40 CLI dersi")
- Modify: `teknik-mimari.md` (§12.1 Node notu; §12.2 netlify komutu; §19 satırı)

- [ ] **Step 1: Sürümler** — `npm view netlify time --json` → soğuma kuralına uyan en yeni (bugün 27.14.x); `curl -s https://raw.githubusercontent.com/actions/runner-images/main/images/ubuntu/Ubuntu2604-Readme.md | grep -A3 "Node.js"` → 24.x toolcache (raporda).
- [ ] **Step 2: Edit'ler** — `grep -c "node-version: 24" .github/workflows/saas-ci.yml .github/workflows/saas-deploy.yml .github/workflows/saas-e2e.yml` → 1 / 1 / 1; `grep -c "npx -y netlify@" .github/workflows/saas-deploy.yml` → 1.
- [ ] **Step 3: Parite + bayrak teyidi** — scratchpad kopyasında `npx -y npm@11.19.0 ci --dry-run --ignore-scripts` → 0; `npx -y netlify@<sürüm> deploy --help | grep -E "\-\-prod|\-\-dir|\-\-no-build"` → üç bayrak listelenir (deploy YOK).
- [ ] **Step 3b: npm 11 kurulum betikleri (K1 denetçi bulgusu)** — `npx -y npm@11.19.0 config get allow-scripts` ve `dangerously-allow-all-scripts` → değerler raporda; npm 11.19 kurulum betiklerini varsayılan olarak BLOKLUYORSA deploy'un `npm ci` adımında `@sentry/cli` / `sentry` ikilisi kurulmaz → `engeller` (Fable → kullanıcı: `.npmrc` izin listesi ya da `npm ci` bayrağı kararı; ikili optionalDependencies ile geliyorsa sorun yok — T9 Step 5 ek ölçümü).
- [ ] **Step 4: YAML `ok` ×3**; satır-atıf belge modu; teknik-mimari.
- [ ] **Step 5: Commit (Fable)** — `chore(ci): CI Node 22 → 24 (üç workflow) + netlify CLI pini (G116 K12)` → **push 3**.

**Kabul:** üç `node-version: 24` · netlify pini + üç bayrak · parite · Fable: push sonrası `ci` yeşil ve süre Node 22 kaydıyla kıyas (tavan 45 dk); `saas-ci`nin otomatik tetiklediği `saas-e2e` koşusu izlenir (elle tetik YOK); netlify pini ilk main deploy'unda 🔒 izlenir.

---

## Fable kapanış kapısı (G116 kabul — spec §7 birebir)

- [ ] T-1 + 13 commit `dev`'de (T-1 / K11 / K12 `chore(ci)`, K0 `fix(ci)`, K1–K10 `chore(deps)`); her biri tek koşu.
- [ ] `npx tsc --noEmit` 0 · `npm run lint` 0 · tam vitest ≥ 527 / 10 273 · pgTAP 149 / 7 197 (CLI 2.122.0) · e2e 74 / 36 ·
      D-G116-1 (DSN'li) ≤ kesin bütçe (değer rapora) · `check:headers` · `ui:tara` 98 × 4 × 2 taşma 0.
- [ ] `npm audit --json` → yalnız uuid + exceljs (2 orta); `npm audit signatures` temiz; `npm outdated` → yalnız typescript
      (+ soğuma kuralıyla bekletilenler listelenir); `npm ls --depth=0` temiz; parite `npm@11.19.0` 0.
- [ ] Belge: teknik-mimari §4.4 / §7.2h / §8.8 / §10.4b / §12.1 / §12.2 / §13.2 / §16 / §19 (koşu satırları + kapanış
      satırı); CLAUDE.md (T-1 cümlesi + K11 pini); `docs/audit/116-bagimlilik-yukseltme.md` (koşu tablosu, kapı değerleri,
      bütçe önce / sonra [252,11 yerel / 259,04 canlı → ölçülen], audit önce / sonra, devirler, Fable bulguları, 🔒 yayın
      listesi + geri-alma sırası K12 → K11 → K9); hafıza (`g116-bagimlilik-yukseltme`, `supabase-cli-default-acl-suruklenmesi`,
      `deno-yerel-kapi`, `orkestrasyon-hiyerarsisi`); `.claude/araclar/zengin-tohum.sql` yorum pini.
- [ ] Push: K-G116-5 (a) ise K3 / K10 / K12 sonrası; her push öncesi 🔒 Actions dakikası; kırmızı yolu Global Constraints.

## Koşullu kalemler (kullanıcı kararına bağlı — onay sorusuyla birlikte)

| Karar | Seçenek | Plan değişikliği |
|---|---|---|
| K-G116-1 | (b) | T0 `BUDGET_BYTES` değişmez; K4'ten itibaren bütçe aşımı kesin → G116 giriş paketi küçültme işinden SONRA koşar (bu plan beklemede) |
| K-G116-2 | (b) | Soğuma adımları düşer; bugünkü `latest` hedefler |
| K-G116-3 | (b) | Yeni kart T-TS7: `@typescript/typescript6` + `@typescript/native` (iki yeni bağımlılık, kullanıcı onayı), lint zinciri + tsc kanıtı; K1'den sonra |
| K-G116-4 | (b) | T3: `vitest ^4.1.12` kalır, `jsdom` `~30.0.0`a sabitlenir, tip köprüsü / `fsModuleCache` / `.vitest` düşer |
| K-G116-5 | (b) | Ara push yok; CI doğrulamaları kapanış push'unda |
| K-G116-6 | (b) | T-1 düşer; Sonnet yalnız `package.json` Edit'i; `npm install`, parite, tam vitest, build Fable'da (kanıt Fable raporunda) |
| K-G116-6 | (c) | Reddedilir: paralel kart `node_modules` yarışı → (a) ya da (b) seçilmeli |
| K-G116-7 | (b) | T7'ye `components/ui/tabs.tsx` geçici çözümü + test (ayrı kart adımı; davranış: fare tıklamasında odağı etkin sekmede tutmak; `frontend-design`) |
| K-G116-7 | (c) | T7 düşer; 13 Radix ertelenir (§5 yeniden ölçme) |
| K-G116-8 | (b) | T8 düşer |
| K-G116-9 | (b) | T4'e üç şema dosyası `.int(<mevcut mesaj>)` + testler |
| K-G116-10 | (b) | T9: yalnız `@sentry/react ^10.77.1` + `@sentry/vite-plugin ^5.4.1`; kod değişikliği yok |
| K-G116-11 | (b) | T1'e `package.json` `overrides: { exceljs: { uuid: '^11.1.1' } }` + `npm audit` 0 kabulü |
| K-G116-12 | (b) | T5'ten EF sabitlemesi + parite bekçisi düşer; T11 `--linked` kalır |
| K-G116-12 | (c) | T11 düşer; pin 2.116.0 kalır (§5) |
| K-G116-13 | (b) | T12 yalnız netlify pini; push 3 K11 sonrasına kayar ve kapanış push'uyla birleşir |

## Koşu kayıtları (Fable; her koşu sonunda)

| Koşu | Workflow | Sonuç | Kapılar | Fable bulguları / devir | Commit |
|---|---|---|---|---|---|
| T-1 | — (Fable) | sınama 122 / 0 (eski 112 / 10), gecmis-oynat 153 fark 0 | — | — | `4a0908e6` |
| K0 | `wf_d2952c0c-9d3` (tek kart, 3 ajan, ≈ 45 dk) | kabul tur 0 | yerel env'siz 224,91 · DSN'siz 252,13 · DSN'li (bağlayıcı) **252,85 KB**; yerel .env 252,13 / 290; check:headers; satır-atıf 116; tablo-tara 0 / 0 / 0; YAML ok | 2 düşük Fable bulgusu: (1) kartın "vite `supabase-*.js` gzip 23,0–24,0 kB" alt ölçütü yanlış kalibre (vite gzip 24,31 kB ↔ check:bundle gzip -9 23,54 KB — ölçüt kusuru, kabulü etkilemedi; sonraki kartlar yalnız `check:bundle` değerini ölçer); (2) bayat "260 KB" anmaları (teknik-mimari §7.2ae, `sidebar.tsx` / `topbar.tsx` vb. yorumlar) → T10 Files'a eklendi (kesin değerle güncellenir). Devir 0. | `3e2d70a3` |
| K1 | `wf_1ee22b0b-296` (tek kart, 3 ajan, ≈ 50 dk) | kabul tur 0; soğuma: eslint 10.13.0 11 g, typescript-eslint 8.72.0 8 g, Playwright 1.64.0 20 g → hedefler aynen (^10.13.0, ^8.72.1, ^1.64.1); D-G116-16 uyarlaması gerekmedi | Sonnet: tam vitest önce 527 / 10 273 (145 sn) → sonra 132 sn; DSN'li 252,85; audit 9 → 4; parite npm 10.9.9 ok; kilit 296 / 218, fsevents iç içe girdisi kalktı. Fable: tsc 0, lint 0, tam vitest 129 sn, bayraklı build 252,11 / 290, check:headers, pgTAP 149 / 7 197 (32 sn), e2e 74 / 36 (7,1 dk, Chromium 1248), ui:tara 98 × 4 × 2 taşma 0 (başlık atlaması 5 — önceden var), ui:satir 15 rota, ui:dugme duman | 3 Fable bulgusu (plan kusuru, K1'i etkilemedi): (1) caret soğumayı deler → tilde kuralı (Global Constraints + spec §3); (2) `npm error` öneki → BKP 4 / 7; (3) npm 11.16 `allow-scripts` boş → T9 Step 5 ek + T12 Step 3b. Devir 0. Ders: `vite preview` yalnız `[::1]` dinler — yoklama `localhost` ile, 127.0.0.1 ile değil. | `e7e55e28` |
| K2 | `wf_e5d65578-830` (tek kart, 3 ajan, ≈ 51 dk) | kabul tur 0; soğuma: vite 8.3.0 47 g, plugin-react 6.1.0 68 g → `^8.3.5` / `^6.1.2`; native yükleyici uyarısı kırmızı-önce (3 satır) → 0; D-G116-16 uyarlaması gerekmedi | Sonnet: rolldown 1.2.15; lightningcss iki kopya (kök 1.32.0, vite altında 1.33.0); parite npm 10.9.9 (555 paket) + 11.19.0 (497) ok; kilit +383 / −108 (8 097 satır); tam vitest 127 sn; DSN'li 252,46 (K1'e göre −0,39); audit 4 → 3. Fable: tsc 0, lint 0, tam vitest 123 sn, bayraklı build 251,72 / 290, check:headers, pgTAP 149 / 7 197 (18 sn), e2e 74 / 36 (7,1 dk), ui:tara 98 × 4 × 2 taşma 0 | 4 düşük Fable bulgusu (plan metni): lightningcss yerleşimi tersti (düzeltildi), `warn` kalıbı ölçütten çıktı, K2 bundle toleransı ± 1,0, BKP 5 kilit eşiği dinamik (satır / 2). Opus bölmesi bayat `vite preview` sürecini (rolldown `.node` ikilisini kilitler) `npm install` öncesi durdurttu — Fable'ın önizlemesi her Vite / Rolldown değişiminde yeniden başlatılır. Devir 0. | `467db5b5` |
| K3 | `wf_a1edb7b4-c68` (tek kart, 3 ajan, ≈ 83 dk) | kabul tur 0; soğuma: vitest 5.0.0 54 g, jsdom 30.1.0 40 g → `^5.0.5` / `^30.1.3`; **tip köprüsü GEREKMEDİ** (köprüsüz tsc 0 — spec §9 madde 1); `clearMocks` ön kontrolü (CLI bayrağı yok → sarmalayıcı config) 527 / 10 273 / 0; D-G116-16 tek dosya: `tests/routes/settings-evrak.test.tsx` (jsdom 30.1 gizli alanı odaklamaz; 3 test satırı "Düzenle" ile açıyor) | Sonnet: suite A ve B yeşil; kilit +163 / −280 (7 980 satır); parite npm 10.9.9 ok; DSN'li 252,46; audit 3. Fable: tsc 0, lint 0, tam vitest (CI JSON raporcusu) 527 / 10 273 (109 sn; taban 123), DSN'li build 252,46 / 290, check:headers, satır-atıf 116; e2e gerekmez (geliştirme bağımlılığı) | 1 orta + 2 düşük Fable bulgusu (plan metni): kabul ölçütleri köprüyü koşulsuz yazıyordu (T3 Interfaces notu düzeltildi); D-G116-16'ya "aynı nedenle boşa geçen kardeş test" izni eklendi; Sonnet süreç sapmaları (arka plan koşusu sürerken `node -e`; `; echo` eki) not edildi. Devir 0. **Push 1** (K-G116-5 a): CI kaydı aşağıda. | `aecee52a` |
| Push 1 | `114e2efa..e7cb2810` → `dev` (2026-10-27 20:47 UTC) | `ci` 40581158756 **yeşil**, 30 dk 9 s (20:47:27 → 21:17:36) | CI kanıtı: vitest 527 dosya; iki build adımı `check:bundle` 251,72 (DSN'siz) / 252,46 (DSN'li) KB — yerel ölçümle birebir; supabase parçası 50,56 KB gzip (önce 23,54 — kör nokta kapandı); pgTAP 149 / 7 197 PASS | `saas-e2e` 40585505137 otomatik tetiklendi → **yeşil** 74 / 74 (7,8 dk; koşu 11 dk 32 s) | — |
| K4 | `wf_91f0b259-6dd` (tek kart, 3 ajan, ≈ 37 dk) | kabul tur 0, bulgu 0; soğuma: zod 4.6 hattı 49 g + güvenlik düzeltmesi → `^4.6.7`; K-G116-9 (a) sondası: "12,5" → `TAM_SAYI_HATA` (önce "beklenen int, alınan number"); test beklentisi değişmedi (D-G116-16: 0 dosya) | Sonnet: kilit 4 / 4 satır; integrity + gitHead registry ile birebir; `npm audit signatures` 488 imza / 175 attestation; parite ok; tam vitest 115 sn; DSN'li 258,92 (+6,46). Fable: tsc 0, lint 0, tam vitest 110 sn, bayraklı build 258,14 / 290, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (7,1 dk); `npm audit` 3 → 2 (**high 0**; kalan uuid + exceljs) | Fable bulgusu 0, devir 0 | `b192608c` |
| K5 | `wf_e5f6d74a-978` (tek kart, 3 ajan, ≈ 67 dk) | kabul tur 0; soğuma: supabase-js 2.118.0 13 g → `^2.118.0`; TanStack 5.105.0 2 g GENÇ → `~5.104.5` (5.104.5 2026-10-19); tailwind-merge 3.7.0 46 g, react-day-picker 10.0.2, sonner 2.0.8 → caret; EF 31 dosya `@2.118.0` (10 CRLF / 21 LF korundu; iki yorum anması dokunulmadı); toast izolasyonu kırmızı-önce → yeşil (denetçi HEAD setup kopyasıyla bağımsız yeniden üretti); parite bekçisi kırmızı-önce (`health/index.ts` `@2`) → yeşil; D-G116-16: 0 dosya | Sonnet / Opus: tam vitest 529 / 10 277 (110 sn); DSN'li 261,55 (+2,63); deno check taze `DENO_DIR` ile 26 EF 0; parite npm 10.9.9 ok; kilit +64 / −44 (8 000 satır); audit 2. Fable: tsc 0, lint 0, tam vitest 529 / 10 277 (111 sn duvar / 109,11 vitest), bayraklı build 260,81 / 290, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (7,1 dk; önce `docker restart supabase_edge_runtime_anaokulu`), ui:tara 98 × 4 × 2 yatay taşma 0 (betik varsayılanı 375 / 768 / 1280 — 320 ayrı `--w=320 --cikti=…-320` koşusu), iki temada toast görseli (dev sunucusu `/dev/showcase`; 3 toast info / error / success, `.dark` + `data-sonner-theme`, `[data-content]` flex `1 1 0%`, sayfa hatası 0) | 5 düşük bulgu, ret nedeni yok: (1 Sonnet) parite bekçisi deseni sürümsüz / `^` belirteci saymaz → K6 kartına; (4 Fable) üç bayat yorum (`_shared/rate-limit-kalan.ts` + G107 satır atfı, `tests/functions/rate-limit-kalan.test.ts`, `tests/routes/onboarding.test.tsx` sonner cümlesi) → K6 kartına (Fable kararı: ayrı koşu yerine), plan Step 10 commit başlığı "5.105" → kurulu sürüm (düzeltildi). Bölme notları: EF grep tabanı 32 (31 + `rate-limit-kalan.ts` yorumu), vitest beklenen 529 / 10 277, setup.ts yorum metni 2.0.8'e göre düzeltildi, `@types/node` yok → `fs as unknown as` daraltması. Devir 0. Ders: sonner `<ol>` kabı sıfır yükseklikli — hover / görüntü toast `li` kutularından alınır. | `a702355b` |
| K6 | `wf_5658ce8e-72b` (tek kart, 3 ajan, ≈ 61 dk) | kabul tur 0; soğuma (koşu anı 2026-10-28T00:17Z): react-hook-form 7.91 hattı 4,12 g GENÇ → `~7.90.0` (7.90.0 2026-10-11, hattın tek yaması); @hookform/resolvers 6.0 hattı 8,79 g → `^6.0.1` (6.0.1 yama; `@standard-schema/utils` 0.3.0 zaten geçişli); D-G116-16: 0 dosya; K5 devirleri: parite bekçisi deseni sürümsüz / yüzen belirteci sapma sayar (aynada kırmızı-önce: sürümsüz, `^2`, `latest`, `~2.118.0` sahteleri kırmızı → sahteler silinince yeşil; TABAN / it başlıkları değişmedi), üç bayat yorum düzeltildi (yalnız `//` satırları, LF; `export-xlsx.ts` kavramsal anması bilinçli kaldı) | Sonnet / Opus: kilit 19 / 17 (yeni anahtar 0); hedefli form testleri 9 dosya / 304; tam vitest 529 / 10 277 (Sonnet 112 sn, denetçi 109 sn — 99–121 bandı içinde, RHF #13944 gerilemesi yok); DSN'li 263,35 (+1,80); deno check 26 EF 0; parite npm 10.9.9 ok; audit 2. Fable: tsc 0, lint 0, tam vitest 529 / 10 277 (111 sn duvar / 109,62 vitest), bayraklı build 262,60 / 290, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (7,1 dk) | 3 bulgu, ret nedeni yok: (orta, Fable — kart kusuru) ayna tarifi `cp -r supabase/functions` git'in yok saydığı `supabase/functions/.env` dosyasını scratchpad'e kopyaladı → iki kopya içerik okunmadan silindi, Global Constraints'e "ayna yalnız `git ls-files` ile izlenen dosyalardan" kuralı eklendi; (düşük, Sonnet) rapor özetinde doğrudan paket sayısı 54 → 52 (ölçüt etkilenmedi); (düşük, Fable) kart A2 notu "2 yorum satırı atlanır" → ölçülen 1. Devir 0. | `d7e86679` |
| K7 | `wf_424906cb-2b7` (tek kart, 3 ajan, ≈ 51 dk) | kabul tur 0; soğuma (2026-10-28T01:42Z): 13 paketin 13'ünde latest = hedef; 12 hat 2026-10-12 (≈ 16 g), react-label 2.1 hattı 2024-06 (yama 2.1.17 2026-10-12) → hepsi caret; bekçi kırmızı-önce: eski kilitte `react-use-previous` testi kırmızı (11 yeşil) → yükseltme sonrası 12 / 12; overlay testi yeni `it` (37 / 5), eski Radix 1.1.23'te de yeşil (regresyon kapısı — spec §9 madde 12); D-G116-16: 0 dosya | Sonnet / Opus: kilit 234 / 244 (değişen 31 paket yalnız Radix, `react-use-previous` kalktı — yalnız eski react-select çekiyordu, eklenen 0; npm install HEAD'den yeniden oynatıldı → kilit bayt bayt aynı); tek kopya 11 / 11; 39 Radix integrity değeri registry ile aynı; hedefli 93 + 248 + 286; tam vitest 530 / 10 290 (Sonnet 115 sn, denetçi 110 sn); DSN'li 263,56 (+0,21); parite npm 10.9.9 ok (545 paket); audit 2. Fable: tsc 0, lint 0, tam vitest 530 / 10 290 (111 sn duvar / 109,12 vitest), bayraklı build 262,84 / 290, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (7,1 dk), ui:tara 98 × 4 × 2 taşma 0, klavye turu önce / sonra (Takvim 6 sekme + Çocuk detayı 7 sekme; "Yeni Etkinlik" diyaloğu içi DatePicker / Select; Çocuklar satır menüsü): 24 adımın 20'si aynı, fark yalnız Tabs #4224 (K-G116-7 a) — fareyle seçimden sonra Tab önce `tablist` kabına, ikinci Tab seçili sekmeye (önce: ilk Tab seçili sekmeye, ikincisi listeden sonraki öğeye); Shift+Tab, ArrowRight, Esc / dış tıklama, odak dönüşü ve body pointer-events birebir | 4 düşük Fable bulgusu, ret nedeni yok: (1) plan Task 7 Step 3 tek-kopya grep deseni `npm ls`in bastığı üst paketleri de sayıyordu (27 satır) → ad kısıtlı desen (planda düzeltildi); (2) kart tabanları yanlıştı — overlay.test.tsx `w/crlf` (LF yazılmıştı), `apps/web/tests` karışık (181 CRLF / 350 LF), react-label hat tarihi → `kart-yazim-olcumleri` hafıza dersi; (3) Sonnet kanıt biçimi (`\|\| true` eki) — süreç notu; (4) overlay.test.tsx jsdom yorumu yeni testle yanıltıcı → K8 kartına devir. Devir 0. Ortam: koşu sonrası makine temiz kapanmadan yeniden başladı; `.git/refs/heads/dev` NUL doldu → reflog'daki son commit `git update-ref` ile geri yazıldı (nesneler ve index sağlam, fsck temiz). | `f8f3c9b2` |
| K8 | `wf_0a8581b6-afa` (tek kart, 3 ajan, ≈ 42 dk) | kabul tur 0; soğuma (2026-10-28T11:17Z): latest 1.63.0 (0,21 g) ve 1.62.0 (1,21 g) GENÇ → 1.61 hattı (7,21 g) `~1.61.0` (1.61.0'da `exports` haritası yok); D-G116-16: 0 dosya (testlerde `d` yolu / snapshot iddiası yok); K7 devri: overlay.test.tsx iki yorum netleştirildi (yalnız `//` satırları, CRLF, 37 it / 5 describe) | Sonnet / Opus: kilit 10 / 4 (yalnız lucide girdisi; `--package-lock-only` yeniden oynatma bayt bayt aynı); export sondası 6 014 → 6 506 anahtar, kullanılan 125 ad eksiksiz; hedefli node 2 / 42 + ek-b 9 / 172 + lucide anan 4 / 179; tam vitest 530 / 10 290 (Sonnet 112 sn, denetçi 109); DSN'li 264,34 (+0,78); parite npm 10.9.9 ok (545); audit 2. Fable: tsc 0, lint 0, tam vitest 530 / 10 290 (109 sn / 108,01 vitest), bayraklı build 263,58 / 290, check:headers, ui:tara 98 × 4 × 2 taşma 0 (e2e plan gereği yok); 10 ikon önce / sonra: 1.27.0 tarball'ı ile büyük boy karşılaştırma (`g116-k8-ikon/ikon-buyuk.png`) + 11 uygulama ekranı çifti (9 ikon ekranda; CalendarX yalnız abonelik-süresi-dolmuş ekranında) kullanıcıya sunuldu; sınıf notu: `lucide-calendar-x2` eski sınıfı 1.61'de yok (yalnız `lucide-calendar-x-2`), `lucide-smile` alias kaldı, `lucide-check-circle-2` alias eklendi — depoda bu sınıfları hedefleyen seçici yok (testlerdeki 12 sınıf atfı başka ikonlara) | 2 düşük Fable bulgusu: (1) plan Task 8 başlığı "1.62.0" bayat → düzeltildi; (2) Sonnet tam vitest'i beklerken yalnız dosya varlığına bakan Monitor / until yoklaması yaptı (asıl yasak çiğnenmedi) → kart metni "dosya varlığı yoklaması serbest" diye uzlaştırılacak. Devir 0. K-G116-8 görsel onayı: sunuldu; red → tek commit geri alma. | `065ba77e` |
| K9 | `wf_4e041d90-c75` (tek kart, 3 ajan, ≈ 69 dk) | kabul tur 0; iki evre tek commit (D-G116-13): evre A v10.69 üzerinde `VERI_TOPLAMA` + `dataCollection` + 17 it güncellemesi + gerçek `BrowserClient` testi (2 it; kırmızı-önce: `userInfo: true` → iki test kırmızı) — tsc 0 ve 12 dosya / 110 test yeşil (yükseltmeden ÖNCE); evre B soğuma (13:04Z): 11.9 hattı 5,10 g GENÇ → `~11.8.0` iki paket; D-G116-16: 0 dosya; vite.config.ts değişmedi (beş eklenti seçeneği 11.8 tiplerinde aynı adla; tablo raporda) | Sonnet / Opus: install added 7 / removed 10 / changed 10 (kilit +516 / −330); `sentry` CLI SDK 0.45.0 (FSL-1.1-Apache-2.0; süreç içi JS, postinstall / platform ikilisi YOK), oxc-parser 0.152.0; `@sentry/core` tek 11.8.0, `@sentry/cli` kalktı; parite npm 10.9.9 (553) + 11.19.0 (484) ok; `infer_ip`: liste verilince iki sürümde de `never`, verilmezse v10.69 `never` / 11.8 `auto` (K-G116-10 gerekçesi doğrulandı); açılış medyanı 1 314 → 1 362 ms (+3,65 %); tam vitest 531 / 10 292 (Sonnet 112 sn, denetçi 110); DSN'li 264,48 (+0,14), DSN'siz 263,60; Sentry dinamik parçası 150,51 KB gzip (girişte yok); audit 2. Fable: tsc 0, lint 0, tam vitest 531 / 10 292 (111 sn / 108,77 vitest), bayraklı build 263,58 / 290, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (7,5 dk) | 1 düşük Fable bulgusu (önceden var olan boşluk): `apps/web/vite.config.ts` `tsconfig.json` include kapsamında değil → `sentryVitePlugin` seçenekleri CI'da tip-denetlenmiyor (K9'da scratchpad tsconfig ile 0 hata ölçüldü) → kapanış raporunda ayrı iş / kullanıcı kararı; 🔒 ilk main deploy'unda "Successfully uploaded source maps" + ilk olayda IP yok + Sentry projesinde IP saklama kapalı (§8.8 / §19'a yazıldı). Devir 0. | `93515a3c` |
| K10 | `wf_2d68edb3-418` (tek kart, 3 ajan, ≈ 63 dk) | **yükseltildi** (tur 0; tek ret nedeni Fable bulgusu = kullanıcı kararı) → uygulama uygun, paketler `5a36005a` ile commit'lendi; soğuma (koşu anı): react / react-dom `^19.3.1` (19.3 hattı 49 g), @types/react `^19.3.0`, @types/react-dom `^19.3.0`, react-router `^8.5.1` (8.5 hattı 9 g; 8.5.1 yama); D-G116-16: 0 dosya; UNSAFE_ 0; scheduler 0.28.0; yeni geçişli `@remix-run/route-pattern` 0.22.1; react tek kopya | Sonnet / Opus: kilit +41 / −26; parite npm 10.9.9 ok; tsc 0, lint 0; hedefli 131 dosya / 2 954; tam vitest 531 / 10 292 (Sonnet 112 sn, denetçi 109; act uyarısı 0); DSN'li **281,81** (K9 264,48 → +17,33; 51 parça), DSN'siz 280,82; N = ceil(281,81 + 6) + 8 = **296 > 290** → bütçe satırı değişmedi, 8 bayat anma ve §10.4b / §7.2ae ertelendi, §19'a "ERTELENDİ" satırı. Fable: bayraklı build 280,81 / 290 geçici, check:headers, pgTAP 149 / 7 197, e2e 74 / 36 (5,7 dk), soğuk açılış 3 rol × 2 koşul 1 / 1 / 1 (scratchpad `g116-k10-soguk`); ayırma ölçümü (depo dışı kopya, DSN'li): K9 durumu 264,46 · react 19.3.1 + router 8.3 → 273,06 (+8,60; react-dom büyümesi) · react 19.2.8 + router 8.5.1 → 273,47 (+9,01; giriş parçası 97,29 gzip — parçalanma router 8.5'ten) · ikisi → 281,81 (toplamsal) | 1 yüksek Fable bulgusu = kullanıcı kararı: denetçi ipucu artışın React kodundan değil giriş parçasının 28 ek ön yüklenen parçaya bölünmesinden geldiği (51 parça tek gzip akışında 272,22 → salt parçalanma ≈ 9,59 KB; `manualChunks` / `advancedChunks` yok); seçenekler sunuldu → **KARAR 2026-10-28: "Bütçe 296 KB olsun"** (K-G116-1 tavanı 296; spec / plan `2bca30f7`); 2 düşük: plan metni react-router 8.5.0 → 8.5.1 (`82f3e4b6`), Sonnet kanıt biçimi (`\| cut`). Devir 0. ui:tara K10b kapanışında. | `5a36005a` |
| K10b | `wf_4bd1a5cf-0b1` (tek kart, 3 ajan, ≈ 43 dk) | kabul tur 0; bütçe **296 KB** (kullanıcı kararı 2026-10-28: ölçülen 281,81 + 6 + 8; K0 geçici 290 yerine); 8 bayat anma (6 canlı → "296 KB (G116 K10b kesin bütçe)", `subscription/messages.ts`teki 2 tarihli anma sayı silinmeden işaretli); teknik-mimari §10.4b revizyon paragrafı + §7.2ae + §19 (3 hunk); paket değişikliği YOK | Sonnet / Opus: `check:bundle` önce 281,81 / 290 → sonra 281,81 / 296 (denetçi taze D-G116-1 build'i aynı; 51 parça); AST farkı yalnız 290 → 296; 7 anma dosyasında transpile çıktısı aynı; hedefli 142 + 96; tam vitest 531 / 10 292 (denetçi 110 sn); tablo-tara 0 / 0 / 0; audit 2. Fable: bayraklı build 280,81 / 296, check:headers, lint 0, tam vitest 531 / 10 292 (110 sn / 108,32 vitest), ui:tara 98 × 4 × 2 yatay taşma 0 (tema başına 8,5 dk — K9 11,3) | 1 düşük Fable bulgusu (kart şablonu): arka plan tam vitest komutu `; date +%s > …` ile bittiğinden görev çıkış kodu vitest'in değil `date`in → sonraki kartlarda `npx vitest run > log 2>&1; echo \0 > cikis.txt` ve çıkış kodu ayrı kanıt satırı. Devir 0. **Push 2** (K-G116-5 a): CI kaydı aşağıda. | `26404359` |
| Push 2 | `e7cb2810..1354f018` → `dev` (2026-10-28 16:04 UTC; 18 commit: K4 docs … K10b + plan) | `ci` 40722413660 **yeşil**, 26 dk 12 s (16:04:56 → 16:31:08) | CI kanıtı: vitest 531 dosya; iki build adımı `check:bundle` 280,82 (DSN'siz) / 281,81 (DSN'li) KB ≤ **296** (yerel ölçümle birebir); pgTAP 149 / 7 197 PASS | `saas-e2e` 40726723235 otomatik tetiklendi → **yeşil** 74 / 74 (6,1 dk; koşu 9 dk 48 s) | — |
| K11 | Fable ön adımları (D-G116-17) + `wf_fb6a8ff0-7f1` (tek kart, 3 ajan, ≈ 45 dk) | kabul tur 0; yalnız metin pinleri (10 dosya); Fable ÖNCE: Docker 29.8.1, #7344 ön kontrolü geçti, `autoExposeNewTables` varsayılanı v2.122.0'da aynı, `stop --no-backup` 19 s + `start` 288 s (postgres 17.11.0.006, realtime v2.147.1, storage v1.84.19, edge-runtime v1.77.8, gotrue v2.197.0), `status` anahtar 2, `db reset` 33 s + pgTAP 149 / 7 197 PASS; CLI uyarısı INBUCKET_URL deprecated (e2e zaten MAILPIT_URL) → config.toml değişmedi | Sonnet / Opus: pin grep 0 / 12; teknik-mimari 4 hunk (eski pin yalnız §19 G40 + K11); `db push --linked` 1; js-yaml ok ×3; YAML ayrıştırması HEAD'e göre yalnız `SUPABASE_CLI` + `--linked`; CRLF / LF dosya dosya korundu; satır-atıf belge modu işaretsiz 0 (118 test); tsc 0, lint 0; pgTAP fikstür + Firebase bekçileri 9 / 9. Fable: tsc 0, lint 0, js-yaml ok ×3, satır-atıf 118, e2e 74 / 36 (5,9 dk, yeni imajlarla) | 4 bulgu, ret nedeni yok: (orta, Fable) soğuma kuralı × K-G116-12 (a): 2.122.0 (2026-10-23) koşu günü 5 g — sürüm kullanıcı kararında adıyla seçildi → ONAYLI İSTİSNA (kapanış raporuna; CLI pin kararı paket soğuma kuralının dışında); (düşük, Fable) teknik-mimari §8.2 "Lokal geliştirme" pinsiz `npm i -g supabase` + seçicisiz `supabase db push` tarifi bayat → K12 kartına devir; (düşük, Sonnet) README.md `npx supabase start` / `npx supabase test db` pinsiz → K12 kartına devir; (düşük, Sonnet) rapor sayısı 16 → 17. Devir 0. | `61b26bbc` |
| K12 | `wf_ffbefa6b-849` (tek kart, 3 ajan, ≈ 52 dk) | kabul tur 0; `node-version: 24` ×3 (check-latest yok; runner toolcache 24.21.0 — ubuntu-24.04 ve 26.04 imajları; paketli npm 11.19.0); netlify pini 27.14.3 (soğuma: 27.15 hattı 1 g genç; engines ≥ 22.13; `deploy --help` --prod / --dir / --no-build); K11 devirleri: README iki pin, §8.2 pinli blok + `db push --linked`, §12.1 Node 24 maddesi, §12.2 netlify pini, §19 satırı; paket değişikliği yok | Sonnet / Opus: YAML anlamsal farkı yalnız node-version + netlify satırı; CRLF korundu (133 / 112 / 109 / 52); parite npm 11.19 ci --dry-run 0 (485); Step 3b: `allow-scripts` boş, ağaçta betikli paket 0, `supabase --version` 2.122.0 → engel yok; denetçi deneme tarball'ıyla ölçtü: npm 11.16 / 11.19 kurulum betiğini UYARIYLA çalıştırır, npm 12.2.1 BLOKLAR (kart metni doğru); teknik-mimari 5 hunk, tablo-tara 0 / 0 / 0; satır-atıf belge modu işaretsiz 0; tsc 0, lint 0. Fable: tsc 0, lint 0, js-yaml ok ×3, satır-atıf 118, tablo-tara 0 / 0 / 0 | 3 düşük Fable bulgusu: (1) Fable bağlamı ve plan K9 Step 5 "npm 11.19 betikleri bloklar / postinstall koşmaz" ifadeleri ölçümle çelişiyor → rapor + hafıza "uyarıyla çalıştırır; npm 12 bloklar"; (2) `docs/runbooks/restore.md` Adım 3 pinsiz `supabase link / functions deploy / secrets set` tarifleri (bölme notu "kavram" sınıflaması yanlış) → açık iş; (3) teknik-mimari §12.1 `upload-artifact@v4` bayat (dosya v7) → açık iş. Devir 0. **Push 3** (K-G116-5 a): CI kaydı aşağıda. | `ad8939ae` |
| Push 3 | `1354f018..dd5d8cb1` → `dev` (2026-10-28 18:06 UTC; 6 commit: K11 + plan K11 + K12 + plan K12 + Fable araç pini) | `ci` 40742046242 **yeşil**, 23 dk 57 s (18:06:44 → 18:30:41) — Node 24 ilk koşu; push 2 Node 22 26 dk 12 s | CI kanıtı: setup-node 24.22.1 (npm 11.19.1); toolcache Node 24.22.1 (kart yazılırken 24.21.0 — imaj güncellenmiş) + paketli npm 11.19.1; `npm ci` 485 paket 8 s, kurulum betiği uyarısı yok, 5 deprecation uyarısı (exceljs zinciri); vitest adımı 1 133 s (koşunun ≈ %79'u; vitest Duration 1 131 s); vitest 531 dosya / 10 292 test; iki build adımı `check:bundle` 280,82 (DSN'siz) / 281,81 (DSN'li) KB ≤ **296**; pgTAP 149 / 7 197 PASS | `saas-e2e` 40745786118 otomatik tetiklendi → **yeşil** 74 / 74 (koşu 11 dk 57 s, Playwright 7,5 dk) | — |

## 🔒 Kullanıcı adımları (kod dışı; komutlu)

1. Her ara push öncesi: GitHub → Settings → Billing and plans → Usage → "Actions" kalan dakika (üç push ≈ 3,5 saat Actions).
2. K8 sonrası: Fable'ın sunduğu 10 ikon önce / sonra görüntüsünü onaylamak ya da reddetmek (K-G116-8).
3. K11 öncesi: Docker Desktop açık; `docker system df` ile ≥ 10 GB boş alan (yeni imaj kümesi ≈ 3–4 GB).
4. K11 sonrası (isteğe bağlı, kendi kimliklerinizle, terminalde): `npx -y supabase@2.122.0 db push --dry-run --linked`
   → "no migrations to push" ya da beklenen liste (deploy adımının yeni CLI ile ön provası).
5. İlk `main` deploy'unda (ayrı sürüm kararı; sürümü K0–K10 / K11–K12 diye ikiye bölme seçeneği o kararda sunulur):
   GitHub → Actions → `deploy` koşusu → "npm run build" adımı günlüğünde "Successfully uploaded source maps"; "check:bundle"
   adımı toplamı ≤ bütçe; "Supabase migrations + functions" adımında 26 fonksiyon "Deploying Function" (K5 sabitlemesi);
   "Netlify deploy" adımı pinli sürümle "Deploy is live". Sentry → Issues → ilk gerçek olay → JSON: `user.ip_address`
   yok, `sdk.settings.infer_ip = never`, `request.url` sorgusuz; Project Settings → Security & Privacy → "Prevent Storing
   of IP Addresses" açık (K-G116-10). Supabase → Logs Explorer → `x_client_info` "supabase-js/2.118.0".
