# Y8-8b — herkese açık depo ve lisans (ek kart)

> **DURUM:** AKTARILDI 2026-12-21 — kaynak `kariazep/ilk-adim` deposunda (geçmişsiz tek commit, yalnız `dev`); sırada 🔒
> adımlar 3 – 5, `ci` sonucu ve kural commit'i (ayrıntı "Koşu kaydı"nda). Önceki durum: üç paket kabul edildi. Onay: kullanıcı
> "Onaylıyorum" (üç paket; K-Y8-35 … K-Y8-39 hepsinde (a); K-YW-53 kurucu cümlesi önerilen metinle). Yeni depo adı
> `kariazep/ilk-adim`. Commit, yeni depoya gönderim ve kural değişikliği için ayrı ayrı onay istenir; 🔒 adımlar kullanıcıda.

**Goal:** İLK ADIM'ın kaynağı, ticari kullanıma kapalı bir lisansla, herkesin okuyup katkı verebileceği yeni bir herkese
açık GitHub deposunda yaşar; geliştirme ve iş akışları oraya taşınır.

**Architecture:** Bugünkü özel depo geçmişiyle birlikte arşiv olarak kalır. Temizlenmiş güncel ağaç, geçmiş taşınmadan, tek
commit olarak yeni herkese açık depoya girer ve çalışma klasörü o depoya bağlanır. Dağıtım deposu
(`kariazep/ilk-adim-kurulum`) ve güncelleme düzeni değişmez.

**Tech Stack:** git, GitHub (ücretsiz plan, herkese açık depo), GitHub Actions (standart koşucular), PolyForm Noncommercial
1.0.0 lisans metni.

**Spec:** ayrı tasarım belgesi yok. Dayanak kullanıcının 2026-12-21 talimatıdır: "ilk adım uygulamamızı herkese açık ve
herkesin geliştirmek için destek verebileceği bir repoya dönüştürmek istiyorum … asla ticari kullanıma izin vermeyecek
şekilde". Araştırma ve ölçümler aşağıda "Kanıt"ta.

## Global Constraints

- Depoyu herkese açmak geri alınması zor bir adımdır: yayımlanan içerik kopyalanmış sayılır. Her dışa dönük adım (dosya
  silme, commit, yeni depoya gönderme) ayrı açık onay ister.
- Gizli değer, gerçek okul verisi, gerçek kişi bilgisi ve kullanıcının kişisel e-postası herkese açık depoya girmez. Jetonun
  değeri hiçbir çıktıya yazılmaz; yalnız adı yazılır: `DAGITIM_JETONU`.
- Lisans metni resmî kaynaktan birebir alınır; tek harfi değiştirilmez. Metnin üstüne yalnız telif satırı ve lisansın
  istediği bildirim satırı eklenir.
- Hukuki metin değişikliği kullanıcı onayı ister (K-YW-53): kurucudaki kullanım koşullarının yeni cümlesi aşağıda birebir
  yazılıdır; işçi başka cümle değiştirmez.
- Yeni depoda `main` dalı teslime dek AÇILMAZ (K-YW-52; `main`e gönderim yayım hattını asıl sürüm olarak başlatır). Yeni
  deponun varsayılan dalı `dev` olur.
- Dal politikası, commit dili ve tipleri, "açık onaysız commit / push yok" kuralları aynen sürer. Lider proje kodu yazmaz.
- Docker ve Supabase komut satırı aracı kullanılmaz; paketlenmiş program ve kurucu bu bilgisayarda çalıştırılmaz.

## Kanıt (lider, 2026-12-21)

1. **Lisanslar.** MIT ve Apache-2.0 ticari kullanıma izin verir; açık kaynak tanımının 6. maddesi kullanım alanı
   dışlamayı kabul etmez. PolyForm Noncommercial 1.0.0 ticari olmayan her amacı izinli sayar ve eğitim kurumlarının
   kullanımını, fon kaynağına bakmadan, izinli amaç sayar. Creative Commons kendi lisanslarını yazılım için önermez.
2. **Actions.** Herkese açık depoda standart GitHub koşucuları ücretsiz ve sınırsızdır; büyük koşucular ücretlidir. İki iş
   akışı da standart koşucu kullanır (`ubuntu-latest`, `windows-2025`).
3. **Bugünkü lisans.** Kökte `LICENSE`: tescilli, "Tüm hakları saklıdır" (Türkçe ve İngilizce). `README.md` ve
   `README.en.md` rozet ve "Lisans" bölümüyle aynısını söyler. İki `package.json`da `license` alanı yok. Kurucu
   `apps/desktop/kurucu/lisans.txt` metnini gösterir; 1. maddesinin ikinci cümlesi: "Program bu okulun kullanımına
   verilmiştir; başka kişi ya da kurumlara dağıtılamaz, satılamaz."
4. **Ağaç.** 2 448 izlenen dosya: `apps` 1 329, `supabase` 450, `packages` 55, `docs` 489 (`superpowers` 278, `audit` 121,
   `plans` 34, `gorev-kartlari` 33, `arsiv` 19, `runbooks` 2), `.claude` 12, `.github` 2, `legal` 3. 40 test dosyası
   `teknik-mimari.md`yi ya da `docs/` altını okur: belgeler ağaçtan topluca çıkarılamaz.
5. **Geçmişte gizli değer izi** (2 322 commit; yalnız kalıp sayıldı, değer basılmadı). Google anahtarı kalıbı 5 commit'te,
   eski uygulamanın üç dosyasında (`firebase-applet-config.json`, `src/lib/firebase.ts`, `src/server/createApiApp.ts`);
   kullanıcı bu anahtarların iptal edildiğini bildirmişti. JWT kalıbı yalnız Supabase'in herkesçe bilinen yerel deneme
   anahtarları (`iss: supabase-demo`). Özel anahtar bloğu, GitHub / Supabase / Resend jetonu, Turnstile gizli değeri ve
   izlenmiş `.env` dosyası yok (yalnız `.env.example`).
6. **Güncel ağaçta kişisel ve hesap izi.**
   - Kullanıcının kişisel e-postası 1 dosyada: `apps/web/src/lib/destek.ts` `DESTEK_EPOSTA` (programın destek adresi).
   - Git kimliğinin e-postası kişisel adrestir: yeni depodaki commit bu adresle atılırsa herkese görünür.
   - Gerçek okul izi olabilecek alan adı 1 dosyada: `docs/arsiv/design-handoff-tema-v2/design/Anaokulu Uygulama v2.dc.html`
     (14 geçiş); `docs/arsiv/eski-uygulama/PRELAUNCH_AUDIT.md` içinde bir okul alan adı (2 geçiş).
   - Öbür e-posta alan adları örnek adreslerdir (`test.local`, `ornek.*`, `example.com` …).
   - Kapatılmış hesapların izleri: Sentry adresi kalıbı 5 belgede, Supabase proje adresi 5 belgede, eski site adresi 45
     dosyada. Anahtar değil, adrestir; Supabase projeleri duraklatılmış, silinmemiştir.
   - Telefon numarası kalıbı test dışı 73 dosyada: incelenmedi (çoğu örnek veri olmalı; P3 inceler).
7. **Bağımlılıklar.** Paketlenen 220 bağımlılığın lisans dökümünde GPL ailesi yok (MIT 174, ISC 26, öbürleri izin verici).
   Web tarafında `jszip` çift lisanslıdır (MIT seçilir); `lightningcss` MPL-2.0'dır ve derleme aracıdır.
8. **Depo adı.** Bugünkü depo adı 14 dosyada geçer; hiçbiri `apps`, `supabase`, `packages` ya da `.github` altında değildir.

## Kullanıcı kararları

- **K-Y8-34 — lisans: PolyForm Noncommercial 1.0.0** (kullanıcı, 2026-12-21: "PolyForm Noncommercial"). Yeniden
  önerilmeyecekler: MIT, Apache-2.0 (ticari kullanımı yasaklamaz), CC BY-NC (yazılım için önerilmez).
- **K-Y8-35 — depo yolu.** (a) **yeni herkese açık depo, geçmiş taşınmaz** (öneri: eski anahtarlar ve taranmamış geçmiş
  hiç açılmaz) · (b) bugünkü depo geçmişiyle birlikte herkese açılır.
- **K-Y8-36 — yeni deponun adı.** (a) **`kariazep/ilk-adim`** (öneri) · (b) kullanıcının vereceği başka ad.
- **K-Y8-37 — iç belgeler.** (a) **`docs/arsiv` (19 dosya; eski uygulamanın arşivi, gerçek okul izi burada) yeni depoya
  girmez, öbür belgeler girer** (öneri) · (b) bütün belgeler girer, yalnız okul izi maskelenir. Not: `docs/audit` ve planlar
  bilinen açıkları ve devirleri anlatır; herkese görünür olur. Program yerel çalıştığı için bu bilgiyi kullanmak bilgisayara
  erişim gerektirir.
- **K-Y8-38 — katkı kuralı.** (a) **katkılar aynı lisansla kabul edilir ve katkı veren, proje sahibine katkısını başka
  lisansla da verme hakkı tanır** (öneri: ileride lisans değiştirmek ya da özel izin vermek sende kalır) · (b) katkılar yalnız
  aynı lisansla kabul edilir.
- **K-Y8-39 — destek adresi.** (a) **programdaki destek adresi değişmez** (okullar zaten görüyor; herkese açık olur) ·
  (b) kullanıcının vereceği başka adrese çevrilir.
- **K-YW-53 — kurucudaki kullanım koşulları, 1. maddenin ikinci cümlesi.** Bugünkü: "Program bu okulun kullanımına
  verilmiştir; başka kişi ya da kurumlara dağıtılamaz, satılamaz." Önerilen: "Program ücretsizdir ve PolyForm Noncommercial
  1.0.0 lisansıyla sunulur: okullar ve ticari amaç gütmeyen herkes kullanabilir, kopyalayabilir ve değiştirebilir; satılamaz
  ve ticari amaçla kullanılamaz. Lisansın tam metni kurulum klasöründeki LICENSE dosyasındadır."

## Arayüzler

- **A1 — lisans dosyası.** Kökte `LICENSE`: ilk satır `İLK ADIM — Copyright (c) 2026 Ömer Koçak`; boş satır;
  `Required Notice: Copyright (c) 2026 Ömer Koçak (https://github.com/<K-Y8-36 adı>)`; boş satır; ardından resmî metin
  birebir. Resmî metni lider indirir ve işçiye scratchpad yolunu verir (kaynak: PolyForm Project'in kendi sitesi; yaklaşık
  3 KB; bu plan onayı indirmeyi de kapsar). SPDX kimliği: `PolyForm-Noncommercial-1.0.0`.
- **A2 — paket alanı.** İki `package.json`da `"license": "PolyForm-Noncommercial-1.0.0"`; başka alan değişmez.
- **A3 — kurucuya giren lisans.** Kullanım koşullarının yeni cümlesi "kurulum klasöründeki LICENSE dosyası" der: `LICENSE`
  kurulum klasörünün köküne, `electron-builder.yml`de üçüncü taraf lisans dökümünü taşıyan aynı anahtarla girer (dökümün
  yanına). Paket yerleşimini ya da dosya sayısını ölçen başka bir test bu yüzden düşerse işçi durur ve lidere bildirir.
- **A4 — açık depo bekçisi.** `apps/web/tests/acik-depo-bekcisi.test.ts`: izlenen metin dosyalarında (a) izinli listede
  olmayan e-posta alan adı, (b) `gmail.com` (K-Y8-39 (a) ise yalnız `apps/web/src/lib/destek.ts` istisna), (c) jeton
  kalıpları (GitHub, Google, Supabase gizli anahtarı, özel anahtar bloğu), (d) `docs/arsiv` klasörü bulunmaz. İzinli alan
  adı listesi testin içinde sabittir; yeni alan adı eklemek listeyi güncellemeyi gerektirir.

## Paketler

Üç paket; dosyaları çakışmaz. Üçü birlikte koşar.

### P1 — lisans ve topluluk dosyaları (efor `medium`)

Dosyalar: `LICENSE` · `README.md` · `README.en.md` · `CONTRIBUTING.md` (yeni) · `SECURITY.md` (yeni) ·
`apps/desktop/package.json` · `apps/web/package.json` · `teknik-mimari.md` (yalnız lisans, depo adı ve Actions kotası geçen
cümleler).

İş: A1 ve A2 · iki README'de rozet ve "Lisans" bölümü (kaynağı açık, ticari kullanıma kapalı; "açık kaynak" denmez; okullar
ücretsiz kullanır) ve kısa "Katkı" bölümü · `CONTRIBUTING.md` (Türkçe; nasıl kurulur ve test edilir — var olan README
bölümlerine bağlantı; dal ve commit kuralı; K-Y8-38'in seçilen cümlesi; kişisel veri ve gizli değer gönderilmez) ·
`SECURITY.md` (güvenlik açığı herkese açık kayıt açılmadan, GitHub'ın özel bildirim düğmesiyle bildirilir) · depo adı yeni
adla.

| Kabul | Komut | Beklenen |
|---|---|---|
| AD-1 | lisans gövdesinin SHA-256'sı ile liderin verdiği kaynak dosyanın SHA-256'sı | aynı |
| AD-2 | `git grep -n -i -e "tescilli" -e "proprietary" -e "hakları saklıdır" -- LICENSE README.md README.en.md` | 0 satır |
| AD-3 | `node -p "require('./apps/desktop/package.json').license"` ve web için aynısı | `PolyForm-Noncommercial-1.0.0` |
| AD-4 | `git grep -n "açık kaynak" -- README.md CONTRIBUTING.md` | projeyi açık kaynak diye tanıtan cümle yok |
| AD-5 | kökten satır atıf aracı `--belgeler --ozet` | `"isaretsiz":0` |
| AD-6 | `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts` | geçer |

### P2 — kurucudaki kullanım koşulları (efor `high`: hukuki metin ve kurucu testleri)

Dosyalar: `apps/desktop/kurucu/lisans.txt` · `apps/desktop/electron-builder.yml` · `apps/desktop/tests/kurucu-betik-bekcisi.test.ts` ·
`apps/desktop/tests/paket-yerlesim-bekcisi.test.ts` · `apps/web/src/lib/destek.ts` (yalnız K-Y8-39 (b) seçilirse).

İş: 1. maddenin ikinci cümlesi K-YW-53'teki metinle değişir; dosyanın ilk satırı, BOM'u, satır sonu ve öbür maddeleri
değişmez (sanal makine sürücüsü ilk satırı ve KVKK dizgisini okur) · A3 · iki bekçi yeni cümleyi ve `LICENSE`in pakete
girdiğini kilitler (önce kırmızı).

| Kabul | Komut | Beklenen |
|---|---|---|
| KK-1 | `npx vitest run tests/kurucu-betik-bekcisi.test.ts tests/paket-yerlesim-bekcisi.test.ts tests/vm-adim-uret.test.ts tests/lisans-notu.test.ts` | geçer |
| KK-2 | `git diff --stat -- apps/desktop/kurucu/lisans.txt` | tek satır değişmiş |
| KK-3 | `head -c 3 apps/desktop/kurucu/lisans.txt` onaltılık dökümü | `efbbbf` (BOM yerinde) |
| KK-4 | `npm run typecheck`, `npm run lint` | 0, 0 |

### P3 — yayım öncesi temizlik ve bekçi (efor `high`: güvenlik)

Dosyalar: `docs/arsiv/**` (silinir; K-Y8-37 (a)) · `apps/web/tests/acik-depo-bekcisi.test.ts` (yeni).

İş: `docs/arsiv` silinir ve silmenin kırdığı test olup olmadığı ölçülür (kıran dosya P3'ün değilse lidere bildirilir) · A4,
her kural önce kırmızı görülür · test dışı 73 dosyadaki telefon kalıpları incelenir: gerçek numara izlenimi veren her biri
dosya adıyla raporlanır (düzeltme lidere sorulur) · kapatılmış hesap adresleri (Sentry, Supabase, eski site) raporlanır;
değiştirilmez.

| Kabul | Komut | Beklenen |
|---|---|---|
| YT-1 | `git ls-files docs/arsiv` | boş |
| YT-2 | `apps/web` içinde `npx vitest run tests/acik-depo-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts tests/kontrast.test.ts` | geçer |
| YT-3 | bekçinin dört kuralı için kırmızı kanıtı | raporda |
| YT-4 | `npx tsc --noEmit`, `npm run lint` (`apps/web`) | 0, 0 |

## Review Focus

1. Lisans metni birebir mi: tek karakter fark lisansı tartışmalı kılar (AD-1).
2. Yeni depodaki commit kişisel e-postayla atılmamalı (lider adımı 6; gönderimden önce `git log -1 --format=%ae` okunur).
3. `docs/arsiv` silinince 40 belge okuyan testten biri düşüyor mu (lider tam test takımını koşar).
4. Kurucunun lisans sayfası sanal makinede hâlâ tanınıyor mu: ilk satır ve KVKK dizgisi değişmedi (KK-1; gerçek ölçüm Y8-8
   YL-8'de, CI'nın kurucusuyla).
5. Dışarıdan gelen çekme isteği gizli değere ulaşamamalı: iki iş akışında `pull_request` tetikleyicisi yok (bekçiler
   kilitli); yeni depoda dış katkıcıların iş akışı onay ister (🔒 adım).

## Lider adımları

1. Onaydan sonra resmî lisans metnini indir, SHA-256'sını karta yaz; üç işçi oturumunu aç.
2. Raporları oku; `git diff`, sahiplik; kabul ölçütlerini kendin koş.
3. Kapılar: web `tsc`, `lint`, tam `vitest`, `build` · masaüstü `typecheck`, `lint`, tam `vitest`, duman · satır atıf üç kip ·
   `graphify update .`. pgTAP ve pencere testleri koşulmaz (veritabanı ve ekran değişmiyor).
4. 5 satırlık özet → commit onayı (özel depoda `dev`).
5. 🔒 kullanıcı adımları 1 – 2 (e-posta gizliliği, yeni boş depo).
6. Geçmişsiz aktarım (ayrı onay): güncel ağaç geçici klasöre çıkarılır (`git archive`), orada yeni depo başlatılır, tek commit
   GitHub'ın gizli e-posta adresiyle atılır, bir kez daha jeton ve e-posta taraması yapılır, yalnız `dev` dalı yeni depoya
   gönderilir. Çalışma klasörünün `origin`i yeni depoya çevrilir; eski depo `ozel-arsiv` adıyla uzak depo olarak kalır.
7. 🔒 kullanıcı adımları 3 – 5 (jeton, Actions ayarları, eski deponun arşivlenmesi).
8. Yeni depoda `ci` yeşil → Y8-8 kartının kalan adımları (`deneme-0.9.0` etiketi, yayım koşusu, ölçümler) yeni depoda sürer.
9. Kural commit'i (ayrı onay): `CLAUDE.md` (depo adı, lisans, "her gönderim herkese açıktır" kuralı, Actions satırı),
   teknik-mimari §19, hafıza (`github-repo-bilgisi`, `depo-herkese-acik-niyeti`).

## 🔒 Kullanıcı adımları

1. GitHub → Settings → Emails → "Keep my email addresses private" ve "Block command line pushes that expose my email"
   işaretli; sayfada yazan `…@users.noreply.github.com` adresini lidere söyle (gizli değildir).
2. Yeni depo: **+** → **New repository** → ad K-Y8-36 → **Public** → README, lisans ve .gitignore EKLENMEZ (boş depo).
3. Yeni depoda **Settings → Secrets and variables → Actions** → `DAGITIM_JETONU` yeniden yazılır (değer sohbete yazılmaz).
4. Yeni depoda **Settings → Actions → General**: dış katkıcıların iş akışları onay ister; iş akışı izni "Read repository
   contents". Varsayılan dal `dev`. **Settings → Advanced Security** (ya da **Code security**) → "Private vulnerability
   reporting" açık (`SECURITY.md` bu düğmeyi gösterir).
5. Eski depo: **Settings → Archive this repository** (silinmez; geçmiş orada kalır).

## Kapsam dışı

- Geçmişin temizlenip taşınması · `main` dalının açılması ve asıl sürüm (Y8-10) · sorun ve katkı şablonları, davranış
  kuralları belgesi · dağıtım deposunun kaynak depoyla birleştirilmesi · kapatılmış hesap adreslerinin belgelerden silinmesi ·
  Supabase projelerinin silinmesi (Y10 🔒).

## Koşu kaydı

- **Onay (2026-12-21).** Kullanıcı: "Onaylıyorum". K-Y8-35 (a) yeni depo, geçmiş taşınmaz · K-Y8-36 (a) `kariazep/ilk-adim` ·
  K-Y8-37 (a) `docs/arsiv` girmez · K-Y8-38 (a) katkıda proje sahibine başka lisansla verme hakkı · K-Y8-39 (a) destek adresi
  değişmez · K-YW-53 kurucu cümlesi önerilen metinle. Sonraki karar numarası K-Y8-40.
- **Resmî lisans metni.** Kaynak: PolyForm Project'in kendi deposu, `1.0.0` etiketi,
  `PolyForm-Noncommercial-1.0.0.md`. 4 563 bayt, 73 satır, satır sonu LF, SHA-256
  `c0ea4a896d2c8c394b29f9427589996db826cd501c512279ff0ed3ef48fabbe5`. İlk satır `# PolyForm Noncommercial License 1.0.0`;
  "Noncommercial Organizations" bölümü eğitim kurumunu sayıyor. İşçiye scratchpad yolu verildi.
- **P1 sorusu (lider yanıtı).** README'de zaten "Katkı ve çalışma kuralları" bölümü var ve "geliştirme kapalıdır, dış pull
  request kabul edilmez" diyor; güvenlik bildirimi de e-postaya yönleniyor. Ayrı "Katkı" bölümü eklemek README'yi kendi içinde
  çelişkili bırakırdı. Karar: yeni bölüm eklenmez; o bölümün ilk paragrafı katkı davetiyle, güvenlik cümlesi `SECURITY.md`
  yönlendirmesiyle değişir (iki README'de). Dosya listesi ve kabul ölçütleri değişmedi.
- **Raporlar ve ilk lider okuması (2026-12-21).** Üç işçi bitti. Lider ölçtü: `LICENSE` dört başlık satırı + gövde, gövde
  özeti kaynakla aynı, CR 0, BOM yok; iki `package.json`da birer satır; `lisans.txt`de tek satır, BOM ve satır sonu aynı;
  `extraFiles` ikinci kaydı `../../LICENSE` → `LICENSE`; `docs/arsiv` 19 dosya silindi.
- **Bekçinin gerçek ağaçta bulduğu 4 ihlal (P3 kırmızı bıraktı, doğru davranış).** Üç masaüstü test fikstüründe gövdesi
  yalnız `sub` taşıyan, imzası 10 / 19 karakterlik uydurma JWT; bir tarihli spec belgesinde yerel kısmı yıldızla maskeli
  sağlayıcı adresi örneği. Lider ölçtü (değer basılmadan): dördü de gerçek değer değil. Karar: dosyalar değişmez; bekçinin iki
  kuralı daraltılır — imzası 43 karakterden kısa ve `iss` taşımayan JWT izinli (geçerli imza olamaz); `@` öncesinde yerel kısım
  karakteri olmayan (maskeli) örnek adres sayılmaz. Değişiklik P3'ün kendi dosyasında; dosya listesi değişmedi. P3'e geri
  gönderim 1.
- **`docs/arsiv` anmaları.** README'lerin klasör tablosunda birer satır ve `teknik-mimari.md`nin depo yapısı paragrafında
  klasörü var diye anlatan cümle kaldı (üçü de P1'in dosyası): P1'e geri gönderim 1. Bırakılanlar (devir): `CLAUDE.md`
  satır atıf kuralındaki klasör listesi (lider adımı 9), satır atıf aracı ve bekçisindeki `TARIHLI_GRUPLAR` girdisi (boş grup,
  zararsız), `app.css` / token testlerindeki kaynak yorumları (içerik özel arşivde durur).
- **Telefon ve hesap adresi incelemesi (P3, yalnız rapor).** Test dışı 24 dosyada 130 telefon kalıbı; hepsi uydurma desen
  (kartın 73 sayısı daha gevşek bir kalıptan gelmişti). Sentry adresi 9, `*.supabase.co` 15 (2 gerçek proje kimliği;
  projeler duraklatılmış), `*.netlify.app` 45 dosyada; yanlarında jeton yok.
- **🔒 ek.** `SECURITY.md` GitHub'ın özel bildirim düğmesini gösteriyor: yeni depoda "Private vulnerability reporting"
  açılmalı (kullanıcı adımı 4'e eklendi).
- **Geri gönderimler kapandı (ikisi de ilk seferde).** P1: iki README'nin klasör tablosundan `docs/arsiv` satırı kalktı;
  `teknik-mimari.md`de depo yapısı paragrafı ve §20'deki "tarihsel referanstır" maddesi klasörün Y8-8b'de çıkarıldığını
  söylüyor; §9 kaynak atıfları, §19 satırı ve §20 tarihçesi o günün kaydı olarak kaldı. P3: `GERCEK_IMZA_EN_KISA = 43`
  sabiti, `iss` taşımayan JWT yalnız kısa imzalıysa izinli; kişisel posta deseni `@` öncesinde yerel kısım karakteri istiyor;
  yeni öz-testler (eşiğin hemen altı ve üstü, maskeli örnek, tek harfli yerel kısım); gerçek ağaç testi yeşil.
- **Lider kabul ölçümleri.** Sahiplik: değişen dosyalar üç paketin listeleriyle birebir (lider: iki kart). AD-1 gövde özeti
  aynı · AD-2 0 satır · AD-3 iki `package.json`da lisans alanı · AD-4 0 satır · "geliştirme kapalı" anlamlı cümle 0 · satır
  atıf üç kip 0 · yeni dosyalarda CR 0 · `CONTRIBUTING.md`deki üç README çapası var olan başlıklara gidiyor · KK-1 5 dosya
  124/124 · KK-2 1 ekleme 1 silme · KK-3 BOM yerinde, CR sayısı 31 (önce de 31) · KK-4 0, 0.
- **Kapılar (lider, 2026-12-21 22:34 – 22:58; işçiler boştayken).** Web: `tsc` 0, lint 0, vitest 412 dosya 7 524/7 524,
  build 0. Masaüstü: typecheck 0, lint 0, vitest 107 dosya 2 103/2 103, `DUMAN_OK electron=45.7.0`. Satır atıf üç kip 0.
  Artık süreç yok. `graphify update .` koşuldu. pgTAP ve pencere testleri koşulmadı (veritabanı ve ekran değişmedi).
- **Paketleme ölçümü (Review Focus 4'ün yerel yarısı).** `npm run paket-hazirla` + `electron-builder --win --dir
  --publish never` (program çalıştırılmadı): kurulum klasörünün kökünde `LICENSE` var, 4 699 bayt, özeti kökteki dosyayla
  aynı; yanında `UCUNCU-TARAF-LISANSLARI.txt` ve Electron'un kendi `LICENSE.electron.txt` dosyası (ad çakışması yok).
- **Ölçülmeyenler.** Kurucunun (`.exe`) lisans sayfası ve kurulum sonrası `LICENSE` dosyası sanal makinede görülmedi
  (Y8-8 YL-8'de, CI'nın kurucusuyla). README rozetinin görüntüsü internette denenmedi. Yeni depo, jeton ve Actions ayarları
  henüz yok.
- **Devirler.** `lisans.txt` git'te LF, çalışma kopyasında CRLF (Y8-7b `.gitattributes`'ten beri): CI'nın kurucusunda lisans
  sayfasının LF'li metni doğru gösterdiği sanal makinede bakılacak · `README.en.md` destek bölümünde bayat "all five roles"
  cümlesi · `teknik-mimari.md` §0 araç tablosunda bayat kota notu · §20 "Korunanlar" listesi artık depoda olmayan belgeleri
  sayıyor (tarihçe; madde sonuna not düşüldü) · iki README'de Supabase rozetleri web dönemini anlatıyor (Y10 yeniden yazımı).
- **Commit (2026-12-21, kullanıcı: "Evet, commit at").** Yerel commit `57b51d01`, 34 dosya (19 silme, 11 değişen, 4 yeni);
  push edilmedi. Commit sırasında çalışma ağacında liderin ve işçilerin yapmadığı bir `CLAUDE.md` değişikliği görüldü (işçi
  modeli satırlarında sürüm adı, 7 satır; dosya saati 23:01): commit'e alınmadı, geri alınmadı, kullanıcıya soruldu.
  Kullanıcı: "Ben yaptım" (işçi pini Opus 5.5 → Opus 5.6). Lider kimliği model belgesinden doğruladı ve sürüm kuralının
  istediği öbür üç yeri güncelledi (ayar dosyası, teknik-mimari §13.2 ve §19, hafıza); ayrı commit, ayrı onay. Bu kartın üç
  işçisi Opus 5.5 ile koştu.
- **🔒 adımlar 1 – 2 (2026-12-21).** Kullanıcı GitHub'ın gizli e-posta adresini bildirdi ve boş, herkese açık
  `kariazep/ilk-adim` deposunu açtı. Lider ölçtü: görünürlük herkese açık, depo boş, dal yok.
- **Aktarım öncesi tarama (özel depo `dev` ucu `017f0982`, ağaç özeti `4170ef99…`, 2 433 dosya).** Jeton kalıbı (GitHub,
  Google, Supabase gizli anahtarı, özel anahtar bloğu) 0 dosya; yerel kısmı dolu kişisel posta adresi yalnız
  `apps/web/src/lib/destek.ts` (K-Y8-39 (a)); açık depo bekçisi 8/8; `.gitattributes`te `export-ignore` yok.
- **Aktarım (kullanıcı: "Evet, aktar").** Karttan sapma, onayda söylendi: ağaç geçici klasöre çıkarılmadı; aynı ağaca
  `git commit-tree` ile geçmişsiz tek commit yazıldı. Yeni commit `5753bd29`: ebeveyn 0, ulaşılabilir commit 1, ağaç özeti
  özel depodaki uçla aynı, yazar ve işleyen GitHub'ın gizli adresi, commit nesnesinde kişisel adres yok. Yalnız `dev`
  gönderildi; yeni depoda varsayılan dal `dev`, `main` ve etiket yok. Çalışma klasöründe `origin` yeni depo, eski depo
  `ozel-arsiv`; klasörün git e-postası gizli adrese çevrildi (yalnız bu klasör).
- **Eski depoya gönderim reddedildi.** `57b51d01` ve `017f0982` kişisel adresle atılmıştı; GitHub'ın e-posta koruması
  ("Block command line pushes that expose my email") gönderimi geri çevirdi. Koruma kullanıcının ayarıdır, etrafından
  dolanılmadı. Sonuç: yerel `dev` yeni tek commit'e TAŞINMADI (eski geçmişte, `ozel-arsiv/dev`den 2 commit ileride); karar
  kullanıcıda. Karar gelene dek yeni commit atılmaz ve eski depo arşivlenmez.
- **Karar ve kapanış (kullanıcı: "Evet, yeniden yaz").** İki commit aynı ağaç, aynı mesaj ve aynı tarihle, GitHub'ın gizli
  adresiyle yeniden yazıldı: `57b51d01` → `9d903602`, `017f0982` → `af69d4ce` (ağaç özetleri çift çift aynı, mesaj gövdeleri
  aynı). Eski depoya gönderildi (`169c7069..af69d4ce`); bu kartta ve hafızada geçen eski iki kimlik artık yalnız bu
  bilgisayarın yerel kaydındadır. Yerel `dev` yeni depodaki `5753bd29`a taşındı (`git reset --soft`; hazırlanmış fark boş)
  ve `origin/dev`i izliyor; eski geçmiş `ozel-arsiv/dev` altında (2 310 commit). Yerel `main` dalı eski geçmişi taşır: yeni
  depoya ASLA gönderilmez.
- **Yeni depoda `ci` 1. koşusu YEŞİL.** 50890336090, commit `5753bd29`: `web` işi başarılı (yaklaşık 8,5 dakika), `masaustu`
  işi başarılı (yaklaşık 26 dakika). Herkese açık depo, standart koşucular: ücret yok.
- **🔒 adım 3 – 4 (2026-12-21).** Kullanıcı yeni jeton üretip `DAGITIM_JETONU` adıyla yeni depoya yazdı (eskisinin değeri
  bulunamadı; GitHub değeri yalnız bir kez gösterir). Lider yalnız kaydın adını okudu; jetonun çalıştığı ilk yayım koşusunun
  `Ön denetim` adımında görülecek. İş akışı izni salt okuma; dış katkıcı onayı GitHub varsayılanında (ilk kez katkı verenler
  onay ister; iki iş akışında çekme isteği tetikleyicisi yok). "Private vulnerability reporting" kullanıcının onayıyla
  ("Evet, aç") lider tarafından açıldı ve geri okundu.
- **🔒 adım 5 (2026-12-22).** Kullanıcı eski depoyu arşivledi. Lider okudu: arşivli, özel; salt okunur — oraya artık
  gönderim yapılamaz. Beş 🔒 adımın hepsi kapandı. Kalan: lider adımı 8'in devamı (Y8-8'in `deneme-0.9.0` etiketi, ayrı
  onay) ve lider adımı 9 (kural commit'i, ayrı onay).
- **Lider adımı 9 — kural değişikliği (plan onayı: kullanıcı "Onaylıyorum", 2026-12-22).** Kanıt: eski depo adı canlı
  belgelerde iki yerde (`CLAUDE.md`, `docs/runbooks/yayimlama.md`); `CLAUDE.md` Actions satırı kotayı anlatıyordu; satır atıf
  kuralının listesinde `docs/arsiv` duruyordu; "Bekleyen 🔒" satırı açılmış dağıtım deposunu bekliyordu; teknik-mimari
  §19'da Y8-8b satırı yoktu; bu belgeleri okuyan test yok. Lider yazdı: `CLAUDE.md` (yeni "Açık depo" bölümü; GitHub ve
  Actions satırları; geçiş takvimine bir cümle; iki küçük düzeltme), teknik-mimari §19 (bir satır). Tek işçi paketi P1
  (Opus 5.6, efor `medium`): `docs/runbooks/yayimlama.md`de "Kaynak depo" tanımı; kabul R-1 … R-5.
- **Kararlar.** K-Y8-40 (a): bütün dış katkıcıların iş akışı koşusu onay ister — lider depo ayarını çevirdi ve geri okudu.
  K-Y8-41 (a): eski geçmişi taşıyan yerel `main` dalı silindi (önce `ozel-arsiv/main` içinde olduğu doğrulandı). Sonraki
  karar numarası K-Y8-42.
- **Düzeltme — "Review Focus 5" yanlıştı.** `ci` iş akışında çekme isteği tetikleyicisi VARDIR (`dev` ve `main` hedefli);
  lider bunu aktarımdan sonra, kural planını hazırlarken ölçtü ve kullanıcıya bildirdi. `ci` gizli değer okumaz; jetonu gören
  `yayim` akışında bu tetikleyici yoktur. Kalan risk (yabancı kodun onaysız koşması) K-Y8-40 ile kapatıldı.
- **P1 kabulü (lider ölçtü, 2026-12-22).** Sahiplik: değişen dört dosya plandakilerle birebir (işçi: rehber; lider:
  `CLAUDE.md`, teknik-mimari, bu kart). Rehberde tek satır değişti: "Kaynak depo" tanımı yeni adı taşıyor ve deponun
  herkese açık olduğunu söylüyor. R-1 eski ad rehberde yok · R-2 tam 1 satır · R-3 1 ekleme 1 silme · R-4 `"isaretsiz":0` ·
  R-5 iki bekçi 129/129. Geri gönderim yok. İşçi oturumunun modeli ve eforu açılışta doğrulandı.
- **Kapılar (lider, 2026-12-22; işçi boştayken).** Web: `tsc` 0, lint 0, vitest 412 dosya 7 524/7 524, build 0. Masaüstü:
  typecheck 0, lint 0, vitest 107 dosya 2 103/2 103. Satır atıf üç kip 0. Artık süreç yok. Veritabanı testleri, pencere
  testleri ve duman koşulmadı; `graphify update` koşulmadı (yalnız belge değişti, kod değişmedi).
- **Devirler (kapsam dışı bulgular).** `CLAUDE.md` "Süreç" bölümü `main` birleştirmesinden sonra artık olmayan Netlify
  yayımını anlatıyor · teknik-mimari'de "onay isteyen GitHub ortamı özel depoda ücretsiz planda yok" cümlesi bayatladı
  (herkese açık depoda ortam onayı ve dal koruması ücretsizdir; ikisi de ayrı karar).
- **Kart notu.** Eski depo adı canlı belgelerden yalnız `CLAUDE.md` (lider) ve `docs/runbooks/yayimlama.md`de geçiyor; rehber
  P1'in dosya listesinde değil ve taşıma bitene dek eski ad doğrudur: lider adımı 9'da ayrı onayla güncellenir.
