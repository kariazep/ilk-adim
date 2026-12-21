# Y8-7b — CI'nın ilk koşusundan çıkan düzeltmeler

> **DURUM:** KAPANDI 2026-12-21 — yerel commit `a1d3092f`, push `5c87462d..a1d3092f`, `ci` 2. koşusu 50813859922 YEŞİL (≈ 0,59 $)
> (plan onayı: kullanıcı "Onaylıyorum" — üç paket ve K-Y8-32 = (a) ürün düzeltmesi dahil; K-Y8-31 = (a) aynı gün:
> "Pencere testlerini CI'dan çıkar").

Bu kart Y8-7'nin ekidir. Y8-7 kapandı ve push edildi (`e693cacc..5c87462d`); `ci` koşusu 50780983614 kırmızı çıktı. Ayrıntılı
kanıt Y8-7 kartının "Koşu kaydı"ndadır (`y8-7-ci-masaustune-docker-karari.md`, "`ci` koşusu 50780983614 — KIRMIZI" maddesi).

## Kanıt (lider ölçümü, 2026-12-21)

| # | Bulgu | Kanıt |
|---|---|---|
| 1 | Koşucuda Git metin dosyalarını CRLF ile çıkarıyor; 5 test metni `\n` ile böldüğü için düşüyor (`vm-betik-bekcisi` VB-3, VB-5 "kaldir", VB-7 iki test; `paket-yerlesim-bekcisi` KU-5a) | Depoda `.gitattributes` yok (`ls .gitattributes` → yok). `git ls-files --eol`: indekste 2 432 dosya `i/lf`, 5 dosya `i/-text`, `i/crlf` ve `i/mixed` 0. CI günlüğünde alınan dizelerin sonunda satır başı karakteri var |
| 2 | `kilit-yonetici` 11 test 5 saniyelik varsayılan süre sınırına takılıyor | CI günlüğü: 11 testin hepsi `Test timed out in 5000ms` (5 003 – 5 030 ms); dosya koşucuda 144 sn sürdü |
| 3 | `disk-sifreleme-oku` "bu bilgisayarda gerçek okuma" koşucuda 10 saniyede bitmiyor | CI günlüğü: `DISK_OKUMA ham=null sureMs=10011 hata=zaman-asimi` |
| 4 | `veri-koku` "gerçek klasör" 5 test `izin-uygulanamadi` ile düşüyor. Windows yerleşik Yönetici hesabını (SID sonu 500) SDDL'de `LA` diye yazar; `kimlikCoz` tanımadığı takma adı olduğu gibi bırakır, kullanıcı kimliği eşleşmez | Yerel ölçüm (scratch klasörü, silindi): SID'i 500 ile biten hesaba izin verilip okununca `…(A;OICI;FA;;;LA)…`; `RawSecurityDescriptor('O:<…-500>')` → `O:LA`. Kod: `src/cekirdek/veri-koku.ts` `kimlikCoz` — `TAKMA_ADLAR[metin] ?? metin`, tabloda `LA` yok. **Ölçülmeyen:** koşucu kullanıcısının SID'inin 500 ile bittiği (P1'in "Ortam bilgisi" adımı gösterecek) |
| 5 | `vm-betik-bekcisi` VB-5 "klasor-ozet" `yol-izinsiz` veriyor: koşucunun geçici klasörü kısa adla geliyor, betik yolu uzun ada açınca izinli kökle eşleşmiyor | CI günlüğü: yol `RUNNER~1\AppData\Local\Temp\…`. Yerel ölçüm (Windows PowerShell 5.1): `[System.IO.Path]::GetFullPath('C:\PROGRA~1\Common Files')` → `C:\Program Files\Common Files`. Kod: `arac/vm/misafir-senaryo.ps1` `Izinli-Yol` yolu `GetFullPath` ile açıp kökle karşılaştırır; test kökü `os.tmpdir()`den verir |
| 6 | `surec-postgres` "Türkçe program yolu (Öğrenci Şube İı)" `initdb başarısız` ile düşüyor | Olası neden: koşucunun kod sayfası Türkçe (1254) değil; bu bilgisayarda 1254 (ölçüldü) ve test yeşil. Ayrıntı günlüğe basılmadığı için **doğrulanmadı**; "Ortam bilgisi" adımı kod sayfasını gösterecek |
| 7 | Koşucu bu bilgisayarın ≈ 2,75 katı yavaş: birim testleri yerelde 1 092 sn, koşucuda 2 997 sn | CI adım süreleri (`gh run view … --json jobs`) ve yerel kapı günlüğü |
| 8 | Erken düşen adım sonrakileri koşturmadığı için pgTAP ve duman koşucuda hiç denenmedi | CI: `Gömülü pgTAP`, `Duman` adımları `skipped` |

## Kullanıcı kararları

- **K-Y8-31 = (a) (2026-12-21, "Pencere testlerini CI'dan çıkar").** Pencere testleri (`npm run e2e`) CI'da koşmaz. CI'da kalanlar:
  tür denetimi, lint, birim testleri, gömülü pgTAP, duman. Pencere testlerinin tamamını lider her koşu sonunda bu bilgisayarda
  koşmayı sürdürür; sanal makine kabul turu değişmez. K-Y8-30 (CI'da bir kez yeniden deneme) askıdadır: `playwright.config.ts`
  değişmez (`CI` değişkeni yokken davranış bugünkünün aynısıdır).
- **K-Y8-32 = (a) (2026-12-21, "Onaylıyorum") — veri kökü izin denetiminde kullanıcının kimliği.** Bulgu 4 bir ürün kusurudur: Windows'un yerleşik
  Yönetici hesabıyla oturum açılmış bilgisayarda program açılmaz (veri kökü "izin uygulanamadı" der).
  (a) **Önerilen:** ürün düzeltilir — program, Windows'un o anda oturum açmış kullanıcıyı izin listesinde nasıl yazdığını sorar
  ve yalnız o yazılışı kullanıcının kendisi sayar; tanımadığı öbür takma adlar bugünkü gibi yabancı kalır (P3).
  (b) Ürüne dokunulmaz; CI'da veri kökünün gerçek klasör testleri ve duman koşmaz. Kusur okul bilgisayarı için açık kalır.

## Lider kararları

- **L12 — satır sonu depoda sabitlenir.** Kökte `.gitattributes`, tek kural: `* text=auto eol=lf`. İş akışına `core.autocrlf`
  ayarı yazılmaz (yalnız CI'yı düzeltir; temiz bir kopya bu bilgisayarda da CRLF çıkarırdı). Gerekçe: indeks zaten tümüyle LF;
  Y8-8'de kurucu GitHub'da derleneceği için pakete giren dosyaların (migration'lar, betikler, lisans metni) satır sonu her
  makinede aynı olmalı.
- **L13 — her kapı kendi sonucunu verir.** `Gömülü pgTAP` ve `Duman` adımları `if: ${{ !cancelled() }}` taşır: birim testleri
  düşse de koşarlar. Gerekçe: kalan koşu hakkı sınırlı (L8), bir koşudan en çok bilgi alınmalı.
- **L14 — "Ortam bilgisi" adımı kalıcıdır.** Koşucunun kod sayfasını, geçici klasörünü, Git satır sonu ayarını, işlemci sayısını
  ve kullanıcının yerleşik Yönetici olup olmadığını (yalnız evet / hayır; SID basılmaz) tek satırda yazar. Gizli değer içermez.
- **L15 — süre sınırı 120 dakika.** `masaustu` işinin `timeout-minutes` değeri 150 → 120: en kötü durumda bedel 1,20 $ hedefini
  aşamaz. Kestirim: kurulum ≈ 3 dk + birim testleri ≈ 50 dk + pgTAP ve duman ≈ 15 – 20 dk ≈ 70 dk ≈ 0,70 $; web ≈ 0,11 $.
- **L16 — `Saat dilimi ve ekran` adımı değişmez.** Koşucuda geçti (36 sn); duman pencere açar. Cerrahi değişiklik.
- **L17 — sanal makine turu bu kartta yinelenmez.** P3 ürün kodunu değiştirir, ama değişen yol yalnız kullanıcının yazılışı
  takma adken işler; sanal makinenin ve bu bilgisayarın kullanıcısı tam SID ile yazılır. Açılışın bozulmadığını bu bilgisayarda
  `npm run duman` ve pencere testlerinin tamamı ölçer. Tur Y8-8'de koşar ("Ölçülmeyenler"e yazılır).
- **L8 sürüyor:** bu kart `ci` için 2. koşudur; toplam en çok 3. Kırmızıysa deneme-yanılma yok, neden kanıtıyla kullanıcıya.

## Arayüzler

**A1 — iş akışı (`masaustu` işi), adımlar sırayla:** `actions/checkout@v7` · `actions/setup-node@v7` · **`Ortam bilgisi`** (yeni)
· `Saat dilimi ve ekran` · `Arayüz derlemesi` · `Masaüstü bağımlılıkları` · `İkili önbelleği` · `İkililer` · `Tür denetimi` ·
`Lint` · `Birim testleri` · `Gömülü pgTAP` (`if: ${{ !cancelled() }}`) · `Duman` (`if: ${{ !cancelled() }}`). `Pencere testleri`
ve `Pencere testi çıktısı (yalnız başarısızlıkta)` adımları kalkar. `timeout-minutes: 120`. `web` işi değişmez.

`Ortam bilgisi` çıktısı tek satır: `ORTAM kodSayfasi=<n> yerlesikYonetici=<True|False> geciciKlasor=<yol> satirSonu=<değer|bos>
islemci=<n>`. Kod sayfası kayıt defterinden okunur (`HKLM:\SYSTEM\CurrentControlSet\Control\Nls\CodePage` `ACP`; `pwsh` 7'de
`[Text.Encoding]::Default` UTF-8 döner, kullanılmaz). `git config --get core.autocrlf` değer yokken 1 ile çıkar: adım düşmemeli.

**A2 — veri kökü (`src/cekirdek/veri-koku.ts`):** `guvenlikKos` betiği üç şey basar: kullanıcının SID'i, o SID'in Windows'un
SDDL'de yazdığı biçimi (`RawSecurityDescriptor('O:' + SID)` → `GetSddlForm(Owner)` çıktısının `O:` sonrası), sahip + izin
SDDL'i. `sddlCoz(sddl, kullanici?)` — `kullanici: { sid: string; yazilis: string }` verilmişse ve `yazilis` iki harfli bir takma
adsa, SDDL'deki o takma ad `sid`e çevrilir; verilmemişse davranış bugünkünün aynısıdır. Dışa açık öbür imzalar değişmez.

## Ortak kurallar (her brief'e girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosyalarına dokunursun; başka dosya
  gerekiyorsa ya da bir şey belirsizse durur, lidere sorarsın.
- Depo dosyaları yalnız Edit aracıyla değişir (yeni dosya Write ile). Commit, dal değişikliği, push, `npm install`,
  `npm run build`, `npm run e2e` yok. Alt ajan, iş akışı, yeni oturum yok. `.claude` altına yazılmaz.
- Docker ve Supabase komut satırı aracı kullanılmaz. Electron yalnız `node arac/electron-kos.ts` ile ve `ILKADIM_VERI` ile açılır;
  bu kartta hiçbir paket Electron açmaz. Saat dilimi, ekran çözünürlüğü, disk şifrelemesi ve sistem ayarı değiştirilmez.
- Yoruma ve canlı belgeye satır numarası yazılmaz (simge adı yazılır). Gizli değer hiçbir çıktıya yazılmaz.
- Graphify: `graphify-out/graph.json` varsa ilk aramadan önce `graphify query "<soru>"` koşulur; işçi `graphify update` koşmaz.
- Rapor: değişen dosyaların tam listesi + her kabul satırı için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Paketler (dosyalar çakışmaz; üçü birlikte koşar)

### P1 — CI ve satır sonu (efor `medium`)

**Dosyalar:** `.gitattributes` (YENİ) · `.github/workflows/saas-ci.yml` · `apps/desktop/tests/ci-bekcisi.test.ts` ·
`apps/desktop/README.md` (yalnız CI bölümü) · `README.md` (yalnız CI maddesi) · `teknik-mimari.md` (yalnız §12.1, §12.3 ve §21.21).

**İş:** L12 – L16 ve A1. Bekçi yeni kuralları kilitler: adım listesi A1'deki gibi; iş akışında `npm run e2e` geçmez; `masaustu`
`timeout-minutes: 120`; `Gömülü pgTAP` ve `Duman` adımlarında `if: ${{ !cancelled() }}`; `.gitattributes` içeriği tek kural
satırı. Belgeler pencere testlerinin CI'da koşmadığını (K-Y8-31) ve nedenini (süre, bedel) söyler.

| Kabul | Komut | Beklenen |
|---|---|---|
| CI2-1 | `apps/desktop`: `npx vitest run tests/ci-bekcisi.test.ts` | tümü geçer; her yeni kural için bozma örneği (kural bozulunca ihlal üretildiği) vardır |
| CI2-2 | kök: `git ls-files --eol \| awk '{print $3}' \| sort \| uniq -c` | tek satır: `attr/text=auto eol=lf` (ikili dosyalar dahil hepsi bu özniteliği taşır) |
| CI2-3 | kök: `git status --porcelain` (`.gitattributes` eklendikten sonra) | yalnız bu kartın paketlerinin dosyaları; satır sonu yüzünden değişmiş görünen başka dosya 0 |
| CI2-4 | kök: `git grep -n "npm run e2e" -- .github` | 0 satır |
| CI2-5 | `apps/desktop`: `npm run typecheck` · `npm run lint`; kök: satır atıf üç kip | 0 hata; `"isaretsiz":0` |

### P2 — testlerin koşucuya dayanıklılığı (efor `high`)

**Dosyalar:** `apps/desktop/tests/kilit-yonetici.test.ts` · `apps/desktop/tests/disk-sifreleme-oku.test.ts` ·
`apps/desktop/tests/surec-postgres.test.ts` · `apps/desktop/tests/vm-betik-bekcisi.test.ts`. Ürün kodu ve `arac/` değişmez.

**İş (bulgu 2, 3, 5, 6):**
1. `kilit-yonetici`: dosyanın süre sınırı 30 000 ms olur (dosya düzeyinde tek yerden). İddialar değişmez.
2. `disk-sifreleme-oku` "bu bilgisayarda gerçek okuma": `CI` ortam değişkeni varken ve sonuç `zaman-asimi` ise okuma iddiaları
   (hata yok, `ham` tam sayı, süre) atlanır; "başlatılan `powershell.exe` geride kalmaz" iddiası her durumda koşar. `CI`
   yokken test bugünkünün aynısıdır.
3. `surec-postgres` "Türkçe program yolu": yalnız sistemin kod sayfası 1254 iken koşar; değilse atlanır ve nedeni testin adında
   ya da çıktısında görünür. Kod sayfası kayıt defterinden okunur (A1'deki anahtar). Bu bilgisayarda (1254) test KOŞMALIDIR.
4. `vm-betik-bekcisi` VB-5 "klasor-ozet": geçici kök uzun adla verilir (kısa adlı `os.tmpdir()` uzun ada çevrilir).

| Kabul | Komut (`apps/desktop`) | Beklenen |
|---|---|---|
| TD-1 | `npx vitest run tests/kilit-yonetici.test.ts` | 50 / 50; rapora en yavaş testin yerel süresi yazılır |
| TD-2 | `npx vitest run tests/disk-sifreleme-oku.test.ts` ve aynı komut `CI=true` ile | ikisinde 15 / 15 (bu bilgisayarda okuma başarılıdır; `CI=true` iken de tüm iddialar koşar) |
| TD-3 | `npx vitest run tests/surec-postgres.test.ts` | 21 / 21, atlanan 0 |
| TD-4 | `npx vitest run tests/vm-betik-bekcisi.test.ts`; ek kanıt: `TEMP` ve `TMP` kısa adlı bir klasöre çevrilerek yalnız VB-5 "klasor-ozet" | 137 / 137; kısa adla: değişiklikten ÖNCE kırmızı (`yol-izinsiz`), SONRA yeşil. Bu bilgisayarda kısa ad üretilemiyorsa rapora nedeniyle yazılır |
| TD-5 | `npm run typecheck` · `npm run lint`; kök: satır atıf üç kip | 0 hata; `"isaretsiz":0` |

### P3 — veri kökü: kullanıcının SDDL yazılışı (efor `high`; K-Y8-32 (a) onaylanırsa)

**Dosyalar:** `apps/desktop/src/cekirdek/veri-koku.ts` · `apps/desktop/tests/veri-koku.test.ts`.

**İş (bulgu 4, A2):** yalnız Windows'un o anda geçerli kullanıcı için ürettiği yazılış kullanıcının SID'ine çevrilir. Güvenlik
yönü korunur: tabloda olmayan başka her takma ad yabancı kalır; yazılış okunamazsa ya da betik çıktısı beklenen biçimde değilse
hata `okunamadi`dır (kök güvenilir sayılmaz). `hedefSddl`, `kokKarari` tablosu ve hata türleri değişmez.

| Kabul | Komut (`apps/desktop`) | Beklenen |
|---|---|---|
| VK-1 | yeni birim testi, değişiklikten ÖNCE: "kullanıcı SDDL'de `LA` diye yazılmışken hedef biçim uygun sayılır" | KIRMIZI (bugünkü kod `LA`yı yabancı sayar) |
| VK-2 | `npx vitest run tests/veri-koku.test.ts` | hepsi geçer (bugünkü 39 + yeniler). Yeni iddialar: (a) yazılış `LA`, izin listesinde `LA` + `BA` + `SY` → `uygun`; (b) yazılış tam SID iken izin listesindeki `LA` yabancıdır → dolu kökte `reddet` (izin), boş kökte `uygula`; (c) yazılış boş ya da biçimsiz → `okunamadi`; (d) sahip `LA` ve yazılış `LA` → sahip güvenilir |
| VK-3 | `npx vitest run tests/veri-koku.test.ts` içindeki "gerçek klasör" testleri | bu bilgisayarda geçer (kullanıcı tam SID ile yazılır; davranış değişmez) |
| VK-4 | `npm run typecheck` · `npm run lint`; kök: satır atıf üç kip | 0 hata; `"isaretsiz":0` |
| VK-5 | `git diff --stat -- apps/desktop/src` | yalnız `veri-koku.ts` |

## Review Focus (lider denetimi)

1. `.gitattributes` eklenince bu bilgisayarda CRLF duran çalışma dosyaları (712 dosya) "değişmiş" görünmemeli.
2. P3: kullanıcı yerleşik Yönetici DEĞİLKEN izin listesindeki `LA` güvenilir sayılmamalı (VK-2 (b)).
3. P2-2: gevşetme yalnız `CI` + `zaman-asimi` birlikteyken işlemeli; yerelde hiçbir iddia atlanmamalı.
4. P2-3: kod sayfası koşulu bu bilgisayarda testi atlamamalı (TD-3 "atlanan 0").
5. L13: ikililer adımı düşmüşken pgTAP ve duman hızlı ve anlaşılır biçimde düşmeli, asılı kalmamalı.

## Lider adımları

1. Üç oturumu aç (Opus 5.5; P1 `medium`, P2 ve P3 `high`); `get_session` ile model ve eforu doğrula.
2. Raporları oku; `git diff` ve `git status --porcelain` ile sahipliği ölç; her kabul satırını kendin koş.
3. Temiz kopya ölçümü: depoyu scratch klasörüne kopyala (`git clone`), `.gitattributes`i içine koyup dosyaları yeniden çıkar →
   `git ls-files --eol` çalışma ağacı sütununda `w/crlf` 0.
4. Kapılar (işçiler boşta): `apps/web` `npx tsc --noEmit`, `npm run lint`, bekçi testleri (`satir-atif`, `yerel-anlatim`, `bulut`),
   `npm run build` · `apps/desktop` `npm run typecheck`, `npm run lint`, `npx vitest run` (beklenen 104 dosya, düşen 0),
   gömülü pgTAP 116 / 4 957, `npm run duman`, `npm run e2e` (tamamı; P3 açılış yolunu değiştirir) · satır atıf üç kip.
5. `graphify update .` · koşu kaydı · CLAUDE.md "Hesap/altyapı durumu" Actions satırı (pencere testleri CI'da değil; liderin
   dosyası, aynı commit) · Y8 aşama planına K-Y8-31 ve K-Y8-32 · hafıza · 5 satırlık özet → commit onayı.
6. Ayrı onayla push → `ci` 2. koşu arka planda izlenir → `ORTAM` satırı, adım süreleri, bedel karta. Kırmızıysa L8.

## 🔒 Kullanıcı adımları

Yok. (Kararlar: K-Y8-32; onaylar: plan, commit, push.)

## Kapsam dışı (devir)

- İngilizce kod sayfalı Windows'ta Türkçe harfli program yolu (kullanıcı adı) ile veritabanının kurulamaması olasılığı (bulgu 6):
  önce "Ortam bilgisi" çıktısıyla doğrulanır; ürün kararı Y8-9 / Y8-10'da okul bilgisayarı olgularıyla birlikte ele alınır.
- Birim testlerinin koşucudaki süresi (`yedek-geri-yukle` 1 290 sn): hızlandırma bu kartta yok.
- Pencere testlerinin CI'ya geri alınması (elle başlatılan ayrı iş): K-Y8-31 gereği yok; yeniden önerilmez.
- Y8-7 kartının kapsam dışı listesi aynen sürer.

## Koşu kaydı

- **Onay (2026-12-21).** Kullanıcı: "Onaylıyorum" — üç paket, K-Y8-32 = (a).
- **Oturumlar (üçü birlikte, 14:49; `get_session` ile doğrulandı: model `claude-opus-5-5`).** P1 `local_4f42fdbd-5104-4eb8-99f6-9b2b68042006`
  (efor `medium`) · P2 `local_9770a540-eb5b-4d1d-9eb8-ad3e735d5893` (efor `high`) · P3 `local_7a62f766-0287-4beb-815d-fa042b8fcaa9`
  (efor `high`). Klasör ve `dev` dalı paylaşılır; dosya listeleri çakışmaz.
- **Raporlar (üçü de ilk turda bitti; geri gönderim yok).**
  - **P1:** 6 dosya. Bekçi 36 → 46 test (10 yeni bozma örneği; yeni kurallar: süre tam 120 dakika, `kosul:Gömülü pgTAP`,
    `kosul:Duman`, `pencere-testi`, `git-oznitelikleri`). İşçi karar adlarını belgelere `L-12` biçiminde yazdı (satır atıf aracı
    `L` + iki rakamı satır sayar). Kapsam dışı bulgusu: `Ortam bilgisi` adımının içeriği bekçide kilitli değil (yalnız adı ve sırası).
  - **P2:** 4 dosya, ürün kodu aynı. `kilit-yonetici` `vi.setConfig({ testTimeout: 30_000 })` (en yavaş test yerelde 4 476 ms —
    varsayılan sınıra yerelde de çok yakınmış) · `disk-sifreleme-oku` gevşetme yalnız `CI` + `zaman-asimi` · `surec-postgres`
    `it.skipIf` kod sayfası 1254 değilse (kayıt defterinden `reg.exe` ile) · `vm-betik-bekcisi` VB-5 `fs.realpathSync.native`.
    **Kısa ad kanıtı:** `TEMP` / `TMP` var olan kısa adlı bir klasöre çevrilince VB-5 değişiklikten önce kırmızı (`yol-izinsiz`),
    sonra yeşil — bulgu 5 böylece KESİNLEŞTİ.
  - **P3:** 2 dosya. Betik üç satır basar; `guvenlikKos` yazılışı denetler (kullanıcının kendi SID'i ya da iki büyük harfli takma ad;
    başkası hata); `kimlikCoz` yalnız kullanıcının yazılışına eşit takma adı kullanıcının SID'ine çevirir. VK-1 kırmızısı görüldü
    (`expected [ 'LA', … ]`); testler 39 → 51. Not: yazma çağrısında biçimsiz çıktı var olan kalıba uyarak `izin-uygulanamadi`,
    okuma çağrısında `okunamadi` verir — ikisi de kökü güvenilir saymaz.
- **Lider okuması.** `git status --porcelain` 15 satır: P1 6, P2 4, P3 2, lider 3 (iki kart + aşama planı) — paket dışı dosya yok.
  İş akışı farkı A1 ile birebir; `Ortam bilgisi` SID basmıyor. `veri-koku.ts` farkı 36 satır: çeviri yalnız takma ad dalında ve
  yalnız `metin === kullanici.yazilis` iken; yazılış tam SID'ken hiçbir dal değişmiyor (bu bilgisayar ve sanal makine).
- **Temiz kopya ölçümü (lider adımı 3).** Scratch klasöründe iki kopya (`git clone --shared --no-checkout`, `core.autocrlf=true`):
  `.gitattributes` YOKKEN çıkarılan 2 432 metin dosyasının hepsi `w/crlf` (bulgu 1 bu bilgisayarda yeniden üretildi);
  `.gitattributes` VARKEN hepsi `w/lf`, `git status` yalnız `?? .gitattributes`.
- **Kabul ölçütleri (lider koşusu; hepsi karşılandı).**
  - CI2-1 `ci-bekcisi` 46 / 46 · CI2-2 `git ls-files --eol` üçüncü ve dördüncü sütun tek satır `2437 attr/text=auto eol=lf` (kartın
    komutu yalnız üçüncü sütunu basar; işçinin notu doğru) · CI2-3 paket dışı değişmiş dosya yok · CI2-4 0 satır · CI2-5 çıkış 0.
  - TD-1 50 / 50 · TD-2 15 / 15, `CI=true` ile de 15 / 15 (`DISK_OKUMA ham=1 sureMs=208 hata=null` — okuma başarılıyken iddialar
    koşuyor) · TD-3 21 / 21, atlanan 0 · TD-4 137 / 137 · `paket-yerlesim-bekcisi` 15 / 15 · TD-5 çıkış 0.
  - VK-2 51 / 51 · VK-3 gerçek klasör testleri geçti · VK-4 çıkış 0 · VK-5 `apps/desktop/src` altında yalnız `veri-koku.ts`.
- **Review Focus.** 1 karşılandı (CRLF duran 712 dosyadan hiçbiri değişmiş görünmüyor) · 2 karşılandı (test "yazılış tam SID iken
  izin listesindeki LA yabancıdır") · 3 karşılandı (koşul `Boolean(process.env.CI) && sonuc.hata === 'zaman-asimi'`; yerelde iddia
  atlanmadı) · 4 karşılandı (atlanan 0) · 5 ÖLÇÜLMEDİ: ikililer eksikken pgTAP ve dumanın ne kadar çabuk düştüğü bu bilgisayarda
  denenmedi (ikilileri silmek gerekirdi); ürün ikilileri açılışta `ikilileriDenetle` ile sınar, üst sınır işin 120 dakikasıdır.
- **Kapılar (2026-12-21, 14:55 – 16:02; işçiler boşta; hepsi çıkış 0).** Web: `npx tsc --noEmit`, `npm run lint`, üç bekçi
  (`satir-atif`, `yerel-anlatim`, `bulut`) 140 / 140, `npm run build`. Masaüstü: `npm run typecheck`, `npm run lint`,
  `npx vitest run` **104 dosya, 1 964 / 1 964** (1 942 + bekçide 10 + veri kökünde 12; süre 1 063 sn), gömülü pgTAP
  `PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0`, `DUMAN_OK electron=45.7.0`, `npm run e2e`
  **201 / 201 (43,0 dk)**. Satır atıf üç kip `"isaretsiz":0`. Koşu sonunda `postgres.exe` / `postgrest.exe` / `electron.exe` 0.
  `graphify update .` koşuldu.
- **Kapanış belgeleri (lider).** CLAUDE.md geçiş takvimi ve "Hesap/altyapı durumu" Actions satırı (pencere testleri CI'da değil,
  süre sınırı 120 dakika, satır sonu LF) · Y8 aşama planına K-Y8-31 ve K-Y8-32 · hafıza.
- **Devir.** `Ortam bilgisi` adımının içeriği bekçide kilitli değil (P1 bulgusu) · Review Focus 5 ölçülmedi · sanal makine turu
  bu kartta yinelenmedi (L17; Y8-8'de koşar — `veri-koku.ts` değişikliği orada kurulu programla da sınanır) · `ci` 2. koşusu
  commit ve push onayından sonra.
- **Commit ve push (2026-12-21).** Kullanıcı: "Evet, commit at" → yerel commit `a1d3092f` (16 dosya). Kullanıcı: "Evet, push et" →
  `git push origin dev` çıkış 0, `5c87462d..a1d3092f`; `main`e dokunulmadı.
- **`ci` 2. koşusu 50813859922 (push, `a1d3092f`) — YEŞİL.** Toplam hak 3 koşudan 2'si kullanıldı (L8).
  - `ORTAM kodSayfasi=1252 yerlesikYonetici=True geciciKlasor=C:\Users\RUNNER~1\AppData\Local\Temp satirSonu=true islemci=2` —
    üç "olası" neden doğrulandı: koşucu kullanıcısı yerleşik Yönetici (bulgu 4), geçici klasör kısa adlı (bulgu 5), kod sayfası
    Türkçe değil (bulgu 6). `core.autocrlf` koşucuda `true`; `.gitattributes` onu geçersiz kılıyor (satır sonu testleri geçti).
  - `web` yeşil, 15 dk 29 sn (`npm run test` 817 sn; 411 dosya 7 516 / 7 516).
  - `masaustu` yeşil, 48 dk 29 sn: ortam bilgisi 1 sn · saat dilimi ve ekran 28 sn · arayüz derlemesi 77 sn · bağımlılıklar 18 sn ·
    ikililer 14 sn · tür denetimi 14 sn · lint 10 sn · **birim testleri 2 600 sn — 104 dosya, 1 963 geçti, 1 atlandı** · gömülü
    pgTAP 54 sn (`PGTAP dosya=116 kirilan=0 toplam=4957 gecen=4957 basarisiz=0 veriDegisti=0`) · duman 48 sn (`DUMAN_OK
    electron=45.7.0`).
  - Atlanan tek test `surec-postgres` Türkçe program yolu (kod sayfası 1252; P2'nin koşulu). `disk-sifreleme-oku` koşucuda yine
    zaman aşımına düştü (`DISK_OKUMA ham=null sureMs=10016 hata=zaman-asimi`); okuma iddiaları atlandı, süreç iddiaları koştu.
  - Veri kökünün "gerçek klasör" testleri ve duman yerleşik Yönetici hesabıyla geçti: K-Y8-32 düzeltmesi koşucuda doğrulandı.
  - **Bedel ≈ 0,59 $** (masaüstü 49 dk × 0,010 + web 16 dk × 0,006); hedef 1,20 $ (K-Y8-17). İki koşunun toplamı ≈ 1,24 $.
- **Açık kalan (devir).** Kod sayfası Türkçe olmayan Windows'ta Türkçe harfli program yoluyla veritabanının kurulması CI'da
  ölçülmüyor (test atlanıyor); ürün kararı Y8-9 / Y8-10'da. Koşucuda gerçek disk okuması 10 saniyede bitmiyor (yalnız test
  ortamı; ürün zaman aşımını "okunamadı" sayar).
