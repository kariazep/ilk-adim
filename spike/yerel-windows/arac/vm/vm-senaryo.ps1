# vm-senaryo.ps1 - IlkAdimDeneme sanal makinesinde D5b senaryolarını koşturur: kurulabilir deneme uygulamasının kur, aç, güncelle, kaldır
# akışını ve güvenlik davranışlarını ölçer (D5b-0 ve D5b-1; deneme kapıları DK-6, DK-7, DK-8, DK-10, DK-11). Kapıları DEĞERLENDİRMEZ, yalnız ölçer.
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-senaryo.ps1 -Senaryo <temel|motw|yonetici|uac-kapali|sac|kullanici-basina> [-Prova <klasör>]
#   -Prova  YALNIZ taklitli prova içindir (koşucu çalıştırır): <klasör>\taklit.ps1 dot-source edilir, Hyper-V modülü YÜKLENMEZ, ölçüm ve kareler
#           o klasöre yazılır. Gerçek koşular bu bayrak OLMADAN, yalnız Fable adımı olarak yapılır.
# Her koşu "temiz" kontrol noktasından başlar ve "temiz"e döner (hata yolunda da): geri alma -> başlatma -> senaryo -> düzgün kapatma -> geri alma.
# Ölçüm: olcum/d5b-<senaryo>.json (her adımdan sonra yeniden yazılır; olcum/d5-vm.json'a DOKUNULMAZ). Ekran kareleri veri/vm/ekran/d5b/<senaryo>/,
# misafirden alınan günlükler ve JSON'lar veri/vm/d5b/<senaryo>/ altındadır (veri/ izlenmez).
# Son satır (çıktının EN SON satırı; "finally"den sonra yazılır):
#   SENARYO_OK ad=<s> kurulum=<0|1|-> acilis=<0|1|-> guncelleme=<0|1|-> kaldirma=<0|1|-> uac=<n> sureMs=<n>   çıkış 0
#   SENARYO_HATA <aşama> <neden>                                                                              çıkış 1
# SENARYO_OK "protokol tamamlandı" demektir; bayraklar ölçümdür, kapı değerlendirmesi değildir ("-": adım bu senaryoda uygulanmaz).
# Ön koşul ihlalinde (SENARYO_HATA onkosul ...) HİÇBİR değişiklik yapılmaz: ne sanal makineye dokunulur ne de ölçüm dosyası yazılır.
# Misafirde yapılan her iş misafir-senaryo.ps1 alt komutlarına gider (PowerShell Direct); etkileşimli masaüstü işleri (kurucu, uygulama) misafirde
# zamanlanmış görevle başlatılır, pencereleri misafir-gozcu.ps1 izler, güncelleme beslemesini misafir-guncelleme-sunucusu.ps1 sunar. Ayrıntı: README, D5b bölümü.
# D5b-1 UAC: bilinmeyen yayıncı istemi güvenli masaüstünde çıkar (kurulum adımında önce ertelenmiş istem olarak bekleyebilir: aşağıda D5b-2) ve varsayılan düğmesi
# "Hayır"dır (S1 ilk koşusunda ölçüldü); consent sürecinin kalkması onay
# DEĞİLDİR. Uac-Isle iki kare alır (0 ve 3 sn; MD5 farkı güvenli masaüstünün çizildiğini gösterir), sonra toplam en çok 8 deneme boyunca sol-enter, tab-enter, alt-e ve
# shift-tab-enter desenlerini SIRAYLA dener (D5b-3, T3; her tuştan sonra kare). Consent kalkar VE 20 sn içinde adım ilerlerse onaylandı sayılır; ilerlemezse iptal (Hayır)
# sayılır, adım yeniden başlatılır ve istem yeniden görününce sıra BAŞA döner. Hiçbir desen tutmazsa HEMEN yedek yola geçilir: adım Highest görevle yeniden başlar
# (yontem gorev-highest, otomasyon false).
# D5b-2 UAC (K-YW-40 b): S1 ilk koşusunun gözcü kaydında kurulum adımındaki istem güvenli masaüstünde DEĞİL, ertelenmiş (interim) istem olarak bekledi: consent sürecinin
# "Secure UAP Dummy Window Class For Interim Dialog" sınıflı, "<exe> izninizi istiyor" başlıklı penceresi (ön plan penceresi null, güvenli masaüstü çizilmedi); kaldırma adımında
# istem doğrudan güvenli masaüstüne geldi. Tuşlar ertelenmiş isteme ulaşamaz. Bu yüzden consent'in görüldüğü HER noktada, desenlerden ÖNCE, Uac-Ertelenmis-Etkinlestir bu
# pencereyi arar ve Alt+Tab ile etkinleştirmeyi dener (en çok 3; kayıt uac[].ertelenmis, ertelenmisPencere, etkinlestirme, yenidenBaslatma); Uac-Isle'nin iptal yeniden
# başlatmasından sonra da aynı denetim yapılır. Alt+Tab'ın istemi gerçekten etkinleştirdiği ve misafirdeki varsayılan terminal ayarının (hazırlıkta klasik konsol; hazirlik
# yanıtındaki varsayilanTerminal) ertelemeyi önleyip önlemediği ÖLÇÜLECEKTİR; etkinleşmezse hiçbir desen tutmaz ve yedek yol (gorev-highest) işler.
# D5b-2 SmartScreen (M1): MOTW'lu adımda UAC iptali ya da yedek yol adımı AYNI MOTW'lu kurucuyla yeniden başlatır ve uyarı consent'ten ÖNCE yeniden çıkabilir; SmartScreen
# izlemesi bu yeniden başlatmalardan sonra yeniden açılır (smartScreen.yenidenGorulme; yeniden girişte kare adları smartscreen-y<k>-...).
# D5b-1 SmartScreen: Windows 11 26H2'de uyarı çağıran sürecin "Window Dialog" başlıklı penceresidir (S2 ilk koşusunda ölçüldü). UAC ve SmartScreen işleme süresi
# adımın zaman aşımına SAYILMAZ. Uzun beklemelerde (adım, güncelleme iletişim kutusu, oturum) 30 sn'de bir kare alınır (<önek>-bekleme-<k>). Etkileşimli oturum
# beklemesi en çok 6 dk sürer (Oturum-Bekle 360).
# D5b-3 (ilk altı gerçek koşunun ortaya çıkardığı ölçüm aracı boşlukları T1-T7; ürün kodu DEĞİŞMEZ, araç ürün davranışına uyar):
#   T1 sürüm karşılaştırması: exe ProductVersion dört bileşenlidir ("0.1.1.0"), kayıt DisplayVersion üç ("0.1.1"). Surum-Esit-Mi ilk üç bileşeni karşılaştırır ve SENARYO_OK
#      guncelleme bayrağı onunla hesaplanır (S1 ve S6'da düz dize karşılaştırması "guncelleme=0" yazmıştı).
#   T2 güncelleme sonrası yeniden açılış: electron-updater kurucuyu "--updated --force-run" ile çalıştırır; kurucu bitince uygulama KENDİLİĞİNDEN yeniden açılır (ürün davranışı) ve tek örnek
#      kilidi yüzünden sonradan başlatılan ölçüm kipi örneği hemen kapanırdı (S1: sonrası json-gelmedi-zaman-asimi). Guncelleme-Adimi bunu ölçer (guncelleme.yenidenAcilis), uygulamayı
#      nazikçe kapatır (misafir uygulama-kapat: CloseMainWindow, bekleme, zorlama; guncelleme.kapatma) ve Uygulama-Kos her çalıştırmadan önce kalan örneği kapatır (oncekiKapatildi).
#   T3 UAC: istem üç odak durumunda gelebilir (A varsayılan: odak Hayır; B ayrıntılar açık; C ayrıntılar kapalı, bağlantı odaklı); desen sırası sol-enter, tab-enter, alt-e, shift-tab-enter,
#      toplam en çok 8 deneme, iptal yeniden başlatmasından sonra sıra başa döner (deneme.yenidenBaslatmaSonrasi). Alt+E'nin etkisiz olduğu S2'de ölçüldü; Tab'ın Evet'e taşıdığı ÇIKARIMDIR
#      (denetim sırası bağlantı, Evet, Hayır) ve ölçülecektir.
#   T4 güncelleme iletişim kutusu: misafirde ilk oturumun OneDrive penceresi odağı alabilir; hazırlıkta OneDrive durdurulur (misafirHazirlik.oneDrive) ve kutu ön planda değilse Enter'dan
#      önce Alt+Tab ile öne alınır (guncelleme.dialogEtkinlestirme).
#   T5 SmartScreen: S2'de tutan desen ilk sıradadır. T6 consent-kalkti: ertelenmiş istem Alt+Tab sırasında kapanırsa 20 sn ilerleme denetimi yapılır (uac[].consentKalktiSonucu: ilerledi,
#      yeniden-baslatildi, yedek-yol). T7 SAC: yeniden başlatmadan sonra durum okuması boş dönebilir (Defender hazır değil); smartAppControlState dolana dek en çok 90 sn yinelenir (sac.sonrasiOkuma).
# Güvenlik: bu araç sanal makineyi yalnız geri alır, başlatır ve kapatır; sanal makineyi, diski ya da kontrol noktasını silmez ve yaratmaz.
# Parola veri/vm/.parola-vm dosyasındadır (vm-ortak.ps1 okur); hiçbir çıktıya, JSON'a ya da günlüğe yazılmaz.
param(
    [Parameter(Mandatory = $true)][ValidateSet('temel', 'motw', 'yonetici', 'uac-kapali', 'sac', 'kullanici-basina')][string]$Senaryo,
    [string]$Prova = ''
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

# =====================================================================================
# Sabitler, yollar ve senaryo ayarları
# =====================================================================================
$script:ProvaModu = (-not [string]::IsNullOrEmpty($Prova))
$script:KaynakKoku = $script:DenemeKoku
if ($script:ProvaModu) { $script:KaynakKoku = $Prova }
$script:GKok = 'C:\IlkAdimDeneme'
$script:VeriKoku = 'C:\ProgramData\IlkAdim'
$script:MisafirSenaryoYolu = Join-Path $PSScriptRoot 'misafir-senaryo.ps1'
$script:MisafirGozcuYolu = Join-Path $PSScriptRoot 'misafir-gozcu.ps1'
$script:MisafirSunucuYolu = Join-Path $PSScriptRoot 'misafir-guncelleme-sunucusu.ps1'
$script:OrtakYolu = Join-Path $PSScriptRoot 'vm-ortak.ps1'
$script:OlcumYolu = Join-Path $script:KaynakKoku ('olcum\d5b-' + $Senaryo + '.json')
if ($script:ProvaModu) {
    $script:EkranDizini = Join-Path $Prova ('ekran\d5b\' + $Senaryo)
    $script:KopyaDizini = Join-Path $Prova ('vm\d5b\' + $Senaryo)
} else {
    $script:EkranDizini = Join-Path $script:DenemeKoku ('veri\vm\ekran\d5b\' + $Senaryo)
    $script:KopyaDizini = Join-Path $script:DenemeKoku ('veri\vm\d5b\' + $Senaryo)
}

# Hyper-V komutları ve vm-ortak işlevleri: prova kipinde HEPSİNİN taklidi olmalıdır (ilk Hyper-V çağrısından önce denetlenir).
$script:HyperVKomutlari = @('Get-VM', 'Get-VMSnapshot', 'Get-VMDvdDrive', 'Get-VMHardDiskDrive', 'Get-VMNetworkAdapter', 'Get-VMIntegrationService', 'Restore-VMSnapshot', 'Start-VM', 'Stop-VM', 'Copy-VMFile')
$script:OrtakIslevler = @('Misafirde-Kos', 'Ekran-Kaydet', 'Tus-Bas', 'Tus-Kombinasyonu', 'Bekle-Durum', 'Ilk-Ipv4', 'Entegrasyon-Hizmeti-Bul', 'Yaz-Olcum')

# Senaryo ayarları. Uac: makine başına kurucu / güncelleyici / kaldırıcı için UAC istemi beklenir (yine de görülürse her senaryoda yanıtlanır).
$script:Ayarlar = @{
    'temel'            = @{ KullaniciBasina = $false; Motw = $false; UygulamaYukseltilmis = $false; Guncelleme = $true; Uac = $true }
    'motw'             = @{ KullaniciBasina = $false; Motw = $true; UygulamaYukseltilmis = $false; Guncelleme = $true; Uac = $true }
    'yonetici'         = @{ KullaniciBasina = $false; Motw = $false; UygulamaYukseltilmis = $true; Guncelleme = $false; Uac = $true }
    'uac-kapali'       = @{ KullaniciBasina = $false; Motw = $false; UygulamaYukseltilmis = $false; Guncelleme = $false; Uac = $false }
    'sac'              = @{ KullaniciBasina = $false; Motw = $true; UygulamaYukseltilmis = $false; Guncelleme = $false; Uac = $true }
    'kullanici-basina' = @{ KullaniciBasina = $true; Motw = $false; UygulamaYukseltilmis = $false; Guncelleme = $true; Uac = $false }
}
$script:Ayar = $script:Ayarlar[$Senaryo]

if ($script:Ayar.KullaniciBasina) {
    $script:KurucuKlasoru = 'dist-kurulum-kullanici'
    $script:KurucuAdi = 'IlkAdim-Kurulum-KullaniciBasina-0.1.0.exe'
    $script:GuncelleAdi = 'IlkAdim-Kurulum-KullaniciBasina-0.1.1.exe'
} else {
    $script:KurucuKlasoru = 'dist-kurulum'
    $script:KurucuAdi = 'IlkAdim-Kurulum-0.1.0.exe'
    $script:GuncelleAdi = 'IlkAdim-Kurulum-0.1.1.exe'
}
# İşaretsiz kopya adı da IlkAdim-Kurulum ile başlar (gözcü ve koşullar süreç adını IlkAdim-Kurulum* desenine göre tanır).
$script:KurucuIsaretsizAdi = $script:KurucuAdi -replace '^IlkAdim-Kurulum-', 'IlkAdim-Kurulum-isaretsiz-'
$script:KurucuKaynak = Join-Path $script:KaynakKoku ($script:KurucuKlasoru + '\v0.1.0\' + $script:KurucuAdi)
$script:BeslemeKaynakKlasoru = Join-Path $script:KaynakKoku ($script:KurucuKlasoru + '\guncelleme')
$script:BeslemeDosyalari = @('latest.yml', $script:GuncelleAdi, ($script:GuncelleAdi + '.blockmap'), ($script:KurucuAdi + '.blockmap'))
$script:GuestKurucu = $script:GKok + '\kurucu\' + $script:KurucuAdi
$script:GuestKurucuIsaretsiz = $script:GKok + '\kurucu\' + $script:KurucuIsaretsizAdi
$script:GuestBesleme = $script:GKok + '\besleme'

# Zaman: bütün beklemeler yalnız bu iki işlevden geçer (taklit bunları sanal saatle değiştirir).
$script:SaatKaynagi = [System.Diagnostics.Stopwatch]::StartNew()
function Simdi-Ms {
    return [long]$script:SaatKaynagi.ElapsedMilliseconds
}
function Uyu-Ms {
    param([int]$Ms)
    Start-Sleep -Milliseconds $Ms
}

# =====================================================================================
# Çalışma durumu
# =====================================================================================
$script:BaslangicMs = Simdi-Ms
$script:Notlar = New-Object System.Collections.Generic.List[string]
$script:UacSayaci = 0
$script:KareSayaci = 0
$script:BeklemeNumaralari = @{}
$script:T0 = ''
$script:KuralBaslangic = @()
$script:ExeYolu = $null
$script:KurulumKlasoru = $null
$script:KayitAnahtari = $null
$script:VeriOnce = $null
$script:BKurulum = $null
$script:BAcilis = $null
$script:BGuncelleme = $null
$script:BKaldirma = $null

function Zaman-Damgasi {
    return (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'")
}

$script:Olcum = [ordered]@{
    senaryo           = $Senaryo
    baslangic         = Zaman-Damgasi
    bitis             = $null
    sureMs            = 0
    kurucu            = [ordered]@{ dosya = $script:KurucuAdi; bayt = $null; kullaniciBasina = [bool]$script:Ayar.KullaniciBasina; motw = [bool]$script:Ayar.Motw }
    onkosul           = [ordered]@{ vmDurumu = $null; kontrolNoktalari = $null; dvd = $null; gsi = $null; sabitDisk = $null; geriAlindi = $false; baslatMs = $null; oturumMs = $null; psDirectKimlik = $null }
    misafirHazirlik   = [ordered]@{ kopyaMs = $null; kopyalananBayt = $null; sunucu = $null; gozcu = $null; ekranUyandirildi = $false; varsayilanTerminal = $null; oneDrive = $null }
    uac               = New-Object System.Collections.Generic.List[object]
    kurulum           = $null
    ilkCalistirma     = $null
    ikinciCalistirma  = $null
    guncelleme        = $null
    sonrasi           = $null
    veriKorundu       = $null
    kaldirma          = $null
    guvenlik          = $null
    misafirPencereler = New-Object System.Collections.Generic.List[object]
    kareler           = New-Object System.Collections.Generic.List[object]
    notlar            = $script:Notlar
    temizeDonuldu     = $false
    vmSonDurum        = $null
}
if (($Senaryo -eq 'motw') -or ($Senaryo -eq 'sac')) { $script:Olcum['smartScreen'] = $null }
if ($Senaryo -eq 'uac-kapali') { $script:Olcum['uacKapali'] = $null }
if ($Senaryo -eq 'sac') { $script:Olcum['sac'] = $null }
if ($Senaryo -eq 'kullanici-basina') { $script:Olcum['kullaniciBasina'] = $null }

# =====================================================================================
# Genel yardımcılar
# =====================================================================================
function Not-Ekle {
    param([string]$Metin)
    [void]$script:Notlar.Add($Metin)
}

function Hata-Firlat {
    # Beklenen protokol hatası: son satır "SENARYO_HATA <aşama> <neden>" olur.
    param([string]$Asama, [string]$Neden)
    throw ('D5B|' + $Asama + '|' + $Neden)
}

function Al-Ozellik {
    # StrictMode'da var olmayan özellik hata verir; bu yardımcı yoksa $null döndürür (misafirden gelen JSON nesneleri için).
    param($Nesne, [string]$Ad)
    if ($null -eq $Nesne) { return $null }
    $ozellik = $Nesne.PSObject.Properties[$Ad]
    if ($null -eq $ozellik) { return $null }
    return $ozellik.Value
}

function Dizi-Al {
    # Misafirden gelen JSON nesnesindeki özelliği HER koşulda object[] olarak döndürür: eksik ya da null özellik boş dizi, tek öğe tek öğeli dizi olur
    # ($null öğeler atılır). Windows PowerShell 5.1'de işlevden dönen boş dizi AutomationNull olur ve sözlükte ConvertTo-Json onu {} yazar; tek öğeli dizi de
    # nesneye iner (ölçüldü). Bu yüzden dönüşte virgül işleci kullanılır ve ÇAĞIRAN @() ile SARMAZ (iç içe dizi olur): $x = Dizi-Al ... ya da
    # foreach ($o in (Dizi-Al ...)). Al-Ozellik değişmez (çağıranlar onu @() ile yineliyor). List[object] @() ile sarılmaz: ToArray() kullanılır.
    param($Nesne, [string]$Ad)
    $liste = New-Object System.Collections.Generic.List[object]
    $deger = Al-Ozellik $Nesne $Ad
    foreach ($oge in @($deger)) {
        if ($null -ne $oge) { [void]$liste.Add($oge) }
    }
    return ,$liste.ToArray()
}

function Olcum-Kaydet {
    # Ölçüm nesnesini olcum/d5b-<senaryo>.json dosyasına BOM'suz UTF-8 yazar. Hata olursa koşuyu düşürmez (nota yazılır).
    try {
        $script:Olcum['bitis'] = Zaman-Damgasi
        $script:Olcum['sureMs'] = [long]((Simdi-Ms) - $script:BaslangicMs)
        $klasor = Split-Path -Parent $script:OlcumYolu
        New-Item -ItemType Directory -Force -Path $klasor | Out-Null
        $json = ConvertTo-Json -InputObject $script:Olcum -Depth 10
        [System.IO.File]::WriteAllText($script:OlcumYolu, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
    } catch {
        Not-Ekle ('Olcum-Kaydet basarisiz: ' + (Hata-Metni $_))
    }
}

function Bayrak {
    # SENARYO_OK bayrağı: $null uygulanmayan adım ("-"), $true "1", $false "0".
    param($Deger)
    if ($null -eq $Deger) { return '-' }
    if ($Deger) { return '1' }
    return '0'
}

function Surum-Esit-Mi {
    # Ölçülen sürüm beklenen sürüme eşit mi (D5b-3, T1). İlk gerçek koşularda exe ProductVersion "0.1.1.0" (dört bileşen), kayıt DisplayVersion ve beklenen "0.1.1" (üç bileşen) idi: düz dize
    # karşılaştırması "0.1.1.0" ile "0.1.1" farklı sayıyor ve güncelleme bayrağını 0 yazıyordu (S1 ve S6). Kural (sözleşme I1): kırpılmış değerlerden biri boşsa False; ikisi de [version]
    # olarak ayrışıyorsa Major, Minor ve Build eşitliği (Build yoksa 0; Revision YOK SAYILIR); aksi hâlde ordinal dize eşitliği. Saf işlev: kayıt ve dosya okumaz.
    param([string]$Olculen, [string]$Beklenen)
    $a = ([string]$Olculen).Trim()
    $b = ([string]$Beklenen).Trim()
    if (($a -eq '') -or ($b -eq '')) { return $false }
    $va = $null
    $vb = $null
    if ([version]::TryParse($a, [ref]$va) -and [version]::TryParse($b, [ref]$vb)) {
        $ba = [Math]::Max(0, [int]$va.Build)
        $bb = [Math]::Max(0, [int]$vb.Build)
        return (($va.Major -eq $vb.Major) -and ($va.Minor -eq $vb.Minor) -and ($ba -eq $bb))
    }
    return [string]::Equals($a, $b, [System.StringComparison]::Ordinal)
}

function Misafir-Komut {
    # misafir-senaryo.ps1 alt komutunu PowerShell Direct ile çalıştırır ve tek satır JSON yanıtını çözer. Hiçbir koşulda atmaz.
    # Döner: Ok, Veri (çözülmüş nesne ya da $null), Hata, Kimlik.
    param([string]$Komut, $Parametre = $null, [int]$ZamanAsimiSn = 60)
    $sonuc = [pscustomobject]@{ Ok = $false; Veri = $null; Hata = ''; Kimlik = '' }
    try {
        $json = ''
        if ($null -ne $Parametre) { $json = ConvertTo-Json -InputObject $Parametre -Depth 6 -Compress }
        $cevap = Misafirde-Kos -Dosya $script:MisafirSenaryoYolu -Arguman @($Komut, $json) -ZamanAsimiSn $ZamanAsimiSn
        if (-not $cevap.Ok) {
            $sonuc.Hata = [string]$cevap.Hata
            return $sonuc
        }
        $sonuc.Kimlik = [string]$cevap.Kimlik
        $metin = @(@($cevap.Veri) | Where-Object { ($_ -is [string]) -and $_.TrimStart().StartsWith('{') }) | Select-Object -Last 1
        if ($null -eq $metin) {
            $sonuc.Hata = 'json-yok'
            return $sonuc
        }
        $sonuc.Veri = ([string]$metin) | ConvertFrom-Json
        $sonuc.Ok = $true
    } catch {
        $sonuc.Hata = 'json-cozulemedi: ' + (Hata-Metni $_)
    }
    return $sonuc
}

function Misafir-Dosya-Al {
    # Misafirdeki dosyayı (en çok EnFazla bayt) okuyup KopyaDizini altına HedefAd olarak yazar. Döner: Var, Metin (UTF-8, BOM'suz), Yol.
    param([string]$GuestYol, [string]$HedefAd, [int]$EnFazla = 262144, [string]$Bas = 'bas')
    $sonuc = [pscustomobject]@{ Var = $false; Metin = ''; Yol = '' }
    try {
        $cevap = Misafir-Komut 'dosya-oku' @{ yol = $GuestYol; enFazlaBayt = $EnFazla; bas = $Bas } 120
        if (-not $cevap.Ok) { return $sonuc }
        if (-not [bool](Al-Ozellik $cevap.Veri 'var')) { return $sonuc }
        $baytlar = [Convert]::FromBase64String([string](Al-Ozellik $cevap.Veri 'base64'))
        New-Item -ItemType Directory -Force -Path $script:KopyaDizini | Out-Null
        $yol = Join-Path $script:KopyaDizini $HedefAd
        [System.IO.File]::WriteAllBytes($yol, $baytlar)
        $metin = [System.Text.Encoding]::UTF8.GetString($baytlar)
        if (($metin.Length -gt 0) -and ($metin[0] -eq [char]0xFEFF)) { $metin = $metin.Substring(1) }
        $sonuc.Var = $true
        $sonuc.Metin = $metin
        $sonuc.Yol = $yol
    } catch {
        Not-Ekle ('Misafir-Dosya-Al ' + $HedefAd + ': ' + (Hata-Metni $_))
    }
    return $sonuc
}

function Kare-Al {
    # Sanal makine ekranının karesini KareDizini altına <ad>.png olarak yazar ve ölçüm dosyasındaki kareler listesine ekler.
    param([string]$Ad)
    $yol = Ekran-Kaydet -Ad $Ad
    if ($null -ne $yol) {
        [void]$script:Olcum['kareler'].Add([ordered]@{ ad = $Ad; dosya = ($Ad + '.png'); ms = [long]((Simdi-Ms) - $script:BaslangicMs) })
    } else {
        Not-Ekle ('Kare alinamadi (' + $Ad + '): ' + $script:SonEkranHatasi)
    }
    return $yol
}

function Kare-Listele {
    # Kare alır ve alındıysa adını verilen listeye (UAC öğesinin ya da smartScreen durumunun kareler listesi) de yazar. Döner: dosya yolu ($null: alınamadı).
    param($Liste, [string]$Ad)
    $yol = Kare-Al $Ad
    if ($null -ne $yol) { [void]$Liste.Add($Ad) }
    return $yol
}

function Kare-Ozeti {
    # PNG dosyasının MD5 özeti (onaltılık metin); dosya yoksa ya da okunamazsa $null. .NET ile hesaplanır: Get-FileHash KULLANILMAZ (taklit, modül
    # otomatik yüklemesini kapatır).
    param($Yol)
    if ($null -eq $Yol) { return $null }
    try {
        $md5 = [System.Security.Cryptography.MD5]::Create()
        try {
            return [BitConverter]::ToString($md5.ComputeHash([System.IO.File]::ReadAllBytes([string]$Yol)))
        } finally {
            $md5.Dispose()
        }
    } catch {
        return $null
    }
}

# ---- Dönemsel kare: uzun beklemelerde 30 sn'de bir ----
function Bekleme-Baslat {
    # Uzun bir beklemenin dönemsel kare durumunu açar: k. kare beklemenin başlangıcından k*30 sn sonra alınır. Onek çağrı yerinde "-bekleme-" dahil
    # verilir (kare adı <önek><k>); boş önek kareyi kapatır. Sayaç ÖNEK başına koşu boyunca sürer (aynı önek ikinci kez beklenirse numara devam eder,
    # kare adları tekil kalır) ve önek başına en çok 20 kare alınır.
    param([string]$Onek)
    return [ordered]@{ onek = $Onek; baslangic = (Simdi-Ms); gecen = 0 }
}

function Bekleme-Kare-Zamani {
    # Bir sonraki dönemsel karenin mutlak zamanı (ms); kare kapalıysa ya da önek 20 kareye ulaştıysa $null döner.
    param($Durum)
    $onek = [string]$Durum['onek']
    if ($onek -eq '') { return $null }
    if ($script:BeklemeNumaralari.ContainsKey($onek) -and ([int]$script:BeklemeNumaralari[$onek] -ge 20)) { return $null }
    return [long]([long]$Durum['baslangic'] + (([long]$Durum['gecen'] + 1) * 30000))
}

function Bekleme-Suresi {
    # olay-bekle süresini (sn) bir sonraki kare sınırını aşmayacak biçimde kısaltır (en az 1 sn); dönemsel kare yoksa süre aynen döner.
    param($Durum, [int]$Sure)
    $zaman = Bekleme-Kare-Zamani $Durum
    if ($null -eq $zaman) { return $Sure }
    $kalan = [int][Math]::Ceiling(([long]$zaman - (Simdi-Ms)) / 1000.0)
    return [int][Math]::Max(1, [Math]::Min($Sure, $kalan))
}

function Bekleme-Kare-Al {
    # Zamanı gelmişse dönemsel kareyi alır (<önek><k>; Kare-Al onu ölçüm dosyasındaki kareler listesine de yazar). Her olay-bekle dönüşünden SONRA çağrılır.
    # En çok bir kare alınır ve geçilmiş sınırların hepsi tüketilir (gecikmiş turda aynı görüntü yığılmaz).
    param($Durum)
    $zaman = Bekleme-Kare-Zamani $Durum
    if ($null -eq $zaman) { return }
    $simdi = Simdi-Ms
    if ($simdi -lt [long]$zaman) { return }
    $onek = [string]$Durum['onek']
    $k = 1
    if ($script:BeklemeNumaralari.ContainsKey($onek)) { $k = [int]$script:BeklemeNumaralari[$onek] + 1 }
    $script:BeklemeNumaralari[$onek] = $k
    [void](Kare-Al ($onek + $k))
    $Durum['gecen'] = [int][Math]::Floor(($simdi - [long]$Durum['baslangic']) / 30000.0)
}

function Uygulama-Cmd-Satirlari {
    # Uygulamayı başlatan .cmd satırları. Ölçüm kipinde uygulamanın dört ortam değişkeni verilir (ILKADIM_GUNCELLEME=kapali dahil);
    # güncelleme adımında hiçbiri verilmez. "start /wait" görev, uygulama kapanana dek açık kalsın diye kullanılır.
    param([string]$ExeYolu, [string]$OlcumDosyasi, [int]$ZamanAsimiMs, [bool]$OlcumKipi)
    $satirlar = New-Object System.Collections.Generic.List[string]
    [void]$satirlar.Add('@echo off')
    if ($OlcumKipi) {
        [void]$satirlar.Add('set ILKADIM_OLCUM=1')
        [void]$satirlar.Add('set ILKADIM_OLCUM_DOSYA=' + $OlcumDosyasi)
        [void]$satirlar.Add('set ILKADIM_OLCUM_ZAMAN_ASIMI_MS=' + [string]$ZamanAsimiMs)
        [void]$satirlar.Add('set ILKADIM_GUNCELLEME=kapali')
    }
    [void]$satirlar.Add('start "" /wait "' + $ExeYolu + '"')
    return $satirlar.ToArray()
}

# =====================================================================================
# Ön koşullar (hiçbir Hyper-V değişikliği yapmaz)
# =====================================================================================
function Taklit-Denetle {
    # Prova kipinde: kullanılan her Hyper-V komutu ve vm-ortak işlevi için taklit tanımlı olmalı; gerçek vm-ortak işlevleri kullanılamaz.
    # Get-Command KULLANILMAZ (modülü yükleyebilir); yalnız function: sürücüsüne bakılır. Eksik adı döndürür, hepsi tamamsa boş dize.
    foreach ($ad in ($script:HyperVKomutlari + $script:OrtakIslevler)) {
        if (-not (Test-Path ('function:\' + $ad))) { return $ad }
    }
    $ortakTam = [System.IO.Path]::GetFullPath($script:OrtakYolu)
    foreach ($ad in $script:OrtakIslevler) {
        $tanim = Get-Item -LiteralPath ('function:\' + $ad)
        $dosya = ''
        if ($null -ne $tanim.ScriptBlock) { $dosya = [string]$tanim.ScriptBlock.File }
        if (($dosya -ne '') -and ([System.IO.Path]::GetFullPath($dosya) -ieq $ortakTam)) { return ($ad + '(gercek-surum)') }
    }
    return ''
}

function Onkosul-Denetle {
    # Sanal makine var ve Off; kontrol noktası YALNIZ temiz; DVD 1; tümleştirme hizmeti (GSI) etkin; kurucu, besleme ve misafir betikleri var.
    # İhlalde "D5B|onkosul|<neden>" fırlatır. Hiçbir şeyi değiştirmez.
    $vm = @()
    try { $vm = @(Get-VM -Name $script:VmAdi) } catch { $vm = @() }
    if ($vm.Count -eq 0) { Hata-Firlat 'onkosul' 'vm-yok' }
    $durum = $vm[0].State.ToString()
    $script:Olcum['onkosul']['vmDurumu'] = $durum
    if ($durum -ne 'Off') { Hata-Firlat 'onkosul' ('vm-calisiyor ' + $durum) }
    $noktalar = @(Get-VMSnapshot -VMName $script:VmAdi)
    $adlar = @($noktalar | ForEach-Object { [string]$_.Name })
    $script:Olcum['onkosul']['kontrolNoktalari'] = ($adlar -join ',')
    if ($adlar -notcontains 'temiz') { Hata-Firlat 'onkosul' 'temiz-yok' }
    if ($adlar.Count -ne 1) { Hata-Firlat 'onkosul' ('temiz-disinda-kontrol-noktasi ' + ($adlar -join ',')) }
    $dvdSayisi = @(Get-VMDvdDrive -VMName $script:VmAdi).Count
    $script:Olcum['onkosul']['dvd'] = $dvdSayisi
    if ($dvdSayisi -ne 1) { Hata-Firlat 'onkosul' ('dvd-sayisi ' + $dvdSayisi) }
    $diskler = @(Get-VMHardDiskDrive -VMName $script:VmAdi)
    if ($diskler.Count -gt 0) { $script:Olcum['onkosul']['sabitDisk'] = [System.IO.Path]::GetFileName([string]$diskler[0].Path) }
    $konuk = @(Entegrasyon-Hizmeti-Bul -Guid $script:GuestServisId)
    $gsiAcik = ($konuk.Count -gt 0) -and ([bool]$konuk[0].Enabled)
    $script:Olcum['onkosul']['gsi'] = $gsiAcik
    if (-not $gsiAcik) { Hata-Firlat 'onkosul' 'gsi-kapali' }
    foreach ($yol in @($script:MisafirSenaryoYolu, $script:MisafirGozcuYolu, $script:MisafirSunucuYolu, $script:KurucuKaynak)) {
        if (-not (Test-Path -LiteralPath $yol -PathType Leaf)) { Hata-Firlat 'onkosul' ('dosya-yok ' + (Split-Path -Leaf $yol)) }
    }
    if ($script:Ayar.Guncelleme) {
        foreach ($ad in $script:BeslemeDosyalari) {
            if (-not (Test-Path -LiteralPath (Join-Path $script:BeslemeKaynakKlasoru $ad) -PathType Leaf)) { Hata-Firlat 'onkosul' ('dosya-yok ' + $ad) }
        }
    }
}

# =====================================================================================
# Sanal makine: başlatma, yeniden başlatma, temizlik
# =====================================================================================
function Oturum-Bekle {
    # Misafirde Türkçe adlı kullanıcının etkileşimli oturumunu (Win32_ComputerSystem.UserName) bekler. Döner: { Ok, Ms, Kimlik, SonAcilis }.
    # Yeniden başlatmadan sonra (YenidenBaslatma) eski oturumu yenisinden ayırmak için üç işaret kullanılır: heartbeat'in düşmesi, sanal makine
    # Uptime değerinin önceki değerin altına inmesi ve misafirin son açılış zamanının (FarkliSonAcilis biliniyorsa) değişmesi.
    # KareOnegi (çağırandan, "-bekleme-" dahil; başlatmada baslat-bekleme-, yeniden başlatmada <aşama>-yeniden-bekleme-): bekleme boyunca 30 sn'de bir kare alınır.
    param([int]$ZamanAsimiSn, [string]$FarkliSonAcilis = '', [bool]$YenidenBaslatma = $false, [double]$OncekiUptimeSn = 0, [string]$KareOnegi = '')
    $t0 = Simdi-Ms
    $bitis = $t0 + ($ZamanAsimiSn * 1000)
    $kareDurumu = Bekleme-Baslat $KareOnegi
    $sonuc = [pscustomobject]@{ Ok = $false; Ms = $null; Kimlik = ''; SonAcilis = ''; Ipv4 = ''; Kalp = $false; Dustu = $false }
    while ((Simdi-Ms) -lt $bitis) {
        $vm = Get-VM -Name $script:VmAdi
        $kalp = ([string]$vm.Heartbeat) -like 'Ok*'
        if ($kalp) { $sonuc.Kalp = $true } else { $sonuc.Dustu = $true }
        if ($YenidenBaslatma -and ($OncekiUptimeSn -gt 0) -and ([double]$vm.Uptime.TotalSeconds -lt $OncekiUptimeSn)) { $sonuc.Dustu = $true }
        if ($vm.State.ToString() -eq 'Running' -and $kalp) {
            if ($sonuc.Ipv4 -eq '') { $sonuc.Ipv4 = Ilk-Ipv4 }
            $cevap = Misafir-Komut 'oturum' $null 30
            if ($cevap.Ok) {
                $kullanici = [string](Al-Ozellik $cevap.Veri 'kullanici')
                $sonAcilis = [string](Al-Ozellik $cevap.Veri 'sonAcilis')
                $yeni = $true
                if ($YenidenBaslatma) {
                    $yeni = $sonuc.Dustu
                    if (($FarkliSonAcilis -ne '') -and ($sonAcilis -ne '')) { $yeni = ($sonAcilis -ne $FarkliSonAcilis) }
                }
                if (($kullanici -like ('*\' + $script:KullaniciAdi)) -and $yeni) {
                    $sonuc.Ok = $true
                    $sonuc.Ms = [long]((Simdi-Ms) - $t0)
                    $sonuc.Kimlik = $cevap.Kimlik
                    $sonuc.SonAcilis = $sonAcilis
                    return $sonuc
                }
            }
        }
        Uyu-Ms 5000
        Bekleme-Kare-Al $kareDurumu
    }
    return $sonuc
}

function Vm-Baslat-Ve-Bekle {
    # Restore-VMSnapshot sonrası Off olan sanal makineyi başlatır; heartbeat, IPv4 ve etkileşimli oturum görülene dek bekler (en çok 6 dk).
    $t0 = Simdi-Ms
    Start-VM -Name $script:VmAdi
    $bekle = Oturum-Bekle 360 '' $false 0 'baslat-bekleme-'
    if (-not $bekle.Ok) {
        $script:Olcum['onkosul']['baslatMs'] = $null
        Hata-Firlat 'baslat' 'oturum-acilmadi'
    }
    $script:Olcum['onkosul']['baslatMs'] = [long]((Simdi-Ms) - $t0)
    $script:Olcum['onkosul']['oturumMs'] = [long]$bekle.Ms
    $script:Olcum['onkosul']['psDirectKimlik'] = [string]$bekle.Kimlik
    Yaz-Satir ('Sanal makine acildi: oturum {0} ms, kimlik {1}' -f $bekle.Ms, $bekle.Kimlik)
}

function Vm-Yeniden-Baslat {
    # Misafiri içeriden yeniden başlatır. Komutun sonucu yalnız tavsiyedir; karar heartbeat, sanal makine Uptime ve misafirin son açılış zamanıyla verilir.
    # Döner: yeniden başlatma süresi (ms). Başaramazsa D5B|<aşama>|yeniden-baslatilamadi fırlatır.
    param([string]$Asama)
    $once = Misafir-Komut 'oturum' $null 30
    $oncekiAcilis = ''
    if ($once.Ok) { $oncekiAcilis = [string](Al-Ozellik $once.Veri 'sonAcilis') }
    $oncekiUptime = [double](Get-VM -Name $script:VmAdi).Uptime.TotalSeconds
    $t0 = Simdi-Ms
    $komut = Misafir-Komut 'yeniden-baslat' $null 30
    if (-not $komut.Ok) { Not-Ekle ('yeniden-baslat cagrisi: ' + $komut.Hata + ' (oturum kopmus olabilir; karar heartbeat ve Uptime ile verilir)') }
    $bekle = Oturum-Bekle 360 $oncekiAcilis $true $oncekiUptime ($Asama + '-yeniden-bekleme-')
    if (-not $bekle.Ok) { Hata-Firlat $Asama 'yeniden-baslatilamadi' }
    $uptime = [double](Get-VM -Name $script:VmAdi).Uptime.TotalSeconds
    Not-Ekle ('Yeniden baslatma: heartbeat dustu={0}, Uptime once={1} sn sonra={2} sn' -f $bekle.Dustu, [int]$oncekiUptime, [int]$uptime)
    return [long]((Simdi-Ms) - $t0)
}

function Temizle-Ve-Don {
    # finally temizliği: misafirdeki gözcü ve sunucuyu durdurmayı dener, sanal makineyi düzgün kapatır (2 dk; olmazsa -TurnOff) ve "temiz"e geri alır.
    try {
        $vm = Get-VM -Name $script:VmAdi
        if ($vm.State.ToString() -eq 'Running') { [void](Misafir-Komut 'durdur' $null 40) }
    } catch {
        Not-Ekle ('durdur: ' + (Hata-Metni $_))
    }
    try {
        $vm = Get-VM -Name $script:VmAdi
        if ($vm.State.ToString() -ne 'Off') {
            $kapatmaIsi = Stop-VM -Name $script:VmAdi -Force -AsJob
            $kapandi = Bekle-Durum -Durum 'Off' -ZamanAsimiSn 120
            Remove-Job -Job $kapatmaIsi -Force -ErrorAction SilentlyContinue
            if (-not $kapandi) {
                Not-Ekle 'Duzgun kapanis 2 dk icinde bitmedi; Stop-VM -TurnOff uygulandi.'
                Stop-VM -Name $script:VmAdi -TurnOff -Force
                [void](Bekle-Durum -Durum 'Off' -ZamanAsimiSn 60)
            }
        }
    } catch {
        Not-Ekle ('stop-vm: ' + (Hata-Metni $_))
    }
    try {
        Restore-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -Confirm:$false
        $script:Olcum['temizeDonuldu'] = $true
    } catch {
        $script:Olcum['temizeDonuldu'] = $false
        Not-Ekle ('geri alma (finally): ' + (Hata-Metni $_))
    }
    try {
        $script:Olcum['vmSonDurum'] = (Get-VM -Name $script:VmAdi).State.ToString()
    } catch {
        $script:Olcum['vmSonDurum'] = $null
    }
}

# =====================================================================================
# Misafir hazırlığı: kopyalar, gözcü, besleme sunucusu
# =====================================================================================
function Dosya-Kopyala {
    param([string]$Kaynak, [string]$Hedef)
    try {
        Copy-VMFile -Name $script:VmAdi -SourcePath $Kaynak -DestinationPath $Hedef -FileSource Host -CreateFullPath -Force
    } catch {
        Hata-Firlat 'misafir-hazirlik' ('kopya ' + (Split-Path -Leaf $Kaynak) + ' ' + (Hata-Metni $_))
    }
    return [long](New-Object System.IO.FileInfo($Kaynak)).Length
}

function Gozcu-Baslat {
    # Gözcüyü etkileşimli oturumda zamanlanmış görevle başlatır ve çıktı dosyasının oluşmasını bekler. Döner: sözlük (JSON'a girer).
    param([string]$Seviye)
    $durum = [ordered]@{ seviye = $Seviye; kaydedildi = $false; baslatildi = $false; calisiyor = $false; hata = '' }
    $arguman = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $script:GKok + '\misafir-gozcu.ps1"'
    $kayit = Misafir-Komut 'gorev-kaydet' @{ ad = 'gozcu'; calistir = 'powershell.exe'; arguman = $arguman; seviye = $Seviye } 60
    $durum['kaydedildi'] = ($kayit.Ok -and [bool](Al-Ozellik $kayit.Veri 'kaydedildi'))
    if (-not $durum['kaydedildi']) {
        $durum['hata'] = 'gorev-kaydedilemedi ' + $kayit.Hata + ' ' + [string](Al-Ozellik $kayit.Veri 'hata')
        return $durum
    }
    $baslat = Misafir-Komut 'gorev-baslat' @{ ad = 'gozcu' } 60
    $durum['baslatildi'] = ($baslat.Ok -and [bool](Al-Ozellik $baslat.Veri 'baslatildi'))
    if (-not $durum['baslatildi']) {
        $durum['hata'] = 'gorev-baslatilamadi ' + $baslat.Hata + ' ' + [string](Al-Ozellik $baslat.Veri 'hata')
        return $durum
    }
    $bekle = Misafir-Komut 'olay-bekle' @{ kosullar = @(@{ etiket = 'gozcu-taze'; tur = 'gozcu-taze' }); sureSn = 30 } 90
    $durum['calisiyor'] = ($bekle.Ok -and ([string](Al-Ozellik $bekle.Veri 'tetiklenen') -eq 'gozcu-taze'))
    if (-not $durum['calisiyor']) { $durum['hata'] = 'gozcu-cikti-taze-degil' }
    return $durum
}

function Sunucu-Baslat {
    # Besleme sunucusunu Highest düzeyli zamanlanmış görevle başlatır ve misafir içinden doğrular: latest.yml 200, Range bytes=0-99 için 206.
    $durum = [ordered]@{ baslatildi = $false; latestYml = $null; latestYmlSurum = $null; range = $null; range206 = $false; hata = '' }
    $arguman = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $script:GKok + '\misafir-guncelleme-sunucusu.ps1" -Kok "' + $script:GuestBesleme + '"'
    $kayit = Misafir-Komut 'gorev-kaydet' @{ ad = 'sunucu'; calistir = 'powershell.exe'; arguman = $arguman; seviye = 'Highest' } 60
    if (-not ($kayit.Ok -and [bool](Al-Ozellik $kayit.Veri 'kaydedildi'))) {
        $script:Olcum['misafirHazirlik']['sunucu'] = $durum
        Hata-Firlat 'misafir-hazirlik' ('sunucu gorev-kaydedilemedi ' + $kayit.Hata + ' ' + [string](Al-Ozellik $kayit.Veri 'hata'))
    }
    $baslat = Misafir-Komut 'gorev-baslat' @{ ad = 'sunucu' } 60
    $durum['baslatildi'] = ($baslat.Ok -and [bool](Al-Ozellik $baslat.Veri 'baslatildi'))
    $bekle = Misafir-Komut 'olay-bekle' @{ kosullar = @(@{ etiket = 'sunucu-hazir'; tur = 'gunluk'; yol = ($script:GKok + '\gunluk\sunucu.log'); desen = 'SUNUCU_HAZIR' }); sureSn = 30 } 90
    $hazir = ($bekle.Ok -and ([string](Al-Ozellik $bekle.Veri 'tetiklenen') -eq 'sunucu-hazir'))
    $dogrula = Misafir-Komut 'sunucu-dogrula' @{ url = 'http://127.0.0.1:54490/latest.yml'; exeUrl = ('http://127.0.0.1:54490/' + $script:GuncelleAdi) } 90
    $durum['latestYml'] = Al-Ozellik $dogrula.Veri 'latestYml'
    $durum['latestYmlSurum'] = Al-Ozellik $dogrula.Veri 'latestYmlSurum'
    $durum['range'] = Al-Ozellik $dogrula.Veri 'range'
    $durum['range206'] = [bool](Al-Ozellik $dogrula.Veri 'range206')
    $durum['hata'] = [string](Al-Ozellik $dogrula.Veri 'hata')
    $script:Olcum['misafirHazirlik']['sunucu'] = $durum
    if ((-not $hazir) -or ($durum['latestYml'] -ne 200) -or (-not $durum['range206'])) {
        Hata-Firlat 'misafir-hazirlik' ('sunucu hazir={0} latestYml={1} range={2}' -f $hazir, $durum['latestYml'], $durum['range'])
    }
}

function Misafir-Hazirla {
    $hazirlik = $script:Olcum['misafirHazirlik']
    $cevap = Misafir-Komut 'hazirlik' $null 90
    if (-not $cevap.Ok) { Hata-Firlat 'misafir-hazirlik' ('hazirlik-cagrisi ' + $cevap.Hata) }
    $script:T0 = [string](Al-Ozellik $cevap.Veri 't0')
    if ($script:T0 -eq '') { $script:T0 = Zaman-Damgasi }
    # Varsayılan terminal ayarı (K-YW-40 a): misafirin hazirlik yanıtındaki varsayilanTerminal { once, sonra, yazildi } aynen ölçüme yazılır. yazildi true değilse koşu SÜRER
    # (hata fırlatılmaz): ayar yazılamadıysa gözcü ve sunucu konsolları Windows Terminal penceresi olarak açılmış olabilir; durum notlara yazılır.
    $varsayilanTerminal = Al-Ozellik $cevap.Veri 'varsayilanTerminal'
    $hazirlik['varsayilanTerminal'] = $varsayilanTerminal
    if ($true -ne [bool](Al-Ozellik $varsayilanTerminal 'yazildi')) {
        Not-Ekle 'Varsayilan terminal klasik konsola cevrilemedi (varsayilanTerminal.yazildi true degil); gozcu ve sunucu konsollari Windows Terminal penceresi olarak acilmis olabilir, kosu suruyor.'
    }
    # OneDrive (D5b-3, T4): hazirlik yanitindaki oneDrive { surecVardi, durduruldu, runDegeriVardi, runSilindi, hata } AYNEN ölçüme yazılır (yoksa null). S2'de misafirde ilk oturumun OneDrive
    # kurulum penceresi güncelleme iletişim kutusunun odağını aldı; hazırlıkta OneDrive süreci durdurulur ve başlangıçtaki Run değeri silinir. hata doluysa koşu SÜRER, durum notlara yazılır.
    $oneDrive = Al-Ozellik $cevap.Veri 'oneDrive'
    $hazirlik['oneDrive'] = $oneDrive
    $oneDriveHatasi = [string](Al-Ozellik $oneDrive 'hata')
    if ($oneDriveHatasi -ne '') { Not-Ekle ('OneDrive hazirligi hata bildirdi: ' + $oneDriveHatasi) }
    $baslangic = Misafir-Komut 'guvenlik-olcum' @{ sadeceKurallar = $true } 180
    if ($baslangic.Ok) {
        $script:KuralBaslangic = @(@(Al-Ozellik (Al-Ozellik $baslangic.Veri 'guvenlikDuvari') 'kurallar') | ForEach-Object { [string](Al-Ozellik $_ 'ad') })
    } else {
        Not-Ekle ('Guvenlik duvari baslangic kurallari okunamadi: ' + $baslangic.Hata)
    }

    $kopyaSaati = Simdi-Ms
    $bayt = [long]0
    $bayt += Dosya-Kopyala $script:KurucuKaynak $script:GuestKurucu
    $script:Olcum['kurucu']['bayt'] = [long](New-Object System.IO.FileInfo($script:KurucuKaynak)).Length
    if ($script:Ayar.Guncelleme) {
        foreach ($ad in $script:BeslemeDosyalari) {
            $bayt += Dosya-Kopyala (Join-Path $script:BeslemeKaynakKlasoru $ad) ($script:GuestBesleme + '\' + $ad)
        }
    }
    foreach ($yol in @($script:MisafirSenaryoYolu, $script:MisafirGozcuYolu, $script:MisafirSunucuYolu)) {
        $bayt += Dosya-Kopyala $yol ($script:GKok + '\' + (Split-Path -Leaf $yol))
    }
    $hazirlik['kopyaMs'] = [long]((Simdi-Ms) - $kopyaSaati)
    $hazirlik['kopyalananBayt'] = $bayt

    if ($script:Ayar.Motw) {
        $yaz = Misafir-Komut 'motw-yaz' @{ yol = $script:GuestKurucu } 60
        $oku = Misafir-Komut 'motw-oku' @{ yol = $script:GuestKurucu } 60
        $motwVar = ($oku.Ok -and [bool](Al-Ozellik $oku.Veri 'var'))
        $script:Olcum['kurucu']['motw'] = $motwVar
        if (-not $motwVar) { Hata-Firlat 'misafir-hazirlik' ('motw-yazilamadi ' + $yaz.Hata + ' ' + [string](Al-Ozellik $yaz.Veri 'hata')) }
    }

    $gozcuSeviyesi = 'Limited'
    if ($script:Ayar.UygulamaYukseltilmis) { $gozcuSeviyesi = 'Highest' }
    $gozcu = Gozcu-Baslat $gozcuSeviyesi
    $hazirlik['gozcu'] = $gozcu
    if (-not $gozcu['calisiyor']) { Not-Ekle ('Gozcu calismiyor: ' + $gozcu['hata'] + ' (pencere olaylari izlenemez)') }
    if ($script:Ayar.Guncelleme) { Sunucu-Baslat }

    $hazirlik['ekranUyandirildi'] = [bool](Tus-Bas -TusKodu 16)
    Uyu-Ms 2000
    [void](Kare-Al 'hazir')
    Olcum-Kaydet
}

# =====================================================================================
# Adım çalıştırma: zamanlanmış görev, UAC, SmartScreen, yedek yol
# =====================================================================================
function Adim-Baslat {
    # .cmd başlatıcıyı yazar, IlkAdimD5b-<adım> görevini kaydeder ve başlatır. Başaramazsa D5B|<aşama>|... fırlatır.
    param([string]$Asama, [string]$Adim, [string[]]$CmdSatirlari, [string]$Seviye)
    $yaz = Misafir-Komut 'cmd-yaz' @{ dosya = ($Adim + '.cmd'); satirlar = $CmdSatirlari } 60
    if (-not ($yaz.Ok -and [bool](Al-Ozellik $yaz.Veri 'yazildi'))) {
        Hata-Firlat $Asama ('cmd-yazilamadi ' + $Adim + ' ' + $yaz.Hata + ' ' + [string](Al-Ozellik $yaz.Veri 'hata'))
    }
    $kayit = Misafir-Komut 'gorev-kaydet' @{ ad = $Adim; calistir = [string](Al-Ozellik $yaz.Veri 'yol'); seviye = $Seviye } 60
    if (-not ($kayit.Ok -and [bool](Al-Ozellik $kayit.Veri 'kaydedildi'))) {
        Hata-Firlat $Asama ('gorev-kaydedilemedi ' + $Adim + ' ' + $kayit.Hata + ' ' + [string](Al-Ozellik $kayit.Veri 'hata'))
    }
    $baslat = Misafir-Komut 'gorev-baslat' @{ ad = $Adim } 60
    if (-not ($baslat.Ok -and [bool](Al-Ozellik $baslat.Veri 'baslatildi'))) {
        Hata-Firlat $Asama ('gorev-baslatilamadi ' + $Adim + ' ' + $baslat.Hata + ' ' + [string](Al-Ozellik $baslat.Veri 'hata'))
    }
}

function Uac-Tuslari-Gonder {
    # Bir UAC deseninin tuşlarını sırayla gönderir: tek tuş Tus-Bas ile, değiştiricili birleşim Tus-Kombinasyonu ile. HER tuştan sonra kare alınır (K-YW-38):
    # ara tuştan sonra 400 ms bekleyip uac-<adım>-<n>-<etiket>-t<i> karesi, son tuştan (ya da tek birleşimden) sonra 1,5 sn bekleyip uac-<adım>-<n>-<etiket>
    # karesi; her kare UAC öğesinin kareler listesine de yazılır (Liste). Döner: tuşların hepsi gitti mi (güvenli masaüstüne ulaşıp ulaşmadığı ayrıca ÖLÇÜLÜR).
    param($Liste, [string]$Adim, [int]$N, [string]$Etiket, $Tuslar)
    $hepsiGitti = $true
    $tusSayisi = @($Tuslar).Count
    for ($i = 0; $i -lt $tusSayisi; $i++) {
        $tus = @($Tuslar)[$i]
        if ($tus.ContainsKey('degistirici')) {
            $gitti = [bool](Tus-Kombinasyonu -Degistirici ([int]$tus['degistirici']) -TusKodu ([int]$tus['tus']))
        } else {
            $gitti = [bool](Tus-Bas -TusKodu ([int]$tus['tus']))
        }
        if (-not $gitti) { $hepsiGitti = $false }
        if ($i -lt ($tusSayisi - 1)) {
            Uyu-Ms 400
            [void](Kare-Listele $Liste ('uac-{0}-{1}-{2}-t{3}' -f $Adim, $N, $Etiket, ($i + 1)))
        } else {
            Uyu-Ms 1500
            [void](Kare-Listele $Liste ('uac-{0}-{1}-{2}' -f $Adim, $N, $Etiket))
        }
    }
    return $hepsiGitti
}

function Uac-Ertelenmis-Etkinlestir {
    # D5b-2 (K-YW-40 b): ertelenmiş (interim) UAC isteminin denetimi ve etkinleştirmesi. S1 ilk koşusunun gözcü kaydında kurulum adımındaki istem güvenli masaüstünde DEĞİL,
    # consent sürecinin "Secure UAP Dummy Window Class For Interim Dialog" sınıflı, "<exe> izninizi istiyor" başlıklı penceresi olarak bekledi (ön plan penceresi null, güvenli
    # masaüstü çizilmedi); tuşlar böyle bir isteme ulaşamaz. consent'in görüldüğü HER noktada, desenlerden ÖNCE çağrılır: Adim-Bekle (ek '') ve Uac-Isle'nin iptal yeniden
    # başlatmasından sonra (ek 'r<k>-').
    # Akış: olay-bekle 2 sn, koşul ertelenmis (pencere: süreç consent, sınıf parçası); görülürse ilk görülüşte uac[].ertelenmis true ve ertelenmisPencere { baslik, sinif } yazılır,
    # kare uac-<adım>-<n>-<ek>ertelenmis alınır; sonra en çok 3 deneme: Alt+Tab (Tus-Kombinasyonu 18 + 9), 2 sn, kare uac-<adım>-<n>-<ek>alt-tab-<i>, olay-bekle 5 sn (koşullar
    # SIRAYLA consent-kalkti, ertelenmis-kalkti). ertelenmis-kalkti (pencere kalktı VE consent hâlâ var) = ETKİNLEŞTİ; consent-kalkti = istem kapandı; üç denemede de olmazsa
    # başarısız. Görülmezse ertelenmis false olur (daha önce true değilse) ve etkinlestirme değişmez; denetim yapılamazsa (PowerShell Direct hatası; bir kez yinelenir)
    # ertelenmis null kalır. etkinlestirme { denemeler, yontem (alt-tab | basarisiz | consent-kalkti), sureMs (ilk görülmeden bu yana) } ertelenmiş pencerenin İLK görüldüğü
    # denetimin kaydıdır: sonraki görülüşlerde (yeniden başlatma sonrası) etkinleştirme yine denenir ama yalnız kare eklenir. Alt+Tab'ın istemi gerçekten etkinleştirdiği ÖLÇÜLECEKTİR.
    # N: UAC sayacı (Uac-Isle ile aynı; kare adları koşu boyunca tekil kalır). Ek: kare adı ayrıştırıcısı ('' ya da 'r<k>-', k = yenidenBaslatma).
    # Döner: 'yok' (ertelenmiş istem görülmedi ya da denetlenemedi) | 'etkinlesti' | 'basarisiz' | 'consent-kalkti'. Geçen süre çağıranda adımın zaman aşımına sayılmaz.
    param($Uac, [string]$Adim, [int]$N, [string]$Ek = '')
    $sinif = 'Secure UAP Dummy Window Class For Interim Dialog'
    $varKosulu = @{ etiket = 'ertelenmis'; tur = 'pencere'; surec = 'consent'; sinif = $sinif }
    $cevap = $null
    for ($yoklama = 1; $yoklama -le 2; $yoklama++) {
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = @($varKosulu); sureSn = 2 } 60
        if ($cevap.Ok) { break }
        Uyu-Ms 3000
    }
    if (-not $cevap.Ok) {
        Not-Ekle ('Ertelenmis UAC istemi denetlenemedi (' + $Adim + ' n=' + $N + '): ' + $cevap.Hata)
        return 'yok'
    }
    if ([string](Al-Ozellik $cevap.Veri 'tetiklenen') -ne 'ertelenmis') {
        if ($true -ne $Uac['ertelenmis']) { $Uac['ertelenmis'] = $false }
        return 'yok'
    }
    $gorulmeMs = Simdi-Ms
    $ilk = ($true -ne $Uac['ertelenmis'])
    $eslesen = Al-Ozellik $cevap.Veri 'eslesen'
    $Uac['ertelenmis'] = $true
    if (($null -eq $Uac['ertelenmisPencere']) -and ($null -ne $eslesen)) {
        $Uac['ertelenmisPencere'] = [ordered]@{ baslik = [string](Al-Ozellik $eslesen 'baslik'); sinif = [string](Al-Ozellik $eslesen 'sinif') }
    }
    $kareOnek = 'uac-{0}-{1}-{2}' -f $Adim, $N, $Ek
    [void](Kare-Listele $Uac['kareler'] ($kareOnek + 'ertelenmis'))
    $kalkti = @(
        @{ etiket = 'consent-kalkti'; tur = 'surec'; surec = 'consent'; var = $false },
        @{ etiket = 'ertelenmis-kalkti'; tur = 'pencere'; surec = 'consent'; sinif = $sinif; var = $false }
    )
    $yontem = 'basarisiz'
    $kullanilan = 3
    for ($i = 1; $i -le 3; $i++) {
        $gitti = [bool](Tus-Kombinasyonu -Degistirici 18 -TusKodu 9)
        if (-not $gitti) { Not-Ekle ('Alt+Tab gonderilemedi (' + $Adim + ' n=' + $N + ' deneme ' + $i + ')') }
        Uyu-Ms 2000
        [void](Kare-Listele $Uac['kareler'] ('{0}alt-tab-{1}' -f $kareOnek, $i))
        $bekle = Misafir-Komut 'olay-bekle' @{ kosullar = $kalkti; sureSn = 5 } 70
        $tetik = ''
        if ($bekle.Ok) { $tetik = [string](Al-Ozellik $bekle.Veri 'tetiklenen') }
        if ($tetik -eq 'ertelenmis-kalkti') { $yontem = 'alt-tab'; $kullanilan = $i; break }
        if ($tetik -eq 'consent-kalkti') { $yontem = 'consent-kalkti'; $kullanilan = $i; break }
    }
    if ($ilk) {
        $Uac['etkinlestirme'] = [ordered]@{ denemeler = $kullanilan; yontem = $yontem; sureMs = [long]((Simdi-Ms) - $gorulmeMs) }
    }
    $ekMetni = ''
    if ($Ek -ne '') { $ekMetni = ' ' + $Ek.TrimEnd('-') }
    Not-Ekle ('Ertelenmis UAC istemi goruldu ({0} n={1}{2}): Alt+Tab sonucu {3}, deneme {4}.' -f $Adim, $N, $ekMetni, $yontem, $kullanilan)
    if ($yontem -eq 'alt-tab') { return 'etkinlesti' }
    return $yontem
}

function Uac-Isle {
    # consent (UAC istemi) görüldü. Bilinmeyen yayıncı istemi güvenli masaüstünde çıkar ve varsayılan düğmesi "Hayır"dır (S1 ilk koşusunda ölçüldü; kurulum adımındaki istem
    # önce ertelenmiş istem olabilir: Uac-Ertelenmis-Etkinlestir, çağıranda ve aşağıdaki yeniden başlatmadan sonra desenlerden ÖNCE): consent sürecinin kalkması onay DEĞİLDİR.
    # Akış: kare uac-<adım>-<n>-0, 3 sn bekleme, kare uac-<adım>-<n>-3sn (iki PNG'nin MD5 farkı guvenliMasaustuFarkli alanına yazılır; ertelenmiş istem etkinleştirildiyse iki kare
    # de güvenli masaüstünü gösterebilir ve false "çizilmedi" demek DEĞİLDİR); sonra desenler SIRAYLA, TOPLAM en çok 8 deneme: sol-enter, tab-enter, alt-e, shift-tab-enter (D5b-3, T3).
    # S2 ilk koşusunda kurulum istemi "ayrıntılar açık" geldi ve eski sıra boşa gitti: sol-enter ayrıntıları KAPATTI, shift-tab-enter İPTAL etti, alt-e etkisizdi, tab-enter ayrıntıları AÇTI.
    # Üç gözlenen odak durumu: A varsayılan (odak Hayır; Sol ok Evet'e taşır), B ayrıntılar açık (odak "Ayrıntıları gizle"; Enter kapatır), C kapalı ve odak bağlantıda (Enter açar). Tab'ın B ya da
    # C'den Evet'e taşıdığı ÇIKARIMDIR ve ölçülecektir; yeni sıra üç durumu da kapsar. Etiket: desenin bu UAC öğesindeki ilk kullanımı <desen>, k. kullanımı <desen>-<k> (kare adlarına da
    # girer; deneme.tur = k). Her desenden sonra 8 sn içinde consent kalkmazsa deneme sonraki desene geçer. Kalkarsa 20 sn içinde adımın ilerlemesi (Ilerleme-Bekle: tamam koşulu, kurucu
    # ya da kaldırıcı süreci) beklenir: ilerlerse ONAYLANDI; ilerlemezse İPTAL (Hayır seçildi) sayılır, adım kendi seviyesiyle yeniden başlatılır (uac[].yenidenBaslatma artar) ve
    # consent'in yeniden görünmesi 30 sn beklenir. İptal yeniden başlatmasından sonra istem TAZE ve varsayılan durumdadır: desen sırası BAŞA döner ve o istemdeki ilk deneme
    # deneme.yenidenBaslatmaSonrasi ile işaretlenir (S2'de sıra alt-e ile sürdü). M1 (D5b-2): SmartScreen izlenen adımda (SmartScreenDurumu verilmişse) bu beklemede SmartScreen koşulları da
    # izlenir: MOTW'lu adım yeniden başlayınca uyarı consent'ten ÖNCE gelir; uyarı görülürse SmartScreen-Isle ile işlenir, geçilirse consent 30 sn beklenir (gelmezse 'basarisiz'); sonra
    # yeniden başlatılan adımın istemi için ertelenmiş istem denetimi yapılır ve sıra BAŞTAN sürülür. Son denemede iptal olursa adım yeniden başlatılmaz: çağıran zaten yedek yolda Highest
    # görevle yeniden başlatır.
    # N: UAC sayacı (çağıran Uac-Ertelenmis-Etkinlestir ile AYNI n'yi paylaşmak için verir; 0 ise burada artırılır).
    # TazeIstem: bu istem, adımın bir yeniden başlatmasından (Adim-Bekle'deki consent-kalkti yeniden başlatması) sonra ilk görünen istemdir: ilk deneme yenidenBaslatmaSonrasi true yazılır.
    # Döner (iç): 'onaylandi' | 'basarisiz' (hiçbir desen tutmadı ya da consent yeniden görünmedi: çağıran HEMEN yedek yola geçer) | 'smartscreen-gecilemedi' (yeniden başlatmadan
    # sonra görünen SmartScreen uyarısı geçilemedi). Geçen süre çağıranda adımın zaman aşımına sayılmaz.
    param($Uac, [string]$Asama, [string]$Adim, [string]$Seviye, [string[]]$YedekSatirlari, $TamamKosulu, $SmartScreenDurumu = $null, [int]$N = 0, [bool]$TazeIstem = $false)
    if ($N -le 0) {
        $script:UacSayaci++
        $N = [int]$script:UacSayaci
    }
    $sifirinci = Kare-Listele $Uac['kareler'] ('uac-{0}-{1}-0' -f $Adim, $N)
    Uyu-Ms 3000
    $ucuncu = Kare-Listele $Uac['kareler'] ('uac-{0}-{1}-3sn' -f $Adim, $N)
    $ozet0 = Kare-Ozeti $sifirinci
    $ozet3 = Kare-Ozeti $ucuncu
    if (($null -ne $ozet0) -and ($null -ne $ozet3)) { $Uac['guvenliMasaustuFarkli'] = ($ozet0 -ne $ozet3) }

    # Desen adı -> tuş dizisi eşlemesi ve sıra AYRI yapılardır. Sanal tuş kodları: Sol ok 37, Enter 13, Tab 9, Shift 16, Alt 18, E 69.
    $desenSirasi = @('sol-enter', 'tab-enter', 'alt-e', 'shift-tab-enter')
    $desenTuslari = @{
        'sol-enter'       = @(@{ tus = 37 }, @{ tus = 13 })
        'shift-tab-enter' = @(@{ degistirici = 16; tus = 9 }, @{ tus = 13 })
        'alt-e'           = @(@{ degistirici = 18; tus = 69 })
        'tab-enter'       = @(@{ tus = 9 }, @{ tus = 13 })
    }
    $kalkti = @{ etiket = 'consent-kalkti'; tur = 'surec'; surec = 'consent'; var = $false }
    $gorunur = @{ etiket = 'consent'; tur = 'surec'; surec = 'consent' }
    $enFazlaDeneme = 8
    # sira: desen sırasındaki konum (consent kalkmayınca bir artar; iptal yeniden başlatmasından sonra BAŞA döner). toplam: bu işleyişteki deneme sayısı (en çok 8).
    $sira = 0
    $tazeIstem = $TazeIstem
    for ($toplam = 1; $toplam -le $enFazlaDeneme; $toplam++) {
        $desen = $desenSirasi[$sira % $desenSirasi.Count]
        # Etiket: desenin bu UAC öğesindeki ilk kullanımı <desen>, k. kullanımı <desen>-<k> (kare adları ve deneme.etiket koşu boyunca tekil; deneme.tur = k).
        $oncekiSayi = 0
        foreach ($onceki in $Uac['denemeler']) {
            if ([string]$onceki['desen'] -eq $desen) { $oncekiSayi++ }
        }
        $k = $oncekiSayi + 1
        $etiket = $desen
        if ($k -gt 1) { $etiket = $desen + '-' + [string]$k }
        $deneme = [ordered]@{ desen = $desen; etiket = $etiket; tur = $k; yenidenBaslatmaSonrasi = $tazeIstem; consentKalkti = $false; ilerledi = $false; iptal = $false; tuslarGitti = $false }
        $tazeIstem = $false
        [void]$Uac['denemeler'].Add($deneme)
        $Uac['denemeSayisi'] = [int]$Uac['denemeler'].Count
        $deneme['tuslarGitti'] = [bool](Uac-Tuslari-Gonder $Uac['kareler'] $Adim $N $etiket $desenTuslari[$desen])
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = @($kalkti); sureSn = 8 } 70
        if (-not ($cevap.Ok -and ([string](Al-Ozellik $cevap.Veri 'tetiklenen') -eq 'consent-kalkti'))) {
            $sira++
            continue
        }
        $deneme['consentKalkti'] = $true
        $Uac['yanitlandi'] = $true
        if (Ilerleme-Bekle $TamamKosulu) {
            $deneme['ilerledi'] = $true
            $Uac['onaylandi'] = $true
            $Uac['yontem'] = $desen
            return 'onaylandi'
        }
        $deneme['iptal'] = $true
        [void](Misafir-Komut 'gorev-sil' @{ ad = $Adim } 60)
        if (($toplam -ge $enFazlaDeneme) -or (@($YedekSatirlari).Count -eq 0)) { return 'basarisiz' }
        Adim-Baslat $Asama $Adim $YedekSatirlari $Seviye
        $Uac['yenidenBaslatma'] = [int]$Uac['yenidenBaslatma'] + 1
        # Yeniden görünme beklemesi (30 sn): consent; SmartScreen izlenen adımda (M1) SmartScreen koşulları da (MOTW'lu adımda uyarı consent'ten ÖNCE yeniden çıkar).
        $beklenenler = @($gorunur)
        if ($null -ne $SmartScreenDurumu) {
            foreach ($ssKosulu in (SmartScreen-Kosullari)) { $beklenenler += $ssKosulu }
        }
        $yeniden = Misafir-Komut 'olay-bekle' @{ kosullar = $beklenenler; sureSn = 30 } 90
        $yenidenTetik = ''
        if ($yeniden.Ok) { $yenidenTetik = [string](Al-Ozellik $yeniden.Veri 'tetiklenen') }
        if (($null -ne $SmartScreenDurumu) -and ($yenidenTetik -like 'smartscreen-*')) {
            $tespit = $null
            foreach ($aday in (SmartScreen-Kosullari)) {
                if ([string]$aday['etiket'] -eq $yenidenTetik) { $tespit = $aday; break }
            }
            $gecildi = SmartScreen-Isle $SmartScreenDurumu $tespit (Al-Ozellik $yeniden.Veri 'eslesen') $Asama $Adim $Seviye $YedekSatirlari
            if (-not $gecildi) { return 'smartscreen-gecilemedi' }
            # Uyarı geçildi: kurucu ilerler ve istem (consent) şimdi görünmelidir; görünmezse eskisi gibi 'basarisiz' (çağıran yedek yola geçer).
            $yeniden = Misafir-Komut 'olay-bekle' @{ kosullar = @($gorunur); sureSn = 30 } 90
            $yenidenTetik = ''
            if ($yeniden.Ok) { $yenidenTetik = [string](Al-Ozellik $yeniden.Veri 'tetiklenen') }
        }
        if ($yenidenTetik -ne 'consent') { return 'basarisiz' }
        # Yeniden başlatılan adımın istemi de ertelenebilir: desenlerden ÖNCE denetlenir (kare adlarına r<k>- eklenir); consent bu sırada kalkarsa 'basarisiz' sayılır.
        $ertelenmis = Uac-Ertelenmis-Etkinlestir $Uac $Adim $N ('r{0}-' -f [int]$Uac['yenidenBaslatma'])
        if ($ertelenmis -eq 'consent-kalkti') { return 'basarisiz' }
        # İptal yeniden başlatmasından sonra istem TAZE ve varsayılan durumdadır (S2'de eski sıra alt-e ile sürdü): sıra BAŞA döner ve sıradaki deneme yenidenBaslatmaSonrasi true yazılır.
        $sira = 0
        $tazeIstem = $true
    }
    return 'basarisiz'
}

function Ilerleme-Bekle {
    # Bir UAC isteminin kapanmasından sonra adımın İLERLEYİP ilerlemediğini (en çok 20 sn) bekler: tamam koşulu, kurucu süreci, kaldırıcı süreçleri. Uac-Isle (desen sonrası) ve Uac-Kalkti-Isle
    # (ertelenmiş istem kapanınca, D5b-3 T6) ORTAK kullanır. Bir PowerShell Direct hatası ilerlemeyi "yok" göstermesin diye çağrı bir kez yinelenir. Döner: ilerledi mi.
    param($TamamKosulu)
    $tamam = @{ etiket = 'tamam' }
    foreach ($anahtar in $TamamKosulu.Keys) { $tamam[$anahtar] = $TamamKosulu[$anahtar] }
    $ilerleme = @(
        $tamam,
        @{ etiket = 'kurucu'; tur = 'surec'; surec = 'IlkAdim-Kurulum*' },
        @{ etiket = 'kaldirici-gecici'; tur = 'surec'; surec = 'Un_A' },
        @{ etiket = 'kaldirici'; tur = 'surec'; surec = 'Uninstall IlkAdim' }
    )
    $olay = $null
    for ($yoklama = 1; $yoklama -le 2; $yoklama++) {
        $olay = Misafir-Komut 'olay-bekle' @{ kosullar = $ilerleme; sureSn = 20 } 80
        if ($olay.Ok) { break }
        Uyu-Ms 3000
    }
    $tetik = ''
    if ($olay.Ok) { $tetik = [string](Al-Ozellik $olay.Veri 'tetiklenen') }
    return (($tetik -ne '') -and ($tetik -ne 'zaman-asimi'))
}

function Uac-Kalkti-Isle {
    # D5b-3 (T6): ertelenmiş (interim) istem etkinleştirme denemeleri sırasında KAPANDI (Uac-Ertelenmis-Etkinlestir 'consent-kalkti' döndü; Adim-Bekle consent dalı). Eskiden döngü ilerleme ile
    # iptali ayırmadan sürüyor ve adım zaman aşımına dek bekliyordu. Şimdi Uac-Isle'nin iptal yolundaki gibi: kapanmadan sonra 20 sn içinde adım İLERLERSE (tamam koşulu, kurucu ya da kaldırıcı
    # süreci) onaylandı sayılır (uac[].onaylandi, yontem ertelenmis-kalkti, consentKalktiSonucu ilerledi). İlerlemezse iptal sayılır: görev silinir ve yedek satır varsa adım kendi seviyesiyle
    # yeniden başlatılır (uac[].yenidenBaslatma artar, consentKalktiSonucu yeniden-baslatildi) ve istemin yeniden görünmesi 30 sn beklenir (SmartScreen izlenen adımda SmartScreen koşulları da);
    # görünürse çağıran ana döngü onu işler (ertelenmiş denetim + Uac-Isle, desen sırası baştan). Hiçbir şey görünmezse ya da yedek satır yoksa consentKalktiSonucu yedek-yol olur ve çağıran
    # MEVCUT yedek yola geçer (Highest görev). YenidenBaslatmaIzni false ise (çağıranın sınırı: aynı adımda tekrar tekrar kapanan istemde sonsuz döngü olmasın) yeniden başlatma denenmez,
    # doğrudan yedek yol. Döner: 'ilerledi' | 'yeniden-baslatildi' | 'yedek-yol'. Geçen süre çağıranda adımın zaman aşımına sayılmaz.
    param($Uac, [string]$Asama, [string]$Adim, [string]$Seviye, [string[]]$YedekSatirlari, $TamamKosulu, $SmartScreenDurumu = $null, [bool]$YenidenBaslatmaIzni = $true)
    $Uac['yanitlandi'] = $true
    if (Ilerleme-Bekle $TamamKosulu) {
        $Uac['onaylandi'] = $true
        $Uac['yontem'] = 'ertelenmis-kalkti'
        $Uac['consentKalktiSonucu'] = 'ilerledi'
        return 'ilerledi'
    }
    [void](Misafir-Komut 'gorev-sil' @{ ad = $Adim } 60)
    if ($YenidenBaslatmaIzni -and (@($YedekSatirlari).Count -gt 0)) {
        Adim-Baslat $Asama $Adim $YedekSatirlari $Seviye
        $Uac['yenidenBaslatma'] = [int]$Uac['yenidenBaslatma'] + 1
        $Uac['consentKalktiSonucu'] = 'yeniden-baslatildi'
        $beklenenler = @(@{ etiket = 'consent'; tur = 'surec'; surec = 'consent' })
        if ($null -ne $SmartScreenDurumu) {
            foreach ($ssKosulu in (SmartScreen-Kosullari)) { $beklenenler += $ssKosulu }
        }
        $gorunur = Misafir-Komut 'olay-bekle' @{ kosullar = $beklenenler; sureSn = 30 } 90
        $gorunurTetik = ''
        if ($gorunur.Ok) { $gorunurTetik = [string](Al-Ozellik $gorunur.Veri 'tetiklenen') }
        if (($gorunurTetik -ne '') -and ($gorunurTetik -ne 'zaman-asimi')) { return 'yeniden-baslatildi' }
    }
    $Uac['consentKalktiSonucu'] = 'yedek-yol'
    return 'yedek-yol'
}

function SmartScreen-Kosullari {
    # SmartScreen tespit koşulları (TEK tanım: Adim-Bekle her turda, Uac-Isle yeniden görünme beklemesinde kullanır). Birincil tespit: başlığı "Window Dialog" olan pencere
    # (süreç sınırlaması YOK; S2 ilk koşusunda uyarı çağıran sürecin böyle bir penceresiydi). smartscreen sürecine ait pencere ve başlığında SmartScreen geçen pencere ikincil
    # eşleşmedir; smartscreen.exe süreci HER ZAMAN çalışır, bu yüzden süreç varlığı sinyal sayılmaz. Türkçe metin ölçüt yapılmaz.
    return @(
        @{ etiket = 'smartscreen-wd'; tur = 'pencere'; baslik = 'Window Dialog' },
        @{ etiket = 'smartscreen-surec'; tur = 'pencere'; surec = 'smartscreen' },
        @{ etiket = 'smartscreen-baslik'; tur = 'pencere'; baslik = 'SmartScreen' }
    )
}

function SmartScreen-Isle {
    # SmartScreen uyarısı görüldü. Windows 11 26H2'de uyarı smartscreen.exe penceresi DEĞİL, çağıran sürecin (cmd) "Window Dialog" başlıklı Static sınıflı
    # penceresidir (S2 ilk koşusunda ölçüldü); smartscreen.exe süreci her zaman çalışır. Kosul tespiti tetikleyen koşuldur (Adim-Bekle), Eslesen gözcüdeki
    # pencere { surec, baslik, sinif } (ya da $null; smartScreen.pencere'ye yazılır). Kare smartscreen-0, sonra desenler en çok 2 tur (8 deneme):
    # tab-tab-enter-tab-enter, tab-enter-tab-enter, enter-tab-enter, tab-tab-enter-tab-tab-enter (D5b-3, T5: S2 ilk koşusunda sıradaki ilk iki desen tutmadı, tab-tab-enter-tab-enter geçti ve
    # ~25 sn boşa gitti; kazanan desen ilk sıraya alındı); her desenden sonra 3 sn bekleyip kare smartscreen-<desen> (ikinci turda -2) alınır. Başarı: pencere kalktı VE 15 sn içinde kurucu ya da consent süreci göründü (ya da kurulum bitti). Pencere kalktı ama ilerleme yoksa
    # iptal sayılır: adım aynı seviyeyle yeniden başlatılır ve pencerenin yeniden görünmesi 30 sn beklenir (son denemede yeniden başlatılmaz: çağıranın yedek
    # yolu zaten adımı yeniden başlatır). Döner: geçildi mi. Desenler ÖLÇÜM içindir; hangisinin tuttuğu README'ye ölçülünce girer.
    # M1 (D5b-2): MOTW'lu adım UAC iptali ya da yedek yol yüzünden AYNI kurucuyla yeniden başlayınca uyarı yeniden çıkar ve bu işlev yeniden çağrılır (Adim-Bekle ana döngüsü ya da
    # Uac-Isle yeniden görünme beklemesi). Yeniden girişte (goruldu zaten true) yenidenGorulme artar, gecildi ve yontem sıfırlanır (sonuç SON karşılaşmanınkidir), denemeler BİRİKİR
    # ve kare adları tekil kalır: smartscreen-y<k>-0 ve smartscreen-y<k>-<desen>[-2] (k = yenidenGorulme; ilk geçişin smartscreen-0 karesi ezilmez). Bu işlevin KENDİ iptal
    # yeniden başlatması yeniden giriş sayılmaz (aynı çağrıda sürer). Seviye: adımın o andaki seviyesi (yedek yoldan sonra Highest; kendi iptal yeniden başlatması kurucuyu
    # Limited ile yeniden UAC'ye sokmasın).
    param($Durum, $Kosul, $Eslesen, [string]$Asama, [string]$Adim, [string]$Seviye, [string[]]$YedekSatirlari)
    $kareOnek = 'smartscreen-'
    if ($true -eq $Durum['goruldu']) {
        $Durum['yenidenGorulme'] = [int]$Durum['yenidenGorulme'] + 1
        $Durum['gecildi'] = $false
        $Durum['yontem'] = $null
        $kareOnek = 'smartscreen-y' + [string]$Durum['yenidenGorulme'] + '-'
    }
    $Durum['goruldu'] = $true
    if ($null -ne $Eslesen) {
        $Durum['pencere'] = [ordered]@{ surec = [string](Al-Ozellik $Eslesen 'surec'); baslik = [string](Al-Ozellik $Eslesen 'baslik'); sinif = [string](Al-Ozellik $Eslesen 'sinif') }
    }
    [void](Kare-Listele $Durum['kareler'] ($kareOnek + '0'))
    $desenler = @(
        @{ ad = 'tab-tab-enter-tab-enter'; adimlar = @(9, 9, 13, 'bekle', 9, 13) },
        @{ ad = 'tab-enter-tab-enter'; adimlar = @(9, 13, 'bekle', 9, 13) },
        @{ ad = 'enter-tab-enter'; adimlar = @(13, 'bekle', 9, 13) },
        @{ ad = 'tab-tab-enter-tab-tab-enter'; adimlar = @(9, 9, 13, 'bekle', 9, 9, 13) }
    )
    # Kalktı ve yeniden göründü koşulları tespit koşulunun var = false ve var sürümleridir (birincil tespit: başlığı Window Dialog olan pencere).
    $kalkti = @{ etiket = 'smartscreen-kalkti'; tur = 'pencere'; baslik = 'Window Dialog'; var = $false }
    $yeniden = @{ etiket = 'smartscreen-yeniden'; tur = 'pencere'; baslik = 'Window Dialog' }
    if (($null -ne $Kosul) -and ([string]$Kosul['etiket'] -ne 'smartscreen-wd')) {
        $kalkti = @{ etiket = 'smartscreen-kalkti'; tur = 'pencere'; var = $false }
        $yeniden = @{ etiket = 'smartscreen-yeniden'; tur = 'pencere' }
        foreach ($anahtar in @('surec', 'baslik')) {
            if ($Kosul.ContainsKey($anahtar)) {
                $kalkti[$anahtar] = $Kosul[$anahtar]
                $yeniden[$anahtar] = $Kosul[$anahtar]
            }
        }
    }
    $devam = @(
        @{ etiket = 'kurucu'; tur = 'surec'; surec = 'IlkAdim-Kurulum*' },
        @{ etiket = 'consent'; tur = 'surec'; surec = 'consent' },
        @{ etiket = 'tamam'; tur = 'kurulum-tamam' }
    )
    $sonTur = 2
    for ($tur = 1; $tur -le $sonTur; $tur++) {
        for ($sira = 0; $sira -lt $desenler.Count; $sira++) {
            $desen = $desenler[$sira]
            $etiket = [string]$desen['ad']
            if ($tur -eq 2) { $etiket = $etiket + '-2' }
            foreach ($tusAdimi in $desen['adimlar']) {
                if ($tusAdimi -is [string]) {
                    Uyu-Ms 3000
                } else {
                    [void](Tus-Bas -TusKodu ([int]$tusAdimi))
                    Uyu-Ms 400
                }
            }
            Uyu-Ms 3000
            [void](Kare-Listele $Durum['kareler'] ($kareOnek + $etiket))
            $pencere = Misafir-Komut 'olay-bekle' @{ kosullar = @($kalkti); sureSn = 5 } 60
            $pencereKalkti = ($pencere.Ok -and ([string](Al-Ozellik $pencere.Veri 'tetiklenen') -eq 'smartscreen-kalkti'))
            $kurucuGoruldu = $false
            if ($pencereKalkti) {
                $kurucu = Misafir-Komut 'olay-bekle' @{ kosullar = $devam; sureSn = 15 } 75
                $kurucuGoruldu = ($kurucu.Ok -and ([string](Al-Ozellik $kurucu.Veri 'tetiklenen') -ne 'zaman-asimi'))
            }
            $deneme = [ordered]@{ desen = [string]$desen['ad']; tur = $tur; pencereKalkti = $pencereKalkti; kurucuGoruldu = $kurucuGoruldu; iptal = $false }
            [void]$Durum['denemeler'].Add($deneme)
            if ($pencereKalkti -and $kurucuGoruldu) {
                $Durum['gecildi'] = $true
                $Durum['yontem'] = 'tus-' + [string]$desen['ad']
                return $true
            }
            if ($pencereKalkti) {
                $deneme['iptal'] = $true
                [void](Misafir-Komut 'gorev-sil' @{ ad = $Adim } 60)
                $sonDeneme = (($tur -eq $sonTur) -and ($sira -eq ($desenler.Count - 1)))
                if ($sonDeneme -or (@($YedekSatirlari).Count -eq 0)) { return $false }
                Adim-Baslat $Asama $Adim $YedekSatirlari $Seviye
                $gorundu = Misafir-Komut 'olay-bekle' @{ kosullar = @($yeniden); sureSn = 30 } 90
                if (-not ($gorundu.Ok -and ([string](Al-Ozellik $gorundu.Veri 'tetiklenen') -eq 'smartscreen-yeniden'))) { return $false }
            }
        }
    }
    return $false
}

function Adim-Bekle {
    # Başlatılmış adımı tamamlanana dek izler (en çok ZamanAsimiSn). Her turda misafirde bir olay-bekle çağrısı yapar (en çok 15 sn; süre bir sonraki 30 sn'lik
    # dönemsel kare sınırını aşmaz): tamam koşulu, ek koşullar, consent (UAC) ve isteğe bağlı SmartScreen penceresi. Her dönüşten sonra zamanı gelmiş dönemsel
    # kare alınır (<adım>-bekleme-<k>). UAC: consent görülünce önce ertelenmiş istem denetimi (Uac-Ertelenmis-Etkinlestir, D5b-2: Alt+Tab etkinleştirmesi; etkinleştirme
    # sırasında consent kalkarsa desen denenmez: D5b-3 T6, Uac-Kalkti-Isle 20 sn ilerleme denetimi yapar [ilerledi: onaylandı ve döngü sürer; ilerlemedi: görev yeniden başlatılır ve
    # istem yeniden görününce ana döngü işler, görünmezse yedek yol; aynı adımda en çok 3 böyle yeniden başlatma]), sonra Uac-Isle (desenler, iptal tespiti); hiçbir desen tutmazsa HEMEN YEDEK YOL: consent ve kurucu
    # süreçleri durdurulur ve adım Highest düzeyli görevle (istemsiz yükseltme) yeniden başlatılır (uac[].yontem = gorev-highest, otomasyon = false, onaylandi = false); senaryo
    # sürer. SmartScreen: SmartScreen-Isle. M1 (D5b-2): SmartScreen izlenen adımda (SmartScreenDurumu verilmişse) UAC iptal yeniden başlatmasından (Uac-Isle yenidenBaslatma
    # artınca) ve yedek yoldan sonra izleme yeniden açılır (smartScreenBitti false): yeniden başlatılan MOTW'lu kurucu uyarıyı yeniden gösterebilir; yedek yoldan sonraki
    # SmartScreen işlemleri Highest seviyesiyle yapılır (SmartScreen-Isle'nin kendi iptal yeniden başlatması kurucuyu Limited ile yeniden UAC'ye sokmasın). Uac-Isle ve
    # SmartScreen-Isle içinde geçen süre (ertelenmiş istem denetimi dahil) adımın zaman aşımına SAYILMAZ: dönüşte bitiş o kadar ileri alınır.
    # Döner: Durum (tamam | zaman-asimi | smartscreen-gecilemedi | ek), Etiket, Yol (gorev-limited | gorev-highest), Uac, SmartScreen.
    param(
        [string]$Asama,
        [string]$Adim,
        [string]$Seviye,
        [bool]$UacBeklenir,
        $TamamKosulu,
        [int]$ZamanAsimiSn,
        [string[]]$YedekSatirlari = @(),
        $SmartScreenDurumu = $null,
        $EkKosullar = @()
    )
    $t0 = Simdi-Ms
    $bitis = $t0 + ($ZamanAsimiSn * 1000)
    $yol = 'gorev-limited'
    if ($Seviye -eq 'Highest') { $yol = 'gorev-highest' }
    $uac = [ordered]@{
        adim = $Adim; beklenen = $UacBeklenir; goruldu = $false; ilkGorulmeMs = $null; yanitlandi = $false; onaylandi = $false
        denemeSayisi = 0; denemeler = (New-Object System.Collections.Generic.List[object]); yontem = 'yok'; otomasyon = $true
        guvenliMasaustuFarkli = $null; kareler = (New-Object System.Collections.Generic.List[string])
        # D5b-2: ertelenmiş istem (null: denetim yapılmadı), pencere { baslik, sinif }, etkinleştirme { denemeler, yontem, sureMs } ve UAC iptali sonrası yeniden başlatma sayısı.
        ertelenmis = $null; ertelenmisPencere = $null; etkinlestirme = $null; yenidenBaslatma = 0
        # D5b-3 (T6): ertelenmiş istem etkinleştirme sırasında kapandığında ilerleme/iptal sonucu: ilerledi | yeniden-baslatildi | yedek-yol (null: bu durum hiç olmadı; SON sonuç).
        consentKalktiSonucu = $null
    }
    $uacListede = $false
    if ($UacBeklenir) { [void]$script:Olcum['uac'].Add($uac); $uacListede = $true }
    $yedekte = $false
    $smartScreenBitti = ($null -eq $SmartScreenDurumu)
    $ssSeviye = $Seviye
    # tazeIstem: sıradaki istem, adımın consent-kalkti yeniden başlatmasından (T6) sonraki ilk istemdir (Uac-Isle'ye geçirilir). kalktiYeniden: aynı adımda böyle yeniden başlatma sayısı (en çok 3).
    $tazeIstem = $false
    $kalktiYeniden = 0
    $sonuc = [pscustomobject]@{ Durum = 'zaman-asimi'; Etiket = ''; Yol = $yol; Uac = $uac; SmartScreen = $SmartScreenDurumu }
    $kareDurumu = Bekleme-Baslat ($Adim + '-bekleme-')

    while ((Simdi-Ms) -lt $bitis) {
        $kalanSn = [int][Math]::Ceiling(($bitis - (Simdi-Ms)) / 1000.0)
        $bekle = Bekleme-Suresi $kareDurumu ([Math]::Min(15, [Math]::Max(1, $kalanSn)))
        $tamam = @{ etiket = 'tamam' }
        foreach ($anahtar in $TamamKosulu.Keys) { $tamam[$anahtar] = $TamamKosulu[$anahtar] }
        $kosullar = @($tamam)
        foreach ($ek in @($EkKosullar)) { $kosullar += $ek }
        $kosullar += @{ etiket = 'consent'; tur = 'surec'; surec = 'consent' }
        if (-not $smartScreenBitti) {
            # SmartScreen tespit koşulları (birincil: başlığı "Window Dialog" olan pencere) tek tanımdan gelir: SmartScreen-Kosullari.
            foreach ($ssKosulu in (SmartScreen-Kosullari)) { $kosullar += $ssKosulu }
        }
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = $kosullar; sureSn = $bekle } ($bekle + 60)
        Bekleme-Kare-Al $kareDurumu
        if (-not $cevap.Ok) {
            Uyu-Ms 3000
            continue
        }
        $tetik = [string](Al-Ozellik $cevap.Veri 'tetiklenen')
        if ($tetik -eq 'tamam') {
            $sonuc.Durum = 'tamam'
            $sonuc.Yol = $yol
            return $sonuc
        }
        if ($tetik -eq 'consent') {
            if (-not $uacListede) { [void]$script:Olcum['uac'].Add($uac); $uacListede = $true }
            if (-not $uac['goruldu']) {
                $uac['goruldu'] = $true
                $uac['ilkGorulmeMs'] = [long]((Simdi-Ms) - $t0)
            }
            if ($yedekte) {
                Uyu-Ms 3000
                continue
            }
            # Ertelenmiş istem denetimi (D5b-2) desenlerden ÖNCE; denetim ve Uac-Isle AYNI n'yi paylaşır (kare adları tekil). $isleBasi denetimden ÖNCE alınır: denetim süresi de
            # adımın zaman aşımına sayılmaz.
            $isleBasi = Simdi-Ms
            $script:UacSayaci++
            $uacN = [int]$script:UacSayaci
            $ertelenmisSonucu = Uac-Ertelenmis-Etkinlestir $uac $Adim $uacN ''
            $oncekiYeniden = [int]$uac['yenidenBaslatma']
            $uacSonucu = ''
            if ($ertelenmisSonucu -eq 'consent-kalkti') {
                # D5b-3 (T6): ertelenmiş istem etkinleştirme denemeleri sırasında kapandı (consent süreci kalktı): desen denenmez, ama artık ilerleme ile iptal AYRILIR (Uac-Kalkti-Isle: 20 sn
                # ilerleme beklenir; ilerledi: onaylandı ve döngü sürer, tamam koşulu ana döngüde yakalanır; ilerlemedi: görev yeniden başlatılır ve istem yeniden görününce ana döngü onu işler;
                # hiçbir şey görünmezse yedek yol). Aynı adımda 3 yeniden başlatmadan sonra yeniden başlatma denenmez, doğrudan yedek yol (sonsuz döngü önlemi).
                $kalktiSonucu = Uac-Kalkti-Isle $uac $Asama $Adim $Seviye $YedekSatirlari $TamamKosulu $SmartScreenDurumu ($kalktiYeniden -lt 3)
                $bitis += ((Simdi-Ms) - $isleBasi)
                if ($kalktiSonucu -eq 'yeniden-baslatildi') {
                    $kalktiYeniden++
                    $tazeIstem = $true
                    # M1 ile aynı biçimde: yeniden başlatılan MOTW'lu kurucu uyarıyı yeniden gösterebilir; ana döngü SmartScreen koşullarını yeniden izler.
                    if ($null -ne $SmartScreenDurumu) { $smartScreenBitti = $false }
                }
                if ($kalktiSonucu -ne 'yedek-yol') { continue }
                $uacSonucu = 'basarisiz'
            } else {
                $uacSonucu = Uac-Isle $uac $Asama $Adim $Seviye $YedekSatirlari $TamamKosulu $SmartScreenDurumu $uacN $tazeIstem
                $tazeIstem = $false
                $bitis += ((Simdi-Ms) - $isleBasi)
                if (($null -ne $SmartScreenDurumu) -and ([int]$uac['yenidenBaslatma'] -gt $oncekiYeniden)) {
                    # M1: UAC iptali adımı aynı MOTW'lu kurucuyla yeniden başlattı; geç gelen uyarı ana döngüde yakalanır.
                    $smartScreenBitti = $false
                }
            }
            if ($uacSonucu -eq 'smartscreen-gecilemedi') {
                Not-Ekle ('UAC iptali sonrasi yeniden baslayan adimda (' + $Adim + ') SmartScreen uyarisi tus desenleriyle gecilemedi.')
                $sonuc.Durum = 'smartscreen-gecilemedi'
                return $sonuc
            }
            if ($uacSonucu -ne 'onaylandi') {
                $uac['yontem'] = 'gorev-highest'
                $uac['otomasyon'] = $false
                $uac['onaylandi'] = $false
                Not-Ekle ('UAC istemi tus desenleriyle onaylanamadi (' + $Adim + '): yedek yol, ayni adim Highest gorevle yeniden baslatildi.')
                [void](Misafir-Komut 'surec-durdur' @{ adlar = @('consent', 'IlkAdim-Kurulum*', 'Uninstall IlkAdim', 'Un_A', 'elevate') } 60)
                [void](Misafir-Komut 'gorev-sil' @{ ad = $Adim } 60)
                $satirlar = $YedekSatirlari
                if (@($satirlar).Count -eq 0) { $satirlar = @() }
                if (@($satirlar).Count -gt 0) {
                    Adim-Baslat $Asama $Adim $satirlar 'Highest'
                    $yedekte = $true
                    $yol = 'gorev-highest'
                    if ($null -ne $SmartScreenDurumu) {
                        # M1: yedek yol AYNI MOTW'lu kurucuyu Highest görevle başlatır; uyarı yeniden çıkabilir. İzleme yeniden açılır ve bundan sonraki SmartScreen işlemleri
                        # Highest seviyesiyle yapılır (kendi iptal yeniden başlatması kurucuyu Limited ile yeniden UAC'ye sokmasın).
                        $smartScreenBitti = $false
                        $ssSeviye = 'Highest'
                    }
                } else {
                    Not-Ekle ('Yedek satirlari verilmedi (' + $Adim + '); adim yeniden baslatilmadi.')
                }
            }
            continue
        }
        if ((-not $smartScreenBitti) -and ($tetik -like 'smartscreen-*')) {
            $tespitKosulu = $null
            foreach ($aday in $kosullar) {
                if ([string]$aday['etiket'] -eq $tetik) { $tespitKosulu = $aday; break }
            }
            $isleBasi = Simdi-Ms
            $gecildi = SmartScreen-Isle $SmartScreenDurumu $tespitKosulu (Al-Ozellik $cevap.Veri 'eslesen') $Asama $Adim $ssSeviye $YedekSatirlari
            $bitis += ((Simdi-Ms) - $isleBasi)
            $smartScreenBitti = $true
            if (-not $gecildi) {
                $sonuc.Durum = 'smartscreen-gecilemedi'
                return $sonuc
            }
            continue
        }
        if (($tetik -ne 'zaman-asimi') -and ($tetik -ne '')) {
            $sonuc.Durum = 'ek'
            $sonuc.Etiket = $tetik
            return $sonuc
        }
    }
    return $sonuc
}

# =====================================================================================
# Senaryo adımları
# =====================================================================================
function Kurulum-Sonucu-Doldur {
    # Kurulumdan sonra misafirden kurulum durumunu okur; ExeYolu, KurulumKlasoru ve KayitAnahtari betik durumuna yazılır. Döner: kurulum bloğu (sözlük).
    param($Blok)
    $durum = Misafir-Komut 'kurulum-durumu' $null 180
    if (-not $durum.Ok) {
        $Blok['hata'] = ('kurulum-durumu ' + $durum.Hata).Trim()
        return $false
    }
    $veri = $durum.Veri
    $Blok['hedefKlasor'] = Al-Ozellik $veri 'kurulumKlasoru'
    $Blok['bayt'] = Al-Ozellik $veri 'klasorBayt'
    $Blok['dosyaSayisi'] = Al-Ozellik $veri 'dosyaSayisi'
    $Blok['kayitAnahtari'] = Al-Ozellik $veri 'kayitAnahtari'
    $Blok['kovan'] = Al-Ozellik $veri 'kovan'
    $Blok['surum'] = [ordered]@{ kayit = Al-Ozellik $veri 'kayitSurumu'; exe = Al-Ozellik $veri 'exeSurumu' }
    $Blok['kisayollar'] = @(Al-Ozellik $veri 'kisayollar')
    $Blok['kaldiriciVar'] = Al-Ozellik $veri 'kaldiriciVar'
    $tamam = ([bool](Al-Ozellik $veri 'kayitVar')) -and ([bool](Al-Ozellik $veri 'exeVar'))
    if ($tamam) {
        $script:ExeYolu = [string](Al-Ozellik $veri 'exeYolu')
        $script:KurulumKlasoru = [string](Al-Ozellik $veri 'kurulumKlasoru')
        $script:KayitAnahtari = [string](Al-Ozellik $veri 'kayitAnahtari')
    }
    return $tamam
}

function SmartScreen-Durumu-Yeni {
    # smartScreen ölçüm bloğunun ilk hâli (S2 ve S5; üst düzey smartScreen alanına yazılır): goruldu, pencere (gözcüden { surec, baslik, sinif }), gecildi, yontem,
    # yenidenGorulme (M1, D5b-2: uyarının İLK işlenişten sonra yeniden işlenme sayısı; 0'dan başlar), denemeler [{ desen, tur, pencereKalkti, kurucuGoruldu, iptal }] (yeniden
    # işlenişlerde BİRİKİR; gecildi ve yontem son karşılaşmanınkidir), yedekYol ve kareler.
    return [ordered]@{
        goruldu = $false; pencere = $null; gecildi = $false; yontem = $null; yenidenGorulme = 0
        denemeler = (New-Object System.Collections.Generic.List[object]); yedekYol = $null; kareler = (New-Object System.Collections.Generic.List[string])
    }
}

function Kurulum-Adimi {
    # Kurucuyu etkileşimli oturumda (zamanlanmış görev, tek tık: /S YOK) çalıştırır. MOTW'lu kurucuda SmartScreen izlenir ve geçilemezse işaretsiz kopyayla
    # Highest görevden kurulur. M1 (D5b-2): UAC iptali ya da yedek yol adımı aynı MOTW'lu kurucuyla yeniden başlatırsa SmartScreen izlemesi yeniden açılır (Adim-Bekle);
    # yeniden başlatmadan sonra uyarı geçilemezse de aynı işaretsiz kopya yolu işler. Zaman aşımında D5B|kurulum|zaman-asimi fırlatır. Döner: kurulum tamam mı.
    $blok = [ordered]@{ baslatMs = $null; sureMs = $null; yol = $null; hedefKlasor = $null; bayt = $null; dosyaSayisi = $null; kayitAnahtari = $null; kovan = $null; surum = $null; kisayollar = @(); kaldiriciVar = $null; hata = '' }
    $script:Olcum['kurulum'] = $blok
    $t0 = Simdi-Ms
    $satirlar = @('@echo off', ('start "" /wait "' + $script:GuestKurucu + '"'))
    $ss = $null
    if ($script:Ayar.Motw) {
        $ss = SmartScreen-Durumu-Yeni
        $script:Olcum['smartScreen'] = $ss
    }
    Adim-Baslat 'kurulum' 'kurulum' $satirlar 'Limited'
    $blok['baslatMs'] = [long]((Simdi-Ms) - $t0)
    $yedek = @('@echo off', ('start "" /wait "' + $script:GuestKurucu + '"'))
    $sonuc = Adim-Bekle -Asama 'kurulum' -Adim 'kurulum' -Seviye 'Limited' -UacBeklenir $script:Ayar.Uac -TamamKosulu @{ tur = 'kurulum-tamam' } -ZamanAsimiSn 300 -YedekSatirlari $yedek -SmartScreenDurumu $ss
    $blok['yol'] = $sonuc.Yol
    if ($sonuc.Durum -eq 'smartscreen-gecilemedi') {
        Not-Ekle 'SmartScreen tus desenleriyle gecilemedi: smartscreen sureci durduruldu, kurucu Unblock-File ile isaretsiz kopyadan Highest gorevle kuruluyor.'
        [void](Misafir-Komut 'surec-durdur' @{ adlar = @('smartscreen', 'IlkAdim-Kurulum*') } 60)
        [void](Misafir-Komut 'gorev-sil' @{ ad = 'kurulum' } 60)
        $kopya = Misafir-Komut 'motw-kaldir' @{ kaynak = $script:GuestKurucu; hedef = $script:GuestKurucuIsaretsiz } 120
        if (-not ($kopya.Ok -and [bool](Al-Ozellik $kopya.Veri 'hazir'))) {
            $blok['hata'] = 'isaretsiz-kopya-hazirlanamadi ' + $kopya.Hata + ' ' + [string](Al-Ozellik $kopya.Veri 'hata')
            Hata-Firlat 'kurulum' 'isaretsiz-kopya-hazirlanamadi'
        }
        $ss['yedekYol'] = 'isaretsiz-kopya-gorev-highest'
        $satirlar2 = @('@echo off', ('start "" /wait "' + $script:GuestKurucuIsaretsiz + '"'))
        Adim-Baslat 'kurulum' 'kurulum' $satirlar2 'Highest'
        $sonuc = Adim-Bekle -Asama 'kurulum' -Adim 'kurulum' -Seviye 'Highest' -UacBeklenir $false -TamamKosulu @{ tur = 'kurulum-tamam' } -ZamanAsimiSn 300
        $blok['yol'] = 'gorev-highest'
    }
    $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
    if ($sonuc.Durum -ne 'tamam') {
        $blok['hata'] = 'zaman-asimi'
        Olcum-Kaydet
        Hata-Firlat 'kurulum' 'zaman-asimi'
    }
    $tamam = Kurulum-Sonucu-Doldur $blok
    $script:BKurulum = $tamam
    [void](Kare-Al 'kurulum-sonrasi')
    Olcum-Kaydet
    if (-not $tamam) {
        # Kurulum tamam koşulu sağlandı ama kayıt ya da exe okunamadı: sonraki adımlar exe yolu olmadan anlamsız kalır.
        if ([string]$blok['hata'] -eq '') { $blok['hata'] = 'kurulum-durumu-eksik' }
        Olcum-Kaydet
        Hata-Firlat 'kurulum' 'kurulum-durumu-eksik'
    }
    return $tamam
}

function Uygulama-Kos {
    # Uygulamayı ölçüm kipinde (ILKADIM_OLCUM=1) bir kez çalıştırır; JSON dosyası var ve IlkAdim süreci yok olana dek bekler. Zaman aşımında
    # Tolerans false ise D5B|<aşama>|json-gelmedi-zaman-asimi fırlatır; true ise süreçler durdurulur ve sonuç hata alanıyla döner.
    # Döner: sonuç bloğu (sözlük). JSON misafirden KopyaDizini altına <JsonAdi> olarak da alınır. D5b-3 (T2b): başlatmadan ÖNCE kalan bir IlkAdim örneği varsa kapatılır (oncekiKapatildi).
    param([string]$Asama, [string]$Adim, [string]$JsonAdi, [int]$ZamanAsimiMs, [int]$BekleSn, [bool]$Tolerans = $false)
    $blok = [ordered]@{ bitti = $false; sureMs = $null; yol = $null; panel = $null; kapanisDuzgun = $null; paylasilanKopya = $null; olcum = $null; dis = $null; kopya = $null; oncekiKapatildi = $null; hata = '' }
    # D5b-3 (T2b): uygulama TEK örnek kilidiyle çalışır; önceki bir örnek (ör. güncelleme sonrası kendiliğinden açılan, Guncelleme-Adimi bulamadıysa) açıksa ölçüm kipi örneği hemen kapanır ve JSON
    # gelmez (S1: sonrası json-gelmedi-zaman-asimi). Başlatmadan önce 1 sn'lik süreç denetimi: IlkAdim varsa uygulama-kapat (zaman aşımı 120 sn) ve postgres, postgrest, initdb durdurulur; yanıt
    # oncekiKapatildi alanına yazılır (yoksa null). Bu süre sureMs'e SAYILMAZ (t0 sonra alınır).
    $calisiyor = Misafir-Komut 'olay-bekle' @{ kosullar = @(@{ etiket = 'calisiyor'; tur = 'surec'; surec = 'IlkAdim' }); sureSn = 1 } 61
    if ($calisiyor.Ok -and ([string](Al-Ozellik $calisiyor.Veri 'tetiklenen') -eq 'calisiyor')) {
        $kapat = Misafir-Komut 'uygulama-kapat' @{ adlar = @('IlkAdim'); bekleSn = 30 } 120
        $durdurulacaklar = @('postgres', 'postgrest', 'initdb')
        if ($kapat.Ok) {
            $blok['oncekiKapatildi'] = $kapat.Veri
        } else {
            $durdurulacaklar = @('IlkAdim', 'postgres', 'postgrest', 'initdb')
            Not-Ekle ('uygulama-kapat (' + $Adim + ' oncesi) cagrisi basarisiz: ' + $kapat.Hata + '; sureclar dogrudan durduruldu.')
        }
        [void](Misafir-Komut 'surec-durdur' @{ adlar = $durdurulacaklar } 60)
        Not-Ekle ('Onceki uygulama ornegi ' + $Adim + ' calistirmasindan once kapatildi (tek ornek kilidi).')
    }
    $t0 = Simdi-Ms
    $seviye = 'Limited'
    if ($script:Ayar.UygulamaYukseltilmis) { $seviye = 'Highest' }
    $json = $script:GKok + '\olcum\' + $JsonAdi
    $satirlar = Uygulama-Cmd-Satirlari $script:ExeYolu $json $ZamanAsimiMs $true
    Adim-Baslat $Asama $Adim $satirlar $seviye
    $sonuc = Adim-Bekle -Asama $Asama -Adim $Adim -Seviye $seviye -UacBeklenir $false -TamamKosulu @{ tur = 'uygulama-bitti'; dosya = $json } -ZamanAsimiSn $BekleSn
    $blok['yol'] = $sonuc.Yol
    $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
    if ($sonuc.Durum -ne 'tamam') {
        $blok['hata'] = 'json-gelmedi-zaman-asimi'
        if (-not $Tolerans) {
            $script:Olcum[$script:AsamaAnahtari[$Asama]] = $blok
            Olcum-Kaydet
            Hata-Firlat $Asama 'json-gelmedi-zaman-asimi'
        }
        [void](Misafir-Komut 'surec-durdur' @{ adlar = @('IlkAdim', 'postgres', 'postgrest', 'initdb') } 60)
    }
    $dosya = Misafir-Dosya-Al $json $JsonAdi
    if ($dosya.Var) {
        $blok['bitti'] = ($sonuc.Durum -eq 'tamam')
        $blok['kopya'] = $dosya.Yol
        try {
            $icerik = $dosya.Metin | ConvertFrom-Json
            $blok['olcum'] = $icerik
            $kosu = Al-Ozellik $icerik 'ilkCalistirma'
            if ($null -eq $kosu) { $kosu = Al-Ozellik $icerik 'ikinciCalistirma' }
            $blok['panel'] = Al-Ozellik $kosu 'panel'
            $blok['paylasilanKopya'] = Al-Ozellik $kosu 'paylasilanKopya'
            $kapanis = Al-Ozellik $kosu 'kapanis'
            $blok['kapanisDuzgun'] = Al-Ozellik $kapanis 'duzgun'
        } catch {
            $blok['hata'] = ('json-cozulemedi ' + (Hata-Metni $_)).Trim()
        }
    } elseif ($blok['hata'] -eq '') {
        $blok['hata'] = 'json-okunamadi'
    }
    $dis = Misafir-Komut 'dis-olcum' $null 120
    if ($dis.Ok) { $blok['dis'] = $dis.Veri }
    [void](Kare-Al ($Adim + '-sonrasi'))
    return $blok
}

function Acilis-Bayragi {
    # acilis bayrağı: çalıştırılan her koşuda panel true ise 1, biri false ise 0; hiçbiri çalıştırılmadıysa $null.
    $bloklar = @($script:Olcum['ilkCalistirma'], $script:Olcum['ikinciCalistirma']) | Where-Object { $null -ne $_ }
    $bloklar = @($bloklar)
    if ($bloklar.Count -eq 0) { return $null }
    foreach ($blok in $bloklar) {
        if ($true -ne $blok['panel']) { return $false }
    }
    return $true
}

function Yeniden-Acilis-Olc {
    # T2 (D5b-3): güncelleme kurulumu bittikten sonra uygulamanın KENDİLİĞİNDEN yeniden açılmasını ölçer ve açıldıysa nazikçe kapatır. electron-updater makine başına kurucuyu elevate.exe ile
    # "--updated --force-run" argümanlarıyla çalıştırır (S1 güncelleme günlüğünde ölçüldü): kurucu bitince uygulama yeniden açılır (ürün davranışı; araç ona uyar) ve tek örnek kilidi yüzünden
    # sonradan başlatılan ölçüm kipi örneği hemen kapanırdı (S1: sonrası json-gelmedi-zaman-asimi). Akış: olay-bekle en çok 60 sn, koşullar SIRAYLA pencere (süreç IlkAdim, başlıkta "İLK ADIM")
    # ve süreç (IlkAdim); gerçekte süreç pencereden önce görünür: süreç görülürse pencere için kalan sürede en çok 30 sn ayrıca beklenir (pencereGoruldu yanlış false olmasın). Görüldüyse kare
    # guncelleme-yeniden-acilis, sonra misafir uygulama-kapat (nazik kapatma, 30 sn; süre dolunca misafir kalanları zorlar); kalan ya da zorlanan varsa postgres, postgrest, initdb durdurulur
    # ve nota yazılır. Çağrı başarısızsa kapatma null kalır ve IlkAdim dahil süreçler doğrudan durdurulur. Döner: [ordered]@{ yenidenAcilis; kapatma }; görülmediyse yenidenAcilis.goruldu false
    # ve kapatma null.
    $t = Simdi-Ms
    $pencereKosulu = @{ etiket = 'pencere'; tur = 'pencere'; surec = 'IlkAdim'; baslik = 'İLK ADIM' }
    $surecKosulu = @{ etiket = 'surec'; tur = 'surec'; surec = 'IlkAdim' }
    $yeniden = [ordered]@{ goruldu = $false; pencereGoruldu = $false; ms = $null; kare = $null }
    $tetik = ''
    for ($yoklama = 1; $yoklama -le 2; $yoklama++) {
        $kalanSn = [int][Math]::Ceiling((($t + 60000) - (Simdi-Ms)) / 1000.0)
        if ($kalanSn -lt 1) { break }
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = @($pencereKosulu, $surecKosulu); sureSn = $kalanSn } ($kalanSn + 60)
        if ($cevap.Ok) {
            $tetik = [string](Al-Ozellik $cevap.Veri 'tetiklenen')
            break
        }
        Uyu-Ms 3000
    }
    if (($tetik -ne 'pencere') -and ($tetik -ne 'surec')) {
        return [ordered]@{ yenidenAcilis = $yeniden; kapatma = $null }
    }
    $yeniden['goruldu'] = $true
    $yeniden['ms'] = [long]((Simdi-Ms) - $t)
    if ($tetik -eq 'pencere') {
        $yeniden['pencereGoruldu'] = $true
    } else {
        $kalanSn = [int][Math]::Ceiling((($t + 60000) - (Simdi-Ms)) / 1000.0)
        $bekleSn = [int][Math]::Max(1, [Math]::Min(30, $kalanSn))
        $pencere = Misafir-Komut 'olay-bekle' @{ kosullar = @($pencereKosulu); sureSn = $bekleSn } ($bekleSn + 60)
        $yeniden['pencereGoruldu'] = ($pencere.Ok -and ([string](Al-Ozellik $pencere.Veri 'tetiklenen') -eq 'pencere'))
    }
    $kareYolu = Kare-Al 'guncelleme-yeniden-acilis'
    if ($null -ne $kareYolu) { $yeniden['kare'] = 'guncelleme-yeniden-acilis' }
    $kapatma = $null
    $kapat = Misafir-Komut 'uygulama-kapat' @{ adlar = @('IlkAdim'); bekleSn = 30 } 120
    if ($kapat.Ok) {
        $kapatma = $kapat.Veri
        $kalan = [int](Al-Ozellik $kapatma 'kalan')
        $zorlanan = [int](Al-Ozellik $kapatma 'zorlaSonlandirilan')
        if (($kalan -gt 0) -or ($zorlanan -gt 0)) {
            [void](Misafir-Komut 'surec-durdur' @{ adlar = @('postgres', 'postgrest', 'initdb') } 60)
            Not-Ekle ('Guncelleme sonrasi acilan uygulama nazikce kapanmadi (zorlaSonlandirilan=' + $zorlanan + ', kalan=' + $kalan + '); postgres, postgrest ve initdb surecleri durduruldu.')
        }
    } else {
        Not-Ekle ('uygulama-kapat (guncelleme sonrasi) cagrisi basarisiz: ' + $kapat.Hata + '; IlkAdim, postgres, postgrest ve initdb surecleri dogrudan durduruldu.')
        [void](Misafir-Komut 'surec-durdur' @{ adlar = @('IlkAdim', 'postgres', 'postgrest', 'initdb') } 60)
    }
    return [ordered]@{ yenidenAcilis = $yeniden; kapatma = $kapatma }
}

function Guncelleme-Adimi {
    # Uygulama ölçüm kipi DIŞINDA başlatılır (ILKADIM_GUNCELLEME verilmez): açılıştan 3 sn sonra güncelleme denetimi, indirme, "Güncelleme" iletişim
    # kutusu. Enter ile "Evet" (varsayılan düğme) yanıtlanır; makine başına güncellemede UAC akışı da işlenir (Adim-Bekle: Uac-Isle desenleri; yedek yol
    # --updated kurucusunu Highest görevle çalıştırır). İletişim kutusu beklemesinde 30 sn'de bir kare alınır (guncelle-dialog-bekleme-<k>).
    # D5b-3: kutu ön planda değilse (T4: S2'de OneDrive penceresi odağı aldı) Enter'dan önce Alt+Tab ile öne alınır (dialogEtkinlestirme); kurulum bitince uygulamanın kendiliğinden yeniden
    # açılması (T2, --force-run) ölçülür ve uygulama nazikçe kapatılır (yenidenAcilis, kapatma: Yeniden-Acilis-Olc); güncelleme bayrağı Surum-Esit-Mi ile hesaplanır (T1b).
    $blok = [ordered]@{
        baslatMs = $null; indirildiMs = $null; indirilenDosya = $null; indirilenBayt = $null; motwVar = $null; motw = $null; ayrimsal = $null
        gunlukSatirlari = @(); dialogGoruldu = $false; dialogOnPlan = $null; dialogEtkinlestirme = $null; yanitlandi = $false; yanitMs = $null; uac = $null; yol = $null
        yenidenAcilis = $null; kapatma = $null; sonrasiSurum = $null; sureMs = $null; hata = ''
    }
    $script:Olcum['guncelleme'] = $blok
    $t0 = Simdi-Ms
    $once = Misafir-Komut 'veri-olcum' $null 180
    if ($once.Ok) { $script:VeriOnce = $once.Veri } else { Not-Ekle ('veri-olcum (guncelleme oncesi): ' + $once.Hata) }

    $satirlar = Uygulama-Cmd-Satirlari $script:ExeYolu '' 0 $false
    Adim-Baslat 'guncelleme' 'guncelle' $satirlar 'Limited'
    $blok['baslatMs'] = [long]((Simdi-Ms) - $t0)

    $dialog = @{ etiket = 'dialog'; tur = 'pencere'; surec = 'IlkAdim'; baslik = 'Güncelleme' }
    $kalkti = @{ etiket = 'dialog-kalkti'; tur = 'pencere'; surec = 'IlkAdim'; baslik = 'Güncelleme'; var = $false }
    $bitis = $t0 + 300000
    $goruldu = $false
    $kareDurumu = Bekleme-Baslat 'guncelle-dialog-bekleme-'
    while ((Simdi-Ms) -lt $bitis) {
        $kalanSn = [int][Math]::Ceiling(($bitis - (Simdi-Ms)) / 1000.0)
        $bekle = Bekleme-Suresi $kareDurumu ([Math]::Min(15, [Math]::Max(1, $kalanSn)))
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = @($dialog); sureSn = $bekle } ($bekle + 60)
        Bekleme-Kare-Al $kareDurumu
        if ($cevap.Ok -and ([string](Al-Ozellik $cevap.Veri 'tetiklenen') -eq 'dialog')) {
            $goruldu = $true
            $blok['dialogOnPlan'] = Al-Ozellik $cevap.Veri 'onPlan'
            break
        }
        if (-not $cevap.Ok) { Uyu-Ms 3000 }
    }
    if (-not $goruldu) {
        $blok['hata'] = 'dialog-gorulmedi'
        Not-Ekle 'Guncelleme iletisim kutusu 5 dk icinde gorulmedi; uygulama durduruldu, senaryo suruyor.'
        [void](Misafir-Komut 'surec-durdur' @{ adlar = @('IlkAdim', 'postgres', 'postgrest') } 60)
        $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
        Olcum-Kaydet
        return
    }
    $blok['dialogGoruldu'] = $true
    $blok['indirildiMs'] = [long]((Simdi-Ms) - $t0)
    [void](Kare-Al 'guncelleme-dialog')

    $bekleyen = Misafir-Komut 'updater-bekleyen' $null 120
    if ($bekleyen.Ok) {
        $dosyalar = @(Al-Ozellik $bekleyen.Veri 'dosyalar')
        if ($dosyalar.Count -gt 0) {
            $blok['indirilenDosya'] = Al-Ozellik $dosyalar[0] 'yol'
            $blok['indirilenBayt'] = Al-Ozellik $dosyalar[0] 'bayt'
            $blok['motwVar'] = Al-Ozellik $dosyalar[0] 'motwVar'
            $blok['motw'] = Al-Ozellik $dosyalar[0] 'motw'
        }
    }
    $gunluk = Misafir-Komut 'gunluk-satirlari' @{ yol = ($script:VeriKoku + '\gunluk\guncelleme.log'); desen = 'download|update|differential|blockmap|latest|error'; enFazla = 60 } 120
    if ($gunluk.Ok) {
        $satirlarGunluk = @(Al-Ozellik $gunluk.Veri 'satirlar')
        $blok['gunlukSatirlari'] = $satirlarGunluk
        $birlesik = ($satirlarGunluk -join "`n")
        if ($birlesik -match '(?i)differential|block ?map') { $blok['ayrimsal'] = $true }
        if ($birlesik -match '(?i)full download') { $blok['ayrimsal'] = $false }
    }

    # D5b-3 (T4): kutu ön planda olmalı. S2'de misafirde ilk oturumun OneDrive penceresi odağı aldı (ön plan "Microsoft OneDrive") ve Enter'lar kutuya ulaşmadı. dialogOnPlan başlığı "Güncelleme" ise
    # kutu zaten önde (yontem zaten-onde); değilse en çok 3 kez Alt+Tab (18 + 9), 2 sn bekleme, kare guncelleme-dialog-alt-tab-<i> ve 3 sn'lik ön plan denetimi (olay-bekle yanıtının onPlan başlığı);
    # başlık "Güncelleme" olunca durulur (yontem alt-tab, denemeler = i); üçünde de olmazsa yontem basarisiz. Enter döngüsü HER durumda aynen çalışır (sonuç ölçümdür).
    $onPlanBasligi = ''
    if ($null -ne $blok['dialogOnPlan']) { $onPlanBasligi = [string](Al-Ozellik $blok['dialogOnPlan'] 'baslik') }
    if ($onPlanBasligi -eq 'Güncelleme') {
        $blok['dialogEtkinlestirme'] = [ordered]@{ gerekti = $false; denemeler = 0; yontem = 'zaten-onde' }
    } else {
        $etkinlestirme = [ordered]@{ gerekti = $true; denemeler = 3; yontem = 'basarisiz' }
        for ($altTab = 1; $altTab -le 3; $altTab++) {
            $altTabGitti = [bool](Tus-Kombinasyonu -Degistirici 18 -TusKodu 9)
            if (-not $altTabGitti) { Not-Ekle ('Guncelleme iletisim kutusu icin Alt+Tab gonderilemedi (deneme ' + $altTab + ')') }
            Uyu-Ms 2000
            [void](Kare-Al ('guncelleme-dialog-alt-tab-' + $altTab))
            $onPlanYaniti = Misafir-Komut 'olay-bekle' @{ kosullar = @(@{ etiket = 'dialog'; tur = 'pencere'; surec = 'IlkAdim'; baslik = 'Güncelleme' }); sureSn = 3 } 65
            $yeniBaslik = ''
            if ($onPlanYaniti.Ok) { $yeniBaslik = [string](Al-Ozellik (Al-Ozellik $onPlanYaniti.Veri 'onPlan') 'baslik') }
            if ($yeniBaslik -eq 'Güncelleme') {
                $etkinlestirme['denemeler'] = $altTab
                $etkinlestirme['yontem'] = 'alt-tab'
                break
            }
        }
        $blok['dialogEtkinlestirme'] = $etkinlestirme
    }

    $yanitlandi = $false
    $yanitSaati = Simdi-Ms
    for ($deneme = 1; $deneme -le 3; $deneme++) {
        Uyu-Ms 1500
        [void](Tus-Bas -TusKodu 13)
        $cevap = Misafir-Komut 'olay-bekle' @{ kosullar = @($kalkti); sureSn = 10 } 70
        if ($cevap.Ok -and ([string](Al-Ozellik $cevap.Veri 'tetiklenen') -eq 'dialog-kalkti')) { $yanitlandi = $true; break }
    }
    $blok['yanitlandi'] = $yanitlandi
    $blok['yanitMs'] = [long]((Simdi-Ms) - $yanitSaati)
    if (-not $yanitlandi) {
        $blok['hata'] = 'dialog-yanitlanamadi'
        Not-Ekle 'Guncelleme iletisim kutusu Enter ile yanitlanamadi (3 deneme); uygulama durduruldu, senaryo suruyor.'
        [void](Misafir-Komut 'surec-durdur' @{ adlar = @('IlkAdim', 'postgres', 'postgrest') } 60)
        $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
        Olcum-Kaydet
        return
    }

    $yedek = @('@echo off', ('start "" /wait "' + $script:GuestBesleme + '\' + $script:GuncelleAdi + '" --updated'))
    $sonuc = Adim-Bekle -Asama 'guncelleme' -Adim 'guncelle' -Seviye 'Limited' -UacBeklenir $script:Ayar.Uac -TamamKosulu @{ tur = 'kurulum-tamam'; surum = '0.1.1' } -ZamanAsimiSn 300 -YedekSatirlari $yedek
    $blok['yol'] = $sonuc.Yol
    $blok['uac'] = $sonuc.Uac
    if ($sonuc.Durum -ne 'tamam') {
        $blok['hata'] = 'kurulum-zaman-asimi'
        Not-Ekle 'Guncelleme kurulumu 5 dk icinde tamamlanmadi.'
    }
    # D5b-3 (T2): kurulum bitince (ya da zaman aşımında) uygulamanın kendiliğinden yeniden açılması ölçülür ve uygulama nazikçe kapatılır; sonrası ölçümü kalan örneğe takılmasın.
    $acilisOlcumu = Yeniden-Acilis-Olc
    $blok['yenidenAcilis'] = $acilisOlcumu['yenidenAcilis']
    $blok['kapatma'] = $acilisOlcumu['kapatma']
    $durum = Misafir-Komut 'kurulum-durumu' $null 180
    if ($durum.Ok) {
        $blok['sonrasiSurum'] = [ordered]@{ kayit = Al-Ozellik $durum.Veri 'kayitSurumu'; exe = Al-Ozellik $durum.Veri 'exeSurumu' }
        # T1b: sürüm HAM kalır (exe "0.1.1.0"); bayrak Surum-Esit-Mi (ilk üç bileşen) ile hesaplanır. S1 ve S6'da düz dize karşılaştırması guncelleme=0 yazmıştı.
        $script:BGuncelleme = ((Surum-Esit-Mi ([string](Al-Ozellik $durum.Veri 'kayitSurumu')) '0.1.1') -and (Surum-Esit-Mi ([string](Al-Ozellik $durum.Veri 'exeSurumu')) '0.1.1'))
    } else {
        $script:BGuncelleme = $false
    }
    $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
    [void](Kare-Al 'guncelleme-sonrasi')
    Olcum-Kaydet
}

function Sonrasi-Adimi {
    # Güncellemeden sonra uygulamayı ikinci çalıştırma ayarlarıyla ölçüm kipinde çalıştırır ve verinin korunup korunmadığını ölçer.
    $blok = Uygulama-Kos 'sonrasi' 'sonrasi' 'sonrasi.json' 60000 120 $true
    $script:Olcum['sonrasi'] = $blok
    $sonra = Misafir-Komut 'veri-olcum' $null 180
    $once = $script:VeriOnce
    $ikinciVar = $false
    $ilkVar = $false
    if ($null -ne $blok['olcum']) {
        $ikinciVar = ($null -ne (Al-Ozellik $blok['olcum'] 'ikinciCalistirma'))
        $ilkVar = ($null -ne (Al-Ozellik $blok['olcum'] 'ilkCalistirma'))
    }
    $zamanOnce = $null
    if ($null -ne $once) { $zamanOnce = Al-Ozellik $once 'pgVersionZamani' }
    $zamanSonra = $null
    if ($sonra.Ok) { $zamanSonra = Al-Ozellik $sonra.Veri 'pgVersionZamani' }
    $script:Olcum['veriKorundu'] = [ordered]@{
        isaretVar           = $(if ($sonra.Ok) { Al-Ozellik $sonra.Veri 'isaretVar' } else { $null })
        ilkCalistirmaDegil  = ($ikinciVar -and (-not $ilkVar))
        pgVersionZamaniAyni = $(if (($null -ne $zamanOnce) -and ($null -ne $zamanSonra)) { ([string]$zamanOnce -eq [string]$zamanSonra) } else { $null })
        pgVersionZamaniOnce = $zamanOnce
        pgVersionZamaniSonra = $zamanSonra
        veriBaytOnce        = $(if ($null -ne $once) { Al-Ozellik $once 'bayt' } else { $null })
        veriBayt            = $(if ($sonra.Ok) { Al-Ozellik $sonra.Veri 'bayt' } else { $null })
    }
    Olcum-Kaydet
}

function Kaldirma-Adimi {
    # Kaldırıcıyı kayıttaki QuietUninstallString ile çalıştırır (komut kayıttan alınır, JSON'a yazılır); kaldırma kalıntılarını ölçer.
    $blok = [ordered]@{ komut = $null; sureMs = $null; yol = $null; uac = $null; kayitAnahtari = $script:KayitAnahtari; kalintilar = $null; hata = '' }
    $script:Olcum['kaldirma'] = $blok
    $t0 = Simdi-Ms
    $durum = Misafir-Komut 'kurulum-durumu' $null 180
    $sessiz = ''
    if ($durum.Ok) {
        $kayitlar = @(Al-Ozellik $durum.Veri 'kayitlar')
        if ($kayitlar.Count -gt 0) { $sessiz = [string](Al-Ozellik $kayitlar[0] 'quietUninstallString') }
    }
    if ($sessiz -eq '') {
        $bayrak = '/allusers'
        if ($script:Ayar.KullaniciBasina) { $bayrak = '/currentuser' }
        $sessiz = '"' + $script:KurulumKlasoru + '\Uninstall IlkAdim.exe" ' + $bayrak + ' /S'
        Not-Ekle 'QuietUninstallString kayitta bulunamadi; kaldirma komutu kurulum klasorunden turetildi.'
    }
    $blok['komut'] = $sessiz
    $satirlar = @('@echo off', ('start "" /wait ' + $sessiz))
    Adim-Baslat 'kaldirma' 'kaldir' $satirlar 'Limited'
    $yedek = @('@echo off', ('start "" /wait ' + $sessiz))
    $sonuc = Adim-Bekle -Asama 'kaldirma' -Adim 'kaldir' -Seviye 'Limited' -UacBeklenir $script:Ayar.Uac -TamamKosulu @{ tur = 'kaldirma-tamam'; klasor = $script:KurulumKlasoru } -ZamanAsimiSn 180 -YedekSatirlari $yedek
    $blok['yol'] = $sonuc.Yol
    $blok['uac'] = $sonuc.Uac
    $blok['sureMs'] = [long]((Simdi-Ms) - $t0)
    if ($sonuc.Durum -ne 'tamam') {
        $blok['hata'] = 'zaman-asimi'
        $script:BKaldirma = $false
        Olcum-Kaydet
        Hata-Firlat 'kaldirma' 'zaman-asimi'
    }
    $script:BKaldirma = $true
    $kalinti = Misafir-Komut 'kalinti-olcum' @{ klasor = $script:KurulumKlasoru; guid = $script:KayitAnahtari } 180
    if ($kalinti.Ok) { $blok['kalintilar'] = $kalinti.Veri } else { Not-Ekle ('kalinti-olcum: ' + $kalinti.Hata) }
    [void](Kare-Al 'kaldirma-sonrasi')
    Olcum-Kaydet
}

function Standart-Akis {
    # S1, S2, S3, S6 ortak akışı: kur -> ilk -> ikinci -> (güncelle -> sonrası) -> kaldır.
    [void](Kurulum-Adimi)
    $script:Olcum['ilkCalistirma'] = Uygulama-Kos 'ilk-calistirma' 'ilk' 'ilk.json' 300000 360
    Olcum-Kaydet
    $script:Olcum['ikinciCalistirma'] = Uygulama-Kos 'ikinci-calistirma' 'ikinci' 'ikinci.json' 60000 120
    Olcum-Kaydet
    if ($script:Ayar.Guncelleme) {
        Guncelleme-Adimi
        Sonrasi-Adimi
    }
    Kaldirma-Adimi
}

function Uac-Kapali-Hazirla {
    # S4: EnableLUA = 0, yeniden başlatma, gözcünün yeniden başlatılması (yuksekButunluk true beklenir).
    $blok = [ordered]@{ enableLuaOnce = $null; enableLuaSonra = $null; yazildi = $false; yenidenBaslatmaMs = $null; yuksekButunluk = $null; hata = '' }
    $script:Olcum['uacKapali'] = $blok
    $yaz = Misafir-Komut 'uac-yaz' @{ deger = 0 } 60
    if (-not $yaz.Ok) { Hata-Firlat 'uac-kapali' ('uac-yaz ' + $yaz.Hata) }
    $blok['enableLuaOnce'] = Al-Ozellik $yaz.Veri 'once'
    $blok['yazildi'] = [bool](Al-Ozellik $yaz.Veri 'yazildi')
    if (-not $blok['yazildi']) {
        $blok['hata'] = [string](Al-Ozellik $yaz.Veri 'hata')
        Hata-Firlat 'uac-kapali' 'enablelua-yazilamadi'
    }
    $blok['yenidenBaslatmaMs'] = Vm-Yeniden-Baslat 'uac-kapali'
    $oku = Misafir-Komut 'ayar-oku' $null 120
    if ($oku.Ok) { $blok['enableLuaSonra'] = Al-Ozellik $oku.Veri 'enableLua' }
    $gozcu = Gozcu-Baslat 'Limited'
    $script:Olcum['misafirHazirlik']['gozcu'] = $gozcu
    $ozet = Misafir-Komut 'gozcu-ozet' $null 180
    if ($ozet.Ok) { $blok['yuksekButunluk'] = Al-Ozellik $ozet.Veri 'yuksekButunluk' }
    Olcum-Kaydet
}

function Sac-Zorla {
    # S5: Akıllı Uygulama Denetimi kayıt değeri 2 -> 1, yeniden başlatma, durum okuma. Zorlayıcı kip (On) görülmezse D5B|sac|zorlayici-kip-uygulanmadi. D5b-3 (T7): S5'te yeniden başlatmadan
    # ~20 sn sonra TEK okuma yapıldı ve smartAppControlState boş döndü (Defender henüz hazır değildi; sacKayitDegeri 1 idi, hata yolundaki güvenlik ölçümü sonradan On verdi). Bu yüzden yeniden
    # başlatmadan sonra ayar-oku, smartAppControlState BOŞ OLMAYANA dek en çok 90 sn boyunca 5 sn arayla yinelenir (başarısız çağrı da deneme sayılır; sac.sonrasiOkuma { denemeler, sureMs });
    # sonrasi SON okumadır. Değerlendirme aynıdır: boş olmayan değer On değilse (ör. Eval) yine zorlayıcı kip uygulanmadı sayılır (tek okuma, hata).
    $blok = [ordered]@{ oncesi = $null; sonrasi = $null; sonrasiOkuma = $null; yazma = $null; zorlayiciUygulandi = $false; yenidenBaslatmaMs = $null; engeller = (New-Object System.Collections.Generic.List[object]); engelPencereleri = @(); kurucuDenemeleri = (New-Object System.Collections.Generic.List[object]); hata = '' }
    $script:Olcum['sac'] = $blok
    $once = Misafir-Komut 'ayar-oku' $null 120
    if ($once.Ok) { $blok['oncesi'] = $once.Veri }
    $yaz = Misafir-Komut 'sac-yaz' @{ deger = 1 } 60
    if ($yaz.Ok) { $blok['yazma'] = $yaz.Veri }
    $blok['yenidenBaslatmaMs'] = Vm-Yeniden-Baslat 'sac'
    $durum = ''
    $okumaBasi = Simdi-Ms
    $okumaSayisi = 0
    while ($true) {
        $okumaSayisi++
        $sonra = Misafir-Komut 'ayar-oku' $null 120
        if ($sonra.Ok) {
            $blok['sonrasi'] = $sonra.Veri
            $durum = [string](Al-Ozellik $sonra.Veri 'smartAppControlState')
        }
        if (($durum -ne '') -or (((Simdi-Ms) - $okumaBasi) -ge 90000)) { break }
        Uyu-Ms 5000
    }
    $blok['sonrasiOkuma'] = [ordered]@{ denemeler = $okumaSayisi; sureMs = [long]((Simdi-Ms) - $okumaBasi) }
    $blok['zorlayiciUygulandi'] = ($durum -eq 'On')
    Olcum-Kaydet
    if (-not $blok['zorlayiciUygulandi']) { Hata-Firlat 'sac' 'zorlayici-kip-uygulanmadi' }
    $gozcu = Gozcu-Baslat 'Limited'
    $script:Olcum['misafirHazirlik']['gozcu'] = $gozcu
}

function Sac-Kurucu-Dene {
    # S5: önce MOTW'lu, olmazsa işaretsiz kurucu etkileşimli başlatılır; her denemede en çok 60 sn engel penceresi (Akıllı Uygulama Denetimi) ya da
    # kurulum ilerlemesi beklenir (UAC ve SmartScreen işleme süresi bu 60 sn'ye sayılmaz). MOTW'lu denemede SmartScreen de izlenir (üst düzey smartScreen
    # alanı); geçilemezse deneme sonucu smartscreen-gecilemedi olarak kaydedilir ve işaretsiz denemeye geçilir (S5'te işaretsiz kopya zaten ayrı denemedir:
    # motw-kaldir yedeği KULLANILMAZ). M1 (D5b-2): MOTW'lu denemede UAC iptali ya da yedek yol aynı kurucuyu yeniden başlatırsa SmartScreen izlemesi yeniden açılır
    # (Adim-Bekle; bu işlevde kod değişikliği gerekmez: MOTW'lu denemede smartScreen durumu verilir). Döner: kurulum oldu mu. Sonuçlar sac bloğuna yazılır.
    $blok = $script:Olcum['sac']
    $kurulum = [ordered]@{ baslatMs = $null; sureMs = $null; yol = $null; hedefKlasor = $null; bayt = $null; dosyaSayisi = $null; kayitAnahtari = $null; kovan = $null; surum = $null; kisayollar = @(); kaldiriciVar = $null; hata = '' }
    $script:Olcum['kurulum'] = $kurulum
    $ss = SmartScreen-Durumu-Yeni
    $script:Olcum['smartScreen'] = $ss
    $t0 = Simdi-Ms
    $engel = @{ etiket = 'sac-engel'; tur = 'pencere'; baslik = 'Akıllı Uygulama Denetimi' }
    $kurulduMu = $false
    foreach ($deneme in @(@{ ad = 'motwlu'; kurucu = $script:GuestKurucu }, @{ ad = 'isaretsiz'; kurucu = $script:GuestKurucuIsaretsiz })) {
        if ($deneme['ad'] -eq 'isaretsiz') {
            [void](Misafir-Komut 'surec-durdur' @{ adlar = @('IlkAdim-Kurulum*') } 60)
            [void](Misafir-Komut 'gorev-sil' @{ ad = 'kurulum' } 60)
            $kopya = Misafir-Komut 'motw-kaldir' @{ kaynak = $script:GuestKurucu; hedef = $script:GuestKurucuIsaretsiz } 120
            if (-not ($kopya.Ok -and [bool](Al-Ozellik $kopya.Veri 'hazir'))) {
                Not-Ekle ('SAC: isaretsiz kopya hazirlanamadi: ' + $kopya.Hata)
                continue
            }
        }
        $satirlar = @('@echo off', ('start "" /wait "' + $deneme['kurucu'] + '"'))
        $denemeBlok = [ordered]@{ ad = $deneme['ad']; sonuc = $null; engelGoruldu = $false; kurulduMu = $false }
        Adim-Baslat 'kurulum' 'kurulum' $satirlar 'Limited'
        $ssDeneme = $null
        if ($deneme['ad'] -eq 'motwlu') { $ssDeneme = $ss }
        $sonuc = Adim-Bekle -Asama 'kurulum' -Adim 'kurulum' -Seviye 'Limited' -UacBeklenir $script:Ayar.Uac -TamamKosulu @{ tur = 'kurulum-tamam' } -ZamanAsimiSn 60 -YedekSatirlari $satirlar -SmartScreenDurumu $ssDeneme -EkKosullar @($engel)
        $denemeBlok['sonuc'] = $sonuc.Durum
        if ($sonuc.Durum -eq 'ek') {
            $denemeBlok['engelGoruldu'] = $true
            [void](Kare-Al ('sac-engel-' + $deneme['ad']))
        }
        if ($sonuc.Durum -eq 'tamam') {
            $denemeBlok['kurulduMu'] = $true
            $kurulduMu = $true
            $kurulum['yol'] = $sonuc.Yol
        }
        [void]$blok['kurucuDenemeleri'].Add($denemeBlok)
        Olcum-Kaydet
        if ($kurulduMu) { break }
    }
    $kurulum['sureMs'] = [long]((Simdi-Ms) - $t0)
    if ($kurulduMu) {
        $tamam = Kurulum-Sonucu-Doldur $kurulum
        $script:BKurulum = $tamam
    } else {
        $script:BKurulum = $false
        $kurulum['hata'] = 'kurulum-olmadi'
    }
    return $kurulduMu
}

function Sac-Engelleri-Topla {
    # S5: gözcüdeki engel pencereleri, CodeIntegrity / AppLocker olaylarındaki dosya yolları (= imzalanacak dosya listesi adayı) sac.engeller'e yazılır.
    $blok = $script:Olcum['sac']
    $ozet = Misafir-Komut 'gozcu-ozet' $null 180
    if ($ozet.Ok) {
        foreach ($pencere in (Dizi-Al $ozet.Veri 'pencereler')) {
            $baslik = [string](Al-Ozellik $pencere 'baslik')
            if ($baslik -match '(?i)Akıllı Uygulama|Smart App|\.dll|System Error|Sistem Hatas|engellen|blocked') {
                [void]$blok['engeller'].Add([ordered]@{ tur = 'pencere'; baslik = $baslik; surec = [string](Al-Ozellik $pencere 'surec'); ilk = Al-Ozellik $pencere 'ilk' })
            }
        }
    }
    $guvenlik = Misafir-Komut 'guvenlik-olcum' @{ t0 = $script:T0 } 240
    if ($guvenlik.Ok) {
        foreach ($yol in (Dizi-Al $guvenlik.Veri 'engellenenDosyalar')) {
            [void]$blok['engeller'].Add([ordered]@{ tur = 'dosya'; yol = [string]$yol })
        }
    }
}

function Sac-Akisi {
    Sac-Zorla
    $kuruldu = Sac-Kurucu-Dene
    if ($kuruldu) {
        $script:Olcum['ilkCalistirma'] = Uygulama-Kos 'ilk-calistirma' 'ilk' 'ilk.json' 300000 360 $true
        Olcum-Kaydet
    }
    Sac-Engelleri-Topla
    Olcum-Kaydet
    if ($kuruldu) { Kaldirma-Adimi }
}

# =====================================================================================
# Son ölçümler (güvenlik, pencereler, kopyalar)
# =====================================================================================
function Son-Olcumler {
    # Güvenlik ölçümleri (T0 sonrası), gözcü özeti ve misafirden günlük kopyaları. Hata olursa nota yazılır, koşuyu düşürmez.
    try {
        $guvenlik = Misafir-Komut 'guvenlik-olcum' @{ t0 = $script:T0 } 240
        if ($guvenlik.Ok) {
            $veri = $guvenlik.Veri
            $yeni = New-Object System.Collections.Generic.List[object]
            foreach ($kural in @(Al-Ozellik (Al-Ozellik $veri 'guvenlikDuvari') 'kurallar')) {
                if ($null -eq $kural) { continue }
                $ad = [string](Al-Ozellik $kural 'ad')
                if ($script:KuralBaslangic -notcontains $ad) { [void]$yeni.Add($kural) }
            }
            $blok = [ordered]@{}
            # Dizi alanları Dizi-Al ile okunur: boş dizi [] yazılır ({} ya da null değil; "Dizi-Al" işlevinin açıklamasına bak). Öbürleri Al-Ozellik ile.
            $diziAlanlari = @('codeIntegrity', 'appLocker', 'smartScreenOlaylari', 'engellenenDosyalar')
            foreach ($anahtar in @('defender', 'codeIntegrity', 'appLocker', 'smartScreenOlaylari', 'sac', 'engellenenDosyalar')) {
                if ($diziAlanlari -contains $anahtar) {
                    $blok[$anahtar] = Dizi-Al $veri $anahtar
                } else {
                    $blok[$anahtar] = Al-Ozellik $veri $anahtar
                }
            }
            $blok['guvenlikDuvari'] = [ordered]@{ yeniKurallar = $yeni.ToArray(); istemPenceresi = $null }
            $script:Olcum['guvenlik'] = $blok
        } else {
            Not-Ekle ('guvenlik-olcum: ' + $guvenlik.Hata)
        }
    } catch {
        Not-Ekle ('Guvenlik olcumu: ' + (Hata-Metni $_) + ' (satir ' + $_.InvocationInfo.ScriptLineNumber + ')')
    }
    try {
        $ozet = Misafir-Komut 'gozcu-ozet' $null 180
        if ($ozet.Ok) {
            foreach ($pencere in @(Al-Ozellik $ozet.Veri 'pencereler')) {
                if ($null -eq $pencere) { continue }
                [void]$script:Olcum['misafirPencereler'].Add($pencere)
                $baslik = [string](Al-Ozellik $pencere 'baslik')
                if ($baslik -match '(?i)\.dll|System Error|Sistem Hatas') { Not-Ekle ('Eksik DLL ya da sistem hatasi penceresi goruldu: ' + $baslik) }
                if (($null -ne $script:Olcum['guvenlik']) -and ($baslik -match '(?i)Windows Güvenliği|Güvenlik Duvarı|Windows Security|Firewall')) {
                    $script:Olcum['guvenlik']['guvenlikDuvari']['istemPenceresi'] = $baslik
                }
            }
            $script:Olcum['misafirHazirlik']['gozcuOzet'] = [ordered]@{
                satirSayisi = Al-Ozellik $ozet.Veri 'satirSayisi'
                kullanici = Al-Ozellik $ozet.Veri 'kullanici'
                yuksekButunluk = Al-Ozellik $ozet.Veri 'yuksekButunluk'
                consentTurSayisi = Al-Ozellik $ozet.Veri 'consentTurSayisi'
                smartscreenTurSayisi = Al-Ozellik $ozet.Veri 'smartscreenTurSayisi'
                hataTurSayisi = Al-Ozellik $ozet.Veri 'hataTurSayisi'
            }
        } else {
            Not-Ekle ('gozcu-ozet: ' + $ozet.Hata)
        }
    } catch {
        Not-Ekle ('Gozcu ozeti: ' + (Hata-Metni $_))
    }
    try {
        [void](Misafir-Dosya-Al ($script:GKok + '\durum\pencereler.jsonl') 'pencereler.jsonl' 819200 'bas')
        [void](Misafir-Dosya-Al ($script:GKok + '\gunluk\sunucu.log') 'sunucu.log' 262144 'son')
        [void](Misafir-Dosya-Al ($script:VeriKoku + '\gunluk\uygulama.log') 'uygulama.log' 262144 'son')
        [void](Misafir-Dosya-Al ($script:VeriKoku + '\gunluk\guncelleme.log') 'guncelleme.log' 262144 'son')
    } catch {
        Not-Ekle ('Misafir dosya kopyalari: ' + (Hata-Metni $_))
    }
}

# =====================================================================================
# Prova kipi: taklit dosyası (tüm işlev tanımlarından SONRA, ana akıştan ÖNCE dot-source edilir)
# =====================================================================================
# PowerShell'de işlev, tanım satırı koşunca tanımlanır ve sonra gelen tanım öncekini ezer: taklit daha erken yüklenseydi bu dosyanın kendi tanımları
# (Simdi-Ms, Uyu-Ms) taklidi ezerdi.
$script:TaklitHatasi = ''
if ($script:ProvaModu) {
    $taklitYolu = Join-Path $Prova 'taklit.ps1'
    if (Test-Path -LiteralPath $taklitYolu -PathType Leaf) {
        . $taklitYolu
    } else {
        $script:TaklitHatasi = 'prova-taklit-yok'
    }
}
$script:AsamaAnahtari = @{ 'ilk-calistirma' = 'ilkCalistirma'; 'ikinci-calistirma' = 'ikinciCalistirma'; 'sonrasi' = 'sonrasi' }

# =====================================================================================
# Ana akış
# =====================================================================================
$hataAsama = ''
$hataNeden = ''
$vmDokunuldu = $false
$bitisSatiri = ''
try {
    if ($script:TaklitHatasi -ne '') { Hata-Firlat 'onkosul' $script:TaklitHatasi }
    if ($script:ProvaModu) {
        $eksik = Taklit-Denetle
        if ($eksik -ne '') { Hata-Firlat 'onkosul' ('prova-taklit-eksik ' + $eksik) }
    } else {
        Import-Module Hyper-V -ErrorAction Stop
    }
    Yaz-Satir ('D5b senaryosu: {0}{1}' -f $Senaryo, $(if ($script:ProvaModu) { ' (PROVA)' } else { '' }))
    Onkosul-Denetle

    # ---- Bu noktadan sonra sanal makineye dokunulur: finally temizliği geri almayı garanti eder ----
    $vmDokunuldu = $true
    Yaz-Satir 'Kontrol noktasi geri aliniyor: temiz'
    Restore-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -Confirm:$false
    $script:Olcum['onkosul']['geriAlindi'] = $true
    $durumSonrasi = (Get-VM -Name $script:VmAdi).State.ToString()
    if ($durumSonrasi -ne 'Off') { Hata-Firlat 'geri-alma' ('vm-durumu ' + $durumSonrasi) }
    Olcum-Kaydet
    Vm-Baslat-Ve-Bekle
    Olcum-Kaydet

    Misafir-Hazirla
    switch ($Senaryo) {
        'uac-kapali' { Uac-Kapali-Hazirla; Standart-Akis }
        'sac' { Sac-Akisi }
        default { Standart-Akis }
    }
    if ($Senaryo -eq 'kullanici-basina') {
        $ilk = $script:Olcum['ilkCalistirma']
        $yol = [string]$script:KurulumKlasoru
        $script:Olcum['kullaniciBasina'] = [ordered]@{
            kurulumYolu       = $yol
            kurulumYoluAscii  = (-not [regex]::IsMatch($yol, '[^\x00-\x7F]'))
            paylasilanKopya   = $(if ($null -ne $ilk) { $ilk['paylasilanKopya'] } else { $null })
            hata              = ''
        }
    }
    $script:BAcilis = Acilis-Bayragi
    Son-Olcumler
    Olcum-Kaydet
} catch {
    $mesaj = [string]$_.Exception.Message
    $eslesme = [regex]::Match($mesaj, '^D5B\|([^|]*)\|(.*)$')
    if ($eslesme.Success) {
        $hataAsama = $eslesme.Groups[1].Value
        $hataNeden = $eslesme.Groups[2].Value
    } else {
        $hataAsama = 'beklenmeyen'
        $hataNeden = Hata-Metni $_
    }
    Yaz-Satir ('HATA ({0}): {1}' -f $hataAsama, $hataNeden)
    if ($vmDokunuldu) {
        $script:Olcum['hata'] = [ordered]@{ asama = $hataAsama; neden = $hataNeden }
        try { Son-Olcumler } catch { Not-Ekle ('Son-Olcumler (hata yolu): ' + (Hata-Metni $_)) }
    }
} finally {
    if ($vmDokunuldu) { Temizle-Ve-Don }
}

if (($hataAsama -eq '') -and $vmDokunuldu -and (-not $script:Olcum['temizeDonuldu'])) {
    $hataAsama = 'temizlik'
    $hataNeden = 'geri-alinamadi'
    $script:Olcum['hata'] = [ordered]@{ asama = $hataAsama; neden = $hataNeden }
}
if ($vmDokunuldu) { Olcum-Kaydet }
if ($script:ProvaModu) {
    try {
        [System.IO.File]::WriteAllText((Join-Path $Prova 'prova-modul.txt'), [string]@(Get-Module -Name Hyper-V).Count)
    } catch { }
}

if ($hataAsama -ne '') {
    $bitisSatiri = 'SENARYO_HATA ' + $hataAsama + ' ' + $hataNeden
    $cikis = 1
} else {
    $uacSayisi = @($script:Olcum['uac'] | Where-Object { $_['goruldu'] -eq $true }).Count
    $bitisSatiri = 'SENARYO_OK ad={0} kurulum={1} acilis={2} guncelleme={3} kaldirma={4} uac={5} sureMs={6}' -f $Senaryo, (Bayrak $script:BKurulum), (Bayrak $script:BAcilis), (Bayrak $script:BGuncelleme), (Bayrak $script:BKaldirma), $uacSayisi, [long]((Simdi-Ms) - $script:BaslangicMs)
    $cikis = 0
}
Write-Output $bitisSatiri
exit $cikis
