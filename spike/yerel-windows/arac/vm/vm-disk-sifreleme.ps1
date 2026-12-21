# vm-disk-sifreleme.ps1 - Y6-0 host runner: measures which path reads "is this disk encrypted" WITHOUT admin rights (P1).
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File vm-disk-sifreleme.ps1 [-Prova] [-Cikti <file>]
#   -Cikti default: spike/yerel-windows/olcum/y6-0-disk-sifreleme.json (derived from this script's folder).
# Real mode (run ONLY by the team lead, card Rev. 2): reverts the IlkAdimDeneme VM to "temiz", ejects the image of every DVD
#   drive (the guest must not see the media, otherwise BitLocker refuses with 0x80310030), starts it, waits for the interactive
#   session, prepares the guest (probe + wrapper files, a non-admin local account, its auto-logon values, two scheduled tasks;
#   stops with "hazirlik dvd-medya-gorunuyor" if the guest still sees a DVD medium) and walks eleven steps in a fixed order:
#   taban, taban-bdesvc-durmus, acik, acik-bdesvc-durmus, askida, cozuluyor, kapali, sifreleniyor, acik-yeniden (ayak
#   "yonetici": the admin account owns the desktop) and standart-acik, standart-askida (ayak "standart": auto-logon switched
#   to the non-admin account and the guest restarted). Each step runs its action, records the REAL state (Get-BitLockerVolume,
#   protector TYPE names only), takes the readings of its two sessions (yonetici: etkilesimli-sinirli, psdirect-yonetici;
#   standart: standart-etkilesimli, psdirect-yonetici; taban, acik, kapali, standart-acik: each session twice, sira 1 and 2)
#   and finally undoes its action. Errors are soft: a failing action, wait or reading is written to that step's "hata" and
#   the run goes on. The VM is ALWAYS shut down and reverted to "temiz" in the finally block (success, error or time limit).
#   Time limits: 45 min total, 10 min each for decryption and encryption to finish, 6 min for the non-admin session.
# Secrets: the host password is used only inside vm-ortak.ps1. The non-admin account's password is generated INSIDE the guest,
#   used in the same guest block for New-LocalUser and the Winlogon DefaultPassword value, and never leaves the guest.
#   No recovery password protector is added (TPM only).
# Prova mode (-Prova): no Hyper-V command, no VM-touching vm-ortak.ps1 function and no password file. Every state changing
#   action, the DVD eject and the restart are skipped (atlandi: true, gercek: null); for each session the probe runs on the
#   host as a real process.
# Last stdout line: OLCUM_OK | OLCUM_OK prova (exit 0) or OLCUM_HATA <stage> <message> (exit 1). On error the measurement file
#   still holds everything collected so far. Progress lines go through Yaz-Satir.
# File is pure ASCII on purpose (Windows PowerShell 5.1 misreads non-ASCII text in a UTF-8 file without BOM); Turkish constants
#   come from vm-ortak.ps1.
[CmdletBinding(PositionalBinding = $false)]
param(
    [switch]$Prova,
    [string]$Cikti = ''
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

# =====================================================================================
# Settings and state
# =====================================================================================
$script:ProvaKipi = [bool]$Prova
$script:SondaYolu = Join-Path $PSScriptRoot 'disk-sifreleme-sonda.ps1'
if ([string]::IsNullOrEmpty($Cikti)) {
    $Cikti = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\olcum\y6-0-disk-sifreleme.json'))
}
$script:CiktiYolu = $Cikti

$script:Kok = 'C:\IlkAdimOlcum'
$script:StandartHesap = 'olcum-standart'
$script:Harf = 'C'
$script:SurucuListesi = 'C,Q'
$script:Oturumlar = @{
    yonetici = @('etkilesimli-sinirli', 'psdirect-yonetici')
    standart = @('standart-etkilesimli', 'psdirect-yonetici')
}
$script:ToplamTavanSn = 45 * 60
$script:BitisTavanSn = 10 * 60
$script:StandartOturumTavanSn = 6 * 60
$script:OkumaZamanAsimiSn = 120
$script:Saat = [System.Diagnostics.Stopwatch]::StartNew()
$script:Asama = 'baslangic'
$script:VmBulundu = $false
$script:Baslatildi = $false
$script:Duraklatildi = $false
$script:StandartOturumAcik = $false
$script:Bdesvc = $null

$script:Olcum = [ordered]@{
    tarih      = (Get-Date).ToString('o')
    prova      = $script:ProvaKipi
    sureMs     = 0
    geriAlindi = $false
    hata       = $null
    vm         = [ordered]@{ ad = $script:VmAdi; kontrolNoktasi = 'temiz'; durumOnce = $null; durumSonra = $null }
    misafir    = [ordered]@{ urun = $null; yapi = $null; olmayanSurucu = 'Q'; standartHesap = $script:StandartHesap; dvdMedya = [string[]]@() }
    adimlar    = New-Object System.Collections.Generic.List[object]
    notlar     = New-Object System.Collections.Generic.List[string]
}

# Wrapper written into the guest: runs the probe as a child process and stores "<exit code> <ms>" (child start to end).
$script:SariciMetni = @'
# sarici.ps1 - written into the guest by vm-disk-sifreleme.ps1 (Y6-0). Runs the probe as a child process and stores
# its exit code and wall time (child process start to end) in the -Zaman file as "<exit code> <ms>".
param([string]$Sonda, [string]$Surucu, [string]$Cikti, [string]$Zaman)
$saat = [System.Diagnostics.Stopwatch]::StartNew()
$null = & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $Sonda -Surucu $Surucu -Cikti $Cikti
$kod = $LASTEXITCODE
$ms = $saat.ElapsedMilliseconds
$gecici = $Zaman + '.tmp'
[System.IO.File]::WriteAllText($gecici, ('{0} {1}' -f $kod, $ms))
Move-Item -LiteralPath $gecici -Destination $Zaman -Force
'@

# =====================================================================================
# Guest script blocks (real mode only; they run inside the guest, elevated)
# =====================================================================================
$script:GOturum = {
    [string](Get-CimInstance -ClassName Win32_ComputerSystem).UserName
}

$script:GHazirlik = {
    param([string]$Kok, [string]$SondaMetni, [string]$SariciMetni, [string]$StandartHesap)
    $ErrorActionPreference = 'Stop'
    $hatalar = New-Object System.Collections.Generic.List[string]
    New-Item -ItemType Directory -Force -Path $Kok | Out-Null
    # Authenticated Users (S-1-5-11) may write the output files (the non-admin account runs one of the tasks).
    $ErrorActionPreference = 'Continue'
    & icacls.exe $Kok /grant '*S-1-5-11:(OI)(CI)M' 2>&1 | Out-Null
    $ErrorActionPreference = 'Stop'
    $ascii = [System.Text.Encoding]::ASCII
    $sonda = Join-Path $Kok 'disk-sifreleme-sonda.ps1'
    $sarici = Join-Path $Kok 'sarici.ps1'
    [System.IO.File]::WriteAllText($sonda, $SondaMetni, $ascii)
    [System.IO.File]::WriteAllText($sarici, $SariciMetni, $ascii)
    $urun = $null
    $yapi = $null
    try {
        # The registry ProductName says "Windows 10 Pro" on Windows 11; the OS caption is the reliable product name.
        $urun = [string](Get-CimInstance -ClassName Win32_OperatingSystem).Caption
        $cv = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
        $yapi = ('{0}.{1}' -f $cv.CurrentBuild, $cv.UBR)
    } catch { [void]$hatalar.Add('surum: ' + $_.Exception.Message) }
    # "<drive>=<MediaLoaded>" per DVD drive; the host stops the run if any is True.
    $dvd = New-Object System.Collections.Generic.List[string]
    try {
        foreach ($c in @(Get-CimInstance -ClassName Win32_CDROMDrive)) {
            if ($null -ne $c) { [void]$dvd.Add(('{0}={1}' -f $c.Drive, $c.MediaLoaded)) }
        }
    } catch { [void]$hatalar.Add('dvd: ' + $_.Exception.Message) }
    $varolan = @([System.IO.DriveInfo]::GetDrives() | ForEach-Object { ([string]$_.Name).Substring(0, 1).ToUpperInvariant() })
    $olmayan = 'Q'
    foreach ($aday in @('Q', 'Z', 'Y', 'X', 'W', 'V')) {
        if (-not ($varolan -contains $aday)) { $olmayan = $aday; break }
    }
    $liste = 'C,' + $olmayan
    $ayar = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
    $argumanKalibi = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}" -Sonda "{1}" -Surucu {2} -Cikti "{3}" -Zaman "{4}"'
    # Interactive session of the auto-logon admin account, filtered (Limited) token: the product's real condition.
    try {
        $tur = 'etkilesimli-sinirli'
        $arguman = $argumanKalibi -f $sarici, $sonda, $liste, (Join-Path $Kok ('cikti-' + $tur + '.json')), (Join-Path $Kok ('zaman-' + $tur + '.txt'))
        $eylem = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguman
        $kimlik = [string][System.Security.Principal.WindowsIdentity]::GetCurrent().Name
        $sorumlu = New-ScheduledTaskPrincipal -UserId $kimlik -LogonType Interactive -RunLevel Limited
        Register-ScheduledTask -TaskName ('IlkAdimOlcum-' + $tur) -InputObject (New-ScheduledTask -Action $eylem -Principal $sorumlu -Settings $ayar) -Force | Out-Null
    } catch { [void]$hatalar.Add('gorev etkilesimli-sinirli: ' + $_.Exception.Message) }
    # Non-admin local account and its auto-logon values (effective only at the restart of step standart-acik).
    # The password is generated here, used only for New-LocalUser and Winlogon DefaultPassword, and never returned.
    $parola = $null
    $guvenli = $null
    try {
        $kume = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
        $uretec = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $tampon = New-Object byte[] 32
        $uretec.GetBytes($tampon)
        $uretec.Dispose()
        $olusturucu = New-Object System.Text.StringBuilder
        foreach ($b in $tampon) { [void]$olusturucu.Append($kume[$b % $kume.Length]) }
        $parola = $olusturucu.ToString() + 'Aa1!'
        $guvenli = ConvertTo-SecureString -String $parola -AsPlainText -Force
        if (@(Get-LocalUser -Name $StandartHesap -ErrorAction SilentlyContinue).Count -eq 0) {
            New-LocalUser -Name $StandartHesap -Password $guvenli -PasswordNeverExpires -AccountNeverExpires -Description 'Y6-0 olcum' | Out-Null
        }
        try { Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $StandartHesap -ErrorAction Stop } catch { }
        $wl = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
        Set-ItemProperty -Path $wl -Name 'DefaultUserName' -Value $StandartHesap
        Set-ItemProperty -Path $wl -Name 'DefaultDomainName' -Value $env:COMPUTERNAME
        Set-ItemProperty -Path $wl -Name 'DefaultPassword' -Value $parola
        Set-ItemProperty -Path $wl -Name 'AutoAdminLogon' -Value '1'
        if ($null -ne (Get-ItemProperty -Path $wl -Name 'AutoLogonCount' -ErrorAction SilentlyContinue)) {
            Remove-ItemProperty -Path $wl -Name 'AutoLogonCount'
        }
    } catch {
        $mesaj = [string]$_.Exception.Message
        if (-not [string]::IsNullOrEmpty($parola)) { $mesaj = $mesaj.Replace($parola, '***') }
        [void]$hatalar.Add('standart hesap: ' + $mesaj)
    } finally {
        $parola = $null
        $guvenli = $null
    }
    # Interactive session of the non-admin account (after the restart), Limited token. No password is stored.
    try {
        $tur = 'standart-etkilesimli'
        $arguman = $argumanKalibi -f $sarici, $sonda, $liste, (Join-Path $Kok ('cikti-' + $tur + '.json')), (Join-Path $Kok ('zaman-' + $tur + '.txt'))
        $eylem = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguman
        $sorumlu = New-ScheduledTaskPrincipal -UserId ($env:COMPUTERNAME + '\' + $StandartHesap) -LogonType Interactive -RunLevel Limited
        Register-ScheduledTask -TaskName ('IlkAdimOlcum-' + $tur) -InputObject (New-ScheduledTask -Action $eylem -Principal $sorumlu -Settings $ayar) -Force | Out-Null
    } catch { [void]$hatalar.Add('gorev standart-etkilesimli: ' + $_.Exception.Message) }
    [pscustomobject]@{ urun = $urun; yapi = $yapi; olmayan = $olmayan; dvdMedya = [string[]]$dvd.ToArray(); hatalar = [string[]]$hatalar.ToArray() }
}

$script:GOkuma = {
    param([string]$Tur, [string]$Kok, [string]$Liste, [int]$ZamanAsimiSn)
    $ErrorActionPreference = 'Stop'
    $cikisKodu = $null
    $disSureMs = $null
    $json = ''
    $hata = ''
    try {
        $sonda = Join-Path $Kok 'disk-sifreleme-sonda.ps1'
        if ($Tur -eq 'psdirect-yonetici') {
            $ErrorActionPreference = 'Continue'
            $saat = [System.Diagnostics.Stopwatch]::StartNew()
            $cikti = @(& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $sonda -Surucu $Liste 2>$null)
            $cikisKodu = [int]$LASTEXITCODE
            $disSureMs = [long]$saat.ElapsedMilliseconds
            $ErrorActionPreference = 'Stop'
            $satir = @($cikti | Where-Object { ([string]$_).TrimStart().StartsWith('{') } | Select-Object -Last 1)
            if ($satir.Count -gt 0) { $json = [string]$satir[0] }
        } else {
            $gorev = 'IlkAdimOlcum-' + $Tur
            $jsonYol = Join-Path $Kok ('cikti-' + $Tur + '.json')
            $zamanYol = Join-Path $Kok ('zaman-' + $Tur + '.txt')
            foreach ($yol in @($jsonYol, $zamanYol)) {
                if (Test-Path -LiteralPath $yol) { Remove-Item -LiteralPath $yol -Force }
            }
            # A previous instance still closing would make IgnoreNew swallow the start: wait up to 15 s for it to leave Running.
            $onceki = [System.Diagnostics.Stopwatch]::StartNew()
            while ($onceki.Elapsed.TotalSeconds -lt 15) {
                $durum = ''
                try { $durum = [string](Get-ScheduledTask -TaskName $gorev).State } catch { break }
                if ($durum -ne 'Running') { break }
                Start-Sleep -Milliseconds 200
            }
            Start-ScheduledTask -TaskName $gorev
            $saat = [System.Diagnostics.Stopwatch]::StartNew()
            $erkenBitti = $false
            while (($saat.Elapsed.TotalSeconds -lt $ZamanAsimiSn) -and (-not (Test-Path -LiteralPath $zamanYol))) {
                # Early exit: the task ended (not Running) without writing its result. If the state cannot be read, keep waiting.
                if ($saat.Elapsed.TotalSeconds -ge 5) {
                    $durum = 'Running'
                    try { $durum = [string](Get-ScheduledTask -TaskName $gorev).State } catch { $durum = 'Running' }
                    if (($durum -ne 'Running') -and (-not (Test-Path -LiteralPath $zamanYol))) { $erkenBitti = $true; break }
                }
                Start-Sleep -Milliseconds 200
            }
            if ($erkenBitti -and (-not (Test-Path -LiteralPath $zamanYol))) {
                $bilgi = Get-ScheduledTaskInfo -TaskName $gorev
                throw ('gorev-sonuc-uretmedi {0} sn, gorev sonucu 0x{1:X8}' -f [int]$saat.Elapsed.TotalSeconds, [long]$bilgi.LastTaskResult)
            }
            if (-not (Test-Path -LiteralPath $zamanYol)) {
                $bilgi = Get-ScheduledTaskInfo -TaskName $gorev
                throw ('zaman-asimi {0} sn, gorev sonucu 0x{1:X8}' -f $ZamanAsimiSn, [long]$bilgi.LastTaskResult)
            }
            $parca = @(([System.IO.File]::ReadAllText($zamanYol)).Trim() -split '\s+')
            $cikisKodu = [int]$parca[0]
            $disSureMs = [long]$parca[1]
            if (Test-Path -LiteralPath $jsonYol) { $json = ([System.IO.File]::ReadAllText($jsonYol)).Trim() }
            else { $hata = 'cikti-dosyasi-yok' }
        }
    } catch {
        $hata = (([string]$_.Exception.Message) -replace '\s+', ' ').Trim()
    }
    [pscustomobject]@{ cikisKodu = $cikisKodu; disSureMs = $disSureMs; json = $json; hata = $hata }
}

$script:GGercek = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    $v = Get-BitLockerVolume -MountPoint ($Harf + ':')
    $tipler = New-Object System.Collections.Generic.List[string]
    foreach ($k in @($v.KeyProtector)) {
        if ($null -ne $k) { [void]$tipler.Add([string]$k.KeyProtectorType) }
    }
    [pscustomobject]@{
        volumeStatus         = [string]$v.VolumeStatus
        protectionStatus     = [string]$v.ProtectionStatus
        encryptionPercentage = [double]$v.EncryptionPercentage
        lockStatus           = [string]$v.LockStatus
        keyProtectorTypes    = [string[]]$tipler.ToArray()
    }
}

$script:GBdesvcDurdur = {
    $ErrorActionPreference = 'Stop'
    $s = Get-Service -Name BDESVC
    $durumOnce = [string]$s.Status
    $baslangicOnce = [string]$s.StartType
    Set-Service -Name BDESVC -StartupType Disabled
    if ($durumOnce -ne 'Stopped') { Stop-Service -Name BDESVC -Force }
    [pscustomobject]@{ durumOnce = $durumOnce; baslangicOnce = $baslangicOnce; durumSonra = [string](Get-Service -Name BDESVC).Status }
}

$script:GBdesvcGeri = {
    param([string]$Baslangic, [string]$Durum)
    $ErrorActionPreference = 'Stop'
    Set-Service -Name BDESVC -StartupType $Baslangic
    if ($Durum -eq 'Running') { Start-Service -Name BDESVC }
    [string](Get-Service -Name BDESVC).Status
}

$script:GSifrelemeBaslat = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    $m = $Harf + ':'
    Enable-BitLocker -MountPoint $m -TpmProtector -UsedSpaceOnly -SkipHardwareTest -WarningAction SilentlyContinue | Out-Null
    # Pause at once so the intermediate state does not slip away; retry while encryption is still starting.
    $ErrorActionPreference = 'Continue'
    $kod = $null
    for ($i = 0; $i -lt 20; $i++) {
        & manage-bde.exe -pause $m 2>&1 | Out-Null
        $kod = [int]$LASTEXITCODE
        if ($kod -eq 0) { break }
        Start-Sleep -Milliseconds 500
    }
    $kod
}

$script:GManageBde = {
    param([string]$Islem, [string]$Harf)
    $ErrorActionPreference = 'Continue'
    & manage-bde.exe ('-' + $Islem) ($Harf + ':') 2>&1 | Out-Null
    [int]$LASTEXITCODE
}

$script:GKorumaAc = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    $m = $Harf + ':'
    Add-BitLockerKeyProtector -MountPoint $m -TpmProtector -WarningAction SilentlyContinue | Out-Null
    $surduruldu = $false
    if ([string](Get-BitLockerVolume -MountPoint $m).ProtectionStatus -ne 'On') {
        Resume-BitLocker -MountPoint $m | Out-Null
        $surduruldu = $true
    }
    [pscustomobject]@{ surduruldu = $surduruldu }
}

$script:GYenidenBaslat = {
    # shutdown.exe returns at once and restarts after 5 s, so the PowerShell Direct call ends cleanly before the guest goes
    # down (a Restart-Computer call would drop the session and the caller could retry it on the freshly booted guest).
    $ErrorActionPreference = 'Continue'
    & shutdown.exe /r /f /t 5 2>&1 | Out-Null
    [int]$LASTEXITCODE
}

$script:GAskiyaAl = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    Suspend-BitLocker -MountPoint ($Harf + ':') -RebootCount 0 | Out-Null
    'ok'
}

$script:GSurdur = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    Resume-BitLocker -MountPoint ($Harf + ':') | Out-Null
    'ok'
}

$script:GCoz = {
    param([string]$Harf)
    $ErrorActionPreference = 'Stop'
    $m = $Harf + ':'
    Disable-BitLocker -MountPoint $m | Out-Null
    $ErrorActionPreference = 'Continue'
    $kod = $null
    for ($i = 0; $i -lt 20; $i++) {
        & manage-bde.exe -pause $m 2>&1 | Out-Null
        $kod = [int]$LASTEXITCODE
        if ($kod -eq 0) { break }
        Start-Sleep -Milliseconds 500
    }
    $kod
}

# =====================================================================================
# Helpers
# =====================================================================================
function Kisa-Hata {
    # Real mode: Hata-Metni (masks the host password). Prova: the same trimming without touching the password file.
    param($Kayit)
    if (-not $script:ProvaKipi) { return (Hata-Metni $Kayit) }
    $metin = ''
    if ($null -ne $Kayit) {
        if ($Kayit -is [System.Management.Automation.ErrorRecord]) { $metin = [string]$Kayit.Exception.Message }
        else { $metin = [string]$Kayit }
    }
    $metin = ($metin -replace '\s+', ' ').Trim()
    if ($metin.Length -gt 240) { $metin = $metin.Substring(0, 240) }
    return $metin
}

function Not-Ekle {
    param([string]$Metin)
    [void]$script:Olcum['notlar'].Add($Metin)
}

function Al-Ozellik {
    # Under StrictMode a missing property throws; this returns $null instead.
    param($Nesne, [string]$Ad)
    if ($null -eq $Nesne) { return $null }
    if ($Nesne -is [System.Collections.IDictionary]) { return $Nesne[$Ad] }
    $ozellik = $Nesne.PSObject.Properties[$Ad]
    if ($null -eq $ozellik) { return $null }
    return $ozellik.Value
}

function Tavan-Denetle {
    if ($script:Saat.Elapsed.TotalSeconds -gt $script:ToplamTavanSn) { throw 'TAVAN toplam-sure-asildi' }
}

function Tavan-Mi {
    param($Kayit)
    return ([string]$Kayit.Exception.Message).StartsWith('TAVAN')
}

function Misafir-Betik {
    # Runs a guest script block (real mode only) and returns its last output object; throws when the call fails.
    param([scriptblock]$Betik, [object[]]$Arguman = @(), [int]$ZamanAsimiSn = 60)
    $cevap = Misafirde-Kos -Betik $Betik -Arguman $Arguman -ZamanAsimiSn $ZamanAsimiSn
    if (-not $cevap.Ok) { throw ('misafir-cagrisi ' + [string]$cevap.Hata) }
    $veri = @($cevap.Veri)
    if ($veri.Count -eq 0) { return $null }
    return $veri[$veri.Count - 1]
}

function Gercek-Oku {
    $v = Misafir-Betik -Betik $script:GGercek -Arguman @($script:Harf) -ZamanAsimiSn 90
    if ($null -eq $v) { throw 'gercek-bos' }
    $tipler = New-Object System.Collections.Generic.List[string]
    foreach ($t in @(Al-Ozellik $v 'keyProtectorTypes')) {
        if ($null -ne $t) { [void]$tipler.Add([string]$t) }
    }
    return [ordered]@{
        volumeStatus         = [string](Al-Ozellik $v 'volumeStatus')
        protectionStatus     = [string](Al-Ozellik $v 'protectionStatus')
        encryptionPercentage = [double](Al-Ozellik $v 'encryptionPercentage')
        lockStatus           = [string](Al-Ozellik $v 'lockStatus')
        keyProtectorTypes    = $tipler.ToArray()
    }
}

function Yerel-Sonda-Kos {
    # Prova: runs the probe on the host as a real process; the same result shape as the guest reading block.
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $psi.Arguments = ('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{0}" -Surucu {1}' -f $script:SondaYolu, $script:SurucuListesi)
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $surec = [System.Diagnostics.Process]::Start($psi)
    try {
        $hataGorevi = $surec.StandardError.ReadToEndAsync()
        $cikti = $surec.StandardOutput.ReadToEnd()
        $surec.WaitForExit()
        $sure = [long]$saat.ElapsedMilliseconds
        $hataMetni = ([string]$hataGorevi.Result).Trim()
        $satir = @(($cikti -split "`r?`n") | Where-Object { $_.TrimStart().StartsWith('{') } | Select-Object -Last 1)
        $json = ''
        if ($satir.Count -gt 0) { $json = [string]$satir[0] }
        return [pscustomobject]@{ cikisKodu = [int]$surec.ExitCode; disSureMs = $sure; json = $json; hata = $hataMetni }
    } finally {
        $surec.Dispose()
    }
}

function Okuma-Al {
    param([string]$Oturum, [int]$Sira)
    $okuma = [ordered]@{ oturum = $Oturum; sira = $Sira; cikisKodu = $null; disSureMs = $null; sonda = $null; hata = $null }
    try {
        if ($script:ProvaKipi) {
            $r = Yerel-Sonda-Kos
        } else {
            $r = Misafir-Betik -Betik $script:GOkuma -Arguman @($Oturum, $script:Kok, $script:SurucuListesi, $script:OkumaZamanAsimiSn) -ZamanAsimiSn ($script:OkumaZamanAsimiSn + 60)
        }
        $okuma['cikisKodu'] = Al-Ozellik $r 'cikisKodu'
        $okuma['disSureMs'] = Al-Ozellik $r 'disSureMs'
        $json = [string](Al-Ozellik $r 'json')
        $hata = [string](Al-Ozellik $r 'hata')
        if ($json -ne '') { $okuma['sonda'] = $json | ConvertFrom-Json }
        elseif ($hata -eq '') { $hata = 'json-yok' }
        if ($hata -ne '') { $okuma['hata'] = Kisa-Hata $hata }
    } catch {
        $okuma['hata'] = Kisa-Hata $_
    }
    $deger = 'yok'
    $sonda = $okuma['sonda']
    if ($null -ne $sonda) {
        foreach ($s in @(Al-Ozellik $sonda 'surucular')) {
            if ([string](Al-Ozellik $s 'harf') -eq $script:Harf) { $deger = [string](Al-Ozellik (Al-Ozellik $s 'shell') 'deger') }
        }
    }
    Yaz-Satir ('  okuma {0} #{1}: cikis={2} sure={3} ms {4}={5} hata={6}' -f $Oturum, $Sira, $okuma['cikisKodu'], $okuma['disSureMs'], $script:Harf, $deger, $okuma['hata'])
    return $okuma
}

function Adim-Kos {
    # One state: action (real mode) -> real state -> readings -> undo (finally, real mode). Errors are collected in "hata".
    # An action returns '' (ok), 'ATLANDI <reason>' (state could not be produced: no real state, no readings) or another text
    # (error, run goes on). Ayak selects the two sessions. Atla (real mode only): record the step as skipped with this reason.
    param([string]$Ad, [string]$Ayak, [scriptblock]$Islem = $null, [scriptblock]$Geri = $null, [int]$Tekrar = 1, [string]$Atla = '')
    Yaz-Satir ('Adim: ' + $Ad)
    $adim = [ordered]@{ ad = $Ad; ayak = $Ayak; atlandi = $false; hata = $null; gercek = $null; okumalar = (New-Object System.Collections.Generic.List[object]) }
    [void]$script:Olcum['adimlar'].Add($adim)
    if ((-not $script:ProvaKipi) -and ($Atla -ne '')) {
        $adim['atlandi'] = $true
        $adim['hata'] = $Atla
        return
    }
    $hatalar = New-Object System.Collections.Generic.List[string]
    try {
        Tavan-Denetle
        if ($script:ProvaKipi) {
            $adim['atlandi'] = $true
        } else {
            if ($null -ne $Islem) {
                try {
                    $mesaj = [string](& $Islem)
                    if ($mesaj.StartsWith('ATLANDI ')) {
                        $adim['atlandi'] = $true
                        [void]$hatalar.Add($mesaj.Substring(8))
                        return
                    } elseif ($mesaj -ne '') {
                        [void]$hatalar.Add('islem: ' + $mesaj)
                    }
                } catch {
                    if (Tavan-Mi $_) { throw }
                    [void]$hatalar.Add('islem: ' + (Kisa-Hata $_))
                }
            }
            try { $adim['gercek'] = Gercek-Oku } catch { [void]$hatalar.Add('gercek: ' + (Kisa-Hata $_)) }
            Yaz-Satir ('  gercek: {0}' -f (ConvertTo-Json -InputObject $adim['gercek'] -Compress))
        }
        foreach ($oturum in $script:Oturumlar[$Ayak]) {
            for ($sira = 1; $sira -le $Tekrar; $sira++) {
                Tavan-Denetle
                [void]$adim['okumalar'].Add((Okuma-Al -Oturum $oturum -Sira $sira))
            }
        }
    } catch {
        if (Tavan-Mi $_) { throw }
        [void]$hatalar.Add((Kisa-Hata $_))
    } finally {
        if ((-not $script:ProvaKipi) -and ($null -ne $Geri)) {
            try {
                $mesaj = [string](& $Geri)
                if ($mesaj -ne '') { [void]$hatalar.Add('geri: ' + $mesaj) }
            } catch {
                [void]$hatalar.Add('geri: ' + (Kisa-Hata $_))
            }
        }
        if ($hatalar.Count -gt 0) { $adim['hata'] = ($hatalar -join ' | ') }
    }
}

# =====================================================================================
# Step actions (real mode only; Adim-Kos never runs them in prova)
# =====================================================================================
$script:IslemBdesvcDurdur = {
    $script:Bdesvc = $null
    $r = Misafir-Betik -Betik $script:GBdesvcDurdur -ZamanAsimiSn 90
    $script:Bdesvc = $r
    Not-Ekle ('bdesvc durdur: once={0}/{1} sonra={2}' -f (Al-Ozellik $r 'durumOnce'), (Al-Ozellik $r 'baslangicOnce'), (Al-Ozellik $r 'durumSonra'))
    if ([string](Al-Ozellik $r 'durumSonra') -ne 'Stopped') { return ('bdesvc-durmadi durum=' + [string](Al-Ozellik $r 'durumSonra')) }
    return ''
}

$script:GeriBdesvc = {
    # BDESVC default on Windows 11 is Manual (trigger start); used when the stop action failed before reporting.
    $baslangic = 'Manual'
    $durum = 'Stopped'
    if ($null -ne $script:Bdesvc) {
        $baslangic = [string](Al-Ozellik $script:Bdesvc 'baslangicOnce')
        $durum = [string](Al-Ozellik $script:Bdesvc 'durumOnce')
    }
    $son = Misafir-Betik -Betik $script:GBdesvcGeri -Arguman @($baslangic, $durum) -ZamanAsimiSn 90
    Not-Ekle ('bdesvc geri: baslangic={0} durum={1}' -f $baslangic, [string]$son)
    return ''
}

function Donusum-Baslat {
    # Starts decryption or encryption (guest block that also pauses it) and reports the manage-bde pause exit code.
    param([scriptblock]$Betik, [string]$Ad)
    $script:Baslatildi = $false
    $script:Duraklatildi = $false
    $kod = Misafir-Betik -Betik $Betik -Arguman @($script:Harf) -ZamanAsimiSn 180
    $script:Baslatildi = $true
    Not-Ekle ('{0}: duraklatma manage-bde cikis={1}' -f $Ad, $kod)
    if ($kod -ne 0) { return ('duraklatilamadi manage-bde cikis=' + $kod) }
    $script:Duraklatildi = $true
    return ''
}

function Durum-Bekle {
    # Polls the real state every 3 s until VolumeStatus equals Hedef. Limit: 10 min, never beyond the total limit.
    param([string]$Hedef)
    $sinir = [Math]::Min([double]$script:BitisTavanSn, ($script:ToplamTavanSn - $script:Saat.Elapsed.TotalSeconds))
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $son = $null
    while ($true) {
        try {
            $son = Gercek-Oku
            if ($son['volumeStatus'] -eq $Hedef) {
                Not-Ekle ('{0}: {1} sn' -f $Hedef, [int]$saat.Elapsed.TotalSeconds)
                return ''
            }
            Yaz-Satir ('  bekleniyor {0}: {1} yuzde={2}' -f $Hedef, $son['volumeStatus'], $son['encryptionPercentage'])
        } catch {
            Yaz-Satir ('  durum yoklamasi: ' + (Kisa-Hata $_))
        }
        if ($saat.Elapsed.TotalSeconds -ge $sinir) {
            $durum = $null
            $yuzde = $null
            if ($null -ne $son) { $durum = $son['volumeStatus']; $yuzde = $son['encryptionPercentage'] }
            return ('bekleme-bitmedi {0} {1} sn, durum={2} yuzde={3}' -f $Hedef, [int]$saat.Elapsed.TotalSeconds, $durum, $yuzde)
        }
        Start-Sleep -Seconds 3
    }
}

function Surdur-Ve-Bekle {
    # Undo of cozuluyor / sifreleniyor: resume the paused conversion and wait until VolumeStatus equals Hedef.
    param([string]$Hedef)
    if (-not $script:Baslatildi) { return '' }
    $mesajlar = New-Object System.Collections.Generic.List[string]
    if ($script:Duraklatildi) {
        $kod = Misafir-Betik -Betik $script:GManageBde -Arguman @('resume', $script:Harf) -ZamanAsimiSn 60
        Not-Ekle ('surdur ({0}): manage-bde cikis={1}' -f $Hedef, $kod)
        if ($kod -ne 0) { [void]$mesajlar.Add('surdurulemedi manage-bde cikis=' + $kod) }
    }
    $bekleme = Durum-Bekle -Hedef $Hedef
    if ($bekleme -ne '') { [void]$mesajlar.Add($bekleme) }
    return ($mesajlar -join '; ')
}

$script:IslemCoz = { Donusum-Baslat -Betik $script:GCoz -Ad 'cozme' }
$script:GeriCozme = { Surdur-Ve-Bekle -Hedef 'FullyDecrypted' }
$script:IslemSifreleme = { Donusum-Baslat -Betik $script:GSifrelemeBaslat -Ad 'sifreleme' }
$script:GeriSifreleme = { Surdur-Ve-Bekle -Hedef 'FullyEncrypted' }

$script:IslemKorumaAc = {
    $r = Misafir-Betik -Betik $script:GKorumaAc -Arguman @($script:Harf) -ZamanAsimiSn 120
    Not-Ekle ('koruma ac: surduruldu={0}' -f (Al-Ozellik $r 'surduruldu'))
    return ''
}

$script:IslemStandartOturum = {
    # Auto-logon values were written in the preparation; the restart makes the non-admin account own the desktop.
    $script:StandartOturumAcik = $false
    try {
        $kod = Misafir-Betik -Betik $script:GYenidenBaslat -ZamanAsimiSn 60
        Not-Ekle ('yeniden baslat: shutdown cikis=' + $kod)
    } catch {
        Not-Ekle ('yeniden baslat cagrisi: ' + (Kisa-Hata $_))
    }
    Start-Sleep -Seconds 20
    if (-not (Oturum-Bekle -ZamanAsimiSn $script:StandartOturumTavanSn -Hesap $script:StandartHesap)) { return 'ATLANDI standart-oturum-acilmadi' }
    # Let the desktop settle before the first reading.
    Start-Sleep -Seconds 20
    $script:StandartOturumAcik = $true
    return ''
}

$script:IslemAskiyaAl = {
    [void](Misafir-Betik -Betik $script:GAskiyaAl -Arguman @($script:Harf) -ZamanAsimiSn 120)
    return ''
}

$script:GeriAskiya = {
    [void](Misafir-Betik -Betik $script:GSurdur -Arguman @($script:Harf) -ZamanAsimiSn 120)
    return ''
}

# =====================================================================================
# Flow
# =====================================================================================
function Adimlari-Kos {
    # Fixed order (F5, card Rev. 2). taban, acik, kapali, standart-acik: every session read twice (F8 condition 3).
    $script:Asama = 'adimlar'
    Adim-Kos -Ad 'taban' -Ayak 'yonetici' -Tekrar 2
    Adim-Kos -Ad 'taban-bdesvc-durmus' -Ayak 'yonetici' -Islem $script:IslemBdesvcDurdur -Geri $script:GeriBdesvc
    Adim-Kos -Ad 'acik' -Ayak 'yonetici' -Islem $script:IslemKorumaAc -Tekrar 2
    Adim-Kos -Ad 'acik-bdesvc-durmus' -Ayak 'yonetici' -Islem $script:IslemBdesvcDurdur -Geri $script:GeriBdesvc
    Adim-Kos -Ad 'askida' -Ayak 'yonetici' -Islem $script:IslemAskiyaAl -Geri $script:GeriAskiya
    Adim-Kos -Ad 'cozuluyor' -Ayak 'yonetici' -Islem $script:IslemCoz -Geri $script:GeriCozme
    Adim-Kos -Ad 'kapali' -Ayak 'yonetici' -Tekrar 2
    Adim-Kos -Ad 'sifreleniyor' -Ayak 'yonetici' -Islem $script:IslemSifreleme -Geri $script:GeriSifreleme
    Adim-Kos -Ad 'acik-yeniden' -Ayak 'yonetici'
    Adim-Kos -Ad 'standart-acik' -Ayak 'standart' -Islem $script:IslemStandartOturum -Tekrar 2
    $atla = ''
    if ((-not $script:ProvaKipi) -and (-not $script:StandartOturumAcik)) { $atla = 'standart-oturum-acilmadi' }
    Adim-Kos -Ad 'standart-askida' -Ayak 'standart' -Islem $script:IslemAskiyaAl -Geri $script:GeriAskiya -Atla $atla
}

function Vm-Kapat {
    $vm = Get-VM -Name $script:VmAdi
    if ($vm.State.ToString() -eq 'Off') { return }
    $is = Stop-VM -Name $script:VmAdi -Force -AsJob
    $kapandi = Bekle-Durum -Durum 'Off' -ZamanAsimiSn 120
    Remove-Job -Job $is -Force -ErrorAction SilentlyContinue
    if (-not $kapandi) {
        Not-Ekle 'Duzgun kapanis 2 dk icinde bitmedi; Stop-VM -TurnOff uygulandi.'
        Stop-VM -Name $script:VmAdi -TurnOff -Force
        [void](Bekle-Durum -Durum 'Off' -ZamanAsimiSn 60)
    }
}

function Oturum-Bekle {
    # Waits until the guest heartbeat is OK and the given account (default: the admin auto-logon account) owns the
    # interactive session.
    param([int]$ZamanAsimiSn, [string]$Hesap = $script:KullaniciAdi)
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($saat.Elapsed.TotalSeconds -lt $ZamanAsimiSn) {
        $vm = Get-VM -Name $script:VmAdi
        if (($vm.State.ToString() -eq 'Running') -and (([string]$vm.Heartbeat) -like 'Ok*')) {
            $cevap = Misafirde-Kos -Betik $script:GOturum -ZamanAsimiSn 30
            if ($cevap.Ok) {
                $ad = [string](@($cevap.Veri) | Select-Object -Last 1)
                if ($ad -like ('*\' + $Hesap)) {
                    Not-Ekle ('oturum acildi ({0}): {1} sn' -f $(if ($Hesap -eq $script:StandartHesap) { 'standart' } else { 'yonetici' }), [int]$saat.Elapsed.TotalSeconds)
                    return $true
                }
            }
        }
        Start-Sleep -Seconds 5
    }
    return $false
}

function Misafir-Hazirla {
    $sondaMetni = [System.IO.File]::ReadAllText($script:SondaYolu)
    $r = Misafir-Betik -Betik $script:GHazirlik -Arguman @($script:Kok, $sondaMetni, $script:SariciMetni, $script:StandartHesap) -ZamanAsimiSn 180
    if ($null -eq $r) { throw 'hazirlik-yanit-yok' }
    $script:Olcum['misafir']['urun'] = Al-Ozellik $r 'urun'
    $script:Olcum['misafir']['yapi'] = Al-Ozellik $r 'yapi'
    $olmayan = [string](Al-Ozellik $r 'olmayan')
    if ($olmayan -ne '') {
        $script:Olcum['misafir']['olmayanSurucu'] = $olmayan
        $script:SurucuListesi = $script:Harf + ',' + $olmayan
    }
    foreach ($h in @(Al-Ozellik $r 'hatalar')) {
        if ($null -ne $h) { Not-Ekle ('hazirlik: ' + (Kisa-Hata ([string]$h))) }
    }
    $dvd = New-Object System.Collections.Generic.List[string]
    foreach ($d in @(Al-Ozellik $r 'dvdMedya')) {
        if ($null -ne $d) { [void]$dvd.Add([string]$d) }
    }
    $script:Olcum['misafir']['dvdMedya'] = $dvd.ToArray()
    # With the medium visible the guest refuses protector changes (0x80310030): no BitLocker step may run.
    if (@($dvd | Where-Object { $_ -like '*=True' }).Count -gt 0) { throw 'dvd-medya-gorunuyor' }
}

function Gercek-Akisi {
    $script:Asama = 'onkosul'
    $vm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    if ($vm.Count -eq 0) { throw 'vm-yok' }
    if (@(Get-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -ErrorAction SilentlyContinue).Count -eq 0) { throw 'kontrol-noktasi-yok temiz' }
    $script:VmBulundu = $true
    $script:Olcum['vm']['durumOnce'] = $vm[0].State.ToString()
    $script:Asama = 'geri-al-baslangic'
    Yaz-Satir 'Baslangic: sanal makine kapatiliyor ve temiz e geri aliniyor'
    Vm-Kapat
    Restore-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -Confirm:$false
    # Eject every DVD image before start (Get-VMDvdDrive keeps showing the path afterwards; the guest check in the
    # preparation is the proof). Reverting to "temiz" brings the image back.
    $script:Asama = 'dvd'
    $dvdSayisi = 0
    foreach ($d in @(Get-VMDvdDrive -VMName $script:VmAdi)) {
        Set-VMDvdDrive -VMName $script:VmAdi -ControllerNumber $d.ControllerNumber -ControllerLocation $d.ControllerLocation -Path $null
        $dvdSayisi++
    }
    Not-Ekle ('dvd kalibi cikarildi: {0} surucu' -f $dvdSayisi)
    $script:Asama = 'baslat'
    Yaz-Satir 'Sanal makine baslatiliyor; etkilesimli oturum bekleniyor (en cok 6 dk)'
    Start-VM -Name $script:VmAdi
    if (-not (Oturum-Bekle -ZamanAsimiSn 360)) { throw 'oturum-acilmadi' }
    $script:Asama = 'hazirlik'
    Yaz-Satir 'Misafir hazirlaniyor (sonda, sarici, standart hesap, otomatik oturum, gorevler, dvd denetimi)'
    Misafir-Hazirla
    Adimlari-Kos
}

function Temizle-Ve-Geri-Al {
    # finally: shut down (2 min, then TurnOff) and revert to "temiz". Never throws.
    try { Vm-Kapat } catch { Not-Ekle ('kapatma: ' + (Kisa-Hata $_)) }
    try {
        Restore-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -Confirm:$false
        $script:Olcum['geriAlindi'] = $true
    } catch {
        Not-Ekle ('geri alma (finally): ' + (Kisa-Hata $_))
    }
    try { $script:Olcum['vm']['durumSonra'] = (Get-VM -Name $script:VmAdi).State.ToString() } catch { }
}

function Olcum-Yaz {
    $script:Olcum['sureMs'] = [long]$script:Saat.ElapsedMilliseconds
    $klasor = Split-Path -Parent $script:CiktiYolu
    if (-not [string]::IsNullOrEmpty($klasor)) { New-Item -ItemType Directory -Force -Path $klasor | Out-Null }
    $json = ConvertTo-Json -InputObject $script:Olcum -Depth 16
    [System.IO.File]::WriteAllText($script:CiktiYolu, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
}

# =====================================================================================
# Main
# =====================================================================================
$yazmaHatasi = $null
try {
    if ($script:ProvaKipi) {
        Yaz-Satir 'Prova kipi: sanal makineye dokunulmaz; sonda ana makinede kosulur'
        Adimlari-Kos
    } else {
        Gercek-Akisi
    }
} catch {
    $script:Olcum['hata'] = ($script:Asama + ' ' + (Kisa-Hata $_))
} finally {
    if ((-not $script:ProvaKipi) -and $script:VmBulundu) {
        Yaz-Satir 'Bitis: sanal makine kapatiliyor ve temiz e geri aliniyor'
        Temizle-Ve-Geri-Al
        if ((-not $script:Olcum['geriAlindi']) -and ($null -eq $script:Olcum['hata'])) { $script:Olcum['hata'] = 'geri-al basarisiz' }
    }
    try { Olcum-Yaz } catch { $yazmaHatasi = Kisa-Hata $_ }
}

if ($null -ne $yazmaHatasi) {
    Write-Output ('OLCUM_HATA yaz ' + $yazmaHatasi)
    exit 1
}
if ($null -ne $script:Olcum['hata']) {
    Write-Output ('OLCUM_HATA ' + $script:Olcum['hata'])
    exit 1
}
if ($script:ProvaKipi) { Write-Output 'OLCUM_OK prova' } else { Write-Output 'OLCUM_OK' }
exit 0
