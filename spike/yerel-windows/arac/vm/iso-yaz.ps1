# iso-yaz.ps1 - Bir klasörün içeriğinden ISO (ISO9660 + Joliet) yazar: IMAPI2FS COM nesnesi, ADK/oscdimg gerekmez (D5a-A).
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/iso-yaz.ps1 -Klasor <dizin> -Cikti <iso> [-SinamaYok]
# Klasörün içeriği ISO'nun köküne konur (klasörün kendisi değil). Birim etiketi AUTOUNATTEND.
# Yazımdan sonra ISO salt okunur bağlanır, kökte autounattend.xml görülür ve bağlantı hemen kaldırılır (-SinamaYok ile atlanır).
# Add-Type (PowerShell 5.1) derleme dosyalarını %TEMP% altına yazar: kaçınılmaz geçici yazma, kabul edilmiş istisna.
param(
    [Parameter(Mandatory = $true)][string]$Klasor,
    [Parameter(Mandatory = $true)][string]$Cikti,
    [switch]$SinamaYok
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Iso-Hata {
    param([string]$Mesaj)
    $metin = ($Mesaj -replace '\s+', ' ').Trim()
    if ($metin.Length -gt 240) { $metin = $metin.Substring(0, 240) }
    Write-Output ('VM_HATA iso ' + $metin)
    exit 1
}

# IMAPI2FS sonuç akışı bir COM IStream'idir: bloklar halinde dosyaya kopyalanır.
$kopyalayici = @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

public static class IlkAdimIsoYazici
{
    public static long AkisiDosyayaYaz(string yol, object akis, int blokBayt, int toplamBlok)
    {
        IStream giris = akis as IStream;
        if (giris == null) { throw new InvalidOperationException("IStream bekleniyordu"); }
        byte[] tampon = new byte[blokBayt];
        IntPtr okunanIsaretci = Marshal.AllocHGlobal(sizeof(int));
        long toplam = 0;
        try
        {
            using (FileStream cikti = new FileStream(yol, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                for (int i = 0; i < toplamBlok; i++)
                {
                    giris.Read(tampon, blokBayt, okunanIsaretci);
                    int okunan = Marshal.ReadInt32(okunanIsaretci);
                    if (okunan <= 0) { break; }
                    cikti.Write(tampon, 0, okunan);
                    toplam += okunan;
                }
            }
        }
        finally
        {
            Marshal.FreeHGlobal(okunanIsaretci);
        }
        return toplam;
    }
}
'@

try {
    if (-not (Test-Path -LiteralPath $Klasor -PathType Container)) { Iso-Hata ('klasor-yok ' + $Klasor) }
    $klasorTam = [System.IO.Path]::GetFullPath($Klasor)
    $ciktiTam = [System.IO.Path]::GetFullPath($Cikti)
    $ciktiKlasoru = Split-Path -Parent $ciktiTam
    if (-not (Test-Path -LiteralPath $ciktiKlasoru -PathType Container)) { New-Item -ItemType Directory -Force -Path $ciktiKlasoru | Out-Null }

    if (-not ('IlkAdimIsoYazici' -as [type])) { Add-Type -TypeDefinition $kopyalayici }

    $goruntu = New-Object -ComObject IMAPI2FS.MsftFileSystemImage
    try {
        $goruntu.FileSystemsToCreate = 3      # 1 = ISO9660, 2 = Joliet
        $goruntu.VolumeName = 'AUTOUNATTEND'
        $goruntu.Root.AddTree($klasorTam, $false)
        $sonuc = $goruntu.CreateResultImage()
        try {
            $blokBayt = [int]$sonuc.BlockSize
            $toplamBlok = [int]$sonuc.TotalBlocks
            $yazilan = [IlkAdimIsoYazici]::AkisiDosyayaYaz($ciktiTam, $sonuc.ImageStream, $blokBayt, $toplamBlok)
        } finally {
            [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($sonuc)
        }
    } finally {
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($goruntu)
    }

    $bayt = (Get-Item -LiteralPath $ciktiTam).Length
    if ($bayt -le 0) { Iso-Hata 'bos-iso' }

    $sinama = 'atlandi'
    if (-not $SinamaYok) {
        $baglandi = $false
        try {
            Mount-DiskImage -ImagePath $ciktiTam -Access ReadOnly | Out-Null
            $baglandi = $true
            $hacim = Get-DiskImage -ImagePath $ciktiTam | Get-Volume
            $harf = [string]$hacim.DriveLetter
            if ([string]::IsNullOrEmpty($harf)) { throw 'surucu-harfi-yok' }
            $kok = @(Get-ChildItem -LiteralPath ($harf + ':\') -Force | ForEach-Object { $_.Name })
            if ($kok -notcontains 'autounattend.xml') { throw ('kokte-autounattend-yok ({0})' -f ($kok -join ',')) }
            $sinama = 'tamam'
        } catch {
            Iso-Hata ('sinama-basarisiz ' + $_.Exception.Message)
        } finally {
            if ($baglandi) { Dismount-DiskImage -ImagePath $ciktiTam | Out-Null }
        }
    }

    Write-Output ('ISO_OK bayt={0} blok={1} sinama={2}' -f $bayt, $toplamBlok, $sinama)
    exit 0
} catch {
    Iso-Hata $_.Exception.Message
}
