# vm-geri-al.ps1 - IlkAdimDeneme sanal makinesini bir kontrol noktasına geri alır (varsayılan: temiz) (D5a-A).
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-geri-al.ps1 [-Ad temiz]
# Geri alınan sanal makine KAPALI kalır (kontrol noktası kapalı makineden alınmıştır); kontrol noktasının kendisi silinmez.
# Disk notu (ölçüldü 2026-11-10): "temiz" kontrol noktası sanal makineyi aynı klasördeki IlkAdimDeneme_<GUID>.avhdx farklılaştırma
# diskine bağladı (IlkAdimDeneme_F02940FA-BCF8-4720-A774-E1EA0C1CB3F5.avhdx); bu araçla Restore-VMSnapshot temiz (15:00:40) yeni GUID'li
# IlkAdimDeneme_F6D64FD8-7938-402D-822E-C6C623B39B68.avhdx açtı ve öncekini kaldırdı; üst disk (Get-VHD ParentPath) temel
# IlkAdimDeneme.vhdx olarak DEĞİŞMEDİ. Çıktı VM_GERI_ALINDI temiz, çıkış 0; sanal makine Off kaldı.
# Son satır: VM_GERI_ALINDI <ad>
param(
    [string]$Ad = 'temiz'
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

try {
    if (@(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue).Count -eq 0) {
        Write-Output 'VM_HATA geri-al vm-yok'
        exit 1
    }
    if (@(Get-VMSnapshot -VMName $script:VmAdi -Name $Ad -ErrorAction SilentlyContinue).Count -eq 0) {
        Write-Output ('VM_HATA geri-al kontrol-noktasi-yok ' + $Ad)
        exit 1
    }
    Yaz-Satir ('Kontrol noktası geri alınıyor: {0}' -f $Ad)
    Restore-VMSnapshot -VMName $script:VmAdi -Name $Ad -Confirm:$false
    Write-Output ('VM_GERI_ALINDI ' + $Ad)
    exit 0
} catch {
    Write-Output ('VM_HATA geri-al ' + (Hata-Metni $_))
    exit 1
}
