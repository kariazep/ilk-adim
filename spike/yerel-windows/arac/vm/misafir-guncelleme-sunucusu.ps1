# misafir-guncelleme-sunucusu.ps1 - MİSAFİRDE (sanal makinenin içinde) koşar; ana makinede ÇALIŞTIRILMAZ (D5b-0).
# Kurulabilir deneme uygulamasının yerel güncelleme beslemesini (latest.yml, kurucu ve .blockmap dosyaları) sunar. Kurucuların içine gömülü
# güncelleme adresi http://127.0.0.1:54490 olduğu için sunucu misafirin KENDİ döngü (loopback) adresinde dinler; ana makine ağına ve
# ana makine güvenlik duvarına gerek kalmaz. Dinleme öneki ($onek, aşağıda) yalnız döngü adresi + port'tur; başka önek eklenmez.
# Kullanım (misafirde, yükseltilmiş zamanlanmış görevle): powershell.exe -File misafir-guncelleme-sunucusu.ps1 -Kok <klasör> [-Port 54490]
#   -Kok      sunulacak klasör (besleme dosyaları); bu klasörün dışına çıkan her yol 404 alır
#   -Gunluk   istek günlüğü (varsayılan C:\IlkAdimDeneme\gunluk\sunucu.log); hazır olunca "SUNUCU_HAZIR port=<p> kok=<kök>" yazılır
# Davranış: GET ve HEAD; her yanıtta Accept-Ranges: bytes; tek aralık (bytes=a-b, bytes=a-, bytes=-n) 206 + Content-Range; karşılanamayan ya da
# çoklu aralık 416 + "Content-Range: bytes */<boyut>"; kök dışı yol (.. dahil) ya da olmayan dosya 404; öbür yöntemler 405. .yml text/yaml;
# .exe ve .blockmap application/octet-stream. HEAD gövdesiz ContentLength64 döner. Büyük dosya 1 MB'lık parçalarla akıtılır.
# Durdurma: C:\IlkAdimDeneme\durum\sunucu-dur işaret dosyası (500 ms'de bir denetlenir) ya da sürecin sonlandırılması.
# URL ayırma (urlacl) yükseltilmiş yetki ister: koşum aracı bu betiği "Highest" düzeyli zamanlanmış görevle başlatır.
# Hata kuralı: betik hiçbir şeyi hata akışına yazmaz (gizli pencerede koşar); her hata günlüğe "SUNUCU_HATA <ileti>" olarak gider.
param(
    [Parameter(Mandatory = $true)][string]$Kok,
    [int]$Port = 54490,
    [string]$Gunluk = 'C:\IlkAdimDeneme\gunluk\sunucu.log'
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture

$script:Utf8 = New-Object System.Text.UTF8Encoding($false)
$script:DurIsareti = 'C:\IlkAdimDeneme\durum\sunucu-dur'
$script:Tampon = New-Object byte[] 1048576

# Dinleme öneki: YALNIZ döngü adresi ve port. Başka önek eklenmez.
$onek = 'http://127.0.0.1:54490/'
if ($Port -ne 54490) { $onek = 'http://127.0.0.1:' + $Port + '/' }

function Gunluge-Yaz {
    # Günlüğe bir satır ekler (UTC zaman damgalı); günlük yazılamıyorsa sessizce geçer.
    param([string]$Satir)
    try {
        $klasor = [System.IO.Path]::GetDirectoryName($Gunluk)
        if (-not [System.IO.Directory]::Exists($klasor)) { [void][System.IO.Directory]::CreateDirectory($klasor) }
        [System.IO.File]::AppendAllText($Gunluk, ([DateTime]::UtcNow.ToString('o') + ' ' + $Satir + "`n"), $script:Utf8)
    } catch { }
}

function Icerik-Turu {
    # .yml için text/yaml; .exe, .blockmap ve geri kalan her şey için application/octet-stream.
    param([string]$Yol)
    $uzanti = [System.IO.Path]::GetExtension($Yol).ToLowerInvariant()
    if ($uzanti -eq '.yml') { return 'text/yaml' }
    return 'application/octet-stream'
}

function Aralik-Coz {
    # Range başlığını çözer (saf işlev; G/Ç yok). Tur: 'yok' (başlık yok, tüm dosya), 'gecerli' (Bas..Son, ikisi de dahil) ya da
    # 'karsilanamaz' (416). Tek aralık desteklenir: bytes=a-b, bytes=a-, bytes=-n. Çoklu aralık (virgüllü) ve bilinmeyen birim karşılanamaz.
    param([string]$Baslik, [long]$Boyut)
    $yok = [pscustomobject]@{ Tur = 'yok'; Bas = [long]0; Son = [long]($Boyut - 1) }
    $olmaz = [pscustomobject]@{ Tur = 'karsilanamaz'; Bas = [long]0; Son = [long]0 }
    if ([string]::IsNullOrEmpty($Baslik)) { return $yok }
    try {
        $eslesme = [regex]::Match($Baslik.Trim(), '(?i)^bytes=([0-9]*)-([0-9]*)$')
        if (-not $eslesme.Success) { return $olmaz }
        $ilk = $eslesme.Groups[1].Value
        $sonDeger = $eslesme.Groups[2].Value
        if (($ilk -eq '') -and ($sonDeger -eq '')) { return $olmaz }
        if ($Boyut -le 0) { return $olmaz }
        $kultur = [System.Globalization.CultureInfo]::InvariantCulture
        if ($ilk -eq '') {
            $n = [long]::Parse($sonDeger, $kultur)
            if ($n -le 0) { return $olmaz }
            $bas = [Math]::Max([long]0, [long]($Boyut - $n))
            $bit = [long]($Boyut - 1)
        } else {
            $bas = [long]::Parse($ilk, $kultur)
            if ($bas -ge $Boyut) { return $olmaz }
            if ($sonDeger -eq '') {
                $bit = [long]($Boyut - 1)
            } else {
                $istenen = [long]::Parse($sonDeger, $kultur)
                if ($istenen -lt $bas) { return $olmaz }
                $bit = [Math]::Min($istenen, [long]($Boyut - 1))
            }
        }
        return [pscustomobject]@{ Tur = 'gecerli'; Bas = [long]$bas; Son = [long]$bit }
    } catch {
        return $olmaz
    }
}

function Dosya-Yolu-Coz {
    # İstek yolunu kök klasörün içindeki bir dosyaya çevirir. Kök dışına çıkan (.. dahil), mutlak, sürücü harfli ya da var olmayan yol için
    # $null döner. KokTam sondaki ters bölüyle biter.
    param([string]$IstekYolu, [string]$KokTam)
    try {
        $yol = [System.Uri]::UnescapeDataString($IstekYolu)
    } catch {
        return $null
    }
    $goreli = $yol.TrimStart('/').Replace('/', '\')
    if ([string]::IsNullOrEmpty($goreli)) { return $null }
    if ($goreli.IndexOf(':') -ge 0) { return $null }
    foreach ($parca in $goreli.Split('\')) {
        if ($parca -eq '..') { return $null }
    }
    try {
        $tam = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($KokTam, $goreli))
    } catch {
        return $null
    }
    if (-not $tam.StartsWith($KokTam, [System.StringComparison]::OrdinalIgnoreCase)) { return $null }
    if (-not [System.IO.File]::Exists($tam)) { return $null }
    return $tam
}

function Istek-Isle {
    # Tek isteği yanıtlar ve günlüğe "<yöntem> <yol> <durum> <bayt>" yazar. Hiçbir hata dışarı sızmaz.
    param($Baglam, [string]$KokTam)
    $istek = $Baglam.Request
    $yanit = $Baglam.Response
    $yontem = [string]$istek.HttpMethod
    $yolu = [string]$istek.Url.AbsolutePath
    $durum = 500
    $bayt = [long]0
    try {
        $yanit.AddHeader('Accept-Ranges', 'bytes')
        if (($yontem -ne 'GET') -and ($yontem -ne 'HEAD')) {
            $durum = 405
            $yanit.AddHeader('Allow', 'GET, HEAD')
            $yanit.StatusCode = 405
            $yanit.ContentLength64 = 0
        } else {
            $dosya = Dosya-Yolu-Coz $yolu $KokTam
            if ($null -eq $dosya) {
                $durum = 404
                $yanit.StatusCode = 404
                $yanit.ContentLength64 = 0
            } else {
                $boyut = [long](New-Object System.IO.FileInfo($dosya)).Length
                $aralik = Aralik-Coz ([string]$istek.Headers['Range']) $boyut
                if ($aralik.Tur -eq 'karsilanamaz') {
                    $durum = 416
                    $yanit.AddHeader('Content-Range', ('bytes */{0}' -f $boyut))
                    $yanit.StatusCode = 416
                    $yanit.ContentLength64 = 0
                } else {
                    $durum = 200
                    if ($aralik.Tur -eq 'gecerli') {
                        $durum = 206
                        $yanit.AddHeader('Content-Range', ('bytes {0}-{1}/{2}' -f $aralik.Bas, $aralik.Son, $boyut))
                    }
                    $uzunluk = [long]($aralik.Son - $aralik.Bas + 1)
                    $yanit.StatusCode = $durum
                    $yanit.ContentType = Icerik-Turu $dosya
                    $yanit.ContentLength64 = $uzunluk
                    if ($yontem -eq 'GET') {
                        $akis = New-Object System.IO.FileStream($dosya, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                        try {
                            [void]$akis.Seek($aralik.Bas, [System.IO.SeekOrigin]::Begin)
                            $kalan = $uzunluk
                            while ($kalan -gt 0) {
                                $iste = [int][Math]::Min([long]$script:Tampon.Length, $kalan)
                                $okunan = $akis.Read($script:Tampon, 0, $iste)
                                if ($okunan -le 0) { break }
                                $yanit.OutputStream.Write($script:Tampon, 0, $okunan)
                                $kalan -= $okunan
                                $bayt += $okunan
                            }
                        } finally {
                            $akis.Dispose()
                        }
                    }
                }
            }
        }
        $yanit.Close()
    } catch {
        Gunluge-Yaz ('SUNUCU_HATA istek ' + $yontem + ' ' + $yolu + ': ' + $_.Exception.Message)
        try { $yanit.Abort() } catch { }
    }
    Gunluge-Yaz ('{0} {1} {2} {3}' -f $yontem, $yolu, $durum, $bayt)
}

# ---- Ana döngü ----
$dinleyici = $null
try {
    $kokTam = [System.IO.Path]::GetFullPath($Kok)
    if (-not $kokTam.EndsWith('\')) { $kokTam = $kokTam + '\' }
    if (-not [System.IO.Directory]::Exists($kokTam)) { throw ('kok-klasor-yok ' + $kokTam) }
    if ([System.IO.File]::Exists($script:DurIsareti)) { [System.IO.File]::Delete($script:DurIsareti) }
    $dinleyici = New-Object System.Net.HttpListener
    $dinleyici.Prefixes.Add($onek)
    $dinleyici.Start()
    Gunluge-Yaz ('SUNUCU_HAZIR port={0} kok={1}' -f $Port, $kokTam)
    while ($dinleyici.IsListening) {
        if ([System.IO.File]::Exists($script:DurIsareti)) { break }
        $bekleyen = $dinleyici.GetContextAsync()
        $hazir = $false
        while (-not $hazir) {
            if ($bekleyen.Wait(500)) {
                $hazir = $true
            } elseif ([System.IO.File]::Exists($script:DurIsareti)) {
                break
            }
        }
        if (-not $hazir) { break }
        Istek-Isle $bekleyen.Result $kokTam
    }
} catch {
    Gunluge-Yaz ('SUNUCU_HATA ' + $_.Exception.Message)
} finally {
    if ($null -ne $dinleyici) {
        try { $dinleyici.Stop(); $dinleyici.Close() } catch { }
    }
    Gunluge-Yaz 'SUNUCU_DURDU'
}
