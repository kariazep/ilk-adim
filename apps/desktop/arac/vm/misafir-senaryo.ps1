# misafir-senaryo.ps1 - MİSAFİRDE (sanal makinenin içinde) koşar; ana makinede ÇALIŞTIRILMAZ (D5b-0; Y6-8 kartı P2'de denemeden
# taşındı, yalnız kabul turunun kullandığı alt komutlar kaldı (G9)).
# vm-kabul.ps1 bu dosyayı PowerShell Direct ile gönderir: Misafirde-Kos -Dosya arac/vm/misafir-senaryo.ps1 -Arguman @(<komut>, <json>).
# Bir alt komut dağıtıcısıdır: ilk argüman komut adı, ikinci argüman o komutun parametreleri (tek bir JSON dizgisi; yoksa boş dize).
# Çıktı: HER komut TEK satır JSON döndürür (ConvertTo-Json -Compress -Depth 8). Alınamayan değer null olur ve nedeni "hatalar" dizisine yazılır;
# değer UYDURULMAZ. Dönen nesnede ayrıca "komut" (çalıştırılan komut adı) bulunur.
# Hata kuralı: çıktı Receive-Job -ErrorAction Stop ile alınır ve hata akışına düşen TEK kayıt bütün çağrıyı
# düşürür. Bu yüzden her okuma Dene ya da try/catch içindedir, yerel (native) komutların hata çıktısı Dis-Calistir ile yakalanır ve hiçbir hata
# akışa sızmaz.
# D5b-1: dizi alanları ([object[]]) boş olsa da [] olarak döner (Windows PowerShell 5.1'de işlevden dönen boş dizi sözlükte {} yazılırdı).
# Alt komutlar (parametreler JSON anahtarlarıdır):
#   oturum              konsol oturumunun kullanıcısı (Win32_ComputerSystem.UserName), oturum numarası (oturumNo: o kullanıcının explorer.exe'si),
#                       çağıran kimlik, yükseltilmiş jeton mu
#   oturum-surec        oturumNo: o oturumda kalan süreç sayısı, explorer sayısı ve süreç adları (0 süreç: oturum sona erdi)
#   ekran               misafirin okuduğu ekran çözünürlüğü (Win32_VideoController): genislik, yukseklik, denetleyici
#   surec-izle          adlar, sureSn (40), aralikMs (250), cikti, pidDosyasi: süreç sayılarını ve postmaster.pid varlığını zaman
#                       damgasıyla CSV'ye yazar, bitince <cikti>.bitti dosyasını yaratır (K-5; vm-kabul.ps1 SYSTEM göreviyle başlatır)
#   hazirlik            powercfg ile monitor ve standby süresi 0; C:\IlkAdimDeneme altında besleme, adim, durum, yedek (K-20) klasörleri; varsayılan terminal klasik konsola
#                       (K-YW-40 a: HKCU:\Console\%%Startup altında DelegationConsole ve DelegationTerminal = Windows Konsol Ana Bilgisayarı; -WindowStyle Hidden verilen
#                       konsollar gerçekten gizlensin, başlatıcı pencereler Windows Terminal'e takılmasın); varsa OneDrive süreci durdurulur ve HKCU:\Software\Microsoft\Windows\CurrentVersion\Run
#                       altındaki OneDrive değeri silinir (D5b-3 T4: misafirin ilk oturumunda OneDrive penceresi odağı alır); yanıtta varsayilanTerminal { once, sonra, yazildi } ve
#                       oneDrive { surecVardi, durduruldu, runDegeriVardi, runSilindi, hata }
#   gorev-kaydet        ad, calistir, arguman, seviye (Limited | Highest), kullanici (isteğe bağlı; yoksa çağıran kimlik): IlkAdimD5b-<ad> zamanlanmış
#                       görevi (etkileşimli oturum; K-8'de standart hesabın oturumunda koşar; kullanici SYSTEM ise oturum 0'da, hizmet hesabıyla)
#   gorev-baslat        ad
#   gorev-durum         ad
#   gorev-sil           ad ya da hepsi=true (IlkAdimD5b-* görevlerinin tamamı)
#   cmd-yaz             dosya (yalnız ad, durum\ altına), satirlar: ASCII .cmd başlatıcı; kullanıcı profili yolu %LOCALAPPDATA% olarak yazılır
#   olay-bekle          kosullar, sureSn: misafirin İÇİNDE 1 sn aralıkla yoklar; koşullardan biri sağlanınca ya da süre dolunca döner; yanıt: tetiklenen, gecenMs
#   dosya-oku           yol, enFazlaBayt, bas | son, ozet (true ise ayrıca bütün dosyanın sha256'sı): dosyanın baytları Base64 olarak
#   klasor-ozet         yol (yalnız C:\ProgramData\IlkAdim, C:\IlkAdimDeneme, kurulum klasörü, güncelleme önbelleği ve C:\Users\Public\baska
#                       altı; %LOCALAPPDATA% ile başlayan yol misafirin klasörüne çevrilir): alt klasörlerle birlikte dosya sayısı ve
#                       göreli adlar (en çok 500); toplamBayt; ogeler (her dosya için "göreli ad|bayt|sha256", sıralı); ozet (ogeler
#                       satırlarının sha256'sı; dosya yoksa boş); ustDuzey (üst düzeydeki dosya, klasör ve bağlantı adları). Klasör
#                       bağlantısının (reparse point) içine inmez; yalnız okur (Y7-10 kartı P3, Y8-6 kartı P2)
#   kur-etkilesimli     YALNIZ MİSAFİRDE (Misafir-Engeli; Y8-6 kartı L11). besleme\ altındaki tek IlkAdim-Kurulum-*.exe bayraksız (lisans
#                       sayfasıyla) çalışır. Bu dört komut kurucuyu ya da kaldırıcıyı başlatır, bitmesini bekler, süreç ağacının görünür
#                       ileti kutularını sayar; sonucu (kod, iletiSayisi, sureMs, hata) yanıtın yanında durum\<ILKADIM_SONUC>.json
#                       dosyasına da yazar: vm-kabul.ps1 onları etkileşimli oturumdaki bir görevden başlatır (pencereler sürücüye görünsün)
#   kaldir              YALNIZ MİSAFİRDE. Kurulum klasöründeki kaldırıcı durum\IlkAdimKaldirici.exe olarak kopyalanır ve
#                       "/currentuser _?=<kurulum klasörü>" ile çalışır (kopya, gerçek çıkış kodunu döndürür: 0 kaldırıldı, 2 program açık)
#   kaldir-sessiz       YALNIZ MİSAFİRDE. kaldir gibi, "/currentuser /S _?=<kurulum klasörü>"
#   guncelle            YALNIZ MİSAFİRDE. besleme\sonraki\ altındaki tek IlkAdim-Kurulum-*.exe "--updated /S --force-run" ile (güncelleyicinin
#                       kurucuyu çalıştırdığı bayraklar)
#   baglanti-kur        YALNIZ MİSAFİRDE. C:\Users\Public\baska\nisan\nisan.txt nişan dosyasını yazar; veri kökünün üst düzeyine (baglanti)
#                       ve dosyalar\ic\baglanti yoluna nişan klasörünü gösteren klasör bağlantısı kurar (K-16); yanıt: nisan, baglantilar, hata
#   kurulum-izleri      yalnız okur: kurulum klasörü, kaldırıcı, Başlat menüsü kısayolu, güncelleme önbelleği (var mı, bayt), üçüncü taraf
#                       lisans notunun boyutu (yoksa -1), çalışan IlkAdim süreci sayısı
#   saat-ilerlet        dakika: YALNIZ MİSAFİRDE (Misafir-Engeli). Önce saat eşitleme hizmetleri (vmictimesync, w32time) devre dışı
#                       bırakılıp durdurulur, durdukları okunur; ancak öyleyse saat ileri alınır. Yanıt: once, sonra (UTC), esitlemeKapali
#                       (Y7-10 kartı G4; temiz kontrol noktasına dönüş geri alır)
#   ag                  acik (true | false): YALNIZ MİSAFİRDE (Misafir-Engeli). Misafirin görünür ağ bağdaştırıcılarını açar ya da
#                       kapatır; yanıt: acikSayisi (Up), kapaliSayisi (Disabled), toplam (Y7-10 kartı G4)
#   disk-sifrele        YALNIZ MİSAFİRDE (Misafir-Engeli). C: birimine TPM koruyucusu ekler; birim şifresizse şifrelemeyi de başlatır,
#                       bitmesini beklemez (K-22); yanıt: islem (koruyucu-ekle | sifrele), once ve sonra (disk-sifreleme-durumu
#                       alanları), hata (Y8-10 kartı P3; temiz kontrol noktasına dönüş geri alır)
#   disk-korumasi-ac    YALNIZ MİSAFİRDE (Misafir-Engeli). Tam şifrelenmiş C: biriminin korumasını açar (K-22); yanıt: hata
#   disk-sifreleme-durumu  YALNIZ MİSAFİRDE. C: biriminin durumu, yalnız okur: birim (FullyEncrypted ...), koruma (On, Off), yuzde,
#                       koruyucu (yalnız tür adları: Tpm ...; yok)
#   disk-degeri         programın okuduğu Windows değeri (System.Volume.BitLockerProtection), yalnız okur: deger (1: koruma açık)
#   gunluk-satirlari    yol, desen, enFazla: desene uyan satırlar (uzun belirteçler *** ile maskelenir)
#   veri-olcum          C:\ProgramData\IlkAdim bayt ve dosya sayısı, pg/PG_VERSION zamanı, postmaster.pid ve ilk çalıştırma işareti
#   kume-durumu         pgControldata, kume, pgLog, nobetciLog (hepsi isteğe bağlı; varsayılan kurulu ürünün yerleri): kumeDurumu (pg_controldata
#                       "Database cluster state"), pg.log'da son başlatmadan bu yana hizliKapanis, temizKapanis, kurtarma satır sayıları ve
#                       baslatma, postmasterPidVar, nobetci (yardımcının günlüğünde son "basladi" satırından itibaren en çok 40 satır;
#                       "basladi" yoksa boş) (Y7-6 kartı G3, G14; K-5, K-9)
#   dis-olcum           54480, 54481, 54482, 9333 portları, IlkAdim / ilkadim-nobetci / postgres / postgrest süreç sayıları, numaraları, başlama zamanları ve toplam belleği, bu
#                       süreçlerin dinlediği TCP adresleri, %APPDATA% altında IlkAdim ve Electron klasörleri
#   guvenlik-olcum      güvenlik duvarı kuralları (program yolunda IlkAdim, postgres ya da postgrest geçen)
#   hesap-ac            ad, parola: yönetici OLMAYAN yerel hesap (Users grubu) açar (K-8; parola hiçbir çıktıya yazılmaz)
#   otomatik-oturum     ad, parola: Winlogon otomatik oturum açmayı bu hesaba çevirir (K-8; temiz kontrol noktasına dönüş geri alır)
#   yeniden-baslat      3 sn gecikmeli yeniden başlatma (oturum kopabilir; sonucu yalnız tavsiyedir)
#   surec-durdur        adlar: ada göre süreç sonlandırır
#   durdur              sürücü (misafir-surucu) ve örnekleyici (surec-izle) süreçlerini durdurur, adım klasörünü (adim\) siler, IlkAdimD5b-* görevlerini kaldırır
param([string]$Komut = '', [string]$Parametre = '')
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
# Uzak oturumda konsol tutamacı yoktur; kod sayfası ayarı orada hata verebilir ve gereksizdir.
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'

$hatalar = New-Object System.Collections.Generic.List[string]
$Kok = 'C:\IlkAdimDeneme'
$GorevOnEki = 'IlkAdimD5b-'
$VeriKoku = 'C:\ProgramData\IlkAdim'
# Varsayılan terminal ayarı (K-YW-40 a): kullanıcı başına kayıt anahtarı ve hedef kimlik. {B23D10C0-...} Windows Konsol Ana Bilgisayarıdır (klasik conhost);
# Windows Terminal'in kendi kimliği farklıdır ve "Windows karar versin" ayarı sıfırlardan oluşan kimliktir.
$VarsayilanTerminalAnahtari = 'HKCU:\Console\%%Startup'
$KlasikKonsolKimligi = '{B23D10C0-E52E-411E-9D5B-C09FDF709C7D}'
# Y8-6 kartı P2: kurulum klasörü, güncelleme önbelleği (electron-updater), Başlat menüsü kısayolu, kaldırıcı ve K-16'nın nişan klasörü.
# Kurulum kullanıcı başınadır: yollar komutu çalıştıran hesabın %LOCALAPPDATA% / %APPDATA% klasöründedir (boşsa kök de boş kalır).
$YerelVeri = [string]$env:LOCALAPPDATA
$KurulumKoku = ''
$OnbellekKoku = ''
if ($YerelVeri -ne '') {
    $KurulumKoku = $YerelVeri.TrimEnd('\') + '\Programs\IlkAdim'
    $OnbellekKoku = $YerelVeri.TrimEnd('\') + '\ilkadim-updater'
}
$BaslatKisayolu = ''
if ([string]$env:APPDATA -ne '') { $BaslatKisayolu = ([string]$env:APPDATA).TrimEnd('\') + '\Microsoft\Windows\Start Menu\Programs\IlkAdim.lnk' }
$KaldiriciKaynagi = 'Uninstall IlkAdim.exe'
$KaldiriciKopyasi = 'IlkAdimKaldirici.exe'
$BaskaKok = 'C:\Users\Public\baska'
# klasor-ozet yalnız bu köklerin altını okur.
$OzetKokleri = @($VeriKoku, $Kok, $KurulumKoku, $OnbellekKoku, $BaskaKok)
# saat-ilerlet ve ag'ın durdurup değiştirdiği saat eşitleme hizmetleri (Hyper-V zaman eşitlemesi ve Windows Saati).
$EsitlemeHizmetleri = @('vmictimesync', 'w32time')

# ---- Ortak yardımcılar ----

function Dene {
    # Bloğu çalıştırır; hata olursa "hatalar" dizisine yazar ve $null döndürür (hiçbir hata akışa sızmaz).
    param([string]$Ad, [scriptblock]$Blok)
    try {
        return (& $Blok)
    } catch {
        [void]$hatalar.Add(('{0}: {1}' -f $Ad, (($_.Exception.Message -replace '\s+', ' ').Trim())))
        return $null
    }
}

function Ozellik {
    # Nesnede özellik yoksa StrictMode hata verir; bu yardımcı yoksa $null döndürür.
    param($Nesne, [string]$Ad)
    if ($null -eq $Nesne) { return $null }
    $ozellik = $Nesne.PSObject.Properties[$Ad]
    if ($null -eq $ozellik) { return $null }
    return $ozellik.Value
}

function Param-Al {
    # Girdi nesnesinden parametre okur; yoksa ya da null ise varsayılanı döndürür. Dizi dönerse çağıran @(...) ile sarmalar.
    param($Nesne, [string]$Ad, $Varsayilan = $null)
    $deger = Ozellik $Nesne $Ad
    if ($null -eq $deger) { return $Varsayilan }
    return $deger
}

function Metin-Kisalt {
    # Boşlukları teke indirir ve en çok En karaktere keser.
    param($Metin, [int]$En = 200)
    $m = ([string]$Metin -replace '\s+', ' ').Trim()
    if ($m.Length -gt $En) { $m = $m.Substring(0, $En) }
    return $m
}

function Maskele {
    # JWT biçimli ve 40+ karakterlik uzun belirteçleri *** ile değiştirir (günlük satırları için; dosya adları 40 karakteri aşmaz).
    param([string]$Metin)
    $m = [regex]::Replace($Metin, 'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}', '***')
    $m = [regex]::Replace($m, '[A-Za-z0-9+/_=-]{40,}', '***')
    return $m
}

function Zaman-Metni {
    param([DateTime]$Zaman)
    return $Zaman.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'")
}

function Dis-Calistir {
    # Yerel (native) komutu çalıştırır; hata çıktısı akışa sızmaz, çıkış kodu ve birleşik metin döner.
    param([string]$Exe, [string[]]$Arguman = @())
    $onceki = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $metin = ((& $Exe @Arguman 2>&1) | ForEach-Object { [string]$_ }) -join "`n"
        $kod = Get-Variable -Name LASTEXITCODE -Scope Global -ValueOnly -ErrorAction SilentlyContinue
        if ($null -eq $kod) { $kod = 0 }
        return [pscustomobject]@{ Kod = [int]$kod; Metin = [string]$metin }
    } catch {
        return [pscustomobject]@{ Kod = -1; Metin = [string]$_.Exception.Message }
    } finally {
        $ErrorActionPreference = $onceki
    }
}

function Klasor-Olc {
    # Klasörün toplam bayt ve dosya sayısı. Erişilemeyen alt klasörler atlanır.
    param([string]$Yol)
    $bayt = [long]0
    $dosya = 0
    if ([string]::IsNullOrEmpty($Yol) -or (-not [System.IO.Directory]::Exists($Yol))) {
        return [pscustomobject]@{ Var = $false; Bayt = [long]0; Dosya = 0 }
    }
    $kuyruk = New-Object System.Collections.Generic.Queue[string]
    $kuyruk.Enqueue($Yol)
    while ($kuyruk.Count -gt 0) {
        $klasor = $kuyruk.Dequeue()
        try {
            foreach ($f in [System.IO.Directory]::EnumerateFiles($klasor)) {
                try { $bayt += [long](New-Object System.IO.FileInfo($f)).Length; $dosya++ } catch { }
            }
            foreach ($a in [System.IO.Directory]::EnumerateDirectories($klasor)) { $kuyruk.Enqueue($a) }
        } catch { }
    }
    return [pscustomobject]@{ Var = $true; Bayt = $bayt; Dosya = $dosya }
}

function Port-Acik-Mi {
    param([int]$Port)
    $istemci = New-Object System.Net.Sockets.TcpClient
    try {
        $sonuc = $istemci.BeginConnect('127.0.0.1', $Port, $null, $null)
        if ($sonuc.AsyncWaitHandle.WaitOne(700)) {
            try { $istemci.EndConnect($sonuc); return $true } catch { return $false }
        }
        return $false
    } catch {
        return $false
    } finally {
        $istemci.Close()
    }
}

# ---- Misafir ölçütü (Y7-10 kartı G4) ----

function Misafir-Engeli-Hesapla {
    # Saf işlev: saati ve ağı değiştiren komutlar yalnız üç ölçüt BİRLİKTE sağlanınca bir şey yapar. Boş dize: misafir; değilse
    # sağlanmayan ölçütlerin adları. Ölçütler: (1) bilgisayar adı sanal makinenin sabit adı ILKADIM-DENEME (vm-ortak.ps1
    # BilgisayarAdi; geliştirme bilgisayarının adı başkadır); (2) donanım modeli "Virtual Machine" (Hyper-V'nin misafire bildirdiği
    # model; fiziksel bilgisayar bunu bildirmez); (3) Hyper-V'nin YALNIZ misafire yazdığı KVP anahtarı
    # HKLM:\SOFTWARE\Microsoft\Virtual Machine\Guest\Parameters var. Biri yanlış okunsa bile öbür ikisi ana bilgisayarı ayırır.
    param([string]$BilgisayarAdi, [string]$Model, [bool]$AnahtarVar)
    $eksik = New-Object System.Collections.Generic.List[string]
    if ($BilgisayarAdi -ne 'ILKADIM-DENEME') { [void]$eksik.Add('ad') }
    if ($Model -ne 'Virtual Machine') { [void]$eksik.Add('model') }
    if (-not $AnahtarVar) { [void]$eksik.Add('kvp') }
    if ($eksik.Count -eq 0) { return '' }
    return ('misafir-degil ' + ($eksik.ToArray() -join ','))
}

function Misafir-Engeli {
    # Üç ölçütü okur (yalnız okur) ve Misafir-Engeli-Hesapla'ya verir. Okuma hatası misafir olmamak sayılır.
    try {
        $model = [string](Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction Stop).Model
        $anahtar = [bool](Test-Path -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Virtual Machine\Guest\Parameters')
        return (Misafir-Engeli-Hesapla ([string]$env:COMPUTERNAME) $model $anahtar)
    } catch {
        return 'misafir-degil okunamadi'
    }
}

function Izinli-Yol {
    # Saf işlev: yol tam yola çevrilir ("..", göreli parça çözülür); köklerden birinin kendisi ya da altındaysa tam yol, değilse $null.
    param([string]$Yol, [string[]]$Kokler)
    if ([string]::IsNullOrWhiteSpace($Yol)) { return $null }
    try { $tam = [System.IO.Path]::GetFullPath($Yol).TrimEnd('\') } catch { return $null }
    foreach ($kok in @($Kokler)) {
        $k = ([string]$kok).TrimEnd('\')
        if ($k -eq '') { continue }
        if ($tam.Equals($k, [System.StringComparison]::OrdinalIgnoreCase)) { return $tam }
        if ($tam.StartsWith($k + '\', [System.StringComparison]::OrdinalIgnoreCase)) { return $tam }
    }
    return $null
}

function Yol-Coz {
    # Saf işlev (Y8-6 kartı P2): %LOCALAPPDATA% ile başlayan yol (büyük-küçük harf ayırmadan) Yerel klasörüne çevrilir; Yerel boşsa ya da
    # yol öyle başlamıyorsa değişmez. vm-kabul.ps1 misafirin kullanıcı klasörünü bilmez.
    param([string]$Yol, [string]$Yerel)
    $on = '%LOCALAPPDATA%'
    if (($Yerel -ne '') -and $Yol.StartsWith($on, [System.StringComparison]::OrdinalIgnoreCase)) { return ($Yerel.TrimEnd('\') + $Yol.Substring($on.Length)) }
    return $Yol
}

function Dosya-Sha256 {
    # Dosyanın sha256'sı (küçük harf onaltılık); okunamazsa (açık, kilitli) 'okunamadi'.
    param([string]$Yol)
    $algoritma = [System.Security.Cryptography.SHA256]::Create()
    try {
        $akis = New-Object System.IO.FileStream($Yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        try {
            return (($algoritma.ComputeHash($akis) | ForEach-Object { $_.ToString('x2') }) -join '')
        } finally {
            $akis.Dispose()
        }
    } catch {
        return 'okunamadi'
    } finally {
        $algoritma.Dispose()
    }
}

function Klasor-Dosyalari {
    # Klasörün altındaki dosyaların göreli adları (alt klasörlerle, sıralı değil). Klasör bağlantısının (reparse point) içine inmez: K-16'da
    # veri kökündeki bağlantının hedefi veri kökünün parçası değildir. Okunamayan klasör "hatalar"a yazılır.
    param([string]$Kok)
    $adlar = New-Object System.Collections.Generic.List[string]
    $yigin = New-Object System.Collections.Generic.Stack[string]
    $yigin.Push($Kok)
    while ($yigin.Count -gt 0) {
        $dizin = New-Object System.IO.DirectoryInfo($yigin.Pop())
        try {
            foreach ($dosya in $dizin.EnumerateFiles()) { [void]$adlar.Add($dosya.FullName.Substring($Kok.Length + 1)) }
            foreach ($alt in $dizin.EnumerateDirectories()) {
                if (($alt.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -eq 0) { $yigin.Push($alt.FullName) }
            }
        } catch {
            [void]$hatalar.Add('klasor-okunamadi: ' + $dizin.FullName)
        }
    }
    return ,$adlar
}

# ---- Kurulum yeri (Y6-8 kartı A2) ----

function Yerel-Uygulama-Verisi {
    # Kullanıcının %LOCALAPPDATA% klasörü. Kullanici boşsa çağıran kimliğinki; doluysa hesabın profil yolu (Win32_UserProfile, SID ile) +
    # \AppData\Local. Bulunamazsa boş dize (K-8: standart hesabın profili ilk oturumda açılır).
    param([string]$Kullanici)
    if ([string]::IsNullOrEmpty($Kullanici)) { return [string]$env:LOCALAPPDATA }
    try {
        $sid = (New-Object System.Security.Principal.NTAccount($Kullanici)).Translate([System.Security.Principal.SecurityIdentifier]).Value
        $profil = @(Get-CimInstance -ClassName Win32_UserProfile -Filter ("SID='{0}'" -f $sid))
        if ($profil.Count -eq 0) { return '' }
        return ([string]$profil[0].LocalPath + '\AppData\Local')
    } catch {
        [void]$hatalar.Add('profil: ' + (Metin-Kisalt $_.Exception.Message 120))
        return ''
    }
}

function Kurulum-Tamam-Mi {
    # A2: %LOCALAPPDATA%\Programs\IlkAdim\IlkAdim.exe ve kaldırıcı var, kurucu süreci yok.
    param([string]$Kullanici)
    $yerel = Yerel-Uygulama-Verisi $Kullanici
    if ($yerel -eq '') { return $false }
    $klasor = $yerel + '\Programs\IlkAdim'
    if (-not [System.IO.File]::Exists($klasor + '\IlkAdim.exe')) { return $false }
    if (-not [System.IO.File]::Exists($klasor + '\Uninstall IlkAdim.exe')) { return $false }
    if (@(Get-Process -Name 'IlkAdim-Kurulum*' -ErrorAction SilentlyContinue).Count -gt 0) { return $false }
    return $true
}

function Cmd-Metni {
    # .cmd başlatıcı metnini kurar (saf işlev): satırlar CRLF ile birleşir; kullanıcı profilinin LocalAppData yolu %LOCALAPPDATA% olur
    # (Türkçe profil yolu .cmd metnine GİRMEZ). AsciiDisi true ise metin dosyaya yazılmaz.
    param([string[]]$Satirlar, [string]$YerelUygulamaVerisi)
    $metin = ((@($Satirlar) | ForEach-Object { [string]$_ }) -join "`r`n") + "`r`n"
    if (-not [string]::IsNullOrEmpty($YerelUygulamaVerisi)) {
        $metin = [regex]::Replace($metin, [regex]::Escape($YerelUygulamaVerisi), '%LOCALAPPDATA%', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    }
    $asciiDisi = [regex]::IsMatch($metin, '[^\x00-\x7F]')
    return [pscustomobject]@{ Metin = $metin; AsciiDisi = $asciiDisi }
}

# ---- Olay bekleme koşulları ----

function Kosul-Degerlendir {
    # Tek koşulu değerlendirir. tur: surec (surec: süreç adı, joker kullanılabilir), dosya (yol), klasor (yol), kurulum-tamam (kullanici),
    # uygulama-bitti (IlkAdim, ilkadim-nobetci, postgres ve postgrest süreçlerinin hiçbiri yok), gunluk (yol, desen). var=false koşulu "yok" olarak tersler
    # (varsayılan true). etiket (olay-bekle'nin döndürdüğü ad) burada okunmaz.
    param($Kosul)
    $tur = [string](Ozellik $Kosul 'tur')
    $beklenen = [bool](Param-Al $Kosul 'var' $true)
    switch ($tur) {
        'surec' {
            $surecAdi = [string](Ozellik $Kosul 'surec')
            if ($surecAdi -eq '') { return $false }
            $var = (@(Get-Process -Name $surecAdi -ErrorAction SilentlyContinue).Count -gt 0)
            return ($var -eq $beklenen)
        }
        'dosya' {
            $var = [System.IO.File]::Exists([string](Ozellik $Kosul 'yol'))
            return ($var -eq $beklenen)
        }
        'klasor' {
            $var = [System.IO.Directory]::Exists([string](Ozellik $Kosul 'yol'))
            return ($var -eq $beklenen)
        }
        'kurulum-tamam' {
            return ((Kurulum-Tamam-Mi ([string](Param-Al $Kosul 'kullanici' ''))) -eq $beklenen)
        }
        'uygulama-bitti' {
            $surecVar = (@(Get-Process -Name @('IlkAdim', 'ilkadim-nobetci', 'postgres', 'postgrest') -ErrorAction SilentlyContinue).Count -gt 0)
            return ((-not $surecVar) -eq $beklenen)
        }
        'gunluk' {
            $yol = [string](Ozellik $Kosul 'yol')
            $desen = [string](Ozellik $Kosul 'desen')
            $bulundu = $false
            if (($yol -ne '') -and ($desen -ne '') -and [System.IO.File]::Exists($yol)) {
                $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                try {
                    $okuyucu = New-Object System.IO.StreamReader($akis, [System.Text.Encoding]::UTF8)
                    $bulundu = [regex]::IsMatch($okuyucu.ReadToEnd(), $desen, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
                } finally {
                    $akis.Dispose()
                }
            }
            return ($bulundu -eq $beklenen)
        }
        default {
            [void]$hatalar.Add('bilinmeyen-kosul: ' + $tur)
            return $false
        }
    }
}

# ---- Alt komutlar ----

function Komut-Oturum {
    # sonAcilis (Win32_OperatingSystem.LastBootUpTime, UTC): koşum aracı yeniden başlatmayı bu değerin değişmesiyle de doğrular.
    $sistem = Dene 'sistem' { Get-CimInstance -ClassName Win32_ComputerSystem }
    $isletim = Dene 'isletim' { Get-CimInstance -ClassName Win32_OperatingSystem }
    $kimlik = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $asil = New-Object System.Security.Principal.WindowsPrincipal($kimlik)
    $sonAcilis = ''
    $acilisZamani = Ozellik $isletim 'LastBootUpTime'
    if ($null -ne $acilisZamani) { $sonAcilis = Zaman-Metni ([DateTime]$acilisZamani) }
    # oturumNo: konsol kullanıcısına ait explorer.exe'nin oturum numarası (yoksa 0). K-5 bu oturumun kapandığını izler.
    $konsolKullanici = [string](Ozellik $sistem 'UserName')
    $oturumNo = Dene 'oturum-no' {
        $no = 0
        foreach ($p in @(Get-CimInstance -ClassName Win32_Process -Filter "Name='explorer.exe'")) {
            $sahip = Invoke-CimMethod -InputObject $p -MethodName GetOwner
            if (('{0}\{1}' -f $sahip.Domain, $sahip.User) -ieq $konsolKullanici) { $no = [int]$p.SessionId; break }
        }
        $no
    }
    if ($null -eq $oturumNo) { $oturumNo = 0 }
    return [ordered]@{
        oturumNo   = [int]$oturumNo
        kullanici  = $konsolKullanici
        kimlik     = [string]$kimlik.Name
        yonetici   = [bool]$asil.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
        bilgisayar = [string]$env:COMPUTERNAME
        saat       = Zaman-Metni ([DateTime]::UtcNow)
        sonAcilis  = $sonAcilis
    }
}

function Varsayilan-Terminal-Oku {
    # Varsayılan terminal ayarı { console, terminal }: HKCU:\Console\%%Startup altındaki DelegationConsole ve DelegationTerminal değerleri. Anahtar ya da değer yoksa ilgili
    # alan null olur: YOKLUK hata değildir ve hatalar dizisine yazılmaz; yalnız gerçek bir okuma istisnası yazılır.
    $sonuc = [ordered]@{ console = $null; terminal = $null }
    $var = Dene 'varsayilan-terminal-anahtar-var' { Test-Path -LiteralPath $VarsayilanTerminalAnahtari }
    if ($true -ne $var) { return $sonuc }
    $ozellikler = Dene 'varsayilan-terminal-oku' { Get-ItemProperty -LiteralPath $VarsayilanTerminalAnahtari -ErrorAction Stop }
    $konsol = Ozellik $ozellikler 'DelegationConsole'
    $terminal = Ozellik $ozellikler 'DelegationTerminal'
    if ($null -ne $konsol) { $sonuc['console'] = [string]$konsol }
    if ($null -ne $terminal) { $sonuc['terminal'] = [string]$terminal }
    return $sonuc
}

function Varsayilan-Terminal-Ayarla {
    # K-YW-40 a: varsayılan terminal klasik konsola (Windows Konsol Ana Bilgisayarı) çevrilir. S1 ilk koşusunda varsayılan terminal Windows Terminal idi: -WindowStyle Hidden
    # verilen konsollar denemenin pencere kaydında GÖRÜNÜR Windows Terminal penceresi olarak listelendi ve kurulum adımında başlatıcı pencere ön plana hiç geçmedi (ölçüldü);
    # klasik konsolun gizli pencereyi gerçekten gizlemesi ve ertelenmiş UAC istemini önlemesi ÖLÇÜLECEKTİR. Ayar YENİ başlayan konsol süreçlerine uygulanır: görevler (kurulum,
    # uygulama, sürücü) bu çağrıdan SONRA başlar. Önce değerler okunur,
    # anahtar yoksa yaratılır (var olan anahtara New-Item -Force UYGULANMAZ: sağlayıcı anahtarı değerleriyle yeniden yaratır), iki değer REG_SZ yazılır ve yeniden okunur.
    # Başka kayıt değeri yazılmaz ve geri alma yoktur (temiz kontrol noktasına dönüş siler). Döner: { once, sonra, yazildi } (yazildi: iki değer de hedef kimlik mi).
    $once = Varsayilan-Terminal-Oku
    $anahtarHazir = Dene 'varsayilan-terminal-anahtar' {
        if (-not (Test-Path -LiteralPath $VarsayilanTerminalAnahtari)) { [void](New-Item -Path $VarsayilanTerminalAnahtari) }
        $true
    }
    if ($true -eq $anahtarHazir) {
        foreach ($degerAdi in @('DelegationConsole', 'DelegationTerminal')) {
            [void](Dene ('varsayilan-terminal-yaz ' + $degerAdi) {
                [void](New-ItemProperty -LiteralPath $VarsayilanTerminalAnahtari -Name $degerAdi -Value $KlasikKonsolKimligi -PropertyType String -Force)
                $true
            })
        }
    }
    $sonra = Varsayilan-Terminal-Oku
    $yazildi = (([string]$sonra['console'] -eq $KlasikKonsolKimligi) -and ([string]$sonra['terminal'] -eq $KlasikKonsolKimligi))
    return [ordered]@{ once = $once; sonra = $sonra; yazildi = $yazildi }
}

function OneDrive-Durdur {
    # T4 (D5b-3): misafirin ilk oturumunda OneDrive penceresi (süreç OneDrive, başlık Microsoft OneDrive) odağı alır ve güncelleme iletişim kutusuna giden Enter'ları engeller (S2'de ölçüldü).
    # Çalışan OneDrive süreçleri sonlandırılır ve HKCU:\Software\Microsoft\Windows\CurrentVersion\Run altındaki OneDrive değeri (varsa) silinir; başka süreç ve başka kayıt değeri DOKUNULMAZ.
    # YOKLUK hata değildir (süreç ya da değer yoksa hata yazılmaz); yalnız gerçek bir istisna hata alanına ve hatalar dizisine yazılır, hiçbir hata akışa sızmaz. temiz kontrol noktasına dönüş geri alır.
    # Döner: { surecVardi, durduruldu (durdurulan OneDrive süreci sayısı), runDegeriVardi, runSilindi (değer silindikten sonra yeniden okunup yok mu), hata }.
    $sonuc = [ordered]@{ surecVardi = $false; durduruldu = 0; runDegeriVardi = $false; runSilindi = $false; hata = '' }
    $iletiler = New-Object System.Collections.Generic.List[string]
    try {
        foreach ($surec in @(Get-Process -Name 'OneDrive' -ErrorAction SilentlyContinue)) {
            $sonuc['surecVardi'] = $true
            try {
                Stop-Process -Id $surec.Id -Force -ErrorAction Stop
                $sonuc['durduruldu'] = [int]$sonuc['durduruldu'] + 1
            } catch {
                [void]$iletiler.Add('surec-durdur: ' + (Metin-Kisalt $_.Exception.Message 120))
            }
        }
    } catch {
        [void]$iletiler.Add('surec-listele: ' + (Metin-Kisalt $_.Exception.Message 120))
    }
    $runAnahtari = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
    try {
        $anahtar = Get-Item -LiteralPath $runAnahtari -ErrorAction SilentlyContinue
        if ($null -ne $anahtar) {
            if ($null -ne $anahtar.GetValue('OneDrive')) {
                $sonuc['runDegeriVardi'] = $true
                Remove-ItemProperty -LiteralPath $runAnahtari -Name 'OneDrive' -ErrorAction Stop
                $sonra = Get-Item -LiteralPath $runAnahtari -ErrorAction SilentlyContinue
                $sonuc['runSilindi'] = (($null -ne $sonra) -and ($null -eq $sonra.GetValue('OneDrive')))
            }
        }
    } catch {
        [void]$iletiler.Add('run-degeri: ' + (Metin-Kisalt $_.Exception.Message 120))
    }
    if ($iletiler.Count -gt 0) {
        $sonuc['hata'] = ($iletiler.ToArray() -join '; ')
        [void]$hatalar.Add('onedrive-durdur: ' + [string]$sonuc['hata'])
    }
    return $sonuc
}

function Komut-Hazirlik {
    # Ekran ve uyku zaman aşımları kapatılır (kara kare önlemi; sanal makine temiz kontrol noktasına dönünce geri alınır), klasörler açılır, varsayılan terminal klasik
    # konsola çevrilir (Varsayilan-Terminal-Ayarla; yanıtta varsayilanTerminal) ve çalışan OneDrive süreci durdurulup Run altındaki OneDrive değeri silinir (OneDrive-Durdur; yanıtta oneDrive).
    $guc = New-Object System.Collections.Generic.List[object]
    foreach ($ayar in @('monitor-timeout-ac', 'standby-timeout-ac', 'monitor-timeout-dc', 'standby-timeout-dc')) {
        $cikti = Dis-Calistir 'powercfg.exe' @('/change', $ayar, '0')
        [void]$guc.Add([ordered]@{ ayar = $ayar; kod = $cikti.Kod })
    }
    $klasorler = New-Object System.Collections.Generic.List[string]
    foreach ($ad in @('besleme', 'adim', 'durum', 'yedek')) {
        $yol = $Kok + '\' + $ad
        $olustu = Dene ('klasor ' + $ad) { [void][System.IO.Directory]::CreateDirectory($yol); $true }
        if ($true -eq $olustu) { [void]$klasorler.Add($yol) }
    }
    # K-8: sürücü ve başlatıcılar standart hesabın oturumunda da koşar; Users grubu (S-1-5-32-545) adım ve durum klasörlerine yazabilmeli.
    $izin = Dis-Calistir 'icacls.exe' @($Kok, '/grant', '*S-1-5-32-545:(OI)(CI)M')
    $varsayilanTerminal = Varsayilan-Terminal-Ayarla
    $oneDrive = OneDrive-Durdur
    return [ordered]@{
        klasorler          = @($klasorler)
        kullanicilarIzinKodu = $izin.Kod
        powercfg           = $guc.ToArray()
        varsayilanTerminal = $varsayilanTerminal
        oneDrive           = $oneDrive
        kullanici          = [string][System.Security.Principal.WindowsIdentity]::GetCurrent().Name
        t0                 = Zaman-Metni ([DateTime]::UtcNow)
    }
}

function Komut-GorevKaydet {
    $ad = [string](Ozellik $Girdi 'ad')
    $calistir = [string](Ozellik $Girdi 'calistir')
    $arguman = [string](Param-Al $Girdi 'arguman' '')
    $seviye = [string](Param-Al $Girdi 'seviye' 'Limited')
    if ($seviye -ne 'Highest') { $seviye = 'Limited' }
    $tamAd = $GorevOnEki + $ad
    $sonuc = [ordered]@{ kaydedildi = $false; gorev = $tamAd; seviye = $seviye; hata = '' }
    try {
        if (($ad -notmatch '^[A-Za-z0-9._-]+$') -or ($calistir -eq '')) { throw 'gorev-parametresi-gecersiz' }
        $kimlik = [string](Param-Al $Girdi 'kullanici' '')
        if ($kimlik -eq '') { $kimlik = [string][System.Security.Principal.WindowsIdentity]::GetCurrent().Name }
        if ($arguman -eq '') {
            $eylem = New-ScheduledTaskAction -Execute $calistir
        } else {
            $eylem = New-ScheduledTaskAction -Execute $calistir -Argument $arguman
        }
        if ($kimlik -ieq 'SYSTEM') {
            # Oturum 0'da koşar: kullanıcının oturumu kapanınca sonlanmaz (K-5 süreç örnekleyicisi).
            $sorumlu = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
            $sonuc['seviye'] = 'Highest'
        } else {
            $sorumlu = New-ScheduledTaskPrincipal -UserId $kimlik -LogonType Interactive -RunLevel $seviye
        }
        $ayarlar = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 3)
        $gorev = New-ScheduledTask -Action $eylem -Principal $sorumlu -Settings $ayarlar
        [void](Register-ScheduledTask -TaskName $tamAd -InputObject $gorev -Force)
        $sonuc['kaydedildi'] = $true
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-GorevBaslat {
    $tamAd = $GorevOnEki + [string](Ozellik $Girdi 'ad')
    $sonuc = [ordered]@{ baslatildi = $false; gorev = $tamAd; hata = '' }
    try {
        Start-ScheduledTask -TaskName $tamAd
        $sonuc['baslatildi'] = $true
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-GorevDurum {
    $tamAd = $GorevOnEki + [string](Ozellik $Girdi 'ad')
    $sonuc = [ordered]@{ var = $false; gorev = $tamAd; durum = $null; sonSonuc = $null; sonCalisma = $null }
    $gorev = Dene 'gorev-durum' { Get-ScheduledTask -TaskName $tamAd }
    if ($null -ne $gorev) {
        $sonuc['var'] = $true
        $sonuc['durum'] = [string]$gorev.State
        $bilgi = Dene 'gorev-bilgi' { Get-ScheduledTaskInfo -TaskName $tamAd }
        if ($null -ne $bilgi) {
            $sonuc['sonSonuc'] = [long]$bilgi.LastTaskResult
            $sonuc['sonCalisma'] = Zaman-Metni ([DateTime]$bilgi.LastRunTime)
        }
    }
    return $sonuc
}

function Komut-GorevSil {
    $hepsi = [bool](Param-Al $Girdi 'hepsi' $false)
    $adlar = New-Object System.Collections.Generic.List[string]
    if ($hepsi) {
        foreach ($g in @(Dene 'gorev-liste' { Get-ScheduledTask | Where-Object { $_.TaskName -like ($GorevOnEki + '*') } })) {
            if ($null -ne $g) { [void]$adlar.Add([string]$g.TaskName) }
        }
    } else {
        [void]$adlar.Add($GorevOnEki + [string](Ozellik $Girdi 'ad'))
    }
    $silinen = 0
    foreach ($tamAd in $adlar) {
        try { Stop-ScheduledTask -TaskName $tamAd -ErrorAction SilentlyContinue } catch { }
        try {
            Unregister-ScheduledTask -TaskName $tamAd -Confirm:$false -ErrorAction Stop
            $silinen++
        } catch {
            [void]$hatalar.Add(('gorev-sil {0}: {1}' -f $tamAd, (Metin-Kisalt $_.Exception.Message 100)))
        }
    }
    return [ordered]@{ silinen = $silinen; istenen = $adlar.Count }
}

function Komut-CmdYaz {
    $dosya = [string](Ozellik $Girdi 'dosya')
    $sonuc = [ordered]@{ yazildi = $false; yol = ''; bayt = 0; hata = '' }
    if ($dosya -notmatch '^[A-Za-z0-9._-]+\.cmd$') {
        $sonuc['hata'] = 'cmd-adi-gecersiz'
        return $sonuc
    }
    $yol = $Kok + '\durum\' + $dosya
    $sonuc['yol'] = $yol
    $metin = Cmd-Metni @(Param-Al $Girdi 'satirlar' @()) ([string]$env:LOCALAPPDATA)
    if ($metin.AsciiDisi) {
        $sonuc['hata'] = 'ascii-disi-karakter'
        return $sonuc
    }
    [void][System.IO.Directory]::CreateDirectory($Kok + '\durum')
    [System.IO.File]::WriteAllText($yol, $metin.Metin, [System.Text.Encoding]::ASCII)
    $sonuc['yazildi'] = $true
    $sonuc['bayt'] = [int]$metin.Metin.Length
    return $sonuc
}

function Komut-OlayBekle {
    $kosullar = @(Param-Al $Girdi 'kosullar' @())
    $sure = [int](Param-Al $Girdi 'sureSn' 30)
    if ($sure -gt 900) { $sure = 900 }
    if ($sure -lt 1) { $sure = 1 }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $tetik = ''
    while ($true) {
        foreach ($kosul in $kosullar) {
            $saglandi = $false
            try {
                $saglandi = [bool](Kosul-Degerlendir $kosul)
            } catch {
                [void]$hatalar.Add('kosul: ' + (Metin-Kisalt $_.Exception.Message 120))
            }
            if ($saglandi) {
                $tetik = [string](Param-Al $kosul 'etiket' ([string](Ozellik $kosul 'tur')))
                break
            }
        }
        if ($tetik -ne '') { break }
        if ($saat.Elapsed.TotalSeconds -ge $sure) { $tetik = 'zaman-asimi'; break }
        Start-Sleep -Milliseconds 1000
    }
    return [ordered]@{ tetiklenen = $tetik; gecenMs = [long]$saat.ElapsedMilliseconds }
}

function Komut-DosyaOku {
    $yol = [string](Ozellik $Girdi 'yol')
    $enFazla = [long](Param-Al $Girdi 'enFazlaBayt' 262144)
    $bas = ([string](Param-Al $Girdi 'bas' 'bas') -ne 'son')
    $ozet = [bool](Param-Al $Girdi 'ozet' $false)
    $sonuc = [ordered]@{ var = $false; bayt = [long]0; okunan = [long]0; base64 = ''; zaman = $null }
    if (($yol -eq '') -or (-not [System.IO.File]::Exists($yol))) { return $sonuc }
    if ($ozet) {
        # Bütün dosyanın özeti (koşucu indirdiği baytların aynı olduğunu bununla doğrular; Y7-10 kartı P3).
        $ozetAkisi = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        $algoritma = [System.Security.Cryptography.SHA256]::Create()
        try {
            $sonuc['sha256'] = (($algoritma.ComputeHash($ozetAkisi) | ForEach-Object { $_.ToString('x2') }) -join '')
        } finally {
            $algoritma.Dispose()
            $ozetAkisi.Dispose()
        }
    }
    $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $uzunluk = [long]$akis.Length
        $oku = [Math]::Min($enFazla, $uzunluk)
        if (-not $bas) { [void]$akis.Seek([long]($uzunluk - $oku), [System.IO.SeekOrigin]::Begin) }
        $tampon = New-Object byte[] ([int]$oku)
        $toplam = 0
        while ($toplam -lt $oku) {
            $n = $akis.Read($tampon, $toplam, ([int]$oku - $toplam))
            if ($n -le 0) { break }
            $toplam += $n
        }
        $sonuc['var'] = $true
        $sonuc['bayt'] = $uzunluk
        $sonuc['okunan'] = [long]$toplam
        $sonuc['base64'] = [Convert]::ToBase64String($tampon, 0, $toplam)
        $sonuc['zaman'] = Zaman-Metni ((New-Object System.IO.FileInfo($yol)).LastWriteTimeUtc)
    } finally {
        $akis.Dispose()
    }
    return $sonuc
}

function Komut-GunlukSatirlari {
    $yol = [string](Ozellik $Girdi 'yol')
    $desen = [string](Param-Al $Girdi 'desen' '.')
    $enFazla = [int](Param-Al $Girdi 'enFazla' 60)
    $sonuc = [ordered]@{ var = $false; toplamSatir = 0; eslesen = 0; satirlar = @() }
    if (($yol -eq '') -or (-not [System.IO.File]::Exists($yol))) { return $sonuc }
    $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $okuyucu = New-Object System.IO.StreamReader($akis, [System.Text.Encoding]::UTF8)
        $tumu = $okuyucu.ReadToEnd()
    } finally {
        $akis.Dispose()
    }
    $satirlar = @($tumu -split "`r?`n" | Where-Object { $_ -ne '' })
    $secilen = @($satirlar | Where-Object { [regex]::IsMatch($_, $desen, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase) })
    $sonuc['var'] = $true
    $sonuc['toplamSatir'] = $satirlar.Count
    $sonuc['eslesen'] = $secilen.Count
    $son = @($secilen | Select-Object -Last $enFazla | ForEach-Object { Metin-Kisalt (Maskele ([string]$_)) 300 })
    $sonuc['satirlar'] = $son
    return $sonuc
}

function Komut-VeriOlcum {
    $boyut = Klasor-Olc $VeriKoku
    $pgSurum = $VeriKoku + '\pg\PG_VERSION'
    $pgZamani = $null
    if ([System.IO.File]::Exists($pgSurum)) { $pgZamani = Zaman-Metni ((New-Object System.IO.FileInfo($pgSurum)).LastWriteTimeUtc) }
    $gunlukler = Dene 'gunluk-adlari' { @(Get-ChildItem -LiteralPath ($VeriKoku + '\gunluk') -File -ErrorAction Stop | ForEach-Object { $_.Name }) }
    return [ordered]@{
        veriKoku        = $VeriKoku
        var             = [bool]$boyut.Var
        bayt            = [long]$boyut.Bayt
        dosyaSayisi     = [int]$boyut.Dosya
        pgVersionVar    = [System.IO.File]::Exists($pgSurum)
        pgVersionZamani = $pgZamani
        postmasterPidVar = [System.IO.File]::Exists($VeriKoku + '\pg\postmaster.pid')
        isaretVar       = [System.IO.File]::Exists($VeriKoku + '\calisma\ilk-calistirma-bitti.json')
        gunlukDosyalari = @($gunlukler | Where-Object { $null -ne $_ })
    }
}

function Komut-KumeDurumu {
    # Y7-6 kartı G3, G14 (K-5, K-9): kurulu ürünün kümesi PostgreSQL'in kendi kaydıyla, program yeniden açılmadan önce okunur.
    # kumeDurumu: pg_controldata'nın "Database cluster state" değeri (ikililerde ileti çevirisi yok: metin İngilizce); okunamazsa
    # null ve neden "hatalar"da. pg.log'da SON "starting PostgreSQL" satırından bu yana hizliKapanis ("received fast shutdown
    # request"), temizKapanis ("database system is shut down"), kurtarma ("automatic recovery in progress") satır sayıları;
    # baslatma: başlatma satırı sayısı (0: günlük yok ya da boş). nobetci: yardımcının günlüğünde SON "basladi" satırından
    # (dahil) itibaren en çok 40 satır (son 40; "basladi" yoksa boş). Yollar
    # varsayılan olarak kurulu ürünün yerleridir (pg_controldata kullanıcının %LOCALAPPDATA%\Programs\IlkAdim\resources
    # altında); parametreyle değişir (kartın P5-4 ana makine sınaması geçici klasörle çağırır). Yalnız okur.
    $yerel = Yerel-Uygulama-Verisi ''
    $exe = [string](Param-Al $Girdi 'pgControldata' ($yerel + '\Programs\IlkAdim\resources\postgresql\bin\pg_controldata.exe'))
    $kume = [string](Param-Al $Girdi 'kume' ($VeriKoku + '\pg'))
    $pgLog = [string](Param-Al $Girdi 'pgLog' ($VeriKoku + '\gunluk\pg.log'))
    $nobetciLog = [string](Param-Al $Girdi 'nobetciLog' ($VeriKoku + '\gunluk\nobetci.log'))
    $sonuc = [ordered]@{
        kumeDurumu       = $null
        hizliKapanis     = 0
        temizKapanis     = 0
        kurtarma         = 0
        baslatma         = 0
        postmasterPidVar = [System.IO.File]::Exists($kume + '\postmaster.pid')
        nobetci          = [object[]]@()
    }
    if ([System.IO.File]::Exists($exe)) {
        $cikti = Dis-Calistir $exe @('-D', $kume)
        $eslesme = [regex]::Match($cikti.Metin, 'Database cluster state:\s*([^\r\n]+)')
        if ($cikti.Kod -ne 0) { [void]$hatalar.Add('pg_controldata kod=' + $cikti.Kod) }
        elseif (-not $eslesme.Success) { [void]$hatalar.Add('pg_controldata durum-satiri-yok') }
        else { $sonuc['kumeDurumu'] = $eslesme.Groups[1].Value.Trim() }
    } else {
        [void]$hatalar.Add('pg_controldata-yok')
    }
    if ([System.IO.File]::Exists($pgLog)) {
        $akis = New-Object System.IO.FileStream($pgLog, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        try {
            $metin = (New-Object System.IO.StreamReader($akis, [System.Text.Encoding]::UTF8)).ReadToEnd()
        } finally {
            $akis.Dispose()
        }
        $satirlar = @($metin -split "`r?`n")
        $bas = 0
        for ($i = 0; $i -lt $satirlar.Count; $i++) {
            if ($satirlar[$i] -match 'starting PostgreSQL') { $bas = $i; $sonuc['baslatma'] = [int]$sonuc['baslatma'] + 1 }
        }
        for ($i = $bas; $i -lt $satirlar.Count; $i++) {
            if ($satirlar[$i] -match 'received fast shutdown request') { $sonuc['hizliKapanis'] = [int]$sonuc['hizliKapanis'] + 1 }
            if ($satirlar[$i] -match 'database system is shut down') { $sonuc['temizKapanis'] = [int]$sonuc['temizKapanis'] + 1 }
            if ($satirlar[$i] -match 'automatic recovery in progress') { $sonuc['kurtarma'] = [int]$sonuc['kurtarma'] + 1 }
        }
    }
    if ([System.IO.File]::Exists($nobetciLog)) {
        $akis = New-Object System.IO.FileStream($nobetciLog, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        try {
            $metin = (New-Object System.IO.StreamReader($akis, [System.Text.Encoding]::UTF8)).ReadToEnd()
        } finally {
            $akis.Dispose()
        }
        # Yalnız bu açılışın kaydı: yardımcı her açılışta bir "basladi" satırı yazar; önceki açılışların boru-yazildi / pid-kalkti
        # satırları (K-9'un ilk yarısı) ölçüte girmez. "basladi" yoksa liste boştur.
        $nobetciSatirlari = @($metin -split "`r?`n" | Where-Object { $_ -ne '' })
        $sonBasladi = -1
        for ($i = 0; $i -lt $nobetciSatirlari.Count; $i++) {
            if ($nobetciSatirlari[$i] -match '^\S+\sbasladi(\s|$)') { $sonBasladi = $i }
        }
        if ($sonBasladi -ge 0) {
            $sonuc['nobetci'] = [object[]]@($nobetciSatirlari[$sonBasladi..($nobetciSatirlari.Count - 1)] | Select-Object -Last 40)
        }
    }
    return $sonuc
}

function Surec-Baslangici($Surec) {
    # Sürecin başlama anı: UTC tick, metin. Okunamazsa (erişim reddi) $null döner; süreç listeden düşmez, K-6 ölçütü geçmez.
    try {
        $an = $Surec.StartTime
        if ($null -eq $an) { return $null }
        return [string]$an.ToUniversalTime().Ticks
    } catch { return $null }
}

function Komut-DisOlcum {
    # Portlar: 54480, 54481, 54482 paketli uygulamanın sabit portları, 9333 K-7'nin yasak hata ayıklama portu. dinleyenler: IlkAdim,
    # postgres ve postgrest süreçlerinin dinlediği TCP adresleri (K-2: hepsi 127.0.0.1). bellekMB: bu süreçlerin çalışma kümesi toplamı (K-4).
    $portlar = [ordered]@{}
    foreach ($port in @(54480, 54481, 54482, 9333)) { $portlar[[string]$port] = Port-Acik-Mi $port }
    $surecler = [ordered]@{}
    $baslangiclar = [ordered]@{}
    $kimlikler = New-Object System.Collections.Generic.List[int]
    $bellek = [long]0
    foreach ($ad in @('IlkAdim', 'ilkadim-nobetci', 'postgres', 'postgrest')) {
        $liste = @(Get-Process -Name $ad -ErrorAction SilentlyContinue)
        $surecler[$ad] = $liste.Count
        $baslangiclar[$ad] = [object[]]@($liste | ForEach-Object { [ordered]@{ numara = [int]$_.Id; baslangic = (Surec-Baslangici $_) } })
        foreach ($s in $liste) {
            [void]$kimlikler.Add([int]$s.Id)
            $bellek += [long]$s.WorkingSet64
        }
    }
    $dinleyenler = New-Object System.Collections.Generic.List[object]
    foreach ($baglanti in @(Dene 'dinleyenler' { @(Get-NetTCPConnection -State Listen -ErrorAction Stop) })) {
        if ($null -eq $baglanti) { continue }
        if ($kimlikler.Contains([int]$baglanti.OwningProcess)) {
            [void]$dinleyenler.Add([ordered]@{ adres = [string]$baglanti.LocalAddress; port = [int]$baglanti.LocalPort; surec = [int]$baglanti.OwningProcess })
        }
    }
    $boyut = Klasor-Olc $VeriKoku
    return [ordered]@{
        portlarAcik       = $portlar
        surecSayilari     = $surecler
        surecBaslangiclari = $baslangiclar
        bellekMB          = [long][Math]::Round($bellek / 1MB)
        dinleyenler       = [object[]]$dinleyenler.ToArray()
        appDataIlkAdimYok = (-not [System.IO.Directory]::Exists([string]$env:APPDATA + '\IlkAdim'))
        appDataElectronYok = (-not [System.IO.Directory]::Exists([string]$env:APPDATA + '\Electron'))
        veriKokuBayt      = [long]$boyut.Bayt
    }
}

function Guvenlik-Duvari-Kurallari {
    # Program yolu IlkAdim, postgres ya da postgrest geçen güvenlik duvarı kuralları.
    $kurallar = New-Object System.Collections.Generic.List[object]
    $filtreler = @(Dene 'guvenlik-duvari-filtreleri' { Get-NetFirewallApplicationFilter | Where-Object { ([string]$_.Program) -match 'IlkAdim|postgres|postgrest' } })
    foreach ($filtre in $filtreler) {
        if ($null -eq $filtre) { continue }
        $kural = Dene 'guvenlik-duvari-kurali' { Get-NetFirewallRule -AssociatedNetFirewallApplicationFilter $filtre }
        if ($null -eq $kural) { continue }
        [void]$kurallar.Add([ordered]@{
            ad      = [string](Ozellik $kural 'Name')
            gorunen = [string](Ozellik $kural 'DisplayName')
            program = [string]$filtre.Program
            yon     = [string](Ozellik $kural 'Direction')
            eylem   = [string](Ozellik $kural 'Action')
            etkin   = [string](Ozellik $kural 'Enabled')
        })
    }
    return $kurallar.ToArray()
}

function Komut-GuvenlikOlcum {
    # K-2: uygulama güvenlik duvarı kuralı yaratmaz (dinleme yalnız 127.0.0.1; "erişime izin ver" penceresi çıkmaz).
    return [ordered]@{ guvenlikDuvari = [ordered]@{ kurallar = [object[]]@(Guvenlik-Duvari-Kurallari) } }
}

function Komut-HesapAc {
    # K-8 (G11): yönetici OLMAYAN yerel hesap. Grup adları yerelleşmiş olabilir: Users (S-1-5-32-545) ve Administrators (S-1-5-32-544)
    # SID ile seçilir; hesap yönetici grubuna EKLENMEZ, yanıtta yonetici=false ölçülür. Parola yalnız hesabı açmak için kullanılır.
    $ad = [string](Ozellik $Girdi 'ad')
    $parola = [string](Ozellik $Girdi 'parola')
    $sonuc = [ordered]@{ acildi = $false; yonetici = $null; hata = '' }
    try {
        if (($ad -eq '') -or ($parola.Length -lt 8)) { throw 'hesap-parametresi-gecersiz' }
        if (@(Get-LocalUser -Name $ad -ErrorAction SilentlyContinue).Count -eq 0) {
            $guvenli = ConvertTo-SecureString -String $parola -AsPlainText -Force
            [void](New-LocalUser -Name $ad -Password $guvenli -PasswordNeverExpires -AccountNeverExpires)
        }
        $kullanicilar = Get-LocalGroup -SID 'S-1-5-32-545'
        if (@(Get-LocalGroupMember -Group $kullanicilar -ErrorAction SilentlyContinue | Where-Object { $_.Name -like ('*\' + $ad) }).Count -eq 0) {
            Add-LocalGroupMember -Group $kullanicilar -Member $ad
        }
        $yoneticiler = Get-LocalGroup -SID 'S-1-5-32-544'
        $sonuc['yonetici'] = (@(Get-LocalGroupMember -Group $yoneticiler | Where-Object { $_.Name -like ('*\' + $ad) }).Count -gt 0)
        $sonuc['acildi'] = $true
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-OtomatikOturum {
    # K-8: Winlogon otomatik oturum açmayı verilen hesaba çevirir; yeniden başlatmadan sonra etkileşimli oturum o hesapla açılır.
    # Değerler temiz kontrol noktasına dönüşle geri alınır. Yanıtta parola yoktur.
    $ad = [string](Ozellik $Girdi 'ad')
    $parola = [string](Ozellik $Girdi 'parola')
    $yol = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
    $sonuc = [ordered]@{ yazildi = $false; kullanici = $null; hata = '' }
    try {
        if (($ad -eq '') -or ($parola -eq '')) { throw 'oturum-parametresi-gecersiz' }
        Set-ItemProperty -Path $yol -Name 'AutoAdminLogon' -Value '1' -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultUserName' -Value $ad -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultDomainName' -Value ([string]$env:COMPUTERNAME) -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultPassword' -Value $parola -Type String
        $sonuc['kullanici'] = [string](Get-ItemPropertyValue -Path $yol -Name 'DefaultUserName')
        $sonuc['yazildi'] = ($sonuc['kullanici'] -eq $ad)
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-YenidenBaslat {
    $hata = ''
    try {
        Start-Process -FilePath 'shutdown.exe' -ArgumentList @('/r', '/t', '3', '/f') -WindowStyle Hidden
    } catch {
        $hata = Metin-Kisalt $_.Exception.Message 200
    }
    return [ordered]@{ baslatildi = ($hata -eq ''); hata = $hata; saat = Zaman-Metni ([DateTime]::UtcNow) }
}

function Komut-OturumSurec {
    # Verilen oturum numarasında kalan süreçler. Windows oturumu, içindeki her süreç (winlogon ve kabuk dahil) bitince kaldırır:
    # surecSayisi 0 ise oturum gerçekten sona ermiştir.
    $no = [int](Param-Al $Girdi 'oturumNo' 0)
    $sonuc = [ordered]@{ oturumNo = $no; surecSayisi = -1; explorerSayisi = -1; adlar = @() }
    if ($no -le 0) { [void]$hatalar.Add('oturum-no-gecersiz'); return $sonuc }
    # Sayım bloğun içinde yapılır ve bir sözlük döner: boş süreç listesi (oturum bitti) PowerShell'de $null'a dönüşüp
    # hatayla (Dene $null döndürür, hatalar dizisine yazar) karışmasın.
    $sayim = Dene 'surecler' {
        $kalan = @([System.Diagnostics.Process]::GetProcesses() | Where-Object { $_.SessionId -eq $no })
        @{
            surecSayisi    = $kalan.Count
            explorerSayisi = @($kalan | Where-Object { $_.ProcessName -eq 'explorer' }).Count
            adlar          = @($kalan | ForEach-Object { [string]$_.ProcessName } | Sort-Object -Unique | Select-Object -First 20)
        }
    }
    if ($null -eq $sayim) { return $sonuc }
    $sonuc['surecSayisi'] = [int]$sayim['surecSayisi']
    $sonuc['explorerSayisi'] = [int]$sayim['explorerSayisi']
    $sonuc['adlar'] = @($sayim['adlar'] | Where-Object { $null -ne $_ })
    return $sonuc
}

function Komut-SurecIzle {
    # Süreç örnekleyicisi (K-5): aralikMs arayla, sureSn boyunca her satıra UTC zaman damgası (milisaniye), adlardaki her sürecin
    # sayısı ve postmaster.pid var mı (1/0) yazar; bitince bittiDosyasi'nı yaratır. Yalnız okur.
    $adlar = @(Param-Al $Girdi 'adlar' @('IlkAdim', 'ilkadim-nobetci', 'postgres', 'postgrest') | ForEach-Object { [string]$_ })
    $sureSn = [int](Param-Al $Girdi 'sureSn' 40)
    $aralikMs = [int](Param-Al $Girdi 'aralikMs' 250)
    $cikti = [string](Param-Al $Girdi 'cikti' ($Kok + '\durum\surec-izle.csv'))
    $bittiDosyasi = $cikti + '.bitti'
    $pidYolu = [string](Param-Al $Girdi 'pidDosyasi' ($VeriKoku + '\pg\postmaster.pid'))
    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($cikti))
    if ([System.IO.File]::Exists($bittiDosyasi)) { [System.IO.File]::Delete($bittiDosyasi) }
    $akis = New-Object System.IO.FileStream($cikti, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
    $yazici = New-Object System.IO.StreamWriter($akis, (New-Object System.Text.UTF8Encoding($false)))
    $yazici.AutoFlush = $true
    $satir = 0
    try {
        $yazici.WriteLine('z,' + ($adlar -join ',') + ',postmasterPid')
        $saat = [System.Diagnostics.Stopwatch]::StartNew()
        while ($saat.Elapsed.TotalSeconds -lt $sureSn) {
            $sayilar = @($adlar | ForEach-Object { [System.Diagnostics.Process]::GetProcessesByName($_).Length })
            $pidVar = 0
            if ([System.IO.File]::Exists($pidYolu)) { $pidVar = 1 }
            $yazici.WriteLine(([DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ss.fffZ') + ',' + ($sayilar -join ',') + ',' + $pidVar))
            $satir++
            $sonraki = $satir * $aralikMs - [int]$saat.Elapsed.TotalMilliseconds
            if ($sonraki -gt 0) { Start-Sleep -Milliseconds $sonraki }
        }
    } finally {
        $yazici.Dispose()
        [System.IO.File]::WriteAllText($bittiDosyasi, [string]$satir)
    }
    return [ordered]@{ cikti = $cikti; satir = $satir }
}

function Komut-Ekran {
    # Misafirin okuduğu ekran çözünürlüğü (Win32_VideoController; değeri olan ilk denetleyici).
    $sonuc = [ordered]@{ genislik = 0; yukseklik = 0; denetleyici = '' }
    $denetleyiciler = Dene 'video' { @(Get-CimInstance -ClassName Win32_VideoController) }
    foreach ($d in @($denetleyiciler)) {
        if ($null -eq $d) { continue }
        $g = Ozellik $d 'CurrentHorizontalResolution'
        if (($null -ne $g) -and ([int]$g -gt 0)) {
            $sonuc['genislik'] = [int]$g
            $sonuc['yukseklik'] = [int](Ozellik $d 'CurrentVerticalResolution')
            $sonuc['denetleyici'] = [string](Ozellik $d 'Name')
            break
        }
    }
    return $sonuc
}

function Komut-SurecDurdur {
    $adlar = @(Param-Al $Girdi 'adlar' @())
    $sayilar = [ordered]@{}
    foreach ($ad in $adlar) {
        $ad = [string]$ad
        if ($ad -eq '') { continue }
        $sayi = 0
        foreach ($surec in @(Get-Process -Name $ad -ErrorAction SilentlyContinue)) {
            try { Stop-Process -Id $surec.Id -Force -ErrorAction Stop; $sayi++ } catch { }
        }
        $sayilar[$ad] = $sayi
    }
    return [ordered]@{ sonlandirilan = $sayilar }
}

function Komut-KlasorOzet {
    # Y7-10 kartı P3, Y8-6 kartı P2: yalnız izinli köklerin ($OzetKokleri) altında, alt klasörlerle birlikte dosya sayısı ve göreli
    # adlar (sıralı, en çok 500); toplam bayt; her dosya için "ad|bayt|sha256" (en çok 20000) ve bunların özeti; üst düzey girdiler.
    # Klasör bağlantısının içine inmez (Klasor-Dosyalari). Yalnız okur.
    $sonuc = [ordered]@{ var = $false; dosyaSayisi = 0; adlar = [object[]]@(); toplamBayt = [long]0; ozet = ''; ustDuzey = [object[]]@(); ogeler = [object[]]@(); hata = '' }
    $yol = Izinli-Yol (Yol-Coz ([string](Ozellik $Girdi 'yol')) $YerelVeri) $OzetKokleri
    if ($null -eq $yol) { $sonuc['hata'] = 'yol-izinsiz'; return $sonuc }
    if (-not [System.IO.Directory]::Exists($yol)) { return $sonuc }
    $adlar = Klasor-Dosyalari $yol
    $adlar.Sort([System.StringComparer]::Ordinal)
    $ogeler = New-Object System.Collections.Generic.List[string]
    $toplam = [long]0
    foreach ($ad in $adlar) {
        $bayt = [long]-1
        try { $bayt = [long](New-Object System.IO.FileInfo($yol + '\' + $ad)).Length; $toplam += $bayt } catch { }
        if ($ogeler.Count -lt 20000) { [void]$ogeler.Add($ad + '|' + $bayt + '|' + (Dosya-Sha256 ($yol + '\' + $ad))) }
    }
    $ust = @([System.IO.Directory]::EnumerateFileSystemEntries($yol) | ForEach-Object { [System.IO.Path]::GetFileName($_) })
    [System.Array]::Sort($ust, [System.StringComparer]::Ordinal)
    $sonuc['var'] = $true
    $sonuc['dosyaSayisi'] = $adlar.Count
    $sonuc['adlar'] = [object[]]@($adlar | Select-Object -First 500)
    $sonuc['toplamBayt'] = $toplam
    $sonuc['ustDuzey'] = [object[]]$ust
    $sonuc['ogeler'] = [object[]]$ogeler.ToArray()
    if ($ogeler.Count -gt 0) {
        $algoritma = [System.Security.Cryptography.SHA256]::Create()
        try {
            $baytlar = [System.Text.Encoding]::UTF8.GetBytes(($ogeler.ToArray() -join "`n"))
            $sonuc['ozet'] = (($algoritma.ComputeHash($baytlar) | ForEach-Object { $_.ToString('x2') }) -join '')
        } finally {
            $algoritma.Dispose()
        }
    }
    return $sonuc
}

# ---- Kurucu ve kaldırıcı (Y8-6 kartı P2; yalnız misafirde) ----

function Kurulum-Argumanlari {
    # Saf işlev: komutun türüne göre kurucu / kaldırıcı bağımsız değişkenleri. "_?=" en sonda ve tırnaksız olmalıdır (NSIS kuralı):
    # kaldırıcı kendini geçici klasöre kopyalamadan bu klasörden çalışır ve gerçek çıkış kodunu döndürür.
    param([string]$Tur, [string]$KurulumKlasoru)
    switch ($Tur) {
        'kur-etkilesimli' { return '' }
        'guncelle' { return '--updated /S --force-run' }
        'kaldir' { return ('/currentuser _?=' + $KurulumKlasoru) }
        'kaldir-sessiz' { return ('/currentuser /S _?=' + $KurulumKlasoru) }
    }
    throw 'tur-gecersiz'
}

function Surec-Agaci {
    # Saf işlev: Kok sürecinin kendisi ve bütün torunları (ProcessId / ParentProcessId listesinden), küçükten büyüğe.
    param([int]$Kok, $Surecler)
    $agac = New-Object System.Collections.Generic.HashSet[int]
    [void]$agac.Add($Kok)
    $degisti = $true
    while ($degisti) {
        $degisti = $false
        foreach ($s in @($Surecler)) {
            if ($agac.Contains([int]$s.ParentProcessId) -and $agac.Add([int]$s.ProcessId)) { $degisti = $true }
        }
    }
    return [int[]]@($agac | Sort-Object)
}

function Ileti-Sayaci-Yukle {
    # Görünür ileti kutularını (sınıf #32770, içinde kimliği 65535 olan metin denetimi) sayan küçük yardımcı; yalnız okur.
    if ($null -ne ('IlkAdimIletiSayaci' -as [type])) { return }
    Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class IlkAdimIletiSayaci {
    private delegate bool Gezici(IntPtr pencere, IntPtr deger);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Gezici gezici, IntPtr deger);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr pencere);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr pencere, out uint surec);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr pencere, StringBuilder ad, int uzunluk);
    [DllImport("user32.dll")] private static extern IntPtr GetDlgItem(IntPtr pencere, int kimlik);
    public static IntPtr[] Bul(int[] surecler) {
        var kume = new HashSet<uint>();
        foreach (int s in surecler) { kume.Add((uint)s); }
        var bulunan = new List<IntPtr>();
        EnumWindows(delegate (IntPtr p, IntPtr d) {
            uint s;
            GetWindowThreadProcessId(p, out s);
            if (!kume.Contains(s) || !IsWindowVisible(p)) { return true; }
            var ad = new StringBuilder(64);
            GetClassName(p, ad, ad.Capacity);
            if (ad.ToString() == "#32770" && GetDlgItem(p, 0xFFFF) != IntPtr.Zero) { bulunan.Add(p); }
            return true;
        }, IntPtr.Zero);
        return bulunan.ToArray();
    }
}
'@
}

function Kurucu-Bul {
    # Klasördeki tek IlkAdim-Kurulum-*.exe dosyası; yoksa ya da birden çoksa $null.
    param([string]$Klasor)
    if (-not [System.IO.Directory]::Exists($Klasor)) { return $null }
    $bulunan = @([System.IO.Directory]::GetFiles($Klasor, 'IlkAdim-Kurulum-*.exe'))
    if ($bulunan.Count -ne 1) { return $null }
    return $bulunan[0]
}

function Komut-KurulumCalistir {
    # kur-etkilesimli, kaldir, kaldir-sessiz, guncelle: kurucuyu ya da kaldırıcı kopyasını çalıştırır, bitmesini bekler (en çok sureSn),
    # beklerken süreç ağacının görünür ileti kutularını sayar (aynı pencere bir kez). Sonuç durum\<ILKADIM_SONUC>.json dosyasına da yazılır.
    param([string]$Tur)
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ tur = $Tur; kod = $null; iletiSayisi = 0; sureMs = 0; hata = $engel } }
    $sonuc = [ordered]@{ tur = $Tur; kod = $null; iletiSayisi = 0; sureMs = 0; hata = '' }
    $sonucAdi = [string]$env:ILKADIM_SONUC
    if ($sonucAdi -notmatch '^[a-z0-9-]{1,40}$') { $sonucAdi = '' }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $arguman = Kurulum-Argumanlari $Tur $KurulumKoku
        if ($Tur -eq 'kur-etkilesimli') {
            $dosya = Kurucu-Bul ($Kok + '\besleme')
        } elseif ($Tur -eq 'guncelle') {
            $dosya = Kurucu-Bul ($Kok + '\besleme\sonraki')
        } else {
            $kaynak = $KurulumKoku + '\' + $KaldiriciKaynagi
            if (($KurulumKoku -eq '') -or (-not [System.IO.File]::Exists($kaynak))) { throw 'kaldirici-yok' }
            $dosya = $Kok + '\durum\' + $KaldiriciKopyasi
            # Bir önceki adımdan açık kalmış kaldırıcı kopyası kopyayı kilitler (K-15 koşusu, 2026-12-18): yalnız o ad sonlandırılır.
            foreach ($eski in @(Get-Process -Name ([System.IO.Path]::GetFileNameWithoutExtension($KaldiriciKopyasi)) -ErrorAction SilentlyContinue)) {
                Stop-Process -Id $eski.Id -Force -ErrorAction SilentlyContinue
                [void]$eski.WaitForExit(10000)
            }
            [void][System.IO.Directory]::CreateDirectory($Kok + '\durum')
            [System.IO.File]::Copy($kaynak, $dosya, $true)
        }
        if ($null -eq $dosya) { throw 'kurucu-yok' }
        Ileti-Sayaci-Yukle
        if ($arguman -eq '') {
            $surec = Start-Process -FilePath $dosya -PassThru
        } else {
            $surec = Start-Process -FilePath $dosya -ArgumentList $arguman -PassThru
        }
        [void]$surec.Handle
        $gorulen = New-Object System.Collections.Generic.HashSet[long]
        $sureSn = [int](Param-Al $Girdi 'sureSn' 600)
        while (-not $surec.HasExited) {
            if ($saat.Elapsed.TotalSeconds -ge $sureSn) { throw 'zaman-asimi' }
            $agac = Surec-Agaci $surec.Id @(Get-CimInstance -ClassName Win32_Process -Property ProcessId, ParentProcessId -ErrorAction SilentlyContinue)
            foreach ($p in [IlkAdimIletiSayaci]::Bul($agac)) { [void]$gorulen.Add($p.ToInt64()) }
            Start-Sleep -Milliseconds 250
        }
        $surec.WaitForExit()
        $sonuc['kod'] = [int]$surec.ExitCode
        $sonuc['iletiSayisi'] = $gorulen.Count
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    $sonuc['sureMs'] = [long]$saat.Elapsed.TotalMilliseconds
    if ($sonucAdi -ne '') {
        [void][System.IO.Directory]::CreateDirectory($Kok + '\durum')
        [System.IO.File]::WriteAllText(($Kok + '\durum\' + $sonucAdi + '.json'), (ConvertTo-Json -Compress -InputObject $sonuc), (New-Object System.Text.UTF8Encoding($false)))
    }
    return $sonuc
}

function Komut-BaglantiKur {
    # K-16: nişan dosyası ve veri kökünün içinde nişan klasörünü gösteren iki klasör bağlantısı (üst düzeyde ve dosyalar\ic altında).
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ nisan = ''; baglantilar = [object[]]@(); hata = $engel } }
    $sonuc = [ordered]@{ nisan = ''; baglantilar = [object[]]@(); hata = '' }
    try {
        $nisanKlasoru = $BaskaKok + '\nisan'
        [void][System.IO.Directory]::CreateDirectory($nisanKlasoru)
        [System.IO.File]::WriteAllText(($nisanKlasoru + '\nisan.txt'), ('nisan ' + [DateTime]::UtcNow.ToString('o')), (New-Object System.Text.UTF8Encoding($false)))
        [void][System.IO.Directory]::CreateDirectory($VeriKoku + '\dosyalar\ic')
        $yollar = @(($VeriKoku + '\baglanti-ust'), ($VeriKoku + '\dosyalar\ic\baglanti'))
        foreach ($y in $yollar) {
            if (-not [System.IO.Directory]::Exists($y)) { [void](New-Item -ItemType Junction -Path $y -Target $nisanKlasoru -ErrorAction Stop) }
        }
        $sonuc['nisan'] = Dosya-Sha256 ($nisanKlasoru + '\nisan.txt')
        $sonuc['baglantilar'] = [object[]]@($yollar | Where-Object { ([System.IO.File]::GetAttributes($_) -band [System.IO.FileAttributes]::ReparsePoint) -ne 0 })
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-KurulumIzleri {
    # Yalnız okur: kurulum klasörü, kaldırıcı, Başlat menüsü kısayolu, güncelleme önbelleği, üçüncü taraf lisans notu, IlkAdim süreçleri.
    $sonuc = [ordered]@{ kurulumKlasoru = $false; kaldirici = $false; baslatKisayolu = $false; onbellek = $false; onbellekBayt = [long]0; lisansNotuBayt = [long]-1; programSurecSayisi = 0 }
    if ($KurulumKoku -ne '') {
        $sonuc['kurulumKlasoru'] = [System.IO.Directory]::Exists($KurulumKoku)
        $sonuc['kaldirici'] = [System.IO.File]::Exists($KurulumKoku + '\' + $KaldiriciKaynagi)
        $not = $KurulumKoku + '\UCUNCU-TARAF-LISANSLARI.txt'
        if ([System.IO.File]::Exists($not)) { $sonuc['lisansNotuBayt'] = [long](New-Object System.IO.FileInfo($not)).Length }
    }
    if ($BaslatKisayolu -ne '') { $sonuc['baslatKisayolu'] = [System.IO.File]::Exists($BaslatKisayolu) }
    if ($OnbellekKoku -ne '') {
        $olcum = Klasor-Olc $OnbellekKoku
        $sonuc['onbellek'] = [bool]$olcum.Var
        $sonuc['onbellekBayt'] = [long]$olcum.Bayt
    }
    $sonuc['programSurecSayisi'] = [System.Diagnostics.Process]::GetProcessesByName('IlkAdim').Length
    return $sonuc
}

function Komut-SaatIlerlet {
    # YALNIZ MİSAFİRDE (G4). Sıra bağlayıcıdır: önce misafir ölçütü; sonra eşitleme hizmetleri devre dışı bırakılıp durdurulur ve
    # durumları okunur; ikisi de durmuş ve devre dışı değilse saate DOKUNULMAZ. Devre dışı bırakma, K-12'de ağ yeniden açılınca
    # tetikle başlayan w32time'ın saati geri çekmesini önler. Temiz kontrol noktasına dönüş hepsini geri alır.
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ once = $null; sonra = $null; esitlemeKapali = $false; hata = $engel } }
    $sonuc = [ordered]@{ once = $null; sonra = $null; esitlemeKapali = $false; hata = '' }
    $dakika = [int](Param-Al $Girdi 'dakika' 0)
    if (($dakika -lt 1) -or ($dakika -gt 200000)) { $sonuc['hata'] = 'dakika-gecersiz'; return $sonuc }
    foreach ($hizmet in $EsitlemeHizmetleri) {
        [void](Dene ('devre-disi ' + $hizmet) { Set-Service -Name $hizmet -StartupType Disabled -ErrorAction Stop; $true })
        [void](Dene ('durdur ' + $hizmet) { Stop-Service -Name $hizmet -Force -ErrorAction Stop; $true })
    }
    $kapali = $true
    foreach ($hizmet in $EsitlemeHizmetleri) {
        $h = Dene ('oku ' + $hizmet) { Get-Service -Name $hizmet -ErrorAction Stop }
        if (($null -eq $h) -or ([string]$h.Status -ne 'Stopped') -or ([string]$h.StartType -ne 'Disabled')) { $kapali = $false }
    }
    $sonuc['esitlemeKapali'] = $kapali
    if (-not $kapali) { $sonuc['hata'] = 'esitleme-kapanmadi'; return $sonuc }
    $once = [DateTime]::UtcNow
    [void](Set-Date -Adjust (New-TimeSpan -Minutes $dakika))
    $sonuc['once'] = Zaman-Metni $once
    $sonuc['sonra'] = Zaman-Metni ([DateTime]::UtcNow)
    return $sonuc
}

function Komut-Ag {
    # YALNIZ MİSAFİRDE (G4): misafirin görünür ağ bağdaştırıcıları açılır ya da kapatılır (geri döngü adresi etkilenmez; PowerShell
    # Direct ağ kullanmaz). Durum en çok 30 sn beklenir: kapatmada hepsi Disabled, açmada en az biri Up.
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ acikSayisi = -1; kapaliSayisi = -1; toplam = -1; hata = $engel } }
    $sonuc = [ordered]@{ acikSayisi = -1; kapaliSayisi = -1; toplam = -1; hata = '' }
    $istenen = Ozellik $Girdi 'acik'
    if ($istenen -isnot [bool]) { $sonuc['hata'] = 'acik-gecersiz'; return $sonuc }
    $kartlar = @(Dene 'bagdastiricilar' { @(Get-NetAdapter -ErrorAction Stop) } | Where-Object { $null -ne $_ })
    if ($kartlar.Count -eq 0) { $sonuc['hata'] = 'bagdastirici-yok'; return $sonuc }
    foreach ($kart in $kartlar) {
        $kartAdi = [string]$kart.Name
        if ($istenen) {
            [void](Dene ('ac ' + $kartAdi) { Enable-NetAdapter -Name $kartAdi -Confirm:$false -ErrorAction Stop; $true })
        } else {
            [void](Dene ('kapat ' + $kartAdi) { Disable-NetAdapter -Name $kartAdi -Confirm:$false -ErrorAction Stop; $true })
        }
    }
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        $durumlar = @(@(Dene 'durum' { @(Get-NetAdapter -ErrorAction Stop) }) | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_.Status })
        $sonuc['toplam'] = $durumlar.Count
        $sonuc['acikSayisi'] = @($durumlar | Where-Object { $_ -eq 'Up' }).Count
        $sonuc['kapaliSayisi'] = @($durumlar | Where-Object { $_ -eq 'Disabled' }).Count
        $tamam = $false
        if ($istenen) { $tamam = ([int]$sonuc['acikSayisi'] -ge 1) } else { $tamam = (([int]$sonuc['toplam'] -ge 1) -and ([int]$sonuc['kapaliSayisi'] -eq [int]$sonuc['toplam'])) }
        if ($tamam -or ($bekleme.Elapsed.TotalSeconds -ge 30)) { break }
        Start-Sleep -Milliseconds 1000
    }
    return $sonuc
}

function Komut-DiskSifrele {
    # YALNIZ MİSAFİRDE (Y8-10 kartı P3, K-22): C: biriminin şifrelenmesi ve TPM koruyucusu. Windows temiz kurulumda diski kendiliğinden
    # şifreler, anahtarı açıkta bırakır (FullyEncrypted, Off, koruyucu yok; Y6-0 kartı "Misafirde taban durum"): böyle birimde
    # yalnız koruyucu eklenir. Şifresiz birimde şifreleme başlatılır (yalnız kullanılan alan, donanım sınaması için yeniden başlatma
    # istenmez). Bitmesini BEKLEMEZ ve korumayı açmaz: durumu disk-sifreleme-durumu okur, korumayı disk-korumasi-ac açar.
    # Geliştirme bilgisayarında hiçbir koşulda çalışmaz; temiz kontrol noktasına dönüş birimi ve TPM durumunu geri alır.
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ islem = ''; once = $null; sonra = $null; hata = $engel } }
    $sonuc = [ordered]@{ islem = ''; once = (Komut-DiskSifrelemeDurumu); sonra = $null; hata = '' }
    if ($sonuc['once']['hata'] -ne '') { $sonuc['hata'] = $sonuc['once']['hata']; return $sonuc }
    try {
        if ($sonuc['once']['birim'] -eq 'FullyDecrypted') {
            $sonuc['islem'] = 'sifrele'
            [void](Enable-BitLocker -MountPoint 'C:' -EncryptionMethod XtsAes128 -UsedSpaceOnly -TpmProtector -SkipHardwareTest -Confirm:$false -ErrorAction Stop)
        } else {
            $sonuc['islem'] = 'koruyucu-ekle'
            [void](Add-BitLockerKeyProtector -MountPoint 'C:' -TpmProtector -Confirm:$false -ErrorAction Stop)
        }
    } catch {
        $sonuc['hata'] = $sonuc['islem'] + ': ' + (Metin-Kisalt $_.Exception.Message 200)
    }
    $sonuc['sonra'] = Komut-DiskSifrelemeDurumu
    return $sonuc
}

function Komut-DiskKorumasiAc {
    # YALNIZ MİSAFİRDE (Y8-10 kartı P3, K-22): tam şifrelenmiş C: biriminin koruması açılır (açıkta duran anahtar kalkar). Koruyucu
    # eklemek korumayı kendiliğinden açmaz.
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ hata = $engel } }
    $sonuc = [ordered]@{ hata = '' }
    try {
        [void](Resume-BitLocker -MountPoint 'C:' -Confirm:$false -ErrorAction Stop)
    } catch {
        $sonuc['hata'] = 'koruma-acilmadi: ' + (Metin-Kisalt $_.Exception.Message 200)
    }
    return $sonuc
}

function Komut-DiskSifrelemeDurumu {
    # YALNIZ MİSAFİRDE (Y8-10 kartı P3, K-22): C: biriminin şifreleme ve koruma durumu; yalnız okur. Koruyucuların yalnız TÜR adları
    # döner (Tpm, RecoveryPassword ...; "yok": hiç yok); kimlikleri ve kurtarma parolası hiçbir çıktıya yazılmaz.
    $engel = Misafir-Engeli
    if ($engel -ne '') { return [ordered]@{ birim = ''; koruma = ''; yuzde = -1; koruyucu = ''; hata = $engel } }
    $sonuc = [ordered]@{ birim = ''; koruma = ''; yuzde = -1; koruyucu = ''; hata = '' }
    try {
        $birim = Get-BitLockerVolume -MountPoint 'C:' -ErrorAction Stop
        $sonuc['birim'] = [string]$birim.VolumeStatus
        $sonuc['koruma'] = [string]$birim.ProtectionStatus
        $sonuc['yuzde'] = [int]$birim.EncryptionPercentage
        $turler = @($birim.KeyProtector | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_.KeyProtectorType })
        $sonuc['koruyucu'] = 'yok'
        if ($turler.Count -gt 0) { $sonuc['koruyucu'] = ($turler -join '+') }
    } catch {
        $sonuc['hata'] = 'durum-okunamadi: ' + (Metin-Kisalt $_.Exception.Message 200)
    }
    return $sonuc
}

function Komut-DiskDegeri {
    # K-22: programın okuduğu Windows değeri (src/cekirdek/disk-sifreleme/oku.ts, System.Volume.BitLockerProtection; 1: koruma açık).
    # Yalnız okur; vm-kabul.ps1 onu etkileşimli oturumdaki bir görevden çalıştırır (program da o oturumda okur).
    $sonuc = [ordered]@{ deger = '' }
    $okunan = Dene 'disk-degeri' { (New-Object -ComObject Shell.Application).NameSpace('C:').Self.ExtendedProperty('System.Volume.BitLockerProtection') }
    if ($null -ne $okunan) { $sonuc['deger'] = [string]$okunan }
    return $sonuc
}

function Komut-Durdur {
    # Senaryo sonu: sürücü ve örnekleyici süreçleri (komut satırında misafir-surucu ya da surec-izle) durdurulur, adım klasörü (adim\: uygulama parolasını taşıyan adım
    # dosyaları, G10) silinir, IlkAdimD5b-* görevleri kaldırılır.
    $sonlandirilan = 0
    $surecler = Dene 'powershell-surecleri' { @(Get-CimInstance -ClassName Win32_Process -Filter "Name='powershell.exe'") }
    foreach ($surec in @($surecler)) {
        if ($null -eq $surec) { continue }
        $komutSatiri = [string](Ozellik $surec 'CommandLine')
        if (([int]$surec.ProcessId -ne $PID) -and ($komutSatiri -match 'misafir-surucu|surec-izle')) {
            try { Stop-Process -Id ([int]$surec.ProcessId) -Force -ErrorAction Stop; $sonlandirilan++ } catch { }
        }
    }
    $adimKlasoru = $Kok + '\adim'
    $adimSilindi = Dene 'adim-sil' {
        if ([System.IO.Directory]::Exists($adimKlasoru)) { [System.IO.Directory]::Delete($adimKlasoru, $true) }
        (-not [System.IO.Directory]::Exists($adimKlasoru))
    }
    $gorevler = Komut-GorevSilHepsi
    return [ordered]@{ sonlandirilan = $sonlandirilan; adimSilindi = ($true -eq $adimSilindi); gorevSilinen = $gorevler }
}

function Komut-GorevSilHepsi {
    # durdur komutunun görev temizliği: IlkAdimD5b-* görevlerini durdurur ve kaldırır; silinen sayısını döndürür.
    $silinen = 0
    foreach ($gorev in @(Dene 'gorev-liste' { Get-ScheduledTask | Where-Object { $_.TaskName -like ($GorevOnEki + '*') } })) {
        if ($null -eq $gorev) { continue }
        $tamAd = [string]$gorev.TaskName
        try { Stop-ScheduledTask -TaskName $tamAd -ErrorAction SilentlyContinue } catch { }
        try { Unregister-ScheduledTask -TaskName $tamAd -Confirm:$false -ErrorAction Stop; $silinen++ } catch { }
    }
    return $silinen
}

# ---- Dağıtıcı ----

$Girdi = $null
if (-not [string]::IsNullOrEmpty($Parametre)) {
    try { $Girdi = $Parametre | ConvertFrom-Json } catch { [void]$hatalar.Add('parametre-json: ' + (Metin-Kisalt $_.Exception.Message 120)) }
}

$sonuc = $null
try {
    switch ($Komut) {
        'oturum' { $sonuc = Komut-Oturum }
        'hazirlik' { $sonuc = Komut-Hazirlik }
        'gorev-kaydet' { $sonuc = Komut-GorevKaydet }
        'gorev-baslat' { $sonuc = Komut-GorevBaslat }
        'gorev-durum' { $sonuc = Komut-GorevDurum }
        'gorev-sil' { $sonuc = Komut-GorevSil }
        'cmd-yaz' { $sonuc = Komut-CmdYaz }
        'olay-bekle' { $sonuc = Komut-OlayBekle }
        'dosya-oku' { $sonuc = Komut-DosyaOku }
        'gunluk-satirlari' { $sonuc = Komut-GunlukSatirlari }
        'veri-olcum' { $sonuc = Komut-VeriOlcum }
        'kume-durumu' { $sonuc = Komut-KumeDurumu }
        'dis-olcum' { $sonuc = Komut-DisOlcum }
        'guvenlik-olcum' { $sonuc = Komut-GuvenlikOlcum }
        'hesap-ac' { $sonuc = Komut-HesapAc }
        'otomatik-oturum' { $sonuc = Komut-OtomatikOturum }
        'yeniden-baslat' { $sonuc = Komut-YenidenBaslat }
        'surec-durdur' { $sonuc = Komut-SurecDurdur }
        'oturum-surec' { $sonuc = Komut-OturumSurec }
        'ekran' { $sonuc = Komut-Ekran }
        'surec-izle' { $sonuc = Komut-SurecIzle }
        'klasor-ozet' { $sonuc = Komut-KlasorOzet }
        'kur-etkilesimli' { $sonuc = Komut-KurulumCalistir 'kur-etkilesimli' }
        'kaldir' { $sonuc = Komut-KurulumCalistir 'kaldir' }
        'kaldir-sessiz' { $sonuc = Komut-KurulumCalistir 'kaldir-sessiz' }
        'guncelle' { $sonuc = Komut-KurulumCalistir 'guncelle' }
        'baglanti-kur' { $sonuc = Komut-BaglantiKur }
        'kurulum-izleri' { $sonuc = Komut-KurulumIzleri }
        'saat-ilerlet' { $sonuc = Komut-SaatIlerlet }
        'ag' { $sonuc = Komut-Ag }
        'disk-sifrele' { $sonuc = Komut-DiskSifrele }
        'disk-korumasi-ac' { $sonuc = Komut-DiskKorumasiAc }
        'disk-sifreleme-durumu' { $sonuc = Komut-DiskSifrelemeDurumu }
        'disk-degeri' { $sonuc = Komut-DiskDegeri }
        'durdur' { $sonuc = Komut-Durdur }
        default { [void]$hatalar.Add('bilinmeyen-komut: ' + $Komut) }
    }
} catch {
    [void]$hatalar.Add(('komut-hatasi {0}: {1}' -f $Komut, (Metin-Kisalt $_.Exception.Message 200)))
}
if ($null -eq $sonuc) { $sonuc = [ordered]@{} }
$sonuc['komut'] = $Komut
$sonuc['hatalar'] = @($hatalar)
ConvertTo-Json -InputObject $sonuc -Depth 8 -Compress
