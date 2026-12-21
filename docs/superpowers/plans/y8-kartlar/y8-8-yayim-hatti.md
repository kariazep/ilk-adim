# Y8-8 — Yayım hattı

> **DURUM:** KOD VE BELGELER TAMAM 2026-12-21 — iki paket kabul edildi, kapılar koşuldu (pencere testleri 199/201; düşen iki
> kura testi tek başına geçti, koşu kaydında); commit, push, etiket ve hattın ilk koşusu bekliyor. ONAYLI 2026-12-21 (kullanıcı: "Onaylıyorum" — iki paket, K-Y8-33 = (a) önerilen sürüm notu, dört sapma). 🔒
> adımlar (dağıtım deposu, `DAGITIM_JETONU`) kullanıcıda; push ve etiket için ayrı onay istenir.

**Goal:** Kurucu artık geliştirme bilgisayarında değil GitHub'ın Windows koşucusunda derlenir ve dağıtım deposunda TASLAK sürüm
olarak bekler; yayımlama düğmesine yalnız kullanıcı basar (K-YW-52, K-Y8-15).

**Architecture:** Yeni iş akışı `yayim.yml` iki durumda koşar: `main` dalına push ve `deneme-*` etiketi. İş akışı incedir; kural
ve denetim `apps/desktop/arac/yayim.ts` aracındadır (saf kurallar `yayim-kurallari.ts`), böylece testle ölçülür. Akış: ön denetim
(etiket ↔ sürüm, sürüm notu, aynı sürüm yok) → arayüz derlemesi → ikililer (sabit adres + SHA-256) → paketleme → taslak sürüm.
Dağıtım jetonu yalnız iki adımın ortamındadır; bağımlılık kuran ve paketleyen adımlar onu görmez.

**Tech Stack:** GitHub Actions (`windows-2025`, `pwsh`), Node 24, electron-builder 26.18.1 (NSIS), GitHub CLI (`gh`; koşucuda kurulu).

**Spec:** `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-8 satırı, K-Y8-15, "Güvenlik girdileri" 3 ve
4, "🔒 Kullanıcı adımları" 1); tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (K-YW-52).

## Global Constraints

Aşama planının "Global Constraints" bölümü aynen geçerlidir. Bu karta özgü olanlar:

- Paketli program ve kurucu geliştirme bilgisayarında ASLA çalıştırılmaz; yalnız sanal makinede. `C:\ProgramData\IlkAdim` altına bu
  bilgisayarda hiçbir şey yazılmaz.
- Jetonun DEĞERİ hiçbir çıktıya, günlüğe, teste, belgeye ve brief'e yazılmaz; yalnız adı yazılır: `DAGITIM_JETONU`. Kullanıcı
  değeri GitHub'a kendisi yazar; Claude görmez ve istemez.
- Yeni npm paketi YOK. `main`e birleştirme ve push YOK; force push ve `--no-verify` yok; iş akışı deneme-yanılmayla düzeltilmez.
- Docker ve Supabase komut satırı aracı kullanılmaz. Yoruma ve canlı belgeye satır numarası yazılmaz; karar adları koda ve
  belgeye `L-3` biçiminde (tireli) yazılır (satır atıf aracı `L` + iki rakamı satır numarası sayar).

## Kanıt (lider ölçümü, 2026-12-21, HEAD `6c550447`)

1. **Yayım hattı yok.** `.github/workflows` altında tek dosya: `saas-ci.yml`. `apps/desktop/package.json` `paket` betiği
   `electron-builder --win --publish never`; `electron-builder.yml` `publish` bloğu `kariazep` / `ilk-adim-kurulum`.
2. **Dağıtım deposu henüz açılmamış.** `gh repo view kariazep/ilk-adim-kurulum` → "Could not resolve to a Repository". Kaynak
   depoda Actions gizli değeri yok (`gh secret list` boş). İkisi de 🔒 kullanıcı adımıdır.
3. **Paketleme yerelde 44 saniye.** `npm run derle` 2 sn, `npm run paket-hazirla` 1 sn (`VCREDIST surum=14.51.36231`,
   `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0`), `npm run paket` 41 sn. Çıktı `.bin/paket`: `IlkAdim-Kurulum-0.9.0.exe`
   (159 916 142 bayt), `.exe.blockmap`, `latest.yml` (`version`, `path`, `sha512`, `size`).
4. **Koşucu.** `ci` koşusu 50813859922'nin günlüğü: `Image: windows-2025-vs2026`, sürüm `20261213.340.1`. İmaj belgesi: Visual
   Studio Enterprise 2026 18.13 (`C:\Program Files\Microsoft Visual Studio\18\Enterprise`), GitHub CLI 2.107.0, .NET Framework
   4.8.1. `paket-hazirla` Visual C++ dosyalarını `Microsoft Visual Studio\*\*\VC\Redist\MSVC\<sürüm>` kalıbıyla arar ve 14.51'den
   eskiyi reddeder (`vcRedistSec`). Koşucudaki klasörün sürümü ÖLÇÜLMEDİ (belgede yalnız kurulu çalışma zamanı 14.52 yazıyor);
   ilk yayım koşusunda `VCREDIST surum=` satırıyla ölçülür (Review Focus 4).
5. **Nöbetçi derlemesi koşucuda çalışıyor.** `ci` koşusunun `İkililer` adımı `npm run nobetci-derle` içerir ve yeşildir
   (Windows'un kendi C# derleyicisi).
6. **Eylemler ana sürüm etiketiyle yazılı** (`saas-ci.yml`: `actions/checkout@v7`, `actions/setup-node@v7`, `actions/cache@v6`,
   `actions/upload-artifact@v7`, `denoland/setup-deno@v2`); commit özetiyle sabitleme Y8-7'de bu karta bırakılmıştı. Bugünkü
   özetler (`gh api repos/<depo>/commits/<etiket>`): A3 tablosu.
7. **`ci` etiket push'unda koşmaz.** `saas-ci.yml` yalnız `pull_request` ve `push: branches: [dev]` ile tetiklenir.
8. **Sürüm notu programda görünür.** Güncelleyici notu dağıtım deposundaki sürümün açıklamasından alır; program onu düz metne
   çevirir ve en çok 4 000 karakter gösterir (`src/cekirdek/guncelleme/notlar.ts`). Not için depoda kaynak dosya yok.
9. **Sanal makine betiği kurucuyu sabit yerden alır:** `.bin\paket\IlkAdim-Kurulum-<sürüm>.exe` (`vm-kabul.ps1`). CI'nın kurucusu
   bu klasöre konursa betik değişmeden K-1 koşar.

## Kullanıcı kararları

- **K-Y8-33 = (a) (2026-12-21) — İlk deneme sürümünün notu.** Programın Güncelleme sayfasında görünecek metin. Öneri (a):
  "Deneme sürümü. Kurulum ve güncelleme denemeleri için hazırlandı; okullara dağıtılmaz." (b) Kendi metnin.

## Lider kararları (itiraz yoksa bağlayıcı)

- **L-1 — Aynı sürüm ikinci kez gelirse hat kırmızı durur.** Dağıtım deposunda `v<sürüm>` adlı bir sürüm (taslak ya da
  yayımlanmış) varsa ön denetim paketlemeye girmeden `YAYIM_HATA surum-var` ile biter; var olana dokunulmaz. Yenisini almak için
  ya sürüm numarası yükseltilir ya da taslak elle silinir (rehberde).
- **L-2 — Sürüm adı.** Dağıtım deposunda sürümün etiketi `v<sürüm>` (güncelleyicinin aradığı ad), başlığı `İLK ADIM <sürüm>`.
  `deneme-*` etiketi yalnız kaynak depoda hattı başlatır; dağıtım deposuna taşınmaz. Deneme etiketi `deneme-<sürüm>` ya da
  `deneme-<sürüm>-<sayı>` biçimindedir (yeniden deneme için etiket silinmez, sayı eklenir); sürüm bölümü `package.json`
  sürümüne eşit olmak zorundadır.
- **L-3 — Jeton yalnız iki adımda.** `DAGITIM_JETONU` yalnız `Ön denetim` ve `Taslak sürüm` adımlarının ortamına `GH_TOKEN`
  adıyla verilir; bu iki adım yalnız `node arac/yayim.ts …` koşar. `npm ci`, derleme ve paketleme adımları jetonu görmez.
  İş akışının kendi izni `contents: read`dir; `checkout` kimlik bilgisini diskte bırakmaz (`persist-credentials: false`).
- **L-4 — Hatta önbellek yok.** Yayım işi `actions/cache` ve `setup-node` önbelleği kullanmaz: her şey her koşuda indirilir ve
  özetle doğrulanır. Bedeli yaklaşık bir dakika.
- **L-5 — Hat testleri yeniden koşmaz.** Aynı commit `dev`e push'ta `ci`dan geçmiştir; yayımın kapısı sanal makine turu ve
  kullanıcının düğmesidir. Hat yalnız derler, denetler, yükler.
- **L-6 — Eylemler tam commit özetiyle yazılır** (iki iş akışında da), yanında sürüm yorumu durur (`# v7.0.1`). Bekçiler ana
  sürüm etiketiyle yazımı ihlal sayar.
- **L-7 — Yükleme `gh` ile, electron-builder ile değil.** electron-builder var olan taslağın üstüne yazabildiği için `--publish
  never` kalır; taslağı araç açar ve açtıktan sonra doğrular.
- **L-8 — Koşu bütçesi.** Yayım hattı için en çok 3 koşu (aynı sürümün ikinci kez denenmesi ölçümü bunlardan biridir). Kırmızı
  çıkarsa deneme-yanılma yok: neden günlükten çıkarılır, düzeltme yeni onayla yapılır. Kestirim: yayım koşusu ≈ 10 dakika ≈
  0,10 $; `dev` push'unun başlattığı `ci` ≈ 0,59 $.
- **L-9 — Sanal makine.** Bu kartta yalnız K-1 koşar (kurulum, ilk açılış, veri kökü izin denetimi) ve CI'nın kurucusuyla
  koşar; Y8-7b'nin L-17 notu böylece karşılanır. On yedi senaryoluk tam tur Y8-10'un işidir.
- **L-10 — Taslak silinmez.** Deneme taslağı Y8-10'a dek dağıtım deposunda taslak olarak kalır (programdan görünmez).

## Sapmalar (aşama planına göre; onayda geçerli olur)

1. İki paket (planda tek): hat ve belgeler ayrı; dosyalar çakışmaz.
2. Hat testleri yeniden koşmaz (L-5) ve önbellek kullanmaz (L-4).
3. Dağıtım deposundaki sürüm etiketi `v<sürüm>`dir; planın "`deneme-0.9.0` etiketiyle taslak sürüm" sözü kaynak depodaki
   başlatıcı etiketi anlatır (L-2).
4. Sanal makinede yalnız K-1 (planla aynı), `vm-kabul.ps1` değişmez: lider CI'nın kurucusunu `.bin\paket` klasörüne koyar.

## Arayüzler

**A1 — `.github/workflows/yayim.yml`** (adı `yayim`). Tetikleyici yalnız `push` → `branches: [main]` ve `tags: ['deneme-*']`.
`permissions: contents: read`. `concurrency: group: yayim`, `cancel-in-progress: false`. Tek iş `yayim`: `runs-on: windows-2025`,
`timeout-minutes: 30`, kabuk `pwsh`. Adımlar, bu adlarla ve bu sırayla; hiçbiri `if:` ya da `continue-on-error` taşımaz:

| # | Ad | Klasör | Koşan | Ortam |
|---|---|---|---|---|
| 1 | `Kaynak` | — | `actions/checkout` (A3 özeti), `persist-credentials: false` | — |
| 2 | `Node` | — | `actions/setup-node` (A3 özeti), `node-version: 24`, önbellek yok | — |
| 3 | `Ön denetim` | `apps/desktop` | `node arac/yayim.ts on-denetim` | `GH_TOKEN: ${{ secrets.DAGITIM_JETONU }}` |
| 4 | `Arayüz derlemesi` | `apps/web` | `npm ci && npm run build` | — |
| 5 | `Masaüstü bağımlılıkları` | `apps/desktop` | `npm ci` | — |
| 6 | `İkililer` | `apps/desktop` | `npm run indir && npm run nobetci-derle` | — |
| 7 | `Paketleme` | `apps/desktop` | `npm run derle && npm run paket-hazirla && npm run paket` | — |
| 8 | `Taslak sürüm` | `apps/desktop` | `node arac/yayim.ts taslak` | `GH_TOKEN: ${{ secrets.DAGITIM_JETONU }}` |

`run:` satırlarında `${{ … }}` yoktur (araç dalı ve etiketi `GITHUB_REF` ortam değişkeninden okur).

**A2 — `apps/desktop/arac/yayim.ts` ve `yayim-kurallari.ts`.** Yalnız Node'un kendi modüllerini ve depodaki `.ts` dosyalarını
ithal eder (`Ön denetim` `npm ci`dan önce koşar). Depo adı `src/cekirdek/guncelleme/depo.ts` `GUNCELLEME_DEPOSU`ndan gelir.
`gh` çağrıları tek bir işlevden geçer ve testte sahtesi verilir (araç testte ağa çıkmaz).

Saf kurallar (`yayim-kurallari.ts`; hata `Error`, iletisi neden adıdır):

- `hedefSurum(ref: string, paketSurumu: string): { surum: string; tur: 'deneme' | 'ana' }` — `refs/heads/main` → `ana`;
  `refs/tags/deneme-<a.b.c>` ve `refs/tags/deneme-<a.b.c>-<sayı>` → `deneme`; başka her şey `ref-izinsiz`. Sürüm `a.b.c`
  (yalnız rakam) değilse `surum-gecersiz`; etiketteki sürüm paket sürümünden farklıysa `etiket-surum-uyusmuyor`.
- `surumNotu(metin: string, surum: string): string` — `apps/desktop/surum-notlari.md` içinde `## <sürüm>` başlığından sonraki
  başlığa dek olan bölüm, baştaki ve sondaki boşluklar atılmış. Bölüm yoksa ya da boşsa `not-yok`; 4 000 karakteri aşıyorsa
  `not-uzun`.
- `surumVarMi(surumler: ReadonlyArray<{ tag_name: string }>, surum: string): boolean` — `v<sürüm>` adlı kayıt var mı.
- `latestYmlCoz(metin: string): { surum: string; dosya: string; sha512: string; boyut: number }` — `version`, `path`, en üst
  düzey `sha512` ve `files` altındaki `size`; eksik ya da biçimsiz alan `latest-bozuk`.
- `varlikAdlari(surum: string): readonly [string, string, string]` — `IlkAdim-Kurulum-<sürüm>.exe`, aynı adın `.blockmap`'i,
  `latest.yml`.
- `gizle(metin: string, gizli: string | undefined): string` — `gizli` boş değilse metindeki her geçişi `***` yapar.

Komutlar (son satır sonuçtur; hata nedenleri aşağıdaki adlardan biridir, çıkış kodu 1):

- `on-denetim` → `YAYIM_DENETIM_OK surum=<s> tur=<deneme|ana>`. Sıra: `GH_TOKEN` boşsa `jeton-yok` · `hedefSurum` ·
  `surumNotu` · dağıtım deposunun sürüm listesi okunamazsa `depo-erisim` · `surumVarMi` doğruysa `surum-var`.
- `taslak` → önce `.bin/paket` içinde üç varlık aranır (`paket-eksik <ad>`), `latest.yml` kurucuyla karşılaştırılır (sürüm, ad,
  boyut, SHA-512; uymazsa `latest-uyusmuyor`), `YAYIM_OZET dosya=<ad> sha256=<hex> boyut=<n>` yazılır; sürüm listesi yeniden
  okunur (`surum-var`); `gh release create v<s> <üç dosya> --repo <depo> --draft --title "İLK ADIM <s>" --notes-file <geçici
  dosya>` koşulur (`yukleme-hatasi`); liste yeniden okunur ve kayıt doğrulanır: taslak, tam üç varlık, adlar ve boyutlar aynı
  (değilse `dogrulama`). Sonuç: `YAYIM_OK surum=<s> taslak=true varlik=3`.
- Hata satırı `YAYIM_HATA <neden>`dir. `gh`nin hata çıktısı yalnız `gizle` ile temizlenerek ve en çok 300 karakter yazılır.
  Araç `GH_TOKEN`i hiçbir yere yazmaz, komut satırı argümanı olarak vermez.

**A3 — Eylem özetleri** (iki iş akışında da bu yazım; ölçüm 2026-12-21):

| Eylem | Özet | Yorum |
|---|---|---|
| `actions/checkout` | `3d3c42e5aac5ba805825da76410c181273ba90b1` | `# v7.0.1` |
| `actions/setup-node` | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` | `# v7.2.0` |
| `actions/cache` | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` | `# v6.1.0` |
| `actions/upload-artifact` | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` | `# v7.0.2` |
| `denoland/setup-deno` | `22d081ff2d3a40755e97629de92e3bcbfa7cf2ed` | `# v2.0.5` |

**A4 — `apps/desktop/surum-notlari.md`.** Her sürüm için `## <sürüm>` başlığı ve altında düz Türkçe metin (yöneticinin
okuyacağı dil; teknik terim yok). İlk kayıt `## 0.9.0` ve K-Y8-33'te onaylanan metin.

## Ortak kurallar (her brief'e girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosyalarına dokunursun; başka dosya
  gerekiyorsa ya da bir şey belirsizse durur, lidere sorarsın.
- Depo dosyaları yalnız Edit aracıyla değişir (yeni dosya Write ile). Commit, dal değişikliği, etiket, push, `npm install`,
  `npm run build`, `npm run e2e`, `npm run paket` ve tam `vitest` yok. Alt ajan, iş akışı, yeni oturum yok. `.claude` altına yazılmaz.
- `gh` ile GitHub'a YAZAN hiçbir komut koşulmaz (sürüm, etiket, gizli değer, depo); araç testte `gh`yi çağırmaz.
- Docker ve Supabase komut satırı aracı kullanılmaz. Electron açılmaz; kurucu ve paketli program çalıştırılmaz. Sistem ayarı
  değiştirilmez.
- Yoruma ve canlı belgeye satır numarası yazılmaz; karar adı `L-3` biçiminde yazılır. Gizli değer hiçbir çıktıya yazılmaz.
- Graphify: `graphify-out/graph.json` varsa ilk aramadan önce `graphify query "<soru>"` koşulur; işçi `graphify update` koşmaz.
- Rapor: değişen dosyaların tam listesi + her kabul satırı için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Paketler (dosyalar çakışmaz; ikisi birlikte koşar)

### P1 — hat, araç ve bekçiler (efor `high`)

**Dosyalar:** `.github/workflows/yayim.yml` (YENİ) · `.github/workflows/saas-ci.yml` (yalnız `uses:` satırları) ·
`apps/desktop/arac/yayim.ts` (YENİ) · `apps/desktop/arac/yayim-kurallari.ts` (YENİ) · `apps/desktop/surum-notlari.md` (YENİ) ·
`apps/desktop/tests/yayim-kurallari.test.ts` (YENİ) · `apps/desktop/tests/yayim-araci.test.ts` (YENİ) ·
`apps/desktop/tests/yayim-bekcisi.test.ts` (YENİ) · `apps/desktop/tests/ci-bekcisi.test.ts` (yalnız eylem kuralı).

**İş:** A1 – A4 ve L-1 – L-7. Testler önce yazılır ve KIRMIZI görülür. `yayim-bekcisi` `ci-bekcisi`nin yöntemini izler: dosya
metin olarak okunur, saf `denetle` işlevi gerçek dosyada ihlal üretmez, her kural için gerçek dosyadan bozulmuş örnek ihlal üretir.

`yayim-bekcisi` kuralları: tetikleyici tam A1'deki gibi (`pull_request`, `pull_request_target`, `workflow_dispatch`, `schedule`
yok) · izin yalnız `contents: read` · tek iş, `windows-2025`, `timeout-minutes: 30` · `concurrency` A1'deki gibi · adım adları ve
sırası A1 · `secrets.` tam iki kez geçer, ikisi de `secrets.DAGITIM_JETONU`, ikisi de `GH_TOKEN` olarak ve yalnız `Ön denetim`
ile `Taslak sürüm` adımlarında; bu iki adımın `run` satırı tam A1'deki komuttur · `github.token` ve `GITHUB_TOKEN` geçmez ·
`run:` satırlarında `${{` yok · `if:`, `continue-on-error`, `|| true`, `actions/cache`, `cache:`, `--publish`, `electron-builder`
geçmez · `Kaynak` adımı `persist-credentials: false` taşır · her `uses:` A3'teki özet ve yorumla yazılıdır, eylemler yalnız
`actions/checkout` ve `actions/setup-node` · her `npm run <ad>` adımın klasöründeki `package.json`da vardır · sekme karakteri yok.
`ci-bekcisi`nde eylem kuralı A3 yazımına geçer (beş eylem, özet + yorum); ana sürüm etiketiyle yazım ihlaldir.

| Kabul | Komut (`apps/desktop`) | Beklenen |
|---|---|---|
| YH-1 | `npx vitest run tests/yayim-kurallari.test.ts` (ürün dosyaları yazılmadan önce) | KIRMIZI (rapora çıktı özeti) |
| YH-2 | `npx vitest run tests/yayim-kurallari.test.ts` | tümü geçer. Zorunlu iddialar: `refs/tags/deneme-0.9.0` ve `-2` ekli hâli → `deneme`; `refs/heads/main` → `ana`; `refs/heads/dev`, `refs/tags/v0.9.0`, `refs/tags/deneme-0.9` → hata; etiket `0.9.1`, paket `0.9.0` → `etiket-surum-uyusmuyor`; not bölümü yok / boş → `not-yok`; 4 001 karakter → `not-uzun`; gerçek `surum-notlari.md` `package.json` sürümü için not verir; `latestYmlCoz` gerçek biçimli örneği çözer, alanı eksik örnekte `latest-bozuk`; `gizle` değeri `***` yapar, boş gizlide metni değiştirmez |
| YH-3 | `npx vitest run tests/yayim-araci.test.ts` | tümü geçer (sahte `gh` ile, geçici klasörde). Zorunlu iddialar: jeton boş → `jeton-yok` ve `gh` hiç çağrılmaz; liste okunamaz → `depo-erisim`; listede `v<sürüm>` var → `surum-var` ve `release create` çağrılmaz; varlık eksik → `paket-eksik`; `latest.yml` boyutu ya da özeti kurucuya uymaz → `latest-uyusmuyor`; yükleme sonrası listede iki varlık → `dogrulama`; mutlu yol → `YAYIM_OK …` ve `release create` argümanlarında `--draft` var, jeton değeri yok; `gh` hata çıktısı jeton değerini içerirse yazılan satırda `***` |
| YH-4 | `npx vitest run tests/yayim-bekcisi.test.ts tests/ci-bekcisi.test.ts` | tümü geçer; her yeni kural için bozma örneği vardır |
| YH-5 | `npm run typecheck` · `npm run lint` | çıkış 0 |
| YH-6 | kök: `git grep -n "uses: .*@v[0-9]" -- .github` | 0 satır |
| YH-7 | `apps/web`: `npx vitest run tests/bulut-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts` · kök: satır atıf üç kip | tümü geçer; `"isaretsiz":0` |
| YH-8 | kök: `git diff --stat -- apps/desktop/src apps/web/src supabase` | boş (ürün kodu değişmez) |

### P2 — belgeler (efor `medium`)

**Dosyalar:** `docs/runbooks/yayimlama.md` (YENİ) · `README.md` (yalnız CI / yayım bölümü) · `apps/desktop/README.md` (yalnız
"Betikler", "Araçlar" ve yeni "Yayım hattı" bölümü) · `teknik-mimari.md` (yalnız §12'nin iş akışı ve yayım alt bölümleri ile
§21'de yayım hattını "Y8-8'de gelecek" diye anan cümleler).

**İş:** Belgeler A1 – A4 ve L-1 – L-10'u anlatır; kod P1'indir, P2 kod dosyasına dokunmaz ve kartta yazmayan davranış uydurmaz.
`yayimlama.md` geliştirici olmayan kullanıcı için yazılır: sade Türkçe, her adımda nereye tıklanacağı. Başlıkları: "Ne zaman
kullanılır" · "Yayımdan önce" (sürüm numarası, sürüm notu) · "Deneme sürümü" (etiket) · "Asıl sürüm" (`main`) · "Hattın sonucunu
okuma" (sonuç satırları ve hata nedenleri tablosu) · "Sanal makine turu" · "Yayımlama düğmesi" · "Geri alma" (taslağı silme;
yayımlanmış sürüm geri çekilmez, düzeltme daha yüksek numaralı sürümle gider — eski sürüme düşürme kapalıdır) · "Jetonun
yenilenmesi" · "Hesap güvenliği" (iki adımlı giriş).

| Kabul | Komut (kök) | Beklenen |
|---|---|---|
| YB-1 | `grep -c "^## " docs/runbooks/yayimlama.md` | 10 (yukarıdaki başlıklar, bu sırayla) |
| YB-2 | `grep -c -e YAYIM_HATA -e surum-var -e jeton-yok -e depo-erisim -e etiket-surum-uyusmuyor -e not-yok docs/runbooks/yayimlama.md` | ≥ 6 (A2'deki hata nedenlerinin hepsi tabloda) |
| YB-3 | `git grep -n -e ghp_ -e github_pat_ -- docs/runbooks README.md apps/desktop/README.md teknik-mimari.md` | 0 satır |
| YB-4 | `git grep -n -e "Y8-8'de" -e "Y8-8'in yayım hattıdır" -e "yayım hattı Y8'de gelir" -- README.md apps/desktop/README.md teknik-mimari.md` | 0 satır; §19 Karar Kaydı satırlarında ya da tarihçe notlarında kalan varsa raporda tek tek gerekçesiyle sayılır |
| YB-5 | satır atıf üç kip · `apps/web`: `npx vitest run tests/satir-atif-bekcisi.test.ts tests/audit-katalog-dokuman-paritesi.test.ts` | `"isaretsiz":0`; tümü geçer |

## Review Focus (lider denetimi; her biri P1'in zorunlu testidir)

1. **Jeton yok ya da süresi dolmuş.** Hat paketlemeye girmeden, adıyla söylenen nedenle durmalı (`jeton-yok`, `depo-erisim`).
2. **Yükleme yarıda kalır** (taslak açıldı, dosyalardan biri gitmedi). Koşu `dogrulama` ile kırmızı olmalı; sonraki koşu
   `surum-var` demeli; rehber taslağın nasıl silineceğini anlatmalı.
3. **Etiket sürümle uyuşmuyor ya da sürüm notu yazılmamış.** Paketlemeden önce durmalı.
4. **Koşucuda Visual C++ klasörü yok ya da eski.** `Paketleme` adımı `PAKET_HATA vcredist-…` ile kırmızı olur; `Taslak sürüm`
   koşmaz (adımlar `if:` taşımaz). Kodla çözülmez; ilk koşuda ölçülür, kırmızıysa L-8.
5. **Aynı etiket yeniden çalıştırılır.** Var olan taslağa dokunulmamalı (varlık kimlikleri ve güncellenme zamanı aynı kalır).

## Lider adımları

1. Onaydan sonra iki oturumu aç (Opus 5.5; P1 `high`, P2 `medium`); `get_session` ile doğrula.
2. Raporları oku; `git diff`, `git status --porcelain` ile sahipliği ölç; YH-1 … YH-8 ve YB-1 … YB-5'i kendin koş.
3. Kapılar (işçiler boşta): `apps/web` `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build` · `apps/desktop`
   `npm run typecheck`, `npm run lint`, `npx vitest run`, gömülü pgTAP 116 / 4 957, `npm run duman`, `npm run e2e` · satır atıf
   üç kip · `graphify update .`.
4. Koşu kaydı, aşama planı, hafıza → 5 satırlık özet → commit onayı.
5. 🔒 adımlar tamamsa (`gh repo view kariazep/ilk-adim-kurulum` herkese açık ve boş değil; `gh secret list` içinde
   `DAGITIM_JETONU`): AYRI onayla `git push origin dev` (K-Y8-5 (a); `ci` koşar), sonra AYRI onayla `deneme-0.9.0` etiketi ve
   `git push origin deneme-0.9.0`. Yayım koşusu arka planda izlenir.
6. Ölçümler (hepsi karta yazılır):

| Ölçüm | Komut | Beklenen |
|---|---|---|
| YL-1 | yayım koşusunun günlüğü | `YAYIM_DENETIM_OK surum=0.9.0 tur=deneme`, `VCREDIST surum=` ≥ 14.51, `PAKET_OK … disBagimlilik=0`, `YAYIM_OK surum=0.9.0 taslak=true varlik=3`; süre ve bedel |
| YL-2 | `gh release view v0.9.0 --repo kariazep/ilk-adim-kurulum --json isDraft,assets` | taslak; üç varlık (kurucu, blockmap, `latest.yml`) |
| YL-3 | kurucu taslaktan scratch klasörüne indirilir (ayrı onay: dosya adı, kaynak, boyut söylenir); `sha256sum` ve SHA-512 | SHA-256 = günlükteki `YAYIM_OZET`; SHA-512 = taslaktaki `latest.yml` |
| YL-4 | oturum açmadan: `curl` ile `api.github.com/repos/kariazep/ilk-adim-kurulum/releases/latest` ve `…/releases/download/v0.9.0/latest.yml` | ikisi de 404 (taslak programdan görünmez) |
| YL-5 | `gh run view <koşu> --log` içinde jeton kalıbı araması (`github_pat_`, `ghp_`) | 0 satır |
| YL-6 | `gh run rerun <koşu>` (aynı etiket ikinci kez) | `Ön denetim` `YAYIM_HATA surum-var` ile kırmızı; taslağın varlık kimlikleri değişmedi |
| YL-7 | `ci` koşusu (push) | yeşil; eylemler özetle çözüldü |
| YL-8 | sanal makine: CI'nın kurucusu `.bin\paket` klasörüne konur, `vm-kabul.ps1 -Senaryo K-1` (önce haber verilir, boş bellek ≥ 11 GB, 22:45 – 00:00 arasında başlatılmaz) | `KABUL senaryo=K-1 sonuc=gecti`; `durum=Off kontrolNoktalari=temiz` |

7. Kapanış: CLAUDE.md (geçiş takvimi "yayım hattı Y8-8'de" notu, "Hesap/altyapı durumu" Actions satırı ve bekleyen 🔒
   listesi), teknik-mimari §19 satırı — ayrı belge commit'i, ayrı onay.

## 🔒 Kullanıcı adımları (kod yazılırken yapılabilir; adım 5'ten önce bitmiş olmalı)

1. **İki adımlı giriş.** github.com → sağ üstte profil resmi → **Settings** → soldan **Password and authentication** →
   "Two-factor authentication" bölümünde **Enabled** yazmalı. Yazmıyorsa **Enable two-factor authentication** ile açılır.
2. **Dağıtım deposu.** github.com → sağ üstte **+** → **New repository** → Repository name: `ilk-adim-kurulum` → **Public**
   seçili → **Add a README file** işaretli (depo boş olursa taslak sürüm açılamaz) → **Create repository**. Bu depoya kod ve
   okul verisi girmez; yalnız kurulum dosyaları durur.
3. **Jeton.** github.com → profil resmi → **Settings** → en altta **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**. Token name: `ilk-adim-dagitim` · Expiration: **90 days** · Repository
   access: **Only select repositories** → yalnız `ilk-adim-kurulum` · Permissions → Repository permissions → **Contents:
   Read and write** (başka izin verilmez) → **Generate token** → çıkan değeri kopyala.
4. **Jetonu projeye yaz.** Kaynak depo (`Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi`) → **Settings** → soldan **Secrets and
   variables** → **Actions** → **New repository secret** → Name: `DAGITIM_JETONU` · Secret: kopyaladığın değer → **Add secret**.
   Değeri sohbete yapıştırma; bana yalnız "yazdım" demen yeter. Jeton 90 gün sonra biter; yenilemesi rehberde anlatılır.

## Kapsam dışı (devir)

- Asıl sürümün yayımlanması ve "Publish release" düğmesi: Y8-10 (kullanıcı adımı).
- Kurucunun imzalanması ve simge: Y9 (K-Y8-18).
- On yedi senaryoluk sanal makine turu CI'nın kurucusuyla: Y8-10.
- Koşucudaki Visual C++ sürümü yereldekinden farklı olabilir (14.51 ve üstü kabul edilir); sürüm sabitleme bu kartta yok.
- Y8-7 ve Y8-7b kartlarının kapsam dışı listeleri aynen sürer.

## Koşu kaydı

- **Onay (2026-12-21).** Kullanıcı: "Onaylıyorum" — iki paket, K-Y8-33 = (a), dört sapma.
- **Oturumlar (ikisi birlikte, 18:31; `get_session` ile doğrulandı: model `claude-opus-5-5`).** P1
  `local_ecc76dc8-3ebe-43d1-a642-dff27b7e861b` (efor `high`) · P2 `local_ada19a9c-1fa5-4141-8bff-3376321b6dcb` (efor `medium`).
  Klasör ve `dev` dalı paylaşılır; dosya listeleri çakışmaz.
- **Raporlar (ikisi de ilk turda bitti).**
  - **P1:** 9 dosya. `yayim.yml` A1 ile birebir; `saas-ci.yml`de yalnız 7 `uses:` satırı değişti. Testler: `yayim-kurallari`
    31, `yayim-araci` 24, `yayim-bekcisi` 49, `ci-bekcisi` 48. YH-1 kırmızısı görüldü (`Cannot find module`). Araçta kartta
    olmayan bir neden var: `komut-bilinmiyor` (tanınmayan komut; iş akışından üretilemez). İşçi A3 özetlerini yalnız okuyan
    `gh api` ile yeniden ölçtü: beşi de aynı. YH-6'da `git grep --untracked` gerekti (`yayim.yml` henüz izlenmiyordu).
  - **P2:** 4 dosya. Rehber on başlıklı; hata tablosunda on üç neden. `teknik-mimari.md`de yeni §12.5, §12.1'de eylem özetleri
    tablosu, §12.3'te bedel revizyonu, §21.9 ve §21.20'de gelecek zamanlı cümleler güncellendi. Kart düzeltmesi: YB-5'teki test
    yolu `tests/shared/audit-katalog-dokuman-paritesi.test.ts` olmalıydı (işçi doğru yolla koştu). Rehbere karttakilere ek iki
    yalnız okuyan komut girdi (`gh release download`, `Get-FileHash`) ve GitHub arayüzünden üç ayrıntı (ön sürüm kutusu, taslağı
    silme, jeton silme) — arayüz adımları kullanıcının ekranında doğrulanmadı.
- **Lider okuması.** `git status --porcelain`: P1 9, P2 4, lider 2 (kart, aşama planı) — paket dışı dosya yok. `yayim.ts`
  satır satır okundu: jeton yalnız ortamdan `gh`ye geçer, argüman olmaz; her çıktı satırı `gizle`den geçer ve gizleme kesmeden
  önce yapılır; yükleme öncesi ve sonrası liste yeniden okunur; var olan kayda yazan çağrı yok. Rehberde ekran adları koda karşı
  ölçüldü ("Güncelle ve yeniden başlat" düğmesi, Ayarlar → Okul → Güncelleme). **Geri gönderim 1 (P2, küçük):** rehberde
  "jetonun izni yalnız dosya yüklemeyedir" cümlesi yanlıştı (izin deponun içeriğine yazmadır); tek cümle düzeltmesi istendi.
  İşçi aynı turda düzeltti; lider cümleyi dosyada okudu, başlık sayısı 10, belge kipi `"isaretsiz":0`.
- **Kabul ölçütleri (lider koştu, 18:00 – 18:05).** YH-2 31/31 · YH-3 24/24 · YH-4 97/97 (yayım bekçisi 49, CI bekçisi 48) ·
  YH-5 `typecheck` 0, `lint` 0 · YH-6 0 satır (`--untracked` ile) · YH-7 satır atıf üç kipte `"isaretsiz":0` · YH-8 boş ·
  YB-1 10 · YB-2 11 · YB-3 0 · YB-4 0 · YB-5 satır atıf 0, web testleri tam koşuda yeşil. Yeni dosyaların hepsinde jeton kalıbı
  (`ghp_`, `github_pat_`) 0. YH-1 kırmızısı yalnız işçinin raporundadır (lider yeniden üretmedi).
- **Kapılar (lider, 18:05 – 19:58).** Web: `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 411 dosya 7 516/7 516 ·
  `npm run build` 0. Masaüstü: `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 107 dosya 2 070/2 070 · gömülü pgTAP
  `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0` · `DUMAN_OK electron=45.7.0` · koşu sonunda
  süreç 0 · `graphify update .` koşuldu.
- **Pencere testleri: tam koşu 199/201, düşen iki test tek başına 2/2.** `npm run e2e` (19:07 – 19:50, 43,6 dk) K-11 ve K-12'de
  (iki kura testi) düştü; ikisi de `kuraKur` akışının aynı adımında: `SURUCU_HATA adim=13 islem=sec neden=secenek-yok`
  (başvuru formunda doğum yılı seçimi). Sayfa dökümünde 2022 seçeneği listede duruyordu; sürücü açılır listenin öğesini süresi
  içinde bulamadı. Aynı iki test 19:52 – 19:58'de tek başına koşuldu: 2/2 geçti (5,8 dk). Y8-8 ürün koduna, bu test dosyasına ve
  sürücü betiğine dokunmadı (YH-8 boş); aynı testler bugünkü 15:00 koşusunda geçmişti ve aynı tarih seçiciyi kullanan K-10 bu
  koşuda da geçti. **Neden kanıtlanmadı** (kestirim: sürücü gerçek pencereyle çalışır, o dakikalarda odak başka pencereye
  geçmiş olabilir). Tam koşu yeşili alınmadı; devir olarak yazıldı.
- **Commit.** Kullanıcı: "Evet, commit at" → yerel commit `0703ea37` (15 dosya; `dev` origin'in 2 commit önünde: `6c550447`,
  `0703ea37`). Push edilmedi.
- **Commit sonrası güvenlik incelemesi bulgusu (otomatik inceleme, orta düzey; lider okudu: GEÇERLİ).** `Taslak sürüm` adımı
  jetonu, `npm ci`, derleme ve paketleme adımlarının koştuğu AYNI işte ve aynı diskte alıyor. L-3 jetonu yalnız iki adımın
  ortamına veriyor ama önceki adımlarda koşan üçüncü taraf kod (paket kurulum betikleri, paketleyici) diski, `PATH`i ve sonraki
  adımların ortamını değiştirebilir: `arac/yayim.ts`i ya da `gh`yi değiştiren bir bağımlılık jetonu ele geçirir. Jeton dağıtım
  deposunun içeriğine yazar; yani yayımlanmış bir sürümün dosyaları da değiştirilebilir — sanal makine turu ve yayımlama düğmesi
  atlanmış olur. Push ve etiket atılmadı, jeton henüz yok: açık hiçbir yerde koşmadı. Düzeltme aşağıdaki ek pakettir
  (**ONAYLI 2026-12-21** — kullanıcı: "Onaylıyorum"; iki işçi oturumuna geri gönderildi).
- **Ek paket — yükleme ayrı işte (L-3'ün düzeltilmiş hâli).** İş akışı iki işe bölünür:
  - `derleme` (`windows-2025`, 30 dk): `Kaynak` · `Node` · `Ön denetim` (jeton; üçüncü taraf kod koşmadan ÖNCE, taze çıkarılmış
    depoda) · `Arayüz derlemesi` · `Masaüstü bağımlılıkları` · `İkililer` · `Paketleme` · `Paket çıktısı`
    (`actions/upload-artifact` `cf430e030ddbb5b0abf93d22962f4752f3646cd9` `# v7.0.2`; ad `kurucu`; yalnız üç varlık;
    `if-no-files-found: error`, `retention-days: 1`, `compression-level: 0`).
  - `taslak` (`needs: derleme`, `windows-2025`, 10 dk): `Kaynak` (`persist-credentials: false`) · `Node` (24, önbellek yok) ·
    `Paket çıktısını al` (`actions/download-artifact` `9000827ccba6bdab643e8b6fd33ac0654aef8333` `# v8.0.2`; ad `kurucu`; hedef
    `apps/desktop/.bin/paket`) · `Taslak sürüm` (`node arac/yayim.ts taslak`, jeton). Bu işte `npm` HİÇ koşmaz: jetonu gören
    adımdan önce yalnız özetle sabitlenmiş üç eylem koşar; iş derlemenin diskini görmez, yalnız üç dosyayı alır.
  - İnceleme iki şey daha önerdi; ikisi de alınmadı: `gh`yi tam yoluyla çağırmak (ayrı işte `PATH`i değiştirecek üçüncü taraf
    kod koşmadığı için gereksiz) ve onay isteyen GitHub ortamı (özel depoda ücretsiz planda yok; insan kapısı zaten yayımlama
    düğmesi).
  - Dosyalar: P1 oturumuna `.github/workflows/yayim.yml`, `apps/desktop/tests/yayim-bekcisi.test.ts`; P2 oturumuna
    `docs/runbooks/yayimlama.md`, `apps/desktop/README.md`, `teknik-mimari.md` (§12.1 özet tablosu, §12.3, §12.5). Araç
    (`yayim.ts`) değişmez.
  - Kabul: `npx vitest run tests/yayim-bekcisi.test.ts tests/ci-bekcisi.test.ts` yeşil; bekçi şunları KIRMIZI görmüş olarak
    kilitler: `taslak` işinin `run:` satırlarında `npm` geçmez · `taslak` `needs: derleme` taşır · `secrets.` tam iki kez,
    biri `derleme`nin `Ön denetim`inde (ondan önce `run:` adımı yok), öbürü `taslak`ın `Taslak sürüm`ünde · `Paket çıktısı`
    yalnız üç varlık adını taşır · iki işte de `if:` ve `continue-on-error` yok. `npm run typecheck`, `npm run lint` 0; satır
    atıf üç kipte 0; rehberde adım tablosu iki işi anlatır, `grep -c "^## "` 10 kalır.
  - Bedel: yayım koşusu ≈ 2 dk uzar (ikinci koşucunun açılışı ve 160 MB'lık aktarım) ≈ +0,02 $.
  - Kalan risk (bu paketle kapanmaz, açıkça yazılır): ele geçirilmiş bir bağımlılık kurucunun KENDİSİNİ bozabilir; buna karşı
    kilit dosyası + `npm ci` ve özetle doğrulanan ikililer vardır, başka savunma yoktur.
- **Ek paketin raporları ve lider denetimi (2026-12-21, ikisi de ilk turda).**
  - **P1:** `yayim.yml` iki iş (`derleme`, `taslak`); bekçi yeniden yazıldı, 80 test. Yeni kurallar önce eski tek işli dosyaya
    karşı kırmızı görüldü (14 ihlal), sonra her kural için gerçek dosyanın tek yerini bozan örnekler eklendi. Belgeden
    doğrulananlar (yalnız okuyan `gh api`, sabitlenmiş commit'lerden): `upload-artifact` v7 ile yüklenen çıktıyı
    `download-artifact` v8 indirir; üç dosya hedef klasörün doğrudan içine iner (çıktının kökü üç yolun en küçük ortak üst
    klasörüdür); `.bin` gizli klasör sayılıp dışarıda bırakılmaz (arama kökü `.bin/paket`in kendisidir). Bekçi brief'ten sıkı:
    `taslak`ta `npm` / `npx` yorum dışı her satırda aranır, eylem adımlarının `with:` seçenekleri birebir denetlenir.
  - **P2:** rehberde adım tablosu iki kutuya göre (12 satır), başarı satırlarının hangi kutuda olduğu, iki yeni koruma maddesi
    (ayrı bilgisayar; kalan risk); masaüstü README'si ve teknik-mimari §12.1 (`download-artifact` satırı), §12.3 (kestirim
    ≈ 12 dk ≈ 0,12 $; tavan 30 + 10 dk = 0,40 $ — işçinin hesabı, iki süre sınırından), §12.5 güncellendi.
  - **Lider:** `git status --porcelain` 6 dosya (P1 2, P2 3, kart) — paket dışı yok; `apps/desktop/src`, `apps/desktop/arac`,
    `apps/web/src`, `supabase` değişmedi. `yayim.yml` satır satır okundu ve YAML olarak çözüldü: iki iş, `taslak` `needs:
    derleme`, jeton yalnız `Ön denetim` ve `Taslak sürüm` adımlarında. Kabul: dört yayım / CI test dosyası 183/183 (yayım
    bekçisi 80, CI bekçisi 48, araç 24, kurallar 31) · `typecheck` 0 · `lint` 0 · web üç bekçi 138/138 · satır atıf üç kipte
    `"isaretsiz":0` · etiketle yazılmış `uses:` 0 · jeton kalıbı 0 · rehberde başlık 10, "Sekiz adım" 0 · `teknik-mimari.md`de
    `download-artifact` 3 · iki dosyada CR 0. `graphify update .` koşuldu. Tam `vitest`, pgTAP ve pencere testleri yeniden
    KOŞULMADI (ürün kodu ve araç değişmedi; değişen yalnız iş akışı, onun bekçisi ve belgeler).
- **Ek paketin commit'i ve push.** Kullanıcı: "Evet, commit at" → yerel commit `5c7da57a` (6 dosya). 🔒 adımlar: kullanıcı
  "Kurdum, yazdım"; lider okudu — `kariazep/ilk-adim-kurulum` herkese açık, boş değil, sürüm 0; gizli değer adı
  `DAGITIM_JETONU` var (jetonun izinleri ve iki adımlı giriş lider tarafından ölçülemez). Kullanıcı: "Evet, push et" →
  `git push origin dev` (`a1d3092f..5c7da57a`; üç commit). Yayım hattı bu push'ta koşmadı (beklenen).
- **`ci` 3. koşusu 50858411458 (push, `5c7da57a`) — KIRMIZI, tek test.** `web` yeşil (13 dk; 411 dosya). `masaustu` 50 dk:
  `Birim testleri` 2 726 sn — 107 dosya, 2 099 geçti, 1 atlandı, **1 düştü**; `Gömülü pgTAP` (54 sn) ve `Duman` (48 sn) yeşil.
  Düşen: `tests/yedek-kapsayici.test.ts` YK-8, `expected 343.146495 to be less than 50` — 512 MB'lık yazma sırasında olay
  döngüsünün en uzun gecikmesi. Aynı koşudaki ölçüm satırı: yazma 4 485 ms, RSS artışı 21 MB, en uzun gecikme 343,1 ms. 2.
  koşuda aynı ölçüm 32,3 ms'ydi (sınır 50): koşucuda (2 çekirdek, dosyalar koşut) pay zaten dardı. Yerelde bugün iki tam
  koşuda geçti. Y8-8 bu teste ve yedek koduna dokunmadı (test Y8-2'den beri değişmedi). Bedel ≈ 0,58 $ (web 13 dk × 0,006 +
  masaüstü 50 dk × 0,010). Yeni yayım testleri (yayım bekçisi 80, araç 24, kurallar 31) koşucuda geçti.
- **Ek paket 2 — YK-8 koşucuya dayanıklı (ONAYLI 2026-12-21, kullanıcı: "Onaylıyorum").** Tek dosya:
  `apps/desktop/tests/yedek-kapsayici.test.ts`. `CI` ortam değişkeni ayarlıyken yalnız olay döngüsü gecikmesi iddiası
  (`enUzunGecikme` 50 ms altında) atlanır; ölçüm satırı her yerde yazılmaya devam eder, iki RSS iddiası ve öbür iddialar her
  yerde kalır, gecikme iddiası yerelde aynen kalır (lider her koşu sonunda tam `vitest` koşar). Kabul: `npx vitest run
  tests/yedek-kapsayici.test.ts` yerelde `CI` ayarsızken ve `CI=true` iken geçer; `npm run typecheck` 0, `npm run lint` 0; satır
  atıf üç kipte 0. İşçi: Y8-7b'de aynı kalıbı (`disk-sifreleme-oku`) yazan oturum, efor `high` (hata düzeltme).
- **Ek paket 2'nin raporu ve lider denetimi (ilk turda).** Değişiklik üç satır: gecikme iddiası `if (!process.env.CI)` koşuluna
  alındı, nedeni yorumda. İşçinin kırmızı kanıtı: sınır geçici olarak 0'a çekilince `CI` ayarsızken düştü (`expected
  15.679487 to be less than 0`), `CI=true` iken geçti; sınır 50'ye geri alındı. Lider: `git status --porcelain` 2 dosya (test,
  kart); diff okundu — yalnız o iddia; `npx vitest run tests/yedek-kapsayici.test.ts` `CI` ayarsız 65/65 (gecikme 10,5 ms),
  `CI=true` 65/65 (15,7 ms), ölçüm satırı iki kipte de yazıldı; `typecheck` 0, `lint` 0; satır atıf üç kipte
  `"isaretsiz":0`; `graphify update .` koşuldu. Belgelerde koşucuda atlanan iddiaların listesi yok (`disk-sifreleme-oku` da
  yazılı değil): belge değişikliği gerekmedi. Tam `vitest` yeniden koşulmadı (tek iddianın koşulu değişti).
- **Ek paket 2'nin commit'i ve push; `ci` 4. koşusu 50869440043 BAŞLAMADI.** Kullanıcı: "Evet, commit ve push" → yerel commit
  `169c7069` (2 dosya), `git push origin dev` (`5c7da57a..169c7069`). Koşu 9 saniyede "failure" bitti; iki iş de hiç
  başlamadı. GitHub'ın notu (iki işte de aynı): "The job was not started because recent account payments have failed or your
  spending limit needs to be increased." Yani hesabın Actions kotası dolmuş ya da harcama sınırı / ödeme sorunu var; kod
  koşmadı, bedel 0. Kullanım raporu liderin jetonuyla okunamıyor (`user` kapsamı ister; istenmedi). Bu engel kalkmadan `ci`
  de yayım hattı da koşmaz: 🔒 kullanıcı adımı (GitHub → Settings → Billing). Etiket atılmadı.
- **Ölçülmeyenler.** Hattın kendisi (YL-1 … YL-8): dağıtım deposu, jeton, push ve `deneme-0.9.0` etiketi olmadan koşmaz.
  Koşucudaki VC++ Redist klasörünün sürümü (Review Focus 4). Rehberdeki üç GitHub arayüz adımı.
- **Devirler.** Kura testlerinde yıl seçiminin bir kez düşmesi (yukarıda; yinelerse sürücünün `Sec` işlevi incelenir — sanal
  makine turu aynı sürücüyü kullanır) · araçtaki `komut-bilinmiyor` nedeni rehber tablosunda yok (iş akışından üretilemez) ·
  §12.2'deki eski "Y8'de silinir" notu ve §21.21'deki "izinli eylem listesi" anlatımı (P2 kapsam dışı bulgusu).
- **Kaynak depo değişti (Y8-8b, 2026-12-21 / 22).** Kaynak, geçmişsiz olarak herkese açık `kariazep/ilk-adim` deposuna
  taşındı; eski özel depo arşivlendi. Bu kartın kalan adımları yeni depoda sürdü. Kullanıcı yeni bir `DAGITIM_JETONU` üretip
  yeni depoya yazdı (eskisinin değeri bulunamadı). Bu karttaki 🔒 adım 4'ün depo adı o günün kaydıdır.
- **Ön koşul ölçümü (lider, 2026-12-22).** Dağıtım deposu herkese açık ve boş değil · `DAGITIM_JETONU` yeni depoda kayıtlı ·
  paket sürümü `0.9.0` · sürüm notu var (97 karakter) · dağıtım deposunda sürüm yok · etiket ne yerelde ne uzakta · `yayim`
  iş akışı etkin · `dev` ucu `aec337c1`, çalışma ağacı temiz · kodun `ci` kaydı yeşil (`5753bd29`; sonrası yalnız belge) ·
  yayım kural ve bekçi testleri 2 dosya 111/111.
- **Etiket ve yayım koşusu (kullanıcı: "Evet, etiketi at").** `deneme-0.9.0` → `aec337c1` (hafif etiket); yalnız etiket
  gönderildi. Koşu 50912177794 YEŞİL: `derleme` 3 dk 9 sn, `taslak` 38 sn (toplam yaklaşık 4 dakika; herkese açık depoda
  ücret yok).
- **YL-1 geçti.** Günlükte: `YAYIM_DENETIM_OK surum=0.9.0 tur=deneme` · `VCREDIST surum=14.52.37025` (≥ 14.51; Review
  Focus 4 kapandı) · `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0` · `YAYIM_OZET dosya=IlkAdim-Kurulum-0.9.0.exe
  sha256=7daabc54f30d37f89dc17c331602482324e300935270676376783ef19193f21f boyut=159914097` · `YAYIM_OK surum=0.9.0
  taslak=true varlik=3`. Yeni jeton çalışıyor.
- **YL-2 geçti.** Dağıtım deposunda `v0.9.0`: taslak, adı `İLK ADIM 0.9.0`, üç varlık — kurucu 159 914 097 bayt (günlükteki
  boyutla aynı), blockmap 165 407 bayt, `latest.yml` 347 bayt. Dağıtım deposunda etiket oluşmadı (taslak).
- **YL-4 geçti.** Oturum açmadan: `releases/latest` 404, `releases/download/v0.9.0/latest.yml` 404, sürüm listesi boş —
  taslak programdan ve dışarıdan görünmüyor.
- **YL-5 geçti.** Koşunun günlüğünde (865 satır) jeton kalıbı 0 satır.
- **YL-7 geçti.** Yeni depoda `ci` koşusu 50890336090 yeşil (`5753bd29`); eylemler commit özetiyle çözüldü.
- **YL-3 geçti (kullanıcı: "Evet, ikisini de yap").** Kurucu ve `latest.yml` taslaktan boş bir geçici klasöre indirildi
  (159 914 097 bayt; dosya çalıştırılmadı). SHA-256 günlükteki `YAYIM_OZET` değeriyle aynı; SHA-512 (base64) taslaktaki
  `latest.yml`nin iki `sha512` alanıyla aynı; `latest.yml` sürümü `0.9.0`, boyut alanı kurucunun boyutuyla aynı.
- **YL-6 geçti.** Aynı koşu yeniden başlatıldı (2. deneme): `Ön denetim` `YAYIM_HATA surum-var` ile kırmızı; sonraki adımlar
  ve `taslak` işi koşmadı. Taslağın kaydı yeniden koşudan önce ve sonra birebir aynı (sürüm kimliği, üç varlığın kimlikleri,
  boyutları ve güncellenme zamanları); dağıtım deposunda hâlâ tek sürüm var. Başarısız günlükte jeton kalıbı 0 satır.
  Not: koşu 50912177794 artık GitHub'da kırmızı görünür — istenen sonuç budur; yeşil kayıt 1. denemedir.
- **YL-8 geçti (kullanıcı: "Evet, başlat"; 2026-12-22 01:29 – 01:31).** Tur öncesi: makine `Off`, tek kontrol noktası
  `temiz`, boş bellek 14,7 GB. Yerel derlemenin aynı adlı üç dosyası `.bin\paket-yerel-yedek` klasörüne taşındı; CI'nın
  kurucusu `.bin\paket` klasörüne kondu (SHA-256 turdan önce ve sonra `YAYIM_OZET` ile aynı; bu bilgisayarda
  çalıştırılmadı). `vm-kabul.ps1 -Senaryo K-1` bağımsız süreçte koştu: `KABUL senaryo=K-1 sonuc=gecti sureSn=86` — kurulum
  çıkış kodu 0, yönetici izni istemi yok, kurulum yolu `%LOCALAPPDATA%\Programs\IlkAdim\IlkAdim.exe`, kurulum süresi
  21,3 sn; hata günlüğü boş. Tur sonrası: `VM_DURUM … durum=Off kontrolNoktalari=temiz`, artık süreç yok, bu bilgisayarda
  `C:\ProgramData\IlkAdim` yok. Yerel derleme yerine kondu, yedek klasörü kaldırıldı.
- **Hattın sekiz ölçümü de geçti (YL-1 … YL-8).** Kalan: lider adımı 7 (kapanış belgeleri; ayrı belge commit'i, ayrı
  onay). Taslak `v0.9.0` dağıtım deposunda durur; yayımlanmaz (deneme sürümüdür), silinmesi ayrı karardır.
- **Koşu kaydının commit'i.** Kullanıcı: "Evet, commit at" → yerel commit `68a03290` (yalnız bu kart).
- **Lider adımı 7 — kapanış belgeleri (kullanıcı: "Evet, hazırla"; 2026-12-22).** `CLAUDE.md`: geçiş takvimindeki "yayım hattı
  Y8-8'de" notu kapanış tarihiyle yazıldı; Actions satırına taslağın Y8-10'a dek durduğu eklendi (Actions satırının geri kalanı
  ve bekleyen 🔒 listesi Y8-8b commit'inde güncellenmişti). `teknik-mimari.md` §19: Y8-8 satırı. Aşama planı: karar
  paragrafına Y8-8'in kapanışı ve K-Y8-34 … K-Y8-41 işaretçisi. Düzeltme: yukarıdaki "silinmesi ayrı karardır" sözü eksikti —
  L-10 gereği taslak Y8-10'a dek silinmez; Y8-10'da gerçek adresten güncelleme kanıtı için kullanıcı yayımlar (aşama planı,
  kullanıcı adımı 4). **Y8-8 KAPANDI.**
