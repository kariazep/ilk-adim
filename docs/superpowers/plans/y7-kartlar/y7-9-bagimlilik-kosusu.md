# Y7-9 — Kalan paketlerin yükseltilmesi (bağımlılık koşusu)

> **DURUM:** ONAYLI (kullanıcı, 2026-12-16: "Onaylıyorum, başla"); K-Y7-35, 36, 37 hepsinde (a), silme listesi, G4 ve
> G5 dahil. **Koşu bitti 2026-12-16**, kapılar yeşil ("Koşu kaydı"); yerel commit `99732ba1`
> (kullanıcı onayıyla, 2026-12-16), push Y7 kapanışında.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" ve "Bağımlılık koşusu" — takım lideri (Fable 5.2, efor `high`) proje kodu
> yazmaz; tek paket, tek Opus 5.5 alt oturumu (`start_session`, `initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `effort: "high"`, `wake_when_done: true`, `use_worktree` verilmez). O sırada başka oturum
> koşmaz (`node_modules` paylaşılır). Agent aracı ve Workflow kullanılmaz. Bu kart hem plan hem brief kaynağıdır.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-9 satırı, K-Y7-3 = (a), risk 5,
> silme listesi). **Devirler:** Y7-4'ten KR-9 testinin Playwright iç arayüzüne bağlılığı; Y7-8'den bulut bekçisinin
> `apps/web/package.json` izni. G117'nin `https-guard` yorumu kalemi (K-G117-9) düştü: dosya Y7-8'de silindi.

**Hedef:** İki paketin (`apps/web`, `apps/desktop`) kütüphaneleri sürüm aralığı içindeki güncel sürümlere çıkar,
kullanılmayan üç paket kalkar, güvenlik bulguları düzelir ya da gerekçesiyle kayda geçer. Ekranlarda ve davranışta
değişiklik beklenmez.

**Yaklaşım:** Sürümler bu kartta sabittir; işçi `package.json` satırlarını yazar, kilit dosyalarını yalnız npm üretir.
Önce web, sonra sunucu programlarının sabitleri ve masaüstü. Kırmızı veren paket zorlanmaz, eski sürümünde bırakılır
(G4).

---

## Kanıt (lider ölçümü, 2026-12-16, HEAD `ba4355da`)

Kilit denemeleri scratchpad'deki kopyada `--package-lock-only` ile yapıldı: paket kurulmadı, projeye dokunulmadı. Yeni
sürümlerle tip denetimi ve test HENÜZ koşulmadı.

| Konu | Ölçülen |
| --- | --- |
| Eski paketler | `npm outdated`: web 41, masaüstü 9 |
| Güvenlik bulguları, bugün | `npm audit`: web 19 (1 kritik, 2 yüksek, 16 orta) · masaüstü 20 (1 yüksek, 19 orta); masaüstünde ürüne giren paketlerde (`--omit=dev`) 0 |
| Kritik bulgu | `cross-spawn` 7.0.6 (Windows'ta komut ekleme); `eslint` getirir, yalnız geliştirme aracı. Düzelir: 7.1.x |
| Bulgular, denemeden sonra | web 8 (0 kritik, 2 yüksek, 6 orta), hepsi `exceljs` zinciri · masaüstü 13 (1 yüksek, 12 orta), hepsi `electron-builder` zinciri |
| `exceljs` zinciri ürüne giriyor mu | Hayır. Paketin `browser` alanı hazır `dist/exceljs.min.js`i verir; derleme çıktısında `unzipper`, `fstream`, `archiver` 0 eşleşme. `uuid` yalnız `v4` ile kullanılır, duyuru v3 / v5 / v6 içindir |
| `electron-builder` zinciri ürüne giriyor mu | Hayır. Kurucuyu üreten araç; `PAKET_OK … disBagimlilik=0`. 26.18.1, `v26` etiketinin son sürümü; düzeltme 27 alfa hattında |
| Genç sürümler | 7 günden yeni: `@playwright/test` 1.66.0, `@supabase/supabase-js` 2.120.1, `@types/node` 24.19.5, `electron` 45.7.0 (2026-12-09 16:50 UTC), `eslint` 10.17.0, `typescript-eslint` 8.76.0, `@fontsource-variable/inter` 5.3.2, `@testing-library/user-event` 14.6.15, `@types/react` 19.3.4, `react-day-picker` 10.0.3, `react-router` 8.5.4, `vite` 8.4.3 / 8.4.4 |
| npm desteği | npm 11.16.0 `--min-release-age=7` seçeneğini tanır; kural geçişli paketlere de uygulanır |
| `npm update` denemesi | RET: web kilidi 556 → 590 paket. `exceljs`in kullanılmayan bir alt dalı 100 yeni geçişli paket çeker |
| `npm install` + `npm audit fix` denemesi | SEÇİLDİ: web 556 → 494, masaüstü 437 → 439; güvenlik sonucu aynı; `npm ls` eksik / geçersiz 0; kurulum betikli paket listesi değişmedi (`fsevents`, masaüstünde ayrıca `electron-winstaller`) |
| Kullanılmayan paketler | web `@sentry/react`, `@sentry/vite-plugin`, `@playwright/test`: kaynak, test ve yapılandırmada içe aktarma 0 |
| Gizli bağ 1 | `apps/web/tests/radix-tek-kopya.test.ts` `@radix-ui/primitive` için tam 1 kopya ister. Radix 1.3.3'ten beri onun yerine `@radix-ui/utils` kullanır (aynı depo, kaynak kanıtlı yayın); deneme kilidinde `primitive` 0, `utils` 1 → test kırmızı olur |
| Gizli bağ 2 | `apps/web/tests/bulut-bekcisi.test.ts`: `apps/web/package.json` izni eşleşmesiz kalır → "bayat izin" kırmızısı; "tam 6 girdi" iddiası |
| Gizli bağ 3 | `ef-supabase-js-surum-paritesi.test.ts` ve `paket-bekcisi.test.ts`: web alt sınırı, 19 sunucu programı belirteci ve masaüstü sürümü eşit olmalı; araç paketleri web kilidiyle eşit olmalı (`@playwright/test` dahil) |
| Gizli bağ 4 | `paket-bekcisi.test.ts` `ARAC_PAKETLERI` içindeki `@playwright/test` web kilidinde aranır; paket web'den kalkınca `undefined` → kırmızı |
| Tabanlar (Y7-8 kapanışı) | web vitest 393 dosya / 7 217 · masaüstü vitest 78 / 1 235 · e2e 158 · pgTAP 116 / 4 957 · `PAKET_OK dosya=1574 mb=142.5 disBagimlilik=0` |

**Sürüm notlarından çıkan riskler (okundu):**

| Paket | Değişen | Nerede yakalanır |
| --- | --- | --- |
| Radix (13 paket) | Pencere açıkken arkadaki içeriği gizleyen parça yeniden yazıldı; odak ve dış tıklama düzeltmeleri; 4 günde üç yama çıktı | web vitest, `diyalog-boyut` ve tam e2e, düğme taraması |
| `@supabase/supabase-js` 2.120 | Dosya isteklerinde adres sınırı doğrulaması; `X-Client-Info` başlığının içeriği değişti; sunucu hatasında genel çıkış yerel oturumu silmez | dosya saklama ve ağ geçidi testleri, tam e2e |
| `recharts` 3.11 | Tema desteği, ölçü ve ipucu düzeltmeleri, çubuk kenarı artık kırpılmaz | ekran taraması önce / sonra, gözle |
| `vite` 8.4 (Rolldown 1.4) | Boş CSS dosyası yazılmaz; giriş betiği yan etkileri | derleme, `kabuk` ve `ilk-acilis` e2e |
| `vitest` 5.1 | Zaman aşımı hata sınıfları, sahte modül döngüsü denetimi | iki tam vitest |
| `electron` 45.6.2 / 45.7.0 | Ayrı başlatılan konsol süreçleri Ctrl+C'yi artık görmezden gelmez; Chromium düzeltmeleri | `apps/desktop/src` içinde `detached` 0; tam e2e, duman, Y7-10 sanal makine turu |
| `@playwright/test` 1.65 | Chromium 159'a göre derlendi; iç yapı değişebilir | `kura.spec.ts` KR-9 |

---

## Kullanıcı kararları (2026-12-16: hepsinde (a))

Onay, "Silinen" listesini ve G4 ile G5'i de kapsar.

- **K-Y7-35 — Yeni yayımlanmış sürümler.** Zararlı kod eklenmiş paketler çoğunlukla ilk günlerde fark edilip geri
  çekilir. **(a) önerilen:** yalnız en az 7 gün önce yayımlanmış sürümler kurulur; bu kural dolaylı gelen paketlere de
  uygulanır. Bedeli: 12 pakette en yeni sürümün bir gerisinde kalınır. (b) Aralık içindeki en yeni sürümler kurulur.
- **K-Y7-36 — Web'deki `@playwright/test` paketi.** Tarayıcı testleri Y7-7'de masaüstüne taşındı; web klasöründe bu
  paketi kullanan dosya kalmadı. Planda yalnız iki Sentry paketinin silinmesi yazılıydı. **(a) önerilen:** üçü birden
  silinir; masaüstündeki Playwright kalır. (b) Yalnız iki Sentry paketi silinir.
- **K-Y7-37 — Düzelmeyen 21 bulgu.** Web'deki 8 bulgu Excel kütüphanesinin (`exceljs`), masaüstündeki 13 bulgu kurulum
  dosyasını üreten aracın (`electron-builder`) iç parçalarındadır; ikisinin de düzeltilmiş sürümü yok ve bu parçalar
  okula giden programa girmiyor. **(a) önerilen:** gerekçesiyle kayda geçer, `electron-builder` 27 çıkınca yeniden
  bakılır. (b) Excel kütüphanesi başka bir paketle değiştirilir: yeni paket ve en az 5 dosyada yeniden yazım ister, ayrı iş
  olur.

---

## Hedef sürümler

**`apps/web/package.json`** (`^` korunur; tablo dışındaki satır değişmez):

| Paket | Bugün | Hedef |
| --- | --- | --- |
| `@fontsource-variable/inter`, `jetbrains-mono`, `nunito` | `^5.3.0` | `^5.3.1` |
| `@hookform/resolvers` | `^6.0.1` | `^6.0.2` |
| `@radix-ui/react-avatar`, `-dialog`, `-popover` | `^1.3.1` | `^1.3.4` |
| `@radix-ui/react-checkbox`, `-switch`, `-tooltip` | `^1.4.1` | `^1.4.4` |
| `@radix-ui/react-dropdown-menu` | `^2.2.1` | `^2.2.4` |
| `@radix-ui/react-label` | `^2.1.17` | `^2.1.20` |
| `@radix-ui/react-radio-group` | `^1.5.1` | `^1.5.4` |
| `@radix-ui/react-select` | `^2.4.1` | `^2.4.4` |
| `@radix-ui/react-separator` | `^1.2.0` | `^1.2.3` |
| `@radix-ui/react-slot` | `^1.5.0` | `^1.5.3` |
| `@radix-ui/react-tabs` | `^1.2.1` | `^1.2.4` |
| `@supabase/supabase-js` | `^2.118.0` | `^2.120.0` |
| `react-router` | `^8.5.1` | `^8.5.3` |
| `recharts` | `^3.10.1` | `^3.11.3` |
| `tailwind-merge` | `^3.7.0` | `^3.7.3` |
| `@tailwindcss/vite`, `tailwindcss` | `^4.3.3` | `^4.3.5` |
| `@testing-library/user-event` | `^14.6.8` | `^14.6.14` |
| `@types/node` | `^24.19.2` | `^24.19.4` |
| `@types/react` | `^19.3.0` | `^19.3.3` |
| `@vitejs/plugin-react` | `^6.1.2` | `^6.3.1` |
| `eslint` | `^10.13.0` | `^10.16.0` |
| `typescript-eslint` | `^8.72.1` | `^8.75.0` |
| `vite` | `^8.3.5` | `^8.4.2` |
| `vitest` | `^5.0.5` | `^5.1.2` |

**Silinen (web):** `@sentry/react`, `@sentry/vite-plugin`, `@playwright/test`.

**`apps/desktop/package.json`** (tam sürüm, önek yok):

| Paket | Bugün | Hedef |
| --- | --- | --- |
| `@supabase/supabase-js` | `2.118.0` | `2.120.0` |
| `@playwright/test` | `1.64.1` | `1.65.2` |
| `@types/node` | `24.19.2` | `24.19.4` |
| `electron` | `45.6.1` | `45.7.0`; koşu anında 7 günü dolmadıysa `45.6.2` (G3) |
| `eslint` | `10.13.0` | `10.16.0` |
| `typescript-eslint` | `8.72.1` | `8.75.0` |
| `vitest` | `5.0.5` | `5.1.2` |

Değişmeyenler: `electron-builder` 26.18.1, `typescript` 6.0.3, `@eslint/js` 10.0.1, `pdf-lib`, `@pdf-lib/fontkit`.

## Lider kararları

- **G1 — Komutlar.** Yalnız `npm install --min-release-age=7` ve `npm audit fix --min-release-age=7` (`--force` YASAK).
  `npm update` koşulmaz (Kanıt: 100 gereksiz paket). `package-lock.json` elle düzenlenmez.
- **G2 — Sürümler kartta sabittir.** Kurulan sürüm tablodan farklı çıkarsa işçi durur ve sorar.
- **G3 — Electron.** 45.7.0'ın 7 günü 2026-12-16 16:50 UTC'de dolar. İşçi `npm view electron time --json` ve `date -u`
  ile ölçer; dolmadıysa 45.6.2 yazar, rapora not düşer.
- **G4 — Geri çekme kuralı.** Bir paket, ürün kodunda davranış değişikliği ya da bir testin iddiasının gevşetilmesini
  gerektiriyorsa yükseltilmez: satırı bugünkü tam sürüme (öneksiz) döner, gerekçesi karta yazılır. Radix'in 13 paketi
  tek birimdir, birlikte döner. `supabase-js` dönerse üç yerde birlikte döner. Bu, kartın onayına dahildir.
- **G5 — Uyum düzeltmesi izni.** Yükseltmenin kırdığı test ya da yapılandırma dosyasında YALNIZ tip, içe aktarma ya da
  değişen API adı uyumu yapılabilir; hiçbir `expect` beklentisi değişmez. İşçi önce dosyayı ve hatayı lidere yazar,
  lider izin verip karta not düşer. Ürün kodu (`apps/*/src`, `packages`, `supabase/functions` gövdeleri) kapsam dışıdır:
  orada değişiklik gerekirse G4 uygulanır ya da yeniden kullanıcıya sorulur.
- **G6 — `paket-bekcisi`.** `@playwright/test` artık web kilidinde yoktur; `ARAC_PAKETLERI`nden çıkar, `ONAYLI_ADLAR`da
  kalır. Adı onaylı listede ve tam sürüm yazımında ölçülmeye devam eder.
- **G7 — Kilitli dosyalar.** Kurulumdan önce açık `node`, `electron`, `vitest` süreci olmamalı (rolldown ve Electron
  ikilileri kilitlenir). İşçi yalnız kendi başlattığı süreci kapatır; başkası varsa lidere yazar.
- **G8 — İndirilenler.** npm kayıt defteri paketleri ve Electron'un kendi `install.js`iyle gelen Windows ikilisi
  (`npm run indir`). Başka kaynaktan indirme yok.

---

## P1 — Paket yükseltmesi (tek paket, efor `high`)

**Değişen:**

- `apps/web/package.json`, `apps/web/package-lock.json`
- `apps/desktop/package.json`, `apps/desktop/package-lock.json`
- `apps/web/tests/bulut-bekcisi.test.ts` — izin girdisi çıkar, "tam 6 girdi" → 5 (başlık ve iki iddia)
- `apps/web/tests/radix-tek-kopya.test.ts` — `IC_PAKETLER`de `primitive` → `utils`; `@radix-ui/primitive` kilitte yok
  iddiası eklenir; başlık yorumu
- `apps/desktop/tests/paket-bekcisi.test.ts` — G6
- `apps/desktop/tests/nobetci-program.test.ts`, `apps/desktop/tests/surec-nobetci.test.ts` — ek iş, yalnız `afterAll`
  temizliği (kullanıcı onayı 2026-12-16; "Koşu kaydı")
- `npm:@supabase/supabase-js@2.118.0` belirteci → `2.120.0`, yalnız o satır, 19 dosya:
  `supabase/functions/_shared/{idempotency,magic-bytes,pdf-yazici,rol}.ts` ve
  `supabase/functions/{create-organization,document-pdf,lottery-report,manage-attendance-alerts,manage-bulletin-photos,manage-child,manage-child-documents,manage-driver-documents,manage-fees,manage-finance-documents,manage-guardian-documents,manage-lottery,manage-media,manage-payment-receipts,purge-storage}/index.ts`

**Silinen dosya:** yok. **Yeni dosya:** yok.

**Adımlar (her adım → doğrulama):**

1. Taban: `git status --porcelain`; iki pakette `npm audit --json` sayıları; Electron yaşı (G3). → sayılar rapora.
2. Web `package.json` satırları ve üç silme (Edit). `apps/web` içinde G1'in iki komutu. → `npm ls --depth=0` uyarısız;
   kurulu sürümler tabloyla birebir; kilitte paket sayısı 494 (± 5).
3. Önce kırmızı: `npx vitest run tests/bulut-bekcisi.test.ts tests/radix-tek-kopya.test.ts` → iki dosya da beklenen
   nedenle düşer (bayat izin, `primitive` 0). Sonra iki test dosyası düzeltilir → yeşil.
4. 19 belirteç (Edit). → `git grep -c "supabase-js@2.118.0" -- supabase` 0;
   `npx vitest run tests/ef-supabase-js-surum-paritesi.test.ts` yeşil.
5. Web kapıları: `npm run typecheck`, `npm run lint`, `npm run build`, tam `npx vitest run` (arka planda). → 0 hata.
6. Masaüstü `package.json` ve `paket-bekcisi.test.ts`; `apps/desktop` içinde G1'in iki komutu, `npm run indir`. →
   `npm ls --depth=0` uyarısız; `INDIR_OK … electron=<hedef>`.
7. Masaüstü kapıları (web derlemesi bittikten sonra): `npm run typecheck`, `npm run lint`, `npm run derle`, tam
   `npx vitest run`, `npm run duman`; ardından hedefli e2e:
   `npx playwright test kura kabuk ilk-acilis diyalog-boyut dosyalar veri-paketi`. → hepsi yeşil.
8. `cd supabase/functions && npx -y deno@2.9.6 check */index.ts`. → çıkış 0.

**Kabul ölçütleri:**

| No | Komut | Beklenen |
| --- | --- | --- |
| P1-1 | iki pakette `npm ci` ve `npm ls --depth=0` (kilitler kesinleşince, adım 5 ve 7'den ÖNCE; masaüstünde ardından `npm run indir`, çünkü `npm ci` Electron ikilisini siler) | çıkış 0, `invalid` / `missing` 0; sürümler "Hedef sürümler" tablosuyla birebir (G3 / G4 sapmaları gerekçeli) |
| P1-2 | `git grep -nF -e "@sentry/" -e "@playwright/test" -- apps/web/package.json apps/web/package-lock.json` | 0 satır |
| P1-3 | iki pakette `npm audit --json` önce / sonra tablosu | web kritik 0, kalanlar yalnız `exceljs` zinciri · masaüstü kalanlar yalnız `electron-builder` zinciri, `--omit=dev` 0. Yeni duyuru çıktıysa adıyla yazılır |
| P1-4 | iki kilitte `hasInstallScript` listesi önce / sonra | yeni kurulum betikli paket yok |
| P1-5 | web `npm run typecheck`, `lint`, `build`, tam `npx vitest run` | 0 hata; 393 dosya / 7 217 test (izin girdisi −1, `primitive` yok iddiası +1); sapma tek tek açıklanır |
| P1-6 | masaüstü `npm run typecheck`, `lint`, tam `npx vitest run`, `npm run duman` | 0 hata; 78 dosya / 1 235 test; `DUMAN_OK electron=<hedef>` |
| P1-7 | adım 7'deki hedefli e2e | hepsi geçer; KR-9 dahil (Playwright iç yolu hâlâ çalışıyor) |
| P1-8 | `deno check` | 15 program, çıkış 0 |
| P1-9 | `git diff --stat` ve `git diff -- supabase/functions` | yalnız "Değişen" listesi (+ G5 izinleri); sunucu programlarında dosya başına 1 satır |

---

## Ortak kurallar (brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (`package-lock.json` dışında: onu yalnız npm yazar);
  scratchpad serbest. `sed -i` KULLANMA. Commit, dal değişimi, push, `supabase` komutları, `electron-builder` ve
  `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Argümanlı `npm install <paket>`, `npm update`, `--force`, `--legacy-peer-deps`, `overrides` ve yeni doğrudan paket
  YASAK. `npm` sürümünü ve genel npm ayarlarını değiştirme.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da
  o koşuya ait geçici klasör) verilerek açılır; paketlenmiş `IlkAdim.exe` ASLA çalıştırılmaz. `C:\ProgramData` altına
  hiçbir şey yazma. Bilgisayarın saatini ve disk şifrelemesi durumunu değiştiren komut KOŞMA. `.env` dosyasını okuma.
- Testi geçirmek için beklenti gevşetme, test atlama ya da zaman aşımı büyütme YOK (G4, G5). Bir test yalnız zaman
  aşımıyla düşerse bir kez yeniden koş ve rapora yaz.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`.
- Başlattığın her süreci kapat; sonda `tasklist` ile sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`
  kalmadığını göster. Belirteç, anahtar, parola ve kişisel değer çıktıya YAZILMAZ.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · önce / sonra sürüm ve
  bulgu tablosu · geri çekilen paketler (G4) · karttan sapma · kapsam dışı bulgular.

## Review Focus (gözden geçirme odağı)

1. **Pencere açıkken klavye ve odak bozulur (Radix).** Beklenen: Esc kapatır, odak açan düğmeye döner, arkadaki sayfa
   tıklanmaz. Karşılık: web vitest'in diyalog testleri, `diyalog-boyut`, liderin düğme taraması.
2. **Belge yükleme ya da açma düşer (`supabase-js` adres doğrulaması).** Karşılık: `dosyalar`, `veri-paketi` ve tam e2e.
3. **Grafikler kayar ya da taşar (`recharts`).** Testler görüntüyü ölçmez. Karşılık: liderin ekran taraması önce / sonra,
   Genel Durum ve rapor ekranları gözle karşılaştırılır.
4. **Geliştirmede çalışan, pakette düşen Electron.** Karşılık: sigorta okuması ve `PAKET_OK`; paketli program Y7-10'daki
   sanal makine turunda.
5. **Fark edilmeden gevşetilen test.** Karşılık: lider `git diff` içinde `expect` satırlarını tek tek okur.

## Lider adımları

1. Onaydan sonra: DURUM ve kararlar karta. **Önceki görünüm tabanı:** `npm run ui:tara` açık ve koyu temada, çıktı
   scratchpad'e (`TARAMA_CIKTI`).
2. P1 oturumu açılır; `get_session` ile model ve efor doğrulanır.
3. Okuma: `git diff` (kilitler için paket farkı betikle), "Değişen" listesi, `expect` satırları, kurulum betikli paketler.
4. Kapanış kapıları: web `typecheck`, `lint`, `build`, tam `vitest` · masaüstü `typecheck`, `lint`, tam `vitest`, tam
   `e2e` (158), `duman`, `paket-hazirla`, `ui:tara` (iki tema, önce / sonra) ve `ui:dugme` · gömülü pgTAP 116 / 4 957 ·
   `deno check` · satır atıf üç kip 0. Veritabanı ağacı değişmediği için Docker pgTAP ve parite koşulmaz.
5. Sigortalar: `npx --no-install electron-builder --dir -c electron-builder.yml` → `npx --no-install electron-fuses read
   --app .bin/paket/win-unpacked/IlkAdim.exe` yedi değerde aynı (`runAsNode` kapalı, çerez şifreleme açık, Node
   seçenekleri ve denetleme kapalı, arşiv bütünlüğü açık, yalnız arşivden yükleme açık, dosya protokolü ayrıcalığı
   kapalı). Program ÇALIŞTIRILMAZ, çıktı klasörü silinir.
6. `graphify update .` · kart "Koşu kaydı" · aşama planı Y7-9 satırı ve risk 5 · hafıza · 5 satırlık özet ve commit onayı.
   Push Y7 kapanışında.

## Bilinçli olarak kapsam dışı (teslimden sonra; K-Y7-3 (a))

- Ana sürümler: `typescript` 7, `@hookform/resolvers` 7, `jsdom` 31, `@testing-library/jest-dom` 8, `@types/node` 26.
- Aralık dışı küçük sürümler: `@tanstack/react-query` 5.108, `lucide-react` 1.9x, `react-hook-form` 7.93. Bu sekiz
  paketin hiçbirinde güvenlik bulgusu yok.
- `react-day-picker` 10.0.3 (2,7 günlük; kurulu 10.0.2 kalır).
- `apps/web/vite.config.ts` `fsModuleCache: false`: yorumu "Vitest ≥ 5.1'de yeniden değerlendir" der; koşul bu koşuyla
  oluşur. Kazancı ölçülmedi, ayrı iş.
- `saas-deploy.yml` içindeki Sentry satırları (devre dışı, Y8'de kalkar); Supabase CLI ve Deno pinleri (Y8).
- `teknik-mimari.md` içindeki `supabase-js@2.118.0` anması sökülmüş `manage-mfa` programının tarihçesidir, değişmez.

## Koşu kaydı

**2026-12-16 — P1 (tek oturum, Opus 5.5 `high`).** Geri gönderim yok; bir ek iş (aşağıda). Geri çekilen paket (G4) ve
G5 izni yok.

| Ölçüt | Lider ölçümü |
| --- | --- |
| P1-1 | Kilitler `package.json` ile tutarlı (`npm ci --dry-run` iki pakette çıkış 0; gerçek `npm ci`yi işçi koştu), `npm ls` eksik / geçersiz 0; web 556 → 494, masaüstü 437 → 439 paket. Yeni ya da değişen 153 + 28 sürümün hepsi en az 7 günlük, kaynağı npm kayıt defteri |
| P1-2 | web'de `@sentry/` ve `@playwright/test` 0 |
| P1-3 | web 19 → 8 (kritik 1 → 0, yüksek 2, orta 16 → 6), masaüstü 20 → 13 (yüksek 1, orta 19 → 12), masaüstü `--omit=dev` 0. Kalanlar yalnız `exceljs` ve `electron-builder` zinciri (K-Y7-37 (a)); web derlemesinde `unzipper`, `fstream`, `archiver` 0 dosya |
| P1-4 | Kurulum betikli yeni paket yok. Yeni geçişli `napi-windows-process-start-time` Vite'ın isteğe bağlı parçası, kaynak kanıtlı, yalnız geliştirmede |
| P1-5 | web typecheck, lint, build 0; vitest 393 dosya / 7 217 test |
| P1-6 | masaüstü typecheck, lint, derle 0; vitest 78 / 1 235; `DUMAN_OK electron=45.6.2 chrome=156.0.8078.129 node=24.23.0` |
| P1-7 | tam e2e 158 / 158 (25,9 dk, yeniden deneme yok); KR-9 geçti |
| P1-8 | `deno check` 15 program, çıkış 0 |
| P1-9 | 19 sunucu programı dosyasında birer satır; fark yalnız listedeki dosyalarda |

**Lider kapıları:** gömülü pgTAP 116 / 4 957 · `PAKET_OK dosya=1575 mb=142.5 disBagimlilik=0` · sigortalar yedi değerde
aynı · satır atıf üç kip 0 · açık kalan süreç 0.

**Ekran karşılaştırması (önce / sonra):** 102 görüntü × iki tema; ölçüm özeti iki temada birebir. Piksel farkı yalnız
öğrenci ve veli ekranlarında: deneme verisindeki çocukların kayıt anı aynı, kimlikleri rastgele olduğu için liste sırası
koşudan koşuya değişir. Grafik ekranlarında fark en çok %0,019. Düğme taramasındaki "sekme 49 → 41" farkı aracın aynı
sekmeleri önceki koşuda iki kez saymasıdır (öğrenci sayfası 14 → 7, duyurular 5 → 4; sekme adları aynı).

**Electron (G3):** koşu anında 45.7.0 7 günü doldurmamıştı (dolum 2026-12-16 16:50 UTC), 45.6.2 kuruldu. 45.7.0 Chromium
güvenlik düzeltmesi taşır; Y7-10'un sanal makine turundan önce yükseltilip yükseltilmeyeceği o kartta sorulur.

**Ek iş (kullanıcı onayı 2026-12-16: "Evet, ekle") — test temizliği.** Liderin ilk tam masaüstü testinde `goc-tam` düştü,
`arka-uc` kurulumu yarıda kaldı (29 test atlandı): çalışan deneme veritabanının bir süreci "exit code 1" ile dışarıdan
kesilmişti. Y7-6'nın iki test dosyası (`nobetci-program`, `surec-nobetci`) `afterAll` içinde çoktan çıkmış süreçleri çıplak
numarayla öldürüyordu; Windows numarayı başka sürece verebilir. İzlenen iki tam koşudan birinde bu adım, sahibi
denetlenmemiş bir numarayı öldürmeye kalktı ve anı çöküşünkiyle örtüştü (22. ve 19. saniye). Çöküş yeniden üretilemedi:
neden güçlü aday, kesin kanıt değil. Düzeltme: `ChildProcess` nesnesi ve `durdur()` kullanılır, çıplak numara
kullanılmaz; `expect` ve test adı değişmedi. Sonrasında tam koşu 78 / 1 235 yeşil, izlemede yalnız testlerin kendi
hedefleri var.

**Dersler:** `npm run duman` `ILKADIM_VERI` ister, yoksa çıkış 3 · `electron-builder --dir` sonrası yalnız
`win-unpacked` silinir, klasördeki kurucu kalır · tarama karşılaştırmasında öğrenci listesi sırası belirleyici değildir.

**Kapsam dışı bulgular:** Raporlar ekranındaki tablolarda sayı başlıkları sağa, hücreler sola yaslı görünüyor
(yükseltmeden önce de aynı) · `fsModuleCache: false` iki vitest ayarında yeniden değerlendirilebilir (Vitest 5.1.2).
