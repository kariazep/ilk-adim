# apps/desktop — İLK ADIM masaüstü uygulaması

Bu klasör, okulun tek Windows 11 bilgisayarında çalışan **İLK ADIM** uygulamasının masaüstü gövdesidir: Electron ana
süreci (pencereleri açan, diske ve ağa erişen Node.js süreci), gömülü PostgreSQL 17 ve PostgREST'in süreç denetçileri,
yerel ağ geçidi (arayüzün konuştuğu, istekleri denetleyip ileten yerel HTTP sunucusu), sunucu programı kabuğu, uygulama
kilidi, disk şifrelemesi denetimi, paketleme ve sanal makine kabul araçları. Arayüz `apps/web`in derlenmiş hâlidir;
veritabanı şeması `supabase/migrations`tan gelir.

Mimarinin tamamı `teknik-mimari.md` §21 "Masaüstü çekirdeği"ndedir; bu dosya klasörde nasıl çalışılacağını anlatır.
Koşu kartları ve kararlar: `docs/superpowers/plans/y6-kartlar/` ve
`docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md`.

## İki kalıcı kural

1. **`ILKADIM_VERI` zorunludur.** Geliştirme bilgisayarında (paketsiz kip) veri kökü yalnız `ILKADIM_VERI` ortam
   değişkeninden gelir: mutlak, yalnız ASCII harfli bir klasör. Verilmezse uygulama açılmaz (`ILKADIM_VERI_YOK`, çıkış
   3); varsayılan klasöre düşülmez ki gerçek veri klasörü `C:\ProgramData\IlkAdim` bu bilgisayarda kendiliğinden
   oluşmasın (`src/cekirdek/yollar.ts` `yollariCoz`).
2. **Electron yalnız `node arac/electron-kos.ts` ile açılır.** Ortamda `ELECTRON_RUN_AS_NODE` tanımlıysa (bazı
   düzenleyiciler bunu çocuk süreçlere miras bırakır) Electron pencere yerine düz Node olarak çalışır. Başlatıcı
   (`arac/electron-kos.ts`) değişkeni silinmiş ortamla `node_modules/electron/dist/electron.exe`yi açar ve çocuğun çıkış
   kodunu döndürür. `electron.exe`yi doğrudan çağırmayın.

Ayrıca: **paketlenmiş `IlkAdim.exe`, kurucu (`IlkAdim-Kurulum-<sürüm>.exe`) ve kaldırıcı geliştirme bilgisayarında
çalıştırılmaz** (çift tıklama ve sessiz kurulum dahil); yalnız sanal makinede sınanır.

## İlk çalıştırma

```powershell
cd apps/web; npm ci; npm run build        # arayüz: apps/web/dist (masaüstü bunu gösterir)
cd ../desktop; npm ci
npm run indir                              # PostgreSQL ve PostgREST ikilileri .bin altına; özet ve boyut doğrulanır
npm run nobetci-derle                      # oturum sonu yardımcısı: .bin\nobetci\ilkadim-nobetci.exe (Windows'un kendi csc.exe'si)
npm run derle                              # dist altına ana süreç + sunucu programları
$env:ILKADIM_VERI = 'C:\IlkAdimGelistirme'
node arac/electron-kos.ts .                # boş kökte ilk açılış: sihirbaz → parola → kurtarma anahtarı → yedek klasörü → panel
```

pgTAP testlerini koşacaksanız `npm run indir`den sonra bir kez `npm run pgtap-kur` (pgTAP dosyalarını
`.bin/postgresql/share/extension` altına koyar; `npm run indir` PostgreSQL klasörünü yeniden açarsa yinelenir).

Geliştirme tohumuyla (örnek okul verisi, `supabase/seed.sql`) açmak için boş bir kökte `node arac/electron-kos.ts .
--tohum`. Tohum yalnız paketsiz kipte uygulanır.

## Klasör yapısı

| Yol | İçerik |
|---|---|
| `src/ana/` | Ana süreç: `giris.ts` (açılış ve kapanış sırası), pencere, `app://` şeması, oturum kuralları, güvenli depo, kilit olayları |
| `src/ana/kurallar/` | Karar veren saf işlevler (erişim, pencere, şema, içerik güvenliği, başlatma, kilit); Electron ithal etmez |
| `src/ana/kopruler/` | Sayfa ile ana süreç arasındaki köprüler (bağlantı, açılış, kilit, disk şifrelemesi, bekleyen imha, yedek, geri yükleme, PDF, indirme, kapatma onayı); bağlama `bagla.ts` `kopruleriBagla` |
| `src/cekirdek/` | Electron'dan bağımsız çekirdek: `yollar.ts`, `arka-uc.ts`, `goc.ts`, `sirlar.ts`, `veri-koku.ts`, `ilk-kurulum.ts`, `gunluk.ts`, `ef-kabuk.ts` |
| `src/cekirdek/surec/` | PostgreSQL ve PostgREST süreç denetçileri |
| `src/cekirdek/gecit/` | Yerel ağ geçidi, oturum, belirteç, CORS, sağlık kapısı |
| `src/cekirdek/kilit/` | Uygulama kilidi: yönetici, parola, kurtarma anahtarı, emanet, sayaç, boşta kararı |
| `src/cekirdek/disk-sifreleme/` | Disk şifrelemesi okuyucusu, eşlemesi, izleyicisi, test kipi |
| `src/cekirdek/zamanlayici/` | Sessiz gece işlerinin zamanlayıcısı, koşu kaydı ve bekleyen imha yöneticisi (aşağıda) |
| `src/cekirdek/yedek/` | Şifreli yedek dosyası (alma, açma, geri yükleme) ve günlük kullanımını yöneten yedek yöneticisi (aşağıda) |
| `src/mesajlar/ana.ts` | Ana süreçten kullanıcıya giden bütün Türkçe metinler (`ANA_MESAJLAR`) |
| `src/onyukleme/onyukleme.cts` | Preload: sayfaya yalnız `window.ilkadim` köprüsünü açar |
| `nobetci/` | Oturum sonu yardımcısının tek dosyalık C# kaynağı (`ilkadim-nobetci.cs`): Windows oturumu program açıkken kapanırken önce PostgREST'i durdurur, sonra veritabanını temiz durdurur. Komut satırı `ilkadim-nobetci.exe <ustPid> <kumeDizini> <gunlukDosyasi> <postgrestPidDosyasi>`; PostgREST adımının günlük olayı `postgrest-durdu`, `postgrest-yok`, `postgrest-baska` ya da `postgrest-hatasi`dır. Kapanış başlamadan hemen önce açılmış bir bağlantıyı ve ana sürecin kendi `psql` çağrılarını kesmez (ayrıntı `teknik-mimari.md` §21.3, olaylar §21.7) |
| `taklit/` | Supabase taklit katmanı (gömülü PostgreSQL'de Supabase'in rol, şema ve `auth` / `storage` iskeleti) |
| `arac/` | Geliştirme ve paketleme araçları (aşağıda) |
| `arac/vm/` | Sanal makine kabul turu araçları (aşağıda) |
| `tests/` | Birim ve bekçi testleri (`*.test.ts`), uçtan uca testler (`tests/e2e/`), fikstürler (`tests/fikstur/`) |
| `electron-builder.yml` | Paketleme ve kurucu ayarı (tek ayar dosyası) + yedi Electron sigortası |
| `dist/` | Derleme çıktısı (git dışı) |
| `.bin/` | İkililer ve üretilen her şey (git dışı): `indirme`, `postgresql`, `postgrest`, `nobetci` (derlenmiş yardımcı), `electron-onbellek`, `kaynak` (paket kaynağı), `paket` (kurucu), `e2e-cikti`, `tarama-cikti`, `vm` |

## Zamanlayıcı ve imha

Veritabanındaki altı gece işini (`cron.job`) program yürütür. Zamanlayıcı ve imha yöneticisi
`src/cekirdek/arka-uc.ts` `arkaUcuBaslat` içinde kurulur.

- **Kendiliğinden koşan üç iş** (`isler.ts` `SESSIZ_ISLER`: geciken aidatlar, eski istek anahtarlarının temizliği,
  devamsızlık uyarıları): program açılınca, sonra çeyrek saatte bir bakılır; her iş İstanbul gününe göre günde bir kez
  koşar. Kaçırılan günler tek koşuyla kapanır. Uygulama kilitliyken ve disk şifrelemesi kapalıyken de koşar.
- **Onay isteyen üç iş** (`imha.ts` `IMHA_ISLERI`: ayrılan öğrenciler, eski işlem kayıtları, eski kura başvuruları):
  kalıcı silme yapar ve ASLA kendiliğinden koşmaz. Yönetici sayıları Ayarlar → KVKK sayfasındaki "Bekleyen imha"
  kartında görür ve onaylar; "30 gün sonra hatırlat" yalnız uyarıyı erteler. Kapanış başladıktan sonra gelen onay işlenmez.
- **Kayıt:** her koşu, onay ve erteleme `cron.job_run_details` tablosuna; onay ve erteleme ayrıca işlem kaydına
  (`audit_log`, `retention.purge_approved` / `retention.purge_postponed`) yazılır. Günlükte `zamanlayici` ve `imha-…`
  satırları yalnız iş adı, sayı, süre ve durum taşır.
- **Testler:** `tests/zamanlayici*.test.ts`, `tests/kopru-imha.test.ts`, `tests/arka-uc.test.ts`,
  `tests/e2e/zamanlayici.spec.ts`. Testler bilgisayarın saatini değiştirmez; veriyi geriye alır (pencere testlerinde
  `tests/e2e/yardimci/sql.ts` `sqlKos`). Yeni bir gece işi migration ile eklenirse bekçi testi, işin iki listeden
  birine girmesini ister.

## Yedek

Yedek yöneticisi (`src/cekirdek/yedek/yonetici.ts`) `arkaUcuBaslat` içinde, zamanlayıcıdan önce kurulur. Yedekler veri
kökündeki `yedekler` klasörüne yazılır; yönetici yedeğin kopyasını kullanıcının seçtiği yedek klasörüne (Google Drive
klasörü gibi) koyar. Seçilen klasör ve yöneticinin durumu veri kökündeki `yedek.json`dadır; klasörün yolu yalnız bu dosyada ve
Ayarlar → Okul → Yedekleme sayfasında görünür (günlüğe ve işlem kaydına yazılmaz).

- **Ne zaman alınır:** açılışta, veri son yedekten beri değiştiyse; açıkken 15 dakikada bir bakılır, veri değiştiyse ve o
  gün günlük yedek yoksa alınır; pencere kapatılırken veri değiştiyse (kapanış ekranı; "Yedeklemeden kapat" yedeği bırakır,
  sonraki açılış telafi eder); "Şimdi yedekle"; bekleyen imha onayından ve bekleyen migration'dan önce. İmha ve migration
  yedeği alınamazsa iş yapılmaz.
- **Klasör:** kurulumun son adımı ve Yedekleme sayfası klasörü sorar; "Şimdilik geç"ten 30 gün sonra uyarı şeridi çıkar.
  Klasöre ulaşılamazken yerel yedek yine alınır, eksik kopya 15 dakikalık turlarda yeniden denenir.
- **Kayıt:** `backup.created`, `backup.folder_changed`, `backup.recovery_key_renewed` işlem kaydına; günlükte `yedek-turu`,
  `yedek-kopyasi`, `yedek-klasoru`, `kapanis-yedegi`, `goc-yedegi` satırları yalnız durum taşır.
- **Testler:** `tests/yedek-*.test.ts`, `tests/kural-kapanis.test.ts`, `tests/kopru-yedek.test.ts`,
  `tests/e2e/yedek.spec.ts`. Pencere testlerinde Windows'un klasör penceresi
  `tests/e2e/yardimci/uygulama.ts` `taklitKur` ile yanıtlanır (`klasorYolu`; verilmezse vazgeçilir); test yalnız kendi geçici
  klasörünü seçer. Şablon kökler klasör adımını "Şimdilik geç" ile geçer ve kapanmadan önce bir yedek alır; kopyalanan
  köklerde açılış yedeği koşmaz. Kapanış yedeği yalnız pencere kapatılınca (çarpı) denetlenir; testlerin `kapat()`
  yardımcısı programdan çıkar ve kapanış yedeği almaz.

### Geri yükleme ve kopyayı kapatma

Sihirbaz kapı sayfasında koşar; sırayı `src/ana/geri-yukleme-akisi.ts` yürütür, işi `src/cekirdek/yedek/geri-yukle.ts` yapar
(`teknik-mimari.md` §21.19).

- **Girişler:** Ayarlar → Okul → Yedekleme, ilk kurulum ("Elimde yedek var"), açılış hatası / sır kurtarma / "kilidi
  okunamadı" ekranları, kapatılmış kopya ekranı. Çalışan programda önce güvenlik yedeği alınır; alınamazsa geri yükleme
  başlamaz.
- **Geçici klasörler:** `<veri kökü>\geri-yukleme` yalnız iş sürerken ve sonraki ilk başarılı açılışa dek durur. Açılamayan eski
  veri `<veri kökü>\kenara-alinan` altında 30 gün saklanır.
- **Kapatılmış kopya:** `<veri kökü>\kopya-kapali.json` varken veritabanı başlamaz. Geliştirme kökünde bu ekrana düşülürse
  oradan bir yedek geri yüklenir ya da kök atılır.
- **Testler:** `tests/geri-yukleme-akisi.test.ts`, `tests/kopru-geri-yukleme.test.ts`, `tests/kural-geri-yukleme.test.ts`,
  `tests/yedek-geri-yukle.test.ts`, `tests/yedek-kopya-kapali.test.ts`, `tests/e2e/geri-yukleme.spec.ts`. Pencere testinde
  yedek dosyası penceresi de `taklitKur`un `klasorYolu` değeriyle yanıtlanır. Yer değiştirme anındaki kesinti ve bozulma, ana
  sürecin `fs.promises.rename`i testin kendi `evaluate` çağrısında sarılarak üretilir; üründe bunun için bir yüzey yoktur.

## Güncelleme

Program yeni sürümü kaynak deponun sürümler sayfasından (`src/cekirdek/guncelleme/depo.ts`) kendisi bulur ve arka planda
indirir; kurulum yalnız "Güncelle ve yeniden başlat" ile başlar (`teknik-mimari.md` §21.20). `electron-updater`a yalnız
`src/ana/guncelleyici.ts` dokunur; ne zaman denetleneceğini `src/cekirdek/guncelleme/yonetici.ts`, kurulum sırasını
`src/ana/guncelleme-akisi.ts` bilir.

- **Ne zaman:** arka uç hazır olduktan 60 sn sonra, sonra 24 saatte bir; elle Ayarlar → Okul → Güncelleme → "Denetle".
  Kendiliğinden denetimin hatası yalnız günlüğe yazılır.
- **Kurulum sırası:** yedek (`guncelleme` nedeni) → kapı sayfası "Güncelleme kuruluyor" → arka uç durur → kurucu → çıkış.
  Yedek alınamazsa kurulum başlamaz; kura töreni penceresi açıkken ya da yedek alınırken düğme kapalıdır.
- **İndirilen dosya:** `%LOCALAPPDATA%\ilkadim-updater\pending\` (veri kökünün dışı).
- **Başlıklar:** kütüphanenin her denetimde gönderdiği kurulum kimliği başlığı (`x-user-staging-id`) güncelleme oturumunun
  giden isteklerinden silinir; beslemeye çerez, yetki ve kimlik başlığı gitmez.
- **Paketsiz çalıştırmada güncelleme kapalıdır** ve kurucu hiçbir koşulda başlatılmaz. Pencere testleri için tek kapı
  `ILKADIM_GUNCELLEME_ADRESI` ortam değişkenidir: yalnız paketsiz programda ve yalnız `http://127.0.0.1:<kapı>/…` biçiminde
  kabul edilir. Bu kipte kütüphanenin önbellek klasörü `ilkadim-guncelleme-test`tir; "Güncelle ve yeniden başlat" yedeği alır,
  arka ucu durdurur, günlüğe `paketsiz` yazar ve programı kapatır.
- **Küme sürümü:** kümenin `PG_VERSION` dosyası programın PostgreSQL ana sürümünden (17) farklıysa PostgreSQL başlatılmaz,
  açılış hata ekranı `kume-surumu` nedenini gösterir.
- **Testler:** `tests/guncelleme-*.test.ts`, `tests/guncelleyici.test.ts`, `tests/kopru-guncelleme.test.ts`,
  `tests/kume-surumu.test.ts`, `tests/e2e/guncelleme.spec.ts`. Pencere testinin beslemesi
  `tests/e2e/yardimci/besleme-sunucusu.ts`tir: yalnız `127.0.0.1`de rastgele kapıda dinler, yalnız GET / HEAD yanıtlar,
  "kurucu" bellekte üretilmiş rastgele bayttır ve hiç çalıştırılmaz; kipleri doğru, özet yanlış, eski sürüm ve kapalıdır.
  `uygulamayiAc({ guncellemeAdresi })` adresi programa verir ve `LOCALAPPDATA`yı veri kökünün `yerel-uygulama-verisi` alt
  klasörüne çevirir: indirilen dosya kökle birlikte silinir, gerçek `%LOCALAPPDATA%` altına hiçbir şey yazılmaz. Testler 60 sn
  beklemez, "Denetle"yi kullanır.

## Betikler (`npm run …`)

| Betik | Ne yapar |
|---|---|
| `typecheck` | TypeScript tip denetimi (kaynak + uçtan uca testler) |
| `lint` | ESLint |
| `test` | Bütün birim ve bekçi testleri (`vitest run`) |
| `derle` | `src`i `dist` altına derler, ardından sunucu programlarını çevirir (`arac/ef-derle.ts`) |
| `indir` | İkilileri indirir ve doğrular (`arac/indir.ts`, sürümler `arac/surumler.json`) |
| `pgtap-kur` | pgTAP dosyalarını uzantı klasörüne koyar (`arac/pgtap-kur.ts`; önce `npm run indir`) |
| `nobetci-derle` | Oturum sonu yardımcısını Windows'un kendi C# derleyicisiyle (.NET Framework 4, `Framework64\v4.0.30319\csc.exe`) derler: `.bin/nobetci` silinip yeniden üretilir, içinde yalnız `ilkadim-nobetci.exe`; son satır `NOBETCI_OK bayt=<n>` ya da `NOBETCI_HATA <neden>` (`arac/nobetci-derle.ts`) |
| `duman` | Derler ve uygulamayı `--duman` ile açar: arka uç hazır ve ilk sayfa yüklenince `DUMAN_OK` yazıp kapanır. `ILKADIM_VERI` boş bir geçici klasör olmalıdır |
| `e2e` | Derler ve Playwright uçtan uca testlerini koşar |
| `ui:tara` | Derler ve ekran taramasını koşar (aşağıda "Ekran ve düğme taraması") |
| `ui:dugme` | Derler ve düğme taramasını koşar (aşağıda "Ekran ve düğme taraması") |
| `paket-hazirla` | Paket kaynağını `.bin/kaynak/` altında baştan üretir (altı klasör: `goc`, `nobetci`, `postgresql`, `postgrest`, `taklit`, `web`); son satır `PAKET_OK dosya=<n> mb=<n> disBagimlilik=0` (`arac/paket-hazirla.ts`). Derleme yapmaz: `.bin/nobetci/ilkadim-nobetci.exe` yoksa `PAKET_HATA nobetci-yok (npm run nobetci-derle)` ile durur |
| `paket` | `electron-builder --win --publish never` (yükleme yapmaz; sürümler sayfasına yüklemeyi yayım hattı yapar): kurucuyu `.bin/paket/IlkAdim-Kurulum-<sürüm>.exe` olarak üretir (sürüm `package.json` `version`). Yalnız klasör çıktısı için `npm run paket -- --dir` (`.bin/paket/win-unpacked`) |
| `paket-sonraki` | Yalnız sanal makinedeki güncelleme senaryosu (K-17) için: aynı kaynaktan sürümü bir artırılmış kurucuyu (a.b.c → a.b.(c+1)) `.bin/paket-sonraki/` altına üretir; son satır `PAKET_SONRAKI_OK surum=<sonraki>` (`arac/paket-sonraki.ts`). Dağıtılmaz |
| `paket-goclu` · `paket-bozuk` · `paket-yavas` | Deneme kurucuları; yalnız sanal makinedeki K-18, K-19 ve K-23 için (aşağıda "Deneme kurucuları"). Dağıtılmaz |

Paket sırası: `apps/web` içinde `npm run build` → `npm run derle` → `npm run paket-hazirla` → `npm run paket`.
Ön hazırlık (bir kez, kaynak değişince yeniden): `npm run indir` ve `npm run nobetci-derle`. Yayım hattı aynı sırayı
GitHub'ın Windows koşucusunda koşar (aşağıda "Yayım hattı"); ayrı bir `npm run` betiği yoktur, denetim aracı
`node arac/yayim.ts` ile çağrılır.

**`npm run paket` hakkında not:** `electron-builder` kurucuyu derlerken kurucuyla AYNI adı taşıyan bir ara dosya
üretip bu bilgisayarda bir kez çalıştırır. O dosya yalnız kaldırıcıyı (`Uninstall IlkAdim.exe`) yazar ve çıkar; kurulum
yapmaz, `C:\ProgramData\IlkAdim` oluşturmaz. Aracın kendi adımıdır, kaçınma yolu yoktur ve her `npm run paket`
koşusunda yinelenir.

**Deneme kurucuları** (`arac/paket-deneme.ts`, Y8-10): paket kaynağının göç klasörünü `.bin/kaynak-deneme/<tür>/goc` altına
kopyalar, `arac/deneme-goc/` içindeki deneme migration'larından türün dosyalarını ekler (damgaları `9999…` ile başlar) ve
kurucuyu `.bin/paket-<tür>/` altına üretir. Önce `npm run paket-hazirla` ister; `.bin/kaynak`, `electron-builder.yml` ve
`package.json` değişmez, deneme migration'ı ürünün kurucusuna girmez. Son satır
`PAKET_DENEME_OK tur=<tür> surum=<s> ekGoc=<n>` ya da `PAKET_DENEME_HATA <neden>`.

| Komut | Sürüm (`package.json` a.b.c ise) | Eklenen migration | Senaryo |
|---|---|---|---|
| `npm run paket-goclu` | a.b.(c+3) | 3; ikisi tablo kurar, biri sütun ekler | K-18 |
| `npm run paket-bozuk` | a.b.(c+2) | 2; ikincisi bilerek hata verir | K-19 |
| `npm run paket-yavas` | a.b.(c+1) | 1; 60 saniye bekler | K-23 |

## Araçlar (`arac/`)

| Araç | Ne yapar |
|---|---|
| `electron-kos.ts` | Electron başlatıcısı (`ELECTRON_RUN_AS_NODE` silinmiş ortamla) |
| `indir.ts` | PostgreSQL, PostgREST ve Electron ikililerini indirir, özetini doğrular, açar |
| `nobetci-derle.ts` | Oturum sonu yardımcısını (`nobetci/ilkadim-nobetci.cs`) `.bin/nobetci/ilkadim-nobetci.exe` olarak derler (pencere alt sistemli, 64 bit) |
| `ef-derle.ts` | `supabase/functions` programlarını `dist/ef` altına JavaScript'e çevirir |
| `paket-hazirla.ts` · `paket-kurallari.ts` | Paket kaynağı: PostgreSQL kırpma kuralı, yerleşim tablosu, DLL içe aktarma taraması |
| `paket-deneme.ts` · `deneme-goc/` | Deneme kurucuları (yukarıda "Deneme kurucuları") ve onların beş deneme migration'ı |
| `pgtap-kur.ts` · `pgtap-kos.ts` | Depodaki pgTAP dosyalarını (`tests/pgtap`) özet ve sürüm denetiminden sonra gömülü PostgreSQL'in uzantı klasörüne koyar; son satır `PGTAP_KUR_OK dosya=2 surum=1.3.3` ya da `PGTAP_KUR_HATA <neden>` · bütün pgTAP testlerini tek kullanımlık gömülü kümede koşar |
| `yedek-parite.ts` | Yedeğin birebir geri geldiğini ölçer |
| `yayim.ts` · `yayim-kurallari.ts` | Yayım hattının denetim aracı (aşağıda "Yayım hattı"): `node arac/yayim.ts on-denetim` ve `node arac/yayim.ts taslak`; son satır `YAYIM_DENETIM_OK …`, `YAYIM_OK …` ya da `YAYIM_HATA <neden>` · saf kurallar (hedef sürüm, sürüm notu, `latest.yml` çözümü, varlık adları, gizleme) |

`pgtap-kos.ts` ve `yedek-parite.ts` boş bir `ILKADIM_VERI` klasörü ister. `taklit/03-auth-storage.sql` elle bakılır
(Y8-7'den beri üretilmez); değişikliği `tests/taklit.test.ts` ve gömülü pgTAP sınar.

## Yayım hattı

Kurucu geliştirme bilgisayarında değil GitHub'ın Windows koşucusunda derlenir ve kaynak deponun sürümler sayfasında
(`src/cekirdek/guncelleme/depo.ts` `GUNCELLEME_DEPOSU`, `kariazep/ilk-adim`) **taslak** sürüm olarak bekler;
yayımlama düğmesine yalnız kullanıcı basar. Kullanıcı rehberi: [`docs/runbooks/yayimlama.md`](../../docs/runbooks/yayimlama.md);
kararlar `docs/superpowers/plans/y8-kartlar/y8-8-yayim-hatti.md` (L-1 – L-10) ve
`docs/superpowers/plans/y9-kartlar/y9-1b-dagitimin-kaynak-depoya-tasinmasi.md` (K-Y9-24 – K-Y9-35), mimari
`teknik-mimari.md` §12.5.

**İş akışı** `.github/workflows/yayim.yml` (adı `yayim`): yalnız `push` ile, `main` dalında (asıl sürüm) ya da `deneme-*`
etiketinde (deneme sürümü) koşar. İzin `contents: read`; `contents: write` yalnız `taslak` işindedir (K-Y9-29). `concurrency: yayim` (koşular sıraya
girer, iptal edilmez), kabuk `pwsh`. İki iş:

- `derleme` (`windows-2025`, 30 dakika): `Kaynak` (`persist-credentials: false`) → `Node` (Node 24) → `Ön denetim` →
  `Arayüz derlemesi` → `Masaüstü bağımlılıkları` → `İkililer` (`npm run indir`, `npm run nobetci-derle`) → `Paketleme`
  (`npm run derle`, `npm run paket-hazirla`, `npm run paket`) → `Paket çıktısı` (`actions/upload-artifact`; ad `kurucu`; yalnız
  üç varlık; `if-no-files-found: error`, `retention-days: 1`, `compression-level: 0`).
- `taslak` (`needs: derleme`, `windows-2025`, 10 dakika): `Kaynak` (`persist-credentials: false`) → `Node` (Node 24, önbellek
  yok) → `Paket çıktısını al` (`actions/download-artifact`; ad `kurucu`; hedef `apps/desktop/.bin/paket`) → `Taslak sürüm`.
  Bu işte `npm` hiç koşmaz.

Hiçbir adım ya da iş `if:` veya `continue-on-error` taşımaz: bir adım düşerse sonrakiler, `derleme` düşerse `taslak` koşmaz.

- **Jeton yalnız iki adımda (L-3):** jeton iş akışının kendi jetonudur (`secrets.GITHUB_TOKEN`, K-Y9-25): koşu bitince
  geçersizdir, saklanan ve yenilenen gizli değer yoktur. Yalnız `derleme`nin `Ön denetim` ve `taslak`ın `Taslak sürüm` adımlarına
  `GH_TOKEN` adıyla verilir; bu iki adım yalnız `node arac/yayim.ts …` koşar. `Ön denetim` üçüncü taraf kod koşmadan önce,
  taze çıkarılmış depoda koşar. `Taslak sürüm` ayrı işte, `npm ci`, derleme ve paketlemenin diskini görmeyen bir koşucuda
  koşar: önceki adımlarda koşan bir bağımlılık diskteki aracı ya da `gh`yi değiştirip yazma izinli jetonu ele geçiremez. Kalan
  risk: ele geçirilmiş bir bağımlılık kurucunun kendisini bozabilir; savunma kilit dosyası + `npm ci` ve özetle doğrulanan
  ikililerdir. `taslak` işinin izni sürüm kaydıyla sınırlı değildir, koşarken kaynak deponun içeriğine yazabilir.
- **Önbellek yok (L-4):** `actions/cache` ve `setup-node` önbelleği kullanılmaz; ikililer her koşuda indirilir ve özetle doğrulanır.
- **Testler yeniden koşmaz (L-5):** aynı commit `dev` push'unda `ci`dan geçmiştir; yayımın kapısı sanal makine turu ve kullanıcının
  düğmesidir.
- **Eylemler tam commit özetiyle (L-6):** `uses:` satırları özet ve sürüm yorumuyla yazılır (`# v7.0.1` gibi); iki iş akışında da
  ana sürüm etiketiyle yazım bekçide ihlaldir.
- **Yükleme `gh` ile (L-7):** `npm run paket` `--publish never` kalır; taslağı araç açar ve doğrular.

**Araç** `arac/yayim.ts` yalnız Node'un kendi modüllerini ve depodaki `.ts` dosyalarını ithal eder (`Ön denetim` `npm ci`dan
önce koşar); dalı ve etiketi `GITHUB_REF` ortam değişkeninden okur. Jetonu hiçbir yere yazmaz, komut satırı argümanı olarak
vermez; `gh`nin hata çıktısı jeton değeri `***` yapılarak ve en çok 300 karakter yazılır.

- `on-denetim`: `GH_TOKEN` boşsa `jeton-yok` → hedef sürüm (`refs/heads/main` → `ana`; `refs/tags/deneme-<a.b.c>` ve
  `deneme-<a.b.c>-<sayı>` → `deneme`; başka her şey `ref-izinsiz`; sürüm yalnız rakamlı `a.b.c` değilse `surum-gecersiz`; etiketteki
  sürüm `package.json` sürümünden farklıysa `etiket-surum-uyusmuyor`) → sürüm notu (`not-yok`, `not-uzun`) → kaynak deponun
  sürüm listesi (`depo-erisim`) → aynı sürümün yayımlanmış kaydı (`surum-var`; salt okur jeton taslakları görmez, K-Y9-30).
  Sonuç `YAYIM_DENETIM_OK surum=<s> tur=<deneme ya da ana>`.
- `taslak`: derlenen commit (`GITHUB_SHA` tam commit özeti değilse `commit-yok`) → `.bin/paket` içinde üç varlık (`IlkAdim-Kurulum-<s>.exe`, onun `.blockmap`'i, `latest.yml`; eksikse
  `paket-eksik <ad>`) → `latest.yml` kurucuyla karşılaştırılır: sürüm, ad, boyut, SHA-512 (`latest-bozuk`, `latest-uyusmuyor`) →
  `YAYIM_OZET dosya=<ad> sha256=<hex> boyut=<n>` → liste yeniden okunur (`surum-var`; taslaklar dahil) → `gh release create v<s> … --target <GITHUB_SHA> --draft
  --title "İLK ADIM <s>"`, not geçici dosyadan (`yukleme-hatasi`) → liste yeniden okunur: taslak, tam üç varlık, adlar ve boyutlar
  aynı (`dogrulama`). Sonuç `YAYIM_OK surum=<s> taslak=true varlik=3`.
- Hata satırı `YAYIM_HATA <neden>`, çıkış kodu 1.

**Sürüm adı (L-2):** etiket `v<sürüm>` (güncelleyicinin aradığı ad), başlık `İLK ADIM <sürüm>`. Etiket kurucunun derlendiği
commit'i gösterir (`--target`, K-Y9-28). `deneme-*` etiketi yalnız hattı başlatır; yeniden denemede etiket silinmez, sayı
eklenir (`deneme-0.9.0-2`).

**Aynı sürüm ikinci kez yüklenmez (L-1):** `v<sürüm>` yayımlanmışsa ön denetim paketlemeye girmeden `YAYIM_HATA surum-var`
ile biter; yalnız taslağı varsa hat aynı hatayla `Taslak sürüm` adımında durur (K-Y9-30). Var olana dokunulmaz. Yenisi için
sürüm yükseltilir ya da yarım taslak elle silinir. Deneme taslağı Y8-10'a dek taslak kaldı (L-10); kullanıcı 2026-12-23'te
önce `v0.9.0`ı, sonra `v0.9.1`i eski dağıtım deposunda (`kariazep/ilk-adim-kurulum`) yayımladı.

**Sürüm notu** `surum-notlari.md`: her sürüm için `## <sürüm>` başlığı ve altında yöneticinin okuyacağı düz Türkçe metin (teknik
terim yok, en çok 4 000 karakter). Program notu yayımlanan sürümün açıklamasından alır ve düz metne çevirir
(`src/cekirdek/guncelleme/notlar.ts`).

**Testler:** `tests/yayim-kurallari.test.ts` (saf kurallar), `tests/yayim-araci.test.ts` (sahte `gh` ile, geçici klasörde; araç
testte ağa çıkmaz), `tests/yayim-bekcisi.test.ts` (iş akışının kuralları); eylem yazımı `tests/ci-bekcisi.test.ts`te de denetlenir.

**Koşu bütçesi ve sanal makine (L-8, L-9):** bir sürüm için en çok 3 koşu; kırmızı koşu deneme-yanılmayla düzeltilmez. CI'nın
kurucusu `.bin\paket` klasörüne konur ve `vm-kabul.ps1` onunla koşar: Y8-8'de yalnız K-1, Y8-10'da tam tur (`hepsi`, K-1 … K-23).
Yayımlanmış sürüme gerçek adresten güncelleme K-24 ile ayrıca ölçülür (aşağıda "Sanal makine kabul turu").

## Test katmanları

| Katman | Nerede | Nasıl |
|---|---|---|
| Birim | `tests/*.test.ts` | `npx vitest run <dosya>` ya da `npm run test`; çekirdek modüller Electron'suz sınanır |
| Bekçi | `tests/ana-bekcisi.test.ts` (ana süreç kuralları, köprü kanalları) · `tests/paket-bekcisi.test.ts` (12 npm paketi) · `tests/sigorta-bekcisi.test.ts` (yedi sigorta) · `tests/paket-yerlesim-bekcisi.test.ts` (paket yerleşimi ve kurucu ayarı) · `tests/saglik-katalog-bekcisi.test.ts` (sağlık kapısı listesi) · `tests/sir-taramasi.test.ts` (günlükte sır yok) · `tests/zamanlayici-bekcisi.test.ts` (gece işleri listesi, silme işlerinin tek çağrı yeri) · `tests/vm-betik-bekcisi.test.ts` (sanal makine betikleri) | `npm run test` içinde |
| Uçtan uca | `tests/e2e/*.spec.ts` | `npm run e2e`; Playwright gerçek Electron penceresini gerçek arka uçla açar; tek işçi. `globalSetup` (`tests/e2e/yardimci/sablon.ts`) iki şablon kök kurar, yardımcı `tests/e2e/yardimci/uygulama.ts` |
| Duman | `--duman` | `npm run duman` (boş geçici `ILKADIM_VERI` ile) |
| Gömülü pgTAP | `supabase/tests` | önce bir kez `npm run pgtap-kur`, sonra `node arac/pgtap-kos.ts --beklenen-dosya <N> --beklenen-iddia <M>` (takım lideri, aşama kapanışında); tek dosya için `--dosya <ad>` |
| Sanal makine | `arac/vm/` | Paketli program; yalnız takım lideri (aşağıda) |

**CI'da koşanlar** (`.github/workflows/saas-ci.yml`, `masaustu` işi, Windows, süre sınırı 120 dakika; `teknik-mimari.md`
§12.1): ilk adım `Ortam bilgisi` koşucuyu tek satırda yazar (`ORTAM kodSayfasi=… yerlesikYonetici=True|False
geciciKlasor=… satirSonu=…|bos islemci=…`; kimlik basılmaz). Sonra bu sırayla `npm run typecheck` → `npm run lint` →
`npx vitest run` → gömülü pgTAP (iş akışına yazılı beklenen dosya ve iddia sayısıyla) → `npm run duman`. Gömülü pgTAP ve
duman önceki adım düşse de koşar (`if: ${{ !cancelled() }}`). **Pencere testleri (`npm run e2e`) CI'da koşmaz** (K-Y8-31,
2026-12-21): koşucu bu bilgisayardan yaklaşık 2,75 kat yavaştır, pencere testleriyle iş yaklaşık 190 dakika ve 1,9 $
tutardı (hedef 1,20 $). Takım lideri pencere testlerinin tamamını her koşu sonunda bu bilgisayarda koşar. Ekran ve düğme
taraması, paketleme ve sanal makine turu da CI'da koşmaz. İş akışının kurallarını ve kökteki `.gitattributes`in tek
kuralını (`* text=auto eol=lf`: metin dosyaları her bilgisayarda LF ile çıkar) `tests/ci-bekcisi.test.ts` kilitler.

Tarayıcıda koşan web e2e ağacı Y7-7'de kaldırıldı; yaşayan akışlar buraya taşındı: `ice-aktar`, `sinif-veli`,
`devam-kvkk`, `veri-paketi`, `finans`, `disa-aktar`, `operasyon`, `gezinme` ve `diyalog-boyut` (`tests/e2e/*.spec.ts`).
Tohumlu kökte gezinme, bildirim ve içerik alanı yardımcıları `tests/e2e/yardimci/ekran.ts`tedir.

### Ekran ve düğme taraması

İki tarama aracı uygulamayı gerçek Electron penceresinde, tohumlu şablon kökle açar ve bütün yönetici sayfalarını
gezer. Ayrı Playwright ayarıyla koşar (`playwright.tarama.config.ts`, dosyalar `tests/e2e/tarama/*.tarama.ts`);
`npm run e2e` bunları koşmaz. İkisi de birkaç dakika sürer ve geçici kök dışında hiçbir şeye yazmaz.

- `npm run ui:tara` — ekran taraması: her sayfayı 1024×640 ve 1280×800 pencere boyunda açar, ekran görüntüsü alır;
  yatay taşma, başlık (h1) sayısı, adsız kontrol, konsol ve sayfa hatası 0 olmalıdır. Başlık sıçraması ve küçük
  dokunma hedefi bilgi olarak yazılır.
- `npm run ui:dugme` — düğme taraması: her sayfada sekmeleri, düğmeleri ve diyalog içindeki kontrolleri tıklar
  (yıkıcı eylemler ve "Şimdi kilitle" tıklanmaz); ölü düğme, sayfa hatası ve beklenmeyen 4xx / 5xx yanıtı 0 olmalıdır.
- `TARAMA_TEMA` — `acik` (varsayılan) ya da `koyu`; tarama bu temada koşar.
- `TARAMA_CIKTI` — aracın çıktı klasörünü değiştirir (göreli yol bu klasöre göre çözülür). Varsayılanlar:
  ekran taraması `.bin/tarama-cikti/ekran/<tema>/` (ekran görüntüleri, `metrics.json`, `ozet.txt`; değişken
  verilirse `<TARAMA_CIKTI>/<tema>/`), düğme taraması `.bin/tarama-cikti/dugme/` (`dugme.json`, `ozet.md`).
  Playwright'ın kendi çıktısı `.bin/tarama-cikti/_playwright/`.

Disk şifrelemesi geliştirme bilgisayarında kapalı olabilir; uçtan uca testler durumu `ILKADIM_DISK_SIFRELEME`
değişkeniyle verir (`src/cekirdek/disk-sifreleme/test-kipi.ts`). Bu değişken yalnız paketsiz kipte okunur.

## Sanal makine kabul turu (yalnız takım lideri koşar)

Paketli program Hyper-V sanal makinesi `IlkAdimDeneme`de (temiz Windows 11, tek kontrol noktası `temiz`) kurulup
sınanır. Makineyi başlatan, durduran ya da kontrol noktasına döndüren komutları yalnız takım lideri koşar; işçi
oturumları yalnız durumu okuyabilir. Çalışma dizini `.bin/vm/` (git dışı): hesap parolası dosyası, koşu günlükleri,
ekran kareleri, sonuçlar. Parola dosyasının içeriği hiçbir çıktıya yazılmaz.

| Araç | Kullanım (`apps/desktop` içinde) |
|---|---|
| `vm-durum.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-durum.ps1` — son satır `VM_DURUM ad=… durum=… kontrolNoktalari=…` (yalnız okur) |
| `vm-kabul.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-kabul.ps1 -Senaryo <K-1 … K-23 \| hepsi>`; K-24 `hepsi`nin dışındadır, yalnız adıyla koşar: `-Senaryo K-24 -TabanKurucu <IlkAdim-Kurulum-a.b.c.exe yolu> -HedefSurum <a.b.c>` (yanlış çift `KABUL_HATA k24-parametreleri`); K-25 de `hepsi`nin dışındadır: `-Senaryo K-25 [-Tur <1 … 20>]` (verilmezse 5 tur; yanlış değer `KABUL_HATA k25-parametreleri`) — her senaryo `temiz`den başlar, sonunda makine kapatılıp `temiz`e döndürülür; son satır `KABUL senaryo=<ad> sonuc=<gecti\|kaldi> sureSn=<n>`, sonuç `.bin/vm/sonuc/<senaryo>.json`. Süre sınırı senaryo başına 25 dk (K-21 40, K-22 45, K-25 60), `hepsi` 300 dk; tam tur yaklaşık 130 dk sürer, en az 11 GB boş bellek ister ve 22:45 – 00:00 arasında başlatılmaz. Kurucunun adı `package.json` sürümünden üretilir; K-17 için önce `npm run paket-sonraki`, K-18, K-19 ve K-23 için sırasıyla `npm run paket-goclu`, `npm run paket-bozuk` ve `npm run paket-yavas` (eksikse koşu makineye dokunmadan `onkosul …-kurucu-yok` ile durur) |
| `vm-kur.ps1` | Makineyi Windows 11 görüntüsünden baştan kurar ve `temiz` kontrol noktasını alır (`-Yeniden`, `-Devam`, `-YalnizHazirla`); aşama süreleri `.bin/vm/d5-vm.json` |
| `iso-yaz.ps1` | Bir klasörden yanıt dosyasını taşıyan ISO yazar (`vm-kur.ps1` çağırır) |
| `autounattend.sablon.xml` | Katılımsız Windows kurulumunun yanıt dosyası şablonu (`vm-kur.ps1` doldurur) |
| `misafir-taban.ps1` | Kurulumdan sonra misafirin durumunu yalnız okur (`vm-kur.ps1` gönderir) |
| `vm-sil.ps1` | Makineyi, diskini ve klasörünü siler; `-Onay` olmadan silmez (`-WhatIf` yalnız yazar). Geri alınamaz |
| `vm-geri-al.ps1` | Makineyi elle `temiz` kontrol noktasına döndürür (makine kapalı kalır) |
| `vm-ortak.ps1` | Ortak sabit ve yardımcılar (tek başına koşulmaz) |
| `misafir-senaryo.ps1` | Misafirde koşan alt komutlar (hazırlık, zamanlanmış görevler, günlük ve dosya okuma — `ozet` ile bütün dosyanın SHA-256'sı, bayt bayt indirme için —, veri kökü ve `C:\IlkAdimDeneme` altında klasör özeti, port / süreç / güvenlik duvarı ölçümleri, standart hesap açma; Y8-6'dan beri klasör özeti kurulum klasörünü, güncelleme önbelleğini ve nişan klasörünü de okur, her dosyanın boyutunu ve SHA-256'sını verir, klasör bağlantısının içine inmez; `kurulum-izleri` kurulum klasörünü, kısayolu, önbelleği ve lisans notunu yalnız okur). Saati ileri alan `saat-ilerlet` (önce saat eşitleme hizmetlerini devre dışı bırakıp durdurur), ağ bağdaştırıcılarını açıp kapatan `ag`, kurucuyu ya da kaldırıcıyı çalıştıran `kur-etkilesimli` / `kaldir` / `kaldir-sessiz` / `guncelle` ve veri köküne klasör bağlantısı kuran `baglanti-kur` yalnız misafirde iş görür: bilgisayar adı `ILKADIM-DENEME`, donanım modeli `Virtual Machine` ve Hyper-V misafir anahtarı birlikte sağlanmazsa hiçbir şeye dokunmadan `misafir-degil` hatası döner |
| `misafir-surucu.ps1` | Pencereyi Windows'un erişilebilirlik arayüzüyle (UI Automation) süren sürücü; klavye ya da fare benzetimi yok. Tek istisna: saat alanı UI Automation ile dolmadığı için yalnız uygulamanın kendi penceresine, yalnız bu alan için karakter iletisi (`WM_CHAR`) gönderilir (`Saat-Yaz`). Kurucu ve kaldırıcı adımları (`ileti`, `metin-oku`, `kimlik-bas`) öğeyi kimliğiyle bulur (iki düğmeli kutuda Tamam 1, tek düğmeli kutuda Tamam 2, Evet 6, Hayır 7, lisans metni 1000, ileti metni 65535; kutunun türünü `adim-uret.ts` `installer.nsh`teki `MessageBox` bayrağından doğrular) ve düğmeye pencereye komut iletisi (`WM_COMMAND`) göndererek basar — ikinci onaylı istisna (2026-12-18): ileti yalnız kurucunun ve kaldırıcının kendi penceresine gider, bu bilgisayarın klavyesine ya da faresine gitmez; `PostMessage` sürücüde yalnız bu iki istisnada geçer (`tests/vm-betik-bekcisi.test.ts`, `tests/e2e/surucu-y7.spec.ts`); pencereler `-SurecAdi` ile verilen kurucu (`IlkAdim-Kurulum-<sürüm>`) ya da kaldırıcı kopyası (`IlkAdimKaldirici`) sürecinden aranır |
| `adim-uret.ts` | Sürücünün adım listelerini uygulamanın kendi metin sabitlerinden üretir: `node arac/vm/adim-uret.ts <çıkış klasörü>` |
| `tur-beklenen.json` | 31 adreslik ekran turunun beklenen başlıkları |

Senaryolar: K-1 kurulum · K-2 ilk açılış · K-3 ekran turu · K-4 kapat ve yeniden aç · K-5 program açıkken Windows
oturumunun kapanması: geçme koşulu veritabanının temiz duruşudur (program yeniden açılmadan önce `temiz-durus` —
`pg_controldata` `shut down`, `pg.log`da hızlı kapanış ve `database system is shut down`, `postmaster.pid` yok — ve
`nobetci-kaydi` — yardımcı günlüğünde `boru-yazildi` ve `pid-kalkti`; ayrıca `nobetci-calisiyor`, `oturum-kapandi`,
`surec-kalmadi`, `oturum-sonu`, ardından `kilit-parola-okul-adi` ve `kurtarmasiz-acildi`) · K-6 zorla öldürme · K-7
sertleştirme · K-8 yönetici olmayan hesap · K-9 program açıkken bilgisayarı yeniden başlatma (`yeniden-` önekli
ölçütler) ve ardından kapatma (`kapat-` önekli ölçütler); her birinde `temiz-durus`, `nobetci-kaydi`, `kilit-panel`,
`kurtarmasiz-acildi` · K-10 dosya, PDF ve tanılama: yüklenen belge ve fotoğraf veri kökünde, "Görüntüle" geçici kopyası
`%PDF-` ile başlar, liste PDF'i `%PDF-` … `%%EOF`, öğrenci sayfasında kaldırılan fotoğraf diskte yok, tanılama dosyasının ilk satırı doğru ve
içinde bilgisayar adı, Windows hesap adı, okul ve öğrenci bilgisi yok (aranan değerler çıktıya yazılmaz; yalnız
bulundu / bulunmadı), kapanışta geçici klasör boş · K-11 internet açıkken kura: tören saati gerçek zamanda beklenir
(bekleme 10 dakikalık boşta kilidini aşar; kilit günlükte görülür ve bulunulan sayfada açılır), Sahne kilitten sonra açılır ve ikinci
pencerede sonucu gösterir, tutanak PDF'i, yalnız `127.0.0.1` dinlenir, güvenlik duvarı kuralı yok (saate ve
ağa dokunulmaz) · K-12 internetsiz: panel açılır açılmaz ağ kapatılır, 31 ekranlık tur önce ağ kapalı sonra ağ açık
koşar; iki tur adres, başlık, hata durumu ve metin sayısında aynıdır, ağ kapalı tur en çok 1,5 kat sürer; ardından ağ
kapalı kura (saat +12 dk: "ulaşılamadı" iletisi, saat +11 dk: salon yoluyla çekim, tutanak PDF'i; her sıçrama boşta
kilidini tetikler, kilit günlükte görülüp bulunulan sayfada açıldıktan sonra tören adımı koşar) · K-13 saat ileri:
en kısa saklama süresiyle (1 ay) arşivlenen öğrenci, program kapalıyken ağ kapatılır (Windows saati internetten geri
alır) ve misafir saati saklama süresi + 1 ay (her ay 31
gün) ileri alınır; açılışta üç gece işi birer kez koşar, belge ve fotoğraf onaydan ÖNCE diskte ve onaydan sonra yok,
günlükte tek `imha-onay`, aynı gün ikinci açılışta gece işi yok. K-5 ve K-9'da yeniden açılışın süresi de geçme
koşuludur (`arka-uc-hazir` kaydında `sureMs` < 5000). PDF'ler ve tanılama dosyası `.bin/vm/sonuc/` altına iner.
Y8-6 senaryoları: K-14 elle kurulum: lisans sayfasının metni kimliğiyle okunur
(`lisans.txt`in ilk satırı ve kişisel verilerin korunması cümlesi), kabul düğmesine basılır, çıkış kodu 0, program
kendiliğinden açılmaz, `UCUNCU-TARAF-LISANSLARI.txt` kurulum klasöründe ve 100 KB'tan büyük · K-15 olağan kaldırma:
program açıkken kaldırıcı hiçbir şey silmez (çıkış kodu 2, kurulum klasörünün özeti aynı, veri kökünün üst düzey
girdileri aynı ad kümesi — açık program dosya devrettiği için yalnız üst düzey karşılaştırılır); kapalıyken önbellek doludur, kaldırma sonrası kurulum klasörü, Başlat menüsü kısayolu ve önbellek yok, veri
kökünün özeti birebir aynı, son ileti veri kökünü söyler; yeniden kurulunca aynı parola, kayıt yerinde, kurtarmasız
açılış · K-16 "verileri de sil": veri köküne iki klasör bağlantısı (hedef `C:\Users\Public\baska\nisan`); önce Evet /
Hayır turu veri kökünü değiştirmez, yeniden kurulumdan sonra iki onayla veri silinir: üst düzeyde yalnız `yedekler` kalır,
özeti aynı ve en az bir `.ilkyedek` var, nişan dosyası aynı · K-17 güncelleme: sonraki sürümün kurucusu güncelleyicinin
bayraklarıyla, ileti kutusu çıkmadan çalışır, program kendiliğinden açılır, günlükteki son `acilis` kaydı yeni sürümü
yazar, `dosyalar` önceki her dosyayı taşır, kapanıştan sonra `yedekler`de yedek vardır ve eksilen eski yedeğin yerinde
daha yeni bir yedek durur (bilgisayarda her günün son yedeği tutulur), önbellek durur; ardından sessiz kaldırma (ileti yok, çıkış kodu 0,
veri kökü aynı). Kurucu ve kaldırıcı misafirde etkileşimli oturumdaki bir görevden başlar; kaldırıcı
`C:\IlkAdimDeneme\durum\IlkAdimKaldirici.exe` adıyla kopyalanıp `_?=<kurulum klasörü>` ile çalışır (gerçek çıkış kodu
okunur). Kurucu ve kaldırıcı adımlarında sürücü, metni doğruladıktan sonra ve düğmeye basmadan önce yalnız o
pencerenin görüntüsünü alır (`PrintWindow`; pencere başka pencerelerin arkasında kalsa da tamdır, odak değişmez;
`ekran` alanı yalnız lisans sayfası, şablon sorusu ve M2 iletilerinde; parola ya da kurtarma anahtarı
gösterebilen adımda yok); görüntüler `.bin/vm/sonuc/<senaryo>-ekran-<sürücü koşusu>-<ad>.png` olarak iner, kanıttır, geçme
koşulu değildir. K-14 … K-17 sanal makinede ilk kez 2026-12-20'de koşuldu. Tuş benzetimi yasağının tek istisnası (kullanıcı
onayı, Y8-6): `vm-kur.ps1`in `Tus-Bas` işlevi Windows kurulumunun "bir tuşa basın" ekranına Hyper-V'nin sanal klavyesiyle
(`Msvm_Keyboard`) Enter gönderir; tuş bu bilgisayarın klavyesine değil yalnız sanal makineye gider ve öbür on bir betik
sanal klavyeyi anmaz (`tests/vm-betik-bekcisi.test.ts`).

Y8-10 senaryoları (hepsinde ayrıca `uac-istemi`: yönetici izni istenmez; K-18 – K-21 ve K-24'te `dosyalar-ayni`: `dosyalar`
klasörünün özeti aynı):

- **K-18 migration'lı güncelleme:** göçlü kurucu güncelleyicinin bayraklarıyla çalışır; `guncelleme` (çıkış kodu 0, ileti yok,
  yeni sürüm), `kendiliginden-acildi`, `goc-uygulandi` (`kurulum=mevcut uygulanan=3`), `goc-yedegi` (günlükte ve diskte bir
  tane), `kayit-yerinde`, `yedekler-korundu`; sonraki açılışta `goc-kalmadi` (`uygulanan=0`).
- **K-19 bozuk güncellemeden dönüş** (`docs/runbooks/yedek-ve-geri-yukleme.md`): migration hata verir, `hata-ekrani` ve
  yeniden açılışta `hata-ekrani-yeniden` gelir; `tanilama-dosyasi` kişi ve bilgisayar bilgisi taşımaz; taban sürüm üstüne
  kurulur (`taban-kurulum-kodu` 0, `taban-surumu`), veri programdan yeni olduğu için `hata-ekrani-taban` gelir; `donus-yedegi`
  (göç öncesi tek yedek), `geri-yukle`, `goc-kalmadi`, `kayit-yerinde`.
- **K-20 yedekten temiz makineye:** ilk makinede `yedek-al` ve `yedek-boyutu`; ikinci temiz makinede `yedek-ozeti-ayni`,
  `parola-ekrani-devamsiz` (dosya seçilince parola ekranı ayrı "Devam" olmadan gelir), `yedekten-kur`, `yedek-klasoru-soruldu`,
  `kayit-yerinde`, `kurulum-kimligi-farkli`.
- **K-21 acil durum zinciri, iki yönde** (`docs/runbooks/acil-durum-provasi.md`): okul makinesi `okul-gecici` adlı geçici
  kontrol noktasında saklanır (yalnız bu senaryoda alınır, sonunda silinir). Evde yedekten kurulur: `ev-okul-verisi`,
  `ev-ikinci-ogrenci`, `ev-kopya-kapat`, `ev-kopya-kullanilamaz` (kapatılan kopya arka ucu başlatmaz). Okulda
  `ev-yedegi-yukle`, `guvenlik-yedegi-once` (geri yüklemeden önce yedek alınır), `geri-yukleme-tamam`, `okulda-iki-ogrenci`.
- **K-22 disk şifrelemesi açık makine:** `disk-sifrelendi` (`birim=FullyEncrypted koruma=On`), `windows-degeri` 1,
  `saglik-gir`, `saglik-sayfalari-kilitsiz` (gezilen hiçbir sağlık sayfası "kilitli" çizilmez), `gunluk-disk-durumu` (her
  kayıt açık). Şifreleme komutları yalnız misafir betiğinde ve misafir ölçütünün arkasındadır; bu bilgisayarda koşmaz.
- **K-23 iş ortasında elektrik kesintisi, iki kez.** (1) Yavaş kurucunun migration'ı sürerken: kesintiden önce kurulum
  klasörünün dosyaları diske yazdırılır (`kurulum-dosyalari-diske-yazildi`; Windows bu dosyaları gecikmeli yazar),
  `kesinti-goc-icinde`; arayüz dosyalarının kesinti öncesi ve sonrası özeti karşılaştırılır
  (`kesinti-sonrasi-program-dosyalari`); sonra `goc-uygulandi` (`uygulanan=1`), `yeni-surum`, `goc-sonrasi-kayit`,
  `goc-sonrasi-dosyalar-ayni`. (2) Geri yükleme sürerken: `kesinti-geri-yukleme-icinde`, `kesinti-sonrasi-acildi`,
  `veri-karismadi` (veri bütünüyle eski ya da bütünüyle yeni), `yarim-klasor-yok`. Kesintiden sonraki iki kilit açılışı
  "Yedekler nereye kopyalansın?" sorusunu tanır (`goc-sonrasi-yedek-sorusu`, `kesinti-sonrasi-yedek-sorusu`: soru geldiyse o
  açılışta `yedek-ayari-bozuk` kaydı vardır, gelmediyse yoktur; adım dosyaları `kilit-acilir.json`, `yedek-sorusu.json`,
  `panel-bekle.json`).
- **K-24 gerçek adresten güncelleme** (`hepsi`nin dışında; kaynak depoda yayımlanmış sürüme bağlıdır): taban kurucu
  kurulur, `ag-acik`. Hedef tabandan büyükse `guncelleme-kur`, `kendiliginden-acildi`, `guncelleme-kurulum-adimlari` (yedek,
  durdurma, kurucu tamam), `guncelleme-yedegi`, `kurtarmasiz-acildi`, `kayit-yerinde`. İki yönde de `acilis-surumu` (hedef
  sürüm), `denetle-guncel`, `denetim-sonucu-guncel`, `reddedilen-istek-yok` (0).

Y9-1c senaryosu:

- **K-25 istek yükü altında bilgisayarı kapatma** (`hepsi`nin dışında, yalnız adıyla): her turda PostgREST sürekli istek
  yanıtlarken Windows kapatılır. Tur başına (`tur<i>-` önekli) `yuk-ulasti`, `temiz-durus`, `nobetci-kaydi`, `cokme-kodu`
  (`pg.log`da `0xC000026B` sayısı 0: kapanışta hiçbir PostgreSQL alt süreci bu kodla ölmez), `kilit-panel`,
  `kurtarmasiz-acildi`. Her turun günlükleri `K-25-tur<i>-pg.log` ve `K-25-tur<i>-nobetci.log` adıyla iner.

Ölçülen süreler (sn): tam tur 2026-12-22, `hepsi`, toplam 7802 (yaklaşık 130 dakika) — K-1 85 · K-2 153 · K-3 272 · K-4 184 ·
K-5 259 · K-6 182 · K-7 185 · K-8 185 · K-9 272 · K-10 288 · K-11 1048 · K-12 619 · K-13 376 · K-14 103 · K-15 335 · K-16 256 ·
K-17 302 · K-18 296 · K-19 395 · K-20 402 · K-21 597 · K-22 222, hepsi geçti. K-23 o turda kaldı (betiğin ölçmediği iki yan
etki); betik uyarlandıktan sonra tek başına 590 sn'de geçti. K-24 2026-12-23'te eski dağıtım deposundan iki yönde geçti: taban 0.9.0 ile hedef 0.9.0
236, hedef 0.9.1 350. K-5'te açılış süresi 4896 ms ölçüldü (sınır 5000 ms).

Sürücü sanal makineye gitmeden
önce geliştirme bilgisayarında, paketlenmemiş uygulamaya karşı doğrulanır: `tests/e2e/surucu.spec.ts`; K-10 … K-13
adımlarının provası `tests/e2e/surucu-y7.spec.ts`. Ölçüm sonuçları Y6-8 kartının koşu kaydında ve aşama planındadır;
Y7 senaryolarınınki Y7-10, Y8-10 senaryolarınınki Y8-10 kartının koşu kaydındadır.

## Çalışma kuralları (bu klasör)

- TypeScript; göreli ithaller `.ts` uzantısıyla; `enum`, `namespace` ve kurucu parametre özelliği yok.
- Yeni npm paketi eklenmez (12 paket `tests/paket-bekcisi.test.ts` ile kilitli); gerekiyorsa önce kullanıcıya sorulur.
- Günlüğe ve hiçbir çıktıya parola, kurtarma anahtarı, belirteç ya da kişisel veri yazılmaz.
- Kullanıcıya görünen ana süreç metinleri yalnız `src/mesajlar/ana.ts`ten gelir.
- Uygulama kilidini ya da sağlık kilidini atlatan ortam değişkeni, komut satırı argümanı ya da gizli köprü yazılmaz.
