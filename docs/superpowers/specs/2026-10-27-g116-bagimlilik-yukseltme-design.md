# G116 — Bağımlılık yükseltmesi: en güncel kararlı sürümler, ölçülü ve geri alınabilir — Tasarım

> Tarih: 2026-10-27 · Yazan: Fable 5.1 (ana oturum) · Durum: **ONAYLANDI 2026-10-27 (kullanıcı, birebir: "hepsi
> önerilen" → K-G116-1…13 hepsi (a))** — inşaatçı kontrolü YAPILDI ve işlendi (§11); plan commit `a0a94862`.
> Kaynak: kullanıcı talebi 2026-10-27 ("Uygulamada kullanılan tüm modül, kütüphane ve paketleri en güncel ve kararlı
> sürümlere yükseltelim").
> Keşif: Fable envanteri (`npm outdated` 40 paket · `npm audit` 9 kayıt · peer / engines · araç pinleri · CI günlükleri) +
> araştırma iş akışı `wf_759552d3-c72` (8 paket grubu, Sonnet 5.5 ikişer paralel → Opus 5.5 her iddiayı birincil kaynağı
> açarak denetledi, risk matrisi + koşu sırası + karar listesi yazdı → iki Sonnet 14 açık soruyu araştırdı). Hiçbir
> kurulum, build, test ya da depo değişikliği yapılmadı; boyut tahminleri depodaki Rolldown ile scratchpad kopyalarında
> simüle edildi (supabase-js simülasyonu gerçek parçayla 3 bayt farkla eşleşti). Kayıtlar:
> `docs/superpowers/specs/2026-10-27-g116-arastirma/` (`opus-sentez.md`, `a-typescript.md` … `h-arac-zinciri.md`,
> `ek-a.md`, `ek-b.md`).
> İnşaatçı kontrolü `wf_ea0f6043-f80` (salt-okunur): Opus 5.5 belgeyi inşaatçı gözüyle okudu (4 soru), Sonnet-A planın 23
> olgusunu depoda ölçtü (6 yanlış), Sonnet-B sentez ↔ belge ↔ plan ↔ CLAUDE.md taraması yaptı (21 eksik, 14 çelişki, 7
> kural notu). Hepsi §11'de sınıflandırılıp bu sürüme işlendi.
> Brainstorming sınıflandırması: **proje** — bir Fable ön adımı + 13 koşu, her koşu tek kart + tek commit; yazılı tasarım
> (bu belge) + plan `docs/superpowers/plans/2026-10-27-g116-bagimlilik-yukseltme.md`.

## 0. Özet (sade dil)

Uygulamanın kullandığı 40 paket geride kalmış; 35'i aynı büyük sürüm içinde küçük adımlar, 5'i büyük sürüm atlaması
(TypeScript 7, Vitest 5, Sentry 11 iki paket, form çözücü 6). Güvenlik taraması (`npm audit` — paketlerin bilinen
açıklarını listeleyen araç) bugün 9 kayıt veriyor; 5'i "yüksek". Yüksek olanların hepsi hedef sürümlerle kapanıyor
(Vite, zod, test altyapısı zinciri); geriye yalnız Excel kütüphanesinin kullanmadığı bir iç işlevdeki orta dereceli
kayıt kalıyor (§2.2).

Araştırma ve inşaatçı kontrolü dört şey öğretti:

1. **Bütçe kapısı kör ölçüyor.** Uygulamanın ilk yüklemede indirdiği JavaScript için 260 KB'lik bir bütçe var ve CI
   (her değişiklikte otomatik koşan test hattı) bunu ölçüyor. Ancak CI'daki derleme, Supabase bağlantı ayarları
   verilmediği için istemci kütüphanesini paketten düşürüyor ve 224,92 KB ölçüyor. Canlıya giden paket bugün
   **259,04 KB**: 252,11 KB uygulama + Sentry'nin yayın sırasında her parçaya eklediği hata-ayıklama kimlikleri (≈ 5,2
   KB) + canlı ayarlar (≈ 1,7 KB). Yani bütçe bugün yalnız 1 KB payla tutuyor ve CI bunu hiç görmüyor. Önce ölçüm
   düzeltilir (K0), sonra yükseltmeler ölçülür.
2. **Tüm yükseltmeler birlikte bütçeyi aşar.** Simülasyon: yerel ≈ 274 KB, canlı ≈ 281 KB (React 19.3 tek başına +8,3 KB,
   zod +6,1 KB, Supabase istemcisi +2,6 KB, form kütüphanesi +2,4 KB, yönlendirici +1,7 KB). zod'un yükseltmesi güvenlik
   gereği ertelenemez; yalnız güvenlik paketleriyle bile canlı ≈ 266 KB olur. Bu yüzden ilk karar bütçedir (K-G116-1):
   öneri, bütçeyi geçici olarak 290 KB'a çıkarmak, React koşusundan sonra gerçek ölçüm + yayın payı + 8 KB'a geri sıkmak.
3. **TypeScript 7 bugün alınamaz.** Lint zinciri (kod kalite denetimi) TypeScript 7'yi tanımıyor ve açıkça reddediyor;
   tek yol iki yeni bağımlılıkla takma ad düzeni. Öneri: 6.0.3'te kalmak ve §5'teki ölçütle yeniden bakmak.
4. **Çalışma biçimi değişmeli.** Paket kurulumu (`npm install`) iki Sonnet'in paylaştığı klasörü değiştirdiğinden
   bağımlılık koşuları tek kartla koşmalı; bugünkü dağıtım betiği ve CLAUDE.md bunu öngörmüyor (Sonnet'e "build koşma"
   der). Bu yüzden ilk adım Fable'ın kendi aracını ve kural metnini tek commit'le uyarlaması (T-1); onay K-G116-6'da.

İş bir ön adım + 13 koşuda yürür (T-1 betik / kural → K0 ölçüm/bütçe → K1 geliştirme araçları + güvenlik → K2 Vite → K3
Vitest 5 → K4 zod → K5 çalışma zamanı küçük adımları → K6 form → K7 Radix → K8 ikonlar → K9 Sentry → K10 React +
yönlendirici → K11 Supabase CLI → K12 CI Node 24). Her koşu tek bir Sonnet kartıyla ve tek commit'le kapanır; bir sorun
çıkarsa yalnız o adım geri alınır. Her koşunun sonunda tip denetimi, lint, 10 273 birim testi, derleme + bütçe + güvenlik
başlıkları koşar; tarayıcıyı ya da veritabanını etkileyen koşularda uçtan uca testler (74), pgTAP (7 197) ve 98 sayfalık
görsel tarama da koşar. Kod, kullanıcı onayı olmadan değişmez.

## 1. Kararlar

### 1.1 Kullanıcı kararları (K-G116-n) — yanıt bekliyor

Yanıt sütunu kullanıcının birebir yanıtıyla doldurulur. "Hepsi önerilen" yanıtı tüm satırları önerilen seçenekle kapatır.
(Terimler: *peer aralığı* = bir paketin birlikte çalışmayı kabul ettiği komşu paket sürüm aralığı; *kilit dosyası* =
`package-lock.json`, npm'in kurulan her paketin tam sürümünü yazdığı makine dosyası; *toolcache* = GitHub'ın CI
makinelerinde hazır tuttuğu Node sürümleri; *tip birleşmesi* = iki kütüphanenin TypeScript tanımlarının uyumu.)

| No | Soru | Seçenekler | Önerilen | Yanıt |
|---|---|---|---|---|
| K-G116-1 | **Bütçe ve CI kapısı.** Canlı ilk yükleme bugün 259,04 KB (uygulama 252,11 + Sentry hata-ayıklama kimlikleri ≈ 5,2 + canlı ayarlar ≈ 1,7); bütçe 260 KB; CI 224,92 ölçüyor (Supabase env yok). Tüm hedeflerle yerel ≈ 274, canlı ≈ 281 KB; yalnız güvenlik paketleriyle bile canlı ≈ 266 KB > 260. | (a) bütçe geçici **290 KB** (K0), CI ölçümü canlı-temsilî yapılır, deploy'a aynı kapı eklenir; React koşusu (K10) sonrası kesin değer = DSN'li yerel ölçüm + 6 KB yayın payı + 8 KB pay (tam KB'a yuvarlanır; 290'ı aşarsa koşu durur, kullanıcıya döner); React 19.3.1 alınır · (b) bütçe 260 kalır, önce giriş paketini küçültme işi (ayrı G: zod / form kütüphanesini giriş paketinden çıkarma, Sentry enjeksiyonunu azaltma) yapılır, G116 bekler | **(a)** | (a) — "hepsi önerilen", 2026-10-27 **KARAR 2026-10-28 (K10 yükseltmesi):** DSN'li ölçüm 281,81 → N = 296 > 290; kullanıcı yanıtı "Bütçe 296 KB olsun" → iki yükseltme kalır, kesin bütçe **296 KB** (K10b). |
| K-G116-2 | **"Kararlı" tanımı.** Bugün 7 günden genç sürüm HATLARI (x.y): lucide 1.62 (bugün), @hookform/resolvers 6.0 (bu hafta), @tanstack/react-query 5.105 (1 gün), @sentry 11.9 (4 gün). | (a) **soğuma kuralı**: her koşu anında bakılır; hedef sürüm hattının (x.y) ilk yayını 7 günden gençse bir önceki hattın en yeni sürümü alınır; hat içindeki yama sürümleri (x.y.Z) ve güvenlik düzeltmeleri beklemez; caret aralığının çözdüğü daha yeni yama kabul edilir · (b) koşu anında `latest` | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-3 | **TypeScript 7.** typescript-eslint peer aralığı `<6.1.0`; TS ≥ 7 görünce içe aktarımda hata fırlatır; TS 7.0 programatik API taşımaz. | (a) ertele, 6.0.3'te kal, §5 ölçütüyle yeniden ölç · (b) takma ad düzeni (`typescript` → `@typescript/typescript6`, `@typescript/native` → 7.x; iki yeni bağımlılık, ayrı kart) | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-4 | **Vitest 5.** jest-dom 7.0.1'in TypeScript tanımları Vitest 5'inkiyle birleşmiyor (jest-dom #738 açık; 1 203 tip hatası örneği). | (a) 5.0.5 + depoda küçük tip köprüsü dosyası (yeni bağımlılık değil; jest-dom düzeltince silinir) · (b) 4.1.12'de kal, jsdom 30.0.x'e sabitle, jest-dom yayını beklensin | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-5 | **Ara push.** K0 (CI bütçe adımı), K11 (CI'da yeni CLI + pgTAP) ve K12 (Node 24 CI süresi) yalnız GitHub'da doğrulanır; 13 commit tek push'la kırmızı olursa ayıklama pahalı. CLAUDE.md push'u aşama kapanışına ya da açık talebe bağlar. | (a) üç ara `dev` push'u: K3, K10 ve K12 sonrası — **bu onay üç push'u birden kapsar** (her biri ≈ 45 dk CI + 25 dk e2e Actions dakikası; push kırmızıysa Fable günlüğü okur, kök nedeni bir koşuya bağlar, o koşuyu TEK commit'le düzeltir ya da geri alır; deneme-yanılma yok) · (b) G116 sonunda tek push | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-6 | **Yürütme biçimi ve kural istisnası.** `npm install` ortak `node_modules`'u değiştirir; iki Sonnet paralel koşamaz. Dağıtım betiği bugün her Sonnet'e "`npm run build` koşma, yalnız hedefli vitest" der ve iki karta bölebilir; CLAUDE.md aynı kuralı taşır. | (a) **T-1 (Fable, kod dışı, tek commit):** betiğe `bagimlilikKosusu` bayrağı (tek kart zorunlu; Sonnet argümansız `npm install` / kartta yazılı `npm update`, tam `vitest run`, `npm run build` + `check:bundle` + `check:headers` koşabilir; geçişli bağımlılık değişimi "yeni paket" sayılmaz; `package-lock.json` yalnız npm yazar — "depo dosyaları yalnız Edit" kuralının tek istisnası) + çevrimdışı sınama (`betik-sinama.js`, `gecmis-oynat.js`) + CLAUDE.md Orkestrasyon'a, teknik-mimari §13.2'ye ve hafıza kaydına aynı tek cümle · (b) `npm install`'ı ve tam kapıları Fable koşar, Sonnet yalnız `package.json` Edit'i (betik değişmez; kanıt Fable'da) · (c) iki kart paralel (reddedilir: `node_modules` yarışı) | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-7 | **Radix Tabs erişilebilirlik gerilemesi** (#4224, açık): sekmeye fareyle tıklayıp Shift+Tab ile çıkan ve Tab ile dönen kullanıcı için odak görünmez bir yerde (sekme listesinin kökü) durur, bir Tab daha gerekir; yalnız klavye kullananı etkilemez; 13 ekran. Tabs tek başına eski sürümde bırakılamaz (çift kopya). | (a) kabul + upstream izleme (yeniden ölçme §5); koşu sonunda klavye turuyla davranış belgelenir · (b) `tabs.tsx` sarmalayıcısında yerel geçici çözüm (ayrı kart adımı, `frontend-design` çerçevesinde) · (c) Radix yükseltmesini tümden ertele | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-8 | **lucide ikon çizimleri.** 1.27 → 1.62 arasında 10 ikonun çizimi değişiyor (7 takvim ikonu: gövde 1 birim yukarı; CheckCircle2: daha uzun onay kancası; IdCard: kişi dairesi büyüdü; Smile: gözler çizgi oldu). 125 ad export'ta kalıyor, 0 ad kaldırıldı. | (a) kabul; koşu sonunda 10 ikonun önce / sonra görüntüsü sunulur, beğenilmezse tek commit'le geri alınır · (b) lucide ertelenir (görsel kimlik sabit) | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-9 | **zod kapasite mesajı.** zod 4.5+ ile kapasite alanlarına ondalık girilince (ör. "12,5") görünen metin `TAM_SAYI_HATA` ("tam sayı olmalı") olur (üç şema: `classes`, `locations`, `onboarding`). | (a) kabul — yeni metin daha doğru · (b) eski metin korunacak şekilde `.int()`'e açık mesaj | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-10 | **Sentry 11.** `sendDefaultPii` kaldırıldı, yerine `dataCollection` kapalı listesi; `@sentry/vite-plugin` 11 yalnız derleme sırasında çalışan yeni bir yükleme arka ucu getirir: `sentry` CLI SDK (lisans FSL-1.1, iki yıl sonra Apache-2.0 — bugünkü `@sentry/cli` de aynı lisans sınıfında), oxc-parser + platform bağlamaları, web-vitals (≈ 20+ geçişli alt paket; tarayıcı paketine girmez). Hedef hat ≥ 11.8 (sorgu dizesi / Referer düzeltmeleri). Yalnız canlıya alınınca doğrulanabilen kısımlar var. | (a) yükselt: önce v10 üzerinde `dataCollection` bloğu (davranış-nötr, testli), sonra paketler; ilk `main` deploy'unda 🔒 "Successfully uploaded source maps" + ilk gerçek olayın JSON'unda IP yok / `infer_ip = never` + Sentry projesinde IP saklama kapalı · (b) v10 hattında kal (10.77.1, kod değişikliği yok) | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-11 | **uuid / exceljs.** `npm audit` orta kayıt: exceljs → uuid 8.3.2 (GHSA-w5hq-g745-h8pq). Açık yalnız `v3/v5/v6`+`buf` yolunda; exceljs yalnız `v4()` çağırır ve tarayıcı paketi `dist/exceljs.min.js` uuid'i gömülü taşır (override tarayıcı paketini değiştirmez). | (a) override YOK; kabul + gerekçe bu belgede (§2.2) · (b) `overrides: { exceljs: { uuid: '^11.1.1' } }` | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-12 | **Supabase CLI 2.116.0 → 2.122.0 + Edge Function sabitlemesi.** CLI pini üç workflow'da, CLAUDE.md'de ve teknik-mimari'de (§4.4, §12.1, §12.2) yazılı (CLAUDE.md değişikliği kullanıcı onayı ister). 31 Edge Function içe aktarması `npm:@supabase/supabase-js@2` ile YÜZEN sürüm kullanıyor (+ 2 yorum anması; her deploy'da en yeni 2.x; CI `deno check` yeni bir 2.x'te kırılabilir). Deploy günlükleri canlı fonksiyonların bugün zaten 2.118.0 ile paketlendiğini gösteriyor (§9 madde 13) → sabitleme canlı davranışı değiştirmez, yalnız gelecekteki sessiz kaymayı önler. Yeni CLI seçicisiz `db push` için "bir sonraki büyük sürümde varsayılan hedef yerel olacak, `--linked` ver" uyarısı basıyor. | (a) CLI 2.122.0 (K11: pin metinleri + deploy `db push --linked`) + 31 EF `npm:@supabase/supabase-js@2.118.0` sabitlemesi ve web paketiyle eşitlik bekçisi (K5) + CLAUDE.md pin satırı güncellemesi · (b) CLI 2.122.0, EF yüzer kalır · (c) CLI'yı ertele (2.123.x beklensin) | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |
| K-G116-13 | **CI Node 24.** CI bugün Node 22.23.3 / npm 10.9.9; yerel 24.18.0 / npm 11.16.0 (kilit yerelde npm 11 ile üretiliyor, CI'da npm 10 ile tüketiliyor). Node 22 EOL 2027-04-30. Node 26 LTS'ye 2026-10-28'de geçiyor; §5'te ayrı karar. | (a) üç workflow'da `node-version: 24` (toolcache 24.21.0 + npm 11.19.0; `check-latest` kullanılmaz — D-G116-7) — son koşu · (b) Node 22'de kal | **(a)** | (a) — "hepsi önerilen", 2026-10-27 |

### 1.2 Tasarım kararları (D-G116-n) — Fable'ın kararları, kullanıcı okuyup itiraz edebilir

| No | Karar | Gerekçe |
|---|---|---|
| D-G116-1 | **Canlı-benzeri ölçüm komutu** (bütçe kararlarının tek tabanı): `cd apps/web && VITE_SUPABASE_URL=https://ornek.supabase.co VITE_SUPABASE_ANON_KEY=sahte-anon-anahtar VITE_GOOGLE_GIRIS=1 VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA VITE_SENTRY_DSN=https://00000000000000000000000000000000@o0.ingest.sentry.io/0 npx vite build && npm run check:bundle` (**bağlayıcı ölçüm DSN'li olandır**; DSN'siz varyant bilgi). Değerler sahtedir, gizli değildir (Turnstile anahtarı Cloudflare'in herkese açık test anahtarı; DSN CI'daki sahte DSN). Canlı paket bu ölçümden ≈ +5,2 KB (Sentry eklentisinin `_sentryDebugIds` + sürüm enjeksiyonu, yerelde jeton olmadığından oluşmaz) + ≈ 0,5 KB (gerçek env uzunlukları) büyüktür → **yayın payı 6 KB**. | `src/lib/supabase.ts` env yokken koşulsuz `throw`a döner, `createClient` ölü kod olur, supabase-js paketten düşer (CI 224,92 ↔ yerel 252,11; fark yalnız supabase parçası 27,2 KiB). Canlı 259,04 (24 giriş dosyası, `index.html`'den indirilip aynı yöntemle ölçüldü; snippet ayıklanınca 253,84). Komut süreç ortamını kullandığı için yerel `.env`'den bağımsızdır (boş env `.env`'yi ezer). |
| D-G116-2 | K0'da aynı dört değişken `saas-ci.yml`'deki iki build adımına ADIM düzeyinde eklenir (iş düzeyine değil — vitest adımı etkilenmesin); `saas-deploy.yml` build adımından sonra `npm run check:bundle` + `npm run check:headers` eklenir (bloklayan; bütçe değeri yayın payını içerdiği için canlı paket için de geçerlidir). | Canlı paketin bütçesi bugün hiçbir CI adımında ölçülmüyor; deploy aynı kapılardan geçmeli. Kapılar `db push`tan ÖNCE koştuğu için kırmızıda hiçbir şey yayımlanmaz. |
| D-G116-3 | Bütçe kesinleştirme (K-G116-1 a): K0'da geçici `BUDGET_BYTES = 290 * 1024`; K10 sonrası `N = ceil(DSN'li D-G116-1 değeri + 6) + 8` tam KB; N ≤ 290 ise `BUDGET_BYTES = N * 1024`; N > 290 ise satır değişmez, koşu durur (Fable bulgusu → kullanıcı). | Geçici tavan kalıcı pay olmasın; yayın payı canlı deploy kapısını (D-G116-2) ilk main deploy'unda düşürmesin. **Revizyon 2026-10-28:** K10'da N = 296; kullanıcı kararıyla tavan 296 → K10b `BUDGET_BYTES = 296 * 1024`. |
| D-G116-4 | Vitest 5'te `fsModuleCache: false` (gerekçeli yorumla) ve `.gitignore`'a `.vitest/`. `clearMocks` varsayılanı (true) önden kapatılmaz; K3 başında kurulu Vitest 4 ile `npx vitest run --clearMocks` ön kontrolü; yalnız tam suite'te buna bağlanan kırmızı varsa gerekçeli açık `clearMocks: false`. jsdom K1–K2'de kilitte 30.0.0 kalır (aralık `^30.0.0` değişmez; kapı `npm ls jsdom`), K3'te iki ayrı suite (A: vitest 5 + jsdom 30.0.0; B: jsdom 30.1.3) koşulur ki süre / odak farkı sahibine bağlansın. | Bayat dönüşüm riski (#11575) ve Vite 8.3.5 çakışması (#11682, düzeltme yayımlanmadı); varsayılanı önden değiştirmek göçü gizler; Vitest 4 + jsdom 30.1 Blob uyumsuz. |
| D-G116-5 | sonner 2.0.8 test izolasyonu: `tests/setup.ts` `afterEach`'inde etkin toast'lar kimlikleriyle kapatılır (`for (const t of toast.getToasts()) toast.dismiss(t.id)` — kimliksiz `toast.dismiss()` 2.0.7 kaynağında `dismissedToasts`'a eklemez, bu yüzden birincil önlem DEĞİL); üretim davranışı değişmez; kanıt yeni gerileme testidir. Yetmezse Sonnet `engeller`e yazar (`toast.tsx` sarmalayıcısı kart dışı → Fable / kullanıcı). | Yeniden oynatma üretimde istenen davranıştır; sorun yalnız test izolasyonu. |
| D-G116-6 | netlify CLI pini: `saas-deploy.yml` `npx netlify` → `npx -y netlify@<koşu anında soğuma kuralına uyan sürüm>` (K12); aynı paket, yalnız sürüm sabitlenir; yerelde `npx -y netlify@<sürüm> deploy --help` ile `--prod` / `--dir` / `--no-build` bayrakları teyit edilir (deploy yok). | Pinsiz çağrı her deploy'da en yeni CLI'yı çeker (G40 CLI dersi); deploy iş akışı dev push'larında koşmadığından bayrak teyidi tek ön doğrulamadır. |
| D-G116-7 | `setup-node`'da `check-latest` kullanılmaz; toolcache sürümü (24.21.0) deterministiktir. | Her koşuda registry sorgusu + belirsiz sürüm gereksiz. |
| D-G116-8 | Edge Function sabitlemesi (K-G116-12 a) K5'te web supabase-js yükseltmesiyle AYNI koşuda; bekçi `apps/web/tests/ef-supabase-js-surum-paritesi.test.ts` yalnız İÇE AKTARMA biçimindeki belirteçleri sayar (`from 'npm:@supabase/supabase-js@<sürüm>'`), yorumları saymaz; taban 31; hepsi birbirine ve `apps/web/package.json`'daki alt sınıra eşit. | Aynı paket, aynı sürüm, aynı e2e kapısı; CLI koşusu (K11) tek değişkenli kalır; yorumlar ölçüm dışı. |
| D-G116-9 | Radix tek-kopya bekçisi `apps/web/tests/radix-tek-kopya.test.ts` (kilit JSON'unda 11 iç paket için tek `node_modules/@radix-ui/<ad>` anahtarı + `react-use-previous` anahtarının yokluğu) K7'de yazılır. Bugünkü kilitte 11 iç paket zaten tek kopya; bekçiyi bugün kırmızı yapan tek iddia `react-use-previous`un varlığıdır (kırmızı-önce kanıtı budur); tek-kopya iddiaları geleceğe dönük koruma. | Kısmi yükseltme çift `focus-scope` → jsdom askıda (upstream #4189); bekçi olmadan ilerde yinelenir. |
| D-G116-10 | Commit tipi: bağımlılık koşuları `chore(deps)`, CI / araç koşuları ve T-1 `chore(ci)`, K0 `fix(ci)`; kod uyarlaması gövdede ayrı madde. Her koşu tek commit. | CLAUDE.md commit sözlüğü; geri alınabilirlik. |
| D-G116-11 | `apps/web/scripts/check-security-headers.mjs`'teki iki bayat `vite.config.ts:46` atfı K2'de simge adıyla (`build.sourcemap` koşulu) yazılır; satır-atıf bekçisinin `scripts/*.mjs` + kök yapılandırma kapsam boşluğu kapsam dışı bulgu (§10). `vite.config.ts` tsconfig `include` dışındadır: K2 / K9'daki değişikliklerinin kanıtı `npx vite build`in başarısı ve eklenti seçeneklerinin belge ile karşılaştırılmasıdır. | K2 `vite.config.ts`i değiştirir, atıf daha da kayar; tsc config dosyasını görmez. |
| D-G116-12 | CI npm paritesi her bağımlılık koşusunun kabul ölçütüdür: `package.json` + `package-lock.json` scratchpad kopyasında `npx -y npm@10.9.9 ci --dry-run --ignore-scripts` (CI'nın tam npm'i; K12'den sonra `npm@11.19.0`) "Missing:" / "Invalid:" vermez; K2 (iç içe lightningcss) ve K9 (oxc-parser 19 opsiyonel bağlama) iki npm sürümüyle de koşar. Kilidi yerel npm 11.16.0 yazar. **Kırmızı yolu:** Sonnet depo ağacında `npx -y npm@10.9.9 install` (argümansız) ile kilidi CI npm'iyle yeniden yazar → parite ve `npm ls` yinelenir; hâlâ kırmızıysa `engeller` (Fable: yerel npm yükseltme ya da erteleme kararı). | npm/cli #10043 / #9846 açık; ek yanıt 3 geçmesini bekliyor ama kapı ve geri dönüş yolu yazılı olmalı. |
| D-G116-13 | Sentry 11 geçişi tek koşu, iki evre: A) v10.69 üzerinde `dataCollection` bloğu + testler (tsc + sentry testleri yeşil kanıtı rapora), B) paket yükseltmesi. Tek commit. `VERI_TOPLAMA` sabiti `as const` ALMAZ (Sentry tipleri `string[]` / `HttpBodyCollectionTarget[]` ister, salt-okunur dizi uyumsuz); tip denetimi `Sentry.init` ve `new BrowserClient` çağrılarında yapısal olarak olur. | Blok v11 için zorunlu; evre A'nın kanıtı bisect'i karşılar. |
| D-G116-14 | Geri dönüş reçetesi (ret / yükseltme; **yalnız Fable**): `git checkout HEAD -- apps/web/package.json apps/web/package-lock.json` → `git ls-files --eol` ikisi `i/lf w/crlf` → `git --no-optional-locks status --porcelain` boş → depo ağacında `npm ci`; Playwright tarayıcı revizyonu (`npx playwright install chromium` eski sürümle); Supabase imaj kümesi (`stop --no-backup` + eski CLI ile `start` + `db reset`). Yasaklar listesindeki git komutu yasakları Sonnet içindir. | Bir sonraki koşu temiz ağaç + temiz ortamla başlar; CRLF iki dosyada zaten çalışma ağacı normu. |
| D-G116-15 | **T-1 betik uyarlaması (Fable'ın aracı):** `fable-opus-sonnet.js` `args.bagimlilikKosusu === true` iken (1) bölümleme tek kart ister (iki kart = girdi hatası / yeniden bölme), (2) ortak Sonnet kurallarındaki build / hedefli-vitest / yeni-paket maddeleri bağımlılık koşusu metniyle değişir (izinler K-G116-6 a; doğrudan yeni paket / override yine yasak; `package-lock.json` npm'in yazdığı dosya), (3) denetçi istemine aynı istisna notu düşer, (4) bayrak yokken davranış BİREBİR aynı (`gecmis-oynat.js` fark 0). Önce `betik-sinama.js` yeni kontrolü eski betikte kırmızı gösterir. CLAUDE.md Orkestrasyon'a, teknik-mimari §13.2'ye ve hafıza `orkestrasyon-hiyerarsisi` kaydına tek cümle; hepsi bir `chore(ci)` commit'i. | Betik Sonnet'e çelişkili istem vermesin; Opus denetimi kuralı bulgu saymasın; ikinci kart yarışı başlamasın. |
| D-G116-16 | **Kart dışı zorunlu uyarlama:** her bağımlılık koşusunun kapsamına `apps/web/src`, `apps/web/tests`, `packages/shared/src` dizinleri "yalnız yükseltmenin zorunlu kıldığı en küçük uyarlama" kaydıyla girer (tsc / lint / vitest'in gösterdiği tip ya da beklenti düzeltmesi; davranış değişikliği yok; her dosya raporda gerekçeli). Böylece ilk turda `engeller` → ret → DEVİR döngüsü yaşanmaz. | Opus notu 9: ilk yazımda Sonnet kart dışı dosyaya dokunamaz; planın bunu önceden yazması bir turu kurtarır. |
| D-G116-17 | **K11 sahiplik:** yıkıcı Docker adımları (`stop --no-backup`, `start`, `db reset`, `test db`, e2e) ve Docker ön kontrolü (#7344) yalnız Fable'da; Sonnet kartı metin düzenlemeleri + YAML / grep kabulleriyle sınırlıdır. Fable ön kontrolü K11 kartı başlamadan ÖNCE koşar; `start` düşerse kart hiç açılmaz. | Tek sahip; çift koşu ve D-G116-14 karışıklığı önlenir. |
| D-G116-18 | **frontend-design eşgüdümü:** bileşen davranışı / görseli değişen koşularda (K5 sonner, K7 Radix, K8 lucide) ve K-G116-7 (b) seçilirse tabs.tsx geçici çözümünde `frontend-design` skill'i Fable'ın görsel kapılarında (klavye turu, iki temada toast görseli, 10 ikon önce / sonra) devrededir. | CLAUDE.md "UI/bileşen işi içeren her akışta" kuralı. |
| D-G116-19 | **Araç kullanımı:** yeni dosyalar Write ile (LF), mevcut depo dosyaları yalnız Edit ile (önce tam Read); üretilen geçici rapor dosyası (`vitest-report.json`, gitignore'da) `rm` ile silinebilir; tam `npx vitest run` Bash'te arka planda (`run_in_background`) koşar, çıktı scratchpad dosyasına, süre başlangıç / bitiş zaman damgası farkıyla (ön plan tavanı 10 dk). | G113 uygulaması (yeni dosyalar LF); Bash zaman aşımı. |

## 2. Keşif sonuçları

### 2.1 Envanter

- `apps/web/package.json` tek paket manifesti (kökte ve `packages/shared`'da package.json yok). `npm outdated`: **40 paket**
  (`npm outdated --json`, 2026-10-27, npm 11.16.0 / Node 24.18.0; inşaatçı kontrolü 40 / 40 kurulu sürümü doğruladı).
  Geride olmayan 12 doğrudan paket (date-fns, exceljs, recharts, clsx, cva, üç fontsource, tailwindcss /
  @tailwindcss/vite 4.3.3, eslint-plugin-react-hooks 7.1.1, @eslint/js) bu işe girmez.
- Büyük sürüm atlamaları (5): typescript 6.0.3 → 7.0.2 (ertelenir), vitest 4.1.10 → 5.0.5, @sentry/react 10.69.0 →
  11.9.0, @sentry/vite-plugin 5.4.0 → 11.9.0, @hookform/resolvers 5.5.7 → 6.0.1. Kalan 35: minör / yama.
- Araç zinciri: Supabase CLI 2.116.0 (son 2.122.0; beta 2.123.0-beta.3) · Deno 2.9.6 (gerçek son 2.9.8, npm sarmalayıcısı
  2.9.6'da — ertelenir) · Node CI 22.23.3 / npm 10.9.9; yerel 24.18.0 / 11.16.0; Node 26 LTS 2026-10-28 (ayrı karar, §5) ·
  GitHub Actions etiketleri son büyük sürümde (checkout v7, setup-node v7, upload-artifact v7, cache v6, setup-deno v2 —
  değişiklik yok) · netlify CLI pinsiz (son 27.14.3) · Playwright 1.62.1 (Chromium 151) → 1.64.1 (Chromium 156; yerelde
  `npx playwright install chromium` — 1.64.1 kurulduktan SONRA) · Edge Function dış paketleri (pdf-lib 1.17.1, fontkit
  1.1.1) son sürümde; `npm:@supabase/supabase-js@2` yüzer (31 içe aktarma + 2 yorum; `deno.json` / `deno.lock` yok).
- Peer / engines: hedef sürümlerin kendi aralarında 93 denetim 0 hata; kilitteki paketlere karşı 193 denetimde tek hata
  kümesi eski Radix paketlerinin `@radix-ui/react-slot` TAM pini (13 Radix paketinin birlikte yükselmesi zorunlu). Tüm
  hedefler Node 22.23.3 / 24.18.0 / 24.21.0 ile uyumlu (jsdom 30.1.3 `^22.22.2 || ^24.15.0`, react-router 8.5.0
  `>=22.22.0`, vitest 5 `^22.12 || ^24`).

### 2.2 Güvenlik kayıtları (`npm audit`, bugün 9: 5 yüksek / 4 orta)

| Kayıt | Kapatan koşu |
|---|---|
| vite 8.0–8.1.5 (geliştirme sunucusu advisory'leri; Windows'ta yüksek) | K2 (8.3.5) |
| vitest / @vitest/mocker (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8, + audit'te henüz olmayan GHSA-xp26) | K1 (4.1.12), K3 (5.0.5) |
| undici 8.9.0 (jsdom 30.0.0 üzerinden; aralık `^8.7.0` 8.12.3'ü kapsar) | K1 (`npm update undici`) |
| source-map-js 1.2.1 (css-tree ← jsdom) | K1 (`npm update source-map-js`); K2 de zorlar |
| brace-expansion (kilitte 1.1.18 ×3, 2.1.4, 5.0.9; typescript-eslint / minimatch + exceljs / archiver / glob7) | K1 (`npm update brace-expansion`; hiçbir üst paket yükseltmesi kapatmaz) |
| zod < 4.6.6 (GHSA-mrhx-c7xc-m3w5, yüksek) | K4 (4.6.7; kilit `integrity` `npm view zod@4.6.7 dist.integrity` ile tam eşit) |
| uuid 8.3.2 ← exceljs 4.4.0 (GHSA-w5hq-g745-h8pq, orta) | **kabul (K-G116-11 a)**: açık yalnız `v3/v5/v6` + `buf` yolunda; exceljs tek çağrısı `uuidv4()` (`lib/xlsx/xform/sheet/cf-ext/cf-rule-ext-xform.js`); tarayıcı paketi `dist/exceljs.min.js` uuid'i gömülü taşır, override onu değiştirmez; npm'in önerdiği "düzeltme" exceljs 3.4.0'a DÜŞMEKTİR (uygulanamaz). Yeniden ölçme: exceljs > 4.4.0 ya da advisory kapsamı değişince. |

Kapanışta beklenen: `npm audit` yalnız uuid + exceljs (2 orta); `npm audit signatures` temiz.

### 2.3 Çapraz bulgular (Opus denetimi + inşaatçı kontrolü; ayrıntı `opus-sentez.md` §2)

1. **CI bütçe kapısının kör noktası** (yüksek, K0): `saas-ci.yml` build adımları Supabase env'siz koşuyor → CI
   224,92 KB ölçerken canlı-benzeri yerel 252,11 KiB; deploy koşusu 40458547777 supabase parçası 204,75 kB ham / 52,62 kB
   gzip, CI'da 101,53 / 23,54. **Canlı paket 259,04 KB** (inşaatçı ölçümü: `ilkadimportal.netlify.app` `index.html`'deki
   24 giriş dosyası, gzip -9; 24'ünde `_sentryDebugIds`; snippet ayıklanınca 253,84) — bugünkü pay 0,96 KB. Deploy işi
   `check:bundle` / `check:headers` koşmuyor.
2. **Kümülatif bütçe** (Rolldown simülasyonu, gzip): React 19.3.1 +8,34 · zod 4.6.7 +6,07 · supabase-js 2.118.0 +2,61 ·
   RHF 7.91.0 +2,38 · RR 8.5.0 +1,67 · lucide 1.62.0 +0,82 · sonner +0,21 · TanStack −0,17 · tailwind-merge / Radix Slot /
   Rolldown ≈ +0,3 → yerel ≈ 274,3 KiB (aralık 271–278), **canlı ≈ 281**; yalnız güvenlik (zod) + UI minörleri ile canlı
   ≈ 266. Gerçek değer yalnız build ile ölçülür.
3. **Kilit / npm:** `lockfileVersion 3`, 536 paket (+ kök), 7 744 satır, bugün tek iç içe opsiyonel girdi
   (`playwright/node_modules/fsevents`). Vite 8.3.5 lightningcss'i ikiye böler (K2 ölçümü: kök 1.32.0 — `@tailwindcss/node`
   TAM pini; `vite/node_modules` altında 1.33.0 + 11 platform girdisi; ilk tahmin tersti) — açık npm hatasının deseni
   (K2'de iki npm sürümüyle parite yeşil); Sentry 11'in `sentry` CLI SDK'sı oxc-parser 19 opsiyonel
   bağlama getirir. CI npm'i tam 10.9.9. `package.json` / `package-lock.json` çalışma ağacında CRLF (`i/lf w/crlf`); npm
   mevcut satır sonunu korur.
4. **Orkestrasyon:** betik kartları paralel koşturur; `npm install` paylaşılan `node_modules`'u değiştirir → bağımlılık
   koşuları tek kartlı. Betik tek kartı ZORLAMAZ ve ortak kurallar `npm run build` / tam vitest'i yasaklar → T-1
   (D-G116-15, K-G116-6).
5. **Satır-atıf bekçisi** `apps/web/scripts/*.mjs` ve kök yapılandırmaları taramaz; `check-security-headers.mjs` iki
   bayat `vite.config.ts:46` atfı taşır (D-G116-11).
6. **Deploy iş akışı yalnız `main` push'unda koşar:** K0'ın deploy kapıları, K11'in CLI'sı (`link` / `db push` /
   `secrets set` / `functions deploy`) ve K12'nin Node 24 + netlify pini ilk kez canlı yayında koşar; ara push'lar yalnız
   `saas-ci` + `saas-e2e`'yi sınar. Ön doğrulamalar (D-G116-6 bayrak teyidi; `supabase db push --dry-run --linked` 🔒
   kullanıcı kimlikleriyle) ve hazır geri-alma listesi plana yazıldı; sürümün ikiye bölünmesi (K0–K10 uygulama, K11–K12
   altyapı) yayın kararında seçenek olarak sunulur (§7 🔒).
7. **Araştırma iddialarından çürütülenler:** "bütçe tabanı CI değeri olsun" (yanlış), "Radix giriş yükünde yok"
   (yanlış; ≈ 1,75 KiB girişte), sonner / TanStack boyut tahminleri (abartılı), "ubuntu-latest 26.04'e kayacak" (zaten
   kaymış; CI 2026-10-27 `ubuntu-26.04` + Docker 29.4.2 ile CLI 2.116.0 ve pgTAP yeşil), Sentry v10 yedek hattı 10.76.2
   (artık 10.77.1), CI Node 22.23.4 (fiilen 22.23.3). İnşaatçı kontrolünün çürüttükleri: "canlı 252,11" (259,04), EF
   belirteci "33 dosya" (31 içe aktarma + 2 yorum), overlay testi `tests/components/` (gerçek `tests/ui/overlay.test.tsx`),
   `Toaster` 131 (130 doğrudan / 150 kabuk dâhil), Radix bekçisinin "bugün kırmızı" gerekçesi (iç paketler zaten tek kopya;
   kırmızı yalnız `react-use-previous`), `vite.config.ts`in Sentry eklentisini "yüklemediği" (statik import; her açılışta
   yüklenir).

### 2.4 Grup risk matrisi (Opus)

| Grup | Olasılık | Etki | Tespit | Genel | Koşu |
|---|---|---|---|---|---|
| A TypeScript 7 | yüksek (lint kesin kırılır) | yüksek | kolay | yüksek | ertele |
| B Vitest 5 | yüksek (tip kırığı; köprü giderir) | orta | kolay (tsc) | orta | K1 + K3 |
| C Sentry 11 | orta | yüksek (KVKK, sembolizasyon) | zor (yalnız deploy) | orta | K9 |
| D zod / RHF | orta (tip) | orta (formlar, +8,5 KiB) | kolay | orta | K4 + K6 |
| E React / Vite / RR | orta | orta (+10 KiB, transition zamanlaması) | orta | orta | K2 + K10 |
| F UI (Radix, lucide, sonner) | orta (Tabs gerilemesi kesin) | orta (a11y, görsel, test kirlenmesi) | orta | orta | K5 + K7 + K8 |
| G Supabase | düşük (js) / orta (CLI) | yüksek (pgTAP / e2e altyapısı) | orta | orta | K5 + K11 |
| H Araç zinciri | düşük / orta (Node 24) | orta | CI'ya bağlı | orta | K1, K12 |
| Çapraz (bütçe kapısı, deploy doğrulaması, betik) | yüksek | yüksek | CI'da kör | yüksek | T-1, K0 |

## 3. Hedef sürümler

Hedef sütunu bugünün değeridir; K-G116-2 (a) seçilirse koşu anında soğuma kuralıyla (sürüm hattı ≥ 7 gün) yeniden
bakılır. `package.json` aralığı `^<hedef>` yazılır; npm'in caret altında çözdüğü daha yeni bir YAMA kabul edilir ve raporlanır.
Seçilen hat `latest` hattından eskiyse (genç bir minör hat varsa) aralık `~x.y.z` yazılır — caret genç hattı çekerdi (K1
denetçi bulgusu, 2026-10-27; plan Global Constraints).

| Paket | Mevcut | Hedef | Koşu | Not |
|---|---|---|---|---|
| vitest | 4.1.10 | 4.1.12 → 5.0.5 | K1 → K3 | 4.1.12 güvenlik yaması; 5.0.5 + jest-dom tip köprüsü |
| @testing-library/react | 16.3.2 | 16.3.3 | K1 | |
| @testing-library/user-event | 14.6.1 | 14.6.8 | K1 | |
| @testing-library/jest-dom | 7.0.0 | 7.0.1 | K1 | tek fark: vitest opsiyonel peer |
| eslint | 10.8.0 | 10.13.0 | K1 | |
| typescript-eslint | 8.65.0 | 8.72.1 | K1 | peer typescript `<6.1.0`; 8.72 hattı soğuma kuralına tabi |
| @playwright/test | 1.62.1 | 1.64.1 | K1 | Chromium 1248 (156); 1.64'ün dört kırıcı maddesi depoyu etkilemiyor (`window.screen`, iframe, snapshot, JSX: 0 kullanım); 1.64.0 değil (route gerilemesi) |
| vite | 8.1.5 | 8.3.5 | K2 | 5 advisory; `vite.config.ts` `__dirname` ×3 → `import.meta.dirname` (8.2 native yükleyici uyarısı #22850) |
| @vitejs/plugin-react | 6.0.4 | 6.1.2 | K2 | peer vite ^8 |
| jsdom | 30.0.0 | 30.1.3 | K3 | Vitest 4 ile Blob uyumsuz (#11336), yalnız Vitest 5 ile |
| zod | 4.4.3 | 4.6.7 | K4 | GHSA-mrhx; ≈ +6 KiB; kapasite mesajı (K-G116-9) |
| @supabase/supabase-js | 2.110.9 | 2.118.0 | K5 | ≈ +2,6 KiB; EF sabitlemesi aynı sürüme (K-G116-12) |
| @tanstack/react-query | 5.101.4 | 5.105.0 (soğuma: 5.104.x) | K5 | `fetchQuery` deprecate (2 çağrı + 1 yorum) — ayrı iş |
| tailwind-merge | 3.6.0 | 3.7.0 | K5 | |
| react-day-picker | 10.0.1 | 10.0.2 | K5 | |
| sonner | 2.0.7 | 2.0.8 | K5 | `subscribe` etkin toast'ları yeniden oynatır → test izolasyonu (D-G116-5) |
| react-hook-form | 7.83.0 | 7.91.0 (7.92.0 yayımlandıysa o) | K6 | #13944 performans düzeltmesi yayımlanmadı (pencere 2026-10-30 … 11-08) → suite süresi ölçülür |
| @hookform/resolvers | 5.5.7 | 6.0.1 (soğuma gereği 5.9.2 olabilir; zod çözücü bayt-özdeş) | K6 | peer RHF ^7.55 |
| @radix-ui/react-avatar | 1.2.6 | 1.3.1 | K7 | 13 paket tek seferde (atomik) |
| @radix-ui/react-checkbox | 1.3.11 | 1.4.1 | K7 | form içi BubbleInput düzeltmesi |
| @radix-ui/react-dialog | 1.1.23 | 1.3.1 | K7 | `onCloseAutoFocus` bileşimi aynı → K-G113-20 yaması güvende |
| @radix-ui/react-dropdown-menu | 2.1.24 | 2.2.1 | K7 | |
| @radix-ui/react-label | 2.1.15 | 2.1.17 | K7 | |
| @radix-ui/react-popover | 1.1.23 | 1.3.1 | K7 | |
| @radix-ui/react-radio-group | 1.4.7 | 1.5.1 | K7 | |
| @radix-ui/react-select | 2.3.7 | 2.4.1 | K7 | |
| @radix-ui/react-separator | 1.1.15 | 1.2.0 | K7 | |
| @radix-ui/react-slot | 1.3.3 | 1.5.0 | K7 | eski paketler TAM 1.3.3 pinler → atomiklik |
| @radix-ui/react-switch | 1.3.7 | 1.4.1 | K7 | |
| @radix-ui/react-tabs | 1.1.21 | 1.2.1 | K7 | #4224 (K-G116-7) |
| @radix-ui/react-tooltip | 1.2.16 | 1.4.1 | K7 | |
| lucide-react | 1.27.0 | 1.62.0 (soğuma: 1.61.0) | K8 | 10 ikon çizimi (K-G116-8); 1.62.0 `exports` haritası yeni (Vitest node çözümü değişmez — §9 madde 14) |
| @sentry/react | 10.69.0 | 11.9.0 (alt sınır 11.8.0) | K9 | `dataCollection`; yedek hat 10.77.1 |
| @sentry/vite-plugin | 5.4.0 | 11.9.0 | K9 | = @sentry/bundler-plugins 11.9.0; `sentry` CLI SDK (oxc-parser) |
| react / react-dom | 19.2.8 | 19.3.1 | K10 | +8,3 KiB; paralel transition'lar (#37290); scheduler 0.27 → 0.28 |
| @types/react / @types/react-dom | 19.2.17 / 19.2.3 | 19.3.0 / 19.3.0 | K10 | |
| react-router | 8.3.0 | 8.5.0 | K10 | 8.4 `UNSAFE_` kırıcıları — depoda 0 kullanım |
| typescript | 6.0.3 | **6.0.3 (ertele)** | — | §5 |
| Supabase CLI | 2.116.0 | 2.122.0 | K11 | imaj kataloğu: postgres 17.6.1.165 → 17.11.0.006, realtime v2.129.3 → v2.147.1, storage v1.70.3 → v1.84.19, edge-runtime v1.74.3 → v1.77.8, gotrue v2.196.0 → v2.197.0, postgrest v16.1 → v16.5; `auto_expose_new_tables` ayarsız varsayılanı iki sürümde aynı |
| Node (CI) | 22 | 24 | K12 | toolcache 24.21.0 + npm 11.19.0 |
| netlify CLI | pinsiz | `npx -y netlify@<sürüm>` | K12 | D-G116-6 |
| Deno (CI + yerel reçete) | 2.9.6 | 2.9.6 (ertele) | — | npm sarmalayıcısı 2.9.8'i vermiyor; yerel–CI paritesi korunur |
| GitHub Actions etiketleri | v7 / v7 / v7 / v6 / v2 | değişmez | — | son büyük sürümde |

## 4. Koşu sırası ve gerekçe

| Koşu | İçerik | Neden bu sırada |
|---|---|---|
| T-1 (Fable) | Betik `bagimlilikKosusu` bayrağı + çevrimdışı sınama + CLAUDE.md / teknik-mimari §13.2 / hafıza tek cümle (K-G116-6 a) | Sonraki tüm koşuların yürütme biçimi buna dayanır |
| K0 | CI bütçe kör noktası + `check:bundle` / `check:headers` deploy'a + `BUDGET_BYTES` 290 geçici (K-G116-1) + teknik-mimari | Sonraki tüm ölçümler bu tabana göre; bütçe kararı koşulardan önce |
| K1 | vitest 4.1.12, testing-library ×3, eslint, typescript-eslint, Playwright 1.64.1; `npm update brace-expansion undici source-map-js` | Yalnız geliştirme bağımlılıkları + güvenlik; çalışma zamanı paketine dokunmaz; tarayıcı sonraki UI koşularından önce sabitlenir |
| K2 | vite 8.3.5 + plugin-react 6.1.2 + `import.meta.dirname` + bayat atıflar | Dev-sunucu advisory'leri; Vitest 5 Vite'ı ister |
| K3 | vitest 5.0.5 + jsdom 30.1.3 (iki suite) + tip köprüsü + `fsModuleCache: false` + `.vitest/` | Test altyapısı uygulama paketlerinden önce sabitlenir |
| K4 | zod 4.6.7 | Tek "yüksek" çalışma zamanı kaydı; tip ve bütçe etkisi yalıtılır |
| K5 | supabase-js 2.118.0 (web + 31 EF sabitlemesi + parite bekçisi), TanStack, tailwind-merge 3.7, react-day-picker 10.0.2, sonner 2.0.8 + test izolasyonu | Düşük riskli minörler tek koşuda; e2e kapısı ortak |
| K6 | react-hook-form 7.91 + @hookform/resolvers | Aynı tüketici kümesi; suite süresi ölçülür |
| K7 | 13 Radix + tek-kopya bekçisi + overlay `pointer-events` testi | Kısmi yükseltme çift kopya; atomik |
| K8 | lucide-react | Görsel değişim ayrı geri alınabilsin |
| K9 | Sentry `dataCollection` (v10 üzerinde) → @sentry/react 11.9 + vite-plugin 11.9 | KVKK taahhüdü; deploy doğrulaması 🔒 |
| K10 | react 19.3.1 + react-dom + @types ×2 + react-router 8.5.0 + bütçe kesinleştirme | En büyük bütçe kalemi; transition zamanlaması en son, temiz zeminde |
| K11 | Supabase CLI 2.122.0 (pin metinleri + `db push --linked`; yığın geçişi + pgTAP + e2e Fable'da) | Altyapı kapısı; tek değişken (G39 / G40 dersi) |
| K12 | CI Node 24 + netlify pini | Yalnız GitHub'da doğrulanır; son commit |

Ara push noktaları (K-G116-5 a): K3 sonrası (K0 CI env'i + K1–K3 kilidi CI'da; kanıt: CI günlüğünde iki build adımının
`check:bundle` toplamı ≥ 250 KB ve supabase parçası ≈ 50+ kB gzip), K10 sonrası (uygulama paketleri), K12 sonrası (Node 24
süresi; `saas-ci`nin otomatik tetiklediği `saas-e2e` izlenir, elle ikinci tetik YOK). Her push öncesi Actions dakikası
kalanı 🔒 kullanıcı kontrol eder (kota her ayın 1'inde yenilenir). Push kırmızı → Fable günlüğü okur, kök nedeni bir
koşuya bağlar, o koşuyu TEK commit'le düzeltir ya da geri alır (deneme-yanılma yok).

## 5. Ertelenenler ve yeniden ölçme ölçütleri

| Kalem | Beklenen | Yeniden ölçme |
|---|---|---|
| TypeScript 7 | (1) `typescript` latest ≥ 7.1.0 (API 7.1'de; Beta 2026-10-20, RC ≈ Kasım sonu); (2) typescript-eslint peer aralığına 7.x girmesi ya da #12803 hattının kararlı yayımı; (3) Vitest ≥ 5.1.0 (#11618 `.not` düzeltmesi) | `npm view typescript dist-tags.latest` · `npm view typescript-eslint@latest peerDependencies.typescript` · `gh api repos/typescript-eslint/typescript-eslint/issues/10940 --jq .state` · depo değişmeden `cd apps/web && npx -y -p typescript@<7.1.x> tsc --noEmit` = 0 ve TS 6.0.3'te `npx tsc --noEmit --stableTypeOrdering` = 0 |
| Node 26 (CI) | LTS 2026-10-28; bu işte 24 (K-G116-13) | ayrı karar: vitest / jsdom / react-router engines ≥ 26 uyumu, CI süresi, npm sürümü |
| Deno 2.9.8 | npm `deno` sarmalayıcısının ≥ 2.9.8 yayımlaması | `npm view deno dist-tags.latest` |
| uuid override | exceljs > 4.4.0 ya da advisory kapsamı değişmesi | `npm view exceljs dist-tags.latest`; `npm audit --json` |
| `radix-ui` şemsiye paketi | tek-kopya bekçisi yetersiz kalırsa | yeni bağımlılık; kullanıcı kararı |
| `@sentry/bundler-plugins` doğrudan bağımlılık | gerek yok (`@sentry/vite-plugin` sarmalar) | — |
| RHF 7.92.0 (K6 içinde) | #13944 düzeltmesinin yayımı | `npm view react-hook-form dist-tags.latest` (koşu anında) |
| Supabase CLI 2.123.x (K11 içinde) | `auto_expose_new_tables` ayarsız varsayılanının "revoke" yönüne dönmediğinin teyidi | sürüm notu + `db-setup.ts` `Option.getOrElse` satırı (koşu anında) |
| Radix Tabs #4224 (kabul edilirse) | upstream düzeltmesi (`@radix-ui/react-tabs` ≥ 1.2.2) | `gh api repos/radix-ui/primitives/issues/4224 --jq .state` |
| Sentry eklentisi `release.inject` / enjeksiyon boyutu | yayın payını küçültme (≈ 5 KB) | giriş paketi küçültme işiyle birlikte |
| `fetchQuery` → `queryClient.query` (2 çağrı), lucide alias adları (18) → kanonik, `check-security-headers.mjs` satır-atıf kapsamı | ayrı iş | — |

## 6. Kapsam, kapsam dışı, yasaklar

- **Kapsam:** `apps/web/package.json` + `package-lock.json`; üç `.github/workflows/*.yml`; `apps/web/vite.config.ts`;
  `apps/web/scripts/check-bundle-budget.mjs`, `check-security-headers.mjs`, `buton-tarama.mjs` (yorum pini);
  `apps/web/tests/setup.ts`, `apps/web/tests/ui/overlay.test.tsx` + yeni dosyalar (`tests/jest-dom-vitest.d.ts`,
  `tests/radix-tek-kopya.test.ts`, `tests/ef-supabase-js-surum-paritesi.test.ts`, `tests/ui/toast-yalitim.test.tsx`,
  `tests/lib/sentry-data-collection.test.ts`); `apps/web/src/lib/sentry.ts` + `tests/lib/sentry.test.ts`; 31
  `supabase/functions/**` içe aktarma satırı; `supabase/perf/g60_audit_kapsam_olcum.sql` ve
  `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` yorum pinleri; `apps/web/e2e/global-setup.ts`,
  `e2e/kura-kabul.spec.ts` (CLI iletileri); `.gitignore`; `CLAUDE.md` (pin satırı K11; Orkestrasyon tek cümle T-1);
  `teknik-mimari.md` (§4.4, §7.2h EF cümlesi, §8.8, §10.4b, §12.1, §12.2, §13.2, §16 G97 maddesi, §19);
  `apps/web/public/_headers` (yalnız `sendDefaultPii` yorumu varsa); `.claude/workflows/fable-opus-sonnet.js` +
  `.claude/araclar/*` (T-1, Fable); `supabase/config.toml` yalnız yeni CLI zorlarsa (gerekçeli); K-G116-9 (b) için
  `packages/shared/src/{classes,locations,onboarding}.ts`; D-G116-16 zorunlu uyarlama dizinleri (`apps/web/src`,
  `apps/web/tests`, `packages/shared/src`).
- **Kapsam dışı:** ürün davranışı değişikliği (yalnız paket uyarlaması); yeni özellik; `fetchQuery` göçü; lucide alias
  temizliği; giriş paketini küçültme; `radix-ui` şemsiye paketi; TypeScript 7; Deno 2.9.8; Node 26; `engines` alanı;
  `.env` / anahtarlar / `service_role`; `components/ui/toast.tsx` (D-G116-5 yedek yolu → engeller).
- **Yasaklar (Sonnet için; Fable D-G116-14 istisnasıyla):** yeni doğrudan npm paketi / override (K-G116-11 b dışında);
  `package-lock.json` elle düzenleme; `npm install <paket>` (argümanlı); `npm ci` depo ağacında (yalnız scratchpad
  kopyasında `--dry-run`; D-G116-12 kırmızı yolu `npm@10.9.9 install`dır); `git stash` / `checkout --` / `restore` /
  `reset` / `clean`; push / commit (Fable); e2e, `npx playwright install`, Docker / Supabase CLI komutları (Fable);
  yoruma ve test başlığına satır numarası; arayüz metni koda gömme; kural kapatarak lint yeşili; `teknik-mimari.md` §19'un
  tarihli satırlarını değiştirme (yalnız yeni satır).

## 7. Kapılar

**Her bağımlılık koşusunda (Sonnet raporu + Fable yeniden ölçümü):** `git --no-optional-locks status --porcelain` boş
(başlangıç) · `git diff -U0 apps/web/package.json` yalnız hedef satırlar · `git diff --numstat apps/web/package-lock.json`
eklenen ve silinen < 3 872 (dosya yarısı) · `npm ls <hedefler>` beklenen sürüm · `npm ls --depth=0` `ERR!` / `invalid` /
`extraneous` yok · CI npm paritesi (D-G116-12) · `npx tsc --noEmit` 0 · `npm run lint` 0 · tam `npx vitest run` (arka
planda) dosya ≥ 527, test ≥ 10 273, 0 başarısız, 0 yakalanmamış hata, süre önceki koşunun kapanış ölçümüyle kıyaslı ·
D-G116-1 (DSN'li) ≤ bütçe, değer ve fark raporda · `npm run check:headers` yeşil · `npm audit --json` özeti · satır-atıf
bekçisi 0 · commit tek, Türkçe gövde, trailer.

**Koşuya özgü (Fable):** her e2e'den önce yerel `.env` + `VITE_GOOGLE_GIRIS=1 npm run build` (e2e `webServer` yalnız
`preview` koşar, `dist/`i yeniden derlemez) ve aynı gün `db reset` → `test db` → e2e 74 / 36 spec (K1, K2, K4, K5, K6,
K7, K9, K10, K11); `ui:tara` 98 × 4 genişlik × 2 tema taşma 0 (K1, K2, K5, K7, K8, K10); pgTAP 149 / 7 197 (K11); klavye
turu (K7); iki temada toast görseli (K5); soğuk açılış sondası — kurucu / öğretmen / veli tam sayfa kaplaması 1 / 1 / 1
(K10; G113 1e yöntemi, Fable'ın scratchpad sondası); 10 ikon önce / sonra görüntüsü (K8); `npx playwright install
chromium` **K1 kartı bittikten SONRA, e2e'den önce** (Chromium 1248 ancak 1.64.1 kurulunca indirilebilir); K11 Docker ön
kontrolü + yığın geçişi (D-G116-17).

**Kapanış (Fable):** 13 commit + T-1 `dev`'de; tüm kapılar yeşil; `npm audit` yalnız uuid + exceljs; `npm outdated` yalnız
typescript (ve soğuma kuralı gereği bekletilenler listelenir); `docs/audit/116-bagimlilik-yukseltme.md`; teknik-mimari
§19 kapanış satırı; hafıza (`g116-bagimlilik-yukseltme`, `supabase-cli-default-acl-suruklenmesi`, `deno-yerel-kapi`,
`orkestrasyon-hiyerarsisi`); `.claude/araclar/zengin-tohum.sql` yorum pini (Fable); K-G116-5'e göre push.

**🔒 Yayın (ayrı sürüm kararı; bu plana girmez, kullanıcıya önceden yazılır):** deploy iş akışı yalnız `main`'de koşar;
ilk main deploy'unda GitHub → Actions → `deploy` koşusu → "npm run build" adımı günlüğünde "Successfully uploaded source
maps" · "check:bundle" adımı toplamı ≤ bütçe · "Supabase migrations + functions" adımında 26 fonksiyonun yeniden
paketlendiği (K5 sabitlemesi nedeniyle "No change found" yerine "Deploying Function") · "Netlify deploy" adımının pinli
sürümle tamamlandığı. Kırmızı yolu: kapılar `db push`tan önce koştuğundan bütçe / başlık kırmızısında hiçbir şey
yayımlanmaz; Netlify adımı düşerse DB + EF yeni, ön yüz eski kalır (bugün de aynı sıra) → Fable'ın hazır geri-alma
listesi K12 → K11 → K9 sırasıyla tek tek `git revert`. Sürümü ikiye bölme seçeneği (K0–K10 uygulama, K11–K12 altyapı)
yayın kararında sunulur. Sentry: ilk gerçek olayın JSON görünümünde `user.ip_address` yok, `sdk.settings.infer_ip =
never`, `request.url` sorgusuz / parçasız; Project Settings → Security & Privacy → "Prevent Storing of IP Addresses" açık.

## 8. Belge / hafıza / bekçi güncellemeleri

| Yer | Koşu | Ne |
|---|---|---|
| `.claude/workflows/fable-opus-sonnet.js`, `.claude/araclar/betik-sinama.js` (+ `gecmis-oynat.js` koşusu) | T-1 | `bagimlilikKosusu` bayrağı; eski betikte kırmızı yeni kontrol |
| `CLAUDE.md` Orkestrasyon (tek cümle) + `teknik-mimari.md` §13.2 + hafıza `orkestrasyon-hiyerarsisi` | T-1 | tek kartlı bağımlılık koşusu istisnası (K-G116-6 a) |
| `teknik-mimari.md` §10.4b + §19 | K0, K10 | CI kör noktası, canlı 259,04, D-G116-1 komutu, bütçe 260 → 290 (geçici) → kesin değer |
| `teknik-mimari.md` §12.1, §12.2 | K0, K11, K12 | build adımı env'i, deploy `check:bundle` / `check:headers`, `$SUPABASE_CLI` 2.122.0, `db push --linked`, Node 24, netlify pini |
| `teknik-mimari.md` §4.4 pin cümlesi | K11 | `supabase@2.122.0` |
| `teknik-mimari.md` §7.2h EF belirteci cümlesi | K5 | `@2.118.0` + bekçi adı |
| `teknik-mimari.md` §8.8 + §16 G97 maddesi + §19 | K9 | `sendDefaultPii` → `dataCollection`; v11; DSN'li parça boyutu yeniden ölçüm (§19 tarihli satırlar değişmez) |
| `CLAUDE.md` "Yerel Supabase komutları sürüme pinli" satırı | K11 | `npx -y supabase@2.122.0` (K-G116-12) |
| `.github/workflows/saas-ci.yml` · `saas-e2e.yml` · `saas-deploy.yml` | K0, K11, K12 | env, pin, `--linked`, `node-version`, netlify |
| `apps/web/scripts/check-security-headers.mjs` | K2 | iki bayat atıf |
| `apps/web/scripts/buton-tarama.mjs`, `supabase/perf/g60_audit_kapsam_olcum.sql`, `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` | K11 | yorumdaki CLI pini |
| `apps/web/e2e/global-setup.ts` (4 satır), `e2e/kura-kabul.spec.ts` (1) | K11 | CLI sürüm iletileri |
| `.gitignore` | K3 | `.vitest/` |
| Yeni bekçiler | K3, K5, K7 | jest-dom tip köprüsü (dosya), EF supabase-js parite testi, Radix tek-kopya testi, sonner izolasyon testi |
| Hafıza (`supabase-cli-default-acl-suruklenmesi`, `deno-yerel-kapi`, yeni `g116-bagimlilik-yukseltme`) + `.claude/araclar/zengin-tohum.sql` yorumu | kapanış | pin ve dersler |

## 9. Açık sorular ve ek araştırma yanıtları (iki Sonnet, kaynaklı; `2026-10-27-g116-arastirma/ek-a.md`, `ek-b.md`)

Kesinlik etiketi Sonnet'in kendi etiketidir (kesin / olası / bulunamadı); "olası" yanıtlar koşu içinde ölçülür.

1. Vitest 5.0.5 + jest-dom 7.0.1 ile tsc yamasız kırmızı, yamayla yeşil mi? — **olası**: jest-dom #738 (1 203 TS2339,
   `skipLibCheck` TS2428'i gizler), üç bağımsız depo yamayla 0 hata; bizde 263 dosya / 4 893 `toBeInTheDocument`. →
   **K3 ÖLÇÜMÜ (2026-10-27): köprüsüz tsc 0 hata** — Vitest 5.0.5 + jest-dom 7.0.1 + TypeScript 6.0.3, npm düz düzen,
   `tests/setup.ts` `/vitest` girişi; sahte yeşil değil (529 dosyalık program; uydurma matcher TS2339 verdi). Olası
   mekanizma: jest-dom'un `Assertion<T>` parametresi Vitest'in ikinci parametresiyle aynı adlı. Fable kararı: savunmacı
   köprü dosyası YAZILMADI (YAGNI); jest-dom #738 kapanınca konu kapanır. K-G116-4 (a)'nın "tip köprüsü" kısmı gerekmedi.
2. Tüm yükseltmeler sonrası gerçek `check:bundle`? — **olası** yerel ≈ 274 KiB (aralık 271–278; 260'ın aşılması için
   simülasyonun ≥ %64'ünün yanlış olması gerekir; belirsizlik zod alt kümesi +5…+9 ve Rolldown 1.1.5 ↔ 1.2.15); canlı
   ≈ 281 (inşaatçı). → her koşuda ölçülür, K10'da kesinleşir.
3. Yerel npm 11.16 kilidi CI npm'iyle `ci --dry-run`dan geçiyor mu? — **olası** geçer: CI npm'i tam **10.9.9** (Node 22.23.3
   ve 22.23.4'te aynı); npm/cli #10043 / #9846 iç içe düzenden değil, kayıt defterinden çözülemeyen opsiyonel düğümün
   kilitten atılmasından doğuyor; hedeflerin 84 opsiyonel bağımlılığının hepsi npmjs'te çözülüyor; npm 10.9.9 `ci`
   kilit doğrulamasını dry-run'dan ÖNCE yapar → `npx -y npm@10.9.9 ci --dry-run --ignore-scripts` geçerli kapı. → K2.
4. CLI 2.122.0 `start` bu Windows 11 makinesinde çalışıyor mu (#7344)? — **olası** çalışır: `~/.supabase/profile`
   yokluğu zararsız (varsayılan profil); #7344'ün mekanizması Docker 29.9.x'te `docker container inspect`in olmayan
   kapsayıcıya çıkış 0 + boş durum vermesi; bu makinede Docker 29.8.1 çıkış 1 + "No such container" ÖLÇÜLDÜ. Docker
   Desktop güncellenirse risk doğabilir → K11 ön kontrolü (Fable).
5. pgTAP 149 / 7 197 ve e2e 74 / 36 yeni imajlarla geçiyor mu? — **bulunamadı** (statik inceleme çatışma bulmadı:
   Realtime `realtime.authorize` probe satırı bizim `platform-duyuru` politikasıyla aynı sonucu verir; Storage `0073`
   yalnız TRUNCATE / REFERENCES / TRIGGER geri alır, depoda `storage.*` üzerinde bunlar 0; pgTAP 95 yalnız
   `pg_default_acl(postgres, public)` ölçer). → K11.
6. Mevcut `SENTRY_AUTH_TOKEN` yeni `sentry` CLI SDK'sıyla AB bölgesine `SENTRY_URL`siz yükleyebiliyor mu? — **olası**
   evet: bundler-plugins 11.9.0 `url = SENTRY_URL ?? https://sentry.io`; CLI 0.45.0 `resolveOrgRegion` ile
   `links.regionUrl` (de.sentry.io) keşfeder; eski CLI zaten `SENTRY_URL`siz AB'ye yüklüyor (deploy 40458547777). → 🔒
   ilk main deploy'u (K-G116-10).
7. CLI 2.123.0'da `auto_expose_new_tables` varsayılanı değişiyor mu? — **olası** hayır: 2.123.0-beta.3 ve 3.0.0-next.25'te
   `getOrElse(…, () => true)` aynı; bakımcı (2026-10-27) "cloud default hasn't changed yet". Not: `supabase/config.toml`
   içindeki "When unset … NOT auto-exposed" yorumu eski Go şablonundandır, kodla çelişir (kapsam dışı bulgu §10). → K11
   koşu anında teyit.
8. RHF 7.92.0 ne zaman? — **olası** 2026-10-30 … 11-08 penceresi (manuel yayın, medyan aralık 8,2 gün); #13945 25
   Ekim'de master'da. `components/ui/form-field.tsx` `FormField` `Controller` kullanır (328 kullanım / 58 dosya) → K6
   suite süresi kapısı anlamlı. → K6 koşu anında `npm view`.
9. jsdom 30.1.x odak modeli + user-event 14.6.x 44 `toHaveFocus` testini değiştiriyor mu? — **olası** hayır: jsdom
   30.1.0–30.1.2 odak adımlarını HTML "focusing steps"e göre yeniden yazdı (display:none atası, disabled kontrol, blur
   dinleyicisi); testler `app.css` yüklemiyor, gizli kapta odak bekleyen test yok; K-G113-20 yaması `activeElement ===
   body` koşuluna dayanır (iki sürümde de body); user-event tek odak değişikliği 14.6.5 (keydown'da taşınan odaktan Tab).
   → K1 (user-event) ve K3 (jsdom, suite B) tam suite.
10. Vitest 5 `clearMocks: true` herhangi bir testi kırıyor mu? — **olası** hayır: `beforeAll` yalnız 2 dosyada (TZ);
    326 mock kullanan dosyanın 61'i test başına temizlemiyor ama statik taramada "yalnız-iddia" testi 0. Ucuz ön kontrol:
    kurulu Vitest 4.x ile `npx vitest run --clearMocks` → K3 Step 1.
11. React 19.3 paralel transition'lar soğuk açılış kaplamasını değiştiriyor mu? — **olası** hayır: değişiklik yalnız
    FARKLI state kuyruklarındaki transition'ları ayırır; uygulamada `startTransition` / `useTransition` /
    `useDeferredValue` yok, tek transition kaynağı RR `RouterProvider`'ın tek `useState` kuyruğu. → K10 sondası (RR 8.5
    ile birlikte).
12. Radix Dialog 1.3.1 kapanınca `body` `pointer-events` geri geliyor mu? — **olası** evet (standart akışlar):
    dismissable-layer 1.2.1 kodu kurulu 1.1.19 ile aynı; Radix'in kendi testi "should restore body pointer-events after
    closing"; bilinen sızıntı nedeni yalnız modül kopyası çoğalması (#4189) → tek-kopya bekçisi (D-G116-9) asıl güvence.
    Ayrı: #4093 (prod'da ilk karede içerik tıklanamaz) 1.3.1'de de var, bize yeni değil. → K7 overlay testi + klavye turu.
13. Canlıdaki EF'ler hangi supabase-js sürümüyle paketli? — **olası** 26 / 26 fonksiyon 2.118.0: deploy 40458547777'de 24
    fonksiyon "No change found" (özet eşleşmesi = bugünkü çözümle baytça özdeş), 15 Ekim deploy'u (2.118.0'dan 3 saat sonra)
    26 / 26'yı yeniden paketlemişti. Sabitleme (K-G116-12 a) canlı davranışı DEĞİŞTİRMEZ. 🔒 kesin teyit: Logs Explorer
    `x_client_info` "supabase-js/2.118.0".
14. lucide 1.62.0 `exports` haritası Vitest node projesinde davranış değiştiriyor mu? — **kesin** hayır: Vitest
    `mainFields=[]` + "module" koşulsuz → `node` koşulu aynı `dist/cjs/lucide-react.js`; node projesinde lucide'e ulaşan 9
    test yalnız `toBeDefined` / benzersizlik iddiası taşır.

## 10. Kapsam dışı bulgular (kullanıcıya; bu işte düzeltilmez)

- Satır-atıf bekçisi `apps/web/scripts/*.mjs`, `vite.config.ts`, `eslint.config.js`'i taramıyor (kapsam boşluğu; G107
  devamı olarak ayrı iş).
- `teknik-mimari.md` §10.4 "client ve Edge Function aynı şemayı kullanır" cümlesi gerçekle çelişiyor (EF'lerde zod yok).
- Sentry `beforeBreadcrumb` / `beforeSend` console ve DOM breadcrumb'larını ve `request.headers` alanını süzmüyor
  (v11 `dataCollection` `httpHeaders` kapalı listesi başlık tarafını kapatır; console / DOM ayrı değerlendirme).
- `useForm` kullanan 60 dosyadan 24'ünün doğrudan testi bulunamadı (kaba eşleştirme); form katmanında tsc + e2e dışında
  kapı yok.
- `@tanstack/react-query` `fetchQuery` 2 çağrıda deprecate.
- Bayat yorumlar: `arac-cubugu.tsx` "Radix uyarısı", `e2e/gelir-gider.spec.ts` "sonner 2.0.7".
- `supabase/config.toml` içindeki `auto_expose_new_tables` yorumu ("When unset … NOT auto-exposed") eski Go
  şablonundandır; CLI kodu ayarsızken `true` davranır (G40'ın nedeni). Yorum yanıltıcı; ayrı belge düzeltmesi.
- CI `saas-e2e.yml` yalnız `workflow_dispatch`; `saas-ci` dev push'unda otomatik tetikler, ikinci tetikleme ilkini iptal
  eder (bilinen).
- **Fable bulgusu (kendi aracı):** araştırma iş akışının şemalı özeti A grubunda yer tutucu değerlerle (`gerekce: "x"`)
  döndü ve betik bunu yakalamadı; araştırma şemalarına asgari uzunluk / yer tutucu reddi eklenmeli (kapanış raporuna).

## 11. İnşaatçı kontrolü (wf_ea0f6043-f80, 2026-10-27 — işlendi)

| Kaynak | Bulgu | Sınıf | Nasıl işlendi |
|---|---|---|---|
| Opus Ö1 | Canlı paket 259,04 KB (Sentry enjeksiyonu + env); bütçe payı 0,96 KB; (c) seçeneği imkânsız; kesin bütçe formülü yayın payını saymıyor | **kullanıcının** | K-G116-1 yeniden yazıldı (290 geçici, formül + 6 KB yayın payı, (c) kaldırıldı); D-G116-1 (DSN'li bağlayıcı), D-G116-2, D-G116-3; §0 ve K0 metinleri |
| Opus Ö2 | Betik ve CLAUDE.md tek kart / `npm run build` istisnasını taşımıyor | **kullanıcının** | K-G116-6 (a) artık T-1'i (betik bayrağı + çevrimdışı sınama + CLAUDE.md / §13.2 / hafıza tek cümle) kapsıyor; D-G116-15 |
| Opus Ö3 | Deploy iş akışı dev push'ta koşmaz; K0 / K11 / K12 ilk kez canlıda | küçük + 🔒 | §2.3 madde 6; D-G116-6 bayrak teyidi; §7 🔒 yayın bölümü (kırmızı yolu, geri-alma listesi, sürüm bölme seçeneği); `db push --dry-run --linked` 🔒 |
| Opus Ö4 | CI npm paritesi kırmızıysa yol yok | küçük | D-G116-12 kırmızı yolu (`npx -y npm@10.9.9 install`) |
| Opus notları 1–10 | EF sayımı, e2e `dist/` derlemesi, Playwright sırası, otomatik `saas-e2e` tetiği, lisans, `vite.config.ts` tsc dışı, kart dışı uyarlama | küçük | D-G116-8, §7 (build + sıra), §4 (otomatik tetik), K-G116-10 metni, D-G116-11, D-G116-16 |
| Sonnet-A #2 #5 #6 #8 #13 #19 + ek bulgular | 31 içe aktarma; Toaster 130; `tests/ui/overlay.test.tsx`; js-yaml yok; teknik-mimari §4.4 + yorum pinleri; Tabs ölçüm yöntemi; `as const` tip hatası; Radix bekçisi bugün yeşil; `toast.dismiss()` kimliksiz yetersiz | yanıtlandı | spec §2.1 / §6 / §8 ve plan Tabanlar / kartlar düzeltildi; D-G116-5, D-G116-9, D-G116-13 |
| Sonnet-B eksikler 1–21 | betik uzlaştırması, olay düzeyi `infer_ip`, `db push --linked`, `status -o env`, §16 G97, §4.4, iki suite, vitest açılış süresi, deploy geri-alma, push 1 CI kanıtı, geri dönüş mekanizması, koşu başı taban, FSL lisansı, arka plan vitest, koşullu kalemler, push kırmızı yolu, araştırma şeması, küçük kapılar, hafıza / bundler-plugins / 11.8, Node 26, zod integrity | yanıtlandı | T-1; T9; T11; D-G116-4; T9 Step 7; §7 🔒; §4; D-G116-14; BKP 2; K-G116-10; D-G116-19; plan koşullu kalemler; §4; §10; T1 / T2 / T5 / T9; §5 + §7; §5; T4 |
| Sonnet-B çelişkiler 1–14 | overlay yolu; T6 / T8 yolları; 31 / 33; regex; Playwright sırası; `saas-e2e` elle tetik; T7 kırmızı-önce; T9 gerekçe; §6 ↔ Files; K-G116-13 (b); sayılar; soğuma tanımı; seçenek harfleri; K11 sahiplik | yanıtlandı | plan kartları; K-G116-2 tanımı; §6; D-G116-17; kullanıcıya yalnız spec tablosu sunulur |
| Sonnet-B CLAUDE.md 1–7 | betik / kural uzlaştırması; Edit istisnasının kapsamı; kart dışı uyarlama; tek onay üç push; geçişli paket bilgisi; frontend-design; iletişim | yanıtlandı | T-1; D-G116-19; D-G116-16; K-G116-5 metni; K-G116-10 metni; D-G116-18; §1.1 terim notu + §7 🔒 komutlu adımlar |

## 12. Kaynaklar

- Araştırma kayıtları: `docs/superpowers/specs/2026-10-27-g116-arastirma/opus-sentez.md` (§10 kaynak listesi: TS 7.0
  duyurusu, typescript-eslint #10940 / #12803, Vitest göç kılavuzu + #11682 / #11379 / #11618, jest-dom #738 / #742,
  Sentry 11.9.0 MIGRATION.md, GHSA kayıtları, Radix CHANGELOG'ları + #4189 / #4224, lucide tarball karşılaştırması,
  Supabase CLI Dockerfile v2.116.0 ↔ v2.122.0, Playwright 1.64.1 sürüm notları, runner-images Ubuntu 26.04, npm/cli
  #10043 / #9846 / #10115, CI koşusu 40455774796, deploy koşusu 40458547777), sekiz grup notu, `ek-a.md`, `ek-b.md`.
- İnşaatçı kontrolü kayıtları: `wf_ea0f6043-f80` (journal; canlı paket ölçümü scratchpad `canli-paket-indirme/`).
- Depo: `apps/web/package.json`, `.github/workflows/*.yml`, `apps/web/vite.config.ts`, `apps/web/src/lib/sentry.ts`,
  `apps/web/scripts/check-bundle-budget.mjs`, `.claude/workflows/fable-opus-sonnet.js`, `teknik-mimari.md` §4.4 / §8.8 /
  §10.4b / §12 / §13.2 / §16, CLAUDE.md Orkestrasyon.
- Önceki dersler: G40 (CLI 2.114 → 2.116 default-ACL sürüklenmesi, 28 pgTAP dosyası), G108-E2 (CI 45 dk tavanı), G113
  (K-G113-20 odak dönüşü yaması; `tests/ui/overlay.test.tsx` 36 test; e2e öncesi bayraklı build), G110 (`git checkout --`
  autocrlf dersi).
