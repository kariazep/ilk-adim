# Y8-7 — CI masaüstüne, Docker'dan ayrılma

> **DURUM:** ONAYLI 2026-12-21 (kullanıcı: "Onaylıyorum" — K-Y8-29 = (a), K-Y8-30 = (a); silme listesi ve plandan beş sapma dahil).
> **KAPANDI 2026-12-21** (kullanıcı: "Evet, commit at" — tek yerel commit `e0b4c5c2`). Ara push ve `ci` koşusunun okunması
> (lider adımı 8) ayrı onayla; sonucu "Koşu kaydı"na eklenir.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.

**Goal:** GitHub'a her gönderimde masaüstü programının testleri de kendiliğinden koşar (bugün yalnız arayüz ve veritabanı testleri
koşuyor). Veritabanı testleri programın kendi PostgreSQL'inde koşar; Docker ve Supabase komut satırı aracı projeden çıkar. Web
döneminden kalan yayına alma iş akışı silinir.

**Architecture:** Tek iş akışı dosyası (`saas-ci.yml`, adı `ci`) iki işe ayrılır: `web` (Ubuntu; ucuz) ve `masaustu` (Windows).
Masaüstü işi adımları ucuzdan pahalıya sıralar: tür denetimi → lint → birim testleri → gömülü pgTAP → duman → pencere testleri;
erken düşen adım sonrakilerin dakikasını harcatmaz. pgTAP uzantısının iki dosyası depoya girer ve küçük bir araçla PostgreSQL
klasörüne kopyalanır; Docker kapsayıcısından kopyalayan araç ve Docker'a bağlı öbür üç araç silinir. İş akışının kuralları bir
bekçi testiyle kilitlenir.

**Tech Stack:** GitHub Actions (`ubuntu-latest`, `windows-2025`), Node 24, vitest, Playwright `_electron`, gömülü PostgreSQL 17.12,
pgTAP 1.3.3. Yeni npm paketi YOK. Yeni GitHub gizli değeri YOK.

**Spec:** aşama planı `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-7 satırı, K-Y8-3 (a), K-Y8-5 (a),
K-Y8-17, "Paket onayları" pgTAP satırı, silme listesi, "Y8 kapanışı" paragrafı) · tasarım
`docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` K-YW-52 · `teknik-mimari.md` §12, §21.

## Kanıt (lider okuması ve ölçümü, 2026-12-21, HEAD `2d1a5057`, çalışma ağacı temiz)

| Olgu | Değer | Kanıt |
|---|---|---|
| Bugünkü CI | tek iş, Ubuntu: web lint, tür denetimi, `deno check`, vitest, build, sonra `supabase start` + `supabase test db` (Docker). Son üç koşu yeşil, 15 – 20 dakika | `.github/workflows/saas-ci.yml`; `gh run list --workflow ci` (49888851116, 48865522698, 48045437609) |
| Masaüstü testleri CI'da | YOK | aynı dosya |
| `saas-deploy.yml` | GitHub'da elle devre dışı; içinde `VITE_*` değişkenleri, Netlify ve Supabase adımları | `gh workflow list --all`; dosyanın kendisi |
| GitHub gizli değeri / değişkeni | 0 / 0 | `gh secret list`, `gh variable list` |
| `VITE_` kalıntısı | ürün kodunda 0; yalnız `saas-deploy.yml` ve bekçi testlerinin örnek dizgileri | `grep -rn "VITE_" apps packages supabase .github` |
| Docker'a bağlı masaüstü araçları | `arac/parite.ts` (415 satır), `arac/docker.ts` (46), `arac/pgtap-al.ts` (93), `arac/taklit-uret.ts` (308); testleri `tests/parite.test.ts`, `tests/taklit-uret.test.ts` | dosyaların başlık yorumları; `import … from './docker.ts'` yalnız bu üç araçta |
| Docker istemeyenler | `arac/pgtap-kos.ts`, `arac/yedek-parite.ts` | ithal listeleri (`docker.ts` yok) |
| Silinecek araçlara kalan atıf | üç yorum satırı: `arac/pgtap-kos.ts`, `arac/paket-kurallari.ts`, `src/cekirdek/taklit.ts`; `taklit/03-auth-storage.sql` baş yorumu; `apps/desktop/README.md` "Araçlar" tablosu | `grep -rn "taklit-uret\|pgtap-al\|parite\.ts\|docker\.ts" apps/desktop` |
| pgTAP dosyaları bugün | Docker kapsayıcısından `.bin/pgtap/` altına 18 dosya kopyalanıyor. Kurulum için gereken iki dosya: `pgtap--1.3.3.sql` (368 368 bayt, 11 431 satır) ve `pgtap.control` (142 bayt) | `ls apps/desktop/.bin/pgtap`; `pgtap.control` `default_version = '1.3.3'` |
| İki dosyanın özeti (satır sonu LF'ye çevrilmiş içerik, SHA-256) | `pgtap--1.3.3.sql` `39271af1e7720279d92d311979f0c2080bc33bb7f0eb9c5d087dc04df180f772` · `pgtap.control` `5f48bd23600a9a57bc90fb701b99265643aab1a2247ad4c888d05cc049efd681` | `tr -d '\r' < dosya \| sha256sum` |
| pgTAP lisansı | kopyalarda telif ve izin paragraflarının bulunmasını ister; SQL dosyası yalnız "revised FreeBSD license" der, metni taşımaz | pgTAP deposu `v1.3.3` etiketi `README.md` "Copyright and License" |
| pgTAP paketten dışlanıyor | `share/extension/pgtap*` `pgtap` grubunda, silinen gruplar arasında | `arac/paket-kurallari.ts` `PG_SILINEN_GRUPLAR`; `tests/paket-kurallari.test.ts` |
| Test tabanı | masaüstü vitest 104 dosya; e2e 30 dosya, 201 test (yerelde 41,5 dk); gömülü pgTAP 116 dosya / 4 957 iddia; migration 293 | `ls`; Y8-5 ve Y8-6 kartları "Koşu kaydı" |
| `supabase/config.toml` çağıranı | ürün kodunda yok. Beş bekçi testi dosyayı tarama kapsamında tutuyor (`abonelik-kalinti`, `bulut`, `platform-kimlik-kalinti`, `rol-kalinti`, `satir-atif`); iki sunucu programının yorumu adını anıyor (`manage-fees`, `manage-lottery`) | `grep -rln "config\.toml" apps supabase packages .github .claude` |
| Bekçi tabanları | `.github/workflows` tabanı `abonelik-kalinti` ve `bulut` bekçilerinde 2; `saas-deploy.yml` silinince 1 dosya kalır. `bulut` ve `platform-kimlik-kalinti` bekçilerinde `saas-deploy.yml` ve `config.toml` için izin girdileri var | `apps/web/tests/*bekcisi*.test.ts` `KAPSAMLAR` |
| Küme yerel ayarı | `initdb --locale-provider=icu --icu-locale=en-US`, `timezone = 'UTC'` — koşucunun dil ve saat ayarına bağlı değil | `src/cekirdek/surec/postgres.ts` |
| İkililerin kaynağı | `npm run indir` iki arşivi GitHub'dan indirir (47,1 MB + 14,4 MB), SHA-256 ile doğrular; Electron ikilisini paketin kendi betiğiyle `.bin/electron-onbellek` önbelleğinden kurar | `arac/indir.ts`, `arac/surumler.json` |
| Nöbetçi programı | Windows'un kendi C# derleyicisiyle derlenir (.NET Framework 4); ek araç istemez | `arac/nobetci-derle.ts` |
| Pencere testi yapılandırması | tek işçi, 120 sn sınır, yeniden deneme yok, çıktı `.bin/e2e-cikti` | `apps/desktop/playwright.config.ts` |
| Kesin düşen test | `tests/arka-uc.test.ts` "YY-6, YG-7": `a.durdur()` toplam süresi < 3 000 ms bekleniyor; ölçülen 3,3 – 5,2 sn; yedi tam koşunun dördünde düştü. İddia, yedeğin bırakılma süresini değil arka ucun TAMAMININ (PostgREST, PostgreSQL, nöbetçi) duruş süresini ölçüyor | Y8-6 kartı "Koşu kaydı"; testin gövdesi |
| Bilinen seyrek düşmeler (e2e) | `surucu-y7.spec.ts` K-11 `kucuk-pencere-yok`; `kilit-yonetici`. Sıklıkları ölçülmedi | Y8-6 kartı devir listesi |
| Lider araçlarının Docker bağımlılığı | `.claude/araclar/pgtap-dosya-kos.js` (Docker'da tek dosya pgTAP), `katalog-dok.mjs` (Docker'dan işlev gövdesi dökümü); `buyuk-tohum.sql` ve `zengin-tohum.sql` başlık yorumlarında Docker komutu | dosyaların başlıkları |
| Belgelerde Docker | kök `README.md` "Gereksinimler" ve "CI / Yayına alma" paragrafları; `apps/desktop/README.md` "Araçlar"; `teknik-mimari.md` §12.1 – §12.4 web dönemini anlatıyor | `grep -n -i "docker\|saas-deploy"` |
| Docker şu an | kapalı | `docker ps` → bağlanamadı |
| Eylem sürümleri (bugün en yeni) | `actions/checkout` v7.0.1, `actions/setup-node` v7.2.0, `actions/cache` v6.1.0, `actions/upload-artifact` v7.0.2, `denoland/setup-deno` v2.0.5 | `gh api repos/<eylem>/releases/latest` |
| Actions bedeli | Ubuntu 0,006 $/dk, Windows 0,010 $/dk; ayda 12 $ karşılığı ücretsiz | aşama planı "Ölçülen olgular" |

**Çıkarımlar.** (1) Düşen "YY-6, YG-7" testi düzeltilmeden CI yeşil olamaz; düzeltme bu koşuya girmelidir (K-Y8-29). (2) Hedef
bedel 1,20 $: web işi yaklaşık 15 dakika (0,09 $) tutarsa masaüstü işine en çok 111 dakika kalır. Yerelde pencere testleri tek
başına 41,5 dakika; koşucunun hızı bilinmiyor, bedel ancak ilk koşuda ölçülür. (3) pgTAP'in iddia sayısı test dosyalarındaki
`plan(N)` satırlarından hesaplanamıyor (toplam 4 998 çıkıyor, koşan 4 957); bekçi yalnız dosya sayısını kilitleyebilir.

## Kullanıcı kararları (onayda yanıtlanır)

- **K-Y8-29 — Düşen test bu koşuda düzeltilsin mi?** Aşama planında Y8-7 iki paketti; bu, üçüncü bir paket ekler.
  (a) **Evet, P3 olarak düzeltilir** (yalnız `tests/arka-uc.test.ts`): önce neyin kaç saniye sürdüğü ölçülür. Yedek 1,5 saniyeden
  kısa sürede bırakılıyorsa test, bırakılma süresini ölçecek biçimde düzeltilir; ürün kodu değişmez. Bırakılma kendisi uzunsa işçi
  durur ve ürün tarafı ayrıca sorulur. (b) Hayır: test CI'da atlanır — Y8-3'te yazılmış bir güvence ölçülmeden kalır.
- **K-Y8-30 — CI'da düşen pencere testi bir kez yeniden denensin mi?** Tam koşu yaklaşık 1 $ tutuyor ve iki testin ara sıra düştüğü
  biliniyor. (a) **Evet, yalnız CI'da ve bir kez:** ikinci denemede geçen test raporda "flaky" (kararsız) diye sayılır, sayı koşu
  kaydına yazılır ve devir listesine girer; ikinci denemede de düşen test koşuyu kırmızı yapar. Yerelde yeniden deneme YOKTUR.
  (b) Hayır: tek kararsız test bütün koşuyu kırmızıya çevirir ve yeniden koşmak 1 $ daha tutar.

## Plandan sapmalar (onayla birlikte kabul edilir)

1. **Üçüncü paket (P3)** — K-Y8-29 (a) ise.
2. **İş akışı dosyasının adı değişmez** (`saas-ci.yml`; iş akışının adı zaten `ci`). Yeniden adlandırma GitHub'da ikinci bir `ci`
   kaydı açar (`main`'de eski dosya teslime dek durur) ve beş bekçi beklentisini değiştirir; kazancı yok.
3. **pgTAP için üç dosya** depoya girer (planda "iki metin dosyası"): üçüncüsü pgTAP'in telif ve izin metnidir (lisansı ister).
4. **Eylemlerin tam commit özetiyle sabitlenmesi Y8-8'e kalır** (güvenlik girdisi 4 onu yayım hattı için ister); bu koşuda bugünkü
   gibi ana sürüm etiketleri kullanılır. Y8-8 `saas-ci.yml`i de sabitler.
5. **`arac/yedek-parite.ts` silinmez:** adı "parite" taşır ama Docker istemez; yedeğin birebir geri geldiğini ölçen kalıcı araçtır.

## Silme listesi (kart onayı = silme onayı)

| Dosya | Kim siler | Neden |
|---|---|---|
| `.github/workflows/saas-deploy.yml` | P1 | web dönemi yayına alma akışı; devre dışı |
| `supabase/config.toml` | P1 | yalnız Supabase komut satırı aracı okur |
| `apps/desktop/arac/parite.ts`, `apps/desktop/tests/parite.test.ts` | P2 | Docker ile karşılaştırma; son koşusu lider adımı 1'de kayda geçer |
| `apps/desktop/arac/taklit-uret.ts`, `apps/desktop/tests/taklit-uret.test.ts` | P2 | `taklit/03-auth-storage.sql` elle bakılan kaynak olur |
| `apps/desktop/arac/pgtap-al.ts`, `apps/desktop/arac/docker.ts` | P2 | yerini `arac/pgtap-kur.ts` alır |
| `.claude/araclar/pgtap-dosya-kos.js` | lider | yerini `node arac/pgtap-kos.ts --dosya <ad>` alır (her koşu kendi kümesini kurar; işçiler çakışmaz) |

SİLİNMEYENLER: `supabase/functions`, `supabase/migrations`, `supabase/tests`, `supabase/seed.sql`, `supabase/.gitignore`,
`supabase/perf/`, `apps/desktop/taklit/` klasörünün tamamı, `arac/pgtap-kos.ts`, `arac/yedek-parite.ts`.

## Lider kararları (itiraz yoksa bağlayıcı)

- **L1 — İki iş, sıralı adımlar.** `web` işi Ubuntu'da, `masaustu` işi Windows'ta koşar; birbirini beklemez. Masaüstü işi web
  arayüzünü kendisi derler (pencere testleri `apps/web/dist` okur); işler arası dosya taşıma yazılmaz.
- **L2 — Koşucu etiketi `windows-2025`** (`windows-latest` değil): etiket sessizce yeni sürüme kaymaz.
- **L3 — Koşucu okul bilgisayarına benzetilir:** saat dilimi "Turkey Standard Time", ekran 1920 × 1080. Bu adım işin başındadır;
  düşerse bir dakikalık bedelle görülür.
- **L4 — pgTAP adımındaki beklenen sayılar iş akışı dosyasına yazılır** (116 / 4 957). Test eklenince sayı elle güncellenir; dosya
  sayısını bekçi denetler (bayat sayı yerelde kırmızı olur), iddia sayısını koşunun kendisi denetler.
- **L5 — İndirilen arşivler önbelleğe alınır** (`actions/cache`): anahtar `arac/surumler.json` ile `apps/desktop/package-lock.json`
  özetidir; arşivler her koşuda yine SHA-256 ile doğrulanır.
- **L6 — Başarısız pencere testinin çıktısı** (`.bin/e2e-cikti`) 7 gün saklanır; depo kapalı olduğu için yalnız hesap sahibi görür.
  Testler uydurma veriyle koşar.
- **L7 — `ui:tara`, `ui:dugme`, paketleme ve sanal makine turu CI'da koşmaz** (aşama planının listesi: tür denetimi, lint, vitest,
  gömülü pgTAP, e2e, duman). Paketleme Y8-8'in işidir.
- **L8 — CI kırmızı çıkarsa deneme-yanılma yapılmaz:** lider günlüğü okur, nedeni kanıtıyla kullanıcıya getirir; düzeltme ayrı
  onayla işçiye gider. Bu kart için en çok 3 CI koşusu öngörülür (yaklaşık 3 $); dördüncüsü kullanıcıya sorulur.
- **L9 — Bedel sınırı (K-Y8-17):** ilk yeşil koşunun süresi karta yazılır; bedel 1,20 $'ı aşarsa lider pencere testlerinin
  dosya başına sürelerini çıkarır ve "hangileri CI'da koşsun" sorusunu getirir. Bu koşuda test çıkarılmaz.
- **L10 — `teknik-mimari.md`de yalnız §12 ve §21 güncellenir.** Öbür bölümlerdeki Docker / Supabase komut satırı anlatımları web
  dönemi metnidir; tam yeniden yazım Y10'dadır (K-YW-49).
- **L11 — Docker Desktop'ın bilgisayardan kaldırılması kullanıcıya bırakılır;** bu koşu yalnız projenin ona olan ihtiyacını bitirir.

## Metinler

### M1 — `apps/desktop/tests/pgtap/LISANS.txt` (birebir; pgTAP deposu `v1.3.3` `README.md` "Copyright and License")

```
pgTAP 1.3.3 — https://pgtap.org/

Copyright (c) 2008-2023 David E. Wheeler. Some rights reserved.

Permission to use, copy, modify, and distribute this software and its
documentation for any purpose, without fee, and without a written agreement is
hereby granted, provided that the above copyright notice and this paragraph
and the following two paragraphs appear in all copies.

IN NO EVENT SHALL DAVID E. WHEELER BE LIABLE TO ANY PARTY FOR DIRECT,
INDIRECT, SPECIAL, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, INCLUDING LOST
PROFITS, ARISING OUT OF THE USE OF THIS SOFTWARE AND ITS DOCUMENTATION, EVEN
IF DAVID E. WHEELER HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

DAVID E. WHEELER SPECIFICALLY DISCLAIMS ANY WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A
PARTICULAR PURPOSE. THE SOFTWARE PROVIDED HEREUNDER IS ON AN "AS IS" BASIS,
AND DAVID E. WHEELER HAS NO OBLIGATIONS TO PROVIDE MAINTENANCE, SUPPORT,
UPDATES, ENHANCEMENTS, OR MODIFICATIONS.
```

İlk satır bizim eklediğimiz kaynak satırıdır; gerisi birebirdir.

## Arayüzler (önceden sabit; paketler bunlara göre yazar)

### A1 — İş akışı (P1 yazar; P2 belgede anlatır)

Dosya `.github/workflows/saas-ci.yml`; `name: ci`. `on`, `permissions: contents: read` ve `concurrency` blokları bugünkü gibi kalır.

**İş `web`** — `runs-on: ubuntu-latest`, `timeout-minutes: 30`, çalışma dizini `apps/web`, `env.DENO_VERSION: '2.9.6'`. Adımlar
(bugünkü dosyadan, sırayla): `actions/checkout@v7` · `actions/setup-node@v7` (Node 24, npm önbelleği, `apps/web/package-lock.json`) ·
`npm ci` · `npm run lint` · `npm run typecheck` · `denoland/setup-deno@v2` · `deno check */index.ts` (`supabase/functions` içinde) ·
`npm run test` (JSON raporuyla) · raporun yalnız başarısızlıkta yüklenmesi · `npm run build`. **Supabase adımı ve `SUPABASE_CLI`
değişkeni kalkar.**

**İş `masaustu`** — `runs-on: windows-2025`, `timeout-minutes: 150`, kabuk `pwsh`. Adımlar ve adları (sıra bağlayıcı):

| # | Adım adı | Dizin | Komut |
|---|---|---|---|
| 1 | — | kök | `actions/checkout@v7` |
| 2 | — | kök | `actions/setup-node@v7`: Node 24, `cache: npm`, `cache-dependency-path` iki kilit dosyası (`apps/web/package-lock.json`, `apps/desktop/package-lock.json`) |
| 3 | `Saat dilimi ve ekran` | kök | `tzutil /s "Turkey Standard Time"` · `Set-DisplayResolution -Width 1920 -Height 1080 -Force` |
| 4 | `Arayüz derlemesi` | `apps/web` | `npm ci` · `npm run build` |
| 5 | `Masaüstü bağımlılıkları` | `apps/desktop` | `npm ci` |
| 6 | `İkili önbelleği` | kök | `actions/cache@v6`: yollar `apps/desktop/.bin/indirme`, `apps/desktop/.bin/electron-onbellek`; anahtar `ikili-${{ runner.os }}-${{ hashFiles('apps/desktop/arac/surumler.json', 'apps/desktop/package-lock.json') }}` |
| 7 | `İkililer` | `apps/desktop` | `npm run indir` · `npm run nobetci-derle` · `npm run pgtap-kur` |
| 8 | `Tür denetimi` | `apps/desktop` | `npm run typecheck` |
| 9 | `Lint` | `apps/desktop` | `npm run lint` |
| 10 | `Birim testleri` | `apps/desktop` | `npx vitest run` |
| 11 | `Gömülü pgTAP` | `apps/desktop` | `ILKADIM_VERI` = `<RUNNER_TEMP>\pgtap` (adım klasörü kendisi yaratır) · `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957` |
| 12 | `Duman` | `apps/desktop` | `ILKADIM_VERI` = `<RUNNER_TEMP>\duman` · `npm run duman` |
| 13 | `Pencere testleri` | `apps/desktop` | `npm run e2e` |
| 14 | `Pencere testi çıktısı (yalnız başarısızlıkta)` | kök | `actions/upload-artifact@v7`: `apps/desktop/.bin/e2e-cikti`, `retention-days: 7`, `if-no-files-found: ignore` |

Yasaklar (bekçi denetler): `secrets.` ve `vars.` kullanımı · `continue-on-error` · `pull_request_target` · `docker` · `supabase`
komut satırı çağrısı (`npx -y supabase`, `SUPABASE_CLI`, `supabase start`, `supabase test`) · `VITE_`.

`apps/desktop/playwright.config.ts` (K-Y8-30 (a)): `retries: process.env.CI ? 1 : 0` ve `forbidOnly: process.env.CI !== undefined`
eklenir; başka değer değişmez.

### A2 — pgTAP kurulum aracı (P2 yazar; P1 iş akışında çağırır)

- Depodaki kaynak: `apps/desktop/tests/pgtap/pgtap--1.3.3.sql`, `apps/desktop/tests/pgtap/pgtap.control`,
  `apps/desktop/tests/pgtap/LISANS.txt` (M1).
- `apps/desktop/arac/pgtap-kur.ts`; betik adı `pgtap-kur` (`"pgtap-kur": "node arac/pgtap-kur.ts"`).
- Dışa aktarılan: `pgtapKur(kaynakDizini: string, hedefDizini: string): { dosya: number; surum: string }`.
- Davranış: iki kaynağın satır sonu LF'ye çevrilmiş içeriğinin SHA-256 özeti "Kanıt" tablosundaki iki sabite eşit olmalıdır
  (aracın içinde sabit); `pgtap.control` `default_version` değeri `1.3.3` olmalıdır. Denetimler geçmeden hedefe hiçbir şey
  yazılmaz. Geçince hedefteki eski `pgtap*` dosyaları silinir ve iki dosya kopyalanır (`LISANS.txt` kopyalanmaz).
- Doğrudan çalıştırılınca kaynak `tests/pgtap`, hedef `.bin/postgresql/share/extension`. Son satır
  `PGTAP_KUR_OK dosya=2 surum=1.3.3` (çıkış 0) ya da `PGTAP_KUR_HATA <neden>` (çıkış 1). Nedenler: `kaynak-yok`,
  `ozet-uyusmuyor <dosya adı>`, `surum-uyusmuyor`, `hedef-yok` (PostgreSQL klasörü yoksa: önce `npm run indir`).

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun; başka dosya
  gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir); scratchpad
  serbest. Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Silme yalnız paketinin "Silinen" listesindeki dosyalar için ve
  `git rm` ile yapılır. Commit, dal değişimi, push, `npm install`, `npm ci`, `npm run build`, `supabase` ve `docker` komutları,
  `gh` komutları ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- `IlkAdim.exe`, kurucu ve kaldırıcı bu bilgisayarda ASLA çalıştırılmaz; `C:\ProgramData` altına yazılmaz; sanal makine
  betikleri çalıştırılmaz; saat dilimi, ekran çözünürlüğü, disk şifrelemesi ve ağ ayarı DEĞİŞTİRİLMEZ (iş akışındaki
  `tzutil` ve `Set-DisplayResolution` satırları yalnız yazılır, bu bilgisayarda koşulmaz). `.env` okunmaz.
- Electron yalnız `node arac/electron-kos.ts` ile ve `ILKADIM_VERI` (mutlak, ASCII, boş ya da o koşuya ait geçici klasör) ile açılır.
- `apps/desktop`: göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; yeni npm paketi yok.
- Önce test: her yeni kural ve davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı kural başına özetler. Testi
  geçirmek için beklenti gevşetme, test atlama, zaman aşımı büyütme YOK (tek istisna P3'ün kartta yazılı ölçüm değişikliği).
- Parola, anahtar, jeton, kişi ve okul adı günlüğe, hata iletisine, test çıktısına ve rapora YAZILMAZ.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `CI-1`, `DK-1`, `FL-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait süreç ve geçici klasör kalmadığını göster.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>`; web dosyasına dokunduysan
  `apps/web` içinde `npx tsc --noEmit` ve hedefli `npx vitest run <dosya>`. Tür denetimi başka paketin yarım işinden hata verirse o
  dosyaya dokunma, raporla.
- Rapor: değişen ve silinen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı ·
  karttan sapma · kapsam dışı bulgular.

## Sıra

1. Lider adımı 1 (Docker ile son karşılaştırma) — işçilerden ÖNCE; P2 karşılaştırma araçlarını siler.
2. P1 ve P2 birlikte açılır (dosyalar çakışmaz; arayüz A1 / A2'de sabit).
3. P3, P1 ve P2 bittikten sonra tek başına açılır: süre ölçer; aynı klasörde başka oturumun PostgreSQL başlatması ölçümü bozar.

---

## P1 — İş akışı ve bekçiler (Opus 5.5, efor `high`)

**Dosyalar.** Değişen: `.github/workflows/saas-ci.yml`, `apps/desktop/playwright.config.ts`,
`apps/web/tests/abonelik-kalinti-bekcisi.test.ts`, `apps/web/tests/bulut-bekcisi.test.ts`,
`apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts`, `apps/web/tests/rol-kalinti-bekcisi.test.ts`,
`apps/web/tests/satir-atif-bekcisi.test.ts`, `supabase/functions/manage-fees/index.ts` ve
`supabase/functions/manage-lottery/index.ts` (ikisinde yalnız `config.toml` anan yorum cümlesi). Yeni:
`apps/desktop/tests/ci-bekcisi.test.ts`. Silinen: `.github/workflows/saas-deploy.yml`, `supabase/config.toml`.

**İzinli komutlar:** `apps/web` içinde `npx tsc --noEmit`, hedefli `npx vitest run <dosya>` · `apps/desktop` içinde
`npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>` · `git rm` (yalnız iki silinen dosya).

**İş.**

- [ ] 1. `apps/desktop/tests/ci-bekcisi.test.ts` — önce kurallar ve kırmızı örnekler (CI-1). Bekçi iş akışı dosyasını metin
      olarak okur (var olan bekçilerin yöntemi; YAML kütüphanesi eklenmez) ve kuralları saf bir işlevle denetler; işlev hem gerçek
      dosyaya hem bozulmuş örnek metinlere uygulanır.
- [ ] 2. `saas-ci.yml` A1'e göre yeniden yazılır. Baş yorumlardaki tarihçe notlarından yalnız bugün geçerli olanlar kalır
      (Supabase sürüm pini ve 45 dakikalık tavan notları kalkar; Node 24 ve `deno` notları kalır).
- [ ] 3. `git rm .github/workflows/saas-deploy.yml supabase/config.toml`.
- [ ] 4. Beş bekçi testinde taban ve liste güncellemesi: `.github/workflows` tabanı ölçülen değere (1) iner; `supabase/config.toml`
      kapsamı, glob'u, izin girdileri ve yalnız o kapsamı sınayan örnekler kalkar; `saas-deploy.yml` izin girdileri kalkar;
      `satir-atif-bekcisi` belge dosyası sayımı ve dizin beklentisi ölçülen değere çekilir. Her değişikliğin yanına tarihli
      gerekçe yorumu (var olan üslup: `Y8-7 (2026-12-21): …`). Bekçilerin başka kuralı, deseni ve tabanı değişmez.
- [ ] 5. İki sunucu programında yorum: "config.toml'da istisna YOK" ifadesi dosya anmayan biçime çevrilir (anlam aynı: oturum
      zorunlu).
- [ ] 6. `playwright.config.ts`: A1'deki iki satır.

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| CI-1 | İş akışı kuralları | `apps/desktop` içinde `npx vitest run tests/ci-bekcisi.test.ts` yeşil. Kurallar: tam iki iş (`web`, `masaustu`) · `runs-on` değerleri `ubuntu-latest` ve `windows-2025` · her işte `timeout-minutes` · `permissions` yalnız `contents: read` · A1 yasak listesinin her maddesi · `masaustu` işinde adım adları A1 tablosundaki sırayla (`Tür denetimi` < `Lint` < `Birim testleri` < `Gömülü pgTAP` < `Duman` < `Pencere testleri`) · işteki her `npm run <ad>` çağrısının `<ad>`ı ilgili `package.json`da var · pgTAP adımı iki `--beklenen` bayrağını taşır ve `--beklenen-dosya` değeri `supabase/tests` altındaki `.sql` dosyası sayısına eşit · `uses:` satırları yalnız A1'deki beş eylem · dosyada sekme karakteri yok · `playwright.config.ts` A1'deki iki satırı taşır. Her kural için bozulmuş örnek kırmızı. **Not:** `pgtap-kur` betiğini P2 ekler; P2 bitmeden "betik var" kuralı kırmızı kalabilir — raporda belirtilir, kural gevşetilmez |
| CI-2 | Bekçi tabanları | `apps/web` içinde `npx vitest run tests/abonelik-kalinti-bekcisi.test.ts tests/bulut-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts tests/tarayici-kipi-kalinti-bekcisi.test.ts tests/yerel-anlatim-bekcisi.test.ts` → tümü yeşil; raporda değişen her taban için eski → yeni değer ve ölçüm komutu |
| CI-3 | Silmeler | `git ls-files .github/workflows` → yalnız `.github/workflows/saas-ci.yml` · `git ls-files supabase/config.toml` → boş · `git grep -n "supabase/config\.toml\|saas-deploy" -- apps supabase packages .github ':!supabase/migrations'` (migration dosyaları değiştirilemez; düzeltme kullanıcı onayıyla, 2026-12-21) çıktısından `Y8-7 (2026-12-21)` taşıyan gerekçe yorumu satırları çıkarılınca 0 satır · `git grep -n "VITE_" -- .github` → 0 satır |
| CI-4 | İş akışı metni | `git grep -n -i "docker\|SUPABASE_CLI\|npx -y supabase\|secrets\.\|vars\." -- .github/workflows` → 0 satır · dosyada iki iş ve A1'deki 14 adım; raporda dosyanın tamamı |
| CI-5 | Kapılar | `apps/web` `npx tsc --noEmit` 0 · `apps/desktop` `npm run typecheck` 0, `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` |

---

## P2 — Docker'dan ayrılma ve belgeler (Opus 5.5, efor `high`)

**Dosyalar.** Yeni: `apps/desktop/arac/pgtap-kur.ts`, `apps/desktop/tests/pgtap-kur.test.ts`,
`apps/desktop/tests/pgtap/pgtap--1.3.3.sql`, `apps/desktop/tests/pgtap/pgtap.control`, `apps/desktop/tests/pgtap/LISANS.txt`.
Değişen: `apps/desktop/package.json` (yalnız `pgtap-kur` betik satırı), `apps/desktop/arac/pgtap-kos.ts`,
`apps/desktop/arac/paket-kurallari.ts`, `apps/desktop/src/cekirdek/taklit.ts` (üçünde yalnız silinen aracı anan yorum),
`apps/desktop/taklit/03-auth-storage.sql` (yalnız baş yorum), `apps/desktop/README.md`, `README.md` (kök), `teknik-mimari.md`;
**ek (kullanıcı onayı 2026-12-21, "Evet, ikisi de"):** `apps/desktop/taklit/04-sahiplik.sql` ve `apps/desktop/taklit/05-acl.sql`
(ikisinde yalnız `arac/taklit-uret.ts` anan yorum cümlesi; SQL değişmez).
Silinen: `apps/desktop/arac/parite.ts`, `apps/desktop/arac/docker.ts`, `apps/desktop/arac/pgtap-al.ts`,
`apps/desktop/arac/taklit-uret.ts`, `apps/desktop/tests/parite.test.ts`, `apps/desktop/tests/taklit-uret.test.ts`.

**İzinli komutlar** (yalnız `apps/desktop` içinde): `npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>` ·
`node arac/pgtap-kur.ts` ve `npm run pgtap-kur` · `node arac/pgtap-kos.ts` (iki `--beklenen` bayrağı ve boş `ILKADIM_VERI` ile; tam
koşu yaklaşık 5 dakika, arka planda) · `git rm` (yalnız altı silinen dosya) · **`cp` yalnız iki pgTAP dosyası için**
(`.bin/pgtap/pgtap--1.3.3.sql` ve `.bin/pgtap/pgtap.control` → `tests/pgtap/`; "yalnız Edit / Write" kuralının bu paketteki tek
istisnası: 368 KB'lik dosya bayt bayt kopyalanmalıdır).

**İş.**

- [ ] 1. İki pgTAP dosyasını `cp` ile `tests/pgtap/` altına al; LF'ye çevrilmiş SHA-256 özetlerini "Kanıt" tablosundaki
      değerlerle karşılaştır (tutmazsa dur ve lidere sor). `LISANS.txt` M1 birebir.
- [ ] 2. `tests/pgtap-kur.test.ts` — önce testler (DK-1), sonra `arac/pgtap-kur.ts` (A2) ve `package.json` betiği.
- [ ] 3. Altı dosyayı `git rm` ile sil. Üç yorumdaki atıfı düzelt: `pgtap-kos.ts` ("dosyaları önce `arac/pgtap-kur.ts` koyar"),
      `paket-kurallari.ts` (aynı araç adı), `taklit.ts` (`03-auth-storage.sql` artık üretilmez, elle bakılır).
- [ ] 4. `taklit/03-auth-storage.sql` baş yorumu: ilk üç satır "elle bakılan kaynak; ilk hâli 2026-12-08'de geliştirme
      yığınının dökümünden alındı; değişiklik `tests/taklit.test.ts` ve gömülü pgTAP ile sınanır" anlamında yeniden yazılır; sayım ve
      "atılan ifadeler" satırları tarihçe olarak kalır. `SET statement_timeout` satırından sonrası DEĞİŞMEZ.
- [ ] 5. Belgeler:
      - `apps/desktop/README.md`: "Araçlar" tablosundan dört satır çıkar, `pgtap-kur.ts` girer, Docker cümlesi kalkar; "İlk
        çalıştırma"ya `npm run pgtap-kur` adımı (pgTAP koşmak isteyen için); "Test katmanları"na CI'da koşan kapılar.
      - Kök `README.md`: "Gereksinimler"den Docker Desktop çıkar, `supabase start` satırı kalkar; "CI" paragrafı A1'e göre yeniden
        yazılır (iki iş, neyi koşar); "Yayına alma (deploy, web dönemi)" paragrafı ve üstündeki "Web dönemi — Y8'de yeniden yazılır"
        notu kalkar, yerine tek cümle: yayına alma iş akışı yoktur. Metin sade ve jargonsuz kalır.
      - `teknik-mimari.md`: §12.1 A1'e göre yeniden yazılır (başlık `### 12.1 \`saas-ci.yml\` (REVİZYON 2026-12-21 — Y8-7)`); §12.2,
        §12.2a ve §12.4 başlıklarının hemen altına birer satır "KALDIRILDI" notu (tarih ve gerekçe; gövdeleri tarihçe olarak kalır);
        §12.3'e Windows ve Ubuntu dakika bedeli ile "hedef en çok 1,20 $" kuralı; §21.16'daki parite atfı düzeltilir; yeni
        `### 21.21 CI ve Docker'dan ayrılma (Y8-7, 2026-12-21)`: pgTAP dosyalarının yeri ve özet denetimi, `pgtap-kur`, silinen
        dört araç, `03-auth-storage.sql`in elle bakılması, iş akışının iki işi ve bekçisi (`tests/ci-bekcisi.test.ts`). Öbür
        bölümlere dokunulmaz (L10).
- [ ] 6. Docker kapalıyken tam gömülü pgTAP (DK-2).

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| DK-1 | `pgtapKur` | `npx vitest run tests/pgtap-kur.test.ts` yeşil (geçici klasörler): iki dosya hedefe kopyalanır, dönüş `{ dosya: 2, surum: '1.3.3' }` · hedefteki eski `pgtap*` dosyaları silinir, başka dosyaya dokunulmaz · bir baytı değişen kaynak `ozet-uyusmuyor <ad>` ile reddedilir ve hedef DEĞİŞMEZ · satır sonu CRLF olan kaynak kabul edilir · `default_version` farklıysa `surum-uyusmuyor` · kaynak yoksa `kaynak-yok`, hedef klasör yoksa `hedef-yok` · depodaki iki dosyanın LF özeti sabitlere eşit · `LISANS.txt` telif satırını ve üç paragrafı taşır · `LISANS.txt` hedefe kopyalanmaz |
| DK-2 | Docker'sız pgTAP | `docker ps` → bağlanamadı (Docker kapalı; açıksa dur ve lidere söyle) · `npm run pgtap-kur` → son satır `PGTAP_KUR_OK dosya=2 surum=1.3.3` · `ls .bin/postgresql/share/extension` içinde `pgtap` ile başlayan tam 2 dosya · boş `ILKADIM_VERI` ile `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957` → son satır `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0` |
| DK-3 | Silmeler ve çağıran taraması | `git ls-files apps/desktop/arac apps/desktop/tests` içinde `arac/parite.ts`, `arac/docker.ts`, `arac/pgtap-al.ts`, `arac/taklit-uret.ts`, `tests/parite.test.ts`, `tests/taklit-uret.test.ts` YOK; `arac/yedek-parite.ts` VAR · `git grep -n -i "docker" -- apps/desktop` → 0 satır (P1'in `tests/ci-bekcisi.test.ts` dosyasındaki yasak deseni sayılmaz) · `git grep -n "taklit-uret\|pgtap-al\|PARITE_OK\|arac/parite" -- apps packages supabase README.md` → 0 satır |
| DK-4 | Taklit dosyası | `git diff --stat apps/desktop/taklit/03-auth-storage.sql` yalnız baş yorum satırlarını gösterir; `SET statement_timeout` satırından dosya sonuna dek fark 0 · `npx vitest run tests/taklit.test.ts tests/paket-kurallari.test.ts tests/paket-yerlesim-bekcisi.test.ts` yeşil |
| DK-5 | Belgeler | `git grep -n -i "docker\|supabase start\|saas-deploy\|db reset" -- README.md apps/desktop/README.md` → 0 satır · `teknik-mimari.md`de `### 21.21` başlığı var, §12.1 başlığı `2026-12-21` taşır, §12.2 / §12.2a / §12.4 altında "KALDIRILDI" notu var · `git diff --stat teknik-mimari.md` yalnız §12 ve §21 aralığında · `apps/web` içinde `npx vitest run tests/yerel-anlatim-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` yeşil (`satir-atif-bekcisi` P1'in yarım işinden düşerse nedeni raporlanır) |
| DK-6 | Kapılar | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` · sonda bu oturuma ait `postgres` süreci ve geçici klasör yok |

---

## P3 — Düşen yedek testi (Opus 5.5, efor `high`; yalnız K-Y8-29 (a) ise)

**Dosyalar.** Değişen: `apps/desktop/tests/arka-uc.test.ts` (yalnız "YY-6, YG-7" testi). Ürün kodu DEĞİŞMEZ.

**İzinli komutlar** (yalnız `apps/desktop` içinde): `npx vitest run tests/arka-uc.test.ts` (tamamı ya da `-t` ile tek test),
`npm run typecheck`, `npm run lint`. Koşular arka arkaya, aynı anda tek koşu.

**İş.**

- [ ] 1. Kırmızıyı gör (FL-1): testi değiştirmeden 5 kez koş; kaç kez düştüğünü ve ölçülen süreyi kaydet.
- [ ] 2. Ölç (FL-2): geçici ölçüm satırlarıyla (rapordan sonra kalkar) üç süre, 5'er koşu: (a) `a.durdur()` çağrısından süren
      yedeğin sözünün (`iki`) sonuçlanmasına dek geçen süre — "bırakılma"; (b) `a.durdur()` toplam süresi; (c) yedek sürmezken aynı
      kökte `a.durdur()` süresi — "taban".
- [ ] 3. **Karar kuralı.** Bırakılmanın 5 ölçümünün en büyüğü ≤ 1 500 ms ise 4. adıma geç. Değilse DUR: ölçümleri lidere raporla,
      testi değiştirme (yedeğin geç bırakılması ürün tarafını ilgilendirir; ayrı karar gerekir).
- [ ] 4. Testi düzelt: süre iddiası bırakılmayı ölçer (`a.durdur()` çağrısından `iki`nin sonuçlanmasına < 3 000 ms). Toplam duruş
      süresi için iddia yazılmaz (duruş süresini sanal makine turunun K-5 ve K-9 senaryoları ölçer). Testin öbür iddiaları
      (`iptal` sonucu, `.yazim` kalmaması, portların kapalı olması, kümenin durması, günlük sırası) ve başlığı DEĞİŞMEZ; testin
      üstüne neyin ölçüldüğünü ve nedenini söyleyen kısa yorum.
- [ ] 5. Kararlılık (FL-3) ve dosyanın tamamı (FL-4).

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| FL-1 | Kırmızı kanıtı | `npx vitest run tests/arka-uc.test.ts -t "YY-6, YG-7"` × 5 (değişiklikten önce) → raporda her koşunun sonucu ve süresi |
| FL-2 | Ölçüm | raporda üç sürenin 5'er değeri (ms) ve en büyükleri; ölçüm satırları son hâlde yok (`git diff` yalnız iddia ve yorum değişikliğini gösterir) |
| FL-3 | Kararlılık | aynı komut × 10 (değişiklikten sonra) → 10 / 10 yeşil; raporda bırakılma sürelerinin listesi |
| FL-4 | Dosyanın tamamı | `npx vitest run tests/arka-uc.test.ts` → tümü yeşil, test sayısı öncekiyle aynı |
| FL-5 | Kapılar | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf `--basliklar --ozet` `"isaretsiz":0` · sonda bu oturuma ait `postgres` / `postgrest` süreci yok |

---

## Review Focus (gözden geçirme odağı)

Hiçbir paketin testi kendiliğinden sınamayan, en olası yakacak beş durum; her biri yazılı olduğu yerde ölçülür.

1. **CI koşucusu geliştirme bilgisayarı değildir:** ekran küçük, oturum farklı, işlemci yavaş. Pencere testleri orada ilk kez
   koşacak. → L3 (ekran ve saat dilimi), L8 (kırmızıda deneme-yanılma yok), lider adımı 8'de günlüğün okunması.
2. **pgTAP dosyası eksik ya da değişmişse sahte yeşil olmamalı.** → A2 özet denetimi (DK-1), `pgtap-kos.ts`in zorunlu iki
   `--beklenen` bayrağı (CI-1).
3. **İş akışındaki beklenen sayı bayatlar** (yeni pgTAP dosyası eklenir, yml güncellenmez). → CI-1 dosya sayısı kuralı yerelde
   kırmızı olur; CI beklemez.
4. **Docker kapalıyken bir araç sessizce Docker arar.** → DK-3 taraması 0 satır; DK-2 Docker kapalıyken ölçülür; lider kapıları
   Docker kapalıyken koşar.
5. **Yeniden deneme gerçek hatayı örter.** → K-Y8-30: yalnız CI'da, bir kez; "flaky" sayısı koşu kaydına yazılır; yerelde yeniden
   deneme yok (CI-1 `playwright.config.ts` kuralı).

## Lider adımları

1. **Docker ile son karşılaştırma (işçilerden önce).** Kullanıcıya haber verilir; Docker Desktop Terminal panelinden başlatılır
   (açılmazsa kullanıcıdan istenir). Sırayla: `npx -y supabase@2.122.0 start` → `db reset` → `test db` (beklenen 116 dosya,
   4 957 iddia) → `apps/desktop` içinde `node arac/parite.ts` (beklenen `PARITE_OK kume=0 govde=0 bilinenDisi=0`) →
   `node arac/taklit-uret.ts --denetle` (beklenen `TAKLIT_URET_OK`) → `node .claude/araclar/katalog-dok.mjs <scratchpad klasörü>`
   (adım 6'daki yeni aracın karşılaştırma tabanı) → `npx -y supabase@2.122.0 stop`. Çıktılar "Koşu kaydı"na. Biri tutmazsa
   işçi açılmaz; fark kanıtıyla kullanıcıya getirilir.
2. P1 ve P2 için `start_session`; `get_session` ile model `claude-opus-5-5` ve efor `high` doğrulanır.
3. Raporlar okunur; `git status --porcelain` paket dosya listeleriyle karşılaştırılır; her kabul satırı lider tarafından yeniden
   ölçülür. Hatalı iş aynı oturuma geri gider (iki geri gönderimde tutmazsa kullanıcıya taşınır).
4. P3 açılır (K-Y8-29 (a) ise); kabulü: lider aynı testi 10 kez kendisi koşar.
5. Kapılar (Docker KAPALI, işçiler boşta): `apps/web` `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build` ·
   `apps/desktop` `npm run pgtap-kur`, `npm run typecheck`, `npm run lint`, `npx vitest run` (beklenen: 104 dosya, düşen 0),
   `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957`, `npm run duman`, `npm run e2e` (tamamı; yaklaşık 42 dk),
   `npm run ui:tara`, `npm run ui:dugme` · satır atıf üç kip (araç ile `satir-atif-bekcisi` aynı sayımı verir; `config.toml`
   silindikten sonra aracın dizin listesi de ölçülür, gerekiyorsa lider aracı günceller).
6. Lider araçları (`.claude/araclar`): `katalog-dok.mjs` gömülü kümeden okuyacak biçimde yeniden yazılır (tek kullanımlık küme,
   `apps/desktop/src/cekirdek/goc.ts` `veritabaniniHazirla` ile); kabul: `fonksiyonlar.sql` adım 1'de Docker'dan alınan dökümle
   aynı (satır sonu dışında fark 0). `pgtap-dosya-kos.js` silinir. `buyuk-tohum.sql` ve `zengin-tohum.sql` başlık yorumuna
   "Docker dönemi aracı" notu düşülür (silinmez).
7. `graphify update .` · "Koşu kaydı" · hafıza (Docker ve Supabase komut satırı aracına dayanan dersler "tarihçe" diye
   işaretlenir) · 5 satırlık özet → kullanıcı onayıyla tek yerel commit. Aynı gün, ayrı commit ve ayrı onayla `CLAUDE.md`:
   "Yerel Supabase komutları sürüme pinli" maddesi, "İşlev gövdeleri katalogdan" maddesinin kaynağı, "Hesap/altyapı durumu"
   Actions satırı, işçi brief komutlarındaki `supabase db reset` / `test db` anmaları, migration damgası maddesindeki
   `supabase db push` gerekçesi; `teknik-mimari.md` §13.2 / §19 süreç satırları.
8. **Ara push (K-Y8-5 (a); ayrı açık onay).** `git push origin dev` → `ci` koşusu izlenir (`gh run watch`, arka planda). Karta
   yazılır: iki işin süresi, bedel (`web dk × 0,006 + masaüstü dk × 0,010`), "flaky" sayısı. Kırmızıysa L8. Bedel 1,20 $'ı
   aşarsa L9.

## 🔒 Kullanıcı adımları

- Kart onayı (iki karar, silme listesi, sapmalar).
- Lider adımı 1 için Docker Desktop'ın açılması (lider açamazsa): Başlat menüsü → "Docker Desktop" → sol altta "Engine running"
  yazısını bekle.
- Commit onayı (iki commit) ve ara push onayı.
- İsteğe bağlı, koşudan sonra: Docker Desktop'ı bilgisayardan kaldırmak (Ayarlar → Uygulamalar → Yüklü uygulamalar → Docker
  Desktop → Kaldır). Proje artık ona gerek duymaz.

## Kapsam dışı

- Yayım hattı, paketleme adımı, eylemlerin commit özetiyle sabitlenmesi, CI koşucusundaki Visual C++ sürümü (Y8-8).
- `teknik-mimari.md` §12 ve §21 dışındaki bölümler, `docs/runbooks/restore.md`, `legal/incident.md` (Y8-9, Y10).
- Pencere testlerinden CI için alt küme seçmek (yalnız L9 koşulu oluşursa, ayrı soru).
- Seyrek düşen iki pencere testinin kök nedeni (`surucu-y7` K-11, `kilit-yonetici`): CI'daki "flaky" sayımı sıklığı ölçer; düzeltme
  ayrı karttır.
- K-5 açılış süresi sınırı, K-11 gece yarısı yarışı ve Y8-6'nın öbür devirleri (Y8-10).
- Docker kapsayıcılarının ve birimlerinin bu bilgisayardan silinmesi (kullanıcıya bırakıldı, L11).

## Koşu kaydı

- **2026-12-21 — onay.** Kullanıcı: "Onaylıyorum" (K-Y8-29 (a), K-Y8-30 (a), silme listesi, beş sapma).
- **Sıra uyarlaması (dosya listesi, kabul ölçütü ve paket sayısı değişmedi).** `start_session` yalnız kullanıcı iletisiyle başlayan
  turda çalıştığı için üç oturum onay turunda birlikte açıldı. Sıra şu iki kapıyla korunur: P2, liderin "Docker kapandı, sil"
  iletisinden önce 3. adıma (silme) ve DK-2'ye geçmez; P3 ilk turunda yalnız okur, liderin "başla" iletisinden önce hiçbir test
  koşmaz. P1'e de aynı kapı bildirildi: `supabase/config.toml` liderin iletisinden önce silinmez (Supabase komut satırı aracı
  karşılaştırma sırasında o dosyayı okur).
- **Oturumlar (2026-12-21 11:14).** P1 `local_532f4218-999c-49d1-9d05-2c7649caa00f`, P2 `local_7e7c827a-1a41-4c47-9ea0-0e7ce986ab29`,
  P3 `local_540bcdbd-4a11-4aa8-96af-6a77daf327f2`; `get_session`: üçü de `claude-opus-5-5`, efor `high`. Lider `claude-fable-5-2`, `high`.
- **Lider adımı 1 — Docker ile son karşılaştırma.** Docker Desktop Terminal panelinden açıldı (motor yaklaşık 10 saniyede hazır).
  `npx -y supabase@2.122.0 start` çıkış 0 → `db reset` çıkış 0 ("Finished supabase db reset on branch dev") → `test db` çıkış 0:
  `Files=116, Tests=4957 … Result: PASS`. `node arac/parite.ts` çıkış 0: **`PARITE_OK kume=0 govde=0 bilinenDisi=0`** (yerel ayar
  ve iki sıralama eşit) — Docker ile gömülü kümenin SON parite kaydı. `node arac/taklit-uret.ts --denetle` çıkış 0:
  `TAKLIT_URET_OK auth_storage=287/14`. Docker'dan işlev dökümü (lider aracının karşılaştırma tabanı; scratchpad): 178 işlev,
  833 721 bayt; sayımlar: 72 tablo, 103 + 13 politika, 72 tetikleyici, 2 görünüm, 3 dizi, 293 migration, son damga
  `20261214100000`. `supabase stop` çıkış 0; `docker desktop stop` çıkış 0; `docker ps` → bağlanamadı (Docker kapalı).
- **Bulgu (lider aracı).** `.claude/araclar/katalog-dok.mjs` Docker'da da koşmuyor: Y2'de silinen `abonelik_yazma_bekci` işlevini
  sorguluyor (`ERROR: function "public.abonelik_yazma_bekci" does not exist`). Taban dökümü aynı işlev sorgusuyla tek kullanımlık
  betikle alındı; araç lider adımı 6'da abonelik ölçümleri çıkarılarak yeniden yazılır.
- **Kapılar açıldı.** P1 ve P2'ye "Docker kapandı, sil" iletisi gönderildi.
- **Lider adımı 6 — lider araçları (Docker KAPALI iken).** `.claude/araclar/katalog-dok.mjs` gömülü kümeye çevrildi (tek
  kullanımlık küme, `veritabaniniHazirla`; çıktı dizini zorunlu; abonelik ölçümleri çıkarıldı; işlev sırası imzaya göre). Koşu:
  `KATALOG_DOK_OK islev=178 bayt=834151`; dört satırlık başlık atılınca gövde Docker dökümüyle `cmp` → **bayt bayt aynı**
  (833 721 bayt); sayımlar aynı (72 tablo, 178 işlev, 103 + 13 politika, 72 tetikleyici, 293 migration); koşu sonunda veri kökü
  boş, `postgres.exe` süreci yok. `.claude/araclar/pgtap-dosya-kos.js` `git rm` ile silindi (yerine
  `node arac/pgtap-kos.ts --dosya <ad>`; bayrak araçta var). `buyuk-tohum.sql` ve `zengin-tohum.sql` başlığına "Docker dönemi
  aracı" notu düşüldü.
- **P1 raporu ve lider denetimi (kabul; CI-3 ölçüm komutu kullanıcı onayı bekliyor).** Sahiplik: değişen 9 + yeni 1 + silinen 2
  dosya, hepsi P1 listesinde. Lider ölçümü: `tests/ci-bekcisi.test.ts` 36 / 36 · yedi web bekçisi 7 dosya, 214 / 214 ·
  `git ls-files .github/workflows` yalnız `saas-ci.yml` · iş akışında yasak desen 0 satır, `VITE_` 0 satır · `apps/web`
  `tsc --noEmit` 0 · masaüstü `typecheck` 0, `lint` 0. `saas-ci.yml` okundu: iki iş, `masaustu` işinde A1'deki 14 adım ve sıra;
  birden çok program çağıran satırlar `&&` ile bağlı (pwsh yalnız son programın çıkış kodunu denetler — P1'in eklediği
  güvence). Bekçi değişiklikleri okundu: yalnız `config.toml` / `saas-deploy.yml` kapsamı, izin girdileri ve sayımlar; taban
  değişimleri `.github/workflows` 2 → 1 (iki bekçi), `bulut` izin listesi 5 → 3, `platform-kimlik` izin listesi 6 → 5,
  `satir-atif` belge sayımı 13 → 12; başka kural değişmedi.
  **P1'in bildirdiği sıra olayı:** `supabase/config.toml`, liderin "bekle" notu okunmadan önce silindi. Karşılaştırma
  etkilenmedi: `start` / `db reset` / `test db` zincirinin başında ve sonunda, parite koşusunun sonunda dosya yerindeydi
  (`ls` çıktıları) ve dört komutun çıkış kodu 0.
  **CI-3 kusuru (kart):** tarama komutu `supabase/migrations` içindeki dört eski yorum satırını da buluyor (g23, g96, iki y3
  dosyası); migration dosyaları değiştirilemez. Komuta `':!supabase/migrations'` eklenince kalan satırların tamamı
  `Y8-7 (2026-12-21)` gerekçe yorumudur (0 satır).
- **P2 sorusu (kullanıcı onayı bekliyor).** Silinen `arac/taklit-uret.ts`, P2 listesinde olmayan `taklit/04-sahiplik.sql` ve
  `taklit/05-acl.sql` dosyalarında da birer yorum satırında anılıyor (lider `git grep` ile doğruladı; kart kanıtı bu iki satırı
  kaçırmıştı). P2 dokunmadan devam ediyor.
- **P2 raporu ve lider denetimi (kabul; iki taklit yorum satırı onay bekliyor).** Sahiplik: yeni 5 + değişen 8 + silinen 6
  dosya, hepsi P2 listesinde. Okundu: `arac/pgtap-kur.ts` (önce denetim, sonra yazma; salt okunur eski kopyalar için izin
  açma), üç yorum, `03-auth-storage.sql` (yalnız ilk üç satır), iki README, `teknik-mimari.md` (yalnız §12 ve §21; §12.1 yeniden
  yazıldı, üç "KALDIRILDI" notu, §12.3 bedel kuralı, §21.16 atfı, yeni §21.21). Lider ölçümü: iki dosyanın LF özeti kart
  sabitlerine eşit · `LISANS.txt` M1 (19 satır) · `tests/pgtap-kur.test.ts` + üç komşu test 4 dosya, 62 / 62 · web
  `yerel-anlatim` + `satir-atif` 125 / 125 · `git grep -i docker -- apps/desktop` (`ci-bekcisi` hariç) 0 satır · iki README'de
  Docker / `supabase start` / `saas-deploy` / `db reset` 0 satır · silinen altı dosya yok, `yedek-parite.ts` var · satır atıf
  üç kip `"isaretsiz":0` · **Docker KAPALI iken** (`docker ps` çıkış 1) `npm run pgtap-kur` → `PGTAP_KUR_OK dosya=2
  surum=1.3.3`, uzantı klasöründe 2 `pgtap*` dosyası, tam koşu
  `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0`; koşu sonunda `postgres.exe` yok.
- **Ek lider ölçümü — CRLF (Review Focus 1).** GitHub'ın Windows koşucusunda git satır sonlarını CRLF'ye çevirebilir. İki pgTAP
  dosyasının CRLF kopyası `pgtapKur` ile kuruldu (özet denetimi geçti; kurulan dosyada 11 431 satır başı karakteri) ve tam
  koşu yinelendi: `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0`. Satır sonu biçimi sonucu değiştirmiyor.
- **İki kart düzeltmesi onaylandı (2026-12-21; kullanıcı: "Evet, ikisi de").** (1) P2 dosya listesine iki taklit dosyası
  eklendi (yalnız yorum cümlesi). (2) CI-3 taraması `supabase/migrations` klasörünü dışarıda bırakır. P2'ye ileti gönderildi.
  **Sonuç (lider ölçümü):** iki dosyada yalnız ikişer yorum satırı değişti (`git diff -U0`); DK-3 araç adı taraması 0 satır;
  düzeltilmiş CI-3 taraması (gerekçe yorumları çıkarılınca) 0 satır. P1 ve P2 tam kabul.
- **P3 başladı (2026-12-21).** İlk turda yalnız okudu ("hazırım" + ölçüm planı); P1 ve P2 bitince "başla" iletisi gönderildi.
  P3'ün ön uyarısı: yedek iptali yalnız dosyalar arasında denetliyor; 200 MB'lık tek dosya yüzünden bırakılma 1 500 ms'yi
  aşabilir — o durumda karar kuralı gereği durur.
- **P3 raporu.** Yalnız `apps/desktop/tests/arka-uc.test.ts` değişti; ürün kodu aynı. **FL-1: kırmızı tek başına yeniden
  ÜRETİLEMEDİ** — değişmemiş test makine boşken 5 / 5 geçti (test süreleri 31,5 – 34,6 sn); kartın "Kanıt" satırındaki
  3,3 – 5,2 sn'lik düşmeler tam `vitest` koşularında, yük altında görülmüştü. **FL-2 (ms, 5'er ölçüm):** bırakılma 351,9 ·
  331,9 · 338,9 · 351,7 · 346,7 (en büyük 351,9) · `durdur()` toplamı 1 264,9 – 1 287,1 · taban (yedek sürmezken) 159,5 –
  165,8. Karar kuralı: 351,9 ≤ 1 500 → test düzeltildi (süre iddiası bırakılmayı ölçer, < 3 000 ms). **FL-3:** 10 / 10;
  bırakılma 2,5 – 507,2 ms. **FL-4:** dosyanın tamamı 61 / 61 (429,5 sn; önceki sayı 61). FL-5: `typecheck`, `lint` 0; satır atıf
  0. P3'ün kapsam dışı bulguları: (a) yedek iptali yalnız dosyalar arasında denetliyor — büyük dosya okunurken bırakılma o
  dosyanın bitmesini bekler (200 MB için 0,35 – 0,5 sn); (b) `-t` süzgeçli koşular `%TEMP%` altında boş `ilkadim-arka-uc-*`
  klasörleri bırakıyor (atlanan `describe`'ların `afterAll`'u koşmuyor); P3 kendi 200 klasörünü sildi, başka oturumlardan 53
  klasör duruyor.
  **Lider okuması:** `git diff` yalnız üç satırlık yorum, değişken adı (`sure` → `birakilma`), `iki.then(…)` ile ölçüm ve tek
  iddia satırı; öbür iddialar ve başlık aynı; ölçüm satırı kalmamış. **Lider ölçümü (kabul):** aynı test arka arkaya 10 koşu →
  10 / 10 yeşil (koşu başına 33,8 – 35,2 sn); sonda `postgres.exe` / `postgrest.exe` yok.
- **Lider adımı 5 — kapılar (Docker KAPALI: `docker ps` çıkış 1; işçiler boşta).** Web: `npx tsc --noEmit` 0 · `npm run lint`
  0 · `npx vitest run` **411 dosya, 7 516 / 7 516** · `npm run build` 0. Masaüstü: `npm run pgtap-kur` →
  `PGTAP_KUR_OK dosya=2 surum=1.3.3` · `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` **104 dosya, 1 942 / 1 942,
  düşen 0** (Y8-6 kapanışında 1 926 / 1 927 idi: düşen tek test "YY-6, YG-7" — yük altındaki tam koşuda da artık yeşil) ·
  gömülü pgTAP `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0` · `npm run duman` →
  `DUMAN_OK electron=45.7.0 chrome=156.0.8078.129 node=24.23.0`. Sonda `postgres` / `postgrest` / `electron` süreci yok.
  `npm run e2e` (tamamı, 12:29 – 13:12): **201 / 201, 42,8 dakika**, düşen ve "flaky" 0 (yerelde yeniden deneme yok) ·
  `npm run ui:tara` 2 / 2 (3,5 dk) · `npm run ui:dugme` 1 / 1 (5,8 dk). Satır atıf üç kip `"isaretsiz":0`.
  `graphify update .` koşuldu.
- **Sahiplik (lider, `git status --porcelain`, 38 satır).** P1: 9 değişen + 1 yeni + 2 silinen · P2: 10 değişen + 5 yeni
  (`tests/pgtap/` üç dosya) + 6 silinen · P3: 1 değişen · lider: kart, aşama planı, Y8-6 kartının DURUM satırı,
  `.claude/araclar` (2 değişen tohum notu, `katalog-dok.mjs`, 1 silinen). Paket dışı dosya yok.
- **Ölçülmeyenler ve sınırlar.** (1) İş akışı GitHub'da henüz KOŞMADI: masaüstü işinin Windows koşucusunda geçip geçmediği, süresi
  ve bedeli ancak ara push'tan sonra görülür (lider adımı 8). `Set-DisplayResolution` komutunun koşucuda bulunduğu ve
  1920 × 1080'i kabul ettiği ölçülmedi. (2) "YY-6, YG-7" kırmızısı tek başına yeniden üretilemedi; düzeltmenin kanıtı yük
  altındaki tam `vitest` koşusunun yeşil olmasıdır (bir koşu). (3) Sanal makine kabul turu bu koşuda yinelenmedi (ürün kodu
  değişmedi; değişenler test, araç, iş akışı, belge ve yorum).
- **Devir (bu koşuda dokunulmadı).** Yedek iptali yalnız dosyalar arasında denetlenir — büyük dosyada bırakılma o dosyanın
  bitmesini bekler (P3 bulgusu; bugün 200 MB için ≤ 0,5 sn) · `-t` süzgeçli `arka-uc` koşuları `%TEMP%` altında boş klasör
  bırakır · `apps/desktop/.bin/pgtap` (silinen aracın yerel çıktısı, git dışı) geliştirme bilgisayarında durur, kullanılmaz ·
  GitHub'daki `deploy` ve `saas-e2e` iş akışı kayıtları `main` dalındaki eski dosyalardan gelir, teslimdeki birleştirmeyle kalkar ·
  kartın "Kapsam dışı" listesi.
- **Commit (2026-12-21).** Kullanıcı: "Evet, commit at" → tek yerel commit `e0b4c5c2` (41 dosya; 12 973 ekleme, 2 046 silme —
  eklemenin 11 431 satırı pgTAP SQL dosyası). Çalışma ağacı temiz; `dev` origin'in 8 commit önünde; push yok.
- **Kural değişikliği (lider adımı 7'nin ikinci commit'i; onay bekliyor).** `CLAUDE.md`: Supabase sürüm pini maddesi "Docker ve
  Supabase komut satırı aracı kullanılmaz" maddesiyle değişti · işlev gövdelerinin kaynağı gömülü küme (`katalog-dok.mjs`) ·
  "Masaüstü" maddesine `npm run pgtap-kur` ve `--dosya` · "Hesap/altyapı durumu" Actions satırı iki işi anlatır · lider ve işçi
  maddelerinden `test db` / `supabase db reset` çıktı · migration damgası maddesinin gerekçesi programın göç sırasına göre
  yeniden yazıldı (`bekleyenleriHesapla` kayıtlı sürümlere bakar: küçük damgalı dosya atlanmaz, sırası kurulumdan kuruluma
  değişir) · geçiş takvimine Y8-7 satırı. `teknik-mimari.md`: §13.2 işçi kuralları + §19'a 2026-12-21 satırı. Ölçüm: satır atıf
  üç kip `"isaretsiz":0`; belge okuyan web bekçileri (`satir-atif`, `yerel-anlatim`, `audit-katalog-dokuman-paritesi`) 127 / 127;
  `ci-bekcisi` 36 / 36. Kullanıcı: "Evet, commit at" → ayrı yerel commit `5c87462d` (3 dosya).
- **Lider adımı 8 — ara push (K-Y8-5 (a); 2026-12-21).** Kullanıcı: "Evet, push et" → `git push origin dev` çıkış 0,
  `e693cacc..5c87462d` (9 commit: Y7 kapanış kaydı, Y8-1 … Y8-7, kural değişikliği); `main`e dokunulmadı. `ci` koşusu
  50780983614 push'la kendiliğinden başladı (13:31, `5c87462d`).
- **`ci` koşusu 50780983614 — KIRMIZI (1. koşu; L8 gereği düzeltmeye girişilmedi, neden okundu).** `web` işi yeşil: 18 dk 14 sn
  (`npm run test` 973 sn; önceki koşuda 660 sn). `masaustu` işi 53 dk 8 sn'de `Birim testleri` adımında düştü: **104 dosyanın 6'sı,
  1 942 testin 24'ü**; adım 2 997 sn sürdü (yerelde 1 092 sn — koşucu ≈ 2,75 kat yavaş; testler tek sırada koşuyor). Önceki
  adımlar yeşil: saat dilimi ve ekran 36 sn (`Set-DisplayResolution` çalıştı), arayüz derlemesi 75 sn, ikililer 12 sn, tür denetimi
  14 sn, lint 12 sn. `Gömülü pgTAP`, `Duman`, `Pencere testleri` adımları KOŞMADI. Bedel: 54 dk × 0,010 + 19 dk × 0,006 ≈ **0,65 $**.
  Düşenler ve nedenleri (günlük `gh run view --log-failed`; kesin olan ile olası olan ayrı yazıldı):
  1. **Satır sonu (5 test — KESİN):** `vm-betik-bekcisi` VB-3, VB-5 "kaldir", VB-7 (iki test) ve `paket-yerlesim-bekcisi` KU-5a.
     Depoda `.gitattributes` yok; koşucuda Git dosyaları CRLF ile çıkarıyor, bu testler metni `\n` ile bölüyor. Alınan dizelerin
     sonunda satır başı karakteri görülüyor. Bu bilgisayarda dosyalar LF durduğu için (araçlar LF yazıyor, `core.autocrlf=true`
     yalnız yeniden çıkarmada çevirir) yerelde görülmedi; temiz bir kopyada burada da düşerdi.
  2. **Süre sınırı (11 test — KESİN):** `kilit-yonetici` YA-6, YA-7, YA-10 — hepsi `Test timed out in 5000ms` (5 003 – 5 030 ms).
     Parola özeti (scrypt) koşucuda yavaş; testlerin süre sınırı varsayılan 5 sn.
  3. **Gerçek disk okuması (1 test — KESİN):** `disk-sifreleme-oku` "bu bilgisayarda gerçek okuma" —
     `DISK_OKUMA ham=null sureMs=10011 hata=zaman-asimi`: koşucuda BitLocker durumu 10 sn'de okunamıyor.
  4. **Veri kökü izinleri (5 test — OLASI neden):** `veri-koku` "gerçek klasör" testleri `izin-uygulanamadi` ile düştü. `kimlikCoz`
     tanımadığı iki harfli SDDL takma adını olduğu gibi bırakıyor; koşucu kullanıcısı yerleşik Yönetici hesabıysa (SID sonu 500)
     Windows onu `LA` diye yazar ve üç güvenilir kimlikten biri eşleşmez. Doğrulanmadı (koşucuda `whoami /user` okunmadı).
     **Doğruysa iki sonucu var:** (a) `Duman` ve `Pencere testleri` de aynı yerde düşer (`src/ana/giris.ts` her açılışta
     `veriKokunuHazirla` çağırır); (b) ÜRÜN bulgusu — yerleşik Yönetici hesabıyla oturum açılmış bilgisayarda program açılmaz.
  5. **Türkçe program yolu (1 test — OLASI neden):** `surec-postgres` "Öğrenci Şube İı" bağlantı klasörü — `initdb başarısız`.
     Koşucunun kod sayfası Türkçe (1254) değil; ayrıntı günlüğe basılmadığı için doğrulanmadı.
  6. **Klasör özeti (1 test — OLASI neden):** `vm-betik-bekcisi` VB-5 "klasor-ozet" — `yol-izinsiz`. Koşucunun geçici klasörü kısa
     adla geliyor (`RUNNER~1`); betik yolu açınca izinli kökle eşleşmiyor olabilir. Doğrulanmadı.
  **Bedel kestirimi (K-Y8-17, L9):** pencere testleri yerelde 42,8 dk; aynı oranla koşucuda ≈ 118 dk. Tam iş ≈ 190 dk ≈ 1,9 $ —
  150 dakikalık sınırı ve 1,20 $ hedefini aşar. Yerel dosya süreleri (test süresi toplamı): `surucu-y7` 900 sn, `geri-yukleme`
  613 sn, `kura` 268 sn, `ilk-acilis` 200 sn, `surucu` 192 sn, `kilit` 144 sn, `yedek` 118 sn, `guncelleme` 101 sn; kalan 22 dosya
  toplam ≈ 660 sn. Koşucuda en yavaş birim test dosyaları: `yedek-geri-yukle` 1 290 sn, `arka-uc` 573 sn, `kilit-yonetici` 144 sn,
  `goc-kurtarma` 130 sn. Karar kullanıcıda (K-Y8-31).
- **K-Y8-31 = (a) (kullanıcı: "Pencere testlerini CI'dan çıkar").** Düzeltmeler ek kartta: `y8-7b-ci-ilk-kosu-duzeltmeleri.md`.
  Ek ölçüm (lider, yerel): Windows SID'i 500 ile biten hesabı SDDL'de `LA` yazıyor; Windows PowerShell 5.1'de `GetFullPath`
  kısa adı uzun ada açıyor (`C:\PROGRA~1\…` → `C:\Program Files\…`); CI günlüğünde geçici klasör `RUNNER~1` ile geçiyor.
