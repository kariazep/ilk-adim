# Y6-1 — Paketler ve iskelet (paket kartı)

> **DURUM: ONAYLI 2026-12-08 — kullanıcı "Onay, başlat":** kart geneli · K-Y6-14 (a) PostgreSQL 17.12.0 · "İndirme
> onayı" tablosu · lider kararları G1 … G12 itirazsız. Bu kararlar bağlayıcıdır.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> **Bağımlılık koşusu (K-G116-6):** tek paket; o sürerken başka alt oturum açılmaz. Aşama planı:
> `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-1 satırı, Global Constraints, "Paket
> onayları", "Modül yerleşimi", K-Y6-1 (a), K-Y6-5, Review Focus 4 ve 5).

**Hedef:** Depoda masaüstü kodunun evi kurulur: `apps/desktop/` paketi onaylı paketlerle, tip denetimi + lint + test
düzeniyle, ikilileri özet denetimiyle indiren araçla ve boş pencere açıp kapanan en küçük Electron ana süreciyle. Bu
koşunun sonunda ürün davranışı YOKTUR; Y6-2 … Y6-8 bu iskeletin üstüne yazar.

**Yaklaşım:** Tek paket (P1). Sıra: önce `apps/web` bekçileri yeni klasörü görecek biçimde genişletilir (kör-tarama
sigortaları KIRMIZI görülür) → paket dosyası ve kurulum → testler önce, araçlar sonra → ikililer → duman koşusu →
kapılar. Lider sigorta (fuse) ölçümünü kart yazarken yaptı; işçi derleme / paketleme KOŞMAZ.

**Taban:** HEAD `51f0748a` (`dev`, origin'in 2 commit önünde), çalışma ağacı temiz. Tabanlar: `apps/web` vitest 398
dosya / 7 202 test · pgTAP 116 / 4 952 · e2e 30 spec (bu koşuda pgTAP ve e2e KOŞULMAZ: `apps/web/src`, `supabase/` ve
`packages/` değişmez). Migration YOK. Node 24.18.0, npm 11.16.0.

## Kanıt (lider ölçtü, 2026-12-08)

| Olgu | Ölçüm |
|---|---|
| Lider oturumu | `get_session`: model `claude-fable-5-2`, efor `high` |
| `apps/web` kilidindeki kurulu sürümler | `typescript` 6.0.3 · `vitest` 5.0.5 · `eslint` 10.13.0 · `@eslint/js` 10.0.1 · `typescript-eslint` 8.72.1 · `@types/node` 24.19.2 · `@playwright/test` 1.64.1 · `@supabase/supabase-js` 2.118.0 (`package-lock.json` `packages["node_modules/<ad>"].version`) |
| npm kayıt defteri | `electron@45` son 45.6.1 · `electron-builder` `v26` etiketi 26.18.1 (`latest` 26.18.0, `next` 27 alfa) · `pdf-lib` 1.17.1 · `@pdf-lib/fontkit` 1.1.1 |
| Electron 45.6.1 kurulum betiği | paketin `scripts` alanı BOŞ: `npm install` ikiliyi indirmez; `node_modules/electron/install.js` elle koşulur (45.2.3'te de böyleydi — hafıza `electron-run-as-node-tuzagi`) |
| **Sigortalar (`@electron/fuses` gerekli mi)** | GEREKMEZ. `electron-builder` 26.18.1 şemasında `electronFuses` var (`runAsNode`, `enableNodeOptionsEnvironmentVariable`, `enableNodeCliInspectArguments`, `onlyLoadAppFromAsar`, `enableEmbeddedAsarIntegrityValidation`, `enableCookieEncryption`, `grantFileProtocolExtraPrivileges`, `loadBrowserProcessSpecificV8Snapshot`) ve paket `@electron/fuses`ı geçişli getirir (1.8.0, `electron-fuses` komutu `node_modules/.bin` altında). Deneme klasöründe scratchpad'e klasör derlemesi yapıldı (`--dir`, yedi sigorta ayarlı): günlükte "executing @electron/fuses"; `electron-fuses read` öncesi → sonrası: `RunAsNode` Enabled → Disabled · `EnableNodeOptionsEnvironmentVariable` Enabled → Disabled · `EnableNodeCliInspectArguments` Enabled → Disabled · `OnlyLoadAppFromAsar` Disabled → Enabled · `EnableEmbeddedAsarIntegrityValidation` Disabled → Enabled · `EnableCookieEncryption` Disabled → Enabled · `GrantFileProtocolExtraPrivileges` Enabled → Disabled. Depo dosyası değişmedi |
| Node TypeScript'i doğrudan çalıştırır | Node 24.18.0: `node giris.ts` (göreli ithal `./yardimci.ts`) bayraksız, uyarısız çalıştı; `import.meta.main` true |
| TypeScript 6.0.3 seçenek bileşimi | `module` / `moduleResolution` `nodenext` + `erasableSyntaxOnly` + `verbatimModuleSyntax` + `allowImportingTsExtensions` + `rewriteRelativeImportExtensions` + `types: ["node"]`: `tsc` çıkış 0; çıktıda ithal `./yardimci.js`e çevrildi; `node cikti/giris.js` çalıştı; `--noEmit` çıkış 0; `import.meta.main` `@types/node` 24.19.2'de tipli |
| theseus PostgreSQL | deneme 17.11.1 ile ölçüldü; depoda **17.12.0** yayımlanmış (2026-11-12). Windows arşivi 49 403 508 bayt; resmî `.sha256`: `e45909100dd4d7309981054d5625e70612150999d106741d1c01a5443be918bf`. Docker yığınındaki sunucu 17.11 |
| PostgREST | deneme 16.5 ile ölçüldü (arşiv 15 077 008 bayt, özet deneme `surumler.json`ında); depoda 16.6 ve 16.7 de var (ölçülmedi) |
| pgTAP 1.3.3 | bir indirme DEĞİL: deneme aracı (`pgtap-al.mjs`) dosyaları Docker yığınının veritabanı kapsayıcısından kopyalar. Aşama planının "İkililer" cümlesi bunu indirme sayıyor (düzeltme: "Lider adımları" madde 4) |
| Deneme indirme aracı | `spike/yerel-windows/arac/indir.mjs` (≈ 400 satır): indir → SHA-256 + boyut + resmî özet → `System32\tar.exe` ile aç → theseus `bin/*.dll` dosyalarını PostgREST klasörüne kopyala → `postgrest.exe --help`. Ölçüm dosyası yazar, özeti boş kayda "ilk indirmede güven" uygular, her koşuda yeniden açar |
| Bekçilerin bugünkü kökleri | `firebase-guard`: `apps/web/src`, `packages/shared/src`, `supabase/functions`, `apps/web/package.json` (sayım 1) · `sentry-import-bekcisi`: istemci, ortak paket, `vite.config.ts`, sunucu programları · `satir-atif-bekcisi`: `TARAMA_DIZINLERI` dört dizin; yürüyüş `node_modules`, `dist`, `.git` atlar; araç `.claude/araclar/satir-atif-tara.js` aynı kümeleri ayrı yazar ve olmayan dizini sessizce atlar |
| Değişecek dört test dosyasının tabanı | `firebase-guard` + `sentry-import-bekcisi` + `satir-atif-bekcisi` + `ef-supabase-js-surum-paritesi`: 4 dosya / 130 test |
| Satır atıf aracı tabanı | üç kipte (`--ozet`, `--basliklar --ozet`, `--belgeler --ozet`) `isaretsiz`, `kalici-kismi`, `dosya-yok`, `asiyor`, `belirsiz`, `dosyasiz`, `dosya` = 0 |
| Ortam | bu oturumda `ELECTRON_RUN_AS_NODE` ve `ILKADIM_VERI` tanımsız · `%APPDATA%` ve `%LOCALAPPDATA%` altında `IlkAdim`, `Electron`, `@anaokulu` adlı klasör YOK (`%LOCALAPPDATA%\electron-builder` var: denemenin önbelleği) |
| Depo | `apps/` altında yalnız `web`; kök `.gitignore` `node_modules/` ve `dist/` kalıplarını her derinlikte yok sayar; `.graphifyignore` izlenen dosya; CI yalnız `apps/web` kurar (masaüstü CI'si Y8) |

## Karar noktası (kullanıcı)

- **K-Y6-14 — PostgreSQL küçük sürümü.** (a) **17.12.0** (önerilen): küçük sürüm yalnız hata ve güvenlik düzeltmesi
  taşır, katalog biçimi değişmez; Y6'nın bütün ölçümleri (291 migration, parite, gömülü pgTAP) teslim edilecek sürümde
  yapılmış olur. Docker yığını 17.11'de kalır; parite kataloğu karşılaştırır, küçük sürüm farkı onu etkilemez. Arşivin
  açılması ya da duman koşusu 17.12.0'da başarısız olursa işçi durur, lider durumu kullanıcıya taşır. (b) Denemede
  ölçülen 17.11.1'de kalınır; yükseltme Y8 paketlemesinde yeniden sorulur.

### İndirme onayı (bu koşuda ağdan inecekler; hepsi `apps/desktop/` altına, git dışı)

| Ne | Kaynak | Boyut | Doğrulama |
|---|---|---|---|
| npm paketleri (G2 tablosu + geçişli bağımlılıkları) | `registry.npmjs.org` | işçi raporlar | `package-lock.json` bütünlük özetleri; `npm ci` |
| `postgresql-17.12.0-x86_64-pc-windows-msvc.zip` (K-Y6-14 (b) ise 17.11.1) | `github.com/theseus-rs/postgresql-binaries` | 49,4 MB | `surumler.json` SHA-256 + boyut + resmî `.sha256` dosyası |
| `postgrest-v16.5-windows-x86-64.zip` | `github.com/PostgREST/postgrest` | 15,1 MB | `surumler.json` SHA-256 + boyut |
| Electron 45.x Windows ikilisi | `github.com/electron/electron` (paketin kendi `install.js`i) | ≈ 130 MB (ölçülmedi; işçi raporlar) | `@electron/get`in `SHASUMS256` denetimi |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Tek dil, derleyicisiz araç:** `apps/desktop` altındaki bütün kod TypeScript'tir. Araçlar (`arac/`) ve testler
  Node 24'ün tip silmesiyle DOĞRUDAN koşar (`node arac/indir.ts`); yalnız Electron ana süreci `tsc` ile `dist/`e
  derlenir. Paketleyici (bundler) ve yeni paket YOK. Sonuçları: göreli ithaller `.ts` uzantısıyla yazılır; `enum`,
  `namespace` ve kurucu parametre özelliği yazılmaz (`erasableSyntaxOnly` derleyicide zorlar).
- **G2 — Sürümler TAM yazılır** (`^` / `~` yok), `apps/desktop/package.json`:

| Alan | Paket | Sürüm | Dayanak |
|---|---|---|---|
| `dependencies` | `@supabase/supabase-js` | 2.118.0 | sunucu programlarının ithal ettiği sürüm |
| `dependencies` | `pdf-lib` · `@pdf-lib/fontkit` | 1.17.1 · 1.1.1 | sunucu programlarının ithal ettiği sürümler |
| `devDependencies` | `electron` | koşu günü `npm view electron@45 version` (bugün 45.6.1) | K-Y6-1 (a) |
| `devDependencies` | `electron-builder` | 26.18.1 | `v26` etiketi |
| `devDependencies` | `typescript` · `vitest` · `eslint` · `@eslint/js` · `typescript-eslint` · `@types/node` · `@playwright/test` | 6.0.3 · 5.0.5 · 10.13.0 · 10.0.1 · 8.72.1 · 24.19.2 · 1.64.1 | `apps/web` kilidindeki kurulu sürümlerin aynısı |

  On iki paket; başkası yazılmaz. `vite` doğrudan bağımlılık DEĞİLDİR (vitest geçişli getirir; çözülen sürüm
  raporlanır). `@playwright/test` bu koşuda yalnız kurulur (Electron testi altyapısı Y6-3 P3); tarayıcı indirilmez.
- **G3 — `@electron/fuses` KURULMAZ** (Kanıt satırı). Sigortalar Y6-3 P3'te `electron-builder.yml` `electronFuses`
  bloğuyla ayarlanır ve geçişli `electron-fuses read` ile ölçülür.
- **G4 — İkililerin yeri:** `apps/desktop/.bin/` (git dışı): `indirme/` (arşivler), `postgresql/`, `postgrest/`,
  `electron-onbellek/`. Açılmış her klasörde `.surum` işaret dosyası durur (`<surum> <beklenenSha256>`); işaret
  eşleşiyor ve beklenen dosya yerindeyse araç o kaydı YENİDEN AÇMAZ (Y6-2'den sonra veritabanı bu klasörden çalışırken
  `npm run indir` onu silmesin diye).
- **G5 — Electron ikilisi aynı araçtan:** `npm run indir` üçüncü adımda `node_modules/electron/dist/electron.exe`
  yoksa paketin `install.js`ini `electron_config_cache=<.bin/electron-onbellek>` ile koşar. `npm ci` `node_modules`ı
  sildiğinde ikili önbellekten geri gelir (`%LOCALAPPDATA%` altına yazılmaz).
- **G6 — Electron her zaman başlatıcıdan açılır:** `arac/electron-kos.ts` çocuk sürecin ortamından
  `ELECTRON_RUN_AS_NODE`u siler. npm betiklerinde `set X=&&` kalıbı KULLANILMAZ (kabuğa bağlı).
- **G7 — Duman girişi geçicidir:** `src/ana/giris.ts` yalnız `ILKADIM_VERI` kuralını ve boş pencereyi taşır; tek örnek
  kilidi, `app://` şeması, CSP, pencere kuralları, köprüler YOK (Y6-3 P1 dosyayı yeniden yazar; yol mantığı Y6-2'de
  `cekirdek/yollar`a taşınır).
- **G8 — Bekçi kapsamı:** üç `apps/web` bekçisi `apps/desktop/{src,arac,tests}` klasörlerini görür: Firebase izi,
  hata gönderimi / kısa mesaj sağlayıcısı izi, satır numaralı atıf. BİLEREK eklenmeyenler: `https-guard` (masaüstü
  `http://127.0.0.1` adresini meşru kullanacak) · abonelik / platform-kimlik / rol kalıntı bekçileri (sökülen adlar
  masaüstünde hiç yaşamadı; Y6-8 P3 "bekçiler" yeniden değerlendirir) · `design-guard` (arayüz `apps/web`de kalır).
- **G9 — Masaüstü testleri CI'de koşmaz** (Y8'e dek); her koşuda liderin kapısıdır. Genişleyen üç bekçi `apps/web`
  testidir ve CI'de koşar (masaüstü kaynağını depodan okur, `node_modules` gerekmez).
- **G10 — `electron-builder.yml` bu koşuda YAZILMAZ;** paket yalnız kurulur. Sigortalar Y6-3 P3, kurucu Y6-8 P1.
- **G11 — Belge yok:** `teknik-mimari.md`, `README.md` ve `apps/desktop/README.md` bu koşuda yazılmaz (Y6-8 P3);
  CLAUDE.md'nin "npm işleri `apps/web` içinde koşar" cümlesi Y6 kapanışında güncellenir.
- **G12 — Bu koşuda inmeyenler:** pgTAP (Y6-2 P4, Docker kapsayıcısından kopyalanır) · Visual C++ çalışma zamanı
  DLL'leri (Y6-8 P1) · PostgREST 16.6 / 16.7 (ölçülmedi; 16.5'te kalınır, Y8'de yeniden bakılır).

## P1 — Paketler ve iskelet (Opus 5.5, efor `medium`)

**Dosyalar (tam liste; başkasına dokunulmaz):**

| Dosya | Durum | İçerik |
|---|---|---|
| `apps/desktop/package.json` | yeni | Arayüz 1 |
| `apps/desktop/package-lock.json` | yeni | yalnız npm yazar ("yalnız Edit" kuralının istisnası) |
| `apps/desktop/tsconfig.json` · `tsconfig.derleme.json` | yeni | Arayüz 2 |
| `apps/desktop/eslint.config.js` · `vitest.config.ts` | yeni | Arayüz 2 |
| `apps/desktop/arac/surumler.json` | yeni | Arayüz 3 |
| `apps/desktop/arac/indir.ts` | yeni | Arayüz 3 (denemedeki `indir.mjs`ten taşınır) |
| `apps/desktop/arac/electron-kos.ts` | yeni | Arayüz 4 |
| `apps/desktop/src/ana/giris.ts` | yeni | Arayüz 5 |
| `apps/desktop/tests/indir.test.ts` · `electron-kos.test.ts` · `paket-bekcisi.test.ts` | yeni | Arayüz 3, 4, 6 |
| `apps/web/tests/firebase-guard.test.ts` · `sentry-import-bekcisi.test.ts` · `satir-atif-bekcisi.test.ts` | değişir | Arayüz 7 |
| `.gitignore` · `.graphifyignore` | değişir | Arayüz 8 |

`apps/web/package.json`, `apps/web/package-lock.json`, `apps/web/src/`, `packages/`, `supabase/`, `spike/` ve
`.claude/` DEĞİŞMEZ. Deneme dosyaları yalnız OKUNUR.

### Arayüz 1 — `package.json`

`name` `@anaokulu/desktop` · `productName` `IlkAdim` · `private` true · `version` `0.0.1` · `type` `module` · `main`
`dist/ana/giris.js` · bağımlılıklar G2 tablosu (alfabetik). Betikler (başkası yazılmaz):

| Betik | Komut |
|---|---|
| `typecheck` | `tsc --noEmit` |
| `derle` | `tsc -p tsconfig.derleme.json` |
| `lint` | `eslint .` |
| `test` | `vitest run` |
| `indir` | `node arac/indir.ts` |
| `duman` | `npm run derle && node arac/electron-kos.ts . --duman` |

### Arayüz 2 — yapılandırma

- `tsconfig.json`: `target` ve `lib` `ES2024` · `module` ve `moduleResolution` `nodenext` · `strict`,
  `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`,
  `rewriteRelativeImportExtensions`, `skipLibCheck` açık · `types` `["node"]` · `noEmit` true · `include`
  `["src", "arac", "tests", "vitest.config.ts"]`. DOM kitaplığı YOK (ana süreç ve araçlar Node'dur).
- `tsconfig.derleme.json`: üsttekini genişletir; `noEmit` false · `rootDir` `src` · `outDir` `dist` · `include`
  `["src"]`.
- `eslint.config.js`: `apps/web`in üslubu — `@eslint/js` önerilen + `typescript-eslint` önerilen +
  `@typescript-eslint/no-explicit-any: error`; `ignores` `['dist', '.bin']`. React eklentisi ve tarayıcı kuralı yok.
- `vitest.config.ts`: `environment` `node` · `include` `['tests/**/*.test.ts']` · `fsModuleCache: false` (aynı
  vitest sürümü, `apps/web/vite.config.ts`teki G116 K3 gerekçesi; yoruma simge adıyla atıf).

### Arayüz 3 — `arac/surumler.json` ve `arac/indir.ts`

`surumler.json` (K-Y6-14 (a); (b) seçilirse theseus kaydı denemedeki 17.11.1 değerleriyle yazılır):

```
{ "indirmeler": [
  { "ad": "theseus-postgresql", "surum": "17.12.0",
    "url": "https://github.com/theseus-rs/postgresql-binaries/releases/download/17.12.0/postgresql-17.12.0-x86_64-pc-windows-msvc.zip",
    "ozetUrl": "<aynı adres>.sha256",
    "beklenenSha256": "e45909100dd4d7309981054d5625e70612150999d106741d1c01a5443be918bf",
    "boyutBayt": 49403508, "hedef": ".bin/postgresql" },
  { "ad": "postgrest", "surum": "16.5",
    "url": "https://github.com/PostgREST/postgrest/releases/download/v16.5/postgrest-v16.5-windows-x86-64.zip",
    "ozetUrl": null,
    "beklenenSha256": "17f595b0d8dd37473d0231417dea07c5ac9f791282ff5b017fae51ff29e5de2f",
    "boyutBayt": 15077008, "hedef": ".bin/postgrest" } ] }
```

Komut: `node arac/indir.ts` (argümansız). Sıra: her kayıt için (işaret eşleşiyorsa atla → önbellekteki arşivin özeti
ve boyutu tutuyorsa indirme → yoksa `<ad>.part` dosyasına indir, bitince adlandır → ölç → doğrula → uyuşmazlıkta
arşivi SİL ve dur → `System32\tar.exe` ile aç → `.surum` yaz) → theseus `bin/` altındaki doğrudan `*.dll` dosyalarını
`.bin/postgrest/` içine kopyala → duman: `postgres.exe --version` çıktısı `surum`un ilk iki parçasını taşır,
`postgrest.exe --help` çıkış 0 (ikisi de PATH'i Windows sistem klasörlerine daraltılmış ortamda, 20 sn tavanla) →
Electron ikilisi (G5). Son satır `INDIR_OK postgresql=<surum> postgrest=<surum> electron=<surum>`, çıkış 0; hata
hâlinde `INDIR_HATA <ileti>`, çıkış 1. Denemeden TAŞINMAYANLAR: ölçüm dosyası yazımı, npm sürüm dökümü, klasör
istatistikleri, özeti boş kayda "ilk indirmede güven" ve `surumler.json`a geri yazma (özet her kayıtta zorunludur).
Doğrudan çalıştırma koruması `import.meta.main`dir (testler modülü ithal eder, indirme başlamaz).

Dışa aktarılanlar (testlerin ve Y6-8 `paket-hazirla`nın kullanacağı imzalar):

```ts
export interface IndirmeKaydi {
  ad: 'theseus-postgresql' | 'postgrest'; surum: string; url: string; ozetUrl: string | null;
  beklenenSha256: string; boyutBayt: number; hedef: string;
}
export function surumleriDogrula(veri: unknown): IndirmeKaydi[];
export function ozetDosyasiniOku(metin: string, zipAdi: string): string;
export function dogrulamaSorunlari(
  kayit: IndirmeKaydi, olculen: { sha256: string; boyut: number }, resmiOzet: string | null): string[];
export function hedefGuvenliMi(binKlasoru: string, hedef: string): void;
export function sha256Hesapla(dosya: string): Promise<string>;
```

`tests/indir.test.ts` (her madde en az bir `it`; hata iletisi kusurlu alanın adını taşır):

- `surumleriDogrula`: depodaki `surumler.json` geçer ve iki kayıt döner · `beklenenSha256` null → hata · 63 haneli ya
  da büyük harfli özet → hata · `http://` ile başlayan ya da `https://github.com/` ile başlamayan `url` → hata ·
  `boyutBayt` 0 ya da kesirli → hata · `hedef` `.bin/postgresql` / `.bin/postgrest` dışında → hata · iki `ad`dan biri
  eksik ya da yinelenmiş → hata.
- `ozetDosyasiniOku`: `<64 hane>  dosya.zip` → özet (küçük harfe çevrilmiş) · başta BOM olan metin · `*dosya.zip`
  (ikili işaretli ad) · başka dosya adı → hata · boş metin → hata · ilk sütun 64 haneli onaltılık değil → hata.
- `dogrulamaSorunlari`: hepsi eşit → `[]` · ölçülen ≠ beklenen → 1 öğe · resmî ≠ ölçülen → 1 öğe · boyut farklı → 1
  öğe · üçü birden → 3 öğe · `resmiOzet` null ise resmî özet karşılaştırması yapılmaz.
- `hedefGuvenliMi`: `.bin/postgresql` geçer · `.bin`in kendisi, `.bin/indirme`, `.bin/electron-onbellek/x` ve `.bin`
  dışına çıkan yol → hata.
- `sha256Hesapla`: içeriği `abc` olan geçici dosya →
  `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.

### Arayüz 4 — `arac/electron-kos.ts`

`node arac/electron-kos.ts <electron argümanları…>` — `node_modules/electron/dist/electron.exe`yi paket kökünde,
`stdio: 'inherit'` ile başlatır; çocuğun çıkış kodunu aynen döndürür (sinyalle bittiyse 1). İkili yoksa standart
hataya `ELECTRON_YOK` yazar ve 1 ile çıkar.

```ts
export function temizOrtam(ortam: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
```

`tests/electron-kos.test.ts`: `{ ELECTRON_RUN_AS_NODE: '1', A: 'b' }` → `{ A: 'b' }` · anahtar küçük harfle
yazılmışsa da silinir (Windows'ta ortam adları harf duyarsızdır) · girdi nesnesi değişmez · `ILKADIM_VERI` korunur.

### Arayüz 5 — `src/ana/giris.ts`

- `process.env.ILKADIM_VERI` boş ya da tanımsızsa: standart hataya `ILKADIM_VERI_YOK`, çıkış kodu **3**; pencere
  açılmaz, `ready` beklenmez.
- `ready`den ÖNCE `app.setPath('userData', <ILKADIM_VERI>/electron)`.
- `ready`de 1 280 × 800 `BrowserWindow` açar ve `about:blank` yükler; pencere başlığı, menü ya da metin AYARLAMAZ.
- `--duman` argümanıyla: yükleme bitince `DUMAN_OK electron=<sürüm> chrome=<sürüm> node=<sürüm>` yazar ve `app.quit()`
  ile 0 döner; 60 sn içinde bitmezse `DUMAN_ZAMAN_ASIMI`, çıkış 2; yükleme hatasında `DUMAN_YUKLEME_HATASI <kod>`,
  çıkış 1. Argümansız çalıştırmada pencere açık kalır, bütün pencereler kapanınca süreç biter.

### Arayüz 6 — `tests/paket-bekcisi.test.ts`

`package.json`u, `../web/package-lock.json`u ve `supabase/functions` kaynaklarını `node:fs` ile okur:

- `dependencies` ∪ `devDependencies` adları G2'deki on iki adla BİREBİR aynı; her sürüm `^\d+\.\d+\.\d+$`.
- Yedi araç paketinin sürümü `apps/web` kilidindeki `packages["node_modules/<ad>"].version` ile eşit.
- `supabase/functions/**/*.ts` içindeki `npm:@supabase/supabase-js@<s>`, `npm:pdf-lib@<s>`, `npm:@pdf-lib/fontkit@<s>`
  ithal belirteçleri (baştaki `^` / `~` atılarak) masaüstü sürümleriyle eşit; her paket için en az bir belirteç
  bulunur (kör-tarama sigortası).
- `electron` 45.x, `electron-builder` 26.x; `@electron/fuses` ve `vite` doğrudan bağımlılık DEĞİL.
- `main` `dist/ana/giris.js`; `type` `module`.

### Arayüz 7 — `apps/web` bekçileri (yalnız kapsam genişler; desen, eşik mantığı ve öbür iddialar değişmez)

- `firebase-guard.test.ts`: `SCOPES`a `'apps/desktop'` anahtarı —
  `import.meta.glob('../../../apps/desktop/{src,arac,tests}/**/*.{ts,json}', …)`; `'paket dosyaları'` kapsamına
  `../../../apps/desktop/package.json` eklenir. Özdenetim: `apps/desktop` `toBeGreaterThan(3)`, `paket dosyaları`
  `toBe(2)`. Başlık yorumundaki kapsam cümlesi güncellenir.
- `sentry-import-bekcisi.test.ts`: `MASAUSTU` kaynağı (`…/apps/desktop/{src,arac,tests}/**/*.ts`); yeni
  `it('masaüstü kaynağı temiz')`; özdenetime `MASAUSTU` için ölçülen değerde `toBeGreaterThanOrEqual` satırı (tarihli
  yorumla, komşu satırların üslubu).
- `satir-atif-bekcisi.test.ts`: `TARAMA_DIZINLERI`na `apps/desktop/src`, `apps/desktop/arac`, `apps/desktop/tests`
  (aracın `TARAMA.src` / `TARAMA.tests` kümeleriyle aynı dağılım: ilk ikisi kaynak, üçüncüsü test); dosya sayısı
  eşiği ölçülen yeni değere çekilir (tarihli yorum); yeni `it`: gerçek tarama `apps/desktop/` altında en az üç kaynak
  dosyası görüyor (kör-tarama sigortası). Başlık yorumundaki dizin cümlesi güncellenir.

Beklenen sayım: dört dosyada 130 → **133** (üç bekçide birer yeni test); `apps/web` tam vitest 398 dosya / 7 202 →
**7 205**. Sayı farklı çıkarsa işçi nedenini `it` adıyla raporlar (kendiliğinden düzeltmez).

### Arayüz 8 — yok sayma dosyaları

- `.gitignore` sonuna yorumlu blok: `apps/desktop/node_modules/`, `apps/desktop/dist/`, `apps/desktop/.bin/`.
- `.graphifyignore` sonuna yorumlu iki satır: `apps/desktop/.bin/`, `apps/desktop/dist/`.

### Adımlar (adım → doğrulama)

1. Taban → `git status --short` iki satır (` M .claude/araclar/satir-atif-tara.js`, `??` bu kart); `apps/web`de
   Arayüz 7'nin dört dosyalık vitest koşusu 130.
2. Arayüz 7 → aynı koşu: üç yeni özdenetim **KIRMIZI** (masaüstü dosyası henüz yok); çıktı rapora girer.
3. Arayüz 1, 2, 8 + `tests/paket-bekcisi.test.ts` → `apps/desktop` içinde argümansız `npm install` → `npm ci` →
   `npx vitest run tests/paket-bekcisi.test.ts` yeşil.
4. `tests/indir.test.ts` ve `tests/electron-kos.test.ts` → **KIRMIZI** (modül yok) → Arayüz 3 ve 4 → yeşil.
5. `npm run indir` (iki kez) → kabul ölçütü 5–7.
6. Arayüz 5 → `npm run derle` → kabul ölçütü 11–15.
7. Kapılar → kabul ölçütü 1–4, 8–10, 16–19.

### Kısıtlar (P1)

- Bu projede **işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın.** Alt ajan, iş akışı ya da yeni oturum
  başlatma. Commit atma, dal değiştirme, push yapma.
- Yeni dosya Write ile yaratılır, sonraki her değişiklik Edit ile (önce Read). `package-lock.json`u yalnız npm yazar.
- **npm:** yalnız `apps/desktop` içinde ve yalnız argümansız `npm install` + `npm ci`. `npm install <paket>`,
  `npm update`, `npm audit fix`, `overrides` ve ağdan paket çeken `npx` YASAK (`npx --no-install` serbest). `apps/web`
  içinde `npm install` / `npm ci` KOŞULMAZ. G2 tablosu dışında paket gerekiyorsa dur, lidere sor.
- Koşabileceklerin: `apps/desktop` içinde `npm run indir`, `derle`, `duman`, `lint`, `test`, `npx tsc --noEmit`,
  `npx vitest run …`; `apps/web` içinde `npx tsc --noEmit`, hedefli `npx vitest run <dosya>`, `npm run lint`, tam
  `npx vitest run` (ARKA PLANDA; çıktı ve çıkış kodu scratchpad dosyasına). KOŞMAYACAKLARIN: `apps/web` `npm run
  build`, `electron-builder`, `supabase …`, Docker komutu, e2e, `graphify update`.
- Electron YALNIZ `arac/electron-kos.ts` üzerinden ve HER ZAMAN `ILKADIM_VERI` scratchpad altındaki bir klasörü
  gösterirken açılır (ret ölçütü 13 dışında). `ILKADIM_VERI` depo içine ya da `C:\ProgramData` altına verilmez.
- Yoruma satır numarası yazılmaz (simge adı yazılır). Arayüzde görünen metin yazılmaz (pencere metinsizdir).
- Gizli değer yok; kullanıcı adı ve makine adı rapora yazılmaz.
- Bilgi grafiği `spike/` klasörünü kapsamaz; deneme dosyaları doğrudan okunur. `apps/web` bekçileri için önce
  `graphify query "<soru>"`, sonra yalnız grafiğin gösterdiği dosyalar okunur.
- Kanıt satırlarıyla çelişen bir ölçüm (ör. Electron ikilisi `npm install` ile kendiliğinden indi, `tsc` seçenek
  bileşimi hata verdi, theseus arşivinin yerleşimi değişmiş) ya da belirsizlik varsa tahmin yürütme: dur, lidere sor.

### Kabul ölçütü (P1 — işçi koşar, lider yeniden ölçer)

Git Bash; `<s>` oturumun scratchpad klasörü; `<e>` kurulan Electron sürümü. 4–16 `apps/desktop` içinden, 17 ve 19
`apps/web` içinden, öbürleri depo kökünden.

| # | Komut | Beklenen |
|---|---|---|
| 1 | `git status --short` | tam sekiz satır: ` M` `.claude/araclar/satir-atif-tara.js` (liderin), `.gitignore`, `.graphifyignore`, üç `apps/web/tests/…` dosyası; `??` `apps/desktop/` ve bu kart |
| 2 | `git status --short -uall apps/desktop \| wc -l` | `13`; adlar dosya tablosundaki on üç dosya (`.bin`, `node_modules`, `dist` görünmez) |
| 3 | `git diff --stat -- apps/web/package.json apps/web/package-lock.json apps/web/src packages supabase spike` | boş |
| 4 | `npm ci` ardından `npm ls --depth=0` | çıkış 0; on iki paket G2 sürümlerinde; `extraneous` / `invalid` / `missing` yok |
| 5 | `npm run indir` (iki kez art arda) | iki koşuda da son satır `INDIR_OK postgresql=17.12.0 postgrest=16.5 electron=<e>`, çıkış 0; ikinci koşuda indirme ve açma satırı yok |
| 6 | `sha256sum .bin/indirme/*.zip` · `.bin/postgresql/bin/postgres.exe --version` · `cat .bin/postgresql/.surum` | iki özet `surumler.json`daki değerler; `postgres (PostgreSQL) 17.12`; işaret `17.12.0 e459…18bf` |
| 7 | `printf bozuk > .bin/indirme/postgrest-v16.5-windows-x86-64.zip && rm .bin/postgrest/.surum && npm run indir` | bozuk önbelleğe güvenilmez: yeniden indirme satırı, son satır `INDIR_OK …`, çıkış 0; ardından 6'daki PostgREST özeti yine tutar |
| 8 | `npx tsc --noEmit` | çıkış 0 |
| 9 | `npm run lint` | çıkış 0, uyarı 0 |
| 10 | `npx vitest run` | `Test Files 3 passed (3)`; başarısız 0; test sayısı raporlanır |
| 11 | `npm run derle && ls dist/ana/giris.js` | çıkış 0; dosya var |
| 12 | `ILKADIM_VERI="<s>/y6-1-veri" node arac/electron-kos.ts . --duman; echo "cikis=$?"` | `DUMAN_OK electron=<e> chrome=… node=…`; `cikis=0`; `<s>/y6-1-veri/electron` klasörü oluşmuş |
| 13 | `env -u ILKADIM_VERI node arac/electron-kos.ts . --duman; echo "cikis=$?"` | `ILKADIM_VERI_YOK`; `cikis=3`; `DUMAN_OK` YOK |
| 14 | `ELECTRON_RUN_AS_NODE=1 ILKADIM_VERI="<s>/y6-1-veri" node arac/electron-kos.ts . --duman; echo "cikis=$?"` | `DUMAN_OK …`; `cikis=0` (başlatıcı değişkeni temizledi) |
| 15 | 12–14'ten SONRA `ls "$APPDATA" "$LOCALAPPDATA" \| grep -ciE "^(ilkadim\|electron\|@anaokulu)$"` | `0` |
| 16 | `npx --no-install electron-builder --version` · `grep -c '"@electron/fuses"' package.json` · `ls node_modules/.bin/electron-fuses` | `26.18.1` · `0` · dosya var (geçişli; sürümü raporlanır) |
| 17 | `npx tsc --noEmit` · `npx vitest run tests/firebase-guard.test.ts tests/sentry-import-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts tests/ef-supabase-js-surum-paritesi.test.ts` · `npm run lint` | çıkış 0 · `Test Files 4 passed (4)`, `Tests 133 passed (133)` · çıkış 0 |
| 18 | `node .claude/araclar/satir-atif-tara.js --ozet` · `… --basliklar --ozet` · `… --belgeler --ozet` | üç çıktıda da `isaretsiz`, `kalici-kismi`, `dosya-yok`, `asiyor`, `belirsiz`, `dosyasiz`, `dosya` = 0 |
| 19 | `npx vitest run > <s>/web-vitest.txt 2>&1; echo $? > <s>/web-vitest.cikis` (arka planda) | `Test Files 398 passed (398)`, `Tests 7205 passed (7205)`; çıkış dosyası `0` |

**Rapor biçimi (P1):** değişen ve yaratılan dosyaların tam listesi · 1–19 için komut + çıktı özeti · adım 2 ve 4'ün
KIRMIZI çıktıları · kurulan Electron sürümü, ikilinin boyutu, `npm install`in eklediği paket sayısı, çözülen `vite`
ve geçişli `@electron/fuses` sürümleri, `npm audit` özeti (düzeltme YAPILMAZ) · Kanıt tablosuyla çelişen her ölçüm
ADIYLA · "Kapsam dışı bulgular".

**Gönderim sayımı:** aynı paket iki geri gönderimde ölçütleri karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya
taşır. Geri gönderimde efor `high`.

## Review Focus'tan bu koşuya düşenler

| Risk | Nerede sınanır |
|---|---|
| `ILKADIM_VERI` verilmeden Electron açılır ve `%APPDATA%` altına yazar (Review Focus 4) | ölçüt 13 ve 15 |
| `ELECTRON_RUN_AS_NODE` tanımlı ortamda pencere yerine düz Node açılır, duman sessizce yanlış şeyi ölçer | ölçüt 14; `electron-kos.test.ts` |
| Özeti tutmayan ya da yarım inmiş arşiv açılır | `dogrulamaSorunlari` ve `surumleriDogrula` testleri; ölçüt 6 ve 7 |
| Bekçi yeni klasörü taramadan yeşil kalır (Review Focus 5, sahte yeşil) | adım 2'de KIRMIZI kanıtı; üç özdenetim; ölçüt 17 ve 18 |
| Kurulum `apps/web` kilidini ya da dondurulmuş paketleri oynatır (K-YW-12) | ölçüt 3; `paket-bekcisi.test.ts` |

## Lider adımları

1. **Gönderimden önce (onaydan sonra):** `.claude/araclar/satir-atif-tara.js` — `TARAMA.src`e `apps/desktop/src` ve
   `apps/desktop/arac`, `TARAMA.tests`e `apps/desktop/tests`, `COZUM_DIZINLERI`ne üçü eklenir (araç liderindir; olmayan
   dizini atlar, taban çıktısı değişmez — üç kip yeniden ölçülür). Ardından `start_session` (model `claude-opus-5-5`,
   efor `medium`) ve `get_session` doğrulaması. Koşu sürerken başka alt oturum açılmaz.
2. **Denetim:** `git status --short` sahipliği; on üç yeni ve beş değişen dosya baştan sona okunur (G1 … G8 ve
   Karpathy ilkeleri: fazla soyutlama, istenmemiş seçenek, taşınmaması gereken deneme kodu); 1–19 yeniden koşulur.
3. **Tarayıcı kapıları (`apps/web`):** `npx tsc --noEmit` · tam vitest 398 / 7 205 · `npm run lint` · `npm run build` +
   `npm run check:bundle` + `npm run check:headers`. pgTAP ve e2e koşulmaz (veritabanı ve `apps/web/src` değişmedi).
4. **Aşama planı:** Y6-1 satırına ✅ ve sonuç · "Paket onayları" tablosunda `@electron/fuses` satırı "KURULMADI
   (ölçüm)" · "İkililer" cümlesinde pgTAP düzeltmesi ve K-Y6-14 sonucu · "Ölçülen olgular"a kurulan sürümler.
   `node .claude/araclar/tablo-tara.js` (plan + bu kart).
5. **Kapanış:** `graphify update .` · bu kartın "Koşu kaydı" · 5 satırlık özet · kullanıcının açık onayıyla TEK
   commit. Öneri başlığı: `chore(masaustu): Y6-1 — apps/desktop iskeleti, onaylı paketler, ikili indirme aracı ve
   Electron duman koşusu`. Ardından hafıza. Push Y6 kapanışında.

## Bu koşuda YAPILMAYANLAR

- Ürün davranışı: veritabanı başlatma, göç, ağ geçidi, köprü, kilit, disk şifrelemesi (Y6-2 … Y6-7).
- `electron-builder.yml`, sigorta ayarı, kurucu, kırpma, VC++ DLL'leri (Y6-3 P3, Y6-8 P1) · pgTAP (Y6-2 P4).
- `cekirdek/` altında hiçbir modül (Y6-2'den başlar); `packages/shared` ve `apps/web/src` değişikliği (Y6-3, Y6-4).
- Belgeler ve CLAUDE.md (G11); CI'nin masaüstünü koşması (Y8).
- Deneme klasöründen silme ya da taşıma dökümü (K-Y6-13, Y6-8).

## Koşu kaydı

- **Gönderim öncesi (lider):** `.claude/araclar/satir-atif-tara.js`e üç masaüstü dizini eklendi; üç kip yeniden
  ölçüldü (218 / 5 / 8 903, ihlal sınıflarının hepsi 0). İşçi oturumu `y6-1-iskelet` açıldı (Opus 5.5, efor `medium`;
  `get_session` ile doğrulandı). Koşu boyunca başka alt oturum açılmadı.
- **P1 (tek gönderim, geri gönderim yok):** işçi on üç dosya yarattı, beş dosyayı değiştirdi; commit atmadı,
  `graphify update` koşmadı. KIRMIZI kanıtları: adım 2'de üç yeni özdenetim boş klasörde düştü (`3 failed | 130
  passed (133)`), adım 4'te iki test dosyası araç modüllerini bulamadı. İşçinin yolda düzelttiği tek kusur: Write
  aracı BOM kaçışını gerçek karaktere çevirdi, lint yakaladı; `charCodeAt(0) === 0xfeff` karşılaştırmasıyla ve testte
  `String.fromCharCode(0xfeff)` ile giderildi.
- **Lider denetimi:** sahiplik — `git status --short` sekiz satır, `apps/desktop` altında on üç dosya, yasak yollarda
  fark 0. On üç yeni ve beş değişen dosya baştan sona okundu; G1 … G8 ile uyumlu, kapsam dışı değişiklik yok.
  On dokuz ölçüt lider tarafından yeniden koşuldu, hepsi geçti:
  - 4: `npm ci` çıkış 0, `npm ls --depth=0` on iki paket. 5: `INDIR_OK postgresql=17.12.0 postgrest=16.5
    electron=45.6.1` iki kez; ikinci koşuda indirme ve açma satırı yok (`npm ci` Electron ikilisini sildi, ilk koşu
    önbellekten geri kurdu — G5).
  - 6: iki arşivin özeti `surumler.json` ile aynı, `postgres (PostgreSQL) 17.12`, iki `.surum` işareti yerinde.
    7: bozulmuş PostgREST arşivi "önbellekteki arşiv tutmuyor" ile yeniden indirildi, özet tuttu, 23 DLL kopyalandı.
  - 8–11: `tsc --noEmit` 0 · lint 0 · vitest 3 dosya / 31 test · `dist/ana/giris.js` üretildi.
  - 12–15: `DUMAN_OK electron=45.6.1 chrome=156.0.8078.129 node=24.23.0` çıkış 0 · `ILKADIM_VERI` yokken
    `ILKADIM_VERI_YOK` çıkış 3 · `ELECTRON_RUN_AS_NODE=1` ile yine `DUMAN_OK` · `%APPDATA%` / `%LOCALAPPDATA%`
    altında yeni klasör 0 (veri yalnız `<ILKADIM_VERI>/electron` altında).
  - 16: `electron-builder` 26.18.1; `@electron/fuses` doğrudan bağımlılık değil (0), okuma aracı geçişli olarak var.
  - 17–19: `apps/web` `tsc` 0, lint 0, satır atıf aracı üç kipte ihlal 0, tam vitest 398 dosya / 7 205 test.
- **Tarayıcı kapıları (lider):** `npm run build` çıkış 0 · `check:bundle` 249,41 KB ≤ 296 KB · `check:headers`
  BAŞARILI. pgTAP ve e2e koşulmadı (veritabanı ve `apps/web/src` değişmedi).
- **Ölçümler (lider yeniden ölçtü):** kilit dosyasında 437 paket girdisi (51'i isteğe bağlı; işçinin kurulum çıktısı
  "added 411 packages") · geçişli `vite` 8.4.2 ve `@electron/fuses` 1.8.0 · Electron arşivi 158 652 403 bayt,
  açılmış klasör 358 MB · `.bin` 457 MB, `node_modules` 240 MB · `npm audit` 19 bulgu (18 orta, 1 yüksek: geçişli
  `tar` 7.5.24). Kanıt tablosuyla çelişen ölçüm yok.
- **Kapsam dışı bulgular (düzeltilmedi):** (1) `npm audit` bulguları — hepsi geçişli, düzeltme bağımlılık kararıdır
  (Y7 bağımlılık koşusunda ya da daha önce kullanıcı kararıyla). (2) npm 11, `electron-winstaller` 5.4.0'ın kurulum
  betiğini çalıştırmadı (izin listesinde değil); Y6-8 kurucu koşusunda ölçülecek. (3) `satir-atif-bekcisi` dosya
  sayısı eşiği koşudan önce gerçek sayının bir altındaydı (1052 / 1053); eşik artık 1059, gerçek sayıyla eşit.
- **Aşama planı güncellendi:** Y6-1 satırı ✅ · "Paket onayları"nda `@electron/fuses` KURULMADI · "İkililer" cümlesi
  (K-Y6-14 sonucu, pgTAP düzeltmesi) · "Ölçülen olgular"a kurulan sürümler · Tech Stack satırı 17.12.0.
