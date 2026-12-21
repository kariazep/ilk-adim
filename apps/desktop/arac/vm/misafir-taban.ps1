# misafir-taban.ps1 - MİSAFİRDE (sanal makinenin içinde) koşar; yalnız OKUR, hiçbir ayarı değiştirmez (D5a-A).
# vm-kur.ps1 bu dosyayı PowerShell Direct ile gönderir: Invoke-Command -VMName ... -FilePath arac/vm/misafir-taban.ps1.
# Çıktı: TEK bir JSON dizgisi (sıralı nesne; ConvertTo-Json -Compress). PowerShell uzak oturumu sıralı sözlüğün anahtar
# sırasını korumaz ve her çıktıya PSComputerName gibi alanlar ekler; JSON dizgisi ikisini de önler.
# Alınamayan değer null olur ve nedeni "hatalar" dizisine yazılır; değer UYDURULMAZ.
# K-YW-29 alanları: etkilesimliKullanici (konsol oturumundaki kullanıcı), profilKlasorleri (C:\Users altındaki klasör adları) ve
# autoLogon (Winlogon otomatik oturum açma: etkin mi, hangi kullanıcıya). Parola değeri hiçbir koşulda okunmaz ve çıktıya girmez.
# K-YW-30 alanı: ilkeler (yanıt dosyasının specialize aşamasında yazdığı üç misafir ilkesinin okunmuş değeri: noAutoUpdate,
# disablePrivacyExperience, localAccountTokenFilterPolicy; her biri tamsayı, anahtar ya da değer yoksa null).
# Bu betik YALNIZ misafirde koşar; ana makinede ÇALIŞTIRILMAZ (değerler misafire ait olmaz). Sözdizimi
# [System.Management.Automation.Language.Parser]::ParseFile ile denetlenir.
# Hata kuralı: çıktı Receive-Job -ErrorAction Stop ile alınır ve hata akışına düşen TEK kayıt bütün ölçümü düşürür; bu yüzden her okuma
# Dene içindedir ve hiçbir hata akışa sızmaz.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
# Uzak oturumda konsol tutamacı yoktur; kod sayfası ayarı orada hata verebilir ve gereksizdir.
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$hatalar = New-Object System.Collections.Generic.List[string]

function Dene {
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

# ---- Sürüm ve dil ----
$isletim = Dene 'os' { Get-CimInstance -ClassName Win32_OperatingSystem }
$sistem = Dene 'sistem' { Get-CimInstance -ClassName Win32_ComputerSystem }
$surumKaydi = Dene 'surum' { Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' }
$sistemDili = Dene 'dil' { (Get-WinSystemLocale).Name }
$arayuzDili = Dene 'uiDili' { (Get-UICulture).Name }
$saatDilimi = Dene 'saatDilimi' { (Get-TimeZone).Id }

# ---- Kullanıcı ve profil ----
$profilYolu = $env:USERPROFILE
if ([string]::IsNullOrEmpty($profilYolu)) {
    $profilYolu = Dene 'profil' {
        $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        (Get-CimInstance -ClassName Win32_UserProfile -Filter ("SID='{0}'" -f $sid)).LocalPath
    }
}

# Yönetici üyeliği UAC'den bağımsız ölçülür: Administrators yerel grubunun üyeleri arasında bu kullanıcı var mı.
$yonetici = Dene 'yonetici' {
    $benimSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    try {
        $uyeler = @(Get-LocalGroupMember -SID 'S-1-5-32-544')
        @($uyeler | Where-Object { $_.SID.Value -eq $benimSid }).Count -gt 0
    } catch {
        # Yedek yol: yerel grubun adı Windows diline göre değişir (Türkçe'de Yöneticiler), bu yüzden ad iyi bilinen SID'den çözülür.
        $grupHesabi = (New-Object System.Security.Principal.SecurityIdentifier('S-1-5-32-544')).Translate([System.Security.Principal.NTAccount]).Value
        $grupAdi = $grupHesabi.Substring($grupHesabi.IndexOf('\') + 1)
        $grup = [ADSI]('WinNT://./' + $grupAdi + ',group')
        $adlar = @($grup.Invoke('Members') | ForEach-Object { $_.GetType().InvokeMember('Name', 'GetProperty', $null, $_, $null) })
        $adlar -contains $env:USERNAME
    }
}

# ---- Visual C++ 2015-2022 x64 çalışma zamanı (temiz Windows 11'de beklenen: yok) ----
$vcKaydi = Dene 'vcRuntime' {
    if (Test-Path -Path 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64') {
        Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64'
    } else { $null }
}
$vcKurulu = ($null -ne $vcKaydi) -and ((Ozellik $vcKaydi 'Installed') -eq 1)
$vcSurum = $null
if ($vcKurulu) { $vcSurum = [string](Ozellik $vcKaydi 'Version') }

# ---- Akıllı Uygulama Denetimi: 0 kapalı, 1 zorlayıcı, 2 değerlendirme ----
$sacKaydi = Dene 'sac' {
    if (Test-Path -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy') {
        Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy'
    } else { $null }
}
$sacHam = Ozellik $sacKaydi 'VerifiedAndReputablePolicyState'
$sacDeger = $null
if ($null -ne $sacHam) { $sacDeger = [int]$sacHam }
if ($null -eq $sacDeger) { $sacDurum = 'bilinmiyor' }
elseif ($sacDeger -eq 0) { $sacDurum = 'kapali' }
elseif ($sacDeger -eq 1) { $sacDurum = 'zorlayici' }
elseif ($sacDeger -eq 2) { $sacDurum = 'degerlendirme' }
else { $sacDurum = 'bilinmiyor' }

# ---- Defender, SmartScreen, Windows Update ilkesi ----
$koruma = Dene 'defender' { Get-MpComputerStatus }
$gercekZamanli = Ozellik $koruma 'RealTimeProtectionEnabled'
$antivirus = Ozellik $koruma 'AntivirusEnabled'
$imzaSurumu = Ozellik $koruma 'AntivirusSignatureVersion'

$gezginKaydi = Dene 'smartScreen' { Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' }
$smartScreen = Ozellik $gezginKaydi 'SmartScreenEnabled'

$guncellemeKaydi = Dene 'windowsUpdate' {
    if (Test-Path -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU') {
        Get-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU'
    } else { $null }
}
$guncellemeOtomatik = -not ((Ozellik $guncellemeKaydi 'NoAutoUpdate') -eq 1)

# ---- Misafir ilkeleri (K-YW-30): yanıt dosyasının specialize aşamasında yazdığı üç ilke ----
# Dene'ye verilen blok dinamik kapsamda koşar: blokta Dene'nin parametre adları ($Ad, $Blok) kullanılmaz, yol ve değer adı sabit dize yazılır.
$oobeIlkeKaydi = Dene 'ilkeOobe' {
    if (Test-Path -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE') {
        Get-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE'
    } else { $null }
}
$sistemIlkeKaydi = Dene 'ilkeSistem' {
    if (Test-Path -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System') {
        Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System'
    } else { $null }
}

function Ilke-Sayisi {
    # Kayıt değerini tamsayıya çevirir; değer yoksa ya da çevrilemezse $null (JSON'da sayı ya da null olur, dize DEĞİL).
    param($Deger)
    if ($null -eq $Deger) { return $null }
    try { return [int]$Deger } catch { return $null }
}

$ilkeler = [ordered]@{
    noAutoUpdate                  = Ilke-Sayisi (Ozellik $guncellemeKaydi 'NoAutoUpdate')
    disablePrivacyExperience      = Ilke-Sayisi (Ozellik $oobeIlkeKaydi 'DisablePrivacyExperience')
    localAccountTokenFilterPolicy = Ilke-Sayisi (Ozellik $sistemIlkeKaydi 'LocalAccountTokenFilterPolicy')
}

# ---- Donanım ----
$ramHam = Ozellik $sistem 'TotalPhysicalMemory'
$ramMB = $null
if ($null -ne $ramHam) { $ramMB = [long][math]::Round([double]$ramHam / 1MB) }
$islemciHam = Ozellik $sistem 'NumberOfLogicalProcessors'
$cpu = $null
if ($null -ne $islemciHam) { $cpu = [int]$islemciHam }

$disk = Dene 'disk' { Get-PSDrive -Name C }
$diskKullanilan = Ozellik $disk 'Used'
$diskBos = Ozellik $disk 'Free'
$diskToplamGB = $null
$diskBosGB = $null
if (($null -ne $diskKullanilan) -and ($null -ne $diskBos)) {
    $diskToplamGB = [math]::Round(([double]$diskKullanilan + [double]$diskBos) / 1GB, 1)
    $diskBosGB = [math]::Round([double]$diskBos / 1GB, 1)
}

$hesaplar = Dene 'yerelHesaplar' {
    @(Get-LocalUser | ForEach-Object { [ordered]@{ ad = [string]$_.Name; etkin = [bool]$_.Enabled } })
}
if ($null -eq $hesaplar) { $hesaplar = @() }

# ---- Etkileşimli oturum, profil klasörleri, otomatik oturum açma (K-YW-29) ----
# Winlogon değerleri YALNIZ adla okunur: ad verilmeden Get-ItemProperty bütün değerleri, düz metin parola değeri dahil, belleğe okurdu.
$etkilesimli = Ozellik $sistem 'UserName'
$profilKlasorleri = @(Dene 'profilKlasorleri' {
    @(Get-ChildItem -LiteralPath 'C:\Users' -Directory | ForEach-Object { [string]$_.Name })
} | Where-Object { $null -ne $_ })
$otomatikHam = Dene 'autoLogonEtkin' { Get-ItemPropertyValue -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' -Name 'AutoAdminLogon' }
$otomatikKullanici = Dene 'autoLogonKullanici' { Get-ItemPropertyValue -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' -Name 'DefaultUserName' }
$otomatikEtkin = ($null -ne $otomatikHam) -and ([string]$otomatikHam -eq '1')

$ipv4 = Dene 'ipv4' {
    $adresler = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { ($_.IPAddress -notlike '127.*') -and ($_.IPAddress -notlike '169.254.*') })
    if ($adresler.Count -gt 0) { [string]$adresler[0].IPAddress } else { $null }
}

$sonuc = [ordered]@{
    urun                  = Ozellik $isletim 'Caption'
    urunKayit             = Ozellik $surumKaydi 'ProductName'
    surum                 = Ozellik $surumKaydi 'EditionID'
    yapi                  = Ozellik $surumKaydi 'CurrentBuild'
    yapiRevizyon          = Ozellik $surumKaydi 'UBR'
    gorunenSurum          = Ozellik $surumKaydi 'DisplayVersion'
    dil                   = $sistemDili
    uiDili                = $arayuzDili
    saatDilimi            = $saatDilimi
    bilgisayarAdi         = $env:COMPUTERNAME
    kullanici             = $env:USERNAME
    etkilesimliKullanici  = $etkilesimli
    profilYolu            = $profilYolu
    profilKlasorleri      = @($profilKlasorleri)
    yonetici              = $yonetici
    yerelHesaplar         = @($hesaplar)
    autoLogon             = [ordered]@{ etkin = $otomatikEtkin; kullanici = $otomatikKullanici }
    vcRuntime             = [ordered]@{ kurulu = $vcKurulu; surum = $vcSurum }
    sac                   = [ordered]@{ deger = $sacDeger; durum = $sacDurum }
    defender              = [ordered]@{ gercekZamanli = $gercekZamanli; antivirus = $antivirus; imzaSurumu = $imzaSurumu }
    smartScreen           = $smartScreen
    windowsUpdateOtomatik = $guncellemeOtomatik
    ilkeler               = $ilkeler
    ramMB                 = $ramMB
    cpu                   = $cpu
    diskGB                = [ordered]@{ toplam = $diskToplamGB; bos = $diskBosGB }
    ipv4                  = $ipv4
    hatalar               = @($hatalar)
}

ConvertTo-Json -InputObject $sonuc -Depth 6 -Compress
