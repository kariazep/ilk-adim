# 116 — Bağımlılık yükseltmesi (G116) — Kapanış raporu

> Tarih: 2026-10-27 → 2026-10-28 (araştırma, 15 adım, üç ara push, kapanış) · Yazan: Fable 5.1 · Durum: **KAPANDI**
> (yerel `dev`; push 1 / 2 / 3 K-G116-5 ile onaylı ve YAPILDI; `main`'e yayın PR'ı ayrı kullanıcı kararı — §9). Bu rapor tarihli
> belgedir (G107: satır numarası ölçülmez).

**Görev:** "Uygulamada kullanılan tüm modül, kütüphane ve paketleri en güncel ve kararlı sürümlere yükseltelim" (kullanıcı talebi, 2026-10-27).
**Tasarım:** `docs/superpowers/specs/2026-10-27-g116-bagimlilik-yukseltme-design.md` · **Plan:** `docs/superpowers/plans/2026-10-27-g116-bagimlilik-yukseltme.md` · **Araştırma:** `docs/superpowers/specs/2026-10-27-g116-arastirma/`.
**Onay:** kullanıcı 2026-10-27 birebir "hepsi önerilen" → K-G116-1…13 hepsi (a). İki ek kullanıcı kararı koşu sırasında alındı (§7).
**Yöntem:** her koşu tek kart (`fable-opus-sonnet`, `bagimlilikKosusu: true`), Opus böler ve denetler, Sonnet-A uygular, Fable kapıları koşar ve commit atar. Soğuma kuralı (K-G116-2 a): hedef hattın ilk yayını ≥ 7 gün; genç hat varsa tilde.

## 1. Özet

- 39 doğrudan paket (`apps/web/package.json`, `git diff 114e2efa HEAD`: 26 dependencies + 13 devDependencies) + 3 geçişli yenileme (K1: brace-expansion, undici, source-map-js) + araç zinciri (Supabase CLI, CI Node, netlify CLI) 15 adımda yükseltildi: T-1 Fable aracı + 14 iş akışı koşusu (K0–K12; K10 ikiye bölündü). Her koşu kabul tur 0, otomatik devir 0 (K10 kullanıcı kararı için yükseltildi, paketler yine commit'lendi).
- `npm audit`: 9 kayıt → 2 kabul edilmiş orta kayıt (uuid, exceljs; K-G116-11 a). `npm audit signatures`: 179 paket doğrulanmış attestation.
- CI bütçe kör noktası kapandı (K0): CI artık canlı-temsilî ölçüm yapıyor; deploy'a `check:bundle` + `check:headers` kapıları eklendi.
- Giriş yükü bütçesi 260 KB → 290 KB (geçici, K0) → **296 KB kesin** (K10b; kullanıcı kararı — §4).
- Tüm kapılar her koşuda yeşil: tsc 0, lint 0, tam vitest, pgTAP 149 / 7 197, e2e 74 / 36, `ui:tara` 98 × 4 × 2 taşma 0, `check:headers`.
- Üç ara push (K-G116-5 a): push 1 (K3 sonrası), push 2 (K10b sonrası), push 3 (K12 sonrası) — hepsinde `ci` ve otomatik `saas-e2e` yeşil (§3).

## 2. Koşu tablosu

| Koşu | İçerik | Workflow | Sonuç | Commit |
|---|---|---|---|---|
| T-1 | Dağıtım betiği `bagimlilikKosusu` bayrağı + betik sınaması + CLAUDE.md / §13.2 / hafıza | — (Fable) | sınama 122 / 0, gecmis-oynat 153 fark 0 | `4a0908e6` |
| K0 | Ölçüm tabanı; CI bütçe kör noktası (sahte Supabase env); deploy `check:bundle` + `check:headers`; `BUDGET_BYTES` 290 geçici | `wf_d2952c0c-9d3` | kabul tur 0 | `3e2d70a3` |
| K1 | vitest 4.1.12, testing-library ×3, eslint 10.13, typescript-eslint 8.72, Playwright 1.64.1; `npm update brace-expansion undici source-map-js` | `wf_1ee22b0b-296` | kabul tur 0; audit 9 → 4 | `e7e55e28` |
| K2 | vite 8.3.5 + plugin-react 6.1.2 + `import.meta.dirname` ×3 | `wf_e5d65578-830` | kabul tur 0; audit 4 → 3 | `467db5b5` |
| K3 | vitest 5.0.5 + jsdom 30.1.3 + `fsModuleCache: false` + `.vitest/` (tip köprüsü gerekmedi) | `wf_a1edb7b4-c68` | kabul tur 0 | `aecee52a` — **push 1** |
| K4 | zod 4.6.7 (GHSA-mrhx-c7xc-m3w5) | `wf_91f0b259-6dd` | kabul tur 0; audit 3 → 2 (high 0) | `b192608c` |
| K5 | supabase-js 2.118.0 (web + 31 Edge Function sabitlemesi + parite bekçisi), TanStack ~5.104.5, tailwind-merge 3.7.0, react-day-picker 10.0.2, sonner 2.0.8 + toast izolasyonu | `wf_e5f6d74a-978` | kabul tur 0; 5 düşük bulgu | `a702355b` |
| K6 | react-hook-form ~7.90.0 + @hookform/resolvers ^6.0.1 + K5 devirleri | `wf_5658ce8e-72b` | kabul tur 0; 3 bulgu (`.env` ayna kazası) | `d7e86679` |
| K7 | 13 Radix paketi + tek-kopya bekçisi + overlay pointer-events testi; Tabs #4224 belgelendi | `wf_424906cb-2b7` | kabul tur 0; 4 düşük bulgu | `f8f3c9b2` |
| K8 | lucide-react ~1.61.0 (10 ikon çizimi, görseller kullanıcıya) + K7 devri | `wf_0a8581b6-afa` | kabul tur 0; 2 düşük bulgu | `065ba77e` |
| K9 | Sentry iki evre: `dataCollection` kapalı listesi (v10 üzerinde) → @sentry/react + vite-plugin ~11.8.0; gerçek BrowserClient testi | `wf_4e041d90-c75` | kabul tur 0; 1 düşük bulgu | `93515a3c` |
| K10 | react / react-dom 19.3.1, @types 19.3, react-router 8.5.1 | `wf_2d68edb3-418` | **yükseltildi** (N = 296 > 290 → kullanıcı kararı); paketler commit'lendi | `5a36005a` |
| K10b | Bütçe 296 kesinleştirme + 8 bayat "260 KB" anması + §10.4b / §7.2ae / §19 | `wf_4bd1a5cf-0b1` | kabul tur 0; 1 düşük bulgu | `26404359` — **push 2** |
| K11 | Supabase CLI 2.116.0 → 2.122.0 (Fable Docker ön adımları + metin pinleri; `db push --linked`) | `wf_fb6a8ff0-7f1` | kabul tur 0; 4 bulgu | `61b26bbc` |
| K12 | CI Node 22 → 24 (üç workflow; runner toolcache 24.21.0, npm 11.19) + netlify CLI pini 27.14.3 + README / §8.2 pin devirleri | `wf_ffbefa6b-849` | kabul tur 0; 3 düşük Fable bulgusu (§6) | `ad8939ae` (+ plan `948e3270`, Fable araç pini `dd5d8cb1`) — **push 3** |

Ayrıntılı koşu kayıtları (kapı değerleri, soğuma kararları, bulgular): plan "Koşu kayıtları" tablosu.

## 3. Kapı değerleri — önce / sonra

| Kapı | Başlangıç (HEAD `114e2efa`, 2026-10-27) | Kapanış (2026-10-28) |
|---|---|---|
| `npx tsc --noEmit` | 0 | 0 |
| `npm run lint` | 0 | 0 |
| Tam vitest | 527 dosya / 10 273 test | 531 dosya / 10 292 test (≈ 110 sn) |
| pgTAP (CLI 2.116.0 → 2.122.0) | 149 / 7 197 | 149 / 7 197 (2.122.0 imajlarıyla) |
| e2e | 74 test / 36 spec | 74 / 36 (K11'de yeni Supabase imajlarıyla 5,9 dk) |
| D-G116-1 DSN'li ilk yükleme | 252,85 KB (K0 ölçümü) | 281,81 KB / bütçe 296 |
| Bayraklı yerel build | 252,11 KB / 260 | 280,81 KB / 296 |
| CI `check:bundle` | 224,92 KB (kör nokta: Supabase env yok) | 280,82 / 281,81 KB (push 2; yerelle birebir) |
| `check:headers` | yeşil | yeşil |
| `ui:tara` | 98 × 4 × 2 taşma 0 | 98 × 4 × 2 taşma 0 (K10b) |
| `npm audit` | 9 kayıt (1 high) | 2 orta (uuid, exceljs; kabul) |
| `npm ls --depth=0` | temiz, 52 doğrudan paket | temiz, 52 doğrudan paket |
| CI `ci` süresi | 30 dk 9 s (push 1, Node 22) | push 2: 26 dk 12 s (Node 22) · push 3: 23 dk 57 s (Node 24) |

Push kayıtları: push 1 `114e2efa..e7cb2810` — `ci` 40581158756 (30 dk 9 s) + `saas-e2e` 40585505137 (74 / 74) yeşil · push 2 `e7cb2810..1354f018` (18 commit) — `ci` 40722413660 (26 dk 12 s) + `saas-e2e` 40726723235 (9 dk 48 s, 74 / 74) yeşil · push 3 `1354f018..dd5d8cb1` (6 commit) — `ci` 40742046242 (23 dk 57 s, Node 24.22.1 / npm 11.19.1; toolcache Node 24.22.1 (kart yazılırken 24.21.0 — imaj güncellenmiş) + paketli npm 11.19.1; `npm ci` 485 paket 8 s, kurulum betiği uyarısı yok, 5 deprecation uyarısı (exceljs zinciri); vitest adımı 1 133 s (koşunun ≈ %79'u; vitest Duration 1 131 s)) + `saas-e2e` 40745786118 (koşu 11 dk 57 s, Playwright 7,5 dk, 74 / 74) yeşil.

## 4. Giriş yükü bütçesi

- Başlangıç: canlı 259,04 KB (yerel 252,11 + Sentry debug-ID enjeksiyonu ≈ 5,2 + canlı ayarlar ≈ 1,7); bütçe 260 KB; CI 224,92 (kör nokta).
- K0: geçici 290 KB; CI ölçümü canlı-temsilî (sahte Supabase env); deploy kapıları.
- K10: React 19.3.1 + react-router 8.5.1 ile DSN'li 281,81 KB (+17,33). Fable ayırma ölçümü (depo dışı kopya): React 19.3 tek başına +8,60 (react-dom büyümesi), react-router 8.5 tek başına +9,01 (giriş parçası 28 ek ön yüklenen parçaya bölünüyor; 51 parça tek gzip akışında 272,22 KB → salt parçalanma ≈ 9,6 KB); etkiler toplamsal. N = ceil(281,81 + 6) + 8 = 296 > 290 → koşu durdu.
- **Kullanıcı kararı 2026-10-28: "Bütçe 296 KB olsun"** → K10b `BUDGET_BYTES = 296 * 1024`; canlı tahmini ≈ 288 KB (marj ≈ 8 KB). Parçalama ayarı (`advancedChunks`) ve giriş paketi küçültme ayrı iş (§10).

## 5. Güvenlik kayıtları (`npm audit`)

9 → 4 (K1: brace-expansion, undici, source-map-js yenilemeleri) → 3 (K2: vite) → 2 (K4: zod GHSA-mrhx-c7xc-m3w5, tek high). Kalan 2 orta: `uuid` < 11.1.1 ve ona bağlı `exceljs` (K-G116-11 a: override yok, kabul). `npm audit signatures`: 179 paket doğrulanmış attestation; K4'te integrity + gitHead registry ile birebir.

## 6. Devirler ve Fable bulguları

- Devir (kart dışı dosya): hiçbir koşuda otomatik devir olmadı (0). K5'in 5 düşük bulgusu ve K7'nin 1 düşük bulgusu Fable kararıyla bir sonraki karta (K6 / K8) eklendi; K11'in iki düşük bulgusu (README, §8.2 pinsiz CLI) K12 kartına eklendi.
- Fable bulguları (kart / plan kusurları): K0 vite gzip ölçütü; K1 caret soğumayı deler → tilde, `npm error` öneki, npm 11 `allow-scripts`; K2 lightningcss yerleşimi, `warn` kalıbı, kilit eşiği dinamik; K3 tip köprüsü koşulsuz yazılmıştı; K5 commit başlığı sürümü, EF grep tabanı; K6 **ayna `.env` kazası** (kart `cp -r` tarifi git'in yok saydığı `supabase/functions/.env`i scratchpad'e kopyaladı; kopyalar içerik okunmadan silindi; kural: ayna yalnız `git ls-files` ile izlenen dosyalardan); K7 tek-kopya grep deseni, kart tabanları (overlay CRLF, react-label tarihi); K8 plan başlığı; K9 `vite.config.ts` tsconfig kapsamı dışında (§10); K10 plan metni 8.5.0; K10b kart şablonu vitest çıkış kodu; K11 soğuma kuralı × CLI kararı (§7); K12 (denetçi ölçümü, deneme tarball'ı): plan K9 metnindeki "npm 11.19 kurulum betiklerini bloklar" ifadesi YANLIŞTI — npm 11.16 ve 11.19 `allow-scripts` boşken betiği UYARIYLA çalıştırır, yalnız npm 12 bloklar (bu ağaçta etkisi yok: betikli paket 0; YAML yorumları doğru yazıldı), `docs/runbooks/restore.md` pinsiz CLI tarifleri ve §12.1 bayat `upload-artifact@v4` (§10).
- Sonnet süreç notları: kanıt komutuna ek (`| cut`, `|| true`), bekleme yoklaması, rapor sayı hataları — hiçbiri sonucu etkilemedi; kart şablonları güncellendi.

## 7. Kullanıcı kararları

| Karar | Tarih | İçerik |
|---|---|---|
| K-G116-1…13 | 2026-10-27 | "hepsi önerilen" (bütçe geçici 290, soğuma 7 gün, TS 7 ertelendi, Vitest 5, üç ara push, betik bayrağı, Radix Tabs #4224 kabul, lucide ikonları kabul, zod mesajı kabul, Sentry 11, uuid override yok, CLI 2.122.0 + EF sabitleme + CLAUDE.md pini, CI Node 24) |
| Bütçe 296 | 2026-10-28 | K10'da N = 296 > 290 → "Bütçe 296 KB olsun" (iki yükseltme kaldı) |
| CLI 2.122.0 istisnası | 2026-10-27 (karar) / 2026-10-28 (not) | K-G116-12 (a) sürümü adıyla seçti; koşu günü 2.122 hattı 5 günlük (soğuma kuralı 2.121.0 derdi) → onaylı istisna; CLI pini paket soğuma kuralının dışında tutuldu |
| lucide ikonları | 2026-10-28 | Görseller gönderildi (`SendUserFile`); plan gereği devam edildi, itiraz gelirse tek commit geri alma |

## 8. Dersler (hafızaya işlendi)

- `vite preview` yalnız `[::1]` dinler → yoklama `localhost`; `npm install` öncesi önizleme durdurulur (rolldown `.node` kilidi).
- `ui:tara` betik varsayılanı 375 / 768 / 1280 — 320 için ayrı `--w=320 --cikti=…-320` koşusu.
- `/dev/showcase` yalnız DEV → bileşen görseli dev sunucusuyla; sonner `<ol>` kabı sıfır yükseklikli.
- Scratchpad aynası yalnız `git ls-files` ile izlenen dosyalardan (`.env` kazası).
- Kart tabanları kart yazılmadan hemen önce dosya dosya ölçülür (satır sonu, hat tarihleri).
- Temiz kapanmayan yeniden başlatma `.git/refs/heads/dev` dosyasını NUL doldurdu → reflog'daki son commit `rm` + `git update-ref` ile geri yazıldı; Git Bash'te `tar --force-local`.
- Arka plan vitest komutu `; date` ile bitince çıkış kodu kaybolur → `echo $? > cikis.txt`.
- npm 11.x (`allow-scripts` boş) kurulum betiklerini UYARIYLA çalıştırır, bloklamaz; bloklayan npm 12'dir (`strict-allow-scripts`). Bu ağaçta ikisi de etkisiz: betikli paket 0 (`fsevents` yalnız darwin + optional), supabase CLI ikilisi optionalDependencies platform paketi. Plan / hafıza metni "bloklar" diyordu — ölçümle düzeltildi.

## 9. 🔒 Yayın listesi (kullanıcı adımları) ve geri alma sırası

1. `main`'e PR (dev → main, merge commit) ve ilk deploy: `saas-deploy.yml` artık `check:bundle` (296) + `check:headers` kapılarını koşar, `db push --linked` ve `npx -y netlify@27.14.3 deploy` kullanır; Node 24.
2. İlk main deploy'unda Sentry: deploy günlüğünde "Successfully uploaded source maps"; ilk olayda `user.ip_address` yok (`dataCollection` kapalı listesi); Sentry projesinde IP saklama kapalı; `sdk.settings.infer_ip = never`.
3. Canlı duman: giriş, veli Bugün, Takvim sekmeleri (Tabs #4224 davranışı), toast, tarih seçici; `x_client_info` "supabase-js/2.118.0".
4. Netlify pininin ilk deploy'da çalıştığı (sürüm metni) izlenir.
5. Geri alma sırası (gerekirse, tek tek `git revert`): K12 (`node-version` / netlify) → K11 (CLI pini) → K9 (Sentry) → K10b / K10 (React + bütçe) → … (her koşu tek commit).

## 10. Açık kalemler (ayrı iş)

- `apps/web/vite.config.ts` `tsconfig.json` include kapsamında değil → `sentryVitePlugin` seçenekleri CI'da tip-denetlenmiyor (K9 bulgusu; ayrı tsconfig / CI adımı kararı).
- Giriş paketi parçalanması: react-router 8.5 giriş parçasını bölüyor (≈ 9,6 KB salt parçalanma) → `advancedChunks` ayarı ya da giriş paketini küçültme (spec §5 "release.inject" ile birlikte).
- Soğuma kuralıyla bekletilenler (bir sonraki bağımlılık işinde): @sentry/react + vite-plugin 11.10 (hat 11.9/11.10), @tanstack/react-query 5.105, lucide-react 1.63, react-hook-form 7.91, @hookform/resolvers 6.0.2 (yama — `^6.0.1` aralığında), netlify 27.15; TypeScript 7 (typescript-eslint peer).
- `docs/runbooks/restore.md` Adım 3: pinsiz `supabase link` / `functions deploy` / `secrets set` tarifleri (K12 bulgusu; canlı belge — `npx -y supabase@2.122.0 …` biçimine çekilmeli).
- teknik-mimari §12.1 `actions/upload-artifact@v4` anması bayat (workflow dosyası v7) — K12 bulgusu; tek satırlık belge düzeltmesi.
- `npm ci` deprecation uyarıları (push 3 CI günlüğü; hepsi `exceljs@4.4.0` zinciri: `uuid@8.3.2`, `glob@7.2.3` ×3 [archiver-utils, rimraf], `fstream@1.0.12`, `rimraf@2.7.1`, `lodash.isequal@4.5.0`) — exceljs'in en yeni sürümü 4.4.0, kaynak değiştirilmeden kapanmaz; K-G116-11 (a) override yok kararıyla uyumlu, dışa aktarma kütüphanesi değerlendirmesi ayrı iş.
- teknik-mimari §8.2 ve README pinleri K12'de düzeltildi; `docs/superpowers` içindeki tarihli belgelerdeki eski pinler tarihçe olarak kalır.
