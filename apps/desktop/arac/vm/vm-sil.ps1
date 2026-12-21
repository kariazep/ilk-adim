# vm-sil.ps1 - IlkAdimDeneme sanal makinesini, sanal diskini ve klasör ağacını SİLER (D5a-A). Geri alınamaz.
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-sil.ps1 -WhatIf     (yalnız ne yapılacağını yazar)
#           powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-sil.ps1 -Onay       (gerçekten siler)
# -WhatIf iken hiçbir şey yapılmaz (VM durdurulmaz dahil) ve çıkış 0'dır. -Onay da -WhatIf de yoksa VM_HATA sil onay-yok, çıkış 1.
# D5a-A koşusunda bu betik yalnız -WhatIf ile koşturulur.
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [switch]$Onay
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
# -WhatIf iken modül yüklenirken takma ad (alias) oluşturma işlemleri de "ne yapılırdı" gürültüsü üretir; modül önce, WhatIf kapalıyken yüklenir.
$oncekiWhatIf = $WhatIfPreference
$WhatIfPreference = $false
try { Import-Module Hyper-V -ErrorAction Stop } finally { $WhatIfPreference = $oncekiWhatIf }
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')
# Y8-6 kartı P2: sanal makine klasörü ürünün vm-ortak.ps1 dosyasında yok; vm-kur.ps1'dekiyle aynı değer (bekçi testi).
$script:VmKok = 'E:\SanalMakineler\IlkAdimDeneme'

try {
    $vm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    $klasorVar = Test-Path -LiteralPath $script:VmKok
    $vhdx = Join-Path $script:VmKok ($script:VmAdi + '.vhdx')

    if ($WhatIfPreference) {
        if ($vm.Count -gt 0) {
            Write-Output ('NE_YAPILIR sanal makine (durum {0}) gerekirse zorla kapatılır, sonra silinir: {1}' -f $vm[0].State.ToString(), $script:VmAdi)
        } else {
            Write-Output ('NE_YAPILIR sanal makine zaten yok: {0}' -f $script:VmAdi)
        }
        Write-Output ('NE_YAPILIR sanal disk dosyası silinir: {0} (var: {1})' -f $vhdx, (Test-Path -LiteralPath $vhdx))
        Write-Output ('NE_YAPILIR klasör ağacı silinir: {0} (var: {1})' -f $script:VmKok, $klasorVar)
        Write-Output ('VM_SIL_WHATIF ad={0} vm={1} klasor={2}' -f $script:VmAdi, $vm.Count, [int]$klasorVar)
        exit 0
    }

    if (-not $Onay) {
        Write-Output 'VM_HATA sil onay-yok'
        exit 1
    }

    # Güvenlik: yalnız bu denemenin sabit yolu silinir.
    if ($script:VmKok -ne 'E:\SanalMakineler\IlkAdimDeneme') {
        Write-Output 'VM_HATA sil beklenmeyen-yol'
        exit 1
    }

    if (-not $PSCmdlet.ShouldProcess($script:VmAdi, 'sanal makine, sanal disk ve klasör ağacı silinir')) {
        exit 0
    }

    if ($vm.Count -gt 0) {
        if ($vm[0].State.ToString() -ne 'Off') { Stop-VM -Name $script:VmAdi -TurnOff -Force }
        Remove-VM -Name $script:VmAdi -Force
        Yaz-Satir 'Sanal makine silindi.'
    }
    if (Test-Path -LiteralPath $script:VmKok) {
        Remove-Item -LiteralPath $script:VmKok -Recurse -Force
        Yaz-Satir 'Klasör ağacı silindi.'
    }
    Write-Output ('VM_SIL_TAMAM ad={0}' -f $script:VmAdi)
    exit 0
} catch {
    Write-Output ('VM_HATA sil ' + (Hata-Metni $_))
    exit 1
}
