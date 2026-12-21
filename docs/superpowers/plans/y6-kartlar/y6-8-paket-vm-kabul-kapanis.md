# Y6-8 — Paket, sanal makine kabul turu, kapanış

**DURUM: ONAYLANDI 2026-12-11 — koşu başladı (Evre A: P1 ∥ P2)**

> **Onay notu (2026-12-11):** kullanıcı kartı "Onayla, başla" sözüyle onayladı. K-Y6-24 **(a)** (erişilebilirlik
> arayüzüyle sürülür; paketli üründe hata ayıklama kapısı kapatılır) ve K-Y6-25 **(a)** (konsol hataları yerel
> günlüğe metinsiz yazılır) bağlandı.

**Aşama planı:** `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-8 satırı, "Y6 kapanışı (lider)"
paragrafı, K-Y6-10, K-Y6-11, K-Y6-13).
**Tasarım:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (§9, §14 Y6 kapısı).
**Deneme raporu:** `spike/yerel-windows/` (README, `olcum/`, `arac/paket-hazirla.mjs`, `arac/vm/`).

**Hedef:** İLK ADIM ilk kez kurulabilir bir program olur. Bir kurucu dosyası üretilir; temiz bir Windows 11 sanal
makinesinde Türkçe adlı kullanıcı onu yönetici izni istenmeden kurar, ilk açılışı (parola + ilk kurulum sihirbazı)
tamamlar, ekranları gezer, kapatır, yeniden açar. Bu tur kayda geçer ve Y6 aşaması kapanır.

**Yaklaşım:**

1. **Paket = ürün ikilileri + arayüz + veritabanı dosyaları, tek kurucuda.** `paket-hazirla` aracı kaynakları
   `yollar.ts`teki paketli yerleşim sözleşmesine göre tek klasörde toplar (PostgreSQL kırpılır, Visual C++ çalışma
   zamanı DLL'leri yanına konur); `electron-builder` bu klasörü kurucuya gömer. Kurucu kullanıcı başınadır (yönetici
   izni istemez) ve Y6'da asgaridir: son hâli, güncelleme ve imza Y8'in işidir (K-Y6-11).
2. **Paketli program yalnız sanal makinede çalışır.** Geliştirme bilgisayarında kurucu ve paketli `IlkAdim.exe` hiç
   çalıştırılmaz; `C:\ProgramData\IlkAdim` hiç oluşmaz.
3. **Sanal makinede arayüz, üründe test kapısı açmadan sürülür.** Sürücü Windows'un erişilebilirlik arayüzünü (UI
   Automation: ekran okuyucuların kullandığı, penceredeki alan ve düğmeleri adıyla bulan Windows hizmeti) kullanır.
   Sürücü önce geliştirme bilgisayarında, paketlenmemiş uygulamaya karşı Playwright'ın gördüğüyle karşılaştırılarak
   doğrulanır; sanal makine turu ondan sonra koşar.
4. **Sanal makine turu liderin adımıdır.** Koşucu her koşunun sonunda makineyi kapatıp `temiz` kontrol noktasına
   döndürür (T9); koşu Claude oturumundan bağımsız süreçte başlar ve kendi zaman sınırını taşır.
5. **Belgeler en sonda yazılır** (kod kabul edildikten sonra), ardından Y6 kapanış kayıtları ve kullanıcı onayıyla
   `dev` dalına toplu push.

---

## Kanıt (lider ölçtü, 2026-12-11, HEAD `fb25f5ae`)

| Olgu | Değer | Nasıl ölçüldü |
|---|---|---|
| Paketli yerleşim sözleşmesi | `kaynakKoku = process.resourcesPath`; altında `postgresql`, `postgrest\postgrest.exe`, `taklit`, `goc`, `web`; veri kökü `<ProgramData>\IlkAdim`; paketli kipte `ILKADIM_VERI` yok sayılır; portlar 54480 / 54481 / 54482 | `src/cekirdek/yollar.ts` okundu |
| Bugünkü paket ayarı | `electron-builder.yml`: `win.target: dir`, `files: dist/**, package.json`, `asar: true`, yedi sigorta; ek kaynak ve kurucu YOK | dosya okundu |
| Paketli program | bugüne dek HİÇ çalıştırılmadı (Y6-3 G7): asar bütünlüğü, sunucu programlarının asar'dan yüklenmesi, `app://`in `resources\web`den okuması, veri kökü izinleri, disk okuması, oturum kapanışı ilk kez bu turda görülecek | önceki kartların devirleri |
| Kaynak boyutları | `.bin/postgresql` 128 MB (kırpılmamış: `include`, `lib` dahil) · `.bin/postgrest` 117 MB · `apps/web/dist` 6 MB · `apps/desktop/dist` ≈ 1 MB | `du` |
| Deneme kırpma ölçümü | PostgreSQL 124,5 MB / 2 805 dosyadan 57,9 MB kırpılabilir; PostgREST için "asgari" = `postgrest.exe` + 3 DLL; deneme paket kaynağı toplam 149,7 MB | `spike/yerel-windows/olcum/d4-kirpma.json`, `d5-paket.json` |
| Visual C++ DLL kaynağı | bu bilgisayarda VAR: `C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Redist\MSVC\14.51.36231\x64\Microsoft.VC145.CRT` | `ls` |
| pg_cron uzantı dosyaları | göç koşucusu `taklit\02-pg_cron` altındaki iki dosyayı `<pgKoku>\share\extension`a kopyalar; kurulu üründe bu klasöre yazılamayabilir → dosyalar pakete ÖNCEDEN konur ("içerik aynıysa dokunmaz" dalı) | Y6-2 devri |
| Kurucu önbelleği | `%LOCALAPPDATA%\electron-builder\Cache` içinde `nsis-3.0.4.1`, `nsis-resources-3.4.1`, `7zip` var (denemeden); `electron-builder` 26.18.1'in aynı sürümleri isteyip istemediği ölçülmedi — istemezse derleme GitHub'dan kendi ikililerini indirir | `ls` |
| Deneme kurucusu | NSIS (Windows kurucu üreticisi), kullanıcı başına, tek tık; klasör `%LOCALAPPDATA%\Programs\<package.json adı>`; kurulum 31,1 sn, UAC istemi 0, ilk açılış 50,4 sn, ikinci açılış 1,8 sn, bellek ≈ 630 MB | deneme raporu S6 |
| Sanal makine | `IlkAdimDeneme`: kapalı, tek kontrol noktası `temiz`, 8 GB bellek; tek hesap "Çağlar Şimşek" (yönetici, otomatik oturum); araçlar bu oturumdan çalışıyor | `vm-durum.ps1` → `VM_DURUM … durum=Off kontrolNoktalari=temiz` |
| Deneme sanal makine araçları | `spike/yerel-windows/arac/vm/`: 13 betik, 6 757 satır; hesap parolası dosyası `spike/yerel-windows/veri/vm/.parola-vm` (git dışı) | `wc -l`, `ls` |
| Deneme dersleri | T8: PowerShell Direct oturumu (ana makineden misafire uzak komut) pencereyi GÖRMEZ — arayüz işleri misafirin etkileşimli oturumunda, zamanlanmış görevle koşar · T9: koşucu Claude oturumuyla ölünce sanal makine 7,7 saat açık kaldı · Windows oturumu kapanırken uygulamanın kapanışı (DK-9) denemede ölçülmedi | deneme raporu |
| Erişilebilirlik arayüzü | paketlenmemiş uygulamanın kapı sayfasında 2 alan ("Parola", "Parola (tekrar)"), 4 düğme, başlık ve metinler adlarıyla görünüyor; alana klavye odağı OLMADAN yazılabiliyor (değer deseni, `ValuePattern.SetValue`) ve sayfadaki değer birebir eşit; düğmede çağırma deseni (`InvokePattern`) var | `scratchpad\izle\uia-sonda*.ps1` + Playwright karşılaştırması: `SAYFADA_DEGER_ESIT=true` |
| Pencere süreci | test yardımcısının süreç numarası bir `cmd` kabuğudur; pencere onun çocuğu olan `electron.exe`dedir (paketli üründe `IlkAdim.exe`) | aynı sonda |
| Uzaktan hata ayıklama | paketlenmemiş uygulama `--remote-debugging-port=9333` ile açılınca Chromium hata ayıklama kapısı AÇILIYOR (`/json/version` yanıt verdi). `enableNodeCliInspectArguments` sigortası yalnız Node'un `--inspect` ailesini kapatır; bu anahtarı kapatmaz (paketli kipte ölçülmedi) | duman koşusu + `curl` |
| Konsol hatası | paketlenmemiş ekran turu konsol hatalarını Playwright'tan okuyor (`tur.ts`); ana süreç `console-message` olayını günlüğe YAZMIYOR — paketli turda konsol hatası bugün ölçülemez | `grep` `src` |
| Ekran turu listesi | 29 ayrık adres (21 menü öğesi + 8 ayar sayfası; Yardım Merkezi menüdedir) | `tests/e2e/yardimci/tur.ts` `TUR_ADRESLERI` |
| Açılış süresi kaydı | günlükte `arka-uc-hazir` satırı `sureMs` taşıyor | `src/cekirdek/arka-uc.ts` |
| Belgelerde bayat yerler | `teknik-mimari.md`: §1 Y6 satırı ⬜ · §2, §3, §8 web dönemini anlatıyor · "Tanılama paketi … Y6'da" (doğrusu Y7) · "Ekranlara bağlanması Y6'nın işidir" (Y6-7'de bağlandı) · `README.md` Durum paragrafı Y5'te kalmış · `apps/desktop/README.md` Y6-1 iskeleti | dosyalar okundu |
| Deneme klasörü | `spike/yerel-windows`: git'te 100 dosya; diskte 3,5 GB (çoğu git dışı ikili ve ölçüm) | `git ls-files`, `du` |

---

## Kullanıcı kararları (onayda bağlanır; her birinde ilk seçenek öneridir)

### K-Y6-24 — Sanal makinede arayüz nasıl sürülür; hata ayıklama kapısı ne olur

- **(a) Erişilebilirlik arayüzüyle sürülür; paketli üründe hata ayıklama kapısı kapatılır (öneri).** Paketli program
  `--remote-debugging-` ile başlayan bir komut satırı anahtarıyla başlatılırsa pencere açmadan, arka ucu başlatmadan
  çıkar. Üründe hiçbir test kapısı kalmaz; yazılan sürücü Y8'deki her yayım turunda da kullanılır (K-YW-52).
- (b) Kapı Y6'da açık kalır, tur mevcut Playwright testleriyle koşar; kapı Y8'de kapanır ve sürücü o zaman yazılır.
  Daha az iş, ama Y6'da doğrulanan program Y8'de yayımlanacak programla aynı olmaz.

### K-Y6-25 — Arayüz konsol hataları yerel günlüğe yazılsın mı

- **(a) Evet, metinsiz (öneri).** Ana süreç pencerenin hata düzeyindeki konsol iletilerini `konsol-hata` olayıyla
  yerel günlüğe yazar: yalnız kaynak dosyanın adı ve satırı; ileti METNİ yazılmaz (kişisel veri sızmasın). Paketli
  ekran turu "konsol hatası 0"ı bu satırlardan ölçer; Y7'deki tanılama paketi de bundan beslenir.
- (b) Hayır. Paketli turda konsol hatası ölçülmez; yalnız paketlenmemiş tur ölçer (bugünkü durum).

---

## Lider kararları

- **G1 — Kurucu asgaridir:** NSIS, kullanıcı başına (`perMachine: false`), tek tık, Türkçe, kurulum bitince program
  kendiliğinden AÇILMAZ, kaldırırken veri SİLİNMEZ, masaüstü kısayolu yok, Başlat menüsü kısayolu var. Ürün adı
  `IlkAdim`, sürüm `0.0.1` (değişmez), dosya `IlkAdim-Kurulum-0.0.1.exe`. Simge, imza, güncelleme adresi, lisans
  ekranı YOK (Y8 / Y9).
- **G2 — Kurulum klasörünün son bileşeni `IlkAdim`dir** (ASCII; `@` ya da `/` içermez). Paket adı
  `@anaokulu/desktop` olduğu için `electron-builder`in seçeceği ad ölçülür; `IlkAdim` değilse P1 ayar dosyasında
  düzeltir ve nasıl düzelttiğini raporlar. Düzeltme `app.getPath('userData')` klasörünün adını değiştiriyorsa bunu da
  raporlar (paketlenmemiş testlerin kullandığı ad değişmemelidir).
- **G3 — Tek ayar dosyası:** `electron-builder.yml`de hedef `nsis` olur; yalnız klasör çıktısı gerektiğinde
  (sigorta okuması) komut satırına `--dir` verilir. İkinci bir ayar dosyası açılmaz.
- **G4 — Paket kaynağı `apps/desktop/.bin/kaynak/` klasöründe toplanır** (git dışı). Her koşuda baştan üretilir.
  İçerik: `postgresql` (kırpılmış + üç VC++ DLL'i `bin` içinde + pg_cron'un iki uzantı dosyası `share\extension`
  içinde) · `postgrest` (`postgrest.exe` + içe aktardığı DLL'ler + `vcruntime140.dll`) · `taklit` · `goc`
  (`supabase/migrations`in kopyası) · `web` (`apps/web/dist`in kopyası; `acilis.html` dahil). pgTAP dosyaları,
  `supabase/tests`, `supabase/seed.sql` ve `_headers` / `_redirects` pakete GİRMEZ.
- **G5 — Kırpma kuralları denemeden taşınır** (`spike/yerel-windows/arac/kirpma-olc.mjs` ve `paket-hazirla.mjs`):
  korunan gruplar çekirdek ikililer, kullanılan uzantılar, `share`, lisans dosyaları. Klasör bazlı PE içe aktarma
  taraması (her `.exe` / `.dll`in istediği DLL ya aynı klasörde ya Windows'un kendisinde) da taşınır: eksik DLL'i
  sanal makineye gitmeden yakalar.
- **G6 — İşçiler `electron-builder`i yalnız P1'de koşar;** ürettiği `IlkAdim.exe` ve kurucu hiçbir oturumda
  ÇALIŞTIRILMAZ. `apps/web` derlemesi (`npm run build`) lider tarafından, P1 başlamadan koşulur; P1 `apps/web/dist`i
  hazır bulur ve yeniden derlemez.
- **G7 — Sürücü klavye odağına dayanmaz:** alanlara değer deseniyle yazar, düğme ve bağlantıları çağırma deseniyle
  tetikler; `SendKeys` ve fare tıklaması KULLANILMAZ (geliştirme bilgisayarında kullanıcının yazdığı pencereye tuş
  gitmesin; sanal makinede ön plan yarışı olmasın). Bir öğe bu desenleri sunmuyorsa işçi durur ve sorar.
- **G8 — Arayüz metinleri tek kaynaktan gelir:** sanal makineye giden adım listesi ana makinede bir Node aracıyla,
  uygulamanın kendi metin sabitlerinden (`MASAUSTU_METIN`, web `messages` dosyaları, `nav-items.ts`,
  `ayar-rotalari.ts`) üretilir. Yeni `.ps1` dosyaları yalnız ASCII karakter içerir; Türkçe ad taşımaz.
- **G9 — Sanal makine araçlarının yalnız turun gerektirdikleri taşınır:** `vm-ortak.ps1`, `vm-durum.ps1`,
  `vm-geri-al.ps1` ve `misafir-senaryo.ps1`in kullanılan alt komutları. Sanal makineyi sıfırdan KURAN araçlar
  (`vm-kur.ps1`, `iso-yaz.ps1`, `autounattend.sablon.xml`, `vm-sil.ps1`, `misafir-taban.ps1`) ve denemeye özel olanlar
  (`vm-senaryo.ps1`, `vm-disk-sifreleme.ps1`, `misafir-gozcu.ps1`, `misafir-guncelleme-sunucusu.ps1`,
  `disk-sifreleme-sonda.ps1`) taşınmaz; dökümde listelenir (git geçmişinde durur, Y8'de gerekirse taşınır).
- **G10 — Sanal makine çalışma dizini `apps/desktop/.bin/vm/`dir** (git dışı): hesap parolası dosyası, koşu
  günlükleri, ekran kareleri, sonuç dosyaları burada durur. Parola dosyasını lider taşır (içeriği hiçbir çıktıya
  yazılmaz). Test için üretilen uygulama parolası ve kurtarma anahtarı her koşuda rastgeledir, hiçbir çıktıya,
  günlüğe, sonuç dosyasına yazılmaz; ana makinedeki adım dosyası koşu sonunda silinir.
- **G11 — Standart (yönetici olmayan) hesap senaryosu turdadır** (K-8): okul bilgisayarındaki hesabın türü
  bilinmiyor; yönetici olmayan kullanıcı yükseltme isteyen bir adımda hiç ilerleyemez. İkinci bir hesabın AYNI
  makinede başka hesabın verisini görüp görmemesi bu kartta ölçülmez (Y8).
- **G12 — Bekçi kapsamı değişmez** (Y6-1 G8'in yeniden değerlendirmesi): abonelik, platform kimliği ve rol kalıntı
  bekçileri masaüstü klasörlerine genişletilmez — sökülen adlar masaüstünde hiç yaşamadı ve arayüz kodu `apps/web`de
  kalıyor. Yeni bekçiler yalnız bu kartın ürettiklerini korur: paket yerleşimi (P1) ve sanal makine betikleri (P2).
- **G13 — Gömülü pgTAP ölçümü ana makinede, lider tarafından** `node arac/pgtap-kos.ts` ile alınır (ürün ikilileri);
  pgTAP dosyaları pakete girmediği için sanal makinede koşmaz. Kırpılmış ikililerin yeterliliğini sanal makinedeki ilk
  açılış kanıtlar (291 migration'ın tamamı orada uygulanır).
- **G14 — Deneme klasörünün dökümünü lider yazar** (bu kartın koşu kaydına): taşınanlar, taşınmayanlar, gerekçe.
  Klasörün silinmesi kapanışta kullanıcıya AYRICA sorulur (K-Y6-13).

---

## Arayüzler (paketlerin birbirinden istediği; önceden sabit)

- **A1 — Paket hazırlama** (P1 üretir; lider ve P2 kullanır): `npm run paket-hazirla` (`node arac/paket-hazirla.ts`)
  `.bin/kaynak/`ı üretir; son satır `PAKET_OK dosya=<n> mb=<n> disBagimlilik=0`, hata durumunda
  `PAKET_HATA <neden>` ve çıkış 1. `npm run paket` (`electron-builder --win`) kurucuyu üretir.
- **A2 — Kurucu çıktısı** (P1 üretir; P2 kullanır): `apps/desktop/.bin/paket/IlkAdim-Kurulum-0.0.1.exe`; sessiz
  kurulum anahtarı `/S`; kurulu program `%LOCALAPPDATA%\Programs\IlkAdim\IlkAdim.exe`; kaldırıcı aynı klasörde
  `Uninstall IlkAdim.exe`. Süreç adları: `IlkAdim.exe`, `postgres.exe`, `postgrest.exe`.
- **A3 — Başlatma kuralı** (P1; K-Y6-24 (a)): `src/ana/kurallar/baslatma.ts`e
  `export function yasakAnahtarVarMi(girdi: { paketli: boolean; argumanlar: readonly string[] }): boolean` —
  paketliyse ve argümanlardan biri `--remote-debugging-` ile başlıyorsa `true`. `giris.ts` bunu en başta sorar;
  `true` ise günlüğe `yasak-anahtar` yazar ve `app.exit(1)` ile çıkar (pencere, arka uç, tek örnek kilidi yok).
- **A4 — Konsol günlüğü** (P1; K-Y6-25 (a)): olay adı `konsol-hata`, alanlar `{ kaynak: string, satir: number }`;
  `kaynak` adresin yalnız dosya adıdır (sorgu ve tam yol yok). Saf yardımcı
  `export function konsolKaydi(girdi: { duzey: string; kaynak: string; satir: number }): { kaynak: string; satir: number } | null`
  (`hata` düzeyi dışındakiler `null`) `src/ana/kurallar/pencere.ts`e eklenir. İleti metni hiçbir yere yazılmaz.
- **A5 — Günlük yeri** (bugünkü sözleşme): `<veri kökü>\gunluk\ilkadim.log`, satır başına bir JSON
  (`{ z, d, o, a }`); P2 `arka-uc-hazir` (`a.sureMs`), `arka-uc-durdu`, `konsol-hata`, `yasak-anahtar` ve
  `render-process-gone` izlerini buradan okur.
- **A6 — Adım listesi** (P2 içi; ana makine üretir, misafir yürütür): UTF-8 JSON dizi; her öğe
  `{ "islem": "bekle" | "yaz" | "bas" | "git" | "yok" | "kapat", "ad": string, "deger"?: string, "tur"?: "baslik" | "alan" | "dugme" | "baglanti" | "metin", "sureSn"?: number }`.
  `yok` = bu adda öğe GÖRÜNMEMELİ · `bas` düğmeyi, onay kutusunu ve seçim öğesini öğenin sunduğu desenle tetikler ·
  `kapat` pencereye kapatma isteği yollar, kapatma onayı çıkarsa `ad` adlı düğmeye basar. Sürücünün son satırı `SURUCU_OK adim=<n>` ya da
  `SURUCU_HATA adim=<sıra> islem=<islem> neden=<kısa>`; `deger` alanı hiçbir çıktıya yazılmaz.
- **A7 — Tur çıktısı** (P2): sürücü her tur adresi için `{ "adres": string, "baslik": string, "hataDurumu": boolean }`
  yazar. Beklenen başlıklar ana makinedeki sürücü testinde Playwright'ın okuduğu `main#icerik h1` metninden üretilir
  ve `apps/desktop/arac/vm/tur-beklenen.json` olarak depoya girer (29 kayıt; kip: disk şifrelemesi kapalı, sihirbazla
  kurulmuş boş okul).
- **A8 — Koşucu** (P2 üretir; lider kullanır): `powershell -File arac\vm\vm-kabul.ps1 -Senaryo <K-1…K-8 | hepsi>`;
  sonuç `apps/desktop/.bin/vm/sonuc/<senaryo>.json`; son satır
  `KABUL senaryo=<ad> sonuc=<gecti|kaldi> sureSn=<n>`; her durumda (hata, zaman aşımı dahil) sanal makine kapatılır
  ve `temiz`e döndürülür, ardından `VM_DURUM … durum=Off kontrolNoktalari=temiz` satırı yazılır.

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA, betikle toplu değişiklik YAPMA. Tek istisna: kartta "taşınır" denen dosyalar `cp`
  ile birebir kopyalanır, sonra Edit ile düzenlenir. Commit, dal değişimi, push, `npm install`, `supabase db reset`
  ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma.
- `apps/desktop` kuralları (Y6-1 kartı G1): TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`,
  kurucu parametre özelliği yok; yeni npm paketi yok (12 paket kilitli). Electron yalnız `node arac/electron-kos.ts`
  ya da test yardımcısıyla ve `ILKADIM_VERI` verilerek açılır.
- **Paketlenmiş `IlkAdim.exe` ve kurucu bu bilgisayarda ASLA çalıştırılmaz** (çift tıklama, `Start-Process`, `/S`
  dahil). `C:\ProgramData` altına hiçbir şey yazılmaz. Gerçek okul verisi hiçbir yerde açılmaz.
- **Sanal makineyi BAŞLATAN, DURDURAN ya da kontrol noktasına döndüren hiçbir komut koşulmaz** (`Start-VM`,
  `Stop-VM`, `Restore-VMSnapshot`, `vm-kabul.ps1`, `vm-geri-al.ps1`): bunlar liderin adımıdır. Yalnız okuma
  (`vm-durum.ps1`) serbesttir.
- `supabase/`, `spike/` ve `apps/web/src` ağaçları yalnız OKUNUR. Migration, pgTAP, sunucu programı ve arayüz
  değişikliği yoktur.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir; raporda kırmızı çıktının özeti yer alır.
- Yoruma, test başlığına ve canlı belgeye satır numarası yazılmaz; simge adı yazılır. Test kimlikleri `K-1`
  biçimindedir (harf, tire, sayı).
- Şifre, anahtar, jeton hiçbir çıktıya, günlüğe, rapora, depo dosyasına yazılmaz; gerekirse yalnız değişkenin ya da
  dosyanın ADI yazılır. `.parola-vm` dosyasının içeriği okunup yazdırılmaz.
- Disk şifrelemesi durumunu değiştiren, bilgisayarı kilitleyen, uyutan ya da yeniden başlatan komut ana makinede
  KOŞULMAZ; yönetici yetkisi istenmez. Uygulamanın kilidini ya da sağlık kilidini atlatan ortam değişkeni, komut
  satırı argümanı ya da gizli köprü YAZILMAZ. Bekçi düşerse kuralı gevşetme; dur ve sor.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe` ve kendi
  başlattığın `powershell.exe` süreçlerinin kalmadığını göster (başka paketin süreçlerini öldürme; süreç numarasıyla
  ayırt et).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş. `tsc`
  başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet`, `--basliklar --ozet` ve `--belgeler --ozet` → `"isaretsiz":0`.
- Rapor: değişen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti · kırmızı görülen
  testler · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Paketleme, kurucu, başlatma sertleştirmesi (Opus 5.5, efor `high`; Evre A)

**İş:** `paket-hazirla` aracını yaz (G4, G5), kurucu ayarını ekle (G1, G2, G3), A3 ve A4'ü ana sürece bağla, paket
yerleşim bekçisini yaz. Bu pakette `electron-builder` koşulabilir (G6); ürettiği program çalıştırılmaz.

**Dosyalar:**

- Yeni: `apps/desktop/arac/paket-hazirla.ts` · `apps/desktop/arac/paket-kurallari.ts` (saf: kırpma kuralı, yerleşim
  tablosu, PE içe aktarma okuyucusu) · `apps/desktop/tests/paket-kurallari.test.ts` ·
  `apps/desktop/tests/paket-yerlesim-bekcisi.test.ts`
- Değişir: `apps/desktop/electron-builder.yml` · `apps/desktop/package.json` (YALNIZ `scripts`: `paket-hazirla`,
  `paket`) · `apps/desktop/src/ana/kurallar/baslatma.ts` · `apps/desktop/src/ana/kurallar/pencere.ts` ·
  `apps/desktop/src/ana/giris.ts` · `apps/desktop/tests/kural-baslatma.test.ts` ·
  `apps/desktop/tests/kural-pencere.test.ts`
- Yalnız okunur: `spike/yerel-windows/arac/paket-hazirla.mjs`, `kirpma-olc.mjs`,
  `spike/yerel-windows/electron-builder.kullanici.yml`, `apps/desktop/src/cekirdek/yollar.ts`,
  `apps/desktop/arac/indir.ts`, `arac/surumler.json`

**Arayüzler:** üretir A1, A2, A3, A4; kullanır A5 (günlük sözleşmesi), `yollariCoz` (paketli dal).

**Kabul:**

| # | Komut (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/paket-kurallari.test.ts` | geçer; şu durumlar testte: `include` ve `lib` altındaki dosya kırpılır · `bin\postgres.exe`, `bin\initdb.exe`, `bin\pg_ctl.exe`, `share\` ve lisans dosyası korunur · PE okuyucu bilinen bir `.exe`den içe aktarma listesini verir · Windows'un kendi DLL'i "dış bağımlılık" sayılmaz, bilinmeyen DLL sayılır |
| 2 | `npm run paket-hazirla` | son satır `PAKET_OK … disBagimlilik=0`; çıkış 0; `.bin/kaynak` altında tam olarak beş klasör: `goc postgresql postgrest taklit web` |
| 3 | `ls .bin/kaynak/postgresql/bin` + `ls .bin/kaynak/postgresql/share/extension \| grep -c pg_cron` | `vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll` var; pg_cron dosya sayısı 2; `.bin/kaynak/postgresql/include` YOK |
| 4 | `ls .bin/kaynak/goc \| wc -l` ve `ls ../../supabase/migrations \| wc -l` | iki sayı eşit; `.bin/kaynak/web/acilis.html` ve `index.html` var; `.bin/kaynak` altında `seed.sql`, `_headers`, `_redirects` ve `tests` YOK |
| 5 | `du -sm .bin/kaynak` | raporlanır; beklenen ≤ 180 MB (deneme 149,7 MB; aşarsa neden yazılır) |
| 6 | `npx vitest run tests/paket-yerlesim-bekcisi.test.ts` | geçer; iddialar: `extraResources` hedef adları `yollariCoz({ paketli: true … })`in beklediği beş adla birebir · `files` yalnız `dist/**` ve `package.json` · `nsis.perMachine: false`, `oneClick: true`, `runAfterFinish: false`, `deleteAppDataOnUninstall: false`, `createDesktopShortcut: false` · `publish` bloğu YOK |
| 7 | `npx vitest run tests/sigorta-bekcisi.test.ts tests/paket-bekcisi.test.ts` | geçer (yedi sigorta ve 12 paket değişmedi) |
| 8 | `npx vitest run tests/kural-baslatma.test.ts tests/kural-pencere.test.ts` | geçer; yeni iddialar: `yasakAnahtarVarMi` paketli + `--remote-debugging-port=9222` → `true`; paketli + `--remote-debugging-pipe` → `true`; paketsiz + aynı argüman → `false`; paketli + `--tohum` → `false` · `konsolKaydi` `hata` düzeyinde `{ kaynak: 'index-abc.js', satir: 12 }` (girdi `app://ilkadim/assets/index-abc.js?v=1`), `uyari` düzeyinde `null` |
| 9 | `npm run derle && npm run paket -- --dir` sonra `ls .bin/paket/win-unpacked/resources` | çıkış 0; `app.asar`, `goc`, `postgresql`, `postgrest`, `taklit`, `web` var; `default_app.asar` YOK |
| 10 | `npx --no-install electron-fuses read --app .bin/paket/win-unpacked/IlkAdim.exe` | yedi sigorta kartın beklediği değerlerde (Y6-3 ile aynı) |
| 11 | `npm run paket` | çıkış 0; `.bin/paket/IlkAdim-Kurulum-0.0.1.exe` var; boyutu raporlanır; derleme ağdan bir şey indirdiyse adı raporlanır |
| 12 | Kurulum klasörü adı (G2) | kurucu betiğindeki tanımdan `IlkAdim` olduğu gösterilir (`DEBUG=electron-builder` çıktısı ya da üretilen betik); `userData` klasör adının paketlenmemiş kipte değişmediği gösterilir |
| 13 | `npm run typecheck && npm run lint && npx vitest run` | 0 hata; tüm masaüstü testleri geçer (bugün 56 dosya / 839 test; yeni dosyalarla artar) |
| 14 | `npm run duman` (geçici `ILKADIM_VERI` ile) | `DUMAN_OK`, çıkış 0 — paketlenmemiş kip bozulmadı |
| 15 | `tasklist \| grep -ic "IlkAdim.exe"` ve `ls /c/ProgramData/IlkAdim` | 0; klasör yok |

**Review Focus maddeleri (bu pakette):** RF-1, RF-2, RF-5.

---

## P2 — Sanal makine araçları, sürücü, senaryolar (Opus 5.5, efor `high`; Evre A)

**İş:** sanal makine araçlarını ürüne taşı (G9, G10), erişilebilirlik sürücüsünü yaz (G7), adım listesi üreticisini
yaz (G8), sekiz senaryoyu koşucuya yaz (A8). Sanal makine bu pakette hiç başlatılmaz; sürücü ana makinede,
paketlenmemiş uygulamaya karşı doğrulanır.

**Dosyalar:**

- Taşınır (`cp`, sonra Edit; UTF-8 BOM korunur): `spike/yerel-windows/arac/vm/vm-ortak.ps1`, `vm-durum.ps1`,
  `vm-geri-al.ps1`, `misafir-senaryo.ps1` → `apps/desktop/arac/vm/` (aynı adlarla). `vm-ortak.ps1`de yollar G10'a
  çevrilir; ölçüm dosyası sabiti ve kullanılmayan yardımcılar kaldırılır.
- Yeni: `apps/desktop/arac/vm/vm-kabul.ps1` (koşucu) · `apps/desktop/arac/vm/misafir-surucu.ps1` (sürücü) ·
  `apps/desktop/arac/vm/adim-uret.ts` (adım listesi üreticisi; saf işlevler + komut satırı girişi) ·
  `apps/desktop/arac/vm/tur-beklenen.json` (A7; sürücü testi üretir) · `apps/desktop/tests/vm-adim-uret.test.ts` ·
  `apps/desktop/tests/vm-betik-bekcisi.test.ts` · `apps/desktop/tests/e2e/surucu.spec.ts`
- Yalnız okunur: `apps/desktop/tests/e2e/yardimci/*`, `apps/desktop/src/**`, `apps/web/src/**`,
  `spike/yerel-windows/arac/vm/*`

**Arayüzler:** kullanır A2, A5; üretir A6, A7, A8.

**Senaryolar** (her biri `temiz`den başlar; her adımın süresi sonuç dosyasına yazılır):

| Kimlik | Akış | Geçme koşulu |
|---|---|---|
| K-1 Kur | kurucu misafire kopyalanır; etkileşimli oturumda sınırlı (yükseltilmemiş) yetkiyle `/S` | çıkış 0 · `consent.exe` (UAC penceresi) hiç görülmedi · `IlkAdim.exe` A2'deki yolda · süre kaydı |
| K-2 İlk açılış | K-1 + program başlatılır; sürücü: parola belirle → kurtarma anahtarı adımı → ilk kurulum sihirbazı → panel | panel başlığı görüldü · günlükte `arka-uc-hazir` · `C:\ProgramData\IlkAdim` var ve yolu ASCII · uygulamanın süreçlerinin dinlediği her yuva `127.0.0.1` · güvenlik duvarı penceresi görülmedi · UAC 0 |
| K-3 Ekran turu | K-2 + 29 adres gezilir (A7) | 29 / 29 başlık `tur-beklenen.json` ile eşit · `hataDurumu` 0 · günlükte `konsol-hata` 0, `render-process-gone` 0 · şerit "disk şifrelemesi kapalı" görünür (sanal makinede şifreleme yok) |
| K-4 Kapat, yeniden aç | K-2 + pencere kapatılır (kapatma onayı çıkarsa yanıtlanır) → süreçler biter → yeniden başlat → kilit ekranı → parola → panel | kapanışta günlükte `arka-uc-durdu`, `postgres.exe` kalmadı · ikinci açılışta sihirbaz GÖRÜNMEZ, kilit ekranı görünür · başlatmadan panele < 15 sn · süreç ağacının belleği < 1,2 GB |
| K-5 Oturum kapanışı ve yeniden başlatma | K-2 + program AÇIKKEN Windows oturumu kapatılır; ardından makine yeniden başlatılır, otomatik oturum açılır, program başlatılır | oturum kapanışında günlükte `session-end` izi ve `arka-uc-durdu`; `postmaster.pid` kalmadı · yeniden başlatmadan sonra açılış kilit ekranına varır, parola kabul edilir, okul adı duruyor · **K-Y6-26 (2026-12-11) ile değişti:** `arka-uc-durdu` ve `postmaster.pid` bilgi ölçümüdür; geçme koşulları koşu kaydındaki "K-Y6-26" maddesindedir |
| K-6 Zorla öldürme | K-2 + `IlkAdim.exe` zorla öldürülür (`taskkill /F`), ardından yeniden başlatılır | açılış kilit ekranına, paroladan sonra panele varır · önceki koşudan kalan `postgres.exe` / `postgrest.exe` yok ya da temizlendi · veri duruyor |
| K-7 Sertleştirme | K-2 + kapat; program `--remote-debugging-port=9333` ile başlatılır; sonra `ILKADIM_DISK_SIFRELEME=acik` ve `ILKADIM_VERI=C:\Users\Public\baska` ortamıyla başlatılır | birincide süreç çıkar, 9333 dinlenmez, günlükte `yasak-anahtar` · ikincide şerit yine görünür (test kapısı yok) ve `C:\Users\Public\baska` oluşmaz |
| K-8 Standart hesap | `temiz` + yönetici olmayan, Türkçe adlı ikinci hesap açılır, otomatik oturum ona çevrilir, yeniden başlatılır; K-1 + program başlatılır, parola sayfası beklenir | kurulum çıkış 0, UAC 0 · parola sayfası başlığı görüldü · `C:\ProgramData\IlkAdim` oluştu |

**Kabul:**

| # | Komut (`apps/desktop` içinde) | Beklenen |
|---|---|---|
| 1 | `npx vitest run tests/vm-adim-uret.test.ts` | geçer; iddialar: tur listesi 29 kayıt ve adresleri `TUR_ADRESLERI` ile birebir · her kaydın bağlantı adları web metin sabitlerinden gelir (dizgi sabit yazılmamış: test bir metni değiştirilmiş sahte kaynakla çağırır, çıktı değişir) · parola değeri üretilen adım dosyası dışında hiçbir dönüş değerinde yer almaz · `yaz` adımlarının `deger` alanı günlük satırı üreten işlevden geçince maskelenir |
| 2 | `npx vitest run tests/vm-betik-bekcisi.test.ts` | geçer; iddialar: `arac/vm/*.ps1` içinde `SendKeys`, `mouse_event`, `SetCursorPos` yok · yeni iki betikte ASCII dışı karakter yok · taşınan dört betiğin ilk üç baytı `EF BB BF` · `vm-kabul.ps1`de `Restore-VMSnapshot` bir `finally` bloğunun içinde · hiçbir betikte `spike` yolu geçmiyor · `Write-Output` / `Write-Host` satırlarında parola değişkeni geçmiyor |
| 3 | `npx playwright test tests/e2e/surucu.spec.ts` (yardımcının koştuğu komutla) | geçer. Test paketlenmemiş uygulamayı boş kökle ve disk kipi `kapali` ile açar; sürücü adım listesiyle parola → kurtarma anahtarı → sihirbaz → panel akışını YÜRÜTÜR; Playwright her aşamada sayfanın gerçekten oraya vardığını doğrular (yol, başlık). Sonra sürücü 29 adresi gezer; her adreste sürücünün bildirdiği başlık = Playwright'ın okuduğu `main#icerik h1`, yol = beklenen adres. Sonra Playwright sayfaya hata durumu bileşeninin biçiminde bir öğe ekler (`role="alert"` + doğrudan çocuğu tehlike renkli ikon); sürücü `hataDurumu=true` der. Kök silinir |
| 4 | `cat arac/vm/tur-beklenen.json` | 29 kayıt; madde 3'ün ürettiğiyle aynı (test dosyayı yeniden üretip karşılaştırır) |
| 5 | `powershell -NoProfile -File arac\vm\vm-durum.ps1` | `VM_DURUM ad=IlkAdimDeneme durum=Off kontrolNoktalari=temiz …` (taşınan araç çalışıyor; sanal makine başlatılmadı) |
| 6 | `powershell -NoProfile -Command "[System.Management.Automation.Language.Parser]::ParseFile(…)"` altı betik için | sözdizimi hatası 0 (Windows PowerShell 5.1) |
| 7 | `powershell -NoProfile -File arac\vm\vm-kabul.ps1 -Senaryo K-9` | `KABUL_HATA bilinmeyen-senaryo`, çıkış 1; sanal makineye DOKUNULMAZ (ardından madde 5 yine `durum=Off`) |
| 8 | `npm run typecheck && npm run lint` | 0 hata |
| 9 | `tasklist` + madde 5 yeniden | artık `electron.exe`, `postgres.exe`, `postgrest.exe` yok; sanal makine hâlâ `durum=Off` |

**Koşucu kuralları (A8'e ek):** koşu başında sanal makine `Off` ve `temiz` değilse hiçbir şey yapmadan çıkar ·
senaryo başına zaman sınırı 25 dk, `hepsi` için 150 dk; aşılırsa `finally` yolu işler · arayüz işleri misafirin
etkileşimli oturumunda zamanlanmış görevle koşar (T8) · misafire kopyalanan adım dosyası senaryo sonunda silinir ·
her senaryo sonunda günlük dosyası ve bir ekran karesi `.bin/vm/sonuc/` altına alınır (günlükte gizli değer yoktur:
Y6-5 sır taraması) · koşucu ana makinede hiçbir programı yükseltilmiş çalıştırmaz.

**Review Focus maddeleri (bu pakette):** RF-3, RF-4.

---

## P3 — Belgeler (Opus 5.5, efor `medium`; Evre B — P1 ve P2 kabul edildikten sonra)

**İş:** canlı belgeleri masaüstü çekirdeğinin bugünkü hâline getir. Kod değişmez.

**Dosyalar:**

- Değişir: `teknik-mimari.md` · `README.md` · `apps/desktop/README.md` ·
  `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (YALNIZ §6 madde 14'e tek not)
- Yalnız okunur: `apps/desktop/**`, Y6 kartları (`docs/superpowers/plans/y6-kartlar/`), aşama planı

**İçerik:**

- `teknik-mimari.md`: (1) yeni bölüm "Masaüstü çekirdeği" — süreç yapısı (ana süreç, pencere, PostgreSQL,
  PostgREST, yerel ağ geçidi, sunucu programı kabuğu), veri kökü ve yerleşim, açılış sırası (kapı sayfası → arka uç →
  ilk kurulum → kilit), uygulama kilidi ve kurtarma anahtarı, disk şifrelemesi denetimi ve sağlık kilidi (iki
  katman), köprü listesi, yerel günlük olayları, sigortalar, paket ve kurucu, sanal makine kabul turu; her başlık
  ilgili dosya ve simge adlarıyla. (2) §2, §3 ve §8'in başına, masaüstünde neyin değiştiğini söyleyen ve yeni bölüme
  yönlendiren kısa notlar (bölümlerin kendisi Y10'da yeniden yazılır; silinmez). (3) "Tanılama paketi … Y6'da"
  cümlesi Y7 olur. (4) "Ekranlara bağlanması Y6'nın işidir" cümlesi "Y6-7'de bağlandı (2026-12-11)" olur. (5) §1
  tablosu ve §19 Karar Kaydı'na DOKUNULMAZ (lider kapanışta yazar).
- `README.md`: Durum paragrafı Y6'ya gelir; "Yerel kurulum" yerine geçen kısa "Masaüstü uygulamasını geliştirme
  bilgisayarında çalıştırma" notu (komutlar: `npm run indir`, `npm run derle`, `node arac/electron-kos.ts`,
  `ILKADIM_VERI` kuralı). Kurucunun son kullanıcıya dağıtımı anlatılmaz (Y8).
- `apps/desktop/README.md`: klasör yapısı, betikler (`typecheck`, `derle`, `test`, `e2e`, `duman`, `paket-hazirla`,
  `paket`), araçlar, test katmanları, sanal makine araçlarının kullanımı (yalnız lider koşar), iki kalıcı kural
  (`ILKADIM_VERI` zorunlu; `ELECTRON_RUN_AS_NODE` tuzağı ve `electron-kos.ts`).
- Tasarım belgesi §6 madde 14: K-Y6-17 sapması tek cümlelik notla, tarihiyle.

**Kabul:**

| # | Komut (depo kökünde) | Beklenen |
|---|---|---|
| 1 | `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` | `"isaretsiz":0` |
| 2 | `grep -c "Tanılama paketi.*Y6'da" teknik-mimari.md` ve `grep -c "Ekranlara bağlanması Y6'nın" teknik-mimari.md` | 0 ve 0 |
| 3 | `grep -n "Masaüstü çekirdeği" teknik-mimari.md` | yeni bölüm başlığı + §2, §3, §8 notlarındaki yönlendirmeler |
| 4 | Yeni bölümde anılan her dosya yolu ve simge adı | var: işçi her biri için `ls` / `grep` çıktısını raporlar (olmayan ad 0) |
| 5 | `git diff --stat -- teknik-mimari.md` | §1 tablosu ve §19 değişmedi (`git diff` bu iki bölümde boş) |
| 6 | `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` | geçer |
| 7 | `git diff --name-only` | yalnız dört belge (P1 / P2 dosyaları hariç) |

**Review Focus maddeleri (bu pakette):** yok (belge paketi).

---

## Review Focus (en olası beş hata; her birinin testi sahibi pakette)

1. **RF-1 — Eksik DLL ya da eksik uzantı dosyası:** kırpma bir gerekli dosyayı atar, program temiz makinede açılmaz.
   Beklenen: `paket-hazirla` `disBagimlilik=0` vermeden başarı yazmaz; korunan dosyalar testte adıyla durur (P1
   kabul 1, 2, 3); son söz sanal makinede K-2.
2. **RF-2 — Yerleşim kayması:** `extraResources` hedef adı `yollar.ts`in beklediğinden farklı olur ("web" yerine
   "dist" gibi), paketli program boş pencere açar. Beklenen: bekçi adları `yollariCoz` çıktısından türetir, elle
   yazılmış liste tutmaz (P1 kabul 6).
3. **RF-3 — Koşucu sanal makineyi açık bırakır:** hata, zaman aşımı ya da koşucunun kesilmesi. Beklenen: `temiz`e
   dönüş `finally` içindedir ve bekçi bunu denetler (P2 kabul 2); koşu sonunda `VM_DURUM … durum=Off` satırı; lider
   her koşudan sonra ayrıca `vm-durum.ps1` koşar.
4. **RF-4 — Sürücü sahte yeşil verir:** öğeyi bulamadığı halde adımı geçmiş sayar ya da başlığı yanlış pencereden
   okur. Beklenen: sürücünün her bildirdiği Playwright'ın gördüğüyle karşılaştırılır; eklenen hata durumu öğesi
   yakalanır (P2 kabul 3); bulunamayan öğe `SURUCU_HATA`dır, süre dolunca beklemez.
5. **RF-5 — Sertleştirme paketlenmemiş kipi bozar:** hata ayıklama anahtarı kuralı testlerin kullandığı Playwright
   başlatmasını da keser. Beklenen: kural yalnız `paketli: true` iken çalışır (P1 kabul 8); tam masaüstü e2e lider
   kapısında 83 + yeni testlerle yeşil.

---

## Lider adımları

1. **Hazırlık (Evre A öncesi):** `apps/web` içinde `npm run build`; `.bin/vm/` klasörünü aç ve hesap parolası
   dosyasını oraya kopyala (içerik yazdırılmaz). `get_session` ile model ve efor denetimi.
2. **Evre A:** P1 ∥ P2 oturumları (`high`). Rapor gelince: `git diff` okuma, sahiplik ölçümü, her kabul satırının
   yeniden koşulması; sürücü testini lider de koşar.
3. **Evre B:** P3 oturumu (`medium`) açılır; aynı sırada sanal makine turu başlar.
4. **Sanal makine turu:** her koşudan ÖNCE kullanıcıya haber verilir (Hyper-V'yi meşgul eder; toplam tahmin 1 – 2
   saat, senaryo başına 5 – 20 dk). Koşu ayrı süreçte başlar (`Start-Process powershell … -RedirectStandardOutput`),
   çıktısı `.bin/vm/` altına yazılır. Sıra: K-1 → K-2 tek tek (ilk kez çalışan paketli program; kusur çıkarsa
   kanıtıyla P1 ya da P2'ye geri gönderilir) → `hepsi`. Her koşudan sonra `vm-durum.ps1` → `durum=Off
   kontrolNoktalari=temiz`. Ekran kareleri lider tarafından gözle incelenir.
5. **Kapanış kapıları:** masaüstü `typecheck`, `lint`, tam `vitest`, tam `e2e`, duman, sigorta okuması · gömülü pgTAP
   (`node arac/pgtap-kos.ts --beklenen-dosya … --beklenen-iddia …`; sayılar `supabase/tests`ten ölçülür) · web
   `tsc`, `lint`, tam `vitest`, `build`, `check:bundle`, `check:headers` · yerel yığın `db reset`, `test db`, tam web
   e2e · satır atıf aracı üç modda 0 · sahiplik (`git diff --name-only`) · artık süreç ve `C:\ProgramData\IlkAdim`
   yokluğu · `graphify update .`.
6. **Kayıtlar:** bu kartın koşu kaydı (ölçümler, deneme dökümü G14) · aşama planı "Y6-8'de ölçülenler" ve koşu
   satırı ✅.
7. **Y6 kapanışı:** `CLAUDE.md` (GEÇİŞ bloğu Y6 satırı; npm işlerinin koştuğu yerler `apps/web` + `apps/desktop`;
   işçi brief'indeki tip denetimi ve test komutları; `ILKADIM_VERI` ve `ELECTRON_RUN_AS_NODE` kuralları; paketli
   programın geliştirme bilgisayarında çalıştırılmaması) · `teknik-mimari.md` §1 Y6 ✅ + §19 satırı · yol haritası
   §1 / §2 / §6 ve Y7 planı girdileri · hafıza.
8. **Onaylar (ayrı ayrı sorulur):** commit · `dev` dalına toplu push (Y6-0 … Y6-8) · deneme klasörünün silinmesi
   (K-Y6-13).

**Kabul kapısı (tasarım §14 Y6; hepsi sanal makine turundan ya da lider kapılarından ölçülür):**

| Ölçüt | Kaynak |
|---|---|
| Temiz sanal makinede kur → aç → kapat (Windows oturum kapanışı dahil) | K-1, K-2, K-4, K-5 |
| Türkçe kullanıcı adında kullanıcı başına kurulum + ilk açılış, UAC istemi 0 | K-1, K-2 (ve K-8) |
| Ekran turu paketli programda: 29 adres, başlık görünür, hata durumu yok, konsol hatası yok (K-Y6-10) | K-3 |
| Gömülü pgTAP ≥ %95 | lider adımı 5 (G13) |
| Dinleme yalnız `127.0.0.1`; güvenlik duvarı istemi yok | K-2 |
| Veri kökü ASCII | K-2 |
| İkinci açılış < 15 sn, bellek < 1,2 GB | K-4 |
| Süreç öldürme sonrası kurtarma | K-6 |

Bir ölçüt tutmazsa lider durur, kanıtı kullanıcıya getirir; ölçüt gevşetilmez.

---

## Açık kalanlar (koşuda ölçülecek varsayımlar)

- Erişilebilirlik arayüzü misafirin zamanlanmış görev oturumunda da çalışır (ana makinede etkileşimli oturumda
  ölçüldü; misafirde ilk kez K-2'de görülecek). Tutmazsa lider durur: yedek yol (Hyper-V klavye girişi + ekran
  karesi) ayrı onay ister.
- `electron-builder` 26.18.1 önbellekteki NSIS sürümünü kabul eder; etmezse kendi ikililerini indirir (P1 raporlar).
- Bağlantı ve düğmeler çağırma desenini sunar; ayar sayfalarının alt gezinmesi bağlantı olarak görünür; ilk kurulum
  sihirbazındaki seçim kutuları ve onay kutuları erişilebilirlik desenleriyle sürülebilir; değer deseniyle yazılan
  metni arayüz (React) gerçekten kabul eder — yalnız parola alanında ve yalnız alan değeri düzeyinde ölçüldü (P2
  sürücü testinde uçtan uca ölçer; tutmayan öğede durur ve sorar, G7).
- Paketli programda `session-end` olayı Windows oturumu kapanırken yetişir (DK-9; hiç ölçülmedi).
- Yönetici olmayan kullanıcı `C:\ProgramData\IlkAdim` klasörünü oluşturabilir (Windows varsayılanı; K-8).

## Bu kartta YAPILMAYANLAR

Güncelleme (`electron-updater`), kod imzası, kurucunun son hâli, lisans ekranı, VC++ lisans notu, CI'nin masaüstüne
taşınması, sanal makinenin yeniden kurulması (Y8) · simge ve açılış görseli (Y9) · yedek / geri yükleme, dosya
saklama, zamanlayıcı, kura, giriş ekranı sökümü, tanılama paketi, `document-pdf`in kilitliyken 4xx dönmesi (Y7) ·
ikinci Windows hesabının aynı makinedeki veriye erişimi, Windows Home "Cihaz şifrelemesi", `C:` dışı sürücü, kısıtlı
dil kipi (AppLocker / WDAC), gerçek Windows kilidi ve uyku (Y8 kabul turu) · `teknik-mimari.md` §2, §3, §8'in
yeniden yazımı (Y10) · web bağımlılık koşusu (Y7 sonu).

---

## Koşu kaydı

### Evre A — P1 ∥ P2 (2026-12-11)

Hazırlık: `apps/web` `npm run build` çıkış 0; `.bin/vm/` açıldı, hesap parolası dosyası kopyalandı (içerik
yazdırılmadı). Lider `claude-fable-5-2` / `high`; işçiler `claude-opus-5-5` / `high` (`get_session` ile doğrulandı).

**P1 (kabul edildi, geri gönderim yok).** Lider ölçümü: `typecheck` 0 · `lint` 0 · tam `vitest` 60 dosya / 909 test
(P2 testleri dahil) · `npm run paket-hazirla` → `PAKET_OK dosya=1578 mb=142.5 disBagimlilik=0` · `npm run paket --
--dir` çıkış 0, `resources` = `app.asar` + beş klasör (+ `elevate.exe`), `default_app.asar` yok · sigortalar yedi
değerde Y6-3 ile aynı · `npm run paket` çıkış 0, `IlkAdim-Kurulum-0.0.1.exe` 159 713 221 bayt · kurucu tanımında
`APP_FILENAME=IlkAdim` · asar içinde `dist\ana`, `dist\cekirdek`, `dist\ef`, `dist\mesajlar`, `dist\onyukleme` ve dört
çalışma zamanı paketi · duman `DUMAN_OK` · `C:\ProgramData\IlkAdim` yok, artık süreç yok.

P1 sapmaları (kabul edildi): (1) `yasakAnahtarVarMi` `-` ve `/` önekini ve büyük harfli yazımı da yakalar · (2)
`konsolKaydi` Electron'un düzey adı `error`ı da hata sayar · (3) `electronDist` yerine `electronDownload.cache`
(açılmış klasörden kopyada `default_app.asar` silinmiyordu; bedeli derlemede `SHASUMS256.txt` için tek ağ isteği) ·
(4) kurulum klasörü adı için `extraMetadata.name: IlkAdim` (yoksa klasör `@anaokuludesktop` olurdu) · (5)
`yasak-anahtar` günlüğe yalnız veri kökü zaten varsa yazılır (izinleri hazırlanmamış kök yaratılmaz) · (6) pgTAP
uzantı dosyaları kırpılır (G4).

**Bilinmesi gereken (kullanıcıya bildirildi):** `electron-builder`in NSIS derlemesi ilk geçişte kurucuyla AYNI adı
taşıyan bir ara dosya üretip bu bilgisayarda çalıştırır; bu dosya yalnız kaldırıcıyı yazar ve çıkar, kurulum yapmaz.
Kaçınma yolu yok (aracın kendi adımı). Her `npm run paket` koşusunda yinelenir; `C:\ProgramData\IlkAdim` oluşmadı,
`IlkAdim.exe` süreci görülmedi.

**P2 (kabul edildi, geri gönderim yok).** Lider ölçümü: `tests/e2e/surucu.spec.ts` 1 / 1 (4,7 dk; sürücü ilk açılışı,
29 adreslik turu, hata durumu algısını, kapatmayı ve kilit açmayı yürütüyor, her adım Playwright'ın gördüğüyle
karşılaştırılıyor) · `vm-durum.ps1` → `durum=Off kontrolNoktalari=temiz` · `vm-kabul.ps1 -Senaryo K-9` →
`KABUL_HATA bilinmeyen-senaryo`, çıkış 1 · `vm-kabul.ps1` ve `misafir-surucu.ps1` baştan sona okundu.

P2 sapmaları (kabul edildi): (1) ilk açılış sırası gerçekte sihirbaz → parola → kurtarma anahtarı → panel (kart
tersini yazmıştı) · (2) günlük olay adları `oturum-sonu` ve `beklenmeyen-hata` (kart `session-end` ve
`render-process-gone` demişti) · (3) hata durumu `role="alert"` ile değil yapısal imzayla algılanır (yönetilen UIA
istemcisi ARIA rolünü okuyamıyor): metin türünde, başlık olmayan, metin deseni sunmayan öğe · (4) K-8 hesabı sanal
makine hesabının parolasını kullanır (yeni sır üretilmez) · (5) K-4'teki açılış süresi görev başlatma gecikmesini de
içerir.

Sahiplik: 7 değişen + 15 yeni dosya, hepsi iki paketin listesinde; `supabase/`, `spike/`, `apps/web` değişmedi.

Açık küçük kalem: `resources\elevate.exe` (electron-builder'in yükseltme yardımcısı; kullanıcı başına kurulumda
kullanılmaz) — `nsis.packElevateHelper: false` ile çıkarılabilir; sanal makine turundan çıkacak düzeltmelerle
birlikte P1'e gönderilecek ya da Y8'e devredilecek.

### Evre B — P3 belgeler (2026-12-11)

İşçi `claude-opus-5-5` / `medium` (`get_session` ile doğrulandı). **Kabul edildi, geri gönderim yok.** Lider ölçümü:
`teknik-mimari.md`ye dosya sonuna §21 "Masaüstü çekirdeği" (21.1 – 21.10; mevcut bölüm numaraları değişmedi) + §2, §3,
§8 başına "Masaüstü notu" · `README.md` Durum paragrafı, depo yapısı satırı ve geliştirme notu (CRLF korundu, 341 /
341) · yeni `apps/desktop/README.md` (143 satır) · tasarım belgesi §6 madde 14'e tek tarihli not. §21 ve README'lerde
anılan 150 dosya yolu ve 98 simge adı koda karşı ölçüldü: olmayan 0 (bulunamayan iki ad çalışma anında oluşan
`kilit.json` ve `ilkadim-kurulum.json`). Sayısal iddialardan örnek denetim: portlar, çıkış kodları, izleyici
aralıkları, boşta seçenekleri kodla aynı. Satır atıf üç modda 0; iki bayat cümle 0; §1 tablosu ve §19 değişmedi.

P3 sapmaları (kabul edildi): "Tanılama paketi" satırındaki ikinci `Y6'da` ifadesi koda göre düzeltildi (`console.error`
çağrıları Y6-4'te `ef-cikti` olayına bağlandı) · `README.md` depo yapısı tablosuna `apps/desktop` satırı.

P3'ün kapsam dışı bulguları (devir): `README.en.md` Status paragrafı hâlâ "sırada Y6" diyor · `docs/README.md` belge
haritasında `apps/desktop` yok · `teknik-mimari.md` §0 madde 3 web dönemini anlatıyor (Y10).

### Sanal makine turu

Her koşu ayrı süreçte başlatıldı (`Start-Process`, çıktı `.bin/vm/kosu-<senaryo>.cikti.log`); her koşudan sonra
`VM_DURUM … durum=Off kontrolNoktalari=temiz`.

| Koşu | Sonuç | Ölçümler |
|---|---|---|
| K-1 (tek, 15:47) | geçti, 84 sn | kurulum çıkış kodu 0 · UAC istemi yok · `%LOCALAPPDATA%\Programs\IlkAdim\IlkAdim.exe` var · kurulum 22,3 sn (deneme 31,1 sn) · ekran karesi: temiz masaüstü, pencere ya da istem yok |
| K-2 (tek, 15:49) | geçti, 149 sn | paketli program İLK KEZ çalıştı · sürücü `SURUCU_OK adim=17` (sihirbaz → parola → kurtarma anahtarı → "Genel Durum") · günlük 8 satır, hepsi `bilgi`: `arka-uc-hazir` `kurulum: yeni`, `uygulanan: 291`, `programlar: 16`, `sureMs: 45755` · `C:\ProgramData\IlkAdim` var · dinleyen üç yuva da `127.0.0.1` · güvenlik duvarı kuralı 0 · UAC yok · ekran karesi: panel, üstte disk şifrelemesi şeridi ("Sağlık bilgileri kilitli", "Nasıl açılır?") |
| `hepsi` (1. tur, 15:52) | KALDI, 1 626 sn | K-1, K-2, K-8 geçti · K-3, K-4, K-5, K-6, K-7'de kalan ölçümler (aşağıda) · makine `Off` / `temiz` |

| `hepsi` (2. tur, 16:36) | KALDI, 1 339 sn | K-1, K-2, K-4, K-6, K-7, K-8 geçti · K-4: `acilistan-panele-sn` 12,6 (< 15), `ikinci-acilis-arka-uc-ms` 1 806, bellek 632 MB (< 1 229) · K-5: `kilit-parola-okul-adi` geçti (kurtarma sonrası veri yerinde); `arka-uc-durdu` 0 ve `postmaster.pid` var (B-3, P1'de) · K-3 kaldı (B-4) |

**2. turun bulgusu**

- **B-4 (P2, koşucu):** K-3'te sürücü `git baglanti "Genel Durum"` adımında `bulunamadi`. Misafir ekranı varsayılan
  ayarla 1024x768 (dpi 96); arayüz dar ekran düzenine geçip yan menüyü ☰ düğmesinin arkasına alıyor (ekran karesi
  `K-3.png`). Lider ölçümü: `Set-VMVideo … -ResolutionType Single` 1920x1080 ile misafir 1920x1080 oluyor;
  `Restore-VMSnapshot temiz` ayarı varsayılana geri alıyor. Koşucunun her başlatmadan önce çözünürlüğü vermesi istendi
  (P2 2. geri gönderim); K-5'e `oturum-kapandi` ölçümü de bu geri gönderimde. Ürün dar ekranda çalışıyor (menü ☰ ile
  açılıyor); dar düzenin turu bu kartın kapsamında değil.

| `hepsi` (3. tur, 17:15) | KOŞMADI, 3 sn | sekiz senaryo da makine başlatılmadan durdu: `ekran-cozunurlugu-ayarlanamadi: The property 'Genislik' cannot be found on this object` · makine hiç açılmadı, `Off` / `temiz` |

| `hepsi` (4. tur, 18:19) | KALDI, 1 520 sn | K-1, K-2, K-3, K-4, K-6, K-7, K-8 GEÇTİ · K-2 `ekran-cozunurlugu` 1920x1080 · K-3 `SURUCU_OK adim=32`, tur beklenenle aynı, `hata-durumu` 0, `konsol-hata` 0, `beklenmeyen-hata` 0 · K-4 `acilistan-panele-sn` 12,7, `ikinci-acilis-arka-uc-ms` 1568, `bellek-mb` 654 · K-5 KALDI (aşağıda) · makine `Off` / `temiz` |

**4. turun bulguları**

- **B-6 (P1, ürün — B-3'ün devamı):** oturum sonu işleyicisi çalıştı ama `pg_ctl.exe` başlatılamadı:
  `oturum-sonu {"nedenler":["logoff"]}` → 44 ms sonra `oturum-sonu-durdurma-hatasi {"kod":3221225794,"sureMs":43}`.
  `3221225794` = `0xC0000142` (STATUS_DLL_INIT_FAILED): Windows oturum sonu başladıktan sonra o oturumda yeni süreç
  ilklenemiyor. `arka-uc-durdu` 0, `postmaster.pid` duruyor, sonraki açılış kurtarmayla 8 527 ms. → P1 2. geri
  gönderim: durdurma yeni süreç başlatmadan, ana sürecin içinden (öneri: PostgreSQL'in Windows işaret borusu) ve
  mekanizma ana makinede gerçek kümeyle testle kanıtlanarak. Dosya listesi değişmez (sığmazsa işçi durup soracak).
- **B-7 (P2, koşucu ölçümü):** `oturum-kapandi` `surec=-1 explorer=-1 sureSn=125.2` ile kaldı. `misafir-senaryo.ps1`
  `Komut-OturumSurec` süreç listesini `Dene` ile alıyor; liste BOŞSA PowerShell işlevden `$null` döner ve
  `if ($null -eq $surecler) { return $sonuc }` dalı `surecSayisi = -1` bırakır — yani "oturumda süreç kalmadı" (başarı)
  durumu "ölçülemedi" diye okunuyor. Oturumun gerçekten kapandığına işaret; ölçüm aracı kusuru, ürün kusuru değil.
  P2'ye 4. geri gönderim kullanıcı onayı bekliyor (çalışma düzeni: iki geri gönderimden sonra lider sorar).

| K-5 (tek, 19:02; P1 2. geri gönderiminden sonra) | KALDI, 341 sn | `oturum-sonu` 1 · `arka-uc-durdu` 0 (KAL) · `postmaster-pid` var (KAL) · `oturum-kapandi` `surec=-1` (KAL, B-7) · `surec-kalmadi` ok · kilit / panel / veri ok · `oturum-sonrasi-acilis-arka-uc-ms` 7178 · makine `Off` / `temiz` |

**P1 2. geri gönderim ve K-5 ölçümü (B-8)**

- İşçi: `kurallar/oturum-sonu.ts` baştan yazıldı — `postgresiOturumSonundaDurdur(pgKumesi)` süreç başlatmaz;
  `postmaster.pid` ilk satırından numarayı okur, `\\.\pipe\pgsignal_<pid>` borusuna 2 (SIGINT, hızlı kapanma) yazar,
  dosya kalkana dek eşzamanlı bekler (`OTURUM_SONU_SINIR_MS = 4000`). Testler O-1 … O-6; O-5 gerçek küme (geçici
  klasör): `durdu`, günlükte `received fast shutdown request` + `database system is shut down`, yeniden açılışta
  kurtarma yok; yanlış boru adı ve yanlış işaretle kırmızı görüldü. `giris.ts`: `oturumSonu('sorgu' | 'bitis', …)`,
  `spawnSync` / `kisitliOrtam` ithali kalktı.
- Lider ana makine ölçümü: `typecheck` 0 · `lint` 0 · tam `vitest` 61 dosya / 927 test · `PAKET_OK dosya=1578 mb=142.5
  disBagimlilik=0` · `paket` 0, kurucu 159 665 015 bayt · yedi sigorta aynı · `DUMAN_OK` · `resources`ta `elevate.exe`
  yok · artık süreç 0 · `C:\ProgramData\IlkAdim` yok. (Bu düzeltmeden sonra masaüstü tam e2e YENİDEN koşulmadı.)
- **B-8 (ürün, K-5 hâlâ kalıyor):** sanal makinede istek gitti ama küme 4 sn içinde kapanmadı:
  `16:04:41.912 oturum-sonu {"olay":"sorgu","nedenler":["logoff"]}` →
  `16:04:45.920 oturum-sonu-durdurma-hatasi {"neden":"sure-asildi","sureMs":4008}`. Boru açıldı ve yazıldı (`boru-yok`
  / `boru-hatasi` değil), ama `postmaster.pid` kalkmadı; oturum kapandıktan sonra da duruyordu, sonraki açılış
  kurtarmayla 7 178 ms. Olağan kapanış aynı makinede 1,4 – 1,7 sn sürüyor; yani "yavaş" değil, kapanış TAMAMLANMIYOR.
  Neden henüz kanıtlı değil: PostgreSQL'in kendi günlüğü koşucunun topladığı kanıtlar arasında yok ve makine `temiz`e
  dönünce siliniyor. Lider varsayımı (KANITSIZ): Windows oturum kapanırken konsola bağlı `postgres.exe` süreçlerine
  kendi oturum kapanış bildirimini gönderiyor ve süreçler kapanış işlemi bitmeden sonlanıyor.
- **Lider durdu (çalışma düzeni):** P1 iki geri gönderimde K-5 ölçütünü karşılamadı; P2'nin iki hakkı zaten dolmuştu
  (B-7 bekliyor). Durum kanıtıyla kullanıcıya taşındı; ölçüt gevşetilmedi.
- **Kullanıcı kararı (2026-12-11): "Teşhise devam"** (öbür seçenek: K-5'i bilinen sınırlama olarak Y7'ye devretmek —
  seçilmedi). → P2 4. geri gönderim: B-7 düzeltmesi + K-5 teşhis kanıtı (her senaryoda `pg.log` / `pg_ctl.log`
  indirilir; K-5'te oturum kapanışı boyunca süreç zaman çizelgesi `K-5-surec-izle.csv`). K-5'in geçme koşulları
  değişmez. Kanıt gelince neden kullanıcıya getirilecek; P1'e 3. geri gönderim ayrıca onay ister.

| K-5 (tek, 19:45; P2 4. geri gönderiminden sonra, teşhis kanıtıyla) | KALDI, 257 sn | `oturum-kapandi` GEÇTİ (`surec=0`, 6,9 sn) · `oturum-sonu` 1 · `arka-uc-durdu` 0 (KAL) · `postmaster-pid` var (KAL) · `surec-izle` 160 satır · `oturum-sonrasi-acilis-arka-uc-ms` 7772 · makine `Off` / `temiz` |

**P2 4. geri gönderim (kabul) ve B-8'in kök nedeni**

- P2: `Komut-OturumSurec` sayımı `Dene` bloğunun içinde yapıyor (boş liste artık 0); `veri-olcum`daki aynı tuzak
  düzeltildi; ortak kanıt adımı `pg.log` / `pg_ctl.log` indiriyor (ham bayt); K-5'e oturum 0'da (SYSTEM görevi) koşan
  250 ms'lik süreç örnekleyicisi (`K-5-surec-izle.csv`, bilgi ölçümü `surec-izle`). Lider ölçümü: iki dosya 51 / 51 ·
  `typecheck` 0 · `lint` 0 · K-9 reddi · sanal makinede `oturum-kapandi` geçti, üç kanıt dosyası indi. KABUL.
- **B-8 kök nedeni (kanıtlı):** Windows, oturum kapanışı başladığı anda PostgreSQL ve PostgREST süreçlerini kendisi
  sonlandırıyor; uygulamanın işleyicisi yarışı kazanamıyor.
  - Ürün günlüğü: `16:47:52.970 oturum-sonu {"olay":"sorgu","nedenler":["logoff"]}` →
    `16:47:56.988 oturum-sonu-durdurma-hatasi {"neden":"sure-asildi","sureMs":4017}`.
  - Süreç çizelgesi: `16:47:52.952` `IlkAdim=4, postgres=13, postgrest=1` → `16:47:53.185` `postgres=0, postgrest=0`
    (IlkAdim hâlâ 4; `postmaster.pid` duruyor). Yani 13 `postgres.exe` ve `postgrest.exe`, işleyicinin başlamasından
    en çok 215 ms sonra birlikte yok oldu; uygulama PostgREST'e hiçbir istek göndermedi.
  - `K-5-pg.log`: `received fast shutdown request` / `shutting down` satırı YOK (0 eşleşme); sonraki açılışta
    `database system was interrupted` → `not properly shut down; automatic recovery in progress` → `redo done …
    elapsed: 0.84 s` → `checkpoint complete … total=2.076 s` → `ready to accept connections`.
  - Yorum (lider; kaynak okunmadı): PostgreSQL ve PostgREST konsola bağlı süreçler; Windows oturum kapanırken
    konsol süreçlerine oturum kapanış bildirimini pencereli programlara soruyla aynı anda gönderiyor, PostgreSQL bu
    bildirimi ele almadığı için süreçler hemen çıkıyor. Bu yüzden ana süreçteki hiçbir işleyici (pg_ctl, işaret
    borusu, `preventDefault`) tek başına çözmez; çözüm veritabanının nasıl başlatıldığını ya da Windows'un kapanış
    sırasını değiştirmeyi gerektirir (çekirdek değişikliği ve / veya yerel çağrı için yeni bağımlılık).
  - Veri: dört K-5 koşusunun dördünde de kurtarma sonrası parola, panel ve okul adı yerinde (K-6 zorla öldürme ile
    aynı yol).
- Durum kullanıcıya taşındı (karar: ölçütü kanıtla yeniden tanımlayıp temiz duruşu ayrı kaleme devretmek mi, şimdi
  çözüm aramak mı).

**K-Y6-26 (kullanıcı kararı, 2026-12-11: "Y7'ye devret")** — K-5 ölçütü kanıta göre yeniden tanımlandı; bu, kartın
onaylı K-5 satırının ("`arka-uc-durdu`; `postmaster.pid` kalmadı") kullanıcı onayıyla DEĞİŞTİRİLMESİDİR:

- **Yeni K-5 geçme koşulları:** Windows oturumu gerçekten kapanır (`oturum-kapandi`) · program, PostgreSQL ve PostgREST
  süreci kalmaz (`surec-kalmadi`) · günlükte `oturum-sonu` ≥ 1 · yeniden başlatmadan sonra program kurtarmayla açılır
  (ikinci `arka-uc-hazir`, `kurulum: "mevcut"`) · kilit ekranı, parola ve okul adı yerinde. `arka-uc-durdu` ve
  `postmaster-pid` BİLGİ ölçümü olur (geçme koşulu değil); süreç çizelgesi ve PostgreSQL günlükleri kanıt olarak kalır.
- **Ürün:** işe yaramadığı ölçülen eşzamanlı durdurma (4 sn bekleme) çıkarılır; oturum sonunda yalnız
  `oturum-sonu {olay, nedenler}` yazılır ve uygulama kapanır (P1 3. geri gönderim). `packElevateHelper: false` kalır.
- **Y7'ye devir — "Windows oturum kapanışında veritabanının temiz duruşu":** kök neden B-8 (Windows konsola bağlı
  `postgres.exe` / `postgrest.exe` süreçlerini oturum sonu sorusuyla aynı anda sonlandırır). Aday yollar (ölçülmedi):
  veritabanını konsol bildiriminden etkilenmeyecek biçimde başlatmak; Windows kapanış sırasında ana süreci veritabanı
  süreçlerinin önüne almak (yerel çağrı ister — yeni paket önce sorulur). Hazır olanlar: K-5 koşucusu (süreç çizelgesi
  + `pg.log`), ve süreç başlatmadan hızlı kapanma isteği gönderme mekanizması (PostgreSQL işaret borusu
  `\\.\pipe\pgsignal_<pid>`, tek bayt 2; ana makinede gerçek kümeyle doğrulandı, kod P1 oturumunun geri gönderim 2
  kaydında — oturum sonunda yeni süreç başlatılamadığı için Y7 çözümü de buna ihtiyaç duyar).
- Belgeler: `teknik-mimari.md` §21 ve tasarım belgesinin açık noktası P3'e güncelletilir.

**K-Y6-26 sonrası düzeltmeler (üçü de kabul; lider okudu ve ölçtü)**

- **P1 3. geri gönderim:** `giris.ts` oturum sonu işleyicisi yalnız `oturum-sonu { olay, nedenler }` yazar ve
  `app.quit()` çağırır (durdurma, bekleme, `preventDefault` yok); `kurallar/oturum-sonu.ts` ve
  `tests/kural-oturum-sonu.test.ts` silindi (bu koşuda eklenmiş, izlenmeyen dosyalar). İşçi: vitest 60 dosya / 921.
- **P2 5. geri gönderim:** `Senaryo-K5` — `arka-uc-durdu` ve `postmaster-pid` bilgi ölçümü; yeni geçme koşulu
  `kurtarmayla-acildi` (ikinci `arka-uc-hazir`, `kurulum = mevcut`); örnekleyici ve PostgreSQL günlükleri kalır.
  Eldeki günlükle ayrıştırma denemesi: `kurulum=mevcut sureMs=7772 gecti=True`. Değişen dosya yalnız `vm-kabul.ps1`.
- **P3 1. geri gönderim:** `teknik-mimari.md` §21.3 (ölçülen davranış, sınırlama, Y7 devri), §21.7 `oturum-sonu`
  satırı (`olay`, `nedenler`), §21.9 (`elevate.exe` pakete girmez), §21.10 (1920x1080, PostgreSQL günlükleri, K-5
  koşulları); tasarım belgesi "Açık noktalar" paragrafına tek tarihli not. `apps/desktop/README.md` değişmedi.
  Lider karşılaştırması: belgedeki olay adı, alanlar ve davranış `giris.ts` ile aynı; `giris.ts`teki tek
  `preventDefault` kapatma onayına aittir.
- **Lider ana makine ölçümü (son kod):** `typecheck` 0 · `lint` 0 · `PAKET_OK dosya=1578 mb=142.5 disBagimlilik=0` ·
  `paket` 0, kurucu 159 664 643 bayt · yedi sigorta aynı · `DUMAN_OK` · `resources` = `app.asar` + beş klasör ·
  artık süreç 0 · `C:\ProgramData\IlkAdim` yok · koşucu bekçileri 51 / 51, K-9 reddi. Tam `vitest`: ilk koşuda
  59 / 60 dosya (920 / 921) — düşen `tests/surec-postgrest.test.ts` "önceki koşudan kalan postgrest.exe yeni baslat
  çağrısında sonlandırılır" (`surecCanliMi(eskiPid)` true); aynı dosya tek başına 8 / 8, tam koşu yinelemede 60 dosya
  / 921 test. O sırada P1 oturumu da tam `vitest` koşuyordu (aynı klasör, aynı `postgrest.exe` testleri) — çakışma
  olasılığı yüksek ama kanıtlı değil; test bu koşuda değişmedi. Kapsam dışı bulgu olarak kayıtlı.

| **`hepsi` (son tur, 21:1x; K-Y6-26 sonrası son kod ve son kurucu)** | **GEÇTİ, 1 443 sn** | `KABUL senaryo=hepsi sonuc=gecti` · 49 ölçüm, kalan 0 · K-1 kurulum 22,3 sn, çıkış 0, UAC yok · K-2 `SURUCU_OK adim=17`, `arka-uc-hazir` 1, dinleme yalnız 127.0.0.1, güvenlik duvarı kuralı 0, 1920x1080 · K-3 `SURUCU_OK adim=32`, tur beklenenle aynı, `hata-durumu` 0, `konsol-hata` 0, `beklenmeyen-hata` 0 · K-4 `arka-uc-durdu` 1, pid yok, `acilistan-panele-sn` 12,7 (< 15), `ikinci-acilis-arka-uc-ms` 1 592, `bellek-mb` 651 (< 1 229) · K-5 `oturum-kapandi` 1,3 sn, `oturum-sonu {"olay":"sorgu","nedenler":["logoff"]}`, `kurtarmayla-acildi` 7 313 ms, kilit / panel / veri ok (bilgi: `arka-uc-durdu` 0, `postmaster-pid` var) · K-6 `zorla-sonlandirma` 4, eski süreç 0, veri ok · K-7 yasak anahtarla kapandı, port 9333 dinlenmiyor, `yasak-anahtar` 1, disk şeridi görünür, başka kök yok · K-8 standart hesap, kurulum çıkış 0, parola sayfası `SURUCU_OK adim=8`, UAC yok · makine `Off` / `temiz` |

**3. turun bulgusu**

- **B-5 (P2, koşucu):** `vm-kabul.ps1`de betik düzeyindeki `$Ekran` sabiti ile `Senaryo-Kos` içindeki yerel `$ekran`
  (ekran karesi yolu; ilk değeri `$null`) aynı addır — PowerShell değişken adlarında büyük / küçük harf ayırmaz ve
  çağrılan işlev çağıranın yerel değişkenini görür. `Vm-Baslat` `Senaryo-Kos` içinden çağrıldığında `$Ekran` `$null`
  okunuyor, `Set-StrictMode -Version 2` altında özellik erişimi hata veriyor. Güvenli yönde düştü (makine başlamadı).
  İşçinin ana makine kabul satırları bunu göremezdi (koşucuyu çalıştırması yasak); bekçi testi yalnız metni ölçüyor.
  P2'nin 2. geri gönderimi sanal makinede tutmadı → çalışma düzeni kuralı gereği lider durdu, kullanıcıya taşındı.
  Kullanıcı kararı (2026-12-11): "Evet, gönder" → P2 3. geri gönderim: sabitin adı değişecek, aynı sınıftan çakışma
  taranacak, bekçiye ayrıştırıcıyla ölçen iddia eklenecek.
- **P2 3. geri gönderim sonucu:** sabit `$EkranAyari` oldu; ayrıştırıcı taraması aynı sınıftan üç çakışma daha buldu
  (`ad`: ana döngü değişkeni ile dokuz işlevin `$Ad` parametresi → `$siradaki`; `durum`: ana `finally` ile `Olc`
  yereli → `$vmDurumu`; `saat`: `$script:Saat` ile üç işlev yereli → `$bekleme` / `$acilis`; üçü bugün zararsızdı).
  Bekçiye iddia: "betik düzeyindeki değişken adlarını işlevlerde yeniden bağlamaz (harf ayırmadan)" — önce kırmızı
  (`cakisan=ad@…,durum@Olc,ekran@Senaryo-Kos,saat@…`), sonra `hata=0 betikAdi=43 cakisan=`. Lider ölçümü: iki dosya
  51 / 51 · `typecheck` 0 · `lint` 0 · `-Senaryo K-9` → `KABUL_HATA bilinmeyen-senaryo`, çıkış 1 · satır atıf üç modda
  0 · değişen dosyalar yalnız `arac/vm/vm-kabul.ps1` ve `tests/vm-betik-bekcisi.test.ts`. KABUL (sanal makine ölçümü
  4. turda).
- Lider ana makine ölçümü (2. turdan sonraki düzeltmeler için): `typecheck` 0 · `lint` 0 · tam `vitest` 61 dosya / 923
  test · `PAKET_OK dosya=1578 mb=142.5 disBagimlilik=0` · `npm run paket` çıkış 0, kurucu 159 664 217 bayt · `resources`
  = `app.asar` + beş klasör (`elevate.exe` YOK) · yedi sigorta aynı · duman `DUMAN_OK` · artık süreç 0,
  `C:\ProgramData\IlkAdim` yok. Oturum kapanışı düzeltmesi (B-3) sanal makinede HENÜZ ölçülmedi.

- Masaüstü tam e2e (lider, P1 1. geri gönderiminden sonra): `84 passed (20.1m)`, çıkış 0; artık süreç 0,
  `C:\ProgramData\IlkAdim` yok.
- Web ve veritabanı kapanış kapıları (lider, 3. turdan sonra; bu koşuda `apps/web` ve `supabase/` değişmedi): web
  `typecheck` 0 · `lint` 0 · `vitest` 409 dosya / 7 373 test · `build` 0 · `check:bundle` 0 · `check:headers` 0 ·
  `db reset` 0 · `test db` 116 dosya / 4 952 test, `Result: PASS` · web e2e 57 / 57 (3,3 dk).

**Düzeltmeler (2. turdan sonra)**

- **P1 1. geri gönderim (B-3 + `elevate.exe`):** yeni saf kural `src/ana/kurallar/oturum-sonu.ts` `oturumSonuDurdurma`
  (+ `tests/kural-oturum-sonu.test.ts`, O-1 … O-3); `giris.ts` ilk `query-session-end`te (yoksa `session-end`te; yalnız
  ilki) PostgreSQL'i ana süreçte EŞZAMANLI `pg_ctl stop -m fast -w -t 4` ile durdurur (süreç sınırı 5 sn), günlüğe
  `oturum-sonu {nedenler}` ve `arka-uc-durdu {sureMs, yol: 'oturum-sonu'}` (başarısızlıkta
  `oturum-sonu-durdurma-hatasi`) yazar, sonra `app.quit()`. `preventDefault` çağrılmaz (Windows "kapanışı engelleyen
  program" ekranını göstermesin). Olağan kapanış yolu değişmedi; `before-quit` ikinci kez durdurmaz.
  `electron-builder.yml` `nsis.packElevateHelper: false` + bekçi iddiası (R-4). Yeni dosyalar P1'in izinli "tek kural
  dosyası ve testi"dir. İşçinin "ölçülmedi" dedikleri: Windows'un oturum sonu iletisine tanıdığı süre (5 sn varsayıldı),
  `preventDefault` yokken Electron'un Windows'a verdiği yanıt — ikisi de K-5 ile sanal makinede ölçülür.
- **P2 2. geri gönderim (B-4 + K-5 ölçümü):** `Vm-Baslat` makine kapalıyken `Set-VMVideo -ResolutionType Single`
  1920x1080 verir ve geri okur (tutmazsa `ekran-cozunurlugu-ayarlanamadi`); K-2 bilgi ölçümü `ekran-cozunurlugu`; K-3
  başında `ekran-genisligi >= 1280`; K-5'e `oturum-kapandi` (kapatılan oturum numarasında süreç 0, en çok 120 sn) ve
  bilgi ölçümü `oturum-sonrasi-acilis-arka-uc-ms`. Bekçiye iddia: tek `Start-VM`, tek `Set-VMVideo`, aynı işlevde ve
  başlatmadan önce.

**1. turun bulguları**

- **B-1 (P2, sürücü adımları):** adım üretimi şeridin `kapali` metnini bekliyor; sanal makinede neden `etkin-degil`
  (günlük: `disk-sifreleme {"durum":"kilitli","neden":"etkin-degil","ham":8}`), ekranda "…disk şifrelemesi
  etkinleştirilmemiş. Sağlık bilgileri kilitli." yazıyor. Sonuç: K-3 `SURUCU_HATA adim=1`, K-4 / K-5 / K-6 / K-7
  `SURUCU_HATA adim=6` (`islem=bekle neden=bulunamadi`). Ana makinedeki sürücü testi uygulamayı `kapali` kipiyle açtığı
  için fark görünmemişti. Ürün kusuru değil. P2'ye geri gönderildi (1. geri gönderim).
- **B-2 (P2, ölçüm):** K-4 `acilistan-panele-sn` 72,6 sn çıktı; kronometre panelden sonraki şerit ve okul adı
  beklemelerini de sayıyor (60 sn'si B-1'in zaman aşımı). Ürünün saatleri: `acilis` → `arka-uc-hazir` 1 566 ms →
  `kilit-acildi` toplam 3,9 sn. Ölçümün panel başlığında durması istendi; sınır (< 15 sn) değişmedi.
- **B-3 (ÜRÜN, kullanıcı kararı bekliyor):** K-5'te Windows oturumu kapatılınca günlükte `oturum-sonu` var,
  `arka-uc-durdu` YOK, `postmaster.pid` yerinde kaldı; süreçler Windows tarafından sonlandırıldı. Sonraki açılışta
  PostgreSQL kendini kurtardı (`arka-uc-hazir` `kurulum: mevcut`, `sureMs: 7464`; olağan kapanıştan sonra 1 566 ms) ve
  kilit açıldı (`kilit-acildi`). Kod bunu bilerek böyle yapıyor (`giris.ts` `session-end`: "durdurma başlatılır, sonucu
  beklenemez (ölçümü Y6-8)"). Kartın K-5 ölçütü (`arka-uc-durdu` + `postmaster.pid` yok) tutmuyor.
- **B-3 kararı (kullanıcı, 2026-12-11): "Evet, düzelt".** Ürün düzeltilecek; K-5 ölçütü gevşetilmedi. İş P1 oturumuna
  gönderildi (P1 1. geri gönderim): oturum sonunda arka ucun temiz durması (`giris.ts`) + kullanılmayan `elevate.exe`nin
  paketten çıkarılması. Onaylı pakete eklenen iş budur; dosya listesi P1'in listesi içinde kalır. K-5'e "oturum gerçekten
  kapandı" ölçümü eklenecek (P2, tur bitince). `teknik-mimari.md` §21.3'teki oturum sonu cümlesi düzeltme kabul edilince
  P3'e düzelttirilecek.
- **P2 1. geri gönderim (kabul edildi):** `adim-uret.ts` şerit metnini nedenle seçiyor (`SeritNedeni`; varsayılan
  `etkin-degil`, sürücü testi `kapali` ile üretir; iki metin de `MASAUSTU_METIN.diskSifreleme.serit` kaynağından) ·
  kilit açma listesi `kilit-panel.json` (süre burada durur) ve `panel-denetim.json` (şerit + okul adı; süre dışı)
  olarak bölündü · K-4'e bilgi ölçümü `ikinci-acilis-arka-uc-ms` · silinmiş araçlara atıf yapan yorumlar temizlendi.
  Lider ölçümü: `vm-adim-uret` + `vm-betik-bekcisi` 44 / 44, `typecheck` 0, `lint` 0, `surucu.spec.ts` 1 / 1 (4,7 dk),
  artık süreç 0. İşçinin bildirdiği kural ihlali: `tests/vm-adim-uret.test.ts`te üç satır `sed -i` ile değişti (dosya
  yeni ve LF; CR sayısı 0, içerik testle doğrulandı; zarar yok, ders olarak kaydedildi).
- Geçen güvenlik ve dayanıklılık ölçümleri: K-4 kapanış (`arka-uc-durdu` 1, `postmaster.pid` yok, bellek 405 MB) ·
  K-6 zorla öldürme sonrası eski `postgres` / `postgrest` süreci yok, açılış `sureMs: 2833`, kilit açıldı · K-7
  `--remote-debugging-port=9333` ile program kapandı, port dinlenmiyor, günlükte `yasak-anahtar` 1, başka veri kökü
  oluşmadı · K-8 standart hesapta kurulum çıkış kodu 0, UAC yok, sihirbaz parola sayfasına vardı · K-3'te tur koşmadığı
  hâlde `konsol-hata` 0, `beklenmeyen-hata` 0 (ilk açılış boyunca).

### Deneme klasörünün dökümü (G14; `spike/yerel-windows/`, git'te 100 dosya, diskte ≈ 3,5 GB)

Ürün kodunun deneme klasörüne çalışma anı bağımlılığı YOKTUR (`apps/desktop` içindeki `spike/` geçişleri yalnız
"denemeden taşındı" yorumlarıdır). Sanal makine `IlkAdimDeneme` ve `temiz` kontrol noktası klasörden bağımsızdır.

| Denemedeki parça | Durum | Üründeki karşılığı / gerekçe |
|---|---|---|
| `arac/pg*.mjs`, `postgrest.mjs`, `goc.mjs`, `uygulama/` | taşındı (Y6-2, Y6-4) | `src/cekirdek/surec/`, `src/cekirdek/goc.ts`, `arac/parite.ts` |
| `arac/gecit.mjs`, `jwt.mjs`, `ef-*.mjs`, `taklit-uret.mjs`, `taklit/` | taşındı (Y6-2, Y6-4) | `src/cekirdek/gecit/`, `arac/ef-derle.ts`, `arac/taklit-uret.ts` |
| `arac/pgtap-al.mjs`, `pgtap-kos.mjs`, `indir.mjs`, `surumler.json` | taşındı (Y6-1, Y6-2) | `arac/pgtap-al.ts`, `arac/pgtap-kos.ts`, `arac/indir.ts`, `arac/surumler.json` |
| `electron/main.mjs`, `kopru/`, `masaustu/`, `index.html` | taşındı (Y6-3) | `src/ana/`, `src/onyukleme/` |
| `arac/paket-hazirla.mjs`, `kirpma-olc.mjs`, `electron-builder.kullanici.yml` | taşındı (Y6-8 P1) | `arac/paket-hazirla.ts`, `arac/paket-kurallari.ts`, `electron-builder.yml` |
| `arac/vm/vm-ortak.ps1`, `vm-durum.ps1`, `vm-geri-al.ps1`, `misafir-senaryo.ps1`, `vm-senaryo.ps1` | taşındı (Y6-8 P2) | `arac/vm/` (koşucu `vm-kabul.ps1` yeniden yazıldı; sürücü `misafir-surucu.ps1` yeni) |
| `arac/vm/vm-kur.ps1`, `autounattend.sablon.xml`, `iso-yaz.ps1`, `misafir-taban.ps1`, `vm-sil.ps1` | **TAŞINMADI** | sanal makineyi sıfırdan kuran araçlar; makine ve `temiz` kontrol noktası duruyor, ama makine yeniden kurulacaksa (bozulma, Y8 / Y10) gerekir |
| `arac/vm/guncelleme-sunucusu.mjs`, `misafir-guncelleme-sunucusu.ps1` | **TAŞINMADI** | güncelleme denemesinin yerel sunucusu; Y8 (güncelleme) girdisi |
| `arac/vm/vm-disk-sifreleme.ps1`, `disk-sifreleme-sonda.ps1`, `misafir-gozcu.ps1` | taşınmadı | Y6-0 ölçüm araçları; sonuç aşama planında kayıtlı, ürün okuma yolu `src/cekirdek/disk-sifreleme` |
| `electron-builder.yml` (makine başına kurucu) | taşınmadı | K-YW kararı kullanıcı başına kurulum; ölçüm kaydı `olcum/d5b-*.json` |
| `arac/*-test.mjs`, `olcum.mjs`, `pglite-karsilastir.mjs`, `gecit-sondaj.mjs`, `electron/*-test.mjs` | taşınmadı | tek seferlik deneme ölçümleri; ürün testleri `apps/desktop/tests/` |
| `olcum/*.json` (23 dosya), `README.md` | taşınmadı | denemenin ölçüm kayıtları (tasarım belgesi bunlara atıf yapar); git geçmişinde kalır |
| git dışı: `node_modules/`, `dist-*`, `veri/`, `.bin/` | taşınmadı | yeniden üretilebilir çıktılar; `.bin/vm/.parola-vm` kopyası `apps/desktop/.bin/vm/` altında |

**Lider önerisi (K-Y6-13):** klasör Y8'e kadar SİLİNMESİN ya da silmeden önce sanal makine kurulum araçları ve
güncelleme sunucusu ürün deposuna taşınsın (ayrı küçük iş). Bugün silinirse bu yedi dosya yalnız git geçmişinde kalır.

### Dersler (Y6-8)

1. **Sürücü testi sanal makinenin gerçek durumunu taklit etmiyorsa kusuru göremez.** Ana makinedeki sürücü testi disk
   şifrelemesini `kapali`, ekranı geniş açıyordu; sanal makine `etkin-degil` ve 1024x768 idi (B-1, B-4). Sanal makinede
   koşacak araç için kabul ölçütüne "makinenin ölçülmüş durumuyla (neden, çözünürlük) koş" yazılır.
2. **İşçi çalıştıramadığı betiği doğrulayamaz.** Koşucuyu çalıştırması yasak olan işçinin değişikliği üç kez sanal
   makinede ilk adımda düştü (B-5 değişken adı çakışması, B-7 boş liste). Geri gönderimde "makine komutlarını sahte
   işlevle örtüp gerçek işlevi ana makinede çağır" kanıtı istemek bunu kesti; ilk brief'e yazılmalıydı.
3. **PowerShell tuzakları:** değişken adları büyük / küçük harf ayırmaz ve çağrılan işlev çağıranın yerelini görür
   (`$Ekran` / `$ekran`); boş dizi döndüren işlev / blok çağırana `$null` verir. İkisi için bekçi iddiası ve tarama var.
4. **Windows oturum kapanışı uygulama içinden yönetilemez (bugünkü başlatma biçimiyle):** oturum sonu başladıktan
   sonra yeni süreç ilklenemez (`0xC0000142`), konsola bağlı çocuk süreçler soruyla aynı anda sonlandırılır. "Düzelt"
   demeden önce teşhis kanıtı (süreç çizelgesi + sunucu günlüğü) toplanmalıydı; iki ürün denemesi kanıtsız yapıldı.
5. **Kanıt toplamayan senaryo teşhis edilemez.** Koşucu yalnız uygulama günlüğünü indiriyordu; PostgreSQL günlüğü ve
   süreç çizelgesi eklenince kök neden tek koşuda görüldü. Yeni senaryoda "kaldığında neye bakacağım" baştan yazılır.
6. **Eşzamanlı tam test koşuları birbirini düşürebilir:** lider ve işçi aynı klasörde aynı anda tam `vitest` koşarken
   `surec-postgrest` testi bir kez düştü (tek başına ve yinelemede geçti). Lider kapıları işçiler boştayken koşulur.
7. `start_session` ve geri gönderim sayımı: aynı pakete ikiden fazla geri gönderim ancak kullanıcı onayıyla yapıldı
   (P2 beş, P1 üç); her onay ve nedeni bu koşu kaydındadır.

### Kapanış kapıları (lider, 2026-12-11; son kod, işçiler boşta)

| Kapı | Sonuç |
|---|---|
| Masaüstü `typecheck` · `lint` | 0 · 0 |
| Masaüstü tam `vitest` | 60 dosya / 921 test (ilk koşudaki tek düşüş için "K-Y6-26 sonrası düzeltmeler" notu) |
| Masaüstü tam `e2e` | 84 / 84, 20,0 dk |
| Paket | `PAKET_OK dosya=1578 mb=142.5 disBagimlilik=0` · kurucu 159 664 643 bayt · yedi sigorta Y6-3'tekiyle aynı · `DUMAN_OK` |
| Gömülü pgTAP | `PGTAP dosya=116 kirilan=0 toplam=4952 gecen=4952 basarisiz=0 veriDegisti=0` (%100; kapı ≥ %95) |
| Web `typecheck` · `lint` · `vitest` · `build` · `check:bundle` · `check:headers` | 0 · 0 · 409 dosya / 7 373 test · 0 · 247,78 KB / 296 KB · 0 |
| Yerel yığın `db reset` · `test db` · web e2e | 0 · 116 dosya / 4 952, `Result: PASS` · 57 / 57 (3. turdan sonra koşuldu; o günden beri `apps/web` ve `supabase/` değişmedi) |
| Sanal makine | `KABUL senaryo=hepsi sonuc=gecti sureSn=1443`; makine `Off` / `temiz` |
| Satır atıf aracı | üç modda `"isaretsiz":0` |
| Sahiplik | değişen 10 izlenen + 10 izlenmeyen yol; hepsi P1 / P2 / P3 listelerinde ya da liderin belgesi |
| Artık süreç · `C:\ProgramData\IlkAdim` | 0 · yok |
| `graphify update .` | koşuldu |

**Kabul kapısı (tasarım §14 Y6):** temiz sanal makinede kur → aç → kapat (oturum kapatma dahil) ✅ (oturum kapatmada
temiz duruş K-Y6-26 ile Y7'ye) · Türkçe adlı standart hesapta kullanıcı başına kurulum + ilk açılış, UAC 0 ✅ ·
K-Y6-10 ekran turu paketli programda ✅ · gömülü pgTAP %100 ✅ · dinleme yalnız `127.0.0.1`, güvenlik duvarı kuralı
0 ✅ · veri kökü ASCII ✅ · ikinci açılış 12,7 sn (< 15), bellek 651 MB (< 1 229) ✅.

### Commit'ler (kullanıcı onayı 2026-12-11: "Evet, commit at")

Y6-8 işi `8e38613f` (28 dosya) · CLAUDE.md kural değişikliği `2703f736` · Y6 kapanış kaydı bu dosyayı da taşıyan bir
sonraki commit'tir. Push ve deneme klasörünün silinmesi ayrıca sorulur.
