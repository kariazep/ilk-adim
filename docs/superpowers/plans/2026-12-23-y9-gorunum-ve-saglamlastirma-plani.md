# Y9 — Görünüm ve sağlamlaştırma: aşama planı

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2, efor `high`) plan, kart ve denetimi yazar;
> kodu yalnız `start_session` ile açılan Opus 5.6 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent
> aracı ve iş akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, karar noktaları.
> Her koşunun PAKET KARTI (dosya listesi + arayüz imzaları + komut düzeyinde kabul ölçütü) o koşu başlarken yazılır,
> `docs/superpowers/plans/y9-kartlar/` altında kalıcı tutulur ve ayrıca onaya sunulur (K-Y7-4 emsali).
> **DURUM: ONAYLI 2026-12-23 — kullanıcı "Onaylıyorum" (dört kararda önerilen (a) seçeneğiyle sunulan plana):** plan geneli +
> K-Y9-1 (a) süzülmüş kapsam, altı koşu · K-Y9-2 (a) ad Y9-4'te her yerde "İLK ADIM" · K-Y9-3 (a) Windows'un kendi pencere
> çubuğu · K-Y9-4 (a) Y9-3 sonunda bir ara gönderim ve `deneme-0.9.2` taslağı (her birinde ayrı onay). Lider kararları
> K-Y9-5 … K-Y9-14 itirazsız geçti. Bu kararlar bağlayıcıdır; sonraki karar numarası K-Y9-15.

**Goal:** Y8 sonunda kurulabilen, güncellenebilen ve yedeklenen program, okula verilecek görünüme ve dayanıklılığa kavuşur:
kendi simgesi, düzenli penceresi ve açılış ekranı olur; erişilebilirlik kalemleri kapanır; elektrik kesintisinde program
dosyaları ve yedek ayarı bozulmaz; testler zamanlamaya bağlı düşmez.

**Architecture:** Sıra "önce zemin, sonra görünüm"dür. **Zemin (Y9-1, Y9-2):** her koşunun kabulünü ve her gönderimin `ci`
koşusunu düşüren zamanlamaya bağlı testler ile K-23'ün iki ürün bulgusu (kullanıcı kararı 2026-12-23) önce kapanır; ikisi de
ölçümle başlar. **Görünüm (Y9-3, Y9-4, Y9-5):** simge ve kurucu görselleri → pencere ve kapı sayfası → erişilebilirlik.
**Kapat (Y9-6):** kabul turunun eksik ölçütleri, küçük metin kalemleri, tam sanal makine turu ve kapanış. Görünüm işi
tasarım sistemini DEĞİŞTİRMEZ (K-YW-11): renk, ölçü ve yazı token'larının değeri aynı kalır; yeni görsel kimlik çizilmez.

**Tech Stack:** Y8'deki yığın aynen (Electron 45.7.0, electron-builder 26.18.1, electron-updater 6.8.12, PostgreSQL 17,
PostgREST, React 19 + Vite + Tailwind v4, TypeScript 6, vitest 5, Playwright `_electron`, NSIS, Hyper-V sanal makinesi
`IlkAdimDeneme`). **Yeni npm paketi yok.**

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §2 anti-hedefler, §3 (K-YW-11, K-YW-15, K-YW-43),
§6 madde 1 ve 13, §14 Y9 satırı · yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md`
§1 Y9 satırı, §2 "Y9 — Görünüm" ve "Y8'den devralınan girdiler", §5 süzme tablosu · Y8 aşama planı
`2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` K-Y8-18 ve "Y9'a ve sonrasına bırakılanlar" · Y8-10 kartı
`y8-kartlar/y8-10-kabul-turu-ve-kapanis.md` "Kapsam dışı" ve koşu kaydı · `docs/audit/113-dalga1.md` §5.3 · `teknik-mimari.md` §9, §21.

## Global Constraints

- **Token değerleri DEĞİŞMEZ (tasarım §14, K-YW-11):** `apps/web/src/styles/app.css` `@theme` bloğunda ve `.dark`
  geçersiz kılmalarında değer farkı 0. Yeni token gerekirse işçi durur, lider kullanıcıya sorar. Ham hex renk, rastgele
  ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; Badge 5 tone; yeni ekran durumları yükleniyor / boş / hata (+ sağlıkta
  "kilitli"). Simge dosyalarındaki renkler `logo-*` token'larının değerleriyle aynıdır.
- **Anti-hedefler (tasarım §2) bağlayıcı:** kullanıcı verisi kaybolmaz · sağlık verisi şifresiz diskte açık kalmaz · yalnız
  `127.0.0.1` dinlenir · iş kuralı arayüzde ya da Node tarafında yeniden yazılmaz.
- **Geliştirme kopyası ürüne dokunmaz:** Electron yalnız `node arac/electron-kos.ts` ile ve her koşuda `ILKADIM_VERI` ile
  açılır; paketli program ve kurucu geliştirme bilgisayarında ASLA çalıştırılmaz; `C:\ProgramData\IlkAdim` altına bu
  bilgisayarda hiçbir şey yazılmaz; disk şifrelemesi durumunu değiştiren komut yalnız sanal makinenin İÇİNDE koşulur.
- **İnternet:** izinli dış adresler değişmez (iki drand adresi, güncelleme için GitHub). Paketleme sırasında ağdan inen
  her ikili sabit adres + SHA-256 ile iner (K-Y8-15); bekçi `apps/web/tests/bulut-bekcisi.test.ts`.
- **Kurucu:** kullanıcı başına, yönetici izni istemez (K-YW-43), imzasız, tek tık. Y9 bunu değiştirmez.
- **Veritabanı:** Y9'da migration BEKLENMEZ. Gerekirse kartta gerekçesiyle; damga `20261214100000`'den büyük; başta geri
  alma yorumu; G40 üçlü revoke; işlev gövdeleri katalogdan.
- **Arayüz metni** yalnız mesaj dosyasından; sade, jargonsuz Türkçe; çevrimiçi / tarayıcı anlatımı yok
  (`yerel-anlatim-bekcisi`). Arayüz paketinde `frontend-design` devrede; `npm run ui:tara` ve `npm run ui:dugme` koşar.
- **Hukuki metin** (gizlilik ekranı, lisans, olay planı) değişikliği kartta metniyle birlikte kullanıcı onayı ister
  (K-YW-53, K-Y8-43).
- **Bağımlılıklar** dondurulmuş (K-YW-12); yeni doğrudan paket ve override yok.
- **Gizli değer, kişisel e-posta, gerçek okul verisi, gerçek kişi bilgisi** hiçbir dosyaya, karta, brief'e, rapora, commit
  mesajına girmez (Açık depo kuralları; `acik-depo-bekcisi`). Gerçek okul verisi bu aşamada hiçbir yerde açılmaz (K-YW-51).
- **Aşama içinde yalnız yerel commit, o da açık onayla;** gönderim yalnız K-Y9-4'te sayılan yerlerde ve her birinde ayrı
  onayla; `main`'e birleştirme, force push, `--no-verify` yok; kırmızı `ci` önce günlükten teşhis edilir.
- **Sanal makine** koşuları liderin adımıdır: bağımsız süreçte başlar, önce kullanıcıya haber verilir, boş bellek ölçülür
  (≥ 11 GB), bitince `durum=Off kontrolNoktalari=temiz` doğrulanır; tur 22:45 – 00:00 arasında başlatılmaz; süre ölçen tur
  masaüstü e2e ile aynı anda koşmaz.
- Yoruma satır numarası yazılmaz (G107); işçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; silinecek dosya kartta
  birebir listelenir.
- **Lider kabulü her koşuda:** `git diff --name-only` ↔ kart listesi · `apps/desktop` içinde `npm run typecheck`,
  `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`, `node arac/pgtap-kos.ts` (iki `--beklenen` bayrağıyla) ·
  `apps/web` içinde `npx tsc --noEmit`, `npx vitest run`, `npm run lint`, `npm run build` · depo kökünden satır atıf aracı ·
  kartın kendi ölçütleri · koşu sonunda `graphify update .`.

## Ölçülen olgular (2026-12-23, HEAD `98adcc46`, çalışma ağacı temiz)

| Olgu | Değer | Kanıt |
|---|---|---|
| Son kabul tabanı (Y8) | masaüstü vitest 108 dosya / 2 161, e2e 201, pgTAP 116 / 4 957, web vitest 412 / 7 524, sürüm 0.9.1, sanal makine 23 senaryo (≈ 130 dk) + K-24 | yol haritası §6 Y8 satırı |
| Simge | `apps/desktop` altında izlenen görsel dosyası 0; `electron-builder.yml` içinde `icon` anahtarı yok; `win.signAndEditExecutable: false` (Y6-3: paketleme ağa çıkmasın diye) → program dosyası, kısayol, kurucu ve kaldırıcı varsayılan simgeyi taşır | `git ls-files`; `apps/desktop/electron-builder.yml`; Y6-3 kartı "Sigortalar" satırı |
| Marka kaynağı | Kullanıcının kendi tasarımı (filiz + güneş): `components/brand/Logo.tsx`; daire sürümü `apps/web/public/favicon.svg` (943 bayt), `favicon.ico` (3 462 bayt, tarayıcı sekmesi için) | dosyaların başlık yorumları |
| Pencere | içerik 1280 × 800, `show: false` + `ready-to-show`; en küçük içerik 1024 × 640; simge, arka plan rengi ve konum alanı yok; boyut ve konum saklanmaz (kaynakta `getBounds` / `setBounds` 0); uygulama menüsü kaldırılmış; Windows'un kendi çerçevesi | `src/ana/kurallar/pencere.ts` `pencereSecenekleri`, `EN_AZ_ICERIK`; `src/ana/pencere.ts` |
| Pencere başlığı | ana süreçte `page-title-updated` / `setTitle` 0 → başlık sayfanın belge başlığını izler; kalıp "{sekme} · {sayfa} · {okul} · İLK ADIM PORTAL"; `URUN_ADI = 'İLK ADIM PORTAL'`; `index.html` başlığı "İLK ADIM PORTAL — Okul Yönetim Sistemi"; kapı sayfası ve ana süreç "İLK ADIM" der (iki ad yan yana yaşıyor; K-YW-15: PORTAL düşer) | `apps/web/src/lib/brand.ts`, `components/layout/page-container.tsx` başlık yorumu, `apps/web/index.html`, `apps/web/acilis.html`, `src/mesajlar/ana.ts` `uygulamaAdi` |
| Eski adın yayılımı | `apps/web/src` altında 4 dosya (`lib/brand.ts`, `hooks/use-document-title.ts`, `components/brand/Logo.tsx`, `components/layout/page-container.tsx`) + `index.html`; `apps/desktop/src`, `packages`, `supabase/functions` 0 | düz `grep` |
| Kapı sayfası | `acilis.html` gövdesi boş `#root`: ilk boyama arayüz paketinin yüklenmesini bekler; `AcilisKapisi` 17 ekran türü çizer; `IlerlemeEkrani` simge + başlık + ilerleme çubuğu | `apps/web/acilis.html`; `features/masaustu/acilis-kapisi.tsx` `Ekran` birleşimi; `ilerleme-ekrani.tsx` |
| Kurucu görseli | tek tık NSIS; `nsis` bloğunda görsel anahtarı yok | `apps/desktop/electron-builder.yml` |
| Program dosyası denetimi | açılış yalnız `index.html` ve `acilis.html` VAR MI diye bakar; içi sıfır bayt olan dosya denetimden geçer. K-23 ölçümü: kesintiden sonra `resources\web` altında 288 / 288 dosya yerinde ve doğru boyutta, içleri sıfır; program iletisiz boş pencere açar | `src/ana/kurallar/sema.ts` `baslangicDenetimi`; `src/ana/giris.ts` açılış adımı 4; Y8-10 koşu kaydı "Teşhis ölçümlü K-23" |
| Yedek ayarı | `ayarYaz`: geçici ad → `flush: true` → `renameSync`; buna karşın dört kesinti koşusunun üçünde dosya bozuk okundu, program klasörü yeniden sordu. Neden ÖLÇÜLMEDİ | `src/cekirdek/yedek/ayar.ts` `ayarYaz`, `ayarOku`; Y8-10 koşu kaydı "İkinci bulgu" |
| Zamanlamaya bağlı testler | Y8-10'un iki gönderiminde `ci` ilk denemede kırmızı: `tests/yedek-yonetici.test.ts` YG-3 (iki test, `expected true to be false`) ve `tests/arka-uc.test.ts` oturum sonu (`expected 'shutting down' to be 'shut down'`); `tests/kilit-yonetici.test.ts` yerelde seyrek düşer. Birim testi adımı koşucuda 22 – 27 dk; koşucu yavaşladıkça düşüş artar | Y8-10 koşu kaydı, `ci` 51090557509 ve 51247584661 |
| Erişilebilirlik ölçümü | `ui:tara` 1024 × 640 ve 1280 × 800'de koşar; sert ölçütler: yatay taşma 0, tek `h1`, adsız kontrol 0, konsol hatası 0. Başlık atlaması yalnız SAYILIR (son kayıt: 4 rota, Y4'ten beri aynı) | `apps/desktop/tests/e2e/tarama/ekran.tarama.ts` başlık yorumu; Y4-9c kartı |
| Zil menüsü | "Tekrar dene" öğesi seçilince menü kapanır (`onSelect` yalnız yeniden sorgular) | `components/layout/notification-bell.tsx` |
| Düğme taraması | `ui:dugme` ölü kontrol 0; not bölümü: duyuru ekranında altı sekme tıklanamadı, üç "bulunamadı" tıklaması, bir etkisiz tıklama | Y8-10 koşu kaydı, Evre C adım 1 |
| Gizlilik ekranı metni | yedeklerin saklama süresi "Altyapı sağlayıcısında — ayrı yönetilir" diyor (bulut dönemi); gerçek düzen K-Y8-2 (a) | `features/privacy/messages.ts` `yedeklerSuresi` |
| Bu oturumun ortamı | plan bir çalışma ağacında yazıldı (dal `dev` değil; `node_modules` yok): burada hiçbir kapı koşulmadı, olgular kaynaktan ve Y8 kayıtlarından okundu | `git branch --show-current`; `ls` |

**Çıkarımlar:** (1) Simge yalnız bir dosya eklemekle bitmez: program dosyasına simge yazan adım bugün bilerek kapalı; açılması
paketlemenin ağdan bir yardımcı indirmesini gerektirebilir — Y9-3 ölçümle başlar. (2) Ayrı bir açılış penceresi gerekmez:
kapı sayfası zaten arka uçtan önce açılıyor; eksik olan, arayüz paketi yüklenmeden görünen ilk karedir. (3) K-23'ün iki
bulgusunun ortak kökü "diske yazıldı sanılan dosyanın kesintide boşalması"dır; düzeltme tahminle değil, kesintiden sonraki
baytlar ölçülerek yazılır. (4) Yoldaki erişilebilirlik kalemlerinden biri pencere kuralıyla düşer (aşağıda K-Y9-9).

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y9-1 — Y8'den devralınan, görünümle ilgisi olmayan işlerden hangileri Y9'da yapılsın?** (a) **Süzülmüş kapsam:**
  Y9'da yapılır — elektrik kesintisine dayanıklılık (iki bulgu), zamanlamaya bağlı testler, yedek sürerken durdurma süresi
  testi, kabul turunun eksik ölçütleri ("kilitli" durumu, kaldırıcının olağan yolu, "Veriler silinemedi" iletisi, bozuk
  migration ilk sıradayken eski sürümün açılması, oturum ölçüm betiği), `ui:dugme` bulguları, gizlilik ekranındaki yedek
  süresi metni ve kapalı kopya ekranındaki ad, `npm audit` ölçümü. **Y10'a bırakılır** — işlem kaydının kapsamının
  genişletilmesi ve 24 saati geçen kura taslağının kendiliğinden silinmesi (ikisi de 2026-12-22'de bilerek kabul edilmiş
  KVKK açık maddeleridir; yeni veritabanı işi ister, Y10 planında yeniden sorulur), İngilizce kod sayfalı Windows ölçümü
  (okul bilgisayarı Türkçe; ikinci bir sanal makine imajı gerektirir, risk kaydına yazılır), `teknik-mimari.md` §8.7
  (Y10'daki tam yeniden yazımın parçası). Sonuç: 6 koşu. (b) Hepsi Y9'da: yaklaşık 3 koşu daha (işlem kaydı için migration,
  tetikleyiciler ve pgTAP; kura taslağı için yeni bir imha işi); teslim gecikir.
- **K-Y9-2 — Programın adı pencerede ne yazsın?** Bugün kapı sayfası "İLK ADIM", içerideki sayfalar "… · İLK ADIM PORTAL"
  diyor. (a) **Y9-4'te her yerde "İLK ADIM"** (onaylı tasarım K-YW-15; alt başlık "Okul Yönetim Sistemi" kalır): tek
  sabit + başlık kalıbı + testleri; CLAUDE.md "Bu Projeye Özel" satırı Y9 kapanışında güncellenir. Logonun çizimi
  DEĞİŞMEZ; logo yazısındaki ad sabitten geldiği için o da "İLK ADIM" olur. (b) Y10'a kalır: Y9 boyunca görev çubuğunda
  ve pencere başlığında iki ad görünmeye devam eder.
- **K-Y9-3 — Pencerenin üst çubuğu.** (a) **Windows'un kendi çubuğu kalır;** eklenen: programın simgesi, doğru ad, açılışta
  beyaz parlamayı önleyen arka plan. Sürükleme, büyütme, kapatma ve ekran okuyucu davranışı Windows'tandır; en az risk.
  (b) Programa özel çizilmiş çubuk: daha "ürün" görünür; ama kapı sayfası, kilit, Sahne ve ikincil pencerelerin her
  birinde sürükleme bölgesi ve klavye davranışı yeniden yazılır ve sınanır (yaklaşık 1 koşu daha).
- **K-Y9-4 — Aşama ortasında gönderim.** Kurucunun simgesi GitHub'ın koşucusunda da doğru çıkıyor mu, ancak yayım hattında
  ölçülür. (a) **Y9-3 sonunda bir ara gönderim (`dev`) ve `deneme-0.9.2` etiketi:** hat TASLAK sürüm açar, lider o
  kurucuyu sanal makinede ölçer; taslak YAYIMLANMAZ (kurulu programlar görmez), Y9-6'da silinir ya da yerini kapanış
  taslağına bırakır. Gönderimden ve etiketten önce yine ayrı ayrı açık onayın istenir. (b) Hepsi Y9-6'da: hat hatası
  çıkarsa aşama kapanışı yayım hattı onarımına döner.

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y9-5 — Simgenin kaynağı** kullanıcının kendi tasarımının daire sürümüdür (`apps/web/public/favicon.svg`); yeni çizim
  yapılmaz (K-YW-11). 16 piksel boyu okunmuyorsa yalnız o boy için sadeleştirilmiş kare çizilir. Y9-3 kartının onayında
  simgenin 16, 32, 48 ve 256 piksel görüntüsü kullanıcıya gösterilir; onay oradadır.
- **K-Y9-6 — Simge dosyası depoda durur, araçla yeniden üretilir.** `apps/desktop/kurucu/simge.ico` (16, 24, 32, 48, 64,
  256) izlenen dosyadır; `arac/simge-uret.ts` onu kaynaktan yeniden üretir ve bir bekçi "depodaki dosya = üretilen dosya"
  der. Yeni npm paketi eklenmez (ICO kabı elle yazılır; çizim eldeki Electron ile yapılır). Tutmazsa lider durur ve paket
  seçeneğini gerekçesiyle getirir.
- **K-Y9-7 — Ayrı açılış penceresi yazılmaz.** Kapı sayfası açılış ekranıdır; `acilis.html` içine arayüz paketi
  yüklenmeden görünen durağan bir ilk kare (simge + ad + alt başlık, etkin temada) konur. Hedef: sanal makinede program
  dosyasının başlamasından ilk kareye en çok 3 saniye (taban Y9-4 kartında ölçülür; hedef tutmuyorsa lider sayıyla gelir).
- **K-Y9-8 — Pencere düzeni.** İlk açılışta pencere büyütülmüş açılır; sonraki açılışlar son boyutu, konumu ve büyütülmüş
  durumu hatırlar (veri kökünde, yedeğe girmeyen küçük bir ayar dosyası; kesintiye dayanıklı yazım Y9-2'nin yardımcısıyla).
  Hatırlanan konum bağlı ekranların hiçbirinde görünmüyorsa pencere birincil ekranda ortalanır. İkincil pencereler ve
  Sahne penceresi hatırlanmaz; Sahne penceresi ikinci ekran bağlıysa orada açılır.
- **K-Y9-9 — Düşen erişilebilirlik kalemleri:** K-G113-21 kenar durumu (yalnız 640 pikselden dar ekranda görülür; pencere
  en az 1024 piksel) düşer. Takvimdeki "Anladım" ipucu ve günlük akış anahtarlarının adı Y9-5 kartında ölçülür; bugün
  yoksa "kapanmış" diye kayda geçer, iş açılmaz.
- **K-Y9-10 — Program dosyası denetimi.** Paketleme, `resources\web` ve öbür program klasörleri için ad + boyut + özet
  listesi üretir. Her açılışta boyutlar (milisaniyeler), sürüm değiştikten sonraki ilk açılışta özetler denetlenir. Bozuk
  ya da sıfır baytlı dosyada program Windows hata kutusuyla durur: "Program dosyaları bozulmuş. Programı yeniden kurun;
  okul verileriniz silinmez." (kesin metin kartta onaylanır). Okunamayan dosya "bozuk" sayılmaz, bir kez yeniden denenir.
  Veri köküne dokunulmaz.
- **K-Y9-11 — Kesintiye dayanıklı yazım ölçümle seçilir.** Y9-2'nin Evre A'sı kesintiden sonra `yedek.json` ve arayüz
  dosyalarının baytlarını ölçer (sıfır mı, eski mi, yarım mı; hangi yazım yolu dayanıyor). Evre B'nin çözümü (aday: iki
  kopyalı ayar + okurken sağlam olana düşme; kurulumdan sonra program dosyalarının diske indirilmesi) bu ölçüme göre kartta
  kesinleşir. Y8-10'da sanal makine betiğine eklenen iki uyarlama (kesintiden önce elle diske yazdırma; kesintiden sonra
  yedek klasörü sorusunu kabul etme) ürün düzeltildikten sonra geri alınır: K-23 uyarlamasız geçmelidir.
- **K-Y9-12 — Test sağlamlaştırmasında ürün kodu değişmez.** İddialar bekleme süresine değil gözlenen duruma bağlanır.
  Ölçüm bir ürün yarışı gösterirse işçi durur; lider kanıtıyla kullanıcıya taşır.
- **K-Y9-13 — Sürüm:** Y9 denemeleri 0.9.2 (K-Y8-13); 1.0.0 teslimdedir (Y10).
- **K-Y9-14 — Y9'da YAPILMAYANLAR:** yeni tema, renk ya da yazı tipi · kod imzalama · özel kurucu sayfaları (kurucu tek
  tık kalır) · telefon / dar ekran düzeni · K-Y9-1 (a)'da Y10'a bırakılanlar · hukuki metinlerin yeniden yazımı, belgelerin
  tam yeniden yazımı, `main`'e birleştirme, yayım (Y10).

Koşu kartlarında alınan kullanıcı kararları: **Y9-1 kapandı (2026-12-24), K-Y9-15 (a)** — K-Y9-15: veritabanının bakım
işi (autovacuum) işlem numarası harcadığı için program, veri değişmeden de kapanışta fazladan bir yedek alabilir; ürün bu
koşuda değişmedi, davranış "bilinen davranış" olarak kayda geçti ve Y9-2 kartı yazılırken seçenekleriyle yeniden sorulur.
Lider kararları K-Y9-16 … K-Y9-23 itirazsız geçti (kart `docs/superpowers/plans/y9-kartlar/y9-1-zamanlamaya-bagli-testler.md`).
Koşu içinde kullanıcı onayıyla bir sapma oldu: yük altında yineleme ölçütü "20 turda düşen 0" yerine "hedef iddialarda
düşüş 0" olarak uygulandı (P1'de hedef dışı iki düşüş görüldü, nedeni kanıtlanmadı; P2'de düşüş yok). Değişen iki test
dosyası: `tests/yedek-yonetici.test.ts` (kendi kümesinde bakım işi kapalı, bekleme gözlenen adıma bağlı) ve
`tests/arka-uc.test.ts` (oturum sonu testi `postmaster.pid` kalkana dek bekler); ürün kodu değişmedi (K-Y9-12).
"YY-6, YG-7" testi ve `tests/kilit-yonetici.test.ts` yük altında ölçüldü, değişmedi (K-Y9-19). `ci` kanıtı ara gönderimde
okunur (K-Y9-4, K-Y9-22). Y9-2'ye girdiler: K-Y9-15'in yeniden sorulması ve ağır yükte istemci aracının yerel bağlantı
zaman aşımı (`PGCONNECT_TIMEOUT`). Masaüstü `vitest` tabanı 108 dosya / 2 162 testtir (yukarıdaki tablodaki 2 161, Y8-10'un
son test eklemesinden önceki sayımdır). Sonraki karar numarası K-Y9-24.

## Paket onayları

Yeni npm paketi YOK. Tek olası dış indirme: electron-builder'ın program dosyasına simge yazarken kullandığı yardımcı
(`rcedit`). Y9-3'ün Evre A'sı bunu ölçer (iniyor mu, nereden, özeti sabitlenebiliyor mu); sonuç ve seçenekler Evre B
başlamadan kullanıcıya getirilir. `npm audit` düzeltmesi (Y9-6) yalnız kilit dosyasındaki geçişli sürüm değişikliğiyse ve
kullanıcı onaylarsa, tek paketli bağımlılık koşusu olarak yapılır.

## Modül yerleşimi (imzalar kartlarda kesinleşir)

```
apps/desktop/kurucu/simge.ico          uygulama, kısayol, kurucu ve kaldırıcı simgesi (Y9-3)
apps/desktop/arac/simge-uret.ts        favicon.svg → simge.ico (Y9-3)
apps/desktop/arac/dosya-listesi.ts     paketlemede program dosyası listesi: ad + boyut + özet (Y9-2)
apps/desktop/src/cekirdek/dayanikli-yazim.ts   kesintiye dayanıklı küçük dosya yazımı ve okuması (Y9-2)
apps/desktop/src/cekirdek/program-dosyalari.ts liste ↔ disk karşılaştırması: saf işlev + okuyucu (Y9-2)
apps/desktop/src/ana/kurallar/pencere-duzeni.ts hatırlanan düzen → açılış sınırları: saf işlev (Y9-4)
apps/desktop/src/ana/kurallar/pencere.ts       simge, arka plan, başlık (Y9-4)
apps/web/acilis.html, apps/web/src/features/masaustu/   ilk kare ve kapı ekranlarının ortak kabuğu (Y9-4)
apps/web/src/lib/brand.ts                      ürün adı (Y9-4; K-Y9-2 (a) ise)
```

**Koşular arası sözleşme** (kart adı değiştirebilir, anlamı değiştiremez):

- `dayanikliYaz(dosya, metin)` → `boolean`; `dayanikliOku(dosya)` → `{ metin, kaynak: 'asil' | 'yedek' } | null`. Yedek
  ayarı (Y9-2) ve pencere düzeni (Y9-4) yalnız bunu kullanır; hata fırlatmaz.
- `programDosyalariniDenetle({ kok, liste, derin })` → `'tamam' | 'bozuk' | 'liste-yok'`; `liste-yok` paketsiz çalıştırmada
  olağandır ve açılışı durdurmaz.
- `pencereDuzeni({ kayit, ekranlar })` → `{ sinirlar | null, buyutulmus }`; Electron ithal etmez.
- Simge yolu tek yerden okunur; paketli programda program dosyasının kendi simgesi, paketsizde `kurucu/simge.ico`.

## Review Focus

Tasarımın andığı ama hiçbir görevin kendiliğinden sınamayacağı, kullanıcıyı en olası yakacak beş durum. Her biri yazılı
olduğu kartın ZORUNLU testidir.

1. **Varsayılan simge bir yerde kalır ya da küçük boyda okunmaz:** görev çubuğu (16 piksel, %150 ölçek), Başlat menüsü,
   "Yüklü uygulamalar" listesi, kaldırıcı, güncelleme kurucusu, ikincil pencere, Sahne penceresi. Beklenen: hepsinde aynı
   simge; güncellemeden sonra kısayol simgesi bozulmaz. → Y9-3 (sanal makine ölçüm listesi)
2. **Hatırlanan pencere görünmez yerde açılır** (projeksiyon çıkarılmış, çözünürlük ya da ölçek değişmiş, ayar dosyası
   bozuk). Beklenen: pencere her zaman bağlı bir ekranın içinde ve en küçük boyutun üstünde açılır; bozuk ayar yok
   sayılır. → Y9-4 (saf işlev tablo testi)
3. **Küçük ekranda en küçük pencere ekrana sığmaz:** 1366 × 768 ekranda %125 ölçekte kullanılabilir alan 640 pikselden
   kısadır. Beklenen: pencere ekrandan taşmaz, alt düğmeler görünür kalır; en küçük boyut çalışma alanına göre daralır.
   Okul bilgisayarının çözünürlüğü ve ölçeği Y9-4 kartında kullanıcıya sorulur. → Y9-4, Y9-5 (`ui:tara` ek boyut)
4. **Dosya denetimi sağlam kurulumu "bozuk" sayar** (güncellemeden sonra liste eski kalmış, dosya virüs taramasında
   kilitli, sürüm atlanmış). Beklenen: program açılır; liste her zaman kurucuyla birlikte gelir; okunamayan dosya bozuk
   sayılmaz. → Y9-2 (birim testleri + sanal makinede bütün güncelleme senaryoları yeşil)
5. **İki kopyalı ayarda eski kopyaya düşülünce yanlış bilgi görünür:** son yedek tarihi geri gider ya da artık olmayan
   klasöre yazılmaya çalışılır. Beklenen: klasör seçimi korunur, kopyanın eskiliği günlüğe düşer, olmayan klasör bugünkü
   uyarıyı verir; sessiz yanlış yazım olmaz. → Y9-2

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi, imzalar ve efor kartta kesinleşir). "VM" = sanal makine adımı (lider koşar).

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y9-1 Zamanlamaya bağlı testler** | `tests/yedek-yonetici.test.ts` YG-3, `tests/arka-uc.test.ts` oturum sonu ve "YY-6, YG-7" (durdurma süresi), `tests/kilit-yonetici.test.ts`: iddiaların gözlenen duruma bağlanması (K-Y9-12). Evre A: düşüşün yerelde yeniden üretilmesi (yük altında yinelemeli koşu) ve nedenin kaynaktan gösterilmesi | P1 yedek testleri (high) · P2 arka uç + kilit testleri (high) | Önce KIRMIZI: yük altında yinelemede düşüş görülür · sonra aynı yinelemede (kartta sayı; en az 20 tur) 0 düşüş · ürün kodunda fark 0 dosya · tam `npx vitest run` yeşil · test sayısı azalmaz |
| **Y9-2 Kesintiye dayanıklılık** | **Evre A (lider onayı olmadan B başlamaz):** K-Y9-11 ölçümü (VM, K-23 düzeneğiyle). **Evre B:** dayanıklı yazım yardımcısı ve yedek ayarının ona geçmesi; program dosyası listesi ve açılış denetimi (K-Y9-10); kurulumdan sonra program dosyalarının diske indirilmesi; hata kutusu metni; kurulum rehberine "program dosyaları bozulmuş" satırı; K-23'ün iki uyarlamasının geri alınması | Evre A: P1 ölçüm (high) · Evre B: P2 yazım + yedek ayarı (high), P3 dosya listesi + açılış denetimi (high), P4 VM betiği + rehber (medium) | Ölçüm: kesintiden sonraki baytlar kayıtlı, neden adıyla yazılı · birim: yarım, sıfır baytlı ve bozuk asıl dosyada sağlam kopya okunur; ikisi de bozuksa boş ayar + günlük · sıfır baytlı arayüz dosyasıyla e2e: hata kutusu yolu, çıkış 4, veri kökü değişmez · VM: K-23 uyarlamasız `sonuc=gecti`, kesintiden sonra yedek klasörü SORULMAZ, program dosyaları özeti aynı · K-14 … K-22 yeşil (Review Focus 4, 5) |
| **Y9-3 Simge ve kurucu görselleri** | **Evre A:** program dosyasına simge yazımının ölçümü (yardımcı iniyor mu; sigortalar ve asar bütünlüğü aynı mı). **Evre B:** `simge-uret.ts` ve `simge.ico`; electron-builder ayarı (program, kısayol, kurucu, kaldırıcı, kurucu ilerleme penceresi); paket ve yayım bekçileri; K-Y9-4 (a) ise ara gönderim ve `deneme-0.9.2` taslağı | Evre A: P1 ölçüm (high) · Evre B: P2 simge aracı + bekçi (medium), P3 paket ayarı + bekçiler (high) | `simge.ico` altı boy içerir; bekçi "depodaki = üretilen" · sigorta okuması yedi değerde aynı · VM K-1: Review Focus 1 listesindeki her yerde simge (ekran görüntüsüyle ölçülür) · güncellemeden sonra kısayol simgesi aynı · kurucu boyutu ± 1 MB · K-Y9-4 (a): hattın kurucusu aynı ölçümlerden geçer |
| **Y9-4 Pencere ve kapı sayfası** | Pencere: simge, arka plan, başlık, düzenin hatırlanması (K-Y9-8), küçük ekran kuralı, ikincil ve Sahne pencereleri. Kapı sayfası: durağan ilk kare (K-Y9-7), 17 ekranın ortak kabuğu (ad, simge, alt başlık, hizalama), ilerleme / kapanış / güncelleme / geri yükleme ekranlarının tutarlılığı. Ad: K-Y9-2 (a) ise ürün adı ve başlık kalıbı | P1 ana süreç pencere kuralları (high) · P2 kapı sayfası ekranları (high, `frontend-design`) · P3 ürün adı + başlık testleri (medium) | Düzen işlevi tablo testi (Review Focus 2, 3) · e2e: kapat-aç sonrası aynı boyut ve konum; bozuk ayarla açılış ortada · ilk kare arayüz paketi engellenmişken de görünür · kapı ekranlarında `ui:tara` sert ölçütleri iki temada · başlıkta "PORTAL" 0 (K-Y9-2 (a)) · token farkı 0 · `kontrast`, `tokens`, `design-guard`, `token-showcase-paritesi` yeşil · VM: ilk kare süresi kayıtlı (hedef ≤ 3 sn) |
| **Y9-5 Erişilebilirlik** | Zil "Tekrar dene" menüsü; başlık atlaması olan 4 rota; `ui:dugme` bulguları (duyuru sekmeleri, üç "bulunamadı", bir etkisiz tıklama); kapı sayfası ve ana ekranlarda klavye turu (odak sırası, görünür odak, Esc); K-Y9-9 ölçümleri; `ui:tara`da başlık atlamasının sert ölçüte çevrilmesi ve küçük ekran boyutunun eklenmesi | P1 kabuk ve zil (medium, `frontend-design`) · P2 başlık düzeni olan sayfalar (medium, `frontend-design`) · P3 tarama araçları (medium) | Önce KIRMIZI: `ui:tara` başlık atlaması 4 · sonra 0 ve sert · zil: "Tekrar dene"den sonra menü açık, sonuç duyurulur (test) · `ui:dugme` not bölümü boş ya da her kalan satır gerekçeli · iki temada `ui:tara` sert ölçütleri · token farkı 0 · görsel tur: değişen her ekran iki temada, gerçek pencerede |
| **Y9-6 Kabul turu ölçütleri ve kapanış** | VM ölçütleri: şifrelemesi kapalı makinede sağlık sayfalarının "kilitli" çizilmesi; kaldırıcının olağan (kopyasız) yolu; "Veriler silinemedi" iletisi; bozuk migration ilk sıradayken eski sürümün doğrudan açılması; `vm-oturum-olcum.ps1` ölçüm dosyası. Metin: gizlilik ekranındaki yedek süresi (KULLANICI onaylar), kapalı kopya ekranındaki ad. `npm audit` ölçümü. Tam tur, kapanış belgeleri | P1 VM senaryoları + `adim-uret.ts` ve testi (high) · P2 metinler (medium) · P3 kapanış belgeleri (medium) | VM `hepsi` geçti (senaryo sayısı kartta; K-23 uyarlamasız) · "kilitli" ölçütü turda · `rehber-etiket-denetle` son satırı `ETIKET_DENETIM bulunmayan=0` · `yerel-anlatim-bekcisi` yeşil · `npm audit` kritik ve yüksek 0 (ürüne giren paketlerde) · tasarım §14 Y9 kapısı: tasarım ve kontrast bekçileri temiz, token farkı 0 |

**Paralellik notu:** Y9-3, Y9-4 ve Y9-5'in dosyaları büyük ölçüde ayrıdır; yine de sıralı koşulur (liderin denetim yükü, tek
sanal makine, pencere testlerinin `apps/web/dist` klasörünü paylaşması). Y9-1 ilk koşudur: sonraki beş koşunun kabulünde
tam `vitest` koşar.

**Y9 kapanışı (lider):** CLAUDE.md tek commit — geçiş bloğuna Y9 satırı, "Bu Projeye Özel" uygulama adı (K-Y9-2 (a) ise),
masaüstü maddesine simge üretimi ve program dosyası listesi komutları, "Hesap/altyapı"daki "`ci`nin ilk denemesi düşebilir"
cümlesinin kaldırılması (Y9-1 kanıtlıysa), kabul turu senaryo sayısı; `teknik-mimari.md` §1 Y9 ✅, §19, §21; yol haritası
§1 / §2 / §6 ve Y10 girdileri; hafıza; kullanıcı onayıyla `dev`'e toplu gönderim ve `ci` koşusunun okunması (beklenen: ilk
denemede yeşil).

## Güvenlik girdileri (ilgili kartın ZORUNLU ölçütü)

1. **Program dosyası denetimi yeni bir güven noktasıdır (→ Y9-2).** Liste kurulum klasöründe durur ve yalnız BOZULMAYI
   yakalar; saldırıya karşı koruma iddia edilmez (asar bütünlüğü sigortası aynen sürer). Listedeki ad diskte yol olarak
   kullanılmadan önce kurulum kökünün altında mı diye denetlenir; günlüğe dosya adı yazılır, içerik yazılmaz.
2. **Program dosyasını düzenleyen yardımcı (→ Y9-3)** ağdan iniyorsa sabit adres + SHA-256 ile iner; yayım hattında jeton
   görmez. Sigortalar ve asar bütünlüğü düzenlemeden SONRA ölçülür.
3. **Pencere ayar dosyası güvenilmez girdidir (→ Y9-4).** Sayı olmayan, aşırı büyük ya da eksi değerler yok sayılır;
   dosyada yol, okul adı ya da kişisel veri bulunmaz; yedeğe ve tanılama dosyasına girmez.
4. **Durağan ilk kare (→ Y9-4)** içerik güvenlik kuralını gevşetmez: satır içi betik eklenmez; görsel yerel dosyadır.
5. **Ara gönderim (→ Y9-3)** herkese açık depoya gider: gönderimden önce `git log --format=%ae origin/dev..dev` okunur;
   taslak sürüm yayımlanmaz; etiket ve gönderim ayrı ayrı onay ister.

## Silme listesi

Y9'da silinmesi planlanan dosya YOK. Kartlarda çıkarsa (ör. kullanılmayan `apps/web/public/apple-touch-icon.png`) birebir
listelenir ve kart onayıyla silinir. K-Y9-4 (a) taslak sürümü ve `deneme-0.9.2` etiketi Y9-6'da kullanıcı onayıyla kaldırılır
ya da kapanış taslağına dönüşür.

## 🔒 Kullanıcı adımları ve bildirimler

1. **Plan onayı:** K-Y9-1 … K-Y9-4 seçimleri.
2. **Y9-3 kartı:** simgenin dört boydaki görüntüsünün onayı; K-Y9-4 (a) ise ara gönderim ve etiket onayları.
3. **Y9-2 ve Y9-6 kartları:** hata kutusu metni ve gizlilik ekranındaki yedek süresi metninin onayı.
4. **Y9-4 kartı:** okul bilgisayarının ekran çözünürlüğü ve ölçek ayarı (Ayarlar → Sistem → Ekran; iki sayı yeter).
5. **Sanal makine koşuları** (Y9-2, Y9-3, Y9-4, Y9-6) öncesi haber verilir; tam tur 130 dakikadan uzun sürer.
6. **Bekleyen eski adım — BitLocker:** okul bilgisayarında Y10 pilotundan, ev bilgisayarında gerçek verinin ilk
   açılışından önce açılmış olmalıdır (K-YW-48, K-YW-51). Y9'u engellemez.

## Y10'a ve sonrasına bırakılanlar

Y10: okul bilgisayarında kurulum ve pilot, gerçek salonda tören denemesi, gerçek Google Drive klasörüyle yedek, hukuki
metinler, belgelerin tam yeniden yazımı (`teknik-mimari.md` §8.7 dahil), `main`'e birleştirme ve 1.0.0, dağıtım deposu
tanıtımındaki "deneme sürümü" cümlesi. K-Y9-1 (a) ise Y10 planında yeniden sorulur: işlem kaydının kapsamı, 24 saati geçen
kura taslağı, İngilizce kod sayfalı Windows (risk kaydı). Teslimden sonra: kod imzalama, electron-builder 27, özel pencere
çubuğu (K-Y9-3 (a) ise), aralık dışı paket yükseltmeleri.
