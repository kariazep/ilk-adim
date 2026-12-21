# Yayımlama rehberi — İLK ADIM kurucusunun yeni sürümü

Bu rehber, İLK ADIM programının yeni sürümünün okullara nasıl ulaştırılacağını adım adım anlatır. Geliştirici olmayan
okur için yazıldı: her adımda hangi komutun yazılacağı ve GitHub'da nereye tıklanacağı söylenir.

Rehberde geçen birkaç sözcük:

- **Kurucu:** okul bilgisayarına programı kuran dosya (`IlkAdim-Kurulum-<sürüm>.exe`).
- **Yayım hattı:** GitHub'ın kendi Windows bilgisayarında kurucuyu derleyip dağıtım deposuna koyan otomatik iş. Hat
  `.github/workflows/yayim.yml` dosyasında tanımlıdır; GitHub'da adı `yayim`dır. Hattın denetimlerini yapan araç
  `apps/desktop/arac/yayim.ts`dir.
- **Koşu:** hattın bir kez baştan sona çalışması.
- **Kaynak depo:** programın kodunun durduğu GitHub deposu (`kariazep/ilk-adim`). Bu depo herkese açıktır; oraya gönderilen her şeyi herkes görür.
- **Dağıtım deposu:** yalnız kurulum dosyalarının durduğu, herkese açık GitHub deposu (`kariazep/ilk-adim-kurulum`). Okul
  bilgisayarındaki program yeni sürümü buradan bulur. Bu depoya kod ve okul verisi girmez.
- **Taslak sürüm:** dağıtım deposunda açılmış ama henüz yayımlanmamış sürüm. Taslak okullardaki programlara görünmez; yalnız
  siz "Publish release" düğmesine basınca görünür olur.
- **Etiket:** bir commit'e (kaydedilmiş değişikliğe) verilen ad. `deneme-0.9.0` gibi bir etiketin GitHub'a gönderilmesi
  (push) hattı başlatır.
- **Jeton:** hattın dağıtım deposuna dosya yükleyebilmesi için GitHub'ın verdiği gizli anahtar. Kaynak depoda
  `DAGITIM_JETONU` adıyla saklanır.

> **Değişmeyen kurallar**
>
> - Push (GitHub'a gönderme) ve etiket yalnız sizin açık onayınızla yapılır. Claude onaysız push etmez, etiket koymaz.
> - Teslime dek `main` dalına birleştirme yapılmaz. O güne dek yalnız deneme sürümü derlenir.
> - Kurucu bu geliştirme bilgisayarında ASLA çalıştırılmaz (çift tıklanmaz); yalnız sanal makinede çalışır.
> - Jetonun değeri hiçbir dosyaya, belgeye, ekran görüntüsüne yazılmaz ve sohbete yapıştırılmaz. Yalnız adı (`DAGITIM_JETONU`)
>   geçer.

## Ne zaman kullanılır

Programda okullara ulaşması gereken bir değişiklik bittiğinde: yeni bir özellik, bir hata düzeltmesi ya da güvenlik
düzeltmesi. Hat iki durumda kendiliğinden başlar:

1. **Deneme sürümü:** kaynak depoya `deneme-<sürüm>` biçiminde bir etiket gönderilince. Kurulum ve güncelleme
   denemeleri içindir; okullara dağıtılmaz (aşağıda "Deneme sürümü").
2. **Asıl sürüm:** `main` dalına değişiklik gönderilince (aşağıda "Asıl sürüm"). Teslime dek yapılmaz.

Hat her iki durumda da aynı şeyi yapar: denetler, kurucuyu derler ve dağıtım deposunda **taslak** sürüm açar. Hiçbir şeyi
kendiliğinden yayımlamaz; okullara ulaşmasının tek yolu sizin "Publish release" düğmesine basmanızdır.

Hat testleri yeniden koşmaz. Aynı commit daha önce `dev` dalına gönderildiğinde testlerden (`ci` iş akışı) geçmiş olmalıdır.
Yayımın asıl kapısı sanal makine turu ve sizin düğmenizdir.

## Yayımdan önce

Hattı başlatmadan önce şu dört şey hazır olmalıdır.

**1. Sürüm numarası.** Programın sürümü `apps/desktop/package.json` dosyasındaki `version` satırındadır (bugün `0.9.0`).
Sürüm üç sayıdan oluşur ve yalnız rakam içerir: `0.9.0`, `0.9.1`, `1.0.0` gibi. Her yeni sürüm bir öncekinden **büyük**
olmalıdır: okullardaki program eski sürüme düşmez, daha küçük numaralı bir sürümü hiç kurmaz. Bugünkü sürümü görmek için
(`apps/desktop` klasöründe):

```powershell
node -p "require('./package.json').version"
```

**2. Sürüm notu.** Programın Ayarlar → Okul → Güncelleme sayfasında ve güncelleme onay penceresinde görünen metin
`apps/desktop/surum-notlari.md` dosyasından alınır. Her sürüm için bir başlık ve altında düz Türkçe metin bulunur. Dosyadaki
ilk kayıt şöyledir (dosyada başlık satırın en başından başlar):

  ```markdown
  ## 0.9.0

  Deneme sürümü. Kurulum ve güncelleme denemeleri için hazırlandı; okullara dağıtılmaz.
  ```

Başlıktaki numara `package.json`daki sürümle aynı olmalıdır. Metin okul yöneticisinin okuyacağı dilde yazılır, teknik
terim içermez, boş olamaz ve en çok 4 000 karakterdir. Not yoksa ya da uzunsa hat kurucuyu derlemeden durur.

**3. Değişiklikler kaydedilmiş ve `dev`e gönderilmiş.** Sürüm numarası ve sürüm notu değişikliği sizin onayınızla commit
edilir ve onayınızla `dev` dalına gönderilir. Ardından `ci` iş akışının yeşil bittiğini görün: kaynak depo → üstte
**Actions** → soldan **ci** → en üstteki koşunun yanında yeşil onay işareti. Terminalden (yalnız okur):

```powershell
gh run list --workflow saas-ci.yml --branch dev --limit 3
```

**4. Dağıtım deposu ve jeton.** İkisi bir kez kurulur (kurulum adımları "Hesap güvenliği" ve "Jetonun yenilenmesi"
bölümlerinde). Varlıklarını şöyle denetleyin (ikisi de yalnız okur):

```powershell
gh repo view kariazep/ilk-adim-kurulum
```

```powershell
gh secret list
```

İkinci komutun çıktısında `DAGITIM_JETONU` adı görünmelidir (değeri görünmez, görünmemelidir). Ayrıca dağıtım deposunda
aynı sürüm bulunmamalıdır: github.com/kariazep/ilk-adim-kurulum → sağda **Releases** → listede `v<sürüm>` (örneğin `v0.9.0`)
olmamalı. Varsa hat yenisini açmaz (aşağıda `surum-var`).

## Deneme sürümü

Deneme sürümü, kurucunun GitHub'da derlenip sanal makinede denenmesi içindir; okullara gitmez. Hattı bir etiket başlatır.

**Etiketin biçimi:** `deneme-<sürüm>`, örneğin `deneme-0.9.0`. Etiketteki sürüm `package.json`daki sürümle aynı olmak
zorundadır; değilse hat `etiket-surum-uyusmuyor` ile durur. Aynı sürümü yeniden denemek gerekirse eski etiket silinmez,
sonuna bir sayı eklenir: `deneme-0.9.0-2`, `deneme-0.9.0-3`.

**Başlatmak için** (yalnız sizin açık onayınızla; depo kökünde, `dev` dalı `ci`dan geçmişken):

```powershell
git tag deneme-0.9.0
```

```powershell
git push origin deneme-0.9.0
```

**İzlemek için:** kaynak depo → **Actions** → soldan **yayim** → en üstteki koşu. Koşu yaklaşık 12 dakika sürer. Terminalden
(yalnız okur):

```powershell
gh run list --workflow yayim.yml --limit 3
```

**Ne olur:** etiket yalnız kaynak depoda hattı başlatır; dağıtım deposuna taşınmaz. Dağıtım deposunda açılan taslağın adı
`v0.9.0`, başlığı `İLK ADIM 0.9.0`dır. Taslakta üç dosya bulunur: kurucu (`IlkAdim-Kurulum-0.9.0.exe`), onun `.blockmap`
dosyası (güncellemenin yalnız değişen parçaları indirmesine yarar) ve `latest.yml` (programın yeni sürümü tanıdığı kısa
bilgi dosyası).

Deneme taslağı Y8-10'a dek taslak olarak kalır, yayımlanmaz ve silinmez; programdan görünmez.

## Asıl sürüm

Asıl sürüm, `dev` dalının `main` dalına birleştirilmesiyle başlar. **Teslime dek bu yapılmaz**; asıl sürümün yayımlanması
Y8-10 aşamasının işidir.

O gün geldiğinde, sizin onayınızla:

1. Kaynak depo → üstte **Pull requests** → **New pull request** → **base:** `main`, **compare:** `dev` → **Create pull
   request**.
2. Değişiklikler gözden geçirildikten sonra **Merge pull request** → **Create a merge commit** seçili → **Confirm merge**.
3. Birleştirme `main`e gönderim sayılır ve hat kendiliğinden başlar. Koşunun ön denetim satırında `tur=ana` yazar.

Asıl sürümde de hat yalnız taslak açar. Sürüm numarası, sürüm notu ve "Yayımdan önce" bölümündeki dört madde aynen
geçerlidir.

## Hattın sonucunu okuma

Kaynak depo → **Actions** → soldan **yayim** → koşuya tıklayın. Ortada iki kutu görünür ve sırayla koşar:

- **derleme**: kurucuyu GitHub'ın bir bilgisayarında derler ve üç dosyayı (kurucu, `.blockmap`, `latest.yml`) koşunun
  içinde bir günlüğüne saklar.
- **taslak**: ancak **derleme** geçerse başlar. GitHub'ın *başka* bir bilgisayarında koşar, yalnız bu üç dosyayı alır ve
  dağıtım deposunda taslağı açar. **derleme** düşerse bu kutu hiç koşmaz.

Bir kutuya tıklayınca adımları sırayla görünür; her birinin yanında yeşil onay (geçti) ya da kırmızı çarpı (düştü) vardır.
Bir adım düşerse sonrakiler koşmaz.

| Kutu | Adım | Ne yapar |
|---|---|---|
| derleme | `Kaynak` | Kodu GitHub'ın bilgisayarına indirir |
| derleme | `Node` | Node 24'ü kurar |
| derleme | `Ön denetim` | Etiketi, sürüm numarasını, sürüm notunu ve dağıtım deposunu denetler. Jetonu gören iki adımdan biri; hiçbir paket kurulmadan önce koşar |
| derleme | `Arayüz derlemesi` | Programın ekranlarını derler |
| derleme | `Masaüstü bağımlılıkları` | Programın kullandığı paketleri kurar |
| derleme | `İkililer` | Veritabanı programlarını indirir ve özetlerini doğrular; oturum sonu yardımcısını derler |
| derleme | `Paketleme` | Kurucuyu derler |
| derleme | `Paket çıktısı` | Üç dosyayı koşunun içinde saklar (bir gün sonra kendiliğinden silinir); dosya eksikse düşer |
| taslak | `Kaynak` | Kodu ikinci bilgisayara indirir |
| taslak | `Node` | Node 24'ü kurar |
| taslak | `Paket çıktısını al` | **derleme**nin sakladığı üç dosyayı alır |
| taslak | `Taslak sürüm` | Kurucuyu denetler, dağıtım deposunda taslağı açar ve yüklenen dosyaları doğrular. Jetonu gören ikinci adım |

**Başarılı koşunun satırları.** Bir adımı açmak için adına tıklayın; satırlar adımın sonundadır.

- **derleme** kutusunda, `Ön denetim` adımının son satırı: `YAYIM_DENETIM_OK surum=0.9.0 tur=deneme` (asıl sürümde
  `tur=ana`).
- **derleme** kutusunda, `Paketleme` adımında: `VCREDIST surum=…` (Visual C++ çalışma zamanının sürümü; 14.51 ya da üstü
  olmalı) ve `PAKET_OK … disBagimlilik=0`.
- **taslak** kutusunda, `Taslak sürüm` adımında: `YAYIM_OZET dosya=IlkAdim-Kurulum-0.9.0.exe sha256=… boyut=…`. Buradaki
  `sha256` değeri kurucunun parmak izidir; sanal makine turunda indirilen dosyayla karşılaştırılır.
- **taslak** kutusunda, `Taslak sürüm` adımının son satırı: `YAYIM_OK surum=0.9.0 taslak=true varlik=3`. Bu satırı
  görüyorsanız taslak hazırdır.

**Hata satırı.** Hat bir sorun bulursa ilgili adım kırmızı olur ve son satırı `YAYIM_HATA <neden>` biçimindedir. GitHub'ın
kendi hata iletisi de en çok 300 karakter olarak yazılır; içinde jeton değeri geçerse `***` ile gizlenir.

| Neden | Ne demek | Ne yapılır |
|---|---|---|
| `jeton-yok` | `Ön denetim` jetonu bulamadı: `DAGITIM_JETONU` kaynak depoda yok ya da boş | "Jetonun yenilenmesi" bölümündeki gibi jetonu kaynak depoya yazın, sonra yeni bir deneme etiketiyle yeniden başlatın |
| `ref-izinsiz` | Hat izinli olmayan bir yerden başladı (`main` ya da `deneme-` ile başlayan etiket dışında) | Etiketin adını denetleyin; doğru biçim `deneme-0.9.0` ya da `deneme-0.9.0-2` |
| `surum-gecersiz` | Sürüm üç sayıdan oluşmuyor ya da rakam dışı karakter içeriyor | `package.json`daki `version` değerini `0.9.0` biçiminde düzeltin |
| `etiket-surum-uyusmuyor` | Etiketteki sürüm `package.json`daki sürümle aynı değil | Sürümü eşitleyin ya da doğru sürümle yeni bir etiket koyun (`deneme-<doğru sürüm>`) |
| `not-yok` | `surum-notlari.md` içinde bu sürümün başlığı yok ya da altı boş | Dosyaya `## <sürüm>` başlığını ve metnini ekleyin; commit, `dev`e push, sonra yeni etiket |
| `not-uzun` | Sürüm notu 4 000 karakteri aşıyor | Metni kısaltın; commit, `dev`e push, sonra yeni etiket |
| `depo-erisim` | Dağıtım deposunun sürüm listesi okunamadı: jetonun süresi dolmuş, jeton silinmiş, jeton bu depoya izinli değil ya da depo yok | Önce dağıtım deposunun var olduğunu denetleyin; sonra "Jetonun yenilenmesi" bölümünü izleyin |
| `surum-var` | Dağıtım deposunda `v<sürüm>` adlı bir sürüm (taslak ya da yayımlanmış) zaten var. Hat ona dokunmadı | Yeni bir sürüm için sürüm numarasını yükseltin. Var olan yalnız yarım kalmış bir taslaksa "Geri alma" bölümündeki gibi silin ve yeni etiketle yeniden başlatın |
| `paket-eksik <ad>` | Paketleme bitti ama adı yazılan dosya (kurucu, `.blockmap` ya da `latest.yml`) bulunamadı | Koşunun `Paketleme` adımının günlüğünü takım liderine iletin; kendiniz yeniden başlatmayın |
| `latest-bozuk` | `latest.yml` dosyasında bir alan eksik ya da biçimi bozuk | Günlüğü takım liderine iletin |
| `latest-uyusmuyor` | `latest.yml`deki sürüm, ad, boyut ya da parmak izi kurucuyla uyuşmuyor | Günlüğü takım liderine iletin; bu dosyalarla taslak açılmaz |
| `yukleme-hatasi` | Taslak açılırken ya da dosyalar yüklenirken GitHub hata verdi | Dağıtım deposunun **Releases** sayfasına bakın: yarım bir taslak açılmış olabilir. Açılmışsa "Geri alma" bölümündeki gibi silin; nedeni takım lideriyle konuşup yeni etiketle yeniden başlatın |
| `dogrulama` | Taslak açıldı ama yükleme sonrası denetim tutmadı: taslak değil, dosya sayısı üç değil ya da ad ve boyutlar farklı | Taslak yarım kalmıştır ve kullanılmaz. "Geri alma" bölümündeki gibi silin; aynı etiket yeniden çalıştırılırsa `surum-var` der |

`Paketleme` adımı `PAKET_HATA vcredist-…` ile düşerse GitHub'ın bilgisayarında Visual C++ dosyaları yok ya da eskidir. Bu
durumda `Taslak sürüm` adımı hiç koşmaz, dağıtım deposunda hiçbir şey açılmaz. Kendiliğinden düzelmez; takım liderine
iletin.

**Kırmızı koşuda deneme-yanılma yapılmaz.** "Re-run" düğmesine basmayın. Neden günlükten okunur, düzeltme yeniden onayla
yapılır. Bir sürüm için en çok üç koşu harcanır; aynı etiketin ikinci kez çalıştırılması da bunlara dahildir.

## Sanal makine turu

Taslak hazır olunca kurucu, temiz bir Windows sanal makinesinde (bu bilgisayarın içinde çalışan, ayrı ve boş bir Windows)
denenir. Kurucu bu bilgisayarda ASLA çalıştırılmaz; yalnız sanal makineye gönderilir.

**1. Kurucuyu indirmek.** Tarayıcıdan: github.com/kariazep/ilk-adim-kurulum → **Releases** → `İLK ADIM 0.9.0` (yanında
"Draft" yazar) → **Assets** bölümünde `IlkAdim-Kurulum-0.9.0.exe`. Dosya yaklaşık 160 MB'dır. Terminalden (depo kökünde;
dosyayı açmaz, yalnız indirir):

```powershell
gh release download v0.9.0 --repo kariazep/ilk-adim-kurulum --pattern "IlkAdim-Kurulum-0.9.0.exe" --dir apps\desktop\.bin\paket
```

İndirilen dosyaya çift tıklamayın. Dosya `apps\desktop\.bin\paket\` klasöründe durmalıdır; sanal makine betiği kurucuyu
oradan alır.

**2. Parmak izini karşılaştırmak.** Aşağıdaki komutun verdiği değer, hattın **taslak** kutusundaki `Taslak sürüm` adımında yazan `YAYIM_OZET`
satırının `sha256` değeriyle (büyük-küçük harf farkı dışında) aynı olmalıdır:

```powershell
Get-FileHash apps\desktop\.bin\paket\IlkAdim-Kurulum-0.9.0.exe -Algorithm SHA256
```

Aynı değilse dosyayı kullanmayın ve takım liderine haber verin.

**3. Turu koşmak.** Sanal makine turu takım liderinin adımıdır: lider başlamadan önce size haber verir. Bilgisayarda en az
11 GB boş bellek olmalıdır; tur 22:45 – 00:00 arasında başlatılmaz. Bu kartta yalnız K-1 senaryosu (kurulum, ilk açılış,
veri klasörünün izinleri) koşar; `apps/desktop` klasöründe:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-kabul.ps1 -Senaryo K-1
```

Geçtiyse son satır `KABUL senaryo=K-1 sonuc=gecti …` olur; tur bitince sanal makinenin durumu `durum=Off
kontrolNoktalari=temiz` okunmalıdır. On yedi senaryoluk tam tur Y8-10 aşamasında koşar.

## Yayımlama düğmesi

Taslağı okullara açan tek adım "Publish release" düğmesidir ve yalnız siz basarsınız. Deneme taslağı yayımlanmaz; düğme
asıl sürüm içindir (Y8-10).

Basmadan önce: sanal makine turu geçmiş, sürüm notu doğru, parmak izi tutmuş olmalıdır.

1. github.com/kariazep/ilk-adim-kurulum → **Releases** → taslağın sağındaki kalem simgesi (**Edit**).
2. Başlığın `İLK ADIM <sürüm>`, açıklamanın sürüm notu olduğunu, **Assets** altında üç dosya bulunduğunu görün.
3. **Set as a pre-release** kutusunu işaretlemeyin: program ön sürümleri kurmaz, işaretli sürümü görmez.
4. **Publish release** düğmesine basın.

Sonrası: okullardaki programlar açıldıktan yaklaşık bir dakika sonra, sonra günde bir kez yeni sürümü denetler, bulunca arka
planda indirir. Kurulum kendiliğinden başlamaz: okul yöneticisi "Güncelle ve yeniden başlat"a basınca önce yedek alınır,
sonra kurulur.

## Geri alma

**Taslağı silmek.** Yarım kalmış ya da hatalı bir taslak (`dogrulama`, `yukleme-hatasi`) silinebilir; taslak okullara hiç
görünmediği için silmek kimseyi etkilemez. Deneme taslağı ise Y8-10'a dek silinmez.

1. github.com/kariazep/ilk-adim-kurulum → **Releases** → taslağın sağındaki kalem simgesi (**Edit**).
2. Sayfanın üstünde **Delete** düğmesi → çıkan soruda yeniden **Delete**. Bu işlem geri alınamaz.

Silindikten sonra hattı yeniden başlatmak için yeni bir etiket koyun (`deneme-0.9.0-2`); kaynak depodaki eski etiket
silinmez.

**Yayımlanmış sürüm geri çekilmez.** Okullardaki programlar onu indirmiş ya da kurmuş olabilir. Sorun varsa düzeltme daha
yüksek numaralı yeni bir sürümle gider (örneğin `0.9.0` yerine `0.9.1`): sürüm numarası yükseltilir, sürüm notu yazılır,
hat yeniden başlatılır, tur koşulur, düğmeye basılır. Okullardaki program eski sürüme düşmez; bu kapalıdır ve açılmaz.

## Jetonun yenilenmesi

Jeton 90 gün geçerlidir. Süresi dolunca hat `Ön denetim` adımında `depo-erisim` ile durur; GitHub da bitmeden önce e-posta
gönderir. Jetonun değeri hiçbir yere yazılmaz ve sohbete yapıştırılmaz; Claude değeri görmez ve istemez.

**1. Yeni jeton.** github.com → sağ üstte profil resmi → **Settings** → en altta **Developer settings** → **Personal access
tokens** → **Fine-grained tokens** → **Generate new token**:

- Token name: `ilk-adim-dagitim`
- Expiration: **90 days**
- Repository access: **Only select repositories** → yalnız `ilk-adim-kurulum`
- Permissions → Repository permissions → **Contents: Read and write** (başka izin verilmez)
- **Generate token** → çıkan değeri kopyalayın.

Eski jeton listede duruyorsa yanındaki **Delete** ile silin.

**2. Jetonu projeye yazmak.** Kaynak depo → **Settings** → soldan **Secrets and variables** → **Actions** → listede
`DAGITIM_JETONU` satırının kalem simgesi → **Value** alanına kopyaladığınız değeri yapıştırın → **Update secret**. (İlk kez
yazılıyorsa: **New repository secret** → Name: `DAGITIM_JETONU` · Secret: kopyaladığınız değer → **Add secret**.)

Bitince Claude'a yalnız "yazdım" demeniz yeter. Denetim (değeri göstermez):

```powershell
gh secret list
```

**Jeton yanlışlıkla bir yere yapıştırıldıysa** (sohbet, belge, ekran görüntüsü): hemen 1. adımdaki listede o jetonu
**Delete** ile silin, yenisini üretin ve 2. adımı izleyin.

## Hesap güvenliği

Dağıtım deposuna yüklenen her dosya okul bilgisayarlarına kurulabilir; bu yüzden GitHub hesabının korunması yayımın kendisi
kadar önemlidir.

**İki adımlı giriş açık olmalı.** github.com → sağ üstte profil resmi → **Settings** → soldan **Password and
authentication** → "Two-factor authentication" bölümünde **Enabled** yazmalı. Yazmıyorsa **Enable two-factor
authentication** ile açın. Size verilen kurtarma kodlarını (telefon kaybolursa hesaba girmenizi sağlar) bilgisayar
dışında, güvenli bir yerde saklayın.

**Dağıtım deposu bir kez açılır.** github.com → sağ üstte **+** → **New repository** → Repository name: `ilk-adim-kurulum` →
**Public** seçili → **Add a README file** işaretli (depo boş olursa taslak açılamaz) → **Create repository**.

**Hattın kendi korumaları** (değiştirilmez):

- Jeton yalnız `Ön denetim` ve `Taslak sürüm` adımlarında görünür; bu iki adım yalnız denetim aracını koşar. Paket kuran,
  derleyen ve paketleyen adımlar jetonu görmez. `Ön denetim`, hiçbir paket kurulmadan önce koşar.
- Taslağı açan `Taslak sürüm` adımı, paket kuran adımlardan ayrı bir bilgisayarda (**taslak** kutusu) koşar: o bilgisayarda
  hiçbir paket kurulmaz, yalnız derlenen üç dosya alınır. Böylece kurulan paketlerden biri kötü niyetli olsa bile jetona
  ulaşamaz.
- Kalan risk: kötü niyetli bir paket kurucunun kendisini bozabilir. Buna karşı yalnız iki savunma vardır: paketler
  kilitli sürümleriyle kurulur ve veritabanı programları parmak iziyle doğrulanır.
- Hattın kaynak depoya izni yalnız okumadır; kodu indiren adım kimlik bilgisini diskte bırakmaz.
- Jeton yalnız dağıtım deposunda geçerlidir ve yalnız o deponun içeriğine (dosyaları ve sürümleri) yazabilir; kaynak depoya,
  başka depoya ve hesap ayarlarına dokunamaz.
- Hat önbellek kullanmaz: her şey her koşuda yeniden indirilir ve parmak iziyle doğrulanır.
- Hattın kullandığı GitHub eylemleri (hazır yardımcı adımlar) değişmez bir kimlikle (tam commit özeti) yazılır; eylemin
  sahibi sonradan değiştirse bile hat aynı kodu çalıştırır. Aynı kural `ci` iş akışında da geçerlidir.
- Aynı sürüm ikinci kez yüklenmez: dağıtım deposunda aynı adlı sürüm varsa hat ona dokunmadan durur (`surum-var`).
