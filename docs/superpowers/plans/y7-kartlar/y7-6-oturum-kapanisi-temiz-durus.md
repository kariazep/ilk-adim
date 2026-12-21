# Y7-6 — Windows oturum kapanışında veritabanının temiz duruşu

> **DURUM:** EVRE A BİTTİ 2026-12-15 (P1, P2 kabul; 18 / 18 döngü ölçüldü — "Koşu kaydı"). **K-Y7-27 = (a)**
> 2026-12-15, kullanıcı "Önerinle devam edelim": derlenmiş küçük yardımcı program. **EVRE B ONAYLI 2026-12-15** —
> kullanıcı "Evet, onaylıyorum" ("Evre B" bölümü: dört paket P3 – P6, iki dalga; sonunda sanal makine koşuları).
> **KOŞU BİTTİ 2026-12-15:** dört paket kabul edildi (bir geri gönderim: P5), kapanış kapıları yeşil, sanal makinede
> K-5, K-9 ve `hepsi` (9 / 9) geçti — üç tetikte de veritabanı temiz durdu, sonraki açılış kurtarmasız (ayrıntı "Koşu
> kaydı"). **KAPANDI 2026-12-15:** kullanıcı onayıyla ("Evet, commit at") tek yerel commit `7d5a4861`; push Y7
> kapanışında.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-6 satırı, K-Y7-12, "Eldeki
> olgular" tablosunun "Windows oturum kapanışı" satırı). **Devir:** K-Y6-26 (Y6-8 kartı
> `docs/superpowers/plans/y6-kartlar/y6-8-paket-vm-kabul-kapanis.md`, "K-Y6-26" ve "B-8'in kök nedeni" maddeleri).

**Hedef:** Program açıkken Windows oturumu kapatıldığında, bilgisayar yeniden başlatıldığında ya da kapatıldığında
veritabanı düzgün kapanır; sonraki açılış kurtarma yapmadan, olağan sürede gelir. Bu sağlanamıyorsa neden
sağlanamadığı ölçümle gösterilir ve karar kullanıcıya taşınır (K-Y7-12).

**Yaklaşım:** Önce ölç, sonra yaz. Evre A'da ürün koduna dokunulmaz: sanal makinede, ürünün ana sürecini taklit eden
küçük bir "nöbetçi" betiği altı aday yolu üç kapanış türünde dener ve her biri için "veritabanı temiz durdu mu"
sorusunu PostgreSQL'in kendi kayıtlarından yanıtlar. Aynı evrede, bundan bağımsız olarak, eşzamanlı koşuda ara sıra
düşen iki süreç testi sağlamlaştırılır. Evre B'de ölçümün gösterdiği yol ürüne yazılır.

---

## Kanıt (lider ölçümü, 2026-12-15, HEAD `f6990357`)

**Bugünkü ürün**

- PostgreSQL `pg_ctl start` ile başlar, `pg_ctl stop -m fast` ile durur
  (`apps/desktop/src/cekirdek/surec/postgres.ts`, `baslat` ve `pgCtlDurdur`). `pg_ctl`, `calistirDosyaya` ile açılır:
  `spawn(exe, argumanlar, { windowsHide: true, stdio: ['ignore', fd, fd] })` (`surec/ortak.ts`).
- PostgREST doğrudan `spawn(postgrestExe, [], { windowsHide: true, stdio: ['ignore', fd, fd] })` ile açılır
  (`surec/postgrest.ts`, `baslat`).
- Oturum sonu işleyicisi yalnız günlüğe `oturum-sonu { olay, nedenler }` yazar ve `app.quit()` çağırır
  (`apps/desktop/src/ana/giris.ts`, `query-session-end` / `session-end`); durdurma denemez.
- Electron 45 arayüzünde kapanış sırasını değiştiren bir çağrı yok (`node_modules/electron/electron.d.ts` içinde
  yalnız `query-session-end` ve `session-end` olayları bulundu).

**Y6-8'de sanal makinede ölçülenler (özet; ayrıntı Y6-8 kartında)**

- Oturum sonu sorusundan en çok 215 ms sonra 13 `postgres.exe` ve `postgrest.exe` birlikte yok oldu; `pg.log`da
  `received fast shutdown request` satırı yok; sonraki açılış kurtarmayla 7,2 – 8,5 sn (olağan 1,6 sn). Veri beş
  koşunun beşinde yerinde.
- Oturum sonu başladıktan sonra yeni süreç başlatılamıyor (`pg_ctl.exe` çıkış kodu 3221225794).
- İşaret borusu (`\\.\pipe\pgsignal_<süreç numarası>`, tek bayt 2 = hızlı kapanış) süreç başlatmadan çalışıyor; ama
  ürünün ana sürecinden gönderildiğinde yarışı kazanamadı (istek gitti, süreçler 215 ms içinde sonlandı).

**Bu kart için ana makinede ölçülenler** (ölçüm betiği lider scratchpad'inde; geçici küme, konsolu olmayan bir
ebeveyn süreçten — Electron ana süreci gibi)

| Başlatma biçimi | Konsol sayısı | Küme açıldı | Temiz durdu |
| --- | --- | --- | --- |
| Bugünkü: `pg_ctl start`, `windowsHide` | 1 (bütün süreçler paylaşır) | evet | evet (`pg_ctl stop`) |
| `pg_ctl start`, `detached` + `windowsHide` | 1 (`cmd.exe` yeni konsol alır) | evet | evet (`pg_ctl stop`) |
| `postgres.exe` doğrudan, `detached` + `windowsHide` | 5 (ana süreç konsolsuz; beş yardımcı sürecin her biri kendi konsolunu alır) | evet | evet (işaret borusu, 259 ms) |
| `postgres.exe` doğrudan, yalnız `windowsHide` | 1 | evet | evet (`pg_ctl stop`) |

- **Sonuç:** Node'un sunduğu iki başlatma seçeneği (`windowsHide`, `detached`) PostgreSQL süreçlerini konsoldan
  ayırmıyor. "Yalnız başlatma biçimini değiştirerek" çözüm beklenmiyor; yine de sanal makinede bir kez ölçülecek.
- `postgres.exe` ve `pg_ctl.exe` konsol alt sistemli (PE başlığında alt sistem alanı 3), imzasız
  (`Get-AuthenticodeSignature` → `NotSigned`). `postgrest.exe` de konsol alt sistemli ve imzasız.
- `postgres.exe` doğrudan başlatılabiliyor (`-D <küme> -p <port>`), işaret borusuyla temiz duruyor.
- Sanal makine: `VM_DURUM ad=IlkAdimDeneme durum=Off kontrolNoktalari=temiz`. Koşucunun yardımcıları
  `apps/desktop/arac/vm/vm-kabul.ps1` içinde (ortak dosyada değil); misafir komutları
  `arac/vm/misafir-senaryo.ps1` dağıtıcısında (`gorev-kaydet`, `cmd-yaz`, `olay-bekle`, `oturum`, `oturum-surec`,
  `surec-izle`, `yeniden-baslat`, `dosya-oku`, `hazirlik`, `durdur`). `surec-izle` komutu `adlar`, `cikti`,
  `pidDosyasi` parametrelerini alıyor.
- Bekçi `apps/desktop/tests/vm-betik-bekcisi.test.ts` klasörde tam altı betik bekliyor ("beklenen altı betik
  vardır"); yeni betik eklenince bu iddia değişir.

**Oynak iki test**

- `tests/surec-postgrest.test.ts` — "önceki koşudan kalan postgrest.exe yeni baslat çağrısında sonlandırılır":
  2026-12-11'de tam koşuda bir kez düştü (`surecCanliMi(eskiPid)` `true`), tek başına 8 / 8.
- `tests/surec-postgres.test.ts` — "yetim sunucu (önceki süreç durdurmadan çıktı) …": 2026-12-15'te Docker yığını
  açıkken tam koşuda bir kez düştü (eski postmaster'ın öldüğü denetlenirken numara canlı göründü), tek başına üç kez
  geçti.
- İkisi de aynı kalıbı kullanıyor: eski sürecin öldüğünü çıplak süreç numarasıyla (`surecCanliMi(pid)`) sınıyor.
  Aynı dosyadaki bir yorum, Windows'un çıkmış bir sürecin numarasını başka sürece yeniden verebildiğini zaten
  söylüyor. **Lider varsayımı (kanıtlanacak):** eski süreç ölüyor, numarası hemen başka bir sürece (çoğu kez yeni
  başlatılan sunucuya) veriliyor ve test bunu "eski süreç yaşıyor" diye okuyor. Aynı olay bu dosyada daha önce
  ölçüldü: Y6-4 kartı "bayat postmaster.pid (ölü süreç numarası)" testinde numaranın paralel koşan başka bir
  PostgreSQL'e yeniden verildiğini kaydetti ve o testi sağlamlaştırdı (`4_000_001`). Aşama planının andığı "bayat
  süreç numarası testi" odur ve kapalıdır; bu koşunun işi aynı kalıbı hâlâ taşıyan yukarıdaki iki testtir.

---

## Kullanıcı kararları

Evre A için yeni karar gerekmiyor (K-Y7-12 yolu belirliyor). **K-Y7-27** Evre A bittiğinde sorulacak: ölçümün
gösterdiği yollardan hangisi ürüne yazılsın (ya da kurtarmayla açılış kabul edilsin mi).

- **K-Y7-27 = (a) derlenmiş küçük yardımcı program** (2026-12-15, kullanıcı: "Önerinle devam edelim"). Sunulan öbür
  yollar: (b) Windows'un PowerShell'iyle çalışan yardımcı betik, (c) ana sürece yerel çağrı paketi (yeni npm
  bağımlılığı; ölçülmedi), (d) bugünkü davranışı kabul. Yeni npm paketi eklenmez.

## Lider kararları

- **G1 — Ölçüm ürünü değil, taklidini kullanır.** Evre A'da program kurulmaz. Sanal makineye yalnız PostgreSQL
  ikilileri kopyalanır; ana sürecin yerini gizli pencereli bir "nöbetçi" betiği tutar. Gerekçe: aşama planı Evre
  A'da ürün kodu istemiyor; paketli programda Node kipi kapalı (sigorta). Taklidin ürünle aynı davrandığı ilk iki
  adayla sınanır: ikisi de Y6-8'de üründe ölçülen sonucu (temiz durmaz) vermelidir.
- **G2 — Her döngüde tek aday.** Soruyu bekleten bir nöbetçi öbür adayların süresini değiştirir; adaylar aynı
  oturumda yan yana ölçülmez.
- **G3 — "Temiz" tanımı PostgreSQL'in kendi kaydıdır.** Kapanıştan sonra, küme yeniden başlatılmadan ÖNCE
  `pg_controldata` çıktısında `Database cluster state: shut down` VE kapanış aralığında `pg.log`da
  `database system is shut down`. İkisinden biri yoksa `temiz=hayir`.
- **G4 — Kabul koşucusuna Evre A'da dokunulmaz.** `vm-kabul.ps1` ve `misafir-senaryo.ps1` değişmez; ölçüm kendi
  koşucusunu getirir ve ihtiyaç duyduğu birkaç yardımcıyı kendi içinde taşır. Gerekçe: sekiz kabul senaryosu Evre
  B'de gerileme ölçüsü olarak aynen gerekli.
- **G5 — Evre B her durumda kullanıcıya gelir.** Paketsiz bir yol temiz duruşu sağlasa da ürüne yazmadan önce
  sonuç tablosu, önerilen yol ve Evre B paketleri onaya sunulur (dosya listesi bugün bilinmiyor).
- **G6 — Program dosyasını değiştiren aday yalnız ölçülür.** "Pencereli" aday `postgres.exe`nin bir KOPYASINDA
  alt sistem alanını değiştirir; kopya yalnız misafirde (işçinin ana makine denemesinde geçici klasörde) yaşar.
  `apps/desktop/.bin/postgresql` altındaki hiçbir dosya değişmez.
- **G7 — Oynak testlerde ürün koduna dokunulmaz.** Varsayım doğruysa kusur testtedir. İşçi ürün kusuru bulursa
  durur ve lidere yazar.

---

## Arayüzler (paketler arası; önceden sabit)

P1 ve P2 birbirinden hiçbir şey istemez. Lider P1'in iki betiğini aşağıdaki sözleşmeyle koşar.

### A1 — Adaylar (P1)

| Ad | PostgreSQL nasıl başlar | Nöbetçi oturum sonunda ne yapar |
| --- | --- | --- |
| `bugun` | `pg_ctl -D <küme> -l <pg.log> -o "-p <port>" -w -t 60 start`, gizli yeni konsol (ürünle aynı) | yalnız kayıt yazar |
| `boru` | `bugun` ile aynı | işaret borusuna 2 yazar; `postmaster.pid` kalkana dek en çok 4 sn yanıtı bekletir |
| `oncelik-boru` | `bugun` ile aynı | `boru` ile aynı; ayrıca açılışta `SetProcessShutdownParameters(0x3FF, 0)` çağırmıştır |
| `konsolsuz-boru` | `postgres.exe -D <küme> -p <port>` doğrudan, `DETACHED_PROCESS` ile; çıktı devralınan dosya tutamacına | `boru` ile aynı |
| `pencereli-boru` | alt sistemi 2 yapılmış `postgres.exe` kopyası doğrudan; çıktı devralınan dosya tutamacına | `boru` ile aynı |
| `pencereli-oncelik-boru` | `pencereli-boru` ile aynı | `oncelik-boru` ile aynı |

- Alt sistem alanı: dosyanın 0x3C konumundaki 4 bayt PE imzasının yerini verir; isteğe bağlı başlık imzadan 24 bayt
  sonra başlar (sihirli değer 0x20B olmalı, değilse aday `olculemedi`); alan başlığın 68. baytında 2 bayttır; 3 → 2.
- Doğrudan başlatılan adaylarda günlük `logging_collector` ile DEĞİL, devralınan dosya tutamacıyla yazılır (ürünün
  bugünkü düzeni).

### A2 — Tetikler (P1)

`oturum-kapat` (`shutdown.exe /l`, sonra makine yeniden başlatılıp otomatik oturum beklenir) · `yeniden-baslat`
(`shutdown.exe /r /t 0`) · `kapat` (`shutdown.exe /s /t 0`; makine `Off` olunca ana makineden yeniden başlatılır).
Üçü de etkileşimli oturumdaki bir görevden verilir.

### A3 — Misafir betiği `arac/vm/misafir-oturum-olcum.ps1` (P1)

`-Komut kur | nobetci | durum`, `-Aday <A1 adı>`, `-Kok <klasör>` (misafirde `C:\IlkAdimDeneme\olcum`), `-PgKoku
<ikililerin klasörü>`.

- `kur`: `<Kok>\pg` altında küme kurar (`--locale=C`, `--encoding=UTF8`; yalnız `127.0.0.1`), `pencereli` adaylar
  için ikililerin kopyasını ve değiştirilmiş `postgres.exe`yi hazırlar. Küme zaten varsa bir kez başlatıp
  `pg_ctl stop -m fast` ile durdurur ve `shut down` durumunu doğrular (önceki döngünün izi kalmaz).
- `nobetci`: adayın gerektirdiği biçimde PostgreSQL'i başlatır, port açılınca `<Kok>\hazir` dosyasını yazar, gizli
  bir pencereyle bekler. Pencere `WM_QUERYENDSESSION` ve `WM_ENDSESSION` iletilerini alır ve A1'deki işi yapar.
  Pencere, işaret borusu ve `CreateProcess` çağrıları `Add-Type` ile derlenen C# sınıfındadır; PowerShell betik
  bloğu olay işleyicisi olarak KULLANILMAZ (başka iş parçacığında çalıştırılamaz). Her olay `<Kok>\nobetci.log`
  dosyasına UTC milisaniye damgasıyla, satır satır ve anında yazılır: `basladi`, `hazir`, `soru`, `boru-yazildi` /
  `boru-hatasi`, `pid-kalkti` / `sure-asildi`, `bitis`.
  Deneme kancası: `<Kok>\oturum-sonu-dene` dosyası belirirse nöbetçi oturum sonu işini aynen yapar ve çıkar
  (oturum kapatmadan sınamak için).
- `durum`: tek satır JSON yazar — `kumeDurumu` (`pg_controldata`nın `Database cluster state` değeri), `hizliKapanis`,
  `temizKapanis`, `kurtarma` (son başlatmadan bu yana `pg.log`da `received fast shutdown request` /
  `database system is shut down` / `automatic recovery in progress` satır sayıları), `postmasterPid` (dosya var mı),
  `nobetci` (günlük satırları).

### A4 — Ana makine koşucusu `arac/vm/vm-oturum-olcum.ps1` (P1)

`-Aday <A1 adı | hepsi>`, `-Tetik <A2 adı | hepsi>`.

- Bilinmeyen aday ya da tetik: `OLCUM_HATA bilinmeyen-girdi` yazar, makineye dokunmadan 1 ile çıkar.
- Önkoşul: makine `Off`, tek kontrol noktası `temiz`. `Start-VM` dosyada tek işlevde geçer (`kapat` tetiğinden
  sonraki yeniden başlatma da o işlevi çağırır); kontrol noktasına dönüş YALNIZ `finally` bloğundadır (kabul
  koşucusuyla aynı kural). Toplam süre sınırı 60 dakika; aşılırsa kalan döngüler
  `olculemedi` yazılır ve `finally` çalışır.
- Hazırlık: `apps/desktop/.bin/postgresql` klasörünün `bin`, `lib`, `share` altı tek arşivle misafire kopyalanır
  (arşiv `.bin\vm` altında üretilir; `.bin\postgresql` değişmez); `misafir-senaryo.ps1` `hazirlik` çağrılır.
- Her döngü (aday × tetik): `kur` → nöbetçi etkileşimli oturumda görevle başlar → `hazir` beklenir (yoksa döngü
  `olculemedi`) → ekran görüntüsü → oturum 0'da süreç örnekleyicisi (`surec-izle`; `adlar` = `postgres`, `conhost`,
  `powershell`; `pidDosyasi` = `<Kok>\pg\postmaster.pid`) → tetik → oturumun bittiği / makinenin kapandığı beklenir →
  makine geri getirilir → `durum` okunur (küme yeniden başlatılmadan önce) → küme bir kez başlatılıp açılış süresi ve
  kurtarma satırı kaydedilir, sonra temiz durdurulur.
- Çıktı: her döngü için `OLCUM aday=<ad> tetik=<ad> temiz=<evet|hayir|olculemedi> kumeDurumu="<değer>" kurtarma=<n>
  sonrakiAcilisMs=<n>`; sonda `VM_DURUM …` satırı ve en son satır `OLCUM_BITTI dongu=<n> olculemedi=<n> sureSn=<n>`.
  Ayrıntı `.bin\vm\sonuc\oturum-olcum.json` (döngü başına `durum` çıktısı, örnekleyici özeti, ekran görüntüsünün
  yolu). Parola hiçbir çıktıya yazılmaz.

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine
  dokunursun; başka dosya gerekiyorsa ya da brief belirsizse tahmin yürütmez, durur ve lidere sorarsın.
- Depo dosyalarını YALNIZ Edit / Write aracıyla değiştirirsin (var olan dosyada önce Read). Commit atmaz, dal
  değiştirmez, push yapmaz, alt ajan ya da yeni oturum başlatmazsın. `npm install`, `npm run build`, tam `vitest`,
  `npm run e2e`, `npm run duman`, `supabase` komutları ve `graphify update` koşmazsın.
- **Sanal makineye dokunmazsın:** `vm-kabul.ps1`, `vm-oturum-olcum.ps1`, `vm-geri-al.ps1`, `Start-VM`, `Stop-VM`,
  `Restore-VMSnapshot`, `Invoke-Command -VMName` koşulmaz (sanal makine koşusu liderin adımıdır). `vm-durum.ps1`
  okunabilir.
- Paketli program (`IlkAdim.exe`) ve kurucu bu bilgisayarda çalıştırılmaz. `C:\ProgramData\IlkAdim` ve
  `C:\IlkAdimDeneme` altına bu bilgisayarda hiçbir şey yazılmaz; ana makine denemeleri yalnız `%TEMP%` altındaki o
  denemeye ait, yalnız ASCII harfli klasörde yapılır ve deneme sonunda klasör silinir, başlattığın süreçler
  (numarasıyla) durdurulur. `apps/desktop/.bin/postgresql` ve `.bin/postgrest` altındaki dosyalar değişmez.
- Oturumu kapatan, bilgisayarı yeniden başlatan ya da kapatan komut (`shutdown.exe`, `logoff`, `Restart-Computer`,
  `Stop-Computer`) bu bilgisayarda KOŞULMAZ. Disk şifrelemesi durumunu değiştiren komut koşulmaz.
- Şifre, anahtar, jeton hiçbir çıktıya yazılmaz (gerekirse yalnız değişkenin adı). `.env` dosyalarına dokunulmaz.
- Yoruma ve test başlığına satır numarası yazılmaz; atıf simge adıyla yapılır. Yeni npm paketi eklenmez.
- Ters tırnak, dolar işareti ya da ters bölü içeren metin kabuğa satır içi verilmez; betik dosyasına yazılıp koşulur.
- İlkeler: yazmadan önce düşün (varsayımı yaz, emin değilsen sor) · önce sadelik (istenmeyen özellik, soyutlama,
  ayar yok) · cerrahi değişiklik (komşu kod "iyileştirilmez") · hedefe dayalı yürütme (kabul ölçütünü kendin ölç).
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve paketinin hedefli `npx vitest run <dosya>`
  komutlarını koşarsın. Rapor: değişen dosyaların tam listesi · her kabul ölçütü için komut + çıktı özeti · açık
  kalanlar · "Kapsam dışı bulgular".

---

## P1 — Ölçüm araçları (Evre A; efor `high`)

**İş:** A1 – A4'teki iki betiği yazmak ve bekçiyi güncellemek. Ürün kodu yok.

**Dosyalar**

- Yeni: `apps/desktop/arac/vm/vm-oturum-olcum.ps1`, `apps/desktop/arac/vm/misafir-oturum-olcum.ps1` (ikisi de yalnız
  ASCII; açıklamalar İngilizce — klasördeki yeni betiklerin düzeni).
- Değişir: `apps/desktop/tests/vm-betik-bekcisi.test.ts` (betik listesi altıdan sekize; iki yeni ad ASCII listesine;
  `vm-oturum-olcum.ps1` için "kontrol noktasına dönüş yalnız `finally` bloğunda" ve "`Start-VM` tek işlevde"
  iddiaları; var olan iddialar gevşetilmez).
- Okunur, DEĞİŞMEZ: `arac/vm/vm-ortak.ps1` (nokta ile yüklenir), `arac/vm/vm-kabul.ps1` (yardımcıların örneği),
  `arac/vm/misafir-senaryo.ps1` (misafir komutları buradan çağrılır).

**Kabul ölçütleri**

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P1-1 | Bekçi yeşil | `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` → hepsi geçer; betik listesi iddiası sekiz ad içerir |
| P1-2 | İki betik sözdizimi hatasız | her biri için `[System.Management.Automation.Language.Parser]::ParseFile` → hata sayısı 0 (komut ve çıktı raporda) |
| P1-3 | Bilinmeyen girdi makineye dokunmaz | `powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-oturum-olcum.ps1 -Aday yok -Tetik kapat` → `OLCUM_HATA bilinmeyen-girdi`, çıkış 1; ardından `vm-durum.ps1` → `durum=Off kontrolNoktalari=temiz` |
| P1-4 | Misafir betiği ana makinede çalışır (oturum kapatmadan) | altı adayın her biri için `%TEMP%` altında: `kur` → `nobetci` → `hazir` oluşur → `oturum-sonu-dene` kancası → `durum`: `kumeDurumu` `shut down`, `temizKapanis` ≥ 1, `nobetci` satırlarında `boru-yazildi` ve `pid-kalkti` (`bugun` adayında bunlar yok; o adayda küme `pg_ctl stop -m fast` ile durdurulup `shut down` gösterilir) |
| P1-5 | Alt sistem değişikliği yalnız kopyada | P1-4'ten sonra `.bin/postgresql/bin/postgres.exe` özet değeri (SHA-256) öncekiyle aynı; kopyada alt sistem alanı 2 |
| P1-6 | Artık yok | deneme klasörleri silinmiş; `tasklist` içinde bu denemelerden kalan `postgres.exe` yok |
| P1-7 | Kapılar | `npm run typecheck` 0, `npm run lint` 0 |

---

## P2 — Oynak iki süreç testi (Evre A; efor `high`)

**İş:** "Kanıt" bölümündeki iki testin neden düştüğünü kanıtlamak ve testi bu nedene karşı sağlamlaştırmak. Sıra:
önce neden gösterilir (kırmızı), sonra değişiklik yapılır.

**Dosyalar**

- Değişir: `apps/desktop/tests/surec-postgrest.test.ts`, `apps/desktop/tests/surec-postgres.test.ts`.
- Gerekirse değişir: `apps/desktop/tests/yardimci/gecici-kok.ts` (yalnız ortak bir "süreç kimliği" yardımcısı
  eklemek için; var olan dışa aktarımlar değişmez).
- Ürün kodu (`apps/desktop/src/**`) DEĞİŞMEZ (G7).

**Kabul ölçütleri**

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P2-1 | Neden kanıtlı | değişiklikten ÖNCE: iki test ayrı ayrı en az 30'ar kez koşulur (`npx vitest run <dosya> -t "<başlık>"` döngüsü; döngü betiği scratchpad'de); düşüş sayısı ve her düşüşte eski numaranın kime ait olduğu (süreç adı, başlangıç anı) raporlanır. 30 koşuda düşüş yoksa neden başka yolla gösterilir (ör. "sonlandır, hemen yenisini başlat" döngüsünde yeni sürecin eski numarayı kaç kez aldığı) ve bu açıkça yazılır. Varsayım yanlış çıkarsa işçi durur, bulduğunu lidere yazar |
| P2-2 | İddia süreç kimliğine bakar | iki testte "eski süreç öldü" iddiası çıplak numaraya değil numara + başlangıç anına bakar; aynı yardımcının eski süreç yaşarken `true`, öldükten sonra `false` verdiği aynı testte görülür (iddia boş geçemez) |
| P2-3 | Kararlı | değişiklikten SONRA iki test 30'ar kez art arda yeşil; iki dosyanın tamamı (`npx vitest run tests/surec-postgrest.test.ts tests/surec-postgres.test.ts`) üç kez art arda yeşil |
| P2-4 | Kapsam | `git diff --name-only` yalnız bu paketin dosyalarını gösterir; test sayısı azalmaz; hiçbir iddia silinmez |
| P2-5 | Kapılar | `npm run typecheck` 0, `npm run lint` 0 |

---

## Evre B — ürün: yardımcı program "nöbetçi" (ONAYLI 2026-12-15)

**Ne yazılacak (tek cümle):** program açılırken arka planda küçük bir yardımcı program (`ilkadim-nobetci.exe`)
başlar; Windows'a "kapanırken önce bana sor" der; soru gelince PostgreSQL'e hızlı kapanış işaretini yollar ve
veritabanı durana dek (en çok 4 sn) yanıtı bekletir. Ölçülen `oncelik-boru` adayının ürün karşılığıdır; PostgreSQL
dosyaları ve başlatma biçimi DEĞİŞMEZ.

### Kanıt (lider, 2026-12-15 — Evre B için okunanlar)

- Derleyici Windows'un kendisinde var: `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe` ("Visual C# Compiler
  version 14.8.10001.0 for C# 5"). Ölçümde nöbetçinin C# sınıfını derleyen de buydu (PowerShell 5.1 `Add-Type`). Yeni
  araç, indirme ya da npm paketi gerekmez. Çıkan program .NET Framework 4.8 ile çalışır (Windows 11'in parçasıdır).
- Arka uç sırası `src/cekirdek/arka-uc.ts` `arkaUcuBaslat` içinde: disk izleyici → sırlar ve kilit →
  `veritabaniniHazirla` (PostgreSQL'i başlatır, göçleri uygular) → PostgREST → ağ geçidi → zamanlayıcı. Durdurma
  `durduruculer` listesinin tersidir.
- Oturum sonu işleyicisi `src/ana/giris.ts` `oturumSonu`: günlüğe yazar, `app.quit()` çağırır, durdurma denemez.
  Bu davranış Evre B'de de kalır (veritabanını yardımcı durdurmuş olur).
- Yollar `src/cekirdek/yollar.ts` `yollariCoz`: paketli kurulumda ikililer `process.resourcesPath` altında,
  geliştirmede `apps/desktop/.bin` altında. Paket kaynağı beş klasör (`goc`, `postgresql`, `postgrest`, `taklit`,
  `web`): `arac/paket-kurallari.ts` `KAYNAK_ALANLARI` ve `TARAMA_KLASORLERI`, `electron-builder.yml`
  `extraResources`; sayımı `tests/paket-kurallari.test.ts` ("L-1: beş klasör …") ve
  `tests/paket-yerlesim-bekcisi.test.ts` ("S-1: … beş klasör adı …") ölçer.
- `arac/paket-hazirla.ts` başlığı: "Araç hiçbir programı çalıştırmaz; yalnız dosya kopyalar ve okur." Derleme bu
  yüzden ayrı araçtır.
- Kabul koşucusu `arac/vm/vm-kabul.ps1`: senaryolar K-1 … K-8; `Senaryo-K5` bugün temiz duruş İSTEMİYOR (geçme
  koşulu "kurtarmayla-acildi"). Süreç adları `misafir-senaryo.ps1` içinde üç yerde `IlkAdim`, `postgres`,
  `postgrest`. Paket kaynağında `pg_controldata.exe` var (`.bin\kaynak\postgresql\bin`).
- Ölçülen düzenle ürün arasındaki tek fark: ölçümde nöbetçi ayrı bir görevden başladı; üründe Electron ana sürecinin
  çocuğu olacak. Bu fark yalnız gerçek kurulumla sanal makinede ölçülebilir (K-5, K-9).

### Lider kararları (Evre B)

- **G8 — Dil ve derleyici:** yardımcı tek dosyalık C# 5 kaynağıdır; Windows'un kendi `csc.exe`siyle, pencere alt
  sistemli (`/target:winexe`) ve 64 bit derlenir. Gerekçe: ölçülen kodun aynısı aynı derleyiciyle derlenir; C ile
  yazmak Build Tools ortam kurulumu ister.
- **G9 — Derleme ayrı araçtır:** `npm run nobetci-derle` → `.bin\nobetci\ilkadim-nobetci.exe` (`npm run indir`
  gibi bir ön hazırlık adımı). `npm run derle`, `paket-hazirla` ve `paket` derleme yapmaz; `paket-hazirla` dosya
  yoksa `PAKET_HATA nobetci-yok (npm run nobetci-derle)` ile durur.
- **G10 — Yardımcı yoksa ya da başlamazsa program açılır:** günlüğe uyarı düşer, davranış bugünkü gibidir
  (kurtarmayla açılış). Yardımcı hiçbir durumda açılışı ya da kapanışı engellemez.
- **G11 — Yardımcı tek iş yapar:** oturum sonu sorusunda işaret borusuna yazar ve bekler. Veritabanını başka hiçbir
  durumda durdurmaz; ağ, kayıt defteri, başka süreç başlatma yoktur; yazdığı tek dosya kendi günlüğüdür. Üst süreç
  (program) çıkınca kendisi de çıkar.
- **G12 — Oturum sonu işleyicisi değişmez:** `giris.ts`te yalnız "Kapanış" yorumları güncellenir.
- **G13 — Yardımcının günlüğü tanılama dosyasına girmez** (izin listesi değişmez; içinde kişi bilgisi yoktur ama
  Y7-5'in kapsamı büyütülmez).
- **G14 — Kabul:** K-5'in geçme koşulu temiz duruş olur; yeni **K-9** senaryosu yeniden başlatmayı ve bilgisayarı
  kapatmayı ölçer. "Temiz" tanımı G3'tür ve gerçek kurulumun kendi `pg_controldata.exe`siyle okunur.
- **G15 — Ana makinede sınama oturum kapatmadan yapılır:** test, oturum sonu sorusunu (`WM_QUERYENDSESSION`) yalnız
  KENDİ başlattığı yardımcının pencere tutamacına gönderir (süreç numarasından bulunur). Yayın adresi
  (`HWND_BROADCAST`) kaynakta hiç geçmez.

### Arayüzler (Evre B; önceden sabit)

**A5 — Yardımcı program** (P3 yazar; P4, P5, P6 bu sözleşmeye göre çalışır)

- Kaynak `apps/desktop/nobetci/ilkadim-nobetci.cs`; çıktı adı `ilkadim-nobetci.exe`; süreç adı `ilkadim-nobetci`.
- Komut satırı: `ilkadim-nobetci.exe <ustPid> <kumeDizini> <gunlukDosyasi>`. Argüman sayısı üç değilse, `ustPid`
  sayı değilse ya da üst süreç açılamıyorsa çıkış kodu 2.
- Açılışta `SetProcessShutdownParameters(0x3FF, 0)`; gizli, üst düzey (ileti-yalnız OLMAYAN) pencere, sınıf adı
  `IlkAdimNobetci`; ileti döngüsü.
- `WM_QUERYENDSESSION`: `<kumeDizini>\postmaster.pid` ilk satırı okunur. Dosya yoksa hemen TRUE. Varsa
  `\\.\pipe\pgsignal_<numara>` borusuna tek bayt 2 yazılır (`CallNamedPipe`, 1000 ms), sonra dosya kalkana dek 50 ms
  adımlarla en çok 4000 ms beklenir; her durumda TRUE döner (kapanışı engellemez). İleti yeniden gelirse iş yinelenir.
- `WM_ENDSESSION`: yalnız kayıt.
- Üst süreç çıkınca yardımcı 0 ile çıkar; veritabanına dokunmaz.
- Günlük: `<gunlukDosyasi>`, her satır `<UTC ISO, milisaniyeli> <olay> [anahtar=değer …]`, anında diske. Olaylar:
  `basladi ust=<n> oncelik=<evet|hayir>` · `soru` · `kume-calismiyor` · `boru-yazildi ms=<n>` ·
  `boru-hatasi kod=<n>` · `pid-kalkti ms=<n>` · `sure-asildi ms=<n>` · `bitis` · `ust-cikti`. Açılışta dosya 256
  KB'tan büyükse sıfırlanır. Günlüğe yol, ortam değişkeni ya da gizli değer yazılmaz.

**A6 — Derleme aracı ve yol** (P3)

- `arac/nobetci-derle.ts`: `export function nobetciDerle(hedefExe: string): { bayt: number }` (başarısızsa hata
  fırlatır); doğrudan çalıştırılınca `.bin\nobetci` klasörünü silip yeniden üretir (içinde yalnız
  `ilkadim-nobetci.exe`) ve son satıra `NOBETCI_OK bayt=<n>` (çıkış 0) ya da `NOBETCI_HATA <neden>` (çıkış 1;
  `derleyici-yok`, `derleme-hatasi`) yazar. Seçenekler: `/nologo /target:winexe /platform:x64 /optimize+ /debug-
  /warnaserror+`. `package.json` betiği: `"nobetci-derle": "node arac/nobetci-derle.ts"`.
- `Yollar.nobetciExe: string` = `<ikili kökü>\nobetci\ilkadim-nobetci.exe` (paketli: `resources\nobetci\…`;
  paketsiz: `apps\desktop\.bin\nobetci\…`).
- `tests/yardimci/pencere-iletisi.ts`: `export async function oturumSonuSorusuGonder(pid: number): Promise<{ yanit:
  number; ms: number }>` — verilen sürecin üst düzey penceresini bulur, ona `WM_QUERYENDSESSION` gönderir
  (`SendMessageTimeout`, 10 sn), yanıtı ve süreyi döndürür; pencere yoksa hata fırlatır (G15).

**A7 — Ürün bağlantısı ve paket** (P4, P6)

- `src/cekirdek/surec/nobetci.ts`: `export function nobetciBaslat(girdi: { yollar: Yollar; gunluk: Gunluk; ustPid?:
  number }): { pid: number | null; durdur(): Promise<void> }`. Argümanlar: `String(ustPid ?? process.pid)`,
  `yollar.pgKumesi`, `<yollar.gunlukDizini>\nobetci.log`; `windowsHide: true`, `stdio: 'ignore'`. Günlük olayları:
  `nobetci-yok` (uyarı; dosya yok) · `nobetci-baslatilamadi` (uyarı) · `nobetci-basladi { pid }` (bilgi) ·
  `nobetci-cikti { kod }` (uyarı; `durdur` çağrılmadan çıktıysa; yeniden başlatılmaz). `durdur()` süreci sonlandırır,
  çıkışını en çok 5 sn bekler, hata fırlatmaz, yinelenebilir.
- `arkaUcuBaslat`: yardımcı disk izleyiciden hemen sonra, veritabanından ÖNCE başlar (ilk kurulum ve göç sırasındaki
  oturum sonu da kapsanır); durdurucusu `postgres`ten önce listeye girer, yani PostgreSQL'den SONRA durur.
- Paket kaynağında altıncı klasör `nobetci` (yalnız `ilkadim-nobetci.exe`); kurulu üründe `resources\nobetci`.

### Ortak kurallara ekler (Evre B brief'lerine "Ortak kurallar" ile birlikte birebir girer)

- `ilkadim-nobetci.exe` paketli program değildir: ana makinede YALNIZ testte, `%TEMP%` altındaki geçici veri köküyle
  ve testin başlattığı süreç olarak çalışır; test sonunda numarasıyla durdurulur. `csc.exe` (derleyici) çalıştırılabilir.
- Oturum sonu sorusu yalnız `oturumSonuSorusuGonder` ile ve yalnız testin başlattığı yardımcıya gönderilir. Kaynakta
  `HWND_BROADCAST` (0xFFFF) geçmez. Oturum kapatan komutlar yasağı aynen sürer.
- `.bin\nobetci` yalnız `npm run nobetci-derle` ile yazılır. `npm run paket` (kurucu üretimi) ve kurucu koşulmaz.
- UI yok: `frontend-design` becerisi bu koşuda gerekmez.

### P3 — Yardımcı program, derleme aracı ve yolu (dalga 1; efor `high`)

**Dosyalar** — Yeni: `apps/desktop/nobetci/ilkadim-nobetci.cs`, `apps/desktop/arac/nobetci-derle.ts`,
`apps/desktop/tests/nobetci-program.test.ts`, `apps/desktop/tests/yardimci/pencere-iletisi.ts`. Değişir:
`apps/desktop/package.json` (yalnız `nobetci-derle` betik satırı), `apps/desktop/src/cekirdek/yollar.ts` (yalnız
`nobetciExe` alanı), `apps/desktop/tests/yollar.test.ts`. Okunur, değişmez: `arac/vm/misafir-oturum-olcum.ps1`
(ölçülen C# sınıfı — örnek), `tests/yardimci/gecici-kok.ts`.

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P3-1 | Derlenir | `npm run nobetci-derle` → son satır `NOBETCI_OK bayt=<n>`, çıkış 0; `.bin\nobetci` içinde tek dosya |
| P3-2 | Temiz durdurur | `npx vitest run tests/nobetci-program.test.ts` → geçer. İçinde: geçici kümede PostgreSQL ürünün biçimiyle (`pg_ctl start`) açıkken `oturumSonuSorusuGonder` → yanıt sıfırdan farklı; `pg_controldata` `shut down`; `pg.log`da `received fast shutdown request` ve `database system is shut down`; yardımcı günlüğünde `soru`, `boru-yazildi`, `pid-kalkti`. Önce KIRMIZI görülür (yardımcı yokken aynı iddia düşer) ve raporda gösterilir |
| P3-3 | Kenarlar | aynı dosyada: küme çalışmıyorken yanıt < 1000 ms ve `kume-calismiyor` · üst süreç sonlandırılınca yardımcı ≤ 5 sn içinde yok (süreç kimliğiyle: `kimlikCanliMi`) ve `ust-cikti` · eksik / bozuk argümanda çıkış 2 · 256 KB'tan büyük günlük açılışta sıfırlanır · ikili pencere alt sistemli (PE alt sistem alanı 2) ve 64 bit |
| P3-4 | Dar kapsam | aynı dosyada kaynak bekçisi: `ilkadim-nobetci.cs` içinde `System.Net`, `Microsoft.Win32.Registry`, `Process.Start` ve `0xFFFF` geçmez |
| P3-5 | Yol | `npx vitest run tests/yollar.test.ts` → geçer; `nobetciExe` paketli ve paketsiz dalda A6'daki değerdedir |
| P3-6 | Artık yok | test sonrası `tasklist` içinde `ilkadim-nobetci.exe` ve bu testlerden kalan `postgres.exe` yok; geçici klasörler silinmiş |
| P3-7 | Kapılar ve bilgi | `npm run typecheck` 0, `npm run lint` 0; raporda yardımcının bellek kullanımı (MB) ve açılış süresi (ms) |

### P5 — Kabul koşucusu (dalga 1; efor `high`)

**Dosyalar** — Değişir: `apps/desktop/arac/vm/vm-kabul.ps1`, `apps/desktop/arac/vm/misafir-senaryo.ps1`,
`apps/desktop/tests/vm-betik-bekcisi.test.ts`. Okunur, değişmez: `arac/vm/vm-ortak.ps1`,
`arac/vm/vm-oturum-olcum.ps1` (üç tetiğin ve kapanan makineyi geri getirmenin çalışan örneği). Sanal makine
KOŞULMAZ (liderin adımı).

**İş:** (1) `misafir-senaryo.ps1`e `kume-durumu` komutu: kurulu ürünün `pg_controldata.exe`siyle `kumeDurumu`; son
başlatmadan bu yana `pg.log`da `hizliKapanis`, `temizKapanis`, `kurtarma` satır sayıları (A3 `durum` ile aynı
tanım); `postmasterPidVar`; `nobetci.log`un son 40 satırı. (2) Süreç adı listelerine `ilkadim-nobetci` eklenir
(üç yer). (3) `Senaryo-K5`: oturum kapanmadan önce `nobetci-calisiyor` (süreç sayısı 1); oturum kapandıktan sonra,
program yeniden açılmadan ÖNCE `temiz-durus` (`kumeDurumu` `shut down`, `hizliKapanis` ≥ 1, `temizKapanis` ≥ 1,
`postmasterPidVar` yok) ve `nobetci-kaydi` (`boru-yazildi` ve `pid-kalkti` var); yeniden açılıştan sonra
`kurtarmasiz-acildi` (`kurtarma` 0 ve ikinci `arka-uc-hazir` `kurulum=mevcut`). Eski `kurtarmayla-acildi` ölçütü
kalkar. (4) Yeni `Senaryo-K9`: kurulum ve ilk açılıştan sonra `shutdown.exe /r /t 0` → geri gelince aynı üç ölçüt
(`temiz-durus`, `nobetci-kaydi`, `kurtarmasiz-acildi`; ad öneki `yeniden-`) → program açıkken `shutdown.exe /s /t
0` → makine `Off` olunca yeniden başlatılır → aynı üç ölçüt (ad öneki `kapat-`). Makineyi başlatan TEK işlev kuralı
ve "dönüş yalnız `finally`" kuralı bozulmaz. (5) `$Senaryolar` dokuz ad olur.

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P5-1 | Bekçi yeşil | `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` → geçer; var olan iddialar gevşetilmez; bekçi dokuz senaryo adını ve K-5 ile K-9'da `temiz-durus` ölçütünün geçme koşulu olduğunu (üçüncü `Olc` argümanı sabit `$true` değil) ölçer |
| P5-2 | Sözdizimi | değişen iki betik için `[System.Management.Automation.Language.Parser]::ParseFile` → hata 0; ASCII dışı karakter 0 (`vm-kabul.ps1`; `misafir-senaryo.ps1` dosyanın bugünkü kodlamasını korur) |
| P5-3 | Bilinmeyen girdi makineye dokunmaz | `… vm-kabul.ps1 -Senaryo K-10` → `KABUL_HATA bilinmeyen-senaryo`, çıkış 1; ardından `vm-durum.ps1` → `durum=Off kontrolNoktalari=temiz` |
| P5-4 | `kume-durumu` ana makinede çalışır | `%TEMP%` altında geçici küme + sahte `nobetci.log` ile komut çağrılır (yollar parametreyle verilir): temiz durmuş kümede `kumeDurumu` `shut down`, `temizKapanis` ≥ 1; zorla sonlandırılmış kümede `in production` ve yeniden başlatınca `kurtarma` ≥ 1. Komut ve çıktı raporda |
| P5-5 | Kapılar | `npm run typecheck` 0, `npm run lint` 0; `git diff --name-only` yalnız bu paketin dosyaları |

### P4 — Ürün bağlantısı (dalga 2, P3 kabul edildikten sonra; efor `high`)

**Dosyalar** — Yeni: `apps/desktop/src/cekirdek/surec/nobetci.ts`, `apps/desktop/tests/surec-nobetci.test.ts`.
Değişir: `apps/desktop/src/cekirdek/arka-uc.ts`, `apps/desktop/src/ana/giris.ts` (YALNIZ "Kapanış" yorumları;
kod satırı değişmez), `apps/desktop/tests/arka-uc.test.ts`. Ön koşul (lider sağlar): `.bin\nobetci\ilkadim-nobetci.exe`.

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P4-1 | Sarmalayıcı | `npx vitest run tests/surec-nobetci.test.ts` → geçer. İçinde: dosya yokken `nobetci-yok` uyarısı, `pid` null, `durdur()` hatasız · dosya varken `nobetci-basladi`, süreç canlı (`kimlikCanliMi` true), `durdur()` sonrası false, ikinci `durdur()` hatasız · yardımcı dışarıdan sonlandırılınca `nobetci-cikti` uyarısı, sonraki `durdur()` hatasız |
| P4-2 | Uçtan uca | `npx vitest run tests/arka-uc.test.ts` → geçer; yeni test: arka uç açıkken `oturumSonuSorusuGonder(<yardımcı pid>)` → `pg_controldata` `shut down` ve `pg.log`da `database system is shut down`; ardından `durdur()` hatasız biter ve yardımcı yoktur. Önce KIRMIZI görülür (bağlantı yazılmadan) |
| P4-3 | Sıra | aynı dosyada: yardımcı veritabanından önce başlar (`nobetci-basladi` kaydı `arka-uc-hazir`dan ve ilk göç kaydından önce) ve `durdur()`da PostgreSQL'den sonra durur |
| P4-4 | Var olan testler | `tests/arka-uc.test.ts` içindeki var olan testler değişmeden geçer (iddia silinmez; günlük olay listesi sayan iddia varsa yalnız yeni olay adları eklenir) |
| P4-5 | Kapılar | `npm run typecheck` 0, `npm run lint` 0; `git diff --name-only` yalnız bu paketin dosyaları; `giris.ts` farkında yalnız yorum satırı |

### P6 — Paketleme ve belgeler (dalga 2, P4 ile yan yana; efor `medium`)

**Dosyalar** — Değişir: `apps/desktop/arac/paket-kurallari.ts` (`KAYNAK_ALANLARI`, `TARAMA_KLASORLERI`; gerekirse
`windowsKutuIciMi` listesine `mscoree.dll`), `apps/desktop/arac/paket-hazirla.ts`, `apps/desktop/electron-builder.yml`,
`apps/desktop/tests/paket-kurallari.test.ts`, `apps/desktop/tests/paket-yerlesim-bekcisi.test.ts`,
`apps/desktop/README.md`, `teknik-mimari.md` (YALNIZ §21: "Kapanış" ve "Windows oturumu program açıkken
kapanırsa" paragrafları, "Bilinen sınırlama" cümlesi, günlük olayları tablosu, senaryo listesi, paket yerleşimi).
Bu pakette `npm run paket-hazirla` koşulabilir (yalnız dosya kopyalar).

| No | Ölçüt | Komut ve beklenen |
| --- | --- | --- |
| P6-1 | Altı klasör | `npx vitest run tests/paket-kurallari.test.ts tests/paket-yerlesim-bekcisi.test.ts tests/paket-bekcisi.test.ts` → geçer; sayım iddiaları 5 → 6, ad listesi `goc, nobetci, postgresql, postgrest, taklit, web`; `electron-builder.yml` `extraResources` altı satır |
| P6-2 | Paket kaynağı | `npm run paket-hazirla` → `PAKET_OK … disBagimlilik=0`; `.bin\kaynak\nobetci` içinde yalnız `ilkadim-nobetci.exe` |
| P6-3 | Eksikte durur | `.bin\nobetci` geçici olarak yeniden adlandırılıp `npm run paket-hazirla` → `PAKET_HATA nobetci-yok (npm run nobetci-derle)`, çıkış 1; klasör geri adlandırılır ve P6-2 yeniden yeşil |
| P6-4 | Belgeler | README: `nobetci-derle` ön hazırlık adımı, klasör tablosunda `nobetci/`, senaryo listesinde K-9. teknik-mimari §21: kapanış anlatımı yardımcıyı ve A5 / A7 olay adlarını içerir; "bilinen sınırlama" cümlesi "yardımcı çalışmazsa" koşuluna iner. `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` (depo kökünden) → `"isaretsiz":0` |
| P6-5 | Kapılar | `npm run typecheck` 0, `npm run lint` 0; `git diff --name-only` yalnız bu paketin dosyaları |

### Review Focus (Evre B)

1. **Üründe yardımcı Electron'un çocuğudur; ölçümde ayrı görevdi.** Windows soruyu yine önce ona sormayabilir.
   Sınama: K-5 ve K-9 gerçek kurulumla; `nobetci-kaydi` ölçütü. Düşerse lider durur, kanıtı kullanıcıya taşır.
2. **Program çökünce yardımcı yetim kalır.** Sınama: P3-3 (üst süreç çıkınca çıkar); K-6 "zorla öldürme"
   senaryosunun `surec-kalmadi` listesinde `ilkadim-nobetci` (P5 işi 2).
3. **Yardımcı yok ya da başlamıyor, program açılmıyor.** Sınama: P4-1 (dosya yok, dışarıdan sonlandırma).
4. **Test başka programlara oturum sonu sorusu yollar.** Sınama: P3-4 bekçisi (`0xFFFF` yok), A6 yardımcı yalnız
   verilen sürecin penceresini bulur.
5. **Kabul koşucusu eski gevşek ölçütle "geçti" der.** Sınama: P5-1 bekçisi (`temiz-durus` geçme koşulu).
6. **Yardımcının günlüğü yıllarca büyür.** Sınama: P3-3 (256 KB kuralı).

### Lider adımları (Evre B)

1. Onay → DURUM satırı; `get_session` ile model ve efor; **dalga 1:** P3 ∥ P5 oturumları (ikisi de `high`).
2. Dalga 1 kabulü: fark okunur, sahiplik ölçülür, ölçütler yeniden koşulur. Lider `npm run nobetci-derle` koşar.
3. **Dalga 2:** P4 (`high`) ∥ P6 (`medium`). Oturum açmak kullanıcı mesajıyla başlayan turda mümkündür; dalga 1
   özeti verildikten sonra kullanıcının kısa bir "devam" yanıtı beklenir.
4. Kapanış kapıları (işçiler boştayken): masaüstü `typecheck`, `lint`, tam `vitest`, `e2e`, `duman`;
   `npm run paket-hazirla`, `npm run paket` (kurucu üretilir, ÇALIŞTIRILMAZ). Web ve veritabanı değişmediği için web
   ve Docker kapıları koşulmaz; dosya listesi bunu değiştirirse eklenir.
5. **Sanal makine** (kullanıcıya haber, boş bellek ölçümü ≥ 11 GB, bağımsız süreç): önce `-Senaryo K-5`, sonra
   `K-9`, sonra `hepsi` (dokuz senaryo; öbür sekizi gerilemez). Her koşudan sonra `durum=Off kontrolNoktalari=temiz`.
6. Kapanış: `graphify update .`, koşu kaydı, hafıza, aşama planında Y7-6 satırı ve Y8 devri (derleme adımı CI'a,
   imzalama yapılırsa yardımcı da imzalanır), Y7-3 / Y7-5 DURUM satırları, 5 satırlık özet, commit onayı sorusu.
   Aynı paket iki geri gönderimde kapanmazsa ya da Review Focus 1 düşerse lider durur.

---

## Review Focus (gözden geçirme odağı)

1. **Nöbetçi soruyu hiç almaz** (pencere tutamacı yaratılmamış, ileti döngüsü yok) → bütün adaylar "temiz değil"
   görünür. Sınama: her döngüde `nobetci.log`da `soru` satırı aranır; yoksa döngü `olculemedi` sayılır (P1-4
   kancası ayrıca işin kendisini sınar).
2. **PostgreSQL hiç başlamamışken "temiz" denir.** Sınama: `hazir` dosyası ve örnekleyicide `postgres` > 0
   görülmeden tetik verilmez.
3. **Önceki döngünün izi sonucu bozar.** Sınama: `kur` her döngü başında kümeyi `shut down` durumuna getirir ve
   bunu doğrular.
4. **Koşu yarıda kalır, makine açık ya da kirli kalır.** Sınama: dönüş yalnız `finally`de (bekçi), süre sınırı,
   lider koşu sonunda `durum=Off kontrolNoktalari=temiz` okur.
5. **Sağlamlaştırılan test artık hiçbir şeyi sınamaz.** Sınama: P2-2 — yardımcının `true` verdiği an aynı testte
   görülür.

---

## Lider adımları

1. Onay → kartın DURUM satırı; `get_session` ile liderin modeli ve eforu okunur; P1 ve P2 için iki oturum açılır,
   model ve efor doğrulanır.
2. İki paket bitince: `git diff` okunur, sahiplik ölçülür; P1 ve P2 ölçütleri lider tarafından yeniden koşulur
   (P2-3 dahil). Tam masaüstü `vitest` bir kez (işçiler boştayken, Docker yığını durmuşken).
3. **Sanal makine ölçüm turları:** başlamadan önce kullanıcıya haber verilir; bağımsız süreçte
   `vm-oturum-olcum.ps1` koşulur (önce `-Aday bugun -Tetik oturum-kapat` ile kısa deneme, sonra kalan döngüler; iki
   ya da üç tur, her biri en çok 60 dakika). Her turun sonunda `durum=Off kontrolNoktalari=temiz` doğrulanır. Tur
   sırasında masaüstü e2e koşulmaz.
4. Sonuç tablosu (18 döngü) karta yazılır. Taklidin doğruluğu: `bugun` ve `boru` üç tetikte de `temiz=hayir`
   vermelidir (Y6-8 ürün ölçümü); vermezse ölçüm düzeneği sorgulanır, sonuç kullanıcıya bu notla gider.
5. Kullanıcıya 5 satırlık özet + **K-Y7-27** (hangi yol) + Evre B paketlerinin onayı. Onaysız Evre B başlamaz.
6. Evre B sonunda: kapanış kapıları, `graphify update .`, koşu kaydı, hafıza, aşama planında Y7-6 satırı, özet ve
   commit onayı sorusu. Onaysız commit ve push yok.

## Bilinçli olarak kapsam dışı

- `tests/pdf-programlari.test.ts` P-6'nın Docker açıkken oynaması (Y7-4 dersi): aşama planının Y7-6 satırında yok.
- PostgREST'in temiz duruşu: durum tutmaz; oturum sonunda sonlandırılması veri açısından önemsizdir. Ölçümde yalnız
  PostgreSQL izlenir.
- Okul bilgisayarının hesap türü ve güvenlik ayarları (yönetilen cihaz, betik kısıtı): kullanıcıdan beklenen
  olgular; Evre B'de yol seçilirken sorulur.

Küçük belge işi (lider, bu koşunun commit'ine girer): Y7-3 ve Y7-5 kartlarının "commit onay bekliyor" diyen DURUM
satırları commit kimlikleriyle düzeltilir.

## Koşu kaydı

### Evre A — başlangıç (2026-12-15)

- Kullanıcı onayı: "Evet, onaylıyorum" (yalnız Evre A). Lider `claude-fable-5-2`, efor `high` (`get_session`).
- İki işçi oturumu açıldı, ikisi de `claude-opus-5-5`, efor `high` (`get_session` ile doğrulandı):
  `y76-p1-olcum` (P1) ve `y76-p2-testler` (P2).

### P1 — ölçüm araçları: KABUL (lider ölçümü, 2026-12-15)

Sahiplik: `git status --short` içinde P1'e ait yalnız üç dosya — yeni `arac/vm/vm-oturum-olcum.ps1` (477 satır),
yeni `arac/vm/misafir-oturum-olcum.ps1` (546 satır), değişen `tests/vm-betik-bekcisi.test.ts` (31 ekleme, 10 silme).
Lider iki betiğin tamamını ve bekçi farkını okudu; geri gönderim olmadı.

| Ölçüt | Lider komutu | Sonuç |
| --- | --- | --- |
| P1-1 | `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` | 2 dosya, 63 test geçti; "beklenen sekiz betik vardır" yeşil |
| P1-2 | `Parser::ParseFile` (iki betik) | hata 0 ve 0; ASCII dışı bayt 0 ve 0 |
| P1-3 | `vm-oturum-olcum.ps1 -Aday yok -Tetik kapat` ve `-Aday bugun -Tetik Kapat` | ikisinde `OLCUM_HATA bilinmeyen-girdi`, çıkış 1; ardından `durum=Off kontrolNoktalari=temiz` |
| P1-4 | altı aday, `%TEMP%\ilkadimolcum` altında kancayla | altısında `kumeDurumu` `shut down`, `temizKapanis` 1, `hizliKapanis` 1, `postmaster.pid` yok; beş boru adayında `boru-yazildi` ve `pid-kalkti` (`bugun`da yok, beklendiği gibi) |
| P1-5 | SHA-256 önce / sonra; alt sistem alanı | `.bin/postgresql/bin/postgres.exe` özeti değişmedi; asıl dosyada 3, kopyada 2 (sihirli değer 0x20B) |
| P1-6 | deneme klasörü ve süreçler | klasör silindi; denemede görülen 35 süreç numarasından canlı kalan 0 |
| P1-7 | `npm run typecheck`, `npm run lint` | 0 ve 0 |

Lider ek denetimi (işçi koşucuyu geçerli girdiyle koşamadığı için): koşucunun çağırdığı her komut ya kendi içinde ya
`vm-ortak.ps1`de tanımlı ya da bilinen bir cmdlet (tanımsız komut 0); misafire gönderdiği on komutun
(`hazirlik`, `oturum`, `olay-bekle`, `dosya-oku`, `cmd-yaz`, `gorev-kaydet`, `gorev-baslat`, `oturum-surec`,
`yeniden-baslat`, `surec-izle`) adı ve parametre adları `misafir-senaryo.ps1` ile birebir.

Bekçi değişikliği: betik listesi sekiz ad; iki koşucu için "dönüş yalnız `finally`de" ve "betik düzeyindeki adı
işlevde yeniden bağlamaz" iddiaları; yeni koşucu için "`Start-VM` tek komut ve bir işlevin içinde, `Set-VMVideo` yok".
"Makineyi başlatmaz" genel iddiasından yalnız iki koşucu muaf (yerine daha sıkı iddia var); başka iddia gevşemedi.

Sanal makine turuna taşınan gözlemler:

- **`konsolsuz-boru` görünür pencere açıyor (ana makinede ölçüldü, iki kez):** başlığı `…\pgbin\bin\postgres.exe`
  olan bir Windows Terminal penceresi. Postmaster konsolsuz başlatılınca çocuk süreçler kendi konsolunu alıyor
  (ön ölçümdeki 5 `conhost` ile tutarlı). Aday yine ölçülür; pencere sonucu tabloya yazılır — temiz dursa bile
  ürüne yazılması bu yüzden ayrıca engellidir.
- Gerçek `WM_QUERYENDSESSION` iletisinin nöbetçiye gelip gelmediğini yalnız sanal makine gösterir (kanca yalnız
  nöbetçinin işini sınadı). Koşucu, nöbetçi günlüğünde `soru ileti=WM_` satırı yoksa döngüyü `olculemedi` sayar;
  ilk kısa deneme (`-Aday bugun -Tetik oturum-kapat`) bunu ölçer.
- Nöbetçi PostgreSQL'i `CREATE_NEW_CONSOLE` + gizli pencereyle başlatıyor; ürün (Electron, `windowsHide`) penceresiz
  konsolla başlatıyor. İkisinde de süreç bir konsola bağlıdır; taklidin doğruluğu `bugun` adayının üç tetikte
  `temiz=hayir` vermesiyle ölçülür (Y6-8 B-8 ile aynı sonuç).
- Ölçüm bağlantı noktası 54496; 18 döngü tek turun 60 dakikasına sığmaz (2 – 3 tur).

### Sanal makine — kısa deneme ve P1 geri gönderim 1 (2026-12-15)

- **Bellek:** ilk iki başlatmada makine açılmadı (`0x8007000E`, yeterli bellek yok; boş bellek 8,6 – 9,3 GB). Makineye
  dokunulmadı (`durum=Off kontrolNoktalari=temiz`). Lider yerel Supabase yığınını durdurdu; kullanıcı onayıyla
  ("Eski 8 işçi oturumunu (Y7-4 ve Y7-5) arşivle") sekiz eski işçi oturumu arşivlendi; boş bellek 13,3 GB oldu.
  Ders: sanal makine turundan önce boş bellek ölçülür (8 GB'lık makine için yaklaşık 11 GB gerekir).
- **Üçüncü başlatma:** makine açıldı, hazırlık ve arşiv açma geçti; ilk `kur` düştü:
  `olcum kur: kur: initdb cikis=3221225781` (0xC0000135, DLL bulunamadı). Koşu 50 sn; `finally` çalıştı, makine
  `durum=Off kontrolNoktalari=temiz`.
- **Neden:** temiz misafirde Visual C++ çalışma zamanı yok. Ürün paketi üç DLL'i `arac/paket-hazirla.ts` ile
  `.bin\kaynak\postgresql\bin` içine koyuyor (`VCRUNTIME_HEDEFLERI`); koşucu arşivi `.bin\postgresql`dan üretiyordu.
  Ana makinede sistemde kurulu olduğu için P1-4 bunu yakalayamadı.
- **Lider kararı (A4 düzeltmesi):** arşiv kaynağı `.bin\kaynak\postgresql` olur — ürünün gönderdiği klasörün aynısı
  (66 MB; `postgres.exe` SHA-256 değeri `.bin\postgresql` ile aynı; üç DLL ve dört araç `bin` içinde). G6 aynen
  geçerli: iki klasör de yalnız okunur. Dosya listesi, kabul ölçütü ve paket sayısı değişmedi.
- **P1 geri gönderim 1** (aynı oturuma, `SendMessage`): arşiv kaynağı + yedi dosyalık önkoşul
  (`onkosul paket-kaynagi-yok`); kabul G1-1 … G1-5.

- **P1 geri gönderim 1: KABUL (ilk seferde).** Yalnız `vm-oturum-olcum.ps1` değişti (`$PgKaynak`,
  `$PgGerekliDosyalar`, `Onkosul-Ana`, açıklamalar). Lider ölçümü: ayrıştırma hatası 0, ASCII dışı 0, tanımsız komut 0;
  bekçi 63 / 63; `-Aday yok` → `OLCUM_HATA bilinmeyen-girdi`, çıkış 1; iki `postgres.exe` özeti değişmedi.
- **Kısa deneme (dördüncü başlatma), `-Aday bugun -Tetik oturum-kapat`:**
  `OLCUM aday=bugun tetik=oturum-kapat temiz=hayir kumeDurumu="in production" kurtarma=1 sonrakiAcilisMs=1181`,
  `OLCUM_BITTI dongu=1 olculemedi=0 sureSn=110`, ardından `durum=Off kontrolNoktalari=temiz`.
  - Nöbetçi gerçek iletiyi aldı: `soru ileti=WM_QUERYENDSESSION` 11:42:43.199Z, `WM_ENDSESSION wParam=1` 43.205Z.
  - Örnekleyicide `postgres` sayısı ilk kez 43.346Z'de 0 — sorudan 147 ms sonra (Y6-8 B-8: ≤ 215 ms).
  - `pg.log`da kapanış satırı yok (`hizliKapanis` 0, `temizKapanis` 0); sonraki açılış kurtarmayla.
  - Oturum 7,3 sn'de kapandı; ekran görüntüsünde görünür pencere yok. Döngü 69 sn.
  - Sonuç: taklit doğru (ürünün Y6-8'deki davranışının aynısı) ve düzenek ölçüyor. Kurtarmalı açılış burada 1,2 sn,
    çünkü küme boş; ürün verisiyle Y6-8'de 7,2 – 8,5 sn ölçülmüştü — süre adayları sıralamak için değil, yalnız
    kurtarma olup olmadığını göstermek için okunur.
  - Deneme dosyaları `.bin\vm\sonuc-olcum-deneme\` altına kopyalandı.

### Sanal makine — tam tur: 18 / 18 döngü ölçüldü (2026-12-15)

Komut: `vm-oturum-olcum.ps1 -Aday hepsi -Tetik hepsi` (tek tur; bağımsız süreç). Son satırlar:
`VM_DURUM ad=IlkAdimDeneme durum=Off kontrolNoktalari=temiz …` ve `OLCUM_BITTI dongu=18 olculemedi=0 sureSn=1110`.
Dosyalar: `.bin\vm\sonuc-olcum-tur1\` (`oturum-olcum.json`, döngü başına `-pg.log`, `-surec-izle.csv`, ekran görüntüsü).

| Aday | Oturum kapat | Yeniden başlat | Kapat | Boru yazımı | Sorudan `postmaster.pid` kalkana | Görünür pencere |
| --- | --- | --- | --- | --- | --- | --- |
| `bugun` | hayır | hayır | hayır | (yazmaz) | — | yok |
| `boru` | hayır | hayır | hayır | hata 109 (boru kopmuş) | 4 sn sınırı doldu | yok |
| `oncelik-boru` | **evet** | **evet** | **evet** | yazıldı (0 ms) | 130 / 127 / 60 ms | yok |
| `konsolsuz-boru` | hayır | hayır | hayır | hata 109 | 4 sn sınırı doldu | **VAR** (iki konsol penceresi) |
| `pencereli-boru` | hayır | hayır | hayır | hata 109 | 4 sn sınırı doldu | yok |
| `pencereli-oncelik-boru` | **evet** | **evet** | **evet** | yazıldı (0 ms) | 51 / 51 / 52 ms | yok |

"Evet" = `pg_controldata` `shut down` VE `pg.log`da `received fast shutdown request` + `database system is shut down`
(G3); sonraki açılışta kurtarma 0. "Hayır" = `in production`, günlükte kapanış satırı yok, sonraki açılışta kurtarma 1.
18 döngünün 18'inde nöbetçi gerçek `WM_QUERYENDSESSION` iletisini aldı.

Okuma:

- **Taklit doğru:** `bugun` ve `boru` üç tetikte `hayır` (lider adımı 4'ün ön koşulu). `bugun`da PostgreSQL sorudan
  47 – 250 ms sonra yok (Y6-8 B-8: ≤ 215 ms).
- **Belirleyici olan kapanış önceliği:** öncelik yükseltilmeden (`SetProcessShutdownParameters` çağrılmadan) nöbetçiye
  soru geldiğinde postmaster çoktan sonlandırılmış — boruya yazım `109` (kopmuş boru) veriyor. PostgreSQL'i
  konsolsuz ya da pencereli başlatmak tek başına bunu değiştirmiyor (`konsolsuz-boru`, `pencereli-boru` üçer `hayır`).
- **Öncelik + boru yetiyor:** nöbetçi önceliğini `0x3FF` yapınca Windows önce ona soruyor; boruya yazım anında
  geçiyor, veritabanı 51 – 130 ms'de temiz duruyor, oturum kapanışı fark edilir biçimde uzamıyor. PostgreSQL
  dosyasını değiştirmek GEREKMİYOR: `oncelik-boru` (bugünkü başlatma biçimi) üç tetikte `evet`.
- **Elenenler:** `konsolsuz-boru` (temiz durmuyor, üstelik ekranda konsol pencereleri açıyor), `pencereli-*`
  (PostgreSQL dosyasının kopyasını değiştirmeyi gerektirir; `oncelik-boru` aynı sonucu değiştirmeden veriyor).
- **Süreler:** boş kümede kurtarmalı açılış 1,1 – 2,4 sn, temiz açılış 0,4 sn (`pencereli` kopyada ilk açılışlar daha
  yavaş: 1,4 – 5,3 sn). Ürün verisiyle Y6-8'de 7,2 – 8,5 sn ölçülmüştü.

**Ürüne taşımanın önündeki tek düğüm (K-Y7-27'nin konusu):** kapanış önceliği yalnız çağıran sürecin kendisi için
ayarlanabilir ve Electron'da bunu yapan hazır çağrı yok (ön ölçüm). Ölçülen düzende bunu ayrı bir yardımcı süreç
(nöbetçi) yaptı. Seçenekler: (a) pakete giren derlenmiş küçük yardımcı program, (b) Windows'un kendi PowerShell'iyle
çalışan yardımcı betik (ölçülen düzenin aynısı), (c) ana sürece yerel çağrı paketi (yeni npm bağımlılığı; ölçülmedi),
(d) bugünkü davranışı kabul. K-Y7-12'ye göre (a) ve (b) "paketsiz yol"dur.

### P2 — oynak iki süreç testi: KABUL (lider ölçümü, 2026-12-15)

Sahiplik: P2'ye ait yalnız üç dosya — `tests/surec-postgrest.test.ts`, `tests/surec-postgres.test.ts`,
`tests/yardimci/gecici-kok.ts` (yeni `SurecKimligi`, `surecKimligi`, `kimlikCanliMi`; var olan dışa aktarımlar
değişmedi). `git diff --stat -- apps/desktop/src` boş: ürün kodu değişmedi. Geri gönderim olmadı.

**Neden (işçi ölçümü; ölçüm kaydı ve ham veri işçinin not klasöründe):** değişmemiş testler boş makinede 60 / 60
yeşil — düşüş yeniden üretilemedi, neden başka yolla gösterildi. Testin adımlarını tekrarlayan betikte, süreç
trafiği altında (8 işçi sürekli kısa süreç başlatırken) eski numara PostgREST senaryosunda 3 / 200, PostgreSQL
senaryosunda 7 / 60 kez "canlı" göründü; canlı görünen 10 vakanın hiçbirinde numaranın sahibi eski süreç değildi
(başlangıç anı aynı olan 0 / 10; örnek sahipler: testin PostgreSQL sunucusunun yeni bir arka ucu, yeni postmaster'ın
kendi çocuğu). Lider varsayımı doğrulandı: eski süreç ölüyor, Windows numarasını yeniden veriyor; ürün kusuru yok.

| Ölçüt | Lider komutu | Sonuç |
| --- | --- | --- |
| P2-1 | işçinin ölçüm kaydı okundu | neden kanıtlı (yukarıda); 30 koşuda düşüş olmadığı açıkça yazılmış |
| P2-2 | `git diff` okundu | iki testte eski süreç yaşarken `kimlikCanliMi` `true`, yeni `baslat` sonrasında aynı yardımcıyla `false`; önceki `surecCanliMi … toBe(true)` iddiaları yerinde |
| P2-3 | 30'ar `-t` koşusu + iki dosya üç kez | PostgREST 30 / 30, PostgreSQL 30 / 30; iki dosya 3 / 3 (her biri 30 test) |
| P2-4 | `git diff --name-only`; `it(` ve `expect(` sayımı | dört dosya (üçü P2, biri P1); `it(` 9 → 9 ve 21 → 21; `expect(` 36 → 37 ve 74 → 75 |
| P2-5 | `npm run typecheck`, `npm run lint` | 0 ve 0 |

Lider notu: `kimlikCanliMi`, numara canlıyken başlangıç anı okunamazsa `false` döner (süreç "ölü" sayılır). Aynı
testte önce `true` görüldüğü için iddia boş geçemez; okuma hatası yalnız çıkmakta olan süreçte beklenir.

### Tam masaüstü koşusu (lider, iki paket birlikte, 2026-12-15)

`npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` → 76 dosya, 1215 test geçti (264 sn). Koşu Docker
yığını AÇIKKEN yapıldı — "yetim sunucu" testinin 2026-12-15'te düştüğü koşul. Koşudan sonra `postgres` /
`postgrest` / `electron` süreci 0.

### Evre B — başlangıç (2026-12-15)

Onay: kullanıcı "Evet, onaylıyorum". Lider `claude-fable-5-2`, efor `high` (`get_session`). Dalga 1 oturumları
açıldı ve doğrulandı (ikisi de `claude-opus-5-5`, `high`): P3 `y76-p3-nobetci`
(`local_8e9b317d-fd70-4710-8e0b-b96f3a583ffa`), P5 `y76-p5-kabul` (`local_308e1463-53bf-421a-b395-a0693e541b58`).

### Evre B — dalga 1 lider denetimi (2026-12-15)

**P3 KABUL (geri gönderim yok).** Lider farkı okudu (`nobetci/ilkadim-nobetci.cs`, `arac/nobetci-derle.ts`,
`tests/yardimci/pencere-iletisi.ts`, `package.json` / `yollar.ts` / `yollar.test.ts` farkları) ve ölçütleri yeniden
koştu: `npm run nobetci-derle` → `NOBETCI_OK bayt=8704`, `.bin\nobetci` içinde tek dosya · `npx vitest run
tests/nobetci-program.test.ts tests/yollar.test.ts` → 2 dosya, 27 test geçti · `npm run typecheck` 0 · `npm run
lint` 0 · koşudan sonra `ilkadim-nobetci` / `postgres` / `postgrest` süreci 0. Sahiplik: P3 yalnız kendi yedi
yoluna dokundu. Sözleşmeden üç küçük sapma lider tarafından KABUL edildi (A5 bunları tanımlamıyordu, davranışı
daraltmıyorlar): `bitis` satırı `oturum-sonu=evet|hayir` anahtarı taşır · pencere sınıfı ya da pencere
açılamazsa `bitis neden=sinif-yok|pencere-yok kod=<n>` yazıp 1 ile çıkar · `postmaster.pid` var ama ilk satırı
okunamıyorsa `boru-hatasi kod=-1` yazılır ve bekleme yine yapılır. P4 için not: yardımcının iki üst düzey
penceresi var (kendi `IlkAdimNobetci` penceresi ve Windows'un kendiliğinden açtığı `IME` penceresi);
`oturumSonuSorusuGonder` `IME` ve `MSCTFIME UI` sınıflarını saymaz. Yardımcı günlük klasörünü kendisi açmaz.
İşçi ölçümü (lider yeniden ölçmedi): çalışma kümesi 14,8 – 15,2 MB, açılıştan `basladi` satırına 31 – 51 ms.

**P5 GERİ GÖNDERİM 1.** Lider ölçümü: `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts`
→ 2 dosya, 68 test geçti · iki betikte ayrıştırma hatası 0, `vm-kabul.ps1` ASCII dışı bayt 0,
`misafir-senaryo.ps1` BOM var ve CR 0 (HEAD ile aynı) · `vm-kabul.ps1 -Senaryo K-10` → `KABUL_HATA
bilinmeyen-senaryo`, çıkış 1 · `VM_DURUM … durum=Off kontrolNoktalari=temiz`. Üç sapma KABUL: `finally` içinde
`Stop-VM` yalnız makine `Off` değilse (K-9 makineyi kapalı bırakabilir; kontrol noktasına dönüş yine yalnız
`finally`) · `postmaster-pid` bilgi ölçütü kalktı (aynı denetim `temiz-durus`un parçası) · K-9'da iki ek geçme
koşulu `yeniden-kilit-panel`, `kapat-kilit-panel`. **Bulgu (lider, fark okuması):** `kume-durumu` `nobetci.log`un
son 40 satırını döndürüyor ve `Durus-Oku` hepsinde arıyor — K-9'un ikinci yarısında birinci yarının
`boru-yazildi` / `pid-kalkti` satırları günlükte durduğu için `kapat-nobetci-kaydi` yardımcı hiç çalışmasa da
geçerdi. İstenen: `nobetci` alanı son `basladi` satırından itibaren; P5-4 iki açılışlı sahte günlükle yeniden.

**P5 KABUL (bir geri gönderimde kapandı, 2026-12-15).** İşçi `Komut-KumeDurumu`nda yardımcı günlüğünü son
`basladi` satırından (dahil) itibaren döndürdü (en çok 40 satır; `basladi` yoksa boş liste); `vm-kabul.ps1` bu
turda değişmedi. Bekçiye komutu gerçekten koşan bir test eklendi (iki açılışlı sahte günlük → yalnız ikinci
açılışın satırları; `basladi` yok → boş; tam ikinci açılış → dört satır; işçi önce kırmızı gördü). Lider ölçümü:
`npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` → 2 dosya, 69 test geçti · iki betikte
ayrıştırma hatası 0, `vm-kabul.ps1` ASCII dışı 0, `misafir-senaryo.ps1` BOM var ve CR 0 · `npm run typecheck` 0 ·
`npm run lint` 0 · satır atıf aracı `--ozet` ve `--basliklar --ozet` `"isaretsiz":0` · artık süreç 0,
`%TEMP%` altında `ilkadimkume*` / `ilkadimbekci*` klasörü 0. Sahiplik: P5 yalnız üç yoluna dokundu.

**Dalga 1 KAPANDI.** `.bin\nobetci\ilkadim-nobetci.exe` lider tarafından üretildi (P4'ün ön koşulu). Dalga 2
(P4 ∥ P6) kullanıcının "devam" mesajıyla açılır. K-5 ve K-9'un gerçek kanıtı sanal makine koşusudur (henüz
koşulmadı).

### Evre B — dalga 2 başlangıcı (2026-12-15)

Kullanıcı "Devam" dedi. Oturumlar açıldı: P4 `y76-p4-baglanti` (`local_471db041-273a-4f24-8fad-18afb81e904a`,
`claude-opus-5-5`, `high`), P6 `y76-p6-paket` (`local_78b932d3-46d2-4286-ac7b-1b9d77cc0c50`, `claude-opus-5-5`,
`medium`). Eşgüdüm notu (brief'lerde): P6-3 `.bin\nobetci` klasörünü tek betikle birkaç saniyeliğine yeniden
adlandırıp geri alır; P4 bir testinde beklenmedik `nobetci-yok` görürse bekleyip yeniden koşar ve raporlar.

### Evre B — dalga 2 lider denetimi (2026-12-15)

**P4 KABUL (geri gönderim yok).** Lider okudu: `src/cekirdek/surec/nobetci.ts` (A7 imzası; dosya yoksa
`nobetci-yok`, süreç numarası alınamazsa `nobetci-baslatilamadi`, `durdur()` en çok 5 sn bekler ve hata fırlatmaz;
işçi ek olarak günlük klasörünü başlatmadan önce açıyor — yardımcı klasörü kendisi açmadığı için), `arka-uc.ts`
farkı (yardımcı disk izleyiciden hemen sonra, `try` bloğundan önce başlıyor; durdurucusu `postgres`inkinden önce
listede) ve `giris.ts` farkı (yorum olmayan değişen satır 0). `tests/arka-uc.test.ts`ten silinen tek satır test
yardımcısı `baslat`ın imzası (isteğe bağlı `ilerleme` alanı eklendi); var olan iddia silinmedi.

**P6 KABUL (geri gönderim yok).** Lider okudu: `paket-kurallari.ts` (`KAYNAK_ALANLARI` altıncı alan
`path.dirname(y.nobetciExe)`, `TARAMA_KLASORLERI`e `nobetci`), `paket-hazirla.ts` (`nobetci-yok` denetimi klasör
silme ve kopyalamadan önceki ön denetimlerde; yalnız `ilkadim-nobetci.exe` kopyalanır), `electron-builder.yml`
(`extraResources` altı satır), README ve `teknik-mimari.md` farkı (değişen sekiz parça da §21 içinde; ürünle
yapılan kabul için "ölçüldü" denmiyor, "K-5 ve K-9 ölçer" deniyor). `mscoree.dll` eklenmedi: işçi ölçtü, derlenmiş
yardımcının içe aktarma tablosu boş. Test dosyalarından silinen satırlar yalnız sayım / ad listesi iddialarının
eski biçimi (5 → 6).

Sahiplik (`git status --short`): dalga 2'de P4 beş, P6 yedi yola dokundu; liste dışı dosya yok.

### Evre B — kapanış kapıları (lider, 2026-12-15, işçiler boştayken)

`npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` → 78 dosya, 1237 test geçti (308 sn; Evre A sonundaki
1215'e 22 eklendi: yardımcı 8, yol 2, bekçi 6, sarmalayıcı 4, arka uç 2) · `npm run e2e` → 121 geçti (23,9 dk) ·
`npm run duman` (boş geçici `ILKADIM_VERI`) → `DUMAN_OK` · `npm run paket-hazirla` → `PAKET_OK dosya=1582 mb=142.6
disBagimlilik=0` · `npm run paket` → `IlkAdim-Kurulum-0.0.1.exe` üretildi (159,7 MB; ÇALIŞTIRILMADI);
`win-unpacked\resources` altında altı klasör, `resources\nobetci` içinde yalnız `ilkadim-nobetci.exe` (8704 bayt).
Koşulardan sonra `ilkadim-nobetci` / `postgres` / `postgrest` / `electron` / `IlkAdim` süreci 0. Web ve veritabanı
ağacı değişmediği için web ve Docker kapıları koşulmadı.

Sanal makine öncesi ölçüm: kullanılabilir bellek 13 984 MB; `VM_DURUM … durum=Off kontrolNoktalari=temiz`.

### Sanal makine — K-5 GEÇTİ (lider, 2026-12-15)

`vm-kabul.ps1 -Senaryo K-5` → `KABUL senaryo=K-5 sonuc=gecti sureSn=317`; ardından `VM_DURUM … durum=Off
kontrolNoktalari=temiz`. Ölçütler (`.bin\vm\sonuc\K-5.json`): `nobetci-calisiyor` 1 · `oturum-kapandi` (7,3 sn) ·
`surec-kalmadi` · `oturum-sonu` 1 · **`temiz-durus`**: `kumeDurumu="shut down" hizliKapanis=1 temizKapanis=1
postmasterPid=False` · **`nobetci-kaydi`**: `basladi ust=… oncelik=evet` → `soru` → `boru-yazildi ms=0` →
`pid-kalkti ms=1285` → `bitis oturum-sonu=evet` · `kilit-parola-okul-adi` · **`kurtarmasiz-acildi`**: `kurtarma=0
baslatma=2`, ikinci `arka-uc-hazir` `kurulum=mevcut sureMs=3591`. Bilgi: `arka-uc-durdu` 0 (oturum sonunda arka uç
durdurma denemez; beklenen).

Review Focus 1 bu senaryoda DÜŞMEDİ: yardımcı Electron'un çocuğu olarak da soruyu veritabanı sonlandırılmadan önce
aldı. Duruş süresi ölçüm düzeneğindekinden uzun (1285 ms; düzenekte 51 – 130 ms) — gerçek üründe PostgREST
bağlantıları açık; 4000 ms sınırının içinde.

### Sanal makine — K-9 GEÇTİ (lider, 2026-12-15)

`vm-kabul.ps1 -Senaryo K-9` → `KABUL senaryo=K-9 sonuc=gecti sureSn=274`; ardından `VM_DURUM … durum=Off
kontrolNoktalari=temiz`. Ölçütler (`.bin\vm\sonuc\K-9.json`), sekizi de geçti:

| Tetik | `temiz-durus` | `nobetci-kaydi` | `kilit-panel` | `kurtarmasiz-acildi` |
| --- | --- | --- | --- | --- |
| Yeniden başlat (`yeniden-`) | `shut down`, hızlı 1, temiz 1, `postmaster.pid` yok | `soru` → `boru-yazildi ms=0` → `pid-kalkti ms=1528` → `bitis oturum-sonu=evet` | `SURUCU_OK` | `kurtarma=0 baslatma=2`, `kurulum=mevcut sureMs=3491` |
| Kapat (`kapat-`) | `shut down`, hızlı 1, temiz 1, `postmaster.pid` yok | `soru` → `boru-yazildi ms=0` → `pid-kalkti ms=73` → `bitis oturum-sonu=evet` | `SURUCU_OK` | `kurtarma=0 baslatma=3`, `kurulum=mevcut sureMs=3504` |

İkinci yarının `nobetci-kaydi` listesi yalnız o açılışın `basladi` satırından başlıyor (P5 geri gönderim 1'in
düzeltmesi iş başında). Üç tetikte de (oturum kapat, yeniden başlat, kapat) Review Focus 1 düşmedi.

### Sanal makine — `hepsi` 9 / 9 GEÇTİ ve koşu kapanışı (lider, 2026-12-15)

`vm-kabul.ps1 -Senaryo hepsi` → `KABUL senaryo=hepsi sonuc=gecti sureSn=1772`; ardından `VM_DURUM … durum=Off
kontrolNoktalari=temiz`; ana makinede `ilkadim-nobetci` / `postgres` / `postgrest` / `electron` / `IlkAdim` süreci 0.

| Senaryo | Sonuç | Süre (sn) | Ölçüt | Not |
| --- | --- | --- | --- | --- |
| K-1 kurulum | geçti | 79 | 4 / 4 | |
| K-2 ilk açılış | geçti | 152 | 7 / 7 | |
| K-3 ekran turu | geçti | 256 | 6 / 6 | |
| K-4 kapat ve yeniden aç | geçti | 185 | 8 / 8 | ikinci açılış arka uç 1695 ms; bellek 666 MB (yardımcı dahil) |
| K-5 oturum kapatma | geçti | 271 | 10 / 10 | `pid-kalkti ms=1269`; `kurtarma=0`, açılış 3736 ms |
| K-6 zorla öldürme | geçti | 178 | 3 / 3 | yardımcı yetim kalmadı (`eski-postgres-postgrest` 0; süreç listesinde `ilkadim-nobetci`) |
| K-7 sertleştirme | geçti | 182 | 7 / 7 | |
| K-8 yönetici olmayan hesap | geçti | 188 | 6 / 6 | |
| K-9 yeniden başlat + kapat | geçti | 278 | 8 / 8 | `pid-kalkti ms=1391` ve `ms=74`; iki açılışta `kurtarma=0`, 3915 ms ve 3734 ms |

**Sonuç (K-Y7-12, K-Y7-27):** oturum kapatma, yeniden başlatma ve bilgisayarı kapatmada veritabanı temiz duruyor
(K-5 iki koşu, K-9 iki koşu: sekiz temiz duruşun sekizi de `shut down`); sonraki açılış kurtarmasız. Öbür sekiz
senaryo gerilemedi. Review Focus 1 hiçbir koşuda düşmedi.

**Hedefe göre açık kalan (dürüst kayıt):** aşama planındaki "sonraki açılış … hedef ≤ 3 sn arka uç" tutmadı:
oturum sonu / yeniden başlatma sonrası arka uç açılışı 3,5 – 3,9 sn ölçüldü (altı ölçüm: 3591, 3491, 3504, 3736,
3915, 3734 ms). Kurtarma satırı 0'dır; fark kurtarmadan değil, yeniden başlatma sonrası soğuk açılıştan geliyor
görünüyor (aynı oturumda olağan kapat-aç K-4'te 1695 ms). Karşılaştırma: Y6-8'de kurtarmalı açılış ürün verisiyle
7,2 – 8,5 sn idi. Ayrıca ölçülmedi; istenirse Y7-10 kapanış ölçümlerinde (açılış süresi) ele alınır.

**Kapanış işleri:** `graphify update .` koşuldu · satır atıf aracı `--belgeler --ozet` `"isaretsiz":0` · Y7-5 kartının
DURUM satırı commit kimliğiyle (`f6990357`) düzeltildi (Y7-3'ünki zaten `95f342a5` ile yazılıydı) · aşama planında
Y7-6 satırı ✅ ve Y8 devri · hafıza güncellendi.

**Devirler:** Y8 — yardımcının derleme adımı yayım hattına (CI) eklenir; imzalama yapılırsa yardımcı da imzalanır ·
Y7-10 — soğuk açılış süresinin (3,5 – 3,9 sn) kapanış ölçümlerinde yeniden ölçülmesi · Evre A'nın ölçüm betikleri
(`arac/vm/vm-oturum-olcum.ps1`, `misafir-oturum-olcum.ps1`) depoda kalır (yeniden ölçüm için).

**Kapsam dışı bulgular (işçilerden; düzeltilmedi):** `%TEMP%` altında başka testlerden kalmış `ilkadim-arka-uc-*` ve
`ilkadim-duman-*` klasörleri (P3) · zorla sonlandırılmış kümede `pg_ctl -w start` bayat `postmaster.pid` yüzünden
kurtarma bitmeden dönebiliyor — yalnız deneme betiğinde görüldü; ürünün çöküş sonrası açılışı için bakmaya değer (P5).
