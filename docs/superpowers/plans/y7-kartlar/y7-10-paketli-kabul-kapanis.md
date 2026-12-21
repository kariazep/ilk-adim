# Y7-10 — Paketli kabul turu ve Y7 kapanışı

> **DURUM:** ONAYLI (kullanıcı, 2026-12-16: "Onaylıyorum, başla"); K-Y7-38, 39, 40 hepsinde (a). **KOŞU
> BİTTİ 2026-12-16**; kayıt "Koşu kaydı" bölümünde. Commit ve push ayrı ayrı sorulur.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" ve "Bağımlılık koşusu" — takım lideri (Fable 5.2, efor `high`) proje kodu
> yazmaz; paket başına bir Opus 5.5 alt oturumu (`start_session`, `initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-10 satırı, "Y7 kapanışı",
> Review Focus 4). **Devirler:** Y7-1 ve Y7-2 paketli dosya ve PDF senaryoları · Y7-3 zamanlayıcı, imha ve çevrimdışı
> sorgu sorusu · Y7-4 gerçek internetle tören · Y7-6 yeniden başlatma sonrası açılış süresi · Y7-8 CLAUDE.md
> "Hesap/altyapı durumu" · Y7-9 Electron 45.7.0.

**Hedef:** Y7'de yazılan işler kurulu programda, temiz bir Windows'ta sınanır; bulunan çevrimdışı kusuru düzelir; Y7
belgeleriyle birlikte kapanır ve kullanıcı onayıyla `dev`'e gönderilir.

**Yaklaşım:** Yeni akışların adımları önce geliştirme bilgisayarında paketlenmemiş uygulamayla koşar, sonra aynı adım
dosyaları sanal makinede kurulu programa uygulanır. Sanal makine turu en sonda, kesinleşmiş sürümlerle yapılır.

---

## Kanıt (lider ölçümü, 2026-12-16, HEAD `99732ba1`)

| Konu | Ölçülen |
| --- | --- |
| **Çevrimdışı kusuru (yeni bulgu)** | Gerçek pencerede, tohumlu veriyle, tarayıcının `offline` olayı gönderildi ve menüden yedi ekran açıldı (`/children`, `/guardians`, `/classes`, `/fees`, `/attendance`, `/documents`, `/staff`). Yedisi de 6 saniye sonra hâlâ yükleniyor iskeletindeydi: öğrenci listesinde 0 satır, 10 harf metin. `online` olayından sonra aynı yedi ekran doldu (öğrenci 3 satır, 398 harf) |
| Nedeni | `apps/web/src/lib/query.ts` `createQueryClient` `networkMode` vermiyor; kütüphanenin varsayılanı `online`'dır ve internet yokken sorguyu bekletir. Veritabanı aynı bilgisayarda olduğu için beklemenin anlamı yok. Tek istisna `features/masaustu/imha-durumu.ts` (`networkMode: 'always'`) |
| Etkisi | Program açıkken bilgisayarın ağ bağlantısı kopunca veri ekranları bağlantı dönene dek açılmaz. Kaydetme işlemleri aynı kurala tabidir (kod okuması; P1 ölçer). Program internet yokken açılırsa kusur görünmez: kütüphane başlangıçta "çevrimiçi" sayar |
| Bugünkü tur bunu yakalamaz | Ekran turu yalnız sayfa başlığını ve hata öğesini okur; ölçümde başlıklar doğruydu. Çevrimdışı tur ayrıca içerik ölçmelidir |
| Sanal makine | `IlkAdimDeneme`: `durum=Off kontrolNoktalari=temiz`, 8192 MB, 4 işlemci, "Default Switch" ağına bağlı, saat eşitlemesi açık. Bilgisayarda boş bellek 6,5 GB; tur için yaklaşık 11 GB gerekir |
| Son tur (2026-12-15) | 9 / 9; toplam 1 769 sn (29,5 dk). Açılıştan panele 13,1 sn, bellek 666 MB, olağan ikinci açılış 1,7 sn, yeniden başlatma sonrası 3,7 – 3,9 sn |
| Sürücünün eksikleri | `misafir-surucu.ps1` tek pencereyi sürer; dosya seçme / kaydetme penceresi, ikinci pencere ve liste seçimi adımı yok. Tarih kutusu Enter tuşu bekler, sürücü tuş basmaz (Y6-8 G7); takvimde gün düğmesi ve ay / yıl listesi var |
| Misafir komutlarının eksikleri | `misafir-senaryo.ps1` saat ve ağ bağdaştırıcısı komutu taşımaz |
| Kura zamanı | Kilitleme, töreni en az 10 dakika sonraya ister. Rastgelelik turu tören saatinden hesaplanır; saat ileri alınırsa tur henüz yayımlanmamış olur. Gerçek internetli tören bu yüzden gerçekten bekler |
| Kurucu | `.bin/paket/IlkAdim-Kurulum-0.0.1.exe` 2026-12-15 tarihli, Y7-9'dan eski; yeniden üretilir |
| Electron 45.7.0 | Yayım 2026-12-09 16:50 UTC; 7 gün bugün 19:50'de dolar. Notunda yalnız Chromium, V8, Skia, ANGLE, WebRTC düzeltmelerinin geri taşınması var. Sürüm yalnız `apps/desktop/package.json` ve kilitte yazılı |
| Push | `dev`, `origin/dev`'in 10 commit önünde (491 dosya). Son `ci` koşusu yeşil (48865522698, 18 dk). Bu on commit CI'da hiç koşmadı. Web kilidinde Linux ikilileri yerinde (`rolldown`, `tailwindcss/oxide`, `lightningcss`) |
| Tabanlar (Y7-9 kapanışı) | web vitest 393 / 7 217 · masaüstü vitest 78 / 1 235 · e2e 158 · gömülü pgTAP 116 / 4 957 · `PAKET_OK dosya=1575 mb=142.5` |

Ölçüm klasörü (`apps/desktop/.bin/y710-olcum`) silindi; depoda iz yok.

---

## Kullanıcı kararları (2026-12-16: hepsinde (a))

- **K-Y7-38 — Çevrimdışı kusurunun düzeltilmesi.** Okulda internet kesilince, program açıksa öğrenci, aidat, yoklama
  gibi ekranlar açılmıyor. **(a) önerilen:** bu koşuda düzeltilir (tek ayar satırı ve testleri). (b) Y8'e bırakılır;
  o zaman K-12 senaryosu kırmızı kalır ve Y7'nin "ağ kapalıyken hiçbir ekran dış adres beklemez" kapısı kapanmaz.
- **K-Y7-39 — Electron 45.7.0.** Electron, programı pencere içinde çalıştıran altyapıdır. Yeni sürüm yalnız güvenlik ve
  hata düzeltmesi taşıyor. **(a) önerilen:** 7 günlük bekleme dolunca (bugün 19:50) ve sanal makine turundan ÖNCE
  yükseltilir; tur gerçek teslim sürümüyle yapılır. (b) 45.6.2 ile kapanır, yükseltme Y8'e kalır; o zaman yeni sürüm
  için tur yeniden gerekir.
- **K-Y7-40 — Açılış süresi hedefi.** Bilgisayar yeniden başlatıldıktan sonraki ilk açılışta veritabanı 3,5 – 3,9
  saniyede hazır oluyor; plandaki hedef 3 saniyeydi. Olağan açılış 1,7 saniye. **(a) önerilen:** hedef bu durum için
  5 saniye olur, bu turda yeniden ölçülür ve yazılır; hızlandırma işi açılmaz. (b) Hızlandırma Y8'e ayrı iş olarak
  yazılır.

Onay ayrıca şunları kapsar: aşağıdaki dört paket ve dosya listeleri · sanal makine turunun (yaklaşık 1,5 saat)
yapılması · kapanış belgelerinin lider tarafından yazılması. **Commit ve push bu onayın içinde DEĞİLDİR**; ikisi de
koşu sonunda ayrı ayrı sorulur.

---

## Sıra

| Evre | Paket | Efor | Ne zaman |
| --- | --- | --- | --- |
| A | P1 Çevrimdışı düzeltmesi | `high` | onaydan hemen sonra, tek başına (web derlemesini değiştirir) |
| B | P2 Sürücü ve adım dosyaları · P3 Sanal makine senaryoları | `high` · `high` | P1 kabul edilince, birlikte (dosyaları çakışmaz) |
| C | P4 Electron 45.7.0 (K-Y7-39 (a) ise) | `medium` | P2 ve P3 boştayken ve 19:50'den sonra; bağımlılık koşusu |
| D | Lider: tam kapılar, kurucu, sanal makine turu, belgeler | — | sonda |

Sanal makinede çıkan hata, sahibi olan oturuma geri gider (sürücü / adım → P2, koşucu / misafir → P3, çevrimdışı → P1).
Başka bir ürün dosyası gerekirse durulur ve kullanıcıya sorulur.

## Lider kararları

- **G1 — Çevrimdışı.** `createQueryClient` hem `queries` hem `mutations` için `networkMode: 'always'` verir. Ekranlara tek
  tek ayar yazılmaz. `imha-durumu.ts` içindeki ayar kalır (dokunulmaz).
- **G2 — Tuş ve fare benzetimi yok (Y6-8 G7 sürer).** Tarih, takvimin gün düğmesi ve ay / yıl listesiyle seçilir. Bir
  alan UI Automation ile sürülemiyorsa P2 durur ve lidere sorar; ürün koduna test için yüzey eklenmez.
- **G3 — Paketli programın veritabanına dışarıdan yazılmaz.** Bütün veri arayüzden girilir.
- **G4 — Saat ve ağ yalnız misafirde değişir.** Misafirin saat eşitleme hizmetleri (`vmictimesync`, `w32time`)
  durdurulur, sonra saat ileri alınır; ağ, misafirdeki bağdaştırıcı kapatılarak kesilir. Geliştirme bilgisayarının saatine
  ve ağına dokunulmaz. Kontrol noktasına dönüş ikisini de geri alır.
- **G5 — Gerçek tören gerçek bekler.** K-11 kilitlemeden sonra tören saatini gerçek saatle bekler. K-12 internet
  kullanmadığı için saati ileri alır.
- **G6 — Çevrimdışı tur önce koşar.** Önceki ekran verisi birkaç dakika bellekte kaldığı için K-12'de ağ, panel
  açıldıktan hemen sonra kapatılır, 29 ekran çevrimdışı gezilir, ağ açılınca aynı tur yinelenir ve iki kayıt
  karşılaştırılır. Kayda ekran başına metin öğesi sayısı girer (`metinSayisi`); yalnız yeni bir anahtarla yazılır,
  `tur-beklenen.json` ve K-3 değişmez.
- **G7 — Gözle denetim liderindir.** Üretilen PDF'ler ve ekran görüntüleri `.bin/vm/sonuc` altına iner; lider metni okur.
- **G8 — Uydurma veri.** Ad, telefon, belge uydurmadır; uygulama parolası yalnız adım dosyalarında yaşar, çıktıya
  yazılmaz (Y6-8 G10).

---

## P1 — Çevrimdışı düzeltmesi

**Değişen:** `apps/web/src/lib/query.ts`
**Yeni:** `apps/web/tests/lib/query.test.ts` · `apps/desktop/tests/e2e/cevrimdisi.spec.ts`
**İzin:** `apps/web` içinde `npm run build` (başka oturum koşmuyor).

**Adımlar:**

1. `query.test.ts`: iki test — `createQueryClient().getDefaultOptions()` içinde `queries.networkMode` ve
   `mutations.networkMode` `'always'`; `onlineManager.setOnline(false)` iken verilen bir sorgu tamamlanır (sonda durum
   geri alınır). → önce KIRMIZI.
2. `cevrimdisi.spec.ts`, tohumlu kök, gerçek pencere, `window.dispatchEvent(new Event('offline'))`:
   - `CV-1`: menü bağlantısıyla (sayfa yeniden yüklenmeden) yedi ekran açılır; her birinde tohumun beklenen içeriği
     görünür ve yükleniyor iskeleti kalmaz. → önce KIRMIZI.
   - `CV-2`: çevrimdışıyken bir kayıt kaydedilir, başarı bildirimi çıkar, satır veritabanındadır (`sqlKos`). Önce
     düzeltmesiz sonucu ölç ve rapora yaz.
3. `query.ts` düzeltmesi ve bir cümlelik gerekçe yorumu. → web derlemesi, sonra iki dosya YEŞİL.

| No | Komut | Beklenen |
| --- | --- | --- |
| P1-1 | `apps/web`: `npx vitest run tests/lib/query.test.ts` | önce kırmızı, sonra geçer |
| P1-2 | `apps/desktop`: `npx playwright test cevrimdisi` | önce CV-1 kırmızı, sonra 2 / 2 |
| P1-3 | `apps/web`: `npm run typecheck`, `npm run lint`, `npm run build` · `apps/desktop`: `npm run typecheck`, `npm run lint` | 0 hata |
| P1-4 | `git diff --stat` | yalnız listedeki üç dosya |

## P2 — Sürücü ve adım dosyaları

**Değişen:** `apps/desktop/arac/vm/misafir-surucu.ps1` · `apps/desktop/arac/vm/adim-uret.ts` ·
`apps/desktop/tests/vm-adim-uret.test.ts`
**Yeni:** `apps/desktop/tests/e2e/surucu-y7.spec.ts`

**Sürücüye eklenen adım türleri (P3 bunları bilir):**

| `islem` | Alanlar | Davranış |
| --- | --- | --- |
| `dosya-ac` | `deger` = tam yol | Açılan dosya seçme penceresine yolu yazar, onaylar, pencere kapanana dek bekler |
| `dosya-kaydet` | `deger` = tam yol | Kaydetme penceresine yolu yazar, onaylar, pencere kapanana dek bekler |
| `pencere` | `ad` = pencerede bulunması gereken öğenin adı | Sonraki adımlar o öğeyi taşıyan pencerede koşar (Sahne ↔ ana pencere) |
| `sec` | `ad` = alan, `deger` = seçenek | Açılır listeden seçer |

Yeni anahtar `-TurSayim`: tur kaydına `metinSayisi` (ekranın `icerik` bölgesindeki metin öğesi sayısı, art arda iki
okumada aynı olunca) ekler. Anahtar verilmezse kayıt bugünkü üç alanla aynıdır.

**Yeni adım dosyaları** (`ADIM_DOSYALARI` anahtarı → dosya; metinler uygulamanın sabitlerinden okunur):

| Anahtar → dosya | İçerik |
| --- | --- |
| `ogrenciKur` → `ogrenci-kur.json` | bir öğrenci ve velisi arayüzden |
| `dosyaYukle` → `dosya-yukle.json` | öğrenci fotoğrafı ve taranmış evrak yüklenir, ikisi de ekranda görünür |
| `dosyaAc` → `dosya-ac.json` | evrakta "Görüntüle" |
| `pdfUret` → `pdf-uret.json` | kayıt belgesi üretilir ve üretilenler listesinden açılır |
| `pdfKaydet` → `pdf-kaydet.json` | Öğrenciler listesi PDF olarak kaydedilir |
| `dosyaSil` → `dosya-sil.json` | öğrenci fotoğrafı kaldırılır, düğme ekrandan kalkar (onaylı değişiklik 2026-12-16; ilk yazım "üretilen belge silinir") |
| `tanilama` → `tanilama.json` | Profilim'den tanılama dosyası kaydedilir |
| `saklamaKur` → `saklama-kur.json` | saklama süresi ekranın kabul ettiği en kısa süreye alınır, öğrenci arşivlenir |
| `imhaOnay` → `imha-onay.json` | bekleyen imha şeridi görünür, incelenir, onaylanır, şerit kalkar |
| `kuraKur` → `kura-kur.json` | başvurular, kura, doğrulama, kilitleme; tören saati `uret` çağrısında verilir |
| `sahneAc` → `sahne-ac.json` | Sahne Modu ikinci pencerede açılır, kuranın adı görünür |
| `torenCevrimici` → `toren-cevrimici.json` | tören başlatılır, çekim tamamlanır, Sahne sonucu gösterir |
| `torenCevrimdisi` → `toren-cevrimdisi.json` | tören başlatılır, "ulaşılamadı" iletisi çıkar, kura kilitli kalır |
| `torenSalon` → `toren-salon.json` | salon girişiyle çekim tamamlanır |
| `tutanak` → `tutanak.json` | sonuç onaylanır, tutanak PDF olarak kaydedilir |

`uret`, deneme evrakını ve fotoğrafını da aynı klasöre yazar (`evrak.pdf`, `foto.png`; üreteç `tests/e2e/yardimci`
içindeki küçük PDF / PNG yaklaşımıdır). Misafirdeki yollar varsayılandır: girdiler `C:\IlkAdimDeneme\adim\`, çıktılar
`C:\IlkAdimDeneme\durum\` (`liste.pdf`, `tutanak.pdf`, `tanilama.txt`); test kendi geçici klasörünü verir.
Kura için birden çok sınıf gerekiyorsa adımlar onları da arayüzden ekler.

**Tören saati:** `kura-kur.json` saati üretildiği ana göre taşıyamaz, çünkü misafirde dakikalar sonra koşar. Sürücü,
`deger` içindeki `{saat+<dk>}` ve `{tarih+<dk>}` yer tutucularını adımın koştuğu anda kendi saatinden doldurur.

**Adımlar:** önce ölçüm — dosya pencereleri, ikinci pencere, takvim ve saat alanı paketlenmemiş uygulamada UI Automation
ile sürülebiliyor mu (G2); sonuç lidere tek mesajla bildirilir. Sonra adım türleri, dosyalar ve testler.

| No | Komut | Beklenen |
| --- | --- | --- |
| P2-1 | `apps/desktop`: `npx vitest run tests/vm-adim-uret.test.ts` | eski testler geçer; her yeni dosya için sıra testi ve "metin kaynakta değişince adım adı değişir" testi geçer |
| P2-2 | `npx playwright test surucu surucu-y7` | eski test geçer. Yeni dosyada: dosya, PDF, tanılama, saklama, çevrimdışı tören ve salon akışları sürücüyle koşar, sonucu Playwright ve diskteki dosyalar doğrular. Gerçek dosya pencereleri kullanılır (kaydetme taklidi kurulmaz); gerçek internete çıkılmaz (`aktariciKur`); tören saati `sqlKos` ile geri alınır |
| P2-3 | `surucu-y7.spec.ts` içinde | sürücü çıktılarında parola yok; sürücü kaynağında tuş / fare benzetimi yok (tek istisna, onaylı 2026-12-16: `saat` adımı rakamları yalnız uygulamanın kendi penceresine `WM_CHAR` ile gönderir) |
| P2-4 | `npm run typecheck`, `npm run lint` | 0 hata |
| P2-5 | `git diff --stat` | yalnız listedeki dört dosya |

## P3 — Sanal makine senaryoları

**Değişen:** `apps/desktop/arac/vm/vm-kabul.ps1` · `apps/desktop/arac/vm/misafir-senaryo.ps1` ·
`apps/desktop/tests/vm-betik-bekcisi.test.ts` · `apps/desktop/README.md` (yalnız kabul turu bölümü)

**Yeni misafir komutları:** `saat-ilerlet` `{ dakika }` → `{ once, sonra, esitlemeKapali }` · `ag` `{ acik }` →
`{ acikSayisi, kapaliSayisi }` · `klasor-ozet` `{ yol }` → `{ dosyaSayisi, adlar }` (yalnız uygulamanın veri kökü ve
`C:\IlkAdimDeneme` altı). Dosya indirme, ikili dosyayı (PDF) bayt bayt aynı indirir.

**Yeni senaryolar** (her biri temiz kontrol noktasından, kurulum ve ilk açılışla başlar; sınırlar 25 dk ve `hepsi`
150 dk aynen kalır):

| Senaryo | Akış | Geçme koşulları |
| --- | --- | --- |
| **K-10 Dosya, PDF, tanılama** | `ogrenci-kur`, `dosya-yukle`, `dosya-ac`, `pdf-uret`, `pdf-kaydet`, `dosya-sil`, `tanilama`, kapatma | her sürücü koşusu `SURUCU_OK`; yüklenen evrak veri kökünde; "Görüntüle" geçici kopyası `%PDF-` ile başlar; `liste.pdf` `%PDF-` ve `%%EOF` taşır; silinen fotoğraf diskte yok (onaylı değişiklik 2026-12-16); `tanilama.txt` ilk satırı doğru ve bilgisayar adı, Windows kullanıcı adı, okul adı, öğrenci adı içermez; kapanınca geçici klasör boş; günlükte `beklenmeyen-hata` ve `konsol-hata` 0 |
| **K-11 Kura, internet açık** | `kura-kur`, `sahne-ac`, tören saatine dek gerçek bekleme, `toren-cevrimici`, `tutanak` | çekim tamamlanır; Sahne ikinci penceredir ve sonucu gösterir; `tutanak.pdf` iner; dinleme yalnız `127.0.0.1`, güvenlik duvarı kuralı 0 |
| **K-12 İnternet yok** | ağ kapatılır, 29 ekranlık tur, ağ açılır, aynı tur; sonra `kura-kur`, ağ kapatılır, saat 12 dk ileri, `toren-cevrimdisi`, saat 11 dk ileri, `toren-salon`, `tutanak` | iki tur kaydı adres, başlık, hata durumu ve `metinSayisi` bakımından aynı; çevrimdışı tur süresi çevrimiçinin en çok 1,5 katı; "ulaşılamadı" iletisi; salon yoluyla çekim ve tutanak; turlarda hata durumu 0 |
| **K-13 Saat ileri: gece işleri ve imha** | `ogrenci-kur`, `dosya-yukle`, `saklama-kur`, kapatma, saat (saklama süresi + 1 ay) ileri, açılış ve kilit, `imha-onay` | açılışta günlükteki her gece işi bir kez; onaydan ÖNCE evrak diskte duruyor; onaydan sonra evrak diskte yok; günlükte `imha-onay` 1; aynı gün ikinci açılışta gece işi koşmaz |

K-4, K-5 ve K-9'da açılış süreleri yazılmaya devam eder; K-Y7-40 (a) ise K-5 ve K-9'a `arka-uc-hazir` süresi için
`< 5000` ms koşulu eklenir.

| No | Komut | Beklenen |
| --- | --- | --- |
| P3-1 | `npx vitest run tests/vm-betik-bekcisi.test.ts` | on üç senaryo adı; yeni senaryoların koşul adları ve sırası (G5, G6; "onaydan önce evrak diskte") ölçülür; saat ve ağ komutlarının yalnız misafir betiğinde geçtiği ölçülür |
| P3-2 | `npm run typecheck`, `npm run lint` | 0 hata |
| P3-3 | `git diff -- apps/desktop/arac/vm/vm-kabul.ps1` | K-1 … K-9 gövdelerinde süre koşulundan başka değişiklik yok |
| P3-4 | `git diff --stat` | yalnız listedeki dört dosya |

P3 sanal makineyi BAŞLATMAZ; misafir komutlarını geliştirme bilgisayarında da çalıştırmaz (saati ve ağı değiştirirler).
Betikler çözümleyiciyle ve sahte girdiyle denetlenir.

## P4 — Electron 45.7.0 (K-Y7-39 (a); bağımlılık koşusu)

**Değişen:** `apps/desktop/package.json` (tek satır) · `apps/desktop/package-lock.json` (yalnız npm yazar)

| No | Komut | Beklenen |
| --- | --- | --- |
| P4-1 | `npm view electron time --json` ile yaş; `apps/desktop`: `npm install --min-release-age=7`, `npm run indir` | yaş ≥ 7 gün; kurulu sürüm 45.7.0; kilitte yalnız Electron ve onun geçişli değişimi |
| P4-2 | `npm audit --omit=dev` · `hasInstallScript` listesi önce / sonra | 0 bulgu · yeni kurulum betikli paket yok |
| P4-3 | `npm run typecheck`, `npm run lint`, tam `npx vitest run`, `npm run duman` | 0 hata; `DUMAN_OK electron=45.7.0` |
| P4-4 | `npx playwright test kabuk ilk-acilis kilit kura` | hepsi geçer |

---

## Ortak kurallar (brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir);
  scratchpad serbest. Commit, dal değişimi, push, `supabase` komutları, `electron-builder`, `graphify update` KOŞMA. Alt
  ajan ya da yeni oturum başlatma. `.claude/` altına yazma. Kartta izin yoksa `npm install` ve `npm run build` KOŞMA.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da
  o koşuya ait geçici klasör) verilerek açılır. Paketlenmiş `IlkAdim.exe` ve kurucu bu bilgisayarda ASLA çalıştırılmaz.
  `C:\ProgramData` altına yazma. Bu bilgisayarın saatini, ağını ve disk şifrelemesi durumunu değiştiren komut KOŞMA.
  Sanal makineyi başlatma. `.env` dosyasını okuma.
- Testi geçirmek için beklenti gevşetme, test atlama ya da zaman aşımı büyütme YOK.
- PowerShell betikleri yalnız ASCII ve BOM'lu / BOM'suz düzeni bugünkü gibi kalır (bekçi ölçer); Türkçe metin adım
  dosyasından gelir.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe` kalmadığını
  göster. Parola, anahtar, belirteç çıktıya YAZILMAZ.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · önce kırmızı kanıtı ·
  karttan sapma · kapsam dışı bulgular.

## Review Focus (gözden geçirme odağı)

1. **İnternet, kayıt sırasında kesilir.** Beklenen: kayıt tamamlanır, ekran beklemez. Karşılık: CV-2, K-12.
2. **İçeriği boş kalan ekran "geçti" sayılır.** Başlık doğru, gövde yükleniyor olabilir. Karşılık: `metinSayisi`
   karşılaştırması ve G6 sırası.
3. **İmha onaydan önce koşar ya da yanlış kaydı siler.** Karşılık: K-13'te onaydan önce diskte dosya koşulu.
4. **Tanılama dosyası kişi bilgisi taşır (gerçek bilgisayar ve kullanıcı adıyla).** Karşılık: K-10 içerik koşulu ve
   liderin dosyayı okuması.
5. **Saat ya da ağ değişikliği geliştirme bilgisayarına sızar.** Karşılık: P3-1 bekçisi, liderin betik okuması, tur
   sonunda ana bilgisayarın saat ve ağ denetimi.

## Lider adımları

1. Onaydan sonra kararlar karta; P1 açılır, `get_session` ile model ve efor doğrulanır. Kabul: fark okuması + P1 tablosu
   yeniden koşulur.
2. P2 ve P3 birlikte açılır. İkisi bitince farklar okunur; özellikle `saat-ilerlet` ve `ag` komutlarının yalnız misafirde
   çağrıldığı tek tek denetlenir.
3. P4 (K-Y7-39 (a)), öbür oturumlar boştayken.
4. Tam kapılar: web `typecheck`, `lint`, `build`, `vitest` · masaüstü `typecheck`, `lint`, `vitest`, `e2e`, `duman` ·
   gömülü pgTAP 116 / 4 957 · `deno check` 15 program · satır atıf üç kip 0.
5. `npm run paket-hazirla` → `npm run paket` → kurucu tarihi, boyutu; sigortalar yedi değerde aynı.
6. **Sanal makine turu:** boş bellek ölçülür (gerekirse kullanıcıdan program kapatması istenir), kullanıcıya haber verilir,
   bağımsız süreçte önce K-10 … K-13 tek tek, sonra `-Senaryo hepsi` (on üç senaryo, yaklaşık 1,5 saat). O sırada e2e
   koşulmaz. Sonda `durum=Off kontrolNoktalari=temiz`. İnen PDF'ler ve ekran görüntüleri okunur.
7. Kapanış ölçümleri karta: kurucu boyutu, kurulum süresi, açılıştan panele, iki tür arka uç açılışı, bellek; Y6-8 ve Y7-6
   ile karşılaştırma.
8. Belgeler (yalnız ölçüm sonucu yazılır):
   - **CLAUDE.md, tek commit:** "Hesap/altyapı durumu" yeniden yazılır (GitHub ve dallar kalır; yayında site yok, kapanan
     hesaplar, duraklatılmış Supabase, Domain + Resend maddesinin geçerliliği); "GEÇİŞ" bloğunun Y7 satırları; "Ürün"
     başlığındaki web dönemi anlatımı; masaüstü kapı listesi; kura, dosya ve zamanlayıcı için yeni bekçilerin adı.
   - `teknik-mimari.md` §0 "Bugünkü durum", §1 Y7 satırı ✅, §10'daki açılış süresi notu, §19 satırı, §21 kabul turu.
   - Yol haritası §1 (Y7 satırı), §2 (Y8 planı girdileri), §6 (Y7 satırı) · aşama planının kapanış kaydı · hafıza ·
     `graphify update .`.
9. 5 satırlık özet → kullanıcı onayıyla commit'ler (kod ve kart · kural değişikliği · kapanış kaydı) → **ayrı** onayla
   `dev`'e push → `ci` koşusu okunur. Kırmızı olursa deneme-yanılma düzeltmesi yapılmaz: günlük okunur, neden kanıtıyla
   kullanıcıya sunulur.

**Y8'e yazılacak girdiler:** "Değiştir" ile yenilenen dosyanın eskisi silinmez (öğrenci evrakı, sürücü belgesi ve
fotoğrafı, okul logosu; kullanıcı kararı 2026-12-16; gerçek veri girilmeden önce biter) · açılış hata ekranında tanılama düğmesi · 24 saati geçen kura taslağının KVKK listesine
eklenmesi · `nobetci` derlemesinin yayım hattına girmesi · deneme klasöründeki yedi aracın taşınması · masaüstü
testlerinin CI'ya alınması · yeni senaryoların güncelleme turunda (eski → yeni) yeniden kullanılması.

## Kapsam dışı

- Kurucunun imzası, simgesi, güncelleme, yedek (Y8); görünüm (Y9).
- Açılışı hızlandırma (K-Y7-40 (a)).
- Raporlar tablolarında başlık / hücre hizası ve yıl devrinde yaş grubu boş sınıfın terfi önerisi: kullanıcıyla ayrıca
  konuşulacak.
- Gerçek salonda, projeksiyonla tören: okul bilgisayarında, Y10 pilotunda.

---

## Koşu kaydı

- **2026-12-16 — Onay.** Evre A (P1) başladı.
- **2026-12-16 — P1 KABUL (geri gönderim 0).** Önce kırmızı: vitest 2 düştü (`networkMode` `undefined`, sorgu beklemede);
  CV-1'de yedi ekranın yedisi içeriksiz ve iskeletli; CV-2'de kaydetme bildirimi 15 saniyede çıkmadı, düğme kapalı kaldı
  — yani internet kesilince kayıt da duruyordu. Düzeltme sonrası liderin kendi koşusu: `query.test.ts` 3 / 3,
  `cevrimdisi` 2 / 2, iki pakette tip denetimi ve lint 0, açık süreç 0. Kart hatası (lider): `query.test.ts` "Yeni"
  yazılmıştı, dosya vardı; işçi eski testi koruyup ekledi.
- **2026-12-16 — Evre B (P2, P3) başladı** (iki oturum birlikte; kullanıcının "Başlat" mesajıyla).
- **2026-12-16 — P2 ölçümü.** Dosya pencereleri (pencere iletisiyle), takvim, açılır liste, onay kutusu ve ikinci pencere
  sürülebiliyor. Saat alanı UI Automation ile dolmuyor; yalnız uygulamanın kendi penceresine `WM_CHAR` göndermek
  30 / 30 doğru (küçültülmüş pencerede 0 / 10). Lider kabul etti: dosya penceresi iletileri ve isteğe bağlı `sira` alanı.
  **Kullanıcı onayı bekleyen iki kart değişikliği:** (1) saat alanı için G2 / P2-3 istisnası; (2) `dosya-sil.json` üretilen
  belge yerine öğrenci fotoğrafını kaldırır (uygulamada üretilen belgeyi silen düğme yok; kart hatası, lider).
- **2026-12-16 — P3 denetlendi (silme satırı dışında tamam).** Lider koşusu: bekçi testi 68 / 68, tip denetimi ve lint 0, satır
  atıf 0 / 0 / 0; K-1 … K-9 gövdelerinde yalnız açılış süresi satırları değişti. `saat-ilerlet` ve `ag` misafir ölçütünün
  (ad, model, Hyper-V anahtarı birlikte) arkasında. Sanal makinede henüz koşulmadı; K-11 tahmini 21 – 23 dk (sınır 25).
- **2026-12-16 — Kullanıcı iki kart değişikliğini onayladı:** saat alanı istisnası ve silme denemesinin öğrenci fotoğrafıyla
  yapılması. P2 kura akışlarına geçti, P3 silme ölçümünü uyarlıyor.
- **2026-12-16 — Ürün kusuru bulundu (P2, K-10 provası; lider koddan doğruladı).** "Fotoğrafı Kaldır" yalnız
  `children.photo_url` alanını boşaltır; `manage-child` `set-photo` dosyayı silmez, fotoğraf `dosyalar/child-photos`
  altında kalır. İmha kuyruğu da `photo_url` üzerinden dolduğu için sahipsiz dosya saklama süresi dolunca bile silinmez.
  Fotoğraf başka türde bir dosyayla değiştirilince de (`foto.jpg` → `foto.png`) eskisi kalır. Öbür belge türlerini silen
  sunucu programları dosyayı da siler.
  **P5 (kullanıcı onayladı 2026-12-16; işçi, `high`):** değişen `supabase/functions/manage-child/index.ts`; yeni
  `apps/web/tests/functions/manage-child-foto-silme.test.ts`; değişen `apps/desktop/tests/e2e/dosyalar.spec.ts`. `set-photo`
  eski yolu veritabanından okur, `set_child_photo` başarılı olunca (yetki orada belli olur) eski yol yeni yoldan farklıysa
  dosyayı siler; silme düşerse yalnız kova adı günlüğe yazılır. Migration yok.
  | No | Komut | Beklenen |
  | --- | --- | --- |
  | P5-1 | `apps/web`: `npx vitest run tests/functions/manage-child-foto-silme.test.ts` | önce kırmızı; kaldırma → eski yol silinir · tür değişimi → yalnız eski yol silinir · aynı yol → silme yok · yetkisiz ya da rıza yok → silme yok · yol istemciden alınmaz |
  | P5-2 | `apps/desktop`: `npx playwright test dosyalar` (P2 boştayken) | fotoğraf kaldırılınca ve türü değişince `child-photos` altında eski dosya kalmaz; hepsi geçer |
  | P5-3 | `deno check` (`manage-child`), iki pakette `npm run typecheck`, `npm run lint` | 0 hata |
  | P5-4 | `npx playwright test surucu-y7` (P2'nin dosyası, değiştirilmeden) | K-10 fotoğraf iddiası yeşile döner |
- **2026-12-16 — P3 KABUL (geri gönderim 0).** Silme ölçümü öğrenci fotoğrafına çevrildi (`silinen-dosya-diskte-yok`);
  lider koşusu: bekçi testi 68 / 68.
- **2026-12-16 — P5 bitti, pencere dışı ölçümleri lider yineledi.** `tests/functions` + `ef-cors-guard` 11 dosya / 235 test,
  web `tsc` ve eslint 0, `deno check` 0, satır atıf 0 / 0 / 0. İşçinin ölçümü: önce kırmızı (birim 4 / 10; D-10 ve D-11),
  sonra `dosyalar` 10 / 10. Lider farkı okudu: eski yol yalnız veritabanından ve yalnız çocuğun kendi klasöründeyse silinir,
  yetki ya da rıza reddinde silme yok. Pencere testini lider P2 bitince yineleyecek (P5-2, P5-4).
- **2026-12-16 — P2: kura provası (K-11) geçti.** Dört denemede yeşil, 4,0 dk; `toren-cevrimici` 84 sn (sınır 600 sn). Tören
  saati yukarı yuvarlanır: yazıldığı andan 11 – 12 dk sonra; kilitleme payı en az 40 sn. Sanal makinede K-11 saat 23.45'ten
  sonra başlatılmaz (tören tarihi "bugün" seçilir, saat gece yarısını aşarsa tören geçmişe düşer).
- **2026-12-16 — Aynı kusur öbür belgelerde de var (P5 bildirdi, lider koddan doğruladı; kapsam dışı).
  Kullanıcı kararı 2026-12-16: Y8 girdisi, bu koşuda düzeltilmez.** "Değiştir" ile yeni dosya yüklenince eski dosya diskte kalır ve hiçbir kayıt onu göstermediği için imha da
  silmez: öğrenci evrakı (`manage-child-documents`; sağlık belgeleri dahil), sürücü belgesi ve fotoğrafı
  (`manage-driver-documents`), tür değişince okul logosu (`uploadOrganizationLogo`). Doğru kalıp `manage-guardian-documents`
  içindedir (`oldPath`).
- **2026-12-16 — P2: K-10, K-12 ve K-13 provaları geçti (işçinin ölçümü).** K-10 iki ardışık koşu 3,3 / 3,2 dk (kaldırılan
  fotoğrafın dosyası diskten gidiyor); K-12 ilk denemede 2,8 dk; K-13 üçüncü denemede 2,8 dk. K-13'ün iki düşüşü ürün kusuru
  değil: "Saklama ve İmha" bölümü katlı açılıyor (adım eklendi), sayı alanı UI Automation'da Spinner türünde (sürücüye tür
  eklendi; değer `ValuePattern` ile yazılıyor). Sırada sürücü testlerinin toplu koşusu ve lider denetimi.
- **2026-12-16 — P2 bitti (geri gönderim 0); lider denetimi sürüyor.** İşçi: `surucu` + `surucu-y7` 5 / 5 (11,6 dk), birim
  testi 49 / 49. Lider farkı okudu ve yineledi: `vm-adim-uret` + `vm-betik-bekcisi` 117 / 117, tip denetimi ve lint 0;
  `PostMessage` yalnız tanımında ve `Saat-Yaz` içinde, klavye ya da fare benzetimi 0, dört dosyada CR 0. Karttan sapmalar
  kabul: `yok` adımı öğe kalkana dek bekler; `sira` belge sırasıdır (ekran dışındaki öğe sayılır); Sahne'de düğmeye
  basılmaz, "Tören tamamlandı" beklenir; `alan` türüne Spinner eklendi. Kural ihlali (işçi bildirdi): iki dosya düzenlemesi
  Edit yerine betikle yapıldı; fark temiz. Pencere testleri lider tam koşusunda yinelenir (Electron yükseltmesinden önceki
  taban).
- **2026-12-16 — P2 ve P5 KABUL; Electron 45.6.2 ile tam taban (lider koşusu).** Web derleme ve lint 0, vitest 394 / 7 229 ·
  masaüstü derleme 0, vitest 78 / 1 283, pencere testleri 166 / 166 (33,4 dk; K-10 … K-13, D-10, D-11 ve CV-1 / CV-2 dahil) ·
  `PAKET_OK dosya=1575 mb=142.5 disBagimlilik=0`, kurucu üretildi (çalıştırılmadı). Koşu sonunda açık süreç 0. Boş bellek
  6,6 GB; sanal makine 8 GB ister, tur için en az 11 GB boş olmalı.
- **2026-12-16 — Sanal makine provası 1 (15.08 – 15.50; lider koşusu): K-10 geçti, K-11 / K-12 / K-13 düştü.** Önce on eski
  işçi oturumu arşivlendi ve claude-mem arka plan programı yeniden başlatıldı (ikisi de kullanıcı onayıyla); boş bellek
  14,1 GB. Sonda `durum=Off kontrolNoktalari=temiz`.
  - **K-10 geçti (297 sn, 19 / 19 ölçüt).** Lider kayıt belgesi ve liste PDF'ini açtı: Türkçe harfler ve içerik doğru;
    tanılama dosyasında kişi, okul ve bilgisayar adı yok (gece işlerinin adı da `[çıkarıldı]` yazıyor: Y8'de bakılacak küçük
    bulgu).
  - **K-11 (1 032 sn): senaryo hatası.** 741 sn beklenirken program 10 dakikalık boşta kilidiyle kilitlendi ve Sahne penceresi
    kapandı (tasarlanmış davranış). **K-12 (569 sn): aynı neden**, saat 12 dk ileri alınınca. K-12'nin çevrimdışı turu geçti:
    29 / 29 ekran aynı, hata durumu 0, süre oranı 1,03.
  - **K-13 (618 sn): misafir saati 89 280 dk ileri alındı, birkaç saniyede kendiliğinden geri döndü**; gece işleri ve imha uyarısı
    bu yüzden hiç doğmadı. K-12'deki 23 dakikalık ilerletme kalmıştı. Neden ölçülecek; tahminle düzeltme yazılmaz.
  - **Geri gönderim 1 (P2 ve P3).** P2: `kilit-ac-yerinde.json` (kilit açılınca bulunulan sayfada kalınır; dosya sayısı 23),
    `sahne-ac.json` menüden başlar. P3: K-11'de Sahne kilit açıldıktan sonra açılır, K-12'de iki ilerletmeden sonra kilit açılır,
    `bosta-kilidi` ölçütleri; K-13 için saat ölçüm betiği ve "saat geri döndü" ölçütü.
- **2026-12-16 — Sanal makine provası 2 (16.00 – 16.45; lider koşusu): K-12 (566 sn) ve K-13 (376 sn) geçti, K-11 (1 510 sn) düştü.**
  Sonda `durum=Off kontrolNoktalari=temiz`.
  - **Saatin geri dönüşü ölçüldü (240 sn).** Kapatılan w32time'ı Windows kendisi yeniden etkinleştiriyor ve saati internetten
    geri alıyor (Kernel-General olay 1, `svchost.exe`); Hyper-V eşitleme hizmeti durmuş kalıyor. Düzeltme: K-13 saati
    ilerletmeden önce ağı kapatır; ilerletme 15 sn sonra ve imha onayından önce yeniden ölçülür (`saat-geri-dondu`,
    `saat-hala-ileri`).
  - **K-13:** saat 2027-02-16; üç gece işi birer kez, ikinci açılışta sıfır; onaydan önce iki dosya diskte, onaydan sonra sıfır;
    `imha-onay` kaydı 1.
  - **K-12:** çevrimdışı tur 29 / 29 aynı (oran 1,02), iki boşta kilidi yerinde açıldı, "ulaşılamadı" iletisi, salon çekimi ve
    tutanak. Lider tutanağı okudu: yöntem, salon değeri, özetler ve sonuç doğru. Küçük bulgu (Y8): "Tören Kanıtları" başlığı
    ilk sayfanın sonunda tek başına kalıyor.
  - **K-11:** gerçek internetle çekim yapıldı (kura "Çekildi"); iki sürücü kusuru düşürdü. (1) `yok` adımı ekran geçişinde bir an
    belge bulamayınca düşüyor. (2) `toren-cevrimici` 9 dakikada bitmedi: ana pencere Sahne'yi örtüyor; varsayım, örtülü
    pencerenin yenilenmemesi. **P2 geri gönderim 2**: varsayım önce ölçülür, sonra düzeltilir.
  - **Ürün bulgusu (lider; web döneminden kalma; P6):** onaylanmış kuranın tutanağında "Çekildi (onay bekliyor)"
    yazıyor. `results.tsx` `approveMutation` tutanağı onaydan ÖNCE üretiyor, `downloadMutation` o dosyayı indiriyor; sonradan
    "Meta Düzenle" ile yazılan komisyon ve onaylayan da belgeye girmiyor. "Denetim Eki İndir" belgeyi yeniden ürettiği için
    ondan sonra indirilen tutanak doğru oluyor. Öneri: tutanak da indirme anında yeniden üretilsin (denetim ekinin yolu).
- **2026-12-16 — P6 eklendi (kullanıcı onayı): kura tutanağı indirme anında yeniden üretilir.** İşi P5 oturumu yapar.
  Dosyalar: `apps/web/src/routes/lottery/results.tsx`, `apps/web/src/features/lottery/api.ts` (yalnız yorum),
  `apps/web/tests/routes/lottery-results.test.tsx`, `apps/desktop/tests/e2e/kura.spec.ts`. Kabul: indirme yeniden üretilen
  belgenin yolunu kullanır, üretim düşerse ileti çıkar; onaydan sonra indirilen tutanakta `Durum: Onaylandı` 1, "onay
  bekliyor" 0 (dış kaynak ve salon yolu). Onay akışı, sunucu programı, SQL ve metinler değişmez. Pencere testi P2'den sonra.
- **2026-12-16 — P2 geri gönderim 2 KABUL (17.06).** Örtülü pencere varsayımı bu bilgisayarda ölçülemiyor: Playwright uygulamayı
  örtülmeyi kapatan üç anahtarla açıyor, paketli programda bu anahtarlar yok. Karar (lider): iki yeni adım türü, `kucult` (ana
  pencereyi küçültür) ve `geri` (yalnız uygulamanın kendi küçültülmüş pencerelerini geri alır); kanıt sanal makinede K-11'den
  okunur. `yok` adımı belge yokken süre dolana dek yeniden dener; hiç gelmezse `belge-yok`, öğe duruyorsa `gorunuyor`. Lider:
  sürücü farkı okundu, `vm-adim-uret` + `vm-betik-bekcisi` 122 / 122. İşçi ölçümü: `surucu` + `surucu-y7` 5 / 5 (11,8 dk).
- **2026-12-16 — P6: farklar okundu, uygun; pencere testi koşuyor.** Web derlemesini 16.54'te lider yeniledi (çıkış 0): pencere
  testleri `apps/web/src`'den eski derlemeyi reddediyor.
- **2026-12-16 — P6 KABUL (17.14).** Lider: farklar okundu; `lottery-results` + `manage-child-foto-silme` 61 / 61, web `tsc` 0,
  dokunulan dosyalarda eslint 0. İşçi ölçümü: `npx playwright test kura` 17 / 17 (5,9 dk); KR-2 ve KR-3'te `Durum: Onaylandı` 1,
  "onay bekliyor" 0; onaydan sonra "Meta Düzenle" ile yazılan onaylayan yeniden indirilen tutanakta. Kırmızı: birim testinde
  2 düştü; pencere testinde ayrıca ölçülmedi, kanıt sanal makinenin `K-12-tutanak.pdf` dosyası. Kurucu P6 ile yeniden üretildi
  (17.14, `PAKET_OK dosya=1575`); K-11 bu kurucuyla yineleniyor.
- **2026-12-16 — Sanal makine provası 3: K-11 GEÇTİ (17.14 – 17.32, 1 058 sn, 10 ölçüt); prova BİTTİ, K-10 – K-13 dördü de geçti.**
  Boşta kilidi 1, yerinde açma, Sahne ikinci pencerede, gerçek internetle çekim (drand turu 34875992), tören sonu ve tutanak.
  Ana pencere küçükken Sahne "Tören tamamlandı"ya ulaştı; önceki koşuda aynı adım 9 dakikada bitmemişti. Dinleme yalnız
  127.0.0.1, güvenlik duvarı kuralı 0. Lider tutanağı okudu: `Durum: Onaylandı`, yöntem, aktarıcı imzası ve tur yazılı (P6
  kurulmuş programda doğrulandı). Sonda `durum=Off kontrolNoktalari=temiz`.
  - PostgreSQL günlüğündeki iki `idx_objects_current_version` çakışma satırı beklenen davranış: `dosya-uclari.ts` `kaydet` önce
    ekler, çakışırsa (üzerine yazma izni varken) günceller. Tutanak ve denetim eki her indirmede yeniden üretildiği için çıkar.
  - Küçük bulgu (Y8): "Tören Kanıtları" ve "İmzalar" başlıkları sayfa sonunda tek başına kalabiliyor.
  - Not: dört senaryo iki ayrı kurucuyla geçti (K-11 P6'lı, öbürleri öncekiyle). Asıl tur on üç senaryoyu son kurucuyla koşar.
- **2026-12-16 19.41 — P4 açıldı** (kullanıcı "Başlat" dedi; oturum `local_189f8293-04b3-4e9a-ad32-b36d3d4aa1ac`, Opus 5.5
  `medium`). 45.7.0 npm'de 2026-12-09T16:50:34Z tarihli; yedi gün 19.50.34'te doluyor, bu yüzden yükleme komutu brief'te
  19.51'den sonraya bağlandı ve `--min-release-age=7` bayrağı kaldırılmaz.
- **2026-12-16 20.12 — P4 KABUL.** Lider farkı okudu: `package.json` tek satır, kilitte yalnız kök kaydı ve
  `node_modules/electron` (bütünlük değeri npm kaydındakiyle aynı), kurulu ikili 45.7.0. İşçi ölçümü: kurulum anında yaş
  7,0004 gün (19.51.09); `npm audit --omit=dev` 0; kurulum betikli paket listesi aynı (2); typecheck / lint 0; vitest 78 /
  1 288; `DUMAN_OK electron=45.7.0 chrome=156.0.8078.129 node=24.23.0`; kabuk + ilk-acilis + kilit + kura 56 / 56 (13,0 dk).
  İkiliyi npm değil `npm run indir` kurdu. Lider tam kapıları 20.12'de başladı.
- **2026-12-16 20.55 — Tam kapılar yeşil (Electron 45.7.0, lider, 20.12 – 20.55).** Web: typecheck, lint, build 0; vitest
  394 / 7 230. Masaüstü: typecheck, lint 0; vitest 78 / 1 288; `DUMAN_OK electron=45.7.0 chrome=156.0.8078.129
  node=24.23.0`; e2e 166 / 166 (34,0 dk). Gömülü pgTAP 116 / 4 957, kırılan 0. `deno check` 15 program 0. Satır atıf üç
  kip `isaretsiz` 0. `npm audit --omit=dev` 0. `PAKET_OK dosya=1575 mb=142.5 disBagimlilik=0`; kurucu 20.55'te üretildi,
  159 521 272 bayt. Sigortalar yedi değerde beklendiği gibi (`runAsNode` kapalı, çerez şifreleme açık, Node seçenekleri ve
  denetleme kapalı, arşiv bütünlüğü ve yalnız arşivden yükleme açık, dosya protokolü ayrıcalığı kapalı).
- **2026-12-16 20.56 — Asıl sanal makine turu başladı** (`-Senaryo hepsi`, on üç senaryo, boş bellek 13,7 GB, öncesinde
  `durum=Off kontrolNoktalari=temiz`).
- **2026-12-16 21.14 — Asıl turda K-6 `eski-postgres-postgrest` düştü (ölçülen 1, beklenen 0); ÖLÇÜM kusuru, ürün kusuru
  değil.** Ölçüt yalnız süreç numaralarını karşılaştırıyor; Windows 11100 numarasını yeniden kullandı. Kanıt `K-6-pg.log`:
  11100 zorla öldürmeden önce eski kümenin bir bağlantı süreci (18:14:26 `could not receive data from client`), eski küme
  9328 düzgün kapandı (18:14:39.632 `database system is shut down`), 18:14:39.998'de 11100 YENİ kümenin ana süreci olarak
  açıldı (`starting PostgreSQL`). Y7-9'daki iki süreç testinin aynı sınıf kusuru. Tur durdurulmadı; bitince P3'e geri
  gönderilir (süreç numarası + başlama zamanı birlikte karşılaştırılır), K-6 yeniden koşulur.
- **2026-12-16 22.03 — Asıl tur bitti (20.56 – 22.03, 4 069 sn; Electron 45.7.0 kurucusu): on üç senaryonun on ikisi geçti, tek
  düşen K-6'nın ölçüm kusuru (yukarıda).** 129 ölçütün 128'i. Sonda `durum=Off kontrolNoktalari=temiz`.
  - Kurulum 22,3 sn, UAC yok; açılıştan panele 13,2 sn; bellek 667 MB; dinleme yalnız `127.0.0.1`, güvenlik duvarı kuralı 0.
  - Arka uç açılışı (`sureMs`): olağan 1 697 (K-4), 1 707 (K-7) · Windows oturumu kapandıktan sonra 4 607 (K-5) · bilgisayar
    yeniden başladıktan sonra 3 867, kapatılıp açıldıktan sonra 3 789 (K-9) · zorla öldürme sonrası 3 507 (K-6) · ilk kurulum
    47 948. Hepsi 5 sn sınırının altında (K-Y7-40); K-5 sınıra yakın.
  - Temiz duruş üç tetikte de var (kurtarma 0). K-12: çevrimdışı tur 29 / 29 aynı, süre oranı 1,02. K-13: üç gece işi birer
    kez, ikinci açılışta 0; onaydan önce iki dosya diskte, sonra 0.
  - Lider okudu: iki tutanak (`Durum: Onaylandı`; drand turu 34881112 · salon değeri), kayıt belgesi, öğrenci listesi,
    tanılama dosyası (kişi, okul ve bilgisayar adı yok). PostgreSQL günlüklerindeki dört `idx_objects_current_version`
    satırı beklenen davranış (prova 3 notu); başka `ERROR` yok.
- **2026-12-16 22.05 — P3'e geri gönderildi (K-6):** süreç kimliği numara + başlama zamanı. Dosyalar: `misafir-senaryo.ps1`,
  `vm-kabul.ps1`, `tests/vm-betik-bekcisi.test.ts`.
- **2026-12-16 22.12 — K-6 yeniden koşuldu: GEÇTİ** (184 sn; `eski=14 kalan=0 okunamayan=0`). P3 iki adımda düzeltti:
  süreç kimliği numara + başlama zamanı; ikinci adımda lider boş ölçümün de geçtiğini gördü ve kapattırdı (önceki ve sonraki
  ölçümde en az bir süreç şart), okuyansız kalan `surecNumaralari` alanı kalktı. Bekçi testi 73 / 73. Böylece on üç
  senaryonun on üçü geçti; on ikisi 20.56 – 22.03 turunda, K-6 düzeltilmiş betikle ayrı koşuda. Ürün ikisinde de aynı
  kurucudur. Sonda `durum=Off kontrolNoktalari=temiz`.
- **2026-12-16 — Kapanış ölçümleri (önceki değer):** kurucu 159,5 MB (Y6-8: 159,7) · kurulum 22,3 sn (22,3) · açılıştan
  panele 13,2 sn (12,7) · olağan arka uç açılışı 1,7 sn (1,6) · yeniden başlatma sonrası 3,8 – 3,9 sn (Y7-6: 3,5 – 3,9) ·
  bellek 667 MB (651).
- **2026-12-16 — Kapanış belgeleri yazıldı:** CLAUDE.md, `teknik-mimari.md` (§0, §1, §10, §19, §21), yol haritası (§1, §2,
  §6), aşama planı, `README.md`, `README.en.md`. Satır atıf aracı üç kipte 0.
