# Y8-6 — Kurucu ve kaldırma

> **DURUM:** ONAYLI 2026-12-18 (kullanıcı: "Onaylıyorum" — K-Y8-26 = (a), K-Y8-27 = (a), K-Y8-28 = (a); lisans metni M1 ve kaldırma
> iletileri M2 değişiklik istenmeden; plandan dört sapma dahil).
> **KAPANDI 2026-12-21** (kullanıcı: "Evet, commit at" — tek yerel commit `2d1a5057`, push Y8-7'ye dek yok). Ayrıntı "Koşu kaydı"nda.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.

**Goal:** Kurulum dosyası açıldığında önce kullanım koşullarını gösterir. Program kaldırıldığında okul verileri yerinde kalır ve
nerede kaldığı söylenir; indirme önbelleği temizlenir. "Verileri de sil" ayrı sorulur, ikinci kez onaylanır; güncellemede ve sessiz
kaldırmada hiç çalışmaz, yedeklere dokunmaz. Sürüm numarası 0.9.0 olur. Sanal makine araçları sürüm numarasından bağımsızlaşır ve
dört yeni senaryo kazanır.

**Architecture:** Kurucu electron-builder'ın NSIS şablonudur; ona iki dosya eklenir: `kurucu/lisans.txt` (lisans sayfası) ve
`kurucu/installer.nsh` (şablonun kanca makroları: program açık mı denetimi, veri sorusu, önbellek temizliği, son ileti). Üçüncü
taraf lisans notunu `arac/lisans-notu.ts` üretir, `paket-hazirla` çağırır; dosya kurulum klasörünün köküne konur. Visual C++
dosyalarının klasörü sabit yol yerine aramayla bulunur. Sanal makinede kurucu ve kaldırıcı pencereleri var olan sürücüyle
(UI Automation) kullanılır; güncelleme, yeni sürümün kurucusu güncelleyicinin verdiği bayraklarla çalıştırılarak denenir.

**Tech Stack:** electron-builder 26.18.1 (NSIS şablonu), Node (TypeScript araçlar), PowerShell 5.1 (sanal makine betikleri), vitest.
Yeni npm paketi YOK.

**Spec:** tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §6 madde 13, §7 madde 6, K-YW-43, K-YW-51,
K-YW-53 · aşama planı `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-6 satırı, K-Y8-13, K-Y8-14,
K-Y8-16, K-Y8-18, güvenlik girdisi 5, silme listesi) · önceki kartlar `y8-3-yedegin-gunluk-kullanimi.md` ("Verileri de sil"
`yedekler` klasörünü bırakır), `y8-4-geri-yukleme-sihirbazi.md` (`kenara-alinan` silinir), `y8-5-guncelleme.md` (önbellek adı,
kurulum sırası) · deneme dökümü `y6-kartlar/y6-8-paket-vm-kabul-kapanis.md` "Deneme klasörünün dökümü".

## Kanıt (lider okuması ve ölçümü, 2026-12-18, HEAD `2251b5d4`)

| # | Bulgu | Kanıt |
|---|---|---|
| 1 | Sürüm `0.0.1`; kurucu adı sanal makine betiğinde elle yazılı | `apps/desktop/package.json` `version`; `arac/vm/vm-kabul.ps1` `$KurucuAdi = 'IlkAdim-Kurulum-0.0.1.exe'`; `tests/e2e/guncelleme.spec.ts` `KURULU_SURUM = '0.0.1'` |
| 2 | Kurucuda lisans sayfası ve özel kaldırma adımı yok | `electron-builder.yml` `nsis` bloğunda `license` ve `include` yok; `apps/desktop/kurucu/` klasörü yok |
| 3 | Şablon lisans sayfasını tek tık kurucuda da gösterir; güncellemede atlar | `node_modules/app-builder-lib/templates/nsis/oneClick.nsh`: `licensePage` makrosu tanımlıysa `skipPageIfUpdated` + sayfa; `out/targets/nsis/nsisLicense.js`: `nsis.license` verilirse `MUI_PAGE_LICENSE` |
| 4 | Şablonun kaldırıcısı indirme önbelleğini silmez | şablonda önbellek adı yalnız `include/installer.nsh` içinde (kurulumda `$LOCALAPPDATA\<önbellek>\installer.exe` kopyası yazılır); `uninstaller.nsh` içinde geçmez. Paketli programın önbellek adı `ilkadim-updater` (`.bin/paket/win-unpacked/resources/app-update.yml` `updaterCacheDirName`) |
| 5 | Şablon, program açıkken kaldırmada "kapatıp devam et" der ve süreci sonlandırır | `include/allowOnlyOneInstallerInstance.nsh` `_CHECK_APP_RUNNING`: `appRunning` iletisi → `KILL_PROCESS`; `customCheckAppRunning` makrosu tanımlıysa onun yerine o çalışır |
| 6 | Güncellemede yeni kurucu eski sürümün kaldırıcısını sessiz ve `--updated` bayrağıyla çalıştırır | `include/installUtil.nsh` `uninstallOldVersion`: `/S /KEEP_APP_DATA … --updated` |
| 7 | Tek tık kaldırıcı onaydan sonra kendini sessiz kipe alır; açık `/S` ile ayırt etmek için parametre yeniden okunmalı | `uninstaller.nsh` `un.onInit`: `GetOptions "/S"` → `SetSilent silent`; değilse `areYouSureToUninstall` iletisi → `SetSilent silent` → `customUnInit` |
| 8 | Electron'un kullanıcı verisi klasörü veri kökünün içindedir; yedekler de | `src/ana/giris.ts` `app.setPath('userData', <veriKoku>\electron)`; `src/cekirdek/yollar.ts` `yedeklerDizini = <veriKoku>\yedekler`; veri kökü `ProgramData` ortam değişkeninden |
| 9 | Windows'un `rd /s /q` komutu klasör bağlantısının hedefine dokunmaz | lider ölçümü (scratchpad, geçici klasör): üst düzeyde ve iki düzey içeride birer bağlantı → komut kodu 0, bağlantılar gitti, hedefteki nişan dosyası yerinde, komşu `yedekler` klasörü yerinde |
| 10 | Visual C++ klasörü sabit yol | `arac/paket-hazirla.ts` `VCREDIST_DIZINI = …\18\BuildTools\VC\Redist\MSVC\14.51.36231\x64\Microsoft.VC145.CRT`; bu bilgisayarda `…\Redist\MSVC\` altında `14.51.36231` ve `v145` |
| 11 | Pakette PostgREST'in lisans metni yok; Electron, Chromium ve PostgreSQL'inki var | `.bin/kaynak/postgrest/`: yalnız `postgrest.exe` + dört DLL; `win-unpacked/LICENSE.electron.txt`, `LICENSES.chromium.html`; `resources/postgresql/{LICENSE,COPYRIGHT,dependency-notices}` |
| 12 | Üretim bağımlılıkları: masaüstü 31 paket, web 215 paket; yalnız izin veren lisanslar | lider betiği (kilit dosyası + `node_modules` okuması): MIT, ISC, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, OFL-1.1, Python-2.0, Unlicense, Zlib; bir pakette beyan yok, bir pakette `(MIT OR GPL-3.0-or-later)`; lisans dosyası olmayan 2 + 6 paket; lisans metinleri toplam ≈ 364 KB |
| 13 | Paketli programın ağ kuralı yerel güncelleme sunucusuna izin vermez | `src/ana/kurallar/erisim.ts` `guncellemeIstegiKarari`: test adresi yoksa yalnız `https`, dağıtım deposu ve `.githubusercontent.com`; test adresi yalnız paketsiz koşuda okunur (Y8-5) |
| 14 | Denemede duran yedi araç | `spike/yerel-windows/arac/vm/`: `vm-kur.ps1` (1132 satır), `autounattend.sablon.xml` (174), `iso-yaz.ps1` (115), `misafir-taban.ps1` (210), `vm-sil.ps1` (66) — sanal makineyi sıfırdan kuran / silen beş araç; `guncelleme-sunucusu.mjs` (225), `misafir-guncelleme-sunucusu.ps1` (211) — yerel güncelleme sunucusu. Dört betik UTF-8 BOM'lu; hiçbiri tuş / fare benzetimi içermez; `vm-kur.ps1` deneme yolunu ve `olcum/d5-vm.json` dosyasını anar |
| 15 | Sanal makine bekçisi sekiz betik bekler; koşucu olmayan betiğin makineyi başlatmasını yasaklar | `tests/vm-betik-bekcisi.test.ts` "beklenen sekiz betik vardır", "makineyi başlatmaz ve ekran ayarını değiştirmez" |
| 16 | Sürücü başka sürecin penceresini de sürebilir | `arac/vm/misafir-surucu.ps1` `-SurecAdi` parametresi; öğeler adla bulunur (kimlikle bulma yok) |
| 17 | PDF'lere gömülen yazı tipi Inter'dir | `supabase/functions/_shared/inter-base64.ts` |

## Kullanıcı kararları (onayda yanıtlanır)

- **K-Y8-26 — "Verileri de sil" bu bilgisayardaki `yedekler` klasörüne ne yapar?**
  - **(a) ÖNERİLEN — bırakır.** K-Y8-14 ("yedeklere hiç dokunmaz") ve Y8-3 / Y8-4 kartlarıyla aynı. Yanlışlıkla iki kez "Evet" diyen
    için tek dönüş yolu budur; yedekler şifrelidir. Son ileti klasörün yerini ve "ihtiyacınız yoksa elle silebilirsiniz" cümlesini
    söyler (acil durumda ev bilgisayarında açılan kopya için de geçerli, K-YW-51).
  - (b) Üçüncü bir soruyla yedekleri de siler. Daha fazla soru; yanlış tıklamada geri dönüş kalmaz.
- **K-Y8-27 — Denemedeki iki yerel güncelleme sunucusu aracı taşınsın mı?**
  - **(a) ÖNERİLEN — taşınmaz; yedi araçtan beşi taşınır.** Paketli program yerel adrese gidemez (kanıt 13); araçlar ölü kod olur.
    Güncelleme sanal makinede kurucu düzeyinde denenir: eski sürüm kurulur, veri oluşturulur, yeni sürümün kurucusu güncelleyicinin
    verdiği bayraklarla (`--updated /S --force-run`) çalıştırılır. İndirme zinciri Y8-5'te sahte beslemeyle ölçüldü; uçtan uca
    gerçek adresten güncelleme Y8-10'dadır.
  - (b) Taşınır ve paketli programa yerel adres için test kapısı açılır. Üründe yeni bir güvenlik yüzeyi; önerilmez.
- **K-Y8-28 — Lisans metninde hazırlayanın adı yazsın mı?**
  - **(a) ÖNERİLEN — yazmaz** ("programı hazırlayan" denir; kişi adı kurulum dosyasına gömülmez).
  - (b) Yazar; adı / unvanı sen verirsin.
- **Lisans ekranı metni** (aşağıda "Metinler — M1") ve **kaldırma iletileri** ("Metinler — M2") onayınla bağlayıcı olur. Lisans metni
  hukuki metindir (K-YW-53); hukukçu görmemiştir. M1'in 1. maddesindeki "dağıtılamaz, satılamaz" cümlesi ve 7. maddesi senin
  kararındır; istediğin cümleyi değiştir ya da çıkar.

## Plandan sapmalar (onayla birlikte kabul edilir)

1. Plandaki kabul "Verileri de sil → veri kökü yok" der; yedekler veri kökünün içinde olduğundan (kanıt 8) ölçüt **"veri kökünde
   yalnız `yedekler` klasörü kalır ve içeriği birebir aynıdır"** olur (K-Y8-26 (a)).
2. "Yedi araç" yerine beş araç taşınır (K-Y8-27 (a)).
3. "Güncelleme senaryosu altyapısı" yerel sunucu değil, ikinci (bir sonraki sürüm numaralı) kurucuyu üreten araçtır.
4. Program açıkken kaldırma, şablonun "kapatıp devam et" davranışı yerine **reddedilir** ("Önce programı kapatın"). Gerekçe:
   güvenlik girdisi 5 ("açık programda çalışmaz"); süreç sonlandırmak veritabanını ani durdurur ve dosyalar kilitliyken kaldırma
   yarım kalır.

## Lider kararları (itiraz yoksa bağlayıcı)

- **L1 — Sürüm `0.9.0`** (K-Y8-13). `apps/desktop` içinde `npm version 0.9.0 --no-git-tag-version` (yalnız `package.json` ve
  `package-lock.json`un sürüm alanlarını yazar; `node_modules`a dokunmaz). Sürüm başka hiçbir dosyada elle yazılmaz: testler ve
  betikler `package.json`dan okur. Sürümü rastgele örnek değer olarak kullanan testler (`gunluk`, `kural-pencere`,
  `yedek-kapsayici`) değişmez.
- **L2 — Lisans sayfası:** `nsis.license: kurucu/lisans.txt`. Dosya UTF-8 BOM ile başlar (NSIS Türkçe harfleri BOM'suz dosyada
  bozar). Sayfa elle kurulumda görünür; `/S` ile sessiz kurulumda ve güncellemede görünmez (kanıt 3).
- **L3 — Kaldırma düzeni** (`kurucu/installer.nsh`; `nsis.include`). "Etkileşimli" = komut satırında `/S` YOK ve `--updated` YOK.
  1. **Program açık mı** (`customCheckAppRunning`; yalnız kaldırıcıda ve yalnız `--updated` yokken): kurulum klasöründen çalışan bir
     süreç varsa etkileşimlide M2-1 gösterilir; her iki kipte de hiçbir şey silinmeden çıkış kodu 2 ile çıkılır. Kurucuda ve
     güncellemede şablonun kendi davranışı (`_CHECK_APP_RUNNING`) aynen sürer.
  2. **Veri sorusu** (`customUnInit`; yalnız etkileşimli): M2-2 (Evet / Hayır, varsayılan Hayır) → Evet ise M2-3 (Evet / Hayır,
     varsayılan Hayır). İkisi de Evet ise "veri silinecek" işareti kurulur. Sessiz kipte ve güncellemede soru hiç çıkmaz, işaret
     hiç kurulmaz (işaretin tek yazıldığı yer bu daldır).
  3. **Önbellek** (`customUnInstall`; `--updated` yokken her kipte): `$LOCALAPPDATA\ilkadim-updater` silinir. Güncellemede
     SİLİNMEZ (çalışan yeni kurucu o klasördedir).
  4. **Veri silme** (işaret kuruluysa): L4.
  5. **Son ileti** (yalnız etkileşimli): veri kaldıysa M2-4, silindiyse M2-5, silme yarım kaldıysa M2-6.

  Tek tık kaldırıcı ilk sorudan sonra kendini sessiz kipe alır (kanıt 7); bu yüzden etkileşimli olup olmadığı NSIS'in sessizlik
  bayrağından DEĞİL, komut satırı parametrelerinden okunur ve ileti kutularına `/SD` (sessizde varsayılan yanıt) verilmez.
- **L4 — Veri silme kuralı** (güvenlik girdisi 5).
  - Yol: `ProgramData` ortam değişkeni + `\IlkAdim` (ürünle aynı kaynak, kanıt 8). Değişken boşsa, yol yoksa ya da yolun kendisi
    bir bağlantıysa (reparse point) silme YAPILMAZ ve M2-6 gösterilir. Yol başka hiçbir girdiden (komut satırı, kayıt defteri,
    kurulum klasörü) türetilmez.
  - Veri kökünün üst düzey girdileri tek tek gezilir; adı `yedekler` olan atlanır; öbür her girdi sistemin
    `%SystemRoot%\System32\cmd.exe /c rd /s /q "<girdi>"` (dosya için `del /f /q`) komutuyla silinir. NSIS'in `RMDir /r` komutu
    veri kökünde ve altında KULLANILMAZ (bağlantı davranışı ölçülmedi; `rd /s /q` ölçüldü — kanıt 9).
  - Silmeden sonra üst düzeyde `yedekler` dışında girdi kaldıysa "yarım kaldı" sayılır (M2-6).
- **L5 — Kaldırma iletileri NSIS `LangString`dir** (kurucunun kendi metin düzeneği; yalnız Türkçe, `1055`). Adlar A1'de sabittir.
  İleti kutuları `MessageBox`tır; özel sayfa yazılmaz.
- **L6 — Üçüncü taraf lisans notu.** `arac/lisans-notu.ts` iki kilit dosyasının (`apps/desktop`, `apps/web`) üretim
  bağımlılıklarını okur; her paket için ad, sürüm, beyan edilen lisans ve paketteki lisans dosyasının metnini yazar; sabit
  bölümleri ekler (Electron ve Chromium → kurulum klasöründeki iki dosyaya işaret; PostgreSQL → `resources\postgresql` altındaki
  dosyalara işaret; PostgREST → `kurucu/lisans-ekleri/postgrest-LICENSE.txt` metni; Microsoft Visual C++ çalışma dosyaları → üç DLL
  adı ve bulunan sürüm; Inter yazı tipi → SIL Open Font License 1.1). Lisansı izinli listede olmayan paket koşuyu durdurur
  (izinli: MIT, MIT/X11, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, OFL-1.1, Python-2.0, Unlicense, Zlib,
  CC0-1.0 ve bunların `AND` / `OR` birleşimleri; `OR` ifadesinde bir seçeneğin izinli olması yeter). Beyanı olmayan paket uyarı
  satırıyla listelenir (durdurmaz; lider okur). Çıktı `.bin/lisans/UCUNCU-TARAF-LISANSLARI.txt`; kurulum klasörünün köküne
  `extraFiles` ile konur. Program içinde lisans ekranı YAZILMAZ.
- **L7 — Visual C++ araması** (K-Y8-16). Adaylar iki kökten toplanır: `%ProgramFiles(x86)%\Microsoft Visual Studio` ve
  `%ProgramFiles%\Microsoft Visual Studio` altında `*\*\VC\Redist\MSVC\<sürüm>\x64\Microsoft.VC*.CRT`. Sürüm adı üç sayılı
  olmayan klasör (ör. `v145`) aday değildir. En yüksek sürüm seçilir (sayısal karşılaştırma); 14.51'den eskiyse ya da aday yoksa
  araç durur. Seçilen sürüm çıktıya ve lisans notuna yazılır. `vswhere` çalıştırılmaz.
- **L8 — Sonraki sürüm kurucusu.** `arac/paket-sonraki.ts`: `package.json` sürümünün yama sayısını bir artırır (`0.9.0` → `0.9.1`)
  ve electron-builder'ı `--win --publish never -c.extraMetadata.version=<sonraki> -c.directories.output=.bin/paket-sonraki` ile
  çağırır. `package.json` DEĞİŞMEZ. Yalnız sanal makine güncelleme senaryosu içindir; yayımlanmaz.
- **L9 — Taşınan beş araç ÇALIŞTIRILMAZ.** `vm-kur.ps1` sanal makineyi baştan kurar (`temiz` kontrol noktasını yok eder),
  `vm-sil.ps1` makineyi siler. Bu koşuda yalnız kopyalanır, yolları uyarlanır ve ayrıştırıcıyla denetlenir. Gerçek koşuları
  makine yeniden kurulacağı gün yapılır; o güne dek "çalıştırılmadı" notu README'de durur.
- **L10 — İleti kutusu düğmeleri adla değil kimlikle bulunur** (UI Automation `AutomationId`: Tamam `1`, İptal `2`, Evet `6`,
  Hayır `7`; lisans sayfasında kabul düğmesi `1`, lisans metni `1000`). Düğme adları Windows'un diline bağlıdır; kimlik değildir.
- **L11 — Sanal makinede veri köküne yazan ya da kaldırıcıyı çalıştıran her misafir komutu misafir ölçütünün arkasındadır**
  (saat ve ağ komutlarıyla aynı kural; bu bilgisayarda çalışmayı reddeder).

## Metinler (onayla birebir girer)

### M1 — `kurucu/lisans.txt`

```text
İLK ADIM — Okul Yönetim Sistemi
Kullanım Koşulları

Kuruluma devam etmeden önce lütfen okuyun. "Kabul Ediyorum" düğmesine bastığınızda bu koşulları kabul etmiş olursunuz.

1. Program
İLK ADIM, tek bir anaokulunun kayıt, kura, devam, aidat ve evrak işlerini tek bilgisayarda yürütmesi için hazırlanmıştır. Program bu okulun kullanımına verilmiştir; başka kişi ya da kurumlara dağıtılamaz, satılamaz.

2. Veriler bu bilgisayarda kalır
Programa girdiğiniz bütün bilgiler (öğrenci, veli, personel ve sağlık bilgileri, evraklar) yalnız bu bilgisayarda saklanır. Program bu bilgileri internete göndermez. İnternet yalnız iki iş için kullanılır: kura çekilişinin rastgele sayısını almak ve programın yeni sürümünü denetleyip indirmek. İkisinde de okul verisi gönderilmez.

3. Verilerin korunması okulun sorumluluğundadır
Bu bilgisayardaki kişisel verilerin korunmasından ve 6698 sayılı Kişisel Verilerin Korunması Kanunu'ndan doğan yükümlülüklerden programı kullanan okul sorumludur. Bunun için:
- Windows hesabınızı ve program parolanızı kimseyle paylaşmayın.
- Bilgisayarın disk şifrelemesini (BitLocker) açık tutun. Kapalıyken program sağlık bilgilerini göstermez.
- Kurtarma anahtarınızı bilgisayardan ayrı, güvenli bir yerde saklayın. Parolayı da kurtarma anahtarını da kaybederseniz verileriniz açılamaz; bunu kimse sizin yerinize açamaz.

4. Yedek
Program verilerinizi kendiliğinden yedekler; yedekler şifrelidir. Yedeklerin bir kopyasını bilgisayarın dışında bir yerde tutmak okulun sorumluluğundadır. Bilgisayar bozulur ya da çalınırsa verileriniz yalnız bu kopyadan geri gelir.

5. Güncelleme
Program yeni sürümü kendiliğinden indirir. Kurulum yalnız siz onay verdiğinizde ve yedek alındıktan sonra başlar.

6. Programı kaldırma
Programı kaldırdığınızda okul verileriniz silinmez. Verileri de silmek isteyip istemediğiniz kaldırma sırasında ayrıca sorulur; silme işlemi geri alınamaz.

7. Garanti ve sorumluluk
Program olduğu gibi sunulur; kesintisiz ya da hatasız çalışacağı garanti edilmez. Programın kullanılmasından ya da kullanılamamasından doğan veri kaybından ve diğer zararlardan, yürürlükteki hukukun izin verdiği ölçüde, programı hazırlayan sorumlu tutulamaz. Kura sonuçlarının, kayıtların ve belgelerin doğruluğunu denetlemek okulun görevidir.

8. Başkalarına ait yazılımlar
Program, kendi lisanslarıyla dağıtılan başka yazılımları içerir (Electron, PostgreSQL, PostgREST, Microsoft Visual C++ çalışma dosyaları ve diğerleri). Bunların lisans metinleri kurulum klasöründeki UCUNCU-TARAF-LISANSLARI.txt dosyasındadır.
```

### M2 — Kaldırma iletileri (`kurucu/installer.nsh` `LangString`)

Satır sonu `$\n` ile yazılır; aşağıda her paragraf ayrı satırdır. Klasör yolu iletiye değişkenden gelir (L4'teki yol).

| # | Ad | Düğmeler | Metin |
|---|---|---|---|
| M2-1 | `ilkadimProgramAcik` | Tamam | İLK ADIM açık. ¶ Önce programı kapatın, sonra kaldırmayı yeniden başlatın. |
| M2-2 | `ilkadimVeriSorusu` | Evet / Hayır (varsayılan Hayır) | Okul verileri de silinsin mi? ¶ HAYIR (önerilen): Program kaldırılır; öğrenci kayıtları, evraklar ve ayarlar bu bilgisayarda kalır. Programı yeniden kurduğunuzda kaldığınız yerden devam edersiniz. ¶ EVET: Bu bilgisayardaki bütün okul verileri kalıcı olarak silinir. |
| M2-3 | `ilkadimVeriOnayi` | Evet / Hayır (varsayılan Hayır) | Emin misiniz? Bu işlem geri alınamaz. ¶ Silinecek klasör: `<veri kökü>` ¶ Bu klasördeki "yedekler" klasörü silinmez. ¶ Elinizde güncel bir yedek ve kurtarma anahtarınız yoksa HAYIR'a basın. |
| M2-4 | `ilkadimVeriKaldi` | Tamam | İLK ADIM kaldırıldı. ¶ Okul verileriniz silinmedi; şu klasörde duruyor: ¶ `<veri kökü>` ¶ Programı yeniden kurduğunuzda verileriniz geri gelir. |
| M2-5 | `ilkadimVeriSilindi` | Tamam | İLK ADIM kaldırıldı ve okul verileri silindi. ¶ Yedekleriniz silinmedi; şu klasörde duruyor: ¶ `<veri kökü>\yedekler` ¶ Bu yedeklere ihtiyacınız yoksa klasörü elle silebilirsiniz. |
| M2-6 | `ilkadimVeriSilinemedi` | Tamam | İLK ADIM kaldırıldı, ancak okul verilerinin tamamı silinemedi. ¶ Bilgisayarı yeniden başlatıp şu klasörü elle silebilirsiniz: ¶ `<veri kökü>` |

Şablonun kendi ilk sorusu ("IlkAdim kaldırılsın mı?" — Tamam / İptal) değişmez.

## Arayüzler (önceden sabit; iki paket de bunlara göre yazar)

### A1 — Kurucu (P1 yazar; P2 okur)

- Kurucu: `apps/desktop/.bin/paket/IlkAdim-Kurulum-<sürüm>.exe`; sonraki sürüm:
  `apps/desktop/.bin/paket-sonraki/IlkAdim-Kurulum-<sonraki>.exe`. `<sürüm>` = `package.json` `version`; `<sonraki>` =
  `sonrakiSurum(<sürüm>)`.
- `arac/paket-kurallari.ts` yeni dışa aktarımlar:
  - `sonrakiSurum(surum: string): string` — `a.b.c` → `a.b.(c+1)`; üç sayılı değilse `Error('surum-gecersiz')`.
  - `vcRedistSec(adaylar: readonly string[]): { surum: string; dizin: string }` — adaylar L7 kalıbındaki tam klasör yollarıdır;
    aday yoksa `Error('vcredist-yok')`, en yükseği 14.51'den eskiyse `Error('vcredist-eski <sürüm>')`.
- `arac/lisans-notu.ts`: `lisansNotuUret(girdi: { kilitler: readonly string[]; vcSurumu: string; ekler: string }): { metin: string; uyarilar: string[] }`
  (`kilitler` = `package-lock.json` yolları; `ekler` = `kurucu/lisans-ekleri` klasörü); izinsiz lisansta
  `Error('lisans-izinsiz <paket adı>')`. Komut satırından çağrılmaz; `paket-hazirla` çağırır.
- `paket-hazirla` çıktısına iki satır eklenir: `VCREDIST surum=<sürüm>` ve `LISANS_NOTU paket=<sayı> uyari=<sayı>`.
- `package.json` betiği: `"paket-sonraki": "node arac/paket-sonraki.ts"`.
- `kurucu/installer.nsh`: `LangString` adları M2 tablosundaki altı addır. Önbellek klasörü adı dosyada tek yerde,
  `!define ILKADIM_ONBELLEK "ilkadim-updater"`; korunan klasör adı `!define ILKADIM_KORUNAN "yedekler"`.
- Kaldırıcı: `%LOCALAPPDATA%\Programs\IlkAdim\Uninstall IlkAdim.exe`. Çıkış kodu: 0 = kaldırıldı; 2 = program açık, hiçbir şey
  silinmedi. Parametresiz = etkileşimli; `/S` = sessiz.
- Etkileşimli kaldırmada pencere sırası: şablon sorusu (Tamam `1`) → M2-2 (Evet `6` / Hayır `7`) → [Evet ise] M2-3 (`6` / `7`) →
  son ileti M2-4 / M2-5 / M2-6 (Tamam `1`). Program açıksa tek pencere: M2-1 (şablon sorusundan SONRA çıkar — şablon sırası).
- Güncelleyicinin kurucuya verdiği bayraklar: `--updated /S --force-run`.
- Lisans notu: `<kurulum klasörü>\UCUNCU-TARAF-LISANSLARI.txt`.

### A2 — Sanal makine (P2 yazar; lider koşar)

- `vm-kabul.ps1 -Senaryo <K-1 … K-17 | hepsi>`; çıktı satırları ve sonuç dosyası biçimi değişmez.
- Yeni senaryolar ve geçme koşulları "Sanal makine senaryoları" tablosundadır.
- Kurucu adını `Kurucu-Adi` işlevi `package.json`dan üretir; sonraki sürümü `Sonraki-Surum` işlevi (`sonrakiSurum` ile aynı kural).

## Sanal makine senaryoları (P2 yazar; geçme koşulları bağlayıcı)

Her senaryo `temiz` kontrol noktasından başlar ve `finally` bloğunda ona döner. "Özet" = klasördeki dosyaların göreli adı + boyutu +
SHA-256 özeti (var olan `klasor-ozet` komutu; izinli kökleri genişletilir). Her senaryoda UAC penceresi görülmez (var olan ölçüt).

| Senaryo | Adımlar | Geçme koşulları |
|---|---|---|
| **K-14 lisans ekranı** | Kurucu `/S` OLMADAN açılır → lisans sayfası → metin okunur → kabul düğmesi (`1`) → kurulum biter | sayfadaki metin `lisans.txt`in ilk satırını ve "Kişisel Verilerin Korunması Kanunu'ndan" dizgisini içerir (Türkçe harf bozulmadı) · kurulum tamam, çıkış kodu 0 · program kendiliğinden açılmadı · `UCUNCU-TARAF-LISANSLARI.txt` kurulum klasöründe ve boyutu > 100 KB · UAC 0 |
| **K-15 olağan kaldırma** | Sessiz kur → ilk açılış (sihirbaz) → bir kayıt → program AÇIKKEN kaldırıcı → şablon sorusu Tamam → M2-1 Tamam · programı kapat → veri kökü özeti ve önbellek boyutu alınır → kaldırıcı → şablon sorusu Tamam → M2-2 Hayır → M2-4 Tamam | açıkken: çıkış kodu 2, kurulum klasörü ve veri özeti değişmedi · kapalıyken önbellek boyutu > 0 (kaldırmadan önce) · sonra: çıkış kodu 0, kurulum klasörü yok, Başlat menüsü kısayolu yok, önbellek klasörü yok (0 bayt), veri kökü özeti kaldırmadan öncekiyle birebir · M2-4 metni veri kökü yolunu içerir · yeniden sessiz kurulum + açılış: kilit ekranı aynı parolayla açılır, kayıt yerinde, kurtarmasız |
| **K-16 verileri de sil** | Sessiz kur → ilk açılış → bir kayıt → kapat (kapanış yedeği oluşur: veri değişti) → `baska` klasörüne nişan dosyası; veri kökünün üst düzeyine ve `dosyalar` altına iki düzey içeri birer klasör bağlantısı (hedef: nişan klasörü) → `yedekler` özeti → kaldırıcı → Tamam → M2-2 Evet → M2-3 Evet → M2-5 Tamam | veri kökünün üst düzeyinde yalnız `yedekler` var · `yedekler` özeti öncekiyle birebir ve en az bir `.ilkyedek` içerir · nişan dosyası yerinde ve özeti aynı · kurulum klasörü ve önbellek yok · çıkış kodu 0 · ek tur: M2-2 Evet → M2-3 Hayır yolunda veri kökü özeti değişmez ve son ileti M2-4'tür |
| **K-17 güncelleme ve sessiz kaldırma** | `<sürüm>` sessiz kur → ilk açılış → bir kayıt → kapat → veri özeti (küme ve günlük dışı: `dosyalar`, `yedekler`) → `<sonraki>` kurucusu `--updated /S --force-run` → program kendiliğinden açılır → kilit aç → kapat → kaldırıcı `/S` | güncellemede hiçbir ileti kutusu çıkmadı · günlükteki son `acilis` kaydının sürümü `<sonraki>` · kayıt yerinde, açılış kurtarmasız · `dosyalar` ve `yedekler` özeti güncellemeden öncekini kapsar (silinen dosya yok) · önbellek güncellemeden sonra hâlâ var · sessiz kaldırmada ileti kutusu çıkmadı, çıkış kodu 0, kurulum klasörü ve önbellek yok, veri kökü özeti kaldırmadan öncekiyle birebir |

`hepsi` on yedi senaryoyu sırayla koşar; süre sınırı 150 dakikadan 180 dakikaya çıkar (on üç senaryo ≈ 70 dk ölçüldü; dört yenisi
her biri en çok 25 dk).

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun; başka dosya
  gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir); scratchpad
  serbest. Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `npm run build`,
  `supabase` komutları ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma. `.claude/` altına yazma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- **`IlkAdim.exe`, kurucu (`IlkAdim-Kurulum-*.exe`) ve kaldırıcı bu bilgisayarda ASLA çalıştırılmaz.** `C:\ProgramData` altına
  yazılmaz; gerçek `%LOCALAPPDATA%` altına dosya bırakılmaz; disk şifrelemesi, saat ve ağ ayarı değiştirilmez. **Sanal makine
  başlatılmaz, durdurulmaz, kontrol noktası alınmaz ya da geri yüklenmez; `vm-kabul.ps1`, `vm-kur.ps1`, `vm-sil.ps1`,
  `vm-oturum-olcum.ps1` ÇALIŞTIRILMAZ** (sanal makine koşusu liderin adımıdır). PowerShell betikleri yalnız ayrıştırıcıyla
  (`[System.Management.Automation.Language.Parser]::ParseFile`) ve var olan testlerin yaptığı gibi saf işlevleri ayrı süreçte
  koşarak denenir. `.env` okunmaz.
- `apps/desktop`: göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; yeni npm paketi yok.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı kural başına özetler. Testi geçirmek için
  beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Parola, anahtar, kişi ve okul adı günlüğe, hata iletisine, test çıktısına ve rapora YAZILMAZ. Sanal makine betiklerinde ekrana
  yazan satır parola değişkeni taşımaz (var olan bekçi kuralı).
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `KU-1`, `VB-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait süreç ve geçici klasör kalmadığını göster.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>`. Tür denetimi başka paketin
  yarım işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan sapma ·
  kapsam dışı bulgular.

## Sıra

İki oturum birlikte açılır ve birlikte çalışır (dosyalar çakışmaz; arayüz A1 / A2'de sabit). P2, P1'in ürettiği kurucuya gerek
duymaz; sanal makine koşuları iki paket de liderin denetiminden geçtikten sonra başlar.

---

## P1 — Kurucu ve paket araçları (Opus 5.5, efor `high`)

**Dosyalar.** Değişen: `apps/desktop/package.json`, `apps/desktop/package-lock.json` (yalnız npm yazar),
`apps/desktop/electron-builder.yml`, `apps/desktop/arac/paket-hazirla.ts`, `apps/desktop/arac/paket-kurallari.ts`,
`apps/desktop/tests/paket-kurallari.test.ts`, `apps/desktop/tests/paket-yerlesim-bekcisi.test.ts`,
`apps/desktop/tests/e2e/guncelleme.spec.ts` (yalnız `KURULU_SURUM` satırı). Yeni: `apps/desktop/kurucu/lisans.txt`,
`apps/desktop/kurucu/installer.nsh`, `apps/desktop/kurucu/lisans-ekleri/postgrest-LICENSE.txt`,
`apps/desktop/arac/lisans-notu.ts`, `apps/desktop/arac/paket-sonraki.ts`, `apps/desktop/tests/lisans-notu.test.ts`,
`apps/desktop/tests/kurucu-betik-bekcisi.test.ts`.

**İzinli komutlar** (yalnız `apps/desktop` içinde): `npm version 0.9.0 --no-git-tag-version` · `npm run derle` ·
`npm run paket-hazirla` · `npm run paket` · `npm run paket-sonraki` (üçü yalnız dosya üretir; üretilen `.exe` çalıştırılmaz) ·
`npx playwright test guncelleme` (tek dosya; `ILKADIM_VERI` kuralıyla).

**İş.**

- [ ] 1. `npm version 0.9.0 --no-git-tag-version`. `guncelleme.spec.ts` `KURULU_SURUM` değerini `package.json`dan okur.
- [ ] 2. `paket-kurallari.ts`: `sonrakiSurum`, `vcRedistSec` (A1, L7) — önce testler (KU-2).
- [ ] 3. `lisans-notu.ts` (A1, L6) — önce testler (KU-3). `postgrest-LICENSE.txt`: PostgREST deposunun `v16.5` etiketindeki
      `LICENSE` dosyasının birebir kopyası (kaynak adresi dosyanın değil testin yorumunda; lider aynı adresten özetini karşılaştırır).
- [ ] 4. `paket-hazirla.ts`: sabit `VCREDIST_DIZINI` kalkar, adayları toplayıp `vcRedistSec` çağırır; lisans notunu üretip
      `.bin/lisans/` altına yazar; iki çıktı satırı (A1).
- [ ] 5. `kurucu/lisans.txt` (M1 birebir, UTF-8 BOM, CRLF). `kurucu/installer.nsh` (L3, L4, L5, M2; UTF-8). `electron-builder.yml`:
      `nsis.license`, `nsis.include`, `extraFiles` (lisans notu) ve G1 yorumunun güncellenmesi ("lisans ekranı Y8 / Y9'un işidir"
      cümlesi). `deleteAppDataOnUninstall: false` ve öbür `nsis` değerleri değişmez.
- [ ] 6. `paket-sonraki.ts` (L8) ve `package.json` betiği.
- [ ] 7. `kurucu-betik-bekcisi.test.ts` (KU-4) ve `paket-yerlesim-bekcisi.test.ts` yeni kuralları (KU-5).
- [ ] 8. `npm run derle` → `npm run paket-hazirla` → `npm run paket` → `npm run paket-sonraki` (KU-6). NSIS derleme hatası bu
      adımda görülür ve düzeltilir.

**Kabul.**

| # | Ölçüt | Komut → beklenen |
|---|---|---|
| KU-1 | Sürüm tek yerde | `node -p "require('./package.json').version"` → `0.9.0` · `git diff --stat package-lock.json` → yalnız sürüm satırları (2 ekleme, 2 silme; başka satır değişirse dur ve lidere sor) · `git grep -n "0\.0\.1" -- apps/desktop/tests/e2e apps/desktop/electron-builder.yml "apps/desktop/arac/*.ts"` → 0 satır |
| KU-2 | `sonrakiSurum`, `vcRedistSec` | `npx vitest run tests/paket-kurallari.test.ts` yeşil; yeni iddialar: `0.9.0` → `0.9.1`, `0.9.9` → `0.9.10`, `0.9` ve `a.b.c` → `surum-gecersiz` · tek aday 14.51.36231 seçilir · 14.44.x + 14.51.x → 14.51.x · 14.9.x + 14.51.x → 14.51.x (sayısal) · yalnız 14.44.x → `vcredist-eski` · boş → `vcredist-yok` · `v145` klasörü aday sayılmaz · `Program Files` ve `Program Files (x86)` kökleri birlikte |
| KU-3 | Lisans notu | `npx vitest run tests/lisans-notu.test.ts` yeşil (sahte kilit + sahte `node_modules`, geçici klasör): geliştirme bağımlılığı girmez · `ad@sürüm` sıralı, yinelenmesiz · lisans dosyası olmayan paket beyan satırıyla girer · beyansız paket `uyarilar`da · `GPL-3.0-only` → `lisans-izinsiz <ad>` · `(MIT OR GPL-3.0-or-later)` geçer · beş sabit bölüm var ve Visual C++ bölümü verilen sürümü taşır · iki koşu bayt bayt eşit · metinde sürücü harfli mutlak yol yok |
| KU-4 | Kaldırma kuralları (statik) | `npx vitest run tests/kurucu-betik-bekcisi.test.ts` yeşil: `lisans.txt` BOM ile başlar ve M1 başlığını taşır · altı `LangString` adı var, dil `1055` · "veri silinecek" işareti tek yerde kurulur ve o yer `/S` ile `--updated` denetimlerinin içindedir · önbellek silme `--updated` denetiminin içindedir · veri kökü yalnız `ProgramData` ortam değişkeninden okunur · boş değişken ve bağlantı (reparse) denetimi silmeden önce gelir · dosyada veri kökü değişkenine uygulanan `RMDir /r` yok · korunan ad `yedekler` · `customCheckAppRunning` kaldırıcı dışındaki dalda şablonun `_CHECK_APP_RUNNING` makrosunu çağırır · kural örnekleri: her kural için bozulmuş örnek metin kırmızı |
| KU-5 | Paket yerleşimi | `npx vitest run tests/paket-yerlesim-bekcisi.test.ts tests/sigorta-bekcisi.test.ts tests/paket-bekcisi.test.ts` yeşil; yeni kurallar: `nsis.license` = `kurucu/lisans.txt`, `nsis.include` = `kurucu/installer.nsh`, `extraFiles` tek kayıt (lisans notu), `installer.nsh`deki önbellek adı = `extraMetadata.name` küçük harf + `-updater`, `paket-sonraki.ts` `--publish never` taşır; her yeni kural için kırmızı örnek |
| KU-6 | Paketleme | `npm run paket-hazirla` çıktısında `VCREDIST surum=14.51.36231` ve `LISANS_NOTU paket=<≥ 200> uyari=<sayı>` · `npm run paket` → `.bin/paket/IlkAdim-Kurulum-0.9.0.exe` ve `latest.yml` `version: 0.9.0` · `.bin/paket/win-unpacked/UCUNCU-TARAF-LISANSLARI.txt` var · `npm run paket-sonraki` → `.bin/paket-sonraki/IlkAdim-Kurulum-0.9.1.exe`, `latest.yml` `version: 0.9.1`; `git status --porcelain apps/desktop/package.json` bu adımdan sonra değişmedi (sürüm 0.9.0) |
| KU-7 | Pencere testi | `npm run derle` sonra `npx playwright test guncelleme` → tümü geçti (kurulu sürüm `0.9.0` görünür) |
| KU-8 | Kapılar | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` |

---

## P2 — Sanal makine araçları ve belgeler (Opus 5.5, efor `high`)

**Dosyalar.** Değişen: `apps/desktop/arac/vm/vm-kabul.ps1`, `apps/desktop/arac/vm/misafir-senaryo.ps1`,
`apps/desktop/arac/vm/misafir-surucu.ps1`, `apps/desktop/arac/vm/adim-uret.ts`, `apps/desktop/tests/vm-betik-bekcisi.test.ts`,
`apps/desktop/tests/vm-adim-uret.test.ts`, `apps/desktop/README.md`, `teknik-mimari.md` (yalnız §21.9, §21.10). Yeni (denemeden
kopyalanıp uyarlanır): `apps/desktop/arac/vm/vm-kur.ps1`, `apps/desktop/arac/vm/iso-yaz.ps1`,
`apps/desktop/arac/vm/misafir-taban.ps1`, `apps/desktop/arac/vm/vm-sil.ps1`, `apps/desktop/arac/vm/autounattend.sablon.xml`.
Salt okunur: `apps/desktop/kurucu/installer.nsh`, `apps/desktop/kurucu/lisans.txt` (P1'in; adlar A1'de), `spike/yerel-windows/arac/vm/`
(kaynak; DEĞİŞMEZ ve silinmez).

**İş.**

- [ ] 1. Beş aracın taşınması (L9): içerik korunur; yalnız deneme yoluna ve `olcum/d5-vm.json` dosyasına yapılan başvurular
      `apps/desktop` yerleşimine (`arac/vm/`, ölçüm çıktısı `.bin/vm/`) çevrilir, "spike" sözcüğü kalmaz. Dört betik UTF-8 BOM'unu
      korur. Bekçide üçüncü sınıf açılır: `KURULUM = ['iso-yaz.ps1', 'misafir-taban.ps1', 'vm-kur.ps1', 'vm-sil.ps1']` — "makineyi
      başlatmaz" kuralından yalnız `vm-kur.ps1` muaftır; öbür kurallar (tuş / fare benzetimi yok, deneme yolu yok, parola ekrana
      yazılmaz) hepsine uygulanır.
- [ ] 2. Sürümden bağımsızlık: `vm-kabul.ps1`de `Kurucu-Adi` ve `Sonraki-Surum` (A2); elle yazılı sürüm kalmaz.
- [ ] 3. `misafir-surucu.ps1`: öğeyi `AutomationId` ile bulma (L10) ve bir metin kutusunun içeriğini okuyup beklenen dizgileri
      arama adımı; var olan adım türleri değişmez. Dosya yalnız ASCII kalır.
- [ ] 4. `adim-uret.ts`: kurucu ve kaldırıcı adım dosyaları (K-14 … K-17); beklenen metinler `kurucu/lisans.txt` ve
      `kurucu/installer.nsh` `LangString`lerinden okunur (koda gömülmez).
- [ ] 5. `misafir-senaryo.ps1`: yeni misafir komutları (etkileşimli / sessiz kaldırma, güncelleme kurucusu, klasör bağlantısı ve
      nişan, önbellek ölçümü, `klasor-ozet` izinli köklerine kurulum klasörü ve önbellek); hepsi L11 kuralıyla.
- [ ] 6. `vm-kabul.ps1`: K-14 … K-17 ("Sanal makine senaryoları" tablosu birebir), on yedi senaryo listesi, `hepsi` sınırı 180 dk;
      geçme koşulları saf ölçüt işlevleridir (var olan üslup) ve sahte girdiyle test edilir.
- [ ] 7. README (kurucu, lisans notu, kaldırma düzeni, sürüm, `paket-sonraki`, on yedi senaryo, taşınan beş araç ve
      "çalıştırılmadı" notu) ve teknik-mimari §21.9 / §21.10.

**Kabul.**

| # | Ölçüt | Komut → beklenen (hepsi `npx vitest run tests/vm-betik-bekcisi.test.ts tests/vm-adim-uret.test.ts` içinde, yeşil) |
|---|---|---|
| VB-1 | Taşıma | "beklenen on iki betik vardır" (sekiz + dört) · `autounattend.sablon.xml` var ve denemedekiyle bayt bayt aynı · on iki betik ve `adim-uret.ts` "spike" içermez · taşınan dört betik BOM ile başlar ve ayrıştırıcı 0 hata verir · `vm-sil.ps1` `-Onay` olmadan silme komutuna ulaşmaz (AST) · `KURULUM` dışındaki koşucu olmayan betikler makineyi başlatmaz |
| VB-2 | Sürümden bağımsızlık | `vm-kabul.ps1` içinde `IlkAdim-Kurulum-` ardından rakam gelen dizgi yok · `Kurucu-Adi` verilen `package.json` metninden adı üretir; bozuk metinde düşer · `Sonraki-Surum` ile `sonrakiSurum` aynı beş girdide aynı sonucu verir (iki dil, tek tablo) |
| VB-3 | Senaryo listesi ve sıra | on yedi ad sırayla tanınır ve her biri çalıştırılır · K-14 … K-17'nin adım ve ölçüt sırası çözümleyiciyle (AST) tablodakiyle aynı: K-15'te "açıkken ret" kaldırmadan önce, özetler kaldırmadan önce ve sonra; K-16'da bağlantı ve nişan kaldırmadan önce, iki onay, ek tur; K-17'de bayraklar tam `--updated /S --force-run`, sessiz kaldırma `/S` |
| VB-4 | Saf ölçütler | kaldırma, veri silme, güncelleme ve lisans ölçüt işlevleri doğru girdide geçer; eksik alan, boş özet, fazladan üst düzey girdi, değişmiş nişan, yanlış sürüm ve bozuk girdide düşer |
| VB-5 | Misafir kuralı | yeni komutlar tanınır · veri köküne yazan, bağlantı kuran ve kaldırıcıyı / kurucuyu çalıştıran komutlar misafir ölçütünün arkasındadır; bu bilgisayarda çalıştırılan komut reddeder ve hiçbir dosya oluşmaz |
| VB-6 | Adım dosyaları | kurucu ve kaldırıcı adımları üretilir; beklenen metinler `lisans.txt` ve `installer.nsh` ile birebir; düğmeler kimlikle (`1`, `6`, `7`); `LangString` adı eksikse üretici düşer |
| VB-7 | Sürücü | `misafir-surucu.ps1` yalnız ASCII, ayrıştırıcı 0 hata; tuş / fare benzetimi yok; yeni adım türleri adım dosyası çözümleyicisinin testinde tanınır |
| VB-8 | Kapılar ve belge | `npm run typecheck` 0 · `npm run lint` 0 · satır atıf üç kip `"isaretsiz":0` · README ve §21.9 / §21.10 "on üç senaryo" demez, `0.0.1` içermez |

---

## Review Focus (gözden geçirme odağı)

1. **Veri kökünde ya da içinde başka yere yönlendiren klasör bağlantısı** → hedefin içeriği silinmez (kanıt 9, KU-4, K-16).
2. **Güncelleme sırasında eski sürümün kaldırıcısı** hiçbir soru sormaz, veriyi ve önbelleği silmez (KU-4, K-17).
3. **`ProgramData` değişkeni boş ya da veri kökü yok** → silme hiç başlamaz; sürücü köküne ya da başka klasöre taşan yol oluşmaz
   (KU-4).
4. **Program açıkken kaldırma** → hiçbir dosya silinmez; çıkış kodu 2 (K-15).
5. **Lisans sayfasında Türkçe harfler** bozulmaz (KU-4 BOM, K-14 pencereden okuma).
6. **İzinsiz lisanslı bir paket bağımlılıklara girerse** paketleme durur (KU-3).
7. **Bilgisayarda birden çok ya da eski Visual C++ sürümü** → en yenisi seçilir, eskisi reddedilir (KU-2).

## Lider adımları

1. Onaydan sonra kararlar karta ve aşama planına yazılır; iki oturum açılır, `get_session` ile model ve efor doğrulanır.
2. Denetim: `git diff` okuması, sahiplik (`git diff --name-only` iki dosya listesine karşı), kabul tablolarının liderce koşulması;
   `postgrest-LICENSE.txt` özetinin kaynakla karşılaştırılması; üretilen lisans notunun ve uyarı satırlarının okunması; üretilen
   NSIS betiğinde (`.bin/paket/builder-debug.yml` ve derleme çıktısı) makroların yerinin okunması.
3. Tam kapılar (işçiler boştayken): masaüstü `typecheck`, `lint`, tam `vitest`, tam `e2e`, `duman`, `ui:tara`, `ui:dugme`, gömülü
   pgTAP (116 / 4 957; veritabanı değişmedi) · sigorta okuması (yedi değer) · satır atıf üç kip 0. Web kaynağı değişmez; web'de
   yalnız depo çapında tarayan bekçiler koşulur.
4. Paketleme: `paket-hazirla` → `paket` → `paket-sonraki`; iki kurucunun boyutu ve özeti kayda geçer.
5. **Sanal makine (kullanıcıya önceden haber verilir; boş bellek ≥ 11 GB ölçülür; masaüstü e2e ile aynı anda koşulmaz):** önce
   K-14, K-15, K-16, K-17 tek tek (her biri en çok 25 dk), sonra `hepsi` (on yedi senaryo, yaklaşık 105 dk). Her koşudan sonra
   `durum=Off kontrolNoktalari=temiz`. Kalan senaryo düzeltmesi aynı oturuma geri gönderilir (en çok iki kez).
6. Lisans sayfasının ve altı iletinin sanal makine ekran görüntüleri kullanıcıya gösterilir.
7. Kapanış: CLAUDE.md masaüstü maddesi (on üç → on yedi senaryo, süre, kurucu adı), aşama planına K-Y8-26 … 28 ve sapmalar,
   `graphify update .`, "Koşu kaydı", hafıza, 5 satırlık özet → kullanıcı onayıyla tek yerel commit (push Y8-7'ye dek yok).

## Kapsam dışı

- Simge, kurucu görselleri, açılış görseli (Y9, K-Y8-18) · kod imzalama (K-Y8-18; güvenlik girdisi 3: güven GitHub hesabına dayanır).
- Program içinde "Lisanslar" ekranı · lisans metninin İngilizcesi.
- CI ve yayım hattı (Y8-7, Y8-8); CI koşucusundaki Visual C++ sürümünün 14.51 eşiğini tutup tutmadığı Y8-8'de ölçülür.
- Gerçek adresten güncelleme, birkaç sürüm atlayan ve migration'lı güncelleme, disk şifrelemesi açık makine (Y8-10).
- Deneme klasörünün (`spike/yerel-windows/`) silinmesi: Y8-10'da, ayrıca sorulur. Bu koşuda HİÇBİR dosya silinmez.
- Taşınan `vm-kur.ps1` / `vm-sil.ps1`in gerçek koşusu (L9).
- Devirler: `tests/kilit-yonetici.test.ts` yük altında zaman aşımı (Y8-5 bulgusu) · `npm audit` 2 orta düzey (`semver`) ·
  otomatik güvenlik taramasının iki önerisi (kurucu imzası — yukarıda; indirme sunucusu son ekinin daraltılması — Y8-8'de gerçek
  adresler ölçülünce).

## Koşu kaydı

- **2026-12-18 — onay ve açılış.** Kullanıcı: "Onaylıyorum". İki oturum açıldı; ikisinde de model `claude-opus-5-5`, efor `high`
  doğrulandı (lider Fable 5.2, efor `high`).
- **2026-12-18 — kanıt 14 eksikti (P2 bulgusu, lider ölçtü).** Denemedeki `vm-kur.ps1` ve `vm-sil.ps1`, denemenin kendi
  `vm-ortak.ps1` dosyasındaki on sabite, `Yaz-Olcum` işlevine ve `Tus-Bas` işlevine (sanal makine konsoluna Hyper-V üzerinden Enter
  gönderir; Windows kurulumunun "bir tuşa basın" ekranı) dayanıyor; ürünün `vm-ortak.ps1` dosyasında bunlar yok. Lider kararı: ürün
  `vm-ortak.ps1` dosyasına dokunulmaz (dosya listesi değişmez); sabitler ve `Yaz-Olcum` taşınan betiklerin kendi içine yazılır
  ("içerik korunur" cümlesinden sapma). `Tus-Bas` bekçinin "tuş benzetimi yok" kuralına istisna gerektirdiği için kullanıcıya soruldu;
  yanıta dek yazılmaz.
- **2026-12-18 — ilk kopya izni (P2).** Taşınan beş dosya yalnız ilk oluşturmada `cp` ile bayt bayt kopyalanır (dört betik UTF-8
  BOM'lu ve LF satır sonlu, biri 72 KB; `autounattend.sablon.xml` VB-1 gereği bayt bayt aynı kalmalı). Koşullar: hedef önceden yok,
  kaynak değişmez, kopyadan sonra SHA-256 karşılaştırması, sonraki her değişiklik yalnız Edit ile, her Edit'ten sonra BOM ve CR
  sayımı. Başka hiçbir depo dosyası için geçerli değildir.
- **2026-12-18 — K-15 netleştirmesi (P2 sorusu).** "Açıkken veri özeti değişmedi" ölçülemez (program açıkken küme ve günlük dosyaları
  değişir). Ölçüt şöyle okunur: çıkış kodu 2 · kurulum klasörünün özeti birebir aynı · veri kökünde önce var olan her dosya sonra da
  var (silinen yok). Kapalıyken yapılan kaldırmada veri kökü özeti yine birebir aynıdır. P2'nin "önbelleği senaryo doldursun" önerisi
  reddedildi: önbelleği kurucu doldurur (şablonun `include/installer.nsh` dosyası kurucuyu `<önbellek>\installer.exe` olarak kopyalar);
  K-15 ve K-17 önbellek ölçütleri karttaki gibi kalır.
- **2026-12-18 — KU-7 kırmızısı (P1 sorusu, lider ölçtü).** Sahte beslemenin sunduğu yeni sürüm varsayılanı `0.0.2`; kurulu sürüm
  0.9.0 olunca "Program güncel" çıktı. P1'in `guncelleme.spec.ts` içindeki izni genişledi: `KURULU_SURUM` satırına ek olarak `besleme`
  sarmalayıcısında `yeniSurum: sonrakiSurum(KURULU_SURUM)` ve tek ithal satırı. Yardımcı dosyaya dokunulmaz; dosya listesi değişmedi
  (dayanak L1).
- **2026-12-18 — `Tus-Bas` istisnası ONAYLI (kullanıcı: "Evet").** Sanal makinenin açılış ekranına Hyper-V üzerinden Enter gönderen
  işlev yalnız `vm-kur.ps1` içinde durur. VB-1'e eklenen kural: `TypeKey` / `TypeScancodes` / `Msvm_Keyboard` öbür on bir betikte yasak,
  `vm-kur.ps1`de yalnız `Tus-Bas` gövdesinde; var olan tuş / fare benzetimi kuralı on iki betikte aynen sürer.
- **2026-12-18 — iki işçi bitti; lider denetimi.** Sahiplik: değişen 15 + yeni 12 dosyanın hepsi paket listelerinde; deneme klasörü
  değişmedi (`git status --porcelain spike` boş). `kurucu/lisans.txt` M1 ile birebir (BOM var; satır sonu LF — Write aracı CRLF yazmıyor,
  kabul edildi; lisans sayfası sanal makinede okunacak). `postgrest-LICENSE.txt` kaynakla aynı (1075 bayt, SHA-256 aynı). Lisans notu
  385 KB, 220 paket, tek uyarı (beyansız bir paket). `typecheck` 0, `lint` 0, satır atıf üç kip 0. Kaldırıcının çıkış kodu yalnız
  kopya + `_?=<kurulum klasörü>` ile okunabiliyor (NSIS kaldırıcısı kendini geçici klasöre kopyalayıp hemen döner); P2 misafir komutunu
  böyle yazdı — elektron-builder'ın kendi kurucusu da eski sürümü böyle kaldırır.
- **2026-12-18 — L10 düzeltmesi (lider ölçümü, bu bilgisayarda zararsız deneme kutusuyla).** Tek düğmeli (yalnız Tamam) ileti
  kutusunda düğmenin kimliği `1` değil `2`dir (`GetDlgCtrlID`: `MB_OK` → `Button:2`; `MB_OKCANCEL` → `1`, `2`; `MB_YESNO` → `6`, `7`).
  M2-1, M2-4, M2-5, M2-6 tek düğmelidir: adımlarda kimlik `2` kullanılır; şablon sorusunda Tamam `1` kalır. Düzeltme P2'ye gönderildi
  (birinci geri gönderim) ve ilk seferde kapandı: `KIMLIK.tekTamam`, kimlik `installer.nsh`teki `MessageBox` bayrağından doğrulanır
  (`ileti-dugme <ad>`).
- **2026-12-18 — lider kapıları (işçiler boştayken).** Masaüstü tam `vitest` 104 dosya / 1916 test, çıkış 0 · gömülü pgTAP 116 dosya /
  4957 iddia, `veriDegisti=0` · düzeltme sonrası `typecheck` 0, `lint` 0, altı hedef dosya 249 / 249, satır atıf üç kip 0 ·
  `DUMAN_OK` (Electron 45.7.0) · `ui:tara` 2 / 2 · `ui:dugme` 1 / 1 · **tam e2e 197 geçti, 4 düştü** (`surucu-y7.spec.ts` K-10 … K-13,
  hepsi aynı iddia).
- **2026-12-18 — e2e kırmızısı: sürücüde üçüncü `PostMessage` satırı.** `surucu-y7.spec.ts` `testSonu` bekçisi sürücüde `PostMessage`
  geçen satırı ikiyle sınırlar (2026-12-16 kullanıcı onaylı tek istisna: saat adımının `WM_CHAR` iletileri). P2 kurucu / kaldırıcı
  düğmelerine basmak için üçüncü bir satır ekledi (`Kimlikle-Bas`, `WM_COMMAND`); kendi kabul tablosunda e2e olmadığı için görmedi.
  Lider ölçümü (deneme kutusu): klasik ileti kutusunun düğmesi UI Automation'da `ControlType.Pane` görünüyor ve `InvokePattern`
  sunmuyor — düğmeye pencere iletisi olmadan basmanın yolu yok. İstisnanın genişletilmesi ve `surucu-y7.spec.ts` dosyasının P2
  listesine girmesi kullanıcıya soruldu. Aynı ölçüm üzerine ikinci geri gönderim: sürücü düğmeyi denetim türüyle değil pencere
  sınıfıyla bulur, metni desen yoksa `WM_GETTEXT` ile okur (ilk seferde kapandı: `typecheck` 0, `lint` 0, iki hedef dosya 192 / 192).
- **2026-12-18 — ikinci sürücü istisnası ONAYLI (kullanıcı: "Evet").** Sürücü yalnız kurucunun ve kaldırıcının kendi pencerelerindeki
  düğmeye pencere iletisiyle (`WM_COMMAND`) basar. `apps/desktop/tests/e2e/surucu-y7.spec.ts` P2'nin dosya listesine girdi: `testSonu`
  bekçisi "tam üç satır; üçüncüsü yalnız `Kimlikle-Bas` gövdesinde, yalnız `WM_COMMAND`, yalnız `ileti` ve `kimlik-bas` adımlarından"
  diye sıkılaştırılır; aynı sınır `vm-betik-bekcisi` içinde de kilitlenir.
- **2026-12-18 — bekçi güncellendi, lider yeniden ölçtü.** `surucu-y7.spec.ts` farkı okundu (yalnız `testSonu` ve yardımcısının yorumu;
  gevşetme yok). `typecheck` 0 · `lint` 0 · sekiz hedef dosya 262 / 262 · sürücüyü kullanan pencere testleri (`npx playwright test
  surucu`) 5 / 5 (ilk tam koşuda düşen dördü dahil). Tam e2e baştan koşulmadı: ilk tam koşudan (197 geçti) sonra değişen dosyalar
  yalnız `arac/vm/misafir-surucu.ps1`, `arac/vm/adim-uret.ts` ve testleridir; öbür 196 test bunlara bağlı değildir.
- **2026-12-18 — lider paketlemesi.** `paket-hazirla`: `VCREDIST surum=14.51.36231`, `LISANS_NOTU paket=220 uyari=1`
  (`lisans-beyani-yok buffers@0.1.1`), `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0` · `paket`: `IlkAdim-Kurulum-0.9.0.exe` 159 915 868
  bayt · `paket-sonraki`: `IlkAdim-Kurulum-0.9.1.exe` 159 916 086 bayt, `PAKET_SONRAKI_OK surum=0.9.1`. Sigortalar (çalıştırmadan okuma):
  `RunAsNode` kapalı, çerez şifreleme açık, `NodeOptions` ve `--inspect` kapalı, asar bütünlüğü açık, yalnız asar'dan yükleme açık,
  dosya protokolü ayrıcalığı kapalı. Kurulum klasöründe `UCUNCU-TARAF-LISANSLARI.txt` var. Hiçbir `.exe` çalıştırılmadı.
- **2026-12-18 — bellek.** Tur öncesi boş bellek 7,2 – 7,8 GB ölçüldü (gerek ≈ 11 GB). Kullanıcı onayıyla ("evet, kapat") hafıza
  eklentisinin arka plan süreci durduruldu ve işi bitmiş sekiz işçi oturumu (Y8-4 P1 – P4, Y8-5 P1 – P4) arşivlendi; boş bellek 12,3 GB.
- **2026-12-18 — K-14 GEÇTİ (112 sn).** `lisans-sayfasi` `SURUCU_OK adim=2` (lisans kutusu 2562 karakter okundu; ilk satır ve
  "Kişisel Verilerin Korunması Kanunu'ndan" parçası bulundu — Türkçe harfler bozulmadı; "Kabul ediyorum" düğmesine `WM_COMMAND` ile
  basıldı) · `lisans-kurulumu` `kod=0 programAcildi=False lisansNotuBayt=385112` · `uac-istemi` yok · sonra `durum=Off
  kontrolNoktalari=temiz`. Eksik: senaryo ekran görüntüsünü yalnız sonda alıyor; "Lider adımları" 6. maddedeki lisans sayfası ve
  ileti görüntüleri bugünkü araçla çekilemiyor.
- **2026-12-18 — K-15 KALDI (1370 sn); neden sürücüde, kaldırıcıda değil.** `acikken-kaldirma`: `SURUCU_HATA adim=1 islem=ileti
  neden=ILETI kimlik=1 metin=IlkAdim kaldırmak istediğinize Eminmisiniz?`. Kök neden: `Ileti-Yurut` gövdesindeki `Write-Output
  ('ILETI …')` satırı işlevin dönüş değerine karışıyor; çağıran `$neden = Ileti-Yurut …` bir dizi alıyor ve `$neden -ne ''` boş
  olmayan öğe bulduğu için başarılı basışı hata sayıyor (aynı döngüde `metin-oku` satırı doğrudan döngüde yazdığı için K-14 geçti).
  Basışın kendisi çalıştı: şablon sorusuna Tamam'dan sonra kaldırıcı "İLK ADIM açık. Önce programı kapatın, sonra kaldırmayı yeniden
  başlatın." iletisini gösterdi (M2-1 metni birebir; `customCheckAppRunning` çalışıyor). Öbür düşen ölçümler bu ilk hatanın
  ardılıdır: açık kalan ilk kaldırıcı kopyayı kilitledi (`IlkAdimKaldirici.exe … başka bir işlem tarafından kullanıldığından`),
  ikinci sürücü koşusu o iletiyi şablon sorusu sandı (`dugme-yok`: tek düğmeli kutuda kimlik 2). Ayrı bulgu: `acikken-veri-silinmedi`
  `once=1927 sonra=1786 eksik=148` — kaldırıcı ileti kutusunda beklerken (hiçbir şey silmeden) program on dakika açık kaldı; canlı
  programın kendi dosya devri (veritabanı günlük kesimleri, önbellek) ad bazlı ölçütü düşürüyor. Lider hatası: 2026-12-18 K-15
  netleştirmesindeki "veri kökünde silinen dosya yok" ölçütü canlı veritabanı üzerinde kırılgan. Geçenler: `veri-koku-ayni`,
  `yeniden-kurulum-kodu`, `kurtarmasiz-acildi`, `uac-istemi`. Sonra `durum=Off kontrolNoktalari=temiz`. P2 iki geri gönderimini
  kullandığı için lider durdu ve durumu kullanıcıya taşıdı.
- **2026-12-18 — üçüncü gönderim ONAYLI (kullanıcı: "evet, üçü de").** (1) Sürücü düzeltmesi: `Ileti-Yurut` yalnız neden dizesini
  döndürür; `kaldir` / `kaldir-sessiz` kopyadan önce kalmış `IlkAdimKaldirici` süreçlerini sonlandırır. (2) Ölçüt değişikliği:
  `acikken-veri-silinmedi` kalkar, yerine `acikken-veri-ust-duzey-ayni` (veri kökünün üst düzey girdileri aynı); tam özet
  karşılaştırması (`veri-koku-ayni`) ve `kayit-yerinde` aynen kalır. (3) Ara ekran görüntüleri: `ileti` ve `metin-oku` adımlarına
  isteğe bağlı `ekran` alanı; sürücü düğmeye basmadan önce ekranı kaydeder (`CopyFromScreen`, yalnız okuma), ana makine
  `.bin/vm/sonuc/<senaryo>-ekran-<ad>.png` olarak alır; görüntü kanıttır, kabul ölçütü değildir.
- **2026-12-18 — üçüncü gönderim kapandı, lider ölçtü.** `typecheck` 0 · `lint` 0 · iki hedef dosya 200 / 200 · sürücüyü kullanan
  pencere testleri 5 / 5 (12,2 dk). P2 taramada aynı hatayı `Kapat` işlevinde de buldu (`SURUCU_ONAY basildi` satırı dönüş değerine
  karışıyordu) ve düzeltti. İndirilen görüntünün adı `<senaryo>-ekran-<sürücü koşusu>-<ad>.png` (aynı adlı görüntüler üst üste
  yazılmasın diye; karttan sapma, kabul edildi).
- **2026-12-20 — bellek.** Boş bellek 9,6 – 9,9 GB ölçüldü; hafıza eklentisi süreci kendiliğinden yeniden başlamıştı. Kullanıcı
  onayıyla ("Evet, durdur ve başla") yeniden durduruldu; 11,3 GB.
- **2026-12-20 — K-15 ikinci koşu KALDI (960 sn); kaldırma bölümünün tamamı GEÇTİ.** Geçenler: `acikken-kaldirma` `SURUCU_OK
  adim=2` · `acikken-cikis-kodu` 2 · `acikken-kurulum-klasoru-ayni` 1654 / 1654, özet aynı · `acikken-veri-ust-duzey-ayni` 7 / 7 ·
  `onbellek-dolu` 159 915 868 bayt (önbelleği kurucu doldurdu) · `kaldirma-veri-kalsin` `SURUCU_OK adim=3` · `kaldirma` `kod=0
  ileti=2`, kurulum klasörü, kısayol ve önbellek yok · `veri-koku-ayni` 1784 / 1784, özet aynı · `son-ileti-veri-koku` M2-4 metni
  `C:\ProgramData\IlkAdim` ile · `uac-istemi` yok. Düşenler (`yeniden-kilit`, `kayit-yerinde`, `kurtarmasiz-acildi`) tek kök
  nedenden: var olan `Kur` işlevi sonucu sabit adlı `kurulum-kod.txt` dosyasından bekliyor; aynı sanal makinede İKİNCİ kurulumda
  ilk kurulumdan kalan dosya beklemeyi anında bitiriyor (`yeniden-kurulum-kodu` 7 sn'de "0" okudu), program kurulum bitmeden
  açılmaya çalışılıyor (ekran: "Windows … `IlkAdim.exe` dosyasını bulamıyor"). `Kur` Y7'de sanal makine başına tek kurulum için
  yazılmıştı; K-15 ve K-16 onu ikinci kez çağıran ilk senaryolardır (aynı hata K-16'da da çıkar). Ürün kusuru değil. Ayrı iki bulgu
  (ekran görüntüleri, kanıt): tam ekran PNG 4 MB'ı aşınca indirme son 4 MiB'ı alıyor (bozuk dosya); ileti kutusu görev komut
  penceresinin arkasında kaldığı için tam ekran görüntüde görünmüyor. Sonra `durum=Off kontrolNoktalari=temiz`. Dördüncü gönderim
  kullanıcıya soruldu.
- **2026-12-20 — dördüncü gönderim ONAYLI (kullanıcı: "Evet, gönder").** (1) `Kur` her çağrıda kendi sonucunu bekler (eski sonuç
  dosyası okunamaz); aynı kalıp öbür yerlerde taranır. (2) Ekran görüntüsü tam ekran yerine yalnız ilgili pencereyi kaydeder
  (`PrintWindow`; yalnız okuma, odak değiştirmez); 4 MiB'ı aşan görüntü indirilmez.
- **2026-12-20 — lisans metni CRLF (kullanıcı, P1 oturumunda doğrudan).** Kullanıcı P1 oturumunda `kurucu/lisans.txt` dosyasının
  kartın istediği CRLF satır sonuna çevrilmesini onayladı (2737 → 2768 bayt, 31 satır; metin ve BOM aynı) ve kurucuların o an
  yeniden üretilmemesini söyledi ("Şimdilik kalsın"). Sonuç: `.bin` altındaki iki kurucu (18 Aralık 20:26 – 20:27) lisans metninin
  LF'li hâlini taşıyor; K-14 ve K-15 koşuları o kurucularla yapıldı. Tam turdan önce lider `paket` ve `paket-sonraki` ile kurucuları
  yeniden üretir ve K-14'ü yeni kurucuyla yeniden koşar.
- **2026-12-20 — dördüncü gönderim kapandı, lider ölçtü.** `Sonuc-Dosyasi` (çağrıya özgü ad) `Kur`, `Surucu-Kos` ve K-7'nin kod
  dosyasında; `Ekran-Png` `GetWindowRect` + `PrintWindow(…, 2)` ile yalnız ilgili pencereyi kaydediyor. `typecheck` 0 · `lint` 0 ·
  sekiz hedef dosya 270 / 270 · `PostMessage` satırı 3 · sürücüyü kullanan pencere testleri 4 geçti, 1 düştü (K-11: `SURUCU_HATA
  adim=11 islem=geri neden=kucuk-pencere-yok`); K-11 tek başına iki kez yeniden koşuldu, ikisi de geçti (4,3 dk) — yük altında
  rastlantısal düşme, `Geri` işlevi bu koşuda değişmedi; devir listesine. Kapsam dışı bulgu (P2): `vm-oturum-olcum.ps1` her döngüde
  aynı `olcum-izle.csv` dosyasını bekliyor (aynı kalıp olabilir) — devir.
- **2026-12-20 — lider paketlemesi (CRLF lisans metniyle).** `VCREDIST surum=14.51.36231` · `LISANS_NOTU paket=220 uyari=1` ·
  `PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0` · `IlkAdim-Kurulum-0.9.0.exe` 159 915 876 bayt · `IlkAdim-Kurulum-0.9.1.exe`
  159 916 095 bayt (`PAKET_SONRAKI_OK surum=0.9.1`). Hiçbir `.exe` çalıştırılmadı.
- **2026-12-20 — dört yeni senaryo tek tek GEÇTİ (yeni kurucularla; her birinden sonra `durum=Off kontrolNoktalari=temiz`).**
  - **K-14 (109 sn):** `lisans-sayfasi` `SURUCU_OK adim=2` · `lisans-kurulumu` `kod=0 programAcildi=False lisansNotuBayt=385112` ·
    `uac-istemi` yok.
  - **K-15 (329 sn):** program açıkken `acikken-cikis-kodu` 2, kurulum klasörü 1654 / 1654 özet aynı, veri kökü üst düzey 7 / 7 ·
    `onbellek-dolu` 159 915 876 bayt · `kaldirma` `kod=0 ileti=2`, kurulum klasörü, kısayol ve önbellek yok · `veri-koku-ayni`
    1783 / 1783 özet aynı · son ileti `C:\ProgramData\IlkAdim` yolunu taşıyor · `yeniden-kurulum-kodu` 0 · `yeniden-kilit` ve
    `kayit-yerinde` `SURUCU_OK` · `kurtarmasiz-acildi` `kurtarma=0 kurulum=mevcut sureMs=19525`.
  - **K-16 (265 sn):** `baglanti-kuruldu` 2 · Evet → Hayır turu `vazgec-cikis-kodu` 0, veri kökü 1778 / 1778 özet aynı · Evet → Evet
    `kaldirma` `kod=0 ileti=4` · `veri-silindi-yedek-ve-nisan-kaldi`: üst düzeyde yalnız `yedekler`, yedekler 1 / 1 özet aynı,
    `.ilkyedek` 1, nişan klasörü 1 / 1 özet aynı (klasör bağlantısının hedefi silinmedi).
  - **K-17 (301 sn):** `guncelleme` `kod=0 ileti=0 surum=0.9.1` · `kendiliginden-acildi` · `guncel-kilit` ve `kayit-yerinde`
    `SURUCU_OK` · `kurtarmasiz-acildi` `kurtarma=0 kurulum=mevcut sureMs=15657` · `onbellek-duruyor` · `dosyalar-korundu` 2 / 2 ·
    `yedekler-korundu` 1 / 1 · `sessiz-kaldirma` `kod=0 ileti=0`, kurulum klasörü, kısayol ve önbellek yok · `veri-koku-ayni`
    1789 / 1789 özet aynı.
  - Ekran görüntüleri (`.bin/vm/sonuc/K-1x-ekran-*.png`, 2,6 – 21,6 KB, yalnız ilgili pencere): lisans sayfası, şablon sorusu ve beş
    ileti (program açık, veri sorusu, veri onayı, veriler kaldı, veriler silindi). Altısı kullanıcıya gösterildi. Altıncı ileti
    ("veriler silinemedi") hiçbir senaryoda çıkmıyor; görüntüsü yok.
  - Kapsam dışı gözlem (kurucu şablonunun kendi metinleri, bu koşuda değişmedi): pencere başlıkları ve şablon sorusu program adını
    `IlkAdim` olarak yazıyor ("IlkAdim Kurulumu", "IlkAdim Kaldırma"); şablonun Türkçe sorusu "IlkAdim kaldırmak istediğinize
    Eminmisiniz?" (yazım şablondan).
- **2026-12-20 — tam tur başladı.** `vm-kabul.ps1 -Senaryo hepsi` (17 senaryo) 23:23'te bağımsız süreçte başlatıldı; başlarken boş
  bellek 16,6 GB, makine `durum=Off kontrolNoktalari=temiz`.
- **2026-12-21 00:33 — tam tur bitti (23:23 – 00:33, 4 228 sn): on yedi senaryonun on beşi geçti, 169 ölçütün 167'si.** Sonda
  `durum=Off kontrolNoktalari=temiz`. Yeni dört senaryo (K-14 106 sn, K-15 318 sn, K-16 257 sn, K-17 305 sn) turun içinde de geçti.
  - Kurulum 21,3 sn; açılıştan panele 13,1 sn; bellek 681 MB; olağan ikinci açılış 1 762 ms (K-4); yeniden başlatma sonrası 4 123 ms,
    kapatıp açma sonrası 3 730 ms (K-9).
  - **K-5 kaldı — tek ölçüt:** `acilis-suresi-ms` `sureMs=5834`, sınır 5 000 ms (K-Y7-40). Aynı senaryonun öbür on ölçütü geçti
    (temiz duruş, kurtarmasız açılış). Y7-10 turunda aynı ölçüm 4 607 ms'ydi ("sınıra yakın" notuyla).
  - **K-11 kaldı — gece yarısı yarışı (test düzeni, ürün kusuru değil):** `kura-kur` `SURUCU_HATA adim=38 islem=bekle
    neden=bulunamadi`. Senaryo misafir saatiyle 23:59 – 00:00'da koştu: tören tarihi "Bugün" ile 20.12.2026 seçildi, tören saati
    gece yarısını geçince 00:11 oldu; geçmiş tarihli tören reddedildi, "Kura oluşturuldu." iletisi gelmedi (`K-11.png`: form açık,
    tarih 20.12.2026, saat 00:1x, görev çubuğu 21.12.2026 00:00).
  - İkisi 00:34'te tek başına yeniden koşturuldu (K-5, K-11, K-5); üçü de GEÇTİ, her birinden sonra `durum=Off
    kontrolNoktalari=temiz`: K-5 `sureMs=4608` (259 sn) · K-11 `kura-kur` `SURUCU_OK adim=45`, tutanak PDF 27 187 bayt (1 051 sn) ·
    K-5 `sureMs=3933` (257 sn). K-5'in dört ölçümü (Y7-10 dahil): 4 607, 5 834, 4 608, 3 933 ms — sınırın (5 000 ms) çevresinde
    dalgalanıyor; K-9'un açılışları (4 123 / 3 730 ms) Y7-10 ile aynı düzeyde, kalıcı yavaşlama görünmüyor. Devir: K-5 sınırı
    ölçüm dağılımına göre yeniden değerlendirilir; K-11 gece yarısına denk gelirse düşer (tur 22:45 – 00:00 arasında başlatılmaz
    ya da senaryo tarihi saatle birlikte hesaplar).
- **2026-12-21 — son ölçüm (P2'nin dört gönderiminden ve lisans CRLF'sinden sonra; işçiler boşta, sanal makine kapalı).**
  - Masaüstü tam `vitest`: 104 dosyanın 103'ü, 1 927 testin 1 926'sı geçti. **Düşen tek test bu koşunun dokunmadığı koddadır:**
    `tests/arka-uc.test.ts` › `it('YY-6, YG-7 — kilitliyken yedek alınır; durdur() süren yedeği 3 saniyede bırakır, …')` —
    `expected 5066.59… to be less than 3000`. Dosya tek başına iki kez: 4 860 ms ve 3 261 ms (ikisi de düştü). Test tek başına dört
    kez (`-t "YY-6, YG-7"`): üçü geçti, biri 5 218 ms ile düştü. Yedi ölçümde dört düşme — rastlantısal; `apps/desktop/src` ve test
    dosyası bu koşuda değişmedi (`git status` listesinde yok), aynı test bu koşunun ilk tam ölçümünde (2026-12-18, 104 / 1 916)
    geçmişti. **Kapsam dışı bulgu / devir:** yedek sürerken `durdur()` 3,3 – 5,2 sn sürebiliyor; 3 sn sınırı (Y8-3) ya ölçüm
    dağılımına göre yeniden değerlendirilir ya da durdurma hızlandırılır.
  - Web depo bekçileri (`satir-atif-bekcisi`, `bulut-bekcisi`, `yerel-anlatim-bekcisi`): 3 dosya, 142 / 142.
  - Satır atıf üç kip: `"isaretsiz":0` (yorum 204, başlık 5, belge 8 939).
  - Sahiplik: `git status --porcelain` 29 girdi (hepsi paket listelerinde), `spike/` 0, son commit `2251b5d4`.
  - Tam e2e yeniden koşulmadı (2026-12-18 ölçümü 197 / 4; düşen dördü sürücü bekçisiydi ve düzeltildi). Gerekçe: o ölçümden sonra
    değişen dosyalar yalnız `arac/vm/*`, `tests/vm-*.test.ts`, `tests/e2e/surucu-y7.spec.ts`, `kurucu/lisans.txt` ve belgelerdir;
    bunları okuyan pencere testleri yalnız sürücü dosyasındadır ve o dosya üç kez yeniden koşuldu (son: 4 geçti + K-11 iki kez tek
    başına geçti).
- **2026-12-21 01:44 — tam turun ikinci koşusu başladı** (amaç on yedi senaryonun tek turda geçmesi); başlarken boş bellek 15,7 GB,
  makine `durum=Off kontrolNoktalari=temiz`.
- **2026-12-21 03:10 — tam turun ikinci koşusu bitti: 16 / 17 senaryo, 177 / 178 ölçüt** (`KABUL senaryo=hepsi sonuc=kaldi
  sureSn=5144`; günlük `.bin/vm/kosu-hepsi2.cikti.log`); sonda `VM_DURUM … durum=Off kontrolNoktalari=temiz`. K-1 … K-16 geçti
  (K-5 `acilis-suresi-ms sureMs=4265`, K-9 açılışları 3684 / 3713 ms, K-11 geçti). Tek düşen ölçüt **K-17 `yedekler-korundu`**:
  `once=1 sonra=1 eksik=1` (beklenen `eksik=0`).
  - **Neden — ölçüt hatası, ürün doğru çalışıyor.** `K-17-ilkadim.log`: ilk kapanışta `yedek-alindi neden=kapanis` (sürüm 0.9.0),
    güncellemeden sonraki kapanışta yine `yedek-alindi neden=kapanis` ve hemen ardından `yedek-saklama tur=bilgisayar silinen=1`.
    Saklama kuralı (Y8-3, `apps/desktop/src/cekirdek/yedek/saklama.ts` `silinecekler`) bilgisayarda günlük havuzdan her günün
    yalnız SON yedeğini tutar; aynı gün alınan ikinci kapanış yedeği birincisinin yerine geçer. Ölçüt ise "önceki her yedek
    dosyası duruyor" diyor (`vm-kabul.ps1` `Senaryo-K17`, `Kapsar-Olcutu $yedekOnce $yedekSonra`) — ikinci kapanış yedek alırsa
    kuralla çelişir.
  - **Neden önceki üç koşuda geçti:** kapanış yedeği yalnız veritabanı son yedekten beri değiştiyse alınır (`yonetici.ts`
    `degistiMi`: işlem kimliği karşılaştırması). Önceki koşularda `once=1 sonra=1 eksik=0` ölçüldü; bu yalnız ikinci kapanışta
    yedek ALINMADIYSA mümkündür. Bu koşuda 26 saniyelik ikinci oturumda veritabanına bir şey yazıldı (`K-17-pg.log` kapanış
    denetim noktası: `wrote 55 buffers`, `distance=275 kB`). Neyin yazdığı ölçülmedi; sürücü adımları (kilit açma, öğrenci
    listesine bakma) üç geçen koşuda da aynıydı, bu yüzden aday PostgreSQL'in arka plandaki kendi işidir (istatistik
    güncellemesi). Sonuç: ölçüt rastlantıya bağlı düşer.
  - **Önerilen düzeltme (kullanıcı onayı bekliyor; kabul ölçütü değişir, dosya P2'nin):** `yedekler-korundu` şunu ölçsün —
    kapanıştan sonra klasörde en az bir yedek var VE eksilen her eski yedekten daha yeni bir yedek var (saklama kuralının
    yerine koyduğu). Düzeltmeden sonra K-17 tek başına iki kez, ardından tam tur üçüncü kez koşulur.
  - **Kapsam dışı gözlem (Y8-3 kodu, bu koşu dokunmadı):** yönetici hiçbir şey değiştirmeden kapatsa da arka plandaki bir
    veritabanı yazması `degistiMi`yi doğru yapabiliyor; sonuç gereksiz bir kapanış yedeğidir (zararsız, veri kaybı yok).
- **2026-12-21 — P2'ye beşinci gönderim (kullanıcı onayı: "Evet, gönder").** Kabul ölçütü değişikliği: K-17 `yedekler-korundu`
  artık yeni saf işlev `Yedek-Korundu-Olcutu` ile ölçülür — kapanıştan sonra klasörde yedek var; eksilen her eski yedekten kesin
  daha yeni damgalı bir yedek var (ad kalıbı saklama.ts `AD` ile aynı); aynı adla içeriği değişen dosya düşer. `dosyalar-korundu`
  değişmez (`Kapsar-Olcutu`). Bekçiye sekiz durumlu işlev testi eklenir. Aynı gönderimde üç eski belge notu: README ve
  teknik-mimari §21.10 "henüz çalıştırılmadı" cümleleri, §0 "on üç senaryoyla" → "on yedi". Dosyalar: `vm-kabul.ps1`,
  `vm-betik-bekcisi.test.ts`, `apps/desktop/README.md`, `teknik-mimari.md`.
- **2026-12-21 07:19 — beşinci gönderim kabul (lider ölçümü).** `Yedek-Korundu-Olcutu` okundu (aynı adla içeriği değişen dosya
  ve kalıba uymayan ad düşer); `Senaryo-K17` yedekleri bu işlevle, dosyaları `Kapsar-Olcutu` ile ölçüyor. `npm run typecheck` 0,
  `npm run lint` 0, `npx vitest run` dört bekçi dosyası 228 / 228, satır atıf üç kipte `"isaretsiz":0`, `PostMessage` satırı 3,
  `vm-kabul.ps1` yalnız ASCII ve CR 0. Sahiplik: son gönderimde değişen depo dosyaları yalnız dört P2 dosyası; `git status
  --porcelain` 30 (29 + `CLAUDE.md`). Üç eski belge notu düzeldi.
- **2026-12-21 07:20 – 07:25 — K-17 tek başına: GEÇTİ** (295 sn, 17 / 17 ölçüt; `yedekler-korundu once=1 sonra=1 eksik=0 yeni=0
  yerineGecti=False`). Bu koşuda ikinci kapanışta yedek alınmadı (günlükte tek `yedek-alindi`) — düşen koşudaki çıkarımı
  doğrular: ölçütün sonucu ikinci kapanış yedeğinin alınıp alınmamasına bağlıydı. "Yerine geçti" dalı sanal makinede henüz
  görülmedi; bekçideki işlev testi ölçülen durumu (0827 yerine 0955) kapsar. İkinci tek koşu yerine doğrudan tam tura geçildi
  (tur K-17'yi yeniden koşar).
- **2026-12-21 07:25 — tam turun üçüncü koşusu başladı** (günlük `.bin/vm/kosu-hepsi3.cikti.log`); başlarken boş bellek 16,6 GB,
  makine `durum=Off kontrolNoktalari=temiz`, çalışan electron / postgres yok.
- **İki tam turun toplamı:** tur 1 15 / 17 (K-5 açılış 5834 ms, K-11 gece yarısı yarışı), tur 2 16 / 17 (K-17 ölçüt hatası). On
  yedi senaryonun her biri en az iki kez geçti; tek turda 17 / 17 henüz ÖLÇÜLMEDİ. K-5 açılış ölçümleri: 4607 (Y7-10), 5834,
  4608, 3933, 4265 ms.
- **2026-12-21 07:25 – 08:49 — tam turun üçüncü koşusu: 17 / 17 senaryo, 178 / 178 ölçüt GEÇTİ** (`KABUL senaryo=hepsi sonuc=gecti
  sureSn=4995`, yaklaşık 83 dakika; hata günlüğü boş). Sonda lider `vm-durum.ps1` ile ölçtü: `VM_DURUM ad=IlkAdimDeneme durum=Off
  kontrolNoktalari=temiz`; bu bilgisayarda çalışan electron / postgres / postgrest / IlkAdim süreci yok. Ölçülenler: K-5
  `acilis-suresi-ms sureMs=3750`; K-9 açılışları 3852 ve 3582 ms; K-17 `yedekler-korundu once=1 sonra=1 eksik=0 yeni=0
  yerineGecti=False` (günlükte tek `yedek-alindi neden=kapanis`). K-17'nin kurulumdan sonraki ilk açılışı `sureMs=8181` — bu
  ölçüt süre sınamaz (`kurtarmasiz-acildi`), yalnız not. Tek turda 17 / 17 koşulu böylece karşılandı.
- **Ölçülmeyenler ve sınırlar (kapanış notu):** (1) "yerine geçti" dalı sanal makinede görülmedi; yalnız bekçideki işlev testi
  kapsıyor. (2) Kaldırıcının çıkış kodu turda kopya + `_?=<kurulum klasörü>` ile okunuyor; gerçek kullanıcının kopyasız yolu
  ayrıca ölçülmedi (eşdeğer sayıldı). (3) "Veriler silinemedi" iletisi hiçbir senaryoda çıkmıyor. (4) Tam masaüstü e2e bu koşuda
  yeniden koşulmadı (son tam koşu 2026-12-18); bu koşunun değiştirdiği iki e2e dosyası hedefli koşuldu. (5) Tam `vitest` 1926 /
  1927 — düşen `tests/arka-uc.test.ts` YY-6 / YG-7 (Y8-3 kodu, bu koşu dokunmadı; yedi ölçümde dört düşme).
- **K-5 açılış ölçümlerinin tamamı:** 4607 (Y7-10), 5834, 4608, 3933, 4265, 3750 ms — altı ölçümden biri 5000 ms sınırını aştı.
  Sınırın dağılıma göre yeniden değerlendirilmesi devir listesindedir.
- **2026-12-21 08:50 – 09:00 — kapanış (lider).** `graphify update .` koşuldu (14 951 düğüm, 51 114 kenar). `CLAUDE.md` masaüstü
  maddesinde tur süresi "yaklaşık 70 dakika" → "yaklaşık 85 dakika" (ölçülen 5144 ve 4995 sn). Satır atıf belge kipi
  `"isaretsiz":0`. Hafıza: `yerel-windows-gecisi.md` Y8 bölümüne Y8-6 maddesi ve dersler; `MEMORY.md` uzun indeks satırı arşive
  taşınıp kısaltıldı. `git status --porcelain` 30 dosya; commit yok — kullanıcı onayı bekleniyor. Kartın DURUM satırı commit
  kimliğiyle birlikte sonraki belge commit'inde düzeltilir (Y7 ve Y8'in önceki kartlarındaki düzen).
