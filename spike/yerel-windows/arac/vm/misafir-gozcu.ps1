# misafir-gozcu.ps1 - MİSAFİRDE, etkileşimli (masaüstü) oturumda zamanlanmış görevle koşar; ana makinede ÇALIŞTIRILMAZ (D5b-0).
# PowerShell Direct oturumu 0'dır ve masaüstü pencerelerini göremez; bu betik kullanıcının kendi oturumunda koşarak görünür pencereleri ve
# bazı süreçlerin varlığını saniyede bir kaydeder. Koşum aracı (vm-senaryo.ps1) çıktıyı misafir içinden okuyup olay tespitinde kullanır
# (SmartScreen, "Güncelleme" iletişim kutusu, eksik DLL penceresi vb.) ve senaryo sonunda özetler (misafirPencereler).
# Kullanım: powershell.exe -File misafir-gozcu.ps1 [-Cikti <jsonl>] [-DurIsareti <dosya>] [-AralikMs 1000]
# Çıktı biçimi (JSONL: her satır bir JSON nesnesi, UTF-8 BOM'suz, satır sonu LF; her turda bir satır):
#   t           ISO 8601 UTC zaman damgası
#   ms          unix zamanı, ms
#   kullanici   YALNIZ ilk satırda: oturumun kullanıcısı (ALAN\ad)
#   yuksekButunluk  YALNIZ ilk satırda: C:\Windows\System32\whoami.exe /groups çıktısında S-1-16-12288 (yüksek bütünlük) var mı
#   on          ön plan penceresi { baslik, surec } ya da null
#   pencereler  [{ baslik, surec, sinif }]: yalnız görünür, üst düzey ve başlığı boş olmayan pencereler. Liste önceki turdan farklıysa ve
#               en geç her 10 turda bir yazılır; aksi hâlde yerine ayni: true yazılır (liste bir önceki tam listeyle aynıdır)
#   surecler    { consent, smartscreen, kurucu, ilkadim }: ilgili süreç var mı (kurucu: IlkAdim-Kurulum* süreçleri; ilkadim: IlkAdim süreci)
#   hata        YALNIZ o turda hata olduysa: kısa ileti
# UAC güvenli masaüstü görünmez (bu beklenen durumdur): istemin varlığı surecler.consent ile izlenir.
# Durdurma: -DurIsareti dosyası (varsayılan C:\IlkAdimDeneme\durum\gozcu-dur) yaratılınca betik son bir satır yazıp çıkar.
# Hata kuralı: betik hata akışına hiçbir şey yazmaz; her tur try/catch içindedir ve hata "hata" alanına gider.
param(
    [string]$Cikti = 'C:\IlkAdimDeneme\durum\pencereler.jsonl',
    [string]$DurIsareti = 'C:\IlkAdimDeneme\durum\gozcu-dur',
    [int]$AralikMs = 1000
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture

$script:Utf8 = New-Object System.Text.UTF8Encoding($false)

$cSharp = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class IlkAdimPencereGozcusu
{
    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

    // Each item: { process id, class name, title, "1" when it is the foreground window }. Only visible top-level windows with a title.
    public static List<string[]> Liste()
    {
        List<string[]> sonuc = new List<string[]>();
        IntPtr onPlan = GetForegroundWindow();
        EnumWindows(delegate (IntPtr h, IntPtr p)
        {
            if (!IsWindowVisible(h)) return true;
            StringBuilder baslik = new StringBuilder(512);
            GetWindowText(h, baslik, baslik.Capacity);
            string b = baslik.ToString();
            if (b.Length == 0) return true;
            StringBuilder sinif = new StringBuilder(256);
            GetClassName(h, sinif, sinif.Capacity);
            uint surecNo;
            GetWindowThreadProcessId(h, out surecNo);
            sonuc.Add(new string[] { surecNo.ToString(), sinif.ToString(), b, h == onPlan ? "1" : "0" });
            return true;
        }, IntPtr.Zero);
        return sonuc;
    }
}
'@

function Satir-Yaz {
    # Bir JSONL satırı ekler. Dosyayı her seferinde açıp kapatır; okuyucular FileShare.ReadWrite ile aynı anda okuyabilir.
    param($Nesne)
    $json = ConvertTo-Json -InputObject $Nesne -Depth 6 -Compress
    [System.IO.File]::AppendAllText($Cikti, $json + "`n", $script:Utf8)
}

function Ilk-Bilgi {
    # İlk satırın ek alanları: oturum kullanıcısı ve yüksek bütünlük. Hiçbiri hata fırlatmaz.
    $sonuc = [ordered]@{ kullanici = ''; yuksekButunluk = $null }
    try { $sonuc['kullanici'] = [string][System.Security.Principal.WindowsIdentity]::GetCurrent().Name } catch { }
    try {
        $metin = (& 'C:\Windows\System32\whoami.exe' '/groups' 2>&1 | Out-String)
        $sonuc['yuksekButunluk'] = [bool]($metin -match 'S-1-16-12288')
    } catch {
        try {
            $asil = New-Object System.Security.Principal.WindowsPrincipal([System.Security.Principal.WindowsIdentity]::GetCurrent())
            $sonuc['yuksekButunluk'] = [bool]$asil.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
        } catch { }
    }
    return $sonuc
}

function Tur-Topla {
    # Bir turun verisini toplar. Döner: { Pencereler (liste), On, Surecler, Hata }. Hiçbir hata dışarı sızmaz.
    $hata = ''
    $pencereler = New-Object System.Collections.Generic.List[object]
    $on = $null
    $surecAdlari = @{}
    try {
        foreach ($s in @(Get-Process)) { $surecAdlari[[int]$s.Id] = [string]$s.ProcessName }
    } catch {
        $hata = 'surec-listesi: ' + $_.Exception.Message
    }
    try {
        if ('IlkAdimPencereGozcusu' -as [type]) {
            foreach ($w in [IlkAdimPencereGozcusu]::Liste()) {
                $surecNo = [int]$w[0]
                $ad = ''
                if ($surecAdlari.ContainsKey($surecNo)) { $ad = [string]$surecAdlari[$surecNo] }
                [void]$pencereler.Add([ordered]@{ baslik = [string]$w[2]; surec = $ad; sinif = [string]$w[1] })
                if ($w[3] -eq '1') { $on = [ordered]@{ baslik = [string]$w[2]; surec = $ad } }
            }
        } else {
            $hata = 'pencere-tipi-yok'
        }
    } catch {
        $hata = 'pencere-listesi: ' + $_.Exception.Message
    }
    $adlar = @($surecAdlari.Values)
    $surecler = [ordered]@{
        consent     = (@($adlar | Where-Object { $_ -ieq 'consent' }).Count -gt 0)
        smartscreen = (@($adlar | Where-Object { $_ -ieq 'smartscreen' }).Count -gt 0)
        kurucu      = (@($adlar | Where-Object { $_ -like 'IlkAdim-Kurulum*' }).Count -gt 0)
        ilkadim     = (@($adlar | Where-Object { $_ -ieq 'IlkAdim' }).Count -gt 0)
    }
    return [pscustomobject]@{ Pencereler = $pencereler; On = $on; Surecler = $surecler; Hata = $hata }
}

# ---- Başlangıç ----
$tipHatasi = ''
try {
    if (-not ('IlkAdimPencereGozcusu' -as [type])) { Add-Type -TypeDefinition $cSharp -Language CSharp }
} catch {
    $tipHatasi = 'add-type: ' + $_.Exception.Message
}
try {
    $klasor = [System.IO.Path]::GetDirectoryName($Cikti)
    if (-not [System.IO.Directory]::Exists($klasor)) { [void][System.IO.Directory]::CreateDirectory($klasor) }
    if ([System.IO.File]::Exists($DurIsareti)) { [System.IO.File]::Delete($DurIsareti) }
} catch { }

$tur = 0
$oncekiAnahtar = $null
$ilkSatir = $true
while (-not [System.IO.File]::Exists($DurIsareti)) {
    try {
        $simdi = [DateTime]::UtcNow
        $veri = Tur-Topla
        $anahtarParcalari = New-Object System.Collections.Generic.List[string]
        foreach ($p in $veri.Pencereler) { [void]$anahtarParcalari.Add(([string]$p['surec'] + '|' + [string]$p['baslik'] + '|' + [string]$p['sinif'])) }
        $anahtar = ($anahtarParcalari -join "`n")
        $kayit = [ordered]@{
            t  = $simdi.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'")
            ms = [long]([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
        }
        if ($ilkSatir) {
            $bilgi = Ilk-Bilgi
            $kayit['kullanici'] = $bilgi['kullanici']
            $kayit['yuksekButunluk'] = $bilgi['yuksekButunluk']
            $ilkSatir = $false
        }
        $kayit['on'] = $veri.On
        if (($null -eq $oncekiAnahtar) -or ($anahtar -ne $oncekiAnahtar) -or (($tur % 10) -eq 0)) {
            $kayit['pencereler'] = $veri.Pencereler
        } else {
            $kayit['ayni'] = $true
        }
        $kayit['surecler'] = $veri.Surecler
        $hataMetni = [string]$veri.Hata
        if (($tur -eq 0) -and ($tipHatasi -ne '')) { $hataMetni = ($hataMetni + ' ' + $tipHatasi).Trim() }
        if ($hataMetni -ne '') { $kayit['hata'] = $hataMetni }
        Satir-Yaz $kayit
        $oncekiAnahtar = $anahtar
    } catch {
        try {
            Satir-Yaz ([ordered]@{ t = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'"); ms = [long]([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()); hata = [string]$_.Exception.Message })
        } catch { }
    }
    $tur++
    Start-Sleep -Milliseconds $AralikMs
}
try {
    Satir-Yaz ([ordered]@{ t = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'"); ms = [long]([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()); son = $true })
} catch { }
