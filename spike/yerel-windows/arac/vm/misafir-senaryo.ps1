# misafir-senaryo.ps1 - MİSAFİRDE (sanal makinenin içinde) koşar; ana makinede ÇALIŞTIRILMAZ (D5b-0).
# vm-senaryo.ps1 bu dosyayı PowerShell Direct ile gönderir: Misafirde-Kos -Dosya arac/vm/misafir-senaryo.ps1 -Arguman @(<komut>, <json>).
# Bir alt komut dağıtıcısıdır: ilk argüman komut adı, ikinci argüman o komutun parametreleri (tek bir JSON dizgisi; yoksa boş dize).
# Çıktı: HER komut TEK satır JSON döndürür (ConvertTo-Json -Compress -Depth 8). Alınamayan değer null olur ve nedeni "hatalar" dizisine yazılır;
# değer UYDURULMAZ. Dönen nesnede ayrıca "komut" (çalıştırılan komut adı) bulunur.
# Hata kuralı (misafir-taban.ps1 ile aynı): çıktı Receive-Job -ErrorAction Stop ile alınır ve hata akışına düşen TEK kayıt bütün çağrıyı
# düşürür. Bu yüzden her okuma Dene ya da try/catch içindedir, yerel (native) komutların hata çıktısı Dis-Calistir ile yakalanır ve hiçbir hata
# akışa sızmaz.
# D5b-1: dizi alanları ([object[]]) boş olsa da [] olarak döner (Windows PowerShell 5.1'de işlevden dönen boş dizi sözlükte {} yazılırdı).
# Alt komutlar (parametreler JSON anahtarlarıdır):
#   oturum              konsol oturumunun kullanıcısı (Win32_ComputerSystem.UserName), çağıran kimlik, yükseltilmiş jeton mu
#   hazirlik            powercfg ile monitor ve standby süresi 0; C:\IlkAdimDeneme altında besleme, olcum, gunluk, durum, kare klasörleri; varsayılan terminal klasik konsola
#                       (K-YW-40 a: HKCU:\Console\%%Startup altında DelegationConsole ve DelegationTerminal = Windows Konsol Ana Bilgisayarı; -WindowStyle Hidden verilen gözcü ve
#                       sunucu konsolları gerçekten gizlensin, başlatıcı pencereler Windows Terminal'e takılmasın); varsa OneDrive süreci durdurulur ve HKCU:\Software\Microsoft\Windows\CurrentVersion\Run
#                       altındaki OneDrive değeri silinir (D5b-3 T4: misafirin ilk oturumunda OneDrive penceresi odağı alır); yanıtta varsayilanTerminal { once, sonra, yazildi } ve
#                       oneDrive { surecVardi, durduruldu, runDegeriVardi, runSilindi, hata }
#   gorev-kaydet        ad, calistir, arguman, seviye (Limited | Highest): IlkAdimD5b-<ad> zamanlanmış görevi (etkileşimli oturum, geçerli kullanıcı)
#   gorev-baslat        ad
#   gorev-durum         ad
#   gorev-sil           ad ya da hepsi=true (IlkAdimD5b-* görevlerinin tamamı)
#   cmd-yaz             dosya (yalnız ad, durum\ altına), satirlar: ASCII .cmd başlatıcı; kullanıcı profili yolu %LOCALAPPDATA% olarak yazılır
#   motw-yaz            yol: Zone.Identifier akışı (ZoneId=3)
#   motw-oku            yol: akışın varlığı ve içeriği
#   motw-kaldir         kaynak, hedef: kopyalar ve işaretini kaldırır
#   olay-bekle          kosullar, sureSn: misafirin İÇİNDE 1 sn aralıkla yoklar; koşullardan biri sağlanınca ya da süre dolunca döner; yanıt: tetiklenen, gecenMs, onPlan, eslesen (tetikleyen koşul pencere türündeyse uyan ilk pencere { surec, baslik, sinif }, değilse null);
#                       pencere koşulu surec, baslik ve sinif alabilir (üçü de isteğe bağlı; süreç adı eşitlik, başlık ve sınıf metin içinde geçer)
#   kurulum-durumu      kaldırma kaydı (HKLM ve HKCU, 64 ve 32 bit görünüm), kurulum klasörü, exe sürümü, boyut, kısayollar
#   dosya-oku           yol, enFazlaBayt, bas | son: dosyanın baytları Base64 olarak
#   gunluk-satirlari    yol, desen, enFazla: desene uyan satırlar (uzun belirteçler *** ile maskelenir)
#   veri-olcum          C:\ProgramData\IlkAdim bayt ve dosya sayısı, pg/PG_VERSION zamanı, postmaster.pid ve ilk çalıştırma işareti
#   dis-olcum           54480, 54481, 54403 portları, IlkAdim / postgres / postgrest süreçleri, %APPDATA% altında IlkAdim ve Electron klasörleri
#   updater-bekleyen    %LOCALAPPDATA%\*-updater\pending\*.exe: boyut ve Zone.Identifier
#   guvenlik-olcum      t0, sadeceKurallar: Defender, CodeIntegrity, AppLocker, SmartScreen olayları, Akıllı Uygulama Denetimi, güvenlik duvarı kuralları
#   kalinti-olcum       klasor, guid: kaldırma sonrası kalıntılar
#   ayar-oku            EnableLUA, Akıllı Uygulama Denetimi kaydı ve durumu
#   uac-yaz             deger: EnableLUA değerini yazar (okur, yazar, okur)
#   sac-yaz             deger: VerifiedAndReputablePolicyState değerini yazar (okur, yazar, okur)
#   yeniden-baslat      3 sn gecikmeli yeniden başlatma (oturum kopabilir; sonucu yalnız tavsiyedir)
#   sunucu-dogrula      url, exeUrl: latest.yml 200 ve Range bytes=0-99 için 206
#   surec-durdur        adlar: ada göre süreç sonlandırır
#   uygulama-kapat      adlar (varsayılan IlkAdim), bekleSn (varsayılan 30; 1..300): CloseMainWindow ile nazik kapatma isteği -> bekleSn boyunca 1 sn aralıkla çıkış yoklaması -> süre dolunca Stop-Process -Force;
#                       yanıt: bulunan, kapatIstegi, nazikCikan, zorlaSonlandirilan, kalan, sureMs (tamsayılar)
#   gozcu-ozet          pencereler.jsonl dosyasından her ayrı pencere başlığı için ilk ve son görülme
#   durdur              gözcü ve besleme sunucusunu durdurur, IlkAdimD5b-* görevlerini kaldırır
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
$UygulamaAdi = 'IlkAdim (deneme)'
$VeriKoku = 'C:\ProgramData\IlkAdim'
# Varsayılan terminal ayarı (K-YW-40 a): kullanıcı başına kayıt anahtarı ve hedef kimlik. {B23D10C0-...} Windows Konsol Ana Bilgisayarıdır (klasik conhost);
# Windows Terminal'in kendi kimliği farklıdır ve "Windows karar versin" ayarı sıfırlardan oluşan kimliktir.
$VarsayilanTerminalAnahtari = 'HKCU:\Console\%%Startup'
$KlasikKonsolKimligi = '{B23D10C0-E52E-411E-9D5B-C09FDF709C7D}'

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

function Motw-Bak {
    # Dosyanın Zone.Identifier akışı: { Var, Icerik }. Akış yoksa Var false (hata değil).
    param([string]$Yol)
    $sonuc = [pscustomobject]@{ Var = $false; Icerik = '' }
    try {
        $satirlar = @(Get-Content -LiteralPath $Yol -Stream 'Zone.Identifier' -ErrorAction Stop)
        $sonuc.Var = $true
        $sonuc.Icerik = Metin-Kisalt ($satirlar -join ' ') 200
    } catch { }
    return $sonuc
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

# ---- Kurulum kaydı ----

function Kayit-Tara {
    # HKLM ve HKCU, 64 ve 32 bit görünümde Uninstall altında DisplayName'i verilen kayıtları arar. Her kayıt sıralı sözlüktür.
    param([string]$GorunenAd)
    $sonuc = New-Object System.Collections.Generic.List[object]
    $tekrarlar = @{}
    foreach ($kovan in @('LocalMachine', 'CurrentUser')) {
        foreach ($gorunum in @('Registry64', 'Registry32')) {
            try {
                $taban = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]$kovan, [Microsoft.Win32.RegistryView]$gorunum)
                try {
                    $uninstall = $taban.OpenSubKey('SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall')
                    if ($null -ne $uninstall) {
                        try {
                            foreach ($anahtarAdi in $uninstall.GetSubKeyNames()) {
                                $alt = $uninstall.OpenSubKey($anahtarAdi)
                                if ($null -eq $alt) { continue }
                                try {
                                    $gorunen = $alt.GetValue('DisplayName')
                                    if (($null -ne $gorunen) -and ([string]$gorunen -eq $GorunenAd)) {
                                        $konumKaydi = $taban.OpenSubKey('SOFTWARE\' + $anahtarAdi)
                                        $konum = $null
                                        if ($null -ne $konumKaydi) {
                                            try { $konum = $konumKaydi.GetValue('InstallLocation') } finally { $konumKaydi.Dispose() }
                                        }
                                        $kayit = [ordered]@{
                                            kovan               = [string]$kovan
                                            gorunum             = [string]$gorunum
                                            anahtar             = [string]$anahtarAdi
                                            displayName         = [string]$gorunen
                                            displayVersion      = [string]$alt.GetValue('DisplayVersion')
                                            uninstallString     = [string]$alt.GetValue('UninstallString')
                                            quietUninstallString = [string]$alt.GetValue('QuietUninstallString')
                                            displayIcon         = [string]$alt.GetValue('DisplayIcon')
                                            installLocation     = [string]$konum
                                        }
                                        $ayirt = ('{0}|{1}|{2}|{3}' -f $kayit['kovan'], $kayit['anahtar'], $kayit['displayVersion'], $kayit['quietUninstallString'])
                                        if (-not $tekrarlar.ContainsKey($ayirt)) {
                                            $tekrarlar[$ayirt] = $true
                                            [void]$sonuc.Add($kayit)
                                        }
                                    }
                                } finally {
                                    $alt.Dispose()
                                }
                            }
                        } finally {
                            $uninstall.Dispose()
                        }
                    }
                } finally {
                    $taban.Dispose()
                }
            } catch {
                [void]$hatalar.Add(('kayit-tara {0}/{1}: {2}' -f $kovan, $gorunum, (Metin-Kisalt $_.Exception.Message 120)))
            }
        }
    }
    return $sonuc.ToArray()
}

function Klasor-Turet {
    # Kurulum klasörünü kaldırma dizgelerinden çıkarır (saf işlev): QuietUninstallString ya da UninstallString'in ilk (tırnaklı ya da tırnaksız)
    # yolunun klasörü; olmazsa DisplayIcon yolunun klasörü; olmazsa InstallLocation. Çıkaramazsa $null.
    param([string]$Sessiz, [string]$Kaldir, [string]$Simge, [string]$Konum)
    foreach ($dizge in @($Sessiz, $Kaldir)) {
        if ([string]::IsNullOrEmpty($dizge)) { continue }
        $eslesme = [regex]::Match($dizge, '^\s*"([^"]+)"')
        if (-not $eslesme.Success) { $eslesme = [regex]::Match($dizge, '^\s*([^\s"]+\.exe)') }
        if ($eslesme.Success) {
            try { return [System.IO.Path]::GetDirectoryName($eslesme.Groups[1].Value) } catch { }
        }
    }
    if (-not [string]::IsNullOrEmpty($Simge)) {
        $yol = $Simge.Trim().Trim('"')
        $virgul = $yol.LastIndexOf(',')
        if ($virgul -gt 0) { $yol = $yol.Substring(0, $virgul) }
        $yol = $yol.Trim().Trim('"')
        if ($yol -ne '') {
            try { return [System.IO.Path]::GetDirectoryName($yol) } catch { }
        }
    }
    if (-not [string]::IsNullOrEmpty($Konum)) { return $Konum.Trim().Trim('"') }
    return $null
}

function Kayit-Klasoru {
    # Bir kayıt sözlüğünden kurulum klasörünü türetir.
    param($Kayit)
    return (Klasor-Turet ([string]$Kayit['quietUninstallString']) ([string]$Kayit['uninstallString']) ([string]$Kayit['displayIcon']) ([string]$Kayit['installLocation']))
}

function Surum-Esit-Mi {
    # Saf sürüm karşılaştırması (D5b-3 T1): kayıt, dosya ya da süreç okumaz; başka işlev ve betik değişkeni kullanmaz. Kırpılmış iki değerden biri boşsa false. İkisi de sürüm olarak
    # ayrışıyorsa YALNIZ ilk üç bileşen (Major, Minor, Build; eksik bileşen 0) karşılaştırılır ve dördüncü bileşen (Revision) YOK SAYILIR; ayrışmıyorsa kırpılmış dizeler ordinal eşitlikle
    # karşılaştırılır. S1 olgusu: exe ProductVersion "0.1.1.0" iken güncelleme kurulumu bitti ve kayıt 0.1.1 oldu, ama düz dize karşılaştırması "0.1.1.0" değerini "0.1.1" ile eşit
    # saymadı: güncelleme adımı hiç tamam sayılmadı ve araç zaman aşımına dek bekledi.
    param([string]$Olculen, [string]$Beklenen)
    $a = ([string]$Olculen).Trim()
    $b = ([string]$Beklenen).Trim()
    if (($a -eq '') -or ($b -eq '')) { return $false }
    $surumA = $null
    $surumB = $null
    if ([version]::TryParse($a, [ref]$surumA) -and [version]::TryParse($b, [ref]$surumB)) {
        $buildA = [Math]::Max(0, [int]$surumA.Build)
        $buildB = [Math]::Max(0, [int]$surumB.Build)
        return (($surumA.Major -eq $surumB.Major) -and ($surumA.Minor -eq $surumB.Minor) -and ($buildA -eq $buildB))
    }
    return [string]::Equals($a, $b, [System.StringComparison]::Ordinal)
}

function Kurulum-Tamam-Mi {
    # Kayıt var, kurulum klasöründe IlkAdim.exe var, kurucu süreci yok; Surum verilirse DisplayVersion ve exe ProductVersion ona Surum-Esit-Mi kuralıyla eşit (ilk üç bileşen: "0.1.1.0" ve "0.1.1" eşittir).
    param([string]$Surum)
    $kayitlar = @(Kayit-Tara $UygulamaAdi)
    if ($kayitlar.Count -eq 0) { return $false }
    $klasor = Kayit-Klasoru $kayitlar[0]
    if ([string]::IsNullOrEmpty($klasor)) { return $false }
    $exe = [System.IO.Path]::Combine($klasor, 'IlkAdim.exe')
    if (-not [System.IO.File]::Exists($exe)) { return $false }
    if (@(Get-Process -Name 'IlkAdim-Kurulum*' -ErrorAction SilentlyContinue).Count -gt 0) { return $false }
    if ($Surum -ne '') {
        if (-not (Surum-Esit-Mi ([string]$kayitlar[0]['displayVersion']) $Surum)) { return $false }
        $urunSurumu = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($exe).ProductVersion
        if (-not (Surum-Esit-Mi ([string]$urunSurumu) $Surum)) { return $false }
    }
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

# ---- Gözcü çıktısı ----

function Gozcu-Son {
    # pencereler.jsonl dosyasının sonundan en son tam pencere listesini, ön plan penceresini ve son satırın zamanını okur.
    $sonuc = [pscustomobject]@{ Var = $false; Liste = @(); On = $null; Surecler = $null; Ms = [long]0 }
    $yol = $Kok + '\durum\pencereler.jsonl'
    if (-not [System.IO.File]::Exists($yol)) { return $sonuc }
    try {
        $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        try {
            $uzunluk = [long]$akis.Length
            $oku = [Math]::Min([long]131072, $uzunluk)
            [void]$akis.Seek([long]($uzunluk - $oku), [System.IO.SeekOrigin]::Begin)
            $tampon = New-Object byte[] ([int]$oku)
            $toplam = 0
            while ($toplam -lt $oku) {
                $n = $akis.Read($tampon, $toplam, ([int]$oku - $toplam))
                if ($n -le 0) { break }
                $toplam += $n
            }
        } finally {
            $akis.Dispose()
        }
        $metin = [System.Text.Encoding]::UTF8.GetString($tampon, 0, $toplam)
        $satirlar = @($metin -split "`n" | Where-Object { $_.Trim() -ne '' })
        $ilk = 0
        if ($uzunluk -gt $oku) { $ilk = 1 }
        $sonBulundu = $false
        for ($i = $satirlar.Count - 1; $i -ge $ilk; $i--) {
            $satir = $null
            try { $satir = $satirlar[$i] | ConvertFrom-Json } catch { continue }
            if (-not $sonBulundu) {
                $sonBulundu = $true
                $sonuc.Var = $true
                $sonuc.On = Ozellik $satir 'on'
                $sonuc.Surecler = Ozellik $satir 'surecler'
                $ms = Ozellik $satir 'ms'
                if ($null -ne $ms) { $sonuc.Ms = [long]$ms }
            }
            $liste = Ozellik $satir 'pencereler'
            if ($null -ne $liste) { $sonuc.Liste = @($liste); break }
        }
    } catch {
        [void]$hatalar.Add('gozcu-son: ' + (Metin-Kisalt $_.Exception.Message 120))
    }
    return $sonuc
}

# ---- Olay bekleme koşulları ----

function Pencere-Eslesen-Bul {
    # Pencere koşuluna (surec: süreç adı, baslik: başlıkta geçen metin, sinif: pencere sınıfında geçen metin; üçü de isteğe bağlı) uyan İLK pencereyi verilen listede arar ve
    # döndürür; yoksa $null. Süreç adı -ine ile, başlık ve sınıf IndexOf OrdinalIgnoreCase ile karşılaştırılır (boş ölçüt süzmez). Sınıf ölçütü D5b-2 ile eklendi:
    # ertelenmiş UAC isteminin penceresi süreç consent ve "Secure UAP Dummy Window Class For Interim Dialog" sınıfıyla ayırt edilir (K-YW-40 b). Kosul-Degerlendir pencere
    # dalı ve Komut-OlayBekle (eslesen) bu süzgeci ORTAK kullanır: tespit ile bildirilen pencere hiçbir zaman ayrışmaz.
    param($Kosul, $Liste)
    $surecAdi = [string](Param-Al $Kosul 'surec' '')
    $baslik = [string](Param-Al $Kosul 'baslik' '')
    $sinif = [string](Param-Al $Kosul 'sinif' '')
    foreach ($pencere in @($Liste)) {
        $pencereSurec = [string](Ozellik $pencere 'surec')
        $pencereBaslik = [string](Ozellik $pencere 'baslik')
        $pencereSinif = [string](Ozellik $pencere 'sinif')
        if (($surecAdi -ne '') -and ($pencereSurec -ine $surecAdi)) { continue }
        if (($baslik -ne '') -and ($pencereBaslik.IndexOf($baslik, [System.StringComparison]::OrdinalIgnoreCase) -lt 0)) { continue }
        if (($sinif -ne '') -and ($pencereSinif.IndexOf($sinif, [System.StringComparison]::OrdinalIgnoreCase) -lt 0)) { continue }
        return $pencere
    }
    return $null
}

function Kosul-Degerlendir {
    # Tek koşulu değerlendirir. tur: surec (surec: süreç adı, joker kullanılabilir), dosya (yol), kayit (surum), kurulum-tamam (surum),
    # kaldirma-tamam (klasor), uygulama-bitti (dosya), pencere (surec, baslik, sinif), gozcu-taze, gunluk (yol, desen). var=false koşulu "yok" olarak tersler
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
        'kayit' {
            $kayitlar = @(Kayit-Tara $UygulamaAdi)
            $surum = [string](Param-Al $Kosul 'surum' '')
            $var = ($kayitlar.Count -gt 0)
            if ($var -and ($surum -ne '')) { $var = ([string]$kayitlar[0]['displayVersion'] -eq $surum) }
            return ($var -eq $beklenen)
        }
        'kurulum-tamam' {
            return ((Kurulum-Tamam-Mi ([string](Param-Al $Kosul 'surum' ''))) -eq $beklenen)
        }
        'kaldirma-tamam' {
            $kayitlar = @(Kayit-Tara $UygulamaAdi)
            $bitti = ($kayitlar.Count -eq 0)
            $klasor = [string](Param-Al $Kosul 'klasor' '')
            if ($bitti -and ($klasor -ne '')) {
                if ([System.IO.File]::Exists([System.IO.Path]::Combine($klasor, 'IlkAdim.exe'))) { $bitti = $false }
            }
            return ($bitti -eq $beklenen)
        }
        'uygulama-bitti' {
            $dosyaVar = [System.IO.File]::Exists([string](Ozellik $Kosul 'dosya'))
            $surecVar = (@(Get-Process -Name 'IlkAdim' -ErrorAction SilentlyContinue).Count -gt 0)
            return (($dosyaVar -and (-not $surecVar)) -eq $beklenen)
        }
        'gozcu-taze' {
            # Gözcü çıktısının son satırı 5 sn'den yeniyse gözcü çalışıyor demektir (yeniden başlatma sonrası eski dosyayı tazeden ayırır).
            $gozcu = Gozcu-Son
            $taze = $false
            if ($gozcu.Var) {
                $simdiMs = [long][DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                $taze = (($simdiMs - $gozcu.Ms) -lt 5000)
            }
            return ($taze -eq $beklenen)
        }
        'pencere' {
            # Gözcü verisi 10 sn'den eskiyse (gözcü durmuş olabilir) hiçbir şey söylenemez: koşul sağlanmaz.
            $gozcu = Gozcu-Son
            if (-not $gozcu.Var) { return $false }
            $simdiMs = [long][DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
            if (($simdiMs - $gozcu.Ms) -gt 10000) { return $false }
            $bulundu = ($null -ne (Pencere-Eslesen-Bul $Kosul $gozcu.Liste))
            return ($bulundu -eq $beklenen)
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
    return [ordered]@{
        kullanici  = [string](Ozellik $sistem 'UserName')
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
    # verilen gözcü ve sunucu konsolları gözcü kaydında GÖRÜNÜR Windows Terminal penceresi olarak listelendi ve kurulum adımında başlatıcı pencere ön plana hiç geçmedi (ölçüldü);
    # klasik konsolun gizli pencereyi gerçekten gizlemesi ve ertelenmiş UAC istemini önlemesi ÖLÇÜLECEKTİR. Ayar YENİ başlayan konsol süreçlerine uygulanır: görevler (gözcü,
    # sunucu, adımlar) bu çağrıdan SONRA başlar. Önce değerler okunur,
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
    foreach ($ad in @('besleme', 'olcum', 'gunluk', 'durum', 'kare')) {
        $yol = $Kok + '\' + $ad
        $olustu = Dene ('klasor ' + $ad) { [void][System.IO.Directory]::CreateDirectory($yol); $true }
        if ($true -eq $olustu) { [void]$klasorler.Add($yol) }
    }
    $varsayilanTerminal = Varsayilan-Terminal-Ayarla
    $oneDrive = OneDrive-Durdur
    return [ordered]@{
        klasorler          = @($klasorler)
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
        $kimlik = [string][System.Security.Principal.WindowsIdentity]::GetCurrent().Name
        if ($arguman -eq '') {
            $eylem = New-ScheduledTaskAction -Execute $calistir
        } else {
            $eylem = New-ScheduledTaskAction -Execute $calistir -Argument $arguman
        }
        $sorumlu = New-ScheduledTaskPrincipal -UserId $kimlik -LogonType Interactive -RunLevel $seviye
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

function Komut-MotwYaz {
    $yol = [string](Ozellik $Girdi 'yol')
    $sonuc = [ordered]@{ yazildi = $false; hata = '' }
    try {
        Set-Content -LiteralPath $yol -Stream 'Zone.Identifier' -Value @('[ZoneTransfer]', 'ZoneId=3') -Encoding ASCII
        $sonuc['yazildi'] = $true
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-MotwOku {
    $bak = Motw-Bak ([string](Ozellik $Girdi 'yol'))
    return [ordered]@{ var = [bool]$bak.Var; icerik = [string]$bak.Icerik }
}

function Komut-MotwKaldir {
    $kaynak = [string](Ozellik $Girdi 'kaynak')
    $hedef = [string](Ozellik $Girdi 'hedef')
    $sonuc = [ordered]@{ hazir = $false; motwVar = $null; hata = '' }
    try {
        Copy-Item -LiteralPath $kaynak -Destination $hedef -Force
        Unblock-File -LiteralPath $hedef
        $sonuc['motwVar'] = [bool](Motw-Bak $hedef).Var
        $sonuc['hazir'] = (-not $sonuc['motwVar'])
    } catch {
        $sonuc['hata'] = Metin-Kisalt $_.Exception.Message 200
    }
    return $sonuc
}

function Komut-OlayBekle {
    $kosullar = @(Param-Al $Girdi 'kosullar' @())
    $sure = [int](Param-Al $Girdi 'sureSn' 30)
    if ($sure -gt 900) { $sure = 900 }
    if ($sure -lt 1) { $sure = 1 }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $tetik = ''
    $tetikKosulu = $null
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
                $tetikKosulu = $kosul
                break
            }
        }
        if ($tetik -ne '') { break }
        if ($saat.Elapsed.TotalSeconds -ge $sure) { $tetik = 'zaman-asimi'; break }
        Start-Sleep -Milliseconds 1000
    }
    # onPlan: gözcünün son kaydındaki ön plan penceresi { baslik, surec } (ya da null): Enter gönderimi öncesi odak tanısı için.
    $sonGozcu = Gozcu-Son
    # eslesen: tetikleyen koşul pencere türündeyse (ve var=false değilse) gözcünün son listesinde o koşula uyan İLK pencere { surec, baslik, sinif }; değilse null.
    # Süzgeç Kosul-Degerlendir pencere dalıyla AYNIDIR (Pencere-Eslesen-Bul).
    $eslesen = $null
    if (($null -ne $tetikKosulu) -and ([string](Ozellik $tetikKosulu 'tur') -eq 'pencere') -and ([bool](Param-Al $tetikKosulu 'var' $true))) {
        $uyan = Pencere-Eslesen-Bul $tetikKosulu $sonGozcu.Liste
        if ($null -ne $uyan) {
            $eslesen = [ordered]@{ surec = [string](Ozellik $uyan 'surec'); baslik = [string](Ozellik $uyan 'baslik'); sinif = [string](Ozellik $uyan 'sinif') }
        }
    }
    return [ordered]@{ tetiklenen = $tetik; gecenMs = [long]$saat.ElapsedMilliseconds; onPlan = $sonGozcu.On; eslesen = $eslesen }
}

function Komut-KurulumDurumu {
    $kayitlar = @(Kayit-Tara $UygulamaAdi)
    $klasor = $null
    $anahtar = $null
    $kovan = $null
    $kayitSurumu = $null
    if ($kayitlar.Count -gt 0) {
        $klasor = Kayit-Klasoru $kayitlar[0]
        $anahtar = [string]$kayitlar[0]['anahtar']
        $kovan = [string]$kayitlar[0]['kovan']
        $kayitSurumu = [string]$kayitlar[0]['displayVersion']
    }
    $exeYolu = $null
    $exeVar = $false
    $exeSurumu = $null
    $exeBayt = $null
    $kaldiriciVar = $false
    $boyut = [pscustomobject]@{ Var = $false; Bayt = $null; Dosya = $null }
    if (-not [string]::IsNullOrEmpty($klasor)) {
        $exeYolu = [System.IO.Path]::Combine($klasor, 'IlkAdim.exe')
        $exeVar = [System.IO.File]::Exists($exeYolu)
        if ($exeVar) {
            $exeSurumu = Dene 'exe-surumu' { [string][System.Diagnostics.FileVersionInfo]::GetVersionInfo($exeYolu).ProductVersion }
            $exeBayt = Dene 'exe-bayt' { [long](New-Object System.IO.FileInfo($exeYolu)).Length }
        }
        $kaldiriciVar = [System.IO.File]::Exists([System.IO.Path]::Combine($klasor, 'Uninstall IlkAdim.exe'))
        $boyut = Klasor-Olc $klasor
    }
    $kisayollar = New-Object System.Collections.Generic.List[string]
    foreach ($konum in @([Environment]::GetFolderPath('CommonDesktopDirectory'), [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('CommonPrograms'), [Environment]::GetFolderPath('Programs'))) {
        if ([string]::IsNullOrEmpty($konum) -or (-not [System.IO.Directory]::Exists($konum))) { continue }
        $bulunan = Dene ('kisayol ' + $konum) { @(Get-ChildItem -LiteralPath $konum -Filter 'IlkAdim*.lnk' -File -Recurse -Depth 1 -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
        foreach ($k in @($bulunan)) { if ($null -ne $k) { [void]$kisayollar.Add([string]$k) } }
    }
    return [ordered]@{
        kayitVar       = ($kayitlar.Count -gt 0)
        kayitlar       = $kayitlar
        kayitAnahtari  = $anahtar
        kovan          = $kovan
        kayitSurumu    = $kayitSurumu
        kurulumKlasoru = $klasor
        exeYolu        = $exeYolu
        exeVar         = $exeVar
        exeSurumu      = $exeSurumu
        exeBayt        = $exeBayt
        kaldiriciVar   = $kaldiriciVar
        klasorBayt     = $boyut.Bayt
        dosyaSayisi    = $boyut.Dosya
        kisayollar     = @($kisayollar)
        kurucuSureci   = (@(Get-Process -Name 'IlkAdim-Kurulum*' -ErrorAction SilentlyContinue).Count -gt 0)
        uygulamaSureci = (@(Get-Process -Name 'IlkAdim' -ErrorAction SilentlyContinue).Count -gt 0)
    }
}

function Komut-DosyaOku {
    $yol = [string](Ozellik $Girdi 'yol')
    $enFazla = [long](Param-Al $Girdi 'enFazlaBayt' 262144)
    $bas = ([string](Param-Al $Girdi 'bas' 'bas') -ne 'son')
    $sonuc = [ordered]@{ var = $false; bayt = [long]0; okunan = [long]0; base64 = ''; zaman = $null }
    if (($yol -eq '') -or (-not [System.IO.File]::Exists($yol))) { return $sonuc }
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
        gunlukDosyalari = @($gunlukler)
    }
}

function Komut-DisOlcum {
    $portlar = [ordered]@{}
    foreach ($port in @(54480, 54481, 54403)) { $portlar[[string]$port] = Port-Acik-Mi $port }
    $surecler = [ordered]@{}
    foreach ($ad in @('IlkAdim', 'postgres', 'postgrest')) { $surecler[$ad] = @(Get-Process -Name $ad -ErrorAction SilentlyContinue).Count }
    $boyut = Klasor-Olc $VeriKoku
    return [ordered]@{
        portlarAcik       = $portlar
        surecSayilari     = $surecler
        appDataIlkAdimYok = (-not [System.IO.Directory]::Exists([string]$env:APPDATA + '\IlkAdim'))
        appDataElectronYok = (-not [System.IO.Directory]::Exists([string]$env:APPDATA + '\Electron'))
        veriKokuBayt      = [long]$boyut.Bayt
    }
}

function Komut-UpdaterBekleyen {
    $klasorler = New-Object System.Collections.Generic.List[string]
    $dosyalar = New-Object System.Collections.Generic.List[object]
    $yerel = [string]$env:LOCALAPPDATA
    if (($yerel -ne '') -and [System.IO.Directory]::Exists($yerel)) {
        foreach ($klasor in @(Dene 'updater-klasorleri' { [System.IO.Directory]::GetDirectories($yerel, '*-updater') })) {
            if ($null -eq $klasor) { continue }
            [void]$klasorler.Add([string]$klasor)
            $bekleyen = [string]$klasor + '\pending'
            if (-not [System.IO.Directory]::Exists($bekleyen)) { continue }
            foreach ($f in @(Dene 'pending-dosyalari' { [System.IO.Directory]::GetFiles($bekleyen, '*.exe') })) {
                if ($null -eq $f) { continue }
                $bilgi = New-Object System.IO.FileInfo($f)
                $motw = Motw-Bak ([string]$f)
                [void]$dosyalar.Add([ordered]@{ yol = [string]$f; ad = $bilgi.Name; bayt = [long]$bilgi.Length; motwVar = [bool]$motw.Var; motw = [string]$motw.Icerik; zaman = (Zaman-Metni $bilgi.LastWriteTimeUtc) })
            }
        }
    }
    return [ordered]@{ klasorler = $klasorler.ToArray(); dosyalar = $dosyalar.ToArray() }
}

function Olay-Oku {
    # Olay günlüğünden t0'dan sonraki en çok EnFazla olayı okur; ileti ilk 200 karakterdir. Olay yoksa boş dizi (hata değil).
    param([string]$Gunluk, [DateTime]$Baslangic, $Idler, [int]$EnFazla = 60)
    $kayitlar = New-Object System.Collections.Generic.List[object]
    try {
        $filtre = @{ LogName = $Gunluk; StartTime = $Baslangic }
        if ($null -ne $Idler) { $filtre['Id'] = $Idler }
        foreach ($o in @(Get-WinEvent -FilterHashtable $filtre -MaxEvents $EnFazla -ErrorAction Stop)) {
            [void]$kayitlar.Add([ordered]@{
                gunluk = $Gunluk
                id     = [int]$o.Id
                kaynak = [string]$o.ProviderName
                zaman  = Zaman-Metni $o.TimeCreated
                ileti  = Metin-Kisalt $o.Message 200
                tam    = Metin-Kisalt $o.Message 600
            })
        }
    } catch {
        if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') {
            [void]$hatalar.Add(('olay-oku {0}: {1}' -f $Gunluk, (Metin-Kisalt $_.Exception.Message 120)))
        }
    }
    return $kayitlar.ToArray()
}

function Dosya-Yollari-Cikar {
    # Olay iletilerinden dosya yollarını çıkarır (saf işlev): sürücü harfli ya da \Device\HarddiskVolumeN\ yolları; yinelenenler atılır.
    param([string[]]$Iletiler)
    $bulunan = New-Object System.Collections.Generic.List[string]
    foreach ($ileti in $Iletiler) {
        foreach ($eslesme in [regex]::Matches($ileti, '(?i)(?:[A-Z]:|\\Device\\HarddiskVolume[0-9]+)\\[^\r\n"<>|*?]+?\.(?:dll|exe|node|sys|msi|cmd|bat|ps1)')) {
            $yol = $eslesme.Value
            if (-not $bulunan.Contains($yol)) { [void]$bulunan.Add($yol) }
        }
    }
    return $bulunan.ToArray()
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
    $sadeceKurallar = [bool](Param-Al $Girdi 'sadeceKurallar' $false)
    $sonuc = [ordered]@{}
    $sonuc['guvenlikDuvari'] = [ordered]@{ kurallar = @(Guvenlik-Duvari-Kurallari) }
    if ($sadeceKurallar) { return $sonuc }
    $baslangic = (Get-Date).AddHours(-6)
    $t0Metin = [string](Param-Al $Girdi 't0' '')
    if ($t0Metin -ne '') {
        try {
            $baslangic = [DateTime]::Parse($t0Metin, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::AdjustToUniversal).ToLocalTime()
        } catch {
            [void]$hatalar.Add('t0-cozulemedi: ' + (Metin-Kisalt $_.Exception.Message 80))
        }
    }
    $tehditler = New-Object System.Collections.Generic.List[object]
    foreach ($t in @(Dene 'defender-tehditler' { Get-MpThreatDetection })) {
        if ($null -eq $t) { continue }
        [void]$tehditler.Add([ordered]@{
            tehditId = [string](Ozellik $t 'ThreatID')
            zaman    = [string](Ozellik $t 'InitialDetectionTime')
            surec    = [string](Ozellik $t 'ProcessName')
            kaynak   = Metin-Kisalt (@(Ozellik $t 'Resources') -join ';') 200
        })
    }
    # Dizi alanları (tehditler, olaylar, codeIntegrity, appLocker, smartScreenOlaylari, engellenenDosyalar) [object[]] olarak kurulur: boş olsalar da JSON'da []
    # yazılır (D5b-1; Windows PowerShell 5.1'de işlevden dönen boş dizi sözlükte {} ya da null olurdu).
    $sonuc['defender'] = [ordered]@{
        tehditler = [object[]]$tehditler.ToArray()
        olaylar   = [object[]]@(Olay-Oku 'Microsoft-Windows-Windows Defender/Operational' $baslangic @(1006, 1015, 1116, 1117, 5001))
    }
    $ci = [object[]]@(Olay-Oku 'Microsoft-Windows-CodeIntegrity/Operational' $baslangic $null)
    $sonuc['codeIntegrity'] = $ci
    $appLocker = New-Object System.Collections.Generic.List[object]
    foreach ($kanal in @('Microsoft-Windows-AppLocker/EXE and DLL', 'Microsoft-Windows-AppLocker/MSI and Script', 'Microsoft-Windows-AppLocker/Packaged app-Deployment', 'Microsoft-Windows-AppLocker/Packaged app-Execution')) {
        [void]$appLocker.Add([ordered]@{ kanal = $kanal; olaylar = [object[]]@(Olay-Oku $kanal $baslangic $null) })
    }
    $sonuc['appLocker'] = [object[]]$appLocker.ToArray()
    $uygulama = @(Olay-Oku 'Application' $baslangic $null 300)
    $sonuc['smartScreenOlaylari'] = [object[]]@($uygulama | Where-Object { $_['kaynak'] -like '*SmartScreen*' })
    $mp = Dene 'defender-durum' { Get-MpComputerStatus }
    $sonuc['sac'] = [ordered]@{
        smartAppControlState = [string](Ozellik $mp 'SmartAppControlState')
        kayitDegeri = Dene 'sac-kaydi' { Get-ItemPropertyValue -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -Name 'VerifiedAndReputablePolicyState' }
    }
    $iletiler = New-Object System.Collections.Generic.List[string]
    foreach ($o in $ci) { [void]$iletiler.Add([string]$o['tam']) }
    foreach ($kanal in $appLocker) { foreach ($o in @($kanal['olaylar'])) { [void]$iletiler.Add([string]$o['tam']) } }
    $sonuc['engellenenDosyalar'] = [object[]]@(Dosya-Yollari-Cikar $iletiler.ToArray())
    return $sonuc
}

function Komut-KalintiOlcum {
    $klasor = [string](Param-Al $Girdi 'klasor' '')
    $guid = [string](Param-Al $Girdi 'guid' '')
    $yerel = [string]$env:LOCALAPPDATA
    $konumlar = [ordered]@{}
    $yollar = [ordered]@{
        kurulumKlasoru     = $klasor
        veriKoku           = $VeriKoku
        localAppDataIlkAdim = ($yerel + '\Programs\IlkAdim')
        localAppDataDeneme = ($yerel + '\Programs\ilk-adim-deneme')
        appDataIlkAdim     = ([string]$env:APPDATA + '\IlkAdim')
        updaterKlasoru     = ($yerel + '\ilk-adim-deneme-updater')
    }
    foreach ($ad in $yollar.Keys) {
        $yol = [string]$yollar[$ad]
        if ($yol -eq '') { $konumlar[$ad] = [ordered]@{ yol = ''; var = $null; bayt = $null; dosya = $null }; continue }
        $boyut = Klasor-Olc $yol
        $konumlar[$ad] = [ordered]@{ yol = $yol; var = [bool]$boyut.Var; bayt = $boyut.Bayt; dosya = $boyut.Dosya }
    }
    $kisayollar = New-Object System.Collections.Generic.List[string]
    foreach ($konum in @([Environment]::GetFolderPath('CommonDesktopDirectory'), [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('CommonPrograms'), [Environment]::GetFolderPath('Programs'))) {
        if ([string]::IsNullOrEmpty($konum) -or (-not [System.IO.Directory]::Exists($konum))) { continue }
        foreach ($k in @(Dene ('kisayol ' + $konum) { @(Get-ChildItem -LiteralPath $konum -Filter 'IlkAdim*.lnk' -File -Recurse -Depth 1 -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) })) {
            if ($null -ne $k) { [void]$kisayollar.Add([string]$k) }
        }
    }
    $kayitlar = @(Kayit-Tara $UygulamaAdi)
    $anahtarlar = New-Object System.Collections.Generic.List[object]
    if ($guid -ne '') {
        foreach ($kovan in @('LocalMachine', 'CurrentUser')) {
            foreach ($gorunum in @('Registry64', 'Registry32')) {
                $var = Dene ('anahtar ' + $kovan) {
                    $taban = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]$kovan, [Microsoft.Win32.RegistryView]$gorunum)
                    try {
                        $u = $taban.OpenSubKey('SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\' + $guid)
                        $s = $taban.OpenSubKey('SOFTWARE\' + $guid)
                        $sonucAnahtar = [ordered]@{ kovan = $kovan; gorunum = $gorunum; uninstall = ($null -ne $u); yazilim = ($null -ne $s) }
                        if ($null -ne $u) { $u.Dispose() }
                        if ($null -ne $s) { $s.Dispose() }
                        $sonucAnahtar
                    } finally {
                        $taban.Dispose()
                    }
                }
                if ($null -ne $var) { [void]$anahtarlar.Add($var) }
            }
        }
    }
    $gorevler = @(Dene 'uygulama-gorevleri' { Get-ScheduledTask | Where-Object { ($_.TaskName -like '*IlkAdim*') -and ($_.TaskName -notlike ($GorevOnEki + '*')) } | ForEach-Object { [string]$_.TaskName } })
    $hizmetler = @(Dene 'uygulama-hizmetleri' { Get-CimInstance -ClassName Win32_Service | Where-Object { (([string]$_.Name) -match 'IlkAdim|postgres|postgrest') -or (([string]$_.PathName) -match 'IlkAdim|postgres|postgrest') } | ForEach-Object { [string]$_.Name } })
    return [ordered]@{
        konumlar    = $konumlar
        kisayollar  = @($kisayollar)
        kayitSayisi = $kayitlar.Count
        anahtarlar  = $anahtarlar.ToArray()
        gorevler    = @($gorevler | Where-Object { $null -ne $_ })
        hizmetler   = @($hizmetler | Where-Object { $null -ne $_ })
    }
}

function Komut-AyarOku {
    $yolSistem = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System'
    $yolSac = 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy'
    $mp = Dene 'defender-durum' { Get-MpComputerStatus }
    return [ordered]@{
        enableLua            = Dene 'enable-lua' { Get-ItemPropertyValue -Path $yolSistem -Name 'EnableLUA' }
        sacKayitDegeri       = Dene 'sac-kaydi' { Get-ItemPropertyValue -Path $yolSac -Name 'VerifiedAndReputablePolicyState' }
        smartAppControlState = [string](Ozellik $mp 'SmartAppControlState')
        saat                 = Zaman-Metni ([DateTime]::UtcNow)
    }
}

function Komut-UacYaz {
    $deger = [int](Param-Al $Girdi 'deger' 1)
    $yol = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System'
    $once = Dene 'enable-lua-once' { Get-ItemPropertyValue -Path $yol -Name 'EnableLUA' }
    $hata = ''
    try {
        Set-ItemProperty -Path $yol -Name 'EnableLUA' -Value $deger -Type DWord
    } catch {
        $hata = Metin-Kisalt $_.Exception.Message 200
    }
    $sonra = Dene 'enable-lua-sonra' { Get-ItemPropertyValue -Path $yol -Name 'EnableLUA' }
    return [ordered]@{ once = $once; istenen = $deger; sonra = $sonra; yazildi = (($null -ne $sonra) -and ([int]$sonra -eq $deger)); hata = $hata }
}

function Komut-SacYaz {
    $deger = [int](Param-Al $Girdi 'deger' 1)
    $yol = 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy'
    $once = Dene 'sac-once' { Get-ItemPropertyValue -Path $yol -Name 'VerifiedAndReputablePolicyState' }
    $hata = ''
    try {
        Set-ItemProperty -Path $yol -Name 'VerifiedAndReputablePolicyState' -Value $deger -Type DWord
    } catch {
        $hata = Metin-Kisalt $_.Exception.Message 200
    }
    $sonra = Dene 'sac-sonra' { Get-ItemPropertyValue -Path $yol -Name 'VerifiedAndReputablePolicyState' }
    return [ordered]@{ once = $once; istenen = $deger; sonra = $sonra; yazildi = (($null -ne $sonra) -and ([int]$sonra -eq $deger)); hata = $hata }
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

function Komut-SunucuDogrula {
    $url = [string](Param-Al $Girdi 'url' 'http://127.0.0.1:54490/latest.yml')
    $exeUrl = [string](Param-Al $Girdi 'exeUrl' '')
    $sonuc = [ordered]@{ latestYml = $null; latestYmlSurum = $null; range = $null; range206 = $false; aralikBayt = $null; contentRange = $null; hata = '' }
    try {
        $yanit = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 20
        $sonuc['latestYml'] = [int]$yanit.StatusCode
        $icerik = $yanit.Content
        if ($icerik -is [byte[]]) { $icerik = [System.Text.Encoding]::UTF8.GetString($icerik) }
        $eslesme = [regex]::Match([string]$icerik, '(?m)^version:\s*(\S+)')
        if ($eslesme.Success) { $sonuc['latestYmlSurum'] = $eslesme.Groups[1].Value }
    } catch {
        $sonuc['hata'] = 'latest.yml: ' + (Metin-Kisalt $_.Exception.Message 150)
    }
    if ($exeUrl -ne '') {
        try {
            $istek = [System.Net.HttpWebRequest]::Create($exeUrl)
            $istek.AddRange(0, 99)
            $istek.Timeout = 20000
            $yanit = $istek.GetResponse()
            try {
                $sonuc['range'] = [int]$yanit.StatusCode
                $sonuc['aralikBayt'] = [long]$yanit.ContentLength
                $sonuc['contentRange'] = [string]$yanit.Headers['Content-Range']
                $sonuc['range206'] = (([int]$yanit.StatusCode -eq 206) -and ([long]$yanit.ContentLength -eq 100))
            } finally {
                $yanit.Close()
            }
        } catch [System.Net.WebException] {
            if ($null -ne $_.Exception.Response) { $sonuc['range'] = [int]$_.Exception.Response.StatusCode }
            $sonuc['hata'] = ($sonuc['hata'] + ' range: ' + (Metin-Kisalt $_.Exception.Message 150)).Trim()
        } catch {
            $sonuc['hata'] = ($sonuc['hata'] + ' range: ' + (Metin-Kisalt $_.Exception.Message 150)).Trim()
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

function Komut-UygulamaKapat {
    # T2 (D5b-3): güncelleme sonrası uygulama kendiliğinden yeniden açılır (electron-updater kurucuyu --updated --force-run ile çalıştırır); koşum aracı onu ÖNCE nazikçe kapatır, gerekirse sonra zorla
    # sonlandırır. adlar (varsayılan IlkAdim), bekleSn (varsayılan 30; 1..300). Bulunan her süreçte CloseMainWindow (ana pencereye kapatma isteği) denenir, ardından en çok bekleSn boyunca 1 sn aralıkla
    # süreç kimlikleri yoklanır (zorlamadan önce çıkanlar nazikCikan); süre dolunca kalanlar Stop-Process -Force ile sonlandırılır ve en çok 3 sn sonra kalan yeniden sayılır. PowerShell Direct oturumu
    # etkileşimsizdir ve ana pencere tanıtıcısı görünmeyebilir (CloseMainWindow false döner): bu bir ÖLÇÜMDÜR (kapatIstegi) ve kod onu aşmaya çalışmaz. Electron birden çok IlkAdim süreci açar
    # (bulunan > 1 olağandır). Süreç hiç yoksa beklenmez ve hepsi 0 döner. Hiçbir hata akışa sızmaz. Döner: { bulunan, kapatIstegi, nazikCikan, zorlaSonlandirilan, kalan, sureMs } (tamsayılar).
    $adlar = @(Param-Al $Girdi 'adlar' @('IlkAdim'))
    $bekleSn = [int](Param-Al $Girdi 'bekleSn' 30)
    if ($bekleSn -gt 300) { $bekleSn = 300 }
    if ($bekleSn -lt 1) { $bekleSn = 1 }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $kimlikler = New-Object System.Collections.Generic.List[int]
    $kapatIstegi = 0
    foreach ($ad in $adlar) {
        $ad = [string]$ad
        if ($ad -eq '') { continue }
        foreach ($surec in @(Get-Process -Name $ad -ErrorAction SilentlyContinue)) {
            $surecKimligi = [int]$surec.Id
            if ($kimlikler.Contains($surecKimligi)) { continue }
            [void]$kimlikler.Add($surecKimligi)
            try { if ($surec.CloseMainWindow()) { $kapatIstegi++ } } catch { }
        }
    }
    $bulunan = $kimlikler.Count
    $bekleyenler = New-Object System.Collections.Generic.List[int]
    foreach ($surecKimligi in $kimlikler) { [void]$bekleyenler.Add([int]$surecKimligi) }
    $nazikCikan = 0
    while (($bekleyenler.Count -gt 0) -and ($saat.Elapsed.TotalSeconds -lt $bekleSn)) {
        Start-Sleep -Milliseconds 1000
        for ($i = $bekleyenler.Count - 1; $i -ge 0; $i--) {
            if ($null -eq (Get-Process -Id $bekleyenler[$i] -ErrorAction SilentlyContinue)) {
                $bekleyenler.RemoveAt($i)
                $nazikCikan++
            }
        }
    }
    $zorlaSonlandirilan = 0
    foreach ($surecKimligi in $bekleyenler.ToArray()) {
        try { Stop-Process -Id $surecKimligi -Force -ErrorAction Stop; $zorlaSonlandirilan++ } catch { }
    }
    $kalan = 0
    if ($bekleyenler.Count -gt 0) {
        $kalanSaati = [System.Diagnostics.Stopwatch]::StartNew()
        while ($true) {
            $kalan = 0
            foreach ($surecKimligi in $bekleyenler.ToArray()) {
                if ($null -ne (Get-Process -Id $surecKimligi -ErrorAction SilentlyContinue)) { $kalan++ }
            }
            if (($kalan -eq 0) -or ($kalanSaati.Elapsed.TotalSeconds -ge 3)) { break }
            Start-Sleep -Milliseconds 500
        }
    }
    return [ordered]@{
        bulunan            = [int]$bulunan
        kapatIstegi        = [int]$kapatIstegi
        nazikCikan         = [int]$nazikCikan
        zorlaSonlandirilan = [int]$zorlaSonlandirilan
        kalan              = [int]$kalan
        sureMs             = [long]$saat.ElapsedMilliseconds
    }
}

function Komut-GozcuOzet {
    $yol = $Kok + '\durum\pencereler.jsonl'
    $sonuc = [ordered]@{ var = $false; satirSayisi = 0; kullanici = $null; yuksekButunluk = $null; consentTurSayisi = 0; smartscreenTurSayisi = 0; hataTurSayisi = 0; pencereler = [object[]]@(); onPlan = [object[]]@() }
    if (-not [System.IO.File]::Exists($yol)) { return $sonuc }
    $harita = [ordered]@{}
    $onHarita = [ordered]@{}
    $gecerli = @()
    $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $okuyucu = New-Object System.IO.StreamReader($akis, [System.Text.Encoding]::UTF8)
        while ($true) {
            $metin = $okuyucu.ReadLine()
            if ($null -eq $metin) { break }
            if ($metin.Trim() -eq '') { continue }
            $satir = $null
            try { $satir = $metin | ConvertFrom-Json } catch { continue }
            $ms = Ozellik $satir 'ms'
            if ($null -eq $ms) { continue }
            $sonuc['var'] = $true
            $sonuc['satirSayisi'] = [int]$sonuc['satirSayisi'] + 1
            $kullanici = Ozellik $satir 'kullanici'
            if ($null -ne $kullanici) { $sonuc['kullanici'] = [string]$kullanici; $sonuc['yuksekButunluk'] = Ozellik $satir 'yuksekButunluk' }
            if ($null -ne (Ozellik $satir 'hata')) { $sonuc['hataTurSayisi'] = [int]$sonuc['hataTurSayisi'] + 1 }
            $surecler = Ozellik $satir 'surecler'
            if ((Ozellik $surecler 'consent') -eq $true) { $sonuc['consentTurSayisi'] = [int]$sonuc['consentTurSayisi'] + 1 }
            if ((Ozellik $surecler 'smartscreen') -eq $true) { $sonuc['smartscreenTurSayisi'] = [int]$sonuc['smartscreenTurSayisi'] + 1 }
            $yeniListe = Ozellik $satir 'pencereler'
            if ($null -ne $yeniListe) { $gecerli = @($yeniListe) }
            if (($null -ne $yeniListe) -or ((Ozellik $satir 'ayni') -eq $true)) {
                foreach ($pencere in $gecerli) {
                    $anahtar = ([string](Ozellik $pencere 'surec')) + '|' + ([string](Ozellik $pencere 'baslik')) + '|' + ([string](Ozellik $pencere 'sinif'))
                    if (-not $harita.Contains($anahtar)) {
                        $harita[$anahtar] = [ordered]@{ surec = [string](Ozellik $pencere 'surec'); baslik = [string](Ozellik $pencere 'baslik'); sinif = [string](Ozellik $pencere 'sinif'); ilkMs = [long]$ms; sonMs = [long]$ms; tur = 0 }
                    }
                    $harita[$anahtar]['sonMs'] = [long]$ms
                    $harita[$anahtar]['tur'] = [int]$harita[$anahtar]['tur'] + 1
                }
            }
            $on = Ozellik $satir 'on'
            if ($null -ne $on) {
                $onAnahtar = ([string](Ozellik $on 'surec')) + '|' + ([string](Ozellik $on 'baslik'))
                if (-not $onHarita.Contains($onAnahtar)) {
                    $onHarita[$onAnahtar] = [ordered]@{ surec = [string](Ozellik $on 'surec'); baslik = [string](Ozellik $on 'baslik'); ilkMs = [long]$ms; sonMs = [long]$ms; tur = 0 }
                }
                $onHarita[$onAnahtar]['sonMs'] = [long]$ms
                $onHarita[$onAnahtar]['tur'] = [int]$onHarita[$onAnahtar]['tur'] + 1
            }
        }
    } finally {
        $akis.Dispose()
    }
    $donustur = {
        param($Liste, [int]$EnFazla)
        $cikti = New-Object System.Collections.Generic.List[object]
        foreach ($oge in @($Liste.Values | Select-Object -First $EnFazla)) {
            $kayit = [ordered]@{}
            foreach ($anahtar in $oge.Keys) { $kayit[$anahtar] = $oge[$anahtar] }
            $kayit['ilk'] = Zaman-Metni ([DateTimeOffset]::FromUnixTimeMilliseconds([long]$oge['ilkMs']).UtcDateTime)
            $kayit['son'] = Zaman-Metni ([DateTimeOffset]::FromUnixTimeMilliseconds([long]$oge['sonMs']).UtcDateTime)
            [void]$cikti.Add($kayit)
        }
        return $cikti.ToArray()
    }
    # pencereler ve onPlan [object[]] olarak kurulur: boş olsalar da JSON'da [] yazılır (D5b-1).
    $sonuc['pencereler'] = [object[]]@(& $donustur $harita 120)
    $sonuc['onPlan'] = [object[]]@(& $donustur $onHarita 60)
    return $sonuc
}

function Komut-Durdur {
    $durumKlasoru = $Kok + '\durum\'
    foreach ($isaret in @('gozcu-dur', 'sunucu-dur')) {
        try { [System.IO.File]::WriteAllText($durumKlasoru + $isaret, 'dur', [System.Text.Encoding]::ASCII) } catch { }
    }
    Start-Sleep -Seconds 3
    $sonlandirilan = 0
    $surecler = Dene 'powershell-surecleri' { @(Get-CimInstance -ClassName Win32_Process -Filter "Name='powershell.exe'") }
    foreach ($surec in @($surecler)) {
        if ($null -eq $surec) { continue }
        $komutSatiri = [string](Ozellik $surec 'CommandLine')
        if (([int]$surec.ProcessId -ne $PID) -and ($komutSatiri -match 'misafir-gozcu|misafir-guncelleme-sunucusu')) {
            try { Stop-Process -Id ([int]$surec.ProcessId) -Force -ErrorAction Stop; $sonlandirilan++ } catch { }
        }
    }
    $gorevler = Komut-GorevSilHepsi
    return [ordered]@{ isaretYazildi = $true; sonlandirilan = $sonlandirilan; gorevSilinen = $gorevler }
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
        'motw-yaz' { $sonuc = Komut-MotwYaz }
        'motw-oku' { $sonuc = Komut-MotwOku }
        'motw-kaldir' { $sonuc = Komut-MotwKaldir }
        'olay-bekle' { $sonuc = Komut-OlayBekle }
        'kurulum-durumu' { $sonuc = Komut-KurulumDurumu }
        'dosya-oku' { $sonuc = Komut-DosyaOku }
        'gunluk-satirlari' { $sonuc = Komut-GunlukSatirlari }
        'veri-olcum' { $sonuc = Komut-VeriOlcum }
        'dis-olcum' { $sonuc = Komut-DisOlcum }
        'updater-bekleyen' { $sonuc = Komut-UpdaterBekleyen }
        'guvenlik-olcum' { $sonuc = Komut-GuvenlikOlcum }
        'kalinti-olcum' { $sonuc = Komut-KalintiOlcum }
        'ayar-oku' { $sonuc = Komut-AyarOku }
        'uac-yaz' { $sonuc = Komut-UacYaz }
        'sac-yaz' { $sonuc = Komut-SacYaz }
        'yeniden-baslat' { $sonuc = Komut-YenidenBaslat }
        'sunucu-dogrula' { $sonuc = Komut-SunucuDogrula }
        'surec-durdur' { $sonuc = Komut-SurecDurdur }
        'uygulama-kapat' { $sonuc = Komut-UygulamaKapat }
        'gozcu-ozet' { $sonuc = Komut-GozcuOzet }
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
