param(
    [string]$Senaryo = '',
    [string]$TabanKurucu = '',
    [string]$HedefSurum = '',
    [Alias('Tur')][string]$K25Tur = ''
)
# vm-kabul.ps1 -- Y6-8 card P2 (A8): virtual machine acceptance runner for the packaged ILK ADIM installer.
# Usage (apps/desktop): powershell -NoProfile -ExecutionPolicy Bypass -File arac\vm\vm-kabul.ps1 -Senaryo <K-1 ... K-23 | hepsi>
# K-24 is not part of "hepsi": ... -Senaryo K-24 -TabanKurucu <path of IlkAdim-Kurulum-a.b.c.exe> -HedefSurum <a.b.c>
# K-25 is not part of "hepsi": ... -Senaryo K-25 [-Tur <1 ... 20>] (rounds, 5 when not given)
# Result: .bin\vm\sonuc\<scenario>.json (+ the scenario's application log, driver outputs and one screenshot).
# Output: the line "VM_DURUM ... durum=Off kontrolNoktalari=temiz ..." (vm-durum.ps1) after the machine is back at the
# "temiz" checkpoint, then as the very last line: KABUL senaryo=<name> sonuc=<gecti|kaldi> sureSn=<n>.
# An unknown scenario name prints KABUL_HATA bilinmeyen-senaryo and exits 1 before anything touches the machine.
#
# Rules (card A8, G9, G10, G11):
# - A scenario starts only when the machine is Off and its only checkpoint is "temiz". Every scenario starts from
#   "temiz", prepares its own preconditions (install, first opening) and ends in a finally block that turns the machine
#   off and restores "temiz". Time limit: per scenario (Senaryo-Siniri: 25 min unless listed), 300 min for "hepsi".
# - Y8-6 card P2: the installer name comes from package.json (Kurucu-Adi); K-17 also needs the next version's installer
#   (npm run paket-sonraki: .bin\paket-sonraki\IlkAdim-Kurulum-<next>.exe, Sonraki-Surum). The installer and the
#   uninstaller run ONLY in the guest, through the guest commands kur-etkilesimli, kaldir, kaldir-sessiz and guncelle
#   (misafir-senaryo.ps1 refuses them outside the virtual machine), started from Kurulum-Baslat.
# - Y8-10 card P2: K-18 and K-19 need the trial installers of paket-deneme.ts (.bin\paket-goclu, .bin\paket-bozuk; K-23:
#   .bin\paket-yavas). A missing one stops the run before anything touches the machine: onkosul goclu-kurucu-yok,
#   bozuk-kurucu-yok, yavas-kurucu-yok (Deneme-Onkosulu). K-20 returns to "temiz" a second time inside the scenario
#   (Temize-Don): the second machine never saw the first one.
# - Y8-10 card P3: K-21 keeps the school machine in a second, temporary checkpoint ("okul-gecici") while the home machine
#   runs from "temiz". It exists only inside K-21: its finally block deletes it, and every run first deletes one left by a
#   run that was cut off. K-22 encrypts and protects the guest's disk through the guest commands "disk-sifrele" and
#   "disk-korumasi-ac" (misafir-senaryo.ps1 refuses them outside the virtual machine); this file never names the Windows
#   commands. K-23 pulls the plug
#   (Elektrik-Kes). K-24 updates from the real address: it installs TabanKurucu and expects HedefSurum (the same version:
#   "up to date"; a higher one: the update is downloaded and installed); a wrong pair prints KABUL_HATA k24-parametreleri.
# - Y9-1c card P1: K-25 shuts Windows down again and again while PostgREST answers a steady stream of requests, and measures
#   that PostgreSQL still stops cleanly and that none of its child processes dies with 0xC000026B (K-Y9-46). Every round
#   keeps its logs (K-25-tur<i>-pg.log, K-25-tur<i>-nobetci.log). A wrong -Tur, or -Tur with another scenario, prints
#   KABUL_HATA k25-parametreleri.
# - UI work runs in the guest's interactive session through scheduled tasks (PowerShell Direct sees no windows):
#   misafir-surucu.ps1 drives the window with UI Automation; the step files come from adim-uret.ts.
# - The application password exists only in the step files: generated once per run (adim-uret.ts), copied to the
#   guest's adim folder (deleted by "durdur" and by the checkpoint restore) and deleted on the host in the final
#   finally block. Neither it nor the machine account password is ever printed.
# - Nothing on the host runs elevated.
# - Y7-10 card G4: the clock and the network change ONLY in the guest, through the guest commands "saat-ilerlet" and "ag"
#   (misafir-senaryo.ps1 refuses them outside the virtual machine); here they are called only from Saat-Ilerlet and
#   Ag-Ayarla. Restoring "temiz" undoes both.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'

$Senaryolar = @('K-1', 'K-2', 'K-3', 'K-4', 'K-5', 'K-6', 'K-7', 'K-8', 'K-9', 'K-10', 'K-11', 'K-12', 'K-13', 'K-14', 'K-15', 'K-16', 'K-17', 'K-18', 'K-19', 'K-20', 'K-21', 'K-22', 'K-23')
# Y8-10 card P3: K-24 needs the published release and two parameters; it runs only when named.
if (($Senaryolar -cnotcontains $Senaryo) -and ($Senaryo -cne 'hepsi') -and ($Senaryo -cne 'K-24')) {
    # Y9-1c card P1: K-25 runs only when named, too.
    if ($Senaryo -cne 'K-25') {
        Write-Output 'KABUL_HATA bilinmeyen-senaryo'
        exit 1
    }
}
$k24Uygun = (($TabanKurucu -eq '') -and ($HedefSurum -eq ''))
if ($Senaryo -ceq 'K-24') { $k24Uygun = (($TabanKurucu -match '(^|[\\/])IlkAdim-Kurulum-[0-9]+\.[0-9]+\.[0-9]+\.exe$') -and ($HedefSurum -match '^[0-9]+\.[0-9]+\.[0-9]+$')) }
if (-not $k24Uygun) {
    Write-Output 'KABUL_HATA k24-parametreleri'
    exit 1
}
# The parameter is text, so that a wrong value ends here and not in a type error; its own name is K25Tur because functions
# below have a local "Tur" (a script variable of that name would be seen by every function).
$K25TurSayisi = 5
if ($PSBoundParameters.ContainsKey('K25Tur')) {
    if (($Senaryo -cne 'K-25') -or ($K25Tur -notmatch '^([1-9]|1[0-9]|20)$')) {
        Write-Output 'KABUL_HATA k25-parametreleri'
        exit 1
    }
    $K25TurSayisi = [int]$K25Tur
}

. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

# ---- Version (Y8-6 card P2: no version is written by hand) ----

function Paket-Surumu([string]$PaketMetni) {
    # The "version" of package.json text, a.b.c with digits only; throws paket-json-bozuk or surum-gecersiz.
    try { $paket = ConvertFrom-Json -InputObject $PaketMetni } catch { throw 'paket-json-bozuk' }
    if ($null -eq $paket) { throw 'paket-json-bozuk' }
    $alan = $paket.PSObject.Properties['version']
    if ($null -eq $alan) { throw 'surum-gecersiz' }
    $surum = [string]$alan.Value
    if ($surum -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { throw 'surum-gecersiz' }
    return $surum
}

function Kurucu-Dosya-Adi([string]$Surum) {
    # electron-builder nsis.artifactName.
    return ('IlkAdim-Kurulum-' + $Surum + '.exe')
}

function Kurucu-Adi([string]$PaketMetni) {
    return (Kurucu-Dosya-Adi (Paket-Surumu $PaketMetni))
}

function Sonraki-Surum([string]$Surum) {
    # Same rule as sonrakiSurum (arac/paket-kurallari.ts): a.b.c becomes a.b.(c+1).
    $eslesme = [regex]::Match($Surum, '^([0-9]+)\.([0-9]+)\.([0-9]+)$')
    if (-not $eslesme.Success) { throw 'surum-gecersiz' }
    return ('{0}.{1}.{2}' -f $eslesme.Groups[1].Value, $eslesme.Groups[2].Value, ([long]$eslesme.Groups[3].Value + 1))
}

function Deneme-Surumu([string]$Surum, [string]$Tur) {
    # Same rule as denemeSurumu (arac/paket-kurallari.ts): the patch number +3 for goclu, +2 for bozuk, +1 for yavas.
    $artis = @{ goclu = 3; bozuk = 2; yavas = 1 }[$Tur]
    if ($null -eq $artis) { throw 'deneme-turu' }
    $deger = $Surum
    for ($i = 0; $i -lt $artis; $i++) { $deger = Sonraki-Surum $deger }
    return $deger
}

# ---- Constants ----
$SenaryoSiniriSn = 25 * 60
# Y8-10 card L-5: scenarios with a longer limit of their own (Senaryo-Siniri).
$OzelSinirlarSn = @{ 'K-21' = 40 * 60; 'K-22' = 45 * 60; 'K-25' = 60 * 60 }
$HepsiSiniriSn = 300 * 60
$KontrolNoktasi = 'temiz'
# Y8-10 card L-4: the school machine of K-21 waits here while the home machine runs. Taken only by Gecici-Nokta-Al, deleted
# only by Gecici-Nokta-Sil (the end of K-21 and the start of every run); "temiz" is never deleted or taken again.
$GeciciNokta = 'okul-gecici'
$MisafirKok = 'C:\IlkAdimDeneme'
$MisafirBesleme = $MisafirKok + '\besleme'
$MisafirAdim = $MisafirKok + '\adim'
$MisafirDurum = $MisafirKok + '\durum'
# Y8-6 card P2: screenshots of installer and uninstaller driver runs, one folder per run (evidence, not a criterion).
$MisafirEkran = $MisafirDurum + '\ekran'
$MisafirSonraki = $MisafirBesleme + '\sonraki'
# Y8-10 card P2, K-20 (adim-uret.ts MISAFIR_YEDEK): the backup folder chosen on the first machine, and the file shown to
# the program on the second one.
$MisafirYedek = $MisafirKok + '\yedek'
$ElimdekiYedek = $MisafirYedek + '\elimdeki.ilkyedek'
$IzleCikti = $MisafirDurum + '\surec-izle.csv'
$PaketJson = [System.IO.File]::ReadAllText((Join-Path $script:MasaustuKoku 'package.json'), [System.Text.Encoding]::UTF8)
$KurucuAdi = Kurucu-Adi $PaketJson
$Kurucu = Join-Path $script:MasaustuKoku ('.bin\paket\' + $KurucuAdi)
if ($Senaryo -ceq 'K-24') {
    # K-24: the installer under test is the given one, not the one of package.json.
    $Kurucu = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($TabanKurucu)
    $KurucuAdi = [System.IO.Path]::GetFileName($Kurucu)
}
$KurucuSurecAdi = [System.IO.Path]::GetFileNameWithoutExtension($KurucuAdi)
$SonrakiSurum = Sonraki-Surum (Paket-Surumu $PaketJson)
$SonrakiKurucuAdi = Kurucu-Dosya-Adi $SonrakiSurum
$SonrakiKurucu = Join-Path $script:MasaustuKoku ('.bin\paket-sonraki\' + $SonrakiKurucuAdi)
# The uninstaller runs as a copy with this name (misafir-senaryo.ps1 kaldir): the driver finds its windows by it.
$KaldiriciSurecAdi = 'IlkAdimKaldirici'
$KurulumKlasoru = '%LOCALAPPDATA%\Programs\IlkAdim'
$UygulamaYolu = '%LOCALAPPDATA%\Programs\IlkAdim\IlkAdim.exe'
$VeriKoku = 'C:\ProgramData\IlkAdim'
$Gunluk = $VeriKoku + '\gunluk\ilkadim.log'
$PgGunlugu = $VeriKoku + '\gunluk\pg.log'
$PgCtlGunlugu = $VeriKoku + '\gunluk\pg_ctl.log'
$NobetciGunlugu = $VeriKoku + '\gunluk\nobetci.log'
$BaskaKok = 'C:\Users\Public\baska'
$NisanDizini = $BaskaKok + '\nisan'
$YedeklerDizini = $VeriKoku + '\yedekler'
# The installation identity (field kimlik) written with the cluster.
$KurulumKaydi = $VeriKoku + '\pg\ilkadim-kurulum.json'
$SonucDizini = Join-Path $script:CalismaDizini 'sonuc'
$TurBeklenen = Join-Path $PSScriptRoot 'tur-beklenen.json'
$MisafirBetigi = Join-Path $PSScriptRoot 'misafir-senaryo.ps1'
$Surucu = Join-Path $PSScriptRoot 'misafir-surucu.ps1'
$AdimUretici = Join-Path $PSScriptRoot 'adim-uret.ts'
$AcilisSiniriSn = 15
$BellekSiniriMB = 1229
# Guest screen: with the default video setting the guest runs at 1024x768 and the interface switches to its narrow layout
# (side menu hidden below the lg breakpoint). Restore-VMSnapshot resets the setting, so it is given before every start.
# PowerShell names are case-insensitive and a called function sees its caller's locals (dynamic scope): no function binds a
# name assigned at script level (the bekci test checks this with the parser).
$EkranAyari = @{ Genislik = 1920; Yukseklik = 1080; AsgariGenislik = 1280 }
$OturumKapanisSn = 120
# K-Y7-40 (a): backend opening after a restart or shutdown ("arka-uc-hazir" sureMs) in K-5 and K-9.
$AcilisSuresiSiniriMs = 5000
# Y7-10 card P3 (K-10 ... K-13). Files of the installed product and the step outputs (adim-uret.ts defaults).
$DosyalarDizini = $VeriKoku + '\dosyalar'
$GoruntuleDizini = $VeriKoku + '\calisma\goruntule'
$ListePdf = $MisafirDurum + '\liste.pdf'
$TutanakPdf = $MisafirDurum + '\tutanak.pdf'
$TanilamaDosyasi = $MisafirDurum + '\tanilama.txt'
$IkiliSiniriBayt = 16777216
# Night jobs in their order (src/cekirdek/zamanlayici/isler.ts SESSIZ_ISLER; the bekci test compares).
$GeceIsleri = @('mark-overdue-invoices', 'cleanup-idempotency-keys', 'scan-attendance-alerts')
# Shortest retention the KVKK screen accepts (routes/settings/kayit/kvkk.tsx, input saklama-sure min=1; bekci test).
$SaklamaAy = 1
# K-12 (G5): the ceremony time is passed by moving the guest clock: 12 min, then 11 min for the hall path.
$TorenIleriDk = 12
$SalonIleriDk = 11
# K-12, K-13: a clock jump must last (K-13 rehearsal: a large jump was set back within seconds). At least SaatKaliciSn after
# the jump the guest clock is compared with the host's elapsed time; more than SaatKaymaSiniriSn apart stops the scenario.
$SaatKaliciSn = 15
$SaatKaymaSiniriSn = 60
# K-11 (G5): margin after the ceremony minute ({saat+N} is filled to the minute by the driver).
$TorenPayiSn = 90
# K-11, K-12: the program locks itself after 10 idle minutes (default idle time, src/cekirdek/kilit/bosta.ts) and closes
# the Sahne window; the check runs every 5 s.
$BostaKilitSn = 600
$CevrimdisiOraniSiniri = 1.5

# ---- Run state ----
$script:AdimDizini = ''
$script:VmBizde = $false
$script:Olcumler = $null
$script:Saat = $null
$script:Sinir = 0
$script:SenaryoAdi = ''
$script:UacGoruldu = $false
$script:GorevSayaci = 0
$script:SonucSayaci = 0
$script:SurucuCiktilari = @{}

function Al($Nesne, [string]$Ad) {
    if ($null -eq $Nesne) { return $null }
    $ozellik = $Nesne.PSObject.Properties[$Ad]
    if ($null -eq $ozellik) { return $null }
    return $ozellik.Value
}

function Kalan-Sn {
    return [int]($script:Sinir - $script:Saat.Elapsed.TotalSeconds)
}

function Sure-Denetle {
    if ((Kalan-Sn) -le 0) { throw 'zaman-asimi' }
}

function Olc([string]$Ad, $Olculen, [bool]$Gecti, [string]$Beklenen = '') {
    [void]$script:Olcumler.Add([ordered]@{ ad = $Ad; beklenen = $Beklenen; olculen = $Olculen; gecti = $Gecti })
    $durum = 'kaldi'
    if ($Gecti) { $durum = 'gecti' }
    Yaz-Satir ('{0} {1}: {2}' -f $script:SenaryoAdi, $Ad, $durum)
}

function Misafir([string]$Komut, $Parametre = $null, [int]$Sn = 60, [int]$Deneme = 2, [switch]$SureDisi) {
    if (-not $SureDisi) { Sure-Denetle }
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
    # Raw bytes (pg_ctl.log is written in the ANSI code page), the last 4 MiB of a larger file. A missing file is not an
    # error; the content is never printed.
    try {
        $d = Misafir 'dosya-oku' @{ yol = $Yol; enFazlaBayt = 4194304; bas = 'son' }
        if ($true -eq (Al $d 'var')) {
            [System.IO.File]::WriteAllBytes((Join-Path $SonucDizini ($script:SenaryoAdi + '-' + $Ad)), [Convert]::FromBase64String([string](Al $d 'base64')))
        }
    } catch {
        Yaz-Satir ('indirilemedi: ' + $Ad + ' ' + (Hata-Metni $_))
    }
}

function Gunluk-Sayisi([string]$Olay) {
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = ('"o":"' + $Olay + '"'); enFazla = 5 }
    return [int](Al $g 'eslesen')
}

function Oturum-Bekle([string]$Kullanici, [string]$OncekiAcilis = '') {
    # PowerShell Direct answers and the interactive (autologon) session belongs to the expected account; when OncekiAcilis is
    # given, the guest has also booted since (LastBootUpTime differs: K-9 restarts from a task, not from this runner).
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt [Math]::Min(600, (Kalan-Sn))) {
        try {
            $o = Misafir 'oturum' $null 30 1
            $k = [string](Al $o 'kullanici')
            $yeni = (($OncekiAcilis -eq '') -or ([string](Al $o 'sonAcilis') -ne $OncekiAcilis))
            if (($k -ne '') -and $k.EndsWith('\' + $Kullanici) -and $yeni) { return }
        } catch { }
        Start-Sleep -Seconds 10
    }
    throw 'oturum-yok'
}

function Vm-Baslat {
    Sure-Denetle
    # The machine is off here (Onkosul-Vm): a single fixed resolution, read back before starting.
    try {
        Set-VMVideo -VMName $script:VmAdi -ResolutionType Single -HorizontalResolution $EkranAyari.Genislik -VerticalResolution $EkranAyari.Yukseklik -ErrorAction Stop
        $video = Get-VMVideo -VMName $script:VmAdi -ErrorAction Stop
    } catch {
        throw ('ekran-cozunurlugu-ayarlanamadi: ' + (Hata-Metni $_))
    }
    $okunan = '{0} {1}x{2}' -f $video.ResolutionType, $video.HorizontalResolution, $video.VerticalResolution
    if ($okunan -ne ('Single {0}x{1}' -f $EkranAyari.Genislik, $EkranAyari.Yukseklik)) { throw ('ekran-cozunurlugu-ayarlanamadi: ' + $okunan) }
    $script:VmBizde = $true
    Start-VM -Name $script:VmAdi
    if (-not (Bekle-Durum -Durum 'Running' -ZamanAsimiSn 120)) { throw 'vm-baslamadi' }
    Oturum-Bekle $script:KullaniciAdi
}

function Yeniden-Baslat([string]$Kullanici) {
    # The PowerShell Direct session may drop while the guest restarts: the answer is advisory only.
    try { [void](Misafir 'yeniden-baslat' $null 60 1) } catch { }
    Start-Sleep -Seconds 30
    Oturum-Bekle $Kullanici
}

function Hazirla {
    $h = Misafir 'hazirlik'
    if (@(Al $h 'klasorler').Count -lt 4) { throw 'hazirlik-klasor' }
    Copy-VMFile -Name $script:VmAdi -SourcePath $Kurucu -DestinationPath ($MisafirBesleme + '\' + $KurucuAdi) -FileSource Host -CreateFullPath -Force
    Copy-VMFile -Name $script:VmAdi -SourcePath $Surucu -DestinationPath ($MisafirBesleme + '\misafir-surucu.ps1') -FileSource Host -CreateFullPath -Force
    # The K-5 process sampler runs this file in the guest from a task (Misafir sends it over PowerShell Direct otherwise).
    Copy-VMFile -Name $script:VmAdi -SourcePath $MisafirBetigi -DestinationPath ($MisafirBesleme + '\misafir-senaryo.ps1') -FileSource Host -CreateFullPath -Force
    foreach ($dosya in @(Get-ChildItem -LiteralPath $script:AdimDizini -File)) {
        Copy-VMFile -Name $script:VmAdi -SourcePath $dosya.FullName -DestinationPath ($MisafirAdim + '\' + $dosya.Name) -FileSource Host -CreateFullPath -Force
    }
}

function Gorev-Kos([string]$Ad, [string[]]$Satirlar, [string]$Kullanici = '') {
    # A .cmd launcher started by a scheduled task in the interactive session (Limited: never elevated); Kullanici SYSTEM:
    # session 0 (the K-5 process sampler only).
    $script:GorevSayaci++
    $gorev = ('{0}-{1}' -f $Ad, $script:GorevSayaci)
    $c = Misafir 'cmd-yaz' @{ dosya = ($gorev + '.cmd'); satirlar = $Satirlar }
    if ($true -ne (Al $c 'yazildi')) { throw ('cmd-yaz ' + $gorev + ' ' + [string](Al $c 'hata')) }
    $p = [ordered]@{ ad = $gorev; calistir = 'cmd.exe'; arguman = ('/c ' + $MisafirDurum + '\' + $gorev + '.cmd'); seviye = 'Limited' }
    if ($Kullanici -ne '') { $p['kullanici'] = $Kullanici }
    $k = Misafir 'gorev-kaydet' $p
    if ($true -ne (Al $k 'kaydedildi')) { throw ('gorev-kaydet ' + $gorev + ' ' + [string](Al $k 'hata')) }
    $b = Misafir 'gorev-baslat' @{ ad = $gorev } 60 1
    if ($true -ne (Al $b 'baslatildi')) { throw ('gorev-baslat ' + $gorev + ' ' + [string](Al $b 'hata')) }
}

function Uac-Kosulu {
    return @{ tur = 'surec'; surec = 'consent'; etiket = 'uac' }
}

function Sonuc-Dosyasi([string]$Ad) {
    # Guest path of a result file that belongs to this call only: a wait for it can never end on the file an earlier call
    # left (K-15 run 2026-12-20: the second Kur read the first install's exit code after 7 s).
    $script:SonucSayaci++
    return ('{0}\{1}-{2}.txt' -f $MisafirDurum, $Ad, $script:SonucSayaci)
}

function Kur([string]$Kullanici) {
    # K-1: silent per-user install. Returns { kod, sureSn }; a consent.exe window (UAC prompt) is recorded.
    $kodDosyasi = Sonuc-Dosyasi 'kurulum-kod'
    Gorev-Kos 'kurulum' @('@echo off', ('start "" /wait "' + $MisafirBesleme + '\' + $KurucuAdi + '" /S'), ('> ' + $kodDosyasi + ' echo KOD=%ERRORLEVEL%')) $Kullanici
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $kodDosyasi; etiket = 'bitti' }, (Uac-Kosulu)) 600
    if ([string](Al $y 'tetiklenen') -eq 'uac') { $script:UacGoruldu = $true; throw 'kurulum-uac' }
    if ([string](Al $y 'tetiklenen') -ne 'bitti') { throw 'kurulum-bitmedi' }
    Start-Sleep -Seconds 1
    $metin = [string](Dosya-Metni $kodDosyasi)
    $kod = -1
    $eslesme = [regex]::Match($metin, 'KOD=(-?\d+)')
    if ($eslesme.Success) { $kod = [int]$eslesme.Groups[1].Value }
    return [ordered]@{ kod = $kod; sureSn = [Math]::Round([double](Al $y 'gecenMs') / 1000, 1) }
}

function Kurulum-Tamam([string]$Kullanici) {
    $y = Olay-Bekle @(@{ tur = 'kurulum-tamam'; kullanici = $Kullanici; etiket = 'tamam' }) 60
    return ([string](Al $y 'tetiklenen') -eq 'tamam')
}

function Uygulama-Ac([string]$Ad, [string[]]$OnSatirlar = @(), [string]$Kullanici = '') {
    $satirlar = @('@echo off') + @($OnSatirlar) + @('start "" "' + $UygulamaYolu + '"')
    Gorev-Kos ('uygulama-' + $Ad) $satirlar $Kullanici
}

function Ekran-Indir([string]$Ad) {
    # Y8-6 card P2: the PNGs the driver run Ad saved on the guest (durum\ekran\<Ad>) go to .bin\vm\sonuc\<scenario>-ekran-<Ad>-<name>.png.
    # Evidence, not a criterion: a failure writes one line and the scenario goes on. Dosya-Indir keeps only the last 4 MiB of
    # a larger file, which would be a broken PNG: such a file is not downloaded, one line says so.
    try {
        $k = Klasor-Ozeti ($MisafirEkran + '\' + $Ad)
        foreach ($oge in @($k['ogeler'])) {
            $dosya, $bayt, $null = $oge -split '\|'
            if ($dosya -cnotmatch '^[a-z0-9-]{1,40}\.png$') { continue }
            if ([long]$bayt -gt 4194304) { Yaz-Satir ('ekran indirilmedi (4 MiB ustu): ' + $Ad + ' ' + $dosya + ' ' + $bayt); continue }
            Dosya-Indir ($MisafirEkran + '\' + $Ad + '\' + $dosya) ('ekran-' + $Ad + '-' + $dosya)
        }
    } catch {
        Yaz-Satir ('ekran indirilemedi: ' + $Ad + ' ' + (Hata-Metni $_))
    }
}

function Surucu-Kos([string]$Ad, [string]$AdimDosyasi, [int]$Sn, [string]$TurCikti = '', [string]$Kullanici = '', [switch]$TurSayim, [string]$SurecAdi = 'IlkAdim') {
    # Runs misafir-surucu.ps1 in the interactive session; returns { tamam, satir, sureSn }. TurSayim: the tour record also
    # carries metinSayisi (Y7-10 card P2, K-12). SurecAdi: whose windows the driver uses (Y8-6 card P2: the installer,
    # $KurucuSurecAdi, or the uninstaller copy, $KaldiriciSurecAdi).
    $cikti = Sonuc-Dosyasi ('surucu-' + $Ad)
    $script:SurucuCiktilari[$Ad] = $cikti
    $komut = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + $MisafirBesleme + '\misafir-surucu.ps1 -AdimDosyasi ' + $MisafirAdim + '\' + $AdimDosyasi + ' -SurecAdi ' + $SurecAdi
    if ($TurCikti -ne '') { $komut = $komut + ' -TurCikti ' + $TurCikti }
    if ($TurSayim) { $komut = $komut + ' -TurSayim' }
    if ($SurecAdi -ne 'IlkAdim') { $komut = $komut + ' -EkranKlasoru ' + $MisafirEkran + '\' + $Ad }
    Gorev-Kos ('surucu-' + $Ad) @('@echo off', ($komut + ' > ' + $cikti + ' 2>&1')) $Kullanici
    $y = Olay-Bekle @(@{ tur = 'gunluk'; yol = $cikti; desen = '(?m)^SURUCU_(OK|HATA)'; etiket = 'bitti' }, (Uac-Kosulu)) $Sn
    if ($SurecAdi -ne 'IlkAdim') { Ekran-Indir $Ad }
    if ([string](Al $y 'tetiklenen') -eq 'uac') { $script:UacGoruldu = $true }
    $g = Misafir 'gunluk-satirlari' @{ yol = $cikti; desen = '^SURUCU_'; enFazla = 1 }
    $satir = ''
    $satirlar = @(Al $g 'satirlar')
    if ($satirlar.Count -gt 0) { $satir = [string]$satirlar[-1] }
    Dosya-Indir $cikti ('surucu-' + $Ad + '.txt')
    return [ordered]@{ tamam = $satir.StartsWith('SURUCU_OK'); satir = $satir; sureSn = [Math]::Round([double](Al $y 'gecenMs') / 1000, 1) }
}

function Surucu-Olc([string]$Ad, $Sonuc) {
    Olc $Ad $Sonuc['satir'] ([bool]$Sonuc['tamam']) 'SURUCU_OK'
}

function Uygulama-Bitti([int]$Sn) {
    $y = Olay-Bekle @(@{ tur = 'uygulama-bitti'; etiket = 'bitti' }) $Sn
    return ([string](Al $y 'tetiklenen') -eq 'bitti')
}

function Ilk-Acilis([string]$Kullanici = '') {
    # Precondition shared by K-2 ... K-7: install, open, first-opening wizard, password, recovery key, panel.
    $k = Kur $Kullanici
    if ($k['kod'] -ne 0) { throw ('kurulum-kodu ' + $k['kod']) }
    Uygulama-Ac 'ilk' @() $Kullanici
    $s = Surucu-Kos 'ilk' 'ilk-acilis.json' 1200 '' $Kullanici
    if (-not $s['tamam']) { throw ('ilk-acilis ' + $s['satir']) }
    return $s
}

function Kilit-Ac([string]$Ad) {
    # Lock screen (no wizard), password, panel heading: acilisSn stops here (kilit-panel.json). Then the disk encryption
    # banner and the school name (panel-denetim.json), outside the measured time.
    $acilis = [System.Diagnostics.Stopwatch]::StartNew()
    Uygulama-Ac $Ad
    $s = Surucu-Kos $Ad 'kilit-panel.json' 300
    $s['acilisSn'] = [Math]::Round($acilis.Elapsed.TotalSeconds, 1)
    if ($s['tamam']) {
        $d = Surucu-Kos ($Ad + '-panel') 'panel-denetim.json' 180
        $s['tamam'] = $d['tamam']
        $s['satir'] = 'kilit-panel: ' + $s['satir'] + ' / panel-denetim: ' + $d['satir']
    }
    return $s
}

function Misafir-Ekran {
    # Guest screen as the guest reads it (Win32_VideoController): { genislik, yukseklik, metin }.
    $e = Misafir 'ekran'
    $g = [int](Al $e 'genislik')
    $y = [int](Al $e 'yukseklik')
    return @{ genislik = $g; yukseklik = $y; metin = ('{0}x{1}' -f $g, $y) }
}

function Oturum-Kapandi([int]$OturumNo, [int]$Sn) {
    # True when no process is left in the interactive session that was logged off (Windows removes the session only after
    # every process in it, winlogon and the shell included, has ended). A new autologon session gets a new number.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    $son = $null
    while ($bekleme.Elapsed.TotalSeconds -lt [Math]::Min($Sn, (Kalan-Sn))) {
        try {
            $son = Misafir 'oturum-surec' @{ oturumNo = $OturumNo } 30 1
            if ([int](Al $son 'surecSayisi') -eq 0) {
                return @{ kapandi = $true; sureSn = [Math]::Round($bekleme.Elapsed.TotalSeconds, 1); explorer = 0; surec = 0 }
            }
        } catch { }
        Start-Sleep -Seconds 5
    }
    return @{ kapandi = $false; sureSn = [Math]::Round($bekleme.Elapsed.TotalSeconds, 1); explorer = [int](Al $son 'explorerSayisi'); surec = [int](Al $son 'surecSayisi') }
}

function Izleyici-Baslat {
    # Process sampler (misafir-senaryo.ps1 surec-izle, 250 ms, 40 s) in a SYSTEM task: it runs in session 0, outside the
    # interactive session, so the logoff it observes does not end it. Returns once the CSV exists (sampling started).
    $komut = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + $MisafirBesleme + '\misafir-senaryo.ps1 surec-izle'
    Gorev-Kos 'surec-izle' @('@echo off', $komut) 'SYSTEM'
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $IzleCikti; etiket = 'basladi' }) 30
    if ([string](Al $y 'tetiklenen') -ne 'basladi') { throw 'surec-izle-baslamadi' }
}

function Izleyici-Ozeti {
    # Waits for the sampler to finish, downloads its CSV (<scenario>-surec-izle.csv) and returns a one-line summary: rows and
    # the first UTC moment each column reads 0 (IlkAdim, postgres, postgrest; postmasterPid 0 = file gone).
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = ($IzleCikti + '.bitti'); etiket = 'bitti' }) 90
    Dosya-Indir $IzleCikti 'surec-izle.csv'
    $csv = Dosya-Metni $IzleCikti
    if ($null -eq $csv) { return 'csv-yok' }
    $kayitlar = @($csv -split "`r?`n" | Where-Object { $_ -ne '' })
    $sutunlar = @($kayitlar[0] -split ',')
    $ilkSifir = @{}
    foreach ($kayit in @($kayitlar | Select-Object -Skip 1)) {
        $alanlar = @($kayit -split ',')
        for ($i = 1; ($i -lt $sutunlar.Count) -and ($i -lt $alanlar.Count); $i++) {
            if (($alanlar[$i] -eq '0') -and (-not $ilkSifir.ContainsKey($sutunlar[$i]))) { $ilkSifir[$sutunlar[$i]] = $alanlar[0] }
        }
    }
    $parcalar = @(('satir=' + ($kayitlar.Count - 1)), ('bitti=' + ([string](Al $y 'tetiklenen') -eq 'bitti')))
    foreach ($sutun in @($sutunlar | Select-Object -Skip 1)) {
        $an = 'yok'
        if ($ilkSifir.ContainsKey($sutun)) { $an = $ilkSifir[$sutun] }
        $parcalar += ($sutun + '=0@' + $an)
    }
    return ($parcalar -join ' ')
}

function Acilis-Kaydi([int]$Sira) {
    # The "a" field (kurulum, sureMs, ...) of the Sira-th "arka-uc-hazir" record in the product log (the first opening
    # writes the first one), or $null when there is none. The guest returns the last enFazla lines: more than any scenario
    # writes (K-25 opens the program up to 21 times), so that the first line is the first opening.
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = '"o":"arka-uc-hazir"'; enFazla = 50 }
    $satirlar = @(Al $g 'satirlar')
    if ($satirlar.Count -lt $Sira) { return $null }
    try { return (Al (ConvertFrom-Json -InputObject ([string]$satirlar[$Sira - 1])) 'a') } catch { return $null }
}

function Ikinci-Acilis {
    return (Acilis-Kaydi 2)
}

function Ikinci-Acilis-Ms {
    # Information only: sureMs of the second "arka-uc-hazir" record.
    $hazir = Ikinci-Acilis
    if ($null -eq $hazir) { return $null }
    try { return [long](Al $hazir 'sureMs') } catch { return $null }
}

function Kapat-Ve-Bekle {
    # Longer than the step's own 180 s (adim-uret.ts kapatmaAdimlari): the window stays open while the closing backup runs.
    $s = Surucu-Kos 'kapat' 'kapat.json' 240
    Surucu-Olc 'kapatma-istegi' $s
    $bitti = Uygulama-Bitti 120
    Olc 'surec-kalmadi' $bitti $bitti 'IlkAdim, ilkadim-nobetci, postgres ve postgrest yok'
}

function Durus-Oku {
    # Y7-6 card G3, G14: after a session end, restart or shutdown and BEFORE the program is opened again. misafir-senaryo.ps1
    # kume-durumu reads the installed product's cluster with its own pg_controldata.exe, pg.log since the last start and the
    # helper's log (nobetci.log). Returns { temiz, temizOlculen, kayit, kayitOlculen }.
    $k = Misafir 'kume-durumu'
    $kumeDurumu = [string](Al $k 'kumeDurumu')
    $hizli = [int](Al $k 'hizliKapanis')
    $temizSayisi = [int](Al $k 'temizKapanis')
    $pidDosyasi = (Al $k 'postmasterPidVar')
    $nobetciSatirlari = @(@(Al $k 'nobetci') | ForEach-Object { [string]$_ })
    $boru = @($nobetciSatirlari | Where-Object { $_ -match '\sboru-yazildi(\s|$)' }).Count
    $kalkti = @($nobetciSatirlari | Where-Object { $_ -match '\spid-kalkti(\s|$)' }).Count
    return @{
        temiz        = (($kumeDurumu -ceq 'shut down') -and ($hizli -ge 1) -and ($temizSayisi -ge 1) -and ($false -eq $pidDosyasi))
        temizOlculen = ('kumeDurumu="{0}" hizliKapanis={1} temizKapanis={2} postmasterPid={3} hatalar={4}' -f $kumeDurumu, $hizli, $temizSayisi, $pidDosyasi, (@(Al $k 'hatalar') -join '; '))
        kayit        = (($boru -ge 1) -and ($kalkti -ge 1))
        kayitOlculen = $nobetciSatirlari
    }
}

function Kurtarmasiz-Oku([int]$Sira) {
    # After the program is opened again: pg.log has no "automatic recovery in progress" since the last start and the Sira-th
    # "arka-uc-hazir" record has kurulum=mevcut. Returns { gecti, olculen }.
    $k = Misafir 'kume-durumu'
    $kurtarma = [int](Al $k 'kurtarma')
    $baslatma = [int](Al $k 'baslatma')
    $hazir = Acilis-Kaydi $Sira
    $kurulum = [string](Al $hazir 'kurulum')
    return @{
        gecti   = (($baslatma -ge 1) -and ($kurtarma -eq 0) -and ($kurulum -eq 'mevcut'))
        olculen = ('kurtarma={0} baslatma={1} arka-uc-hazir[{2}] kurulum={3} sureMs={4}' -f $kurtarma, $baslatma, $Sira, $kurulum, [string](Al $hazir 'sureMs'))
    }
}

function Kapanis-Tetikle([string]$Ad, [string]$KapanisKomutu) {
    # shutdown.exe from a task in the interactive session (as the Y7-6 measurement gave its triggers). The guest may go away
    # while the task is being started: that answer is advisory, the effect is what the caller waits for.
    try {
        Gorev-Kos $Ad @('@echo off', $KapanisKomutu)
    } catch {
        Yaz-Satir ('tetik yaniti: ' + (Hata-Metni $_))
    }
}

# ---- Y7-10 card P3: pure measures (K-5, K-9 opening time; K-10 ... K-13) ----
# No guest call and no run state: the bekci test (tests/vm-betik-bekcisi.test.ts) runs each of them with fake input.

function Pdf-Mi([byte[]]$Bayt) {
    # { bas: the bytes start with %PDF-, eof: %%EOF within the last 1024 bytes, olculen }.
    if (($null -eq $Bayt) -or ($Bayt.Length -lt 5)) { return @{ bas = $false; eof = $false; olculen = 'dosya-yok' } }
    $basMi = ([System.Text.Encoding]::ASCII.GetString($Bayt, 0, 5) -ceq '%PDF-')
    $kuyruk = [Math]::Min(1024, $Bayt.Length)
    $eofMu = [System.Text.Encoding]::ASCII.GetString($Bayt, ($Bayt.Length - $kuyruk), $kuyruk).Contains('%%EOF')
    return @{ bas = $basMi; eof = $eofMu; olculen = ('bas={0} eof={1} bayt={2}' -f $basMi, $eofMu, $Bayt.Length) }
}

function Tanilama-Ilk-Satiri {
    # First line of the diagnostics file (src/cekirdek/tanilama/paket.ts tanilamaMetni), built from code points (ASCII file).
    return ([string][char]0x130 + 'LK ADIM tan' + [char]0x131 + 'lama dosyas' + [char]0x131)
}

function Tanilama-Denetle([string]$Metin, $Arananlar) {
    # Arananlar: ordered dictionary kind -> values; values shorter than 3 characters are skipped, the search ignores case.
    # Returns { ilkSatir, bulunan (the kinds found), olculen (kind=yok|VAR(count)) }: no searched value reaches the result.
    $govde = ([string]$Metin).TrimStart([char]0xFEFF)
    $ilk = @($govde -split "`r?`n")[0]
    $bulunan = New-Object System.Collections.Generic.List[string]
    $parcalar = New-Object System.Collections.Generic.List[string]
    foreach ($tur in @($Arananlar.Keys)) {
        $bulundu = $false
        foreach ($deger in @($Arananlar[$tur])) {
            $aranan = ([string]$deger).Trim()
            if (($aranan.Length -ge 3) -and ($govde.IndexOf($aranan, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) { $bulundu = $true; break }
        }
        $durumu = 'yok'
        if ($bulundu) { $durumu = 'VAR'; [void]$bulunan.Add([string]$tur) }
        [void]$parcalar.Add(('{0}={1}({2})' -f $tur, $durumu, @($Arananlar[$tur]).Count))
    }
    return @{ ilkSatir = ($ilk -ceq (Tanilama-Ilk-Satiri)); bulunan = $bulunan.ToArray(); olculen = ($parcalar.ToArray() -join ' ') }
}

function Yazi-Degerleri($Adimlar) {
    # Values of the "yaz" steps that contain a letter (names, the password; not dates, numbers or {saat+N} placeholders).
    $degerler = New-Object System.Collections.Generic.List[string]
    foreach ($adim in @($Adimlar | ForEach-Object { $_ })) {
        if ([string](Al $adim 'islem') -cne 'yaz') { continue }
        $deger = [string](Al $adim 'deger')
        if (($deger -match '\p{L}') -and ($deger -notmatch '\{(saat|tarih)\+')) { [void]$degerler.Add($deger) }
    }
    return $degerler.ToArray()
}

function Toren-Dakikasi($Adimlar) {
    # Largest N of the {saat+N} / {tarih+N} placeholders in a step list (kura-kur.json; the driver fills them when the step
    # runs, Y7-10 card P2); -1 when there is none.
    $enBuyuk = -1
    foreach ($adim in @($Adimlar | ForEach-Object { $_ })) {
        foreach ($eslesme in [regex]::Matches([string](Al $adim 'deger'), '\{(?:saat|tarih)\+(\d+)\}')) {
            $enBuyuk = [Math]::Max($enBuyuk, [int]$eslesme.Groups[1].Value)
        }
    }
    return $enBuyuk
}

function Toren-Bekleme-Sn([int]$Dakika, [double]$GecenSn, [int]$PaySn) {
    # The placeholder was filled at the latest when kura-kur ended: the ceremony minute is at most Dakika after that moment.
    # GecenSn: seconds since kura-kur ended. Returns the seconds still to wait (>= 0). kura-kur is also the last use of the
    # program, so the idle lock comes at most BostaKilitSn after that moment: K-11 requires a wait longer than it.
    return [int][Math]::Max(0, [Math]::Ceiling(($Dakika * 60) + $PaySn - $GecenSn))
}

function Tur-Karsilastir($Birinci, $Ikinci) {
    # Two tour records (misafir-surucu.ps1 -TurSayim): same length, and per index the same adres, baslik, hataDurumu and
    # metinSayisi (a missing field is a difference). hatali: hataDurumu=true records in both. Headings are not printed.
    $a = @($Birinci | ForEach-Object { $_ })
    $b = @($Ikinci | ForEach-Object { $_ })
    $esit = (($a.Count -gt 0) -and ($a.Count -eq $b.Count))
    $hatali = @(@($a) + @($b) | Where-Object { $true -eq (Al $_ 'hataDurumu') }).Count
    $farklar = New-Object System.Collections.Generic.List[string]
    for ($i = 0; $i -lt [Math]::Min($a.Count, $b.Count); $i++) {
        foreach ($alan in @('adres', 'baslik', 'hataDurumu', 'metinSayisi')) {
            $x = Al $a[$i] $alan
            $y = Al $b[$i] $alan
            if (($null -eq $x) -or ($null -eq $y) -or ([string]$x -cne [string]$y)) {
                $esit = $false
                if ($farklar.Count -lt 10) { [void]$farklar.Add(('{0}:{1}' -f $i, $alan)) }
            }
        }
    }
    return @{ esit = $esit; hatali = $hatali; olculen = ('kayit={0}/{1} fark={2}' -f $a.Count, $b.Count, ($farklar.ToArray() -join ',')) }
}

function Sure-Orani([double]$Pay, [double]$Payda) {
    if (($Payda -le 0) -or ($Pay -lt 0)) { return -1 }
    return [Math]::Round($Pay / $Payda, 2)
}

function Is-Farki-Olcutu($Once, $Sonra, [int]$Fark) {
    # Per night job: count in Sonra minus count in Once must equal Fark (K-13: 1 after the clock jump, 0 on the same day).
    $isler = @($Once.Keys)
    $gecti = ($isler.Count -gt 0)
    $parcalar = New-Object System.Collections.Generic.List[string]
    foreach ($isAdi in $isler) {
        $artis = [int]$Sonra[$isAdi] - [int]$Once[$isAdi]
        if ($artis -ne $Fark) { $gecti = $false }
        [void]$parcalar.Add(('{0}={1}' -f $isAdi, $artis))
    }
    return @{ gecti = $gecti; olculen = ($parcalar.ToArray() -join ' ') }
}

function Saklama-Ileri-Dakika([int]$Ay) {
    # Retention + 1 month, each month counted as 31 days (safe side): the purge rule compares calendar months.
    return (($Ay + 1) * 31 * 1440)
}

function Saat-Farki-Olcutu([string]$Once, [string]$Sonra, [int]$Dakika, $Kapali) {
    # saat-ilerlet answer: synchronisation off and the clock moved by Dakika (-5 s ... +120 s).
    $fark = $null
    try {
        $stil = [System.Globalization.DateTimeStyles]'AdjustToUniversal, AssumeUniversal'
        $kultur = [System.Globalization.CultureInfo]::InvariantCulture
        $fark = [Math]::Round(([DateTime]::Parse($Sonra, $kultur, $stil) - [DateTime]::Parse($Once, $kultur, $stil)).TotalSeconds, 1)
    } catch { }
    $gecti = (($true -eq $Kapali) -and ($null -ne $fark) -and ($fark -ge (($Dakika * 60) - 5)) -and ($fark -le (($Dakika * 60) + 120)))
    return @{ gecti = $gecti; olculen = ('esitlemeKapali={0} farkSn={1}' -f ($true -eq $Kapali), $fark) }
}

function Saat-Kalici-Olcutu([string]$Sonra, [string]$Simdi, [double]$GecenSn, [int]$SinirSn) {
    # The guest clock kept running from Sonra (read right after the jump): Simdi - Sonra equals the host's GecenSn within
    # SinirSn. kaymaSn < 0: the clock was set back.
    $kayma = $null
    try {
        $stil = [System.Globalization.DateTimeStyles]'AdjustToUniversal, AssumeUniversal'
        $kultur = [System.Globalization.CultureInfo]::InvariantCulture
        $kayma = [Math]::Round(([DateTime]::Parse($Simdi, $kultur, $stil) - [DateTime]::Parse($Sonra, $kultur, $stil)).TotalSeconds - $GecenSn, 1)
    } catch { }
    $gecti = (($null -ne $kayma) -and ([Math]::Abs($kayma) -le $SinirSn))
    $metin = [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, 'kaymaSn={0} gecenSn={1}', $kayma, [Math]::Round($GecenSn, 1))
    return @{ gecti = $gecti; olculen = $metin }
}

function Eski-Surec-Olcutu($Once, $Sonra) {
    # K-6: postgres and postgrest processes of the dis-olcum answer Once still running in Sonra. A process is its number plus
    # its start time (surecBaslangiclari): Windows hands a freed number to a new process (the new cluster's postmaster got
    # the number of an old connection process). A start time that could not be read fails the measurement, and so does an
    # empty measurement: no process in Once (nothing measured) or none in Sonra (the new cluster is not running).
    $listeler = @{}
    $sayilar = @{}
    $okunamayan = 0
    foreach ($taraf in @('once', 'sonra')) {
        $olcum = $Once
        if ($taraf -eq 'sonra') { $olcum = $Sonra }
        $kimlikler = New-Object System.Collections.Generic.List[string]
        $sayilar[$taraf] = 0
        foreach ($ad in @('postgres', 'postgrest')) {
            foreach ($surec in @(Al (Al $olcum 'surecBaslangiclari') $ad)) {
                if ($null -eq $surec) { continue }
                $sayilar[$taraf]++
                $baslangic = [string](Al $surec 'baslangic')
                if ($baslangic -eq '') { $okunamayan++; continue }
                [void]$kimlikler.Add(([string](Al $surec 'numara')) + '@' + $baslangic)
            }
        }
        $listeler[$taraf] = $kimlikler
    }
    $kalan = @($listeler['once'] | Where-Object { $listeler['sonra'].Contains($_) }).Count
    $gecti = (($sayilar['once'] -ge 1) -and ($sayilar['sonra'] -ge 1) -and ($kalan -eq 0) -and ($okunamayan -eq 0))
    return @{ gecti = $gecti; olculen = ('eski={0} kalan={1} okunamayan={2}' -f $sayilar['once'], $kalan, $okunamayan) }
}

function Acilis-Suresi-Olcutu($Hazir, [int]$SinirMs) {
    # "a" field of an "arka-uc-hazir" record: sureMs present and below SinirMs (K-Y7-40 (a)).
    $ms = $null
    try {
        $ham = Al $Hazir 'sureMs'
        if ($null -ne $ham) { $ms = [long]$ham }
    } catch { }
    return @{ gecti = (($null -ne $ms) -and ($ms -lt $SinirMs)); olculen = ('sureMs=' + [string]$ms) }
}

function Kova-Sayilari($Adlar) {
    # klasor-ozet names of the files folder ("<bucket>\<xx>\<id>") counted per bucket; the .gecici folder is left out.
    $sayilar = @{}
    foreach ($ad in @($Adlar)) {
        $kova = ([string]$ad).Split('\')[0]
        if (($kova -eq '') -or ($kova -eq '.gecici')) { continue }
        $sayilar[$kova] = 1 + [int]$sayilar[$kova]
    }
    return $sayilar
}

function Ad-Farki($Birinci, $Ikinci) {
    # Names in Birinci that are not in Ikinci.
    $ikinciler = @($Ikinci)
    return @(@($Birinci) | Where-Object { ($null -ne $_) -and ($ikinciler -notcontains $_) })
}

function Silinme-Olcutu($Once, $Sonra, $Hedef) {
    # The one target file (Hedef; K-10: the student photo) is the only name gone from the files folder, and nothing was added.
    $hedefler = @(@($Hedef) | Where-Object { $null -ne $_ })
    $giden = @(Ad-Farki $Once $Sonra)
    $gelen = @(Ad-Farki $Sonra $Once)
    $gecti = (($hedefler.Count -eq 1) -and ($giden.Count -eq 1) -and ($giden[0] -ceq $hedefler[0]) -and ($gelen.Count -eq 0))
    return @{ gecti = $gecti; olculen = ('hedef={0} giden={1} gelen={2}' -f $hedefler.Count, $giden.Count, $gelen.Count) }
}

function Evrak-Adlari($Adlar) {
    # Files of the uploaded document and photo (documents, child-photos buckets).
    return @(@($Adlar) | Where-Object { ([string]$_).StartsWith('documents\') -or ([string]$_).StartsWith('child-photos\') })
}

function Evrak-Karsilastir($Beklenen, $Simdiki) {
    # { toplam: expected names, belge: of them in documents, mevcut: of them still on disk, olculen }.
    $beklenenler = @(@($Beklenen) | Where-Object { $null -ne $_ })
    $mevcut = @($beklenenler | Where-Object { @($Simdiki) -contains $_ }).Count
    $belge = @($beklenenler | Where-Object { ([string]$_).StartsWith('documents\') }).Count
    return @{ toplam = $beklenenler.Count; belge = $belge; mevcut = $mevcut; olculen = ('evrak={0} belge={1} diskte={2}' -f $beklenenler.Count, $belge, $mevcut) }
}

# ---- Y7-10 card P3: guest and step file helpers ----

function Adim-Listesi([string]$Dosya) {
    # A step file of this run (adim-uret.ts output on the host); its values are never printed.
    $yol = Join-Path $script:AdimDizini $Dosya
    if (-not (Test-Path -LiteralPath $yol -PathType Leaf)) { throw ('adim-dosyasi-yok ' + $Dosya) }
    return ([System.IO.File]::ReadAllText($yol, [System.Text.Encoding]::UTF8) | ConvertFrom-Json)
}

function Klasor-Ozeti([string]$Yol) {
    # misafir-senaryo.ps1 klasor-ozet; a guest-side error is thrown, never read as an empty folder. Y8-6 card P2: also the
    # total size, the per-file "name|bytes|sha256" list (ogeler), its digest (ozet) and the top-level entries (ustDuzey).
    # A path starting with %LOCALAPPDATA% is the guest user's folder.
    $k = Misafir 'klasor-ozet' @{ yol = $Yol } 300
    $sorun = ([string](Al $k 'hata') + ' ' + (@(Al $k 'hatalar') -join '; ')).Trim()
    if ($sorun -ne '') { throw ('klasor-ozet: ' + $sorun) }
    return @{
        var         = ($true -eq (Al $k 'var'))
        dosyaSayisi = [int](Al $k 'dosyaSayisi')
        adlar       = @(@(Al $k 'adlar') | ForEach-Object { [string]$_ })
        toplamBayt  = [long](Al $k 'toplamBayt')
        ozet        = [string](Al $k 'ozet')
        ogeler      = @(@(Al $k 'ogeler') | ForEach-Object { [string]$_ })
        ustDuzey    = @(@(Al $k 'ustDuzey') | ForEach-Object { [string]$_ })
    }
}

function Ikili-Indir([string]$Yol, [string]$Ad) {
    # Whole file, byte for byte (the guest's sha256 of the whole file is compared): .bin\vm\sonuc\<scenario>-<Ad>. Returns
    # the bytes, or $null when the file does not exist. Up to IkiliSiniriBayt.
    $d = Misafir 'dosya-oku' @{ yol = $Yol; enFazlaBayt = $IkiliSiniriBayt; ozet = $true } 180
    if ($true -ne (Al $d 'var')) { return $null }
    $bayt = [Convert]::FromBase64String([string](Al $d 'base64'))
    $algoritma = [System.Security.Cryptography.SHA256]::Create()
    try {
        $yerel = (($algoritma.ComputeHash($bayt) | ForEach-Object { $_.ToString('x2') }) -join '')
    } finally {
        $algoritma.Dispose()
    }
    if (([long](Al $d 'bayt') -ne $bayt.Length) -or ($yerel -cne [string](Al $d 'sha256'))) { throw ('indirilen-farkli ' + $Ad) }
    [System.IO.File]::WriteAllBytes((Join-Path $SonucDizini ($script:SenaryoAdi + '-' + $Ad)), $bayt)
    return ,$bayt
}

function Saat-Ilerlet([int]$Dakika) {
    # G4: the guest clock only (misafir-senaryo.ps1 saat-ilerlet). One attempt: a retry could move the clock twice.
    $m = Misafir 'saat-ilerlet' @{ dakika = $Dakika } 120 1
    $gecen = [System.Diagnostics.Stopwatch]::StartNew()
    $sorun = [string](Al $m 'hata')
    if (($sorun -eq '') -and ($null -eq (Al $m 'sonra'))) { $sorun = (@(Al $m 'hatalar') -join '; ') }
    if ($sorun -ne '') { throw ('saat-ilerlet: ' + $sorun) }
    $fark = Saat-Farki-Olcutu ([string](Al $m 'once')) ([string](Al $m 'sonra')) $Dakika (Al $m 'esitlemeKapali')
    # The jump must still be there SaatKaliciSn later (the guest's own clock, read by the oturum command).
    Start-Sleep -Seconds $SaatKaliciSn
    $simdi = [string](Al (Misafir 'oturum' $null 30) 'saat')
    $kalici = Saat-Kalici-Olcutu ([string](Al $m 'sonra')) $simdi $gecen.Elapsed.TotalSeconds $SaatKaymaSiniriSn
    if (-not $kalici['gecti']) { throw ('saat-geri-dondu ' + $kalici['olculen']) }
    # sonra and sayac let the scenario measure the jump again later (Saat-Kalici-Olcutu).
    return @{ gecti = $fark['gecti']; olculen = ($fark['olculen'] + ' ' + $kalici['olculen']); sonra = [string](Al $m 'sonra'); sayac = $gecen }
}

function Ag-Ayarla([bool]$Acik) {
    # G4: the guest's own network adapters only (misafir-senaryo.ps1 ag). Returns { gecti, olculen }.
    $a = Misafir 'ag' @{ acik = $Acik } 90 1
    $sorun = [string](Al $a 'hata')
    if ($sorun -ne '') { throw ('ag: ' + $sorun) }
    $acikSayisi = [int](Al $a 'acikSayisi')
    $kapaliSayisi = [int](Al $a 'kapaliSayisi')
    $toplam = [int](Al $a 'toplam')
    $gecti = ($acikSayisi -ge 1)
    if (-not $Acik) { $gecti = (($toplam -ge 1) -and ($kapaliSayisi -eq $toplam) -and ($acikSayisi -eq 0)) }
    return @{ gecti = $gecti; olculen = ('acik={0} kapali={1} toplam={2}' -f $acikSayisi, $kapaliSayisi, $toplam) }
}

function Ag-Kapat {
    return (Ag-Ayarla $false)
}

function Ag-Ac {
    # The adapter is Up; the address and the browser's "online" state follow within seconds.
    $a = Ag-Ayarla $true
    Start-Sleep -Seconds 10
    return $a
}

function Bosta-Kilidi-Sayisi {
    # Idle-lock lines ("kilitlendi", neden bosta) in the product log.
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = '"o":"kilitlendi","a":\{"neden":"bosta"\}'; enFazla = 1 }
    return [int](Al $g 'eslesen')
}

function Bosta-Kilidi-Bekle([int]$Once, [int]$Sn = 60) {
    # Polls until the product log has a new idle-lock line or Sn passes. Pass: exactly one more than Once.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        $artis = (Bosta-Kilidi-Sayisi) - $Once
        if (($artis -ge 1) -or ($bekleme.Elapsed.TotalSeconds -ge $Sn)) { break }
        Start-Sleep -Seconds 5
    }
    return @{ gecti = ($artis -eq 1); olculen = ('artis=' + $artis) }
}

function Gercek-Bekle([int]$Sn) {
    # Real waiting in steps of at most 30 s; the scenario limit still applies.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt $Sn) {
        Sure-Denetle
        Start-Sleep -Seconds ([Math]::Max(1, [Math]::Min(30, [int][Math]::Ceiling($Sn - $bekleme.Elapsed.TotalSeconds))))
    }
}

function Is-Sayilari {
    # Per night job: "zamanlayici" lines of that job in the product log (ordered as GeceIsleri).
    $sayilar = [ordered]@{}
    foreach ($isAdi in $GeceIsleri) {
        $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = ('"o":"zamanlayici".*"is":"' + $isAdi + '"'); enFazla = 1 }
        $sayilar[$isAdi] = [int](Al $g 'eslesen')
    }
    return $sayilar
}

function Is-Bekle($Once, [int]$Sn) {
    # Polls until every night job has at least one more line than in Once (or Sn passes); returns the last counts.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        $simdiki = Is-Sayilari
        $eksik = @(@($Once.Keys) | Where-Object { [int]$simdiki[$_] -le [int]$Once[$_] }).Count
        if (($eksik -eq 0) -or ($bekleme.Elapsed.TotalSeconds -ge [Math]::Min($Sn, (Kalan-Sn)))) { return $simdiki }
        Start-Sleep -Seconds 5
    }
}

function Tur-Oku([string]$Yol, [string]$Ad) {
    # A tour record written by the driver (-TurCikti), downloaded as <scenario>-<Ad>; $null when missing.
    $metin = Dosya-Metni $Yol
    if ($null -eq $metin) { return $null }
    Dosya-Indir $Yol $Ad
    return ($metin | ConvertFrom-Json)
}

function Tanilama-Arananlari {
    # K-10: what the diagnostics file must not contain. bilgisayar: computer name; kullanici: Windows account name; okul:
    # what the first-opening wizard typed (school, city, class, password); ogrenci: what ogrenci-kur.json typed (student and
    # guardian names). The values stay in this dictionary and are never printed.
    $o = Misafir 'oturum'
    $hesap = [string](Al $o 'kullanici')
    if ($hesap.Contains('\')) { $hesap = $hesap.Substring($hesap.LastIndexOf('\') + 1) }
    return [ordered]@{
        bilgisayar = @($script:BilgisayarAdi, [string](Al $o 'bilgisayar'))
        kullanici  = @($script:KullaniciAdi, $hesap)
        okul       = @(Yazi-Degerleri (Adim-Listesi 'ilk-acilis.json'))
        ogrenci    = @(Yazi-Degerleri (Adim-Listesi 'ogrenci-kur.json'))
    }
}

# ---- Scenarios ----

function Senaryo-K1 {
    Vm-Baslat
    Hazirla
    $k = Kur ''
    Olc 'kurulum-cikis-kodu' $k['kod'] ($k['kod'] -eq 0) '0'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
    $tamam = Kurulum-Tamam ''
    Olc 'kurulum-yolu' $tamam $tamam $UygulamaYolu
    Olc 'kurulum-suresi-sn' $k['sureSn'] $true
}

function Senaryo-K2 {
    Vm-Baslat
    Hazirla
    $s = Ilk-Acilis
    Surucu-Olc 'panel-basligi' $s
    $hazir = Gunluk-Sayisi 'arka-uc-hazir'
    Olc 'arka-uc-hazir' $hazir ($hazir -ge 1) '>= 1'
    $v = Misafir 'veri-olcum'
    Olc 'veri-koku' (Al $v 'var') ($true -eq (Al $v 'var')) $VeriKoku
    $d = Misafir 'dis-olcum'
    $adresler = @(@(Al $d 'dinleyenler') | ForEach-Object { [string](Al $_ 'adres') })
    $yerel = (($adresler.Count -gt 0) -and (@($adresler | Where-Object { $_ -ne '127.0.0.1' }).Count -eq 0))
    Olc 'dinleme-adresleri' ($adresler -join ',') $yerel '127.0.0.1'
    $g = Misafir 'guvenlik-olcum'
    $kurallar = @(Al (Al $g 'guvenlikDuvari') 'kurallar')
    Olc 'guvenlik-duvari-kurali' $kurallar.Count ($kurallar.Count -eq 0) '0'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
    $ekranBilgi = Misafir-Ekran
    Olc 'ekran-cozunurlugu' $ekranBilgi.metin $true
}

function Senaryo-K3 {
    Vm-Baslat
    # The tour checks the wide layout (side menu visible): below the minimum width it is meaningless and is not run.
    $ekranBilgi = Misafir-Ekran
    $genis = ($ekranBilgi.genislik -ge $EkranAyari.AsgariGenislik)
    Olc 'ekran-genisligi' $ekranBilgi.metin $genis ('>= ' + $EkranAyari.AsgariGenislik)
    if (-not $genis) { return }
    Hazirla
    [void](Ilk-Acilis)
    $turDosyasi = $MisafirDurum + '\tur.json'
    $s = Surucu-Kos 'tur' 'tur.json' 1200 $turDosyasi
    Surucu-Olc 'tur-ve-disk-seridi' $s
    $metin = Dosya-Metni $turDosyasi
    $esit = $false
    $hatali = -1
    if ($null -ne $metin) {
        Dosya-Indir $turDosyasi 'tur.json'
        $olculen = @($metin | ConvertFrom-Json)
        $beklenen = @([System.IO.File]::ReadAllText($TurBeklenen, [System.Text.Encoding]::UTF8) | ConvertFrom-Json)
        $olculen = @($olculen | ForEach-Object { $_ })
        $beklenen = @($beklenen | ForEach-Object { $_ })
        $esit = ($olculen.Count -eq $beklenen.Count)
        $hatali = 0
        for ($i = 0; $i -lt $olculen.Count; $i++) {
            if ($true -eq (Al $olculen[$i] 'hataDurumu')) { $hatali++ }
            if ($i -lt $beklenen.Count) {
                foreach ($alan in @('adres', 'baslik', 'hataDurumu')) {
                    if ([string](Al $olculen[$i] $alan) -cne [string](Al $beklenen[$i] $alan)) { $esit = $false }
                }
            }
        }
    }
    Olc 'tur-beklenenle-ayni' $esit $esit 'tur-beklenen.json'
    Olc 'hata-durumu' $hatali ($hatali -eq 0) '0'
    $konsol = Gunluk-Sayisi 'konsol-hata'
    Olc 'konsol-hata' $konsol ($konsol -eq 0) '0'
    # render-process-gone is logged as beklenmeyen-hata (main process, giris.ts).
    $cokus = Gunluk-Sayisi 'beklenmeyen-hata'
    Olc 'beklenmeyen-hata' $cokus ($cokus -eq 0) '0'
}

function Senaryo-K4 {
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Kapat-Ve-Bekle
    $durdu = Gunluk-Sayisi 'arka-uc-durdu'
    Olc 'arka-uc-durdu' $durdu ($durdu -ge 1) '>= 1'
    $v = Misafir 'veri-olcum'
    Olc 'postmaster-pid' (Al $v 'postmasterPidVar') ($false -eq (Al $v 'postmasterPidVar')) 'yok'
    $s = Kilit-Ac 'yeniden'
    Surucu-Olc 'kilit-ekrani-sihirbaz-yok-panel' $s
    Olc 'acilistan-panele-sn' $s['acilisSn'] ($s['acilisSn'] -lt $AcilisSiniriSn) ('< ' + $AcilisSiniriSn)
    Olc 'ikinci-acilis-arka-uc-ms' (Ikinci-Acilis-Ms) $true
    $d = Misafir 'dis-olcum'
    $bellek = [long](Al $d 'bellekMB')
    Olc 'bellek-mb' $bellek ($bellek -lt $BellekSiniriMB) ('< ' + $BellekSiniriMB)
}

function Senaryo-K5 {
    # K-5 (Y7-6 card G14): logoff while the program is open; the helper (ilkadim-nobetci) stops PostgreSQL cleanly.
    # Pass conditions: nobetci-calisiyor (one helper process before the logoff), oturum-kapandi, surec-kalmadi, oturum-sonu
    # >= 1, then BEFORE the program is opened again temiz-durus (pg_controldata "shut down", fast shutdown and "database system
    # is shut down" in pg.log, no postmaster.pid) and nobetci-kaydi (boru-yazildi and pid-kalkti in nobetci.log), then after
    # the restart kilit-parola-okul-adi and kurtarmasiz-acildi (no recovery line, second "arka-uc-hazir" record has
    # kurulum=mevcut). Information only: arka-uc-durdu, surec-izle (K-5-surec-izle.csv); pg.log / pg_ctl.log are downloaded
    # by Senaryo-Kos.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $oturumNo = [int](Al (Misafir 'oturum') 'oturumNo')
    if ($oturumNo -le 0) { throw 'etkilesimli-oturum-bulunamadi' }
    $nobetciSayisi = [int](Al (Al (Misafir 'dis-olcum') 'surecSayilari') 'ilkadim-nobetci')
    Olc 'nobetci-calisiyor' $nobetciSayisi ($nobetciSayisi -eq 1) '1'
    Izleyici-Baslat
    Gorev-Kos 'oturum-kapat' @('@echo off', 'shutdown.exe /l')
    $kapanis = Oturum-Kapandi $oturumNo $OturumKapanisSn
    Olc 'oturum-kapandi' ('oturum {0}: surec={1} explorer={2} sureSn={3}' -f $oturumNo, $kapanis.surec, $kapanis.explorer, $kapanis.sureSn) $kapanis.kapandi ('oturumda surec kalmaz, <= ' + $OturumKapanisSn + ' sn')
    $bitti = Uygulama-Bitti 180
    Olc 'surec-kalmadi' $bitti $bitti 'IlkAdim, ilkadim-nobetci, postgres ve postgrest yok'
    $son = Gunluk-Sayisi 'oturum-sonu'
    Olc 'oturum-sonu' $son ($son -ge 1) '>= 1'
    Olc 'arka-uc-durdu' (Gunluk-Sayisi 'arka-uc-durdu') $true
    $durus = Durus-Oku
    Olc 'temiz-durus' $durus['temizOlculen'] $durus['temiz'] 'shut down, hizliKapanis >= 1, temizKapanis >= 1, postmaster.pid yok'
    Olc 'nobetci-kaydi' $durus['kayitOlculen'] $durus['kayit'] 'boru-yazildi ve pid-kalkti'
    $izleme = Izleyici-Ozeti
    Olc 'surec-izle' $izleme $true
    Yeniden-Baslat $script:KullaniciAdi
    $s = Kilit-Ac 'yeniden'
    Surucu-Olc 'kilit-parola-okul-adi' $s
    $acilis = Kurtarmasiz-Oku 2
    Olc 'kurtarmasiz-acildi' $acilis['olculen'] $acilis['gecti'] 'kurtarma 0, ikinci arka-uc-hazir: kurulum=mevcut'
    $sure = Acilis-Suresi-Olcutu (Acilis-Kaydi 2) $AcilisSuresiSiniriMs
    Olc 'acilis-suresi-ms' $sure['olculen'] $sure['gecti'] ('< ' + $AcilisSuresiSiniriMs)
}

function Senaryo-K6 {
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $once = Misafir 'dis-olcum'
    $durdur = Misafir 'surec-durdur' @{ adlar = @('IlkAdim') }
    $sonlanan = [int](Al (Al $durdur 'sonlandirilan') 'IlkAdim')
    Olc 'zorla-sonlandirma' $sonlanan ($sonlanan -ge 1) '>= 1'
    Start-Sleep -Seconds 5
    $s = Kilit-Ac 'yeniden'
    Surucu-Olc 'kilit-panel-veri' $s
    $sonra = Misafir 'dis-olcum'
    $kalan = Eski-Surec-Olcutu $once $sonra
    Olc 'eski-postgres-postgrest' $kalan['olculen'] $kalan['gecti'] '0'
}

function Senaryo-K7 {
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Kapat-Ve-Bekle
    $kodDosyasi = Sonuc-Dosyasi 'yasak-kod'
    Gorev-Kos 'yasak-anahtar' @('@echo off', ('start "" /wait "' + $UygulamaYolu + '" --remote-debugging-port=9333'), ('> ' + $kodDosyasi + ' echo KOD=%ERRORLEVEL%'))
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $kodDosyasi; etiket = 'bitti' }) 120
    $cikti = ([string](Al $y 'tetiklenen') -eq 'bitti')
    Olc 'yasak-anahtarla-cikti' $cikti $cikti 'program kapanir'
    $d = Misafir 'dis-olcum'
    $port = [bool](Al (Al $d 'portlarAcik') '9333')
    Olc 'port-9333' $port (-not $port) 'dinlenmiyor'
    $yasak = Gunluk-Sayisi 'yasak-anahtar'
    Olc 'yasak-anahtar' $yasak ($yasak -ge 1) '>= 1'
    Uygulama-Ac 'ortam' @('set ILKADIM_DISK_SIFRELEME=acik', ('set ILKADIM_VERI=' + $BaskaKok))
    $s = Surucu-Kos 'ortam' 'kilit-ac.json' 300
    Surucu-Olc 'disk-seridi-gorunur' $s
    $b = Olay-Bekle @(@{ tur = 'klasor'; yol = $BaskaKok; var = $false; etiket = 'yok' }) 1
    $yok = ([string](Al $b 'tetiklenen') -eq 'yok')
    Olc 'baska-kok-yok' $yok $yok $BaskaKok
}

function Senaryo-K8 {
    Vm-Baslat
    $parola = Parola-Al
    $h = Misafir 'hesap-ac' @{ ad = $script:StandartHesapAdi; parola = $parola }
    Olc 'standart-hesap' (Al $h 'acildi') (($true -eq (Al $h 'acildi')) -and ($false -eq (Al $h 'yonetici'))) 'acildi, yonetici degil'
    $o = Misafir 'otomatik-oturum' @{ ad = $script:StandartHesapAdi; parola = $parola }
    $parola = $null
    if ($true -ne (Al $o 'yazildi')) { throw ('otomatik-oturum ' + [string](Al $o 'hata')) }
    Yeniden-Baslat $script:StandartHesapAdi
    Hazirla
    $kimlik = $script:BilgisayarAdi + '\' + $script:StandartHesapAdi
    $k = Kur $kimlik
    Olc 'kurulum-cikis-kodu' $k['kod'] ($k['kod'] -eq 0) '0'
    $tamam = Kurulum-Tamam $kimlik
    Olc 'kurulum-yolu' $tamam $tamam $UygulamaYolu
    Uygulama-Ac 'ilk' @() $kimlik
    $s = Surucu-Kos 'parola' 'parola-bekle.json' 1200 '' $kimlik
    Surucu-Olc 'parola-sayfasi' $s
    $v = Misafir 'veri-olcum'
    Olc 'veri-koku' (Al $v 'var') ($true -eq (Al $v 'var')) $VeriKoku
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K9 {
    # K-9 (Y7-6 card G14): restart, then shutdown, each while the program is open; both triggers come from a task in the
    # interactive session. After each, BEFORE the program is opened again: temiz-durus and nobetci-kaydi (as in K-5); after the
    # opening: kurtarmasiz-acildi. Prefixes: yeniden- (shutdown.exe /r /t 0), kapat- (shutdown.exe /s /t 0; once the machine
    # is Off it is started again by Vm-Baslat, the only function that starts it).
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $oncekiAcilis = [string](Al (Misafir 'oturum') 'sonAcilis')
    if ($oncekiAcilis -eq '') { throw 'son-acilis-okunamadi' }
    Kapanis-Tetikle 'yeniden-baslat' 'shutdown.exe /r /t 0'
    Start-Sleep -Seconds 20
    Oturum-Bekle $script:KullaniciAdi $oncekiAcilis
    $durus = Durus-Oku
    Olc 'yeniden-temiz-durus' $durus['temizOlculen'] $durus['temiz'] 'shut down, hizliKapanis >= 1, temizKapanis >= 1, postmaster.pid yok'
    Olc 'yeniden-nobetci-kaydi' $durus['kayitOlculen'] $durus['kayit'] 'boru-yazildi ve pid-kalkti'
    $s = Kilit-Ac 'yeniden'
    Surucu-Olc 'yeniden-kilit-panel' $s
    $acilis = Kurtarmasiz-Oku 2
    Olc 'yeniden-kurtarmasiz-acildi' $acilis['olculen'] $acilis['gecti'] 'kurtarma 0, ikinci arka-uc-hazir: kurulum=mevcut'
    $sure = Acilis-Suresi-Olcutu (Acilis-Kaydi 2) $AcilisSuresiSiniriMs
    Olc 'yeniden-acilis-suresi-ms' $sure['olculen'] $sure['gecti'] ('< ' + $AcilisSuresiSiniriMs)
    Kapanis-Tetikle 'kapat' 'shutdown.exe /s /t 0'
    if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn ([Math]::Max(1, [Math]::Min(300, (Kalan-Sn)))))) { throw 'makine-kapanmadi' }
    Vm-Baslat
    $durus = Durus-Oku
    Olc 'kapat-temiz-durus' $durus['temizOlculen'] $durus['temiz'] 'shut down, hizliKapanis >= 1, temizKapanis >= 1, postmaster.pid yok'
    Olc 'kapat-nobetci-kaydi' $durus['kayitOlculen'] $durus['kayit'] 'boru-yazildi ve pid-kalkti'
    $s = Kilit-Ac 'kapat-sonrasi'
    Surucu-Olc 'kapat-kilit-panel' $s
    $acilis = Kurtarmasiz-Oku 3
    Olc 'kapat-kurtarmasiz-acildi' $acilis['olculen'] $acilis['gecti'] 'kurtarma 0, ucuncu arka-uc-hazir: kurulum=mevcut'
    $sure = Acilis-Suresi-Olcutu (Acilis-Kaydi 3) $AcilisSuresiSiniriMs
    Olc 'kapat-acilis-suresi-ms' $sure['olculen'] $sure['gecti'] ('< ' + $AcilisSuresiSiniriMs)
}

function Senaryo-K10 {
    # K-10 (Y7-10 card P3): files, PDF and diagnostics on the installed program. Every driver run passes; the uploaded
    # document and photo are in the files folder; the "Goruntule" temporary copy starts with %PDF-; liste.pdf carries
    # %PDF- and %%EOF; the student photo removed on the student page (exactly one child-photos file before the removal) is
    # gone from the disk, and nothing else is; the diagnostics file has the
    # right first line and none of computer name, Windows account name, school data, student data; after closing the
    # temporary view folder is empty; no beklenmeyen-hata and no konsol-hata. PDFs and tanilama.txt land in .bin\vm\sonuc.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    $kovalar = Kova-Sayilari (Klasor-Ozeti $DosyalarDizini)['adlar']
    $belgeSayisi = [int]$kovalar['documents']
    $fotoSayisi = [int]$kovalar['child-photos']
    Olc 'evrak-veri-kokunde' ('documents={0} child-photos={1}' -f $belgeSayisi, $fotoSayisi) (($belgeSayisi -ge 1) -and ($fotoSayisi -ge 1)) 'documents >= 1, child-photos >= 1'
    Surucu-Olc 'dosya-ac' (Surucu-Kos 'dosya-ac' 'dosya-ac.json' 300)
    $kopyalar = @((Klasor-Ozeti $GoruntuleDizini)['adlar'] | Where-Object { $_ -like '*.pdf' })
    $kopya = $null
    if ($kopyalar.Count -gt 0) { $kopya = Pdf-Mi (Ikili-Indir ($GoruntuleDizini + '\' + $kopyalar[0]) 'goruntule.pdf') }
    $kopyaOlculen = 'kopya-yok'
    if ($null -ne $kopya) { $kopyaOlculen = $kopya['olculen'] }
    Olc 'goruntule-kopyasi-pdf' $kopyaOlculen (($null -ne $kopya) -and $kopya['bas']) '%PDF-'
    $uretimOncesi = (Klasor-Ozeti $DosyalarDizini)['adlar']
    Surucu-Olc 'pdf-uret' (Surucu-Kos 'pdf-uret' 'pdf-uret.json' 600)
    $uretilen = @(Ad-Farki (Klasor-Ozeti $DosyalarDizini)['adlar'] $uretimOncesi)
    $sira = 0
    foreach ($belge in $uretilen) {
        $sira++
        $belgePdf = Pdf-Mi (Ikili-Indir ($DosyalarDizini + '\' + $belge) ('kayit-belgesi-' + $sira + '.pdf'))
        Olc ('kayit-belgesi-' + $sira) $belgePdf['olculen'] $true
    }
    Surucu-Olc 'pdf-kaydet' (Surucu-Kos 'pdf-kaydet' 'pdf-kaydet.json' 300)
    $liste = Pdf-Mi (Ikili-Indir $ListePdf 'liste.pdf')
    Olc 'liste-pdf' $liste['olculen'] ($liste['bas'] -and $liste['eof']) '%PDF- ... %%EOF'
    $silmeOncesi = (Klasor-Ozeti $DosyalarDizini)['adlar']
    $fotolar = @(@($silmeOncesi) | Where-Object { ([string]$_).StartsWith('child-photos\') })
    Surucu-Olc 'dosya-sil' (Surucu-Kos 'dosya-sil' 'dosya-sil.json' 300)
    $silme = Silinme-Olcutu $silmeOncesi (Klasor-Ozeti $DosyalarDizini)['adlar'] $fotolar
    Olc 'silinen-dosya-diskte-yok' $silme['olculen'] $silme['gecti'] 'hedef=1 giden=1 gelen=0'
    Surucu-Olc 'tanilama' (Surucu-Kos 'tanilama' 'tanilama.json' 300)
    $tanilamaBayt = Ikili-Indir $TanilamaDosyasi 'tanilama.txt'
    $tanilamaMetni = ''
    if ($null -ne $tanilamaBayt) { $tanilamaMetni = [System.Text.Encoding]::UTF8.GetString($tanilamaBayt) }
    $tanilama = Tanilama-Denetle $tanilamaMetni (Tanilama-Arananlari)
    Olc 'tanilama-ilk-satir' $tanilama['ilkSatir'] (($null -ne $tanilamaBayt) -and $tanilama['ilkSatir']) 'Tanilama-Ilk-Satiri'
    Olc 'tanilama-kisi-bilgisi' $tanilama['olculen'] (($null -ne $tanilamaBayt) -and (@($tanilama['bulunan']).Count -eq 0)) 'bilgisayar, kullanici, okul, ogrenci: yok'
    Kapat-Ve-Bekle
    $gecici = Klasor-Ozeti $GoruntuleDizini
    Olc 'gecici-klasor-bos' $gecici['dosyaSayisi'] ($gecici['dosyaSayisi'] -eq 0) '0'
    $cokus = Gunluk-Sayisi 'beklenmeyen-hata'
    Olc 'beklenmeyen-hata' $cokus ($cokus -eq 0) '0'
    $konsol = Gunluk-Sayisi 'konsol-hata'
    Olc 'konsol-hata' $konsol ($konsol -eq 0) '0'
}

function Senaryo-K11 {
    # K-11 (Y7-10 card P3, G5): lottery with the internet on. The ceremony is waited for in real time (locking needs it at
    # least 10 minutes ahead and the randomness round is computed from the ceremony time). The wait is longer than the idle
    # lock (BostaKilitSn), which also closes the Sahne window: the lock is seen in the log and unlocked in place (the
    # program returns to the page it was on, not to the panel: kilit-ac-yerinde.json, not Kilit-Ac), and Sahne opens after
    # it. Pass: every driver run (Sahne is the second window and shows the result: sahne-ac, toren-cevrimici), one idle
    # lock, tutanak.pdf, listening on 127.0.0.1 only, no firewall rule. No clock or network change here.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $dakika = Toren-Dakikasi (Adim-Listesi 'kura-kur.json')
    if ($dakika -lt 0) { throw 'toren-saati-yok kura-kur.json' }
    $kura = Surucu-Kos 'kura-kur' 'kura-kur.json' 900
    $kuraBitti = [System.Diagnostics.Stopwatch]::StartNew()
    Surucu-Olc 'kura-kur' $kura
    if (-not $kura['tamam']) { return }
    $kilitOnce = Bosta-Kilidi-Sayisi
    $bekleme = Toren-Bekleme-Sn $dakika $kuraBitti.Elapsed.TotalSeconds $TorenPayiSn
    if ($bekleme -le $BostaKilitSn) { throw ('bekleme-kilitten-kisa bekleme={0} kilit={1}' -f $bekleme, $BostaKilitSn) }
    if (($bekleme + 300) -gt (Kalan-Sn)) { throw ('toren-icin-sure-yetmez bekleme={0} kalan={1}' -f $bekleme, (Kalan-Sn)) }
    Gercek-Bekle $bekleme
    Olc 'toren-bekleme-sn' $bekleme $true
    $kilit = Bosta-Kilidi-Bekle $kilitOnce
    Olc 'bosta-kilidi' $kilit['olculen'] $kilit['gecti'] 'artis=1'
    Surucu-Olc 'kilit-ac-yerinde' (Surucu-Kos 'kilit-yerinde' 'kilit-ac-yerinde.json' 300)
    Surucu-Olc 'sahne-ikinci-pencere' (Surucu-Kos 'sahne-ac' 'sahne-ac.json' 300)
    Surucu-Olc 'cekim-ve-sahne-sonucu' (Surucu-Kos 'toren-cevrimici' 'toren-cevrimici.json' 600)
    Surucu-Olc 'tutanak' (Surucu-Kos 'tutanak' 'tutanak.json' 300)
    $tutanak = Pdf-Mi (Ikili-Indir $TutanakPdf 'tutanak.pdf')
    Olc 'tutanak-pdf' $tutanak['olculen'] ($tutanak['bas'] -and $tutanak['eof']) '%PDF- ... %%EOF'
    $d = Misafir 'dis-olcum'
    $adresler = @(@(Al $d 'dinleyenler') | ForEach-Object { [string](Al $_ 'adres') })
    $yerel = (($adresler.Count -gt 0) -and (@($adresler | Where-Object { $_ -ne '127.0.0.1' }).Count -eq 0))
    Olc 'dinleme-adresleri' ($adresler -join ',') $yerel '127.0.0.1'
    $kurallar = @(Al (Al (Misafir 'guvenlik-olcum') 'guvenlikDuvari') 'kurallar')
    Olc 'guvenlik-duvari-kurali' $kurallar.Count ($kurallar.Count -eq 0) '0'
}

function Senaryo-K12 {
    # K-12 (Y7-10 card P3, G5, G6): no internet. The network goes off right after the panel opens (G6: cached screen data
    # would hide a waiting screen), the 31-screen tour (tur.json, 34 steps) runs offline, the network comes back and the
    # same tour runs again;
    # both records must match in adres, baslik, hataDurumu and metinSayisi, with no error state, and the offline tour may
    # take at most 1.5 times the online one. Then the lottery: kura-kur with the network on, network off, clock +12 min,
    # the ceremony reports "unreachable" and stays locked, clock +11 min, the hall path draws, tutanak.pdf. Each clock jump
    # passes the idle lock (BostaKilitSn) at once: a new idle-lock line is waited for, then unlocked in place
    # (kilit-ac-yerinde.json), then the ceremony step.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $dakika = Toren-Dakikasi (Adim-Listesi 'kura-kur.json')
    if (($dakika -lt 0) -or ($dakika -ge $TorenIleriDk)) { throw ('toren-dakikasi-uymuyor ' + $dakika) }
    $ag = Ag-Kapat
    Olc 'ag-kapali' $ag['olculen'] $ag['gecti'] 'acik 0, hepsi kapali'
    $cevrimdisiYol = $MisafirDurum + '\tur-cevrimdisi.json'
    $cevrimdisi = Surucu-Kos 'tur-cevrimdisi' 'tur.json' 1200 $cevrimdisiYol '' -TurSayim
    Surucu-Olc 'tur-cevrimdisi' $cevrimdisi
    $ag = Ag-Ac
    Olc 'ag-acik' $ag['olculen'] $ag['gecti'] 'acik >= 1'
    $cevrimiciYol = $MisafirDurum + '\tur-cevrimici.json'
    $cevrimici = Surucu-Kos 'tur-cevrimici' 'tur.json' 1200 $cevrimiciYol '' -TurSayim
    Surucu-Olc 'tur-cevrimici' $cevrimici
    $turlar = Tur-Karsilastir (Tur-Oku $cevrimdisiYol 'tur-cevrimdisi.json') (Tur-Oku $cevrimiciYol 'tur-cevrimici.json')
    Olc 'turlar-ayni' $turlar['olculen'] $turlar['esit'] 'adres, baslik, hataDurumu, metinSayisi ayni'
    Olc 'tur-hata-durumu' $turlar['hatali'] ($turlar['hatali'] -eq 0) '0'
    $oran = Sure-Orani $cevrimdisi['sureSn'] $cevrimici['sureSn']
    Olc 'cevrimdisi-sure-orani' ('{0} ({1} / {2} sn)' -f $oran, $cevrimdisi['sureSn'], $cevrimici['sureSn']) (($oran -ge 0) -and ($oran -le $CevrimdisiOraniSiniri)) ('<= ' + $CevrimdisiOraniSiniri)
    $kura = Surucu-Kos 'kura-kur' 'kura-kur.json' 900
    Surucu-Olc 'kura-kur' $kura
    if (-not $kura['tamam']) { return }
    $ag = Ag-Kapat
    Olc 'toren-ag-kapali' $ag['olculen'] $ag['gecti'] 'acik 0, hepsi kapali'
    $kilitOnce = Bosta-Kilidi-Sayisi
    $ileri = Saat-Ilerlet $TorenIleriDk
    Olc 'saat-ileri-toren' $ileri['olculen'] $ileri['gecti'] ('esitleme kapali, +' + $TorenIleriDk + ' dk')
    $kilit = Bosta-Kilidi-Bekle $kilitOnce
    Olc 'toren-bosta-kilidi' $kilit['olculen'] $kilit['gecti'] 'artis=1'
    Surucu-Olc 'toren-kilit-ac-yerinde' (Surucu-Kos 'toren-kilit-yerinde' 'kilit-ac-yerinde.json' 300)
    Surucu-Olc 'ulasilamadi-iletisi' (Surucu-Kos 'toren-cevrimdisi' 'toren-cevrimdisi.json' 600)
    $kilitOnce = Bosta-Kilidi-Sayisi
    $ileri = Saat-Ilerlet $SalonIleriDk
    Olc 'saat-ileri-salon' $ileri['olculen'] $ileri['gecti'] ('esitleme kapali, +' + $SalonIleriDk + ' dk')
    $kilit = Bosta-Kilidi-Bekle $kilitOnce
    Olc 'salon-bosta-kilidi' $kilit['olculen'] $kilit['gecti'] 'artis=1'
    Surucu-Olc 'salon-kilit-ac-yerinde' (Surucu-Kos 'salon-kilit-yerinde' 'kilit-ac-yerinde.json' 300)
    Surucu-Olc 'salon-cekimi' (Surucu-Kos 'toren-salon' 'toren-salon.json' 600)
    Surucu-Olc 'tutanak' (Surucu-Kos 'tutanak' 'tutanak.json' 300)
    $tutanak = Pdf-Mi (Ikili-Indir $TutanakPdf 'tutanak.pdf')
    Olc 'tutanak-pdf' $tutanak['olculen'] ($tutanak['bas'] -and $tutanak['eof']) '%PDF- ... %%EOF'
}

function Senaryo-K13 {
    # K-13 (Y7-10 card P3): clock forward, night jobs and the pending purge. A student with a document and a photo is archived
    # under the shortest retention, the program is closed, the guest clock moves retention + 1 month forward, the program
    # opens: every night job runs once. The document and photo are measured on disk BEFORE imha-onay.json runs and gone
    # after it; the log has one imha-onay; a second opening on the same day runs no night job. The network goes off before the
    # clock moves and stays off to the end: the clock measurement (vm-saat-olcum, 2026-12-16) showed Windows starting its
    # own time service again by itself and setting the clock back from the internet (Kernel-General event 1, svchost.exe),
    # while the Hyper-V time synchronization service stayed stopped. The clock is measured once more right before
    # imha-onay.json (saat-hala-ileri).
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    $evrak = @(Evrak-Adlari (Klasor-Ozeti $DosyalarDizini)['adlar'])
    Surucu-Olc 'saklama-kur' (Surucu-Kos 'saklama-kur' 'saklama-kur.json' 600)
    Kapat-Ve-Bekle
    $isOnce = Is-Sayilari
    $ag = Ag-Kapat
    Olc 'saat-ag-kapali' $ag['olculen'] $ag['gecti'] 'acik 0, hepsi kapali'
    $ileri = Saat-Ilerlet (Saklama-Ileri-Dakika $SaklamaAy)
    Olc 'saat-ileri' $ileri['olculen'] $ileri['gecti'] ('esitleme kapali, +' + (Saklama-Ileri-Dakika $SaklamaAy) + ' dk')
    Surucu-Olc 'ileri-kilit-panel' (Kilit-Ac 'ileri')
    $isSonra = Is-Bekle $isOnce 180
    $gece = Is-Farki-Olcutu $isOnce $isSonra 1
    Olc 'gece-isleri-bir-kez' $gece['olculen'] $gece['gecti'] 'her gece isi +1'
    Olc 'zamanlayici-hata' (Gunluk-Sayisi 'zamanlayici-hata') $true
    $onaydanOnce = Evrak-Karsilastir $evrak (Klasor-Ozeti $DosyalarDizini)['adlar']
    Olc 'onaydan-once-evrak-diskte' $onaydanOnce['olculen'] (($onaydanOnce['belge'] -ge 1) -and ($onaydanOnce['mevcut'] -eq $onaydanOnce['toplam'])) 'belge >= 1, hepsi diskte'
    $simdi = [string](Al (Misafir 'oturum' $null 30) 'saat')
    $hala = Saat-Kalici-Olcutu $ileri['sonra'] $simdi $ileri['sayac'].Elapsed.TotalSeconds $SaatKaymaSiniriSn
    Olc 'saat-hala-ileri' $hala['olculen'] $hala['gecti'] ('kaymaSn <= ' + $SaatKaymaSiniriSn)
    Surucu-Olc 'imha-onay' (Surucu-Kos 'imha-onay' 'imha-onay.json' 600)
    $onaydanSonra = Evrak-Karsilastir $evrak (Klasor-Ozeti $DosyalarDizini)['adlar']
    Olc 'onaydan-sonra-evrak-yok' $onaydanSonra['olculen'] (($onaydanSonra['toplam'] -ge 1) -and ($onaydanSonra['mevcut'] -eq 0)) 'diskte 0'
    $onay = Gunluk-Sayisi 'imha-onay'
    Olc 'imha-onay-kaydi' $onay ($onay -eq 1) '1'
    Kapat-Ve-Bekle
    Surucu-Olc 'ikinci-kilit-panel' (Kilit-Ac 'ikinci')
    Gercek-Bekle 60
    $tekrar = Is-Farki-Olcutu $isSonra (Is-Sayilari) 0
    Olc 'ikinci-acilista-gece-isi-yok' $tekrar['olculen'] $tekrar['gecti'] 'her gece isi +0'
}

# ---- Y8-6 card P2: installer, uninstaller and update helpers ----

function Kurulum-Baslat([string]$Tur) {
    # Starts misafir-senaryo.ps1 <Tur> (kur-etkilesimli, kaldir, kaldir-sessiz, guncelle) from a task in the interactive session:
    # the installer's and the uninstaller's windows must be on the desktop the driver sees. Does not wait; returns the guest
    # path of the result file the guest command writes when the installer or uninstaller has ended.
    $script:SonucSayaci++
    $ad = ('{0}-{1}' -f $Tur, $script:SonucSayaci)
    $komut = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + $MisafirBesleme + '\misafir-senaryo.ps1 ' + $Tur
    Gorev-Kos ('kurulum-' + $Tur) @('@echo off', ('set ILKADIM_SONUC=' + $ad), $komut)
    return ($MisafirDurum + '\' + $ad + '.json')
}

function Kurulum-Sonucu([string]$Yol, [int]$Sn = 900) {
    # The result of Kurulum-Baslat { tur, kod, iletiSayisi, sureMs, hata }, or $null (no result in time, or a UAC prompt,
    # which is recorded).
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $Yol; etiket = 'bitti' }, (Uac-Kosulu)) $Sn
    if ([string](Al $y 'tetiklenen') -eq 'uac') { $script:UacGoruldu = $true; return $null }
    if ([string](Al $y 'tetiklenen') -ne 'bitti') { return $null }
    Start-Sleep -Seconds 1
    $metin = Dosya-Metni $Yol
    if ($null -eq $metin) { return $null }
    try { return (ConvertFrom-Json -InputObject $metin) } catch { return $null }
}

function Kurulum-Izleri {
    # Install folder, uninstaller, Start menu shortcut, update cache (and its size), third-party license note size.
    return (Misafir 'kurulum-izleri')
}

function Program-Acildi([int]$Sn) {
    # True when an IlkAdim process appears within Sn seconds.
    $y = Olay-Bekle @(@{ tur = 'surec'; surec = 'IlkAdim'; etiket = 'acildi' }) $Sn
    return ([string](Al $y 'tetiklenen') -eq 'acildi')
}

function Son-Acilis-Surumu {
    # The version of the last "acilis" record of the product log (src/ana/giris.ts), or ''.
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = '"o":"acilis"'; enFazla = 1 }
    $satirlar = @(Al $g 'satirlar')
    if ($satirlar.Count -eq 0) { return '' }
    try { return [string](Al (Al (ConvertFrom-Json -InputObject ([string]$satirlar[-1])) 'a') 'surum') } catch { return '' }
}

function Surucu-Iletileri([string]$Ad) {
    # The "ILETI kimlik=... metin=..." lines (message box texts the driver read) of the last driver run named Ad, in order.
    $g = Misafir 'gunluk-satirlari' @{ yol = $script:SurucuCiktilari[$Ad]; desen = '^ILETI '; enFazla = 20 }
    return @(@(Al $g 'satirlar') | ForEach-Object { [string]$_ })
}

function Sonraki-Hazirla {
    # K-17: the next version's installer goes to besleme\sonraki in the guest.
    Copy-VMFile -Name $script:VmAdi -SourcePath $SonrakiKurucu -DestinationPath ($MisafirSonraki + '\' + $SonrakiKurucuAdi) -FileSource Host -CreateFullPath -Force
}

# ---- Y8-10 card P2: trial installers, backup and identity helpers (K-18 ... K-20) ----

function Deneme-Kurucusu([string]$Tur) {
    # Host path of a trial installer (arac/paket-deneme.ts).
    $dosya = Kurucu-Dosya-Adi (Deneme-Surumu (Paket-Surumu $PaketJson) $Tur)
    return (Join-Path $script:MasaustuKoku ('.bin\paket-' + $Tur + '\' + $dosya))
}

function Deneme-Hazirla([string]$Tur) {
    # The trial installer goes to besleme\sonraki in the guest, where the guest command "guncelle" looks for it; returns its
    # version.
    $kaynak = Deneme-Kurucusu $Tur
    Copy-VMFile -Name $script:VmAdi -SourcePath $kaynak -DestinationPath ($MisafirSonraki + '\' + [System.IO.Path]::GetFileName($kaynak)) -FileSource Host -CreateFullPath -Force
    return (Deneme-Surumu (Paket-Surumu $PaketJson) $Tur)
}

function Goc-Yedegi-Durumlari {
    # The "durum" values of the "goc-yedegi" records (src/cekirdek/yedek/yonetici.ts gocYedegiAl), in log order: alindi, var
    # (a waiting backup from the failed opening before is kept) or atlandi.
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = '"o":"goc-yedegi"'; enFazla = 20 }
    return @(@(Al $g 'satirlar') | ForEach-Object { [string](Al (Al (ConvertFrom-Json -InputObject ([string]$_)) 'a') 'durum') })
}

function Kurulum-Kimligi {
    # The installation identity of the data root, or '' when it cannot be read.
    $metin = Dosya-Metni $KurulumKaydi
    if ($null -eq $metin) { return '' }
    try { return [string](Al (ConvertFrom-Json -InputObject $metin) 'kimlik') } catch { return '' }
}

function Temize-Don {
    # K-20: the first machine is thrown away inside the scenario; the next Vm-Baslat starts a machine that never saw the
    # program. The same end state as Senaryo-Kos: Off, only the "temiz" checkpoint (Onkosul-Vm checks it).
    Sure-Denetle
    try {
        Stop-VM -Name $script:VmAdi -TurnOff -Force -ErrorAction Stop
        if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 180)) { throw 'vm-kapanmadi' }
    } finally {
        Restore-VMSnapshot -VMName $script:VmAdi -Name $KontrolNoktasi -Confirm:$false -ErrorAction Stop
    }
    Onkosul-Vm
}

# ---- Y8-10 card P3: checkpoint, power, disk encryption and backup helpers (K-21 ... K-24) ----

function Nokta-Adlari {
    return @(Get-VMSnapshot -VMName $script:VmAdi -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.Name })
}

function Gecici-Nokta-Al {
    # K-21: the guest is shut down properly (the program is already closed), then the school machine is kept in "okul-gecici".
    Sure-Denetle
    $kapatmaIsi = Stop-VM -Name $script:VmAdi -Force -AsJob
    $kapandi = Bekle-Durum -Durum 'Off' -ZamanAsimiSn 300
    Remove-Job -Job $kapatmaIsi -Force -ErrorAction SilentlyContinue
    if (-not $kapandi) { throw 'vm-kapanmadi' }
    Checkpoint-VM -Name $script:VmAdi -SnapshotName $GeciciNokta -ErrorAction Stop
    $adlar = @(Nokta-Adlari)
    if (($adlar.Count -ne 2) -or ($adlar -cnotcontains $GeciciNokta) -or ($adlar -cnotcontains $KontrolNoktasi)) { throw ('gecici-nokta-alinmadi ' + ($adlar -join ',')) }
}

function Noktaya-Don([string]$Nokta) {
    # The machine is turned off (when it runs) and goes to the named checkpoint; it stays Off.
    try {
        if ((Get-VM -Name $script:VmAdi).State.ToString() -ne 'Off') {
            Stop-VM -Name $script:VmAdi -TurnOff -Force -ErrorAction Stop
            if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 180)) { throw 'vm-kapanmadi' }
        }
    } finally {
        Restore-VMSnapshot -VMName $script:VmAdi -Name $Nokta -Confirm:$false -ErrorAction Stop
    }
    if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 60)) { throw 'vm-kapali-degil' }
}

function Gecici-Nokta-Sil {
    # Deletes "okul-gecici" and nothing else; no such checkpoint: nothing is touched. The machine goes back to "temiz" first, so
    # the deleted checkpoint has no running state on it. Never touches a machine that is on. No scenario limit here: it runs at
    # the start of a run and in the finally block of K-21. Waits until the name is gone and Hyper-V has removed its disk file.
    if (@(Nokta-Adlari) -cnotcontains $GeciciNokta) { return }
    $durumu = (Get-VM -Name $script:VmAdi).State.ToString()
    if ($durumu -ne 'Off') { throw ('gecici-nokta-silinemedi vm-kapali-degil ' + $durumu) }
    Noktaya-Don $KontrolNoktasi
    Remove-VMSnapshot -VMName $script:VmAdi -Name $GeciciNokta -Confirm:$false -ErrorAction Stop
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    while ($bekleme.Elapsed.TotalSeconds -lt 300) {
        $adlar = @(Nokta-Adlari)
        $suren = [string](Al (Get-VM -Name $script:VmAdi) 'SecondaryOperationalStatus')
        if (($adlar.Count -eq 1) -and ($adlar[0] -ceq $KontrolNoktasi) -and ($suren -eq '')) {
            Yaz-Satir ('gecici kontrol noktasi silindi: ' + $GeciciNokta)
            return
        }
        Start-Sleep -Seconds 2
    }
    throw ('gecici-nokta-silinmedi ' + ((Nokta-Adlari) -join ','))
}

function Elektrik-Kes {
    # K-23: the plug is pulled; nothing in the guest is told.
    Stop-VM -Name $script:VmAdi -TurnOff -Force -ErrorAction Stop
    if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 180)) { throw 'vm-kapanmadi' }
}

function Kurulum-Dosyalarini-Yazdir {
    # K-23: FlushFileBuffers on every file of the installation folder in the guest, and of that folder only: how the data root
    # survives the cut is what the scenario measures, so the volume is not flushed. A file that does not open for writing (in
    # use by the running program) is counted and skipped; any other error fails the measurement, never the scenario.
    # Returns { gecti, olculen }; sureSn is host time.
    $sure = [System.Diagnostics.Stopwatch]::StartNew()
    $yanit = Misafirde-Kos -Arguman @($KurulumKlasoru) -ZamanAsimiSn 40 -Betik {
        param([string]$Klasor)
        $dosyalar = [System.IO.Directory]::GetFiles([Environment]::ExpandEnvironmentVariables($Klasor), '*', [System.IO.SearchOption]::AllDirectories)
        $yazilan = 0
        $acilamayan = 0
        foreach ($dosya in $dosyalar) {
            $akis = $null
            try {
                $akis = New-Object System.IO.FileStream($dosya, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Write, ([System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete))
            } catch {
                $acilamayan++
                continue
            }
            try { $akis.Flush($true); $yazilan++ } finally { $akis.Dispose() }
        }
        return [pscustomobject]@{ dosya = $dosyalar.Length; yazilan = $yazilan; acilamayan = $acilamayan }
    }
    $sayilar = $null
    if ($yanit.Ok) { $sayilar = @($yanit.Veri)[-1] }
    $yazilanSayisi = [int](Al $sayilar 'yazilan')
    $metni = 'dosya={0} yazilan={1} acilamayan={2} sureSn={3}' -f [int](Al $sayilar 'dosya'), $yazilanSayisi, [int](Al $sayilar 'acilamayan'), $sure.Elapsed.TotalSeconds.ToString('0.0', [System.Globalization.CultureInfo]::InvariantCulture)
    if (-not $yanit.Ok) { $metni += ' hata=' + $yanit.Hata }
    return @{ gecti = ($yanit.Ok -and ($yazilanSayisi -ge 1)); olculen = $metni }
}

function Kurulum-Diski-Cikar {
    # K-22: Windows refuses to encrypt while a bootable disc is in the drive ("temiz" keeps the Windows ISO there). Off machine
    # only; restoring "temiz" puts the disc back (VmBizde: also when the machine does not start after this).
    $script:VmBizde = $true
    foreach ($surucusu in @(Get-VMDvdDrive -VMName $script:VmAdi)) { Set-VMDvdDrive -VMDvdDrive $surucusu -Path $null -ErrorAction Stop }
}

function Sifreleme-Bekle([int]$Sn) {
    # K-22: the guest adds the TPM protector (and starts the encryption when the disk is not encrypted yet); once the disk is
    # fully encrypted and the protection is still off, the guest turns it on. Each command is sent once; polls until the disk is
    # encrypted and protected. A refused command ends the wait, and so does a protection that stays off 120 s after its command.
    # Returns { gecti, olculen }: the states before and after the command and the time of the full encryption
    # (tamSn; 0: the disk was already encrypted, Windows does it during a clean install) are in it, also when it fails.
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    $baslatma = Misafir 'disk-sifrele' $null 180 1
    $iz = @{ baslatma = $baslatma; tamSn = -1; acma = '-' }
    if ([string](Durum-Metni (Al $baslatma 'once')) -like 'FullyEncrypted/*') { $iz['tamSn'] = 0 }
    $sorunlu = ([string](Al $baslatma 'hata') -ne '')
    $son = $Sn
    while ($true) {
        $okunan = Misafir 'disk-sifreleme-durumu'
        $gecen = [int]$bekleme.Elapsed.TotalSeconds
        $tamMi = ([string](Al $okunan 'birim') -ceq 'FullyEncrypted')
        if ($tamMi -and ($iz['tamSn'] -lt 0)) { $iz['tamSn'] = $gecen }
        $olcut = Sifreleme-Olcutu $okunan $gecen $iz
        if ($olcut['gecti'] -or $sorunlu -or ($gecen -ge $son)) { return $olcut }
        if ($tamMi -and ($iz['acma'] -ceq '-')) {
            $iz['acma'] = 'tamam'
            $sorun = [string](Al (Misafir 'disk-korumasi-ac' $null 180 1) 'hata')
            if ($sorun -ne '') { $iz['acma'] = $sorun; $sorunlu = $true }
            $son = [Math]::Min($Sn, $gecen + 120)
        } else {
            Start-Sleep -Seconds 10
        }
    }
}

function Disk-Degeri {
    # K-22: the Windows value the program reads, read in the interactive session as the program does; '' when unreadable.
    $cikti = Sonuc-Dosyasi 'disk-degeri'
    $bitti = $cikti + '.bitti'
    Gorev-Kos 'disk-degeri' @('@echo off', ('powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + $MisafirBesleme + '\misafir-senaryo.ps1 disk-degeri > ' + $cikti), ('echo bitti > ' + $bitti))
    $y = Olay-Bekle @(@{ tur = 'dosya'; yol = $bitti; etiket = 'bitti' }) 120
    if ([string](Al $y 'tetiklenen') -ne 'bitti') { return '' }
    try { return [string](Al (ConvertFrom-Json -InputObject ([string](Dosya-Metni $cikti))) 'deger') } catch { return '' }
}

function Gunluk-Kayitlari([string]$Desen, [int]$EnFazla) {
    # The last EnFazla lines of the product log that match, in log order.
    $g = Misafir 'gunluk-satirlari' @{ yol = $Gunluk; desen = $Desen; enFazla = $EnFazla }
    return @(@(Al $g 'satirlar') | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ })
}

function Son-Hazir {
    # The "a" field of the last "arka-uc-hazir" record, or $null.
    $kayitlar = @(Gunluk-Kayitlari '"o":"arka-uc-hazir"' 1)
    if ($kayitlar.Count -eq 0) { return $null }
    try { return (Al (ConvertFrom-Json -InputObject $kayitlar[-1]) 'a') } catch { return $null }
}

function Yedek-Koy([string]$Ad, [string]$Hedef, $Yedek) {
    # A backup that Ikili-Indir brought to the host (<scenario>-<Ad>) goes to the guest path Hedef in the backup folder; its size
    # and digest are read back there. Returns { gecti, olculen }.
    Copy-VMFile -Name $script:VmAdi -SourcePath (Join-Path $SonucDizini ($script:SenaryoAdi + '-' + $Ad)) -DestinationPath $Hedef -FileSource Host -CreateFullPath -Force
    $aranan = ('{0}|{1}|{2}' -f [System.IO.Path]::GetFileName($Hedef), $Yedek['bayt'], $Yedek['sha'])
    $konulan = @((Klasor-Ozeti $MisafirYedek)['ogeler'])
    $ayniMi = (($Yedek['sha'] -match '^[0-9a-f]{64}$') -and ($konulan -ccontains $aranan))
    return @{ gecti = $ayniMi; olculen = ('dosya={0} ayni={1}' -f $konulan.Count, $ayniMi) }
}

# ---- Y8-10 card P3: pass conditions (pure; tested with fake input) ----

function Durum-Metni($Okunan) {
    # disk-sifreleme-durumu fields in one word: volume/protection/percent/protector types (names only), plus a read error.
    if ($null -eq $Okunan) { return '-' }
    $metin = ('{0}/{1}/{2}/{3}' -f (Alan $Okunan 'birim'), (Alan $Okunan 'koruma'), (Alan $Okunan 'yuzde'), (Alan $Okunan 'koruyucu'))
    $sorun = [string](Alan $Okunan 'hata')
    if ($sorun -ne '') { $metin = $metin + '(' + $sorun + ')' }
    return $metin
}

function Sifreleme-Olcutu($Okunan, [int]$GecenSn, $Iz) {
    # disk-sifreleme-durumu answer: the whole disk is encrypted and the protection is on. Iz (Sifreleme-Bekle) = the "disk-sifrele"
    # answer (baslatma), the time of the full encryption (tamSn) and the result of "disk-korumasi-ac" (acma); it is recorded and
    # does not change the result.
    $birim = [string](Alan $Okunan 'birim')
    $koruma = [string](Alan $Okunan 'koruma')
    $sorun = Alan $Okunan 'hata'
    $gecti = (($birim -ceq 'FullyEncrypted') -and ($koruma -ceq 'On') -and ($sorun -is [string]) -and ($sorun -eq ''))
    $baslatma = Alan $Iz 'baslatma'
    $olculen = ('birim={0} koruma={1} yuzde={2} koruyucu={3} sureSn={4} tamSn={5} hata={6}' -f $birim, $koruma, (Alan $Okunan 'yuzde'), (Alan $Okunan 'koruyucu'), $GecenSn, (Alan $Iz 'tamSn'), $sorun)
    $olculen = $olculen + (' once={0} islem={1} sonra={2} islemHata={3} acma={4}' -f (Durum-Metni (Alan $baslatma 'once')), (Alan $baslatma 'islem'), (Durum-Metni (Alan $baslatma 'sonra')), (Alan $baslatma 'hata'), (Alan $Iz 'acma'))
    return @{ gecti = $gecti; olculen = $olculen }
}

function Disk-Kaydi-Olcutu($Satirlar) {
    # "disk-sifreleme" records of the product log (src/cekirdek/disk-sifreleme/izleyici.ts): at least one, every one "acik" with
    # the raw value 1. An unreadable record fails.
    $durumlar = New-Object System.Collections.Generic.List[string]
    foreach ($satir in @(@($Satirlar) | Where-Object { $null -ne $_ })) {
        $okunan = 'okunamadi'
        try {
            $a = Al (ConvertFrom-Json -InputObject ([string]$satir)) 'a'
            $okunan = ('{0}/{1}' -f [string](Al $a 'durum'), [string](Al $a 'ham'))
        } catch { }
        [void]$durumlar.Add($okunan)
    }
    $gecti = (($durumlar.Count -ge 1) -and (@($durumlar.ToArray() | Where-Object { $_ -cne 'acik/1' }).Count -eq 0))
    return @{ gecti = $gecti; olculen = ($durumlar.ToArray() -join ',') }
}

function Yedek-Bilgisi($Yedekler, [string]$Neden) {
    # The newest backup with this reason in a folder summary: { ad, bayt, sha, uygun (it can travel: 0 < size < IkiliSiniriBayt),
    # olculen }.
    $bulunan = @(Nedenli-Yedekler $Yedekler $Neden)
    $bilgi = @{ ad = ''; bayt = [long]0; sha = ''; uygun = $false; olculen = '' }
    if ($bulunan.Count -gt 0) {
        $yol, $bayt, $sha = ([string]$bulunan[-1]) -split '\|'
        $bilgi['ad'] = $yol
        $bilgi['bayt'] = [long]$bayt
        $bilgi['sha'] = $sha
        $bilgi['uygun'] = (([long]$bayt -gt 0) -and ([long]$bayt -lt $IkiliSiniriBayt))
    }
    $bilgi['olculen'] = ('{0}={1} bayt={2}' -f $Neden, $bulunan.Count, $bilgi['bayt'])
    return $bilgi
}

function Guvenlik-Yedegi-Olcutu([int]$Once, [int]$Sonra, $Satirlar) {
    # K-21: exactly one more "geri-yukleme" backup on the disk, and in the log its record comes before the restore starts
    # (Satirlar: the "yedek-alindi" records with that reason and the "geri-yukleme-basliyor" records, in log order).
    $sira = @(@($Satirlar) | Where-Object { $null -ne $_ } | ForEach-Object { if (([string]$_) -match '"o":"yedek-alindi"') { 'yedek' } else { 'yukleme' } })
    $siraMetni = ($sira -join ',')
    return @{ gecti = (($Sonra -eq ($Once + 1)) -and ($siraMetni -ceq 'yedek,yukleme')); olculen = ('once={0} sonra={1} sira={2}' -f $Once, $Sonra, $siraMetni) }
}

function Veri-Durumu([bool]$IkiOgrenci, [bool]$TekOgrenci, $EskiOzet, $YeniOzet, $SimdikiOzet) {
    # K-23: which data the program opened with after the cut restore. eski: both students and the files as right before the
    # restore; yeni: one student and the files of the backup; anything else is a mix. Returns { durum, olculen }.
    $eskiDosya = [bool](Ozet-Ayni $EskiOzet $SimdikiOzet)['gecti']
    $yeniDosya = [bool](Ozet-Ayni $YeniOzet $SimdikiOzet)['gecti']
    $durumu = 'karisik'
    if ($IkiOgrenci -and (-not $TekOgrenci) -and $eskiDosya -and (-not $yeniDosya)) { $durumu = 'eski' }
    if ($TekOgrenci -and (-not $IkiOgrenci) -and $yeniDosya -and (-not $eskiDosya)) { $durumu = 'yeni' }
    return @{ durum = $durumu; olculen = ('durum={0} ikiOgrenci={1} tekOgrenci={2} eskiDosyalar={3} yeniDosyalar={4}' -f $durumu, $IkiOgrenci, $TekOgrenci, $eskiDosya, $yeniDosya) }
}

function Artik-Klasor-Olcutu($VeriOzeti) {
    # K-23: the restore's work folder and its "set aside" folder are not left at the top of the data root (an empty summary fails).
    $ust = @(@(Alan $VeriOzeti 'ustDuzey') | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ })
    $artik = @($ust | Where-Object { @('geri-yukleme', 'kenara-alinan') -contains $_ })
    return @{ gecti = (($ust.Count -gt 0) -and ($artik.Count -eq 0)); olculen = ('ustDuzey={0} artik={1}' -f $ust.Count, ($artik -join ',')) }
}

function Program-Dosyalari-Olcutu($Once, $Sonra, [double]$OzetSn) {
    # K-23: the installed interface files before the cut and after the restart (diagnosis). On a difference: how many files
    # differ and, for the first 10, "name:<bytes before>-><bytes after>:sifir=<evet|hayir>" ("yok": not there on that side).
    # sifir=evet: the file after the cut has the sha256 of that many zero bytes. OzetSn: how long the first summary took.
    $ayni = Ozet-Ayni $Once $Sonra
    $metni = $ayni['olculen'] + [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, ' ozetSn={0:0.0}', $OzetSn)
    if ($ayni['gecti']) { return @{ gecti = $true; olculen = $metni } }
    $eskiler = @{}
    $yeniler = @{}
    foreach ($oge in @(Alan $Once 'ogeler')) { if ($null -ne $oge) { $p = ([string]$oge) -split '\|'; $eskiler[$p[0]] = $p } }
    foreach ($oge in @(Alan $Sonra 'ogeler')) { if ($null -ne $oge) { $p = ([string]$oge) -split '\|'; $yeniler[$p[0]] = $p } }
    $farklar = @(@($eskiler.Keys) + @($yeniler.Keys) | Sort-Object -Unique | Where-Object { ($eskiler[$_] -join '|') -cne ($yeniler[$_] -join '|') })
    $metni += (' farkli={0}' -f $farklar.Count)
    $algoritma = [System.Security.Cryptography.SHA256]::Create()
    try {
        foreach ($ad in @($farklar | Select-Object -First 10)) {
            $eskiBayt = 'yok'
            $yeniBayt = 'yok'
            $sifir = 'hayir'
            if ($eskiler.ContainsKey($ad)) { $eskiBayt = $eskiler[$ad][1] }
            if ($yeniler.ContainsKey($ad)) {
                $yeniBayt = $yeniler[$ad][1]
                if ([long]$yeniBayt -ge 0) {
                    $sifirOzeti = (($algoritma.ComputeHash((New-Object byte[] ([long]$yeniBayt))) | ForEach-Object { $_.ToString('x2') }) -join '')
                    if ($sifirOzeti -ceq $yeniler[$ad][2]) { $sifir = 'evet' }
                }
            }
            $metni += (' {0}:{1}->{2}:sifir={3}' -f $ad, $eskiBayt, $yeniBayt, $sifir)
        }
    } finally {
        $algoritma.Dispose()
    }
    return @{ gecti = $false; olculen = $metni }
}

function Guncelleme-Yolu([string]$Taban, [string]$Hedef) {
    # K-24: guncel when the target is the installed version, yeni when it is higher; a lower one throws.
    $t = [version]$Taban
    $h = [version]$Hedef
    if ($h -lt $t) { throw 'hedef-surum-eski' }
    if ($h -eq $t) { return 'guncel' }
    return 'yeni'
}

function Kurulum-Adimlari-Olcutu($Satirlar) {
    # K-24: the "guncelleme-kurulum" records (src/ana/guncelleme-akisi.ts): backup, stop, installer, each "tamam", in this order.
    $adimlari = @(@($Satirlar) | Where-Object { $null -ne $_ } | ForEach-Object {
        $a = $null
        try { $a = Al (ConvertFrom-Json -InputObject ([string]$_)) 'a' } catch { }
        ('{0}={1}' -f [string](Al $a 'adim'), [string](Al $a 'durum'))
    })
    $metni = ($adimlari -join ' ')
    return @{ gecti = ($metni -ceq 'yedek=tamam durdurma=tamam kurucu=tamam'); olculen = $metni }
}

# ---- Y8-10 card P2: pass conditions (pure; tested with fake input) ----

function Goc-Olcutu($Hazir, [int]$Uygulanan) {
    # An "arka-uc-hazir" record of an installed cluster (kurulum=mevcut) with exactly this many applied migrations.
    $kurulum = [string](Alan $Hazir 'kurulum')
    $sayi = Alan $Hazir 'uygulanan'
    return @{ gecti = (($kurulum -ceq 'mevcut') -and ($null -ne $sayi) -and ([int]$sayi -eq $Uygulanan)); olculen = ('kurulum={0} uygulanan={1}' -f $kurulum, $sayi) }
}

function Nedenli-Yedekler($Yedekler, [string]$Neden) {
    # The "name|bytes|sha256" entries of a folder summary whose file name is a backup name with this reason, oldest first
    # (the time stamp is in the name).
    $kalip = '^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-' + [regex]::Escape($Neden) + '\.ilkyedek$'
    return @(@(Alan $Yedekler 'ogeler') | Where-Object { ($null -ne $_) -and ((((([string]$_) -split '\|')[0] -split '[\\/]')[-1]) -cmatch $kalip) } | Sort-Object)
}

function Kimlik-Farki-Olcutu([string]$Ilk, [string]$Ikinci) {
    # Two installation identities: both are there and they differ.
    $kalip = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    $ilkVar = ($Ilk -match $kalip)
    $ikinciVar = ($Ikinci -match $kalip)
    $farkli = ($Ilk -ne $Ikinci)
    return @{ gecti = ($ilkVar -and $ikinciVar -and $farkli); olculen = ('ilk={0} ikinci={1} farkli={2}' -f $ilkVar, $ikinciVar, $farkli) }
}

# ---- Y8-6 card P2: pass conditions (pure; tested with fake input) ----

function Alan($Nesne, [string]$Ad) {
    # A field of a dictionary (Klasor-Ozeti) or of an object (guest answer, ConvertFrom-Json); $null when missing.
    if ($null -eq $Nesne) { return $null }
    if ($Nesne -is [System.Collections.IDictionary]) {
        if ($Nesne.Contains($Ad)) { return $Nesne[$Ad] }
        return $null
    }
    return (Al $Nesne $Ad)
}

function Sonuc-Tamam($Sonuc, [int]$Kod) {
    # An installer / uninstaller result with the expected exit code and an empty error field (the field must be there).
    $k = Alan $Sonuc 'kod'
    $h = Alan $Sonuc 'hata'
    return (($null -ne $k) -and ([int]$k -eq $Kod) -and ($h -is [string]) -and ($h -eq ''))
}

function Ozet-Ayni($Once, $Sonra) {
    # Two folder summaries: both exist, the same number of files (more than 0) and the same 64-hex digest of every file.
    $d1 = [int](Alan $Once 'dosyaSayisi')
    $d2 = [int](Alan $Sonra 'dosyaSayisi')
    $o1 = [string](Alan $Once 'ozet')
    $o2 = [string](Alan $Sonra 'ozet')
    $ayni = (($o1 -match '^[0-9a-f]{64}$') -and ($o1 -ceq $o2))
    $gecti = (($true -eq (Alan $Once 'var')) -and ($true -eq (Alan $Sonra 'var')) -and ($d1 -gt 0) -and ($d1 -eq $d2) -and $ayni)
    return @{ gecti = $gecti; olculen = ('dosya={0}/{1} ozetAyni={2}' -f $d1, $d2, $ayni) }
}

function Ust-Duzey-Olcutu($Once, $Sonra) {
    # K-15 with the program open (user decision 2026-12-18): the data root's top-level entry names (ustDuzey) are the same set
    # before and after the refused uninstall; the open program hands files over inside them. An empty earlier set fails.
    $onceler = @(@(Alan $Once 'ustDuzey') | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ } | Sort-Object -Unique)
    $sonralar = @(@(Alan $Sonra 'ustDuzey') | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ } | Sort-Object -Unique)
    $eksilen = @($onceler | Where-Object { $sonralar -notcontains $_ })
    $eklenen = @($sonralar | Where-Object { $onceler -notcontains $_ })
    return @{
        gecti   = (($onceler.Count -gt 0) -and ($eksilen.Count -eq 0) -and ($eklenen.Count -eq 0))
        olculen = ('once={0} sonra={1} eksilen={2} eklenen={3}' -f $onceler.Count, $sonralar.Count, ($eksilen -join ','), ($eklenen -join ','))
    }
}

function Kapsar-Olcutu($Once, $Sonra, [bool]$YalnizAd) {
    # Every file of the earlier summary is in the later one (YalnizAd: by name; otherwise name, size and sha256 too). Both lists
    # must be complete (dosyaSayisi equals the number of entries) and the earlier one not empty.
    $onceler = @()
    $sonralar = @()
    $a = Alan $Once 'ogeler'
    if ($null -ne $a) { $onceler = @($a | ForEach-Object { [string]$_ }) }
    $b = Alan $Sonra 'ogeler'
    if ($null -ne $b) { $sonralar = @($b | ForEach-Object { [string]$_ }) }
    if ($YalnizAd) {
        $onceler = @($onceler | ForEach-Object { ($_ -split '\|')[0] })
        $sonralar = @($sonralar | ForEach-Object { ($_ -split '\|')[0] })
    }
    $kume = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::Ordinal)
    foreach ($s in $sonralar) { [void]$kume.Add($s) }
    # eksilen: relative names of the earlier entries missing later (one missing name fails the criterion).
    $eksilen = @($onceler | Where-Object { -not $kume.Contains($_) } | ForEach-Object { ($_ -split '\|')[0] })
    $eksik = $eksilen.Count
    $tam = (([int](Alan $Once 'dosyaSayisi') -eq $onceler.Count) -and ([int](Alan $Sonra 'dosyaSayisi') -eq $sonralar.Count))
    return @{ gecti = (($onceler.Count -gt 0) -and $tam -and ($eksik -eq 0)); olculen = ('once={0} sonra={1} eksik={2}' -f $onceler.Count, $sonralar.Count, $eksik); eksilen = $eksilen }
}

function Yedek-Korundu-Olcutu($Once, $Sonra) {
    # K-17 backups: on the computer only the last backup of each day is kept (saklama.ts silinecekler), so a second closing
    # backup on the same day deletes the first. Both lists complete and not empty; every earlier entry is still there (name,
    # size, sha256), or every missing one was replaced: each missing and new file name matches the backup name pattern
    # (saklama.ts AD) and the newest new time stamp is strictly later than each missing one. A changed file under the same
    # name fails (its name is not newer than itself).
    $onceler = @()
    $sonralar = @()
    $a = Alan $Once 'ogeler'
    if ($null -ne $a) { $onceler = @($a | ForEach-Object { [string]$_ }) }
    $b = Alan $Sonra 'ogeler'
    if ($null -ne $b) { $sonralar = @($b | ForEach-Object { [string]$_ }) }
    $onceKume = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::Ordinal)
    foreach ($s in $onceler) { [void]$onceKume.Add($s) }
    $sonraKume = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::Ordinal)
    foreach ($s in $sonralar) { [void]$sonraKume.Add($s) }
    $eksilenler = @($onceler | Where-Object { -not $sonraKume.Contains($_) })
    $yeniler = @($sonralar | Where-Object { -not $onceKume.Contains($_) })
    # Time stamp of a backup name (yyyyMMddHHmmss), -1 when the file name (last part of the path) is not a backup name.
    $damgalar = @{}
    foreach ($oge in @($eksilenler + $yeniler)) {
        $ad = @((($oge -split '\|')[0]) -split '[\\/]')[-1]
        $damgalar[$oge] = [long]-1
        if ($ad -cmatch '^ILKADIM-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})-([a-z-]{1,20})\.ilkyedek$') {
            $damgalar[$oge] = [long]($Matches[1] + $Matches[2] + $Matches[3] + $Matches[4] + $Matches[5] + $Matches[6])
        }
    }
    $yerineGecti = $false
    if (($eksilenler.Count -gt 0) -and ($yeniler.Count -gt 0)) {
        $kalipta = (@($damgalar.Values | Where-Object { $_ -lt 0 }).Count -eq 0)
        $enYeni = (@($yeniler | ForEach-Object { $damgalar[$_] }) | Measure-Object -Maximum).Maximum
        $enEski = (@($eksilenler | ForEach-Object { $damgalar[$_] }) | Measure-Object -Maximum).Maximum
        $yerineGecti = ($kalipta -and ($enYeni -gt $enEski))
    }
    $tam = (([int](Alan $Once 'dosyaSayisi') -eq $onceler.Count) -and ([int](Alan $Sonra 'dosyaSayisi') -eq $sonralar.Count))
    $gecti = ($tam -and ($onceler.Count -gt 0) -and ($sonralar.Count -gt 0) -and (($eksilenler.Count -eq 0) -or $yerineGecti))
    $eksilen = @($eksilenler | ForEach-Object { ($_ -split '\|')[0] })
    return @{
        gecti   = $gecti
        olculen = ('once={0} sonra={1} eksik={2} yeni={3} yerineGecti={4}' -f $onceler.Count, $sonralar.Count, $eksilenler.Count, $yeniler.Count, $yerineGecti)
        eksilen = $eksilen
    }
}

function Kaldirma-Olcutu($Sonuc, $Izler, [int]$Kod, [bool]$Sessiz) {
    # Uninstall: the exit code, no error; message boxes only when not silent; install folder, Start menu shortcut and update
    # cache gone (each field must be there and false).
    $ileti = Alan $Sonuc 'iletiSayisi'
    $iletiUygun = (($null -ne $ileti) -and (($Sessiz -and ([int]$ileti -eq 0)) -or ((-not $Sessiz) -and ([int]$ileti -ge 1))))
    $klasor = Alan $Izler 'kurulumKlasoru'
    $kisayol = Alan $Izler 'baslatKisayolu'
    $onbellek = Alan $Izler 'onbellek'
    $yok = (($klasor -is [bool]) -and (-not $klasor) -and ($kisayol -is [bool]) -and (-not $kisayol) -and ($onbellek -is [bool]) -and (-not $onbellek))
    return @{
        gecti   = ((Sonuc-Tamam $Sonuc $Kod) -and $iletiUygun -and $yok)
        olculen = ('kod={0} ileti={1} kurulumKlasoru={2} kisayol={3} onbellek={4} hata={5}' -f (Alan $Sonuc 'kod'), $ileti, $klasor, $kisayol, $onbellek, (Alan $Sonuc 'hata'))
    }
}

function Veri-Silme-Olcutu($VeriOzeti, $YedekOnce, $YedekSonra, $NisanOnce, $NisanSonra) {
    # K-16 "Verileri de sil": only "yedekler" is left at the top of the data root, its files are byte for byte the same and at
    # least one is a backup (.ilkyedek); the marker file the junctions pointed at is unchanged.
    $ust = @()
    $u = Alan $VeriOzeti 'ustDuzey'
    if ($null -ne $u) { $ust = @($u | ForEach-Object { [string]$_ }) }
    $yedek = Ozet-Ayni $YedekOnce $YedekSonra
    $ilkyedek = 0
    $o = Alan $YedekSonra 'ogeler'
    if ($null -ne $o) { $ilkyedek = @($o | Where-Object { ([string]$_) -match '\.ilkyedek\|' }).Count }
    $nisan = Ozet-Ayni $NisanOnce $NisanSonra
    $yalnizYedek = (($ust.Count -eq 1) -and ($ust[0] -ceq 'yedekler'))
    return @{
        gecti   = ($yalnizYedek -and $yedek['gecti'] -and ($ilkyedek -ge 1) -and $nisan['gecti'])
        olculen = ('ustDuzey={0} yedekler=({1}) ilkyedek={2} nisan=({3})' -f ($ust -join ','), $yedek['olculen'], $ilkyedek, $nisan['olculen'])
    }
}

function Guncelleme-Olcutu($Sonuc, [string]$AcilisSurumu, [string]$Beklenen) {
    # K-17: the update installer ended with 0, no error, no message box; the last opening reports the next version.
    $ileti = Alan $Sonuc 'iletiSayisi'
    $gecti = ((Sonuc-Tamam $Sonuc 0) -and ($null -ne $ileti) -and ([int]$ileti -eq 0) -and ($Beklenen -ne '') -and ($AcilisSurumu -ceq $Beklenen))
    return @{ gecti = $gecti; olculen = ('kod={0} ileti={1} surum={2}' -f (Alan $Sonuc 'kod'), $ileti, $AcilisSurumu) }
}

function Lisans-Olcutu($Sonuc, $Izler, [bool]$Acildi) {
    # K-14: the interactive install ended with 0 and no error, the install folder exists, the third-party license note is
    # larger than 100 KB and the program did not open by itself.
    $not = [long](Alan $Izler 'lisansNotuBayt')
    $gecti = ((Sonuc-Tamam $Sonuc 0) -and ($true -eq (Alan $Izler 'kurulumKlasoru')) -and ($not -gt 102400) -and (-not $Acildi))
    return @{ gecti = $gecti; olculen = ('kod={0} programAcildi={1} lisansNotuBayt={2}' -f (Alan $Sonuc 'kod'), $Acildi, $not) }
}

# ---- Y8-6 card P2: scenarios ----

function Senaryo-K14 {
    # K-14: interactive install. The installer opens WITHOUT /S, the driver reads the license page text by its id (1000) and
    # presses the accept button (1). Pass: the page carries the first line of lisans.txt and the KVKK sentence (driver step),
    # exit code 0, the program did not open by itself, the third-party license note is in the install folder and > 100 KB, no
    # UAC prompt.
    Vm-Baslat
    Hazirla
    $sonucYolu = Kurulum-Baslat 'kur-etkilesimli'
    Surucu-Olc 'lisans-sayfasi' (Surucu-Kos 'lisans' 'lisans.json' 600 -SurecAdi $KurucuSurecAdi)
    $kurulum = Kurulum-Sonucu $sonucYolu
    $acildi = Program-Acildi 20
    $izler = Kurulum-Izleri
    $lisans = Lisans-Olcutu $kurulum $izler $acildi
    Olc 'lisans-kurulumu' $lisans['olculen'] $lisans['gecti'] 'kod=0 programAcildi=False lisansNotuBayt > 102400'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K15 {
    # K-15: ordinary uninstall. With the program OPEN the uninstaller refuses (template question, M2-1): exit code 2, the install
    # folder summary unchanged, the data root's top-level entries the same set (user decision 2026-12-18: the open program
    # hands files over, so only the top level is compared). With the program closed: cache filled, uninstaller, template question, M2-2 No, M2-4:
    # exit code 0, install folder, Start menu shortcut and cache gone, data root byte for byte the same, M2-4 names the data
    # root. Silent install again: the same password opens the lock, the record is there, no recovery.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    $kurulumOnce = Klasor-Ozeti $KurulumKlasoru
    $veriOnce = Klasor-Ozeti $VeriKoku
    $sonucYolu = Kurulum-Baslat 'kaldir'
    Surucu-Olc 'acikken-kaldirma' (Surucu-Kos 'kaldir-acik' 'kaldir-acik.json' 300 -SurecAdi $KaldiriciSurecAdi)
    $acikken = Kurulum-Sonucu $sonucYolu
    Olc 'acikken-cikis-kodu' (Alan $acikken 'kod') (Sonuc-Tamam $acikken 2) '2'
    $kurulumSonra = Klasor-Ozeti $KurulumKlasoru
    $klasor = Ozet-Ayni $kurulumOnce $kurulumSonra
    Olc 'acikken-kurulum-klasoru-ayni' $klasor['olculen'] $klasor['gecti'] 'ozet ayni'
    $veriSonra = Klasor-Ozeti $VeriKoku
    $ust = Ust-Duzey-Olcutu $veriOnce $veriSonra
    Olc 'acikken-veri-ust-duzey-ayni' $ust['olculen'] $ust['gecti'] 'ustDuzey ayni'
    Kapat-Ve-Bekle
    $veriOnce = Klasor-Ozeti $VeriKoku
    $izler = Kurulum-Izleri
    $onbellek = [long](Al $izler 'onbellekBayt')
    Olc 'onbellek-dolu' $onbellek ($onbellek -gt 0) '> 0'
    $sonucYolu = Kurulum-Baslat 'kaldir'
    Surucu-Olc 'kaldirma-veri-kalsin' (Surucu-Kos 'kaldir-veri-kalsin' 'kaldir-veri-kalsin.json' 300 -SurecAdi $KaldiriciSurecAdi)
    $kaldirma = Kurulum-Sonucu $sonucYolu
    $izler = Kurulum-Izleri
    $k = Kaldirma-Olcutu $kaldirma $izler 0 $false
    Olc 'kaldirma' $k['olculen'] $k['gecti'] 'kod=0, kurulum klasoru, kisayol ve onbellek yok'
    $veriSonra = Klasor-Ozeti $VeriKoku
    $ayni = Ozet-Ayni $veriOnce $veriSonra
    Olc 'veri-koku-ayni' $ayni['olculen'] $ayni['gecti'] 'ozet ayni'
    $iletiler = @(Surucu-Iletileri 'kaldir-veri-kalsin')
    $sonIleti = ''
    if ($iletiler.Count -gt 0) { $sonIleti = $iletiler[-1] }
    Olc 'son-ileti-veri-koku' $sonIleti ($sonIleti.Contains($VeriKoku)) $VeriKoku
    $yeniden = Kur ''
    Olc 'yeniden-kurulum-kodu' $yeniden['kod'] ($yeniden['kod'] -eq 0) '0'
    $kilit = Kilit-Ac 'yeniden'
    Surucu-Olc 'yeniden-kilit' $kilit
    Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    $kurtarma = Kurtarmasiz-Oku 2
    Olc 'kurtarmasiz-acildi' $kurtarma['olculen'] $kurtarma['gecti'] 'kurtarma=0 kurulum=mevcut'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K16 {
    # K-16: "delete the data too". After one record the program is closed (the closing backup is taken), a marker file goes to
    # the other folder and two junctions to it into the data root (top level, and two levels inside "dosyalar"). Extra round
    # first: Yes then No leaves the data root byte for byte the same and ends with M2-4 (driver step). Reinstall, then Yes,
    # Yes, M2-5: only "yedekler" is left at the top, unchanged, with a backup; the marker unchanged; install folder and cache
    # gone; exit code 0.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Kapat-Ve-Bekle
    $b = Misafir 'baglanti-kur'
    $baglantilar = @(@(Al $b 'baglantilar') | Where-Object { $null -ne $_ })
    Olc 'baglanti-kuruldu' ('baglanti={0} hata={1}' -f $baglantilar.Count, [string](Al $b 'hata')) (($baglantilar.Count -eq 2) -and ([string](Al $b 'hata') -eq '')) 'baglanti=2'
    $yedekOnce = Klasor-Ozeti $YedeklerDizini
    $nisanOnce = Klasor-Ozeti $NisanDizini
    $veriOnce = Klasor-Ozeti $VeriKoku
    $sonucYolu = Kurulum-Baslat 'kaldir'
    Surucu-Olc 'kaldirma-vazgec' (Surucu-Kos 'kaldir-vazgec' 'kaldir-vazgec.json' 300 -SurecAdi $KaldiriciSurecAdi)
    $vazgec = Kurulum-Sonucu $sonucYolu
    Olc 'vazgec-cikis-kodu' (Alan $vazgec 'kod') (Sonuc-Tamam $vazgec 0) '0'
    $veriSonra = Klasor-Ozeti $VeriKoku
    $ayni = Ozet-Ayni $veriOnce $veriSonra
    Olc 'vazgec-veri-koku-ayni' $ayni['olculen'] $ayni['gecti'] 'ozet ayni'
    $yeniden = Kur ''
    Olc 'yeniden-kurulum-kodu' $yeniden['kod'] ($yeniden['kod'] -eq 0) '0'
    $sonucYolu = Kurulum-Baslat 'kaldir'
    Surucu-Olc 'kaldirma-veri-sil' (Surucu-Kos 'kaldir-veri-sil' 'kaldir-veri-sil.json' 300 -SurecAdi $KaldiriciSurecAdi)
    $silme = Kurulum-Sonucu $sonucYolu
    $izler = Kurulum-Izleri
    $k = Kaldirma-Olcutu $silme $izler 0 $false
    Olc 'kaldirma' $k['olculen'] $k['gecti'] 'kod=0, kurulum klasoru, kisayol ve onbellek yok'
    $veriSonra = Klasor-Ozeti $VeriKoku
    $yedekSonra = Klasor-Ozeti $YedeklerDizini
    $nisanSonra = Klasor-Ozeti $NisanDizini
    $v = Veri-Silme-Olcutu $veriSonra $yedekOnce $yedekSonra $nisanOnce $nisanSonra
    Olc 'veri-silindi-yedek-ve-nisan-kaldi' $v['olculen'] $v['gecti'] 'ustDuzey=yedekler, yedekler ve nisan ayni, ilkyedek >= 1'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K17 {
    # K-17: update and silent uninstall. <version> silent install, first opening, one record and one uploaded file, close;
    # summaries of "dosyalar" and "yedekler"; the <next> installer with the updater's flags (guest command guncelle): no
    # message box, exit code 0, the program opens by itself, the lock opens, the last "acilis" record reports <next>, the record
    # is there, no recovery, the cache is still there; after closing, "dosyalar" still holds every earlier file and "yedekler"
    # holds backups, each missing earlier backup replaced by a newer one (the computer keeps each day's last backup:
    # saklama.ts silinecekler; Yedek-Korundu-Olcutu).
    # Silent uninstall (/S): no message box, exit code 0, install folder, shortcut and cache gone, data root unchanged.
    Vm-Baslat
    Hazirla
    Sonraki-Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    $yedekOnce = Klasor-Ozeti $YedeklerDizini
    $sonucYolu = Kurulum-Baslat 'guncelle'
    $guncelleme = Kurulum-Sonucu $sonucYolu
    $acildi = Program-Acildi 180
    Olc 'kendiliginden-acildi' $acildi $acildi 'IlkAdim sureci'
    Surucu-Olc 'guncel-kilit' (Surucu-Kos 'guncel-kilit' 'kilit-panel.json' 300)
    $surum = Son-Acilis-Surumu
    $g = Guncelleme-Olcutu $guncelleme $surum $SonrakiSurum
    Olc 'guncelleme' $g['olculen'] $g['gecti'] ('kod=0 ileti=0 surum=' + $SonrakiSurum)
    Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    $kurtarma = Kurtarmasiz-Oku 2
    Olc 'kurtarmasiz-acildi' $kurtarma['olculen'] $kurtarma['gecti'] 'kurtarma=0 kurulum=mevcut'
    $izler = Kurulum-Izleri
    Olc 'onbellek-duruyor' (Al $izler 'onbellek') ($true -eq (Al $izler 'onbellek')) 'var'
    Kapat-Ve-Bekle
    $dosyaSonra = Klasor-Ozeti $DosyalarDizini
    $dosya = Kapsar-Olcutu $dosyaOnce $dosyaSonra $false
    Olc 'dosyalar-korundu' $dosya['olculen'] $dosya['gecti'] 'eksik=0'
    $yedekSonra = Klasor-Ozeti $YedeklerDizini
    $yedek = Yedek-Korundu-Olcutu $yedekOnce $yedekSonra
    Olc 'yedekler-korundu' $yedek['olculen'] $yedek['gecti'] 'eksik=0 ya da eksilen her yedekten yeni yedek var'
    $veriOnce = Klasor-Ozeti $VeriKoku
    $sonucYolu = Kurulum-Baslat 'kaldir-sessiz'
    $kaldirma = Kurulum-Sonucu $sonucYolu
    $izler = Kurulum-Izleri
    $k = Kaldirma-Olcutu $kaldirma $izler 0 $true
    Olc 'sessiz-kaldirma' $k['olculen'] $k['gecti'] 'kod=0 ileti=0, kurulum klasoru, kisayol ve onbellek yok'
    $veriSonra = Klasor-Ozeti $VeriKoku
    $ayni = Ozet-Ayni $veriOnce $veriSonra
    Olc 'veri-koku-ayni' $ayni['olculen'] $ayni['gecti'] 'ozet ayni'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

# ---- Y8-10 card P2: scenarios ----

function Senaryo-K18 {
    # K-18: an update that brings migrations. First opening, one record and one uploaded file, close; the "goclu" installer
    # (three more migrations, patch +3: two versions are skipped) with the updater's flags. The program opens by itself with
    # that version; the backup before the migrations was taken (log and disk); the second "arka-uc-hazir" record reports
    # three applied migrations; the record is there; "dosyalar" is byte for byte the same. The next opening applies none.
    Vm-Baslat
    Hazirla
    $beklenenSurum = Deneme-Hazirla 'goclu'
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    $yedekOnce = Klasor-Ozeti $YedeklerDizini
    $sonucYolu = Kurulum-Baslat 'guncelle'
    $guncelleme = Kurulum-Sonucu $sonucYolu
    $acildi = Program-Acildi 180
    Olc 'kendiliginden-acildi' $acildi $acildi 'IlkAdim sureci'
    Surucu-Olc 'guncel-kilit' (Surucu-Kos 'guncel-kilit' 'kilit-panel.json' 300)
    $surum = Son-Acilis-Surumu
    $g = Guncelleme-Olcutu $guncelleme $surum $beklenenSurum
    Olc 'guncelleme' $g['olculen'] $g['gecti'] ('kod=0 ileti=0 surum=' + $beklenenSurum)
    $goc = Goc-Olcutu (Acilis-Kaydi 2) 3
    Olc 'goc-uygulandi' $goc['olculen'] $goc['gecti'] 'kurulum=mevcut uygulanan=3'
    Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    Kapat-Ve-Bekle
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'
    $yedekSonra = Klasor-Ozeti $YedeklerDizini
    $durumlar = @(Goc-Yedegi-Durumlari)
    $gocYedekleri = @(Nedenli-Yedekler $yedekSonra 'goc')
    Olc 'goc-yedegi' ('gunluk={0} dosya={1}' -f ($durumlar -join ','), $gocYedekleri.Count) (($durumlar.Count -eq 1) -and ($durumlar[0] -ceq 'alindi') -and ($gocYedekleri.Count -eq 1)) 'gunluk=alindi dosya=1'
    $yedek = Yedek-Korundu-Olcutu $yedekOnce $yedekSonra
    Olc 'yedekler-korundu' $yedek['olculen'] $yedek['gecti'] 'eksik=0 ya da eksilen her yedekten yeni yedek var'
    Surucu-Olc 'yeniden-kilit' (Kilit-Ac 'yeniden')
    $goc = Goc-Olcutu (Acilis-Kaydi 3) 0
    Olc 'goc-kalmadi' $goc['olculen'] $goc['gecti'] 'kurulum=mevcut uygulanan=0'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K19 {
    # K-19: a broken update and the way back (docs/runbooks/yedek-ve-geri-yukleme.md). The "bozuk" installer's second
    # migration fails: the error screen opens, again after closing and opening, and saves the diagnostics file. The base
    # installer goes over it; the data is now newer than the program, so the same screen opens. "Yedekten geri yukle", the
    # backup taken before the migrations, then the lock with the same password: record and files as before the update.
    # The installer was started by hand, so the list has no "Guncellemeden once alindi" backup (only the in-program update
    # takes one): donus-yedegi records that count and requires exactly one backup taken before the migrations.
    Vm-Baslat
    Hazirla
    $bozukSurum = Deneme-Hazirla 'bozuk'
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    $sonucYolu = Kurulum-Baslat 'guncelle'
    $guncelleme = Kurulum-Sonucu $sonucYolu
    $acildi = Program-Acildi 180
    Olc 'kendiliginden-acildi' $acildi $acildi 'IlkAdim sureci'
    Surucu-Olc 'hata-ekrani' (Surucu-Kos 'hata-ekrani' 'hata-ekrani.json' 480)
    $surum = Son-Acilis-Surumu
    $g = Guncelleme-Olcutu $guncelleme $surum $bozukSurum
    Olc 'guncelleme' $g['olculen'] $g['gecti'] ('kod=0 ileti=0 surum=' + $bozukSurum)
    Kapat-Ve-Bekle
    Uygulama-Ac 'hata-yeniden'
    Surucu-Olc 'hata-ekrani-yeniden' (Surucu-Kos 'hata-ekrani-yeniden' 'hata-ekrani.json' 480)
    Surucu-Olc 'hata-tanilama' (Surucu-Kos 'hata-tanilama' 'hata-tanilama.json' 300)
    $tanilamaBayt = Ikili-Indir $TanilamaDosyasi 'tanilama.txt'
    $tanilamaMetni = ''
    if ($null -ne $tanilamaBayt) { $tanilamaMetni = [System.Text.Encoding]::UTF8.GetString($tanilamaBayt) }
    $tanilama = Tanilama-Denetle $tanilamaMetni (Tanilama-Arananlari)
    Olc 'tanilama-dosyasi' ('ilkSatir={0} {1}' -f $tanilama['ilkSatir'], $tanilama['olculen']) ($tanilama['ilkSatir'] -and (@($tanilama['bulunan']).Count -eq 0)) 'ilkSatir=True; bilgisayar, kullanici, okul, ogrenci: yok'
    Kapat-Ve-Bekle
    $taban = Kur ''
    Olc 'taban-kurulum-kodu' $taban['kod'] ($taban['kod'] -eq 0) '0'
    Uygulama-Ac 'taban'
    Surucu-Olc 'hata-ekrani-taban' (Surucu-Kos 'hata-ekrani-taban' 'hata-ekrani.json' 480)
    $tabanSurumu = Paket-Surumu $PaketJson
    $surum = Son-Acilis-Surumu
    Olc 'taban-surumu' $surum ($surum -ceq $tabanSurumu) $tabanSurumu
    $durumlar = @(Goc-Yedegi-Durumlari)
    $yedekler = Klasor-Ozeti $YedeklerDizini
    $gocYedekleri = @(Nedenli-Yedekler $yedekler 'goc')
    $guncellemeYedekleri = @(Nedenli-Yedekler $yedekler 'guncelleme')
    $alinan = @($durumlar | Where-Object { $_ -ceq 'alindi' }).Count
    Olc 'donus-yedegi' ('gunluk={0} goc={1} guncelleme={2}' -f ($durumlar -join ','), $gocYedekleri.Count, $guncellemeYedekleri.Count) (($alinan -eq 1) -and ($gocYedekleri.Count -eq 1)) 'gunlukte bir alindi, goc=1'
    Surucu-Olc 'geri-yukle' (Surucu-Kos 'geri-yukle' 'geri-yukle.json' 900)
    Surucu-Olc 'geri-yukleme-kilit' (Surucu-Kos 'geri-yukleme-kilit' 'kilit-panel.json' 300)
    $goc = Goc-Olcutu (Acilis-Kaydi 2) 0
    Olc 'goc-kalmadi' $goc['olculen'] $goc['gecti'] 'kurulum=mevcut uygulanan=0'
    Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    Kapat-Ve-Bekle
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K20 {
    # K-20: the backup opens on another computer. First machine: one record and one uploaded file, a backup folder is chosen,
    # "Simdi yedekle"; the copy in the folder comes to the host before the program closes (the closing backup may replace it).
    # Back to "temiz": the second machine never saw the program. The file goes to it, the program is installed, first opening
    # "Elimde yedek var", "Baska dosya sec": the password screen comes without a separate "Devam" (the step file has none);
    # the first machine's password, "Kur", the lock; the backup folder is asked for again; the same record and files, another
    # installation identity.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Surucu-Olc 'yedek-al' (Surucu-Kos 'yedek-al' 'yedek-al.json' 600)
    $elleAlinan = @(Nedenli-Yedekler (Klasor-Ozeti $MisafirYedek) 'elle')
    $yedekAdi = ''
    $yedekBayt = [long]0
    $yedekSha = ''
    if ($elleAlinan.Count -gt 0) { $yedekAdi, $yedekBayt, $yedekSha = ([string]$elleAlinan[-1]) -split '\|' }
    $boyutUygun = (([long]$yedekBayt -gt 0) -and ([long]$yedekBayt -lt $IkiliSiniriBayt))
    Olc 'yedek-boyutu' ('elle={0} bayt={1}' -f $elleAlinan.Count, $yedekBayt) $boyutUygun ('0 < bayt < ' + $IkiliSiniriBayt)
    if (-not $boyutUygun) { return }
    [void](Ikili-Indir ($MisafirYedek + '\' + $yedekAdi) 'elimdeki.ilkyedek')
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    $kimlikOnce = Kurulum-Kimligi
    Dosya-Indir $Gunluk 'ilk-makine-ilkadim.log'
    Temize-Don
    Vm-Baslat
    Hazirla
    Copy-VMFile -Name $script:VmAdi -SourcePath (Join-Path $SonucDizini ($script:SenaryoAdi + '-elimdeki.ilkyedek')) -DestinationPath $ElimdekiYedek -FileSource Host -CreateFullPath -Force
    $konulan = @((Klasor-Ozeti $MisafirYedek)['ogeler'])
    $ayniMi = (($konulan.Count -eq 1) -and ($yedekSha -match '^[0-9a-f]{64}$') -and ($konulan[0] -ceq ('elimdeki.ilkyedek|{0}|{1}' -f $yedekBayt, $yedekSha)))
    Olc 'yedek-ozeti-ayni' ('dosya={0} ayni={1}' -f $konulan.Count, $ayniMi) $ayniMi 'dosya=1 ayni=True'
    $ikinci = Kur ''
    Olc 'ikinci-kurulum-kodu' $ikinci['kod'] ($ikinci['kod'] -eq 0) '0'
    Uygulama-Ac 'ikinci-makine'
    Surucu-Olc 'parola-ekrani-devamsiz' (Surucu-Kos 'elimde-yedek' 'elimde-yedek.json' 900)
    Surucu-Olc 'yedekten-kur' (Surucu-Kos 'elimde-yedek-kur' 'elimde-yedek-kur.json' 900)
    Surucu-Olc 'yedek-klasoru-soruldu' (Surucu-Kos 'elimde-yedek-kilit' 'elimde-yedek-kilit.json' 300)
    Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    $kimlik = Kimlik-Farki-Olcutu $kimlikOnce (Kurulum-Kimligi)
    Olc 'kurulum-kimligi-farkli' $kimlik['olculen'] $kimlik['gecti'] 'ilk=True ikinci=True farkli=True'
    Kapat-Ve-Bekle
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

# ---- Y8-10 card P3: scenarios ----

function Senaryo-K21 {
    # K-21: the emergency chain, both ways (docs/runbooks/acil-durum-provasi.md). School: data, backup folder, "Simdi yedekle";
    # the backup comes to the host, the machine is shut down and kept in the temporary checkpoint. Home ("temiz"): installed
    # with "Elimde yedek var" and the school's password, the backup folder is chosen, one more student, "Yedek al ve bu kopyayi
    # kapat"; that backup comes to the host; the program opened again shows only the closed copy screen and never starts its
    # backend. School again: the home backup is put in the backup folder and restored from Ayarlar (no password question: the
    # home copy took over the school's backup key); a safety backup is taken before the restore, both students are there, the
    # files are the school's. Senaryo-Kos deletes the temporary checkpoint in its finally block.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Surucu-Olc 'yedek-al' (Surucu-Kos 'yedek-al' 'yedek-al.json' 600)
    $okulYedegi = Yedek-Bilgisi (Klasor-Ozeti $MisafirYedek) 'elle'
    Olc 'okul-yedegi' $okulYedegi['olculen'] $okulYedegi['uygun'] ('0 < bayt < ' + $IkiliSiniriBayt)
    if (-not $okulYedegi['uygun']) { return }
    [void](Ikili-Indir ($MisafirYedek + '\' + $okulYedegi['ad']) 'okul.ilkyedek')
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    Dosya-Indir $Gunluk 'okul-once-ilkadim.log'
    Gecici-Nokta-Al
    Sure-Denetle
    Noktaya-Don $KontrolNoktasi

    # Home.
    Vm-Baslat
    Hazirla
    $konan = Yedek-Koy 'okul.ilkyedek' $ElimdekiYedek $okulYedegi
    Olc 'okul-yedegi-evde-ayni' $konan['olculen'] $konan['gecti'] 'ayni=True'
    $evKurulumu = Kur ''
    Olc 'ev-kurulum-kodu' $evKurulumu['kod'] ($evKurulumu['kod'] -eq 0) '0'
    Uygulama-Ac 'ev'
    Surucu-Olc 'ev-elimde-yedek' (Surucu-Kos 'elimde-yedek' 'elimde-yedek.json' 900)
    Surucu-Olc 'ev-yedekten-kur' (Surucu-Kos 'elimde-yedek-kur' 'elimde-yedek-kur.json' 900)
    Surucu-Olc 'ev-kilit-ve-klasor' (Surucu-Kos 'ev-kilit-klasor' 'ev-kilit-klasor.json' 480)
    Surucu-Olc 'ev-okul-verisi' (Surucu-Kos 'ev-okul-verisi' 'ogrenci-denetim.json' 300)
    Surucu-Olc 'ev-ikinci-ogrenci' (Surucu-Kos 'ikinci-ogrenci-kur' 'ikinci-ogrenci-kur.json' 600)
    Surucu-Olc 'ev-kopya-kapat' (Surucu-Kos 'kopya-kapat' 'kopya-kapat.json' 600)
    $evYedegi = Yedek-Bilgisi (Klasor-Ozeti $MisafirYedek) 'kopya-kapat'
    Olc 'ev-yedegi' $evYedegi['olculen'] $evYedegi['uygun'] ('0 < bayt < ' + $IkiliSiniriBayt)
    if (-not $evYedegi['uygun']) { return }
    [void](Ikili-Indir ($MisafirYedek + '\' + $evYedegi['ad']) 'ev.ilkyedek')
    Kapat-Ve-Bekle
    $kapaliOnce = Gunluk-Sayisi 'kopya-kapali'
    $baslamaOnce = Gunluk-Sayisi 'arka-uc-basliyor'
    Uygulama-Ac 'ev-yeniden'
    Surucu-Olc 'ev-kopya-kapali-ekrani' (Surucu-Kos 'kopya-kapali' 'kopya-kapali.json' 480)
    $kapaliArtisi = (Gunluk-Sayisi 'kopya-kapali') - $kapaliOnce
    $baslamaArtisi = (Gunluk-Sayisi 'arka-uc-basliyor') - $baslamaOnce
    Olc 'ev-kopya-kullanilamaz' ('kopyaKapali=+{0} arkaUcBasliyor=+{1}' -f $kapaliArtisi, $baslamaArtisi) (($kapaliArtisi -eq 1) -and ($baslamaArtisi -eq 0)) 'kopyaKapali=+1 arkaUcBasliyor=+0'
    Dosya-Indir $Gunluk 'ev-ilkadim.log'
    Sure-Denetle
    Noktaya-Don $GeciciNokta

    # School again.
    Vm-Baslat
    $konan = Yedek-Koy 'ev.ilkyedek' ($MisafirYedek + '\' + $evYedegi['ad']) $evYedegi
    Olc 'ev-yedegi-okulda-ayni' $konan['olculen'] $konan['gecti'] 'ayni=True'
    Surucu-Olc 'okul-kilit' (Kilit-Ac 'okul')
    $guvenlikOnce = @(Nedenli-Yedekler (Klasor-Ozeti $YedeklerDizini) 'geri-yukleme').Count
    Surucu-Olc 'ev-yedegi-yukle' (Surucu-Kos 'ev-yedegi-yukle' 'ev-yedegi-yukle.json' 900)
    Surucu-Olc 'geri-yukleme-kilit' (Surucu-Kos 'geri-yukleme-kilit' 'kilit-panel.json' 300)
    $guvenlikSonra = @(Nedenli-Yedekler (Klasor-Ozeti $YedeklerDizini) 'geri-yukleme').Count
    $guvenlik = Guvenlik-Yedegi-Olcutu $guvenlikOnce $guvenlikSonra @(Gunluk-Kayitlari '"o":"yedek-alindi".*"neden":"geri-yukleme"|"o":"geri-yukleme-basliyor"' 5)
    Olc 'guvenlik-yedegi-once' $guvenlik['olculen'] $guvenlik['gecti'] 'once=n sonra=n+1 sira=yedek,yukleme'
    $tamamlanan = Gunluk-Sayisi 'geri-yukleme-tamam'
    Olc 'geri-yukleme-tamam' $tamamlanan ($tamamlanan -eq 1) '1'
    Surucu-Olc 'okulda-iki-ogrenci' (Surucu-Kos 'iki-ogrenci-denetim' 'iki-ogrenci-denetim.json' 300)
    Kapat-Ve-Bekle
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K22 {
    # K-22: the disk is encrypted. The Windows disc leaves the drive (Off machine), the guest encrypts and protects C: and the runner
    # waits until both are done (the times are recorded); the Windows value reads 1. Install, first opening, one
    # student: the health record is entered and read back on the student page and on the Saglik page, and no visited health
    # page draws the "locked" state (driver steps). Every "disk-sifreleme" record in the log says "acik".
    Kurulum-Diski-Cikar
    Vm-Baslat
    Hazirla
    $sifreleme = Sifreleme-Bekle 1500
    Olc 'disk-sifrelendi' $sifreleme['olculen'] $sifreleme['gecti'] 'birim=FullyEncrypted koruma=On'
    if (-not $sifreleme['gecti']) { return }
    $deger = Disk-Degeri
    Olc 'windows-degeri' $deger ($deger -ceq '1') '1'
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'saglik-gir' (Surucu-Kos 'saglik-gir' 'saglik-gir.json' 480)
    Surucu-Olc 'saglik-sayfalari-kilitsiz' (Surucu-Kos 'saglik-gez' 'saglik-gez.json' 600)
    $disk = Disk-Kaydi-Olcutu @(Gunluk-Kayitlari '"o":"disk-sifreleme"' 20)
    Olc 'gunluk-disk-durumu' $disk['olculen'] $disk['gecti'] 'her kayit acik/1'
    Kapat-Ve-Bekle
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Senaryo-K23 {
    # K-23: the power goes off in the middle of work, twice. (i) An update whose migration waits 60 s ("yavas" installer): the
    # plug is pulled inside that wait; the next opening applies the migration and the data is as before. (ii) A restore from
    # Ayarlar: the plug is pulled as soon as the log says the restore started; the program must open with either the data from
    # right before the restore or the data of the backup, whole (Veri-Durumu; which one is recorded), and no work folder of
    # the restore is left. If the error screen comes, "Onceki verilere don" must work. The two data sets differ in both the
    # database (a second student) and the files (the photo is removed). A cut can lose the log's last lines or leave zero bytes
    # there: nothing here reads a record by its position from the start.
    Vm-Baslat
    Hazirla
    $yavasSurum = Deneme-Hazirla 'yavas'
    [void](Ilk-Acilis)
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    Kapat-Ve-Bekle
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    $hazirOnce = Gunluk-Sayisi 'arka-uc-hazir'

    # (i) Update. The migration starts right after the "goc-yedegi" record and lasts at least 60 s. Windows
    # writes the new program files to the disk late (run 2026-12-22: all 288 interface files were zero bytes after the cut), so
    # they are flushed before the cut.
    $sonucYolu = Kurulum-Baslat 'guncelle'
    $guncelleme = Kurulum-Sonucu $sonucYolu
    Olc 'guncelleme-cikis-kodu' (Alan $guncelleme 'kod') (Sonuc-Tamam $guncelleme 0) '0'
    $y = Olay-Bekle @(@{ tur = 'gunluk'; yol = $Gunluk; desen = '"o":"goc-yedegi".*"durum":"alindi"'; etiket = 'goc' }) 300
    Olc 'goc-yedegi-alindi' ([string](Al $y 'tetiklenen')) ([string](Al $y 'tetiklenen') -eq 'goc') 'goc'
    # The flush and the summary of the interface files are inside the 15 s before the cut (longer together: no extra wait).
    $arayuz = $KurulumKlasoru + '\resources\web'
    $bekleme = [System.Diagnostics.Stopwatch]::StartNew()
    $yazdirma = Kurulum-Dosyalarini-Yazdir
    Olc 'kurulum-dosyalari-diske-yazildi' $yazdirma['olculen'] $yazdirma['gecti'] 'yazilan >= 1'
    $ozetBasi = $bekleme.Elapsed.TotalSeconds
    $arayuzOnce = Klasor-Ozeti $arayuz
    $ozetSn = $bekleme.Elapsed.TotalSeconds - $ozetBasi
    Start-Sleep -Milliseconds ([int][Math]::Max(0, 15000 - $bekleme.ElapsedMilliseconds))
    $hazirSimdi = Gunluk-Sayisi 'arka-uc-hazir'
    Elektrik-Kes
    Olc 'kesinti-goc-icinde' ('hazir={0}/{1}' -f $hazirOnce, $hazirSimdi) (($hazirOnce -eq 1) -and ($hazirSimdi -eq $hazirOnce)) 'hazir=1/1'
    Vm-Baslat
    $program = Program-Dosyalari-Olcutu $arayuzOnce (Klasor-Ozeti $arayuz) $ozetSn
    Olc 'kesinti-sonrasi-program-dosyalari' $program['olculen'] $program['gecti'] 'ozet ayni'
    $bozukOnce = Gunluk-Sayisi 'yedek-ayari-bozuk'
    Uygulama-Ac 'goc-sonrasi'
    $y =Olay-Bekle @(@{ tur = 'gunluk'; yol = $Gunluk; desen = '"o":"arka-uc-hazir".*"uygulanan":1\b'; etiket = 'hazir' }) 600
    Olc 'goc-sonrasi-acildi' ([string](Al $y 'tetiklenen')) ([string](Al $y 'tetiklenen') -eq 'hazir') 'hazir'
    $kilit = Kesinti-Kilidi-Ac 'goc-sonrasi' $bozukOnce
    Surucu-Olc 'goc-sonrasi-kilit' $kilit['sonuc']
    Olc 'goc-sonrasi-yedek-sorusu' $kilit['soru']['olculen'] $kilit['soru']['gecti'] 'soruldu=evet bozukKayit>=1 ya da soruldu=hayir bozukKayit=0'
    $goc = Goc-Olcutu (Son-Hazir) 1
    Olc 'goc-uygulandi' $goc['olculen'] $goc['gecti'] 'kurulum=mevcut uygulanan=1'
    $surumKayitlari = @(Gunluk-Kayitlari ('"o":"acilis".*"surum":"' + [regex]::Escape($yavasSurum) + '"') 5).Count
    Olc 'yeni-surum' $surumKayitlari ($surumKayitlari -ge 1) ('acilis surum=' + $yavasSurum)
    Surucu-Olc 'goc-sonrasi-kayit' (Surucu-Kos 'goc-sonrasi-kayit' 'ogrenci-denetim.json' 300)
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'goc-sonrasi-dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'

    # (ii) Restore. The program stays open from the backup to the cut: a closing backup would replace the one taken by hand.
    Surucu-Olc 'yedek-al' (Surucu-Kos 'yedek-al' 'yedek-al.json' 600)
    $yeniOzet = Klasor-Ozeti $DosyalarDizini
    Surucu-Olc 'ikinci-ogrenci-kur' (Surucu-Kos 'ikinci-ogrenci-kur' 'ikinci-ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-sil' (Surucu-Kos 'dosya-sil' 'dosya-sil.json' 300)
    $eskiOzet = Klasor-Ozeti $DosyalarDizini
    $ayrilik = Ozet-Ayni $yeniOzet $eskiOzet
    Olc 'iki-veri-farkli' $ayrilik['olculen'] (-not $ayrilik['gecti']) 'ozetAyni=False'
    # Not Surucu-Kos: its own reading after the last step would let the restore end before the cut.
    $cikti = Sonuc-Dosyasi 'surucu-elle-yedek-yukle'
    Gorev-Kos 'surucu-elle-yedek-yukle' @('@echo off', ('powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + $MisafirBesleme + '\misafir-surucu.ps1 -AdimDosyasi ' + $MisafirAdim + '\elle-yedek-yukle.json -SurecAdi IlkAdim > ' + $cikti + ' 2>&1'))
    $y = Olay-Bekle @(@{ tur = 'gunluk'; yol = $Gunluk; desen = '"o":"geri-yukleme-basliyor"'; etiket = 'basladi' }, @{ tur = 'gunluk'; yol = $cikti; desen = '(?m)^SURUCU_HATA'; etiket = 'surucu-hata' }) 600
    $basladi = ([string](Al $y 'tetiklenen') -eq 'basladi')
    if ($basladi) { Elektrik-Kes }
    Olc 'geri-yukleme-basladi' ([string](Al $y 'tetiklenen')) $basladi 'basladi'
    if (-not $basladi) { return }
    Vm-Baslat
    $bitenler = Gunluk-Sayisi 'geri-yukleme-tamam'
    Olc 'kesinti-geri-yukleme-icinde' $bitenler ($bitenler -eq 0) 'geri-yukleme-tamam=0'
    $bozukOnce = Gunluk-Sayisi 'yedek-ayari-bozuk'
    $durum = Kesinti-Sonrasi-Ac
    Olc 'kesinti-sonrasi-acildi' $durum['olculen'] $durum['gecti'] 'hazir, ya da hata ekranindan onceki verilere donus ve hazir'
    $kilit = Kesinti-Kilidi-Ac 'kesinti-sonrasi' $bozukOnce
    Surucu-Olc 'kesinti-sonrasi-kilit' $kilit['sonuc']
    Olc 'kesinti-sonrasi-yedek-sorusu' $kilit['soru']['olculen'] $kilit['soru']['gecti'] 'soruldu=evet bozukKayit>=1 ya da soruldu=hayir bozukKayit=0'
    $iki = [bool](Surucu-Kos 'iki-ogrenci-denetim' 'iki-ogrenci-denetim.json' 300)['tamam']
    $tek = $false
    if (-not $iki) { $tek = [bool](Surucu-Kos 'tek-ogrenci-denetim' 'tek-ogrenci-denetim.json' 300)['tamam'] }
    Kapat-Ve-Bekle
    $veri = Veri-Durumu $iki $tek $eskiOzet $yeniOzet (Klasor-Ozeti $DosyalarDizini)
    Olc 'veri-karismadi' $veri['olculen'] ($veri['durum'] -cne 'karisik') 'durum=eski ya da durum=yeni'
    $artik = Artik-Klasor-Olcutu (Klasor-Ozeti $VeriKoku)
    Olc 'yarim-klasor-yok' $artik['olculen'] $artik['gecti'] 'geri-yukleme ve kenara-alinan yok'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Kesinti-Sonrasi-Ac {
    # K-23 (ii): opens the program after the cut and waits for a new "arka-uc-hazir" record or a new "arka-uc-hatasi" one (the
    # counts before the opening are the base). After an error the way back is taken on the error screen and a new
    # "arka-uc-hazir" is waited for. Returns { gecti, olculen (dogrudan | onceki-veriye-donus | what was missing) }.
    $hazir = @{ tur = 'gunluk'; yol = $Gunluk; desen = (Yeni-Kayit-Deseni 'arka-uc-hazir' (Gunluk-Sayisi 'arka-uc-hazir')); etiket = 'hazir' }
    $sorunlu = @{ tur = 'gunluk'; yol = $Gunluk; desen = (Yeni-Kayit-Deseni 'arka-uc-hatasi' (Gunluk-Sayisi 'arka-uc-hatasi')); etiket = 'hata' }
    Uygulama-Ac 'kesinti-sonrasi'
    $ilk = [string](Al (Olay-Bekle @($hazir, $sorunlu) 600) 'tetiklenen')
    if ($ilk -eq 'hazir') { return @{ gecti = $true; olculen = 'dogrudan' } }
    if ($ilk -ne 'hata') { return @{ gecti = $false; olculen = 'acilmadi' } }
    $donus = Surucu-Kos 'onceki-veriye-don' 'onceki-veriye-don.json' 480
    if (-not $donus['tamam']) { return @{ gecti = $false; olculen = ('hata-ekrani ' + $donus['satir']) } }
    $son = [string](Al (Olay-Bekle @($hazir) 300) 'tetiklenen')
    return @{ gecti = ($son -eq 'hazir'); olculen = ('onceki-veriye-donus ' + $son) }
}

function Kesinti-Kilidi-Ac([string]$Ad, [int]$BozukOnce) {
    # K-23: unlocks after a cut. The cut can spoil the backup settings file (yedek.json); the program then takes empty settings,
    # logs "yedek-ayari-bozuk" and asks for the backup folder before the main screen. The screen decides, not the log: once the
    # lock screen is gone the question is waited for 10 s and skipped when it is there; then the main screen is waited for.
    # BozukOnce: the "yedek-ayari-bozuk" records before the opening; they are counted again at the end, because the record can
    # come after "arka-uc-hazir". Returns { sonuc (for Surucu-Olc: the main screen was reached), soru { gecti, olculen } }.
    $soruldu = 'bilinmiyor'
    $sonuc = Surucu-Kos ($Ad + '-kilit') 'kilit-acilir.json' 300
    if ($sonuc['tamam']) {
        $soruldu = Soru-Durumu (Surucu-Kos ($Ad + '-yedek-sorusu') 'yedek-sorusu.json' 120)
        $sonuc = Surucu-Kos ($Ad + '-panel') 'panel-bekle.json' 120
    }
    return @{ sonuc = $sonuc; soru = (Yedek-Sorusu-Olcutu $soruldu ((Gunluk-Sayisi 'yedek-ayari-bozuk') - $BozukOnce)) }
}

function Soru-Durumu($Sonuc) {
    # The driver result of yedek-sorusu.json: evet (heading seen, skipped), hayir (the heading did not come), else bilinmiyor.
    if ($Sonuc['tamam']) { return 'evet' }
    if ([string]$Sonuc['satir'] -ceq 'SURUCU_HATA adim=1 islem=bekle neden=bulunamadi') { return 'hayir' }
    return 'bilinmiyor'
}

function Yedek-Sorusu-Olcutu([string]$Soruldu, [int]$Bozuk) {
    # K-23: the backup folder is asked for exactly when the settings file was found spoilt in this opening.
    $gecti = ((($Soruldu -ceq 'evet') -and ($Bozuk -ge 1)) -or (($Soruldu -ceq 'hayir') -and ($Bozuk -eq 0)))
    return @{ gecti = $gecti; olculen = ('soruldu={0} bozukKayit={1}' -f $Soruldu, $Bozuk) }
}

function Yeni-Kayit-Deseni([string]$Olay, [int]$Once) {
    # A pattern for the whole log text that matches only when it has more than Once records of this event.
    return ('(?s)(?:"o":"' + $Olay + '".*?){' + ($Once + 1) + '}')
}

function Senaryo-K24 {
    # K-24 (only by name): the update from the real address. TabanKurucu is installed, first opening, data, network on, Ayarlar,
    # the update page, "Denetle". HedefSurum = the installed version: the log records an "elle" check with "guncel". Higher:
    # the new version is downloaded, "Guncelle ve yeniden baslat", the program takes its own backup, closes, is updated and
    # opens by itself with HedefSurum; the data is there and a second check says up to date. The guard on the update session
    # refused nothing ("ag-engellendi": 0).
    $yolu = Guncelleme-Yolu ([regex]::Match($KurucuAdi, '[0-9]+\.[0-9]+\.[0-9]+').Value) $HedefSurum
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    $ag = Ag-Ac
    Olc 'ag-acik' $ag['olculen'] $ag['gecti'] 'acik >= 1'
    Surucu-Olc 'ogrenci-kur' (Surucu-Kos 'ogrenci-kur' 'ogrenci-kur.json' 600)
    Surucu-Olc 'dosya-yukle' (Surucu-Kos 'dosya-yukle' 'dosya-yukle.json' 600)
    $dosyaOnce = Klasor-Ozeti $DosyalarDizini
    if ($yolu -ceq 'yeni') {
        $yedekOnce = @(Nedenli-Yedekler (Klasor-Ozeti $YedeklerDizini) 'guncelleme').Count
        Surucu-Olc 'guncelleme-kur' (Surucu-Kos 'guncelleme-kur' 'guncelleme-kur.json' 900)
        $y = Olay-Bekle @(@{ tur = 'gunluk'; yol = $Gunluk; desen = ('"o":"acilis".*"surum":"' + [regex]::Escape($HedefSurum) + '"'); etiket = 'acildi' }) 600
        Olc 'kendiliginden-acildi' ([string](Al $y 'tetiklenen')) ([string](Al $y 'tetiklenen') -eq 'acildi') 'acildi'
        Surucu-Olc 'guncel-kilit' (Surucu-Kos 'guncel-kilit' 'kilit-panel.json' 300)
        $adimlari = Kurulum-Adimlari-Olcutu @(Gunluk-Kayitlari '"o":"guncelleme-kurulum"' 10)
        Olc 'guncelleme-kurulum-adimlari' $adimlari['olculen'] $adimlari['gecti'] 'yedek=tamam durdurma=tamam kurucu=tamam'
        $yedekSonra = @(Nedenli-Yedekler (Klasor-Ozeti $YedeklerDizini) 'guncelleme').Count
        Olc 'guncelleme-yedegi' ('once={0} sonra={1}' -f $yedekOnce, $yedekSonra) (($yedekOnce -eq 0) -and ($yedekSonra -eq 1)) 'once=0 sonra=1'
        $kurtarma = Kurtarmasiz-Oku 2
        Olc 'kurtarmasiz-acildi' $kurtarma['olculen'] $kurtarma['gecti'] 'kurtarma=0 kurulum=mevcut'
        Surucu-Olc 'kayit-yerinde' (Surucu-Kos 'kayit-yerinde' 'ogrenci-denetim.json' 300)
    }
    $surum = Son-Acilis-Surumu
    Olc 'acilis-surumu' $surum ($surum -ceq $HedefSurum) $HedefSurum
    # "Program guncel." is on the page before the check too: the log's "elle" record is the proof.
    $guncelDeseni = '"o":"guncelleme-denetim".*"tur":"elle".*"durum":"guncel"'
    $guncelOnce = @(Gunluk-Kayitlari $guncelDeseni 20).Count
    Surucu-Olc 'denetle-guncel' (Surucu-Kos 'guncelleme-guncel' 'guncelleme-guncel.json' 900)
    $y = Olay-Bekle @(@{ tur = 'gunluk'; yol = $Gunluk; desen = $guncelDeseni; etiket = 'guncel' }) 60
    $guncelSonra = @(Gunluk-Kayitlari $guncelDeseni 20).Count
    Olc 'denetim-sonucu-guncel' ('once={0} sonra={1}' -f $guncelOnce, $guncelSonra) ($guncelSonra -gt $guncelOnce) 'sonra > once'
    $engellenen = @(Gunluk-Kayitlari '"o":"ag-engellendi"' 10)
    Olc 'reddedilen-istek-yok' ('{0} {1}' -f $engellenen.Count, ($engellenen -join ' ')).Trim() ($engellenen.Count -eq 0) '0'
    Kapat-Ve-Bekle
    $dosya = Ozet-Ayni $dosyaOnce (Klasor-Ozeti $DosyalarDizini)
    Olc 'dosyalar-ayni' $dosya['olculen'] $dosya['gecti'] 'ozet ayni'
    Olc 'uac-istemi' $script:UacGoruldu (-not $script:UacGoruldu) 'yok'
}

function Postgrest-Kapisi($Olcum) {
    # The one TCP port the postgrest.exe process of the guest listens on, from the answer of "dis-olcum" (the product may
    # choose another port than its usual one). Throws when there is not exactly one.
    $numaralar = @(@(Al (Al $Olcum 'surecBaslangiclari') 'postgrest') | Where-Object { $null -ne $_ } | ForEach-Object { [int](Al $_ 'numara') })
    $kapilar = @(@(Al $Olcum 'dinleyenler') | Where-Object { ($null -ne $_) -and ($numaralar -contains [int](Al $_ 'surec')) } | ForEach-Object { [int](Al $_ 'port') } | Sort-Object -Unique)
    if ($kapilar.Count -ne 1) { throw ('postgrest-kapisi-okunamadi sayi=' + $kapilar.Count) }
    return $kapilar[0]
}

function Istek-Yuku {
    # K-25: starts the request load in the interactive session and returns { gecti, olculen } once PostgREST answers. The load
    # is ONE curl.exe of Windows (URL globbing repeats the request, 40 per second: every 25 ms, about 32 ms measured) that
    # runs until the session ends; a process per request would itself fail while the session is ending. The request has no
    # token: PostgREST opens a transaction as "anon" and PostgreSQL refuses the table (401, 42501; tests/api-duman.test.ts),
    # so every request needs a database connection. An unknown table would be answered from PostgREST's own schema cache.
    # One status code per line goes to stderr (stdout of curl is buffered in a file); 000 is "no HTTP answer".
    $adres = ('http://127.0.0.1:{0}/organizations?select=id&limit=[1-1000000]' -f (Postgrest-Kapisi (Misafir 'dis-olcum')))
    $yanitlar = Sonuc-Dosyasi 'istek-yuku'
    Gorev-Kos 'istek-yuku' @('@echo off', ('%SystemRoot%\System32\curl.exe -s -o NUL --max-time 1 --rate 40/s -w "%%{stderr}%%{http_code}\n" "' + $adres + '" 2> ' + $yanitlar))
    $yanitDeseni = '(?m)^[1-5][0-9][0-9]\r?$'
    [void](Olay-Bekle @(@{ tur = 'gunluk'; yol = $yanitlar; desen = $yanitDeseni; etiket = 'yanit' }) 60)
    $g = Misafir 'gunluk-satirlari' @{ yol = $yanitlar; desen = $yanitDeseni; enFazla = 1 }
    $sayi = [int](Al $g 'eslesen')
    return @{
        gecti   = ($sayi -ge 1)
        olculen = ('yanit={0} sonKod={1}' -f $sayi, (@(Al $g 'satirlar') -join ''))
    }
}

function Cokme-Sayisi($Satirlar) {
    # Lines with 0xC000026B (a PostgreSQL child process killed by the ending session) after the last "starting PostgreSQL".
    $sayi = 0
    foreach ($satir in @($Satirlar)) {
        if ([string]$satir -match 'starting PostgreSQL') { $sayi = 0 }
        elseif ([string]$satir -match '0xC000026B') { $sayi++ }
    }
    return $sayi
}

function Senaryo-K25 {
    # K-25 (Y9-1c card P1, only by name): the shutdown half of K-9, K25TurSayisi times, each time under a request load
    # (Istek-Yuku). While PostgreSQL stops, every new connection still starts a child process; once the session is ending that
    # child dies with 0xC000026B and PostgreSQL gives up its clean stop, unless its shutdown checkpoint has already begun.
    # The criteria are those of K-9 and cokme-kodu: no child process dies with 0xC000026B, even when the stop was clean
    # (K-Y9-46). A round that fails does not end the scenario. The logs of a round are taken before the program is opened.
    Vm-Baslat
    Hazirla
    [void](Ilk-Acilis)
    for ($i = 1; $i -le $K25TurSayisi; $i++) {
        $onek = 'tur' + $i
        $yuk = Istek-Yuku
        Olc ($onek + '-yuk-ulasti') $yuk['olculen'] $yuk['gecti'] 'yanit >= 1 (401: istek veritabanina gitti)'
        Kapanis-Tetikle 'kapat' 'shutdown.exe /s /t 0'
        if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn ([Math]::Max(1, [Math]::Min(300, (Kalan-Sn)))))) { throw 'makine-kapanmadi' }
        Vm-Baslat
        Dosya-Indir $PgGunlugu ($onek + '-pg.log')
        Dosya-Indir $NobetciGunlugu ($onek + '-nobetci.log')
        $durus = Durus-Oku
        Olc ($onek + '-temiz-durus') $durus['temizOlculen'] $durus['temiz'] 'shut down, hizliKapanis >= 1, temizKapanis >= 1, postmaster.pid yok'
        Olc ($onek + '-nobetci-kaydi') $durus['kayitOlculen'] $durus['kayit'] 'boru-yazildi ve pid-kalkti'
        $g = Misafir 'gunluk-satirlari' @{ yol = $PgGunlugu; desen = 'starting PostgreSQL|0xC000026B'; enFazla = 200 }
        $cokme = Cokme-Sayisi (Al $g 'satirlar')
        Olc ($onek + '-cokme-kodu') $cokme ($cokme -eq 0) '0xC000026B sayisi 0'
        Surucu-Olc ($onek + '-kilit-panel') (Kilit-Ac $onek)
        $acilis = Kurtarmasiz-Oku ($i + 1)
        Olc ($onek + '-kurtarmasiz-acildi') $acilis['olculen'] $acilis['gecti'] ('kurtarma 0, arka-uc-hazir[' + ($i + 1) + ']: kurulum=mevcut')
    }
}

function Senaryo-Siniri([string]$Ad) {
    # Y8-10 card L-5: the scenario's own limit when it has one, SenaryoSiniriSn otherwise (seconds).
    if ($OzelSinirlarSn.ContainsKey($Ad)) { return [int]$OzelSinirlarSn[$Ad] }
    return [int]$SenaryoSiniriSn
}

function Senaryo-Kos([string]$Ad, [int]$SinirSn) {
    $script:Olcumler = New-Object System.Collections.Generic.List[object]
    $script:Saat = [System.Diagnostics.Stopwatch]::StartNew()
    $script:Sinir = $SinirSn
    $script:SenaryoAdi = $Ad
    $script:UacGoruldu = $false
    $script:VmBizde = $false
    $hata = ''
    $ekran = $null
    Yaz-Satir ('{0} basliyor (sinir {1} sn)' -f $Ad, $SinirSn)
    try {
        Onkosul-Vm
        switch ($Ad) {
            'K-1' { Senaryo-K1 }
            'K-2' { Senaryo-K2 }
            'K-3' { Senaryo-K3 }
            'K-4' { Senaryo-K4 }
            'K-5' { Senaryo-K5 }
            'K-6' { Senaryo-K6 }
            'K-7' { Senaryo-K7 }
            'K-8' { Senaryo-K8 }
            'K-9' { Senaryo-K9 }
            'K-10' { Senaryo-K10 }
            'K-11' { Senaryo-K11 }
            'K-12' { Senaryo-K12 }
            'K-13' { Senaryo-K13 }
            'K-14' { Senaryo-K14 }
            'K-15' { Senaryo-K15 }
            'K-16' { Senaryo-K16 }
            'K-17' { Senaryo-K17 }
            'K-18' { Senaryo-K18 }
            'K-19' { Senaryo-K19 }
            'K-20' { Senaryo-K20 }
            'K-21' { Senaryo-K21 }
            'K-22' { Senaryo-K22 }
            'K-23' { Senaryo-K23 }
            'K-24' { Senaryo-K24 }
            'K-25' { Senaryo-K25 }
        }
    } catch {
        $hata = Hata-Metni $_
        Yaz-Satir ('{0} hata: {1}' -f $Ad, $hata)
    } finally {
        if ($script:VmBizde) {
            try {
                if ((Get-VM -Name $script:VmAdi).State.ToString() -eq 'Running') {
                    $ekran = Ekran-Kaydet -Ad $Ad -Dizin $SonucDizini
                    Dosya-Indir $Gunluk 'ilkadim.log'
                    # PostgreSQL's own logs (src/cekirdek/surec/postgres.ts sunucuGunlugu, pgCtlGunlugu).
                    Dosya-Indir $PgGunlugu 'pg.log'
                    Dosya-Indir $PgCtlGunlugu 'pg_ctl.log'
                    try { [void](Misafir 'durdur' $null 60 1 -SureDisi) } catch { }
                }
            } catch { }
            try {
                # K-9 may leave the machine Off (its shutdown trigger): only a running machine is turned off.
                if ((Get-VM -Name $script:VmAdi).State.ToString() -ne 'Off') {
                    Stop-VM -Name $script:VmAdi -TurnOff -Force -ErrorAction Stop
                    [void](Bekle-Durum -Durum 'Off' -ZamanAsimiSn 180)
                }
                Restore-VMSnapshot -VMName $script:VmAdi -Name $KontrolNoktasi -Confirm:$false
            } catch {
                $hata = ($hata + ' geri-al: ' + (Hata-Metni $_)).Trim()
            }
            if ($Ad -ceq 'K-21') {
                try { Gecici-Nokta-Sil } catch { $hata = ($hata + ' ' + (Hata-Metni $_)).Trim() }
            }
        }
    }
    $sureSn = [int][Math]::Round($script:Saat.Elapsed.TotalSeconds)
    $gecti = (($hata -eq '') -and ($script:Olcumler.Count -gt 0) -and (@($script:Olcumler | Where-Object { -not $_['gecti'] }).Count -eq 0))
    $sonuc = 'kaldi'
    if ($gecti) { $sonuc = 'gecti' }
    $kayit = [ordered]@{
        senaryo  = $Ad
        sonuc    = $sonuc
        sureSn   = $sureSn
        hata     = $hata
        olcumler = $script:Olcumler.ToArray()
        ekran    = $ekran
    }
    $json = ConvertTo-Json -InputObject $kayit -Depth 6
    [System.IO.File]::WriteAllText((Join-Path $SonucDizini ($Ad + '.json')), $json, (New-Object System.Text.UTF8Encoding($false)))
    return $kayit
}

# ---- Preconditions ----

function Onkosul-Vm {
    # Checked right before each scenario: the machine is Off and its only checkpoint is "temiz".
    $vm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    if ($vm.Count -eq 0) { throw 'onkosul vm-yok' }
    if ($vm[0].State.ToString() -ne 'Off') { throw ('onkosul vm-kapali-degil ' + $vm[0].State.ToString()) }
    $noktalar = @(Get-VMSnapshot -VMName $script:VmAdi -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.Name })
    if (($noktalar.Count -ne 1) -or ($noktalar[0] -cne $KontrolNoktasi)) { throw ('onkosul kontrol-noktalari ' + ($noktalar -join ',')) }
}

function Deneme-Onkosulu([string[]]$Adlar) {
    # Y8-10 card A3: a scenario that installs a trial version needs its installer (npm run paket-goclu, paket-bozuk, paket-yavas).
    foreach ($cift in @(@('K-18', 'goclu'), @('K-19', 'bozuk'), @('K-23', 'yavas'))) {
        if (($Adlar -ccontains $cift[0]) -and (-not (Test-Path -LiteralPath (Deneme-Kurucusu $cift[1]) -PathType Leaf))) { throw ('onkosul ' + $cift[1] + '-kurucu-yok') }
    }
}

function Onkosul-Ana {
    # Host side, before any scenario: files and services the run needs. Nothing here touches the machine.
    [void](Parola-Al)
    if (-not (Test-Path -LiteralPath $Kurucu -PathType Leaf)) { throw 'onkosul kurucu-yok' }
    # K-17 needs the next version's installer (npm run paket-sonraki).
    if ((@($secilen) -ccontains 'K-17') -and (-not (Test-Path -LiteralPath $SonrakiKurucu -PathType Leaf))) { throw 'onkosul sonraki-kurucu-yok' }
    Deneme-Onkosulu $secilen
    # K-24: a target below the installed version stops here (hedef-surum-eski).
    if (@($secilen) -ccontains 'K-24') { [void](Guncelleme-Yolu ([regex]::Match($KurucuAdi, '[0-9]+\.[0-9]+\.[0-9]+').Value) $HedefSurum) }
    if (-not (Test-Path -LiteralPath $TurBeklenen -PathType Leaf)) { throw 'onkosul tur-beklenen-yok' }
    $gsi = @(Entegrasyon-Hizmeti-Bul $script:GuestServisId)
    if (($gsi.Count -eq 0) -or (-not $gsi[0].Enabled)) { throw 'onkosul konuk-hizmet-arabirimi-kapali' }
}

function Adimlari-Uret {
    $script:AdimDizini = Join-Path $script:CalismaDizini ('adim-' + [guid]::NewGuid().ToString('N'))
    # K-24: the second argument is the version the update page must name.
    $argumanlar = @($AdimUretici, $script:AdimDizini)
    if ($HedefSurum -ne '') { $argumanlar += $HedefSurum }
    $cikti = @(& node $argumanlar 2>&1 | ForEach-Object { [string]$_ })
    if (($LASTEXITCODE -ne 0) -or ($cikti.Count -eq 0) -or (-not $cikti[-1].StartsWith('ADIM_OK'))) { throw 'adim-uret' }
}

# ---- Run ----

$genelSaat = [System.Diagnostics.Stopwatch]::StartNew()
$secilen = @($Senaryo)
if ($Senaryo -ceq 'hepsi') { $secilen = $Senaryolar }
$sonuclar = New-Object System.Collections.Generic.List[object]
$genelHata = ''
$durumSatiri = ''
try {
    [void][System.IO.Directory]::CreateDirectory($SonucDizini)
    Onkosul-Ana
    Adimlari-Uret
    # Left by a run that was cut off inside K-21.
    Gecici-Nokta-Sil
    foreach ($siradaki in $secilen) {
        $sinir = Senaryo-Siniri $siradaki
        if ($Senaryo -ceq 'hepsi') { $sinir = [int][Math]::Min($sinir, ($HepsiSiniriSn - $genelSaat.Elapsed.TotalSeconds)) }
        if ($sinir -le 0) {
            [void]$sonuclar.Add([ordered]@{ senaryo = $siradaki; sonuc = 'kaldi'; sureSn = 0; hata = 'zaman-asimi-hepsi'; olcumler = @(); ekran = $null })
            continue
        }
        [void]$sonuclar.Add((Senaryo-Kos $siradaki $sinir))
    }
} catch {
    $genelHata = Hata-Metni $_
    Yaz-Satir ('KABUL hata: ' + $genelHata)
} finally {
    # G10: the step files carry the application password.
    if (($script:AdimDizini -ne '') -and (Test-Path -LiteralPath $script:AdimDizini)) {
        Remove-Item -LiteralPath $script:AdimDizini -Recurse -Force
    }
    $vmDurumu = @(& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'vm-durum.ps1') | ForEach-Object { [string]$_ } | Where-Object { $_.StartsWith('VM_DURUM') })
    if ($vmDurumu.Count -gt 0) { $durumSatiri = $vmDurumu[-1] }
}

if ($Senaryo -ceq 'hepsi') {
    $ozet = [ordered]@{ senaryo = 'hepsi'; hata = $genelHata; senaryolar = $sonuclar.ToArray() }
    [System.IO.File]::WriteAllText((Join-Path $SonucDizini 'hepsi.json'), (ConvertTo-Json -InputObject $ozet -Depth 8), (New-Object System.Text.UTF8Encoding($false)))
}
$hepsiGecti = (($genelHata -eq '') -and ($sonuclar.Count -eq $secilen.Count) -and (@($sonuclar | Where-Object { $_['sonuc'] -ne 'gecti' }).Count -eq 0))
$sonucMetni = 'kaldi'
if ($hepsiGecti) { $sonucMetni = 'gecti' }
Write-Output $durumSatiri
Write-Output ('KABUL senaryo={0} sonuc={1} sureSn={2}' -f $Senaryo, $sonucMetni, [int][Math]::Round($genelSaat.Elapsed.TotalSeconds))
if ($hepsiGecti) { exit 0 }
exit 1
