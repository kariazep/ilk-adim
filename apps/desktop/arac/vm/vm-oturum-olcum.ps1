param(
    [string]$Aday = '',
    [string]$Tetik = ''
)
# vm-oturum-olcum.ps1 -- Y7-6 card, Evre A (A4): host runner of the session-end measurement in the IlkAdimDeneme machine.
# Usage (apps/desktop): powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-oturum-olcum.ps1 -Aday <candidate | hepsi> -Tetik <trigger | hepsi>
# Candidates (card A1): bugun, boru, oncelik-boru, konsolsuz-boru, pencereli-boru, pencereli-oncelik-boru.
# Triggers (card A2), each given by a task in the interactive session: oturum-kapat (shutdown.exe /l, then the machine is
# restarted for the autologon session), yeniden-baslat (shutdown.exe /r /t 0), kapat (shutdown.exe /s /t 0; once the
# machine is Off it is started again from here).
# Output: one line per cycle "OLCUM aday=<a> tetik=<t> temiz=<evet|hayir|olculemedi> kumeDurumu="<state>" kurtarma=<n>
# sonrakiAcilisMs=<n>", then the "VM_DURUM ..." line (vm-durum.ps1) and as the very last line
# "OLCUM_BITTI dongu=<n> olculemedi=<n> sureSn=<n>". Details: .bin\vm\sonuc\oturum-olcum.json (per cycle the guest's "kur"
# and "durum" answers, the sampler summary and the screenshot path) next to <cycle>-pg.log and <cycle>-surec-izle.csv.
# An unknown candidate or trigger prints OLCUM_HATA bilinmeyen-girdi and exits 1 before anything touches the machine.
#
# Rules (card A4, G2, G3, G4, Review Focus):
# - The run starts only when the machine is Off and its only checkpoint is "temiz". Start-VM is called in one function only
#   (Vm-Baslat; the "kapat" trigger calls it again); the return to "temiz" happens ONLY in the final finally block. Time
#   limit 60 min: cycles that do not fit are written as olculemedi and the finally block still runs.
# - No product is installed (G1): the PostgreSQL binaries the product ships (bin, lib, share of .bin\kaynak\postgresql, made
#   by npm run paket-hazirla, with the Visual C++ runtime DLLs in bin) go to the guest as one archive built under .bin\vm
#   (.bin\kaynak\postgresql is only read; a missing required file stops the run before the machine is touched);
#   misafir-oturum-olcum.ps1 plays the product's main process.
# - One candidate per cycle (G2). "Clean" is PostgreSQL's own record (G3): pg_controldata reads "shut down" AND pg.log has
#   "database system is shut down" since the watcher's start, read before the cluster is started again. A cycle whose
#   watcher log has no real session-end message (WM_QUERYENDSESSION / WM_ENDSESSION) is olculemedi (Review Focus 1); the
#   trigger is given only after "hazir" and after the sampler has seen postgres and postmaster.pid (Review Focus 2).
# - vm-kabul.ps1 and misafir-senaryo.ps1 are not changed (G4): the helpers this runner needs are carried here.
# - PowerShell names are case-insensitive and a called function sees its caller's locals (dynamic scope): no function binds a
#   name assigned at script level (the bekci test checks this with the parser). The machine password is never printed.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'

$OlcumAdaylari = @('bugun', 'boru', 'oncelik-boru', 'konsolsuz-boru', 'pencereli-boru', 'pencereli-oncelik-boru')
$OlcumTetikleri = @('oturum-kapat', 'yeniden-baslat', 'kapat')
if ((($OlcumAdaylari -cnotcontains $Aday) -and ($Aday -cne 'hepsi')) -or (($OlcumTetikleri -cnotcontains $Tetik) -and ($Tetik -cne 'hepsi'))) {
    Write-Output 'OLCUM_HATA bilinmeyen-girdi'
    exit 1
}

. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

# ---- Constants ----
$ToplamSinirSn = 60 * 60
$DonguAsgariSn = 4 * 60
$KontrolNoktasi = 'temiz'
$MisafirKok = 'C:\IlkAdimDeneme'
$MisafirBesleme = $MisafirKok + '\besleme'
$MisafirDurum = $MisafirKok + '\durum'
$OlcumKoku = $MisafirKok + '\olcum'
$MisafirPgKoku = $MisafirKok + '\pgbin'
$IzleCiktisi = $MisafirDurum + '\olcum-izle.csv'
$ArsivAdi = 'olcum-pg.zip'
$Arsiv = Join-Path $script:CalismaDizini $ArsivAdi
$PgKaynak = Join-Path $script:MasaustuKoku '.bin\kaynak\postgresql'
# Files the guest needs in bin: the tools the guest script runs and the Visual C++ runtime DLLs that paket-hazirla.ts puts
# next to them (paket-kurallari.ts VCRUNTIME_HEDEFLERI); a clean guest has no Visual C++ runtime installed.
$PgGerekliDosyalar = @('postgres.exe', 'initdb.exe', 'pg_ctl.exe', 'pg_controldata.exe', 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll')
$SonucDizini = Join-Path $script:CalismaDizini 'sonuc'
$MisafirBetigi = Join-Path $PSScriptRoot 'misafir-senaryo.ps1'
$OlcumBetigi = Join-Path $PSScriptRoot 'misafir-oturum-olcum.ps1'
$OturumKapanisSn = 180
$TetikKomutlari = @{ 'oturum-kapat' = 'shutdown.exe /l'; 'yeniden-baslat' = 'shutdown.exe /r /t 0'; 'kapat' = 'shutdown.exe /s /t 0' }

# ---- Run state ----
$script:VmBizde = $false
$script:Saat = [System.Diagnostics.Stopwatch]::StartNew()
$script:GorevSayaci = 0

function Al($Nesne, [string]$Ad) {
    if ($null -eq $Nesne) { return $null }
    $ozellik = $Nesne.PSObject.Properties[$Ad]
    if ($null -eq $ozellik) { return $null }
    return $ozellik.Value
}

function Kalan-Sn {
    return [int]($ToplamSinirSn - $script:Saat.Elapsed.TotalSeconds)
}

function Sure-Denetle {
    if ((Kalan-Sn) -le 0) { throw 'zaman-asimi' }
}

function Misafir([string]$Komut, $Parametre = $null, [int]$Sn = 60, [int]$Deneme = 2) {
    # A misafir-senaryo.ps1 command over PowerShell Direct; returns its JSON answer.
    Sure-Denetle
    $json = ''
    if ($null -ne $Parametre) { $json = ConvertTo-Json -InputObject $Parametre -Depth 6 -Compress }
    $yanit = Misafirde-Kos -Dosya $MisafirBetigi -Arguman @($Komut, $json) -ZamanAsimiSn $Sn -Deneme $Deneme
    if (-not $yanit.Ok) { throw ('misafir ' + $Komut + ': ' + $yanit.Hata) }
    $son = $null
    foreach ($satir in @($yanit.Veri)) {
        if (([string]$satir).StartsWith('{')) { $son = [string]$satir }
    }
    if ($null -eq $son) { throw ('misafir ' + $Komut + ': yanit-yok') }
    return ($son | ConvertFrom-Json)
}

function Olcum-Misafir([string]$OlcumKomutu, [string]$AdayAdi, [int]$Sn = 300) {
    # A misafir-oturum-olcum.ps1 command (kur, durum) over PowerShell Direct. An answer with errors throws.
    Sure-Denetle
    $yanit = Misafirde-Kos -Dosya $OlcumBetigi -Arguman @($OlcumKomutu, $AdayAdi, $OlcumKoku, $MisafirPgKoku) -ZamanAsimiSn $Sn -Deneme 1
    if (-not $yanit.Ok) { throw ('olcum ' + $OlcumKomutu + ': ' + $yanit.Hata) }
    $son = $null
    foreach ($satir in @($yanit.Veri)) {
        if (([string]$satir).StartsWith('{')) { $son = [string]$satir }
    }
    if ($null -eq $son) { throw ('olcum ' + $OlcumKomutu + ': yanit-yok') }
    $cevap = $son | ConvertFrom-Json
    $hataListesi = @(Al $cevap 'hatalar')
    if ($hataListesi.Count -gt 0) { throw ('olcum ' + $OlcumKomutu + ': ' + [string]$hataListesi[0]) }
    return $cevap
}

function Olay-Bekle($Kosullar, [int]$Sn) {
    $sure = [Math]::Max(1, [Math]::Min([Math]::Min($Sn, 900), (Kalan-Sn)))
    return (Misafir 'olay-bekle' @{ kosullar = @($Kosullar); sureSn = $sure } ($sure + 60))
}

function Dosya-Metni([string]$Yol) {
    $d = Misafir 'dosya-oku' @{ yol = $Yol; enFazlaBayt = 4194304 }
    if ($true -ne (Al $d 'var')) { return $null }
    return [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([string](Al $d 'base64')))
}

function Dosya-Indir([string]$Yol, [string]$Ad) {
    # Raw bytes (the last 4 MiB) into the result folder; a missing file is not an error.
    try {
        $d = Misafir 'dosya-oku' @{ yol = $Yol; enFazlaBayt = 4194304; bas = 'son' }
        if ($true -eq (Al $d 'var')) {
            [System.IO.File]::WriteAllBytes((Join-Path $SonucDizini $Ad), [Convert]::FromBase64String([string](Al $d 'base64')))
        }
    } catch {
        Yaz-Satir ('indirilemedi: ' + $Ad + ' ' + (Hata-Metni $_))
    }
}

function Oturum-Bekle([string]$OncekiAcilis) {
    # PowerShell Direct answers, the autologon session of the machine account is up (explorer running) and, when
    # OncekiAcilis is given, the guest has booted since (LastBootUpTime differs). Returns the "oturum" answer.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt [Math]::Min(600, (Kalan-Sn))) {
        try {
            $o = Misafir 'oturum' $null 30 1
            $k = [string](Al $o 'kullanici')
            $acilis = [string](Al $o 'sonAcilis')
            $yeni = (($OncekiAcilis -eq '') -or ($acilis -ne $OncekiAcilis))
            if ($k.EndsWith('\' + $script:KullaniciAdi) -and $yeni -and ([int](Al $o 'oturumNo') -gt 0)) { return $o }
        } catch { }
        Start-Sleep -Seconds 10
    }
    throw 'oturum-yok'
}

function Vm-Baslat {
    # The only place that starts the machine (also after the "kapat" trigger). The machine is Off here.
    Sure-Denetle
    $script:VmBizde = $true
    Start-VM -Name $script:VmAdi
    if (-not (Bekle-Durum -Durum 'Running' -ZamanAsimiSn 120)) { throw 'vm-baslamadi' }
    [void](Oturum-Bekle '')
}

function Gorev-Kos([string]$Ad, [string[]]$Satirlar, [string]$Kullanici = '') {
    # A .cmd launcher started by a scheduled task in the interactive session (Limited: never elevated); Kullanici SYSTEM:
    # session 0 (the process sampler only).
    $script:GorevSayaci++
    $gorev = ('olcum-{0}-{1}' -f $Ad, $script:GorevSayaci)
    $c = Misafir 'cmd-yaz' @{ dosya = ($gorev + '.cmd'); satirlar = $Satirlar }
    if ($true -ne (Al $c 'yazildi')) { throw ('cmd-yaz ' + $gorev + ' ' + [string](Al $c 'hata')) }
    $p = [ordered]@{ ad = $gorev; calistir = 'cmd.exe'; arguman = ('/c ' + $MisafirDurum + '\' + $gorev + '.cmd'); seviye = 'Limited' }
    if ($Kullanici -ne '') { $p['kullanici'] = $Kullanici }
    $g = Misafir 'gorev-kaydet' $p
    if ($true -ne (Al $g 'kaydedildi')) { throw ('gorev-kaydet ' + $gorev + ' ' + [string](Al $g 'hata')) }
    $b = Misafir 'gorev-baslat' @{ ad = $gorev } 60 1
    if ($true -ne (Al $b 'baslatildi')) { throw ('gorev-baslat ' + $gorev + ' ' + [string](Al $b 'hata')) }
}

function Oturum-Kapandi([int]$OturumNo, [int]$Sn) {
    # True when no process is left in the interactive session that was logged off.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt [Math]::Min($Sn, (Kalan-Sn))) {
        try {
            $os = Misafir 'oturum-surec' @{ oturumNo = $OturumNo } 30 1
            if ([int](Al $os 'surecSayisi') -eq 0) {
                return [ordered]@{ kapandi = $true; sureSn = [Math]::Round($bekleme.Elapsed.TotalSeconds, 1) }
            }
        } catch { }
        Start-Sleep -Seconds 5
    }
    return [ordered]@{ kapandi = $false; sureSn = [Math]::Round($bekleme.Elapsed.TotalSeconds, 1) }
}

function Izleyici-Satirlari {
    # The sampler CSV as rows of fields (header first); empty when missing.
    $metin = Dosya-Metni $IzleCiktisi
    if ($null -eq $metin) { return @() }
    return @($metin -split "`r?`n" | Where-Object { $_ -ne '' } | ForEach-Object { ,@($_ -split ',') })
}

function Izleyici-Baslat {
    # Process sampler (misafir-senaryo.ps1 surec-izle: postgres, conhost, powershell and postmaster.pid every 250 ms for 90 s)
    # in a SYSTEM task, i.e. session 0, which the logoff it watches does not end. Its JSON parameter travels as an encoded
    # command (the .cmd launcher is ASCII and quoting-free). Returns once a row shows postgres > 0 and postmaster.pid.
    $izleParametre = ConvertTo-Json -Compress -InputObject ([ordered]@{ adlar = @('postgres', 'conhost', 'powershell'); sureSn = 90; aralikMs = 250; cikti = $IzleCiktisi; pidDosyasi = ($OlcumKoku + '\pg\postmaster.pid') })
    $ifade = "& '" + $MisafirBesleme + "\misafir-senaryo.ps1' 'surec-izle' '" + $izleParametre + "'"
    $kodlu = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($ifade))
    Gorev-Kos 'surec-izle' @('@echo off', ('powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ' + $kodlu)) 'SYSTEM'
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $IzleCiktisi; etiket = 'basladi' }) 60
    if ([string](Al $y 'tetiklenen') -ne 'basladi') { throw 'surec-izle-baslamadi' }
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt 20) {
        $izleSatirlari = @(Izleyici-Satirlari)
        if ($izleSatirlari.Count -gt 1) {
            $basliklar = @($izleSatirlari[0])
            $pgSutun = [Array]::IndexOf($basliklar, 'postgres')
            $pidSutun = [Array]::IndexOf($basliklar, 'postmasterPid')
            foreach ($alanlar in @($izleSatirlari | Select-Object -Skip 1)) {
                if (($alanlar.Count -gt [Math]::Max($pgSutun, $pidSutun)) -and ([int]$alanlar[$pgSutun] -gt 0) -and ($alanlar[$pidSutun] -eq '1')) { return }
            }
        }
        Start-Sleep -Seconds 2
    }
    throw 'surec-izle-postgres-gormedi'
}

function Izleyici-Ozeti([string]$Etiket) {
    # Downloads the sampler CSV (<cycle>-surec-izle.csv) and summarises it: rows, and per column the first UTC moment it
    # reads 0 (postmasterPid 0 = file gone). The sampler may have been ended by the restart: no wait for its end mark.
    Dosya-Indir $IzleCiktisi ($Etiket + '-surec-izle.csv')
    $izleSatirlari = @(Izleyici-Satirlari)
    if ($izleSatirlari.Count -eq 0) { return 'csv-yok' }
    $basliklar = @($izleSatirlari[0])
    $ilkSifir = @{}
    foreach ($alanlar in @($izleSatirlari | Select-Object -Skip 1)) {
        for ($i = 1; ($i -lt $basliklar.Count) -and ($i -lt $alanlar.Count); $i++) {
            if (($alanlar[$i] -eq '0') -and (-not $ilkSifir.ContainsKey($basliklar[$i]))) { $ilkSifir[$basliklar[$i]] = $alanlar[0] }
        }
    }
    $parcalar = @('satir=' + ($izleSatirlari.Count - 1))
    foreach ($baslik in @($basliklar | Select-Object -Skip 1)) {
        $an = 'yok'
        if ($ilkSifir.ContainsKey($baslik)) { $an = $ilkSifir[$baslik] }
        $parcalar += ($baslik + '=0@' + $an)
    }
    return ($parcalar -join ' ')
}

function Yeniden-Baslat-Bekle([string]$OncekiAcilis) {
    # Restarts the guest (misafir-senaryo.ps1 yeniden-baslat; the answer may be lost) and waits for the new boot's session.
    try { [void](Misafir 'yeniden-baslat' $null 60 1) } catch { }
    Start-Sleep -Seconds 20
    return (Oturum-Bekle $OncekiAcilis)
}

function Tetik-Ver([string]$TetikAdi, [int]$OturumNo, [string]$OncekiAcilis) {
    # Gives the trigger from a task in the interactive session and brings the machine back to an autologon session.
    # The guest may go away while the task is being started: that answer is advisory, the effect is what is waited for.
    try {
        Gorev-Kos 'tetik' @('@echo off', $TetikKomutlari[$TetikAdi])
    } catch {
        Yaz-Satir ('tetik yaniti: ' + (Hata-Metni $_))
    }
    $tetikSonucu = [ordered]@{ tetik = $TetikAdi; oturumKapandi = $null; kapandiSn = $null }
    if ($TetikAdi -ceq 'oturum-kapat') {
        $kapanis = Oturum-Kapandi $OturumNo $OturumKapanisSn
        $tetikSonucu['oturumKapandi'] = $kapanis['kapandi']
        $tetikSonucu['kapandiSn'] = $kapanis['sureSn']
        if (-not $kapanis['kapandi']) { throw 'oturum-kapanmadi' }
        [void](Yeniden-Baslat-Bekle $OncekiAcilis)
    } elseif ($TetikAdi -ceq 'yeniden-baslat') {
        Start-Sleep -Seconds 20
        [void](Oturum-Bekle $OncekiAcilis)
    } else {
        $kapanmaSaati = [System.Diagnostics.Stopwatch]::StartNew()
        if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn ([Math]::Max(1, [Math]::Min(300, (Kalan-Sn)))))) { throw 'makine-kapanmadi' }
        $tetikSonucu['kapandiSn'] = [Math]::Round($kapanmaSaati.Elapsed.TotalSeconds, 1)
        Vm-Baslat
    }
    return $tetikSonucu
}

function Dongu-Kos([string]$AdayAdi, [string]$TetikAdi) {
    # One cycle (G2): kur, watcher, hazir, screenshot, sampler, trigger, machine back, durum (before any restart of the
    # cluster), then one start of the cluster for the opening time and recovery lines (kur).
    $etiket = $AdayAdi + '-' + $TetikAdi
    $kayit = [ordered]@{
        aday = $AdayAdi; tetik = $TetikAdi; temiz = 'olculemedi'; kumeDurumu = ''; kurtarma = -1; sonrakiAcilisMs = -1; neden = ''
        kurOnce = $null; tetikSonucu = $null; durum = $null; kurSonra = $null; izleme = ''; ekran = $null; sureSn = 0
    }
    $donguSaati = [System.Diagnostics.Stopwatch]::StartNew()
    Yaz-Satir ('dongu basliyor: ' + $etiket)
    try {
        $kayit['kurOnce'] = Olcum-Misafir 'kur' $AdayAdi
        if ($true -eq (Al $kayit['kurOnce'] 'olculemedi')) { throw ('kur ' + [string](Al $kayit['kurOnce'] 'neden')) }
        $oturum = Misafir 'oturum'
        $oturumNo = [int](Al $oturum 'oturumNo')
        if ($oturumNo -le 0) { throw 'etkilesimli-oturum-yok' }
        $nobetciSatiri = 'start "" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ' + $MisafirBesleme + '\misafir-oturum-olcum.ps1 -Komut nobetci -Aday ' + $AdayAdi + ' -Kok ' + $OlcumKoku + ' -PgKoku ' + $MisafirPgKoku
        Gorev-Kos 'nobetci' @('@echo off', $nobetciSatiri)
        $y = Olay-Bekle @(@{ tur = 'dosya'; yol = ($OlcumKoku + '\hazir'); etiket = 'hazir' }) 180
        if ([string](Al $y 'tetiklenen') -ne 'hazir') { throw 'hazir-yok' }
        $kayit['ekran'] = Ekran-Kaydet -Ad ('olcum-' + $etiket) -Dizin $SonucDizini
        Izleyici-Baslat
        $kayit['tetikSonucu'] = Tetik-Ver $TetikAdi $oturumNo ([string](Al $oturum 'sonAcilis'))
        $durum = Olcum-Misafir 'durum' $AdayAdi
        $kayit['durum'] = $durum
        $kayit['kumeDurumu'] = [string](Al $durum 'kumeDurumu')
        Dosya-Indir ($OlcumKoku + '\pg.log') ($etiket + '-pg.log')
        $kayit['izleme'] = Izleyici-Ozeti $etiket
        $soruSayisi = @(@(Al $durum 'nobetci') | Where-Object { ([string]$_) -match ' soru ileti=WM_' }).Count
        if ($soruSayisi -eq 0) {
            $kayit['neden'] = 'soru-yok'
        } elseif (($kayit['kumeDurumu'] -ceq 'shut down') -and ([int](Al $durum 'temizKapanis') -ge 1)) {
            $kayit['temiz'] = 'evet'
        } else {
            $kayit['temiz'] = 'hayir'
        }
        try {
            $kayit['kurSonra'] = Olcum-Misafir 'kur' $AdayAdi
            $kayit['kurtarma'] = [int](Al $kayit['kurSonra'] 'kurtarma')
            $kayit['sonrakiAcilisMs'] = [long](Al $kayit['kurSonra'] 'acilisMs')
        } catch {
            $kayit['neden'] = ('kur-sonra ' + (Hata-Metni $_)).Trim()
        }
    } catch {
        $kayit['temiz'] = 'olculemedi'
        $kayit['neden'] = Hata-Metni $_
        Yaz-Satir ('dongu hata: ' + $etiket + ' ' + $kayit['neden'])
    }
    $kayit['sureSn'] = [int][Math]::Round($donguSaati.Elapsed.TotalSeconds)
    return $kayit
}

function Toparlan {
    # After a failed cycle: a fresh boot (no watcher and no PostgreSQL left over) before the next cycle.
    $vmHali = (Get-VM -Name $script:VmAdi).State.ToString()
    if ($vmHali -ne 'Running') {
        if (($vmHali -ne 'Off') -and (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 120))) { throw ('toparlanamadi ' + $vmHali) }
        Vm-Baslat
        return
    }
    $acilis = ''
    try { $acilis = [string](Al (Misafir 'oturum' $null 30 1) 'sonAcilis') } catch { }
    [void](Yeniden-Baslat-Bekle $acilis)
}

function Arsiv-Uret {
    # bin, lib and share of .bin\kaynak\postgresql as one archive in .bin\vm (Copy-VMFile copies one file at a time).
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if ([System.IO.File]::Exists($Arsiv)) { [System.IO.File]::Delete($Arsiv) }
    $zip = [System.IO.Compression.ZipFile]::Open($Arsiv, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($altKlasor in @('bin', 'lib', 'share')) {
            $kaynakKlasor = Join-Path $PgKaynak $altKlasor
            foreach ($dosya in @(Get-ChildItem -LiteralPath $kaynakKlasor -File -Recurse)) {
                $girdiAdi = $altKlasor + '/' + $dosya.FullName.Substring($kaynakKlasor.Length + 1).Replace('\', '/')
                [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dosya.FullName, $girdiAdi, [System.IO.Compression.CompressionLevel]::Fastest)
            }
        }
    } finally {
        $zip.Dispose()
    }
}

function Hazirla {
    $h = Misafir 'hazirlik'
    if (@(Al $h 'klasorler').Count -lt 3) { throw 'hazirlik-klasor' }
    Copy-VMFile -Name $script:VmAdi -SourcePath $Arsiv -DestinationPath ($MisafirBesleme + '\' + $ArsivAdi) -FileSource Host -CreateFullPath -Force
    Copy-VMFile -Name $script:VmAdi -SourcePath $OlcumBetigi -DestinationPath ($MisafirBesleme + '\misafir-oturum-olcum.ps1') -FileSource Host -CreateFullPath -Force
    # The sampler runs this file in the guest from a task.
    Copy-VMFile -Name $script:VmAdi -SourcePath $MisafirBetigi -DestinationPath ($MisafirBesleme + '\misafir-senaryo.ps1') -FileSource Host -CreateFullPath -Force
    $acma = Misafirde-Kos -Betik {
        param($ZipYolu, $HedefKlasor)
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        if ([System.IO.Directory]::Exists($HedefKlasor)) { [System.IO.Directory]::Delete($HedefKlasor, $true) }
        [System.IO.Compression.ZipFile]::ExtractToDirectory($ZipYolu, $HedefKlasor)
        [System.IO.File]::Exists($HedefKlasor + '\bin\postgres.exe')
    } -Arguman @(($MisafirBesleme + '\' + $ArsivAdi), $MisafirPgKoku) -ZamanAsimiSn 600
    if ((-not $acma.Ok) -or ($true -ne @($acma.Veri)[-1])) { throw ('arsiv-acilamadi ' + $acma.Hata) }
}

# ---- Preconditions ----

function Onkosul-Vm {
    # The machine is Off and its only checkpoint is "temiz".
    $vm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    if ($vm.Count -eq 0) { throw 'onkosul vm-yok' }
    if ($vm[0].State.ToString() -ne 'Off') { throw ('onkosul vm-kapali-degil ' + $vm[0].State.ToString()) }
    $noktalar = @(Get-VMSnapshot -VMName $script:VmAdi -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.Name })
    if (($noktalar.Count -ne 1) -or ($noktalar[0] -cne $KontrolNoktasi)) { throw ('onkosul kontrol-noktalari ' + ($noktalar -join ',')) }
}

function Onkosul-Ana {
    # Host side: files and services the run needs. Nothing here touches the machine.
    [void](Parola-Al)
    # The source folder is only checked, never produced here (npm run paket-hazirla produces it).
    foreach ($gerekliAd in $PgGerekliDosyalar) {
        if (-not (Test-Path -LiteralPath (Join-Path $PgKaynak ('bin\' + $gerekliAd)) -PathType Leaf)) { throw ('onkosul paket-kaynagi-yok ' + $gerekliAd) }
    }
    $gsi = @(Entegrasyon-Hizmeti-Bul $script:GuestServisId)
    if (($gsi.Count -eq 0) -or (-not $gsi[0].Enabled)) { throw 'onkosul konuk-hizmet-arabirimi-kapali' }
}

# ---- Run ----

$secilenAdaylar = @($Aday)
if ($Aday -ceq 'hepsi') { $secilenAdaylar = $OlcumAdaylari }
$secilenTetikler = @($Tetik)
if ($Tetik -ceq 'hepsi') { $secilenTetikler = $OlcumTetikleri }
$donguListesi = New-Object System.Collections.Generic.List[object]
foreach ($secilenAday in $secilenAdaylar) {
    foreach ($secilenTetik in $secilenTetikler) { [void]$donguListesi.Add(@($secilenAday, $secilenTetik)) }
}
$olcumSonuclari = New-Object System.Collections.Generic.List[object]
$genelHata = ''
$durumSatiri = ''
try {
    [void][System.IO.Directory]::CreateDirectory($SonucDizini)
    Onkosul-Ana
    Onkosul-Vm
    Arsiv-Uret
    Vm-Baslat
    Hazirla
    $oncekiHatali = $false
    foreach ($siradaki in $donguListesi) {
        if ((Kalan-Sn) -lt $DonguAsgariSn) {
            [void]$olcumSonuclari.Add([ordered]@{ aday = $siradaki[0]; tetik = $siradaki[1]; temiz = 'olculemedi'; kumeDurumu = ''; kurtarma = -1; sonrakiAcilisMs = -1; neden = 'sure-siniri' })
            continue
        }
        if ($oncekiHatali) {
            try {
                Toparlan
            } catch {
                throw ('toparlanamadi: ' + (Hata-Metni $_))
            }
        }
        $donguSonucu = Dongu-Kos $siradaki[0] $siradaki[1]
        $oncekiHatali = ($donguSonucu['temiz'] -ceq 'olculemedi')
        [void]$olcumSonuclari.Add($donguSonucu)
    }
} catch {
    $genelHata = Hata-Metni $_
    Yaz-Satir ('OLCUM hata: ' + $genelHata)
} finally {
    if ($script:VmBizde) {
        try {
            if ((Get-VM -Name $script:VmAdi).State.ToString() -ne 'Off') {
                Stop-VM -Name $script:VmAdi -TurnOff -Force -ErrorAction Stop
                [void](Bekle-Durum -Durum 'Off' -ZamanAsimiSn 180)
            }
            Restore-VMSnapshot -VMName $script:VmAdi -Name $KontrolNoktasi -Confirm:$false
        } catch {
            $genelHata = ($genelHata + ' geri-al: ' + (Hata-Metni $_)).Trim()
        }
    }
    $vmDurumu = @(& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'vm-durum.ps1') | ForEach-Object { [string]$_ } | Where-Object { $_.StartsWith('VM_DURUM') })
    if ($vmDurumu.Count -gt 0) { $durumSatiri = $vmDurumu[-1] }
}

# Cycles the run never reached (an error before or between cycles) are olculemedi too.
for ($j = $olcumSonuclari.Count; $j -lt $donguListesi.Count; $j++) {
    $neden = 'kosulmadi'
    if ($genelHata -ne '') { $neden = $genelHata }
    [void]$olcumSonuclari.Add([ordered]@{ aday = $donguListesi[$j][0]; tetik = $donguListesi[$j][1]; temiz = 'olculemedi'; kumeDurumu = ''; kurtarma = -1; sonrakiAcilisMs = -1; neden = $neden })
}
$sureToplam = [int][Math]::Round($script:Saat.Elapsed.TotalSeconds)
$olculemeyen = @($olcumSonuclari | Where-Object { $_['temiz'] -ceq 'olculemedi' }).Count
$ozet = [ordered]@{ aday = $Aday; tetik = $Tetik; hata = $genelHata; sureSn = $sureToplam; vmDurumu = $durumSatiri; donguler = $olcumSonuclari.ToArray() }
try {
    [void][System.IO.Directory]::CreateDirectory($SonucDizini)
    [System.IO.File]::WriteAllText((Join-Path $SonucDizini 'oturum-olcum.json'), (ConvertTo-Json -InputObject $ozet -Depth 10), (New-Object System.Text.UTF8Encoding($false)))
} catch {
    Yaz-Satir ('sonuc yazilamadi: ' + (Hata-Metni $_))
}
foreach ($sonuc in $olcumSonuclari) {
    Write-Output ('OLCUM aday={0} tetik={1} temiz={2} kumeDurumu="{3}" kurtarma={4} sonrakiAcilisMs={5}' -f $sonuc['aday'], $sonuc['tetik'], $sonuc['temiz'], $sonuc['kumeDurumu'], $sonuc['kurtarma'], $sonuc['sonrakiAcilisMs'])
}
Write-Output $durumSatiri
Write-Output ('OLCUM_BITTI dongu={0} olculemedi={1} sureSn={2}' -f $olcumSonuclari.Count, $olculemeyen, $sureToplam)
if (($genelHata -eq '') -and ($olculemeyen -eq 0)) { exit 0 }
exit 1
