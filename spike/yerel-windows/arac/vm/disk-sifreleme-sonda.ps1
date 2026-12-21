# disk-sifreleme-sonda.ps1 - reads the disk encryption state of the given drives WITHOUT admin rights (Y6-0, P1).
# Usage: powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File disk-sifreleme-sonda.ps1 -Surucu C,Q [-Cikti <file>]
# Read only: changes no setting, needs no elevation. The same file runs in the guest and on the host.
# Two read paths per drive, each in its own try/catch so one failing does not hide the other:
#   shell : Shell.Application -> NameSpace('<X>:').Self.ExtendedProperty('System.Volume.BitLockerProtection'), raw value, NOT converted
#   wmi   : root\CIMV2\Security\MicrosoftVolumeEncryption Win32_EncryptableVolume.ProtectionStatus (needs admin; access denied is recorded)
# Stdout: ONE line of JSON. Non-ASCII characters are written as \uXXXX escapes, so the bytes are plain ASCII (valid UTF-8).
# -Cikti: the same JSON is also written to this file (UTF-8 without BOM).
# Exit code: 0 when the reads were attempted (even if a value is null or an error was recorded); 1 only for an invalid argument.
# File is pure ASCII on purpose (Windows PowerShell 5.1 misreads non-ASCII text in a UTF-8 file without BOM).
[CmdletBinding(PositionalBinding = $false)]
param(
    [string]$Surucu = '',
    [string]$Cikti = ''
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture

$saat = [System.Diagnostics.Stopwatch]::StartNew()

function Kisa-Hata {
    # One line, at most 240 characters.
    param($Kayit)
    $metin = ''
    if ($null -ne $Kayit) {
        if ($Kayit -is [System.Management.Automation.ErrorRecord]) { $metin = [string]$Kayit.Exception.Message }
        else { $metin = [string]$Kayit }
    }
    $metin = ($metin -replace '\s+', ' ').Trim()
    if ($metin.Length -gt 240) { $metin = $metin.Substring(0, 240) }
    return $metin
}

function Ascii-Kacis {
    # Replaces every non-ASCII character with a JSON \uXXXX escape.
    param([string]$Metin)
    $olusturucu = New-Object System.Text.StringBuilder
    foreach ($karakter in $Metin.ToCharArray()) {
        $kod = [int]$karakter
        if ($kod -gt 127) { [void]$olusturucu.AppendFormat('\u{0:x4}', $kod) }
        else { [void]$olusturucu.Append($karakter) }
    }
    return $olusturucu.ToString()
}

# ---- Argument check ----
$harfler = New-Object System.Collections.Generic.List[string]
foreach ($parca in @($Surucu -split '[,\s]+')) {
    if ([string]::IsNullOrEmpty($parca)) { continue }
    if ($parca -notmatch '^[A-Za-z]$') {
        [Console]::Error.WriteLine('SONDA_HATA arguman gecersiz-surucu')
        exit 1
    }
    [void]$harfler.Add($parca.ToUpperInvariant())
}
if ($harfler.Count -eq 0) {
    [Console]::Error.WriteLine('SONDA_HATA arguman surucu-yok')
    exit 1
}

# ---- Process identity ----
$kullanici = $null
$yukseltilmis = $null
$yoneticiGrubu = $null
$etkilesimli = $null
try {
    $kimlik = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $kullanici = [string]$kimlik.Name
    $yukseltilmis = ([System.Security.Principal.WindowsPrincipal]$kimlik).IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
    # Claims include deny-only group SIDs, so a filtered (non-elevated) admin token still shows Administrators (S-1-5-32-544).
    $sidler = @($kimlik.Claims | ForEach-Object { [string]$_.Value })
    $yoneticiGrubu = ($sidler -contains 'S-1-5-32-544')
    # INTERACTIVE well-known group (S-1-5-4) is present only in interactive logon tokens.
    $etkilesimli = ($sidler -contains 'S-1-5-4')
} catch { }
$oturumKimligi = $null
try { $oturumKimligi = [int][System.Diagnostics.Process]::GetCurrentProcess().SessionId } catch { }

$mevcutHarfler = @()
try { $mevcutHarfler = @([System.IO.DriveInfo]::GetDrives() | ForEach-Object { ([string]$_.Name).Substring(0, 1).ToUpperInvariant() }) } catch { }

# ---- Shell object (once) ----
$kabuk = $null
$kabukHatasi = $null
try { $kabuk = New-Object -ComObject Shell.Application } catch { $kabukHatasi = 'shell-nesnesi: ' + (Kisa-Hata $_) }

# ---- WMI (once for all drives) ----
# Measured on the host (non-elevated): an access denied answer takes about 5 s per query. The class is therefore queried ONCE
# without a filter and each drive picks its instance by DriveLetter; every drive's wmi.sureMs is the duration of that single query.
$wmiOrnekleri = @()
$wmiHatasi = $null
$wmiSaati = [System.Diagnostics.Stopwatch]::StartNew()
try {
    $wmiOrnekleri = @(Get-CimInstance -Namespace 'root\CIMV2\Security\MicrosoftVolumeEncryption' -ClassName Win32_EncryptableVolume)
} catch {
    $wmiHatasi = Kisa-Hata $_
}
$wmiSureMs = [long]$wmiSaati.ElapsedMilliseconds

# ---- Per drive reads ----
$surucular = New-Object System.Collections.Generic.List[object]
foreach ($harf in $harfler) {
    $surucuSaati = [System.Diagnostics.Stopwatch]::StartNew()
    $shellSonuc = [ordered]@{ deger = $null; tur = $null; hata = $null; sureMs = 0 }
    try {
        if ($null -eq $kabuk) { throw $kabukHatasi }
        $ad = $kabuk.NameSpace($harf + ':')
        if ($null -eq $ad) { throw 'namespace-yok' }
        $deger = $ad.Self.ExtendedProperty('System.Volume.BitLockerProtection')
        if ($null -ne $deger) {
            $shellSonuc['deger'] = $deger
            $shellSonuc['tur'] = $deger.GetType().FullName
        }
    } catch {
        $shellSonuc['hata'] = Kisa-Hata $_
    }
    $shellSonuc['sureMs'] = [long]$surucuSaati.ElapsedMilliseconds

    $wmiSonuc = [ordered]@{ deger = $null; hata = $null; sureMs = $wmiSureMs }
    try {
        if ($null -ne $wmiHatasi) { throw $wmiHatasi }
        $ornekler = @($wmiOrnekleri | Where-Object { ([string]$_.DriveLetter) -eq ($harf + ':') })
        if ($ornekler.Count -eq 0) { throw 'ornek-yok' }
        $wmiSonuc['deger'] = $ornekler[0].ProtectionStatus
    } catch {
        $wmiSonuc['hata'] = Kisa-Hata $_
    }

    [void]$surucular.Add([ordered]@{
        harf  = $harf
        var   = ($mevcutHarfler -contains $harf)
        shell = $shellSonuc
        wmi   = $wmiSonuc
    })
}

$sonuc = [ordered]@{
    tarih         = (Get-Date).ToString('o')
    kullanici     = $kullanici
    yukseltilmis  = $yukseltilmis
    yoneticiGrubu = $yoneticiGrubu
    oturumKimligi = $oturumKimligi
    etkilesimli   = $etkilesimli
    psSurum       = $PSVersionTable.PSVersion.ToString()
    sureMs        = [long]$saat.ElapsedMilliseconds
    surucular     = $surucular.ToArray()
}
$json = Ascii-Kacis (ConvertTo-Json -InputObject $sonuc -Depth 6 -Compress)

if (-not [string]::IsNullOrEmpty($Cikti)) {
    try {
        [System.IO.File]::WriteAllText($Cikti, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
    } catch {
        [Console]::Error.WriteLine('SONDA_UYARI cikti-yazilamadi ' + (Kisa-Hata $_))
    }
}
[Console]::Out.WriteLine($json)
exit 0
